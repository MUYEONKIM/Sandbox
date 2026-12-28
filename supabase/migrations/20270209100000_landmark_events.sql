-- 관찰한 사건만 도감에 남긴다. 시각과 계절은 한국 시각.
create table if not exists public.content_landmark_events (
  place text primary key, ordinal int unique not null, title text not null,
  enabled boolean not null default false, rooms text[] not null, visitor text not null references public.content_npcs(id),
  events jsonb not null, lines jsonb not null
);
create table if not exists public.player_landmark_events (
  player uuid references public.profiles(id) on delete cascade,
  place text references public.content_landmark_events(place),
  event int check (event between 0 and 14), seen date not null,
  primary key(player,place,event)
);
alter table public.content_landmark_events enable row level security;
alter table public.player_landmark_events enable row level security;
revoke all on public.content_landmark_events, public.player_landmark_events from public, anon, authenticated;

create or replace function public.landmark_book()
returns jsonb language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',place,'title',title,'seen',seen,'names',names) order by ordinal),'[]')
 from (
   select v_c.place,v_c.title,v_c.ordinal,jsonb_agg(h.event order by h.event) seen,
     jsonb_agg(coalesce(v_c.events->h.event->>2,v_c.events->h.event->>0) order by h.event) names
   from public.player_landmark_events h join public.content_landmark_events v_c using(place)
   where h.player=auth.uid() group by v_c.place
 ) b;
$$;

create or replace function public.landmark_visit(site text, mark int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
  select coalesce(array_agg(event),'{}') into v_seen from public.player_landmark_events where player=v_me and place=site;
  return jsonb_build_object('seen',v_seen,'allowed',v_allowed,'day',v_today,'events',v_c.events,'lines',v_c.lines,'visitor',v_c.visitor,
    'name',(select name from public.content_npcs where id=v_c.visitor));
end $$;
revoke all on function public.landmark_book(),public.landmark_visit(text,int) from public, anon;
grant execute on function public.landmark_book(),public.landmark_visit(text,int) to authenticated;
