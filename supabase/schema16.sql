-- Focusfamily 第16段階: 友だちの家に遊びに行く（庭に置いたものとキャラクターを、見せると決めた人の家だけ、友だちだけが見られる）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema15.sql のあと）。何度実行しても壊れない。
-- いちばん下に「できました」と出たら終わり。書き換えるところはない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema13.sql → schema14.sql → schema15.sql → schema16.sql の順で実行する。
-- 前のアプリも、このファイルを実行したあとそのまま動く（前からある関数の名前・引数・返す列は変えていない）。
--
-- 決まり:
--   ・家を見られるのは、おたがいに「友だち」になっている人だけ。家の人が「見せる」を選ぶまでは、だれにも見えない（はじめは見せない）。
--   ・「見せない」にすると、サーバーにある庭とキャラクターはすぐに消える。これは、どんなときでも断られない。
--   ・前に押した「見せる」が、おくれて届いても、家は開かない。「見せる」には、その人が知っているいちばん新しい「見せない」のしるしがいる。
--   ・ブロック・友だちをやめた・利用停止・引っこしは、見るたびにたしかめる。だから、すぐに効く。
--   ・見られないときの返事は、いつも同じ（null）。どうしてかは教えない。そのときは、来た記録も残らない。
--   ・残すのは、置いたものの種類と場所、キャラクターの見た目だけ。言葉・1つずつの時刻・あかり・持ちものは、形がちがうので受けとらない。
--   ・遊びに行くと、家の人に名前が伝わる。1日に1人1行だけ残り、14日で消える。何時に来たかは残さない。
--
-- 新しい関数（ログインした人だけ）:
--   home_save   家を見せる・見せない、庭とキャラクターを送る / home_state 自分の家のようすと、遊びに来た友だち
--   homes_open  いま行ける友だちの家 / home_visit 友だちの家に行く

do $$ begin
  if to_regprocedure('public.group_card(bigint,int)') is null or not exists (select 1 from public.schema_version where file = '15') then
    raise exception '先に schema15.sql を実行してください（何も変わっていません）';
  end if;
end $$;

-- ---------- 1. 表 ----------
-- 1人に1行。shown 見せる（true）・見せない（false）。行がない=まだ答えていない。見せないときは items も look も空（null）
-- items [[種類, x, z, 向き], …] / look js/avatar.js の形
-- closed いちばん新しい「見せない」のしるし（でたらめな番号。「見せない」が来るたびに変わる。まだ1回もなければ空）
create table if not exists public.homes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  shown boolean,
  items jsonb,
  look jsonb,
  closed uuid,
  updated_at timestamptz not null default now(),
  check (shown is true or (items is null and look is null))
);
alter table public.homes enable row level security;

-- 遊びに来た人。owner 家の人 / visitor 来た人 / day 勉強の日（朝4時から） / told 家の人に知らせた
create table if not exists public.home_visits (
  id bigint generated always as identity primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  visitor uuid not null references auth.users(id) on delete cascade,
  day date not null default public._study_day(now()),
  told boolean not null default false,
  unique (owner, visitor, day)
);
create index if not exists home_visits_visitor on public.home_visits (visitor);
alter table public.home_visits enable row level security;

-- ---------- 2. 形をたしかめる ----------
-- p_lo から p_hi までの整数か（3.5 も 3.0 も 1e400 もだめ）。たくさん呼ぶので、表も設定も使わない軽い関数にする
create or replace function public._home_int(p jsonb, p_lo int, p_hi int) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(p) = 'number' then case when p::numeric between p_lo and p_hi then scale(p::numeric) = 0 else false end else false end;
$$;

