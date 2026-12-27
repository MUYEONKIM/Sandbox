-- 갈림길 한 판을 둘째, 셋째, 넷째 지역으로 넓힌다(2026-12-27, 사용자 "다른맵도 갈림길형식으로 바꾸는 등을 진행하자"). 모두 꺼진 채 들어간다.
-- 하는 일
--   1. content_plain_regions에 run_might 칸(지역의 기준 힘). 첫 지역은 100이라 셈이 전과 같다
--      content_run_packs에 power 칸(무리마다의 힘, 백분율). 있던 무리는 100이라 셈이 전과 같다
--   2. run_rules: 무리의 힘에 무리마다의 백분율을 곱하고, 기준 힘보다 는 비율로 따라 오르게 한다(설정 run.follow). 바꾼 함수는 이것 하나다
--   3. 지역마다 층 여덟, 무리 스물, 맵 열하나. 장치 여섯, 상자 둘(plain 좋은 것 하나, lucky 좋은 것 둘)
-- 맵의 첫 몬스터(foes의 첫째)는 맵의 장치에 맞춘다: marsh는 물에 사는 것, forest는 쫓아다니는 것, cliff는 나는 것
--
-- ⚠ 배포 순서: 20270123100000_run.sql → 20270124100000_run_maps.sql → 이 파일. 다섯째 지역의 SQL은 있어도 없어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다(값을 바꾸려면 줄을 고친다). 전체가 한 트랜잭션이고 플레이어의 기록은 건드리지 않는다.
-- ⚠ 켜기(지역마다, 그 지역의 화면을 배포한 뒤): update public.content_plain_regions set run = true where id = 'marsh';   끄기는 false(하던 판은 끝까지 간다)
-- ⚠ 되돌리기: open-sql/rollback/20270125100000_run_lands_rollback.sql. 확인만: 20270125100000_run_lands_check.sql.txt

begin;
set local lock_timeout = '5s';

-- 1. 지역의 기준 힘
alter table public.content_plain_regions add column if not exists run_might integer not null default 100 check (run_might between 100 and 1000);
comment on column public.content_plain_regions.run_might is '갈림길의 기준 힘. 내 힘(plain_pow의 might)이 이보다 는 비율의 run.follow 백분율만큼 무리의 힘도 오른다. 첫 지역은 100(처음 온 사람)';
alter table public.content_run_packs add column if not exists power integer not null default 100 check (power between 10 and 300);
comment on column public.content_run_packs.power is '이 무리만의 힘(백분율). 층의 힘에 곱한다';
update public.content_plain_regions g set run_might = v.n from (values ('marsh', 115), ('forest', 140), ('cliff', 180)) as v (id, n) where g.id = v.id and g.run_might = 100;
update public.content_settings set note = '내 힘이 지역의 기준 힘(content_plain_regions의 run_might)보다 는 비율의 이 백분율이 갈림길 무리의 힘에도 든다. 0이면 누구에게나 같은 무리' where key = 'run.follow';

-- 2. 무리의 힘이 따라 오르는 셈
create or replace function public.run_rules(pow jsonb, land text, node jsonb)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  r jsonb := public.plain_rules(pow, land);
  gifts jsonb := '[]';
  e public.content_run_gifts%rowtype;
  f record;
  was jsonb; one jsonb; said text;
  a integer; h integer; b integer;
  power integer; base integer;
