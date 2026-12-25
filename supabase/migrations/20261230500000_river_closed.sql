-- 강변 맵 셋의 블록 금지 칸(2026-12-25). 20261230100000_downtown_closed.sql 다음에 실행한다.
--   표 map_closed_rows에 강변 맵 셋(cityriver, riverdock, riverbridge)의 줄을 넣는다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--      cityriver: 가로 44칸 × 세로 28칸, '0' 357, '1' 827, 't' 48, 사람이 서는 칸 (16, 23)
--      riverdock: 가로 30칸 × 세로 30칸, '0' 170, '1' 688, 't' 42, 사람이 서는 칸 (22, 16)
--      riverbridge: 가로 28칸 × 세로 28칸, '0' 236, '1' 538, 't' 10, 사람이 서는 칸 (22, 13)
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 강물, 부두, 다리, 비탈은 모두 막힌 칸이다. 사람이 서는 칸과 정류장에 서는 칸은 화면에 사람이 아직 없어도 막아 둔다.
--   번화가 사거리(citydown)는 서쪽 길 끝의 가림막을 치우고 강변 산책로로 이었지만 길 끝 칸이 그대로 막힌 칸이라 줄이 달라지지 않는다. 주택가(cityhomes)와 함께 확인만 한다. 표 줄(blocks)은 건드리지 않는다.
--
-- 배포 순서: 이 파일 → 20261230510000_river_fishing.sql → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 스스로 멈추는 때: 넣은 줄의 금지 칸에 블록이 있을 때.
-- 되돌리기: 공유 노트의 river-closed-rollback.sql(이 파일을 실행하기 바로 전의 줄로 돌아간다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 8칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   board_match 세 맵의 줄 수, 한 줄 글자 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 바닥 타일만 되는 칸, 사람이 서는 칸, 맵 밖),
--   homes_same 주택가의 줄이 그대로임, crossing_same 번화가 사거리의 줄이 그대로임,
--   other_maps_same 그 밖의 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 세 맵의 금지 칸에 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('river_out.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityriver', 'riverdock', 'riverbridge')), false), set_config('river_out.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('cityriver', 'riverdock', 'riverbridge');
insert into public.map_closed_rows (map, y, cells) values
  ('cityriver', 0, '11111111111111111111111111111111111111111111'),
  ('cityriver', 1, '11111111111111111111111111111111111111111111'),
  ('cityriver', 2, '11111111111111111111111111111111111111111111'),
  ('cityriver', 3, '11111111111111111111111111111111111111111111'),
  ('cityriver', 4, '11111111111111111111111111111111111111111111'),
  ('cityriver', 5, '11111111111111111111111111111111111111111111'),
  ('cityriver', 6, '11111111111111111111111111111111111111111111'),
  ('cityriver', 7, '11111111111111111111111111111111111111111111'),
  ('cityriver', 8, '11111111111111111111111111111111111111111111'),
  ('cityriver', 9, '11111111111111111111111111111111111111111111'),
  ('cityriver', 10, '11111111111111111111111111111111111111111111'),
  ('cityriver', 11, '11111111111111111111111111111111111111111111'),
  ('cityriver', 12, '11101111110011011101100001101111010001001111'),
  ('cityriver', 13, '11100000000000000000000000000000000000000111'),
  ('cityriver', 14, '11100000000000000000000000000000000000000111'),
  ('cityriver', 15, '1111tttt11t111t1tt1ttt1t11tt111t1t11ttt11111'),
  ('cityriver', 16, '11111111111111111111111111111111111111111111'),
  ('cityriver', 17, 't1111tttttttttttt1tttt1ttt1t111111ttttt1tt1t'),
  ('cityriver', 18, '01011000010000010110000110001111100000011010'),
  ('cityriver', 19, '00000000000010000000000110111111100000000000'),
  ('cityriver', 20, '00000000000000000000000011001111100000000111'),
  ('cityriver', 21, '00011100001100100110010011001111101101100111'),
  ('cityriver', 22, '10000000000000000000000000001111100000000111'),
  ('cityriver', 23, '10000000000000001000000000001111100000000111'),
  ('cityriver', 24, '10000000000000000000000000000000000000000111'),
  ('cityriver', 25, '10000000000000000000000000000000000000000111'),
  ('cityriver', 26, '11111111111111111111111111111111111111111111'),
  ('cityriver', 27, '11111111111111111111111111111111111111111111'),
  ('riverdock', 0, '111111111111111111111111111111'),
  ('riverdock', 1, '111111111111111111111111111111'),
  ('riverdock', 2, '111111111111111111111111111111'),
  ('riverdock', 3, '111111111111111111111111111111'),
  ('riverdock', 4, '111111111111111111111111111111'),
  ('riverdock', 5, '111111111111111111111111111111'),
  ('riverdock', 6, '111111111111111111111111111111'),
  ('riverdock', 7, '111111111111111111111111111111'),
  ('riverdock', 8, '111111111111111111111111111111'),
  ('riverdock', 9, '111111111111111111111111111111'),
  ('riverdock', 10, '111111111111111111111111111111'),
  ('riverdock', 11, '111111111111111111111111111111'),
  ('riverdock', 12, '111111111111111111111111111111'),
  ('riverdock', 13, '111111111111111111111111111111'),
  ('riverdock', 14, '111111111111111111111111111111'),
  ('riverdock', 15, '111111111111111111111111111111'),
  ('riverdock', 16, '010011100101ttt010010111101111'),
  ('riverdock', 17, '000000000000000000000000000111'),
  ('riverdock', 18, '000000000000000000000000000111'),
  ('riverdock', 19, '000001111111000100111110110111'),
  ('riverdock', 20, '001100111110000010111110000111'),
  ('riverdock', 21, '000000111110000000111111000000'),
  ('riverdock', 22, '100000111110000000111110000001'),
  ('riverdock', 23, '100000111110000000111110000000'),
  ('riverdock', 24, '101000000000000000111110000000'),
  ('riverdock', 25, '1tttt11ttt1tttttt1ttt11ttt1tt1'),
  ('riverdock', 26, '111111111111111111111111111111'),
  ('riverdock', 27, 't11t11ttt11tttttttt11ttt11tt11'),
  ('riverdock', 28, '111111111111111111111111111111'),
  ('riverdock', 29, '111111111111111111111111111111'),
  ('riverbridge', 0, '1111111111111111111111111111'),
  ('riverbridge', 1, '1111111111111111111111111111'),
  ('riverbridge', 2, '1111111111111111111111111111'),
  ('riverbridge', 3, '1111111111111111111111111111'),
  ('riverbridge', 4, '1111111111111111111111111111'),
  ('riverbridge', 5, '1111111111111111111111111111'),
  ('riverbridge', 6, '1111111111111111111111111111'),
  ('riverbridge', 7, '1111111111111111111111111111'),
  ('riverbridge', 8, '1111111111111111111111111111'),
  ('riverbridge', 9, '1111111111111111111111111111'),
  ('riverbridge', 10, '1111111111111111111111111111'),
  ('riverbridge', 11, '1111111111111111111111111111'),
  ('riverbridge', 12, '1111111111111111111111111111'),
  ('riverbridge', 13, '1110111001101tt1010000101000'),
  ('riverbridge', 14, '1110000000000000001001001010'),
  ('riverbridge', 15, '111000000100tttt001000001010'),
  ('riverbridge', 16, '1110101100001111011001000000'),
  ('riverbridge', 17, '1110110101101111000000100100'),
  ('riverbridge', 18, '1101110000001111000010000001'),
  ('riverbridge', 19, '0111101100101111010000010000'),
  ('riverbridge', 20, '000101100000tttt100000100110'),
  ('riverbridge', 21, '0000000000000000000000000001'),
  ('riverbridge', 22, '0000000000000000000000000001'),
  ('riverbridge', 23, '0000000000000000000000000001'),
  ('riverbridge', 24, '0000000100000000000010000000'),
  ('riverbridge', 25, '1111111111111111111111111111'),
  ('riverbridge', 26, '1111111111111111111111111111'),
  ('riverbridge', 27, '1111111111111111111111111111');

-- 넣은 줄의 금지 칸에 이미 블록이 있으면 멈춘다.
do $$
begin
  if exists (select 1 from public.blocks b where b.map in ('cityriver', 'riverdock', 'riverbridge') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) then
    raise exception '금지 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

commit;

select
  (select count(*) = 28 and min(r.y) = 0 and max(r.y) = 27 and min(char_length(r.cells)) = 44 and max(char_length(r.cells)) = 44 and md5(string_agg(r.cells, '' order by r.y)) = '5a07fd70c2171ad999732960bc4ed3cb'
    from public.map_closed_rows r where r.map = 'cityriver')
    and (select count(*) = 30 and min(r.y) = 0 and max(r.y) = 29 and min(char_length(r.cells)) = 30 and max(char_length(r.cells)) = 30 and md5(string_agg(r.cells, '' order by r.y)) = '982f76303218790da3768ad71508d7ff'
    from public.map_closed_rows r where r.map = 'riverdock')
    and (select count(*) = 28 and min(r.y) = 0 and max(r.y) = 27 and min(char_length(r.cells)) = 28 and max(char_length(r.cells)) = 28 and md5(string_agg(r.cells, '' order by r.y)) = '49efe77da3b40c1f5f65456041fcc16a'
    from public.map_closed_rows r where r.map = 'riverbridge') as board_match,
  public.map_block_open('cityriver', 14, 14, 0, 'stone') and public.map_block_open('cityriver', 14, 14, 0, 'rd_tile_birch') and not public.map_block_open('cityriver', 41, 14, 0, 'stone') and not public.map_block_open('cityriver', 41, 14, 0, 'rd_tile_birch') and not public.map_block_open('cityriver', 44, 1, 0, 'rd_tile_birch') and not public.map_block_open('cityriver', 1, 28, 0, 'rd_tile_birch') and public.map_block_open('cityriver', 14, 15, 0, 'rd_tile_birch') and not public.map_block_open('cityriver', 14, 15, 0, 'stone') and not public.map_block_open('cityriver', 14, 15, 1, 'rd_tile_birch') and not public.map_block_open('cityriver', 16, 23, 0, 'rd_tile_birch')
    and public.map_block_open('riverdock', 10, 16, 0, 'stone') and public.map_block_open('riverdock', 10, 16, 0, 'rd_tile_birch') and not public.map_block_open('riverdock', 10, 15, 0, 'stone') and not public.map_block_open('riverdock', 10, 15, 0, 'rd_tile_birch') and not public.map_block_open('riverdock', 30, 1, 0, 'rd_tile_birch') and not public.map_block_open('riverdock', 1, 30, 0, 'rd_tile_birch') and public.map_block_open('riverdock', 12, 16, 0, 'rd_tile_birch') and not public.map_block_open('riverdock', 12, 16, 0, 'stone') and not public.map_block_open('riverdock', 12, 16, 1, 'rd_tile_birch') and not public.map_block_open('riverdock', 22, 16, 0, 'rd_tile_birch')
    and public.map_block_open('riverbridge', 9, 14, 0, 'stone') and public.map_block_open('riverbridge', 9, 14, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 18, 14, 0, 'stone') and not public.map_block_open('riverbridge', 18, 14, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 28, 1, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 1, 28, 0, 'rd_tile_birch') and public.map_block_open('riverbridge', 12, 15, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 12, 15, 0, 'stone') and not public.map_block_open('riverbridge', 12, 15, 1, 'rd_tile_birch') and not public.map_block_open('riverbridge', 22, 13, 0, 'rd_tile_birch') as rule_ok,
  (select count(*) = 47 and md5(string_agg(r.cells, '' order by r.y)) = '5ccac333249a683f0db1a919bbad9187' from public.map_closed_rows r where r.map = 'cityhomes') as homes_same,
  (select count(*) = 34 and md5(string_agg(r.cells, '' order by r.y)) = 'e44ef091a9de1603f5828ffa1ed56b91' from public.map_closed_rows r where r.map = 'citydown') as crossing_same,
  coalesce(nullif(current_setting('river_out.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityriver', 'riverdock', 'riverbridge')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('cityriver', 'riverdock', 'riverbridge')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('river_out.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('cityriver', 'riverdock', 'riverbridge') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
