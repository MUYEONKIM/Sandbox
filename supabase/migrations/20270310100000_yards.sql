-- 목장과 과수원. 옛 화면의 함수를 먼저 닫고 옮긴다. 함수와 자료는 지우지 않는다.
begin;
set local lock_timeout='3s';
revoke execute on function
  public.ranch_action(uuid,text,jsonb), public.ranch_state(int), public.ranch_pasture(),
  public.orchard_action(uuid,text,jsonb), public.orchard_state(uuid[]), public.sell_goods(text,text)
  from public, anon, authenticated;

insert into public.content_settings(key,value,min_value,max_value,enabled,note) values
 ('ranch.care_hours',6,1,48,true,'목장과 과수원 돌보기 간격'),
 ('ranch.bonus',1,1,10,true,'동물 정성'),
 ('ranch.limit',100,1,100,true,'동물 정성 한도'),
 ('ranch.sectors',16,1,60,true,'목장 구역 수'),
 ('orchard.bonus',2,1,10,true,'나무 정성'),
 ('orchard.lots',32,1,100,true,'과수원 땅 수'),
 ('orchard.lot1',0,0,1000000,true,'첫 땅'),
 ('orchard.lot2',100000,0,1000000,true,'둘째 땅'),
 ('orchard.lot3',200000,0,1000000,true,'셋째 땅'),
 ('orchard.lot4',350000,0,1000000,true,'넷째 땅'),
 ('orchard.lot5',550000,0,1000000,true,'다섯째 땅'),
 ('orchard.soil',100,1,10000,true,'거름'),
 ('orchard.honey',4500,4000,100000,true,'꿀')
on conflict(key) do nothing;

alter table public.player_goods add column if not exists extra bigint not null default 0 check(extra>=0);
-- 요리, 선물, 부탁, 퀘스트의 기존 차감 경로에 공통으로 적용한다.
create or replace function public.yard_reduce_extra() returns trigger language plpgsql set search_path='' as $$
begin
 if old.count>new.count and old.extra>0 then
   -- 버림이라 여러 번에 나눠 써도 한 번에 쓸 때보다 많이 남지 않는다.
   new.extra:=floor(old.extra::numeric*new.count/old.count);
 end if;
 return new;
end $$;
create or replace trigger yard_reduce_extra before update of count on public.player_goods
 for each row execute function public.yard_reduce_extra();

create table if not exists public.ranch_terms(
 id text primary key references public.ranch_species,
 baby int not null check(baby>0), adult int not null check(adult>baby),
 hours int not null check(hours>0), birth_days int check(birth_days>0), ration int not null check(ration>0)
);
insert into public.ranch_terms values
 ('hen',12000,30000,20,null,1),('duck',16000,38000,44,null,1),('pig',30000,72000,44,3,2),
 ('sheep',31000,75000,68,4,2),('goat',32000,78000,20,4,2),('cow',42000,102000,20,6,3)
on conflict do nothing;
alter table public.ranch_barns alter column barn drop not null;
alter table public.ranch_animals
 alter column checked set default current_date,
 add column if not exists bonus int not null default 0 check(bonus>=0),
 add column if not exists fed_at timestamptz,
 add column if not exists watered_at timestamptz,
 add column if not exists petted_at timestamptz,
 add column if not exists gathered_at timestamptz,
 add column if not exists birthed_at timestamptz,
 add column if not exists fresh boolean not null default false;

create table if not exists public.orchard_kinds(
 id text primary key references public.content_goods, base text not null references public.orchard_fruits,
 price int not null check(price>0), days int not null check(days>0),
 hours int not null check(hours>0), amount int not null check(amount>0)
);
insert into public.orchard_kinds
 select case when rare then f.special else f.id end,f.id,case when rare then p*3/2 else p end,d,h,n
 from (values ('cherry',7500,1,8,6),('tangerine',5000,1,12,4),('apple',6000,2,12,4),
              ('pear',7000,2,20,2),('peach',15000,3,24,3),('persimmon',20000,3,24,3)) v(id,p,d,h,n)
 join public.orchard_fruits f using(id) cross join (values(true),(false)) r(rare)