begin
  for e in select * from public.content_run_gifts x where x.enabled order by x.sort loop
    was := r -> 'skills' -> e.skill;
    a := (pow -> coalesce(was ->> 'who', 'me') ->> 'atk')::integer; h := (pow -> coalesce(was ->> 'who', 'me') ->> 'hp')::integer;
    one := e.patch; said := e.text;
    for f in select k.key, k.value from jsonb_each_text(e.patch) k loop
      -- plain_rules가 물건에 힘을 곱하는 것과 같다
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('dmg', 'vs_burn', 'boost') then a
        when f.key in ('heal', 'shield', 'after_heal', 'start_shield', 'break_shield', 'all_shield', 'max_hp') then h end;
      if b is not null then one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100); end if;
      said := replace(replace(said, '{' || f.key || '}', one ->> f.key), '{was.' || f.key || '}', coalesce(was ->> f.key, ''));
    end loop;
    gifts := gifts || jsonb_build_array(jsonb_build_object('id', e.id, 'who', e.who, 'name', e.name, 'text', said, 'skill', e.skill, 'patch', one, 'fine', true));
  end loop;
  if node ? 'foes' then
    select case when node ->> 'kind' = 'elite' then x.elite_power else x.power end into strict power from public.content_run_floors x where x.region = land and x.floor = (node ->> 'floor')::integer;
    -- 무리마다의 힘(content_run_packs의 power, 백분율)
    power := (power * coalesce((select p.power from public.content_run_packs p where p.region = land and p.kind = node ->> 'kind' and to_jsonb(p.foes) = node -> 'foes' order by p.sort limit 1), 100) + 50) / 100;
    -- 지역의 기준 힘(run_might)보다 는 비율만큼 따라 오른다. 기준이 100인 첫 지역은 전과 같은 셈이다
    select g.run_might into strict base from public.content_plain_regions g where g.id = land;
    power := (power * (100 + greatest(0, coalesce((pow ->> 'might')::integer, 100) - base) * public.run_setting('follow', 0) / base) + 50) / 100;
  end if;
  return r || jsonb_build_object('gifts', (r -> 'gifts') || gifts, 'packs', '{}'::jsonb, 'events', '[]'::jsonb,
    'foes', (select jsonb_object_agg(x.key, x.value) from jsonb_each(r -> 'foes') x join public.content_trip_foes t on t.id = x.key where t.region = land),
    'steps', case when power is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('always', jsonb_build_array(node -> 'kind'), 'one_of', '[]'::jsonb, 'early', power)
      -- 그 지역의 자리에 붙는 값(바람 같은 것)
      || coalesce((select x.v - 'always' - 'one_of' - 'early' from (select r -> 'steps' -> (select count(*) from public.content_plain_spots s
        where s.sort < (select min(q.sort) from public.content_plain_spots q where public.plain_region(split_part(q.id, ':', 1)) = land))::integer as v) x), '{}')) end);
end;
$$;
revoke all on function public.run_rules(jsonb, text, jsonb) from public, anon, authenticated;

-- 3. 값
insert into public.content_run_tricks (id, energy, foe_hp) values ('ripple', 1, 100), ('sluice', 0, 90), ('dazzle', 1, 100), ('log', 0, 90), ('dive', 1, 100), ('knell', 0, 90) on conflict (id) do nothing;
insert into public.content_run_chests (id, pool, fine) values ('plain', 'any', 1), ('lucky', 'any', 2) on conflict (id) do nothing;

