-- 골목길과 빌라촌(homealley, homevilla)의 블록 금지 칸을 서버에 넣고, 길 끝을 연 학교 거리(cityschool)의 줄을 새로 바꾼다(2026-12-25).
--   표 map_closed_rows(20261219000000_hill_reserved.sql)에 이 세 맵의 줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸(맵 밖 포함), 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--     homealley: 가로 26칸 × 세로 29칸, '0' 295, '1' 447, 't' 12 (확인 칸: 놓을 수 있는 칸 (5, 4), 막힌 칸 (6, 4), 바닥 타일만 되는 칸 (4, 4))
--     homevilla: 가로 31칸 × 세로 30칸, '0' 490, '1' 440, 't' 0 (확인 칸: 놓을 수 있는 칸 (10, 4), 막힌 칸 (4, 4))
--     cityschool: 가로 33칸 × 세로 22칸, '0' 356, '1' 370, 't' 0 (확인 칸: 놓을 수 있는 칸 (4, 4), 막힌 칸 (5, 4))
--   cityschool은 서쪽 끝(y 8~15)과 남쪽 길 끝(y 19)의 아홉 줄이 20261230400000_school_maps_closed.sql과 다르다. 나머지 줄은 같다.
--   사람이 설 칸 넷(homealley (5,3), (21,17) / homevilla (17,17), (13,24))은 화면에서는 빈 칸이지만 여기서는 막아 둔다.
--   사람이 설 칸을 빼면 화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 화면 자료(src/game/hills/<맵>.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--
-- 배포 순서: 20261230400000_school_maps_closed.sql → 이 파일 → 새 화면 배포. 지금 배포된 화면에는 이 맵들이 없어 미리 실행해도 달라지는 것이 없다.
-- 20261230400000보다 먼저 실행하면 그 파일이 cityschool 줄을 옛것으로 되돌리므로 이 파일을 한 번 더 실행한다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 플레이어의 재화, 물건, 기록, 블록은 건드리지 않는다.
-- 되돌리기: homealley, homevilla 줄을 지우고 20261230400000_school_maps_closed.sql을 다시 실행한다(cityschool이 옛 줄로 돌아간다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 10칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다. 같은 select가 20261230900000_lane_maps_closed_check.sql.txt에 있다).
--   <맵>_match 줄 수, 한 줄 글자 수, 칸 수, 내용(md5)이 새 화면과 같음,
--   <맵>_rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 바닥 타일만 되는 칸, 동쪽과 남쪽 바깥),
--   other_maps_same 다른 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 이 맵들의 금지 칸에 이미 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('lane_maps.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('homealley', 'homevilla', 'cityschool')), false), set_config('lane_maps.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('homealley', 'homevilla', 'cityschool');
insert into public.map_closed_rows (map, y, cells) values
  ('homealley', 0, '11111111111111111111111111'),
  ('homealley', 1, '11111111111111111111111111'),
  ('homealley', 2, '11110001000001000000011111'),
  ('homealley', 3, '11000101011110111110011111'),
  ('homealley', 4, '110tt011011110111111011111'),
  ('homealley', 5, '11111000011110111111100111'),
  ('homealley', 6, '111tt000011010111110000111'),
  ('homealley', 7, '11000000000000111110000111'),
  ('homealley', 8, '11000000000000111110000111'),
  ('homealley', 9, '11100000101110000000100111'),
  ('homealley', 10, '111101tt011111111110111111'),
  ('homealley', 11, '11000011000000000000110111'),
  ('homealley', 12, '111110tt011101111100000111'),
  ('homealley', 13, '11000000111101111100011011'),
  ('homealley', 14, '11111100011111111111000011'),
  ('homealley', 15, '11000000000001111100000011'),
  ('homealley', 16, '11000000000001111100000011'),
  ('homealley', 17, '11000000000001111100011011'),
  ('homealley', 18, '11100010100000010100000011'),
  ('homealley', 19, '1111111111111110000tt11111'),
  ('homealley', 20, '11111110000111000001100011'),
  ('homealley', 21, '11111110100111001001100111'),
  ('homealley', 22, '1111111000011101000tt10111'),
  ('homealley', 23, '11100001010000100010001111'),
  ('homealley', 24, '11000000000000000000000111'),
  ('homealley', 25, '11000000000000000000000111'),
  ('homealley', 26, '11111111111111111111111111'),
  ('homealley', 27, '11111111111111111111111111'),
  ('homealley', 28, '11111111111111111111111111'),
  ('homevilla', 0, '1111111111111111111111111111111'),
  ('homevilla', 1, '1111111111111111111111111111111'),
  ('homevilla', 2, '1110000000001111110000000010001'),
  ('homevilla', 3, '1100111111010000001111110000001'),
  ('homevilla', 4, '1100111111000100101111110001011'),
  ('homevilla', 5, '1100111111000000001111110100001'),
  ('homevilla', 6, '1100111111011100011111110000001'),
  ('homevilla', 7, '1100111111110000101011010000101'),
  ('homevilla', 8, '1100011111000000000000000000001'),
  ('homevilla', 9, '1100011111000000000000000000001'),
  ('homevilla', 10, '1100000001111100011111100010001'),
  ('homevilla', 11, '1100010000000001000000000001111'),
  ('homevilla', 12, '1110010000001100001101000001111'),
  ('homevilla', 13, '1110100000000010100000000000001'),
  ('homevilla', 14, '1110000000000000000000000000001'),
  ('homevilla', 15, '1110000000000000001110000001111'),
  ('homevilla', 16, '1110000000011100101110000001111'),
  ('homevilla', 17, '1111111000011100111110000000001'),
  ('homevilla', 18, '1111110000000000000000000000001'),
  ('homevilla', 19, '1111111000011101000110000001111'),
  ('homevilla', 20, '1111110000000000000001000001111'),
  ('homevilla', 21, '1111111001010111011100100000001'),
  ('homevilla', 22, '1100000000000000000000000000001'),
  ('homevilla', 23, '1100100000000000000000000011111'),
  ('homevilla', 24, '1110000001111101110111000000001'),
  ('homevilla', 25, '1100000100111001110000000000001'),
  ('homevilla', 26, '1101010000111000110000001010001'),
  ('homevilla', 27, '1100000010111111110010100000101'),
  ('homevilla', 28, '1111111111111111111111111111111'),
  ('homevilla', 29, '1111111111111111111111111111111'),
  ('cityschool', 0, '111111111111111111111111111111111'),
  ('cityschool', 1, '111111111111111111111111111111111'),
  ('cityschool', 2, '111111111111011000000101111111111'),
  ('cityschool', 3, '110101000010011010100000000000001'),
  ('cityschool', 4, '110001000010011111110010100000001'),
  ('cityschool', 5, '110101000010111111111111100001101'),
  ('cityschool', 6, '111100000000111111111111100000001'),
  ('cityschool', 7, '111111000011111111111111100000001'),
  ('cityschool', 8, '111000000011111111101111100000001'),
  ('cityschool', 9, '111000000001111111101111110001011'),
  ('cityschool', 10, '111000000001111111101111100000001'),
  ('cityschool', 11, '111000000001111100000000000000101'),
  ('cityschool', 12, '111000000000000000000000000000101'),
  ('cityschool', 13, '111000000000000000000000000000001'),
  ('cityschool', 14, '111010000100001000001000100000011'),
  ('cityschool', 15, '111000000000000000000000000001001'),
  ('cityschool', 16, '111000001010010000101001000010101'),
  ('cityschool', 17, '110000000000000000000000000000001'),
  ('cityschool', 18, '110000000000000000000000000000001'),
  ('cityschool', 19, '110101110011111111100011011100001'),
  ('cityschool', 20, '111111111111111111111111111111111'),
  ('cityschool', 21, '111111111111111111111111111111111');

commit;

select
  (select count(*) = 29 and min(r.y) = 0 and max(r.y) = 28 and min(char_length(r.cells)) = 26 and max(char_length(r.cells)) = 26 and md5(string_agg(r.cells, '' order by r.y)) = '185c52f653a51c00a4e5d0126e17bc01'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 295 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 447 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 12
    from public.map_closed_rows r where r.map = 'homealley') as homealley_match,
  public.map_block_open('homealley', 5, 4, 0, 'stone') and public.map_block_open('homealley', 5, 4, 0, 'rd_tile_birch') and not public.map_block_open('homealley', 6, 4, 0, 'stone') and not public.map_block_open('homealley', 6, 4, 0, 'rd_tile_birch') and not public.map_block_open('homealley', 26, 5, 0, 'rd_tile_birch') and not public.map_block_open('homealley', 5, 29, 0, 'rd_tile_birch') and public.map_block_open('homealley', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('homealley', 4, 4, 0, 'stone') and not public.map_block_open('homealley', 4, 4, 1, 'rd_tile_birch') as homealley_rule_ok,
  (select count(*) = 30 and min(r.y) = 0 and max(r.y) = 29 and min(char_length(r.cells)) = 31 and max(char_length(r.cells)) = 31 and md5(string_agg(r.cells, '' order by r.y)) = '898d278fd4663463da9b1f73a5946ea9'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 490 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 440 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 0
    from public.map_closed_rows r where r.map = 'homevilla') as homevilla_match,
  public.map_block_open('homevilla', 10, 4, 0, 'stone') and public.map_block_open('homevilla', 10, 4, 0, 'rd_tile_birch') and not public.map_block_open('homevilla', 4, 4, 0, 'stone') and not public.map_block_open('homevilla', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('homevilla', 31, 5, 0, 'rd_tile_birch') and not public.map_block_open('homevilla', 5, 30, 0, 'rd_tile_birch') as homevilla_rule_ok,
  (select count(*) = 22 and min(r.y) = 0 and max(r.y) = 21 and min(char_length(r.cells)) = 33 and max(char_length(r.cells)) = 33 and md5(string_agg(r.cells, '' order by r.y)) = '0a96dda0c777e50cef45bfda078d282d'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 356 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 370 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 0
    from public.map_closed_rows r where r.map = 'cityschool') as cityschool_match,
  public.map_block_open('cityschool', 4, 4, 0, 'stone') and public.map_block_open('cityschool', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('cityschool', 5, 4, 0, 'stone') and not public.map_block_open('cityschool', 5, 4, 0, 'rd_tile_birch') and not public.map_block_open('cityschool', 33, 5, 0, 'rd_tile_birch') and not public.map_block_open('cityschool', 5, 22, 0, 'rd_tile_birch') as cityschool_rule_ok,
  coalesce(nullif(current_setting('lane_maps.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('homealley', 'homevilla', 'cityschool')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('homealley', 'homevilla', 'cityschool')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('lane_maps.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('homealley', 'homevilla', 'cityschool') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
