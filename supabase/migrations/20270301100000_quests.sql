-- 퀘스트. 시작 전 장면도 한 번의 시도로 남겨 오늘 꺼낸 이야기와 거절한 날을 센다.
insert into public.content_settings(key,value,min_value,max_value,note)
values ('quest.on',0,0,1,'퀘스트') on conflict(key) do nothing;

create table if not exists public.content_quests(
  id text primary key, title text not null check(length(title) between 1 and 15),
  kind text not null check(kind in ('story','small')), cue text[] not null,
  starter text not null references public.content_npcs(id), "cast" text[] not null,
  needs text[] not null default '{}', region_need text, min_stage int not null default 0,
  weight int not null default 1, again_days int check(again_days>0), enabled boolean not null default true
);
create table if not exists public.content_quest_steps(
  quest_id text references public.content_quests(id), seq int check(seq>0),
  who text not null references public.content_npcs(id), title text not null default '',
  scene jsonb not null, scene_no jsonb, goals jsonb not null default '[]' check(jsonb_array_length(goals)<=2),
  story text not null default '', problem text, primary key(quest_id,seq)
);
create table if not exists public.content_quest_rewards(
  quest_id text references public.content_quests(id), kind text check(kind in ('affinity','seed','food','potion','decor')),
  id text not null, count int not null check(count>0), primary key(quest_id,kind,id)
);
create table if not exists public.player_quests(
  player uuid references public.profiles(id) on delete cascade, quest_id text references public.content_quests(id),
  offered_at timestamptz not null default now(), cue text not null, step int not null default 0,
  counts jsonb not null default '{}', started_at timestamptz, done_at timestamptz, quit_at timestamptz,
  ticket uuid, memory jsonb not null default '{}', primary key(player,quest_id,offered_at)
);
create unique index if not exists quest_live on public.player_quests(player,quest_id) where done_at is null and quit_at is null;
alter table public.content_quests enable row level security;
alter table public.content_quest_steps enable row level security;
alter table public.content_quest_rewards enable row level security;
alter table public.player_quests enable row level security;
revoke all on public.content_quests,public.content_quest_steps,public.content_quest_rewards,public.player_quests from public,anon,authenticated;

create or replace function public.quest_enabled() returns boolean language sql stable set search_path='' as $$
 select exists(select from public.content_settings where key='quest.on' and enabled and value=1);
$$;

-- 대본은 쓸 때만 검사한다. 이름은 기존 대본의 누가와 같은 뜻이다.
create or replace function public.quest_validate() returns trigger language plpgsql set search_path='' as $$
begin
  new.scene := replace(new.scene::text,'"이름":','"누가":')::jsonb;
  new.scene_no := replace(new.scene_no::text,'"이름":','"누가":')::jsonb;
  new.problem := coalesce(public.heart_script_problem(new.scene),
    case when new.scene_no is not null then public.heart_script_problem(new.scene_no) end);
  return new;
end;
$$;
drop trigger if exists quest_validate on public.content_quest_steps;
create trigger quest_validate before insert or update on public.content_quest_steps for each row execute function public.quest_validate();

create or replace function public.quest_valid(q text) returns boolean language sql stable set search_path='' as $$
 select coalesce(count(*)=max(seq) and count(*)>=2 and bool_and(problem is null and
   (goals='[]')=(seq=last_seq)),false)
 from (select s.*,max(seq) over() last_seq from public.content_quest_steps s where quest_id=q) v;
$$;

-- 지역 사람은 일행 모두 만난 뒤에만 보인다. 꺼져 있는 동안 기록을 그대로 둔다.
create or replace function public.quest_visible(me uuid, ids text[]) returns boolean language sql stable set search_path='' as $$
 select not exists(
   select from unnest(ids) person
   left join public.content_npcs n on n.id=person
   left join public.content_story_scenes c on c.section='meets' and c.series=person
   left join public.player_story_scenes h on h.player=me and h.scene=c.id
   where n.enabled is not true or (c.id is not null and (not public.story_on() or h.seen_at is null))
 );
$$;

