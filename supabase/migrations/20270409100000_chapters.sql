-- 챕터 원정(docs/agent/game/chapter.md). 에피소드를 이기면 다섯이 함께 레벨이 오른다. 갈림길 원정의 판과 기록은 건드리지 않는다.
-- 20270410100000_chapters_two.sql을 넣은 뒤에는 이 파일을 다시 돌리지 않는다: 4챕터부터 꺼지고 레벨의 상한이 예전 것으로 돌아간다.
-- 스위치는 chapter.on(처음 0)이고, 켤 때는 public.chapter_turn_on()을 부른다. 되돌리기는 스위치만 내린다.
create table if not exists public.content_chapters (
  no integer primary key check (no between 1 and 99), region text not null unique references public.content_plain_regions (id),
  name text not null, part integer not null, enabled boolean not null default false,
  -- 그 지역만의 싸움 규칙(바람, 낙뢰 같은 것)이 있으면 true. 규칙을 만드는 데 오래 걸린다
  rich boolean not null default true);

create table if not exists public.content_episodes (
  chapter integer not null references public.content_chapters (no), no integer not null check (no between 1 and 10),
  title text not null, line jsonb not null default '[]',
  fights jsonb not null,                       -- [{"foes":["rat","rat"],"atk":80,"hp":100}] 권장 레벨의 팀에 견준 백분율
  turns integer not null, xp integer not null,
  before text[] not null default '{}',
  after text[] not null default '{}',          -- 군주: 그 지역의 사람을 처음 만날 때
  known text[],                                -- 군주: 이미 함께하는 사람일 때(after 대신)
  bg text not null, enabled boolean not null default true, primary key (chapter, no));
alter table public.content_episodes add column if not exists gift jsonb not null default '{}';  -- 처음 이기면 받는 요리와 수
alter table public.content_episodes add column if not exists hints text[] not null default '{}';  -- 강적과 군주에게 졌을 때 번갈아 보이는 한 줄

create table if not exists public.content_chapter_growth (  -- 레벨 1의 값과 한 레벨마다 느는 폭(만분율)
  hero text primary key references public.content_hero_roster (hero),
  atk integer not null, def integer not null, hp integer not null,
  atk_up integer not null, def_up integer not null, hp_up integer not null);
create table if not exists public.content_chapter_levels (level integer primary key, need integer not null check (need > 0));
create table if not exists public.content_chapter_foods (food text primary key references public.foods (id), xp integer not null check (xp > 0));

create table if not exists public.player_hero_levels (
  player uuid not null references public.profiles (id) on delete cascade, hero text not null references public.content_hero_roster (hero),
  level integer not null default 1, xp integer not null default 0, meals integer not null default 0, meal_day date,
  forks jsonb not null default '{}', primary key (player, hero));
create table if not exists public.player_chapters (
  player uuid not null references public.profiles (id) on delete cascade, chapter integer not null, no integer not null,
  tries integer not null default 0, stars integer not null default 0,   -- 1 이김, 2 아무도 쓰러지지 않음, 4 정한 차례 안
  wins integer not null default 0, best_turns integer, first_at timestamptz,
  told text[] not null default '{}',                                    -- 처음 이겼을 때 보인 뒤 이야기
  primary key (player, chapter, no));
create table if not exists public.player_chapter_boxes (
  player uuid not null references public.profiles (id) on delete cascade, chapter integer not null, stars integer not null check (stars in (10,20,30)),
  opened_at timestamptz not null default now(), primary key (player, chapter, stars));
create table if not exists public.player_chapter_book (     -- 마지막 편성과 오늘의 되풀이
  player uuid primary key references public.profiles (id) on delete cascade,
  team text[] not null default '{}', again_n integer not null default 0, again_day date);
create table if not exists public.player_chapter_runs (
  id uuid primary key default gen_random_uuid(), player uuid not null references public.profiles (id) on delete cascade,
  chapter integer not null, no integer not null, land text not null,
  status text not null default 'on' check (status in ('on','won','lost','quit')),
  stage text not null check (stage in ('fight','break','end')),
  step integer not null default 0, again integer not null default 0, at integer not null default 0,
  team text[] not null, front text[] not null, hp jsonb not null,
  pow0 jsonb not null,                         -- 출발할 때 굳힌 레벨, 능력치, 기술, 장비, 짝
  rules jsonb not null,                        -- 되풀이는 싸우지 않아 비어 있다
  fight uuid not null, fight_status text not null default 'on' check (fight_status in ('on','won','lost')),
  fight_first jsonb, fight_state jsonb, fight_moves text[] not null default '{}',
  before text[] not null default '{}', wins integer not null default 0, turns integer not null default 0, fell boolean not null default false,
  hunted jsonb,                                -- 막 이긴 무리 {"kind":"fight","foes":[…]}: 부탁의 사냥이 센다
  got jsonb, seen boolean not null default false, last jsonb,
  created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp(), ended_at timestamptz,
  check ((status = 'on') = (got is null)));
create unique index if not exists player_chapter_runs_on on public.player_chapter_runs (player) where status = 'on';
create unique index if not exists player_chapter_runs_fight on public.player_chapter_runs (fight);
create index if not exists player_chapter_runs_last on public.player_chapter_runs (player, created_at desc);

