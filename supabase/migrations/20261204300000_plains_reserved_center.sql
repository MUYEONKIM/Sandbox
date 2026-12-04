-- 시작마을 블록 금지 칸을 넓은 중앙 광장에 맞춤(2026-12-04, 디자인 세션 14 6판 xmas-final.json center4.always.plaza.wide.reserved 242칸, 코드 세션 13).
-- 사용자: "중앙은 중앙광장 느낌으로 둘것이다", "전체가 넓은 중앙광장 느낌이어도 좋다", "광장 정 중앙에 트리가 놓여지도록 한다"(6판 "이대로 진행").
-- 화면 src/game/campfire.ts CAMP_RESERVED와 같은 집합이다: 성 둘레 길 안쪽 (16~31, 16~31)의 둥근 네모 242칸.
--   일어나는 칸 (19, 24), 크리스마스 트리 (22~25, 22~25)·통나무·꾸미기 칸, 광장 등 (16, 24)·(24, 16), 우편함 (31, 21)과 앞 칸 (31, 22)가 모두 들어 있다.
--   예전 금지 칸(광장 원 32칸과 옛 일어나는 칸 (30, 23))도 모두 이 안에 있다. 크리스마스를 켜고 끌 때 다시 실행하지 않는다(늘 이 칸).
-- 20261204200000_plains_reserved_xmas.sql(3판 67칸)을 대신한다. 그 파일은 운영에서 실행하지 않아도 되고, 이미 실행했어도 이 파일이 덮어쓴다.
--
-- ⚠ 배포 순서: 20261204000000_letters.sql → 20261204100000_tree_ornaments.sql → 이 파일 → 화면 배포.
-- ⚠ 되돌리기 어려운 것: 없다. 함수 하나만 바꾸고 표의 줄은 건드리지 않는다. 이미 놓인 플레이어 블록은 지우지 않는다
--   (2026-12-04 운영 DB 읽기: 새 242칸 안에 (31, 28) rd_wall_glass_2 하나. 광장 위에 그대로 남고 그 칸에 새로 놓지 못할 뿐이다).
--   되돌리려면 20261128100000_village_campfire.sql의 plains_reserved 본문으로 다시 create or replace.
-- 다시 실행해도 된다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 9칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select count(*) from generate_series(0, 79) x, generate_series(0, 79) y where public.plains_reserved(x, y)) = 242 as count_ok,
--     public.plains_reserved(19, 24) and public.plains_reserved(24, 24) and public.plains_reserved(31, 22) and not public.plains_reserved(32, 21) and not public.plains_reserved(15, 24) as cells_ok,
--     coalesce(has_function_privilege('authenticated', 'public.plains_reserved(integer,integer)', 'execute')
--       and not has_function_privilege('anon', 'public.plains_reserved(integer,integer)', 'execute'), false) as fn_grants,
--     position('plains_reserved' in (select pg_get_expr(polwithcheck, polrelid) from pg_policy where polname = 'players place blocks' and polrelid = 'public.blocks'::regclass)) > 0 as policy_uses,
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

create or replace function public.plains_reserved(px integer, py integer) returns boolean
language sql immutable set search_path = ''
as $$
  select (py in (16, 17) and px between 17 and 30)
    or (py in (18, 19) and px between 16 and 30)
    or (py between 20 and 29 and px between 16 and 31)
    or (py = 30 and px between 17 and 30)
    or (py = 31 and px between 19 and 28);
$$;

revoke execute on function public.plains_reserved(integer, integer) from public, anon;
grant execute on function public.plains_reserved(integer, integer) to authenticated;
