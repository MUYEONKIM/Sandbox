-- 음식 잇기(2026-12-27 묶음 2-가 이어서): 요리(20261227100000_cooking.sql)와 하트 이벤트·하루 부탁(20261227200000, 20261227210000)을 잇는다.
-- 먼저 있어야 하는 것: 위 세 SQL. 두 번 실행해도 결과가 같다.
-- 1. hit_player: 공격 금지 맵에 주방(kitchen) 한 칸(성형외과 때와 같은 꼴). 본문은 운영 정의 그대로.
-- 2. ai_talk_facts: 받은 선물이 음식이면 foods.name으로 읽는다(전에는 '작은 물건').
-- 3. heart_flags: '옥수수_수프를_가짐'을 음식 가방의 corn_soup으로 본다(전에는 늘 거짓).
-- 4. 하루 부탁에 음식: content_favor_items.item_kind에 food, 음식 부탁 여섯(골드 = 재료 파는 값의 합 × 1.5, 물고기 무리는 그 무리에서 가장 싼 것),
--    그 음식을 좋아하는 NPC에게 붙인다. 음식 부탁의 무게는 1, 그 밖의 부탁은 1 → 3으로 올려 음식이 덜 나오게 한다.
--    favor_what·favor_today·favor_give에 음식 줄(favor_give는 food_take로 뺀다). 음식을 파는 길은 없다.
begin;
set local lock_timeout = '5s';

-- 하루 부탁: 물건 종류에 음식
alter table public.content_favor_items drop constraint if exists content_favor_items_item_kind_check;
alter table public.content_favor_items add constraint content_favor_items_item_kind_check check (item_kind in ('crop', 'stash', 'fish', 'food'));
comment on column public.content_favor_items.item_kind is 'crop 작물(보통 등급), stash 작업장 자원, fish 낚은 물고기, food 만든 음식';

-- 음식 부탁 여섯: 켜 둔 음식 가운데 재료가 쉬운 것. 골드는 지금 표의 파는 값으로 셈한다(처음 넣을 때만, 뒤에 고친 값은 건드리지 않는다)
insert into public.content_favor_items (id, item_kind, item, count, gold, note)
  select f.id || '_1', 'food', f.id, 1,
    round(1.5 * (select sum((n ->> 'n')::integer * case n ->> 'k'
      when 'crop' then (select c.sell_price from public.crops c where c.id = n ->> 'id')
      when 'stash' then (select l.price from public.loot l where l.item = n ->> 'id')
      when 'fish' then (select k.price from public.fish_kinds k where k.id = n ->> 'id')
      when 'fishgroup' then (select min(k.price) from public.fish_kinds k
        where n ->> 'id' = 'any' or (n ->> 'id' in ('fresh', 'sea') and k.water = n ->> 'id') or (n ->> 'id' = 'rare' and k.rarity in ('rare', 'epic'))) end)
      from jsonb_array_elements(f.needs) n))::integer,
    '음식 부탁. 골드 = 재료 파는 값의 합 × 1.5'
  from public.foods f
  where f.id in ('baked_potato', 'grilled_corn', 'fish_skewer', 'carrot_stirfry', 'potato_soup', 'corn_soup') and f.enabled
on conflict (id) do nothing;

-- 그 음식을 좋아하는 NPC에게 붙인다(무게 1)
insert into public.content_favor_wants (npc_id, favor_id, weight)
  select p.npc_id, i.id, 1 from public.content_favor_items i join public.content_gift_prefs p on p.bundle_id = 'fd_' || i.item
  where i.item_kind = 'food' and i.item in ('baked_potato', 'grilled_corn', 'fish_skewer', 'carrot_stirfry', 'potato_soup', 'corn_soup')
on conflict (npc_id, favor_id) do nothing;

-- 그 밖의 부탁은 무게 1 → 3(음식 부탁이 덜 나오게)
update public.content_favor_wants w set weight = 3, updated_at = now()
  where w.weight = 1 and exists (select 1 from public.content_favor_items i where i.id = w.favor_id and i.item_kind <> 'food');

