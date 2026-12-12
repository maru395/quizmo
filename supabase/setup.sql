-- Quizmo database setup. GENERATED from supabase/migrations/ (do not edit by hand).
-- Paste this whole file into Supabase > SQL Editor and click Run. Safe to run again.
-- To regenerate after changing a migration: sh build-setup.sh

-- ========================= migrations/001_core_tables.sql =========================
-- 001 · Core tables: decks and cards, with Row Level Security.
-- Safe to run on a fresh project AND on a project that already has these tables.

-- DECKS: one row per deck. Subdecks point to their parent with parent_id (any depth).
create table if not exists public.decks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id  uuid references public.decks(id) on delete cascade,   -- null = top-level deck
  name       text not null check (char_length(name) between 1 and 120),
  color      text not null default '#2dd4bf',
  created_at timestamptz not null default now()
);

-- CARDS: identification cards have choices = null. Multiple choice cards store the
-- choice texts as a JSON array in choices, and answer is the text of the correct choice.
create table if not exists public.cards (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deck_id    uuid not null references public.decks(id) on delete cascade,
  question   text not null,
  answer     text not null,
  alt        text[] not null default '{}',                          -- extra accepted answers
  choices    jsonb,
  created_at timestamptz not null default now(),
  check (choices is null or jsonb_typeof(choices) = 'array')
);

create index if not exists decks_user_idx   on public.decks (user_id);
create index if not exists decks_parent_idx on public.decks (parent_id);
create index if not exists cards_deck_idx   on public.cards (deck_id);
create index if not exists cards_user_idx   on public.cards (user_id);

alter table public.decks enable row level security;
alter table public.cards enable row level security;

-- Ownership check used by the policy below. A policy that selects from its own table
-- ("is the parent deck mine?") makes Postgres fail with "infinite recursion detected in
-- policy", so that one lookup lives in a small function instead.
create or replace function public._owns_deck(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select exists (select 1 from public.decks where id = p_id and user_id = auth.uid()) $$;

revoke all on function public._owns_deck(uuid) from public, anon;
grant execute on function public._owns_deck(uuid) to authenticated;

drop policy if exists "own decks" on public.decks;
create policy "own decks" on public.decks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (parent_id is null or public._owns_deck(parent_id))
  );

drop policy if exists "own cards" on public.cards;
create policy "own cards" on public.cards
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.decks d where d.id = deck_id and d.user_id = (select auth.uid()))
  );

-- Signed-in users reach the tables through the API; the policies above still limit
-- every person to their own rows. Visitors who are not signed in get nothing.
revoke all on public.decks, public.cards from anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.decks, public.cards to authenticated;

-- ========================= migrations/002_card_stats.sql =========================
-- 002 · Card stats: how well each card is remembered (New, Learning, Forgotten, Mastered).
-- Safe to run more than once. It does not touch your decks or cards.

create table if not exists public.card_stats (
  card_id      uuid primary key references public.cards(id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  correct      integer not null default 0 check (correct >= 0),   -- times answered right
  missed       integer not null default 0 check (missed >= 0),    -- times answered wrong
  streak       integer not null default 0 check (streak >= 0),    -- right answers in a row
  last_result  smallint check (last_result in (0, 1)),            -- 1 = right, 0 = wrong
  last_seen    timestamptz,
  last_correct timestamptz,
  updated_at   timestamptz not null default now()
);

create index if not exists card_stats_user_idx on public.card_stats (user_id);

alter table public.card_stats enable row level security;

drop policy if exists "own card stats" on public.card_stats;
create policy "own card stats" on public.card_stats
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.cards c where c.id = card_id and c.user_id = (select auth.uid()))
  );

revoke all on public.card_stats from anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.card_stats to authenticated;

-- ========================= migrations/003_deck_card_columns.sql =========================
-- 003 · Deck description and "last changed" timestamps.

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

alter table public.decks add column if not exists description text not null default ''
  check (char_length(description) <= 500);