-- 見た目の値の1つ: 整数 −1〜99999・短い番号（ローマ字）・色（#rrggbb）・null
create or replace function public._home_val(p jsonb) returns boolean
language sql immutable as $$
  select case jsonb_typeof(p) when 'null' then true when 'number' then public._home_int(p, -1, 99999)
    when 'string' then (p #>> '{}') ~ '^([a-zA-Z0-9_-]{0,24}|#[0-9a-fA-F]{6})$' else false end;
$$;

-- 庭のもの: 400こまで。1つは必ず [種類, x, z, 向き]
create or replace function public._home_items_ok(p jsonb) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(p) is distinct from 'array' then false when jsonb_array_length(p) > 400 then false else not exists (
    select 1 from jsonb_array_elements(p) e where not case when jsonb_typeof(e) <> 'array' then false when jsonb_array_length(e) <> 4 then false when jsonb_typeof(e->0) <> 'string' then false
      else (e->>0) ~ '^[a-z0-9_]{1,24}$' and public._home_int(e->1, 0, 19) and public._home_int(e->2, 0, 19) and public._home_int(e->3, 0, 3) end) end;
$$;

-- 見た目: 24こまで。値は上の形か、着ているもの {"id": …, "color": …}（この2つだけ）
create or replace function public._home_look_ok(p jsonb) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(p) is distinct from 'object' then false when (select count(*) from jsonb_object_keys(p)) > 24 then false else not exists (
    select 1 from jsonb_each(p) e where e.key !~ '^[a-zA-Z0-9]{1,16}$' or not case when jsonb_typeof(e.value) = 'object'
      then (e.value - 'id' - 'color') = '{}' and public._home_val(coalesce(e.value->'id', 'null')) and public._home_val(coalesce(e.value->'color', 'null')) else public._home_val(e.value) end) end;
$$;

-- ---------- 3. 自分の家 ----------
-- p: {"on": true, "closed": home_state が返したしるし, "at": home_state が返した時刻, "items": […], "look": {…}} 見せる / {"on": false} 見せない / {"items": […], "look": {…}} 見せているあいだだけ、新しい庭と見た目にする
--    （3つめで「見せる」にもどることはない。ほかの画面で「見せない」にしたあとや、おくれて届いたときのため）
-- 'ok' / 'old' そのしるしのあとに「見せない」があったか、20秒より前のものなので、見せなかった / 'off' 見せていないので、新しくしなかった / 'bad' 形がちがう（何も変わらない） / 'slow' 1時間に60回まで
-- 'no' ログインしていない・利用停止中 / 'moved' 別の端末に引っこした
-- 「見せない」は、回数にも利用停止にも止められない。いっしょに何が書いてあっても、見せないにする
create or replace function public.home_save(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b boolean := coalesce(jsonb_typeof(p) = 'object', false);
begin
  if uid is null then return 'no'; end if;
  -- 引っこしや「すべて消す」と同じときに呼ばれても、消えたはずの行がもどらないように
  perform pg_advisory_xact_lock(hashtext('account:' || uid));
  if _moved(uid) then return 'moved'; end if;
  if b and p->'on' = 'false' then
    -- しるしは、もう見せていなくても、毎回新しくする: まだ届いていない「見せる」が、あとから開けないように
    insert into homes as h (user_id, shown, closed) values (uid, false, gen_random_uuid())
      on conflict (user_id) do update set shown = false, items = null, look = null, closed = excluded.closed, updated_at = case when h.shown is distinct from false then now() else h.updated_at end;
    return 'ok';
  end if;
  if _banned(uid) then return 'no'; end if;
  if not _rate(uid, 'home_save', 60, 3600) then return 'slow'; end if;
  -- 正しい形なら、どんなに大きくても24kBをこえない。大きすぎるものは、中を見る前に返す
  if not b or pg_column_size(p) > 65536 or coalesce(p->'on', 'true') <> 'true' or (p - case when p ? 'on' then array['on', 'closed', 'at', 'items', 'look'] else array['items', 'look'] end) <> '{}' or not _home_items_ok(p->'items') or not _home_look_ok(p->'look')
    or p ? 'on' and (coalesce(jsonb_typeof(p->'closed'), '') not in ('string', 'null') or coalesce(jsonb_typeof(p->'at'), '') <> 'number') then return 'bad'; end if;
  if p->'on' is null then
    update homes set items = p->'items', look = p->'look', updated_at = now() where user_id = uid and shown and (items, look) is distinct from (p->'items', p->'look');
    return case when exists (select 1 from homes where user_id = uid and shown) then 'ok' else 'off' end;
  end if;
  -- とちゅうで止まっていた「見せる」が、みんなが忘れたころに届いて、家を開けないように: しるしが同じで、しかも20秒以内のものだけ
  if (select closed::text from homes where user_id = uid) is distinct from p->>'closed'
    or extract(epoch from clock_timestamp()) * 1000 - (p->>'at')::numeric not between -1000 and 20000 then return 'old'; end if;
  insert into homes as h (user_id, shown, items, look) values (uid, true, p->'items', p->'look')
    on conflict (user_id) do update set shown = true, items = excluded.items, look = excluded.look, updated_at = now()
      where (h.shown, h.items, h.look) is distinct from (true, excluded.items, excluded.look);
  return 'ok';
exception when foreign_key_violation then return 'no'; -- 「すべて消す」のあと
end $$;

-- マイホームを開いたときに1回呼ぶ。p_seen: 知らせ終わった中で、いちばん大きい id
-- {on: true | false | null まだ答えていない, closed: いちばん新しい「見せない」のしるし, at: いまの時刻（この2つは、「見せる」といっしょに送り返す）, came: [{id, name, handle}] まだ知らせていない友だち（新しい順に10人まで。何日来ても1人1つ）}
create or replace function public.home_state(p_seen bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  if p_seen is not null then update home_visits set told = true where owner = uid and not told and id <= p_seen; end if;
  return jsonb_build_object('on', (select shown from homes where user_id = uid), 'closed', (select closed from homes where user_id = uid), 'at', floor(extract(epoch from clock_timestamp()) * 1000),
    'came', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', p.name, 'handle', p.handle) order by x.id desc)
      from (select max(v.id) as id, v.visitor from home_visits v where v.owner = uid and not v.told and _friends(v.visitor, uid) and not _blocked(v.visitor, uid) group by v.visitor order by 1 desc limit 10) x
        join profiles p on p.user_id = x.visitor), '[]'));
end $$;

-- ---------- 4. 友だちの家 ----------
-- p_o の家に p_uid がいま行けるか。行ける家の一覧（homes_open）と、行くとき（home_visit）で同じ決まりを使う
create or replace function public._home_open(p_o uuid, p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from homes where user_id = p_o and shown) and _friends(p_o, p_uid) and not _blocked(p_o, p_uid) and not _banned(p_o) and not _moved(p_o);
$$;

-- いま行ける友だちの家: [{h: @ID, look: 見た目}]。見た目は、一覧の小さな顔に使う
create or replace function public.homes_open() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('h', p.handle, 'look', h.look) order by p.handle), '[]')
    from friendships f join profiles p on p.user_id = case when f.a = auth.uid() then f.b else f.a end join homes h on h.user_id = p.user_id
  where f.status = 'accepted' and (f.a = auth.uid() or f.b = auth.uid()) and _home_open(p.user_id, auth.uid()) and not _banned(auth.uid()) and not _moved(auth.uid());
