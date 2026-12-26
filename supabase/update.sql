-- Focusfamily: いま動いているデータベースを、1回で新しくするファイル（schema15.sql、schema16.sql を順番につなげたもの）
-- このファイルは node tools/allsql.mjs が作る。手で直さない（直すのは、もとの schema ファイル）。
-- 使い方: 新しいアプリがサイトに出たあとで、SQL Editor にこのファイルを丸ごと貼って、1回実行する。書き換えるところはない。いちばん下に「できました」と出たら終わり。
-- とちゅうで止まったときは、何も変わっていない。

do $$ begin
  if to_regclass('public.schema_version') is null then
    raise exception '先に schema14.sql を実行してください（何も変わっていません）';
  end if;
  if exists (select 1 from public.schema_version where file = '16') then
    raise exception 'もう新しくなっています。何もしなくて大丈夫です（何も変わっていません）';
  end if;
  if not exists (select 1 from public.schema_version where file = '14') then
    raise exception '先に schema14.sql を実行してください（何も変わっていません）';
  end if;
end $$;

-- ==================== schema15.sql ====================
-- Focusfamily 第15段階: グループの1週間のまとめ（名前は、出してよいと決めた人だけ）、テスト週間にまとめて参加する・まとめて消す、招待のおそろいの服、応援は13歳からの決まり、公開グループの予定の題は決まった言葉だけ
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema14.sql のあと）。何度実行しても壊れない。
-- いちばん下に「できました」と出たら終わり。書き換えるところはない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema13.sql → schema14.sql → schema15.sql の順で実行する。
-- 前のアプリも、このファイルを実行したあとそのまま動く（前からある関数の名前・引数・返す列は変えていない）。
--
-- 決まり:
--   ・まとめに出るのは、グループ全体の合計・目標・3人以上が勉強した日の数・人数だけ。だれが勉強したか、だれがしていないかは返さない。
--   ・グループの合計は、見る人が知ってよい時間だけを足す（_group_seen）。
--     招待コードのグループ: 自分と、ボードに出ている人。「ボードに出ない」人の時間は、ほかの人が見る合計にも、日の数にも入らない。
--     公開グループ: 自分と、ボードに出ている人が、合わせて6人以上のときだけ、ほかの人の時間も足す。1時間単位で、グループに入った次の日の分から。だれかをブロックしても数は変わらない。
--   ・まとめの絵に名前が出るのは、自分で「出してよい」を選んだ人だけ（はじめは出ない。13歳以上だけ）。勉強したかどうかに関係なく、選んだ人みんなが出る。
--   ・公開グループは知らない人どうしなので、名前は1つも返さない。予定の題も、決まった言葉の中から選ぶ（自由に書けるのは、招待コードだけで入るグループ）。
--
-- 新しい関数（ログインした人だけ）:
--   group_card        グループの今週（または先週）のまとめ / group_named まとめの絵に自分の名前を出してよいか
--   join_group_test   テスト週間の予定に、まとめて参加する・やめる / end_group_test リーダー: これからのテスト週間の予定を消す
--   my_pair           わたしを招待した友だちが、おそろいの服をもらっているか

do $$ begin
  if to_regprocedure('public.week_board(bigint)') is null or to_regprocedure('public._schema_ran(text)') is null then
    raise exception '先に schema14.sql を実行してください（何も変わっていません）';
  end if;
end $$;

-- ---------- 1. グループの1週間のまとめ ----------
-- named: まとめの絵に名前を出してよい（本人が決める。グループごと）
alter table public.group_members add column if not exists named boolean not null default false;

-- p_uid がグループの数として見てよいもの（上の決まり）: minutes 合計（分。1人1日600分まで） / days 3人以上が勉強した日の数 / few 公開グループで、合計に入る人がまだ6人いない（自分の時間だけ）
create or replace function public._group_seen(p_id bigint, p_uid uuid, p_week date) returns table (minutes int, days int, few boolean)
language sql stable security definer set search_path = public as $$
  with m as materialized (select x.user_id, x.user_id = p_uid as me, g.is_public as open, _study_day(x.joined_at) as since, count(*) over () as n from group_members x join groups g on g.id = x.group_id left join people p on p.user_id = x.user_id
    where x.group_id = p_id and (x.user_id = p_uid or coalesce(p.board, true))),
  w as materialized (select * from m where me or case when open then n > 5 else not _blocked(user_id, p_uid) end),
  d as materialized (select w.me, w.open, x.day, x.minutes from _week_days((select array_agg(user_id) from w), p_week) x join w on w.user_id = x.user_id where w.me or not w.open or x.day > w.since)
  select (coalesce(sum(d.minutes) filter (where d.me or not d.open), 0) + coalesce(sum(d.minutes) filter (where not d.me and d.open), 0) / 60 * 60)::int,
    (select count(*) from (select 1 from d group by day having count(*) >= 3) y)::int, coalesce((select bool_or(open and n <= 5) from m), false) from d;