alter table public.decks add column if not exists updated_at timestamptz not null default now();
alter table public.cards add column if not exists updated_at timestamptz not null default now();

drop trigger if exists decks_touch on public.decks;
create trigger decks_touch before update on public.decks
  for each row execute function public.touch_updated_at();

drop trigger if exists cards_touch on public.cards;
create trigger cards_touch before update on public.cards
  for each row execute function public.touch_updated_at();

-- ========================= migrations/004_profiles_and_audit.sql =========================
-- 004 · Profiles (display name, avatar) and the sign-in activity log.

create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_color text check (avatar_color ~ '^#[0-9a-fA-F]{6}$'),
  avatar_url   text,                                   -- photo supplied by Google, if any
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke all on public.profiles from anon, authenticated;
grant select, update on public.profiles to authenticated;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Creates the profile row for a user if it does not exist yet. Reads auth.users,
-- so it runs with the owner's rights. Only triggers and other functions call it.
create or replace function public._profile_ensure(p_uid uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  u      auth.users%rowtype;
  v_name text;
  v_pal  text[] := array['#7cc4b4','#8fb4e3','#e3a977','#d99bb5','#9ccb86','#e0c36f','#e48f8a'];
begin
  select * into u from auth.users where id = p_uid;
  if not found then return; end if;
  v_name := left(btrim(coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim(split_part(coalesce(u.email, ''), '@', 1)), ''),
    'Student')), 60);
  insert into public.profiles (id, display_name, avatar_color, avatar_url)
  values (
    u.id,
    v_name,
    v_pal[1 + (abs(hashtext(u.id::text)) % array_length(v_pal, 1))],
    nullif(coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture'), '')
  )
  on conflict (id) do nothing;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  perform public._profile_ensure(new.id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Give every existing user a profile.
do $$
declare r record;
begin
  for r in select id from auth.users loop
    perform public._profile_ensure(r.id);
  end loop;
end;
$$;

revoke all on function public._profile_ensure(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Sign-in activity log (what the Profile page shows as "Recent activity").
create table if not exists public.auth_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event      text not null check (event in
               ('signed_in','signed_out','signed_up','password_changed','password_reset','profile_updated')),
  provider   text check (char_length(provider) <= 40),
  user_agent text check (char_length(user_agent) <= 200),
  created_at timestamptz not null default now()
);

create index if not exists auth_events_user_idx on public.auth_events (user_id, created_at desc);

alter table public.auth_events enable row level security;

drop policy if exists "own auth events read" on public.auth_events;
create policy "own auth events read" on public.auth_events
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own auth events insert" on public.auth_events;
create policy "own auth events insert" on public.auth_events
  for insert to authenticated with check (user_id = (select auth.uid()));

revoke all on public.auth_events from anon, authenticated;
grant select, insert on public.auth_events to authenticated;

-- ========================= migrations/005_sharing.sql =========================
-- 005 · Share links for decks and single cards.

create table if not exists public.shares (
  id         uuid primary key default gen_random_uuid(),
  token      text not null unique check (char_length(token) >= 16),
  owner_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('deck','card')),
  deck_id    uuid references public.decks(id) on delete cascade,
  card_id    uuid references public.cards(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((deck_id is not null)::int + (card_id is not null)::int = 1),
  check ((kind = 'deck' and deck_id is not null) or (kind = 'card' and card_id is not null))
);

create unique index if not exists shares_deck_uidx on public.shares (deck_id) where deck_id is not null;
create unique index if not exists shares_card_uidx on public.shares (card_id) where card_id is not null;
create index if not exists shares_owner_idx on public.shares (owner_id);

alter table public.shares enable row level security;

drop policy if exists "own shares" on public.shares;
create policy "own shares" on public.shares
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (
      (deck_id is not null and exists (select 1 from public.decks d where d.id = deck_id and d.user_id = (select auth.uid())))
      or
      (card_id is not null and exists (select 1 from public.cards c where c.id = card_id and c.user_id = (select auth.uid())))
    )
  );

revoke all on public.shares from anon, authenticated;
grant select, insert, delete on public.shares to authenticated;

-- ========================= migrations/006_procedures.sql =========================
-- 006 · Stored procedures. The app talks to the database only through these functions.
-- They run with the caller's rights (security invoker), so Row Level Security still applies.
-- The three that read other people's data on purpose (profile_get, share_get, share_import)
-- are security definer and check ownership themselves.

------------------------------------------------------------------------------------------
-- Internal helpers (not part of the public API)
------------------------------------------------------------------------------------------

-- Cleans one card and checks it. Returns {question, answer, alt, choices}.
create or replace function public._card_clean(p_question text, p_answer text, p_alt jsonb, p_choices jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  q  text := btrim(coalesce(p_question, ''));
  a  text := btrim(coalesce(p_answer, ''));
  al jsonb := '[]'::jsonb;
  ch jsonb := null;
begin
  if q = '' then raise exception 'invalid: question is empty'; end if;
  if a = '' then raise exception 'invalid: answer is empty'; end if;
  if char_length(q) > 4000 or char_length(a) > 4000 then
    raise exception 'invalid: question or answer is too long (4000 characters max)';
  end if;

  if p_alt is not null and jsonb_typeof(p_alt) = 'array' then
    select coalesce(jsonb_agg(x.t order by x.n), '[]'::jsonb) into al
    from (select btrim(e #>> '{}') as t, n
          from jsonb_array_elements(p_alt) with ordinality as z(e, n)
          where jsonb_typeof(e) in ('string', 'number')) x
    where x.t <> '';
  end if;

  if p_choices is not null and jsonb_typeof(p_choices) <> 'null' then
    if jsonb_typeof(p_choices) <> 'array' then raise exception 'invalid: choices must be an array'; end if;
    select coalesce(jsonb_agg(x.t order by x.n), '[]'::jsonb) into ch
    from (select btrim(e #>> '{}') as t, n
          from jsonb_array_elements(p_choices) with ordinality as z(e, n)
          where jsonb_typeof(e) in ('string', 'number')) x
    where x.t <> '';
    if jsonb_array_length(ch) < 2 then raise exception 'invalid: a multiple choice card needs at least 2 choices'; end if;
    if not exists (select 1 from jsonb_array_elements_text(ch) c where c = a) then
      raise exception 'invalid: the answer must be one of the choices';
    end if;
  end if;

  return jsonb_build_object('question', q, 'answer', a, 'alt', al, 'choices', ch);
end;
$$;

-- Copies a deck, its cards and all subdecks to a new owner. Returns the new root deck id.
create or replace function public._deck_copy(p_src uuid, p_parent uuid, p_owner uuid, p_name text, p_depth integer default 0)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_new uuid := gen_random_uuid();
  s     record;
begin
  if p_depth > 12 then raise exception 'invalid: deck tree is too deep (12 levels max)'; end if;
  insert into public.decks (id, user_id, parent_id, name, color, description, created_at)
  select v_new, p_owner, p_parent, coalesce(p_name, d.name), d.color, d.description,
         case when p_depth = 0 then now() else d.created_at end
  from public.decks d where d.id = p_src;
  if not found then raise exception 'not_found: deck does not exist'; end if;

  insert into public.cards (user_id, deck_id, question, answer, alt, choices, created_at)
  select p_owner, v_new, c.question, c.answer, c.alt, c.choices, c.created_at
  from public.cards c where c.deck_id = p_src order by c.created_at, c.id;

  for s in select id from public.decks where parent_id = p_src order by created_at, id loop
    perform public._deck_copy(s.id, v_new, p_owner, null, p_depth + 1);
  end loop;
  return v_new;
end;
$$;

-- Builds the public JSON of a deck (no ids, no owners). Used by share_get only.
create or replace function public._deck_share_json(p_deck uuid, p_depth integer default 0)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'name', d.name,
    'color', d.color,
    'description', d.description,
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
               'question', c.question, 'answer', c.answer, 'alt', to_jsonb(c.alt), 'choices', c.choices)
             order by c.created_at, c.id)
      from public.cards c where c.deck_id = d.id), '[]'::jsonb),
    'subs', case when p_depth >= 12 then '[]'::jsonb else coalesce((
      select jsonb_agg(public._deck_share_json(s.id, p_depth + 1) order by s.created_at, s.id)
      from public.decks s where s.parent_id = d.id), '[]'::jsonb) end)
  from public.decks d where d.id = p_deck;
