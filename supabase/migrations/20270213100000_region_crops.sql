-- 지역 작물. 켜기와 끄기는 content_settings의 crops.on 값 한 줄로 한다.
begin;
set local lock_timeout = '5s';

insert into public.content_settings(key, value, min_value, max_value, enabled, note)
values ('crops.on', 0, 0, 1, true, '지역 씨앗과 음식, 선물 및 부탁')
on conflict (key) do nothing;

-- 기존 가격 제약에 맞춰 price는 양수로 두되 농협의 구매와 일괄 판매 양쪽에서 제외한다.
insert into public.crops(id,name,grow_seconds,price,yield,sort,sell_price) values
  ('wildberry','들딸기',3600,1,4,7,0),
  ('starbean','별콩',14400,1,4,8,0),
  ('moonpumpkin','달호박',28800,1,4,9,0),
  ('firepepper','불고추',43200,1,4,10,0),
  ('rosewheat','장미밀',86400,1,4,11,0)
on conflict (id) do nothing;

insert into public.foods(id,name,station,seconds,stat,pct,needs,enabled,sort) values
  ('berry_salad','들딸기 샐러드','counter',60,'hp',5,'[{"k":"crop","id":"wildberry","n":2},{"k":"crop","id":"carrot","n":1}]',false,22),
  ('starbean_soup','별콩 수프','stove',120,'luc',6,'[{"k":"crop","id":"starbean","n":2},{"k":"crop","id":"corn","n":1}]',false,23),
  ('moon_gratin','달호박 그라탱','oven',180,'def',7,'[{"k":"crop","id":"moonpumpkin","n":2},{"k":"crop","id":"potato","n":1}]',false,24),
  ('chili_carp','불고추 붕어찜','stove',240,'atk',9,'[{"k":"crop","id":"firepepper","n":2},{"k":"stash","id":"rebel_carp","n":1}]',false,25),
  ('wheat_sweetfish','장미밀 은어구이','oven',300,'agi',10,'[{"k":"crop","id":"rosewheat","n":2},{"k":"fish","id":"sweetfish","n":1}]',false,26)
on conflict (id) do nothing;

create table if not exists public.region_crops (
  crop text primary key references public.crops(id),
  dish text unique not null references public.foods(id),
  lands text[] not null,
  people text[] not null
);
insert into public.region_crops values
  ('wildberry','berry_salad','{plain,forest,marsh}','{shepherd,trapper,lamplighter}'),
  ('starbean','starbean_soup','{cliff,prism,cloud,star}','{watcher,mirrorkeeper,rosekeeper,ringsmith}'),
  ('moonpumpkin','moon_gratin','{bone,cave,abyss}','{duneguide,cavepainter,letterdiver}'),
  ('firepepper','chili_carp','{dragon,volcano,hell}','{eggkeeper,glassblower,gatekeeper}'),
  ('rosewheat','wheat_sweetfish','{castle}','{namekeeper}')
on conflict (crop) do nothing;

create table if not exists public.player_region_seeds (
  player uuid references public.profiles(id) on delete cascade,
  crop text references public.region_crops(crop),
  primary key(player,crop)
);
create table if not exists public.region_favor_weights (
  npc_id text, favor_id text, original integer not null, primary key(npc_id,favor_id)
);
alter table public.region_crops enable row level security;
alter table public.player_region_seeds enable row level security;
alter table public.region_favor_weights enable row level security;
revoke all on public.region_crops, public.player_region_seeds, public.region_favor_weights from public, anon, authenticated;

insert into public.content_gift_bundles(id,item_kind,item,count,sort,enabled)
select 'cr_'||r.crop,'crop',r.crop,1,300+c.sort,false from public.region_crops r join public.crops c on c.id=r.crop
union all
select 'fd_'||r.dish,'food',r.dish,1,320+c.sort,false from public.region_crops r join public.crops c on c.id=r.crop
on conflict(id) do nothing;

-- 인물 표가 나중에 채워져도 같은 선물이 연결된다.
create or replace function public.region_crop_gifts() returns void
language sql set search_path='' as $$
  insert into public.content_gift_prefs(npc_id,bundle_id)
  select n.id,b.id from public.region_crops r
    join public.content_npcs n on n.id=any(r.people)
    join public.content_gift_bundles b on b.id in ('cr_'||r.crop,'fd_'||r.dish)
  on conflict(npc_id,bundle_id) do nothing;
