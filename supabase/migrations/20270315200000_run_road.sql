-- 원정의 갈림길은 이어진 칸으로만 간다(2026-12-30).
-- run_next: 줄이 그어진 칸(to)만 준다. 탐험가의 길눈과 장비가 다음 층의 칸을 하나 더 열어 주던 갈래를 없앤다. 하고 있는 판에도 바로 듣고, 이미 줄 없는 칸에 들어간 판은 그 칸의 to로 이어서 간다.
-- 길눈(explorer_9)은 이름을 그대로 두고 첫 차례의 공격 보정을 준다. 특성의 효과는 판을 셀 때마다 표에서 읽으므로 하고 있는 판에도 든다.
-- run_view: 두 칸을 더한다. 셈은 바꾸지 않고 읽어 주기만 한다.
--   pow: 사람마다 공격과 체력의 비율 [장비를 넣기 전, 넣은 뒤](백분율). 체력의 셋째는 비율을 곱하기 전의 표의 값이다. 전투 중에는 싣지 않는다.
--   end.gear: 끝난 판에서 얻은 장비의 목록.
create or replace function public.run_next(p public.player_runs)
 returns integer[]
 language sql
 immutable
 set search_path to ''
as $function$
  select case
    when p.status <> 'on' or not (p.stage = 'road' or p.stage = 'in' and public.run_node(p) ->> 'kind' in ('rest', 'chest', 'odd')) then '{}'::integer[]
    when p.at is null then array(select (n.v ->> 'id')::integer from jsonb_array_elements(p.road) as n (v) where n.v ->> 'floor' = '1' order by 1)
    else array(select t.v::integer from jsonb_array_elements_text(public.run_node(p) -> 'to') as t (v) order by 1) end;
$function$;

update public.content_hero_moves set effect = '{"firstBoost": 4}' where id = 'explorer_9' and effect is distinct from '{"firstBoost": 4}';

CREATE OR REPLACE FUNCTION public.run_view(p player_runs)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object('id', p.id, 'step', p.step, 'land', p.land, 'status', p.status, 'stage', p.stage,
    'road', (select jsonb_agg(n.v - 'event' order by n.i) from jsonb_array_elements(p.road) with ordinality as n (v, i)),
    'at', p.at, 'path', to_jsonb(p.path), 'next', to_jsonb(public.run_next(p)), 'party', to_jsonb(p.party), 'hp', p.hp, 'bag', to_jsonb(p.bag), 'items', p.items, 'offer', to_jsonb(p.offer),
    'talked', to_jsonb(array(select distinct t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day() order by 1)),
    'here', public.run_here(p),
    'fight', case when p.status = 'on' and p.stage = 'fight' then jsonb_build_object('run', public.run_row(p)) end,
    'end', case when p.status <> 'on' then jsonb_build_object('ms', p.ms, 'turns', p.turns, 'wins', p.wins, 'gains', p.gains,
      'opened', (select jsonb_build_object('id', g.id, 'name', g.name) from public.content_plain_regions g where g.id = p.opened)) || case when p.pow ? 'loadout' then jsonb_build_object('gear',
        coalesce((select jsonb_agg(public.gear_piece(g) order by g.serial) from public.player_run_gear g where g.source_run = p.id), '[]')) else '{}' end end)
    || case when p.pow ? 'lunch' then jsonb_build_object('lunch',p.pow->'lunch') else '{}' end
    || case when p.last#>'{more,people}' is not null then jsonb_build_object('people',p.last#>'{more,people}') else '{}' end
    || case when p.last#>'{more,gear}' is not null then jsonb_build_object('gear',p.last#>'{more,gear}') else '{}' end
    || case when p.status <> 'on' or p.stage <> 'fight' then jsonb_build_object('pow',
        (select jsonb_object_agg(h.id, jsonb_build_object('atk', jsonb_build_array(least((b.v #>> array[h.id, 'atk'])::integer, (p.pow #>> array[h.id, 'atk'])::integer), (p.pow #>> array[h.id, 'atk'])::integer),
          'hp', jsonb_build_array(least((b.v #>> array[h.id, 'hp'])::integer, (p.pow #>> array[h.id, 'hp'])::integer), (p.pow #>> array[h.id, 'hp'])::integer, (select t.hp from public.content_trip_heroes t where t.id = h.id))))
          from (select case when p.pow ? 'loadout' then public.hero_pow(p.player, (select jsonb_object_agg(l.key, l.value) from jsonb_each(p.pow -> 'loadout') l where l.key = any (p.party))) else p.pow end as v offset 0) b, unnest(array['me'] || p.party) as h (id) where p.pow ? h.id)) else '{}' end;
$function$;