$$;

create or replace function public._require_user()
returns uuid
language plpgsql
stable
security invoker
set search_path = public
as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'not_authenticated: sign in first'; end if;
  return v;
end;
$$;

------------------------------------------------------------------------------------------
-- Library
------------------------------------------------------------------------------------------

create or replace function public.library_load()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  return jsonb_build_object(
    'decks', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'parent_id', d.parent_id, 'name', d.name, 'color', d.color,
               'description', d.description, 'created_at', d.created_at)
             order by d.created_at, d.id)
      from public.decks d where d.user_id = v), '[]'::jsonb),
    'cards', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'deck_id', c.deck_id, 'question', c.question, 'answer', c.answer,
               'alt', to_jsonb(c.alt), 'choices', c.choices, 'created_at', c.created_at)
             order by c.created_at, c.id)
      from public.cards c where c.user_id = v), '[]'::jsonb),
    'stats', coalesce((
      select jsonb_agg(jsonb_build_object(
               'card_id', s.card_id, 'correct', s.correct, 'missed', s.missed, 'streak', s.streak,
               'last_result', s.last_result, 'last_seen', s.last_seen, 'last_correct', s.last_correct)
             order by s.card_id)
      from public.card_stats s where s.user_id = v), '[]'::jsonb));
end;
$$;

