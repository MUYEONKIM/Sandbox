-- 과수원의 밤손님: 표, 물건, 함수. night.on이 0이면 아무것도 보이지 않는다.
-- 손님의 줄, 글, night_pick 함수는 저장소에 없고 운영에만 넣는다. 두 번 실행해도 같다.
begin;
set local lock_timeout='3s';

insert into public.content_settings(key,value,min_value,max_value,enabled,note)
 values('night.on',0,0,1,true,'과수원의 밤손님') on conflict(key) do nothing;

alter table public.content_goods drop constraint if exists content_goods_kind_check,
 add constraint content_goods_kind_check check(kind in ('ranch','orchard','night'));
insert into public.content_goods(id,kind,label,worth,sort)
 select 'last_'||g.id,'night','마지막 '||g.label,1,g.sort+20
 from public.orchard_kinds k join public.content_goods g using(id)
on conflict(id) do nothing;

create table if not exists public.content_night_guests(
 id text primary key, label text not null, sort int not null, fruits text[] not null,
 last boolean not null, enabled boolean not null default true, hint text not null default ''
);
create table if not exists public.content_night_scenes(
 guest text references public.content_night_guests, step int check(step in (4,5)),
 lines jsonb not null check(jsonb_typeof(lines)='array'), primary key(guest,step)
);
-- step은 주인이 볼 때 적는다. 그전의 걸음은 night_visits가 센다.
create table if not exists public.night_stones(
 lot int primary key references public.orchard_lots on delete cascade,
 player uuid not null references public.profiles on delete cascade,
 fruit text not null references public.orchard_kinds, last boolean not null,
 laid_at timestamptz not null default now(), due_at timestamptz not null,
 guest text not null references public.content_night_guests,
 step int check(step between 1 and 6), seen_at timestamptz
);
create index if not exists night_stones_player on public.night_stones(player);
create table if not exists public.night_friends(
 player uuid references public.profiles on delete cascade, guest text references public.content_night_guests,
 step int not null check(step between 0 and 5), fruit text not null references public.orchard_kinds, name text,
 met_at timestamptz not null default now(), stepped_at timestamptz not null default now(), joined_at timestamptz,
 primary key(player,guest)
);
create table if not exists public.night_looks(
 player uuid references public.profiles on delete cascade, guest text references public.content_night_guests,
 fruit text references public.orchard_kinds, at timestamptz not null default now(), primary key(player,guest,fruit)
);
create table if not exists public.night_history(
 player uuid references public.profiles on delete cascade, request uuid, action text not null,
 result jsonb not null, at timestamptz not null default now(), primary key(player,request)
);
alter table public.content_night_guests enable row level security;
alter table public.content_night_scenes enable row level security;
alter table public.night_stones enable row level security;
alter table public.night_friends enable row level security;
alter table public.night_looks enable row level security;
alter table public.night_history enable row level security;

-- 돌마다 지금의 걸음과 때. 같은 손님이 먼저 올린 돌에 아직 있으면 이 돌에는 오지 않는다.
create or replace view public.night_visits with (security_invoker=true) as
 select s.lot,s.player,s.fruit,s.last,s.guest,s.seen_at,
   coalesce(s.step,case when f.step=5 then 6 else coalesce(f.step,0)+1 end) as step,
   case when s.seen_at is null and exists(select from public.night_stones o where o.player=s.player and o.guest=s.guest
       and o.seen_at is null and (o.laid_at,o.lot)<(s.laid_at,s.lot))
     then greatest(s.due_at,now()+interval '14 hours') else s.due_at end as due_at
 from public.night_stones s left join public.night_friends f on f.player=s.player and f.guest=s.guest;

create or replace function public.night_due(at timestamptz) returns timestamptz language sql volatile set search_path='' as $$
 select case when h>=19 or h<5 then at+(15+random()*25)*interval '1 minute'
   else least(at+interval '4 hours',date_trunc('day',at,'Asia/Seoul')+interval '19 hours 30 minutes') end
 from (select extract(hour from at at time zone 'Asia/Seoul') as h) t
$$;

