-- 원정의 길동무: 함께 사는 손님 하나를 데리고 떠나고, 한 판에 한 번 지도를 바꾼다. 전투의 셈은 그대로다.
-- 스위치 pal.on은 꺼 둔 채로 넣는다. night.on이 꺼져 있어도 꺼진 것으로 본다. 여러 번 실행해도 된다.
begin;

alter table public.player_runs add column if not exists pal text, add column if not exists pal_used timestamptz, add column if not exists pal_was jsonb;
alter table public.player_runs drop constraint if exists player_runs_stage_check;
-- dream: 졌지만 아직 되돌릴 수 있는 판
alter table public.player_runs add constraint player_runs_stage_check check (stage in ('road','in','fight','gift','dream'));

insert into public.content_settings(key,value,min_value,max_value,enabled,note)
 values('pal.on',0,0,1,true,'원정의 길동무. 0이면 자리와 단추가 보이지 않습니다. night.on도 1이어야 합니다.')
 on conflict(key) do nothing;

create or replace function public.pal_on() returns boolean language sql stable set search_path to '' as $$
 select public.goods_on('night') and public.goods_on('pal')
$$;

-- 데려갈 수 있는 손님: 함께 살기로 한 손님
create or replace function public.pal_mine(who uuid) returns table(id text,fruit text,name text) language sql stable set search_path to '' as $$
 select f.guest,f.fruit,coalesce(f.name,g.label) from public.night_friends f join public.content_night_guests g on g.id=f.guest and g.enabled
 where f.player=who and f.joined_at is not null order by g.sort
$$;

create or replace function public.run_pals() returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'not signed in'; end if;
 if not public.pal_on() then return null; end if;
 return (select jsonb_agg(to_jsonb(m)) from public.pal_mine(me) m);
end $$;

-- 상자에서 하나를 고른 뒤 남은 것. 고른 것과 같은 기술의 강화는 함께 가질 수 없다
create or replace function public.pal_left(was public.player_runs,taken text) returns text[] language sql stable set search_path to '' as $$
 with g as materialized (select v->>'id' as id,v->>'skill' as skill from jsonb_array_elements(public.run_rules(was.pow,was.land,null)->'gifts') v)
 select coalesce(array_agg(o.id order by o.n),'{}') from unnest(was.offer) with ordinality o(id,n)
  where o.id<>taken and not exists(select from g a join g b on a.skill=b.skill where a.id=o.id and b.id=taken)
   and not exists(select from public.content_run_gifts b where b.id=taken and b.base=o.id or b.id=o.id and b.base=taken)
$$;

-- 지금 쓸 수 있으면 고를 수 있는 것들(고를 것이 없는 손님은 빈 배열), 쓸 수 없으면 null
create or replace function public.run_pal_picks(p public.player_runs) returns text[] language plpgsql stable set search_path to '' as $$
declare
 floor_now int:=coalesce((public.run_node(p)->>'floor')::int,0);
 picks text[];
begin
 if p.pal is null or p.pal_used is not null or p.status<>'on' or not public.pal_on() then return null; end if;
 if p.pal='tapir' then return case when p.stage='dream' and p.pal_was is not null then '{}'::text[] end; end if;
 -- 나머지는 다음 곳을 고를 수 있을 때
 if cardinality(public.run_next(p))=0 then return null; end if;
 case p.pal
 when 'deer' then
  if p.at is null then return null; end if;
  picks:=array(select n->>'id' from jsonb_array_elements(p.road) n where (n->>'floor')::int=floor_now+1 and (n->>'id')::int<>all(public.run_next(p)) order by (n->>'id')::int);
 when 'bird' then
  picks:=array(select n->>'id' from jsonb_array_elements(p.road) n where (n->>'floor')::int=floor_now+2 order by (n->>'id')::int);
 when 'bear' then
  picks:=array(select x.id from unnest(array['me']||p.party) with ordinality x(id,i) where (p.hp->x.id->>'hp')::int<(p.hp->x.id->>'max')::int order by x.i);
 when 'otter' then
  picks:=case when p.stage='road' and (p.pal_was->>'at')::int=p.at then array(select jsonb_array_elements_text(p.pal_was->'left')) else '{}' end;
 when 'turtle' then
  return case when exists(select from unnest(array['me']||p.party) x(id) where (p.hp->x.id->>'hp')::int<(p.hp->x.id->>'max')::int) then '{}'::text[] end;
 when 'fox' then
  return case when exists(select from jsonb_array_elements(p.road) n where n->>'kind'='odd' and (n->>'floor')::int>floor_now) then '{}'::text[] end;
 when 'owl' then
  return case when exists(select from jsonb_array_elements(p.road) n where n->>'kind' in ('fight','elite') and (n->>'floor')::int>floor_now) then '{}'::text[] end;
 else return null;
 end case;
 return case when cardinality(picks)>0 then picks end;
