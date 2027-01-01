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

-- 닫힌 챕터 때문에 상한이 내려가도 이미 모은 경험치는 남긴다.
create or replace function public.chapter_grow(lvl integer, xp integer, more integer, cap integer, out level integer, out rest integer, out used integer)
language plpgsql stable set search_path='' as $$
declare need int;
begin
 level:=lvl; rest:=xp+more; used:=more;
 if lvl>=cap then rest:=xp; used:=0; return; end if;
 while level<cap loop
  select l.need into strict need from public.content_chapter_levels l where l.level=chapter_grow.level;
  exit when rest<need;
  rest:=rest-need; level:=level+1;
 end loop;
 if level>=cap then used:=greatest(0,more-rest); rest:=0; end if;
end $$;

-- 군주를 처음 이기면 승수를 더한 뒤의 등급으로 이번 판부터 상한을 계산한다.
CREATE OR REPLACE FUNCTION public.chapter_settle(p public.player_chapter_runs, won integer, tried integer, bits integer, best integer)
 RETURNS public.player_chapter_runs
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 prior_grade int; new_grade int; mine jsonb; rise jsonb;
 uid uuid:=p.player; e public.content_episodes; old public.player_chapters; fresh boolean; more int; k text; h jsonb; g record; was jsonb; now_ jsonb;
 people jsonb:='[]'; shards jsonb:='{}'; gear jsonb:='[]'; one jsonb; joined text[]:='{}'; tale text[]:='{}'; mate text; dishes jsonb:='[]'; hint text; next_ jsonb; opened int; n int; i int; levels int:=0; low int; lowest text; cap int; reach int; kind text:=public.chapter_kind(p.no);
