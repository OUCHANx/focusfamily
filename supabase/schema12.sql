-- Focusfamily 第12段階: 画面を消しても席が残る・通信をまとめる・部屋の人だけが見える・勉強時間の重なりの確認
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema11.sql のあと）。何度実行しても壊れない。
-- 注意: あとから古い schema ファイルを実行し直したときは、最後にもう一度 schema11.sql → schema12.sql（→ 使っていれば schema12b.sql）の順で実行する。
-- 今のアプリはこのファイルを実行する前も後もそのまま動く（前からある関数の名前・引数・返す値は変えていない）。
-- schema12b.sql は、新しいアプリが公開されたあとに実行する（そのファイルのはじめに書いてある）。
--
-- 運営がすること（SQLではなく、Supabase の画面で1回だけ）:
--   Authentication → Rate Limits → 「Rate limit for anonymous users」（同じネットワークから1時間に新しく始められる人数。はじめは30）を 300 にして保存する。
--   学校や塾の1つの Wi-Fi から、クラス全員がいっしょに始められるようになる。
--
-- 新しい関数（アプリが使うもの）:
--   enter_room   部屋に入る（席もいっしょに取る。取られていたら次の空いている席）
--   tick         席を保つ・自分の様子を知らせる・部屋で変わったことだけを受け取る（人・チャット・贈り物・申請の数）
--   room_counts  場所と部屋ごとの人数、今日そこで勉強した人数（数字だけ）
--   seat_card    同じ部屋の人のカード / gift_to 灯りを贈る / friend_by 友だち申請 / block_by ブロックする（どれも部屋の中だけの番号で呼ぶ）

do $$ begin
  if to_regprocedure('public.report_user(text,text,text,bigint)') is not null then
    raise exception 'schema13.sql を実行したあとは、このファイルはいりません（何も変わっていません）。直したいときは schema13.sql をもう一度実行してください';
  end if;
  if to_regprocedure('public._chat_rows(uuid,text,bigint)') is null or to_regprocedure('public.chat_scope(text)') is null then
    raise exception '先に schema11.sql を実行してください（何も変わっていません）';
  end if;
end $$;

-- ---------- 1. 席の表に足すもの ----------
-- until_at: いまの集中・休けいが終わる予定。この時刻+2分までは、連絡がなくても席が残る
-- expires_at: 席が空く時刻（最後の連絡+90秒 と until_at+2分 の遅いほう。下のトリガーが計算する）
-- rev: 見た目が変わるたびに増える番号（「前に聞いたあとに変わった人」だけを返すため）
-- tok: 部屋の中だけで使う、その人を指す番号（部屋を出て3時間たつと変わる。@IDや本人の番号とは結びつかない）
create sequence if not exists public.seat_rev;
alter table public.seat_claims add column if not exists until_at timestamptz;
alter table public.seat_claims add column if not exists expires_at timestamptz not null default now() + interval '90 seconds';
alter table public.seat_claims add column if not exists rev bigint not null default 0;
alter table public.seat_claims add column if not exists tok text;
create index if not exists seat_claims_tok on public.seat_claims (tok);
alter table public.seat_visits add column if not exists tok text;
create index if not exists seat_visits_tok on public.seat_visits (tok) where tok is not null;
create index if not exists friendships_b on public.friendships (b);

-- 席の様子: idle 休んでいる / focus 集中 / paused 一時停止 / break 休けい / exam 模試 / wait いっせいスタート待ち
alter table public.seat_claims drop constraint if exists seat_claims_phase_check;
alter table public.seat_claims add constraint seat_claims_phase_check check (phase in ('idle', 'focus', 'paused', 'break', 'exam', 'wait'));