insert into public.content_run_floors (id, region, floor, fight, elite, rest, odd, power, elite_power) values
  ('marsh:1', 'marsh', 1, 1, 0, 0, 0, 76, 92),
  ('marsh:2', 'marsh', 2, 5, 0, 0, 4, 83, 92),
  ('marsh:3', 'marsh', 3, 5, 0, 2, 3, 91, 92),
  ('marsh:4', 'marsh', 4, 4, 3, 0, 2, 97, 92),
  ('marsh:5', 'marsh', 5, 4, 2, 3, 1, 103, 98),
  ('marsh:6', 'marsh', 6, 4, 3, 0, 2, 109, 104),
  ('marsh:7', 'marsh', 7, 4, 3, 0, 1, 114, 108),
  ('marsh:8', 'marsh', 8, 0, 0, 0, 0, 92, 108),
  ('forest:1', 'forest', 1, 1, 0, 0, 0, 92, 110),
  ('forest:2', 'forest', 2, 5, 0, 0, 4, 101, 110),
  ('forest:3', 'forest', 3, 5, 0, 2, 3, 110, 110),
  ('forest:4', 'forest', 4, 4, 3, 0, 2, 115, 110),
  ('forest:5', 'forest', 5, 4, 2, 3, 1, 122, 117),
  ('forest:6', 'forest', 6, 4, 3, 0, 2, 129, 124),
  ('forest:7', 'forest', 7, 4, 3, 0, 1, 134, 128),
  ('forest:8', 'forest', 8, 0, 0, 0, 0, 101, 128),
  ('cliff:1', 'cliff', 1, 1, 0, 0, 0, 131, 155),
  ('cliff:2', 'cliff', 2, 5, 0, 0, 4, 143, 155),
  ('cliff:3', 'cliff', 3, 5, 0, 2, 3, 157, 155),
  ('cliff:4', 'cliff', 4, 4, 3, 0, 2, 165, 155),
  ('cliff:5', 'cliff', 5, 4, 2, 3, 1, 175, 164),
  ('cliff:6', 'cliff', 6, 4, 3, 0, 2, 185, 173),
  ('cliff:7', 'cliff', 7, 4, 3, 0, 1, 193, 180),
  ('cliff:8', 'cliff', 8, 0, 0, 0, 0, 192, 180)
on conflict (id) do nothing;

