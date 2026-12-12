-- ═══════════════════════════════════════════════════════════════════════════
-- BRIGHT EDGE AI — 0003: AI Website Generation (Phase 03)
-- Purely additive: extends the existing public.websites and
-- public.website_versions tables from 0001_init.sql with the business-brief
-- columns the generator needs. Existing rows and policies are untouched.
-- (website_tests already created in 0002.)
-- ═══════════════════════════════════════════════════════════════════════════

-- ── 0. Make name/slug optional (AI-generated sites use business_name) ────
alter table public.websites
  alter column name drop not null,
  alter column slug drop not null;

-- ── 1. WEBSITES: business brief + lifecycle columns ──────────────────────
alter table public.websites
  add column if not exists business_name        text,
  add column if not exists business_description text,
  add column if not exists industry             text,
  add column if not exists services             text,
  add column if not exists target_audience      text,
  add column if not exists location             text,
  add column if not exists design_notes         text,
  add column if not exists generation_count     int  not null default 0,
  add column if not exists edit_count           int  not null default 0,
  add column if not exists last_error           text,
  add column if not exists approved_at          timestamptz;

-- Widen the status set: failed generation and explicit approval states.
alter table public.websites drop constraint if exists websites_status_check;
alter table public.websites
  add constraint websites_status_check
  check (status in ('generating','draft','review','published','approved','failed'));

create index if not exists websites_status_idx on public.websites(owner_id, status);

-- ── 2. WEBSITE VERSIONS: generation metadata ─────────────────────────────
alter table public.website_versions
  add column if not exists source        text check (source in ('generate','edit','restore')),
  add column if not exists files_changed text[],
  add column if not exists prompt        text,
  add column if not exists job_id        uuid;

create index if not exists website_versions_version_idx on public.website_versions(website_id, version desc);
