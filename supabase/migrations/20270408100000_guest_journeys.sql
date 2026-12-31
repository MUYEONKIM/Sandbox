-- 랜드마크의 손님
insert into public.content_settings(key,value,min_value,max_value,note)
 values ('run.journeys',0,0,1,'랜드마크의 손님') on conflict(key) do nothing;

create table if not exists public.content_guest_journeys (
 guest text not null, act int check(act between 1 and 4), step int check(step>0),
 kind text not null check(kind in ('fetch','hunt','talk','hand','walk','fight','wait','view')),
 place jsonb not null check(place->>'map' is not null),
 todo text not null, detail jsonb not null check(jsonb_typeof(detail)='object'),
 primary key(guest,act,step),
 foreign key(guest,act) references public.content_guest_acts(guest,seq)
);
alter table public.content_guest_acts add column if not exists journey jsonb;
-- 이미 열려 있던 막은 그대로 둔다. 켠 뒤에 마친 막부터 번호가 맞는다.
alter table public.player_landmark_guests
 add column if not exists journey_act int,
 add column if not exists journey_step int not null default 0,
 add column if not exists journey_started boolean not null default false,
 add column if not exists journey_counts jsonb not null default '{}',
 add column if not exists journey_picks jsonb not null default '{}';

create table if not exists public.player_guest_fights (
 player uuid references public.profiles(id) on delete cascade,
 guest text, act int not null, step int not null,
 fight uuid unique not null, absent text not null, rules jsonb not null, state jsonb not null,
 moves text[] not null default '{}', status text not null check(status in ('on','lost','won')),
 primary key(player,guest)
);
alter table public.content_guest_journeys enable row level security;
alter table public.player_guest_fights enable row level security;
revoke all on public.content_guest_journeys,public.player_guest_fights from public,anon,authenticated;

create or replace function public.journey_current(p public.player_landmark_guests)
returns public.content_guest_journeys language sql stable set search_path='' as $$
 select j from public.content_guest_journeys j
 where j.guest=p.guest and j.act=p.act and p.act=p.journey_act and j.step>p.journey_step
   and not p.act_started and p.met_at is null and public.run_setting('journeys',0)=1
 order by j.step limit 1
$$;

create or replace function public.journey_lines(uid uuid, lines jsonb)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(case when jsonb_typeof(v)='object' then v-'met'-'unmet' else v end order by n),'[]')
 from jsonb_array_elements(lines) with ordinality x(v,n)
 where (not (v ? 'met') or exists(select from public.player_landmark_guests p
    where p.player=uid and p.guest=v->>'met' and p.met_at is not null))
 and (not (v ? 'unmet') or not exists(select from public.player_landmark_guests p
    where p.player=uid and p.guest=v->>'unmet' and p.met_at is not null))
$$;

