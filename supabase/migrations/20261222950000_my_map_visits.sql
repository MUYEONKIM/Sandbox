-- 대륙 지도: 내가 다녀온 언덕 맵 목록 읽기(2026-12-22, 공유 노트 world-map-1222.md, 사용자 "추천대로").
-- 하는 일: 함수 my_map_visits() 하나를 만든다. 부른 사람 자신이 다녀온 맵(맵 id)과 처음 들어간 때를 처음 간 차례로 돌려준다.
--   화면은 접속할 때 한 번 부르고, 대륙 지도에서 다녀온 맵만 그린다. 처음 들어간 때는 지금 화면에 쓰지 않는다.
--   표 player_map_visits(20261222700000_ai_talk_memory.sql)는 그대로 닫아 둔다(화면이 표를 직접 읽지 못하고, 남의 기록은 이 함수로도 못 읽음).
-- 표, 다른 함수, 정책, 설정은 바꾸지 않는다.
--
-- ⚠ 배포 순서: 20261222700000_ai_talk_memory.sql(이미 운영에 있음) → 이 파일 → 대륙 지도 화면 배포.
--   표 player_map_visits가 없으면 오류로 멈추고 아무것도 바뀌지 않는다. 지금 배포된 화면은 이 함수를 부르지 않아 미리 실행해도 달라지는 것이 없다.
-- ⚠ 되돌리기 어려운 것: 없다. 되돌리려면 drop function if exists public.my_map_visits();
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 9칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

create or replace function public.my_map_visits()
returns table (map text, first_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select v.map, v.first_at from public.player_map_visits v
  where v.player = auth.uid()
  order by v.first_at, v.map;
$$;

revoke all on function public.my_map_visits() from public, anon, authenticated;
grant execute on function public.my_map_visits() to authenticated;

notify pgrst, 'reload schema';

commit;

-- ───────── 확인: 9칸 모두 true ─────────
select
  -- 함수가 있고 자기 기록만 돌려준다(auth.uid()를 봄, 정의자 권한, search_path 비움)
  (select count(*) = 1 from pg_proc p where p.oid = to_regprocedure('public.my_map_visits()')
    and p.prosecdef and position('auth.uid()' in p.prosrc) > 0 and p.proconfig @> array['search_path=""']) as "함수_자기것만",
  -- 로그인한 사람만 부른다
  has_function_privilege('authenticated', 'public.my_map_visits()', 'execute') and not has_function_privilege('anon', 'public.my_map_visits()', 'execute') as "로그인만_부름",
  -- 방문 표는 그대로 닫혀 있다
  (select c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
    from pg_class c where c.oid = to_regclass('public.player_map_visits')) as "방문_표_닫힘",
  -- 기록을 남기는 함수(37)도 그대로다
  has_function_privilege('authenticated', 'public.note_map_visit(text)', 'execute') and not has_function_privilege('anon', 'public.note_map_visit(text)', 'execute') as "기록_함수_그대로",
  -- 권한 다섯 칸(docs/agent/workflow.md 3절)
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as "프로필_고칠_칸_넷",
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as "프로필_읽기만",
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as "프로필_밖에서_못_봄",
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as "열린_쓰기_없음",
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로";
