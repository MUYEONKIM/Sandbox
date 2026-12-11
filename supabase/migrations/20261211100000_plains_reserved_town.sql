-- 시작마을 넓히기 5B(2026-12-11, 기획 TOWN_DECISIONS_1211, 코드 세션 33): 시작마을이 46×46에서 64×64가 되어(x·y 46~63을 더함)
-- 새 땅의 보행로·공공 자리(시장 골목·산책 공원·주택가 쉼터·정원·새 만남 광장)·행인 출입 끝·포탈 969칸을 블록 금지 칸에 더한다(사용자 결정 "ChatGPT 안 969칸").
-- 화면 src/game/townPlan.ts TOWN_RESERVED와 같은 집합이다. 예전 244칸(20261204600000과 같음)은 그대로이고, 합쳐 1213칸이다.
-- 아래 두 글자판의 '1'이 금지 칸이다: 동쪽 띠는 y 0~45 줄마다 x 46~63(18글자), 남쪽 띠는 y 46~63 줄마다 x 0~63(64글자).
-- 포탈 세 칸(농장 (63, 0), 전쟁터 (0, 63), 모험하기 (63, 63))도 들어 있다. 옛 포탈 자리 (45, 0)·(0, 45)·(45, 45)는 금지 칸이 아니다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포(먼저 푸시하면 화면은 64칸 마을을 보이는데 서버는 새 땅 보행로에도 블록을 받는다).
-- ⚠ 되돌리기 어려운 것: 없다. 함수 하나만 바꾸고 표의 줄은 건드리지 않는다(2026-12-11 운영 읽기: 시작마을 블록 130개 모두 x 1~44·y 1~41, 금지 칸 위 블록 0개).
--   되돌리려면 20261204600000_plains_reserved_mailbox.sql을 다시 실행.
-- 다시 실행해도 된다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 10칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select count(*) from generate_series(0, 99) x, generate_series(0, 99) y where public.plains_reserved(x, y)) = 1213 as count_ok,
--     (select count(*) from generate_series(0, 99) x, generate_series(0, 99) y where public.plains_reserved(x, y) is null) = 0 as never_null,
--     public.plains_reserved(11, 15) and public.plains_reserved(19, 24) and public.plains_reserved(63, 0) and public.plains_reserved(0, 63)
--       and public.plains_reserved(63, 63) and public.plains_reserved(49, 30) and public.plains_reserved(55, 12) and public.plains_reserved(13, 46)
--       and not public.plains_reserved(11, 16) and not public.plains_reserved(46, 0) and not public.plains_reserved(60, 5)
--       and not public.plains_reserved(12, 46) and not public.plains_reserved(45, 45) and not public.plains_reserved(64, 64) as cells_ok,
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
    or (py = 15 and px in (11, 12))
    -- 동쪽 띠 x 46~63 × y 0~45
    or (px between 46 and 63 and py between 0 and 45 and substr((array[
      '001111111111111111',
      '111111111111111111',
      '111111111111111111',
      '111110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110011111110000',
      '001110011111110000',
      '001110011111110000',
      '001111111111110000',
      '001111111111110000',
      '001111111111110000',
      '001110011111110000',
      '001110011111110000',
      '001110011111110000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '111111111111111111',
      '111111111111111111',
      '111111111111111111',
      '001110011111110000',
      '001110011111110000',
      '001110011111110000',
      '001111111111110000',
      '001111111111110000',
      '001111111111110000',
      '001110011111110000',
      '001110011111110000',
      '001110011111110000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '001110000000000000',
      '111110000000000000',
      '111110000000000000',
      '111110000000000000'
    ])[py + 1], px - 45, 1) = '1')
    -- 남쪽 띠 x 0~63 × y 46~63
    or (px between 0 and 63 and py between 46 and 63 and substr((array[
      '0000000000000111000000000000000111000000001110001110000000000000',
      '0000000000000111000000000000000111000000001110001110000000000000',
      '1111111111111111111111111111111111111111111111111111111111111111',
      '1111111111111111111111111111111111111111111111111111111111111111',
      '1111111111111111111111111111111111111111111111111111111111111111',
      '1110000000111100000000001000000011100000001000001110001110000111',
      '1110000000111100000000001000000011100000001000001110001110000111',
      '1110000000111100000000001000000011100000001000001110111111111111',
      '1110000011111111110000001000011111111111001000001110111111111111',
      '1110000011111111110000001000011111111111001000001110111111111111',
      '1110000011111111110000001000011111111111001000001110111111111111',
      '1110000011111111110000001000011111111111001000001110111111111111',
      '1110000011111111110000001000011111111111001000001110111111111111',
      '1110000011111111110000001000011111111111001000001110111111111111',
      '1110000000100000000000001000000000000000001000001110111111111111',
      '1110000000100000000000001000000000000000001000001110111111111111',
      '1110000000100000000000001000000000000000001000001110000000000111',
      '1110000000100000000000001000000000000000001000001110000000000111'
    ])[py - 45], px + 1, 1) = '1');
$$;

revoke execute on function public.plains_reserved(integer, integer) from public, anon;
grant execute on function public.plains_reserved(integer, integer) to authenticated;
