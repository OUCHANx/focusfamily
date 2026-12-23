-- Focusfamily 第12段階のしあげ: 席の表を直接読む入口を閉じる
-- いつ実行するか: 新しいアプリ（schema12.sql の関数を使う版）が公開されて、1日以上たってから。SQL Editor で丸ごと1回。何度実行しても壊れない。
--   先に実行すると、前のアプリを開いたままの人には部屋のほかの人が見えなくなる（読み込み直すと直る）。
-- 実行したあとは、部屋の人の様子は tick（自分がいる部屋だけ）、人数は room_counts（数字だけ）で受け取る。

do $$ begin
  if to_regprocedure('public.tick(text,bigint,bigint,bigint,text,text,int,int,boolean,text,text,text,boolean)') is null then
    raise exception '先に schema12.sql を実行してください（何も変わっていません）';
  end if;
  -- schema13.sql のあと: もう閉じてあれば何もしないで止まる。まだなら、閉じたことを schema13.sql のために残して続ける
  if to_regprocedure('public.report_user(text,text,text,bigint)') is not null then
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'seat_claims' and policyname = 'read claims') then
      raise exception 'もう閉じてあります。することはありません（何も変わっていません）';
    end if;
    insert into public.schema_done (key) values ('seats_closed') on conflict do nothing;
  end if;
end $$;

drop policy if exists "read claims" on public.seat_claims;

-- 席の表の変わったことを全員に送るのをやめる（tick が部屋ごとに返す）
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'seat_claims') then
    alter publication supabase_realtime drop table public.seat_claims;
  end if;
end $$;
alter table public.seat_claims replica identity default;

-- 新しいアプリが使わない関数（チャットは tick、カードは seat_card）
revoke all on function public.room_messages_since(text, bigint), public.handle_of(uuid) from public, anon, authenticated;
