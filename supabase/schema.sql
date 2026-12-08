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

create policy "own decks" on public.decks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (parent_id is null or exists (
      select 1 from public.decks p where p.id = parent_id and p.user_id = (select auth.uid())))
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

-- 4. CARD STATS: how well each card is remembered (added in the memory update).
--    Same as supabase/card-stats.sql. Existing projects run that file instead of this one.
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

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.card_stats to authenticated;
