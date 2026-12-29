-- 둘의 필살기. 장면 글을 넣고 확인한 뒤 새 판부터 켠다.
begin;
insert into public.content_settings(key,value,min_value,max_value,note) values
 ('run.pairs',0,0,1,'둘의 필살기'),
 ('run.pair_heart_pct',2,0,50,'여는 데 필요한 하트 이후 한 칸마다 늘어나는 비율')
on conflict (key) do nothing;

alter table public.content_story_scenes
 drop constraint if exists content_story_scenes_cue_check,
 drop constraint if exists content_story_scenes_section_check,
 add constraint content_story_scenes_cue_check check (cue in ('begin','rest','boss','won','night','later','back','pair')),
 add constraint content_story_scenes_section_check check (section in ('chapters','meets','between','back','pair'));

create table if not exists public.content_hero_pairs (
 id text primary key,
 a text not null references public.content_trip_heroes(id),
 b text not null references public.content_trip_heroes(id),
 name text not null,
 effect jsonb not null check (jsonb_typeof(effect)='object'),
 hearts integer not null default 1 check (hearts between 1 and 4),
 scene text unique not null references public.content_story_scenes(id),
 enabled boolean not null default true,
 check (a<>b and a<>'me' and b<>'me')
);
create unique index if not exists hero_pair_members on public.content_hero_pairs(least(a,b),greatest(a,b));
alter table public.content_hero_pairs enable row level security;
revoke all on public.content_hero_pairs from public, anon, authenticated;

insert into public.content_story_scenes(id,section,series,seq,sort,region,cue,title,slot,backdrop,fact,script,enabled) values
 ('pair.crack','pair','pair-crack',1,1100,'plain','pair','얼음 깨기','any','campfire','','[]',false),
 ('pair.kettle','pair','pair-kettle',1,1101,'plain','pair','별빛 한 주전자','any','campfire','','[]',false),
 ('pair.lull','pair','pair-lull',1,1102,'plain','pair','잠드는 별자리','any','campfire','','[]',false),
 ('pair.morning','pair','pair-morning',1,1103,'plain','pair','아침 장사','any','campfire','','[]',false),
 ('pair.plate','pair','pair-plate',1,1104,'plain','pair','달군 철판','any','campfire','','[]',false),
 ('pair.ridge','pair','pair-ridge',1,1105,'plain','pair','산마루의 별','any','campfire','','[]',false),
 ('pair.shift','pair','pair-shift',1,1106,'plain','pair','밤샘 교대','any','campfire','','[]',false),
 ('pair.splint','pair','pair-splint',1,1107,'plain','pair','무쇠 붕대','any','campfire','','[]',false)
on conflict (id) do nothing;
insert into public.content_hero_pairs(id,a,b,name,effect,scene) values
 ('crack','smith','explorer','얼음 깨기','{"to":"foe","brk":5,"dmg":46}','pair.crack'),
 ('kettle','barista','stargazer','별빛 한 주전자','{"to":"foes","dmg":22,"drain":100}','pair.kettle'),
 ('lull','doctor','stargazer','잠드는 별자리','{"to":"foes","dmg":16,"weak":1,"delay":1}','pair.lull'),
 ('morning','barista','chef','아침 장사','{"to":"allies","heal":9,"boost":15}','pair.morning'),
 ('plate','smith','chef','달군 철판','{"to":"foes","dmg":36,"burn":7}','pair.plate'),
 ('ridge','explorer','stargazer','산마루의 별','{"to":"random","dmg":14,"hits":4}','pair.ridge'),
 ('shift','barista','doctor','밤샘 교대','{"to":"allies","heal":24,"energy":2}','pair.shift'),
 ('splint','smith','doctor','무쇠 붕대','{"to":"allies","shield":16,"counter":30}','pair.splint')
on conflict (id) do update set a=excluded.a,b=excluded.b,name=excluded.name,effect=excluded.effect,scene=excluded.scene;