create or replace function public.quest_goals(p public.player_quests) returns jsonb language plpgsql stable set search_path='' as $$
declare g jsonb; i int:=0; have int; amount int; label text; item_id text; result jsonb:='[]';
begin
  for g in select jsonb_array_elements(s.goals) from public.content_quest_steps s where s.quest_id=p.quest_id and s.seq=p.step loop
    item_id:=g->>'id';
    amount:=coalesce((g->>'count')::int,(g->>'floor')::int,1);
    have:=coalesce((p.counts->>i::text)::int,0);
    label:=g->>'name';
    case g->>'kind'
      when 'item' then
        have:=case g->>'what'
          when 'crop' then (select count from public.farm_stock where player=p.player and crop=item_id and kind='normal')
          when 'food' then (select count from public.food_stock where player=p.player and food=item_id)
          when 'stash' then (select count from public.stash where player=p.player and item=item_id)
          when 'fish' then (select count from public.fish_stock where player=p.player and fish=item_id) end;
        label:=regexp_replace(public.favor_what(g->>'what',item_id,1),' 1(개|마리)$','');
      when 'carry','talk' then
        label:=concat_ws(' · ',label,(select name from public.content_npcs where id=g->>'to'));
        if exists(select from public.content_quest_steps s where s.quest_id=p.quest_id and s.seq=p.step+1 and s.who=g->>'to') then have:=1; end if;
      when 'hunt','run' then
        label:=coalesce((select name from public.content_trip_foes where id=g->>'foe'),
                        (select name||case when g->>'kind'='hunt' then '의 몬스터' when g ? 'floor' then ' 층' else ' 군주' end from public.content_plain_regions where id=g->>'region'));
      else null;
    end case;
    result:=result||jsonb_build_object('kind',g->>'kind','to',g->>'to','map',g->>'map','floor',g->'floor','id',item_id,'what',g->>'what',
      'label',coalesce(label,(select title from public.content_quest_steps where quest_id=p.quest_id and seq=p.step)),
      'have',coalesce(have,0),'count',amount);
    i:=i+1;
  end loop;
  return result;
end;
$$;

create or replace function public.quest_ready(goals jsonb) returns boolean language sql immutable set search_path='' as $$
 select jsonb_array_length(goals)>0 and not exists(select from jsonb_array_elements(goals) g where (g->>'have')::int<(g->>'count')::int);
$$;

create or replace function public.quest_cast(ids text[]) returns jsonb language sql stable set search_path='' as $$
 select jsonb_object_agg(id,name) from public.content_npcs where id=any(ids);
$$;

create or replace function public.quest_offers(me uuid) returns setof public.content_quests language sql stable set search_path='' as $$
 with day as (select date_trunc('day',now(),'Asia/Seoul') d),
 totals as (select count(*) filter(where started_at is not null and done_at is null and quit_at is null) active,
     count(*) filter(where offered_at>=d) shown from public.player_quests,day where player=me)
 select q.* from public.content_quests q cross join totals cross join day
 left join public.player_quests p on p.player=me and p.quest_id=q.id and p.done_at is null and p.quit_at is null
 where q.enabled and q.weight>0 and active<3 and (p.step=0 and p.offered_at>=d or shown<2 and coalesce(p.step,0)=0)
   and not exists(select from public.player_quests h where h.player=me and h.quest_id=q.id and
     (h.done_at is not null and (q.again_days is null or h.done_at>=d-(q.again_days-1)*interval '1 day')
       or h.quit_at>=d-interval '2 days'))
   and not exists(select from unnest(q.needs) n where not exists(select from public.player_quests h where h.player=me and h.quest_id=n and h.done_at is not null))
   and (q.region_need is null or public.plain_is_open(public.run_book(me,q.region_need),q.region_need))
   and (q.min_stage=0 or public.npc_stage((select points from public.npc_affinity where player=me and npc=q.starter))>=q.min_stage)
   and public.quest_valid(q.id) and public.quest_visible(me,q."cast")
 order by (p.offered_at>=d) desc nulls last, -ln(greatest(0.000001,('x'||substr(md5(me::text||d::text||q.id),1,7))::bit(28)::int/268435456.0))/q.weight;
$$;

