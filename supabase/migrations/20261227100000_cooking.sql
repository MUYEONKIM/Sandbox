-- 요리 첫 판(2026-12-24, 기획 life-plan 4장, 묶음 2-가).
-- 하는 일
--   1. 새 표 다섯. 모두 닫혀 있고(화면이 직접 읽거나 쓰지 못함) 아래 함수로만 다룬다. foods는 사용자가 관리 화면에서 고친다.
--      foods         음식: 이름, 설비(campfire 석쇠, counter 조리대, stove 화구, oven 오븐), 걸리는 초, 스텟과 +%, 재료, 필요한 도구, 켬·끔. 스물한 줄(다섯은 꺼 둠)
--      food_stock    만든 음식 가방. 자원 가방(stash)과 따로라서 편지, 땅에 놓기, 팔기에 들어가지 않는다
--      cooking       걸어 둔 요리: 사람마다 주방 하나(kitchen), 석쇠 하나(campfire)
--      kitchen_gear  가진 주방 도구(copper_pan, iron_pot, silver_ware). 이번 판에는 주는 곳이 없어 비어 있다
--      player_meals  먹어 둔 음식(meal)과 이번 모험 판에 붙은 음식(run_meal)
--   2. 새 함수: cook_state(음식표·재료 가진 수·가방·걸어 둔 것·먹어 둔 것), cook_start(걸기), cook_take(꺼내기), eat_food(먹기),
--      속 함수 cook_have(재료 가진 수), cook_need_name(재료 이름), cook_spend(재료 빼기), food_take(음식 빼기)
--   3. 고친 함수 넷(운영의 지금 정의에 음식 줄만 넣음): adventure_start(먹어 둔 음식을 이번 판으로), adventure_settle(판이 끝나면 지움),
--      adventure_power(이번 판 음식 +%를 컬렉션 %와 같은 괄호에 더하고 'food'를 함께 돌려줌), npc_gift(음식 묶음)
--   4. 선물 묶음 스물한 줄(fd_<음식>, 한 개씩)과 NPC마다 좋아하는 음식 서른두 줄. 묶음 종류 제약에 food를 더한다.
-- 규칙
--   - 재료의 k: crop 작물(비난 → 일반 → 칭찬 차례로 빠짐), stash 자원, fish 물고기 한 종, fishgroup 물고기 무리(any 아무, fresh 민물, sea 바다, rare 드묾 이상. 값이 싼 것부터 빠짐). 도감은 줄지 않는다.
--   - 한 번에 1~20개, 걸리는 시간은 개수와 상관없이 그 음식의 초. 시각은 서버 것만 쓴다.
--   - 걸기와 꺼내기는 그 맵에 있을 때만(석쇠 음식은 campfire, 나머지는 kitchen).
--   - 먹기는 모험 판 밖에서만. 먹어 둔 음식은 하나이고 새로 먹으면 바뀐다. 다음 판을 시작할 때 붙고 판이 끝나면 사라진다.
--
-- ⚠ 배포 순서: 이 파일 → 20261227110000_kitchen_boards.sql → 화면 배포. 지금 배포된 화면은 새 함수를 부르지 않고, 고친 함수 넷은 음식이 없으면 예전과 같은 값을 낸다.
-- ⚠ 다시 실행해도 된다. 그때 이미 있는 줄(음식, 묶음, 좋아하는 음식)은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다.
--   전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- ⚠ 되돌리기: 따로 둔 cooking-rollback.sql. 플레이어가 만든 음식과 걸어 둔 요리가 지워진다.
-- 확인: 실행하면 맨 아래 쿼리의 결과 한 줄이 나온다(결과가 통과면 끝). 따로 볼 때는 cooking-check.sql(읽기만 함).

begin;
set local lock_timeout = '5s';

create table if not exists public.foods (
  id text primary key check (id ~ '^[a-z0-9_]{2,21}$'),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  station text not null check (station in ('campfire', 'counter', 'stove', 'oven')),
  seconds integer not null check (seconds between 1 and 86400),
  -- all이면 다섯 스텟 모두
  stat text not null check (stat in ('hp', 'atk', 'def', 'agi', 'luc', 'all')),
  -- 3이면 +3%
  pct numeric not null check (pct >= 0 and pct <= 100),
  -- [{"k":"crop|stash|fish|fishgroup","id":"…","n":1}, …]
  needs jsonb not null check (jsonb_typeof(needs) = 'array' and jsonb_array_length(needs) between 1 and 8),
  -- 필요한 주방 도구(없으면 null)
  gear text check (gear in ('copper_pan', 'iron_pot', 'silver_ware')),
  enabled boolean not null default true,
  sort integer not null default 0
);
create table if not exists public.food_stock (
  player uuid not null references public.profiles (id) on delete cascade,
  food text not null references public.foods (id),
  count integer not null default 0 check (count >= 0),
  primary key (player, food)
);
create table if not exists public.cooking (
  player uuid not null references public.profiles (id) on delete cascade,
  place text not null check (place in ('kitchen', 'campfire')),
  food text not null references public.foods (id),
  count integer not null check (count between 1 and 20),
  started_at timestamptz not null default now(),
  done_at timestamptz not null,
  primary key (player, place)
);
create table if not exists public.kitchen_gear (
  player uuid not null references public.profiles (id) on delete cascade,
  gear text not null check (gear in ('copper_pan', 'iron_pot', 'silver_ware')),
  primary key (player, gear)
);
create table if not exists public.player_meals (
  player uuid primary key references public.profiles (id) on delete cascade,
  meal text references public.foods (id),
  run_meal text references public.foods (id)
);
alter table public.foods enable row level security;
alter table public.food_stock enable row level security;
alter table public.cooking enable row level security;
alter table public.kitchen_gear enable row level security;
alter table public.player_meals enable row level security;
revoke all on public.foods, public.food_stock, public.cooking, public.kitchen_gear, public.player_meals from public, anon, authenticated;

