-- Focusfamily 第13段階: 安心して使えるように（通報・ブロック・13歳未満を守るしくみ・友だち申請・グループ・利用停止・片付け・データを消す・書き出す・機種変更）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema12.sql のあと。schema12b.sql は、使っていれば先に）。何度実行しても壊れない。
-- いちばん下に「できました」と出たら終わり。書き換えるところはない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema13.sql の順で実行する（schema12.sql はいらない。実行しても止まる）。
-- 前のアプリもこのファイルを実行したあとそのまま動く（前からある関数の名前・引数・返す列は変えていない。新しい返事は、前のアプリが知っている返事に直して返す）。
--
-- 決まり:
--   ・13歳以上かどうかは「はい・いいえ」だけを残す（前と同じ）。まだ答えていない人は、13歳未満と同じあつかい。
--   ・友だち申請が届くのは、自分の招待リンクを開いた人・@IDを入力した人・同じグループ（招待コードで入る）の人から。
--     13歳未満と、まだ答えていない人には、自分の招待リンク（鍵つき。my_link が作る）を開いた人からだけ。おたがいに相手の@IDを入力したときは、その場で友だちになる。
--     送った人への返事と「申請中」の表示は、だれに送っても同じ（相手の年れいはわからない）。相手が「13歳以上」と答えたら、その申請は届く。
--     部屋の知らない人からの申請は、「知らない人からの申請を受けとる」を自分でオンにした人（13歳以上）だけに届く。
--   ・友だちに見えるのは「勉強中」だけ。どの部屋かは、本人がオンにしたときだけ。
--   ・夢と、自分で作った科目の名前は、友だちと同じグループ（招待コードで入る）の人にだけ見える。
--   ・ブロックすると、どの画面でもおたがいに見えなくなる。いつでもやめられる。
--   ・だれでも入れるグループ（公開）は、13歳以上と答えた人だけ。招待コードで入るときも同じ。
--   ・利用停止は 7日 → 30日 → ずっと。チャット・友だち申請・灯りを贈る・グループを作る・グループに入る・グループの予定を作る、の全部が止まる。
--   ・残す長さ: チャットは30日、通報された発言と通報は180日、使い方の数字は13か月、感想は12か月、終わった約束は7日、受け取った灯りは90日。
--     データを消した人の記録は、文と理由だけを残す（名前・@ID・夢・科目は、消したときに空にする）。
--     時計のしくみは使わず、だれかがアプリを使うたびに少しずつ片付ける（_clean_step）。
--   ・勉強のメモ・感想の名前・国は、送られてきても残さない。13歳未満と答えた人の使い方の数字も残さない。
--   ・「死にたい」のような言葉は、チャットにも名前にも残さない。文字を送ったときの返事は 'care'（アプリが相談先のカードを出す）。
--
-- 新しい関数（アプリが使うもの）:
--   my_safety    自分の設定・年れいの答え・利用停止 / set_privacy 設定を変える / carry_ban この端末の利用停止のしるしを知らせる
--   my_link      自分の招待リンクの中身 / open_link 招待リンクを開いた / ask_friend @IDを入力して申請する
--   report_user  人を通報する / group_report グループを通報する / my_blocks ブロックした人 / unblock ブロックをやめる
--   change_handle @ID を変える（1週間に3つまで）
--   delete_my_account サーバーのデータをすべて消す / my_data サーバーにある自分のデータを書き出す
--   move_start 機種変更のコードを作る / move_take 新しい端末で受け取る / move_finish 引っこしを終える / move_state いまどうなっているか / move_cancel やめる
-- 運営の画面が使うもの（合言葉がいる）: admin_people 人とグループの通報 / admin_person 人への対応 / admin_group グループへの対応
--   / admin_cases 取ってある記録（発言やアカウントが消えたあとも180日残る） / admin_case それへの対応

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

-- 友だちになるための道: 'link' その人の招待リンクを、合っている鍵で開いた（7日） / 'typed' その人の@IDを入力したが、まだ相手には届けていない（30日）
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

-- 停止された人がデータを消したあとも残す「端末のしるし」。だれのものかは残さない（でたらめな番号だけ）
create table if not exists public.ban_marks (
  key text primary key,
  n int not null,
  until timestamptz,
  at timestamptz not null default now()
);
alter table public.ban_marks enable row level security;

-- 運営のための記録: 通報された発言・運営が対応した発言・消えたアカウントやグループの通報。元の行が消えるときに写して、180日残す。
-- ref 元の番号（発言・人の通報・グループ） / target だれのことか（その人がデータを消したら、name・handle・夢・科目といっしょに空になる） / acts 運営がしたこと [{at, act}]
create table if not exists public.moderation_cases (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('message', 'person', 'group')),
  ref bigint not null,
  target uuid references auth.users(id) on delete set null,
  name text not null default '',
  handle text not null default '',
  room_id text,
  body text not null default '',
  detail jsonb not null default '{}',
  reports int not null default 0,
  counted int not null default 0,
  reasons text[] not null default '{}',
  said_at timestamptz,
  hidden boolean not null default false,
  reviewed boolean not null default false,
  acts jsonb not null default '[]',
  created_at timestamptz not null default now(),
  delete_at timestamptz not null default now() + interval '180 days',
  unique (kind, ref)
);
create index if not exists moderation_cases_target on public.moderation_cases (target);
create index if not exists moderation_cases_delete on public.moderation_cases (delete_at);
alter table public.moderation_cases enable row level security;

-- 機種変更: 前の端末が作った、暗号にした引っこしの荷物。サーバーは荷物を開けられない（鍵はコードから端末が作る。サーバーに来るのは別の半分だけ）。
-- code_hash 受け取りの合い言葉（元にもどせない形） / taker 受け取りはじめた新しいアカウント / moved_at 引っこしが終わった時刻 / moved_to 引っこし先
create table if not exists public.account_moves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null unique,
  box text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  taker uuid references auth.users(id) on delete set null,
  moved_at timestamptz,
  moved_to uuid references auth.users(id) on delete set null
);
create index if not exists account_moves_taker on public.account_moves (taker);
create index if not exists account_moves_to on public.account_moves (moved_to);
alter table public.account_moves enable row level security;

-- 片付けと「すべて消す」が速く終わるように
create index if not exists rate_hits_bucket on public.rate_hits (bucket);
create index if not exists room_messages_user on public.room_messages (user_id);
create index if not exists message_reports_reporter on public.message_reports (reporter);
create index if not exists gifts_sender on public.gifts (sender);
create index if not exists gifts_receiver_all on public.gifts (receiver);
create index if not exists gifts_at on public.gifts (created_at);
create index if not exists feedback_user on public.feedback (user_id);
create index if not exists profiles_invited on public.profiles (invited_by);
create index if not exists friend_declines_target on public.friend_declines (target);
create index if not exists study_plans_owner on public.study_plans (owner);
create index if not exists study_plans_starts on public.study_plans (starts_at);
create index if not exists plan_members_user on public.plan_members (user_id);
create index if not exists groups_owner on public.groups (owner);
create index if not exists group_plans_creator on public.group_plans (created_by);
create index if not exists group_plans_starts on public.group_plans (starts_at);
create index if not exists group_plan_members_user on public.group_plan_members (user_id);
create index if not exists group_reports_reporter on public.group_reports (reporter);
create index if not exists room_now_room on public.room_now (room_id);

-- ---------- 2. 小さな道具 ----------
-- 機種変更で、別の端末に引っこしたあとのアカウントか（前の端末には「引っこしました」と出す）
create or replace function public._moved(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from account_moves where user_id = p_uid and moved_at is not null);
$$;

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
  v_n := greatest((select max(x.n) from user_bans x where x.key = k), (select y.n from ban_marks y where y.key = k), 0) + 1;
  v_until := case v_n when 1 then now() + interval '7 days' when 2 then now() + interval '30 days' else 'infinity'::timestamptz end;
  insert into user_bans (user_id, n, until, at, key) values (p_uid, v_n, v_until, now(), k) on conflict (user_id) do nothing;
  update user_bans set n = v_n, until = greatest(until, v_until), at = now() where key = k;
  update ban_marks set n = v_n, until = greatest(until, v_until), at = now() where key = k;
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
  update ban_marks set n = greatest(n - 1, 0), until = null where key = k and until > now();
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
declare uid uuid := auth.uid(); b record;
begin
  if uid is null or coalesce(p_key, '') !~ '^[0-9a-f]{32}$' or not _rate(uid, 'carry_ban', 20, 3600) then return 'ok'; end if;
  select x.n, x.until, x.at, x.key into b from (select n, until, at, key from user_bans where key = p_key union all select n, until, at, key from ban_marks where key = p_key) x
    order by x.until desc nulls last, x.n desc limit 1;
  if found and b.n > 0 then
    insert into user_bans (user_id, n, until, at, key) values (uid, b.n, b.until, b.at, b.key)
      on conflict (user_id) do update set n = greatest(user_bans.n, excluded.n), until = greatest(user_bans.until, excluded.until), key = excluded.key;
    update chat_members set banned_until = (select until from user_bans where user_id = uid and until > now()) where user_id = uid;
  end if;
  return case when _banned(uid) then 'banned' else 'ok' end;
end $$;

-- ---------- 4. 自分の設定 ----------
-- {age: 'ok' 13歳以上 | 'under' 13歳未満 | 'none' まだ答えていない, strangers, room, blocked ブロックした人の数,
--  ban: {until ミリ秒（ずっとのときは入れない）, forever, n}（停止中だけ）, mark 端末に残すしるし（停止されたことがある人だけ）, moved: true（機種変更で、別の端末に引っこした）}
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
    'blocked', (select count(*) from blocks where blocker = uid), 'moved', nullif(_moved(uid), false),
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

-- 年れいの答えが決まった・変わった・引っこしで1つになったときに、届いている申請とグループを答えに合わせる
--   13歳以上: 待っていた申請を届ける（30件まで）
--   13歳未満・まだ答えていない: 公開グループから出る。13歳未満なら使い方の数字を消す。p_hold = true のときは、招待リンクから来た人のもの以外の申請を friend_ways にもどす
create or replace function public._age_fit(p_uid uuid, p_hold boolean) returns void
language plpgsql security definer set search_path = public as $$
declare k boolean := (select ok from chat_members where user_id = p_uid); g bigint; nxt uuid;
begin
  if k then
    insert into friendships (a, b, status, requested_by)
      select least(w.sender, w.target), greatest(w.sender, w.target), 'pending', w.sender from friend_ways w
        where w.target = p_uid and w.how = 'typed' and w.at > now() - interval '30 days' order by w.at limit 30
      on conflict do nothing;
    delete from friend_ways where target = p_uid and how = 'typed';
    return;
  end if;
  if p_hold then
    with f as (delete from friendships x where x.status = 'pending' and p_uid in (x.a, x.b) and x.requested_by <> p_uid
        and not exists (select 1 from friend_ways w where w.sender = x.requested_by and w.target = p_uid and w.how = 'link' and w.at > now() - interval '7 days') returning x.requested_by)
      insert into friend_ways (sender, target, how) select f.requested_by, p_uid, 'typed' from f on conflict do nothing;
  end if;
  for g in select m.group_id from group_members m join groups x on x.id = m.group_id where m.user_id = p_uid and x.is_public loop
    delete from group_members where group_id = g and user_id = p_uid;
    delete from group_plan_members pm using group_plans p where pm.plan_id = p.id and p.group_id = g and pm.user_id = p_uid;
    delete from group_plans where group_id = g and created_by = p_uid;
    if exists (select 1 from groups where id = g and owner = p_uid) then
      select user_id into nxt from group_members where group_id = g order by _grown(user_id) desc, joined_at limit 1;
      if nxt is null then delete from groups where id = g; else update groups set owner = nxt where id = g; end if;
    end if;
  end loop;
  if k is false then delete from events where user_id = p_uid; end if;
end $$;
create or replace function public._age_now() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform _age_fit(new.user_id, tg_op = 'UPDATE');
  return null;
end $$;
drop trigger if exists age_now on public.chat_members;
create trigger age_now after insert or update of ok on public.chat_members for each row execute function public._age_now();

