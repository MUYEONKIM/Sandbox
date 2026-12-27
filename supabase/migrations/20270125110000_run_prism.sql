-- 갈림길 한 판을 다섯째 지역으로 넓힌다(2026-12-27). 꺼진 채 들어간다.
-- 하는 일: 층 여덟, 무리 스물, 맵 열하나, 장치 둘, 기준 힘. 함수와 표의 모양은 바꾸지 않는다
--
-- ⚠ 배포 순서: 20270122100000_prism_trip.sql과 20270125100000_run_lands.sql → 이 파일.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이고 플레이어의 기록은 건드리지 않는다.
-- ⚠ 켜기: update public.content_plain_regions set run = true where id = 'prism';   끄기는 false
-- ⚠ 되돌리기: open-sql/rollback/20270125110000_run_prism_rollback.sql. 확인만: 20270125110000_run_prism_check.sql.txt

begin;
set local lock_timeout = '5s';

update public.content_plain_regions set run_might = 250 where id = 'prism' and run_might = 100;

insert into public.content_run_tricks (id, energy, foe_hp) values ('mirror', 1, 100), ('lamp', 0, 90) on conflict (id) do nothing;

insert into public.content_run_floors (id, region, floor, fight, elite, rest, odd, power, elite_power) values
  ('prism:1', 'prism', 1, 1, 0, 0, 0, 160, 190),
  ('prism:2', 'prism', 2, 5, 0, 0, 4, 174, 190),
  ('prism:3', 'prism', 3, 5, 0, 2, 3, 190, 190),
  ('prism:4', 'prism', 4, 4, 3, 0, 2, 201, 190),
  ('prism:5', 'prism', 5, 4, 2, 3, 1, 214, 201),
  ('prism:6', 'prism', 6, 4, 3, 0, 2, 226, 213),
  ('prism:7', 'prism', 7, 4, 3, 0, 1, 235, 221),
  ('prism:8', 'prism', 8, 0, 0, 0, 0, 212, 221)
on conflict (id) do nothing;

insert into public.content_run_packs (id, region, kind, foes, low, high, sort) values
  ('prism:a1', 'prism', 'fight', '{prismslime}', 1, 2, 401),
  ('prism:a2', 'prism', 'fight', '{scorpion}', 1, 2, 402),
  ('prism:a3', 'prism', 'fight', '{mirrorwraith}', 1, 2, 403),
  ('prism:a4', 'prism', 'fight', '{porcupine}', 1, 2, 404),
  ('prism:a5', 'prism', 'fight', '{mantis}', 1, 2, 405),
  ('prism:b1', 'prism', 'fight', '{scorpion,mantis}', 2, 5, 406),
  ('prism:b2', 'prism', 'fight', '{mirrorwraith,gazer}', 2, 5, 407),
  ('prism:b3', 'prism', 'fight', '{prismslime,mantis}', 2, 5, 408),
  ('prism:b4', 'prism', 'fight', '{prismslime,lampbearer}', 3, 6, 409),
  ('prism:b5', 'prism', 'fight', '{duelist,prismist}', 3, 6, 410),
  ('prism:b6', 'prism', 'fight', '{porcupine,prismist}', 3, 7, 411),
  ('prism:b7', 'prism', 'fight', '{lightserpent,mirrorwraith}', 3, 7, 412),
  ('prism:c1', 'prism', 'fight', '{scorpion,duelist}', 5, 7, 413),
  ('prism:c2', 'prism', 'fight', '{prismslime,mirrorwraith}', 5, 7, 414),
  ('prism:c3', 'prism', 'fight', '{porcupine,gazer}', 5, 7, 415),
  ('prism:c4', 'prism', 'fight', '{lightserpent,prismist}', 5, 7, 416),
  ('prism:c5', 'prism', 'fight', '{mantis,lampbearer,scorpion}', 5, 7, 417),
  ('prism:e1', 'prism', 'elite', '{colossus}', 4, 7, 418),
  ('prism:e2', 'prism', 'elite', '{mirrorwitch}', 4, 7, 419),
  ('prism:l1', 'prism', 'boss', '{qilin}', 8, 8, 420)
on conflict (id) do nothing;

-- 혼자 선 강적은 더 세게, 셋이 선 무리는 덜 세게(재 보고 맞춤). 관리 화면에서 고친 줄은 그대로 둔다
update public.content_run_packs p set power = v.n from (values ('prism:c2', 95), ('prism:c5', 84), ('prism:e1', 118)) as v (id, n) where p.id = v.id and p.power = 100;

