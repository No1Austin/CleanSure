begin;
alter table public.bookings add column if not exists promotion_code text, add column if not exists discount_cents integer not null default 0 check (discount_cents >= 0);
commit;
