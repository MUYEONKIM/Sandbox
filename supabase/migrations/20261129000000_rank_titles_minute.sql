-- 랭킹 칭호를 1분마다 다시 정한다(2026-11-29). 사용자 "더 줄여도 될것같은데" → "1분마다".
-- 전에는 매시 정각 뒤 처음 부르는 함수가 다시 정해서, 20:05에 무기 1위가 되어도 '무기 1위' 칭호는 21시가 지나야 넘어갔다.
-- 하는 일: refresh_rank_titles 하나만 바꾼다(20261128200000_titles_ranking.sql은 운영에서 실행했으므로 고치지 않는다).
--   1. date_trunc('hour', …)를 'minute'으로 바꾼다. 1분 뒤 처음 부르는 함수(사격, 모험 전투, 채팅, 칭호 목록, 명예의 전당)가 다시 정한다.
--   2. 같은 1분에 여러 요청이 함께 오면 rank_clock 줄을 먼저 잠근 쪽만 세고, 나머지는 기다리지 않고 지나간다(skip locked, 제가 정한 것).
--      전에는 나머지가 먼저 센 요청이 끝날 때까지 기다렸다. 1분마다 생기는 일이 되어 기다림을 없앴다. 지나간 요청은 직전 칭호로 처리된다.
--   3. 칭호 주인이 그대로인 줄은 건드리지 않는다(전에는 열두 줄을 매번 잠갔다). 1분마다 도는 쓰기를 줄인다.
--   rank_clock.hour 칸 이름은 그대로 둔다(제가 정한 것). 이 함수만 쓰는 칸이고, 이름을 바꾸면 예전 확인 쿼리와 되돌리기가 깨진다.
--   부르는 함수들(hit_player, adventure_battle, send_chat, ranking, my_titles, set_title)은 모두 프로필을 잠그기 전에 맨 앞에서 부르므로 바꾸지 않는다.
--   다시 실행해도 된다(create or replace). 맨 끝에서 한 번 불러 지금 순위로 바로 다시 정한다.
--
-- ⚠ 되돌리기 어려운 것: 없다. 표·줄을 바꾸지 않고 함수만 바꾼다. 실행하면 지금 순위로 랭킹 칭호가 바로 다시 정해진다(정각에 될 일이 당겨짐).
--   되돌리려면 20261128200000_titles_ranking.sql의 refresh_rank_titles 정의(203~238줄)를 다시 실행한다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 9칸 모두 true. 뒤 다섯 칸은 권한 규칙 docs/agent/workflow.md 3절):
--   select
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.refresh_rank_titles()')) = '41e9743531e624cd2c14cf30e6a81f2b', false) as f_refresh,
--     coalesce((select prosecdef from pg_proc where oid = to_regprocedure('public.refresh_rank_titles()')), false) as definer,
--     coalesce(not has_function_privilege('anon', 'public.refresh_rank_titles()', 'execute')
--       and not has_function_privilege('authenticated', 'public.refresh_rank_titles()', 'execute'), false) as refresh_closed,
--     not has_table_privilege('anon', 'public.rank_clock', 'SELECT,INSERT,UPDATE,DELETE')
--       and not has_table_privilege('authenticated', 'public.rank_clock', 'SELECT,INSERT,UPDATE,DELETE') as clock_closed,
--     (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
--       and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
--     (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--       where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only,
--     not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as profiles_anon_none,
--     not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
--       and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
--       and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
--         or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
--           and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as no_open_writes,
--     (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE' as same_write_policies;
-- 칭호가 넘어갔는지(읽기만): select x.name, p.nickname, h.since from public.title_holders as h join public.titles as x on x.id = h.title
--   join public.profiles as p on p.id = h.player order by x.sort;  그리고 select hour from public.rank_clock; (지난 1분 안의 분이면 됨)

-- 1분마다 처음 부를 때 랭킹 칭호(무기·모험·골드·킬 1~3위)를 다시 정한다. 같은 1분에는 한 번만 센다(rank_clock 줄을 잠근 쪽만).
-- 잃은 랭킹 칭호를 달고 있던 사람은 '달지 않음'이 된다. 프로필을 잠그는 함수는 잠그기 전에 이것을 불러야 서로 기다리다 멈추지 않는다.
create or replace function public.refresh_rank_titles() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  h timestamptz := date_trunc('minute', now());
  b text;
  t record;
begin
  if (select c.hour from public.rank_clock as c where c.id) >= h then
    return;
  end if;
  -- 다른 요청이 이 1분을 세는 중이면 기다리지 않고 지나간다.
  perform 1 from public.rank_clock as c where c.id and c.hour < h for update skip locked;
  if not found then
    return;
  end if;
  update public.rank_clock as c set hour = h where c.id;
  for b in select distinct x.board from public.titles as x where x.kind in ('rank', 'rich') loop
    for t in
      select x.id, r.player from public.titles as x
      left join public.rank_order(b) as r on r.place = x.place
      where x.board = b and x.kind in ('rank', 'rich')
    loop
      if t.player is null then
        delete from public.title_holders as q where q.title = t.id;
      elsif not exists (select 1 from public.title_holders as q where q.title = t.id and q.player = t.player) then
        insert into public.title_holders as q (title, player, since) values (t.id, t.player, now())
          on conflict (title) do update set player = excluded.player, since = excluded.since;
      end if;
    end loop;
  end loop;
  update public.profiles as p set title = null
  from public.titles as x
  where x.id = p.title and x.kind in ('rank', 'rich')
    and not exists (select 1 from public.title_holders as q where q.title = p.title and q.player = p.id);
end;
$$;

revoke execute on function public.refresh_rank_titles() from public, anon, authenticated;

select public.refresh_rank_titles();