on conflict do nothing;
create table if not exists public.orchard_lots(
 lot int primary key check(lot>0), owner uuid not null references public.orchards on delete cascade,
 nth int not null check(nth between 1 and 5), bought_at timestamptz not null default now(),
 paid int not null check(paid>=0), unique(owner,nth)
);
create table if not exists public.orchard_saplings(
 player uuid references public.orchards on delete cascade, kind text, count int not null check(count>=0),
 primary key(player,kind)
);
alter table public.orchards add column if not exists started boolean not null default false,
 add column if not exists gift boolean not null default false;
alter table public.orchard_trees drop constraint if exists orchard_trees_slot_check,
 add constraint orchard_trees_slot_check check(slot between 0 and 39),
 add column if not exists kind text references public.orchard_kinds,
 add column if not exists picked int not null default 0 check(picked between 0 and 5),
 add column if not exists bonus int not null default 0 check(bonus>=0),
 add column if not exists watered_at timestamptz,
 add column if not exists soiled_at timestamptz,
 add column if not exists gift boolean not null default false;
alter table public.ranch_terms enable row level security;
alter table public.orchard_kinds enable row level security;
alter table public.orchard_lots enable row level security;
alter table public.orchard_saplings enable row level security;
revoke all on public.ranch_terms, public.orchard_kinds, public.orchard_lots, public.orchard_saplings from public,anon,authenticated;

-- 처음 한 번만 기존 재산과 위치를 옮긴다. 유료 나무는 심은 시각과 자리까지 일치한 거래만 센다.
do $$
declare r record; refund bigint; bottles int;
begin
 insert into public.content_settings(key,value,min_value,max_value,enabled,note)
 values('orchard.migrated',1,0,1,true,'목장과 과수원 이전 완료') on conflict do nothing;
 if not found then return; end if;
 -- 옛 화면이 하던 일이 끝난 뒤에 옮긴다.
 lock table public.ranch_barns, public.ranch_animals, public.orchards, public.orchard_trees, public.player_goods in share row exclusive mode;
 with old as (delete from public.player_goods where grade<>'normal' returning *)
 insert into public.player_goods as g(player,item,grade,count,extra)
 select player,item,'normal',sum(count),round(sum(count::numeric*worth*case grade when 'good' then .2 else .5 end))
 from old join public.content_goods on id=item group by player,item
 on conflict(player,item,grade) do update set count=g.count+excluded.count, extra=g.extra+excluded.extra;
 -- 새로 시작하는 사람과 같게 사료 스무 개는 있게 한다.
 update public.ranch_barns set feed=greatest(feed+fodder,20),fodder=0;
 update public.ranch_animals set bonus=(hearts+4)/5,
   fed_at=fed::timestamp at time zone 'Asia/Seoul', gathered_at=collected::timestamp at time zone 'Asia/Seoul';
 update public.orchard_trees t set kind=case when grafted is null then fruit else f.special end,bonus=care*2
   from public.orchard_fruits f where f.id=t.fruit;
 update public.orchards set started=true where starter='planted';
 for r in select * from public.orchards order by player loop
   perform 1 from public.profiles where id=r.player for update;
   select coalesce(sum(greatest((h.result->>'cost')::int-k.price,0)),0) into refund
   from public.orchard_trees t join public.orchard_kinds k on k.id=t.kind
   join public.orchard_history h on h.player=t.player and h.action='plant' and h.at=t.planted
      and (h.result->>'slot')::int=t.slot where t.player=r.player;
   select 3*count(*)+public.orchard_setting('honey_count')*count(*) filter
     (where stamp+public.orchard_setting('honey_hours')*interval '1 hour'<=now()) into bottles from unnest(r.hives) stamp;
   update public.profiles set gold=gold+refund where id=r.player and refund>0;
   insert into public.player_goods as g(player,item,grade,count) values(r.player,'honey','normal',bottles)
      on conflict(player,item,grade) do update set count=g.count+excluded.count;
   insert into public.orchard_history(player,request,action,result)
     values(r.player,gen_random_uuid(),'move',jsonb_build_object('earned',refund,'honey',bottles));
 end loop;
 update public.profiles set map='plains',x=59,y=21 where map='ranch' or map~'^barn([1-9]|[1-5][0-9]|60)$';
 update public.profiles set map='plains',x=62,y=32 where map='orchard';
end $$;

