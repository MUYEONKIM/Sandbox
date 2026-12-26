-- 가게에서 음식 사 먹기(2026-12-26).
-- 하는 일
--   1. foods에 사 먹는 음식 열여섯 줄(station 'stall', 재료 없음, 늘 꺼짐). 이름, 스텟, +%는 여기서 고친다.
--      요리 목록, 요리 걸기, 선물과 부탁은 모두 켠 음식만 보므로 사 먹는 음식은 나오지 않는다. 실수로 켜지 못하게 제약(foods_stall_off)을 둔다.
--      먹어 둔 음식(player_meals.meal)이 foods를 가리키므로 모험과 광산의 함수는 고치지 않는다.
--   2. 새 표 넷(모두 RLS, 권한 없음. 읽고 쓰는 것은 아래 함수로만 한다):
--      content_stalls        가게(id, 이름, 맵, 지키는 NPC id 글자, 켜짐). NPC id는 외래 키가 아니다(사람이 없어도 열림)
--      content_stall_items   차림표(가게, 음식, 값, 켜짐, 차례)
--      content_stall_lines   다 먹은 뒤 주인의 한마디(가게, 글, 무게, 켜짐)
--      player_tastes         맛본 음식(플레이어, 음식, 먹은 횟수, 처음과 마지막 때)
--   3. 함수: stall_state(가게) 차림표와 내 골드, stall_eat(가게, 음식) 사서 바로 먹기, taste_book() 도감의 맛본 음식.
--      속 함수 stall_view.
--   4. 설정 stall.eat_ms: 먹는 간격(ms, 기본 4000)
-- 규칙
--   - 산 음식은 음식 가방(food_stock)에 들어가지 않는다. 먹어 둔 음식이 없을 때만 그 자리에 들어가고, 있으면 그대로 둔다.
--   - 가게의 맵에 있을 때만, 모험 판 밖에서만 산다. 프로필 줄을 잠가 겹쳐 부른 것을 차례로 처리한다.
--   - 도장과 경험치는 없다. 하루 제한도 없다.
-- 가게를 더하려면 content_stalls와 content_stall_items에 줄을 넣고 화면 src/game/stalls.ts에 자리 한 줄을 더한다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 지금 배포된 화면은 새 함수를 부르지 않는다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다. 전체가 한 트랜잭션이다.
-- ⚠ 요리 SQL(20261227100000)을 다시 실행하면 그 파일의 "음식 스물하나" 칸이 false로 나온다(사 먹는 음식이 더해져서). 쓰는 데는 문제가 없다.
-- ⚠ 되돌리기: open-sql/rollback/20270104110000_food_stalls_rollback.sql(맛본 기록이 지워진다). 확인만: 20270104110000_food_stalls_check.sql.txt

begin;
set local lock_timeout = '5s';

-- 1. 사 먹는 음식
alter table public.foods drop constraint if exists foods_station_check;
alter table public.foods add constraint foods_station_check check (station in ('campfire', 'counter', 'stove', 'oven', 'stall'));
alter table public.foods drop constraint if exists foods_needs_check;
alter table public.foods add constraint foods_needs_check check (
  jsonb_typeof(needs) = 'array' and jsonb_array_length(needs) <= 8 and (jsonb_array_length(needs) >= 1 or station = 'stall'));
alter table public.foods drop constraint if exists foods_stall_off;
alter table public.foods add constraint foods_stall_off check (station <> 'stall' or (not enabled and gear is null and needs = '[]'::jsonb));
comment on column public.foods.enabled is '요리 목록에 나오는지. 사 먹는 음식(station stall)은 늘 false이고, 파는지는 content_stall_items.enabled로 정한다';

insert into public.foods (id, name, station, seconds, stat, pct, needs, gear, enabled, sort) values
  ('st_fishcake', '어묵 꼬치', 'stall', 1, 'hp', 1, '[]', null, false, 101),
  ('st_tteokbokki', '떡볶이', 'stall', 1, 'atk', 2, '[]', null, false, 102),
  ('st_sundae', '순대', 'stall', 1, 'def', 1, '[]', null, false, 103),
  ('st_fishbread', '붕어빵', 'stall', 1, 'luc', 1, '[]', null, false, 104),
  ('st_hotteok', '호떡', 'stall', 1, 'agi', 1, '[]', null, false, 105),
  ('st_janchi', '잔치국수', 'stall', 1, 'hp', 2, '[]', null, false, 106),
  ('st_bibim', '비빔국수', 'stall', 1, 'atk', 2, '[]', null, false, 107),
  ('st_kalguksu', '칼국수', 'stall', 1, 'def', 2, '[]', null, false, 108),
  ('st_mandu', '만두', 'stall', 1, 'agi', 1, '[]', null, false, 109),
  ('st_popcorn', '팝콘', 'stall', 1, 'luc', 1, '[]', null, false, 110),
  ('st_hotdog', '핫도그', 'stall', 1, 'atk', 1, '[]', null, false, 111),
  ('st_churros', '츄러스', 'stall', 1, 'agi', 1, '[]', null, false, 112),
  ('st_icecream', '아이스크림', 'stall', 1, 'def', 1, '[]', null, false, 113),
  ('st_cotton_pink', '분홍 솜사탕', 'stall', 1, 'luc', 1, '[]', null, false, 114),
  ('st_cotton_sky', '하늘 솜사탕', 'stall', 1, 'agi', 2, '[]', null, false, 115),
  ('st_cotton_cloud', '구름 솜사탕', 'stall', 1, 'luc', 2, '[]', null, false, 116)