create or replace function public.hit_player(target uuid, weapon text DEFAULT 'pistol'::text, gear bigint DEFAULT NULL::bigint, shot bigint DEFAULT NULL::bigint, pellets integer DEFAULT 1)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  attacker public.profiles%rowtype;
  victim public.profiles%rowtype;
  arm public.weapons%rowtype;
  g public.gear%rowtype;
  lvl integer := 0;
  cur_mag integer;
  cur_mag_at timestamptz;
  cur_shot bigint;
  cur_pellets integer;
  damage bigint;
  remaining bigint;
  victim_karma integer;
  attacker_karma integer;
  share numeric;
  loot record;
  take integer;
  taken jsonb := '[]'::jsonb;
  gold_take numeric := 0;
  cut numeric := 0;
begin
  if target = auth.uid() then
    raise exception 'invalid target';
  end if;
  -- 정각이 지났으면 랭킹 칭호를 먼저 다시 정한다(프로필을 잠그기 전에, 2026-11-28).
  perform public.refresh_rank_titles();

  select * into arm from public.weapons as x where x.id = weapon;
  if not found then
    raise exception 'unknown weapon';
  end if;
  if pellets is null or pellets < 1 or pellets > arm.pellets then
    raise exception 'too many pellets';
  end if;

  -- 서로 동시에 맞혀도 교착되지 않도록 항상 같은 순서로 잠근다.
  perform 1 from public.profiles where id in (auth.uid(), target) order by id for update;

  select * into strict attacker from public.profiles where id = auth.uid();
  if attacker.hp <= 0 then
    raise exception 'shooter is down';
  end if;
  if weapon = 'pistol' then
    cur_mag := attacker.pistol_mag;
    cur_mag_at := attacker.pistol_mag_at;
    cur_shot := attacker.pistol_shot;
    cur_pellets := attacker.pistol_pellets;
  else
    if hit_player.gear is null then
      select * into g from public.gear as x where x.player = attacker.id and x.kind = weapon order by x.id limit 1 for update;
    else
      select * into g from public.gear as x where x.id = hit_player.gear and x.player = attacker.id and x.kind = weapon for update;
    end if;
    if not found then
      raise exception 'weapon not owned';
    end if;
    lvl := g.level;
    cur_mag := g.mag_used;
    cur_mag_at := g.mag_at;
    cur_shot := g.last_shot;
    cur_pellets := g.shot_pellets;
  end if;

  select * into victim from public.profiles where id = target;
  -- 공격 금지: 시작마을과 그 안의 상점(mart)·대장간(smithy)·노동청(labor)·농협(farmcoop)·성형외과(clinic, 2026-12-06)·주방(kitchen, 2026-12-27) 안 맵, 캠프파이어 맵(campfire, 2026-11-28), 모험 맵(id가 adv_로 시작), 빌라(id가 villa로 시작, 2026-11-27).
  if not found or victim.map <> attacker.map or victim.hp <= 0 or attacker.map in ('plains', 'mart', 'smithy', 'labor', 'farmcoop', 'clinic', 'kitchen', 'campfire')
    or left(attacker.map, 4) = 'adv_' or left(attacker.map, 5) = 'villa' or left(attacker.map, 4) = 'home' then
    return null;
  end if;

  if shot is not null and shot = cur_shot then
    -- 같은 사격의 다른 사람(산탄): 간격과 탄창은 이미 셌다. 알 수 합만 본다.
    if cur_pellets + pellets > arm.pellets then
      raise exception 'too many pellets';
    end if;
    cur_pellets := cur_pellets + pellets;
  else
    -- 네트워크 지연으로 몰려 오는 요청을 감안해 발사 간격의 60%까지 봐준다.
    if attacker.last_hit_at > now() - arm.cooldown_ms * interval '0.6 milliseconds' then
      raise exception 'too fast';
    end if;
    if arm.magazine is not null then
      -- 재장전 시간의 80%를 쉬었으면 재장전했을 수 있으니 새 탄창으로 센다.
      if cur_mag_at <= now() - arm.reload_ms * interval '0.8 milliseconds' then
        cur_mag := 0;
      end if;
      if cur_mag >= arm.magazine then
        raise exception 'reloading';
      end if;
      cur_mag := cur_mag + 1;
      cur_mag_at := now();
    end if;
    cur_shot := shot;
    cur_pellets := pellets;
    update public.profiles set last_hit_at = now() where id = attacker.id;
  end if;

  if weapon = 'pistol' then
    update public.profiles
      set pistol_mag = cur_mag, pistol_mag_at = cur_mag_at, pistol_shot = cur_shot, pistol_pellets = cur_pellets
      where id = attacker.id;
  else
    update public.gear as x
      set mag_used = cur_mag, mag_at = cur_mag_at, last_shot = cur_shot, shot_pellets = cur_pellets
      where x.id = g.id;
  end if;

  if random() < least(0.6, victim.agi::numeric / (victim.agi + 1000)) then
    perform realtime.send(jsonb_build_object('id', target), 'dodge', 'world-chat', true);
    return victim.hp;
  end if;

  -- 킬 1~3위 칭호를 단 사람은 사람에게 받는 피해가 10·6·3% 준다(2026-11-28, ranking-titles.md 3-5). 식 맨 끝에 곱한다.
  select coalesce(max(f.pvp_cut), 0) into cut from public.worn_title_fx(victim.id) as f;
  -- 피해는 정수라서 소수점 아래는 그 확률만큼 1을 더한다. 체력보다 큰 피해는 체력만큼으로 줄여 bigint를 넘지 않게 한다.
  damage := least(victim.hp, greatest(1, floor(
    arm.damage * pellets * power(1.03::numeric, lvl) * (1 + attacker.str * 0.001) * 1000 / (1000 + victim.def) * (1 - cut) + random()::numeric
  )));

  update public.profiles set hp = greatest(hp - damage, 0) where id = target returning hp into remaining;

  -- world-chat은 클라이언트가 쓸 수 없는 채널이라 체력 값을 위조할 수 없다.
  perform realtime.send(
    jsonb_build_object('id', target, 'hp', remaining, 'max', victim.max_hp),
    'hp',
    'world-chat',
    true
  );

  if remaining = 0 then
    perform public.gain_exp(attacker.id, 10000);
    update public.profiles set kills = kills + 1 where id = attacker.id;
    update public.profiles set deaths = deaths + 1 where id = target;

    victim_karma := public.karma_now(victim.karma, victim.karma_at);
    attacker_karma := public.karma_now(attacker.karma, attacker.karma_at);

    if victim_karma > 0 then
      -- 현상범을 잡았다: 현상금을 넘기고 현상범의 악업을 1 내린다. 잡은 사람의 악업은 그대로다.
      share := case victim_karma when 1 then 0.01 when 2 then 0.05 when 3 then 0.10 when 4 then 0.20 else 0.30 end;
      for loot in select item, count from public.stash where player = target loop
        take := floor(loot.count * share);
        continue when take <= 0;
        -- share가 1보다 작아 take는 늘 count보다 작으므로 0개가 남는 일은 없다.
        update public.stash set count = count - take where player = target and item = loot.item;
        insert into public.stash (player, item, count) values (attacker.id, loot.item, take)
          on conflict (player, item) do update set count = public.stash.count + excluded.count;
        taken := taken || jsonb_build_object('item', loot.item, 'count', take);
      end loop;
      gold_take := floor(victim.gold * share);
      update public.profiles set gold = gold - gold_take, karma = victim_karma - 1, karma_at = now() where id = target;
      update public.profiles set gold = gold + gold_take where id = attacker.id;
      perform realtime.send(
        jsonb_build_object('killer', attacker.id, 'victim', target, 'gold', gold_take::text, 'items', taken),
        'bounty',
        'world-chat',
        true
      );
    else
      update public.profiles set karma = least(attacker_karma + 1, 5), karma_at = now() where id = attacker.id;
    end if;

    -- wanted는 잡힌 사람의 악업 단계(0이면 현상범이 아니었음). 받은 클라이언트는 현상범 명단을 다시 읽는다.
    perform realtime.send(
      jsonb_build_object('kind', 'kill', 'killer', attacker.nickname, 'victim', victim.nickname, 'wanted', victim_karma),
      'notice',
      'world-chat',
      true
    );
  end if;
  return remaining;
