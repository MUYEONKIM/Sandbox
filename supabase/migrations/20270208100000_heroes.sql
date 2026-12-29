begin;
set local lock_timeout='5s';
-- 네 기술 원정의 층만 덮어쓴다. 앞 SQL의 지역 순서·해금과 세 기술 판의 힘은 독립적이다.
create table if not exists public.content_hero_floors(
 region text not null, floor int not null check(floor between 1 and 8),
 might int not null check(might between 100 and 1200),
 power int not null check(power between 1 and 5000),
 elite_power int not null check(elite_power between 1 and 5000),primary key(region,floor));
alter table public.content_hero_floors enable row level security;
revoke all on public.content_hero_floors from public,anon,authenticated;
insert into public.content_hero_floors values
 ('plain',1,100,69,91),
 ('plain',2,100,74,91),
 ('plain',3,100,82,91),
 ('plain',4,100,87,91),
 ('plain',5,100,92,97),
 ('plain',6,100,98,103),
 ('plain',7,100,102,106),
 ('plain',8,100,87,106),
 ('forest',1,115,75,89),
 ('forest',2,115,82,89),
 ('forest',3,115,89,89),
 ('forest',4,115,94,89),
 ('forest',5,115,100,96),
 ('forest',6,115,105,101),
 ('forest',7,115,109,105),
 ('forest',8,115,82,105),
 ('marsh',1,140,87,105),
 ('marsh',2,140,95,105),
 ('marsh',3,140,103,105),
 ('marsh',4,140,110,105),
 ('marsh',5,140,117,111),
 ('marsh',6,140,124,118),
 ('marsh',7,140,130,123),
 ('marsh',8,140,105,123),
 ('cliff',1,180,124,148),
 ('cliff',2,180,136,148),
 ('cliff',3,180,150,148),
 ('cliff',4,180,157,148),
 ('cliff',5,180,166,156),
 ('cliff',6,180,176,164),
 ('cliff',7,180,184,171),
 ('cliff',8,180,183,171),
 ('prism',1,250,155,185),
 ('prism',2,250,169,185),
 ('prism',3,250,185,185),
 ('prism',4,250,195,185),
 ('prism',5,250,208,195),
 ('prism',6,250,219,207),
 ('prism',7,250,228,214),
 ('prism',8,250,207,214),
 ('cloud',1,340,197,233),
 ('cloud',2,340,214,233),
 ('cloud',3,340,233,233),
 ('cloud',4,340,248,233),
 ('cloud',5,340,264,248),
 ('cloud',6,340,278,263),
 ('cloud',7,340,290,272),
 ('cloud',8,340,232,272),
 ('star',1,425,325,384),
 ('star',2,425,353,384),
 ('star',3,425,384,384),
 ('star',4,425,408,384),
 ('star',5,425,435,408),
 ('star',6,425,458,435),
 ('star',7,425,478,454),
 ('star',8,425,391,454),
 ('bone',1,510,366,434),
 ('bone',2,510,397,434),
 ('bone',3,510,434,434),
 ('bone',4,510,459,434),
 ('bone',5,510,490,459),
 ('bone',6,510,515,490),
 ('bone',7,510,539,512),
 ('bone',8,510,442,512),
 ('cave',1,600,457,539),
 ('cave',2,600,495,539),
 ('cave',3,600,539,539),
 ('cave',4,600,573,539),
 ('cave',5,600,611,573),
 ('cave',6,600,641,611),
 ('cave',7,600,671,637),
 ('cave',8,600,550,637),
 ('abyss',1,690,490,578),
 ('abyss',2,690,530,578),
 ('abyss',3,690,578,578),
 ('abyss',4,690,614,578),
 ('abyss',5,690,654,614),
 ('abyss',6,690,688,654),
 ('abyss',7,690,720,684),
 ('abyss',8,690,587,684),
 ('dragon',1,780,579,684),
 ('dragon',2,780,626,684),
 ('dragon',3,780,684,684),
 ('dragon',4,780,728,684),
 ('dragon',5,780,773,728),
 ('dragon',6,780,815,773),
 ('dragon',7,780,852,808),
 ('dragon',8,780,697,808),
 ('volcano',1,880,635,750),
 ('volcano',2,880,689,750),
 ('volcano',3,880,750,750),
 ('volcano',4,880,797,750),
 ('volcano',5,880,849,797),
 ('volcano',6,880,893,849),
 ('volcano',7,880,935,888),
 ('volcano',8,880,763,888),
 ('hell',1,990,670,791),
 ('hell',2,990,726,791),
 ('hell',3,990,791,791),
 ('hell',4,990,840,791),
 ('hell',5,990,896,840),
 ('hell',6,990,942,896),
 ('hell',7,990,986,937),
 ('hell',8,990,810,937),
 ('castle',1,1100,749,887),
 ('castle',2,1100,812,887),
 ('castle',3,1100,887,887),
 ('castle',4,1100,945,887),
 ('castle',5,1100,1005,945),
 ('castle',6,1100,1054,1005),
 ('castle',7,1100,1106,1048),
 ('castle',8,1100,904,1048)
 on conflict(region,floor) do update set might=excluded.might,power=excluded.power,elite_power=excluded.elite_power;
-- 새 원정의 편성과 성장. 옛 판은 pow에 loadout이 없으며 종전 셈을 따른다.
create table if not exists public.content_hero_ranks(
 grade int primary key check(grade between 0 and 5), label text unique not null,
 cost int not null check(cost >= 0), wins int not null, gauge int not null);
insert into public.content_hero_ranks values
 (0,'R',10,0,0),(1,'SR',18,2,0),(2,'SSR',26,5,0),(3,'UR',36,7,2),(4,'UIR',50,10,2),(5,'SPR',0,14,2)
 on conflict(grade) do update set cost=excluded.cost, wins=excluded.wins,gauge=excluded.gauge;
create table if not exists public.content_hero_roster(
 hero text primary key references public.content_trip_heroes(id), initial int not null references public.content_hero_ranks(grade));
insert into public.content_hero_roster values ('me',0),('barista',1),('smith',0),('doctor',1),('stargazer',2),('explorer',1),('chef',0)
 on conflict(hero) do update set initial=excluded.initial;
create table if not exists public.content_hero_moves(
 id text primary key, hero text not null references public.content_hero_roster(hero), pos int not null,
 name text not null, act text not null check(act in ('attack','skill','guard','trait','special')),
 grade int not null references public.content_hero_ranks(grade), effect jsonb not null, normal jsonb, fine jsonb,
 unique(hero,pos));
create table if not exists public.player_heroes(
 player uuid references public.profiles(id) on delete cascade, hero text references public.content_hero_roster(hero),
 grade int not null references public.content_hero_ranks(grade), shards int not null default 0 check(shards >= 0),
 learned text[] not null, equipped text[] not null check(cardinality(equipped)=4), primary key(player,hero));
create table if not exists public.player_hero_draws(
 player uuid references public.profiles(id) on delete cascade, pool text,
 invites int not null default 0 check(invites>=0), pity int not null default 0 check(pity between 0 and 9), primary key(player,pool));