CREATE OR REPLACE FUNCTION public.hero_list(uid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with wins as (select count(*) as n from jsonb_object_keys((public.run_book(uid,'plain')).beaten)),
 opened as materialized (
  select z.* from public.content_hero_pairs z
  join public.player_story_scenes s on s.player=uid and s.scene=z.scene and s.seen_at is not null
  where public.run_setting('pairs',0)=1 and z.enabled
 ), roster as (
  select h.hero,case when c.hero is not null then public.story_display(uid,h.hero,n.name) end as person,coalesce(p.shards,0) shards,p.equipped,
   case when h.hero='me' then (select max(grade) from public.content_hero_ranks where wins.n>=wins)
   else greatest(p.grade,h.initial) end grade,coalesce(public.npc_stage(a.points),0)::int hearts
  from public.content_hero_roster h cross join wins
  join public.content_trip_heroes t on t.id=h.hero
  left join public.content_hero_people c on c.hero=h.hero
  left join public.content_npcs n on n.id=c.hero
  left join public.player_heroes p on p.player=uid and p.hero=h.hero
  left join public.npc_affinity a on a.player=uid and a.npc=t.npc
  where case when c.hero is null then t.enabled else public.run_setting('people',0)=1 and p.hero is not null end)
 select jsonb_object_agg(q.hero,jsonb_strip_nulls(jsonb_build_object('level',q.grade,'name',q.person,
  'grade',case when q.hero<>'me' then g.label end,'shards',q.shards,'hearts',q.hearts,
  'cost',case when q.hero<>'me' then (g.cost*(100-5*least(4,q.hearts))+99)/100 else 0 end,
  'pairs',(select jsonb_agg(jsonb_build_object('id',z.id,'name',z.name,'with',case when q.hero=z.a then z.b else z.a end) order by z.id)
    from opened z where q.hero in (z.a,z.b)),
  'learned',x.learned,'skills',coalesce(q.equipped,x.initial),'traits',x.traits,'special',x.special,
  'gauge',g.gauge,'gear',jsonb_build_object('power',0,'effects','{}'::jsonb))))
 from roster q join public.content_hero_ranks g on g.grade=q.grade
 cross join lateral (
  select array_agg(m.id order by m.pos) filter(where m.pos<=8) learned,
   array_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4) initial,
   array_agg(m.id order by m.pos) filter(where m.act='trait') traits,
   max(m.id) filter(where m.act='special') special
  from public.content_hero_moves m where m.hero=q.hero and m.grade<=q.grade) x;
$function$;

CREATE OR REPLACE FUNCTION public.run_fit(p player_runs, fresh boolean)
 RETURNS player_runs
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  r jsonb;
  id text;
  top integer;
  was jsonb;
  more integer;
  -- 교대 때도 처음 열린 짝과 그때의 하트 보정을 쓴다.
  pairs jsonb := p.pow->'pairs';
  pair jsonb;
  fit jsonb := '{}';