-- いまどの部屋にいるか（座っていない人も。1人1行。3時間で消す）。部屋の中の人は、その部屋にいる人だけが見られる
create table if not exists public.room_now (
  user_id uuid primary key references auth.users(id) on delete cascade,
  room_id text not null references public.rooms(id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.room_now enable row level security;

-- 今日その場所で5分以上勉強した人（人数を数えるためだけ。2日で消す）
create table if not exists public.room_days (
  day date not null,
  map_id text not null,
  user_id uuid not null,
  primary key (day, map_id, user_id)
);
alter table public.room_days enable row level security;

-- サーバー全体で1つだけ持つもの: 'sweep' 最後に片付けた時刻 / 'counts' 人数の作り置き
create table if not exists public.server_state (
  key text primary key check (char_length(key) <= 20),
  at timestamptz not null default 'epoch',
  body jsonb
);
alter table public.server_state enable row level security;
insert into public.server_state (key) values ('sweep'), ('counts') on conflict do nothing;

-- 1日は朝4時（日本時間）に変わる
create or replace function public._study_day(p timestamptz) returns date
language sql immutable set search_path = public as $$
  select ((p at time zone 'Asia/Tokyo') - interval '4 hours')::date;
$$;

-- 5分以上の集中が終わったら「今日ここで勉強した人」に入れる
create or replace function public._studied(p_uid uuid, p_room text, p_phase text, p_since timestamptz, p_end timestamptz) returns void
language sql security definer set search_path = public as $$
  insert into room_days (day, map_id, user_id)
  select _study_day(p_end), r.map_id, p_uid from rooms r
  where r.id = p_room and p_phase in ('focus', 'exam') and p_end - p_since >= interval '5 minutes'
  on conflict do nothing;
$$;

-- ---------- 2. 席の行を書くたびに計算するもの ----------
create or replace function public._seat_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.expires_at := greatest(new.updated_at + interval '90 seconds', new.until_at + interval '2 minutes');
  if tg_op = 'INSERT' then
    -- 3時間以内に同じ部屋にいた人は、前と同じ番号（通報やブロックがちゃんと届くように）
    if new.tok is null then
      select v.tok into new.tok from seat_visits v where v.user_id = new.user_id and v.room_id = new.room_id and v.left_at > now() - interval '3 hours';
    end if;
    new.tok := coalesce(new.tok, left(replace(gen_random_uuid()::text, '-', ''), 12));
    new.rev := nextval('seat_rev');
    return new;
  end if;
  new.tok := coalesce(new.tok, left(replace(gen_random_uuid()::text, '-', ''), 12));
  if (new.solo, new.phase, new.name, new.color, new.subject, new.country, new.since, new.until_at)
       is distinct from (old.solo, old.phase, old.name, old.color, old.subject, old.country, old.since, old.until_at)
     or (old.expires_at <= now() and new.expires_at > now()) then
    new.rev := nextval('seat_rev');
  end if;
  if old.phase <> new.phase then perform _studied(old.user_id, old.room_id, old.phase, old.since, least(now(), old.expires_at)); end if;
  return new;
end $$;
drop trigger if exists seat_stamp on public.seat_claims;
create trigger seat_stamp before insert or update on public.seat_claims for each row execute function public._seat_stamp();
update public.seat_claims set updated_at = updated_at where tok is null;

-- 席を立ったとき: どの部屋にいつまでいたか（3時間）と、今日の人数
create or replace function public._seat_left() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into seat_visits (user_id, room_id, left_at, tok) values (old.user_id, old.room_id, least(now(), old.expires_at), old.tok)
    on conflict (user_id, room_id) do update set left_at = greatest(seat_visits.left_at, excluded.left_at), tok = excluded.tok;
  perform _studied(old.user_id, old.room_id, old.phase, old.since, least(now(), old.expires_at));
  if random() < .05 then delete from seat_visits where left_at < now() - interval '3 hours'; end if;
  return old;
end $$;

-- ---------- 3. 片付け（サーバー全体で30秒に1回まで） ----------
-- どの関数でも最後に呼ぶ（消した行を持ったまま、部屋の順番待ちをしないように）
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
end $$;

-- 前からある名前。1つの部屋の時間切れの席だけを片付ける
create or replace function public._sweep(p_room text) returns void
language sql security definer set search_path = public as $$
  delete from seat_claims where user_id in (select user_id from seat_claims where room_id = p_room and expires_at <= now() for update skip locked);
$$;

-- ---------- 4. 部屋に入る ----------
-- その部屋に「いる」ことにする。部屋の移動は1時間に60回まで（こえたら false）
create or replace function public._here(p_uid uuid, p_room text) returns boolean
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select room_id, at into r from room_now where user_id = p_uid;
  if found and r.room_id = p_room and r.at > now() - interval '3 hours' then
    if r.at < now() - interval '10 minutes' then update room_now set at = now() where user_id = p_uid; end if;
    return true;
  end if;
  if not _rate(p_uid, 'room_change', 60, 3600) then return false; end if;
  insert into room_now (user_id, room_id) values (p_uid, p_room) on conflict (user_id) do update set room_id = excluded.room_id, at = now();
  return true;
end $$;

-- いまその部屋にいるか（座っている、または入っている）
create or replace function public._in_room(p_uid uuid, p_room text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from seat_claims where user_id = p_uid and room_id = p_room and expires_at > now())
      or exists (select 1 from room_now where user_id = p_uid and room_id = p_room and at > now() - interval '3 hours');
$$;

-- 座れる席を1つ選ぶ（なければ null）。だれも座っていなくて、となりにほかの人のひとり札がない席だけ。
-- 順番: たのんだ席 → ひとり札なら両どなりが空いている席 → 同じ種類の席 → 番号の近い席
create or replace function public._free_seat(p_map text, p_room text, p_uid uuid, p_seat int, p_solo boolean) returns int
language sql stable security definer set search_path = public as $$
  with o as materialized (
    select c.seat, c.solo from seat_claims c where c.room_id = p_room and c.user_id <> p_uid and c.expires_at > now()
  ), shut as (
    select seat from o union select unnest(nl.neighbors) from o join seat_layout nl on nl.map_id = p_map and nl.seat = o.seat where o.solo
  )
  select l.seat from seat_layout l where l.map_id = p_map and l.seat not in (select seat from shut)
    order by (l.seat = p_seat) is true desc, (coalesce(p_solo, false) and exists (select 1 from o where o.seat = any (l.neighbors))),
      (l.zone = (select zone from seat_layout where map_id = p_map and seat = p_seat)) is true desc, abs(l.seat - p_seat), l.seat limit 1;
$$;

-- 空きのある部屋を1回の問い合わせで選ぶ（番号の小さい順。9割うまっているか、座れる席が1つもなければ次へ。なければ作る）
create or replace function public._pick_room(p_map text, p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare cap int; rid text; nxt int;
begin
  select capacity into cap from maps where id = p_map;
  for i in 1..2 loop
    -- 番号の小さい部屋から順に見て、見つかったらそこで終わる
    select r.id into rid from (select id from rooms where map_id = p_map order by n offset 0) r
      where (select count(*) from seat_claims c where c.room_id = r.id and c.expires_at > now() and c.user_id <> p_uid) < cap * 0.9
        and _free_seat(p_map, r.id, p_uid, null, false) is not null
      limit 1;
    if rid is not null then return rid; end if;
    -- 同時に来た人が部屋を2つ作らないように、順番を待ってからもう一度見る
    if i = 1 then perform pg_advisory_xact_lock(hashtext('rooms:' || p_map)); end if;
  end loop;
  select coalesce(max(n), 0) + 1 into nxt from rooms where map_id = p_map;
  insert into rooms (id, map_id, n) values (p_map || '-' || nxt, p_map, nxt) on conflict do nothing;
  return p_map || '-' || nxt;
end $$;

-- 番号を選んで入る: 部屋の名前 / 'full' / 'too_far'（schema7.sql の join_room_n と同じ決まり）
create or replace function public._pick_room_n(p_map text, p_n int, p_uid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare cap int; mx int; rid text := p_map || '-' || p_n;
begin
  if p_n is null or p_n < 1 or p_n > 20 then return 'too_far'; end if;
  if not exists (select 1 from rooms where id = rid) then
    perform pg_advisory_xact_lock(hashtext('rooms:' || p_map));
    select coalesce(max(n), 0) into mx from rooms where map_id = p_map;
    if p_n > mx + 1 then return 'too_far'; end if;
    insert into rooms (id, map_id, n) values (rid, p_map, p_n) on conflict do nothing;
  end if;
  select capacity into cap from maps where id = p_map;
  if (select count(*) from seat_claims where room_id = rid and expires_at > now() and user_id <> p_uid) >= cap then return 'full'; end if;
  return rid;
end $$;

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

-- 席に座る: 'ok' / 'ok_solo' / 'taken' / 'blocked'（となりがひとり札）/ 'no_seat' / 'no_room'
-- 前の席の様子（集中中・科目・終わる予定・プロフィール）は新しい席にうつす
create or replace function public._take_seat(p_uid uuid, p_room text, p_seat int, p_solo boolean, p_name text, p_color text) returns text
language plpgsql security definer set search_path = public as $$
declare m text; nb int[]; o seat_claims; v_solo boolean := coalesce(p_solo, false); live boolean;
begin
  select map_id into m from rooms where id = p_room;
  if m is null then return 'no_room'; end if;
  select neighbors into nb from seat_layout where map_id = m and seat = p_seat;
  if nb is null then return 'no_seat'; end if;
  perform pg_advisory_xact_lock(hashtext('room:' || p_room));
  if exists (select 1 from seat_claims where room_id = p_room and seat = p_seat and user_id <> p_uid and expires_at > now()) then return 'taken'; end if;
  if exists (select 1 from seat_claims c join seat_layout l on l.map_id = m and l.seat = c.seat
    where c.room_id = p_room and c.solo and c.user_id <> p_uid and c.expires_at > now() and p_seat = any (l.neighbors)) then return 'blocked'; end if;
  if v_solo and exists (select 1 from seat_claims where room_id = p_room and user_id <> p_uid and seat = any (nb) and expires_at > now()) then v_solo := false; end if;
  select * into o from seat_claims where user_id = p_uid;
  live := found and o.expires_at > now();
  delete from seat_claims where user_id = p_uid or (room_id = p_room and seat = p_seat);
  insert into seat_claims (room_id, seat, user_id, solo, name, color, tok, phase, subject, since, until_at, music, dream, streak, hours, nsess)
  values (p_room, p_seat, p_uid, v_solo, _safe_name(left(coalesce(p_name, ''), 12), p_uid),
    case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else '#3f7cac' end,
    case when live and o.room_id = p_room then o.tok end,
    case when live then o.phase else 'idle' end, case when live then o.subject else '' end, case when live then o.since end, case when live then o.until_at end,
    case when live then o.music else '' end, case when live then o.dream else '' end,
    case when live then o.streak else 0 end, case when live then o.hours else 0 end, case when live then o.nsess else 0 end);
  return case when v_solo then 'ok_solo' else 'ok' end;
end $$;

-- 選んだ席に座る（前からある関数）。部屋の移動が多すぎるときは 'limit'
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

-- 部屋に入って、席もいっしょに取る。
--   p_n: 部屋の番号（なし=おまかせ。同じ場所にもういるときはその部屋）/ p_seat: 座りたい席（なし=立ったまま入る）
-- 席をたのんだ人には、かならず席を用意する: その部屋に座れる席がなければ（ひとり札で空けてある席ばかりのときも）次の部屋、なければ新しい部屋。
-- 返すもの: res 'ok' | 'not_signed_in' | 'unknown_map' | 'limit' | 'elsewhere'（席をたのまず、同じ人の集中・休けいが別の画面で続いている。何も書かない）、room、n、seat（座れたときだけ）、solo、
--   moved（たのんだ席に座れなくて、次の空いている席に座った）、note 'full' | 'too_far'（番号の部屋に入れず、おまかせにした）
create or replace function public.enter_room(p_map text, p_n int default null, p_seat int default null, p_solo boolean default false,
  p_name text default null, p_color text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid text; note text; s int; r text; mv boolean := false; sit boolean := coalesce(p_seat, -1) >= 0;
begin
  if uid is null then return jsonb_build_object('res', 'not_signed_in'); end if;
  if not exists (select 1 from maps where id = p_map) then return jsonb_build_object('res', 'unknown_map'); end if;
  -- 立ったまま入るだけなら、同じ人が別の画面で集中・休けいしている席はそのまま残す（席をたのんだときは、その席に移る）
  if not sit then
    select room_id into rid from seat_claims where user_id = uid and phase <> 'idle' and expires_at > now();
    if found then return jsonb_build_object('res', 'elsewhere', 'room', rid); end if;
  end if;
  for i in 1..8 loop
    -- 待っているあいだに部屋がうまったら、選び直す。2回目からは場所ごとに1人ずつ（同時に来たクラス全員が席に着けるように）。
    -- 部屋の順番待ちは、下のかたまりを取り消すと放される。だから、いつも「場所 → 部屋」の順に待つ
    if i > 1 then perform pg_advisory_xact_lock(hashtext('rooms:' || p_map)); end if;
    begin
      rid := null;
      if p_n is not null and note is null then
        rid := _pick_room_n(p_map, p_n, uid);
        if rid in ('full', 'too_far') then note := rid; rid := null;
        elsif sit and _free_seat(p_map, rid, uid, p_seat, p_solo) is null then note := 'full'; rid := null; end if;
      elsif p_n is null then
        -- 読み込み直しても同じ部屋にもどる（座れる席があれば）
        select x.id into rid from (
            select r1.id, r1.n, 1 as o from seat_claims c join rooms r1 on r1.id = c.room_id where c.user_id = uid and c.expires_at > now() and r1.map_id = p_map
            union all select r2.id, r2.n, 2 from room_now w join rooms r2 on r2.id = w.room_id where w.user_id = uid and w.at > now() - interval '3 hours' and r2.map_id = p_map) x
          where (select count(*) from seat_claims c where c.room_id = x.id and c.expires_at > now() and c.user_id <> uid) < (select capacity from maps where id = p_map)
            and (not sit or _free_seat(p_map, x.id, uid, p_seat, p_solo) is not null)
          order by x.o limit 1;
      end if;
      if rid is null then rid := _pick_room(p_map, uid); end if;
      if not _here(uid, rid) then return jsonb_build_object('res', 'limit'); end if;
      perform pg_advisory_xact_lock(hashtext('room:' || rid));
      -- ちがう部屋の席は空ける
      delete from seat_claims where user_id = uid and room_id <> rid;
      if sit then
        s := _free_seat(p_map, rid, uid, p_seat, p_solo);
        if s is not null then r := _take_seat(uid, rid, s, p_solo, p_name, p_color); mv := s <> p_seat;
        elsif i < 8 then raise exception using errcode = 'FF001', message = 'no free seat'; end if;
      end if;
      exit;
    exception when sqlstate 'FF001' then
      if p_n is not null and note is null then note := 'full'; end if;
    end;
  end loop;
  perform _tidy();
  return jsonb_strip_nulls(jsonb_build_object('res', 'ok', 'room', rid, 'n', (select n from rooms where id = rid),
    'seat', (select seat from seat_claims where user_id = uid and room_id = rid and expires_at > now()),
    'solo', (select solo from seat_claims where user_id = uid and room_id = rid and expires_at > now()), 'moved', mv, 'note', note));
end $$;

-- ---------- 5. 席を保つ ----------
-- 自分の様子を書く。見た目が変わるときだけ部屋の順番待ちをする（変わった順番と番号の順番をそろえるため）。
-- p_left（終わるまでの秒数）と p_ago（始まってからの秒数）は「秒の長さ」なので、端末の時計がずれていても正しい。
-- 席が残る長さ: 集中・模試は予定の終わり+2分（4時間先まで）。終わりを決めない集中は60分（連絡のたびにのびる）。
--   休けいは60分まで、一時停止は10分まで、いっせいスタート待ちは35分まで。idle は最後の連絡から90秒。
-- 返すもの: 'ok' / 'ok_solo' / 'no_seat'
create or replace function public._touch(p_uid uuid, p_lease boolean, p_phase text, p_subject text, p_ago int, p_left int, p_solo boolean, p_name text, p_color text, p_music text)
returns text language plpgsql security definer set search_path = public as $$
declare c seat_claims; n seat_claims; ph text; sj text; nm text; nb int[]; w timestamptz; dflt int; cap int;
begin
  select * into c from seat_claims where user_id = p_uid;
  if not found then return 'no_seat'; end if;
  ph := case when p_phase in ('idle', 'focus', 'paused', 'break', 'exam', 'wait') then p_phase end;
  -- 言葉は変わったときだけ調べる。だめなら前のまま
  sj := left(p_subject, 16);
  if sj <> c.subject and _chat_ng(sj) then sj := null; end if;
  nm := left(p_name, 12);
  if nm <> c.name and _chat_ng(nm) then nm := null; end if;
  for i in 1..2 loop
    n := c;
    n.subject := coalesce(sj, c.subject);
    n.name := coalesce(nm, c.name);
    n.color := case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else c.color end;
    n.solo := coalesce(p_solo, c.solo);
    n.music := case when p_music is null then c.music when p_music in ('lofi', 'piano', 'chip', 'rain', 'off') then p_music else '' end;
    if ph is not null then
      n.phase := ph;
      -- 数秒のずれは「変わった」とみなさない
      w := case when p_ago is not null then now() - make_interval(secs => least(greatest(p_ago, 0), 86400)) end;
      n.since := case when ph = 'idle' then null when c.since is not null and abs(extract(epoch from w - c.since)) < 5 then c.since else w end;
      if not p_lease then n.until_at := case when ph = c.phase then c.until_at end;
      elsif ph = 'idle' then n.until_at := null;
      elsif ph in ('focus', 'exam') and p_left is null then
        if c.until_at is null or c.until_at not between now() + interval '50 minutes' and now() + interval '61 minutes' then n.until_at := now() + interval '60 minutes'; end if;
      else
        cap := case ph when 'break' then 3600 when 'paused' then 600 when 'wait' then 2100 else 14400 end;
        dflt := case ph when 'break' then 900 when 'paused' then 300 else 1800 end;
        if p_left is null and ph = c.phase and c.until_at is not null then null;   -- 予定を送ってこない休けいは、最初に決めた長さのまま
        else
          w := now() + make_interval(secs => least(greatest(coalesce(p_left, dflt), 0), cap));
          -- 予定の時間をすぎて画面を開いたままのときも、終わりの時刻は動かさない
          if c.until_at is null or not (abs(extract(epoch from w - c.until_at)) < 5 or (ph = c.phase and p_left <= 0 and c.until_at <= now())) then n.until_at := w; end if;
        end if;
      end if;
    end if;
    exit when i = 2 or (c.expires_at > now() and (n.solo, n.phase, n.name, n.color, n.subject, n.since, n.until_at)
      is not distinct from (c.solo, c.phase, c.name, c.color, c.subject, c.since, c.until_at));
    perform pg_advisory_xact_lock(hashtext('room:' || c.room_id));
    select * into c from seat_claims where user_id = p_uid;
    if not found then return 'no_seat'; end if;
  end loop;
  -- ひとり札は、両どなりが空いているときだけ立てられる
  if n.solo and (not c.solo or c.expires_at <= now()) then
    select l.neighbors into nb from rooms r join seat_layout l on l.map_id = r.map_id and l.seat = c.seat where r.id = c.room_id;
    if exists (select 1 from seat_claims where room_id = c.room_id and user_id <> p_uid and seat = any (nb) and expires_at > now()) then n.solo := false; end if;
  end if;
  -- 5秒以内に連絡があって何も変わらないときは書かない
  if c.updated_at < now() - interval '5 seconds' or (n.solo, n.phase, n.name, n.color, n.subject, n.since, n.until_at, n.music)
      is distinct from (c.solo, c.phase, c.name, c.color, c.subject, c.since, c.until_at, c.music) then
    update seat_claims set solo = n.solo, phase = n.phase, name = n.name, color = n.color, subject = n.subject, since = n.since, until_at = n.until_at,
      music = n.music, updated_at = now() where user_id = p_uid;
    if not found then return 'no_seat'; end if;
  end if;
  return case when n.solo then 'ok_solo' else 'ok' end;
end $$;

-- 前からある関数（今までのアプリが30秒ごとに呼ぶ）。予定の終わりは送られてこないので、席は最後の連絡から90秒
create or replace function public.heartbeat(p_phase text, p_subject text, p_since timestamptz, p_solo boolean, p_name text, p_color text)
returns text language sql security definer set search_path = public as $$
  select _touch(auth.uid(), false, p_phase, coalesce(p_subject, ''),
    case when p_since is not null then least(greatest(extract(epoch from now() - p_since), 0), 86400)::int end, null, coalesce(p_solo, false), p_name, p_color, null);
$$;

-- ---------- 6. tick: 1回の呼び出しで全部 ----------
-- 送るもの（どれも省略できる）:
--   p_room 自分がいるつもりの部屋（なし=町にいる。席にはさわらない）/ p_rev 前にもらった rev（はじめて・部屋を移ったあとは 0）
--   p_msg 前にもらった最後のチャットの番号（なし=チャットは読まない）/ p_gift 前にもらった最後の贈り物の番号（そこまでを「受け取った」にする）
--   p_phase, p_subject, p_ago, p_left, p_solo, p_name, p_color, p_music 自分の様子（なし=前のまま）
--   p_scope true=文字がだれに届くかも返す（チャットを開いているとき）
-- 返すもの（空のものは入れない）:
--   now サーバーの時刻（ミリ秒）/ gifts 新しい贈り物 / req 返事を待っている友だち申請の数
--   res 'ok' / 'no_seat'（部屋にはいるが座っていない）/ 'no_room'（入り直しが必要）/ 'elsewhere'（同じ人が別の部屋にいる。何も書かない。そこで座っていれば seat も）
--   room, seat, solo, rev, all（true=全員分。手元の一覧を入れかえる）, seats 自分以外が座っている席の番号の全部, people 変わった人だけ, chat 新しい発言,
--   scope 文字を送れるか・だれに届くか（schema11.sql の chat_scope の答えをそのまま）
drop function if exists public.tick(text, bigint, bigint, bigint, text, text, int, int, boolean, text, text, text); -- p_scope のない形が残っていると、どちらを呼ぶか決まらない
create or replace function public.tick(p_room text default null, p_rev bigint default 0, p_msg bigint default null, p_gift bigint default null,
  p_phase text default null, p_subject text default null, p_ago int default null, p_left int default null,
  p_solo boolean default null, p_name text default null, p_color text default null, p_music text default null, p_scope boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); out jsonb; here text; res text; c record; pp jsonb; ss jsonb; rv bigint; ct jsonb; sc jsonb; r0 bigint := greatest(coalesce(p_rev, 0), 0);
begin
  if uid is null then return jsonb_build_object('res', 'not_signed_in'); end if;
  if p_gift is not null then update gifts set seen = true where receiver = uid and not seen and id <= p_gift; end if;
  out := jsonb_build_object('now', floor(extract(epoch from now()) * 1000)::bigint,
    'req', (select count(*) from friendships where status = 'pending' and requested_by <> uid and (a = uid or b = uid)),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) order by g.id) from (
      select x.id, coalesce(p.name, '') as name from gifts x left join profiles p on p.user_id = x.sender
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
      else jsonb_build_object('t', l.tok, 'seat', l.seat, 'name', l.name, 'color', l.color, 'phase', l.phase, 'subject', nullif(l.subject, ''), 'cc', nullif(l.country, ''),
        'solo', nullif(l.solo, false), 'friend', nullif(_friends(l.user_id, uid), false),
        'since', floor(extract(epoch from l.since) * 1000)::bigint, 'until', floor(extract(epoch from l.until_at) * 1000)::bigint) end order by l.seat)
      from live l where l.rev > r0)
  into ss, rv, pp;

  -- チャット: いま席に座っている人だけ。だれがどの発言を読めるか・名前を出してよいかは schema11.sql の _chat_rows と chat_scope が決める。
  -- ここで足すのは、部屋の中だけの番号 t だけ（通報やブロックのボタン用）
  if res <> 'no_seat' and _chat_ok(uid) then
    if p_msg is not null then
      select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 't', case when not r.mine then coalesce(s.tok, v.tok) end, 'name', r.name, 'kind', r.kind, 'body', r.body,
          'mine', nullif(r.mine, false), 'at', floor(extract(epoch from r.created_at) * 1000)::bigint) order by r.id), '[]') into ct
        from _chat_rows(uid, here, p_msg) r
          left join seat_claims s on s.user_id = r.user_id and s.room_id = here
          left join seat_visits v on v.user_id = r.user_id and v.room_id = here;
    end if;
    if p_scope then sc := chat_scope(here); end if;
  end if;
  perform _tidy();
  return jsonb_strip_nulls(out || jsonb_build_object('res', case when res = 'no_seat' then res else 'ok' end, 'room', here, 'seat', c.seat, 'solo', c.solo,
    'rev', greatest(coalesce(rv, 0), r0), 'all', nullif(r0 = 0, false), 'seats', coalesce(ss, '[]'), 'people', pp, 'chat', ct, 'scope', sc));
