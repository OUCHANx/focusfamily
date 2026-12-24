-- Focusfamily 第14段階: 運営の道具（通報を1つの一覧で・名前のない数字・お知らせ・感想・データベースの番号）と、
--   応援・今週のボード・招待の数え方・友だちへの約束・記録を消す・グループの今週
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema13.sql のあと）。何度実行しても壊れない。
-- いちばん下に「できました」と出たら終わり。書き換えるところはない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema13.sql → schema14.sql の順で実行する（schema12.sql はいらない）。
--   運営の画面（admin.html）は、足りないファイルや、もう一度実行するファイルがあると知らせる。
-- 前のアプリと前の運営の画面も、このファイルを実行したあとそのまま動く（前からある関数の名前・引数・返す列は変えていない）。
--
-- 決まり:
--   ・運営の合言葉は、このファイルでは決めない・変えない（決め方は schema11.sql のはじめ）。合言葉のまちがいが同じ場所から15分に5回あると、
--     そのあとは確かめずに、すぐ「あと何秒待つ」と返す。入場券（12時間）で開いている画面は止まらない。ほかの場所からのまちがいで、運営が待たされることもない。
--   ・使い方の数字は、1行ずつは90日。そのあとは1日ごとの合計だけを残す（だれのものかは残らない）。1日は朝4時、1週間は月曜の朝4時（日本時間）に始まる。
--   ・使い方の数字に、文は入れない（数・はい/いいえ・短い英数字だけ。プログラムのまちがい 'err' だけは英語の文を120字まで）。
--   ・合計の時間・連続日数・回数は、友だちにだけ、本人がオンにしたときだけ見せる。
--   ・応援はただ。同じ人には1日1回。13歳未満と、まだ答えていない人に届くのは友だちからだけ（送った人への返事は同じ）。
--   ・招待は、招待した人が、リンクを開いたあとに合わせて25分勉強したときに1人と数える（これまでに数えた分は、そのまま残る）。
--   ・今週のボードは「自分の目標に届いた日の数」、同じなら時間（1日600分まで）。出るのは5人までと自分。「出ない」を選んだ人は出ない。0日の人は出さない。
--   ・運営が空にした名前・夢・科目は、本人の端末から同じものがもう一度届いても使わない（1年）。残すのは、元の言葉がわからない形のしるしだけ。
--   ・残す長さ: 運営がしたことの記録は180日、感想は12か月、開いた応援は90日・開かれない応援は1年、合言葉のまちがいは1日（どこからかは、元にもどせない形で）。
--
-- 新しい関数（アプリが使うもの）:
--   app_meta      データベースの番号 / my_inbox 応援・招待・お知らせ・返事待ちの約束をまとめて / cheer 応援する / cheers 届いた応援 / invite_progress 招待の進みぐあい
--   week_board    今週のボード（友だち・グループ） / my_social・set_social ボードに出るか・合計を友だちに見せるか・今日の目標
--   propose_plan  友だち1人に約束を出す / answer_plan 返事 / my_plans 約束の一覧 / delete_session 記録を1つ消す
--   set_group     グループの今週の目標・約束中はチャットなし / group_test_week テスト週間 / news お知らせ / send_feedback 感想
-- 運営の画面が使うもの（合言葉がいる）:
--   admin_today 今日見るもの / admin_inbox 通報の一覧 / admin_act 対応する / admin_history だれがいつ何をしたか / admin_find @IDで1人をさがす
--   admin_numbers 名前のない数字 / admin_news お知らせ / admin_feedback・admin_feedback_act 感想 / admin_stats（前からある。ログインと、参加番号のある人の表）

do $$ begin
  if to_regprocedure('public.admin_cases(text,boolean)') is null or to_regprocedure('public._who(uuid,text)') is null or to_regprocedure('public._clean_step()') is null then
    raise exception '先に schema13.sql を実行してください（何も変わっていません）';
  end if;
end $$;

-- ---------- 1. データベースの番号（どのファイルまで実行したか） ----------
-- これからの schema ファイルは、最後に  select public._schema_ran('15');  のように自分の番号を書く。
-- prints はそのときの関数の指紋。あとで古いファイルを実行し直すと関数が古い形にもどるので、指紋がちがうことでわかる
create table if not exists public.schema_version (
  file text primary key check (file ~ '^[0-9]{1,3}b?$'),
  at timestamptz not null default now(),
  prints jsonb
);
alter table public.schema_version enable row level security;

create or replace function public._schema_prints() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(p.oid::regprocedure::text, md5(p.prosrc)), '{}') from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
    and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e');
$$;

create or replace function public._schema_ran(p_file text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into schema_version (file, prints) values (p_file, _schema_prints()) on conflict (file) do update set at = now(), prints = excluded.prints;
end $$;

-- 実行していないファイル（schema12b.sql は「席の表を直接読む入口」が閉じているかで見る）
create or replace function public._schema_missing() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(x.f order by x.n), '{}') from (values
    (3, 'schema3.sql', exists (select 1 from maps where id = 'class')),
    (4, 'schema4.sql', exists (select 1 from maps where id = 'night')),
    (6, 'schema6.sql', to_regprocedure('public.set_music(text)') is not null),
    (7, 'schema7.sql', to_regprocedure('public.join_room_n(text,int)') is not null),
    (12, 'schema12b.sql', not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'seat_claims' and policyname = 'read claims'))) x(n, f, there)
  where not x.there;
$$;

-- 古い形にもどってしまった関数（あれば、schema11.sql → schema13.sql → schema14.sql … をもう一度実行する）
create or replace function public._schema_changed() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(o.key order by o.key), '{}') from (select prints from schema_version where file ~ '^[0-9]+$' order by file::int desc limit 1) v cross join lateral jsonb_each_text(v.prints) o
  left join lateral (select md5(p.prosrc) as h from pg_proc p where p.oid = to_regprocedure(o.key)) c on true
  where c.h is distinct from o.value;
$$;

-- だれでも読める: {schema: 14（いちばん新しい番号）, closed: schema12b.sql まで終わっている}
create or replace function public.app_meta() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('schema', coalesce((select max(rtrim(file, 'b')::int) from schema_version), 13), 'closed', not ('schema12b.sql' = any (_schema_missing())));
$$;

-- ---------- 2. 運営の合言葉 ----------
-- 見本の合言葉が残っていたら、行ごと消す（もともと通らないが、だれでも知っている言葉を置いておかない）
delete from public.admin_config c where exists (select 1 from unnest(array['ここに合言葉', 'ここを新しい合言葉にする', 'ここを自分だけの長い合言葉に変える']) s
  where c.pass_hash = extensions.crypt(s, c.pass_hash));

-- src どこからか（ネットの住所を、合言葉の行といっしょに元にもどせない形にしたもの）/ short 15文字より短い合言葉だったか
alter table public.admin_attempts add column if not exists src text not null default '';
alter table public.admin_attempts add column if not exists short boolean not null default true;
create index if not exists admin_attempts_src on public.admin_attempts (src, at);

-- 呼んだ人の場所。同じ家・同じ回線は1つに数える（長いほうの住所は前半だけ）。わからないときは空（全員で1つと数える）
create or replace function public._admin_src() returns text
language plpgsql stable security definer set search_path = public as $$
declare h jsonb; ip text;
begin
  h := nullif(current_setting('request.headers', true), '')::jsonb;
  ip := btrim(coalesce(nullif(h->>'cf-connecting-ip', ''), nullif(h->>'x-real-ip', ''), split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1), ''));
  if ip = '' then return ''; end if;
  begin
    if family(ip::inet) = 6 then ip := host(network(set_masklen(ip::inet, 64))); end if;
  exception when others then ip := left(ip, 60);
  end;
  return left(encode(sha256(convert_to(ip || '|' || coalesce((select pass_hash from admin_config where id = 1), ''), 'UTF8')), 'hex'), 24);
exception when others then return '';
end $$;

-- あと何秒待つか（0 = 待たない）。15分のあいだのまちがいが5回になったら、5回前のまちがいから15分たつまで
create or replace function public._admin_pause() returns int
language sql stable security definer set search_path = public as $$
  select coalesce(ceil(extract(epoch from (select at from admin_attempts where src = _admin_src() and at > now() - interval '15 minutes' order by at desc offset 4 limit 1) + interval '15 minutes' - now()))::int, 0);
$$;

-- 短い合言葉だけの、全員での回数しぼり（schema11.sql と同じ。長い合言葉のまちがいは数えない）
create or replace function public._admin_wait() returns boolean
language sql security definer set search_path = public as $$
  select count(*) >= 5 and max(at) > clock_timestamp() - interval '3 seconds'
  from admin_attempts where short and at > clock_timestamp() - interval '15 minutes';
$$;

-- 見本の合言葉（説明の文の中に書いてあるもの）。前に案内した文も、保存されていても通さない
create or replace function public._admin_sample(p_pass text) returns boolean
language sql immutable set search_path = public as $$
  select regexp_replace(coalesce(p_pass, ''), '[\s「」『』''"]', '', 'g') in ('ここに合言葉', 'ここを新しい合言葉にする', 'ここを自分だけの長い合言葉に変える');
$$;