insert into public.foods (id, name, station, seconds, stat, pct, needs, gear, enabled, sort) values
  ('baked_potato', '군감자', 'campfire', 30, 'hp', 3, '[{"k":"crop","id":"potato","n":1}]', null, true, 1),
  ('grilled_crucian', '붕어 구이', 'campfire', 30, 'atk', 3, '[{"k":"stash","id":"rebel_carp","n":2}]', null, true, 2),
  ('mushroom_skewer', '버섯 꼬치', 'campfire', 30, 'def', 3, '[{"k":"stash","id":"unknown_mushroom","n":3},{"k":"crop","id":"carrot","n":1}]', null, true, 3),
  ('grilled_corn', '옥수수 구이', 'campfire', 30, 'luc', 5, '[{"k":"crop","id":"corn","n":1}]', null, true, 4),
  ('fish_skewer', '생선 꼬치', 'campfire', 30, 'agi', 3, '[{"k":"fishgroup","id":"any","n":1}]', null, true, 5),
  ('veggie_salad', '채소 샐러드', 'counter', 60, 'agi', 5, '[{"k":"crop","id":"carrot","n":1},{"k":"crop","id":"tomato","n":1},{"k":"stash","id":"roadside_grass","n":3}]', null, true, 6),
  ('carrot_stirfry', '당근 볶음', 'stove', 120, 'atk', 5, '[{"k":"crop","id":"carrot","n":2},{"k":"crop","id":"onion","n":1}]', null, true, 7),
  ('fish_chips', '생선 감자 튀김', 'stove', 120, 'def', 5, '[{"k":"fishgroup","id":"any","n":1},{"k":"crop","id":"potato","n":2}]', null, true, 8),
  ('potato_soup', '감자 수프', 'stove', 300, 'hp', 8, '[{"k":"crop","id":"potato","n":2},{"k":"crop","id":"onion","n":1}]', null, true, 9),
  ('braised_crucian', '붕어찜', 'stove', 300, 'def', 8, '[{"k":"stash","id":"rebel_carp","n":3},{"k":"crop","id":"onion","n":1},{"k":"stash","id":"chicken_radish","n":1}]', null, true, 10),
  ('eggplant_stirfry', '가지 볶음', 'stove', 300, 'agi', 8, '[{"k":"crop","id":"eggplant","n":1},{"k":"crop","id":"onion","n":1},{"k":"stash","id":"unknown_mushroom","n":2}]', null, true, 11),
  ('corn_soup', '옥수수 수프', 'stove', 300, 'luc', 8, '[{"k":"crop","id":"corn","n":1},{"k":"crop","id":"potato","n":1}]', null, true, 12),
  ('clear_fish_soup', '맑은 생선국', 'stove', 300, 'atk', 8, '[{"k":"fishgroup","id":"fresh","n":1},{"k":"crop","id":"onion","n":1},{"k":"crop","id":"carrot","n":1}]', null, true, 13),
  ('tomato_stew', '토마토 스튜', 'stove', 600, 'hp', 12, '[{"k":"crop","id":"tomato","n":2},{"k":"crop","id":"potato","n":1},{"k":"crop","id":"onion","n":1}]', null, true, 14),
  ('veggie_gratin', '채소 그라탕', 'oven', 600, 'atk', 12, '[{"k":"crop","id":"potato","n":2},{"k":"crop","id":"eggplant","n":1},{"k":"crop","id":"tomato","n":1},{"k":"stash","id":"unknown_mushroom","n":2}]', null, true, 15),
  ('set_meal', '모둠 정식', 'counter', 1200, 'all', 6, '[{"k":"crop","id":"carrot","n":1},{"k":"crop","id":"potato","n":1},{"k":"crop","id":"onion","n":1},{"k":"crop","id":"tomato","n":1},{"k":"crop","id":"eggplant","n":1},{"k":"crop","id":"corn","n":1}]', null, true, 16),
  ('tomato_fish_stew', '토마토 생선 조림', 'stove', 300, 'hp', 8, '[{"k":"fishgroup","id":"sea","n":1},{"k":"crop","id":"tomato","n":2},{"k":"crop","id":"onion","n":1}]', 'copper_pan', false, 17),
  ('sweetfish_plate', '은어 구이 한 접시', 'oven', 600, 'agi', 12, '[{"k":"fish","id":"sweetfish","n":1},{"k":"crop","id":"potato","n":1},{"k":"crop","id":"tomato","n":1}]', 'copper_pan', false, 18),
  ('octopus_salad', '문어 숙회', 'counter', 600, 'def', 12, '[{"k":"fish","id":"octopus","n":1},{"k":"crop","id":"onion","n":1},{"k":"crop","id":"carrot","n":2}]', 'iron_pot', false, 19),
  ('sea_stew', '바다 스튜', 'stove', 600, 'luc', 12, '[{"k":"fishgroup","id":"sea","n":2},{"k":"crop","id":"tomato","n":2},{"k":"crop","id":"potato","n":1}]', 'iron_pot', false, 20),
  ('fisher_table', '어부의 한 상', 'counter', 1200, 'all', 8, '[{"k":"fishgroup","id":"rare","n":1},{"k":"crop","id":"carrot","n":1},{"k":"crop","id":"potato","n":1},{"k":"crop","id":"onion","n":1},{"k":"crop","id":"tomato","n":1}]', 'silver_ware', false, 21)
on conflict (id) do nothing;