end $$;

create or replace function public.run_pal_view(p public.player_runs,picks text[]) returns jsonb language sql stable set search_path to '' as $$
 select case when p.pal is not null and public.pal_on() then (select jsonb_build_object('id',m.id,'fruit',m.fruit,'name',m.name,'used',p.pal_used is not null,'can',picks is not null,'picks',to_jsonb(coalesce(picks,'{}')))
  from public.pal_mine(p.player) m where m.id=p.pal) end
$$;

-- 되돌리지 않고 끝낸 판을 진 판으로 마친다. 끝난 때는 진 때다
create or replace function public.run_pal_end(who uuid,run uuid) returns void language sql set search_path to '' as $$
 update public.player_runs x set status='lost',stage='road',ended_at=x.updated_at,pal_was=null
  where x.player=who and x.status='on' and x.stage='dream' and (run_pal_end.run is null or x.id=run_pal_end.run)
$$;
-- 끝 화면을 닫지 않고 새로 떠나도 앞의 판이 먼저 끝난다
create or replace function public.run_pal_new() returns trigger language plpgsql set search_path to '' as $$
begin
 perform public.run_pal_end(new.player,null);
 return new;
end $$;
create or replace trigger run_pal_new before insert on public.player_runs for each row execute function public.run_pal_new();

-- 아래 넷은 지금 있는 것에 길동무만 더했다
create or replace function public.run_save(p player_runs, call text, more jsonb)
 returns jsonb
 language plpgsql
 set search_path to ''
AS $$
declare
  reward jsonb;
  joined text[];
  earned int:=0;
  met int;
  friend boolean:=p.pal is not null and p.pal_used is null and public.pal_on();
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
  -- 길동무(20270330100000_run_pals.sql): 되돌아갈 자리와 상자에 남은 것을 적어 둔다. x는 이 부름이 바꾸기 전의 판이다
  if friend and p.pal='tapir' and call like 'go:%' then
    select jsonb_build_object('at',x.at,'path',x.path,'stage',x.stage,'used',x.used,'offer',x.offer,'hp',x.hp,'pow',x.pow,'bag',x.bag,'items',x.items,'wins',x.wins)
      into p.pal_was from public.player_runs x where x.id=p.id;
  elsif friend and p.pal='otter' and call like 'take:%' and public.run_node(p)->>'kind'='chest' then
    p.pal_was:=(select jsonb_build_object('at',p.at,'left',public.pal_left(x,substr(call,6))) from public.player_runs x where x.id=p.id);
  elsif friend and p.pal='tapir' and p.status='lost' and p.pal_was is not null then
    -- 아직 되돌릴 수 있다: 끝 처리(이야기, 축사, 다음 판)는 run_pal_end가 한다
    p.status:='on'; p.stage:='dream';
  end if;
  if p.status<>'on' then p.pal_was:=null; end if;
  p.step := p.step + 1;
  p.last := jsonb_build_object('call', call, 'more', coalesce(more, '{}'));
  -- 두 분 넘게 손을 놓은 때는 두 분으로 센다
  p.ms := p.ms + least(120000, greatest(0, floor(extract(epoch from clock_timestamp() - p.updated_at) * 1000)))::bigint;
  p.updated_at := clock_timestamp();
  if p.status <> 'on' then p.ended_at := coalesce(p.ended_at, p.updated_at); end if;
  update public.player_runs x set status = p.status, stage = p.stage, step = p.step, at = p.at, path = p.path, party = p.party, hp = p.hp, pow = p.pow, bag = p.bag, items = p.items, offer = p.offer, used = p.used,
    fight = p.fight, fight_status = p.fight_status, fight_state = p.fight_state, fight_moves = p.fight_moves, wins = p.wins, turns = p.turns, ms = p.ms, gains = p.gains, opened = p.opened, seen = p.seen, last = p.last,
    pal_used = p.pal_used, pal_was = p.pal_was, updated_at = p.updated_at, ended_at = p.ended_at
    where x.id = p.id;
  return public.run_answer(p);
