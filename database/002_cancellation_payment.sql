begin;
alter table public.bookings add column if not exists cancellation_payment_intent_id text, add column if not exists cancellation_payment_claimed_at timestamptz;
commit;