end $$;

-- ブロックしたとき・友だちになったときは、同じ部屋にいる2人の様子をもう一度送る（相手の見え方が変わるため）
create or replace function public._pair_changed() returns trigger
language plpgsql security definer set search_path = public as $$
declare x uuid; y uuid; rid text; j jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if tg_table_name = 'blocks' then x := j->>'blocker'; y := j->>'blocked';
  elsif j->>'status' = 'accepted' then x := j->>'a'; y := j->>'b';
  else return null; end if;
  select p.room_id into rid from seat_claims p join seat_claims q on q.room_id = p.room_id where p.user_id = x and q.user_id = y;
  if rid is not null then
    perform pg_advisory_xact_lock(hashtext('room:' || rid));
    update seat_claims set rev = nextval('seat_rev') where user_id in (x, y) and room_id = rid;
  end if;
  return null;
end $$;
drop trigger if exists blocks_changed on public.blocks;
create trigger blocks_changed after insert or delete on public.blocks for each row execute function public._pair_changed();
drop trigger if exists friends_changed on public.friendships;
create trigger friends_changed after insert or update or delete on public.friendships for each row execute function public._pair_changed();

-- ---------- 7. 人数（数字だけ） ----------
-- maps 場所ごと / rooms 部屋ごと / focus いま集中している人 / wait いっせいスタートを待っている人 / today 今日その場所で5分以上勉強した人（朝4時から）。
-- 0 の場所は入れない。10秒に1回だけ数えて、あとは作り置きを返す
create or replace function public.room_counts() returns jsonb
language plpgsql security definer set search_path = public as $$
declare s record; b jsonb;
begin
  if auth.uid() is null then return null; end if;
  select at, body into s from server_state where key = 'counts';
  if s.body is not null and s.at > now() - interval '10 seconds' then return s.body; end if;
  perform 1 from server_state where key = 'counts' for update skip locked;
  if not found and s.body is not null then return s.body; end if;
  with live as materialized (
    select c.room_id, r.map_id, c.user_id, c.phase, c.since from seat_claims c join rooms r on r.id = c.room_id where c.expires_at > now()
  ), t as (
    select map_id, user_id from room_days where day = _study_day(now())
    union select map_id, user_id from live where phase in ('focus', 'exam') and since <= now() - interval '5 minutes'
  )
  select jsonb_build_object('at', floor(extract(epoch from now()) * 1000)::bigint,
    'maps', coalesce((select jsonb_object_agg(map_id, n) from (select map_id, count(*) n from live group by map_id) x), '{}'),
    'rooms', coalesce((select jsonb_object_agg(room_id, n) from (select room_id, count(*) n from live group by room_id) x), '{}'),
    'focus', (select count(*) from live where phase in ('focus', 'exam')),
    'wait', (select count(*) from live where phase = 'wait'),
    'today', coalesce((select jsonb_object_agg(map_id, n) from (select map_id, count(*) n from t group by map_id) x), '{}')) into b;
  update server_state set at = now(), body = b where key = 'counts';
  perform _tidy();
  return b;