$$;
drop function if exists public._group_sum(uuid[], uuid, date, boolean); -- 作っているあいだの名前

-- schema14.sql と同じ使い方。グループの数だけが _group_seen から来る（studied は返さない）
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
    'group', case when g.id is not null then (select jsonb_build_object('minutes', y.minutes, 'goal', g.week_goal, 'days', y.days, 'few', case when y.few then true end, 'quiet', g.quiet, 'mine', g.owner = uid) from _group_seen(p_group, uid, w) y) end)) into out;
  return out;
end $$;

-- 前のアプリの「今月」の一覧（schema13.sql と同じ使い方）: 「ボードに出ない」人は、ここにも出ない
create or replace function public.friends_month()
returns table (name text, handle text, minutes int, me boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select auth.uid() as u
    union select case when a = auth.uid() then b else a end from friendships where status = 'accepted' and (a = auth.uid() or b = auth.uid())
  )
  select coalesce(p.name, ''), coalesce(p.handle, ''), coalesce(sum(s.minutes), 0)::int, f.u = auth.uid()
  from f left join profiles p on p.user_id = f.u
  left join sessions s on s.user_id = f.u and s.started_at >= _month_start(now()) and s.created_at <= s.ended_at + interval '3 days' and not s.overlap
  where auth.uid() is not null and not _blocked(f.u, auth.uid()) and (f.u = auth.uid() or coalesce((select o.board from people o where o.user_id = f.u), true))
  group by f.u, p.name, p.handle order by 3 desc, 2 limit 50;
$$;

-- p_back 0=今週 / 1=先週（それより前は見られない）。メンバーだけ。
-- {week 月曜の日付, until その週の終わり（ミリ秒）, minutes 合計・days 日の数・few（_group_seen）, goal 目標（時間。0=なし）, members 人数,
--  public: true 公開グループ, named 自分は名前を出す（公開グループにはない）, names: [出してよいと決めた人の名前]}。見られないとき null
create or replace function public.group_card(p_id bigint, p_back int default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); w date := _week_of(_study_day(now())) - 7 * least(greatest(coalesce(p_back, 0), 0), 1); g groups; who uuid[]; out jsonb;
begin
  select * into g from groups where id = p_id;
  if uid is null or g.id is null or not _gmember(p_id, uid) then return null; end if;
  select array_agg(m.user_id) into who from group_members m where m.group_id = p_id and not _blocked(m.user_id, uid);
  select jsonb_strip_nulls(jsonb_build_object('week', w, 'until', floor(extract(epoch from _day_at(w + 7)) * 1000)::bigint, 'minutes', y.minutes, 'goal', g.week_goal,
    'days', y.days, 'few', case when y.few then true end, 'members', cardinality(who), 'public', case when g.is_public then true end,
    'named', case when not g.is_public then (select m.named and _grown(uid) from group_members m where m.group_id = p_id and m.user_id = uid) end,
    'names', case when g.is_public then '[]'::jsonb else coalesce((select jsonb_agg(p.name order by m.joined_at, m.user_id) from group_members m join profiles p on p.user_id = m.user_id
      where m.group_id = p_id and m.named and m.user_id = any (who) and _grown(m.user_id) and not _banned(m.user_id) and coalesce(p.name, '') <> ''), '[]') end)) into out from _group_seen(p_id, uid, w) y;
  return out;
end $$;

-- まとめの絵に自分の名前を出してよいか。'ok' / 'no'（メンバーではない・公開グループ・13歳未満か、まだ答えていない）
create or replace function public.group_named(p_id bigint, p_on boolean) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or coalesce(p_on, false) and (not _grown(uid) or exists (select 1 from groups where id = p_id and is_public)) then return 'no'; end if;
  update group_members set named = coalesce(p_on, false) where group_id = p_id and user_id = uid;
  return case when found then 'ok' else 'no' end;
end $$;

