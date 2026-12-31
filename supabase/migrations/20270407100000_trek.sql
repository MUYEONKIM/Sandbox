-- 깊은 원정 시험판. 기존 원정과 진행 기록을 따로 둔다.
create table if not exists public.player_treks (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references public.profiles (id) on delete cascade,
  seed bigint not null,
  status text not null default 'on' check (status in ('on','won','lost','quit')),
  stage text not null default 'start' check (stage in ('start','road','fight','gift','rest','odd','lord','end')),
  step integer not null default 0,
  land text not null references public.content_plain_regions (id),
  road jsonb not null,                       -- both lands in one array; a stop's id is its index
  at integer,                                -- null at the start of each land
  path integer[] not null default '{}',      -- both lands
  team jsonb not null,                       -- [{"id":"me","tier":1,"fork":null,"wins":0},…] me first
  front text[] not null default '{}',        -- up to two, id order
  hp jsonb not null,                         -- {"me":{"hp":44,"max":44},"smith":{…,"poison":2}} everyone in the team
  pow0 jsonb not null,                       -- frozen strength and loadout of every companion owned at the start (2–6 KB)
  bag text[] not null default '{}',          -- general items only; forks come from team
  items jsonb not null default '{}',         -- salve, candy
  offer jsonb not null default '[]',         -- the cards as sent
  rolled text[] not null default '{}',       -- lands whose reroll is used
  fight uuid,
  fight_status text check (fight_status in ('on','won','lost')),
  fight_first jsonb,                         -- first state, for the bars
  fight_state jsonb,
  fight_moves text[] not null default '{}',
  tally jsonb not null default '{}',         -- {"plain":{"smith":4,"chef":3},"forest":{…}} fights won while in the team
  lords jsonb not null default '{}',         -- {"plain":["smith","chef"]} who was in the team when it fell
  marks jsonb not null default '{}',         -- goal marks of this run: {"smith":{"finish":1,"fell":["plain"]}}
  joined text[] not null default '{}',
  wins integer not null default 0,
  turns integer not null default 0,
  ms bigint not null default 0,
  got jsonb,                                 -- the settled result (TrekEnd without gear); null while on
  seen boolean not null default false,
  last jsonb,                                -- {"call":"take:h:smith","more":{…}}
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  ended_at timestamptz,
  check ((status = 'on') = (ended_at is null)),
  check ((status = 'on') = (got is null))
);
create unique index if not exists player_treks_on on public.player_treks (player) where status = 'on';
create unique index if not exists player_treks_fight on public.player_treks (fight) where fight is not null;
create index if not exists player_treks_last on public.player_treks (player, created_at desc);

create table if not exists public.player_trek_book (     -- records
  player uuid primary key references public.profiles (id) on delete cascade,
  wins integer not null default 0, land text not null default 'plain', floor integer not null default 0,
  runs integer not null default 0, updated_at timestamptz not null default now());

create table if not exists public.player_trek_goals (    -- one open goal per companion
  player uuid not null references public.profiles (id) on delete cascade, hero text not null,
  seq integer not null default 1, n integer not null default 0, primary key (player, hero));

create table if not exists public.player_trek_meets (    -- meeting bars
  player uuid not null references public.profiles (id) on delete cascade, land text not null,
  n integer not null default 0, primary key (player, land));

create table if not exists public.content_trek_stops (   -- the road
  land text not null, stop integer not null check (stop between 1 and 7),   -- 7 is the lord
  always text[] not null, pool text[] not null default '{}', three_pct integer not null default 50,
  part integer not null default 100, hp integer not null default 100,       -- fight and lord
  elite_part integer not null default 100, elite_hp integer not null default 100, primary key (land, stop));

create table if not exists public.content_trek_goals (
  id text primary key, seq integer not null unique, kind text not null check (kind in ('wins','tier','lord','finish','stand')),
  need integer not null, text text not null, shards integer not null default 5, enabled boolean not null default true);

alter table public.player_treks enable row level security;
alter table public.player_trek_book enable row level security;
alter table public.player_trek_goals enable row level security;
alter table public.player_trek_meets enable row level security;
alter table public.content_trek_stops enable row level security;
alter table public.content_trek_goals enable row level security;
revoke all on public.player_treks, public.player_trek_book, public.player_trek_goals,
 public.player_trek_meets, public.content_trek_stops, public.content_trek_goals from public, anon, authenticated;

insert into public.content_settings(key,value,min_value,max_value,note) values
 ('trek.on',0,0,1,'깊은 원정 시험판'),
 ('trek.start',1,1,2,'처음 고르는 동료 수'),
 ('trek.max',4,2,4,'동료 수 상한'),
 ('trek.eager',3,2,5,'별 카드가 꼭 나오는 팀 크기'),
 ('trek.w_hero',30,0,100,'동료 카드 가중치'),
 ('trek.w_tier',60,0,100,'별 카드 가중치'),
 ('trek.w_item',22,0,100,'물건 카드 가중치'),
 ('trek.tier2_pct',100,100,200,'별 둘 힘(%)'),
 ('trek.tier3_pct',130,100,200,'별 셋 힘(%)'),
 ('trek.bench_heal',15,0,100,'쉬는 사람 회복(%)'),
 ('trek.rest',40,0,100,'쉼터 회복(%)'),
 ('trek.on_heal',40,0,100,'다음 지역 회복(%)'),
 ('trek.shard_fights',3,1,10,'조각 하나당 승리 수'),
 ('trek.shard_lord',1,0,5,'군주마다 받는 조각'),
 ('trek.fall_pct',50,0,100,'쓰러진 지역의 몫(%)'),
 ('trek.meet_fights',12,1,50,'만남까지 승리 수'),
 ('trek.chest_gear',33,0,100,'보물에 장비가 있을 비율(%)'),
 ('trek.town_gain',40,0,400,'마을 힘 증가폭'),
 ('trek.town_span',400,1,2000,'마을 힘 구간'),
 ('trek.follow',100,0,100,'적이 따라오는 비율(%)')
on conflict(key) do nothing;

create or replace function public.trek_setting(name text, fallback integer)
returns integer language sql stable set search_path='' as $$
 select coalesce((select floor(s.value)::int from public.content_settings s where s.key='trek.'||name and s.enabled),fallback);
$$;

create or replace function public.trek_me()
returns uuid language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'not signed in'; end if;
 if public.trek_setting('on',0)<1 then raise exception 'off'; end if;
 return auth.uid();
end $$;

create or replace function public.trek_row(p public.player_treks)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',p.fight,'count',cardinality(p.fight_moves),'status',p.fight_status,'state',p.fight_state,'gains','{}'::jsonb);
$$;

create or replace function public.trek_enter(run uuid, step integer, action jsonb)
returns public.player_treks language plpgsql set search_path='' as $$
declare uid uuid:=public.trek_me(); p public.player_treks;
begin
 select * into p from public.player_treks t where t.player=uid and t.id=run for update;
 if not found then raise exception 'no run'; end if;
 if p.step-1=step and p.last->'call'=action then return p; end if;
 if p.status<>'on' then raise exception 'run over'; end if;
 if p.step is distinct from step then raise exception 'out of step'; end if;
 return p;
end $$;

create or replace function public.trek_next(p public.player_treks)
returns jsonb language sql immutable set search_path='' as $$
 select case when p.stage<>'road' then '[]'::jsonb when p.at is not null then p.road->p.at->'to'
 else (select jsonb_agg(n->'id' order by (n->>'id')::int) from jsonb_array_elements(p.road) n
       where n->>'land'=p.land and n->>'floor'='1') end;
$$;

