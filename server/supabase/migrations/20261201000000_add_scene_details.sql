-- Keep the SceneDivider's structured output so coloring page prompts can be built from it.
-- For databases created from schema.sql before this change. Safe to run more than once.

alter table public.stories
  add column if not exists story_characters jsonb not null default '[]'::jsonb;

alter table public.scenes
  add column if not exists characters jsonb not null default '[]'::jsonb,
  add column if not exists setting text,
  add column if not exists time_of_day text,
  add column if not exists objects jsonb not null default '[]'::jsonb;