-- 다래의 밤 이야기를 볼 때인가. 끝까지 본 기록은 첫날 이야기처럼 player_moments에 남는다.
create or replace function public.night_tale(who uuid) returns boolean language sql stable set search_path='' as $$
 select public.goods_on('night') and exists(select from public.orchards where player=who and started)
   and exists(select from public.orchard_lots where owner=who)
   and exists(select from public.content_moment_scenes where moment='first_night' and enabled)
   and not exists(select from public.player_moments where player=who and moment='first_night' and done_at is not null)
$$;

create or replace function public.night_yard(who uuid) returns jsonb language sql stable set search_path='' as $$
 select case when public.goods_on('night') then jsonb_build_object(
   'stones',coalesce((select jsonb_agg(jsonb_build_object('lot',lot,'fruit',fruit,'last',last,'due',due_at,
      'guest',case when due_at<=now() then guest end,'step',case when due_at<=now() then step end,'seen',seen_at) order by lot)
      from public.night_visits where seen_at is null or seen_at>now()-interval '1 day'),'[]'),
   'tale',public.night_tale(who)) end
$$;

create or replace function public.night_lay(request_id uuid,lot int,item text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); here text; outcome jsonb; k public.orchard_kinds; rare boolean; who text;
 f public.night_friends; stage int; due timestamptz;
begin
 if me is null or not public.orchard_enabled() or not public.goods_on('night') then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 if here is distinct from 'orchard' or request_id is null then raise exception 'moved'; end if;
 select h.result into outcome from public.night_history h where h.player=me and h.request=request_id;
 if found then return public.orchard_grove()||jsonb_build_object('result',outcome); end if;
 if not exists(select from public.orchard_lots l where l.lot=night_lay.lot and l.owner=me)
   or exists(select from public.night_stones s where s.lot=night_lay.lot and s.seen_at is null) then raise exception 'moved'; end if;
 select * into k from public.orchard_kinds x where night_lay.item in (x.id,'last_'||x.id);
 if not found then raise exception 'bad request'; end if;
 rare:=item<>k.id;
 perform public.goods_take(me,item,1);
 who:=public.night_pick(me,lot,k.base,rare);
 if who is null then raise exception 'off'; end if;
 select * into f from public.night_friends x where x.player=me and x.guest=who;
 stage:=coalesce(f.step,0)+1;
 if exists(select from public.night_stones s where s.player=me and s.guest=who and s.seen_at is null) then
   due:=now()+interval '14 hours';
 elsif stage<=3 and not exists(select from public.night_friends x where x.player=me and x.guest<>who
     and (f.met_at is null or x.met_at<f.met_at))
   and (f.met_at is not null or not exists(select from public.night_stones s where s.player=me and s.seen_at is null)) then
   -- 맨 처음 만나는 손님의 세 걸음은 빠르다.
   due:=now()+(array[interval '90 seconds',interval '10 minutes',interval '40 minutes'])[stage];
 else due:=greatest(public.night_due(now()),f.stepped_at+interval '14 hours');
 end if;
 insert into public.night_stones(lot,player,fruit,last,due_at,guest) values(night_lay.lot,me,k.id,rare,due,who)
   on conflict on constraint night_stones_pkey do update set player=excluded.player,fruit=excluded.fruit,last=excluded.last,
     laid_at=excluded.laid_at,due_at=excluded.due_at,guest=excluded.guest,step=null,seen_at=null;
 outcome:=jsonb_build_object('lot',lot,'fruit',k.id,'last',rare);
 insert into public.night_history(player,request,action,result) values(me,request_id,'lay',outcome);
 return public.orchard_grove()||jsonb_build_object('result',outcome);
end $$;

