-- 새 맵 '눈 고원'(snowfield)의 블록 금지 칸을 서버에 넣는다(2026-12-20, PM 전달 사용자 "이대로 확정").
--   20261219000000_hill_reserved.sql이 만든 표 map_closed_rows에 눈 고원 53줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄은 그대로다.
--   눈 고원은 정사각형이 아니다(사용자 "맵 무조건 정사각형 아니어도 되고 더 크거나 작아도된다"). 가로 60칸(x 0~59), 세로 53칸(y 0~52)이고 테두리가 들쭉날쭉하다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸 1831, '1' 아무것도 놓을 수 없는 칸 1238(그 가운데 871칸은 땅이 없는 맵 밖), 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸 111.
--   화면의 World.canPlace가 답하는 값을 60×53 칸 모두 옮겼다. 화면 자료(src/game/hills/snowfield.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--   길 끝이 서로 이어져도 뒷산, 호숫가, 단풍 숲의 금지 칸은 바뀌지 않는다(화면 map.ts hillReserved).
--
-- ⚠ 배포 순서: 20261219000000_hill_reserved.sql(뒷산 배포에 들어 있음) → 이 파일 → 눈 고원 화면 배포. 표나 함수가 없으면 오류로 멈추고 아무것도 바뀌지 않는다.
--   지금 배포된 화면에는 눈 고원이 없어 미리 실행해도 달라지는 것이 없다.
-- ⚠ 이미 눈 고원에 놓인 블록은 건드리지 않는다.
-- ⚠ 되돌리기 어려운 것: 없다. 되돌리려면 delete from public.map_closed_rows where map = 'snowfield'.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 7칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

-- 왼쪽부터 x 0~59.
delete from public.map_closed_rows where map = 'snowfield';
insert into public.map_closed_rows (map, y, cells) values
  ('snowfield', 0, '111111111111111111111100000111111100011111111111111111111111'),
  ('snowfield', 1, '11111111111111111111100000t1111111tt111111111111111111111111'),
  ('snowfield', 2, '1111111110tt111111111010011111111111111111111111111111111111'),
  ('snowfield', 3, '11111111001111110011100000tt100100tt11111110000000000t1t1111'),
  ('snowfield', 4, '1111000000tt000010001000000101001100000110000101000000001111'),
  ('snowfield', 5, '1111000000000010t1t00000000000001100010000100100000000000111'),
  ('snowfield', 6, '111101000000000000000000110000000101000100000001000000000001'),
  ('snowfield', 7, '111000010000000001000100100000010100000000000000000000000001'),
  ('snowfield', 8, '111001000011100000010000110001000110010010000000001011110011'),
  ('snowfield', 9, '111100000011100000000000110000000000000000000010000000010000'),
  ('snowfield', 10, '11110000001110000000000010ttt110001000001000010t1t0000110000'),
  ('snowfield', 11, '111100000010000000000000111110000000000000t1t00t1t0000010001'),
  ('snowfield', 12, '11110000001110100000000000ttt0000001000000t1t000000000000001'),
  ('snowfield', 13, '11110000001111010000000000ttt1000010000000t1t000000000000001'),
  ('snowfield', 14, '111110000011100000000000001110000000000000000100000000100001'),
  ('snowfield', 15, '11110000001001110000000000ttt0000000000000000000000000000001'),
  ('snowfield', 16, '11110000101000000000000001000000000000000000000ttt0000001001'),
  ('snowfield', 17, '1100001000100000000000000000000000000000000000011100000t1t01'),
  ('snowfield', 18, '11000100100000000000000000000000000000000000000ttt0000011111'),
  ('snowfield', 19, '000000010000000100000000000001100000000000000000000001001111'),
  ('snowfield', 20, '10000000000000000000000000000000000000000000000000000t1t1111'),
  ('snowfield', 21, '11100001000000000000000000000000010010000000001000000t1t1111'),
  ('snowfield', 22, '111010000000100000000000000000000011010000010000000000100111'),
  ('snowfield', 23, '1110t1t0t1t0000000000000000000000001000000000000000000001011'),
  ('snowfield', 24, '1110t1t0t1t0000000000000000000000010001000001000111100000001'),
  ('snowfield', 25, '1110t1t0t1t0000000000000000000000000000000000000111100000111'),
  ('snowfield', 26, '111001000000000000000000000000000000000000000001111110001111'),
  ('snowfield', 27, '111000010101001000000000000000000000000000000000111110000111'),
  ('snowfield', 28, '000000000000000000010000000000000000000000000010000010010111'),
  ('snowfield', 29, '000t1t010101100000000000000000000000000000000000000100000111'),
  ('snowfield', 30, '100t1t000000000000000000000000000000100000010000000000011111'),
  ('snowfield', 31, '111100000010000000000001000000010000100110000000000000001111'),
  ('snowfield', 32, '111110101000000000000000000000010000000010000011000001001111'),
  ('snowfield', 33, '111100000010000000000000000000000110000010000000000000000111'),
  ('snowfield', 34, '111100100000100000000000000000100100110000000000000001000111'),
  ('snowfield', 35, '111100001011010000000000000000000100001010000000000000101111'),
  ('snowfield', 36, '11111100000000000000000000000tt0000110100000000011100t1t1111'),
  ('snowfield', 37, '11111111000101000000000000000110000000000000t1t000010t1t1111'),
  ('snowfield', 38, '11111110000000000000000000100tt000000t000000t1t0000101001111'),
  ('snowfield', 39, '11111111100010000001000000100000100111000010t1t0000100011111'),
  ('snowfield', 40, '1111111111t1t000ttt000001111111011111t0t01000001100001001111'),
  ('snowfield', 41, '1111111111t1t00011100000111111111111101100000000000010011111'),
  ('snowfield', 42, '1111111111110100ttt00000011111111111111t00101000001000111111'),
  ('snowfield', 43, '11111111111000000000010011111111111111111t1t0000000001111111'),
  ('snowfield', 44, '11111111111101000000000001111111111111111t1t0000011111111111'),
  ('snowfield', 45, '1111111111100010ttt01010011111111111111111111100111111111111'),
  ('snowfield', 46, '111111111110000011100000011111111111111111111111111111111111'),
  ('snowfield', 47, '11111111111t1t00ttt00101011111111111111111111111111111111111'),
  ('snowfield', 48, '11111111111t1t0000000000011111111111111111111111111111111111'),
  ('snowfield', 49, '1111111111100000000000t1t11111111111111111111111111111111111'),
  ('snowfield', 50, '1111111111110011111111t1t11111111111111111111111111111111111'),
  ('snowfield', 51, '111111111110001111111000011111111111111111111111111111111111'),
  ('snowfield', 52, '111111111111001111111101011111111111111111111111111111111111');

commit;

-- 확인 select의 칸:
--   board_match 눈 고원 53줄(한 줄 60글자)이 화면과 같음(md5)·칸 수,
--   rule_ok 함수가 맞게 답함. 줄마다 차례로: 놓을 수 있는 칸, 놓을 수 없는 칸, 바닥 타일만 되는 칸, 동쪽 끝 칸(x 59)은 되고 그 바깥(x 60)은 안 됨, 남쪽 끝 칸(y 52)은 되고 그 바깥(y 53)은 안 됨, 땅 사이와 귀퉁이의 맵 밖 빈 칸은 바닥 타일도 안 됨,
--   other_maps_same 뒷산, 호숫가, 단풍 숲 46줄씩이 그대로(맵 이름을 정해 놓고 봄. 나중에 다른 맵이 늘어도 답이 같음), table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   policy_kept 블록 넣기 정책이 함수를 한 번 씀, no_block_on_closed 눈 고원 금지 칸에 이미 놓인 블록 없음, same_write_policies 쓰기 정책 목록이 그대로.
select
  (select count(*) = 53 and min(y) = 0 and max(y) = 52 and bool_and(char_length(cells) = 60) and md5(string_agg(cells, '' order by y)) = '8ce2662683f75d86728a9160308340cf'
    from public.map_closed_rows where map = 'snowfield')
    and (select count(*) filter (where c = '0') = 1831 and count(*) filter (where c = '1') = 1238 and count(*) filter (where c = 't') = 111
      from public.map_closed_rows r, string_to_table(r.cells, null) c where r.map = 'snowfield') as board_match,
  public.map_block_open('snowfield', 22, 0, 0, 'stone') and public.map_block_open('snowfield', 22, 0, 0, 'rd_tile_birch') and public.map_block_open('snowfield', 22, 0, 3, 'stone')
    and not public.map_block_open('snowfield', 27, 0, 0, 'stone') and not public.map_block_open('snowfield', 27, 0, 0, 'rd_tile_birch')
    and public.map_block_open('snowfield', 26, 1, 0, 'rd_tile_birch') and not public.map_block_open('snowfield', 26, 1, 0, 'stone') and not public.map_block_open('snowfield', 26, 1, 1, 'rd_tile_birch')
    and public.map_block_open('snowfield', 59, 9, 0, 'stone') and not public.map_block_open('snowfield', 60, 9, 0, 'stone') and not public.map_block_open('snowfield', 60, 9, 0, 'rd_tile_birch')
    and public.map_block_open('snowfield', 12, 52, 0, 'stone') and not public.map_block_open('snowfield', 12, 53, 0, 'stone') and not public.map_block_open('snowfield', 12, 53, 0, 'rd_tile_birch')
    and not public.map_block_open('snowfield', 12, 2, 0, 'stone') and not public.map_block_open('snowfield', 12, 2, 0, 'rd_tile_birch') and not public.map_block_open('snowfield', 0, 0, 0, 'rd_tile_birch') as rule_ok,
  (select count(*) = 3 and bool_and(n = 46 and h = case map when 'backhill' then '4f0f92171e0fb3455e038e097455c484' when 'lakeside' then '3d30a039b7ef07be2551ca87177ac2cb' when 'maplewood' then '76bbbce8089b7be2318fddc9339e7029' end)
    from (select map, count(*) as n, md5(string_agg(cells, '' order by y)) as h
      from public.map_closed_rows where map in ('backhill', 'lakeside', 'maplewood') group by map) m) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  (select cmd = 'INSERT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and (char_length(with_check) - char_length(replace(with_check, 'map_block_open', ''))) / 14 = 1
    from pg_policies where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks') as policy_kept,
  not exists (select 1 from public.blocks b where b.map = 'snowfield' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_block_on_closed,
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
