-- 이야기 길목. 군주를 이긴 뒤부터 길 위의 등과 길목의 인물이 함께 열린다.
create or replace function public.between_view(spot text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('series',q.series,'memory',public.story_memory(auth.uid()),
    'name',coalesce(public.story_display(auth.uid(),n.id,n.name),'???'))
  from (values
    ('marshrun_fog','fog','marsh','lamplighter'),
    ('starrun_starfall','starfall','star','ringsmith'),
    ('abyssrun_harbor','harbor','abyss','letterdiver'),
    ('hellrun_darktown','darktown','hell',null)
  ) q(id,series,land,npc)
  join public.player_plains p on p.player=auth.uid() and p.beaten ? q.land
  join public.content_story_scenes s on s.series=q.series and s.section='between' and s.seq=1 and s.enabled
  join public.content_plain_regions dest on dest.id=s.region and dest.enabled and dest.run
  join public.content_plain_regions src on src.id=q.land and src.enabled and src.run
  left join public.content_npcs n on n.id=q.npc
  where q.id=spot and public.story_on();
$$;
revoke all on function public.between_view(text) from public,anon,authenticated;
grant execute on function public.between_view(text) to authenticated;

create or replace function public.story_ready(moment text, voyage uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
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
      else (c.region=r.land and c.cue=story_ready.moment and not backlog)
        or (backlog and beaten ? c.region and (story_ready.moment='town' or c.region=r.land)) end end
  order by c.sort limit 1;
  if not found then return null; end if;

  mate := coalesce(r.party[1],'barista');
  insert into public.player_story_scenes as h (player,scene,companion,moment,voyage)
    values (me,s.id,mate,case when backlog then 'town' else moment end,voyage)
    on conflict on constraint player_story_scenes_pkey do update
      set started_at=now(), moment=excluded.moment, voyage=excluded.voyage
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
$$;

-- 같은 때에 이어지는 다음 편만 함께 돌려준다. 밀린 이야기는 다음 방문까지 기다린다.
create or replace function public.story_done(scene text, picks jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  h public.player_story_scenes%rowtype;
  given text;
  s public.content_story_scenes%rowtype;
begin
  if me is null or not public.story_on() then return null; end if;
  perform 1 from public.profiles where id=me for update;
  select * into h from public.player_story_scenes p where p.player=me and p.scene=story_done.scene for update;
  if not found or h.seen_at is not null then return null; end if;
  select c.* into s from public.content_story_scenes c join public.content_plain_regions g on g.id=c.region
    where c.id=h.scene and c.enabled and g.enabled and g.run;
  if not found then return null; end if;
  if s.id='home.2' and jsonb_typeof(picks)='object' then
    if picks ? '이름지기' and jsonb_typeof(picks->'이름지기')<>'string' then raise exception 'bad name'; end if;
    given := nullif(btrim(picks->>'이름지기'),'');
    if char_length(given) not between 2 and 12 or given ~ '[[:cntrl:]]' then raise exception 'bad name'; end if;
    picks := picks - '이름지기';
  end if;
  if picks is null or jsonb_typeof(picks)<>'object' or
     exists (select from jsonb_each(picks) e where jsonb_typeof(e.value)<>'string'
       or not exists (select from jsonb_path_query(s.script,'$.**."적기"') v
         where v #>> '{}' = e.key || '=' || (e.value #>> '{}'))) or
     exists (select from jsonb_path_query(s.script,'$.**."적기"') v where not (picks ? split_part(v #>> '{}','=',1))) then
    raise exception 'bad picks';
  end if;
  if s.id='home.2' then
    picks := picks || jsonb_build_object('지은이름',case when given is null then '없음' else '있음' end);
  end if;
  update public.player_story_scenes p set seen_at=now(),given_name=given,picks=story_done.picks where p.player=me and p.scene=h.scene;
  if h.moment<>'town' and exists (select from public.content_story_scenes c
     where c.requires=h.scene and c.region=s.region and (c.cue=h.moment or (h.moment='between' and c.section='between')) and c.enabled) then
    return public.story_ready(h.moment,h.voyage);
  end if;
  return null;
end;
$$;