-- @IDを入力して（または招待リンクから）申請する。返事は _ask のとおり。引っこしたあとの前の端末には 'moved'（下のほかの新しい関数も同じ）
create or replace function public.ask_friend(p_handle text) returns text
language sql security definer set search_path = public as $$
  select case when _moved(auth.uid()) then 'moved' else _ask(auth.uid(), (select user_id from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '')), false) end;
$$;

-- 前のアプリの申請。'banned' を知らないので 'limit'（今は申請できません）を返す
create or replace function public.request_friend(p_handle text)
returns text language sql security definer set search_path = public as $$
  select case when r in ('banned', 'moved') then 'limit' else r end from ask_friend(p_handle) r;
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

-- 自分の招待リンクの中身: {handle, key}。リンクは ?f=<handle>&k=<key>。p_new = true で鍵を作り直す（前に配ったリンクは、もう開いた人の分も使えなくなる）
create or replace function public.my_link(p_new boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  insert into people (user_id) values (uid) on conflict do nothing;
  update people set link_key = left(replace(gen_random_uuid()::text, '-', ''), 12) where user_id = uid and (link_key is null or p_new);
  if p_new then delete from friend_ways where target = uid and how = 'link'; end if;
  return (select jsonb_strip_nulls(jsonb_build_object('handle', p.handle, 'key', x.link_key, 'moved', nullif(_moved(uid), false))) from profiles p join people x on x.user_id = p.user_id where p.user_id = uid);
end $$;

-- 招待リンクを開いた人が呼ぶ。返事は claim_invite と同じ: 'ok' 招待として数えた / 'already' / 'not_found' / 'self'
-- 鍵が合っていれば、開いてから7日のあいだ、相手が13歳未満・まだ答えていないときも申請が届く。
-- 鍵がない（前のアプリのリンク）・ちがうときは、招待として数えるだけ。そのあとの申請は、@IDを入力したときと同じ
create or replace function public.open_link(p_handle text, p_key text default null) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid; k text;
begin
  if _moved(uid) then return 'moved'; end if;
  if uid is null or not _rate(uid, 'open_link', 30, 3600) then return 'not_found'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null or _blocked(o, uid) then return 'not_found'; end if;
  if o = uid then return 'self'; end if;
  select link_key into k from people where user_id = o;
  if k = p_key then
    insert into friend_ways (sender, target, how) values (uid, o, 'link') on conflict (sender, target, how) do update set at = now();
  end if;
  update profiles set invited_by = o where user_id = uid and invited_by is null;
  return case when found then 'ok' else 'already' end;
end $$;
create or replace function public.claim_invite(p_handle text)
returns text language sql security definer set search_path = public as $$
  select case r when 'moved' then 'not_found' else r end from open_link(p_handle, null) r;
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
  if _moved(uid) then return 'moved'; end if;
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

-- グループの通報: 入っている人・外された人はどのグループでも、ほかの人は公開グループ（13歳以上）だけ。
-- 公開グループは、数える通報が3人になると検索に出なくなる（数え方は schema11.sql と同じ）。非公開のグループは運営に届く
-- 'ok' / 'already' / 'no'
create or replace function public.group_report(p_id bigint, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today int; g groups;
begin
  if _moved(uid) then return 'moved'; end if;
  select * into g from groups where id = p_id;
  if uid is null or g.id is null or g.owner = uid or not (_gmember(p_id, uid) or (g.is_public and _chat_ok(uid)) or exists (select 1 from group_bans where group_id = p_id and user_id = uid)) then return 'no'; end if;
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
  select case r when 'moved' then 'no' else r end from group_report(p_id, 'other') r;
$$;

-- ---------- 8. グループ ----------
-- 外された人は、どの入り方でももう入れない。公開グループは13歳以上と答えた人だけ（どの関数から入れても効く）
create or replace function public._group_gate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from group_bans where group_id = new.group_id and user_id = new.user_id) then return null; end if;
  if not _grown(new.user_id) and exists (select 1 from groups where id = new.group_id and is_public) then return null; end if;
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

-- 入る: 'ok' / 'already' / 'not_found' / 'full' / 'limit'（利用停止中も） / 'age' 公開グループは13歳以上だけ（コードで入るときも） / 'no'（外された・ブロックの関係）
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
  if g.is_public and not _grown(uid) then return 'age'; end if;
  if _gmember(g.id, uid) then return 'already'; end if;
  if _banned(uid) then return 'limit'; end if;
  if exists (select 1 from group_bans b where b.group_id = g.id and b.user_id = uid) then return 'no'; end if;
  if exists (select 1 from group_members m where m.group_id = g.id and _blocked(m.user_id, uid)) then return 'no'; end if;
  if (select count(*) from group_members where group_id = g.id) >= 30 then return 'full'; end if;
  if (select count(*) from group_members where user_id = uid) >= 10 then return 'limit'; end if;
  insert into group_members (group_id, user_id) values (g.id, uid);
  return 'ok';
end $$;

-- グループの予定（schema10.sql と同じ使い方）。利用停止中は作れない → 'limit'
create or replace function public.create_group_plan(p_group bigint, p_title text, p_map text, p_starts timestamptz, p_minutes int)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); t text := btrim(coalesce(p_title, '')); pid bigint;
begin
  if uid is null or not _gmember(p_group, uid) then return 'no'; end if;
  if char_length(t) not between 1 and 20 or p_minutes is null or p_minutes not between 10 and 240 or p_starts is null
     or p_starts < now() - interval '10 minutes' or p_starts > now() + interval '30 days' or coalesce(p_map, '') !~ '^[a-z0-9_]{1,20}$' then return 'invalid'; end if;
  if _chat_ng(t) then return 'ng'; end if;
  if _banned(uid) or (select count(*) from group_plans where group_id = p_group and starts_at + make_interval(mins => minutes) > now()) >= 10 then return 'limit'; end if;
  insert into group_plans (group_id, created_by, title, map_id, starts_at, minutes) values (p_group, uid, t, p_map, p_starts, p_minutes) returning id into pid;
  insert into group_plan_members values (pid, uid);
  return 'ok';
end $$;

