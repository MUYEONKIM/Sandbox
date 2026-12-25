-- 번화가 작은 맵 넷의 블록 금지 칸과, 가게 셋이 번화가로 옮겨 간 시작마을 빈터의 장식 판(2026-12-25). 20261229610000_city_shops.sql 다음에 실행한다.
--   1. 표 map_closed_rows에 번화가 맵 넷(citydown, downshops, downplaza, downalley)의 줄을 넣고, 타워 산(citytower)의 줄을 다시 넣는다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--      칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--      citydown: 가로 36칸 × 세로 34칸, '0' 690, '1' 534, 't' 0, 사람이 서는 칸 (22, 13), (32, 11)
--      downshops: 가로 40칸 × 세로 26칸, '0' 521, '1' 519, 't' 0, 사람이 서는 칸 (7, 19), (28, 20)
--      downplaza: 가로 28칸 × 세로 28칸, '0' 472, '1' 312, 't' 0, 사람이 서는 칸 (13, 6), (20, 19)
--      downalley: 가로 20칸 × 세로 24칸, '0' 130, '1' 350, 't' 0, 사람이 서는 칸 (11, 20)
--      citytower: 가로 48칸 × 세로 68칸, '0' 1302, '1' 1950, 't' 12
--      화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 번화가의 사람이 서는 칸과 정류장에 서는 칸은 화면에 사람이 아직 없어도 막아 둔다.
--      타워 산은 남쪽 끝(가게 거리로 이어지는 길)을 열면서 가장자리 나무 셋이 빠져 (19, 66), (20, 66), (20, 67) 세 칸이 풀린다. 새로 막는 칸은 없다.
--      주택가(cityhomes)는 서쪽과 남쪽 막음을 치웠지만 금지 칸이 그대로라 줄을 바꾸지 않는다(확인만 한다).
--   2. plains_decor_code(시작마을 장식 칸 판): 거래소 빈터 (26..31, 31..36)의 분수 쉼터, 성형외과 빈터 (26..29, 2..5)의 모종 마당, 주점 앞 (41..42, 37..39)의 통, 입간판, 벤치 칸을 맞췄다.
--      화면 쪽 판(src/game/townPlan.ts DECOR_ROWS)과 같다. y 2~39 가운데 12줄만 지금과 다르다. 함수의 이름, 인자, 성질과 권한은 그대로다(create or replace).
--      plains_reserved(금지 칸 판)와 plains_floor_code(깔린 바닥 판)는 화면 쪽 판이 바뀌지 않아 그대로 둔다. 건물이 있던 칸은 계속 금지 칸이다.
--   표 줄(blocks, town_decor_removed, town_floor_removed)은 건드리지 않는다. 2026-12-25 운영 읽기: 위 세 자리에 블록과 치운 장식 기록이 없고, 번화가 맵 넷과 타워 산에 블록이 없다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 스스로 멈추는 때: 새 장식 칸에 치운 기록이 있을 때, 넣은 줄의 금지 칸에 블록이 있을 때.
-- 되돌리기: downtown-closed-rollback.sql(이 파일을 실행하기 바로 전의 판으로 돌아간다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 10칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   board_match 다섯 맵의 줄 수, 한 줄 글자 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 바닥 타일만 되는 칸, 사람이 서는 칸, 맵 밖),
--   homes_same 주택가의 줄이 그대로임,
--   other_maps_same 그 밖의 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 다섯 맵의 금지 칸에 놓인 블록이 0개다,
--   town_boards_match 시작마을 판 셋(금지 칸, 장식 칸, 깔린 바닥)의 4096칸이 새 화면과 같음,
--   town_new_cells_empty 새 장식 칸에 치운 기록이 없음,
--   town_functions_same_shape 함수 셋의 성질과 권한이 그대로임.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('down_out.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citydown', 'downshops', 'downplaza', 'downalley', 'citytower')), false), set_config('down_out.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 플레이어의 기록을 건드리지 않는다: 새 장식 칸에 치운 기록이 있으면 멈춘다(새 장식 칸은 모두 이미 금지 칸이라 블록이 있을 수 없다).
do $$
begin
  if exists (select 1 from public.town_decor_removed d where (d.x, d.y) in ((26, 2), (27, 2), (28, 2), (29, 2), (26, 3), (27, 3), (28, 3), (29, 3), (26, 4), (27, 4), (28, 4), (29, 4), (26, 5), (27, 5), (28, 5), (29, 5), (26, 31), (27, 31), (28, 31), (29, 31), (30, 31), (31, 31), (26, 32), (30, 32), (31, 32), (26, 33), (30, 33), (31, 33), (26, 34), (30, 34), (31, 34), (26, 35), (27, 35), (28, 35), (29, 35), (30, 35), (31, 35), (26, 36), (27, 36), (28, 36), (29, 36), (30, 36), (31, 36), (41, 37), (42, 37), (41, 39))) then
    raise exception '새 장식 칸에 치운 기록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('citydown', 'downshops', 'downplaza', 'downalley', 'citytower');
insert into public.map_closed_rows (map, y, cells) values
  ('citydown', 0, '111111111111111111111111111111111111'),
  ('citydown', 1, '110000000000001111111110111000000001'),
  ('citydown', 2, '110000000111001111111110111000111001'),
  ('citydown', 3, '100111000111011010010010111000111001'),
  ('citydown', 4, '110111000111011000000100000000111001'),
  ('citydown', 5, '100111000000001000001000000000000001'),
  ('citydown', 6, '110000000000000000000001111110000001'),
  ('citydown', 7, '100000001111100000000001111110000001'),
  ('citydown', 8, '101111101111100100000001111110000011'),
  ('citydown', 9, '101111101111110000000011111110000011'),
  ('citydown', 10, '101111101111100000000001111110011011'),
  ('citydown', 11, '101111101111100000000001111111111101'),
  ('citydown', 12, '100000001111100000000001111101111101'),
  ('citydown', 13, '111000011111101000000111111101111111'),
  ('citydown', 14, '111000001111100100001001111101111111'),
  ('citydown', 15, '111000000000000000000000000001111111'),
  ('citydown', 16, '111000000000000000000000000000000111'),
  ('citydown', 17, '111000000000000000000000000000000111'),
  ('citydown', 18, '111000000000000000000000000000000111'),
  ('citydown', 19, '111001000001010100001000000010000111'),
  ('citydown', 20, '111000000000001000000100001100000111'),
  ('citydown', 21, '110000000000000000000010000000110011'),
  ('citydown', 22, '100000000000010100001000001000100001'),
  ('citydown', 23, '101100000110000000000000111111111101'),
  ('citydown', 24, '101100000110000000000000100101111001'),
  ('citydown', 25, '100000000000000000000000111010110101'),
  ('citydown', 26, '100000000000000000001000000000000001'),
  ('citydown', 27, '111111000111100000000000000111100001'),
  ('citydown', 28, '111111000111100000000001110111101111'),
  ('citydown', 29, '111111000111100100000001110111101111'),
  ('citydown', 30, '111111000111100000000001110111101111'),
  ('citydown', 31, '100011111100001111111100000000000001'),
  ('citydown', 32, '100011111100001111111100000000000001'),
  ('citydown', 33, '111111111111111111111111111111111111'),
  ('downshops', 0, '1111111111111111111111111111111111111111'),
  ('downshops', 1, '1010000000000000111111100000000000001011'),
  ('downshops', 2, '1110111001111101111111101111000000001011'),
  ('downshops', 3, '1010111001111101100000101111000111001101'),
  ('downshops', 4, '1100111001111101010000101111000111001111'),
  ('downshops', 5, '1110000001111100100001101111000111001011'),
  ('downshops', 6, '1000000000000000100000000000000000001111'),
  ('downshops', 7, '1000000000000000000000000000000000000001'),
  ('downshops', 8, '1001111001111000010000011111001111100001'),
  ('downshops', 9, '1011111011111011100001011111001111101111'),
  ('downshops', 10, '1011111011111011100000011111001111101111'),
  ('downshops', 11, '1011111011111011100000011111001111101111'),
  ('downshops', 12, '1111111111111100100001011111111111111111'),
  ('downshops', 13, '1011111011111000000000111111001111100111'),
  ('downshops', 14, '1011111011111000000000011111001111100111'),
  ('downshops', 15, '1000000000000000000000000000000000000111'),
  ('downshops', 16, '1000000000000000000000000000000000000111'),
  ('downshops', 17, '1011000000001000010000100011010000000111'),
  ('downshops', 18, '1000000000000000010000001100000110000001'),
  ('downshops', 19, '1000011100011000000000000000000110011001'),
  ('downshops', 20, '1000000000000000000000100000100000011001'),
  ('downshops', 21, '1000100011000011000000000010000000000001'),
  ('downshops', 22, '1111111111100011000000011110110111011111'),
  ('downshops', 23, '1110111111100000111111111111111111101011'),
  ('downshops', 24, '1111111110000000111111110010111100010111'),
  ('downshops', 25, '1111111111111111111111111111111111111111'),
  ('downplaza', 0, '1111111111111111111111111111'),
  ('downplaza', 1, '1111111000110110010001111111'),
  ('downplaza', 2, '1111110000011111000000111111'),
  ('downplaza', 3, '1111100000011111000000011111'),
  ('downplaza', 4, '1111000001011111001000001111'),
  ('downplaza', 5, '1110000000000000000000000111'),
  ('downplaza', 6, '1100000000000100000110000011'),
  ('downplaza', 7, '1000001100000000000110000001'),
  ('downplaza', 8, '1000001110000000000100000001'),
  ('downplaza', 9, '1000100000010000100000010001'),
  ('downplaza', 10, '1110000000010000100000000111'),
  ('downplaza', 11, '1110010001100000001100000001'),
  ('downplaza', 12, '1110000000001110000000000111'),
  ('downplaza', 13, '1110000000001110000000010101'),
  ('downplaza', 14, '1110000000001110000000000111'),
  ('downplaza', 15, '1110000000000000000000110111'),
  ('downplaza', 16, '1110010001100000001100000001'),
  ('downplaza', 17, '1110000000000000000000000111'),
  ('downplaza', 18, '1000100000010000100000010001'),
  ('downplaza', 19, '1000001110010000100110000001'),
  ('downplaza', 20, '1000001100000000000110000001'),
  ('downplaza', 21, '1100000000000000000110000011'),
  ('downplaza', 22, '1110000000000000010000000111'),
  ('downplaza', 23, '1111000001000101101000001111'),
  ('downplaza', 24, '1111100000000000000000011111'),
  ('downplaza', 25, '1111110000011011100000111111'),
  ('downplaza', 26, '1111111000001011010001111111'),
  ('downplaza', 27, '1111111111111111111111111111'),
  ('downalley', 0, '11111111111111111111'),
  ('downalley', 1, '11111111111011111001'),
  ('downalley', 2, '11111111111011111001'),
  ('downalley', 3, '11111110111111111001'),
  ('downalley', 4, '11100000111100000001'),
  ('downalley', 5, '11111110111111111101'),
  ('downalley', 6, '11111100111111111101'),
  ('downalley', 7, '11111100111111111111'),
  ('downalley', 8, '11100000100001000011'),
  ('downalley', 9, '11100110001100001011'),
  ('downalley', 10, '11111100111100010011'),
  ('downalley', 11, '11111100111111100011'),
  ('downalley', 12, '11111100111111110011'),
  ('downalley', 13, '11111100111111100011'),
  ('downalley', 14, '11111100101010100011'),
  ('downalley', 15, '11111100010001010011'),
  ('downalley', 16, '11111100111100000011'),
  ('downalley', 17, '11101001111111100011'),
  ('downalley', 18, '11110001111111110011'),
  ('downalley', 19, '11101001111111110011'),
  ('downalley', 20, '11100001111100000011'),
  ('downalley', 21, '11100001111110100111'),
  ('downalley', 22, '11111111111111111111'),
  ('downalley', 23, '11111111111111111111'),
  ('citytower', 0, '111111111111111111111111111111111111111111111111'),
  ('citytower', 1, '111111111111111111111111111111111111111111111111'),
  ('citytower', 2, '111111111111111111111111111111111111111111111111'),
  ('citytower', 3, '111111111111111111111111111111111111111111111111'),
  ('citytower', 4, '111111111111111111111111111111111111111111111111'),
  ('citytower', 5, '111111111111111111111111100011111111111111111111'),
  ('citytower', 6, '111111111111101111110001111000111111111111111111'),
  ('citytower', 7, '111111111111011111101011111000111111111111111111'),
  ('citytower', 8, '111111111111111111000011111000001111111111111111'),
  ('citytower', 9, '111111111111111111111011111000001111111111111111'),
  ('citytower', 10, '111111111110111111111011111000001111111111111111'),
  ('citytower', 11, '111111111111111111111011111000001111111111111111'),
  ('citytower', 12, '111111111111111111111111111000000111111111111111'),
  ('citytower', 13, '111111111111111111111100000000001111111111111111'),
  ('citytower', 14, '111111111111110001111100000001001111111111111111'),
  ('citytower', 15, '111111111101000001111100000001001111100111111111'),
  ('citytower', 16, '111111110011100001111100000000001111110111111111'),
  ('citytower', 17, '111111110011100000100100000001011111111111111111'),
  ('citytower', 18, '111111110111010001010100000001111111101011111111'),
  ('citytower', 19, '111111101111100000001100000011111111111111111111'),
  ('citytower', 20, '111111110111111000010010001111111001111110111111'),
  ('citytower', 21, '111111101000100001000000000101110010111111111111'),
  ('citytower', 22, '111111101100001000001000000000010100001111111111'),
  ('citytower', 23, '111111001100000111111000000101101010101111111111'),
  ('citytower', 24, '11111110111011000000111ttt0110000000000111111111'),
  ('citytower', 25, '111111001001110001000001111100100000000111111111'),
  ('citytower', 26, '111111000100100000000001111000011110000000011111'),
  ('citytower', 27, '11110001000100000110101ttt0101000000010010011111'),
  ('citytower', 28, '111111001100100000001010000000101000010010011111'),
  ('citytower', 29, '111100001000000000000100001010100000000100011111'),
  ('citytower', 30, '111100101001000000101000000110101000000001001111'),
  ('citytower', 31, '111010110100010001111000000010001000000000001111'),
  ('citytower', 32, '111010100000100000010000000000000000000000000111'),
  ('citytower', 33, '111111000010001000110110000000000000000000001111'),
  ('citytower', 34, '111110100010000110010000000000000001010000011111'),
  ('citytower', 35, '111000001001001000001100000010100001000010000111'),
  ('citytower', 36, '111011001000000000000010000000000000010100110111'),
  ('citytower', 37, '111111000001000000010100000111000010001111000111'),
  ('citytower', 38, '111101100000100001010000000111000000010100011111'),
  ('citytower', 39, '111111000001111000011000000111000001010001001111'),
  ('citytower', 40, '111100000000110001110100100000100001100001001111'),
  ('citytower', 41, '111010001111100000110000000110000001110000111111'),
  ('citytower', 42, '111001011000001000110011100110100001101000011101'),
  ('citytower', 43, '111101110110100000001100000000100001100100000111'),
  ('citytower', 44, '111110000001000001011110000000000010000000001111'),
  ('citytower', 45, '111101001011100110111110000000000000000000000111'),
  ('citytower', 46, '111111110001000000111100000000000000000000000111'),
  ('citytower', 47, '111111111100000000110000000010000000000101100111'),
  ('citytower', 48, '111110111110001001000010001100000000000000001111'),
  ('citytower', 49, '111110010110001000000000000101001000111011111100'),
  ('citytower', 50, '111110000110001000100110000101011010100011111111'),
  ('citytower', 51, '11111100011000111100111ttt0000001011100001111111'),
  ('citytower', 52, '111111011010001111100111110010111000010001111111'),
  ('citytower', 53, '111111001000001111100011111100000001000101111111'),
  ('citytower', 54, '11111110000000111111110ttt0000000010000011111111'),
  ('citytower', 55, '111110010001001111111100000010100100100011111111'),
  ('citytower', 56, '111110100000001111111100000000000000000010111111'),
  ('citytower', 57, '111110001000101111111100000000010001000000011111'),
  ('citytower', 58, '111111100000001111111100000000010100000010011111'),
  ('citytower', 59, '111111000000000000011111000000001100000111111111'),
  ('citytower', 60, '111111100000000000011111000000100010001011111111'),
  ('citytower', 61, '111111111101110000011111000001110000000011111111'),
  ('citytower', 62, '111111111101000100111111000011110100001111111111'),
  ('citytower', 63, '111111111110010010111111000001110000000111111111'),
  ('citytower', 64, '111111111111010111101000000000111101111111111111'),
  ('citytower', 65, '111111111111111111111111111111111111111111111111'),
  ('citytower', 66, '111111111111111111100111111111111111111111111111'),
  ('citytower', 67, '111111111111111111110111111111111111111111111111');

-- 넣은 줄의 금지 칸에 이미 블록이 있으면 멈춘다.
do $$
begin
  if exists (select 1 from public.blocks b where b.map in ('citydown', 'downshops', 'downplaza', 'downalley', 'citytower') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) then
    raise exception '금지 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.plains_decor_code(px integer, py integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  -- 시작마을 장식 칸 판(2026-12-25): '0' 장식 아님, 'a'~'f' 지우면 풀림, 'A'~'F' 지워도 막음, '#' 아무것도 못 함
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      '0000####000000000000000000000000000000000000000000#0000000000a00',
      '0000####000000000000000000000000000a000000000000000000000000000a',
      '0000####0000000000a0000a00aaba000a0000000000000000000000000000a0',
      '0a00####000000000000000000adea000000a0000000000000000000a###0000',
      '00000000000000000a00ab00a0aaaa00a0a0000000000000000000000###0000',
      '000000000000000a0aa0de0aa0aaaa0000000####00####00000000ab000abc0',
      '0a000000000000000000aa0000000aa00000a####00####00000000000000000',
      '00000000000000000aa0aa00a00000000000a####00####00000000000000000',
      '000000000000000000a000A00000000000aba####00####00000000000000000',
      '0a00000000000000000000000000000000000000000000000000###000000000',
      '0000000000000000000000000000000000000000000000000000###a00000000',
      '###########000000000000000aaaaaAaa0000000000000a0000000000000000',
      '###########000000000000000a###000A000000000000ad0000000000000000',
      '###########000000000000000a###00000000000000000a000a000000000000',
      '###########000000000000000a###000A0000000000000d000dA00000000000',
      '###########00000a###000000aaa00Aaa000000000000aa000a00a00000a0a0',
      '###########000000###000000aaaaaaaa0000000000000d000d000000000000',
      '###########00000A###0a000000000000a0000000###000000aa00000000000',
      '###########a000000000000000000000a00000000###000000d000000000000',
      '###########0000000000000000000aaa000000000###0000000000000000000',
      '###########a0000000000000000000000000000000000000000a00000000000',
      '###########00000000Aaa0000####00a0000000000000000000aaa0aa000000',
      'aa00aa000000000#0000000000####00a0000000000000000000aa000a000000',
      '00a00a00000000000000000000####00000000000000#0000000a###aa000000',
      '00000000000000000000000000####00a0a000######0#000000a###aa000000',
      '0####000000000000000000000000000a000a0######00000000a###aA000000',
      '0#####00000000000000000000000000000000######00000000000000000000',
      '0####00000000000a00000000000aa00000000######0000000000000000000#',
      '0####0000000000000000000000000000000a0######00000000000000000000',
      '000000000000000000000000000000000a0000#######0000000000000000000',
      '0a00####00000000a0000000000000000aa000######0#000000000000000000',
      '0aa0####000000000000000000aaaaaaaa0000######0000000000000000000a',
      '##00####000000000000000000a###aa0a00000ab0a00000000000a00a00a000',
      '##00####00000000a000000000a###Aa00a00000000000000000000000000000',
      '0000000000a000000000000000a###aa00000000000000000000000000000000',
      '0ab0000000a000000000000000aaAaaa000a000000000000000000000a00000a',
      '0000000000a00000000###0000aaaaaa00000####00000000000000000000000',
      '0abaBAAa00a0000000a###000000000000000####aa00000000000a0ab000000',
      '00000#0000000000000###000000000000000####000000000000000de0a0000',
      '0000000000000000000000000000000000000####a000000000a00000000000a',
      '00000000000000000000000000000000000000000000000000000000a0000000',
      '000Aaaaaaa00000000000000000000a00000000a000000000000000000000000',
      '000aabc0aa0000000aa0aaa00000000000000000000000000000000000000000',
      '000000000aaa0aa00aa0a0a0000000000000000000000000000000000000000a',
      '000a0###0aaa0aa00a0000a00000a00a00a00a00a00a00a0000000a00a00a000',
      '000a0###aaa000a00a###0a00000000000000000000000000000000000000000',
      '000aa000aaa###a00a###aa00000000000000000000000000000000000000000',
      '0000000000a###a00a###aa00000000000000000000000000000000000000000',
      '0000000000a###a0000000000000000000000000000000000000000000000000',
      '000000000000000000000000000000000000000000000000000000000000000#',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '000000000000000000000000000000aa0000a0000000000000000a0000a0a000',
      'a0aaa0aaa0000000000000000000a0000000000a000000000000a00000000a0a',
      '00aa000aa0000aa00000000000000a000000a0000000000a00a0#######00000',
      '00aa0a0aa00000ab00ab00000000000a000000a000000a00000#########0000',
      'a0a00000a0000000a0000000000000a0a00a0a0000000000a0###########000',
      '00aa0a0aa00000ab00ab0000000000000ab000000000000000###########00a',
      '00a00000a00000000a000000000000000de0000000000000a00#########0000',
      'a0aaaaaaa00000000000000000000000a00a0000000000000000#######00000',
      '00000000000000000000000000000a0a0000a0a00000a0a000a0000000000000',
      '00000000000000a00a00a0000000a0000000000a00000000000a00000000aa0a',
      '0000000000#00000000000000000000000000000000000000a0000a00a000000'
  ])[py + 1], px + 1, 1) else '0' end;