-- ---------- 2. テスト週間にまとめて参加する ----------
-- group_test_week（schema14.sql）が作った、これからの予定ぜんぶに参加する・やめる。やめても予定は消えない。'ok' / 'no' メンバーではない・予定がない
create or replace function public.join_group_test(p_id bigint, p_join boolean) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); l bigint[];
begin
  if uid is null or not _gmember(p_id, uid) then return 'no'; end if;
  select array_agg(id) into l from group_plans where group_id = p_id and title = 'テスト週間' and starts_at + make_interval(mins => minutes) > now() and not _blocked(created_by, uid);
  if l is null then return 'no'; end if;
  if coalesce(p_join, false) then insert into group_plan_members (plan_id, user_id) select x, uid from unnest(l) x on conflict do nothing;
  else delete from group_plan_members where plan_id = any (l) and user_id = uid; end if;
  return 'ok';
end $$;

-- リーダーだけ: まだ始まっていないテスト週間の予定を、ぜんぶ消す。'ok' / 'no'
create or replace function public.end_group_test(p_id bigint) returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from groups where id = p_id and owner = auth.uid()) then return 'no'; end if;
  delete from group_plans where group_id = p_id and title = 'テスト週間' and starts_at > now();
  return case when found then 'ok' else 'no' end;
end $$;

-- ---------- 3. おそろいの服 ----------
-- 3人が「はじめての25分」を終えると、招待した人におそろいの服がとどく。その3人（とそのあとの人）にもとどく: 自分が25分を終えていて、招待した人が3人以上になっているとき true
create or replace function public.my_pair() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from invites i where i.friend = auth.uid() and i.done_at is not null and i.inviter is not null and (select count(*) from invites x where x.inviter = i.inviter and x.done_at is not null) >= 3);
$$;

