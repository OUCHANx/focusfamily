-- ともしび 第4段階②: 2つ目の部屋「放課後の教室」（30席）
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
