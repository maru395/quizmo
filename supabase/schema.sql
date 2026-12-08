-- Quizmo database schema. Paste this whole file into Supabase > SQL Editor and click Run.
-- Safe to run once on a fresh project.

-- 1. DECKS: one row per deck. Subdecks point to their parent with parent_id (any depth).
create table public.decks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id  uuid references public.decks(id) on delete cascade,   -- null = top-level deck
  name       text not null check (char_length(name) between 1 and 120),
  color      text not null default '#2dd4bf',
  created_at timestamptz not null default now()
);

-- 2. CARDS: identification cards have choices = null. Multiple choice cards store the
--    choice texts as a JSON array in choices, and answer is the text of the correct choice.
create table public.cards (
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

create index decks_user_idx   on public.decks (user_id);
create index decks_parent_idx on public.decks (parent_id);
create index cards_deck_idx   on public.cards (deck_id);
create index cards_user_idx   on public.cards (user_id);

-- 3. ROW LEVEL SECURITY: each person can only see and change their own rows.
alter table public.decks enable row level security;
alter table public.cards enable row level security;

-- A policy cannot query its own table directly; use a narrowly scoped definer
-- function to check that a subdeck's parent belongs to the current user.
create or replace function public.user_owns_deck(deck_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.decks d
    where d.id = deck_id
      and d.user_id = (select auth.uid())
  );
$$;

revoke all on function public.user_owns_deck(uuid) from public, anon;
grant execute on function public.user_owns_deck(uuid) to authenticated;

create policy "own decks" on public.decks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (parent_id is null or public.user_owns_deck(parent_id))
  );

create policy "own cards" on public.cards
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.decks d where d.id = deck_id and d.user_id = (select auth.uid()))
  );

-- Table privileges let authenticated users reach these tables through the API;
-- the RLS policies above still restrict access to each user's own rows.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.decks, public.cards to authenticated;