-- 재료 하나를 지금 몇 개 가졌는지
create or replace function public.cook_have(who uuid, need jsonb)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(case need ->> 'k'
    when 'crop' then (select sum(s.count) from public.farm_stock as s
      where s.player = who and s.crop = need ->> 'id' and s.kind in ('normal', 'praise', 'blame'))
    when 'stash' then (select sum(s.count) from public.stash as s where s.player = who and s.item = need ->> 'id')
    when 'fish' then (select sum(s.count) from public.fish_stock as s where s.player = who and s.fish = need ->> 'id')
    when 'fishgroup' then (select sum(s.count) from public.fish_stock as s join public.fish_kinds as k on k.id = s.fish
      where s.player = who and (need ->> 'id' = 'any' or (need ->> 'id' in ('fresh', 'sea') and k.water = need ->> 'id')
        or (need ->> 'id' = 'rare' and k.rarity in ('rare', 'epic'))))
  end, 0)::integer;
$$;

create or replace function public.cook_need_name(need jsonb)
returns text
language sql
stable
security definer
set search_path to ''
as $$
  select coalesce(case need ->> 'k'
    when 'crop' then (select c.name from public.crops as c where c.id = need ->> 'id')
    when 'stash' then (select l.name from public.loot as l where l.item = need ->> 'id')
    when 'fish' then (select k.name from public.fish_kinds as k where k.id = need ->> 'id')
    when 'fishgroup' then case need ->> 'id' when 'any' then '아무 물고기' when 'fresh' then '민물고기' when 'sea' then '바다 물고기' when 'rare' then '드문 물고기' end
  end, need ->> 'id');
$$;

-- 재료 하나를 amount만큼 뺀다. 모자라면 not enough
create or replace function public.cook_spend(who uuid, need jsonb, amount integer)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  need_k text := need ->> 'k';
  need_id text := need ->> 'id';
  rest integer := amount;
  used integer;
  r record;
begin
  if amount is null or amount < 1 then
    raise exception 'bad count';
  end if;
  if need_k = 'crop' then
    for r in
      select s.kind, s.count from public.farm_stock as s
      where s.player = who and s.crop = need_id and s.kind in ('blame', 'normal', 'praise') and s.count > 0
      order by case s.kind when 'blame' then 1 when 'normal' then 2 else 3 end
      for update
    loop
      used := least(rest, r.count);
      update public.farm_stock as s set count = s.count - used where s.player = who and s.crop = need_id and s.kind = r.kind;
      rest := rest - used;
      exit when rest = 0;
    end loop;
  elsif need_k = 'stash' then
    update public.stash as s set count = s.count - amount where s.player = who and s.item = need_id and s.count > amount;
    if found then
      rest := 0;
    else
      delete from public.stash as s where s.player = who and s.item = need_id and s.count = amount;
      if found then
        rest := 0;
      end if;
    end if;
  elsif need_k = 'fish' then
    update public.fish_stock as s set count = s.count - amount where s.player = who and s.fish = need_id and s.count >= amount;
    if found then
      rest := 0;
    end if;
  elsif need_k = 'fishgroup' then
    -- 값이 싼 것부터(같으면 도감 차례)
    for r in
      select s.fish, s.count from public.fish_stock as s join public.fish_kinds as f on f.id = s.fish
      where s.player = who and s.count > 0 and (need_id = 'any' or (need_id in ('fresh', 'sea') and f.water = need_id) or (need_id = 'rare' and f.rarity in ('rare', 'epic')))
      order by f.price, f.sort, f.id
      for update of s
    loop
      used := least(rest, r.count);
      update public.fish_stock as s set count = s.count - used where s.player = who and s.fish = r.fish;
      rest := rest - used;
      exit when rest = 0;
    end loop;
  else
    raise exception 'bad need';
  end if;
  if rest > 0 then
    raise exception 'not enough';
  end if;
end;
$$;

-- 음식 가방에서 뺀다(선물)
create or replace function public.food_take(who uuid, item text, amount integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  left_count integer;
begin
  if amount is null or amount < 1 then
    raise exception 'bad gift';
  end if;
  update public.food_stock as s set count = s.count - amount
    where s.player = who and s.food = food_take.item and s.count >= amount
    returning s.count into left_count;
  if not found then
    raise exception 'not enough';
  end if;
  return jsonb_build_object('kind', 'food', 'item', item, 'count', amount, 'left', left_count);
end;
$$;

create or replace function public.cook_state()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object(
    'now', floor(extract(epoch from now()) * 1000),
    'foods', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', f.id, 'name', f.name, 'station', f.station, 'seconds', f.seconds, 'stat', f.stat, 'pct', f.pct, 'gear', f.gear,
        'needs', (
          select jsonb_agg(jsonb_build_object('k', n.need ->> 'k', 'id', n.need ->> 'id', 'n', (n.need ->> 'n')::integer,
            'name', public.cook_need_name(n.need), 'have', public.cook_have(auth.uid(), n.need)) order by n.ord)
          from jsonb_array_elements(f.needs) with ordinality as n (need, ord)
        )
      ) order by f.sort, f.id), '[]'::jsonb)
      from public.foods as f where f.enabled
    ),
    -- 가방에는 꺼 둔 음식도 이름과 함께 보낸다
    'stock', (
      select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'stat', f.stat, 'pct', f.pct, 'count', s.count) order by f.sort, f.id), '[]'::jsonb)
      from public.food_stock as s join public.foods as f on f.id = s.food where s.player = auth.uid() and s.count > 0
    ),
    'cooking', (
      select coalesce(jsonb_agg(jsonb_build_object('place', c.place, 'food', c.food, 'count', c.count,
        'startedAt', floor(extract(epoch from c.started_at) * 1000), 'doneAt', floor(extract(epoch from c.done_at) * 1000)) order by c.place), '[]'::jsonb)
      from public.cooking as c where c.player = auth.uid()
    ),
    'meal', (select jsonb_build_object('id', f.id, 'name', f.name, 'stat', f.stat, 'pct', f.pct)
      from public.player_meals as m join public.foods as f on f.id = m.meal where m.player = auth.uid()),
    'runMeal', (select jsonb_build_object('id', f.id, 'name', f.name, 'stat', f.stat, 'pct', f.pct)
      from public.player_meals as m join public.foods as f on f.id = m.run_meal where m.player = auth.uid()),
    'gear', (select coalesce(jsonb_agg(g.gear order by g.gear), '[]'::jsonb) from public.kitchen_gear as g where g.player = auth.uid())
  );