create or replace view public.yard_goods with (security_invoker=true) as
 select g.player,g.item,c.kind,c.sort,sum(g.count)::bigint as count,
   sum(g.count::bigint*public.goods_price(g.item,g.grade)+g.extra)::bigint as total
 from public.player_goods g join public.content_goods c on c.id=g.item
 where g.count>0 and public.goods_on(c.kind) group by g.player,g.item,c.kind,c.sort;

create or replace function public.yard_stock() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
   'catalog',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'label',label) order by sort)
     from public.content_goods where public.goods_on(kind)),'[]'),
   'goods',coalesce((select jsonb_agg(jsonb_build_object('item',item,'count',count,'total',total) order by sort)
     from public.yard_goods where player=auth.uid()),'[]'))
$$;
create or replace function public.yard_sell(who uuid, place text, target text) returns jsonb language plpgsql set search_path='' as $$
declare earned bigint; sold bigint;
begin
 select sum(total),sum(count) into earned,sold from public.yard_goods
   where player=who and kind=place and (target is null or item=target);
 if coalesce(earned,0)<=0 then raise exception 'not enough'; end if;
 update public.player_goods g set count=0 from public.content_goods c
   where player=who and g.item=c.id and c.kind=place and (target is null or g.item=target) and g.count>0;
 update public.profiles set gold=gold+earned where id=who;
 return jsonb_build_object('item',target,'count',sold,'earned',earned);
end $$;

create or replace view public.ranch_life with (security_invoker=true) as
 with base as (
   select a.id,a.player,a.species,a.color,a.name,a.adopted,a.bonus,a.fed_at,a.watered_at,
     a.petted_at,a.gathered_at,a.birthed_at,a.fresh,s.good,s.amount,r.ration,r.baby,r.adult,r.hours,r.birth_days,
     a.adopted+s.days*interval '24 hours' as grown,
     public.ranch_setting('care_hours')*interval '1 hour' as gap
   from public.ranch_animals a join public.ranch_species s on s.id=a.species join public.ranch_terms r on r.id=s.id
 )
 select b.*, (case when grown>now() then baby else adult end)*(100+bonus)/100 as price,
   coalesce(fed_at+gap,adopted) as feed_at,coalesce(watered_at+gap,adopted) as water_at,
   coalesce(petted_at+gap,adopted) as pet_at,
   case when fed_at is not null and (gathered_at is null or fed_at>gathered_at)
      then greatest(grown,gathered_at+hours*interval '1 hour') end as ready_at,
   case when fed_at>birthed_at or birthed_at is null and fed_at>=grown
      then coalesce(birthed_at,grown)+birth_days*interval '24 hours' end as birth_at
 from base b;

-- 계정 잠금 안에서만 호출한다. 빈자리가 나면 가장 오래 기다린 한 마리부터 낳는다.
create or replace function public.ranch_birth(who uuid) returns bigint language plpgsql set search_path='' as $$
declare mother record; baby_name text; child bigint;
begin
 if not exists(select from public.ranch_barns b where b.player=who and barn is not null
   and 4*level>(select count(*) from public.ranch_animals where player=who)) then return null; end if;
 select id,species into mother from public.ranch_life where player=who and birth_at<=now() order by birth_at,id limit 1;
 if not found then return null; end if;
 select n into baby_name from unnest(array['봄이','여름','가을','겨울','달이','별이','솔이','구름','노을','두리',
   '모래','바다','하늘','산이','나리','콩이','밤이','단이','초롱','버들']) n
   where not exists(select from public.ranch_animals where player=who and name=n) order by random() limit 1;
 update public.ranch_animals set birthed_at=now() where id=mother.id;
 insert into public.ranch_animals(player,species,color,name,fresh)
   values(who,mother.species,(array['a','b','c'])[1+floor(random()*3)::int],baby_name,true) returning id into child;
 return child;
end $$;

-- 꽉 찼을 때에만 새 주인에게 가장 오래 비운 한 구역을 빈자리로 보여 준다.
create or replace function public.ranch_vacancy() returns int language sql stable set search_path='' as $$
 select b.barn from public.ranch_barns b join public.profiles p on p.id=b.player
 where b.barn between 1 and public.ranch_setting('sectors')
   and (select count(*) from public.ranch_barns where barn between 1 and public.ranch_setting('sectors'))=public.ranch_setting('sectors')
   and coalesce(p.seen_at,p.created_at)<now()-interval '30 days'
 order by coalesce(p.seen_at,p.created_at),b.barn limit 1
