-- 사람이 지키는 가게 둘(2026-12-25): 요리 재료를 골드로 사는 가게, 방에 두는 장식을 골드로 사는 가게.
--   20261229600000_city_people.sql(가게를 지키는 두 사람) 다음에 실행한다.
--
-- 하는 일:
--   1. 표 넷(모두 RLS, 권한 없음. 읽고 쓰는 것은 아래 함수로만 한다):
--      content_shops        가게(id, 이름, 지키는 NPC, 서 있어야 하는 맵, 켜짐)
--      content_shop_items   파는 물건(가게, 종류 crop·stash·decor, 물건, 값, 하루에 살 수 있는 수, 가질 수 있는 수, 켜짐). Studio에서 값과 수를 고친다.
--      player_shop_buys     그날 산 수(플레이어, 날짜, 가게, 물건)
--      player_shop_decor    산 장식(플레이어, 물건)
--   2. 함수:
--      city_shop_state(가게)                  물건 목록(이름, 값, 오늘 남은 수, 가진 수)과 내 골드
--      city_shop_buy(가게, 종류, 물건, 수)     값과 수를 서버가 셈해 골드를 빼고 물건을 준다. 프로필 줄을 잠가 두 번 겹쳐 불러도 차례로 처리한다.
--      city_shop_decor()                      내가 산 장식 목록(인벤토리 장식품 탭)
--      city_shop_price(종류, 물건, 적힌 값)    실제 값 = 적힌 값과 "지금 파는 값의 2배" 가운데 큰 쪽(속 함수)
--   3. 물건: 재료 여덟 가지, 장식 여섯 가지.
--
-- 값 규칙: 산 재료를 되팔거나, 부탁에 건네거나(파는 값의 1.5배), 요리해서 부탁에 건네도(재료 파는 값 합의 1.5배) 골드가 늘지 않게
--   재료 값은 언제나 파는 값의 2배 이상이다. 표의 값을 Studio에서 낮게 고치거나 작물·주운 물건의 파는 값이 올라도 함수가 2배 아래로 받지 않는다.
--   산 작물은 보통 등급(normal, 덧값 0)으로 들어간다. 음식은 팔 수 없고 장식은 되팔 수 없다.
-- 하루는 한국 시간 날짜다. 다시 실행해도 된다(있는 줄은 건드리지 않는다). 전체가 한 트랜잭션이다.
--
-- ⚠ 배포 순서: 20261229600000 → 이 파일 → 화면 배포. 이 파일만 실행했을 때 지금 화면은 그대로다.
-- ⚠ 가게를 쉬게 하려면: update public.content_shops set enabled = false where id = 'grocery';   물건 하나만: content_shop_items.enabled
-- ⚠ 되돌리는 SQL: city-shops-rollback-1225.sql. 확인 쿼리(읽기만): 파일 맨 아래 select와 같고 city-shops-check-1225.sql에 따로 있다.

begin;