$$;
create or replace function public.region_crop_people() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform public.region_crop_gifts();
  return null;
end $$;
drop trigger if exists region_crop_people on public.content_npcs;
create trigger region_crop_people after insert on public.content_npcs
for each statement execute function public.region_crop_people();
select public.region_crop_gifts();

-- 최초 승리와 이미 이긴 사람에게 같은 경로를 쓴다. 기록을 새로 넣었을 때만 세 알.
create or replace function public.region_first_seeds(who uuid) returns void
language sql set search_path='' as $$
  with first_win as (
    insert into public.player_region_seeds(player,crop)
    select p.player,r.crop from public.player_plains p join public.region_crops r on p.beaten ?| r.lands
    where who is null or p.player=who
    on conflict do nothing returning player,crop
  )
  insert into public.farm_stock as s(player,kind,crop,count)
    select player,'seed',crop,3 from first_win
    on conflict(player,kind,crop) do update set count=s.count+excluded.count;
$$;

create or replace function public.region_seed_win() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.beaten <> '{}' and (tg_op='INSERT' or old.beaten is distinct from new.beaten)
     and exists(select from public.content_settings where key='crops.on' and enabled and value=1) then
    perform public.region_first_seeds(new.player);
  end if;
  return null;
end $$;
drop trigger if exists region_seed_win on public.player_plains;
create trigger region_seed_win after insert or update of beaten on public.player_plains
for each row execute function public.region_seed_win();

-- 보물 장비의 출처(판, 칸)는 유일하다. 빈 상자나 같은 응답 재전송은 장비를 새로 넣지 않는다.
create or replace function public.region_seed_chest() returns trigger
language plpgsql security definer set search_path='' as $$
declare seed text;
begin
  if not exists(select from public.content_settings where key='crops.on' and enabled and value=1) then return null; end if;
  select r.crop into seed from public.player_runs p
    join public.region_crops r on p.land=any(r.lands)
    join public.player_region_seeds w on w.player=p.player and w.crop=r.crop
    where p.id=new.source_run and p.player=new.player and p.road->new.source_node->>'kind'='chest';
  if found and random()<0.20 then
    insert into public.farm_stock as s(player,kind,crop,count) values(new.player,'seed',seed,1)
      on conflict(player,kind,crop) do update set count=s.count+1;
  end if;
  return null;
end $$;
drop trigger if exists region_seed_chest on public.player_run_gear;
create trigger region_seed_chest after insert on public.player_run_gear
for each row when (new.source_node is not null) execute function public.region_seed_chest();

create or replace function public.region_crops_switch() returns trigger
language plpgsql security definer set search_path='' as $$
declare active boolean:=new.enabled and new.value=1;
begin
  update public.foods f set enabled=active from public.region_crops r where f.id=r.dish;
  update public.content_gift_bundles b set enabled=active from public.region_crops r where b.id in ('cr_'||r.crop,'fd_'||r.dish);
  if active then
    perform public.region_first_seeds(null);
    insert into public.region_favor_weights
      select w.npc_id,w.favor_id,w.weight from public.content_favor_wants w join public.content_favor_items i on i.id=w.favor_id
      where i.item_kind in ('crop','fish','food') or (i.item_kind='stash' and i.item in ('plain_rock','chewed_rock','lone_sock','rebel_carp'))
      on conflict do nothing;
  end if;
  update public.content_favor_wants w set weight=case when not active then s.original
    when i.item in ('plain_rock','chewed_rock','lone_sock') then 1
    when i.item_kind='food' then 4 else 5 end
  from public.region_favor_weights s join public.content_favor_items i on i.id=s.favor_id
  where w.npc_id=s.npc_id and w.favor_id=s.favor_id;
  return null;
end $$;
drop trigger if exists region_crops_switch on public.content_settings;
create trigger region_crops_switch after update of value,enabled on public.content_settings
for each row when (new.key='crops.on') execute function public.region_crops_switch();