-- 'ok' 正しい合言葉 / 'tok' 生きている入場券 / 'bad' ちがった / 'wait' 確かめなかった（どの返事も、待たせずにすぐ返す）
create or replace function public._admin_check(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare h text; p text := coalesce(p_pass, ''); k text := regexp_replace(left(coalesce(p_pass, ''), 200), '\s', '', 'g'); s text;
begin
  if k = '' or char_length(p) > 200 or _admin_sample(p) then return 'bad'; end if;
  -- 入場券は当てずっぽうでは当たらない長さなので、いつでもすぐ確かめる（貼ったときの空白や改行は取る）
  if k ~ '^tok:[0-9a-f]{64}$' then
    if exists (select 1 from admin_sessions x join admin_config c on c.id = 1 and c.pass_hash = x.pass_hash
      where x.token_hash = encode(sha256(convert_to(k, 'UTF8')), 'hex') and x.expires_at > now()) then return 'tok'; end if;
    return 'bad';
  end if;
  -- 合言葉そのものは、書きこめる呼び方（この画面の呼び方）のときだけ確かめる
  if current_setting('transaction_read_only') = 'on' then return 'bad'; end if;
  select pass_hash into h from admin_config where id = 1;
  if h is null then return 'bad'; end if;
  s := _admin_src();
  -- 同じ場所から同時にたくさん来ても、確かめるのは1つずつ。順番を待たせず、すぐ返す
  if not pg_try_advisory_xact_lock(7412, hashtext(s)) or _admin_pause() > 0 then return 'wait'; end if;
  if not _admin_long(p) and (_admin_wait() or not pg_try_advisory_xact_lock(7411, 11) or _admin_wait()) then return 'wait'; end if;
  if crypt(p, h) = h then
    delete from admin_attempts where src = s;
    return 'ok';
  end if;
  insert into admin_attempts (at, src, short) values (clock_timestamp(), s, not _admin_long(p));
  delete from admin_attempts where at < now() - interval '1 day';
  return 'bad';
end $$;

-- 通らなかったときの返事: {error: 'bad_pass', retry: true まだ確かめていない, wait 秒, no_pass: true 合言葉をまだ決めていない}
create or replace function public._admin_no(p_r text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object('error', 'bad_pass', 'retry', case when p_r = 'wait' then true end,
    'wait', case when p_r = 'wait' then greatest(_admin_pause(), 3) else nullif(_admin_pause(), 0) end,
    'no_pass', case when not exists (select 1 from admin_config where id = 1) then true end));
$$;

-- ---------- 3. 1日・1週間のくぎり（日本時間の朝4時） ----------
create or replace function public._day_at(p date) returns timestamptz
language sql immutable set search_path = public as $$
  select (p + interval '4 hours') at time zone 'Asia/Tokyo';
$$;
create or replace function public._week_of(p date) returns date
language sql immutable set search_path = public as $$
  select p - (extract(isodow from p)::int - 1);
$$;

-- 数字の計算が使う表と列（使い方は、招待は 10、感想は 6）
-- friend 招待されて来た人 / inviter 招待した人 / at リンクを開いた時刻 / done_at 25分勉強し終えた時刻 / told 招待した人に知らせた。
-- 来た人がデータを消しても、数えた1人は残る（だれだったかは残らない）
create table if not exists public.invites (
  id bigint generated always as identity primary key,
  friend uuid unique references auth.users(id) on delete set null,
  inviter uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  done_at timestamptz,
  told boolean not null default false
);
create index if not exists invites_inviter on public.invites (inviter);
create index if not exists invites_done on public.invites (done_at);
alter table public.invites enable row level security;
-- kind 'trouble' こまった / 'wish' ほしい / 'happy' うれしい / '' えらんでいない。device 'phone' / 'tablet' / 'pc'。seen 運営が見た
alter table public.feedback add column if not exists kind text not null default '';
alter table public.feedback add column if not exists device text not null default '';
alter table public.feedback add column if not exists seen boolean not null default false;

-- ---------- 4. 使い方の数字 ----------
create index if not exists events_at on public.events (created_at);
create index if not exists events_tester on public.events (user_id) where tester <> '';
create index if not exists sessions_at on public.sessions (started_at);
create index if not exists profiles_at on public.profiles (created_at);

-- 文が入らないようにする（schema11.sql の event_guard のあとに動く）。'source' は決まった入口だけ
create or replace function public._event_plain() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb := new.props;
begin
  if jsonb_typeof(o) is distinct from 'object' then new.props := '{}'; return new; end if;
  select coalesce(jsonb_object_agg(key, value), '{}') into o from jsonb_each(o)
    where key ~ '^[A-Za-z0-9_]{1,16}$' and (jsonb_typeof(value) in ('number', 'boolean')
      or (jsonb_typeof(value) = 'string' and (value #>> '{}') ~ case when new.name = 'err' then '^[ -~…]{0,120}$' else '^[A-Za-z0-9_.:+/ -]{0,40}$' end));
  if new.name = 'source' then
    o := jsonb_build_object('s', case when lower(o->>'s') in ('line', 'x', 'ig', 'qr', 'card', 'home') then lower(o->>'s') else 'other' end);
  end if;
  new.props := o;
  return new;
end $$;
drop trigger if exists event_plain on public.events;
create trigger event_plain before insert on public.events for each row execute function public._event_plain();

-- 1日の合計・始めた週ごとの合計・1時間ごとのいちばん多かった人数。だれのものかは入らない。final = もう計算し直さない
create table if not exists public.stat_days (
  day date primary key,
  body jsonb not null,
  at timestamptz not null default now(),
  final boolean not null default false
);
create table if not exists public.stat_weeks (
  week date primary key,
  body jsonb not null,
  at timestamptz not null default now(),
  final boolean not null default false
);
create table if not exists public.stat_hours (
  hour timestamptz primary key,
  seats int not null,
  focus int not null
);
alter table public.stat_days enable row level security;
alter table public.stat_weeks enable row level security;
alter table public.stat_hours enable row level security;

-- 1日分:
--   new はじめた人 / came そのうち招待で来た人 / active 開いた人か勉強した人 / studied 勉強した人 / sessions / minutes
--   h 0時〜23時に、のべ何分勉強していたか（60で割ると、その時間に同時に勉強していた人数の平均）
--   ev {できごと: [回数, 人数]}（多い順に60こ） / ms {load_ms, first_frame_ms, load3d: {n, p50, p90}} ミリ秒 / quality {画質: 人数} / src {入口: 人数}
--   err [{m, f, l, v, n, users}] プログラムのまちがい（多い順に10こ） / fb 感想 {n, stars: [数, 合計], rec: [数, 合計], kinds}
create or replace function public._stat_day(p_day date) returns jsonb
language sql stable security definer set search_path = public as $$
  with e as materialized (select user_id, name, props from events where created_at >= _day_at(p_day) and created_at < _day_at(p_day + 1)),
  s as materialized (select user_id, started_at, least(ended_at, started_at + interval '12 hours') as ended_at, minutes from sessions
    where started_at >= _day_at(p_day) and started_at < _day_at(p_day + 1) and not overlap),
  p as (select invited_by from profiles where created_at >= _day_at(p_day) and created_at < _day_at(p_day + 1)),
  h as (select extract(hour from x at time zone 'Asia/Tokyo')::int as k, sum(extract(epoch from least(s.ended_at, x + interval '1 hour') - greatest(s.started_at, x)) / 60) as v
    from s cross join lateral generate_series(date_trunc('hour', s.started_at), s.ended_at, interval '1 hour') x group by 1),
  ms as (select name, (props->>'ms')::numeric as v from e where name in ('load_ms', 'first_frame_ms', 'load3d') and props->>'ms' ~ '^[0-9]{1,7}([.][0-9]{1,6})?$'),
  f as (select * from feedback where created_at >= _day_at(p_day) and created_at < _day_at(p_day + 1))
  select jsonb_build_object(
    'new', (select count(*) from p), 'came', (select count(*) from p where invited_by is not null),
    'active', (select count(*) from (select user_id from e union select user_id from s) x), 'studied', (select count(distinct user_id) from s),
    'sessions', (select count(*) from s), 'minutes', (select coalesce(sum(minutes), 0) from s),
    'counted', (select count(*) from invites where done_at >= _day_at(p_day) and done_at < _day_at(p_day + 1)),
    'h', (select jsonb_agg(coalesce(round(h.v), 0) order by g) from generate_series(0, 23) g left join h on h.k = g),
    'ev', coalesce((select jsonb_object_agg(name, jsonb_build_array(n, u)) from (select name, count(*) as n, count(distinct user_id) as u from e group by name order by u desc, n desc, name limit 60) x), '{}'),
    'ms', coalesce((select jsonb_object_agg(name, jsonb_build_object('n', n, 'p50', a, 'p90', b)) from (select name, count(*) as n, round(percentile_cont(.5) within group (order by v)) as a,
      round(percentile_cont(.9) within group (order by v)) as b from ms group by name) x), '{}'),
    'quality', coalesce((select jsonb_object_agg(q, n) from (select coalesce(nullif(props->>'q', ''), '?') as q, count(distinct user_id) as n from e where name = 'quality' group by 1 order by 2 desc limit 8) x), '{}'),
    'src', coalesce((select jsonb_object_agg(k, n) from (select props->>'s' as k, count(distinct user_id) as n from e where name = 'source' and props ? 's' group by 1) x), '{}'),
    'err', coalesce((select jsonb_agg(x order by x.users desc, x.n desc) from (select props->>'m' as m, props->>'f' as f, props->>'l' as l, max(props->>'v') as v, count(*) as n, count(distinct user_id) as users
      from e where name = 'err' group by 1, 2, 3 order by 6 desc, 5 desc limit 10) x), '[]'),
    'fb', (select jsonb_build_object('n', count(*), 'stars', jsonb_build_array(count(rating), coalesce(sum(rating), 0)), 'rec', jsonb_build_array(count(recommend), coalesce(sum(recommend), 0)),
      'kinds', jsonb_build_object('trouble', count(*) filter (where kind = 'trouble'), 'wish', count(*) filter (where kind = 'wish'), 'happy', count(*) filter (where kind = 'happy'))) from f));
$$;

-- その週（月曜から）に始めた人のその後。まだ全員のその日が来ていないものは null:
--   n 始めた人 / d1 次の日に来た / d7 7〜13日めに来た / d30 30〜36日めに来た（来た = 開いたか、勉強した）
--   funnel はじめの7日でどこまで進んだか（使い方の数字を送っている人だけ。先に進んだ人は、手前も通ったと数える）
--     [開いた, キャラクターを作った, 部屋に入った, 席に座った, 集中を始めた, はじめて終えた, 別の日にも来た]
--     終えた = 決めた時間の最後までできたか、25分以上できた。とちゅうでやめた短い集中は数えない
--   src {入口: [人数, はじめて終えた人, 7〜13日めに来た人]} / invited 招待で来た人 [人数, はじめて終えた人, 7〜13日めに来た人]
create or replace function public._stat_week(p_week date) returns jsonb
language sql stable security definer set search_path = public as $$
  with c as materialized (select user_id, _study_day(created_at) as d0, invited_by is not null as inv from profiles where created_at >= _day_at(p_week) and created_at < _day_at(p_week + 7)),
  e as materialized (select e.user_id, e.name, e.props, e.created_at, _study_day(e.created_at) - c.d0 as k from events e join c using (user_id)
    where e.created_at >= _day_at(p_week) and e.created_at < _day_at(p_week + 43)),
  s as materialized (select s.user_id, _study_day(s.started_at) - c.d0 as k, s.minutes from sessions s join c using (user_id) where s.started_at >= _day_at(p_week) and s.started_at < _day_at(p_week + 43)),
  v as (select user_id, bool_or(k = 1) as d1, bool_or(k between 7 and 13) as d7, bool_or(k between 30 and 36) as d30, bool_or(k between 1 and 7) as again from (select user_id, k from e union all select user_id, k from s) x group by user_id),
  t as (select user_id, max(case name when 'creator_done' then 2 when 'enter_room' then 3 when 'sit' then 4 when 'start' then 5
        when 'finish' then case when props->>'complete' = 'true' or (case when jsonb_typeof(props->'min') = 'number' then (props->>'min')::numeric end) >= 25 then 6 else 5 end when 'first_finish' then 6 else 1 end) as step,
      (array_agg(props->>'s' order by created_at) filter (where name = 'source'))[1] as src from e where k between 0 and 7 group by user_id),
  a as (select c.*, coalesce(v.d1, false) as d1, coalesce(v.d7, false) as d7, coalesce(v.d30, false) as d30, t.src, t.step is not null as told, case when t.step = 6 and v.again then 7 else t.step end as step,
      coalesce(t.step >= 6, false) or exists (select 1 from s where s.user_id = c.user_id and s.k between 0 and 7 and s.minutes >= 25) as fin from c left join v using (user_id) left join t using (user_id)),
  o as (select _study_day(now()) - p_week as age)
  select jsonb_build_object('n', (select count(*) from a),
    'd1', case when o.age > 7 then (select count(*) from a where d1) end, 'd7', case when o.age > 19 then (select count(*) from a where d7) end, 'd30', case when o.age > 42 then (select count(*) from a where d30) end,
    'funnel', (select jsonb_agg((select count(*) from a where step >= g) order by g) from generate_series(1, 7) g),
    'src', coalesce((select jsonb_object_agg(src, jsonb_build_array(n, f, case when o.age > 19 then w end)) from (select src, count(*) as n, count(*) filter (where fin) as f, count(*) filter (where d7) as w from a where src is not null group by src) x), '{}'),
    'invited', (select jsonb_build_array(count(*), count(*) filter (where fin), case when o.age > 19 then count(*) filter (where d7) end) from a where inv))
  from o;
$$;

-- どこまで決まったか（まだ決めていないいちばん古い日と週）。それより前の行だけを消してよい
insert into public.server_state (key) values ('stats') on conflict do nothing;
create or replace function public._stat_from(p_what text) returns date
language sql stable security definer set search_path = public as $$
  select case p_what when 'week' then _week_of(coalesce((s.body->>'week')::date, f.d)) else coalesce((s.body->>'day')::date, f.d) end
  from server_state s cross join (select _study_day(coalesce(min(created_at), now())) as d from profiles) f where s.key = 'stats';
$$;

-- 画面に出す前に、まだ決まっていない日と週を計算し直す（5分以内に計算したものはそのまま。1回に100日まで）
create or replace function public._stat_fresh(p_days int) returns void
language plpgsql security definer set search_path = public as $$
declare d date; today date := _study_day(now());
begin
  if not pg_try_advisory_xact_lock(7413, 1) then return; end if;
  for d in select x::date from generate_series(greatest(today - p_days + 1, _stat_from('day'))::timestamp, today::timestamp, interval '1 day') x
    where not exists (select 1 from stat_days s where s.day = x::date and (s.final or s.at > now() - interval '5 minutes')) order by 1 desc limit 100
  loop
    insert into stat_days (day, body) values (d, _stat_day(d)) on conflict (day) do update set body = excluded.body, at = now();
  end loop;
  for d in select x::date from generate_series(greatest(_week_of(today - p_days + 1), _stat_from('week'))::timestamp, _week_of(today)::timestamp, interval '7 days') x
    where not exists (select 1 from stat_weeks s where s.week = x::date and (s.final or s.at > now() - interval '5 minutes')) order by 1 desc limit 60
  loop
    insert into stat_weeks (week, body) values (d, _stat_week(d)) on conflict (week) do update set body = excluded.body, at = now();
  end loop;
end $$;

-- schema13.sql の片付け（_clean_step。30秒に1回まで）のあとに、毎回少しずつすること。うまくいかなくても、呼んだ人の操作は止めない
create or replace function public._ops_step() returns void
language plpgsql security definer set search_path = public as $$
declare d date; w date; today date := _study_day(now()); t constant timestamptz := now(); err text;
begin
  begin
    insert into stat_hours as h (hour, seats, focus) select date_trunc('hour', t), x.n, x.f from (select count(*)::int as n, (count(*) filter (where phase in ('focus', 'exam')))::int as f from seat_claims where expires_at > t) x where x.n > 0
      on conflict (hour) do update set seats = greatest(h.seats, excluded.seats), focus = greatest(h.focus, excluded.focus);
    -- 8日たった日は決まり（それまでは、つながっていなかった端末からおくれて届く）。週は、いちばんおそい人の36日めから8日たったら決まり
    d := _stat_from('day'); w := _stat_from('week');
    if d <= today - 8 then
      insert into stat_days (day, body, final) values (d, _stat_day(d), true) on conflict (day) do update set body = excluded.body, at = now(), final = true where not stat_days.final;
      d := d + 1;
    elsif w <= today - 50 then
      insert into stat_weeks (week, body, final) values (w, _stat_week(w), true) on conflict (week) do update set body = excluded.body, at = now(), final = true where not stat_weeks.final;
      w := w + 7;
    end if;
    update server_state set at = t, body = jsonb_build_object('day', d, 'week', w) where key = 'stats';
    -- 使い方の数字: 90日。合計を決めたあとの行だけを消す
    delete from events where id in (select id from events where created_at < least(t - interval '90 days', _day_at(d), _day_at(w)) order by created_at limit 500);
    delete from cheers where id in (select id from cheers where at < t - interval '90 days' and (seen or at < t - interval '1 year') limit 300);
    delete from admin_acts where at < t - interval '180 days';
    delete from admin_attempts where at < t - interval '1 day';
    delete from invites where friend is null and done_at is null;
    delete from stat_hours where hour < t - interval '400 days';
    delete from label_stops where at < t - interval '1 year';
  exception when others then err := left(sqlerrm, 200);
    update server_state set body = coalesce(body, '{}') || jsonb_build_object('err', err) where key = 'stats';
  end;
end $$;
create or replace function public._ops_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform _ops_step();
  return null;
end $$;
drop trigger if exists ops_follow on public.server_state;
create trigger ops_follow after update on public.server_state for each row when (new.key = 'clean') execute function public._ops_follow();

-- ---------- 5. お知らせ ----------
create table if not exists public.news (
  id bigint generated always as identity primary key,
  day date not null default public._study_day(now()),
  body text not null check (char_length(body) between 1 and 100),
  voice boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.news enable row level security;

-- 新しい順に20件。未来の日付のものは、その日になるまで出ない。voice = みんなの声でできたこと。
-- 点を出すかどうかは端末が決める（いちばん大きい id を、前に見た id とくらべる）
create or replace function public.news() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'day', day, 'text', body, 'voice', voice) order by day desc, id desc), '[]')
  from (select * from news where day <= _study_day(now()) and auth.uid() is not null order by day desc, id desc limit 20) x;
$$;

-- ---------- 6. 感想 ----------
-- 表に直接入れるときも同じ決まり（前のアプリ）: 1日5件まで・つらい気持ちの言葉は残さない・決まった言葉のほかは空にする
create or replace function public._feedback_more() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind is null or new.kind not in ('trouble', 'wish', 'happy') then new.kind := ''; end if;
  if new.device is null or new.device not in ('phone', 'tablet', 'pc') then new.device := ''; end if;
  new.seen := false;
  if _care(new.body) then
    new.body := '';
    if new.rating is null and new.recommend is null then return null; end if;
  end if;
  if not _rate(coalesce(auth.uid(), new.user_id), 'feedback5', 5, 86400) then return null; end if;
  return new;
end $$;
drop trigger if exists feedback_more on public.feedback;
create trigger feedback_more before insert on public.feedback for each row execute function public._feedback_more();

-- 'ok' / 'limit' 1日5件まで / 'care' つらい気持ちの言葉（何も残さない。アプリは相談先のカードを出す）/ 'invalid' 何も書いていない / 'not_signed_in'
create or replace function public.send_feedback(p_kind text default '', p_body text default '', p_device text default '', p_rating int default null, p_recommend int default null, p_trigger text default '', p_tester text default '')
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b text := btrim(coalesce(p_body, ''));
begin
  if uid is null then return 'not_signed_in'; end if;
  if b = '' and p_rating is null and p_recommend is null and coalesce(p_kind, '') = '' then return 'invalid'; end if;
  if _care(b) then return 'care'; end if;
  insert into feedback (user_id, tester, rating, recommend, body, trigger, kind, device) values (uid, coalesce(p_tester, ''), p_rating, p_recommend, b, coalesce(p_trigger, ''), coalesce(p_kind, ''), coalesce(p_device, ''));
  return case when found then 'ok' else 'limit' end;
end $$;

-- ---------- 7. 自分の設定（ボード・合計・今日の目標） ----------
-- board ボードに出る / totals 合計の時間・連続・回数を友だちに見せる / goals 今日の目標の分数 [[その日から, 分], …]（あとで変えても、すぎた日の目標は変わらない）
alter table public.people add column if not exists board boolean not null default true;
alter table public.people add column if not exists totals boolean not null default false;
alter table public.people add column if not exists goals jsonb not null default '[]';

-- その日の目標（決めていない人は30分）
create or replace function public._goal(p_goals jsonb, p_day date) returns int
language sql immutable set search_path = public as $$
  select coalesce((select (x->>1)::int from jsonb_array_elements(p_goals) x where (x->>0)::date <= p_day order by (x->>0)::date desc limit 1), (p_goals->0->>1)::int, 30);
$$;

create or replace function public.my_social() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is not null then coalesce((select jsonb_build_object('board', board, 'totals', totals, 'goal', _goal(goals, _study_day(now()))) from people where user_id = auth.uid()),
    '{"board": true, "totals": false, "goal": 30}') end;
$$;

-- なし=そのまま。目標は15〜480分。返すものは my_social と同じ
create or replace function public.set_social(p_board boolean default null, p_totals boolean default null, p_goal int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := _study_day(now()); g int := least(greatest(p_goal, 15), 480);
begin
  if uid is null then return null; end if;
  insert into people (user_id) values (uid) on conflict do nothing;
  update people set board = coalesce(p_board, board), totals = coalesce(p_totals, totals) where user_id = uid;
  if g is not null then
    -- 今週のはじめより前のものは、いちばん新しい1つだけを残す
    update people p set goals = (select jsonb_agg(jsonb_build_array(x.d, x.m) order by x.d) from (
        select (y->>0)::date as d, (y->>1)::int as m from jsonb_array_elements(p.goals) y where (y->>0)::date < today
          and (y->>0)::date >= coalesce((select max((z->>0)::date) from jsonb_array_elements(p.goals) z where (z->>0)::date <= _week_of(today)), '-infinity')
        union all select today, g) x)
      where user_id = uid and _goal(p.goals, today) <> g or user_id = uid and p.goals = '[]';
  end if;
  return my_social();
end $$;

-- ---------- 8. 今週のボード ----------
-- 数える記録: 始まりが今週・終わって3日以内に送られた・ほかの記録と重ならない。1日600分まで
create or replace function public._week_days(p_who uuid[], p_week date) returns table (user_id uuid, day date, minutes int)
language sql stable security definer set search_path = public as $$
  select s.user_id, _study_day(s.started_at), least(sum(s.minutes), 600)::int from sessions s
  where s.user_id = any (p_who) and s.started_at >= _day_at(p_week) and s.started_at < _day_at(p_week + 7) and s.created_at <= s.ended_at + interval '3 days' and not s.overlap
  group by 1, 2;
$$;

-- グループの今週の目標（時間。0 = なし）と「このグループの約束のあいだはチャットを閉じる」
alter table public.groups add column if not exists week_goal int not null default 0;
alter table public.groups add column if not exists quiet boolean not null default false;

-- p_group なし=友だちと自分 / あり=グループ（メンバーだけが見られる。公開グループは知らない人どうしなので、人の行は自分だけ）
-- {week 月曜の日付, until 今週の終わり（ミリ秒）, rows: [{place, name, handle, days, minutes, me}] 5人まで（0日0分の人は入れない）,
--  me: {place, days, minutes, goal}（ボードに出ない設定なら place は入らない）, off: true ボードに出ない設定,
--  group: {minutes 全員の合計, goal 時間, days 3人以上が勉強した日の数, studied 今週勉強した人の数, quiet, mine リーダーか}}。見られないとき null
create or replace function public.week_board(p_group bigint default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); w date := _week_of(_study_day(now())); who uuid[]; g groups; out jsonb; closed boolean := false;
begin
  if uid is null then return null; end if;
  if p_group is null then
    select array_agg(x.u) into who from (select uid as u union select case when a = uid then b else a end from friendships where status = 'accepted' and (a = uid or b = uid)) x where not _blocked(x.u, uid);
  else
    select * into g from groups where id = p_group;
    if g.id is null or not _gmember(p_group, uid) then return null; end if;
    closed := g.is_public;
    select array_agg(m.user_id) into who from group_members m where m.group_id = p_group and not _blocked(m.user_id, uid);
  end if;
  with d as materialized (select * from _week_days(who, w)),
  t as (select u as user_id, coalesce(p.board, true) as board, coalesce(p.goals, '[]') as goals from unnest(who) u left join people p on p.user_id = u),
  s as (select t.user_id, t.board, count(*) filter (where d.minutes >= _goal(t.goals, d.day))::int as days, coalesce(sum(d.minutes), 0)::int as minutes from t left join d on d.user_id = t.user_id group by t.user_id, t.board),
  r as (select s.*, rank() over (order by s.days desc, s.minutes desc) as place from s where s.board and not closed)
  select jsonb_strip_nulls(jsonb_build_object('week', w, 'until', floor(extract(epoch from _day_at(w + 7)) * 1000)::bigint, 'off', case when not (select board from t where user_id = uid) then true end,
    'rows', coalesce((select jsonb_agg(jsonb_build_object('place', x.place, 'name', coalesce(p.name, ''), 'handle', coalesce(p.handle, ''), 'days', x.days, 'minutes', x.minutes, 'me', x.user_id = uid) order by x.place, x.user_id <> uid, p.name)
      from (select * from r where minutes > 0 order by place, user_id <> uid, user_id limit 5) x left join profiles p on p.user_id = x.user_id), '[]'),
    'me', (select jsonb_build_object('place', case when s.minutes > 0 then (select place from r where r.user_id = uid) end, 'days', s.days, 'minutes', s.minutes, 'goal', (select _goal(goals, _study_day(now())) from t where t.user_id = uid)) from s where s.user_id = uid),
    'group', case when g.id is not null then jsonb_build_object('minutes', (select coalesce(sum(minutes), 0) from d), 'goal', g.week_goal, 'days', (select count(*) from (select day from d group by day having count(*) >= 3) x),
      'studied', (select count(distinct user_id) from d), 'quiet', g.quiet, 'mine', g.owner = uid) end)) into out;
  return out;
end $$;

-- リーダーだけ: p_goal 今週の目標（時間。0〜2000、0 = なし）/ p_quiet 約束のあいだはチャットを閉じる。なし=そのまま。'ok' / 'no' / 'invalid'
create or replace function public.set_group(p_id bigint, p_goal int default null, p_quiet boolean default null) returns text
language plpgsql security definer set search_path = public as $$
begin
  if p_goal not between 0 and 2000 then return 'invalid'; end if;
  update groups set week_goal = coalesce(p_goal, week_goal), quiet = coalesce(p_quiet, quiet) where id = p_id and owner = auth.uid();
  return case when found then 'ok' else 'no' end;
end $$;

-- リーダーだけ: テスト週間。p_first の時刻から毎日同じ時刻に p_days 日分（14日まで）の約束を作る。同じ時刻の約束がある日はとばす。'ok' / 'no' / 'invalid'
create or replace function public.group_test_week(p_id bigint, p_first timestamptz, p_days int, p_minutes int default 25, p_map text default 'grand') returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pid bigint; t timestamptz;
begin
  if uid is null or not exists (select 1 from groups where id = p_id and owner = uid) then return 'no'; end if;
  if p_first is null or p_first < now() - interval '10 minutes' or p_first > now() + interval '30 days' or coalesce(p_days, 0) not between 1 and 14 or coalesce(p_minutes, 0) not between 10 and 240
    or not exists (select 1 from maps where id = p_map) then return 'invalid'; end if;
  if not _rate(uid, 'test_week', 10, 86400) then return 'invalid'; end if;
  for i in 0..p_days - 1 loop
    t := p_first + make_interval(days => i);
    if not exists (select 1 from group_plans where group_id = p_id and starts_at = t) then
      insert into group_plans (group_id, created_by, title, map_id, starts_at, minutes) values (p_id, uid, 'テスト週間', p_map, t, p_minutes) returning id into pid;
      insert into group_plan_members values (pid, uid);
    end if;
  end loop;
  return 'ok';
end $$;

-- グループは50人まで（join_group は schema13.sql のもの。人数のところだけを直す）
do $$
declare f text := pg_get_functiondef('public.join_group(bigint,text)'::regprocedure);
begin
  execute replace(f, 'group_id = g.id) >= 30 then return ''full''', 'group_id = g.id) >= 50 then return ''full''');
end $$;

-- ---------- 9. 応援 ----------
create table if not exists public.cheers (
  id bigint generated always as identity primary key,
  sender uuid not null references auth.users(id) on delete cascade,
  receiver uuid not null references auth.users(id) on delete cascade,
  day date not null default public._study_day(now()),
  seen boolean not null default false,
  at timestamptz not null default now(),
  unique (sender, receiver, day)
);
create index if not exists cheers_new on public.cheers (receiver, id) where not seen;
create index if not exists cheers_receiver on public.cheers (receiver);
create index if not exists cheers_at on public.cheers (at);
alter table public.cheers enable row level security;

-- p_who: 友だちの@ID（どこにいてもよい）か、部屋の中だけの番号（同じ部屋の人）。ただ。
-- 'ok' / 'limit' その人には今日もう送った・1日30人まで / 'no' 送れない相手 / 'moved'
create or replace function public.cheer(p_who text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; fr boolean; w text := lower(btrim(coalesce(p_who, '')));
begin
  if uid is null or _banned(uid) then return 'no'; end if;
  if _moved(uid) then return 'moved'; end if;
  if not _rate(uid, 'cheer_call', 120, 3600) then return 'limit'; end if;
  o := _who(uid, w);
  if o is null or _blocked(uid, o) then return 'no'; end if;
  fr := _friends(uid, o);
  if not fr and _by_token(uid, ltrim(w, ':')) is distinct from o then return 'no'; end if;
  if (select count(*) from cheers where sender = uid and day = _study_day(now())) >= 30 then return 'limit'; end if;
  insert into cheers (sender, receiver, seen) values (uid, o, not (fr or _grown(o))) on conflict (sender, receiver, day) do nothing;
  return case when found then 'ok' else 'limit' end;
end $$;

-- 届いた応援（古い順に20件）: [{id, name, handle}]。name と handle は友だちのときだけ（ほかは空 =「だれか」）。
-- 画面に出したら、いちばん大きい id を p_seen に入れてもう一度呼ぶ（そこまでは、もう出ない）
create or replace function public.cheers(p_seen bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return '[]'; end if;
  if p_seen is not null then update cheers set seen = true where receiver = uid and not seen and id <= p_seen; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', case when x.fr then coalesce(p.name, '') else '' end, 'handle', case when x.fr then coalesce(p.handle, '') else '' end) order by x.id)
    from (select c.id, c.sender, _friends(c.sender, uid) as fr from cheers c where c.receiver = uid and not c.seen and not _blocked(c.sender, uid) order by c.id limit 20) x left join profiles p on p.user_id = x.sender), '[]');
end $$;

-- ---------- 10. 招待 ----------
-- 表 invites は、4 の前で作ってある
create or replace function public._invite_open() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.invited_by is null then
    if tg_op = 'UPDATE' and old.invited_by is not null then delete from invites where friend = new.user_id and done_at is null; end if;
  else insert into invites (friend, inviter) values (new.user_id, new.invited_by) on conflict (friend) do nothing; end if;
  return null;
end $$;
drop trigger if exists invite_open on public.profiles;
create trigger invite_open after insert or update of invited_by on public.profiles for each row execute function public._invite_open();

-- 記録が入るたびに: リンクを開いたあとの記録が、合わせて25分になったら数える
create or replace function public._invite_done() returns trigger
language plpgsql security definer set search_path = public as $$
declare i invites;
begin
  select * into i from invites where friend = new.user_id and done_at is null;
  if i.id is null or new.overlap then return null; end if;
  if (select sum(minutes) from sessions where user_id = new.user_id and not overlap and started_at >= i.at - interval '2 minutes') >= 25 then
    update invites set done_at = now() where id = i.id and done_at is null;
  end if;
  return null;
end $$;
drop trigger if exists invite_done on public.sessions;
create trigger invite_done after insert on public.sessions for each row execute function public._invite_done();

-- これまでに来た人は、もう数えてある（1回だけ）
do $$ begin
  if not exists (select 1 from public.schema_done where key = 'schema14_invites') then
    insert into public.invites (friend, inviter, at, done_at, told) select user_id, invited_by, created_at, now(), true from public.profiles where invited_by is not null on conflict (friend) do nothing;
    insert into public.schema_done (key) values ('schema14_invites');
  end if;
end $$;

-- {came リンクから来た人, done はじめての25分を終えた人（場所や服が開くのは、この数）, fresh: [{id, name, handle}] まだ知らせていない人}
-- name と handle は友だちのときだけ。画面に出したら、いちばん大きい id を p_seen に入れてもう一度呼ぶ
create or replace function public.invite_progress(p_seen bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  if p_seen is not null then update invites set told = true where inviter = uid and done_at is not null and not told and id <= p_seen; end if;
  return jsonb_build_object('came', (select count(*) from invites where inviter = uid), 'done', (select count(*) from invites where inviter = uid and done_at is not null),
    'fresh', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', case when x.fr then coalesce(p.name, '') else '' end, 'handle', case when x.fr then coalesce(p.handle, '') else '' end) order by x.id)
      from (select i.id, i.friend, coalesce(_friends(i.friend, uid), false) as fr from invites i where i.inviter = uid and i.done_at is not null and not i.told and (i.friend is null or not _blocked(i.friend, uid)) order by i.id limit 20) x
        left join profiles p on p.user_id = x.friend), '[]'));
end $$;

-- ---------- 11. 友だち1人への約束 ----------
-- 約束（study_plans）のうち、1人だけに出したもの。answer なし=返事待ち / true=参加 / false=ことわった
create table if not exists public.plan_asks (
  plan_id bigint primary key references public.study_plans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer boolean,
  at timestamptz not null default now()
);
create index if not exists plan_asks_user on public.plan_asks (user_id);
alter table public.plan_asks enable row level security;

-- 文は書けない（題名は決まっている）。'ok' / 'no' 友だちではない / 'already' その友だちとは、その時刻にもう約束がある / 'limit' 1日10件・予定は5件まで / 'invalid' / 'moved'
create or replace function public.propose_plan(p_handle text, p_starts timestamptz, p_minutes int default 25, p_map text default 'grand') returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; pid bigint;
begin
  if uid is null then return 'no'; end if;
  if _moved(uid) then return 'moved'; end if;
  if p_starts is null or p_starts < now() - interval '10 minutes' or p_starts > now() + interval '30 days' or coalesce(p_minutes, 0) not between 10 and 240 or not exists (select 1 from maps where id = p_map) then return 'invalid'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(btrim(coalesce(p_handle, ''))), '^@', '');
  if o is null or not _friends(uid, o) or _blocked(uid, o) then return 'no'; end if;
  if exists (select 1 from study_plans s join plan_asks a on a.plan_id = s.id where s.starts_at = p_starts and a.answer is distinct from false and ((s.owner = uid and a.user_id = o) or (s.owner = o and a.user_id = uid))) then return 'already'; end if;
  if (select count(*) from study_plans where owner = uid and starts_at > now()) >= 5 or not _rate(uid, 'propose', 10, 86400) then return 'limit'; end if;
  insert into study_plans (owner, title, map_id, starts_at, minutes) values (uid, 'いっしょに勉強', p_map, p_starts, p_minutes) returning id into pid;
  insert into plan_members values (pid, uid);
  insert into plan_asks (plan_id, user_id) values (pid, o);
  return 'ok';
end $$;

-- 約束を見てよいか: 自分のもの・自分に出されたもの・友だちがみんなに出したもの
create or replace function public._plan_ok(p_id bigint, p_owner uuid, p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_owner = p_uid or (_friends(p_owner, p_uid) and not _blocked(p_owner, p_uid) and not exists (select 1 from plan_asks where plan_id = p_id and user_id <> p_uid));
$$;

-- schema8.sql と同じ使い方。1人だけに出した約束は、ほかの友だちには見えない・参加できない。ことわったものは出ない
create or replace function public.list_plans()
returns table (id bigint, title text, map_id text, starts_at timestamptz, minutes int, owner_name text, owner_handle text, mine boolean, joined boolean, members int)
language sql stable security definer set search_path = public as $$
  select sp.id, sp.title, sp.map_id, sp.starts_at, sp.minutes, coalesce(p.name, ''), coalesce(p.handle, ''), sp.owner = auth.uid(),
    exists (select 1 from plan_members pm where pm.plan_id = sp.id and pm.user_id = auth.uid()),
    (select count(*)::int from plan_members pm where pm.plan_id = sp.id and not _blocked(pm.user_id, auth.uid()))
  from study_plans sp left join profiles p on p.user_id = sp.owner
  where auth.uid() is not null and sp.starts_at + make_interval(mins => sp.minutes) > now() and _plan_ok(sp.id, sp.owner, auth.uid())
    and not exists (select 1 from plan_asks a where a.plan_id = sp.id and a.user_id = auth.uid() and a.answer = false)
  order by sp.starts_at limit 30;
$$;
create or replace function public.join_plan(p_id bigint, p_join boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  select owner into o from study_plans where id = p_id;
  if uid is null or o is null or not _plan_ok(p_id, o, uid) then return 'no'; end if;
  if coalesce(p_join, false) then insert into plan_members values (p_id, uid) on conflict do nothing;
  elsif o = uid then delete from study_plans where id = p_id;
  else delete from plan_members where plan_id = p_id and user_id = uid; end if;
  update plan_asks set answer = coalesce(p_join, false) where plan_id = p_id and user_id = uid;
  return 'ok';
end $$;
-- 出された約束に答える（join_plan と同じ）: 'ok' / 'no'
create or replace function public.answer_plan(p_id bigint, p_yes boolean) returns text
language sql security definer set search_path = public as $$ select join_plan(p_id, p_yes); $$;

-- これからの約束と、この24時間に終わった、友だち1人との約束（早い順に30件）:
-- [{id, title, map, at ミリ秒, min, mine 自分が作った, joined, n 参加する人数, over: true もう終わった, both: true 2人とも座って勉強した（10分以上）,
--   ask: 'waiting' 返事待ち | 'yes' | 'no'（1人に出した約束だけ）, name, handle 相手（1人に出した約束）か、作った友だち}]
create or replace function public.my_plans() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', x.id, 'title', x.title, 'map', x.map_id, 'at', floor(extract(epoch from x.starts_at) * 1000)::bigint, 'min', x.minutes, 'mine', x.mine,
      'joined', exists (select 1 from plan_members m where m.plan_id = x.id and m.user_id = auth.uid()), 'n', (select count(*) from plan_members m where m.plan_id = x.id and not _blocked(m.user_id, auth.uid())),
      'over', case when x.over then true end,
      'both', case when x.other is not null and x.answer and (select count(*) from (select s.user_id from sessions s where s.user_id in (x.owner, x.other) and not s.overlap and s.started_at < x.ends and s.ended_at > x.starts_at and s.started_at > x.starts_at - interval '1 day'
          group by s.user_id having sum(extract(epoch from least(s.ended_at, x.ends) - greatest(s.started_at, x.starts_at))) >= 600) y) = 2 then true end,
      'ask', case when x.other is not null then case when x.answer is null then 'waiting' when x.answer then 'yes' else 'no' end end,
      'name', case when p.user_id <> auth.uid() then p.name end, 'handle', case when p.user_id <> auth.uid() then p.handle end)) order by x.starts_at), '[]')
  from (select sp.*, a.user_id as other, a.answer, sp.owner = auth.uid() as mine, sp.starts_at + make_interval(mins => sp.minutes) as ends, sp.starts_at + make_interval(mins => sp.minutes) <= now() as over
    from study_plans sp left join plan_asks a on a.plan_id = sp.id
    where auth.uid() is not null and (sp.owner = auth.uid() or a.user_id = auth.uid() or (a.plan_id is null and _friends(sp.owner, auth.uid())))
      and _plan_ok(sp.id, sp.owner, auth.uid()) and (a.user_id is null or not _blocked(a.user_id, sp.owner)) and not (a.user_id is not distinct from auth.uid() and a.answer is false)
      and sp.starts_at + make_interval(mins => sp.minutes) > now() - case when a.plan_id is null then interval '0' else interval '1 day' end
    order by sp.starts_at limit 30) x
  left join profiles p on p.user_id = case when x.mine then x.other else x.owner end;
