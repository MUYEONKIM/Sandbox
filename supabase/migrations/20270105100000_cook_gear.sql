-- 주방 설비 사기, 은어와 문어, 꺼 둔 음식 셋 켜기(2026-12-26, 사용자 "꺼둔 요리 되살리기").
-- 하는 일
--   1. 새 표 content_kitchen_gear: 설비 이름과 값. 닫혀 있고 아래 함수로만 다룬다. 값은 관리 화면에서 고친다.
--      구리 팬 25,000G, 무쇠 솥 70,000G, 은식기 180,000G. 대장간에서 광석으로 만드는 것(광석 값을 더해 21,000G, 60,000G)이 조금 싸다. 만드는 길은 그대로 둔다.
--   2. 새 함수: kitchen_gear_state(설비 목록, 값, 가졌는지), kitchen_gear_buy(사기), 속 함수 kitchen_gear_view.
--      사기는 주방 안에서만, 계정 줄을 잠그고 값, 이미 있음, 골드 부족을 본 뒤 골드를 빼고 kitchen_gear에 한 줄을 넣는다(한 트랜잭션). 산 것은 계정에 남는다.
--   3. 고친 함수 하나: cook_state(운영의 지금 정의에 gearNames 한 칸만 더함).
--   4. 물고기 둘: 은어(민물, 보통, 큰 다리 밑, 아침과 낮), 문어(바다, 드묾, 등대 곶, 노을과 밤).
--      같은 등급끼리 무는 비율을 나누므로, 감성돔이 무는 비율이 줄지 않게 문어와 감성돔의 weight를 20으로 둔다(감성돔이 처음 값 10일 때만 고침).
--   5. 음식 셋(은어 구이 한 접시, 문어 숙회, 어부의 한 상)과, 설비가 드는 음식 다섯의 선물 묶음을 켠다. 이미 켜진 음식 둘의 재료와 설비는 그대로다.
-- 플레이어의 골드, 물건, 기록을 줄이는 문장은 없다(골드는 설비를 살 때 그 함수 안에서만 빠진다).
--
-- ⚠ 배포 순서: 이 파일 → 20270105110000_cook_npc.sql → 화면 배포. 지금 배포된 화면에서도 음식 셋은 요리책에 보이고(설비가 없으면 [걸기]가 막힘) 은어와 문어는 기본 물고기 그림으로 나온다.
-- ⚠ 다시 실행해도 된다. 표에 이미 있는 줄은 그대로 두어 관리 화면에서 고친 값과 글이 되돌아가지 않는다. 다만 음식 셋, 은어와 문어, 선물 묶음은 다시 켜진다.
-- ⚠ 되돌리기: open-sql\rollback\20270105100000_cook_gear_rollback.sql(산 설비와 낚은 물고기는 지우지 않는다).
-- 확인(읽기만): 맨 아래 select와 같고 20270105100000_cook_gear_check.sql.txt에 따로 있다. 결과 한 줄이 '통과'여야 한다.

begin;
set local lock_timeout = '5s';

create table if not exists public.content_kitchen_gear (
  gear text primary key check (gear in ('copper_pan', 'iron_pot', 'silver_ware')),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  price integer not null check (price between 1 and 100000000),
  sort integer not null default 0,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on table public.content_kitchen_gear is '주방의 요리사가 파는 설비. enabled를 끄면 팔지 않는다(이미 산 사람은 그대로 쓴다).';
alter table public.content_kitchen_gear enable row level security;
revoke all on public.content_kitchen_gear from public, anon, authenticated;
create or replace trigger content_touch before update on public.content_kitchen_gear for each row execute function public.content_touch('gear');

insert into public.content_kitchen_gear (gear, name, price, sort) values
  ('copper_pan', '구리 팬', 25000, 1),
  ('iron_pot', '무쇠 솥', 70000, 2),
  ('silver_ware', '은식기', 180000, 3)
on conflict (gear) do nothing;

create or replace function public.kitchen_gear_view(who uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'gold', (select p.gold::text from public.profiles p where p.id = who),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('gear', g.gear, 'name', g.name, 'price', g.price, 'have', k.gear is not null) order by g.sort, g.gear), '[]'::jsonb)
      from public.content_kitchen_gear g left join public.kitchen_gear k on k.player = who and k.gear = g.gear where g.enabled));
$$;

create or replace function public.kitchen_gear_state()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if not exists (select 1 from public.profiles p where p.id = me and p.map = 'kitchen') then
    raise exception 'not here';
  end if;
  return public.kitchen_gear_view(me);
end;
$$;

create or replace function public.kitchen_gear_buy(gear text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles%rowtype;
  g public.content_kitchen_gear%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  -- 계정 줄을 잠근다: 겹쳐 부르면 뒤의 것은 앞의 것이 끝난 뒤의 골드와 설비를 본다(대장간 mine_craft도 같은 줄을 잠근다)
  select x.* into p from public.profiles x where x.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  if p.map is distinct from 'kitchen' then
    raise exception 'not here';
  end if;
  select c.* into g from public.content_kitchen_gear c where c.gear = kitchen_gear_buy.gear and c.enabled;
  if not found then
    raise exception 'unknown gear';
  end if;
  if exists (select 1 from public.kitchen_gear k where k.player = me and k.gear = g.gear) then
    raise exception 'already have';
  end if;
  if p.gold < g.price then
    raise exception 'not enough gold';
  end if;
  update public.profiles x set gold = x.gold - g.price where x.id = me;
  insert into public.kitchen_gear (player, gear) values (me, g.gear);
  return public.kitchen_gear_view(me) || jsonb_build_object('cook', public.cook_state());
end;
$$;

CREATE OR REPLACE FUNCTION public.cook_state()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'gear', (select coalesce(jsonb_agg(g.gear order by g.gear), '[]'::jsonb) from public.kitchen_gear as g where g.player = auth.uid()),
    -- 설비 이름(2026-12-26): 요리책의 재료 줄에 쓴다. 팔지 않는 설비의 이름도 보낸다
    'gearNames', (select coalesce(jsonb_object_agg(n.gear, n.name), '{}'::jsonb) from public.content_kitchen_gear as n)
  );
