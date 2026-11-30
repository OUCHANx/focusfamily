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
