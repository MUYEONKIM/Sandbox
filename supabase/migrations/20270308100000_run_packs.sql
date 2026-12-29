-- 동료 원정. 출발할 때만 무리 구성과 힘을 정해 길에 남긴다.
begin;
set local lock_timeout = '5s';

alter table public.content_run_floors
  add column if not exists third_pct integer not null default 30 check (third_pct between 0 and 100),
  add column if not exists small_part integer not null default 50 check (small_part between 1 and 100),
  add column if not exists main_part integer not null default 100 check (main_part between 1 and 100);

-- 지역 순서별 본 무리의 몫과 1~7층 작은 무리의 몫. 군주와 기존 한 무리 판에는 쓰이지 않는다.
update public.content_run_floors f
set main_part=v.main_part, small_part=v.small_parts[f.floor]
from public.content_plain_regions g join (values
  ( 1,  91, array[90, 85, 78, 75, 73, 72, 72]),
  ( 2,  92, array[90, 88, 83, 82, 80, 79, 79]),
  ( 3,  97, array[90, 85, 77, 75, 73, 72, 72]),
  ( 4,  97, array[90, 87, 82, 80, 80, 80, 80]),
  ( 5,  96, array[86, 80, 68, 66, 65, 64, 64]),
  ( 6, 100, array[90, 85, 78, 76, 74, 74, 74]),
  ( 7, 100, array[90, 85, 76, 75, 74, 73, 72]),
  ( 8,  98, array[82, 74, 59, 58, 56, 55, 54]),
  ( 9,  92, array[87, 80, 65, 64, 64, 64, 64]),
  (10, 100, array[85, 78, 65, 65, 64, 63, 63]),
  (11,  91, array[90, 88, 82, 80, 79, 78, 77]),
  (12,  97, array[86, 81, 72, 72, 71, 70, 70]),
  (13,  95, array[90, 85, 73, 72, 71, 70, 69]),
  (14,  98, array[90, 87, 82, 80, 79, 78, 78])
) v(position,main_part,small_parts) on g.sort=v.position
where f.region=g.id and f.floor between 1 and 7
  and (f.main_part,f.small_part) is distinct from (v.main_part,v.small_parts[f.floor]);

-- 1~2층과 강적은 늘 둘. 나머지 전투는 third_pct에 따라 셋째가 붙는다.
create or replace function public.run_packs(road jsonb, land text, seed bigint)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  node jsonb;
  f public.content_run_floors;
  groups jsonb;
  pool jsonb[];
  pick integer;
  total integer;
  result jsonb := '[]';
begin
  for node in select value from jsonb_array_elements(road) loop
    if node->>'kind' in ('fight','elite') then
      select * into strict f from public.content_run_floors x
        where x.region=land and x.floor=(node->>'floor')::int;
      seed := seed * 48271 % 2147483647;
      total := case when f.floor >= 3 and node->>'kind'='fight' and seed % 100 < f.third_pct then 3 else 2 end;
      groups := jsonb_build_array(jsonb_build_object('foes',node->'foes','part',f.main_part));
      pool := array(select distinct to_jsonb(x.foes) from public.content_run_packs x
        where x.region=land and x.enabled and x.kind='fight' and f.floor between x.low and x.high
          and cardinality(x.foes) between 1 and 2 and to_jsonb(x.foes) <> node->'foes' order by 1);
      for i in 2..total loop
        if cardinality(pool)=0 then raise exception 'no pack'; end if;
        seed := seed * 48271 % 2147483647;
        pick := 1 + seed % cardinality(pool);
        groups := groups || jsonb_build_object('foes',pool[pick],'part',f.small_part);
        pool := array_remove(pool,pool[pick]);
      end loop;
      node := node || jsonb_build_object('packs',groups);
    end if;
    result := result || node;
  end loop;
  return result;
end;
$$;

-- 전투 칸의 used에는 만난 순서로 번호를 쌓는다. 싸우는 중인 마지막 번호는 아직 이기지 않았다.
create or replace function public.run_left(p public.player_runs)
returns integer[] language sql immutable set search_path = '' as $$
  select array(select i from generate_series(0,coalesce(jsonb_array_length(public.run_node(p)->'packs'),1)-1) i
    where i::text <> all(p.used[1:cardinality(p.used) - case when p.stage='fight' then 1 else 0 end])
    order by i);