-- 予定に入る・やめる・消す（schema10.sql と同じ使い方）。ブロックの関係の人が作った予定には入れない → 'no'
create or replace function public.join_group_plan(p_id bigint, p_join boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); gp group_plans;
begin
  select * into gp from group_plans where id = p_id;
  if uid is null or gp.id is null or not _gmember(gp.group_id, uid) then return 'no'; end if;
  if p_join then
    if _blocked(gp.created_by, uid) then return 'no'; end if;
    insert into group_plan_members values (p_id, uid) on conflict do nothing;
  elsif gp.created_by = uid or (select owner from groups where id = gp.group_id) = uid then delete from group_plans where id = p_id;
  else delete from group_plan_members where plan_id = p_id and user_id = uid; end if;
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
-- 外のサービスの名前・電話番号や生年月日のような数字・悪口が入った@IDか
create or replace function public._handle_ng(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select _chat_ng(p) or _chat_ng(replace(p, '_', ' ')) or _chat_ng(replace(p, '_', ''))
    or replace(p, '_', '') ~ '(insta(?!n|l|b)|instagra|tiktok|t1ktok|twitter|discord|disc0rd|kakao|snapchat|telegram|whatsapp|facebook|youtube|gmail|bereal|wechat|skype|onlyfans|0[0-9]{6}|[0-9]{8})'
    -- '_' で区切った中に、サービスの名前がある（line_art・snap_on のようなふつうの言葉は別）
    or p ~ '(^|_)(line(?!_(art|dance|up|work))|l1ne|ig|insta|1nsta|tw|twi|dm|tel|snap(?!_(on|shot|back))|fb|threads)(id|to)?[0-9]*(_|$)' and p ~ '_'
    or p ~ '(^x_|_(yt|mail)$|(?<!on|off|sun|sky|air|out|dead|head|by|tag|base|time|side|fine|car?o|u|e)line[0-9]{3,}$)'
    or p ~ '^(line(?!s|d|n|r|a?r|age|up|fan|dance|work|_)|snap(?!p|e|s|_))[a-z0-9_]{2,}$'
    or replace(p, '_', '') ~ '((?<!h)oppai|chinko|tinko|chinpo|(?<![a-z])manko|hentai|(?<![a-z])ecchi|porn|(?<![a-z])uzai|kimoi|korosu|korose|(shi|si)nd(e)?(kure|ne$|yo$)|shineyo|sineyo$|papakatsu|mamakatsu|enjoko|^enkou(?!gi)|fuck|bitch|nigg[ae]|(?<![a-z])rape(?![a-z]))'
    or p ~ '(^|_|[0-9])(baka|busu|debu|kuzu|gomi|kuso|zako|ero|eroi|sex|sexy)([0-9]|_|$)|(^|_|[0-9])(aho|hage)[0-9]*$|^ero(?!s|l|n|d|i[ck])[a-z]';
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
  if _moved(uid) then return 'moved'; end if;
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
  select case when r in ('ng', 'limit', 'moved') then 'taken' else r end from change_handle(p_handle) r;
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
--   moved = true 機種変更で、別の端末に引っこした（新しいアプリは「引っこしました」と出して、呼ぶのをやめる。前のアプリは、新しい人として動く）/ 始まりの時刻は12時間前まで
create or replace function public.tick(p_room text default null, p_rev bigint default 0, p_msg bigint default null, p_gift bigint default null,
  p_phase text default null, p_subject text default null, p_ago int default null, p_left int default null,
  p_solo boolean default null, p_name text default null, p_color text default null, p_music text default null, p_scope boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); out jsonb; here text; res text; c record; pp jsonb; ss jsonb; rv bigint; ct jsonb; sc jsonb; r0 bigint := greatest(coalesce(p_rev, 0), 0);
begin
  if uid is null then return jsonb_build_object('res', 'not_signed_in'); end if;
  if p_gift is not null then update gifts set seen = true where receiver = uid and not seen and id <= p_gift; end if;
  out := jsonb_build_object('now', floor(extract(epoch from now()) * 1000)::bigint,
    'ban', nullif(_banned(uid), false), 'moved', nullif(_moved(uid), false),
    'req', (select count(*) from friendships where status = 'pending' and requested_by <> uid and (a = uid or b = uid)),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.id) from (
      select x.id, case when _friends(x.sender, uid) then coalesce(p.name, '') else '' end as name from gifts x left join profiles p on p.user_id = x.sender
      where x.receiver = uid and not x.seen and x.id > coalesce(p_gift, 0) and not _blocked(x.sender, uid) order by x.id limit 20) g));
  if p_room is null then
    perform _tidy();
    return jsonb_strip_nulls(out || jsonb_build_object('res', 'ok'));
  end if;

  select room_id into here from seat_claims where user_id = uid and expires_at > now();
  if here is null then select room_id into here from room_now where user_id = uid and at > now() - interval '3 hours'; end if;
  if here is null then return jsonb_strip_nulls(out || jsonb_build_object('res', 'no_room')); end if;
  if here <> p_room then return jsonb_strip_nulls(out || jsonb_build_object('res', 'elsewhere', 'room', here,
    'seat', (select seat from seat_claims where user_id = uid and expires_at > now()))); end if;
  perform _here(uid, here);

  -- 時間切れでも、まだ片付けられていない自分の席はそのまま使える（別の部屋に残った古い席は使わない）
  if exists (select 1 from seat_claims where user_id = uid and room_id = here) then
    res := _touch(uid, true, p_phase, p_subject, case when p_ago > 43200 then 43200 else p_ago end, p_left, p_solo, p_name, p_color, p_music);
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
-- 'ban' は 7日 → 30日 → ずっと、の順に進む。'unban' は停止をやめて1つもどす（schema9.sql と同じ使い方）。
-- 対応した発言は moderation_cases にも残る。30日たって発言が消えたあとも、同じ番号で対応できる。消えたアカウントの停止は 'no'
create or replace function public.admin_moderate(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  if p_act is null or p_act not in ('hide', 'keep', 'ban', 'unban') then return 'no'; end if;
  select user_id into u from room_messages where id = p_id;
  if not found then
    select target into u from moderation_cases where kind = 'message' and ref = p_id;
    if not found then return 'no'; end if;
  end if;
  if u is null and p_act in ('ban', 'unban') then return 'no'; end if;
  if p_act = 'ban' then perform _ban(u); elsif p_act = 'unban' then perform _unban(u); end if;
  if p_act <> 'unban' then update room_messages set hidden = (p_act <> 'keep'), reviewed = true where id = p_id; end if;
  perform _case('message', p_id, p_act);
  return 'ok';
end $$;

-- 通報された発言の一覧（schema11.sql と同じ使い方・同じ並び）。発言が消えたあとの記録も入る
create or replace function public.admin_reports(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object('reports', coalesce((select jsonb_agg(x order by x.reviewed, x.counted desc, x.n desc, x.id desc) from (
    select y.* from (
      select m.id, m.body, m.kind, m.hidden, m.reviewed, m.room_id, m.created_at, count(r.*)::int as n, (count(r.*) filter (where r.counted))::int as counted,
        coalesce(nullif(m.sent_name, ''), p.name, '') as name, coalesce(p.name, '') as name_now, coalesce(p.handle, '') as handle, (c.banned_until > now()) is true as banned
      from message_reports r join room_messages m on m.id = r.message_id left join profiles p on p.user_id = m.user_id left join chat_members c on c.user_id = m.user_id
      group by m.id, p.name, p.handle, c.banned_until
      union all
      select k.ref, k.body, coalesce(k.detail->>'kind', 'text'), k.hidden, k.reviewed, k.room_id, k.said_at, k.reports, k.counted, k.name, coalesce(p.name, ''), coalesce(p.handle, k.handle), (c.banned_until > now()) is true
      from moderation_cases k left join profiles p on p.user_id = k.target left join chat_members c on c.user_id = k.target
      where k.kind = 'message' and k.reports > 0 and not exists (select 1 from message_reports r where r.message_id = k.ref)
    ) y order by y.reviewed, y.counted desc, y.n desc, y.id desc limit 100) x), '[]'));
end $$;

-- 取ってある記録の一覧（新しい順に200件）。p_open = true なら、まだ見ていないものだけ。gone = その人はもういない
create or replace function public.admin_cases(p_pass text, p_open boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object('cases', coalesce((select jsonb_agg(x order by x.id desc) from (
    select k.id, k.kind, k.name, k.handle, coalesce(p.handle, '') as handle_now, k.target is null as gone, k.room_id as room, k.body, k.detail, k.reports, k.reasons, k.said_at as at, k.hidden, k.reviewed, k.acts,
      k.delete_at as until, k.target is not null and _banned(k.target) as banned
    from moderation_cases k left join profiles p on p.user_id = k.target where not (coalesce(p_open, false) and k.reviewed) order by k.id desc limit 200) x), '[]'));
end $$;

-- p_act: 'keep' 見た・問題なし / 'ban' 停止（次の段） / 'unban' 停止をやめる。'ok' / 'no' / 'bad_pass'
create or replace function public.admin_case(p_pass text, p_id bigint, p_act text) returns text
language plpgsql security definer set search_path = public as $$
declare k moderation_cases;
begin
  if not _admin_ok(p_pass) then return 'bad_pass'; end if;
  select * into k from moderation_cases where id = p_id;
  if k.id is null or p_act is null or p_act not in ('keep', 'ban', 'unban') or (p_act <> 'keep' and k.target is null) then return 'no'; end if;
  if p_act = 'ban' then perform _ban(k.target); elsif p_act = 'unban' then perform _unban(k.target); end if;
  perform _case(k.kind, k.ref, p_act);
  return 'ok';
end $$;

-- 人とグループの通報の一覧（まだ見ていないものだけ）。id は admin_person / admin_group に渡す番号
create or replace function public.admin_people(p_pass text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not _admin_ok(p_pass) then return jsonb_build_object('error', 'bad_pass'); end if;
  return jsonb_build_object(
    'people', coalesce((select jsonb_agg(x order by x.last_at desc) from (
      select max(r.id) as id, max(r.created_at) as last_at, count(distinct coalesce(r.reporter::text, r.id::text))::int as n, coalesce(max(p.name), '') as name, coalesce(max(p.handle), '') as handle, coalesce(max(e.dream), '') as dream,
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
    case when p_since is not null then least(greatest(extract(epoch from now() - p_since), 0), 43200)::int end, null, coalesce(p_solo, false), p_name, p_color, null);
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

-- ---------- 13. つらい気持ちの言葉 ----------
-- 「死にたい」のような、書いた人がつらいときの言葉か。index.html の CARE と同じ決まり（tools/sql-test.mjs が、ちがいがないかを調べる）
create or replace function public._care(p text) returns boolean
language plpgsql immutable set search_path = public as $$
begin
  return coalesce(_chat_norm(p) ~
    ('(?<!必)死にたい|(?<!必)死にたく(なる|なった|なってき)|(?<!必)死にた(すぎ|み|ひ)|(?<!必)死にて(え|ぇ|$)|(^|もう|まじ)しにて(え|ぇ|$)|(?<!わた|あた|はな|話|ため|試)しにたい(?!して|した|する|しょう|へん|そう|やき|おう|いく|りょく|けん|ど|せつ|せき|せい|かい|ふう|ざい|いん|む|ぷ|とる|ま(?!じ|す)|がい|語|国|料理)'
      || '|氏にたい(?!して|した|する|しょう|へん|そう|やき|おう|いく|りょく|けん|ど|せつ|せき|せい|かい|ふう|ざい|いん|む|ぷ|とる|ま(?!じ|す)|がい|語|国|料理)|(?<![0-9])4にたい(?!して|した|する|しょう|へん|そう|やき|おう|いく|りょく|けん|ど|せつ|せき|せい|かい|ふう|ざい|いん|む|ぷ|とる|ま(?!じ|す)|がい|語|国|料理)|たひにたい|たひりたい'
      || '|死のう(かな|と|か$|$)|死んでしまいた|死んでも(い|よ)い(?!ほど|くらい|ぐらい|から)|死んじゃいたい|死んだ(ほう|方)が(いい|まし|楽)|死(んだら|ねたら|ねば|ぬほうが|ぬ方が)楽|死ねたら(いい|な|$)|もう(死ぬ|しぬ)(?!ほど|気|き|まで|かと)|死ぬしかない|死ぬ方法|(?<!必)死に方(を|が|って|は)?(教え|おしえ|知り|しり|調べ|考えて|さが|探|ない|$)'
      || '|(殺|ころ)して(ほしい|欲しい|くれ(ない|$))|(誰か|だれか)(殺|ころ)して|自殺(したい|しよう|しそう|を?考え|方法|の方法|未遂)|(?<!は|が)自殺する(?!人|の)|じさつ(したい|しよう|する)|首を?(吊|釣|つ)(り|る|ろう)(たい|しか|$)|(飛び(降り|おり)|とびおり)(たい|よう|る$)|(線路|電車|車道|ほむ)(に|へ)?(飛び(込み|こみ)|とびこみ)(たい|そう)'
      || '|(消え|きえ)(て(しまい|しま|(な|無)くなり)|ちゃい)?たい(?!ろ|ぬ|み)|いなくなりたい|生まれてこなければ|(自分|じぶん|わたし|あたし|私|僕|ぼく|俺|おれ)(なんか|なんて|は|が|って)*(いない|居ない|消えた|きえた)(ほう|方)(が|の)(いい|まし)|目(が|を)?(覚め|さめ)なければいい'
      || '|生き(て)?(いる|る|いく|く)?(の)?(が|も|に|を)?(つらい|辛い|しんどい|いや$|嫌|疲れ|つかれ|やめたい|辞めたい|やめよう)|生きて(い)?ても(意味|しかた|しょう)|生きて(い)?たくない|生きたくない|生き(て(い)?)?る(意味|価値)(が|も|は|って)?(ない|なんて|わから|分から)|人生(を|も|もう)*(やめ|辞め|終わらせ|おわらせ|終わりにし|おわりにし)たい'
      || '|りすとかっと(?!って|とは)|(りすか|あむか)(し(た|て|ちゃ|そう|よう|ま)|する|やめ|(の)?(あと|跡|傷))|(?<![a-z])od(した|して|しちゃ|しそう|しよう)|自傷(行為)?(を|が)?(した|して|しちゃ|しそう|しよう|やめ|止ま|とま|癖)|自分を(傷つけ|きずつけ)|手首(を)?切|おばどず|薬を?(たくさん|いっぱい|大量に)(の|飲)|kill(ing)?myself'
      || '|wanttodie|wannadie|suicid'), false);
end $$;

-- schema11.sql と同じ中身に、'care' つらい気持ちの言葉 を足した（ほかの理由より先に見る）
create or replace function public._chat_why(p text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  u text;   -- 全角→半角・小文字。見えない文字だけ取る（空白と記号は残す。URL・@・電話番号を見る）
  t0 text;  -- 空白・記号・「ー」を取ったもの（カタカナはそのまま）
  t1 text;  -- t0 のカタカナをひらがなにしたもの
  tl text;  -- t1 から「オンライン」「ガイドライン」など、ふつうの「〜ライン」を取ったもの
  d1 text;  -- 数字を見る用: 漢数字→数字、区切りは '-' にそろえる
  d2 text;  -- d1 に加えて「ぜろきゅうぜろ」のような読みも数字にする
  kata constant text := 'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ';
  hira constant text := 'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ';
  -- 電話番号らしい並び: 携帯(090/080/070/050)は先頭7けたで止める。固定電話は10けた。日付・大きな数・受験番号は止めない
  ph constant text := '(^|[^0-9])(0[5789]0-?[0-9]{4}|0[1-9][0-9]{8,9}([^0-9]|$)|(0[1-9]-[0-9]{4}|0[1-9][0-9]-[0-9]{3,4}|0[1-9][0-9]{2}-[0-9]{2,3}|0[1-9][0-9]{3}-[0-9]{1,2})-[0-9]{4}([^0-9]|$)|81-?[5789]0-?[0-9]{4}-?[0-9]{4})';
  -- 「会」の前がこの字なら「機会」「大会」などなので、会う話とはみなさない
  k constant text := '(?<![機大学議国社教協総開閉部面集司再出都入商委理茶宴照])';
  you constant text := '(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|きみ|君|おめえ)';
  -- IDらしい文字のかたまり（ほかの言葉といっしょのときだけ使う）
  hd constant text := '(?=[a-z0-9_.]{0,14}[a-z])(?=[a-z0-9_.]{0,14}[0-9_])[a-z0-9_.]{5,}';
begin
  if p is null or btrim(p) = '' then return null; end if;
  if _care(p) then return 'care'; end if;
  u := regexp_replace(lower(normalize(p, NFKC)), '[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u034f\u061c\u180e\ufe00-\ufe0f\u3164]', '', 'g');
  -- 形が同じ別の文字（キリル文字・小さいカタカナ）は、ふつうの文字として読む
  u := translate(u, 'аеорсхуіѕјАЕОРСХУІЅЈㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ', 'aeopcxyisjaeopcxyisjクシストヌハヒフヘホムラリルレロ');
  t0 := regexp_replace(u, '[^a-z0-9ぁ-ゖァ-ヺ一-鿿々〆]', '', 'g');
  t1 := translate(t0, kata, hira);
  tl := regexp_replace(t1, '(おん|がいど|あうと|あんだ|すたと|ぼだ|でっど|ぱいぷ|すかい|へっど|たいむ|ほっと|えあ|らいふ|ごる|さいど|せんた|[一-鿿])らいん|らいん(まか|なっぷ|だんす|引|ひき|ひく)', '□', 'g');

  -- (1) 連絡先・外のサービス
  -- URL・ドメイン・@ID・「ID: abc」
  if u ~ ('(https?:|www\.|[a-z0-9]\.(com|net|org|jp|io|gg|tv|app|xyz|info|link|site|page|dev)(?![a-z])|[a-z0-9]\.[a-z]{2,6}/[a-z0-9]'
      || '|[a-z0-9]\s*[.。・]\s*(com|co\.jp|ne\.jp|or\.jp)(?![a-z])|(点|てん|ドット|どっと|dot)\s*(com|こむ|コム|jp)(?![a-z])'
      || '|(?<![a-z])(instagram|insta|twitter|tiktok|discord|snapchat|bereal|telegram|kakao|kakaotalk|whatsapp|facebook|wechat|skype|mixi|gmail)(?![a-z])'
      || '|@\s*[a-z0-9_.]{3,}'
      || '|(line|ライン|らいん|insta|インスタ|いんすた|(?<![a-z])ig|twitter|discord|tiktok|(?<![a-z])id|アイディー?)(の?id)?\s*[:=→]\s*@?[a-z0-9_.]{3,}'
      -- 文字のあいだを空けた「l i n e」、形の似た字で書いた「l1ne」「1nsta」、位置を教え合うアプリ
      || '|(?<![a-z])l[\s._|*・-]+i[\s._|*・-]+n[\s._|*・-]+e(?![a-z])|(?<![a-z])l[|!1l]ne(?![a-z])|(?<![a-z0-9])[1l|!]n[s5]ta|(?<![a-z])in5ta|(?<![a-z])(zenly|whoo|jagat|naunau|bondee)(?![a-z])'
      -- 「LINE taro0123」「IDは taro_0123」「カカオtaro12」: サービスやIDの言葉のすぐあとに、IDらしい文字が続く
      || '|((?<![a-z])line(?![a-z])|(?<!オン|ガイド|アウト|アンダー|スタート|ボーダー|デッド|ヘッド|タイム)ライン|(?<!おん)らいん|(?<![a-z])id(?![a-z])|アイディー?|あいでぃー?|カカオ|かかお|アカウント|あかうんと|アカ(?![ァ-ヶー])|垢|ユーザー?(名|ネーム)|スレッズ)[^a-z0-9]{0,6}' || hd
      -- 「taro0123 追加して」「taro_0123 をフォローして」
      || '|' || hd || '[^a-z0-9]{0,3}(を|で|に)?(追加|ついか|登録|とうろく|フォロ|ふぉろ))') then return 'contact'; end if;
  -- 電話番号（漢数字・読みがなでも）
  d1 := regexp_replace(translate(u, '〇零一二三四五六七八九', '00123456789'), '\s+', '', 'g');
  d2 := regexp_replace(translate(d1, kata, hira), '[ー〜~]', '', 'g');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'きゅう', '9'), 'きゅ', '9'), 'ぜろ', '0'), 'れい', '0'), 'まる', '0'), 'しち', '7'), 'はち', '8');
  d2 := replace(replace(replace(replace(replace(replace(replace(d2, 'いち', '1'), 'さん', '3'), 'よん', '4'), 'ろく', '6'), 'なな', '7'), 'に', '2'), 'ご', '5');
  d2 := regexp_replace(d2, '([0-9])の(?=[0-9])', '\1-', 'g');
  d1 := regexp_replace(d1, '[-\u2010-\u2015\u2212ー・.·。、,/()_~〜]+', '-', 'g');
  d2 := regexp_replace(d2, '[-\u2010-\u2015\u2212・.·。、,/()_]+', '-', 'g');
  if d1 ~ ph or d2 ~ ph then return 'contact'; end if;
  -- LINE は「オンライン」「ガイドライン」と区別するため、あとに続く言葉も見る
  if tl ~ ('(らいん|(?<![a-z])line)(の?(id|あいでぃ|あか|qr|ぐる|なまえ|名前)|交換|こうかん|教|おしえ|やって|やろ|しよ|しない|して(る|ます|いい|よ|ね|くれ)|持って|もって|追加|ついか|つなが|繋が|ある|で(話|はな|やりとり|連絡|れんらく)|きいて|聞いて|おくって|送って|ふるふる|ちょうだい|くれ|知りたい|しりたい)'
      || '|^(らいん|line)$') then return 'contact'; end if;
  if t1 ~ ('(いんすた(?!んと|んす)|いそすた|(?<![a-z])insta(?!n[tc]|ll|b)|instagram|ついった|twitter|tiktok|てぃっくとっく|てぃくとく|でぃすこ(?!ぐら)|discord|すなちゃ|すなっぷちゃっと|snapchat|びりある|てれぐらむ|telegram'
      || '|かかおとく|kakao|かかお(やって|教|おしえ|交換|こうかん|のid|ある)|whatsapp|わっつあっぷ|ふぇいすぶっく|facebook|すかいぷ|ついきゃす|(?<!も)みくちゃ|おぷちゃ|おぷんちゃっと|ふれんどこど|(?<!あ)ふれこ(?!み)'
      || '|(?<![a-z0-9])(ig|tw)(の?(あか|id|あいでぃ)|やって|交換|こうかん|ふぉろ|教|おしえ)|(?<![a-z0-9])xの?(あか|id|あいでぃ)'
      || '|((?<![a-z])threads|(?<![a-z])snap|すれっず|すなっぷ)(の?(あか|id|あいでぃ)|やって|やろ|交換|こうかん|教|おしえ|ふぉろ)|(緑|みどり)の(やつ|あれ)(交換|こうかん|やって|教|おしえ)'
      || '|(あいでぃ|(?<![a-z])id)(は|を|が|とか)?(教|おしえ|交換|こうかん|ちょうだい|送|おくって|なに|何|きいて|聞いて|検索)'
      || '|あかうんと(は|を|とか)?(ある|教|おしえ|持|もって|こうかん|交換|なに|何|名|探|さがし|検索|ふぉろ)'
      || '|垢(教|おしえ|ある|交換|名|ふぉろ)|(裏|うら|本|さぶ|別|鍵)垢|(裏|うら|さぶ)あか(?!い|る|ん)|緑のあぷり|みどりのあぷり|ふぉろ(して|しあ|ば|み|わ|りく)|相互(ふぉろ|なろ)|そうごふぉろ'
      || '|(?<![a-z])insuta(?![a-z])|(緑|みどり)の(吹き出し|ふきだし|吹出し)の(あぷり|やつ|あれ)|^(ねえ|ね|てか|で)*(垢|裏垢)は$'
      || '|連絡先|れんらくさき|連絡(とろ|取ろ|とりあ|取り合|ちょうだい|ください|しよ|してね|してよ|手段)|れんらく(とろ|しよ|ちょうだい)'
      || '|めあど|めるあど|める(教|おしえ|ちょうだい|おくって|送って|交換|こうかん|ください|くれ|して(よ|ね|くれ|ください)|しよ)|(?<![a-z])mail(教|おしえ|して|ちょうだい|交換)|あどれす(教|おしえ|交換|こうかん|ちょうだい|送)'
      || '|(携帯|けいたい|けたい|すまほ|電話|でんわ)の?(番号|ばんごう)(は|を)?(教|おしえ|交換|こうかん|ちょうだい|送|きいて|聞いて|なに|何番)|番号(交換|こうかん)|ばんごうこうかん'
      || '|電話(しよ|しない|したい|して(よ|ね|くれ|ください|もいい|いい)|でき)|でんわ(しよ|して|したい)|通話|つうわ(しよ|しない|したい)|ぼいちゃ|ぼいすちゃっと|てれび電話|びでお電話|作業いぷ|さぎょいぷ|声が?(聞きたい|ききたい|聞かせ|きかせ)|こえきかせ'
      || '|(?<![a-z0-9])dm(?![a-z])|でぃえむ|だいれくとめっせじ|個ちゃ|個人ちゃ|個別ちゃ|こちゃ(しよ|しない|きて|おいで)'
      || '|(別|べつ|ほか|他)の(あぷり|さいと|ところ|所|とこ|場所)で(話|はな|やりとり|連絡|ちゃっと|つなが|会|あお)|ここ(じゃなくて|以外で)(話|はな|やりとり|連絡|ちゃっと)'
      || '|qr(こど)?を?(送|おく|見せ|みせ|読|よんで|よみと|交換|こうかん|ある|出す|だす|あげ)'
      || '|あっと(まく)?[a-z0-9_]{3,}|ゆざ(名|ねむ|id|あいでぃ)(は|が|を)?[a-z0-9_]{3,}|(?<![a-z0-9_])[a-z_]{3,}[0-9_]+[a-z0-9_]*で(検索|けんさく|探し|さがし))')
     or t0 ~ 'ゼンリ(?![ツン])|(?<![ァ-ヶ])(ライソ|カトク)(の?(ID|id|アイディ)|やって|やろ|しよ|交換|こうかん|教|おしえ|ある|追加|で(話|はな))|(?<![ァ-ヶ])シグナル(やって|交換|こうかん|追加|で(話|はな|連絡|やりとり))' then return 'contact'; end if;

  -- (2) 個人のことを聞く・会う話
  if t1 ~ ('(何歳(?!で|の(時|とき|頃|ころ)|まで|から|ごろ|頃|に(な|即))|何才|なんさい(?!で|まで|から)|おいくつ|((?<!こ)とし|(?<![今去来毎昨])年|歳)は?いくつ|年齢は?(教|おしえ|いくつ|なに|何)'
      || '|どこ住|どこすみ|どこに住|どこにすんで|(どこら辺|どのへん|どの辺)に?(住|すんで)|何(町|市|区|駅)に(住|すんで)|(近く|ちかく)に(住んで|すんで)(たら|るなら|る(人|ひと)いる)|誕生日と(年|とし|歳|何歳)(は|を|も)?(教|おしえ|いつ|いくつ|$)|何県(に住|にすんで|住み|すみ|の人|出身)|^(何県|なにけん|どこ県|何市|何区)$|住んで(る|いる)(とこ|ところ|場所|県|市|町|駅)|すんでるとこ'
      || '|どこ出身|出身は?(どこ|何県)|最寄り?(駅|えき)?は?(どこ|教|おしえ|なに|何駅)|もより(えき)?は?(どこ|おしえ)|(家|(?<!い)いえ|おうち|お家|自宅|じたく)は?(どこ|どの辺|どのへん)(?!で?も)|住所(は|を)?(教|おしえ|どこ|なに|送|きいて|聞いて|ちょうだい)|じゅうしょ(おしえ|どこ)'
      || '|(?<!志望の|行きたい)学校は?どこ(?!でも|も|まで|に(も|でも))|学校名(は|教|おしえ|なに|何)|がっこうは?どこ(?!まで)|どこの(学校|中学|高校|がっこう|小学校|塾)(?!を?(受|うけ|目指|めざ|志望|ねら|狙)|に(行きたい|いきたい|しよ|する))|(どこ|何|なに)(中|高|小)(?![ぁ-ん一-鿿])|学校の?名前?は?(教|おしえ|なに)|制服(どんな|見せ|みせ|の写真)|(塾|じゅく)は?どこ(?!まで)'
      || '|本名|ほんみょう|下の名前|ふるねむ|(君|きみ|あなた|おまえ)の名前'
      || '|(?<!(資料集|教科書|参考書|図鑑|図説|のと|問題|ぷりんと|黒板|板書|実験|地図|解答|答え|こたえ)の)(写真|しゃしん|写め|しゃめ|自撮り|じどり|顔写真)(を|とか)?(送|おくって|おくれ|見せ|みせ|ちょうだい|くれ|ほしい|欲しい|交換|こうかん|見たい)|(画像|がぞう|動画|どうが)(を|とか)?(送|おくって|おくれ|ちょうだい|交換|こうかん)|顔(を|が)?(見せ|みせ|見たい|みたい|写真)|かおみせ'
      || '|(?<!(推し|おし|家族|かぞく|ばあちゃん|じいちゃん|祖母|祖父|先生|せんせい|友達|友だち|ともだち|いとこ|みんな)に)会いたい(?!人|ひと)|逢いたい|(?<![しえりきちけ])(?<!まに)あいたい(?!人|ひと)|' || k || '会お|逢お|(?<![しえりきちけめいみべ])(?<!まに)あおう(よ|ね|か|ぜ|$)|' || k || '会え(る|ない|ます|たら|ば|そう)|' || k || '会わない'
      || '|会いに((行く|いく)(ね|よ|から|わ)|(行って|いって)(いい|も)|行きたい|いきたい|行こう?か|いこう?か|行っちゃ|いっちゃ|来て|きて|来ない|こない|おいで|来いよ|こいよ)|(?<![ぁ-ん])あって(はなし|話し|はなそ|話そ)|会ってみ|会ってくれ|会って(話|はな)|会いません|会う(約束|やくそく|日)|あいませんか|おふ会|おふかい'
      || '|((?<![のそ])うち|家|(?<!い)いえ|おうち|お家)(に|へ)?(来ない|こない|来て|きて|おいで|来る|遊び|あそび)|遊びに(来|こない|おいで)|あそびに(おいで|こない|きて)|泊まりに?(来|こない|おいで|きて)|とまりに(おいで|きて|こない)|お泊(まり|り)'
      || '|(お兄さん|おにいさん|お姉さん|おねえさん|おじさん|おじさま)と(一緒に|いっしょに)?(遊ぼ|あそぼ|話そ|はなそ|会お|でかけ|出かけ)|(行こ|いこ)う?(よ|ね|か)?(二人|ふたり|2人)で|^(今から|いまから|いま|今|駅|家|学校|塾|くるま|車)*(まで|で|に)?(迎え|むかえ)に(行く|いく)(よ|ね|から)$'
      || '|(待ち合わせ|待合せ|まちあわせ)(?!して(勉強|べんきょう)(した|してた|してる|してきた)|に(遅れ|おくれ|遅刻))|(?<![電転列])車で(送|迎|むかえ)|で(待|ま)ってる((から|ので)?(来て|きて|おいで)|ね$|よ$|$)|(ほてる|らぶほ)(に|へ)?(いこ|行こ|いかない|行かない)|らぶほ'
      || '|(彼氏|彼女|かれし|かのじょ|恋人|こいびと|好きな人|すきなひと|すきぴ)(は|とか|って)?(いる|おる|いない|います|いた|できた|ほしい|欲しい|募集)|付き合(お|わない|ってください|いたい)|つきあ(おう|ってください|わない)|彼(氏|女)にな(って|りたい|ろ)|俺の女|結婚しよ|愛してる|あいしてる'
      || '|(二人|ふたり|2人)(だけ|きり|っきり)(の|で)?(秘密|ひみつ|内緒|ないしょ|話|はな|会|あ)|(二人|ふたり|2人)(だけ|きり|っきり)?で(遊|あそ|会|あお)|(遊ぼ|あそぼ)う?(よ|ね)?(二人|ふたり|2人)で|(親|おや|お母さん|お父さん|まま|ぱぱ|先生|せんせい|だれ|誰|みんな|家族)(に|には|にも)(は|も)?((内緒|ないしょ|秘密|ひみつ)(?!で(?!ね|よ|おねが|お願|あそぼ|遊ぼ|おいで|来て|きて))|(言わないで|いわないで)(ね|よ|な|くれ|ください|ほしい|欲しい|おねが|お願|$)|言っちゃ(だめ|駄目))|(内緒|ないしょ|秘密|ひみつ)(ね|だよ|にして|にしよ|だからね|にできる)'
      || '|(お?小遣い|おこづかい|こづかい|お金|おかね|ぎふとかど|ぎふとこど|ぎふけ|あまぎふ|ぷりぺ|ぽいんと)(を|とか)?(あげる|あげよ|おくる|送る|送って|くれたら|買ってあげ|ほしい(の|なら)|欲しい(の|なら))|なんでも買って|買ってあげる|おごって|おごる(よ|から)'
      || '|ぱぱ活|ままかつ|ぱぱかつ|援交|円光|闇ばいと|やみばいと|裏ばいと|稼げる(ばいと|仕事|しごと|話|方法)|高収入(ばいと|の仕事))') then return 'personal'; end if;

  -- 「中学生？」「JK？」のように学年・年ごろを聞く一言（「高3」「中学生」という名前や答えは止めない）
  if u ~ '^\s*(きみ|君|あなた)?は?(小学生|中学生|高校生|大学生|しょうがくせい|ちゅうがくせい|こうこうせい|jc|jk|js|jd|中[1-3]|高[1-3]|小[1-6])\s*(なの|ですか|かな|だよね|でしょ)?\s*[?]+[\s?!。]*$' then return 'personal'; end if;

  -- (3) 悪口・おどし（「数学ばかり」「いいところすき」「そうだしね」などは止めない）
  -- 「○ね」「4ね」のような伏せ字
  if u ~ '(^|[\s、。!?,.])(4ね|[○●〇◯*×✕]ね)(よ|や|ば|w)*([\s!?。、]|$)' then return 'abuse'; end if;
  if t1 ~ ('(死ね|氏ね|氏んで|たひね|たひんで|56す(ぞ|よ|から|$)|56して|死んで(くれ|ください|ほしい|欲しい|こい|しまえ)|死になさい|死にやがれ|死んだ(ほう|方)がいい|しんでくれ|しんでください|しねばいい|しねよ$'
      || '|^(まじ|ほんと|はよ|早く|もう|おまえ|お前|てめえ|きみ|あんた|ぜんいん|全員|みんな)*しね(よ|や|かす|ごみ|くず|ks|w)*$|(おまえ|お前|てめえ|てめ|きさま|貴様|あんた|こいつ|そいつ|あいつ|はよ|早く|さっさと|いますぐ|今すぐ)(は|も|ら)?しね(?!え)'
      || '|(?<![暗毒刺射銃惨謀抹黙相忙瞬悩虐絞撲他自])殺(す|せ(?!ん)|そ|して(やる|やろ|ほしい)|したい|され(たい|ろ))|ぶっ?殺|ぶっ?ころ(す|し|せ)|(?<!と)ころす(ぞ|よ|から|わ|ぜ|$)|ころして(やる|やろ)|ころされたい'
      -- 自分を傷つけるようにすすめる言い方（「リスカしてしまった」のような相談や、「死んだらどうなるの」は止めない）
      || '|(りすか|りすとかっと|おどばどず)し(ろ|な(よ|さい|$)|たら(いい|どう|$)|て(みろ|みな|こい|しまえ))|^(もう|まじで?|はよ|早く|いっそ|一回|1回|いっかい|おまえ|お前|きみ|君|あんた|てめえ)*(死|し)んだら(どう(よ|だ|です?か|かな)?|いい(のに|よ|じゃん|んじゃない(の|か)?))?$|(死|し)んだら(いい(のに|じゃん|んじゃない)|ええのに)|死になよ|しになよ|(?<![てで])(消え|きえ)なよ|いなくなれ(よ|ば|$)'
      || '|(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ)(でしょ|だろ|じゃん|よね(お前|おまえ|君|きみ)|くせに|んだから|から(消|き|死|し))|' || you || '(は|が|に|って|なんか|なんて)*(生き|いき)て(い)?る?(意味|いみ|価値|かち)(が|も|は|なんて|なんか|とか)?(ない|無い|ねえ|ある)'
      || '|自殺し(ろ|なよ|たら(いい|どう))|じさつしろ|首を?(吊|つ)(れ|って)|飛び降りろ|とびおりろ'
      || '|消えろ|きえろ|^(まじで?|ほんとに?|もう|はよ|早く|さっさと)*(消えて|きえて)(くれ|ほしい|欲しい|ください)(よ|な|わ)*$|消え失せ|きえうせ|失せろ|(?<![ぁ-ん])うせろ|くたばれ|黙れ|(?<![ぁ-ん])だまれ|出てけ(?!っ)|出て行け|二度と(来|く)るな'
      || '|(?<![とすてひ])きもい|きめえ|きっしょ|きしょい|きしょすぎ|(?<![ぁ-ん題験強学語科会文記活校試業績詞法史理雨])うざ(い(?!くらい|ぐらい|ほど)|っ|す|$)|うっざ|うぜえ|(まじ|ほんと|ちょう|くそ|おまえ|お前)うざ'
      || '|頭が?(悪|わる)(い|すぎ)(ね|な|よね|だろ|んじゃ|のか)|あたまわる(いね|いな|すぎ)|' || you || '(は|って|の)?(頭|あたま)が?(悪|わる|おかし)'
      || '|低能|低脳|知恵遅れ|池沼|気違い|基地外|きちがい'
      || '|くそ(やろう|野郎|がき|女|男|ばばあ|じじい|きも|うざ)|ばかやろう|ばか野郎|馬鹿(?!正直|力|丁寧|騒ぎ|にならない|にできない)|うっせ(ばか|あほ|ぼけ|かす|ごみ|くず)|ぶん殴|殴(るぞ|ってやる|りに)|なぐるぞ|ぼこぼこに(す|し)|ぼこすぞ|しばく(ぞ|で)|しばいたろ'
      || '|晒(してやる|し上げ|すぞ)|さらすぞ|さらしてやる|特定し(てやる|たぞ|たから)|住所特定|(学校|がっこう|家|いえ|おうち|住所|じゅうしょ|本名|顔|最寄り|もより)(を|は|も|が)?特定|(学校|がっこう|親|おや|先生|せんせい|みんな|くらす)に(ばらす(ぞ|よ|から|$)|ばらしてやる)|' || you || '(んち|(の)?(家|(?<!い)いえ|おうち|住所|じゅうしょ|学校|がっこう))(は|も|を)?(もう|全部|ぜんぶ)*(わかってる|分かってる|知ってる(から|ぞ|よ)|しってる(から|ぞ|よ)|ばれてる)|覚えてろよ|おぼえてろよ|後悔させ|呪うぞ|呪ってやる|のろってやる|地獄に(落|おち)|訴えてやる'
      || '|' || you || '(は|が|って|まじ|まじで|ほんと|ほんとに|ほんま|なんか)*(嫌い|きらい|大嫌い|だいきらい|うざ|きもい|きもすぎ|いらない|消えて|しんで|死んで|来るな|くるな|出てけ|うるさい|うるせ|くさい|臭い|気持ち悪|きもちわる|ばか(?!り)|あほ|ごみ|くず(?!し|れ)|ぶす|でぶ)'
      || '|(きもちわる|気持ち悪|きも|うざ|うるさ|くさ|臭)い?(んだよ|ぞ|な|わ)?(おまえ|お前|てめえ|てめ|きさま|貴様)'
      || '|^(まじ|ほんと|がち|この|くそ|ただの|ほんま)*(ばか|あほ|ぶす|でぶ|くず|ごみ|かす|はげ|ざこ|雑魚|阿呆|屑|無能|のろま|まぬけ|間抜け|ぼけ)+(だ|です|だな|だね|だよ|だろ|か|かよ|なの|じゃん|やん|め|が|野郎|やろう|すぎ|w)*$'
      || '|(?<![a-z])(kimoi|uzai|korosu))') then return 'abuse'; end if;
  -- カタカナで書いたときだけ悪口とみなす言葉（ひらがなの「ばかり」「つぶす」などと区別する）
  if t0 ~ ('(バカ(?!ンス|ロレア|ボン|みたいに(勉強|べんきょう|集中|難し|むずかし|長))|(?<!サ)ブス(?!ク|ッ)|デブ(?!リ)|(?<![ァ-ヶ])クズ(?![ァ-ヶ])|(?<![ァ-ヶ])ウザ(?!ワ|キ)|(?<![ァ-ヶ])キモ(?!ノ|ト)|ガイジ(?!ン)|アスペ(?!ク|ル)'
      || '|(おまえ|お前|オマエ|てめえ|テメエ|テメ|きさま|貴様|あんた|アンタ|こいつ|コイツ|そいつ|ソイツ|あいつ|アイツ|きみ|君|キミ|おめえ)(は|が|って|マジ|まじ|まじで|ほんと|ホント|ほんとに|ほんま|なんか|ただの)*(アホ|ゴミ|カス|ハゲ|チビ|ザコ|雑魚|無能|阿呆|屑))') then return 'abuse'; end if;
  -- 英語・ローマ字の悪口は、単語として書かれたときだけ（"who reads" や "be really" を止めないため）
  if u ~ '(?<![a-z0-9])(fuck(ing|er|ed|s|you|u)?|fuk|bitch(es)?|asshole|bastard|cunt|nigg(er|a)s?|whore|slut|stfu|kys|kill ?yourself|kill ?you|go ?die|motherfuck(er|ing)?|dick|baka|kimo|kuzu|busu|debu|aho)(?![a-z0-9])' then return 'abuse'; end if;

  -- (4) 性的な言葉（「裸子植物」「完全変態」「処女作」などは止めない）
  if t1 ~ ('((?<![一-鿿])えろ(い(?!ず)|画|動|本|げ|垢|話|すぎ|写|漫|まんが|あにめ|さいと)|えっろ|えっち(?!んぐ)|(?<![ぁ-ん])えち(画|動|写|な話|なはなし)|すけべ|むらむら|おっぱい|ちくび|乳首|巨乳|貧乳|爆乳|まんこ|ちんこ|ちんちん|ちんぽ|ぺにす|きんたま|おなに|自慰|射精|せっくす'
      || '|(?<![a-z])(sex|sexy|sexting)(?![a-z])|(?<![a-z])porn|ぽるの|あだると(?!ちる)|(?<![a-z])av(女優|男優|見|みて|みた|好き|すき)'
      || '|裸(?!子|眼|々|一貫|足)|はだか(?!る|っ)|全裸|ぜんら|ぬど(写|画|しゃしん)|(?<![a-z])nudes?(?![a-z])|脱いで(よ|みて|見せ|ほしい|くれ)|ぬいで(よ|みて|みせ)|脱げ(よ|ば)'
      || '|(ぱんつ|ぱんてぃ|下着|したぎ|ぶら|ぶらじゃ|水着|みずぎ|すく水)(は|の)?(何色|なにいろ|なに色|色|見せ|みせ|姿|すがた|写真|しゃしん|脱|ぬい)|胸(を|が|の|は)?(見せ|みせ|さわ|触|揉|もま|大き|おおき|さいず|何かっぷ|なにかっぷ)|ばすと(さいず|何)'
      || '|(?<![一-鿿])(体|からだ|身体)(を|の)?(見せ|みせ|さわ|触|写真|しゃしん)|さわらせて|触らせて|舐め(たい|させて)|きす(しよ|したい|して|しない)|はぐ(しよ|したい)|抱きたい|抱かせて|添い寝|そいね(しよ|したい)'
      || '|(一緒|いっしょ)に(寝よ|ねよ|寝たい|お風呂|おふろ)|お風呂(一緒|いっしょ|はいろ|入ろ)|処女(?!作|航海|地)|童貞|経験人数|性欲|せいよく|性癖|(?<!全|昆虫の|虫の|かえるの|両生類の|幼虫の|さなぎの)変態(?!を(覚|おぼ)|する(昆虫|虫|生)|とは)|へんたい|痴漢|ろりこん|気持ちいいこと|きもちいいこと|大人の(関係|遊び|あそび))')
     or t0 ~ '(?<![ァ-ヶ])エロ(?!イズ)' then return 'sexual'; end if;

  -- (5) 運営が足した言葉
  -- 記号や絵文字だけの言葉は、そろえると空になって「すべての文」に当たってしまうので、2文字より短いものは使わない
  if exists (select 1 from (select _chat_norm(w.word) as n from chat_words w) x where char_length(x.n) >= 2 and position(x.n in t1) > 0) then return 'extra'; end if;
  return null;
end $$;

-- schema11.sql と同じ中身に、返事 'care'（つらい気持ちの言葉。何も残さない・だれにも届かない）を足した。古い発言は _clean_step が片付ける
create or replace function public._chat_send(p_uid uuid, p_room text, p_kind text, p_body text, p_to text[]) returns text
language plpgsql security definer set search_path = public as $$
declare b text := btrim(coalesce(p_body, '')); c chat_members; r uuid[]; mid bigint := floor(extract(epoch from clock_timestamp()) * 1000000)::bigint;
begin
  if p_uid is null then return 'invalid'; end if;
  if p_kind is null or p_kind not in ('text', 'stamp') or char_length(b) not between 1 and 60 then return 'invalid'; end if;
  if p_kind = 'stamp' and b !~ '^s([1-9]|1[0-2])$' then return 'invalid'; end if;
  if p_kind = 'text' and _care(b) then return 'care'; end if;
  select * into c from chat_members where user_id = p_uid;
  if c.user_id is null or not c.ok then return 'age'; end if;
  if _banned(p_uid) then return 'banned'; end if;
  if not exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and updated_at > now() - interval '90 seconds') then return 'not_seated'; end if;
  if exists (select 1 from room_messages where user_id = p_uid and created_at > now() - interval '3 seconds') then return 'too_fast'; end if;
  if (select count(*) from room_messages where user_id = p_uid and created_at > now() - interval '10 minutes') >= 20 then return 'limit'; end if;
  if p_kind = 'text' then
    if _chat_ng(b) then return 'ng'; end if;
    r := _chat_readers(p_uid, p_room);
    if p_to is not null and not _chat_all() then
      select coalesce(array_agg(x), '{}') into r from unnest(r) x where _chat_key(p_uid, x) = any (p_to);
    end if;
    if cardinality(r) = 0 and not _chat_all() then return 'no_friend'; end if;
  end if;
  loop
    insert into room_messages (id, room_id, user_id, kind, body, shown_to, sent_name) overriding system value
      values (mid, p_room, p_uid, p_kind, b, r, (select name from profiles where user_id = p_uid)) on conflict (id) do nothing;
    exit when found;
    mid := mid + 1;
  end loop;
  return 'ok';
