-- 시작마을 증권거래소를 정원 위쪽으로 옮기고 단독주택 10채를 놓은 데 맞춰 시작마을 판 세 개를 다시 쓰고, 집 안 공격을 막는다(2026-12-18).
--   요청(PM 전달 사용자): "증권거래소가 위의 노동청과 아이티공간 건물을 묘하게 가리는것이 마음에 안드는것이다. 더 내린다.
--   그리고 마을 아래쪽에는 집을 왠만하면 두지 않는다. 공원 섹션으로 자리잡을것이다." 자리는 사용자가 사진을 보고 골랐다("가: 정원 위쪽").
--   앞서 쓴 두 칸 내린 안(20261218500000_plains_exchange_move.sql)과 집 11채 안은 운영에 실행하지 않았고 이 파일이 둘을 대신한다.
--   증권거래소 6×6 (14,12) → (26,31), 문 앞 칸 (16,18) → (28,37). 문 앞에서 남쪽 큰길까지 x26~29·y37을 광장 돌로 깐다.
--   단독주택 10채(왼쪽 위 칸): 1 (18,45) 2 (19,36) 3 (11,46) 4 (42,17) 5 (53,23) 6 (57,3) 7 (5,44) 8 (27,12) 9 (52,9) 10 (17,15). 6·7·9는 3×2, 나머지 3×3.
--   마을 아래쪽 절반(나중 공원 자리)에는 집을 두지 않았다. 집 10은 옛 증권거래소 자리다. 자리·채 수·뺀 장식은 코드 세션이 정했다.
--   새 건물 칸의 정원 꽃밭(울타리 한 줄 13칸, 꽃밭 둘, 관목 여섯)과 집 칸·문 앞의 장식 8개를 빼고, 장식 10개를 옆으로 옮겼다.
--   1. plains_reserved(블록 금지 칸): 지금 운영 판에서 금지 1275 → 1470칸(새로 금지 233칸, 새로 자유 38칸).
--      새로 금지: 집 칸, 집·증권거래소 문 앞 통로, 블록이 새 문을 덮는 칸, 증권거래소 새 자리(옛 자리는 자유).
--   2. plains_decor_code(장식 칸 판): 건물 '#' 378 → 459칸, 지울 수 있는 장식 조각 451 → 422개(장식 칸 463, 지우면 풀리는 칸 457, 계속 막는 칸 6).
--   3. plains_floor_code(깔린 바닥 판): 39칸 글자가 바뀜(건물·집 밑은 잔디, 문 앞 길은 광장 돌·이어지는 길과 같은 바닥). 지울 수 있는 바닥 2157 → 2138칸.
--   4. hit_player: 단독주택 맵(id가 home으로 시작) 안에서 공격하지 않는다(맨 아래 do 덩어리).
--   화면 쪽 판(src/game/townPlan.ts RESERVED_ROWS·DECOR_ROWS·FLOOR_ROWS)과 같다.
-- 지운 장식·바닥 줄(town_decor_removed·town_floor_removed)은 칸 (x, y)으로 적혀 있다.
--   2026-12-18 운영 읽기: 시작마을 장식 14줄·바닥 78줄. 모두 그 칸 글자가 그대로라 뜻이 바뀌지 않는다. 줄을 옮기거나 지우지 않는다.
--   시작마을 블록 76개: 새 증권거래소·집·문 앞 통로·새로 금지되는 칸 위에는 없다. (1,41)·(7,24) 가로등 블록 둘은 지금 판에서도 금지 칸 위라 그대로다.
--   이 파일은 블록 줄을 건드리지 않는다.
-- 판 함수 세 개의 이름·인자·성질(language sql, immutable, security invoker, search_path '')과 권한(authenticated 실행, anon·public 없음)은 그대로다.
--   hit_player는 지금 정의를 그대로 다시 만들어 성질·주인·권한이 그대로다. 표·정책·Realtime은 건드리지 않는다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포(docs/agent/workflow.md 3절). 그 사이 예전 화면은 증권거래소를 옛 자리에, 집 자리를 빈 땅으로 보지만,
--   새 칸에 블록을 놓거나 바닥을 지우려 하면 서버가 거절할 뿐 깨지지 않는다(옛 증권거래소 자리는 새 판에서 집 10 칸이라 대부분 그대로 금지).
-- ⚠ 되돌리기 어려운 것: 이 파일 자체는 없다(판 함수 셋은 20261213000000_plains_reserved_portals.sql의 plains_reserved와
--   20261213100000_town_decor_removed.sql의 plains_decor_code·plains_floor_code를 다시 실행, hit_player는 더한 home 조건을 빼서 다시 만들면 된다).
--   다만 실행한 뒤 사람들이 놓은 블록·지운 줄은 되돌려도 남는다.
-- 다시 실행해도 된다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 16칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select count(*) = 3 and bool_and(l.lanname = 'sql' and p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""']
--       and pg_get_userbyid(p.proowner) = 'postgres' and has_function_privilege('authenticated', p.oid, 'execute')
--       and not has_function_privilege('anon', p.oid, 'execute'))
--      from pg_proc p join pg_language l on l.oid = p.prolang
--      where p.oid in ('public.plains_reserved(integer,integer)'::regprocedure, 'public.plains_decor_code(integer,integer)'::regprocedure,
--        'public.plains_floor_code(integer,integer)'::regprocedure)) as fn_attrs,
--     (select md5(string_agg(case when public.plains_reserved(x, y) then '1' else '0' end, '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = '46c3e37a64eb20e9417091c5985f0f08' and (select count(*) from generate_series(0, 63) x, generate_series(0, 63) y where public.plains_reserved(x, y)) = 1470
--       and not public.plains_reserved(64, 64) and not public.plains_reserved(-1, 0) as reserved_board_match,
--     (select md5(string_agg(public.plains_decor_code(x, y), '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = 'babc7699e9b1cbf4a9793c9e0cbee13e' as decor_board_match,
--     (select md5(string_agg(public.plains_floor_code(x, y), '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = 'cc7a874f967b2bc5c0ad354ed53cebb2' as floor_board_match,
--     public.plains_reserved(28, 33) and public.plains_decor_code(28, 33) = '#' and public.plains_decor_code(28, 36) = '#'
--       and public.plains_reserved(28, 37) and public.plains_decor_code(28, 37) = '0' and public.plains_floor_code(28, 37) = 'P' and public.plains_floor_code(26, 37) = 'P'
--       and not public.plains_reserved(14, 12) and public.plains_decor_code(14, 12) = '0'
--       and public.plains_decor_code(33, 30) = 'a' and public.plains_decor_code(27, 41) = 'a'
--       and not public.plains_reserved(32, 31) and public.plains_floor_code(32, 31) = 'P' as exchange_cells_ok,
--     public.plains_reserved(19, 46) and public.plains_decor_code(19, 46) = '#' and public.plains_floor_code(19, 46) = 'g'
--       and public.plains_reserved(19, 48) and public.plains_decor_code(19, 48) = '0' and public.plains_decor_code(58, 3) = '#'
--       and public.plains_decor_code(28, 13) = '#' and public.plains_decor_code(53, 10) = '#' and public.plains_decor_code(18, 16) = '#'
--       and public.plains_reserved(18, 18) and public.plains_floor_code(18, 18) = 'P' and public.plains_floor_code(30, 15) = 'P' and public.plains_floor_code(22, 37) = 'T'
--       and public.plains_floor_code(45, 18) = 'S' and not public.plains_reserved(52, 40) and public.plains_decor_code(30, 54) = '0'
--       and public.plains_decor_code(51, 38) = 'a' as house_cells_ok,
--     position('left(attacker.map, 4) = ''home''' in pg_get_functiondef('public.hit_player(uuid,text,bigint,bigint,integer)'::regprocedure)) > 0 as hit_home_safe,
--     (select position('plains_reserved' in e) > 0 and position('plains_decor_freed' in e) > 0 and position('plains_cell_open' in e) > 0
--      from (select pg_get_expr(polwithcheck, polrelid) as e from pg_policy where polrelid = 'public.blocks'::regclass and polname = 'players place blocks') as p) as policy_uses,
--     not exists (select 1 from public.town_decor_removed where map = 'plains' and public.plains_decor_code(x, y) not in ('a', 'A')) as decor_rows_still_anchor,
--     not exists (select 1 from public.town_floor_removed where map = 'plains' and public.plains_floor_code(x, y) not in ('T', 'S', 'P', 'd', 'f')) as floor_rows_still_floor,
--     not exists (select 1 from public.blocks where map = 'plains' and public.plains_decor_code(x, y) = '#') as no_block_in_buildings,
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
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
--       = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
--   칸 뜻: fn_attrs 세 판 함수 성질·실행 권한(authenticated만), reserved_board_match·decor_board_match·floor_board_match 64×64 모든 칸이 화면 판과 같음(md5, 금지 1470칸, 맵 밖 금지 아님),
--     exchange_cells_ok 새 증권거래소 칸 (28,33)·문 칸 (28,36) 금지·'#', 새 문 앞 (28,37) 금지·장식 아님·광장 돌, 문 앞 길 (26,37) 광장 돌, 옛 자리 (14,12) 자유·'0',
--       옮긴 크리스마스 장식 (33,30)·관목 띠 (27,41) 'a', 새 건물 옆 끊긴 길이던 (32,31) 자유·광장 돌,
--     house_cells_ok 단독주택 1 칸 (19,46) 금지·'#'·잔디와 문 앞 (19,48) 금지·장식 아님, 단독주택 6 (58,3)·8 (28,13)·9 (53,10)·10 (18,16) '#',
--       단독주택 10 문 앞 (18,18) 금지·광장 돌, 단독주택 8 문 앞에서 광장 길로 내려가는 통로 (30,15) 광장 돌, 단독주택 2 문 앞 길 (22,37) 보도블록, 단독주택 4 문 앞 (45,18) 판석,
--       아래쪽에 두려던 집 자리 (52,40) 자유·(30,54) 장식 아님, 공원 벤치 (51,38) 제자리 'a',
--     hit_home_safe 집 안 공격 금지, policy_uses 블록 넣기 정책이 세 함수를 그대로 씀, decor_rows_still_anchor 지운 장식 줄이 모두 그대로 장식 왼쪽 위 칸을 가리킴,
--     floor_rows_still_floor 지운 바닥 줄이 모두 그대로 지울 수 있는 바닥 칸을 가리킴, no_block_in_buildings 건물 칸('#')에 블록 없음
--       (false면 실행 사이에 누가 놓은 것: 그 블록 줄을 먼저 보고 PM에게 알린다).

create or replace function public.plains_reserved(px integer, py integer) returns boolean
language sql immutable set search_path = ''
as $$
  -- 시작마을 금지 칸 판(2026-12-18, 증권거래소 정원 위쪽·단독주택 10채): y 0~63 줄마다 x 0~63(64글자), '1'이 금지 칸
  select px between 0 and 63 and py between 0 and 63 and substr((array[
      '0001111111110000000000011111000000000000000000000000000000000011',
      '0001111111110000000000011100000000000000000111000000000000000001',
      '0001111111110111111111111111110000000000000100000000000000000000',
      '0101111101000011111111111111110000000011100000000000000001110000',
      '0000000001100001111111111011110000000111100001100000011101110110',
      '0000000001000001111111111011111110000111100000100000010001110100',
      '0100000000100001111111111011101000000111101000000000000011111100',
      '0000000001001111111111111111110000000111101100000000000001110000',
      '0100000011010000000111100011100000000111100000000000000101110000',
      '0000000000011001111111100011111000011111100000000000111000000000',
      '0011111110101111100011101000010000001111100000000000111000000000',
      '1111111111100000010011100000000100010011100000000000111000000010',
      '1111111111101100000011100101111111000011100011000001111100110011',
      '1111111111101100000011100111111111000011100011000000111111100000',
      '1111111111101100000000000001111111000011100000000000111000000000',
      '1111111111111100011100011111110101100000110000000000100000000000',
      '1111111111111111111100000000110101100000100000100110000000000110',
      '1111111111111111111100000000000000000000101111111110000000000100',
      '1111111111101111111100000110000010000000001111111000000000000000',
      '1111111111100000111110000000000001000000001111111000000000000000',
      '1111111111100000011100000000000000000000000000100000000000000000',
      '1111111111100000011110000011111000001110000111000000011000111000',
      '0000110000000000000010000011110000000000001111110000010000100000',
      '0000010001001000000011000011111001100000001111110000011100000011',
      '0001111101100000001111110111111000000011111111110000011100000011',
      '1111111100000011001111111001100000000011111111110000011101111111',
      '1111111111100000001111111000000000000011111111110000011101111111',
      '1111111111100000011100111000000000000011111111110000111111111111',
      '1111111111100000010000000000000001100011111111110000011100001111',
      '0001100000000000000000000000000000000011111111110000011111111111',
      '0100111100000000000000000000000011100011111111110001111111110100',
      '0110111100000000000000000011111100100011111111110000000001111110',
      '1100111100000000000000000011111100000000000111110000011011111100',
      '1101111111000000000000000011111100000000000011100001011011000000',
      '1100111000000000000000000011111100000000000011110000000011000000',
      '0001111100000011000001110011111100000000000000010000000000000010',
      '0110111000110010000111111111111100000111101000010000000000000001',
      '0101111000100010000111111101110000000111111111110000000000000010',
      '1100000000000000000111111111111000000111111111100001100000000000',
      '1111000000011100000000010001110000000111111111100000000000000000',
      '1111000000010000000000000001110000000000001000000000000100100100',
      '1111000110000000000000000001110000000000000000000000100111111100',
      '0000000110000011100000000000000000000000000000000000010101101100',
      '0000000000000010000000000000000111000000000000000000001101100100',
      '0000011100000000000000000001111111000000000000000000000101110100',
      '0001111100111100001110000001111111000000000000000000000000000000',
      '0000011110011100001110000001000111000000000000000000000001001100',
      '0000111111011100001110000001000001000000000000000000111111111111',
      '0000011100011100001110000000000000000000000000000000000001111111',
      '0000011100011100011111000000000000000000000000000100000001111111',
      '0000000000111110001110000000000000000000000000000110000000001111',
      '0000000000011100001110000000000000000000000000000110000000000111',
      '0000000000011100000000000000000000000000000000000100000000011000',
      '0111110000000001000000000000000010000000100001000000000000011000',
      '0111100000011111100000000000000000000000110111000000000001111111',
      '0111100000000111101111100000000000000000111111000000000000000000',
      '0001100000011001101111100000000011000110111111100000100000000000',
      '0111100000111111100111100000001100000011101100100000100101100000',
      '0111100100111011101100000000000000000000000000100000100001100000',
      '0111100110111000011111100000000000000011000000000000100000000001',
      '0000000001111000000111111110011100000000011100100000100001101101',
      '0000000011111000000111111100000000000000011100000000011100000000',
      '0000000011111000000000011100000000000000011100000000000000000000',
      '0000000011111000000000011100000101000000011100000000010000000000'
  ])[py + 1], px + 1, 1) = '1';
$$;

revoke execute on function public.plains_reserved(integer, integer) from public, anon;
grant execute on function public.plains_reserved(integer, integer) to authenticated;

-- 장식 칸 판(2026-12-18): y 0~63 줄마다 x 0~63(64글자). 화면 townPlan.ts DECOR_ROWS와 같다.
create or replace function public.plains_decor_code(px integer, py integer) returns text
language sql immutable set search_path = ''
as $$
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      '000a####000000000000000000a00000000000000000000000000000000000aa',
      '000a####00000000000000000000000000000000000abc00000000000000000a',
      '000a####00000aaa0########0####0000000000000a00000000000000000000',
      '0a0a####000000aaa########0####00000000aaa0000000000000000###0000',
      '000000000ab0000aa########0####0000000aaaa0000aa000000aaa0###0aa0',
      '000000000a00000aa########0####abc0000####00000a000000d0000000d00',
      '0a00000000a0000aa########00000a000000####0a000000000000000000a00',
      '000000000a00aba0a########000000000000####0aa00000000000000000000',
      '0a000000ab0a0000000000000000000000000####00000000000000a00000000',
      '00000000000aa00aaaB0000000000ab0000ab000000000000000###000000000',
      '00aaaaaaa0a0aaaaa0000000a0000a0000000000000000000000###000000000',
      '###########000000a00000000000000000a00000000000000000000000000a0',
      '###########0ab00000000000a0###00000000000000ab000000000000a000aa',
      '###########0de00000000000aa###00000000000000aa000000000a0a000000',
      '###########0Aa0000000000000###0000000000000000000000000000000000',
      '###########000000###0000aaa0aa000ab00000aa0000000000a00000000000',
      '###########000000###00000000a00a0aa00000d00000000aa0000000000aa0',
      '###########000000###00000000000000000000a0###0000da0000000000a00',
      '###########00000000000000aa00000a000000000###0000000000000000000',
      '###########0000000000000000000000a00000000###0000000000000000000',
      '###########0000000A000000000000000000000000000000000000000000000',
      '###########000000000a00000####000000aaa00000000000000aa000aaa000',
      '0000aa00000000000000a00000####00000000000000000000000d0000d00000',
      '00000a000a00a0000000a00000####000a0000000000#00000000###000000ab',
      '000000000aa000000000000000####00000000######0#0000000###000000aa',
      'a####000000000a0000#000000000000000000######000000000###00000000',
      'a#####00000000000000000000000000000000######00000000000000000000',
      'a####000000000000aab000000000000000000######0000000000000000000#',
      'a####000000000000a000000000000000a0000######00000000000000000000',
      '000a0000000000000000000000000000000000#######00000000000aaab0A00',
      '0a00####000000000000000000000000aaa000######0#000000aaa0aade0a00',
      '0aa0####000000000000000000######00a000######0000000000000aaaaaa0',
      '##00####000000000000000000######000000000000000000000a00aaaaaa00',
      '##00####a00000000000000000######0000000000000000000a0a00a0000000',
      'a0000000000000000000000000######000000000000000a00000000a0000000',
      '000A0000000000ab00000aa000######000000000000000a00000000000000a0',
      '0aa0000000aa00a0000###0000######00000####000000a000000000000000a',
      '0a0a000000a000a0000###000000000000000####000000a00000000000000a0',
      'a000000000000000000###000000000000000####0000000000a000000000000',
      '00000000000aba00000000000000000000000####00000000000000000000000',
      '00000000000a0000000000000000000000000000000000000000000a00a00a00',
      '0000000ab000000000000000000aaa0000000000000000000000a00aaaaaaa00',
      '0000000aa00000aba000000000000000000000000000000000000a0a0ab0aa00',
      '00000000000000a0000000000000000aaa00000000000000000000aa0de00a00',
      '00000###0000000000000000000aaaaaaa000000000000000000000a0aaa0a00',
      '000aa###00abaa0000###000000aaaaaba000000000000000000000000000000',
      '00000000a00###0000###000000a000aba00000000000000000000000a00aa00',
      '000000000a0###0000###000000a00000a0000000000000000000aaa00000000',
      '00000000000###00000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000000000000000000000000a0000000000000#',
      '0000000000000000000000000000000000000000000000000a00000000000000',
      '0000000000000000000000000000000000000000000000000a00000000000000',
      '0000000000000000000000000000000000000000000000000a000000000aa000',
      '0aaaaa000000000a0000000000000000a0000000a0000a0000000000000da000',
      '0aaaa000000a0aaaa00000000000000000000000aa0aaa00000000000a00aaa0',
      '0aaaa00000000aaaa0aaaaa00000000000000000aababa000000000000000000',
      '000aa000000a000aa0aaaaa000000000a0000a00aaaaaaa00000000000000000',
      '0aaaa000000A0aaaa00aaaa0000000a0000000aba0aa00a00000a00a0a000000',
      '0aaaa00a000000aaa0aa00000000000000000000000000a00000a0000a000000',
      '0aaaa00aa00000000aaaaaa000000000000000ab000000000000a0000000000a',
      '0000000000000000000aaaa000a00aaa00000000000000a0000000000a00aa0a',
      '0000000000000000000aaaa000000000000000000000000000000aa000000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000#00000000000000000000a0a0000000000000000000a0000000000'
  ])[py + 1], px + 1, 1) else '0' end;
$$;

-- 깔린 바닥 판(2026-12-18): y 0~63 줄마다 x 0~63(64글자). 화면 townPlan.ts FLOOR_ROWS와 같다. 맵 밖은 'g'(지울 것 없음).
create or replace function public.plains_floor_code(px integer, py integer) returns text
language sql immutable set search_path = ''
as $$
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggffffggSSSSSSSSSSSSSSSS',
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggffffgSSSSSSSSSSSSSSSSS',
      'ggggggggTTTgggggggggggTTgTTgggggggggggggggfffggSSSSSSSSSSSSSSSSS',
      'ggggggggggggggffggggggTTgTTgggggggggggggggffgggSSSSSgggggggggSSg',
      'ggggggggggggggffggggggTTgTTgggffffgggggggggggggSSSSSgggggggggggg',
      'ggggggggggggggffgggggggggTTgggffffgggggggggggggSSSSSSdggggdSgggg',
      'ggggggggggggggffgggggggggTTTTfffffgggggggggggggSSSSSSdggggdSgggg',
      'ggggggggggggggfggggggggggTTTTgffggggggggggggggSSSSSSSddddddSSSgg',
      'ggggggggggggggggffffTTTTgTTTggggggfffgggggSSSSSSSSSSggggSSSSSSSg',
      'ggggggggggggggggffffTTTTTTTgffffggffffSSSSSSSSSSSSSggggggSSSSSSg',
      'ggggggggggggggggfffgTTTTgTTgffffggfffSSSSSSSSSSSSSSgggggSSSSSSgg',
      'gggggggggggggggggffgTTTggffgfgfgggffgSSSSSggggSSSSSSSSSSSSSSSggg',
      'ggggggggggggggggggggTTTgfffgggggggfgggSSSggggggSSSSSSSSSSSSSgggg',
      'ggggggggggggggggggggggTTfffgggffffgSSSSSSggggggSSSSSSSSSSSSSgggg',
      'ggggggggggggggggggggggTTfffgggPffggSgggggggggggSSSSSSSSSSSSSSSSg',
      'ggggggggggggTTggggggggPPggggggPggggSgggggggggggSSSSSSSSSSSSSSSSS',
      'gggggggggggTTTggggggggPPggggggPggggSgggggggggggSSSSSSSSSSSSSSSSS',
      'gggggggggggTTTgggggggPPPPPPPPPPPPPSSggggggggggSSSSSSSSSSSSSSSSSS',
      'ggggggggggggTTTTTTPPPPPPPPPPPPPPPPPggggggggggSSSSSSSSSggSSSSggSS',
      'ggggggggggggTTTTTTPPPPPPPPPPPPPPPPPgggggggggggSSSSSSSggggSSgggSS',
      'ggggggggggggTTTTTTgggPPPPPPPPPPPPPPggggggggggggSSSSSgggggggggSSS',
      'ggggggggggggTTTTTggggPPPPPPPPPPPPPPggggggggggggSSSSSgggggggggSSg',
      'gggggggggggTTTTggggggPPPPPPPPPPPPPPggggggggggggSSSSSSggggggggSgg',
      'gggggggggggTTTTggggggPPPPPPPPPPPPPPggggggggggggSSSSSSggggggggggg',
      'gggggggggggTTTTgggggPPPPPPPPPPPPPPPggggggggggSSSSSSSSggggggggggg',
      'gggggggggggTTTTgggggPPPPPPPPPPPPPPPgggggggggSSSSSSSSSggggggggggg',
      'gggggTTTTTTTTTggggggPPPPPPPPPPPPPPPgggggggggmSSSSSSSSSSSSSSSSSSg',
      'gggggTTTTTTTTggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'ggggggTTTTTggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'ggggggggTTTggggggggggPPPPPPPPPPPPPPggggggggggSSSSSSgggggggfffggg',
      'ggggggggTTTggggggggggPPPPPPPPPPPPPPggggggggggSSSSSSgggggggfffggg',
      'ggggggggTTTgggggggggggPPPPggggggPPgfgfggggggSSSSSSSgggggggfffggg',
      'gTTgTTggTTTggggggggggggTTTggggggggffffggfffgSSSSSSSgggdggggggggg',
      'gTTTTTgggTTgggggggggggggTTggggggggffffggfffgSSSSSSSdggdggdgggggg',
      'TTTTTTTggTTgggggggggggggTTggggggfggfffggfffgggggSSSdddddgdgggggg',
      'TTTTTTTTTTggggggggggggggTTggggggffggggggfffgggggSSSdgdddddggffff',
      'gggTTTTTTgggggggggggggggTTggggggffggggggggggggggSSSggdddddggffff',
      'ggggTTTTggggggggggggggTTTTPPPPgfffgggggggggSSSggSSSggdggggggffff',
      'ggggggggggggggggggggggggTTgggggggggggggggSSSSSSSSSSdgdgggggggfff',
      'ggggggggggggggggggggggggTTgffffgggggggggggSSSSggSSSddddddddddddd',
      'TgggggggggggggggggggggggTTgffffgggggggggggggggggSSSdgggggggggggg',
      'TggggggggggggggggggggfffTTgffffgggggggggggggffffSSSgggggggggggff',
      'TTgggggggggggggggggggfffTTggfffgggggggggggggffffSSSgggggfffffgff',
      'TTgggggggggggggggggggfffTTggggggggggggggggggffffSSSgggggfffffgff',
      'TTggggggggggggggggggggggTTggggggggggggffffggffffSSSdggggffffggff',
      'TTggggggggggggggggggggggTTggggfffgggggffffggfffgSSSddddddddddddf',
      'TgggggTffffgggffffgggggTTTggggfffgggggffffgggggSSSSdddgggggddddd',
      'TgggTTTffffgggffffgggggTTTTgggfffgggggfffgggggSSSSSSSSgggggSSSSS',
      'TTTTTTTTTTTgggTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTgggfffdddggfffggggTTggSggggggddddddgggggggSSSSSSSSSSSSSSSSS',
      'TgffggggfffgdgggffffgggTTggTggffffddddgggffffggSSSSSSSSSSSSSSSSS',
      'TgffggggfffgdffgfffggggTTggTggffffdggggggffffggSSSSSSSSSSSSSSSSS',
      'TgffggggfffgdffgfffgfffTTggTggfffddggfgfgggggggSSSSSSSSSSSSSSSSS',
      'TgffggfffffgdgggggggfffTTggTggfgdddggffffggggggSSSSSSSSSSSSSSSSS',
      'TgffggfffffffffgfffggggTTggTggggddddgffffggggggSSSSSSSSSSSSSSSSS',
      'TgggTTfffffffTTgfffgffTTTggTffffddddgffffgggggSSSSSSSSSSSSSSSSSS',
      'TTffTTffTTTTTTTgfffgffTTTTggffffdddddddffgggggSSSSSSSSSSSSSSSSSS',
      'TTffTTgTTTTTTTTTggggggTTTTggffffddddddddgdSgggSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTgggggggdddddddddSSSSSSSSSSSSSSSSSSSSSS',
      'TTTTTTTTTTTTTTTTTTTTTTTTTggggggggggggggggdSSSSSSSSSSSSSSSSSSSSSS'
  ])[py + 1], px + 1, 1) else 'g' end;
$$;

revoke execute on function public.plains_decor_code(integer, integer) from public, anon;
grant execute on function public.plains_decor_code(integer, integer) to authenticated;
revoke execute on function public.plains_floor_code(integer, integer) from public, anon;
grant execute on function public.plains_floor_code(integer, integer) to authenticated;

-- 단독주택(home1~home10) 안에서도 공격하지 않는다: hit_player의 공격 금지 줄 "left(attacker.map, 5) = 'villa'" 뒤에 home을 더한다.
--   운영 hit_player는 저장소의 마지막 정의와 다르다(2026-12-18 운영 읽기). 그래서 몸 전체를 새로 쓰지 않고, 지금 정의를 읽어 그 한 줄만 바꿔 다시 만든다.
--   이미 'home'이 들어 있으면 아무것도 하지 않는다. villa 줄을 못 찾으면 멈춘다(파일 전체가 실행되지 않음).
do $patch$
declare
  def text := pg_get_functiondef('public.hit_player(uuid,text,bigint,bigint,integer)'::regprocedure);
  villa constant text := 'or left(attacker.map, 5) = ''villa'' then';
begin
  if position('left(attacker.map, 4) = ''home''' in def) > 0 then
    return;
  end if;
  if position(villa in def) = 0 then
    raise exception 'hit_player: villa line not found';
  end if;
  execute replace(def, villa, 'or left(attacker.map, 5) = ''villa'' or left(attacker.map, 4) = ''home'' then');
end
$patch$;
