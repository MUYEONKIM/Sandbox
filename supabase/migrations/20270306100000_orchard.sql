-- 과수원. 자리는 임시이고 나무와 수확 기록은 주인에게 남는다.
begin;
set local lock_timeout='3s';
insert into public.map_closed_rows(map,y,cells)
 select 'orchard',y,repeat('1',52) from generate_series(0,43) as y
on conflict(map,y) do update set cells=excluded.cells where map_closed_rows.cells<>excluded.cells;
insert into public.content_settings(key,value,min_value,max_value,enabled,note) values
 ('orchard.on',0,0,1,true,'과수원'),
 ('orchard.level2',150000,0,1000000,true,'과수원 여덟 자리'),
 ('orchard.level3',450000,0,1000000,true,'과수원 열두 자리'),
 ('orchard.honey_hours',48,1,720,true,'꿀이 차는 시간'),
 ('orchard.honey_count',3,1,30,true,'한 통의 꿀'),
 ('orchard.graft_hours',48,1,720,true,'접이 붙는 시간'),
 ('orchard.graft_count',5,1,100,true,'접붙이는 재료 수')
on conflict(key) do nothing;

insert into public.content_goods(id,kind,label,worth,sort) values
 ('apple','orchard','사과',1250,21),('tangerine','orchard','귤',1000,22),
 ('cherry','orchard','체리',750,23),('pear','orchard','배',3300,24),
 ('peach','orchard','복숭아',3550,25),('persimmon','orchard','감',4000,26),
 ('star_apple','orchard','별사과',1560,27),('honey_tangerine','orchard','꿀귤',1250,28),
 ('dew_cherry','orchard','이슬체리',940,29),('moon_pear','orchard','달배',4125,30),
 ('rose_peach','orchard','장미복숭아',4435,31),('dusk_persimmon','orchard','노을감',5000,32),
 ('honey','orchard','꿀',4000,33)
on conflict(id) do nothing;

create table if not exists public.orchard_fruits(
 id text primary key references public.content_goods, price int not null check(price>0),
 days int not null check(days>0), hours int not null check(hours>0), amount int not null check(amount>0),
 special text unique not null references public.content_goods, material text not null
);
insert into public.orchard_fruits values
 ('apple',35000,2,20,6,'star_apple','starbean'),
 ('tangerine',35000,2,20,8,'honey_tangerine','honey'),
 ('cherry',42000,3,20,12,'dew_cherry','wildberry'),
 ('pear',48000,3,44,6,'moon_pear','moonpumpkin'),
 ('peach',55000,4,44,6,'rose_peach','rosewheat'),
 ('persimmon',60000,4,68,8,'dusk_persimmon','firepepper')
on conflict(id) do nothing;

create table if not exists public.orchards(
 player uuid primary key references public.profiles on delete cascade,
 level int not null default 1 check(level between 1 and 3),
 watered date, helped date, visited timestamptz not null default now(),
 hives timestamptz[] not null default array[now()],
 starter text not null default 'new' check(starter in ('new','given','planted')),
 picked text[] not null default '{}', check(cardinality(hives)=level)
);
create table if not exists public.orchard_plots(
 plot int primary key check(plot between 1 and 8), owner uuid unique references public.orchards on delete set null
);
insert into public.orchard_plots(plot) select generate_series(1,8) on conflict do nothing;
create table if not exists public.orchard_trees(
 player uuid references public.orchards on delete cascade, slot int check(slot between 0 and 11),
 fruit text not null references public.orchard_fruits, planted timestamptz not null default now(),
 harvested timestamptz, grafted timestamptz, care int not null default 0 check(care between 0 and 5),
 primary key(player,slot)
);
create table if not exists public.orchard_history(
 player uuid references public.orchards on delete cascade, request uuid,
 action text not null, result jsonb not null, at timestamptz not null default now(),
 primary key(player,request)
);
alter table public.orchard_fruits enable row level security;
alter table public.orchards enable row level security;
alter table public.orchard_plots enable row level security;
alter table public.orchard_trees enable row level security;
alter table public.orchard_history enable row level security;
revoke all on public.orchard_fruits,public.orchards,public.orchard_plots,public.orchard_trees,public.orchard_history
 from public,anon,authenticated;

create or replace function public.orchard_setting(k text) returns int language sql stable set search_path='' as $$
 select coalesce((select value::int from public.content_settings where key='orchard.'||k and enabled),
   case k when 'honey_hours' then 48 when 'graft_hours' then 48 end)