$$;

-- p_who: 友だちの@ID。{name, handle, color, look, items} / null 行けない（どうしてかは教えない。1時間に60回をこえたときも同じ）
create or replace function public.home_visit(p_who text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; out jsonb;
begin
  if uid is null or not _rate(uid, 'home_visit', 60, 3600) or _banned(uid) or _moved(uid) then return null; end if;
  o := _who(uid, '@' || ltrim(btrim(coalesce(p_who, '')), '@')); -- 部屋の中だけの番号では探さない
  select jsonb_build_object('name', p.name, 'handle', p.handle, 'color', p.color, 'look', h.look, 'items', h.items) into out
    from homes h join profiles p on p.user_id = h.user_id where h.user_id = o and _home_open(o, uid);
  if out is null then return null; end if;
  insert into home_visits (owner, visitor) values (o, uid) on conflict (owner, visitor, day) do nothing;
  return out;
exception when foreign_key_violation then return null; -- 同じときに、家の人が「すべて消す」をした
end $$;

-- ---------- 5. 片付け ----------
-- 14日より前の遊びに来た記録を、少しずつ消す。schema13.sql の片付け（30秒に1回まで）のあとに動く。うまくいかなくても、呼んだ人の操作は止めない
create or replace function public._home_clean() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from home_visits where day < _study_day(now()) - 14 and id in (select id from home_visits order by id limit 300);
  return null;
exception when others then return null;
end $$;
drop trigger if exists home_clean on public.server_state;
create trigger home_clean after update on public.server_state for each row when (new.key = 'clean') execute function public._home_clean();

-- ---------- 6. 書き出しと引っこし ----------
-- 前からある2つの関数に、1か所ずつ足す（schema13.sql・schema14.sql を実行し直して古い形にもどっていたら、もう一度足す）
do $$
declare r record; f text;
begin
  for r in select * from (values
    -- 見せている庭と見た目、行った日・来た日。名前は、いまも友だちの人だけ
    ('public.my_data()', '''emptied'',', '''home'', (select jsonb_build_object(''on'', shown, ''items'', items, ''look'', look, ''at'', updated_at) from homes where user_id = uid), '
      || '''home_visits'', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(''day'', v.day, ''mine'', v.visitor = uid, ''name'', p.name, ''handle'', p.handle)) order by v.id) from home_visits v '
      || 'left join profiles p on p.user_id = case when v.visitor = uid then v.owner else v.visitor end and _friends(p.user_id, uid) and not _blocked(p.user_id, uid) where uid in (v.owner, v.visitor)), ''[]''), ''emptied'','),
    -- 1つになる2つのアカウントのあいだの行（ほかの行と homes は、アカウントの番号を持つ表として、いっしょに移る）
    ('public._move_rows(uuid,uuid)', 'delete from gifts where (sender = o and receiver = n) or (sender = n and receiver = o);',
      'delete from gifts where (sender = o and receiver = n) or (sender = n and receiver = o);' || chr(10) || '  delete from home_visits where (owner = o and visitor = n) or (owner = n and visitor = o);')) x(fn, was, now)
  loop
    f := pg_get_functiondef(r.fn::regprocedure);
    if position('home_visits' in f) = 0 then
      if position(r.was in f) = 0 then raise exception 'schema13.sql → schema14.sql → schema15.sql をもう一度実行してから、このファイルを実行してください（何も変わっていません）'; end if;
      execute replace(f, r.was, r.now);
    end if;
  end loop;
end $$;

-- ---------- 7. だれが呼べるか ----------
-- 表は関数からだけ使う（だれも直接読めない・書けない）
revoke all on table public.homes, public.home_visits from public, anon, authenticated;
do $$ begin execute format('revoke all on sequence %s from public, anon, authenticated', pg_get_serial_sequence('public.home_visits', 'id')); end $$;
revoke all on function public._home_int(jsonb, int, int), public._home_val(jsonb), public._home_items_ok(jsonb), public._home_look_ok(jsonb), public._home_open(uuid, uuid), public._home_clean() from public, anon, authenticated;
revoke all on function public.home_save(jsonb), public.home_state(bigint), public.homes_open(), public.home_visit(text) from public, anon;
grant execute on function public.home_save(jsonb), public.home_state(bigint), public.homes_open(), public.home_visit(text) to authenticated;

-- いちばん最後: このファイルまで終わったしるし
select public._schema_ran('16');

select 'できました。これで終わりです（schema16.sql）' as "結果";
