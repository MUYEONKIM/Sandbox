-- 새 언덕 맵 두 곳(안개 봉우리, 거인 뼈 골짜기)의 블록 금지 칸을 서버에 넣는다(2026-12-24).
--   표 map_closed_rows(20261219000000_hill_reserved.sql)에 두 맵의 줄만 넣는다(모두 109줄). 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--     안개 봉우리(mistpeak) 가로 66칸 × 세로 49칸: '0' 487, '1' 2669(그 가운데 2284칸은 땅이 없는 맵 밖), 't' 78.
--     거인 뼈 골짜기(bonevale) 가로 51칸 × 세로 60칸: '0' 2189, '1' 823(그 가운데 447칸은 땅이 없는 맵 밖), 't' 48.
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 화면 자료(src/game/hills/의 맵 파일)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 지금 배포된 화면에는 이 맵들이 없어 미리 실행해도 달라지는 것이 없다.
-- 다른 작업의 SQL과는 서로 상관없다. 어느 것을 먼저 실행해도 된다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 되돌리기: new-hills-c-rollback.sql(두 맵의 줄만 지운다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 7칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('hills_c.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('mistpeak', 'bonevale')), false), set_config('hills_c.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('mistpeak', 'bonevale');
insert into public.map_closed_rows (map, y, cells) values
  ('mistpeak', 0, '111111111111111111111111111111111111111111111011111111111111111111'),
  ('mistpeak', 1, '111111111111111111111111111111111111111111111011111111111111111111'),
  ('mistpeak', 2, '111111111111111111100001111111111111111111000011100011111111111111'),
  ('mistpeak', 3, '111111000111111111000011111111111111111111010100001011111110001111'),
  ('mistpeak', 4, '111110000101111110000011011111111111111110010001000000111100111111'),
  ('mistpeak', 5, '11111011000t1111t000001100111111111111111101100011100t1111t1001111'),
  ('mistpeak', 6, '11111111100t1111tt1t1t1000111111111111111100000000000t1111t0001111'),
  ('mistpeak', 7, '11111111111111110t1t1t000t111111111111111t00000000t1t0001101001111'),
  ('mistpeak', 8, '1111111111111111100000000t111111111111111t00000010t1t0001111011111'),
  ('mistpeak', 9, '111111111111111111000001111111111111111111110000001000011111111111'),
  ('mistpeak', 10, '111111111111111111000001111111111111111111100100000000111111111111'),
  ('mistpeak', 11, '11111111111111111111tt11111111111111111111101110tt0000111111111111'),
  ('mistpeak', 12, '111111111111111111111111111111111111111111000000110001111111111111'),
  ('mistpeak', 13, '111111111111111111111111111111111111111111100100tt0001111111111111'),
  ('mistpeak', 14, '111111111111111111111111111111111111111111100000001111111111111111'),
  ('mistpeak', 15, '11101111111111111111tt11111111111111111111111100011111111111111111'),
  ('mistpeak', 16, '01001110111111111111001111111111111111111111110tt01111111111111111'),
  ('mistpeak', 17, '111100000001111111110111111111111111111111111111111111111111111111'),
  ('mistpeak', 18, '11100100010011111100tt01111111011111111111111111111111111111111111'),
  ('mistpeak', 19, '111t1t000000011111001100111110000011111111111111111111111111111111'),
  ('mistpeak', 20, '111t1t000000t1111t00tt0t11111t010011111111111111111111111111111111'),
  ('mistpeak', 21, '111t1t000000t1111t11000t11111t01101111111111110tt01111111111111111'),
  ('mistpeak', 22, '111111010000111111110101111110001111111111111000001111111111111111'),
  ('mistpeak', 23, '111000011000111111111111101111tt0111111111100000000011111111111111'),
  ('mistpeak', 24, '111010000001111111111110001111111111111111101100100011111111111111'),
  ('mistpeak', 25, '111100001001111111111111101101111111111111100000011111111111111111'),
  ('mistpeak', 26, '11111000tt11111111111111101001111111111111100000111111111111111111'),
  ('mistpeak', 27, '111111111111111111111111100001111111111111000000011111111111111111'),
  ('mistpeak', 28, '111111111111111111111110000000tt11111111010t1t10000111111111111111'),
  ('mistpeak', 29, '11111110tt011111111111101000001011111111000t1t10101111111111111111'),
  ('mistpeak', 30, '11111110000111111111111000000000t111111t00000000111111111111111111'),
  ('mistpeak', 31, '11111101000011111111110000001000t111111t01100011111111111111111111'),
  ('mistpeak', 32, '111111000000t111111111t0100000001111111111100011111111111111111111'),
  ('mistpeak', 33, '111111011000t111111111t0000000101111111111111111111111111111111111'),
  ('mistpeak', 34, '111111111001111111111110111000011111111111111111111111111111111111'),
  ('mistpeak', 35, '11111111111111111111111100ttt0111111111111111111111111111111111111'),
  ('mistpeak', 36, '111111111111111111111111111111111111111111111111111111111111111111'),
  ('mistpeak', 37, '11111111111111111111111111ttt1111111111111111111111111111111111111'),
  ('mistpeak', 38, '111111111111111111111111000001111111111111111111111111111111111111'),
  ('mistpeak', 39, '111111111111111111111111100000111111111111111111111111111111111111'),
  ('mistpeak', 40, '111111111111111111111111100000111111111111111111111111111111111111'),
  ('mistpeak', 41, '111111111111111111111111100000111111111111111111111111111111111111'),
  ('mistpeak', 42, '111111111111111111111111100001111111111111111111111111111111111111'),
  ('mistpeak', 43, '111111111111111111111111100000111111111111111111111111111111111111'),
  ('mistpeak', 44, '111111111111111111111111100001111111111111111111111111111111111111'),
  ('mistpeak', 45, '111111111111111111111111110000111111111111111111111111111111111111'),
  ('mistpeak', 46, '111111111111111111111111111111111111111111111111111111111111111111'),
  ('mistpeak', 47, '111111111111111111111111111111111111111111111111111111111111111111'),
  ('mistpeak', 48, '111111111111111111111111111111111111111111111111111111111111111111'),
  ('bonevale', 0, '111111111111110000100000000000000011111111111111111'),
  ('bonevale', 1, '111111111111000000000000000000000000001111111111111'),
  ('bonevale', 2, '111111111000000000000000100000000100001111111111111'),
  ('bonevale', 3, '111111110tt1000000000000111001000000000011111111111'),
  ('bonevale', 4, '111111100110000000000000000000000000000001111111111'),
  ('bonevale', 5, '111111000tt0000000000000000tt0000000000000011111111'),
  ('bonevale', 6, '1111100000000000000000000001100100000t1t01000111111'),
  ('bonevale', 7, '111110000010000000000010000tt00000000t1t00000011111'),
  ('bonevale', 8, '111100000111000001100000000100000000111000000001111'),
  ('bonevale', 9, '11100000011100000110000tt00100100000000001000000111'),
  ('bonevale', 10, '111000011111000000001001100000000000000011010000111'),
  ('bonevale', 11, '11000001011000000000000tt00000000000001000000000111'),
  ('bonevale', 12, '100000010100000000011000010000000000001110000000111'),
  ('bonevale', 13, '100000010000000000110100001000110000000110001000111'),
  ('bonevale', 14, '000000000000001000000010000000110000001000011100111'),
  ('bonevale', 15, '000001000100000000000000010000000001000010000010111'),
  ('bonevale', 16, '00000000000001100000000001100000001001t1t0000000111'),
  ('bonevale', 17, '00000000000000000000000001110000001010t1t0000000011'),
  ('bonevale', 18, '1000000000001000t1t00000011100000000000000000000011'),
  ('bonevale', 19, '0000000000011100t1t00000001000000000000000000000011'),
  ('bonevale', 20, '000000000100000000000000010000011000000011000000011'),
  ('bonevale', 21, '000000000101100000000000000100011000000000000001011'),
  ('bonevale', 22, '0000000000t1t01010000000000000000000000000000000011'),
  ('bonevale', 23, '0000001110t1t00000000000000000000000000000011000011'),
  ('bonevale', 24, '000001110000001000000010001000000000110000111100111'),
  ('bonevale', 25, '000000110000001100000000000000001000110010111000011'),
  ('bonevale', 26, '000001111000000000000010001000000011110000000000011'),
  ('bonevale', 27, '100000001000010100000000000000000111110000000000001'),
  ('bonevale', 28, '100000000000000000000010011000000111111100000001001'),
  ('bonevale', 29, '100000000000000001000010000000000001001100000000000'),
  ('bonevale', 30, '100010000000000000000010011000000000000100000000001'),
  ('bonevale', 31, '100000000000101010000000000000000000101001100000000'),
  ('bonevale', 32, '000000000000000000000010001000000000010011000000000'),
  ('bonevale', 33, '001000000000000000000000000000000000000001010000000'),
  ('bonevale', 34, '000100000000001000000010001000110000000000000000001'),
  ('bonevale', 35, '011000000000010000000000000000110000000000001000001'),
  ('bonevale', 36, '000000000001101001100010001000000t1t000000000000001'),
  ('bonevale', 37, '000000000000001001100000000000100t1t000000000000001'),
  ('bonevale', 38, '010000000100000000000000000000000000000000000001001'),
  ('bonevale', 39, '000000000000000001100000000000000000000000000000001'),
  ('bonevale', 40, '0000000t1t0000000010010100000t1t0000000000000000011'),
  ('bonevale', 41, '0000101t1t0000000100000000000t1t0000100111101000011'),
  ('bonevale', 42, '000111000000000001100010000000000000000110000000011'),
  ('bonevale', 43, '10001000000t1t0001100001000000001111100000000110011'),
  ('bonevale', 44, '10000000000t1t0000000010000000001111101000000110011'),
  ('bonevale', 45, '100000000000000000001100000000011101100010000000011'),
  ('bonevale', 46, '100000000000000000111110000000000101111000000000011'),
  ('bonevale', 47, '100000000001010000111110000000000001111000000000011'),
  ('bonevale', 48, '100000010000001000111110000000000001111000000000111'),
  ('bonevale', 49, '101000000001111000111110000000000001100110000000111'),
  ('bonevale', 50, '100000000001100000000000000100000001101001000011111'),
  ('bonevale', 51, '11000000000000000000010000000tt00001100000010001111'),
  ('bonevale', 52, '111000000000000010001100000001100011100001100011111'),
  ('bonevale', 53, '11111000000000001100000000000tt01111100011000011111'),
  ('bonevale', 54, '111111000000000000000000000000001111110000000011111'),
  ('bonevale', 55, '111111100100000000000000000100011111000000000111111'),
  ('bonevale', 56, '111111111100000000000000000000011111000000001111111'),
  ('bonevale', 57, '111111111110000000000111111100001111001000111111111'),
  ('bonevale', 58, '111111111111100100000111111100001111000111111111111'),
  ('bonevale', 59, '111111111111111111001111111100001111111111111111111');

commit;

-- 확인 select의 칸:
--   board_match 두 맵의 줄 수, 한 줄 글자 수, 칸 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 두 맵에서 맞게 답함(놓을 수 있는 칸, 꾸밈 칸, 물, 다리, 비탈과 계단, 맵 밖 빈 칸, 바닥 타일만 되는 칸, 동쪽과 남쪽 바깥),
--   other_maps_same 다른 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함, policy_kept 블록 넣기 정책이 함수를 한 번 씀,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같고 원래 있던 다섯 가지가 모두 있음,
--   no_blocks_on_closed 두 맵의 금지 칸에 이미 놓인 블록이 0개다(false여도 줄은 제대로 들어간 것이다).
select
  (select count(*) = 2 and bool_and((map = 'mistpeak' and n = 49 and lo = 0 and hi = 48 and wmin = 66 and wmax = 66 and h = '65a04dc97e26e7f3d0f8115ea3da97c0' and n0 = 487 and n1 = 2669 and nt = 78)
      or (map = 'bonevale' and n = 60 and lo = 0 and hi = 59 and wmin = 51 and wmax = 51 and h = 'f7500e44d9c559e88e753a9380887617' and n0 = 2189 and n1 = 823 and nt = 48))
    from (select r.map, count(*) as n, min(r.y) as lo, max(r.y) as hi, min(char_length(r.cells)) as wmin, max(char_length(r.cells)) as wmax, md5(string_agg(r.cells, '' order by r.y)) as h,
        sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) as n0, sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) as n1, sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) as nt
      from public.map_closed_rows r where r.map in ('mistpeak', 'bonevale') group by r.map) m) as board_match,
  public.map_block_open('mistpeak', 32, 23, 0, 'stone') and public.map_block_open('mistpeak', 32, 23, 0, 'rd_tile_birch') and public.map_block_open('mistpeak', 32, 23, 3, 'stone') and public.map_block_open('mistpeak', 61, 3, 0, 'rd_tile_birch') and public.map_block_open('mistpeak', 26, 45, 0, 'rd_tile_birch') and public.map_block_open('mistpeak', 31, 23, 0, 'rd_tile_birch')
      and not public.map_block_open('mistpeak', 66, 3, 0, 'rd_tile_birch') and not public.map_block_open('mistpeak', 26, 49, 0, 'rd_tile_birch') and not public.map_block_open('mistpeak', 49, 25, 0, 'rd_tile_birch') and not public.map_block_open('mistpeak', 31, 24, 0, 'rd_tile_birch') and not public.map_block_open('mistpeak', 44, 28, 0, 'rd_tile_birch') and not public.map_block_open('mistpeak', 33, 24, 0, 'rd_tile_birch') and not public.map_block_open('mistpeak', 33, 22, 0, 'stone') and not public.map_block_open('mistpeak', 33, 22, 0, 'rd_tile_birch') and not public.map_block_open('mistpeak', 31, 23, 0, 'stone') and not public.map_block_open('mistpeak', 31, 23, 1, 'rd_tile_birch')
    and public.map_block_open('bonevale', 25, 29, 0, 'stone') and public.map_block_open('bonevale', 25, 29, 0, 'rd_tile_birch') and public.map_block_open('bonevale', 25, 29, 3, 'stone') and public.map_block_open('bonevale', 50, 29, 0, 'rd_tile_birch') and public.map_block_open('bonevale', 18, 59, 0, 'rd_tile_birch') and public.map_block_open('bonevale', 33, 36, 0, 'rd_tile_birch')
      and not public.map_block_open('bonevale', 51, 29, 0, 'rd_tile_birch') and not public.map_block_open('bonevale', 18, 60, 0, 'rd_tile_birch') and not public.map_block_open('bonevale', 34, 36, 0, 'rd_tile_birch') and not public.map_block_open('bonevale', 35, 43, 0, 'rd_tile_birch') and not public.map_block_open('bonevale', 25, 30, 0, 'stone') and not public.map_block_open('bonevale', 25, 30, 0, 'rd_tile_birch') and not public.map_block_open('bonevale', 33, 36, 0, 'stone') and not public.map_block_open('bonevale', 33, 36, 1, 'rd_tile_birch') as rule_ok,
  coalesce(nullif(current_setting('hills_c.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('mistpeak', 'bonevale')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('mistpeak', 'bonevale')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  (select cmd = 'INSERT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and (char_length(with_check) - char_length(replace(with_check, 'map_block_open', ''))) / 14 = 1
    from pg_policies where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks') as policy_kept,
  coalesce(nullif(current_setting('hills_c.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    and (select count(distinct tablename || ':' || cmd) from pg_policies where schemaname = 'public'
      and tablename || ':' || cmd in ('blocks:DELETE', 'blocks:INSERT', 'profiles:UPDATE', 'town_decor_removed:INSERT', 'town_floor_removed:INSERT')) = 5 as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('mistpeak', 'bonevale') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
