-- 목장. 동물과 가방은 주인 계정 줄을 잠근 뒤에만 바꾼다.
begin;
insert into public.content_settings(key,value,min_value,max_value,enabled,note) values
 ('ranch.on',0,0,1,true,'목장'), ('ranch.snow',0,0,1,true,'폭설'),
 ('ranch.feed',100,1,1000,true,'사료 한 몫 값'),
 ('ranch.level2',150000,0,1000000,true,'축사 두 번째 칸'),
 ('ranch.level3',450000,0,1000000,true,'축사 세 번째 칸')
on conflict(key) do nothing;

create table if not exists public.content_goods(
 id text primary key, kind text not null check(kind in ('ranch','orchard')), label text not null,
 worth int not null check(worth between 1 and 10000000), sort int not null
);
insert into public.content_goods values
 ('egg','ranch','달걀',1200,1), ('duck_egg','ranch','오리알',2900,2), ('truffle','ranch','송로버섯',6800,3),
 ('wool','ranch','양털',8000,4), ('goat_milk','ranch','염소젖',2700,5), ('milk','ranch','우유',3400,6)
on conflict(id) do nothing;
create table if not exists public.player_goods(
 player uuid references public.profiles(id) on delete cascade,
 item text references public.content_goods(id), grade text check(grade in ('normal','good','best')),
 count integer not null check(count>=0), primary key(player,item,grade)
);
alter table public.content_goods enable row level security;
alter table public.player_goods enable row level security;
revoke all on public.content_goods,public.player_goods from public,anon,authenticated;

create or replace function public.goods_on(kind text) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.content_settings where key=kind||'.on' and enabled and value=1)
$$;
create or replace function public.goods_available(item text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.content_goods g where g.id=item and public.goods_on(g.kind))
$$;
create or replace function public.goods_price(item text,grade text) returns int language sql stable set search_path='' as $$
 select worth*(case grade when 'best' then 15 when 'good' then 12 when 'normal' then 10 end)/10
 from public.content_goods where id=item
$$;
create or replace function public.goods_add(who uuid,item text,grade text,n int) returns void language plpgsql set search_path='' as $$
begin
 if n is null or n<1 or not public.goods_available(item) then raise exception 'bad goods'; end if;
 insert into public.player_goods as t(player,item,grade,count) values(who,item,grade,n)
 on conflict on constraint player_goods_pkey do update set count=t.count+excluded.count;
end;
$$;
create or replace function public.goods_count(who uuid,item text) returns int language sql stable set search_path='' as $$
 select coalesce(sum(g.count),0)::int from public.player_goods g where g.player=who and g.item=$2
$$;
create or replace function public.goods_take(who uuid,item text,amount int) returns jsonb language plpgsql set search_path='' as $$
declare g record; n int;
begin
 if amount is null or amount<1 or not public.goods_available(item) then raise exception 'not enough'; end if;
 for g in select t.grade,t.count from public.player_goods t where t.player=who and t.item=$2 and t.count>0
    order by case t.grade when 'normal' then 1 when 'good' then 2 else 3 end for update loop
   n:=least(amount,g.count);
   update public.player_goods t set count=t.count-n where t.player=who and t.item=$2 and t.grade=g.grade;
   amount:=amount-n;
   exit when amount=0;
 end loop;
 if amount<>0 then raise exception 'not enough'; end if;
 return jsonb_build_object('kind','goods','item',item,'left',public.goods_count(who,item));
end;
$$;
create or replace function public.goods_state() returns jsonb language sql stable security definer set search_path='' as $$
 with active as (select * from public.content_goods where public.goods_on(kind))
 select jsonb_build_object(
  'catalog',coalesce((select jsonb_agg(a order by kind,sort) from active a),'[]'),
  'goods',coalesce((select jsonb_agg(jsonb_build_object('item',g.item,'grade',g.grade,'count',g.count,
   'price',public.goods_price(g.item,g.grade)) order by a.kind,a.sort,g.grade)
   from public.player_goods g join active a on a.id=g.item where g.player=auth.uid() and g.count>0),'[]'))
