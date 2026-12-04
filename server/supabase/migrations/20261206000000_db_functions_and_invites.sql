-- ════════════════════════════════════════════════════════════════════════════
-- Litale · Database Functions, Invite Codes & Triggers (Phase 1)
-- Safe to run more than once in Supabase SQL Editor.
-- ════════════════════════════════════════════════════════════════════════════

-- ── 1. Helper: 6-character uppercase family invite code (omits 0/O/1/I) ─────
create or replace function public.generate_invite_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text := '';
  i int;
begin
  for i in 1..6 loop
    code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return code;
end;
$$;

alter table public.families
  add column if not exists invite_code text;

update public.families
set invite_code = public.generate_invite_code()
where invite_code is null;

alter table public.families
  alter column invite_code set default public.generate_invite_code(),
  alter column invite_code set not null;

create unique index if not exists idx_families_invite_code
  on public.families (upper(invite_code));

-- ── 2. Trigger: automatically keep stories.updated_at current ───────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_stories_updated_at on public.stories;
create trigger trg_stories_updated_at
  before update on public.stories
  for each row execute function public.set_updated_at();

-- ── 3. RPC: atomically create a family and its first owner member ───────────
create or replace function public.create_family_with_owner(
  p_family_id uuid,
  p_user_id uuid,
  p_family_name text,
  p_display_name text,
  p_role text default 'storyteller',
  p_voice_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family public.families;
  v_member public.family_members;
begin
  insert into public.families (id, name)
  values (coalesce(p_family_id, gen_random_uuid()), trim(p_family_name))
  returning * into v_family;

  insert into public.family_members (family_id, user_id, display_name, role, voice_id)
  values (v_family.id, p_user_id, trim(p_display_name), p_role, p_voice_id)
  returning * into v_member;

  return jsonb_build_object(
    'family', to_jsonb(v_family),
    'member', to_jsonb(v_member)
  );
end;
$$;

-- ── 4. RPC: join an existing family using its 6-character invite code ───────
create or replace function public.join_family_by_code(
  p_user_id uuid,
  p_invite_code text,
  p_display_name text,
  p_role text default 'storyteller',
  p_voice_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family public.families;
  v_member public.family_members;
begin
  select * into v_family
  from public.families
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if not found then
    raise exception 'Invalid family invite code.' using errcode = 'P0002';
  end if;

  insert into public.family_members (family_id, user_id, display_name, role, voice_id)
  values (v_family.id, p_user_id, trim(p_display_name), p_role, p_voice_id)
  on conflict (family_id, user_id) do update
    set display_name = excluded.display_name,
        role = excluded.role,
        voice_id = coalesce(excluded.voice_id, public.family_members.voice_id)
  returning * into v_member;

  return jsonb_build_object(
    'family', to_jsonb(v_family),
    'member', to_jsonb(v_member)
  );
end;
$$;

-- ── 5. RPC: family library & member counts ──────────────────────────────────
create or replace function public.get_family_stats(p_family_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'totalStories', (select count(*) from public.stories where family_id = p_family_id),
    'completedBooks', (select count(*) from public.stories where family_id = p_family_id and status = 'illustrated'),
    'totalArtworks', (select count(*) from public.artworks where family_id = p_family_id),
    'memberCount', (select count(*) from public.family_members where family_id = p_family_id)
  );
$$;