------------------------------------------------------------------------------------------
-- Decks
------------------------------------------------------------------------------------------

create or replace function public.deck_create(
  p_id uuid, p_name text, p_color text, p_parent_id uuid, p_description text default '')
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v    uuid := public._require_user();
  n    text := btrim(coalesce(p_name, ''));
  col  text := coalesce(p_color, '#7cc4b4');
  des  text := coalesce(p_description, '');
  r    public.decks;
begin
  if char_length(n) not between 1 and 120 then raise exception 'invalid: deck name must be 1 to 120 characters'; end if;
  if col !~ '^#[0-9a-fA-F]{6}$' then raise exception 'invalid: color must look like #aabbcc'; end if;
  if char_length(des) > 500 then raise exception 'invalid: description is longer than 500 characters'; end if;
  if p_parent_id is not null and not exists (select 1 from public.decks where id = p_parent_id and user_id = v) then
    raise exception 'not_found: parent deck does not exist';
  end if;
  insert into public.decks (id, user_id, parent_id, name, color, description)
  values (coalesce(p_id, gen_random_uuid()), v, p_parent_id, n, col, des)
  returning * into r;
  return jsonb_build_object('id', r.id, 'parent_id', r.parent_id, 'name', r.name, 'color', r.color,
                            'description', r.description, 'created_at', r.created_at);
end;
$$;

create or replace function public.deck_update(
  p_id uuid, p_name text default null, p_color text default null, p_description text default null)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  if p_name is not null and char_length(btrim(p_name)) not between 1 and 120 then
    raise exception 'invalid: deck name must be 1 to 120 characters';
  end if;
  if p_color is not null and p_color !~ '^#[0-9a-fA-F]{6}$' then raise exception 'invalid: color must look like #aabbcc'; end if;
  if p_description is not null and char_length(p_description) > 500 then
    raise exception 'invalid: description is longer than 500 characters';
  end if;
  update public.decks
     set name        = coalesce(btrim(p_name), name),
         color       = coalesce(p_color, color),
         description = coalesce(p_description, description)
   where id = p_id and user_id = v;
  if not found then raise exception 'not_found: deck does not exist'; end if;
