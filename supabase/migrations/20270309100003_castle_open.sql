begin;
set local lock_timeout = '5s';
lock table public.content_plain_regions, public.player_plains in share row exclusive mode;

-- 기존 순서를 유지하고 열린 지역을 차례로 잇는다.
do $$
begin
  if not exists (select 1 from public.content_plain_regions where id = 'hell' and sort = 13 and enabled and run)
     or not exists (select 1 from public.content_plain_regions where id = 'castle' and sort = 14 and run_might = 420)
     or (select count(*) from public.content_hero_floors where region = 'castle') <> 8 then
    raise exception 'Region order or floor data missing';
  end if;
end;
$$;

update public.content_plain_regions set enabled = true, run = true
where id = 'castle' and (enabled, run) is distinct from (true, true);

create temporary table castle_links on commit drop as
select g.id, (
  select e.id from public.content_plain_regions e
  where e.sort < g.sort and e.enabled and (e.run or not g.run)
  order by e.sort desc limit 1
) as needs
from public.content_plain_regions g where g.sort >= 14;

-- 선행 지역이 바뀌어도 이미 갈 수 있던 곳에는 갈 수 있다.
insert into public.player_land_access (player, land)
select p.player, g.id
from public.content_plain_regions g
join pg_temp.castle_links w on w.id = g.id
join public.player_plains p on (g.needs is null or p.beaten ? g.needs)
where g.enabled and g.id <> 'castle' and w.needs is not null and g.needs is distinct from w.needs
  and not (p.beaten ? w.needs or p.beaten ? g.id)
on conflict do nothing;

update public.content_plain_regions g set needs = w.needs
from pg_temp.castle_links w where g.id = w.id and g.needs is distinct from w.needs;

-- 네 기술 원정의 층별 힘. 마지막 층의 power는 군주에게 적용된다.
update public.content_hero_floors f
set might = 420, power = v.power, elite_power = v.elite_power
from (values
  (1, 217, 266),
  (2, 235, 266),
  (3, 257, 266),
  (4, 274, 266),
  (5, 291, 321),
  (6, 306, 412),
  (7, 321, 503),
  (8, 271, 503)
) as v(floor, power, elite_power)
where f.region = 'castle' and f.floor = v.floor
  and (f.might, f.power, f.elite_power) is distinct from (420, v.power, v.elite_power);

update public.content_hero_moves m set effect = m.effect || v.patch
from (values
  ('namekeeper_4', '{"weak":1}'::jsonb),
  ('namekeeper_9', '{"heal":6,"boost":2}'::jsonb)
) as v(id, patch)
where m.id = v.id and not m.effect @> v.patch;

commit;
