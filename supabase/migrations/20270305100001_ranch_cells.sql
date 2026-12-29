-- 목장과 축사 예순 채에는 블록을 놓을 수 없다(2026-12-29).
--   표 map_closed_rows에 새 맵의 줄만 넣는다. 표, 함수, 정책, 다른 맵의 줄, 이미 놓인 블록은 바꾸지 않는다.
--   줄이 있는 맵에서 줄이 없는 칸은 모두 막힌 칸이라(map_block_open) 목장은 40줄, 축사는 한 줄씩만 적는다.
-- 순서: 이 파일 → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 확인: 맨 아래 select 한 줄이 모두 true여야 한다.

begin;
set local lock_timeout = '3s';

select set_config('ranch_cells.other_maps', (
  select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), ''))
  from public.map_closed_rows r where r.map <> 'ranch' and r.map !~ '^barn[0-9]+$'
), false);

insert into public.map_closed_rows (map, y, cells)
select 'ranch', y, repeat('1', 48) from generate_series(0, 39) as y
union all
select 'barn' || n, 0, repeat('1', 48) from generate_series(1, 60) as n
on conflict (map, y) do update set cells = excluded.cells where map_closed_rows.cells <> excluded.cells;

commit;

select
  (select count(*) from public.map_closed_rows where map = 'ranch') = 40 as ranch_rows,
  (select count(*) from public.map_closed_rows where map ~ '^barn[0-9]+$') = 60 as barn_rows,
  not public.map_block_open('ranch', 10, 16, 0, 'stone')
    and not public.map_block_open('ranch', 10, 16, 0, 'rd_tile_birch')
    and not public.map_block_open('barn1', 30, 25, 0, 'stone')
    and not public.map_block_open('barn60', 15, 0, 0, 'stone') as closed_ok,
  not exists (select 1 from public.blocks where map = 'ranch' or map ~ '^barn[0-9]+$') as no_blocks_there,
  current_setting('ranch_cells.other_maps', true) = (
    select md5(coalesce(string_agg(r.map || ':' || r.y || ':' || r.cells, ',' order by r.map, r.y), ''))
    from public.map_closed_rows r where r.map <> 'ranch' and r.map !~ '^barn[0-9]+$'
  ) as other_maps_same;
