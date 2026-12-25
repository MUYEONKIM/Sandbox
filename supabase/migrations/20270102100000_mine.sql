-- 광산 첫 판, 15층(2026-12-25, 기획 life-plan 2장·4.3·4.4·3.4·8장의 묶음 3).
-- 하는 일
--   1. 새 표 열. 모두 닫혀 있고(화면이 직접 읽거나 쓰지 못함) 아래 함수로만 다룬다. 앞의 일곱은 사용자가 관리 화면에서 고친다.
--      mine_bands     구간: 층 범위, 광맥·바위 체력, 광맥·바위·몬스터 수, 빛깔
--      mine_ores      광석: 이름, 값
--      mine_band_ores 구간마다 나는 광석과 비율
--      mine_mobs      구간마다 나오는 몬스터(지금 있는 그림 넷의 색을 바꿔 씀): 체력, 피해, 경험치. 골드는 주지 않는다
--      mine_chunks    층을 이루는 8×8칸 조각 여덟 가지와 쉬는 곳 방 하나. 글자: # 벽, . 바닥, r 무른 바위 자리, o 광맥 자리, m 몬스터 자리,
--                     쉬는 곳은 S 서는 칸, D 수직갱, F 모닥불, L 승강기
--      mine_picks     곡괭이 단계: 이름, 한 번에 깎는 값
--      mine_crafts    광석과 골드로 만드는 것: 곡괭이 2~4단계, 낚싯대 2단계, 구리 팬, 무쇠 솥
--      mine_players   사람마다 한 줄: 곡괭이 단계, 열린 승강기(닿은 가장 깊은 쉬는 곳), 가장 깊은 층
--      mine_runs      사람마다 한 줄: 지금 판(층, 짜인 층, 바위와 광맥의 남은 체력, 몬스터, 아직 정해지지 않은 가방, 붙은 음식)
--      mine_stock     내 것이 된 광석. 자원 가방(stash)과 따로라서 편지, 땅에 놓기, 전부 팔기(sell_all)에 들어가지 않는다
--   2. 설정 아홉 줄(content_settings의 mine.*), 낚싯대 2단계 한 줄(fish_rods)
--   3. 새 함수: mine_state(내 광산 정보), mine_enter(들어가기·이어 하기), mine_hit(치기), mine_descend(내려가기), mine_leave(나가기),
--      mine_fire(모닥불), mine_mob_hit(몬스터에게 맞음), mine_mob_kill(몬스터를 잡음), sell_ore(팔기), mine_craft(만들기),
--      속 함수 mine_build(층 짜기), mine_view(지금 판), mine_settle(가방을 내 것으로)
-- 규칙
--   - 층은 서버가 짠다. 화면은 받은 대로 그리고, 치기는 서버가 가진 번호로만 받는다. 광석 개수와 값은 서버가 정한다.
--   - 치기 간격 mine.hit_gap_ms(0.4초). 음식의 AGI만큼 짧아진다. 맞춰 치기(두 배)는 광맥 하나에 체력의 절반까지만 받는다.
--   - 내려가기: 그 층에 들어온 지 mine.floor_min_ms(20초)가 지나야 하고, 수직갱을 막은 바위 넷 가운데 하나는 부서져 있어야 한다.
--   - 쉬는 곳에 닿거나 나가면 가방이 내 것이 된다. 쓰러지면 가방만 없어진다. 끊기면 mine.keep_min(30분) 동안 판이 남고 그 뒤에는 나간 것으로 친다.
--   - 몬스터는 골드를 주지 않는다. 경험치는 던전의 비슷한 체력 몬스터의 80%쯤이다(체력 1에 300. 던전은 327~385).
--   - 있는 함수(monster_hit, respawn, kill_monster, hit_player, sell_all, eat_food, 모험 함수)는 고치지 않았다. 광산 몬스터는 광산 함수만 쓴다.
--   - 음식: 들어갈 때 먹어 둔 음식(player_meals.meal)이 그 판에 붙고 비워진다. HP는 그 판의 덧체력, ATK는 화면이 주는 피해에 곱함,
--     DEF는 받는 피해를 줄임, AGI는 치기 간격을 줄임, LUC는 광맥에서 하나 더 나올 확률.
--   - 팔 때 값 × (1 + LUK ÷ 300), 던전 kill_monster·sell_fish와 같은 반올림.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 지금 배포된 화면은 이 함수들을 부르지 않으므로 미리 실행해도 달라지는 것이 없다.
--   하나만 달라진다: 처음 실행할 때 요리 둘(토마토 생선 조림, 바다 스튜)이 켜져 요리 창에 보인다(구리 팬과 무쇠 솥이 있어야 만들 수 있음).
-- ⚠ 다시 실행해도 된다. 이미 있는 줄(구간, 광석, 조각, 설정)은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다.
--   전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- ⚠ 되돌리기: 따로 둔 mine-rollback.sql. 플레이어가 캔 광석과 곡괭이가 지워진다.
--
-- 확인: 이 파일을 실행하면 맨 아래 쿼리의 결과 한 줄이 나오고 모든 칸이 true여야 한다. 따로 볼 때는 아래(읽기만 함)에서 앞의 "-- "를 떼고 실행한다.
-- select
--   (select count(*) = 3 from public.mine_bands) as "구간_셋",
--   (select count(*) >= 5 from public.mine_ores) as "광석_다섯",
--   not exists (select 1 from public.mine_bands b where not exists (select 1 from public.mine_band_ores o where o.band = b.band)
--     or not exists (select 1 from public.mine_mobs m where m.band = b.band and m.enabled)) as "구간마다_광석과_몬스터",
--   (select count(*) >= 8 from public.mine_chunks where kind = 'chunk' and enabled) as "조각_여덟",
--   (select count(*) = 1 from public.mine_chunks where kind = 'rest' and enabled) as "쉬는_곳_하나",
--   (select bool_and(array_length(c.rows, 1) = 8 and substr(c.rows[1], 4, 2) = '..' and substr(c.rows[8], 4, 2) = '..'
--       and substr(c.rows[4], 1, 1) = '.' and substr(c.rows[5], 1, 1) = '.' and substr(c.rows[4], 8, 1) = '.' and substr(c.rows[5], 8, 1) = '.'
--       and substr(c.rows[4], 4, 2) = '..' and substr(c.rows[5], 4, 2) = '..')
--     from public.mine_chunks c where c.kind = 'chunk') as "조각_네_변_뚫림",
--   (select count(*) = 4 from public.mine_picks) as "곡괭이_넷",
--   (select count(*) = 6 from public.mine_crafts) as "만들기_여섯",
--   (select count(*) = 9 from public.content_settings where key like 'mine.%') as "설정_아홉",
--   (select count(*) = 1 from public.fish_rods where level = 2) as "낚싯대_2단계",
--   (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 10
--     from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('mine_bands', 'mine_ores', 'mine_band_ores', 'mine_mobs', 'mine_chunks', 'mine_picks', 'mine_crafts', 'mine_players', 'mine_runs', 'mine_stock')) as "새_표_닫힘",
--   (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
--     from unnest(array['public.mine_state()', 'public.mine_enter(integer)', 'public.mine_hit(integer,boolean)', 'public.mine_descend()', 'public.mine_leave()',
--       'public.mine_fire()', 'public.mine_mob_hit(integer)', 'public.mine_mob_kill(integer)', 'public.sell_ore(text,integer)', 'public.mine_craft(text)']) f) as "로그인만_부름",
--   (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
--     from unnest(array['public.mine_build(uuid,integer)', 'public.mine_view(uuid)', 'public.mine_settle(uuid)']) f) as "속_함수_닫힘",
--   (select position('mine' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.sell_all()'::regprocedure) as "전부_팔기_그대로",
--   (select position('mine' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.monster_hit(text)'::regprocedure) as "던전_맞기_그대로",
--   (select position('mine' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.respawn()'::regprocedure) as "일어나기_그대로",
--   -- 권한 다섯 칸(docs/agent/workflow.md 3절)
--   (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
--     and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as "프로필_고칠_칸_넷",
--   (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--     where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as "프로필_읽기만",
--   not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as "프로필_밖에서_못_봄",
--   not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
--     and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
--     and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
--       or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
--         and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as "열린_쓰기_없음",
--   (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
--     where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
--     = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로";

begin;
set local lock_timeout = '5s';

-- 처음 실행인지(요리 둘을 켜는 일은 처음 한 번만 한다)
select set_config('mine.first_run', (to_regclass('public.mine_crafts') is null)::text, true);

create table if not exists public.mine_ores (
  id text primary key check (id ~ '^[a-z0-9_]{2,21}$'),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  price integer not null check (price >= 0),
  sort integer not null default 0,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.mine_bands (
  band smallint primary key check (band between 1 and 20),
  floor_from smallint not null check (floor_from between 1 and 200),
  floor_to smallint not null check (floor_to between 1 and 200),
  -- brown 갈색 굴, red 붉은 굴, blue 푸른 굴
  tone text not null check (tone ~ '^[a-z]{2,12}$'),
  vein_hp smallint not null check (vein_hp between 1 and 500),
  soft_hp smallint not null check (soft_hp between 1 and 500),
  hard_hp smallint not null check (hard_hp between 1 and 2000),
  veins_min smallint not null check (veins_min between 0 and 40),
  veins_max smallint not null check (veins_max between 0 and 40),
  rocks_min smallint not null check (rocks_min between 4 and 60),
  rocks_max smallint not null check (rocks_max between 4 and 60),
  mobs_min smallint not null check (mobs_min between 0 and 12),
  mobs_max smallint not null check (mobs_max between 0 and 12),
  check (floor_from <= floor_to and veins_min <= veins_max and rocks_min <= rocks_max and mobs_min <= mobs_max)
);
create table if not exists public.mine_band_ores (
  band smallint not null references public.mine_bands (band) on delete cascade,
  ore text not null references public.mine_ores (id),
  weight numeric not null check (weight > 0),
  primary key (band, ore)
);
create table if not exists public.mine_mobs (
  id text primary key check (id ~ '^[a-z0-9_]{2,21}$'),
  band smallint not null references public.mine_bands (band) on delete cascade,
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  -- 지금 있는 걷는 그림 넷 가운데 하나와 덧칠하는 색(0xRRGGBB)
  art text not null check (art in ('orc', 'soldier', 'demon', 'blood')),
  tint integer not null default 16777215 check (tint between 0 and 16777215),
  hp integer not null check (hp > 0),
  damage integer not null check (damage >= 0),
  speed numeric not null check (speed > 0),
  attack_ms integer not null check (attack_ms >= 200),
  reach numeric not null check (reach > 0),
  sight numeric not null default 6 check (sight > 0),
  exp integer not null check (exp >= 0),
  weight numeric not null default 1 check (weight > 0),
  enabled boolean not null default true
);
create table if not exists public.mine_chunks (
  id text primary key check (id ~ '^[a-z0-9_]{1,21}$'),
  kind text not null default 'chunk' check (kind in ('chunk', 'rest')),
  rows text[] not null,
  enabled boolean not null default true,
  check (kind <> 'chunk' or array_length(rows, 1) = 8)
);
create table if not exists public.mine_picks (
  level smallint primary key check (level between 1 and 9),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  power smallint not null check (power between 1 and 100)
);
create table if not exists public.mine_crafts (
  id text primary key check (id ~ '^[a-z0-9_]{2,21}$'),
  kind text not null check (kind in ('pick', 'rod', 'gear')),
  -- 곡괭이와 낚싯대는 단계, 주방 설비는 gear 이름
  level smallint,
  gear text check (gear in ('copper_pan', 'iron_pot', 'silver_ware')),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  ore text not null references public.mine_ores (id),
  count integer not null check (count >= 0),
  gold integer not null check (gold >= 0),
  sort integer not null default 0,
  enabled boolean not null default true,
  check ((kind = 'gear') = (gear is not null) and (kind = 'gear') = (level is null))
);
create table if not exists public.mine_players (
  player uuid primary key references public.profiles (id) on delete cascade,
  pick smallint not null default 1,
  lifts smallint not null default 0,
  deepest smallint not null default 0
);
create table if not exists public.mine_runs (
  player uuid primary key references public.profiles (id) on delete cascade,
  floor smallint not null,
  floor_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  layout jsonb not null,
  nodes jsonb not null default '[]'::jsonb,
  mobs jsonb not null default '[]'::jsonb,
  bag jsonb not null default '{}'::jsonb,
  last_hit_at timestamptz,
  fire_used boolean not null default false,
  -- 이 판에 붙은 음식
  meal text,
  stat text,
  pct numeric not null default 0,
  shield bigint not null default 0 check (shield >= 0)
);
create table if not exists public.mine_stock (
  player uuid not null references public.profiles (id) on delete cascade,
  ore text not null references public.mine_ores (id),
  count integer not null default 0 check (count >= 0),
  primary key (player, ore)
);
alter table public.mine_ores enable row level security;
alter table public.mine_bands enable row level security;
alter table public.mine_band_ores enable row level security;
alter table public.mine_mobs enable row level security;
alter table public.mine_chunks enable row level security;
alter table public.mine_picks enable row level security;
alter table public.mine_crafts enable row level security;
alter table public.mine_players enable row level security;
alter table public.mine_runs enable row level security;
alter table public.mine_stock enable row level security;
revoke all on public.mine_ores, public.mine_bands, public.mine_band_ores, public.mine_mobs, public.mine_chunks, public.mine_picks, public.mine_crafts,
  public.mine_players, public.mine_runs, public.mine_stock from public, anon, authenticated;

create or replace trigger content_touch before update on public.mine_ores for each row execute function public.content_touch('id');

insert into public.mine_ores (id, name, price, sort) values
  ('coal', '석탄', 90, 1),
  ('tin', '주석 광석', 170, 2),
  ('copper', '구리 광석', 200, 3),
  ('iron', '철광석', 250, 4),
  ('crystal', '수정 원석', 1500, 9)
on conflict (id) do nothing;

insert into public.mine_bands (band, floor_from, floor_to, tone, vein_hp, soft_hp, hard_hp, veins_min, veins_max, rocks_min, rocks_max, mobs_min, mobs_max) values
  (1, 1, 4, 'brown', 3, 2, 8, 8, 12, 12, 18, 3, 5),
  (2, 6, 9, 'red', 6, 2, 8, 8, 12, 12, 18, 3, 5),
  (3, 11, 14, 'blue', 9, 3, 12, 8, 12, 12, 18, 3, 5)
on conflict (band) do nothing;

insert into public.mine_band_ores (band, ore, weight) values
  (1, 'coal', 60), (1, 'tin', 40),
  (2, 'copper', 70), (2, 'coal', 30),
  (3, 'iron', 70), (3, 'copper', 20), (3, 'coal', 10)
on conflict (band, ore) do nothing;

-- 경험치: 체력 1에 300(던전은 오크 385, 병사 327, 악마 367, 피의 괴물 330). 체력이 비슷한 던전 몬스터보다 적다
insert into public.mine_mobs (id, band, name, art, tint, hp, damage, speed, attack_ms, reach, sight, exp, weight) values
  ('mine_orc_1', 1, '굴 오크', 'orc', 12888960, 40, 3, 1.6, 1300, 1.0, 5, 12000, 1),
  ('mine_orc_2', 2, '붉은 굴 오크', 'orc', 16748656, 64, 5, 1.7, 1250, 1.0, 5, 19000, 2),
  ('mine_soldier_2', 2, '붉은 굴 병사', 'soldier', 16752800, 70, 5, 1.5, 1400, 1.1, 5, 21000, 1),
  ('mine_soldier_3', 3, '푸른 굴 병사', 'soldier', 9483775, 102, 8, 1.6, 1350, 1.1, 6, 30000, 2),
  ('mine_demon_3', 3, '푸른 굴 악마', 'demon', 9488127, 110, 9, 1.9, 1200, 1.1, 6, 33000, 1)
on conflict (id) do nothing;

insert into public.mine_chunks (id, kind, rows) values
  ('hall', 'chunk', array['###..###', '#o....o#', '#......#', '..m.....', '........', '#......#', '#o.rr.o#', '###..###']),
  ('cross', 'chunk', array['###..###', '###..o##', '###rr###', '........', '........', '#o#..###', '###..m##', '###..###']),
  ('bend', 'chunk', array['###..###', '#o...###', '#....###', '.....r..', '.....r..', '###..#o#', '#m...###', '###..###']),
  ('pillars', 'chunk', array['###..###', '#......#', '#.#o.#.#', '........', '........', '#.#..#.#', '#m...ro#', '###..###']),
  ('narrow', 'chunk', array['###..###', '###rr###', '###..###', '.r......', '.r...m..', '###..#o#', '#o...###', '###..###']),
  ('rail', 'chunk', array['###..###', '##o..###', '#....o##', '........', '........', '#.m....#', '##.rr.##', '###..###']),
  ('pockets', 'chunk', array['###..###', '#o#..#o#', '#.r..r.#', '........', '........', '#..##..#', '#..m...#', '###..###']),
  ('fallen', 'chunk', array['###..###', '##...###', '#o.r..##', '......r.', '..r...r.', '##...o##', '###.m###', '###..###']),
  ('rest', 'rest', array['############', '#..........#', '#.L......D.#', '#..........#', '#....F.....#', '#..........#', '#.S........#', '#..........#', '############'])
on conflict (id) do nothing;

insert into public.mine_picks (level, name, power) values
  (1, '낡은 곡괭이', 1), (2, '주석 곡괭이', 2), (3, '구리 곡괭이', 3), (4, '쇠 곡괭이', 4)
on conflict (level) do nothing;

insert into public.mine_crafts (id, kind, level, gear, name, ore, count, gold, sort) values
  ('pick_2', 'pick', 2, null, '주석 곡괭이', 'tin', 30, 5000, 1),
  ('pick_3', 'pick', 3, null, '구리 곡괭이', 'copper', 40, 20000, 2),
  ('pick_4', 'pick', 4, null, '쇠 곡괭이', 'iron', 50, 60000, 3),
  ('rod_2', 'rod', 2, null, '구리 릴 낚싯대', 'copper', 30, 10000, 4),
  ('copper_pan', 'gear', null, 'copper_pan', '구리 팬', 'copper', 30, 15000, 5),
  ('iron_pot', 'gear', null, 'iron_pot', '무쇠 솥', 'iron', 40, 50000, 6)
on conflict (id) do nothing;

insert into public.fish_rods (level, name, wait_min_ms, wait_max_ms, rare_boost, tension) values
  (2, '구리 릴 낚싯대', 3000, 7000, 1, 1)
on conflict (level) do nothing;

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('mine.max_floor', 15, 5, 200, '광산: 가장 깊은 층'),
  ('mine.hit_gap_ms', 400, 100, 5000, '광산: 치기를 받는 가장 짧은 간격(ms). 화면은 450ms마다 침'),
  ('mine.floor_min_ms', 20000, 0, 600000, '광산: 한 층에 들어온 뒤 내려갈 수 있을 때까지(ms)'),
  ('mine.keep_min', 30, 1, 1440, '광산: 끊긴 뒤 판이 남는 시간(분). 지나면 나간 것으로 침'),
  ('mine.side_rate', 0.5, 0, 1, '광산: 곁방이 있는 층의 비율'),
  ('mine.odd_rate', 0.2, 0, 1, '광산: 가끔 다른 층(광맥 두 배, 등 없음, 바위 빽빽)의 비율'),
  ('mine.gem_rate', 0.03, 0, 1, '광산: 광맥 하나에서 수정 원석이 함께 나올 확률'),
  ('mine.coal_rate', 0.15, 0, 1, '광산: 무른 바위에서 석탄이 나올 확률'),
  ('mine.fire_heal', 0.5, 0, 1, '광산: 모닥불이 채우는 체력(최대 체력에 곱함)')
on conflict (key) do nothing;

-- 구리 팬과 무쇠 솥으로 만드는 요리 가운데 지금 낚이는 물고기로 되는 둘만 켠다(은어, 문어는 아직 낚이지 않는다). 처음 실행할 때만
update public.foods set enabled = true
  where id in ('tomato_fish_stew', 'sea_stew') and not enabled and current_setting('mine.first_run', true) = 'true';

-- 가방을 내 것으로 옮긴다
create or replace function public.mine_settle(who uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.mine_stock as s (player, ore, count)
    select who, e.key, e.value::integer
    from public.mine_runs r, jsonb_each_text(r.bag) e
    where r.player = who and e.value::integer > 0 and exists (select 1 from public.mine_ores o where o.id = e.key)
  on conflict (player, ore) do update set count = s.count + excluded.count;
  update public.mine_runs r set bag = '{}'::jsonb where r.player = who;
end;
$$;

-- 층을 짜서 mine_runs에 적는다. 가방, 음식, 덧체력은 그대로 둔다
create or replace function public.mine_build(who uuid, to_floor integer)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  b public.mine_bands%rowtype;
  top integer := public.fish_cfg('mine.max_floor', 15)::integer;
  is_rest boolean;
  variant text := '';
  crow text[];
  g text[] := array_fill('#'::text, array[576]);
  spots_r integer[] := '{}';
  spots_o integer[] := '{}';
  spots_m integer[] := '{}';
  t integer;
  fx integer;
  sx integer;
  sy integer;
  gx integer;
  gy integer;
  idx integer;
  ch text;
  c0 integer;
  c1 integer;
  cs integer := -1;
  seal integer[];
  hcells integer[];
  vcells integer[];
  wall_h boolean;
  n integer := 0;
  want integer;
  nodes jsonb := '[]'::jsonb;
  mobs jsonb := '[]'::jsonb;
  rows_out jsonb := '[]'::jsonb;
  best text;
  picked text;
  mob public.mine_mobs%rowtype;
  layout jsonb;
  w integer;
  h integer;
  line text;
  pos integer;
  marks jsonb := '{}'::jsonb;
begin
  select * into b from public.mine_bands x where to_floor between x.floor_from and x.floor_to;
  is_rest := not found;
  if is_rest then
    -- 쉬는 곳: 바로 위 구간의 빛깔을 쓴다
    select * into b from public.mine_bands x where x.floor_to < to_floor order by x.floor_to desc limit 1;
    select c.rows into crow from public.mine_chunks c where c.kind = 'rest' and c.enabled order by c.id limit 1;
    if crow is null then
      raise exception 'no rest room';
    end if;
    h := array_length(crow, 1);
    w := char_length(crow[1]);
    for gy in 0 .. h - 1 loop
      line := crow[gy + 1];
      foreach ch in array array['S', 'D', 'F', 'L'] loop
        pos := position(ch in line);
        if pos > 0 then
          marks := marks || jsonb_build_object(ch, jsonb_build_array(pos - 1, gy));
        end if;
      end loop;
      rows_out := rows_out || to_jsonb(translate(line, 'SDFL', '....'));
    end loop;
    layout := jsonb_build_object('w', w, 'h', h, 'rows', rows_out, 'rest', true, 'tone', coalesce(b.tone, 'brown'), 'variant', '',
      'start', marks -> 'S', 'shaft', case when to_floor >= top then null else marks -> 'D' end, 'hole', marks -> 'D', 'fire', marks -> 'F', 'lift', marks -> 'L');
  else
    if random() < public.fish_cfg('mine.odd_rate', 0.2) then
      variant := (array['rich', 'dark', 'rocky'])[1 + floor(random() * 3)::integer];
    end if;
    for ci in 0 .. 8 loop
      select c.rows into crow from public.mine_chunks c where c.kind = 'chunk' and c.enabled order by random() limit 1;
      if crow is null then
        raise exception 'no chunks';
      end if;
      t := floor(random() * 8)::integer;
      for ly in 0 .. 7 loop
        for lx in 0 .. 7 loop
          fx := case when t >= 4 then 7 - lx else lx end;
          case t % 4
            when 0 then sx := fx; sy := ly;
            when 1 then sx := ly; sy := 7 - fx;
            when 2 then sx := 7 - fx; sy := 7 - ly;
            else sx := 7 - ly; sy := fx;
          end case;
          ch := substr(crow[sy + 1], sx + 1, 1);
          gx := (ci % 3) * 8 + lx;
          gy := (ci / 3) * 8 + ly;
          idx := gy * 24 + gx;
          if gx in (0, 23) or gy in (0, 23) then
            ch := '#';
          elsif ch = 'r' then
            spots_r := spots_r || idx; ch := '.';
          elsif ch = 'o' then
            spots_o := spots_o || idx; ch := '.';
          elsif ch = 'm' then
            spots_m := spots_m || idx; ch := '.';
          elsif ch <> '.' then
            ch := '#';
          end if;
          g[idx + 1] := ch;
        end loop;
      end loop;
    end loop;

    -- 들어오는 조각은 네 귀퉁이 가운데 하나, 수직갱은 맞은편 귀퉁이
    c0 := (array[0, 2, 6, 8])[1 + floor(random() * 4)::integer];
    c1 := 8 - c0;
    -- 수직갱 조각의 안쪽 두 변을 무른 바위 넷으로 막는다(번호 1~4)
    gx := (c1 % 3) * 8;
    gy := (c1 / 3) * 8;
    hcells := array[(gy + 3) * 24 + gx + case when c1 % 3 = 0 then 7 else 0 end, (gy + 4) * 24 + gx + case when c1 % 3 = 0 then 7 else 0 end];
    vcells := array[(gy + case when c1 / 3 = 0 then 7 else 0 end) * 24 + gx + 3, (gy + case when c1 / 3 = 0 then 7 else 0 end) * 24 + gx + 4];
    seal := hcells || vcells;
    foreach idx in array seal loop
      n := n + 1;
      nodes := nodes || jsonb_build_object('n', n, 'k', 'soft', 'x', idx % 24, 'y', idx / 24, 'hp', b.soft_hp, 'max', b.soft_hp, 'b', 0);
    end loop;

    -- 곁방: 남은 두 귀퉁이 가운데 하나. 한 변은 벽으로 막고 다른 변은 단단한 바위 둘로 막는다
    if random() < public.fish_cfg('mine.side_rate', 0.5) then
      cs := case when c0 in (0, 8) then (array[2, 6])[1 + floor(random() * 2)::integer] else (array[0, 8])[1 + floor(random() * 2)::integer] end;
      gx := (cs % 3) * 8;
      gy := (cs / 3) * 8;
      hcells := array[(gy + 3) * 24 + gx + case when cs % 3 = 0 then 7 else 0 end, (gy + 4) * 24 + gx + case when cs % 3 = 0 then 7 else 0 end];
      vcells := array[(gy + case when cs / 3 = 0 then 7 else 0 end) * 24 + gx + 3, (gy + case when cs / 3 = 0 then 7 else 0 end) * 24 + gx + 4];
      wall_h := random() < 0.5;
      foreach idx in array (case when wall_h then hcells else vcells end) loop
        g[idx + 1] := '#';
        -- 맞닿은 옆 조각의 칸도 막는다
        if wall_h then
          g[idx + 1 + case when cs % 3 = 0 then 1 else -1 end] := '#';
        else
          g[idx + 1 + case when cs / 3 = 0 then 24 else -24 end] := '#';
        end if;
      end loop;
      foreach idx in array (case when wall_h then vcells else hcells end) loop
        n := n + 1;
        nodes := nodes || jsonb_build_object('n', n, 'k', 'hard', 'x', idx % 24, 'y', idx / 24, 'hp', b.hard_hp, 'max', b.hard_hp, 'b', 0);
      end loop;
      select o.ore into best from public.mine_band_ores o join public.mine_ores e on e.id = o.ore where o.band = b.band order by e.price desc limit 1;
      for idx in select s from unnest(spots_o) s where ((s / 24) / 8) * 3 + (s % 24) / 8 = cs order by random() limit 2 loop
        n := n + 1;
        nodes := nodes || jsonb_build_object('n', n, 'k', 'vein', 'x', idx % 24, 'y', idx / 24, 'hp', b.vein_hp, 'max', b.vein_hp, 'b', 0, 'ore', best);
      end loop;
      select * into mob from public.mine_mobs m where m.band = b.band and m.enabled order by m.hp desc limit 1;
      if found then
        select s into idx from unnest(spots_m) s where ((s / 24) / 8) * 3 + (s % 24) / 8 = cs limit 1;
        if idx is null then
          idx := (gy + 3) * 24 + gx + 3;
        end if;
        mobs := mobs || jsonb_build_object('n', 1, 'kind', mob.id, 'x', idx % 24, 'y', idx / 24);
      end if;
      spots_r := array(select s from unnest(spots_r) s where ((s / 24) / 8) * 3 + (s % 24) / 8 <> cs);
      spots_o := array(select s from unnest(spots_o) s where ((s / 24) / 8) * 3 + (s % 24) / 8 <> cs);
      spots_m := array(select s from unnest(spots_m) s where ((s / 24) / 8) * 3 + (s % 24) / 8 <> cs);
    end if;
    spots_m := array(select s from unnest(spots_m) s where ((s / 24) / 8) * 3 + (s % 24) / 8 <> c0);

    -- 무른 바위
    want := b.rocks_min + floor(random() * (b.rocks_max - b.rocks_min + 1))::integer;
    if variant = 'rocky' then
      want := want * 2;
    end if;
    for idx in select s from unnest(spots_r) s order by random() limit greatest(want - 4, 0) loop
      n := n + 1;
      nodes := nodes || jsonb_build_object('n', n, 'k', 'soft', 'x', idx % 24, 'y', idx / 24, 'hp', b.soft_hp, 'max', b.soft_hp, 'b', 0);
    end loop;
    -- 광맥
    want := b.veins_min + floor(random() * (b.veins_max - b.veins_min + 1))::integer;
    if variant = 'rich' then
      want := want * 2;
    end if;
    for idx in select s from unnest(spots_o) s order by random() limit want loop
      select o.ore into picked from public.mine_band_ores o where o.band = b.band order by -ln(1 - random() * 0.999999) / o.weight limit 1;
      n := n + 1;
      nodes := nodes || jsonb_build_object('n', n, 'k', 'vein', 'x', idx % 24, 'y', idx / 24, 'hp', b.vein_hp, 'max', b.vein_hp, 'b', 0, 'ore', picked);
    end loop;
    -- 몬스터
    want := case when variant = 'rocky' then 0 else b.mobs_min + floor(random() * (b.mobs_max - b.mobs_min + 1))::integer end;
    for idx in select s from unnest(spots_m) s order by random() limit want loop
      select * into mob from public.mine_mobs m where m.band = b.band and m.enabled order by -ln(1 - random() * 0.999999) / m.weight limit 1;
      if found then
        mobs := mobs || jsonb_build_object('n', jsonb_array_length(mobs) + 1, 'kind', mob.id, 'x', idx % 24, 'y', idx / 24);
      end if;
    end loop;

    for gy in 0 .. 23 loop
      rows_out := rows_out || to_jsonb(array_to_string(g[gy * 24 + 1 : gy * 24 + 24], ''));
    end loop;
    layout := jsonb_build_object('w', 24, 'h', 24, 'rows', rows_out, 'rest', false, 'tone', b.tone, 'variant', variant,
      'start', jsonb_build_array((c0 % 3) * 8 + 3, (c0 / 3) * 8 + 3),
      'shaft', jsonb_build_array((c1 % 3) * 8 + 4, (c1 / 3) * 8 + 4),
      'side', cs);
  end if;

  insert into public.mine_runs as r (player, floor, floor_at, seen_at, layout, nodes, mobs, last_hit_at, fire_used)
    values (who, to_floor, now(), now(), layout, nodes, mobs, null, false)
  on conflict (player) do update set floor = excluded.floor, floor_at = excluded.floor_at, seen_at = excluded.seen_at,
    layout = excluded.layout, nodes = excluded.nodes, mobs = excluded.mobs, last_hit_at = null, fire_used = false;
end;
$$;

-- 지금 판을 화면에 줄 꼴로
create or replace function public.mine_view(who uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'floor', r.floor,
    'top', public.fish_cfg('mine.max_floor', 15),
    'layout', r.layout,
    'nodes', r.nodes,
    'mobs', coalesce((select jsonb_agg(m.value || jsonb_build_object('name', k.name, 'art', k.art, 'tint', k.tint, 'hp', k.hp, 'damage', k.damage,
        'speed', k.speed, 'attack_ms', k.attack_ms, 'reach', k.reach, 'sight', k.sight) order by (m.value ->> 'n')::integer)
      from jsonb_array_elements(r.mobs) m join public.mine_mobs k on k.id = m.value ->> 'kind'), '[]'::jsonb),
    'bag', r.bag,
    'wait', case when (r.layout ->> 'rest')::boolean then 0
      else greatest(0, ceil(public.fish_cfg('mine.floor_min_ms', 20000) - extract(epoch from now() - r.floor_at) * 1000)) end,
    'fire_used', r.fire_used,
    'shield', r.shield,
    'meal', case when r.meal is null then null else jsonb_build_object('id', r.meal, 'stat', r.stat, 'pct', r.pct,
      'name', (select f.name from public.foods f where f.id = r.meal)) end,
    'pick', (select jsonb_build_object('level', k.level, 'name', k.name, 'power', k.power) from public.mine_picks k
      where k.level <= coalesce((select p.pick from public.mine_players p where p.player = who), 1) order by k.level desc limit 1),
    'gap', public.fish_cfg('mine.hit_gap_ms', 400))
  from public.mine_runs r where r.player = who;
$$;

create or replace function public.mine_state()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  top integer := public.fish_cfg('mine.max_floor', 15)::integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  -- 끊긴 지 오래된 판은 나간 것으로 친다
  if exists (select 1 from public.mine_runs r where r.player = me and r.seen_at < now() - public.fish_cfg('mine.keep_min', 30) * interval '1 minute') then
    perform public.mine_settle(me);
    delete from public.mine_runs r where r.player = me;
  end if;
  return jsonb_build_object(
    'run', public.mine_view(me),
    'pick', coalesce((select p.pick from public.mine_players p where p.player = me), 1),
    'lifts', coalesce((select p.lifts from public.mine_players p where p.player = me), 0),
    'deepest', coalesce((select p.deepest from public.mine_players p where p.player = me), 0),
    'top', top,
    'rests', coalesce((select jsonb_agg(f order by f) from generate_series(1, top) f
      where not exists (select 1 from public.mine_bands b where f between b.floor_from and b.floor_to)), '[]'::jsonb),
    'ores', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'price', o.price,
        'count', coalesce((select s.count from public.mine_stock s where s.player = me and s.ore = o.id), 0)) order by o.sort, o.id)
      from public.mine_ores o where o.enabled), '[]'::jsonb),
    'picks', coalesce((select jsonb_agg(jsonb_build_object('level', k.level, 'name', k.name, 'power', k.power) order by k.level) from public.mine_picks k), '[]'::jsonb),
    'crafts', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'level', c.level, 'gear', c.gear, 'name', c.name,
        'ore', c.ore, 'count', c.count, 'gold', c.gold,
        'have', case c.kind
          when 'pick' then coalesce((select p.pick from public.mine_players p where p.player = me), 1) >= c.level
          when 'rod' then coalesce((select p.rod from public.fish_players p where p.player = me), 1) >= c.level
          else exists (select 1 from public.kitchen_gear g where g.player = me and g.gear = c.gear) end) order by c.sort, c.id)
      from public.mine_crafts c where c.enabled), '[]'::jsonb));
end;
$$;

-- 들어가기. 남은 판이 있으면 그 층에서 이어 한다. at_floor는 1이나 열린 승강기의 쉬는 곳
create or replace function public.mine_enter(at_floor integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles%rowtype;
  my_lifts integer;
  food public.foods%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into p from public.profiles x where x.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  if p.hp <= 0 then
    raise exception 'player is down';
  end if;
  if exists (select 1 from public.mine_runs r where r.player = me and r.seen_at < now() - public.fish_cfg('mine.keep_min', 30) * interval '1 minute') then
    perform public.mine_settle(me);
    delete from public.mine_runs r where r.player = me;
  end if;
  insert into public.mine_players (player) values (me) on conflict (player) do nothing;
  if exists (select 1 from public.mine_runs r where r.player = me) then
    update public.mine_runs r set seen_at = now() where r.player = me;
    return public.mine_view(me);
  end if;
  select m.lifts into my_lifts from public.mine_players m where m.player = me;
  if at_floor is null or at_floor < 1 or (at_floor <> 1 and (at_floor > my_lifts
      or exists (select 1 from public.mine_bands b where at_floor between b.floor_from and b.floor_to))) then
    raise exception 'bad floor';
  end if;
  perform public.mine_build(me, at_floor);
  -- 먹어 둔 음식을 이 판에 붙인다
  select f.* into food from public.player_meals m join public.foods f on f.id = m.meal where m.player = me;
  if found then
    update public.player_meals m set meal = null where m.player = me;
    update public.mine_runs r set meal = food.id, stat = food.stat, pct = food.pct,
      shield = case when food.stat in ('hp', 'all') then floor(p.max_hp * food.pct / 100) else 0 end
      where r.player = me;
  end if;
  return public.mine_view(me);
end;
$$;

-- 치기. node는 mine_view가 준 번호, timed는 빛에 맞춰 쳤는지
create or replace function public.mine_hit(node integer, timed boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.mine_runs%rowtype;
  nd jsonb;
  hp integer;
  cap integer;
  extra integer;
  power integer;
  dealt integer;
  gap numeric;
  got jsonb := '{}'::jsonb;
  amount integer;
  new_bag jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into r from public.mine_runs x where x.player = me for update;
  if not found then
    raise exception 'no run';
  end if;
  if exists (select 1 from public.profiles p where p.id = me and p.hp <= 0) then
    raise exception 'player is down';
  end if;
  nd := case when node between 1 and jsonb_array_length(r.nodes) then r.nodes -> (node - 1) else null end;
  if nd is null or (nd ->> 'hp')::integer <= 0 then
    raise exception 'no node';
  end if;
  gap := public.fish_cfg('mine.hit_gap_ms', 400) * (1 - case when r.stat in ('agi', 'all') then least(r.pct, 50) / 100 else 0 end);
  if r.last_hit_at > now() - gap * interval '1 millisecond' then
    raise exception 'too fast';
  end if;
  select k.power into power from public.mine_picks k
    where k.level <= coalesce((select p.pick from public.mine_players p where p.player = me), 1) order by k.level desc limit 1;
  power := coalesce(power, 1);
  hp := (nd ->> 'hp')::integer;
  cap := ceil((nd ->> 'max')::numeric / 2);
  extra := (nd ->> 'b')::integer;
  dealt := power;
  -- 맞춰 치기: 광맥에만, 덤으로 깎는 값의 합이 체력의 절반을 넘지 않을 때만
  if coalesce(timed, false) and nd ->> 'k' = 'vein' and extra + power <= cap then
    dealt := power * 2;
    extra := extra + power;
  end if;
  hp := greatest(hp - dealt, 0);
  new_bag := r.bag;
  if hp = 0 then
    if nd ->> 'k' = 'vein' then
      amount := 1 + floor(random() * 3)::integer;
      if r.stat in ('luc', 'all') and random() < r.pct / 100 then
        amount := amount + 1;
      end if;
      got := jsonb_build_object(nd ->> 'ore', amount);
      if random() < public.fish_cfg('mine.gem_rate', 0.03) then
        got := got || jsonb_build_object('crystal', 1);
      end if;
    elsif nd ->> 'k' = 'soft' and random() < public.fish_cfg('mine.coal_rate', 0.15) then
      got := jsonb_build_object('coal', 1);
    end if;
    select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into new_bag from (
      select e.key as k, sum(e.value::integer) as v
      from (select * from jsonb_each_text(r.bag) union all select * from jsonb_each_text(got)) e group by e.key) s;
  end if;
  update public.mine_runs x set
    nodes = jsonb_set(x.nodes, array[(node - 1)::text], nd || jsonb_build_object('hp', hp, 'b', extra)),
    bag = new_bag, last_hit_at = now(), seen_at = now()
    where x.player = me;
  return jsonb_build_object('node', node, 'hp', hp, 'dealt', dealt, 'got', got, 'bag', new_bag);
end;
$$;

create or replace function public.mine_descend()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.mine_runs%rowtype;
  top integer := public.fish_cfg('mine.max_floor', 15)::integer;
  is_rest boolean;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into r from public.mine_runs x where x.player = me for update;
  if not found then
    raise exception 'no run';
  end if;
  if exists (select 1 from public.profiles p where p.id = me and p.hp <= 0) then
    raise exception 'player is down';
  end if;
  if r.floor >= top then
    raise exception 'bottom';
  end if;
  if not (r.layout ->> 'rest')::boolean then
    if r.floor_at > now() - public.fish_cfg('mine.floor_min_ms', 20000) * interval '1 millisecond' then
      raise exception 'too fast';
    end if;
    -- 수직갱을 막은 바위(번호 1~4) 가운데 하나는 부서져 있어야 한다
    if not exists (select 1 from jsonb_array_elements(r.nodes) e where (e.value ->> 'n')::integer <= 4 and (e.value ->> 'hp')::integer <= 0) then
      raise exception 'blocked';
    end if;
  end if;
  perform public.mine_build(me, r.floor + 1);
  select (x.layout ->> 'rest')::boolean into is_rest from public.mine_runs x where x.player = me;
  if is_rest then
    perform public.mine_settle(me);
  end if;
  insert into public.mine_players as m (player, lifts, deepest)
    values (me, case when is_rest then r.floor + 1 else 0 end, r.floor + 1)
  on conflict (player) do update set
    lifts = greatest(m.lifts, excluded.lifts), deepest = greatest(m.deepest, excluded.deepest);
  return public.mine_view(me);
end;
$$;

create or replace function public.mine_leave()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  perform 1 from public.mine_runs r where r.player = me for update;
  if found then
    -- 쓰러진 채로는 가방을 가져가지 못한다(쓰러지면 mine_mob_hit가 이미 판을 지웠다)
    if exists (select 1 from public.profiles p where p.id = me and p.hp > 0) then
      perform public.mine_settle(me);
    end if;
    delete from public.mine_runs r where r.player = me;
  end if;
  return public.mine_state();
end;
$$;

create or replace function public.mine_fire()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.mine_runs%rowtype;
  now_hp bigint;
  full_hp bigint;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into r from public.mine_runs x where x.player = me for update;
  if not found or not (r.layout ->> 'rest')::boolean then
    raise exception 'no fire';
  end if;
  if r.fire_used then
    raise exception 'used';
  end if;
  update public.profiles p set hp = least(p.max_hp, p.hp + floor(p.max_hp * public.fish_cfg('mine.fire_heal', 0.5))::bigint)
    where p.id = me and p.hp > 0 returning p.hp, p.max_hp into now_hp, full_hp;
  if not found then
    raise exception 'player is down';
  end if;
  update public.mine_runs x set fire_used = true, seen_at = now() where x.player = me;
  perform realtime.send(jsonb_build_object('id', me, 'hp', now_hp, 'max', full_hp), 'hp', 'world-chat', true);
  return jsonb_build_object('hp', now_hp, 'max', full_hp);
end;
$$;

-- 광산 몬스터에게 맞음. 던전의 monster_hit와 같은 셈(간격 150ms, AGI 피하기, DEF)에 음식의 DEF와 덧체력을 더했다.
-- 체력이 0이 되면 판을 지운다(가방이 없어진다)
create or replace function public.mine_mob_hit(mob integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.mine_runs%rowtype;
  p public.profiles%rowtype;
  k public.mine_mobs%rowtype;
  dealt bigint;
  soak bigint;
  remaining bigint;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into r from public.mine_runs x where x.player = me for update;
  if not found then
    return null;
  end if;
  select m.* into k from jsonb_array_elements(r.mobs) e join public.mine_mobs m on m.id = e.value ->> 'kind'
    where (e.value ->> 'n')::integer = mob and not coalesce((e.value ->> 'dead')::boolean, false);
  if not found then
    return null;
  end if;
  select * into strict p from public.profiles x where x.id = me for update;
  if p.hp <= 0 then
    return null;
  end if;
  if k.damage = 0 or p.last_monster_hit_at > now() - interval '150 milliseconds' then
    return jsonb_build_object('hp', p.hp, 'shield', r.shield, 'down', false);
  end if;
  update public.profiles x set last_monster_hit_at = now() where x.id = me;
  if random() < least(0.6, p.agi::numeric / (p.agi + 1000)) then
    perform realtime.send(jsonb_build_object('id', p.id), 'dodge', 'world-chat', true);
    return jsonb_build_object('hp', p.hp, 'shield', r.shield, 'down', false);
  end if;
  dealt := greatest(1, floor(k.damage * 1000 / (1000 + p.def)
    * (1 - case when r.stat in ('def', 'all') then least(r.pct, 80) / 100 else 0 end) + random()::numeric));
  soak := least(r.shield, dealt);
  dealt := dealt - soak;
  update public.profiles x set hp = greatest(x.hp - dealt, 0) where x.id = me returning x.hp into remaining;
  perform realtime.send(jsonb_build_object('id', p.id, 'hp', remaining, 'max', p.max_hp), 'hp', 'world-chat', true);
  if remaining = 0 then
    delete from public.mine_runs x where x.player = me;
  else
    update public.mine_runs x set shield = x.shield - soak, seen_at = now() where x.player = me;
  end if;
  return jsonb_build_object('hp', remaining, 'shield', r.shield - soak, 'down', remaining = 0);
end;
$$;

-- 광산 몬스터를 잡음. 한 마리에 한 번, 경험치만 준다
create or replace function public.mine_mob_kill(mob integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r public.mine_runs%rowtype;
  p public.profiles%rowtype;
  k public.mine_mobs%rowtype;
  pos integer;
  leveled jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into r from public.mine_runs x where x.player = me for update;
  if not found then
    raise exception 'no run';
  end if;
  select (e.ordinality - 1)::integer into pos from jsonb_array_elements(r.mobs) with ordinality e
    where (e.value ->> 'n')::integer = mob and not coalesce((e.value ->> 'dead')::boolean, false);
  if not found then
    raise exception 'no monster';
  end if;
  select * into k from public.mine_mobs m where m.id = r.mobs -> pos ->> 'kind';
  if not found then
    raise exception 'no monster';
  end if;
  select * into strict p from public.profiles x where x.id = me for update;
  if p.hp <= 0 then
    raise exception 'player is down';
  end if;
  if p.last_kill_at > now() - interval '300 milliseconds' then
    raise exception 'too fast';
  end if;
  update public.profiles x set last_kill_at = now() where x.id = me;
  update public.mine_runs x set mobs = jsonb_set(x.mobs, array[pos::text, 'dead'], 'true'::jsonb), seen_at = now() where x.player = me;
  leveled := public.gain_exp(me, k.exp);
  return leveled || jsonb_build_object('gained_exp', k.exp);
end;
$$;

-- 광석 팔기. 값 × (1 + LUK ÷ 300)
create or replace function public.sell_ore(ore text, amount integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_luk bigint;
  price integer;
  earned numeric;
  total numeric;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if amount is null or amount < 1 then
    raise exception 'bad amount';
  end if;
  select p.luk into my_luk from public.profiles p where p.id = me for update;
  select o.price into price from public.mine_ores o where o.id = sell_ore.ore;
  if not found then
    raise exception 'unknown ore';
  end if;
  update public.mine_stock s set count = s.count - amount where s.player = me and s.ore = sell_ore.ore and s.count >= amount;
  if not found then
    raise exception 'not enough';
  end if;
  earned := round(amount::numeric * price * (300 + my_luk) / 300);
  update public.profiles p set gold = p.gold + earned where p.id = me returning p.gold into total;
  return jsonb_build_object('gold', total::text, 'earned', earned::text, 'state', public.mine_state());
end;
$$;

-- 광석과 골드로 만들기: 곡괭이와 낚싯대는 한 단계씩, 주방 설비는 한 번
create or replace function public.mine_craft(what text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.mine_crafts%rowtype;
  my_gold numeric;
  total numeric;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into c from public.mine_crafts x where x.id = what and x.enabled;
  if not found then
    raise exception 'unknown craft';
  end if;
  select p.gold into my_gold from public.profiles p where p.id = me for update;
  if c.kind = 'pick' then
    insert into public.mine_players (player) values (me) on conflict (player) do nothing;
    if (select m.pick from public.mine_players m where m.player = me) <> c.level - 1 then
      raise exception 'wrong level';
    end if;
  elsif c.kind = 'rod' then
    insert into public.fish_players (player) values (me) on conflict (player) do nothing;
    if (select f.rod from public.fish_players f where f.player = me) <> c.level - 1
        or not exists (select 1 from public.fish_rods r where r.level = c.level and r.enabled) then
      raise exception 'wrong level';
    end if;
  elsif exists (select 1 from public.kitchen_gear g where g.player = me and g.gear = c.gear) then
    raise exception 'already have';
  end if;
  if my_gold < c.gold then
    raise exception 'not enough gold';
  end if;
  if c.count > 0 then
    update public.mine_stock s set count = s.count - c.count where s.player = me and s.ore = c.ore and s.count >= c.count;
    if not found then
      raise exception 'not enough';
    end if;
  end if;
  update public.profiles p set gold = p.gold - c.gold where p.id = me returning p.gold into total;
  if c.kind = 'pick' then
    update public.mine_players m set pick = c.level where m.player = me;
  elsif c.kind = 'rod' then
    update public.fish_players f set rod = c.level where f.player = me;
  else
    insert into public.kitchen_gear (player, gear) values (me, c.gear);
  end if;
  return jsonb_build_object('gold', total::text, 'state', public.mine_state());
end;
$$;

revoke all on function public.mine_settle(uuid), public.mine_build(uuid, integer), public.mine_view(uuid), public.mine_state(), public.mine_enter(integer),
  public.mine_hit(integer, boolean), public.mine_descend(), public.mine_leave(), public.mine_fire(), public.mine_mob_hit(integer), public.mine_mob_kill(integer),
  public.sell_ore(text, integer), public.mine_craft(text) from public, anon, authenticated;
grant execute on function public.mine_state(), public.mine_enter(integer), public.mine_hit(integer, boolean), public.mine_descend(), public.mine_leave(),
  public.mine_fire(), public.mine_mob_hit(integer), public.mine_mob_kill(integer), public.sell_ore(text, integer), public.mine_craft(text) to authenticated;

select
  (select count(*) = 3 from public.mine_bands) as "구간_셋",
  (select count(*) >= 5 from public.mine_ores) as "광석_다섯",
  not exists (select 1 from public.mine_bands b where not exists (select 1 from public.mine_band_ores o where o.band = b.band)
    or not exists (select 1 from public.mine_mobs m where m.band = b.band and m.enabled)) as "구간마다_광석과_몬스터",
  (select count(*) >= 8 from public.mine_chunks where kind = 'chunk' and enabled) as "조각_여덟",
  (select count(*) = 1 from public.mine_chunks where kind = 'rest' and enabled) as "쉬는_곳_하나",
  (select bool_and(array_length(c.rows, 1) = 8 and substr(c.rows[1], 4, 2) = '..' and substr(c.rows[8], 4, 2) = '..'
      and substr(c.rows[4], 1, 1) = '.' and substr(c.rows[5], 1, 1) = '.' and substr(c.rows[4], 8, 1) = '.' and substr(c.rows[5], 8, 1) = '.'
      and substr(c.rows[4], 4, 2) = '..' and substr(c.rows[5], 4, 2) = '..')
    from public.mine_chunks c where c.kind = 'chunk') as "조각_네_변_뚫림",
  (select count(*) = 4 from public.mine_picks) as "곡괭이_넷",
  (select count(*) = 6 from public.mine_crafts) as "만들기_여섯",
  (select count(*) = 9 from public.content_settings where key like 'mine.%') as "설정_아홉",
  (select count(*) = 1 from public.fish_rods where level = 2) as "낚싯대_2단계",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 10
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('mine_bands', 'mine_ores', 'mine_band_ores', 'mine_mobs', 'mine_chunks', 'mine_picks', 'mine_crafts', 'mine_players', 'mine_runs', 'mine_stock')) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.mine_state()', 'public.mine_enter(integer)', 'public.mine_hit(integer,boolean)', 'public.mine_descend()', 'public.mine_leave()',
      'public.mine_fire()', 'public.mine_mob_hit(integer)', 'public.mine_mob_kill(integer)', 'public.sell_ore(text,integer)', 'public.mine_craft(text)']) f) as "로그인만_부름",
  (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.mine_build(uuid,integer)', 'public.mine_view(uuid)', 'public.mine_settle(uuid)']) f) as "속_함수_닫힘",
  (select position('mine' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.sell_all()'::regprocedure) as "전부_팔기_그대로",
  (select position('mine' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.monster_hit(text)'::regprocedure) as "던전_맞기_그대로",
  (select position('mine' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.respawn()'::regprocedure) as "일어나기_그대로",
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
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로";

commit;
