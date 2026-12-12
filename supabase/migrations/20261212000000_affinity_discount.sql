-- 직업 NPC 친밀도 할인(2026-12-12, 코드 세션 34, 사용자 "새 코드 세션 만들어서 친밀도 할인 시작해", PM 전달).
-- 기획: 본 checkout docs/balance/ITS_NPC_DESIGN/CONTENT_DB_DESIGN_1212.md 3-7·3-8·3-10·5절(표 이름과 모양),
--       CHATGPT_REPLY_AFFINITY_PERKS_1212.md A절(할인 값, 사용자 "할인율은 GPT 대로"). 서버 확인은 가볍게(사용자 결정, 위치 검증 없음).
--
-- 하는 일:
--   1. 사용자가 Studio에서 고치는 표 넷(로그인한 사람은 읽기만, 쓰기는 Studio·SQL Editor만):
--      content_settings        숫자 하나. 이번에는 할인 스위치 perk.discounts_on 한 줄(처음 0 = 꺼짐, 1이면 켬).
--      content_affinity_stages 친밀도 단계 다섯: 0~19점 0%, 20~39점 2%, 40~59점 4%, 60~79점 6%, 80~100점 10%.
--                              강화비·땅·능력치(restricted)는 0/1/2/3/5%. 1% = 100(bp).
--      content_price_rules     할인이 붙는 값 아홉과 누구의 친밀도를 보는지:
--                              tool·potion·pet_treat·rename_ticket → 상점 주인(shopkeeper), gear_buy → 견습 대장장이(apprentice),
--                              forge_fee → 대장장이(smith, 강화비만), seed·land → 농협 직원(coop), stat → 바리스타(barista).
--      content_discount_caps   하루(한국 날짜) 깎아 주는 골드 합: 전체 global 15,000G, 강화비 forge 3,000G, 땅 land 5,000G, 능력치 stat 5,000G.
--   2. 하루 절감 기록 player_discount_usage(계정·한국 날짜·한도마다 한 줄, 자기 줄만 읽음).
--   3. 공통 견적 함수: npc_stage(점수) → 단계, npc_discount_bp(사람, 값 종류) → 할인 bp,
--      npc_discount_left(사람, 한도) → 오늘 남은 절감, npc_discount_take(사람, 값 종류, 깎을 값, 정상가) → 실제로 깎은 골드(기록에 더함),
--      floor_sum(능력치 누진 값의 단위별 내림 합), discount_quote() → 화면이 창을 열 때 한 번 받는 견적.
--   4. 결제 함수 아홉(buy_tool, buy_potion, buy_pet_treats, buy_rename_ticket, buy_gear, forge_gear, buy_seeds, buy_plots, buy_stat)은
--      **2026-12-12 운영 DB 정의를 읽기만으로 가져와** 할인 줄만 더했다(정상가 셈은 그대로, 운영 가격 표를 그대로 읽음).
--      깎을 값 = 단위마다 내림(정상가 × bp / 10000)의 합. 같은 값 여러 개는 개수 × 한 개 값의 내림, 땅은 칸마다, 능력치는 포인트마다.
--      그래서 나눠 사도 깎는 합이 같다. 그 값을 오늘 남은 한도(전체와 묶음 중 작은 쪽)로 줄이고, 1G 이상인 결제는 최소 1G를 낸다.
--      jsonb를 돌려주는 여덟 함수는 돌려주는 값에 'saved'(이번에 깎은 골드)를 더한다. buy_gear·forge_gear의 'paid', buy_plots의 'cost'는
--      실제로 낸 값이다. buy_tool은 돌려주는 꼴(남은 골드 글자) 그대로다.
--      아홉 함수의 실행 권한은 authenticated만 남긴다(anon·public 거둠, 설계서 5절. 게임은 로그인해야 들어감).
--   할인하지 않는 곳은 표 값이 아니라 서버 규칙이다: 전리품·작물·무기·땅 팔기(sell_all, sell_crops, sell_gear, sell_plots),
--   강화 두루마리 세 가지 값(forge_gear 안), 주식(trade_stock), 도박(place_bet)은 할인 함수를 부르지 않고,
--   content_price_rules의 service는 위 아홉만 받는다(check). 노동청과 의사는 원래 무료다.
--   스위치가 0이거나, 그 줄·그 단계·그 한도가 꺼졌거나(enabled = false), 그 NPC와 이야기한 적이 없으면 할인 0이다.
--   다시 실행해도 된다(create table if not exists, 첫 값은 on conflict do nothing이라 Studio에서 고친 값을 덮지 않음,
--   정책·트리거는 지우고 다시, 함수는 create or replace).
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 화면을 배포한다. 스위치가 0이라 실행해도 값은 그대로다(예전 화면과 맞음).
--   스위치를 켜기 전에 화면을 배포해야 화면 숫자와 결제 값이 같다(예전 화면은 정상가를 보이고 서버는 깎은 값을 받는다).
--   켜기: update public.content_settings set value = 1 where key = 'perk.discounts_on';
-- ⚠ 되돌리기: 함수 아홉은 이 파일 앞의 운영 정의로 다시 만들면 된다(할인 줄만 다름). 표를 지우면 오늘 절감 기록과 Studio에서 고친 값이 사라진다.
--   drop function public.discount_quote(); drop function public.npc_discount_take(uuid, text, numeric, numeric);
--   drop function public.npc_discount_left(uuid, text); drop function public.npc_discount_bp(uuid, text); drop function public.npc_stage(integer);
--   drop function public.floor_sum(numeric, numeric, numeric, numeric);
--   drop table public.player_discount_usage, public.content_price_rules, public.content_discount_caps, public.content_affinity_stages, public.content_settings;
--   drop function public.content_touch();
--
-- 확인 쿼리(운영 DB에서 읽기만, 15칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select string_agg(stage || ':' || min_points || ':' || general_bp || ':' || restricted_bp, ',' order by stage) from public.content_affinity_stages)
--       = '0:0:0:0,1:20:200:100,2:40:400:200,3:60:600:300,4:80:1000:500' as stages,
--     (select string_agg(service || ':' || npc_id || ':' || grp || ':' || coalesce(cap, '-'), ',' order by service) from public.content_price_rules)
--       = 'forge_fee:smith:restricted:forge,gear_buy:apprentice:general:-,land:coop:restricted:land,pet_treat:shopkeeper:general:-,potion:shopkeeper:general:-,rename_ticket:shopkeeper:general:-,seed:coop:general:-,stat:barista:restricted:stat,tool:shopkeeper:general:-' as rules,
--     (select string_agg(cap || ':' || daily_gold, ',' order by cap) from public.content_discount_caps) = 'forge:3000,global:15000,land:5000,stat:5000' as caps,
--     (select value = 0 and min_value = 0 and max_value = 1 from public.content_settings where key = 'perk.discounts_on') as switch_off,
--     (select bool_and(c.relrowsecurity) from pg_class c where c.oid in ('public.content_settings'::regclass, 'public.content_affinity_stages'::regclass,
--       'public.content_price_rules'::regclass, 'public.content_discount_caps'::regclass, 'public.player_discount_usage'::regclass)) as rls_on,
--     coalesce((select bool_and(has_table_privilege('authenticated', t, 'SELECT') is false
--         and not has_table_privilege('authenticated', t, 'INSERT,UPDATE,DELETE,TRUNCATE')
--         and not has_table_privilege('anon', t, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'))
--       from unnest(array['public.content_settings', 'public.content_affinity_stages', 'public.content_price_rules', 'public.content_discount_caps']) t)
--       and has_column_privilege('authenticated', 'public.content_affinity_stages', 'general_bp', 'SELECT')
--       and not has_column_privilege('authenticated', 'public.content_affinity_stages', 'note', 'SELECT')
--       and has_table_privilege('authenticated', 'public.player_discount_usage', 'SELECT')
--       and not has_table_privilege('authenticated', 'public.player_discount_usage', 'INSERT,UPDATE,DELETE,TRUNCATE')
--       and not has_table_privilege('anon', 'public.player_discount_usage', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'), false) as table_grants,
--     (select string_agg(tablename || ':' || policyname || ':' || cmd, ',' order by tablename) from pg_policies where schemaname = 'public'
--       and tablename in ('content_settings', 'content_affinity_stages', 'content_price_rules', 'content_discount_caps', 'player_discount_usage'))
--       = 'content_affinity_stages:players read content:SELECT,content_discount_caps:players read content:SELECT,content_price_rules:players read content:SELECT,content_settings:players read content:SELECT,player_discount_usage:players read own discount usage:SELECT' as policies,
--     coalesce(has_function_privilege('authenticated', 'public.discount_quote()', 'execute')
--       and not has_function_privilege('anon', 'public.discount_quote()', 'execute')
--       and not has_function_privilege('authenticated', 'public.npc_discount_take(uuid,text,numeric,numeric)', 'execute')
--       and not has_function_privilege('authenticated', 'public.npc_discount_bp(uuid,text)', 'execute')
--       and not has_function_privilege('authenticated', 'public.npc_discount_left(uuid,text)', 'execute')
--       and not has_function_privilege('authenticated', 'public.npc_stage(integer)', 'execute')
--       and not has_function_privilege('authenticated', 'public.floor_sum(numeric,numeric,numeric,numeric)', 'execute'), false) as fn_grants,
--     (select bool_and(position('npc_discount_take' in p.prosrc) > 0 and p.prosecdef
--         and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute'))
--       from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
--       ('buy_tool', 'buy_potion', 'buy_pet_treats', 'buy_rename_ticket', 'buy_gear', 'forge_gear', 'buy_seeds', 'buy_plots', 'buy_stat')) as nine_discounted,
--     (select count(*) = 6 and bool_and(position('npc_discount' in p.prosrc) = 0) from pg_proc p where p.pronamespace = 'public'::regnamespace
--       and p.proname in ('sell_all', 'sell_crops', 'sell_gear', 'sell_plots', 'trade_stock', 'place_bet')) as no_discount_on_sells,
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

-- ───────── 0. 공통 트리거: 고친 때를 적고 열쇠는 바꾸지 못하게(설계서 3-1 content_touch) ─────────
create or replace function public.content_touch() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if to_jsonb(new) ->> tg_argv[0] is distinct from to_jsonb(old) ->> tg_argv[0] then
    raise exception '열쇠는 바꿀 수 없습니다. 새 줄을 만들고 이 줄은 enabled를 끄세요.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function public.content_touch() from public, anon, authenticated;

-- ───────── 1. 사용자가 고치는 표 ─────────
create table if not exists public.content_settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$'),
  value numeric not null,
  min_value numeric not null,
  max_value numeric not null,
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now(),
  constraint content_settings_range check (min_value <= max_value and value between min_value and max_value)
);
comment on table public.content_settings is '숫자 설정. value만 고칩니다(min_value~max_value 안). 줄을 지우지 말고 enabled를 끄면 기본값으로 돌아갑니다. perk.discounts_on: 친밀도 할인 1 켬, 0 끔.';

create table if not exists public.content_affinity_stages (
  stage smallint primary key check (stage between 0 and 4),
  name text not null check (char_length(name) between 1 and 12),
  min_points smallint not null unique check (min_points between 0 and 100),
  general_bp integer not null check (general_bp between 0 and 2000),
  restricted_bp integer not null check (restricted_bp between 0 and 1000),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.content_affinity_stages is '친밀도 단계. min_points점부터 그 단계. 할인은 1% = 100: general_bp 일반(상점·무기 사기·씨앗), restricted_bp 강화비·땅·능력치. name은 화면에 쓰지 않습니다. enabled를 끄면 그 단계 할인 0.';

create table if not exists public.content_discount_caps (
  cap text primary key check (cap ~ '^[a-z_]+$'),
  daily_gold integer not null check (daily_gold between 0 and 1000000),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.content_discount_caps is '하루(한국 날짜) 할인으로 깎아 주는 골드 합. global은 모든 할인에 늘 함께 걸립니다. 다 쓰면 정상가. enabled를 끄면 그 한도를 쓰는 할인 0(global을 끄면 모든 할인 0).';

create table if not exists public.content_price_rules (
  service text primary key check (service in ('tool', 'potion', 'pet_treat', 'rename_ticket', 'gear_buy', 'forge_fee', 'seed', 'land', 'stat')),
  -- 누구의 친밀도를 보나. 직업 NPC id(src/game/npcs.ts). content_npcs 표가 생기면 그 표의 외래 키로 바꾼다.
  npc_id text not null check (npc_id in ('shopkeeper', 'smith', 'apprentice', 'labor', 'coop', 'doctor', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista')),
  grp text not null check (grp in ('general', 'restricted')),
  cap text references public.content_discount_caps (cap) check (cap <> 'global'),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.content_price_rules is '할인이 붙는 값 아홉. npc_id의 친밀도 단계로 할인(grp general 일반, restricted 제한). cap은 묶음 한도(global은 늘 함께). enabled를 끄면 그 값 할인 0. 팔기·두루마리·주식·도박은 이 표가 아니라 서버 규칙으로 할인하지 않습니다.';

drop trigger if exists content_touch on public.content_settings;
create trigger content_touch before update on public.content_settings for each row execute function public.content_touch('key');
drop trigger if exists content_touch on public.content_affinity_stages;
create trigger content_touch before update on public.content_affinity_stages for each row execute function public.content_touch('stage');
drop trigger if exists content_touch on public.content_discount_caps;
create trigger content_touch before update on public.content_discount_caps for each row execute function public.content_touch('cap');
drop trigger if exists content_touch on public.content_price_rules;
create trigger content_touch before update on public.content_price_rules for each row execute function public.content_touch('service');

-- 첫 값(설계서 결정 1, ChatGPT 1차 A-1·A-2). 이미 있는 줄(Studio에서 고친 값)은 덮지 않는다.
insert into public.content_settings (key, value, min_value, max_value, note) values
  ('perk.discounts_on', 0, 0, 1, '친밀도 할인 스위치. 시험 뒤 1로 켭니다.')
on conflict (key) do nothing;

insert into public.content_affinity_stages (stage, name, min_points, general_bp, restricted_bp) values
  (0, '낯선', 0, 0, 0),
  (1, '안면', 20, 200, 100),
  (2, '친숙', 40, 400, 200),
  (3, '친구', 60, 600, 300),
  (4, '가까운 친구', 80, 1000, 500)
on conflict (stage) do nothing;

insert into public.content_discount_caps (cap, daily_gold) values
  ('global', 15000),
  ('forge', 3000),
  ('land', 5000),
  ('stat', 5000)
on conflict (cap) do nothing;

insert into public.content_price_rules (service, npc_id, grp, cap) values
  ('tool', 'shopkeeper', 'general', null),
  ('potion', 'shopkeeper', 'general', null),
  ('pet_treat', 'shopkeeper', 'general', null),
  ('rename_ticket', 'shopkeeper', 'general', null),
  ('gear_buy', 'apprentice', 'general', null),
  ('forge_fee', 'smith', 'restricted', 'forge'),
  ('seed', 'coop', 'general', null),
  ('land', 'coop', 'restricted', 'land'),
  ('stat', 'barista', 'restricted', 'stat')
on conflict (service) do nothing;

-- ───────── 2. 하루 절감 기록 ─────────
create table if not exists public.player_discount_usage (
  player uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  cap text not null references public.content_discount_caps (cap) on delete cascade,
  saved bigint not null default 0 check (saved >= 0),
  constraint player_discount_usage_pkey primary key (player, day, cap)
);

-- 권한: content 표는 로그인한 사람이 모두 읽고(note, updated_at은 주지 않음), 기록은 자기 줄만 읽는다. 쓰기 권한·쓰기 정책은 없다.
alter table public.content_settings enable row level security;
alter table public.content_affinity_stages enable row level security;
alter table public.content_discount_caps enable row level security;
alter table public.content_price_rules enable row level security;
alter table public.player_discount_usage enable row level security;
revoke all on table public.content_settings, public.content_affinity_stages, public.content_discount_caps, public.content_price_rules,
  public.player_discount_usage from public, anon, authenticated;
grant select (key, value, min_value, max_value, enabled) on table public.content_settings to authenticated;
grant select (stage, name, min_points, general_bp, restricted_bp, enabled) on table public.content_affinity_stages to authenticated;
grant select (cap, daily_gold, enabled) on table public.content_discount_caps to authenticated;
grant select (service, npc_id, grp, cap, enabled) on table public.content_price_rules to authenticated;
grant select on table public.player_discount_usage to authenticated;
drop policy if exists "players read content" on public.content_settings;
create policy "players read content" on public.content_settings for select to authenticated using (true);
drop policy if exists "players read content" on public.content_affinity_stages;
create policy "players read content" on public.content_affinity_stages for select to authenticated using (true);
drop policy if exists "players read content" on public.content_discount_caps;
create policy "players read content" on public.content_discount_caps for select to authenticated using (true);
drop policy if exists "players read content" on public.content_price_rules;
create policy "players read content" on public.content_price_rules for select to authenticated using (true);
drop policy if exists "players read own discount usage" on public.player_discount_usage;
create policy "players read own discount usage" on public.player_discount_usage for select to authenticated using (player = (select auth.uid()));

-- ───────── 3. 공통 견적 ─────────
-- 친밀도 점수의 단계. min_points가 점수 이하인 단계 가운데 가장 높은 것(꺼진 단계도 경계로는 센다).
create or replace function public.npc_stage(points integer) returns smallint
language sql stable set search_path = ''
as $$
  select s.stage from public.content_affinity_stages s where s.min_points <= greatest(coalesce(points, 0), 0) order by s.min_points desc limit 1;
$$;

-- 그 사람이 그 값 종류에서 받는 할인(1% = 100). 스위치가 꺼졌거나 규칙·단계·한도(global과 묶음)가 꺼졌으면 0.
create or replace function public.npc_discount_bp(who uuid, svc text) returns integer
language plpgsql stable set search_path = ''
as $$
declare
  r public.content_price_rules%rowtype;
  st public.content_affinity_stages%rowtype;
  pts integer;
begin
  if who is null then
    return 0;
  end if;
  if coalesce((select s.value from public.content_settings s where s.key = 'perk.discounts_on' and s.enabled), 0) < 1 then
    return 0;
  end if;
  select p.* into r from public.content_price_rules p where p.service = svc and p.enabled;
  if not found then
    return 0;
  end if;
  if not exists (select 1 from public.content_discount_caps c where c.cap = 'global' and c.enabled)
    or (r.cap is not null and not exists (select 1 from public.content_discount_caps c where c.cap = r.cap and c.enabled)) then
    return 0;
  end if;
  select a.points into pts from public.npc_affinity a where a.player = who and a.npc = r.npc_id;
  select s.* into st from public.content_affinity_stages s where s.stage = public.npc_stage(pts);
  if not found or not st.enabled then
    return 0;
  end if;
  return case r.grp when 'general' then st.general_bp else st.restricted_bp end;
end;
$$;

-- 그 한도 하나에서 오늘(한국 날짜) 남은 절감. 한도 줄이 없거나 꺼졌으면 0.
create or replace function public.npc_discount_left(who uuid, cap_id text) returns bigint
language sql stable set search_path = ''
as $$
  select coalesce((
    select greatest(0, c.daily_gold - coalesce((
      select u.saved from public.player_discount_usage u
      where u.player = who and u.day = (now() at time zone 'Asia/Seoul')::date and u.cap = c.cap
    ), 0))
    from public.content_discount_caps c where c.cap = cap_id and c.enabled
  ), 0);
$$;

-- 깎으려는 골드(wanted)를 오늘 남은 한도(global과 그 값의 묶음 한도 가운데 작은 쪽)로 줄여 기록에 더하고, 실제로 깎은 골드를 돌려준다.
-- 정상가(normal)가 1G 이상이면 적어도 1G는 내게 한다. 같은 사람이 동시에 사도 기록 줄을 잠가 한도를 넘지 않는다(global을 먼저 잠금).
-- 부른 결제가 뒤에서 실패하면(골드 모자람 등) 같은 트랜잭션이라 기록도 함께 되돌아간다.
create or replace function public.npc_discount_take(who uuid, svc text, wanted numeric, normal numeric) returns numeric
language plpgsql volatile set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  cap_id text;
  room numeric;
  got numeric;
begin
  if who is null or wanted is null or normal is null or wanted <= 0 or normal <= 1 then
    return 0;
  end if;
  wanted := least(floor(wanted), normal - 1);
  select p.cap into cap_id from public.content_price_rules p where p.service = svc;
  insert into public.player_discount_usage as u (player, day, cap, saved)
    select who, today, c.cap, 0 from public.content_discount_caps c where c.cap in ('global', cap_id)
    on conflict on constraint player_discount_usage_pkey do nothing;
  perform 1 from public.player_discount_usage u where u.player = who and u.day = today and u.cap = 'global' for update;
  if cap_id is not null then
    perform 1 from public.player_discount_usage u where u.player = who and u.day = today and u.cap = cap_id for update;
    room := least(public.npc_discount_left(who, 'global'), public.npc_discount_left(who, cap_id));
  else
    room := public.npc_discount_left(who, 'global');
  end if;
  got := least(wanted, room);
  if got <= 0 then
    return 0;
  end if;
  update public.player_discount_usage u set saved = u.saved + got
    where u.player = who and u.day = today and (u.cap = 'global' or u.cap = cap_id);
  return got;
end;
$$;

-- Σ_{i=0}^{n-1} floor((a·i + b) / m). 모두 0 이상의 정수, m ≥ 1(AtCoder Library floor_sum과 같은 셈, 몇 번 돌지 않음).
-- 능력치 값은 포인트마다 base + step × k로 오르므로, 포인트마다 내림한 할인의 합을 10억 포인트도 바로 셈한다.
create or replace function public.floor_sum(n numeric, m numeric, a numeric, b numeric) returns numeric
language plpgsql immutable set search_path = ''
as $$
declare
  ans numeric := 0;
  y numeric;
  t numeric;
begin
  if n is null or n <= 0 then
    return 0;
  end if;
  loop
    if a >= m then
      ans := ans + div(n * (n - 1), 2) * div(a, m);
      a := mod(a, m);
    end if;
    if b >= m then
      ans := ans + n * div(b, m);
      b := mod(b, m);
    end if;
    y := a * n + b;
    exit when y < m;
    n := div(y, m);
    b := mod(y, m);
    t := m;
    m := a;
    a := t;
  end loop;
  return ans;
end;
$$;

revoke execute on function public.npc_stage(integer) from public, anon, authenticated;
revoke execute on function public.npc_discount_bp(uuid, text) from public, anon, authenticated;
revoke execute on function public.npc_discount_left(uuid, text) from public, anon, authenticated;
revoke execute on function public.npc_discount_take(uuid, text, numeric, numeric) from public, anon, authenticated;
revoke execute on function public.floor_sum(numeric, numeric, numeric, numeric) from public, anon, authenticated;

-- 화면이 가게 창을 열 때 한 번 받는 견적. {rules: {값 종류: {bp, cap}}(할인이 붙는 것만), left: {한도: 오늘 남은 골드}}.
-- 화면은 결제 함수와 같은 식으로 결제할 값을 미리 셈해 보인다. 실제 값은 결제 함수가 다시 셈한다.
create or replace function public.discount_quote() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  svc text;
  bp integer;
  rules jsonb := '{}'::jsonb;
  lefts jsonb := '{}'::jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  for svc in select p.service from public.content_price_rules p order by p.service loop
    bp := public.npc_discount_bp(me, svc);
    if bp > 0 then
      rules := rules || jsonb_build_object(svc, jsonb_build_object('bp', bp, 'cap', (select p.cap from public.content_price_rules p where p.service = svc)));
    end if;
  end loop;
  if rules <> '{}'::jsonb then
    select coalesce(jsonb_object_agg(c.cap, public.npc_discount_left(me, c.cap)), '{}'::jsonb) into lefts
      from public.content_discount_caps c where c.enabled;
  end if;
  return jsonb_build_object('rules', rules, 'left', lefts);
end;
$$;
revoke execute on function public.discount_quote() from public, anon;
grant execute on function public.discount_quote() to authenticated;

-- ───────── 4. 결제 함수 아홉: 2026-12-12 운영 정의 + 할인 줄 ─────────

-- 상점 주인: 작업 도구(운영 tools.price 1,500G ×4). 돌려주는 꼴은 그대로(남은 골드 글자).
CREATE OR REPLACE FUNCTION public.buy_tool(tool text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.profiles%rowtype;
  cost integer;
  remaining numeric;
  bp integer;
begin
  select * into strict me from public.profiles where id = auth.uid() for update;

  select price into cost from public.tools where id = tool;
  if not found then
    raise exception 'unknown tool';
  end if;
  if tool = any(me.owned_tools) then
    raise exception 'already owned';
  end if;
  -- 친밀도 할인(2026-12-12): 상점 주인
  bp := public.npc_discount_bp(me.id, 'tool');
  cost := cost - public.npc_discount_take(me.id, 'tool', div(cost::numeric * bp, 10000), cost);
  if me.gold < cost then
    raise exception 'not enough gold';
  end if;

  update public.profiles
    set gold = gold - cost, owned_tools = array_append(owned_tools, tool)
    where id = me.id
    returning gold into remaining;
  return remaining::text;
end;
$function$;

-- 상점 주인: 포션(운영 potions.price 150·400·1,000G).
CREATE OR REPLACE FUNCTION public.buy_potion(kind text, amount integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  item public.potions%rowtype;
  cost numeric;
  new_gold numeric;
  new_count integer;
  cut numeric;
begin
  if amount is null or amount < 1 or amount > 100 then
    raise exception 'bad amount';
  end if;
  select * into item from public.potions where id = kind;
  if not found then
    raise exception 'unknown potion';
  end if;
  cost := item.price::numeric * amount;
  -- 친밀도 할인(2026-12-12): 상점 주인. 한 개 값의 내림 × 개수
  cut := public.npc_discount_take(auth.uid(), 'potion', amount * div(item.price::numeric * public.npc_discount_bp(auth.uid(), 'potion'), 10000), cost);
  cost := cost - cut;

  update public.profiles set gold = gold - cost where id = auth.uid() and gold >= cost returning gold into new_gold;
  if not found then
    raise exception 'not enough gold';
  end if;

  insert into public.player_potions (player, potion, count) values (auth.uid(), kind, amount)
    on conflict (player, potion) do update set count = public.player_potions.count + excluded.count
    returning count into new_count;
  return jsonb_build_object('gold', new_gold::text, 'count', new_count, 'saved', cut::text);
end;
$function$;

-- 상점 주인: 펫 간식(운영 pet_rules.treat_price 200G).
CREATE OR REPLACE FUNCTION public.buy_pet_treats(amount integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cost numeric;
  new_gold numeric;
  new_count integer;
  unit numeric;
  cut numeric;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if amount is null or amount < 1 or amount > 100 then
    raise exception 'bad amount';
  end if;
  select r.treat_price * amount, r.treat_price into cost, unit from public.pet_rules as r where r.id;
  -- 친밀도 할인(2026-12-12): 상점 주인. 한 개 값의 내림 × 개수
  cut := public.npc_discount_take(auth.uid(), 'pet_treat', amount * div(unit * public.npc_discount_bp(auth.uid(), 'pet_treat'), 10000), cost);
  cost := cost - cut;
  update public.profiles set gold = gold - cost where id = auth.uid() and gold >= cost returning gold into new_gold;
  if not found then
    raise exception 'not enough gold';
  end if;
  insert into public.player_items (player, item, count) values (auth.uid(), 'pet_treat', amount)
    on conflict (player, item) do update set count = public.player_items.count + excluded.count
    returning count into new_count;
  return jsonb_build_object('gold', new_gold::text, 'count', new_count, 'saved', cut::text);
end;
$function$;

-- 상점 주인: 닉네임 변경권(운영 함수 안 상수 100,000G).
CREATE OR REPLACE FUNCTION public.buy_rename_ticket()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.profiles%rowtype;
  cost constant integer := 100000;
  cut numeric;
begin
  select * into strict me from public.profiles where id = auth.uid() for update;
  -- 친밀도 할인(2026-12-12): 상점 주인
  cut := public.npc_discount_take(me.id, 'rename_ticket', div(cost::numeric * public.npc_discount_bp(me.id, 'rename_ticket'), 10000), cost);
  if me.gold < cost - cut then
    raise exception 'not enough gold';
  end if;

  update public.profiles
    set gold = gold - (cost - cut), rename_tickets = rename_tickets + 1
    where id = me.id
    returning gold, rename_tickets into me.gold, me.rename_tickets;
  return jsonb_build_object('gold', me.gold::text, 'tickets', me.rename_tickets, 'saved', cut::text);
end;
$function$;

-- 견습 대장장이: 무기 사기(운영 weapons.price 1,000G). 'paid'는 실제로 낸 값이다.
CREATE OR REPLACE FUNCTION public.buy_gear(weapon text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.profiles%rowtype;
  w public.weapons%rowtype;
  cost numeric;
  held integer;
  new_id bigint;
  new_gold numeric;
  cut numeric;
begin
  select * into strict me from public.profiles where id = auth.uid() for update;
  select * into w from public.weapons as x where x.id = weapon;
  if not found or w.price <= 0 then
    raise exception 'unknown weapon';
  end if;
  -- D 배포에서 방어구가 같은 표에 들어오므로 무기 종류만 센다.
  select count(*) into held from public.gear as g where g.player = me.id and g.kind in (select x.id from public.weapons as x);
  if held >= 5 then
    raise exception 'too many';
  end if;
  cost := w.price;
  -- 친밀도 할인(2026-12-12): 어느 탭에서 열었든 무기 사기는 견습 대장장이
  cut := public.npc_discount_take(me.id, 'gear_buy', div(cost * public.npc_discount_bp(me.id, 'gear_buy'), 10000), cost);
  cost := cost - cut;
  if me.gold < cost then
    raise exception 'not enough gold';
  end if;
  update public.profiles set gold = gold - cost where id = me.id returning gold into new_gold;
  insert into public.gear (player, kind) values (me.id, w.id) returning id into new_id;
  return jsonb_build_object('id', new_id, 'kind', w.id, 'gold', new_gold::text, 'paid', cost::text, 'saved', cut::text);
end;
$function$;

-- 대장장이: 강화 한 번. 할인은 강화비(판매가의 1%)에만 붙고 두루마리 세 가지 값은 그대로다. 'paid'는 실제로 낸 값이다.
CREATE OR REPLACE FUNCTION public.forge_gear(item bigint, guard boolean DEFAULT false, hold boolean DEFAULT false, boost boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.profiles%rowtype;
  g public.gear%rowtype;
  w public.weapons%rowtype;
  st public.forge_steps%rowtype;
  sale numeric;
  cost numeric;
  p_success integer;
  p_keep integer;
  roll integer;
  outcome text;
  saved text;
  new_level integer;
  new_gold numeric;
  next_price numeric := 0;
  got text;
  server_first boolean := false;
  best integer;
  cut numeric;
begin
  select * into strict me from public.profiles where id = auth.uid() for update;
  if me.map <> 'smithy' then
    raise exception 'not at the smithy';
  end if;
  select * into g from public.gear as x where x.id = item and x.player = me.id for update;
  if not found then
    raise exception 'not owned';
  end if;
  select * into strict w from public.weapons as x where x.id = g.kind;
  if me.last_forge_at > now() - (3 * w.price) * interval '1 millisecond' then
    raise exception 'too fast';
  end if;
  if g.level >= 99 then
    raise exception 'max level';
  end if;
  select * into strict st from public.forge_steps as x where x.level = g.level;

  sale := public.gear_price(g.level, w.price, me.luk);
  cost := greatest(1, div(sale + 50, 100));
  -- 친밀도 할인(2026-12-12): 강화비만, 대장장이
  cut := public.npc_discount_take(me.id, 'forge_fee', div(cost * public.npc_discount_bp(me.id, 'forge_fee'), 10000), cost);
  cost := cost - cut;
  p_success := st.success;
  p_keep := st.keep;
  if guard then
    if st.destroy = 0 then
      raise exception 'guard not usable';
    end if;
    cost := cost + greatest(1, div(st.destroy * sale * 11 + 9999999, 10000000));
  end if;
  if hold then
    if st.fall = 0 then
      raise exception 'hold not usable';
    end if;
    cost := cost + greatest(1, div(st.fall * (sale - public.gear_price(g.level - 1, w.price, me.luk)) * 11 + 9999999, 10000000));
  end if;
  if boost then
    if st.keep < 100000 then
      raise exception 'boost not usable';
    end if;
    cost := cost + greatest(1, div((public.gear_price(g.level + 1, w.price, me.luk) - sale) * 11 + 99, 100));
    p_success := p_success + 100000;
    p_keep := p_keep - 100000;
  end if;
  if me.gold < cost then
    raise exception 'not enough gold';
  end if;

  roll := floor(random() * 1000000);
  if roll < p_success then
    outcome := 'success';
  elsif roll < p_success + p_keep then
    outcome := 'keep';
  elsif roll < p_success + p_keep + st.fall then
    outcome := 'drop';
  else
    outcome := 'destroy';
  end if;
  if outcome = 'drop' and hold then
    outcome := 'keep';
    saved := 'hold';
  elsif outcome = 'destroy' and guard then
    outcome := 'keep';
    saved := 'guard';
  end if;

  update public.profiles set gold = gold - cost, last_forge_at = now() where id = me.id returning gold into new_gold;
  if outcome = 'destroy' then
    delete from public.gear as x where x.id = g.id;
  else
    new_level := g.level + case outcome when 'success' then 1 when 'drop' then -1 else 0 end;
    update public.gear as x set level = new_level where x.id = g.id;
    next_price := public.gear_price(new_level, w.price, me.luk);
  end if;

  -- 최고 강화 기록·강화 첫 달성 칭호·서버 첫 달성(2026-11-28, 기획 growth-1127.md 8-1). 기록은 하락·파괴로 내려가지 않는다.
  -- 서버 첫 달성은 +30 이상만, 랭킹 제외 계정은 세지 않는다.
  best := me.best_forge;
  if outcome = 'success' then
    if new_level > me.best_forge then
      update public.profiles set best_forge = new_level, best_forge_at = now() where id = me.id;
      best := new_level;
    end if;
    insert into public.player_titles (player, title)
      select me.id, t.id from public.titles as t where t.kind = 'forge' and t.forge_level = new_level
      on conflict do nothing
      returning title into got;
    if new_level >= 30 and not me.rank_excluded then
      insert into public.forge_firsts (level, player) values (new_level, me.id) on conflict (level) do nothing;
      server_first := found;
    end if;
  end if;

  -- 서버 첫 달성이면 그 알림 하나만 보낸다(+35 이상 알림과 겹치지 않게).
  if server_first then
    perform realtime.send(
      jsonb_build_object('kind', 'forge_first', 'name', me.nickname, 'item', g.kind, 'level', new_level),
      'notice',
      'world-chat',
      true
    );
  elsif outcome = 'success' and new_level >= 35 then
    perform realtime.send(
      jsonb_build_object('kind', 'forge', 'name', me.nickname, 'item', g.kind, 'level', new_level),
      'notice',
      'world-chat',
      true
    );
  end if;
  return jsonb_build_object(
    'result', outcome, 'saved', saved, 'level', new_level,
    'gold', new_gold::text, 'paid', cost::text, 'price', next_price::text,
    'best', best, 'title', (select t.name from public.titles as t where t.id = got),
    'cut', cut::text
  );
end;
$function$;

-- 농협 직원: 씨앗(운영 crops.price 10·40·80·130·170·260G).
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
  select * into c from public.crops where id = seed;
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

-- 농협 직원: 땅(운영 land_price(n) = round(5000 × 1.03^(n−1))). 할인은 칸마다 내림한 값의 합. 'cost'는 실제로 낸 값이다.
CREATE OR REPLACE FUNCTION public.buy_plots(cells jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  want integer;
  owned integer;
  added integer;
  total numeric;
  new_gold numeric;
  bp integer;
  wanted numeric;
  cut numeric;
begin
  if jsonb_typeof(cells) is distinct from 'array' then
    raise exception 'bad cells';
  end if;
  create temp table if not exists picked (x integer, y integer) on commit drop;
  -- API로 부를 때는 WHERE 없는 DELETE가 막혀 있어(pg_safeupdate) where true를 붙인다.
  delete from picked where true;
  insert into picked select distinct (c ->> 0)::integer, (c ->> 1)::integer from jsonb_array_elements(cells) as c;
  select count(*) into want from picked;
  if want < 1 or want > 100 then
    raise exception 'bad count';
  end if;
  if exists (select 1 from picked where not public.farm_is_plot(picked.x, picked.y)) then
    raise exception 'not a plot';
  end if;

  -- 같은 사람이 동시에 두 번 사도 값이 맞게 내 줄을 잠근다.
  perform 1 from public.profiles where id = me for update;
  select count(*) into owned from public.farm_plots where owner = me;
  -- 친밀도 할인(2026-12-12): 농협 직원, 칸마다 내림
  bp := public.npc_discount_bp(me, 'land');
  select coalesce(sum(public.land_price(owned + i)), 0), coalesce(sum(div(public.land_price(owned + i) * bp, 10000)), 0)
    into total, wanted from generate_series(1, want) as i;
  cut := public.npc_discount_take(me, 'land', wanted, total);
  total := total - cut;

  insert into public.farm_plots (x, y, owner) select picked.x, picked.y, me from picked on conflict do nothing;
  get diagnostics added = row_count;
  if added < want then
    raise exception 'taken';
  end if;

  update public.profiles set gold = gold - total where id = me and gold >= total returning gold into new_gold;
  if not found then
    raise exception 'not enough gold';
  end if;
  return jsonb_build_object('gold', new_gold::text, 'owned', owned + want, 'cost', total::text, 'saved', cut::text);
end;
$function$;

-- 바리스타: 능력치(운영 stats: base_price 20, price_step 50 → n번째 포인트 20 + 50n G). 할인은 포인트마다 내림한 값의 합(floor_sum).
CREATE OR REPLACE FUNCTION public.buy_stat(stat text, amount integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me public.profiles%rowtype;
  info public.stats%rowtype;
  owned bigint;
  cost numeric;
  bp integer;
  cut numeric;
begin
  if amount is null or amount < 1 or amount > 1000000000 then
    raise exception 'bad amount';
  end if;

  select * into strict me from public.profiles where id = auth.uid() for update;

  select * into info from public.stats where id = stat;
  if not found then
    raise exception 'unknown stat';
  end if;

  owned := case stat
    when 'str' then me.str
    when 'def' then me.def
    when 'agi' then me.agi
    when 'luk' then me.luk
    when 'hp' then me.max_hp - 100
  end;
  if owned + amount > 9007199254740991 - 100 then
    raise exception 'stat too high';
  end if;
  -- owned, owned+1, ..., owned+amount-1번째 포인트 값의 합.
  -- amount × (amount − 1)은 늘 짝수라 bigint 나눗셈이 정확하고, numeric 나눗셈과 달리 소수점이 붙지 않는다.
  cost := amount::numeric * info.base_price
    + info.price_step::numeric * (amount::numeric * owned + amount::bigint * (amount - 1) / 2);
  -- 친밀도 할인(2026-12-12): 바리스타. Σ_{k=owned}^{owned+amount-1} floor((base + step × k) × bp / 10000)
  bp := public.npc_discount_bp(me.id, 'stat');
  cut := 0;
  if bp > 0 then
    cut := public.npc_discount_take(me.id, 'stat',
      public.floor_sum(amount, 10000, info.price_step::numeric * bp, (info.base_price + info.price_step::numeric * owned) * bp), cost);
  end if;
  cost := cost - cut;
  if me.gold < cost then
    raise exception 'not enough gold';
  end if;

  update public.profiles set
    gold = gold - cost,
    str = str + amount * (stat = 'str')::integer,
    def = def + amount * (stat = 'def')::integer,
    agi = agi + amount * (stat = 'agi')::integer,
    luk = luk + amount * (stat = 'luk')::integer,
    max_hp = max_hp + amount * (stat = 'hp')::integer,
    hp = hp + amount * (stat = 'hp' and hp > 0)::integer
    where id = me.id;

  return jsonb_build_object('gold', (me.gold - cost)::text, 'value', owned + amount, 'saved', cut::text);
end;
$function$;

-- 아홉 함수는 로그인한 사람만 부른다(anon·public 거둠).
revoke execute on function public.buy_tool(text) from public, anon;
revoke execute on function public.buy_potion(text, integer) from public, anon;
revoke execute on function public.buy_pet_treats(integer) from public, anon;
revoke execute on function public.buy_rename_ticket() from public, anon;
revoke execute on function public.buy_gear(text) from public, anon;
revoke execute on function public.forge_gear(bigint, boolean, boolean, boolean) from public, anon;
revoke execute on function public.buy_seeds(text, integer) from public, anon;
revoke execute on function public.buy_plots(jsonb) from public, anon;
revoke execute on function public.buy_stat(text, integer) from public, anon;
grant execute on function public.buy_tool(text) to authenticated;
grant execute on function public.buy_potion(text, integer) to authenticated;
grant execute on function public.buy_pet_treats(integer) to authenticated;
grant execute on function public.buy_rename_ticket() to authenticated;
grant execute on function public.buy_gear(text) to authenticated;
grant execute on function public.forge_gear(bigint, boolean, boolean, boolean) to authenticated;
grant execute on function public.buy_seeds(text, integer) to authenticated;
grant execute on function public.buy_plots(jsonb) to authenticated;
grant execute on function public.buy_stat(text, integer) to authenticated;