create or replace function public.night_see(request_id uuid,lot int) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); here text; outcome jsonb; v public.night_visits; fresh boolean;
begin
 if me is null or not public.orchard_enabled() or not public.goods_on('night') then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 if here is distinct from 'orchard' or request_id is null then raise exception 'moved'; end if;
 select h.result into outcome from public.night_history h where h.player=me and h.request=request_id;
 if found then return public.orchard_grove()||jsonb_build_object('result',outcome); end if;
 select * into v from public.night_visits x where x.lot=night_see.lot and x.player=me and x.seen_at is null;
 if not found then raise exception 'moved'; end if;
 if v.due_at>now() then raise exception 'not ready'; end if;
 insert into public.night_friends as f(player,guest,step,fruit) values(me,v.guest,1,v.fruit)
   on conflict(player,guest) do update set step=least(v.step,5),fruit=excluded.fruit,stepped_at=now(),
     joined_at=case when v.step=5 then now() else f.joined_at end;
 insert into public.night_looks(player,guest,fruit) values(me,v.guest,v.fruit) on conflict do nothing;
 fresh:=found;
 update public.night_stones s set step=v.step,seen_at=now() where s.lot=v.lot;
 -- 같은 손님을 기다리는 다른 돌에는 하룻밤 뒤에 온다.
 update public.night_stones s set due_at=greatest(s.due_at,now()+interval '14 hours')
   where s.player=me and s.guest=v.guest and s.seen_at is null;
 outcome:=jsonb_strip_nulls(jsonb_build_object('lot',v.lot,'guest',v.guest,'step',v.step,'fruit',v.fruit,'last',v.last,
   'joined',v.step>=5,'card',v.step=5 or v.step=6 and fresh,
   'label',case when v.step>=5 then (select g.label from public.content_night_guests g where g.id=v.guest) end,
   'lines',(select c.lines from public.content_night_scenes c where c.guest=v.guest and c.step=v.step)));
 insert into public.night_history(player,request,action,result) values(me,request_id,'see',outcome);
 return public.orchard_grove()||jsonb_build_object('result',outcome);
end $$;

create or replace function public.night_home() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
   'mine',coalesce((select jsonb_agg(jsonb_build_object('guest',f.guest,'label',g.label,'name',f.name,'fruit',f.fruit,
      'looks',(select jsonb_agg(l.fruit order by l.at) from public.night_looks l where l.player=f.player and l.guest=f.guest),
      'joined',f.joined_at) order by f.joined_at)
      from public.night_friends f join public.content_night_guests g on g.id=f.guest where f.player=p.id and f.step=5),'[]'),
   'met',coalesce((select jsonb_agg(jsonb_build_object('guest',f.guest,'step',f.step,'hint',g.hint) order by g.sort)
      from public.night_friends f join public.content_night_guests g on g.id=f.guest where f.player=p.id and f.step<5),'[]'),
   'unmet',coalesce((select jsonb_agg(jsonb_build_object('hint',g.hint) order by g.sort) from public.content_night_guests g
      where g.enabled and not exists(select from public.night_friends f where f.player=p.id and f.guest=g.id)),'[]'),
   'others',coalesce((select jsonb_agg(jsonb_build_object('owner',o.nickname,'guest',o.guest,'label',o.label,'name',o.name,
      'fruit',o.fruit) order by o.joined_at desc) from (
        select distinct on (f.player) q.nickname,f.guest,g.label,f.name,f.fruit,f.joined_at
        from public.night_friends f join public.content_night_guests g on g.id=f.guest join public.profiles q on q.id=f.player
        where f.step=5 and f.player<>p.id and coalesce(q.seen_at,q.created_at)>now()-interval '30 days'
        order by f.player,f.joined_at desc) o),'[]'),
   'total',(select count(*) from public.content_night_guests where enabled))
 from public.profiles p where p.id=auth.uid() and public.goods_on('night')
$$;

create or replace function public.night_feed(request_id uuid,guest text,item text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); here text; outcome jsonb; k public.orchard_kinds;
begin
 if me is null or not public.goods_on('night') then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 if here is distinct from 'ranch' or request_id is null then raise exception 'moved'; end if;
 select h.result into outcome from public.night_history h where h.player=me and h.request=request_id;
 if found then return public.night_home()||jsonb_build_object('result',outcome); end if;
 select * into k from public.orchard_kinds x where night_feed.item in (x.id,'last_'||x.id);
 if not found then raise exception 'bad request'; end if;
 update public.night_friends f set fruit=k.id where f.player=me and f.guest=night_feed.guest and f.step=5;
 if not found then raise exception 'moved'; end if;
 perform public.goods_take(me,item,1);
 insert into public.night_looks(player,guest,fruit) values(me,night_feed.guest,k.id) on conflict do nothing;
 outcome:=jsonb_build_object('guest',guest,'fruit',k.id,'last',item<>k.id,'card',found);
 insert into public.night_history(player,request,action,result) values(me,request_id,'feed',outcome);
 return public.night_home()||jsonb_build_object('result',outcome);
