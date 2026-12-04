-- ════════════════════════════════════════════════════════════════════════════
-- Litale · Supabase Postgres Schema & Private Storage Buckets
-- Owned by main backend.
-- NOTE: Family character reference tables are managed separately and omitted here.
-- ════════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ── 1. Families & Membership ────────────────────────────────────────────────
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null default 'storyteller' check (role in ('storyteller', 'guardian', 'child')),
  voice_id text,
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

-- ── 2. Stories & Recordings (stores file paths only; signed URLs from API) ──
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null,
  narrator_name text not null,
  prompt_id text,
  duration_seconds integer not null default 0,
  audio_path text,                           -- recordings/{familyId}/{storyId}.{ext}
  status text not null default 'recorded'
    check (status in ('recorded', 'reviewed', 'characters_approved', 'illustrated')),
  story_approved boolean not null default false,
  characters_approved boolean not null default false,
  approved_character_ids uuid[] not null default '{}',
  transcript text,                           -- Transcript.text
  word_timings jsonb,                        -- Transcript.words: [{ word, start, end }]
  story_characters jsonb not null default '[]'::jsonb, -- SceneDivider people: [{ id, role, name, clothing, kind, gender, look, outfit, ageThen, ageNow, ... }]
  story_notes jsonb not null default '{}'::jsonb, -- questions for the parent, misheard words, planned events, fixes
  illustrations jsonb not null default '{}'::jsonb, -- child step-3 fills/strokes/captions
  kept_pages jsonb not null default '{}'::jsonb,   -- accepted coloring page per scene: { [sceneId]: { generationId, ... } }
  page_history jsonb not null default '{}'::jsonb, -- earlier pages per scene
  cover jsonb,                                     -- the book cover the family chose
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_stories_family_created on public.stories (family_id, created_at desc);

-- ── 3. Scenes (1 to 4 scenes per story; sentence_start/end NOT stored) ─────
create table if not exists public.scenes (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories(id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  title text,
  text text not null,
  visual text not null default '',
  audio_start double precision,
  audio_end double precision,
  characters jsonb not null default '[]'::jsonb, -- [{ character_id, life_stage, action, where?, status? }]
  setting text,
  time_of_day text,
  objects jsonb not null default '[]'::jsonb,    -- up to 3 key objects (strings)
  details jsonb not null default '{}'::jsonb,    -- place/time/weather with said|guess|none, hand-over, main action, feelings
  unique (story_id, position)
);

-- ── 4. Coloring Pages (append-only per generationId; never overwrite) ───────
create table if not exists public.coloring_pages (
  generation_id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references public.scenes(id) on delete cascade,
  story_id uuid not null references public.stories(id) on delete cascade,
  family_id uuid not null references public.families(id) on delete cascade,
  status text not null check (status in ('ready_for_review', 'accepted', 'rejected', 'failed')),
  raw_path text,                             -- illustrations/{familyId}/scenes/{sceneId}/{generationId}.raw.jpg
  page_path text,                            -- illustrations/{familyId}/scenes/{sceneId}/{generationId}.png
  width integer not null default 1024,
  height integer not null default 1024,
  model text not null default '',
  seed bigint not null default 0,
  characters jsonb not null default '[]'::jsonb, -- [{ characterId, life_stage }]
  created_at timestamptz not null default now(),
  error_message text,
  constraint coloring_pages_failed_paths_null check (
    (status = 'failed' and raw_path is null and page_path is null) or status <> 'failed'
  )
);

create index if not exists idx_coloring_pages_scene on public.coloring_pages (scene_id, created_at desc);

-- ── 5. Child Artworks (file paths inside private "artworks" bucket) ─────────
create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  scene_id uuid not null references public.scenes(id) on delete cascade,
  artwork_path text not null,                -- artworks/{familyId}/{sceneId}/{artworkId}.png
  created_at timestamptz not null default now()
);

-- ── 6. Private Storage Buckets (NO public URLs; API issues signed URLs) ─────
insert into storage.buckets (id, name, public)
values
  ('recordings', 'recordings', false),
  ('artworks', 'artworks', false),
  ('illustrations', 'illustrations', false)
on conflict (id) do update set public = false;

-- ── 7. Row Level Security (scoped to family_members) ────────────────────────
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.stories enable row level security;
alter table public.scenes enable row level security;
alter table public.coloring_pages enable row level security;
alter table public.artworks enable row level security;

create policy "family members read own membership"
  on public.family_members for select
  using (auth.uid() = user_id);

create policy "family members access own family"
  on public.families for select
  using (exists (
    select 1 from public.family_members fm
    where fm.family_id = families.id and fm.user_id = auth.uid()
  ));

create policy "family members manage own stories"
  on public.stories for all
  using (exists (
    select 1 from public.family_members fm
    where fm.family_id = stories.family_id and fm.user_id = auth.uid()
  ));

create policy "family members manage own scenes"
  on public.scenes for all
  using (exists (
    select 1 from public.stories s
    join public.family_members fm on fm.family_id = s.family_id
    where s.id = scenes.story_id and fm.user_id = auth.uid()
  ));

create policy "family members manage own coloring pages"
  on public.coloring_pages for all
  using (exists (
    select 1 from public.family_members fm
    where fm.family_id = coloring_pages.family_id and fm.user_id = auth.uid()
  ));

create policy "family members manage own artworks"
  on public.artworks for all
  using (exists (
    select 1 from public.family_members fm
    where fm.family_id = artworks.family_id and fm.user_id = auth.uid()
  ));
