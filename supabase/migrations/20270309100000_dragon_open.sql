begin;
set local lock_timeout = '5s';
lock table public.content_plain_regions, public.player_plains in share row exclusive mode;

-- 기존 순서를 유지하고 열린 지역을 차례로 잇는다.
do $$
begin
  if not exists (select 1 from public.content_plain_regions where id = 'abyss' and sort = 10 and enabled and run)
     or not exists (select 1 from public.content_plain_regions where id = 'dragon' and sort = 11 and run_might = 390)
     or (select count(*) from public.content_hero_floors where region = 'dragon') <> 8 then
    raise exception 'Region order or floor data missing';
  end if;
end;
$$;

update public.content_plain_regions set enabled = true, run = true
where id = 'dragon' and (enabled, run) is distinct from (true, true);

create temporary table dragon_links on commit drop as
select g.id, (
  select e.id from public.content_plain_regions e
  where e.sort < g.sort and e.enabled and (e.run or not g.run)
  order by e.sort desc limit 1
) as needs
from public.content_plain_regions g where g.sort >= 11;

-- 선행 지역이 바뀌어도 이미 갈 수 있던 곳에는 갈 수 있다.
insert into public.player_land_access (player, land)
select p.player, g.id
from public.content_plain_regions g
join pg_temp.dragon_links w on w.id = g.id
join public.player_plains p on (g.needs is null or p.beaten ? g.needs)
where g.enabled and g.id <> 'dragon' and w.needs is not null and g.needs is distinct from w.needs
  and not (p.beaten ? w.needs or p.beaten ? g.id)
on conflict do nothing;

update public.content_plain_regions g set needs = w.needs
from pg_temp.dragon_links w where g.id = w.id and g.needs is distinct from w.needs;

-- 네 기술 원정의 층별 힘. 마지막 층의 power는 군주에게 적용된다.
update public.content_hero_floors f
set might = 390, power = v.power, elite_power = v.elite_power
from (values
  (1, 272, 321),
  (2, 294, 321),
  (3, 321, 321),
  (4, 342, 321),
  (5, 363, 342),
  (6, 383, 363),
  (7, 400, 380),
  (8, 317, 380)
) as v(floor, power, elite_power)
where f.region = 'dragon' and f.floor = v.floor
  and (f.might, f.power, f.elite_power) is distinct from (390, v.power, v.elite_power);

commit;