revoke execute on function public.region_crop_gifts(), public.region_crop_people(), public.region_first_seeds(uuid),
  public.region_seed_win(), public.region_seed_chest(), public.region_crops_switch() from public, anon, authenticated;


-- 수확한 칸마다 독립적으로 한 번 굴린다. 구획을 한 번에 거둬도 같은 규칙이다.
create or replace function public.region_seed_yield() returns integer
language sql volatile set search_path='' as $$
  select case when random()<0.28 then 2 else 1 end;
$$;
revoke execute on function public.region_seed_yield() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.buy_seeds(seed text, amount integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  c public.crops%rowtype;
  cost numeric;
  new_gold numeric;
  new_count integer;
  cut numeric;
begin
  if amount is null or amount < 1 or amount > 1000 then
    raise exception 'bad amount';
  end if;
  select * into c from public.crops where id = seed and not exists (select from public.region_crops r where r.crop=seed);
  if not found then
    raise exception 'unknown crop';
  end if;
  cost := c.price::numeric * amount;
  -- 친밀도 할인(2026-12-12): 농협 직원. 한 개 값의 내림 × 개수
  cut := public.npc_discount_take(auth.uid(), 'seed', amount * div(c.price::numeric * public.npc_discount_bp(auth.uid(), 'seed'), 10000), cost);
  cost := cost - cut;
  update public.profiles set gold = gold - cost where id = auth.uid() and gold >= cost returning gold into new_gold;
  if not found then
    raise exception 'not enough gold';
  end if;
  insert into public.farm_stock as s (player, kind, crop, count) values (auth.uid(), 'seed', c.id, amount)
    on conflict (player, kind, crop) do update set count = s.count + excluded.count
    returning count into new_count;
  return jsonb_build_object('gold', new_gold::text, 'count', new_count, 'saved', cut::text);
end;
$function$;

CREATE OR REPLACE FUNCTION public.sell_crops()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  earned numeric;
  new_gold numeric;
begin
  select coalesce(sum(round(c.sell_price::numeric * greatest(50::numeric * s.count + s.stack, 0) / 50)), 0)
    into earned
  from public.farm_stock as s
  join public.crops as c on c.id = s.crop
  where s.player = auth.uid() and s.kind <> 'seed' and not exists (select from public.region_crops r where r.crop=s.crop);
  delete from public.farm_stock where player = auth.uid() and kind <> 'seed' and not exists (select from public.region_crops r where r.crop=farm_stock.crop);
  update public.profiles set gold = gold + earned where id = auth.uid() returning gold into new_gold;
  return jsonb_build_object('gold', new_gold::text, 'earned', earned::text);
end;
$function$;

CREATE OR REPLACE FUNCTION public.harvest_plot(px integer, py integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  seed_count integer;
  me public.profiles%rowtype;
  f public.farm_plots%rowtype;
  c public.crops%rowtype;
  grade text;
  got integer;
  gain bigint;
begin
  select * into strict me from public.profiles where id = auth.uid();
  if me.map <> 'farm' then
    raise exception 'not on the farm';
  end if;
  perform 1 from public.farm_stock s join public.region_crops t on t.crop=s.crop
    where s.player=me.id and s.kind='seed' order by s.crop for update of s;
  select * into f from public.farm_plots where x = px and y = py for update;
  if not found or f.owner <> me.id or f.crop is null then
    raise exception 'nothing to harvest';
  end if;
  select * into strict c from public.crops where id = f.crop;
  if now() < f.planted_at + c.grow_seconds * interval '1 second' then
    raise exception 'not ripe';
  end if;

  grade := case when f.praise > f.blame then 'praise' when f.blame > f.praise then 'blame' else 'normal' end;
  got := floor(c.yield * (1 + me.luk / 400.0) + random());
  gain := got::bigint * greatest(f.praise - f.blame, -50);
  insert into public.farm_stock as s (player, kind, crop, count, stack) values (me.id, grade, c.id, got, gain)
    on conflict (player, kind, crop) do update set count = s.count + excluded.count, stack = s.stack + excluded.stack;
  delete from public.crop_votes where x = px and y = py and planted_at = f.planted_at;
  update public.farm_plots set crop = null, planted_at = null, praise = 0, blame = 0 where x = px and y = py;
  if exists(select from public.region_crops where crop=c.id) then
    insert into public.farm_stock as s(player,kind,crop,count) values(me.id,'seed',c.id,public.region_seed_yield())
      on conflict(player,kind,crop) do update set count=s.count+excluded.count returning count into seed_count;
  end if;
  return jsonb_build_object('seed_count', seed_count, 'crop', c.id, 'grade', grade, 'count', got, 'stack', gain);
end;
$function$;

CREATE OR REPLACE FUNCTION public.tend_plots(px integer, py integer, seed text DEFAULT NULL::text, act text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  saved jsonb := '{}'::jsonb;
  back record;
  seed_count integer;
  me public.profiles%rowtype;
  sx integer;
  sy integer;
  seeds integer := 0;
  planted integer := 0;
  praised integer := 0;
  r record;
  ripe boolean;
  grade text;
  got integer;
  piles jsonb := '{}'::jsonb;
  pstacks jsonb := '{}'::jsonb;
  pile text;
  new_crop text;
  new_at timestamptz;
  new_praise integer;
  new_blame integer;
  changed boolean;
  last_at timestamptz;
  harvested jsonb;
  plots jsonb;
  do_harvest boolean;
  do_plant boolean;
  do_praise boolean;
begin
  -- 무엇을 할지(2026-11-28 농장 1-1): null이면 셋 다(옛 화면), 'harvest' 거두기만, 'plant' 심기만, 'praise' 칭찬만.
  if act is not null and act not in ('harvest', 'plant', 'praise') then
    raise exception 'bad act';
  end if;
  do_harvest := act is null or act = 'harvest';
  do_plant := act is null or act = 'plant';
  do_praise := act is null or act = 'praise';
  select * into strict me from public.profiles where id = auth.uid();
  if me.map <> 'farm' then
    raise exception 'not on the farm';
  end if;
  if px is null or py is null or not public.farm_is_plot(px, py) then
    raise exception 'not a plot';
  end if;
  -- 구획의 왼쪽 위 칸(farm_is_plot: 2~39칸 안에서 8칸마다 6칸이 땅)
  sx := 2 + (px - 2) / 8 * 8;
  sy := 2 + (py - 2) / 8 * 8;

  perform 1 from public.farm_stock s join public.region_crops t on t.crop=s.crop
    where s.player=me.id and s.kind='seed' order by s.crop for update of s;
  -- 씨앗: 줄을 잠그고 가진 수를 읽는다(plant_crop과 같은 차례: 씨앗 줄 → 땅 줄).
  if seed is not null and do_plant then
    if not exists (select 1 from public.crops where id = seed) then
      raise exception 'unknown crop';
    end if;
    select s.count into seeds from public.farm_stock as s
      where s.player = me.id and s.kind = 'seed' and s.crop = seed
      for update;
    seeds := coalesce(seeds, 0);
  end if;

  -- 칸마다 마지막 모습을 셈해 한 번만 고친다(실시간 알림이 칸마다 하나).
  for r in
    select f.x, f.y, f.crop, f.planted_at, f.praise, f.blame, c.yield, c.grow_seconds, exists(select from public.region_crops z where z.crop=f.crop) as local_crop
    from public.farm_plots as f
    left join public.crops as c on c.id = f.crop
    where f.owner = me.id and f.x between sx and sx + 5 and f.y between sy and sy + 5
    order by f.y, f.x
    for update of f
  loop
    new_crop := r.crop;
    new_at := r.planted_at;
    new_praise := r.praise;
    new_blame := r.blame;
    changed := false;

    -- 1. 다 자란 것을 거둔다(harvest_plot과 같은 식). 스택은 작물마다 칭찬 − 비난(−50에서 멈춤).
    ripe := r.crop is not null and now() >= r.planted_at + r.grow_seconds * interval '1 second';
    if ripe and do_harvest then
      if r.local_crop then
        saved := jsonb_set(saved, array[r.crop], to_jsonb(coalesce((saved->>r.crop)::integer,0)+public.region_seed_yield()));
      end if;
      grade := case when r.praise > r.blame then 'praise' when r.blame > r.praise then 'blame' else 'normal' end;
      got := floor(r.yield * (1 + me.luk / 400.0) + random());
      pile := r.crop || ':' || grade;
      piles := jsonb_set(piles, array[pile], to_jsonb(coalesce((piles ->> pile)::integer, 0) + got));
      pstacks := jsonb_set(pstacks, array[pile], to_jsonb(coalesce((pstacks ->> pile)::bigint, 0) + got::bigint * greatest(r.praise - r.blame, -50)));
      delete from public.crop_votes as v where v.x = r.x and v.y = r.y and v.planted_at = r.planted_at;
      new_crop := null;
      new_at := null;
      new_praise := 0;
      new_blame := 0;
      changed := true;
    end if;

    -- 2. 빈 칸에 든 씨앗을 심는다. 블록이 놓인 칸은 건너뛴다.
    if do_plant and new_crop is null and seeds > 0
      and not exists (select 1 from public.blocks as b where b.map = 'farm' and b.x = r.x and b.y = r.y) then
      new_crop := seed;
      new_at := now();
      new_praise := 0;
      new_blame := 0;
      seeds := seeds - 1;
      planted := planted + 1;
      changed := true;
    end if;

    -- 3. 자라는 것을 칭찬한다. 내가 30분 안에 누른 작물과 거두지 않은 다 자란 작물은 건너뛴다(vote_crop과 같음).
    if do_praise and new_crop is not null and not (ripe and new_at = r.planted_at) then
      last_at := null;
      if new_at = r.planted_at then
        select v.voted_at into last_at from public.crop_votes as v
          where v.x = r.x and v.y = r.y and v.planted_at = new_at and v.voter = me.id;
      end if;
      if last_at is null or last_at <= now() - interval '30 minutes' then
        insert into public.crop_votes (x, y, planted_at, voter, voted_at) values (r.x, r.y, new_at, me.id, now())
          on conflict (x, y, planted_at, voter) do update set voted_at = excluded.voted_at;
        new_praise := new_praise + 1;
        praised := praised + 1;
        changed := true;
      end if;
    end if;

    if changed then
      update public.farm_plots
        set crop = new_crop, planted_at = new_at, praise = new_praise, blame = new_blame
        where x = r.x and y = r.y;
    end if;
  end loop;

  -- 거둔 것을 쌓고, 쓴 씨앗을 뺀다.
  for pile in select jsonb_object_keys(piles) loop
    insert into public.farm_stock as s (player, kind, crop, count, stack)
      values (me.id, split_part(pile, ':', 2), split_part(pile, ':', 1), (piles ->> pile)::integer, (pstacks ->> pile)::bigint)
      on conflict (player, kind, crop) do update set count = s.count + excluded.count, stack = s.stack + excluded.stack;
  end loop;
  if planted > 0 then
    update public.farm_stock as s set count = seeds where s.player = me.id and s.kind = 'seed' and s.crop = seed;
  end if;

  -- 재파종까지 끝난 수량에 칸마다 남긴 씨앗을 더한다.
  for back in select * from jsonb_each_text(saved) order by key loop
    insert into public.farm_stock as s(player,kind,crop,count) values(me.id,'seed',back.key,back.value::integer)
      on conflict(player,kind,crop) do update set count=s.count+excluded.count returning count into seed_count;
    saved := jsonb_set(saved, array[back.key], to_jsonb(seed_count));
    if back.key=seed and do_plant then seeds:=seed_count; end if;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('crop', split_part(key, ':', 1), 'grade', split_part(key, ':', 2), 'count', value::integer,
      'stack', (pstacks ->> key)::bigint)), '[]'::jsonb)
    into harvested
  from jsonb_each_text(piles);
  select coalesce(jsonb_agg(jsonb_build_object('x', f.x, 'y', f.y, 'crop', f.crop, 'planted_at', f.planted_at, 'praise', f.praise, 'blame', f.blame)), '[]'::jsonb)
    into plots
  from public.farm_plots as f
  where f.owner = me.id and f.x between sx and sx + 5 and f.y between sy and sy + 5;

  return jsonb_build_object(
    'saved_seeds', saved,
    'harvested', harvested,
    'planted', planted,
    'praised', praised,
    'seeds', case when seed is null or not do_plant then null else seeds end,
    'plots', plots
  );
end;
$function$;

commit;