$$;

-- 강적 칸에 붙은 작은 무리도 일반 전투의 층별 힘과 무리별 힘을 쓴다.
create or replace function public.run_pack_node(p public.player_runs)
returns jsonb language sql immutable set search_path = '' as $$
  select case when n ? 'packs' then n || (n->'packs'->i)
    || case when i>0 then '{"kind":"fight"}'::jsonb else '{}'::jsonb end
    else n end
  from (select public.run_node(p) as n, coalesce(p.used[cardinality(p.used)],'0') as last_used) x
  cross join lateral (select case when n ? 'packs' then last_used::int else 0 end as i) y;
$$;

CREATE OR REPLACE FUNCTION public.run_rules(pow jsonb, land text, node jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare
  r jsonb := public.plain_rules(pow, land);
  gifts jsonb := '[]';
  e public.content_run_gifts%rowtype;
  f record;
  was jsonb; one jsonb; said text;
  a integer; h integer; b integer;
  power integer; base integer;
  -- 별자리가 뜨는 지역(설정 plain.star_<지역>)인지: 별 둘을 이은 별빛의 피해(내 힘을 곱하기 전)
  star integer := public.plain_setting('star_' || land, 0);
  -- 메아리가 울리는 지역(설정 plain.echo_<지역>)인지: 마지막 명령이 울리는 백분율
  echo integer := public.plain_setting('echo_' || land, 0);
  -- 수압이 있는 지역(설정 plain.press_<지역>)인지: 차례마다 오르는 백분율
  press integer := public.plain_setting('press_' || land, 0);
  -- 낙인이 찍히는 지역(설정 plain.brand_<지역>)인지
  brand integer := public.plain_setting('brand_' || land, 0);
  -- 모래늪이 있는 지역(설정 plain.sand_<지역>)의 더 드는 기력
  sand integer := public.plain_setting('sand_' || land, 0);
  -- 흡혈이 있는 지역(설정 plain.sip_<지역>)의 되찾는 백분율
  sip integer := public.plain_setting('sip_' || land, 0);
  -- 역린이 있는 지역(설정 plain.scale_<지역>)의 더 드는 백분율
  scale integer := public.plain_setting('scale_' || land, 0);
  -- 열기가 있는 지역(설정 plain.heat_<지역>)의 한 칸마다 커지는 백분율
  heat integer := public.plain_setting('heat_' || land, 0);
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
    if pow ? 'loadout' then
      select case when node ->> 'kind' = 'elite' then x.elite_power else x.power end, x.might
        into strict power,base from public.content_hero_floors x where x.region=land and x.floor=(node->>'floor')::int;
    else
      select case when node ->> 'kind' = 'elite' then x.elite_power else x.power end into strict power from public.content_run_floors x where x.region = land and x.floor = (node ->> 'floor')::integer;
      select g.run_might into strict base from public.content_plain_regions g where g.id = land;
    end if;
    -- 무리마다의 힘(content_run_packs의 power, 백분율)
    power := (power * coalesce((select p.power from public.content_run_packs p where p.region = land and p.kind = node ->> 'kind' and to_jsonb(p.foes) = node -> 'foes' order by p.sort limit 1), 100) + 50) / 100;
    -- 지역의 기준 힘(run_might)보다 는 비율만큼 따라 오른다. 기준이 100인 첫 지역은 전과 같은 셈이다

    power := (power * (100 + greatest(0, coalesce((pow ->> 'might')::integer, 100) - base) * public.run_setting('follow', 0) / base) + 50) / 100;
    if node ? 'part' then
      power := greatest(1, (power * (node->>'part')::integer + 50) / 100);
    end if;
  end if;
  r := r || jsonb_build_object('gifts', (r -> 'gifts') || gifts, 'packs', '{}'::jsonb, 'events', '[]'::jsonb,
    'foes', (select jsonb_object_agg(x.key, x.value) from jsonb_each(r -> 'foes') x join public.content_trip_foes t on t.id = x.key where t.region = land),
    'steps', case when power is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('always', jsonb_build_array(node -> 'kind'), 'one_of', '[]'::jsonb, 'early', power)
      -- 그 지역의 자리에 붙는 값(바람 같은 것)
      || coalesce((select x.v - 'always' - 'one_of' - 'early' from (select r -> 'steps' -> (select count(*) from public.content_plain_spots s
        where s.sort < (select min(q.sort) from public.content_plain_spots q where public.plain_region(split_part(q.id, ':', 1)) = land))::integer as v) x), '{}')
      || case when star > 0 then jsonb_build_object('star', (star * (pow -> 'me' ->> 'atk')::integer + 50) / 100) else '{}'::jsonb end
      || case when echo > 0 then jsonb_build_object('echo', echo) else '{}'::jsonb end
      || case when press > 0 then jsonb_build_object('press', press) else '{}'::jsonb end
      || case when brand > 0 then jsonb_build_object('brand', brand) else '{}'::jsonb end
      || case when sand > 0 then jsonb_build_object('sand', sand) else '{}'::jsonb end
      || case when sip > 0 then jsonb_build_object('sip', sip) else '{}'::jsonb end
      || case when scale > 0 then jsonb_build_object('scale', scale) else '{}'::jsonb end
      || case when heat > 0 then jsonb_build_object('heat', heat) else '{}'::jsonb end) end)
    -- 별자리의 값과 기술마다의 명령은 그 지역의 판에만 보낸다
    || case when star > 0 then jsonb_build_object('acts', (select jsonb_object_agg(t.id, t.act) from public.content_trip_acts t),
      'cfg', (r -> 'cfg') || jsonb_build_object('one', public.plain_setting('star_one', 60), 'three', public.plain_setting('star_three', 170), 'often', public.plain_setting('star_often', 25),
        'far', public.plain_setting('star_far', 2), 'swerve', public.plain_setting('star_swerve', 100))) else '{}'::jsonb end
    || case when echo > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('again', public.plain_setting('echo_again', 50))) else '{}'::jsonb end
    || case when press > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('most', public.plain_setting('press_most', 100))) else '{}'::jsonb end
    || case when sip > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('drink', public.plain_setting('sip_drink', 200))) else '{}'::jsonb end
    || case when scale > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('rage', public.plain_setting('scale_rage', 150))) else '{}'::jsonb end
    || case when heat > 0 then jsonb_build_object('cfg', (r -> 'cfg') || jsonb_build_object('brim', public.plain_setting('heat_brim', 6), 'erupt', public.plain_setting('heat_erupt', 20), 'scorch', public.plain_setting('heat_scorch', 20))) else '{}'::jsonb end;
  if pow ? 'loadout' then return public.lunch_rules(public.gear_rules(public.hero_rules(r,pow->'loadout',pow),pow),pow); end if;
  return r;
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_start(companions text[], land text, heroes boolean, food text, packs boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  roster jsonb;
  two text[];
  selected jsonb;
  dice bigint := 1 + floor(random() * 2147483645)::bigint;
begin
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.profiles x where x.id = me and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if not exists (select 1 from public.content_plain_regions g where g.id = run_start.land and g.enabled and g.run) or not public.plain_is_open(public.run_book(me, run_start.land), run_start.land) then
    raise exception 'not open';
  end if;
  if run_start.food is not null and heroes is not true then raise exception 'bad food'; end if;
  if heroes then
    -- 출발 직후 응답을 놓친 사이 설정이 바뀌어도 그 판의 명단으로 확인한다.
    select x.pow->'loadout' into roster from public.player_runs x
      where x.player=me and x.status='on' and x.step=0 for update;
    roster:=coalesce(roster,public.hero_list(me));
    two:=public.people_two(companions,roster);
  else
    two:=public.plain_two(companions);
  end if;
  insert into public.player_runs (player, land, seed, road, party, items) values (me, run_start.land, dice, public.run_road(run_start.land, dice), two, public.plain_items())
    on conflict (player) where status = 'on' do nothing returning * into p;
  if not found then
    -- 답을 못 받아 다시 부른 것이면 방금 만든 판을 준다
    select * into p from public.player_runs x where x.player = me and x.status = 'on' for update;
    if p.step is distinct from 0 or p.land <> run_start.land or p.party <> two
      or p.pow#>>'{lunch,id}' is distinct from run_start.food
      or (p.road->0 ? 'packs') is distinct from coalesce(run_start.packs,false) then
      raise exception 'already on';
    end if;
  else
    -- 지난 판은 기록만 남긴다
    update public.player_runs x set road = null, seen = true, fight = null, fight_status = null, fight_state = null, fight_moves = '{}', last = null, offer = '{}' where x.player = me and x.id <> p.id and x.road is not null;
    if heroes then
      p.pow:=jsonb_build_object('loadout',public.gear_load(me,roster));
      p.road:=public.gear_road(p.road);
      if run_start.food is not null then
        select jsonb_build_object('id',f.id,'name',f.name,'stat',f.stat,'pct',f.pct,'eaten',false)
          into selected from public.food_stock s join public.foods f on f.id=s.food
          where s.player=me and s.food=run_start.food and s.count>0 and f.enabled;
        if not found then raise exception 'bad food'; end if;
        p.pow:=p.pow || jsonb_build_object('lunch',selected);
      end if;
    end if;
    if run_start.packs then
      p.road:=public.run_packs(p.road,p.land,dice);
    end if;
    p := public.run_fit(p, true);
    update public.player_runs x set hp = p.hp, pow = p.pow, road = p.road where x.id = p.id;
  end if;
  return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, null));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_here(p player_runs)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  node jsonb := public.run_node(p);
  w public.content_run_maps%rowtype;
  kind text := node ->> 'kind';
  who text;
  remaining integer[];
  book public.player_plains;