$$;
create table if not exists public.ranch_history(
 player uuid references public.profiles(id) on delete cascade,
 request uuid, action text not null, animal bigint, result jsonb, at timestamptz default now(),
 primary key(player,request)
);
create index if not exists ranch_history_day on public.ranch_history(player,at) where action='gather';
create or replace function public.sell_goods(item text,grade text) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); earned bigint; wallet numeric; place text; sold int;
begin
 select map into strict place from public.profiles where id=me for update;
 if place not in ('farmcoop','farm') or not public.goods_available(item) then raise exception 'not here'; end if;
 select g.count,g.count::bigint*public.goods_price(g.item,g.grade) into sold,earned from public.player_goods g
  where g.player=me and g.item=$1 and g.grade=$2 for update;
 if coalesce(earned,0)<=0 then raise exception 'not enough'; end if;
 update public.player_goods g set count=0 where g.player=me and g.item=$1 and g.grade=$2;
 update public.profiles set gold=gold+earned where id=me returning gold into wallet;
 insert into public.ranch_history(player,request,action,result) values
   (me,gen_random_uuid(),'sell',jsonb_build_object('item',item,'grade',grade,'count',sold,'earned',earned));
 return public.goods_state()||jsonb_build_object('earned',earned,'sold',sold,'gold',wallet::text);
end;
$$;
revoke execute on function public.goods_on(text), public.goods_available(text),public.goods_price(text,text),
 public.goods_add(uuid,text,text,int),public.goods_count(uuid,text),public.goods_take(uuid,text,int),
 public.goods_state(),public.sell_goods(text,text) from public,anon,authenticated;
grant execute on function public.goods_available(text),public.goods_state(),public.sell_goods(text,text) to authenticated;


create table if not exists public.ranch_species(
 id text primary key, label text not null, price int not null check(price>0),
 days int not null check(days>0), good text not null unique references public.content_goods(id),
 period int not null check(period>0), ration int not null check(ration between 2 and 10),
 amount int not null check(amount between 1 and 10), sort int not null
);
insert into public.ranch_species values
 ('hen','닭',25000,1,'egg',1,4,4,1),
 ('duck','오리',32000,2,'duck_egg',2,5,4,2),
 ('pig','돼지',60000,3,'truffle',2,7,3,3),
 ('sheep','양',62000,3,'wool',3,8,4,4),
 ('goat','염소',65000,3,'goat_milk',1,8,4,5),
 ('cow','소',85000,4,'milk',1,10,4,6)
on conflict(id) do nothing;

create table if not exists public.ranch_barns(
 player uuid primary key references public.profiles(id) on delete cascade,
 barn int unique not null check(barn between 1 and 60),
 level int not null default 1 check(level between 1 and 3),
 fodder int not null default 0 check(fodder between 0 and 120),
 feed int not null default 0 check(feed>=0)
);
create table if not exists public.ranch_animals(
 id bigint generated always as identity primary key,
 player uuid not null references public.ranch_barns(player) on delete cascade,
 species text not null references public.ranch_species(id),
 color text not null check(color in ('a','b','c')),
 name text not null check(char_length(name) between 1 and 8 and name=btrim(name) and name !~ '[[:cntrl:]]'),
 adopted timestamptz not null default now(),
 hearts integer not null default 0 check(hearts between 0 and 100),
 fed date, petted date, collected date, checked date not null,
 unique(player,name)
);
alter table public.ranch_species enable row level security;
alter table public.ranch_barns enable row level security;
alter table public.ranch_animals enable row level security;
alter table public.ranch_history enable row level security;
revoke all on public.ranch_species, public.ranch_barns, public.ranch_animals, public.ranch_history from public,anon,authenticated;

create or replace function public.ranch_setting(k text) returns int language sql stable security definer set search_path='' as $$
 select coalesce((select value::int from public.content_settings where key='ranch.'||k and enabled),0)
$$;
create or replace function public.ranch_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select public.ranch_setting('on')=1
$$;
create or replace function public.ranch_day() returns date language sql stable set search_path='' as $$
 select (now() at time zone 'Asia/Seoul')::date
$$;

