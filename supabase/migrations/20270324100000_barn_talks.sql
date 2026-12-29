begin;

insert into public.content_settings(key,value,min_value,max_value,enabled,note)
values ('barn.on',0,0,1,true,'축사의 비밀 회의') on conflict(key) do nothing;

create table if not exists public.content_barn_talks (
 id text primary key,
 kind text not null check(kind in ('self','friend','hint','story')),
 sort int not null unique,
 needs jsonb not null,
 cast_kinds text[] not null check(cardinality(cast_kinds) between 2 and 3),
 lines jsonb not null check(jsonb_array_length(lines) between 4 and 7),
 ending smallint not null check(ending between 1 and 20),
 title text not null,
 enabled boolean not null default true
);

create table if not exists public.player_barn_talks (
 player uuid references public.profiles(id) on delete cascade,
 talk text not null references public.content_barn_talks(id),
 day date not null,
 cast_json jsonb not null,
 lines_json jsonb not null,
 title text not null,
 topic text not null,
 happened timestamptz,
 primary key(player,day)
);
create table if not exists public.barn_requests (
 player uuid,
 request uuid,
 day date not null,
 primary key(player,request),
 foreign key(player,day) references public.player_barn_talks(player,day) on delete cascade on update cascade
);

-- Keep only the latest occurrence per topic, never a log of activity.
create table if not exists public.barn_facts (
 player uuid references public.profiles(id) on delete cascade,
 topic text,
 detail text not null,
 happened timestamptz not null default now(),
 primary key(player,topic)
);
create index if not exists barn_recent on public.barn_facts(topic,happened desc,player);

alter table public.content_barn_talks enable row level security;
alter table public.player_barn_talks enable row level security;
alter table public.barn_requests enable row level security;
alter table public.barn_facts enable row level security;
revoke all on public.content_barn_talks,public.player_barn_talks,public.barn_requests,public.barn_facts
 from public,anon,authenticated;

create or replace function public.barn_enabled() returns boolean
 language sql stable security definer set search_path='' as $$
 select public.ranch_enabled() and exists(
   select from public.content_settings where key='barn.on' and enabled and value=1
 ) and exists(select from public.content_barn_talks where enabled and kind='story')
$$;

create or replace function public.barn_today() returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); heard boolean;
begin
 if me is null or not public.barn_enabled() then return null; end if;
 heard:=exists(select from public.player_barn_talks where player=me and day=(now() at time zone 'Asia/Seoul')::date);
 return jsonb_build_object('available',not heard,'heard',heard);
end $$;

create or replace function public.barn_entry(h public.player_barn_talks) returns jsonb
 language sql immutable set search_path='' as $$
 select jsonb_build_object('id',h.talk,'day',h.day,'title',h.title,'cast',h.cast_json,'lines',h.lines_json)
$$;

create or replace function public.barn_book(page int default 0) returns jsonb
 language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); result jsonb;
begin
 if me is null or not public.barn_enabled() then return null; end if;
 if page is null or page not between 0 and 100000 then raise exception 'page'; end if;
 select jsonb_build_object('page',page,'more',count(*)>10,
   'items',coalesce(jsonb_agg(public.barn_entry(q.h) order by q.n) filter(where q.n<=10),'[]'))
 into result from (
   select h.entry h,row_number() over(order by h.day desc) n from (
     select a as entry,a.day from public.player_barn_talks a where player=me order by day desc limit 11 offset page*10
   ) h
 ) q;
 return result;
end $$;

create or replace function public.barn_listen(req uuid) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Seoul')::date; here text;
 h public.player_barn_talks; t public.content_barn_talks; facts jsonb; fact jsonb;
 actors jsonb:='[]'; words jsonb; actor jsonb; pool jsonb; k text; slots int[]:='{}';
 seed text:=me::text||today::text; counts jsonb; latest jsonb; special boolean; prefer text; n int;
