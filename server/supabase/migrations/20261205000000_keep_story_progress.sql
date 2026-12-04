-- Keep everything the app saves on a story, so books survive a server restart:
--   kept_pages   : the accepted coloring page of each scene   { [sceneId]: { generationId, ... } }
--   page_history : earlier pages made for each scene           { [sceneId]: [...] }
--   cover        : the book cover the family chose
-- Safe to run more than once.

alter table public.stories
  add column if not exists kept_pages jsonb not null default '{}'::jsonb,
  add column if not exists page_history jsonb not null default '{}'::jsonb,
  add column if not exists cover jsonb;