-- 닫힌 날까지만 굶은 날을 센다. 남긴 여물이 떨어지면 남은 날은 한 번에 계산한다.
create or replace function public.ranch_settle(me uuid) returns void language plpgsql set search_path='' as $$
declare
 today date:=public.ranch_day(); d date; left_over int; a record; used int;
 pasture int:=1-public.ranch_setting('snow');
begin
 select fodder into left_over from public.ranch_barns where player=me;
 if not found then return; end if;
 select min(checked)+1 into d from public.ranch_animals where player=me;
 while d<=today and left_over>0 loop
   used:=0;
   for a in select t.id,s.ration-pasture as cost from public.ranch_animals t
    join public.ranch_species s on s.id=t.species
    where t.player=me and t.checked<d and (t.fed is null or t.fed<d) order by t.id loop
     if a.cost<=left_over then
       update public.ranch_animals set fed=d,hearts=greatest(0,hearts-(d-checked-1)),checked=d where id=a.id;
       left_over:=left_over-a.cost; used:=used+a.cost;
     end if;
   end loop;
   if used=0 and d<today then d:=today; else d:=d+1; end if;
 end loop;
 update public.ranch_animals set hearts=greatest(0,hearts-(today-checked-1)),checked=today-1
   where player=me and checked<today-1;
 update public.ranch_barns set fodder=left_over where player=me and fodder<>left_over;
end;
$$;

create or replace function public.ranch_ready(a public.ranch_animals,s public.ranch_species) returns boolean language sql stable set search_path='' as $$
 select coalesce(a.fed>=(a.adopted at time zone 'Asia/Seoul')::date+s.days
   and (a.collected is null or a.fed>=a.collected+s.period),false)
$$;
create or replace function public.ranch_list(owner_id uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(x.data order by x.id),'[]'::jsonb) from (
  select a.id,jsonb_build_object('id',a.id,'name',a.name,'species',a.species,'color',a.color,
    'barn',b.barn,'mine',a.player=auth.uid(),'young',public.ranch_day()<(a.adopted at time zone 'Asia/Seoul')::date+s.days)
    || case when a.player=auth.uid() then jsonb_build_object('hearts',a.hearts,'fed',coalesce(a.fed=public.ranch_day(),false),
       'petted',coalesce(a.petted=public.ranch_day(),false),'collected',coalesce(a.collected=public.ranch_day(),false),
       'ready',public.ranch_ready(a,s)) else '{}' end as data
  from public.ranch_animals a join public.ranch_species s on s.id=a.species join public.ranch_barns b on b.player=a.player
  where owner_id is null or a.player=owner_id
  order by a.id
 ) x
$$;

create or replace function public.ranch_pasture() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.ranch_enabled() or public.ranch_setting('snow')=1 then return '[]'; end if;
 perform 1 from public.profiles where id=auth.uid() for update;
 perform public.ranch_settle(auth.uid());
 return public.ranch_list(null);
end;
$$;

create or replace function public.ranch_state(barn_no int default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); b public.ranch_barns; wallet numeric; info jsonb;
begin
 if me is null or not public.ranch_enabled() then return '{"on":false}'; end if;
 select gold into strict wallet from public.profiles where id=me for update;
 if barn_no is null then perform public.ranch_settle(me); end if;
 select * into b from public.ranch_barns where case when barn_no is null then player=me else barn=barn_no end;
 info:=jsonb_build_object('on',true,'day',public.ranch_day(),'snow',public.ranch_setting('snow')=1,
   'barn',coalesce(b.barn,0),'level',coalesce(b.level,1));
 if barn_no is not null and b.player is distinct from me then
   return info||jsonb_build_object('animals',case when b.player is null then '[]'::jsonb else public.ranch_list(b.player) end);
 end if;
 if barn_no is not null then perform public.ranch_settle(me); select * into b from public.ranch_barns where player=me; end if;
 return info||jsonb_build_object('gold',wallet::text,'fodder',coalesce(b.fodder,0),'feed',coalesce(b.feed,0),
   'feedPrice',public.ranch_setting('feed'),'upgrade',public.ranch_setting('level'||(b.level+1)),
   'animals',public.ranch_list(me),
   'species',(select jsonb_agg(to_jsonb(s) order by sort) from public.ranch_species s),
   'stock',public.goods_state(),
   'stash',(select coalesce(jsonb_object_agg(item,count),'{}') from public.stash
      where player=me and item in ('plain_rock','wet_firewood','roadside_grass')),
   'crops',coalesce((select jsonb_agg(jsonb_build_object('id',s.crop,'name',c.name,'count',s.count,'stack',s.stack,'units',greatest(1,round(c.sell_price/100.0)::int)) order by c.sort)
      from public.farm_stock s join public.crops c on c.id=s.crop where s.player=me and s.kind='normal' and c.sell_price>0),'[]'));
