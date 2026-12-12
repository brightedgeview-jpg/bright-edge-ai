-- ═══════════════════════════════════════════════════════════════════════════
-- BRIGHT EDGE AI — 0004: Baseline API-role grants (infrastructure fix)
--
-- Tables created via the SQL editor / CLI run as the `postgres` role do NOT
-- receive the hosted platform's automatic privileges (ALTER DEFAULT
-- PRIVILEGES only covers roles the platform controls). Result: every API
-- request — anon, authenticated, and service_role — failed with
-- "permission denied for table …" even though RLS policies were correct.
--
-- This migration restores the standard hosted-Supabase baseline: USAGE on
-- the schema + full table/sequence privileges for the three API roles.
-- Security is unchanged: every table keeps RLS ENABLED with owner-scoped
-- policies, so privileges only decide *who may ask*, RLS decides *what they
-- see*. Nothing here replaces or alters any existing object.
--
-- ALTER DEFAULT PRIVILEGES below execute as the role running this file
-- (postgres), so future tables created via CLI `db push` inherit grants.
-- ═══════════════════════════════════════════════════════════════════════════

-- Schema access for all API roles.
grant usage on schema public to anon, authenticated, service_role;

-- Existing tables/sequences/functions (idempotent).
grant all on all tables    in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;

-- Future objects created by this role (idempotent).
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to anon, authenticated, service_role;