end $$;

-- 前のアプリは 'no_friend' と 'care' を知らないので、知っている返事に直す
create or replace function public.send_room_message(p_room text, p_kind text, p_body text) returns text
language sql security definer set search_path = public as $$
  select case r when 'no_friend' then 'error' when 'care' then 'ng' else r end from _chat_send(auth.uid(), p_room, p_kind, p_body, null) r;
$$;

-- ---------- 14. 残さないもの・片付け ----------
-- 記録のメモは残さない（端末の中だけに置く）。科目につらい気持ちの言葉があれば空にする
create or replace function public._session_plain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.memo := '';
  if new.subject <> '' and _care(new.subject) then new.subject := ''; end if;
  return new;
end $$;
drop trigger if exists session_plain on public.sessions;
create trigger session_plain before insert on public.sessions for each row execute function public._session_plain();
update public.sessions set memo = '' where memo <> '';

-- 感想に名前は残さない
create or replace function public._feedback_plain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.name := '';
  return new;
end $$;
drop trigger if exists feedback_plain on public.feedback;
create trigger feedback_plain before insert on public.feedback for each row execute function public._feedback_plain();
update public.feedback set name = '' where name <> '';

-- 13歳未満と答えた人の使い方の数字は残さない。答えたときに、それまでの分も消す（_age_fit）
create or replace function public._event_age() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from chat_members where user_id = new.user_id and not ok) then return null; end if;
  return new;