on conflict (id) do nothing;

-- 2. 표
create table if not exists public.content_stalls (
  id text primary key check (id ~ '^[a-z][a-z0-9_-]{1,31}$'),
  name text not null check (char_length(name) between 1 and 20),
  map text not null check (char_length(map) between 1 and 32),
  npc_id text check (npc_id ~ '^[a-z0-9_-]{1,32}$'),
  enabled boolean not null default true,
  sort integer not null default 0,
  note text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.content_stalls is '음식을 사 먹는 가게. map: 이 맵에 있을 때만 살 수 있다. npc_id: 지키는 사람(글자로만 적고, 비워도 된다). enabled를 끄면 창이 열리지 않는다.';

create table if not exists public.content_stall_items (
  id text primary key check (id ~ '^[a-z0-9_:-]{3,64}$'),
  stall text not null references public.content_stalls (id),
  food text not null references public.foods (id),
  price integer not null check (price between 1 and 100000000),
  enabled boolean not null default true,
  sort integer not null default 0,
  note text not null default '',
  updated_at timestamptz not null default now(),
  unique (stall, food)
);
comment on table public.content_stall_items is '가게의 차림표. food: foods.id 가운데 station이 stall인 것. 이름, 스텟, +%는 foods에서 고친다. price: 골드.';

create table if not exists public.content_stall_lines (
  id text primary key check (id ~ '^[a-z0-9_:-]{3,64}$'),
  stall text not null references public.content_stalls (id),
  text text not null check (char_length(text) between 1 and 60),
  weight integer not null default 1 check (weight between 1 and 100),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on table public.content_stall_lines is '음식을 다 먹은 뒤 주인이 하는 한마디. weight가 클수록 자주 나온다.';

create table if not exists public.player_tastes (
  player uuid not null references public.profiles (id) on delete cascade,
  food text not null references public.foods (id),
  count integer not null check (count > 0),
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (player, food)
);

alter table public.content_stalls enable row level security;
alter table public.content_stall_items enable row level security;
alter table public.content_stall_lines enable row level security;
alter table public.player_tastes enable row level security;
revoke all on public.content_stalls, public.content_stall_items, public.content_stall_lines, public.player_tastes from public, anon, authenticated;

create or replace trigger content_touch before update on public.content_stalls for each row execute function public.content_touch('id');
create or replace trigger content_touch before update on public.content_stall_items for each row execute function public.content_touch('id');
create or replace trigger content_touch before update on public.content_stall_lines for each row execute function public.content_touch('id');

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('stall.eat_ms', 4000, 1000, 60000, '가게에서 음식을 먹고 다시 먹을 수 있기까지(ms)')
on conflict (key) do nothing;

insert into public.content_stalls (id, name, map, npc_id, sort) values
  ('pojang', '포장마차', 'citymarket', 'pojangkeeper', 1),
  ('noodle', '국숫집', 'mk_noodle', 'noodlecook', 2),
  ('snack', '간식 가게', 'fair_snack', 'fairsnack', 3),
  ('cotton', '솜사탕 수레', 'fairround', 'cottoncandy', 4)
on conflict (id) do nothing;

insert into public.content_stall_items (id, stall, food, price, sort)
select v.stall || ':' || v.food, v.stall, v.food, v.price, v.sort
from (values
  ('pojang', 'st_fishcake', 700, 1),
  ('pojang', 'st_tteokbokki', 1800, 2),
  ('pojang', 'st_sundae', 900, 3),
  ('pojang', 'st_fishbread', 600, 4),
  ('pojang', 'st_hotteok', 700, 5),
  ('noodle', 'st_janchi', 1800, 1),
  ('noodle', 'st_bibim', 2000, 2),
  ('noodle', 'st_kalguksu', 2200, 3),
  ('noodle', 'st_mandu', 900, 4),
  ('snack', 'st_popcorn', 700, 1),
  ('snack', 'st_hotdog', 1000, 2),
  ('snack', 'st_churros', 800, 3),
  ('snack', 'st_icecream', 800, 4),
  ('cotton', 'st_cotton_pink', 900, 1),
  ('cotton', 'st_cotton_sky', 1500, 2),
  ('cotton', 'st_cotton_cloud', 2500, 3)
  ) as v (stall, food, price, sort)
on conflict do nothing;

insert into public.content_stall_lines (id, stall, text) values
  ('pojang:1', 'pojang', '국물은 더 드려요. 컵 이리 주세요.'),
  ('pojang:2', 'pojang', '뜨거운데 잘 드시네요.'),
  ('pojang:3', 'pojang', '다 드셨으면 꼬치는 통에 넣어 주세요.'),
  ('pojang:4', 'pojang', '날이 추우니 불 앞에 좀 더 계세요.'),
  ('noodle:1', 'noodle', '그릇은 그대로 두세요. 제가 치울게요.'),
  ('noodle:2', 'noodle', '면은 오늘 아침에 뽑았어요.'),
  ('noodle:3', 'noodle', '국물까지 다 드셨네요. 고맙습니다.'),
  ('noodle:4', 'noodle', '물은 저쪽에 있어요.'),
  ('snack:1', 'snack', '맛있게 드셨어요?'),
  ('snack:2', 'snack', '휴지는 계산대 옆에 있어요.'),
  ('snack:3', 'snack', '방금 만든 거라 따뜻했을 거예요.'),
  ('snack:4', 'snack', '또 오세요.'),
  ('cotton:1', 'cotton', '손에 묻었으면 물수건 드릴게요.'),
  ('cotton:2', 'cotton', '금방 다 드셨네요.'),
  ('cotton:3', 'cotton', '막대는 저 주세요. 버려 드릴게요.'),
  ('cotton:4', 'cotton', '다음에는 다른 색도 드셔 보세요.')
on conflict (id) do nothing;

-- 3. 함수
-- 가게 한 곳의 차림표와 내 골드(속 함수)
create or replace function public.stall_view(who uuid, stall_id text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'stall', s.id,
    'name', s.name,
    'gold', (select p.gold::text from public.profiles as p where p.id = who),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'stat', f.stat, 'pct', f.pct, 'price', i.price) order by i.sort, i.id)
      from public.content_stall_items as i join public.foods as f on f.id = i.food
      where i.stall = s.id and i.enabled and f.station = 'stall'), '[]'::jsonb))
  from public.content_stalls as s where s.id = stall_id;