$$;
create or replace function public.ranch_snapshot(who uuid) returns jsonb language sql stable set search_path='' as $$
 with mine as (select b.player is not null owned,coalesce(b.barn,0) sector,coalesce(b.level,1) lvl,coalesce(b.feed,0) feed,p.gold
   from public.profiles p left join public.ranch_barns b on b.player=p.id where p.id=who),
 animals as (
   select player,jsonb_agg(jsonb_build_object('id',id,'species',species,'color',color,'name',name,'mine',player=who,
     'young',grown>now(),'grownAt',grown,'bonus',bonus,'price',price,'feedAt',feed_at,'waterAt',water_at,
     'petAt',pet_at,'readyAt',ready_at,'fresh',player=who and fresh) order by id) items from public.ranch_life group by player
 )
 select jsonb_build_object('now',now(),'gold',m.gold::text,
  'me',jsonb_build_object('sector',sector,'owned',m.owned,'level',lvl,'feed',feed,'taught',exists(
    select from public.ranch_history h where h.player=who and (action='part' or
      (action='sell' and (result->>'item' is null or exists(select from public.content_goods where id=h.result->>'item' and kind='ranch')))))),
  'sectors',coalesce((select jsonb_agg(jsonb_build_object('no',b.barn,'mine',b.player=who,'name',p.nickname,
    'level',b.level,'animals',coalesce(a.items,'[]')) order by b.barn)
    from public.ranch_barns b join public.profiles p on p.id=b.player left join animals a on a.player=b.player
    where b.barn between 1 and public.ranch_setting('sectors')
      and (m.sector<>0 or b.barn is distinct from public.ranch_vacancy())),'[]'),
  'shop',jsonb_build_object('feed',public.ranch_setting('feed'),
    'upgrade',case when lvl<3 then public.ranch_setting('level'||(lvl+1)) end,
    'species',(select jsonb_agg(jsonb_build_object('id',s.id,'label',label,'price',price,'baby',baby,'adult',adult,
      'days',days,'good',good,'hours',hours,'amount',amount,'birthDays',birth_days,'ration',r.ration) order by sort)
      from public.ranch_species s join public.ranch_terms r using(id))),
  'stock',public.yard_stock()) from mine m
$$;

create or replace function public.ranch_hall() returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); answer jsonb; child bigint;
begin
 if me is null or not public.ranch_enabled() then return null; end if;
 perform 1 from public.profiles where id=me and map='ranch' for update;
 if found then
   child:=public.ranch_birth(me);
   answer:=public.ranch_snapshot(me);
   update public.ranch_animals set fresh=false where player=me and fresh;
   if child is not null then answer:=answer||jsonb_build_object('result',jsonb_build_object('born',child)); end if;
   return answer;
 end if;
 return public.ranch_snapshot(me);
end $$;

create or replace function public.ranch_do(request_id uuid,verb text,args jsonb default '{}') returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); here text; b public.ranch_barns; a public.ranch_life; s public.ranch_species;
 target bigint:=(args->>'animal')::bigint; title text:=btrim(args->>'name'); sector int:=(args->>'sector')::int;
 qty int:=(args->>'count')::int; cost bigint:=0; outcome jsonb; drops jsonb:='[]'; done int:=0;
 child bigint; cap int:=public.ranch_setting('limit'); step int:=public.ranch_setting('bonus');
 reclaimed int; seats int:=public.ranch_setting('sectors');
