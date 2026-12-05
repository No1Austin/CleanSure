create table if not exists public.cleaner_payment_settings (
 cleaner_id uuid primary key references public.cleaner_profiles(id) on delete cascade,
 address text, city text, postal_code text, phone text,
 pending jsonb, verified jsonb, status text not null default 'not submitted',
 updated_at timestamptz not null default now(), reviewed_at timestamptz, reviewed_by uuid, review_note text
);
alter table public.cleaner_payment_settings enable row level security;
revoke all on public.cleaner_payment_settings from anon, authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('cleaner-banking','cleaner-banking',false,5242880,array['application/pdf','image/jpeg','image/png']) on conflict(id) do nothing;
