-- ═══════════════════════════════════════════════════════════════════════════
-- BRIGHT EDGE AI — 0002: Central AI Engine (Phase 02)
-- Conversations, messages, model preferences, agent runs and the persistent
-- job queue. Extends the Phase 01 architecture additively — nothing here
-- replaces or alters existing tables except where explicitly noted.
--
-- Owner-scoped RLS follows the same pattern as 0001_init.sql.
-- The queue worker runs server-side with the service-role key and claims
-- jobs atomically through claim_job() (FOR UPDATE SKIP LOCKED).
-- ═══════════════════════════════════════════════════════════════════════════

-- ── 1. AI CONVERSATIONS ───────────────────────────────────────────────────
-- context_type distinguishes the central assistant from feature-embedded
-- chats (e.g. website_builder) without a second messages table.
create table if not exists public.ai_conversations (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  title         text not null default 'New conversation',
  context_type  text not null default 'assistant' check (context_type in ('assistant','website_builder')),
  context_id    uuid,
  model         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.ai_conversations enable row level security;

create policy "ai_conversations_all_own" on public.ai_conversations
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists ai_conversations_owner_idx on public.ai_conversations(owner_id, updated_at desc);

-- ── 2. AI MESSAGES ────────────────────────────────────────────────────────
create table if not exists public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role            text not null check (role in ('user','assistant','system')),
  content         text not null,
  model           text,
  prompt_tokens   int,
  completion_tokens int,
  created_at      timestamptz not null default now()
);

alter table public.ai_messages enable row level security;

create policy "ai_messages_all_own" on public.ai_messages
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists ai_messages_conversation_idx on public.ai_messages(conversation_id, created_at);

-- ── 3. AI MODEL PREFERENCES (one row per owner) ───────────────────────────
-- free_only is intentionally NOT nullable/disableable: the server enforces
-- free-only operation regardless of what a client sends.
create table if not exists public.ai_preferences (
  owner_id        uuid primary key default public.auth_uid() references public.profiles(id) on delete cascade,
  best_free_model text,
  fast_model      text,
  coding_model    text,
  manual_model    text,
  updated_at      timestamptz not null default now()
);

alter table public.ai_preferences enable row level security;

create policy "ai_preferences_all_own" on public.ai_preferences
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

-- ── 4. AGENT RUNS (execution history) ─────────────────────────────────────
-- Agent definitions live in code (lib/agents); runs are persisted here.
create table if not exists public.agent_runs (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  agent_id          text not null,
  status            text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')),
  input             jsonb not null default '{}'::jsonb,
  output            jsonb,
  error             text,
  prompt_tokens     int not null default 0,
  completion_tokens int not null default 0,
  job_id            uuid,
  started_at        timestamptz,
  finished_at       timestamptz,
  created_at        timestamptz not null default now()
);

alter table public.agent_runs enable row level security;

create policy "agent_runs_all_own" on public.agent_runs
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists agent_runs_owner_idx on public.agent_runs(owner_id, created_at desc);

-- ── 5. JOB QUEUE (persistent, survives restart) ───────────────────────────
create table if not exists public.jobs (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  type            text not null,
  status          text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')),
  payload         jsonb not null default '{}'::jsonb,
  result          jsonb,
  error           text,
  attempts        int not null default 0,
  max_attempts    int not null default 3,
  cancel_requested boolean not null default false,
  worker_id       text,
  available_at    timestamptz not null default now(),
  started_at      timestamptz,
  finished_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.jobs enable row level security;

create policy "jobs_all_own" on public.jobs
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists jobs_claim_idx on public.jobs(status, available_at, created_at);
create index if not exists jobs_owner_idx on public.jobs(owner_id, created_at desc);

-- Atomically claim the oldest queued job. SECURITY DEFINER so the worker
-- (service role) claims across owners; single-instance worker by design.
create or replace function public.claim_job(p_worker_id text)
returns public.jobs
language plpgsql
security definer set search_path = public
as $$
declare
  claimed public.jobs;
begin
  update public.jobs
     set status = 'running',
         worker_id = p_worker_id,
         attempts = attempts + 1,
         started_at = coalesce(started_at, now()),
         updated_at = now()
   where id = (
     select j.id
       from public.jobs j
      where j.status = 'queued'
        and j.cancel_requested = false
        and j.available_at <= now()
      order by j.created_at
      limit 1
      for update skip locked
   )
   returning * into claimed;
  return claimed;
end;
$$;

-- Requeue jobs left 'running' by a previous process (restart recovery).
-- Called once when the in-process worker boots; safe to run repeatedly.
create or replace function public.requeue_running_jobs()
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  n int;
begin
  update public.jobs
     set status = 'queued',
         worker_id = null,
         updated_at = now()
   where status = 'running';
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ── 6. WEBSITE TEST RESULTS ───────────────────────────────────────────────
create table if not exists public.website_tests (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default public.auth_uid() references public.profiles(id) on delete cascade,
  website_id uuid not null references public.websites(id) on delete cascade,
  version    int not null,
  passed     boolean not null default false,
  results    jsonb not null default '[]'::jsonb,
  summary    text,
  created_at timestamptz not null default now()
);

alter table public.website_tests enable row level security;

create policy "website_tests_all_own" on public.website_tests
  for all using (owner_id = public.auth_uid()) with check (owner_id = public.auth_uid());

create index if not exists website_tests_website_idx on public.website_tests(website_id, created_at desc);
