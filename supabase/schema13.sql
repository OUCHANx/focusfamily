-- Focusfamily 第13段階: 安心して使えるように（通報・ブロック・13歳未満を守るしくみ・友だち申請・グループ・利用停止）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema12.sql のあと。schema12b.sql は、使っていれば先に）。何度実行しても壊れない。
-- いちばん下に「できました」と出たら終わり。書き換えるところはない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema13.sql の順で実行する（schema12.sql はいらない。実行しても止まる）。
-- 前のアプリもこのファイルを実行したあとそのまま動く（前からある関数の名前・引数・返す列は変えていない。新しい返事は、前のアプリが知っている返事に直して返す）。
--
-- 決まり:
--   ・13歳以上かどうかは「はい・いいえ」だけを残す（前と同じ）。まだ答えていない人は、13歳未満と同じあつかい。
--   ・友だち申請が届くのは、自分の招待リンクを開いた人・@IDを入力した人・同じグループ（招待コードで入る）の人から。
--     13歳未満と、まだ答えていない人には、自分の招待リンクを開いた人からだけ。おたがいに相手の@IDを入力したときは、その場で友だちになる。
--     送った人への返事と「申請中」の表示は、だれに送っても同じ（相手の年れいはわからない）。相手が「13歳以上」と答えたら、その申請は届く。
--     部屋の知らない人からの申請は、「知らない人からの申請を受けとる」を自分でオンにした人（13歳以上）だけに届く。
--   ・友だちに見えるのは「勉強中」だけ。どの部屋かは、本人がオンにしたときだけ。
--   ・夢と、自分で作った科目の名前は、友だちと同じグループ（招待コードで入る）の人にだけ見える。
--   ・ブロックすると、どの画面でもおたがいに見えなくなる。いつでもやめられる。
--   ・利用停止は 7日 → 30日 → ずっと。チャット・友だち申請・灯りを贈る・グループを作る、の全部が止まる。
--
-- 新しい関数（アプリが使うもの）:
--   my_safety    自分の設定・年れいの答え・利用停止 / set_privacy 設定を変える / carry_ban この端末の利用停止のしるしを知らせる
--   my_link      自分の招待リンクの中身 / open_link 招待リンクを開いた / ask_friend @IDを入力して申請する
--   report_user  人を通報する / group_report グループを通報する / my_blocks ブロックした人 / unblock ブロックをやめる
--   change_handle @ID を変える（1週間に3つまで）
-- 運営の画面が使うもの（合言葉がいる）: admin_people 人とグループの通報 / admin_person 人への対応 / admin_group グループへの対応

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

-- 友だちになるための道: 'link' その人の招待リンクを開いた（7日） / 'typed' その人の@IDを入力したが、まだ相手には届けていない（30日）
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

-- ---------- 2. 小さな道具 ----------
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
  v_n := coalesce((select max(x.n) from user_bans x where x.key = k), 0) + 1;
  v_until := case v_n when 1 then now() + interval '7 days' when 2 then now() + interval '30 days' else 'infinity'::timestamptz end;
  insert into user_bans (user_id, n, until, at, key) values (p_uid, v_n, v_until, now(), k) on conflict (user_id) do nothing;
  update user_bans set n = v_n, until = greatest(until, v_until), at = now() where key = k;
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
declare uid uuid := auth.uid(); b user_bans;
begin
  if uid is null or coalesce(p_key, '') !~ '^[0-9a-f]{32}$' or not _rate(uid, 'carry_ban', 20, 3600) then return 'ok'; end if;
  select * into b from user_bans where key = p_key order by until desc nulls last, n desc limit 1;
  if b.user_id is not null then
    insert into user_bans (user_id, n, until, at, key) values (uid, b.n, b.until, b.at, b.key)
      on conflict (user_id) do update set n = greatest(user_bans.n, excluded.n), until = greatest(user_bans.until, excluded.until), key = excluded.key;
    update chat_members set banned_until = (select until from user_bans where user_id = uid and until > now()) where user_id = uid;
  end if;
  return case when _banned(uid) then 'banned' else 'ok' end;
end $$;

-- ---------- 4. 自分の設定 ----------
-- {age: 'ok' 13歳以上 | 'under' 13歳未満 | 'none' まだ答えていない, strangers, room, blocked ブロックした人の数,
--  ban: {until ミリ秒（ずっとのときは入れない）, forever, n}（停止中だけ）, mark 端末に残すしるし（停止されたことがある人だけ）}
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
    'blocked', (select count(*) from blocks where blocker = uid),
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