end;
$function$;

create or replace function public.ai_talk_facts(who uuid, target_npc text, today date, cfg jsonb)
 RETURNS TABLE(key text, say text, weight numeric)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with me as (
    select p.*, today - public.ai_num(cfg, 'ai.facts_days', 14)::integer as since from public.profiles p where p.id = who
  ), happened as (
    select 'map:' || v.map as key, (v.first_at at time zone 'Asia/Seoul')::date as day, v.name || '에 다녀옴' as say
    from public.player_map_visits v where v.player = who
    union all
    select 'gift:' || a.last_gift_day || ':' || a.last_gift, a.last_gift_day, '이 NPC에게 선물을 줌: ' || coalesce(
      case g.item_kind when 'stash' then (select l.name from public.loot l where l.item = g.item)
        when 'crop' then (select c.name from public.crops c where c.id = g.item)
        when 'potion' then (select o.name from public.potions o where o.id = g.item)
        when 'treat' then '펫 간식'
        when 'souvenir' then (select s.name from public.content_souvenirs s where s.id = g.item)
        when 'food' then (select f.name from public.foods f where f.id = g.item) end, '작은 물건')
    from public.npc_affinity a join public.content_gift_bundles g on g.id = a.last_gift
    where a.player = who and a.npc = target_npc and a.last_gift_day < today
    union all
    select 'forge:' || p.best_forge, (p.best_forge_at at time zone 'Asia/Seoul')::date, '무기를 +' || p.best_forge || '까지 강화함'
    from me p where p.best_forge >= 5 and p.best_forge_at is not null
    union all
    select 'boss:' || b.zone, (b.first_at at time zone 'Asia/Seoul')::date, '모험에서 보스를 이김: ' || z.name
    from public.adventure_bosses b join public.adventure_zones z on z.id = b.zone where b.player = who
    union all
    -- 하트 이벤트(2026-12-24): 이 NPC와 본 장면
    select 'heart:' || h.npc || ':' || h.seq, (h.seen_at at time zone 'Asia/Seoul')::date, s.fact
    from public.player_heart_scenes h join public.content_heart_scenes s on s.npc_id = h.npc and s.seq = h.seq
    where h.player = who and h.npc = target_npc and h.seen_at is not null and s.enabled and s.fact <> ''
  )
  select h.key, public.ai_day_word(today - h.day) || ' ' || h.say, 3
  from (select x.*, row_number() over (partition by split_part(x.key, ':', 1) order by x.day desc, x.key) as nth from happened x, me where x.day between me.since and today) h
  where h.nth <= 3
  union all
  select 'level:' || floor(p.level), '플레이어의 지금 레벨은 ' || floor(p.level), 1 from me p where p.level between 10 and 9999999
  union all
  -- 펫 이름은 플레이어가 지은 글이라 글자와 낱말을 보고, 닉네임이 들어 있으면 이름을 뺀다
  select 'pet:' || k.kind || ':' || coalesce(k.name, ''), '플레이어가 키우는 펫: ' || k.kind || coalesce(', 이름은 ' || k.name, ''), 1
  from (
    select n.kind, case when c.name <> n.kind and c.name ~ '^[가-힣A-Za-z0-9 ]+$' and public.ai_talk_bad_words(c.name, null) is null
        and strpos(lower(replace(c.name, ' ', '')), lower(replace(p.nickname, ' ', ''))) = 0
        and strpos(lower(replace(p.nickname, ' ', '')), lower(replace(c.name, ' ', ''))) = 0 then c.name end as name
    from me p
    join (values ('dog', '황토색 강아지'), ('dog_brown', '갈색 강아지'), ('cat', '고양이'), ('blackcat', '검은 고양이'),
      ('rabbit', '토끼'), ('fox', '여우'), ('panda', '판다'), ('penguin', '펭귄')) n(id, kind) on n.id = p.pet
    left join public.pet_care c on c.player = p.id
  ) k
  union all
  select 'home', '플레이어는 빌라에 방이 있음', 1 from me p where exists (select 1 from public.villa_rooms r where r.owner = p.id)
  union all
  select 'farm:' || f.crop, '플레이어가 농장에 심어 둔 것: ' || c.name, 1
  from (select l.crop from public.farm_plots l where l.owner = who and l.crop is not null order by l.planted_at desc nulls last limit 1) f
  join public.crops c on c.id = f.crop;