begin
 if p.got is not null then raise exception 'not now'; end if;
 select * into strict e from public.content_episodes x where x.chapter=p.chapter and x.no=p.no;
 select * into strict old from public.player_chapters x where x.player=uid and x.chapter=p.chapter and x.no=p.no for update;
 fresh:=won>0 and old.wins=0;
 -- 출발 뒤에 다른 곳에서 오른 등급은 이번 승리로 얻은 것이 아니다.
 if fresh and p.no=10 then prior_grade:=(public.hero_list(uid)#>>'{me,level}')::int; end if;
 more:=(e.xp*won+case when tried>won then e.xp*public.chapter_setting('lose_xp',50)/100 else 0 end)*case when p.again>0 then public.chapter_setting('again_xp',20) else 100 end/100;
 if won>0 then
  update public.player_chapters x set wins=x.wins+won,stars=x.stars|bits|1,best_turns=least(x.best_turns,best),first_at=coalesce(x.first_at,now())
   where x.player=uid and x.chapter=p.chapter and x.no=p.no;
 end if;
 reach:=public.chapter_reach(uid);
 if prior_grade is not null then
  mine:=public.trek_roster(uid);
  new_grade:=(mine#>>'{me,level}')::int;
  if new_grade>prior_grade then
   select jsonb_build_object('was',prior_grade,'now',new_grade,
    'moves',coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'act',m.act) order by m.pos)
      filter(where m.grade>prior_grade and m.grade<=new_grade),'[]'),
    'fine',new_grade=5 and bool_or(m.act='special' and m.fine is not null))
    into rise from public.content_hero_moves m where m.hero='me';
  end if;
 end if;
 foreach k in array p.team loop
  h:=p.pow0->'heroes'->k;
  insert into public.player_hero_levels(player,hero) values(uid,k) on conflict do nothing;
  -- 하던 사이에 먹은 끼니가 있을 수 있어 지금 레벨에 더한다
  select l.level,l.xp into g from public.player_hero_levels l where l.player=uid and l.hero=k for update;
  select greatest((h->>'cap')::int,public.chapter_cap(max(x.grade),reach)) into cap from public.player_heroes x where x.player=uid and (k='me' or x.hero=k);
  if k='me' and mine is not null then cap:=greatest(cap,public.chapter_cap_of(k,mine,reach)); end if;
  was:=public.chapter_level(k,g.level,g.xp,cap,h->'boost');
  select * into g from public.chapter_grow(g.level,g.xp,more,cap);
  if more>0 then update public.player_hero_levels l set level=g.level,xp=g.rest where l.player=uid and l.hero=k; end if;
  now_:=public.chapter_level(k,g.level,g.rest,cap,h->'boost');
  people:=people||jsonb_build_object('id',k,'name',coalesce(p.pow0#>>array['loadout',k,'name'],(select name from public.content_trip_heroes where id=k)),
   'was',was,'now',now_,'xp',g.used,'capped',g.level>=cap);
  levels:=levels+(h->>'level')::int;
  -- [동료 키우기]가 여는 사람: 싸운 셋(나 포함) 가운데 가장 낮은 사람
  if (k='me' or k=any(p.front)) and (low is null or g.level<low) then low:=g.level; lowest:=k; end if;
 end loop;
 if won>0 then
  n:=case when fresh then case kind when 'elite' then public.chapter_setting('shard_elite_'||p.chapter,public.chapter_setting('shard_elite',2)) when 'boss' then public.chapter_setting('shard_boss_'||p.chapter,public.chapter_setting('shard_boss',3)) else 0 end else 0 end;
  if n>0 then
   foreach k in array p.team[2:] loop shards:=shards||jsonb_build_object(k,public.chapter_shard(uid,k,n,p.pow0->'loadout'->k)); end loop;
  end if;
  for i in 1..won loop
   if (i>1 or not fresh) and random()*100<public.chapter_setting('shard_again',15) then
    k:=p.team[2+floor(random()*(cardinality(p.team)-1))::int];
    one:=public.chapter_shard(uid,k,1,p.pow0->'loadout'->k);
    shards:=shards||jsonb_build_object(k,jsonb_build_object('was',coalesce(shards->k->'was',one->'was'),'got',coalesce((shards->k->>'got')::int,0)+1));
   end if;
   if p.again=0 or random()*100<public.chapter_setting('again_gear',5) then
    one:=public.chapter_drop(uid,p.land,p.id,i-1,case when fresh and i=1 then kind else 'fight' end);
    if one is not null then gear:=gear||one; end if;
   end if;
  end loop;
  if fresh then
   select c.no into opened from public.content_chapters c where c.enabled and p.no=10 and c.no=p.chapter+1;
   next_:=case when p.no<10 then jsonb_build_object('chapter',p.chapter,'no',p.no+1) when opened is not null then jsonb_build_object('chapter',opened,'no',1) end;
   tale:=e.after;
   if kind='boss' then
    select x.hero into mate from public.content_hero_people x where x.region=p.land;
    if exists(select from public.player_heroes x where x.player=uid and x.hero=mate) then
     tale:=coalesce(e.known,e.after);
     select v into h from jsonb_each(public.hero_list(uid)) x(id,v) where id=mate;
     n:=public.chapter_setting('shard_known',3);
     if h is not null and n>0 then
      one:=public.chapter_shard(uid,mate,n,h);
      shards:=shards||jsonb_build_object(mate,jsonb_build_object('was',coalesce(shards->mate->'was',one->'was'),'got',coalesce((shards->mate->>'got')::int,0)+n));
     end if;
    else joined:=public.trek_join(uid,p.land); end if;
    -- 그 지역의 사람은 함께하던 이들과 나란히 갈 수 있게 레벨이 적어도 챕터 × 10이 된다(처음 끝낼 때 한 번)
    select public.chapter_cap(x.grade,reach) into cap from public.player_heroes x where x.player=uid and x.hero=mate;
    if found then
     insert into public.player_hero_levels as l(player,hero,level) values(uid,mate,least(cap,p.chapter*10))
      on conflict(player,hero) do update set level=excluded.level,xp=0 where l.level<excluded.level;
     if found and mate=any(p.team) then
      h:=p.pow0->'heroes'->mate;
      select jsonb_agg(case when v->>'id'=mate then v||jsonb_build_object('now',public.chapter_level(mate,least(cap,p.chapter*10),0,cap,h->'boost'),'capped',p.chapter*10>=cap) else v end order by i)
       into people from jsonb_array_elements(people) with ordinality x(v,i);
     end if;
    end if;
   end if;
   with got as (insert into public.food_stock as s(player,food,count) select uid,f.id,v::int from jsonb_each_text(e.gift) x(k,v) join public.foods f on f.id=x.k
     on conflict(player,food) do update set count=s.count+excluded.count returning s.food)
    select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'name',f.name,'count',(e.gift->>f.id)::int) order by f.id),'[]') into dishes from got join public.foods f on f.id=got.food;
   update public.player_chapters x set told=tale where x.player=uid and x.chapter=p.chapter and x.no=p.no;
   if not public.story_on() then tale:='{}'; end if;
  end if;
 end if;
 if p.again>0 and tried>0 then
  update public.player_chapter_book b set again_n=case when b.again_day=public.chapter_day() then b.again_n else 0 end+tried,again_day=public.chapter_day() where b.player=uid;
 end if;
 -- 방금 진 싸움에서 큰 공격을 이미 끊었다면 그 방법은 다시 알리지 않는다.
 if won=0 and tried>0 and (p.fight_state->>'breaks')::int>0 then
  e.hints:=array(select line from unnest(e.hints) line where line !~ '주황 눈금|큰 공격.*끊');
 end if;
 if won=0 and tried>0 and cardinality(e.hints)>0 then
  select e.hints[1+count(*)%cardinality(e.hints)] into hint from public.player_chapter_runs x where x.player=uid and x.chapter=p.chapter and x.no=p.no and x.status='lost' and x.id<>p.id;
 end if;
 -- 보통 싸움에서 졌고 그 싸움에 큰 공격을 하는 적이 있으면 끊는 법을 알려 준다
 if won=0 and tried>0 and cardinality(e.hints)=0 and coalesce((p.fight_state->>'breaks')::int,0)=0 and exists(select from public.content_trip_foes t
   where e.fights->p.at->'foes' ? t.id and t.moves @? '$[*] ? (@.t=="big" && @.brk>0)') then
  hint:='붉은 예고는 큰 공격입니다. 때려서 주황 눈금을 모두 없애면 끊을 수 있습니다.';
 end if;
 p.stage:='end';
 p.got:=jsonb_build_object('won',won>0 and won=tried,'stars',public.chapter_stars(case when won>0 then bits else 0 end),'had',public.chapter_stars(old.stars),'turns',p.turns,'limit',e.turns,
  'heroes',people,'shards',shards,'gear',gear,'foods',dishes,'opened',jsonb_build_object('episode',next_,'chapter',opened),'joined',joined,'after',tale,
  'level',(p.chapter-1)*10+p.no,'mean',levels/cardinality(p.team),'lowest',lowest,'hint',hint,'wins',won,'tried',tried);
 if rise is not null then p.got:=p.got||jsonb_build_object('rise',rise); end if;
 return p;
end $function$;
