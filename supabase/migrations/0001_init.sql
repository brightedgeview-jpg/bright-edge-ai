-- ═══════════════════════════════════════════════════════════════════════════
-- BRIGHT EDGE AI — Initial Database Architecture
-- Apply in Supabase SQL Editor (or via `supabase db push`).
-- Enables Row Level Security on every table: users only ever see their own
-- rows. Service-role (server) writes are exempt and used for webhooks.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Helper: get current user id ───────────────────────────────────────────
create or replace function public.auth_uid()
returns uuid
language sql
stable
return nullif(auth.jwt() ->> 'sub', '')::uuid;

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. PROFILES (Users)
-- 1:1 with auth.users; created automatically by trigger on signup.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  email        text not null,
  full_name    text,
  company_name text,
  avatar_url   text,
  role         text not null default 'owner' check (role in ('owner', 'member')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (id = public.auth_uid());
create policy "profiles_insert_own" on public.profiles
  for insert with check (id = public.auth_uid());
create policy "profiles_update_own" on public.profiles
  for update using (id = public.auth_uid());

-- Auto-create a profile whenever a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. BUSINESSES
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.businesses (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  name       text not null,
  industry   text,
  website    text,
  phone      text,
  address    text,
  city       text,
  country    text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.businesses enable row level security;

create policy "businesses_all_own" on public.businesses
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists businesses_owner_idx on public.businesses(owner_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. LEADS
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.leads (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  name        text not null,
  email       text,
  phone       text,
  source      text,
  status      text not null default 'new' check (status in ('new','contacted','qualified','converted','lost')),
  score       int  not null default 0 check (score between 0 and 100),
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.leads enable row level security;

create policy "leads_all_own" on public.leads
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists leads_owner_idx on public.leads(owner_id);
create index if not exists leads_status_idx on public.leads(status);

-- ═══════════════════════════════════════════════════════════════════════════
-- 4. CUSTOMERS
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  name        text not null,
  email       text,
  status      text not null default 'active' check (status in ('active','paused','churned')),
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.customers enable row level security;

create policy "customers_all_own" on public.customers
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists customers_owner_idx on public.customers(owner_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 5. PROJECTS
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  business_id uuid references public.businesses(id) on delete set null,
  name        text not null,
  description text,
  status      text not null default 'draft' check (status in ('draft','active','paused','completed','archived')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.projects enable row level security;

create policy "projects_all_own" on public.projects
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists projects_owner_idx on public.projects(owner_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 6. WEBSITES
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.websites (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  project_id      uuid references public.projects(id) on delete set null,
  business_id     uuid references public.businesses(id) on delete set null,
  name            text not null,
  slug            text not null unique,
  status          text not null default 'draft' check (status in ('generating','draft','review','published')),
  preview_url     text,
  production_url  text,
  current_version int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.websites enable row level security;

create policy "websites_all_own" on public.websites
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists websites_owner_idx on public.websites(owner_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 7. WEBSITE VERSIONS (immutable history)
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.website_versions (
  id         uuid primary key default gen_random_uuid(),
  website_id uuid not null references public.websites(id) on delete cascade,
  owner_id   uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  version    int not null,
  content    jsonb not null default '{}'::jsonb,
  changelog  text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (website_id, version)
);

alter table public.website_versions enable row level security;

create policy "website_versions_all_own" on public.website_versions
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists website_versions_website_idx on public.website_versions(website_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 8. TASKS
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  project_id  uuid references public.projects(id) on delete cascade,
  title       text not null,
  description text,
  status      text not null default 'todo' check (status in ('todo','in_progress','review','done')),
  priority    text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  due_date    date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.tasks enable row level security;

create policy "tasks_all_own" on public.tasks
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists tasks_owner_idx on public.tasks(owner_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 9. ACTIVITY LOGS (append-only)
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  actor_id    uuid references public.profiles(id) on delete set null,
  entity_type text,
  entity_id   uuid,
  action      text not null,
  metadata    jsonb default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

alter table public.activity_logs enable row level security;

create policy "activity_logs_select_own" on public.activity_logs
  for select using (owner_id = public.auth_uid());
create policy "activity_logs_insert_own" on public.activity_logs
  for insert with check (owner_id = public.auth_uid());

create index if not exists activity_logs_owner_idx on public.activity_logs(owner_id, created_at desc);

-- ═══════════════════════════════════════════════════════════════════════════
-- 10. APPROVALS
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.approvals (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  requested_by uuid references public.profiles(id) on delete set null,
  entity_type  text not null,
  entity_id    uuid not null,
  title        text not null,
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_at   timestamptz,
  created_at   timestamptz not null default now()
);

alter table public.approvals enable row level security;

create policy "approvals_all_own" on public.approvals
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists approvals_owner_idx on public.approvals(owner_id, status);

-- ═══════════════════════════════════════════════════════════════════════════
-- 11. PAYMENTS
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.payments (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  customer_id       uuid references public.customers(id) on delete set null,
  amount            numeric(12,2) not null check (amount >= 0),
  currency          text not null default 'USD',
  status            text not null default 'pending' check (status in ('pending','succeeded','failed','refunded')),
  stripe_payment_id text,
  description       text,
  paid_at           timestamptz,
  created_at        timestamptz not null default now()
);

alter table public.payments enable row level security;

create policy "payments_all_own" on public.payments
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists payments_owner_idx on public.payments(owner_id);

-- ═══════════════════════════════════════════════════════════════════════════
-- 12. STORAGE BUCKETS
-- Private buckets; access enforced by storage policies below.
-- ═══════════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public)
values
  ('website-assets',   'website-assets',   false),
  ('customer-uploads', 'customer-uploads', false),
  ('business-logos',   'business-logos',   false),
  ('generated-images', 'generated-images', false),
  ('project-files',    'project-files',    false)
on conflict (id) do nothing;

-- Uniform owner-scoped access: path first segment must equal auth uid.
create policy "storage_owner_read" on storage.objects
  for select using (
    bucket_id in ('website-assets','customer-uploads','business-logos','generated-images','project-files')
    and (storage.foldername(name))[1] = public.auth_uid()::text
  );

create policy "storage_owner_write" on storage.objects
  for insert with check (
    bucket_id in ('website-assets','customer-uploads','business-logos','generated-images','project-files')
    and (storage.foldername(name))[1] = public.auth_uid()::text
  );

create policy "storage_owner_update" on storage.objects
  for update using (
    bucket_id in ('website-assets','customer-uploads','business-logos','generated-images','project-files')
    and (storage.foldername(name))[1] = public.auth_uid()::text
  );

create policy "storage_owner_delete" on storage.objects
  for delete using (
    bucket_id in ('website-assets','customer-uploads','business-logos','generated-images','project-files')
    and (storage.foldername(name))[1] = public.auth_uid()::text
  );
