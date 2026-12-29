-- 일을 마치고 나눈 이야기. 문을 연 때에 오늘의 횟수를 세고 끝까지 본 때에만 친밀도를 올린다.
insert into public.content_settings(key,value,min_value,max_value,note) values
  ('moment.on',0,0,1,'일을 마친 뒤 대화'),('moment.rate',30,0,100,'두 번째부터 대화가 나올 확률'),
  ('moment.day',4,0,14,'하루에 나오는 대화 수') on conflict(key) do nothing;

create table if not exists public.content_moment_scenes(
  id text primary key, moment text not null, "cast" text[] not null check(cardinality("cast")>0),
  when_ jsonb not null default '{}' check(jsonb_typeof(when_)='object'),
  weight integer not null default 1 check(weight>0), scene jsonb not null, enabled boolean not null default true
);
create table if not exists public.player_moments(
  player uuid not null references auth.users(id) on delete cascade, moment text not null, scene text not null,
  at timestamptz not null default now(), ticket uuid primary key default gen_random_uuid(),
  done_at timestamptz
);
create index if not exists player_moments_history on public.player_moments(player,at desc);
alter table public.content_moment_scenes enable row level security;
alter table public.player_moments enable row level security;
revoke all on public.content_moment_scenes,public.player_moments from public,anon,authenticated;

create or replace function public.moment_enabled() returns boolean language sql stable set search_path='' as $$
  select exists(select from public.content_settings where key='moment.on' and enabled and value=1);
$$;

update public.content_quests q set cue=array['talk',v.event] from (values
  ('carrot_shelf','crop_sold'),('first_loaf','cook'),('old_skewer','fish'),('late_clock','loot_sold'),
  ('left_cup','trade'),('village_lap','work'),('carp_pair','fish'),('warm_stone','mine'),
  ('noodle_onion','crop_sold'),('after_shift','cook')
) v(id,event) where q.id=v.id;

create or replace function public.quest_book() returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); row_data record; goals jsonb; ready boolean; entry jsonb; active jsonb:='[]'; finished jsonb:='[]';
  marks jsonb:='{}'; person text; room int;
begin
  if me is null or not public.quest_enabled() then return null; end if;
  -- 새 부탁의 머리 위 표시는 오늘 더 받을 수 있는 수의 두 배까지만 둔다. 마을이 표시로 덮이지 않게.
  select 2*greatest(0,2-count(*)) into room from public.player_quests where player=me and offered_at>=date_trunc('day',now(),'Asia/Seoul');
  for row_data in
    select distinct on (p.quest_id,p.done_at is null) p as attempt,q.title,q."cast",s.who
    from public.player_quests p join public.content_quests q on q.id=p.quest_id
    left join public.content_quest_steps s on s.quest_id=p.quest_id and s.seq=p.step+1
    where p.player=me and p.step>0 and p.quit_at is null and q.enabled and public.quest_valid(q.id) and public.quest_visible(me,q."cast")
    order by p.quest_id,p.done_at is null,p.offered_at desc
  loop
    goals:=public.quest_goals(row_data.attempt);
    ready:=public.quest_ready(goals);
    entry:=jsonb_build_object('id',(row_data.attempt).quest_id,'title',row_data.title,'cast',public.quest_cast(row_data."cast"),
      'next',row_data.who,'ready',ready,'goals',goals,'story',(select jsonb_agg(story order by seq) from public.content_quest_steps
        where quest_id=(row_data.attempt).quest_id and seq<=(row_data.attempt).step));
    if (row_data.attempt).done_at is not null then finished:=finished||entry;
    else
      active:=active||entry;
      if ready then marks:=marks||jsonb_build_object(row_data.who,public.npc_maps(row_data.who)); end if;
    end if;
  end loop;
  for row_data in select * from public.quest_offers(me) loop
    person:=row_data.starter;
    if exists(
      select from public.player_quests a where a.player=me and a.quest_id=row_data.id
        and a.step=0 and a.ticket is not null and a.quit_at is null
        and a.offered_at>=date_trunc('day',now(),'Asia/Seoul')
    ) then marks:=marks||jsonb_build_object(person,public.npc_maps(person));
    elsif room>0 and 'talk'=any(row_data.cue) then
      marks:=marks||jsonb_build_object(person,public.npc_maps(person)); room:=room-1;
    end if;
  end loop;
  -- returns와 hello는 새로고침하기 전의 예전 화면이 읽는 칸이라 빈 값으로 남긴다.
  return jsonb_build_object('active',active,'done',finished,'marks',marks,'returns',false,'hello','[]'::jsonb);
end;
$$;

create or replace function public.moment_quest(npc text, cue text default 'talk') returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); here text; today timestamptz:=date_trunc('day',now(),'Asia/Seoul');
  p public.player_quests; q public.content_quests; s public.content_quest_steps;