create table if not exists public.content_shops (
  id text primary key check (id ~ '^[a-z][a-z0-9_-]{1,31}$'),
  name text not null check (char_length(name) between 1 and 20),
  npc_id text not null references public.content_npcs (id),
  map text not null check (char_length(map) between 1 and 32),
  enabled boolean not null default true,
  sort integer not null default 0,
  note text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.content_shops is '사람이 지키는 가게. map: 이 맵에 서 있을 때만 살 수 있다. enabled를 끄면 창이 열리지 않는다.';

create table if not exists public.content_shop_items (
  shop text not null references public.content_shops (id),
  item_kind text not null check (item_kind in ('crop', 'stash', 'decor')),
  item text not null check (item ~ '^[a-z0-9_]{1,32}$'),
  name text not null default '' check (char_length(name) <= 20),
  price integer not null check (price between 1 and 100000000),
  day_limit integer check (day_limit between 1 and 999),
  own_limit integer check (own_limit between 1 and 999),
  enabled boolean not null default true,
  sort integer not null default 0,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (shop, item_kind, item),
  constraint content_shop_items_decor check (item_kind <> 'decor' or (own_limit is not null and name <> ''))
);
comment on table public.content_shop_items is '가게에서 파는 물건. item_kind: crop 작물(crops.id), stash 주운 물건(loot.item), decor 방 장식(화면 코드의 블록 id). price: 적힌 값(재료는 파는 값의 2배보다 낮게 적어도 2배로 받는다). day_limit: 하루에 살 수 있는 수(비우면 제한 없음). own_limit: 가질 수 있는 수(장식은 꼭 적는다). name: 장식의 이름(재료는 비워 두면 작물·물건 이름을 쓴다).';

create table if not exists public.player_shop_buys (
  player uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  shop text not null,
  item_kind text not null,
  item text not null,
  count integer not null check (count > 0),
  primary key (player, day, shop, item_kind, item)
);

create table if not exists public.player_shop_decor (
  player uuid not null references public.profiles (id) on delete cascade,
  item text not null,
  count integer not null check (count > 0),
  bought_at timestamptz not null default now(),
  primary key (player, item)
);

alter table public.content_shops enable row level security;
alter table public.content_shop_items enable row level security;
alter table public.player_shop_buys enable row level security;
alter table public.player_shop_decor enable row level security;
revoke all on public.content_shops, public.content_shop_items, public.player_shop_buys, public.player_shop_decor from public, anon, authenticated;

create or replace trigger content_touch before update on public.content_shops for each row execute function public.content_touch('id');
create or replace trigger content_touch before update on public.content_shop_items for each row execute function public.content_touch('item');

-- 실제 값: 적힌 값과 지금 파는 값의 2배 가운데 큰 쪽(장식은 적힌 값)
create or replace function public.city_shop_price(kind text, thing text, listed integer)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(listed, case kind
    when 'crop' then (select 2 * c.sell_price from public.crops as c where c.id = thing)
    when 'stash' then (select 2 * l.price from public.loot as l where l.item = thing)
    else null end);
$$;

-- 가게 한 곳의 목록과 내 골드(속 함수)
create or replace function public.city_shop_view(who uuid, shop_id text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'shop', shop_id,
    'gold', (select p.gold::text from public.profiles as p where p.id = who),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'kind', i.item_kind,
        'item', i.item,
        'name', case i.item_kind
          when 'crop' then coalesce(nullif(i.name, ''), (select c.name from public.crops as c where c.id = i.item))
          when 'stash' then coalesce(nullif(i.name, ''), (select l.name from public.loot as l where l.item = i.item))
          else i.name end,
        'price', public.city_shop_price(i.item_kind, i.item, i.price),
        'day_limit', i.day_limit,
        'bought', coalesce((select b.count from public.player_shop_buys as b
          where b.player = who and b.day = (now() at time zone 'Asia/Seoul')::date and b.shop = i.shop and b.item_kind = i.item_kind and b.item = i.item), 0),
        'own_limit', i.own_limit,
        'owned', case i.item_kind
          when 'crop' then coalesce((select sum(s.count) from public.farm_stock as s where s.player = who and s.crop = i.item and s.kind <> 'seed'), 0)
          when 'stash' then coalesce((select s.count from public.stash as s where s.player = who and s.item = i.item), 0)
          else coalesce((select d.count from public.player_shop_decor as d where d.player = who and d.item = i.item), 0) end
      ) order by i.sort, i.item)
      from public.content_shop_items as i
      where i.shop = shop_id and i.enabled
        and case i.item_kind when 'crop' then exists (select 1 from public.crops as c where c.id = i.item)
          when 'stash' then exists (select 1 from public.loot as l where l.item = i.item) else true end), '[]'::jsonb));
$$;

