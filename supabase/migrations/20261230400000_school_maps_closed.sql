-- 새 언덕 방식 맵 세 곳(cityschool, schoolyard, schoolback)의 블록 금지 칸을 서버에 넣는다(2026-12-25).
--   표 map_closed_rows(20261219000000_hill_reserved.sql)에 이 세 맵의 줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸(맵 밖 포함), 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--     cityschool: 가로 33칸 × 세로 22칸, '0' 372, '1' 354, 't' 0 (확인 칸: 놓을 수 있는 칸 (4, 4), 막힌 칸 (5, 4))
--     schoolyard: 가로 39칸 × 세로 40칸, '0' 965, '1' 588, 't' 7 (확인 칸: 놓을 수 있는 칸 (4, 4), 막힌 칸 (16, 4), 바닥 타일만 되는 칸 (25, 11))
--     schoolback: 가로 25칸 × 세로 26칸, '0' 225, '1' 423, 't' 2 (확인 칸: 놓을 수 있는 칸 (7, 4), 막힌 칸 (4, 4), 바닥 타일만 되는 칸 (8, 5))
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 화면 자료(src/game/hills/<맵>.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 지금 배포된 화면에는 이 맵들이 없어 미리 실행해도 달라지는 것이 없다.
-- 다른 작업의 SQL과는 서로 상관없다. 어느 것을 먼저 실행해도 된다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 플레이어의 재화, 물건, 기록, 블록은 건드리지 않는다.
-- 되돌리기: delete from public.map_closed_rows where map in ('cityschool', 'schoolyard', 'schoolback');
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 10칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다. 같은 select가 20261230400000_school_maps_closed_check.sql.txt에 있다).
--   <맵>_match 줄 수, 한 줄 글자 수, 칸 수, 내용(md5)이 새 화면과 같음,
--   <맵>_rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 바닥 타일만 되는 칸, 동쪽과 남쪽 바깥),
--   other_maps_same 다른 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 이 맵들의 금지 칸에 이미 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('school_maps.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityschool', 'schoolyard', 'schoolback')), false), set_config('school_maps.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('cityschool', 'schoolyard', 'schoolback');
insert into public.map_closed_rows (map, y, cells) values
  ('cityschool', 0, '111111111111111111111111111111111'),
  ('cityschool', 1, '111111111111111111111111111111111'),
  ('cityschool', 2, '111111111111011000000101111111111'),
  ('cityschool', 3, '110101000010011010100000000000001'),
  ('cityschool', 4, '110001000010011111110010100000001'),
  ('cityschool', 5, '110101000010111111111111100001101'),
  ('cityschool', 6, '111100000000111111111111100000001'),
  ('cityschool', 7, '111111000011111111111111100000001'),
  ('cityschool', 8, '110000000011111111101111100000001'),
  ('cityschool', 9, '101000000001111111101111110001011'),
  ('cityschool', 10, '100000000001111111101111100000001'),
  ('cityschool', 11, '110000000001111100000000000000101'),
  ('cityschool', 12, '100000000000000000000000000000101'),
  ('cityschool', 13, '100000000000000000000000000000001'),
  ('cityschool', 14, '100010000100001000001000100000011'),
  ('cityschool', 15, '110000000000000000000000000001001'),
  ('cityschool', 16, '111000001010010000101001000010101'),
  ('cityschool', 17, '110000000000000000000000000000001'),
  ('cityschool', 18, '110000000000000000000000000000001'),
  ('cityschool', 19, '110101110000110111000011011100001'),
  ('cityschool', 20, '111111111111111111111111111111111'),
  ('cityschool', 21, '111111111111111111111111111111111'),
  ('schoolyard', 0, '111111111111111111111111111111111111111'),
  ('schoolyard', 1, '111111111111111111111111111111111111111'),
  ('schoolyard', 2, '111001000100101010101010101010101111111'),
  ('schoolyard', 3, '110000000000000000000000000000000000001'),
  ('schoolyard', 4, '110000000000000011111111111111110100001'),
  ('schoolyard', 5, '110000110000100011111111111111110100001'),
  ('schoolyard', 6, '111001111100000011111111111111111000011'),
  ('schoolyard', 7, '110001111100000011111111111111110000001'),
  ('schoolyard', 8, '110000110000000011111111111111110100101'),
  ('schoolyard', 9, '111000000000000011111111111111110000011'),
  ('schoolyard', 10, '110000000001110000001111100000001000001'),
  ('schoolyard', 11, '1111111111111111111111111t1111111100111'),
  ('schoolyard', 12, '110000000000000000001111110100000000001'),
  ('schoolyard', 13, '11000000000000000010tttttt0111100000001'),
  ('schoolyard', 14, '110000000000110110000000000111100000011'),
  ('schoolyard', 15, '111111110000000000000000000000000000001'),
  ('schoolyard', 16, '111111110000000000000000000000000000001'),
  ('schoolyard', 17, '111111111110000000000000000000000010001'),
  ('schoolyard', 18, '111111111110000000000000000000000000011'),
  ('schoolyard', 19, '111111111110000000000000000000000000001'),
  ('schoolyard', 20, '111111111110000000000000000000000000101'),
  ('schoolyard', 21, '111111111110000000000000000000000100101'),
  ('schoolyard', 22, '111111110000000000000000000000000000001'),
  ('schoolyard', 23, '110000000000001000000000000000100000111'),
  ('schoolyard', 24, '110000000100001000000000000000100000101'),
  ('schoolyard', 25, '111110000000001000000000000000100000001'),
  ('schoolyard', 26, '110000000000000000000000000000000000001'),
  ('schoolyard', 27, '111110000000000000000000000000000000101'),
  ('schoolyard', 28, '110000000000000000000000000000000100101'),
  ('schoolyard', 29, '110000000000000000000000000000000000001'),
  ('schoolyard', 30, '110110010000000000000000000000000000001'),
  ('schoolyard', 31, '110110010000000000000000000000000010011'),
  ('schoolyard', 32, '110000000000000000000000000000000000001'),
  ('schoolyard', 33, '110000000000000000000000000000000000001'),
  ('schoolyard', 34, '110000000000000000000000000000000000001'),
  ('schoolyard', 35, '111000000100000000000000000000000000011'),
  ('schoolyard', 36, '110000000000000010010000000110110100001'),
  ('schoolyard', 37, '111000100010001000111111111110000001011'),
  ('schoolyard', 38, '111111111111111111111111111111111111111'),
  ('schoolyard', 39, '111111111111111111111111111111111111111'),
  ('schoolback', 0, '1111111111111111111111111'),
  ('schoolback', 1, '1111111101010000001111111'),
  ('schoolback', 2, '1111100000000000001101111'),
  ('schoolback', 3, '1111110000000000001110111'),
  ('schoolback', 4, '1111111000000000000001111'),
  ('schoolback', 5, '11111110t0001000111111111'),
  ('schoolback', 6, '1111111111100101111111111'),
  ('schoolback', 7, '1111111111111000111111111'),
  ('schoolback', 8, '1111111111111101110001111'),
  ('schoolback', 9, '1111111111111111111001111'),
  ('schoolback', 10, '1111111111111111111001111'),
  ('schoolback', 11, '1111111111111110111001111'),
  ('schoolback', 12, '1111011111111100111001101'),
  ('schoolback', 13, '11110000t1111100100001101'),
  ('schoolback', 14, '1101000000001000000000001'),
  ('schoolback', 15, '1111100000000000000000101'),
  ('schoolback', 16, '1111000000000000000000001'),
  ('schoolback', 17, '1111100000000000000011001'),
  ('schoolback', 18, '1111100100000000000001011'),
  ('schoolback', 19, '1111000000000000100111111'),
  ('schoolback', 20, '1111010000000000101111111'),
  ('schoolback', 21, '1111000000000001101111111'),
  ('schoolback', 22, '1111111010110011100111111'),
  ('schoolback', 23, '1111111111111111111111111'),
  ('schoolback', 24, '1111111111111111111111111'),
  ('schoolback', 25, '1111111111111111111111111');

commit;

select
  (select count(*) = 22 and min(r.y) = 0 and max(r.y) = 21 and min(char_length(r.cells)) = 33 and max(char_length(r.cells)) = 33 and md5(string_agg(r.cells, '' order by r.y)) = 'f7791637264495c1ff5932da20fdfcf2'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 372 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 354 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 0
    from public.map_closed_rows r where r.map = 'cityschool') as cityschool_match,
  public.map_block_open('cityschool', 4, 4, 0, 'stone') and public.map_block_open('cityschool', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('cityschool', 5, 4, 0, 'stone') and not public.map_block_open('cityschool', 5, 4, 0, 'rd_tile_birch') and not public.map_block_open('cityschool', 33, 5, 0, 'rd_tile_birch') and not public.map_block_open('cityschool', 5, 22, 0, 'rd_tile_birch') as cityschool_rule_ok,
  (select count(*) = 40 and min(r.y) = 0 and max(r.y) = 39 and min(char_length(r.cells)) = 39 and max(char_length(r.cells)) = 39 and md5(string_agg(r.cells, '' order by r.y)) = 'cf93ef15b21c35533c97a76b071b41f1'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 965 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 588 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 7
    from public.map_closed_rows r where r.map = 'schoolyard') as schoolyard_match,
  public.map_block_open('schoolyard', 4, 4, 0, 'stone') and public.map_block_open('schoolyard', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('schoolyard', 16, 4, 0, 'stone') and not public.map_block_open('schoolyard', 16, 4, 0, 'rd_tile_birch') and not public.map_block_open('schoolyard', 39, 5, 0, 'rd_tile_birch') and not public.map_block_open('schoolyard', 5, 40, 0, 'rd_tile_birch') and public.map_block_open('schoolyard', 25, 11, 0, 'rd_tile_birch') and not public.map_block_open('schoolyard', 25, 11, 0, 'stone') and not public.map_block_open('schoolyard', 25, 11, 1, 'rd_tile_birch') as schoolyard_rule_ok,
  (select count(*) = 26 and min(r.y) = 0 and max(r.y) = 25 and min(char_length(r.cells)) = 25 and max(char_length(r.cells)) = 25 and md5(string_agg(r.cells, '' order by r.y)) = 'dd6315507f9873dd17cca5a6c98642f3'
      and sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) = 225 and sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) = 423 and sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) = 2
    from public.map_closed_rows r where r.map = 'schoolback') as schoolback_match,
  public.map_block_open('schoolback', 7, 4, 0, 'stone') and public.map_block_open('schoolback', 7, 4, 0, 'rd_tile_birch') and not public.map_block_open('schoolback', 4, 4, 0, 'stone') and not public.map_block_open('schoolback', 4, 4, 0, 'rd_tile_birch') and not public.map_block_open('schoolback', 25, 5, 0, 'rd_tile_birch') and not public.map_block_open('schoolback', 5, 26, 0, 'rd_tile_birch') and public.map_block_open('schoolback', 8, 5, 0, 'rd_tile_birch') and not public.map_block_open('schoolback', 8, 5, 0, 'stone') and not public.map_block_open('schoolback', 8, 5, 1, 'rd_tile_birch') as schoolback_rule_ok,
  coalesce(nullif(current_setting('school_maps.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityschool', 'schoolyard', 'schoolback')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityschool', 'schoolyard', 'schoolback')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('school_maps.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('cityschool', 'schoolyard', 'schoolback') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