insert into public.content_run_packs (id, region, kind, foes, low, high, sort) values
  ('marsh:a1', 'marsh', 'fight', '{leech}', 1, 2, 101),
  ('marsh:a2', 'marsh', 'fight', '{snake}', 1, 2, 102),
  ('marsh:a3', 'marsh', 'fight', '{drowned}', 1, 2, 103),
  ('marsh:a4', 'marsh', 'fight', '{leech,swarm}', 1, 3, 104),
  ('marsh:a5', 'marsh', 'fight', '{snake,swarm}', 1, 3, 105),
  ('marsh:b1', 'marsh', 'fight', '{drowned,fungus}', 2, 5, 106),
  ('marsh:b2', 'marsh', 'fight', '{leech,leech}', 2, 5, 107),
  ('marsh:b3', 'marsh', 'fight', '{drowned,swarm}', 2, 5, 108),
  ('marsh:b4', 'marsh', 'fight', '{snake,lizard}', 3, 6, 109),
  ('marsh:b5', 'marsh', 'fight', '{leech,toad}', 3, 6, 110),
  ('marsh:b6', 'marsh', 'fight', '{snake,leech}', 3, 7, 111),
  ('marsh:b7', 'marsh', 'fight', '{drowned,hag}', 3, 7, 112),
  ('marsh:c1', 'marsh', 'fight', '{snake,mossman}', 5, 7, 113),
  ('marsh:c2', 'marsh', 'fight', '{drowned,lizard}', 5, 7, 114),
  ('marsh:c3', 'marsh', 'fight', '{drowned,snake}', 5, 7, 115),
  ('marsh:c4', 'marsh', 'fight', '{leech,hag,swarm}', 5, 7, 116),
  ('marsh:c5', 'marsh', 'fight', '{snake,fungus,swarm}', 5, 7, 117),
  ('marsh:e1', 'marsh', 'elite', '{troll}', 4, 7, 118),
  ('marsh:e2', 'marsh', 'elite', '{banshee,drowned}', 4, 7, 119),
  ('marsh:l1', 'marsh', 'boss', '{hydra}', 8, 8, 120),
  ('forest:a1', 'forest', 'fight', '{spider}', 1, 2, 201),
  ('forest:a2', 'forest', 'fight', '{wolf}', 1, 2, 202),
  ('forest:a3', 'forest', 'fight', '{owl}', 1, 2, 203),
  ('forest:a4', 'forest', 'fight', '{moth}', 1, 2, 204),
  ('forest:a5', 'forest', 'fight', '{spider,sprout}', 1, 3, 205),
  ('forest:b1', 'forest', 'fight', '{moth,spider}', 2, 5, 206),
  ('forest:b2', 'forest', 'fight', '{wolf,sprout}', 2, 5, 207),
  ('forest:b3', 'forest', 'fight', '{spider,snapper}', 3, 6, 208),
  ('forest:b4', 'forest', 'fight', '{owl,puppet}', 3, 6, 209),
  ('forest:b5', 'forest', 'fight', '{bear,sprout}', 3, 6, 210),
  ('forest:b6', 'forest', 'fight', '{spider,shaman}', 3, 7, 211),
  ('forest:b7', 'forest', 'fight', '{stag,moth}', 3, 7, 212),
  ('forest:c1', 'forest', 'fight', '{bear,snapper}', 5, 7, 213),
  ('forest:c2', 'forest', 'fight', '{wolf,owl}', 5, 7, 214),
  ('forest:c3', 'forest', 'fight', '{stag,shaman}', 5, 7, 215),
  ('forest:c4', 'forest', 'fight', '{wolf,puppet}', 5, 7, 216),
  ('forest:c5', 'forest', 'fight', '{spider,spider,sprout}', 5, 7, 217),
  ('forest:e1', 'forest', 'elite', '{broodmother,spider}', 4, 7, 218),
  ('forest:e2', 'forest', 'elite', '{warden}', 4, 7, 219),
  ('forest:l1', 'forest', 'boss', '{treant,sprout,sprout}', 8, 8, 220),
  ('cliff:a1', 'cliff', 'fight', '{vulture}', 1, 2, 301),
  ('cliff:a2', 'cliff', 'fight', '{harpy}', 1, 2, 302),
  ('cliff:a3', 'cliff', 'fight', '{gargoyle}', 1, 2, 303),
  ('cliff:a4', 'cliff', 'fight', '{bats,bats}', 1, 3, 304),
  ('cliff:a5', 'cliff', 'fight', '{vulture,bats}', 1, 3, 305),
  ('cliff:b1', 'cliff', 'fight', '{bats,centipede}', 2, 5, 306),
  ('cliff:b2', 'cliff', 'fight', '{harpy,gunner}', 2, 5, 307),
  ('cliff:b3', 'cliff', 'fight', '{harpy,ram}', 3, 6, 308),
  ('cliff:b4', 'cliff', 'fight', '{gargoyle,raider}', 3, 6, 309),
  ('cliff:b5', 'cliff', 'fight', '{vulture,golem}', 3, 6, 310),
  ('cliff:b6', 'cliff', 'fight', '{harpy,windcaller}', 3, 7, 311),
  ('cliff:b7', 'cliff', 'fight', '{bats,golem}', 3, 7, 312),
  ('cliff:c1', 'cliff', 'fight', '{gargoyle,windcaller}', 5, 7, 313),
  ('cliff:c2', 'cliff', 'fight', '{vulture,gunner}', 5, 7, 314),
  ('cliff:c3', 'cliff', 'fight', '{gargoyle,centipede}', 5, 7, 315),
  ('cliff:c4', 'cliff', 'fight', '{harpy,bats,bats}', 5, 7, 316),
  ('cliff:c5', 'cliff', 'fight', '{bats,raider,windcaller}', 5, 7, 317),
  ('cliff:e1', 'cliff', 'elite', '{sentinel}', 4, 7, 318),
  ('cliff:e2', 'cliff', 'elite', '{harpyqueen,harpy}', 4, 7, 319),
  ('cliff:l1', 'cliff', 'boss', '{griffin}', 8, 8, 320)
on conflict (id) do nothing;

-- 혼자 선 강적은 더 세게, 셋이 선 무리는 덜 세게(재 보고 맞춤). 관리 화면에서 고친 줄은 그대로 둔다
update public.content_run_packs p set power = v.n from (values ('marsh:c4', 86), ('marsh:c5', 88), ('marsh:e1', 130), ('marsh:e2', 92), ('forest:c4', 94), ('forest:c5', 94), ('forest:e1', 92), ('forest:e2', 122), ('cliff:b4', 96), ('cliff:c3', 90), ('cliff:c4', 92), ('cliff:c5', 82), ('cliff:e1', 112), ('cliff:e2', 90)) as v (id, n) where p.id = v.id and p.power = 100;

