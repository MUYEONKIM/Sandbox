-- 과수원의 땅은 스무 곳이고, 맵은 56 x 54칸이며 블록을 놓을 수 없다(src/game/orchardPlan.ts).
begin;
update public.content_settings set value=20 where key='orchard.lots' and value<>20;
insert into public.map_closed_rows(map,y,cells)
select 'orchard',y,repeat('1',56) from generate_series(0,53) y
on conflict(map,y) do update set cells=excluded.cells where map_closed_rows.cells<>excluded.cells;
commit;