insert into public.content_run_maps (id, region, kind, trick, chests, events, sort) values
  ('prismrun_violet', 'prism', 'fight', 'mirror', '{}', '{}', 401),
  ('prismrun_azure', 'prism', 'fight', 'mirror', '{}', '{}', 402),
  ('prismrun_rose', 'prism', 'fight', 'mirror', '{}', '{}', 403),
  ('prismrun_pass', 'prism', 'elite', 'lamp', '{}', '{}', 404),
  ('prismrun_camp', 'prism', 'rest', null, '{}', '{}', 405),
  ('prismrun_rift', 'prism', 'chest', null, '{plain,lucky}', '{}', 406),
  ('prismrun_glass', 'prism', 'chest', null, '{plain,lucky}', '{}', 407),
  ('prismrun_dial', 'prism', 'odd', null, '{}', '{sundial}', 408),
  ('prismrun_orchard', 'prism', 'odd', null, '{}', '{glasstree}', 409),
  ('prismrun_mirror', 'prism', 'odd', null, '{}', '{lostmirror}', 410),
  ('prismrun_altar', 'prism', 'boss', null, '{}', '{}', 411)
on conflict (id) do nothing;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
with w as (select jsonb_build_object('might', 200) || (select jsonb_object_agg(h.id, '{"atk":200,"hp":200}'::jsonb) from public.content_trip_heroes h) as pow)
select
  (select count(*) = 8 and bool_and(r.floor = 8 or r.fight > 0) from public.content_run_floors r where r.region in ('prism')) as "층_여덟씩",
  (select bool_and(z.maps = 11 and z.kinds = 6 and z.fights = 3 and z.named) and count(*) = 1 from (select m.region, count(*) maps, count(distinct m.kind) kinds, count(*) filter (where m.kind = 'fight') fights, bool_and(m.id like m.region || 'run\_%') named from public.content_run_maps m where m.region in ('prism') group by m.region) z) as "맵_열하나씩",
  (select bool_and(e.id is not null and e.region = m.region and e.enabled) and count(*) = 3 and count(distinct e.id) = 3 from public.content_run_maps m cross join lateral unnest(m.events) as x (id) left join public.content_trip_events e on e.id = x.id where m.region in ('prism')) as "이야기_셋씩",
  (select bool_and(c.id is not null) and count(*) = 4 from public.content_run_maps m cross join lateral unnest(m.chests) as x (id) left join public.content_run_chests c on c.id = x.id where m.region in ('prism')) as "상자가_모두_있음",
  (select bool_and(t.id is not null and (m.kind = 'fight') = (t.energy = 1 and t.foe_hp = 100) and (m.kind = 'elite') = (t.energy = 0 and t.foe_hp = 90)) and count(*) = 4 from public.content_run_maps m left join public.content_run_tricks t on t.id = m.trick where m.region in ('prism') and m.kind in ('fight', 'elite')) as "장치가_모두_있음",
  (select bool_and(f.id is not null and f.region = p.region) from public.content_run_packs p cross join lateral unnest(p.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select bool_and(z.f and z.e = 2 and z.b = 1) and count(*) = 1 from (select p.region, count(*) filter (where p.kind = 'elite') e, count(*) filter (where p.kind = 'boss') b, (select bool_and((select count(*) from public.content_run_packs y where y.region = p.region and y.kind = 'fight' and y.enabled and n between y.low and y.high) >= 3) from generate_series(1, 7) n) f from public.content_run_packs p where p.region in ('prism') group by p.region) z) as "층마다_무리_셋_이상",
  (select bool_and(jsonb_array_length(public.run_road(l, g)) between 15 and 22) from unnest(array['prism']) l, generate_series(1, 20) g) as "지도가_만들어짐",
  (select bool_and((select count(*) from public.content_trip_tales t where t.region = g.id) >= 12) from public.content_plain_regions g where g.id in ('prism')) as "쉼터의_이야기_있음",
  (select bool_and(g.run_might = v.n) and count(*) = 1 from public.content_plain_regions g join (values ('prism', 250)) as v (id, n) on v.id = g.id) as "기준_힘",
  (select g.run_might = 100 and not exists (select 1 from public.content_run_packs p where p.region = 'plain' and p.power <> 100) from public.content_plain_regions g where g.id = 'plain') as "첫_지역의_기준은_그대로",
  (select (public.run_rules(w.pow, 'prism', '{"kind":"boss","floor":8,"foes":["qilin"]}') #>> '{steps,0,glow}')::integer > 0 and public.run_rules(w.pow, 'prism', null) #> '{cfg,veil}' is not null from w) as "겹빛과_장막",
  (select not bool_or(has_function_privilege(r, 'public.run_rules(jsonb, text, jsonb)', 'execute')) from unnest(array['anon', 'authenticated']) r) as "속_함수_닫힘",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) from pg_class c where c.relnamespace = 'public'::regnamespace and (c.relname like 'content\_run\_%' or c.relname in ('content_plain_regions', 'player_runs')) and c.relkind = 'r') as "표_닫힘"
  ) a, jsonb_each(to_jsonb(a)) e) v;