insert into public.content_run_maps (id, region, kind, trick, chests, events, sort) values
  ('marshrun_lane', 'marsh', 'fight', 'ripple', '{}', '{}', 101),
  ('marshrun_isle', 'marsh', 'fight', 'ripple', '{}', '{}', 102),
  ('marshrun_tomb', 'marsh', 'fight', 'ripple', '{}', '{}', 103),
  ('marshrun_sluice', 'marsh', 'elite', 'sluice', '{}', '{}', 104),
  ('marshrun_camp', 'marsh', 'rest', null, '{}', '{}', 105),
  ('marshrun_stones', 'marsh', 'chest', null, '{plain,lucky}', '{}', 106),
  ('marshrun_wisp', 'marsh', 'chest', null, '{plain,lucky}', '{}', 107),
  ('marshrun_boat', 'marsh', 'odd', null, '{}', '{sunkboat}', 108),
  ('marshrun_statue', 'marsh', 'odd', null, '{}', '{lampstone}', 109),
  ('marshrun_bell', 'marsh', 'odd', null, '{}', '{sunkbell}', 110),
  ('marshrun_court', 'marsh', 'boss', null, '{}', '{}', 111),
  ('forestrun_root', 'forest', 'fight', 'dazzle', '{}', '{}', 201),
  ('forestrun_glade', 'forest', 'fight', 'dazzle', '{}', '{}', 202),
  ('forestrun_thorn', 'forest', 'fight', 'dazzle', '{}', '{}', 203),
  ('forestrun_swing', 'forest', 'elite', 'log', '{}', '{}', 204),
  ('forestrun_camp', 'forest', 'rest', null, '{}', '{}', 205),
  ('forestrun_caps', 'forest', 'chest', null, '{plain,lucky}', '{}', 206),
  ('forestrun_moon', 'forest', 'chest', null, '{plain,lucky}', '{}', 207),
  ('forestrun_web', 'forest', 'odd', null, '{}', '{webpack}', 208),
  ('forestrun_spring', 'forest', 'odd', null, '{}', '{rootspring}', 209),
  ('forestrun_shrine', 'forest', 'odd', null, '{}', '{vineshrine}', 210),
  ('forestrun_court', 'forest', 'boss', null, '{}', '{}', 211),
  ('cliffrun_foot', 'cliff', 'fight', 'dive', '{}', '{}', 301),
  ('cliffrun_ledge', 'cliff', 'fight', 'dive', '{}', '{}', 302),
  ('cliffrun_gap', 'cliff', 'fight', 'dive', '{}', '{}', 303),
  ('cliffrun_knell', 'cliff', 'elite', 'knell', '{}', '{}', 304),
  ('cliffrun_camp', 'cliff', 'rest', null, '{}', '{}', 305),
  ('cliffrun_gusts', 'cliff', 'chest', null, '{plain,lucky}', '{}', 306),
  ('cliffrun_hoist', 'cliff', 'chest', null, '{wood,iron,stone}', '{}', 307),
  ('cliffrun_winch', 'cliff', 'odd', null, '{}', '{winch}', 308),
  ('cliffrun_nest', 'cliff', 'odd', null, '{}', '{oldnest}', 309),
  ('cliffrun_cairn', 'cliff', 'odd', null, '{}', '{bellcairn}', 310),
  ('cliffrun_court', 'cliff', 'boss', null, '{}', '{}', 311)