do $$
declare t text;
begin
 foreach t in array array['content_hero_ranks','content_hero_roster','content_hero_moves','player_heroes','player_hero_draws'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
end $$;
insert into public.content_hero_moves values
 ('cut','me',1,'베기','attack',0,'{}',null,null),
 ('flurry','me',2,'연달아 베기','skill',0,'{}',null,null),
 ('stand','me',3,'앞에 서기','guard',0,'{}',null,null),
 ('parry','me',4,'받아치기','skill',0,'{"to":"self","cost":1,"shield":7,"counter":12}','{"counter":17}','{"counter":24}'),
 ('push','me',5,'어깨 밀기','attack',1,'{"to":"foe","cost":1,"brk":1,"dmg":6}','{"dmg":9}','{"dmg":14}'),
 ('breathe','me',6,'숨 고르기','guard',2,'{"to":"self","cost":0,"heal":3,"boost":3}','{"boost":5}','{"boost":8}'),
 ('bash','me',7,'방패 베기','skill',3,'{"to":"foe","cost":2,"convert":30,"dmg":17}','{"dmg":23}','{"dmg":31}'),
 ('clearway','me',8,'길 터주기','skill',4,'{"to":"allies","cost":2,"heal":4,"shield":5}','{"shield":8}','{"shield":12}'),
 ('united','me',9,'끝까지 함께','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"dmg":18,"shield":12}',null,'{"dmg":26,"shield":18}'),
 ('me_9','me',10,'첫걸음','trait',0,'{"firstShield":3}',null,null),
 ('me_10','me',11,'굳은 마음','trait',2,'{"guardShield":3}',null,null),
 ('me_11','me',12,'마지막 힘','trait',4,'{"lowDamage":2}',null,null),
 ('pour','barista',1,'뜨거운 물','attack',0,'{}',null,null),
 ('shot','barista',2,'진한 커피','skill',0,'{}',null,null),
 ('cup','barista',3,'따뜻한 한 잔','guard',0,'{}',null,null),
 ('steam','barista',4,'증기 뿜기','skill',0,'{"to":"foe","cost":2,"brk":2,"vs_burn":12,"dmg":19}','{"dmg":25}','{"dmg":33}'),
 ('orderup','barista',5,'주문 받기','attack',1,'{"to":"foe","cost":1,"dmg":9,"boost":5}','{"boost":7}','{"boost":10}'),
 ('icecup','barista',6,'얼음 커피','skill',2,'{"to":"foe","cost":2,"delay":1,"dmg":10}','{"dmg":15}','{"dmg":22}'),
 ('tray','barista',7,'쟁반 들기','guard',3,'{"to":"ally","cost":1,"shield":11}','{"shield":16}','{"shield":23}'),
 ('groupcup','barista',8,'단체 주문','skill',4,'{"to":"allies","cost":2,"boost":6}','{"boost":8}','{"boost":11}'),
 ('closing','barista',9,'마감 종','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"brk":2,"dmg":22}',null,'{"dmg":34}'),
 ('barista_9','barista',10,'단골 서비스','trait',0,'{"extraPack":1}',null,null),
 ('barista_10','barista',11,'첫 잔','trait',2,'{"firstBoost":7}',null,null),
 ('barista_11','barista',12,'깊은 향','trait',4,'{"extraBoost":4}',null,null),
 ('hammer','smith',1,'망치질','attack',0,'{}',null,null),
 ('forge','smith',2,'달군 쇠','skill',0,'{}',null,null),
 ('anvil','smith',3,'모루 방패','guard',0,'{}',null,null),
 ('ram','smith',4,'방패 밀기','skill',0,'{"to":"foe","cost":1,"convert":30,"dmg":8}','{"dmg":12}','{"dmg":18}'),
 ('spark','smith',5,'불꽃 튀기기','attack',1,'{"to":"foe","cost":1,"dmg":5,"burn":4}','{"burn":6}','{"burn":9}'),
 ('clang','smith',6,'쇠 두드리기','skill',2,'{"to":"self","cost":1,"taunt":1,"shield":8}','{"shield":13}','{"shield":20}'),
 ('temper','smith',7,'담금질','guard',3,'{"to":"self","cost":1,"shield":8,"counter":11}','{"counter":17}','{"counter":25}'),
 ('bellows','smith',8,'풀무질','skill',4,'{"to":"foes","cost":2,"burn":3,"dmg":7}','{"dmg":10}','{"dmg":16}'),
 ('smash','smith',9,'내려찍기','special',3,'{"to":"foe","cost":0,"special":1,"big":1,"brk":4,"dmg":34}',null,'{"dmg":50}'),
 ('smith_9','smith',10,'식지 않는 쇠','trait',0,'{"burnBreak":1}',null,null),
 ('smith_10','smith',11,'두꺼운 앞치마','trait',2,'{"firstShield":6}',null,null),
 ('smith_11','smith',12,'불티','trait',4,'{"extraBurn":2}',null,null),
 ('point','doctor',1,'약점 짚기','attack',0,'{}',null,null),
 ('dose','doctor',2,'진정제','skill',0,'{}',null,null),
 ('aid','doctor',3,'응급 처치','guard',0,'{}',null,null),
 ('needle','doctor',4,'수면침','skill',0,'{"to":"foe","cost":2,"delay":1,"dmg":8}','{"dmg":14}','{"dmg":21}'),
 ('sample','doctor',5,'채혈','attack',1,'{"to":"foe","cost":1,"drain":50,"dmg":7}','{"dmg":10}','{"dmg":15}'),
 ('rounds','doctor',6,'회진','skill',2,'{"to":"allies","cost":2,"shield":4,"heal":6}','{"heal":9}','{"heal":13}'),
 ('wrap','doctor',7,'압박 붕대','guard',3,'{"to":"ally","cost":1,"heal":3,"shield":10}','{"shield":14}','{"shield":20}'),
 ('care','doctor',8,'집중 치료','skill',4,'{"to":"ally","cost":2,"heal":20,"boost":8}','{"boost":11}','{"boost":16}'),
 ('surgery','doctor',9,'긴급 수술','special',3,'{"to":"allies","cost":0,"special":1,"big":1,"heal":14,"shield":8}',null,'{"heal":20,"shield":12}'),
 ('doctor_9','doctor',10,'빠른 진단','trait',0,'{"diagnose":150}',null,null),
 ('doctor_10','doctor',11,'예방 접종','trait',2,'{"firstShield":5}',null,null),
 ('doctor_11','doctor',12,'정밀 검사','trait',4,'{"weakDamage":3}',null,null),
 ('ray','stargazer',1,'별빛','attack',0,'{}',null,null),
 ('meteor','stargazer',2,'별똥별','skill',0,'{}',null,null),
 ('chart','stargazer',3,'별자리 읽기','guard',0,'{}',null,null),
 ('gather','stargazer',4,'별 모으기','skill',0,'{"to":"self","cost":1,"shield":5,"boost":4}','{"boost":6}','{"boost":9}'),
 ('beam','stargazer',5,'빛줄기','attack',1,'{"to":"foe","cost":1,"hits":2,"dmg":3}','{"dmg":4}','{"dmg":6}'),
 ('guide','stargazer',6,'길잡이별','skill',2,'{"to":"foe","cost":2,"mark":1,"brk":1,"dmg":12}','{"dmg":18}','{"dmg":26}'),
 ('halo','stargazer',7,'달무리','guard',3,'{"to":"allies","cost":1,"shield":5}','{"shield":8}','{"shield":12}'),
 ('bird','stargazer',8,'별새 부르기','skill',4,'{"to":"self","cost":1,"summon":12}','{"summon":16}','{"summon":21}'),
 ('shower','stargazer',9,'별비','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"hits":3,"dmg":9}',null,'{"dmg":13}'),
 ('stargazer_9','stargazer',10,'밤눈','trait',0,'{"firstEnergy":1}',null,null),
 ('stargazer_10','stargazer',11,'초저녁 별','trait',2,'{"firstShield":9}',null,null),
 ('stargazer_11','stargazer',12,'또렷한 별','trait',4,'{"attackDamage":3}',null,null),
 ('pick','explorer',1,'얼음 도끼','attack',0,'{}',null,null),
 ('rope','explorer',2,'밧줄 걸기','skill',0,'{}',null,null),
 ('gale','explorer',3,'눈보라','guard',0,'{}',null,null),
 ('hawk','explorer',4,'매 부르기','skill',0,'{"to":"self","cost":1,"summon":9}','{"summon":12}','{"summon":16}'),
 ('hook','explorer',5,'갈고리','attack',1,'{"to":"foe","cost":1,"brk":1,"dmg":7}','{"dmg":10}','{"dmg":15}'),
 ('snare','explorer',6,'올가미','skill',2,'{"to":"foe","cost":2,"delay":1,"dmg":9}','{"dmg":15}','{"dmg":22}'),
 ('windcoat','explorer',7,'바람막이','guard',3,'{"to":"self","cost":1,"cover":1,"shield":7}','{"shield":12}','{"shield":18}'),
 ('leap','explorer',8,'높이 뛰기','skill',4,'{"to":"foe","cost":2,"shield":5,"hits":2,"dmg":8}','{"dmg":11}','{"dmg":15}'),
 ('avalanche','explorer',9,'얼음 사태','special',3,'{"to":"foes","cost":0,"special":1,"big":1,"weak":2,"dmg":18}',null,'{"dmg":28}'),
 ('explorer_9','explorer',10,'길눈','trait',0,'{"extraDoor":1}',null,null),
 ('explorer_10','explorer',11,'튼튼한 장화','trait',2,'{"firstShield":5}',null,null),
 ('explorer_11','explorer',12,'사냥 훈련','trait',4,'{"extraSummon":4}',null,null),
 ('pan','chef',1,'무쇠 팬','attack',0,'{}',null,null),
 ('flame','chef',2,'센 불','skill',0,'{}',null,null),
 ('meal','chef',3,'든든한 한 끼','guard',0,'{}',null,null),
 ('sear','chef',4,'불맛 내기','skill',0,'{"to":"foe","cost":2,"vs_burn":8,"drain":30,"dmg":17}','{"dmg":23}','{"dmg":32}'),
 ('chop','chef',5,'칼질','attack',1,'{"to":"foe","cost":1,"hits":2,"dmg":4}','{"dmg":5}','{"dmg":7}'),
 ('simmer','chef',6,'약한 불','skill',2,'{"to":"allies","cost":1,"cool":1,"heal":4}','{"heal":6}','{"heal":9}'),
 ('lid','chef',7,'뚜껑 들기','guard',3,'{"to":"self","cost":1,"shield":9,"counter":11}','{"counter":16}','{"counter":23}'),
 ('taste','chef',8,'간 보기','skill',4,'{"to":"self","cost":1,"heal":8,"boost":5}','{"boost":8}','{"boost":12}'),
 ('feast','chef',9,'잔칫상','special',3,'{"to":"allies","cost":0,"special":1,"big":1,"heal":12,"boost":6}',null,'{"heal":18,"boost":9}'),
 ('chef_9','chef',10,'넉넉한 손','trait',0,'{"overflow":1}',null,null),
 ('chef_10','chef',11,'잘 드는 칼','trait',2,'{"attackDamage":2}',null,null),
 ('chef_11','chef',12,'불 조절','trait',4,'{"vsFire":3}',null,null)
on conflict(id) do update set name=excluded.name,act=excluded.act,grade=excluded.grade,effect=excluded.effect,normal=excluded.normal,fine=excluded.fine;
-- 배우는 목록은 등급과 이긴 지역에서 다시 계산한다. 저장된 편성은 출발 때 복사한다.
create or replace function public.hero_list(uid uuid) returns jsonb
language sql stable set search_path='' as $$
 with wins as (select count(*) as n from jsonb_object_keys((public.run_book(uid,'plain')).beaten)),
 roster as (
  select h.hero,coalesce(p.shards,0) shards,p.equipped,
   case when h.hero='me' then (select max(grade) from public.content_hero_ranks where wins.n>=wins)
   else greatest(p.grade,h.initial) end grade,coalesce(public.npc_stage(a.points),0)::int hearts
  from public.content_hero_roster h cross join wins
  join public.content_trip_heroes t on t.id=h.hero and t.enabled
  left join public.player_heroes p on p.player=uid and p.hero=h.hero
  left join public.npc_affinity a on a.player=uid and a.npc=t.npc)
 select jsonb_object_agg(q.hero,jsonb_strip_nulls(jsonb_build_object('level',q.grade,
  'grade',case when q.hero<>'me' then g.label end,'shards',q.shards,'hearts',q.hearts,
  'cost',case when q.hero<>'me' then (g.cost*(100-5*least(4,q.hearts))+99)/100 else 0 end,
  'learned',x.learned,'skills',coalesce(q.equipped,x.initial),'traits',x.traits,'special',x.special,
  'gauge',g.gauge,'gear',jsonb_build_object('power',0,'effects','{}'::jsonb))))
 from roster q join public.content_hero_ranks g on g.grade=q.grade
 cross join lateral (
  select array_agg(m.id order by m.pos) filter(where m.pos<=8) learned,
   array_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4) initial,
   array_agg(m.id order by m.pos) filter(where m.act='trait') traits,
   max(m.id) filter(where m.act='special') special
  from public.content_hero_moves m where m.hero=q.hero and m.grade<=q.grade) x;
$$;

create or replace function public.hero_open() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('roster',public.hero_list(public.run_me()),
 'lands',(select jsonb_object_agg(h.region,h.might) from public.content_hero_floors h
   join public.content_plain_regions g on g.id=h.region and g.enabled and g.run where h.floor=1), 'ranks',(select jsonb_agg(g order by grade) from public.content_hero_ranks g),
 'moves',(select jsonb_object_agg(m.id,to_jsonb(m)||case when m.pos<4 then jsonb_build_object('effect',r.v->'skills'->m.id,
 'normal',(select patch from public.content_trip_gifts where skill=m.id),'fine',(select patch from public.content_run_gifts where skill=m.id)) else '{}' end)
 from public.content_hero_moves m cross join (select public.trip_rules() v) r));
$$;

create or replace function public.hero_equip(who text, picks text[]) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.run_me(); h jsonb;
begin
 perform 1 from public.profiles where id=uid for update;
 h:=public.hero_list(uid)->who;
 if h is null or array_ndims(picks) is distinct from 1 or cardinality(picks)<>4 or
 (select count(distinct m.id) from public.content_hero_moves m where m.id=any(picks) and h->'learned' ? m.id)<>4 or
 (select array_agg(m.act order by k.i) from unnest(picks) with ordinality k(id,i) join public.content_hero_moves m on m.id=k.id)
 is distinct from array['attack','skill','skill','guard'] then raise exception 'bad skills'; end if;
 insert into public.player_heroes(player,hero,grade,learned,equipped)
 values(uid,who,(h->>'level')::int,array(select jsonb_array_elements_text(h->'learned')),picks)
 on conflict(player,hero) do update set learned=excluded.learned,equipped=excluded.equipped,grade=excluded.grade;
 return public.hero_list(uid);
end $$;

create or replace function public.hero_promote(who text, current_grade text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=public.run_me(); h jsonb;
begin
 perform 1 from public.profiles where id=uid for update;
 h:=public.hero_list(uid)->who;
 if who='me' or h is null or h->>'grade' is distinct from current_grade or (h->>'level')::int>=5 then raise exception 'bad grade'; end if;
 update public.player_heroes p set shards=p.shards-(h->>'cost')::int,grade=p.grade+1,
 learned=array(select m.id from public.content_hero_moves m where m.hero=p.hero and m.pos<=8 and m.grade<=p.grade+1 order by m.pos)
 where p.player=uid and p.hero=who and p.grade=(h->>'level')::int and p.shards>=(h->>'cost')::int;
 if not found then raise exception 'not enough shards'; end if;
 return public.hero_list(uid);
end $$;

-- 앞 여섯 지역까지는 종전 곡선을 그대로 쓰고 그 뒤부터 1200에 접근한다.
create or replace function public.hero_curve(v bigint,half_at bigint) returns int language sql immutable set search_path='' as $$
 select case when 2*v<=3*half_at then 100+(400*v/(v+half_at))::int
 else 340+(860*(2*v-3*half_at)/(2*v-3*half_at+26*half_at))::int end
$$;

create or replace function public.hero_scale(e jsonb,a int,h int) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_object_agg(k,case
 when k in ('shield','heal','firstShield','guardShield') then to_jsonb(((v::text)::int*h+50)/100)
 when k in ('dmg','counter','summon','boost','vs_burn','lowDamage','firstBoost','extraBoost','weakDamage','attackDamage','extraSummon','vsFire')
 then to_jsonb(((v::text)::int*a+50)/100)
 when k in ('burn','extraBurn') then to_jsonb(((v::text)::int*((100+a)/2)+50)/100)
 else v end),'{}') from jsonb_each(e) x(k,v)
$$;

