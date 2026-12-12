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
