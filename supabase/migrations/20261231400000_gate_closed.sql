-- 역 앞 광장의 블록 금지 칸과, 길 끝을 연 시장 골목·다리 밑의 바뀐 줄(2026-12-25).
-- 20261231100000_fair_closed.sql과 20261231200000_market_closed.sql 다음에 실행한다.
--   표 map_closed_rows에 새 맵(citygate)의 줄을 넣고, 서쪽 끝을 연 시장 골목(citymarket)과 남쪽 끝을 연 다리 밑(riverbridge)의 줄을 새 화면에 맞춘다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--      citygate: 가로 40칸 × 세로 32칸, '0' 902, '1' 378, 't' 0, 사람이 서는 칸과 정류장에 서는 칸 (8, 24), (11, 7), (22, 24)
--      citymarket: 가로 40칸 × 세로 26칸, '0' 583, '1' 457, 't' 0, 앞 파일(20261231200000_market_closed.sql)에서 바뀐 칸 0
--      riverbridge: 가로 28칸 × 세로 28칸, '0' 236, '1' 530, 't' 18, 앞 파일(20261231100000_fair_closed.sql)에서 바뀐 칸 0
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 사람이 서는 칸과 정류장에 서는 칸은 화면에 사람이 아직 없어도 막아 둔다.
--   시장 골목에서 바뀐 칸: 없음
--   다리 밑에서 바뀐 칸: 없음
--   두 맵에서 앞 파일이 막아 둔 칸은 그대로 막혀 있다(완전히 풀리는 칸은 없다). 표 줄(blocks)은 건드리지 않는다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 스스로 멈추는 때: 넣은 줄의 금지 칸에 블록이 있을 때.
-- 되돌리기: 공유 노트의 gate-closed-rollback.sql(이 파일을 실행하기 바로 전의 줄로 돌아간다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 6칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   board_match 세 맵의 줄 수, 한 줄 글자 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 사람이 서는 칸, 맵 밖, 바뀐 칸),
--   other_maps_same 그 밖의 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 세 맵의 금지 칸에 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('gate_out.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citygate', 'citymarket', 'riverbridge')), false), set_config('gate_out.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('citygate', 'citymarket', 'riverbridge');
insert into public.map_closed_rows (map, y, cells) values
  ('citygate', 0, '0000000000000000111111110000000000000000'),
  ('citygate', 1, '0010000000000000111111111110000000000000'),
  ('citygate', 2, '0000011111111110111111111110111011100000'),
  ('citygate', 3, '1000011111111110000000111110111011110101'),
  ('citygate', 4, '0000011111111110000000011110111011100000'),
  ('citygate', 5, '0000011111111110000000000001000100000000'),
  ('citygate', 6, '1000011111111110010000100000000000000001'),
  ('citygate', 7, '0000101111111100000000101101011110100000'),
  ('citygate', 8, '0001000111110001000000000000011110000000'),
  ('citygate', 9, '1000010111110000000000000000011110011001'),
  ('citygate', 10, '0001100000001100000000000110000000011000'),
  ('citygate', 11, '0001100000000000000000000000000000011000'),
  ('citygate', 12, '1000000000000100000000000010000000110111'),
  ('citygate', 13, '0010000111000000001110000000000010001111'),
  ('citygate', 14, '0000000111000000001110000000000000000111'),
  ('citygate', 15, '1010000111000000001110000000000000000111'),
  ('citygate', 16, '0000000000000000000000000000000000000111'),
  ('citygate', 17, '0001100000000100000000000010000010000111'),
  ('citygate', 18, '1001100000000000000000000000000000011111'),
  ('citygate', 19, '0001100000001100000000000001111110011001'),
  ('citygate', 20, '0001100000000000000000011001111110011000'),
  ('citygate', 21, '1000011000000000000110000001111110111000'),
  ('citygate', 22, '0010000000000000000011111011111111000001'),
  ('citygate', 23, '0000111000111000111011111101111100000000'),
  ('citygate', 24, '0000000010000000000011111001111100000000'),
  ('citygate', 25, '0000111100111100111111111001111100000000'),
  ('citygate', 26, '0000111100111100111111111000000000000000'),
  ('citygate', 27, '0000000000000000000000000000001110000000'),
  ('citygate', 28, '0000000000000000000000000000001110000000'),
  ('citygate', 29, '0010001000100010000000001000100000001000'),
  ('citygate', 30, '0100010001000100010001000100010000000100'),
  ('citygate', 31, '0000000000000000000000000000000000000000'),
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
  ('riverbridge', 0, '1111111111111111111111111111'),
  ('riverbridge', 1, '1111111111111111111111111111'),
  ('riverbridge', 2, '1111111111111111111111111111'),
  ('riverbridge', 3, '1111111111111111111111111111'),
  ('riverbridge', 4, '111111111111tttt111111111111'),
  ('riverbridge', 5, '1111111111111111111111111111'),
  ('riverbridge', 6, '1111111111111111111111111111'),
  ('riverbridge', 7, '1111111111111111111111111111'),
  ('riverbridge', 8, '111111111111tttt111111111111'),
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
  if exists (select 1 from public.blocks b where b.map in ('citygate', 'citymarket', 'riverbridge') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) then
    raise exception '금지 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

commit;

select
  (select count(*) = 32 and min(r.y) = 0 and max(r.y) = 31 and min(char_length(r.cells)) = 40 and max(char_length(r.cells)) = 40 and md5(string_agg(r.cells, '' order by r.y)) = '8a6a5eab4749457adf39fafeaa7d894d'
    from public.map_closed_rows r where r.map = 'citygate')
    and (select count(*) = 26 and min(r.y) = 0 and max(r.y) = 25 and min(char_length(r.cells)) = 40 and max(char_length(r.cells)) = 40 and md5(string_agg(r.cells, '' order by r.y)) = '5563cff59cc6673cf9ef408c022a7f80'
    from public.map_closed_rows r where r.map = 'citymarket')
    and (select count(*) = 28 and min(r.y) = 0 and max(r.y) = 27 and min(char_length(r.cells)) = 28 and max(char_length(r.cells)) = 28 and md5(string_agg(r.cells, '' order by r.y)) = '6017517c82dcc0c2f233bb346bf4c8b2'
    from public.map_closed_rows r where r.map = 'riverbridge') as board_match,
  public.map_block_open('citygate', 13, 16, 0, 'stone') and public.map_block_open('citygate', 13, 16, 0, 'rd_tile_birch') and not public.map_block_open('citygate', 37, 16, 0, 'stone') and not public.map_block_open('citygate', 37, 16, 0, 'rd_tile_birch') and not public.map_block_open('citygate', 40, 1, 0, 'rd_tile_birch') and not public.map_block_open('citygate', 1, 32, 0, 'rd_tile_birch') and not public.map_block_open('citygate', 8, 24, 0, 'rd_tile_birch') and not public.map_block_open('citygate', 11, 7, 0, 'rd_tile_birch') and not public.map_block_open('citygate', 22, 24, 0, 'rd_tile_birch')
    and public.map_block_open('citymarket', 13, 13, 0, 'stone') and public.map_block_open('citymarket', 13, 13, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 21, 13, 0, 'stone') and not public.map_block_open('citymarket', 21, 13, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 40, 1, 0, 'rd_tile_birch') and not public.map_block_open('citymarket', 1, 26, 0, 'rd_tile_birch')
    and public.map_block_open('riverbridge', 9, 14, 0, 'stone') and public.map_block_open('riverbridge', 9, 14, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 18, 14, 0, 'stone') and not public.map_block_open('riverbridge', 18, 14, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 28, 1, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 1, 28, 0, 'rd_tile_birch') as rule_ok,
  coalesce(nullif(current_setting('gate_out.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citygate', 'citymarket', 'riverbridge')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('citygate', 'citymarket', 'riverbridge')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('gate_out.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('citygate', 'citymarket', 'riverbridge') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