create or replace function public.hero_rules(r jsonb,loadout jsonb,pow jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare
 heroes jsonb:=r->'heroes'; moves jsonb:='{}'; acts jsonb:='{}'; gifts jsonb:='[]'; traits jsonb;
 m record; a int; h int; e jsonb; p jsonb; g jsonb; fine boolean; t text;
 empty_move jsonb:='{"dmg":0,"hits":1,"brk":0,"burn":0,"mark":0,"weak":0,"vs_burn":0,"heal":0,"shield":0,"boost":0,"energy":0,"cover":0,"big":0}';
begin
 for m in select x.*,loadout->x.hero as crew from public.content_hero_moves x where
  loadout->x.hero->'skills' ? x.id or loadout->x.hero->>'special'=x.id or loadout->x.hero->'traits' ? x.id order by x.hero,x.pos loop
  a:=(pow->m.hero->>'atk')::int; h:=(pow->m.hero->>'hp')::int;
  if m.act='trait' then
   traits:=coalesce(heroes->m.hero->'perks','{}')||public.hero_scale(m.effect,a,h);
   heroes:=jsonb_set(heroes,array[m.hero],heroes->m.hero||(m.crew-'learned'-'shards'-'cost'-'hearts')||jsonb_build_object('perks',traits));
   continue;
  end if;
  e:=case when m.pos<=3 then r->'skills'->m.id else empty_move||public.hero_scale(m.effect||
    case when m.act='special' and m.crew->>'level'='5' then m.fine else '{}' end,a,h) end;
  moves:=moves||jsonb_build_object(m.id,e||jsonb_build_object('id',m.id,'who',m.hero,'name',m.name));
  acts:=acts||jsonb_build_object(m.id,case when m.act='special' then 'skill' else m.act end);
  if m.normal is null then continue; end if;
  foreach fine in array array[false,true] loop
   p:=public.hero_scale(case when fine then m.fine else m.normal end,a,h);
   select string_agg(case key when 'counter' then '반격' when 'boost' then '다음 공격' when 'shield' then '방패'
    when 'heal' then '회복' when 'burn' then '불' when 'summon' then '부르기' else '피해' end||' '||value,', ' order by key)
    into t from jsonb_each_text(p);
   gifts:=gifts||jsonb_build_array(jsonb_build_object('id',case when fine then 'r_' else 'u_' end||m.id,
    'who',m.hero,'name',m.name,'skill',m.id,'text',t,'fine',fine,'patch',p));
  end loop;
 end loop;
 select coalesce(jsonb_agg(x.v order by x.i),'[]') into g from jsonb_array_elements(r->'gifts') with ordinality x(v,i)
 where x.v->>'skill' is null or moves ? (x.v->>'skill');
 return r||jsonb_build_object('heroes',heroes,'skills',moves,'acts',acts,'gifts',g||gifts);
end $$;

create or replace function public.hero_offer(p public.player_runs,n int,fine int,pool text) returns text[]
language plpgsql set search_path='' as $$
declare
 r jsonb:=public.run_rules(p.pow,p.land,null);
 got text[]:='{}'; strong boolean; k int;
 crew text[]:=array['me']||p.party;
 burn boolean; mark boolean;
begin
 select bool_or((v->>'burn')::int>0),bool_or((v->>'mark')::int>0) into burn,mark
 from jsonb_each(r->'skills') s(id,v) where v->>'who'=any(crew);
 foreach strong in array array[true,false] loop
  k:=case when strong then least(n,fine) else n-cardinality(got) end;
  got:=got||array(select g->>'id' from jsonb_array_elements(r->'gifts') g
    where coalesce((g->>'fine')::boolean,false)=strong and g->>'id'<>all(p.bag)
    and (g->>'who' is null or g->>'who'=any(crew))
    and (g->>'skill' is not null or burn or not g->'patch' ? 'burn') and (mark or not g->'patch' ? 'mark_pct')
    and (strong or not exists(select 1 from public.content_run_gifts b where b.base=g->>'id' and b.id=any(p.bag||got))
      and not (g->>'skill' is not null and 'r_'||(g->>'skill')=any(p.bag||got)))
    order by (pool='any' or (pool='skill')=(g->>'skill' is not null)) desc,random() limit greatest(0,k));
 end loop;
 return got;
end $$;
CREATE OR REPLACE FUNCTION public.hero_grow(str bigint, def bigint, agi bigint, luk bigint, max_hp bigint, gear integer)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
      'atk', public.hero_curve(q.a,public.plain_setting('atk_half',600)),
      'hp', public.hero_curve(q.h,public.plain_setting('hp_half',900)))
    from (select
      least(1000000000, str) + (least(1000000000, agi) + least(1000000000, luk)) / 2 + coalesce(gear, 0) * public.plain_setting('gear', 3) as a,
      least(1000000000, max_hp - 100) + least(1000000000, def) + (least(1000000000, agi) + least(1000000000, luk)) / 2 as h) q;
$function$;
CREATE OR REPLACE FUNCTION public.hero_pow(who uuid, loadout jsonb)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with g as (select public.hero_grow(p.str, p.def, p.agi, p.luk, p.max_hp, (select max(x.level) from public.gear x where x.player = p.id)::integer) as v from public.profiles p where p.id = who),
    m as (select (g.v ->> 'atk')::integer as atk, (g.v ->> 'hp')::integer as hp from g)
  select jsonb_build_object('loadout',loadout,'me', jsonb_build_object('atk', m.atk, 'hp', m.hp), 'might', (m.atk + m.hp) / 2)
    || (select jsonb_object_agg(h.id, jsonb_build_object('atk', ((100 + (m.atk - 100) * q.share / 100 + q.up)*q.mult+50)/100, 'hp', ((100 + (m.hp - 100) * q.share / 100 + q.up)*q.mult+50)/100))
      from public.content_trip_heroes h
      cross join lateral (select 100+4*(loadout->h.id->>'level')::int+coalesce((loadout->h.id->'gear'->>'power')::int,0) as mult,public.plain_setting('share', 60) as share, public.plain_setting('heart', 5)
        * coalesce((select public.npc_stage(a.points) from public.npc_affinity a where a.player = who and a.npc = h.npc), 0) as up) q
      where h.id <> 'me')
    from m;
$function$;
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
  if pow ? 'loadout' then return public.hero_rules(r,pow->'loadout',pow); end if;
  return r;
end;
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
  fit jsonb := '{}';
begin
  if fresh then p.pow := case when p.pow ? 'loadout' then public.hero_pow(p.player,p.pow->'loadout') else public.plain_pow(p.player) end; end if;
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
CREATE OR REPLACE FUNCTION public.run_start(companions text[], land text, heroes boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  two text[] := public.plain_two(companions);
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
  insert into public.player_runs (player, land, seed, road, party, items) values (me, run_start.land, dice, public.run_road(run_start.land, dice), two, public.plain_items())
    on conflict (player) where status = 'on' do nothing returning * into p;
  if not found then
    -- 답을 못 받아 다시 부른 것이면 방금 만든 판을 준다
    select * into p from public.player_runs x where x.player = me and x.status = 'on' for update;
    if p.step is distinct from 0 or p.land <> run_start.land or p.party <> two then
      raise exception 'already on';
    end if;
  else
    -- 지난 판은 기록만 남긴다
    update public.player_runs x set road = null, seen = true, fight = null, fight_status = null, fight_state = null, fight_moves = '{}', last = null, offer = '{}' where x.player = me and x.id <> p.id and x.road is not null;
    if heroes then p.pow:=jsonb_build_object('loadout',public.hero_list(me)); end if;
    p := public.run_fit(p, true);
    update public.player_runs x set hp = p.hp, pow = p.pow where x.id = p.id;
  end if;
  return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, null));
end;
$function$;
CREATE OR REPLACE FUNCTION public.run_give(p player_runs, gift text)
 RETURNS player_runs
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  if p.pow ? 'loadout' and left(gift,2)='r_' then
    p.bag:=array_remove(p.bag,'u_'||substr(gift,3));
  end if;
  p.bag := array_remove(p.bag, (select g.base from public.content_run_gifts g where g.id = gift)) || gift;
  return public.run_fit(p, false);
