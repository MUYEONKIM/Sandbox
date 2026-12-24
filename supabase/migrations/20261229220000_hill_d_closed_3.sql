-- 새 언덕 방식 맵 한 곳(맵 이름 citytower)의 블록 금지 칸을 서버에 넣는다(2026-12-25).
--   2차(같은 날): 북쪽과 동쪽 테두리의 땅 높이와 그 자리의 나무, 광장의 등 자리를 바꿔 68줄을 마지막 상태로 다시 넣는다.
--   3차(같은 날): 꼭대기 탑 뒤의 화단 세 칸을 비워(북쪽 망원경으로 가는 길) 그 세 칸이 놓을 수 있는 칸이 됐다.
--   앞 두 파일(20261229200000_hill_d_closed.sql, 20261229210000_hill_d_closed_2.sql)과 같은 줄을 지우고 다시 넣으므로 운영에서는 이 파일 하나만 실행하면 된다(앞 파일을 먼저 실행했어도 된다).
--   표 map_closed_rows(20261219000000_hill_reserved.sql)에 이 맵의 줄만 넣는다(모두 68줄). 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--     가로 48칸 × 세로 68칸: '0' 1299, '1' 1953, 't' 12.
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다. 화면 자료(src/game/hills/의 맵 파일, 건물, 정류장, 탈것)를 바꾸면 이 줄도 새 SQL로 바꾼다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 지금 배포된 화면에는 이 맵이 없어 미리 실행해도 달라지는 것이 없다.
-- 다른 작업의 SQL과는 서로 상관없다. 어느 것을 먼저 실행해도 된다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 되돌리기: 20261229220000_hill_d_closed_3_rollback.sql(이 맵의 줄만 지운다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 7칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 맵 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('hill_d.other_maps', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'citytower'), false), set_config('hill_d.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0.
delete from public.map_closed_rows where map = 'citytower';
insert into public.map_closed_rows (map, y, cells) values
  ('citytower', 0, '111111111111111111111111111111111111111111111111'),
  ('citytower', 1, '111111111111111111111111111111111111111111111111'),
  ('citytower', 2, '111111111111111111111111111111111111111111111111'),
  ('citytower', 3, '111111111111111111111111111111111111111111111111'),
  ('citytower', 4, '111111111111111111111111111111111111111111111111'),
  ('citytower', 5, '111111111111111111111111100011111111111111111111'),
  ('citytower', 6, '111111111111101111110001111000111111111111111111'),
  ('citytower', 7, '111111111111011111101011111000111111111111111111'),
  ('citytower', 8, '111111111111111111000011111000001111111111111111'),
  ('citytower', 9, '111111111111111111111011111000001111111111111111'),
  ('citytower', 10, '111111111110111111111011111000001111111111111111'),
  ('citytower', 11, '111111111111111111111011111000001111111111111111'),
  ('citytower', 12, '111111111111111111111111111000000111111111111111'),
  ('citytower', 13, '111111111111111111111100000000001111111111111111'),
  ('citytower', 14, '111111111111110001111100000001001111111111111111'),
  ('citytower', 15, '111111111101000001111100000001001111100111111111'),
  ('citytower', 16, '111111110011100001111100000000001111110111111111'),
  ('citytower', 17, '111111110011100000100100000001011111111111111111'),
  ('citytower', 18, '111111110111010001010100000001111111101011111111'),
  ('citytower', 19, '111111101111100000001100000011111111111111111111'),
  ('citytower', 20, '111111110111111000010010001111111001111110111111'),
  ('citytower', 21, '111111101000100001000000000101110010111111111111'),
  ('citytower', 22, '111111101100001000001000000000010100001111111111'),
  ('citytower', 23, '111111001100000111111000000101101010101111111111'),
  ('citytower', 24, '11111110111011000000111ttt0110000000000111111111'),
  ('citytower', 25, '111111001001110001000001111100100000000111111111'),
  ('citytower', 26, '111111000100100000000001111000011110000000011111'),
  ('citytower', 27, '11110001000100000110101ttt0101000000010010011111'),
  ('citytower', 28, '111111001100100000001010000000101000010010011111'),
  ('citytower', 29, '111100001000000000000100001010100000000100011111'),
  ('citytower', 30, '111100101001000000101000000110101000000001001111'),
  ('citytower', 31, '111010110100010001111000000010001000000000001111'),
  ('citytower', 32, '111010100000100000010000000000000000000000000111'),
  ('citytower', 33, '111111000010001000110110000000000000000000001111'),
  ('citytower', 34, '111110100010000110010000000000000001010000011111'),
  ('citytower', 35, '111000001001001000001100000010100001000010000111'),
  ('citytower', 36, '111011001000000000000010000000000000010100110111'),
  ('citytower', 37, '111111000001000000010100000111000010001111000111'),
  ('citytower', 38, '111101100000100001010000000111000000010100011111'),
  ('citytower', 39, '111111000001111000011000000111000001010001001111'),
  ('citytower', 40, '111100000000110001110100100000100001100001001111'),
  ('citytower', 41, '111010001111100000110000000110000001110000111111'),
  ('citytower', 42, '111001011000001000110011100110100001101000011101'),
  ('citytower', 43, '111101110110100000001100000000100001100100000111'),
  ('citytower', 44, '111110000001000001011110000000000010000000001111'),
  ('citytower', 45, '111101001011100110111110000000000000000000000111'),
  ('citytower', 46, '111111110001000000111100000000000000000000000111'),
  ('citytower', 47, '111111111100000000110000000010000000000101100111'),
  ('citytower', 48, '111110111110001001000010001100000000000000001111'),
  ('citytower', 49, '111110010110001000000000000101001000111011111100'),
  ('citytower', 50, '111110000110001000100110000101011010100011111111'),
  ('citytower', 51, '11111100011000111100111ttt0000001011100001111111'),
  ('citytower', 52, '111111011010001111100111110010111000010001111111'),
  ('citytower', 53, '111111001000001111100011111100000001000101111111'),
  ('citytower', 54, '11111110000000111111110ttt0000000010000011111111'),
  ('citytower', 55, '111110010001001111111100000010100100100011111111'),
  ('citytower', 56, '111110100000001111111100000000000000000010111111'),
  ('citytower', 57, '111110001000101111111100000000010001000000011111'),
  ('citytower', 58, '111111100000001111111100000000010100000010011111'),
  ('citytower', 59, '111111000000000000011111000000001100000111111111'),
  ('citytower', 60, '111111100000000000011111000000100010001011111111'),
  ('citytower', 61, '111111111101110000011111000001110000000011111111'),
  ('citytower', 62, '111111111101000100111111000011110100001111111111'),
  ('citytower', 63, '111111111110010010111111000001110000000111111111'),
  ('citytower', 64, '111111111111010111101000000000111101111111111111'),
  ('citytower', 65, '111111111111111111111111111111111111111111111111'),
  ('citytower', 66, '111111111111111111111111111111111111111111111111'),
  ('citytower', 67, '111111111111111111111111111111111111111111111111');

commit;

-- 확인 select의 칸:
--   board_match 이 맵의 줄 수, 한 줄 글자 수, 칸 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 이 맵에서 맞게 답함(놓을 수 있는 칸과 그 위 층, 바닥 타일만 되는 칸, 막힌 칸, 동쪽과 남쪽 바깥, 맵 귀퉁이),
--   other_maps_same 다른 맵의 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함, policy_kept 블록 넣기 정책이 함수를 한 번 씀,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같고 원래 있던 다섯 가지가 모두 있음,
--   no_blocks_on_closed 이 맵의 금지 칸에 이미 놓인 블록이 0개다(false여도 줄은 제대로 들어간 것이다).
select
  (select count(*) = 1 and bool_and(map = 'citytower' and n = 68 and lo = 0 and hi = 67 and wmin = 48 and wmax = 48 and h = '2703e4a09dfe8b1d0c4b29bf561794df' and n0 = 1299 and n1 = 1953 and nt = 12)
    from (select r.map, count(*) as n, min(r.y) as lo, max(r.y) as hi, min(char_length(r.cells)) as wmin, max(char_length(r.cells)) as wmax, md5(string_agg(r.cells, '' order by r.y)) as h,
        sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) as n0, sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) as n1, sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) as nt
      from public.map_closed_rows r where r.map = 'citytower' group by r.map) m) as board_match,
  public.map_block_open('citytower', 21, 11, 0, 'stone') and public.map_block_open('citytower', 21, 11, 0, 'rd_tile_birch') and public.map_block_open('citytower', 21, 11, 3, 'stone') and public.map_block_open('citytower', 23, 24, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 23, 24, 0, 'stone') and not public.map_block_open('citytower', 23, 24, 1, 'rd_tile_birch') and not public.map_block_open('citytower', 6, 11, 0, 'stone') and not public.map_block_open('citytower', 6, 11, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 48, 11, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 21, 68, 0, 'rd_tile_birch') and not public.map_block_open('citytower', 0, 0, 0, 'stone') as rule_ok,
  coalesce(nullif(current_setting('hill_d.other_maps', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'citytower'))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where r.map <> 'citytower') as other_maps_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  (select cmd = 'INSERT' and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and (char_length(with_check) - char_length(replace(with_check, 'map_block_open', ''))) / 14 = 1
    from pg_policies where schemaname = 'public' and tablename = 'blocks' and policyname = 'players place blocks') as policy_kept,
  coalesce(nullif(current_setting('hill_d.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    and (select count(distinct tablename || ':' || cmd) from pg_policies where schemaname = 'public'
      and tablename || ':' || cmd in ('blocks:DELETE', 'blocks:INSERT', 'profiles:UPDATE', 'town_decor_removed:INSERT', 'town_floor_removed:INSERT')) = 5 as same_write_policies,
  not exists (select 1 from public.blocks b where b.map = 'citytower' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