begin
  if node is null or p.status <> 'on' then
    return null;
  end if;
  select * into w from public.content_run_maps x where x.id = node ->> 'map';
  if kind = 'chest' then
    return jsonb_build_object('chests', to_jsonb(w.chests)) || case when cardinality(p.used) > 0 then jsonb_build_object('opened', p.used[1]) else '{}'::jsonb end;
  elsif kind in ('fight', 'elite', 'boss') and p.stage in ('in','fight') then
    remaining := public.run_left(p);
    return jsonb_strip_nulls(jsonb_build_object('left', remaining,
      'pack', case when p.stage='fight' then coalesce(p.used[cardinality(p.used)]::int,0) end,
      'trick', case when kind <> 'boss' and 0=any(remaining) then w.trick end));
  elsif p.stage <> 'in' then
    return '{}';
  elsif kind = 'odd' then
    who := p.party[1 + (p.seed + p.at) % 2];
    return (select jsonb_build_object('odd', jsonb_build_object('id', e.id, 'who', who, 'say', case when h.tone = 'sida' then e.say_sida else e.say_yo end, 'a', e.a, 'b', e.b))
      from public.content_trip_events e, public.content_trip_heroes h where e.id = node ->> 'event' and h.id = who);
  elsif kind = 'rest' then
    book := public.run_book(p.player, p.land);
    return jsonb_build_object('used', to_jsonb(p.used), 'tales', (select jsonb_object_agg(q.id, (select jsonb_build_object('say', t.say, 'replies', t.replies) from public.content_trip_tales t
        where t.id = public.plain_tale(book, q.id) and not exists (select 1 from public.player_plain_tales d where d.player = p.player and d.who = q.id and d.day = public.plain_day())))
      from unnest(p.party) as q (id)));
  end if;
  return '{}';
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_fight(p player_runs, r jsonb, seed bigint, trick text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare
  node jsonb := public.run_pack_node(p);
  one jsonb := r || jsonb_build_object('packs', jsonb_build_object(node ->> 'kind', jsonb_build_array(node -> 'foes')));
  talked text[] := array(select t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day());
  s jsonb := public.trip_new(one, p.party, seed, '{}'::jsonb);
  t public.content_run_tricks%rowtype;
begin
  -- 오늘 이야기한 사람은 방패를 얻고 시작한다(여정과 같다)
  s := s || jsonb_build_object('gifts', to_jsonb(p.bag), 'party', (select jsonb_agg(x.v || (p.hp -> (x.v ->> 'id')) || jsonb_build_object('bond', case when x.v ->> 'id' = any (talked) then 1 else 0 end) order by x.n)
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n)));
  s := public.trip_play(one, s, array['w:' || (node ->> 'kind')]) || jsonb_build_object('road', '[]'::jsonb, 'items', p.items);
  if trick is not null then
    select * into strict t from public.content_run_tricks x where x.id = trick;
    s := jsonb_set(jsonb_set(s, '{fight,energy}', to_jsonb((s #>> '{fight,energy}')::integer + t.energy + public.gear_bonus(p,'trick'))), '{fight,foes}',
      (select jsonb_agg(x.v || jsonb_build_object('hp', greatest(1, ((x.v ->> 'max')::integer * (t.foe_hp-public.gear_bonus(p,'trap')) + 50) / 100)) order by x.n) from jsonb_array_elements(s #> '{fight,foes}') with ordinality as x (v, n)));
  end if;
  return s;
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_open()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  p public.player_runs%rowtype;
  book public.player_plains;
  lands jsonb;
  land text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.run_setting('on', 0) < 1 then
    return null;
  end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  perform public.people_sync(me);
  -- 하던 판, 없으면 끝 화면을 아직 닫지 않은 마지막 판
  select * into p from public.player_runs x where x.player = me order by (x.status = 'on') desc, x.created_at desc limit 1;
  if p.status = 'quit' or p.seen or p.road is null then p := null; end if;
  book := public.run_book(me, coalesce(p.land, 'plain'));
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'open', public.plain_is_open(book, g.id), 'beaten', book.beaten ? g.id) order by g.sort), '[]'),
      coalesce(p.land, (array_agg(g.id order by g.sort))[1], 'plain')
    into lands, land from public.content_plain_regions g where g.enabled and g.run;
  return jsonb_build_object('run', case when p.id is not null then public.run_view(p) end, 'lands', lands,
    'rules', public.run_rules(coalesce(p.pow, public.plain_pow(me)), land, public.run_pack_node(p)),
    'words', jsonb_build_object('tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h where h.enabled or p.pow->'loadout' ? h.id
      or (public.run_setting('people',0)=1 and exists (select 1 from public.player_heroes b where b.player=me and b.hero=h.id))), 'events', '{}'::jsonb, 'tales', '{}'::jsonb,
      'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot || case when x.region = 'plain' then '' else '_' || x.region end as slot, jsonb_agg(x.text order by x.id) as list
          from public.content_trip_lines x join public.content_plain_regions g on g.id = x.region where x.enabled and (g.enabled or g.id = land) group by x.who, x.slot, x.region) y group by y.who) l)),
    'now', public.plain_ms());
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_go(run uuid, step integer, node integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  call text := 'go:' || coalesce(run_go.node, -1);
  p public.player_runs := public.run_enter(run_go.run, run_go.step, call);
  answer jsonb;
  meal jsonb;
begin
  if p.step <> run_go.step then
    return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, public.run_pack_node(p)));
  end if;
  if cardinality(public.run_next(p)) = 0 then
    raise exception 'not now';
  end if;
  if (run_go.node = any (public.run_next(p))) is not true then
    raise exception 'bad node';
  end if;
  p.at := run_go.node; p.path := p.path || run_go.node; p.stage := 'in'; p.used := '{}'; p.offer := '{}';
  if p.pow#>>'{lunch,eaten}'='false' and public.run_node(p)->>'kind'='rest' then
    meal:=public.lunch_eat(p);
    -- 이때 재고가 없으면 이번 판에서 더 시도하지 않는다.
    p.pow:=case when meal is null then p.pow-'lunch' else jsonb_set(p.pow,'{lunch}',meal) end;
  end if;
  p := public.run_fit(p, true);
  answer := public.run_save(p,call,case when meal is not null then jsonb_build_object('lunch',meal) end);
  return answer || jsonb_build_object('rules', public.run_rules(p.pow, p.land, public.run_pack_node(p)));
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_meet(run uuid, step integer, trick text, pack integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  rules jsonb; events jsonb;
  call text := 'meet:' || pack || ':' || coalesce(run_meet.trick, '');
  p public.player_runs := public.run_enter(run_meet.run, run_meet.step, call);
begin
  if p.step <> run_meet.step then
    return public.run_answer(p) || jsonb_build_object('rules',public.run_rules(p.pow,p.land,public.run_pack_node(p)));
  end if;
  perform public.run_at(p, array['fight', 'elite', 'boss']);
  if exists (select 1 from public.profiles x where x.id = p.player and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if (pack = any(public.run_left(p))) is not true then raise exception 'bad pack'; end if;
  if run_meet.trick is not null and (pack <> 0 or not exists (select 1 from public.content_run_maps w where w.id = public.run_node(p) ->> 'map' and w.trick = run_meet.trick)) then
    raise exception 'bad trick';
  end if;
  p.used := array_append(p.used,pack::text);
  p.fight := gen_random_uuid(); p.fight_status := 'on'; p.fight_moves := '{}'; p.stage := 'fight';
  rules:=public.run_rules(p.pow,p.land,public.run_pack_node(p));
  p.fight_state := public.run_fight(p, rules, 1 + floor(random() * 2147483645)::bigint, run_meet.trick);
  if rules ? 'gear' then
    select jsonb_agg(jsonb_build_object('e','gear','who',h.id,'id',k.v->'id','key',k.code,'n',k.v->'n')
      order by h.i,array_position(array['firstShield','firstBoost','charge'],k.code)) into events
    from unnest(array['me']||p.party) with ordinality h(id,i)
    cross join lateral jsonb_each(rules->'gear'->h.id) k(code,v)
    where k.code in ('firstShield','firstBoost') or k.code='charge' and (rules->'heroes'->h.id->>'gauge')::int>0;
  end if;
  return public.run_save(p,call,case when events is not null then jsonb_build_object('gearEvents',events) end)
    || jsonb_build_object('rules',rules);
end;
$function$;

-- 옛 화면은 남은 첫 무리를 만난다. 배포 직전에 보냈던 부름의 재시도도 받는다.
create or replace function public.run_meet(run uuid, step integer, trick text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p public.player_runs;
begin
  select * into p from public.player_runs x where x.player=public.run_me() and x.id=run_meet.run for update;
  if not found then raise exception 'no run'; end if;
  if p.step=run_meet.step+1 and p.last->>'call'='meet:' || coalesce(trick,'') then
    return public.run_answer(p);
  end if;
  return public.run_meet(run_meet.run,run_meet.step,trick,(public.run_left(p))[1]);
end;
$$;

CREATE OR REPLACE FUNCTION public.run_moves(fight uuid, after integer, picks text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  had integer;
  known text[];
  more text[];
  s jsonb;
  kind text;
  npc text;
  book public.player_plains;
begin
  select * into p from public.player_runs x where x.player = me and x.fight = run_moves.fight for update;
  if not found then
    raise exception 'no run';
  end if;
  if after is null or after < 0 or picks is null or array_ndims(picks) is distinct from 1 or cardinality(picks) > 80
    or exists (select 1 from unnest(picks) as q (v) where q.v is null or char_length(q.v) > 48) then
    raise exception 'bad move';
  end if;
  picks := array(select q.v from unnest(picks) with ordinality as q (v, n) order by q.n);
  had := cardinality(p.fight_moves);
  known := p.fight_moves[after + 1:after + cardinality(picks)];
  if after > had or picks[1:cardinality(known)] is distinct from known then
    raise exception 'out of step';
  end if;
  more := picks[cardinality(known) + 1:];
  if cardinality(more) = 0 then
    return jsonb_build_object('row', public.run_row(p), 'run', case when p.fight_status <> 'on' then public.run_view(p) end);
  end if;
  if p.fight_status <> 'on' or p.status <> 'on' then
    raise exception 'run over';
  end if;
  if had + cardinality(more) > 2000 then
    raise exception 'too long';
  end if;
  s := public.trip_play(public.run_rules(p.pow, p.land, public.run_pack_node(p)), p.fight_state, more);
  p.fight_moves := p.fight_moves || more;
  p.fight_state := s;
  if s ->> 'phase' <> 'end' then
    update public.player_runs x set fight_moves = p.fight_moves, fight_state = p.fight_state, updated_at = clock_timestamp(),
      ms = x.ms + least(120000, greatest(0, floor(extract(epoch from clock_timestamp() - x.updated_at) * 1000)))::bigint where x.id = p.id;
    return jsonb_build_object('row', public.run_row(p), 'run', null);
  end if;
  kind := public.run_node(p) ->> 'kind';
  p.turns := p.turns + (s ->> 'turns')::integer;
  p.items := coalesce(s -> 'items', p.items);
  p.hp := (select jsonb_object_agg(h ->> 'id', jsonb_build_object('hp', h -> 'hp', 'max', h -> 'max') || case when h ? 'poison' then jsonb_build_object('poison', h -> 'poison') else '{}'::jsonb end) from jsonb_array_elements(s -> 'party') h);
  if not (s ->> 'won')::boolean then
    p.fight_status := 'lost'; p.status := 'lost'; p.stage := 'road';
  else
    p.fight_status := 'won';
    p.wins := p.wins + 1;
    if kind = 'boss' then
      p.status := 'won'; p.stage := 'road';
      insert into public.player_plains (player) values (me) on conflict on constraint player_plains_pkey do nothing;
      select * into strict book from public.player_plains x where x.player = me for update;
      if not book.beaten ? p.land then
        p.opened := (select g.id from public.content_plain_regions g where g.needs = p.land and g.enabled order by g.sort limit 1);
      end if;
      update public.player_plains x set beaten = jsonb_build_object(p.land, now()) || x.beaten, cleared = jsonb_build_object(p.land, now()) || x.cleared, lords = x.lords + 1, updated_at = now() where x.player = me;
      foreach npc in array p.party loop
        p.gains := p.gains || jsonb_build_object(npc, public.plain_gain(me, npc));
      end loop;
    elsif cardinality(p.used) < jsonb_array_length(public.run_node(p)->'packs') then
      -- trip_play가 부활과 전투 뒤 회복을 마쳤다. 칸 사이와 같이 최대 체력과 최솟값만 맞춘다.
      p := public.run_fit(p, false);
      p.stage := 'in';
    else
      p.offer := public.run_offer(p, 3, case when kind = 'elite' then 3 else 0 end, 'any');
      p.stage := case when cardinality(p.offer) > 0 then 'gift' else 'road' end;
    end if;
  end if;
  s := public.run_save(p, 'moves', null);
  return jsonb_build_object('row', public.run_row(p), 'run', s -> 'run');
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_save(p player_runs, call text, more jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  reward jsonb;
  joined text[];
  earned int:=0;
  met int;
begin
  if p.status='won' and call='moves' and public.run_setting('people',0)=1 then
    -- 초대장 먼저, 조각은 그 다음에 잠근다. 뽑기도 같은 순서다.
    insert into public.player_hero_draws(player,pool) values(p.player,'land') on conflict(player,pool) do nothing;
    perform 1 from public.player_hero_draws d where d.player=p.player and d.pool='land' for update;
    joined:=public.people_sync(p.player);
    select count(*) into met from public.player_heroes b join public.content_hero_people c using(hero) where b.player=p.player;
    if p.pow ? 'loadout' and met>0 and (cardinality(joined)>0 or random()*7<met) then
      update public.player_hero_draws d set invites=d.invites+1 where d.player=p.player and d.pool='land';
      earned:=1;
    end if;
    more:=coalesce(more,'{}')||jsonb_build_object('people',
      public.people_invites(p.player)||jsonb_build_object('joined',joined,'earned',earned));
  end if;
  -- 군주를 이긴 판마다 끝까지 함께한 두 사람에게 한 조각씩.
  if p.status='won' and call='moves' and p.pow ? 'loadout' then
    insert into public.player_heroes as h(player,hero,grade,shards,learned,equipped)
      select p.player,t.id,(t.v->>'level')::int,1,array(select jsonb_array_elements_text(t.v->'learned')),
        array(select jsonb_array_elements_text(t.v->'skills'))
      from jsonb_each(p.pow->'loadout') t(id,v) where t.id=any(p.party) order by t.id
      on conflict(player,hero) do update set shards=h.shards+1;
  end if;
  if p.pow#>>'{loadout,me,gear,version}'='1' and ((call='moves' and p.stage <> 'in') or call like 'chest:%') then
    reward:=public.gear_drop(p,call);
    if reward is not null then more:=coalesce(more,'{}')||jsonb_build_object('gear',reward); end if;
  end if;
  p.step := p.step + 1;
  p.last := jsonb_build_object('call', call, 'more', coalesce(more, '{}'));
  -- 두 분 넘게 손을 놓은 때는 두 분으로 센다
  p.ms := p.ms + least(120000, greatest(0, floor(extract(epoch from clock_timestamp() - p.updated_at) * 1000)))::bigint;
  p.updated_at := clock_timestamp();
  if p.status <> 'on' then p.ended_at := coalesce(p.ended_at, p.updated_at); end if;
  update public.player_runs x set status = p.status, stage = p.stage, step = p.step, at = p.at, path = p.path, party = p.party, hp = p.hp, pow = p.pow, bag = p.bag, items = p.items, offer = p.offer, used = p.used,
    fight = p.fight, fight_status = p.fight_status, fight_state = p.fight_state, fight_moves = p.fight_moves, wins = p.wins, turns = p.turns, ms = p.ms, gains = p.gains, opened = p.opened, seen = p.seen, last = p.last,
    updated_at = p.updated_at, ended_at = p.ended_at
    where x.id = p.id;
  return public.run_answer(p);
end;
$function$;

CREATE OR REPLACE FUNCTION public.quest_progress()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid; event text; amount int:=1; node jsonb; region text; won boolean:=false; place text;
  p public.player_quests; g jsonb; i int; n int; previous jsonb;
begin
  if not public.quest_enabled() then return new; end if;
  case tg_table_name
    when 'player_runs' then
      me:=new.player; event:='run'; region:=new.land; won:=new.wins>old.wins and new.fight_status='won';
      node:=case when won then public.run_pack_node(new) else new.road->new.at end;
    when 'fish_book' then
      me:=new.player; event:='fish'; amount:=new.caught-coalesce(old.caught,0);
      if amount<=0 then return new; end if;
    when 'farm_plots' then me:=old.owner; event:='harvest';
    when 'mine_runs' then me:=new.player; event:='mine'; amount:=new.floor;
    when 'profiles' then me:=new.id; event:='visit'; place:=new.map;
  end case;
  if not exists(select from public.player_quests where player=me and step>0 and done_at is null and quit_at is null) then return new; end if;
  begin
    for p in select * from public.player_quests where player=me and step>0 and done_at is null and quit_at is null for update loop
      previous:=p.counts; i:=0;
      for g in select jsonb_array_elements(goals) from public.content_quest_steps where quest_id=p.quest_id and seq=p.step loop
        n:=coalesce((p.counts->>i::text)::int,0);
        if event='run' and region=g->>'region' then
          if g->>'kind'='hunt' and won then
            n:=n+(select count(*) from jsonb_array_elements_text(node->'foes') f where g->>'foe' is null or g->>'foe'=f);
          elsif g->>'kind'='run' then
            if g ? 'floor' then n:=greatest(n,(node->>'floor')::int);
            elsif won and node->>'kind'='boss' then n:=1; end if;
          end if;
        elsif event='visit' and g->>'kind'='visit' and g->>'map'=place then n:=1;
        elsif g->>'kind'='work' and event=coalesce(g->>'what',g->>'id') then
          n:=case when event='mine' then greatest(n,amount) else n+amount end;
        end if;
        if n>0 then p.counts:=p.counts||jsonb_build_object(i::text,least(n,coalesce((g->>'count')::int,(g->>'floor')::int,1))); end if;
        i:=i+1;
      end loop;
      if previous<>p.counts then
        update public.player_quests set counts=p.counts where player=me and quest_id=p.quest_id and offered_at=p.offered_at;
      end if;
    end loop;
  exception when others then
    raise warning 'quest_progress: % (%)',tg_table_name,sqlstate;
  end;
  return new;
end;
$function$;

revoke all on function public.run_packs(jsonb,text,bigint) from public, anon, authenticated;
revoke all on function public.run_left(public.player_runs) from public, anon, authenticated;
revoke all on function public.run_pack_node(public.player_runs) from public, anon, authenticated;
revoke all on function public.run_start(text[],text,boolean,text,boolean) from public, anon, authenticated;
revoke all on function public.run_meet(uuid,integer,text,integer) from public, anon, authenticated;
grant execute on function public.run_start(text[],text,boolean,text,boolean) to authenticated;
grant execute on function public.run_meet(uuid,integer,text,integer) to authenticated;
notify pgrst, 'reload schema';
commit;
