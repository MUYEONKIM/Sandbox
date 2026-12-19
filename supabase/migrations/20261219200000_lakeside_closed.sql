-- 새 맵 '호숫가'(lakeside)의 블록 금지 칸을 서버에 넣는다(2026-12-19, PM 전달 사용자 "이대로 좋다").
--   20261219000000_hill_reserved.sql이 만든 표 map_closed_rows에 호숫가 46줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄은 그대로다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸 1011, '1' 아무것도 놓을 수 없는 칸 1009, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸 96.
--   화면의 World.canPlace가 답하는 값을 46×46 칸 모두 옮겼다. 화면 자료(src/game/hills/lakeside.ts)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--   길 끝이 서로 이어져도 뒷산의 금지 칸은 바뀌지 않는다(화면 map.ts hillReserved).
--
-- ⚠ 배포 순서: 20261219000000_hill_reserved.sql(뒷산 배포에 들어 있음) → 이 파일 → 호숫가 화면 배포. 표나 함수가 없으면 오류로 멈추고 아무것도 바뀌지 않는다.
--   지금 배포된 화면에는 호숫가가 없어 미리 실행해도 달라지는 것이 없다.
-- ⚠ 이미 호숫가에 놓인 블록은 건드리지 않는다.
-- ⚠ 되돌리기 어려운 것: 없다. 되돌리려면 delete from public.map_closed_rows where map = 'lakeside'.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 7칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

-- 왼쪽부터 x 0~45.
delete from public.map_closed_rows where map = 'lakeside';
insert into public.map_closed_rows (map, y, cells) values
  ('lakeside', 0, '0000010001111111000011011000010000000010tt0000'),
  ('lakeside', 1, '0001000011111111010011000010001100101001111000'),
  ('lakeside', 2, '1000100001111111001001100000011111000100tt0010'),
  ('lakeside', 3, '000000000100001100100111tt10011011t1t010000000'),
  ('lakeside', 4, '0000000000000011100000001100000110t1t000100001'),
  ('lakeside', 5, '010011010010001110000000tt00tt000000011t1t0010'),
  ('lakeside', 6, '000100000000000110000000000011010011001t1t1000'),
  ('lakeside', 7, '00000010000000t11t0110tt0000tt0001000000000100'),
  ('lakeside', 8, '00011000000000t11t0000110010001000101001110100'),
  ('lakeside', 9, '0100100010100001100000tt000000000000t1t0001000'),
  ('lakeside', 10, '110001000100001111000000000000000000t1t0000101'),
  ('lakeside', 11, '00000000000000001110010000000001100000000tt010'),
  ('lakeside', 12, '1tt0010000000011110001001000110111111100011000'),
  ('lakeside', 13, '011000100000tt101111111110101011111111111tt010'),
  ('lakeside', 14, '0tt00t1t00011111111111111110111111111111000101'),
  ('lakeside', 15, '11110t1t00011111111111111111111111111111100000'),
  ('lakeside', 16, '1111100000111111111111111111111111111111000001'),
  ('lakeside', 17, '1111000000111111111111111111111111111100000000'),
  ('lakeside', 18, '1111100000111111111111111111111111111111100001'),
  ('lakeside', 19, '1111100000011111111111110011011111111101000100'),
  ('lakeside', 20, '1000000000001111111111110001000111111100000111'),
  ('lakeside', 21, '0001001000111111111111000111010011111111000111'),
  ('lakeside', 22, '0001000000001111111111000100t1tt11111111t00111'),
  ('lakeside', 23, '0100000000011111111111100tt0t1tt11111111t00111'),
  ('lakeside', 24, '0011000000111111111111100110000011111111000111'),
  ('lakeside', 25, '0000100000011111111111100tt11001111111111tt111'),
  ('lakeside', 26, '0010100000111111011111110000001111111111011111'),
  ('lakeside', 27, '00001000011111100111111111111111111111100tt000'),
  ('lakeside', 28, '01110100t111111t000111111111111111111110000101'),
  ('lakeside', 29, '0110100001111110111111111111111111111110001000'),
  ('lakeside', 30, '0000000001111111111111111111111111111110001111'),
  ('lakeside', 31, '0111000001111111111111111111111111111110001111'),
  ('lakeside', 32, '1000100000111111111100111111111111111110t1t111'),
  ('lakeside', 33, '010000tt00011111111100001111111111111010t1t110'),
  ('lakeside', 34, '0000001100001111110000001111111111111010000101'),
  ('lakeside', 35, '110010tt00000011110000011111111111110000001000'),
  ('lakeside', 36, '111t1t0110000100011100000100111111100010011010'),
  ('lakeside', 37, '111t1t10t1t0000001110001100000111100111tt00001'),
  ('lakeside', 38, '11100110t1t00000010000000110010111000001100000'),
  ('lakeside', 39, '0000100100000000000000000000000t111t000tt00000'),
  ('lakeside', 40, '1111101010110000000000000000000t111t000tt00010'),
  ('lakeside', 41, '111100000000101000tt00000000000011101111100000'),
  ('lakeside', 42, '111111100001010000110001001000000111000tt00100'),
  ('lakeside', 43, '000000000000101000tt01000011111111111010001010'),
  ('lakeside', 44, '0010100000100001010010000011111111110000100000'),
  ('lakeside', 45, '0000000010000001000100011011111111110000000100');

