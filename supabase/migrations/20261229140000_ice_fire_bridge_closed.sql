-- 언덕 방식 맵 두 곳(맵 이름 glacier, volcano)의 블록 금지 칸 네 줄을 고친다(2026-12-25).
--   폭이 여러 칸인 다리의 끝 줄을 화면이 다른 방향 다리로 잘못 읽던 것을 고치면서(src/game/terrain.ts crossingAxis) 다리 둘레 여섯 칸의 답이 바뀌었다.
--     glacier: (47,26) t → 0, (50,26) t → 0, (48,27) 0 → t, (49,27) 0 → t
--     volcano: (66,34) 0 → t, (67,35) t → 0
--   표 map_closed_rows에서 glacier의 y 26·27 줄과 volcano의 y 34·35 줄만 바꾼다. 표, 함수, 정책, 그 밖의 줄은 바꾸지 않는다.
--   칸 글자: '0' 블록을 놓을 수 있는 칸, '1' 아무것도 놓을 수 없는 칸, 't' 바닥 타일만(맨 아래 z = 0) 놓을 수 있는 칸.
--   화면의 World.canPlace가 답하는 값을 칸마다 옮겼다.
--
-- 배포 순서: 이 파일 → 새 화면 배포. 실행하고 새 화면이 올라가기 전까지는 이 여섯 칸에서 화면과 서버의 답이 다르다.
--   2026-12-25에 읽기 전용으로 본 운영 DB에는 두 맵에 놓인 블록이 0개였다.
-- 다른 작업의 SQL과는 서로 상관없다. 어느 것을 먼저 실행해도 된다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 바꾸기 전의 네 줄이 예전 값도 새 값도 아니면(그 사이에 다른 것이 이 줄을 바꿨으면) 아무것도 바꾸지 않고 멈춘다.
-- 되돌리기: 20261229140000_ice_fire_bridge_closed_rollback.sql(네 줄을 예전 값으로 되돌린다).
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 6칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다). 칸 뜻은 그 위에 적었다.

begin;
set local lock_timeout = '5s';

