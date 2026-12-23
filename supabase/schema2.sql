-- ともしび 第3段階: 受験生テストの計測・感想・運営ダッシュボード
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema.sql の後）。
-- 最後の1行の「ここに合言葉」を自分で決めた合言葉に書き換えてから実行すること。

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
-- 見本の「ここに合言葉」のままでは運営画面に入れない（schema11.sql が通さない）。本当の合言葉は、SQL Editor で次の2行を
-- 1回実行して決める（'…' の中を自分で決めた長い合言葉にする。合言葉を書いたSQLはどこにも保存しない）:
--   insert into public.admin_config (id, pass_hash) values (1, extensions.crypt('ここを新しい合言葉にする', extensions.gen_salt('bf')))
--   on conflict (id) do update set pass_hash = excluded.pass_hash;
insert into public.admin_config (id, pass_hash) values (1, extensions.crypt('ここに合言葉', extensions.gen_salt('bf')))
on conflict (id) do nothing;
