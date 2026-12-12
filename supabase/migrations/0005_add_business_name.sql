-- ═══════════════════════════════════════════════════════════════════════════
-- BRIGHT EDGE AI — 0004: Add missing business_name column to websites
-- The 0003 migration added business_description but not business_name
-- ═══════════════════════════════════════════════════════════════════════════

alter table public.websites
  add column if not exists business_name text;