$$;

create or replace function public.stall_state(stall text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s public.content_stalls%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select c.* into s from public.content_stalls as c where c.id = stall_state.stall and c.enabled;
  if not found then
    raise exception 'unknown stall';
  end if;
  if not exists (select 1 from public.profiles as p where p.id = me and p.map = s.map) then
    raise exception 'not here';
  end if;
  return public.stall_view(me, s.id);
end;
$$;

-- 사서 바로 먹는다. 돌려주는 것: 내 골드, 효과가 붙었는지(fed), 지금 먹어 둔 음식(meal), 이 음식을 먹은 횟수, 주인의 한마디
create or replace function public.stall_eat(stall text, food text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles%rowtype;
  s public.content_stalls%rowtype;
  f public.foods%rowtype;
  cost integer;
  fed boolean;
  times integer;
  said text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  -- 프로필 줄을 잠근다: 겹쳐 부르면 뒤의 것은 앞의 것이 끝난 뒤의 골드와 먹은 때를 본다
  select x.* into p from public.profiles as x where x.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  if p.hp <= 0 then
    raise exception 'player is down';
  end if;
  select c.* into s from public.content_stalls as c where c.id = stall_eat.stall and c.enabled;
  if not found then
    raise exception 'unknown stall';
  end if;
  if p.map is distinct from s.map then
    raise exception 'not here';
  end if;
  if exists (select 1 from public.adventure_players as a where a.player = me and a.in_run) then
    raise exception 'in run';
  end if;
  select i.price into cost from public.content_stall_items as i where i.stall = s.id and i.food = stall_eat.food and i.enabled;
  select q.* into f from public.foods as q where q.id = stall_eat.food and q.station = 'stall';
  if cost is null or f.id is null then
    raise exception 'unknown food';
  end if;
  if exists (select 1 from public.player_tastes as t where t.player = me
      and t.last_at > clock_timestamp() - public.fish_cfg('stall.eat_ms', 4000) * interval '1 millisecond') then
    raise exception 'too soon';
  end if;
  if p.gold < cost then
    raise exception 'not enough gold';
  end if;

  update public.profiles as x set gold = x.gold - cost where x.id = me;
  insert into public.player_tastes as t (player, food, count, first_at, last_at) values (me, f.id, 1, clock_timestamp(), clock_timestamp())
    on conflict on constraint player_tastes_pkey do update set count = t.count + 1, last_at = excluded.last_at
    returning t.count into times;
  -- 먹어 둔 음식이 없을 때만 붙는다
  insert into public.player_meals as m (player, meal) values (me, f.id)
    on conflict on constraint player_meals_pkey do update set meal = excluded.meal where m.meal is null;
  fed := found;
  select l.text into said from public.content_stall_lines as l where l.stall = s.id and l.enabled
    order by -ln(1.0 - random()) / l.weight limit 1;
  return jsonb_build_object(
    'gold', (select x.gold::text from public.profiles as x where x.id = me),
    'paid', cost,
    'food', jsonb_build_object('id', f.id, 'name', f.name, 'stat', f.stat, 'pct', f.pct),
    'fed', fed,
    'meal', (select jsonb_build_object('id', g.id, 'name', g.name, 'stat', g.stat, 'pct', g.pct)
      from public.player_meals as m join public.foods as g on g.id = m.meal where m.player = me),
    'count', times,
    'npc', s.npc_id,
    'line', said);
end;
$$;

-- 도감의 맛본 음식. 아직 안 먹은 것은 이름을 보내지 않는다
create or replace function public.taste_book()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', f.id, 'stall', s.id, 'place', s.name, 'count', coalesce(t.count, 0))
      || case when t.player is null then '{}'::jsonb else jsonb_build_object('name', f.name) end
      order by s.sort, s.id, i.sort, i.id)
    from public.content_stall_items as i
    join public.content_stalls as s on s.id = i.stall
    join public.foods as f on f.id = i.food
    left join public.player_tastes as t on t.player = me and t.food = i.food
    where (i.enabled and s.enabled) or t.player is not null
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.stall_view(uuid, text), public.stall_state(text), public.stall_eat(text, text), public.taste_book() from public, anon, authenticated;
grant execute on function public.stall_state(text), public.stall_eat(text, text), public.taste_book() to authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 16 and bool_and(not f.enabled and f.pct > 0 and f.pct < 3 and f.needs = '[]'::jsonb) from public.foods f where f.station = 'stall') as "사_먹는_음식_열여섯",
  (select count(*) >= 21 from public.foods f where f.station <> 'stall') as "요리_그대로",
  (select count(*) = 3 and bool_and(c.convalidated) from pg_constraint c where c.conrelid = 'public.foods'::regclass and c.conname in ('foods_station_check', 'foods_needs_check', 'foods_stall_off')) as "음식_제약_셋",
  (select count(*) = 4 and bool_and(s.enabled) from public.content_stalls s where s.id in ('pojang', 'noodle', 'snack', 'cotton')) as "가게_넷",
  (select count(*) = 16 and bool_and(i.enabled and f.station = 'stall') from public.content_stall_items i join public.foods f on f.id = i.food where i.stall in ('pojang', 'noodle', 'snack', 'cotton')) as "차림표_열여섯",
  (select count(*) = 0 from public.content_stalls s where not exists (select 1 from public.content_stall_lines l where l.stall = s.id and l.enabled)) as "가게마다_대사",
  (select count(*) = 0 from public.content_gift_bundles g join public.foods f on f.id = g.item and g.item_kind = 'food' where f.station = 'stall' and g.enabled) as "선물_묶음에_없음",
  (select count(*) = 0 from public.content_favor_items i join public.foods f on f.id = i.item and i.item_kind = 'food' where f.station = 'stall') as "부탁에_없음",
  (select count(*) = 0 from public.food_stock k join public.foods f on f.id = k.food where f.station = 'stall') as "음식_가방에_없음",
  (select position('q.enabled' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.cook_start(text,integer)'::regprocedure)
    and (select position('where f.enabled' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.cook_state()'::regprocedure) as "요리는_켠_음식만",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) and count(*) = 4
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('content_stalls', 'content_stall_items', 'content_stall_lines', 'player_tastes')) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.stall_state(text)', 'public.stall_eat(text,text)', 'public.taste_book()']) f) as "로그인만_부름",
  not has_function_privilege('authenticated', 'public.stall_view(uuid,text)', 'execute') and not has_function_privilege('anon', 'public.stall_view(uuid,text)', 'execute') as "속_함수_닫힘",
  (select bool_and(p.prosecdef and p.proconfig @> array['search_path=""']) from pg_proc p
    where p.oid in ('public.stall_state(text)'::regprocedure, 'public.stall_eat(text,text)'::regprocedure, 'public.taste_book()'::regprocedure)) as "함수_길_고정",
  (select position('for update' in p.prosrc) > 0 and position('m.meal is null' in p.prosrc) > 0 and position('in run' in p.prosrc) > 0 and position('gain_exp' in p.prosrc) = 0
    from pg_proc p where p.oid = 'public.stall_eat(text,text)'::regprocedure) as "먹기_함수_잠금과_규칙",
  (select value between 1000 and 60000 from public.content_settings where key = 'stall.eat_ms') as "먹는_간격",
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
