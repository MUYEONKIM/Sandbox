-- 농장 땅 값이 오르는 폭 줄이기(2026-12-04, 사용자 "농장 땅 사는 값 너무 배율이 높게 오르는데 줄여라.", 고른 값 1.03, 코드 세션 13).
-- n번째 땅 값: 5,000G × 1.03^(n−1)(전 1.08^(n−1), 20261115030000_big_gold.sql). 시작 값 5,000G는 그대로. 예: 40번째 15,835G(전 100,576G), 100번째 93,294G.
-- 화면 src/game/farm.ts landPrice와 같은 식이어야 한다. buy_plots(차례로 더함)·sell_plots(내 마지막 칸 값의 절반)는 이 함수를 불러서 그대로 따라 바뀐다.
-- 이미 산 땅과 낸 골드는 그대로이고 차액을 돌려주지 않는다(사용자). 되팔 때 돌려받는 값도 새 값의 절반이다.
--
-- ⚠ 배포 순서: 20261204000000_letters.sql → 20261204100000_tree_ornaments.sql → 20261204300000_plains_reserved_center.sql → 이 파일 → 화면 배포.
-- ⚠ 되돌리기 어려운 것: 없다. 함수 하나만 바꾸고 표의 줄은 건드리지 않는다. 되돌리려면 1.03을 1.08로 바꿔 다시 실행.
-- 다시 실행해도 된다. 함수 꼴(이름·인자·numeric 돌려줌)이 같아 create or replace가 권한(누구나 부름)을 그대로 둔다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 8칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     public.land_price(1) = 5000 and public.land_price(2) = 5150 as first_ok,
--     public.land_price(40) = 15835 and public.land_price(100) = 93294 as later_ok,
--     coalesce(has_function_privilege('anon', 'public.land_price(integer)', 'execute') and has_function_privilege('authenticated', 'public.land_price(integer)', 'execute'), false) as fn_grants,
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

create or replace function public.land_price(n integer) returns numeric
language sql immutable set search_path = ''
as $$
  select round(5000 * power(1.03::numeric, n - 1));
$$;