begin
  if me is null or not public.quest_enabled() or cue is null then return null; end if;
  select map into strict here from public.profiles where id=me for update;
  if exists(select from public.player_mates m where m.player=me and m.npc is not null) then return null; end if;
  if cue='talk' then
    if not coalesce(here=any(public.npc_maps(npc)),false) then return null; end if;
    select a.* into p from public.player_quests a
    join public.content_quest_steps b on b.quest_id=a.quest_id and b.seq=a.step+1
    join public.content_quests c on c.id=a.quest_id
    where a.player=me and a.done_at is null and a.quit_at is null and a.step>0 and b.who=npc and c.enabled and public.quest_visible(me,c."cast")
      and public.quest_valid(a.quest_id) and public.quest_ready(public.quest_goals(a))
    order by a.started_at limit 1 for update of a;
  elsif cue='return' then
    if here<>'plains' or exists(select from public.player_quests a where a.player=me and a.cue='return' and a.offered_at>=today)
      or exists(select from public.player_story_scenes h where h.player=me and h.moment='town' and greatest(h.started_at,h.seen_at)>=today)
      or not exists(select from public.player_runs r where r.player=me and r.ended_at is not null)
      then return null; end if;
  end if;
  if p.quest_id is null then
    select * into q from public.quest_offers(me) o
    where (moment_quest.cue<>'return' or not o."cast" && coalesce((
      select r.party from public.player_runs r where r.player=me and r.ended_at is not null order by r.ended_at desc limit 1
    ),'{}'::text[])) and (moment_quest.cue=any(o.cue) or (moment_quest.cue='talk' and exists(
        select from public.player_quests a where a.player=me and a.quest_id=o.id
          and a.step=0 and a.ticket is not null and a.quit_at is null and a.offered_at>=today
      ))) and (moment_quest.cue<>'talk' or o.starter=npc) limit 1;
    if not found then return null; end if;
    update public.player_quests a set quit_at=now() where a.player=me and a.quest_id=q.id and a.step=0
      and a.quit_at is null and a.offered_at<today;
    insert into public.player_quests(player,quest_id,cue) values(me,q.id,moment_quest.cue)
      on conflict(player,quest_id) where done_at is null and quit_at is null do update set cue=player_quests.cue returning * into p;
  else
    select * into strict q from public.content_quests where id=p.quest_id;
  end if;
  select * into strict s from public.content_quest_steps where quest_id=q.id and seq=p.step+1;
  update public.player_quests a set ticket=coalesce(a.ticket,gen_random_uuid())
    where a.player=me and a.quest_id=q.id and a.offered_at=p.offered_at returning * into p;
  return jsonb_build_object('quest',q.id,'ticket',p.ticket,'npc',s.who,'title',q.title,'seq',s.seq,'script',s.scene,
    'slot','any','flags',public.heart_flags(me),'memory',p.memory,'cast',public.quest_cast(q."cast"));
end;
$$;

-- 직접 말을 건 경우만 이 입구에서 받는다. 나머지는 moment_open에서 하루 수와 확률을 먼저 본다.
create or replace function public.quest_open(npc text, cue text default 'talk') returns jsonb language sql security definer set search_path='' as $$
  select case when cue='talk' then public.moment_quest(npc,cue) end;
$$;

create or replace function public.moment_word(word text, particle text) returns text language plpgsql immutable strict set search_path='' as $$
declare
  c text:=upper(right(word,1)); code int:=ascii(c); tail int;
begin
  -- 영문은 끝 글자를 한 글자씩 읽은 소리. ㄹ은 8로 맞춘다.
  tail:=case when code between 44032 and 55203 then (code-44032)%28
    when c in ('1','7','8','L','R') then 8
    when c in ('0','3','6','M','N') then 1 else 0 end;
  return word||case particle
    when '으로' then case when tail in (0,8) then '로' else '으로' end
    when '을' then case when tail=0 then '를' else '을' end
    when '이' then case when tail=0 then '가' else '이' end
    when '은' then case when tail=0 then '는' else '은' end
    when '과' then case when tail=0 then '와' else '과' end
    else '' end;
end;
$$;

