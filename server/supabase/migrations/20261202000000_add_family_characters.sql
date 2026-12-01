-- Family Characters (customizable defaults + custom family members across 6 life stages).
-- Safe to run more than once in Supabase SQL Editor.

create table if not exists public.family_characters (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  design text not null default 'female' check (design in ('female', 'male')),
  is_default boolean not null default false,
  is_customized boolean not null default false,
  template_key text,
  default_expression text not null default 'happy'
    check (default_expression in ('happy', 'sad', 'surprised', 'calm', 'excited', 'angry')),
  stages jsonb not null default '{}'::jsonb,           -- { infant..elderly: { expression, hairStyle, clothing, ... } }
  reference_paths jsonb not null default '{}'::jsonb,  -- { [lifeStage]: { face?: path, full_body?: path } }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_family_characters_family
  on public.family_characters (family_id, is_default desc, created_at asc);

alter table public.family_characters enable row level security;

drop policy if exists "family members manage own characters" on public.family_characters;

create policy "family members manage own characters"
  on public.family_characters for all
  using (exists (
    select 1 from public.family_members fm
    where fm.family_id = family_characters.family_id and fm.user_id = auth.uid()
  ));
