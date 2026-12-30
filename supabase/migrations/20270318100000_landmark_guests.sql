-- 랜드마크의 손님. 얼개만 있고 스위치는 꺼져 있다. 손님의 줄은 저장소 밖에서 넣는다.
insert into public.content_settings(key,value,min_value,max_value,note)
 values ('run.guests',0,0,1,'랜드마크의 손님') on conflict(key) do nothing;

alter table public.content_heart_scenes drop constraint if exists content_heart_scenes_seq_check;
alter table public.content_heart_scenes add constraint content_heart_scenes_seq_check
 check (seq between 0 and 9 and (seq<>0 or (stage=1 and kind='story')));

-- 만나야 명단에 들어오는 동료
alter table public.content_hero_roster add column if not exists met boolean not null default false;

create table if not exists public.content_landmark_guests (
  id text primary key references public.content_trip_heroes(id),
  place text not null unique references public.content_landmark_events(place),
  room text not null,
  -- events: 겪어야 하는 일, look·days: 서로 다른 날에 다시 볼 일과 날 수, from·to: 보이는 때(한국 시), at: 서는 자리의 일
  needs jsonb not null default '{}' check (jsonb_typeof(needs)='object'),
  sign_map text not null,
  sign_x integer not null,
  sign_y integer not null,
  sign_kind text not null check (sign_kind in ('beam','bell','window','ghost','spring','breath')),
  rumors jsonb not null default '[]' check (jsonb_typeof(rumors)='array'),
  sort integer not null,
  enabled boolean not null default true
);
-- 살펴보면 나오는 귀띔. 글은 저장소 밖에서 넣는다. 열쇠: out·out_wait 건물 앞, 일의 번호, tomorrow, wait
alter table public.content_landmark_guests add column if not exists hints jsonb not null default '{}' check (jsonb_typeof(hints)='object');
create table if not exists public.player_landmark_guests (
  player uuid not null references public.profiles(id) on delete cascade,
  guest text not null references public.content_landmark_guests(id),
  steps integer not null default 0,
  step_day date,
  met_at timestamptz,
  primary key (player,guest)
);
alter table public.content_landmark_guests enable row level security;
alter table public.player_landmark_guests enable row level security;
revoke all on public.content_landmark_guests,public.player_landmark_guests from public,anon,authenticated;

-- 만난 적 없는 손님(스위치가 꺼져 있으면 모두). 이름도, 있다는 것도 화면으로 보내지 않는다.
create or replace function public.guest_hidden(who uuid) returns text[]
language sql stable set search_path='' as $$
  select coalesce(array_agg(g.id),'{}') from public.content_landmark_guests g
  where public.run_setting('guests',0)<>1
    or not exists(select from public.player_landmark_guests p where p.player=who and p.guest=g.id and p.met_at is not null);
$$;
create or replace function public.guests_hidden() returns text[]
language sql stable security definer set search_path='' as $$ select public.guest_hidden(auth.uid()); $$;
create or replace function public.guest_unmet(who uuid, person text) returns boolean
language sql stable set search_path='' as $$
  select exists(select from public.content_landmark_guests g where g.id=person)
    and (public.run_setting('guests',0)<>1
      or not exists(select from public.player_landmark_guests p where p.player=who and p.guest=person and p.met_at is not null));
$$;

-- 만남의 글까지 들어와야 켜진 것으로 친다.
create or replace function public.guest_live(g public.content_landmark_guests) returns boolean
language sql stable set search_path='' as $$
  select g.enabled and public.run_setting('guests',0)=1
    and exists(select from public.content_heart_scenes s where s.npc_id=g.id and s.seq=0 and s.enabled and s.script<>'[]'::jsonb);
$$;
create or replace function public.guest_solved(who uuid, g public.content_landmark_guests) returns boolean
language sql stable set search_path='' as $$
  select public.guest_live(g) and not exists(
    select from jsonb_array_elements_text(coalesce(g.needs->'events','[]')) e
    where not exists(select from public.player_landmark_events h where h.player=who and h.place=g.place and h.event=e::int));
$$;
create or replace function public.guest_hour(g public.content_landmark_guests) returns boolean
language sql stable set search_path='' as $$
  select case when not g.needs ? 'from' then true
    when (g.needs->>'from')::int>(g.needs->>'to')::int then h>=(g.needs->>'from')::int or h<(g.needs->>'to')::int
    else h>=(g.needs->>'from')::int and h<(g.needs->>'to')::int end
  from (select extract(hour from now() at time zone 'Asia/Seoul')::int as h) t;
$$;

-- 지금 이 계정에게 보이는 모습. 보이지 않으면 까닭 없이 null이다.
create or replace function public.guest_state(who uuid, g public.content_landmark_guests) returns jsonb
language plpgsql stable set search_path='' as $$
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
  if not public.guest_solved(who,g) then return null; end if;
  if coalesce(p.steps,0)<days then
    return jsonb_build_object('id',g.id,'state','step','at',(g.needs->>'look')::int,'step',coalesce(p.steps,0),'of',days,
      'today',coalesce(p.step_day=public.plain_day(),false));
  end if;
  if not public.guest_hour(g) then return null; end if;
  return jsonb_build_object('id',g.id,'state','here','at',spot);
end $$;

-- 방 안에서 살펴보면 나올 귀띔 하나와 그 자리. 이미 만났거나 지금 나타나 있으면 없고, 누구인지는 주지 않는다.
create or replace function public.guest_look(who uuid, g public.content_landmark_guests) returns jsonb
language plpgsql stable set search_path='' as $$
declare
  p public.player_landmark_guests;
  spot int:=coalesce((g.needs->>'at')::int,4);
  todo int;
  word text;
begin
  if not public.guest_live(g) then return null; end if;
  select x.* into p from public.player_landmark_guests x where x.player=who and x.guest=g.id;
  if p.met_at is not null then return null; end if;
  select e.v::int into todo from jsonb_array_elements_text(coalesce(g.needs->'events','[]')) with ordinality e(v,n)
    where not exists(select from public.player_landmark_events h where h.player=who and h.place=g.place and h.event=e.v::int)
    order by e.n limit 1;
  if todo is not null then
    word:=todo::text;
    -- 둘이서 하는 일은 다른 방에 있을 수 있어 서는 자리에서 귀띔한다.
    if todo<>12 then spot:=todo; end if;
  elsif coalesce(p.steps,0)<coalesce((g.needs->>'days')::int,0) then
    spot:=(g.needs->>'look')::int;
    word:=case when p.step_day=public.plain_day() then 'tomorrow' else spot::text end;
  elsif not public.guest_hour(g) then word:='wait';
  end if;
  if g.hints->>word is null then return null; end if;
  return jsonb_build_object('at',spot,'text',g.hints->>word);
end $$;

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
  select g.* into v_guest from public.content_landmark_guests g join public.profiles p on p.map=g.room where p.id=v_me and g.place=site;
  if found then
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
    || case when v_found is null then '{}' else jsonb_build_object('guest',v_found) end
    || case when v_look is null then '{}' else jsonb_build_object('look',v_look) end;
end $function$;

-- 맵에 들어올 때 한 번: 이 맵의 신호와 건물 앞의 귀띔, 시작마을이면 오늘의 소문 한 줄. 아무것도 없으면 null.
create or replace function public.landmark_signs() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  here text;
  today date:=public.plain_day();
  signs jsonb;
  looks jsonb;
  rumor jsonb;
begin
  if me is null or public.run_setting('guests',0)<>1 then return null; end if;
  select p.map into here from public.profiles p where p.id=me;
  -- 신호가 없는 때에도 아직 못 만난 손님의 건물 앞은 살펴볼 수 있다.
  with mine as (
    select g.*,public.guest_hour(g) and (p.step_day is distinct from today or p.steps>=(g.needs->>'days')::int) as lit
    from public.content_landmark_guests g left join public.player_landmark_guests p on p.player=me and p.guest=g.id
    where g.sign_map=here and p.met_at is null and public.guest_live(g)
  ), told as (
    select m.*,m.hints->>case when m.lit then 'out' else 'out_wait' end as hint from mine m
  )
  select jsonb_agg(jsonb_build_object('x',t.sign_x,'y',t.sign_y,'kind',t.sign_kind) order by t.sort) filter(where t.lit),
      jsonb_agg(jsonb_build_object('x',t.sign_x,'y',t.sign_y,'text',t.hint) order by t.sort) filter(where t.hint is not null)
    into signs,looks from told t;
  if here='plains' and not exists(select from public.player_landmark_guests p
      where p.player=me and (p.met_at at time zone 'Asia/Seoul')::date=today) then
    with waiting as (
      select g.rumors,row_number() over(order by g.sort)-1 as i,count(*) over() as n,
        today-date '2026-01-01'+(hashtext(me::text)&1023) as turn
      from public.content_landmark_guests g
      where jsonb_array_length(g.rumors)>0 and public.guest_live(g) and public.guest_unmet(me,g.id)
    ), said as (
      select w.rumors->((w.turn/w.n)%jsonb_array_length(w.rumors))::int as r from waiting w where w.i=w.turn%w.n
    )
    select jsonb_build_object('who',n.id,'name',n.name,'text',s.r->>'text','day',today) into rumor
      from said s join public.content_npcs n on n.id=s.r->>'who' and n.enabled;
  end if;
  if signs is null and looks is null and rumor is null then return null; end if;
  return jsonb_strip_nulls(jsonb_build_object('signs',coalesce(signs,'[]'),'looks',looks,'rumor',rumor));
