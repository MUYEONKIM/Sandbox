-- 모험 장신구 6칸·균형의 보석 드랍 전용(2026-12-01, PM 전달 사용자 답: 1 "칸 값 돌려줌 (추천)", 2 "×0.5 (추천)", 3 "돌려주고 거둠 (추천)", 드랍 표는 기획안 8-4 그대로).
-- 까닭: 4단계 장신구를 여덟 칸 다 끼면 후반 도달 지역이 +0.2~+0.5 늘어 너무 셌다. 6칸이면 넷째 보스 뒤 다 열리고 최상 다섯 + 하나를 고르게 된다.
--   균형의 보석은 상점에서 사면 칸 하나에 스텟 보석보다 약했고(×0.2), 드랍 전용으로 바꾸며 같은 단계 스텟 보석 값의 50%를 다섯 스텟에 주게 올린다(×0.5).
--   계산은 기획 세션 노트 trinkets-plan-1201.md 8·9절.
-- 하는 일:
--   1. 새 기록 표 adventure_refund_slots_1201(player, slots_before, gold, unequipped): 7·8칸을 돌려받은 사람. 화면 권한 없음.
--   2. 7·8칸 비우기: slots > 6인 사람은 7·8칸에 낀 것을 빼고(slot null, 가진 목록에 남음) 칸을 6으로, 산 칸 값을 마을 골드로 돌려준다
--      (7칸 1.25억, 8칸 1.25억 + 6.25억 = 7.5억). 그다음 제약: adventure_owned.slot 1~6, adventure_players.slots 2~6.
--   3. 균형의 보석 gem_all_1~6: value ×2.5(1,000 / 3,000 / 12,500 / 60,000 / 600,000 / 6,000,000), 모두 shop false. price·opens는 그대로(price > 0 제약).
--   4. 상점에서 산 균형의 보석(paid > 0)을 거두고 산 값을 골드로 돌려준다. 기록은 drops 파일의 adventure_refund_1201에 같이 남긴다(item으로 구분).
--      낀 것은 그 칸이 빈다. 드랍으로 얻은 것(paid 0)은 남고 새 값을 따른다.
--   5. 드랍 표 adventure_item_drops: 균형 1~5단계 10줄 더함, 유령 늪(adv_10) 보스 균형 5 줄 지움(21 − 1 + 10 = 30줄). adventure_battle은 표를 읽으므로 그대로.
--   6. adventure_buy_slot(20261117000000_adventure.sql 본문): 최대 6칸, 칸 값 넷(20만 / 100만 / 500만 / 2,500만).
--   다시 실행해도 한 번만 된다: 2는 slots > 6 줄이 없으면 아무것도 안 하고, 4는 paid > 0 균형이 없으면 아무것도 안 하고, 나머지는 값을 넣는 식이다.
--   ⚠ 운영에 drops 파일(20261201100000)이 아직 없으면 이 파일 앞에 먼저 실행한다(adventure_items.shop, adventure_refund_1201, adventure_item_drops가 그 파일에 있음).
--
-- ⚠ 되돌리기 어려운 것(운영):
--   ① 7·8칸 값(7칸 1억 2,500만, 8칸 6억 2,500만)이 마을 골드로 들어간다. 되돌리려면 골드를 빼야 하는데 그 사이 쓴 골드는 뺄 수 없다.
--   ② 7·8칸에 낀 것이 빠지고 칸이 6으로 줄며, 제약이 2~6이라 다시 8로 늘릴 수 없다. 빠진 owned id는 adventure_refund_slots_1201.unequipped에 남는다.
--   ③ 상점에서 산 균형의 보석이 사라지고 산 값(paid)이 골드로 들어간다. 지운 줄은 adventure_refund_1201에 남는다.
--   실행 전에 backup-prod.ps1로 백업하고, 아래 '실행 전 읽기 쿼리'로 돌려줄 골드 합을 먼저 사용자에게 보인다.
--   차례: SQL과 화면을 함께 올린다. SQL만 먼저면 예전 화면에 "칸 n / 8"과 7·8칸 가격이 보이지만 서버가 'slot locked'로 막는다.
--
-- 실행 전 읽기 쿼리(운영 DB에서 읽기만):
--   -- 칸 값: 사람별
--   select p.nickname, a.slots, case a.slots when 8 then 750000000 when 7 then 125000000 else 0 end as gold,
--     (select count(*) from public.adventure_owned o where o.player = a.player and o.slot > 6) as worn_in_7_8
--   from public.adventure_players a join public.profiles p on p.id = a.player where a.slots > 6 order by gold desc;
--   -- 균형의 보석(상점에서 산 것): 사람별·종류별
--   select p.nickname, o.item, count(*), sum(o.paid) from public.adventure_owned o join public.profiles p on p.id = o.player
--   where o.item like 'gem_all_%' and o.paid > 0 group by 1, 2 order by 1, 2;
--   -- 합계(골드), 그리고 확인 쿼리의 S(slots > 6 사람 수)·B(산 균형 줄 수)
--   select (select coalesce(sum(case slots when 8 then 750000000 when 7 then 125000000 else 0 end), 0) from public.adventure_players) as slot_gold,
--     (select coalesce(sum(paid), 0) from public.adventure_owned where item like 'gem_all_%' and paid > 0) as gem_all_gold,
--     (select count(*) from public.adventure_players where slots > 6) as s, (select count(*) from public.adventure_owned where item like 'gem_all_%' and paid > 0) as b;
--
-- 확인 쿼리(운영 DB에서 읽기만, 모든 칸 true. S·B는 위 마지막 읽기 쿼리의 s·b로 바꾼다):
--   select
--     (select coalesce(max(slots), 2) from public.adventure_players) <= 6 as slots_max_6,
--     not exists (select 1 from public.adventure_owned where slot > 6) as no_slot_over_6,
--     (select pg_get_constraintdef(oid) from pg_constraint where conname = 'adventure_owned_slot_check' and conrelid = 'public.adventure_owned'::regclass)
--       = 'CHECK (((slot >= 1) AND (slot <= 6)))' as owned_slot_check,
--     (select pg_get_constraintdef(oid) from pg_constraint where conname = 'adventure_players_slots_check' and conrelid = 'public.adventure_players'::regclass)
--       = 'CHECK (((slots >= 2) AND (slots <= 6)))' as players_slots_check,
--     (select count(*) from public.adventure_refund_slots_1201) = S as refund_slots_rows,
--     (select count(*) from public.adventure_refund_1201 where item like 'gem_all_%') = B as refund_gem_all_rows,
--     (select count(*) from public.adventure_items where kind = 'gem' and stat = 'all' and not shop and (id, tier, value) in (values
--       ('gem_all_1', 1, 1000), ('gem_all_2', 2, 3000), ('gem_all_3', 3, 12500), ('gem_all_4', 4, 60000),
--       ('gem_all_5', 5, 600000), ('gem_all_6', 6, 6000000))) = 6 as gem_all_ok,
--     (select count(*) from public.adventure_items where not shop) = 24 as shop_off_24,
--     not exists (select 1 from public.adventure_owned where item like 'gem_all_%' and paid > 0) as gem_all_reclaimed,
--     (select count(*) from public.adventure_item_drops) = 30 and (select count(*) from public.adventure_item_drops where item like 'gem_all_%') = 12
--       and not exists (select 1 from public.adventure_item_drops where zone = 'adv_10' and item like 'gem_all_%')
--       and (select sum(chance) from public.adventure_item_drops where item like 'gem_all_%') = 0.23 as drops_ok,
--     coalesce((select md5(replace(prosrc, E'\r', '')) from pg_proc where oid = to_regprocedure('public.adventure_buy_slot()')) = '2a52880969dd21221e2501a600144e8b', false) as f_buy_slot,
--     coalesce(has_function_privilege('authenticated', to_regprocedure('public.adventure_buy_slot()'), 'execute')
--       and not has_function_privilege('anon', to_regprocedure('public.adventure_buy_slot()'), 'execute'), false) as buy_slot_auth_only,
--     not has_table_privilege('authenticated', 'public.adventure_refund_slots_1201', 'SELECT,INSERT,UPDATE,DELETE')
--       and not has_table_privilege('anon', 'public.adventure_refund_slots_1201', 'SELECT,INSERT,UPDATE,DELETE')
--       and (select relrowsecurity from pg_class where oid = 'public.adventure_refund_slots_1201'::regclass) as new_table_private,
--     (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
--       and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
--     (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--       where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only,
--     not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as profiles_anon_none,
--     not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
--       and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
--       and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
--         or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
--           and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as no_open_writes,
--     (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE' as same_write_policies;
--   칸 뜻: slots_max_6·no_slot_over_6 6칸 넘는 사람·낀 것 없음, owned_slot_check·players_slots_check 새 제약, refund_slots_rows 칸 값 돌려받은 사람 수 = 실행 전 세기,
--     refund_gem_all_rows 거둔 균형 줄 수 = 실행 전 세기, gem_all_ok 새 값과 상점에서 뺌, shop_off_24 상점에 안 나오는 줄 20 + 균형 1~4단계 넷,
--     gem_all_reclaimed 산 균형이 남지 않음, drops_ok 드랍 표 30줄·균형 12줄(유령 늪 줄 없음), f_buy_slot 새 함수 본문, buy_slot_auth_only 칸 사기는 로그인한 사람만,
--     new_table_private 새 표에 화면 권한 없음, 뒤 다섯 칸은 권한 확인(docs/agent/workflow.md 3절, 20261128410000_profiles_grants.sql).

-- ───────── 1. 기록 표 ─────────
create table if not exists public.adventure_refund_slots_1201 (
  player uuid primary key,
  slots_before integer not null,
  gold numeric not null,
  unequipped jsonb not null default '[]',
  refunded_at timestamptz not null default now()
);
comment on table public.adventure_refund_slots_1201 is '2026-12-01 장신구 칸을 6칸으로 줄이며 7·8칸 값을 골드로 돌려주고 7·8칸에 낀 것(owned id)을 뺀 기록(20261201200000_adventure_six_slots.sql)';
alter table public.adventure_refund_slots_1201 enable row level security;
revoke all on table public.adventure_refund_slots_1201 from anon, authenticated;

-- ───────── 2. 7·8칸 비우기와 칸 값 돌려주기 ─────────
-- 한 문장이다. 두 번째 실행은 slots > 6 줄이 없어 아무것도 바꾸지 않는다. CTE 안 update 셋은 서로 다른 표를 건드린다.
with over as (
  select a.player, a.slots,
    case a.slots when 8 then 750000000 when 7 then 125000000 else 0 end as gold,
    coalesce((select jsonb_agg(o.id order by o.slot) from public.adventure_owned as o where o.player = a.player and o.slot > 6), '[]') as unequipped
  from public.adventure_players as a where a.slots > 6
), logged as (
  insert into public.adventure_refund_slots_1201 (player, slots_before, gold, unequipped)
  select over.player, over.slots, over.gold, over.unequipped from over
  on conflict (player) do nothing
  returning player, gold
), freed as (
  update public.adventure_owned as o set slot = null from logged where o.player = logged.player and o.slot > 6 returning o.id
), paid as (
  update public.profiles as p set gold = p.gold + logged.gold from logged where p.id = logged.player returning p.id
)
update public.adventure_players as a set slots = 6 from logged where a.player = logged.player;

alter table public.adventure_owned drop constraint if exists adventure_owned_slot_check;
alter table public.adventure_owned add constraint adventure_owned_slot_check check (slot between 1 and 6);
alter table public.adventure_players drop constraint if exists adventure_players_slots_check;
alter table public.adventure_players add constraint adventure_players_slots_check check (slots between 2 and 6);

-- ───────── 3. 균형의 보석 값과 상점 ─────────
-- 같은 단계 스텟 보석 값의 50%를 다섯 스텟 각각에. 상점에 안 나온다(드랍 전용). price·opens는 그대로 둔다.
update public.adventure_items as i set value = v.value, shop = false
  from (values (1, 1000), (2, 3000), (3, 12500), (4, 60000), (5, 600000), (6, 6000000)) as v (tier, value)
  where i.id = 'gem_all_' || v.tier;

-- ───────── 4. 상점에서 산 균형의 보석 거두기 ─────────
-- paid > 0(산 것)만 거둔다. 드랍으로 얻은 줄(paid 0)은 남는다. 이 SQL 뒤에는 균형을 살 수 없어 다시 실행해도 아무것도 바뀌지 않는다.
with gone as (
  delete from public.adventure_owned as o
  where o.paid > 0 and o.item like 'gem_all_%'
  returning o.id, o.player, o.item, o.paid, o.slot
), logged as (
  insert into public.adventure_refund_1201 (owned_id, player, item, paid, slot)
  select gone.id, gone.player, gone.item, gone.paid, gone.slot from gone
  on conflict do nothing
  returning player, paid
)
update public.profiles as p set gold = p.gold + r.total
  from (select logged.player, sum(logged.paid) as total from logged group by logged.player) as r
  where p.id = r.player;

-- ───────── 5. 드랍 표 ─────────
insert into public.adventure_item_drops (zone, spot, idx, item, tier, chance) values
  ('adv_1', 'mini', 1, 'gem_all_1', 1, 0.03),
  ('adv_1', 'mini', 2, 'gem_all_1', 1, 0.03),
  ('adv_2', 'mini', 1, 'gem_all_2', 2, 0.02),
  ('adv_2', 'mini', 2, 'gem_all_2', 2, 0.02),
  ('adv_2', 'mini', 3, 'gem_all_2', 2, 0.02),
  ('adv_2', 'mini', 4, 'gem_all_2', 2, 0.02),
  ('adv_3', 'mini', 1, 'gem_all_3', 3, 0.03),
  ('adv_5', 'boss', null, 'gem_all_4', 4, 0.02),
  ('adv_7', 'boss', null, 'gem_all_5', 5, 0.015),
  ('adv_8', 'boss', null, 'gem_all_5', 5, 0.015)
on conflict on constraint adventure_item_drops_key do update set chance = excluded.chance;
delete from public.adventure_item_drops where zone = 'adv_10' and spot = 'boss' and item = 'gem_all_5';

-- ───────── 6. 칸 사기 ─────────
-- adventure_buy_slot: 20261117000000_adventure.sql 본문 + 최대 6칸, 칸 값 넷.
create or replace function public.adventure_buy_slot() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  a public.adventure_players%rowtype;
  cap integer;
  price numeric;
begin
  select * into me from public.profiles as p where p.id = auth.uid() for update;
  if not found then
    raise exception 'no profile';
  end if;
  if me.map <> 'plains' then
    raise exception 'not at the gate';
  end if;
  a := public.adventure_prepare(me.id);
  if a.in_run then
    raise exception 'in run';
  end if;
  cap := least(6, 2 + (select count(*) from public.adventure_bosses as b where b.player = me.id)::integer);
  if a.slots >= cap then
    raise exception 'slot locked';
  end if;
  price := (array[200000, 1000000, 5000000, 25000000])[a.slots - 1];
  if me.gold < price then
    raise exception 'not enough gold';
  end if;
  update public.profiles as p set gold = p.gold - price where p.id = me.id;
  update public.adventure_players as x set slots = x.slots + 1 where x.player = me.id;
  return public.adventure_view(me.id);
end;
$$;
