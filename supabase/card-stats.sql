-- Quizmo memory update: remembers how well you know each card (New, Learning, Forgotten, Mastered).
-- Paste this whole file into Supabase > SQL Editor and click Run.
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

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.card_stats to authenticated;