-- 「13歳以上」と答えた人に、待っていた申請を届ける（30件まで）
create or replace function public._grown_now() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.ok then
    insert into friendships (a, b, status, requested_by)
      select least(w.sender, w.target), greatest(w.sender, w.target), 'pending', w.sender from friend_ways w
        where w.target = new.user_id and w.how = 'typed' and w.at > now() - interval '30 days' order by w.at limit 30
      on conflict do nothing;
    delete from friend_ways where target = new.user_id and how = 'typed';
  end if;
  return null;
end $$;
drop trigger if exists grown_now on public.chat_members;
create trigger grown_now after insert or update of ok on public.chat_members for each row execute function public._grown_now();

-- @IDを入力して（または招待リンクから）申請する。返事は _ask のとおり
create or replace function public.ask_friend(p_handle text) returns text
language sql security definer set search_path = public as $$
  select _ask(auth.uid(), (select user_id from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')), false);
$$;

-- 前のアプリの申請。'banned' を知らないので 'limit'（今は申請できません）を返す
create or replace function public.request_friend(p_handle text)
returns text language sql security definer set search_path = public as $$
  select case r when 'banned' then 'limit' else r end from ask_friend(p_handle) r;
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

-- 自分の招待リンクの中身: {handle, key}。リンクは ?f=<handle>&k=<key>。p_new = true で鍵を作り直す（前に配ったリンクからは申請できなくなる）
create or replace function public.my_link(p_new boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  insert into people (user_id) values (uid) on conflict do nothing;
  update people set link_key = left(replace(gen_random_uuid()::text, '-', ''), 12) where user_id = uid and (link_key is null or p_new);
  return (select jsonb_build_object('handle', p.handle, 'key', x.link_key) from profiles p join people x on x.user_id = p.user_id where p.user_id = uid);
end $$;

-- 招待リンクを開いた人が呼ぶ。返事は claim_invite と同じ: 'ok' 招待として数えた / 'already' / 'not_found' / 'self'
-- 開いてから7日のあいだ、その人に友だち申請を送れる（リンクに鍵がある人には、鍵が合っているときだけ）
create or replace function public.open_link(p_handle text, p_key text default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; k text;
begin
  if uid is null or not _rate(uid, 'open_link', 30, 3600) then return 'not_found'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null or _blocked(o, uid) then return 'not_found'; end if;
  if o = uid then return 'self'; end if;
  select link_key into k from people where user_id = o;
  if k is null or k = p_key then
    insert into friend_ways (sender, target, how) values (uid, o, 'link') on conflict (sender, target, how) do update set at = now();
  end if;
  update profiles set invited_by = o where user_id = uid and invited_by is null;
  return case when found then 'ok' else 'already' end;
end $$;
create or replace function public.claim_invite(p_handle text)
returns text language sql security definer set search_path = public as $$
  select open_link(p_handle, null);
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

-- グループの通報: 入っている人はどのグループでも、入っていない人は公開グループ（13歳以上）だけ。
-- 公開グループは、数える通報が3人になると検索に出なくなる（数え方は schema11.sql と同じ）。非公開のグループは運営に届く
-- 'ok' / 'already' / 'no'
create or replace function public.group_report(p_id bigint, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today int; g groups;
begin
  select * into g from groups where id = p_id;
  if uid is null or g.id is null or g.owner = uid or not (_gmember(p_id, uid) or (g.is_public and _chat_ok(uid))) then return 'no'; end if;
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
  select group_report(p_id, 'other');
$$;

-- ---------- 8. グループ ----------
-- 外された人は、どの入り方でももう入れない（どの関数から入れても効く）
create or replace function public._group_gate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from group_bans where group_id = new.group_id and user_id = new.user_id) then return null; end if;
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

-- 入る: 'ok' / 'already' / 'not_found' / 'full' / 'limit' / 'age' / 'no'（外された・ブロックの関係）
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
  if c = '' and not _chat_ok(uid) then return 'age'; end if;
  if _gmember(g.id, uid) then return 'already'; end if;
  if exists (select 1 from group_bans b where b.group_id = g.id and b.user_id = uid) then return 'no'; end if;
  if exists (select 1 from group_members m where m.group_id = g.id and _blocked(m.user_id, uid)) then return 'no'; end if;
  if (select count(*) from group_members where group_id = g.id) >= 30 then return 'full'; end if;
  if (select count(*) from group_members where user_id = uid) >= 10 then return 'limit'; end if;
  insert into group_members (group_id, user_id) values (g.id, uid);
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
-- 外のサービスの名前・電話番号のような数字・悪口が入った@IDか
create or replace function public._handle_ng(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select _chat_ng(p) or _chat_ng(replace(p, '_', ' ')) or _chat_ng(replace(p, '_', ''))
    or replace(p, '_', '') ~ '(insta(?!n|l|b)|instagra|tiktok|t1ktok|twitter|discord|disc0rd|kakao|snapchat|telegram|whatsapp|facebook|youtube|gmail|bereal|wechat|skype|onlyfans|[0-9]{7})'
    or p ~ '(^|_)(line|l1ne|ig|insta|1nsta|tw|dm|tel|snap|fb|yt|mail|threads|id|x)(id|to)?[0-9]*(_|$)' and p ~ '_'
    or p ~ '^(line(?!s|d|n|r|a?r|age|up)|snap(?!p|e|s))[a-z0-9_]{2,}$'
    or replace(p, '_', '') ~ '((?<!h)oppai|chinko|tinko|chinpo|(?<![a-z])manko|hentai|(?<![a-z])ecchi|porn|(?<![a-z])uzai|kimoi|korosu|korose|shineyo|fuck|bitch|nigg[ae]|(?<![a-z])rape(?![a-z]))'
    or p ~ '(^|_|[0-9])(baka|aho|busu|debu|kuzu|gomi|hage|kuso|zako|ero|eroi|sex|sexy)([0-9]|_|$)';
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
  select case r when 'ng' then 'taken' when 'limit' then 'taken' else r end from change_handle(p_handle) r;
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
create or replace function public.tick(p_room text default null, p_rev bigint default 0, p_msg bigint default null, p_gift bigint default null,
  p_phase text default null, p_subject text default null, p_ago int default null, p_left int default null,
  p_solo boolean default null, p_name text default null, p_color text default null, p_music text default null, p_scope boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); out jsonb; here text; res text; c record; pp jsonb; ss jsonb; rv bigint; ct jsonb; sc jsonb; r0 bigint := greatest(coalesce(p_rev, 0), 0);
begin
  if uid is null then return jsonb_build_object('res', 'not_signed_in'); end if;
  if p_gift is not null then update gifts set seen = true where receiver = uid and not seen and id <= p_gift; end if;
  out := jsonb_build_object('now', floor(extract(epoch from now()) * 1000)::bigint,
    'ban', nullif(_banned(uid), false),
    'req', (select count(*) from friendships where status = 'pending' and requested_by <> uid and (a = uid or b = uid)),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.id) from (
      select x.id, case when _friends(x.sender, uid) then coalesce(p.name, '') else '' end as name from gifts x left join profiles p on p.user_id = x.sender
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
-- 'ban' は 7日 → 30日 → ずっと、の順に進む。'unban' は停止をやめて1つもどす（schema9.sql と同じ使い方）
create or replace function public.admin_moderate(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  select user_id into u from room_messages where id = p_id;
  if u is null or p_act is null or p_act not in ('hide', 'keep', 'ban', 'unban') then return 'no'; end if;
  if p_act = 'ban' then perform _ban(u); elsif p_act = 'unban' then perform _unban(u); end if;
  if p_act <> 'unban' then update room_messages set hidden = (p_act <> 'keep'), reviewed = true where id = p_id; end if;
  return 'ok';
end $$;

-- 人とグループの通報の一覧（まだ見ていないものだけ）。id は admin_person / admin_group に渡す番号
create or replace function public.admin_people(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object(
    'people', coalesce((select jsonb_agg(x order by x.last_at desc) from (
      select max(r.id) as id, max(r.created_at) as last_at, count(distinct r.reporter)::int as n, coalesce(max(p.name), '') as name, coalesce(max(p.handle), '') as handle, coalesce(max(e.dream), '') as dream,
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
    case when p_since is not null then least(greatest(extract(epoch from now() - p_since), 0), 86400)::int end, null, coalesce(p_solo, false), p_name, p_color, null);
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
-- ---------- 13. 一度だけすること ----------
-- 13歳未満・まだ答えていない人に届いている返事待ちの申請のうち、招待リンクから来た人のもの以外を消す
do $$ begin
  if not exists (select 1 from public.schema_done where key = 'schema13_people') then
    delete from public.friendships f using public.profiles s, public.profiles t
      where f.status = 'pending' and s.user_id = f.requested_by and t.user_id = case when f.requested_by = f.a then f.b else f.a end
        and not public._grown(t.user_id) and s.invited_by is distinct from t.user_id;
    insert into public.schema_done (key) values ('schema13_people');
  end if;
end $$;

-- ---------- 14. 席の表を直接読む入口 ----------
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
revoke all on function public._grown(uuid), public._banned(uuid), public._card_ok(uuid, uuid), public._grown_now(), public._room_ok(uuid, uuid), public._subject_plain(text), public._month_start(timestamptz),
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

select 'できました。これで終わりです（schema13.sql）' as "結果";
