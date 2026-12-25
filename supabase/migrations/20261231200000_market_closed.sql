-- 시장 골목 맵 둘의 블록 금지 칸과 뒷골목의 바뀐 줄(2026-12-25). 20261230500000_river_closed.sql 다음에 실행한다.
--   표 map_closed_rows에 새 맵 둘(citymarket, marketyard)의 줄을 넣고, 남쪽 끝을 연 번화가 뒷골목(downalley)의 줄을 새 화면에 맞춘다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--      citymarket: 가로 40칸 × 세로 26칸, '0' 583, '1' 457, 't' 0, 사람이 서는 칸 (11, 6), (24, 6)
--      marketyard: 가로 26칸 × 세로 26칸, '0' 445, '1' 231, 't' 0
--      downalley: 가로 20칸 × 세로 24칸, '0' 126, '1' 354, 't' 0
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 사람이 서는 칸과 정류장에 서는 칸은 화면에 사람이 아직 없어도 막아 둔다.
--   뒷골목: 남쪽 끝(x 4~5)을 열면서 그 어귀의 칸 (3, 21), (4, 21), (5, 21), (6, 21)이 새로 막힌다(길 끝 가까이에는 블록을 놓지 못한다). 풀리는 칸은 없다. 2026-12-25 운영에서 읽었을 때 뒷골목에 놓인 블록은 0개였다.
--   표 줄(blocks)은 건드리지 않는다.
--
-- 배포 순서: 이 파일 → 20261231210000_city_stamps_market.sql → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 스스로 멈추는 때: 넣은 줄의 금지 칸에 블록이 있을 때.
-- 되돌리기: 공유 노트의 market-closed-rollback.sql(이 파일을 실행하기 바로 전의 줄로 돌아간다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 6칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   board_match 세 맵의 줄 수, 한 줄 글자 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 사람이 서는 칸, 맵 밖, 뒷골목의 새로 막힌 칸),
--   other_maps_same 그 밖의 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 세 맵의 금지 칸에 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('market_out.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citymarket', 'marketyard', 'downalley')), false), set_config('market_out.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('citymarket', 'marketyard', 'downalley');
insert into public.map_closed_rows (map, y, cells) values
  ('citymarket', 0, '0111110111000010100111111101111111000000'),
  ('citymarket', 1, '0111110111000000001111101111111111011100'),
  ('citymarket', 2, '0111110111001000000111101111111111011100'),
  ('citymarket', 3, '0111110111000111110111111111111100011100'),
  ('citymarket', 4, '0000000000000111110000100001111100000000'),
  ('citymarket', 5, '0111100001100111111101010011111110000000'),
  ('citymarket', 6, '0111100011111111111111111111100010000010'),
  ('citymarket', 7, '0111100000000111110000000000000000000000'),
  ('citymarket', 8, '0111100000000111110000000000000011100000'),
  ('citymarket', 9, '0000000000000111110000000000000001100100'),
  ('citymarket', 10, '0011100100011100001100111110000010000000'),
  ('citymarket', 11, '0011100100000000000000011000100001110010'),
  ('citymarket', 12, '0011100100010000000001000001100001110000'),
  ('citymarket', 13, '0000000100010000000001100000100000000000'),
  ('citymarket', 14, '0000000100000000111111100001100000001010'),
  ('citymarket', 15, '1110010100001000111111100100000000001010'),
  ('citymarket', 16, '1111111000011110111111111110111111101100'),
  ('citymarket', 17, '1110000000000000111110000000000000011000'),
  ('citymarket', 18, '1110000000000000111110000000000000001110'),
  ('citymarket', 19, '1110000000000000111110000000000000011110'),
  ('citymarket', 20, '1111101100011110000011110000001111101010'),
  ('citymarket', 21, '1111111111111111111111111100000000001001'),
  ('citymarket', 22, '0111100000000000000011111000111111111000'),
  ('citymarket', 23, '0111100111111101110000111111111110000000'),
  ('citymarket', 24, '0000000111111000101011001111110100111101'),
  ('citymarket', 25, '1000010000000010000100001111110000111100'),
  ('marketyard', 0, '11010110011111111101010101'),
  ('marketyard', 1, '00010101111111110000110010'),
  ('marketyard', 2, '11101101101111110100111101'),
  ('marketyard', 3, '01000000000000000000010000'),
  ('marketyard', 4, '11001100001000101111100000'),
  ('marketyard', 5, '01001000010000101111101100'),
  ('marketyard', 6, '10000000000000001111101100'),
  ('marketyard', 7, '00100000100000111111100000'),
  ('marketyard', 8, '01000000000100001111111100'),
  ('marketyard', 9, '10100000000000001111100000'),
  ('marketyard', 10, '01100000000000001111101100'),
  ('marketyard', 11, '00100000000100000000110000'),
  ('marketyard', 12, '11100001000000000001001001'),
  ('marketyard', 13, '01000000001000000000000000'),
  ('marketyard', 14, '00000000110000011000000000'),
  ('marketyard', 15, '11000000110000011000000011'),
  ('marketyard', 16, '01000000000000100100000000'),
  ('marketyard', 17, '00000000000000000010000001'),
  ('marketyard', 18, '11100110000000000000000001'),
  ('marketyard', 19, '10100000000001111111000011'),
  ('marketyard', 20, '11000000000001111111000000'),
  ('marketyard', 21, '01000000000000000000000010'),
  ('marketyard', 22, '00101101110000101011110111'),
  ('marketyard', 23, '11000001110101101100110101'),
  ('marketyard', 24, '10101010101011110010111010'),
  ('marketyard', 25, '00110010000110011001001101'),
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
  ('downalley', 21, '11111111111110100111'),
  ('downalley', 22, '11111111111111111111'),
  ('downalley', 23, '11111111111111111111');

-- 넣은 줄의 금지 칸에 이미 블록이 있으면 멈춘다.
do $$
begin
  if exists (select 1 from public.blocks b where b.map in ('citymarket', 'marketyard', 'downalley') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) then
    raise exception '금지 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

commit;

select
  (select count(*) = 26 and min(r.y) = 0 and max(r.y) = 25 and min(char_length(r.cells)) = 40 and max(char_length(r.cells)) = 40 and md5(string_agg(r.cells, '' order by r.y)) = '5563cff59cc6673cf9ef408c022a7f80'
    from public.map_closed_rows r where r.map = 'citymarket')
    and (select count(*) = 26 and min(r.y) = 0 and max(r.y) = 25 and min(char_length(r.cells)) = 26 and max(char_length(r.cells)) = 26 and md5(string_agg(r.cells, '' order by r.y)) = '134c4b8ceafe22a98a125dd952370952'
    from public.map_closed_rows r where r.map = 'marketyard')
    and (select count(*) = 24 and min(r.y) = 0 and max(r.y) = 23 and min(char_length(r.cells)) = 20 and max(char_length(r.cells)) = 20 and md5(string_agg(r.cells, '' order by r.y)) = '04bd082af621d99c092a2c92cf987c6e'
    from public.map_closed_rows r where r.map = 'downalley') as board_match,
  public.map_block_open('citymarket', 13, 13, 0, 'stone') and public.map_block_open('citymarket', 13, 13, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 21, 13, 0, 'stone') and not public.map_block_open('citymarket', 21, 13, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 40, 1, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 1, 26, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 11, 6, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 24, 6, 0, 'rd_tile_birch')
    and public.map_block_open('marketyard', 8, 13, 0, 'stone') and public.map_block_open('marketyard', 8, 13, 0, 'rd_tile_birch') and not public.map_block_open('marketyard', 10, 13, 0, 'stone') and not public.map_block_open('marketyard', 10, 13, 0, 'rd_tile_birch') and not public.map_block_open('marketyard', 26, 1, 0, 'rd_tile_birch') and not public.map_block_open('marketyard', 1, 26, 0, 'rd_tile_birch')
    and public.map_block_open('downalley', 6, 12, 0, 'stone') and public.map_block_open('downalley', 6, 12, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 8, 12, 0, 'stone') and not public.map_block_open('downalley', 8, 12, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 20, 1, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 1, 24, 0, 'rd_tile_birch')
    and not public.map_block_open('downalley', 3, 21, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 4, 21, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 5, 21, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 6, 21, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 4, 23, 0, 'rd_tile_birch') and not public.map_block_open('downalley', 5, 23, 0, 'rd_tile_birch') as rule_ok,
  coalesce(nullif(current_setting('market_out.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citymarket', 'marketyard', 'downalley')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citymarket', 'marketyard', 'downalley')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('market_out.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('citymarket', 'marketyard', 'downalley') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