$$;

-- ---------- 12. 記録を1つ消す ----------
-- 自分の記録だけ。'ok' / 'none' もうない。直すときは、消してから同じ id でもう一度送る（短くした記録など）
create or replace function public.delete_session(p_id text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d sessions; r record;
begin
  if uid is null then return 'none'; end if;
  delete from sessions where user_id = uid and id = p_id returning * into d;
  if d.id is null then return 'none'; end if;
  -- この記録と重なっていたせいで数えていなかった記録を、もう一度見る
  if not d.overlap then
    for r in select id, started_at, ended_at from sessions where user_id = uid and overlap and started_at > d.started_at - interval '2 days' and started_at < d.ended_at and ended_at > d.started_at order by created_at, id loop
      update sessions set overlap = false where user_id = uid and id = r.id and not exists (select 1 from sessions s where s.user_id = uid and s.id <> r.id and not s.overlap
        and s.started_at > r.started_at - interval '2 days' and s.started_at < r.ended_at and s.ended_at > r.started_at and least(s.ended_at, r.ended_at) - greatest(s.started_at, r.started_at) > interval '1 minute');
    end loop;
  end if;
  return 'ok';
end $$;

-- ---------- 13. カードの合計は友だちだけ・書き出しに新しいものを足す ----------
-- schema13.sql の seat_card と my_data と my_profile を、名前を変えて中で呼ぶ（schema13.sql を実行し直して新しくなっていたら、それを使う）
do $$
declare r record;
begin
  for r in select * from (values ('seat_card', 'text', '_seat_card_13'), ('my_data', '', '_my_data_13'), ('my_profile', 'text,text,text', '_my_profile_13')) x(f, a, k) loop
    if position(r.k in (select prosrc from pg_proc where oid = to_regprocedure(format('public.%s(%s)', r.f, r.a)))) = 0 then
      execute format('drop function if exists public.%I(%s)', r.k, r.a);
      execute format('alter function public.%I(%s) rename to %I', r.f, r.a, r.k);
    end if;
  end loop;
end $$;

-- 連続・時間・回数は、友だちで、本人がオンにしているときだけ（ほかは null。前のアプリは「—」と出す）
create or replace function public.seat_card(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o jsonb := _seat_card_13(p_tok);
begin
  if o is null or ((o->>'friend')::boolean and exists (select 1 from people where user_id = _by_token(auth.uid(), p_tok) and totals)) then return o; end if;
  return o || '{"streak": null, "hours": null, "nsess": null}';
end $$;

create or replace function public.my_data() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o jsonb := _my_data_13();
begin
  if uid is null or o ? 'error' then return o; end if;
  return o || jsonb_build_object('social', my_social() || jsonb_build_object('goals', coalesce((select goals from people where user_id = uid), '[]')),
    'emptied', (select count(*) from label_stops where user_id = uid),
    'cheers', (select jsonb_build_object('sent', count(*) filter (where sender = uid), 'received', count(*) filter (where receiver = uid)) from cheers where sender = uid or receiver = uid),
    'invites', (select jsonb_build_object('came', count(*), 'done', count(done_at)) from invites where inviter = uid),
    'plan_asks', coalesce((select jsonb_agg(jsonb_build_object('at', s.starts_at, 'min', s.minutes, 'mine', s.owner = uid, 'answer', a.answer) order by s.starts_at) from plan_asks a join study_plans s on s.id = a.plan_id where a.user_id = uid or s.owner = uid), '[]'));
end $$;

-- 運営が空にした名前を、アプリがもう一度送ってきたときは rename = true も返す（アプリは新しい名前に変えてもらう）
create or replace function public.my_profile(p_name text, p_color text, p_country text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o jsonb := _my_profile_13(p_name, p_color, p_country);
begin
  return o || case when _label_stopped(auth.uid(), 'nm', p_name) then '{"rename": true}'::jsonb else '{}' end;
end $$;

-- ---------- 14. まとめて受け取る ----------
-- 開いたときと、勉強を終えたときに1回呼べばよい。p_cheer・p_invite は、画面に出し終えたいちばん大きい id
-- {cheers, invite（上の関数と同じ）, news いちばん新しいお知らせの id, asks 返事を待っている約束の数, quiet 約束のあいだチャットを閉じる時刻まで（ミリ秒。いまがその時間のときだけ）}
create or replace function public.my_inbox(p_cheer bigint default null, p_invite bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  return jsonb_strip_nulls(jsonb_build_object('cheers', cheers(p_cheer), 'invite', invite_progress(p_invite), 'news', (select max(id) from news where day <= _study_day(now())),
    'asks', (select count(*) from plan_asks a join study_plans s on s.id = a.plan_id where a.user_id = uid and a.answer is null and s.starts_at + make_interval(mins => s.minutes) > now() and _friends(s.owner, uid)),
    'quiet', (select floor(extract(epoch from max(p.starts_at + make_interval(mins => p.minutes))) * 1000)::bigint from group_plan_members m join group_plans p on p.id = m.plan_id join groups g on g.id = p.group_id
      where m.user_id = uid and g.quiet and p.starts_at <= now() and p.starts_at + make_interval(mins => p.minutes) > now())));
end $$;

-- ---------- 15. 運営: 通報を1つの一覧で ----------
-- 運営がしたこと。だれが（by_name は運営の人が自分で入れる12文字までの名前）・いつ・何を・だれに・メモ
create table if not exists public.admin_acts (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  by_name text not null default '' check (char_length(by_name) <= 12),
  act text not null,
  kind text not null,
  ref text not null default '',
  note text not null default '' check (char_length(note) <= 300),
  target uuid references auth.users(id) on delete set null
);
create index if not exists admin_acts_ref on public.admin_acts (kind, ref);
create index if not exists admin_acts_target on public.admin_acts (target);
create index if not exists admin_acts_at on public.admin_acts (at);
create index if not exists user_reports_message on public.user_reports (message_id) where message_id is not null;
alter table public.admin_acts enable row level security;

-- アカウントが消えたら、その人の @ID も記録から消す（いつ・何をしたか・メモは180日まで残る）
create or replace function public._acts_forget() returns trigger
language plpgsql set search_path = public as $$
begin
  new.ref := '';
  return new;
end $$;
drop trigger if exists acts_forget on public.admin_acts;
create trigger acts_forget before update of target on public.admin_acts for each row when (old.kind = 'user' and old.target is not null and new.target is null) execute function public._acts_forget();

-- これまでにしたこと（schema13.sql の記録に残っている分）を1回だけ写す
do $$ begin
  if not exists (select 1 from public.schema_done where key = 'schema14_acts') then
    insert into public.admin_acts (at, act, kind, ref, target) select (a->>'at')::timestamptz, a->>'act', k.kind, k.ref::text, k.target
      from public.moderation_cases k cross join lateral jsonb_array_elements(k.acts) a order by 1;
    insert into public.schema_done (key) values ('schema14_acts');
  end if;
end $$;

-- 運営が空にした名前 'nm'・夢 'dr'・科目 'sj' のしるし（h は元の言葉がわからない形。空白・記号・大文字小文字のちがいは同じと見る）。
-- 端末は開くたびに自分の名前を送ってくるので、同じものは表に入る前に空にもどす。どの関数から保存しても効く
create table if not exists public.label_stops (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('nm', 'dr', 'sj')),
  h text not null,
  at timestamptz not null default now(),
  primary key (user_id, kind, h)
);
create index if not exists label_stops_at on public.label_stops (at);
alter table public.label_stops enable row level security;

create or replace function public._label_print(p text) returns text
language sql stable set search_path = public as $$
  select encode(sha256(convert_to(coalesce(nullif(_chat_norm(p), ''), btrim(p)), 'UTF8')), 'hex');
$$;
create or replace function public._label_stopped(p_uid uuid, p_kind text, p text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p, '') not in ('', '灯し手') and exists (select 1 from label_stops where user_id = p_uid and kind = p_kind and h = _label_print(p));
$$;
create or replace function public._label_stop() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'people' then
    if _label_stopped(new.user_id, 'dr', new.dream) then new.dream := ''; end if;
  elsif tg_table_name = 'profiles' then
    if _label_stopped(new.user_id, 'nm', new.name) then new.name := ''; end if;
  else
    if _label_stopped(new.user_id, 'nm', new.name) then new.name := '灯し手'; end if;
    if _label_stopped(new.user_id, 'sj', new.subject) then new.subject := ''; end if;
  end if;
  return new;
end $$;
drop trigger if exists label_stop on public.profiles;
create trigger label_stop before insert or update of name on public.profiles for each row execute function public._label_stop();
drop trigger if exists label_stop on public.people;
create trigger label_stop before insert or update of dream on public.people for each row execute function public._label_stop();
drop trigger if exists label_stop on public.seat_claims;
create trigger label_stop before insert or update of name, subject on public.seat_claims for each row execute function public._label_stop();

-- いまの名前・夢・科目と、まだ見ていない通報に書かれたものを、空にして、もう使えないようにする
create or replace function public._label_empty(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into label_stops (user_id, kind, h) select distinct p_uid, x.k, _label_print(x.v) from (
      select 'nm' as k, name as v from profiles where user_id = p_uid union all select 'dr', dream from people where user_id = p_uid
      union all select l.k, l.v from seat_claims c cross join lateral (values ('nm', c.name), ('sj', c.subject)) l(k, v) where c.user_id = p_uid
      union all select l.k, l.v from user_reports r cross join lateral (values ('nm', r.name), ('dr', r.dream), ('sj', r.subject)) l(k, v) where r.target = p_uid and r.done is null) x
    where coalesce(x.v, '') not in ('', '灯し手') on conflict (user_id, kind, h) do update set at = now();
  update profiles set name = '' where user_id = p_uid;
  update people set dream = '' where user_id = p_uid;
  update seat_claims set name = '灯し手', subject = '' where user_id = p_uid;
end $$;

-- 「問題なし」にした発言が、そのあとでまた通報されたら、もう一度「まだ見ていない」にもどす
create or replace function public._report_again() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update room_messages set reviewed = false where id = new.message_id and reviewed and not hidden;
  return null;
end $$;
drop trigger if exists report_again on public.message_reports;
create trigger report_again after insert on public.message_reports for each row execute function public._report_again();

-- 停止の次の段階に進めるのは、前の停止から1日たってから（同じできごとの通報がいくつも来ても、1日に1段だけ）。
-- その時刻を返す。null = いますぐできる / infinity = もう「ずっと」になっている
create or replace function public._ban_wait(p_uid uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select case when until = 'infinity' then until when until > now() and at > now() - interval '1 day' then at + interval '1 day' end from user_bans where user_id = p_uid;
$$;

-- 通報を「1つの発言」「1人」「1つのグループ」ごとにまとめたもの。open = まだ見ていない。first_at は、まだ見ていない通報のうちいちばん古いもの
create or replace function public._inbox(p_open boolean) returns table (kind text, ref bigint, target uuid, last_at timestamptz, first_at timestamptz, n int, reasons text[], gone boolean)
language sql stable security definer set search_path = public as $$
  select 'message', m.id, m.user_id, max(r.created_at), coalesce(min(r.created_at) filter (where a.at is null or r.created_at > a.at), min(r.created_at)), count(*)::int, array_agg(r.reason), false
    from message_reports r join room_messages m on m.id = r.message_id left join lateral (select max(x.at) as at from admin_acts x where x.kind = 'message' and x.ref = m.id::text and x.act in ('keep', 'hide', 'ban')) a on true
    where m.reviewed <> p_open group by m.id
  union all
  select 'person', max(r.id), r.target, max(r.created_at), min(r.created_at), count(*)::int, array_agg(r.reason), false
    from user_reports r where (r.done is null) = p_open group by r.target
  union all
  select 'group', g.id, g.owner, max(r.created_at), coalesce(min(r.created_at) filter (where not r.done), min(r.created_at)), count(*)::int, array_agg(r.reason), false
    from group_reports r join groups g on g.id = r.group_id group by g.id having bool_or(not r.done) = p_open
  union all
  -- もとの発言・グループや、通報された人のデータが消えたもの（写しだけが180日残る）
  select k.kind, k.ref, k.target, k.delete_at - interval '180 days', k.created_at, k.reports, k.reasons, true
    from moderation_cases k where k.reviewed <> p_open and k.reports > 0 and case k.kind when 'message' then not exists (select 1 from message_reports r join room_messages m on m.id = r.message_id where m.id = k.ref)
      when 'group' then not exists (select 1 from groups g where g.id = k.ref) else not exists (select 1 from user_reports r where r.id = k.ref) end;
$$;

-- 1人について運営が見るもの: いまの名前・@ID・目標・停止・これまでの通報の数・これまでにしたこと
create or replace function public._admin_who(p_uid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when p_uid is not null then jsonb_strip_nulls(jsonb_build_object('name', coalesce(p.name, ''), 'handle', coalesce(p.handle, ''), 'dream', coalesce(e.dream, ''), 'since', _study_day(p.created_at),
    'banned', coalesce(_banned(p_uid), false), 'until', case when b.until > now() then case when b.until = 'infinity' then 'forever' else to_char(b.until at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') end end,
    'bans', coalesce(b.n, 0), 'next', case when w.at = 'infinity' then null when coalesce(b.n, 0) = 0 then '7' when b.n = 1 then '30' else 'forever' end,
    'next_at', case when w.at < 'infinity' then to_char(date_trunc('minute', w.at + interval '59 seconds') at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') end,
    'reports', (select count(*) from user_reports r where r.target = p_uid) + (select count(distinct r.message_id) from message_reports r join room_messages m on m.id = r.message_id where m.user_id = p_uid),
    'acts', coalesce((select jsonb_agg(jsonb_build_object('at', a.at, 'by', a.by_name, 'act', a.act, 'note', a.note) order by a.id desc) from (select * from admin_acts where target = p_uid and act <> 'look' order by id desc limit 10) a), '[]'))) end
  from (select 1) o left join profiles p on p.user_id = p_uid left join people e on e.user_id = p_uid left join user_bans b on b.user_id = p_uid cross join lateral (select _ban_wait(p_uid) as at) w;
$$;

-- 発言のまわり: その部屋の、前の5件と後の5件（1時間まで）。もとの発言が残っているあいだだけ（30日）
create or replace function public._admin_around(p_id bigint, p_target uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', x.created_at, 'kind', x.kind, 'body', x.body, 'name', coalesce(nullif(x.sent_name, ''), p.name, ''), 'hidden', x.hidden, 'this', x.id = p_id, 'same', x.user_id = p_target) order by x.id), '[]')
  from room_messages m cross join lateral (
    (select * from room_messages a where a.room_id = m.room_id and a.id < m.id and a.created_at > m.created_at - interval '1 hour' order by a.id desc limit 5)
    union all select m.*
    union all (select * from room_messages a where a.room_id = m.room_id and a.id > m.id and a.created_at < m.created_at + interval '1 hour' order by a.id limit 5)) x
  left join profiles p on p.user_id = x.user_id where m.id = p_id;
$$;

-- 通報の一覧（新しい順に30件。30件めと同じ時刻のものは、いっしょに返す）。p_done=true なら見終わったもの。p_before は前の返事の more（続きを見るとき）
-- {items: [{kind 'message'|'person'|'group', ref, at, n 何人から, reasons {理由: 数}, urgent 会おうとする・性的なこと・連絡先, gone もとは消えている, hidden, name そのときの名前, body, msg 発言の種類, room,
--   who（いまのその人。いなければなし）, around まわりの発言, reports [{at, reason, place, room, name, handle, dream, subject, body}], log チャットで通報された人の最近の10件, public, members, names, acts [{at, by, act, note}]}], more}
create or replace function public.admin_inbox(p_pass text, p_done boolean default false, p_before timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass); out jsonb;
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  with x as materialized (select * from _inbox(not coalesce(p_done, false)) i where p_before is null or i.last_at < p_before order by i.last_at desc fetch first 30 rows with ties)
  select jsonb_build_object('items', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('kind', x.kind, 'ref', x.ref, 'at', x.last_at, 'first', x.first_at, 'n', x.n, 'gone', case when x.gone then true end,
      'reasons', (select jsonb_object_agg(z.k, z.c) from (select coalesce(nullif(u, ''), 'other') as k, count(*) as c from unnest(x.reasons) u group by 1) z), 'urgent', x.reasons && array['meet', 'sexual', 'contact'],
      'who', _admin_who(x.target),
      'acts', coalesce((select jsonb_agg(jsonb_build_object('at', a.at, 'by', a.by_name, 'act', a.act, 'note', a.note) order by a.id desc) from admin_acts a where a.kind = x.kind and a.ref = x.ref::text), '[]'))
      || case when x.gone then (select jsonb_build_object('name', k.name, 'handle', k.handle, 'body', k.body, 'room', k.room_id, 'msg', k.detail->>'kind', 'hidden', k.hidden, 'said', k.said_at, 'detail', k.detail) from moderation_cases k where k.kind = x.kind and k.ref = x.ref)
        when x.kind = 'message' then (select jsonb_build_object('name', coalesce(nullif(m.sent_name, ''), p.name, ''), 'body', m.body, 'room', m.room_id, 'msg', m.kind, 'hidden', m.hidden, 'said', m.created_at, 'around', _admin_around(m.id, m.user_id))
          from room_messages m left join profiles p on p.user_id = m.user_id where m.id = x.ref)
        when x.kind = 'person' then (select jsonb_build_object('name', (array_agg(u.name order by u.id desc))[1], 'reports', jsonb_agg(jsonb_strip_nulls(jsonb_build_object('at', u.created_at, 'reason', u.reason, 'place', u.place, 'room', u.room_id, 'name', u.name, 'handle', u.handle, 'dream', u.dream, 'subject', u.subject, 'body', u.body)) order by u.id desc),
            'around', (select _admin_around(max(v.message_id), x.target) from user_reports v where v.target = x.target and (v.done is null) <> coalesce(p_done, false) and v.message_id is not null),
            'log', case when bool_or(u.place = 'chat') and count(u.message_id) = 0 then (select jsonb_agg(jsonb_build_object('at', m.created_at, 'kind', m.kind, 'body', m.body, 'room', m.room_id) order by m.id)
              from (select * from room_messages where user_id = x.target and created_at > now() - interval '7 days' order by id desc limit 10) m) end)
          from (select * from user_reports u where u.target = x.target and (u.done is null) <> coalesce(p_done, false) order by u.id desc limit 20) u)
        else (select jsonb_build_object('name', g.name, 'public', g.is_public, 'hidden', g.hidden, 'members', (select count(*) from group_members m where m.group_id = g.id), 'names', (select jsonb_agg(distinct y.name) from group_reports y where y.group_id = g.id and y.name not in ('', g.name)))
          from groups g where g.id = x.ref) end) order by x.last_at desc, x.ref desc), '[]'),
    'more', case when count(*) >= 30 then min(x.last_at) end) into out from x;
  return out;
end $$;

-- 対応する。p_kind と p_ref は一覧のもの（'message' / 'person' / 'group' と番号）か、'user' と @ID（@IDで1人をさがしたとき）
-- p_act: 'hide' 消す（発言を消す・グループをさがしても出なくする・人なら名前と目標を消す） / 'keep' 問題なし / 'ban' 停止（7日 → 30日 → ずっと。グループなら作った人） / 'unban' 停止をやめる /
--   'handle' @IDを新しいものにする / 'delete' グループを消す / 'note' メモだけ
-- 'ok' / 'no' できない / 'already' 何も変えていない（停止: 次の段階に進めるのは、前の停止の1日あと。その時刻は who.next_at。停止をやめる: いまは停止していない） / 'bad_pass' / 'wait' 合言葉をまだ確かめていない
create or replace function public.admin_act(p_pass text, p_kind text, p_ref text, p_act text, p_note text default '', p_by text default '') returns text
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass); u uuid; k moderation_cases; n bigint; gone boolean := false; v_ref text := btrim(coalesce(p_ref, ''));
begin
  if r not in ('ok', 'tok') then return case r when 'wait' then 'wait' else 'bad_pass' end; end if;
  if p_act is null or p_act not in ('hide', 'keep', 'ban', 'unban', 'handle', 'delete', 'note') then return 'no'; end if;
  if p_kind = 'user' then
    v_ref := regexp_replace(lower(v_ref), '^@', '');
    select user_id into u from profiles where handle = v_ref;
    if u is null or p_act not in ('hide', 'ban', 'unban', 'handle', 'note') then return 'no'; end if;
  else
    if p_kind is null or p_kind not in ('message', 'person', 'group') or v_ref !~ '^[0-9]{1,18}$' then return 'no'; end if;
    n := v_ref::bigint;
    case p_kind when 'message' then select user_id into u from room_messages where id = n; when 'person' then select target into u from user_reports where id = n; else select owner into u from groups where id = n; end case;
    if not found then
      select * into k from moderation_cases where kind = p_kind and ref = n;
      if k.id is null then return 'no'; end if;
      u := k.target; gone := true;
    end if;
  end if;
  if u is null and p_act in ('ban', 'unban', 'handle') or p_act = 'delete' and (p_kind <> 'group' or gone) then return 'no'; end if;
  if p_act = 'ban' and _ban_wait(u) is not null or p_act = 'unban' and not _banned(u) then return 'already'; end if;
  if p_act = 'ban' then perform _ban(u);
  elsif p_act = 'unban' then perform _unban(u);
  elsif p_act = 'handle' then
    update profiles set handle = 'u' || left(replace(gen_random_uuid()::text, '-', ''), 11) where user_id = u;
  elsif p_act = 'hide' and p_kind in ('person', 'user') and u is not null then
    perform _label_empty(u);
  end if;
  if p_act not in ('note', 'handle', 'unban') and p_kind <> 'user' then
    if p_kind = 'message' and not gone then
      update room_messages set hidden = (p_act <> 'keep'), reviewed = true where id = n;
      -- 「問題なし」までの通報は使い終わり: 自動で消えるのは、そのあとに新しく3人が通報したとき
      if p_act = 'keep' then update message_reports set counted = false where message_id = n; end if;
    elsif p_kind = 'person' and not gone then
      -- 通報といっしょに届いた発言も、消す・停止のときは見えなくする
      if p_act <> 'keep' then update room_messages m set hidden = true where m.user_id = u and m.id in (select message_id from user_reports where target = u and done is null); end if;
      update user_reports set done = case p_act when 'hide' then 'clear' else p_act end where target = u and done is null;
    elsif p_kind = 'group' and not gone then
      update groups set hidden = (p_act <> 'keep') where id = n;
      update group_reports set done = true where group_id = n;
    end if;
  end if;
  if p_kind <> 'user' and p_act not in ('note', 'handle') then perform _case(p_kind, n, p_act); end if;
  insert into admin_acts (by_name, act, kind, ref, note, target) values (left(btrim(coalesce(p_by, '')), 12), p_act, p_kind, v_ref, left(btrim(coalesce(p_note, '')), 300), u);
  if p_act = 'delete' then delete from groups where id = n; end if;
  return 'ok';
end $$;

-- だれがいつ何をしたか（新しい順に50件。p_before は続きを見るときの、いちばん下の id）: {acts: [{id, at, by, act, kind, ref, note, name, handle}]}
create or replace function public.admin_history(p_pass text, p_before bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass);
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  return jsonb_build_object('acts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'at', a.at, 'by', a.by_name, 'act', a.act, 'kind', a.kind, 'ref', a.ref, 'note', a.note, 'name', coalesce(p.name, ''), 'handle', coalesce(p.handle, '')) order by a.id desc)
    from (select * from admin_acts where p_before is null or id < p_before order by id desc limit 50) a left join profiles p on p.user_id = a.target), '[]'));
end $$;

-- @ID で1人をさがす（通報に対応するときだけ使う。見たことも記録に残る）: {who, room いまいる部屋, reports [{at, reason, place, body, done}]} / {none: true}
create or replace function public.admin_find(p_pass text, p_handle text, p_by text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass); u uuid; h text := regexp_replace(lower(btrim(coalesce(p_handle, ''))), '^@', '');
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  select user_id into u from profiles where handle = h;
  if u is null then select user_id into u from handle_log where handle = h and left_at is not null order by left_at desc limit 1; end if;
  if u is null then return '{"none": true}'; end if;
  insert into admin_acts (by_name, act, kind, ref, target) values (left(btrim(coalesce(p_by, '')), 12), 'look', 'user', h, u);
  return jsonb_build_object('who', _admin_who(u), 'room', (select room_id from seat_claims where user_id = u and expires_at > now()),
    'reports', coalesce((select jsonb_agg(x order by x.at desc) from (select created_at as at, reason, place, body, done from user_reports where target = u
      union all select r.created_at, r.reason, 'chat', m.body, case when m.reviewed then case when m.hidden then 'hide' else 'keep' end end from message_reports r join room_messages m on m.id = r.message_id where m.user_id = u order by 1 desc limit 30) x), '[]'));
end $$;

-- ---------- 16. 運営: 数字・お知らせ・感想 ----------
-- 画面のいちばん上: {open {all, message, person, group} まだ見ていない通報, urgent, oldest, feedback まだ見ていない感想, online いま座っている人, new, active, studied, minutes 今日,
--   fails {できごと: [回数, 人数]} 今日, wrong 24時間の合言葉のまちがい, db {schema, missing 足りないファイル, changed もう一度実行がいるか, err 片付けの失敗}, first はじめた日の最初}
create or replace function public.admin_today(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass); d jsonb; c text[];
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  perform _stat_fresh(1);
  select body into d from stat_days where day = _study_day(now());
  c := _schema_changed();
  return (select jsonb_build_object('open', jsonb_build_object('all', count(*), 'message', count(*) filter (where kind = 'message'), 'person', count(*) filter (where kind = 'person'), 'group', count(*) filter (where kind = 'group')),
      'urgent', count(*) filter (where reasons && array['meet', 'sexual', 'contact']), 'oldest', min(first_at)) from _inbox(true))
    || jsonb_build_object('feedback', (select count(*) from feedback where not seen), 'online', (select count(*) from seat_claims where expires_at > now()),
      'new', coalesce(d->'new', '0'), 'active', coalesce(d->'active', '0'), 'studied', coalesce(d->'studied', '0'), 'minutes', coalesce(d->'minutes', '0'),
      'fails', coalesce((select jsonb_object_agg(key, value) from jsonb_each(d->'ev') where key in ('gl_fail', 'asset_fail', 'online_fail', 'save_fail', 'err')), '{}'),
      'wrong', (select count(*) from admin_attempts where at > now() - interval '1 day'),
      'db', jsonb_build_object('schema', app_meta()->'schema', 'missing', to_jsonb(_schema_missing()), 'changed', cardinality(c) > 0,
        'err', (select string_agg(body->>'err', ' / ') from server_state where key in ('clean', 'stats') and body ? 'err')));
end $$;

-- 名前のない数字。p_days 1〜400日
-- {days: [{day, …_stat_day}], weeks: [{week, …_stat_week}], hours: {avg [0時〜23時に同時に勉強していた人数の平均（28日）], focus・seats [その時間のいちばん多かった人数（28日）]}, errs この14日のまちがい, users 全員, week_active この7日に来た人}
create or replace function public.admin_numbers(p_pass text, p_days int default 30) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass); n int := least(greatest(coalesce(p_days, 30), 1), 400); today date := _study_day(now()); first date := _stat_from('day');
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  perform _stat_fresh(n);
  return jsonb_build_object('at', now(), 'today', today,
    'days', coalesce((select jsonb_agg((body - 'err') || jsonb_build_object('day', day) order by day) from stat_days where day > today - n), '[]'),
    'weeks', coalesce((select jsonb_agg(body || jsonb_build_object('week', week) order by week) from stat_weeks where week >= _week_of(today - n + 1)), '[]'),
    'hours', jsonb_build_object(
      'avg', (select jsonb_agg(coalesce(x.v, 0) order by g) from generate_series(0, 23) g left join (select o - 1 as k, round(avg(v::numeric) / 60, 2) as v from stat_days s cross join lateral jsonb_array_elements_text(s.body->'h') with ordinality h(v, o)
        where s.day between today - 28 and today - 1 group by o) x on x.k = g),
      'focus', (select jsonb_agg(coalesce(x.v, 0) order by g) from generate_series(0, 23) g left join (select extract(hour from hour at time zone 'Asia/Tokyo') as k, max(focus) as v from stat_hours where hour > now() - interval '28 days' group by 1) x on x.k = g),
      'seats', (select jsonb_agg(coalesce(x.v, 0) order by g) from generate_series(0, 23) g left join (select extract(hour from hour at time zone 'Asia/Tokyo') as k, max(seats) as v from stat_hours where hour > now() - interval '28 days' group by 1) x on x.k = g)),
    'errs', coalesce((select jsonb_agg(to_jsonb(x) order by x.n desc) from (select e->>'m' as m, e->>'f' as f, e->>'l' as l, max(e->>'v') as v, sum((e->>'n')::int) as n, max((e->>'users')::int) as users, max(s.day) as last
      from stat_days s cross join lateral jsonb_array_elements(s.body->'err') e where s.day > today - 14 group by 1, 2, 3 order by 5 desc limit 20) x), '[]'),
    'users', (select count(*) from profiles), 'week_active', (select count(*) from (select user_id from events where created_at >= _day_at(today - 6) union select user_id from sessions where started_at >= _day_at(today - 6) and not overlap) x));
end $$;

-- お知らせ。p_act 'list' / 'add' / 'change' / 'delete'。文は1行・100文字まで。p_day なし=今日。返す: {news: [{id, day, text, voice}]} / {error: 'invalid' | 'bad_pass'}
create or replace function public.admin_news(p_pass text, p_act text default 'list', p_id bigint default null, p_text text default null, p_day date default null, p_voice boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass); b text := btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  if p_act = 'add' then
    if char_length(b) not between 1 and 100 then return '{"error": "invalid"}'; end if;
    insert into news (day, body, voice) values (coalesce(p_day, _study_day(now())), b, coalesce(p_voice, false));
  elsif p_act = 'change' then
    if char_length(b) > 100 then return '{"error": "invalid"}'; end if;
    update news set body = coalesce(nullif(b, ''), body), day = coalesce(p_day, day), voice = coalesce(p_voice, voice) where id = p_id;
  elsif p_act = 'delete' then delete from news where id = p_id;
  elsif p_act is distinct from 'list' then return '{"error": "invalid"}';
  end if;
  return jsonb_build_object('news', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'day', day, 'text', body, 'voice', voice) order by day desc, id desc) from (select * from news order by day desc, id desc limit 100) x), '[]'));