end;
$$;

create or replace function public.deck_move(p_id uuid, p_parent_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  if not exists (select 1 from public.decks where id = p_id and user_id = v) then
    raise exception 'not_found: deck does not exist';
  end if;
  if p_parent_id is not null then
    if not exists (select 1 from public.decks where id = p_parent_id and user_id = v) then
      raise exception 'not_found: destination deck does not exist';
    end if;
    if exists (
      with recursive t as (
        select id from public.decks where id = p_id and user_id = v
        union all
        select d.id from public.decks d join t on d.parent_id = t.id where d.user_id = v)
      select 1 from t where id = p_parent_id) then
      raise exception 'invalid: a deck cannot be moved into itself or one of its subdecks';
    end if;
  end if;
  update public.decks set parent_id = p_parent_id where id = p_id and user_id = v;
end;
$$;

create or replace function public.deck_duplicate(p_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v    uuid := public._require_user();
  src  public.decks;
begin
  select * into src from public.decks where id = p_id and user_id = v;
  if not found then raise exception 'not_found: deck does not exist'; end if;
  return public._deck_copy(p_id, src.parent_id, v, left(src.name, 114) || ' copy', 0);
end;
$$;

create or replace function public.deck_delete(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  delete from public.decks where id = p_id and user_id = v;
  if not found then raise exception 'not_found: deck does not exist'; end if;
end;
$$;

create or replace function public.deck_reset_progress(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v uuid := public._require_user();
  n integer;
begin
  if not exists (select 1 from public.decks where id = p_id and user_id = v) then
    raise exception 'not_found: deck does not exist';
  end if;
  with recursive t as (
    select id from public.decks where id = p_id and user_id = v
    union all
    select d.id from public.decks d join t on d.parent_id = t.id where d.user_id = v)
  delete from public.card_stats s
   where s.user_id = v
     and s.card_id in (select c.id from public.cards c where c.user_id = v and c.deck_id in (select id from t));
  get diagnostics n = row_count;
  return n;
end;
$$;

------------------------------------------------------------------------------------------
-- Cards
------------------------------------------------------------------------------------------

create or replace function public.cards_add(p_deck_id uuid, p_cards jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v     uuid := public._require_user();
  el    jsonb;
  i     integer := 0;
  clean jsonb;
begin
  if p_cards is null or jsonb_typeof(p_cards) <> 'array' then raise exception 'invalid: cards must be an array'; end if;
  if jsonb_array_length(p_cards) > 500 then raise exception 'invalid: add at most 500 cards per call'; end if;
  if not exists (select 1 from public.decks where id = p_deck_id and user_id = v) then
    raise exception 'not_found: deck does not exist';
  end if;

  for el in select value from jsonb_array_elements(p_cards) loop
    i := i + 1;
    begin
      if jsonb_typeof(el) <> 'object' then raise exception 'invalid: card must be an object'; end if;
      clean := public._card_clean(el ->> 'question', el ->> 'answer', el -> 'alt', el -> 'choices');
      insert into public.cards (id, user_id, deck_id, question, answer, alt, choices)
      values (
        coalesce(nullif(el ->> 'id', '')::uuid, gen_random_uuid()), v, p_deck_id,
        clean ->> 'question', clean ->> 'answer',
        array(select jsonb_array_elements_text(clean -> 'alt')),
        case when jsonb_typeof(clean -> 'choices') = 'array' then clean -> 'choices' end);
    exception
      when unique_violation then raise exception 'invalid: card #%: id already exists', i;
      when others then raise exception 'invalid: card #%: %', i, regexp_replace(sqlerrm, '^invalid: ', '');
    end;
  end loop;
  return i;
end;
$$;

create or replace function public.card_update(
  p_id uuid, p_question text, p_answer text, p_alt text[], p_choices jsonb, p_deck_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v     uuid := public._require_user();
  clean jsonb;
begin
  clean := public._card_clean(p_question, p_answer, to_jsonb(coalesce(p_alt, '{}'::text[])), p_choices);
  if not exists (select 1 from public.decks where id = p_deck_id and user_id = v) then
    raise exception 'not_found: deck does not exist';
  end if;
  update public.cards
     set question = clean ->> 'question',
         answer   = clean ->> 'answer',
         alt      = array(select jsonb_array_elements_text(clean -> 'alt')),
         choices  = case when jsonb_typeof(clean -> 'choices') = 'array' then clean -> 'choices' end,
         deck_id  = p_deck_id
   where id = p_id and user_id = v;
  if not found then raise exception 'not_found: card does not exist'; end if;
end;
$$;

create or replace function public.card_delete(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  delete from public.cards where id = p_id and user_id = v;
  if not found then raise exception 'not_found: card does not exist'; end if;
end;
$$;

------------------------------------------------------------------------------------------
-- Memory (card stats)
------------------------------------------------------------------------------------------

create or replace function public.stats_record(p_card_id uuid, p_correct boolean)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v uuid := public._require_user();
  r public.card_stats;
begin
  if p_correct is null then raise exception 'invalid: p_correct must be true or false'; end if;
  if not exists (select 1 from public.cards where id = p_card_id and user_id = v) then
    raise exception 'not_found: card does not exist';
  end if;
  insert into public.card_stats (card_id, user_id, correct, missed, streak, last_result, last_seen, last_correct, updated_at)
  values (p_card_id, v,
          case when p_correct then 1 else 0 end,
          case when p_correct then 0 else 1 end,
          case when p_correct then 1 else 0 end,
          case when p_correct then 1 else 0 end,
          now(),
          case when p_correct then now() end,
          now())
  on conflict (card_id) do update
     set correct      = public.card_stats.correct + excluded.correct,
         missed       = public.card_stats.missed + excluded.missed,
         streak       = case when p_correct then public.card_stats.streak + 1 else 0 end,
         last_result  = excluded.last_result,
         last_seen    = excluded.last_seen,
         last_correct = case when p_correct then excluded.last_correct else public.card_stats.last_correct end,
         updated_at   = excluded.updated_at
  returning * into r;
  return jsonb_build_object('card_id', r.card_id, 'correct', r.correct, 'missed', r.missed, 'streak', r.streak,
                            'last_result', r.last_result, 'last_seen', r.last_seen, 'last_correct', r.last_correct);
end;
$$;

------------------------------------------------------------------------------------------
-- Profile
------------------------------------------------------------------------------------------

-- security definer: it reads auth.users and auth.identities, which signed-in users cannot.
create or replace function public.profile_get()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v    uuid := auth.uid();
  u    record;
  p    public.profiles;
  prov text[];
begin
  if v is null then raise exception 'not_authenticated: sign in first'; end if;
  perform public._profile_ensure(v);
  select email, raw_app_meta_data into u from auth.users where id = v;
  select * into p from public.profiles where id = v;
  if not found then raise exception 'not_found: profile does not exist'; end if;
  select array_agg(distinct i.provider order by i.provider) into prov from auth.identities i where i.user_id = v;
  if prov is null then
    select array_agg(x order by x) into prov
    from jsonb_array_elements_text(coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb)) x;
  end if;
  return jsonb_build_object(
    'id', p.id, 'email', u.email, 'display_name', p.display_name, 'avatar_color', p.avatar_color,
    'avatar_url', p.avatar_url, 'providers', to_jsonb(coalesce(prov, '{}'::text[])), 'created_at', p.created_at);
end;
$$;

-- Null means "leave unchanged".
create or replace function public.profile_update(p_display_name text, p_avatar_color text)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v uuid := public._require_user();
  n text := btrim(p_display_name);
begin
  if p_display_name is not null and char_length(n) not between 1 and 60 then
    raise exception 'invalid: display name must be 1 to 60 characters';
  end if;
  if p_avatar_color is not null and p_avatar_color !~ '^#[0-9a-fA-F]{6}$' then
    raise exception 'invalid: avatar color must look like #aabbcc';
  end if;
  perform public.profile_get();   -- makes sure the row exists
  update public.profiles
     set display_name = coalesce(n, display_name),
         avatar_color = coalesce(p_avatar_color, avatar_color)
   where id = v;
  return public.profile_get();
end;
$$;

------------------------------------------------------------------------------------------
-- Sign-in activity log
------------------------------------------------------------------------------------------

create or replace function public.auth_event_log(p_event text, p_provider text default null, p_user_agent text default null)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  if p_event is null or p_event not in
     ('signed_in','signed_out','signed_up','password_changed','password_reset','profile_updated') then
    raise exception 'invalid: unknown event';
  end if;
  insert into public.auth_events (user_id, event, provider, user_agent)
  values (v, p_event, left(p_provider, 40), left(p_user_agent, 200));
end;
$$;

create or replace function public.auth_event_recent(p_limit integer default 10)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'event', e.event, 'provider', e.provider, 'user_agent', e.user_agent, 'created_at', e.created_at)
           order by e.created_at desc, e.id desc)
    from (select * from public.auth_events where user_id = v
          order by created_at desc, id desc
          limit greatest(1, least(coalesce(p_limit, 10), 50))) e), '[]'::jsonb);
end;
$$;

------------------------------------------------------------------------------------------
-- Sharing
------------------------------------------------------------------------------------------

create or replace function public.share_create(p_kind text, p_target uuid)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v uuid := public._require_user();
  t text;
begin
  if p_kind not in ('deck', 'card') then raise exception 'invalid: kind must be deck or card'; end if;
  if p_kind = 'deck' then
    if not exists (select 1 from public.decks where id = p_target and user_id = v) then
      raise exception 'not_found: deck does not exist';
    end if;
    select token into t from public.shares where deck_id = p_target and owner_id = v;
  else
    if not exists (select 1 from public.cards where id = p_target and user_id = v) then
      raise exception 'not_found: card does not exist';
    end if;
    select token into t from public.shares where card_id = p_target and owner_id = v;
  end if;
  if t is not null then return t; end if;

  t := substr(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 1, 24);
  insert into public.shares (token, owner_id, kind, deck_id, card_id)
  values (t, v, p_kind,
          case when p_kind = 'deck' then p_target end,
          case when p_kind = 'card' then p_target end);
  return t;
end;
$$;

create or replace function public.share_revoke(p_token text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  delete from public.shares where token = p_token and owner_id = v;
  if not found then raise exception 'not_found: share link does not exist'; end if;
end;
$$;

create or replace function public.share_list()
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare v uuid := public._require_user();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'token', s.token, 'kind', s.kind, 'target_id', coalesce(s.deck_id, s.card_id),
             'title', coalesce(left(d.name, 80), left(c.question, 80)), 'created_at', s.created_at)
           order by s.created_at desc, s.id)
    from public.shares s
    left join public.decks d on d.id = s.deck_id
    left join public.cards c on c.id = s.card_id
    where s.owner_id = v), '[]'::jsonb);
