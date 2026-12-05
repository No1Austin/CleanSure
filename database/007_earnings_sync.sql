BEGIN;
-- Preview historical records before applying in staging. Booked hours are treated
-- as approved for completed jobs; review this policy before production.
CREATE OR REPLACE FUNCTION public.cs_sync_completed_earnings()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
 IF NEW.status = 'completed' AND NEW.cleaner_completed IS NOT NULL AND NEW.crm_assigned_cleaner_id IS NOT NULL AND NEW.hours BETWEEN 0 AND 168 AND NEW.cleaner_hourly_rate >= 0 THEN
 INSERT INTO public.cleaner_work_records (booking_id, cleaner_id, work_date, work_status, scheduled_hours, approved_hours, compensation_mode, hourly_rate_cents, notes)
 VALUES (NEW.id, NEW.crm_assigned_cleaner_id, COALESCE(NEW.service_date, (NEW.cleaner_completed AT TIME ZONE 'America/Toronto')::date), 'completed', NEW.hours, NEW.hours, 'hourly', round(NEW.cleaner_hourly_rate*100)::integer, 'Automatically recorded from completed booking; booked hours used')
 ON CONFLICT (booking_id) DO NOTHING;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.cs_sync_completed_earnings() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS cs_sync_completed_earnings ON public.bookings;
CREATE TRIGGER cs_sync_completed_earnings AFTER INSERT OR UPDATE OF status, cleaner_completed ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.cs_sync_completed_earnings();
INSERT INTO public.cleaner_work_records (booking_id, cleaner_id, work_date, work_status, scheduled_hours, approved_hours, compensation_mode, hourly_rate_cents, notes)
SELECT id, crm_assigned_cleaner_id, COALESCE(service_date,(cleaner_completed AT TIME ZONE 'America/Toronto')::date), 'completed', hours, hours, 'hourly', round(cleaner_hourly_rate*100)::integer, 'Historical recovery; booked hours used'
FROM public.bookings WHERE status='completed' AND cleaner_completed IS NOT NULL AND crm_assigned_cleaner_id IS NOT NULL AND hours BETWEEN 0 AND 168 AND cleaner_hourly_rate >= 0
ON CONFLICT (booking_id) DO NOTHING;
COMMIT;
