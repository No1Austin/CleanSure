-- CleanSure admin-created offline bookings. Run in Supabase SQL Editor BEFORE deploying code.
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS booking_source text NOT NULL DEFAULT 'website',
  ADD COLUMN IF NOT EXISTS booking_channel text,
  ADD COLUMN IF NOT EXISTS manual_payment_method text,
  ADD COLUMN IF NOT EXISTS manual_payment_status text,
  ADD COLUMN IF NOT EXISTS manual_payment_reference text,
  ADD COLUMN IF NOT EXISTS manual_payment_received_at timestamptz,
  ADD COLUMN IF NOT EXISTS manual_payment_verified_by uuid,
  ADD COLUMN IF NOT EXISTS manual_created_by uuid;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS cs_manual_method_check;
ALTER TABLE public.bookings ADD CONSTRAINT cs_manual_method_check
CHECK (booking_source <> 'admin' OR (manual_payment_method IN ('cash','transfer') AND manual_payment_status IN ('unpaid','received')));

-- For manual WhatsApp offers, only the server service role can call this function.
-- It accepts one offer once, atomically; the customer address stays private until acceptance.
CREATE OR REPLACE FUNCTION public.cs_accept_manual_offer(p_hash text, p_cleaner uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_offer public.crm_job_offers%ROWTYPE;
BEGIN
 IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'Service role required'; END IF;
 SELECT * INTO v_offer FROM public.crm_job_offers
 WHERE token_hash=p_hash AND accepted_by IS NULL AND expires_at>now()
 FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.cleaner_profiles
   WHERE id=p_cleaner AND verification_status='approved' AND auth_user_id IS NOT NULL) THEN RETURN false; END IF;
 UPDATE public.bookings SET crm_assigned_cleaner_id=p_cleaner,status='assigned',assigned_at=now()
 WHERE id=v_offer.booking_id AND booking_source='admin' AND manual_payment_method IN ('cash','transfer')
 AND cleaners=1 AND crm_assigned_cleaner_id IS NULL AND status IN ('requested','pending','confirmed');
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE public.crm_job_offers SET accepted_by=p_cleaner WHERE token_hash=p_hash AND accepted_by IS NULL;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.cs_accept_manual_offer(text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cs_accept_manual_offer(text,uuid) TO service_role;
