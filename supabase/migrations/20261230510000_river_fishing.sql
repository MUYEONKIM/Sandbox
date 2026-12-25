-- 강(다리 밑 맵 riverbridge)의 물에서 낚시가 되게 한다(2026-12-25). 20261229110000_new_map_p_fishing.sql과 같은 모양이다.
-- 하는 일:
--   1) fish_spots에 찌를 던질 수 있는 물 칸 사각형 한 줄을 넣는다(다리 동쪽 돌 둔치 앞 x 16~27, y 8~12, 민물).
--   2) fish_places에 이 맵에서 나오는 물고기를 넣는다. 호숫가(lakeside)의 줄을 그대로 옮겨 같은 물고기가 같은 때에 나온다. 새 물고기는 없다.
-- 표, 함수, 정책, 다른 맵의 줄은 바꾸지 않는다. 플레이어의 기록은 건드리지 않는다.
-- 배포 순서: 20261230500000_river_closed.sql → 이 파일 → 새 화면 배포. 지금 배포된 화면에는 이 맵이 없어 미리 실행해도 달라지는 것이 없다.
-- 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다(관리 화면에서 고친 값이 되돌아가지 않는다).
-- 되돌리기: delete from public.fish_spots where map = 'riverbridge'; delete from public.fish_places where map = 'riverbridge';
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 3칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   spot_in 이 맵의 물 칸 사각형이 한 줄 있고 켜져 있음, same_fish 이 맵의 물고기와 때가 호숫가와 같음,
--   fish_fit 이 맵에 나오는 물고기가 모두 이 맵의 물(민물)에 사는 것임.

begin;
set local lock_timeout = '5s';

insert into public.fish_spots (map, x0, y0, x1, y1, water) values
  ('riverbridge', 16, 8, 27, 12, 'fresh')
on conflict (map, x0, y0) do nothing;

insert into public.fish_places (fish, map, slot)
select p.fish, 'riverbridge', p.slot from public.fish_places p where p.map = 'lakeside'
on conflict (fish, map, slot) do nothing;

commit;

select
  (select count(*) = 1 and bool_and(enabled and water = 'fresh') from public.fish_spots where map = 'riverbridge') as spot_in,
  not exists (select 1 from public.fish_places a where a.map = 'lakeside' and not exists (select 1 from public.fish_places b where b.map = 'riverbridge' and b.fish = a.fish and b.slot = a.slot))
    and not exists (select 1 from public.fish_places b where b.map = 'riverbridge' and not exists (select 1 from public.fish_places a where a.map = 'lakeside' and a.fish = b.fish and a.slot = b.slot)) as same_fish,
  not exists (select 1 from public.fish_places p where p.map = 'riverbridge' and not exists (select 1 from public.fish_spots s join public.fish_kinds k on k.water = s.water where s.map = p.map and k.id = p.fish)) as fish_fit;