$$;
create or replace function public.orchard_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(public.orchard_setting('on')=1,false)
$$;

-- 접이 붙기 전 열려 있던 열매는 접붙일 때 버리지 않도록 먼저 거두게 한다.
create or replace view public.orchard_growth with (security_invoker=true) as
 select t.*, f.price,f.amount,f.special,f.material,
   t.planted+f.days*interval '24 hours' as grown,
   t.grafted+public.orchard_setting('graft_hours')*interval '1 hour' as joined,
   greatest(t.planted+f.days*interval '24 hours',t.harvested)+f.hours*interval '1 hour' as ripe
 from public.orchard_trees t join public.orchard_fruits f on f.id=t.fruit;
revoke all on public.orchard_growth from public,anon,authenticated;

create or replace function public.orchard_snapshot(me uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
   'on',true,'now',now(),'day',(now() at time zone 'Asia/Seoul')::date,
   'plot',coalesce((select plot from public.orchard_plots where owner=me),0),
   'level',o.level,'starter',o.starter,'picked',o.picked,'helped',o.helped,
   'upgrade',public.orchard_setting('level'||(o.level+1)),
   'graftCount',public.orchard_setting('graft_count'),
   'gold',(select gold::text from public.profiles where id=me),'stock',public.goods_state(),
   'stash',(select coalesce(jsonb_object_agg(item,count),'{}') from public.stash where player=me and item in ('wet_firewood','plain_rock')),
   'fruits',(select jsonb_agg(to_jsonb(f)||jsonb_build_object('materialName',coalesce(c.name,'꿀'),
      'count',case when material='honey' then public.goods_count(me,'honey') else coalesce(s.count,0) end,
      'rows',s.rows) order by g.sort)
      from public.orchard_fruits f join public.content_goods g on g.id=f.id
      left join public.crops c on c.id=f.material
      left join lateral (select sum(count) as count,jsonb_agg(jsonb_build_object('kind',kind,'count',count,'stack',stack)) as rows from public.farm_stock where player=me and kind in ('blame','normal','praise') and crop=f.material) s on true),
   'plots',(select jsonb_agg(jsonb_build_object('plot',p.plot,'owner',p.owner,'name',u.nickname,
     'level',coalesce(a.level,0),'watered',a.watered,
     'hives',array(select h+public.orchard_setting('honey_hours')*interval '1 hour' from unnest(a.hives) h),
     'trees',coalesce((select jsonb_agg(jsonb_build_object('slot',t.slot,'fruit',t.fruit,
       'planted',t.planted,'grown',t.grown,'harvested',t.harvested,'ripe',t.ripe,
       'joined',t.joined,'care',t.care) order by t.slot) from public.orchard_growth t where t.player=p.owner),'[]')
     ) order by p.plot)
     from public.orchard_plots p left join public.orchards a on a.player=p.owner left join public.profiles u on u.id=p.owner))
 from public.orchards o where o.player=me
$$;

-- 입장 때만 전체 접속 명단을 보낸다. 알림으로 다시 읽을 때는 자리를 옮기지 않는다.
create or replace function public.orchard_state(online_ids uuid[] default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); seat int; assigned boolean:=false; wake_ms int;
begin
 if me is null or not public.orchard_enabled() or not exists(select from public.profiles where id=me and map='orchard')
   then return '{"on":false}'; end if;
 if online_ids is not null then
   perform pg_advisory_xact_lock(20270306,1);
   insert into public.orchards(player) values(me) on conflict(player) do update set visited=now();
   if not exists(select from public.orchard_plots where owner=me) then
     select plot into seat from public.orchard_plots p left join public.orchards a on p.owner=a.player
       where p.owner is null or (not (p.owner=any(online_ids)) and a.visited<=now()-interval '30 seconds')
       order by a.visited nulls first,plot limit 1 for update of p;
     if seat is not null then
       update public.orchard_plots set owner=me where plot=seat;
       assigned:=true;
     else
       -- 방금 떠난 사람의 자리만 남았다면 보호 시간이 끝날 때 한 번만 다시 본다.
       select ceil(extract(epoch from (min(a.visited)+interval '30 seconds'-now()))*1000)::int
         into wake_ms from public.orchard_plots p join public.orchards a on a.player=p.owner
         where not (p.owner=any(online_ids));
     end if;
   end if;
 end if;
 return public.orchard_snapshot(me)||jsonb_build_object('assigned',assigned,'wakeMs',wake_ms);
