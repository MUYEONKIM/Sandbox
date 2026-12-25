-- 놀이동산 맵 셋의 블록 금지 칸(2026-12-25). 20261230500000_river_closed.sql 다음에 실행한다.
--   표 map_closed_rows에 놀이동산 맵 셋(fairgate, fairround, fairwheel)의 줄을 넣고, 다리 밑(riverbridge)의 줄을 새 화면에 맞춰 다시 넣는다. 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--      fairgate: 가로 28칸 × 세로 28칸, '0' 343, '1' 429, 't' 12, 사람이 서는 칸과 타는 칸 (21, 12), (22, 14)
--      fairround: 가로 28칸 × 세로 28칸, '0' 424, '1' 360, 't' 0, 사람이 서는 칸과 타는 칸 (15, 18), (13, 17)
--      fairwheel: 가로 30칸 × 세로 30칸, '0' 536, '1' 344, 't' 20, 사람이 서는 칸과 타는 칸 (17, 9), (14, 9)
--      riverbridge: 가로 28칸 × 세로 28칸, '0' 236, '1' 530, 't' 18
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 놀이 기구의 발자리와 그 둘레, 다리, 계단은 막힌 칸이다. 사람이 서는 칸, 정류장에 서는 칸, 놀이 기구를 타는 칸은 화면에 사람이 아직 없어도 막아 둔다.
--   다리 밑(riverbridge)은 다리 위의 꽃 울타리와 화분을 치워 놀이동산으로 건너가게 했다. 달라지는 것은 다리 위의 8칸이 '1'에서 't'로 풀리는 것뿐이고 새로 막히는 칸은 없다. 표 줄(blocks)은 건드리지 않는다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 스스로 멈추는 때: 넣은 줄의 금지 칸에 블록이 있을 때.
-- 되돌리기: 공유 노트의 fair-closed-rollback.sql(이 파일을 실행하기 바로 전의 줄로 돌아간다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 7칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   board_match 네 맵의 줄 수, 한 줄 글자 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 맞게 답함(놓을 수 있는 칸, 막힌 칸, 바닥 타일만 되는 칸, 사람이 서는 칸, 맵 밖),
--   bridge_only_opened 다리 밑에서 새로 막힌 칸이 없음,
--   other_maps_same 그 밖의 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 네 맵의 금지 칸에 놓인 블록이 0개다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('fair_out.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('fairgate', 'fairround', 'fairwheel', 'riverbridge')), false), set_config('fair_out.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map in ('fairgate', 'fairround', 'fairwheel', 'riverbridge');
insert into public.map_closed_rows (map, y, cells) values
  ('fairgate', 0, '1011001110111111111011101101'),
  ('fairgate', 1, '1001111011111111111001011010'),
  ('fairgate', 2, '1011011111111111111111111111'),
  ('fairgate', 3, '1100110011000000011001100101'),
  ('fairgate', 4, '0100000000110000100000000111'),
  ('fairgate', 5, '0110111110000000000110000101'),
  ('fairgate', 6, '0111111110000000000110110011'),
  ('fairgate', 7, '1111111110000110000000000111'),
  ('fairgate', 8, '1010111110010110100000000011'),
  ('fairgate', 9, '0010111111000110001000000000'),
  ('fairgate', 10, '1010111110000000000000010100'),
  ('fairgate', 11, '1110000000000000000110000111'),
  ('fairgate', 12, '1110010001010000100011111110'),
  ('fairgate', 13, '1110001000000000000011111010'),
  ('fairgate', 14, '1100000000100000011111111101'),
  ('fairgate', 15, '1010000000000000010011111110'),
  ('fairgate', 16, '111011011001tttt100111111011'),
  ('fairgate', 17, '0111110011001111001001001111'),
  ('fairgate', 18, '1000111110101111000100101101'),
  ('fairgate', 19, '1011000001101111001101001110'),
  ('fairgate', 20, '0010011010001111011100011111'),
  ('fairgate', 21, '111111111111tttt111111111111'),
  ('fairgate', 22, '0000000000000000000000000000'),
  ('fairgate', 23, '000000000000tttt000000000000'),
  ('fairgate', 24, '1111111111111111111111111111'),
  ('fairgate', 25, '1111111111111111111111111111'),
  ('fairgate', 26, '1111111111111111111111111111'),
  ('fairgate', 27, '1111111111111111111111111111'),
  ('fairround', 0, '0110011100111111110111011011'),
  ('fairround', 1, '0001110110111111110010111101'),
  ('fairround', 2, '0110111111111111111111110111'),
  ('fairround', 3, '1000110011000000000000000011'),
  ('fairround', 4, '1010000001010000010111110111'),
  ('fairround', 5, '1100011000000000001111110010'),
  ('fairround', 6, '1110000000010000101111110111'),
  ('fairround', 7, '1100000010110000111111110111'),
  ('fairround', 8, '0110000100000000001111100111'),
  ('fairround', 9, '0110011000000000001111100001'),
  ('fairround', 10, '0110000100000000001111110001'),
  ('fairround', 11, '1110011100011111100001000111'),
  ('fairround', 12, '1110000000011111100000000101'),
  ('fairround', 13, '1110000000011111100000000101'),
  ('fairround', 14, '1000000000011111100000000011'),
  ('fairround', 15, '0110000000011111100000000100'),
  ('fairround', 16, '1110001100011111100001100111'),
  ('fairround', 17, '1100000100011111000000000110'),
  ('fairround', 18, '0000000000011111000000000011'),
  ('fairround', 19, '0100000000011111000011000101'),
  ('fairround', 20, '0100100001000000000011000110'),
  ('fairround', 21, '1110011000010000100000000111'),
  ('fairround', 22, '1100000001000000001100000010'),
  ('fairround', 23, '1100000000000000101000000111'),
  ('fairround', 24, '1110110110000000000110110110'),
  ('fairround', 25, '1111111100111111111010001111'),
  ('fairround', 26, '1111111001111111110000001010'),
  ('fairround', 27, '1010111111111111110110110110'),
  ('fairwheel', 0, '011101110110010111100100111111'),
  ('fairwheel', 1, '000100000000000000000000010101'),
  ('fairwheel', 2, '011000000000000000000000001111'),
  ('fairwheel', 3, '100100010000000000000010000110'),
  ('fairwheel', 4, '101000001000000000000100001111'),
  ('fairwheel', 5, '110010000000000000000000010011'),
  ('fairwheel', 6, '111000000001100001100000001111'),
  ('fairwheel', 7, '110010001000111110000100001100'),
  ('fairwheel', 8, '011010000000111110000000000110'),
  ('fairwheel', 9, '011100000000111111100000000111'),
  ('fairwheel', 10, '011010000000111110000000010110'),
  ('fairwheel', 11, '111000010110111110011010011110'),
  ('fairwheel', 12, '111110000000011110000000011101'),
  ('fairwheel', 13, '1110000011000tttt0001100010110'),
  ('fairwheel', 14, '1000111100110tttt1110011111101'),
  ('fairwheel', 15, '011100000000011110000000010011'),
  ('fairwheel', 16, '1110000000000tttt0000000000101'),
  ('fairwheel', 17, '110000001100000000001100000011'),
  ('fairwheel', 18, '0001011111101tttt0111111001101'),
  ('fairwheel', 19, '010000000000011110000000000101'),
  ('fairwheel', 20, '0100000000000tttt0000000000011'),
  ('fairwheel', 21, '111000000110100001011000000110'),
  ('fairwheel', 22, '110000000010000000010000000011'),
  ('fairwheel', 23, '110001100000000000001000000110'),
  ('fairwheel', 24, '111000000100000000000001000010'),
  ('fairwheel', 25, '111100110110100000111111101101'),
  ('fairwheel', 26, '111101100011100000011001101001'),
  ('fairwheel', 27, '101001100101111111111010010011'),
  ('fairwheel', 28, '011101011111111111101110101110'),
  ('fairwheel', 29, '101111011011111111110110111100'),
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
  if exists (select 1 from public.blocks b where b.map in ('fairgate', 'fairround', 'fairwheel', 'riverbridge') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) then
    raise exception '금지 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

commit;

select
  (select count(*) = 28 and min(r.y) = 0 and max(r.y) = 27 and min(char_length(r.cells)) = 28 and max(char_length(r.cells)) = 28 and md5(string_agg(r.cells, '' order by r.y)) = '70bf108f3a02052076eaaad19450cdb2'
    from public.map_closed_rows r where r.map = 'fairgate')
    and (select count(*) = 28 and min(r.y) = 0 and max(r.y) = 27 and min(char_length(r.cells)) = 28 and max(char_length(r.cells)) = 28 and md5(string_agg(r.cells, '' order by r.y)) = '62908574dee5a035a59e4a6e32a5001e'
    from public.map_closed_rows r where r.map = 'fairround')
    and (select count(*) = 30 and min(r.y) = 0 and max(r.y) = 29 and min(char_length(r.cells)) = 30 and max(char_length(r.cells)) = 30 and md5(string_agg(r.cells, '' order by r.y)) = '0fe6a7c4efdd422bef52d22658e55502'
    from public.map_closed_rows r where r.map = 'fairwheel')
    and (select count(*) = 28 and min(r.y) = 0 and max(r.y) = 27 and min(char_length(r.cells)) = 28 and max(char_length(r.cells)) = 28 and md5(string_agg(r.cells, '' order by r.y)) = '6017517c82dcc0c2f233bb346bf4c8b2'
    from public.map_closed_rows r where r.map = 'riverbridge') as board_match,
  public.map_block_open('fairgate', 9, 14, 0, 'stone') and public.map_block_open('fairgate', 9, 14, 0, 'rd_tile_birch') and not public.map_block_open('fairgate', 10, 14, 0, 'stone') and not public.map_block_open('fairgate', 10, 14, 0, 'rd_tile_birch') and not public.map_block_open('fairgate', 28, 1, 0, 'rd_tile_birch') and not public.map_block_open('fairgate', 1, 28, 0, 'rd_tile_birch') and public.map_block_open('fairgate', 12, 16, 0, 'rd_tile_birch') and not public.map_block_open('fairgate', 12, 16, 0, 'stone') and not public.map_block_open('fairgate', 12, 16, 1, 'rd_tile_birch') and not public.map_block_open('fairgate', 21, 12, 0, 'rd_tile_birch') and not public.map_block_open('fairgate', 22, 14, 0, 'rd_tile_birch')
    and public.map_block_open('fairround', 9, 14, 0, 'stone') and public.map_block_open('fairround', 9, 14, 0, 'rd_tile_birch') and not public.map_block_open('fairround', 11, 14, 0, 'stone') and not public.map_block_open('fairround', 11, 14, 0, 'rd_tile_birch') and not public.map_block_open('fairround', 28, 1, 0, 'rd_tile_birch') and not public.map_block_open('fairround', 1, 28, 0, 'rd_tile_birch') and not public.map_block_open('fairround', 15, 18, 0, 'rd_tile_birch') and not public.map_block_open('fairround', 13, 17, 0, 'rd_tile_birch')
    and public.map_block_open('fairwheel', 10, 15, 0, 'stone') and public.map_block_open('fairwheel', 10, 15, 0, 'rd_tile_birch') and not public.map_block_open('fairwheel', 13, 15, 0, 'stone') and not public.map_block_open('fairwheel', 13, 15, 0, 'rd_tile_birch') and not public.map_block_open('fairwheel', 30, 1, 0, 'rd_tile_birch') and not public.map_block_open('fairwheel', 1, 30, 0, 'rd_tile_birch') and public.map_block_open('fairwheel', 13, 16, 0, 'rd_tile_birch') and not public.map_block_open('fairwheel', 13, 16, 0, 'stone') and not public.map_block_open('fairwheel', 13, 16, 1, 'rd_tile_birch') and not public.map_block_open('fairwheel', 17, 9, 0, 'rd_tile_birch') and not public.map_block_open('fairwheel', 14, 9, 0, 'rd_tile_birch')
    and public.map_block_open('riverbridge', 9, 14, 0, 'stone') and public.map_block_open('riverbridge', 9, 14, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 18, 14, 0, 'stone') and not public.map_block_open('riverbridge', 18, 14, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 28, 1, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 1, 28, 0, 'rd_tile_birch') and public.map_block_open('riverbridge', 12, 15, 0, 'rd_tile_birch') and not public.map_block_open('riverbridge', 12, 15, 0, 'stone') and not public.map_block_open('riverbridge', 12, 15, 1, 'rd_tile_birch') as rule_ok,
  not exists (select 1 from generate_series(0, 27) gy, generate_series(1, 28) gx where substr((select r.cells from public.map_closed_rows r where r.map = 'riverbridge' and r.y = gy), gx, 1) = '1' and substr((array['1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111', '1110111001101tt1010000101000', '1110000000000000001001001010', '111000000100tttt001000001010', '1110101100001111011001000000', '1110110101101111000000100100', '1101110000001111000010000001', '0111101100101111010000010000', '000101100000tttt100000100110', '0000000000000000000000000001', '0000000000000000000000000001', '0000000000000000000000000001', '0000000100000000000010000000', '1111111111111111111111111111', '1111111111111111111111111111', '1111111111111111111111111111'])[gy + 1], gx, 1) <> '1') as bridge_only_opened,
  coalesce(nullif(current_setting('fair_out.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('fairgate', 'fairround', 'fairwheel', 'riverbridge')))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map not in ('fairgate', 'fairround', 'fairwheel', 'riverbridge')) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('fair_out.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('fairgate', 'fairround', 'fairwheel', 'riverbridge') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