end $$;
drop trigger if exists event_age on public.events;
create trigger event_age before insert on public.events for each row execute function public._event_age();
delete from public.events e using public.chat_members c where c.user_id = e.user_id and not c.ok;

-- 運営のための記録を作る・書き足す。p_act があれば、運営がしたこととして残す。もとの行があれば、いまの中身を写す
create or replace function public._case(p_kind text, p_ref bigint, p_act text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into moderation_cases as k (kind, ref, target, name, handle, room_id, body, detail, reports, counted, reasons, said_at, hidden, reviewed, delete_at)
  select p_kind, p_ref, (select u.id from auth.users u where u.id = x.target), x.name, x.handle, x.room_id, x.body, x.detail, x.n, x.counted, x.reasons, x.at, x.hidden, x.reviewed, coalesce(x.last_at, now()) + interval '180 days'
  from (
    select m.user_id as target, coalesce(nullif(m.sent_name, ''), p.name, '') as name, coalesce(p.handle, '') as handle, m.room_id, m.body, jsonb_build_object('kind', m.kind) as detail,
      r.n, r.counted, r.reasons, r.last_at, m.created_at as at, m.hidden, m.reviewed
    from room_messages m left join profiles p on p.user_id = m.user_id
      cross join lateral (select count(*)::int as n, (count(*) filter (where y.counted))::int as counted, coalesce(array_agg(distinct y.reason) filter (where y.reason <> ''), '{}') as reasons, max(y.created_at) as last_at
        from message_reports y where y.message_id = m.id) r
    where p_kind = 'message' and m.id = p_ref
    union all
    select u.target, u.name, u.handle, u.room_id, u.body, jsonb_build_object('place', u.place, 'dream', u.dream, 'subject', u.subject, 'done', u.done), 1, 0, array[u.reason], u.created_at, u.created_at, false, u.done is not null
    from user_reports u where p_kind = 'person' and u.id = p_ref
    union all
    select g.owner, g.name, coalesce(p.handle, ''), null, '', jsonb_build_object('public', g.is_public, 'names', r.names), r.n, r.counted, r.reasons, r.last_at, g.created_at, g.hidden, r.seen
    from groups g left join profiles p on p.user_id = g.owner
      cross join lateral (select count(*)::int as n, (count(*) filter (where y.counted))::int as counted, coalesce(array_agg(distinct y.reason), '{}') as reasons, max(y.created_at) as last_at,
        coalesce(bool_and(y.done), false) as seen, coalesce(jsonb_agg(distinct y.name) filter (where y.name not in ('', g.name)), '[]') as names from group_reports y where y.group_id = g.id) r
    where p_kind = 'group' and g.id = p_ref) x
  on conflict (kind, ref) do update set reports = greatest(k.reports, excluded.reports), counted = greatest(k.counted, excluded.counted),
    reasons = (select coalesce(array_agg(distinct z), '{}') from unnest(k.reasons || excluded.reasons) z), hidden = excluded.hidden,
    reviewed = case when excluded.reports > k.reports then excluded.reviewed else k.reviewed or excluded.reviewed end, delete_at = greatest(k.delete_at, excluded.delete_at);
  if p_act is not null then
    update moderation_cases set acts = acts || jsonb_build_object('at', now(), 'act', p_act), reviewed = reviewed or p_act <> 'unban',
      hidden = case p_act when 'keep' then false when 'unban' then hidden else true end, delete_at = greatest(delete_at, now() + interval '180 days')
    where kind = p_kind and ref = p_ref;
  end if;
end $$;

-- 通報された発言・通報・グループが消えるときは、どんな消え方でも、先に記録へ写す
create or replace function public._case_keep() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'room_messages' then
    if exists (select 1 from message_reports where message_id = old.id) then perform _case('message', old.id); end if;
  elsif tg_table_name = 'user_reports' then
    if old.created_at > now() - interval '180 days' then perform _case('person', old.id); end if;
  elsif exists (select 1 from group_reports where group_id = old.id) then perform _case('group', old.id);
  end if;
  return old;
end $$;
drop trigger if exists case_keep on public.room_messages;
create trigger case_keep before delete on public.room_messages for each row execute function public._case_keep();
drop trigger if exists case_keep on public.user_reports;
create trigger case_keep before delete on public.user_reports for each row execute function public._case_keep();
drop trigger if exists case_keep on public.groups;
create trigger case_keep before delete on public.groups for each row execute function public._case_keep();

-- 片付けの1歩: 3つの仕事を、それぞれ300行まで。残りは次のときに。片付けがうまくいかなくても、呼んだ人の操作は止めない（server_state の 'clean' に理由が残る）
insert into public.server_state (key) values ('clean') on conflict do nothing;
create or replace function public._clean_step() returns void
language plpgsql security definer set search_path = public as $$
declare i int; c int; n int; err text; t constant timestamptz := now(); jobs constant int := 12;
begin
  select coalesce((body->>'job')::int, 0) % jobs, body->>'err' into i, err from server_state where key = 'clean';
  for k in 1..3 loop
    n := 0;
    begin
      case i
        -- チャット: 30日（番号は時刻の順なので、いちばん古い300件だけを見る）。通報されたものは記録に写ってから消える
        when 0 then delete from room_messages where created_at < t - interval '30 days' and id in (select id from room_messages order by id limit 300);
        when 1 then delete from seat_visits where ctid = any (array(select ctid from seat_visits where left_at < t - interval '3 hours' limit 300));
        when 2 then delete from rate_hits where ctid = any (array(select ctid from rate_hits where bucket < t - interval '2 days' limit 300));
        when 3 then
          delete from friend_declines where at < t - interval '3 days';
          delete from friend_ways where at < t - case how when 'link' then interval '7 days' else interval '30 days' end;
          delete from handle_log where greatest(picked_at, left_at) < t - interval '7 days';
        -- 終わった約束: 7日
        when 4 then delete from study_plans where id in (select id from study_plans where starts_at < t - interval '7 days' limit 300);
        when 5 then delete from group_plans where id in (select id from group_plans where starts_at < t - interval '7 days' limit 300);
        -- 灯り: 受け取ったものは90日、受け取られないものは1年
        when 6 then delete from gifts where id in (select id from gifts where created_at < t - interval '90 days' and (seen or created_at < t - interval '1 year') limit 300);
        -- 使い方の数字: 13か月
        when 7 then delete from events where created_at < t - interval '13 months' and id in (select id from events order by id limit 300);
        -- 感想: 12か月
        when 8 then delete from feedback where created_at < t - interval '12 months' and id in (select id from feedback order by id limit 300);
        -- 運営のための記録と通報: 180日
        when 9 then delete from moderation_cases where id in (select id from moderation_cases where delete_at < t limit 300);
        when 10 then
          delete from user_reports where created_at < t - interval '180 days';
          delete from group_reports where created_at < t - interval '180 days';
        -- 停止のしるしは、停止が終わって1年。機種変更の荷物は、期限が切れたらすぐ
        else
          delete from ban_marks where greatest(at, until) < t - interval '1 year';
          delete from account_moves where moved_at is null and expires_at < t;
      end case;
      get diagnostics c = row_count;
      n := c;
    exception when others then err := i || ': ' || left(sqlerrm, 200);
    end;
    if n = 0 then i := (i + 1) % jobs; end if;   -- まだありそうなら、同じ仕事を続ける
  end loop;
  update server_state set at = now(), body = jsonb_strip_nulls(jsonb_build_object('job', i, 'err', err)) where key = 'clean';
end $$;

-- schema12.sql と同じ中身に、片付けの1歩を足した
create or replace function public._tidy() returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select at from server_state where key = 'sweep') > now() - interval '30 seconds' then return; end if;
  -- だれかが片付けている最中なら何もしない
  perform 1 from server_state where key = 'sweep' and at <= now() - interval '30 seconds' for update skip locked;
  if not found then return; end if;
  update server_state set at = now() where key = 'sweep';
  delete from seat_claims where user_id in (select user_id from seat_claims where expires_at <= now() for update skip locked);
  delete from room_now where user_id in (select user_id from room_now where at < now() - interval '3 hours' for update skip locked);
  delete from room_days where day < _study_day(now()) - 1;
  perform _clean_step();