end $$;

-- ---------- 8. 同じ部屋の人に対してすること（部屋の中だけの番号 t で呼ぶ） ----------
-- 番号の人を探す。呼んだ人が同じ部屋にいる（3時間以内にいた）ときだけ見つかる。席を立った人も3時間は見つかる
create or replace function public._by_token(p_uid uuid, p_tok text) returns uuid
language sql stable security definer set search_path = public as $$
  select x.user_id from (
    select user_id, room_id from seat_claims where tok = p_tok
    union all select user_id, room_id from seat_visits where tok = p_tok and left_at > now() - interval '3 hours') x
  where p_uid is not null and p_tok is not null and x.user_id <> p_uid and (_in_room(p_uid, x.room_id) or _was_in_room(p_uid, x.room_id)) limit 1;
$$;

-- カード: いま同じ部屋に座っている人だけ。いない・ブロックの関係・1時間240回をこえた → null
-- @ID は友だちのときだけ入れる。asked = 友だち申請の返事待ち（どちらからでも）
create or replace function public.seat_card(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid;
begin
  if uid is null or not _rate(uid, 'seat_card', 240, 3600) then return null; end if;
  o := _by_token(uid, p_tok);
  if o is null or _blocked(o, uid) then return null; end if;
  return (select jsonb_build_object('t', c.tok, 'name', c.name, 'color', c.color, 'handle', case when _friends(o, uid) then coalesce(p.handle, '') else '' end, 'cc', c.country, 'music', c.music,
      'dream', c.dream, 'streak', c.streak, 'hours', c.hours, 'nsess', c.nsess, 'friend', _friends(o, uid),
      'asked', exists (select 1 from friendships f where f.a = least(o, uid) and f.b = greatest(o, uid) and f.status = 'pending'))
    from seat_claims c left join profiles p on p.user_id = c.user_id where c.user_id = o and c.tok = p_tok and c.expires_at > now() and _in_room(uid, c.room_id));
end $$;

-- 友だち申請を、部屋の人の番号で送る（@ID を知らなくてよい）。決まりも答えも request_friend と同じ
create or replace function public.friend_by(p_tok text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); o uuid := _by_token(auth.uid(), p_tok);
begin
  if uid is null then return 'not_signed_in'; end if;
  return request_friend((select handle from profiles where user_id = o));
end $$;

-- 灯りを贈る: 'ok' / 'limit' / 'no'（schema6.sql の send_gift と同じ決まり）。友だちか、いま同じ部屋に座っている人にだけ
create or replace function public.send_gift(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_user is null or p_user = uid then return 'no'; end if;
  if _blocked(uid, p_user) then return 'no'; end if;
  if not exists (select 1 from seat_claims c where c.user_id = p_user and c.expires_at > now() and (_friends(uid, p_user) or _in_room(uid, c.room_id))) then return 'no'; end if;
  -- 同じ人が同時に2回押しても1回だけにする
  perform pg_advisory_xact_lock(hashtext('gift:' || uid));
  if exists (select 1 from gifts where sender = uid and receiver = p_user and created_at > now() - interval '20 hours') then return 'limit'; end if;
  if (select count(*) from gifts where sender = uid and created_at > now() - interval '1 day') >= 30 then return 'limit'; end if;
  insert into gifts (sender, receiver) values (uid, p_user);
  return 'ok';
end $$;
create or replace function public.gift_to(p_tok text) returns text
language sql security definer set search_path = public as $$
  select send_gift(_by_token(auth.uid(), p_tok));
$$;

-- ブロックする。p_tok=部屋の人の番号、または p_msg=チャットの発言の番号（番号のない発言用）。'ok' / 'none' / 'limit'（1時間60回まで）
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
  delete from friendships where a = least(uid, o) and b = greatest(uid, o);
  insert into blocks (blocker, blocked) values (uid, o) on conflict do nothing;
  return 'ok';
end $$;

-- ---------- 9. 前からある関数を「席が残っているか」にそろえる ----------
create or replace function public.handle_of(p_user uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not _rate(auth.uid(), 'handle_of', 120, 3600) then return null; end if;
  return (select p.handle from profiles p
    where p.user_id = p_user and p.user_id <> auth.uid() and not _blocked(p.user_id, auth.uid())
      and exists (select 1 from seat_claims c where c.user_id = p_user and c.expires_at > now()));
end $$;

-- user_id は、友だちになった人の分だけ（申請中の相手の番号は入れない）
create or replace function public.list_friends()
returns table (user_id uuid, handle text, name text, color text, country text, state text, room_id text, map_id text, phase text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select case when f.status = 'accepted' then o.user_id end, o.handle, o.name, o.color, o.country,
    case when f.status = 'accepted' then 'friend' when f.requested_by = auth.uid() then 'sent' else 'received' end,
    case when f.status = 'accepted' then c.room_id end,
    case when f.status = 'accepted' then r.map_id end,
    case when f.status = 'accepted' then case c.phase when 'exam' then 'focus' when 'paused' then 'break' when 'wait' then 'idle' else c.phase end end,
    case when f.status = 'accepted' then c.since end
  from friendships f
  join profiles o on o.user_id = case when f.a = auth.uid() then f.b else f.a end
  left join seat_claims c on c.user_id = o.user_id and c.expires_at > now()
  left join rooms r on r.id = c.room_id
  where (f.a = auth.uid() or f.b = auth.uid())
  order by (f.status = 'pending' and f.requested_by <> auth.uid()) desc, (c.user_id is not null) desc, o.name;
$$;

create or replace function public.my_groups()
returns table (id bigint, name text, purpose text, is_public boolean, code text, members int, mine boolean, studying int, next_title text, next_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.purpose, g.is_public, g.code,
    (select count(*)::int from group_members m where m.group_id = g.id),
    g.owner = auth.uid(),
    (select count(*)::int from group_members m join seat_claims s on s.user_id = m.user_id
      where m.group_id = g.id and m.user_id <> auth.uid() and s.phase in ('focus', 'exam') and s.expires_at > now() and not _blocked(m.user_id, auth.uid())),
    np.title, np.starts_at
  from groups g join group_members me on me.group_id = g.id and me.user_id = auth.uid()
  left join lateral (select p.title, p.starts_at from group_plans p where p.group_id = g.id
    and p.starts_at + make_interval(mins => p.minutes) > now() order by p.starts_at limit 1) np on true
  order by np.starts_at nulls last, me.joined_at desc;
$$;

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
        coalesce(s.phase in ('focus', 'exam'), false) as studying, r.map_id, m.joined_at
      from group_members m left join profiles p on p.user_id = m.user_id
      left join seat_claims s on s.user_id = m.user_id and s.expires_at > now() left join rooms r on r.id = s.room_id
      where m.group_id = p_id and not _blocked(m.user_id, uid)) x), '[]'::json),
    'plans', coalesce((select json_agg(y order by y.starts_at) from (
      select gp.id, gp.title, gp.map_id, gp.starts_at, gp.minutes, gp.created_by = uid as mine,
        exists (select 1 from group_plan_members pm where pm.plan_id = gp.id and pm.user_id = uid) as joined,
        (select count(*)::int from group_plan_members pm where pm.plan_id = gp.id) as n
      from group_plans gp where gp.group_id = p_id and gp.starts_at + make_interval(mins => gp.minutes) > now()
      order by gp.starts_at limit 20) y), '[]'::json));
end $$;

-- ---------- 10. 勉強時間の重なり ----------
-- 同じ人の別の記録（数えているもの）と1分より長く重なる記録は、保存するが印をつけて、ランキングに数えない。
-- schema11.sql の session_guard のあとに動く（トリガーは名前の順に動く）
alter table public.sessions add column if not exists overlap boolean not null default false;
create or replace function public._session_overlap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.overlap := exists (select 1 from sessions s where s.user_id = new.user_id and s.id <> new.id and not s.overlap
    and s.started_at > new.started_at - interval '2 days' and s.started_at < new.ended_at and s.ended_at > new.started_at
    and least(s.ended_at, new.ended_at) - greatest(s.started_at, new.started_at) > interval '1 minute');
  return new;
end $$;
drop trigger if exists session_overlap on public.sessions;
create trigger session_overlap before insert on public.sessions for each row execute function public._session_overlap();

create or replace function public.friends_month()
returns table (name text, handle text, minutes int, me boolean)
language sql stable security definer set search_path = public as $$
  with f as (
    select auth.uid() as u
    union select case when a = auth.uid() then b else a end from friendships where status = 'accepted' and (a = auth.uid() or b = auth.uid())
  )
  select coalesce(p.name, ''), coalesce(p.handle, ''), coalesce(sum(s.minutes), 0)::int, f.u = auth.uid()
  from f left join profiles p on p.user_id = f.u
  left join sessions s on s.user_id = f.u and s.started_at >= date_trunc('month', now()) and s.created_at <= s.ended_at + interval '3 days' and not s.overlap
  where auth.uid() is not null and not _blocked(f.u, auth.uid())
  group by f.u, p.name, p.handle order by 3 desc, 2 limit 50;
$$;

-- ---------- 権限 ----------
-- 前からある関数は、前からの権限のまま（ここでは配り直さない。schema12b.sql で閉じたものを開けないため）
revoke all on table public.room_now, public.room_days, public.server_state from public, anon, authenticated;
revoke all on sequence public.seat_rev from public, anon, authenticated;
revoke all on function public._study_day(timestamptz), public._studied(uuid, text, text, timestamptz, timestamptz), public._seat_stamp(), public._seat_left(), public._tidy(), public._sweep(text),
  public._here(uuid, text), public._in_room(uuid, text), public._free_seat(text, text, uuid, int, boolean), public._pick_room(text, uuid), public._pick_room_n(text, int, uuid), public._take_seat(uuid, text, int, boolean, text, text),
  public._touch(uuid, boolean, text, text, int, int, boolean, text, text, text), public._pair_changed(), public._by_token(uuid, text), public._session_overlap() from public, anon, authenticated;
revoke all on function public.enter_room(text, int, int, boolean, text, text), public.tick(text, bigint, bigint, bigint, text, text, int, int, boolean, text, text, text, boolean),
  public.room_counts(), public.seat_card(text), public.gift_to(text), public.friend_by(text), public.block_by(text, bigint) from public, anon;
grant execute on function public.enter_room(text, int, int, boolean, text, text), public.tick(text, bigint, bigint, bigint, text, text, int, int, boolean, text, text, text, boolean),
  public.room_counts(), public.seat_card(text), public.gift_to(text), public.friend_by(text), public.block_by(text, bigint) to authenticated;