end $$;

-- 感想（新しい順に50件）。p_new=true ならまだ見ていないものだけ: {list: [{id, at, kind, device, body, rating, recommend, trigger, tester, seen}], open まだ見ていない数}
create or replace function public.admin_feedback(p_pass text, p_new boolean default false, p_before bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass);
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  return jsonb_build_object('open', (select count(*) from feedback where not seen), 'list', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'at', created_at, 'kind', kind, 'device', device, 'body', body, 'rating', rating, 'recommend', recommend,
    'trigger', trigger, 'tester', tester, 'seen', seen) order by id desc) from (select * from feedback where not (coalesce(p_new, false) and seen) and (p_before is null or id < p_before) order by id desc limit 50) x), '[]'));
end $$;
-- p_act 'seen' 見た / 'open' まだにもどす / 'delete' 消す（名前や連絡先が書いてあったとき）。'ok' / 'no' / 'bad_pass' / 'wait'
create or replace function public.admin_feedback_act(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare r text := _admin_check(p_pass);
begin
  if r not in ('ok', 'tok') then return case r when 'wait' then 'wait' else 'bad_pass' end; end if;
  if p_act = 'delete' then delete from feedback where id = p_id; elsif p_act in ('seen', 'open') then update feedback set seen = (p_act = 'seen') where id = p_id; else return 'no'; end if;
  return case when found then 'ok' else 'no' end;
end $$;

-- 運営の画面のログイン（前からある。同じ名前の項目を返す）。1人ずつの表は、参加番号を入れた人（この90日に始めた人）だけ。名前は返さない。1日は朝4時から
create or replace function public.admin_stats(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare out jsonb; r text := _admin_check(p_pass); v_day date := _study_day(now());
begin
  if r not in ('ok', 'tok') then return _admin_no(r); end if;
  perform _stat_fresh(14);
  with t as (select e.user_id, max(e.tester) as tester from events e where e.tester <> '' group by e.user_id),
  d as (select distinct user_id, d from (select e.user_id, _study_day(e.created_at) as d from events e join t using (user_id) union all select s.user_id, _study_day(s.started_at) from sessions s join t using (user_id) where not s.overlap) x),
  u as (select user_id, min(d) as first_day, max(d) as last_day, count(*) as active_days, array_agg(d order by d) as days from d group by user_id),
  f as (select u.user_id, count(*) as d14 from u join d using (user_id) where d.d between u.first_day and u.first_day + 13 group by u.user_id),
  m as (select user_id, sum(minutes) as minutes, count(*) as n, sum(minutes) filter (where _study_day(started_at) = v_day) as today from sessions join t using (user_id) where not overlap group by user_id),
  users as (select t.tester, '' as name, u.first_day, u.last_day, u.active_days, u.days, f.d14, least(14, v_day - u.first_day + 1) as days_since, coalesce(m.minutes, 0) as minutes, coalesce(m.n, 0) as sessions, coalesce(m.today, 0) as today,
    right(encode(sha256(convert_to(u.user_id::text, 'UTF8')), 'hex'), 6) as id from t join u using (user_id) join f using (user_id) left join m using (user_id) where u.first_day > v_day - 90)
  select jsonb_build_object('generated_at', now(), 'testers', (select count(*) from users), 'users', (select count(*) from profiles), 'active_today', coalesce((select (body->>'active')::int from stat_days where day = v_day), 0),
    'streak14', (select count(*) from users where d14 >= 14), 'on_track', (select count(*) from users where d14 = days_since and days_since < 14),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('d', day, 'users', body->'active', 'minutes', body->'minutes') order by day) from stat_days where day > v_day - 14 and (body->>'active')::int > 0), '[]'),
    'people', coalesce((select jsonb_agg(to_jsonb(users) order by tester, first_day) from users), '[]'),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'tester', tester, 'name', '', 'rating', rating, 'recommend', recommend, 'body', body, 'trigger', trigger) order by created_at desc) from (select * from feedback order by created_at desc limit 100) x), '[]')) into out;
  if r = 'ok' then out := out || jsonb_build_object('session', _admin_session()) || case when _admin_long(p_pass) then '{}'::jsonb else jsonb_build_object('short', true) end; end if;
  return out;