end;
$$;

create or replace function public.ranch_action(request_id uuid, verb text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); today date:=public.ranch_day(); b public.ranch_barns; a public.ranch_animals; s public.ranch_species;
 target bigint:=(args->>'animal')::bigint; title text:=btrim(args->>'name'); source_id text:=args->>'item';
 qty int:=coalesce((args->>'count')::int,1); cost int:=0; units int; grade_id text; here text;
 outcome jsonb:='{}'; slot int;
begin
 if me is null or not public.ranch_enabled() then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 select result into outcome from public.ranch_history where player=me and request=request_id;
 if found then return public.ranch_state()||jsonb_build_object('result',outcome); end if;
 outcome:='{}';
 if request_id is null or qty not between 1 and 120 then raise exception 'bad request'; end if;
 if verb in ('adopt','rename') and (title is null or char_length(title) not between 1 and 8
    or title ~ '[[:cntrl:]]' or title !~ '[^[:space:]]') then raise exception 'bad name'; end if;
 perform public.ranch_settle(me);
 select * into b from public.ranch_barns where player=me;
 if b.player is null then
   if verb is distinct from 'adopt' or args->>'species' is distinct from 'hen' then raise exception 'first hen'; end if;
   perform pg_advisory_xact_lock(20270305,1);
   select n into slot from generate_series(1,60) n where not exists(select from public.ranch_barns where barn=n) order by n limit 1;
   if slot is null then raise exception 'full'; end if;
   insert into public.ranch_barns(player,barn) values(me,slot) returning * into b;
 end if;
 if verb='buy' then
   if here not in ('farmcoop','farm') then raise exception 'not here'; end if;
 elsif here not in ('ranch','barn'||b.barn) then raise exception 'not here'; end if;
 if verb in ('pet','rename','gather') then
   select * into a from public.ranch_animals where player=me and id=target;
   if not found then raise exception 'unknown animal'; end if;
   select * into strict s from public.ranch_species where id=a.species;
 end if;
 case verb
 when 'adopt' then
   if here<>'ranch' then raise exception 'not here'; end if;
   if (select count(*) from public.ranch_animals where player=me)>=4*b.level then raise exception 'full'; end if;
   select * into strict s from public.ranch_species where id=args->>'species';
   cost:=case when slot is null then s.price else 0 end;
   insert into public.ranch_animals(player,species,color,name,checked)
    values(me,s.id,args->>'color',title,today-1) returning id into target;
   outcome:=jsonb_build_object('animal',target);
   perform public.ranch_settle(me);
 when 'rename' then
   update public.ranch_animals set name=title where id=a.id;
 when 'pet' then
   if a.petted=today then raise exception 'done'; end if;
   update public.ranch_animals set hearts=least(100,hearts+5),petted=today where id=a.id;
 when 'buy' then
   cost:=qty*public.ranch_setting('feed');
   if cost<=0 then raise exception 'off'; end if;
   update public.ranch_barns set feed=feed+qty where player=me;
 when 'fill' then
   if here<>'barn'||b.barn then raise exception 'not here'; end if;
   if source_id='feed' then
     if b.feed<qty then raise exception 'not enough'; end if;
     update public.ranch_barns set feed=feed-qty where player=me;
     units:=qty;
   elsif source_id='roadside_grass' then
     perform public.cook_spend(me,jsonb_build_object('k','stash','id',source_id),qty);
     units:=qty;
   else
     select greatest(1,round(sell_price/100.0)::int) into strict units from public.crops where id=source_id and sell_price>0;
     update public.farm_stock set count=count-qty where player=me and kind='normal' and crop=source_id and count>=qty;
     if not found then raise exception 'not enough'; end if;
     units:=units*qty;
   end if;
   if b.fodder+units>120 then raise exception 'full'; end if;
   update public.ranch_barns set fodder=fodder+units where player=me;
   perform public.ranch_settle(me);
 when 'gather' then
   if not public.ranch_ready(a,s) then raise exception 'not ready'; end if;
   grade_id:=case when a.hearts>=80 then 'best' when a.hearts>=40 then 'good' else 'normal' end;
   qty:=s.amount;
   -- 소 열두 마리의 우유는 좋은 날에도 50병까지다. 주인 줄을 잠근 뒤 같은 한국 날짜의 기록을 센다.
   if random()<a.hearts/1000.0 and (a.species<>'cow' or (
     select count(*) from public.ranch_history h where h.player=me and h.action='gather'
       and h.at>=today::timestamp at time zone 'Asia/Seoul' and h.result->>'item'=s.good
       and (h.result->>'count')::int>s.amount
   )<2) then qty:=qty+1; end if;
   update public.ranch_animals set collected=today where id=a.id;
   perform public.goods_add(me,s.good,grade_id,qty);
   outcome:=jsonb_build_object('item',s.good,'grade',grade_id,'count',qty);
 when 'expand' then
   if here<>'ranch' then raise exception 'not here'; end if;
   if b.level>=3 or (args->>'level')::int is distinct from b.level then raise exception 'full'; end if;
   cost:=public.ranch_setting('level'||(b.level+1));
   if cost<=0 then raise exception 'off'; end if;
   perform public.cook_spend(me,'{"k":"stash","id":"wet_firewood"}',b.level*20);
   perform public.cook_spend(me,'{"k":"stash","id":"plain_rock"}',b.level*15);
   update public.ranch_barns set level=level+1 where player=me;
 else raise exception 'bad action';
 end case;
 if cost>0 then
   update public.profiles set gold=gold-cost where id=me and gold>=cost;
   if not found then raise exception 'not enough'; end if;
 end if;
 insert into public.ranch_history(player,request,action,animal,result)
   values(me,request_id,verb,target,outcome||jsonb_build_object('cost',cost));
 return public.ranch_state()||jsonb_build_object('result',outcome||jsonb_build_object('cost',cost));
