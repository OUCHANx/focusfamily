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