create or replace function public.quest_book() returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); row_data record; goals jsonb; ready boolean; entry jsonb; active jsonb:='[]'; finished jsonb:='[]';
  marks jsonb:='{}'; greetings text[]:='{}'; home boolean:=false; person text; room int; greeted boolean;
begin
  if me is null or not public.quest_enabled() then return null; end if;
  -- 새 부탁의 머리 위 표시는 오늘 더 받을 수 있는 수의 두 배까지만 둔다. 마을이 표시로 덮이지 않게.
  -- 접속하자마자 말을 거는 부탁은 하루 한 번이다. 닫아 둔 것은 그 사람 머리 위에 남는다.
  select 2*greatest(0,2-count(*)),coalesce(bool_or(cue='hello'),false) into room,greeted from public.player_quests where player=me and offered_at>=date_trunc('day',now(),'Asia/Seoul');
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
    if 'hello'=any(row_data.cue) and not greeted then greetings:=array_append(greetings,person); end if;
    if 'return'=any(row_data.cue) then home:=true; end if;
  end loop;
  return jsonb_build_object('active',active,'done',finished,'marks',marks,'hello',greetings,'returns',home);
end;
$$;

create or replace function public.quest_open(npc text, cue text default 'talk') returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); here text; today timestamptz:=date_trunc('day',now(),'Asia/Seoul');
  p public.player_quests; q public.content_quests; s public.content_quest_steps;
begin
  if me is null or not public.quest_enabled() or cue is null or cue not in ('talk','hello','return') then return null; end if;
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
  elsif cue='hello' then
    if exists(select from public.player_quests a where a.player=me and a.cue='hello' and a.offered_at>=today) then return null; end if;
  elsif cue='return' then
    if here<>'plains' or exists(select from public.player_quests a where a.player=me and a.cue='return' and a.offered_at>=today)
      or exists(select from public.player_story_scenes h where h.player=me and h.moment='town' and greatest(h.started_at,h.seen_at)>=today)
      or not exists(select from public.player_runs r where r.player=me and r.ended_at is not null)
      then return null; end if;
  end if;
  if p.quest_id is null then
    select * into q from public.quest_offers(me) o where (quest_open.cue=any(o.cue) or (quest_open.cue='talk' and exists(
        select from public.player_quests a where a.player=me and a.quest_id=o.id
          and a.step=0 and a.ticket is not null and a.quit_at is null and a.offered_at>=today
      ))) and (quest_open.cue='return' or o.starter=npc) limit 1;
    if not found then return null; end if;
    update public.player_quests a set quit_at=now() where a.player=me and a.quest_id=q.id and a.step=0
      and a.quit_at is null and a.offered_at<today;
    insert into public.player_quests(player,quest_id,cue) values(me,q.id,quest_open.cue)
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

