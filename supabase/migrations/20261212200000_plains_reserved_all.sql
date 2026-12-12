-- 시작마을 블록 금지 칸을 64×64 전부로 바꾼다(2026-12-12 fix2, 사용자 "마을의 빈공간들도 이쁘게 꾸며줘. 굳이 사용자가 꾸미기 위해서 빈공간으로 놔둘 필요없다").
--   B2(20261212100000)에서 자유로 남긴 빈터 여덟 곳 303칸을 화단·소품으로 꾸며 금지 칸이 된다. 금지 3793칸 → 4096칸, 자유 303칸 → 0칸.
--   화면 쪽 금지 칸(src/game/townPlan.ts TOWN_RESERVED, map.ts가 씀)도 같다(지도에 '.' 칸이 없어 64×64 전부).
--   0~63 밖은 지금처럼 false다.
-- 이미 놓인 블록은 그대로 두고 지울 수도 있다(지우기 정책 'players remove blocks'는 plains_reserved를 보지 않는다).
--   2026-12-12 운영 읽기: 시작마을 블록 32개, 모두 예전 땅(빈터 위 블록 0개). 이 파일은 블록 줄을 건드리지 않는다.
-- 함수 이름·인자·성질(language sql, immutable, security invoker, search_path '')과 권한(authenticated·service_role 실행, anon·public 없음)은 그대로다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포(docs/agent/workflow.md 3절). 그 사이에는 예전 화면이 빈터에 블록을 놓으려 해도 서버가 거절한다.
-- ⚠ 되돌리기 어려운 것: 없다. 함수 하나만 바꾼다. 되돌리려면 20261212100000_plains_reserved_b2.sql을 다시 실행.
-- 다시 실행해도 된다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 12칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select l.lanname = 'sql' and p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""']
--       and pg_get_userbyid(p.proowner) = 'postgres' and pg_get_function_result(p.oid) = 'boolean'
--      from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.plains_reserved(integer,integer)'::regprocedure) as fn_attrs,
--     coalesce(has_function_privilege('authenticated', 'public.plains_reserved(integer,integer)', 'execute')
--       and has_function_privilege('service_role', 'public.plains_reserved(integer,integer)', 'execute')
--       and not has_function_privilege('anon', 'public.plains_reserved(integer,integer)', 'execute'), false) as fn_grants,
--     (select count(*) from generate_series(0, 63) x, generate_series(0, 63) y where public.plains_reserved(x, y)) = 4096 as count_4096,
--     not exists (select 1 from generate_series(-1, 99) x, generate_series(-1, 99) y
--       where (x not between 0 and 63 or y not between 0 and 63) and public.plains_reserved(x, y) is distinct from false) as outside_false,
--     public.plains_reserved(53, 3) and public.plains_reserved(60, 5) and public.plains_reserved(2, 53) and public.plains_reserved(0, 0)
--       and public.plains_reserved(63, 63) and not public.plains_reserved(64, 64) and not public.plains_reserved(-1, 0) as cells_ok,
--     position('plains_reserved' in (select pg_get_expr(polwithcheck, polrelid) from pg_policy where polname = 'players place blocks' and polrelid = 'public.blocks'::regclass)) > 0 as policy_uses,
--     (select count(*) from public.blocks where map = 'plains') = 32 as plains_blocks_32,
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
--   칸 뜻: fn_attrs 함수 성질이 그대로, fn_grants 실행 권한(authenticated·service_role만), count_4096 금지 칸 수,
--     outside_false 0~63 밖은 금지 아님, cells_ok 예전 빈터 (53, 3)·(60, 5)·(2, 53)과 귀퉁이 금지·밖 (64, 64)·(-1, 0) 아님,
--     policy_uses 넣기 정책이 이 함수를 씀,
--     plains_blocks_32 시작마을 블록 수가 2026-12-12 읽은 32개 그대로(이 파일은 줄을 건드리지 않는다. 다르면 그 사이 누가 놓거나 지웠는지 블록 목록으로 본다).

create or replace function public.plains_reserved(px integer, py integer) returns boolean
language sql immutable set search_path = ''
as $$
  -- 시작마을 64×64 전부 금지(2026-12-12 fix2, 빈터 여덟 곳도 꾸밈)
  select px between 0 and 63 and py between 0 and 63;
$$;

revoke execute on function public.plains_reserved(integer, integer) from public, anon;
grant execute on function public.plains_reserved(integer, integer) to authenticated;
