-- Keep what story understanding found, so pictures can be drawn from checked facts and the
-- parent can answer the questions about the story.
--   scenes.details     : place, time and weather (each said/guess/none), who gives what to whom,
--                        the main action and feelings with their quotes
--   stories.story_notes: questions for the parent, misheard words, planned events, fixes
-- For databases created from schema.sql before this change. Safe to run more than once.

alter table public.stories
  add column if not exists story_notes jsonb not null default '{}'::jsonb;

alter table public.scenes
  add column if not exists details jsonb not null default '{}'::jsonb;