end $$;

-- 만나지 않은 손님은 사람을 읽는 길마다 없는 사람이다.
drop policy if exists "players read content" on public.content_npcs;
create policy "players read content" on public.content_npcs for select to authenticated
  using (id <> all((select public.guests_hidden())::text[]));
drop policy if exists "players read content" on public.content_lines;
create policy "players read content" on public.content_lines for select to authenticated
  using (speaker <> all((select public.guests_hidden())::text[]));
drop policy if exists "players read content" on public.content_gift_prefs;
create policy "players read content" on public.content_gift_prefs for select to authenticated
  using (npc_id <> all((select public.guests_hidden())::text[]));

-- 로그인한 사람이 없는 부름은 서버 안의 것뿐이다(이 함수는 화면이 부를 수 없다).
CREATE OR REPLACE FUNCTION public.npc_maps(npc text)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select n.maps || n.talk_maps from public.content_npcs n where n.id = $1 and n.enabled
    and (auth.uid() is null or not public.guest_unmet(auth.uid(), $1));
$function$;

CREATE OR REPLACE FUNCTION public.story_heart(who uuid, person text)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select not public.guest_unmet(who, person) and not exists (
    select 1 from public.content_story_scenes c where c.section='meets' and c.series=person
      and not exists (select 1 from public.player_story_scenes h
        where h.player=who and h.scene=case when person='namekeeper' then 'home.2' else c.id end and h.seen_at is not null)
  );
$function$;

CREATE OR REPLACE FUNCTION public.run_lines(who uuid, land text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with said as materialized (
    select x.who, x.slot, x.region, jsonb_agg(x.text order by x.id) as list
    from public.content_trip_lines x where x.enabled and x.who <> all((select public.guest_hidden(run_lines.who))::text[]) group by 1,2,3
  ), stage as materialized (
    select g.id, case when coalesce((select b.beaten ? g.id from public.player_plains b where b.player=run_lines.who),false) then 'boss_beat'
      else (array['boss','boss_two','boss_more'])[1+least(2,(select count(*) from public.player_runs r
        where r.player=run_lines.who and r.land=g.id and public.run_fought(r,true)))::int] end as slot
    from public.content_plain_regions g where g.enabled or g.id=run_lines.land
  ), picked as (
    select s.who, s.slot || case when s.region='plain' then '' else '_'||s.region end as slot, s.list
      from said s join stage g on g.id=s.region where s.slot not like 'boss%'
    union all
    select w.who, 'boss_'||g.id, l.list from (select distinct who from said) w cross join stage g
      cross join lateral (select s.list from said s where s.who=w.who and s.slot in (g.slot,'boss') and (s.region=g.id or s.region is null)
        order by s.slot<>g.slot, s.region is null limit 1) l
  )
  select jsonb_object_agg(q.who,q.slots) from (select p.who, jsonb_object_agg(p.slot,p.list) as slots from picked p group by p.who) q;
$function$;

CREATE OR REPLACE FUNCTION public.trip_words()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h where h.id <> all((select public.guest_hidden(auth.uid()))::text[])),
    'events', (select jsonb_object_agg(e.id, jsonb_build_object('yo', e.say_yo, 'sida', e.say_sida, 'a', e.a, 'b', e.b, 'got', e.got, 'passed', e.passed)) from public.content_trip_events e where e.region = 'plain'),
    'tales', (select jsonb_object_agg(t.who, t.list) from (select x.who, jsonb_agg(jsonb_build_object('say', x.say, 'replies', x.replies) order by x.seq) as list from public.content_trip_tales x where x.hearts = 0 and not x.after_lord and x.region = 'plain' and x.who <> all((select public.guest_hidden(auth.uid()))::text[]) group by x.who) t),
    'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot, jsonb_agg(x.text order by x.id) as list from public.content_trip_lines x where x.enabled and x.region = 'plain' and x.who <> all((select public.guest_hidden(auth.uid()))::text[]) group by x.who, x.slot) y group by y.who) l));
$function$;

CREATE OR REPLACE FUNCTION public.plain_open()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  p public.player_plains%rowtype;
  lands text[];
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.plain_setting('on', 0) < 1 then
    return null;
  end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  select * into p from public.player_plains x where x.player = me;
  if not found then
    p.player := me; p.party := '{}'; p.hp := '{}'; p.pow := '{}'; p.bag := '{}'; p.offer := '{}'; p.nooks := '{}'; p.gone := '{}'; p.region := 'plain'; p.cleared := '{}'; p.beaten := '{}'; p.run_moves := '{}'; p.run_gains := '{}';
  end if;
  p.region := coalesce((select public.plain_region(x.map) from public.profiles x where x.id = me), p.region);
  lands := public.plain_lands(public.plain_stay(p));
  if p.region <> all (lands) then p.region := lands[1]; end if;
  p := public.plain_fit(p);
  return jsonb_build_object('rules', public.plain_rules(p.pow, public.plain_stay(p)),
    'words', public.trip_words() || jsonb_build_object('tales', (select jsonb_object_agg(t.who, t.list) from (select x.who, jsonb_agg(jsonb_build_object('say', x.say, 'replies', x.replies) order by x.seq) as list
      from public.content_trip_tales x where (not x.story or public.story_on()) and x.region = any (lands) and x.who <> all((select public.guest_hidden(me))::text[]) group by x.who) t),
      'events', (select jsonb_object_agg(e.id, jsonb_build_object('yo', e.say_yo, 'sida', e.say_sida, 'a', e.a, 'b', e.b, 'got', e.got, 'passed', e.passed)) from public.content_trip_events e where e.region = any (lands)),
      -- 첫 지역 밖의 한마디는 'boss_<지역>'처럼 뒤에 지역이 붙는다
      'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot || case when x.region = 'plain' then '' else '_' || x.region end as slot, jsonb_agg(x.text order by x.id) as list
          from public.content_trip_lines x where x.enabled and x.region = any (lands) and x.who <> all((select public.guest_hidden(me))::text[]) group by x.who, x.slot, x.region) y group by y.who) l)),
    'me', public.plain_view(p),
    'packs', (select jsonb_agg(jsonb_build_object('spot', s.id, 'lead', coalesce((select f.id from public.content_trip_foes f where f.id = any (s.foes) and f.traits ? 'root' limit 1), s.foes[1]), 'foes', to_jsonb(s.foes), 'power', s.power,
      'grade', public.plain_grade((p.pow ->> 'might')::integer, s.id, s.power),
      'weak', s.id like '%:field:%' and (p.pow ->> 'might')::integer * 100 >= s.power * public.plain_setting('weak', 210)) order by s.sort) from public.content_plain_spots s where s.enabled and public.plain_region(split_part(s.id, ':', 1)) = any (lands)),
    'nooks', coalesce((select jsonb_object_agg(n.id, n.event) from public.content_plain_nooks n where n.enabled and public.plain_region(split_part(n.id, ':', 1)) = any (lands)), '{}'),
    'now', public.plain_ms())
    || case when cardinality(lands) > 1 then jsonb_build_object('regions', (select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'maps', to_jsonb(g.maps), 'entry', g.maps[1], 'rests', to_jsonb(g.rests)) order by g.sort)
      from public.content_plain_regions g where g.id = any (lands))) else '{}'::jsonb end;
end;
$function$;

CREATE OR REPLACE FUNCTION public.content_heart_scenes_check()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  why text;
begin
  if new.kind = 'romance' and not coalesce((select n.romance from public.content_npcs n where n.id = new.npc_id), false) then
    raise exception '이 인물에게는 연애 장면을 넣을 수 없습니다(content_npcs.romance가 꺼져 있음). kind를 story로 하세요.';
  end if;
  if new.seq=0 and not new.enabled and new.script='[]'::jsonb then return new; end if;
  -- 0번 장면의 끝 줄 하나는 {"합류그림":"<그 사람>"}일 수 있다.
  why := public.heart_script_problem(case when new.seq=0 and jsonb_typeof(new.script)='array' and new.script->-1=jsonb_build_object('합류그림',new.npc_id)
    then new.script - (-1) else new.script end);
  if why is not null then
    raise exception '대본을 확인하세요. %', why;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.heart_scenes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with live as (
    select s.*, public.story_display(auth.uid(),n.id,n.name) as name, n.sort from public.content_heart_scenes s join public.content_npcs n on n.id = s.npc_id
    where s.enabled
      and (s.seq<>0 or (public.run_setting('guests',0)=1 and jsonb_typeof(s.script)='array' and s.script<>'[]'::jsonb)) and n.enabled and public.story_heart(auth.uid(),s.npc_id) and (s.kind <> 'romance' or n.romance)
  ), seen as (
    select h.* from public.player_heart_scenes h where h.player = auth.uid() and h.seen_at is not null
  ), upcoming as (
    select distinct on (l.npc_id) l.npc_id, l.seq, l.stage, l.slot from live l
    where not exists (select 1 from seen h where h.npc = l.npc_id and h.seq = l.seq)
    order by l.npc_id, l.seq
  )
  select jsonb_build_object(
    'story', public.story_on(),
    'now', floor(extract(epoch from now()) * 1000),
    'next', coalesce((select jsonb_agg(jsonb_build_object('npc', u.npc_id, 'seq', u.seq, 'need', public.heart_need(u.stage), 'slot', u.slot) order by u.npc_id) from upcoming u), '[]'::jsonb),
    'seen', coalesce((select jsonb_agg(jsonb_build_object('npc', l.npc_id, 'name', l.name, 'seq', l.seq, 'title', l.title, 'ending', l.ending) order by l.sort, l.seq)
      from seen h join live l on l.npc_id = h.npc and l.seq = h.seq), '[]'::jsonb),
    'decor', coalesce((select jsonb_agg(l.decor order by l.sort, l.seq) from seen h join live l on l.npc_id = h.npc and l.seq = h.seq where l.decor is not null), '[]'::jsonb))
  where auth.uid() is not null;