begin
 if me is null or not public.ranch_enabled() then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 if here is distinct from 'ranch' or request_id is null then raise exception 'moved'; end if;
 select result into outcome from public.ranch_history where player=me and request=request_id;
 if found then return public.ranch_snapshot(me)||jsonb_build_object('result',outcome); end if;
 outcome:='{}';
 if verb='choose' then perform pg_advisory_xact_lock(20270305,1); end if;
 select * into b from public.ranch_barns where player=me for update;
 if verb='choose' then
   if b.barn is not null or sector is null or sector not between 1 and seats then raise exception 'moved'; end if;
   if exists(select from public.ranch_barns where barn=sector) then
     reclaimed:=public.ranch_vacancy();
     if reclaimed is distinct from sector then raise exception 'taken'; end if;
     update public.ranch_barns set barn=null where barn=reclaimed;
   end if;
   if b.player is not null then
     update public.ranch_barns set barn=sector where player=me;
   else
     insert into public.ranch_barns(player,barn,feed) values(me,sector,20);
   end if;
 elsif b.barn is null and not (verb='pet' and target is not null) then raise exception 'first hen';
 end if;
 if verb in ('rename','adopt') or (verb='choose' and b.player is null) then
   if title is null or char_length(title) not between 1 and 8 or title ~ '[[:cntrl:]]' or title !~ '[^[:space:]]'
     then raise exception 'bad name'; end if;
   if exists(select from public.ranch_animals where player=me and name=title and (verb<>'rename' or id<>target))
     then raise exception 'duplicate'; end if;
 end if;
 case verb
 when 'choose','adopt' then
   if verb='adopt' then
     if (select count(*) from public.ranch_animals where player=me)>=4*b.level then raise exception 'full'; end if;
     select * into strict s from public.ranch_species where id=args->>'species';
     cost:=s.price;
     insert into public.ranch_animals(player,species,color,name) values(me,s.id,args->>'color',title) returning id into target;
   elsif b.player is null then
     insert into public.ranch_animals(player,species,color,name,adopted)
       select me,id,args->>'color',title,now()-days*interval '24 hours' from public.ranch_species where id='hen' returning id into target;
   end if;
   outcome:=jsonb_build_object('animal',target);
 when 'rename' then
   update public.ranch_animals set name=title where player=me and id=target;
   if not found then raise exception 'moved'; end if;
 when 'buy' then
   if qty is null or qty not between 1 and 1000 then raise exception 'not enough'; end if;
   cost:=public.ranch_setting('feed')*qty;
   update public.ranch_barns set feed=feed+qty where player=me;
   outcome:=jsonb_build_object('item','feed','count',qty);
 when 'expand' then
   if b.level>=3 then raise exception 'full'; end if;
   if b.level is distinct from (args->>'level')::int then raise exception 'moved'; end if;
   cost:=public.ranch_setting('level'||(b.level+1));
   update public.ranch_barns set level=level+1 where player=me;
 when 'feed','water','pet','gather' then
   -- 남의 동물을 쓰다듬을 때도 그 동물 줄에서 마지막 시각을 다시 검사한다.
   for a in select l.* from public.ranch_life l join public.ranch_animals x using(id)
     where (case when verb='pet' and target is not null then l.id=target
       else l.player=me and (verb<>'gather' or target is null or l.id=target) end)
     order by l.id for update of x loop
     if verb='feed' and a.feed_at<=now() and a.ration<=b.feed then
       b.feed:=b.feed-a.ration;
       update public.ranch_animals set fed_at=now(),bonus=least(cap,bonus+step) where id=a.id;
     elsif verb='water' and a.water_at<=now() then
       update public.ranch_animals set watered_at=now(),bonus=least(cap,bonus+step) where id=a.id;
     elsif verb='pet' then
       update public.ranch_animals set petted_at=now(),bonus=least(cap,bonus+step) where id=a.id
         and coalesce(petted_at+public.ranch_setting('care_hours')*interval '1 hour',adopted)<=now();
       if not found then continue; end if;
     elsif verb='gather' and a.ready_at<=now() then
       perform public.goods_add(me,a.good,'normal',a.amount);
       update public.player_goods set extra=extra+round(a.amount*public.goods_price(a.good,'normal')*a.bonus/100.0)
         where player=me and item=a.good and grade='normal';
       update public.ranch_animals set gathered_at=now() where id=a.id;
       drops:=drops||jsonb_build_object('animal',a.id,'item',a.good,'count',a.amount);
     else continue;
     end if;
     done:=done+1;
   end loop;
   if done=0 then
     if verb='feed' and exists(select from public.ranch_life where player=me and feed_at<=now()) then raise exception 'not enough'; end if;
     raise exception 'not ready';
   end if;
   if verb='feed' then update public.ranch_barns set feed=b.feed where player=me; end if;
   outcome:=jsonb_build_object('done',done);
   if verb='gather' then
     outcome:=outcome||jsonb_build_object('drops',drops);
     if done=1 then outcome:=outcome||(drops->0); end if;
   end if;
 when 'part' then
   perform 1 from public.ranch_animals where id=target and player=me for update;
   if not found then raise exception 'moved'; end if;
   select * into strict a from public.ranch_life where id=target;
   delete from public.ranch_animals where id=target;
   outcome:=jsonb_build_object('earned',a.price);
   update public.profiles set gold=gold+a.price where id=me;
 when 'sell' then outcome:=public.yard_sell(me,'ranch',args->>'item');
 else raise exception 'bad request';
 end case;
 if cost>0 then
   update public.profiles set gold=gold-cost where id=me and gold>=cost;
   if not found then raise exception 'not enough'; end if;
 end if;
 child:=public.ranch_birth(me);
 if child is not null then outcome:=outcome||jsonb_build_object('born',child); end if;
 outcome:=outcome||jsonb_build_object('cost',cost);
 insert into public.ranch_history(player,request,action,animal,result) values(me,request_id,verb,target,outcome);
 return public.ranch_snapshot(me)||jsonb_build_object('result',outcome);
