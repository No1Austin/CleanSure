begin;
CREATE OR REPLACE FUNCTION public.cs_progress(p_id uuid, p_actor text, p_key text, p_action text, p_rating integer DEFAULT NULL::integer, p_company integer DEFAULT NULL::integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE b public.bookings%rowtype;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR b.crm_assigned_cleaner_id IS NULL
     OR b.status NOT IN ('assigned','in_progress','completed')
     OR b.card_setup_status IS DISTINCT FROM 'succeeded'
     OR b.payment_consent_at IS NULL
     OR b.payment_authorized_cents IS NULL
     OR b.payment_authorized_cents <= 0 THEN RETURN false; END IF;
  IF p_actor = 'customer_account' THEN
    IF p_key IS NULL OR lower(trim(b.customer_email)) IS DISTINCT FROM lower(trim(p_key)) THEN RETURN false; END IF;
    p_actor := 'customer';
  ELSIF p_actor = 'customer' THEN
    IF p_key IS NULL OR b.monitor_hash IS DISTINCT FROM p_key THEN RETURN false; END IF;
  ELSIF p_actor = 'cleaner' THEN
    IF b.crm_assigned_cleaner_id::text IS DISTINCT FROM p_key THEN RETURN false; END IF;
    -- Caller must additionally be authenticated as assigned cleaner in server API.
  ELSE RETURN false; END IF;

  IF p_action = 'start' AND b.status <> 'completed' THEN
    IF p_actor = 'customer' AND b.customer_started IS NOT NULL THEN RETURN true; END IF;
    IF p_actor = 'cleaner' AND b.cleaner_started IS NOT NULL THEN RETURN true; END IF;
    UPDATE public.bookings SET
      status = 'in_progress',
      customer_started = CASE WHEN p_actor = 'customer' THEN coalesce(customer_started, now()) ELSE customer_started END,
      cleaner_started = CASE WHEN p_actor = 'cleaner' THEN coalesce(cleaner_started, now()) ELSE cleaner_started END
    WHERE id = p_id;
  ELSIF p_action = 'complete' THEN
    IF p_actor = 'cleaner' THEN
      IF b.cleaner_started IS NULL THEN RETURN false; END IF;
      IF b.cleaner_completed IS NOT NULL THEN RETURN true; END IF;
      UPDATE public.bookings SET cleaner_completed = now(), status = 'completed' WHERE id = p_id;
      -- NO STRIPE CALL HERE. A separately secured, idempotent worker must claim payment.
    ELSE
      IF b.customer_completed IS NOT NULL THEN RETURN true; END IF;
      -- Customer acknowledgment may occur before or after cleaner completion.
      UPDATE public.bookings SET customer_completed = now() WHERE id = p_id;
    END IF;
  ELSIF p_action = 'rate' AND b.status = 'completed' AND p_rating BETWEEN 1 AND 5 THEN
    IF p_actor = 'customer' AND b.cleaner_rating IS NULL AND p_company BETWEEN 1 AND 5 THEN
      UPDATE public.bookings SET cleaner_rating = p_rating, company_rating = p_company WHERE id = p_id;
    ELSIF p_actor = 'cleaner' AND b.customer_rating IS NULL THEN
      UPDATE public.bookings SET customer_rating = p_rating WHERE id = p_id;
    ELSE RETURN false; END IF;
  ELSE RETURN false; END IF;
  RETURN true;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.crm_accept_offer(p_hash text, p_cleaner uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_offer public.crm_job_offers%rowtype; v_booking public.bookings%rowtype;
begin
 select * into v_offer from public.crm_job_offers where token_hash=p_hash for update;
 if not found or v_offer.expires_at<=now() or v_offer.accepted_by is not null then return false; end if;
 select * into v_booking from public.bookings where id=v_offer.booking_id for update;
 if not found or v_booking.status not in ('requested','pending','confirmed') or v_booking.card_setup_status is distinct from 'succeeded' or v_booking.cleaners is distinct from 1 or v_booking.cleaner_hourly_rate is null or v_booking.crm_assigned_cleaner_id is not null then return false; end if;
 if not exists(select 1 from public.cleaner_profiles where id=p_cleaner and verification_status='approved' and auth_user_id is not null) then return false; end if;
 update public.bookings set crm_assigned_cleaner_id=p_cleaner,status='assigned' where id=v_booking.id;
 update public.crm_job_offers set accepted_by=p_cleaner,accepted_at=now() where id=v_offer.id;
 return true;
end $function$
;
revoke all on function public.cs_progress(uuid,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.cs_progress(uuid,text,text,text,integer,integer) to service_role;
revoke all on function public.crm_accept_offer(text,uuid) from public,anon,authenticated;
grant execute on function public.crm_accept_offer(text,uuid) to service_role;
commit;
