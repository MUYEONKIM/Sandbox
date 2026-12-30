-- 랜드마크의 손님. 글과 자리는 서버에서 따로 넣는다.
insert into public.content_settings(key,value,min_value,max_value,note)
 values ('run.guest_acts',0,0,1,'랜드마크의 손님 이야기') on conflict(key) do nothing;

create table if not exists public.content_guest_acts (
 guest text references public.content_landmark_guests(id),
 seq integer check(seq between 1 and 5),
 room text not null, stand text not null, spot text not null,
 clear integer not null check(clear between 35 and 95),
 todo text not null, hint text not null,
 hand jsonb not null check((hand->>'do'='device')=(seq=5)),
 before jsonb not null check(jsonb_array_length(before)>0),
 after jsonb not null check(jsonb_array_length(after)>0),
 view jsonb, enabled boolean not null default true,
 primary key(guest,seq)
);
alter table public.content_guest_acts enable row level security;
revoke all on public.content_guest_acts from public,anon,authenticated;
alter table public.player_landmark_guests
 add column if not exists act integer not null default 0 check(act between 0 and 5),
 add column if not exists act_picks jsonb not null default '{}',
 add column if not exists act_started boolean not null default false,
 add column if not exists act_device boolean not null default false;

create or replace function public.guest_acts_on(g public.content_landmark_guests) returns boolean
language sql stable security definer set search_path='' as $$
 select public.run_setting('guest_acts',0)=1 and public.guest_live(g)
   and (select count(*) from public.content_guest_acts a where a.guest=g.id and a.enabled
     and a.hand->>'spot'=a.spot and a.hand->>'button'<>''
     and a.hand->>'do' in ('rub','turn','pull','place','order','hold','pour','page','device')
     and (a.seq<>5 or (a.view->>'scene'<>'' and jsonb_array_length(a.view->'lines')>0)))=5;
$$;
revoke all on function public.guest_acts_on(public.content_landmark_guests) from public,anon,authenticated;

create or replace function public.guest_state(who uuid, g public.content_landmark_guests) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  p public.player_landmark_guests;
  days int:=coalesce((g.needs->>'days')::int,0);
  spot int:=coalesce((g.needs->>'at')::int,4);
begin
  if public.run_setting('guests',0)<>1 then return null; end if;
  select x.* into p from public.player_landmark_guests x where x.player=who and x.guest=g.id;
  if p.met_at is not null then
    return jsonb_build_object('id',g.id,'state','home','at',spot,'name',(select n.name from public.content_npcs n where n.id=g.id));
  end if;
  if public.guest_acts_on(g) then return null; end if;
  if not public.guest_solved(who,g) then return null; end if;
  if coalesce(p.steps,0)<days then
    return jsonb_build_object('id',g.id,'state','step','at',(g.needs->>'look')::int,'step',coalesce(p.steps,0),'of',days,
      'today',coalesce(p.step_day=public.plain_day(),false));
  end if;
  if not public.guest_hour(g) then return null; end if;
  return jsonb_build_object('id',g.id,'state','here','at',spot);
end $$;

