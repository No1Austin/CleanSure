create table if not exists public.cs_manual_email (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid references public.bookings(id) on delete set null,
 recipient text not null, subject text not null, body text not null,
 created_by uuid not null, created_at timestamptz not null default now(),
 sent_by uuid, sent_at timestamptz,
 check ((sent_by is null) = (sent_at is null))
);
alter table public.cs_manual_email enable row level security;
revoke all on public.cs_manual_email from public, anon, authenticated;
grant select, insert, update on public.cs_manual_email to service_role;
