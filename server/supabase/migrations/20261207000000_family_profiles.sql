-- ════════════════════════════════════════════════════════════════════════════
-- Litale · Shared-Device Family Profiles Migration
-- Allows one signed-in parent account to create multiple local family profiles
-- (e.g., Lola, Lolo, Child) under the same family without separate auth emails.
-- ════════════════════════════════════════════════════════════════════════════

alter table public.family_members
  alter column user_id drop not null;

alter table public.family_members
  add column if not exists avatar_color text;