-- 방 안에서 살펴보면 나올 귀띔 하나와 그 자리. 이미 만났거나 지금 나타나 있으면 없고, 누구인지는 주지 않는다.
CREATE OR REPLACE FUNCTION public.landmark_visit(site text, mark integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_me uuid := auth.uid();
  v_local_time timestamp := now() at time zone 'Asia/Seoul';
  v_today date := v_local_time::date;
  v_hr int := extract(hour from v_local_time);
  v_season text := (array['겨울','봄','여름','가을'])[1+mod(extract(month from v_local_time)::int,12)/3];
  v_c public.content_landmark_events;
  v_allowed int[] := array[0,1,2,3,4,7,8,11];
  v_cycle int;
  v_surprise int;
  v_seen int[];
  v_guest public.content_landmark_guests;
  a public.content_guest_acts;
  p_act public.player_landmark_guests;
  v_room text;
  v_found jsonb;
  v_look jsonb;
begin
  select x.* into v_c from public.content_landmark_events x join public.profiles p on p.map=any(x.rooms)
    where p.id=v_me and x.place=site and x.enabled;
  if not found then return null; end if;
  v_allowed := array_append(v_allowed,case when v_hr<5 or v_hr>=20 then 6 when v_hr<8 then 5 else 9 end);
  if v_c.events->13->>0=v_season then v_allowed:=array_append(v_allowed,13); end if;
  if exists(select from public.player_mates where player=v_me) then v_allowed:=array_append(v_allowed,12); end if;
  v_cycle:=mod(v_today-date '2020-01-01'+v_c.ordinal,6);
  if v_cycle in (0,3) then
    v_surprise:=case v_cycle when 0 then 10 else 14 end;
    if not exists(select from public.player_landmark_events h where player=v_me and place=site and event=v_surprise and h.seen=v_today) then
      v_allowed:=array_append(v_allowed,v_surprise);
    end if;
  end if;
  if mark is not null then
    if not (mark=any(v_allowed)) then return null; end if;
    insert into public.player_landmark_events values(v_me,site,mark,v_today)
      on conflict(player,place,event) do update set seen=v_today where player_landmark_events.seen<v_today;
  end if;
  -- 이 방의 손님. 지금 이 계정에게 보이지 않으면 아무것도 붙이지 않는다.
  select g.* into v_guest from public.content_landmark_guests g where g.place=site;
  select p.map into v_room from public.profiles p where p.id=v_me;
  select h.* into p_act from public.player_landmark_guests h where h.player=v_me and h.guest=v_guest.id;
  if v_guest.id is not null and p_act.met_at is null and public.guest_acts_on(v_guest) then
    select x.* into a from public.content_guest_acts x where x.guest=v_guest.id and x.seq=coalesce(p_act.act,0)+1;
    if a.room=v_room then
      if mark=4 and a.seq=5 and p_act.act_started then
        update public.player_landmark_guests set act_device=true where player=v_me and guest=a.guest and act=4 and act_started;
      end if;
      v_found:=jsonb_build_object('id',a.guest,'state','act','seq',a.seq,'stand',a.stand,'clear',a.clear,
        'hand',a.hand,'hint',a.hint,'before',a.before,'after',a.after,'view',a.view,
        'join',case when a.seq=5 then (select jsonb_build_object('id',t.id,'name',t.name,'level',k.grade,'grade',k.label)
          from public.content_hero_roster r join public.content_trip_heroes t on t.id=r.hero
          join public.content_hero_ranks k on k.grade=r.initial where r.hero=a.guest) end);
    elsif p_act.act>0 then
      v_found:=jsonb_build_object('state','door','room',a.room);
    end if;
  elsif v_guest.room=v_room then
    if mark=(v_guest.needs->>'look')::int and public.guest_solved(v_me,v_guest) then
      insert into public.player_landmark_guests as h(player,guest,steps,step_day) values(v_me,v_guest.id,1,v_today)
        on conflict(player,guest) do update set steps=h.steps+1,step_day=v_today
          where h.met_at is null and h.step_day is distinct from v_today and h.steps<(v_guest.needs->>'days')::int;
    end if;
    v_found:=public.guest_state(v_me,v_guest);
    v_look:=public.guest_look(v_me,v_guest);
  end if;
  select coalesce(array_agg(event),'{}') into v_seen from public.player_landmark_events where player=v_me and place=site;
  return jsonb_build_object('seen',v_seen,'allowed',v_allowed,'day',v_today,'events',v_c.events,'lines',v_c.lines,'visitor',v_c.visitor,
    'name',(select name from public.content_npcs where id=v_c.visitor))
    || case when v_found is null then '{}' else jsonb_build_object(case when v_found->>'state'='door' then 'door' else 'guest' end,v_found) end
    || case when v_look is null then '{}' else jsonb_build_object('look',v_look) end;
end $function$;
CREATE OR REPLACE FUNCTION public.heart_scene_done(npc text, seq integer, picks jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  h public.player_heart_scenes%rowtype;
  s public.content_heart_scenes%rowtype;
  pts integer;
  g public.content_landmark_guests%rowtype;
  kept jsonb := coalesce(heart_scene_done.picks, '{}'::jsonb);
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  perform 1 from public.profiles p where p.id = me for update;
  select x.* into h from public.player_heart_scenes x where x.player = me and x.npc = heart_scene_done.npc and x.seq = heart_scene_done.seq for update;
  if not found then
    raise exception 'not started';
  end if;
  select c.* into s from public.content_heart_scenes c join public.content_npcs n on n.id = c.npc_id
    where c.npc_id = h.npc and c.seq = h.seq and c.enabled
      and (c.seq<>0 or (public.run_setting('guests',0)=1 and jsonb_typeof(c.script)='array' and c.script<>'[]'::jsonb)) and (c.kind <> 'romance' or n.romance);
  if not found then
    raise exception 'not ready';
  end if;
  if h.seen_at is not null then
    return jsonb_build_object('seen', true, 'again', true, 'title', s.title, 'ending', s.ending);
  end if;
  if h.started_at < now() - interval '3 hours' then
    raise exception 'not started';
  end if;
  -- 앞 장면을 모두 봤는지, 단계에 닿았는지
  if exists (select 1 from public.content_heart_scenes c where c.npc_id = s.npc_id and c.seq < s.seq and c.enabled
      and (c.seq<>0 or (public.run_setting('guests',0)=1 and jsonb_typeof(c.script)='array' and c.script<>'[]'::jsonb))
      and not exists (select 1 from public.player_heart_scenes x where x.player = me and x.npc = c.npc_id and x.seq = c.seq and x.seen_at is not null)) then
    raise exception 'not ready';
  end if;
  select x.* into g from public.content_landmark_guests x where x.id = s.npc_id;
  if found and s.seq = 0 then
    -- 손님은 하트 대신 겪은 일을 다시 본다. 때는 이야기를 연 때로 충분하다.
    if public.guest_acts_on(g) then
      if not exists(select from public.player_landmark_guests p where p.player=me and p.guest=g.id and p.act=5 and p.act_device) then
        raise exception 'not ready';
      end if;
    elsif not public.guest_solved(me, g) or coalesce((select p.steps from public.player_landmark_guests p where p.player = me and p.guest = g.id), 0)
      < coalesce((g.needs ->> 'days')::integer, 0) then
      raise exception 'not ready';
    end if;
  else
    select a.points into pts from public.npc_affinity a where a.player = me and a.npc = s.npc_id;
    if pts is null or pts < public.heart_need(s.stage) then
      raise exception 'not ready';
    end if;
  end if;
  -- 적어 둘 말은 대본의 "적기"에 있는 것만
  if jsonb_typeof(kept) <> 'object' or (select count(*) from jsonb_object_keys(kept)) > 8
    or exists (select 1 from jsonb_each(kept) e where jsonb_typeof(e.value) <> 'string'
      or not ((e.key || '=' || (e.value #>> '{}')) in (select v #>> '{}' from jsonb_path_query(s.script, '$.**."적기"') v))) then
    raise exception 'bad picks';
  end if;
  if s.seq=0 then
    insert into public.player_heroes(player,hero,grade,learned,equipped)
      select me,r.hero,r.initial,array_agg(m.id order by m.pos),
        array_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4)
      from public.content_hero_roster r join public.content_hero_moves m on m.hero=r.hero
      where r.met and r.hero=s.npc_id and m.pos<=8 and m.grade<=r.initial
      group by r.hero,r.initial on conflict(player,hero) do nothing;
    if g.id is not null then
      insert into public.player_landmark_guests as p (player, guest, met_at) values (me, g.id, now())
        on conflict (player, guest) do update set met_at = coalesce(p.met_at, excluded.met_at);
      insert into public.npc_affinity (player, npc, last_day, day_gain) values (me, g.id, public.plain_day(), 0) on conflict do nothing;
    end if;
  end if;
  update public.player_heart_scenes x set seen_at = now(), picks = kept where x.player = me and x.npc = s.npc_id and x.seq = s.seq;
  return jsonb_build_object('seen', true, 'again', false, 'title', s.title, 'ending', s.ending, 'decor', s.decor);
end;
$function$;


-- 앞 이야기를 마친 때와 막을 끝낸 때. 같은 계정의 여러 창도 한 번만 진행한다.
create or replace function public.guest_act(person text, part integer, finish boolean, choices jsonb default '{}') returns boolean
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 here text;
 a public.content_guest_acts;
 p public.player_landmark_guests;
 story jsonb;
begin
 select map into here from public.profiles where id=me for update;
 select x.* into a from public.content_guest_acts x join public.content_landmark_guests g on g.id=x.guest
   join public.content_landmark_events e on e.place=g.place and e.enabled and x.room=any(e.rooms)
   where x.guest=person and x.seq=part and x.room=here and public.guest_acts_on(g);
 if not found or finish is null then return false; end if;
 select h.* into p from public.player_landmark_guests h where h.player=me and h.guest=person;
 if coalesce(p.act,0)+1<>part or p.met_at is not null or (finish and not coalesce(p.act_started,false)) then return false; end if;
 story:=case when finish then a.after else a.before end;
 if choices is null or jsonb_typeof(choices)<>'object' or pg_column_size(choices)>4096 or exists(
   select from jsonb_each(choices) c where jsonb_typeof(c.value)<>'string'
     or not exists(select from jsonb_path_query(story,'$.**."적기"') v where v=to_jsonb(c.key||'='||(c.value#>>'{}'))))
 then return false; end if;
 if not finish then
   insert into public.player_landmark_guests(player,guest,act_started) values(me,person,true)
     on conflict(player,guest) do update set act_started=true;
 elsif part=5 and (not p.act_device or not exists(select from public.player_landmark_events h
   join public.content_landmark_guests g on g.place=h.place where g.id=person and h.player=me and h.event=4)) then
   return false;
 end if;
 update public.player_landmark_guests set act=case when finish then part else act end,act_started=not finish,
   act_picks=act_picks||jsonb_build_object(part::text||case when finish then 'b' else 'a' end,choices)
   where player=me and guest=person;
 if finish and part=5 then
   insert into public.player_heart_scenes(player,npc,seq) values(me,person,0)
     on conflict on constraint player_heart_scenes_pkey do update set started_at=now();
   perform public.heart_scene_done(person,0,'{}');
 end if;
 return true;
end $$;

create or replace function public.guest_todos() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(e.title||' · '||a.todo order by g.sort),'[]')
 from public.player_landmark_guests p join public.content_landmark_guests g on g.id=p.guest
 join public.content_landmark_events e on e.place=g.place
 join public.content_guest_acts a on a.guest=g.id and a.seq=p.act+1
 where p.player=auth.uid() and p.met_at is null and (p.act_started or p.act>0) and public.guest_acts_on(g);
$$;
revoke all on function public.guest_state(uuid,public.content_landmark_guests) from public,anon,authenticated;
revoke all on function public.landmark_visit(text,integer),public.heart_scene_done(text,integer,jsonb) from public,anon;
revoke all on function public.guest_act(text,integer,boolean,jsonb),public.guest_todos() from public,anon;
grant execute on function public.guest_act(text,integer,boolean,jsonb),public.guest_todos() to authenticated;
