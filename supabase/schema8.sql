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
