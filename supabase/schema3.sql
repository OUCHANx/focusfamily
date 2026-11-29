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