end $$;

-- ---------- 17. だれが呼べるか ----------
-- 表は関数からだけ使う（だれも直接読めない・書けない）
revoke all on table public.schema_version, public.stat_days, public.stat_weeks, public.stat_hours, public.news, public.cheers, public.invites, public.plan_asks, public.admin_acts, public.label_stops from public, anon, authenticated;
do $$
declare f record; t text;
begin
  foreach t in array array['news', 'cheers', 'invites', 'admin_acts'] loop
    execute format('revoke all on sequence %s from public, anon, authenticated', pg_get_serial_sequence('public.' || t, 'id'));
  end loop;
  -- '_' で始まる関数はだれも直接呼べない。運営の関数（合言葉がいる）と app_meta は、ログインしていない人も呼べる。ほかはログインした人だけ
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and pg_get_userbyid(p.proowner) = current_user
      and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') loop
    if starts_with(f.proname, '_') then execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    elsif starts_with(f.proname, 'admin_') or f.proname = 'app_meta' then
      execute format('revoke all on function %s from public', f.sig);
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    else execute format('revoke all on function %s from public, anon', f.sig); end if;
  end loop;
end $$;
grant execute on function public.my_inbox(bigint, bigint), public.cheer(text), public.cheers(bigint), public.invite_progress(bigint), public.week_board(bigint), public.my_social(), public.set_social(boolean, boolean, int),
  public.propose_plan(text, timestamptz, int, text), public.answer_plan(bigint, boolean), public.my_plans(), public.list_plans(), public.join_plan(bigint, boolean), public.delete_session(text),
  public.set_group(bigint, int, boolean), public.group_test_week(bigint, timestamptz, int, int, text), public.news(), public.send_feedback(text, text, text, int, int, text, text), public.seat_card(text), public.my_data(), public.my_profile(text, text, text) to authenticated;

-- いちばん最後: このファイルまで終わったしるし
select public._schema_ran('14');

select 'できました。これで終わりです（schema14.sql）' as "結果";