end $$;

-- ---------- 15. データを消す・書き出す ----------
-- サーバーにある自分のデータをすべて消す: 'ok' / 'not_signed_in'。もとにもどせない（アプリが2回たしかめてから呼ぶ）。
-- グループのリーダーだったら、いちばん古いメンバーがリーダーになる。通報された発言と通報は、文と理由だけを180日まで残す（だれのものか・名前・@ID・夢・科目は消す）。
-- このあとアプリは、ログインの情報を捨てて、新しく始める
create or replace function public.delete_my_account() returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g bigint;
begin
  if uid is null then return 'not_signed_in'; end if;
  perform pg_advisory_xact_lock(hashtext('account:' || uid));
  insert into ban_marks as b (key, n, until, at) select key, n, until, at from user_bans where user_id = uid and n > 0
    on conflict (key) do update set n = greatest(b.n, excluded.n), until = greatest(b.until, excluded.until), at = greatest(b.at, excluded.at);
  perform _case('message', message_id) from message_reports where reporter = uid;
  perform _case('group', group_id) from group_reports where reporter = uid;
  for g in select group_id from group_members where user_id = uid loop perform leave_group(g); end loop;
  -- 消すときに動くしくみ（トリガー）が、消えたあとの番号を書かないように、先に消す
  delete from seat_claims where user_id = uid;
  delete from friendships where a = uid or b = uid;
  delete from room_messages where user_id = uid;
  delete from user_reports where target = uid;
  update moderation_cases set target = null, name = case kind when 'group' then name else '' end, handle = '', detail = detail - 'dream' - 'subject' where target = uid;
  update room_messages set shown_to = array_remove(shown_to, uid) where uid = any (shown_to);
  -- 番号のつながりがない表
  delete from seat_visits where user_id = uid;
  delete from room_days where user_id = uid;
  -- ほかの表は、アカウントといっしょに消える
  delete from auth.users where id = uid;
  return 'ok';