commit;

-- 확인 select의 칸:
--   board_match 호숫가 46줄이 화면과 같음(md5)·칸 수, rule_ok 놓을 수 있는 칸·없는 칸·바닥 타일만 되는 칸·표 밖에서 함수가 맞게 답함,
--   other_maps_same 표에 있는 다른 맵은 뒷산 하나이고 46줄이 그대로, table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   policy_kept 블록 넣기 정책이 함수를 한 번 씀, no_block_on_closed 호숫가 금지 칸에 이미 놓인 블록 없음, same_write_policies 쓰기 정책 목록이 그대로.
select
  (select count(*) = 46 and bool_and(char_length(cells) = 46) and md5(string_agg(cells, '' order by y)) = '3d30a039b7ef07be2551ca87177ac2cb'
    from public.map_closed_rows where map = 'lakeside')
    and (select count(*) filter (where c = '0') = 1011 and count(*) filter (where c = '1') = 1009 and count(*) filter (where c = 't') = 96
      from public.map_closed_rows r, string_to_table(r.cells, null) c where r.map = 'lakeside') as board_match,
  public.map_block_open('lakeside', 0, 0, 0, 'stone') and public.map_block_open('lakeside', 0, 0, 0, 'rd_tile_birch') and public.map_block_open('lakeside', 0, 0, 3, 'stone')
    and not public.map_block_open('lakeside', 5, 0, 0, 'stone') and not public.map_block_open('lakeside', 5, 0, 0, 'rd_tile_birch')
    and public.map_block_open('lakeside', 40, 0, 0, 'rd_tile_birch') and not public.map_block_open('lakeside', 40, 0, 0, 'stone') and not public.map_block_open('lakeside', 40, 0, 1, 'rd_tile_birch')
    and not public.map_block_open('lakeside', 46, 0, 0, 'stone') and not public.map_block_open('lakeside', 0, 46, 0, 'stone') as rule_ok,
  (select count(*) = 46 and bool_and(map = 'backhill') and md5(string_agg(cells, '' order by y)) = '4f0f92171e0fb3455e038e097455c484'
    from public.map_closed_rows where map <> 'lakeside') as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  (select cmd = 'INSERT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and (char_length(with_check) - char_length(replace(with_check, 'map_block_open', ''))) / 14 = 1
    from pg_policies where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks') as policy_kept,
  not exists (select 1 from public.blocks b where b.map = 'lakeside' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_block_on_closed,
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