$function$;

CREATE OR REPLACE FUNCTION public.heart_scene_ready(npc text, seq integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  here text;
  want integer;
  s public.content_heart_scenes%rowtype;
  pts integer;
  again boolean := false;
  g public.content_landmark_guests%rowtype;
  first boolean := false;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select p.map into here from public.profiles p where p.id = me for update;
  -- 아직 만나지 않은 손님은 그 방에 나타나 있을 때만, 첫 이야기만 열린다. 아니면 없는 사람이다.
  select x.* into g from public.content_landmark_guests x where x.id = heart_scene_ready.npc;
  if found and public.guest_unmet(me, g.id) then
    first := true;
    if here is distinct from g.room or coalesce(heart_scene_ready.seq, 0) <> 0
      or public.guest_state(me, g) ->> 'state' is distinct from 'here' then
      raise exception 'unknown npc';
    end if;
  elsif not public.story_heart(me,heart_scene_ready.npc) or not exists (select 1 from public.content_npcs n where n.id = heart_scene_ready.npc and n.enabled) then
    raise exception 'unknown npc';
  end if;
  -- 아직 보지 않은 가장 앞 장면
  select min(c.seq) into want from public.content_heart_scenes c join public.content_npcs n on n.id = c.npc_id
    where c.npc_id = heart_scene_ready.npc and c.enabled
      and (c.seq<>0 or (public.run_setting('guests',0)=1 and jsonb_typeof(c.script)='array' and c.script<>'[]'::jsonb)) and (c.kind <> 'romance' or n.romance)
      and not exists (select 1 from public.player_heart_scenes h where h.player = me and h.npc = c.npc_id and h.seq = c.seq and h.seen_at is not null);
  if heart_scene_ready.seq is not null and (want is null or heart_scene_ready.seq <> want) then
    again := true;
    want := heart_scene_ready.seq;
  end if;
  select c.* into s from public.content_heart_scenes c join public.content_npcs n on n.id = c.npc_id
    where c.npc_id = heart_scene_ready.npc and c.seq = want and c.enabled
      and (c.seq<>0 or (public.run_setting('guests',0)=1 and jsonb_typeof(c.script)='array' and c.script<>'[]'::jsonb)) and (c.kind <> 'romance' or n.romance);
  if not found then
    raise exception 'not ready';
  end if;
  if again then
    if not exists (select 1 from public.player_heart_scenes h where h.player = me and h.npc = s.npc_id and h.seq = s.seq and h.seen_at is not null) then
      raise exception 'not ready';
    end if;
  else
    if not first and (here is null or not (here = any (public.npc_maps(s.npc_id)))) then
      raise exception 'not here';
    end if;
    select a.points into pts from public.npc_affinity a where a.player = me and a.npc = s.npc_id;
    if not first and (pts is null or pts < public.heart_need(s.stage) or (s.slot <> 'any' and s.slot <> public.heart_slot(now()))) then
      raise exception 'not ready';
    end if;
    insert into public.player_heart_scenes as h (player, npc, seq) values (me, s.npc_id, s.seq)
      on conflict on constraint player_heart_scenes_pkey do update set started_at = now();
  end if;
  return jsonb_build_object(
    'npc', s.npc_id, 'seq', s.seq, 'title', s.title, 'slot', s.slot, 'backdrop', s.backdrop, 'script', s.script, 'ending', s.ending, 'again', again,
    'join', case when s.seq = 0 then (select jsonb_build_object('id', t.id, 'name', t.name, 'level', k.grade, 'grade', k.label)
      from public.content_hero_roster r join public.content_trip_heroes t on t.id = r.hero join public.content_hero_ranks k on k.grade = r.initial where r.hero = s.npc_id) end,
    'call', case when s.npc_id='namekeeper' then public.story_call(me) end, 'flags', public.heart_flags(me),
    -- 앞 장면들에서 적어 둔 고른 말(같은 열쇠는 뒤 장면 것)
    'memory', public.story_memory(me,s.npc_id) || coalesce((select jsonb_object_agg(m.key, m.value) from (
      select distinct on (e.key) e.key, e.value from public.player_heart_scenes h, jsonb_each_text(h.picks) e
      where h.player = me and h.npc = s.npc_id and h.seq < s.seq and h.seen_at is not null order by e.key, h.seq desc) m), '{}'::jsonb),
    'cast', (select jsonb_object_agg(n.id, public.story_display(me,n.id,n.name)) from public.content_npcs n
      where n.id = s.npc_id or n.id in (select v #>> '{}' from jsonb_path_query(s.script, '$.**."누가"') v)));
end;
$function$;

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
    if not public.guest_solved(me, g) or coalesce((select p.steps from public.player_landmark_guests p where p.player = me and p.guest = g.id), 0)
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

CREATE OR REPLACE FUNCTION public.trip_rules()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'heroes', (select jsonb_object_agg(h.id, jsonb_build_object('name', h.name, 'hp', h.hp,
        'skills', (select jsonb_agg(k.id order by k.sort) from public.content_trip_skills k where k.who = h.id))) from public.content_trip_heroes h where not exists(select from public.content_hero_people c where c.hero=h.id)
        and not exists(select from public.content_hero_roster t where t.met and t.hero=h.id)),
    'crew', (select jsonb_agg(h.id order by h.sort) from public.content_trip_heroes h where h.enabled and h.id <> 'me'),
    'skills', (select jsonb_object_agg(k.id, to_jsonb(k) - 'target' - 'sort' - 'updated_at' || jsonb_build_object('to', k.target)) from public.content_trip_skills k),
    'foes', (select jsonb_object_agg(f.id, jsonb_build_object('name', f.name, 'hp', f.hp, 'start', f.starts, 'moves', f.moves) || f.traits) from public.content_trip_foes f where f.region = 'plain'),
    'packs', (select jsonb_object_agg(p.kind, p.list) from (select x.kind, jsonb_agg(to_jsonb(x.foes) order by x.sort) as list from public.content_trip_packs x where x.enabled group by x.kind) p),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'who', g.who, 'name', g.name, 'text', g.text, 'skill', g.skill, 'patch', g.patch) order by g.sort) from public.content_trip_gifts g where g.enabled),
    'steps', (select jsonb_agg(jsonb_build_object('always', to_jsonb(t.always), 'one_of', to_jsonb(t.one_of), 'early', t.early) order by t.step) from public.content_trip_steps t),
    'events', (select jsonb_agg(jsonb_build_object('id', e.id, 'hurt', e.hurt, 'heal', e.heal) order by e.sort) from public.content_trip_events e where e.enabled and e.region = 'plain'),
    'cfg', jsonb_build_object('energy', public.trip_setting('energy', 4), 'mark', public.trip_setting('mark', 150), 'weak', public.trip_setting('weak', 65),
      'rest', public.trip_setting('rest', 40), 'revive', public.trip_setting('revive', 25), 'bond', public.trip_setting('bond', 4)));
$function$;