end $$;

-- サーバーにある自分のデータ（JSON）。1時間に6回まで → {"error": "limit"}。ほかの人の番号は入れない。自分が通報されたことは入れない
create or replace function public.my_data() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('error', 'not_signed_in'); end if;
  if not _rate(uid, 'my_data', 6, 3600) then return jsonb_build_object('error', 'limit'); end if;
  return jsonb_strip_nulls(jsonb_build_object('app', 'focusfamily', 'kind', 'server', 'at', now(), 'moved', nullif(_moved(uid), false),
    'profile', (select jsonb_build_object('id', uid, 'handle', p.handle, 'name', p.name, 'color', p.color, 'dream', coalesce(x.dream, ''), 'created_at', p.created_at,
      'strangers', coalesce(x.strangers, false), 'show_room', coalesce(x.show_room, false), 'invited_by', (select handle from profiles where user_id = p.invited_by and not _blocked(p.invited_by, uid)), 'invited', (select count(*) from profiles where invited_by = uid))
      from profiles p left join people x on x.user_id = p.user_id where p.user_id = uid),
    'old_handles', (select jsonb_agg(handle order by handle) from handle_log where user_id = uid and left_at is not null),
    'age', (select jsonb_build_object('over13', ok, 'answered_at', created_at, 'chat_off', off) from chat_members where user_id = uid),
    'ban', (select jsonb_build_object('n', n, 'until', until) from user_bans where user_id = uid and n > 0),
    'seat', (select jsonb_build_object('room', room_id, 'seat', seat, 'phase', phase, 'subject', subject, 'since', since, 'music', music, 'streak', streak, 'hours', hours, 'nsess', nsess) from seat_claims where user_id = uid),
    'sessions', coalesce((select jsonb_agg(to_jsonb(s) - 'user_id' - 'memo' order by s.started_at) from sessions s where s.user_id = uid), '[]'),
    -- 友だちの一覧の画面（list_friends）と同じ見えかた
    'friends', coalesce((select jsonb_agg(jsonb_build_object('handle', f.handle, 'name', case when f.state = 'friend' then f.name end, 'state', f.state) order by f.handle) from list_friends() f), '[]'),
    'blocks', coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'handle', b.handle, 'at', b.created_at) order by b.created_at) from blocks b where b.blocker = uid), '[]'),
    'groups', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'purpose', g.purpose, 'public', g.is_public, 'leader', g.owner = uid, 'joined_at', m.joined_at) order by m.joined_at) from group_members m join groups g on g.id = m.group_id where m.user_id = uid), '[]'),
    'plans', coalesce((select jsonb_agg(x order by x.starts_at) from (
      select sp.title, sp.map_id, sp.starts_at, sp.minutes, sp.owner = uid as mine from study_plans sp where sp.owner = uid or exists (select 1 from plan_members pm where pm.plan_id = sp.id and pm.user_id = uid)
      union all select gp.title, gp.map_id, gp.starts_at, gp.minutes, gp.created_by = uid from group_plans gp where gp.created_by = uid or exists (select 1 from group_plan_members pm where pm.plan_id = gp.id and pm.user_id = uid)) x), '[]'),
    'gifts', (select jsonb_build_object('sent', count(*) filter (where sender = uid), 'received', count(*) filter (where receiver = uid)) from gifts where sender = uid or receiver = uid),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('at', m.created_at, 'room', m.room_id, 'kind', m.kind, 'body', m.body, 'name', m.sent_name, 'readers', cardinality(m.shown_to), 'hidden', m.hidden) order by m.id) from room_messages m where m.user_id = uid), '[]'),
    'reports', (select jsonb_agg(x order by x.at) from (
      select 'message' as about, reason, created_at as at from message_reports where reporter = uid union all select 'group', reason, created_at from group_reports where reporter = uid
      union all select 'person', reason, created_at from user_reports where reporter = uid) x),
    'feedback', coalesce((select jsonb_agg(to_jsonb(f) - 'user_id' - 'id' order by f.created_at) from feedback f where f.user_id = uid), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('at', e.created_at, 'name', e.name, 'props', e.props, 'tester', nullif(e.tester, '')) order by e.created_at) from events e where e.user_id = uid), '[]')));
end $$;

-- ---------- 16. 機種変更 ----------
-- 前の端末: 12文字のコードを作り、コードから「鍵」と「合い言葉（p_key）」を計算する。荷物（p_box）を鍵で暗号にして、合い言葉といっしょに move_start で送る。
-- 新しい端末: コードを入れてもらい、同じ計算をして move_take で荷物を受け取る → 開いて端末に入れる → move_finish でサーバーの行も移る。
-- コードも鍵もサーバーには来ない。コードは10分・1回だけ。まちがえてよいのは10分に5回まで。計算のしかたは index.html の側に書く。
create or replace function public._move_hash(p_key text) returns text
language sql immutable set search_path = public as $$
  select case when p_key ~ '^[0-9a-f]{64}$' then encode(sha256(convert_to('move:' || p_key, 'UTF8')), 'hex') end;
$$;

-- {ok, until ミリ秒} / {error: 'not_signed_in' | 'moved' もう引っこした | 'invalid' | 'size' 荷物が100万文字をこえた | 'limit' 1時間に6回まで | 'busy' いま使っている人が多い}
-- もう一度呼ぶと、前のコードは使えなくなる
create or replace function public.move_start(p_key text, p_box text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text := _move_hash(p_key); u timestamptz := now() + interval '10 minutes';
begin
  if uid is null then return jsonb_build_object('error', 'not_signed_in'); end if;
  if _moved(uid) then return jsonb_build_object('error', 'moved'); end if;
  if h is null or coalesce(length(p_box), 0) < 16 then return jsonb_build_object('error', 'invalid'); end if;
  if length(p_box) > 1000000 then return jsonb_build_object('error', 'size'); end if;
  if not _rate(uid, 'move_start', 6, 3600) then return jsonb_build_object('error', 'limit'); end if;
  delete from account_moves where moved_at is null and expires_at < now();
  if (select count(*) >= 200 or sum(pg_column_size(box)) > 40000000 from account_moves where box is not null) then return jsonb_build_object('error', 'busy'); end if;
  insert into account_moves (user_id, code_hash, box, expires_at) values (uid, h, p_box, u)
    on conflict (user_id) do update set code_hash = excluded.code_hash, box = excluded.box, created_at = now(), expires_at = excluded.expires_at, taker = null;
  return jsonb_build_object('ok', true, 'until', floor(extract(epoch from u) * 1000)::bigint);
exception when unique_violation then return jsonb_build_object('error', 'invalid');
end $$;

-- 新しい端末で受け取る: {ok, box, until} / {error: 'not_signed_in' | 'no' コードがちがう・時間切れ・使用ずみ | 'limit' まちがいが5回（10分待つ） | 'self' 同じアカウント}
-- はじめに受け取った端末だけが、もう一度受け取れる（とちゅうで通信が切れたとき）。まだ何も移らない
create or replace function public.move_take(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m account_moves;
begin
  if uid is null then return jsonb_build_object('error', 'not_signed_in'); end if;
  if not _rate_left(uid, 'move_take', 5, 600) then return jsonb_build_object('error', 'limit'); end if;
  select * into m from account_moves where code_hash = _move_hash(p_key) for update;
  if m.user_id is null or m.moved_at is not null or m.expires_at < now() or coalesce(m.taker, uid) <> uid then
    perform _rate(uid, 'move_take', 5, 600);
    return jsonb_build_object('error', case when _rate_left(uid, 'move_take', 5, 600) then 'no' else 'limit' end);
  end if;
  if m.user_id = uid then return jsonb_build_object('error', 'self'); end if;
  if m.taker is null then update account_moves set taker = uid, expires_at = now() + interval '10 minutes' where user_id = m.user_id returning * into m; end if;
  return jsonb_build_object('ok', true, 'box', m.box, 'until', floor(extract(epoch from m.expires_at) * 1000)::bigint);
end $$;

-- 引っこしを終える（荷物を開けて、端末に入れたあとで）: 'ok'（もう一度呼んでも 'ok'） / 'no' 時間切れ・コードがちがう / 'not_signed_in'
create or replace function public.move_finish(p_key text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); m account_moves;
begin
  if uid is null then return 'not_signed_in'; end if;
  select * into m from account_moves where code_hash = _move_hash(p_key) for update;
  if m.moved_at is not null and m.moved_to = uid then return 'ok'; end if;
  if m.user_id is null or m.moved_at is not null or m.taker is distinct from uid or m.expires_at < now() then return 'no'; end if;
  perform pg_advisory_xact_lock(hashtext('account:' || least(m.user_id, uid)));
  perform pg_advisory_xact_lock(hashtext('account:' || greatest(m.user_id, uid)));
  perform _move_rows(m.user_id, uid);
  -- 停止は、前の端末にも残る
  insert into user_bans (user_id, n, until, at, key) select m.user_id, b.n, b.until, b.at, b.key from user_bans b where b.user_id = uid and b.n > 0 on conflict (user_id) do nothing;
  -- この端末のアカウントが前に引っこしていても、いまは使っているアカウント
  delete from account_moves where user_id = uid;
  update account_moves set moved_to = uid where moved_to = m.user_id;
  update account_moves set moved_at = now(), moved_to = uid, box = null where user_id = m.user_id;
  return 'ok';
end $$;

-- 前の端末の画面用: {state: 'none' | 'waiting' コードを待っている | 'taken' 新しい端末が受け取った | 'moved' 引っこした, until}
create or replace function public.move_state() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_strip_nulls(jsonb_build_object('state', case when m.moved_at is not null then 'moved' when m.taker is not null then 'taken' else 'waiting' end,
      'until', case when m.moved_at is null then floor(extract(epoch from m.expires_at) * 1000)::bigint end, 'moved', nullif(m.moved_at is not null, false)))
    from account_moves m where m.user_id = auth.uid() and (m.moved_at is not null or m.expires_at > now())), '{"state": "none"}');