end;
$$;

-- Public: anyone with the link can read what was shared. Returns null for an unknown token.
create or replace function public.share_get(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  s     public.shares;
  owner text;
  d     public.decks;
  c     public.cards;
begin
  select * into s from public.shares where token = p_token;
  if not found then return null; end if;
  select display_name into owner from public.profiles where id = s.owner_id;
  owner := coalesce(owner, 'Someone');

  if s.kind = 'deck' then
    select * into d from public.decks where id = s.deck_id;
    if not found then return null; end if;
    return jsonb_build_object('kind', 'deck', 'title', d.name, 'color', d.color, 'owner_name', owner,
                              'deck', public._deck_share_json(d.id, 0));
  end if;

  select * into c from public.cards where id = s.card_id;
  if not found then return null; end if;
  return jsonb_build_object('kind', 'card', 'title', left(c.question, 80), 'owner_name', owner,
           'card', jsonb_build_object('question', c.question, 'answer', c.answer,
                                      'alt', to_jsonb(c.alt), 'choices', c.choices));
end;
$$;

-- Copies a shared deck (or card) into the signed-in person's own library.
create or replace function public.share_import(p_token text, p_deck_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v uuid := auth.uid();
  s public.shares;
begin
  if v is null then raise exception 'not_authenticated: sign in first'; end if;
  select * into s from public.shares where token = p_token;
  if not found then raise exception 'not_found: share link does not exist'; end if;

  if p_deck_id is not null and not exists (select 1 from public.decks where id = p_deck_id and user_id = v) then
    raise exception 'not_found: destination deck does not exist';
  end if;

  if s.kind = 'deck' then
    return public._deck_copy(s.deck_id, p_deck_id, v, null, 0);
  end if;

  if p_deck_id is null then raise exception 'invalid: choose a deck to add the card to'; end if;
  insert into public.cards (user_id, deck_id, question, answer, alt, choices)
  select v, p_deck_id, c.question, c.answer, c.alt, c.choices from public.cards c where c.id = s.card_id;
  if not found then raise exception 'not_found: card does not exist'; end if;
  return p_deck_id;
end;
$$;

------------------------------------------------------------------------------------------
-- Permissions: nobody gets anything by default, then grant exactly what is needed.
------------------------------------------------------------------------------------------

revoke all on function
  public.touch_updated_at(),
  public._card_clean(text, text, jsonb, jsonb),
  public._deck_copy(uuid, uuid, uuid, text, integer),
  public._deck_share_json(uuid, integer),
  public._require_user(),
  public.library_load(),
  public.deck_create(uuid, text, text, uuid, text),
  public.deck_update(uuid, text, text, text),
  public.deck_move(uuid, uuid),
  public.deck_duplicate(uuid),
  public.deck_delete(uuid),
  public.deck_reset_progress(uuid),
  public.cards_add(uuid, jsonb),
  public.card_update(uuid, text, text, text[], jsonb, uuid),
  public.card_delete(uuid),
  public.stats_record(uuid, boolean),
  public.profile_get(),
  public.profile_update(text, text),
  public.auth_event_log(text, text, text),
  public.auth_event_recent(integer),
  public.share_create(text, uuid),
  public.share_revoke(text),
  public.share_list(),
  public.share_get(text),
  public.share_import(text, uuid)
  from public, anon, authenticated;

-- Helpers that signed-in callers run indirectly through the functions below.
grant execute on function
  public.touch_updated_at(),
  public._card_clean(text, text, jsonb, jsonb),
  public._deck_copy(uuid, uuid, uuid, text, integer),
  public._deck_share_json(uuid, integer),
  public._require_user()
  to authenticated;

-- The public API.
grant execute on function
  public.library_load(),
  public.deck_create(uuid, text, text, uuid, text),
  public.deck_update(uuid, text, text, text),
  public.deck_move(uuid, uuid),
  public.deck_duplicate(uuid),
  public.deck_delete(uuid),
  public.deck_reset_progress(uuid),
  public.cards_add(uuid, jsonb),
  public.card_update(uuid, text, text, text[], jsonb, uuid),
  public.card_delete(uuid),
  public.stats_record(uuid, boolean),
  public.profile_get(),
  public.profile_update(text, text),
  public.auth_event_log(text, text, text),
  public.auth_event_recent(integer),
  public.share_create(text, uuid),
  public.share_revoke(text),
  public.share_list(),
  public.share_import(text, uuid)
  to authenticated;

-- Viewing a share link does not need an account.
grant execute on function public.share_get(text) to anon, authenticated;