create or replace function public.quest_next(quest text,picks jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid(); here text; p public.player_quests; s public.content_quest_steps; r public.content_quest_rewards;
  g jsonb; item_id text; amount int; remaining int; change jsonb; changes jsonb:='[]'; label text;
begin
  if me is null or not public.quest_enabled() or jsonb_typeof(picks)<>'object' or length(picks::text)>8192 then return null; end if;
  select map into strict here from public.profiles where id=me for update;
  select * into p from public.player_quests a where a.player=me and a.quest_id=quest and a.ticket::text=picks->>'_ticket'
    and a.quit_at is null and a.done_at is null for update;
  if not found or not exists(select from public.content_quests where id=quest and enabled and public.quest_visible(me,"cast")) or not public.quest_valid(quest)
    or exists(select from public.player_mates m where m.player=me and m.npc is not null) then return null; end if;
  select * into strict s from public.content_quest_steps where quest_id=quest and seq=p.step+1;
  if (p.step>0 or p.cue='talk') and not coalesce(here=any(public.npc_maps(s.who)),false) then return null; end if;
  if p.step=0 then
    if picks->>'받기'='아니오' then
      update public.player_quests set quit_at=now(),ticket=null where player=me and quest_id=quest and offered_at=p.offered_at;
      return jsonb_build_object('declined',true,'script',s.scene_no);
    end if;
    if p.offered_at<date_trunc('day',now(),'Asia/Seoul') or not exists(select from public.quest_offers(me) where id=quest) then return null; end if;
  else
    if not public.quest_ready(public.quest_goals(p)) then return null; end if;
    for g in select jsonb_array_elements(goals) from public.content_quest_steps where quest_id=quest and seq=p.step loop
      if g->>'kind'<>'item' then continue; end if;
      amount:=(g->>'count')::int;
      item_id:=g->>'id';
      if amount is null or amount<=0 then raise exception 'bad amount'; end if;
      case g->>'what'
        when 'fish' then
          update public.fish_stock t set count=t.count-amount where t.player=me and t.fish=item_id and t.count>=amount returning t.count into remaining;
          if not found then raise exception 'not enough'; end if;
          change:=jsonb_build_object('kind','fish','item',item_id,'left',remaining);
        when 'food' then change:=public.food_take(me,item_id,amount);
        when 'crop','stash' then
          change:=public.letter_gift_take(me,jsonb_build_object('kind',g->>'what','item',item_id,'count',amount,'grade','normal'));
        else raise exception 'bad kind';
      end case;
      changes:=changes||change;
    end loop;
  end if;
  update public.player_quests set started_at=coalesce(started_at,now()),step=s.seq,counts='{}',ticket=null,
    memory=memory||(picks-'_ticket'),done_at=case when s.goals='[]' then now() end
    where player=me and quest_id=quest and offered_at=p.offered_at;
  if s.goals='[]' then
    for r in select * from public.content_quest_rewards where quest_id=quest order by kind,id loop
      case r.kind
        when 'food' then
          insert into public.food_stock as t(player,food,count) values(me,r.id,r.count)
            on conflict(player,food) do update set count=t.count+excluded.count returning count into remaining;
          select name into label from public.foods where id=r.id;
        when 'seed' then
          insert into public.farm_stock as t(player,kind,crop,count) values(me,'seed',r.id,r.count)
            on conflict(player,kind,crop) do update set count=t.count+excluded.count returning count into remaining;
          select name||' 씨앗' into label from public.crops where id=r.id;
        when 'potion' then
          insert into public.player_potions as t(player,potion,count) values(me,r.id,r.count)
            on conflict(player,potion) do update set count=t.count+excluded.count returning count into remaining;
          select name into label from public.potions where id=r.id;
        when 'decor' then
          insert into public.player_shop_decor as t(player,item,count) values(me,r.id,r.count)
            on conflict(player,item) do update set count=t.count+excluded.count returning count into remaining;
          label:=case when r.id='tw_postcard_frame' then '엽서 액자' else '장식' end;
        when 'affinity' then
          insert into public.npc_affinity as t(player,npc,points,last_day) values(me,r.id,least(r.count,public.npc_max_points()),(now() at time zone 'Asia/Seoul')::date-1)
            on conflict(player,npc) do update set points=least(public.npc_max_points(),t.points+excluded.points) returning points into remaining;
          label:='친밀도';
      end case;
      changes:=changes||jsonb_build_object('kind',r.kind,'item',r.id,'left',remaining,'label',label,'gain',r.count);
    end loop;
  end if;
  return jsonb_build_object('changes',changes);
exception when raise_exception then
  if sqlerrm='not enough' then return null; end if;
  raise;
end;
$$;

create or replace function public.quest_quit(quest text) returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
  if me is null or not public.quest_enabled() then return false; end if;
  perform 1 from public.profiles where id=me for update;
  update public.player_quests set quit_at=now(),ticket=null where player=me and quest_id=quest and step>0 and done_at is null and quit_at is null;
  return found;
end;
$$;

-- 원정 판의 서버 기록과 일터에서 확정된 변화만 센다.
create or replace function public.quest_progress() returns trigger language plpgsql security definer set search_path='' as $$
declare
  me uuid; event text; amount int:=1; node jsonb; region text; won boolean:=false; place text;
  p public.player_quests; g jsonb; i int; n int; previous jsonb;
begin
  if not public.quest_enabled() then return new; end if;
  case tg_table_name
    when 'player_runs' then
      me:=new.player; event:='run'; region:=new.land; node:=new.road->new.at;
      won:=new.wins>old.wins and new.fight_status='won';
    when 'fish_book' then
      me:=new.player; event:='fish'; amount:=new.caught-coalesce(old.caught,0);
      if amount<=0 then return new; end if;
    when 'farm_plots' then me:=old.owner; event:='harvest';
    when 'mine_runs' then me:=new.player; event:='mine'; amount:=new.floor;
    when 'profiles' then me:=new.id; event:='visit'; place:=new.map;
  end case;
  if not exists(select from public.player_quests where player=me and step>0 and done_at is null and quit_at is null) then return new; end if;
  begin
    for p in select * from public.player_quests where player=me and step>0 and done_at is null and quit_at is null for update loop
      previous:=p.counts; i:=0;
      for g in select jsonb_array_elements(goals) from public.content_quest_steps where quest_id=p.quest_id and seq=p.step loop
        n:=coalesce((p.counts->>i::text)::int,0);
        if event='run' and region=g->>'region' then
          if g->>'kind'='hunt' and won then
            n:=n+(select count(*) from jsonb_array_elements_text(node->'foes') f where g->>'foe' is null or g->>'foe'=f);
          elsif g->>'kind'='run' then
            if g ? 'floor' then n:=greatest(n,(node->>'floor')::int);
            elsif won and node->>'kind'='boss' then n:=1; end if;
          end if;
        elsif event='visit' and g->>'kind'='visit' and g->>'map'=place then n:=1;
        elsif g->>'kind'='work' and event=coalesce(g->>'what',g->>'id') then
          n:=case when event='mine' then greatest(n,amount) else n+amount end;
        end if;
        if n>0 then p.counts:=p.counts||jsonb_build_object(i::text,least(n,coalesce((g->>'count')::int,(g->>'floor')::int,1))); end if;
        i:=i+1;
      end loop;
      if previous<>p.counts then
        update public.player_quests set counts=p.counts where player=me and quest_id=p.quest_id and offered_at=p.offered_at;
      end if;
    end loop;
  exception when others then
    raise warning 'quest_progress: % (%)',tg_table_name,sqlstate;
  end;
  return new;
end;
$$;
drop trigger if exists quest_progress on public.player_runs;
create trigger quest_progress after update of wins,at on public.player_runs for each row
  when (new.wins>old.wins or new.at is distinct from old.at) execute function public.quest_progress();
drop trigger if exists quest_progress on public.fish_book;
create trigger quest_progress after insert or update of caught on public.fish_book for each row execute function public.quest_progress();
drop trigger if exists quest_progress on public.farm_plots;
create trigger quest_progress after update of crop on public.farm_plots for each row
  when (old.crop is not null and new.crop is null and new.owner=old.owner) execute function public.quest_progress();
drop trigger if exists quest_progress on public.mine_runs;
create trigger quest_progress after insert or update of floor on public.mine_runs for each row execute function public.quest_progress();
drop trigger if exists quest_progress on public.profiles;
create trigger quest_progress after update of map on public.profiles for each row
  when (old.map is distinct from new.map) execute function public.quest_progress();

-- 최신 하루 부탁 함수의 본문은 보존하고 스위치만 먼저 본다.
do $$
declare def text:=pg_get_functiondef('public.favor_today()'::regprocedure);
begin
  if position('public.quest_enabled()' in def)=0 then
    if position('if coalesce((select c.value' in def)=0 then raise exception 'favor_today changed'; end if;
    execute replace(def,'if coalesce((select c.value','if public.quest_enabled() then return null; end if;'||chr(10)||'  if coalesce((select c.value');
  end if;
end;
$$;

revoke execute on function public.quest_enabled(),public.quest_validate(),public.quest_valid(text),public.quest_visible(uuid,text[]),
 public.quest_goals(public.player_quests),public.quest_ready(jsonb),public.quest_cast(text[]),public.quest_offers(uuid),
 public.quest_progress(),public.quest_book(),public.quest_open(text,text),public.quest_next(text,jsonb),public.quest_quit(text)
 from public,anon,authenticated;
grant execute on function public.quest_book(),public.quest_open(text,text),public.quest_next(text,jsonb),public.quest_quit(text) to authenticated;
notify pgrst,'reload schema';
