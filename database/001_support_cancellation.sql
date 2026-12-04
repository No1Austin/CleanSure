begin;
alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings add constraint bookings_status_check check(status in ('requested','pending','confirmed','assigned','in_progress','completed','cancelled','expired'));
alter table public.bookings add column if not exists cancelled_at timestamptz, add column if not exists cancelled_by uuid, add column if not exists cancellation_reason text, add column if not exists cancellation_fee_percent integer, add column if not exists cancellation_fee_cents integer, add column if not exists cancellation_payment_status text;
create or replace function public.cs_support_cancel(p_id uuid,p_admin uuid,p_percent integer,p_reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.bookings%rowtype; fee integer;
begin
 if p_admin is null or p_percent is null or p_percent not between 0 and 100 or length(trim(coalesce(p_reason,'')))<5 then return null; end if;
 select * into b from public.bookings where id=p_id for update;
 if not found or b.status not in ('requested','pending','confirmed','assigned') or b.cleaner_started is not null or b.customer_started is not null or b.stripe_paid or b.payment_intent_id is not null or exists(select 1 from public.cs_payment_outbox where booking_id=p_id) then return null; end if;
 fee:=round(coalesce(b.payment_authorized_cents,0)::numeric*p_percent/100);
 if p_percent>0 and (b.card_setup_status is distinct from 'succeeded' or b.payment_authorized_cents is null or fee<50 or b.stripe_customer_id is null or b.stripe_payment_method_id is null) then return null; end if;
 update public.bookings set status='cancelled',cancelled_at=now(),cancelled_by=p_admin,cancellation_reason=p_reason,cancellation_fee_percent=p_percent,cancellation_fee_cents=fee,cancellation_payment_status=case when fee=0 then 'waived' else 'review_required' end,monitor_hash=null where id=p_id;
 return jsonb_build_object('feeCents',fee,'paymentStatus',case when fee=0 then 'waived' else 'review_required' end);
end; $$;
revoke all on function public.cs_support_cancel(uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.cs_support_cancel(uuid,uuid,integer,text) to service_role;
CREATE OR REPLACE FUNCTION public.cs_claim_payment_job()
 RETURNS TABLE(booking_id uuid, authorized_cents integer, stripe_idempotency_key text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_booking uuid;
BEGIN
  UPDATE public.cs_payment_outbox o
     SET state = 'review', updated_at = now(), last_error_code = 'STALE_CLAIM_RECONCILE'
   WHERE o.state = 'processing' AND o.claimed_at < now() - interval '5 minutes';

  SELECT o.booking_id INTO v_booking
  FROM public.cs_payment_outbox o
  JOIN public.bookings b ON b.id = o.booking_id
  WHERE o.state = 'queued' AND b.status = 'completed'
    AND b.cleaner_completed IS NOT NULL AND b.cleaner_started IS NOT NULL
    AND b.card_setup_status = 'succeeded'
    AND b.payment_consent_at IS NOT NULL
    AND b.payment_consent_version IS NOT NULL
    AND b.payment_authorized_cents = o.authorized_cents
    AND b.stripe_customer_id IS NOT NULL AND b.stripe_payment_method_id IS NOT NULL
    AND b.stripe_paid = false
  ORDER BY o.created_at
  FOR UPDATE OF o SKIP LOCKED LIMIT 1;

  IF v_booking IS NULL THEN RETURN; END IF;
  UPDATE public.cs_payment_outbox o SET state='processing', attempts=attempts+1,
    claimed_at=now(), updated_at=now()
  WHERE o.booking_id=v_booking;
  RETURN QUERY SELECT o.booking_id, o.authorized_cents, o.stripe_idempotency_key
    FROM public.cs_payment_outbox o WHERE o.booking_id=v_booking;
END; $function$
;
commit;