begin
  if fresh and p.pow ? 'loadout' and not (p.pow ? 'me') and public.run_setting('pairs',0)=1 then
    select jsonb_agg(jsonb_build_object('id',z.id,'who',array[z.a,z.b],'name',z.name,'need',4,'effect',z.effect,
      'pct',100+public.run_setting('pair_heart_pct',2) * (
        greatest(0,(p.pow->'loadout'->z.a->>'hearts')::int-z.hearts)
       +greatest(0,(p.pow->'loadout'->z.b->>'hearts')::int-z.hearts))) order by z.id)
    into pairs from public.content_hero_pairs z
    where z.enabled and p.pow->'loadout' ? z.b and p.pow->'loadout'->z.a->'pairs' @> jsonb_build_array(jsonb_build_object('id',z.id));
  end if;
  if fresh then p.pow := case when p.pow ? 'loadout' then public.gear_pow(public.hero_pow(p.player,p.pow->'loadout'))
    -- 첫 계산 전에는 loadout과 도시락만 있다. 다음 방부터는 처음의 선택을 보존한다.
    || case when p.pow->>'forks'='1' or (not (p.pow ? 'me') and public.run_setting('forks',0)=1)
            then '{"forks":1}'::jsonb else '{}' end
    || case when p.pow ? 'lunch' then jsonb_build_object('lunch',p.pow->'lunch') else '{}' end else public.plain_pow(p.player) end; end if;
  if pairs is not null then
    select v into pair from jsonb_array_elements(pairs) v where v->'who' @> to_jsonb(p.party);
    p.pow := (p.pow-'pair')||jsonb_build_object('pairs',pairs);
    if pair is not null then p.pow := p.pow||jsonb_build_object('pair',pair); end if;
  end if;
  r := public.run_rules(p.pow, p.land, null);
  select coalesce(sum((g -> 'patch' ->> 'max_hp')::integer), 0) into more from jsonb_array_elements(r -> 'gifts') g where g ->> 'skill' is null and g ->> 'id' = any (p.bag);
  foreach id in array array['me'] || p.party loop
    top := (r -> 'heroes' -> id ->> 'hp')::integer + more;
    was := p.hp -> id;
    fit := fit || jsonb_build_object(id, jsonb_build_object('max', top, 'hp',
      case when was is null then top else least(top, greatest(1, (was ->> 'hp')::integer + top - (was ->> 'max')::integer)) end)
      || case when (was ->> 'poison')::integer > 0 then jsonb_build_object('poison', was -> 'poison') else '{}'::jsonb end);
  end loop;
  p.hp := fit;
  return p;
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
  -- run_go가 방마다 used를 비우고 run_meet이 이번 무리를 이미 넣었다.
  -- 직전 승리 때의 칸만 이어받고 기력과 개인 필살기는 새 전투의 값을 쓴다.
  if r ? 'pair' and cardinality(p.used)>1 and p.fight_state->>'won'='true'
     and p.fight_state#>>'{party,1,id}'=p.party[1] and p.fight_state#>>'{party,2,id}'=p.party[2]
     and p.fight_state#>'{fight,pair}' is not null then
    s := jsonb_set(s,'{fight,pair}',p.fight_state#>'{fight,pair}');
  end if;
  if trick is not null then
    select * into strict t from public.content_run_tricks x where x.id = trick;
    s := jsonb_set(jsonb_set(s, '{fight,energy}', to_jsonb((s #>> '{fight,energy}')::integer + t.energy + public.gear_bonus(p,'trick'))), '{fight,foes}',
      (select jsonb_agg(x.v || jsonb_build_object('hp', greatest(1, ((x.v ->> 'max')::integer * (t.foe_hp-public.gear_bonus(p,'trap')) + 50) / 100)) order by x.n) from jsonb_array_elements(s #> '{fight,foes}') with ordinality as x (v, n)));
  end if;
  return s;
end;
$function$;

CREATE OR REPLACE FUNCTION public.run_swap(run uuid, step integer, companions text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  call text := 'swap:' || coalesce(array_to_string(run_swap.companions, ','), '');
  p public.player_runs := public.run_enter(run_swap.run, run_swap.step, call);
  two text[];
  gone text[];
  came text[];
  was jsonb;
begin
  -- 교대 뒤와 같은 요청의 재시도에도 바뀐 짝을 바로 보여 준다.
  if p.step <> run_swap.step then
    return public.run_answer(p) || case when p.pow ? 'pairs'
      then jsonb_build_object('rules',public.run_rules(p.pow,p.land,null)) else '{}'::jsonb end;
  end if;
  perform public.run_at(p, array['rest']);
  two := case when p.pow ? 'loadout' then public.people_two(run_swap.companions,p.pow->'loadout')
    else public.plain_two(run_swap.companions) end;
  gone := array(select x.id from unnest(p.party) with ordinality as x (id, n) where x.id <> all (two) order by x.n);
  came := array(select x.id from unnest(two) with ordinality as x (id, n) where x.id <> all (p.party) order by x.n);
  was := p.hp;
  p.party := two;
  p.hp := (select jsonb_object_agg(h.key, h.value) from jsonb_each(was) h where h.key = 'me' or h.key = any (two));
  p := public.run_fit(p, false);
  -- 새로 온 사람은 바뀐 사람과 같은 비율의 체력으로 온다(다친 사람을 바꿔 채우지 못한다)
  for i in 1..cardinality(came) loop
    p.hp := jsonb_set(p.hp, array[came[i], 'hp'], to_jsonb(greatest(1, ((p.hp -> came[i] ->> 'max')::integer * (was -> gone[i] ->> 'hp')::integer / (was -> gone[i] ->> 'max')::integer))));
  end loop;
  return public.run_save(p, call, null) || case when p.pow ? 'pairs'
    then jsonb_build_object('rules',public.run_rules(p.pow,p.land,null)) else '{}'::jsonb end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.hero_rules(r jsonb, loadout jsonb, pow jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
 pair jsonb:=pow->'pair'; owner_id text:=pair#>>'{who,0}'; pct int:=(pair->>'pct')::int;
 heroes jsonb:=r->'heroes'; moves jsonb:='{}'; acts jsonb:='{}'; gifts jsonb[]:='{}'; traits jsonb;
 -- 갈래가 있는 기술은 원래 큰 강화만 남겨 두고, 갈래 둘과 각각의 큰 강화를 더한다.
 branches jsonb[]:='{}'; branched text[]:='{}'; branch jsonb;
 m record; a int; h int; e jsonb; p jsonb; g jsonb; fine boolean; t text;
 empty_move jsonb:='{"dmg":0,"hits":1,"brk":0,"burn":0,"mark":0,"weak":0,"vs_burn":0,"heal":0,"shield":0,"boost":0,"energy":0,"cover":0,"big":0}';
begin
 -- 옛 모험의 여섯 명에 출발할 때 고정한 지역 동료만 합친다.
 select heroes||coalesce(jsonb_object_agg(t.id,jsonb_build_object('hp',(t.hp*(pow->t.id->>'hp')::int+50)/100)),'{}')
 into heroes from public.content_hero_people c join public.content_trip_heroes t on t.id=c.hero where loadout ? c.hero;
 for m in select x.*,loadout->x.hero as crew from public.content_hero_moves x where
  loadout->x.hero->'skills' ? x.id or loadout->x.hero->>'special'=x.id or loadout->x.hero->'traits' ? x.id order by x.hero,x.pos loop
  a:=(pow->m.hero->>'atk')::int; h:=(pow->m.hero->>'hp')::int;
  if m.act='trait' then
   traits:=coalesce(heroes->m.hero->'perks','{}')||public.hero_scale(m.effect,a,h);
   heroes:=jsonb_set(heroes,array[m.hero],heroes->m.hero||(m.crew-'pairs'-'learned'-'shards'-'cost'-'hearts')||jsonb_build_object('perks',traits));
   continue;
  end if;
  e:=case when r->'skills' ? m.id then r->'skills'->m.id else empty_move||public.hero_scale(m.effect||
    case when m.act='special' and m.crew->>'level'='5' then m.fine else '{}' end,a,h) end;
  moves:=moves||jsonb_build_object(m.id,e||jsonb_build_object('id',m.id,'who',m.hero,'name',m.name));
  acts:=acts||jsonb_build_object(m.id,case when m.act='special' then 'skill' else m.act end);
  if pow->>'forks'='1' and m.forks is not null then
   branched:=array_append(branched,m.id);
   for branch in select value from jsonb_array_elements(m.forks) loop
    foreach fine in array array[false,true] loop
     p:=branch->'patch';
     if fine then p:=p||(branch->'fine'); end if;
     branches:=array_append(branches,jsonb_build_object(
      'id',case when fine then 'r_' else 'u_' end||(branch->>'id'),
      'fork',branch->>'id','sign',branch->>'sign','who',m.hero,'skill',m.id,
      'name',branch->>'name','text',branch->>'text','fine',fine,'patch',public.hero_scale(p,a,h)));
    end loop;
   end loop;
  end if;
  if m.normal is null then continue; end if;
  foreach fine in array array[false,true] loop
   if not fine and m.id=any(branched) then continue; end if;
   p:=public.hero_scale(case when fine then m.fine else m.normal end,a,h);
   select string_agg(case key when 'counter' then '반격' when 'boost' then '다음 공격' when 'shield' then '방패'
    when 'heal' then '회복' when 'burn' then '불' when 'summon' then '부르기' else '피해' end||' '||value,', ' order by key)
    into t from jsonb_each_text(p);
   gifts:=array_append(gifts,jsonb_build_object('id',case when fine then 'r_' else 'u_' end||m.id,
    'who',m.hero,'name',m.name,'skill',m.id,'text',t,'fine',fine,'patch',p));
  end loop;
 end loop;
 select coalesce(jsonb_agg(x.v order by x.i),'[]') into g from jsonb_array_elements(r->'gifts') with ordinality x(v,i)
 where x.v->>'skill' is null or (moves ? (x.v->>'skill')
  and (x.v->>'skill'<>all(branched) or (x.v->>'fine')::boolean));
 if pair is not null then
  -- 장비와 도시락은 다른 기술처럼 첫 사람에게 한 번만 적용한다.
  a:=(pow->owner_id->>'atk')::int; h:=(pow->owner_id->>'hp')::int;
  select jsonb_object_agg(key,case when key in ('dmg','counter','shield','heal','boost')
    then to_jsonb(((value::text)::int*pct+50)/100) else value end)
    into e from jsonb_each(public.hero_scale(pair->'effect',a,h));
  pair:=pair-'effect'-'pct';
  moves:=moves||jsonb_build_object(pair->>'id',empty_move||e||(pair-'who'-'need')
    ||jsonb_build_object('who',owner_id,'pair',1,'special',1,'big',1,'cost',0));
  acts:=acts||jsonb_build_object(pair->>'id','skill');
  r:=r||jsonb_build_object('pair',pair);
 end if;
 return r||jsonb_build_object('heroes',heroes,
   'crew',(select jsonb_agg(t.id order by t.sort) from public.content_trip_heroes t where t.id<>'me' and loadout ? t.id),
   'skills',moves,'acts',acts,'gifts',g||to_jsonb(gifts)||to_jsonb(branches));
end $function$;

CREATE OR REPLACE FUNCTION public.story_ready(moment text, voyage uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  here text;
  r public.player_runs%rowtype;
  beaten jsonb;
  s public.content_story_scenes%rowtype;
  mate text;
  cast_names jsonb;
  node text;
  backlog boolean := false;
  visit text;
begin
  if me is null or not public.story_on() then return null; end if;
  select p.map into here from public.profiles p where p.id=me for update;
  if not found then return null; end if;
  select * into r from public.player_runs x where x.player=me order by x.created_at desc limit 1;
  select b.beaten into beaten from public.player_plains b where b.player=me;
  beaten := coalesce(beaten,'{}');
  if story_ready.moment='between' then
    if r.status='on' or voyage is not null then return null; end if;
    visit := public.between_view(here)->>'series';
    if visit is null then return null; end if;
  elsif story_ready.moment='town' then
    if here<>'plains' or r.status='on' then return null; end if;
    backlog := true;
  else
    if r.id is null or r.id is distinct from voyage then return null; end if;
    node := public.run_node(r)->>'kind';
    if not coalesce(case moment
      when 'begin' then r.status='on' and r.at is null and r.stage='road'
      when 'boss' then r.status='on' and r.stage='in' and node='boss'
      when 'rest' then r.status='on' and r.stage='in' and node='rest'
      when 'won' then r.status='won' and node='boss' and not r.seen
      else false end,false) then return null; end if;
    backlog := moment='begin' and beaten ? r.land;
  end if;

  select c.* into s
  from public.content_story_scenes c join public.content_plain_regions g on g.id=c.region
  left join public.player_story_scenes prev on prev.player=me and prev.scene=c.requires
  where c.enabled and g.enabled and g.run
    and not exists (select 1 from public.player_story_scenes h where h.player=me and h.scene=c.id and h.seen_at is not null)
    and (c.requires is null or prev.seen_at is not null)
    and case when c.section='between' then c.series=visit
      when visit is not null then false
      else case c.cue
      when 'night' then story_ready.moment='town' and public.heart_slot(now())='night'
      when 'later' then story_ready.moment='town' and now() >= prev.seen_at + interval '3 days'
      when 'pair' then story_ready.moment='town' and public.run_setting('pairs',0)=1
        and r.ended_at>now()-interval '1 hour' and public.run_fought(r,false)
        and exists (
          select 1 from public.content_hero_pairs z
          join public.content_trip_heroes a on a.id=z.a
          join public.content_trip_heroes b on b.id=z.b
          join public.npc_affinity ha on ha.player=me and ha.npc=a.npc
          join public.npc_affinity hb on hb.player=me and hb.npc=b.npc
          where z.scene=c.id and z.enabled and r.party @> array[z.a,z.b]
            and public.npc_stage(ha.points)>=z.hearts and public.npc_stage(hb.points)>=z.hearts)
      -- 이기지 못하고 돌아온 저녁: 방금 끝난 판의 지역, 아직 군주를 이긴 적 없는 곳만, 한 판에 한 편
      when 'back' then story_ready.moment='town' and r.status in ('lost','quit') and c.region=r.land and not beaten ? c.region
        and r.ended_at>now()-interval '1 hour' and public.run_fought(r,false)
        and not exists (select 1 from public.player_story_scenes b where b.player=me and b.moment='back' and b.voyage=r.id and b.seen_at is not null)
      else (c.region=r.land and c.cue=story_ready.moment and not backlog)
        or (backlog and beaten ? c.region and (story_ready.moment='town' or c.region=r.land)) end end
  -- 기다리던 큰 줄거리가 먼저다
  order by c.cue='back', c.cue='pair', c.sort limit 1;
  if not found then return null; end if;

  mate := coalesce(r.party[1],'barista');
  insert into public.player_story_scenes as h (player,scene,companion,moment,voyage)
    values (me,s.id,mate,case when s.cue in ('back','pair') then s.cue when backlog then 'town' else moment end,case when s.cue in ('back','pair') then r.id else voyage end)
    on conflict on constraint player_story_scenes_pkey do update
      set started_at=now(), moment=excluded.moment, voyage=excluded.voyage,
        companion=case when excluded.moment='back' then excluded.companion else h.companion end
      where h.seen_at is null returning companion into mate;
  if not found then return null; end if;
  select jsonb_object_agg(n.id,public.story_display(me,n.id,n.name)) into cast_names from public.content_npcs n
    where n.id=mate or n.id=s.series or n.id in (select v #>> '{}' from jsonb_path_query(s.script, '$.**."누가"') v);
  return jsonb_build_object('id',s.id,'npc',s.series,'seq',s.seq,'title',s.title,'slot',s.slot,
    'reveal',case when s.section='meets' then (select name from public.content_npcs where id=s.series) end,
    'call', public.story_call(me),
    'backdrop',s.backdrop,'script',s.script,'companion',mate,
    'flags',jsonb_build_object('이름이_있는_동료',mate in ('resident_03','resident_04','resident_05','resident_08','resident_10','resident_11')
      or exists(select from public.content_story_scenes m where m.section='meets' and m.series=mate and mate<>'namekeeper')),
    'memory',public.story_memory(me),
    'cast',coalesce(cast_names,'{}') || jsonb_build_object('shade','???','lord','성의 주인','drowned','물에 잠긴 혼','yama','염라 군주'));
end;
$function$;

-- 긴 전투 함수는 변경할 자리마다 한 번만 일치하는지 확인한다.
do $pair$
declare
 body text := pg_get_functiondef('public.trip_play(jsonb,jsonb,text[])'::regprocedure);
 part record;
begin
 if position('pair_meter' in body)>0 then return; end if;
 for part in select * from (values
  ($old$  h_dealt integer[];$old$,
   $new$  h_dealt integer[];
  pair_need int := (r#>>'{pair,need}')::int;
  pair_meter int := coalesce((s#>>'{fight,pair}')::int,0);
  partner int;
  was_dealt int;$new$),
  ($old$      if k ? 'special' then$old$,
   $new$      partner := null;
      if k ? 'pair' then
        partner := array_position(h_id,r#>>'{pair,who,1}');
        if partner is null or a is distinct from r#>>'{pair,id}' or pair_meter<pair_need
           or h_hp[partner]<=0 or h_act[partner] then raise exception 'bad pair'; end if;
        k_cost := 0;
      elsif k ? 'special' then$new$),
  ($old$if gauge>0 then effect:=$old$,
   $new$if partner is null and gauge>0 then effect:=$new$),
  ($old$if k ? 'special' and (equip$old$,
   $new$if partner is null and k ? 'special' and (equip$new$),
  ($old$      h_sunk[me] := false;$old$,
   $new$      h_sunk[me] := false;
      if partner is not null then
        pair_meter:=0;
        h_act[partner]:=true;
        h_bind[partner]:=false;
        h_sunk[partner]:=false;
        was_dealt:=h_dealt[me];
      elsif pair_need is not null and r#>'{pair,who}' ? h_id[me] then
        pair_meter:=least(pair_need,pair_meter+1);
      end if;$new$),
  ($old$             and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
            fx:=fx||$old$,
   $new$             and (partner is not null or r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit') then
            fx:=fx||$new$),
  ($old$      -- 덧그린 몫은$old$,
   $new$      if partner is not null and c_brand>0 then
        amount:=(h_dealt[me]-was_dealt)/2;
        h_dealt[partner]:=h_dealt[partner]+amount;
        h_dealt[me]:=h_dealt[me]-amount;
      end if;
      -- 덧그린 몫은$new$),
  ($old$        continue when h_hp[p]<=0 and p<>recalled;$old$,
   $new$        continue when h_hp[p]<=0 and p<>recalled;
        if partner is not null and k ? 'counter' then
          fx:=jsonb_set(fx,array[h_id[p],'counter'],effect->'counter');
        end if;$new$),
  ($old$phase := 'fight'; f_kind := starting;$old$,
   $new$phase := 'fight'; pair_meter:=0; f_kind := starting;$new$),
  ($old$as g (i))) || case when f_used$old$,
   $new$as g (i)))
      || case when pair_need is not null then jsonb_build_object('pair',pair_meter) else '{}'::jsonb end
      || case when f_used$new$)
 ) as edits(was,now) loop
   if cardinality(string_to_array(body,part.was))<>2 then raise exception 'trip_play: %',part.was; end if;
   body:=replace(body,part.was,part.now);
 end loop;
 execute body;
end $pair$;
commit;