$function$;

create or replace function public.heart_flags(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    '물고기를_낚은_적', exists (select 1 from public.fish_book b where b.player = who and b.caught > 0),
    '물고기를_가짐', exists (select 1 from public.fish_stock t where t.player = who and t.count > 0),
    '감자를_거둔_적', exists (select 1 from public.farm_stock f where f.player = who and f.crop = 'potato' and f.kind <> 'seed'),
    -- 요리(2026-12-27): 음식 가방에 옥수수 수프가 있는지. 장면은 가진 것만 보고 가져가지 않는다
    '옥수수_수프를_가짐', exists (select 1 from public.food_stock s where s.player = who and s.food = 'corn_soup' and s.count > 0),
    -- 아래 둘은 아직 없는 놀이라 늘 거짓이다(광산, 주방 설비)
    '주석을_캔_적', false,
    '구리_팬이_있음', false);
$function$;

create or replace function public.favor_what(item_kind text, item text, amount integer)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select coalesce(case item_kind when 'crop' then (select c.name from public.crops c where c.id = item)
      when 'stash' then (select l.name from public.loot l where l.item = favor_what.item)
      when 'fish' then (select k.name from public.fish_kinds k where k.id = item)
      when 'food' then (select f.name from public.foods f where f.id = item) end, '물건')
    || ' ' || amount || case when item_kind = 'fish' then '마리' else '개' end;
