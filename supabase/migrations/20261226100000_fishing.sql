-- 직접 하는 낚시 첫 판(2026-12-24, 사용자 "기획대로 진행", 기획 life-plan 3장과 8장의 묶음 1).
-- 하는 일
--   1. 새 표 일곱. 모두 닫혀 있고(화면이 직접 읽거나 쓰지 못함) 아래 함수로만 다룬다. 앞의 넷은 사용자가 관리 화면에서 고친다.
--      fish_kinds    물고기 종류: 이름, 설명, 물(민물·바다), 드문 정도, 값, 무는 비율, 당기는 시간, 힘쓰는 횟수와 길이, 움직임. 첫 판은 열 줄
--      fish_places   물고기가 나오는 맵과 잘 무는 때(any 늘, morning 6~10시, day 10~17시, dusk 17~20시, night 20~6시, snow 눈이 쌓인 때). 한국 시각
--      fish_spots    찌를 던질 수 있는 물 칸 사각형(맵, 물 종류). 자리 줄은 20261226110000_fish_spots.sql이 넣는다
--      fish_rods     낚싯대 단계. 첫 판은 1단계 한 줄
--      fish_players  사람마다 한 줄: 낚싯대 단계, 지금 던져 둔 것(물고기, 무는 때, 올릴 수 있는 때), 던지는 간격
--      fish_stock    낚은 물고기 가방. 자원 가방(stash)과 따로라서 편지, 땅에 놓기, 전부 팔기(sell_all)에 들어가지 않는다
--      fish_book     도감: 본 곳과 본 때, 잡은 수, 드문 것을 놓친 뒤인지
--   2. 설정 여덟 줄(content_settings의 fish.*)
--   3. 새 함수: fish_state(내 도감·가방·자리·낚싯대), fish_cast(던지기), fish_land(올리기·놓침), fish_stop(거두기), sell_fish(팔기),
--      속 함수 fish_cfg(설정 읽기), fish_slot(한국 시각의 때)
-- 규칙
--   - 무엇이 무는지, 언제 무는지, 얼마나 버티는지는 서버가 정한다. 화면에는 무는 때와 움직임만 간다(이름은 올린 뒤에).
--   - 무는 비율: 드문 정도마다의 값(weight)을 그 맵·그 물에 사는 같은 등급 물고기끼리 나눈다. 제 때가 아니면 fish.off_time(0.25)을 곱한다.
--     드묾 이상을 놓친 물고기는 잡을 때까지 fish.miss_boost(1.5)를 곱한다.
--   - 간격: 평균 fish.cast_gap_ms(20초)에 한 번, 10분에 30번까지다. 더 자주 던지면 거절하지 않고 무는 때를 그만큼 늦춘다.
--   - 올리기: 문 뒤로 그 물고기의 가장 짧은 당기는 시간 × fish.land_slack(0.8)이 지나야 한다.
--   - 서서 낚기(harvest)와 함께 하지 못하게, 던지면 profiles.last_harvest_at을 올릴 수 있는 때까지 미뤄 둔다. harvest 함수는 고치지 않았다.
--   - 팔 때 값 × (1 + LUK ÷ 300), 던전 kill_monster와 같은 반올림.
--
-- ⚠ 배포 순서: 이 파일 → 20261226110000_fish_spots.sql → 화면 배포. 지금 배포된 화면은 이 함수들을 부르지 않으므로 미리 실행해도 달라지는 것이 없다.
-- ⚠ 다시 실행해도 된다. 그때 이미 있는 줄(물고기, 곳, 낚싯대, 설정)은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다.
--   전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- ⚠ 되돌리기: 따로 둔 fishing-rollback.sql. 플레이어가 낚은 물고기와 도감이 지워진다.
--
-- 확인: 이 파일을 실행하면 맨 아래 쿼리의 결과 한 줄이 나오고 모든 칸이 true여야 한다. 따로 볼 때는 아래(읽기만 함)에서 앞의 "-- "를 떼고 실행한다.
-- select
--   (select count(*) >= 10 from public.fish_kinds) as "물고기_10",
--   (select count(*) = 2 and count(distinct water) = 2 from public.fish_kinds where fallback and enabled) as "빈_낚시_없음",
--   not exists (select 1 from public.fish_kinds k where not exists (select 1 from public.fish_places p where p.fish = k.id)) as "곳_있음",
--   (select count(*) >= 1 from public.fish_rods where level = 1 and enabled) as "낚싯대_1단계",
--   (select count(*) = 8 from public.content_settings where key like 'fish.%') as "설정_여덟",
--   (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 7
--     from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('fish_kinds', 'fish_places', 'fish_spots', 'fish_rods', 'fish_players', 'fish_stock', 'fish_book')) as "새_표_닫힘",
--   (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
--     from unnest(array['public.fish_state()', 'public.fish_cast(integer,integer)', 'public.fish_land(boolean)', 'public.fish_stop()', 'public.sell_fish()']) f) as "로그인만_부름",
--   (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
--     from unnest(array['public.fish_cfg(text,numeric)', 'public.fish_slot(timestamp with time zone)']) f) as "속_함수_닫힘",
--   (select position('fish' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.sell_all()'::regprocedure) as "전부_팔기_그대로",
--   (select position('fish_stock' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.letter_gift_take(uuid,jsonb)'::regprocedure) as "편지_그대로",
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

create table if not exists public.fish_kinds (
  id text primary key check (id ~ '^[a-z0-9_]{2,21}$'),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  note text not null default '' check (char_length(note) <= 60),
  water text not null check (water in ('fresh', 'sea')),
  rarity text not null check (rarity in ('common', 'normal', 'rare', 'epic')),
  price integer not null check (price >= 0),
  -- 드문 정도의 무는 비율. 같은 맵·같은 물에 같은 등급이 여럿이면 이 값을 나눠 갖는다
  weight numeric not null check (weight > 0),
  pull_min_ms integer not null check (pull_min_ms between 1000 and 120000),
  pull_max_ms integer not null check (pull_max_ms between 1000 and 120000),
  fights_min smallint not null default 0 check (fights_min between 0 and 12),
  fights_max smallint not null default 0 check (fights_max between 0 and 12),
  fight_min_ms integer not null default 600 check (fight_min_ms between 200 and 10000),
  fight_max_ms integer not null default 900 check (fight_max_ms between 200 and 10000),
  -- burst 짧게 자주, hold 오래 버팀, run 다가왔다가 멀어짐
  move text not null check (move in ('burst', 'hold', 'run')),
  -- 그 물에 물 것이 없을 때 대신 무는 것(물마다 하나)
  fallback boolean not null default false,
  sort integer not null default 0,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  check (pull_min_ms <= pull_max_ms and fights_min <= fights_max and fight_min_ms <= fight_max_ms)
);
create table if not exists public.fish_places (
  fish text not null references public.fish_kinds (id) on delete cascade,
  map text not null check (char_length(map) between 1 and 32),
  slot text not null check (slot in ('any', 'morning', 'day', 'dusk', 'night', 'snow')),
  primary key (fish, map, slot)
);
create table if not exists public.fish_spots (
  map text not null check (char_length(map) between 1 and 32),
  x0 smallint not null check (x0 between 0 and 99),
  y0 smallint not null check (y0 between 0 and 99),
  x1 smallint not null check (x1 between 0 and 99),
  y1 smallint not null check (y1 between 0 and 99),
  water text not null check (water in ('fresh', 'sea')),
  enabled boolean not null default true,
  primary key (map, x0, y0),
  check (x0 <= x1 and y0 <= y1)
);
create table if not exists public.fish_rods (
  level smallint primary key check (level between 1 and 9),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  wait_min_ms integer not null check (wait_min_ms between 500 and 60000),
  wait_max_ms integer not null check (wait_max_ms between 500 and 60000),
  -- 드묾과 아주 드묾이 무는 비율에 곱하는 값
  rare_boost numeric not null default 1 check (rare_boost between 0.1 and 10),
  -- 줄이 팽팽해지는 속도에 곱하는 값(작을수록 느림)
  tension numeric not null default 1 check (tension between 0.1 and 3),
  enabled boolean not null default true,
  check (wait_min_ms <= wait_max_ms)
);
create table if not exists public.fish_players (
  player uuid primary key references public.profiles (id) on delete cascade,
  rod smallint not null default 1,
  -- 간격 셈(다음에 던져도 늦춰지지 않는 때에 묶음만큼을 더한 값)
  allow_at timestamptz,
  -- 지금 던져 둔 것. 올리거나 거두면 fish가 null
  fish text references public.fish_kinds (id) on delete set null,
  map text,
  cast_at timestamptz,
  bite_at timestamptz,
  land_at timestamptz
);
create table if not exists public.fish_stock (
  player uuid not null references public.profiles (id) on delete cascade,
  fish text not null references public.fish_kinds (id),
  count integer not null default 0 check (count >= 0),
  primary key (player, fish)
);
create table if not exists public.fish_book (
  player uuid not null references public.profiles (id) on delete cascade,
  fish text not null references public.fish_kinds (id),
  caught integer not null default 0 check (caught >= 0),
  -- 마지막으로 본 곳과 때
  seen_map text not null,
  seen_slot text not null,
  seen_snow boolean not null default false,
  seen_at timestamptz not null default now(),
  -- 드묾 이상을 놓친 뒤 아직 잡지 못함
  missed boolean not null default false,
  primary key (player, fish)
);
alter table public.fish_kinds enable row level security;
alter table public.fish_places enable row level security;
alter table public.fish_spots enable row level security;
alter table public.fish_rods enable row level security;
alter table public.fish_players enable row level security;
alter table public.fish_stock enable row level security;
alter table public.fish_book enable row level security;
revoke all on public.fish_kinds, public.fish_places, public.fish_spots, public.fish_rods, public.fish_players, public.fish_stock, public.fish_book from public, anon, authenticated;

create or replace trigger content_touch before update on public.fish_kinds for each row execute function public.content_touch('id');

insert into public.fish_kinds (id, name, note, water, rarity, price, weight, pull_min_ms, pull_max_ms, fights_min, fights_max, fight_min_ms, fight_max_ms, move, fallback, sort) values
  ('minnow', '피라미', '얕은 물가에 떼를 지어 다닙니다.', 'fresh', 'common', 250, 60, 6000, 8000, 1, 2, 500, 700, 'burst', true, 1),
  ('carp', '잉어', '물풀 사이를 천천히 헤엄칩니다.', 'fresh', 'common', 250, 60, 6000, 8000, 1, 1, 1200, 1600, 'hold', false, 2),
  ('catfish', '메기', '낮에는 바닥에 있다가 밤에 움직입니다.', 'fresh', 'normal', 500, 28, 10000, 14000, 1, 2, 2000, 2800, 'hold', false, 3),
  ('mandarin_fish', '쏘가리', '바위 그늘에 숨어 지냅니다.', 'fresh', 'rare', 1200, 10, 15000, 20000, 3, 4, 1300, 1800, 'run', false, 4),
  ('moon_carp', '달빛 잉어', '비늘이 달빛처럼 흽니다.', 'fresh', 'epic', 3000, 2, 22000, 28000, 4, 5, 1800, 2400, 'hold', false, 7),
  ('horse_mackerel', '전갱이', '무리를 지어 해안 가까이 옵니다.', 'sea', 'common', 250, 60, 6000, 8000, 2, 3, 500, 700, 'burst', true, 8),
  ('mackerel', '고등어', '등이 푸르고 빠릅니다.', 'sea', 'common', 250, 60, 6000, 8000, 2, 3, 500, 700, 'burst', false, 9),
  ('hairtail', '갈치', '밤바다에서 은빛으로 곧게 섭니다.', 'sea', 'normal', 500, 28, 10000, 14000, 1, 2, 1300, 1800, 'run', false, 10),
  ('black_porgy', '감성돔', '해 질 무렵 갯바위 가까이 붙습니다.', 'sea', 'rare', 1200, 10, 15000, 20000, 3, 4, 1600, 2200, 'hold', false, 12),
  ('snow_trout', '눈송어', '눈이 쌓이는 철에만 올라옵니다.', 'fresh', 'rare', 1200, 10, 15000, 20000, 3, 4, 1300, 1800, 'run', false, 20)
on conflict (id) do nothing;

insert into public.fish_places (fish, map, slot) values
  ('minnow', 'fishing', 'any'), ('minnow', 'lakeside', 'any'),
  ('carp', 'fishing', 'any'), ('carp', 'lakeside', 'any'),
  ('catfish', 'fishing', 'night'),
  ('mandarin_fish', 'lakeside', 'dusk'),
  ('moon_carp', 'lakeside', 'night'),
  ('horse_mackerel', 'cape', 'any'),
  ('mackerel', 'cape', 'morning'),
  ('hairtail', 'cape', 'night'),
  ('black_porgy', 'cape', 'dusk'),
  ('snow_trout', 'lakeside', 'snow')
on conflict (fish, map, slot) do nothing;

insert into public.fish_rods (level, name, wait_min_ms, wait_max_ms, rare_boost, tension) values
  (1, '대나무 낚싯대', 4000, 9000, 1, 1)
on conflict (level) do nothing;

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('fish.cast_gap_ms', 20000, 5000, 120000, '낚시: 평균 이 시간에 한 번 던짐(ms). 더 자주 던지면 무는 때가 그만큼 늦어짐'),
  ('fish.burst', 6, 0, 60, '낚시: 간격을 따지지 않고 이어서 던질 수 있는 횟수'),
  ('fish.off_time', 0.25, 0, 1, '낚시: 제 때가 아닌 물고기의 무는 비율에 곱하는 값'),
  ('fish.miss_boost', 1.5, 1, 5, '낚시: 드묾 이상을 놓친 뒤 잡을 때까지 그 물고기의 무는 비율에 곱하는 값'),
  ('fish.snow', 1, 0, 1, '낚시: 눈이 쌓인 때면 1. 크리스마스 눈을 끌 때 0으로 바꿈'),
  ('fish.hook_ms', 1500, 500, 5000, '낚시: 물었을 때 누를 수 있는 시간(ms)'),
  ('fish.escape_ms', 30000, 5000, 120000, '낚시: 이 시간 동안 끌어오지 못하면 달아남(ms)'),
  ('fish.land_slack', 0.8, 0.5, 1, '낚시: 올리기를 받는 가장 이른 때 = 문 때 + 가장 짧은 당기는 시간 × 이 값')
on conflict (key) do nothing;

create or replace function public.fish_cfg(name text, fallback numeric)
returns numeric
language sql stable set search_path = ''
as $$
  select coalesce((select c.value from public.content_settings c where c.key = name and c.enabled), fallback);
$$;

-- 한국 시각의 때: morning 6~10시, day 10~17시, dusk 17~20시, night 20~6시
create or replace function public.fish_slot(at timestamptz)
returns text
language sql stable set search_path = ''
as $$
  select case when h >= 6 and h < 10 then 'morning' when h >= 10 and h < 17 then 'day' when h >= 17 and h < 20 then 'dusk' else 'night' end
  from (select extract(hour from at at time zone 'Asia/Seoul')::integer as h) t;
$$;

-- 내 낚시 상태: 낚싯대, 화면이 쓰는 설정, 던질 수 있는 물 칸, 도감(본 것만 곳과 때, 잡은 것만 이름·설명·값)과 가방
create or replace function public.fish_state()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_rod smallint;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select coalesce((select p.rod from public.fish_players p where p.player = me), 1) into my_rod;
  return jsonb_build_object(
    'rod', (select jsonb_build_object('level', r.level, 'name', r.name) from public.fish_rods r where r.level <= my_rod and r.enabled order by r.level desc limit 1),
    'hook', public.fish_cfg('fish.hook_ms', 1500),
    'escape', public.fish_cfg('fish.escape_ms', 30000),
    'spots', coalesce((select jsonb_agg(jsonb_build_object('map', s.map, 'x0', s.x0, 'y0', s.y0, 'x1', s.x1, 'y1', s.y1) order by s.map, s.x0, s.y0)
      from public.fish_spots s where s.enabled), '[]'::jsonb),
    'fish', coalesce((
      select jsonb_agg(jsonb_build_object('id', k.id, 'seen', b.player is not null, 'caught', coalesce(b.caught, 0), 'count', coalesce(t.count, 0))
        || case when b.player is null then '{}'::jsonb else jsonb_build_object('map', b.seen_map, 'slot', b.seen_slot, 'snow', b.seen_snow) end
        || case when coalesce(b.caught, 0) > 0 or coalesce(t.count, 0) > 0 then jsonb_build_object('name', k.name, 'note', k.note, 'rarity', k.rarity, 'price', k.price) else '{}'::jsonb end
        order by k.sort, k.id)
      from public.fish_kinds k
      left join public.fish_book b on b.player = me and b.fish = k.id
      left join public.fish_stock t on t.player = me and t.fish = k.id
      where k.enabled or b.player is not null or coalesce(t.count, 0) > 0
    ), '[]'::jsonb));
end;
$$;

-- 던지기: 저장된 내 맵과 자리에서 3칸 안의 낚시 자리 물 칸이어야 한다. 서버가 물고기와 무는 때를 정해 적어 두고, 화면에는 무는 때와 움직임만 준다.
create or replace function public.fish_cast(x integer, y integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  p record;
  spot_water text;
  fp public.fish_players%rowtype;
  rod public.fish_rods%rowtype;
  f public.fish_kinds%rowtype;
  gap numeric := public.fish_cfg('fish.cast_gap_ms', 20000);
  burst numeric := public.fish_cfg('fish.burst', 6);
  off_time numeric := public.fish_cfg('fish.off_time', 0.25);
  miss_boost numeric := public.fish_cfg('fish.miss_boost', 1.5);
  snow_on boolean := public.fish_cfg('fish.snow', 0) >= 1;
  slack numeric := public.fish_cfg('fish.land_slack', 0.8);
  cur_slot text := public.fish_slot(now());
  tat timestamptz;
  late_ms numeric;
  wait_ms integer;
  pull_ms integer;
  n integer;
  fights jsonb;
  bite timestamptz;
  land timestamptz;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select q.map, q.x, q.y, q.hp into p from public.profiles q where q.id = me for update;
  if p.hp <= 0 then
    raise exception 'player is down';
  end if;
  if p.map is null or fish_cast.x is null or fish_cast.y is null
    or greatest(abs(p.x::bigint - fish_cast.x), abs(p.y::bigint - fish_cast.y)) > 3 then
    raise exception 'not here';
  end if;
  select s.water into spot_water from public.fish_spots s
    where s.map = p.map and s.enabled and fish_cast.x between s.x0 and s.x1 and fish_cast.y between s.y0 and s.y1
    limit 1;
  if not found then
    raise exception 'not here';
  end if;

  insert into public.fish_players (player) values (me) on conflict do nothing;
  select * into fp from public.fish_players q where q.player = me for update;
  select * into rod from public.fish_rods r where r.level <= fp.rod and r.enabled order by r.level desc limit 1;
  if not found then
    raise exception 'no rod';
  end if;

  -- 그 맵, 그 물에 사는 것 가운데 하나. 등급 값은 같은 등급끼리 나눠 갖는다.
  select k.* into f
  from (
    select k.*, k.weight / count(*) over (partition by k.rarity) as share, t.on_time
    from public.fish_kinds k
    join lateral (
      select bool_or(pl.slot = 'any' or pl.slot = cur_slot or (pl.slot = 'snow' and snow_on)) as on_time
      from public.fish_places pl where pl.fish = k.id and pl.map = p.map
    ) t on t.on_time is not null
    where k.enabled and k.water = spot_water
  ) k
  left join public.fish_book b on b.player = me and b.fish = k.id
  order by -ln(1.0 - random()) / (k.share
    * case when k.on_time then 1 else greatest(off_time, 0.0001) end
    * case when coalesce(b.missed, false) then miss_boost else 1 end
    * case when k.rarity in ('rare', 'epic') then rod.rare_boost else 1 end)
  limit 1;
  if not found then
    select k.* into f from public.fish_kinds k where k.enabled and k.fallback and k.water = spot_water order by k.sort limit 1;
    if not found then
      raise exception 'no fish';
    end if;
  end if;

  -- 간격: 던질 때마다 gap씩 밀리는 시계가 지금보다 burst × gap 넘게 앞서면 넘친 만큼 무는 때를 늦춘다(최대 30초).
  tat := greatest(coalesce(fp.allow_at, now()), now()) + gap * interval '1 millisecond';
  late_ms := least(greatest(extract(epoch from tat - now()) * 1000 - burst * gap, 0), 30000);
  tat := least(tat, now() + (burst * gap + 30000) * interval '1 millisecond');

  wait_ms := (rod.wait_min_ms + random() * (rod.wait_max_ms - rod.wait_min_ms) + late_ms)::integer;
  pull_ms := (f.pull_min_ms + random() * (f.pull_max_ms - f.pull_min_ms))::integer;
  n := f.fights_min + floor(random() * (f.fights_max - f.fights_min + 1))::integer;
  -- 힘쓰는 때: 끌어온 정도(0~1)의 0.1~0.9를 n으로 나눈 칸마다 하나, 길이는 종류의 범위에서
  select coalesce(jsonb_agg(jsonb_build_object(
      'at', round((0.1 + 0.8 * (i + 0.25 + random() * 0.5) / n)::numeric, 3),
      'ms', (f.fight_min_ms + random() * (f.fight_max_ms - f.fight_min_ms))::integer) order by i), '[]'::jsonb)
    into fights from generate_series(0, n - 1) i;

  bite := now() + wait_ms * interval '1 millisecond';
  land := bite + f.pull_min_ms * slack * interval '1 millisecond';
  update public.fish_players q set allow_at = tat, fish = f.id, map = p.map, cast_at = now(), bite_at = bite, land_at = land where q.player = me;
  -- 서서 낚기를 그동안 멈춘다
  update public.profiles q set last_harvest_at = greatest(coalesce(q.last_harvest_at, land), land) where q.id = me;

  return jsonb_build_object('wait', wait_ms, 'pull', pull_ms, 'move', f.move, 'fights', fights, 'tension', rod.tension,
    'tier', case f.rarity when 'common' then 0 when 'normal' then 1 when 'rare' then 2 else 3 end);
end;
$$;

-- 올리기(caught true)나 놓침(false). 잡았으면 가방과 도감에, 놓쳤으면 도감에 본 곳과 때만 적는다.
create or replace function public.fish_land(caught boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  fp public.fish_players%rowtype;
  f public.fish_kinds%rowtype;
  cur_slot text := public.fish_slot(now());
  snow_on boolean := public.fish_cfg('fish.snow', 0) >= 1;
  have integer;
  total integer;
  is_first boolean;
  tier integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into fp from public.fish_players q where q.player = me for update;
  if not found or fp.fish is null or fp.cast_at < now() - interval '10 minutes' then
    raise exception 'no cast';
  end if;
  if fish_land.caught is null or now() < fp.land_at then
    raise exception 'too fast';
  end if;
  select * into f from public.fish_kinds k where k.id = fp.fish;
  update public.fish_players q set fish = null, map = null, cast_at = null, bite_at = null, land_at = null where q.player = me;
  tier := case f.rarity when 'common' then 0 when 'normal' then 1 when 'rare' then 2 else 3 end;

  if not fish_land.caught then
    insert into public.fish_book as b (player, fish, seen_map, seen_slot, seen_snow, missed)
      values (me, f.id, fp.map, cur_slot, snow_on, f.rarity in ('rare', 'epic'))
      on conflict (player, fish) do update set seen_map = excluded.seen_map, seen_slot = excluded.seen_slot, seen_snow = excluded.seen_snow,
        seen_at = now(), missed = b.missed or excluded.missed
      returning b.caught, b.xmax = 0 into total, is_first;
    return jsonb_build_object('id', f.id, 'landed', false, 'tier', tier, 'seen', true, 'caught', total, 'first', is_first,
      'map', fp.map, 'slot', cur_slot, 'snow', snow_on,
      'count', coalesce((select t.count from public.fish_stock t where t.player = me and t.fish = f.id), 0))
      || case when total > 0 then jsonb_build_object('name', f.name, 'note', f.note, 'rarity', f.rarity, 'price', f.price) else '{}'::jsonb end;
  end if;

  insert into public.fish_stock as t (player, fish, count) values (me, f.id, 1)
    on conflict (player, fish) do update set count = t.count + 1
    returning t.count into have;
  insert into public.fish_book as b (player, fish, caught, seen_map, seen_slot, seen_snow)
    values (me, f.id, 1, fp.map, cur_slot, snow_on)
    on conflict (player, fish) do update set caught = b.caught + 1, seen_map = excluded.seen_map, seen_slot = excluded.seen_slot,
      seen_snow = excluded.seen_snow, seen_at = now(), missed = false
    returning b.caught into total;
  return jsonb_build_object('id', f.id, 'landed', true, 'tier', tier, 'seen', true, 'caught', total, 'first', total = 1, 'count', have,
    'map', fp.map, 'slot', cur_slot, 'snow', snow_on, 'name', f.name, 'note', f.note, 'rarity', f.rarity, 'price', f.price);
end;
$$;

-- 물기 전에 낚싯대를 거뒀다: 던져 둔 것을 지우고 서서 낚기를 다시 받는다.
create or replace function public.fish_stop()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  update public.fish_players q set fish = null, map = null, cast_at = null, bite_at = null, land_at = null where q.player = me and q.fish is not null;
  if found then
    update public.profiles q set last_harvest_at = now() where q.id = me and q.last_harvest_at > now();
  end if;
end;
$$;

-- 낚은 물고기를 모두 판다: round(값의 합 × (300 + LUK) ÷ 300)
create or replace function public.sell_fish()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_luk bigint;
  base numeric;
  earned numeric;
  total numeric;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select p.luk into my_luk from public.profiles p where p.id = me for update;
  with sold as (
    delete from public.fish_stock t where t.player = me returning t.fish, t.count
  )
  select coalesce(sum(sold.count::numeric * k.price), 0) into base from sold join public.fish_kinds k on k.id = sold.fish;
  earned := round(base * (300 + my_luk) / 300);
  update public.profiles p set gold = p.gold + earned where p.id = me returning p.gold into total;
  return jsonb_build_object('gold', total::text, 'earned', earned::text);
end;
$$;

revoke all on function public.fish_cfg(text, numeric), public.fish_slot(timestamptz), public.fish_state(), public.fish_cast(integer, integer),
  public.fish_land(boolean), public.fish_stop(), public.sell_fish() from public, anon, authenticated;
grant execute on function public.fish_state(), public.fish_cast(integer, integer), public.fish_land(boolean), public.fish_stop(), public.sell_fish() to authenticated;

notify pgrst, 'reload schema';

commit;

-- ───────── 확인: 모든 칸 true ─────────
select
  (select count(*) >= 10 from public.fish_kinds) as "물고기_10",
  (select count(*) = 2 and count(distinct water) = 2 from public.fish_kinds where fallback and enabled) as "빈_낚시_없음",
  not exists (select 1 from public.fish_kinds k where not exists (select 1 from public.fish_places p where p.fish = k.id)) as "곳_있음",
  (select count(*) >= 1 from public.fish_rods where level = 1 and enabled) as "낚싯대_1단계",
  (select count(*) = 8 from public.content_settings where key like 'fish.%') as "설정_여덟",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 7
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('fish_kinds', 'fish_places', 'fish_spots', 'fish_rods', 'fish_players', 'fish_stock', 'fish_book')) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.fish_state()', 'public.fish_cast(integer,integer)', 'public.fish_land(boolean)', 'public.fish_stop()', 'public.sell_fish()']) f) as "로그인만_부름",
  (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.fish_cfg(text,numeric)', 'public.fish_slot(timestamp with time zone)']) f) as "속_함수_닫힘",
  (select position('fish' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.sell_all()'::regprocedure) as "전부_팔기_그대로",
  (select position('fish_stock' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.letter_gift_take(uuid,jsonb)'::regprocedure) as "편지_그대로",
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
