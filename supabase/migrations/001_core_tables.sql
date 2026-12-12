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