$function$;

create or replace function public.favor_today()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  local_now timestamp := now() at time zone 'Asia/Seoul';
  today date := local_now::date;
  r public.player_favors%rowtype;
  prev public.player_favors%rowtype;
  met boolean;
  who text;
  want public.content_favor_items%rowtype;
  have integer;
  what text;
  ask text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if coalesce((select c.value from public.content_settings c where c.key = 'favor.on' and c.enabled), 1) < 1 then
    return null;
  end if;
  select f.* into r from public.player_favors f where f.player = me and f.day = today;
  if not found then
    -- 한 계정의 요청을 줄 세운다
    perform 1 from public.profiles p where p.id = me for update;
    select f.* into prev from public.player_favors f where f.player = me and f.day < today order by f.day desc limit 1;
    -- 부탁할 수 있는 사람: 켜진 물건 줄이 있는 NPC. 말을 해 본 사람이 있으면 그 가운데서, 없으면 시작마을 주민 가운데서
    met := exists (select 1 from public.npc_affinity a join public.content_npcs n on n.id = a.npc where a.player = me and n.enabled
      and exists (select 1 from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id where w.npc_id = n.id and w.enabled and i.enabled));
    select n.id into who from public.content_npcs n
      where n.enabled
        and exists (select 1 from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id where w.npc_id = n.id and w.enabled and i.enabled)
        and case when met then exists (select 1 from public.npc_affinity a where a.player = me and a.npc = n.id)
          else n.kind = 'resident' and 'plains' = any (n.maps) end
      order by (n.id is not distinct from prev.npc), random() limit 1;
    if who is null then
      return null;
    end if;
    -- 물건: 어제와 다른 물건, 다른 종류를 먼저. 그다음은 무게대로
    select i.* into want from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id
      where w.npc_id = who and w.enabled and i.enabled
      order by (i.id is not distinct from prev.favor_id), (i.item_kind is not distinct from prev.item_kind), -ln(1.0 - random()) / w.weight limit 1;
    insert into public.player_favors (player, day, npc, favor_id, item_kind, item, count, gold, line)
      values (me, today, who, want.id, want.item_kind, want.item, want.count, want.gold, floor(random() * 1000)::integer)
      on conflict (player, day) do nothing;
    select f.* into r from public.player_favors f where f.player = me and f.day = today;
    delete from public.player_favors f where f.player = me and f.day < today - 30;
  end if;
  what := public.favor_what(r.item_kind, r.item, r.count);
  have := coalesce(case r.item_kind
    when 'crop' then (select s.count from public.farm_stock s where s.player = me and s.kind = 'normal' and s.crop = r.item)
    when 'stash' then (select s.count from public.stash s where s.player = me and s.item = r.item)
    when 'fish' then (select s.count from public.fish_stock s where s.player = me and s.fish = r.item)
    when 'food' then (select s.count from public.food_stock s where s.player = me and s.food = r.item) end, 0);
  select l.text into ask from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'ask' and l.enabled
    order by l.sort offset r.line % greatest((select count(*) from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'ask' and l.enabled), 1)::integer limit 1;
  return jsonb_build_object(
    'day', today, 'npc', r.npc, 'name', (select n.name from public.content_npcs n where n.id = r.npc),
    'kind', r.item_kind, 'item', r.item, 'count', r.count, 'what', what, 'have', have, 'done', r.done_at is not null,
    'ask', replace(coalesce(ask, '{물건}'), '{물건}', what),
    'left', floor(extract(epoch from (today + 1)::timestamp - local_now) * 1000));
