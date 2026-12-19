-- 새 맵 '단풍 숲'(maplewood)의 블록 금지 칸을 서버에 넣는다(2026-12-19, PM 전달 사용자 "이대로 확정").
--   20261219000000_hill_reserved.sql이 만든 표 map_closed_rows에 단풍 숲 46줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄은 그대로다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸 1376, '1' 아무것도 놓을 수 없는 칸 634, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸 106.
--   화면의 World.canPlace가 답하는 값을 46×46 칸 모두 옮겼다. 화면 자료(src/game/hills/maplewood.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--   길 끝이 서로 이어져도 뒷산과 호숫가의 금지 칸은 바뀌지 않는다(화면 map.ts hillReserved).
--
-- ⚠ 배포 순서: 20261219000000_hill_reserved.sql(뒷산 배포에 들어 있음) → 이 파일 → 단풍 숲 화면 배포. 표나 함수가 없으면 오류로 멈추고 아무것도 바뀌지 않는다.
--   지금 배포된 화면에는 단풍 숲이 없어 미리 실행해도 달라지는 것이 없다.
-- ⚠ 이미 단풍 숲에 놓인 블록은 건드리지 않는다.
-- ⚠ 되돌리기 어려운 것: 없다. 되돌리려면 delete from public.map_closed_rows where map = 'maplewood'.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 7칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

-- 왼쪽부터 x 0~45.
delete from public.map_closed_rows where map = 'maplewood';
insert into public.map_closed_rows (map, y, cells) values
  ('maplewood', 0, '1101010011000011010010000111111111001000100101'),
  ('maplewood', 1, '0000000000010000100010010111111100000010011000'),
  ('maplewood', 2, '1011000001100000000000010111111101010001100000'),
  ('maplewood', 3, '0100010000000100000010100010010100000010001010'),
  ('maplewood', 4, '0000100000100000000011000010000100000000000000'),
  ('maplewood', 5, '1010000100110111001001tt0010001010010010000001'),
  ('maplewood', 6, '0001101000110110000000110000011000000100000100'),
  ('maplewood', 7, '0100010010100010001100tt00110000110010tt000001'),
  ('maplewood', 8, '0000t1t0000t1tt1t10000000001001100011011001000'),
  ('maplewood', 9, '0100t1t0110000t1t00t1t0000000000110100tt1t1t01'),
  ('maplewood', 10, '0000000000111001000t1t0000000001111100100t1t00'),
  ('maplewood', 11, '1001100001000100010000010000100011110001001010'),
  ('maplewood', 12, '10000tt1100100011000001010000000101tt010000000'),
  ('maplewood', 13, '1000011000000000101000000111000001111001111001'),
  ('maplewood', 14, '01000tt0010000110000000010000000011tt001111100'),
  ('maplewood', 15, '111010000tt100010000t1000000100011000011111000'),
  ('maplewood', 16, '0010001001100010000010000000000010000011111001'),
  ('maplewood', 17, '101001000tt100000010t000110100t11t000t1t000010'),
  ('maplewood', 18, '0100001010000100011000100000000111000t1t000010'),
  ('maplewood', 19, '0101000110000100000000101010100100000101110010'),
  ('maplewood', 20, '0101101000011000000000101000000100100101111000'),
  ('maplewood', 21, '00t1t10010000t1t1000100000t1t00100000010000001'),
  ('maplewood', 22, '11t1t000100000100000000000t1tt11t0000010010111'),
  ('maplewood', 23, '0000011100011101010000000010001001000000001111'),
  ('maplewood', 24, '1011000000010000000010111100011100010000001111'),
  ('maplewood', 25, '0000000000001100011100110010011001000000000111'),
  ('maplewood', 26, '1000000001010001000000100010111101110000010111'),
  ('maplewood', 27, '11100010100011000000tt01000101100t1t0011000111'),
  ('maplewood', 28, '1110000000011010101011001100010100000010010111'),
  ('maplewood', 29, '1110001101000tt00000tt110101110100001101010000'),
  ('maplewood', 30, '1110000010010110110100001010010000000000000111'),
  ('maplewood', 31, '1110000101000tt000100000000t11t0000000110t1t00'),
  ('maplewood', 32, '111111000010111000000000000t11t0001000010t1t10'),
  ('maplewood', 33, '11110000000000000000001100001000011000t1t10000'),
  ('maplewood', 34, '10000000000000001000000000111000000100t1t00101'),
  ('maplewood', 35, '1010000010001101000001010011100t1t000000000000'),
  ('maplewood', 36, '01000010000000111000000tt111001010100001001001'),
  ('maplewood', 37, '0010000001111110100001011100101001000001101100'),
  ('maplewood', 38, '00000000111000000000000tt111100001000111001010'),
  ('maplewood', 39, '01010010010100001010000t11t0000000000010010001'),
  ('maplewood', 40, '00000t1t1t010000000000101001000000001100110tt0'),
  ('maplewood', 41, '10000t1t1t00011010010001110000000tt00000100110'),
  ('maplewood', 42, '0100010010010100tt0000110000001101110010000tt0'),
  ('maplewood', 43, '000000000010000111010011101000000tt11001000010'),
  ('maplewood', 44, '0101010000001100tt0000110001101010000010010000'),
  ('maplewood', 45, '0000011100100001001010100010000000011010010100');

commit;

-- 확인 select의 칸:
--   board_match 단풍 숲 46줄이 화면과 같음(md5)·칸 수, rule_ok 놓을 수 있는 칸·없는 칸·바닥 타일만 되는 칸·표 밖에서 함수가 맞게 답함,
--   other_maps_same 뒷산과 호숫가 46줄씩이 그대로(맵 이름을 정해 놓고 봄. 나중에 다른 맵이 늘어도 답이 같음), table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   policy_kept 블록 넣기 정책이 함수를 한 번 씀, no_block_on_closed 단풍 숲 금지 칸에 이미 놓인 블록 없음, same_write_policies 쓰기 정책 목록이 그대로.
select
  (select count(*) = 46 and bool_and(char_length(cells) = 46) and md5(string_agg(cells, '' order by y)) = '76bbbce8089b7be2318fddc9339e7029'
    from public.map_closed_rows where map = 'maplewood')
    and (select count(*) filter (where c = '0') = 1376 and count(*) filter (where c = '1') = 634 and count(*) filter (where c = 't') = 106
      from public.map_closed_rows r, string_to_table(r.cells, null) c where r.map = 'maplewood') as board_match,
  public.map_block_open('maplewood', 2, 0, 0, 'stone') and public.map_block_open('maplewood', 2, 0, 0, 'rd_tile_birch') and public.map_block_open('maplewood', 2, 0, 3, 'stone')
    and not public.map_block_open('maplewood', 0, 0, 0, 'stone') and not public.map_block_open('maplewood', 0, 0, 0, 'rd_tile_birch')
    and public.map_block_open('maplewood', 22, 5, 0, 'rd_tile_birch') and not public.map_block_open('maplewood', 22, 5, 0, 'stone') and not public.map_block_open('maplewood', 22, 5, 1, 'rd_tile_birch')
    and not public.map_block_open('maplewood', 46, 0, 0, 'stone') and not public.map_block_open('maplewood', 0, 46, 0, 'stone') as rule_ok,
  (select count(*) = 2 and bool_and(n = 46 and h = case map when 'backhill' then '4f0f92171e0fb3455e038e097455c484' when 'lakeside' then '3d30a039b7ef07be2551ca87177ac2cb' end)
    from (select map, count(*) as n, md5(string_agg(cells, '' order by y)) as h
      from public.map_closed_rows where map in ('backhill', 'lakeside') group by map) m) as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  (select cmd = 'INSERT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and (char_length(with_check) - char_length(replace(with_check, 'map_block_open', ''))) / 14 = 1
    from pg_policies where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks') as policy_kept,
  not exists (select 1 from public.blocks b where b.map = 'maplewood' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_block_on_closed,
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