-- 바꾸기 전의 다른 줄과 쓰기 정책을 이 접속에만 적어 두고 맨 아래에서 견준다(데이터는 바꾸지 않는다).
select set_config('ice_fire.other_rows', (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where not ((r.map = 'glacier' and r.y in (26, 27)) or (r.map = 'volcano' and r.y in (34, 35)))), false), set_config('ice_fire.policies', (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')), false);

-- 왼쪽부터 x 0. 줄마다 (맵, y, 예전 값, 새 값).
create temporary table ice_fire_rows (map text, y integer, old_cells text, new_cells text) on commit drop;
insert into ice_fire_rows (map, y, old_cells, new_cells) values
  ('glacier', 26, '11000000000000000001111111111111111111111100000t11t0000000000001', '1100000000000000000111111111111111111111110000001100000000000001'),
  ('glacier', 27, '1000000000001100000001111111111111111111100000000000000000000001', '100000000000110000000111111111111111111110000000tt00000000000001'),
  ('volcano', 34, '1000010000000001000000tt0000000000000100000000000000000000001001000001010101001111', '1000010000000001000000tt000000000000010000000000000000000000100100t001010101001111'),
  ('volcano', 35, '11000000000000001000001100000000000010000000010000000000000011000t1t00010000000000', '11000000000000001000001100000000000010000000010000000000000011000t1000010000000000');

do $$
declare
  bad text;
begin
  select string_agg(f.map || ' y ' || f.y, ', ' order by f.map, f.y) into bad
    from ice_fire_rows f left join public.map_closed_rows r on r.map = f.map and r.y = f.y
    where r.cells is null or r.cells not in (f.old_cells, f.new_cells);
  if bad is not null then
    raise exception '바꾸기 전 줄이 예전 값도 새 값도 아니다: %', bad;
  end if;
end $$;

update public.map_closed_rows r set cells = f.new_cells from ice_fire_rows f where r.map = f.map and r.y = f.y and r.cells <> f.new_cells;

commit;

-- 확인 select의 칸:
--   board_match 두 맵의 줄 수, 한 줄 글자 수, 칸 수, 내용(md5)이 새 화면과 같음,
--   rule_ok 함수가 바뀐 여섯 칸에서 맞게 답함(놓을 수 있게 된 칸, 바닥 타일만 되는 칸, 그대로 막힌 다리 칸),
--   other_rows_same 네 줄 말고 모든 줄이 이 파일을 실행하기 바로 전과 같음(select만 따로 실행하면 견줄 값이 없어 true),
--   table_locked 표를 로그인한 사람과 anon이 읽지도 쓰지도 못함,
--   same_write_policies 쓰기 정책 목록이 실행하기 바로 전과 같음(select만 따로 실행하면 true),
--   no_blocks_on_closed 두 맵의 금지 칸에 이미 놓인 블록이 0개다(false여도 줄은 제대로 들어간 것이다).
select
  (select count(*) = 2 and bool_and((map = 'glacier' and n = 86 and lo = 0 and hi = 85 and wmin = 64 and wmax = 64 and h = '1bc1c73841bc0fde11f863a16caff2a0' and n0 = 3881 and n1 = 1536 and nt = 87) or (map = 'volcano' and n = 66 and lo = 0 and hi = 65 and wmin = 82 and wmax = 82 and h = 'bf725822e1abe530f6df006ea0b0a4a2' and n0 = 3556 and n1 = 1778 and nt = 78))
    from (select r.map, count(*) as n, min(r.y) as lo, max(r.y) as hi, min(char_length(r.cells)) as wmin, max(char_length(r.cells)) as wmax, md5(string_agg(r.cells, '' order by r.y)) as h,
        sum(char_length(r.cells) - char_length(replace(r.cells, '0', ''))) as n0, sum(char_length(r.cells) - char_length(replace(r.cells, '1', ''))) as n1, sum(char_length(r.cells) - char_length(replace(r.cells, 't', ''))) as nt
      from public.map_closed_rows r where r.map in ('glacier', 'volcano') group by r.map) m) as board_match,
  public.map_block_open('glacier', 47, 26, 0, 'stone') and public.map_block_open('glacier', 50, 26, 0, 'stone') and public.map_block_open('glacier', 48, 27, 0, 'rd_tile_birch') and not public.map_block_open('glacier', 48, 27, 0, 'stone') and public.map_block_open('glacier', 49, 27, 0, 'rd_tile_birch') and not public.map_block_open('glacier', 49, 27, 0, 'stone') and not public.map_block_open('glacier', 48, 26, 0, 'rd_tile_birch') and public.map_block_open('volcano', 66, 34, 0, 'rd_tile_birch') and not public.map_block_open('volcano', 66, 34, 0, 'stone') and public.map_block_open('volcano', 67, 35, 0, 'stone') and not public.map_block_open('volcano', 66, 35, 0, 'rd_tile_birch') as rule_ok,
  coalesce(nullif(current_setting('ice_fire.other_rows', true), ''), (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where not ((r.map = 'glacier' and r.y in (26, 27)) or (r.map = 'volcano' and r.y in (34, 35)))))
    = (select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), '')) from public.map_closed_rows r where not ((r.map = 'glacier' and r.y in (26, 27)) or (r.map = 'volcano' and r.y in (34, 35)))) as other_rows_same,
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and (select relrowsecurity from pg_class where oid = 'public.map_closed_rows'::regclass)
    and not exists (select 1 from pg_policy where polrelid = 'public.map_closed_rows'::regclass) as table_locked,
  coalesce(nullif(current_setting('ice_fire.policies', true), ''), (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')))
    = (select string_agg(tablename || ':' || cmd || ':' || policyname, ',' order by tablename, cmd, policyname) from pg_policies where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) as same_write_policies,
  not exists (select 1 from public.blocks b where b.map in ('glacier', 'volcano') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as no_blocks_on_closed;
