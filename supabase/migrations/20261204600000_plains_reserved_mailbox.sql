-- 시작마을 블록 금지 칸에 아이티공간 정문 옆 우편함 칸 둘을 더함(2026-12-04, 사용자 "우체통 위치를 아이티공간 빌딩 출입구 옆으로 옮긴다", 디자인 세션 14 ★★8판 안 B, 코드 세션 13).
-- 화면 src/game/campfire.ts CAMP_RESERVED와 같은 집합이다: 넓은 중앙 광장 242칸(20261204300000과 같음) + 우편함 칸 (11, 15)·앞 칸 (12, 15) = 244칸(json center4.always.plaza.wide.reserved).
-- 옮긴 트리(25~28, 18~21)·통나무·꾸미기 칸은 광장 242칸 안이라 그대로다. 옛 우편함 자리 (31, 21)·(31, 22)도 광장 안이라 그대로 금지.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포(먼저 푸시하면 화면은 우편함 칸을 막는데 서버는 블록을 받아, 우편함 칸에 블록이 놓일 수 있다).
-- ⚠ 되돌리기 어려운 것: 없다. 함수 하나만 바꾸고 표의 줄은 건드리지 않는다(2026-12-04 운영 읽기: (11, 15)·(12, 15)에 블록 없음).
--   되돌리려면 20261204300000_plains_reserved_center.sql을 다시 실행.
-- 다시 실행해도 된다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 9칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select count(*) from generate_series(0, 79) x, generate_series(0, 79) y where public.plains_reserved(x, y)) = 244 as count_ok,
--     public.plains_reserved(11, 15) and public.plains_reserved(12, 15) and public.plains_reserved(19, 24) and public.plains_reserved(27, 20)
--       and not public.plains_reserved(11, 16) and not public.plains_reserved(13, 15) and not public.plains_reserved(32, 21) as cells_ok,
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
    or (py = 31 and px between 19 and 28)
    or (py = 15 and px in (11, 12));
$$;

revoke execute on function public.plains_reserved(integer, integer) from public, anon;
grant execute on function public.plains_reserved(integer, integer) to authenticated;