end $$;

create or replace view public.orchard_life with (security_invoker=true) as
 with base as (
   select t.player,t.slot,k.id kind,t.planted,t.harvested,t.picked,t.bonus,k.amount,k.hours,
     case when t.gift and t.watered_at is not null and t.soiled_at is not null
       then greatest(t.watered_at,t.soiled_at) else t.planted+k.days*interval '24 hours' end grown,
     coalesce(t.watered_at+public.ranch_setting('care_hours')*interval '1 hour',t.planted) water_at,
     coalesce(t.soiled_at+public.ranch_setting('care_hours')*interval '1 hour',t.planted) soil_at
   from public.orchard_trees t join public.orchard_kinds k on k.id=coalesce(t.kind,t.fruit)
 )
 select b.*,greatest(grown,harvested+hours*interval '1 hour') ripe from base b;

create or replace function public.orchard_next(who uuid) returns int language sql stable set search_path='' as $$
 select min(n) from generate_series(1,5) n where not exists(select from public.orchard_lots where owner=who and nth=n)
$$;

create or replace function public.orchard_grove() returns jsonb language sql stable security definer set search_path='' as $$
 with mine as (
   select p.id,p.gold,coalesce(o.started,false) started,public.orchard_next(p.id) as next
   from public.profiles p left join public.orchards o on o.player=p.id where p.id=auth.uid() and public.orchard_enabled()
 ), trees as (
   select player,slot/8+1 nth,jsonb_agg(jsonb_build_object('slot',slot,'kind',kind,'planted',planted,'grown',grown,
     'ripe',ripe,'picked',picked,'bonus',bonus,'waterAt',water_at,'soilAt',soil_at,'harvested',harvested) order by slot) items
   from public.orchard_life group by player,slot/8
 )
 select jsonb_build_object('now',now(),'gold',m.gold::text,
   'me',jsonb_build_object('lots',coalesce((select jsonb_agg(lot order by nth) from public.orchard_lots where owner=m.id),'[]'),
     'nextPrice',public.orchard_setting('lot'||m.next),'started',m.started,
     'soil',coalesce((select count from public.orchard_saplings where player=m.id and kind='soil'),0),
     'taught',exists(select from public.orchard_history where player=m.id and action='sell')
       or exists(select from public.ranch_history h join public.content_goods c on c.id=h.result->>'item'
         where h.player=m.id and h.action='sell' and c.kind='orchard')),
   'lots',coalesce((select jsonb_agg(jsonb_build_object('no',l.lot,'mine',l.owner=m.id,'name',p.nickname,
      'nth',l.nth,'trees',coalesce(t.items,'[]'),'refund',l.paid/2) order by l.lot)
      from public.orchard_lots l join public.profiles p on p.id=l.owner
      left join trees t on t.player=l.owner and t.nth=l.nth),'[]'),
   'bag',coalesce((select jsonb_object_agg(kind,count) from public.orchard_saplings where player=m.id and kind<>'soil' and count>0),'{}'),
   'shop',jsonb_build_object('kinds',(select jsonb_agg(jsonb_build_object('id',id,'label',label,'price',price,
      'days',days,'hours',hours,'amount',amount,'worth',worth,'special',id<>base) order by sort)
      from public.orchard_kinds join public.content_goods using(id)),
      'soil',public.orchard_setting('soil'),'honey',public.orchard_setting('honey')),
   'stock',public.yard_stock()) from mine m
$$;