end;
$function$;
CREATE OR REPLACE FUNCTION public.run_pack(run uuid, step integer, item text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  call text := 'pack:' || coalesce(run_pack.item, '');
  p public.player_runs := public.run_enter(run_pack.run, run_pack.step, call);
begin
  if p.step <> run_pack.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  if 'pack' = any (p.used) then
    raise exception 'not now';
  end if;
  if not exists (select 1 from public.content_plain_items i where i.id = run_pack.item and i.enabled) then
    raise exception 'no item';
  end if;
  p.items := p.items || jsonb_build_object(run_pack.item, coalesce((p.items ->> run_pack.item)::integer, 0) +
    case when 'barista'=any(p.party) and p.pow#>'{loadout,barista,traits}' ? 'barista_9' then 2 else 1 end);
  p.used := p.used || 'pack'::text;
  return public.run_save(p, call, null);
end;
$function$;
CREATE OR REPLACE FUNCTION public.run_next(p player_runs)
 RETURNS integer[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when p.status <> 'on' or not (p.stage = 'road' or p.stage = 'in' and public.run_node(p) ->> 'kind' in ('rest', 'chest', 'odd')) then '{}'::integer[]
    when p.at is null then array(select (n.v ->> 'id')::integer from jsonb_array_elements(p.road) as n (v) where n.v ->> 'floor' = '1' order by 1)
    when 'explorer'=any(p.party) and p.pow#>'{loadout,explorer,traits}' ? 'explorer_9' then
      array(select (v->>'id')::int from jsonb_array_elements(p.road) n(v)
        where (v->>'floor')::int=(public.run_node(p)->>'floor')::int+1
        order by (public.run_node(p)->'to' @> jsonb_build_array(v->'id')) desc,1
        limit least(3,1+jsonb_array_length(public.run_node(p)->'to')))
    else array(select t.v::integer from jsonb_array_elements_text(public.run_node(p) -> 'to') as t (v) order by 1) end;
$function$;
CREATE OR REPLACE FUNCTION public.run_save(p player_runs, call text, more jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- 군주를 이긴 판마다 끝까지 함께한 두 사람에게 한 조각씩.
  if p.status='won' and call='moves' and p.pow ? 'loadout' then
    insert into public.player_heroes as h(player,hero,grade,shards,learned,equipped)
      select p.player,t.id,(t.v->>'level')::int,1,array(select jsonb_array_elements_text(t.v->'learned')),
        array(select jsonb_array_elements_text(t.v->'skills'))
      from jsonb_each(p.pow->'loadout') t(id,v) where t.id=any(p.party) order by t.id
      on conflict(player,hero) do update set shards=h.shards+1;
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
CREATE OR REPLACE FUNCTION public.trip_play(r jsonb, s jsonb, picks text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
#variable_conflict use_variable
declare
  -- 판
  seed bigint := (s ->> 'seed')::bigint;
  step integer := (s ->> 'step')::integer;
  phase text := s ->> 'phase';
  kinds text[] := array(select jsonb_array_elements_text(s -> 'kinds'));
  gifts text[] := array(select jsonb_array_elements_text(s -> 'gifts'));
  offer text[] := array(select jsonb_array_elements_text(s -> 'offer'));
  told text[] := array(select jsonb_array_elements_text(s -> 'told'));
  lefts integer := (s ->> 'left')::integer;
  ev_id text := s -> 'event' ->> 'id';
  ev_who text := s -> 'event' ->> 'who';
  turns integer := (s ->> 'turns')::integer;
  breaks integer := (s ->> 'breaks')::integer;
  best integer := (s ->> 'best')::integer;
  best_by text := s ->> 'by';
  won boolean := (s ->> 'won')::boolean;
  -- 우리 셋(1은 나)
  h_id text[]; h_hp integer[]; h_max integer[]; h_sh integer[]; h_bo integer[]; h_act boolean[]; h_bond integer[]; h_po integer[]; h_bind boolean[]; h_wet integer[];
  -- 싸움
  f_kind text := s -> 'fight' ->> 'kind';
  f_turn integer := (s -> 'fight' ->> 'turn')::integer;
  energy integer := (s -> 'fight' ->> 'energy')::integer;
  cover text := s -> 'fight' ->> 'cover';
  e_kind text[]; e_hp integer[]; e_max integer[]; e_sh integer[]; e_burn integer[]; e_mark boolean[]; e_weak integer[]; e_up integer[];
  e_turn integer[]; e_move integer[]; e_dmg integer[]; e_at text[]; e_brk integer[]; e_broken boolean[]; e_under boolean[]; e_droop integer[]; e_thorn integer[];
  e_air integer[]; e_fell boolean[]; e_crust integer[];
  e_veil boolean[]; e_whole boolean[]; e_born boolean[]; e_glow integer[];
  e_wet integer[]; e_charge integer[]; e_open boolean[]; e_was integer[]; e_did integer[];
  -- 셈에 쓰는 값
  c_mark integer := (r -> 'cfg' ->> 'mark')::integer;
  c_weak integer := (r -> 'cfg' ->> 'weak')::integer;
  c_bond integer := (r -> 'cfg' ->> 'bond')::integer;
  -- 평원의 전투(plain_rules): 이기면 바로 끝나고, 무리의 힘이 막기와 힘 모으기에도 든다
  c_plain integer := coalesce((r -> 'cfg' ->> 'plain')::integer, 0);
  -- 평원의 아이템: 남은 수와, 이번 차례에 썼는지
  items jsonb := s -> 'items';
  f_used boolean := coalesce((s -> 'fight' ->> 'used')::boolean, false);
  -- 쌓이는 독의 백분율(무리의 힘이 는 만큼의 절반만. 여정의 전투에서는 step이 바뀌지 않는다), 때리는 횟수
  c_venom integer := (100 + coalesce((r -> 'steps' -> step ->> 'early')::integer, 100)) / 2;
  swings integer;
  -- 기술의 기력(묶였으면 1 더), 맞은 적의 가시, 차례가 끝날 때 움직일 적(깨어난 부하는 다음 차례부터)
  k_cost integer; thorn integer; movers boolean[];
  -- 바람(부는 곳에만): 이번 차례, 다음 차례, 늘어나는 백분율. 날기, 떨어짐, 껍질이 깨지는 배수
  f_wind text := s -> 'fight' ->> 'wind';
  f_next text;
  c_wind integer := coalesce((r -> 'steps' -> step ->> 'wind')::integer, 0);
  c_fly integer := coalesce((r -> 'cfg' ->> 'fly')::integer, 100);
  c_fell integer := coalesce((r -> 'cfg' ->> 'fell')::integer, 100);
  c_crack integer := coalesce((r -> 'cfg' ->> 'crack')::integer, 1);
  broke boolean; shell integer;
  -- 겹빛(있는 곳에만): 흰빛의 피해. e_glow는 빛을 남긴 사람(1 나, 2 첫 동료, 4 둘째 동료의 합). 장막이 있는 적에게 들어가는 백분율
  c_glow integer := coalesce((r -> 'steps' -> step ->> 'glow')::integer, 0);
  c_veil integer := coalesce((r -> 'cfg' ->> 'veil')::integer, 100);
  alone boolean;
  -- 낙뢰(치는 곳에만): 번개의 피해, 모인 사람, 막아 두었는지, 사이, 튕긴 번개의 백분율. 젖은 쪽이 받는 번개의 백분율과 젖어 있는 차례. e_full은 이번에 방전할 적
  c_bolt integer := coalesce((r -> 'steps' -> step ->> 'bolt')::integer, 0);
  f_bolt text := s -> 'fight' ->> 'bolt';
  f_held boolean := coalesce((s -> 'fight' ->> 'held')::boolean, false);
  c_every integer := coalesce((r -> 'cfg' ->> 'every')::integer, 1);
  c_back integer := coalesce((r -> 'cfg' ->> 'back')::integer, 100);
  c_wet integer := coalesce((r -> 'cfg' ->> 'wet')::integer, 100);
  c_soak integer := coalesce((r -> 'cfg' ->> 'soak')::integer, 0);
  e_full boolean[]; blow integer;
  -- 별자리(뜨는 곳에만): 별 둘을 이은 별빛의 피해, 하나와 셋의 백분율, 셋이 뜨는 백분율, 별이 떨어지기까지의 차례, 튼 별의 백분율. 이번 별자리와 켜진 수, 떨어지는 별(부른 적은 0부터, sky_in이 0이면 없다)
  c_star integer := coalesce((r -> 'steps' -> step ->> 'star')::integer, 0);
  c_one integer := coalesce((r -> 'cfg' ->> 'one')::integer, 100);
  c_three integer := coalesce((r -> 'cfg' ->> 'three')::integer, 100);
  c_often integer := coalesce((r -> 'cfg' ->> 'often')::integer, 0);
  c_far integer := coalesce((r -> 'cfg' ->> 'far')::integer, 1);
  c_swerve integer := coalesce((r -> 'cfg' ->> 'swerve')::integer, 100);
  f_stars text[] := case when s -> 'fight' ? 'stars' then array(select jsonb_array_elements_text(s -> 'fight' -> 'stars')) end;
  f_lit integer := coalesce((s -> 'fight' ->> 'lit')::integer, 0);
  sky_by integer := (s -> 'fight' -> 'comet' ->> 'by')::integer;
  sky_n integer := (s -> 'fight' -> 'comet' ->> 'n')::integer;
  sky_in integer := coalesce((s -> 'fight' -> 'comet' ->> 'in')::integer, 0);
  names text[]; olds text[];
  -- 메아리(울리는 곳에만): 마지막 명령이 울리는 백분율, 적이 되풀이하는 공격의 백분율, 이번 차례에 마지막으로 쓴 명령, 새 차례에 두를 방패. e_did는 앞 차례에 한 공격(없으면 -1), again은 되풀이하는지
  c_echo integer := coalesce((r -> 'steps' -> step ->> 'echo')::integer, 0);
  c_again integer := coalesce((r -> 'cfg' ->> 'again')::integer, 100);
  f_last jsonb := s -> 'fight' -> 'last';
  h_ring integer[] := array[0, 0, 0];
  again boolean; did integer; struck integer;
  -- 수압(있는 곳에만): 차례마다 오르는 백분율, 끝, 이번 차례와 다음 차례의 값
  c_press integer := coalesce((r -> 'steps' -> step ->> 'press')::integer, 0);
  c_most integer := coalesce((r -> 'cfg' ->> 'most')::integer, 0);
  f_press integer := coalesce((s -> 'fight' ->> 'press')::integer, 0);
  f_deep integer := 0;
  -- 낙인(찍히는 곳에만): 이번 차례에 찍힌 사람과, 사람마다 이번 차례에 기술로 준 피해의 합(방패가 막은 몫까지)
  c_brand integer := coalesce((r -> 'steps' -> step ->> 'brand')::integer, 0);
  f_brand text := s -> 'fight' ->> 'brand';
  h_dealt integer[];
  -- 모래늪(있는 곳에만): 빠진 사람의 기술에 더 드는 기력, 사람마다 빠져 있는지와 이번 차례에 적이 파묻었는지
  c_sand integer := coalesce((r -> 'steps' -> step ->> 'sand')::integer, 0);
  h_sunk boolean[]; h_bury boolean[] := '{f,f,f}';
  -- 흡혈(있는 곳에만): 적의 공격에 실제로 닳은 체력에서 때린 적이 되찾는 백분율, 들이켜기의 백분율, 때리기 전 우리 체력의 합
  c_sip integer := coalesce((r -> 'steps' -> step ->> 'sip')::integer, 0);
  c_drink integer := coalesce((r -> 'cfg' ->> 'drink')::integer, c_sip);
  h_was integer;
  -- 역린(있는 곳에만): 벌어진 비늘에 더 드는 백분율, 성난 공격의 백분율, 벌어진 적과 마지막으로 벌어졌던 적(0부터), 적마다 성이 났는지, 이번에 누가 몸을 말았는지
  c_scale integer := coalesce((r -> 'steps' -> step ->> 'scale')::integer, 0);
  c_rage integer := coalesce((r -> 'cfg' ->> 'rage')::integer, 100);
  f_scale integer := (s -> 'fight' ->> 'scale')::integer;
  f_scaled integer := (s -> 'fight' ->> 'scaled')::integer;
  e_rage boolean[] := array(select coalesce((g.v ->> 'rage')::boolean, false) from jsonb_array_elements(case when jsonb_typeof(s -> 'fight') = 'object' then s -> 'fight' -> 'foes' else '[]' end) with ordinality as g (v, i) order by g.i);
  coiled boolean := false; k_more integer;
  -- 열기(있는 곳에만): 한 칸마다 양쪽의 피해가 커지는 백분율, 끝, 터질 때 우리와 적이 다치는 백분율, 지금 칸과 적이 돋운 뒤의 칸
  c_heat integer := coalesce((r -> 'steps' -> step ->> 'heat')::integer, 0);
  c_brim integer := coalesce((r -> 'cfg' ->> 'brim')::integer, 0);
  c_erupt integer := coalesce((r -> 'cfg' ->> 'erupt')::integer, 0);
  c_scorch integer := coalesce((r -> 'cfg' ->> 'scorch')::integer, 0);
  f_heat integer := coalesce((s -> 'fight' ->> 'heat')::integer, 0);
  f_hot integer := 0;
  perks jsonb;
  fx jsonb := s #> '{fight,fx}';
  trait jsonb; hero jsonb; effect jsonb; gauge int;
  drained int; heal_now int; overflow_hp int; taunt int; counters int[]; z int;
  pick text; w text[]; head text; a text; b text;
  k jsonb; m jsonb; me integer; early integer;
  k_dmg integer; k_hits integer; k_burn integer; k_brk integer; k_vs integer; k_weak integer; k_shield integer; k_heal integer; k_boost integer; k_to text;
  targets integer[]; live integer[]; marked integer[]; friends integer[]; pool text[];
  i integer; j integer; n integer; x integer; p integer; base integer; mark_pct integer; hits integer; block integer;
  starting text; begins boolean; moving boolean; taking text; want integer; fresh boolean := true;
begin
  select array_agg(x.v ->> 'id' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
      array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'boost')::integer order by x.n),
      array_agg((x.v ->> 'acted')::boolean order by x.n), array_agg((x.v ->> 'bond')::integer order by x.n), array_agg(coalesce((x.v ->> 'poison')::integer, 0) order by x.n),
      array_agg(coalesce((x.v ->> 'bound')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'dealt')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'sunk')::boolean, false) order by x.n)
    into h_id, h_hp, h_max, h_sh, h_bo, h_act, h_bond, h_po, h_bind, h_wet, h_dealt, h_sunk
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n);
  if f_kind is not null then
    select array_agg(x.v ->> 'kind' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
        array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'burn')::integer order by x.n), array_agg((x.v ->> 'mark')::boolean order by x.n),
        array_agg((x.v ->> 'weak')::integer order by x.n), array_agg((x.v ->> 'up')::integer order by x.n), array_agg((x.v ->> 'turn')::integer order by x.n),
        array_agg((x.v ->> 'move')::integer order by x.n), array_agg((x.v ->> 'dmg')::integer order by x.n), array_agg(x.v ->> 'at' order by x.n),
        array_agg((x.v ->> 'brk')::integer order by x.n), array_agg((x.v ->> 'broken')::boolean order by x.n),
        array_agg(coalesce((x.v ->> 'under')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'droop')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'thorn')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'air')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'fell')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'crust')::integer, 0) order by x.n),
        array_agg(coalesce((x.v ->> 'veil')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'whole')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'born')::boolean, false) order by x.n),
        array_agg(case when x.v ? 'glow' then (x.v -> 'glow' ? h_id[1])::integer + 2 * (x.v -> 'glow' ? h_id[2])::integer + 4 * (x.v -> 'glow' ? h_id[3])::integer else 0 end order by x.n),
        array_agg(coalesce((x.v ->> 'wet')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'charge')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'open')::boolean, false) order by x.n), array_agg(coalesce((x.v ->> 'was')::integer, 0) order by x.n), array_agg(coalesce((x.v ->> 'did')::integer, -1) order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust, e_veil, e_whole, e_born, e_glow, e_wet, e_charge, e_open, e_was, e_did
      from jsonb_array_elements(s -> 'fight' -> 'foes') with ordinality as x (v, n);
  end if;

  foreach pick in array picks loop
    w := string_to_array(pick, ':');
    if pick is null or cardinality(w) not between 1 and 3 then
      raise exception 'bad move';
    end if;
    head := w[1]; a := w[2]; b := w[3];
    starting := null; begins := false; moving := false; taking := null; want := 0;
    if fresh then
      -- 챙긴 것들이 모두에게 주는 힘의 합
      select coalesce(jsonb_object_agg(q.key, q.v), '{}') into perks from (
        select e.key, sum((e.value #>> '{}')::integer) as v from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e
          where g ->> 'skill' is null and g ->> 'id' = any (gifts) group by e.key) q;
      fresh := false;
    end if;

    if head = 'w' and phase = 'road' and a is not null and b is null and (r -> 'steps' -> step) is not null and (s -> 'road' -> step) ? a then
      kinds := kinds || a;
      if a = 'event' then
        phase := 'event';
        seed := seed * 48271 % 2147483647;
        ev_id := r -> 'events' -> (seed % jsonb_array_length(r -> 'events'))::integer ->> 'id';
        seed := seed * 48271 % 2147483647;
        ev_who := h_id[2 + seed % 2];
      elsif a = 'rest' then
        phase := 'rest';
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (r -> 'cfg' ->> 'rest')::integer + 50) / 100);
        end loop;
      else
        if a = 'boss' then
          -- 군주 앞에서 말하는 사람을 고른다(화면만 쓴다)
          seed := seed * 48271 % 2147483647;
        end if;
        starting := a;
      end if;

    elsif head = 'a' and phase = 'fight' and a is not null then
      k := r -> 'skills' -> a;
      me := array_position(h_id, k ->> 'who');
      if k is null or me is null or h_hp[me] <= 0 or h_act[me] then
        raise exception 'bad move';
      end if;
      select k || coalesce(jsonb_object_agg(e.key, e.value order by array_position(gifts, g ->> 'id')), '{}') into k
        from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e where g ->> 'skill' = a and g ->> 'id' = any (gifts);
      k_cost := (k ->> 'cost')::integer + case when h_bind[me] then 1 else 0 end + case when h_sunk[me] then c_sand else 0 end;
      hero := r -> 'heroes' -> h_id[me];
      trait := hero -> 'perks';
      effect := fx -> h_id[me];
      gauge := (hero ->> 'gauge')::int;
      if k ? 'special' then
        if coalesce((effect ->> 'gauge')::int,0) < gauge then raise exception 'not charged'; end if;
        k_cost := 0;
      end if;
      if k_cost > energy then
        raise exception 'bad move';
      end if;
      k_to := k ->> 'to';
      targets := '{}';
      if k_to = 'foe' then
        if b is null or b !~ '^[0-9]$' or coalesce(e_hp[b::integer + 1], 0) <= 0 or e_under[b::integer + 1] then
          raise exception 'bad move';
        end if;
        targets := array[b::integer + 1];
      elsif k_to = 'ally' then
        if b is null or coalesce(h_hp[array_position(h_id, b)], 0) <= 0 then
          raise exception 'bad move';
        end if;
      elsif b is not null or (k_to = 'random' and not exists (select 1 from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_under[g.i])) then
        raise exception 'bad move';
      end if;
      if k_to = 'foes' then
        targets := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
      end if;
      k_dmg := (k ->> 'dmg')::integer; k_hits := (k ->> 'hits')::integer; k_burn := (k ->> 'burn')::integer; k_brk := (k ->> 'brk')::integer;
      k_vs := (k ->> 'vs_burn')::integer; k_weak := (k ->> 'weak')::integer; k_shield := (k ->> 'shield')::integer; k_heal := (k ->> 'heal')::integer; k_boost := (k ->> 'boost')::integer;
      if k_dmg > 0 then k_dmg := k_dmg + coalesce((perks ->> 'dmg')::integer, 0); end if;
      if k_burn > 0 then k_burn := k_burn + coalesce((perks ->> 'burn')::integer, 0); end if;
      drained := 0;
      if trait is not null then
        if k_dmg > 0 then
          if h_hp[me]*2 <= h_max[me] then k_dmg:=k_dmg+coalesce((trait->>'lowDamage')::int,0); end if;
          if r->'acts'->>a='attack' then k_dmg:=k_dmg+coalesce((trait->>'attackDamage')::int,0); end if;
          k_vs:=k_vs+coalesce((trait->>'vsFire')::int,0);
        end if;
        if k_burn>0 then k_burn:=k_burn+coalesce((trait->>'extraBurn')::int,0); end if;
        if k_boost>0 then k_boost:=k_boost+coalesce((trait->>'extraBoost')::int,0); end if;
        if r->'acts'->>a='guard' then k_shield:=k_shield+coalesce((trait->>'guardShield')::int,0); end if;
        if k ? 'convert' then
          k_dmg:=k_dmg+least(h_sh[me],h_max[me]*(k->>'convert')::int/100);
          h_sh[me]:=0;
        end if;
        if gauge>0 then effect:=effect||jsonb_build_object('gauge',case when k ? 'special' then 0 else least(gauge,coalesce((effect->>'gauge')::int,0)+1) end); end if;
        if k ? 'counter' then effect:=effect||jsonb_build_object('counter',k->'counter'); end if;
        if k ? 'taunt' then effect:=effect||'{"taunt":1}'::jsonb; end if;
        if k ? 'summon' then effect:=effect||jsonb_build_object('remaining',2,'summon',(k->>'summon')::int+coalesce((trait->>'extraSummon')::int,0)); end if;
        fx:=jsonb_set(fx,array[h_id[me]],effect);
      end if;
      energy := energy + (k ->> 'energy')::integer - k_cost;
      h_act[me] := true;
      h_bind[me] := false;
      h_sunk[me] := false;
      base := 0; struck := 1;
      if k_dmg > 0 then
        base := greatest(1, k_dmg + h_bo[me]);
        h_bo[me] := 0;
        mark_pct := c_mark + coalesce((perks ->> 'mark_pct')::integer, 0);
        marked := '{}';
        hits := case when k_to = 'random' then k_hits else cardinality(targets) * k_hits end;
        for j in 0..hits - 1 loop
          if k_to = 'random' then
            live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_under[g.i] order by g.i);
            exit when cardinality(live) = 0;
            seed := seed * 48271 % 2147483647;
            i := live[1 + seed % cardinality(live)];
          else
            i := targets[1 + j / k_hits];
          end if;
          struck := i;
          continue when e_hp[i] <= 0;
          thorn := case when k_to = 'foes' then 0 else e_thorn[i] end;
          n := base + case when e_burn[i] > 0 then k_vs else 0 end;
          if e_weak[i]>0 then n:=n+coalesce((trait->>'weakDamage')::int,0); end if;
          k_more := case when c_scale > 0 and f_scale = i - 1 then (n * c_scale + 50) / 100 else 0 end;
          if e_mark[i] then
            marked := marked || i;
            n := (n * mark_pct + 50) / 100;
          end if;
          -- 순풍, 수압, 날기나 떨어짐이나 끊김, 껍질의 차례로
          if f_wind = 'tail' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          if e_air[i] > 0 then
            n := (n * c_fly + 50) / 100;
          elsif e_fell[i] then
            n := (n * c_fell + 50) / 100;
          elsif e_broken[i] then
            n := (n * c_mark + 50) / 100;
          end if;
          -- 벌어진 비늘의 몫은 곱하지 않고 더한다
          n := n + k_more;
          if e_veil[i] then n := greatest(1, (n * c_veil + 50) / 100); end if;
          if e_crust[i] > 0 then
            if n > e_crust[i] * c_crack then e_crust[i] := 0; else n := greatest(1, n - e_crust[i]); end if;
          end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          if k ? 'drain' then drained:=drained+least(e_hp[i],n-block); end if;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if c_brand > 0 then h_dealt[me] := h_dealt[me] + n; end if;
          if n - block > best then
            best := n - block;
            best_by := h_id[me];
          end if;
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          if c_scale > 0 and f_scale = i - 1 then e_rage[i] := e_hp[i] > 0; end if;
          if e_hp[i] > 0 and not e_broken[i] then
            e_charge[i] := least(e_charge[i] + 1, coalesce((r -> 'foes' -> e_kind[i] ->> 'charge')::integer, 0));
          end if;
          broke := false;
          if e_hp[i] > 0 and e_air[i] > 0 then
            e_air[i] := e_air[i] - 1;
            if e_air[i] = 0 then
              -- 떨어졌다. 힘을 모으던 중이면 끊은 것이다
              e_fell[i] := true; e_broken[i] := true; e_brk[i] := 0;
              broke := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i] ->> 't' = 'big';
            end if;
          elsif e_hp[i] > 0 and e_brk[i] > 0 then
            e_brk[i] := greatest(0, e_brk[i] - 1 - k_brk - case when e_burn[i]>0 then coalesce((trait->>'burnBreak')::int,0) else 0 end);
            if e_brk[i] = 0 then
              e_broken[i] := true;
              broke := true;
            end if;
          end if;
          if broke then
            breaks := breaks + 1;
            if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
            energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
            for p in 1..3 loop
              if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
            end loop;
          end if;
          -- 겹빛: 때린 사람의 빛이 남고, 서 있는 사람 모두의 빛이 모이면 흰빛이 터진다(혼자면 피해 없이 장막만 걷힌다)
          if c_glow > 0 and e_hp[i] > 0 and e_glow[i] & (1 << (me - 1)) = 0 then
            e_glow[i] := e_glow[i] | (1 << (me - 1));
            x := (h_hp[1] > 0)::integer + 2 * (h_hp[2] > 0)::integer + 4 * (h_hp[3] > 0)::integer;
            if e_glow[i] & x = x then
              alone := e_glow[i] in (1, 2, 4);
              if not alone then
                block := least(e_sh[i], c_glow);
                e_sh[i] := e_sh[i] - block;
                e_hp[i] := greatest(0, e_hp[i] - (c_glow - block));
              end if;
              if e_hp[i] <= 0 then
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                  end loop;
                end if;
              elsif e_veil[i] or not alone then
                e_veil[i] := false;
                if not e_broken[i] and r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i] ->> 't' = 'big' then
                  e_broken[i] := true; e_brk[i] := 0;
                  breaks := breaks + 1;
                  if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
                  energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
                  for p in 1..3 loop
                    if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
                  end loop;
                end if;
              end if;
            end if;
          end if;
          -- 가시에 되받는다. 이것으로는 쓰러지지 않는다
          if thorn > 0 then
            block := least(h_sh[me], thorn);
            h_sh[me] := h_sh[me] - block;
            h_hp[me] := h_hp[me] - least(h_hp[me] - 1, thorn - block);
          end if;
        end loop;
        foreach i in array marked loop
          e_mark[i] := false;
        end loop;
        foreach i in array targets loop
          continue when e_hp[i] <= 0;
          if e_wet[i] = 0 then e_burn[i] := e_burn[i] + k_burn; end if;
          e_mark[i] := e_mark[i] or (k ->> 'mark')::integer = 1;
          e_weak[i] := greatest(e_weak[i], k_weak);
          if k ? 'delay' and not e_broken[i] and not coalesce(fx->((i-1)::text) ? 'waited',false)
             and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
            fx:=fx||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
          end if;
        end loop;
      end if;
      friends := case k_to when 'ally' then array[array_position(h_id, b)] when 'allies' then array[1, 2, 3] else array[me] end;
      foreach p in array friends loop
        continue when h_hp[p] <= 0;
        h_sh[p] := h_sh[p] + k_shield;
        if k_shield > 0 and h_id[p] = f_bolt then f_held := true; end if;
        heal_now:=case when k ? 'drain' then drained*(k->>'drain')::int/100
          when trait ? 'diagnose' and h_hp[p]*10<h_max[p]*3 then k_heal*(trait->>'diagnose')::int/100 else k_heal end;
        overflow_hp:=h_hp[p]+heal_now-h_max[p];
        if trait ? 'overflow' and overflow_hp>0 then
          h_sh[p]:=h_sh[p]+overflow_hp;
          if h_id[p]=f_bolt then f_held:=true; end if;
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + heal_now);
        if k_heal > 0 then h_po[p] := h_po[p] / 2; h_bind[p] := false; end if;
        h_bo[p] := h_bo[p] + k_boost;
      end loop;
      if (k ->> 'cover')::integer = 1 then
        cover := h_id[me];
        if f_bolt is not null then f_held := true; end if;
      end if;
      if (h_act[1] or h_hp[1] <= 0) and (h_act[2] or h_hp[2] <= 0) and (h_act[3] or h_hp[3] <= 0) then
        for p in 1..3 loop
          if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'all_shield')::integer, 0); end if;
        end loop;
      end if;
      -- 메아리: 이번 차례의 마지막 명령으로 적어 둔다
      if c_echo > 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_last := jsonb_build_object('who', h_id[me], 'id', a, 'to', k_to, 'at', case when k_to = 'random' then (struck - 1)::text else b end, 'dmg', (base * k_hits * c_echo + 50) / 100,
          'shield', (k_shield * c_echo + 50) / 100, 'heal', (k_heal * c_echo + 50) / 100, 'boost', (k_boost * c_echo + 50) / 100);
      end if;
      -- 별자리: 다음 별과 같은 명령이면 켜진다. 다 켜지면 적마다 별빛이 들고, 떨어지던 별이 부른 적에게(쓰러졌으면 체력이 가장 많은 적에게) 간다
      if c_star > 0 and f_lit < cardinality(f_stars) and r -> 'acts' ->> a = f_stars[f_lit + 1] and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_lit := f_lit + 1;
        if f_lit = cardinality(f_stars) then
          for j in 1..cardinality(e_hp) + 1 loop
            if j <= cardinality(e_hp) then
              i := j;
              n := (c_star * case f_lit when 1 then c_one when 3 then c_three else 100 end + 50) / 100;
              continue when e_hp[i] <= 0;
            else
              exit when sky_in = 0;
              i := sky_by + 1;
              if e_hp[i] <= 0 then
                select g.i into i from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1;
              end if;
              exit when i is null;
              n := (sky_n * c_swerve + 50) / 100;
              sky_in := 0;
            end if;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end loop;
        end if;
      end if;

      -- 열기: 때리는 기술이면 한 칸 오르고 아니면 한 칸 내린다
      if c_heat > 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
        f_heat := least(c_brim, greatest(0, f_heat + case when k_dmg > 0 then 1 else -1-coalesce((k->>'cool')::int,0) end));
      end if;

    elsif head = 'i' and phase = 'fight' and a is not null then
      select g.v into k from jsonb_array_elements(r -> 'items') as g (v) where g.v ->> 'id' = a;
      if k is null or f_used or coalesce((items ->> a)::integer, 0) <= 0 then
        raise exception 'bad move';
      end if;
      if (k ->> 'heal')::integer > 0 then
        p := array_position(h_id, b);
        if p is null or h_hp[p] <= 0 or (h_hp[p] >= h_max[p] and h_po[p] = 0 and not h_bind[p]) then
          raise exception 'bad move';
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (k ->> 'heal')::integer + 50) / 100);
        h_po[p] := h_po[p] / 2;
        h_bind[p] := false;
      elsif b is not null then
        raise exception 'bad move';
      end if;
      energy := energy + (k ->> 'energy')::integer;
      items := items || jsonb_build_object(a, (items ->> a)::integer - 1);
      f_used := true;

    elsif pick = 't' and phase = 'fight' then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_next := case when f_wind = 'tail' then 'head' when f_wind = 'head' then 'tail' end;
      f_deep := least(c_most, f_press + c_press);
      f_hot := f_heat;
      taunt:=null;
      if fx is not null then
        for p in 1..3 loop
          effect:=fx->h_id[p];
          if effect ? 'taunt' then taunt:=p; end if;
          continue when not effect ? 'remaining';
          select g.idx into i from generate_subscripts(e_hp,1) g(idx) where e_hp[g.idx]>0 and not e_under[g.idx] order by g.idx limit 1;
          if h_hp[p]>0 and i is not null then
            n:=(effect->>'summon')::int;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for z in 1..3 loop
              if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          end if;
          fx:=jsonb_set(fx,array[h_id[p]],case when h_hp[p]=0 or effect->>'remaining'='1' then effect-'remaining'-'summon'
            else effect||'{"remaining":1}'::jsonb end);
        end loop;
      end if;
      e_glow := array_fill(0, array[cardinality(e_hp)]);
      -- 방전할 적은 적이 움직이기 전에 정해진다(북이 채운 칸은 다음 차례에)
      e_full := array(select g.hp > 0 and not e_broken[g.n] and e_charge[g.n] > 0 and e_charge[g.n] >= (r -> 'foes' -> e_kind[g.n] ->> 'charge')::integer from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      movers := array(select g.hp > 0 from unnest(e_hp) with ordinality as g (hp, n) order by g.n);
      for i in 1..cardinality(e_hp) loop
        continue when not movers[i] or e_born[i] or e_hp[i]<=0;
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        e_under[i] := false;
        e_thorn[i] := 0;
        -- 다시 두를 껍질(이미 있거나 두르는 차례가 아니면 0). 날개가 있으면 껍질이 없을 때 떠오른다
        shell := case when m ->> 't' = 'harden' and e_crust[i] = 0 then coalesce((r -> 'foes' -> e_kind[i] ->> 'crust')::integer, 0) else 0 end;
        if not e_broken[i] and e_air[i] = 0 and e_crust[i] = 0 and r -> 'foes' -> e_kind[i] ? 'fly' then
          e_fell[i] := false;
          if shell = 0 then e_air[i] := (r -> 'foes' -> e_kind[i] ->> 'fly')::integer; end if;
        end if;
        -- 앞 차례에 한 공격과, 다음 차례에 되풀이될 수 있는 이번의 공격
        if fx->((i-1)::text) ? 'delay' then
          fx:=fx-((i-1)::text);
          if not e_broken[i] and not coalesce(e_full[i],false) then
            fx:=fx||jsonb_build_object((i-1)::text,'{"waited":1}'::jsonb);
            e_did[i]:=-1; e_turn[i]:=e_turn[i]-1; continue;
          end if;
        end if;
        did := e_did[i]; again := false;
        e_did[i] := case when c_echo > 0 and not e_broken[i] and m ->> 't' in ('hit', 'big', 'all') then e_move[i] else -1 end;
        if e_broken[i] or (m ->> 't' = 'echo' and did < 0) then
          null;
        elsif e_full[i] then
          n := coalesce((r -> 'foes' -> e_kind[i] ->> 'shock')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          n := n + e_up[i];
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          n := greatest(1, n);
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            blow := case when h_wet[p] > 0 then (n * c_wet + 50) / 100 else n end;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          e_charge[i] := 0;
          e_open[i] := true;
        elsif m ->> 't' = 'rain' then
          for p in 1..3 loop
            if h_hp[p] > 0 then h_wet[p] := c_soak + 1; end if;
          end loop;
          if (m ->> 'all')::boolean then
            for x in 1..cardinality(e_hp) loop
              if e_hp[x] > 0 then e_wet[x] := c_soak + 1; e_burn[x] := 0; end if;
            end loop;
          end if;
        elsif m ->> 't' = 'drum' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and g.i <> i);
          if cardinality(live) = 0 then e_up[i] := e_up[i] + n; end if;
          foreach x in array live loop
            e_up[x] := e_up[x] + n;
            if not e_broken[x] and not e_open[x] then
              e_charge[x] := least(e_charge[x] + coalesce((m ->> 'fill')::integer, 0), coalesce((r -> 'foes' -> e_kind[x] ->> 'charge')::integer, 0));
            end if;
          end loop;
        elsif m ->> 't' = 'guard' then
          n := coalesce((m ->> 'shield')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_sh[i] := e_sh[i] + n;
        elsif m ->> 't' = 'up' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'cheer' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and g.i <> i);
          if cardinality(live) = 0 then live := array[i]; end if;
          foreach x in array live loop
            e_up[x] := e_up[x] + n;
          end loop;
        elsif m ->> 't' = 'mend' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          if (m ->> 'all')::boolean then
            for x in 1..cardinality(e_hp) loop
              if e_hp[x] > 0 then e_hp[x] := least(e_max[x], e_hp[x] + n); end if;
            end loop;
          else
            e_hp[i] := least(e_max[i], e_hp[i] + n);
          end if;
        elsif m ->> 't' = 'rewind' and (not coalesce((m ->> 'ally')::boolean, false) or exists (select 1 from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 and g.i <> i)) then
          -- 되감기: 이번 차례가 시작될 때의 체력으로. ally면 자기 말고 가장 많이 닳은 제 편
          x := i;
          if (m ->> 'ally')::boolean then
            select g.i into x from unnest(e_hp, e_was) with ordinality as g (hp, was, i) where g.hp > 0 and g.i <> i order by greatest(0, g.was - g.hp) desc, g.i limit 1;
          end if;
          e_hp[x] := greatest(e_hp[x], e_was[x]);
        elsif m ->> 't' = 'rewind' or (m ->> 't' = 'comet' and sky_in > 0) then
          n := coalesce((m ->> 'up')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'dive' then
          e_under[i] := true;
        elsif m ->> 't' = 'thorn' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_thorn[i] := n;
        elsif shell > 0 then
          if c_plain = 1 then shell := (shell * early + 50) / 100; end if;
          e_air[i] := 0;
          e_crust[i] := shell;
        elsif m ->> 't' = 'gale' and f_next = 'tail' then
          f_next := 'head';
        elsif m ->> 't' = 'deepen' and c_press > 0 and f_deep < c_most then
          f_deep := least(c_most, f_deep + c_press);
        elsif m ->> 't' = 'stoke' then
          -- 이번 공격들은 돋우기 전의 칸으로 센다
          if c_heat > 0 then f_hot := least(c_brim, f_hot + coalesce((m ->> 'n')::integer, 0)); end if;
        elsif m ->> 't' = 'coil' then
          coiled := true;
        elsif m ->> 't' = 'bury' then
          -- 파묻기: 노린 사람이 서 있으면 새 차례에 빠진다. 앞에 선 사람이 대신하지 못한다
          x := array_position(h_id, e_at[i]);
          if h_hp[x] > 0 then h_bury[x] := true; end if;
        elsif m ->> 't' in ('gale', 'harden', 'deepen') then
          n := coalesce((m ->> 'up')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
        elsif m ->> 't' = 'veil' then
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 and not e_veil[g.i] and (g.i = i or coalesce((m ->> 'all')::boolean, false)));
          if cardinality(live) = 0 then
            n := coalesce((m ->> 'up')::integer, 0);
            if c_plain = 1 then n := (n * early + 50) / 100; end if;
            e_up[i] := e_up[i] + n;
          end if;
          foreach x in array live loop
            e_veil[x] := true;
          end loop;
        elsif m ->> 't' = 'call' then
          live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] <= 0 and r -> 'foes' -> e_kind[g.i] ? 'kin');
          if cardinality(live) = 0 then
            n := coalesce((m ->> 'up')::integer, 0);
            if c_plain = 1 then n := (n * early + 50) / 100; end if;
            e_up[i] := e_up[i] + n;
          end if;
          foreach x in array live loop
            e_hp[x] := greatest(1, (e_max[x] * coalesce((m ->> 'n')::integer, 0) + 50) / 100);
            e_sh[x] := 0; e_burn[x] := 0; e_mark[x] := false; e_weak[x] := 0; e_up[x] := 0; e_broken[x] := false;
          end loop;
        else
          if m ->> 't' = 'echo' then
            -- 되풀이: 앞의 공격과 같은 횟수로, 피해만
            again := true;
            m := r -> 'foes' -> e_kind[i] -> 'moves' -> did;
            m := jsonb_build_object('t', m -> 't', 'hits', coalesce(m -> 'hits', '1'));
          end if;
          swings := coalesce((m ->> 'hits')::integer, 1);
          n := e_dmg[i] + e_up[i];
          if again then n := (n * c_again + 50) / 100; end if;
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          if e_rage[i] then n := (n * c_rage + 50) / 100; end if;
          if e_droop[i] > 0 then
            if swings = 1 then n := (n * coalesce((r -> 'foes' -> e_kind[i] ->> 'droop')::integer, 100) + 50) / 100; else swings := swings - 1; end if;
          end if;
          if f_wind = 'head' then n := (n * (100 + c_wind) + 50) / 100; end if;
          if f_press > 0 then n := (n * (100 + f_press) + 50) / 100; end if;
          if f_heat > 0 then n := (n * (100 + f_heat * c_heat) + 50) / 100; end if;
          n := greatest(1, n);
          if m ->> 't' = 'comet' then
            -- 별을 부른다. 이번 차례의 끝에 하나 주므로 하나 더 적어 둔다
            sky_by := i - 1; sky_n := n; sky_in := c_far + 1;
            friends := '{}';
          elsif m ->> 't' = 'verdict' then
            -- 판결: 낙인 찍힌 사람만. 앞에 선 사람이 대신 맞지 못하고, 없거나 쓰러졌으면 헛친다
            x := array_position(h_id, e_at[i]);
            friends := case when h_hp[x] > 0 then array[x] else '{}'::integer[] end;
          elsif m ->> 't' = 'all' then
            friends := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
          else
            x := array_position(h_id, cover);
            if coalesce(h_hp[x],0)<=0 and h_hp[taunt]>0 then x:=taunt; end if;
            if x is null or h_hp[x] <= 0 then x := array_position(h_id, e_at[i]); end if;
            friends := array_fill(x, array[swings]);
          end if;
          h_was := h_hp[1] + h_hp[2] + h_hp[3];
          counters:='{}';
          foreach p in array friends loop
            if h_hp[p] <= 0 then
              p := case when h_hp[1] > 0 then 1 when h_hp[2] > 0 then 2 when h_hp[3] > 0 then 3 end;
              exit when p is null;
            end if;
            if fx->h_id[p] ? 'counter' and p<>all(counters) then counters:=counters||p; end if;
            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if h_hp[p] <= 0 then
              h_po[p] := 0;
              h_bind[p] := false;
              h_wet[p] := 0;
            elsif blow > block then
              if (m ->> 'bind')::boolean then h_bind[p] := true; end if;
              h_po[p] := h_po[p] + (coalesce((m ->> 'poison')::integer, 0) * c_venom + 50) / 100;
              x := coalesce((m ->> 'sap')::integer, 0);
              if c_plain = 1 then x := (x * early + 50) / 100; end if;
              if x > 0 then h_bo[p] := greatest(h_bo[p] - x, least(h_bo[p], -x)); end if;
            end if;
            if h_hp[p] > 0 and (m ->> 'wet')::boolean then h_wet[p] := c_soak + 1; end if;
          end loop;
          if m ->> 't' in ('hit', 'big', 'all', 'drink') then e_rage[i] := false; end if;
          if c_sip > 0 and not again and m ->> 't' in ('hit', 'big', 'all', 'drink') then
            e_hp[i] := least(e_max[i], e_hp[i] + ((h_was - h_hp[1] - h_hp[2] - h_hp[3]) * case when m ->> 't' = 'drink' then c_drink else c_sip end + 50) / 100);
          end if;
          foreach p in array counters loop
            n:=(fx->h_id[p]->>'counter')::int;
            fx:=fx#-array[h_id[p],'counter'];
            continue when h_hp[p]<=0 or e_hp[i]<=0;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for z in 1..3 loop
              if h_hp[z] > 0 then h_po[z] := h_po[z] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          end loop;
        end if;
        if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
          phase := 'end';
          won := false;
          exit;
        end if;
      end loop;
      -- 낙뢰: 적이 모두 움직인 뒤에 떨어진다. 막아 두었으면 체력이 가장 많은 적에게 튕긴다. 그 사람이 쓰러졌으면 없다
      p := array_position(h_id, f_bolt);
      if phase = 'fight' and p is not null and h_hp[p] > 0 and (not f_held or 0 < any(e_hp)) then
        n := c_bolt;
        if c_plain = 1 then n := (n * early + 50) / 100; end if;
        if f_held then
          select g.i into i from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1;
          n := (n * c_back + 50) / 100;
          if e_wet[i] > 0 then n := (n * c_wet + 50) / 100; end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
        else
          if h_wet[p] > 0 then n := (n * c_wet + 50) / 100; end if;
          block := least(h_sh[p], n);
          h_sh[p] := h_sh[p] - block;
          h_hp[p] := greatest(0, h_hp[p] - (n - block));
          if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      -- 떨어지는 별: 한 차례 가까워지고, 다 되면 서 있는 사람 모두에게 떨어진다
      if phase = 'fight' and sky_in > 0 then
        sky_in := sky_in - 1;
        if sky_in = 0 then
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            block := least(h_sh[p], sky_n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (sky_n - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      -- 열기: 적이 모두 움직인 뒤 끝까지 찼으면 터진다. 양쪽이 함께 다치고, 적이 모두 쓰러졌으면 이긴 것이다
      if phase = 'fight' and c_heat > 0 then
        f_heat := f_hot;
        if f_heat >= c_brim then
          f_heat := 0;
          for i in 1..cardinality(e_hp) loop
            continue when e_hp[i] <= 0;
            n := (e_max[i] * c_scorch + 50) / 100;
            block := least(e_sh[i], n);
            e_sh[i] := e_sh[i] - block;
            e_hp[i] := greatest(0, e_hp[i] - (n - block));
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end loop;
          for p in 1..3 loop
            continue when h_hp[p] <= 0;
            n := (h_max[p] * c_erupt + 50) / 100;
            block := least(h_sh[p], n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (n - block));
            if h_hp[p] <= 0 then h_po[p] := 0; h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
            phase := 'end'; won := false;
          end if;
        end if;
      end if;
      if phase = 'fight' then
        for i in 1..cardinality(e_hp) loop
          continue when e_hp[i] <= 0;
          e_weak[i] := greatest(0, e_weak[i] - 1);
          if not e_broken[i] then e_droop[i] := greatest(0, e_droop[i] - 1); end if;
          e_turn[i] := e_turn[i] + 1;
          if e_burn[i] > 0 then
            e_hp[i] := greatest(0, e_hp[i] - e_burn[i]);
            e_burn[i] := e_burn[i] - 1;
            if e_hp[i] <= 0 then
              e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
              for p in 1..3 loop
                if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
              end loop;
              if r -> 'foes' -> e_kind[i] ? 'root' then
                -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                for x in 1..cardinality(e_hp) loop
                  if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                end loop;
              end if;
            end if;
          end if;
        end loop;
        begins := true;
        -- 독: 쌓인 만큼 닳고 하나 준다. 불에 적이 모두 쓰러졌으면 이긴 것이 먼저다
        if exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
          for p in 1..3 loop
            continue when h_hp[p] <= 0 or h_po[p] = 0;
            h_hp[p] := greatest(0, h_hp[p] - h_po[p]);
            h_po[p] := case when h_hp[p] > 0 then h_po[p] - 1 else 0 end;
            if h_hp[p] <= 0 then h_bind[p] := false; h_wet[p] := 0; end if;
          end loop;
          if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
            phase := 'end'; won := false; begins := false;
          end if;
        end if;
        -- 메아리: 이번 차례의 마지막 명령이 줄어든 힘으로 한 번 더 든다. 방패는 새 차례를 연 뒤에 두른다
        if begins and f_last is not null and exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
          n := (f_last ->> 'dmg')::integer;
          if n > 0 then
            if f_last ->> 'to' = 'foes' then
              targets := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
            else
              x := (f_last ->> 'at')::integer + 1;
              if e_hp[x] <= 0 then select g.i into x from unnest(e_hp) with ordinality as g (hp, i) where g.hp > 0 order by g.hp desc, g.i limit 1; end if;
              targets := array[x];
            end if;
            foreach i in array targets loop
              continue when e_hp[i] <= 0;
              block := least(e_sh[i], n);
              e_sh[i] := e_sh[i] - block;
              e_hp[i] := greatest(0, e_hp[i] - (n - block));
              if e_hp[i] <= 0 then
                e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
                for p in 1..3 loop
                  if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                end loop;
                if r -> 'foes' -> e_kind[i] ? 'root' then
                  -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                  for x in 1..cardinality(e_hp) loop
                    if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                  end loop;
                end if;
              end if;
            end loop;
          end if;
          if exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
            for p in 1..3 loop
              continue when h_hp[p] <= 0 or (f_last ->> 'to' <> 'allies' and h_id[p] <> case when f_last ->> 'to' = 'ally' then f_last ->> 'at' else f_last ->> 'who' end);
              h_hp[p] := least(h_max[p], h_hp[p] + (f_last ->> 'heal')::integer);
              h_bo[p] := h_bo[p] + (f_last ->> 'boost')::integer;
              h_ring[p] := (f_last ->> 'shield')::integer;
            end loop;
          end if;
          f_last := null;
        end if;
        if begins then
          h_wet := array(select greatest(0, g.v - 1) from unnest(h_wet) with ordinality as g (v, n) order by g.n);
          e_wet := array(select greatest(0, g.v - 1) from unnest(e_wet) with ordinality as g (v, n) order by g.n);
        end if;
      end if;

    elsif head = 'g' and phase = 'gift' and a is not null and b is null and a = any (offer) then
      taking := a;
      lefts := lefts - 1;
      offer := '{}';
      if lefts > 0 then want := 3; else moving := true; end if;

    elsif head = 'e' and phase = 'event' and b is null and a in ('a', 'b') then
      select e into m from jsonb_array_elements(r -> 'events') e where e ->> 'id' = ev_id;
      if m is null then
        raise exception 'bad move';
      end if;
      if a = 'a' then
        seed := seed * 48271 % 2147483647;
        p := 1 + seed % 3;
        h_hp[p] := h_hp[p] - least((m ->> 'hurt')::integer, h_hp[p] - 1);
        want := 1;
      else
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (m ->> 'heal')::integer);
        end loop;
        moving := true;
      end if;

    elsif head = 'c' and phase = 'rest' and b in ('0', '1') and a = any (h_id[2:3]) then
      p := array_position(h_id, a);
      h_bond[p] := h_bond[p] + 1;
      if a <> all (told) then told := told || a; end if;
      moving := true;

    else
      raise exception 'bad move';
    end if;

    -- 갈라지기: 기술 하나가 끝난 뒤나 차례의 끝에 절반 아래로 남은 적. 새 적은 맨 뒤에 붙고 이번 차례에는 움직이지 않는다
    if phase = 'fight' and head in ('a', 't') and true = any (e_whole) then
      for i in 1..cardinality(e_hp) loop
        continue when not e_whole[i] or e_hp[i] < 2 or e_hp[i] * 2 >= e_max[i];
        n := e_hp[i] / 2;
        e_hp[i] := e_hp[i] - n;
        e_kind := e_kind || e_kind[i]; e_hp := e_hp || n; e_max := e_max || e_max[i]; e_sh := e_sh || 0; e_burn := e_burn || 0; e_mark := e_mark || false; e_weak := e_weak || 0; e_up := e_up || e_up[i];
        e_turn := e_turn || (e_turn[i] + 1); e_move := e_move || e_move[i]; e_dmg := e_dmg || 0; e_at := e_at || null::text; e_brk := e_brk || 0; e_broken := e_broken || false; e_under := e_under || false;
        e_droop := e_droop || 0; e_thorn := e_thorn || 0; e_air := e_air || 0; e_fell := e_fell || false; e_crust := e_crust || 0; e_veil := e_veil || e_veil[i]; e_born := e_born || true; e_glow := e_glow || 0;
        e_wet := e_wet || 0; e_charge := e_charge || 0; e_open := e_open || false; e_was := e_was || 0; e_did := e_did || -1;
        e_whole[i] := false; e_whole := e_whole || false;
        if cardinality(e_hp) >= 4 then e_whole := array_fill(false, array[cardinality(e_hp)]); end if;
      end loop;
    end if;

    -- 싸움에서 이겼다
    if phase = 'fight' and starting is null and not exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
      begins := false;
      for p in 1..3 loop
        if h_hp[p] <= 0 then h_hp[p] := (h_max[p] * (r -> 'cfg' ->> 'revive')::integer + 50) / 100; end if;
        h_hp[p] := least(h_max[p], h_hp[p] + coalesce((perks ->> 'after_heal')::integer, 0));
      end loop;
      fx:=null;
      h_sh := array[0, 0, 0]; h_bo := array[0, 0, 0]; h_act := array[false, false, false]; h_bind := h_act; h_wet := h_sh; h_dealt := h_sh; h_sunk := h_act;
      if f_kind = 'boss' or c_plain = 1 then
        phase := 'end';
        won := true;
      else
        lefts := case when f_kind = 'elite' then 2 else 1 end;
        want := 3;
      end if;
    end if;

    -- 챙기기와 셋 가운데 고르기(고른 것을 챙긴 뒤 다음 셋, 낯선 곳에서는 하나를 뽑아 바로 챙김)
    for j in 1..2 loop
      if taking is not null then
        gifts := gifts || taking;
        fresh := true;
        select coalesce((g -> 'patch' ->> 'max_hp')::integer, 0) into x from jsonb_array_elements(r -> 'gifts') g where g ->> 'id' = taking and g ->> 'skill' is null;
        for p in 1..3 loop
          h_max[p] := h_max[p] + coalesce(x, 0);
          h_hp[p] := h_hp[p] + coalesce(x, 0);
        end loop;
        taking := null;
      end if;
      if want > 0 then
        pool := array(select g.v ->> 'id' from jsonb_array_elements(r -> 'gifts') with ordinality as g (v, n)
          where g.v ->> 'id' <> all (gifts) and (g.v ->> 'who' is null or g.v ->> 'who' = any (h_id)) order by g.n);
        offer := '{}';
        while cardinality(offer) < want and cardinality(pool) > 0 loop
          seed := seed * 48271 % 2147483647;
          x := 1 + seed % cardinality(pool);
          offer := offer || pool[x];
          pool := pool[:x - 1] || pool[x + 1:];
        end loop;
        want := 0;
        if phase = 'event' then
          taking := offer[1];
          moving := true;
        elsif cardinality(offer) = 0 then
          moving := true;
        else
          phase := 'gift';
          f_kind := null;
        end if;
      end if;
    end loop;

    if starting is not null then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      seed := seed * 48271 % 2147483647;
      e_kind := array(select jsonb_array_elements_text(r -> 'packs' -> starting -> (seed % jsonb_array_length(r -> 'packs' -> starting))::integer));
      phase := 'fight'; f_kind := starting; f_turn := 0; energy := 0; cover := null;
      n := cardinality(e_kind);
      e_hp := '{}'; e_turn := '{}';
      for i in 1..n loop
        e_hp[i] := ((r -> 'foes' -> e_kind[i] ->> 'hp')::integer * early + 50) / 100;
        seed := seed * 48271 % 2147483647;
        e_turn[i] := seed % (r -> 'foes' -> e_kind[i] ->> 'start')::integer;
      end loop;
      e_max := e_hp;
      e_sh := array_fill(0, array[n]); e_burn := e_sh; e_weak := e_sh; e_up := e_sh; e_dmg := e_sh; e_brk := e_sh;
      e_mark := array_fill(false, array[n]); e_broken := e_mark; e_under := e_mark; e_droop := e_sh; e_thorn := e_sh; e_air := e_sh; e_fell := e_mark; e_crust := e_sh; e_born := e_mark; e_glow := e_sh; e_wet := e_sh; e_charge := e_sh; e_open := e_mark; e_was := e_sh; e_did := array_fill(-1, array[n]); f_last := null;
      f_stars := null; f_lit := 0; sky_in := 0; e_rage := e_mark; f_scale := null; f_scaled := null; coiled := false; f_heat := 0;
      e_veil := array(select coalesce((r -> 'foes' -> g.k ->> 'veil')::boolean, false) from unnest(e_kind) with ordinality as g (k, i) order by g.i);
      e_whole := array(select n < 4 and coalesce((r -> 'foes' -> g.k ->> 'split')::boolean, false) from unnest(e_kind) with ordinality as g (k, i) order by g.i);
      for i in 1..n loop
        x := coalesce((r -> 'foes' -> e_kind[i] ->> 'crust')::integer, 0);
        if x > 0 then e_crust[i] := case when c_plain = 1 then (x * early + 50) / 100 else x end;
        else e_air[i] := coalesce((r -> 'foes' -> e_kind[i] ->> 'fly')::integer, 0); end if;
      end loop;
      f_wind := case when (r -> 'steps' -> step ->> 'wind')::integer > 0 then 'tail' end;
      e_move := array_fill(-1, array[n]); e_at := array_fill(null::text, array[n]);
      x := coalesce((perks ->> 'start_shield')::integer, 0);
      h_bo := array[0, 0, 0];
      h_sh := array[x + (h_bond[1] + h_bond[2] + h_bond[3]) * c_bond, x + h_bond[2] * c_bond, x + h_bond[3] * c_bond];
      begins := true;
    end if;

    if begins then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_turn := f_turn + 1;
      if starting is null then f_wind := f_next; end if;
      f_press := case when starting is null and c_press > 0 then f_deep else 0 end;
      turns := turns + 1;
      energy := (r -> 'cfg' ->> 'energy')::integer + case when f_turn = 1 then coalesce((perks ->> 'first_energy')::integer, 0) else 0 end;
      cover := null;
      f_used := false;
      f_bolt := null; f_held := false;
      if r->'heroes'->'me' ? 'perks' then
        if f_turn=1 then fx:='{}'; end if;
        for p in 1..3 loop
          if f_turn=1 then
            trait:=r->'heroes'->h_id[p]->'perks';
            h_sh[p]:=h_sh[p]+coalesce((trait->>'firstShield')::int,0);
            h_bo[p]:=h_bo[p]+coalesce((trait->>'firstBoost')::int,0);
            energy:=energy+coalesce((trait->>'firstEnergy')::int,0);
            fx:=fx||jsonb_build_object(h_id[p],'{}'::jsonb);
          else
            fx:=jsonb_set(fx,array[h_id[p]],(fx->h_id[p])-'counter'-'taunt');
          end if;
        end loop;
      end if;
      -- 역린: 서 있는 적의 번호 차례로 하나. 하나뿐이면 두 차례에 한 번, 누가 몸을 말았으면 없다
      if c_scale > 0 then
        live := array(select g.i - 1 from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
        if coiled or cardinality(live) = 0 or (cardinality(live) = 1 and f_scale is not distinct from live[1]) then
          f_scale := null;
        else
          select coalesce(min(g.i) filter (where g.i > coalesce(f_scaled, -1)), min(g.i)) into f_scale from unnest(live) as g (i);
          f_scaled := f_scale;
        end if;
        coiled := false;
      end if;
      -- 모래늪: 앞 차례에 기술을 쓰지 않았거나 적이 파묻은 서 있는 사람. 첫 차례에는 없다
      for p in 1..3 loop
        h_sunk[p] := c_sand > 0 and f_turn > 1 and h_hp[p] > 0 and (not h_act[p] or h_bury[p]);
      end loop;
      h_bury := '{f,f,f}';
      h_act := array[false, false, false];
      if f_turn > 1 then h_sh := h_ring; end if;
      h_ring := array[0, 0, 0];
      -- 낙인: 앞 차례에 가장 큰 피해를 준 서 있는 사람(같으면 앞사람)
      f_brand := null;
      if c_brand > 0 then
        select h_id[g.p] into f_brand from unnest(h_hp, h_dealt) with ordinality as g (hp, d, p) where g.hp > 0 and g.d > 0 order by g.d desc, g.p limit 1;
      end if;
      h_dealt := array[0, 0, 0];
      live := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves';
        if e_move[i] < 0 or m -> e_move[i] ->> 't' <> 'guard' or e_broken[i] or e_open[i] then e_sh[i] := 0; end if;
        e_move[i] := e_turn[i] % jsonb_array_length(m);
        -- 되풀이할 것이 있으면 그 공격의 값으로
        again := m -> e_move[i] ->> 't' = 'echo' and e_did[i] >= 0;
        m := m -> case when again then e_did[i] else e_move[i] end;
        e_dmg[i] := (coalesce((m ->> 'dmg')::integer, 0) * early + 50) / 100;
        e_brk[i] := case when not again and (m ->> 't' in ('big', 'rewind', 'drink', 'stoke') or (m ->> 't' = 'verdict' and f_brand is not null)) then coalesce((m ->> 'brk')::integer, 0) else 0 end;
        -- 방전한 다음 차례는 틈이다
        e_open[i] := e_open[i] and not e_broken[i];
        e_broken[i] := e_open[i];
        if e_open[i] then e_brk[i] := 0; end if;
        e_born[i] := false;
        -- 되풀이는 앞에서 노리던 사람을 다시 노린다
        if not again or m ->> 't' = 'all' or coalesce(h_hp[array_position(h_id, e_at[i])], 0) <= 0 then e_at[i] := null; end if;
        if m ->> 't' = 'verdict' or (m ->> 't' in ('hit', 'big') and e_at[i] is null and f_brand is not null) then
          e_at[i] := f_brand;
        elsif m ->> 't' in ('hit', 'big', 'bury', 'drink') and e_at[i] is null then
          seed := seed * 48271 % 2147483647;
          -- 젖은 사람을 노리는 공격
          targets := case when (m ->> 'seek')::boolean then array(select g.i from unnest(live) with ordinality as g (i, n) where h_wet[g.i] > 0 order by g.n) else '{}' end;
          if cardinality(targets) = 0 then targets := live; end if;
          e_at[i] := h_id[targets[1 + seed % cardinality(targets)]];
        end if;
      end loop;
      if c_bolt > 0 and f_turn > 1 and f_turn % c_every = 0 then
        seed := seed * 48271 % 2147483647;
        f_bolt := h_id[live[1 + seed % cardinality(live)]];
      end if;
      if c_star > 0 then
        e_was := e_hp;
        -- 이번 차례의 별자리: 서 있는 사람들이 받은 기력으로 순서대로 다 할 수 있는 것 가운데 하나. 바로 앞의 것과 같은 것은 그것뿐일 때만
        olds := f_stars; f_stars := null; f_lit := 0;
        n := least(2, cardinality(live));
        if cardinality(live) > 2 then
          seed := seed * 48271 % 2147483647;
          if seed % 100 < c_often then n := 3; end if;
        end if;
        while n > 0 loop
          names := public.trip_stars(r, gifts, array(select h_id[g.i] from unnest(live) as g (i)), array(select h_id[g.i] from unnest(live) as g (i) where h_bind[g.i]), energy, n);
          if olds is not null and exists (select 1 from unnest(names) as g (v) where g.v <> array_to_string(olds, ',')) then names := array_remove(names, array_to_string(olds, ',')); end if;
          if cardinality(names) > 0 then
            seed := seed * 48271 % 2147483647;
            f_stars := string_to_array(names[1 + seed % cardinality(names)], ',');
            exit;
          end if;
          n := n - 1;
        end loop;
      end if;
    end if;

    if moving then
      step := step + 1;
      phase := 'road'; f_kind := null; offer := '{}'; lefts := 0; ev_id := null; ev_who := null;
    end if;
  end loop;

  return s || jsonb_build_object('seed', seed, 'step', step, 'phase', phase, 'kinds', to_jsonb(kinds), 'gifts', to_jsonb(gifts), 'offer', to_jsonb(offer), 'left', lefts,
    'event', case when ev_id is null then null else jsonb_build_object('id', ev_id, 'who', ev_who) end, 'told', to_jsonb(told),
    'turns', turns, 'breaks', breaks, 'best', best, 'by', best_by, 'won', won,
    'party', (select jsonb_agg(jsonb_build_object('id', h_id[g.i], 'hp', h_hp[g.i], 'max', h_max[g.i], 'shield', h_sh[g.i], 'boost', h_bo[g.i], 'acted', h_act[g.i], 'bond', h_bond[g.i])
        || case when h_po[g.i] > 0 then jsonb_build_object('poison', h_po[g.i]) else '{}'::jsonb end || case when h_bind[g.i] then '{"bound": true}'::jsonb else '{}'::jsonb end || case when h_wet[g.i] > 0 then jsonb_build_object('wet', h_wet[g.i]) else '{}'::jsonb end
        || case when h_dealt[g.i] > 0 then jsonb_build_object('dealt', h_dealt[g.i]) else '{}'::jsonb end
        || case when h_sunk[g.i] then '{"sunk": true}'::jsonb else '{}'::jsonb end order by g.i)
      from generate_series(1, 3) as g (i)),
    'fight', case when f_kind is null then null else jsonb_build_object('kind', f_kind, 'turn', f_turn, 'energy', energy, 'cover', cover,
      'foes', (select jsonb_agg(jsonb_build_object('kind', e_kind[g.i], 'hp', e_hp[g.i], 'max', e_max[g.i], 'shield', e_sh[g.i], 'burn', e_burn[g.i], 'mark', e_mark[g.i],
          'weak', e_weak[g.i], 'up', e_up[g.i], 'turn', e_turn[g.i], 'move', e_move[g.i], 'dmg', e_dmg[g.i], 'at', e_at[g.i], 'brk', e_brk[g.i], 'broken', e_broken[g.i])
          || case when e_under[g.i] then '{"under": true}'::jsonb else '{}'::jsonb end || case when e_droop[g.i] > 0 then jsonb_build_object('droop', e_droop[g.i]) else '{}'::jsonb end
          || case when e_thorn[g.i] > 0 then jsonb_build_object('thorn', e_thorn[g.i]) else '{}'::jsonb end || case when e_air[g.i] > 0 then jsonb_build_object('air', e_air[g.i]) else '{}'::jsonb end
          || case when e_fell[g.i] then '{"fell": true}'::jsonb else '{}'::jsonb end || case when e_crust[g.i] > 0 then jsonb_build_object('crust', e_crust[g.i]) else '{}'::jsonb end
          || case when e_veil[g.i] then '{"veil": true}'::jsonb else '{}'::jsonb end || case when e_whole[g.i] then '{"whole": true}'::jsonb else '{}'::jsonb end || case when e_born[g.i] then '{"born": true}'::jsonb else '{}'::jsonb end
          || case when e_glow[g.i] > 0 then jsonb_build_object('glow', (select jsonb_agg(h_id[y.j] order by y.j) from generate_series(1, 3) as y (j) where e_glow[g.i] & (1 << (y.j - 1)) > 0)) else '{}'::jsonb end
          || case when e_wet[g.i] > 0 then jsonb_build_object('wet', e_wet[g.i]) else '{}'::jsonb end || case when e_charge[g.i] > 0 then jsonb_build_object('charge', e_charge[g.i]) else '{}'::jsonb end || case when e_open[g.i] then '{"open": true}'::jsonb else '{}'::jsonb end || case when e_was[g.i] > 0 then jsonb_build_object('was', e_was[g.i]) else '{}'::jsonb end || case when e_did[g.i] >= 0 and e_hp[g.i] > 0 then jsonb_build_object('did', e_did[g.i]) else '{}'::jsonb end || case when e_rage[g.i] and e_hp[g.i] > 0 then '{"rage": true}'::jsonb else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end
      || case when fx is not null then jsonb_build_object('fx',fx) else '{}'::jsonb end
      || case when f_wind is not null then jsonb_build_object('wind', f_wind) else '{}'::jsonb end || case when c_press > 0 then jsonb_build_object('press', f_press) else '{}'::jsonb end || case when f_brand is not null then jsonb_build_object('brand', f_brand) else '{}'::jsonb end
      || case when f_bolt is not null then jsonb_build_object('bolt', f_bolt) else '{}'::jsonb end || case when f_held then '{"held": true}'::jsonb else '{}'::jsonb end
      || case when f_stars is not null then jsonb_build_object('stars', to_jsonb(f_stars)) else '{}'::jsonb end || case when f_lit > 0 then jsonb_build_object('lit', f_lit) else '{}'::jsonb end
      || case when sky_in > 0 then jsonb_build_object('comet', jsonb_build_object('by', sky_by, 'n', sky_n, 'in', sky_in)) else '{}'::jsonb end || case when f_last is not null then jsonb_build_object('last', f_last) else '{}'::jsonb end
      || case when f_scale is not null then jsonb_build_object('scale', f_scale) else '{}'::jsonb end || case when f_scaled is not null then jsonb_build_object('scaled', f_scaled) else '{}'::jsonb end || case when c_heat > 0 then jsonb_build_object('heat', f_heat) else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$function$;
do $$
declare f regprocedure;
begin
 for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in
  ('hero_open','hero_equip','hero_promote','hero_offer','hero_pow','hero_curve','hero_grow','hero_scale','hero_rules','hero_list')
 loop execute format('revoke all on function %s from public,anon,authenticated',f); end loop;
end $$;
revoke all on function public.run_start(text[],text,boolean) from public,anon,authenticated;
grant execute on function public.run_start(text[],text,boolean), public.hero_open(),public.hero_equip(text,text[]),public.hero_promote(text,text) to authenticated;
commit;
