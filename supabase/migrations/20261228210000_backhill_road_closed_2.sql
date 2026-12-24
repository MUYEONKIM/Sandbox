-- 뒷산 길을 다시 내면서 바뀐 블록 금지 칸을 서버에 넣는다(2026-12-24).
--   2026-12-25에 큰길을 다듬으며 땅이 조금 더 바뀌어 20261228200000_backhill_road_closed.sql의 줄을 마지막 상태로 다시 넣는다.
--   운영에서는 이 파일 하나만 실행하면 된다(200000은 건너뛰어도 되고, 먼저 실행했어도 된다).
--   표 map_closed_rows에서 뒷산(backhill) 74줄만 새 줄로 바꾼다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--     가로 54칸 × 세로 74칸: '0' 1959, '1' 1886(그 가운데 846칸은 땅이 없는 맵 밖), 't' 151. 예전 줄과 다른 칸은 346칸이다.
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 화면 자료(src/game/hills/backhill.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 실행하고 새 화면이 올라가기 전까지는 뒷산의 346칸에서 화면과 서버의 답이 다르다
--   (화면이 놓을 수 있다고 본 칸을 서버가 막거나 그 반대). 2026-12-24에 읽기 전용으로 본 운영 DB에는 뒷산에 놓인 블록이 0개, 머무는 사람이 0명이었다.
-- 다른 작업의 SQL과는 서로 상관없다. 어느 것을 먼저 실행해도 된다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 되돌리기: backhill-road-rollback.sql(뒷산의 줄을 예전 74줄로 되돌린다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 6칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('backhill_road.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'backhill'), false), set_config('backhill_road.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map = 'backhill';
insert into public.map_closed_rows (map, y, cells) values
  ('backhill', 0, '111111111111111111111111111111111111111111111111111111'),
  ('backhill', 1, '111111111111111111111111111101111111111110101100111111'),
  ('backhill', 2, '111111111111111101111111000000000000111101101010011111'),
  ('backhill', 3, '111111111111111101111111tt1t00000010111111000000001111'),
  ('backhill', 4, '111111111111111011111111tt1t00000000111110001000000011'),
  ('backhill', 5, '111111111111100000000010000000010101111101111111001001'),
  ('backhill', 6, '111111111111010110000000000000000000000101000000001111'),
  ('backhill', 7, '1111111111110000000000000000000010101000t1t00000100011'),
  ('backhill', 8, '11111111111001000000000000100000t1t10000t1t00000001111'),
  ('backhill', 9, '11111111110100000000000000010000t1t00000t1t00011011111'),
  ('backhill', 10, '11111111100000000010000001100000t1t1010101001000011111'),
  ('backhill', 11, '111111111000000000011000010000100010000000000111111111'),
  ('backhill', 12, '111111111101000000000001000000000000111010010100111111'),
  ('backhill', 13, '111111000010000000000000010000000010000000000100111111'),
  ('backhill', 14, '111101101000000001000010000100100100000000100111111111'),
  ('backhill', 15, '110001000000000010000000101000000000000000001111111111'),
  ('backhill', 16, '1100100t11t0001000001110000000110010001010101111111111'),
  ('backhill', 17, '1000000t11t00010101101t11t0000101000000000101111111111'),
  ('backhill', 18, '11010tt000000010001100t11tt1t00000t1t00000001111111111'),
  ('backhill', 19, '10000110010000110011010000t1t00000t1t00000000111111111'),
  ('backhill', 20, '110101100000001001110100tt0001001010001001111111111111'),
  ('backhill', 21, '10000tt00000001111110000110010100100011001111111111111'),
  ('backhill', 22, '100010000000001111111100110000000000010001111111111111'),
  ('backhill', 23, '101010000010000011111111tt1000000000011011111111111111'),
  ('backhill', 24, '101010tt0000000001111011111111100000010000000111111111'),
  ('backhill', 25, '111000110000000000000000tt0111111100010000011111111111'),
  ('backhill', 26, '100000tt0000000000000000000000011110011000000111111111'),
  ('backhill', 27, '110001110000100000000000000000011111001000001111111111'),
  ('backhill', 28, '111010000011100000010000000000000111100000100010011111'),
  ('backhill', 29, '110010001010000000000000000000000011110000010000011111'),
  ('backhill', 30, '111110100000000010000111010000000000011000000101000111'),
  ('backhill', 31, '111111100100000101000111100001000000001110010000010111'),
  ('backhill', 32, '1111111100100000000011110100000100000001100000tt010101'),
  ('backhill', 33, '111111100001000000011010000000000000000111000111100001'),
  ('backhill', 34, '111111100101100100000010100000100t11t001110100tt011000'),
  ('backhill', 35, '111111111010000000000t11t0110t11tt11t00111001000101001'),
  ('backhill', 36, '111111100010100000000t11t0110t11t001000t1t1t11t0001011'),
  ('backhill', 37, '11111110tt10110000011000001111010100000t1t1t111010tt01'),
  ('backhill', 38, '111111111100010000011000000000000000000001100000001111'),
  ('backhill', 39, '11111111110000000000000110110000000000000111000011tt01'),
  ('backhill', 40, '111111111100000000000000000000000000000000111000001111'),
  ('backhill', 41, '11111111110000000000000000000000011101tttt111001001111'),
  ('backhill', 42, '1111111111t000111110tt00000000011111111111111000001111'),
  ('backhill', 43, '111111111110000000001110000000011111111111111000010000'),
  ('backhill', 44, '1111111111t0000000001110010010111111111111111000010001'),
  ('backhill', 45, '111111100tt110100000110000000111101111tttt010tt1111011'),
  ('backhill', 46, '11111110111110001000tt100000111110t1110000100111111001'),
  ('backhill', 47, '111111110tt1t11t00000000000011111011101000010tt0111001'),
  ('backhill', 48, '111111101110t11t0000110t1t0001111011101000010000000001'),
  ('backhill', 49, '11111110111100001000001t1t00111110ttt00000000000101011'),
  ('backhill', 50, '111111101011001000110100000011111100001000000001010011'),
  ('backhill', 51, '111111110100000010000111000011111110000000000001111001'),
  ('backhill', 52, '111111100100001000101111100t11111111t00000000001111111'),
  ('backhill', 53, '111111101011100010001111000011111111001000010000111101'),
  ('backhill', 54, '111111111010101000100000000011111111100000010110011011'),
  ('backhill', 55, '1111111100110000000010t0011011111111100000000010010001'),
  ('backhill', 56, '1111111111111000001111111111111111111000000000tt010111'),
  ('backhill', 57, '1111111011111000001111111111111111111t0000000011000011'),
  ('backhill', 58, '1111111001010000100000t00011111110001100000100tt000111'),
  ('backhill', 59, '11111111t100010000000000011111110010110000010110101011'),
  ('backhill', 60, '111111111100001010011111111110000001tt00000t1111000111'),
  ('backhill', 61, '1001111111001000100001111111000000000000000t1t01000011'),
  ('backhill', 62, '010000101000001100001111110100000000001000010000001011'),
  ('backhill', 63, '000100100111001100011111100000101000100000010101111111'),
  ('backhill', 64, '0100000000tt011101111111100110010000001000000001111111'),
  ('backhill', 65, '001110000011000t1111t000000000000000000000010001111111'),
  ('backhill', 66, '110101000011000t1111t000000000000000000000000001111111'),
  ('backhill', 67, '1010100000tt1t0t1111t0000000000tt000000000000001111111'),
  ('backhill', 68, '10101110001t1t0011101100010001011000100100000011111111'),
  ('backhill', 69, '101000000000000111100000000000011000000001111101111111'),
  ('backhill', 70, '1100000100111111100000001111000tt0t1tt1t01111111111111'),
  ('backhill', 71, '1110111100111111100000011111001100t1tt1t01111111111111'),
  ('backhill', 72, '111100000111111110000001111110111100000001111111111111'),
  ('backhill', 73, '111111111111111111111111111111111110011111111111111111');

commit;

-- 확인 select의 칸:
--   board_match 뒷산의 줄 수(74), 한 줄 글자 수(54), 칸 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 바뀐 칸에서 맞게 답함(새로 열린 칸, 새로 막힌 칸, 바닥 타일만 되는 칸, 동쪽과 남쪽 바깥),
--   other_maps_same 다른 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 뒷산의 금지 칸에 이미 놓인 블록이 0개다(false여도 줄은 제대로 들어간 것이다).
select
  (select count(*) = 74 and min(r.y) = 0 and max(r.y) = 73 and min(char_length(r.cells)) = 54 and max(char_length(r.cells)) = 54 and md5(string_agg(r.cells, '' order by r.y)) = 'da35d1884de1794c0de5e88859d87a77'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 1959 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 1886 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 151
    from public.map_closed_rows r where r.map = 'backhill') as board_match,
  public.map_block_open('backhill', 16, 7, 0, 'stone') and public.map_block_open('backhill', 16, 7, 3, 'stone') and public.map_block_open('backhill', 16, 7, 0, 'rd_tile_birch') and not public.map_block_open('backhill', 22, 5, 0, 'stone') and not public.map_block_open('backhill', 22, 5, 0, 'rd_tile_birch') and public.map_block_open('backhill', 33, 34, 0, 'rd_tile_birch') and not public.map_block_open('backhill', 33, 34, 0, 'stone') and not public.map_block_open('backhill', 33, 34, 1, 'rd_tile_birch') and not public.map_block_open('backhill', 54, 40, 0, 'rd_tile_birch') and not public.map_block_open('backhill', 20, 74, 0, 'rd_tile_birch') as rule_ok,
  coalesce(nullif(current_setting('backhill_road.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'backhill'))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'backhill') as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('backhill_road.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map = 'backhill' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