$$;

-- コードを使えなくする: 'ok' / 'none'（ない・もう引っこした）
create or replace function public.move_cancel() returns text
language plpgsql security definer set search_path = public as $$
begin
  delete from account_moves where user_id = auth.uid() and moved_at is null;
  return case when found then 'ok' else 'none' end;
end $$;

-- o（前の端末のアカウント）の行を、n（新しい端末のアカウント）に移す。両方に同じものがあれば、前の端末のものを残す。
-- 決まりがきびしいほうを残すもの: 13歳未満の答え・利用停止・回数の上限・ブロック・グループから外されたこと。申請と公開グループも、残った年れいの答えに合わせる
create or replace function public._move_rows(o uuid, n uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record; k record;
begin
  delete from seat_claims where user_id in (o, n);
  delete from room_now where user_id in (o, n);
  -- 2つのアカウントのあいだの行
  delete from friendships where a = least(o, n) and b = greatest(o, n);
  delete from friend_ways where (sender = o and target = n) or (sender = n and target = o);
  delete from friend_declines where (sender = o and target = n) or (sender = n and target = o);
  delete from blocks where (blocker = o and blocked = n) or (blocker = n and blocked = o);
  delete from gifts where (sender = o and receiver = n) or (sender = n and receiver = o);
  update profiles set invited_by = null where (user_id = o and invited_by = n) or (user_id = n and invited_by = o);
  update profiles p set invited_by = q.invited_by from profiles q where p.user_id = o and q.user_id = n and p.invited_by is null;
  -- 友だち: 1組が1行（a < b）なので、向きを直して移す
  update friendships f set status = 'accepted' where o in (f.a, f.b) and f.status = 'pending' and exists (select 1 from friendships g
    where g.a = least(n, case when f.a = o then f.b else f.a end) and g.b = greatest(n, case when f.a = o then f.b else f.a end) and g.status = 'accepted');
  delete from friendships g where n in (g.a, g.b) and exists (select 1 from friendships f
    where f.a = least(o, case when g.a = n then g.b else g.a end) and f.b = greatest(o, case when g.a = n then g.b else g.a end));
  update friendships set a = least(n, case when a = o then b else a end), b = greatest(n, case when a = o then b else a end),
    requested_by = case when requested_by = o then n else requested_by end where o in (a, b);
  -- きびしいほうを残す
  update chat_members c set ok = false from chat_members d where c.user_id = o and d.user_id = n and c.ok and not d.ok;
  update chat_members c set banned_until = greatest(c.banned_until, d.banned_until) from chat_members d where c.user_id = o and d.user_id = n;
  update user_bans b set n = greatest(b.n, d.n), until = greatest(b.until, d.until), at = greatest(b.at, d.at) from user_bans d where b.user_id = o and d.user_id = _move_rows.n;
  update rate_hits h set n = h.n + d.n from rate_hits d where h.user_id = o and d.user_id = _move_rows.n and d.action = h.action and d.bucket = h.bucket;
  -- アカウントの番号を持つ表を、すべて順に（あとから足した表も入る）
  for r in select c.conrelid as t, c.conrelid::regclass::text as nm, a.attname as col, a.attnum as num from pg_constraint c join pg_class s on s.oid = c.conrelid join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and cardinality(c.conkey) = 1 and s.relnamespace = 'public'::regnamespace and s.relname <> 'account_moves' order by 2, 3
  loop
    -- 移すと重なる行は、新しい端末のほうを消す
    for k in select (select coalesce(string_agg(format(' and x.%I = y.%I', b.attname, b.attname), ''), '') from pg_attribute b where b.attrelid = r.t and b.attnum = any (i.indkey::int2[]) and b.attnum <> r.num) as same
      from pg_index i where i.indrelid = r.t and i.indisunique and i.indpred is null and i.indexprs is null and r.num = any (i.indkey::int2[])
    loop
      execute format('delete from %s x using %s y where x.%I = $1 and y.%I = $2%s', r.nm, r.nm, r.col, r.col, k.same) using n, o;
    end loop;
    execute format('update %s set %I = $1 where %I = $2', r.nm, r.col, r.col) using n, o;
  end loop;
  -- 番号のつながりがない表
  delete from seat_visits x using seat_visits y where x.user_id = n and y.user_id = o and y.room_id = x.room_id;
  update seat_visits set user_id = n where user_id = o;
  delete from room_days x using room_days y where x.user_id = n and y.user_id = o and y.day = x.day and y.map_id = x.map_id;
  update room_days set user_id = n where user_id = o;
  update room_messages set shown_to = array_replace(shown_to, o, n) where o = any (shown_to);
  -- 外されたグループには、もう入っていないことにする
  delete from group_members m using group_bans b, groups g where m.user_id = n and b.user_id = n and b.group_id = m.group_id and g.id = m.group_id and g.owner <> n;
  -- 停止と年れいの答えは、別々のアカウントから来ることがあるので、1つになったあとでそろえる
  update chat_members c set banned_until = greatest(c.banned_until, b.until) from user_bans b where c.user_id = _move_rows.n and b.user_id = _move_rows.n and b.until > now();
  perform _age_fit(n, true);
end $$;

-- 自分の@IDを返す（なければ作る）。schema11.sql と同じ使い方。国は残さない。moved = true 機種変更で、別の端末に引っこした
create or replace function public.my_profile(p_name text, p_color text, p_country text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); h text; tries int := 0; inv int; nm text := left(p_name, 12);
begin
  if uid is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where user_id = uid) then
    loop
      h := 'ff' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
      begin
        insert into profiles (user_id, handle) values (uid, h);
        exit;
      exception when unique_violation then
        tries := tries + 1; if tries > 20 then raise; end if;
      end;
    end loop;
  end if;
  update profiles set
    name = case when nm is null or nm = name then name when not _chat_ng(nm) then nm else name end,
    color = case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else color end
  where user_id = uid;
  select count(*) into inv from profiles where invited_by = uid;
  return (select jsonb_strip_nulls(jsonb_build_object('handle', handle, 'invited', inv, 'moved', nullif(_moved(uid), false))) from profiles where user_id = uid);
end $$;

-- 届いた申請に答える（schema5.sql と同じ使い方）: 'ok' / 'none'
create or replace function public.respond_friend(p_handle text, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null then return 'none'; end if;
  select user_id into o from profiles where handle = regexp_replace(lower(trim(coalesce(p_handle, ''))), '^@', '');
  if o is null then return 'none'; end if;
  if p_accept then
    update friendships set status = 'accepted' where a = least(uid, o) and b = greatest(uid, o) and status = 'pending' and requested_by = o;
  else
    delete from friendships where a = least(uid, o) and b = greatest(uid, o) and status = 'pending' and requested_by = o;
  end if;
  return case when found then 'ok' else 'none' end;
end $$;

-- 招待コード: まちがえやすい 0/O/1/I を使わない6文字。先が読めない乱数から作る
create or replace function public._gcode() returns text
language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + get_byte(u.b, i) % 32, 1), '') from (select uuid_send(gen_random_uuid()) as b) u, generate_series(0, 5) i;
$$;

-- ---------- 17. 一度だけすること ----------
-- 13歳未満・まだ答えていない人に届いている返事待ちの申請は、@IDを入力した申請と同じ場所で待ってもらう（「13歳以上」と答えたら届く）。公開グループからは出る
do $$ begin
  if not exists (select 1 from public.schema_done where key = 'schema13_people') then
    perform public._age_fit(t.id, true) from (
      select case when f.requested_by = f.a then f.b else f.a end as id from public.friendships f where f.status = 'pending'
      union select m.user_id from public.group_members m join public.groups g on g.id = m.group_id where g.is_public) t
      where not public._grown(t.id);
    insert into public.schema_done (key) values ('schema13_people');
  end if;
  -- 前に保存された名前・夢・科目のうち、つらい気持ちの言葉は空にする（ほかの人の画面に出さない・残さない）
  if not exists (select 1 from public.schema_done where key = 'schema13_care') then
    update public.profiles set name = '' where name <> '' and public._care(name);
    update public.people set dream = '' where dream <> '' and public._care(dream);
    update public.seat_claims set name = '灯し手' where name <> '' and public._care(name);
    update public.seat_claims set subject = '' where subject <> '' and public._care(subject);
    update public.sessions set subject = '' where subject in (select x.subject from (select distinct subject from public.sessions where subject <> '') x where public._care(x.subject));
    insert into public.schema_done (key) values ('schema13_care');
  end if;
end $$;

-- ---------- 18. 席の表を直接読む入口 ----------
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
revoke all on function public._grown(uuid), public._banned(uuid), public._card_ok(uuid, uuid), public._age_fit(uuid, boolean), public._age_now(), public._room_ok(uuid, uuid), public._subject_plain(text), public._month_start(timestamptz),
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

revoke all on table public.ban_marks, public.moderation_cases, public.account_moves from public, anon, authenticated;
revoke all on sequence public.moderation_cases_id_seq from public, anon, authenticated;
grant execute on function public.delete_my_account(), public.my_data(), public.move_start(text, text), public.move_take(text), public.move_finish(text), public.move_state(), public.move_cancel() to authenticated;
revoke all on function public.admin_cases(text, boolean), public.admin_case(text, bigint, text) from public;
grant execute on function public.admin_cases(text, boolean), public.admin_case(text, bigint, text) to anon, authenticated;

-- 前からある関数と表も、同じ決まりにそろえる: '_' で始まる関数はだれも直接呼べない。運営の関数（admin_）のほかは、ログインしていない人には呼べない
do $$
declare f record; t text;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and pg_get_userbyid(p.proowner) = current_user
      and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') loop
    if starts_with(f.proname, '_') then execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    elsif not starts_with(f.proname, 'admin_') then execute format('revoke all on function %s from public, anon', f.sig); end if;
  end loop;
  -- 表: アプリが直接使うのは、場所・席の並び・部屋を読むこと、自分の記録を読む・足すこと、使い方の数字と感想を足すことだけ（どの行かは RLS が決める）
  foreach t in array array['maps', 'seat_layout', 'rooms', 'seat_claims', 'sessions', 'events', 'feedback', 'admin_config', 'profiles', 'friendships', 'blocks', 'gifts', 'room_messages', 'message_reports', 'chat_members',
      'study_plans', 'plan_members', 'groups', 'group_members', 'group_plans', 'group_plan_members', 'group_reports'] loop
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
  end loop;
  grant select on table public.maps, public.seat_layout, public.rooms, public.seat_claims, public.sessions to authenticated;
  grant insert on table public.sessions, public.events, public.feedback to authenticated;
  -- 番号を自動でつける表に足すときに要る
  for f in select pg_get_serial_sequence(x, 'id') as q from unnest(array['public.events', 'public.feedback']) x loop
    if f.q is not null then execute format('grant usage on sequence %s to authenticated', f.q); end if;
  end loop;
end $$;

select 'できました。これで終わりです（schema13.sql）' as "結果";
