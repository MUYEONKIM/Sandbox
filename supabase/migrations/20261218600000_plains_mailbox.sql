-- 시작마을 우체통을 (19, 25) → (15, 22)로 옮긴 데 맞춰 시작마을 판 세 개를 다시 쓴다(2026-12-18).
--   요청(PM 전달 사용자): "우체통 위로 3칸 좌상 대각선으로 1칸". 같은 날 옮긴 증권거래소가 기본 보기에서 우체통을 가려서다.
--   앞 칸은 (15, 23)이고 큰길 (14, 23)에 바로 붙는다(코드 세션이 정함).
--   1. plains_reserved(블록 금지 칸): 1470 → 1472칸(새로 금지 16칸: 새 우체통과 앞 통로 x14~16·y21~26 가운데 이미 금지이던 (14, 25)·(15, 25)를 뺀 칸,
--      새로 자유 14칸: 옛 우체통 (19, 25)과 앞 통로 x18~23·y24~26).
--   2. plains_decor_code(장식 칸 판): 세 칸. (15, 22) '0' → '#', (19, 25) '#' → '0', 벤치 (14, 25) 'a' → 'A'(지울 수 있지만 지워도 새 우체통 앞 통로라 블록은 못 놓음).
--   3. plains_floor_code(깔린 바닥 판): 한 칸. 앞 칸 (15, 23) 'g' → 'T'(보도블록). 지울 수 있는 바닥 2138 → 2139칸.
--   화면 쪽 판(src/game/townPlan.ts RESERVED_ROWS·DECOR_ROWS·FLOOR_ROWS)과 같다.
-- 2026-12-18 운영 읽기: 새 우체통·앞 칸·새로 금지되는 칸에 블록·지운 장식·지운 바닥 없음. 옛 앞 통로 쪽에 사용자가 놓은 바닥 타일((21~22, 25~30))과 지운 바닥은 그대로 남는다.
--   이 파일은 표 줄(blocks·town_decor_removed·town_floor_removed)을 건드리지 않는다.
-- 판 함수 세 개의 이름·인자·성질(language sql, immutable, security invoker, search_path '')과 권한(authenticated 실행, anon·public 없음)은 그대로다.
--   hit_player·정책·Realtime은 건드리지 않는다.
--
-- ⚠ 배포 순서: 20261218500000_plains_exchange_houses.sql(이미 실행함) → 이 파일 → 화면 배포(docs/agent/workflow.md 3절).
--   그 사이 예전 화면은 우체통을 옛 자리에 그린다. 새 금지 칸에 블록을 놓으려 하면 서버가 거절할 뿐 깨지지 않는다.
-- ⚠ 되돌리기 어려운 것: 없다(화면을 되돌린 뒤 20261218500000_plains_exchange_houses.sql을 다시 실행하면 된다). 그 사이 사람들이 놓은 블록·지운 줄은 남는다.
-- 다시 실행해도 된다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 17칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select count(*) = 3 and bool_and(l.lanname = 'sql' and p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""']
--       and pg_get_userbyid(p.proowner) = 'postgres' and has_function_privilege('authenticated', p.oid, 'execute')
--       and not has_function_privilege('anon', p.oid, 'execute'))
--      from pg_proc p join pg_language l on l.oid = p.prolang
--      where p.oid in ('public.plains_reserved(integer,integer)'::regprocedure, 'public.plains_decor_code(integer,integer)'::regprocedure,
--        'public.plains_floor_code(integer,integer)'::regprocedure)) as fn_attrs,
--     (select md5(string_agg(case when public.plains_reserved(x, y) then '1' else '0' end, '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = 'ee7942d88bb24b433d52d76448e3b225' and (select count(*) from generate_series(0, 63) x, generate_series(0, 63) y where public.plains_reserved(x, y)) = 1472
--       and not public.plains_reserved(64, 64) and not public.plains_reserved(-1, 0) as reserved_board_match,
--     (select md5(string_agg(public.plains_decor_code(x, y), '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = '32b52d46bcb139520ca8f64aec6e6373' as decor_board_match,
--     (select md5(string_agg(public.plains_floor_code(x, y), '' order by y, x)) from generate_series(0, 63) y, generate_series(0, 63) x)
--       = '44319b726dbfcfc0c504b3240764aa9e' as floor_board_match,
--     public.plains_reserved(15, 22) and public.plains_decor_code(15, 22) = '#' and public.plains_reserved(15, 23) and public.plains_decor_code(15, 23) = '0'
--       and public.plains_floor_code(15, 23) = 'T' and public.plains_floor_code(14, 23) = 'T' and public.plains_decor_code(14, 25) = 'A' as mailbox_cells_ok,
--     public.plains_decor_code(19, 25) = '0' and not public.plains_reserved(19, 25) and not public.plains_reserved(20, 25) and not public.plains_reserved(21, 25) as old_mailbox_free,
--     public.plains_decor_code(28, 33) = '#' and public.plains_decor_code(18, 16) = '#' and public.plains_floor_code(28, 37) = 'P' as exchange_houses_kept,
--     not exists (select 1 from public.blocks where map = 'plains' and (x, y) in ((15, 22), (15, 23))) as no_block_on_mailbox,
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
--   칸 뜻: fn_attrs 세 판 함수 성질·실행 권한(authenticated만), reserved_board_match·decor_board_match·floor_board_match 64×64 모든 칸이 화면 판과 같음(md5, 금지 1472칸, 맵 밖 금지 아님),
--     mailbox_cells_ok 새 우체통 (15,22) 금지·'#', 앞 칸 (15,23) 금지·장식 아님·보도블록이고 큰길 (14,23)과 이어짐, 벤치 (14,25) 'A',
--     old_mailbox_free 옛 우체통 (19,25)은 장식 아님·자유, 옛 앞 칸 (20,25)과 그 옆 (21,25)은 자유, exchange_houses_kept 증권거래소·단독주택 10 칸과 증권거래소 문 앞 광장 돌 그대로,
--     no_block_on_mailbox 새 우체통·앞 칸에 블록 없음(false면 실행 앞뒤에 누가 놓은 것: 그 블록 줄을 먼저 보고 PM에게 알린다),
--     policy_uses 블록 넣기 정책이 세 함수를 그대로 씀, decor_rows_still_anchor·floor_rows_still_floor 지운 줄이 모두 그대로 장식·지울 수 있는 바닥을 가리킴, no_block_in_buildings '#' 칸에 블록 없음,
--     same_write_policies는 다른 SQL(예: 세션 37)이 쓰기 정책을 더한 뒤면 기대값을 그 SQL에 맞춰 본다.

create or replace function public.plains_reserved(px integer, py integer) returns boolean
language sql immutable set search_path = ''
as $$
  -- 시작마을 금지 칸 판(2026-12-18, 우체통 (15, 22)): y 0~63 줄마다 x 0~63(64글자), '1'이 금지 칸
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
      '1111111111100011111110000011111000001110000111000000011000111000',
      '0000110000000011100010000011110000000000001111110000010000100000',
      '0000010001001011100011000011111001100000001111110000011100000011',
      '0001111101100011100000000111111000000011111111110000011100000011',
      '1111111100000011100000111001100000000011111111110000011101111111',
      '1111111111100011100000111000000000000011111111110000011101111111',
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
      '0000aa000000000#0000a00000####00000000000000000000000d0000d00000',
      '00000a000a00a0000000a00000####000a0000000000#00000000###000000ab',
      '000000000aa000000000000000####00000000######0#0000000###000000aa',
      'a####000000000A00000000000000000000000######000000000###00000000',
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
      'gggggggggggTTTTTgggggPPPPPPPPPPPPPPggggggggggggSSSSSSggggggggggg',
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
