-- RPC and security tests. Run on a Postgres that has tests/00_supabase_standin.sql and setup.sql applied:
--   psql -v ON_ERROR_STOP=1 -f tests/rpc_tests.sql
-- Any failed assertion raises an exception and stops the script.
\set ON_ERROR_STOP on
\set QUIET on

reset role;
create schema if not exists t;
grant usage on schema t to anon, authenticated;
create or replace function t.ok(c boolean, msg text) returns void language plpgsql as
$$ begin if c is distinct from true then raise exception 'FAIL: %', msg; end if; end $$;
create or replace function t.fails(q text, pat text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm ~* pat then return; end if;
    raise exception 'FAIL: wrong error for [%]: %', q, sqlerrm;
  end;
  raise exception 'FAIL: expected error /%/ from [%]', pat, q;
end $$;
create or replace function t.g(k text) returns uuid language sql as $$ select current_setting('t.' || k)::uuid $$;
create or replace function t.s(k text, v text) returns void language sql as $$ select set_config('t.' || k, v, false) $$;

\set A '''aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'''
\set B '''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'''
\set asA 'reset role; set role authenticated; set request.jwt.claim.sub = ' :A ';'
\set asB 'reset role; set role authenticated; set request.jwt.claim.sub = ' :B ';'
\set asAnon 'reset role; set role anon; set request.jwt.claim.sub = '''';'
\set asRoot 'reset role;'

-- clean slate
:asRoot
truncate auth.users cascade;
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  (:A, 'ada@example.com', '{"full_name":"Ada Lovelace","picture":"https://img.example/ada.png"}', '{"provider":"google","providers":["google"]}'),
  (:B, 'bob.builder@example.com', '{}', '{"provider":"email","providers":["email"]}');
insert into auth.identities (user_id, provider) values (:A, 'google'), (:A, 'email');

-- ============ profile trigger + backfill ============
do $$ begin
  perform t.ok((select display_name from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 'Ada Lovelace', 'trigger uses full_name');
  perform t.ok((select avatar_url from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 'https://img.example/ada.png', 'trigger uses picture');
  perform t.ok((select display_name from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 'bob.builder', 'fallback to email local part');
  perform t.ok((select avatar_color from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') ~ '^#[0-9a-f]{6}$', 'avatar color seeded');
end $$;

-- ============ A: decks ============
:asA
do $$
declare r jsonb;
begin
  r := public.deck_create(null, '  Biology  ', '#112233', null, 'Cells and more');
  perform t.s('dA', r->>'id');
  perform t.ok(r->>'name' = 'Biology', 'name trimmed');
  perform t.ok(r->>'description' = 'Cells and more', 'description stored');
  r := public.deck_create(gen_random_uuid(), 'Cells', null, t.g('dA'), '');
  perform t.s('dA1', r->>'id');
  perform t.ok(r->>'color' = '#7cc4b4', 'default color');
  r := public.deck_create('cccccccc-0000-0000-0000-000000000001', 'Organelles', '#abcdef', t.g('dA1'));
  perform t.ok(r->>'id' = 'cccccccc-0000-0000-0000-000000000001', 'client supplied id respected');
  perform t.s('dA2', r->>'id');

  perform t.fails($q$select public.deck_create(null, '   ', null, null)$q$, 'invalid: deck name');
  perform t.fails($q$select public.deck_create(null, repeat('x',121), null, null)$q$, 'invalid: deck name');
  perform t.fails($q$select public.deck_create(null, 'x', 'red', null)$q$, 'invalid: color');
  perform t.fails($q$select public.deck_create(null, 'x', null, null, repeat('d',501))$q$, 'invalid: description');
  perform t.fails($q$select public.deck_create(null, 'x', null, gen_random_uuid())$q$, 'not_found');

  perform public.deck_update(t.g('dA'), 'Biology 101', null, null);
  perform t.ok((select name from public.decks where id = t.g('dA')) = 'Biology 101', 'rename');
  perform t.ok((select color from public.decks where id = t.g('dA')) = '#112233', 'null color unchanged');
  perform public.deck_update(t.g('dA'), null, '#ff0000', 'New text');
  perform t.ok((select color || description from public.decks where id = t.g('dA')) = '#ff0000New text', 'color+description updated');
  perform public.deck_update(t.g('dA'), null, null, '');
  perform t.ok((select description from public.decks where id = t.g('dA')) = '', 'empty description allowed');
  perform t.fails($q$select public.deck_update(t.g('dA'), '')$q$, 'invalid');
  perform t.fails($q$select public.deck_update(t.g('dA'), null, 'nope')$q$, 'invalid: color');
  perform t.fails($q$select public.deck_update(gen_random_uuid(), 'x')$q$, 'not_found');

  -- move
  perform public.deck_move(t.g('dA2'), null);
  perform t.ok((select parent_id from public.decks where id = t.g('dA2')) is null, 'moved to top level');
  perform public.deck_move(t.g('dA2'), t.g('dA1'));
  perform t.ok((select parent_id from public.decks where id = t.g('dA2')) = t.g('dA1'), 'moved back');
  perform t.fails($q$select public.deck_move(t.g('dA'), t.g('dA2'))$q$, 'invalid: a deck cannot');
  perform t.fails($q$select public.deck_move(t.g('dA'), t.g('dA'))$q$, 'invalid: a deck cannot');
  perform t.fails($q$select public.deck_move(t.g('dA'), gen_random_uuid())$q$, 'not_found');
  perform t.fails($q$select public.deck_move(gen_random_uuid(), null)$q$, 'not_found');
end $$;

-- ============ A: cards ============
do $$
declare n integer;
begin
  n := public.cards_add(t.g('dA'), '[
    {"question":" What is ATP? ","answer":"Energy currency","alt":["ATP"," ","adenosine triphosphate"]},
    {"id":"dddddddd-0000-0000-0000-000000000002","question":"Powerhouse?","answer":"Mitochondria","choices":["Nucleus"," Mitochondria ","Ribosome",""]},
    {"question":"Numbers","answer":"2","choices":[1,2,3]}
  ]'::jsonb);
  perform t.ok(n = 3, 'cards_add returns 3');
  perform t.ok((select question from public.cards where answer = 'Energy currency') = 'What is ATP?', 'question trimmed');
  perform t.ok((select alt from public.cards where answer = 'Energy currency') = array['ATP','adenosine triphosphate'], 'alt cleaned');
  perform t.ok((select choices from public.cards where id = 'dddddddd-0000-0000-0000-000000000002') = '["Nucleus","Mitochondria","Ribosome"]'::jsonb, 'choices cleaned');
  perform t.ok((select choices from public.cards where answer = '2') = '["1","2","3"]'::jsonb, 'numeric choices become text');
  perform t.s('c1', (select id::text from public.cards where answer = 'Energy currency'));
  perform t.ok(public.cards_add(t.g('dA'), '[]') = 0, 'empty array ok');

  perform t.fails($q$select public.cards_add(t.g('dA'), '[{"question":"","answer":"x"}]')$q$, 'card #1.*question is empty');
  perform t.fails($q$select public.cards_add(t.g('dA'), '[{"question":"q","answer":"x"},{"question":"q","answer":" "}]')$q$, 'card #2.*answer is empty');
  perform t.fails($q$select public.cards_add(t.g('dA'), '[{"question":"q","answer":"x","choices":["x"]}]')$q$, 'at least 2 choices');
  perform t.fails($q$select public.cards_add(t.g('dA'), '[{"question":"q","answer":"z","choices":["x","y"]}]')$q$, 'answer must be one of');
  perform t.fails($q$select public.cards_add(t.g('dA'), '[{"question":"q","answer":"x","choices":"x,y"}]')$q$, 'choices must be an array');
  perform t.fails($q$select public.cards_add(t.g('dA'), '{"question":"q"}')$q$, 'must be an array');
  perform t.fails($q$select public.cards_add(t.g('dA'), '[5]')$q$, 'must be an object');
  perform t.fails($q$select public.cards_add(t.g('dA'), (select jsonb_agg(jsonb_build_object('question','q','answer','a')) from generate_series(1,501)))$q$, 'at most 500');
  perform t.fails($q$select public.cards_add(t.g('dA'), '[{"id":"dddddddd-0000-0000-0000-000000000002","question":"q","answer":"a"}]')$q$, 'id already exists');
  perform t.fails($q$select public.cards_add(gen_random_uuid(), '[{"question":"q","answer":"a"}]')$q$, 'not_found');
  perform t.ok((select count(*) from public.cards) = 3, 'failed calls added nothing');
  perform t.ok(public.cards_add(t.g('dA'), (select jsonb_agg(jsonb_build_object('question','q'||i,'answer','a')) from generate_series(1,500) i)) = 500, '500 cards in one call');
  delete from public.cards where question ~ '^q[0-9]+$';

  -- card_update
  perform public.card_update(t.g('c1'), 'What is ATP really?', 'Energy', array['E']::text[], null, t.g('dA1'));
  perform t.ok((select question || answer || deck_id::text from public.cards where id = t.g('c1')) = 'What is ATP really?Energy' || t.g('dA1')::text, 'card updated + moved');
  perform public.card_update(t.g('c1'), 'MC now', 'b', null, '["a","b"]'::jsonb, t.g('dA'));
  perform t.ok((select alt = '{}' and choices is not null from public.cards where id = t.g('c1')), 'alt null -> {} and choices set');
  perform public.card_update(t.g('c1'), 'ID again', 'b', array[]::text[], null, t.g('dA'));
  perform t.ok((select choices is null from public.cards where id = t.g('c1')), 'choices removed');
  perform t.fails($q$select public.card_update(t.g('c1'), 'q', 'z', null, '["a","b"]', t.g('dA'))$q$, 'answer must be one of');
  perform t.fails($q$select public.card_update(t.g('c1'), '', 'a', null, null, t.g('dA'))$q$, 'question is empty');
  perform t.fails($q$select public.card_update(gen_random_uuid(), 'q', 'a', null, null, t.g('dA'))$q$, 'not_found: card');
  perform t.fails($q$select public.card_update(t.g('c1'), 'q', 'a', null, null, gen_random_uuid())$q$, 'not_found: deck');
end $$;

-- ============ A: stats ============
do $$
declare r jsonb; lc timestamptz;
begin
  perform public.deck_update(t.g('dA'), null, null, '');   -- a later transaction than the create
  perform t.ok((select updated_at > created_at from public.decks where id = t.g('dA')), 'deck updated_at touched');
  r := public.stats_record(t.g('c1'), true);
  r := public.stats_record(t.g('c1'), true);
  perform t.ok((r->>'correct')::int = 2 and (r->>'streak')::int = 2 and (r->>'missed')::int = 0 and (r->>'last_result')::int = 1, 'two right');
  lc := (r->>'last_correct')::timestamptz;
  perform pg_sleep(0.01);
  r := public.stats_record(t.g('c1'), false);
  perform t.ok((r->>'correct')::int = 2 and (r->>'streak')::int = 0 and (r->>'missed')::int = 1 and (r->>'last_result')::int = 0, 'wrong resets streak');
  perform t.ok((r->>'last_correct')::timestamptz = lc, 'last_correct kept after wrong');
  r := public.stats_record(t.g('c1'), true);
  perform t.ok((r->>'streak')::int = 1 and (r->>'correct')::int = 3, 'right after wrong');
  r := public.stats_record('dddddddd-0000-0000-0000-000000000002', false);
  perform t.ok(r->>'last_correct' is null and (r->>'missed')::int = 1, 'first answer wrong');
  perform t.fails($q$select public.stats_record(t.g('c1'), null)$q$, 'invalid');
  perform t.fails($q$select public.stats_record(gen_random_uuid(), true)$q$, 'not_found');
  -- card moves, stats stay
  perform public.card_update(t.g('c1'), 'ID again', 'b', null, null, t.g('dA1'));
  perform t.ok((select count(*) from public.card_stats where card_id = t.g('c1')) = 1, 'stats kept when card moves');
end $$;

-- ============ A: library_load ============
do $$
declare l jsonb;
begin
  l := public.library_load();
  perform t.ok(jsonb_typeof(l->'decks') = 'array' and jsonb_array_length(l->'decks') = 3, 'library decks');
  perform t.ok(jsonb_array_length(l->'cards') = 3, 'library cards');
  perform t.ok(jsonb_array_length(l->'stats') = 2, 'library stats');
  perform t.ok((l->'decks'->0) ?& array['id','parent_id','name','color','description','created_at'], 'deck keys');
  perform t.ok((l->'cards'->0) ?& array['id','deck_id','question','answer','alt','choices','created_at'], 'card keys');
  perform t.ok((l->'stats'->0) ?& array['card_id','correct','missed','streak','last_result','last_seen','last_correct'], 'stat keys');
  perform t.ok(jsonb_typeof(l->'cards'->0->'alt') = 'array', 'alt is array');
end $$;

-- ============ A: duplicate / reset ============
do $$
declare nid uuid;
begin
  nid := public.deck_duplicate(t.g('dA'));
  perform t.s('dup', nid::text);
  perform t.ok((select name from public.decks where id = nid) = 'Biology 101 copy', 'copy name');
  perform t.ok((select count(*) from public.decks) = 6, 'whole subtree copied');
  perform t.ok((select count(*) from public.cards) = 6, 'cards copied');
  perform t.ok((select count(*) from public.card_stats) = 2, 'stats not copied');
  perform t.ok((select count(*) from public.decks where parent_id = nid) = 1, 'child of copy');
  perform t.ok((select parent_id from public.decks where id = nid) is null, 'copy sits next to original');
  perform t.fails($q$select public.deck_duplicate(gen_random_uuid())$q$, 'not_found');

  perform t.ok(public.deck_reset_progress(t.g('dup')) = 0, 'reset on fresh copy deletes 0');
  perform t.ok(public.deck_reset_progress(t.g('dA1')) = 1, 'reset subtree deletes c1 stat only');
  perform t.ok((select count(*) from public.card_stats) = 1, 'one stat left');
  perform t.ok(public.deck_reset_progress(t.g('dA')) = 1, 'reset root deletes remaining');
  perform t.fails($q$select public.deck_reset_progress(gen_random_uuid())$q$, 'not_found');
  perform public.deck_delete(t.g('dup'));
  perform t.ok((select count(*) from public.decks) = 3 and (select count(*) from public.cards) = 3, 'delete copy cascades');
end $$;

-- ============ A: sharing ============
do $$
declare tk text; tk2 text;
begin
  tk := public.share_create('deck', t.g('dA'));
  perform t.ok(char_length(tk) = 24, 'token length');
  perform t.ok(public.share_create('deck', t.g('dA')) = tk, 'idempotent');
  perform t.s('tokDeck', tk);
  tk2 := public.share_create('card', t.g('c1'));
  perform t.s('tokCard', tk2);
  perform t.ok(tk2 <> tk, 'different token for card');
  perform t.ok(jsonb_array_length(public.share_list()) = 2, 'share_list has 2');
  perform t.ok((select count(*) from jsonb_array_elements(public.share_list()) e where e->>'kind' = 'deck' and e->>'title' = 'Biology 101' and e->>'target_id' = t.g('dA')::text) = 1, 'share_list deck row');
  perform t.fails($q$select public.share_create('deck', gen_random_uuid())$q$, 'not_found: deck');
  perform t.fails($q$select public.share_create('card', gen_random_uuid())$q$, 'not_found: card');
  perform t.fails($q$select public.share_create('album', gen_random_uuid())$q$, 'invalid');
  perform t.fails($q$insert into public.shares (token, kind, deck_id) values ('zzzzzzzzzzzzzzzzzzzz', 'deck', null)$q$, 'violates check|row-level security');
end $$;

-- ============ anonymous visitor ============
:asAnon
do $$
declare g jsonb; txt text;
begin
  g := public.share_get(current_setting('t.tokDeck'));
  txt := g::text;
  perform t.ok(g->>'kind' = 'deck' and g->>'title' = 'Biology 101' and g->>'owner_name' = 'Ada Lovelace', 'anon reads deck share');
  perform t.ok(jsonb_array_length(g->'deck'->'cards') = 2 and jsonb_array_length(g->'deck'->'subs') = 1, 'deck cards + subs');
  perform t.ok(g->'deck'->'subs'->0->'subs'->0->>'name' = 'Organelles', 'recursion works');
  perform t.ok(txt !~ 'aaaaaaaa-aaaa' and txt !~ 'ada@example.com' and txt !~ '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', 'no ids or email leaked');
  perform t.ok(g->'deck'->'cards'->0 ?& array['question','answer','alt','choices'], 'card keys');
  g := public.share_get(current_setting('t.tokCard'));
  perform t.ok(g->>'kind' = 'card' and g->'card'->>'answer' = 'b', 'anon reads card share');
  perform t.ok(g::text !~ '[0-9a-f]{8}-[0-9a-f]{4}-', 'card share has no ids');
  perform t.ok(public.share_get('nope') is null, 'unknown token -> null');
  perform t.ok(public.share_get(null) is null, 'null token -> null');

  perform t.fails($q$select public.library_load()$q$, 'permission denied');
  perform t.fails($q$select public.deck_create(null,'x',null,null)$q$, 'permission denied');
  perform t.fails($q$select public.deck_update(gen_random_uuid(),'x')$q$, 'permission denied');
  perform t.fails($q$select public.deck_move(gen_random_uuid(),null)$q$, 'permission denied');
  perform t.fails($q$select public.deck_duplicate(gen_random_uuid())$q$, 'permission denied');
  perform t.fails($q$select public.deck_delete(gen_random_uuid())$q$, 'permission denied');
  perform t.fails($q$select public.deck_reset_progress(gen_random_uuid())$q$, 'permission denied');
  perform t.fails($q$select public.cards_add(gen_random_uuid(),'[]')$q$, 'permission denied');
  perform t.fails($q$select public.card_update(gen_random_uuid(),'q','a',null,null,gen_random_uuid())$q$, 'permission denied');
  perform t.fails($q$select public.card_delete(gen_random_uuid())$q$, 'permission denied');
  perform t.fails($q$select public.stats_record(gen_random_uuid(), true)$q$, 'permission denied');
  perform t.fails($q$select public.profile_get()$q$, 'permission denied');
  perform t.fails($q$select public.profile_update('x', null)$q$, 'permission denied');
  perform t.fails($q$select public.auth_event_log('signed_in')$q$, 'permission denied');
  perform t.fails($q$select public.auth_event_recent()$q$, 'permission denied');
  perform t.fails($q$select public.share_create('deck', gen_random_uuid())$q$, 'permission denied');
  perform t.fails($q$select public.share_revoke('x')$q$, 'permission denied');
  perform t.fails($q$select public.share_list()$q$, 'permission denied');
  perform t.fails($q$select public.share_import(current_setting('t.tokDeck'))$q$, 'permission denied');
  perform t.fails($q$select public._card_clean('q','a',null,null)$q$, 'permission denied');
  perform t.fails($q$select public._deck_copy(gen_random_uuid(), null, gen_random_uuid(), null)$q$, 'permission denied');
  perform t.fails($q$select public._profile_ensure(gen_random_uuid())$q$, 'permission denied');
  perform t.fails($q$select * from public.decks$q$, 'permission denied');
  perform t.fails($q$select * from public.shares$q$, 'permission denied');
  perform t.fails($q$select * from public.profiles$q$, 'permission denied');
  perform t.fails($q$insert into public.decks (user_id, name) values (gen_random_uuid(), 'x')$q$, 'permission denied');
end $$;

-- ============ B: isolation ============
:asB
do $$
declare l jsonb; aDeck uuid := t.g('dA'); aCard uuid := t.g('c1');
begin
  l := public.library_load();
  perform t.ok(jsonb_array_length(l->'decks') = 0 and jsonb_array_length(l->'cards') = 0 and jsonb_array_length(l->'stats') = 0, 'B sees nothing of A');
  perform t.ok((select count(*) from public.decks) = 0 and (select count(*) from public.cards) = 0 and (select count(*) from public.card_stats) = 0 and (select count(*) from public.shares) = 0, 'B direct selects empty');
  perform t.ok((select count(*) from public.profiles) = 1, 'B sees only own profile');
  perform t.ok((select count(*) from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 0, 'cannot read A profile');
  update public.profiles set display_name = 'hacked' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  perform t.ok(not found, 'cannot update A profile');

  perform t.fails(format($q$select public.deck_update(%L, 'x')$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.deck_move(%L, null)$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.deck_duplicate(%L)$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.deck_delete(%L)$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.deck_reset_progress(%L)$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.deck_create(null, 'x', null, %L)$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.cards_add(%L, '[{"question":"q","answer":"a"}]')$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.card_update(%L, 'q', 'a', null, null, %L)$q$, aCard, aDeck), 'not_found');
  perform t.fails(format($q$select public.card_delete(%L)$q$, aCard), 'not_found');
  perform t.fails(format($q$select public.stats_record(%L, true)$q$, aCard), 'not_found');
  perform t.fails(format($q$select public.share_create('deck', %L)$q$, aDeck), 'not_found');
  perform t.fails(format($q$select public.share_create('card', %L)$q$, aCard), 'not_found');
  perform t.fails(format($q$select public.share_revoke(%L)$q$, current_setting('t.tokDeck')), 'not_found');
  perform t.ok(jsonb_array_length(public.share_list()) = 0, 'B share_list empty');
  perform t.fails(format($q$insert into public.decks (user_id, name) values (%L, 'x')$q$, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'row-level security');
  perform t.fails(format($q$insert into public.shares (token, kind, deck_id) values ('0123456789abcdef0123', 'deck', %L)$q$, aDeck), 'row-level security');
  perform t.ok(jsonb_array_length(public.auth_event_recent()) = 0, 'B has no events');
end $$;

-- B imports
do $$
declare nid uuid; mine uuid; l jsonb;
begin
  nid := public.share_import(current_setting('t.tokDeck'));
  perform t.s('bImp', nid::text);
  l := public.library_load();
  perform t.ok(jsonb_array_length(l->'decks') = 3 and jsonb_array_length(l->'cards') = 3, 'B imported subtree + cards');
  perform t.ok((select name from public.decks where id = nid) = 'Biology 101' and (select parent_id from public.decks where id = nid) is null, 'import is a top-level deck with original name');
  perform t.ok((select count(*) from public.decks where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 3, 'imported decks owned by B');
  perform t.ok(jsonb_array_length(l->'stats') = 0, 'no stats imported');
  perform t.ok(not exists (select 1 from public.decks where id in (select id from public.decks) and id = t.g('dA')), 'ids are new');

  mine := (public.deck_create(null, 'Mine', null, null)->>'id')::uuid;
  perform t.s('bMine', mine::text);
  nid := public.share_import(current_setting('t.tokDeck'), mine);
  perform t.ok((select parent_id from public.decks where id = nid) = mine, 'import under own deck');
  perform t.fails(format($q$select public.share_import(%L, %L)$q$, current_setting('t.tokDeck'), t.g('dA')), 'not_found: destination');
  perform t.fails($q$select public.share_import('nope')$q$, 'not_found: share');

  perform t.fails(format($q$select public.share_import(%L)$q$, current_setting('t.tokCard')), 'choose a deck');
  perform t.ok(public.share_import(current_setting('t.tokCard'), mine) = mine, 'card import returns deck id');
  perform t.ok((select count(*) from public.cards where deck_id = mine and user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 1, 'card imported');
  perform t.fails(format($q$select public.share_import(%L, %L)$q$, current_setting('t.tokCard'), t.g('dA')), 'not_found: destination');
end $$;

-- ============ A: revoke, delete cascade ============
:asA
do $$
begin
  perform public.share_revoke(current_setting('t.tokCard'));
  perform t.ok(jsonb_array_length(public.share_list()) = 1, 'revoked one');
  perform t.fails(format($q$select public.share_revoke(%L)$q$, current_setting('t.tokCard')), 'not_found');
  perform t.ok(public.share_create('card', t.g('c1')) <> current_setting('t.tokCard'), 'new token after revoke');
end $$;
:asAnon
do $$ begin perform t.ok(public.share_get(current_setting('t.tokCard')) is null, 'revoked token gone'); end $$;
:asA
do $$
begin
  perform public.card_delete(t.g('c1'));
  perform t.ok(jsonb_array_length(public.share_list()) = 1, 'deleting card removes its share');
  perform public.deck_delete(t.g('dA'));
  perform t.ok((select count(*) from public.decks) = 0 and (select count(*) from public.cards) = 0 and (select count(*) from public.card_stats) = 0 and (select count(*) from public.shares) = 0, 'deck delete cascades to everything');
  perform t.fails($q$select public.deck_delete(t.g('dA'))$q$, 'not_found');
end $$;
:asAnon
do $$ begin perform t.ok(public.share_get(current_setting('t.tokDeck')) is null, 'deleted deck share gone'); end $$;

-- ============ B: shares of deleted deck do not affect B's copy ============
:asB
do $$ begin perform t.ok((select count(*) from public.decks) = 7 and (select count(*) from public.cards) = 7, 'B copies are independent'); end $$;

-- ============ profile ============
:asA
do $$
declare p jsonb;
begin
  p := public.profile_get();
  perform t.ok(p->>'display_name' = 'Ada Lovelace' and p->>'email' = 'ada@example.com' and p->>'avatar_url' = 'https://img.example/ada.png', 'profile_get A');
  perform t.ok(p->'providers' = '["email","google"]'::jsonb, 'providers from identities');
  perform t.ok(p ?& array['id','email','display_name','avatar_color','avatar_url','providers','created_at'], 'profile keys');
  p := public.profile_update('  Ada L  ', '#AABBCC');
  perform t.ok(p->>'display_name' = 'Ada L' and p->>'avatar_color' = '#AABBCC', 'profile_update');
  p := public.profile_update(null, null);
  perform t.ok(p->>'display_name' = 'Ada L' and p->>'avatar_color' = '#AABBCC', 'nulls leave unchanged');
  perform t.fails($q$select public.profile_update('   ', null)$q$, 'invalid: display name');
  perform t.fails($q$select public.profile_update(repeat('x', 61), null)$q$, 'invalid: display name');
  perform t.fails($q$select public.profile_update('ok', 'blue')$q$, 'invalid: avatar color');
  perform t.fails($q$select public.profile_update('ok', '#12345')$q$, 'invalid: avatar color');
  perform t.ok(public.profile_update(repeat('x', 60), null)->>'display_name' = repeat('x', 60), '60 chars ok');
end $$;
:asB
do $$ begin
  perform t.ok(public.profile_get()->'providers' = '["email"]'::jsonb, 'providers fall back to app metadata');
  perform t.ok(public.profile_get()->>'display_name' = 'bob.builder', 'B display name unchanged by A');
end $$;
-- a new signup gets a profile via the trigger, and a missing profile is recreated by profile_get
:asRoot
insert into auth.users (id, email, raw_user_meta_data) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'carl@example.com', '{"name":"Carl"}');
delete from public.profiles where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
do $$ begin perform t.ok((select display_name from public.profiles where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc') = 'Carl', 'trigger on signup uses name'); end $$;
:asB
do $$ begin perform t.ok(public.profile_get()->>'display_name' = 'bob.builder', 'profile_get recreates missing profile'); end $$;

-- ============ auth events ============
:asA
do $$
declare r jsonb; i integer;
begin
  perform public.auth_event_log('signed_in', 'google', repeat('u', 300));
  perform public.auth_event_log('signed_out');
  r := public.auth_event_recent(10);
  perform t.ok(jsonb_array_length(r) = 2 and r->0->>'event' = 'signed_out', 'newest first');
  perform t.ok(char_length(r->1->>'user_agent') = 200 and r->1->>'provider' = 'google', 'user agent truncated');
  perform t.fails($q$select public.auth_event_log('hacked')$q$, 'invalid: unknown event');
  perform t.fails($q$select public.auth_event_log(null)$q$, 'invalid: unknown event');
  perform t.ok(jsonb_array_length(public.auth_event_recent(0)) = 1, 'limit clamped up to 1');
  perform t.ok(jsonb_array_length(public.auth_event_recent(-5)) = 1, 'negative limit clamped');
  for i in 1..60 loop perform public.auth_event_log('signed_in'); end loop;
  perform t.ok(jsonb_array_length(public.auth_event_recent(1000)) = 50, 'limit clamped down to 50');
  perform t.ok(jsonb_array_length(public.auth_event_recent()) = 10, 'default 10');
  perform t.fails($q$insert into public.auth_events (user_id, event) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'signed_in')$q$, 'row-level security');
  perform t.fails($q$update public.auth_events set event = 'signed_out'$q$, 'permission denied');
  perform t.fails($q$delete from public.auth_events$q$, 'permission denied');
end $$;
:asB
do $$ begin perform t.ok(jsonb_array_length(public.auth_event_recent()) = 0, 'B cannot see A events'); end $$;

-- ============ deleting a user removes everything ============
:asRoot
delete from auth.users where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
do $$ begin perform t.ok((select count(*) from public.profiles where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') + (select count(*) from public.auth_events where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 0, 'user delete cascades'); end $$;

\echo ALL TESTS PASSED
