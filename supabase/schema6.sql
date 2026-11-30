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