$$;

create or replace function public.cook_start(food text, amount integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  me uuid := auth.uid();
  here text;
  f public.foods%rowtype;
  spot text;
  need jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  -- 계정 줄을 잠가 한 계정의 요청을 줄 세운다(같은 재료를 두 번 쓰지 못하게)
  select p.map into here from public.profiles as p where p.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  select * into f from public.foods as q where q.id = cook_start.food and q.enabled;
  if not found then
    raise exception 'unknown food';
  end if;
  if amount is null or amount < 1 or amount > 20 then
    raise exception 'bad count';
  end if;
  spot := case when f.station = 'campfire' then 'campfire' else 'kitchen' end;
  if here is distinct from spot then
    raise exception 'not here';
  end if;
  if exists (select 1 from public.cooking as c where c.player = me and c.place = spot) then
    raise exception 'busy';
  end if;
  if f.gear is not null and not exists (select 1 from public.kitchen_gear as g where g.player = me and g.gear = f.gear) then
    raise exception 'no gear';
  end if;
  for need in select * from jsonb_array_elements(f.needs) loop
    perform public.cook_spend(me, need, (need ->> 'n')::integer * amount);
  end loop;
  insert into public.cooking (player, place, food, count, started_at, done_at)
    values (me, spot, f.id, amount, now(), now() + make_interval(secs => f.seconds));
  return public.cook_state();
end;
$$;

create or replace function public.cook_take(place text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  me uuid := auth.uid();
  here text;
  c public.cooking%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select p.map into here from public.profiles as p where p.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  if cook_take.place is null or cook_take.place not in ('kitchen', 'campfire') or here is distinct from cook_take.place then
    raise exception 'not here';
  end if;
  delete from public.cooking as q where q.player = me and q.place = cook_take.place and q.done_at <= now() returning * into c;
  if not found then
    raise exception 'not ready';
  end if;
  insert into public.food_stock as s (player, food, count) values (me, c.food, c.count)
    on conflict (player, food) do update set count = s.count + excluded.count;
  return public.cook_state();
end;
$$;

create or replace function public.eat_food(food text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  perform 1 from public.profiles as p where p.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.adventure_players as a where a.player = me and a.in_run) then
    raise exception 'in run';
  end if;
  update public.food_stock as s set count = s.count - 1 where s.player = me and s.food = eat_food.food and s.count >= 1;
  if not found then
    raise exception 'not enough';
  end if;
  insert into public.player_meals as m (player, meal) values (me, eat_food.food)
    on conflict (player) do update set meal = excluded.meal;
  return public.cook_state();
end;
$$;

revoke all on function public.cook_have(uuid, jsonb), public.cook_need_name(jsonb), public.cook_spend(uuid, jsonb, integer), public.food_take(uuid, text, integer),
  public.cook_state(), public.cook_start(text, integer), public.cook_take(text), public.eat_food(text) from public, anon, authenticated;
grant execute on function public.cook_state(), public.cook_start(text, integer), public.cook_take(text), public.eat_food(text) to authenticated;

-- 고친 함수 넷: 운영의 지금 정의(2026-12-24 백열넷째 배포 뒤)에 음식 줄만 넣었다. 권한은 create or replace라 그대로다.
CREATE OR REPLACE FUNCTION public.adventure_start()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  a public.adventure_players%rowtype;
begin
  perform 1 from public.profiles as p where p.id = auth.uid() for update;
  if not found then
    raise exception 'no profile';
  end if;
  a := public.adventure_prepare(auth.uid());
  if not a.in_run then
    update public.adventure_players as x set
      in_run = true, bp = 20, run_map = 'adv_gate', run_bosses = '{}', run_level = 1, run_exp = 0, run_points = 0,
      run_hp = 0, run_atk = 0, run_def = 0, run_agi = 0, run_luc = 0, run_gold = 0, run_wins = 0, run_losses = 0, run_drops = '[]',
      run_items = '[]'
      where x.player = auth.uid();
    -- 먹어 둔 음식(2026-12-24 요리): 새로 시작할 때 이번 판 것으로 옮긴다. 깬 지역부터 시작(adventure_start_at)도 이 함수를 거친다.
    update public.player_meals as pm set run_meal = pm.meal, meal = null where pm.player = auth.uid();
  end if;
  return public.adventure_view(auth.uid());
end;
$function$;

CREATE OR REPLACE FUNCTION public.adventure_settle(who uuid, reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  a public.adventure_players%rowtype;
  town_exp integer;
  town_gold numeric;
  outcome jsonb;
begin
  select * into strict a from public.adventure_players as x where x.player = who for update;
  if not a.in_run then
    return null;
  end if;
  town_exp := a.run_wins * 5400;
  town_gold := floor(a.run_gold);
  if town_exp > 0 then
    perform public.gain_exp(who, town_exp);
  end if;
  if town_gold > 0 then
    update public.profiles as p set gold = p.gold + town_gold where p.id = who;
  end if;
  perform public.pet_after_adventure(who);
  outcome := jsonb_build_object(
    'reason', reason, 'map', a.run_map, 'level', a.run_level::text, 'wins', a.run_wins, 'losses', a.run_losses,
    'exp', a.run_exp::text, 'townExp', town_exp, 'gold', a.run_gold::text, 'townGold', town_gold::text, 'drops', a.run_drops,
    'items', a.run_items
  );
  update public.adventure_players as x set
    in_run = false, bp = 20, run_map = null, run_bosses = '{}', run_level = 1, run_exp = 0, run_points = 0,
    run_hp = 0, run_atk = 0, run_def = 0, run_agi = 0, run_luc = 0, run_gold = 0, run_wins = 0, run_losses = 0,
    run_drops = '[]', run_items = '[]', last_result = outcome
    where x.player = who;
  -- 이번 판 음식은 판이 끝나면 사라진다(2026-12-24 요리)
  update public.player_meals as pm set run_meal = null where pm.player = who and pm.run_meal is not null;
  return outcome;
end;
$function$;

CREATE OR REPLACE FUNCTION public.adventure_power(who uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.profiles%rowtype;
  a public.adventure_players%rowtype;
  base_level numeric;
  mul numeric;
  c_hp numeric; c_atk numeric; c_def numeric; c_agi numeric; c_luc numeric;
  full_zones numeric;
  g_hp numeric; g_atk numeric; g_def numeric; g_agi numeric; g_luc numeric;
  combo_add numeric := 0;
  combo_max numeric := 0.5;
  crit_mul numeric := 2;
  leech numeric := 0;
  exp_bonus numeric := 0;
  gold_bonus numeric := 0;
  endure jsonb := '[]';
  it record;
  t_hp numeric;
  -- 장착 무기(main_weapon, 가진 것만): 스텟, 그 스텟에 더할 몫, 특수 효과와 값
  eq_stat text;
  eq_pct numeric := 0;
  eq_fx text;
  eq_fx_value numeric := 0;
  guard numeric := 0;
  drop_bonus numeric := 0;
  -- 무기 고정 수치(포인트, 2026-11-19 사용자 "이대로 (추천)", 기획 10장 '고정 수치'): 스텟마다 컬렉션 몫 + 장착 몫
  f_hp numeric := 0; f_atk numeric := 0; f_def numeric := 0; f_agi numeric := 0; f_luc numeric := 0;
  eq_flat numeric := 0;
  t_exp numeric := 0;
  t_gold numeric := 0;
  -- 마을 스텟 % 몫(2026-11-30 사용자 "2번으로"): 마을 스텟 1마다 그 스텟 +0.1%(HP는 마을 max_hp − 100). 컬렉션 %와 같은 괄호에 더한다.
  town_pct numeric := 0.001;
  m_hp numeric; m_atk numeric; m_def numeric; m_agi numeric; m_luc numeric;
  -- 새 장신구(2026-12-01): 단단한 팔찌 받는 피해 줄임, 사냥꾼 부적 큰 적 피해 +, 선제 반지 첫 턴 피해 +
  ward numeric := 0;
  hunt numeric := 0;
  first_hit numeric := 0;
  -- 이번 판 음식(2026-12-24 요리): 그 스텟 +%(모둠은 다섯 모두). 컬렉션 %와 같은 괄호에 더한다. 판 밖에서는 0
  d_hp numeric := 0; d_atk numeric := 0; d_def numeric := 0; d_agi numeric := 0; d_luc numeric := 0;
  meal_id text; meal_name text; meal_stat text; meal_pct numeric;
begin
  select * into strict me from public.profiles as p where p.id = who;
  select * into strict a from public.adventure_players as x where x.player = who;
  -- 장착 몫 고정 포인트 = floor(장착 % × 2 × 그 무기 지역 보스 레벨)
  select w.stat, w.equip_pct * (1 + 0.25 * (c.copies - 1)), w.equip_fx, w.equip_fx_value,
      floor(w.equip_pct * (1 + 0.25 * (c.copies - 1)) * 2 * z.boss_level)
    into eq_stat, eq_pct, eq_fx, eq_fx_value, eq_flat
    from public.adventure_weapons as w join public.adventure_collection as c on c.weapon = w.id and c.player = who
    join public.adventure_zones as z on z.id = w.zone
    where w.id = a.main_weapon;
  if not found then
    eq_stat := null; eq_pct := 0; eq_fx := null; eq_fx_value := 0; eq_flat := 0;
  end if;
  base_level := floor(me.level / 1000);
  mul := 1 + base_level * 0.25;

  select
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'hp'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'atk'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'def'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'agi'), 0),
    coalesce(sum(w.star * 0.01 * c.copies) filter (where w.stat = 'luc'), 0)
  into c_hp, c_atk, c_def, c_agi, c_luc
  from public.adventure_collection as c join public.adventure_weapons as w on w.id = c.weapon
  where c.player = who;
  -- 컬렉션 몫 고정 포인트: 가진 무기마다 floor(★ × 1% × 가진 수 × 2 × 그 무기 지역 보스 레벨)(무기마다 버림, 계산기 flatOf)
  select
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'hp'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'atk'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'def'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'agi'), 0),
    coalesce(sum(floor(w.star * 0.01 * c.copies * 2 * z.boss_level)) filter (where w.stat = 'luc'), 0)
  into f_hp, f_atk, f_def, f_agi, f_luc
  from public.adventure_collection as c
  join public.adventure_weapons as w on w.id = c.weapon
  join public.adventure_zones as z on z.id = w.zone
  where c.player = who;
  case eq_stat
    when 'hp' then f_hp := f_hp + eq_flat;
    when 'atk' then f_atk := f_atk + eq_flat;
    when 'def' then f_def := f_def + eq_flat;
    when 'agi' then f_agi := f_agi + eq_flat;
    when 'luc' then f_luc := f_luc + eq_flat;
    else null;
  end case;
  -- 장착 무기 스텟은 컬렉션 보너스와 따로 더한다(계산기 statsWith의 col[stat] += …).
  case eq_stat
    when 'hp' then c_hp := c_hp + eq_pct;
    when 'atk' then c_atk := c_atk + eq_pct;
    when 'def' then c_def := c_def + eq_pct;
    when 'agi' then c_agi := c_agi + eq_pct;
    when 'luc' then c_luc := c_luc + eq_pct;
    else null;
  end case;

  -- '지역 무기 다 모음 +5%'는 지역 여덟(sort 1~8)만 센다(기획 10장, 새 지역 무기 셋은 모두 반드시 얻어 세면 거저 붙음)
  select 0.05 * count(*) into full_zones from (
    select w.zone from public.adventure_weapons as w
    join public.adventure_zones as z on z.id = w.zone
    left join public.adventure_collection as c on c.weapon = w.id and c.player = who
    where z.sort <= 8
    group by w.zone having count(c.weapon) = count(*)
  ) as done;

  -- 보석: 그 스텟 고정 포인트(2026-11-19 사용자 "보석은 %로 하지않고, 절대값으로 한다.", 기획 9장). 예전은 % 합
  -- 균형의 보석(stat 'all', 2026-12-01)은 다섯 스텟 모두에 같은 포인트를 더한다. 'gem' 결과도 다섯에 들어간다.
  select
    coalesce(sum(i.value) filter (where i.stat in ('hp', 'all')), 0),
    coalesce(sum(i.value) filter (where i.stat in ('atk', 'all')), 0),
    coalesce(sum(i.value) filter (where i.stat in ('def', 'all')), 0),
    coalesce(sum(i.value) filter (where i.stat in ('agi', 'all')), 0),
    coalesce(sum(i.value) filter (where i.stat in ('luc', 'all')), 0)
  into g_hp, g_atk, g_def, g_agi, g_luc
  from public.adventure_owned as o join public.adventure_items as i on i.id = o.item
  where o.player = who and o.slot is not null and i.kind = 'gem';

  for it in
    select i.kind, i.value, i.value2 from public.adventure_owned as o join public.adventure_items as i on i.id = o.item
    where o.player = who and o.slot is not null and i.kind <> 'gem'
  loop
    if it.kind = 'learn' then
      exp_bonus := exp_bonus + it.value;
    elsif it.kind = 'pouch' then
      gold_bonus := gold_bonus + it.value;
    elsif it.kind = 'combo' then
      combo_add := combo_add + it.value;
      combo_max := greatest(combo_max, it.value2);
    elsif it.kind = 'sharp' then
      crit_mul := greatest(crit_mul, it.value);
    elsif it.kind = 'leech' then
      leech := greatest(leech, it.value);
    elsif it.kind = 'endure' then
      endure := endure || jsonb_build_array(jsonb_build_array(it.value, coalesce(it.value2, 0)));
    elsif it.kind = 'ward' then
      ward := greatest(ward, it.value);
    elsif it.kind = 'hunt' then
      hunt := greatest(hunt, it.value);
    elsif it.kind = 'first' then
      first_hit := greatest(first_hit, it.value);
    end if;
  end loop;
  -- 장착 무기 특수 효과는 장신구에 더한다(날카로운 반지 ×2.5 + 0.5 = ×3, 연타 반지 상한 60% + 10%p = 70%).
  if eq_fx = 'crit' then
    crit_mul := crit_mul + eq_fx_value;
  elsif eq_fx = 'combo' then
    combo_add := combo_add + eq_fx_value;
    combo_max := combo_max + eq_fx_value;
  elsif eq_fx = 'leech' then
    leech := leech + eq_fx_value;
  elsif eq_fx = 'guard' then
    guard := eq_fx_value;
  elsif eq_fx = 'drop' then
    drop_bonus := eq_fx_value;
  end if;
  -- 단단한 팔찌는 무기 막기와 곱한다(막기 0.1 + 팔찌 0.12 → 받는 피해 × 0.9 × 0.88). guard는 합친 값이라 받는 피해 식은 고치지 않는다.
  guard := 1 - (1 - guard) * (1 - ward);

  -- 단 칭호 효과(2026-11-28, ranking-titles.md 3-2·3-3): 무기 1위 판 경험치 +75%, 모험 1~3위 판 금화 +10·6·3%. 장신구 효과와 같은 괄호에 더한다.
  select coalesce(max(f.fx_exp), 0), coalesce(max(f.fx_gold), 0) into t_exp, t_gold from public.worn_title_fx(who) as f;
  exp_bonus := exp_bonus + t_exp;
  gold_bonus := gold_bonus + t_gold;

  t_hp := greatest(0, me.max_hp - 100);
  m_hp := t_hp * town_pct; m_atk := me.str * town_pct; m_def := me.def * town_pct; m_agi := me.agi * town_pct; m_luc := me.luk * town_pct;
  if a.in_run then
    select f.id, f.name, f.stat, f.pct into meal_id, meal_name, meal_stat, meal_pct
      from public.player_meals as pm join public.foods as f on f.id = pm.run_meal where pm.player = who;
    if meal_id is not null then
      if meal_stat in ('hp', 'all') then d_hp := meal_pct / 100; end if;
      if meal_stat in ('atk', 'all') then d_atk := meal_pct / 100; end if;
      if meal_stat in ('def', 'all') then d_def := meal_pct / 100; end if;
      if meal_stat in ('agi', 'all') then d_agi := meal_pct / 100; end if;
      if meal_stat in ('luc', 'all') then d_luc := meal_pct / 100; end if;
    end if;
  end if;
  return jsonb_build_object(
    'hp', (100 + (a.run_hp + t_hp * 10 + f_hp + g_hp) * 5) * (1 + c_hp + full_zones + m_hp + d_hp) * mul,
    'atk', (10 + (a.run_atk + me.str * 10 + f_atk + g_atk)) * (1 + c_atk + full_zones + m_atk + d_atk) * mul,
    'def', (a.run_def + me.def * 10 + f_def + g_def) * 3 * (1 + c_def + full_zones + m_def + d_def) * mul,
    'agi', (a.run_agi + me.agi * 10 + f_agi + g_agi) * (1 + c_agi + full_zones + m_agi + d_agi) * mul,
    'luc', (a.run_luc + me.luk * 10 + f_luc + g_luc) * (1 + c_luc + full_zones + m_luc + d_luc) * mul,
    'base', base_level,
    'mul', mul,
    'town', jsonb_build_object('hp', t_hp, 'atk', me.str, 'def', me.def, 'agi', me.agi, 'luc', me.luk),
    -- 마을 스텟 % 몫(스텟마다, 0.3 = +30%). bonus(컬렉션 + 지역 다 모음)와 따로 보낸다.
    'townBonus', jsonb_build_object('hp', m_hp, 'atk', m_atk, 'def', m_def, 'agi', m_agi, 'luc', m_luc),
    -- 무기 고정 포인트(스텟마다 컬렉션 + 장착, 포인트라 HP는 × 5, DEF는 × 3으로 보임)
    'flat', jsonb_build_object('hp', f_hp, 'atk', f_atk, 'def', f_def, 'agi', f_agi, 'luc', f_luc),
    -- 낀 보석 고정 포인트(스텟마다 합, 포인트라 HP는 × 5, DEF는 × 3으로 보임)
    'gem', jsonb_build_object('hp', g_hp, 'atk', g_atk, 'def', g_def, 'agi', g_agi, 'luc', g_luc),
    'bonus', jsonb_build_object(
      'hp', c_hp + full_zones, 'atk', c_atk + full_zones, 'def', c_def + full_zones,
      'agi', c_agi + full_zones, 'luc', c_luc + full_zones
    ),
    'fx', jsonb_build_object(
      'comboAdd', combo_add, 'comboMax', combo_max, 'critMul', crit_mul, 'leech', leech, 'endure', endure,
      'exp', exp_bonus, 'gold', gold_bonus, 'guard', guard, 'drop', drop_bonus,
      -- 칭호 몫(위 exp·gold에 이미 들어 있음, 2026-11-28 기획 growth-1127.md 9-3): 스텟 창 괄호에 장신구 몫과 나눠 보인다
      'titleExp', t_exp, 'titleGold', t_gold,
      -- 새 장신구 값(guard에는 ward가 이미 곱해져 있음). hunt는 보스·중간 보스·수문장 피해 +, first는 첫 턴 피해 +
      'ward', ward, 'hunt', hunt, 'first', first_hit
    ),
    -- 화면에 보일 장착 효과(숫자만). 장착이 없거나 가진 무기가 아니면 null
    'equip', case when eq_stat is null then null else jsonb_build_object(
      'weapon', a.main_weapon, 'stat', eq_stat, 'pct', eq_pct, 'flat', eq_flat, 'fx', eq_fx, 'value', eq_fx_value
    ) end,
    -- 이번 판 음식(없으면 null). pct는 3 = +3%
    'food', case when meal_id is null then null else jsonb_build_object('id', meal_id, 'name', meal_name, 'stat', meal_stat, 'pct', meal_pct) end
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.npc_gift(npc text, bundle text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  allowed text[] := public.npc_maps(npc_gift.npc);
  here text;
  b public.content_gift_bundles%rowtype;
  a public.content_affinity_actions%rowtype;
  liked boolean;
  pts integer;
  gain integer;
  taken jsonb;
  now_points integer;
  line text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if allowed is null then
    raise exception 'unknown npc';
  end if;
  -- 계정 줄을 잠가 한 계정의 쌓기 요청을 줄 세운다(계정 하루 상한을 함께 봄)
  select p.map into here from public.profiles p where p.id = me for update;
  if here is null or not (here = any (allowed)) then
    raise exception 'not here';
  end if;
  select * into b from public.content_gift_bundles g where g.id = npc_gift.bundle and g.enabled;
  if not found then
    raise exception 'unknown bundle';
  end if;
  select * into a from public.content_affinity_actions c where c.action = 'gift' and c.enabled;
  if not found then
    raise exception 'off';
  end if;
  liked := exists (select 1 from public.content_gift_prefs f where f.npc_id = npc_gift.npc and f.bundle_id = b.id and f.enabled);
  pts := case when liked then coalesce(a.preferred_points, a.points) else a.points end;
  -- 상한을 먼저 본다(모자라면 여기서 거절, 아래 물건 빼기까지 같은 트랜잭션이라 물건이 모자라면 점수도 되돌아감)
  gain := public.npc_add_points(me, npc_gift.npc, 'gift', pts);
  -- 기념품은 편지로 보낼 수 없어 편지와 함께 쓰는 letter_gift_take에 넣지 않고 따로 뺀다(2026-12-24)
  if b.item_kind = 'souvenir' then
    taken := public.souvenir_take(me, b.item, b.count);
  elsif b.item_kind = 'food' then
    -- 음식(2026-12-24 요리)도 편지로 보낼 수 없어 따로 뺀다
    taken := public.food_take(me, b.item, b.count);
  else
    taken := public.letter_gift_take(me, jsonb_build_object('kind', b.item_kind, 'item', b.item, 'count', b.count)
      || case when b.item_kind = 'crop' then jsonb_build_object('grade', 'normal') else '{}'::jsonb end);
  end if;
  -- 마지막 선물(NPC AI 대화의 소식에 씀)
  update public.npc_affinity f set last_gift = b.id, last_gift_day = (now() at time zone 'Asia/Seoul')::date where f.player = me and f.npc = npc_gift.npc;
  select f.points into now_points from public.npc_affinity f where f.player = me and f.npc = npc_gift.npc;
  -- 고마움 대사 한 줄(weight 무게로 고름)
  select l.text into line from public.content_lines l
    where l.speaker = npc_gift.npc and l.slot = case when liked then 'thanks_liked' else 'thanks' end and l.enabled
    order by -ln(1.0 - random()) / l.weight
    limit 1;
  return jsonb_build_object('points', now_points, 'gain', gain, 'preferred', liked, 'line', line, 'taken', taken);
end;
$function$;

-- 선물: 음식 묶음(한 개씩)과 좋아하는 음식
alter table public.content_gift_bundles drop constraint if exists content_gift_bundles_item_kind_check;
alter table public.content_gift_bundles add constraint content_gift_bundles_item_kind_check
  check (item_kind = any (array['stash', 'crop', 'potion', 'treat', 'souvenir', 'food']));
insert into public.content_gift_bundles (id, item_kind, item, count, sort, enabled)
  select 'fd_' || f.id, 'food', f.id, 1, 200 + f.sort, f.enabled from public.foods as f
  on conflict (id) do nothing;
insert into public.content_gift_prefs (npc_id, bundle_id)
  select v.npc_id, v.bundle_id from (values
  ('resident_01', 'fd_braised_crucian'),
  ('resident_02', 'fd_potato_soup'),
  ('resident_03', 'fd_veggie_salad'),
  ('resident_04', 'fd_clear_fish_soup'),
  ('resident_05', 'fd_veggie_gratin'),
  ('resident_06', 'fd_eggplant_stirfry'),
  ('resident_07', 'fd_tomato_fish_stew'),
  ('resident_08', 'fd_corn_soup'),
  ('resident_09', 'fd_mushroom_skewer'),
  ('resident_10', 'fd_grilled_crucian'),
  ('resident_11', 'fd_grilled_corn'),
  ('resident_12', 'fd_potato_soup'),
  ('resident_13', 'fd_fish_chips'),
  ('shopkeeper', 'fd_baked_potato'),
  ('smith', 'fd_tomato_stew'),
  ('apprentice', 'fd_fish_skewer'),
  ('labor', 'fd_mushroom_skewer'),
  ('coop', 'fd_carrot_stirfry'),
  ('doctor', 'fd_veggie_salad'),
  ('clerk', 'fd_grilled_corn'),
  ('dealer-ladder', 'fd_sea_stew'),
  ('dealer-oddeven', 'fd_octopus_salad'),
  ('host-snail', 'fd_sweetfish_plate'),
  ('barista', 'fd_baked_potato'),
  ('lightkeeper', 'fd_fish_skewer'),
  ('herbalist', 'fd_clear_fish_soup'),
  ('ferryman', 'fd_braised_crucian'),
  ('excavator', 'fd_baked_potato'),
  ('explorer', 'fd_tomato_stew'),
  ('stargazer', 'fd_corn_soup'),
  ('teahouse', 'fd_veggie_gratin'),
  ('windmiller', 'fd_grilled_corn')
  ) as v (npc_id, bundle_id)
  where exists (select 1 from public.content_npcs as n where n.id = v.npc_id)
  on conflict (npc_id, bundle_id) do nothing;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 21 from public.foods) as "음식_스물하나",
  (select count(*) = 16 from public.foods where enabled and gear is null) as "켠_음식_열여섯",
  (select count(*) = 5 from public.foods where not enabled and gear is not null) as "끈_음식_다섯",
  -- 켠 음식의 재료가 모두 있는 것인지
  (select count(*) = 0 from public.foods f, jsonb_array_elements(f.needs) n where f.enabled and not coalesce(
    (n ->> 'n') ~ '^[1-9][0-9]?$' and case n ->> 'k'
      when 'crop' then exists (select 1 from public.crops c where c.id = n ->> 'id')
      when 'stash' then exists (select 1 from public.loot l where l.item = n ->> 'id')
      when 'fish' then exists (select 1 from public.fish_kinds k where k.id = n ->> 'id')
      when 'fishgroup' then n ->> 'id' in ('any', 'fresh', 'sea', 'rare')
      else false end, false)) as "재료_모두_있음",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 5
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('foods', 'food_stock', 'cooking', 'kitchen_gear', 'player_meals')) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.cook_state()', 'public.cook_start(text,integer)', 'public.cook_take(text)', 'public.eat_food(text)']) f) as "로그인만_부름",
  (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.cook_have(uuid,jsonb)', 'public.cook_need_name(jsonb)', 'public.cook_spend(uuid,jsonb,integer)', 'public.food_take(uuid,text,integer)',
      'public.adventure_power(uuid)', 'public.adventure_settle(uuid,text)']) f) as "속_함수_닫힘",
  (select position('run_meal = pm.meal' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.adventure_start()'::regprocedure) as "모험_시작_음식",
  (select position('run_meal = null' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.adventure_settle(uuid,text)'::regprocedure) as "모험_끝_음식",
  (select position('m_hp + d_hp' in p.prosrc) > 0 and position('m_luc + d_luc' in p.prosrc) > 0 and position('''food''' in p.prosrc) > 0
    from pg_proc p where p.oid = 'public.adventure_power(uuid)'::regprocedure) as "모험_세기_음식",
  (select position('adventure_start()' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.adventure_start_at(text)'::regprocedure) as "지역_시작도_거침",
  (select position('food_take' in p.prosrc) > 0 and position('souvenir_take' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.npc_gift(text,text)'::regprocedure) as "선물_음식",
  (select has_function_privilege('authenticated', 'public.npc_gift(text,text)', 'execute') and not has_function_privilege('anon', 'public.npc_gift(text,text)', 'execute')
    and has_function_privilege('authenticated', 'public.adventure_start()', 'execute')) as "고친_함수_권한_그대로",
  (select count(*) = 21 and bool_and(g.count = 1 and g.enabled = f.enabled) from public.content_gift_bundles g join public.foods f on g.id = 'fd_' || f.id and g.item = f.id where g.item_kind = 'food') as "묶음_스물하나",
  (select count(*) = 32 and count(distinct npc_id) = 32 from public.content_gift_prefs where bundle_id like 'fd\_%') as "좋아하는_음식_서른둘",
  (select position('fish_book' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.cook_spend(uuid,jsonb,integer)'::regprocedure) as "도감_그대로",
  (select position('food' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.letter_gift_take(uuid,jsonb)'::regprocedure) as "편지_그대로",
  -- 권한 다섯 칸(docs/agent/workflow.md 3절)
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as "프로필_고칠_칸_넷",
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as "프로필_읽기만",
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as "프로필_밖에서_못_봄",
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as "열린_쓰기_없음",
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로"
  ) a, jsonb_each(to_jsonb(a)) e) v;