end $$;

create or replace function public.night_name(guest text,name text) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare called text:=public.pet_clean_name(name);
begin
 if auth.uid() is null or not public.goods_on('night') then raise exception 'off'; end if;
 if called is null then raise exception 'bad name'; end if;
 update public.night_friends f set name=called where f.player=auth.uid() and f.guest=night_name.guest and f.step=5;
 if not found then raise exception 'moved'; end if;
 return public.night_home();
end $$;

-- 지금 정의에서 필요한 줄만 바꾼다. 바꿀 자리가 하나가 아니면 멈춘다.
do $patch$
declare z record; body text; old text; new text;
begin
 for z in select * from (values
  ('public.orchard_grove()',$a$'stock',public.yard_stock()) from mine m$a$,
   $a$'stock',public.yard_stock(),'night',public.night_yard(m.id)) from mine m$a$),
  ('public.orchard_do(uuid,text,jsonb)',$a$   delete from public.orchard_lots where lot=place;$a$,
   $a$   -- 돌 위에 두고 아직 보지 않은 열매는 가방으로 돌아온다.
   insert into public.player_goods as g(player,item,grade,count)
     select me,case when s.last then 'last_' else '' end||s.fruit,'normal',1 from public.night_stones s
     where s.lot=place and s.seen_at is null on conflict(player,item,grade) do update set count=g.count+1;
   delete from public.orchard_lots where lot=place;$a$),
  ('public.orchard_do(uuid,text,jsonb)',$a$     returning x.slot)
   select count(*),jsonb_agg(slot order by slot) into done,slots from gone;$a$,
   $a$     returning x.slot,x.picked,coalesce(x.kind,x.fruit) as fruit)
   select count(*),jsonb_agg(slot order by slot),
     jsonb_agg(jsonb_build_object('slot',slot,'item','last_'||fruit) order by slot) filter(where picked=5)
     into done,slots,drops from gone;$a$),
  ('public.orchard_do(uuid,text,jsonb)',$a$   outcome:=jsonb_build_object('done',done,'slots',slots);
 when 'water','soil','pick' then$a$,
   $a$   outcome:=jsonb_build_object('done',done,'slots',slots);
   if drops is not null and public.goods_on('night') then
     perform public.goods_add(me,d->>'item','normal',1) from jsonb_array_elements(drops) d;
     outcome:=outcome||jsonb_build_object('last',drops);
   end if;
 when 'water','soil','pick' then$a$),
  ('public.first_day_open(text)',$a$where c.moment in ('first_ranch','first_orchard') and$a$,
   $a$where (c.moment in ('first_ranch','first_orchard') or c.moment='first_night' and public.night_tale(me)) and$a$),
  ('public.first_day_open(text)',$a$public.heart_script_problem(c.scene) is null;$a$,
   $a$public.heart_script_problem(c.scene) is null order by c.moment='first_night' desc limit 1;$a$),
  ('public.first_day_done(uuid)',$a$h.moment in ('first_ranch','first_orchard') for update$a$,
   $a$h.moment in ('first_ranch','first_orchard','first_night') for update$a$)
 ) v(fn,before_text,after_text) loop
   body:=replace(pg_get_functiondef(z.fn::regprocedure),chr(13),'');
   old:=replace(z.before_text,chr(13),''); new:=replace(z.after_text,chr(13),'');
   if strpos(body,new)>0 then continue; end if;
   if length(body)-length(replace(body,old,''))<>length(old) then raise exception 'night guests: % 기준 줄이 다릅니다',z.fn; end if;
   execute replace(body,old,new);
 end loop;
end $patch$;

revoke all on public.content_night_guests,public.content_night_scenes,public.night_stones,public.night_friends,
 public.night_looks,public.night_history,public.night_visits from public,anon,authenticated;
revoke execute on function public.night_due(timestamptz),public.night_tale(uuid),public.night_yard(uuid),
 public.night_lay(uuid,int,text),public.night_see(uuid,int),public.night_home(),
 public.night_feed(uuid,text,text),public.night_name(text,text) from public,anon,authenticated;
grant execute on function public.night_lay(uuid,int,text),public.night_see(uuid,int),public.night_home(),
 public.night_feed(uuid,text,text),public.night_name(text,text) to authenticated;
commit;
