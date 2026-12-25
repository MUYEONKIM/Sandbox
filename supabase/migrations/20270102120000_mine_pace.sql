-- 광산: 나갔다가 바로 다시 들어가 새 층을 끝없이 만드는 길을 막는다(2026-12-25).
-- 20270102100000_mine.sql은 "한 층에 20초"를 내려갈 때만 보아서, 들어가기 → 캐기 → 나가기를 되풀이하면(승강기 층에서 한 층 내려가는 것도) 제한이 없었다.
-- 이제 캐는 층을 새로 만든 때를 사람마다 적고(mine_players.built_at), 그 뒤 mine.floor_min_ms(20초)가 지나야 다음 캐는 층을 만든다.
-- 남은 판을 이어 하는 것과 쉬는 곳에 들어가는 것은 전과 같다. 두 번 실행해도 같다. 20270102100000 뒤에 실행한다.
-- 확인(읽기만 함):
-- select
--   (select count(*) = 1 from pg_attribute where attrelid = 'public.mine_players'::regclass and attname = 'built_at' and not attisdropped) as "만든_때_칸",
--   (select position('mine_pace' in prosrc) > 0 from pg_proc where oid = 'public.mine_enter(integer)'::regprocedure) as "들어가기_간격",
--   (select position('mine_pace' in prosrc) > 0 from pg_proc where oid = 'public.mine_descend()'::regprocedure) as "내려가기_간격",
--   (not has_function_privilege('authenticated', 'public.mine_pace(uuid)', 'execute') and not has_function_privilege('anon', 'public.mine_pace(uuid)', 'execute')) as "간격_함수_닫힘",
--   (has_function_privilege('authenticated', 'public.mine_enter(integer)', 'execute') and has_function_privilege('authenticated', 'public.mine_descend()', 'execute')
--     and not has_function_privilege('anon', 'public.mine_enter(integer)', 'execute') and not has_function_privilege('anon', 'public.mine_descend()', 'execute')) as "로그인만_부름",
--   (not has_table_privilege('authenticated', 'public.mine_players', 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('anon', 'public.mine_players', 'SELECT,INSERT,UPDATE,DELETE')) as "광산_사람_표_닫힘";

begin;
set local lock_timeout = '5s';
alter table public.mine_players add column if not exists built_at timestamptz;

create or replace function public.mine_pace(who uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.mine_players (player) values (who) on conflict (player) do nothing;
  update public.mine_players m set built_at = now()
    where m.player = who and (m.built_at is null or m.built_at <= now() - public.fish_cfg('mine.floor_min_ms', 20000) * interval '1 millisecond');
  if not found then
    raise exception 'too fast';
  end if;
end;
$$;

create or replace function public.mine_enter(at_floor integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles%rowtype;
  my_lifts integer;
  food public.foods%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into p from public.profiles x where x.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  if p.hp <= 0 then
    raise exception 'player is down';
  end if;
  if exists (select 1 from public.mine_runs r where r.player = me and r.seen_at < now() - public.fish_cfg('mine.keep_min', 30) * interval '1 minute') then
    perform public.mine_settle(me);
    delete from public.mine_runs r where r.player = me;
  end if;
  insert into public.mine_players (player) values (me) on conflict (player) do nothing;
  if exists (select 1 from public.mine_runs r where r.player = me) then
    update public.mine_runs r set seen_at = now() where r.player = me;
    return public.mine_view(me);
  end if;
  select m.lifts into my_lifts from public.mine_players m where m.player = me;
  if at_floor is null or at_floor < 1 or (at_floor <> 1 and (at_floor > my_lifts
      or exists (select 1 from public.mine_bands b where at_floor between b.floor_from and b.floor_to))) then
    raise exception 'bad floor';
  end if;
  -- 캐는 층(1층)은 앞의 캐는 층을 만든 지 mine.floor_min_ms가 지나야 새로 만든다
  if at_floor = 1 then
    perform public.mine_pace(me);
  end if;
  perform public.mine_build(me, at_floor);
  -- 먹어 둔 음식을 이 판에 붙인다
  select f.* into food from public.player_meals m join public.foods f on f.id = m.meal where m.player = me;
  if found then
    update public.player_meals m set meal = null where m.player = me;
    update public.mine_runs r set meal = food.id, stat = food.stat, pct = food.pct,
      shield = case when food.stat in ('hp', 'all') then floor(p.max_hp * food.pct / 100) else 0 end
      where r.player = me;
  end if;
  return public.mine_view(me);
end;
$$;

create or replace function public.mine_descend()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.mine_runs%rowtype;
  top integer := public.fish_cfg('mine.max_floor', 15)::integer;
  is_rest boolean;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into r from public.mine_runs x where x.player = me for update;
  if not found then
    raise exception 'no run';
  end if;
  if exists (select 1 from public.profiles p where p.id = me and p.hp <= 0) then
    raise exception 'player is down';
  end if;
  if r.floor >= top then
    raise exception 'bottom';
  end if;
  if not (r.layout ->> 'rest')::boolean then
    if r.floor_at > now() - public.fish_cfg('mine.floor_min_ms', 20000) * interval '1 millisecond' then
      raise exception 'too fast';
    end if;
    -- 수직갱을 막은 바위(번호 1~4) 가운데 하나는 부서져 있어야 한다
    if not exists (select 1 from jsonb_array_elements(r.nodes) e where (e.value ->> 'n')::integer <= 4 and (e.value ->> 'hp')::integer <= 0) then
      raise exception 'blocked';
    end if;
  end if;
  if exists (select 1 from public.mine_bands b where r.floor + 1 between b.floor_from and b.floor_to) then
    perform public.mine_pace(me);
  end if;
  perform public.mine_build(me, r.floor + 1);
  select (x.layout ->> 'rest')::boolean into is_rest from public.mine_runs x where x.player = me;
  if is_rest then
    perform public.mine_settle(me);
  end if;
  insert into public.mine_players as m (player, lifts, deepest)
    values (me, case when is_rest then r.floor + 1 else 0 end, r.floor + 1)
  on conflict (player) do update set
    lifts = greatest(m.lifts, excluded.lifts), deepest = greatest(m.deepest, excluded.deepest);
  return public.mine_view(me);
end;
$$;

revoke all on function public.mine_pace(uuid), public.mine_enter(integer), public.mine_descend() from public, anon, authenticated;
grant execute on function public.mine_enter(integer), public.mine_descend() to authenticated;

select
  (select count(*) = 1 from pg_attribute where attrelid = 'public.mine_players'::regclass and attname = 'built_at' and not attisdropped) as "만든_때_칸",
  (select position('mine_pace' in prosrc) > 0 from pg_proc where oid = 'public.mine_enter(integer)'::regprocedure) as "들어가기_간격",
  (select position('mine_pace' in prosrc) > 0 from pg_proc where oid = 'public.mine_descend()'::regprocedure) as "내려가기_간격",
  (not has_function_privilege('authenticated', 'public.mine_pace(uuid)', 'execute') and not has_function_privilege('anon', 'public.mine_pace(uuid)', 'execute')) as "간격_함수_닫힘",
  (has_function_privilege('authenticated', 'public.mine_enter(integer)', 'execute') and has_function_privilege('authenticated', 'public.mine_descend()', 'execute')
    and not has_function_privilege('anon', 'public.mine_enter(integer)', 'execute') and not has_function_privilege('anon', 'public.mine_descend()', 'execute')) as "로그인만_부름",
  (not has_table_privilege('authenticated', 'public.mine_players', 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('anon', 'public.mine_players', 'SELECT,INSERT,UPDATE,DELETE')) as "광산_사람_표_닫힘";

commit;