CREATE OR REPLACE FUNCTION public.plain_pow(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with g as (select public.plain_grow(p.str, p.def, p.agi, p.luk, p.max_hp, (select max(x.level) from public.gear x where x.player = p.id)::integer) as v from public.profiles p where p.id = who),
    m as (select (g.v ->> 'atk')::integer as atk, (g.v ->> 'hp')::integer as hp from g)
  select jsonb_build_object('me', jsonb_build_object('atk', m.atk, 'hp', m.hp), 'might', (m.atk + m.hp) / 2)
    || (select jsonb_object_agg(h.id, jsonb_build_object('atk', 100 + (m.atk - 100) * q.share / 100 + q.up, 'hp', 100 + (m.hp - 100) * q.share / 100 + q.up))
      from public.content_trip_heroes h
      cross join lateral (select public.plain_setting('share', 60) as share, public.plain_setting('heart', 5)
        * coalesce((select public.npc_stage(a.points) from public.npc_affinity a where a.player = who and a.npc = h.npc), 0) as up) q
      where h.id <> 'me' and not exists(select from public.content_hero_people c where c.hero=h.id)
        and not exists(select from public.content_hero_roster t where t.met and t.hero=h.id))
    from m;
$function$;

CREATE OR REPLACE FUNCTION public.hero_list(uid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with wins as (select count(*) as n from jsonb_object_keys((public.run_book(uid,'plain')).beaten)),
 opened as materialized (
  select z.* from public.content_hero_pairs z
  join public.player_story_scenes s on s.player=uid and s.scene=z.scene and s.seen_at is not null
  where public.run_setting('pairs',0)=1 and z.enabled
 ), roster as (
  select h.hero,case when h.met then public.story_display(uid,h.hero,t.name) when c.hero is not null then public.story_display(uid,h.hero,n.name) end as person,coalesce(p.shards,0) shards,p.equipped,
   case when h.hero='me' then (select max(grade) from public.content_hero_ranks where wins.n>=wins)
   else greatest(p.grade,h.initial) end grade,coalesce(public.npc_stage(a.points),0)::int hearts
  from public.content_hero_roster h cross join wins
  join public.content_trip_heroes t on t.id=h.hero
  left join public.content_hero_people c on c.hero=h.hero
  left join public.content_npcs n on n.id=c.hero
  left join public.player_heroes p on p.player=uid and p.hero=h.hero
  left join public.npc_affinity a on a.player=uid and a.npc=t.npc
  where case when h.met then public.run_setting('guests',0)=1 and p.hero is not null
   when c.hero is null then t.enabled else public.run_setting('people',0)=1 and p.hero is not null end)
 select jsonb_object_agg(q.hero,jsonb_strip_nulls(jsonb_build_object('level',q.grade,'name',q.person,
  'grade',case when q.hero<>'me' then g.label end,'shards',q.shards,'hearts',q.hearts,
  'cost',case when q.hero<>'me' then (g.cost*(100-5*least(4,q.hearts))+99)/100 else 0 end,
  'pairs',(select jsonb_agg(jsonb_build_object('id',z.id,'name',z.name,'with',case when q.hero=z.a then z.b else z.a end) order by z.id)
    from opened z where q.hero in (z.a,z.b)),
  'learned',x.learned,'skills',coalesce(q.equipped,x.initial),'traits',x.traits,'special',x.special,
  'gauge',g.gauge,'gear',jsonb_build_object('power',0,'effects','{}'::jsonb))))
 from roster q join public.content_hero_ranks g on g.grade=q.grade
 cross join lateral (
  select array_agg(m.id order by m.pos) filter(where m.pos<=8) learned,
   array_agg(m.id order by array_position(array[1,2,4,3],m.pos)) filter(where m.pos<=4) initial,
   array_agg(m.id order by m.pos) filter(where m.act='trait') traits,
   max(m.id) filter(where m.act='special') special
  from public.content_hero_moves m where m.hero=q.hero and m.grade<=q.grade) x;
$function$;

CREATE OR REPLACE FUNCTION public.hero_scale(e jsonb, a integer, h integer)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_object_agg(k,case
 when k in ('well','plant','shield','heal','firstShield','guardShield','lowShield','extraHeal','extraShield','healShield') then to_jsonb(((v::text)::int*h+50)/100)
 when k in ('bell','shell','hide','layer','dmg','counter','summon','boost','vs_burn','lowDamage','firstBoost','extraBoost','weakDamage','attackDamage','extraSummon','vsFire',
 'tide','slowTide','single','delayDamage','breakDmg','skillDmg','extraCounter')
 then to_jsonb(((v::text)::int*a+50)/100)
 when k='form' then public.hero_scale(v,a,h)
 when k in ('burn','extraBurn') then to_jsonb(((v::text)::int*((100+a)/2)+50)/100)
 else v end),'{}') from jsonb_each(e) x(k,v)
$function$;

CREATE OR REPLACE FUNCTION public.hero_rules(r jsonb, loadout jsonb, pow jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
 pair jsonb:=pow->'pair'; owner_id text:=pair#>>'{who,0}'; pct int:=(pair->>'pct')::int;
 heroes jsonb:=r->'heroes'; moves jsonb:='{}'; acts jsonb:='{}'; gifts jsonb[]:='{}'; traits jsonb;
 -- 갈래가 있는 기술은 원래 큰 강화만 남겨 두고, 갈래 둘과 각각의 큰 강화를 더한다.
 branches jsonb[]:='{}'; branched text[]:='{}'; branch jsonb;
 m record; a int; h int; e jsonb; p jsonb; g jsonb; fine boolean; t text;
 empty_move jsonb:='{"dmg":0,"hits":1,"brk":0,"burn":0,"mark":0,"weak":0,"vs_burn":0,"heal":0,"shield":0,"boost":0,"energy":0,"cover":0,"big":0}';
begin
 -- 옛 모험의 여섯 명에 출발할 때 고정한 동료만 합친다.
 select heroes||coalesce(jsonb_object_agg(t.id,jsonb_build_object('hp',(t.hp*(pow->t.id->>'hp')::int+50)/100)),'{}')
 into heroes from public.content_hero_roster c join public.content_trip_heroes t on t.id=c.hero
 where loadout ? c.hero and (c.met or exists(select from public.content_hero_people p where p.hero=c.hero));
 for m in select x.*,loadout->x.hero as crew from public.content_hero_moves x where
  loadout->x.hero->'skills' ? x.id or loadout->x.hero->>'special'=x.id or loadout->x.hero->'traits' ? x.id order by x.hero,x.pos loop
  a:=(pow->m.hero->>'atk')::int; h:=(pow->m.hero->>'hp')::int;
  if m.act='trait' then
   traits:=coalesce(heroes->m.hero->'perks','{}')||public.hero_scale(m.effect,a,h);
   heroes:=jsonb_set(heroes,array[m.hero],heroes->m.hero||(m.crew-'pairs'-'learned'-'shards'-'cost'-'hearts')||jsonb_build_object('perks',traits));
   continue;
  end if;
  e:=case when r->'skills' ? m.id then r->'skills'->m.id else empty_move||public.hero_scale(m.effect||
    case when m.act='special' and m.crew->>'level'='5' then m.fine else '{}' end,a,h) end;
  moves:=moves||jsonb_build_object(m.id,e||jsonb_build_object('id',m.id,'who',m.hero,'name',m.name));
  acts:=acts||jsonb_build_object(m.id,case when m.act='special' then 'skill' else m.act end);
  if m.forks is not null and (pow->>'forks'='2'
    or (pow->>'forks'='1' and m.hero in ('me','smith','doctor','explorer','chef','barista','stargazer'))) then
   branched:=array_append(branched,m.id);
   for branch in select value from jsonb_array_elements(m.forks) loop
    foreach fine in array array[false,true] loop
     p:=branch->'patch';
     if fine then p:=p||(branch->'fine'); end if;
     branches:=array_append(branches,jsonb_build_object(
      'id',case when fine then 'r_' else 'u_' end||(branch->>'id'),
      'fork',branch->>'id','sign',branch->>'sign','who',m.hero,'skill',m.id,
      'name',branch->>'name','text',branch->>'text','fine',fine,'patch',public.hero_scale(p,a,h)));
    end loop;
   end loop;
  end if;
  if m.normal is null then continue; end if;
  foreach fine in array array[false,true] loop
   if not fine and m.id=any(branched) then continue; end if;
   p:=public.hero_scale(case when fine then m.fine else m.normal end,a,h);
   select string_agg(case key when 'counter' then '반격' when 'boost' then '다음 공격' when 'shield' then '방패'
    when 'plant' then '심기' when 'hide' then '숨기' when 'echo' then '되비침' when 'bell' then '종' when 'shell' then '포격' when 'well' then '우물' when 'heal' then '회복' when 'burn' then '불' when 'summon' then '부르기' else '피해' end||' '||value,', ' order by key)
    into t from jsonb_each_text(p) where key<>'form';
   gifts:=array_append(gifts,jsonb_build_object('id',case when fine then 'r_' else 'u_' end||m.id,
    'who',m.hero,'name',m.name,'skill',m.id,'text',t,'fine',fine,'patch',p));
  end loop;
 end loop;
 select coalesce(jsonb_agg(x.v order by x.i),'[]') into g from jsonb_array_elements(r->'gifts') with ordinality x(v,i)
 where x.v->>'skill' is null or (moves ? (x.v->>'skill')
  and (x.v->>'skill'<>all(branched) or (x.v->>'fine')::boolean));
 if pair is not null then
  -- 장비와 도시락은 다른 기술처럼 첫 사람에게 한 번만 적용한다.
  a:=(pow->owner_id->>'atk')::int; h:=(pow->owner_id->>'hp')::int;
  select jsonb_object_agg(key,case when key in ('dmg','counter','shield','heal','boost')
    then to_jsonb(((value::text)::int*pct+50)/100) else value end)
    into e from jsonb_each(public.hero_scale(pair->'effect',a,h));
  pair:=pair-'effect'-'pct';
  moves:=moves||jsonb_build_object(pair->>'id',empty_move||e||(pair-'who'-'need')
    ||jsonb_build_object('who',owner_id,'pair',1,'special',1,'big',1,'cost',0));
  acts:=acts||jsonb_build_object(pair->>'id','skill');
  r:=r||jsonb_build_object('pair',pair);
 end if;
 return r||jsonb_build_object('heroes',heroes,
   'crew',(select jsonb_agg(t.id order by t.sort) from public.content_trip_heroes t where t.id<>'me' and loadout ? t.id),
   'skills',moves,'acts',acts,'gifts',g||to_jsonb(gifts)||to_jsonb(branches));
end $function$;

CREATE OR REPLACE FUNCTION public.run_open()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  p public.player_runs%rowtype;
  book public.player_plains;
  lands jsonb;
  land text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.run_setting('on', 0) < 1 then
    return null;
  end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  perform public.people_sync(me);
  -- 하던 판, 없으면 끝 화면을 아직 닫지 않은 마지막 판
  select * into p from public.player_runs x where x.player = me order by (x.status = 'on') desc, x.created_at desc limit 1;
  if p.status = 'quit' or p.seen or p.road is null then p := null; end if;
  book := public.run_book(me, coalesce(p.land, 'plain'));
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'open', public.plain_is_open(book, g.id), 'beaten', book.beaten ? g.id) order by g.sort), '[]'),
      coalesce(p.land, (array_agg(g.id order by g.sort))[1], 'plain')
    into lands, land from public.content_plain_regions g where g.enabled and g.run;
  return jsonb_build_object('run', case when p.id is not null then public.run_view(p) end, 'lands', lands,
    'rules', public.run_rules(coalesce(p.pow, public.plain_pow(me)), land, public.run_pack_node(p)),
    'words', jsonb_build_object('tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h where h.enabled or p.pow->'loadout' ? h.id
      or exists (select from public.player_heroes b join public.content_hero_roster c using(hero)
        where b.player=me and b.hero=h.id and public.run_setting(case when c.met then 'guests' else 'people' end,0)=1)), 'events', '{}'::jsonb, 'tales', '{}'::jsonb,
      'lines', public.run_lines(me,land)),
    'now', public.plain_ms());
