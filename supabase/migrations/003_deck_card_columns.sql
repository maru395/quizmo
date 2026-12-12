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