end;
$$;

create or replace function public.run_view(p player_runs)
 returns jsonb
 language plpgsql
 stable
 set search_path to ''
as $$
declare
  picks text[] := public.run_pal_picks(p);
  friend jsonb := public.run_pal_view(p, picks);
begin
  -- 되돌릴 수 있는 동안에도 화면에는 진 판으로 보인다
  if p.stage = 'dream' then p.status := 'lost'; p.stage := 'road'; end if;
  return (
  select jsonb_build_object('id', p.id, 'step', p.step, 'land', p.land, 'status', p.status, 'stage', p.stage,
    'road', (select jsonb_agg(case when p.pal = 'fox' and (friend ->> 'used')::boolean then n.v else n.v - 'event' end order by n.i) from jsonb_array_elements(p.road) with ordinality as n (v, i)),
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
          from (select case when p.pow ? 'loadout' then public.hero_pow(p.player, (select jsonb_object_agg(l.key, l.value) from jsonb_each(p.pow -> 'loadout') l where l.key = any (p.party))) else p.pow end as v offset 0) b, unnest(array['me'] || p.party) as h (id) where p.pow ? h.id)) else '{}' end
    || case when friend is not null then jsonb_build_object('pal', friend) else '{}' end);
end;
$$;

create or replace function public.run_done(run uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
AS $$
declare me uuid := public.run_me();
begin
  perform public.run_pal_end(me, run_done.run);
  update public.player_runs x set seen = true where x.id = run_done.run and x.player = me and x.status <> 'on' and not x.seen;
end;
$$;

create or replace function public.run_fought(p player_runs, lord boolean)
 returns boolean
 language sql
 immutable
 set search_path to ''
AS $$
  select p.status<>'on' and (p.status in ('lost','won') or coalesce(p.used[cardinality(p.used)] ~ '^[0-9]+$',false) or (not lord and p.wins>0))
    and (not lord or cardinality(p.path)=case when p.pal='bird' and p.pal_used is not null then 7 else 8 end);
$$;

-- 길동무와 함께 떠난다. 나머지는 다섯 인자의 run_start가 한다
create or replace function public.run_start(companions text[],land text,heroes boolean,food text,packs boolean,pal text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare
 me uuid:=public.run_me();
 answer jsonb;
 p public.player_runs%rowtype;
begin
 if run_start.pal is not null and (not public.pal_on() or not exists(select from public.pal_mine(me) m where m.id=run_start.pal)) then raise exception 'bad pal'; end if;
 answer:=public.run_start(run_start.companions,run_start.land,run_start.heroes,run_start.food,run_start.packs);
 select * into strict p from public.player_runs x where x.id=(answer#>>'{run,id}')::uuid for update;
 if p.created_at>=now() then
  update public.player_runs x set pal=run_start.pal where x.id=p.id returning * into p;
 elsif p.pal is distinct from run_start.pal then
  raise exception 'already on';
 end if;
 return public.run_answer(p)||jsonb_build_object('rules',answer->'rules');
end $$;

-- 길동무가 한 판에 한 번 하는 일
create or replace function public.run_pal(run uuid,step integer,pick text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare
 call text:='pal:'||coalesce(run_pal.pick,'');
 p public.player_runs:=public.run_enter(run_pal.run,run_pal.step,call);
 picks text[];
 was jsonb;
 meal jsonb;
begin
 if p.step<>run_pal.step then
  return public.run_answer(p)||jsonb_build_object('rules',public.run_rules(p.pow,p.land,public.run_pack_node(p)));
 end if;
 picks:=public.run_pal_picks(p);
 if picks is null then raise exception 'not now'; end if;
 if cardinality(picks)>0 and (run_pal.pick=any(picks)) is not true then raise exception 'bad pick'; end if;
 p.pal_used:=clock_timestamp(); was:=p.pal_was; p.pal_was:=null;
 case p.pal
 when 'deer' then
  -- led: 길동무가 낸 길. 지도의 자리는 이 길을 빼고 정해, 길이 나도 칸이 움직이지 않는다
  p.road:=(select jsonb_agg(case when (n.v->>'id')::int=p.at then jsonb_set(n.v,'{to}',(select jsonb_agg(t order by t) from (select jsonb_array_elements_text(n.v->'to')::int union select run_pal.pick::int) q(t)))||jsonb_build_object('led',run_pal.pick::int) else n.v end order by n.i)
   from jsonb_array_elements(p.road) with ordinality n(v,i));
  update public.player_runs x set road=p.road where x.id=p.id;
 when 'bear' then
  p.hp:=p.hp||jsonb_build_object(run_pal.pick,jsonb_build_object('max',p.hp->run_pal.pick->'max','hp',p.hp->run_pal.pick->'max'));
 when 'turtle' then
  -- 쉼터에서 쉴 때처럼 독도 없어진다
  p.hp:=(select jsonb_object_agg(h.key,jsonb_build_object('max',h.value->'max','hp',
   least((h.value->>'max')::int,(h.value->>'hp')::int+((h.value->>'max')::int*40+50)/100))) from jsonb_each(p.hp) h);
 when 'otter' then
  p:=public.run_give(p,run_pal.pick);
 when 'bird' then
  -- run_go와 같다. 한 층을 건너뛸 뿐이다
  p.at:=run_pal.pick::int; p.path:=p.path||p.at; p.stage:='in'; p.used:='{}'; p.offer:='{}';
  if p.pow#>>'{lunch,eaten}'='false' and public.run_node(p)->>'kind'='rest' then
   meal:=public.lunch_eat(p);
   p.pow:=case when meal is null then p.pow-'lunch' else jsonb_set(p.pow,'{lunch}',meal) end;
  end if;
  p:=public.run_fit(p,true);
 when 'tapir' then
  -- 같은 무리를 다시 이겨도 사냥 퀘스트에 두 번 세지 않는다
  p.pal_was:=jsonb_build_object('beat',array(select p.at||':'||u.v from unnest(p.used[:p.wins-(was->>'wins')::int]) u(v)));
  p.at:=(was->>'at')::int; p.stage:=was->>'stage'; p.hp:=was->'hp'; p.pow:=was->'pow'; p.items:=was->'items'; p.wins:=(was->>'wins')::int;
  p.path:=array(select v::int from jsonb_array_elements_text(was->'path') with ordinality t(v,i) order by i);
  p.used:=array(select v from jsonb_array_elements_text(was->'used') with ordinality t(v,i) order by i);
  p.offer:=array(select v from jsonb_array_elements_text(was->'offer') with ordinality t(v,i) order by i);
  p.bag:=array(select v from jsonb_array_elements_text(was->'bag') with ordinality t(v,i) order by i);
  p.fight:=null; p.fight_status:=null; p.fight_state:=null; p.fight_moves:='{}';
 else null;
 end case;
 return public.run_save(p,call,case when meal is not null then jsonb_build_object('lunch',meal) end)
  ||jsonb_build_object('rules',public.run_rules(p.pow,p.land,public.run_pack_node(p)));
end $$;

create or replace trigger quest_progress after update of wins,at on public.player_runs for each row
 when ((new.wins>old.wins and not coalesce(new.pal_was->'beat' ? (new.at||':'||new.used[cardinality(new.used)]),false)) or new.at is distinct from old.at)
 execute function public.quest_progress();

revoke all on function public.pal_on(),public.pal_mine(uuid),public.pal_left(public.player_runs,text),public.run_pal_picks(public.player_runs),
 public.run_pal_view(public.player_runs,text[]),public.run_pal_end(uuid,uuid),public.run_pal_new(),public.run_save(public.player_runs,text,jsonb),
 public.run_view(public.player_runs),public.run_fought(public.player_runs,boolean),public.run_pals(),public.run_done(uuid),
 public.run_start(text[],text,boolean,text,boolean,text),public.run_pal(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.run_pals(),public.run_done(uuid),public.run_start(text[],text,boolean,text,boolean,text),public.run_pal(uuid,integer,text) to authenticated;
commit;