end;
$function$;

create or replace function public.favor_give()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
  here text;
  r public.player_favors%rowtype;
  taken jsonb;
  left_count integer;
  pts integer;
  got integer := 0;
  total numeric;
  now_points integer;
  thanks text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if coalesce((select c.value from public.content_settings c where c.key = 'favor.on' and c.enabled), 1) < 1 then
    raise exception 'off';
  end if;
  -- 계정 줄을 잠가 한 계정의 요청을 줄 세운다(동시에 두 번 불러도 한 번만)
  select p.map into here from public.profiles p where p.id = me for update;
  select f.* into r from public.player_favors f where f.player = me and f.day = today for update;
  if not found then
    raise exception 'none';
  end if;
  if r.done_at is not null then
    raise exception 'done';
  end if;
  if here is null or not (here = any (public.npc_maps(r.npc))) then
    raise exception 'not here';
  end if;
  if r.item_kind = 'fish' then
    update public.fish_stock t set count = t.count - r.count where t.player = me and t.fish = r.item and t.count >= r.count
      returning t.count into left_count;
    if not found then
      raise exception 'not enough';
    end if;
    taken := jsonb_build_object('kind', 'fish', 'item', r.item, 'count', r.count, 'left', left_count);
  elsif r.item_kind = 'food' then
    -- 음식(2026-12-27): 음식 가방에서 뺀다. 모자라면 not enough
    taken := public.food_take(me, r.item, r.count);
  else
    taken := public.letter_gift_take(me, jsonb_build_object('kind', r.item_kind, 'item', r.item, 'count', r.count)
      || case when r.item_kind = 'crop' then jsonb_build_object('grade', 'normal') else '{}'::jsonb end);
  end if;
  -- 친밀도: 상한에 걸리면 들어가는 만큼만(2 → 1 → 0). 말을 해 본 적이 없으면 오르지 않는다.
  pts := coalesce((select c.points from public.content_affinity_actions c where c.action = 'favor' and c.enabled), 0);
  while pts > 0 loop
    begin
      got := public.npc_add_points(me, r.npc, 'favor', pts);
      exit;
    exception when raise_exception then
      got := 0;
      if sqlerrm <> 'limit' then
        exit;
      end if;
      pts := pts - 1;
    end;
  end loop;
  update public.profiles p set gold = p.gold + r.gold where p.id = me returning p.gold into total;
  update public.player_favors f set done_at = now(), gain = got where f.player = me and f.day = today;
  select a.points into now_points from public.npc_affinity a where a.player = me and a.npc = r.npc;
  select l.text into thanks from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'thanks' and l.enabled
    order by l.sort offset r.line % greatest((select count(*) from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'thanks' and l.enabled), 1)::integer limit 1;
  return jsonb_build_object('gold', total::text, 'earned', r.gold, 'points', now_points, 'gain', got, 'line', thanks, 'taken', taken,
    'what', public.favor_what(r.item_kind, r.item, r.count));
