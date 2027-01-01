-- 챕터의 군주와 '나'의 등급(2027-01-01). 여러 번 넣어도 같다. 표와 기록은 건드리지 않는다.
-- hero_list: 나의 등급은 이긴 군주의 수로 오른다. 갈림길에서 군주를 이긴 땅과 챕터에서 열째를 이긴 땅을 합쳐, 같은 땅은 한 번만 센다
CREATE OR REPLACE FUNCTION public.hero_list(uid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with wins as (select count(*) as n from (
  select jsonb_object_keys((public.run_book(uid,'plain')).beaten) as land
  union select c.region from public.player_chapters x join public.content_chapters c on c.no=x.chapter where x.player=uid and x.no=10 and x.wins>0) lords),
 opened as materialized (
  select z.* from public.content_hero_pairs z
  join public.player_story_scenes s on s.player=uid and s.scene=z.scene and s.seen_at is not null
  where public.run_setting('pairs',0)=1 and z.enabled
 ), roster as (
  select h.hero,case when h.met then public.story_display(uid,h.hero,t.name) when c.hero is not null then public.story_display(uid,h.hero,n.name) end as person,coalesce(p.shards,0) shards,p.equipped,
   case when h.hero='me' then (select max(grade) from public.content_hero_ranks where wins.n>=wins)
   else greatest(p.grade,h.initial) end grade,coalesce(public.npc_stage(a.points),0)::int hearts
  from public.content_hero_roster h cross join wins
  join public.content_trip_heroes t on t.id=h.hero
  left join public.content_hero_people c on c.hero=h.hero
  left join public.content_npcs n on n.id=c.hero
  left join public.player_heroes p on p.player=uid and p.hero=h.hero
  left join public.npc_affinity a on a.player=uid and a.npc=t.npc
  where case when h.met then public.run_setting('guests',0)=1 and p.hero is not null
   when c.hero is null then t.enabled else public.run_setting('people',0)=1 and p.hero is not null end)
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

-- trek_roster: 갈래가 있는 기술을 가진 사람이면 센다. 전에는 끼운 기술만 보아, 갈래가 없는 위쪽 네 기술을 끼운 동료가 목록에서 빠졌다
CREATE OR REPLACE FUNCTION public.trek_roster(uid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select public.gear_load(uid,jsonb_object_agg(k,v)) from jsonb_each(public.hero_list(uid)) x(k,v)
 where exists(select from public.content_hero_moves m where m.hero=k and m.forks is not null);
$function$;