create or replace function public.orchard_do(request_id uuid,verb text,args jsonb default '{}') returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); here text; place int:=(args->>'lot')::int; pos int:=(args->>'slot')::int;
 what text:=args->>'item'; qty int:=(args->>'count')::int; cost bigint:=0; outcome jsonb;
 ord int; owner_id uuid:=me; k public.orchard_kinds; t public.orchard_life;
 done int:=0; drops jsonb:='[]'; withered jsonb:='[]'; slots jsonb; first_tree boolean; step int:=public.orchard_setting('bonus');
begin
 if me is null or not public.orchard_enabled() then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 if here is distinct from 'orchard' or request_id is null then raise exception 'moved'; end if;
 select result into outcome from public.orchard_history where player=me and request=request_id;
 if found then return public.orchard_grove()||jsonb_build_object('result',outcome); end if;
 outcome:='{}';
 insert into public.orchards(player) values(me) on conflict do nothing;
 case verb
 when 'start' then
   update public.orchards set started=true,gift=true where player=me and not started and exists
     (select from public.player_moments where player=me and moment='first_orchard' and done_at is not null);
   if not found then raise exception 'story'; end if;
   insert into public.orchard_saplings as s values(me,'apple',1),(me,'soil',5)
     on conflict(player,kind) do update set count=s.count+excluded.count;
 when 'buy' then
   if place is null or place not between 1 and public.orchard_setting('lots') then raise exception 'moved'; end if;
   ord:=public.orchard_next(me);
   if ord is null then raise exception 'full'; end if;
   cost:=public.orchard_setting('lot'||ord);
   -- 화면이 보여 준 값과 다르면(다른 창에서 먼저 샀다) 사지 않는다.
   if (args->>'price')::bigint<>cost then raise exception 'moved'; end if;
   insert into public.orchard_lots(lot,owner,nth,paid) values(place,me,ord,cost) on conflict do nothing;
   if not found then raise exception 'taken'; end if;
 when 'resell' then
   select nth,paid/2 into ord,cost from public.orchard_lots where owner=me and lot=place for update;
   if not found then raise exception 'moved'; end if;
   if exists(select from public.orchard_trees where player=me and slot/8+1=ord) then raise exception 'occupied'; end if;
   delete from public.orchard_lots where lot=place;
   update public.profiles set gold=gold+cost where id=me;
   outcome:=jsonb_build_object('earned',cost);
   cost:=0;
 when 'shop' then
   if qty is null or qty not between 1 and 1000 then raise exception 'not enough'; end if;
   if what in ('soil','honey') then cost:=public.orchard_setting(what);
   else select price into strict cost from public.orchard_kinds where id=what;
   end if;
   cost:=cost*qty;
   if what='honey' then perform public.goods_add(me,what,'normal',qty);
   else
     insert into public.orchard_saplings as s values(me,what,qty)
       on conflict(player,kind) do update set count=s.count+excluded.count;
   end if;
   outcome:=jsonb_build_object('item',what,'count',qty);
 when 'plant' then
   -- 자리를 주면 그 자리에만, 땅을 주면 그 땅의 빈자리마다 묘목이 있는 만큼 심는다.
   select nth into ord from public.orchard_lots where owner=me and case when place is null then nth=pos/8+1 else lot=place end;
   if not found then raise exception 'moved'; end if;
   select * into strict k from public.orchard_kinds where id=args->>'kind';
   select count into qty from public.orchard_saplings where player=me and kind=k.id and count>0 for update;
   if not found then raise exception 'not enough'; end if;
   update public.orchards set gift=false where player=me and gift and k.id='apple';
   first_tree:=found;
   with planted as (
     insert into public.orchard_trees(player,slot,fruit,kind,gift)
     select me,n,k.base,k.id,first_tree and row_number() over(order by n)=1 from generate_series((ord-1)*8,ord*8-1) n
     where (place is not null or n=pos) and not exists(select from public.orchard_trees x where x.player=me and x.slot=n)
     order by n limit qty returning slot)
   select count(*),jsonb_agg(slot order by slot) into done,slots from planted;
   if done=0 then raise exception 'moved'; end if;
   update public.orchard_saplings set count=count-done where player=me and kind=k.id;
   outcome:=jsonb_build_object('done',done,'slots',slots);
 when 'cut' then
   -- 나무 하나를 베거나, 땅을 주면 그 땅의 시든 나무를 모두 벤다.
   with gone as (
     delete from public.orchard_trees x where x.player=me and case when place is null
       then x.slot=pos and x.planted=(args->>'planted')::timestamptz
       else x.picked=5 and x.slot/8+1=(select nth from public.orchard_lots where owner=me and lot=place) end
     returning x.slot)
   select count(*),jsonb_agg(slot order by slot) into done,slots from gone;
   if done=0 then raise exception 'moved'; end if;
   outcome:=jsonb_build_object('done',done,'slots',slots);
 when 'water','soil','pick' then
   if verb='water' and place is not null then
     select owner,nth into owner_id,ord from public.orchard_lots where lot=place for share;
     if not found then raise exception 'moved'; end if;
   end if;
   -- 다른 사람이 동시에 물을 주어도 잠금을 얻은 뒤의 시각으로 검사한다.
   perform 1 from public.orchard_trees where player=owner_id and (ord is null or slot/8+1=ord) order by slot for update;
   for t in select x.* from public.orchard_life x join public.orchard_lots l on l.owner=x.player and l.nth=x.slot/8+1
     where x.player=owner_id and (ord is null or l.nth=ord) order by x.slot loop
     if verb='water' and t.grown>now() and t.water_at<=now() then
       update public.orchard_trees set watered_at=now(),bonus=bonus+step where player=owner_id and slot=t.slot;
     elsif verb='soil' and t.grown>now() and t.soil_at<=now() then
       update public.orchard_saplings set count=count-1 where player=me and kind='soil' and count>0;
       if not found then
         if done=0 then raise exception 'not enough'; end if;
         exit;
       end if;
       update public.orchard_trees set soiled_at=now(),bonus=bonus+step where player=me and slot=t.slot;
     elsif verb='pick' and (pos is null or pos=t.slot) and t.ripe<=now() and t.picked<5 then
       perform public.goods_add(me,t.kind,'normal',t.amount);
       update public.player_goods set extra=extra+round(t.amount*public.goods_price(t.kind,'normal')*t.bonus/100.0)
         where player=me and item=t.kind and grade='normal';
       update public.orchard_trees set harvested=now(),picked=picked+1 where player=me and slot=t.slot;
       drops:=drops||jsonb_build_object('slot',t.slot,'item',t.kind,'count',t.amount);
       if t.picked=4 then withered:=withered||to_jsonb(t.slot); end if;
     else continue;
     end if;
     done:=done+1;
   end loop;
   if done=0 then raise exception 'not ready'; end if;
   outcome:=jsonb_build_object('done',done);
   if verb='pick' then outcome:=outcome||jsonb_build_object('drops',drops,'withered',withered); end if;
 when 'sell' then outcome:=public.yard_sell(me,'orchard',what);
 else raise exception 'bad request';
 end case;
 if cost is null then raise exception 'off'; end if;
 if cost>0 then
   update public.profiles set gold=gold-cost where id=me and gold>=cost;
   if not found then raise exception 'not enough'; end if;
 end if;
 outcome:=outcome||jsonb_build_object('cost',cost,'slot',pos,'lot',place);
 insert into public.orchard_history(player,request,action,result) values(me,request_id,verb,outcome);
 return public.orchard_grove()||jsonb_build_object('result',outcome);
end $$;

revoke all on public.yard_goods,public.ranch_life,public.orchard_life from public,anon,authenticated;
revoke execute on function public.yard_reduce_extra(), public.yard_sell(uuid,text,text), public.yard_stock(),
 public.ranch_birth(uuid), public.ranch_vacancy(), public.ranch_snapshot(uuid), public.ranch_hall(), public.ranch_do(uuid,text,jsonb),
 public.orchard_next(uuid), public.orchard_grove(), public.orchard_do(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.yard_stock(), public.ranch_hall(), public.ranch_do(uuid,text,jsonb),
 public.orchard_grove(), public.orchard_do(uuid,text,jsonb) to authenticated;
-- 축사 바닥은 (15,15)에서 (58,47)까지다. 줄이 없는 칸도 닫힌다.
insert into public.map_closed_rows(map,y,cells)
 select 'ranch',y,repeat('1',59) from generate_series(0,47) y
 union all select 'orchard',y,repeat('1',52) from generate_series(0,49) y
on conflict(map,y) do update set cells=excluded.cells where map_closed_rows.cells<>excluded.cells;
commit;
