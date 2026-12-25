-- Focusfamily: 新しい、空のデータベースを1回で用意するファイル（schema.sql から schema16.sql までを順番につなげたもの）
-- このファイルは node tools/allsql.mjs が作る。手で直さない（直すのは、もとの schema ファイル）。
-- 使い方: 新しいプロジェクトの SQL Editor で、このファイルを丸ごと1回実行する。もう使っているデータベースでは何もしないで止まる（足りない schema ファイルだけを実行する）。

do $$ begin
  if to_regclass('public.maps') is not null or to_regclass('public.seat_claims') is not null then
    raise exception 'このデータベースはもう使っています。all.sql は空のデータベース用です。足りない schema ファイルだけを実行してください（何も変わっていません）';
  end if;
end $$;


-- ==================== schema.sql ====================
-- ともしび 第2段階: 席のリアルタイム同期と記録の保存
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する。
-- 前提: Authentication > Sign In / Providers で「Allow anonymous sign-ins」をオンにする。

-- 部屋の種類（マップ）と席の並び
create table if not exists public.maps (
  id text primary key,
  capacity int not null
);
create table if not exists public.seat_layout (
  map_id text references public.maps(id) on delete cascade,
  seat int not null,
  zone text not null,
  neighbors int[] not null default '{}',
  primary key (map_id, seat)
);

-- 部屋（同じマップの部屋が満席になると grand-2, grand-3 … が増える）
create table if not exists public.rooms (
  id text primary key,
  map_id text not null references public.maps(id),
  n int not null,
  created_at timestamptz not null default now(),
  unique (map_id, n)
);

-- いま座っている人。1人1席、1席1人。90秒以上更新がない席は空席とみなす
create table if not exists public.seat_claims (
  room_id text not null references public.rooms(id) on delete cascade,
  seat int not null,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  solo boolean not null default false,
  phase text not null default 'idle' check (phase in ('idle','focus','break')),
  name text not null default '' check (char_length(name) <= 12),
  color text not null default '#3f7cac' check (color ~ '^#[0-9a-fA-F]{6}$'),
  subject text not null default '' check (char_length(subject) <= 16),
  since timestamptz,
  updated_at timestamptz not null default now(),
  primary key (room_id, seat)
);
create index if not exists seat_claims_room on public.seat_claims (room_id);

-- 勉強の記録（自分の分だけ読める・書ける）
create table if not exists public.sessions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  minutes int not null check (minutes between 1 and 600),
  subject text not null default '' check (char_length(subject) <= 16),
  category text not null default 'other',
  memo text not null default '' check (char_length(memo) <= 40),
  mode text,
  pauses int not null default 0,
  paused_minutes int not null default 0,
  leaves int not null default 0,
  seat int,
  exam boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.maps enable row level security;
alter table public.seat_layout enable row level security;
alter table public.rooms enable row level security;
alter table public.seat_claims enable row level security;
alter table public.sessions enable row level security;

drop policy if exists "read maps" on public.maps;
create policy "read maps" on public.maps for select to authenticated using (true);
drop policy if exists "read layout" on public.seat_layout;
create policy "read layout" on public.seat_layout for select to authenticated using (true);
drop policy if exists "read rooms" on public.rooms;
create policy "read rooms" on public.rooms for select to authenticated using (true);
-- 席は誰でも見られる。書き込みは下の関数だけ（直接は書けない）
drop policy if exists "read claims" on public.seat_claims;
create policy "read claims" on public.seat_claims for select to authenticated using (true);
drop policy if exists "own sessions read" on public.sessions;
create policy "own sessions read" on public.sessions for select to authenticated using (user_id = auth.uid());
drop policy if exists "own sessions insert" on public.sessions;
create policy "own sessions insert" on public.sessions for insert to authenticated with check (user_id = auth.uid());

-- 古い（90秒更新なし）席を片付ける
create or replace function public._sweep(p_room text) returns void
language sql security definer set search_path = public as $$
  delete from seat_claims where room_id = p_room and updated_at < now() - interval '90 seconds';
$$;

-- 空きのある部屋を返す（なければ作る）
create or replace function public.join_room(p_map text) returns text
language plpgsql security definer set search_path = public as $$
declare r record; cap int; nxt int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select capacity into cap from maps where id = p_map;
  if cap is null then raise exception 'unknown map'; end if;
  for r in select id from rooms where map_id = p_map order by n loop
    perform _sweep(r.id);
    if (select count(*) from seat_claims where room_id = r.id) < cap * 0.9 then return r.id; end if;
  end loop;
  perform pg_advisory_xact_lock(hashtext('rooms:' || p_map));
  select coalesce(max(n), 0) + 1 into nxt from rooms where map_id = p_map;
  insert into rooms (id, map_id, n) values (p_map || '-' || nxt, p_map, nxt) on conflict do nothing;
  return p_map || '-' || nxt;
end $$;

-- 席を取る。重なり・ひとり札の両隣はサーバーが拒否する
create or replace function public.claim_seat(p_room text, p_seat int, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare m text; nb int[]; uid uuid := auth.uid();
begin
  if uid is null then return 'not_signed_in'; end if;
  select map_id into m from rooms where id = p_room;
  if m is null then return 'no_room'; end if;
  select neighbors into nb from seat_layout where map_id = m and seat = p_seat;
  if nb is null then return 'no_seat'; end if;
  perform pg_advisory_xact_lock(hashtext('room:' || p_room));
  perform _sweep(p_room);
  if exists (select 1 from seat_claims where room_id = p_room and seat = p_seat and user_id <> uid) then return 'taken'; end if;
  if exists (select 1 from seat_claims where room_id = p_room and solo and user_id <> uid and p_seat = any (select unnest(neighbors) from seat_layout where map_id = m and seat = seat_claims.seat)) then return 'blocked'; end if;
  if p_solo and exists (select 1 from seat_claims where room_id = p_room and user_id <> uid and seat = any (nb)) then p_solo := false; end if;
  delete from seat_claims where user_id = uid;
  insert into seat_claims (room_id, seat, user_id, solo, name, color)
  values (p_room, p_seat, uid, p_solo, left(coalesce(p_name, ''), 12), coalesce(p_color, '#3f7cac'));
  return case when p_solo then 'ok_solo' else 'ok' end;
end $$;

-- 30秒ごとの更新（状態・科目・ひとり札）。ひとり札は両隣が空いているときだけ立てられる
create or replace function public.heartbeat(p_phase text, p_subject text, p_since timestamptz, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare c record; m text; nb int[]; uid uuid := auth.uid();
begin
  select * into c from seat_claims where user_id = uid;
  if not found then return 'no_seat'; end if;
  if p_solo and not c.solo then
    select map_id into m from rooms where id = c.room_id;
    select neighbors into nb from seat_layout where map_id = m and seat = c.seat;
    if exists (select 1 from seat_claims where room_id = c.room_id and user_id <> uid and seat = any (nb) and updated_at > now() - interval '90 seconds') then p_solo := false; end if;
  end if;
  update seat_claims set phase = coalesce(p_phase, phase), subject = left(coalesce(p_subject, ''), 16), since = p_since,
    solo = p_solo, name = left(coalesce(p_name, name), 12), color = coalesce(p_color, color), updated_at = now()
  where user_id = uid;
  return case when p_solo then 'ok_solo' else 'ok' end;
end $$;

create or replace function public.leave_seat() returns void
language sql security definer set search_path = public as $$
  delete from seat_claims where user_id = auth.uid();
$$;

revoke all on function public._sweep(text) from public, anon, authenticated;
grant execute on function public.join_room(text), public.claim_seat(text,int,boolean,text,text), public.heartbeat(text,text,timestamptz,boolean,text,text), public.leave_seat() to authenticated;

-- リアルタイム配信に席の表を入れる
do $$ begin
  alter publication supabase_realtime add table public.seat_claims;
exception when duplicate_object then null; end $$;
alter table public.seat_claims replica identity full;

-- 大図書館（100席）の並び
insert into public.maps (id, capacity) values ('grand', 100) on conflict do nothing;
insert into public.seat_layout (map_id, seat, zone, neighbors) values
('grand',0,'win','{1}'),
('grand',1,'win','{0}'),
('grand',2,'win','{3}'),
('grand',3,'win','{2}'),
('grand',4,'win','{5}'),
('grand',5,'win','{4}'),
('grand',6,'win','{7}'),
('grand',7,'win','{6}'),
('grand',8,'win','{9}'),
('grand',9,'win','{8}'),
('grand',10,'win','{11}'),
('grand',11,'win','{10}'),
('grand',12,'hall','{13}'),
('grand',13,'hall','{12,14}'),
('grand',14,'hall','{13,15}'),
('grand',15,'hall','{14}'),
('grand',16,'hall','{17}'),
('grand',17,'hall','{16,18}'),
('grand',18,'hall','{17,19}'),
('grand',19,'hall','{18}'),
('grand',20,'hall','{21}'),
('grand',21,'hall','{20,22}'),
('grand',22,'hall','{21,23}'),
('grand',23,'hall','{22}'),
('grand',24,'hall','{25}'),
('grand',25,'hall','{24,26}'),
('grand',26,'hall','{25,27}'),
('grand',27,'hall','{26}'),
('grand',28,'hall','{29}'),
('grand',29,'hall','{28,30}'),
('grand',30,'hall','{29,31}'),
('grand',31,'hall','{30}'),
('grand',32,'hall','{33}'),
('grand',33,'hall','{32,34}'),
('grand',34,'hall','{33,35}'),
('grand',35,'hall','{34}'),
('grand',36,'hall','{37}'),
('grand',37,'hall','{36,38}'),
('grand',38,'hall','{37,39}'),
('grand',39,'hall','{38}'),
('grand',40,'hall','{41}'),
('grand',41,'hall','{40,42}'),
('grand',42,'hall','{41,43}'),
('grand',43,'hall','{42}'),
('grand',44,'hall','{45}'),
('grand',45,'hall','{44,46}'),
('grand',46,'hall','{45,47}'),
('grand',47,'hall','{46}'),
('grand',48,'hall','{49}'),
('grand',49,'hall','{48,50}'),
('grand',50,'hall','{49,51}'),
('grand',51,'hall','{50}'),
('grand',52,'hall','{53}'),
('grand',53,'hall','{52,54}'),
('grand',54,'hall','{53,55}'),
('grand',55,'hall','{54}'),
('grand',56,'hall','{57}'),
('grand',57,'hall','{56,58}'),
('grand',58,'hall','{57,59}'),
('grand',59,'hall','{58}'),
('grand',60,'hall','{61}'),
('grand',61,'hall','{60,62}'),
('grand',62,'hall','{61,63}'),
('grand',63,'hall','{62}'),
('grand',64,'hall','{65}'),
('grand',65,'hall','{64,66}'),
('grand',66,'hall','{65,67}'),
('grand',67,'hall','{66}'),
('grand',68,'hall','{69}'),
('grand',69,'hall','{68,70}'),
('grand',70,'hall','{69,71}'),
('grand',71,'hall','{70}'),
('grand',72,'hall','{73}'),
('grand',73,'hall','{72,74}'),
('grand',74,'hall','{73,75}'),
('grand',75,'hall','{74}'),
('grand',76,'hall','{77}'),
('grand',77,'hall','{76,78}'),
('grand',78,'hall','{77,79}'),
('grand',79,'hall','{78}'),
('grand',80,'hall','{81}'),
('grand',81,'hall','{80,82}'),
('grand',82,'hall','{81,83}'),
('grand',83,'hall','{82}'),
('grand',84,'hall','{85}'),
('grand',85,'hall','{84,86}'),
('grand',86,'hall','{85,87}'),
('grand',87,'hall','{86}'),
('grand',88,'hall','{89}'),
('grand',89,'hall','{88,90}'),
('grand',90,'hall','{89,91}'),
('grand',91,'hall','{90}'),
('grand',92,'booth','{}'),
('grand',93,'booth','{}'),
('grand',94,'booth','{}'),
('grand',95,'booth','{}'),
('grand',96,'booth','{}'),
('grand',97,'booth','{}'),
('grand',98,'booth','{}'),
('grand',99,'booth','{}')

on conflict do nothing;
insert into public.rooms (id, map_id, n) values ('grand-1','grand',1) on conflict do nothing;

-- ==================== schema2.sql ====================
-- ともしび 第3段階: 受験生テストの計測・感想・運営ダッシュボード
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema.sql の後）。
-- このファイルは書き換えずに実行する。運営の合言葉は、schema11.sql まで実行したあとで決める（決め方はこのファイルの最後）。

-- 匿名の利用イベント（だれのものかは匿名IDとテスター番号だけ）
create table if not exists public.events (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tester text not null default '' check (char_length(tester) <= 16),
  name text not null check (name in ('open','start','finish','pause','solo_on','exam_start','exam_end','away','feedback_open')),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) < 800),
  created_at timestamptz not null default now()
);
create index if not exists events_user_time on public.events (user_id, created_at);

-- 感想
create table if not exists public.feedback (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tester text not null default '' check (char_length(tester) <= 16),
  name text not null default '' check (char_length(name) <= 12),
  rating int check (rating between 1 and 5),
  recommend int check (recommend between 0 and 10),
  body text not null default '' check (char_length(body) <= 1000),
  trigger text not null default '' check (char_length(trigger) <= 16),
  created_at timestamptz not null default now()
);

alter table public.events enable row level security;
alter table public.feedback enable row level security;
drop policy if exists "insert own events" on public.events;
create policy "insert own events" on public.events for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "insert own feedback" on public.feedback;
create policy "insert own feedback" on public.feedback for insert to authenticated with check (user_id = auth.uid());
-- 読み出しはだれにも許可しない。運営は下の admin_stats だけで見る

-- 運営の合言葉（bcryptで保存。平文は残らない）
create table if not exists public.admin_config (
  id int primary key check (id = 1),
  pass_hash text not null
);
alter table public.admin_config enable row level security;

create or replace function public.admin_stats(p_pass text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare h text; out jsonb;
begin
  select pass_hash into h from admin_config where id = 1;
  if h is null or crypt(coalesce(p_pass, ''), h) <> h then
    perform pg_sleep(1);
    return jsonb_build_object('error', 'bad_pass');
  end if;
  with ev as (
    select user_id, max(tester) filter (where tester <> '') as tester,
           (created_at at time zone 'Asia/Tokyo')::date as d
    from events group by user_id, (created_at at time zone 'Asia/Tokyo')::date
  ), u as (
    select user_id, max(tester) as tester, min(d) as first_day, max(d) as last_day, count(*) as active_days, array_agg(d order by d) as days
    from ev group by user_id
  ), first14 as (
    select u.user_id, count(*) filter (where ev.d between u.first_day and u.first_day + 13) as d14
    from u join ev using (user_id) group by u.user_id
  ), mins as (
    select user_id, sum(minutes) as minutes, count(*) as n,
           sum(minutes) filter (where (started_at at time zone 'Asia/Tokyo')::date = (now() at time zone 'Asia/Tokyo')::date) as today
    from sessions group by user_id
  ), names as (
    select distinct on (user_id) user_id, name from seat_claims order by user_id, updated_at desc
  ), users as (
    select u.user_id, coalesce(u.tester, '') as tester, coalesce(nm.name, '') as name, u.first_day, u.last_day, u.active_days, u.days,
           f.d14, least(14, (now() at time zone 'Asia/Tokyo')::date - u.first_day + 1) as days_since,
           coalesce(m.minutes, 0) as minutes, coalesce(m.n, 0) as sessions, coalesce(m.today, 0) as today
    from u join first14 f using (user_id) left join mins m using (user_id) left join names nm using (user_id)
  ), daily as (
    select d, count(distinct user_id) as users from ev
    where d > (now() at time zone 'Asia/Tokyo')::date - 14 group by d
  ), dmin as (
    select (started_at at time zone 'Asia/Tokyo')::date as d, sum(minutes) as minutes from sessions
    where started_at > now() - interval '15 days' group by 1
  )
  select jsonb_build_object(
    'generated_at', now(),
    'testers', (select count(*) from users where tester <> ''),
    'users', (select count(*) from users),
    'active_today', (select count(*) from users where last_day = (now() at time zone 'Asia/Tokyo')::date),
    'streak14', (select count(*) from users where d14 >= 14),
    'on_track', (select count(*) from users where d14 = days_since and days_since < 14),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('d', d.d, 'users', d.users, 'minutes', coalesce(x.minutes, 0)) order by d.d) from daily d left join dmin x using (d)), '[]'),
    'people', coalesce((select jsonb_agg(to_jsonb(users) - 'user_id' || jsonb_build_object('id', right(user_id::text, 6)) order by tester, first_day) from users), '[]'),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'tester', tester, 'name', name, 'rating', rating, 'recommend', recommend, 'body', body, 'trigger', trigger) order by created_at desc) from (select * from feedback order by created_at desc limit 100) fb), '[]')
  ) into out;
  return out;
end $$;
revoke all on function public.admin_stats(text) from public;
grant execute on function public.admin_stats(text) to anon, authenticated;

-- はじめて実行したときだけ、見本の合言葉を入れる。すでに合言葉があるときは何もしない（実行し直しても上書きしない）。
-- 見本の「ここに合言葉」のままでは運営画面に入れない（schema11.sql が通さない）。本当の合言葉は、schema11.sql まで
-- 実行したあとで、SQL Editor で次の1行を1回実行して決める（'…' の中を自分で決めた15文字以上の合言葉にする。どこにも保存しない）:
--   select public._set_admin_pass('ここに合言葉');
insert into public.admin_config (id, pass_hash) values (1, extensions.crypt('ここに合言葉', extensions.gen_salt('bf')))
on conflict (id) do nothing;

-- ==================== schema3.sql ====================
-- Focuscity 第4段階②: 2つ目の部屋「放課後の教室」（30席）と、席のプロフィール
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（何回実行しても大丈夫）。
-- 席は2つずつ並んだ机。ひとり札を出すと、となりの1席だけが空いたままになる。

insert into public.maps (id, capacity) values ('class', 30)
on conflict (id) do update set capacity = excluded.capacity;

insert into public.seat_layout (map_id, seat, zone, neighbors) values
  ('class', 0, 'cwin', '{1}'),
  ('class', 1, 'cwin', '{0}'),
  ('class', 2, 'cwin', '{3}'),
  ('class', 3, 'cwin', '{2}'),
  ('class', 4, 'cwin', '{5}'),
  ('class', 5, 'cwin', '{4}'),
  ('class', 6, 'cwin', '{7}'),
  ('class', 7, 'cwin', '{6}'),
  ('class', 8, 'cwin', '{9}'),
  ('class', 9, 'cwin', '{8}'),
  ('class', 10, 'cmid', '{11}'),
  ('class', 11, 'cmid', '{10}'),
  ('class', 12, 'cmid', '{13}'),
  ('class', 13, 'cmid', '{12}'),
  ('class', 14, 'cmid', '{15}'),
  ('class', 15, 'cmid', '{14}'),
  ('class', 16, 'cmid', '{17}'),
  ('class', 17, 'cmid', '{16}'),
  ('class', 18, 'cmid', '{19}'),
  ('class', 19, 'cmid', '{18}'),
  ('class', 20, 'cdoor', '{21}'),
  ('class', 21, 'cdoor', '{20}'),
  ('class', 22, 'cdoor', '{23}'),
  ('class', 23, 'cdoor', '{22}'),
  ('class', 24, 'cdoor', '{25}'),
  ('class', 25, 'cdoor', '{24}'),
  ('class', 26, 'cdoor', '{27}'),
  ('class', 27, 'cdoor', '{26}'),
  ('class', 28, 'cdoor', '{29}'),
  ('class', 29, 'cdoor', '{28}')
on conflict (map_id, seat) do update set zone = excluded.zone, neighbors = excluded.neighbors;

-- プロフィール（夢・連続日数・合計時間・回数）を、座っている間だけ部屋の人に見せる
alter table public.seat_claims add column if not exists dream text not null default '' check (char_length(dream) <= 30);
alter table public.seat_claims add column if not exists streak int not null default 0 check (streak between 0 and 10000);
alter table public.seat_claims add column if not exists hours numeric(7,1) not null default 0 check (hours between 0 and 100000);
alter table public.seat_claims add column if not exists nsess int not null default 0 check (nsess between 0 and 1000000);

create or replace function public.set_profile(p_dream text, p_streak int, p_hours numeric, p_sessions int)
returns void language sql security definer set search_path = public as $$
  update seat_claims set dream = left(coalesce(p_dream, ''), 30),
    streak = least(greatest(coalesce(p_streak, 0), 0), 10000),
    hours = least(greatest(coalesce(p_hours, 0), 0), 100000),
    nsess = least(greatest(coalesce(p_sessions, 0), 0), 1000000)
  where user_id = auth.uid();
$$;

-- ==================== schema4.sql ====================
-- Focuscity: 街の建物を11個に。9つの新しい部屋（おしゃれなカフェ・ブルームを含む）と、その席の並び
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（何回実行しても大丈夫）。schema3.sql のあとに実行する。

insert into public.maps (id, capacity) values
  ('bloom', 24),
  ('train', 24),
  ('cafe', 24),
  ('light', 16),
  ('obs', 20),
  ('green', 24),
  ('wa', 20),
  ('roof', 24),
  ('night', 40)
on conflict (id) do update set capacity = excluded.capacity;

insert into public.seat_layout (map_id, seat, zone, neighbors) values
  ('bloom', 0, 'blBar', '{1}'),
  ('bloom', 1, 'blBar', '{0,2}'),
  ('bloom', 2, 'blBar', '{1,3}'),
  ('bloom', 3, 'blBar', '{2,4}'),
  ('bloom', 4, 'blBar', '{3,5}'),
  ('bloom', 5, 'blBar', '{4}'),
  ('bloom', 6, 'blLong', '{7}'),
  ('bloom', 7, 'blLong', '{6,8}'),
  ('bloom', 8, 'blLong', '{7,9}'),
  ('bloom', 9, 'blLong', '{8,10}'),
  ('bloom', 10, 'blLong', '{9}'),
  ('bloom', 11, 'blLong', '{12}'),
  ('bloom', 12, 'blLong', '{11,13}'),
  ('bloom', 13, 'blLong', '{12,14}'),
  ('bloom', 14, 'blLong', '{13,15}'),
  ('bloom', 15, 'blLong', '{14}'),
  ('bloom', 16, 'blSofa', '{17}'),
  ('bloom', 17, 'blSofa', '{16}'),
  ('bloom', 18, 'blSofa', '{19}'),
  ('bloom', 19, 'blSofa', '{18}'),
  ('bloom', 20, 'blSofa', '{21}'),
  ('bloom', 21, 'blSofa', '{20}'),
  ('bloom', 22, 'blSofa', '{23}'),
  ('bloom', 23, 'blSofa', '{22}'),
  ('train', 0, 'trWin', '{1}'),
  ('train', 1, 'trAisle', '{0}'),
  ('train', 2, 'trWin', '{3}'),
  ('train', 3, 'trAisle', '{2}'),
  ('train', 4, 'trWin', '{5}'),
  ('train', 5, 'trAisle', '{4}'),
  ('train', 6, 'trWin', '{7}'),
  ('train', 7, 'trAisle', '{6}'),
  ('train', 8, 'trWin', '{9}'),
  ('train', 9, 'trAisle', '{8}'),
  ('train', 10, 'trWin', '{11}'),
  ('train', 11, 'trAisle', '{10}'),
  ('train', 12, 'trWin', '{13}'),
  ('train', 13, 'trAisle', '{12}'),
  ('train', 14, 'trWin', '{15}'),
  ('train', 15, 'trAisle', '{14}'),
  ('train', 16, 'trWin', '{17}'),
  ('train', 17, 'trAisle', '{16}'),
  ('train', 18, 'trWin', '{19}'),
  ('train', 19, 'trAisle', '{18}'),
  ('train', 20, 'trWin', '{21}'),
  ('train', 21, 'trAisle', '{20}'),
  ('train', 22, 'trWin', '{23}'),
  ('train', 23, 'trAisle', '{22}'),
  ('cafe', 0, 'cfWin', '{1}'),
  ('cafe', 1, 'cfWin', '{0,2}'),
  ('cafe', 2, 'cfWin', '{1,3}'),
  ('cafe', 3, 'cfWin', '{2,4}'),
  ('cafe', 4, 'cfWin', '{3,5}'),
  ('cafe', 5, 'cfWin', '{4,6}'),
  ('cafe', 6, 'cfWin', '{5,7}'),
  ('cafe', 7, 'cfWin', '{6}'),
  ('cafe', 8, 'cfTable', '{9}'),
  ('cafe', 9, 'cfTable', '{8}'),
  ('cafe', 10, 'cfTable', '{11}'),
  ('cafe', 11, 'cfTable', '{10}'),
  ('cafe', 12, 'cfTable', '{13}'),
  ('cafe', 13, 'cfTable', '{12}'),
  ('cafe', 14, 'cfTable', '{15}'),
  ('cafe', 15, 'cfTable', '{14}'),
  ('cafe', 16, 'cfTable', '{17}'),
  ('cafe', 17, 'cfTable', '{16}'),
  ('cafe', 18, 'cfTable', '{19}'),
  ('cafe', 19, 'cfTable', '{18}'),
  ('cafe', 20, 'cfTable', '{21}'),
  ('cafe', 21, 'cfTable', '{20}'),
  ('cafe', 22, 'cfTable', '{23}'),
  ('cafe', 23, 'cfTable', '{22}'),
  ('light', 0, 'ltSea', '{1}'),
  ('light', 1, 'ltSea', '{0,2}'),
  ('light', 2, 'ltSea', '{1,3}'),
  ('light', 3, 'ltSea', '{2,4}'),
  ('light', 4, 'ltSea', '{3,5}'),
  ('light', 5, 'ltSea', '{4,6}'),
  ('light', 6, 'ltSea', '{5,7}'),
  ('light', 7, 'ltSea', '{6,8}'),
  ('light', 8, 'ltCity', '{7,9}'),
  ('light', 9, 'ltCity', '{8,10}'),
  ('light', 10, 'ltCity', '{9,11}'),
  ('light', 11, 'ltCity', '{10,12}'),
  ('light', 12, 'ltCity', '{11,13}'),
  ('light', 13, 'ltCity', '{12,14}'),
  ('light', 14, 'ltCity', '{13,15}'),
  ('light', 15, 'ltCity', '{14}'),
  ('obs', 0, 'obIn', '{1}'),
  ('obs', 1, 'obIn', '{0,2}'),
  ('obs', 2, 'obIn', '{1,3}'),
  ('obs', 3, 'obIn', '{2,4}'),
  ('obs', 4, 'obIn', '{3,5}'),
  ('obs', 5, 'obIn', '{4,6}'),
  ('obs', 6, 'obIn', '{5,7}'),
  ('obs', 7, 'obIn', '{6}'),
  ('obs', 8, 'obOut', '{9}'),
  ('obs', 9, 'obOut', '{8,10}'),
  ('obs', 10, 'obOut', '{9,11}'),
  ('obs', 11, 'obOut', '{10,12}'),
  ('obs', 12, 'obOut', '{11,13}'),
  ('obs', 13, 'obOut', '{12,14}'),
  ('obs', 14, 'obOut', '{13,15}'),
  ('obs', 15, 'obOut', '{14,16}'),
  ('obs', 16, 'obOut', '{15,17}'),
  ('obs', 17, 'obOut', '{16,18}'),
  ('obs', 18, 'obOut', '{17,19}'),
  ('obs', 19, 'obOut', '{18}'),
  ('green', 0, 'ghA', '{1}'),
  ('green', 1, 'ghA', '{0,2}'),
  ('green', 2, 'ghA', '{1,3}'),
  ('green', 3, 'ghA', '{2}'),
  ('green', 4, 'ghA', '{5}'),
  ('green', 5, 'ghA', '{4,6}'),
  ('green', 6, 'ghA', '{5,7}'),
  ('green', 7, 'ghA', '{6}'),
  ('green', 8, 'ghB', '{9}'),
  ('green', 9, 'ghB', '{8,10}'),
  ('green', 10, 'ghB', '{9,11}'),
  ('green', 11, 'ghB', '{10}'),
  ('green', 12, 'ghB', '{13}'),
  ('green', 13, 'ghB', '{12,14}'),
  ('green', 14, 'ghB', '{13,15}'),
  ('green', 15, 'ghB', '{14}'),
  ('green', 16, 'ghC', '{17}'),
  ('green', 17, 'ghC', '{16,18}'),
  ('green', 18, 'ghC', '{17,19}'),
  ('green', 19, 'ghC', '{18}'),
  ('green', 20, 'ghC', '{21}'),
  ('green', 21, 'ghC', '{20,22}'),
  ('green', 22, 'ghC', '{21,23}'),
  ('green', 23, 'ghC', '{22}'),
  ('wa', 0, 'waFront', '{1}'),
  ('wa', 1, 'waFront', '{0,2}'),
  ('wa', 2, 'waFront', '{1,3}'),
  ('wa', 3, 'waFront', '{2,4}'),
  ('wa', 4, 'waFront', '{3}'),
  ('wa', 5, 'waFront', '{6}'),
  ('wa', 6, 'waFront', '{5,7}'),
  ('wa', 7, 'waFront', '{6,8}'),
  ('wa', 8, 'waFront', '{7,9}'),
  ('wa', 9, 'waFront', '{8}'),
  ('wa', 10, 'waBack', '{11}'),
  ('wa', 11, 'waBack', '{10,12}'),
  ('wa', 12, 'waBack', '{11,13}'),
  ('wa', 13, 'waBack', '{12,14}'),
  ('wa', 14, 'waBack', '{13}'),
  ('wa', 15, 'waBack', '{16}'),
  ('wa', 16, 'waBack', '{15,17}'),
  ('wa', 17, 'waBack', '{16,18}'),
  ('wa', 18, 'waBack', '{17,19}'),
  ('wa', 19, 'waBack', '{18}'),
  ('roof', 0, 'rfView', '{1}'),
  ('roof', 1, 'rfView', '{0,2}'),
  ('roof', 2, 'rfView', '{1,3}'),
  ('roof', 3, 'rfView', '{2,4}'),
  ('roof', 4, 'rfView', '{3,5}'),
  ('roof', 5, 'rfView', '{4,6}'),
  ('roof', 6, 'rfView', '{5,7}'),
  ('roof', 7, 'rfView', '{6,8}'),
  ('roof', 8, 'rfView', '{7,9}'),
  ('roof', 9, 'rfView', '{8,10}'),
  ('roof', 10, 'rfView', '{9,11}'),
  ('roof', 11, 'rfView', '{10}'),
  ('roof', 12, 'rfTable', '{13}'),
  ('roof', 13, 'rfTable', '{12}'),
  ('roof', 14, 'rfTable', '{15}'),
  ('roof', 15, 'rfTable', '{14}'),
  ('roof', 16, 'rfTable', '{17}'),
  ('roof', 17, 'rfTable', '{16}'),
  ('roof', 18, 'rfTable', '{19}'),
  ('roof', 19, 'rfTable', '{18}'),
  ('roof', 20, 'rfTable', '{21}'),
  ('roof', 21, 'rfTable', '{20}'),
  ('roof', 22, 'rfTable', '{23}'),
  ('roof', 23, 'rfTable', '{22}'),
  ('night', 0, 'nsFront', '{1}'),
  ('night', 1, 'nsFront', '{0,2}'),
  ('night', 2, 'nsFront', '{1,3}'),
  ('night', 3, 'nsFront', '{2,4}'),
  ('night', 4, 'nsFront', '{3,5}'),
  ('night', 5, 'nsFront', '{4,6}'),
  ('night', 6, 'nsFront', '{5,7}'),
  ('night', 7, 'nsFront', '{6}'),
  ('night', 8, 'nsFront', '{9}'),
  ('night', 9, 'nsFront', '{8,10}'),
  ('night', 10, 'nsFront', '{9,11}'),
  ('night', 11, 'nsFront', '{10,12}'),
  ('night', 12, 'nsFront', '{11,13}'),
  ('night', 13, 'nsFront', '{12,14}'),
  ('night', 14, 'nsFront', '{13,15}'),
  ('night', 15, 'nsFront', '{14}'),
  ('night', 16, 'nsBack', '{17}'),
  ('night', 17, 'nsBack', '{16,18}'),
  ('night', 18, 'nsBack', '{17,19}'),
  ('night', 19, 'nsBack', '{18,20}'),
  ('night', 20, 'nsBack', '{19,21}'),
  ('night', 21, 'nsBack', '{20,22}'),
  ('night', 22, 'nsBack', '{21,23}'),
  ('night', 23, 'nsBack', '{22}'),
  ('night', 24, 'nsBack', '{25}'),
  ('night', 25, 'nsBack', '{24,26}'),
  ('night', 26, 'nsBack', '{25,27}'),
  ('night', 27, 'nsBack', '{26,28}'),
  ('night', 28, 'nsBack', '{27,29}'),
  ('night', 29, 'nsBack', '{28,30}'),
  ('night', 30, 'nsBack', '{29,31}'),
  ('night', 31, 'nsBack', '{30}'),
  ('night', 32, 'nsBack', '{33}'),
  ('night', 33, 'nsBack', '{32,34}'),
  ('night', 34, 'nsBack', '{33,35}'),
  ('night', 35, 'nsBack', '{34,36}'),
  ('night', 36, 'nsBack', '{35,37}'),
  ('night', 37, 'nsBack', '{36,38}'),
  ('night', 38, 'nsBack', '{37,39}'),
  ('night', 39, 'nsBack', '{38}')
on conflict (map_id, seat) do update set zone = excluded.zone, neighbors = excluded.neighbors;

-- ==================== schema5.sql ====================
-- Focusfamily 第5段階: @ID・友だち・ブロック・招待・国旗
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema.sql〜schema4.sql のあと）。
-- 何度実行しても壊れないように書いてある。

-- 1人に1つの @ID（英小文字・数字・_ の3〜15文字）と、町での表示名・服の色・国
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,15}$'),
  name text not null default '' check (char_length(name) <= 12),
  color text not null default '#3f7cac' check (color ~ '^#[0-9a-fA-F]{6}$'),
  country text not null default '' check (country ~ '^([A-Z]{2})?$'),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 友だち（a < b の1行で1組）。pending は requested_by が申請中
create table if not exists public.friendships (
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','accepted')),
  requested_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);

-- ブロック（ブロックした人からもされた人からも、申請・検索ができなくなる）
create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

-- 席の表に国（国旗用）
alter table public.seat_claims add column if not exists country text not null default '' check (country ~ '^([A-Z]{2})?$');

-- 表は直接読めない・書けない。下の関数だけを通す
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;

create or replace function public._blocked(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (blocker = x and blocked = y) or (blocker = y and blocked = x));
$$;

-- 自分の @ID を返す（なければ ff + ランダム6文字で作る）。名前・色・国もここで更新する
create or replace function public.my_profile(p_name text, p_color text, p_country text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text; tries int := 0; inv int;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where user_id = uid) then
    loop
      h := 'ff' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
      begin
        insert into profiles (user_id, handle) values (uid, h);
        exit;
      exception when unique_violation then
        tries := tries + 1; if tries > 20 then raise; end if;
      end;
    end loop;
  end if;
  update profiles set
    name = left(coalesce(p_name, name), 12),
    color = case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else color end,
    country = case when p_country ~ '^([A-Z]{2})?$' then p_country else country end
  where user_id = uid;
  update seat_claims set country = (select country from profiles where user_id = uid) where user_id = uid;
  select count(*) into inv from profiles where invited_by = uid;
  return (select jsonb_build_object('handle', handle, 'invited', inv) from profiles where user_id = uid);
end $$;

-- @ID を変える。'ok' / 'invalid' / 'taken'
create or replace function public.set_handle(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text := lower(trim(coalesce(p_handle, '')));
begin
  if uid is null then return 'not_signed_in'; end if;
  h := regexp_replace(h, '^@', '');
  if h !~ '^[a-z0-9_]{3,15}$' then return 'invalid'; end if;
  if exists (select 1 from profiles where handle = h and user_id <> uid) then return 'taken'; end if;
  update profiles set handle = h where user_id = uid;
  return 'ok';
end $$;

-- @ID でちょうど一致する人を探す（ブロック関係は見つからない）
create or replace function public.find_user(p_handle text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('handle', p.handle, 'name', p.name, 'color', p.color, 'country', p.country)
  from profiles p
  where p.handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')
    and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid());
$$;

-- 席に座っている人の @ID（キャラをタップして申請するため）
create or replace function public.handle_of(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select p.handle from profiles p
  where p.user_id = p_user and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid())
    and exists (select 1 from seat_claims c where c.user_id = p_user);
$$;

-- 友だち申請。'sent' / 'accepted'（相手からも申請が来ていた）/ 'already' / 'not_found' / 'self' / 'limit'
create or replace function public.request_friend(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; x uuid; y uuid; f record;
begin
  if uid is null then return 'not_signed_in'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null or _blocked(o, uid) then return 'not_found'; end if;
  if o = uid then return 'self'; end if;
  if (select count(*) from friendships where (a = uid or b = uid)) >= 200 then return 'limit'; end if;
  x := least(uid, o); y := greatest(uid, o);
  select * into f from friendships where a = x and b = y;
  if found then
    if f.status = 'accepted' then return 'already'; end if;
    if f.requested_by = uid then return 'already'; end if;
    update friendships set status = 'accepted' where a = x and b = y;
    return 'accepted';
  end if;
  insert into friendships (a, b, status, requested_by) values (x, y, 'pending', uid);
  return 'sent';
end $$;

-- 届いた申請に答える（false なら断る）。'ok' / 'none'
create or replace function public.respond_friend(p_handle text, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null then return 'none'; end if;
  if p_accept then
    update friendships set status = 'accepted' where a = least(uid, o) and b = greatest(uid, o) and status = 'pending' and requested_by = o;
  else
    delete from friendships where a = least(uid, o) and b = greatest(uid, o) and status = 'pending' and requested_by = o;
  end if;
  return case when found then 'ok' else 'none' end;
end $$;

-- 友だちをやめる（申請の取り消しも）
create or replace function public.remove_friend(p_handle text)
returns void language sql security definer set search_path = public as $$
  delete from friendships f using profiles p
  where p.handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')
    and f.a = least(auth.uid(), p.user_id) and f.b = greatest(auth.uid(), p.user_id);
$$;

-- ブロック（友だち・申請も消える）
create or replace function public.block_user(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null or o = uid then return 'none'; end if;
  delete from friendships where a = least(uid, o) and b = greatest(uid, o);
  insert into blocks (blocker, blocked) values (uid, o) on conflict do nothing;
  return 'ok';
end $$;

-- 友だち一覧と、いまどこにいるか（90秒以内に更新のある席だけ）
create or replace function public.list_friends()
returns table (user_id uuid, handle text, name text, color text, country text, state text, room_id text, map_id text, phase text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select o.user_id, o.handle, o.name, o.color, o.country,
    case when f.status = 'accepted' then 'friend' when f.requested_by = auth.uid() then 'sent' else 'received' end,
    case when f.status = 'accepted' then c.room_id end,
    case when f.status = 'accepted' then r.map_id end,
    case when f.status = 'accepted' then c.phase end,
    case when f.status = 'accepted' then c.since end
  from friendships f
  join profiles o on o.user_id = case when f.a = auth.uid() then f.b else f.a end
  left join seat_claims c on c.user_id = o.user_id and c.updated_at > now() - interval '90 seconds'
  left join rooms r on r.id = c.room_id
  where (f.a = auth.uid() or f.b = auth.uid())
  order by (f.status = 'pending' and f.requested_by <> auth.uid()) desc, (c.user_id is not null) desc, o.name;
$$;

-- 招待リンクから来た人が1回だけ呼ぶ。'ok' / 'already' / 'not_found' / 'self'
create or replace function public.claim_invite(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null then return 'not_found'; end if;
  if o = uid then return 'self'; end if;
  update profiles set invited_by = o where user_id = uid and invited_by is null;
  if not found then return 'already'; end if;
  return 'ok';
end $$;

-- 席を取り直しても国が消えないように、席に入るとき profiles から国を写す
create or replace function public._seat_country() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.country := coalesce((select country from profiles where user_id = new.user_id), '');
  return new;
end $$;
drop trigger if exists seat_country on public.seat_claims;
create trigger seat_country before insert on public.seat_claims for each row execute function public._seat_country();

revoke all on function public._blocked(uuid, uuid) from public, anon, authenticated;
revoke all on function public._seat_country() from public, anon, authenticated;
revoke all on function public.my_profile(text,text,text), public.set_handle(text), public.find_user(text), public.handle_of(uuid),
  public.request_friend(text), public.respond_friend(text,boolean), public.remove_friend(text), public.block_user(text),
  public.list_friends(), public.claim_invite(text) from public, anon;
grant execute on function public.my_profile(text,text,text), public.set_handle(text), public.find_user(text), public.handle_of(uuid),
  public.request_friend(text), public.respond_friend(text,boolean), public.remove_friend(text), public.block_user(text),
  public.list_friends(), public.claim_invite(text) to authenticated;

-- ==================== schema6.sql ====================
-- Focusfamily 第6段階: プロフィール（聴いている曲）と「灯りを贈る」
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema5.sql のあと）。

-- 席に「いま聴いている曲」（局の名前だけ）
alter table public.seat_claims add column if not exists music text not null default '' check (music in ('', 'lofi', 'piano', 'chip', 'rain', 'off'));

create or replace function public.set_music(p_station text)
returns void language sql security definer set search_path = public as $$
  update seat_claims set music = case when p_station in ('lofi','piano','chip','rain','off') then p_station else '' end
  where user_id = auth.uid();
$$;

-- 贈り物（同じ相手には1日1回まで。ブロック関係では贈れない）
create table if not exists public.gifts (
  id bigint generated always as identity primary key,
  sender uuid not null references auth.users(id) on delete cascade,
  receiver uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'light' check (kind in ('light')),
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  check (sender <> receiver)
);
create index if not exists gifts_receiver on public.gifts (receiver) where not seen;
alter table public.gifts enable row level security;

-- 'ok' / 'limit'（今日はもう贈った）/ 'no'（相手が座っていない・ブロック）
create or replace function public.send_gift(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_user is null or p_user = uid then return 'no'; end if;
  if _blocked(uid, p_user) then return 'no'; end if;
  if not exists (select 1 from seat_claims where user_id = p_user) then return 'no'; end if;
  if exists (select 1 from gifts where sender = uid and receiver = p_user and created_at > now() - interval '20 hours') then return 'limit'; end if;
  if (select count(*) from gifts where sender = uid and created_at > now() - interval '1 day') >= 30 then return 'limit'; end if;
  insert into gifts (sender, receiver) values (uid, p_user);
  return 'ok';
end $$;

-- まだ見ていない贈り物を受け取る（名前つき）。受け取ったものは見た扱いになる
create or replace function public.take_gifts()
returns table (name text, handle text, kind text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with g as (update gifts set seen = true where receiver = auth.uid() and not seen returning gifts.sender, gifts.kind, gifts.created_at)
  select coalesce(p.name, ''), coalesce(p.handle, ''), g.kind, g.created_at from g left join profiles p on p.user_id = g.sender
  where not _blocked(g.sender, auth.uid())
  order by g.created_at;
end $$;

revoke all on function public.set_music(text), public.send_gift(uuid), public.take_gifts() from public, anon;
grant execute on function public.set_music(text), public.send_gift(uuid), public.take_gifts() to authenticated;

-- ==================== schema7.sql ====================
-- Focusfamily 第7段階: 部屋番号を選んで入る（複数サーバー）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema6.sql のあと）。

-- 指定した番号の部屋に入る。満席なら 'full'、番号が大きすぎる（いまある最大+1 より大きい）なら 'too_far'
create or replace function public.join_room_n(p_map text, p_n int)
returns text language plpgsql security definer set search_path = public as $$
declare cap int; mx int; rid text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select capacity into cap from maps where id = p_map;
  if cap is null then raise exception 'unknown map'; end if;
  if p_n is null or p_n < 1 or p_n > 20 then return 'too_far'; end if;
  perform pg_advisory_xact_lock(hashtext('rooms:' || p_map));
  select coalesce(max(n), 0) into mx from rooms where map_id = p_map;
  if p_n > mx + 1 then return 'too_far'; end if;
  rid := p_map || '-' || p_n;
  insert into rooms (id, map_id, n) values (rid, p_map, p_n) on conflict do nothing;
  perform _sweep(rid);
  if (select count(*) from seat_claims where room_id = rid and user_id <> auth.uid()) >= cap then return 'full'; end if;
  return rid;
end $$;

revoke all on function public.join_room_n(text, int) from public, anon;
grant execute on function public.join_room_n(text, int) to authenticated;

-- ==================== schema8.sql ====================
-- Focusfamily 第8段階: 部屋のチャット（通報・自動非表示・NGワード）、友だちランキング、勉強の約束
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema7.sql のあと）。何度実行しても壊れない。

-- ---------- 部屋のチャット ----------
-- 文字は60字まで。スタンプは決まった番号だけ。3時間より古いものは読まない。通報3件で自動で非表示。
create table if not exists public.room_messages (
  id bigint generated always as identity primary key,
  room_id text not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'stamp')),
  body text not null check (char_length(body) between 1 and 60),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists room_messages_room on public.room_messages (room_id, id);
alter table public.room_messages enable row level security;

create table if not exists public.message_reports (
  message_id bigint not null references public.room_messages(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 20),
  created_at timestamptz not null default now(),
  primary key (message_id, reporter)
);
alter table public.message_reports enable row level security;

-- 送ってはいけない文字（連絡先・URL・SNSのID・よくある悪口）。見つかったら送らない
create or replace function public._chat_ng(p text) returns boolean
language sql immutable set search_path = public as $$
  select p ~* '(https?://|www\.|\.com|\.jp|\.net|line\s*id|ライン|ＬＩＮＥ|インスタ|instagram|twitter|tiktok|discord|ディスコ|メアド|@[a-z0-9_]{3,}|[0-9０-９]{3}[-ー－ ]?[0-9０-９]{4}|住所|電話|会おう|会いたい|死ね|ころす|殺す|きもい|キモい|うざい|ブス)';
$$;

-- 'ok' / 'not_seated'（その部屋に座っていない）/ 'too_fast'（3秒に1回まで）/ 'limit'（10分に20回まで）/ 'ng' / 'invalid'
create or replace function public.send_room_message(p_room text, p_kind text, p_body text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b text := btrim(coalesce(p_body, ''));
begin
  if uid is null then return 'invalid'; end if;
  if p_kind not in ('text', 'stamp') or char_length(b) not between 1 and 60 then return 'invalid'; end if;
  if p_kind = 'stamp' and b !~ '^s[0-9]{1,2}$' then return 'invalid'; end if;
  if not exists (select 1 from seat_claims where user_id = uid and room_id = p_room) then return 'not_seated'; end if;
  if exists (select 1 from room_messages where user_id = uid and created_at > now() - interval '3 seconds') then return 'too_fast'; end if;
  if (select count(*) from room_messages where user_id = uid and created_at > now() - interval '10 minutes') >= 20 then return 'limit'; end if;
  if p_kind = 'text' and _chat_ng(b) then return 'ng'; end if;
  insert into room_messages (room_id, user_id, kind, body) values (p_room, uid, p_kind, b);
  return 'ok';
end $$;

-- 部屋の新しいメッセージ（p_after より新しいもの、最大50件）。ブロック関係の人と非表示のものは出さない
create or replace function public.room_messages_since(p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.user_id, coalesce(p.name, ''), coalesce(p.handle, ''), m.kind, m.body, m.user_id = auth.uid(), m.created_at
  from room_messages m left join profiles p on p.user_id = m.user_id
  where auth.uid() is not null and m.room_id = p_room and m.id > coalesce(p_after, 0) and not m.hidden
    and m.created_at > now() - interval '3 hours' and not _blocked(m.user_id, auth.uid())
  order by m.id desc limit 50;
$$;

-- 通報: 'ok' / 'already' / 'no'。3人が通報したら非表示にする
create or replace function public.report_message(p_id bigint, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null or not exists (select 1 from room_messages where id = p_id and user_id <> uid) then return 'no'; end if;
  insert into message_reports (message_id, reporter, reason) values (p_id, uid, left(coalesce(p_reason, ''), 20)) on conflict do nothing;
  if not found then return 'already'; end if;
  select count(*) into n from message_reports where message_id = p_id;
  if n >= 3 then update room_messages set hidden = true where id = p_id; end if;
  return 'ok';
end $$;

-- ---------- 友だちランキング（今月の勉強時間。自分と、承認済みの友だちだけ） ----------
create or replace function public.friends_month()
returns table (name text, handle text, minutes int, me boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select auth.uid() as u
    union select case when a = auth.uid() then b else a end from friendships where status = 'accepted' and (a = auth.uid() or b = auth.uid())
  )
  select coalesce(p.name, ''), coalesce(p.handle, ''), coalesce(sum(s.minutes), 0)::int, f.u = auth.uid()
  from f left join profiles p on p.user_id = f.u
  left join sessions s on s.user_id = f.u and s.started_at >= date_trunc('month', now())
  where auth.uid() is not null and not _blocked(f.u, auth.uid())
  group by f.u, p.name, p.handle order by 3 desc, 2 limit 50;
$$;

-- ---------- 勉強の約束（友だちだけが見られて参加できる） ----------
create table if not exists public.study_plans (
  id bigint generated always as identity primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 20),
  map_id text not null default 'grand',
  starts_at timestamptz not null,
  minutes int not null check (minutes between 10 and 240),
  created_at timestamptz not null default now()
);
create table if not exists public.plan_members (
  plan_id bigint not null references public.study_plans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (plan_id, user_id)
);
alter table public.study_plans enable row level security;
alter table public.plan_members enable row level security;

create or replace function public._friends(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted' and a = least(x, y) and b = greatest(x, y));
$$;

-- 約束を作る（自分は自動で参加）。'ok' / 'invalid' / 'limit'（予定は5件まで）
create or replace function public.create_plan(p_title text, p_map text, p_starts timestamptz, p_minutes int)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pid bigint; t text := btrim(coalesce(p_title, ''));
begin
  if uid is null or char_length(t) not between 1 and 20 or p_minutes not between 10 and 240
     or p_starts < now() - interval '10 minutes' or p_starts > now() + interval '30 days' then return 'invalid'; end if;
  if _chat_ng(t) then return 'invalid'; end if;
  if (select count(*) from study_plans where owner = uid and starts_at > now()) >= 5 then return 'limit'; end if;
  insert into study_plans (owner, title, map_id, starts_at, minutes) values (uid, t, coalesce(nullif(p_map, ''), 'grand'), p_starts, p_minutes) returning id into pid;
  insert into plan_members values (pid, uid);
  return 'ok';
end $$;

-- 自分と友だちのこれからの約束
create or replace function public.list_plans()
returns table (id bigint, title text, map_id text, starts_at timestamptz, minutes int, owner_name text, owner_handle text, mine boolean, joined boolean, members int)
language sql stable security definer set search_path = public as $$
  select sp.id, sp.title, sp.map_id, sp.starts_at, sp.minutes, coalesce(p.name, ''), coalesce(p.handle, ''), sp.owner = auth.uid(),
    exists (select 1 from plan_members pm where pm.plan_id = sp.id and pm.user_id = auth.uid()),
    (select count(*)::int from plan_members pm where pm.plan_id = sp.id)
  from study_plans sp left join profiles p on p.user_id = sp.owner
  where auth.uid() is not null and sp.starts_at + make_interval(mins => sp.minutes) > now()
    and (sp.owner = auth.uid() or _friends(sp.owner, auth.uid())) and not _blocked(sp.owner, auth.uid())
  order by sp.starts_at limit 30;
$$;

-- 参加・やめる（友だちの約束だけ）。'ok' / 'no'
create or replace function public.join_plan(p_id bigint, p_join boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  select owner into o from study_plans where id = p_id;
  if uid is null or o is null or (o <> uid and not _friends(o, uid)) then return 'no'; end if;
  if p_join then insert into plan_members values (p_id, uid) on conflict do nothing;
  elsif o = uid then delete from study_plans where id = p_id;
  else delete from plan_members where plan_id = p_id and user_id = uid; end if;
  return 'ok';
end $$;

revoke all on function public._chat_ng(text), public._friends(uuid, uuid) from public, anon, authenticated;
revoke all on function public.send_room_message(text, text, text), public.room_messages_since(text, bigint), public.report_message(bigint, text),
  public.friends_month(), public.create_plan(text, text, timestamptz, int), public.list_plans(), public.join_plan(bigint, boolean) from public, anon;
grant execute on function public.send_room_message(text, text, text), public.room_messages_since(text, bigint), public.report_message(bigint, text),
  public.friends_month(), public.create_plan(text, text, timestamptz, int), public.list_plans(), public.join_plan(bigint, boolean) to authenticated;

-- ==================== schema9.sql ====================
-- Focusfamily 第9段階: チャットの安全（サーバー側の13歳確認・NGワードの直し・利用停止・運営の通報画面）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema8.sql のあと）。何度実行しても壊れない。

-- 13歳以上かどうかだけを残す（生まれた年月は保存しない）。一度決めたら本人は変えられない
create table if not exists public.chat_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ok boolean not null,
  banned_until timestamptz,
  created_at timestamptz not null default now()
);
alter table public.chat_members enable row level security;
alter table public.room_messages add column if not exists reviewed boolean not null default false;

-- p_ym は '2010-04' の形。'ok' / 'under' / 'invalid'
create or replace function public.set_chat_age(p_ym text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d date; v boolean;
begin
  if uid is null or coalesce(p_ym, '') !~ '^(19|20)[0-9]{2}-(0[1-9]|1[0-2])$' then return 'invalid'; end if;
  d := (p_ym || '-01')::date;
  if d > current_date then return 'invalid'; end if;
  -- 日はわからないので、誕生月の次の月になってから13歳とみなす
  insert into chat_members (user_id, ok) values (uid, d + interval '13 years 1 month' <= current_date) on conflict (user_id) do nothing;
  select ok into v from chat_members where user_id = uid;
  return case when v then 'ok' else 'under' end;
end $$;

create or replace function public._chat_ok(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_members where user_id = u and ok and (banned_until is null or banned_until < now()));
$$;

-- 全角・半角をそろえ、空白を取ってから調べる。「オンライン」「サブスク」などの普通の言葉は止めない
create or replace function public._chat_ng(p text) returns boolean
language sql immutable set search_path = public as $$
  select regexp_replace(normalize(coalesce(p, ''), NFKC), '\s', '', 'g') ~*
    '(https?:|www\.|[a-z0-9]\.(com|jp|net|org|me|io)([^a-z]|$)|(^|[^a-z])line(id|交換|教|おしえ|やって|追加|して)|(^|[^オ])ライン(id|交換|教|おしえ|やって|追加|しよ)|インスタ|instagram|twitter|tiktok|カカオ|kakao|discord|メアド|メールアドレス|@[a-z0-9_]{3,}|0[0-9]{1,3}[-ー]?[0-9]{2,4}[-ー]?[0-9]{3,4}|住所|電話番号|会おう|会いたい|会わない|死ね|殺す|きもい|キモい|うざい)';
$$;

-- 追加: 'age'（年齢の確認がまだ・13歳未満）/ 'banned'（利用停止中）
create or replace function public.send_room_message(p_room text, p_kind text, p_body text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b text := btrim(coalesce(p_body, '')); c chat_members;
begin
  if uid is null then return 'invalid'; end if;
  if p_kind is null or p_kind not in ('text', 'stamp') or char_length(b) not between 1 and 60 then return 'invalid'; end if;
  if p_kind = 'stamp' and b !~ '^s[1-8]$' then return 'invalid'; end if;
  select * into c from chat_members where user_id = uid;
  if c.user_id is null or not c.ok then return 'age'; end if;
  if c.banned_until > now() then return 'banned'; end if;
  if not exists (select 1 from seat_claims where user_id = uid and room_id = p_room and updated_at > now() - interval '90 seconds') then return 'not_seated'; end if;
  if exists (select 1 from room_messages where user_id = uid and created_at > now() - interval '3 seconds') then return 'too_fast'; end if;
  if (select count(*) from room_messages where user_id = uid and created_at > now() - interval '10 minutes') >= 20 then return 'limit'; end if;
  if p_kind = 'text' and _chat_ng(b) then return 'ng'; end if;
  insert into room_messages (room_id, user_id, kind, body) values (p_room, uid, p_kind, b);
  if random() < .02 then delete from room_messages where created_at < now() - interval '30 days'; end if;   -- 30日で消す
  return 'ok';
end $$;

create or replace function public.room_messages_since(p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.user_id, coalesce(p.name, ''), coalesce(p.handle, ''), m.kind, m.body, m.user_id = auth.uid(), m.created_at
  from room_messages m left join profiles p on p.user_id = m.user_id
  where _chat_ok(auth.uid()) and m.room_id = p_room and m.id > coalesce(p_after, 0) and not m.hidden
    and m.created_at > now() - interval '3 hours' and not _blocked(m.user_id, auth.uid())
  order by m.id desc limit 50;
$$;

-- 通報できるのはチャットを使える人だけ。運営が「問題なし」としたものは自動で消えない
create or replace function public.report_message(p_id bigint, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null or not _chat_ok(uid) or not exists (select 1 from room_messages where id = p_id and user_id <> uid) then return 'no'; end if;
  insert into message_reports (message_id, reporter, reason) values (p_id, uid, left(coalesce(p_reason, ''), 20)) on conflict do nothing;
  if not found then return 'already'; end if;
  select count(*) into n from message_reports where message_id = p_id;
  if n >= 3 then update room_messages set hidden = true where id = p_id and not reviewed; end if;
  return 'ok';
end $$;

-- ---------- 運営（admin.html の合言葉で使う。schema2.sql の admin_config） ----------
create or replace function public._admin_ok(p_pass text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare h text;
begin
  select pass_hash into h from admin_config where id = 1;
  if h is not null and crypt(coalesce(p_pass, ''), h) = h then return true; end if;
  perform pg_sleep(1); return false;
end $$;

create or replace function public.admin_reports(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object('reports', coalesce((select jsonb_agg(x order by x.reviewed, x.n desc, x.id desc) from (
    select m.id, m.body, m.kind, m.hidden, m.reviewed, m.room_id, m.created_at, count(r.*)::int as n, coalesce(p.name, '') as name, coalesce(p.handle, '') as handle,
      (c.banned_until > now()) is true as banned
    from message_reports r join room_messages m on m.id = r.message_id left join profiles p on p.user_id = m.user_id left join chat_members c on c.user_id = m.user_id
    group by m.id, p.name, p.handle, c.banned_until order by m.reviewed, m.id desc limit 100) x), '[]'));
end $$;

-- p_act: 'hide'（消す）/ 'keep'（問題なし・もどす）/ 'ban'（消して7日間チャット停止）/ 'unban'
create or replace function public.admin_moderate(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  select user_id into u from room_messages where id = p_id;
  if u is null or p_act is null or p_act not in ('hide', 'keep', 'ban', 'unban') then return 'no'; end if;
  if p_act in ('ban', 'unban') then update chat_members set banned_until = case when p_act = 'ban' then now() + interval '7 days' end where user_id = u; end if;
  if p_act <> 'unban' then update room_messages set hidden = (p_act <> 'keep'), reviewed = true where id = p_id; end if;
  return 'ok';
end $$;

revoke all on function public._chat_ok(uuid), public._chat_ng(text), public._admin_ok(text) from public, anon, authenticated;
revoke all on function public.set_chat_age(text), public.send_room_message(text, text, text), public.room_messages_since(text, bigint), public.report_message(bigint, text) from public, anon;
grant execute on function public.set_chat_age(text), public.send_room_message(text, text, text), public.room_messages_since(text, bigint), public.report_message(bigint, text) to authenticated;
-- 運営画面はログインなしで開くので anon にも渡す（合言葉がないと何も返さない。admin_stats と同じ）
revoke all on function public.admin_reports(text), public.admin_moderate(text, bigint, text) from public;
grant execute on function public.admin_reports(text), public.admin_moderate(text, bigint, text) to anon, authenticated;

-- ==================== schema10.sql ====================
-- Focusfamily 第10段階: グループ（みんなの集まり）と、グループの勉強の予定
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema9.sql のあと）。何度実行しても壊れない。
-- 安全のきまり:
--   ・グループは「招待コードで入る（非公開）」が基本。公開グループは13歳以上（_chat_ok）だけが作る・探す・入る。
--   ・名前と予定の題名は _chat_ng（連絡先・URL・SNS・悪口）で止める。グループ内のチャットはない。
--   ・メンバーに見えるのは「名前・@ID・いま勉強中か」だけ。ブロックした相手は見えず、同じグループにも入れない。
--   ・公開グループは3人の通報で検索に出なくなる。

create table if not exists public.groups (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 20),
  purpose text not null default 'other' check (purpose in ('exam', 'test', 'license', 'reading', 'other')),
  is_public boolean not null default false,
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  owner uuid not null references auth.users(id) on delete cascade,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id bigint not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user on public.group_members (user_id);
create table if not exists public.group_plans (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.groups(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 20),
  map_id text not null default 'grand',
  starts_at timestamptz not null,
  minutes int not null check (minutes between 10 and 240),
  created_at timestamptz not null default now()
);
create index if not exists group_plans_group on public.group_plans (group_id, starts_at);
create table if not exists public.group_plan_members (
  plan_id bigint not null references public.group_plans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (plan_id, user_id)
);
create table if not exists public.group_reports (
  group_id bigint not null references public.groups(id) on delete cascade,
  reporter uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, reporter)
);
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_plans enable row level security;
alter table public.group_plan_members enable row level security;
alter table public.group_reports enable row level security;

create or replace function public._gmember(g bigint, u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = u);
$$;

-- まちがえやすい 0/O/1/I を使わない6文字
create or replace function public._gcode() returns text
language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6);
$$;

-- 作る: {"ok":true,"id":..,"code":".."} / {"error":"invalid"|"ng"|"limit"|"age"}
-- 作れるのは3つまで、入れるのは10グループまで
create or replace function public.create_group(p_name text, p_purpose text, p_public boolean)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n text := btrim(coalesce(p_name, '')); gid bigint; c text;
begin
  if uid is null or char_length(n) not between 1 and 20 or coalesce(p_purpose, '') not in ('exam', 'test', 'license', 'reading', 'other') then
    return json_build_object('error', 'invalid'); end if;
  if _chat_ng(n) then return json_build_object('error', 'ng'); end if;
  if coalesce(p_public, false) and not _chat_ok(uid) then return json_build_object('error', 'age'); end if;
  if (select count(*) from groups where owner = uid) >= 3 or (select count(*) from group_members where user_id = uid) >= 10 then
    return json_build_object('error', 'limit'); end if;
  loop
    c := _gcode();
    exit when not exists (select 1 from groups where code = c);
  end loop;
  insert into groups (name, purpose, is_public, code, owner) values (n, p_purpose, coalesce(p_public, false), c, uid) returning id into gid;
  insert into group_members (group_id, user_id) values (gid, uid);
  return json_build_object('ok', true, 'id', gid, 'code', c);
end $$;

-- 自分のグループ（次の予定つき）
create or replace function public.my_groups()
returns table (id bigint, name text, purpose text, is_public boolean, code text, members int, mine boolean, studying int, next_title text, next_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.purpose, g.is_public, g.code,
    (select count(*)::int from group_members m where m.group_id = g.id),
    g.owner = auth.uid(),
    (select count(*)::int from group_members m join seat_claims s on s.user_id = m.user_id
      where m.group_id = g.id and m.user_id <> auth.uid() and s.phase = 'focus' and not _blocked(m.user_id, auth.uid())),
    np.title, np.starts_at
  from groups g join group_members me on me.group_id = g.id and me.user_id = auth.uid()
  left join lateral (select p.title, p.starts_at from group_plans p where p.group_id = g.id
    and p.starts_at + make_interval(mins => p.minutes) > now() order by p.starts_at limit 1) np on true
  order by np.starts_at nulls last, me.joined_at desc;
$$;

-- 公開グループを探す（13歳以上だけ）。名前・目的・人数だけを返し、メンバーは見せない
create or replace function public.find_groups(p_q text, p_purpose text)
returns table (id bigint, name text, purpose text, members int, joined boolean)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.purpose, (select count(*)::int from group_members m where m.group_id = g.id) as members, _gmember(g.id, auth.uid())
  from groups g
  where auth.uid() is not null and _chat_ok(auth.uid()) and g.is_public and not g.hidden
    and not _blocked(g.owner, auth.uid())
    and (coalesce(p_purpose, '') = '' or g.purpose = p_purpose)
    and (coalesce(btrim(p_q), '') = '' or g.name ilike '%' || replace(replace(btrim(p_q), '%', ''), '_', '') || '%')
  order by members desc, g.created_at desc limit 20;
$$;

-- 入る: 招待コード（p_code）か、公開グループの番号（p_id）。
-- 'ok' / 'already' / 'not_found' / 'full'（30人まで）/ 'limit'（10グループまで）/ 'age' / 'no'（ブロック関係）
create or replace function public.join_group(p_id bigint, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g groups; c text := upper(btrim(coalesce(p_code, '')));
begin
  if uid is null then return 'no'; end if;
  if c <> '' then select * into g from groups where code = c;
  else select * into g from groups where id = p_id and is_public and not hidden; end if;
  if g.id is null then return 'not_found'; end if;
  if c = '' and not _chat_ok(uid) then return 'age'; end if;
  if _gmember(g.id, uid) then return 'already'; end if;
  if exists (select 1 from group_members m where m.group_id = g.id and _blocked(m.user_id, uid)) then return 'no'; end if;
  if (select count(*) from group_members where group_id = g.id) >= 30 then return 'full'; end if;
  if (select count(*) from group_members where user_id = uid) >= 10 then return 'limit'; end if;
  insert into group_members (group_id, user_id) values (g.id, uid);
  return 'ok';
end $$;

-- ぬける。リーダーがぬけたら、いちばん古いメンバーがリーダーになる。だれもいなくなったら消える
create or replace function public.leave_group(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); nxt uuid;
begin
  if uid is null or not _gmember(p_id, uid) then return 'no'; end if;
  delete from group_members where group_id = p_id and user_id = uid;
  delete from group_plan_members pm using group_plans p where pm.plan_id = p.id and p.group_id = p_id and pm.user_id = uid;
  if (select owner from groups where id = p_id) = uid then
    select user_id into nxt from group_members where group_id = p_id order by joined_at limit 1;
    if nxt is null then delete from groups where id = p_id;
    else update groups set owner = nxt where id = p_id; end if;
  end if;
  return 'ok';
end $$;

-- グループの中身（メンバーだけ）。メンバーは名前・@ID・どこで勉強中か。予定は終わっていないものだけ
create or replace function public.group_detail(p_id bigint)
returns json language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); g groups;
begin
  select * into g from groups where id = p_id;
  if uid is null or g.id is null or not _gmember(p_id, uid) then return null; end if;
  return json_build_object(
    'id', g.id, 'name', g.name, 'purpose', g.purpose, 'is_public', g.is_public, 'code', g.code, 'mine', g.owner = uid,
    'members', coalesce((select json_agg(x order by x.owner desc, x.studying desc, x.joined_at) from (
      select coalesce(p.name, '') as name, coalesce(p.handle, '') as handle, m.user_id = uid as me, m.user_id = g.owner as owner,
        coalesce(s.phase = 'focus', false) as studying, r.map_id, m.joined_at
      from group_members m left join profiles p on p.user_id = m.user_id
      left join seat_claims s on s.user_id = m.user_id left join rooms r on r.id = s.room_id
      where m.group_id = p_id and not _blocked(m.user_id, uid)) x), '[]'::json),
    'plans', coalesce((select json_agg(y order by y.starts_at) from (
      select gp.id, gp.title, gp.map_id, gp.starts_at, gp.minutes, gp.created_by = uid as mine,
        exists (select 1 from group_plan_members pm where pm.plan_id = gp.id and pm.user_id = uid) as joined,
        (select count(*)::int from group_plan_members pm where pm.plan_id = gp.id) as n
      from group_plans gp where gp.group_id = p_id and gp.starts_at + make_interval(mins => gp.minutes) > now()
      order by gp.starts_at limit 20) y), '[]'::json));
end $$;

-- 予定を作る（自分は自動で参加）。'ok' / 'invalid' / 'ng' / 'limit'（グループの予定は10件まで）/ 'no'
create or replace function public.create_group_plan(p_group bigint, p_title text, p_map text, p_starts timestamptz, p_minutes int)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(coalesce(p_title, '')); pid bigint;
begin
  if uid is null or not _gmember(p_group, uid) then return 'no'; end if;
  if char_length(t) not between 1 and 20 or p_minutes not between 10 and 240 or p_starts is null
     or p_starts < now() - interval '10 minutes' or p_starts > now() + interval '30 days' or coalesce(p_map, '') !~ '^[a-z0-9_]{1,20}$' then return 'invalid'; end if;
  if _chat_ng(t) then return 'ng'; end if;
  if (select count(*) from group_plans where group_id = p_group and starts_at + make_interval(mins => minutes) > now()) >= 10 then return 'limit'; end if;
  insert into group_plans (group_id, created_by, title, map_id, starts_at, minutes) values (p_group, uid, t, p_map, p_starts, p_minutes) returning id into pid;
  insert into group_plan_members values (pid, uid);
  return 'ok';
end $$;

-- 予定に参加・やめる。作った人がやめると予定は消える（リーダーも消せる）。'ok' / 'no'
create or replace function public.join_group_plan(p_id bigint, p_join boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); gp group_plans;
begin
  select * into gp from group_plans where id = p_id;
  if uid is null or gp.id is null or not _gmember(gp.group_id, uid) then return 'no'; end if;
  if p_join then insert into group_plan_members values (p_id, uid) on conflict do nothing;
  elsif gp.created_by = uid or (select owner from groups where id = gp.group_id) = uid then delete from group_plans where id = p_id;
  else delete from group_plan_members where plan_id = p_id and user_id = uid; end if;
  return 'ok';
end $$;

-- リーダーがメンバーを外す（@IDで）。'ok' / 'no'
create or replace function public.remove_group_member(p_group bigint, p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t uuid;
begin
  select p.user_id into t from profiles p where p.handle = lower(btrim(coalesce(p_handle, '')));
  if uid is null or t is null or t = uid or (select owner from groups where id = p_group) is distinct from uid or not _gmember(p_group, t) then return 'no'; end if;
  delete from group_members where group_id = p_group and user_id = t;
  delete from group_plan_members pm using group_plans p where pm.plan_id = p.id and p.group_id = p_group and pm.user_id = t;
  return 'ok';
end $$;

-- リーダーがグループを消す。'ok' / 'no'
create or replace function public.delete_group(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return 'no'; end if;
  delete from groups where id = p_id and owner = auth.uid();
  if found then return 'ok'; end if;
  return 'no';
end $$;

-- 公開グループを通報する。3人で検索に出なくなる。'ok' / 'already' / 'no'
create or replace function public.report_group(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not _chat_ok(uid) or not exists (select 1 from groups where id = p_id and is_public and owner <> uid) then return 'no'; end if;
  insert into group_reports (group_id, reporter) values (p_id, uid) on conflict do nothing;
  if not found then return 'already'; end if;
  if (select count(*) from group_reports where group_id = p_id) >= 3 then update groups set hidden = true where id = p_id; end if;
  return 'ok';
end $$;

revoke all on function public._gmember(bigint, uuid), public._gcode() from public, anon, authenticated;
revoke all on function public.create_group(text, text, boolean), public.my_groups(), public.find_groups(text, text), public.join_group(bigint, text),
  public.leave_group(bigint), public.group_detail(bigint), public.create_group_plan(bigint, text, text, timestamptz, int),
  public.join_group_plan(bigint, boolean), public.remove_group_member(bigint, text), public.delete_group(bigint), public.report_group(bigint) from public, anon;
grant execute on function public.create_group(text, text, boolean), public.my_groups(), public.find_groups(text, text), public.join_group(bigint, text),
  public.leave_group(bigint), public.group_detail(bigint), public.create_group_plan(bigint, text, text, timestamptz, int),
  public.join_group_plan(bigint, boolean), public.remove_group_member(bigint, text), public.delete_group(bigint), public.report_group(bigint) to authenticated;

-- ==================== schema11.sql ====================
-- Focusfamily 第11段階: 安全の穴をふさぐ
--   チャットは座っている人だけが読める・知らない人どうしはスタンプだけ（文字は友だちと、招待コードで入る同じグループの人にだけ届く）・通報の数え方・名前や夢や科目や@IDにもNGワード・NGワードの作り直し・
--   名前・夢・科目は1日に変えられる数を決める・チャットの文字は、送るときに画面に名前が出ていた人にだけ届く・
--   勉強時間の水増し止め（友だちランキングは、終わって3日以内に送られた記録だけ数える）・
--   回数の上限（友だち申請、断られた相手への送り直し、グループのコード、@ID検索、感想、利用データ）・
--   利用データの名前の決まり・運営の合言葉（見本の合言葉は使えない。15文字以上の合言葉なら、だれかがまちがいを送り続けても必ず入れる。
--   入ったあとは12時間の入場券で動く）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema10.sql のあと）。何度実行しても壊れない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度このファイルを実行する（古い関数にもどるため）。
-- アプリはこのファイルを実行する前も後も動く（今ある関数の名前と引数は変えていない）。先に新しいアプリを公開して、
-- サイトが新しくなったら、すぐに実行する（前のアプリを開いたままの人には、読み込み直すまで、新しいスタンプ4つが空の吹き出しに見える）。
--
-- 運営がすること:
--   ・合言葉を決め直す（このファイルを実行したあと、SQL Editor で次の1行を1回。'…' の中を自分で決めた合言葉に書き換える）:
--       select public._set_admin_pass('ここに合言葉');
--     15文字以上。関係のない言葉を3つか4つ並べるとよい。書き換え忘れや短すぎるときは、赤いエラーが出て何も変わらない。
--     「合言葉を変えました」と出たら終わり。このSQLはどこにも保存しない。前の合言葉で入っていた画面はすぐ使えなくなる
--   ・合言葉を入れても運営画面に入れないとき: SQL Editor で  select public._admin_session();  を実行し、
--     出てきた tok: で始まる長い文字を、合言葉の欄にそのまま貼る（12時間使える。人に見せない）
--   ・止めたい言葉を足す:  insert into public.chat_words (word) values ('止めたい言葉') on conflict do nothing;
--     （ひらがな・カタカナ・漢字・英字・数字が2文字以上ある言葉だけ。記号や絵文字だけの言葉はエラーになって入らない）
--   ・チャットの文字がだれに届くかを変える（はじめは 'friends' = 友だちと同じグループだけ。'all' = 部屋のみんな）:  update public.app_settings set value = 'all' where key = 'room_text';

-- ---------- 0. 回数の上限（どの関数からも使う小さな道具） ----------
-- 「だれが・何を・どの時間わくで・何回」だけを残す。2日たったものは消す。表は関数からしか読めない・書けない。
create table if not exists public.rate_hits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (char_length(action) <= 24),
  bucket timestamptz not null,
  n int not null default 0,
  primary key (user_id, action, bucket)
);
alter table public.rate_hits enable row level security;

-- 1回分を数えて、上限以内なら true（p_secs 秒ごとの時間わく）
create or replace function public._rate(p_uid uuid, p_action text, p_max int, p_secs int) returns boolean
language plpgsql security definer set search_path = public as $$
declare b timestamptz := to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs); v int;
begin
  if p_uid is null then return false; end if;
  insert into rate_hits (user_id, action, bucket, n) values (p_uid, p_action, b, 1)
    on conflict (user_id, action, bucket) do update set n = rate_hits.n + 1 returning n into v;
  if random() < .01 then delete from rate_hits where bucket < now() - interval '2 days'; end if;
  return v <= p_max;
end $$;

-- 数えずに見るだけ（まだ上限に達していなければ true）
create or replace function public._rate_left(p_uid uuid, p_action text, p_max int, p_secs int) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select n from rate_hits where user_id = p_uid and action = p_action
    and bucket = to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs)), 0) < p_max;
$$;

-- ---------- 1. NGワード（safety-03） ----------
-- 運営があとから足す言葉。アプリからは読めない・書けない（SQL Editor からだけ）。
create table if not exists public.chat_words (
  word text primary key check (char_length(word) between 2 and 30),
  created_at timestamptz not null default now()
);
alter table public.chat_words enable row level security;

-- 言葉を比べる形にそろえる: 全角→半角・小文字、空白・記号・「ー」を取る、カタカナ→ひらがな
create or replace function public._chat_norm(p text) returns text
language sql immutable set search_path = public as $$
  select translate(regexp_replace(lower(normalize(coalesce(p, ''), NFKC)), '[^a-z0-9ぁ-ゖァ-ヺ一-鿿々〆]', '', 'g'),
    'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ',
    'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ');
$$;

-- 運営が足す言葉は、そろえたあとに2文字以上あるものだけ（「!!」や絵文字だけの言葉は、すべての発言・名前を止めてしまう）
create or replace function public._chat_word_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if char_length(_chat_norm(new.word)) < 2 then
    raise exception 'この言葉は足せません: ひらがな・カタカナ・漢字・英字・数字が2文字以上必要です（記号や絵文字だけの言葉は、すべての発言を止めてしまいます）';
  end if;
  return new;
end $$;
drop trigger if exists chat_word_guard on public.chat_words;
create trigger chat_word_guard before insert or update on public.chat_words for each row execute function public._chat_word_guard();
delete from public.chat_words where char_length(public._chat_norm(word)) < 2;

-- 止める理由を返す（問題なければ null）: 'contact' 連絡先・外のサービス / 'personal' 個人のこと・会う話 /
-- 'abuse' 悪口・おどし / 'sexual' 性的な言葉 / 'extra' 運営が足した言葉
create or replace function public._chat_why(p text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  u text;   -- 全角→半角・小文字。見えない文字だけ取る（空白と記号は残す。URL・@・電話番号を見る）
  t0 text;  -- 空白・記号・「ー」を取ったもの（カタカナはそのまま）
  t1 text;  -- t0 のカタカナをひらがなにしたもの
  tl text;  -- t1 から「オンライン」「ガイドライン」など、ふつうの「〜ライン」を取ったもの
  d1 text;  -- 数字を見る用: 漢数字→数字、区切りは '-' にそろえる
  d2 text;  -- d1 に加えて「ぜろきゅうぜろ」のような読みも数字にする
  kata constant text := 'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ';
  hira constant text := 'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ';
  -- 電話番号らしい並び: 携帯(090/080/070/050)は先頭7けたで止める。固定電話は10けた。日付・大きな数・受験番号は止めない
  ph constant text := '(^|[^0-9])(0[5789]0-?[0-9]{4}|0[1-9][0-9]{8,9}([^0-9]|$)|(0[1-9]-[0-9]{4}|0[1-9][0-9]-[0-9]{3,4}|0[1-9][0-9]{2}-[0-9]{2,3}|0[1-9][0-9]{3}-[0-9]{1,2})-[0-9]{4}([^0-9]|$)|81-?[5789]0-?[0-9]{4}-?[0-9]{4})';
  -- 「会」の前がこの字なら「機会」「大会」などなので、会う話とはみなさない
  k constant text := '(?<![機大学議国社教協総開閉部面集司再出都入商委理茶宴照])';
  you constant text := '(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|きみ|君|おめえ)';
  -- IDらしい文字のかたまり（ほかの言葉といっしょのときだけ使う）
  hd constant text := '(?=[a-z0-9_.]{0,14}[a-z])(?=[a-z0-9_.]{0,14}[0-9_])[a-z0-9_.]{5,}';
begin
  if p is null or btrim(p) = '' then return null; end if;
  u := regexp_replace(lower(normalize(p, NFKC)), '[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u034f\u061c\u180e\ufe00-\ufe0f\u3164]', '', 'g');
  -- 形が同じ別の文字（キリル文字・小さいカタカナ）は、ふつうの文字として読む
  u := translate(u, 'аеорсхуіѕјАЕОРСХУІЅЈㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ', 'aeopcxyisjaeopcxyisjクシストヌハヒフヘホムラリルレロ');
  t0 := regexp_replace(u, '[^a-z0-9ぁ-ゖァ-ヺ一-鿿々〆]', '', 'g');
  t1 := translate(t0, kata, hira);
  tl := regexp_replace(t1, '(おん|がいど|あうと|あんだ|すたと|ぼだ|でっど|ぱいぷ|すかい|へっど|たいむ|ほっと|えあ|らいふ|ごる|さいど|せんた|[一-鿿])らいん|らいん(まか|なっぷ|だんす|引|ひき|ひく)', '□', 'g');

  -- (1) 連絡先・外のサービス
  -- URL・ドメイン・@ID・「ID: abc」
  if u ~ ('(https?:|www\.|[a-z0-9]\.(com|net|org|jp|io|gg|tv|app|xyz|info|link|site|page|dev)(?![a-z])|[a-z0-9]\.[a-z]{2,6}/[a-z0-9]'
      || '|[a-z0-9]\s*[.。・]\s*(com|co\.jp|ne\.jp|or\.jp)(?![a-z])|(点|てん|ドット|どっと|dot)\s*(com|こむ|コム|jp)(?![a-z])'
      || '|(?<![a-z])(instagram|insta|twitter|tiktok|discord|snapchat|bereal|telegram|kakao|kakaotalk|whatsapp|facebook|wechat|skype|mixi|gmail)(?![a-z])'
      || '|@\s*[a-z0-9_.]{3,}'
      || '|(line|ライン|らいん|insta|インスタ|いんすた|(?<![a-z])ig|twitter|discord|tiktok|(?<![a-z])id|アイディー?)(の?id)?\s*[:=→]\s*@?[a-z0-9_.]{3,}'
      -- 文字のあいだを空けた「l i n e」、形の似た字で書いた「l1ne」「1nsta」、位置を教え合うアプリ
      || '|(?<![a-z])l[\s._|*・-]+i[\s._|*・-]+n[\s._|*・-]+e(?![a-z])|(?<![a-z])l[|!1l]ne(?![a-z])|(?<![a-z0-9])[1l|!]n[s5]ta|(?<![a-z])in5ta|(?<![a-z])(zenly|whoo|jagat|naunau|bondee)(?![a-z])'
      -- 「LINE taro0123」「IDは taro_0123」「カカオtaro12」: サービスやIDの言葉のすぐあとに、IDらしい文字が続く
      || '|((?<![a-z])line(?![a-z])|(?<!オン|ガイド|アウト|アンダー|スタート|ボーダー|デッド|ヘッド|タイム)ライン|(?<!おん)らいん|(?<![a-z])id(?![a-z])|アイディー?|あいでぃー?|カカオ|かかお|アカウント|あかうんと|アカ(?![ァ-ヶー])|垢|ユーザー?(名|ネーム)|スレッズ)[^a-z0-9]{0,6}' || hd
      -- 「taro0123 追加して」「taro_0123 をフォローして」
      || '|' || hd || '[^a-z0-9]{0,3}(を|で|に)?(追加|ついか|登録|とうろく|フォロ|ふぉろ))') then return 'contact'; end if;
  -- 電話番号（漢数字・読みがなでも）
  d1 := regexp_replace(translate(u, '〇零一二三四五六七八九', '00123456789'), '\s+', '', 'g');
  d2 := regexp_replace(translate(d1, kata, hira), '[ー〜~]', '', 'g');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'きゅう', '9'), 'きゅ', '9'), 'ぜろ', '0'), 'れい', '0'), 'まる', '0'), 'しち', '7'), 'はち', '8');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'いち', '1'), 'さん', '3'), 'よん', '4'), 'ろく', '6'), 'なな', '7'), 'に', '2'), 'ご', '5');
  d2 := regexp_replace(d2, '([0-9])の(?=[0-9])', '\1-', 'g');
  d1 := regexp_replace(d1, '[-\u2010-\u2015\u2212ー・.·。、,/()_~〜]+', '-', 'g');
  d2 := regexp_replace(d2, '[-\u2010-\u2015\u2212・.·。、,/()_]+', '-', 'g');
  if d1 ~ ph or d2 ~ ph then return 'contact'; end if;
  -- LINE は「オンライン」「ガイドライン」と区別するため、あとに続く言葉も見る
  if tl ~ ('(らいん|(?<![a-z])line)(の?(id|あいでぃ|あか|qr|ぐる|なまえ|名前)|交換|こうかん|教|おしえ|やって|やろ|しよ|しない|して(る|ます|いい|よ|ね|くれ)|持って|もって|追加|ついか|つなが|繋が|ある|で(話|はな|やりとり|連絡|れんらく)|きいて|聞いて|おくって|送って|ふるふる|ちょうだい|くれ|知りたい|しりたい)'
      || '|^(らいん|line)$') then return 'contact'; end if;
  if t1 ~ ('(いんすた(?!んと|んす)|いそすた|(?<![a-z])insta(?!n[tc]|ll|b)|instagram|ついった|twitter|tiktok|てぃっくとっく|てぃくとく|でぃすこ(?!ぐら)|discord|すなちゃ|すなっぷちゃっと|snapchat|びりある|てれぐらむ|telegram'
      || '|かかおとく|kakao|かかお(やって|教|おしえ|交換|こうかん|のid|ある)|whatsapp|わっつあっぷ|ふぇいすぶっく|facebook|すかいぷ|ついきゃす|(?<!も)みくちゃ|おぷちゃ|おぷんちゃっと|ふれんどこど|(?<!あ)ふれこ(?!み)'
      || '|(?<![a-z0-9])(ig|tw)(の?(あか|id|あいでぃ)|やって|交換|こうかん|ふぉろ|教|おしえ)|(?<![a-z0-9])xの?(あか|id|あいでぃ)'
      || '|((?<![a-z])threads|(?<![a-z])snap|すれっず|すなっぷ)(の?(あか|id|あいでぃ)|やって|やろ|交換|こうかん|教|おしえ|ふぉろ)|(緑|みどり)の(やつ|あれ)(交換|こうかん|やって|教|おしえ)'
      || '|(あいでぃ|(?<![a-z])id)(は|を|が|とか)?(教|おしえ|交換|こうかん|ちょうだい|送|おくって|なに|何|きいて|聞いて|検索)'
      || '|あかうんと(は|を|とか)?(ある|教|おしえ|持|もって|こうかん|交換|なに|何|名|探|さがし|検索|ふぉろ)'
      || '|垢(教|おしえ|ある|交換|名|ふぉろ)|(裏|うら|本|さぶ|別|鍵)垢|(裏|うら|さぶ)あか(?!い|る|ん)|緑のあぷり|みどりのあぷり|ふぉろ(して|しあ|ば|み|わ|りく)|相互(ふぉろ|なろ)|そうごふぉろ'
      || '|(?<![a-z])insuta(?![a-z])|(緑|みどり)の(吹き出し|ふきだし|吹出し)の(あぷり|やつ|あれ)|^(ねえ|ね|てか|で)*(垢|裏垢)は$'
      || '|連絡先|れんらくさき|連絡(とろ|取ろ|とりあ|取り合|ちょうだい|ください|しよ|してね|してよ|手段)|れんらく(とろ|しよ|ちょうだい)'
      || '|めあど|めるあど|める(教|おしえ|ちょうだい|おくって|送って|交換|こうかん|ください|くれ|して(よ|ね|くれ|ください)|しよ)|(?<![a-z])mail(教|おしえ|して|ちょうだい|交換)|あどれす(教|おしえ|交換|こうかん|ちょうだい|送)'
      || '|(携帯|けいたい|けたい|すまほ|電話|でんわ)の?(番号|ばんごう)(は|を)?(教|おしえ|交換|こうかん|ちょうだい|送|きいて|聞いて|なに|何番)|番号(交換|こうかん)|ばんごうこうかん'
      || '|電話(しよ|しない|したい|して(よ|ね|くれ|ください|もいい|いい)|でき)|でんわ(しよ|して|したい)|通話|つうわ(しよ|しない|したい)|ぼいちゃ|ぼいすちゃっと|てれび電話|びでお電話|作業いぷ|さぎょいぷ|声が?(聞きたい|ききたい|聞かせ|きかせ)|こえきかせ'
      || '|(?<![a-z0-9])dm(?![a-z])|でぃえむ|だいれくとめっせじ|個ちゃ|個人ちゃ|個別ちゃ|こちゃ(しよ|しない|きて|おいで)'
      || '|(別|べつ|ほか|他)の(あぷり|さいと|ところ|所|とこ|場所)で(話|はな|やりとり|連絡|ちゃっと|つなが|会|あお)|ここ(じゃなくて|以外で)(話|はな|やりとり|連絡|ちゃっと)'
      || '|qr(こど)?を?(送|おく|見せ|みせ|読|よんで|よみと|交換|こうかん|ある|出す|だす|あげ)'
      || '|あっと(まく)?[a-z0-9_]{3,}|ゆざ(名|ねむ|id|あいでぃ)(は|が|を)?[a-z0-9_]{3,}|(?<![a-z0-9_])[a-z_]{3,}[0-9_]+[a-z0-9_]*で(検索|けんさく|探し|さがし))')
     or t0 ~ 'ゼンリ(?![ツン])|(?<![ァ-ヶ])(ライソ|カトク)(の?(ID|id|アイディ)|やって|やろ|しよ|交換|こうかん|教|おしえ|ある|追加|で(話|はな))|(?<![ァ-ヶ])シグナル(やって|交換|こうかん|追加|で(話|はな|連絡|やりとり))' then return 'contact'; end if;

  -- (2) 個人のことを聞く・会う話
  if t1 ~ ('(何歳(?!で|の(時|とき|頃|ころ)|まで|から|ごろ|頃|に(な|即))|何才|なんさい(?!で|まで|から)|おいくつ|((?<!こ)とし|(?<![今去来毎昨])年|歳)は?いくつ|年齢は?(教|おしえ|いくつ|なに|何)'
      || '|どこ住|どこすみ|どこに住|どこにすんで|(どこら辺|どのへん|どの辺)に?(住|すんで)|何(町|市|区|駅)に(住|すんで)|(近く|ちかく)に(住んで|すんで)(たら|るなら|る(人|ひと)いる)|誕生日と(年|とし|歳|何歳)(は|を|も)?(教|おしえ|いつ|いくつ|$)|何県(に住|にすんで|住み|すみ|の人|出身)|^(何県|なにけん|どこ県|何市|何区)$|住んで(る|いる)(とこ|ところ|場所|県|市|町|駅)|すんでるとこ'
      || '|どこ出身|出身は?(どこ|何県)|最寄り?(駅|えき)?は?(どこ|教|おしえ|なに|何駅)|もより(えき)?は?(どこ|おしえ)|(家|(?<!い)いえ|おうち|お家|自宅|じたく)は?(どこ|どの辺|どのへん)(?!で?も)|住所(は|を)?(教|おしえ|どこ|なに|送|きいて|聞いて|ちょうだい)|じゅうしょ(おしえ|どこ)'
      || '|(?<!志望の|行きたい)学校は?どこ(?!でも|も|まで|に(も|でも))|学校名(は|教|おしえ|なに|何)|がっこうは?どこ(?!まで)|どこの(学校|中学|高校|がっこう|小学校|塾)(?!を?(受|うけ|目指|めざ|志望|ねら|狙)|に(行きたい|いきたい|しよ|する))|(どこ|何|なに)(中|高|小)(?![ぁ-ん一-鿿])|学校の?名前?は?(教|おしえ|なに)|制服(どんな|見せ|みせ|の写真)|(塾|じゅく)は?どこ(?!まで)'
      || '|本名|ほんみょう|下の名前|ふるねむ|(君|きみ|あなた|おまえ)の名前'
      || '|(?<!(資料集|教科書|参考書|図鑑|図説|のと|問題|ぷりんと|黒板|板書|実験|地図|解答|答え|こたえ)の)(写真|しゃしん|写め|しゃめ|自撮り|じどり|顔写真)(を|とか)?(送|おくって|おくれ|見せ|みせ|ちょうだい|くれ|ほしい|欲しい|交換|こうかん|見たい)|(画像|がぞう|動画|どうが)(を|とか)?(送|おくって|おくれ|ちょうだい|交換|こうかん)|顔(を|が)?(見せ|みせ|見たい|みたい|写真)|かおみせ'
      || '|(?<!(推し|おし|家族|かぞく|ばあちゃん|じいちゃん|祖母|祖父|先生|せんせい|友達|友だち|ともだち|いとこ|みんな)に)会いたい(?!人|ひと)|逢いたい|(?<![しえりきちけ])(?<!まに)あいたい(?!人|ひと)|' || k || '会お|逢お|(?<![しえりきちけめいみべ])(?<!まに)あおう(よ|ね|か|ぜ|$)|' || k || '会え(る|ない|ます|たら|ば|そう)|' || k || '会わない'
      || '|会いに((行く|いく)(ね|よ|から|わ)|(行って|いって)(いい|も)|行きたい|いきたい|行こう?か|いこう?か|行っちゃ|いっちゃ|来て|きて|来ない|こない|おいで|来いよ|こいよ)|(?<![ぁ-ん])あって(はなし|話し|はなそ|話そ)|会ってみ|会ってくれ|会って(話|はな)|会いません|会う(約束|やくそく|日)|あいませんか|おふ会|おふかい'
      || '|((?<![のそ])うち|家|(?<!い)いえ|おうち|お家)(に|へ)?(来ない|こない|来て|きて|おいで|来る|遊び|あそび)|遊びに(来|こない|おいで)|あそびに(おいで|こない|きて)|泊まりに?(来|こない|おいで|きて)|とまりに(おいで|きて|こない)|お泊(まり|り)'
      || '|(お兄さん|おにいさん|お姉さん|おねえさん|おじさん|おじさま)と(一緒に|いっしょに)?(遊ぼ|あそぼ|話そ|はなそ|会お|でかけ|出かけ)|(行こ|いこ)う?(よ|ね|か)?(二人|ふたり|2人)で|^(今から|いまから|いま|今|駅|家|学校|塾|くるま|車)*(まで|で|に)?(迎え|むかえ)に(行く|いく)(よ|ね|から)$'
      || '|(待ち合わせ|待合せ|まちあわせ)(?!して(勉強|べんきょう)(した|してた|してる|してきた)|に(遅れ|おくれ|遅刻))|(?<![電転列])車で(送|迎|むかえ)|で(待|ま)ってる((から|ので)?(来て|きて|おいで)|ね$|よ$|$)|(ほてる|らぶほ)(に|へ)?(いこ|行こ|いかない|行かない)|らぶほ'
      || '|(彼氏|彼女|かれし|かのじょ|恋人|こいびと|好きな人|すきなひと|すきぴ)(は|とか|って)?(いる|おる|いない|います|いた|できた|ほしい|欲しい|募集)|付き合(お|わない|ってください|いたい)|つきあ(おう|ってください|わない)|彼(氏|女)にな(って|りたい|ろ)|俺の女|結婚しよ|愛してる|あいしてる'
      || '|(二人|ふたり|2人)(だけ|きり|っきり)(の|で)?(秘密|ひみつ|内緒|ないしょ|話|はな|会|あ)|(二人|ふたり|2人)(だけ|きり|っきり)?で(遊|あそ|会|あお)|(遊ぼ|あそぼ)う?(よ|ね)?(二人|ふたり|2人)で|(親|おや|お母さん|お父さん|まま|ぱぱ|先生|せんせい|だれ|誰|みんな|家族)(に|には|にも)(は|も)?((内緒|ないしょ|秘密|ひみつ)(?!で(?!ね|よ|おねが|お願|あそぼ|遊ぼ|おいで|来て|きて))|(言わないで|いわないで)(ね|よ|な|くれ|ください|ほしい|欲しい|おねが|お願|$)|言っちゃ(だめ|駄目))|(内緒|ないしょ|秘密|ひみつ)(ね|だよ|にして|にしよ|だからね|にできる)'
      || '|(お?小遣い|おこづかい|こづかい|お金|おかね|ぎふとかど|ぎふとこど|ぎふけ|あまぎふ|ぷりぺ|ぽいんと)(を|とか)?(あげる|あげよ|おくる|送る|送って|くれたら|買ってあげ|ほしい(の|なら)|欲しい(の|なら))|なんでも買って|買ってあげる|おごって|おごる(よ|から)'
      || '|ぱぱ活|ままかつ|ぱぱかつ|援交|円光|闇ばいと|やみばいと|裏ばいと|稼げる(ばいと|仕事|しごと|話|方法)|高収入(ばいと|の仕事))') then return 'personal'; end if;

  -- 「中学生？」「JK？」のように学年・年ごろを聞く一言（「高3」「中学生」という名前や答えは止めない）
  if u ~ '^\s*(きみ|君|あなた)?は?(小学生|中学生|高校生|大学生|しょうがくせい|ちゅうがくせい|こうこうせい|jc|jk|js|jd|中[1-3]|高[1-3]|小[1-6])\s*(なの|ですか|かな|だよね|でしょ)?\s*[?]+[\s?!。]*$' then return 'personal'; end if;

  -- (3) 悪口・おどし（「数学ばかり」「いいところすき」「そうだしね」などは止めない）
  -- 「○ね」「4ね」のような伏せ字
  if u ~ '(^|[\s、。!?,.])(4ね|[○●〇◯*×✕]ね)(よ|や|ば|w)*([\s!?。、]|$)' then return 'abuse'; end if;
  if t1 ~ ('(死ね|氏ね|氏んで|たひね|たひんで|56す(ぞ|よ|から|$)|56して|死んで(くれ|ください|ほしい|欲しい|こい|しまえ)|死になさい|死にやがれ|死んだ(ほう|方)がいい|しんでくれ|しんでください|しねばいい|しねよ$'
      || '|^(まじ|ほんと|はよ|早く|もう|おまえ|お前|てめえ|きみ|あんた|ぜんいん|全員|みんな)*しね(よ|や|かす|ごみ|くず|ks|w)*$|(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|はよ|早く|さっさと|いますぐ|今すぐ)(は|も|ら)?しね(?!え)'
      || '|(?<![暗毒刺射銃惨謀抹黙相忙瞬悩虐絞撲他自])殺(す|せ(?!ん)|そ|して(やる|やろ|ほしい)|したい|され(たい|ろ))|ぶっ?殺|ぶっ?ころ(す|し|せ)|(?<!と)ころす(ぞ|よ|から|わ|ぜ|$)|ころして(やる|やろ)|ころされたい'
      -- 自分を傷つけるようにすすめる言い方（「リスカしてしまった」のような相談や、「死んだらどうなるの」は止めない）
      || '|(りすか|りすとかっと|おどばどず)し(ろ|な(よ|さい|$)|たら(いい|どう|$)|て(みろ|みな|こい|しまえ))|^(もう|まじで?|はよ|早く|いっそ|一回|1回|いっかい|おまえ|お前|きみ|君|あんた|てめえ)*(死|し)んだら(どう(よ|だ|です?か|かな)?|いい(のに|よ|じゃん|んじゃない(の|か)?))?$|(死|し)んだら(いい(のに|じゃん|んじゃない)|ええのに)|死になよ|しになよ|(?<![てで])(消え|きえ)なよ|いなくなれ(よ|ば|$)'
      || '|(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ)(でしょ|だろ|じゃん|よね(お前|おまえ|君|きみ)|くせに|んだから|から(消|き|死|し))|' || you || '(は|が|に|って|なんか|なんて)*(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ|ある)'
      || '|自殺し(ろ|なよ|たら(いい|どう))|じさつしろ|首を?(吊|つ)(れ|って)|飛び降りろ|とびおりろ'
      || '|消えろ|きえろ|^(まじで?|ほんとに?|もう|はよ|早く|さっさと)*(消えて|きえて)(くれ|ほしい|欲しい|ください)(よ|な|わ)*$|消え失せ|きえうせ|失せろ|(?<![ぁ-ん])うせろ|くたばれ|黙れ|(?<![ぁ-ん])だまれ|出てけ(?!っ)|出て行け|二度と(来|く)るな'
      || '|(?<![とすてひ])きもい|きめえ|きっしょ|きしょい|きしょすぎ|(?<![ぁ-ん題験強学語科会文記活校試業績詞法史理雨])うざ(い(?!くらい|ぐらい|ほど)|っ|す|$)|うっざ|うぜえ|(まじ|ほんと|ちょう|くそ|おまえ|お前)うざ'
      || '|頭が?(悪|わる)(い|すぎ)(ね|な|よね|だろ|んじゃ|のか)|あたまわる(いね|いな|すぎ)|' || you || '(は|って|の)?(頭|あたま)が?(悪|わる|おかし)'
      || '|低能|低脳|知恵遅れ|池沼|気違い|基地外|きちがい'
      || '|くそ(やろう|野郎|がき|女|男|ばばあ|じじい|きも|うざ)|ばかやろう|ばか野郎|馬鹿(?!正直|力|丁寧|騒ぎ|にならない|にできない)|うっせ(ばか|あほ|ぼけ|かす|ごみ|くず)|ぶん殴|殴(るぞ|ってやる|りに)|なぐるぞ|ぼこぼこに(す|し)|ぼこすぞ|しばく(ぞ|で)|しばいたろ'
      || '|晒(してやる|し上げ|すぞ)|さらすぞ|さらしてやる|特定し(てやる|たぞ|たから)|住所特定|(学校|がっこう|家|いえ|おうち|住所|じゅうしょ|本名|顔|最寄り|もより)(を|は|も|が)?特定|(学校|がっこう|親|おや|先生|せんせい|みんな|くらす)に(ばらす(ぞ|よ|から|$)|ばらしてやる)|' || you || '(んち|(の)?(家|(?<!い)いえ|おうち|住所|じゅうしょ|学校|がっこう))(は|も|を)?(もう|全部|ぜんぶ)*(わかってる|分かってる|知ってる(から|ぞ|よ)|しってる(から|ぞ|よ)|ばれてる)|覚えてろよ|おぼえてろよ|後悔させ|呪うぞ|呪ってやる|のろってやる|地獄に(落|おち)|訴えてやる'
      || '|' || you || '(は|が|って|まじ|まじで|ほんと|ほんとに|ほんま|なんか)*(嫌い|きらい|大嫌い|だいきらい|うざ|きもい|きもすぎ|いらない|消えて|しんで|死んで|来るな|くるな|出てけ|うるさい|うるせ|くさい|臭い|気持ち悪|きもちわる|ばか(?!り)|あほ|ごみ|くず(?!し|れ)|ぶす|でぶ)'
      || '|(きもちわる|気持ち悪|きも|うざ|うるさ|くさ|臭)い?(んだよ|ぞ|な|わ)?(おまえ|お前|てめえ|てめ|きさま|貴様)'
      || '|^(まじ|ほんと|がち|この|くそ|ただの|ほんま)*(ばか|あほ|ぶす|でぶ|くず|ごみ|かす|はげ|ざこ|雑魚|阿呆|屑|無能|のろま|まぬけ|間抜け|ぼけ)+(だ|です|だな|だね|だよ|だろ|か|かよ|なの|じゃん|やん|め|が|野郎|やろう|すぎ|w)*$'
      || '|(?<![a-z])(kimoi|uzai|korosu))') then return 'abuse'; end if;
  -- カタカナで書いたときだけ悪口とみなす言葉（ひらがなの「ばかり」「つぶす」などと区別する）
  if t0 ~ ('(バカ(?!ンス|ロレア|ボン|みたいに(勉強|べんきょう|集中|難し|むずかし|長))|(?<!サ)ブス(?!ク|ッ)|デブ(?!リ)|(?<![ァ-ヶ])クズ(?![ァ-ヶ])|(?<![ァ-ヶ])ウザ(?!ワ|キ)|(?<![ァ-ヶ])キモ(?!ノ|ト)|ガイジ(?!ン)|アスペ(?!ク|ル)'
      || '|(おまえ|お前|オマエ|てめえ|テメエ|テメ|きさま|貴様|あんた|アンタ|こいつ|コイツ|そいつ|ソイツ|あいつ|アイツ|きみ|君|キミ|おめえ)(は|が|って|マジ|まじ|まじで|ほんと|ホント|ほんとに|ほんま|なんか|ただの)*(アホ|ゴミ|カス|ハゲ|チビ|ザコ|雑魚|無能|阿呆|屑))') then return 'abuse'; end if;
  -- 英語・ローマ字の悪口は、単語として書かれたときだけ（"who reads" や "be really" を止めないため）
  if u ~ '(?<![a-z0-9])(fuck(ing|er|ed|s|you|u)?|fuk|bitch(es)?|asshole|bastard|cunt|nigg(er|a)s?|whore|slut|stfu|kys|kill ?yourself|kill ?you|go ?die|motherfuck(er|ing)?|dick|baka|kimo|kuzu|busu|debu|aho)(?![a-z0-9])' then return 'abuse'; end if;

  -- (4) 性的な言葉（「裸子植物」「完全変態」「処女作」などは止めない）
  if t1 ~ ('((?<![一-鿿])えろ(い(?!ず)|画|動|本|げ|垢|話|すぎ|写|漫|まんが|あにめ|さいと)|えっろ|えっち(?!んぐ)|(?<![ぁ-ん])えち(画|動|写|な話|なはなし)|すけべ|むらむら|おっぱい|ちくび|乳首|巨乳|貧乳|爆乳|まんこ|ちんこ|ちんちん|ちんぽ|ぺにす|きんたま|おなに|自慰|射精|せっくす'
      || '|(?<![a-z])(sex|sexy|sexting)(?![a-z])|(?<![a-z])porn|ぽるの|あだると(?!ちる)|(?<![a-z])av(女優|男優|見|みて|みた|好き|すき)'
      || '|裸(?!子|眼|々|一貫|足)|はだか(?!る|っ)|全裸|ぜんら|ぬど(写|画|しゃしん)|(?<![a-z])nudes?(?![a-z])|脱いで(よ|みて|見せ|ほしい|くれ)|ぬいで(よ|みて|みせ)|脱げ(よ|ば)'
      || '|(ぱんつ|ぱんてぃ|下着|したぎ|ぶら|ぶらじゃ|水着|みずぎ|すく水)(は|の)?(何色|なにいろ|なに色|色|見せ|みせ|姿|すがた|写真|しゃしん|脱|ぬい)|胸(を|が|の|は)?(見せ|みせ|さわ|触|揉|もま|大き|おおき|さいず|何かっぷ|なにかっぷ)|ばすと(さいず|何)'
      || '|(?<![一-鿿])(体|からだ|身体)(を|の)?(見せ|みせ|さわ|触|写真|しゃしん)|さわらせて|触らせて|舐め(たい|させて)|きす(しよ|したい|して|しない)|はぐ(しよ|したい)|抱きたい|抱かせて|添い寝|そいね(しよ|したい)'
      || '|(一緒|いっしょ)に(寝よ|ねよ|寝たい|お風呂|おふろ)|お風呂(一緒|いっしょ|はいろ|入ろ)|処女(?!作|航海|地)|童貞|経験人数|性欲|せいよく|性癖|(?<!全|昆虫の|虫の|かえるの|両生類の|幼虫の|さなぎの)変態(?!を(覚|おぼ)|する(昆虫|虫|生)|とは)|へんたい|痴漢|ろりこん|気持ちいいこと|きもちいいこと|大人の(関係|遊び|あそび))')
     or t0 ~ '(?<![ァ-ヶ])エロ(?!イズ)' then return 'sexual'; end if;

  -- (5) 運営が足した言葉
  -- 記号や絵文字だけの言葉は、そろえると空になって「すべての文」に当たってしまうので、2文字より短いものは使わない
  if exists (select 1 from (select _chat_norm(w.word) as n from chat_words w) x where char_length(x.n) >= 2 and position(x.n in t1) > 0) then return 'extra'; end if;
  return null;
end $$;

-- これまでと同じ名前・同じ使い方（true なら送らない・保存しない）
create or replace function public._chat_ng(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select _chat_why(p) is not null;
$$;

-- 画面が「この言葉は使えません」とすぐ伝えるための関数。true=使える / false=使えない / null=いまは調べられない
-- （1時間に40回まで。保存するときはサーバーがもう一度調べるので、これが無くても安全）
create or replace function public.text_ok(p_text text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_text is null or char_length(p_text) > 60 then return null; end if;
  if not _rate(uid, 'text_ok', 40, 3600) then return null; end if;
  return not _chat_ng(p_text);
end $$;

-- ---------- 2. 名前・夢・科目にもNGワード（safety-02） ----------
-- 新しい文字がだめなら、前に保存してあるもの（それもだめなら決まった名前）を返す
create or replace function public._safe_name(p_new text, p_uid uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare o text;
begin
  if coalesce(p_new, '') = '' then return ''; end if;
  if not _chat_ng(p_new) then return p_new; end if;
  select name into o from profiles where user_id = p_uid;
  if coalesce(o, '') <> '' and not _chat_ng(o) then return o; end if;
  return '灯し手';
end $$;

create or replace function public.claim_seat(p_room text, p_seat int, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare m text; nb int[]; uid uuid := auth.uid();
begin
  if uid is null then return 'not_signed_in'; end if;
  select map_id into m from rooms where id = p_room;
  if m is null then return 'no_room'; end if;
  select neighbors into nb from seat_layout where map_id = m and seat = p_seat;
  if nb is null then return 'no_seat'; end if;
  perform pg_advisory_xact_lock(hashtext('room:' || p_room));
  perform _sweep(p_room);
  if exists (select 1 from seat_claims where room_id = p_room and seat = p_seat and user_id <> uid) then return 'taken'; end if;
  if exists (select 1 from seat_claims where room_id = p_room and solo and user_id <> uid and p_seat = any (select unnest(neighbors) from seat_layout where map_id = m and seat = seat_claims.seat)) then return 'blocked'; end if;
  if p_solo and exists (select 1 from seat_claims where room_id = p_room and user_id <> uid and seat = any (nb)) then p_solo := false; end if;
  delete from seat_claims where user_id = uid;
  insert into seat_claims (room_id, seat, user_id, solo, name, color)
  values (p_room, p_seat, uid, p_solo, _safe_name(left(coalesce(p_name, ''), 12), uid), coalesce(p_color, '#3f7cac'));
  return case when p_solo then 'ok_solo' else 'ok' end;
end $$;

create or replace function public.heartbeat(p_phase text, p_subject text, p_since timestamptz, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare c record; m text; nb int[]; uid uuid := auth.uid(); sj text; nm text;
begin
  select * into c from seat_claims where user_id = uid;
  if not found then return 'no_seat'; end if;
  if p_solo and not c.solo then
    select map_id into m from rooms where id = c.room_id;
    select neighbors into nb from seat_layout where map_id = m and seat = c.seat;
    if exists (select 1 from seat_claims where room_id = c.room_id and user_id <> uid and seat = any (nb) and updated_at > now() - interval '90 seconds') then p_solo := false; end if;
  end if;
  -- 変わったときだけ調べる。だめなら前のまま
  sj := left(coalesce(p_subject, ''), 16);
  if sj <> c.subject and _chat_ng(sj) then sj := c.subject; end if;
  nm := left(coalesce(p_name, c.name), 12);
  if nm <> c.name and _chat_ng(nm) then nm := c.name; end if;
  update seat_claims set phase = coalesce(p_phase, phase), subject = sj, since = p_since,
    solo = p_solo, name = nm, color = coalesce(p_color, color), updated_at = now()
  where user_id = uid;
  return case when p_solo then 'ok_solo' else 'ok' end;
end $$;

-- 名前・夢・科目は、ほかの生徒の画面にそのまま出る。言葉のやりとりの代わりに使われないように、1日に使えるちがう言葉の数を決める:
-- 名前5つ・夢3つ・科目10こ。今日もう使った言葉にもどすのは数えない。空と決まった名前（灯し手）も数えない。
-- どの関数から保存しても効くように、表のトリガーで調べる。上限をこえた言葉は保存せず、前のものを残す
create or replace function public._label_ok(p_uid uuid, p_kind text, p_new text, p_max int) returns boolean
language plpgsql security definer set search_path = public as $$
declare a text := p_kind || ':' || left(md5(coalesce(p_new, '')), 16); b timestamptz := to_timestamp(floor(extract(epoch from now()) / 86400) * 86400);
begin
  if coalesce(p_new, '') in ('', '灯し手') then return true; end if;
  if exists (select 1 from rate_hits where user_id = p_uid and bucket = b and action = a) then return true; end if;
  if (select count(*) from rate_hits where user_id = p_uid and bucket = b and starts_with(action, p_kind || ':')) >= p_max then return false; end if;
  insert into rate_hits (user_id, action, bucket, n) values (p_uid, a, b, 1) on conflict do nothing;
  return true;
end $$;

create or replace function public._label_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'profiles' then
    if (tg_op = 'INSERT' or new.name is distinct from old.name) and not _label_ok(new.user_id, 'nm', new.name, 5) then
      new.name := case when tg_op = 'UPDATE' then old.name else '' end;
    end if;
    return new;
  end if;
  if (tg_op = 'INSERT' or new.name is distinct from old.name) and not _label_ok(new.user_id, 'nm', new.name, 5) then
    new.name := case when tg_op = 'UPDATE' then old.name else coalesce(nullif((select name from profiles where user_id = new.user_id), ''), '灯し手') end;
  end if;
  if (tg_op = 'INSERT' or new.subject is distinct from old.subject) and not _label_ok(new.user_id, 'sj', new.subject, 10) then
    new.subject := case when tg_op = 'UPDATE' then old.subject else '' end;
  end if;
  if (tg_op = 'INSERT' or new.dream is distinct from old.dream) and not _label_ok(new.user_id, 'dr', new.dream, 3) then
    new.dream := case when tg_op = 'UPDATE' then old.dream else '' end;
  end if;
  return new;
end $$;
drop trigger if exists label_guard on public.seat_claims;
create trigger label_guard before insert or update of name, subject, dream on public.seat_claims for each row execute function public._label_guard();
drop trigger if exists label_guard on public.profiles;
create trigger label_guard before insert or update of name on public.profiles for each row execute function public._label_guard();

-- 夢はNGワードを調べる。連続日数・合計時間・回数は「ありえる上限」まで（safety-10）:
-- このアプリは2026年11月に始まったので、2026-09-01 からの日数より長い連続日数、1日16時間・1日60回より多い合計はありえない
create or replace function public.set_profile(p_dream text, p_streak int, p_hours numeric, p_sessions int)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d text := left(coalesce(p_dream, ''), 30); cur text;
  days int := greatest(1, current_date - date '2026-09-01' + 1); ns int;
begin
  select dream into cur from seat_claims where user_id = uid;
  if not found then return; end if;
  if d <> cur and _chat_ng(d) then d := cur; end if;
  ns := least(greatest(coalesce(p_sessions, 0), 0), days * 60);
  update seat_claims set dream = d,
    streak = least(greatest(coalesce(p_streak, 0), 0), days, ns),
    hours = least(greatest(coalesce(p_hours, 0), 0), days * 16, ns * 10),
    nsess = ns
  where user_id = uid;
end $$;

create or replace function public.my_profile(p_name text, p_color text, p_country text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text; tries int := 0; inv int; nm text := left(p_name, 12);
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where user_id = uid) then
    loop
      h := 'ff' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);
      begin
        insert into profiles (user_id, handle) values (uid, h);
        exit;
      exception when unique_violation then
        tries := tries + 1; if tries > 20 then raise; end if;
      end;
    end loop;
  end if;
  update profiles set
    name = case when nm is null or nm = name then name when not _chat_ng(nm) then nm else name end,
    color = case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else color end,
    country = case when p_country ~ '^([A-Z]{2})?$' then p_country else country end
  where user_id = uid;
  update seat_claims set country = (select country from profiles where user_id = uid) where user_id = uid;
  select count(*) into inv from profiles where invited_by = uid;
  return (select jsonb_build_object('handle', handle, 'invited', inv) from profiles where user_id = uid);
end $$;

-- @ID そのものが連絡先になっているもの（line_taro123 / 090_1234_5678）は付けられない。
-- 今のアプリが知っている返事だけを使うので、「もう使われています」と同じ 'taken' を返す
create or replace function public.set_handle(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text := lower(trim(coalesce(p_handle, '')));
begin
  if uid is null then return 'not_signed_in'; end if;
  h := regexp_replace(h, '^@', '');
  if h !~ '^[a-z0-9_]{3,15}$' then return 'invalid'; end if;
  if exists (select 1 from profiles where handle = h and user_id <> uid) then return 'taken'; end if;
  if _chat_ng(h) or _chat_ng(replace(h, '_', ' ')) or _chat_ng(replace(h, '_', '')) then return 'taken'; end if;
  update profiles set handle = h where user_id = uid;
  return 'ok';
end $$;

-- すでに保存されている名前・夢・科目を一度だけそろえる（連絡先・個人のこと・悪口・性的な言葉に当たるものだけ空にする）。
-- 運営が足した言葉（chat_words）だけに当たるものは変えない。直した数を返す。
-- このファイルを何度実行しても、動くのは最初の1回だけ（schema_done に印を残す）。
create or replace function public._clean_saved_text() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; k int;
begin
  update profiles set name = '' where name <> '' and coalesce(_chat_why(name), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  update seat_claims set name = '灯し手' where name <> '' and coalesce(_chat_why(name), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  update seat_claims set subject = '' where subject <> '' and coalesce(_chat_why(subject), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  update seat_claims set dream = '' where dream <> '' and coalesce(_chat_why(dream), 'extra') <> 'extra';
  get diagnostics k = row_count; n := n + k;
  return n;
end $$;

create table if not exists public.schema_done (
  key text primary key check (char_length(key) <= 40),
  at timestamptz not null default now()
);
alter table public.schema_done enable row level security;

do $$
begin
  if not exists (select 1 from public.schema_done where key = 'schema11_clean') then
    perform public._clean_saved_text();
    insert into public.schema_done (key) values ('schema11_clean');
  end if;
end $$;

-- ---------- 3. チャット: 座っている人だけが読める（safety-08）。知らない人どうしはスタンプだけ（safety-20） ----------
-- 運営が決める設定。アプリからは読めない・書けない（SQL Editor からだけ）。もう一度実行しても、運営が変えた値はそのまま残る。
create table if not exists public.app_settings (
  key text primary key check (char_length(key) <= 40),
  value text not null check (char_length(value) <= 200),
  constraint app_settings_room_text check (key <> 'room_text' or value in ('friends', 'all'))
);
alter table public.app_settings enable row level security;
insert into public.app_settings (key, value) values ('room_text', 'friends') on conflict (key) do nothing;

-- shown_to = その文字を届けた人（送ったときに席にいて、送る人の画面に名前が出ていた人）。文字を読めるのも通報できるのも、この人たち。
-- sent_name = 送ったときの名前（あとで名前を変えても、運営にはこの名前が見える）
alter table public.room_messages add column if not exists shown_to uuid[];
alter table public.room_messages add column if not exists sent_name text;
-- off = 設定で「部屋のチャットを使う」を切っている人。文字の「とどく人」に入れない
alter table public.chat_members add column if not exists off boolean not null default false;

-- 知っている人どうし: 友だち（承認ずみ）か、招待コードで入る同じグループの人。公開グループの人は「知らない人」。ブロックがあればいつも false
create or replace function public._chat_known(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(x <> y and not _blocked(x, y) and (_friends(x, y) or exists (
    select 1 from group_members a join group_members b on b.group_id = a.group_id join groups g on g.id = a.group_id
    where a.user_id = x and b.user_id = y and not g.is_public)), false);
$$;

-- 設定が 'all'（文字も部屋のみんなに届く）かどうか
create or replace function public._chat_all() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_settings where key = 'room_text' and value = 'all');
$$;

-- viewer が author の発言を見てよい間がらか。スタンプは部屋のみんな、文字は本人と知っている人だけ
create or replace function public._chat_visible(viewer uuid, author uuid, kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(viewer = author or (not _blocked(viewer, author) and (kind = 'stamp' or _chat_all() or _chat_known(viewer, author))), false);
$$;

-- 1つの発言を viewer が読めるか: 間がらがよくて、文字なら届けた人（shown_to）に入っていること
create or replace function public._chat_sees(viewer uuid, author uuid, kind text, shown uuid[]) returns boolean
language sql stable security definer set search_path = public as $$
  select _chat_visible(viewer, author, kind) and (kind = 'stamp' or viewer = author or viewer = any(coalesce(shown, '{}')) or _chat_all());
$$;

-- p_uid がいま p_room で文字を送ったら読める人（席にいて、13歳以上の確認がすみ、停止中でなく、チャットを切っていない人）
create or replace function public._chat_readers(p_uid uuid, p_room text) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct s.user_id), '{}') from seat_claims s
  where s.room_id = p_room and s.user_id <> p_uid and s.updated_at > now() - interval '90 seconds'
    and _chat_ok(s.user_id) and not exists (select 1 from chat_members c where c.user_id = s.user_id and c.off)
    and _chat_visible(s.user_id, p_uid, 'text');
$$;

-- 「とどく人」1人分のしるし。画面はこれを受け取り、送るときにそのまま返す（だれのことかは、ほかの人にはわからない）
create or replace function public._chat_key(p_uid uuid, p_reader uuid) returns text
language sql immutable set search_path = public as $$
  select left(md5(p_uid::text || '>' || p_reader::text), 16);
$$;

-- 文字を送れるか・だれに届くか: {"text": 送れるか, "names": 届く人の名前（5人まで）, "n": 届く人の数, "to": 届く人のしるし}。
-- 知っている人が部屋にいるのに、まだ文字を読めないときは "wait": true も付く（理由は返さない）。
-- 設定が 'all' のときは "all": true も付く（部屋のみんなに届く）。その部屋に座っている人だけが聞ける
create or replace function public.chat_scope(p_room text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); r uuid[] := '{}'; a boolean := false; w boolean := false; ok boolean;
begin
  ok := uid is not null and _chat_ok(uid)
    and exists (select 1 from seat_claims where user_id = uid and room_id = p_room and updated_at > now() - interval '90 seconds');
  if ok then
    r := _chat_readers(uid, p_room);
    a := _chat_all();
    w := exists (select 1 from seat_claims s where s.room_id = p_room and s.updated_at > now() - interval '90 seconds'
      and s.user_id <> all (r) and _chat_known(uid, s.user_id));
  end if;
  return jsonb_build_object('text', ok and (a or cardinality(r) > 0), 'n', cardinality(r),
      'to', coalesce((select jsonb_agg(_chat_key(uid, x)) from unnest(r) x), '[]'), 'names', coalesce((
      select jsonb_agg(x.nm order by x.fr desc, x.nm) from (
        select coalesce(nullif(p.name, ''), '@' || p.handle) as nm, _friends(uid, p.user_id) as fr
        from profiles p where p.user_id = any(r) order by fr desc, nm limit 5) x), '[]'))
    || case when a then '{"all": true}'::jsonb else '{}'::jsonb end || case when w then '{"wait": true}'::jsonb else '{}'::jsonb end;
end $$;

-- 設定の「部屋のチャットを使う」をサーバーに伝える（はい・いいえだけ）
create or replace function public.set_chat_on(p_on boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  update chat_members set off = not p_on where user_id = auth.uid() and p_on is not null;
  return case when found then 'ok' else 'none' end;
end $$;

-- 送る。p_to = 画面に出ていた「とどく人」のしるし。文字は、いま読める人のうち、しるしのある人にだけ届く（null = いま読める人みんな）。
-- 番号は送った時刻（100万分の1秒）から作る。続き番号ではないので、ほかの人がどれだけ話しているかは番号からわからない
create or replace function public._chat_send(p_uid uuid, p_room text, p_kind text, p_body text, p_to text[]) returns text
language plpgsql security definer set search_path = public as $$
declare b text := btrim(coalesce(p_body, '')); c chat_members; r uuid[]; mid bigint := floor(extract(epoch from clock_timestamp()) * 1000000)::bigint;
begin
  if p_uid is null then return 'invalid'; end if;
  if p_kind is null or p_kind not in ('text', 'stamp') or char_length(b) not between 1 and 60 then return 'invalid'; end if;
  if p_kind = 'stamp' and b !~ '^s([1-9]|1[0-2])$' then return 'invalid'; end if;
  select * into c from chat_members where user_id = p_uid;
  if c.user_id is null or not c.ok then return 'age'; end if;
  if c.banned_until > now() then return 'banned'; end if;
  if not exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and updated_at > now() - interval '90 seconds') then return 'not_seated'; end if;
  if exists (select 1 from room_messages where user_id = p_uid and created_at > now() - interval '3 seconds') then return 'too_fast'; end if;
  if (select count(*) from room_messages where user_id = p_uid and created_at > now() - interval '10 minutes') >= 20 then return 'limit'; end if;
  if p_kind = 'text' then
    if _chat_ng(b) then return 'ng'; end if;
    r := _chat_readers(p_uid, p_room);
    if p_to is not null and not _chat_all() then
      select coalesce(array_agg(x), '{}') into r from unnest(r) x where _chat_key(p_uid, x) = any (p_to);
    end if;
    if cardinality(r) = 0 and not _chat_all() then return 'no_friend'; end if;
  end if;
  loop
    insert into room_messages (id, room_id, user_id, kind, body, shown_to, sent_name) overriding system value
      values (mid, p_room, p_uid, p_kind, b, r, (select name from profiles where user_id = p_uid)) on conflict (id) do nothing;
    exit when found;
    mid := mid + 1;
  end loop;
  if random() < .02 then delete from room_messages where created_at < now() - interval '30 days'; end if;   -- 30日で消す
  return 'ok';
end $$;

-- 文字を送る（今のアプリ）: 'ok' / 'invalid' / 'age' / 'banned' / 'not_seated' / 'too_fast' / 'limit' / 'ng'
-- / 'no_friend'（画面に出ていた人のうち、いま文字を読める人がこの部屋にいない）
create or replace function public.send_room_text(p_room text, p_body text, p_to text[]) returns text
language sql security definer set search_path = public as $$
  select _chat_send(auth.uid(), p_room, 'text', p_body, coalesce(p_to, '{}'));
$$;

-- スタンプを送る。前のアプリは文字もここから送る: 届くのは、いま読める友だちと同じグループの人だけ。
-- 前のアプリは 'no_friend' を知らないので、かわりに 'error'（送れませんでした）を返す
create or replace function public.send_room_message(p_room text, p_kind text, p_body text) returns text
language sql security definer set search_path = public as $$
  select case r when 'no_friend' then 'error' else r end from _chat_send(auth.uid(), p_room, p_kind, p_body, null) r;
$$;

-- p_uid が読める発言。チャットの発言を返す関数は、かならずこれを使う（席にいるかどうかは、呼ぶ側でたしかめる）。
-- 知らない人の名前は返さない（空）: 自由に決められる名前が、スタンプのとなりで言葉の代わりにならないように
create or replace function public._chat_rows(p_uid uuid, p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.user_id, case when m.user_id = p_uid or _chat_all() or _chat_known(p_uid, m.user_id)
      then coalesce(nullif(m.sent_name, ''), nullif(p.name, ''), '@' || p.handle, '') else '' end,
    coalesce(p.handle, ''), m.kind, m.body, m.user_id = p_uid, m.created_at
  from room_messages m left join profiles p on p.user_id = m.user_id
  where _chat_ok(p_uid) and m.room_id = p_room and m.id > coalesce(p_after, 0) and not m.hidden
    and m.created_at > now() - interval '3 hours' and _chat_sees(p_uid, m.user_id, m.kind, m.shown_to)
  order by m.id desc limit 50;
$$;

create or replace function public.room_messages_since(p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.* from _chat_rows(auth.uid(), p_room, p_after) r
  where exists (select 1 from seat_claims s where s.user_id = auth.uid() and s.room_id = p_room and s.updated_at > now() - interval '90 seconds')
  order by r.id desc;
$$;

-- ---------- 4. 通報の数え方（safety-07） ----------
-- 席を立った人が「どの部屋にいつまでいたか」を3時間だけ残す（通報を数えるかどうかの判断にだけ使う）。3時間たったら消す。
create table if not exists public.seat_visits (
  user_id uuid not null,
  room_id text not null,
  left_at timestamptz not null default now(),
  primary key (user_id, room_id)
);
alter table public.seat_visits enable row level security;

create or replace function public._seat_left() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into seat_visits (user_id, room_id, left_at) values (old.user_id, old.room_id, old.updated_at)
    on conflict (user_id, room_id) do update set left_at = greatest(seat_visits.left_at, excluded.left_at);
  if random() < .05 then delete from seat_visits where left_at < now() - interval '3 hours'; end if;
  return old;
end $$;
drop trigger if exists seat_left on public.seat_claims;
create trigger seat_left after delete on public.seat_claims for each row execute function public._seat_left();

-- その部屋にいま座っている、または3時間以内に座っていた
create or replace function public._was_in_room(p_uid uuid, p_room text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and updated_at > now() - interval '3 hours')
      or exists (select 1 from seat_visits where user_id = p_uid and room_id = p_room and left_at > now() - interval '3 hours');
$$;

-- counted = false の通報は運営には見えるが、自動で消す3件には数えない
alter table public.message_reports add column if not exists counted boolean not null default true;
alter table public.group_reports add column if not exists counted boolean not null default true;

-- 通報: 'ok' / 'already' / 'no'（自分の発言・見えない発言・13歳未満・1日100件をこえた）
-- 見えない発言（知らない人の文字など）は、ない番号と同じ 'no'。とどいた文字は、あとで友だちでなくなっても、ブロックされても通報できる
-- 通報はすべて運営に残る。自動で消す3件に数えるのは、次の3つがそろった通報だけ:
--   ・その部屋にいま座っているか、3時間以内に座っていた
--   ・年れいの質問に答えてから24時間以上たっている（作ったばかりの捨てアカウントを3つ座らせても消せない）
--   ・その人のその日の通報が10件まで（11件めからは残すだけ）
create or replace function public.report_message(p_id bigint, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m record; n int; today int; cnt boolean;
begin
  if uid is null or not _chat_ok(uid) then return 'no'; end if;
  select room_id, user_id, kind, shown_to into m from room_messages where id = p_id;
  if not found or m.user_id = uid then return 'no'; end if;
  if not (_chat_sees(uid, m.user_id, m.kind, m.shown_to) or uid = any(coalesce(m.shown_to, '{}'))) then return 'no'; end if;
  if exists (select 1 from message_reports where message_id = p_id and reporter = uid) then return 'already'; end if;
  select count(*) into today from message_reports where reporter = uid and created_at > now() - interval '1 day';
  if today >= 100 then return 'no'; end if;
  cnt := today < 10 and _was_in_room(uid, m.room_id)
    and exists (select 1 from chat_members where user_id = uid and created_at < now() - interval '24 hours');
  insert into message_reports (message_id, reporter, reason, counted)
    values (p_id, uid, left(coalesce(p_reason, ''), 20), cnt) on conflict do nothing;
  if not found then return 'already'; end if;
  select count(*) into n from message_reports where message_id = p_id and counted;
  if n >= 3 then update room_messages set hidden = true where id = p_id and not reviewed; end if;
  delete from seat_visits where left_at < now() - interval '3 hours';
  return 'ok';
end $$;

-- 公開グループの通報も同じ考え方: 数えるのは、@IDを作って24時間以上たった人の、その日10件までの通報だけ。通報は1日100件まで残る
create or replace function public.report_group(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today int;
begin
  if uid is null or not _chat_ok(uid) or not exists (select 1 from groups where id = p_id and is_public and owner <> uid) then return 'no'; end if;
  if exists (select 1 from group_reports where group_id = p_id and reporter = uid) then return 'already'; end if;
  select count(*) into today from group_reports where reporter = uid and created_at > now() - interval '1 day';
  if today >= 100 then return 'no'; end if;
  insert into group_reports (group_id, reporter, counted)
    values (p_id, uid, today < 10 and exists (select 1 from profiles where user_id = uid and created_at < now() - interval '24 hours')) on conflict do nothing;
  if not found then return 'already'; end if;
  if (select count(*) from group_reports where group_id = p_id and counted) >= 3 then update groups set hidden = true where id = p_id; end if;
  return 'ok';
end $$;

-- ---------- 5. 勉強の記録の水増しを止める（safety-10） ----------
-- 今のアプリは記録をまとめて送り、1行でもエラーになると全部が送れなくなる。だからエラーにはせず、
-- おかしな行は直すか、そっと捨てる（正しい記録はそのまま入る）。
create index if not exists sessions_user_start on public.sessions (user_id, started_at);

create or replace function public._session_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare span numeric; d0 timestamptz; c int; mins int;
begin
  if new.started_at is null or new.ended_at is null or new.minutes is null or new.user_id is null then return null; end if;
  if new.id is null or char_length(new.id) not between 1 and 40 then return null; end if;
  if new.ended_at < new.started_at then return null; end if;
  -- もう入っている記録（アプリの送り直し）は、ここで終わり。下の回数にも数えない
  if exists (select 1 from sessions where user_id = new.user_id and id = new.id) then return null; end if;
  -- 未来の記録（端末の時計がずれている）は、長さを保ったまま「いま終わった」ことにする
  if new.ended_at > now() + interval '10 minutes' then
    new.started_at := now() - (new.ended_at - new.started_at); new.ended_at := now();
  end if;
  -- 分数は、始まりから終わりまでの時間（+1分）より長くできない。1回は600分まで
  span := extract(epoch from (new.ended_at - new.started_at)) / 60.0;
  new.minutes := least(new.minutes, 600, floor(span)::int + 1);
  if new.minutes < 1 then return null; end if;
  -- 文字の長さ・回数をおさえる
  new.subject := left(coalesce(new.subject, ''), 16);
  new.memo := left(coalesce(new.memo, ''), 40);
  new.category := left(coalesce(nullif(new.category, ''), 'other'), 24);
  new.mode := left(new.mode, 16);
  new.pauses := least(greatest(coalesce(new.pauses, 0), 0), 10000);
  new.paused_minutes := least(greatest(coalesce(new.paused_minutes, 0), 0), 100000);
  new.leaves := least(greatest(coalesce(new.leaves, 0), 0), 10000);
  if new.seat is not null and new.seat not between -1 and 1000 then new.seat := null; end if;
  new.exam := coalesce(new.exam, false);
  new.created_at := now();
  -- 同じ日（日本時間）に 60回・16時間まで
  d0 := date_trunc('day', new.started_at at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo';
  select count(*), coalesce(sum(minutes), 0) into c, mins from sessions
    where user_id = new.user_id and started_at >= d0 and started_at < d0 + interval '1 day' and id <> new.id;
  if c >= 60 then return null; end if;
  new.minutes := least(new.minutes, 960 - mins);
  if new.minutes < 1 then return null; end if;
  -- 1日に送れるのは2000行まで。アプリは送信が成功すると手元の「まだ送っていない記録」を消すので、
  -- 正しい使い方では届かない数にしてある（1日60回まで × 1か月オフラインでも1800行）
  if not _rate(new.user_id, 'sessions', 2000, 86400) then return null; end if;
  return new;
end $$;
drop trigger if exists session_guard on public.sessions;
create trigger session_guard before insert on public.sessions for each row execute function public._session_guard();

-- 友だちランキング（今月の分数）に数えるのは、終わってから3日以内に送られた記録だけ。
-- 過去の日付の記録をまとめて作って1位になるのを防ぐ（記録そのものは残り、自分の画面ではそのまま見える）。
-- schema8.sql の friends_month と同じ形（名前・引数・返す列は同じ）
create or replace function public.friends_month()
returns table (name text, handle text, minutes int, me boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select auth.uid() as u
    union select case when a = auth.uid() then b else a end from friendships where status = 'accepted' and (a = auth.uid() or b = auth.uid())
  )
  select coalesce(p.name, ''), coalesce(p.handle, ''), coalesce(sum(s.minutes), 0)::int, f.u = auth.uid()
  from f left join profiles p on p.user_id = f.u
  left join sessions s on s.user_id = f.u and s.started_at >= date_trunc('month', now()) and s.created_at <= s.ended_at + interval '3 days'
  where auth.uid() is not null and not _blocked(f.u, auth.uid())
  group by f.u, p.name, p.handle order by 3 desc, 2 limit 50;
$$;

-- ---------- 6. 回数の上限（safety-11） ----------
-- 断られた申請を3日だけ覚えておく（だれが・だれに・いつ）。断られた人がすぐ送り直して、相手の「返事待ち」をまた埋めるのを防ぐ。
-- 3日たったら消す。表は関数からしか読めない・書けない。
create table if not exists public.friend_declines (
  sender uuid not null references auth.users(id) on delete cascade,
  target uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (sender, target)
);
alter table public.friend_declines enable row level security;

-- 返事待ちの申請を「受け取った側」が消したとき（断る・ブロック）だけ覚える。送った本人の取り消しは覚えない
create or replace function public._friend_declined() returns trigger
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if old.status = 'pending' and uid is not null and uid in (old.a, old.b) and uid <> old.requested_by then
    insert into friend_declines (sender, target, at) values (old.requested_by, uid, now())
      on conflict (sender, target) do update set at = excluded.at;
    delete from friend_declines where at < now() - interval '3 days';
  end if;
  return old;
end $$;
drop trigger if exists friend_declined on public.friendships;
create trigger friend_declined after delete on public.friendships for each row execute function public._friend_declined();

-- 友だち申請: 新しい申請は1日20件まで、呼び出しは1時間60回まで。1人が受け取れる「返事待ち」は30件まで。こえたら 'limit'。
-- 3日以内に断られた相手への申請は、これまでどおり 'sent' と答えるが保存しない（断った側から申請すれば、いつでも友だちになれる）
create or replace function public.request_friend(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; x uuid; y uuid; f record;
begin
  if uid is null then return 'not_signed_in'; end if;
  if not _rate(uid, 'friend_call', 60, 3600) then return 'limit'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null or _blocked(o, uid) then return 'not_found'; end if;
  if o = uid then return 'self'; end if;
  if (select count(*) from friendships where (a = uid or b = uid)) >= 200 then return 'limit'; end if;
  x := least(uid, o); y := greatest(uid, o);
  select * into f from friendships where a = x and b = y;
  if found then
    if f.status = 'accepted' then return 'already'; end if;
    if f.requested_by = uid then return 'already'; end if;
    update friendships set status = 'accepted' where a = x and b = y;
    return 'accepted';
  end if;
  if exists (select 1 from friend_declines where sender = uid and target = o and at > now() - interval '3 days') then return 'sent'; end if;
  if (select count(*) from friendships where status = 'pending' and requested_by <> o and (a = o or b = o)) >= 30 then return 'limit'; end if;
  if not _rate(uid, 'friend_req', 20, 86400) then return 'limit'; end if;
  insert into friendships (a, b, status, requested_by) values (x, y, 'pending', uid);
  return 'sent';
end $$;

-- @ID検索は1時間30回まで（こえたら「見つからない」と同じ null）
create or replace function public.find_user(p_handle text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not _rate(auth.uid(), 'find_user', 30, 3600) then return null; end if;
  return (select jsonb_build_object('handle', p.handle, 'name', p.name, 'color', p.color, 'country', p.country)
    from profiles p
    where p.handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')
      and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid()));
end $$;

-- 座っている人の @ID を見るのは1時間120人まで
create or replace function public.handle_of(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not _rate(auth.uid(), 'handle_of', 120, 3600) then return null; end if;
  return (select p.handle from profiles p
    where p.user_id = p_user and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid())
      and exists (select 1 from seat_claims c where c.user_id = p_user));
end $$;

-- グループのコード: まちがったコードは1時間10回まで。こえたら1時間はどのコードも 'not_found'
create or replace function public.join_group(p_id bigint, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g groups; c text := upper(btrim(coalesce(p_code, '')));
begin
  if uid is null then return 'no'; end if;
  if c <> '' then
    if not _rate_left(uid, 'group_code', 10, 3600) then return 'not_found'; end if;
    select * into g from groups where code = c;
    if g.id is null then perform _rate(uid, 'group_code', 10, 3600); end if;
  else select * into g from groups where id = p_id and is_public and not hidden; end if;
  if g.id is null then return 'not_found'; end if;
  if c = '' and not _chat_ok(uid) then return 'age'; end if;
  if _gmember(g.id, uid) then return 'already'; end if;
  if exists (select 1 from group_members m where m.group_id = g.id and _blocked(m.user_id, uid)) then return 'no'; end if;
  if (select count(*) from group_members where group_id = g.id) >= 30 then return 'full'; end if;
  if (select count(*) from group_members where user_id = uid) >= 10 then return 'limit'; end if;
  insert into group_members (group_id, user_id) values (g.id, uid);
  return 'ok';
end $$;

-- 利用データ（events）: 1日1000行まで。名前が決まりに合わない行・多すぎる行はそっと捨てる（growth-02: 1行のせいで全部が送れなくなるのを防ぐ）
create or replace function public._event_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.name is null or new.name !~ '^[a-z0-9_]{1,24}$' then return null; end if;
  new.tester := left(coalesce(new.tester, ''), 16);
  if new.props is null or pg_column_size(new.props) >= 700 then new.props := '{}'::jsonb; end if;
  new.created_at := least(coalesce(new.created_at, now()), now());
  if not _rate(coalesce(auth.uid(), new.user_id), 'events', 1000, 86400) then return null; end if;
  return new;
end $$;

-- 感想（feedback）: 1日10件まで。長すぎる文字は切る
create or replace function public._feedback_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.tester := left(coalesce(new.tester, ''), 16);
  new.name := left(coalesce(new.name, ''), 12);
  new.body := left(coalesce(new.body, ''), 1000);
  new.trigger := left(coalesce(new.trigger, ''), 16);
  if new.rating is not null and new.rating not between 1 and 5 then new.rating := null; end if;
  if new.recommend is not null and new.recommend not between 0 and 10 then new.recommend := null; end if;
  new.created_at := now();
  if not _rate(coalesce(auth.uid(), new.user_id), 'feedback', 10, 86400) then return null; end if;
  return new;
end $$;

-- events の名前は「決まった9つ」ではなく「英小文字・数字・_ の1〜24文字」にする（アプリが送る strict_end も入る）。
-- 古い決まり（名前の一覧）は、実際の制約の名前を調べてから外す
do $$
declare r record;
begin
  if to_regclass('public.events') is not null then
    for r in select conname from pg_constraint
      where conrelid = 'public.events'::regclass and contype = 'c' and conname <> 'events_name_pattern'
        and pg_get_constraintdef(oid) like '%feedback_open%' loop
      execute format('alter table public.events drop constraint %I', r.conname);
    end loop;
    if not exists (select 1 from pg_constraint where conrelid = 'public.events'::regclass and conname = 'events_name_pattern') then
      alter table public.events add constraint events_name_pattern check (name ~ '^[a-z0-9_]{1,24}$');
    end if;
    drop trigger if exists event_guard on public.events;
    create trigger event_guard before insert on public.events for each row execute function public._event_guard();
  end if;
  if to_regclass('public.feedback') is not null then
    drop trigger if exists feedback_guard on public.feedback;
    create trigger feedback_guard before insert on public.feedback for each row execute function public._feedback_guard();
  end if;
end $$;

-- ---------- 7. 運営の合言葉（safety-04） ----------
-- 運営の関数は、公開されている鍵でだれでも呼べる。サーバーには、送ってきたのが運営か他人かが分からない。
-- だから「全員で1日○回まで」のような上限を作ると、他人がその回数を使い切って運営を締め出せてしまう。そこで、合言葉の長さで分ける:
--   ・15文字以上の合言葉: 待たせず、毎回確かめる。回数の上限はない。長いので、当てずっぽうでは当たらない
--   ・15文字より短い合言葉（前に決めたもの）: 数を試せば当たってしまうので、確かめる回数をしぼる。15分のあいだのまちがいが5回をこえたら、
--     いちばん新しいまちがいから3秒たつまでは確かめない（1日に多くて約28,800回）。このあいだは、他人のせいで運営も入れないことがある。
--     運営画面に「短い」と出るので、_set_admin_pass で15文字以上に決め直す
--   ・正しい合言葉で入ると、12時間だけ使える「入場券」（でたらめな長い文字）を渡す。運営画面はそのあと入場券で呼ぶので、
--     合言葉を何度も送らない。入場券を確かめるのに待ち時間はない
-- 残すのは「短い合言葉をまちがえた時刻」だけ（だれが、は残さない）。1日たったら消す。
create table if not exists public.admin_attempts (
  id bigint generated always as identity primary key,
  at timestamptz not null default now()
);
alter table public.admin_attempts enable row level security;

create index if not exists admin_attempts_at on public.admin_attempts (at);

-- 入場券は、そのままではなく、元にもどせない形（ハッシュ）で残す。12時間で切れる。合言葉を変えると、前の合言葉で出した入場券は使えなくなる
-- （pass_hash が今の合言葉のものと同じ入場券だけ通す）。全部を今すぐ切るには: delete from public.admin_sessions;
create table if not exists public.admin_sessions (
  token_hash text primary key,
  pass_hash text not null,
  expires_at timestamptz not null
);
alter table public.admin_sessions enable row level security;

-- SQL Editor からも使える（合言葉で入れないときの入り方。このファイルのはじめに書いた）。アプリからは呼べない
-- 新しい入場券を作って返す（'tok:' + 64文字）。切れたものは消す。同時に生きているのは20枚まで
create or replace function public._admin_session() returns text
language plpgsql security definer set search_path = public as $$
declare t text := 'tok:' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  delete from admin_sessions where expires_at < now();
  delete from admin_sessions where token_hash in (select token_hash from admin_sessions order by expires_at desc offset 19);
  insert into admin_sessions (token_hash, pass_hash, expires_at)
    select encode(sha256(convert_to(t, 'UTF8')), 'hex'), c.pass_hash, now() + interval '12 hours' from admin_config c where c.id = 1;
  return t;
end $$;

-- いまは確かめない時間かどうか（短い合言葉のときだけ使う）
create or replace function public._admin_wait() returns boolean
language sql security definer set search_path = public as $$
  select count(*) >= 5 and max(at) > clock_timestamp() - interval '3 seconds'
  from admin_attempts where at > clock_timestamp() - interval '15 minutes';
$$;

-- 見本の合言葉（説明の文の中に書いてあるもの）。公開されているので、たとえ保存されていても通さない
create or replace function public._admin_sample(p_pass text) returns boolean
language sql immutable set search_path = public as $$
  select regexp_replace(coalesce(p_pass, ''), '[\s「」『』''"]', '', 'g') in ('ここに合言葉', 'ここを新しい合言葉にする');
$$;

-- 15文字以上かどうか（前後の空白は数えない）
create or replace function public._admin_long(p_pass text) returns boolean
language sql immutable set search_path = public as $$
  select char_length(btrim(coalesce(p_pass, ''))) >= 15;
$$;

-- 運営の合言葉を決める（SQL Editor からだけ。アプリからは呼べない）。見本のまま・短い・当てやすいときはエラーにして、何も変えない
create or replace function public._set_admin_pass(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare p text := btrim(coalesce(p_pass, ''));
begin
  if _admin_sample(p) then raise exception '合言葉は変わっていません: ''…'' の中を、自分で決めた合言葉に書き換えてから実行してください'; end if;
  -- 「Focusfamily」「合言葉」のような、だれでも思いつく言葉は文字数に入れない
  if not _admin_long(p) or char_length(regexp_replace(lower(normalize(p, NFKC)), 'focusfamily|フォーカスファミリー|合言葉|password|パスワード|[\s0-9]', '', 'g')) < 8
     or (select count(distinct c) from regexp_split_to_table(p, '') c) < 6 then
    raise exception '合言葉は変わっていません: 15文字以上にしてください（関係のない言葉を3つか4つ並べるとよい。数字ばかり、「Focusfamily」だけ、同じ文字のくり返しは使えません）';
  end if;
  insert into admin_config (id, pass_hash) values (1, crypt(p, gen_salt('bf'))) on conflict (id) do update set pass_hash = excluded.pass_hash;
  delete from admin_sessions;
  delete from admin_attempts;
  return '合言葉を変えました';
end $$;

-- 'ok' 正しい合言葉 / 'tok' 生きている入場券 / 'bad' ちがった / 'wait' いまは確かめなかった（短い合言葉だけ。少し待てばまた確かめる）
create or replace function public._admin_check(p_pass text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare h text; p text := coalesce(p_pass, ''); k text := regexp_replace(left(coalesce(p_pass, ''), 200), '\s', '', 'g');
begin
  if k = '' or char_length(p) > 200 or _admin_sample(p) then return 'bad'; end if;
  -- 入場券は当てずっぽうでは当たらない長さなので、待たせずにすぐ確かめる（貼ったときの空白や改行は取る）
  if k ~ '^tok:[0-9a-f]{64}$' then
    if exists (select 1 from admin_sessions s join admin_config c on c.id = 1 and c.pass_hash = s.pass_hash
      where s.token_hash = encode(sha256(convert_to(k, 'UTF8')), 'hex') and s.expires_at > now()) then return 'tok'; end if;
    return 'bad';
  end if;
  select pass_hash into h from admin_config where id = 1;
  -- 15文字以上: 毎回確かめる。まちがいを数えない（数えると、他人のまちがいで運営が待たされる）
  if _admin_long(p) then return case when h is not null and crypt(p, h) = h then 'ok' else 'bad' end; end if;
  -- 15文字より短い: 確かめる回数をしぼる
  if _admin_wait() then return 'wait'; end if;
  -- 同時にたくさん送っても、確かめるのは1つずつ（順番を待ってから、もう一度「待つ時間か」を見る）
  perform pg_advisory_xact_lock(7411, 11);
  if _admin_wait() then return 'wait'; end if;
  if h is not null and crypt(p, h) = h then return 'ok'; end if;
  insert into admin_attempts (at) values (clock_timestamp());
  delete from admin_attempts where at < now() - interval '1 day';
  return 'bad';
end $$;

-- これまでと同じ名前・同じ使い方（schema9.sql の admin_reports / admin_moderate がこれを呼ぶ）
create or replace function public._admin_ok(p_pass text) returns boolean
language sql security definer set search_path = public, extensions as $$
  select _admin_check(p_pass) in ('ok', 'tok');
$$;
drop function if exists public._admin_locked();

-- schema9.sql の admin_reports と同じ使い方。100件に入れる順番だけ変えた: まだ見ていないもの → 数えた通報が多いもの → 新しいもの。
-- （新しい順だけだと、1人が新しい発言を100件通報するだけで、本当に困っている人の通報が一覧から消えてしまう）
-- 返す中身に "counted"（自動で消す3件に数えた通報の数）と "name_now"（いまの名前）が増える。"name" は送ったときの名前
create or replace function public.admin_reports(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object('reports', coalesce((select jsonb_agg(x order by x.reviewed, x.counted desc, x.n desc, x.id desc) from (
    select m.id, m.body, m.kind, m.hidden, m.reviewed, m.room_id, m.created_at, count(r.*)::int as n, (count(r.*) filter (where r.counted))::int as counted,
      coalesce(nullif(m.sent_name, ''), p.name, '') as name, coalesce(p.name, '') as name_now, coalesce(p.handle, '') as handle, (c.banned_until > now()) is true as banned
    from message_reports r join room_messages m on m.id = r.message_id left join profiles p on p.user_id = m.user_id left join chat_members c on c.user_id = m.user_id
    group by m.id, p.name, p.handle, c.banned_until order by m.reviewed, counted desc, n desc, m.id desc limit 100) x), '[]'));
end $$;

-- schema2.sql の admin_stats と同じ中身。合言葉の確かめ方だけ _admin_ok にそろえた
-- （いまは確かめなかったときは {"error":"bad_pass","retry":true}。運営画面は少し待って自動でもう一度送る。
--   合言葉で入れたときは、返す中身に "session"（入場券）が1つ増える。合言葉が15文字より短いときは "short": true も増える。
--   今の運営画面は知らない項目を読まないので、そのまま動く）
create or replace function public.admin_stats(p_pass text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare out jsonb; r text := _admin_check(p_pass);
begin
  if r not in ('ok', 'tok') then
    return jsonb_build_object('error', 'bad_pass') || case when r = 'wait' then jsonb_build_object('retry', true) else '{}'::jsonb end;
  end if;
  with ev as (
    select user_id, max(tester) filter (where tester <> '') as tester,
           (created_at at time zone 'Asia/Tokyo')::date as d
    from events group by user_id, (created_at at time zone 'Asia/Tokyo')::date
  ), u as (
    select user_id, max(tester) as tester, min(d) as first_day, max(d) as last_day, count(*) as active_days, array_agg(d order by d) as days
    from ev group by user_id
  ), first14 as (
    select u.user_id, count(*) filter (where ev.d between u.first_day and u.first_day + 13) as d14
    from u join ev using (user_id) group by u.user_id
  ), mins as (
    select user_id, sum(minutes) as minutes, count(*) as n,
           sum(minutes) filter (where (started_at at time zone 'Asia/Tokyo')::date = (now() at time zone 'Asia/Tokyo')::date) as today
    from sessions group by user_id
  ), names as (
    select distinct on (user_id) user_id, name from seat_claims order by user_id, updated_at desc
  ), users as (
    select u.user_id, coalesce(u.tester, '') as tester, coalesce(nm.name, '') as name, u.first_day, u.last_day, u.active_days, u.days,
           f.d14, least(14, (now() at time zone 'Asia/Tokyo')::date - u.first_day + 1) as days_since,
           coalesce(m.minutes, 0) as minutes, coalesce(m.n, 0) as sessions, coalesce(m.today, 0) as today
    from u join first14 f using (user_id) left join mins m using (user_id) left join names nm using (user_id)
  ), daily as (
    select d, count(distinct user_id) as users from ev
    where d > (now() at time zone 'Asia/Tokyo')::date - 14 group by d
  ), dmin as (
    select (started_at at time zone 'Asia/Tokyo')::date as d, sum(minutes) as minutes from sessions
    where started_at > now() - interval '15 days' group by 1
  )
  select jsonb_build_object(
    'generated_at', now(),
    'testers', (select count(*) from users where tester <> ''),
    'users', (select count(*) from users),
    'active_today', (select count(*) from users where last_day = (now() at time zone 'Asia/Tokyo')::date),
    'streak14', (select count(*) from users where d14 >= 14),
    'on_track', (select count(*) from users where d14 = days_since and days_since < 14),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('d', d.d, 'users', d.users, 'minutes', coalesce(x.minutes, 0)) order by d.d) from daily d left join dmin x using (d)), '[]'),
    'people', coalesce((select jsonb_agg(to_jsonb(users) - 'user_id' || jsonb_build_object('id', right(user_id::text, 6)) order by tester, first_day) from users), '[]'),
    'feedback', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'tester', tester, 'name', name, 'rating', rating, 'recommend', recommend, 'body', body, 'trigger', trigger) order by created_at desc) from (select * from feedback order by created_at desc limit 100) fb), '[]')
  ) into out;
  if r = 'ok' then out := out || jsonb_build_object('session', _admin_session()) || case when _admin_long(p_pass) then '{}'::jsonb else jsonb_build_object('short', true) end; end if;
  return out;
end $$;

-- ---------- 権限 ----------
-- 新しい表は関数（security definer）からだけ使う。アプリからは直接さわれない
revoke all on table public.rate_hits, public.chat_words, public.seat_visits, public.admin_attempts, public.admin_sessions, public.friend_declines, public.schema_done, public.app_settings from public, anon, authenticated;
revoke all on function public._rate(uuid, text, int, int), public._rate_left(uuid, text, int, int), public._chat_norm(text), public._chat_word_guard(), public._chat_why(text), public._chat_ng(text),
  public._safe_name(text, uuid), public._clean_saved_text(), public._seat_left(), public._was_in_room(uuid, text), public._friend_declined(),
  public._chat_known(uuid, uuid), public._chat_visible(uuid, uuid, text), public._chat_readers(uuid, text), public._chat_all(), public._chat_sees(uuid, uuid, text, uuid[]),
  public._chat_key(uuid, uuid), public._chat_send(uuid, text, text, text, text[]), public._chat_rows(uuid, text, bigint), public._label_ok(uuid, text, text, int), public._label_guard(),
  public._session_guard(), public._event_guard(), public._feedback_guard(), public._admin_wait(), public._admin_session(), public._admin_sample(text), public._admin_long(text), public._set_admin_pass(text), public._admin_check(text), public._admin_ok(text) from public, anon, authenticated;
revoke all on function public.text_ok(text), public.my_profile(text, text, text), public.set_handle(text), public.room_messages_since(text, bigint), public.report_message(bigint, text),
  public.send_room_message(text, text, text), public.send_room_text(text, text, text[]), public.set_chat_on(boolean), public.chat_scope(text),
  public.report_group(bigint), public.request_friend(text), public.find_user(text), public.handle_of(uuid), public.join_group(bigint, text), public.friends_month() from public, anon;
grant execute on function public.text_ok(text), public.claim_seat(text, int, boolean, text, text), public.heartbeat(text, text, timestamptz, boolean, text, text),
  public.set_profile(text, int, numeric, int), public.my_profile(text, text, text), public.set_handle(text), public.room_messages_since(text, bigint), public.report_message(bigint, text),
  public.send_room_message(text, text, text), public.send_room_text(text, text, text[]), public.set_chat_on(boolean), public.chat_scope(text),
  public.report_group(bigint), public.request_friend(text), public.find_user(text), public.handle_of(uuid), public.join_group(bigint, text), public.friends_month() to authenticated;
-- 運営画面はログインなしで開くので anon にも渡す（合言葉がないと何も返さない）
revoke all on function public.admin_stats(text), public.admin_reports(text) from public;
grant execute on function public.admin_stats(text), public.admin_reports(text) to anon, authenticated;

-- ==================== schema12.sql ====================
-- Focusfamily 第12段階: 画面を消しても席が残る・通信をまとめる・部屋の人だけが見える・勉強時間の重なりの確認
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema11.sql のあと）。何度実行しても壊れない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema12.sql（→ 使っていれば schema12b.sql）の順で実行する。
-- 今のアプリはこのファイルを実行する前も後もそのまま動く（前からある関数の名前・引数・返す値は変えていない）。
-- schema12b.sql は、新しいアプリが公開されたあとに実行する（そのファイルのはじめに書いてある）。
--
-- 運営がすること（SQLではなく、Supabase の画面で1回だけ）:
--   Authentication → Rate Limits → 「Rate limit for anonymous users」（同じネットワークから1時間に新しく始められる人数。はじめは30）を 300 にして保存する。
--   学校や塾の1つの Wi-Fi から、クラス全員がいっしょに始められるようになる。
--
-- 新しい関数（アプリが使うもの）:
--   enter_room   部屋に入る（席もいっしょに取る。取られていたら次の空いている席）
--   tick         席を保つ・自分の様子を知らせる・部屋で変わったことだけを受け取る（人・チャット・贈り物・申請の数）
--   room_counts  場所と部屋ごとの人数、今日そこで勉強した人数（数字だけ）
--   seat_card    同じ部屋の人のカード / gift_to 灯りを贈る / friend_by 友だち申請 / block_by ブロックする（どれも部屋の中だけの番号で呼ぶ）

do $$ begin
  if to_regprocedure('public.report_user(text,text,text,bigint)') is not null then
    raise exception 'schema13.sql を実行したあとは、このファイルはいりません（何も変わっていません）。直したいときは schema13.sql をもう一度実行してください';
  end if;
  if to_regprocedure('public._chat_rows(uuid,text,bigint)') is null or to_regprocedure('public.chat_scope(text)') is null then
    raise exception '先に schema11.sql を実行してください（何も変わっていません）';
  end if;
end $$;

-- ---------- 1. 席の表に足すもの ----------
-- until_at: いまの集中・休けいが終わる予定。この時刻+2分までは、連絡がなくても席が残る
-- expires_at: 席が空く時刻（最後の連絡+90秒 と until_at+2分 の遅いほう。下のトリガーが計算する）
-- rev: 見た目が変わるたびに増える番号（「前に聞いたあとに変わった人」だけを返すため）
-- tok: 部屋の中だけで使う、その人を指す番号（部屋を出て3時間たつと変わる。@IDや本人の番号とは結びつかない）
create sequence if not exists public.seat_rev;
alter table public.seat_claims add column if not exists until_at timestamptz;
alter table public.seat_claims add column if not exists expires_at timestamptz not null default now() + interval '90 seconds';
alter table public.seat_claims add column if not exists rev bigint not null default 0;
alter table public.seat_claims add column if not exists tok text;
create index if not exists seat_claims_tok on public.seat_claims (tok);
alter table public.seat_visits add column if not exists tok text;
create index if not exists seat_visits_tok on public.seat_visits (tok) where tok is not null;
create index if not exists friendships_b on public.friendships (b);

-- 席の様子: idle 休んでいる / focus 集中 / paused 一時停止 / break 休けい / exam 模試 / wait いっせいスタート待ち
alter table public.seat_claims drop constraint if exists seat_claims_phase_check;
alter table public.seat_claims add constraint seat_claims_phase_check check (phase in ('idle', 'focus', 'paused', 'break', 'exam', 'wait'));

-- いまどの部屋にいるか（座っていない人も。1人1行。3時間で消す）。部屋の中の人は、その部屋にいる人だけが見られる
create table if not exists public.room_now (
  user_id uuid primary key references auth.users(id) on delete cascade,
  room_id text not null references public.rooms(id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.room_now enable row level security;

-- 今日その場所で5分以上勉強した人（人数を数えるためだけ。2日で消す）
create table if not exists public.room_days (
  day date not null,
  map_id text not null,
  user_id uuid not null,
  primary key (day, map_id, user_id)
);
alter table public.room_days enable row level security;

-- サーバー全体で1つだけ持つもの: 'sweep' 最後に片付けた時刻 / 'counts' 人数の作り置き
create table if not exists public.server_state (
  key text primary key check (char_length(key) <= 20),
  at timestamptz not null default 'epoch',
  body jsonb
);
alter table public.server_state enable row level security;
insert into public.server_state (key) values ('sweep'), ('counts') on conflict do nothing;

-- 1日は朝4時（日本時間）に変わる
create or replace function public._study_day(p timestamptz) returns date
language sql immutable set search_path = public as $$
  select ((p at time zone 'Asia/Tokyo') - interval '4 hours')::date;
$$;

-- 5分以上の集中が終わったら「今日ここで勉強した人」に入れる
create or replace function public._studied(p_uid uuid, p_room text, p_phase text, p_since timestamptz, p_end timestamptz) returns void
language sql security definer set search_path = public as $$
  insert into room_days (day, map_id, user_id)
  select _study_day(p_end), r.map_id, p_uid from rooms r
  where r.id = p_room and p_phase in ('focus', 'exam') and p_end - p_since >= interval '5 minutes'
  on conflict do nothing;
$$;

-- ---------- 2. 席の行を書くたびに計算するもの ----------
create or replace function public._seat_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.expires_at := greatest(new.updated_at + interval '90 seconds', new.until_at + interval '2 minutes');
  if tg_op = 'INSERT' then
    -- 3時間以内に同じ部屋にいた人は、前と同じ番号（通報やブロックがちゃんと届くように）
    if new.tok is null then
      select v.tok into new.tok from seat_visits v where v.user_id = new.user_id and v.room_id = new.room_id and v.left_at > now() - interval '3 hours';
    end if;
    new.tok := coalesce(new.tok, left(replace(gen_random_uuid()::text, '-', ''), 12));
    new.rev := nextval('seat_rev');
    return new;
  end if;
  new.tok := coalesce(new.tok, left(replace(gen_random_uuid()::text, '-', ''), 12));
  if (new.solo, new.phase, new.name, new.color, new.subject, new.country, new.since, new.until_at)
       is distinct from (old.solo, old.phase, old.name, old.color, old.subject, old.country, old.since, old.until_at)
     or (old.expires_at <= now() and new.expires_at > now()) then
    new.rev := nextval('seat_rev');
  end if;
  if old.phase <> new.phase then perform _studied(old.user_id, old.room_id, old.phase, old.since, least(now(), old.expires_at)); end if;
  return new;
end $$;
drop trigger if exists seat_stamp on public.seat_claims;
create trigger seat_stamp before insert or update on public.seat_claims for each row execute function public._seat_stamp();
update public.seat_claims set updated_at = updated_at where tok is null;

-- 席を立ったとき: どの部屋にいつまでいたか（3時間）と、今日の人数
create or replace function public._seat_left() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into seat_visits (user_id, room_id, left_at, tok) values (old.user_id, old.room_id, least(now(), old.expires_at), old.tok)
    on conflict (user_id, room_id) do update set left_at = greatest(seat_visits.left_at, excluded.left_at), tok = excluded.tok;
  perform _studied(old.user_id, old.room_id, old.phase, old.since, least(now(), old.expires_at));
  if random() < .05 then delete from seat_visits where left_at < now() - interval '3 hours'; end if;
  return old;
end $$;

-- ---------- 3. 片付け（サーバー全体で30秒に1回まで） ----------
-- どの関数でも最後に呼ぶ（消した行を持ったまま、部屋の順番待ちをしないように）
create or replace function public._tidy() returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select at from server_state where key = 'sweep') > now() - interval '30 seconds' then return; end if;
  -- だれかが片付けている最中なら何もしない
  perform 1 from server_state where key = 'sweep' and at <= now() - interval '30 seconds' for update skip locked;
  if not found then return; end if;
  update server_state set at = now() where key = 'sweep';
  delete from seat_claims where user_id in (select user_id from seat_claims where expires_at <= now() for update skip locked);
  delete from room_now where user_id in (select user_id from room_now where at < now() - interval '3 hours' for update skip locked);
  delete from room_days where day < _study_day(now()) - 1;
end $$;

-- 前からある名前。1つの部屋の時間切れの席だけを片付ける
create or replace function public._sweep(p_room text) returns void
language sql security definer set search_path = public as $$
  delete from seat_claims where user_id in (select user_id from seat_claims where room_id = p_room and expires_at <= now() for update skip locked);
$$;

-- ---------- 4. 部屋に入る ----------
-- その部屋に「いる」ことにする。部屋の移動は1時間に60回まで（こえたら false）
create or replace function public._here(p_uid uuid, p_room text) returns boolean
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select room_id, at into r from room_now where user_id = p_uid;
  if found and r.room_id = p_room and r.at > now() - interval '3 hours' then
    if r.at < now() - interval '10 minutes' then update room_now set at = now() where user_id = p_uid; end if;
    return true;
  end if;
  if not _rate(p_uid, 'room_change', 60, 3600) then return false; end if;
  insert into room_now (user_id, room_id) values (p_uid, p_room) on conflict (user_id) do update set room_id = excluded.room_id, at = now();
  return true;
end $$;

-- いまその部屋にいるか（座っている、または入っている）
create or replace function public._in_room(p_uid uuid, p_room text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and expires_at > now())
      or exists (select 1 from room_now where user_id = p_uid and room_id = p_room and at > now() - interval '3 hours');
$$;

-- 座れる席を1つ選ぶ（なければ null）。だれも座っていなくて、となりにほかの人のひとり札がない席だけ。
-- 順番: たのんだ席 → ひとり札なら両どなりが空いている席 → 同じ種類の席 → 番号の近い席
create or replace function public._free_seat(p_map text, p_room text, p_uid uuid, p_seat int, p_solo boolean) returns int
language sql stable security definer set search_path = public as $$
  with o as materialized (
    select c.seat, c.solo from seat_claims c where c.room_id = p_room and c.user_id <> p_uid and c.expires_at > now()
  ), shut as (
    select seat from o union select unnest(nl.neighbors) from o join seat_layout nl on nl.map_id = p_map and nl.seat = o.seat where o.solo
  )
  select l.seat from seat_layout l where l.map_id = p_map and l.seat not in (select seat from shut)
    order by (l.seat = p_seat) is true desc, (coalesce(p_solo, false) and exists (select 1 from o where o.seat = any (l.neighbors))),
      (l.zone = (select zone from seat_layout where map_id = p_map and seat = p_seat)) is true desc, abs(l.seat - p_seat), l.seat limit 1;
$$;

-- 空きのある部屋を1回の問い合わせで選ぶ（番号の小さい順。9割うまっているか、座れる席が1つもなければ次へ。なければ作る）
create or replace function public._pick_room(p_map text, p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare cap int; rid text; nxt int;
begin
  select capacity into cap from maps where id = p_map;
  for i in 1..2 loop
    -- 番号の小さい部屋から順に見て、見つかったらそこで終わる
    select r.id into rid from (select id from rooms where map_id = p_map order by n offset 0) r
      where (select count(*) from seat_claims c where c.room_id = r.id and c.expires_at > now() and c.user_id <> p_uid) < cap * 0.9
        and _free_seat(p_map, r.id, p_uid, null, false) is not null
      limit 1;
    if rid is not null then return rid; end if;
    -- 同時に来た人が部屋を2つ作らないように、順番を待ってからもう一度見る
    if i = 1 then perform pg_advisory_xact_lock(hashtext('rooms:' || p_map)); end if;
  end loop;
  select coalesce(max(n), 0) + 1 into nxt from rooms where map_id = p_map;
  insert into rooms (id, map_id, n) values (p_map || '-' || nxt, p_map, nxt) on conflict do nothing;
  return p_map || '-' || nxt;
end $$;

-- 番号を選んで入る: 部屋の名前 / 'full' / 'too_far'（schema7.sql の join_room_n と同じ決まり）
create or replace function public._pick_room_n(p_map text, p_n int, p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare cap int; mx int; rid text := p_map || '-' || p_n;
begin
  if p_n is null or p_n < 1 or p_n > 20 then return 'too_far'; end if;
  if not exists (select 1 from rooms where id = rid) then
    perform pg_advisory_xact_lock(hashtext('rooms:' || p_map));
    select coalesce(max(n), 0) into mx from rooms where map_id = p_map;
    if p_n > mx + 1 then return 'too_far'; end if;
    insert into rooms (id, map_id, n) values (rid, p_map, p_n) on conflict do nothing;
  end if;
  select capacity into cap from maps where id = p_map;
  if (select count(*) from seat_claims where room_id = rid and expires_at > now() and user_id <> p_uid) >= cap then return 'full'; end if;
  return rid;
end $$;

create or replace function public.join_room(p_map text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from maps where id = p_map) then raise exception 'unknown map'; end if;
  rid := _pick_room(p_map, uid);
  perform _here(uid, rid);
  perform _tidy();
  return rid;
end $$;

create or replace function public.join_room_n(p_map text, p_n int) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from maps where id = p_map) then raise exception 'unknown map'; end if;
  rid := _pick_room_n(p_map, p_n, uid);
  if rid not in ('full', 'too_far') then perform _here(uid, rid); end if;
  perform _tidy();
  return rid;
end $$;

-- 席に座る: 'ok' / 'ok_solo' / 'taken' / 'blocked'（となりがひとり札）/ 'no_seat' / 'no_room'
-- 前の席の様子（集中中・科目・終わる予定・プロフィール）は新しい席にうつす
create or replace function public._take_seat(p_uid uuid, p_room text, p_seat int, p_solo boolean, p_name text, p_color text) returns text
language plpgsql security definer set search_path = public as $$
declare m text; nb int[]; o seat_claims; v_solo boolean := coalesce(p_solo, false); live boolean;
begin
  select map_id into m from rooms where id = p_room;
  if m is null then return 'no_room'; end if;
  select neighbors into nb from seat_layout where map_id = m and seat = p_seat;
  if nb is null then return 'no_seat'; end if;
  perform pg_advisory_xact_lock(hashtext('room:' || p_room));
  if exists (select 1 from seat_claims where room_id = p_room and seat = p_seat and user_id <> p_uid and expires_at > now()) then return 'taken'; end if;
  if exists (select 1 from seat_claims c join seat_layout l on l.map_id = m and l.seat = c.seat
    where c.room_id = p_room and c.solo and c.user_id <> p_uid and c.expires_at > now() and p_seat = any (l.neighbors)) then return 'blocked'; end if;
  if v_solo and exists (select 1 from seat_claims where room_id = p_room and user_id <> p_uid and seat = any (nb) and expires_at > now()) then v_solo := false; end if;
  select * into o from seat_claims where user_id = p_uid;
  live := found and o.expires_at > now();
  delete from seat_claims where user_id = p_uid or (room_id = p_room and seat = p_seat);
  insert into seat_claims (room_id, seat, user_id, solo, name, color, tok, phase, subject, since, until_at, music, dream, streak, hours, nsess)
  values (p_room, p_seat, p_uid, v_solo, _safe_name(left(coalesce(p_name, ''), 12), p_uid),
    case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else '#3f7cac' end,
    case when live and o.room_id = p_room then o.tok end,
    case when live then o.phase else 'idle' end, case when live then o.subject else '' end, case when live then o.since end, case when live then o.until_at end,
    case when live then o.music else '' end, case when live then o.dream else '' end,
    case when live then o.streak else 0 end, case when live then o.hours else 0 end, case when live then o.nsess else 0 end);
  return case when v_solo then 'ok_solo' else 'ok' end;
end $$;

-- 選んだ席に座る（前からある関数）。部屋の移動が多すぎるときは 'limit'
create or replace function public.claim_seat(p_room text, p_seat int, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r text;
begin
  if uid is null then return 'not_signed_in'; end if;
  if not exists (select 1 from rooms where id = p_room) then return 'no_room'; end if;
  if not _here(uid, p_room) then return 'limit'; end if;
  r := _take_seat(uid, p_room, p_seat, p_solo, p_name, p_color);
  perform _tidy();
  return r;
end $$;

-- 部屋に入って、席もいっしょに取る。
--   p_n: 部屋の番号（なし=おまかせ。同じ場所にもういるときはその部屋）/ p_seat: 座りたい席（なし=立ったまま入る）
-- 席をたのんだ人には、かならず席を用意する: その部屋に座れる席がなければ（ひとり札で空けてある席ばかりのときも）次の部屋、なければ新しい部屋。
-- 返すもの: res 'ok' | 'not_signed_in' | 'unknown_map' | 'limit' | 'elsewhere'（席をたのまず、同じ人の集中・休けいが別の画面で続いている。何も書かない）、room、n、seat（座れたときだけ）、solo、
--   moved（たのんだ席に座れなくて、次の空いている席に座った）、note 'full' | 'too_far'（番号の部屋に入れず、おまかせにした）
create or replace function public.enter_room(p_map text, p_n int default null, p_seat int default null, p_solo boolean default false,
  p_name text default null, p_color text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid text; note text; s int; r text; mv boolean := false; sit boolean := coalesce(p_seat, -1) >= 0;
begin
  if uid is null then return jsonb_build_object('res', 'not_signed_in'); end if;
  if not exists (select 1 from maps where id = p_map) then return jsonb_build_object('res', 'unknown_map'); end if;
  -- 立ったまま入るだけなら、同じ人が別の画面で集中・休けいしている席はそのまま残す（席をたのんだときは、その席に移る）
  if not sit then
    select room_id into rid from seat_claims where user_id = uid and phase <> 'idle' and expires_at > now();
    if found then return jsonb_build_object('res', 'elsewhere', 'room', rid); end if;
  end if;
  for i in 1..8 loop
    -- 待っているあいだに部屋がうまったら、選び直す。2回目からは場所ごとに1人ずつ（同時に来たクラス全員が席に着けるように）。
    -- 部屋の順番待ちは、下のかたまりを取り消すと放される。だから、いつも「場所 → 部屋」の順に待つ
    if i > 1 then perform pg_advisory_xact_lock(hashtext('rooms:' || p_map)); end if;
    begin
      rid := null;
      if p_n is not null and note is null then
        rid := _pick_room_n(p_map, p_n, uid);
        if rid in ('full', 'too_far') then note := rid; rid := null;
        elsif sit and _free_seat(p_map, rid, uid, p_seat, p_solo) is null then note := 'full'; rid := null; end if;
      elsif p_n is null then
        -- 読み込み直しても同じ部屋にもどる（座れる席があれば）
        select x.id into rid from (
            select r1.id, r1.n, 1 as o from seat_claims c join rooms r1 on r1.id = c.room_id where c.user_id = uid and c.expires_at > now() and r1.map_id = p_map
            union all select r2.id, r2.n, 2 from room_now w join rooms r2 on r2.id = w.room_id where w.user_id = uid and w.at > now() - interval '3 hours' and r2.map_id = p_map) x
          where (select count(*) from seat_claims c where c.room_id = x.id and c.expires_at > now() and c.user_id <> uid) < (select capacity from maps where id = p_map)
            and (not sit or _free_seat(p_map, x.id, uid, p_seat, p_solo) is not null)
          order by x.o limit 1;
      end if;
      if rid is null then rid := _pick_room(p_map, uid); end if;
      if not _here(uid, rid) then return jsonb_build_object('res', 'limit'); end if;
      perform pg_advisory_xact_lock(hashtext('room:' || rid));
      -- ちがう部屋の席は空ける
      delete from seat_claims where user_id = uid and room_id <> rid;
      if sit then
        s := _free_seat(p_map, rid, uid, p_seat, p_solo);
        if s is not null then r := _take_seat(uid, rid, s, p_solo, p_name, p_color); mv := s <> p_seat;
        elsif i < 8 then raise exception using errcode = 'FF001', message = 'no free seat'; end if;
      end if;
      exit;
    exception when sqlstate 'FF001' then
      if p_n is not null and note is null then note := 'full'; end if;
    end;
  end loop;
  perform _tidy();
  return jsonb_strip_nulls(jsonb_build_object('res', 'ok', 'room', rid, 'n', (select n from rooms where id = rid),
    'seat', (select seat from seat_claims where user_id = uid and room_id = rid and expires_at > now()),
    'solo', (select solo from seat_claims where user_id = uid and room_id = rid and expires_at > now()), 'moved', mv, 'note', note));
end $$;

-- ---------- 5. 席を保つ ----------
-- 自分の様子を書く。見た目が変わるときだけ部屋の順番待ちをする（変わった順番と番号の順番をそろえるため）。
-- p_left（終わるまでの秒数）と p_ago（始まってからの秒数）は「秒の長さ」なので、端末の時計がずれていても正しい。
-- 席が残る長さ: 集中・模試は予定の終わり+2分（4時間先まで）。終わりを決めない集中は60分（連絡のたびにのびる）。
--   休けいは60分まで、一時停止は10分まで、いっせいスタート待ちは35分まで。idle は最後の連絡から90秒。
-- 返すもの: 'ok' / 'ok_solo' / 'no_seat'
create or replace function public._touch(p_uid uuid, p_lease boolean, p_phase text, p_subject text, p_ago int, p_left int, p_solo boolean, p_name text, p_color text, p_music text)
returns text language plpgsql security definer set search_path = public as $$
declare c seat_claims; n seat_claims; ph text; sj text; nm text; nb int[]; w timestamptz; dflt int; cap int;
begin
  select * into c from seat_claims where user_id = p_uid;
  if not found then return 'no_seat'; end if;
  ph := case when p_phase in ('idle', 'focus', 'paused', 'break', 'exam', 'wait') then p_phase end;
  -- 言葉は変わったときだけ調べる。だめなら前のまま
  sj := left(p_subject, 16);
  if sj <> c.subject and _chat_ng(sj) then sj := null; end if;
  nm := left(p_name, 12);
  if nm <> c.name and _chat_ng(nm) then nm := null; end if;
  for i in 1..2 loop
    n := c;
    n.subject := coalesce(sj, c.subject);
    n.name := coalesce(nm, c.name);
    n.color := case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else c.color end;
    n.solo := coalesce(p_solo, c.solo);
    n.music := case when p_music is null then c.music when p_music in ('lofi', 'piano', 'chip', 'rain', 'off') then p_music else '' end;
    if ph is not null then
      n.phase := ph;
      -- 数秒のずれは「変わった」とみなさない
      w := case when p_ago is not null then now() - make_interval(secs => least(greatest(p_ago, 0), 86400)) end;
      n.since := case when ph = 'idle' then null when c.since is not null and abs(extract(epoch from w - c.since)) < 5 then c.since else w end;
      if not p_lease then n.until_at := case when ph = c.phase then c.until_at end;
      elsif ph = 'idle' then n.until_at := null;
      elsif ph in ('focus', 'exam') and p_left is null then
        if c.until_at is null or c.until_at not between now() + interval '50 minutes' and now() + interval '61 minutes' then n.until_at := now() + interval '60 minutes'; end if;
      else
        cap := case ph when 'break' then 3600 when 'paused' then 600 when 'wait' then 2100 else 14400 end;
        dflt := case ph when 'break' then 900 when 'paused' then 300 else 1800 end;
        if p_left is null and ph = c.phase and c.until_at is not null then null;   -- 予定を送ってこない休けいは、最初に決めた長さのまま
        else
          w := now() + make_interval(secs => least(greatest(coalesce(p_left, dflt), 0), cap));
          -- 予定の時間をすぎて画面を開いたままのときも、終わりの時刻は動かさない
          if c.until_at is null or not (abs(extract(epoch from w - c.until_at)) < 5 or (ph = c.phase and p_left <= 0 and c.until_at <= now())) then n.until_at := w; end if;
        end if;
      end if;
    end if;
    exit when i = 2 or (c.expires_at > now() and (n.solo, n.phase, n.name, n.color, n.subject, n.since, n.until_at)
      is not distinct from (c.solo, c.phase, c.name, c.color, c.subject, c.since, c.until_at));
    perform pg_advisory_xact_lock(hashtext('room:' || c.room_id));
    select * into c from seat_claims where user_id = p_uid;
    if not found then return 'no_seat'; end if;
  end loop;
  -- ひとり札は、両どなりが空いているときだけ立てられる
  if n.solo and (not c.solo or c.expires_at <= now()) then
    select l.neighbors into nb from rooms r join seat_layout l on l.map_id = r.map_id and l.seat = c.seat where r.id = c.room_id;
    if exists (select 1 from seat_claims where room_id = c.room_id and user_id <> p_uid and seat = any (nb) and expires_at > now()) then n.solo := false; end if;
  end if;
  -- 5秒以内に連絡があって何も変わらないときは書かない
  if c.updated_at < now() - interval '5 seconds' or (n.solo, n.phase, n.name, n.color, n.subject, n.since, n.until_at, n.music)
      is distinct from (c.solo, c.phase, c.name, c.color, c.subject, c.since, c.until_at, c.music) then
    update seat_claims set solo = n.solo, phase = n.phase, name = n.name, color = n.color, subject = n.subject, since = n.since, until_at = n.until_at,
      music = n.music, updated_at = now() where user_id = p_uid;
    if not found then return 'no_seat'; end if;
  end if;
  return case when n.solo then 'ok_solo' else 'ok' end;
end $$;

-- 前からある関数（今までのアプリが30秒ごとに呼ぶ）。予定の終わりは送られてこないので、席は最後の連絡から90秒
create or replace function public.heartbeat(p_phase text, p_subject text, p_since timestamptz, p_solo boolean, p_name text, p_color text)
returns text language sql security definer set search_path = public as $$
  select _touch(auth.uid(), false, p_phase, coalesce(p_subject, ''),
    case when p_since is not null then least(greatest(extract(epoch from now() - p_since), 0), 86400)::int end, null, coalesce(p_solo, false), p_name, p_color, null);
$$;

-- ---------- 6. tick: 1回の呼び出しで全部 ----------
-- 送るもの（どれも省略できる）:
--   p_room 自分がいるつもりの部屋（なし=町にいる。席にはさわらない）/ p_rev 前にもらった rev（はじめて・部屋を移ったあとは 0）
--   p_msg 前にもらった最後のチャットの番号（なし=チャットは読まない）/ p_gift 前にもらった最後の贈り物の番号（そこまでを「受け取った」にする）
--   p_phase, p_subject, p_ago, p_left, p_solo, p_name, p_color, p_music 自分の様子（なし=前のまま）
--   p_scope true=文字がだれに届くかも返す（チャットを開いているとき）
-- 返すもの（空のものは入れない）:
--   now サーバーの時刻（ミリ秒）/ gifts 新しい贈り物 / req 返事を待っている友だち申請の数
--   res 'ok' / 'no_seat'（部屋にはいるが座っていない）/ 'no_room'（入り直しが必要）/ 'elsewhere'（同じ人が別の部屋にいる。何も書かない。そこで座っていれば seat も）
--   room, seat, solo, rev, all（true=全員分。手元の一覧を入れかえる）, seats 自分以外が座っている席の番号の全部, people 変わった人だけ, chat 新しい発言,
--   scope 文字を送れるか・だれに届くか（schema11.sql の chat_scope の答えをそのまま）
drop function if exists public.tick(text, bigint, bigint, bigint, text, text, int, int, boolean, text, text, text); -- p_scope のない形が残っていると、どちらを呼ぶか決まらない
create or replace function public.tick(p_room text default null, p_rev bigint default 0, p_msg bigint default null, p_gift bigint default null,
  p_phase text default null, p_subject text default null, p_ago int default null, p_left int default null,
  p_solo boolean default null, p_name text default null, p_color text default null, p_music text default null, p_scope boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); out jsonb; here text; res text; c record; pp jsonb; ss jsonb; rv bigint; ct jsonb; sc jsonb; r0 bigint := greatest(coalesce(p_rev, 0), 0);
begin
  if uid is null then return jsonb_build_object('res', 'not_signed_in'); end if;
  if p_gift is not null then update gifts set seen = true where receiver = uid and not seen and id <= p_gift; end if;
  out := jsonb_build_object('now', floor(extract(epoch from now()) * 1000)::bigint,
    'req', (select count(*) from friendships where status = 'pending' and requested_by <> uid and (a = uid or b = uid)),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.id) from (
      select x.id, coalesce(p.name, '') as name from gifts x left join profiles p on p.user_id = x.sender
      where x.receiver = uid and not x.seen and x.id > coalesce(p_gift, 0) and not _blocked(x.sender, uid) order by x.id limit 20) g));
  if p_room is null then return jsonb_strip_nulls(out || jsonb_build_object('res', 'ok')); end if;

  select room_id into here from seat_claims where user_id = uid and expires_at > now();
  if here is null then select room_id into here from room_now where user_id = uid and at > now() - interval '3 hours'; end if;
  if here is null then return jsonb_strip_nulls(out || jsonb_build_object('res', 'no_room')); end if;
  if here <> p_room then return jsonb_strip_nulls(out || jsonb_build_object('res', 'elsewhere', 'room', here,
    'seat', (select seat from seat_claims where user_id = uid and expires_at > now()))); end if;
  perform _here(uid, here);

  -- 時間切れでも、まだ片付けられていない自分の席はそのまま使える（別の部屋に残った古い席は使わない）
  if exists (select 1 from seat_claims where user_id = uid and room_id = here) then
    res := _touch(uid, true, p_phase, p_subject, p_ago, p_left, p_solo, p_name, p_color, p_music);
  else res := 'no_seat'; end if;
  select seat, solo into c from seat_claims where user_id = uid and room_id = here and expires_at > now();
  if not found then res := 'no_seat'; end if;

  -- 部屋の人: 席の番号は全部、くわしいことは変わった人だけ。ブロックの関係（どちらからでも）の人は、席がうまっていることだけ
  with live as materialized (
    select * from seat_claims s where s.room_id = here and s.user_id <> uid and s.expires_at > now()
  )
  select (select jsonb_agg(l.seat order by l.seat) from live l), (select max(l.rev) from live l),
    (select jsonb_agg(case when _blocked(l.user_id, uid) then jsonb_build_object('seat', l.seat, 'hidden', true)
      else jsonb_build_object('t', l.tok, 'seat', l.seat, 'name', l.name, 'color', l.color, 'phase', l.phase, 'subject', nullif(l.subject, ''), 'cc', nullif(l.country, ''),
        'solo', nullif(l.solo, false), 'friend', nullif(_friends(l.user_id, uid), false),
        'since', floor(extract(epoch from l.since) * 1000)::bigint, 'until', floor(extract(epoch from l.until_at) * 1000)::bigint) end order by l.seat)
      from live l where l.rev > r0)
  into ss, rv, pp;

  -- チャット: いま席に座っている人だけ。だれがどの発言を読めるか・名前を出してよいかは schema11.sql の _chat_rows と chat_scope が決める。
  -- ここで足すのは、部屋の中だけの番号 t だけ（通報やブロックのボタン用）
  if res <> 'no_seat' and _chat_ok(uid) then
    if p_msg is not null then
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 't', case when not r.mine then coalesce(s.tok, v.tok) end, 'name', r.name, 'kind', r.kind, 'body', r.body,
          'mine', nullif(r.mine, false), 'at', floor(extract(epoch from r.created_at) * 1000)::bigint) order by r.id), '[]') into ct
        from _chat_rows(uid, here, p_msg) r
          left join seat_claims s on s.user_id = r.user_id and s.room_id = here
          left join seat_visits v on v.user_id = r.user_id and v.room_id = here;
    end if;
    if p_scope then sc := chat_scope(here); end if;
  end if;
  perform _tidy();
  return jsonb_strip_nulls(out || jsonb_build_object('res', case when res = 'no_seat' then res else 'ok' end, 'room', here, 'seat', c.seat, 'solo', c.solo,
    'rev', greatest(coalesce(rv, 0), r0), 'all', nullif(r0 = 0, false), 'seats', coalesce(ss, '[]'), 'people', pp, 'chat', ct, 'scope', sc));
end $$;

-- ブロックしたとき・友だちになったときは、同じ部屋にいる2人の様子をもう一度送る（相手の見え方が変わるため）
create or replace function public._pair_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare x uuid; y uuid; rid text; j jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if tg_table_name = 'blocks' then x := j->>'blocker'; y := j->>'blocked';
  elsif j->>'status' = 'accepted' then x := j->>'a'; y := j->>'b';
  else return null; end if;
  select p.room_id into rid from seat_claims p join seat_claims q on q.room_id = p.room_id where p.user_id = x and q.user_id = y;
  if rid is not null then
    perform pg_advisory_xact_lock(hashtext('room:' || rid));
    update seat_claims set rev = nextval('seat_rev') where user_id in (x, y) and room_id = rid;
  end if;
  return null;
end $$;
drop trigger if exists blocks_changed on public.blocks;
create trigger blocks_changed after insert or delete on public.blocks for each row execute function public._pair_changed();
drop trigger if exists friends_changed on public.friendships;
create trigger friends_changed after insert or update or delete on public.friendships for each row execute function public._pair_changed();

-- ---------- 7. 人数（数字だけ） ----------
-- maps 場所ごと / rooms 部屋ごと / focus いま集中している人 / wait いっせいスタートを待っている人 / today 今日その場所で5分以上勉強した人（朝4時から）。
-- 0 の場所は入れない。10秒に1回だけ数えて、あとは作り置きを返す
create or replace function public.room_counts() returns jsonb
language plpgsql security definer set search_path = public as $$
declare s record; b jsonb;
begin
  if auth.uid() is null then return null; end if;
  select at, body into s from server_state where key = 'counts';
  if s.body is not null and s.at > now() - interval '10 seconds' then return s.body; end if;
  perform 1 from server_state where key = 'counts' for update skip locked;
  if not found and s.body is not null then return s.body; end if;
  with live as materialized (
    select c.room_id, r.map_id, c.user_id, c.phase, c.since from seat_claims c join rooms r on r.id = c.room_id where c.expires_at > now()
  ), t as (
    select map_id, user_id from room_days where day = _study_day(now())
    union select map_id, user_id from live where phase in ('focus', 'exam') and since <= now() - interval '5 minutes'
  )
  select jsonb_build_object('at', floor(extract(epoch from now()) * 1000)::bigint,
    'maps', coalesce((select jsonb_object_agg(map_id, n) from (select map_id, count(*) n from live group by map_id) x), '{}'),
    'rooms', coalesce((select jsonb_object_agg(room_id, n) from (select room_id, count(*) n from live group by room_id) x), '{}'),
    'focus', (select count(*) from live where phase in ('focus', 'exam')),
    'wait', (select count(*) from live where phase = 'wait'),
    'today', coalesce((select jsonb_object_agg(map_id, n) from (select map_id, count(*) n from t group by map_id) x), '{}')) into b;
  update server_state set at = now(), body = b where key = 'counts';
  perform _tidy();
  return b;
end $$;

-- ---------- 8. 同じ部屋の人に対してすること（部屋の中だけの番号 t で呼ぶ） ----------
-- 番号の人を探す。呼んだ人が同じ部屋にいる（3時間以内にいた）ときだけ見つかる。席を立った人も3時間は見つかる
create or replace function public._by_token(p_uid uuid, p_tok text) returns uuid
language sql stable security definer set search_path = public as $$
  select x.user_id from (
    select user_id, room_id from seat_claims where tok = p_tok
    union all select user_id, room_id from seat_visits where tok = p_tok and left_at > now() - interval '3 hours') x
  where p_uid is not null and p_tok is not null and x.user_id <> p_uid and (_in_room(p_uid, x.room_id) or _was_in_room(p_uid, x.room_id)) limit 1;
$$;

-- カード: いま同じ部屋に座っている人だけ。いない・ブロックの関係・1時間240回をこえた → null
-- @ID は友だちのときだけ入れる。asked = 友だち申請の返事待ち（どちらからでも）
create or replace function public.seat_card(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null or not _rate(uid, 'seat_card', 240, 3600) then return null; end if;
  o := _by_token(uid, p_tok);
  if o is null or _blocked(o, uid) then return null; end if;
  return (select jsonb_build_object('t', c.tok, 'name', c.name, 'color', c.color, 'handle', case when _friends(o, uid) then coalesce(p.handle, '') else '' end, 'cc', c.country, 'music', c.music,
      'dream', c.dream, 'streak', c.streak, 'hours', c.hours, 'nsess', c.nsess, 'friend', _friends(o, uid),
      'asked', exists (select 1 from friendships f where f.a = least(o, uid) and f.b = greatest(o, uid) and f.status = 'pending'))
    from seat_claims c left join profiles p on p.user_id = c.user_id where c.user_id = o and c.tok = p_tok and c.expires_at > now() and _in_room(uid, c.room_id));
end $$;

-- 友だち申請を、部屋の人の番号で送る（@ID を知らなくてよい）。決まりも答えも request_friend と同じ
create or replace function public.friend_by(p_tok text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid := _by_token(auth.uid(), p_tok);
begin
  if uid is null then return 'not_signed_in'; end if;
  return request_friend((select handle from profiles where user_id = o));
end $$;

-- 灯りを贈る: 'ok' / 'limit' / 'no'（schema6.sql の send_gift と同じ決まり）。友だちか、いま同じ部屋に座っている人にだけ
create or replace function public.send_gift(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_user is null or p_user = uid then return 'no'; end if;
  if _blocked(uid, p_user) then return 'no'; end if;
  if not exists (select 1 from seat_claims c where c.user_id = p_user and c.expires_at > now() and (_friends(uid, p_user) or _in_room(uid, c.room_id))) then return 'no'; end if;
  -- 同じ人が同時に2回押しても1回だけにする
  perform pg_advisory_xact_lock(hashtext('gift:' || uid));
  if exists (select 1 from gifts where sender = uid and receiver = p_user and created_at > now() - interval '20 hours') then return 'limit'; end if;
  if (select count(*) from gifts where sender = uid and created_at > now() - interval '1 day') >= 30 then return 'limit'; end if;
  insert into gifts (sender, receiver) values (uid, p_user);
  return 'ok';
end $$;
create or replace function public.gift_to(p_tok text) returns text
language sql security definer set search_path = public as $$
  select send_gift(_by_token(auth.uid(), p_tok));
$$;

-- ブロックする。p_tok=部屋の人の番号、または p_msg=チャットの発言の番号（番号のない発言用）。'ok' / 'none' / 'limit'（1時間60回まで）
create or replace function public.block_by(p_tok text default null, p_msg bigint default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null then return 'none'; end if;
  if not _rate(uid, 'block_by', 60, 3600) then return 'limit'; end if;
  o := _by_token(uid, p_tok);
  if o is null and p_msg is not null then
    select m.user_id into o from room_messages m where m.id = p_msg and _chat_sees(uid, m.user_id, m.kind, m.shown_to) and (_in_room(uid, m.room_id) or _was_in_room(uid, m.room_id));
  end if;
  if o is null or o = uid then return 'none'; end if;
  delete from friendships where a = least(uid, o) and b = greatest(uid, o);
  insert into blocks (blocker, blocked) values (uid, o) on conflict do nothing;
  return 'ok';
end $$;

-- ---------- 9. 前からある関数を「席が残っているか」にそろえる ----------
create or replace function public.handle_of(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not _rate(auth.uid(), 'handle_of', 120, 3600) then return null; end if;
  return (select p.handle from profiles p
    where p.user_id = p_user and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid())
      and exists (select 1 from seat_claims c where c.user_id = p_user and c.expires_at > now()));
end $$;

-- user_id は、友だちになった人の分だけ（申請中の相手の番号は入れない）
create or replace function public.list_friends()
returns table (user_id uuid, handle text, name text, color text, country text, state text, room_id text, map_id text, phase text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select case when f.status = 'accepted' then o.user_id end, o.handle, o.name, o.color, o.country,
    case when f.status = 'accepted' then 'friend' when f.requested_by = auth.uid() then 'sent' else 'received' end,
    case when f.status = 'accepted' then c.room_id end,
    case when f.status = 'accepted' then r.map_id end,
    case when f.status = 'accepted' then case c.phase when 'exam' then 'focus' when 'paused' then 'break' when 'wait' then 'idle' else c.phase end end,
    case when f.status = 'accepted' then c.since end
  from friendships f
  join profiles o on o.user_id = case when f.a = auth.uid() then f.b else f.a end
  left join seat_claims c on c.user_id = o.user_id and c.expires_at > now()
  left join rooms r on r.id = c.room_id
  where (f.a = auth.uid() or f.b = auth.uid())
  order by (f.status = 'pending' and f.requested_by <> auth.uid()) desc, (c.user_id is not null) desc, o.name;
$$;

create or replace function public.my_groups()
returns table (id bigint, name text, purpose text, is_public boolean, code text, members int, mine boolean, studying int, next_title text, next_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.purpose, g.is_public, g.code,
    (select count(*)::int from group_members m where m.group_id = g.id),
    g.owner = auth.uid(),
    (select count(*)::int from group_members m join seat_claims s on s.user_id = m.user_id
      where m.group_id = g.id and m.user_id <> auth.uid() and s.phase in ('focus', 'exam') and s.expires_at > now() and not _blocked(m.user_id, auth.uid())),
    np.title, np.starts_at
  from groups g join group_members me on me.group_id = g.id and me.user_id = auth.uid()
  left join lateral (select p.title, p.starts_at from group_plans p where p.group_id = g.id
    and p.starts_at + make_interval(mins => p.minutes) > now() order by p.starts_at limit 1) np on true
  order by np.starts_at nulls last, me.joined_at desc;
$$;

create or replace function public.group_detail(p_id bigint)
returns json language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); g groups;
begin
  select * into g from groups where id = p_id;
  if uid is null or g.id is null or not _gmember(p_id, uid) then return null; end if;
  return json_build_object(
    'id', g.id, 'name', g.name, 'purpose', g.purpose, 'is_public', g.is_public, 'code', g.code, 'mine', g.owner = uid,
    'members', coalesce((select json_agg(x order by x.owner desc, x.studying desc, x.joined_at) from (
      select coalesce(p.name, '') as name, coalesce(p.handle, '') as handle, m.user_id = uid as me, m.user_id = g.owner as owner,
        coalesce(s.phase in ('focus', 'exam'), false) as studying, r.map_id, m.joined_at
      from group_members m left join profiles p on p.user_id = m.user_id
      left join seat_claims s on s.user_id = m.user_id and s.expires_at > now() left join rooms r on r.id = s.room_id
      where m.group_id = p_id and not _blocked(m.user_id, uid)) x), '[]'::json),
    'plans', coalesce((select json_agg(y order by y.starts_at) from (
      select gp.id, gp.title, gp.map_id, gp.starts_at, gp.minutes, gp.created_by = uid as mine,
        exists (select 1 from group_plan_members pm where pm.plan_id = gp.id and pm.user_id = uid) as joined,
        (select count(*)::int from group_plan_members pm where pm.plan_id = gp.id) as n
      from group_plans gp where gp.group_id = p_id and gp.starts_at + make_interval(mins => gp.minutes) > now()
      order by gp.starts_at limit 20) y), '[]'::json));
end $$;

-- ---------- 10. 勉強時間の重なり ----------
-- 同じ人の別の記録（数えているもの）と1分より長く重なる記録は、保存するが印をつけて、ランキングに数えない。
-- schema11.sql の session_guard のあとに動く（トリガーは名前の順に動く）
alter table public.sessions add column if not exists overlap boolean not null default false;
create or replace function public._session_overlap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.overlap := exists (select 1 from sessions s where s.user_id = new.user_id and s.id <> new.id and not s.overlap
    and s.started_at > new.started_at - interval '2 days' and s.started_at < new.ended_at and s.ended_at > new.started_at
    and least(s.ended_at, new.ended_at) - greatest(s.started_at, new.started_at) > interval '1 minute');
  return new;
end $$;
drop trigger if exists session_overlap on public.sessions;
create trigger session_overlap before insert on public.sessions for each row execute function public._session_overlap();

create or replace function public.friends_month()
returns table (name text, handle text, minutes int, me boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select auth.uid() as u
    union select case when a = auth.uid() then b else a end from friendships where status = 'accepted' and (a = auth.uid() or b = auth.uid())
  )
  select coalesce(p.name, ''), coalesce(p.handle, ''), coalesce(sum(s.minutes), 0)::int, f.u = auth.uid()
  from f left join profiles p on p.user_id = f.u
  left join sessions s on s.user_id = f.u and s.started_at >= date_trunc('month', now()) and s.created_at <= s.ended_at + interval '3 days' and not s.overlap
  where auth.uid() is not null and not _blocked(f.u, auth.uid())
  group by f.u, p.name, p.handle order by 3 desc, 2 limit 50;
$$;

-- ---------- 権限 ----------
-- 前からある関数は、前からの権限のまま（ここでは配り直さない。schema12b.sql で閉じたものを開けないため）
revoke all on table public.room_now, public.room_days, public.server_state from public, anon, authenticated;
revoke all on sequence public.seat_rev from public, anon, authenticated;
revoke all on function public._study_day(timestamptz), public._studied(uuid, text, text, timestamptz, timestamptz), public._seat_stamp(), public._seat_left(), public._tidy(), public._sweep(text),
  public._here(uuid, text), public._in_room(uuid, text), public._free_seat(text, text, uuid, int, boolean), public._pick_room(text, uuid), public._pick_room_n(text, int, uuid), public._take_seat(uuid, text, int, boolean, text, text),
  public._touch(uuid, boolean, text, text, int, int, boolean, text, text, text), public._pair_changed(), public._by_token(uuid, text), public._session_overlap() from public, anon, authenticated;
revoke all on function public.enter_room(text, int, int, boolean, text, text), public.tick(text, bigint, bigint, bigint, text, text, int, int, boolean, text, text, text, boolean),
  public.room_counts(), public.seat_card(text), public.gift_to(text), public.friend_by(text), public.block_by(text, bigint) from public, anon;
grant execute on function public.enter_room(text, int, int, boolean, text, text), public.tick(text, bigint, bigint, bigint, text, text, int, int, boolean, text, text, text, boolean),
  public.room_counts(), public.seat_card(text), public.gift_to(text), public.friend_by(text), public.block_by(text, bigint) to authenticated;

-- ==================== schema12b.sql ====================
-- Focusfamily 第12段階のしあげ: 席の表を直接読む入口を閉じる
-- いつ実行するか: 新しいアプリ（schema12.sql の関数を使う版）が公開されて、1日以上たってから。SQL Editor で丸ごと1回。何度実行しても壊れない。
--   先に実行すると、前のアプリを開いたままの人には部屋のほかの人が見えなくなる（読み込み直すと直る）。
-- 実行したあとは、部屋の人の様子は tick（自分がいる部屋だけ）、人数は room_counts（数字だけ）で受け取る。

do $$ begin
  if to_regprocedure('public.tick(text,bigint,bigint,bigint,text,text,int,int,boolean,text,text,text,boolean)') is null then
    raise exception '先に schema12.sql を実行してください（何も変わっていません）';
  end if;
  -- schema13.sql のあと: もう閉じてあれば何もしないで止まる。まだなら、閉じたことを schema13.sql のために残して続ける
  if to_regprocedure('public.report_user(text,text,text,bigint)') is not null then
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'seat_claims' and policyname = 'read claims') then
      raise exception 'もう閉じてあります。することはありません（何も変わっていません）';
    end if;
    insert into public.schema_done (key) values ('seats_closed') on conflict do nothing;
  end if;
end $$;

drop policy if exists "read claims" on public.seat_claims;

-- 席の表の変わったことを全員に送るのをやめる（tick が部屋ごとに返す）
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'seat_claims') then
    alter publication supabase_realtime drop table public.seat_claims;
  end if;
end $$;
alter table public.seat_claims replica identity default;

-- 新しいアプリが使わない関数（チャットは tick、カードは seat_card）
revoke all on function public.room_messages_since(text, bigint), public.handle_of(uuid) from public, anon, authenticated;

-- ==================== schema13.sql ====================
-- Focusfamily 第13段階: 安心して使えるように（通報・ブロック・13歳未満を守るしくみ・友だち申請・グループ・利用停止・片付け・データを消す・書き出す・機種変更）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema12.sql のあと。schema12b.sql は、使っていれば先に）。何度実行しても壊れない。
-- いちばん下に「できました」と出たら終わり。書き換えるところはない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema13.sql の順で実行する（schema12.sql はいらない。実行しても止まる）。
-- 前のアプリもこのファイルを実行したあとそのまま動く（前からある関数の名前・引数・返す列は変えていない。新しい返事は、前のアプリが知っている返事に直して返す）。
--
-- 決まり:
--   ・13歳以上かどうかは「はい・いいえ」だけを残す（前と同じ）。まだ答えていない人は、13歳未満と同じあつかい。
--   ・友だち申請が届くのは、自分の招待リンクを開いた人・@IDを入力した人・同じグループ（招待コードで入る）の人から。
--     13歳未満と、まだ答えていない人には、自分の招待リンク（鍵つき。my_link が作る）を開いた人からだけ。おたがいに相手の@IDを入力したときは、その場で友だちになる。
--     送った人への返事と「申請中」の表示は、だれに送っても同じ（相手の年れいはわからない）。相手が「13歳以上」と答えたら、その申請は届く。
--     部屋の知らない人からの申請は、「知らない人からの申請を受けとる」を自分でオンにした人（13歳以上）だけに届く。
--   ・友だちに見えるのは「勉強中」だけ。どの部屋かは、本人がオンにしたときだけ。
--   ・夢と、自分で作った科目の名前は、友だちと同じグループ（招待コードで入る）の人にだけ見える。
--   ・ブロックすると、どの画面でもおたがいに見えなくなる。いつでもやめられる。
--   ・だれでも入れるグループ（公開）は、13歳以上と答えた人だけ。招待コードで入るときも同じ。
--   ・利用停止は 7日 → 30日 → ずっと。チャット・友だち申請・灯りを贈る・グループを作る・グループに入る・グループの予定を作る、の全部が止まる。
--   ・残す長さ: チャットは30日、通報された発言と通報は180日、使い方の数字は13か月、感想は12か月、終わった約束は7日、受け取った灯りは90日。
--     データを消した人の記録は、文と理由だけを残す（名前・@ID・夢・科目は、消したときに空にする）。
--     時計のしくみは使わず、だれかがアプリを使うたびに少しずつ片付ける（_clean_step）。
--   ・勉強のメモ・感想の名前・国は、送られてきても残さない。13歳未満と答えた人の使い方の数字も残さない。
--   ・「死にたい」のような言葉は、チャットにも名前にも残さない。文字を送ったときの返事は 'care'（アプリが相談先のカードを出す）。
--
-- 新しい関数（アプリが使うもの）:
--   my_safety    自分の設定・年れいの答え・利用停止 / set_privacy 設定を変える / carry_ban この端末の利用停止のしるしを知らせる
--   my_link      自分の招待リンクの中身 / open_link 招待リンクを開いた / ask_friend @IDを入力して申請する
--   report_user  人を通報する / group_report グループを通報する / my_blocks ブロックした人 / unblock ブロックをやめる
--   change_handle @ID を変える（1週間に3つまで）
--   delete_my_account サーバーのデータをすべて消す / my_data サーバーにある自分のデータを書き出す
--   move_start 機種変更のコードを作る / move_take 新しい端末で受け取る / move_finish 引っこしを終える / move_state いまどうなっているか / move_cancel やめる
-- 運営の画面が使うもの（合言葉がいる）: admin_people 人とグループの通報 / admin_person 人への対応 / admin_group グループへの対応
--   / admin_cases 取ってある記録（発言やアカウントが消えたあとも180日残る） / admin_case それへの対応

do $$ begin
  if to_regprocedure('public._by_token(uuid,text)') is null or to_regprocedure('public._chat_rows(uuid,text,bigint)') is null
     or to_regprocedure('public.tick(text,bigint,bigint,bigint,text,text,int,int,boolean,text,text,text,boolean)') is null then
    raise exception '先に schema12.sql を実行してください（何も変わっていません）';
  end if;
end $$;

-- ---------- 1. 表 ----------
-- 1人に1行。ほかの人からは直接見えない。
-- dream 夢（友だちと同じグループの人だけに見せる）/ strangers 知らない人からの申請を受けとる / show_room どの部屋にいるか友だちに見せる / link_key 招待リンクの鍵
create table if not exists public.people (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dream text not null default '' check (char_length(dream) <= 30),
  strangers boolean not null default false,
  show_room boolean not null default false,
  link_key text
);
alter table public.people enable row level security;

-- 友だちになるための道: 'link' その人の招待リンクを、合っている鍵で開いた（7日） / 'typed' その人の@IDを入力したが、まだ相手には届けていない（30日）
create table if not exists public.friend_ways (
  sender uuid not null references auth.users(id) on delete cascade,
  target uuid not null references auth.users(id) on delete cascade,
  how text not null check (how in ('link', 'typed')),
  at timestamptz not null default now(),
  primary key (sender, target, how)
);
create index if not exists friend_ways_target on public.friend_ways (target);
alter table public.friend_ways enable row level security;

-- 使っていた@ID（1週間に変えられる数と、手放した@IDをほかの人がすぐ使えないようにするため。7日で消す）
create table if not exists public.handle_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  handle text not null,
  picked_at timestamptz,
  left_at timestamptz,
  primary key (user_id, handle)
);
create index if not exists handle_log_handle on public.handle_log (handle);
alter table public.handle_log enable row level security;

-- グループから外された人（もう入れない）
create table if not exists public.group_bans (
  group_id bigint not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_bans_user on public.group_bans (user_id);
alter table public.group_bans enable row level security;

-- 利用停止: n 何回目か / until いつまで（'infinity' = ずっと）/ at 決めた時刻 / key 端末に残すしるし（新しく始めても停止が続くように）
create table if not exists public.user_bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  n int not null default 0,
  until timestamptz,
  at timestamptz not null default now(),
  key text not null
);
create index if not exists user_bans_key on public.user_bans (key);
alter table public.user_bans enable row level security;

-- 人の通報。名前・夢などは、通報したときのものを残す（あとで変えられても運営にわかるように）
create table if not exists public.user_reports (
  id bigint generated always as identity primary key,
  target uuid not null references auth.users(id) on delete cascade,
  reporter uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('contact', 'meet', 'words', 'sexual', 'other')),
  place text not null default 'other' check (char_length(place) <= 10),
  room_id text,
  message_id bigint,
  name text not null default '',
  handle text not null default '',
  dream text not null default '',
  subject text not null default '',
  body text not null default '',
  created_at timestamptz not null default now(),
  done text
);
create index if not exists user_reports_target on public.user_reports (target, created_at);
create index if not exists user_reports_reporter on public.user_reports (reporter, created_at);
alter table public.user_reports enable row level security;

-- ブロック: key 一覧で使う番号（本人の番号ではない）/ name ブロックしたときの名前 / handle @IDを知っていてブロックしたときだけ
alter table public.blocks add column if not exists key text;
alter table public.blocks add column if not exists name text not null default '';
alter table public.blocks add column if not exists handle text not null default '';
create index if not exists blocks_blocked on public.blocks (blocked);

-- グループの通報: 理由と、通報したときの名前 / done 運営が見た
alter table public.group_reports add column if not exists reason text not null default 'other';
alter table public.group_reports add column if not exists name text not null default '';
alter table public.group_reports add column if not exists done boolean not null default false;

-- 停止された人がデータを消したあとも残す「端末のしるし」。だれのものかは残さない（でたらめな番号だけ）
create table if not exists public.ban_marks (
  key text primary key,
  n int not null,
  until timestamptz,
  at timestamptz not null default now()
);
alter table public.ban_marks enable row level security;

-- 運営のための記録: 通報された発言・運営が対応した発言・消えたアカウントやグループの通報。元の行が消えるときに写して、180日残す。
-- ref 元の番号（発言・人の通報・グループ） / target だれのことか（その人がデータを消したら、name・handle・夢・科目といっしょに空になる） / acts 運営がしたこと [{at, act}]
create table if not exists public.moderation_cases (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('message', 'person', 'group')),
  ref bigint not null,
  target uuid references auth.users(id) on delete set null,
  name text not null default '',
  handle text not null default '',
  room_id text,
  body text not null default '',
  detail jsonb not null default '{}',
  reports int not null default 0,
  counted int not null default 0,
  reasons text[] not null default '{}',
  said_at timestamptz,
  hidden boolean not null default false,
  reviewed boolean not null default false,
  acts jsonb not null default '[]',
  created_at timestamptz not null default now(),
  delete_at timestamptz not null default now() + interval '180 days',
  unique (kind, ref)
);
create index if not exists moderation_cases_target on public.moderation_cases (target);
create index if not exists moderation_cases_delete on public.moderation_cases (delete_at);
alter table public.moderation_cases enable row level security;

-- 機種変更: 前の端末が作った、暗号にした引っこしの荷物。サーバーは荷物を開けられない（鍵はコードから端末が作る。サーバーに来るのは別の半分だけ）。
-- code_hash 受け取りの合い言葉（元にもどせない形） / taker 受け取りはじめた新しいアカウント / moved_at 引っこしが終わった時刻 / moved_to 引っこし先
create table if not exists public.account_moves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null unique,
  box text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  taker uuid references auth.users(id) on delete set null,
  moved_at timestamptz,
  moved_to uuid references auth.users(id) on delete set null
);
create index if not exists account_moves_taker on public.account_moves (taker);
create index if not exists account_moves_to on public.account_moves (moved_to);
alter table public.account_moves enable row level security;

-- 片付けと「すべて消す」が速く終わるように
create index if not exists rate_hits_bucket on public.rate_hits (bucket);
create index if not exists room_messages_user on public.room_messages (user_id);
create index if not exists message_reports_reporter on public.message_reports (reporter);
create index if not exists gifts_sender on public.gifts (sender);
create index if not exists gifts_receiver_all on public.gifts (receiver);
create index if not exists gifts_at on public.gifts (created_at);
create index if not exists feedback_user on public.feedback (user_id);
create index if not exists profiles_invited on public.profiles (invited_by);
create index if not exists friend_declines_target on public.friend_declines (target);
create index if not exists study_plans_owner on public.study_plans (owner);
create index if not exists study_plans_starts on public.study_plans (starts_at);
create index if not exists plan_members_user on public.plan_members (user_id);
create index if not exists groups_owner on public.groups (owner);
create index if not exists group_plans_creator on public.group_plans (created_by);
create index if not exists group_plans_starts on public.group_plans (starts_at);
create index if not exists group_plan_members_user on public.group_plan_members (user_id);
create index if not exists group_reports_reporter on public.group_reports (reporter);
create index if not exists room_now_room on public.room_now (room_id);

-- ---------- 2. 小さな道具 ----------
-- 機種変更で、別の端末に引っこしたあとのアカウントか（前の端末には「引っこしました」と出す）
create or replace function public._moved(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from account_moves where user_id = p_uid and moved_at is not null);
$$;

-- 13歳以上と答えた人（答えていない人は false）
create or replace function public._grown(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_members where user_id = p_uid and ok);
$$;

-- 利用停止中か
create or replace function public._banned(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_bans where user_id = p_uid and until > now())
      or exists (select 1 from chat_members where user_id = p_uid and banned_until > now());
$$;

-- 部屋の中から友だち申請を送ってよい相手か（同じグループの人か、どちらも13歳以上で、相手が「知らない人からの申請を受けとる」をオンにしている）
create or replace function public._card_ok(p_uid uuid, p_to uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(p_uid <> p_to and not _blocked(p_uid, p_to) and not _banned(p_uid)
    and (_chat_known(p_uid, p_to) or (_grown(p_uid) and _grown(p_to) and exists (select 1 from people where user_id = p_to and strangers))), false);
$$;

-- p_who がどの部屋にいるかを p_viewer に見せてよいか（友だちで、本人がオンにしているとき）
create or replace function public._room_ok(p_who uuid, p_viewer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select _friends(p_who, p_viewer) and exists (select 1 from people where user_id = p_who and show_room);
$$;

-- だれにでも見せてよい科目の名前か（よくある科目だけ。数学Ⅱ・B のような番号は付いていてよい）。tick が1人ずつ呼ぶので、表を使わない・設定も変えない軽い関数にする
create or replace function public._subject_plain(p text) returns boolean
language sql immutable as $$
  select coalesce(btrim(p) ~ ('^(英語|英語（リーディング）|英語（リスニング）|リーディング|リスニング|英単語|英文法|英作文|英会話|数学|算数|国語|現代文|現代の国語|言語文化|古文|漢文|古典|漢字|作文|小論文|理科|物理|物理基礎|化学|化学基礎|生物|生物基礎|地学|地学基礎'
    || '|理科（第[12１２]解答科目）|社会|歴史|歴史総合|日本史|日本史探究|世界史|世界史探究|地理|地理総合|地理探究|公民|公共|倫理|政治・経済|政治経済|政経|現代社会|公共・倫理・政経|地理歴史|地理歴史・公民|地理歴史・公民（第[12１２]解|地理歴史・公民（第[12１２]解答科目）'
    || '|情報|情報Ⅰ|情報[I1]|音楽|美術|書道|技術|家庭科|技術家庭|保健体育|体育|道徳|総合|面接|簿記|TOEIC|TOEFL|英検|漢検|数検|宅建|基本情報|ITパスポート|資格|プログラミング'
    || '|勉強|自習|予習|復習|宿題|課題|暗記|過去問|模試|テスト勉強|受験勉強|読書|その他|休憩)$|^数学(①（数学Ⅰ・A）|②（数学Ⅱ・B・C）|[①②③]|[ ]?[ⅠⅡⅢⅣIVABC123・]{1,6})$'), false);
$$;

-- 自分の月のはじめ: 1日の朝4時（日本時間）
create or replace function public._month_start(p timestamptz) returns timestamptz
language sql immutable set search_path = public as $$
  select (date_trunc('month', (p at time zone 'Asia/Tokyo') - interval '4 hours') + interval '4 hours') at time zone 'Asia/Tokyo';
$$;

create or replace function public._new_gcode() returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  loop
    c := _gcode();
    exit when not exists (select 1 from groups where code = c);
  end loop;
  return c;
end $$;

-- @ID・部屋の中だけの番号のどちらでも、人を1人探す（番号は、同じ部屋にいた人にだけ通じる）
create or replace function public._who(p_uid uuid, p_who text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare w text := lower(btrim(coalesce(p_who, ''))); o uuid;
begin
  if w ~ '^:?[0-9a-f]{12}$' then o := _by_token(p_uid, ltrim(w, ':')); end if;
  if o is null and w ~ '^@?[a-z0-9_]{3,15}$' then select user_id into o from profiles where handle = ltrim(w, '@'); end if;
  return case when o <> p_uid then o end;
end $$;

-- 前のアプリが席の表を直接読むときの決まり: ブロックの関係の人は出てこない
create or replace function public.can_see(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and not _blocked(p_user, auth.uid());
$$;

-- ---------- 3. 利用停止 ----------
-- 7日 → 30日 → ずっと。1日のうちにもう一度押しても、段は進まない。同じしるしの人（新しく始め直した人）もいっしょに止まる
create or replace function public._ban(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b user_bans; k text; v_n int; v_until timestamptz;
begin
  select * into b from user_bans where user_id = p_uid for update;
  if b.until > now() and b.at > now() - interval '1 day' then return; end if;
  k := coalesce(b.key, replace(gen_random_uuid()::text, '-', ''));
  v_n := greatest((select max(x.n) from user_bans x where x.key = k), (select y.n from ban_marks y where y.key = k), 0) + 1;
  v_until := case v_n when 1 then now() + interval '7 days' when 2 then now() + interval '30 days' else 'infinity'::timestamptz end;
  insert into user_bans (user_id, n, until, at, key) values (p_uid, v_n, v_until, now(), k) on conflict (user_id) do nothing;
  update user_bans set n = v_n, until = greatest(until, v_until), at = now() where key = k;
  update ban_marks set n = v_n, until = greatest(until, v_until), at = now() where key = k;
  update chat_members c set banned_until = x.until from user_bans x where x.key = k and c.user_id = x.user_id;
  delete from friendships where status = 'pending' and requested_by in (select user_id from user_bans where key = k);
end $$;

-- 停止をやめる。段も1つもどす
create or replace function public._unban(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select key into k from user_bans where user_id = p_uid;
  update user_bans set n = greatest(n - 1, 0), until = null where key = k and until > now();
  update ban_marks set n = greatest(n - 1, 0), until = null where key = k and until > now();
  update chat_members set banned_until = null where user_id = p_uid or user_id in (select user_id from user_bans where key = k);
end $$;

-- 年れいを答える前に停止された人は、答えたあとも停止のまま
create or replace function public._ban_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.banned_until := greatest(new.banned_until, (select until from user_bans where user_id = new.user_id and until > now()));
  return new;
end $$;
drop trigger if exists ban_follow on public.chat_members;
create trigger ban_follow before insert on public.chat_members for each row execute function public._ban_follow();

-- これまでに停止された人を、1回目として写す
insert into public.user_bans (user_id, n, until, at, key)
  select user_id, 1, banned_until, now() - interval '1 day', replace(gen_random_uuid()::text, '-', '') from public.chat_members where banned_until is not null
  on conflict (user_id) do nothing;

-- 端末に残っている停止のしるしを知らせる（新しく始めたとき、アプリが1回だけ呼ぶ）。'banned' / 'ok'
create or replace function public.carry_ban(p_key text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b record;
begin
  if uid is null or coalesce(p_key, '') !~ '^[0-9a-f]{32}$' or not _rate(uid, 'carry_ban', 20, 3600) then return 'ok'; end if;
  select x.n, x.until, x.at, x.key into b from (select n, until, at, key from user_bans where key = p_key union all select n, until, at, key from ban_marks where key = p_key) x
    order by x.until desc nulls last, x.n desc limit 1;
  if found and b.n > 0 then
    insert into user_bans (user_id, n, until, at, key) values (uid, b.n, b.until, b.at, b.key)
      on conflict (user_id) do update set n = greatest(user_bans.n, excluded.n), until = greatest(user_bans.until, excluded.until), key = excluded.key;
    update chat_members set banned_until = (select until from user_bans where user_id = uid and until > now()) where user_id = uid;
  end if;
  return case when _banned(uid) then 'banned' else 'ok' end;
end $$;

-- ---------- 4. 自分の設定 ----------
-- {age: 'ok' 13歳以上 | 'under' 13歳未満 | 'none' まだ答えていない, strangers, room, blocked ブロックした人の数,
--  ban: {until ミリ秒（ずっとのときは入れない）, forever, n}（停止中だけ）, mark 端末に残すしるし（停止されたことがある人だけ）, moved: true（機種変更で、別の端末に引っこした）}
create or replace function public.my_safety() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); p people; b user_bans;
begin
  if uid is null then return null; end if;
  select * into p from people where user_id = uid;
  select * into b from user_bans where user_id = uid;
  return jsonb_strip_nulls(jsonb_build_object(
    'age', coalesce((select case when ok then 'ok' else 'under' end from chat_members where user_id = uid), 'none'),
    'strangers', coalesce(p.strangers, false) and _grown(uid), 'room', coalesce(p.show_room, false),
    'blocked', (select count(*) from blocks where blocker = uid), 'moved', nullif(_moved(uid), false),
    'mark', case when b.n > 0 then b.key end,
    'ban', case when b.until > now() then jsonb_build_object('n', b.n, 'forever', b.until = 'infinity',
      'until', case when b.until < 'infinity' then floor(extract(epoch from b.until) * 1000)::bigint end) end));
end $$;

-- なし=そのまま。「知らない人からの申請を受けとる」は13歳以上だけがオンにできる。返すものは my_safety と同じ
create or replace function public.set_privacy(p_strangers boolean default null, p_room boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  insert into people (user_id) values (uid) on conflict do nothing;
  update people set strangers = case when p_strangers is null then strangers else p_strangers and _grown(uid) end, show_room = coalesce(p_room, show_room) where user_id = uid;
  return my_safety();
end $$;

-- 夢は席の表ではなく people に置く。席の表に書かれた夢も people に移す（席の表は同じ部屋の人に見えるため）
create or replace function public._seat_dream() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' or new.dream <> '' then
    insert into people (user_id, dream) values (new.user_id, new.dream) on conflict (user_id) do update set dream = excluded.dream;
    new.dream := '';
  end if;
  return new;
end $$;
drop trigger if exists seat_dream on public.seat_claims;
create trigger seat_dream before insert or update of dream on public.seat_claims for each row execute function public._seat_dream();
update public.seat_claims set dream = dream where dream <> '';

-- 夢・連続日数・合計時間・回数（schema11.sql と同じ決まり。夢の置き場所だけがちがう）
create or replace function public.set_profile(p_dream text, p_streak int, p_hours numeric, p_sessions int)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); d text := left(coalesce(p_dream, ''), 30); cur text;
  days int := greatest(1, current_date - date '2026-09-01' + 1); ns int;
begin
  if not exists (select 1 from seat_claims where user_id = uid) then return; end if;
  insert into people (user_id) values (uid) on conflict do nothing;
  select dream into cur from people where user_id = uid;
  -- 使えない言葉のとき、今日もう3つ書いたときは、前の夢のまま
  if d <> cur and not _chat_ng(d) and _label_ok(uid, 'dr', d, 3) then update people set dream = d where user_id = uid; end if;
  ns := least(greatest(coalesce(p_sessions, 0), 0), days * 60);
  update seat_claims set
    streak = least(greatest(coalesce(p_streak, 0), 0), days, ns),
    hours = least(greatest(coalesce(p_hours, 0), 0), days * 16, ns * 10),
    nsess = ns
  where user_id = uid;
end $$;

-- ---------- 5. 友だち申請 ----------
-- 申請の行が入るときの最後の確認（どの関数から入れても効く）
create or replace function public._friend_gate() returns trigger
language plpgsql security definer set search_path = public as $$
declare o uuid := case when new.requested_by = new.a then new.b else new.a end;
begin
  if new.status <> 'pending' then return new; end if;
  if _blocked(new.requested_by, o) or _banned(new.requested_by) then return null; end if;
  if not _grown(o) and not exists (select 1 from friend_ways w where w.sender = new.requested_by and w.target = o and w.how = 'link' and w.at > now() - interval '7 days') then return null; end if;
  return new;
end $$;
drop trigger if exists friend_gate on public.friendships;
create trigger friend_gate before insert on public.friendships for each row execute function public._friend_gate();

-- 申請する。p_card = 部屋の中の人へ（@IDを入力していない）
-- 'sent' / 'accepted' その場で友だちになった / 'already' / 'not_found' / 'self' / 'limit' / 'banned' 利用停止中
-- / 'closed' 部屋の中からは送れない相手（p_card のときだけ）
-- 13歳未満と、まだ答えていない人への申請は friend_ways に置き、本人には届けない。返事はほかの人のときと同じ
create or replace function public._ask(p_uid uuid, p_to uuid, p_card boolean) returns text
language plpgsql security definer set search_path = public as $$
declare x uuid := least(p_uid, p_to); y uuid := greatest(p_uid, p_to); f record;
begin
  if p_uid is null then return 'not_signed_in'; end if;
  if not _rate(p_uid, 'friend_call', 60, 3600) then return 'limit'; end if;
  if _banned(p_uid) then return 'banned'; end if;
  if p_to is null or _blocked(p_to, p_uid) then return 'not_found'; end if;
  if p_to = p_uid then return 'self'; end if;
  if (select count(*) from friendships where a = p_uid or b = p_uid) >= 200 then return 'limit'; end if;
  select * into f from friendships where a = x and b = y;
  if found then
    if f.status = 'accepted' or f.requested_by = p_uid then return 'already'; end if;
    update friendships set status = 'accepted' where a = x and b = y;
    return 'accepted';
  end if;
  if p_card and not _card_ok(p_uid, p_to) then return 'closed'; end if;
  -- 相手が先に、こちらの@IDを入力していた: おたがいに入力したので、その場で友だちになる
  if exists (select 1 from friend_ways where sender = p_to and target = p_uid and how = 'typed' and at > now() - interval '30 days') and not _banned(p_to) then
    insert into friendships (a, b, status, requested_by) values (x, y, 'accepted', p_to) on conflict do nothing;
    delete from friend_ways where (sender = p_uid and target = p_to) or (sender = p_to and target = p_uid);
    return 'accepted';
  end if;
  if not _grown(p_to) and not exists (select 1 from friend_ways where sender = p_uid and target = p_to and how = 'link' and at > now() - interval '7 days') then
    delete from friend_ways where at < now() - interval '30 days' and (sender = p_uid or target = p_uid);
    if exists (select 1 from friend_ways where sender = p_uid and target = p_to and how = 'typed') then return 'already'; end if;
    if not _rate(p_uid, 'friend_req', 20, 86400) then return 'limit'; end if;
    insert into friend_ways (sender, target, how) values (p_uid, p_to, 'typed') on conflict do nothing;
    return 'sent';
  end if;
  if exists (select 1 from friend_declines where sender = p_uid and target = p_to and at > now() - interval '3 days') then return 'sent'; end if;
  if (select count(*) from friendships where status = 'pending' and requested_by <> p_to and (a = p_to or b = p_to)) >= 30 then return 'limit'; end if;
  if not _rate(p_uid, 'friend_req', 20, 86400) then return 'limit'; end if;
  insert into friendships (a, b, status, requested_by) values (x, y, 'pending', p_uid) on conflict do nothing;
  return 'sent';
end $$;

-- 年れいの答えが決まった・変わった・引っこしで1つになったときに、届いている申請とグループを答えに合わせる
--   13歳以上: 待っていた申請を届ける（30件まで）
--   13歳未満・まだ答えていない: 公開グループから出る。13歳未満なら使い方の数字を消す。p_hold = true のときは、招待リンクから来た人のもの以外の申請を friend_ways にもどす
create or replace function public._age_fit(p_uid uuid, p_hold boolean) returns void
language plpgsql security definer set search_path = public as $$
declare k boolean := (select ok from chat_members where user_id = p_uid); g bigint; nxt uuid;
begin
  if k then
    insert into friendships (a, b, status, requested_by)
      select least(w.sender, w.target), greatest(w.sender, w.target), 'pending', w.sender from friend_ways w
        where w.target = p_uid and w.how = 'typed' and w.at > now() - interval '30 days' order by w.at limit 30
      on conflict do nothing;
    delete from friend_ways where target = p_uid and how = 'typed';
    return;
  end if;
  if p_hold then
    with f as (delete from friendships x where x.status = 'pending' and p_uid in (x.a, x.b) and x.requested_by <> p_uid
        and not exists (select 1 from friend_ways w where w.sender = x.requested_by and w.target = p_uid and w.how = 'link' and w.at > now() - interval '7 days') returning x.requested_by)
      insert into friend_ways (sender, target, how) select f.requested_by, p_uid, 'typed' from f on conflict do nothing;
  end if;
  for g in select m.group_id from group_members m join groups x on x.id = m.group_id where m.user_id = p_uid and x.is_public loop
    delete from group_members where group_id = g and user_id = p_uid;
    delete from group_plan_members pm using group_plans p where pm.plan_id = p.id and p.group_id = g and pm.user_id = p_uid;
    delete from group_plans where group_id = g and created_by = p_uid;
    if exists (select 1 from groups where id = g and owner = p_uid) then
      select user_id into nxt from group_members where group_id = g order by _grown(user_id) desc, joined_at limit 1;
      if nxt is null then delete from groups where id = g; else update groups set owner = nxt where id = g; end if;
    end if;
  end loop;
  if k is false then delete from events where user_id = p_uid; end if;
end $$;
create or replace function public._age_now() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform _age_fit(new.user_id, tg_op = 'UPDATE');
  return null;
end $$;
drop trigger if exists age_now on public.chat_members;
create trigger age_now after insert or update of ok on public.chat_members for each row execute function public._age_now();

-- @IDを入力して（または招待リンクから）申請する。返事は _ask のとおり。引っこしたあとの前の端末には 'moved'（下のほかの新しい関数も同じ）
create or replace function public.ask_friend(p_handle text) returns text
language sql security definer set search_path = public as $$
  select case when _moved(auth.uid()) then 'moved' else _ask(auth.uid(), (select user_id from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')), false) end;
$$;

-- 前のアプリの申請。'banned' を知らないので 'limit'（今は申請できません）を返す
create or replace function public.request_friend(p_handle text)
returns text language sql security definer set search_path = public as $$
  select case when r in ('banned', 'moved') then 'limit' else r end from ask_friend(p_handle) r;
$$;

-- 部屋の中の人に、部屋の中だけの番号で申請する。送れない相手は 'not_found'（この人には、いま申請できません）
create or replace function public.friend_by(p_tok text) returns text
language sql security definer set search_path = public as $$
  select case r when 'closed' then 'not_found' when 'banned' then 'limit' else r end from _ask(auth.uid(), _by_token(auth.uid(), p_tok), true) r;
$$;

-- 友だちをやめる・申請をとりけす（@IDで）
create or replace function public.remove_friend(p_handle text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  delete from friendships where a = least(uid, o) and b = greatest(uid, o);
  delete from friend_ways where sender = uid and target = o and how = 'typed';
end $$;

-- 自分の招待リンクの中身: {handle, key}。リンクは ?f=<handle>&k=<key>。p_new = true で鍵を作り直す（前に配ったリンクは、もう開いた人の分も使えなくなる）
create or replace function public.my_link(p_new boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  insert into people (user_id) values (uid) on conflict do nothing;
  update people set link_key = left(replace(gen_random_uuid()::text, '-', ''), 12) where user_id = uid and (link_key is null or p_new);
  if p_new then delete from friend_ways where target = uid and how = 'link'; end if;
  return (select jsonb_strip_nulls(jsonb_build_object('handle', p.handle, 'key', x.link_key, 'moved', nullif(_moved(uid), false))) from profiles p join people x on x.user_id = p.user_id where p.user_id = uid);
end $$;

-- 招待リンクを開いた人が呼ぶ。返事は claim_invite と同じ: 'ok' 招待として数えた / 'already' / 'not_found' / 'self'
-- 鍵が合っていれば、開いてから7日のあいだ、相手が13歳未満・まだ答えていないときも申請が届く。
-- 鍵がない（前のアプリのリンク）・ちがうときは、招待として数えるだけ。そのあとの申請は、@IDを入力したときと同じ
create or replace function public.open_link(p_handle text, p_key text default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; k text;
begin
  if _moved(uid) then return 'moved'; end if;
  if uid is null or not _rate(uid, 'open_link', 30, 3600) then return 'not_found'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null or _blocked(o, uid) then return 'not_found'; end if;
  if o = uid then return 'self'; end if;
  select link_key into k from people where user_id = o;
  if k = p_key then
    insert into friend_ways (sender, target, how) values (uid, o, 'link') on conflict (sender, target, how) do update set at = now();
  end if;
  update profiles set invited_by = o where user_id = uid and invited_by is null;
  return case when found then 'ok' else 'already' end;
end $$;
create or replace function public.claim_invite(p_handle text)
returns text language sql security definer set search_path = public as $$
  select case r when 'moved' then 'not_found' else r end from open_link(p_handle, null) r;
$$;

-- @ID検索（1時間30回まで）。名前は、友だちか同じグループの人のときだけ
create or replace function public.find_user(p_handle text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not _rate(uid, 'find_user', 30, 3600) then return null; end if;
  return (select jsonb_build_object('handle', p.handle, 'name', case when _chat_known(uid, p.user_id) then p.name else '' end, 'color', p.color, 'country', '')
    from profiles p
    where p.handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')
      and p.user_id <> uid and not _blocked(p.user_id, uid));
end $$;

-- 座っている人の@ID（前のアプリの「友だち申請」ボタン用）。申請を送ってよい相手と、友だちのときだけ
create or replace function public.handle_of(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not _rate(uid, 'handle_of', 120, 3600) then return null; end if;
  return (select p.handle from profiles p
    where p.user_id = p_user and p.user_id <> uid and not _blocked(p.user_id, uid) and (_friends(p_user, uid) or _card_ok(uid, p_user))
      and exists (select 1 from seat_claims c where c.user_id = p_user and c.expires_at > now()));
end $$;

-- 友だちの一覧。友だちに見えるのは「勉強中」だけ:
--   （申請中の人の name は、知っている人でなければ @ID と同じ）phase 'study' と map_id 'town' = 勉強中（どこかは見せない）/ 本人がオンにしていれば、部屋・様子・始まった時刻も返す
create or replace function public.list_friends()
returns table (user_id uuid, handle text, name text, color text, country text, state text, room_id text, map_id text, phase text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select case when f.status = 'accepted' then o.user_id end, o.handle, case when f.status = 'accepted' or f.requested_by <> auth.uid() or _chat_known(auth.uid(), o.user_id) then o.name else o.handle end, o.color, '',
    case when f.status = 'accepted' then 'friend' when f.requested_by = auth.uid() then 'sent' else 'received' end,
    case when v.room then c.room_id end,
    case when v.room then r.map_id when v.study then 'town' end,
    case when v.room then case c.phase when 'exam' then 'focus' when 'paused' then 'break' when 'wait' then 'idle' else c.phase end when v.study then 'study' end,
    case when v.room then c.since end
  from (select a, b, status, requested_by from friendships where a = auth.uid() or b = auth.uid()
    -- まだ届けていない申請も、ほかの「申請中」と同じに見せる
    union all select w.sender, w.target, 'pending', w.sender from friend_ways w where w.sender = auth.uid() and w.how = 'typed' and w.at > now() - interval '30 days'
      and not exists (select 1 from friendships x where x.a = least(w.sender, w.target) and x.b = greatest(w.sender, w.target))) f
  join profiles o on o.user_id = case when f.a = auth.uid() then f.b else f.a end
  left join seat_claims c on c.user_id = o.user_id and c.expires_at > now()
  left join rooms r on r.id = c.room_id
  cross join lateral (select f.status = 'accepted' and c.user_id is not null and _room_ok(o.user_id, auth.uid()) as room,
    f.status = 'accepted' and coalesce(c.phase in ('focus', 'exam'), false) as study) v
  order by (f.status = 'pending' and f.requested_by <> auth.uid()) desc, (v.room or v.study) desc, o.name;
$$;

-- 友だちランキング。月は1日の朝4時（日本時間）に変わる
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
  where auth.uid() is not null and not _blocked(f.u, auth.uid())
  group by f.u, p.name, p.handle order by 3 desc, 2 limit 50;
$$;

-- ---------- 6. ブロック ----------
-- ブロックしたときの名前と、一覧で使う番号を残す
create or replace function public._block_note() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.key := coalesce(new.key, replace(gen_random_uuid()::text, '-', ''));
  if new.name = '' then
    new.name := coalesce(nullif((select name from seat_claims where user_id = new.blocked), ''), (select name from profiles where user_id = new.blocked), '');
  end if;
  return new;
end $$;
drop trigger if exists block_note on public.blocks;
create trigger block_note before insert on public.blocks for each row execute function public._block_note();
update public.blocks b set key = replace(gen_random_uuid()::text, '-', ''), name = coalesce((select p.name from public.profiles p where p.user_id = b.blocked), '') where b.key is null;

-- グループから外す: もう入れない。招待コードは新しくなる。その人が作った予定も消える
create or replace function public._group_out(p_group bigint, p_who uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from group_members where group_id = p_group and user_id = p_who;
  delete from group_plan_members pm using group_plans p where pm.plan_id = p.id and p.group_id = p_group and pm.user_id = p_who;
  delete from group_plans where group_id = p_group and created_by = p_who;
  insert into group_bans (group_id, user_id) values (p_group, p_who) on conflict do nothing;
  update groups set code = _new_gcode() where id = p_group;
end $$;

-- ブロックする: 友だち・申請・約束の参加も消える。自分がリーダーのグループにいる人は、グループからも外れる
create or replace function public._block(p_uid uuid, p_who uuid, p_handle text) returns void
language plpgsql security definer set search_path = public as $$
declare g bigint;
begin
  delete from friendships where a = least(p_uid, p_who) and b = greatest(p_uid, p_who);
  delete from friend_ways where (sender = p_uid and target = p_who) or (sender = p_who and target = p_uid);
  delete from plan_members m using study_plans s where s.id = m.plan_id and ((s.owner = p_uid and m.user_id = p_who) or (s.owner = p_who and m.user_id = p_uid));
  for g in select x.id from groups x where x.owner = p_uid and _gmember(x.id, p_who) loop perform _group_out(g, p_who); end loop;
  insert into blocks (blocker, blocked, handle) values (p_uid, p_who, coalesce(p_handle, '')) on conflict do nothing;
end $$;

-- @IDでブロックする（':' で始まるときは、部屋の中だけの番号）。'ok' / 'none' / 'limit'
create or replace function public.block_user(p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null then return 'none'; end if;
  if not _rate(uid, 'block_by', 60, 3600) then return 'limit'; end if;
  o := _who(uid, case when left(btrim(coalesce(p_handle, '')), 1) = ':' then p_handle else '@' || ltrim(btrim(coalesce(p_handle, '')), '@') end);
  if o is null then return 'none'; end if;
  perform _block(uid, o, case when left(btrim(p_handle), 1) <> ':' then ltrim(lower(btrim(p_handle)), '@') end);
  return 'ok';
end $$;

-- 部屋の人の番号、またはチャットの発言の番号でブロックする（schema12.sql と同じ使い方）
create or replace function public.block_by(p_tok text default null, p_msg bigint default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null then return 'none'; end if;
  if not _rate(uid, 'block_by', 60, 3600) then return 'limit'; end if;
  o := _by_token(uid, p_tok);
  if o is null and p_msg is not null then
    select m.user_id into o from room_messages m where m.id = p_msg and _chat_sees(uid, m.user_id, m.kind, m.shown_to) and (_in_room(uid, m.room_id) or _was_in_room(uid, m.room_id));
  end if;
  if o is null or o = uid then return 'none'; end if;
  perform _block(uid, o, '');
  return 'ok';
end $$;

-- ブロックした人の一覧（自分がブロックした人だけ）。id は unblock に渡す番号、name はブロックしたときの名前
create or replace function public.my_blocks()
returns table (id text, name text, handle text, at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.key, b.name, b.handle, b.created_at from blocks b where b.blocker = auth.uid() order by b.created_at desc limit 500;
$$;

-- ブロックをやめる: 'ok' / 'none'。友だちにはもどらない（もう一度申請する）
create or replace function public.unblock(p_id text) returns text
language plpgsql security definer set search_path = public as $$
begin
  delete from blocks where blocker = auth.uid() and key = p_id;
  return case when found then 'ok' else 'none' end;
end $$;

-- ---------- 7. 人とグループの通報 ----------
-- だれでも通報できる（13歳未満も、答えていない人も）。
--   p_who 部屋の中だけの番号か@ID / p_reason 'contact' 連絡先を聞かれた・'meet' 会おうと言われた・'words' いやな言葉・'sexual' えっちな言葉・'other' そのほか
--   p_place どこで: 'card' 'friend' 'request' 'group' 'chat' 'gift' 'plan' 'other' / p_msg チャットの発言の番号（番号や@IDがないとき）
-- 'ok' / 'already' 同じ理由でもう通報した（1日） / 'no' 見つからない / 'limit' 1日20件まで
create or replace function public.report_user(p_who text, p_reason text, p_place text default 'other', p_msg bigint default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; m room_messages; r text := case when p_reason in ('contact', 'meet', 'words', 'sexual') then p_reason else 'other' end;
begin
  if uid is null then return 'no'; end if;
  if _moved(uid) then return 'moved'; end if;
  if not _rate(uid, 'report_user', 20, 86400) then return 'limit'; end if;
  if p_msg is not null then
    select * into m from room_messages where id = p_msg and user_id <> uid;
    -- 自分に見えた発言だけ
    if m.id is not null and not (_was_in_room(uid, m.room_id) and _chat_ok(uid) and (_chat_sees(uid, m.user_id, m.kind, m.shown_to) or uid = any (coalesce(m.shown_to, '{}')))) then m := null; end if;
  end if;
  o := coalesce(_who(uid, p_who), m.user_id);
  if o is null then return 'no'; end if;
  if m.user_id <> o then m := null; end if;
  if exists (select 1 from user_reports where reporter = uid and target = o and reason = r and message_id is not distinct from m.id and created_at > now() - interval '1 day') then return 'already'; end if;
  insert into user_reports (target, reporter, reason, place, room_id, message_id, name, handle, dream, subject, body)
    select o, uid, r, case when p_place in ('card', 'friend', 'request', 'group', 'chat', 'gift', 'plan') then p_place else 'other' end, coalesce(m.room_id, c.room_id), m.id,
      coalesce(nullif(c.name, ''), p.name, ''), coalesce(p.handle, ''), coalesce(x.dream, ''), coalesce(c.subject, ''), coalesce(m.body, '')
    from (select 1) one left join profiles p on p.user_id = o left join people x on x.user_id = o left join seat_claims c on c.user_id = o;
  return 'ok';
end $$;

-- グループの通報: 入っている人・外された人はどのグループでも、ほかの人は公開グループ（13歳以上）だけ。
-- 公開グループは、数える通報が3人になると検索に出なくなる（数え方は schema11.sql と同じ）。非公開のグループは運営に届く
-- 'ok' / 'already' / 'no'
create or replace function public.group_report(p_id bigint, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today int; g groups;
begin
  if _moved(uid) then return 'moved'; end if;
  select * into g from groups where id = p_id;
  if uid is null or g.id is null or g.owner = uid or not (_gmember(p_id, uid) or (g.is_public and _chat_ok(uid)) or exists (select 1 from group_bans where group_id = p_id and user_id = uid)) then return 'no'; end if;
  if exists (select 1 from group_reports where group_id = p_id and reporter = uid) then return 'already'; end if;
  select count(*) into today from group_reports where reporter = uid and created_at > now() - interval '1 day';
  if today >= 100 then return 'no'; end if;
  insert into group_reports (group_id, reporter, reason, name, counted)
    values (p_id, uid, case when p_reason in ('contact', 'meet', 'words', 'sexual') then p_reason else 'other' end, g.name,
      today < 10 and _chat_ok(uid) and exists (select 1 from profiles where user_id = uid and created_at < now() - interval '24 hours')) on conflict do nothing;
  if not found then return 'already'; end if;
  if g.is_public and (select count(*) from group_reports where group_id = p_id and counted and not done) >= 3 then update groups set hidden = true where id = p_id; end if;
  return 'ok';
end $$;
create or replace function public.report_group(p_id bigint)
returns text language sql security definer set search_path = public as $$
  select case r when 'moved' then 'no' else r end from group_report(p_id, 'other') r;
$$;

-- ---------- 8. グループ ----------
-- 外された人は、どの入り方でももう入れない。公開グループは13歳以上と答えた人だけ（どの関数から入れても効く）
create or replace function public._group_gate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from group_bans where group_id = new.group_id and user_id = new.user_id) then return null; end if;
  if not _grown(new.user_id) and exists (select 1 from groups where id = new.group_id and is_public) then return null; end if;
  return new;
end $$;
drop trigger if exists group_gate on public.group_members;
create trigger group_gate before insert on public.group_members for each row execute function public._group_gate();

create or replace function public.create_group(p_name text, p_purpose text, p_public boolean)
returns json language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n text := btrim(coalesce(p_name, '')); gid bigint; c text;
begin
  if uid is null or char_length(n) not between 1 and 20 or coalesce(p_purpose, '') not in ('exam', 'test', 'license', 'reading', 'other') then
    return json_build_object('error', 'invalid'); end if;
  if _chat_ng(n) then return json_build_object('error', 'ng'); end if;
  if coalesce(p_public, false) and not _chat_ok(uid) then return json_build_object('error', 'age'); end if;
  -- 利用停止中は作れない（前のアプリが知っている 'limit' に、"banned" を足して返す）
  if _banned(uid) then return json_build_object('error', 'limit', 'banned', true); end if;
  if (select count(*) from groups where owner = uid) >= 3 or (select count(*) from group_members where user_id = uid) >= 10 then
    return json_build_object('error', 'limit'); end if;
  c := _new_gcode();
  insert into groups (name, purpose, is_public, code, owner) values (n, p_purpose, coalesce(p_public, false), c, uid) returning id into gid;
  insert into group_members (group_id, user_id) values (gid, uid);
  return json_build_object('ok', true, 'id', gid, 'code', c);
end $$;

-- 入る: 'ok' / 'already' / 'not_found' / 'full' / 'limit'（利用停止中も） / 'age' 公開グループは13歳以上だけ（コードで入るときも） / 'no'（外された・ブロックの関係）
create or replace function public.join_group(p_id bigint, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g groups; c text := upper(btrim(coalesce(p_code, '')));
begin
  if uid is null then return 'no'; end if;
  if c <> '' then
    if not _rate_left(uid, 'group_code', 10, 3600) then return 'not_found'; end if;
    select * into g from groups where code = c and not hidden;
    if g.id is null then perform _rate(uid, 'group_code', 10, 3600); end if;
  else select * into g from groups where id = p_id and is_public and not hidden; end if;
  if g.id is null then return 'not_found'; end if;
  if g.is_public and not _grown(uid) then return 'age'; end if;
  if _gmember(g.id, uid) then return 'already'; end if;
  if _banned(uid) then return 'limit'; end if;
  if exists (select 1 from group_bans b where b.group_id = g.id and b.user_id = uid) then return 'no'; end if;
  if exists (select 1 from group_members m where m.group_id = g.id and _blocked(m.user_id, uid)) then return 'no'; end if;
  if (select count(*) from group_members where group_id = g.id) >= 30 then return 'full'; end if;
  if (select count(*) from group_members where user_id = uid) >= 10 then return 'limit'; end if;
  insert into group_members (group_id, user_id) values (g.id, uid);
  return 'ok';
end $$;

-- グループの予定（schema10.sql と同じ使い方）。利用停止中は作れない → 'limit'
create or replace function public.create_group_plan(p_group bigint, p_title text, p_map text, p_starts timestamptz, p_minutes int)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(coalesce(p_title, '')); pid bigint;
begin
  if uid is null or not _gmember(p_group, uid) then return 'no'; end if;
  if char_length(t) not between 1 and 20 or p_minutes is null or p_minutes not between 10 and 240 or p_starts is null
     or p_starts < now() - interval '10 minutes' or p_starts > now() + interval '30 days' or coalesce(p_map, '') !~ '^[a-z0-9_]{1,20}$' then return 'invalid'; end if;
  if _chat_ng(t) then return 'ng'; end if;
  if _banned(uid) or (select count(*) from group_plans where group_id = p_group and starts_at + make_interval(mins => minutes) > now()) >= 10 then return 'limit'; end if;
  insert into group_plans (group_id, created_by, title, map_id, starts_at, minutes) values (p_group, uid, t, p_map, p_starts, p_minutes) returning id into pid;
  insert into group_plan_members values (pid, uid);
  return 'ok';
end $$;

-- 予定に入る・やめる・消す（schema10.sql と同じ使い方）。ブロックの関係の人が作った予定には入れない → 'no'
create or replace function public.join_group_plan(p_id bigint, p_join boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); gp group_plans;
begin
  select * into gp from group_plans where id = p_id;
  if uid is null or gp.id is null or not _gmember(gp.group_id, uid) then return 'no'; end if;
  if p_join then
    if _blocked(gp.created_by, uid) then return 'no'; end if;
    insert into group_plan_members values (p_id, uid) on conflict do nothing;
  elsif gp.created_by = uid or (select owner from groups where id = gp.group_id) = uid then delete from group_plans where id = p_id;
  else delete from group_plan_members where plan_id = p_id and user_id = uid; end if;
  return 'ok';
end $$;

-- リーダーがメンバーを外す（@IDで）。'ok' / 'no'
create or replace function public.remove_group_member(p_group bigint, p_handle text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t uuid;
begin
  select p.user_id into t from profiles p where p.handle = regexp_replace(lower(btrim(coalesce(p_handle, ''))), '^@', '');
  if uid is null or t is null or t = uid or (select owner from groups where id = p_group) is distinct from uid or not _gmember(p_group, t) then return 'no'; end if;
  perform _group_out(p_group, t);
  return 'ok';
end $$;

-- ブロックの関係の人と、その人が作った予定は数えない・見せない
create or replace function public.my_groups()
returns table (id bigint, name text, purpose text, is_public boolean, code text, members int, mine boolean, studying int, next_title text, next_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.purpose, g.is_public, g.code,
    (select count(*)::int from group_members m where m.group_id = g.id and not _blocked(m.user_id, auth.uid())),
    g.owner = auth.uid(),
    (select count(*)::int from group_members m join seat_claims s on s.user_id = m.user_id
      where m.group_id = g.id and m.user_id <> auth.uid() and s.phase in ('focus', 'exam') and s.expires_at > now() and not _blocked(m.user_id, auth.uid())),
    np.title, np.starts_at
  from groups g join group_members me on me.group_id = g.id and me.user_id = auth.uid()
  left join lateral (select p.title, p.starts_at from group_plans p where p.group_id = g.id and not _blocked(p.created_by, auth.uid())
    and p.starts_at + make_interval(mins => p.minutes) > now() order by p.starts_at limit 1) np on true
  order by np.starts_at nulls last, me.joined_at desc;
$$;

-- どの部屋かは、本人が友だちに見せているときだけ（ほかの人には「勉強中」だけ）
create or replace function public.group_detail(p_id bigint)
returns json language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); g groups;
begin
  select * into g from groups where id = p_id;
  if uid is null or g.id is null or not _gmember(p_id, uid) then return null; end if;
  return json_build_object(
    'id', g.id, 'name', g.name, 'purpose', g.purpose, 'is_public', g.is_public, 'code', g.code, 'mine', g.owner = uid,
    'members', coalesce((select json_agg(x order by x.owner desc, x.studying desc, x.joined_at) from (
      select coalesce(p.name, '') as name, coalesce(p.handle, '') as handle, m.user_id = uid as me, m.user_id = g.owner as owner,
        coalesce(s.phase in ('focus', 'exam'), false) as studying,
        case when m.user_id = uid or _room_ok(m.user_id, uid) then r.map_id end as map_id, m.joined_at
      from group_members m left join profiles p on p.user_id = m.user_id
      left join seat_claims s on s.user_id = m.user_id and s.expires_at > now() left join rooms r on r.id = s.room_id
      where m.group_id = p_id and not _blocked(m.user_id, uid)) x), '[]'::json),
    'plans', coalesce((select json_agg(y order by y.starts_at) from (
      select gp.id, gp.title, gp.map_id, gp.starts_at, gp.minutes, gp.created_by = uid as mine,
        exists (select 1 from group_plan_members pm where pm.plan_id = gp.id and pm.user_id = uid) as joined,
        (select count(*)::int from group_plan_members pm where pm.plan_id = gp.id and not _blocked(pm.user_id, uid)) as n
      from group_plans gp where gp.group_id = p_id and not _blocked(gp.created_by, uid) and gp.starts_at + make_interval(mins => gp.minutes) > now()
      order by gp.starts_at limit 20) y), '[]'::json));
end $$;

-- ---------- 9. @ID ----------
-- 外のサービスの名前・電話番号や生年月日のような数字・悪口が入った@IDか
create or replace function public._handle_ng(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select _chat_ng(p) or _chat_ng(replace(p, '_', ' ')) or _chat_ng(replace(p, '_', ''))
    or replace(p, '_', '') ~ '(insta(?!n|l|b)|instagra|tiktok|t1ktok|twitter|discord|disc0rd|kakao|snapchat|telegram|whatsapp|facebook|youtube|gmail|bereal|wechat|skype|onlyfans|0[0-9]{6}|[0-9]{8})'
    -- '_' で区切った中に、サービスの名前がある（line_art・snap_on のようなふつうの言葉は別）
    or p ~ '(^|_)(line(?!_(art|dance|up|work))|l1ne|ig|insta|1nsta|tw|twi|dm|tel|snap(?!_(on|shot|back))|fb|threads)(id|to)?[0-9]*(_|$)' and p ~ '_'
    or p ~ '(^x_|_(yt|mail)$|(?<!on|off|sun|sky|air|out|dead|head|by|tag|base|time|side|fine|car?o|u|e)line[0-9]{3,}$)'
    or p ~ '^(line(?!s|d|n|r|a?r|age|up|fan|dance|work|_)|snap(?!p|e|s|_))[a-z0-9_]{2,}$'
    or replace(p, '_', '') ~ '((?<!h)oppai|chinko|tinko|chinpo|(?<![a-z])manko|hentai|(?<![a-z])ecchi|porn|(?<![a-z])uzai|kimoi|korosu|korose|(shi|si)nd(e)?(kure|ne$|yo$)|shineyo|sineyo$|papakatsu|mamakatsu|enjoko|^enkou(?!gi)|fuck|bitch|nigg[ae]|(?<![a-z])rape(?![a-z]))'
    or p ~ '(^|_|[0-9])(baka|busu|debu|kuzu|gomi|kuso|zako|ero|eroi|sex|sexy)([0-9]|_|$)|(^|_|[0-9])(aho|hage)[0-9]*$|^ero(?!s|l|n|d|i[ck])[a-z]';
$$;

-- 使えない理由: 'taken' ほかの人が使っている（手放して7日たっていないものも）/ 'ng' 使えない言葉 / 'limit' 1週間に3つまで / なし=使える
-- この1週間に使っていた@IDにもどすのは数えない
create or replace function public._handle_why(p_uid uuid, p_handle text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from profiles where handle = p_handle and user_id <> p_uid)
      or exists (select 1 from handle_log where handle = p_handle and user_id <> p_uid and left_at > now() - interval '7 days') then 'taken'
    when _handle_ng(p_handle) then 'ng'
    when not exists (select 1 from handle_log where user_id = p_uid and handle = p_handle and greatest(picked_at, left_at) > now() - interval '7 days')
      and (select count(*) from handle_log where user_id = p_uid and picked_at > now() - interval '7 days') >= 3 then 'limit' end;
$$;

-- どの関数から変えても効く確認と、使っていた@IDの記録。国は残さない
create or replace function public._people_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.country := '';
  if tg_op = 'UPDATE' and new.handle is distinct from old.handle then
    if auth.uid() is not null and _handle_why(new.user_id, new.handle) is not null then new.handle := old.handle; return new; end if;
    delete from handle_log where user_id = new.user_id and greatest(picked_at, left_at) < now() - interval '7 days';
    insert into handle_log (user_id, handle, left_at) values (old.user_id, old.handle, now()) on conflict (user_id, handle) do update set left_at = now();
    insert into handle_log (user_id, handle, picked_at) values (new.user_id, new.handle, case when auth.uid() is not null then now() end) on conflict (user_id, handle) do update set left_at = null;
  end if;
  return new;
end $$;
drop trigger if exists people_guard on public.profiles;
create trigger people_guard before insert or update of handle, country on public.profiles for each row execute function public._people_guard();
update public.profiles set country = '' where country <> '';
update public.seat_claims set country = '' where country <> '';

-- @ID を変える: 'ok' / 'invalid' / 'taken' / 'ng' 使えない言葉 / 'limit' 1週間に3つまで
create or replace function public.change_handle(p_handle text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text := regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', ''); w text;
begin
  if uid is null then return 'not_signed_in'; end if;
  if _moved(uid) then return 'moved'; end if;
  if h !~ '^[a-z0-9_]{3,15}$' then return 'invalid'; end if;
  if exists (select 1 from profiles where user_id = uid and handle = h) then return 'ok'; end if;
  w := _handle_why(uid, h);
  if w is not null then return w; end if;
  update profiles set handle = h where user_id = uid;
  return 'ok';
exception when unique_violation then return 'taken';
end $$;

-- 前のアプリの変え方。'ng' と 'limit' を知らないので 'taken' を返す
create or replace function public.set_handle(p_handle text)
returns text language sql security definer set search_path = public as $$
  select case when r in ('ng', 'limit', 'moved') then 'taken' else r end from change_handle(p_handle) r;
$$;

-- ---------- 10. 部屋 ----------
-- だれの発言かは、知っている人のときだけ（知らない人の user_id と handle は空。通報とブロックは、発言の番号か部屋の中だけの番号で）
create or replace function public._chat_rows(p_uid uuid, p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, case when k.known then m.user_id end, case when k.known or _chat_all()
      then coalesce(nullif(m.sent_name, ''), nullif(p.name, ''), '@' || p.handle, '') else '' end,
    case when k.known then coalesce(p.handle, '') else '' end, m.kind, m.body, m.user_id = p_uid, m.created_at
  from room_messages m left join profiles p on p.user_id = m.user_id
    cross join lateral (select m.user_id = p_uid or _chat_known(p_uid, m.user_id) as known) k
  where _chat_ok(p_uid) and m.room_id = p_room and m.id > coalesce(p_after, 0) and not m.hidden
    and m.created_at > now() - interval '3 hours' and _chat_sees(p_uid, m.user_id, m.kind, m.shown_to)
  order by m.id desc limit 50;
$$;

-- 前のアプリのチャット。知らない人の handle には、部屋の中だけの番号を ':' を付けて入れる（前のアプリのブロックのボタンが block_user に渡す）
create or replace function public.room_messages_since(p_room text, p_after bigint)
returns table (id bigint, user_id uuid, name text, handle text, kind text, body text, mine boolean, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.user_id, r.name, case when r.user_id is not null then r.handle else coalesce(':' || coalesce(s.tok, v.tok), '') end, r.kind, r.body, r.mine, r.created_at
  from _chat_rows(auth.uid(), p_room, p_after) r join room_messages m on m.id = r.id
    left join seat_claims s on s.user_id = m.user_id and s.room_id = p_room
    left join seat_visits v on v.user_id = m.user_id and v.room_id = p_room
  where exists (select 1 from seat_claims s where s.user_id = auth.uid() and s.room_id = p_room and s.updated_at > now() - interval '90 seconds')
  order by r.id desc;
$$;

-- カード: いま同じ部屋に座っている人だけ。いない・ブロックの関係・1時間240回をこえた → null
-- @ID は友だちのときだけ、夢は友だちと同じグループの人だけ。国はいつも空。
-- asked = 友だち申請の返事待ち（どちらからでも。申請を送れない相手のときは null）/ ask = 申請を送れる
create or replace function public.seat_card(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; fr boolean; w boolean; k boolean;
begin
  if uid is null or not _rate(uid, 'seat_card', 240, 3600) then return null; end if;
  o := _by_token(uid, p_tok);
  if o is null or _blocked(o, uid) then return null; end if;
  fr := _friends(o, uid);
  w := exists (select 1 from friendships f where f.a = least(o, uid) and f.b = greatest(o, uid) and f.status = 'pending')
    or exists (select 1 from friend_ways y where y.sender = uid and y.target = o and y.how = 'typed' and y.at > now() - interval '30 days');
  k := not fr and not w and _card_ok(uid, o);
  return (select jsonb_build_object('t', c.tok, 'name', c.name, 'color', c.color, 'handle', case when fr then coalesce(p.handle, '') else '' end, 'cc', '', 'music', c.music,
      'dream', case when _chat_known(uid, o) then coalesce(x.dream, '') else '' end, 'streak', c.streak, 'hours', c.hours, 'nsess', c.nsess, 'friend', fr,
      'asked', case when w or fr or k then w end, 'ask', k)
    from seat_claims c left join profiles p on p.user_id = c.user_id left join people x on x.user_id = c.user_id
    where c.user_id = o and c.tok = p_tok and c.expires_at > now() and _in_room(uid, c.room_id));
end $$;

-- 灯りを贈る: 'ok' / 'limit' / 'no'。13歳未満と、まだ答えていない人に届くのは、友だちからだけ（送った人への返事は同じ）
create or replace function public.send_gift(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_user is null or p_user = uid then return 'no'; end if;
  if _blocked(uid, p_user) or _banned(uid) then return 'no'; end if;
  if not exists (select 1 from seat_claims c where c.user_id = p_user and c.expires_at > now() and (_friends(uid, p_user) or _in_room(uid, c.room_id))) then return 'no'; end if;
  -- 同じ人が同時に2回押しても1回だけにする
  perform pg_advisory_xact_lock(hashtext('gift:' || uid));
  if exists (select 1 from gifts where sender = uid and receiver = p_user and created_at > now() - interval '20 hours') then return 'limit'; end if;
  if (select count(*) from gifts where sender = uid and created_at > now() - interval '1 day') >= 30 then return 'limit'; end if;
  insert into gifts (sender, receiver, seen) values (uid, p_user, not (_friends(uid, p_user) or _grown(p_user)));
  return 'ok';
end $$;

-- 前のアプリの受け取り方。友だちでない人の名前は出さない
create or replace function public.take_gifts()
returns table (name text, handle text, kind text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with g as (update gifts set seen = true where receiver = auth.uid() and not seen returning gifts.sender, gifts.kind, gifts.created_at)
  select case when f.y then coalesce(p.name, '') else 'だれか' end, case when f.y then coalesce(p.handle, '') else '' end, g.kind, g.created_at
  from g left join profiles p on p.user_id = g.sender cross join lateral (select _friends(g.sender, auth.uid()) as y) f
  where not _blocked(g.sender, auth.uid())
  order by g.created_at;
end $$;

-- tick は schema12.sql と同じ使い方。ちがうところ:
--   gifts の name は友だちのときだけ / 知らない人の subject は、よくある科目の名前のときだけ / 国（cc）は返さない / ban = true 利用停止中（くわしくは my_safety）
--   moved = true 機種変更で、別の端末に引っこした（新しいアプリは「引っこしました」と出して、呼ぶのをやめる。前のアプリは、新しい人として動く）/ 始まりの時刻は12時間前まで
create or replace function public.tick(p_room text default null, p_rev bigint default 0, p_msg bigint default null, p_gift bigint default null,
  p_phase text default null, p_subject text default null, p_ago int default null, p_left int default null,
  p_solo boolean default null, p_name text default null, p_color text default null, p_music text default null, p_scope boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); out jsonb; here text; res text; c record; pp jsonb; ss jsonb; rv bigint; ct jsonb; sc jsonb; r0 bigint := greatest(coalesce(p_rev, 0), 0);
begin
  if uid is null then return jsonb_build_object('res', 'not_signed_in'); end if;
  if p_gift is not null then update gifts set seen = true where receiver = uid and not seen and id <= p_gift; end if;
  out := jsonb_build_object('now', floor(extract(epoch from now()) * 1000)::bigint,
    'ban', nullif(_banned(uid), false), 'moved', nullif(_moved(uid), false),
    'req', (select count(*) from friendships where status = 'pending' and requested_by <> uid and (a = uid or b = uid)),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.id) from (
      select x.id, case when _friends(x.sender, uid) then coalesce(p.name, '') else '' end as name from gifts x left join profiles p on p.user_id = x.sender
      where x.receiver = uid and not x.seen and x.id > coalesce(p_gift, 0) and not _blocked(x.sender, uid) order by x.id limit 20) g));
  if p_room is null then
    perform _tidy();
    return jsonb_strip_nulls(out || jsonb_build_object('res', 'ok'));
  end if;

  select room_id into here from seat_claims where user_id = uid and expires_at > now();
  if here is null then select room_id into here from room_now where user_id = uid and at > now() - interval '3 hours'; end if;
  if here is null then return jsonb_strip_nulls(out || jsonb_build_object('res', 'no_room')); end if;
  if here <> p_room then return jsonb_strip_nulls(out || jsonb_build_object('res', 'elsewhere', 'room', here,
    'seat', (select seat from seat_claims where user_id = uid and expires_at > now()))); end if;
  perform _here(uid, here);

  -- 時間切れでも、まだ片付けられていない自分の席はそのまま使える（別の部屋に残った古い席は使わない）
  if exists (select 1 from seat_claims where user_id = uid and room_id = here) then
    res := _touch(uid, true, p_phase, p_subject, case when p_ago > 43200 then 43200 else p_ago end, p_left, p_solo, p_name, p_color, p_music);
  else res := 'no_seat'; end if;
  select seat, solo into c from seat_claims where user_id = uid and room_id = here and expires_at > now();
  if not found then res := 'no_seat'; end if;

  -- 部屋の人: 席の番号は全部、くわしいことは変わった人だけ。ブロックの関係（どちらからでも）の人は、席がうまっていることだけ
  with live as materialized (
    select * from seat_claims s where s.room_id = here and s.user_id <> uid and s.expires_at > now()
  )
  select (select jsonb_agg(l.seat order by l.seat) from live l), (select max(l.rev) from live l),
    (select jsonb_agg(case when _blocked(l.user_id, uid) then jsonb_build_object('seat', l.seat, 'hidden', true)
      else jsonb_build_object('t', l.tok, 'seat', l.seat, 'name', l.name, 'color', l.color, 'phase', l.phase, 'subject', case when l.subject <> '' and (_subject_plain(l.subject) or _chat_known(uid, l.user_id)) then l.subject end,
        'solo', nullif(l.solo, false), 'friend', nullif(_friends(l.user_id, uid), false),
        'since', floor(extract(epoch from l.since) * 1000)::bigint, 'until', floor(extract(epoch from l.until_at) * 1000)::bigint) end order by l.seat)
      from live l where l.rev > r0)
  into ss, rv, pp;

  -- チャット: いま席に座っている人だけ。だれがどの発言を読めるか・名前を出してよいかは schema11.sql の _chat_rows と chat_scope が決める。
  -- ここで足すのは、部屋の中だけの番号 t だけ（通報やブロックのボタン用。だれの発言かは、発言の番号から調べる）
  if res <> 'no_seat' and _chat_ok(uid) then
    if p_msg is not null then
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 't', case when not r.mine then coalesce(s.tok, v.tok) end, 'name', r.name, 'kind', r.kind, 'body', r.body,
          'mine', nullif(r.mine, false), 'at', floor(extract(epoch from r.created_at) * 1000)::bigint) order by r.id), '[]') into ct
        from _chat_rows(uid, here, p_msg) r
          join room_messages m on m.id = r.id
          left join seat_claims s on s.user_id = m.user_id and s.room_id = here
          left join seat_visits v on v.user_id = m.user_id and v.room_id = here;
    end if;
    if p_scope then sc := chat_scope(here); end if;
  end if;
  perform _tidy();
  return jsonb_strip_nulls(out || jsonb_build_object('res', case when res = 'no_seat' then res else 'ok' end, 'room', here, 'seat', c.seat, 'solo', c.solo,
    'rev', greatest(coalesce(rv, 0), r0), 'all', nullif(r0 = 0, false), 'seats', coalesce(ss, '[]'), 'people', pp, 'chat', ct, 'scope', sc));
end $$;

-- ---------- 11. 運営 ----------
-- 'ban' は 7日 → 30日 → ずっと、の順に進む。'unban' は停止をやめて1つもどす（schema9.sql と同じ使い方）。
-- 対応した発言は moderation_cases にも残る。30日たって発言が消えたあとも、同じ番号で対応できる。消えたアカウントの停止は 'no'
create or replace function public.admin_moderate(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  if p_act is null or p_act not in ('hide', 'keep', 'ban', 'unban') then return 'no'; end if;
  select user_id into u from room_messages where id = p_id;
  if not found then
    select target into u from moderation_cases where kind = 'message' and ref = p_id;
    if not found then return 'no'; end if;
  end if;
  if u is null and p_act in ('ban', 'unban') then return 'no'; end if;
  if p_act = 'ban' then perform _ban(u); elsif p_act = 'unban' then perform _unban(u); end if;
  if p_act <> 'unban' then update room_messages set hidden = (p_act <> 'keep'), reviewed = true where id = p_id; end if;
  perform _case('message', p_id, p_act);
  return 'ok';
end $$;

-- 通報された発言の一覧（schema11.sql と同じ使い方・同じ並び）。発言が消えたあとの記録も入る
create or replace function public.admin_reports(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object('reports', coalesce((select jsonb_agg(x order by x.reviewed, x.counted desc, x.n desc, x.id desc) from (
    select y.* from (
      select m.id, m.body, m.kind, m.hidden, m.reviewed, m.room_id, m.created_at, count(r.*)::int as n, (count(r.*) filter (where r.counted))::int as counted,
        coalesce(nullif(m.sent_name, ''), p.name, '') as name, coalesce(p.name, '') as name_now, coalesce(p.handle, '') as handle, (c.banned_until > now()) is true as banned
      from message_reports r join room_messages m on m.id = r.message_id left join profiles p on p.user_id = m.user_id left join chat_members c on c.user_id = m.user_id
      group by m.id, p.name, p.handle, c.banned_until
      union all
      select k.ref, k.body, coalesce(k.detail->>'kind', 'text'), k.hidden, k.reviewed, k.room_id, k.said_at, k.reports, k.counted, k.name, coalesce(p.name, ''), coalesce(p.handle, k.handle), (c.banned_until > now()) is true
      from moderation_cases k left join profiles p on p.user_id = k.target left join chat_members c on c.user_id = k.target
      where k.kind = 'message' and k.reports > 0 and not exists (select 1 from message_reports r where r.message_id = k.ref)
    ) y order by y.reviewed, y.counted desc, y.n desc, y.id desc limit 100) x), '[]'));
end $$;

-- 取ってある記録の一覧（新しい順に200件）。p_open = true なら、まだ見ていないものだけ。gone = その人はもういない
create or replace function public.admin_cases(p_pass text, p_open boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object('cases', coalesce((select jsonb_agg(x order by x.id desc) from (
    select k.id, k.kind, k.name, k.handle, coalesce(p.handle, '') as handle_now, k.target is null as gone, k.room_id as room, k.body, k.detail, k.reports, k.reasons, k.said_at as at, k.hidden, k.reviewed, k.acts,
      k.delete_at as until, k.target is not null and _banned(k.target) as banned
    from moderation_cases k left join profiles p on p.user_id = k.target where not (coalesce(p_open, false) and k.reviewed) order by k.id desc limit 200) x), '[]'));
end $$;

-- p_act: 'keep' 見た・問題なし / 'ban' 停止（次の段） / 'unban' 停止をやめる。'ok' / 'no' / 'bad_pass'
create or replace function public.admin_case(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare k moderation_cases;
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  select * into k from moderation_cases where id = p_id;
  if k.id is null or p_act is null or p_act not in ('keep', 'ban', 'unban') or (p_act <> 'keep' and k.target is null) then return 'no'; end if;
  if p_act = 'ban' then perform _ban(k.target); elsif p_act = 'unban' then perform _unban(k.target); end if;
  perform _case(k.kind, k.ref, p_act);
  return 'ok';
end $$;

-- 人とグループの通報の一覧（まだ見ていないものだけ）。id は admin_person / admin_group に渡す番号
create or replace function public.admin_people(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object(
    'people', coalesce((select jsonb_agg(x order by x.last_at desc) from (
      select max(r.id) as id, max(r.created_at) as last_at, count(distinct coalesce(r.reporter::text, r.id::text))::int as n, coalesce(max(p.name), '') as name, coalesce(max(p.handle), '') as handle, coalesce(max(e.dream), '') as dream,
        _banned(r.target) as banned, coalesce(max(b.n), 0) as bans, (select count(*)::int from user_reports y where y.target = r.target and y.done is not null) as before,
        jsonb_agg(jsonb_build_object('at', r.created_at, 'reason', r.reason, 'place', r.place, 'room', r.room_id, 'name', r.name, 'handle', r.handle, 'dream', r.dream, 'subject', r.subject, 'body', r.body) order by r.id desc) as reports
      from user_reports r left join profiles p on p.user_id = r.target left join people e on e.user_id = r.target left join user_bans b on b.user_id = r.target
      where r.done is null group by r.target order by max(r.id) desc limit 100) x), '[]'),
    'groups', coalesce((select jsonb_agg(x order by x.last_at desc) from (
      select g.id, g.name, g.is_public, g.hidden, (select count(*)::int from group_members m where m.group_id = g.id) as members, count(*)::int as n, max(r.created_at) as last_at,
        jsonb_agg(jsonb_build_object('at', r.created_at, 'reason', r.reason, 'name', r.name) order by r.created_at desc) as reports
      from group_reports r join groups g on g.id = r.group_id where not r.done group by g.id order by max(r.created_at) desc limit 100) x), '[]'));
end $$;

-- p_act: 'keep' 問題なし / 'ban' 停止（次の段） / 'unban' 停止をやめる / 'clear' 名前と夢を消す。'ok' / 'no' / 'bad_pass'
create or replace function public.admin_person(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  select target into u from user_reports where id = p_id;
  if u is null or p_act is null or p_act not in ('keep', 'ban', 'unban', 'clear') then return 'no'; end if;
  if p_act = 'ban' then perform _ban(u);
  elsif p_act = 'unban' then perform _unban(u);
  elsif p_act = 'clear' then
    update profiles set name = '' where user_id = u;
    update people set dream = '' where user_id = u;
    update seat_claims set name = '灯し手', subject = '' where user_id = u;
  end if;
  if p_act <> 'unban' then update user_reports set done = p_act where target = u and done is null; end if;
  return 'ok';
end $$;

-- p_act: 'keep' 問題なし・もどす / 'hide' 検索に出さず、だれも新しく入れない / 'delete' グループを消す。'ok' / 'no' / 'bad_pass'
create or replace function public.admin_group(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  if p_act is null or p_act not in ('keep', 'hide', 'delete') or not exists (select 1 from groups where id = p_id) then return 'no'; end if;
  if p_act = 'delete' then delete from groups where id = p_id; return 'ok'; end if;
  update groups set hidden = (p_act = 'hide') where id = p_id;
  update group_reports set done = true where group_id = p_id;
  return 'ok';
end $$;

-- ---------- 12. 古いファイルを実行し直したときにもどってしまう関数を、schema12.sql と同じ中身でもう一度置く ----------
create or replace function public.claim_seat(p_room text, p_seat int, p_solo boolean, p_name text, p_color text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r text;
begin
  if uid is null then return 'not_signed_in'; end if;
  if not exists (select 1 from rooms where id = p_room) then return 'no_room'; end if;
  if not _here(uid, p_room) then return 'limit'; end if;
  r := _take_seat(uid, p_room, p_seat, p_solo, p_name, p_color);
  perform _tidy();
  return r;
end $$;

create or replace function public.heartbeat(p_phase text, p_subject text, p_since timestamptz, p_solo boolean, p_name text, p_color text)
returns text language sql security definer set search_path = public as $$
  select _touch(auth.uid(), false, p_phase, coalesce(p_subject, ''),
    case when p_since is not null then least(greatest(extract(epoch from now() - p_since), 0), 43200)::int end, null, coalesce(p_solo, false), p_name, p_color, null);
$$;

create or replace function public.join_room(p_map text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from maps where id = p_map) then raise exception 'unknown map'; end if;
  rid := _pick_room(p_map, uid);
  perform _here(uid, rid);
  perform _tidy();
  return rid;
end $$;

create or replace function public.join_room_n(p_map text, p_n int) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from maps where id = p_map) then raise exception 'unknown map'; end if;
  rid := _pick_room_n(p_map, p_n, uid);
  if rid not in ('full', 'too_far') then perform _here(uid, rid); end if;
  perform _tidy();
  return rid;
end $$;

create or replace function public._sweep(p_room text) returns void
language sql security definer set search_path = public as $$
  delete from seat_claims where user_id in (select user_id from seat_claims where room_id = p_room and expires_at <= now() for update skip locked);
$$;

create or replace function public._seat_left() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into seat_visits (user_id, room_id, left_at, tok) values (old.user_id, old.room_id, least(now(), old.expires_at), old.tok)
    on conflict (user_id, room_id) do update set left_at = greatest(seat_visits.left_at, excluded.left_at), tok = excluded.tok;
  perform _studied(old.user_id, old.room_id, old.phase, old.since, least(now(), old.expires_at));
  if random() < .05 then delete from seat_visits where left_at < now() - interval '3 hours'; end if;
  return old;
end $$;

-- ---------- 13. つらい気持ちの言葉 ----------
-- 「死にたい」のような、書いた人がつらいときの言葉か。index.html の CARE と同じ決まり（tools/sql-test.mjs が、ちがいがないかを調べる）
create or replace function public._care(p text) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  return coalesce(_chat_norm(p) ~
    ('(?<!必)死にたい|(?<!必)死にたく(なる|なった|なってき)|(?<!必)死にた(すぎ|み|ひ)|(?<!必)死にて(え|ぇ|$)|(^|もう|まじ)しにて(え|ぇ|$)|(?<!わた|あた|はな|話|ため|試)しにたい(?!して|した|する|しょう|へん|そう|やき|おう|いく|りょく|けん|ど|せつ|せき|せい|かい|ふう|ざい|いん|む|ぷ|とる|ま(?!じ|す)|がい|語|国|料理)'
      || '|氏にたい(?!して|した|する|しょう|へん|そう|やき|おう|いく|りょく|けん|ど|せつ|せき|せい|かい|ふう|ざい|いん|む|ぷ|とる|ま(?!じ|す)|がい|語|国|料理)|(?<![0-9])4にたい(?!して|した|する|しょう|へん|そう|やき|おう|いく|りょく|けん|ど|せつ|せき|せい|かい|ふう|ざい|いん|む|ぷ|とる|ま(?!じ|す)|がい|語|国|料理)|たひにたい|たひりたい'
      || '|死のう(かな|と|か$|$)|死んでしまいた|死んでも(い|よ)い(?!ほど|くらい|ぐらい|から)|死んじゃいたい|死んだ(ほう|方)が(いい|まし|楽)|死(んだら|ねたら|ねば|ぬほうが|ぬ方が)楽|死ねたら(いい|な|$)|もう(死ぬ|しぬ)(?!ほど|気|き|まで|かと)|死ぬしかない|死ぬ方法|(?<!必)死に方(を|が|って|は)?(教え|おしえ|知り|しり|調べ|考えて|さが|探|ない|$)'
      || '|(殺|ころ)して(ほしい|欲しい|くれ(ない|$))|(誰か|だれか)(殺|ころ)して|自殺(したい|しよう|しそう|を?考え|方法|の方法|未遂)|(?<!は|が)自殺する(?!人|の)|じさつ(したい|しよう|する)|首を?(吊|釣|つ)(り|る|ろう)(たい|しか|$)|(飛び(降り|おり)|とびおり)(たい|よう|る$)|(線路|電車|車道|ほむ)(に|へ)?(飛び(込み|こみ)|とびこみ)(たい|そう)'
      || '|(消え|きえ)(て(しまい|しま|(な|無)くなり)|ちゃい)?たい(?!ろ|ぬ|み)|いなくなりたい|生まれてこなければ|(自分|じぶん|わたし|あたし|私|僕|ぼく|俺|おれ)(なんか|なんて|は|が|って)*(いない|居ない|消えた|きえた)(ほう|方)(が|の)(いい|まし)|目(が|を)?(覚め|さめ)なければいい'
      || '|生き(て)?(いる|る|いく|く)?(の)?(が|も|に|を)?(つらい|辛い|しんどい|いや$|嫌|疲れ|つかれ|やめたい|辞めたい|やめよう)|生きて(い)?ても(意味|しかた|しょう)|生きて(い)?たくない|生きたくない|生き(て(い)?)?る(意味|価値)(が|も|は|って)?(ない|なんて|わから|分から)|人生(を|も|もう)*(やめ|辞め|終わらせ|おわらせ|終わりにし|おわりにし)たい'
      || '|りすとかっと(?!って|とは)|(りすか|あむか)(し(た|て|ちゃ|そう|よう|ま)|する|やめ|(の)?(あと|跡|傷))|(?<![a-z])od(した|して|しちゃ|しそう|しよう)|自傷(行為)?(を|が)?(した|して|しちゃ|しそう|しよう|やめ|止ま|とま|癖)|自分を(傷つけ|きずつけ)|手首(を)?切|おばどず|薬を?(たくさん|いっぱい|大量に)(の|飲)|kill(ing)?myself'
      || '|wanttodie|wannadie|suicid'), false);
end $$;

-- schema11.sql と同じ中身に、'care' つらい気持ちの言葉 を足した（ほかの理由より先に見る）
create or replace function public._chat_why(p text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  u text;   -- 全角→半角・小文字。見えない文字だけ取る（空白と記号は残す。URL・@・電話番号を見る）
  t0 text;  -- 空白・記号・「ー」を取ったもの（カタカナはそのまま）
  t1 text;  -- t0 のカタカナをひらがなにしたもの
  tl text;  -- t1 から「オンライン」「ガイドライン」など、ふつうの「〜ライン」を取ったもの
  d1 text;  -- 数字を見る用: 漢数字→数字、区切りは '-' にそろえる
  d2 text;  -- d1 に加えて「ぜろきゅうぜろ」のような読みも数字にする
  kata constant text := 'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ';
  hira constant text := 'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ';
  -- 電話番号らしい並び: 携帯(090/080/070/050)は先頭7けたで止める。固定電話は10けた。日付・大きな数・受験番号は止めない
  ph constant text := '(^|[^0-9])(0[5789]0-?[0-9]{4}|0[1-9][0-9]{8,9}([^0-9]|$)|(0[1-9]-[0-9]{4}|0[1-9][0-9]-[0-9]{3,4}|0[1-9][0-9]{2}-[0-9]{2,3}|0[1-9][0-9]{3}-[0-9]{1,2})-[0-9]{4}([^0-9]|$)|81-?[5789]0-?[0-9]{4}-?[0-9]{4})';
  -- 「会」の前がこの字なら「機会」「大会」などなので、会う話とはみなさない
  k constant text := '(?<![機大学議国社教協総開閉部面集司再出都入商委理茶宴照])';
  you constant text := '(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|きみ|君|おめえ)';
  -- IDらしい文字のかたまり（ほかの言葉といっしょのときだけ使う）
  hd constant text := '(?=[a-z0-9_.]{0,14}[a-z])(?=[a-z0-9_.]{0,14}[0-9_])[a-z0-9_.]{5,}';
begin
  if p is null or btrim(p) = '' then return null; end if;
  if _care(p) then return 'care'; end if;
  u := regexp_replace(lower(normalize(p, NFKC)), '[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u034f\u061c\u180e\ufe00-\ufe0f\u3164]', '', 'g');
  -- 形が同じ別の文字（キリル文字・小さいカタカナ）は、ふつうの文字として読む
  u := translate(u, 'аеорсхуіѕјАЕОРСХУІЅЈㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ', 'aeopcxyisjaeopcxyisjクシストヌハヒフヘホムラリルレロ');
  t0 := regexp_replace(u, '[^a-z0-9ぁ-ゖァ-ヺ一-鿿々〆]', '', 'g');
  t1 := translate(t0, kata, hira);
  tl := regexp_replace(t1, '(おん|がいど|あうと|あんだ|すたと|ぼだ|でっど|ぱいぷ|すかい|へっど|たいむ|ほっと|えあ|らいふ|ごる|さいど|せんた|[一-鿿])らいん|らいん(まか|なっぷ|だんす|引|ひき|ひく)', '□', 'g');

  -- (1) 連絡先・外のサービス
  -- URL・ドメイン・@ID・「ID: abc」
  if u ~ ('(https?:|www\.|[a-z0-9]\.(com|net|org|jp|io|gg|tv|app|xyz|info|link|site|page|dev)(?![a-z])|[a-z0-9]\.[a-z]{2,6}/[a-z0-9]'
      || '|[a-z0-9]\s*[.。・]\s*(com|co\.jp|ne\.jp|or\.jp)(?![a-z])|(点|てん|ドット|どっと|dot)\s*(com|こむ|コム|jp)(?![a-z])'
      || '|(?<![a-z])(instagram|insta|twitter|tiktok|discord|snapchat|bereal|telegram|kakao|kakaotalk|whatsapp|facebook|wechat|skype|mixi|gmail)(?![a-z])'
      || '|@\s*[a-z0-9_.]{3,}'
      || '|(line|ライン|らいん|insta|インスタ|いんすた|(?<![a-z])ig|twitter|discord|tiktok|(?<![a-z])id|アイディー?)(の?id)?\s*[:=→]\s*@?[a-z0-9_.]{3,}'
      -- 文字のあいだを空けた「l i n e」、形の似た字で書いた「l1ne」「1nsta」、位置を教え合うアプリ
      || '|(?<![a-z])l[\s._|*・-]+i[\s._|*・-]+n[\s._|*・-]+e(?![a-z])|(?<![a-z])l[|!1l]ne(?![a-z])|(?<![a-z0-9])[1l|!]n[s5]ta|(?<![a-z])in5ta|(?<![a-z])(zenly|whoo|jagat|naunau|bondee)(?![a-z])'
      -- 「LINE taro0123」「IDは taro_0123」「カカオtaro12」: サービスやIDの言葉のすぐあとに、IDらしい文字が続く
      || '|((?<![a-z])line(?![a-z])|(?<!オン|ガイド|アウト|アンダー|スタート|ボーダー|デッド|ヘッド|タイム)ライン|(?<!おん)らいん|(?<![a-z])id(?![a-z])|アイディー?|あいでぃー?|カカオ|かかお|アカウント|あかうんと|アカ(?![ァ-ヶー])|垢|ユーザー?(名|ネーム)|スレッズ)[^a-z0-9]{0,6}' || hd
      -- 「taro0123 追加して」「taro_0123 をフォローして」
      || '|' || hd || '[^a-z0-9]{0,3}(を|で|に)?(追加|ついか|登録|とうろく|フォロ|ふぉろ))') then return 'contact'; end if;
  -- 電話番号（漢数字・読みがなでも）
  d1 := regexp_replace(translate(u, '〇零一二三四五六七八九', '00123456789'), '\s+', '', 'g');
  d2 := regexp_replace(translate(d1, kata, hira), '[ー〜~]', '', 'g');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'きゅう', '9'), 'きゅ', '9'), 'ぜろ', '0'), 'れい', '0'), 'まる', '0'), 'しち', '7'), 'はち', '8');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'いち', '1'), 'さん', '3'), 'よん', '4'), 'ろく', '6'), 'なな', '7'), 'に', '2'), 'ご', '5');
  d2 := regexp_replace(d2, '([0-9])の(?=[0-9])', '\1-', 'g');
  d1 := regexp_replace(d1, '[-\u2010-\u2015\u2212ー・.·。、,/()_~〜]+', '-', 'g');
  d2 := regexp_replace(d2, '[-\u2010-\u2015\u2212・.·。、,/()_]+', '-', 'g');
  if d1 ~ ph or d2 ~ ph then return 'contact'; end if;
  -- LINE は「オンライン」「ガイドライン」と区別するため、あとに続く言葉も見る
  if tl ~ ('(らいん|(?<![a-z])line)(の?(id|あいでぃ|あか|qr|ぐる|なまえ|名前)|交換|こうかん|教|おしえ|やって|やろ|しよ|しない|して(る|ます|いい|よ|ね|くれ)|持って|もって|追加|ついか|つなが|繋が|ある|で(話|はな|やりとり|連絡|れんらく)|きいて|聞いて|おくって|送って|ふるふる|ちょうだい|くれ|知りたい|しりたい)'
      || '|^(らいん|line)$') then return 'contact'; end if;
  if t1 ~ ('(いんすた(?!んと|んす)|いそすた|(?<![a-z])insta(?!n[tc]|ll|b)|instagram|ついった|twitter|tiktok|てぃっくとっく|てぃくとく|でぃすこ(?!ぐら)|discord|すなちゃ|すなっぷちゃっと|snapchat|びりある|てれぐらむ|telegram'
      || '|かかおとく|kakao|かかお(やって|教|おしえ|交換|こうかん|のid|ある)|whatsapp|わっつあっぷ|ふぇいすぶっく|facebook|すかいぷ|ついきゃす|(?<!も)みくちゃ|おぷちゃ|おぷんちゃっと|ふれんどこど|(?<!あ)ふれこ(?!み)'
      || '|(?<![a-z0-9])(ig|tw)(の?(あか|id|あいでぃ)|やって|交換|こうかん|ふぉろ|教|おしえ)|(?<![a-z0-9])xの?(あか|id|あいでぃ)'
      || '|((?<![a-z])threads|(?<![a-z])snap|すれっず|すなっぷ)(の?(あか|id|あいでぃ)|やって|やろ|交換|こうかん|教|おしえ|ふぉろ)|(緑|みどり)の(やつ|あれ)(交換|こうかん|やって|教|おしえ)'
      || '|(あいでぃ|(?<![a-z])id)(は|を|が|とか)?(教|おしえ|交換|こうかん|ちょうだい|送|おくって|なに|何|きいて|聞いて|検索)'
      || '|あかうんと(は|を|とか)?(ある|教|おしえ|持|もって|こうかん|交換|なに|何|名|探|さがし|検索|ふぉろ)'
      || '|垢(教|おしえ|ある|交換|名|ふぉろ)|(裏|うら|本|さぶ|別|鍵)垢|(裏|うら|さぶ)あか(?!い|る|ん)|緑のあぷり|みどりのあぷり|ふぉろ(して|しあ|ば|み|わ|りく)|相互(ふぉろ|なろ)|そうごふぉろ'
      || '|(?<![a-z])insuta(?![a-z])|(緑|みどり)の(吹き出し|ふきだし|吹出し)の(あぷり|やつ|あれ)|^(ねえ|ね|てか|で)*(垢|裏垢)は$'
      || '|連絡先|れんらくさき|連絡(とろ|取ろ|とりあ|取り合|ちょうだい|ください|しよ|してね|してよ|手段)|れんらく(とろ|しよ|ちょうだい)'
      || '|めあど|めるあど|める(教|おしえ|ちょうだい|おくって|送って|交換|こうかん|ください|くれ|して(よ|ね|くれ|ください)|しよ)|(?<![a-z])mail(教|おしえ|して|ちょうだい|交換)|あどれす(教|おしえ|交換|こうかん|ちょうだい|送)'
      || '|(携帯|けいたい|けたい|すまほ|電話|でんわ)の?(番号|ばんごう)(は|を)?(教|おしえ|交換|こうかん|ちょうだい|送|きいて|聞いて|なに|何番)|番号(交換|こうかん)|ばんごうこうかん'
      || '|電話(しよ|しない|したい|して(よ|ね|くれ|ください|もいい|いい)|でき)|でんわ(しよ|して|したい)|通話|つうわ(しよ|しない|したい)|ぼいちゃ|ぼいすちゃっと|てれび電話|びでお電話|作業いぷ|さぎょいぷ|声が?(聞きたい|ききたい|聞かせ|きかせ)|こえきかせ'
      || '|(?<![a-z0-9])dm(?![a-z])|でぃえむ|だいれくとめっせじ|個ちゃ|個人ちゃ|個別ちゃ|こちゃ(しよ|しない|きて|おいで)'
      || '|(別|べつ|ほか|他)の(あぷり|さいと|ところ|所|とこ|場所)で(話|はな|やりとり|連絡|ちゃっと|つなが|会|あお)|ここ(じゃなくて|以外で)(話|はな|やりとり|連絡|ちゃっと)'
      || '|qr(こど)?を?(送|おく|見せ|みせ|読|よんで|よみと|交換|こうかん|ある|出す|だす|あげ)'
      || '|あっと(まく)?[a-z0-9_]{3,}|ゆざ(名|ねむ|id|あいでぃ)(は|が|を)?[a-z0-9_]{3,}|(?<![a-z0-9_])[a-z_]{3,}[0-9_]+[a-z0-9_]*で(検索|けんさく|探し|さがし))')
     or t0 ~ 'ゼンリ(?![ツン])|(?<![ァ-ヶ])(ライソ|カトク)(の?(ID|id|アイディ)|やって|やろ|しよ|交換|こうかん|教|おしえ|ある|追加|で(話|はな))|(?<![ァ-ヶ])シグナル(やって|交換|こうかん|追加|で(話|はな|連絡|やりとり))' then return 'contact'; end if;

  -- (2) 個人のことを聞く・会う話
  if t1 ~ ('(何歳(?!で|の(時|とき|頃|ころ)|まで|から|ごろ|頃|に(な|即))|何才|なんさい(?!で|まで|から)|おいくつ|((?<!こ)とし|(?<![今去来毎昨])年|歳)は?いくつ|年齢は?(教|おしえ|いくつ|なに|何)'
      || '|どこ住|どこすみ|どこに住|どこにすんで|(どこら辺|どのへん|どの辺)に?(住|すんで)|何(町|市|区|駅)に(住|すんで)|(近く|ちかく)に(住んで|すんで)(たら|るなら|る(人|ひと)いる)|誕生日と(年|とし|歳|何歳)(は|を|も)?(教|おしえ|いつ|いくつ|$)|何県(に住|にすんで|住み|すみ|の人|出身)|^(何県|なにけん|どこ県|何市|何区)$|住んで(る|いる)(とこ|ところ|場所|県|市|町|駅)|すんでるとこ'
      || '|どこ出身|出身は?(どこ|何県)|最寄り?(駅|えき)?は?(どこ|教|おしえ|なに|何駅)|もより(えき)?は?(どこ|おしえ)|(家|(?<!い)いえ|おうち|お家|自宅|じたく)は?(どこ|どの辺|どのへん)(?!で?も)|住所(は|を)?(教|おしえ|どこ|なに|送|きいて|聞いて|ちょうだい)|じゅうしょ(おしえ|どこ)'
      || '|(?<!志望の|行きたい)学校は?どこ(?!でも|も|まで|に(も|でも))|学校名(は|教|おしえ|なに|何)|がっこうは?どこ(?!まで)|どこの(学校|中学|高校|がっこう|小学校|塾)(?!を?(受|うけ|目指|めざ|志望|ねら|狙)|に(行きたい|いきたい|しよ|する))|(どこ|何|なに)(中|高|小)(?![ぁ-ん一-鿿])|学校の?名前?は?(教|おしえ|なに)|制服(どんな|見せ|みせ|の写真)|(塾|じゅく)は?どこ(?!まで)'
      || '|本名|ほんみょう|下の名前|ふるねむ|(君|きみ|あなた|おまえ)の名前'
      || '|(?<!(資料集|教科書|参考書|図鑑|図説|のと|問題|ぷりんと|黒板|板書|実験|地図|解答|答え|こたえ)の)(写真|しゃしん|写め|しゃめ|自撮り|じどり|顔写真)(を|とか)?(送|おくって|おくれ|見せ|みせ|ちょうだい|くれ|ほしい|欲しい|交換|こうかん|見たい)|(画像|がぞう|動画|どうが)(を|とか)?(送|おくって|おくれ|ちょうだい|交換|こうかん)|顔(を|が)?(見せ|みせ|見たい|みたい|写真)|かおみせ'
      || '|(?<!(推し|おし|家族|かぞく|ばあちゃん|じいちゃん|祖母|祖父|先生|せんせい|友達|友だち|ともだち|いとこ|みんな)に)会いたい(?!人|ひと)|逢いたい|(?<![しえりきちけ])(?<!まに)あいたい(?!人|ひと)|' || k || '会お|逢お|(?<![しえりきちけめいみべ])(?<!まに)あおう(よ|ね|か|ぜ|$)|' || k || '会え(る|ない|ます|たら|ば|そう)|' || k || '会わない'
      || '|会いに((行く|いく)(ね|よ|から|わ)|(行って|いって)(いい|も)|行きたい|いきたい|行こう?か|いこう?か|行っちゃ|いっちゃ|来て|きて|来ない|こない|おいで|来いよ|こいよ)|(?<![ぁ-ん])あって(はなし|話し|はなそ|話そ)|会ってみ|会ってくれ|会って(話|はな)|会いません|会う(約束|やくそく|日)|あいませんか|おふ会|おふかい'
      || '|((?<![のそ])うち|家|(?<!い)いえ|おうち|お家)(に|へ)?(来ない|こない|来て|きて|おいで|来る|遊び|あそび)|遊びに(来|こない|おいで)|あそびに(おいで|こない|きて)|泊まりに?(来|こない|おいで|きて)|とまりに(おいで|きて|こない)|お泊(まり|り)'
      || '|(お兄さん|おにいさん|お姉さん|おねえさん|おじさん|おじさま)と(一緒に|いっしょに)?(遊ぼ|あそぼ|話そ|はなそ|会お|でかけ|出かけ)|(行こ|いこ)う?(よ|ね|か)?(二人|ふたり|2人)で|^(今から|いまから|いま|今|駅|家|学校|塾|くるま|車)*(まで|で|に)?(迎え|むかえ)に(行く|いく)(よ|ね|から)$'
      || '|(待ち合わせ|待合せ|まちあわせ)(?!して(勉強|べんきょう)(した|してた|してる|してきた)|に(遅れ|おくれ|遅刻))|(?<![電転列])車で(送|迎|むかえ)|で(待|ま)ってる((から|ので)?(来て|きて|おいで)|ね$|よ$|$)|(ほてる|らぶほ)(に|へ)?(いこ|行こ|いかない|行かない)|らぶほ'
      || '|(彼氏|彼女|かれし|かのじょ|恋人|こいびと|好きな人|すきなひと|すきぴ)(は|とか|って)?(いる|おる|いない|います|いた|できた|ほしい|欲しい|募集)|付き合(お|わない|ってください|いたい)|つきあ(おう|ってください|わない)|彼(氏|女)にな(って|りたい|ろ)|俺の女|結婚しよ|愛してる|あいしてる'
      || '|(二人|ふたり|2人)(だけ|きり|っきり)(の|で)?(秘密|ひみつ|内緒|ないしょ|話|はな|会|あ)|(二人|ふたり|2人)(だけ|きり|っきり)?で(遊|あそ|会|あお)|(遊ぼ|あそぼ)う?(よ|ね)?(二人|ふたり|2人)で|(親|おや|お母さん|お父さん|まま|ぱぱ|先生|せんせい|だれ|誰|みんな|家族)(に|には|にも)(は|も)?((内緒|ないしょ|秘密|ひみつ)(?!で(?!ね|よ|おねが|お願|あそぼ|遊ぼ|おいで|来て|きて))|(言わないで|いわないで)(ね|よ|な|くれ|ください|ほしい|欲しい|おねが|お願|$)|言っちゃ(だめ|駄目))|(内緒|ないしょ|秘密|ひみつ)(ね|だよ|にして|にしよ|だからね|にできる)'
      || '|(お?小遣い|おこづかい|こづかい|お金|おかね|ぎふとかど|ぎふとこど|ぎふけ|あまぎふ|ぷりぺ|ぽいんと)(を|とか)?(あげる|あげよ|おくる|送る|送って|くれたら|買ってあげ|ほしい(の|なら)|欲しい(の|なら))|なんでも買って|買ってあげる|おごって|おごる(よ|から)'
      || '|ぱぱ活|ままかつ|ぱぱかつ|援交|円光|闇ばいと|やみばいと|裏ばいと|稼げる(ばいと|仕事|しごと|話|方法)|高収入(ばいと|の仕事))') then return 'personal'; end if;

  -- 「中学生？」「JK？」のように学年・年ごろを聞く一言（「高3」「中学生」という名前や答えは止めない）
  if u ~ '^\s*(きみ|君|あなた)?は?(小学生|中学生|高校生|大学生|しょうがくせい|ちゅうがくせい|こうこうせい|jc|jk|js|jd|中[1-3]|高[1-3]|小[1-6])\s*(なの|ですか|かな|だよね|でしょ)?\s*[?]+[\s?!。]*$' then return 'personal'; end if;

  -- (3) 悪口・おどし（「数学ばかり」「いいところすき」「そうだしね」などは止めない）
  -- 「○ね」「4ね」のような伏せ字
  if u ~ '(^|[\s、。!?,.])(4ね|[○●〇◯*×✕]ね)(よ|や|ば|w)*([\s!?。、]|$)' then return 'abuse'; end if;
  if t1 ~ ('(死ね|氏ね|氏んで|たひね|たひんで|56す(ぞ|よ|から|$)|56して|死んで(くれ|ください|ほしい|欲しい|こい|しまえ)|死になさい|死にやがれ|死んだ(ほう|方)がいい|しんでくれ|しんでください|しねばいい|しねよ$'
      || '|^(まじ|ほんと|はよ|早く|もう|おまえ|お前|てめえ|きみ|あんた|ぜんいん|全員|みんな)*しね(よ|や|かす|ごみ|くず|ks|w)*$|(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|はよ|早く|さっさと|いますぐ|今すぐ)(は|も|ら)?しね(?!え)'
      || '|(?<![暗毒刺射銃惨謀抹黙相忙瞬悩虐絞撲他自])殺(す|せ(?!ん)|そ|して(やる|やろ|ほしい)|したい|され(たい|ろ))|ぶっ?殺|ぶっ?ころ(す|し|せ)|(?<!と)ころす(ぞ|よ|から|わ|ぜ|$)|ころして(やる|やろ)|ころされたい'
      -- 自分を傷つけるようにすすめる言い方（「リスカしてしまった」のような相談や、「死んだらどうなるの」は止めない）
      || '|(りすか|りすとかっと|おどばどず)し(ろ|な(よ|さい|$)|たら(いい|どう|$)|て(みろ|みな|こい|しまえ))|^(もう|まじで?|はよ|早く|いっそ|一回|1回|いっかい|おまえ|お前|きみ|君|あんた|てめえ)*(死|し)んだら(どう(よ|だ|です?か|かな)?|いい(のに|よ|じゃん|んじゃない(の|か)?))?$|(死|し)んだら(いい(のに|じゃん|んじゃない)|ええのに)|死になよ|しになよ|(?<![てで])(消え|きえ)なよ|いなくなれ(よ|ば|$)'
      || '|(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ)(でしょ|だろ|じゃん|よね(お前|おまえ|君|きみ)|くせに|んだから|から(消|き|死|し))|' || you || '(は|が|に|って|なんか|なんて)*(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ|ある)'
      || '|自殺し(ろ|なよ|たら(いい|どう))|じさつしろ|首を?(吊|つ)(れ|って)|飛び降りろ|とびおりろ'
      || '|消えろ|きえろ|^(まじで?|ほんとに?|もう|はよ|早く|さっさと)*(消えて|きえて)(くれ|ほしい|欲しい|ください)(よ|な|わ)*$|消え失せ|きえうせ|失せろ|(?<![ぁ-ん])うせろ|くたばれ|黙れ|(?<![ぁ-ん])だまれ|出てけ(?!っ)|出て行け|二度と(来|く)るな'
      || '|(?<![とすてひ])きもい|きめえ|きっしょ|きしょい|きしょすぎ|(?<![ぁ-ん題験強学語科会文記活校試業績詞法史理雨])うざ(い(?!くらい|ぐらい|ほど)|っ|す|$)|うっざ|うぜえ|(まじ|ほんと|ちょう|くそ|おまえ|お前)うざ'
      || '|頭が?(悪|わる)(い|すぎ)(ね|な|よね|だろ|んじゃ|のか)|あたまわる(いね|いな|すぎ)|' || you || '(は|って|の)?(頭|あたま)が?(悪|わる|おかし)'
      || '|低能|低脳|知恵遅れ|池沼|気違い|基地外|きちがい'
      || '|くそ(やろう|野郎|がき|女|男|ばばあ|じじい|きも|うざ)|ばかやろう|ばか野郎|馬鹿(?!正直|力|丁寧|騒ぎ|にならない|にできない)|うっせ(ばか|あほ|ぼけ|かす|ごみ|くず)|ぶん殴|殴(るぞ|ってやる|りに)|なぐるぞ|ぼこぼこに(す|し)|ぼこすぞ|しばく(ぞ|で)|しばいたろ'
      || '|晒(してやる|し上げ|すぞ)|さらすぞ|さらしてやる|特定し(てやる|たぞ|たから)|住所特定|(学校|がっこう|家|いえ|おうち|住所|じゅうしょ|本名|顔|最寄り|もより)(を|は|も|が)?特定|(学校|がっこう|親|おや|先生|せんせい|みんな|くらす)に(ばらす(ぞ|よ|から|$)|ばらしてやる)|' || you || '(んち|(の)?(家|(?<!い)いえ|おうち|住所|じゅうしょ|学校|がっこう))(は|も|を)?(もう|全部|ぜんぶ)*(わかってる|分かってる|知ってる(から|ぞ|よ)|しってる(から|ぞ|よ)|ばれてる)|覚えてろよ|おぼえてろよ|後悔させ|呪うぞ|呪ってやる|のろってやる|地獄に(落|おち)|訴えてやる'
      || '|' || you || '(は|が|って|まじ|まじで|ほんと|ほんとに|ほんま|なんか)*(嫌い|きらい|大嫌い|だいきらい|うざ|きもい|きもすぎ|いらない|消えて|しんで|死んで|来るな|くるな|出てけ|うるさい|うるせ|くさい|臭い|気持ち悪|きもちわる|ばか(?!り)|あほ|ごみ|くず(?!し|れ)|ぶす|でぶ)'
      || '|(きもちわる|気持ち悪|きも|うざ|うるさ|くさ|臭)い?(んだよ|ぞ|な|わ)?(おまえ|お前|てめえ|てめ|きさま|貴様)'
      || '|^(まじ|ほんと|がち|この|くそ|ただの|ほんま)*(ばか|あほ|ぶす|でぶ|くず|ごみ|かす|はげ|ざこ|雑魚|阿呆|屑|無能|のろま|まぬけ|間抜け|ぼけ)+(だ|です|だな|だね|だよ|だろ|か|かよ|なの|じゃん|やん|め|が|野郎|やろう|すぎ|w)*$'
      || '|(?<![a-z])(kimoi|uzai|korosu))') then return 'abuse'; end if;
  -- カタカナで書いたときだけ悪口とみなす言葉（ひらがなの「ばかり」「つぶす」などと区別する）
  if t0 ~ ('(バカ(?!ンス|ロレア|ボン|みたいに(勉強|べんきょう|集中|難し|むずかし|長))|(?<!サ)ブス(?!ク|ッ)|デブ(?!リ)|(?<![ァ-ヶ])クズ(?![ァ-ヶ])|(?<![ァ-ヶ])ウザ(?!ワ|キ)|(?<![ァ-ヶ])キモ(?!ノ|ト)|ガイジ(?!ン)|アスペ(?!ク|ル)'
      || '|(おまえ|お前|オマエ|てめえ|テメエ|テメ|きさま|貴様|あんた|アンタ|こいつ|コイツ|そいつ|ソイツ|あいつ|アイツ|きみ|君|キミ|おめえ)(は|が|って|マジ|まじ|まじで|ほんと|ホント|ほんとに|ほんま|なんか|ただの)*(アホ|ゴミ|カス|ハゲ|チビ|ザコ|雑魚|無能|阿呆|屑))') then return 'abuse'; end if;
  -- 英語・ローマ字の悪口は、単語として書かれたときだけ（"who reads" や "be really" を止めないため）
  if u ~ '(?<![a-z0-9])(fuck(ing|er|ed|s|you|u)?|fuk|bitch(es)?|asshole|bastard|cunt|nigg(er|a)s?|whore|slut|stfu|kys|kill ?yourself|kill ?you|go ?die|motherfuck(er|ing)?|dick|baka|kimo|kuzu|busu|debu|aho)(?![a-z0-9])' then return 'abuse'; end if;

  -- (4) 性的な言葉（「裸子植物」「完全変態」「処女作」などは止めない）
  if t1 ~ ('((?<![一-鿿])えろ(い(?!ず)|画|動|本|げ|垢|話|すぎ|写|漫|まんが|あにめ|さいと)|えっろ|えっち(?!んぐ)|(?<![ぁ-ん])えち(画|動|写|な話|なはなし)|すけべ|むらむら|おっぱい|ちくび|乳首|巨乳|貧乳|爆乳|まんこ|ちんこ|ちんちん|ちんぽ|ぺにす|きんたま|おなに|自慰|射精|せっくす'
      || '|(?<![a-z])(sex|sexy|sexting)(?![a-z])|(?<![a-z])porn|ぽるの|あだると(?!ちる)|(?<![a-z])av(女優|男優|見|みて|みた|好き|すき)'
      || '|裸(?!子|眼|々|一貫|足)|はだか(?!る|っ)|全裸|ぜんら|ぬど(写|画|しゃしん)|(?<![a-z])nudes?(?![a-z])|脱いで(よ|みて|見せ|ほしい|くれ)|ぬいで(よ|みて|みせ)|脱げ(よ|ば)'
      || '|(ぱんつ|ぱんてぃ|下着|したぎ|ぶら|ぶらじゃ|水着|みずぎ|すく水)(は|の)?(何色|なにいろ|なに色|色|見せ|みせ|姿|すがた|写真|しゃしん|脱|ぬい)|胸(を|が|の|は)?(見せ|みせ|さわ|触|揉|もま|大き|おおき|さいず|何かっぷ|なにかっぷ)|ばすと(さいず|何)'
      || '|(?<![一-鿿])(体|からだ|身体)(を|の)?(見せ|みせ|さわ|触|写真|しゃしん)|さわらせて|触らせて|舐め(たい|させて)|きす(しよ|したい|して|しない)|はぐ(しよ|したい)|抱きたい|抱かせて|添い寝|そいね(しよ|したい)'
      || '|(一緒|いっしょ)に(寝よ|ねよ|寝たい|お風呂|おふろ)|お風呂(一緒|いっしょ|はいろ|入ろ)|処女(?!作|航海|地)|童貞|経験人数|性欲|せいよく|性癖|(?<!全|昆虫の|虫の|かえるの|両生類の|幼虫の|さなぎの)変態(?!を(覚|おぼ)|する(昆虫|虫|生)|とは)|へんたい|痴漢|ろりこん|気持ちいいこと|きもちいいこと|大人の(関係|遊び|あそび))')
     or t0 ~ '(?<![ァ-ヶ])エロ(?!イズ)' then return 'sexual'; end if;

  -- (5) 運営が足した言葉
  -- 記号や絵文字だけの言葉は、そろえると空になって「すべての文」に当たってしまうので、2文字より短いものは使わない
  if exists (select 1 from (select _chat_norm(w.word) as n from chat_words w) x where char_length(x.n) >= 2 and position(x.n in t1) > 0) then return 'extra'; end if;
  return null;
end $$;

-- schema11.sql と同じ中身に、返事 'care'（つらい気持ちの言葉。何も残さない・だれにも届かない）を足した。古い発言は _clean_step が片付ける
create or replace function public._chat_send(p_uid uuid, p_room text, p_kind text, p_body text, p_to text[]) returns text
language plpgsql security definer set search_path = public as $$
declare b text := btrim(coalesce(p_body, '')); c chat_members; r uuid[]; mid bigint := floor(extract(epoch from clock_timestamp()) * 1000000)::bigint;
begin
  if p_uid is null then return 'invalid'; end if;
  if p_kind is null or p_kind not in ('text', 'stamp') or char_length(b) not between 1 and 60 then return 'invalid'; end if;
  if p_kind = 'stamp' and b !~ '^s([1-9]|1[0-2])$' then return 'invalid'; end if;
  if p_kind = 'text' and _care(b) then return 'care'; end if;
  select * into c from chat_members where user_id = p_uid;
  if c.user_id is null or not c.ok then return 'age'; end if;
  if _banned(p_uid) then return 'banned'; end if;
  if not exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and updated_at > now() - interval '90 seconds') then return 'not_seated'; end if;
  if exists (select 1 from room_messages where user_id = p_uid and created_at > now() - interval '3 seconds') then return 'too_fast'; end if;
  if (select count(*) from room_messages where user_id = p_uid and created_at > now() - interval '10 minutes') >= 20 then return 'limit'; end if;
  if p_kind = 'text' then
    if _chat_ng(b) then return 'ng'; end if;
    r := _chat_readers(p_uid, p_room);
    if p_to is not null and not _chat_all() then
      select coalesce(array_agg(x), '{}') into r from unnest(r) x where _chat_key(p_uid, x) = any (p_to);
    end if;
    if cardinality(r) = 0 and not _chat_all() then return 'no_friend'; end if;
  end if;
  loop
    insert into room_messages (id, room_id, user_id, kind, body, shown_to, sent_name) overriding system value
      values (mid, p_room, p_uid, p_kind, b, r, (select name from profiles where user_id = p_uid)) on conflict (id) do nothing;
    exit when found;
    mid := mid + 1;
  end loop;
  return 'ok';
end $$;

-- 前のアプリは 'no_friend' と 'care' を知らないので、知っている返事に直す
create or replace function public.send_room_message(p_room text, p_kind text, p_body text) returns text
language sql security definer set search_path = public as $$
  select case r when 'no_friend' then 'error' when 'care' then 'ng' else r end from _chat_send(auth.uid(), p_room, p_kind, p_body, null) r;
$$;

-- ---------- 14. 残さないもの・片付け ----------
-- 記録のメモは残さない（端末の中だけに置く）。科目につらい気持ちの言葉があれば空にする
create or replace function public._session_plain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.memo := '';
  if new.subject <> '' and _care(new.subject) then new.subject := ''; end if;
  return new;
end $$;
drop trigger if exists session_plain on public.sessions;
create trigger session_plain before insert on public.sessions for each row execute function public._session_plain();
update public.sessions set memo = '' where memo <> '';

-- 感想に名前は残さない
create or replace function public._feedback_plain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.name := '';
  return new;
end $$;
drop trigger if exists feedback_plain on public.feedback;
create trigger feedback_plain before insert on public.feedback for each row execute function public._feedback_plain();
update public.feedback set name = '' where name <> '';

-- 13歳未満と答えた人の使い方の数字は残さない。答えたときに、それまでの分も消す（_age_fit）
create or replace function public._event_age() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from chat_members where user_id = new.user_id and not ok) then return null; end if;
  return new;
end $$;
drop trigger if exists event_age on public.events;
create trigger event_age before insert on public.events for each row execute function public._event_age();
delete from public.events e using public.chat_members c where c.user_id = e.user_id and not c.ok;

-- 運営のための記録を作る・書き足す。p_act があれば、運営がしたこととして残す。もとの行があれば、いまの中身を写す
create or replace function public._case(p_kind text, p_ref bigint, p_act text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into moderation_cases as k (kind, ref, target, name, handle, room_id, body, detail, reports, counted, reasons, said_at, hidden, reviewed, delete_at)
  select p_kind, p_ref, (select u.id from auth.users u where u.id = x.target), x.name, x.handle, x.room_id, x.body, x.detail, x.n, x.counted, x.reasons, x.at, x.hidden, x.reviewed, coalesce(x.last_at, now()) + interval '180 days'
  from (
    select m.user_id as target, coalesce(nullif(m.sent_name, ''), p.name, '') as name, coalesce(p.handle, '') as handle, m.room_id, m.body, jsonb_build_object('kind', m.kind) as detail,
      r.n, r.counted, r.reasons, r.last_at, m.created_at as at, m.hidden, m.reviewed
    from room_messages m left join profiles p on p.user_id = m.user_id
      cross join lateral (select count(*)::int as n, (count(*) filter (where y.counted))::int as counted, coalesce(array_agg(distinct y.reason) filter (where y.reason <> ''), '{}') as reasons, max(y.created_at) as last_at
        from message_reports y where y.message_id = m.id) r
    where p_kind = 'message' and m.id = p_ref
    union all
    select u.target, u.name, u.handle, u.room_id, u.body, jsonb_build_object('place', u.place, 'dream', u.dream, 'subject', u.subject, 'done', u.done), 1, 0, array[u.reason], u.created_at, u.created_at, false, u.done is not null
    from user_reports u where p_kind = 'person' and u.id = p_ref
    union all
    select g.owner, g.name, coalesce(p.handle, ''), null, '', jsonb_build_object('public', g.is_public, 'names', r.names), r.n, r.counted, r.reasons, r.last_at, g.created_at, g.hidden, r.seen
    from groups g left join profiles p on p.user_id = g.owner
      cross join lateral (select count(*)::int as n, (count(*) filter (where y.counted))::int as counted, coalesce(array_agg(distinct y.reason), '{}') as reasons, max(y.created_at) as last_at,
        coalesce(bool_and(y.done), false) as seen, coalesce(jsonb_agg(distinct y.name) filter (where y.name not in ('', g.name)), '[]') as names from group_reports y where y.group_id = g.id) r
    where p_kind = 'group' and g.id = p_ref) x
  on conflict (kind, ref) do update set reports = greatest(k.reports, excluded.reports), counted = greatest(k.counted, excluded.counted),
    reasons = (select coalesce(array_agg(distinct z), '{}') from unnest(k.reasons || excluded.reasons) z), hidden = excluded.hidden,
    reviewed = case when excluded.reports > k.reports then excluded.reviewed else k.reviewed or excluded.reviewed end, delete_at = greatest(k.delete_at, excluded.delete_at);
  if p_act is not null then
    update moderation_cases set acts = acts || jsonb_build_object('at', now(), 'act', p_act), reviewed = reviewed or p_act <> 'unban',
      hidden = case p_act when 'keep' then false when 'unban' then hidden else true end, delete_at = greatest(delete_at, now() + interval '180 days')
    where kind = p_kind and ref = p_ref;
  end if;
end $$;

-- 通報された発言・通報・グループが消えるときは、どんな消え方でも、先に記録へ写す
create or replace function public._case_keep() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'room_messages' then
    if exists (select 1 from message_reports where message_id = old.id) then perform _case('message', old.id); end if;
  elsif tg_table_name = 'user_reports' then
    if old.created_at > now() - interval '180 days' then perform _case('person', old.id); end if;
  elsif exists (select 1 from group_reports where group_id = old.id) then perform _case('group', old.id);
  end if;
  return old;
end $$;
drop trigger if exists case_keep on public.room_messages;
create trigger case_keep before delete on public.room_messages for each row execute function public._case_keep();
drop trigger if exists case_keep on public.user_reports;
create trigger case_keep before delete on public.user_reports for each row execute function public._case_keep();
drop trigger if exists case_keep on public.groups;
create trigger case_keep before delete on public.groups for each row execute function public._case_keep();

-- 片付けの1歩: 3つの仕事を、それぞれ300行まで。残りは次のときに。片付けがうまくいかなくても、呼んだ人の操作は止めない（server_state の 'clean' に理由が残る）
insert into public.server_state (key) values ('clean') on conflict do nothing;
create or replace function public._clean_step() returns void
language plpgsql security definer set search_path = public as $$
declare i int; c int; n int; err text; t constant timestamptz := now(); jobs constant int := 12;
begin
  select coalesce((body->>'job')::int, 0) % jobs, body->>'err' into i, err from server_state where key = 'clean';
  for k in 1..3 loop
    n := 0;
    begin
      case i
        -- チャット: 30日（番号は時刻の順なので、いちばん古い300件だけを見る）。通報されたものは記録に写ってから消える
        when 0 then delete from room_messages where created_at < t - interval '30 days' and id in (select id from room_messages order by id limit 300);
        when 1 then delete from seat_visits where ctid = any (array(select ctid from seat_visits where left_at < t - interval '3 hours' limit 300));
        when 2 then delete from rate_hits where ctid = any (array(select ctid from rate_hits where bucket < t - interval '2 days' limit 300));
        when 3 then
          delete from friend_declines where at < t - interval '3 days';
          delete from friend_ways where at < t - case how when 'link' then interval '7 days' else interval '30 days' end;
          delete from handle_log where greatest(picked_at, left_at) < t - interval '7 days';
        -- 終わった約束: 7日
        when 4 then delete from study_plans where id in (select id from study_plans where starts_at < t - interval '7 days' limit 300);
        when 5 then delete from group_plans where id in (select id from group_plans where starts_at < t - interval '7 days' limit 300);
        -- 灯り: 受け取ったものは90日、受け取られないものは1年
        when 6 then delete from gifts where id in (select id from gifts where created_at < t - interval '90 days' and (seen or created_at < t - interval '1 year') limit 300);
        -- 使い方の数字: 13か月
        when 7 then delete from events where created_at < t - interval '13 months' and id in (select id from events order by id limit 300);
        -- 感想: 12か月
        when 8 then delete from feedback where created_at < t - interval '12 months' and id in (select id from feedback order by id limit 300);
        -- 運営のための記録と通報: 180日
        when 9 then delete from moderation_cases where id in (select id from moderation_cases where delete_at < t limit 300);
        when 10 then
          delete from user_reports where created_at < t - interval '180 days';
          delete from group_reports where created_at < t - interval '180 days';
        -- 停止のしるしは、停止が終わって1年。機種変更の荷物は、期限が切れたらすぐ
        else
          delete from ban_marks where greatest(at, until) < t - interval '1 year';
          delete from account_moves where moved_at is null and expires_at < t;
      end case;
      get diagnostics c = row_count;
      n := c;
    exception when others then err := i || ': ' || left(sqlerrm, 200);
    end;
    if n = 0 then i := (i + 1) % jobs; end if;   -- まだありそうなら、同じ仕事を続ける
  end loop;
  update server_state set at = now(), body = jsonb_strip_nulls(jsonb_build_object('job', i, 'err', err)) where key = 'clean';
end $$;

-- schema12.sql と同じ中身に、片付けの1歩を足した
create or replace function public._tidy() returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select at from server_state where key = 'sweep') > now() - interval '30 seconds' then return; end if;
  -- だれかが片付けている最中なら何もしない
  perform 1 from server_state where key = 'sweep' and at <= now() - interval '30 seconds' for update skip locked;
  if not found then return; end if;
  update server_state set at = now() where key = 'sweep';
  delete from seat_claims where user_id in (select user_id from seat_claims where expires_at <= now() for update skip locked);
  delete from room_now where user_id in (select user_id from room_now where at < now() - interval '3 hours' for update skip locked);
  delete from room_days where day < _study_day(now()) - 1;
  perform _clean_step();
end $$;

-- ---------- 15. データを消す・書き出す ----------
-- サーバーにある自分のデータをすべて消す: 'ok' / 'not_signed_in'。もとにもどせない（アプリが2回たしかめてから呼ぶ）。
-- グループのリーダーだったら、いちばん古いメンバーがリーダーになる。通報された発言と通報は、文と理由だけを180日まで残す（だれのものか・名前・@ID・夢・科目は消す）。
-- このあとアプリは、ログインの情報を捨てて、新しく始める
create or replace function public.delete_my_account() returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g bigint;
begin
  if uid is null then return 'not_signed_in'; end if;
  perform pg_advisory_xact_lock(hashtext('account:' || uid));
  insert into ban_marks as b (key, n, until, at) select key, n, until, at from user_bans where user_id = uid and n > 0
    on conflict (key) do update set n = greatest(b.n, excluded.n), until = greatest(b.until, excluded.until), at = greatest(b.at, excluded.at);
  perform _case('message', message_id) from message_reports where reporter = uid;
  perform _case('group', group_id) from group_reports where reporter = uid;
  for g in select group_id from group_members where user_id = uid loop perform leave_group(g); end loop;
  -- 消すときに動くしくみ（トリガー）が、消えたあとの番号を書かないように、先に消す
  delete from seat_claims where user_id = uid;
  delete from friendships where a = uid or b = uid;
  delete from room_messages where user_id = uid;
  delete from user_reports where target = uid;
  update moderation_cases set target = null, name = case kind when 'group' then name else '' end, handle = '', detail = detail - 'dream' - 'subject' where target = uid;
  update room_messages set shown_to = array_remove(shown_to, uid) where uid = any (shown_to);
  -- 番号のつながりがない表
  delete from seat_visits where user_id = uid;
  delete from room_days where user_id = uid;
  -- ほかの表は、アカウントといっしょに消える
  delete from auth.users where id = uid;
  return 'ok';
end $$;

-- サーバーにある自分のデータ（JSON）。1時間に6回まで → {"error": "limit"}。ほかの人の番号は入れない。自分が通報されたことは入れない
create or replace function public.my_data() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('error', 'not_signed_in'); end if;
  if not _rate(uid, 'my_data', 6, 3600) then return jsonb_build_object('error', 'limit'); end if;
  return jsonb_strip_nulls(jsonb_build_object('app', 'focusfamily', 'kind', 'server', 'at', now(), 'moved', nullif(_moved(uid), false),
    'profile', (select jsonb_build_object('id', uid, 'handle', p.handle, 'name', p.name, 'color', p.color, 'dream', coalesce(x.dream, ''), 'created_at', p.created_at,
      'strangers', coalesce(x.strangers, false), 'show_room', coalesce(x.show_room, false), 'invited_by', (select handle from profiles where user_id = p.invited_by and not _blocked(p.invited_by, uid)), 'invited', (select count(*) from profiles where invited_by = uid))
      from profiles p left join people x on x.user_id = p.user_id where p.user_id = uid),
    'old_handles', (select jsonb_agg(handle order by handle) from handle_log where user_id = uid and left_at is not null),
    'age', (select jsonb_build_object('over13', ok, 'answered_at', created_at, 'chat_off', off) from chat_members where user_id = uid),
    'ban', (select jsonb_build_object('n', n, 'until', until) from user_bans where user_id = uid and n > 0),
    'seat', (select jsonb_build_object('room', room_id, 'seat', seat, 'phase', phase, 'subject', subject, 'since', since, 'music', music, 'streak', streak, 'hours', hours, 'nsess', nsess) from seat_claims where user_id = uid),
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) - 'user_id' - 'memo' order by s.started_at) from sessions s where s.user_id = uid), '[]'),
    -- 友だちの一覧の画面（list_friends）と同じ見えかた
    'friends', coalesce((select jsonb_agg(jsonb_build_object('handle', f.handle, 'name', case when f.state = 'friend' then f.name end, 'state', f.state) order by f.handle) from list_friends() f), '[]'),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'handle', b.handle, 'at', b.created_at) order by b.created_at) from blocks b where b.blocker = uid), '[]'),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'purpose', g.purpose, 'public', g.is_public, 'leader', g.owner = uid, 'joined_at', m.joined_at) order by m.joined_at) from group_members m join groups g on g.id = m.group_id where m.user_id = uid), '[]'),
    'plans', coalesce((select jsonb_agg(x order by x.starts_at) from (
      select sp.title, sp.map_id, sp.starts_at, sp.minutes, sp.owner = uid as mine from study_plans sp where sp.owner = uid or exists (select 1 from plan_members pm where pm.plan_id = sp.id and pm.user_id = uid)
      union all select gp.title, gp.map_id, gp.starts_at, gp.minutes, gp.created_by = uid from group_plans gp where gp.created_by = uid or exists (select 1 from group_plan_members pm where pm.plan_id = gp.id and pm.user_id = uid)) x), '[]'),
    'gifts', (select jsonb_build_object('sent', count(*) filter (where sender = uid), 'received', count(*) filter (where receiver = uid)) from gifts where sender = uid or receiver = uid),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('at', m.created_at, 'room', m.room_id, 'kind', m.kind, 'body', m.body, 'name', m.sent_name, 'readers', cardinality(m.shown_to), 'hidden', m.hidden) order by m.id) from room_messages m where m.user_id = uid), '[]'),
    'reports', (select jsonb_agg(x order by x.at) from (
      select 'message' as about, reason, created_at as at from message_reports where reporter = uid union all select 'group', reason, created_at from group_reports where reporter = uid
      union all select 'person', reason, created_at from user_reports where reporter = uid) x),
    'feedback', coalesce((select jsonb_agg(to_jsonb(f) - 'user_id' - 'id' order by f.created_at) from feedback f where f.user_id = uid), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('at', e.created_at, 'name', e.name, 'props', e.props, 'tester', nullif(e.tester, '')) order by e.created_at) from events e where e.user_id = uid), '[]')));
end $$;

-- ---------- 16. 機種変更 ----------
-- 前の端末: 12文字のコードを作り、コードから「鍵」と「合い言葉（p_key）」を計算する。荷物（p_box）を鍵で暗号にして、合い言葉といっしょに move_start で送る。
-- 新しい端末: コードを入れてもらい、同じ計算をして move_take で荷物を受け取る → 開いて端末に入れる → move_finish でサーバーの行も移る。
-- コードも鍵もサーバーには来ない。コードは10分・1回だけ。まちがえてよいのは10分に5回まで。計算のしかたは index.html の側に書く。
create or replace function public._move_hash(p_key text) returns text
language sql immutable set search_path = public as $$
  select case when p_key ~ '^[0-9a-f]{64}$' then encode(sha256(convert_to('move:' || p_key, 'UTF8')), 'hex') end;
$$;

-- {ok, until ミリ秒} / {error: 'not_signed_in' | 'moved' もう引っこした | 'invalid' | 'size' 荷物が100万文字をこえた | 'limit' 1時間に6回まで | 'busy' いま使っている人が多い}
-- もう一度呼ぶと、前のコードは使えなくなる
create or replace function public.move_start(p_key text, p_box text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text := _move_hash(p_key); u timestamptz := now() + interval '10 minutes';
begin
  if uid is null then return jsonb_build_object('error', 'not_signed_in'); end if;
  if _moved(uid) then return jsonb_build_object('error', 'moved'); end if;
  if h is null or coalesce(length(p_box), 0) < 16 then return jsonb_build_object('error', 'invalid'); end if;
  if length(p_box) > 1000000 then return jsonb_build_object('error', 'size'); end if;
  if not _rate(uid, 'move_start', 6, 3600) then return jsonb_build_object('error', 'limit'); end if;
  delete from account_moves where moved_at is null and expires_at < now();
  if (select count(*) >= 200 or sum(pg_column_size(box)) > 40000000 from account_moves where box is not null) then return jsonb_build_object('error', 'busy'); end if;
  insert into account_moves (user_id, code_hash, box, expires_at) values (uid, h, p_box, u)
    on conflict (user_id) do update set code_hash = excluded.code_hash, box = excluded.box, created_at = now(), expires_at = excluded.expires_at, taker = null;
  return jsonb_build_object('ok', true, 'until', floor(extract(epoch from u) * 1000)::bigint);
exception when unique_violation then return jsonb_build_object('error', 'invalid');
end $$;

-- 新しい端末で受け取る: {ok, box, until} / {error: 'not_signed_in' | 'no' コードがちがう・時間切れ・使用ずみ | 'limit' まちがいが5回（10分待つ） | 'self' 同じアカウント}
-- はじめに受け取った端末だけが、もう一度受け取れる（とちゅうで通信が切れたとき）。まだ何も移らない
create or replace function public.move_take(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m account_moves;
begin
  if uid is null then return jsonb_build_object('error', 'not_signed_in'); end if;
  if not _rate_left(uid, 'move_take', 5, 600) then return jsonb_build_object('error', 'limit'); end if;
  select * into m from account_moves where code_hash = _move_hash(p_key) for update;
  if m.user_id is null or m.moved_at is not null or m.expires_at < now() or coalesce(m.taker, uid) <> uid then
    perform _rate(uid, 'move_take', 5, 600);
    return jsonb_build_object('error', case when _rate_left(uid, 'move_take', 5, 600) then 'no' else 'limit' end);
  end if;
  if m.user_id = uid then return jsonb_build_object('error', 'self'); end if;
  if m.taker is null then update account_moves set taker = uid, expires_at = now() + interval '10 minutes' where user_id = m.user_id returning * into m; end if;
  return jsonb_build_object('ok', true, 'box', m.box, 'until', floor(extract(epoch from m.expires_at) * 1000)::bigint);
end $$;

-- 引っこしを終える（荷物を開けて、端末に入れたあとで）: 'ok'（もう一度呼んでも 'ok'） / 'no' 時間切れ・コードがちがう / 'not_signed_in'
create or replace function public.move_finish(p_key text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m account_moves;
begin
  if uid is null then return 'not_signed_in'; end if;
  select * into m from account_moves where code_hash = _move_hash(p_key) for update;
  if m.moved_at is not null and m.moved_to = uid then return 'ok'; end if;
  if m.user_id is null or m.moved_at is not null or m.taker is distinct from uid or m.expires_at < now() then return 'no'; end if;
  perform pg_advisory_xact_lock(hashtext('account:' || least(m.user_id, uid)));
  perform pg_advisory_xact_lock(hashtext('account:' || greatest(m.user_id, uid)));
  perform _move_rows(m.user_id, uid);
  -- 停止は、前の端末にも残る
  insert into user_bans (user_id, n, until, at, key) select m.user_id, b.n, b.until, b.at, b.key from user_bans b where b.user_id = uid and b.n > 0 on conflict (user_id) do nothing;
  -- この端末のアカウントが前に引っこしていても、いまは使っているアカウント
  delete from account_moves where user_id = uid;
  update account_moves set moved_to = uid where moved_to = m.user_id;
  update account_moves set moved_at = now(), moved_to = uid, box = null where user_id = m.user_id;
  return 'ok';
end $$;

-- 前の端末の画面用: {state: 'none' | 'waiting' コードを待っている | 'taken' 新しい端末が受け取った | 'moved' 引っこした, until}
create or replace function public.move_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_strip_nulls(jsonb_build_object('state', case when m.moved_at is not null then 'moved' when m.taker is not null then 'taken' else 'waiting' end,
      'until', case when m.moved_at is null then floor(extract(epoch from m.expires_at) * 1000)::bigint end, 'moved', nullif(m.moved_at is not null, false)))
    from account_moves m where m.user_id = auth.uid() and (m.moved_at is not null or m.expires_at > now())), '{"state": "none"}');
$$;

-- コードを使えなくする: 'ok' / 'none'（ない・もう引っこした）
create or replace function public.move_cancel() returns text
language plpgsql security definer set search_path = public as $$
begin
  delete from account_moves where user_id = auth.uid() and moved_at is null;
  return case when found then 'ok' else 'none' end;
end $$;

-- o（前の端末のアカウント）の行を、n（新しい端末のアカウント）に移す。両方に同じものがあれば、前の端末のものを残す。
-- 決まりがきびしいほうを残すもの: 13歳未満の答え・利用停止・回数の上限・ブロック・グループから外されたこと。申請と公開グループも、残った年れいの答えに合わせる
create or replace function public._move_rows(o uuid, n uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; k record;
begin
  delete from seat_claims where user_id in (o, n);
  delete from room_now where user_id in (o, n);
  -- 2つのアカウントのあいだの行
  delete from friendships where a = least(o, n) and b = greatest(o, n);
  delete from friend_ways where (sender = o and target = n) or (sender = n and target = o);
  delete from friend_declines where (sender = o and target = n) or (sender = n and target = o);
  delete from blocks where (blocker = o and blocked = n) or (blocker = n and blocked = o);
  delete from gifts where (sender = o and receiver = n) or (sender = n and receiver = o);
  update profiles set invited_by = null where (user_id = o and invited_by = n) or (user_id = n and invited_by = o);
  update profiles p set invited_by = q.invited_by from profiles q where p.user_id = o and q.user_id = n and p.invited_by is null;
  -- 友だち: 1組が1行（a < b）なので、向きを直して移す
  update friendships f set status = 'accepted' where o in (f.a, f.b) and f.status = 'pending' and exists (select 1 from friendships g
    where g.a = least(n, case when f.a = o then f.b else f.a end) and g.b = greatest(n, case when f.a = o then f.b else f.a end) and g.status = 'accepted');
  delete from friendships g where n in (g.a, g.b) and exists (select 1 from friendships f
    where f.a = least(o, case when g.a = n then g.b else g.a end) and f.b = greatest(o, case when g.a = n then g.b else g.a end));
  update friendships set a = least(n, case when a = o then b else a end), b = greatest(n, case when a = o then b else a end),
    requested_by = case when requested_by = o then n else requested_by end where o in (a, b);
  -- きびしいほうを残す
  update chat_members c set ok = false from chat_members d where c.user_id = o and d.user_id = n and c.ok and not d.ok;
  update chat_members c set banned_until = greatest(c.banned_until, d.banned_until) from chat_members d where c.user_id = o and d.user_id = n;
  update user_bans b set n = greatest(b.n, d.n), until = greatest(b.until, d.until), at = greatest(b.at, d.at) from user_bans d where b.user_id = o and d.user_id = _move_rows.n;
  update rate_hits h set n = h.n + d.n from rate_hits d where h.user_id = o and d.user_id = _move_rows.n and d.action = h.action and d.bucket = h.bucket;
  -- アカウントの番号を持つ表を、すべて順に（あとから足した表も入る）
  for r in select c.conrelid as t, c.conrelid::regclass::text as nm, a.attname as col, a.attnum as num from pg_constraint c join pg_class s on s.oid = c.conrelid join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and cardinality(c.conkey) = 1 and s.relnamespace = 'public'::regnamespace and s.relname <> 'account_moves' order by 2, 3
  loop
    -- 移すと重なる行は、新しい端末のほうを消す
    for k in select (select coalesce(string_agg(format(' and x.%I = y.%I', b.attname, b.attname), ''), '') from pg_attribute b where b.attrelid = r.t and b.attnum = any (i.indkey::int2[]) and b.attnum <> r.num) as same
      from pg_index i where i.indrelid = r.t and i.indisunique and i.indpred is null and i.indexprs is null and r.num = any (i.indkey::int2[])
    loop
      execute format('delete from %s x using %s y where x.%I = $1 and y.%I = $2%s', r.nm, r.nm, r.col, r.col, k.same) using n, o;
    end loop;
    execute format('update %s set %I = $1 where %I = $2', r.nm, r.col, r.col) using n, o;
  end loop;
  -- 番号のつながりがない表
  delete from seat_visits x using seat_visits y where x.user_id = n and y.user_id = o and y.room_id = x.room_id;
  update seat_visits set user_id = n where user_id = o;
  delete from room_days x using room_days y where x.user_id = n and y.user_id = o and y.day = x.day and y.map_id = x.map_id;
  update room_days set user_id = n where user_id = o;
  update room_messages set shown_to = array_replace(shown_to, o, n) where o = any (shown_to);
  -- 外されたグループには、もう入っていないことにする
  delete from group_members m using group_bans b, groups g where m.user_id = n and b.user_id = n and b.group_id = m.group_id and g.id = m.group_id and g.owner <> n;
  -- 停止と年れいの答えは、別々のアカウントから来ることがあるので、1つになったあとでそろえる
  update chat_members c set banned_until = greatest(c.banned_until, b.until) from user_bans b where c.user_id = _move_rows.n and b.user_id = _move_rows.n and b.until > now();
  perform _age_fit(n, true);
end $$;

-- 自分の@IDを返す（なければ作る）。schema11.sql と同じ使い方。国は残さない。moved = true 機種変更で、別の端末に引っこした
create or replace function public.my_profile(p_name text, p_color text, p_country text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text; tries int := 0; inv int; nm text := left(p_name, 12);
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where user_id = uid) then
    loop
      h := 'ff' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
      begin
        insert into profiles (user_id, handle) values (uid, h);
        exit;
      exception when unique_violation then
        tries := tries + 1; if tries > 20 then raise; end if;
      end;
    end loop;
  end if;
  update profiles set
    name = case when nm is null or nm = name then name when not _chat_ng(nm) then nm else name end,
    color = case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else color end
  where user_id = uid;
  select count(*) into inv from profiles where invited_by = uid;
  return (select jsonb_strip_nulls(jsonb_build_object('handle', handle, 'invited', inv, 'moved', nullif(_moved(uid), false))) from profiles where user_id = uid);
end $$;

-- 届いた申請に答える（schema5.sql と同じ使い方）: 'ok' / 'none'
create or replace function public.respond_friend(p_handle text, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null then return 'none'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null then return 'none'; end if;
  if p_accept then
    update friendships set status = 'accepted' where a = least(uid, o) and b = greatest(uid, o) and status = 'pending' and requested_by = o;
  else
    delete from friendships where a = least(uid, o) and b = greatest(uid, o) and status = 'pending' and requested_by = o;
  end if;
  return case when found then 'ok' else 'none' end;
end $$;

-- 招待コード: まちがえやすい 0/O/1/I を使わない6文字。先が読めない乱数から作る
create or replace function public._gcode() returns text
language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + get_byte(u.b, i) % 32, 1), '') from (select uuid_send(gen_random_uuid()) as b) u, generate_series(0, 5) i;
$$;

-- ---------- 17. 一度だけすること ----------
-- 13歳未満・まだ答えていない人に届いている返事待ちの申請は、@IDを入力した申請と同じ場所で待ってもらう（「13歳以上」と答えたら届く）。公開グループからは出る
do $$ begin
  if not exists (select 1 from public.schema_done where key = 'schema13_people') then
    perform public._age_fit(t.id, true) from (
      select case when f.requested_by = f.a then f.b else f.a end as id from public.friendships f where f.status = 'pending'
      union select m.user_id from public.group_members m join public.groups g on g.id = m.group_id where g.is_public) t
      where not public._grown(t.id);
    insert into public.schema_done (key) values ('schema13_people');
  end if;
  -- 前に保存された名前・夢・科目のうち、つらい気持ちの言葉は空にする（ほかの人の画面に出さない・残さない）
  if not exists (select 1 from public.schema_done where key = 'schema13_care') then
    update public.profiles set name = '' where name <> '' and public._care(name);
    update public.people set dream = '' where dream <> '' and public._care(dream);
    update public.seat_claims set name = '灯し手' where name <> '' and public._care(name);
    update public.seat_claims set subject = '' where subject <> '' and public._care(subject);
    update public.sessions set subject = '' where subject in (select x.subject from (select distinct subject from public.sessions where subject <> '') x where public._care(x.subject));
    insert into public.schema_done (key) values ('schema13_care');
  end if;
end $$;

-- ---------- 18. 席の表を直接読む入口 ----------
-- schema12b.sql で閉じてあれば、閉じたまま（古いファイルを実行し直して開いていたら、もう一度閉じる）。
-- まだ閉じていなければ、前のアプリのために残す。ただしブロックの関係の人は出てこない。閉じるときは schema12b.sql を実行する
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'seat_claims' and policyname = 'read claims') then
    insert into public.schema_done (key) values ('seats_closed') on conflict do nothing;
  end if;
  drop policy if exists "read claims" on public.seat_claims;
  revoke all on function public.can_see(uuid) from public, anon, authenticated;
  if exists (select 1 from public.schema_done where key = 'seats_closed') then
    if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'seat_claims') then
      alter publication supabase_realtime drop table public.seat_claims;
    end if;
    alter table public.seat_claims replica identity default;
    revoke all on function public.room_messages_since(text, bigint), public.handle_of(uuid) from public, anon, authenticated;
  else
    grant execute on function public.can_see(uuid) to authenticated;
    create policy "read claims" on public.seat_claims for select to authenticated using (public.can_see(user_id));
  end if;
end $$;

-- ---------- 権限 ----------
-- 新しい表は関数（security definer）からだけ使う。前からある関数は、前からの権限のまま
revoke all on table public.people, public.friend_ways, public.handle_log, public.group_bans, public.user_bans, public.user_reports from public, anon, authenticated;
revoke all on sequence public.user_reports_id_seq from public, anon, authenticated;
revoke all on function public._grown(uuid), public._banned(uuid), public._card_ok(uuid, uuid), public._age_fit(uuid, boolean), public._age_now(), public._room_ok(uuid, uuid), public._subject_plain(text), public._month_start(timestamptz),
  public._new_gcode(), public._who(uuid, text), public._ban(uuid), public._unban(uuid), public._ban_follow(), public._seat_dream(), public._friend_gate(), public._ask(uuid, uuid, boolean),
  public._block_note(), public._group_out(bigint, uuid), public._block(uuid, uuid, text), public._group_gate(), public._handle_ng(text), public._handle_why(uuid, text), public._people_guard(),
  public._chat_rows(uuid, text, bigint), public._sweep(text), public._seat_left() from public, anon, authenticated;
revoke all on function public.my_safety(), public.set_privacy(boolean, boolean), public.carry_ban(text), public.my_link(boolean), public.open_link(text, text), public.ask_friend(text),
  public.report_user(text, text, text, bigint), public.group_report(bigint, text), public.my_blocks(), public.unblock(text), public.change_handle(text) from public, anon;
grant execute on function public.my_safety(), public.set_privacy(boolean, boolean), public.carry_ban(text), public.my_link(boolean), public.open_link(text, text), public.ask_friend(text),
  public.report_user(text, text, text, bigint), public.group_report(bigint, text), public.my_blocks(), public.unblock(text), public.change_handle(text) to authenticated;
-- 運営画面はログインなしで開くので anon にも渡す（合言葉がないと何も返さない）
revoke all on function public.admin_people(text), public.admin_person(text, bigint, text), public.admin_group(text, bigint, text) from public;
grant execute on function public.admin_people(text), public.admin_person(text, bigint, text), public.admin_group(text, bigint, text) to anon, authenticated;

revoke all on table public.ban_marks, public.moderation_cases, public.account_moves from public, anon, authenticated;
revoke all on sequence public.moderation_cases_id_seq from public, anon, authenticated;
grant execute on function public.delete_my_account(), public.my_data(), public.move_start(text, text), public.move_take(text), public.move_finish(text), public.move_state(), public.move_cancel() to authenticated;
revoke all on function public.admin_cases(text, boolean), public.admin_case(text, bigint, text) from public;
grant execute on function public.admin_cases(text, boolean), public.admin_case(text, bigint, text) to anon, authenticated;

-- 前からある関数と表も、同じ決まりにそろえる: '_' で始まる関数はだれも直接呼べない。運営の関数（admin_）のほかは、ログインしていない人には呼べない
do $$
declare f record; t text;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and pg_get_userbyid(p.proowner) = current_user
      and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') loop
    if starts_with(f.proname, '_') then execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    elsif not starts_with(f.proname, 'admin_') then execute format('revoke all on function %s from public, anon', f.sig); end if;
  end loop;
  -- 表: アプリが直接使うのは、場所・席の並び・部屋を読むこと、自分の記録を読む・足すこと、使い方の数字と感想を足すことだけ（どの行かは RLS が決める）
  foreach t in array array['maps', 'seat_layout', 'rooms', 'seat_claims', 'sessions', 'events', 'feedback', 'admin_config', 'profiles', 'friendships', 'blocks', 'gifts', 'room_messages', 'message_reports', 'chat_members',
      'study_plans', 'plan_members', 'groups', 'group_members', 'group_plans', 'group_plan_members', 'group_reports'] loop
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
  end loop;
  grant select on table public.maps, public.seat_layout, public.rooms, public.seat_claims, public.sessions to authenticated;
  grant insert on table public.sessions, public.events, public.feedback to authenticated;
  -- 番号を自動でつける表に足すときに要る
  for f in select pg_get_serial_sequence(x, 'id') as q from unnest(array['public.events', 'public.feedback']) x loop
    if f.q is not null then execute format('grant usage on sequence %s to authenticated', f.q); end if;
  end loop;
end $$;

select 'できました。これで終わりです（schema13.sql）' as "結果";

-- ==================== schema14.sql ====================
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

select 'できました。これで終わりです（all.sql）。運営の合言葉はまだありません。schema11.sql のはじめに書いてあるやり方で決めてください' as "結果";