create or replace function public.trek_best(uid uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('wins',b.wins,'floor',b.floor,'land',b.land) from public.player_trek_book b where b.player=uid;
$$;


-- 만남 기록은 지역별로 쌓는다. 이미 만난 사람은 보이지 않는다.
create or replace function public.trek_bars(uid uuid)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('land',h.region,'who',h.hero,'was',coalesce(m.n,0),'n',coalesce(m.n,0),
  'need',public.trek_setting('meet_fights',12)) order by h.region desc),'[]')
 from public.content_hero_people h left join public.player_trek_meets m on m.player=uid and m.land=h.region
 where public.run_setting('people',0)=1 and h.region in ('plain','forest') and not exists(select from public.player_heroes x where x.player=uid and x.hero=h.hero);
$$;

create or replace function public.trek_goal_seq(who text, turn_no int)
returns int language sql stable set search_path='' as $$
 with goals as (select array_agg(seq order by seq) ids from public.content_trek_goals where enabled),
 roster as (select hero,row_number() over(order by h.sort,h.id)::int pos from public.content_hero_roster r
  join public.content_trip_heroes h on h.id=r.hero where hero<>'me')
 select ids[1+(pos+turn_no-2)%nullif(cardinality(ids),0)] from roster,goals where hero=who;
$$;

create or replace function public.trek_owned(uid uuid, roster jsonb)
returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_object_agg(h.id,jsonb_build_object('name',coalesce(r.v->>'name',h.name),
   'grade',r.v->'grade','shards',r.v->'shards','cost',r.v->'cost',
   'goal',case when g.id is not null then jsonb_build_object('id',g.id,'n',coalesce(m.n,0),
      'text',g.text,'need',g.need,'shards',g.shards) end)),'{}')
 from jsonb_each(roster) r(k,v) join public.content_trip_heroes h on h.id=r.k
 left join public.player_trek_goals m on m.player=uid and m.hero=r.k
 left join public.content_trek_goals g on g.seq=public.trek_goal_seq(h.id,coalesce(m.seq,1)) and g.enabled
 where r.k<>'me';
$$;

create or replace function public.trek_heal(hp jsonb, pct integer, skip_ids text[] default '{}')
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_object_agg(k,case when k=any(skip_ids) then v else (v-'poison')||jsonb_build_object('hp',
    least((v->>'max')::int,(v->>'hp')::int+((v->>'max')::int*pct+50)/100)) end)
 from jsonb_each(hp) x(k,v);
$$;

create or replace function public.trek_drop(p public.player_treks)
returns jsonb language plpgsql set search_path='' as $$
declare q public.player_runs;
begin
 q.id:=p.id; q.land:=p.land; q.road:=p.road; q.at:=p.at; q.player:=p.player; q.fight_status:=p.fight_status;
 if p.road->p.at->>'kind'='chest' then
  if random()*100>=public.trek_setting('chest_gear',33) then return null; end if;
  q.used:=array['trek'];
  q.road:=jsonb_set(q.road,array[p.at::text,'gearChest'],'"trek"');
  return public.gear_drop(q,'chest:trek');
 end if;
 return public.gear_drop(q,'moves');
end $$;