-- 이미 열려 있던 막은 옛 글을 유지한다.
create or replace function public.journey_act_view(uid uuid,p public.player_landmark_guests,a public.content_guest_acts)
returns public.content_guest_acts language plpgsql stable set search_path='' as $$
begin
 if a.journey is null or public.run_setting('journeys',0)<>1 or
   (p.player is not null and p.journey_act is distinct from p.act and (p.act>0 or p.act_started)) then return a; end if;
 a.hand:=coalesce(a.journey->'hand',a.hand);
 if a.seq=1 and a.journey->>'todo'<>a.todo then
  a.hand:=a.hand||jsonb_build_object('todo',a.todo);
 end if;
 a.todo:=coalesce(a.journey->>'todo',a.todo);
 a.hint:=coalesce(a.hand->>'hint',a.hint);
 a.before:=public.journey_lines(uid,coalesce(a.journey->'before',a.before));
 a.after:=public.journey_lines(uid,coalesce(a.journey->'after',a.after));
 if a.journey ? 'view' then
  a.view:=jsonb_set(a.journey->'view','{lines}',(
   select jsonb_agg(coalesce(v->'글',v->'지문',v) order by n)
   from jsonb_array_elements(public.journey_lines(uid,a.journey#>'{view,lines}')) with ordinality x(v,n)));
 end if;
 return a;
end $$;

create or replace function public.journey_view(p public.player_landmark_guests,j public.content_guest_journeys)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 d jsonb:=j.detail; g jsonb; goals jsonb:='[]'; have int; item_id text; k text;
 hr int:=extract(hour from now() at time zone 'Asia/Seoul');
 opens int:=(d#>>'{slot,0}')::int;
 closes int:=(d#>>'{slot,1}')::int;
 timely boolean:=case when not (d ? 'slot') then true
  when opens>closes then hr>=opens or hr<closes else hr>=opens and hr<closes end;
begin
 for g in select jsonb_array_elements(d->'goals') loop
  item_id:=g->>'id';
  have:=case g->>'kind'
   when 'crop' then (select sum(count)::int from public.farm_stock where player=p.player and crop=item_id and kind in ('blame','normal','praise'))
   when 'food' then (select count from public.food_stock where player=p.player and food=item_id)
   when 'fish' then (select count from public.fish_stock where player=p.player and fish=item_id)
   when 'stash' then (select count from public.stash s where s.player=p.player and s.item=item_id)
   when 'ore' then (select count from public.mine_stock where player=p.player and ore=item_id)
   when 'hunt' then (p.journey_counts->>item_id)::int end;
  goals:=goals||(g||jsonb_build_object('have',coalesce(have,0),'label',case g->>'kind'
   when 'crop' then (select name from public.crops where id=item_id)
   when 'food' then (select name from public.foods where id=item_id)
   when 'fish' then (select name from public.fish_kinds where id=item_id)
   when 'stash' then (select name from public.loot where item=item_id)
   when 'ore' then (select name from public.mine_ores where id=item_id)
   when 'hunt' then (select name from public.content_trip_foes where id=item_id) end));
 end loop;
 foreach k in array array['before','after','wait','lost'] loop
  d:=jsonb_set(d,array[k],public.journey_lines(p.player,d->k));
 end loop;
 if d ? 'view' then
  d:=jsonb_set(d,'{view,lines}',public.journey_lines(p.player,d#>'{view,lines}'));
  if d ? 'shadowUntil' then
   d:=jsonb_set(d,'{view,shadow}',to_jsonb(not exists(select from public.player_landmark_guests h
     where h.player=p.player and h.guest=d->>'shadowUntil' and h.met_at is not null)));
  end if;
 end if;
 d:=d||jsonb_build_object('ready',timely and (goals='[]' or public.quest_ready(goals)));
 return (d-'shadowUntil'-'battle'-'slot'-'deliver')||jsonb_build_object(
  'id',j.guest,'act',j.act,'step',j.step,'place',j.place,'kind',j.kind,'line',j.todo,
  'todo',case when d->>'ready'='true' then coalesce(d->>'deliver',j.todo) else j.todo end,
  'started',p.journey_started,'goals',goals,'time',timely);
end $$;

-- 마을 부탁과 같은 승리 판정으로, 그때 싸운 무리만 센다.
create or replace function public.journey_hunt() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.player_landmark_guests; j public.content_guest_journeys; g jsonb; n int; node jsonb; counts jsonb;
begin
 if public.run_setting('journeys',0)<>1 then return new; end if;
 if tg_table_name='player_treks' then
  if public.trek_setting('on',0)<1 then return new; end if;
  node:=new.road->new.at;
  if node->>'land' is distinct from new.land then return new; end if;
 else
  node:=public.run_pack_node(new);
 end if;
 for p in select h.* from public.player_landmark_guests h join public.content_landmark_guests c on c.id=h.guest
  where h.player=new.player and h.met_at is null and h.act=h.journey_act and public.guest_acts_on(c) for update of h loop
  j:=public.journey_current(p);
  counts:=p.journey_counts;
  for g in select jsonb_array_elements(j.detail->'goals') loop
   if g->>'kind'='hunt' and g->>'region'=new.land then
    select count(*) into n from jsonb_array_elements_text(node->'foes') f where f=g->>'id';
    if n>0 then
     counts:=counts||jsonb_build_object(g->>'id',least((g->>'count')::int,n+coalesce((counts->>(g->>'id'))::int,0)));
    end if;
   end if;
  end loop;
  if counts<>p.journey_counts then
   update public.player_landmark_guests set journey_counts=counts where player=p.player and guest=p.guest;
  end if;
 end loop;
 return new;
exception when others then
 raise warning 'journey_hunt: % (%)',tg_table_name,sqlstate;
 return new;
end $$;
drop trigger if exists journey_hunt on public.player_runs;
create trigger journey_hunt after update of wins on public.player_runs for each row
 when(new.wins>old.wins and new.fight_status='won') execute function public.journey_hunt();
drop trigger if exists journey_hunt on public.player_treks;
create trigger journey_hunt after update of wins on public.player_treks for each row
 when(new.wins>old.wins and new.fight_status='won') execute function public.journey_hunt();

-- 구해다 주는 작물은 등급을 가리지 않는다. 요리(cook_spend)처럼 비난, 일반, 칭찬 차례로 빼고 줄어든 등급마다 한 줄씩 돌려준다.
create or replace function public.quest_crop_take(who uuid,item text,amount int)
returns jsonb language plpgsql set search_path='' as $$
declare r record; rest int:=amount; used int; changes jsonb:='[]';
begin
 if amount is null or amount<=0 then raise exception 'bad amount'; end if;
 for r in select s.kind,s.count from public.farm_stock s
   where s.player=who and s.crop=item and s.kind in ('blame','normal','praise') and s.count>0
   order by case s.kind when 'blame' then 1 when 'normal' then 2 else 3 end for update loop
  used:=least(rest,r.count);
  changes:=changes||public.letter_gift_take(who,jsonb_build_object('kind','crop','item',item,'count',used,'grade',r.kind));
  rest:=rest-used;
  exit when rest=0;
 end loop;
 if rest>0 then raise exception 'not enough'; end if;
 return changes;
end $$;

create or replace function public.journey_take(uid uuid,g jsonb)
returns void language plpgsql set search_path='' as $$
declare amount int:=(g->>'count')::int; item_id text:=g->>'id';
begin
 if amount is null or amount<=0 then raise exception 'bad amount'; end if;
 case g->>'kind'
  when 'hunt' then return;
  when 'fish' then
   update public.fish_stock set count=count-amount where player=uid and fish=item_id and count>=amount;
   if not found then raise exception 'not enough'; end if;
  when 'ore' then
   update public.mine_stock set count=count-amount where player=uid and ore=item_id and count>=amount;
   if not found then raise exception 'not enough'; end if;
  when 'food' then perform public.food_take(uid,item_id,amount);
  when 'crop' then perform public.quest_crop_take(uid,item_id,amount);
  when 'stash' then
   perform public.letter_gift_take(uid,jsonb_build_object('kind','stash','item',item_id,'count',amount));
  else raise exception 'bad kind';
 end case;
end $$;

create or replace function public.journey_advance(uid uuid,j public.content_guest_journeys,choices jsonb)
returns void language plpgsql set search_path='' as $$
begin
 update public.player_landmark_guests set journey_step=j.step,journey_started=false,journey_counts='{}',
  journey_picks=journey_picks||jsonb_build_object(j.act||'.'||j.step,choices)
 where player=uid and guest=j.guest and act=j.act and journey_act=j.act and journey_step<j.step and met_at is null;
 if not found then raise exception 'out of step'; end if;
end $$;

create or replace function public.guest_journey(person text,part int,num int,action text,choices jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); p public.player_landmark_guests; j public.content_guest_journeys;
 here text; v jsonb; g jsonb;
begin
 if action is null or action not in ('read','start','finish') then return null; end if;
 select map into here from public.profiles where id=uid for update;
 select h.* into p from public.player_landmark_guests h join public.content_landmark_guests c on c.id=h.guest
  where h.player=uid and h.guest=person and public.guest_acts_on(c) for update of h;
 j:=public.journey_current(p);
 if j.guest is null or j.act is distinct from part or j.step is distinct from num then return null; end if;
 v:=public.journey_view(p,j);
 if action='read' then return v; end if;
 if j.kind='fight' or not (v->>'ready')::boolean then return null; end if;
 if action='start' then
  if j.kind<>'walk' or here is distinct from j.place->>'map' then return null; end if;
  update public.player_landmark_guests set journey_started=true where player=uid and guest=person;
  return v||'{"started":true}'::jsonb;
 end if;
 if j.kind='walk' then
  if not p.journey_started or here is distinct from j.detail#>>'{end,map}' then return null; end if;
 elsif here is distinct from j.place->>'map' then return null;
 end if;
 if jsonb_typeof(choices) is distinct from 'object' or pg_column_size(choices)>4096 or exists(
   select from jsonb_each(choices) c where jsonb_typeof(c.value)<>'string'
    or not exists(select from jsonb_path_query(v,'$.**."적기"') x where x=to_jsonb(c.key||'='||(c.value#>>'{}'))))
 then return null; end if;
 for g in select jsonb_array_elements(v->'goals') loop perform public.journey_take(uid,g); end loop;
 perform public.journey_advance(uid,j,choices);
 return v;
end $$;

create or replace function public.guest_replay(person text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(public.journey_view(p,j) order by j.act,j.step),'[]')
 from public.player_landmark_guests p join public.content_guest_journeys j on j.guest=p.guest
 join public.content_landmark_guests g on g.id=p.guest
 where p.player=auth.uid() and p.guest=person and p.met_at is not null
 and public.run_setting('journeys',0)=1 and public.guest_acts_on(g)
$$;

create or replace function public.journey_row(f public.player_guest_fights)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',f.fight,'count',cardinality(f.moves),'status',f.status,'state',f.state,'gains','{}'::jsonb)
$$;

-- 판을 만드는 동안만 원정의 자료형을 빌린다. 횟수, 체력, 전리품을 저장하는 길은 타지 않는다.
create or replace function public.journey_battle(uid uuid,j public.content_guest_journeys)
returns public.player_guest_fights language plpgsql set search_path='' as $$
declare
 t public.player_treks; f public.player_guest_fights; b jsonb:=j.detail->'battle';
 node jsonb; roster jsonb; mate jsonb; r jsonb; spare text; power int; charge int;
 scale int; health int; curve jsonb:=b->'curve';
begin
 roster:=public.trek_roster(uid);
 select min(h.hero) into spare from public.content_hero_roster h
 where not h.met and h.hero<>'me' and roster ? h.hero
  and not exists(select from public.content_hero_people c where c.hero=h.hero);
 if spare is null or not roster ? 'me' then raise exception 'missing party'; end if;
 select jsonb_strip_nulls(jsonb_build_object(
  'name',h.name,'level',c.initial,'grade',k.label,'gauge',k.gauge,'hearts',0,
  'gear','{"power":0,"effects":{}}'::jsonb,
  'skills',coalesce((select jsonb_agg(m.id order by a.n)
    from jsonb_array_elements_text(b->'skills') with ordinality a(name,n)
    join public.content_hero_moves m on m.hero=j.guest and m.name=a.name and m.pos<=8),
    (select jsonb_agg(m.id order by m.pos) from public.content_hero_moves m where m.hero=j.guest and m.pos<=4)),
  'special',(select m.id from public.content_hero_moves m where m.hero=j.guest and m.act='special'),
  'traits',(select jsonb_agg(m.id order by m.pos) from public.content_hero_moves m
    where m.hero=j.guest and m.act='trait' and m.grade<=c.initial)))
 into strict mate from public.content_hero_roster c join public.content_trip_heroes h on h.id=c.hero
 join public.content_hero_ranks k on k.grade=c.initial where c.hero=j.guest;
 if jsonb_array_length(mate->'skills')<>jsonb_array_length(b->'skills') then raise exception 'missing skill'; end if;
 t.player:=uid; t.id:=gen_random_uuid(); t.front:=array[j.guest];
 t.team:=jsonb_build_array(public.trek_mate('me'),public.trek_mate(j.guest));
 t.bag:='{}'; t.items:='{}'; t.hp:='{}'; t.offer:='[]'; t.at:=0;
 t.pow0:=public.trek_snapshot(uid,jsonb_build_object('me',roster->'me',spare,roster->spare,j.guest,mate));
 select distinct x.region into strict t.land from jsonb_array_elements_text(b->'foes') a(id)
 join public.content_trip_foes x on x.id=a.id;
 node:=jsonb_build_object('kind','fight','floor',1,'foes',b->'foes');
 t.road:=jsonb_build_array(node);
 r:=public.trek_rules(t,node);
 -- 다음 판이 없으므로 끝난 뒤 쓰러진 자리의 체력을 다시 채우지 않는다.
 r:=jsonb_set(r,'{cfg,revive}','0');
 -- 한 판에 필요한 힘만 맞춘다. 지역의 층별 효과는 가져오지 않는다.
 -- 두 기준점 사이에서 공격과 체력을 따로 조절한다. 기준점 밖에서도 같은 기울기를 따른다.
 scale:=((t.pow0#>>'{me,atk}')::int+(t.pow0#>>'{me,hp}')::int)/2;
 power:=scale;
 if curve is not null then
  power:=greatest(1,round((curve->>0)::numeric+((curve->>2)::numeric-(curve->>0)::numeric)*(scale-100)/22)::int);
  health:=greatest(1,round((curve->>1)::numeric+((curve->>3)::numeric-(curve->>1)::numeric)*(scale-100)/22)::int);
  r:=jsonb_set(r,'{foes}',(select jsonb_object_agg(x.key,
   x.value||jsonb_build_object('hp',greatest(1,round((x.value->>'hp')::numeric*health/power)::int))
   ||coalesce(b->'patterns'->x.key,'{}')) from jsonb_each(r->'foes') x));
 end if;
 r:=jsonb_set(r,'{steps,0}',jsonb_build_object('always',jsonb_build_array('fight'),'one_of','[]'::jsonb,'early',power));
 t:=public.trek_fit(t,r);
 f.player:=uid; f.guest:=j.guest; f.act:=j.act; f.step:=j.step; f.fight:=t.id;
 f.absent:=spare; f.rules:=r; f.status:='on'; f.moves:='{}';
 f.state:=public.trek_fight(t,r,1+floor(random()*2147483645)::bigint);
 charge:=floor((mate->>'gauge')::int*(b->>'charge')::numeric);
 if charge>0 then
  f.state:=jsonb_set(f.state,array['fight','fx',j.guest,'gauge'],to_jsonb(charge));
 end if;
 return f;
end $$;

create or replace function public.guest_fight(person text,part int,num int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); here text; p public.player_landmark_guests; j public.content_guest_journeys; f public.player_guest_fights;
begin
 select map into here from public.profiles where id=uid for update;
 select h.* into p from public.player_landmark_guests h join public.content_landmark_guests c on c.id=h.guest
  where h.player=uid and h.guest=person and public.guest_acts_on(c) for update of h;
 j:=public.journey_current(p);
 if j.kind is distinct from 'fight' or j.act is distinct from part or j.step is distinct from num
  or here is distinct from j.place->>'map' then return null; end if;
 select * into f from public.player_guest_fights where player=uid and guest=person for update;
 if not found or f.act<>part or f.step<>num or f.status<>'on' then
  if not (public.journey_view(p,j)->>'ready')::boolean then return null; end if;
  f:=public.journey_battle(uid,j);
  insert into public.player_guest_fights select f.* on conflict(player,guest) do update
   set act=excluded.act,step=excluded.step,fight=excluded.fight,absent=excluded.absent,rules=excluded.rules,
       state=excluded.state,moves=excluded.moves,status=excluded.status;
 end if;
 return jsonb_build_object('row',public.journey_row(f),'rules',f.rules,'absent',f.absent,
  'land',(select region from public.content_trip_foes where id=j.detail#>>'{battle,foes,0}'));
end $$;

create or replace function public.guest_moves(fight uuid,after int,picks text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); here text; p public.player_landmark_guests; f public.player_guest_fights;
 j public.content_guest_journeys; had int; known text[]; more text[];
begin
 if public.run_setting('journeys',0)<>1 or after is null or after<0 or array_ndims(picks) is distinct from 1
  or cardinality(picks)>80 or exists(select from unnest(picks) x where x is null or length(x)>48) then return null; end if;
 select map into here from public.profiles where id=uid for update;
 select h.* into p from public.player_landmark_guests h join public.content_landmark_guests c on c.id=h.guest
  join public.player_guest_fights x on x.player=h.player and x.guest=h.guest
  where h.player=uid and x.fight=guest_moves.fight and public.guest_acts_on(c) for update of h;
 if not found then return null; end if;
 select * into strict f from public.player_guest_fights x where x.player=uid and x.fight=guest_moves.fight for update;
 picks:=array(select x from unnest(picks) x);
 had:=cardinality(f.moves);
 if after>had then return null; end if;
 known:=f.moves[after+1:after+cardinality(picks)];
 if picks[1:cardinality(known)] is distinct from known then return null; end if;
 more:=picks[cardinality(known)+1:];
 if cardinality(more)=0 then return public.journey_row(f); end if;
 j:=public.journey_current(p);
 if f.status<>'on' or j.kind is distinct from 'fight' or j.act<>f.act or j.step<>f.step
  or j.place->>'map' is distinct from here or had+cardinality(more)>2000 then return null; end if;
 f.state:=public.trip_play(f.rules,f.state,more);
 f.moves:=f.moves||more;
 if f.state->>'phase'='end' then
  f.status:=case when (f.state->>'won')::boolean then 'won' else 'lost' end;
  if f.status='won' then perform public.journey_advance(uid,j,'{}'); end if;
 end if;
 update public.player_guest_fights x set moves=f.moves,state=f.state,status=f.status where x.fight=f.fight;
 return public.journey_row(f);
end $$;

create or replace function public.guest_chapters(person text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); g public.content_landmark_guests; a public.content_guest_acts;
 pages jsonb:='[]'; joined jsonb;
begin
 if public.run_setting('journeys',0)<>1 then return pages; end if;
 select c.* into g from public.content_landmark_guests c join public.player_landmark_guests h on h.guest=c.id
  where h.player=uid and h.met_at is not null and h.guest=person and public.guest_acts_on(c);
 if not found then return pages; end if;
 select jsonb_build_object('id',t.id,'name',t.name,'level',k.grade,'grade',k.label) into joined
  from public.content_hero_roster r join public.content_trip_heroes t on t.id=r.hero
  join public.content_hero_ranks k on k.grade=r.initial where r.hero=person;
 for a in select x.* from public.content_guest_acts x where x.guest=person and x.enabled order by x.seq loop
  a:=public.journey_act_view(uid,null,a);
  pages:=pages||jsonb_build_object('id',person,'state','act','site',g.place,'room',a.room,'todo',a.todo,
   'seq',a.seq,'stand',a.stand,'clear',a.clear,'hint',a.hint,'hand',a.hand,'before',a.before,'after',a.after);
  if a.seq=5 then
   pages:=jsonb_set(pages,'{-1}',(pages->-1)||jsonb_build_object('view',a.view,'join',joined));
  end if;
 end loop;
 return pages;
end $$;

-- PATCH
do $patch$
declare id regprocedure:='public.guest_act(text,integer,boolean,jsonb)'::regprocedure; src text; def text;
begin
 select prosrc,pg_get_functiondef(oid) into strict src,def from pg_proc where oid=id;
 if md5(src)='e2546d027a22dcee0fcf55744f5931b2' then return; end if;
 if md5(src)<>'4b7c299eace4a8b06eb3ca748bd07fd0' then raise exception 'unexpected body: %',id; end if;
 def:=replace(def,$old$ story:=case when finish$old$,$new$ if (public.journey_current(p)).guest is not null then return false; end if;
 a:=public.journey_act_view(me,p,a);
 story:=case when finish$new$);
 def:=replace(def,$old$act_started=not finish,$old$,$new$act_started=not finish,
   journey_act=case when public.run_setting('journeys',0)=1
    and exists(select from public.content_guest_journeys j where j.guest=person)
    then case when finish then part when part=1 and not coalesce(p.act_started,false) then 0 else p.journey_act end end,
   journey_step=0,journey_counts='{}',journey_started=false,$new$);
 execute def;
 if (select md5(prosrc) from pg_proc where oid=id)<>'e2546d027a22dcee0fcf55744f5931b2' then raise exception 'patch failed: %',id; end if;
end $patch$;
do $patch$
declare id regprocedure:='public.landmark_visit(text,integer)'::regprocedure; src text; def text;
begin
 select prosrc,pg_get_functiondef(oid) into strict src,def from pg_proc where oid=id;
 if md5(src)='c71f6f5d990abccf738e952b37325fdf' then return; end if;
 if md5(src)<>'861b0729b129031bf3914e1eaab6fb27' then raise exception 'unexpected body: %',id; end if;
 def:=replace(def,$old$    if a.room=v_room then$old$,$new$    a:=public.journey_act_view(v_me,p_act,a);
    if (public.journey_current(p_act)).guest is not null then
      v_found:=null;
    elsif a.room=v_room then$new$);
 execute def;
 if (select md5(prosrc) from pg_proc where oid=id)<>'c71f6f5d990abccf738e952b37325fdf' then raise exception 'patch failed: %',id; end if;
end $patch$;
do $patch$
declare id regprocedure:='public.guest_todos()'::regprocedure; src text; def text;
begin
 select prosrc,pg_get_functiondef(oid) into strict src,def from pg_proc where oid=id;
 if md5(src)='9b6d1fb78d0fb5d3b305ea09edd45e3d' then return; end if;
 if md5(src)<>'be6a3e586c1f7a2ace55327645dfd9e2' then raise exception 'unexpected body: %',id; end if;
 def:=replace(def,$old$e.title||' · '||a.todo order by g.sort$old$,$new$case when j.guest is null then to_jsonb(e.title||' · '||(public.journey_act_view(p.player,p,a)).todo)
   else public.journey_view(p,j) end order by g.sort$new$);
 def:=replace(def,$old$ where p.player=auth.uid()$old$,$new$ left join lateral public.journey_current(p) j on true
 where p.player=auth.uid()$new$);
 execute def;
 if (select md5(prosrc) from pg_proc where oid=id)<>'9b6d1fb78d0fb5d3b305ea09edd45e3d' then raise exception 'patch failed: %',id; end if;
end $patch$;
revoke all on function public.journey_current(public.player_landmark_guests) from public,anon,authenticated;
revoke all on function public.journey_lines(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.journey_act_view(uuid,public.player_landmark_guests,public.content_guest_acts) from public,anon,authenticated;
revoke all on function public.journey_view(public.player_landmark_guests,public.content_guest_journeys) from public,anon,authenticated;
revoke all on function public.journey_hunt() from public,anon,authenticated;
revoke all on function public.quest_crop_take(uuid,text,int) from public,anon,authenticated;
revoke all on function public.journey_take(uuid,jsonb) from public,anon,authenticated;
revoke all on function public.journey_advance(uuid,public.content_guest_journeys,jsonb) from public,anon,authenticated;
revoke all on function public.guest_journey(text,int,int,text,jsonb) from public,anon,authenticated;
grant execute on function public.guest_journey(text,int,int,text,jsonb) to authenticated;
revoke all on function public.guest_replay(text) from public,anon,authenticated;
grant execute on function public.guest_replay(text) to authenticated;
revoke all on function public.journey_row(public.player_guest_fights) from public,anon,authenticated;
revoke all on function public.journey_battle(uuid,public.content_guest_journeys) from public,anon,authenticated;
revoke all on function public.guest_fight(text,int,int) from public,anon,authenticated;
grant execute on function public.guest_fight(text,int,int) to authenticated;
revoke all on function public.guest_moves(uuid,int,text[]) from public,anon,authenticated;
grant execute on function public.guest_moves(uuid,int,text[]) to authenticated;
revoke all on function public.guest_chapters(text) from public,anon,authenticated;
grant execute on function public.guest_chapters(text) to authenticated;