$function$;

revoke all on function public.kitchen_gear_view(uuid), public.kitchen_gear_state(), public.kitchen_gear_buy(text), public.cook_state() from public, anon, authenticated;
grant execute on function public.kitchen_gear_state(), public.kitchen_gear_buy(text), public.cook_state() to authenticated;

insert into public.fish_kinds (id, name, note, water, rarity, price, weight, pull_min_ms, pull_max_ms, fights_min, fights_max, fight_min_ms, fight_max_ms, move, fallback, sort) values
  ('sweetfish', '은어', '맑은 물살을 거슬러 오릅니다.', 'fresh', 'normal', 500, 28, 10000, 14000, 2, 3, 600, 900, 'burst', false, 5),
  ('octopus', '문어', '바위틈에 숨어 지내다 어두워지면 나옵니다.', 'sea', 'rare', 1200, 20, 15000, 20000, 2, 3, 2000, 2800, 'hold', false, 11)
on conflict (id) do nothing;
insert into public.fish_places (fish, map, slot) values
  ('sweetfish', 'riverbridge', 'morning'), ('sweetfish', 'riverbridge', 'day'),
  ('octopus', 'cape', 'dusk'), ('octopus', 'cape', 'night')
on conflict (fish, map, slot) do nothing;
update public.fish_kinds set weight = 20 where id = 'black_porgy' and weight = 10;
update public.fish_kinds set enabled = true where id in ('sweetfish', 'octopus') and not enabled;

update public.foods set enabled = true where id in ('sweetfish_plate', 'octopus_salad', 'fisher_table') and not enabled;
update public.content_gift_bundles b set enabled = true from public.foods f where f.id = b.item and b.item_kind = 'food' and f.gear is not null and not b.enabled;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 3 and bool_and(g.price > 0) from public.content_kitchen_gear g where g.gear in ('copper_pan', 'iron_pot', 'silver_ware')) as "설비_셋",
  not exists (select 1 from public.mine_crafts c join public.content_kitchen_gear g on g.gear = c.gear where c.name <> g.name) as "대장간과_이름_같음",
  not exists (select 1 from public.mine_crafts c join public.content_kitchen_gear g on g.gear = c.gear join public.mine_ores o on o.id = c.ore where c.gold + c.count * o.price > g.price) as "만드는_것이_더_쌈",
  (select c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') from pg_class c where c.oid = 'public.content_kitchen_gear'::regclass) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.kitchen_gear_state()', 'public.kitchen_gear_buy(text)', 'public.cook_state()', 'public.cook_start(text,integer)']) f) as "로그인만_부름",
  not has_function_privilege('authenticated', 'public.kitchen_gear_view(uuid)', 'execute') and not has_function_privilege('anon', 'public.kitchen_gear_view(uuid)', 'execute') as "속_함수_닫힘",
  (select bool_and(p.prosecdef and p.proconfig @> array['search_path=""']) from pg_proc p
    where p.oid in ('public.kitchen_gear_state()'::regprocedure, 'public.kitchen_gear_buy(text)'::regprocedure, 'public.kitchen_gear_view(uuid)'::regprocedure, 'public.cook_state()'::regprocedure)) as "함수_길_고정",
  (select position('for update' in p.prosrc) > 0 and position('already have' in p.prosrc) > 0 and position('not enough gold' in p.prosrc) > 0 and position('not here' in p.prosrc) > 0
    from pg_proc p where p.oid = 'public.kitchen_gear_buy(text)'::regprocedure) as "사기_함수_잠금과_규칙",
  (select position('gearNames' in p.prosrc) > 0 and position('where f.enabled' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.cook_state()'::regprocedure) as "요리책_설비_이름",
  (select position('no gear' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.cook_start(text,integer)'::regprocedure) as "설비_없으면_막음",
  (select count(*) = 2 from public.fish_kinds k where k.enabled and k.id in ('sweetfish', 'octopus') and exists (select 1 from public.fish_places l
      join public.fish_spots s on s.map = l.map and s.water = k.water and s.enabled where l.fish = k.id)) as "은어와_문어_낚임",
  (select count(*) = 2 and count(distinct water) = 2 from public.fish_kinds where fallback and enabled) as "빈_낚시_없음",
  (select count(*) = 5 and bool_and(f.enabled) from public.foods f where f.gear is not null) as "설비_음식_다섯_켬",
  not exists (select 1 from public.foods f where f.enabled and f.gear is not null and not exists (select 1 from public.content_kitchen_gear g where g.gear = f.gear and g.enabled)) as "설비마다_파는_곳",
  not exists (select 1 from public.foods f, jsonb_array_elements(f.needs) n where f.enabled and n ->> 'k' = 'fish'
    and not exists (select 1 from public.fish_kinds k where k.id = n ->> 'id' and k.enabled)) as "재료_물고기_있음",
  (select count(*) = 5 and bool_and(b.enabled) from public.content_gift_bundles b join public.foods f on f.id = b.item where b.item_kind = 'food' and f.gear is not null) as "선물_묶음_다섯",
  (select count(*) = 16 and bool_and(not f.enabled) from public.foods f where f.station = 'stall') as "사_먹는_음식_그대로",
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