end;
$$;


insert into public.foods(id,name,station,sort,enabled,seconds,stat,pct,needs) values
 ('omelet','오믈렛','stove',41,true,90,'hp',6,'[{"k":"goods","id":"egg","n":1},{"k":"crop","id":"onion","n":1}]'),
 ('milk_soup','우유 수프','stove',42,true,120,'def',7,'[{"k":"goods","id":"milk","n":1},{"k":"crop","id":"potato","n":1}]'),
 ('cream_stew','크림 스튜','stove',43,true,180,'atk',8,'[{"k":"goods","id":"goat_milk","n":1},{"k":"crop","id":"carrot","n":2}]'),
 ('truffle_omelet','버섯 오믈렛','stove',44,true,180,'luc',8,'[{"k":"goods","id":"truffle","n":1},{"k":"goods","id":"egg","n":1}]'),
 ('pudding','푸딩','oven',45,true,180,'agi',8,'[{"k":"goods","id":"duck_egg","n":1},{"k":"goods","id":"milk","n":1}]'),
 ('ranch_meal','목장 정식','counter',46,true,240,'all',5,'[{"k":"goods","id":"milk","n":1},{"k":"goods","id":"egg","n":2},{"k":"crop","id":"corn","n":1}]')
on conflict(id) do nothing;

alter table public.content_gift_bundles drop constraint if exists content_gift_bundles_item_kind_check;
alter table public.content_gift_bundles add constraint content_gift_bundles_item_kind_check
 check(item_kind in ('stash','crop','potion','treat','souvenir','food','goods'));
alter table public.content_favor_items drop constraint if exists content_favor_items_item_kind_check;
alter table public.content_favor_items add constraint content_favor_items_item_kind_check
 check(item_kind in ('crop','stash','fish','food','goods'));