-- ---------- 4. 自分のデータの書き出しに足す ----------
-- my_data は schema14.sql のもの。「まとめの絵に名前を出す」にしているグループの名前だけを足す
do $$
declare f text := pg_get_functiondef('public.my_data()'::regprocedure);
begin
  if position('named_groups' in f) = 0 then
    execute replace(f, '''emptied'',', '''named_groups'', coalesce((select jsonb_agg(g.name order by g.name) from group_members m join groups g on g.id = m.group_id where m.user_id = uid and m.named), ''[]''), ''emptied'',');
  end if;
end $$;

-- ---------- 5. 応援と約束の決まりを足す ----------
-- schema14.sql の cheer と同じ使い方。友だちではない人（同じ部屋の人）を応援できるのは、スタンプと同じで13歳以上と答えた人だけ。
-- 'ok' / 'limit' その人には今日もう送った / 'full' 1日30人まで / 'age' 13歳未満か、まだ答えていない / 'no' 送れない相手 / 'moved'
create or replace function public.cheer(p_who text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; fr boolean; w text := lower(btrim(coalesce(p_who, '')));
begin
  if uid is null or _banned(uid) then return 'no'; end if;
  if _moved(uid) then return 'moved'; end if;
  if not _rate(uid, 'cheer_call', 120, 3600) then return 'full'; end if;
  o := _who(uid, w);
  if o is null or _blocked(uid, o) then return 'no'; end if;
  fr := _friends(uid, o);
  if not fr and _by_token(uid, ltrim(w, ':')) is distinct from o then return 'no'; end if;
  if not fr and not _grown(uid) then return 'age'; end if;
  if exists (select 1 from cheers where sender = uid and receiver = o and day = _study_day(now())) then return 'limit'; end if;
  if (select count(*) from cheers where sender = uid and day = _study_day(now())) >= 30 then return 'full'; end if;
  insert into cheers (sender, receiver, seen) values (uid, o, not (fr or _grown(o))) on conflict (sender, receiver, day) do nothing;
  return case when found then 'ok' else 'limit' end;
end $$;

-- 友だちをやめたら、2人の約束はどちらの一覧にも出ない（my_plans は schema14.sql のもの）
do $$
declare f text := pg_get_functiondef('public.my_plans()'::regprocedure);
begin
  if position('_friends(a.user_id, sp.owner)' in f) = 0 then
    if position('a.user_id is null or not _blocked(a.user_id, sp.owner)' in f) = 0 then raise exception 'schema14.sql をもう一度実行してから、このファイルを実行してください'; end if;
    execute replace(f, 'a.user_id is null or not _blocked(a.user_id, sp.owner)', 'a.user_id is null or _friends(a.user_id, sp.owner) and not _blocked(a.user_id, sp.owner)');
  end if;
end $$;

-- ---------- 6. 公開グループの予定の題は、決まった言葉だけ ----------
-- index.html の PLAN_WORDS と同じ並び。'テスト週間' はリーダーの group_test_week だけが使う
create or replace function public._plan_words() returns text[] language sql immutable set search_path = public as $$
  select array['いっしょに集中', '朝の勉強', '放課後の勉強', '夜の勉強', '宿題', '過去問', '暗記', 'テスト勉強'] $$;

-- グループの予定（schema13.sql と同じ使い方）。公開グループで決まった言葉ではない題 → 'ng'
create or replace function public.create_group_plan(p_group bigint, p_title text, p_map text, p_starts timestamptz, p_minutes int)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(coalesce(p_title, '')); pid bigint;
begin
  if uid is null or not _gmember(p_group, uid) then return 'no'; end if;
  if char_length(t) not between 1 and 20 or p_minutes is null or p_minutes not between 10 and 240 or p_starts is null
     or p_starts < now() - interval '10 minutes' or p_starts > now() + interval '30 days' or coalesce(p_map, '') !~ '^[a-z0-9_]{1,20}$' then return 'invalid'; end if;
  if _chat_ng(t) or (t <> all (_plan_words()) and exists (select 1 from groups where id = p_group and is_public)) then return 'ng'; end if;
  if _banned(uid) or (select count(*) from group_plans where group_id = p_group and starts_at + make_interval(mins => minutes) > now()) >= 10 then return 'limit'; end if;
  insert into group_plans (group_id, created_by, title, map_id, starts_at, minutes) values (p_group, uid, t, p_map, p_starts, p_minutes) returning id into pid;
  insert into group_plan_members values (pid, uid);
  return 'ok';
end $$;

-- 前に書かれた題も、決まった言葉にする
update public.group_plans gp set title = 'いっしょに集中' from public.groups g
  where g.id = gp.group_id and g.is_public and gp.title <> 'テスト週間' and gp.title <> all (public._plan_words());

-- ---------- 7. 招待した友だちのお知らせ ----------
-- schema14.sql と同じ使い方。知らせる順番は、リンクを開いた順ではなく、はじめての25分を終えた順（id は終えた時刻。ミリ秒）。
-- 先に終えた人を知らせたあとで、前に来ていた人が終えても、ちゃんと知らせる
create or replace function public.invite_progress(p_seen bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  if p_seen is not null then update invites set told = true where inviter = uid and done_at is not null and not told and floor(extract(epoch from done_at) * 1000) <= p_seen; end if;
  return jsonb_build_object('came', (select count(*) from invites where inviter = uid), 'done', (select count(*) from invites where inviter = uid and done_at is not null),
    'fresh', coalesce((select jsonb_agg(jsonb_build_object('id', x.no, 'name', case when x.fr then coalesce(p.name, '') else '' end, 'handle', case when x.fr then coalesce(p.handle, '') else '' end) order by x.no)
      from (select floor(extract(epoch from i.done_at) * 1000)::bigint as no, i.friend, coalesce(_friends(i.friend, uid), false) as fr from invites i where i.inviter = uid and i.done_at is not null and not i.told and (i.friend is null or not _blocked(i.friend, uid)) order by i.done_at limit 20) x
        left join profiles p on p.user_id = x.friend), '[]'));
end $$;

-- ---------- 8. だれが呼べるか ----------
revoke all on function public.invite_progress(bigint), public.group_card(bigint, int), public.group_named(bigint, boolean), public.join_group_test(bigint, boolean), public.end_group_test(bigint), public.my_pair(), public.cheer(text), public.create_group_plan(bigint, text, text, timestamptz, int), public.week_board(bigint), public.friends_month() from public, anon;
revoke all on function public._plan_words(), public._group_seen(bigint, uuid, date) from public, anon, authenticated;
grant execute on function public.invite_progress(bigint), public.group_card(bigint, int), public.group_named(bigint, boolean), public.join_group_test(bigint, boolean), public.end_group_test(bigint), public.my_pair(), public.cheer(text), public.create_group_plan(bigint, text, text, timestamptz, int), public.week_board(bigint), public.friends_month() to authenticated;

-- いちばん最後: このファイルまで終わったしるし
select public._schema_ran('15');

select 'できました。これで終わりです（schema15.sql）' as "結果";

-- ==================== schema16.sql ====================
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

select 'できました。これで終わりです（update.sql）' as "結果";