on conflict (id) do nothing;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
with w as (select jsonb_build_object('might', 200) || (select jsonb_object_agg(h.id, '{"atk":200,"hp":200}'::jsonb) from public.content_trip_heroes h) as pow)
select
  (select count(*) = 24 and bool_and(r.floor = 8 or r.fight > 0) from public.content_run_floors r where r.region in ('marsh', 'forest', 'cliff')) as "층_여덟씩",
  (select bool_and(z.maps = 11 and z.kinds = 6 and z.fights = 3 and z.named) and count(*) = 3 from (select m.region, count(*) maps, count(distinct m.kind) kinds, count(*) filter (where m.kind = 'fight') fights, bool_and(m.id like m.region || 'run\_%') named from public.content_run_maps m where m.region in ('marsh', 'forest', 'cliff') group by m.region) z) as "맵_열하나씩",
  (select bool_and(e.id is not null and e.region = m.region and e.enabled) and count(*) = 9 and count(distinct e.id) = 9 from public.content_run_maps m cross join lateral unnest(m.events) as x (id) left join public.content_trip_events e on e.id = x.id where m.region in ('marsh', 'forest', 'cliff')) as "이야기_셋씩",
  (select bool_and(c.id is not null) and count(*) = 13 from public.content_run_maps m cross join lateral unnest(m.chests) as x (id) left join public.content_run_chests c on c.id = x.id where m.region in ('marsh', 'forest', 'cliff')) as "상자가_모두_있음",
  (select bool_and(t.id is not null and (m.kind = 'fight') = (t.energy = 1 and t.foe_hp = 100) and (m.kind = 'elite') = (t.energy = 0 and t.foe_hp = 90)) and count(*) = 12 from public.content_run_maps m left join public.content_run_tricks t on t.id = m.trick where m.region in ('marsh', 'forest', 'cliff') and m.kind in ('fight', 'elite')) as "장치가_모두_있음",
  (select bool_and(f.id is not null and f.region = p.region) from public.content_run_packs p cross join lateral unnest(p.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select bool_and(z.f and z.e = 2 and z.b = 1) and count(*) = 3 from (select p.region, count(*) filter (where p.kind = 'elite') e, count(*) filter (where p.kind = 'boss') b, (select bool_and((select count(*) from public.content_run_packs y where y.region = p.region and y.kind = 'fight' and y.enabled and n between y.low and y.high) >= 3) from generate_series(1, 7) n) f from public.content_run_packs p where p.region in ('marsh', 'forest', 'cliff') group by p.region) z) as "층마다_무리_셋_이상",
  (select bool_and(jsonb_array_length(public.run_road(l, g)) between 15 and 22) from unnest(array['marsh', 'forest', 'cliff']) l, generate_series(1, 20) g) as "지도가_만들어짐",
  (select bool_and((select count(*) from public.content_trip_tales t where t.region = g.id) >= 12) from public.content_plain_regions g where g.id in ('marsh', 'forest', 'cliff')) as "쉼터의_이야기_있음",
  (select bool_and(g.run_might = v.n) and count(*) = 3 from public.content_plain_regions g join (values ('marsh', 115), ('forest', 140), ('cliff', 180)) as v (id, n) on v.id = g.id) as "기준_힘",
  (select g.run_might = 100 and not exists (select 1 from public.content_run_packs p where p.region = 'plain' and p.power <> 100) from public.content_plain_regions g where g.id = 'plain') as "첫_지역의_기준은_그대로",
  (select (public.run_rules(w.pow, 'cliff', '{"kind":"boss","floor":8,"foes":["griffin"]}') #>> '{steps,0,wind}')::integer > 0 from w) as "바람이_붊",
  (select not bool_or(has_function_privilege(r, 'public.run_rules(jsonb, text, jsonb)', 'execute')) from unnest(array['anon', 'authenticated']) r) as "속_함수_닫힘",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) from pg_class c where c.relnamespace = 'public'::regnamespace and (c.relname like 'content\_run\_%' or c.relname in ('content_plain_regions', 'player_runs')) and c.relkind = 'r') as "표_닫힘"
  ) a, jsonb_each(to_jsonb(a)) e) v;