end;
$function$;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select position('''clinic'', ''kitchen'', ''campfire''' in p.prosrc) > 0 and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    from pg_proc p where p.oid = to_regprocedure('public.hit_player(uuid,text,bigint,bigint,integer)')) as "주방에서_공격_금지",
  (select position('public.foods f where f.id = g.item' in p.prosrc) > 0 and position('heart:' in p.prosrc) > 0 and position('souvenir' in p.prosrc) > 0
      and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    from pg_proc p where p.oid = to_regprocedure('public.ai_talk_facts(uuid,text,date,jsonb)')) as "소식에_음식_선물",
  (select position('corn_soup' in p.prosrc) > 0 and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    from pg_proc p where p.oid = to_regprocedure('public.heart_flags(uuid)')) as "옥수수_수프_조건",
  (select not (public.heart_flags(null) ->> '옥수수_수프를_가짐')::boolean and not (public.heart_flags(null) ->> '주석을_캔_적')::boolean and not (public.heart_flags(null) ->> '구리_팬이_있음')::boolean) as "아무도_아니면_거짓",
  (select pg_get_constraintdef(c.oid) like '%food%' from pg_constraint c where c.conrelid = 'public.content_favor_items'::regclass and c.conname = 'content_favor_items_item_kind_check') as "부탁_종류에_음식",
  (select count(*) = 6 and bool_and(i.count = 1 and i.gold > 0 and f.enabled and f.gear is null) from public.content_favor_items i join public.foods f on f.id = i.item where i.item_kind = 'food') as "음식_부탁_여섯",
  (select count(*) = 0 from public.content_favor_items i where not case i.item_kind
      when 'crop' then exists (select 1 from public.crops c where c.id = i.item)
      when 'stash' then exists (select 1 from public.loot l where l.item = i.item)
      when 'fish' then exists (select 1 from public.fish_kinds k where k.id = i.item)
      when 'food' then exists (select 1 from public.foods f where f.id = i.item) else false end) as "부탁_물건_모두_있음",
  (select count(*) > 0 and bool_and(w.weight = 1 and exists (select 1 from public.content_gift_prefs p where p.npc_id = w.npc_id and p.bundle_id = 'fd_' || i.item)
      and (select count(*) from public.content_favor_lines l where l.npc_id = w.npc_id and l.enabled) >= 2)
    from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id where i.item_kind = 'food') as "좋아하는_사람에게_붙음",
  (select count(*) = 0 from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id where i.item_kind <> 'food' and w.weight < 2) as "다른_부탁은_더_무겁게",
  (select position('food_take' in p.prosrc) > 0 and position('letter_gift_take' in p.prosrc) > 0 and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    from pg_proc p where p.oid = to_regprocedure('public.favor_give()')) as "부탁_건네기_음식",
  (select position('food_stock' in p.prosrc) > 0 and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    from pg_proc p where p.oid = to_regprocedure('public.favor_today()')) as "부탁_가진_수_음식",
  (select public.favor_what('food', 'corn_soup', 1) = (select f.name from public.foods f where f.id = 'corn_soup') || ' 1개'
      and not has_function_privilege('authenticated', 'public.favor_what(text,text,integer)', 'execute') and not has_function_privilege('anon', 'public.favor_what(text,text,integer)', 'execute')) as "부탁_이름_음식",
  (select count(*) = 0 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~ 'sell' and position('food_stock' in p.prosrc) > 0) as "음식_파는_길_없음"
  ) a, jsonb_each(to_jsonb(a)) e) v;
