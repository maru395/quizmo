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