$function$;

commit;

select
  (select count(*) = 34 and min(r.y) = 0 and max(r.y) = 33 and min(char_length(r.cells)) = 36 and max(char_length(r.cells)) = 36 and md5(string_agg(r.cells, '' order by r.y)) = 'e44ef091a9de1603f5828ffa1ed56b91'
    from public.map_closed_rows r where r.map = 'citydown')
    and (select count(*) = 26 and min(r.y) = 0 and max(r.y) = 25 and min(char_length(r.cells)) = 40 and max(char_length(r.cells)) = 40 and md5(string_agg(r.cells, '' order by r.y)) = '8cbdc725e1479d2726afce51f25cfa0b'
    from public.map_closed_rows r where r.map = 'downshops')
    and (select count(*) = 28 and min(r.y) = 0 and max(r.y) = 27 and min(char_length(r.cells)) = 28 and max(char_length(r.cells)) = 28 and md5(string_agg(r.cells, '' order by r.y)) = '9321cccf1d64cc3fd6f2915e06989f09'
    from public.map_closed_rows r where r.map = 'downplaza')
    and (select count(*) = 24 and min(r.y) = 0 and max(r.y) = 23 and min(char_length(r.cells)) = 20 and max(char_length(r.cells)) = 20 and md5(string_agg(r.cells, '' order by r.y)) = 'a828044eed36692e0608bf4ae53a7b7c'
    from public.map_closed_rows r where r.map = 'downalley')
    and (select count(*) = 68 and min(r.y) = 0 and max(r.y) = 67 and min(char_length(r.cells)) = 48 and max(char_length(r.cells)) = 48 and md5(string_agg(r.cells, '' order by r.y)) = '7ce2c3d2906f477e49cadeaf1ac429c8'
    from public.map_closed_rows r where r.map = 'citytower') as board_match,
  public.map_block_open('citydown', 13, 11, 0, 'stone') and public.map_block_open('citydown', 13, 11, 0, 'rd_tile_birch') and not public.map_block_open('citydown', 12, 11, 0, 'stone') and not public.map_block_open('citydown', 12, 11, 0, 'rd_tile_birch') and not public.map_block_open('citydown', 36, 1, 0, 'rd_tile_birch') and not public.map_block_open('citydown', 1, 34, 0, 'rd_tile_birch') and not public.map_block_open('citydown', 22, 13, 0, 'rd_tile_birch') and not public.map_block_open('citydown', 32, 11, 0, 'rd_tile_birch')
    and public.map_block_open('downshops', 13, 8, 0, 'stone') and public.map_block_open('downshops', 13, 8, 0, 'rd_tile_birch') and not public.map_block_open('downshops', 17, 8, 0, 'stone') and not public.map_block_open('downshops', 17, 8, 0, 'rd_tile_birch') and not public.map_block_open('downshops', 40, 1, 0, 'rd_tile_birch') and not public.map_block_open('downshops', 1, 26, 0, 'rd_tile_birch') and not public.map_block_open('downshops', 7, 19, 0, 'rd_tile_birch') and not public.map_block_open('downshops', 28, 20, 0, 'rd_tile_birch')
    and public.map_block_open('downplaza', 9, 9, 0, 'stone') and public.map_block_open('downplaza', 9, 9, 0, 'rd_tile_birch') and not public.map_block_open('downplaza', 11, 9, 0, 'stone') and not public.map_block_open('downplaza', 11, 9, 0, 'rd_tile_birch') and not public.map_block_open('downplaza', 28, 1, 0, 'rd_tile_birch') and not public.map_block_open('downplaza', 1, 28, 0, 'rd_tile_birch') and not public.map_block_open('downplaza', 13, 6, 0, 'rd_tile_birch') and not public.map_block_open('downplaza', 20, 19, 0, 'rd_tile_birch')
    and public.map_block_open('downalley', 6, 8, 0, 'stone') and public.map_block_open('downalley', 6, 8, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 8, 8, 0, 'stone') and not public.map_block_open('downalley', 8, 8, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 20, 1, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 1, 24, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 11, 20, 0, 'rd_tile_birch')
    and public.map_block_open('citytower', 16, 22, 0, 'stone') and public.map_block_open('citytower', 16, 22, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 20, 22, 0, 'stone') and not public.map_block_open('citytower', 20, 22, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 48, 1, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 1, 68, 0, 'rd_tile_birch') and public.map_block_open('citytower', 23, 24, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 23, 24, 0, 'stone') and not public.map_block_open('citytower', 23, 24, 1, 'rd_tile_birch') as rule_ok,
  (select count(*) = 47 and md5(string_agg(r.cells, '' order by r.y)) = '5ccac333249a683f0db1a919bbad9187' from public.map_closed_rows r where r.map = 'cityhomes') as homes_same,
  coalesce(nullif(current_setting('down_out.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citydown', 'downshops', 'downplaza', 'downalley', 'citytower')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citydown', 'downshops', 'downplaza', 'downalley', 'citytower')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('down_out.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('citydown', 'downshops', 'downplaza', 'downalley', 'citytower') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed,
  (select md5(string_agg(public.plains_reserved(gx, gy)::int::text, '' order by gy, gx)) = '70bf93e00a6ae543e9fa9d89aceacb95' from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx)
    and (select md5(string_agg(public.plains_decor_code(gx, gy), '' order by gy, gx)) = '64877bc5fe950782c0c2d3908e12d7fb' from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx)
    and (select md5(string_agg(public.plains_floor_code(gx, gy), '' order by gy, gx)) = 'f946381c955ade39fd3ac036d1875230' from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) as town_boards_match,
  not exists (select 1 from public.town_decor_removed d where (d.x, d.y) in ((26, 2), (27, 2), (28, 2), (29, 2), (26, 3), (27, 3), (28, 3), (29, 3), (26, 4), (27, 4), (28, 4), (29, 4), (26, 5), (27, 5), (28, 5), (29, 5), (26, 31), (27, 31), (28, 31), (29, 31), (30, 31), (31, 31), (26, 32), (30, 32), (31, 32), (26, 33), (30, 33), (31, 33), (26, 34), (30, 34), (31, 34), (26, 35), (27, 35), (28, 35), (29, 35), (30, 35), (31, 35), (26, 36), (27, 36), (28, 36), (29, 36), (30, 36), (31, 36), (41, 37), (42, 37), (41, 39))) as town_new_cells_empty,
  (select count(*) = 3 and bool_and(p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""'] and has_function_privilege('authenticated', p.oid, 'EXECUTE') and not has_function_privilege('anon', p.oid, 'EXECUTE'))
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('plains_reserved', 'plains_decor_code', 'plains_floor_code')) as town_functions_same_shape;