end;
$function$;

CREATE OR REPLACE FUNCTION public.trip_stars(r jsonb, gifts text[], ups text[], bound text[], energy integer, n integer)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  with t as materialized (
    select h.id as w, array_position(array['attack', 'skill', 'guard'], r -> 'acts' ->> k.id) - 1 as a, (r -> 'skills' -> k.id ->> 'energy')::integer as g,
      greatest(0, coalesce((select (x.v -> 'patch' ->> 'cost')::integer from jsonb_array_elements(r -> 'gifts') as x (v) where x.v ->> 'skill' = k.id and x.v -> 'patch' ? 'cost' and x.v ->> 'id' = any (gifts)
        order by array_position(gifts, x.v ->> 'id') desc limit 1), (r -> 'skills' -> k.id ->> 'cost')::integer) + case when h.id = any (bound) then 1 else 0 end
        - case when r->'turn_fx'->h.id ? 'bird' then 1 else 0 end) as c
    from unnest(ups) as h (id), jsonb_array_elements_text(r -> 'heroes' -> h.id -> 'skills') as k (id)
  ), can as (
    select x.a as code from t x where n = 1 and x.c <= energy
    union select x.a * 3 + y.a from t x join t y on y.w <> x.w where n = 2 and x.a <> y.a and x.c <= energy and y.c <= energy - x.c + x.g
    union select x.a * 9 + y.a * 3 + z.a from t x join t y on y.w <> x.w join t z on z.w <> x.w and z.w <> y.w
      where n = 3 and not (x.a = y.a and y.a = z.a) and x.c <= energy and y.c <= energy - x.c + x.g and z.c <= energy - x.c + x.g - y.c + y.g
  )
  select coalesce(array_agg((select string_agg((array['attack', 'skill', 'guard'])[1 + q.code / (3 ^ (n - d))::integer % 3], ',' order by d) from generate_series(1, n) as d) order by q.code), '{}') from can q;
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
  e_stamp integer[]; e_kind text[]; e_hp integer[]; e_max integer[]; e_sh integer[]; e_burn integer[]; e_mark boolean[]; e_weak integer[]; e_up integer[];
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
  pair_need int := (r#>>'{pair,need}')::int;
  pair_meter int := coalesce((s#>>'{fight,pair}')::int,0);
  partner int;
  was_dealt int;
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
  meal jsonb;
  kit jsonb := r->'gear'; equip jsonb; item_fx jsonb; branch text; turns_used int;
  ready boolean; old_breaks int; killed boolean; spread boolean; idx int; amount int; other int;
  recalled integer;
  trait jsonb; hero jsonb; effect jsonb; gauge int;
  drained int; heal_now int; overflow_hp int; counters int[]; z int;
  pick text; w text[]; head text; a text; b text;
  k jsonb; m jsonb; me integer; early integer;
  -- 한 번 더 움직이는 중인지, 다른 모습으로 쓰는지, 과녁이 있는지
  encore boolean; guise boolean; aimed boolean;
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
        , array_agg((x.v->>'stamp')::int order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken, e_under, e_droop, e_thorn, e_air, e_fell, e_crust, e_veil, e_whole, e_born, e_glow, e_wet, e_charge, e_open, e_was, e_did, e_stamp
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
      if k ? 'form' then k := (case when fx -> h_id[me] ? 'guise' then k || (k -> 'form') else k end) - 'form'; end if;
      -- 되비침: 앞 사람의 기술(강화와 쓴 모습까지)을 백분율로
      if k ? 'echo' and fx -> h_id[me] ? 'mirror' then
        effect := fx -> h_id[me];
        m := r -> 'skills' -> (effect ->> 'mirror');
        select m || coalesce(jsonb_object_agg(e.key, e.value order by array_position(gifts, g ->> 'id')), '{}') into m
          from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e where g ->> 'skill' = effect ->> 'mirror' and g ->> 'id' = any (gifts);
        if effect ? 'facet' then m := m || coalesce(m -> 'form', '{}'); end if;
        select jsonb_object_agg(e.key, case when e.key in ('dmg', 'shield', 'heal', 'boost', 'counter', 'summon', 'burn') and (e.value #>> '{}')::integer <> 0
          then to_jsonb(greatest(1, ((e.value #>> '{}')::integer * (k ->> 'echo')::integer + 50) / 100)) else e.value end) into m
          from jsonb_each(m - array['form', 'again', 'bell', 'shell', 'well', 'recall', 'layer']) e;
        k := m || jsonb_build_object('id', k -> 'id', 'who', k -> 'who', 'name', k -> 'name', 'cost', k -> 'cost', 'big', k -> 'big', 'echo', k -> 'echo');
      end if;
      k_cost := (k ->> 'cost')::integer + case when h_bind[me] then 1 else 0 end + case when h_sunk[me] then c_sand else 0 end;
      hero := r -> 'heroes' -> h_id[me];
      trait := hero -> 'perks';
      effect := fx -> h_id[me];
      gauge := (hero ->> 'gauge')::int;
      partner := null;
      if k ? 'pair' then
        partner := array_position(h_id,r#>>'{pair,who,1}');
        if partner is null or a is distinct from r#>>'{pair,id}' or pair_meter<pair_need
           or h_hp[partner]<=0 or h_act[partner] then raise exception 'bad pair'; end if;
        k_cost := 0;
      elsif k ? 'special' then
        if coalesce((effect ->> 'gauge')::int,0) < gauge then raise exception 'not charged'; end if;
        k_cost := 0;
      end if;
      if effect ? 'bird' and not k ? 'special' then
        k_cost:=greatest(0,k_cost-1);
        effect:=effect-'bird';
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
      equip:=kit->h_id[me]; killed:=false; spread:=false; old_breaks:=breaks;
      if kit is not null then
        branch:=r->'acts'->>a;
        effect:=effect||jsonb_build_object('branch',branch);
        if k_dmg>0 then
          for idx in 1..3 loop fx:=fx#-array[h_id[idx],'lastHit']; end loop;
          effect:=effect||'{"lastHit":1}'::jsonb;
        end if;
      end if;
      if trait is not null then
        if k_dmg > 0 then
          if h_hp[me]*2 <= h_max[me] then k_dmg:=k_dmg+coalesce((trait->>'lowDamage')::int,0); end if;
          if r->'acts'->>a='attack' then k_dmg:=k_dmg+coalesce((trait->>'attackDamage')::int,0); end if;
          k_vs:=k_vs+coalesce((trait->>'vsFire')::int,0);
          if trait ? 'lead' and not (h_act[1] or h_act[2] or h_act[3]) then k_brk:=k_brk+(trait->>'lead')::int; end if;
          if k_brk>0 then k_dmg:=k_dmg+coalesce((trait->>'breakDmg')::int,0); end if;
          if k ? 'delay' then k_dmg:=k_dmg+coalesce((trait->>'delayDamage')::int,0); end if;
          if k_to='foe' then k_dmg:=k_dmg+coalesce((trait->>'single')::int,0); end if;
          if r->'acts'->>a='skill' then k_dmg:=k_dmg+coalesce((trait->>'skillDmg')::int,0); end if;
          k_dmg:=k_dmg+least(2,f_turn-1)*coalesce((trait->>'tide')::int,0)
            +least(2,(f_turn-1)/2)*coalesce((trait->>'slowTide')::int,0);
        end if;
        if k_burn>0 then k_burn:=k_burn+coalesce((trait->>'extraBurn')::int,0); end if;
        if k_boost>0 then k_boost:=k_boost+coalesce((trait->>'extraBoost')::int,0); end if;
        if k ? 'drain' then k:=k||jsonb_build_object('drain',(k->>'drain')::int+coalesce((trait->>'extraDrain')::int,0)); end if;
        if k_shield>0 then k_shield:=k_shield+coalesce((trait->>'extraShield')::int,0); end if;
        if k_heal>0 then
          k_heal:=k_heal+coalesce((trait->>'extraHeal')::int,0);
          k_shield:=k_shield+coalesce((trait->>'healShield')::int,0);
        end if;
        if r->'acts'->>a='guard' then
          k_shield:=k_shield+coalesce((trait->>'guardShield')::int,0);
          if h_hp[me]*2<=h_max[me] then k_shield:=k_shield+coalesce((trait->>'lowShield')::int,0); end if;
        end if;
        if k ? 'convert' then
          k_dmg:=k_dmg+least(h_sh[me],h_max[me]*(k->>'convert')::int/100);
          h_sh[me]:=0;
        end if;
        if k ? 'bite' then
          seed := seed * 48271 % 2147483647;
          k_hits:=1+seed%4;
        end if;
        if k ? 'layer' then
          amount:=case when effect->>'photo'=a then least(2,(effect->>'layer')::int+1) else 0 end;
          k_dmg:=k_dmg+amount*(k->>'layer')::int;
          effect:=effect||jsonb_build_object('photo',a,'layer',amount);
        elsif effect ? 'photo' then effect:=effect-'photo'-'layer';
        end if;
        if k_dmg>0 and effect ? 'ambush' then
          k_dmg:=k_dmg+(effect->>'ambush')::int;
          effect:=effect-'ambush';
        end if;
        if k ? 'hide' then effect:=effect||jsonb_build_object('hidden',1,'ambush',k->'hide'); end if;
        if partner is null and gauge>0 and (k ? 'special' or not effect ? 'encore') then effect:=effect||jsonb_build_object('gauge',case when k ? 'special' then 0 else least(gauge,coalesce((effect->>'gauge')::int,0)+1) end); end if;
        if k ? 'counter' then effect:=effect||jsonb_build_object('counter',(k->>'counter')::int+coalesce((trait->>'extraCounter')::int,0)); end if;
        if k ? 'taunt' then effect:=effect||'{"taunt":1}'::jsonb; end if;
        if k ? 'summon' then effect:=effect||jsonb_build_object('remaining',2,'summon',(k->>'summon')::int+coalesce((trait->>'extraSummon')::int,0)); end if;
        if equip is not null then
          if partner is null and k ? 'special' and (equip#>>'{charge,wide}')::boolean and not effect ? 'charged'
             and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'recharged') then
            effect:=effect||'{"charged":1,"recharged":1,"gauge":1}'::jsonb;
          end if;
          if k_dmg>0 then
            if equip ? 'lead' and h_act[1]::int+h_act[2]::int+h_act[3]::int <= (equip#>>'{lead,wide}')::boolean::int then
              k_brk:=k_brk+1;
            end if;
            if equip ? 'tide' then
              turns_used:=least(2,(f_turn-1)/case when (equip#>>'{tide,wide}')::boolean then 1 else 2 end);
              k_dmg:=k_dmg+turns_used*(equip#>>'{tide,n}')::int;
            end if;
            if branch='attack' then k_dmg:=k_dmg+coalesce((equip#>>'{attackDamage,n}')::int,0); end if;
            if branch='skill' then k_dmg:=k_dmg+coalesce((equip#>>'{skillDmg,n}')::int,0); end if;
            if k_to='foe' then k_dmg:=k_dmg+coalesce((equip#>>'{single,n}')::int,0); end if;
            if k_brk>0 then k_dmg:=k_dmg+coalesce((equip#>>'{breakDmg,n}')::int,0); end if;
            if k ? 'delay' then k_dmg:=k_dmg+coalesce((equip#>>'{delay,n}')::int,0); end if;
            if h_hp[me]*2<=h_max[me] then k_dmg:=k_dmg+coalesce((equip#>>'{lowDamage,n}')::int,0); end if;
            k_vs:=k_vs+coalesce((equip#>>'{vsFire,n}')::int,0);
          end if;
          if k ? 'counter' then effect:=effect||jsonb_build_object('counter',(effect->>'counter')::int+coalesce((equip#>>'{counter,n}')::int,0)); end if;
          if k ? 'summon' then effect:=effect||jsonb_build_object('summon',(effect->>'summon')::int+coalesce((equip#>>'{summon,n}')::int,0)); end if;
          if k ? 'drain' then k:=k||jsonb_build_object('drain',(k->>'drain')::int+coalesce((equip#>>'{drain,n}')::int,0)); end if;
          if k_boost>0 then k_boost:=k_boost+coalesce((equip#>>'{extraBoost,n}')::int,0); end if;
          if k_burn>0 then k_burn:=k_burn+coalesce((equip#>>'{extraBurn,n}')::int,0); end if;
          if k_heal>0 then k_heal:=k_heal+coalesce((equip#>>'{heal,n}')::int,0); end if;
          if k_shield>0 then k_shield:=k_shield+coalesce((equip#>>'{shield,n}')::int,0); end if;
          if branch='guard' then
            k_shield:=k_shield+coalesce((equip#>>'{guardShield,n}')::int,0);
            if h_hp[me]*2<=h_max[me] then k_shield:=k_shield+coalesce((equip#>>'{lowShield,n}')::int,0); end if;
          end if;
        end if;
        fx:=jsonb_set(fx,array[h_id[me]],effect);
      end if;
      -- 한 번 더 움직인 것은 두 사람의 칸도 제 필살기의 칸도 채우지 않는다
      encore := false; guise := false; aimed := false;
      if fx is not null then
        encore := fx -> h_id[me] ? 'encore';
        guise := fx -> h_id[me] ? 'guise';
        aimed := fx -> h_id[1] ? 'aim' or fx -> h_id[2] ? 'aim' or fx -> h_id[3] ? 'aim';
        if encore then fx := fx #- array[h_id[me], 'encore']; end if;
        if trait ? 'guise' then
          fx := case when guise then fx #- array[h_id[me], 'guise'] else jsonb_set(fx, array[h_id[me], 'guise'], '1') end;
        end if;
      end if;
      meal:=r->'lunch'->h_id[me];
      if meal is not null then
        k_dmg:=k_dmg+(k_dmg*(meal->>'dmg')::int+5000)/10000;
        k_shield:=k_shield+(k_shield*(meal->>'shield')::int+5000)/10000;
      end if;
      energy := energy + (k ->> 'energy')::integer - k_cost;
      h_act[me] := true;
      h_bind[me] := false;
      h_sunk[me] := false;
      if partner is not null then
        pair_meter:=0;
        h_act[partner]:=true;
        h_bind[partner]:=false;
        h_sunk[partner]:=false;
        was_dealt:=h_dealt[me];
      elsif pair_need is not null and not encore and r#>'{pair,who}' ? h_id[me] then
        pair_meter:=least(pair_need,pair_meter+1);
      end if;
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
          if e_weak[i]>0 then n:=n+coalesce((equip#>>'{weakDamage,n}')::int,0); end if;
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
          if aimed then
            for p in 1..3 loop
              if (fx #>> array[h_id[p], 'aim'])::integer = i - 1 then
                fx := jsonb_set(fx, array[h_id[p], 'rounds'], to_jsonb(least(5, (fx #>> array[h_id[p], 'rounds'])::integer + 1)));
              end if;
            end loop;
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
          if e_hp[i]<=0 then
            killed:=true;
            if equip ? 'spread' and not spread and (e_burn[i]>0 or (equip#>>'{spread,wide}')::boolean) then
              for idx in 1..cardinality(e_hp) loop
                continue when e_hp[idx]<=0 or e_wet[idx]>0;
                e_burn[idx]:=e_burn[idx]+greatest(1,least(e_burn[i],(equip#>>'{spread,n}')::int));
                spread:=true;
                exit;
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
          if k ? 'stamp' then
            e_stamp[i]:=coalesce(e_stamp[i],0)+1;
            if e_stamp[i]=3 then e_sh[i]:=0; end if;
          end if;
          if equip ? 'hush' and e_weak[i]>0 and not e_broken[i] and not fx ? ((i-1)::text)
             and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
            amount:=coalesce((fx->h_id[me]->>'muted')::int,0);
            if amount<= (equip#>>'{hush,wide}')::boolean::int then
              fx:=jsonb_set(fx,array[h_id[me],'muted'],to_jsonb(amount+1))||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
            end if;
          end if;
          if k ? 'delay' and not e_broken[i] and not coalesce(fx->((i-1)::text) ? 'waited',false)
             and (partner is not null or r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit') then
            fx:=fx||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
          end if;
        end loop;
      end if;
      if partner is not null and c_brand>0 then
        amount:=(h_dealt[me]-was_dealt)/2;
        h_dealt[partner]:=h_dealt[partner]+amount;
        h_dealt[me]:=h_dealt[me]-amount;
      end if;
      -- 덧그린 몫은 끊기나 메아리에 더하지 않는다.
      if k ? 'trace' and effect ? 'sketch' and e_hp[targets[1]]>0 then
        i:=targets[1];
        n:=((effect->>'sketch')::int*(k->>'trace')::int+50)/100;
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
      if fx is not null then
        for p in 1..3 loop
          if r->'heroes'->h_id[p]->'perks' ? 'sketch' then
            fx:=case when base>0 and p<>me then jsonb_set(fx,array[h_id[p],'sketch'],to_jsonb(base*k_hits))
              else fx#-array[h_id[p],'sketch'] end;
          end if;
          -- 되비침이 비출 기술
          if p<>me and not k ? 'special' and not k ? 'echo' and r->'heroes'->h_id[p]->'perks' ? 'mirror' then
            effect:=(fx->h_id[p])-'facet'||jsonb_build_object('mirror',a);
            fx:=jsonb_set(fx,array[h_id[p]],case when guise then effect||'{"facet":1}' else effect end);
          end if;
        end loop;
        -- 달린 종이 한 층(종을 다시 다는 기술이면 두 층) 울린다. 다섯째에 큰 종이 울린다
        for idx in 1..3 loop
          effect:=fx->h_id[idx];
          continue when not effect ? 'bell';
          amount:=(effect->>'bell')::int+case when idx=me and k ? 'bell' then 2 else 1 end;
          if idx=me and k ? 'bell' then effect:=effect||jsonb_build_object('toll',greatest((effect->>'toll')::int,(k->>'bell')::int)); end if;
          fx:=jsonb_set(fx,array[h_id[idx]],effect||jsonb_build_object('bell',case when amount>=5 then 0 else amount end));
          continue when amount<5;
          for i in 1..cardinality(e_hp) loop
            continue when e_hp[i]<=0;
            n:=(effect->>'toll')::int;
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
            continue when e_hp[i]<=0;
            e_weak[i]:=greatest(e_weak[i],1);
            if not e_broken[i] and not coalesce(fx->((i-1)::text) ? 'waited',false) and r->'foes'->e_kind[i]->'moves'->e_move[i]->>'t'='hit' then
              fx:=fx||jsonb_build_object((i-1)::text,'{"delay":1}'::jsonb);
            end if;
          end loop;
        end loop;
        -- 종을 달고, 과녁을 그리고, 우물을 판다
        if k ? 'bell' or k ? 'shell' or k ? 'well' then
          effect:=fx->h_id[me];
          if k ? 'bell' then effect:='{"bell":0}'::jsonb||effect||jsonb_build_object('toll',greatest(coalesce((effect->>'toll')::int,0),(k->>'bell')::int)); end if;
          if k ? 'shell' then effect:='{"rounds":1}'::jsonb||effect||jsonb_build_object('aim',targets[1]-1,'shell',greatest(coalesce((effect->>'shell')::int,0),(k->>'shell')::int)); end if;
          if k ? 'well' then effect:=effect||jsonb_build_object('well',3,'spring',greatest(coalesce((effect->>'spring')::int,0),(k->>'well')::int)); end if;
          fx:=jsonb_set(fx,array[h_id[me]],effect);
        end if;
        effect:=fx->h_id[me];
      end if;
      recalled:=0;
      if k ? 'recall' and not effect ? 'recalled' then
        for p in 1..3 loop
          if h_hp[p]=0 then
            recalled:=p;
            h_act[p]:=true;
            fx:=jsonb_set(fx,array[h_id[me],'recalled'],'1');
            exit;
          end if;
        end loop;
      end if;
      friends := case k_to when 'ally' then array[array_position(h_id, b)] when 'allies' then array[1, 2, 3] else array[me] end;
      foreach p in array friends loop
        continue when h_hp[p]<=0 and p<>recalled;
        if k ? 'plant' then
          fx:=jsonb_set(fx,array[h_id[p],'plant'],to_jsonb(coalesce((fx->h_id[p]->>'plant')::int,0)+(k->>'plant')::int));
        end if;
        if k ? 'bird' then fx:=jsonb_set(fx,array[h_id[p],'bird'],'1'::jsonb); end if;
        if partner is not null and k ? 'counter' then
          fx:=jsonb_set(fx,array[h_id[p],'counter'],effect->'counter');
        end if;
        if k ? 'again' and p<>me and h_act[p] then
          h_act[p]:=false;
          fx:=jsonb_set(fx,array[h_id[p],'encore'],'1');
        end if;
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
        if k_heal>0 then
          h_po[p]:=h_po[p]/2; h_bind[p]:=false;
          if trait ? 'clearSap' then h_bo[p]:=greatest(0,h_bo[p]); end if;
          if trait ? 'clearWet' then h_wet[p]:=0; end if;
          if trait ? 'clearSand' then h_sunk[p]:=false; end if;
        end if;
        h_bo[p] := h_bo[p] + k_boost;
      end loop;
      if (k ->> 'cover')::integer = 1 then
        cover := h_id[me];
        if f_bolt is not null then f_held := true; end if;
      end if;
      if equip ? 'harvest' and (killed or ((equip#>>'{harvest,wide}')::boolean and breaks>old_breaks))
         and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'harvested') then
        fx:=jsonb_set(fx,array[h_id[me],'harvested'],'1'::jsonb);
        energy:=energy+1;
      end if;
      if equip ? 'rod' and f_bolt is not null and (f_bolt=h_id[me] or (equip#>>'{rod,wide}')::boolean) then f_held:=true; end if;
      if equip ? 'purify' and branch='guard' then
        for p in 1..3 loop
          continue when h_hp[p]<=0 or (h_po[p]=0 and not h_bind[p]);
          h_po[p]:=h_po[p]/2; h_bind[p]:=false;
          exit when not (equip#>>'{purify,wide}')::boolean;
        end loop;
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
      -- 한 번 더 움직이지 않고 마쳤으면 이미 움직인 사람이다
      if fx is not null then
        for p in 1..3 loop
          if fx->h_id[p] ? 'encore' then
            h_act[p]:=true;
            fx:=fx#-array[h_id[p],'encore'];
          end if;
        end loop;
      end if;
      if kit is not null then
        select count(distinct fx->who->>'branch') into turns_used from unnest(h_id) who;
        for p in 1..3 loop
          continue when h_hp[p]<=0;
          equip:=kit->h_id[p]; effect:=fx->h_id[p];
          if equip ? 'trio' and effect ? 'branch' and turns_used>=3-(equip#>>'{trio,wide}')::boolean::int then
            h_bo[p]:=h_bo[p]+(equip#>>'{trio,n}')::int;
          end if;
          if equip ? 'echo' and effect ? 'lastHit' and ((equip#>>'{echo,wide}')::boolean or
             (h_act[1] or h_hp[1]<=0) and (h_act[2] or h_hp[2]<=0) and (h_act[3] or h_hp[3]<=0)) then
            select g.idx into i from generate_subscripts(e_hp,1) g(idx) where e_hp[g.idx]>0 and not e_under[g.idx] order by g.idx limit 1;
            continue when i is null;
            n:=(equip#>>'{echo,n}')::int;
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
        end loop;
      end if;
      if fx is not null then
        for p in 1..3 loop
          effect:=fx->h_id[p];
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
        if e_stamp[i]=3 then
          e_stamp[i]:=null;
          if not e_broken[i] and not coalesce(e_full[i],false) and not coalesce(fx->((i-1)::text) ? 'delay',false) then
            e_did[i]:=-1; e_turn[i]:=e_turn[i]-1; continue;
          end if;
        end if;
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
            e_stamp[x] := null; e_sh[x] := 0; e_burn[x] := 0; e_mark[x] := false; e_weak[x] := 0; e_up[x] := 0; e_broken[x] := false;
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
            -- 대신 맞을 사람이 없으면 살아 있는 도발자 중 일행 앞사람부터 본다.
            if coalesce(h_hp[x],0)<=0 and fx is not null then
              for z in 1..3 loop
                if h_hp[z]>0 and fx->h_id[z] ? 'taunt' then x:=z; exit; end if;
              end loop;
            end if;
            if x is null or h_hp[x] <= 0 then x := array_position(h_id, e_at[i]); end if;
            friends := array_fill(x, array[swings]);
          end if;
          h_was := h_hp[1] + h_hp[2] + h_hp[3];
          counters:='{}';
          foreach p in array friends loop
            if m->>'t' not in ('all','verdict') and (h_hp[p]<=0 or fx->h_id[p] ? 'hidden') then
              p:=null;
              for z in 1..3 loop
                if h_hp[z]>0 and not coalesce(fx->h_id[z] ? 'hidden',false) then p:=z; exit; end if;
              end loop;
              exit when p is null;
            elsif h_hp[p] <= 0 then
              p := case when h_hp[1] > 0 then 1 when h_hp[2] > 0 then 2 when h_hp[3] > 0 then 3 end;
              exit when p is null;
            end if;
            equip:=kit->h_id[p];
            ready:=kit is not null and not again and m->>'t' in ('hit','all')
              and not exists(select 1 from unnest(h_id) members(person_id) where fx->person_id ? 'protected');
            if ready and equip ? 'dodge' and (m->>'t'='hit' or (equip#>>'{dodge,wide}')::boolean) then
              fx:=jsonb_set(fx,array[h_id[p],'protected'],'1'::jsonb);
              continue;
            end if;
            if fx->h_id[p] ? 'counter' and p<>all(counters) then counters:=counters||p; end if;
            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
            if ready and blow>=h_hp[p]+h_sh[p] then
              for idx in 1..3 loop
                item_fx:=kit->h_id[idx]->'rescue';
                continue when idx=p or h_hp[idx]<=0 or item_fx is null;
                continue when m->>'t'<>'hit' and not (item_fx->>'wide')::boolean;
                fx:=jsonb_set(fx,array[h_id[idx],'protected'],'1'::jsonb);
                blow:=h_hp[p]+h_sh[p]-1;
                exit;
              end loop;
            end if;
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
            if h_hp[p]>0 and equip ? 'revenge' then
              amount:=coalesce((fx->h_id[p]->>'returned')::int,0);
              if amount<=(equip#>>'{revenge,wide}')::boolean::int then
                fx:=jsonb_set(fx,array[h_id[p],'returned'],to_jsonb(amount+1));
                h_bo[p]:=h_bo[p]+(equip#>>'{revenge,n}')::int;
              end if;
            end if;
          end loop;
          if m ->> 't' in ('hit', 'big', 'all', 'drink') then e_rage[i] := false; end if;
          if c_sip > 0 and not again and m ->> 't' in ('hit', 'big', 'all', 'drink') then
            amount:=least(e_max[i]-e_hp[i],((h_was-h_hp[1]-h_hp[2]-h_hp[3])
              * case when m->>'t'='drink' then c_drink else c_sip end+50)/100);
            if exists(select 1 from generate_series(1,3) j(slot) where h_hp[j.slot]>0
                and r->'heroes'->h_id[j.slot]->'perks' ? 'reclaim') then amount:=amount/2; end if;
            e_hp[i]:=e_hp[i]+amount;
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
        -- 우리 차례가 오기 바로 전에 포탄이 떨어진다. 노린 적이 쓰러졌으면 가장 앞의 적에게
        if begins and fx is not null then
          for p in 1..3 loop
            effect:=fx->h_id[p];
            continue when not effect ? 'aim';
            fx:=jsonb_set(fx,array[h_id[p]],effect-'aim'-'rounds'-'shell');
            continue when h_hp[p]<=0;
            for j in 1..(effect->>'rounds')::int loop
              i:=(effect->>'aim')::int+1;
              if e_hp[i]<=0 then select g.idx into i from generate_subscripts(e_hp,1) g(idx) where e_hp[g.idx]>0 order by g.idx limit 1; end if;
              exit when i is null;
              n:=(effect->>'shell')::int;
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
          end loop;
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
      phase := 'fight'; pair_meter:=0; f_kind := starting; f_turn := 0; energy := 0; cover := null;
      n := cardinality(e_kind);
      e_hp := '{}'; e_turn := '{}'; e_stamp := '{}';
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
            equip:=kit->h_id[p];
            if equip is not null then
              h_sh[p]:=h_sh[p]+coalesce((equip#>>'{firstShield,n}')::int,0);
              h_bo[p]:=h_bo[p]+coalesce((equip#>>'{firstBoost,n}')::int,0);
              if equip ? 'charge' and (r->'heroes'->h_id[p]->>'gauge')::int>0 then
                fx:=jsonb_set(fx,array[h_id[p],'gauge'],'1'::jsonb);
              end if;
            end if;
          else
            effect:=(fx->h_id[p])-'counter'-'taunt'-'branch'-'lastHit'-'returned'-'harvested'-'recharged'-'sketch'-'mirror'-'facet';
            if h_hp[p]>0 and effect ? 'plant' then
              h_hp[p]:=least(h_max[p],h_hp[p]+(effect->>'plant')::int);
            end if;
            if h_hp[p]<=0 or not h_act[p] then effect:=effect-'photo'-'layer'; end if;
            if h_hp[p]<=0 then effect:=effect-'ambush'-'bird'-'bell'-'toll'-'well'-'spring'-'guise'; end if;
            fx:=jsonb_set(fx,array[h_id[p]],effect-'hidden'-'plant');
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
          names := public.trip_stars(case when fx is null then r else r||jsonb_build_object('turn_fx',fx) end, gifts, array(select h_id[g.i] from unnest(live) as g (i)), array(select h_id[g.i] from unnest(live) as g (i) where h_bind[g.i]), energy, n);
          if olds is not null and exists (select 1 from unnest(names) as g (v) where g.v <> array_to_string(olds, ',')) then names := array_remove(names, array_to_string(olds, ',')); end if;
          if cardinality(names) > 0 then
            seed := seed * 48271 % 2147483647;
            f_stars := string_to_array(names[1 + seed % cardinality(names)], ',');
            exit;
          end if;
          n := n - 1;
        end loop;
      end if;
      -- 우물
      if f_turn > 1 and fx is not null then
        for i in 1..3 loop
          effect := fx -> h_id[i];
          continue when not effect ? 'well';
          energy := energy + 1;
          for p in 1..3 loop
            if h_hp[p] > 0 then h_hp[p] := least(h_max[p], h_hp[p] + (effect ->> 'spring')::integer); end if;
          end loop;
          n := (effect ->> 'well')::integer - 1;
          fx := jsonb_set(fx, array[h_id[i]], case when n > 0 then effect || jsonb_build_object('well', n) else effect - 'well' - 'spring' end);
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
          || case when e_hp[g.i]>0 and e_stamp[g.i]>0 then jsonb_build_object('stamp',e_stamp[g.i]) else '{}'::jsonb end
          || case when e_under[g.i] then '{"under": true}'::jsonb else '{}'::jsonb end || case when e_droop[g.i] > 0 then jsonb_build_object('droop', e_droop[g.i]) else '{}'::jsonb end
          || case when e_thorn[g.i] > 0 then jsonb_build_object('thorn', e_thorn[g.i]) else '{}'::jsonb end || case when e_air[g.i] > 0 then jsonb_build_object('air', e_air[g.i]) else '{}'::jsonb end
          || case when e_fell[g.i] then '{"fell": true}'::jsonb else '{}'::jsonb end || case when e_crust[g.i] > 0 then jsonb_build_object('crust', e_crust[g.i]) else '{}'::jsonb end
          || case when e_veil[g.i] then '{"veil": true}'::jsonb else '{}'::jsonb end || case when e_whole[g.i] then '{"whole": true}'::jsonb else '{}'::jsonb end || case when e_born[g.i] then '{"born": true}'::jsonb else '{}'::jsonb end
          || case when e_glow[g.i] > 0 then jsonb_build_object('glow', (select jsonb_agg(h_id[y.j] order by y.j) from generate_series(1, 3) as y (j) where e_glow[g.i] & (1 << (y.j - 1)) > 0)) else '{}'::jsonb end
          || case when e_wet[g.i] > 0 then jsonb_build_object('wet', e_wet[g.i]) else '{}'::jsonb end || case when e_charge[g.i] > 0 then jsonb_build_object('charge', e_charge[g.i]) else '{}'::jsonb end || case when e_open[g.i] then '{"open": true}'::jsonb else '{}'::jsonb end || case when e_was[g.i] > 0 then jsonb_build_object('was', e_was[g.i]) else '{}'::jsonb end || case when e_did[g.i] >= 0 and e_hp[g.i] > 0 then jsonb_build_object('did', e_did[g.i]) else '{}'::jsonb end || case when e_rage[g.i] and e_hp[g.i] > 0 then '{"rage": true}'::jsonb else '{}'::jsonb end order by g.i)
        from generate_subscripts(e_hp, 1) as g (i)))
      || case when pair_need is not null then jsonb_build_object('pair',pair_meter) else '{}'::jsonb end
      || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end
      || case when fx is not null then jsonb_build_object('fx',fx) else '{}'::jsonb end
      || case when f_wind is not null then jsonb_build_object('wind', f_wind) else '{}'::jsonb end || case when c_press > 0 then jsonb_build_object('press', f_press) else '{}'::jsonb end || case when f_brand is not null then jsonb_build_object('brand', f_brand) else '{}'::jsonb end
      || case when f_bolt is not null then jsonb_build_object('bolt', f_bolt) else '{}'::jsonb end || case when f_held then '{"held": true}'::jsonb else '{}'::jsonb end
      || case when f_stars is not null then jsonb_build_object('stars', to_jsonb(f_stars)) else '{}'::jsonb end || case when f_lit > 0 then jsonb_build_object('lit', f_lit) else '{}'::jsonb end
      || case when sky_in > 0 then jsonb_build_object('comet', jsonb_build_object('by', sky_by, 'n', sky_n, 'in', sky_in)) else '{}'::jsonb end || case when f_last is not null then jsonb_build_object('last', f_last) else '{}'::jsonb end
      || case when f_scale is not null then jsonb_build_object('scale', f_scale) else '{}'::jsonb end || case when f_scaled is not null then jsonb_build_object('scaled', f_scaled) else '{}'::jsonb end || case when c_heat > 0 then jsonb_build_object('heat', f_heat) else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$function$;

revoke all on function public.guest_hidden(uuid),public.guests_hidden(),public.guest_unmet(uuid,text),
 public.guest_live(public.content_landmark_guests),public.guest_solved(uuid,public.content_landmark_guests),
 public.guest_hour(public.content_landmark_guests),public.guest_state(uuid,public.content_landmark_guests),
 public.guest_look(uuid,public.content_landmark_guests),
 public.landmark_signs() from public,anon,authenticated;
grant execute on function public.guests_hidden(),public.landmark_signs() to authenticated;
