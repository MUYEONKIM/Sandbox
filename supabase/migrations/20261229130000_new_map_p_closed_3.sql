-- 새 언덕 방식 맵 한 곳(citypark)의 블록 금지 칸을 서버에 넣는다(2026-12-25). 마지막 상태다.
--   20261229100000_new_map_p_closed.sql, 20261229120000_new_map_p_closed_2.sql 뒤에 맵의 몇 칸이 또 바뀌어(문 앞 칸, 다리 끝 칸) 줄을 다시 넣는다. 운영에서는 이 파일 하나만 실행하면 된다(앞의 둘은 건너뛰어도 되고, 먼저 실행했어도 된다).
--   표 map_closed_rows(20261219000000_hill_reserved.sql)에 이 맵의 56줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--     가로 64칸 × 세로 56칸: '0' 1723, '1' 1839(그 가운데 500칸은 땅이 없는 맵 밖), 't' 22.
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 화면 자료(src/game/hills/citypark.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 지금 배포된 화면에는 이 맵이 없어 미리 실행해도 달라지는 것이 없다.
-- 다른 작업의 SQL과는 서로 상관없다. 어느 것을 먼저 실행해도 된다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 되돌리기: delete from public.map_closed_rows where map = 'citypark';
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 6칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   board_match 줄 수(56), 한 줄 글자 수(64), 칸 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 맞게 답함(놓을 수 있는 칸 (11, 10), 막힌 칸 (10, 10), 바닥 타일만 되는 칸 (21, 10), 동쪽과 남쪽 바깥),
--   other_maps_same 다른 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 이 맵의 금지 칸에 이미 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('new_map_p.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'citypark'), false), set_config('new_map_p.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map = 'citypark';
insert into public.map_closed_rows (map, y, cells) values
  ('citypark', 0, '1111111111111111111111111111111111111111111111111111111111111111'),
  ('citypark', 1, '1111111111111111111111111011111111111110011111111111111111111111'),
  ('citypark', 2, '1111111111111111110100000010010000011000011010111111111111111111'),
  ('citypark', 3, '1111111111111110100100000000110000001010001100000111111111111111'),
  ('citypark', 4, '1111111111111101000000000000001000000010011010010001111111111111'),
  ('citypark', 5, '1111111111100011111000000000000000000101000110010000111111111111'),
  ('citypark', 6, '1111111111000111111000000000000000000000001011111010011111111111'),
  ('citypark', 7, '1111111101000111111000000000000000000000001111111000011111111111'),
  ('citypark', 8, '1111111001010111111000000001000011100000000011111010100011111111'),
  ('citypark', 9, '1111111011000111110000101001111111100000000011111001000000111111'),
  ('citypark', 10, '111110010010011111001t111111111111111001000011111100000001111111'),
  ('citypark', 11, '1111110001010111110011111111111111111111111011111000000010111111'),
  ('citypark', 12, '1111110000100000000111111111111111111111111110000001000000011111'),
  ('citypark', 13, '1111100000000000000111111111111111111111111111000000000001011111'),
  ('citypark', 14, '1111001000000000001111111111111111111111111111110000010000001111'),
  ('citypark', 15, '1111100000000000111111111111111111111111111111110000010011001111'),
  ('citypark', 16, '1111000000000000111111111111111111111111111111111000010000101111'),
  ('citypark', 17, '1100100000000111111111111111111111111111111111111000000100010011'),
  ('citypark', 18, '1100000000000111111111111111111001111111111111110000010000011011'),
  ('citypark', 19, '1100000000000111111111111111110000011111111111110000010000100111'),
  ('citypark', 20, '1110100000000111111111111111110000011111111111111000000001000111'),
  ('citypark', 21, '1100000100001111111111111111101111000111111111111000001010110101'),
  ('citypark', 22, '1001100000001111111111111111000111000111111101100t1t101001010011'),
  ('citypark', 23, '1100100000001111111111111111000111001111111101000t1t000010000001'),
  ('citypark', 24, '1101000000000111111111111111000100000111111101000000110010001011'),
  ('citypark', 25, '11100010000001111111111111111011tt111111110000000000000011001011'),
  ('citypark', 26, '1110000000000tt11111111111111101110011111110000000000000t1010101'),
  ('citypark', 27, '1110000000000000111111111111110111011111111000000000000t10001001'),
  ('citypark', 28, '1110000000000000000110111111111ttt1111111100000100001001t0100001'),
  ('citypark', 29, '1110000000000000000000111111111111111111100000000000010t00101111'),
  ('citypark', 30, '1110000000100000000000100101111111111111000000000010000000000011'),
  ('citypark', 31, '1000000010000000000000000000011111111111000000000001100001000011'),
  ('citypark', 32, '1000000000100001100000000000011ttt011010000000000101010000001001'),
  ('citypark', 33, '1001000010000000000100000000000111000000000000000000100100011111'),
  ('citypark', 34, '1101010111000000000000000000000111000000000100000001000000101111'),
  ('citypark', 35, '1100101010000000000000010100000ttt000000000001000001000100011111'),
  ('citypark', 36, '1100000010000000000000000000110000000000000000000000001010011111'),
  ('citypark', 37, '1100000111110000001000001001100000001010000000000000001000011011'),
  ('citypark', 38, '1111000111110000000110100001100111000100100010000001101000100011'),
  ('citypark', 39, '1110000111110000000010000001000111000011000011110000000101000111'),
  ('citypark', 40, '1111001000000000100001100111000111000010100001110000010100001111'),
  ('citypark', 41, '1111001000000000001001000011000000000011111000000000000000000111'),
  ('citypark', 42, '1111000000000000000000001111000000000011100000000000000000011111'),
  ('citypark', 43, '1111000000000000000010001000000000000000000000000000000000001111'),
  ('citypark', 44, '1111100000000000000000000011000000000000000000000000000001011111'),
  ('citypark', 45, '1111100000000000000000000010000000000000000011100000010110011111'),
  ('citypark', 46, '1111110000000000000000000000000111000000000011010000111100111111'),
  ('citypark', 47, '1111111001000001001000000000000111000000000000110001111111111111'),
  ('citypark', 48, '1111111110010001100000000000000111000000001000000000000011111111'),
  ('citypark', 49, '1111111110010000001001011110000000000010000110000000000111111111'),
  ('citypark', 50, '1111111111110000000000011110000011111010111010010000011111111111'),
  ('citypark', 51, '1111111111111010010000011100000011111011010000000111111111111111'),
  ('citypark', 52, '1111111111111111000100001000010011111000110010111111111111111111'),
  ('citypark', 53, '1111111111111111111110100001111111111100001001111111111111111111'),
  ('citypark', 54, '1111111111111111111111100000011111111000011111111111111111111111'),
  ('citypark', 55, '1111111111111111111111111111111111111111111111111111111111111111');

commit;

select
  (select count(*) = 56 and min(r.y) = 0 and max(r.y) = 55 and min(char_length(r.cells)) = 64 and max(char_length(r.cells)) = 64 and md5(string_agg(r.cells, '' order by r.y)) = '0c34546e62e199e26496aa1e16b1f14b'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 1723 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 1839 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 22
    from public.map_closed_rows r where r.map = 'citypark') as board_match,
  public.map_block_open('citypark', 11, 10, 0, 'stone') and public.map_block_open('citypark', 11, 10, 3, 'stone') and public.map_block_open('citypark', 11, 10, 0, 'rd_tile_birch') and not public.map_block_open('citypark', 10, 10, 0, 'stone') and not public.map_block_open('citypark', 10, 10, 0, 'rd_tile_birch') and public.map_block_open('citypark', 21, 10, 0, 'rd_tile_birch') and not public.map_block_open('citypark', 21, 10, 0, 'stone') and not public.map_block_open('citypark', 21, 10, 1, 'rd_tile_birch') and not public.map_block_open('citypark', 64, 30, 0, 'rd_tile_birch') and not public.map_block_open('citypark', 32, 56, 0, 'rd_tile_birch') as rule_ok,
  coalesce(nullif(current_setting('new_map_p.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'citypark'))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'citypark') as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('new_map_p.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map = 'citypark' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