-- 장면의 글에 넣는 값은 표에서 찾은 이름과 정수뿐이다.
create or replace function public.moment_words(event text, facts jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare
  key text; need text[]; item_name text; land text; chief text;
begin
  need:=case
    when event='run_win' then array['region']
    when event='run_back' then array['region','floor','wins']
    when event in ('crop_sold','loot_sold','harvest','work') then array['item','count']
    when event='fish' then array['item','count','first']
    when event='mine' then array['floor']
    when event='cook' then array['item']
    when event='forge' then array['item','level','ok']
    when event='bet' then array['ok']
    when event='trade' then array['side']
    when event='level' then array['level']
    when event='adventure' then array['region'] end;
  if need is null or facts is null or jsonb_typeof(facts)<>'object' then return null; end if;
  if not (facts ?& need) or facts-need<>'{}' then return null; end if;
  foreach key in array need loop
    if key in ('count','floor','level','wins') then
      if jsonb_typeof(facts->key)<>'number' or facts->>key !~ '^[0-9]{1,9}$' then return null; end if;
      if (facts->>key)::int not between (case when key='wins' or event='forge' then 0 else 1 end)
        and (case when key in ('floor','wins') then 10000 when event='forge' then 100 else 999999999 end) then return null; end if;
    elsif key in ('ok','first') then
      if jsonb_typeof(facts->key)<>'boolean' then return null; end if;
    elsif jsonb_typeof(facts->key)<>'string' then return null;
    end if;
  end loop;
  if event='trade' and facts->>'side' not in ('buy','sell') then return null; end if;
  if event='fish' and facts->'first'='false' and (facts->>'count')::int<3 then return null; end if;
  if event in ('crop_sold','harvest') then
    select name into item_name from public.crops where id=facts->>'item';
  elsif event in ('work','loot_sold') then
    select name into item_name from public.loot where item=facts->>'item';
  elsif event='fish' then
    select name into item_name from public.fish_kinds where enabled and id=facts->>'item';
  elsif event='cook' then
    select name into item_name from public.foods where enabled and id=facts->>'item';
  elsif event='forge' then
    -- weapons에는 이름 칸이 없다. src/items.ts의 대장간 이름.
    select case id when 'handgun' then '대형 권총' when 'machinegun' then '기관총' when 'sniper' then '저격총'
      when 'shotgun' then '산탄총' when 'dagger' then '단검' when 'sword' then '장검' when 'greatsword' then '대검'
      when 'scimitar' then '곡도' when 'rapier' then '세검' when 'club' then '둔기' when 'axe' then '도끼' end
      into item_name from public.weapons where id=facts->>'item';
  elsif event='adventure' then
    select name into land from public.adventure_zones where id=facts->>'region';
  elsif event in ('run_win','run_back') then
    select r.name,f.name into land,chief from public.content_plain_regions r
      left join public.content_run_packs p on p.region=r.id and p.enabled and p.kind='boss'
      left join public.content_trip_foes f on f.id=p.foes[1]
      where r.enabled and r.id=facts->>'region' order by p.sort limit 1;
  end if;
  if (facts?'item' and item_name is null) or (facts?'region' and land is null) or (event='run_win' and chief is null) then return null; end if;
  return jsonb_strip_nulls(jsonb_build_object('물건',item_name,'수',coalesce(facts->>'count',facts->>'wins'),
    '지역',land,'군주',chief,'층',facts->>'floor','레벨',facts->>'level'));
end;
$$;

create or replace function public.moment_matches(conditions jsonb, facts jsonb) returns boolean language sql immutable set search_path='' as $$
  select not exists(
    select from jsonb_each(conditions) c where not coalesce(case jsonb_typeof(c.value)
      when 'array' then c.value @> jsonb_build_array(facts->c.key)
      when 'object' then jsonb_typeof(facts->c.key)='number' and c.value-array['min','max']='{}'
        and (not c.value?'min' or (jsonb_typeof(c.value->'min')='number' and facts->c.key>=c.value->'min'))
        and (not c.value?'max' or (jsonb_typeof(c.value->'max')='number' and facts->c.key<=c.value->'max'))
      else facts->c.key=c.value end,false)
  );
$$;

create or replace function public.moment_open(moment text, facts jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); today timestamptz:=date_trunc('day',now(),'Asia/Seoul');
  companions text[]; words jsonb; limits int; chance int; q jsonb; s public.content_moment_scenes; token uuid;
  script text; pair record; part text; quoted text; month_no int:=extract(month from now() at time zone 'Asia/Seoul');
begin
  if me is null or not public.moment_enabled() then return null; end if;
  words:=public.moment_words(moment,facts);
  if words is null then return null; end if;
  perform from public.profiles where id=me for update;
  if not found or exists(select from public.player_mates m where m.player=me) then return null; end if;
  select max(value) filter(where key='moment.day'),max(value) filter(where key='moment.rate')
    into limits,chance from public.content_settings where key in ('moment.day','moment.rate') and enabled;
  if (select count(*) from public.player_moments where player=me and at>=today)>=coalesce(limits,4)
    or exists(select from public.player_moments h where h.player=me and h.moment=moment_open.moment and h.at>=today)
    then return null; end if;
  if exists(select from public.player_moments h where h.player=me and h.moment=moment_open.moment)
    and random()*100>=coalesce(chance,30) then return null; end if;

  q:=public.moment_quest('',case when moment in ('run_win','run_back') then 'return' else moment end);
  if q is not null then
    insert into public.player_moments(player,moment,scene,done_at) values(me,moment,'quest:'||(q->>'quest'),now());
    return q;
  end if;
  -- 함께 돌아온 동료가 마을에서 마중을 나오지는 않는다.
  if moment in ('run_win','run_back') then
    select r.party into companions from public.player_runs r where r.player=me and r.ended_at is not null
      order by r.ended_at desc limit 1;
  end if;
  facts:=facts||jsonb_build_object('slot',public.heart_slot(now()),'season',case
    when month_no between 3 and 5 then 'spring' when month_no between 6 and 8 then 'summer'
    when month_no between 9 and 11 then 'autumn' else 'winter' end);
  -- 조건에 맞는 장면 중 가장 적게 본 것끼리 가중치를 겨룬다.
  select c.* into s from public.content_moment_scenes c
    left join public.npc_affinity a on a.player=me and a.npc=c."cast"[1]
    left join (select h.scene,count(*) plays from public.player_moments h
      where h.player=me and h.moment=moment_open.moment group by h.scene) seen on seen.scene=c.id
    where c.moment=moment_open.moment and c.enabled and not c."cast" && coalesce(companions,'{}'::text[])
      and public.quest_visible(me,c."cast") and public.moment_matches(c.when_,facts||jsonb_build_object('hearts',coalesce(a.points,0)*5/public.npc_max_points()))
      and public.heart_script_problem(c.scene) is null
    order by coalesce(seen.plays,0),-ln(greatest(0.000001,random()))/c.weight limit 1;
  if not found then return null; end if;
  script:=s.scene::text;
  for pair in select * from jsonb_each_text(words) loop
    foreach part in array array['','이','을','은','과','으로'] loop
      quoted:=to_jsonb(public.moment_word(pair.value,part))::text;
      script:=replace(script,'{'||pair.key||case when part='' then '' else ':'||part end||'}',substr(quoted,2,length(quoted)-2));
    end loop;
  end loop;
  insert into public.player_moments(player,moment,scene) values(me,moment,s.id) returning ticket into token;
  return jsonb_build_object('ticket',token,'npc',s."cast"[1],'title','','seq',1,'script',script::jsonb,
    'slot','any','flags',public.heart_flags(me),'memory','{}'::jsonb,'cast',public.quest_cast(s."cast"));
end;
$$;

create or replace function public.moment_done(ticket uuid,picks jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); people text[]; person text; today date:=(now() at time zone 'Asia/Seoul')::date;
  r public.npc_affinity; gain int; points_now jsonb:='{}';
begin
  if me is null or not public.moment_enabled() or jsonb_typeof(picks) is distinct from 'object' then return null; end if;
  -- 고른 답은 그 장면에서만 쓴다. 친밀도는 서버의 출연자 명단과 말 걸기 하루 한도로 정한다.
  perform from public.profiles where id=me for update;
  select c."cast" into people from public.player_moments h join public.content_moment_scenes c on c.id=h.scene
    where h.ticket=moment_done.ticket and h.player=me and h.done_at is null and c.enabled
      and h.at>=date_trunc('day',now(),'Asia/Seoul') and public.quest_visible(me,c."cast") for update of h;
  if not found then return null; end if;
  update public.player_moments h set done_at=now() where h.ticket=moment_done.ticket;
  foreach person in array people loop
    insert into public.npc_affinity(player,npc,points,met_at,last_day,day_gain) values(me,person,3,now(),today,3)
      on conflict do nothing returning * into r;
    if not found then
      select * into strict r from public.npc_affinity where player=me and npc=person for update;
      if r.last_day<>today then r.day_gain:=0; end if;
      gain:=greatest(0,least(3-r.day_gain,public.npc_max_points()-r.points));
      if gain>0 or r.last_day<>today then
        update public.npc_affinity set points=r.points+gain,last_day=today,day_gain=r.day_gain+gain
          where player=me and npc=person returning * into r;
      end if;
    end if;
    points_now:=points_now||jsonb_build_object(person,r.points);
  end loop;
  return points_now;
end;
$$;

revoke execute on function public.moment_enabled(),public.moment_quest(text,text),public.moment_words(text,jsonb),
  public.moment_word(text,text),public.moment_matches(jsonb,jsonb),public.moment_open(text,jsonb),public.moment_done(uuid,jsonb),
  public.quest_open(text,text),public.quest_book() from public,anon,authenticated;
grant execute on function public.moment_open(text,jsonb),public.moment_done(uuid,jsonb),public.quest_open(text,text),public.quest_book() to authenticated;