end;
$$;

create or replace function public.orchard_action(request_id uuid,verb text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); here text; target uuid:=me; today date:=(now() at time zone 'Asia/Seoul')::date;
 position_no int:=(args->>'slot')::int; idx int:=(args->>'hive')::int;
 a public.orchards; t public.orchard_growth; f public.orchard_fruits;
 cost int:=0; item_id text; grade_id text; outcome jsonb; drops jsonb:='[]'; amount_needed int;
begin
 if me is null or not public.orchard_enabled() then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 if here is distinct from 'orchard' or request_id is null then raise exception 'bad request'; end if;
 select result into outcome from public.orchard_history where player=me and request=request_id;
 if found then return public.orchard_snapshot(me)||jsonb_build_object('result',outcome,'replayed',true); end if;
 outcome:='{}';
 if verb='water' then
   select owner into target from public.orchard_plots where plot=(args->>'plot')::int and owner=(args->>'owner')::uuid;
   if target is null then raise exception 'moved'; end if;
 end if;
 -- 서로 물을 주어도 늘 같은 순서로 잠근다.
 perform 1 from public.orchards where player in (me,target) order by player for update;
 select * into strict a from public.orchards where player=me;
 if verb='water' and not exists(select from public.orchard_plots where owner=target and plot=(args->>'plot')::int for share) then raise exception 'moved'; end if;
 if not exists(select from public.orchard_plots where owner=me) and target=me then raise exception 'full'; end if;
 if verb in ('plant','shake','cut','graft') and (position_no is null or position_no not between 0 and a.level*4-1)
   then raise exception 'bad slot'; end if;
 if verb in ('cut','graft') then
   select * into t from public.orchard_growth where player=me and slot=position_no;
   if not found or t.planted is distinct from (args->>'planted')::timestamptz then raise exception 'moved'; end if;
 end if;
 case verb
 when 'starter' then
   if a.starter<>'new' or not exists(select from public.player_moments where player=me and moment='first_orchard' and done_at is not null)
     then raise exception 'story'; end if;
   update public.orchards set starter='given' where player=me;
 when 'plant' then
   select * into strict f from public.orchard_fruits where id=args->>'fruit';
   if a.starter='given' and f.id='apple' then
     update public.orchards set starter='planted' where player=me;
   elsif a.starter<>'planted' then raise exception 'story';
   else cost:=f.price;
   end if;
   insert into public.orchard_trees(player,slot,fruit) values(me,position_no,f.id);
 when 'shake','all' then
   for t in select * from public.orchard_growth where player=me and (verb='all' or slot=position_no)
     and ripe<=now() order by slot loop
     item_id:=case when t.joined<=now() then t.special else t.fruit end;
     grade_id:=case when t.care>=5 then 'best' when t.care>=2 then 'good' else 'normal' end;
     perform public.goods_add(me,item_id,grade_id,t.amount);
     update public.orchard_trees set harvested=now() where player=me and slot=t.slot;
     drops:=drops||jsonb_build_object('slot',t.slot,'item',item_id,'count',t.amount,'grade',grade_id);
     if cardinality(a.picked)=0 then outcome:=outcome||jsonb_build_object('fruit',item_id); end if;
     if item_id=t.special and not exists(select from public.orchard_fruits where special=any(a.picked))
       then outcome:=outcome||jsonb_build_object('graft',item_id); end if;
     if not item_id=any(a.picked) then a.picked:=array_append(a.picked,item_id); end if;
   end loop;
   if drops='[]' then raise exception 'not ready'; end if;
   update public.orchards set picked=a.picked where player=me;
   outcome:=outcome||jsonb_build_object('drops',drops);
 when 'water' then
   if not exists(select from public.orchard_trees where player=target) then raise exception 'empty'; end if;
   if target=me then
     update public.orchards set watered=today where player=me and watered is distinct from today;
   else
     update public.orchards set helped=today where player=me and helped is distinct from today;
   end if;
   if not found then raise exception 'done'; end if;
   update public.orchard_trees set care=care+1 where player=target and care<5;
   outcome:=jsonb_build_object('plot',args->'plot');
 when 'honey' then
   if idx is null or idx not between 1 and a.level or a.hives[idx]+public.orchard_setting('honey_hours')*interval '1 hour'>now()
     then raise exception 'not ready'; end if;
   perform public.goods_add(me,'honey','normal',public.orchard_setting('honey_count'));
   update public.orchards set hives[idx]=now() where player=me;
   outcome:=jsonb_build_object('honey',public.orchard_setting('honey_count'),'hive',idx);
 when 'graft' then
   if t.grown>now() or t.grafted is not null or t.ripe<=now() then raise exception 'not ready'; end if;
   amount_needed:=public.orchard_setting('graft_count');
   perform public.cook_spend(me,jsonb_build_object('k',case when t.material='honey' then 'goods' else 'crop' end,
     'id',t.material),amount_needed);
   update public.orchard_trees set grafted=now() where player=me and slot=position_no;
 when 'cut' then
   delete from public.orchard_trees where player=me and slot=position_no;
   cost:=-(t.price/2);
 when 'expand' then
   if a.level>=3 then raise exception 'full'; end if;
   if a.level is distinct from (args->>'level')::int then raise exception 'moved'; end if;
   cost:=public.orchard_setting('level'||(a.level+1));
   perform public.cook_spend(me,'{"k":"stash","id":"wet_firewood"}',a.level*20);
   perform public.cook_spend(me,'{"k":"stash","id":"plain_rock"}',a.level*15);
   update public.orchards set level=level+1,hives=array_append(hives,now()) where player=me;
 else raise exception 'bad action';
 end case;
 if cost is null then raise exception 'off'; end if;
 if cost<>0 then
   update public.profiles set gold=gold-cost where id=me and gold>=cost;
   if not found then raise exception 'not enough'; end if;
 end if;
 update public.orchards set visited=now() where player=me;
 outcome:=outcome||jsonb_build_object('cost',cost,'slot',position_no);
 insert into public.orchard_history(player,request,action,result) values(me,request_id,verb,outcome);
 return public.orchard_snapshot(me)||jsonb_build_object('result',outcome);
