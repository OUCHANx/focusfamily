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
