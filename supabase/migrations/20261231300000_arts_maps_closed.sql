-- 문화 거리(cityarts, artsway)의 블록 금지 칸을 서버에 넣고, 북문을 연 중앙공원(citypark)의 줄을 새로 바꾼다(2026-12-25).
--   표 map_closed_rows(20261219000000_hill_reserved.sql)에 이 세 맵의 줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸(맵 밖 포함), 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--     cityarts: 가로 36칸 × 세로 32칸, '0' 577, '1' 554, 't' 21 (확인 칸: 놓을 수 있는 칸 (4, 4), 막힌 칸 (12, 4), 바닥 타일만 되는 칸 (12, 10))
--     artsway: 가로 29칸 × 세로 26칸, '0' 406, '1' 348, 't' 0 (확인 칸: 놓을 수 있는 칸 (4, 4), 막힌 칸 (10, 4))
--     citypark: 가로 64칸 × 세로 56칸, '0' 1718, '1' 1844, 't' 22 (확인 칸: 놓을 수 있는 칸 (14, 4), 막힌 칸 (4, 4), 바닥 타일만 되는 칸 (21, 10))
--   citypark은 북문 길이 지나는 한 줄(y 2의 x 30~34)만 20261229130000_new_map_p_closed_3.sql과 다르다. 나머지 줄은 같다.
--   사람이 설 칸 둘(cityarts (25,25), artsway (15,17))은 화면에서는 빈 칸이지만 여기서는 막아 둔다.
--   사람이 설 칸을 빼면 화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 화면 자료(src/game/hills/<맵>.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--
-- 배포 순서: 20261229130000_new_map_p_closed_3.sql → 이 파일 → 새 화면 배포. 지금 배포된 화면에는 새 맵 둘이 없고 공원 북쪽은 울타리라 미리 실행해도 달라지는 것이 없다.
-- 20261229130000보다 먼저 실행하면 그 파일이 citypark 줄을 옛것으로 되돌리므로 이 파일을 한 번 더 실행한다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 플레이어의 재화, 물건, 기록, 블록은 건드리지 않는다.
-- 되돌리기: 따로 둔 arts-closed-rollback.sql(cityarts, artsway 줄을 지우고 citypark을 옛 줄로 돌린다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 10칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다. 같은 select가 20261231300000_arts_maps_closed_check.sql.txt에 있다).
--   <맵>_match 줄 수, 한 줄 글자 수, 칸 수, 내용(md5)이 새 화면과 같음,
--   <맵>_rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 바닥 타일만 되는 칸, 동쪽과 남쪽 바깥),
--   other_maps_same 다른 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 이 맵들의 금지 칸에 이미 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('arts_maps.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityarts', 'artsway', 'citypark')), false), set_config('arts_maps.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('cityarts', 'artsway', 'citypark');
insert into public.map_closed_rows (map, y, cells) values
  ('cityarts', 0, '111111111111111111111111111111111111'),
  ('cityarts', 1, '111111111111111111111111111111111111'),
  ('cityarts', 2, '110001111110000000000000011111100011'),
  ('cityarts', 3, '110000010000111111111110000010000011'),
  ('cityarts', 4, '110000000000111111111110000000000011'),
  ('cityarts', 5, '110000000100111111111110001000000011'),
  ('cityarts', 6, '110000100000111111111110000001000011'),
  ('cityarts', 7, '110000000000111111111110000000000011'),
  ('cityarts', 8, '110000000010101111111010010000000011'),
  ('cityarts', 9, '110000110000000111110000000011000011'),
  ('cityarts', 10, '110001111111ttt11111tttt111111100011'),
  ('cityarts', 11, '110000000111111111111111111000000011'),
  ('cityarts', 12, '110000000111111111111111111000000011'),
  ('cityarts', 13, '11101010001tttttttttttttt10000001011'),
  ('cityarts', 14, '110000000000000000000000000111100011'),
  ('cityarts', 15, '110111111100100000000001000011000111'),
  ('cityarts', 16, '110111111110100000000001000000000011'),
  ('cityarts', 17, '110111111110001110110100000000000111'),
  ('cityarts', 18, '110111111110001000001000000101010111'),
  ('cityarts', 19, '110111111110001011101000000000000111'),
  ('cityarts', 20, '110111111110000011100000000000000111'),
  ('cityarts', 21, '110111111000001011101000000000000111'),
  ('cityarts', 22, '110000000110001000001000000101010111'),
  ('cityarts', 23, '111010100010000110110000000000000111'),
  ('cityarts', 24, '110000010000001000000100001000000011'),
  ('cityarts', 25, '110000000000000000000000010000000011'),
  ('cityarts', 26, '111000000000001000001000000000000111'),
  ('cityarts', 27, '110001000001100000000011000100000011'),
  ('cityarts', 28, '110000000000000101111100000000000011'),
  ('cityarts', 29, '110100000000001111111101101000010011'),
  ('cityarts', 30, '111111111111111111111111111111111111'),
  ('cityarts', 31, '111111111111111111111111111111111111'),
  ('artsway', 0, '11111111111111111111111111111'),
  ('artsway', 1, '11111111111111111111111111111'),
  ('artsway', 2, '11100001000000000001000000111'),
  ('artsway', 3, '11000010000000000000001000011'),
  ('artsway', 4, '11010000001111111100010000001'),
  ('artsway', 5, '11000000001111111100000001001'),
  ('artsway', 6, '11000100101111111100100000001'),
  ('artsway', 7, '11000000001111111100000000011'),
  ('artsway', 8, '11001000001111111100000010001'),
  ('artsway', 9, '11000001101011111101100000001'),
  ('artsway', 10, '11100000000011111000001011011'),
  ('artsway', 11, '11110110010011111010010000001'),
  ('artsway', 12, '11100000000000000000000111011'),
  ('artsway', 13, '11100000000000000000000111011'),
  ('artsway', 14, '11100000000000000000000111001'),
  ('artsway', 15, '11101010010010010010100000001'),
  ('artsway', 16, '11110001000010000000001011011'),
  ('artsway', 17, '11001100000000010011000000001'),
  ('artsway', 18, '11011100110011100000000000001'),
  ('artsway', 19, '11010000110000000100000000011'),
  ('artsway', 20, '11010110000100001000100000001'),
  ('artsway', 21, '11011110111110111110100000001'),
  ('artsway', 22, '11000000000000000000000000101'),
  ('artsway', 23, '11100010001000100010001000001'),
  ('artsway', 24, '11111111111111111111111111111'),
  ('artsway', 25, '11111111111111111111111111111'),
  ('citypark', 0, '1111111111111111111111111111111111111111111111111111111111111111'),
  ('citypark', 1, '1111111111111111111111111011111111111110011111111111111111111111'),
  ('citypark', 2, '1111111111111111110100000010011111111000011010111111111111111111'),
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
  (select count(*) = 32 and min(r.y) = 0 and max(r.y) = 31 and min(char_length(r.cells)) = 36 and max(char_length(r.cells)) = 36 and md5(string_agg(r.cells, '' order by r.y)) = '0ebf5c7e2c553c9e9eca42e8afd4cc5b'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 577 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 554 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 21
    from public.map_closed_rows r where r.map = 'cityarts') as cityarts_match,
  public.map_block_open('cityarts', 4, 4, 0, 'stone') and public.map_block_open('cityarts', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('cityarts', 12, 4, 0, 'stone') and not public.map_block_open('cityarts', 12, 4, 0, 'rd_tile_birch') and not public.map_block_open('cityarts', 36, 5, 0, 'rd_tile_birch') and not public.map_block_open('cityarts', 5, 32, 0, 'rd_tile_birch') and public.map_block_open('cityarts', 12, 10, 0, 'rd_tile_birch') and not public.map_block_open('cityarts', 12, 10, 0, 'stone') and not public.map_block_open('cityarts', 12, 10, 1, 'rd_tile_birch') as cityarts_rule_ok,
  (select count(*) = 26 and min(r.y) = 0 and max(r.y) = 25 and min(char_length(r.cells)) = 29 and max(char_length(r.cells)) = 29 and md5(string_agg(r.cells, '' order by r.y)) = '1c3507c4a05b4a32d07e0aff6d87a2c3'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 406 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 348 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 0
    from public.map_closed_rows r where r.map = 'artsway') as artsway_match,
  public.map_block_open('artsway', 4, 4, 0, 'stone') and public.map_block_open('artsway', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('artsway', 10, 4, 0, 'stone') and not public.map_block_open('artsway', 10, 4, 0, 'rd_tile_birch') and not public.map_block_open('artsway', 29, 5, 0, 'rd_tile_birch') and not public.map_block_open('artsway', 5, 26, 0, 'rd_tile_birch') as artsway_rule_ok,
  (select count(*) = 56 and min(r.y) = 0 and max(r.y) = 55 and min(char_length(r.cells)) = 64 and max(char_length(r.cells)) = 64 and md5(string_agg(r.cells, '' order by r.y)) = '21475ec1b906400d09b0e56f9779305a'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 1718 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 1844 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 22
    from public.map_closed_rows r where r.map = 'citypark') as citypark_match,
  public.map_block_open('citypark', 14, 4, 0, 'stone') and public.map_block_open('citypark', 14, 4, 0, 'rd_tile_birch') and not public.map_block_open('citypark', 4, 4, 0, 'stone') and not public.map_block_open('citypark', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('citypark', 64, 5, 0, 'rd_tile_birch') and not public.map_block_open('citypark', 5, 56, 0, 'rd_tile_birch') and public.map_block_open('citypark', 21, 10, 0, 'rd_tile_birch') and not public.map_block_open('citypark', 21, 10, 0, 'stone') and not public.map_block_open('citypark', 21, 10, 1, 'rd_tile_birch') as citypark_rule_ok,
  coalesce(nullif(current_setting('arts_maps.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityarts', 'artsway', 'citypark')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityarts', 'artsway', 'citypark')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('arts_maps.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('cityarts', 'artsway', 'citypark') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