insert into public.content_gift_bundles(id,item_kind,item,count,sort,enabled,note)
 select 'ranch_'||id,'goods',id,1,500+sort,true,label from public.content_goods where kind='ranch'
 on conflict(id) do nothing;

-- 설치하는 시점의 정의에 필요한 분기만 붙인다. 이미 붙었으면 그대로 두고, 기준 줄이 다르면 중단한다.
do $patch$
declare z record; body text;
begin
 for z in select * from (values
 ('cook_need_name(jsonb)', $a$when 'crop' then$a$, $a$when 'goods' then (select label from public.content_goods where id=need->>'id')
    when 'crop' then$a$),
 ('cook_have(uuid,jsonb)', $a$when 'crop' then$a$, $a$when 'goods' then public.goods_count(who,need->>'id')
    when 'crop' then$a$),
 ('cook_spend(uuid,jsonb,integer)', $a$if need_k = 'crop' then$a$, $a$if need_k = 'goods' then
    perform public.goods_take(who,need_id,amount);
    return;
  elsif need_k = 'crop' then$a$),
 ('cook_state()', $a$from public.foods as f where f.enabled$a$, $a$from public.foods as f where f.enabled and not exists (
   select from jsonb_array_elements(f.needs) n where n->>'k'='goods' and not public.goods_available(n->>'id'))$a$),
 ('npc_gift_menu()', $a$where g.enabled$a$, $a$where g.enabled and (g.item_kind<>'goods' or public.goods_available(g.item))$a$),
 ('npc_gift(text,text)', $a$if b.item_kind = 'souvenir' then$a$, $a$if b.item_kind = 'goods' then
    taken:=public.goods_take(me,b.item,b.count);
  elsif b.item_kind = 'souvenir' then$a$),
 ('favor_what(text,text,integer)', $a$case item_kind when 'crop'$a$, $a$case item_kind when 'goods' then (select label from public.content_goods where id=favor_what.item)
      when 'crop'$a$),
 ('favor_today()', $a$w.enabled and i.enabled$a$, $a$w.enabled and i.enabled and (i.item_kind<>'goods' or public.goods_available(i.item))$a$),
 ('favor_today()', $a$what := public.favor_what(r.item_kind$a$, $a$if r.item_kind='goods' and not public.goods_available(r.item) then return null; end if;
  what := public.favor_what(r.item_kind$a$),
 ('favor_today()', $a$case r.item_kind$a$, $a$case r.item_kind
    when 'goods' then public.goods_count(me,r.item)$a$),
 ('favor_give()', $a$if r.item_kind = 'fish' then$a$, $a$if r.item_kind = 'goods' then
    taken:=public.goods_take(me,r.item,r.count);
  elsif r.item_kind = 'fish' then$a$),
 ('quest_goals(public.player_quests)', $a$have:=case g->>'what'$a$, $a$have:=case g->>'what'
          when 'goods' then public.goods_count(p.player,item_id)$a$),
 ('quest_next(text,jsonb)', $a$when 'food' then change:=public.food_take(me,item_id,amount);$a$, $a$when 'goods' then change:=public.goods_take(me,item_id,amount);
        when 'food' then change:=public.food_take(me,item_id,amount);$a$)
 ) as parts(fn,before_text,after_text) loop
  body:=pg_get_functiondef(('public.'||z.fn)::regprocedure);
  if strpos(body,z.after_text)>0 then continue; end if;
  if strpos(body,z.before_text)=0 then raise exception 'ranch: check %',z.fn; end if;
  execute replace(body,z.before_text,z.after_text);
 end loop;
end
$patch$;

revoke execute on function public.ranch_setting(text),public.ranch_day(),public.ranch_ready(public.ranch_animals,public.ranch_species),
 public.ranch_list(uuid),public.ranch_settle(uuid),public.goods_count(uuid,text),
 public.goods_take(uuid,text,integer),public.ranch_enabled(),public.ranch_state(integer),public.ranch_pasture(),
 public.ranch_action(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ranch_enabled(),public.ranch_state(integer),public.ranch_pasture(),
 public.ranch_action(uuid,text,jsonb) to authenticated;
commit;