do $$ declare t text; begin
 foreach t in array array['content_chapters','content_episodes','content_chapter_growth','content_chapter_levels','content_chapter_foods',
  'player_hero_levels','player_chapters','player_chapter_boxes','player_chapter_book','player_chapter_runs'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public, anon, authenticated',t);
 end loop;
end $$;

-- 에피소드의 장면은 enabled=false로 넣는다: 갈림길 원정의 이야기(story_ready)가 고르지 않는다
alter table public.content_story_scenes drop constraint if exists content_story_scenes_section_check;
alter table public.content_story_scenes add constraint content_story_scenes_section_check check (section in ('chapters','meets','between','back','pair','episode'));

insert into public.content_settings(key,value,min_value,max_value,note) values
 ('chapter.on',0,0,1,'챕터 원정. 켤 때는 chapter_turn_on()'),
 ('chapter.again_day',30,0,500,'하루 되풀이 수'),
 ('chapter.again_xp',20,0,100,'되풀이의 경험치(%)'),
 ('chapter.again_gear',5,0,100,'되풀이로 이겼을 때 장비를 받을 비율(%)'),
 ('chapter.lose_xp',50,0,100,'졌을 때의 경험치(%)'),
 ('chapter.meals',3,0,20,'한 사람의 하루 끼니'),
 ('chapter.rise',25,1,100,'쓰러진 사람이 다음 싸움에 일어나는 체력(%)'),
 ('chapter.grade_pct',4,0,20,'등급 하나의 힘(%)'),
 ('chapter.heart_pct',2,0,20,'하트 하나의 힘(%)'),
 ('chapter.bonus_most',14,1,200,'등급, 하트, 장비, 마을을 합친 힘의 끝(%)'),
 ('chapter.shard_elite',2,0,10,'강적을 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_boss',3,0,10,'군주를 처음 이겼을 때 동료마다의 조각'),
 ('chapter.shard_known',3,0,20,'이미 함께하는 사람의 챕터를 끝냈을 때 그 사람의 조각'),
 ('chapter.shard_again',15,0,100,'다시 이겼을 때 한 사람이 조각을 받을 비율(%)'),
 ('chapter.box_shards',2,0,20,'별 서른 상자의 동료마다의 조각')
on conflict(key) do nothing;

create or replace function public.chapter_setting(name text, fallback integer)
returns integer language sql stable set search_path='' as $$
 select coalesce((select floor(s.value)::int from public.content_settings s where s.key='chapter.'||name and s.enabled),fallback);
$$;
create or replace function public.chapter_me()
returns uuid language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'not signed in'; end if;
 if public.chapter_setting('on',0)<1 then raise exception 'off'; end if;
 return auth.uid();
end $$;
-- 하루는 한국 시각 새벽 5시에 새로 시작한다
create or replace function public.chapter_day()
returns date language sql stable set search_path='' as $$ select ((now() at time zone 'Asia/Seoul')-interval '5 hours')::date; $$;
create or replace function public.chapter_kind(no integer)
returns text language sql immutable set search_path='' as $$ select case no when 5 then 'elite' when 10 then 'boss' else 'fight' end; $$;
create or replace function public.chapter_cap(grade integer)
returns integer language sql immutable set search_path='' as $$ select (array[20,40,60,80,110,140])[1+least(5,greatest(0,grade))]; $$;
-- 나에게는 등급의 이름이 없어 가진 동료 가운데 가장 높은 상한을 따른다
create or replace function public.chapter_cap_of(who text, roster jsonb)
returns integer language sql immutable set search_path='' as $$
 select public.chapter_cap(case when who='me' then (select max((v->>'level')::int) from jsonb_each(roster) x(k,v)) else (roster->who->>'level')::int end);
$$;

-- 등급, 하트, 장비의 힘(천분율). 나에게는 마을의 힘(100~140)에서 100을 뺀 것도 더한다. 다 더한 뒤 끝을 두어 다섯 레벨의 차이를 넘지 않게 한다
create or replace function public.chapter_boost(roster jsonb, town jsonb)
returns jsonb language sql stable set search_path='' as $$
 with s as (select public.chapter_setting('grade_pct',4) g,public.chapter_setting('heart_pct',2) h,public.chapter_setting('bonus_most',14) m),
 b as (select k,m,(v->>'level')::int*g+coalesce((v->>'hearts')::int,0)*h+coalesce((v#>>'{gear,power,atk}')::int,0)+case when k='me' then (town->>'atk')::int-100 else 0 end a,
  coalesce((v#>>'{gear,power,atk}')::int,0) ga,coalesce((v#>>'{gear,power,hp}')::int,0) gp,
  (v->>'level')::int*g+coalesce((v->>'hearts')::int,0)*h+coalesce((v#>>'{gear,power,hp}')::int,0)+case when k='me' then (town->>'hp')::int-100 else 0 end p from jsonb_each(roster) x(k,v),s)
 select jsonb_object_agg(k,jsonb_build_object(
  'atk',1000+(10*m*a+(m+a)/2)/(m+a),
  'hp',1000+(10*m*p+(m+p)/2)/(m+p),
  -- 장비를 뺀 덤. 화면(play/chapter/wear.ts)이 장비를 끼우면 느는 수를 같은 식으로 센다
  'plus',jsonb_build_object('atk',a-ga,'hp',p-gp))) from b;
$$;
create or replace function public.chapter_stats(who text, lvl integer, boost jsonb)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('atk',round(g.atk*power(1+g.atk_up/10000.0::float8,lvl-1)*(boost->>'atk')::int/1000)::int,
  'def',round(g.def*power(1+g.def_up/10000.0::float8,lvl-1))::int,
  'hp',round(g.hp*power(1+g.hp_up/10000.0::float8,lvl-1)*(boost->>'hp')::int/1000)::int)
 from public.content_chapter_growth g where g.hero=who;
$$;
create or replace function public.chapter_level(who text, lvl integer, xp integer, cap integer, boost jsonb)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('level',lvl,'xp',case when lvl>=cap then 0 else xp end,
  'need',(select need from public.content_chapter_levels where level=lvl),'stats',public.chapter_stats(who,lvl,boost));
$$;

create or replace function public.chapter_heroes(uid uuid, roster jsonb, boost jsonb)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_object_agg(r.k,public.chapter_level(r.k,coalesce(l.level,1),coalesce(l.xp,0),c.cap,boost->r.k)||jsonb_build_object(
  'id',r.k,'name',coalesce(r.v->>'name',h.name),
  -- chapter_rules가 hero_scale에 넣는 두 백분율. 화면이 기술의 수를 싸움과 같게 적는다
  'mul',jsonb_build_object('atk',6*(z.st->>'atk')::int,'hp',((z.st->>'hp')::int*100+h.hp/2)/h.hp),
  'bare',(select jsonb_build_object('base',jsonb_build_object('atk',g.atk*power(1+g.atk_up/10000.0::float8,coalesce(l.level,1)-1),'hp',g.hp*power(1+g.hp_up/10000.0::float8,coalesce(l.level,1)-1)),
    'plus',boost->r.k->'plus','most',public.chapter_setting('bonus_most',14)) from public.content_chapter_growth g where g.hero=r.k),
  'grade',r.v->'grade','cap',c.cap,
  'up',case when r.k<>'me' and (r.v->>'level')::int<5 then (select jsonb_build_object('grade',g.label,'cap',public.chapter_cap(g.grade))
    from public.content_hero_ranks g where g.grade=(r.v->>'level')::int+1) end,
  'next',public.chapter_stats(r.k,least(140,coalesce(l.level,1)+1),boost->r.k),
  'shards',r.v->'shards','cost',r.v->'cost','hearts',r.v->'hearts',
  'meals',case when l.meal_day=public.chapter_day() then l.meals else 0 end,'mealMax',public.chapter_setting('meals',3),
  'forks',coalesce(l.forks,'{}'),'forkMax',least(3,coalesce(l.level,1)/10)))
 from jsonb_each(roster) r(k,v) join public.content_trip_heroes h on h.id=r.k
 cross join lateral (select public.chapter_cap_of(r.k,roster) cap) c
 left join public.player_hero_levels l on l.player=uid and l.hero=r.k
 cross join lateral (select public.chapter_stats(r.k,coalesce(l.level,1),boost->r.k) st) z;
$$;

-- 출발할 때의 모든 값. 마을의 힘과 짝은 시험판의 셈을 그대로 쓴다
create or replace function public.chapter_snapshot(uid uuid, roster jsonb, who text[])
returns jsonb language plpgsql stable set search_path='' as $$
declare snap jsonb:=public.trek_snapshot(uid,roster); boost jsonb:=public.chapter_boost(roster,snap#>'{bare,me}');
begin
 return jsonb_build_object('pairs',coalesce(snap->'pairs','[]'),
  'heroes',(select jsonb_object_agg(k,public.chapter_level(k,coalesce(l.level,1),coalesce(l.xp,0),public.chapter_cap_of(k,roster),boost->k)
     ||jsonb_build_object('cap',public.chapter_cap_of(k,roster),'boost',boost->k,'forks',coalesce(l.forks,'{}')))
    from unnest(who) k left join public.player_hero_levels l on l.player=uid and l.hero=k),
  'loadout',(select jsonb_object_agg(k,roster->k) from unnest(who) k));
end $$;

-- 팀이 둘뿐이면 전투의 셋째 자리에 세워 둘 사람(체력 0, 화면은 숨긴다)
create or replace function public.chapter_seat(p public.player_chapter_runs)
returns text language sql immutable set search_path='' as $$
 select min(k) from jsonb_object_keys(p.pow0->'loadout') k where cardinality(p.front)=1 and k<>all(p.team);
$$;

-- 권장 레벨의 적. 우리의 공격, 체력, 방어가 한 레벨에 느는 만큼(2.5%, 2.5%, 1%) 따라 는다
create or replace function public.chapter_foe(e public.content_episodes, fight integer)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('early',round(6*(e.fights->fight->>'atk')::int*power(1.025::float8*1.01,(e.chapter-1)*10+e.no-1))::int,
  'hp',round(100*(e.fights->fight->>'hp')::int*power(1.01::float8,1-((e.chapter-1)*10+e.no)))::int);  -- 만분율
$$;

-- 에피소드의 모든 싸움을 담은 규칙 하나. 앞에 선 사람이 바뀌면 다시 만든다. 힘의 바탕은 지금 원정의 여섯 배(600)다
create or replace function public.chapter_rules(p public.player_chapter_runs)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 c public.content_chapters; e public.content_episodes; seat text:=public.chapter_seat(p); who text[]; pow jsonb; r jsonb; base jsonb; extra jsonb:='{}'; bag text[]; early int;
begin
 select * into strict c from public.content_chapters x where x.no=p.chapter;
 select * into strict e from public.content_episodes x where x.chapter=p.chapter and x.no=p.no;
 who:=array(select x from unnest(array['me']||p.front||seat) x where x is not null order by x);
 pow:=jsonb_build_object('forks',3,'might',100,'loadout',(select jsonb_object_agg(k,p.pow0->'loadout'->k) from unnest(who) k))
  ||(select jsonb_object_agg(h.id,jsonb_build_object('atk',6*(p.pow0#>>array['heroes',h.id,'stats','atk'])::int,
     'hp',((p.pow0#>>array['heroes',h.id,'stats','hp'])::int*100+h.hp/2)/h.hp)) from public.content_trip_heroes h where h.id=any(who))
  ||coalesce((select jsonb_build_object('pair',v) from jsonb_array_elements(p.pow0->'pairs') v
     where cardinality(p.front)=2 and v->'who' @> to_jsonb(p.front) limit 1),'{}');
 if c.rich then
  r:=public.run_rules(pow,p.land,jsonb_build_object('kind','fight','floor',1,'foes',e.fights->0->'foes'));
  extra:=(r#>'{steps,0}')-'always'-'one_of'-'early';
 else
  -- 규칙이 없는 지역은 고를 것(gifts)을 만들지 않고 run_rules와 같은 것만 엮는다(_check가 견준다)
  base:=public.trip_rules();
  r:=base||jsonb_build_object('packs','{}'::jsonb,'events','[]'::jsonb,'gifts','[]'::jsonb,
   'heroes',(select jsonb_object_agg(k,v||jsonb_build_object('hp',((v->>'hp')::int*(pow->k->>'hp')::int+50)/100)) from jsonb_each(base->'heroes') x(k,v) where k=any(who)),
   'skills',(select jsonb_object_agg(k,public.hero_scale(v,(pow->(v->>'who')->>'atk')::int,(pow->(v->>'who')->>'hp')::int)) from jsonb_each(base->'skills') x(k,v) where v->>'who'=any(who)),
   'foes',(select jsonb_object_agg(x.id,jsonb_build_object('name',x.name,'hp',x.hp,'start',x.starts,'moves',x.moves)||x.traits) from public.content_trip_foes x where x.region=p.land),
   'cfg',(base->'cfg')||jsonb_build_object('plain',1,'bond',((base#>>'{cfg,bond}')::int*(pow#>>'{me,hp}')::int+50)/100));
  r:=public.gear_rules(public.hero_rules(r,pow->'loadout',pow),pow);
 end if;
 -- 불은 힘의 절반만 따라가므로(hero_scale) 여섯 배의 바탕에서도 지금 원정의 무게가 되게 되돌린다
 r:=jsonb_set(r,'{skills}',(select jsonb_object_agg(k,case when coalesce((v->>'burn')::int,0)>0 then v||jsonb_build_object('burn',
    ((v->>'burn')::int*2*a+(100+a)/2)/(100+a)) else v end)
   from (select k,v,(pow->(v->>'who')->>'atk')::int a from jsonb_each(r->'skills') x(k,v) where v->>'who'=any(who)) q));
 bag:=array(select 'u_'||f from unnest(who) w cross join lateral jsonb_each_text(p.pow0->'heroes'->w->'forks') x(pos,f) where w is distinct from seat order by 1);
 early:=(public.chapter_foe(e,0)->>'early')::int;
 return r||jsonb_build_object('items','[]'::jsonb,'packs','{}'::jsonb,'events','[]'::jsonb,'crew',to_jsonb(who),
  'cfg',(r->'cfg')||jsonb_build_object('revive',0,'unit',greatest(1,((p.pow0#>>'{heroes,me,stats,hp}')::int+22)/44)),
  'gifts',coalesce((select jsonb_agg(case when g->'patch' ? 'burn' then jsonb_set(g,'{patch,burn}',to_jsonb(((g#>>'{patch,burn}')::int*2*a+(100+a)/2)/(100+a))) else g end)
    from (select g,(pow->(g->>'who')->>'atk')::int a from jsonb_array_elements(r->'gifts') g where g->>'id'=any(bag)) q),'[]'),
  'heroes',(select jsonb_object_agg(k,(case when k=seat then v-'special'||'{"perks":{}}' when v->'perks' ? 'extraBurn'
     then jsonb_set(v,'{perks,extraBurn}',to_jsonb(((v#>>'{perks,extraBurn}')::int*2*a+(100+a)/2)/(100+a))) else v end)
     ||jsonb_build_object('hp',p.pow0#>array['heroes',k,'stats','hp'],'def',p.pow0#>array['heroes',k,'stats','def']))
    from (select k,v,(pow->k->>'atk')::int a from jsonb_each(r->'heroes') x(k,v) where k=any(who)) q),
  'foes',(select jsonb_object_agg(k,jsonb_strip_nulls(v||jsonb_build_object('burst',((v->>'burst')::int*2*early+(100+early)/2)/(100+early),
     'moves',(select jsonb_agg(case when m ? 'poison' then m||jsonb_build_object('poison',((m->>'poison')::int*2*early+(100+early)/2)/(100+early)) else m end order by i)
        from jsonb_array_elements(v->'moves') with ordinality y(m,i)))))
    from jsonb_each(r->'foes') x(k,v) where exists(select from jsonb_array_elements(e.fights) f where f->'foes' ? k)),
  'steps',(select jsonb_agg(jsonb_build_object('always',jsonb_build_array(case when i=jsonb_array_length(e.fights) then public.chapter_kind(e.no) else 'fight' end),
     'one_of','[]'::jsonb,'early',public.chapter_foe(e,i::int-1)->'early')||extra order by i) from jsonb_array_elements(e.fights) with ordinality f(v,i)))
  ||case when r ? 'gear' then jsonb_build_object('gear',case when seat is null then r->'gear' else (r->'gear')-seat end) else '{}' end;
end $$;

create or replace function public.chapter_first(p public.player_chapter_runs, fight integer, seed bigint)
returns jsonb language plpgsql stable set search_path='' as $$
declare e public.content_episodes; seat text:=public.chapter_seat(p); kind text:=p.rules#>>array['steps',fight::text,'always','0']; one jsonb; s jsonb; pct int;
begin
 select * into strict e from public.content_episodes x where x.chapter=p.chapter and x.no=p.no;
 one:=p.rules||jsonb_build_object('steps',jsonb_build_array(p.rules->'steps'->fight),'packs',jsonb_build_object(kind,jsonb_build_array(e.fights->fight->'foes')));
 s:=public.trip_new(one,array(select x from unnest(p.front||seat) x where x is not null order by x),seed,'{}');
 s:=s||jsonb_build_object('gifts',coalesce((select jsonb_agg(g->'id') from jsonb_array_elements(p.rules->'gifts') g),'[]'),
  'party',(select jsonb_agg(v||coalesce(p.hp->(v->>'id'),'{"hp":0}') order by i) from jsonb_array_elements(s->'party') with ordinality x(v,i)));
 s:=public.trip_play(one,s,array['w:'||kind])||jsonb_build_object('road','[]'::jsonb,'step',fight,'items','{}'::jsonb);
 pct:=(public.chapter_foe(e,fight)->>'hp')::int;
 return jsonb_set(s,'{fight,foes}',(select jsonb_agg(v||jsonb_build_object('hp',n,'max',n) order by i) from jsonb_array_elements(s#>'{fight,foes}') with ordinality x(v,i)
  cross join lateral (select greatest(1,((v->>'max')::bigint*pct+5000)/10000)::int n) q));
end $$;

create or replace function public.chapter_row(p public.player_chapter_runs)
returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('id',p.fight,'count',cardinality(p.fight_moves),'status',p.fight_status,'state',p.fight_state,'gains','{}'::jsonb);
$$;
create or replace function public.chapter_stars(bits integer)
returns jsonb language sql immutable set search_path='' as $$ select jsonb_build_array(bits&1>0,bits&2>0,bits&4>0); $$;

create or replace function public.chapter_view(p public.player_chapter_runs)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'step',p.step,'status',p.status,'stage',p.stage,'chapter',p.chapter,'no',p.no,'title',e.title,
  'kind',public.chapter_kind(p.no),'level',(p.chapter-1)*10+p.no,'region',p.land,'bg',e.bg,'again',p.again,
  'fights',(select jsonb_agg(f->'foes' order by i) from jsonb_array_elements(e.fights) with ordinality x(f,i)),'at',p.at,
  'team',(select jsonb_agg(jsonb_build_object('id',k)||(p.hp->k) order by i) from unnest(p.team) with ordinality x(k,i)),
  'front',p.front,'turns',p.turns,'limit',e.turns,'rise',public.chapter_setting('rise',25),
  'before',case when p.stage='fight' and p.at=0 and p.fight_moves='{}' then p.before else '{}' end,
  'fight',case when p.stage='fight' then jsonb_build_object('run',public.chapter_row(p),'absent',public.chapter_seat(p)) end,
  'fought',case when p.again=0 and p.stage in ('break','end') and p.fight_status<>'on' then jsonb_build_object('first',p.fight_first,'moves',p.fight_moves) end,
  'end',p.got)
 from public.content_episodes e where e.chapter=p.chapter and e.no=p.no;
$$;
create or replace function public.chapter_answer(p public.player_chapter_runs)
returns jsonb language sql stable set search_path='' as $$ select jsonb_build_object('run',public.chapter_view(p),'rules',nullif(p.rules,'{}')); $$;

create or replace function public.chapter_save(p public.player_chapter_runs, call jsonb)
returns public.player_chapter_runs language plpgsql set search_path='' as $$
begin
 p.step:=p.step+1; p.last:=call;
 update public.player_chapter_runs set status=p.status,stage=p.stage,step=p.step,at=p.at,front=p.front,hp=p.hp,rules=p.rules,
  fight=p.fight,fight_status=p.fight_status,fight_first=p.fight_first,fight_state=p.fight_state,fight_moves=p.fight_moves,
  wins=p.wins,turns=p.turns,fell=p.fell,hunted=p.hunted,got=p.got,last=p.last,updated_at=clock_timestamp(),
  ended_at=case when p.status<>'on' then clock_timestamp() end where id=p.id;
 return p;
end $$;

-- 경험치를 더한 뒤의 레벨. 상한에 닿으면 남는 것은 버린다
create or replace function public.chapter_grow(lvl integer, xp integer, more integer, cap integer, out level integer, out rest integer, out used integer)
language plpgsql stable set search_path='' as $$
declare need int;
begin
 level:=lvl; rest:=xp+more; used:=more;
 while level<cap loop
  select l.need into strict need from public.content_chapter_levels l where l.level=chapter_grow.level;
  exit when rest<need;
  rest:=rest-need; level:=level+1;
 end loop;
 if level>=cap then used:=greatest(0,more-rest); rest:=0; end if;
end $$;

create or replace function public.chapter_shard(uid uuid, who text, n integer, info jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare total int;
begin
 insert into public.player_heroes as x(player,hero,grade,shards,learned,equipped)
  values(uid,who,(info->>'level')::int,n,array(select jsonb_array_elements_text(info->'learned')),array(select jsonb_array_elements_text(info->'skills')))
  on conflict(player,hero) do update set shards=x.shards+excluded.shards returning shards into total;
 return jsonb_build_object('was',total-n,'got',n);
end $$;

-- 장비는 지금 원정의 표에서 뽑는다. 처음 이긴 에피소드는 그 종류대로, 다시 이기면 보통 싸움처럼
create or replace function public.chapter_drop(uid uuid, land text, source uuid, seat integer, kind text)
returns jsonb language plpgsql set search_path='' as $$
declare q public.player_runs;
begin
 q.id:=source; q.player:=uid; q.land:=land; q.at:=seat; q.fight_status:='won';
 q.road:=(select jsonb_agg(jsonb_build_object('kind',kind)) from generate_series(0,seat));
 return public.gear_drop(q,'moves');
end $$;

-- 판을 끝낸다: 경험치, 별, 조각, 장비, 합류, 다음 에피소드. won은 이긴 판, tried는 해 본 판, bits는 마지막에 받은 별, best는 가장 적은 차례
create or replace function public.chapter_settle(p public.player_chapter_runs, won integer, tried integer, bits integer, best integer)
returns public.player_chapter_runs language plpgsql set search_path='' as $$
declare
 uid uuid:=p.player; e public.content_episodes; old public.player_chapters; fresh boolean; more int; k text; h jsonb; g record; was jsonb; now_ jsonb;
 people jsonb:='[]'; shards jsonb:='{}'; gear jsonb:='[]'; one jsonb; joined text[]:='{}'; tale text[]:='{}'; mate text; dishes jsonb:='[]'; hint text; next_ jsonb; opened int; n int; i int; levels int:=0; low int; lowest text; cap int; kind text:=public.chapter_kind(p.no);
begin
 if p.got is not null then raise exception 'not now'; end if;
 select * into strict e from public.content_episodes x where x.chapter=p.chapter and x.no=p.no;
 select * into strict old from public.player_chapters x where x.player=uid and x.chapter=p.chapter and x.no=p.no for update;
 fresh:=won>0 and old.wins=0;
 more:=(e.xp*won+case when tried>won then e.xp*public.chapter_setting('lose_xp',50)/100 else 0 end)*case when p.again>0 then public.chapter_setting('again_xp',20) else 100 end/100;
 foreach k in array p.team loop
  h:=p.pow0->'heroes'->k;
  insert into public.player_hero_levels(player,hero) values(uid,k) on conflict do nothing;
  -- 하던 사이에 먹은 끼니가 있을 수 있어 지금 레벨에 더한다
  select l.level,l.xp into g from public.player_hero_levels l where l.player=uid and l.hero=k for update;
  select greatest((h->>'cap')::int,public.chapter_cap(max(x.grade))) into cap from public.player_heroes x where x.player=uid and (k='me' or x.hero=k);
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
  update public.player_chapters x set wins=x.wins+won,stars=x.stars|bits|1,best_turns=least(x.best_turns,best),first_at=coalesce(x.first_at,now())
   where x.player=uid and x.chapter=p.chapter and x.no=p.no;
  n:=case when fresh then case kind when 'elite' then public.chapter_setting('shard_elite',2) when 'boss' then public.chapter_setting('shard_boss',3) else 0 end else 0 end;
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
    select public.chapter_cap(x.grade) into cap from public.player_heroes x where x.player=uid and x.hero=mate;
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
 if won=0 and tried>0 and cardinality(e.hints)>0 then
  select e.hints[1+count(*)%cardinality(e.hints)] into hint from public.player_chapter_runs x where x.player=uid and x.chapter=p.chapter and x.no=p.no and x.status='lost' and x.id<>p.id;
 end if;
 -- 보통 싸움에서 졌고 그 싸움에 큰 공격을 하는 적이 있으면 끊는 법을 알려 준다
 if won=0 and tried>0 and cardinality(e.hints)=0 and exists(select from public.content_trip_foes t
   where e.fights->p.at->'foes' ? t.id and t.moves @> '[{"t":"big"}]') then
  hint:='붉은 예고는 큰 공격입니다. 때려서 주황 눈금을 모두 없애면 끊을 수 있습니다.';
 end if;
 p.stage:='end';
 p.got:=jsonb_build_object('won',won>0 and won=tried,'stars',public.chapter_stars(case when won>0 then bits else 0 end),'had',public.chapter_stars(old.stars),'turns',p.turns,'limit',e.turns,
  'heroes',people,'shards',shards,'gear',gear,'foods',dishes,'opened',jsonb_build_object('episode',next_,'chapter',opened),'joined',joined,'after',tale,
  'level',(p.chapter-1)*10+p.no,'mean',levels/cardinality(p.team),'lowest',lowest,'hint',hint,'wins',won,'tried',tried);
 return p;
end $$;

-- 에피소드가 열렸는지: 앞의 것을 이겼다
create or replace function public.chapter_opened(uid uuid, chapter integer, no integer)
returns boolean language sql stable set search_path='' as $$
 select exists(select from public.content_chapters c where c.no=chapter_opened.chapter and c.enabled)
  and (chapter=1 and no=1 or exists(select from public.player_chapters x where x.player=uid and x.wins>0
   and (x.chapter,x.no)=(case when chapter_opened.no=1 then chapter_opened.chapter-1 else chapter_opened.chapter end,case when chapter_opened.no=1 then 10 else chapter_opened.no-1 end)));
$$;

create or replace function public.chapter_start(chapter integer, no integer, team text[], again boolean default false, times integer default 1)
returns jsonb language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare
 uid uuid:=public.chapter_me(); p public.player_chapter_runs; e public.content_episodes; old public.player_chapters; b public.player_chapter_book;
 call jsonb:=jsonb_build_array('start',chapter_start.chapter,chapter_start.no,chapter_start.team,chapter_start.again,chapter_start.times);
 roster jsonb; who text[]; health int; seat text; n int:=0; dice bigint;
begin
 insert into public.player_chapter_book(player) values(uid) on conflict do nothing;
 select * into b from public.player_chapter_book x where x.player=uid for update;
 select * into p from public.player_chapter_runs x where x.player=uid and x.status='on' for update;
 if found then
  if p.last=call and p.step=0 and p.fight_moves='{}' then return public.chapter_answer(p); end if;
  raise exception 'already on';
 end if;
 select hp into health from public.profiles where id=uid;
 if not found then raise exception 'no profile'; end if;
 if health<=0 then raise exception 'player is down'; end if;
 select * into e from public.content_episodes x where x.chapter=chapter_start.chapter and x.no=chapter_start.no and x.enabled;
 if not found then raise exception 'bad episode'; end if;
 if not public.chapter_opened(uid,e.chapter,e.no) then raise exception 'locked'; end if;
 insert into public.player_chapters(player,chapter,no) values(uid,e.chapter,e.no) on conflict do nothing;
 select * into old from public.player_chapters x where x.player=uid and x.chapter=e.chapter and x.no=e.no for update;
 if chapter_start.again then
  -- 답을 못 받아 다시 보낸 것이면 아직 닫지 않은 그 결과를 준다
  select * into p from public.player_chapter_runs x where x.player=uid and not x.seen order by x.created_at desc limit 1;
  if found and p.again>0 and p.last=call then return public.chapter_answer(p); end if;
  p:=null;
  if old.wins=0 then raise exception 'not won'; end if;
  if (times in (1,5)) is not true then raise exception 'bad times'; end if;
  n:=least(times,public.chapter_setting('again_day',30)-case when b.again_day=public.chapter_day() then b.again_n else 0 end);
  if n<1 then raise exception 'no more today'; end if;
 end if;
 roster:=public.trek_roster(uid);
 if array_ndims(chapter_start.team) is distinct from 1 or cardinality(chapter_start.team) not between 2 and 5 or chapter_start.team[1] is distinct from 'me'
  or (select count(distinct x) from unnest(chapter_start.team) x where roster ? x)<>cardinality(chapter_start.team) then raise exception 'bad party'; end if;
 p.id:=gen_random_uuid(); p.player:=uid; p.chapter:=e.chapter; p.no:=e.no; p.status:='on'; p.step:=0; p.again:=n; p.at:=0;
 p.team:=chapter_start.team; p.front:=array(select x from unnest(p.team[2:3]) x order by x);
 select region into strict p.land from public.content_chapters where no=e.chapter;
 if cardinality(p.team)=2 then select min(k) into seat from jsonb_object_keys(roster) k where k<>all(p.team); end if;
 p.pow0:=public.chapter_snapshot(uid,roster,p.team||case when seat is not null then array[seat] else '{}' end);
 p.hp:=(select jsonb_object_agg(k,jsonb_build_object('hp',v#>'{stats,hp}','max',v#>'{stats,hp}')) from jsonb_each(p.pow0->'heroes') x(k,v) where k=any(p.team));
 p.rules:=case when n>0 then '{}' else public.chapter_rules(p) end; p.fight:=gen_random_uuid(); p.fight_status:='on'; p.fight_moves:='{}'; p.wins:=0; p.turns:=0; p.fell:=false; p.seen:=false;
 p.before:=case when old.tries=0 and public.story_on() then e.before else '{}' end; p.last:=call;
 p.stage:='fight';
 if n=0 then
  dice:=1+floor(random()*2147483645)::bigint;
  p.fight_first:=public.chapter_first(p,0,dice); p.fight_state:=p.fight_first;
 end if;
 update public.player_chapter_runs x set seen=true where x.player=uid and not x.seen;
 update public.player_chapters x set tries=x.tries+1 where x.player=uid and x.chapter=e.chapter and x.no=e.no;
 update public.player_chapter_book x set team=p.team where x.player=uid;
 insert into public.player_chapter_runs(id,player,chapter,no,land,stage,again,team,front,hp,pow0,rules,fight,fight_first,fight_state,before,last)
  values(p.id,uid,p.chapter,p.no,p.land,p.stage,p.again,p.team,p.front,p.hp,p.pow0,p.rules,p.fight,p.fight_first,p.fight_state,p.before,p.last);
 if n>0 then
  -- 되풀이는 싸우지 않고 그 수만큼 이긴 것으로 친다. 별과 차례는 전에 이긴 가장 좋은 것
  p.status:='won'; p.fight_status:='won'; p.wins:=n*jsonb_array_length(e.fights); p.turns:=old.best_turns;
  p.hunted:=jsonb_build_object('kind',public.chapter_kind(e.no),'foes',(select jsonb_agg(k) from generate_series(1,n) t cross join jsonb_array_elements(e.fights) f cross join jsonb_array_elements(f->'foes') k));
  p:=public.chapter_settle(p,n,n,old.stars,old.best_turns);
  p:=public.chapter_save(p,call);
 end if;
 return public.chapter_answer(p);
end $$;

-- 이긴 뒤의 체력과 독을 다음 싸움에 잇는다. 쓰러진 사람은 일어난다(chapterCarry와 같은 셈)
create or replace function public.chapter_carry(hp jsonb, state jsonb)
returns jsonb language sql stable set search_path='' as $$
 select hp||coalesce(jsonb_object_agg(v->>'id',case when (v->>'hp')::int>0 then jsonb_strip_nulls(jsonb_build_object('hp',v->'hp','max',v->'max','poison',v->'poison'))
   else jsonb_build_object('max',v->'max','hp',((v->>'max')::int*public.chapter_setting('rise',25)+50)/100) end),'{}')
 from jsonb_array_elements(state->'party') v where hp ? (v->>'id');
$$;

create or replace function public.chapter_bits(fell boolean, turns integer, most integer)
returns integer language sql immutable set search_path='' as $$ select 1+case when fell then 0 else 2 end+case when turns<=most then 4 else 0 end; $$;

create or replace function public.chapter_moves(fight uuid, after integer, picks text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=public.chapter_me(); p public.player_chapter_runs; e public.content_episodes; had int; known text[]; more text[]; state jsonb;
begin
 select * into p from public.player_chapter_runs x where x.player=uid and x.fight=chapter_moves.fight for update;
 if not found then raise exception 'no run'; end if;
 if after is null or after<0 or picks is null or array_ndims(picks)>1 or cardinality(picks)>80
  or exists(select from unnest(picks) x where x is null or length(x)>48) then raise exception 'bad move'; end if;
 picks:=array(select x from unnest(picks) x);
 had:=cardinality(p.fight_moves);
 if after>had then raise exception 'out of step'; end if;
 known:=p.fight_moves[after+1:after+cardinality(picks)];
 if picks[1:cardinality(known)] is distinct from known then raise exception 'out of step'; end if;
 more:=picks[cardinality(known)+1:];
 if cardinality(more)=0 then
  return jsonb_build_object('row',public.chapter_row(p),'run',case when p.fight_status<>'on' then public.chapter_view(p) end);
 end if;
 if p.status<>'on' or p.stage<>'fight' then raise exception 'run over'; end if;
 select * into strict e from public.content_episodes x where x.chapter=p.chapter and x.no=p.no;

 if had+cardinality(more)>2000 then raise exception 'too long'; end if;
 state:=public.trip_play(p.rules,p.fight_state,more);
 p.fight_state:=state; p.fight_moves:=p.fight_moves||more;
 if state->>'phase'<>'end' then
  update public.player_chapter_runs x set fight_moves=p.fight_moves,fight_state=state,updated_at=clock_timestamp() where x.id=p.id;
  return jsonb_build_object('row',public.chapter_row(p),'run',null);
 end if;
 p.turns:=p.turns+(state->>'turns')::int;
 if not (state->>'won')::boolean then
  p.fight_status:='lost'; p.status:='lost'; p:=public.chapter_settle(p,0,1,0,null);
 else
  p.fight_status:='won'; p.wins:=p.wins+1;
  p.fell:=p.fell or exists(select from jsonb_array_elements(state->'party') v where v->>'hp'='0' and p.hp ? (v->>'id'));
  p.hp:=public.chapter_carry(p.hp,state);
  p.hunted:=jsonb_build_object('kind',p.rules#>array['steps',p.at::text,'always','0'],'foes',e.fights->p.at->'foes');
  if p.at+1<jsonb_array_length(e.fights) then p.at:=p.at+1; p.stage:='break';
  else p.status:='won'; p:=public.chapter_settle(p,1,1,public.chapter_bits(p.fell,p.turns,e.turns),p.turns); end if;
 end if;
 p:=public.chapter_save(p,'["moves"]');
 return jsonb_build_object('row',public.chapter_row(p),'run',public.chapter_view(p));
end $$;

create or replace function public.chapter_next(run uuid, step integer, front text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); p public.player_chapter_runs; call jsonb; two text[];
begin
 select * into p from public.player_chapter_runs x where x.player=uid and x.id=run for update;
 if not found then raise exception 'no run'; end if;
 two:=array(select x from unnest(chapter_next.front) x order by x); call:=jsonb_build_array('next',two);
 if p.step-1=chapter_next.step and p.last=call then return public.chapter_answer(p); end if;
 if p.status<>'on' then raise exception 'run over'; end if;
 if p.step is distinct from chapter_next.step then raise exception 'out of step'; end if;
 if p.stage<>'break' then raise exception 'not now'; end if;
 if cardinality(two)<>least(2,cardinality(p.team)-1) or (select count(distinct x) from unnest(two) x where x<>'me' and x=any(p.team))<>cardinality(two) then raise exception 'bad party'; end if;
 if two<>p.front then p.front:=two; p.rules:=public.chapter_rules(p); end if;
 p.stage:='fight'; p.fight:=gen_random_uuid(); p.fight_status:='on'; p.fight_moves:='{}';
 p.fight_first:=public.chapter_first(p,p.at,1+floor(random()*2147483645)::bigint); p.fight_state:=p.fight_first;
 p:=public.chapter_save(p,call);
 return public.chapter_answer(p);
end $$;

create or replace function public.chapter_quit(run uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); p public.player_chapter_runs;
begin
 select * into p from public.player_chapter_runs x where x.player=uid and x.id=run for update;
 if not found then raise exception 'no run'; end if;
 if p.status='on' then p.status:='quit'; p:=public.chapter_settle(p,0,0,0,null); p:=public.chapter_save(p,'["quit"]'); end if;
 return public.chapter_answer(p);
end $$;

create or replace function public.chapter_done(run uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); s text;
begin
 select status into s from public.player_chapter_runs x where x.player=uid and x.id=run for update;
 if not found then raise exception 'no run'; end if;
 if s='on' then raise exception 'not now'; end if;
 update public.player_chapter_runs set seen=true where id=run and not seen;
 return null;
end $$;

-- 요리를 먹여 경험치를 준다. 한 사람에 하루 세 끼
create or replace function public.chapter_feed(hero text, food text, count integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); roster jsonb:=public.trek_roster(uid); boost jsonb; l public.player_hero_levels; f record; g record; cap int; was jsonb; ate int; had jsonb; who text:=chapter_feed.hero; dish text:=chapter_feed.food; amount int:=chapter_feed.count;
begin
 if (roster ? who) is not true then raise exception 'bad hero'; end if;
 select x.food,x.xp,d.name into f from public.content_chapter_foods x join public.foods d on d.id=x.food and d.enabled where x.food=dish;
 if not found then raise exception 'bad food'; end if;
 if amount is null or amount<1 then raise exception 'not enough'; end if;
 insert into public.player_hero_levels(player,hero) values(uid,who) on conflict do nothing;
 select * into l from public.player_hero_levels x where x.player=uid and x.hero=who for update;
 ate:=case when l.meal_day=public.chapter_day() then l.meals else 0 end;
 if ate+amount>public.chapter_setting('meals',3) then raise exception 'full today'; end if;
 cap:=public.chapter_cap_of(who,roster);
 if l.level>=cap then raise exception 'at the cap'; end if;
 boost:=public.chapter_boost(roster,public.trek_snapshot(uid,roster)#>'{bare,me}');
 was:=public.chapter_level(who,l.level,l.xp,cap,boost->who);
 had:=public.food_take(uid,dish,amount);
 select * into g from public.chapter_grow(l.level,l.xp,f.xp*amount,cap);
 update public.player_hero_levels x set level=g.level,xp=g.rest,meals=ate+amount,meal_day=public.chapter_day() where x.player=uid and x.hero=who;
 return jsonb_build_object('hero',public.chapter_heroes(uid,roster,boost)->who,
  'gain',jsonb_build_object('id',who,'name',coalesce(roster->who->>'name',(select name from public.content_trip_heroes where id=who)),'was',was,
    'now',public.chapter_level(who,g.level,g.rest,cap,boost->who),'xp',g.used,'capped',g.level>=cap),
  'food',jsonb_build_object('id',dish,'name',f.name,'count',had->'left','xp',f.xp));
end $$;

create or replace function public.chapter_boxes(uid uuid, chapter integer)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_agg(jsonb_build_object('stars',n,'got',b.stars is not null,'ready',b.stars is null and q.stars>=n) order by n)
 from unnest(array[10,20,30]) n cross join (select coalesce(sum((x.stars&1)+(x.stars>>1&1)+(x.stars>>2&1)),0)::int stars
   from public.player_chapters x where x.player=uid and x.chapter=chapter_boxes.chapter) q
 left join public.player_chapter_boxes b on b.player=uid and b.chapter=chapter_boxes.chapter and b.stars=n;
$$;

-- 별 열은 장비, 스물은 초대장, 서른은 조각 묶음(마지막 편성의 동료마다)
create or replace function public.chapter_box(chapter integer, stars integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); box jsonb; land text; shards jsonb:='{}'; gear jsonb; invites int:=0; b public.player_chapter_book; roster jsonb; k text; n int:=public.chapter_setting('box_shards',2);
begin
 select * into b from public.player_chapter_book x where x.player=uid for update;
 select c.region into land from public.content_chapters c where c.no=chapter_box.chapter and c.enabled;
 select v into box from jsonb_array_elements(public.chapter_boxes(uid,chapter_box.chapter)) v where (v->>'stars')::int=chapter_box.stars;
 if land is null or box is null or box->>'got'='true' then raise exception 'bad box'; end if;
 if box->>'ready'='false' then raise exception 'not enough stars'; end if;
 insert into public.player_chapter_boxes(player,chapter,stars) values(uid,chapter_box.chapter,chapter_box.stars);
 if stars=10 then gear:=public.chapter_drop(uid,land,gen_random_uuid(),0,'elite');
 elsif stars=20 then
  insert into public.player_hero_draws as d(player,pool,invites) values(uid,'land',1) on conflict(player,pool) do update set invites=d.invites+1; invites:=1;
 else
  roster:=public.trek_roster(uid);
  foreach k in array b.team[2:] loop
   if roster ? k then shards:=shards||jsonb_build_object(k,public.chapter_shard(uid,k,n,roster->k)); end if;
  end loop;
 end if;
 return jsonb_build_object('box',box||'{"got":true,"ready":false}','shards',shards,'gear',gear,'invites',invites);
end $$;

-- 레벨 10, 20, 30마다 기술 하나의 갈래. 다음에 떠날 때부터 든다
create or replace function public.chapter_fork(hero text, pos integer, fork text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); roster jsonb:=public.trek_roster(uid); l public.player_hero_levels; f jsonb;
begin
 if (roster ? chapter_fork.hero) is not true then raise exception 'bad hero'; end if;
 insert into public.player_hero_levels(player,hero) values(uid,chapter_fork.hero) on conflict do nothing;
 select * into l from public.player_hero_levels x where x.player=uid and x.hero=chapter_fork.hero for update;
 f:=l.forks-chapter_fork.pos::text;
 if chapter_fork.fork is not null then
  if not exists(select from public.content_hero_moves m cross join lateral jsonb_array_elements(m.forks) z
    where m.hero=chapter_fork.hero and m.pos=chapter_fork.pos and roster->m.hero->'learned' ? m.id and z->>'id'=chapter_fork.fork) then raise exception 'bad fork'; end if;
  f:=f||jsonb_build_object(chapter_fork.pos::text,chapter_fork.fork);
 end if;
 if (select count(*) from jsonb_object_keys(f))>least(3,l.level/10) or chapter_fork.pos is null then raise exception 'bad fork'; end if;
 update public.player_hero_levels x set forks=f where x.player=uid and x.hero=chapter_fork.hero;
 return public.chapter_heroes(uid,roster,public.chapter_boost(roster,public.trek_snapshot(uid,roster)#>'{bare,me}'))->chapter_fork.hero;
end $$;

-- 한 사람의 갈래 화면. 배운 기술 가운데 갈래가 있는 것. patch는 바탕 값이고 화면이 heroes[].mul로 셈한다
create or replace function public.chapter_forks(hero text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); who text:=chapter_forks.hero; info jsonb:=public.trek_roster(uid)->who; lvl int; picked jsonb;
begin
 if info is null then raise exception 'bad hero'; end if;
 select l.level,l.forks into lvl,picked from public.player_hero_levels l where l.player=uid and l.hero=who;
 return jsonb_build_object('hero',who,'max',least(3,coalesce(lvl,1)/10),'picked',coalesce(picked,'{}'),
  'skills',coalesce((select jsonb_agg(jsonb_build_object('pos',m.pos,'id',m.id,'name',m.name,'act',m.act,
     'forks',(select jsonb_agg(jsonb_build_object('id',z->'id','name',z->'name','text',z->'text','sign',z->'sign','patch',z->'patch') order by i) from jsonb_array_elements(m.forks) with ordinality x(z,i))) order by m.pos)
    from public.content_hero_moves m where m.hero=who and m.forks is not null and info->'learned' ? m.id),'[]'));
end $$;

-- 볼 수 있는 이야기: 도전한 에피소드의 앞, 이긴 에피소드의 뒤
create or replace function public.chapter_story(scene text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me(); s public.content_story_scenes; mate text; names jsonb;
begin
 select * into s from public.content_story_scenes c where c.id=scene and (c.enabled or c.section='episode');
 if not found or not public.story_on() or not exists(select from public.player_chapters x join public.content_episodes e using(chapter,no) where x.player=uid
   and (x.tries>0 and scene=any(e.before) or x.wins>0 and (scene=any(e.after) or scene=any(e.known)))) then raise exception 'no story'; end if;
 select team[2] into mate from public.player_chapter_book where player=uid;
 insert into public.player_story_scenes as h(player,scene,companion,moment) values(uid,s.id,coalesce(mate,'barista'),'chapter')
  on conflict on constraint player_story_scenes_pkey do update set moment='chapter',companion=excluded.companion where h.seen_at is null;
 select companion into mate from public.player_story_scenes h where h.player=uid and h.scene=s.id;
 select jsonb_object_agg(n.id,public.story_display(uid,n.id,n.name)) into names from public.content_npcs n
  where n.id=mate or n.id=s.series or n.id in (select v#>>'{}' from jsonb_path_query(s.script,'$.**."누가"') v);
 -- 말하는 적의 이름은 적의 표에서 온다
 names:=coalesce((select jsonb_object_agg(f.id,f.name) from public.content_trip_foes f where f.id in (select v#>>'{}' from jsonb_path_query(s.script,'$.**."누가"') v)),'{}')
  ||coalesce(names,'{}')||jsonb_build_object('shade','???','lord','성의 주인','drowned','물에 잠긴 혼','yama','염라 군주');
 return jsonb_build_object('id',s.id,'npc',s.series,'seq',s.seq,'title',s.title,'slot',s.slot,
  'reveal',case when s.section='meets' then (select name from public.content_npcs where id=s.series) end,'call',public.story_call(uid),
  'backdrop',s.backdrop,'script',s.script,'ending',false,'again',exists(select from public.player_story_scenes h where h.player=uid and h.scene=s.id and h.seen_at is not null),'companion',mate,
  'flags',jsonb_build_object('이름이_있는_동료',mate in ('resident_03','resident_04','resident_05','resident_08','resident_10','resident_11')
   or exists(select from public.content_story_scenes m where m.section='meets' and m.series=mate and mate<>'namekeeper')),
  'memory',public.story_memory(uid),'cast',names);
end $$;

-- 있던 장면은 본 것으로 적어 갈림길 원정에서 또 나오지 않는다
create or replace function public.chapter_told(scene text, picks jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.chapter_me();
begin
 if exists(select from public.content_story_scenes c where c.id=scene and c.section='episode') then
  update public.player_story_scenes h set seen_at=now() where h.player=uid and h.scene=chapter_told.scene and h.seen_at is null;
 else perform public.story_done(scene,picks); end if;
 return null;
end $$;

create or replace function public.chapter_open()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); p public.player_chapter_runs; b public.player_chapter_book; roster jsonb; heroes jsonb; team text[]; eps jsonb; told boolean:=public.story_on(); here jsonb;
begin
 if uid is null then raise exception 'not signed in'; end if;
 if public.chapter_setting('on',0)<1 then return null; end if;
 if not exists(select from public.profiles where id=uid) then raise exception 'no profile'; end if;
 select * into p from public.player_chapter_runs where player=uid and not seen order by created_at desc limit 1;
 select * into b from public.player_chapter_book where player=uid;
 roster:=public.trek_roster(uid);
 heroes:=public.chapter_heroes(uid,roster,public.chapter_boost(roster,public.trek_snapshot(uid,roster)#>'{bare,me}'));
 team:=array(select x from unnest(b.team) with ordinality t(x,i) where roster ? x order by i);
 if cardinality(team)<2 then
  team:=array['me']||array(select h.id from public.content_trip_heroes h where roster ? h.id and h.id<>'me'
   order by (heroes->h.id->>'level')::int desc,(roster->h.id->>'level')::int desc,h.sort,h.id limit 4);
 end if;
 with x as (select e.*,s.stars,s.told shown,coalesce(s.wins,0) wins,s.best_turns,coalesce(s.tries,0) tries,
   lag(coalesce(s.wins,0)) over (order by e.chapter,e.no) prior
  from public.content_episodes e join public.content_chapters c on c.no=e.chapter and c.enabled
  left join public.player_chapters s on s.player=uid and s.chapter=e.chapter and s.no=e.no where e.enabled)
 select jsonb_agg(jsonb_build_object('chapter',chapter,'no',no,'title',title,'line',line,'kind',public.chapter_kind(no),'level',(chapter-1)*10+no,
   'fights',(select jsonb_agg(f->'foes' order by i) from jsonb_array_elements(fights) with ordinality y(f,i)),'turns',turns,'bg',bg,
   'open',prior is null or prior>0,'stars',public.chapter_stars(coalesce(stars,0)),'wins',wins,'best',best_turns,
   'before',case when told and tries>0 then before else '{}' end,
   'after',case when told and wins>0 then x.shown else '{}' end) order by chapter,no),
  coalesce((array_agg(jsonb_build_object('chapter',chapter,'no',no) order by chapter,no) filter(where wins=0 and (prior is null or prior>0)))[1],
   (array_agg(jsonb_build_object('chapter',chapter,'no',no) order by chapter desc,no desc))[1])
  into eps,here from x;
 return jsonb_build_object('episodes',eps,'now',here,'heroes',heroes,'team',team,
  'chapters',(select jsonb_agg(jsonb_build_object('no',c.no,'name',c.name,'part',c.part,'region',c.region,'ready',c.enabled,
     'open',public.chapter_opened(uid,c.no,1),
     'stars',case when c.enabled then (select coalesce(sum((x.stars&1)+(x.stars>>1&1)+(x.stars>>2&1)),0) from public.player_chapters x where x.player=uid and x.chapter=c.no) else 0 end,
     'boxes',case when c.enabled then public.chapter_boxes(uid,c.no) else '[]' end,
     'mate',case when c.enabled then (select jsonb_build_object('id',m.hero,'name',public.story_display(uid,m.hero,n.name),'joined',roster ? m.hero)
        from public.content_hero_people m join public.content_npcs n on n.id=m.hero where m.region=c.region and public.run_setting('people',0)=1) end) order by c.no)
    from public.content_chapters c),
  'again',jsonb_build_object('n',case when b.again_day=public.chapter_day() then b.again_n else 0 end,'max',public.chapter_setting('again_day',30)),
  'foods',(select coalesce(jsonb_agg(jsonb_build_object('id',f.food,'name',d.name,'count',s.count,'xp',f.xp) order by f.xp,d.sort,f.food),'[]')
    from public.food_stock s join public.content_chapter_foods f on f.food=s.food join public.foods d on d.id=f.food and d.enabled where s.player=uid and s.count>0),
  'foes',(select jsonb_object_agg(f.id,f.name) from public.content_trip_foes f join public.content_chapters c on c.region=f.region and c.enabled),
  'run',case when p.id is not null then public.chapter_view(p) end,'rules',nullif(p.rules,'{}'),
  'words',jsonb_build_object('tones',(select jsonb_object_agg(id,tone) from public.content_trip_heroes where roster ? id),'events','{}'::jsonb,'tales','{}'::jsonb,
    'lines',public.run_lines(uid,coalesce(p.land,'plain'))));
end $$;

-- 챕터를 켠다. 시험판을 닫고, 하던 판은 그만둔 것으로 치러 몫을 준다. 되돌리기는 chapter.on을 0으로만
create or replace function public.chapter_turn_on()
returns jsonb language plpgsql set search_path='' as $$
declare p public.player_treks; n int:=0;
begin
 update public.content_settings set value=0 where key='trek.on';
 for p in select * from public.player_treks where status='on' for update loop
  if p.stage='start' then update public.player_treks set status='quit',seen=true,ended_at=clock_timestamp(),got='{}' where id=p.id;
  else p.status:=case when p.stage='lord' then 'won' else 'quit' end; perform public.trek_save(p,'["quit"]'); n:=n+1; end if;
 end loop;
 update public.content_settings set value=1,enabled=true where key='chapter.on';
 return jsonb_build_object('settled',n);
end $$;

-- 부탁의 사냥은 챕터에서 이긴 것도 센다. node는 hunted에 있고, 되풀이는 이긴 무리를 모두 한 번에 담는다
do $patch$
declare x text[]; def text;
begin
 foreach x slice 1 in array array[
  ['quest_progress',$a$    when 'player_runs' then$a$,$a$    when 'player_chapter_runs' then
      me:=new.player; event:='run'; region:=new.land; node:=new.hunted; won:=true;
    when 'player_runs' then$a$],
  ['journey_hunt',$a$ else
  node:=public.run_pack_node(new);$a$,$a$ elsif tg_table_name='player_chapter_runs' then node:=new.hunted;
 else
  node:=public.run_pack_node(new);$a$]] loop
  select replace(pg_get_functiondef(oid),chr(13),'') into strict def from pg_proc where oid=('public.'||x[1]||'()')::regprocedure;
  continue when position('player_chapter_runs' in def)>0;
  if length(def)-length(replace(def,x[2],''))<>length(x[2]) then raise exception 'unexpected body: %',x[1]; end if;
  execute replace(def,x[2],x[3]);
 end loop;
end $patch$;
drop trigger if exists quest_progress on public.player_chapter_runs;
create trigger quest_progress after update of wins on public.player_chapter_runs for each row when (new.wins>old.wins) execute function public.quest_progress();
drop trigger if exists journey_hunt on public.player_chapter_runs;
create trigger journey_hunt after update of wins on public.player_chapter_runs for each row when (new.wins>old.wins) execute function public.journey_hunt();

do $$ declare f record; begin
 for f in select p.oid::regprocedure id,p.proname in ('chapter_open','chapter_start','chapter_moves','chapter_next','chapter_quit','chapter_done','chapter_feed','chapter_box','chapter_fork','chapter_forks','chapter_story','chapter_told') as call
  from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'chapter\_%' loop
  execute format('revoke all on function %s from public, anon, authenticated',f.id);
  if f.call then execute format('grant execute on function %s to authenticated',f.id); end if;
 end loop;
end $$;

-- 방어력: 맞는 피해에 100/방어를 곱한다. rules.heroes에 def가 없으면 100이라 모든 수가 전과 같다(scripts/trip-parity.mjs).
do $patch$
declare id regprocedure:='public.trip_play(jsonb,jsonb,text[])'::regprocedure; def text; x text[]; pairs text[][]:=array[
 [$a$h_max integer[]; h_sh integer[];$a$,$a$h_max integer[]; h_def integer[]; h_sh integer[];$a$],
 [$a$  if f_kind is not null then$a$,$a$  h_def:=array(select coalesce((r#>>array['heroes',k.id,'def'])::int,100) from unnest(h_id) with ordinality k(id,i) order by k.i);
  if f_kind is not null then$a$],
 -- 방전
 [$a$            blow := case when h_wet[p] > 0 then (n * c_wet + 50) / 100 else n end;
$a$,$a$            blow := case when h_wet[p] > 0 then (n * c_wet + 50) / 100 else n end;
            blow := (blow * 100 + h_def[p] / 2) / h_def[p];
$a$],
 -- 적의 공격
 [$a$            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
$a$,$a$            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
            blow := (blow * 100 + h_def[p] / 2) / h_def[p];
$a$],
 [$a$                  keep:=case when h_wet[peer]>0 and (m->>'volt')::boolean then (n*c_wet+50)/100 else n end;
$a$,$a$                  keep:=case when h_wet[peer]>0 and (m->>'volt')::boolean then (n*c_wet+50)/100 else n end;
                  keep:=(keep*100+h_def[peer]/2)/h_def[peer];
$a$],
 -- 낙뢰
 [$a$          if h_wet[p] > 0 then n := (n * c_wet + 50) / 100; end if;
          block := least(h_sh[p], n);$a$,$a$          if h_wet[p] > 0 then n := (n * c_wet + 50) / 100; end if;
          n := (n * 100 + h_def[p] / 2) / h_def[p];
          block := least(h_sh[p], n);$a$],
 -- 떨어지는 별
 [$a$            block := least(h_sh[p], sky_n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (sky_n - block));
            if sky_n>block and$a$,$a$            blow := (sky_n * 100 + h_def[p] / 2) / h_def[p];
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if blow>block and$a$]];
begin
 select replace(pg_get_functiondef(oid),chr(13),'') into strict def from pg_proc where oid=id;
 if position('h_def' in def)>0 then return; end if;
 foreach x slice 1 in array pairs loop
  if (length(def)-length(replace(def,x[1],'')))<>length(x[1]) then raise exception 'unexpected body of trip_play: %',x[1]; end if;
  def:=replace(def,x[1],x[2]);
 end loop;
 execute def;
end $patch$;

-- 내용. 다시 돌리면 이 파일의 값으로 돌아간다. 4챕터부터는 줄만 더하고 enabled를 켠다(부 나누기는 이야기의 큰 줄거리를 따른다)
insert into public.content_chapters(no,region,name,part,enabled,rich)
 select g.sort,g.id,case g.id when 'plain' then '버려진 평원' else g.name end,case when g.sort<=3 then 1 when g.sort<=7 then 2 when g.sort<=10 then 3 else 4 end,g.sort<=3,g.sort>3
 from public.content_plain_regions g where g.sort between 1 and 14
on conflict(no) do update set name=excluded.name,part=excluded.part,enabled=excluded.enabled,rich=excluded.rich;
-- 명단에 있는 사람만 넣는다. 명단이 늘면 이 파일을 다시 돌려 채운다
insert into public.content_chapter_growth(hero,atk,def,hp,atk_up,def_up,hp_up)
 select v.* from (values
 ('barista',109,100,235,240,100,260),
 ('cavepainter',102,100,268,270,100,230),
 ('chef',100,100,240,270,100,230),
 ('doctor',115,100,234,240,100,260),
 ('duneguide',104,100,243,240,100,260),
 ('eggkeeper',97,100,244,230,110,260),
 ('explorer',102,100,245,270,100,230),
 ('gatekeeper',100,100,240,230,110,260),
 ('glassblower',91,100,246,270,100,230),
 ('labor',100,100,240,230,110,260),
 ('lamplighter',100,100,252,240,100,260),
 ('letterdiver',98,100,257,270,100,230),
 ('me',100,100,264,250,100,250),
 ('mirrorkeeper',100,100,258,230,110,260),
 ('namekeeper',105,100,204,240,100,260),
 ('resident_03',135,100,360,240,100,260),
 ('resident_04',100,100,294,230,110,260),
 ('resident_05',98,100,269,270,100,230),
 ('resident_08',94,100,265,270,100,230),
 ('resident_10',120,100,255,270,100,230),
 ('resident_11',100,100,294,240,100,260),
 ('ringsmith',104,100,268,240,100,260),
 ('rosekeeper',109,100,242,240,100,260),
 ('shepherd',104,100,294,230,110,260),
 ('smith',113,100,326,230,110,260),
 ('stargazer',107,100,219,270,100,230),
 ('trapper',97,100,227,270,100,230),
 ('visitor_01',97,100,232,270,100,230),
 ('visitor_02',97,100,204,230,110,260),
 ('visitor_03',97,100,233,230,110,260),
 ('visitor_04',98,100,230,230,110,260),
 ('visitor_05',100,100,216,240,100,260),
 ('visitor_06',100,100,210,240,100,260),
 ('visitor_07',93,100,229,230,110,260),
 ('visitor_08',105,100,221,240,100,260),
 ('visitor_09',88,100,173,270,100,230),
 ('visitor_10',89,100,214,270,100,230),
 ('visitor_11',100,100,234,240,100,260),
 ('visitor_12',93,100,208,230,110,260),
 ('visitor_13',91,100,184,270,100,230),
 ('watcher',103,100,229,270,100,230)
 ) v(hero,atk,def,hp,atk_up,def_up,hp_up) join public.content_hero_roster r on r.hero=v.hero
on conflict(hero) do update set atk=excluded.atk,def=excluded.def,hp=excluded.hp,atk_up=excluded.atk_up,def_up=excluded.def_up,hp_up=excluded.hp_up;
insert into public.content_chapter_levels(level,need) select l,(array[50,60,70,80,90,105,120,135,150,170,190,210,230,250,270,295,320,345,370,400,430,460,490,520,550,585,620,655,690,730,770,810,850,890,930,975,1020,1065,1110,1160,1210,1260,1310,1360,1410,1465,1520,1575,1630,1690,1750,1810,1870,1930,1990,2055,2120,2185,2250,2320,2390,2460,2530,2600,2670,2745,2820,2895,2970,3050,3130,3210,3290,3370,3450,3535,3620,3705,3790,3880,3970,4060,4150,4240,4330,4425,4520,4615,4710,4810,4910,5010,5110,5210,5310,5415,5520,5625,5730,5840,5950,6060,6170,6280,6390,6505,6620,6735,6850,6970,7090,7210,7330,7450,7570,7695,7820,7945,8070,8200,8330,8460,8590,8720,8850,8985,9120,9255,9390,9530,9670,9810,9950,10090,10230,10375,10520,10665,10810,10960])[l] from generate_series(1,140) l
on conflict(level) do update set need=excluded.need;
-- 모두의 요리(all)는 능력치 하나의 요리보다 재료가 두 배쯤 든다
insert into public.content_chapter_foods(food,xp)
 select id,greatest(5,(round(4*power((case when stat='all' then 2 else 1 end*pct)::float8,1.5)/5)*5)::int) from public.foods where enabled and station<>'stall'
on conflict(food) do update set xp=excluded.xp;
insert into public.content_episodes(chapter,no,title,line,fights,turns,xp,before,after,known,bg,gift,hints) values
 (1,1,'받는 사람','["받는 사람 이름이 빈 편지.", "그 주인을 찾아 나선다."]','[{"foes":["rat","rat"],"atk":60,"hp":140},{"foes":["slime","rat"],"atk":36,"hp":120}]',5,50,'{ch1.1}','{e1.1.b}',null,'land-plain','{}','{}'::text[]),
 (1,2,'글자 없는 이정표','["들판의 갈림길.", "이정표에 글자가 없다."]','[{"foes":["dog"],"atk":130,"hp":115},{"foes":["slime","dog"],"atk":140,"hp":60}]',7,60,'{e1.2.a}','{e1.2.b}',null,'land-plain','{}','{}'::text[]),
 (1,3,'바퀴 빠진 수레','["길가에 버려진 수레.", "부치지 못한 짐이 실려 있다."]','[{"foes":["bandit"],"atk":155,"hp":70},{"foes":["bandit","rat"],"atk":168,"hp":44}]',6,70,'{e1.3.a}','{e1.3.b}',null,'land-plain','{"potato_soup": 3}','{}'::text[]),
 (1,4,'허수아비의 이름표','["버려진 밀밭의 허수아비.", "이름표가 비어 있다."]','[{"foes":["scarecrow","rat"],"atk":145,"hp":56},{"foes":["scarecrow","slime"],"atk":157,"hp":44}]',6,80,'{e1.4.a}','{e1.4.b}',null,'land-plain','{}','{}'::text[]),
 (1,5,'이정표 도둑','["고블린들이 사는 곳.", "뽑힌 이정표가 쌓여 있다."]','[{"foes":["spear","rat"],"atk":113,"hp":66},{"foes":["chief","archer"],"atk":151,"hp":60}]',9,90,'{e1.5.a}','{e1.5.b}',null,'land-plain','{}',array['고블린 저격수를 먼저 쓰러뜨리면 싸움이 훨씬 쉬워집니다.','붉은 예고는 큰 공격입니다. 때려서 주황 눈금을 모두 없애면 끊을 수 있습니다.']::text[]),
 (1,6,'먼저 피워진 불','["해가 진 우물가 쉼터.", "아무도 없는데 불이 있다."]','[{"foes":["archer","rat"],"atk":185,"hp":48},{"foes":["dog","dog"],"atk":200,"hp":44}]',6,105,'{e1.6.a}','{e1.6.b}',null,'camp-plain','{}','{}'::text[]),
 (1,7,'방울 소리','["숲으로 넘어가는 언덕.", "양의 방울 소리가 들린다."]','[{"foes":["boar","rat"],"atk":165,"hp":43},{"foes":["bandit","archer"],"atk":165,"hp":37},{"foes":["boar","slime"],"atk":180,"hp":33}]',9,120,'{e1.7.a}','{e1.7.b}',null,'land-plain','{}','{}'::text[]),
 (1,8,'구름이','["덤불에 걸린 새끼 양.", "방울 안에 이름이 있다."]','[{"foes":["dog","dog"],"atk":140,"hp":54},{"foes":["spear","rat"],"atk":140,"hp":52},{"foes":["scarecrow","spear"],"atk":152,"hp":50}]',9,135,'{e1.8.a}','{e1.8.b}',null,'land-plain','{}','{}'::text[]),
 (1,9,'검은 기사','["언덕길을 막은 기사.", "누구를 지키는지 잊었다."]','[{"foes":["bandit","spear"],"atk":160,"hp":34},{"foes":["archer","dog","rat"],"atk":160,"hp":33},{"foes":["knight"],"atk":175,"hp":29}]',9,150,'{e1.9.a}','{e1.9.b}',null,'land-plain','{}','{}'::text[]),
 (1,10,'언덕의 짐승','["숲으로 가는 마지막 언덕.", "큰 짐승이 발을 구른다."]','[{"foes":["boar","rat"],"atk":60,"hp":72},{"foes":["scarecrow","spear"],"atk":60,"hp":70},{"foes":["minotaur"],"atk":71,"hp":128}]',14,170,'{e1.10.a}','{shepherd.1}','{e1.10.b}','land-plain','{}',array['군주의 큰 공격을 끊으면 군주는 그 차례를 쉽니다. 때려서 주황 눈금을 모두 없애면 끊깁니다.','앞의 두 싸움에서 잃은 체력은 군주와 싸울 때까지 이어집니다.']::text[]),
 (2,1,'숲 어귀','["들판 끝의 숲.", "이름을 새긴 나무를 찾는다."]','[{"foes":["spider","sprout"],"atk":159,"hp":78},{"foes":["moth"],"atk":172,"hp":112}]',8,115,'{e2.1.a}','{e2.1.b}',null,'land-forest','{}','{}'::text[]),
 (2,2,'아문 껍질','["이름을 새긴 나무들.", "글자가 모두 사라졌다."]','[{"foes":["owl"],"atk":128,"hp":150},{"foes":["moth","spider"],"atk":140,"hp":67}]',8,125,'{e2.2.a}','{e2.2.b}',null,'land-forest','{}','{}'::text[]),
 (2,3,'거미줄에 걸린 짐','["큰 거미줄에 걸린 가방.", "안에 편지가 가득하다."]','[{"foes":["spider","spider","sprout"],"atk":185,"hp":35},{"foes":["wolf"],"atk":202,"hp":83}]',8,135,'{e2.3.a}','{e2.3.b}',null,'land-forest','{}','{}'::text[]),
 (2,4,'이름을 새긴 나무','["개울가의 굵은 나무.", "찾던 이름이 여기 있을까."]','[{"foes":["wolf","sprout"],"atk":181,"hp":49},{"foes":["puppet","stag"],"atk":197,"hp":36}]',7,150,'{e2.4.a}','{e2.4.b}',null,'land-forest','{}','{}'::text[]),
 (2,5,'거미 여왕','["짐이 매달린 거미줄.", "새 한 마리가 갇혀 있다."]','[{"foes":["spider","snapper"],"atk":105,"hp":60},{"foes":["broodmother","spider"],"atk":140,"hp":46}]',10,165,'{e2.5.a}','{e2.5.b}',null,'land-forest','{}',array['숲 거미를 먼저 쓰러뜨리면 싸움이 훨씬 쉬워집니다.','거미줄에 묶인 사람은 기술을 쓸 때 기력이 하나 더 듭니다. 방패로 다 막으면 묶이지 않습니다.']::text[]),
 (2,6,'발밑 조심','["녹슨 덫이 놓인 숲길.", "누가 덫에 표시해 두었다."]','[{"foes":["bear","sprout"],"atk":225,"hp":29},{"foes":["spider","snapper"],"atk":244,"hp":30}]',7,180,'{e2.6.a}','{e2.6.b}',null,'land-forest','{}','{}'::text[]),
 (2,7,'뿌리 사이의 샘','["나무뿌리 사이의 샘.", "물에서 말소리가 난다."]','[{"foes":["owl","puppet"],"atk":128,"hp":52},{"foes":["stag","moth"],"atk":128,"hp":46},{"foes":["wolf","owl"],"atk":140,"hp":56}]',9,190,'{e2.7.a}','{e2.7.b}',null,'land-forest','{}','{}'::text[]),
 (2,8,'덩굴 사당','["이름을 적은 리본이 가득.", "글씨가 남은 것은 셋뿐."]','[{"foes":["spider","shaman"],"atk":114,"hp":74},{"foes":["bear","snapper"],"atk":114,"hp":49},{"foes":["wolf","puppet"],"atk":124,"hp":70}]',10,210,'{e2.8.a}','{e2.8.b}',null,'land-forest','{}','{}'::text[]),
 (2,9,'가시 숲지기','["나무를 긁는 숲지기.", "이름을 다시 새기려 한다."]','[{"foes":["stag","shaman"],"atk":188,"hp":34},{"foes":["bear","snapper"],"atk":188,"hp":26},{"foes":["warden"],"atk":204,"hp":26}]',10,225,'{e2.9.a}','{e2.9.b}',null,'land-forest','{}','{}'::text[]),
 (2,10,'붙잡는 뿌리','["숲 한가운데의 고목.", "뿌리가 새들을 붙잡았다."]','[{"foes":["wolf","owl"],"atk":60,"hp":62},{"foes":["stag","shaman"],"atk":60,"hp":56},{"foes":["treant","sprout","sprout"],"atk":102,"hp":54}]',13,240,'{e2.10.a}','{trapper.1}','{e2.10.b}','land-forest','{}',array['뿌리 새싹은 쓰러뜨려도 고목 군주가 다시 깨웁니다. 군주가 쓰러지면 새싹도 함께 쓰러집니다.','매니저님의 뜨거운 물을 맞은 적에게 대장장이의 달군 쇠를 쓰면 훨씬 아픕니다.']::text[]),
 (3,1,'물속의 말소리','["안개 낀 늪.", "물속에서 말소리가 난다."]','[{"foes":["leech","swarm"],"atk":195,"hp":48},{"foes":["snake"],"atk":213,"hp":66}]',7,195,'{e3.1.a}','{e3.1.b}',null,'land-marsh','{}','{}'::text[]),
 (3,2,'뜨거운 등','["길가 석상이 든 등.", "방금 켠 것처럼 뜨겁다."]','[{"foes":["leech","leech"],"atk":145,"hp":55},{"foes":["drowned","swarm"],"atk":158,"hp":51}]',7,205,'{e3.2.a}','{e3.2.b}',null,'land-marsh','{}','{}'::text[]),
 (3,3,'가라앉은 나룻배','["물에 반쯤 잠긴 나룻배.", "신발 한 켤레가 남아 있다."]','[{"foes":["snake","lizard"],"atk":141,"hp":48},{"foes":["drowned","fungus"],"atk":154,"hp":51}]',7,220,'{e3.3.a}','{e3.3.b}',null,'land-marsh','{}','{}'::text[]),
 (3,4,'물에 잠긴 종','["물에 잠긴 큰 종.", "종을 울려 사람을 찾는다."]','[{"foes":["snake","swarm"],"atk":209,"hp":30},{"foes":["drowned","snake"],"atk":228,"hp":29}]',7,235,'{e3.4.a}','{e3.4.b}',null,'land-marsh','{}','{}'::text[]),
 (3,5,'다리를 지키는 트롤','["늪을 건너는 하나뿐인 다리.", "트롤이 이름을 묻는다."]','[{"foes":["leech","toad"],"atk":195,"hp":46},{"foes":["troll"],"atk":203,"hp":37}]',11,250,'{e3.5.a}','{e3.5.b}',null,'land-marsh','{}',array['늪 트롤은 싸우는 동안 체력을 되찾습니다. 오래 끌수록 불리합니다.','트롤의 큰 공격을 끊으면 트롤은 그 차례를 쉬고 더 아프게 맞습니다.']::text[]),
 (3,6,'앉을 자리','["등과 의자가 놓인 물가.", "혼들이 앉아서 쉰다."]','[{"foes":["drowned","fungus"],"atk":173,"hp":46},{"foes":["snake","mossman"],"atk":188,"hp":32}]',8,265,'{e3.6.a}','{e3.6.b}',null,'camp-marsh','{}','{}'::text[]),
 (3,7,'끝나지 않는 노래','["밴시가 노래하는 물가.", "부르는 이름이 끝나지 않는다."]','[{"foes":["leech","hag","swarm"],"atk":117,"hp":48},{"foes":["drowned","lizard"],"atk":117,"hp":59},{"foes":["banshee","drowned"],"atk":127,"hp":33}]',10,280,'{e3.7.a}','{e3.7.b}',null,'land-marsh','{}','{}'::text[]),
 (3,8,'나를 부르는 소리','["물속에서 부르는 소리.", "동료가 물로 걸어간다."]','[{"foes":["snake","leech"],"atk":135,"hp":51},{"foes":["drowned","snake"],"atk":135,"hp":44},{"foes":["snake","fungus","swarm"],"atk":147,"hp":34}]',10,295,'{e3.8.a}','{e3.8.b}',null,'land-marsh','{}','{}'::text[]),
 (3,9,'늪 할멈','["국을 끓이는 오두막.", "할멈은 이름을 묻지 않는다."]','[{"foes":["drowned","hag"],"atk":114,"hp":64},{"foes":["snake","mossman"],"atk":114,"hp":40},{"foes":["leech","hag","swarm"],"atk":124,"hp":48}]',9,310,'{e3.9.a}','{e3.9.b}',null,'camp-marsh','{}','{}'::text[]),
 (3,10,'서로를 잊은 머리','["늪 끝의 머리 셋 달린 짐승.", "제 머리끼리 싸우고 있다."]','[{"foes":["drowned","lizard"],"atk":50,"hp":85},{"foes":["snake","fungus","swarm"],"atk":50,"hp":58},{"foes":["hydra"],"atk":70,"hp":98}]',13,330,'{e3.10.a}','{lamplighter.1,ch1.2,fog.1,fog.2}','{e3.10.b,ch1.2,fog.1,fog.2}','land-marsh','{}',array['히드라의 큰 공격을 끊으면 두 차례 동안 히드라의 공격이 약해집니다.','회복 기술을 받으면 쌓인 독이 반으로 줄어듭니다.']::text[])
on conflict(chapter,no) do update set title=excluded.title,line=excluded.line,fights=excluded.fights,turns=excluded.turns,xp=excluded.xp,
 before=excluded.before,after=excluded.after,known=excluded.known,bg=excluded.bg,gift=excluded.gift,hints=excluded.hints;
