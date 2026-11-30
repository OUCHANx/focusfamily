-- Focusfamily 第7段階: 部屋番号を選んで入る（複数サーバー）
-- Supabase の SQL Editor でこのファイルを丸ごと1回実行する（schema6.sql のあと）。

-- 指定した番号の部屋に入る。満席なら 'full'、番号が大きすぎる（いまある最大+1 より大きい）なら 'too_far'
create or replace function public.join_room_n(p_map text, p_n int)
returns text language plpgsql security definer set search_path = public as $$
declare cap int; mx int; rid text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select capacity into cap from maps where id = p_map;
  if cap is null then raise exception 'unknown map'; end if;
  if p_n is null or p_n < 1 or p_n > 20 then return 'too_far'; end if;
  perform pg_advisory_xact_lock(hashtext('rooms:' || p_map));
  select coalesce(max(n), 0) into mx from rooms where map_id = p_map;
  if p_n > mx + 1 then return 'too_far'; end if;
  rid := p_map || '-' || p_n;
  insert into rooms (id, map_id, n) values (rid, p_map, p_n) on conflict do nothing;
  perform _sweep(rid);
  if (select count(*) from seat_claims where room_id = rid and user_id <> auth.uid()) >= cap then return 'full'; end if;
  return rid;
end $$;

revoke all on function public.join_room_n(text, int) from public, anon;
grant execute on function public.join_room_n(text, int) to authenticated;
