-- 이기지 못하고 돌아온 저녁의 장면과, 다시 만난 군주의 첫마디. 글은 20270312100001에 있다.
-- 새 스위치는 없다. 장면은 story.on을 따르고, 첫마디는 원정을 열 때 받는 말 묶음(run_open)에 들어 있다.
-- 만난 횟수는 끝난 판의 기록(player_runs)으로 센다. 새 칸은 없다.
begin;
set local lock_timeout='5s';

alter table public.content_story_scenes drop constraint if exists content_story_scenes_cue_check;
alter table public.content_story_scenes add constraint content_story_scenes_cue_check
  check (cue in ('begin','rest','boss','won','night','later','back'));
alter table public.content_story_scenes drop constraint if exists content_story_scenes_section_check;
alter table public.content_story_scenes add constraint content_story_scenes_section_check
  check (section in ('chapters','meets','between','back'));

-- boss 처음, boss_two 두 번째, boss_more 세 번째부터, boss_beat 이긴 뒤. 지역이 비어 있으면 아무 지역에서나 쓴다.
alter table public.content_trip_lines drop constraint if exists content_trip_lines_slot_check;
alter table public.content_trip_lines add constraint content_trip_lines_slot_check
  check (slot in ('cry','boss','boss_two','boss_more','boss_beat','won','lost','again'));
alter table public.content_trip_lines alter column region drop not null;

-- 끝난 판에서 싸움을 시작한 적이 있는지. lord면 군주와 싸운 것만 센다.
-- 그만둔 판은 싸움이 지워지지만 used에 만난 무리의 번호가 남는다. 길은 늘 여덟 칸이고 마지막이 군주다.
create or replace function public.run_fought(p public.player_runs, lord boolean)
returns boolean language sql immutable set search_path='' as $$
  select p.status<>'on' and (p.status in ('lost','won') or coalesce(p.used[cardinality(p.used)] ~ '^[0-9]+$',false) or (not lord and p.wins>0))
    and (not lord or cardinality(p.path)=8);
$$;

-- 동료마다의 말 묶음. 군주의 첫마디(boss_<지역>)는 그 지역에서 만난 횟수에 맞는 것만 담는다.
create or replace function public.run_lines(who uuid, land text)
returns jsonb language sql stable set search_path='' as $$
  with said as materialized (
    select x.who, x.slot, x.region, jsonb_agg(x.text order by x.id) as list
    from public.content_trip_lines x where x.enabled group by 1,2,3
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
$$;
revoke all on function public.run_fought(public.player_runs,boolean), public.run_lines(uuid,text) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION public.story_ready(moment text, voyage uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  here text;
  r public.player_runs%rowtype;
  beaten jsonb;
  s public.content_story_scenes%rowtype;
  mate text;
  cast_names jsonb;
  node text;
  backlog boolean := false;
  visit text;
begin
  if me is null or not public.story_on() then return null; end if;
  select p.map into here from public.profiles p where p.id=me for update;
  if not found then return null; end if;
  select * into r from public.player_runs x where x.player=me order by x.created_at desc limit 1;
  select b.beaten into beaten from public.player_plains b where b.player=me;
  beaten := coalesce(beaten,'{}');
  if story_ready.moment='between' then
    if r.status='on' or voyage is not null then return null; end if;
    visit := public.between_view(here)->>'series';
    if visit is null then return null; end if;
  elsif story_ready.moment='town' then
    if here<>'plains' or r.status='on' then return null; end if;
    backlog := true;
  else
    if r.id is null or r.id is distinct from voyage then return null; end if;
    node := public.run_node(r)->>'kind';
    if not coalesce(case moment
      when 'begin' then r.status='on' and r.at is null and r.stage='road'
      when 'boss' then r.status='on' and r.stage='in' and node='boss'
      when 'rest' then r.status='on' and r.stage='in' and node='rest'
      when 'won' then r.status='won' and node='boss' and not r.seen
      else false end,false) then return null; end if;
    backlog := moment='begin' and beaten ? r.land;
  end if;

  select c.* into s
  from public.content_story_scenes c join public.content_plain_regions g on g.id=c.region
  left join public.player_story_scenes prev on prev.player=me and prev.scene=c.requires
  where c.enabled and g.enabled and g.run
    and not exists (select 1 from public.player_story_scenes h where h.player=me and h.scene=c.id and h.seen_at is not null)
    and (c.requires is null or prev.seen_at is not null)
    and case when c.section='between' then c.series=visit
      when visit is not null then false
      else case c.cue
      when 'night' then story_ready.moment='town' and public.heart_slot(now())='night'
      when 'later' then story_ready.moment='town' and now() >= prev.seen_at + interval '3 days'
      -- 이기지 못하고 돌아온 저녁: 방금 끝난 판의 지역, 아직 군주를 이긴 적 없는 곳만, 한 판에 한 편
      when 'back' then story_ready.moment='town' and r.status in ('lost','quit') and c.region=r.land and not beaten ? c.region
        and r.ended_at>now()-interval '1 hour' and public.run_fought(r,false)
        and not exists (select 1 from public.player_story_scenes b where b.player=me and b.moment='back' and b.voyage=r.id and b.seen_at is not null)
      else (c.region=r.land and c.cue=story_ready.moment and not backlog)
        or (backlog and beaten ? c.region and (story_ready.moment='town' or c.region=r.land)) end end
  -- 기다리던 큰 줄거리가 먼저다
  order by c.cue='back', c.sort limit 1;
  if not found then return null; end if;

  mate := coalesce(r.party[1],'barista');
  insert into public.player_story_scenes as h (player,scene,companion,moment,voyage)
    values (me,s.id,mate,case when s.cue='back' then 'back' when backlog then 'town' else moment end,case when s.cue='back' then r.id else voyage end)
    on conflict on constraint player_story_scenes_pkey do update
      set started_at=now(), moment=excluded.moment, voyage=excluded.voyage,
        companion=case when excluded.moment='back' then excluded.companion else h.companion end
      where h.seen_at is null returning companion into mate;
  if not found then return null; end if;
  select jsonb_object_agg(n.id,public.story_display(me,n.id,n.name)) into cast_names from public.content_npcs n
    where n.id=mate or n.id=s.series or n.id in (select v #>> '{}' from jsonb_path_query(s.script, '$.**."누가"') v);
  return jsonb_build_object('id',s.id,'npc',s.series,'seq',s.seq,'title',s.title,'slot',s.slot,
    'reveal',case when s.section='meets' then (select name from public.content_npcs where id=s.series) end,
    'call', public.story_call(me),
    'backdrop',s.backdrop,'script',s.script,'companion',mate,
    'flags',jsonb_build_object('이름이_있는_동료',mate in ('resident_03','resident_04','resident_05','resident_08','resident_10','resident_11')
      or exists(select from public.content_story_scenes m where m.section='meets' and m.series=mate and mate<>'namekeeper')),
    'memory',public.story_memory(me),
    'cast',coalesce(cast_names,'{}') || jsonb_build_object('shade','???','lord','성의 주인','drowned','물에 잠긴 혼','yama','염라 군주'));
end;
$function$;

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
      or (public.run_setting('people',0)=1 and exists (select 1 from public.player_heroes b where b.player=me and b.hero=h.id))), 'events', '{}'::jsonb, 'tales', '{}'::jsonb,
      'lines', public.run_lines(me,land)),
    'now', public.plain_ms());
end;
$function$;

notify pgrst, 'reload schema';
commit;