create or replace function public.city_shop_state(shop text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  here text;
  s public.content_shops%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select c.* into s from public.content_shops as c where c.id = city_shop_state.shop and c.enabled;
  if not found then
    raise exception 'unknown shop';
  end if;
  select p.map into here from public.profiles as p where p.id = me;
  if here is distinct from s.map then
    raise exception 'not here';
  end if;
  return public.city_shop_view(me, s.id);
end;
$$;

create or replace function public.city_shop_buy(shop text, item_kind text, item text, amount integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
  here text;
  have numeric;
  s public.content_shops%rowtype;
  i public.content_shop_items%rowtype;
  each integer;
  cost numeric;
  bought integer;
  owned integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if amount is null or amount < 1 or amount > 99 then
    raise exception 'bad count';
  end if;
  -- 프로필 줄을 잠근다: 같은 사람이 겹쳐 부르면 뒤의 것은 앞의 것이 끝난 뒤의 골드와 산 수를 본다.
  select p.map, p.gold into here, have from public.profiles as p where p.id = me for update;
  if not found then
    raise exception 'not signed in';
  end if;
  select c.* into s from public.content_shops as c where c.id = city_shop_buy.shop and c.enabled;
  if not found then
    raise exception 'unknown shop';
  end if;
  if here is distinct from s.map then
    raise exception 'not here';
  end if;
  select t.* into i from public.content_shop_items as t
    where t.shop = s.id and t.item_kind = city_shop_buy.item_kind and t.item = city_shop_buy.item and t.enabled;
  if not found
    or (i.item_kind = 'crop' and not exists (select 1 from public.crops as c where c.id = i.item))
    or (i.item_kind = 'stash' and not exists (select 1 from public.loot as l where l.item = i.item)) then
    raise exception 'unknown item';
  end if;

  select coalesce((select b.count from public.player_shop_buys as b
    where b.player = me and b.day = today and b.shop = s.id and b.item_kind = i.item_kind and b.item = i.item), 0) into bought;
  if i.day_limit is not null and bought + amount > i.day_limit then
    raise exception 'day limit';
  end if;
  if i.item_kind = 'decor' then
    select coalesce((select d.count from public.player_shop_decor as d where d.player = me and d.item = i.item), 0) into owned;
    if owned + amount > i.own_limit then
      raise exception 'own limit';
    end if;
  end if;

  each := public.city_shop_price(i.item_kind, i.item, i.price);
  cost := each::numeric * amount;
  if each is null or each < 1 or have < cost then
    raise exception 'not enough gold';
  end if;

  update public.profiles as p set gold = p.gold - cost where p.id = me;
  insert into public.player_shop_buys as b (player, day, shop, item_kind, item, count) values (me, today, s.id, i.item_kind, i.item, amount)
    on conflict on constraint player_shop_buys_pkey do update set count = b.count + excluded.count;
  if i.item_kind = 'crop' then
    insert into public.farm_stock as f (player, kind, crop, count, stack) values (me, 'normal', i.item, amount, 0)
      on conflict on constraint farm_stock_pkey do update set count = f.count + excluded.count;
  elsif i.item_kind = 'stash' then
    insert into public.stash as t (player, item, count) values (me, i.item, amount)
      on conflict on constraint stash_pkey do update set count = t.count + excluded.count;
  else
    insert into public.player_shop_decor as d (player, item, count) values (me, i.item, amount)
      on conflict on constraint player_shop_decor_pkey do update set count = d.count + excluded.count;
  end if;
  return public.city_shop_view(me, s.id) || jsonb_build_object('paid', cost::text, 'got', amount);
end;
$$;

create or replace function public.city_shop_decor()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select jsonb_agg(d.item order by d.item) from public.player_shop_decor as d where d.player = auth.uid()), '[]'::jsonb);
$$;

revoke all on function public.city_shop_price(text, text, integer), public.city_shop_view(uuid, text), public.city_shop_state(text),
  public.city_shop_buy(text, text, text, integer), public.city_shop_decor() from public, anon, authenticated;
grant execute on function public.city_shop_state(text), public.city_shop_buy(text, text, text, integer), public.city_shop_decor() to authenticated;

-- 3. 가게와 물건(가게를 지키는 사람이 있을 때만 넣는다)
insert into public.content_shops (id, name, npc_id, map, sort)
select v.id, v.name, v.npc_id, v.map, v.sort
from (values ('grocery', '동네 가게', 'cornershop', 'ch_shop', 1), ('gift', '기념품 가게', 'giftclerk', 'tw_lobby', 2)) as v (id, name, npc_id, map, sort)
where exists (select 1 from public.content_npcs as n where n.id = v.npc_id)
on conflict (id) do nothing;

insert into public.content_shop_items (shop, item_kind, item, name, price, day_limit, own_limit, sort)
select v.shop, v.item_kind, v.item, v.name, v.price, v.day_limit, v.own_limit, v.sort
from (values
  ('grocery', 'crop', 'onion', '', 1400, 4, null::integer, 1),
  ('grocery', 'crop', 'tomato', '', 2300, 4, null, 2),
  ('grocery', 'crop', 'eggplant', '', 3000, 2, null, 3),
  ('grocery', 'crop', 'corn', '', 4600, 2, null, 4),
  ('grocery', 'stash', 'unknown_mushroom', '', 30, 10, null, 5),
  ('grocery', 'stash', 'roadside_grass', '', 15, 10, null, 6),
  ('grocery', 'stash', 'chicken_radish', '', 50, 5, null, 7),
  ('grocery', 'stash', 'rebel_carp', '', 80, 6, null, 8),
  ('gift', 'decor', 'tw_postcard_frame', '엽서 액자', 2000, null, 1, 1),
  ('gift', 'decor', 'tw_pennant', '기념 깃발', 3000, null, 1, 2),
  ('gift', 'decor', 'tw_mug', '기념 머그잔', 4000, null, 1, 3),
  ('gift', 'decor', 'tw_cablecar_model', '케이블카 모형', 8000, null, 1, 4),
  ('gift', 'decor', 'tw_snowglobe', '스노볼', 10000, null, 1, 5),
  ('gift', 'decor', 'tw_tower_model', '타워 모형', 15000, null, 1, 6)
  ) as v (shop, item_kind, item, name, price, day_limit, own_limit, sort)
