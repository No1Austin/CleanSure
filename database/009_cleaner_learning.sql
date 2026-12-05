create table public.cleaner_learning_materials (
 id uuid primary key default gen_random_uuid(), title text not null, body text not null default '', kind text not null check(kind in ('reading','video','pdf')), url text, required boolean not null default false, status text not null default 'draft' check(status in ('draft','published','archived')), published_at timestamptz, updated_at timestamptz not null default now()
);
create table public.cleaner_learning_progress (
 cleaner_id uuid references public.cleaner_profiles(id) on delete cascade, material_id uuid references public.cleaner_learning_materials(id) on delete cascade, completed_at timestamptz not null default now(), primary key(cleaner_id,material_id)
);
alter table public.cleaner_learning_materials enable row level security;
alter table public.cleaner_learning_progress enable row level security;
revoke all on public.cleaner_learning_materials, public.cleaner_learning_progress from anon, authenticated;
grant all on public.cleaner_learning_materials, public.cleaner_learning_progress to service_role;