begin
 if me is null or not public.barn_enabled() then raise exception 'off'; end if;
 select map into strict here from public.profiles where id=me for update;
 if here is distinct from 'plains' or req is null then raise exception 'moved'; end if;
 select a.* into h from public.barn_requests r join public.player_barn_talks a using(player,day)
 where r.player=me and r.request=req;
 if found then return public.barn_entry(h); end if;
 select * into h from public.player_barn_talks where player=me and day=today;
 if not found then
   -- The private content pack supplies eligible topics and display values.
   facts:=public.barn_topics(me);
   select coalesce(sum(times) filter(where talk is not null),0),
     coalesce(jsonb_object_agg(talk,times) filter(where talk is not null),'{}'),
     coalesce(jsonb_object_agg(topic,happened) filter(where topic is not null),'{}')
   into n,counts,latest from (
     select talk,topic,count(*) times,max(happened) happened
     from public.player_barn_talks where player=me group by grouping sets ((talk),(topic))
   ) history;
   special:=n%7 in (2,6);
   prefer:=case when n%7=2 then 'friend' else 'hint' end;
   select a.* into t from public.content_barn_talks a
   where a.enabled and facts ? (a.needs->>'key')
   order by coalesce((counts->>a.id)::int,0),
     case when special and a.kind=prefer then 0
          when special and a.kind in ('friend','hint') then 1
          when a.kind='self' and (facts->(a.needs->>'key')->>'at')::timestamptz>coalesce((latest->>(a.needs->>'key'))::timestamptz,'-infinity') then 2
          when a.kind='story' then 3 else 4 end,
     case when a.kind='story' then a.sort end,md5(seed||a.id),a.id limit 1;
   if not found then raise exception 'empty'; end if;
   fact:=facts->(t.needs->>'key');
   select jsonb_agg(member order by md5(seed||member::text)) into pool from (
     select jsonb_build_object('kind',a.species,'id',a.id::text,'name',a.name,'color',a.color) member
     from public.ranch_animals a where a.player=me
     union all
     select jsonb_build_object('kind','guest','id',f.guest,'name',coalesce(nullif(f.name,''),g.label),'fruit',f.fruit)
     from public.night_friends f join public.content_night_guests g on g.id=f.guest
     where f.player=me and f.step=5 and g.enabled and public.goods_on('night')
   ) members;
   if exists(
     select from jsonb_array_elements_text(t.needs->'requires') needed
     where not exists(select from jsonb_array_elements(pool) m where m->>'kind'=needed)
   ) then
     t.cast_kinds:=array['sparrow1','sparrow2'];
     t.lines:=t.needs->'roof';
   end if;
   foreach k in array t.cast_kinds loop
     actor:=null;
     if k not in ('sparrow1','sparrow2') then
       select m into actor from jsonb_array_elements(pool) with ordinality p(m,pos)
       where not actors @> jsonb_build_array(m)
       and (m->>'kind'=k or not (m->>'kind'=any(t.cast_kinds)))
       order by (m->>'kind'=k) desc,pos limit 1;
     end if;
     if actor is null then
       if not actors @> '[{"kind":"sparrow1"}]' then k:='sparrow1';
       elsif not actors @> '[{"kind":"sparrow2"}]' then k:='sparrow2';
       else slots:=array_append(slots,0); continue;
       end if;
       actor:=jsonb_build_object('kind',k,'name',case k when 'sparrow1' then '참새 하나' else '참새 둘' end);
     end if;
     slots:=array_append(slots,jsonb_array_length(actors));
     actors:=actors||jsonb_build_array(actor);
   end loop;
   select jsonb_agg(jsonb_build_object('who',slots[1+(l->>'who')::int],
     'text',replace(replace(l->>'text','{일}',coalesce(fact->>'detail','')),'{친구}',coalesce(fact->>'friend',''))) order by ord)
   into words from jsonb_array_elements(t.lines) with ordinality x(l,ord);
   insert into public.player_barn_talks(player,talk,day,cast_json,lines_json,title,topic,happened)
   values(me,t.id,today,actors,words,t.title,t.needs->>'key',(fact->>'at')::timestamptz) returning * into h;
 end if;
 insert into public.barn_requests values(me,req,today);
 return public.barn_entry(h);
end $$;

revoke all on function public.barn_enabled(),public.barn_entry(public.player_barn_talks),
 public.barn_today(),public.barn_listen(uuid),public.barn_book(int) from public,anon,authenticated;
grant execute on function public.barn_today(),public.barn_listen(uuid),public.barn_book(int) to authenticated;
commit;