where exists (select 1 from public.content_shops as s where s.id = v.shop)
on conflict (shop, item_kind, item) do nothing;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 2 and bool_and(s.enabled and n.enabled) from public.content_shops s join public.content_npcs n on n.id = s.npc_id and s.map = any (n.maps) where s.id in ('grocery', 'gift')) as "가게_둘",
  (select count(*) = 8 and bool_and(i.enabled and i.day_limit is not null) from public.content_shop_items i where i.shop = 'grocery' and i.item_kind in ('crop', 'stash')) as "재료_여덟",
  (select count(*) = 6 and bool_and(i.enabled and i.own_limit = 1 and i.name <> '') from public.content_shop_items i where i.shop = 'gift' and i.item_kind = 'decor') as "장식_여섯",
  (select count(*) = 0 from public.content_shop_items i where i.item_kind <> 'decor' and not case i.item_kind
      when 'crop' then exists (select 1 from public.crops c where c.id = i.item)
      when 'stash' then exists (select 1 from public.loot l where l.item = i.item) else false end) as "재료_모두_있음",
  -- 값 규칙: 실제 값이 파는 값의 2배 이상
  (select count(*) = 0 from public.content_shop_items i where i.item_kind = 'crop' and public.city_shop_price(i.item_kind, i.item, i.price) < 2 * (select c.sell_price from public.crops c where c.id = i.item))
    and (select count(*) = 0 from public.content_shop_items i where i.item_kind = 'stash' and public.city_shop_price(i.item_kind, i.item, i.price) < 2 * (select l.price from public.loot l where l.item = i.item)) as "값이_파는_값의_두_배_이상",
  (select public.city_shop_price('crop', c.id, 1) = 2 * c.sell_price from public.crops c order by c.sort limit 1)
    and (select public.city_shop_price('stash', l.item, 1) = 2 * l.price from public.loot l order by l.item limit 1)
    and public.city_shop_price('decor', 'x', 7) = 7 as "낮게_적어도_두_배",
  -- 부탁으로 받는 골드가 사는 값보다 적다(재료 부탁, 음식 부탁의 재료 가운데 가게에서 파는 것)
  (select count(*) = 0 from public.content_favor_items f join public.content_shop_items i on i.item_kind = f.item_kind and i.item = f.item
    where f.item_kind in ('crop', 'stash') and f.gold >= public.city_shop_price(i.item_kind, i.item, i.price)::numeric * f.count) as "부탁보다_비쌈",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      and not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'SELECT,INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'SELECT,INSERT,UPDATE')))) and count(*) = 4
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('content_shops', 'content_shop_items', 'player_shop_buys', 'player_shop_decor')) as "새_표_닫힘",
  (select count(*) = 0 from pg_policies where schemaname = 'public' and tablename in ('content_shops', 'content_shop_items', 'player_shop_buys', 'player_shop_decor')) as "새_표_정책_없음",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.city_shop_state(text)', 'public.city_shop_buy(text,text,text,integer)', 'public.city_shop_decor()']) f) as "로그인만_부름",
  (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.city_shop_price(text,text,integer)', 'public.city_shop_view(uuid,text)']) f) as "속_함수_닫힘",
  (select bool_and(p.prosecdef and p.proconfig @> array['search_path=""']) from pg_proc p
    where p.oid in ('public.city_shop_state(text)'::regprocedure, 'public.city_shop_buy(text,text,text,integer)'::regprocedure, 'public.city_shop_decor()'::regprocedure)) as "함수_길_고정",
  (select position('for update' in p.prosrc) > 0 and position('day limit' in p.prosrc) > 0 and position('not here' in p.prosrc) > 0 and position('bad count' in p.prosrc) > 0
    from pg_proc p where p.oid = 'public.city_shop_buy(text,text,text,integer)'::regprocedure) as "사기_함수_잠금과_확인",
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