create or replace function public.trek_road(previous jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 z public.content_trek_stops; options text[]; picks text[]; k text; i int; f int;
 road jsonb:='[]'; node jsonb; enemies text[]; event_id text; lo int; hi int;
begin
 for z in select * from public.content_trek_stops order by land desc,stop loop
  f:=case when z.stop=7 then 8 else z.stop end;
  options:=array(select x from unnest(z.pool) x where x<>all(z.always) order by random());
  picks:=z.always||options[1:greatest(0,2+(random()*100<z.three_pct)::int-cardinality(z.always))];
  picks:=array(select x from unnest(picks) x order by random());
  lo:=jsonb_array_length(road);
  hi:=lo+cardinality(picks);
  for i in 1..cardinality(picks) loop
   k:=picks[i];
   node:=jsonb_build_object('id',lo+i-1,'land',z.land,'floor',f,'col',i-1,'kind',k,'map','','to','[]'::jsonb);
   if k in ('fight','elite','boss') then
    select x.foes into strict enemies from public.content_run_packs x
     where x.enabled and x.region=z.land and x.kind=k and (k<>'fight' or f between x.low and x.high)
     order by exists(select from jsonb_array_elements(road) n where n->>'land'=z.land and n->'foes'=to_jsonb(x.foes)),
      -- 강적이 둘 다 나왔어도 첫 강적만큼은 바뀐다.
      case when k='elite' then to_jsonb(x.foes)=(select n->'foes' from jsonb_array_elements(previous) n
        where n->>'land'=z.land and n->>'kind'='elite' order by (n->>'id')::int limit 1)
       else exists(select from jsonb_array_elements(previous) n where n->>'land'=z.land and n->'foes'=to_jsonb(x.foes)) end,
      random() limit 1;
    node:=node||jsonb_build_object('foes',enemies,'part',case when k='elite' then z.elite_part else z.part end,
     'hp',case when k='elite' then z.elite_hp else z.hp end);
   elsif k='odd' then
    select x.id into strict event_id from public.content_trip_events x
     where x.enabled and x.region in (z.land,'plain') order by x.region<>z.land,
      exists(select from jsonb_array_elements(previous) n where n->>'land'=z.land and n->>'event'=x.id),random() limit 1;
    node:=node||jsonb_build_object('event',event_id);
   end if;
   road:=road||jsonb_build_array(node);
  end loop;
 end loop;
 with stops as (select n,n->>'land' land,(n->>'floor')::int f,(n->>'id')::int id from jsonb_array_elements(road) n),
 links as (select land,stops.f,jsonb_agg(id order by id) ids from stops group by land,stops.f)
 select jsonb_agg(s.n||jsonb_build_object('to',coalesce(l.ids,'[]')) order by s.id) into road
 from stops s left join links l on l.land=s.land and l.f=case when s.f=6 then 8 else s.f+1 end;
 return road;
end $$;

create or replace function public.trek_road()
returns jsonb language sql set search_path='' as $$
 select public.trek_road('[]'::jsonb);
$$;

create or replace function public.trek_mate(who text)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',who,'tier',1,'fork',null,'wins',0);
$$;

create or replace function public.trek_fit(p public.player_treks, r jsonb)
returns public.player_treks language plpgsql immutable set search_path='' as $$
declare extra int; k text; top int; h jsonb;
begin
 select coalesce(sum((g#>>'{patch,max_hp}')::int),0) into extra from jsonb_array_elements(r->'gifts') g
 where g->>'skill' is null and g->>'id'=any(p.bag);
 for k in select m->>'id' from jsonb_array_elements(p.team) m loop
  top:=(r#>>array['heroes',k,'hp'])::int+extra;
  h:=p.hp->k;
  p.hp:=jsonb_set(p.hp,array[k],coalesce(h,'{}')||jsonb_build_object('max',top,
   'hp',least(top,greatest(1,coalesce((h->>'hp')::int+top-(h->>'max')::int,top)))));
 end loop;
 return p;
end $$;

create or replace function public.trek_pct(team jsonb, who text) returns integer language sql stable set search_path to '' as $$
  select case (select (t.v->>'tier')::integer from jsonb_array_elements(team) t(v) where t.v->>'id' = who)
    when 3 then public.trek_setting('tier3_pct', 130) when 2 then public.trek_setting('tier2_pct', 100) else 100 end $$;

-- the hidden third seat: only while exactly one companion fights
create or replace function public.trek_seat(p public.player_treks) returns text language sql stable set search_path to '' as $$
  select min(k.id) from jsonb_object_keys(p.pow0->'loadout') k(id)
  where cardinality(p.front) = 1 and k.id <> 'me' and not exists (select from jsonb_array_elements(p.team) t(v) where t.v->>'id' = k.id) $$;

create or replace function public.trek_two(p public.player_treks) returns text[] language sql stable set search_path to '' as $$
  select array(select x.id from unnest(p.front || public.trek_seat(p)) x(id) where x.id is not null order by 1) $$;

-- items, and the forks of those who fight
create or replace function public.trek_bag(p public.player_treks) returns text[] language sql stable set search_path to '' as $$
  select p.bag || array(select case when (t.v->>'tier')::integer = 3 then 'r_' else 'u_' end || (t.v->>'fork') from jsonb_array_elements(p.team) t(v)
    where t.v->>'fork' is not null and (t.v->>'id' = 'me' or t.v->>'id' = any (p.front)) order by t.v->>'id') $$;

create or replace function public.trek_pow(p public.player_treks, who text[]) returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object('forks', 3, 'might', 100,
      'loadout', (select jsonb_object_agg(l.key, l.value) from jsonb_each(p.pow0->'loadout') l where l.key = any (who)))
    || (select jsonb_object_agg(w.id, jsonb_build_object(
        'atk', ((p.pow0#>>array[w.id, 'atk'])::integer * public.trek_pct(p.team, w.id) + 50) / 100,
        'hp',  ((p.pow0#>>array[w.id, 'hp'])::integer * public.trek_pct(p.team, w.id) + 50) / 100)) from unnest(who) w(id))
    || coalesce((select jsonb_build_object('pair', v) from jsonb_array_elements(p.pow0->'pairs') v
        where cardinality(p.front) = 2 and v->'who' @> to_jsonb(p.front) limit 1), '{}') $$;

create or replace function public.trek_rules(p public.player_treks, node jsonb) returns jsonb language plpgsql stable set search_path to '' as $$
declare
  seat text := public.trek_seat(p);
  who text[] := array(select distinct x.id from (
      select t.v->>'id' as id from jsonb_array_elements(p.team) t(v)
      union all select c.v->>'who' from jsonb_array_elements(p.offer) c(v) where c.v ? 'who'
      union all select seat) x where x.id is not null order by 1);
  mean integer;
  r jsonb;
begin
  if node ? 'foes' then
    select avg(((p.pow0#>>array[k.id, 'atk'])::integer + (p.pow0#>>array[k.id, 'hp'])::integer) / 2)::integer into mean from jsonb_object_keys(p.pow0->'loadout') k(id);
    node := node || jsonb_build_object('part', (coalesce((node->>'part')::integer, 100) * (100 + greatest(0, mean - 100) * public.trek_setting('follow', 100) / 100) + 50) / 100);
  end if;
  r := public.run_rules(public.trek_pow(p, who), p.land, node);
  -- run_rules also returns everyone outside the loadout, with hp null
  r := jsonb_set(r, '{heroes}', (select jsonb_object_agg(h.key, h.value) from jsonb_each(r->'heroes') h where h.key = any (who)));
  if seat is not null then
    r := jsonb_set(r, array['heroes', seat, 'perks'], '{}') #- array['heroes', seat, 'special'] #- array['gear', seat];
  end if;
  if node ? 'foes' and coalesce((node->>'hp')::integer, 100) <> 100 then
    r := jsonb_set(r, '{foes}', (select jsonb_object_agg(f.key, f.value || jsonb_build_object('hp', ((f.value->>'hp')::integer * (node->>'hp')::integer + 50) / 100)) from jsonb_each(r->'foes') f));
  end if;
  return r;
end $$;

create or replace function public.trek_town(v integer) returns integer language sql stable set search_path to '' as $$
  select 100 + least(g, (greatest(0, v - 100) * g + s / 2) / s)
  from (select public.trek_setting('town_gain', 40) as g, public.trek_setting('town_span', 400) as s) q $$;

create or replace function public.trek_power(atk integer, hp integer, loadout jsonb) returns jsonb language sql stable set search_path to '' as $$
  with m as (select public.trek_town(trek_power.atk) as atk, public.trek_town(trek_power.hp) as hp)
  select jsonb_build_object('loadout', trek_power.loadout, 'might', 100, 'me', jsonb_build_object('atk', m.atk, 'hp', m.hp))
    || coalesce((select jsonb_object_agg(q.key, jsonb_build_object(
        'atk', ((100 + (m.atk - 100) * c.share / 100 + c.heart * coalesce((q.value->>'hearts')::integer, 0)) * (100 + 4 * (q.value->>'level')::integer) + 50) / 100,
        'hp',  ((100 + (m.hp  - 100) * c.share / 100 + c.heart * coalesce((q.value->>'hearts')::integer, 0)) * (100 + 4 * (q.value->>'level')::integer) + 50) / 100))
      from jsonb_each(trek_power.loadout) q, (select public.plain_setting('share', 60) as share, public.plain_setting('heart', 5) as heart) c where q.key <> 'me'), '{}')
  from m $$;

create or replace function public.trek_fight(p public.player_treks,r jsonb,dice bigint)
returns jsonb language plpgsql stable set search_path='' as $$
declare q public.player_runs; absent text:=public.trek_seat(p);
begin
 q.id:=p.id; q.player:=p.player; q.land:=p.land; q.road:=p.road; q.at:=p.at; q.hp:=p.hp;
 q.party:=p.front; q.bag:=public.trek_bag(p); q.items:=p.items; q.used:='{}';
 if absent is not null then
  q.party:=array(select x from unnest(p.front||absent) x order by x);
  q.hp:=q.hp||jsonb_build_object(absent,jsonb_build_object('hp',0,'max',r->'heroes'->absent->'hp'));
 end if;
 return public.run_fight(q,r,dice,null);
end $$;

-- 미리 보기와 실제 선택에서 같은 갈래를 적용한다.
create or replace function public.trek_upgrade(team jsonb,card jsonb)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_agg(case when m->>'id'=card->>'who' then m||jsonb_build_object('tier',card->'tier','fork',substr(card->>'gift',3))
  else m end order by i) from jsonb_array_elements(team) with ordinality x(m,i);
$$;

-- 체력 물건은 나의 힘에 따라 달라진다. 기술과 물건도 각각 반올림하므로 합계에 비율을 곱하지 않는다.
create or replace function public.trek_preview(p public.player_treks,card jsonb,r jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 who text:=card->>'who';
 before_pow jsonb:=public.trek_pow(p,array[who])->who;
 after_pow jsonb;
begin
 p.team:=public.trek_upgrade(p.team,card);
 after_pow:=public.trek_pow(p,array[who])->who;
 if r is null or before_pow<>after_pow then r:=public.trek_rules(p,null); end if;
 p:=public.trek_fit(p,r);
 return card||jsonb_build_object(
  'atk',jsonb_build_array(before_pow->'atk',after_pow->'atk'),
  'hp',jsonb_build_array(before_pow->'hp',after_pow->'hp'),
  'after',jsonb_build_object('hp',p.hp->who->'hp','max',p.hp->who->'max','hero',r->'heroes'->who,
   'skills',(select jsonb_object_agg(k,v) from jsonb_each(r->'skills') s(k,v) where v->>'who'=who),
   'gifts',(select jsonb_agg(g) from jsonb_array_elements(r->'gifts') g where g->>'id'=card->>'gift' or g->>'id'=any(p.bag)),
   'gear',case when r->'gear' ? who then jsonb_build_object(who,r->'gear'->who) else '{}'::jsonb end));
end $$;

-- 후보를 종류마다 섞은 뒤 사람별로 한 장씩만 뽑는다.
create or replace function public.trek_bonus(p public.player_treks,k text)
returns int language plpgsql stable set search_path='' as $$
declare q public.player_runs;
begin
 q.pow:=p.pow0; q.party:=p.front;
 return public.gear_bonus(q,k);
end $$;

create or replace function public.trek_offer(p public.player_treks, mode text)
returns jsonb language plpgsql set search_path='' as $$
declare
 r jsonb:=public.trek_rules(p,null); prior jsonb:=p.pow0->'prior'; priority jsonb;
 crew text[]:=array(select m->>'id' from jsonb_array_elements(p.team) m);
 old_ids text[]:=array(select m->>'id' from jsonb_array_elements(p.offer) m);
 fine boolean:=mode in ('elite','chest'); burn boolean; mark boolean;
 cards jsonb:='[]'; picked jsonb:='[]'; preferred text; card jsonb; i int;
 weights jsonb:=jsonb_build_object('hero',public.trek_setting('w_hero',30),'tier',public.trek_setting('w_tier',60),'item',public.trek_setting('w_item',22));
begin
 if mode not in ('rest','chest','odd') and cardinality(crew)<=public.trek_setting('max',4) then
  select coalesce(jsonb_agg(jsonb_build_object('kind','hero','id','h:'||k,'who',k)),'[]') into cards
   from jsonb_object_keys(p.pow0->'loadout') k where k<>all(crew) and (mode='start' or k is distinct from public.trek_seat(p));
 end if;
 if mode not in ('start','chest','odd') then
  select cards||coalesce(jsonb_agg(jsonb_build_object('kind','tier','id','t:'||who||':'||(g->>'id'),
    'who',who,'tier',tier+1,'gift',g->>'id')),'[]')
   into cards from (select m->>'id' who,(m->>'tier')::int tier,m->>'fork' fork from jsonb_array_elements(p.team) m) t,
   jsonb_array_elements(r->'gifts') g
   where g->>'who'=who and g ? 'fork' and r#>array['heroes',who,'skills'] ? (g->>'skill')
   and case tier when 1 then left(g->>'id',2)='u_' when 2 then g->>'id'='r_'||fork else false end;
 end if;
 if mode not in ('start','rest') then
  select bool_or((v->>'burn')::int>0),bool_or((v->>'mark')::int>0) into burn,mark
   from jsonb_each(r->'skills') s(id,v) where v->>'who'=any(crew);
  select cards||coalesce(jsonb_agg(jsonb_build_object('kind','item','id','i:'||(g->>'id'),'gift',g->>'id')),'[]')
   into cards from jsonb_array_elements(r->'gifts') g
   where g->>'skill' is null and coalesce((g->>'fine')::boolean,false)=fine and g->>'id'<>all(p.bag)
    and (burn or not g->'patch' ? 'burn') and (mark or not g->'patch' ? 'mark_pct');
 end if;
 preferred:=case when cardinality(crew)<public.trek_setting('eager',3) then 'hero' else 'tier' end;
 for i in 1..3 loop
  -- 마지막 셋 중 첫 자리는 만났거나 승급한 사람, 나머지는 앞 판의 팀과 첫 세 장을 각각 확인한다.
  priority:=null;
  if mode='start' and prior is not null and cardinality(crew)=1 then
   if i=1 then priority:=prior->'recent';
   elsif i=2 and not exists(select from jsonb_array_elements(picked) c where not prior->'team' ? (c->>'who')) then
    select jsonb_agg(v->'who') into priority from jsonb_array_elements(cards) v where not prior->'team' ? (v->>'who');
   elsif i=3 and not exists(select from jsonb_array_elements(picked) c where not prior->'start' ? (c->>'who')) then
    select jsonb_agg(v->'who') into priority from jsonb_array_elements(cards) v where not prior->'start' ? (v->>'who');
   end if;
  end if;
  -- 종류마다 한 장을 추린 다음 가중치로 고른다.
  select v into card from (
   select distinct on (v->>'kind') v from jsonb_array_elements(cards) v
   order by v->>'kind',v->>'id'=any(old_ids),coalesce(priority ? (v->>'who'),false) desc,random()
  ) x order by (i=1 and v->>'kind'=preferred) desc,v->>'id'=any(old_ids),
   -ln(1-random())/nullif((weights->>(v->>'kind'))::int,0),random() limit 1;
  exit when not found;
  if card->>'kind'='tier' then
   -- 사람과 카드 종류를 뽑은 뒤에만 같은 사람의 갈래 순서를 바꾼다.
   if card->>'tier'='2' and card->>'gift'=prior->'forks'->>(card->>'who') then
    select v into card from jsonb_array_elements(cards) v where v->>'who'=card->>'who'
     order by v->>'id'=card->>'id',v->>'id'=any(old_ids),random() limit 1;
   end if;
   card:=public.trek_preview(p,card,r);
  end if;
  picked:=picked||card;
  select coalesce(jsonb_agg(v),'[]') into cards from jsonb_array_elements(cards) v
   where v->>'id'<>card->>'id' and (card->>'who' is null or v->>'who' is distinct from card->>'who');
 end loop;
 if mode='rest' then return jsonb_build_array(jsonb_build_object('id','heal','kind','heal','n',public.trek_setting('rest',40)+public.trek_bonus(p,'camp')))||picked; end if;
 return (select coalesce(jsonb_agg(v order by random()),'[]') from jsonb_array_elements(picked) v);
end $$;


create or replace function public.trek_roster(uid uuid)
returns jsonb language sql stable set search_path='' as $$
 select public.gear_load(uid,jsonb_object_agg(k,v)) from jsonb_each(public.hero_list(uid)) x(k,v)
 where exists(select from public.content_hero_moves m where m.hero=k and m.forks is not null and v->'skills' ? m.id);
$$;

create or replace function public.trek_snapshot(uid uuid, roster jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare grown jsonb; bare jsonb; pow jsonb; pairs jsonb;
begin
 select public.hero_grow(p.str,p.def,p.agi,p.luk,p.max_hp,(select max(x.level)::int from public.gear x where x.player=p.id))
  into grown from public.profiles p where p.id=uid;
 bare:=public.trek_power((grown->>'atk')::int,(grown->>'hp')::int,roster);
 pow:=public.gear_pow(bare)||jsonb_build_object('bare',bare-'loadout'-'might','best',public.trek_best(uid),'bars',public.trek_bars(uid),'forks',3);
 if public.run_setting('pairs',0)=1 then
  select jsonb_agg(jsonb_build_object('id',z.id,'who',array[z.a,z.b],'name',z.name,'need',4,'effect',z.effect,
   'pct',100+public.run_setting('pair_heart_pct',5)*(
    greatest(0,(roster->z.a->>'hearts')::int-z.hearts)+greatest(0,(roster->z.b->>'hearts')::int-z.hearts))) order by z.id)
   into pairs from public.content_hero_pairs z
   where z.enabled and roster ? z.b and roster->z.a->'pairs' @> jsonb_build_array(jsonb_build_object('id',z.id));
  if pairs is not null then pow:=pow||jsonb_build_object('pairs',pairs); end if;
 end if;
 return pow;
end $$;


insert into public.content_trek_stops(land,stop,always,pool,part,hp,elite_part,elite_hp)
values
 ('plain',1,'{fight,odd}'::text[],'{}'::text[],70,114,54,124),
 ('plain',2,'{fight}'::text[],'{odd,chest}'::text[],81,140,54,124),
 ('plain',3,'{fight,elite}'::text[],'{rest,odd}'::text[],84,146,70,149),
 ('plain',4,'{chest}'::text[],'{fight,elite,odd}'::text[],88,146,73,155),
 ('plain',5,'{fight}'::text[],'{rest,elite,odd}'::text[],91,152,76,155),
 ('plain',6,'{rest}'::text[],'{elite,chest,fight}'::text[],91,152,78,161),
 ('plain',7,'{boss}'::text[],'{}'::text[],90,132,54,124),
 ('forest',1,'{fight,odd}'::text[],'{}'::text[],95,112,89,125),
 ('forest',2,'{fight}'::text[],'{odd,chest}'::text[],109,136,89,125),
 ('forest',3,'{fight,elite}'::text[],'{rest,odd}'::text[],114,143,116,150),
 ('forest',4,'{chest}'::text[],'{fight,elite,odd}'::text[],119,143,120,156),
 ('forest',5,'{fight}'::text[],'{rest,elite,odd}'::text[],124,149,125,156),
 ('forest',6,'{rest}'::text[],'{elite,chest,fight}'::text[],124,149,129,163),
 ('forest',7,'{boss}'::text[],'{}'::text[],140,143,89,125)
on conflict(land,stop) do update set part=excluded.part,hp=excluded.hp,elite_part=excluded.elite_part,elite_hp=excluded.elite_hp;

insert into public.content_trek_goals(id,seq,kind,need,text) values
 ('wins',1,'wins',8,'함께 싸움 여덟 번 이기기'),
 ('tier',2,'tier',1,'별 셋으로 키우기'),
 ('lord',3,'lord',1,'함께 군주 이기기'),
 ('finish',4,'finish',1,'군주를 마무리하기'),
 ('stand',5,'stand',1,'쓰러지지 않고 지역 하나 지나기')
on conflict(id) do nothing;

create or replace function public.trek_lands()
returns text[] language sql immutable set search_path='' as $$ select array['plain','forest']; $$;

create or replace function public.trek_shards(p public.player_treks)
returns jsonb language plpgsql stable set search_path='' as $$
declare k int:=public.trek_setting('shard_fights',3); k1 int:=public.trek_setting('shard_lord',1);
 fall_pct int:=public.trek_setting('fall_pct',50); fell boolean:=p.status in ('lost','quit');
begin
 return (with c as (select w.id, l.ord, l.land, coalesce((p.tally#>>array[l.land, w.id])::int, 0) as won, coalesce(p.lords->l.land ? w.id, false) as lord
    from (select t->>'id' as id from jsonb_array_elements(p.team) t where t->>'id' <> 'me') w, unnest(public.trek_lands()) with ordinality l(land, ord)),
  cum as (select *, sum(won) over (partition by id order by ord)::int as upto from c),
  share as (select id, land, (upto + k - 1) / k - (upto - won + k - 1) / k + case when lord then k1 else 0 end as n from cum)
, totals as (select id, sum(n) as whole, sum(case when land = p.land and fell then (n * fall_pct + 99) / 100 else n end) as got from share group by id)

 select coalesce(jsonb_object_agg(id,jsonb_build_object('whole',whole,'got',got)),'{}') from totals);
end $$;

create or replace function public.trek_view(p public.player_treks, owned jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 pow jsonb:=public.trek_pow(p,array(select m->>'id' from jsonb_array_elements(p.team) m));
 gear jsonb; mates jsonb; odd jsonb; speaker text:=p.front[1]; shards jsonb; bars jsonb;
begin
 select coalesce(jsonb_agg(public.gear_piece(g) order by g.serial),'[]') into gear
  from public.player_run_gear g where g.source_run=p.id;
 select jsonb_agg(m||(p.hp->h.id)||jsonb_build_object('pow',jsonb_build_object(
  'atk',jsonb_build_array(p.pow0#>array['bare',h.id,'atk'],pow#>array[h.id,'atk']),
  'hp',jsonb_build_array(p.pow0#>array['bare',h.id,'hp'],pow#>array[h.id,'hp'],h.hp))) order by ord)
 into mates from jsonb_array_elements(p.team) with ordinality x(m,ord) join public.content_trip_heroes h on h.id=m->>'id';
 if p.stage='odd' then
  select jsonb_build_object('id',e.id,'who',speaker,'say',case when h.tone='sida' then e.say_sida else e.say_yo end,'a',e.a,'b',e.b)
   into odd from public.content_trip_events e join public.content_trip_heroes h on h.id=speaker where e.id=p.road->p.at->>'event';
 end if;
 select coalesce(jsonb_object_agg(k,v->'got'),'{}') into shards from jsonb_each(coalesce(p.got->'shards',public.trek_shards(p))) x(k,v);
 select coalesce(jsonb_agg(v||jsonb_build_object('n',case when v->>'who'=any(p.joined) then (v->>'need')::int
   else (v->>'was')::int+case when p.stage='end' then coalesce((p.tally->(v->>'land')->>'me')::int,0) else 0 end end)),'[]')
  into bars from jsonb_array_elements(p.pow0->'bars') v;
 return jsonb_build_object('id',p.id,'step',p.step,'stage',p.stage,'status',p.status,'lands',public.trek_lands(),'land',p.land,
  'road',(select jsonb_agg(n-'event'-'part'-'hp' order by (n->>'id')::int) from jsonb_array_elements(p.road) n where n->>'land'=p.land),
  'at',p.at,'next',public.trek_next(p),
  'path',array(select i from unnest(p.path) i where p.road->i->>'land'=p.land order by i),
  'trail',coalesce((select jsonb_agg(jsonb_build_object('land',p.road->i->'land','floor',p.road->i->'floor','kind',p.road->i->'kind') order by i) from unnest(p.path) i),'[]'),
  'team',mates,'front',p.front,'bag',p.bag,'items',p.items,
  'offer',case when exists(select from jsonb_array_elements(p.offer) v where v->>'kind'='tier' and not v ? 'after')
    then (select jsonb_agg(case when v->>'kind'='tier' then public.trek_preview(p,v,null) else v end order by i)
          from jsonb_array_elements(p.offer) with ordinality x(v,i)) else p.offer end,'odd',odd,
  'reroll',p.stage='gift' and p.land<>all(p.rolled),
  'fight',case when p.stage='fight' then jsonb_build_object('run',public.trek_row(p),'absent',public.trek_seat(p)) end,
  'fought',case when p.fight_status in ('won','lost') and p.stage in ('gift','lord','end')
    then jsonb_build_object('first',p.fight_first,'moves',p.fight_moves) end,
  'gear',p.last#>'{more,gear}','wins',p.wins,'best',p.pow0->'best',
  'loot',jsonb_build_object('shards',shards,'gear',gear),'owned',owned,'bars',bars,'joined',p.joined,
  'end',p.got||jsonb_build_object('gear',gear));
end $$;

create or replace function public.trek_join(uid uuid, land text)
returns text[] language plpgsql set search_path='' as $$
declare joined text[];
begin
 if public.run_setting('people',0)<>1 then return '{}'; end if;
 with met as (
  insert into public.player_heroes(player,hero,grade,learned,equipped)
   select uid,h.hero,r.initial,array_agg(m.id order by m.pos),
    array_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4)
   from public.content_hero_people h join public.content_hero_roster r using(hero)
   join public.content_hero_moves m on m.hero=h.hero and m.pos<=8 and m.grade<=r.initial
   where h.region=land group by h.hero,r.initial order by h.hero
   on conflict(player,hero) do nothing returning hero
 ) select coalesce(array_agg(hero),'{}') into joined from met;
 insert into public.npc_affinity(player,npc,last_day,day_gain)
 select uid,x,public.plain_day(),0 from unnest(joined) x on conflict(player,npc) do nothing;
 return joined;
end $$;

create or replace function public.trek_settle(p public.player_treks)
returns public.player_treks language plpgsql set search_path='' as $$
declare
 shares jsonb:=public.trek_shards(p); goals jsonb:='[]'; m jsonb; who text; g public.content_trek_goals;
 seq_no int; progress int; bonus int; reward int; info jsonb; total int; area text;
 best public.player_trek_book; reached int:=coalesce((p.road->p.at->>'floor')::int,0); farther boolean;
 need int:=public.trek_setting('meet_fights',12);
begin
 if p.got is not null or p.status='on' then raise exception 'not now'; end if;
 p.stage:='end'; p.offer:='[]'; p.ended_at:=clock_timestamp();
 for m in select value from jsonb_array_elements(p.team) where value->>'id'<>'me' order by value->>'id' loop
  who:=m->>'id'; info:=p.pow0->'loadout'->who; bonus:=0;
  insert into public.player_trek_goals(player,hero) values(p.player,who) on conflict do nothing;
  select x.seq,x.n into seq_no,progress from public.player_trek_goals x where x.player=p.player and x.hero=who for update;
  select * into g from public.content_trek_goals x where x.seq=public.trek_goal_seq(who,seq_no);
  if found then
   progress:=progress+case g.kind
    when 'wins' then (m->>'wins')::int
    when 'tier' then (m->>'tier'='3')::int
    when 'lord' then (select count(*)::int from jsonb_each(p.lords) x where x.value ? who)
    when 'finish' then coalesce((p.marks->who->>'finish')::int,0)
    when 'stand' then (select count(*)::int from jsonb_object_keys(p.lords) l
     where p.tally->l->who=p.tally->l->'me' and not coalesce(p.marks->who->'fell' ? l,false)) end;
   if progress>=g.need then
    bonus:=g.shards; seq_no:=seq_no+1; progress:=0;
    goals:=goals||jsonb_build_object('who',who,'id',g.id,'text',g.text,'shards',bonus);
   end if;
   update public.player_trek_goals set seq=seq_no,n=progress where player=p.player and hero=who;
  end if;
  reward:=(shares->who->>'got')::int+bonus;
  insert into public.player_heroes as x(player,hero,grade,shards,learned,equipped)
   values(p.player,who,(info->>'level')::int,reward,array(select jsonb_array_elements_text(info->'learned')),
    array(select jsonb_array_elements_text(info->'skills')))
   on conflict(player,hero) do update set shards=x.shards+excluded.shards returning shards into total;
  shares:=jsonb_set(shares,array[who,'was'],to_jsonb(total-reward));
 end loop;
 insert into public.player_trek_book(player) values(p.player) on conflict do nothing;
 select * into best from public.player_trek_book where player=p.player for update;
 farther:=(p.land='forest',reached)>(best.land='forest',best.floor);
 update public.player_trek_book x set wins=greatest(x.wins,p.wins),runs=x.runs+1,updated_at=now(),
  land=case when farther then p.land else x.land end,floor=case when farther then reached else x.floor end where x.player=p.player;
 for area in select v->>'land' from jsonb_array_elements(public.trek_bars(p.player)) v loop
  if p.tally ? area then
   insert into public.player_trek_meets as x(player,land,n) values(p.player,area,(p.tally->area->>'me')::int)
    on conflict(player,land) do update set n=x.n+excluded.n returning n into total;
   if total>=need then p.joined:=p.joined||public.trek_join(p.player,area); end if;
  end if;
 end loop;
 p.got:=jsonb_build_object('land',p.land,'ms',p.ms,'turns',p.turns,'fresh',farther or p.wins>best.wins,'shards',shares,'goals',goals);
 return p;
end $$;

create or replace function public.trek_answer(p public.player_treks)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('run',public.trek_view(p,public.trek_owned(p.player,public.hero_list(p.player))),
  'rules',public.trek_rules(p,case when p.stage='fight' or p.fight_status in ('won','lost') then p.road->p.at end))
  ||case when p.last#>'{more,got}' is not null then jsonb_build_object('got',p.last#>'{more,got}') else '{}' end;
$$;

create or replace function public.trek_save(p public.player_treks, action jsonb, more jsonb default '{}')
returns jsonb language plpgsql set search_path='' as $$
begin
 p.step:=p.step+1;
 p.last:=jsonb_build_object('call',action,'more',more);
 p.ms:=p.ms+least(120000,greatest(0,floor(extract(epoch from clock_timestamp()-p.updated_at)*1000)))::bigint;
 if p.status<>'on' then p:=public.trek_settle(p); end if;
 update public.player_treks set status=p.status,stage=p.stage,step=p.step,land=p.land,at=p.at,path=p.path,
  team=p.team,front=p.front,hp=p.hp,bag=p.bag,items=p.items,offer=p.offer,rolled=p.rolled,
  fight=p.fight,fight_status=p.fight_status,fight_first=p.fight_first,fight_state=p.fight_state,fight_moves=p.fight_moves,
  tally=p.tally,lords=p.lords,marks=p.marks,joined=p.joined,wins=p.wins,turns=p.turns,ms=p.ms,
  got=p.got,last=p.last,updated_at=clock_timestamp(),ended_at=p.ended_at where id=p.id;
 return public.trek_answer(p);
end $$;

create or replace function public.trek_open()
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); p public.player_treks; roster jsonb; ans jsonb;
begin
 if uid is null then raise exception 'not signed in'; end if;
 if public.trek_setting('on',0)<1 then return null; end if;
 if not exists(select from public.profiles where id=uid) then raise exception 'no profile'; end if;
 select * into p from public.player_treks where player=uid and not seen order by created_at desc limit 1;
 roster:=public.trek_roster(uid);
 if p.id is not null then ans:=public.trek_answer(p);
 else
  p.land:='plain'; p.team:=(select jsonb_agg(public.trek_mate(k)) from jsonb_object_keys(roster) k); p.pow0:=public.trek_snapshot(uid,roster);
  ans:=jsonb_build_object('run',null,'rules',public.trek_rules(p,null));
 end if;
 return ans||jsonb_build_object('owned',public.trek_owned(uid,roster),'bars',public.trek_bars(uid),
  'best',public.trek_best(uid),'runs',coalesce((select runs from public.player_trek_book where player=uid),0),
  'lands',(select jsonb_agg(jsonb_build_object('id',id,'name',name) order by sort) from public.content_plain_regions where id=any(public.trek_lands())),
  'words',jsonb_build_object('tones',(select jsonb_object_agg(id,tone) from public.content_trip_heroes where roster ? id),
   'events','{}'::jsonb,'tales','{}'::jsonb,'lines',public.run_lines(uid,p.land)));
end $$;

create or replace function public.trek_start()
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.trek_me(); p public.player_treks; roster jsonb; health int;
 previous public.player_treks; snapshot jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended(uid::text,701));
 select hp into health from public.profiles where id=uid;
 if not found then raise exception 'no profile'; end if;
 select * into p from public.player_treks where player=uid and status='on' for update;
 if found then
  if p.stage='start' then return public.trek_answer(p); end if;
  raise exception 'already on';
 end if;
 if health<=0 then raise exception 'player is down'; end if;
 roster:=public.trek_roster(uid);
 if (select count(*) from jsonb_object_keys(roster))<3 then raise exception 'no companion'; end if;
 -- 출발 전 닫은 판은 건너뛴다. 직전 판의 전체 기록을 복사하지 않고 뽑기에 필요한 값만 남긴다.
 select * into previous from public.player_treks x where x.player=uid and x.stage='end'
  order by x.created_at desc limit 1;
 snapshot:=public.trek_snapshot(uid,roster);
 if previous.id is not null then
  snapshot:=snapshot||jsonb_build_object('prior',jsonb_build_object(
   'start',coalesce(previous.pow0->'start','[]'::jsonb),
   'team',array(select h->>'id' from jsonb_array_elements(previous.team) h),
   'forks',coalesce((select jsonb_object_agg(h->>'id','u_'||(h->>'fork')) from jsonb_array_elements(previous.team) h
     where h->>'fork' is not null),'{}'),
   'recent',array(select k from jsonb_each(roster) h(k,v) where k<>'me' and
     (k=any(previous.joined) or (v->>'level')::int>(previous.pow0->'loadout'->k->>'level')::int))));
 end if;
 update public.player_treks set seen=true where player=uid and not seen;
 insert into public.player_treks(player,seed,land,road,team,hp,pow0,items)
 values(uid,1+floor(random()*2147483645)::bigint,'plain',public.trek_road(previous.road),jsonb_build_array(public.trek_mate('me')),
  '{}',snapshot,public.plain_items()) returning * into p;
 p:=public.trek_fit(p,public.trek_rules(p,null));
 p.offer:=public.trek_offer(p,'start');
 p.pow0:=p.pow0||jsonb_build_object('start',array(select v->>'who' from jsonb_array_elements(p.offer) v));
 update public.player_treks set hp=p.hp,offer=p.offer,pow0=p.pow0 where id=p.id;
 return public.trek_answer(p);
end $$;

create or replace function public.trek_take(run uuid,step int,pick text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare action jsonb:=jsonb_build_array('take',pick); p public.player_treks:=public.trek_enter(run,step,action);
 card jsonb; who text;
begin
 if p.step<>step then return public.trek_answer(p); end if;
 if p.stage not in ('start','rest','gift') then raise exception 'not now'; end if;
 select v into card from jsonb_array_elements(p.offer) v where v->>'id'=pick;
 if not found then raise exception 'no gift'; end if;
 who:=card->>'who';
 case card->>'kind'
 when 'hero' then
  p.team:=p.team||public.trek_mate(who);
  if cardinality(p.front)<2 then p.front:=array(select x from unnest(p.front||who) x order by x); end if;
 when 'tier' then
  p.team:=public.trek_upgrade(p.team,card);
 when 'item' then p.bag:=array_append(p.bag,card->>'gift');
 when 'heal' then p.hp:=public.trek_heal(p.hp,(card->>'n')::int);
 end case;
 p:=public.trek_fit(p,public.trek_rules(p,null));
 p.offer:='[]';
 if p.stage='start' and cardinality(p.front)<public.trek_setting('start',1) then p.offer:=public.trek_offer(p,'start');
 else p.stage:='road'; end if;
 p.fight:=null; p.fight_status:=null; p.fight_first:=null; p.fight_state:=null; p.fight_moves:='{}';
 return public.trek_save(p,action);
end $$;

create or replace function public.trek_reroll(run uuid,step int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare action jsonb:='["reroll"]'; p public.player_treks:=public.trek_enter(run,step,action);
begin
 if p.step<>step then return public.trek_answer(p); end if;
 if p.stage<>'gift' then raise exception 'not now'; end if;
 if p.land=any(p.rolled) then raise exception 'no reroll'; end if;
 p.rolled:=p.rolled||p.land;
 p.offer:=public.trek_offer(p,coalesce(p.road->p.at->>'kind','boss'));
 return public.trek_save(p,action);
end $$;



create or replace function public.trek_go(run uuid,step int,node int,front text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare action jsonb:=jsonb_build_array('go',node,front); p public.player_treks:=public.trek_enter(run,step,action);
 n jsonb; k text; r jsonb; more jsonb:='{}';
begin
 if p.step<>step then return public.trek_answer(p); end if;
 if p.stage<>'road' then raise exception 'not now'; end if;
 if node is null or not public.trek_next(p) @> jsonb_build_array(node) then raise exception 'bad node'; end if;
 if array_ndims(front) is distinct from 1 or cardinality(front)<>least(2,jsonb_array_length(p.team)-1)
  or (select count(distinct x) from unnest(front) x where x<>'me' and p.hp ? x)<>cardinality(front)
  then raise exception 'bad party'; end if;
 p.front:=array(select x from unnest(front) x order by x);
 p.at:=node; p.path:=p.path||node; n:=p.road->node; k:=n->>'kind';
 p.fight:=null; p.fight_status:=null; p.fight_first:=null; p.fight_state:=null; p.fight_moves:='{}';
 if k in ('fight','elite','boss') then
  r:=public.trek_rules(p,n); p.stage:='fight'; p.fight:=gen_random_uuid(); p.fight_status:='on';
  p.fight_first:=public.trek_fight(p,r,1+floor(random()*2147483645)::bigint);
  p.fight_state:=p.fight_first;
 elsif k='odd' then p.stage:='odd';
 else
  p.offer:=public.trek_offer(p,k);
  p.stage:=case when k='rest' then 'rest' when p.offer='[]' then 'road' else 'gift' end;
  if k='chest' then more:=jsonb_build_object('gear',public.trek_drop(p)); end if;
 end if;
 return public.trek_save(p,action,more);
end $$;

create or replace function public.trek_odd(run uuid,step int,pick text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare action jsonb:=jsonb_build_array('odd',pick); p public.player_treks:=public.trek_enter(run,step,action);
 e public.content_trip_events; pow jsonb; hurt text; gift text; n int;
begin
 if p.step<>step then return public.trek_answer(p); end if;
 if p.stage<>'odd' then raise exception 'not now'; end if;
 if (pick in ('a','b')) is not true then raise exception 'bad move'; end if;
 select * into strict e from public.content_trip_events x where x.id=p.road->p.at->>'event';
 pow:=public.trek_pow(p,array['me']||p.front);
 if pick='a' then
  select x into hurt from unnest(array['me']||p.front) x order by random() limit 1;
  n:=-least((greatest(0,e.hurt-public.trek_bonus(p,'cushion'))*(pow->hurt->>'hp')::int+50)/100,(p.hp->hurt->>'hp')::int-1);
  p.hp:=jsonb_set(p.hp,array[hurt,'hp'],to_jsonb((p.hp->hurt->>'hp')::int+n));
  gift:=public.trek_offer(p,'odd')->0->>'gift';
  if gift is not null then p.bag:=p.bag||gift; p:=public.trek_fit(p,public.trek_rules(p,null)); end if;
 else
  n:=((e.heal+public.trek_bonus(p,'picnic'))*(pow->'me'->>'hp')::int+50)/100;
  select jsonb_object_agg(k,v||jsonb_build_object('hp',least((v->>'max')::int,(v->>'hp')::int+n))) into p.hp from jsonb_each(p.hp) x(k,v);
 end if;
 p.stage:='road';
 return public.trek_save(p,action,jsonb_build_object('got',jsonb_build_object('who',hurt,'n',n,'gift',gift,'text',case when pick='a' then e.got else e.passed end)));
end $$;

create or replace function public.trek_lord(run uuid,step int,pick text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare action jsonb:=jsonb_build_array('lord',pick); p public.player_treks:=public.trek_enter(run,step,action);
begin
 if p.step<>step then return public.trek_answer(p); end if;
 if p.stage<>'lord' then raise exception 'not now'; end if;
 if pick='home' then p.status:='won';
 elsif pick='on' then
  p.land:='forest'; p.at:=null; p.hp:=public.trek_heal(p.hp,public.trek_setting('on_heal',40));
  p.fight:=null; p.fight_status:=null; p.fight_first:=null; p.fight_state:=null; p.fight_moves:='{}';
  p.offer:=public.trek_offer(p,'boss'); p.stage:=case when p.offer='[]' then 'road' else 'gift' end;
 else raise exception 'bad move'; end if;
 return public.trek_save(p,action);
end $$;

create or replace function public.trek_quit(run uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.trek_me(); p public.player_treks;
begin
 select * into p from public.player_treks where player=uid and id=run for update;
 if not found then raise exception 'no run'; end if;
 if p.stage='start' then
  if p.status='on' then
   update public.player_treks set status='quit',seen=true,ended_at=clock_timestamp(),got='{}' where id=run;
  end if;
  return null;
 end if;
 if p.status<>'on' then return public.trek_answer(p); end if;
 p.status:=case when p.stage='lord' then 'won' else 'quit' end;
 return public.trek_save(p,'["quit"]');
end $$;

create or replace function public.trek_done(run uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.trek_me(); p public.player_treks;
begin
 select * into p from public.player_treks where player=uid and id=run for update;
 if not found then raise exception 'no run'; end if;
 if p.status='on' then raise exception 'not now'; end if;
 update public.player_treks set seen=true where id=run and not seen;
 return null;
end $$;


create or replace function public.trek_moves(fight uuid,after int,picks text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=public.trek_me(); p public.player_treks; had int; known text[]; more text[]; state jsonb; r jsonb;
 kind text; before_win jsonb; last_pick text; skill text; crew text[]; who text; mark jsonb; counts jsonb; gear jsonb;
begin
 select * into p from public.player_treks x where x.player=uid and x.fight=trek_moves.fight for update;
 if not found then raise exception 'no run'; end if;
 if after is null or after<0 or array_ndims(picks) is distinct from 1 or cardinality(picks)>80
  or exists(select from unnest(picks) x where x is null or length(x)>48) then raise exception 'bad move'; end if;
 picks:=array(select x from unnest(picks) x);
 had:=cardinality(p.fight_moves);
 if after>had then raise exception 'out of step'; end if;
 known:=p.fight_moves[after+1:after+cardinality(picks)];
 if picks[1:cardinality(known)] is distinct from known then raise exception 'out of step'; end if;
 more:=picks[cardinality(known)+1:];
 if cardinality(more)=0 then
  return jsonb_build_object('row',public.trek_row(p))||case when p.fight_status='on' then '{"run":null}'::jsonb else public.trek_answer(p) end;
 end if;
 if p.status<>'on' or p.stage<>'fight' then raise exception 'run over'; end if;
 if had+cardinality(more)>2000 then raise exception 'too long'; end if;
 kind:=p.road->p.at->>'kind'; r:=public.trek_rules(p,p.road->p.at);
 state:=public.trip_play(r,p.fight_state,more);
 p.fight_state:=state; p.fight_moves:=p.fight_moves||more;
 if state->>'phase'<>'end' then
  update public.player_treks x set fight_moves=p.fight_moves,fight_state=state,updated_at=clock_timestamp(),
   ms=x.ms+least(120000,greatest(0,floor(extract(epoch from clock_timestamp()-x.updated_at)*1000)))::bigint where x.id=p.id;
  return jsonb_build_object('row',public.trek_row(p),'run',null);
 end if;
 p.turns:=p.turns+(state->>'turns')::int; p.items:=state->'items';
 select p.hp||jsonb_object_agg(v->>'id',jsonb_strip_nulls(jsonb_build_object('hp',v->'hp','max',v->'max','poison',v->'poison')))
  into p.hp from jsonb_array_elements(state->'party') v where p.hp ? (v->>'id');
 if not (state->>'won')::boolean then p.status:='lost'; p.fight_status:='lost';
 else
  p.fight_status:='won'; p.wins:=p.wins+1;
  p.hp:=public.trek_heal(p.hp,public.trek_setting('bench_heal',15),array['me']||p.front);
  select jsonb_agg(m||jsonb_build_object('wins',(m->>'wins')::int+1) order by i),array_agg(m->>'id'),
   jsonb_object_agg(m->>'id',coalesce((p.tally->p.land->>(m->>'id'))::int,0)+1)
   into p.team,crew,counts from jsonb_array_elements(p.team) with ordinality x(m,i);
  p.tally:=jsonb_set(p.tally,array[p.land],counts);
  had:=cardinality(p.fight_moves); last_pick:=p.fight_moves[had]; skill:=split_part(last_pick,':',2);
  before_win:=public.trip_play(r,p.fight_first,p.fight_moves[1:had-1]);
  foreach who in array p.front loop
   mark:=coalesce(p.marks->who,'{}');
   if exists(select from jsonb_array_elements(before_win->'party') v where v->>'id'=who and v->>'hp'='0') then
    mark:=mark||jsonb_build_object('fell',coalesce(mark->'fell','[]')||to_jsonb(p.land));
   end if;
   if kind='boss' and left(last_pick,2)='a:' and (r->'heroes'->who->'skills' ? skill
    or r->'heroes'->who->>'special'=skill or (r#>>'{pair,id}'=skill and r#>'{pair,who}' ? who)) then
    mark:=mark||'{"finish":1}';
   end if;
   p.marks:=jsonb_set(p.marks,array[who],mark);
  end loop;
  gear:=public.trek_drop(p);
  if kind='boss' then
   p.lords:=jsonb_set(p.lords,array[p.land],to_jsonb(crew));
   p.joined:=p.joined||public.trek_join(uid,p.land);
   if p.land='plain' then p.stage:='lord'; else p.status:='won'; end if;
  else
   p.offer:=public.trek_offer(p,kind);
   p.stage:=case when p.offer='[]' then 'road' else 'gift' end;
  end if;
 end if;
 return jsonb_build_object('row',public.trek_row(p))||public.trek_save(p,'["moves"]',jsonb_build_object('gear',gear));
end $$;


revoke all on function public.trek_setting(name text, fallback integer) from public,anon,authenticated;
revoke all on function public.trek_me() from public,anon,authenticated;
revoke all on function public.trek_row(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_enter(run uuid, step integer, action jsonb) from public,anon,authenticated;
revoke all on function public.trek_next(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_best(uid uuid) from public,anon,authenticated;
revoke all on function public.trek_bars(uid uuid) from public,anon,authenticated;
revoke all on function public.trek_goal_seq(who text, turn_no int) from public,anon,authenticated;
revoke all on function public.trek_owned(uid uuid, roster jsonb) from public,anon,authenticated;
revoke all on function public.trek_heal(hp jsonb, pct integer, skip_ids text[]) from public,anon,authenticated;
revoke all on function public.trek_drop(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_road() from public,anon,authenticated;
revoke all on function public.trek_road(jsonb) from public,anon,authenticated;
revoke all on function public.trek_upgrade(jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.trek_preview(public.player_treks,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.trek_mate(who text) from public,anon,authenticated;
revoke all on function public.trek_fit(p public.player_treks, r jsonb) from public,anon,authenticated;
revoke all on function public.trek_pct(team jsonb, who text) from public,anon,authenticated;
revoke all on function public.trek_seat(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_two(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_bag(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_pow(p public.player_treks, who text[]) from public,anon,authenticated;
revoke all on function public.trek_rules(p public.player_treks, node jsonb) from public,anon,authenticated;
revoke all on function public.trek_town(v integer) from public,anon,authenticated;
revoke all on function public.trek_power(atk integer, hp integer, loadout jsonb) from public,anon,authenticated;
revoke all on function public.trek_fight(p public.player_treks,r jsonb,dice bigint) from public,anon,authenticated;
revoke all on function public.trek_bonus(p public.player_treks,k text) from public,anon,authenticated;
revoke all on function public.trek_offer(p public.player_treks, mode text) from public,anon,authenticated;
revoke all on function public.trek_roster(uid uuid) from public,anon,authenticated;
revoke all on function public.trek_snapshot(uid uuid, roster jsonb) from public,anon,authenticated;
revoke all on function public.trek_lands() from public,anon,authenticated;
revoke all on function public.trek_shards(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_view(p public.player_treks, owned jsonb) from public,anon,authenticated;
revoke all on function public.trek_join(uid uuid, land text) from public,anon,authenticated;
revoke all on function public.trek_settle(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_answer(p public.player_treks) from public,anon,authenticated;
revoke all on function public.trek_save(p public.player_treks, action jsonb, more jsonb) from public,anon,authenticated;
revoke all on function public.trek_open() from public,anon,authenticated;
grant execute on function public.trek_open() to authenticated;
revoke all on function public.trek_start() from public,anon,authenticated;
grant execute on function public.trek_start() to authenticated;
revoke all on function public.trek_take(run uuid,step int,pick text) from public,anon,authenticated;
grant execute on function public.trek_take(run uuid,step int,pick text) to authenticated;
revoke all on function public.trek_reroll(run uuid,step int) from public,anon,authenticated;
grant execute on function public.trek_reroll(run uuid,step int) to authenticated;
revoke all on function public.trek_go(run uuid,step int,node int,front text[]) from public,anon,authenticated;
grant execute on function public.trek_go(run uuid,step int,node int,front text[]) to authenticated;
revoke all on function public.trek_odd(run uuid,step int,pick text) from public,anon,authenticated;
grant execute on function public.trek_odd(run uuid,step int,pick text) to authenticated;
revoke all on function public.trek_lord(run uuid,step int,pick text) from public,anon,authenticated;
grant execute on function public.trek_lord(run uuid,step int,pick text) to authenticated;
revoke all on function public.trek_quit(run uuid) from public,anon,authenticated;
grant execute on function public.trek_quit(run uuid) to authenticated;
revoke all on function public.trek_done(run uuid) from public,anon,authenticated;
grant execute on function public.trek_done(run uuid) to authenticated;
revoke all on function public.trek_moves(fight uuid,after int,picks text[]) from public,anon,authenticated;
grant execute on function public.trek_moves(fight uuid,after int,picks text[]) to authenticated;