end;
$$;

revoke execute on function public.orchard_setting(text),public.orchard_enabled(),public.orchard_snapshot(uuid),
 public.orchard_state(uuid[]),public.orchard_action(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.orchard_enabled(),public.orchard_state(uuid[]),public.orchard_action(uuid,text,jsonb) to authenticated;

insert into public.foods(id,name,station,sort,enabled,seconds,stat,pct,needs) values
 ('apple_pie','사과파이','oven',51,true,120,'hp',7,'[{"k":"goods","id":"apple","n":2},{"k":"goods","id":"egg","n":1}]'),
 ('tangerine_tea','귤차','stove',52,true,90,'def',6,'[{"k":"goods","id":"tangerine","n":2},{"k":"goods","id":"honey","n":1}]'),
 ('cherry_cake','체리 케이크','oven',53,true,180,'all',5,'[{"k":"goods","id":"cherry","n":3},{"k":"goods","id":"milk","n":1},{"k":"goods","id":"egg","n":1}]'),
 ('pear_salad','배 샐러드','counter',54,true,90,'agi',6,'[{"k":"goods","id":"pear","n":1},{"k":"crop","id":"tomato","n":1}]'),
 ('peach_tart','복숭아 타르트','oven',55,true,150,'atk',8,'[{"k":"goods","id":"peach","n":2},{"k":"goods","id":"milk","n":1}]'),
 ('dried_persimmon','곶감','counter',56,true,120,'luc',7,'[{"k":"goods","id":"persimmon","n":2}]')
on conflict(id) do nothing;
insert into public.content_gift_bundles(id,item_kind,item,count,sort,enabled,note)
 select 'orchard_'||id,'goods',id,1,500+sort,true,label from public.content_goods where kind='orchard'
on conflict(id) do nothing;

insert into public.content_gift_prefs(npc_id,bundle_id,enabled,note)
 select n.id,'orchard_'||f.special,true,'접붙인 열매' from public.orchard_fruits f
 cross join public.content_npcs n where n.id in ('coop','chef')
on conflict(npc_id,bundle_id) do nothing;
insert into public.content_favor_items(id,item_kind,item,count,gold,enabled,note) values
 ('orchard_apple_2','goods','apple',2,3750,true,'사과'),
 ('orchard_honey_1','goods','honey',1,6000,true,'꿀')
on conflict(id) do nothing;
insert into public.content_favor_wants(npc_id,favor_id,weight,enabled) values
 ('coop','orchard_apple_2',1,true),('chef','orchard_honey_1',1,true)
on conflict(npc_id,favor_id) do nothing;
commit;
