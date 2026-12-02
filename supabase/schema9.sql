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
