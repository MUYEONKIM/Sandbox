-- 갈림길 한 판(2026-12-27, 사용자 "이 방법대로 간다"): 여덟 층의 지도에서 갈 곳을 고르고, 싸우고 챙기며 군주까지 간다. 켠 지역만 이 방식이고 꺼진 채 들어간다.
-- 하는 일
--   1. 내용 표: content_run_floors(층마다 칸의 종류와 무리의 힘), content_run_packs(무리), content_run_maps(칸마다의 작은 맵), content_run_tricks(장치), content_run_chests(상자), content_run_gifts(더 좋은 것)
--      content_plain_regions에 run 칸(이 지역을 갈림길로 하는지)
--   2. 플레이어 표 player_runs: 하던 판 하나와 끝난 기록
--   3. 화면이 부르는 함수: run_open, run_start, run_go, run_meet, run_moves, run_take, run_rest, run_pack, run_talk, run_swap, run_chest, run_odd, run_quit, run_done
--   4. 설정 run.*, 평원의 값
-- 규칙
--   - 전투의 셈(trip_play)과 내 힘(plain_rules)은 있는 것을 그대로 부른다. 고치는 함수는 없다. 그래서 plain_*, trip_* 함수의 답은 전과 같다.
--   - 지도는 판을 시작할 때 씨앗 하나로 만든다(run_road). 층마다 둘이나 셋, 선은 엇갈리지 않는다. 보물은 4층이나 5층에 하나, 7층의 쉼터는 하나, 8층은 군주.
--     같은 종류는 한 길에 셋까지만 이어지고, 어느 길로 가도 군주 앞에서 전투(강적 포함) 셋은 치른다.
--   - 판을 바꾸는 부름은 step을 함께 보낸다. 같은 것을 다시 보내면 한 번만 적용하고 같은 답을 준다.
--   - 골드, 경험치, 물건은 건드리지 않는다. 군주를 이긴 기록은 player_plains.beaten에 함께 적고, 이야기와 친밀도는 있는 규칙(하루 한 번)을 쓴다.
-- 모든 새 표는 RLS를 켜고 권한을 거뒀다. 함수로만 읽고 쓴다.
--
-- ⚠ 배포 순서: 20270120100000_cliff_trip.sql → (20270122100000_prism_trip.sql) → 이 파일 → 화면 배포 → 켜기. 앞의 둘째는 없어도 된다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다.
-- ⚠ 켜기: update public.content_settings set value = 1 where key = 'run.on'; update public.content_plain_regions set run = true where id = 'plain';
--    끄기: 지역의 run을 false로(하던 판은 끝까지 간다). 모두 멈추려면 run.on을 0으로(다시 켜면 하던 데서 잇는다)
-- ⚠ 되돌리기: open-sql/rollback/20270123100000_run_rollback.sql. 확인만: 20270123100000_run_check.sql.txt

begin;
set local lock_timeout = '5s';

-- 1. 표
alter table public.content_plain_regions add column if not exists run boolean not null default false;
comment on column public.content_plain_regions.run is '갈림길 한 판으로 하는 지역(설정 run.on이 1일 때). false면 걸어 다니는 여정';

create table if not exists public.content_run_floors (
  id text primary key check (id ~ '^[a-z]{2,20}:[1-8]$'),
  region text not null references public.content_plain_regions (id),
  floor integer not null check (floor between 1 and 8),
  fight integer not null default 0 check (fight between 0 and 100),
  elite integer not null default 0 check (elite between 0 and 100),
  rest integer not null default 0 check (rest between 0 and 100),
  odd integer not null default 0 check (odd between 0 and 100),
  power integer not null check (power between 10 and 1000),
  elite_power integer not null default 100 check (elite_power between 10 and 1000),
  updated_at timestamptz not null default now(),
  unique (region, floor),
  check (id = region || ':' || floor),
  check (floor = 8 or fight > 0)
);
comment on table public.content_run_floors is '갈림길의 층. fight, elite, rest, odd는 칸의 종류가 나올 몫(보물, 7층의 쉼터 하나, 군주는 따로 놓인다), power 전투 칸 무리의 힘(백분율, 8층은 군주), elite_power 강적의 힘';
create table if not exists public.content_run_packs (
  id text primary key check (id ~ '^[a-z]{2,20}:[a-z0-9]{1,8}$'),
  region text not null references public.content_plain_regions (id),
  kind text not null check (kind in ('fight', 'elite', 'boss')),
  foes text[] not null check (cardinality(foes) between 1 and 3),
  low integer not null default 1 check (low between 1 and 8),
  high integer not null default 8 check (high between 1 and 8),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  check (low <= high)
);
comment on table public.content_run_packs is '갈림길의 무리. foes의 첫째가 맵에 보인다(content_trip_foes), low와 high는 나오는 층';
create table if not exists public.content_run_tricks (
  id text primary key check (id ~ '^[a-z]{1,20}$'),
  energy integer not null default 0 check (energy between 0 and 9),
  foe_hp integer not null default 100 check (foe_hp between 10 and 100),
  updated_at timestamptz not null default now()
);
comment on table public.content_run_tricks is '작은 맵의 장치. energy 첫 차례에 더하는 기력, foe_hp 무리가 시작하는 체력(백분율)';
create table if not exists public.content_run_chests (
  id text primary key check (id ~ '^[a-z]{1,20}$'),
  pool text not null check (pool in ('all', 'skill', 'any')),
  fine integer not null default 1 check (fine between 0 and 3),
  updated_at timestamptz not null default now()
);
comment on table public.content_run_chests is '보물의 상자. pool 나오는 것(all 모두에게 듣는 것, skill 기술, any 아무거나), fine 셋 가운데 더 좋은 것의 수';
create table if not exists public.content_run_maps (
  id text primary key check (id ~ '^[a-z]{2,20}run_[a-z]{2,12}$'),
  region text not null references public.content_plain_regions (id),
  kind text not null check (kind in ('fight', 'elite', 'rest', 'chest', 'odd', 'boss')),
  trick text references public.content_run_tricks (id),
  chests text[] not null default '{}',
  events text[] not null default '{}',
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  check ((kind = 'chest') = (cardinality(chests) > 0)),
  check ((kind = 'odd') = (cardinality(events) > 0)),
  check (trick is null or kind in ('fight', 'elite'))
);
comment on table public.content_run_maps is '갈림길의 칸마다 여는 작은 맵. trick 장치(content_run_tricks), chests 상자들(content_run_chests), events 이 맵에서 나오는 이야기(content_trip_events)';
create table if not exists public.content_run_gifts (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  base text references public.content_trip_gifts (id),
  who text references public.content_trip_heroes (id),
  name text not null check (char_length(name) between 1 and 30),
  text text not null check (char_length(text) between 1 and 80),
  skill text references public.content_trip_skills (id),
  patch jsonb not null check (jsonb_typeof(patch) = 'object'),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  check ((skill is null) = (base is null))
);
comment on table public.content_run_gifts is '갈림길의 강적과 보물에서 나오는 더 좋은 것. base 이것을 챙기면 빠지는 보통 강화(content_trip_gifts), text의 {칸 이름}은 patch의 값, {was.칸 이름}은 기술의 처음 값';

create table if not exists public.player_runs (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references public.profiles (id) on delete cascade,
  land text not null references public.content_plain_regions (id),
  seed bigint not null,
  status text not null default 'on' check (status in ('on', 'won', 'lost', 'quit')),
  stage text not null default 'road' check (stage in ('road', 'in', 'fight', 'gift')),
  step integer not null default 0,
  road jsonb,
  at integer,
  path integer[] not null default '{}',
  party text[] not null check (cardinality(party) = 2),
  hp jsonb not null default '{}',
  pow jsonb not null default '{}',
  bag text[] not null default '{}',
  items jsonb not null default '{}',
  offer text[] not null default '{}',
  used text[] not null default '{}',
  fight uuid,
  fight_status text check (fight_status in ('on', 'won', 'lost')),
  fight_state jsonb,
  fight_moves text[] not null default '{}',
  wins integer not null default 0,
  turns integer not null default 0,
  ms bigint not null default 0,
  gains jsonb not null default '{}',
  opened text references public.content_plain_regions (id),
  seen boolean not null default false,
  last jsonb,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  ended_at timestamptz,
  constraint player_runs_fight check ((fight is null) = (fight_status is null) and (fight is null) = (fight_state is null)),
  constraint player_runs_end check ((status = 'on') = (ended_at is null))
);
comment on table public.player_runs is '갈림길 한 판. status가 on인 줄은 한 사람에 하나. step 바꾼 횟수, used 지금 칸에서 한 것(쉼터의 fire와 pack, 연 상자), fight_* 하는 전투나 막 끝난 전투, ms 실제로 한 시간, seen 끝 화면을 닫았는지, last 마지막 부름(다시 보낸 것을 알아봄)';
create unique index if not exists player_runs_on on public.player_runs (player) where status = 'on';
create index if not exists player_runs_player on public.player_runs (player, created_at desc);
create index if not exists player_runs_fight_id on public.player_runs (fight) where fight is not null;

do $do$
declare t text;
begin
  foreach t in array array['content_run_floors', 'content_run_packs', 'content_run_tricks', 'content_run_chests', 'content_run_maps', 'content_run_gifts', 'player_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    if t like 'content%' then
      execute format('create or replace trigger content_touch before update on public.%I for each row execute function public.content_touch(%L)', t, 'id');
    end if;
  end loop;
end;
$do$;

-- 2. 설정과 평원의 값
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('run.on', 0, 0, 1, true, '갈림길 한 판 켜기(1)와 끄기(0). 지역마다는 content_plain_regions의 run'),
  ('run.rest', 40, 0, 100, true, '갈림길의 쉼터에서 모닥불에 쉬면 차는 체력(최대 체력의 백분율)'),
  ('run.follow', 60, 0, 100, true, '내 힘이 처음(100)보다 는 만큼의 이 백분율이 갈림길 무리의 힘에도 든다. 0이면 누구에게나 같은 무리')
on conflict (key) do nothing;

insert into public.content_run_floors (id, region, floor, fight, elite, rest, odd, power, elite_power) values
  ('plain:1', 'plain', 1, 1, 0, 0, 0, 72, 95),
  ('plain:2', 'plain', 2, 5, 0, 0, 4, 78, 95),
  ('plain:3', 'plain', 3, 5, 0, 2, 3, 85, 95),
  ('plain:4', 'plain', 4, 4, 3, 0, 2, 90, 95),
  ('plain:5', 'plain', 5, 4, 2, 3, 1, 96, 101),
  ('plain:6', 'plain', 6, 4, 3, 0, 2, 102, 107),
  ('plain:7', 'plain', 7, 4, 3, 0, 1, 106, 111),
  ('plain:8', 'plain', 8, 0, 0, 0, 0, 90, 111)
on conflict (id) do nothing;

insert into public.content_run_packs (id, region, kind, foes, low, high, sort) values
  ('plain:a1', 'plain', 'fight', '{rat,rat}', 1, 2, 1),
  ('plain:a2', 'plain', 'fight', '{dog}', 1, 1, 2),
  ('plain:a3', 'plain', 'fight', '{slime,rat}', 1, 3, 3),
  ('plain:a4', 'plain', 'fight', '{archer,rat}', 1, 3, 4),
  ('plain:a5', 'plain', 'fight', '{bandit}', 1, 2, 5),
  ('plain:a6', 'plain', 'fight', '{boar}', 1, 2, 6),
  ('plain:b1', 'plain', 'fight', '{slime,dog}', 2, 5, 7),
  ('plain:b2', 'plain', 'fight', '{dog,dog}', 2, 5, 8),
  ('plain:b3', 'plain', 'fight', '{spear,rat}', 2, 5, 9),
  ('plain:b4', 'plain', 'fight', '{scarecrow,rat}', 3, 6, 10),
  ('plain:b5', 'plain', 'fight', '{bandit,archer}', 3, 7, 11),
  ('plain:b6', 'plain', 'fight', '{boar,rat}', 3, 7, 12),
  ('plain:c1', 'plain', 'fight', '{scarecrow,spear}', 5, 7, 13),
  ('plain:c2', 'plain', 'fight', '{bandit,spear}', 5, 7, 14),
  ('plain:c3', 'plain', 'fight', '{boar,slime}', 5, 7, 15),
  ('plain:c4', 'plain', 'fight', '{archer,dog,rat}', 5, 7, 16),
  ('plain:e1', 'plain', 'elite', '{chief,archer}', 4, 7, 17),
  ('plain:e2', 'plain', 'elite', '{knight}', 4, 7, 18),
  ('plain:l1', 'plain', 'boss', '{minotaur}', 8, 8, 19)
on conflict (id) do nothing;

insert into public.content_run_tricks (id, energy, foe_hp) values ('back', 1, 100), ('rock', 0, 90) on conflict (id) do nothing;
insert into public.content_run_chests (id, pool, fine) values ('wood', 'all', 1), ('iron', 'skill', 1), ('stone', 'any', 1) on conflict (id) do nothing;

insert into public.content_run_maps (id, region, kind, trick, chests, events, sort) values
  ('plainrun_dusk', 'plain', 'fight', 'back', '{}', '{}', 1),
  ('plainrun_gold', 'plain', 'fight', 'back', '{}', '{}', 2),
  ('plainrun_hedge', 'plain', 'fight', 'back', '{}', '{}', 3),
  ('plainrun_pass', 'plain', 'elite', 'rock', '{}', '{}', 4),
  ('plainrun_camp', 'plain', 'rest', null, '{}', '{}', 5),
  ('plainrun_ruin', 'plain', 'chest', null, '{wood,iron,stone}', '{}', 6),
  ('plainrun_shore', 'plain', 'chest', null, '{wood,iron,stone}', '{}', 7),
  ('plainrun_well', 'plain', 'odd', null, '{}', '{well,brook}', 8),
  ('plainrun_pillar', 'plain', 'odd', null, '{}', '{pillar,cart}', 9),
  ('plainrun_thorn', 'plain', 'odd', null, '{}', '{thorn,nest}', 10),
  ('plainrun_court', 'plain', 'boss', null, '{}', '{}', 11)
on conflict (id) do nothing;

insert into public.content_run_gifts (id, base, who, name, text, skill, patch, sort) values
  ('r_whet', null, null, '고운 숫돌', '때릴 때마다 피해 +{dmg}', null, '{"dmg": 2}', 1),
  ('r_lunch', null, null, '삼단 도시락', '싸움이 끝나면 모두 체력 +{after_heal}, 최대 체력 +{max_hp}', null, '{"after_heal": 13, "max_hp": 7}', 2),
  ('r_pack', null, null, '가죽 배낭', '싸움 첫 차례에 기력 +{first_energy}, 모두 방패 {start_shield}', null, '{"first_energy": 4, "start_shield": 8}', 3),
  ('r_boots', null, null, '털 외투', '싸움을 시작할 때 모두 방패 {start_shield}', null, '{"start_shield": 12}', 4),
  ('r_ember', null, null, '불씨 항아리', '불을 붙일 때 불 +{burn}', null, '{"burn": 4}', 5),
  ('r_lens', null, null, '맑은 돋보기', '틈이 생긴 적에게 피해 2.5배', null, '{"mark_pct": 100}', 6),
  ('r_bell', null, null, '큰 종', '큰 공격을 끊으면 기력 +{break_energy}, 방패 {break_shield}. 싸움을 시작할 때 방패 {start_shield}', null, '{"break_energy": 3, "break_shield": 12, "start_shield": 8}', 7),
  ('r_knot', null, null, '굵은 붉은 끈', '셋이 모두 움직인 차례에 모두 방패 {all_shield}', null, '{"all_shield": 4}', 8),
  ('r_heart', null, null, '다부진 몸', '모두 최대 체력 +{max_hp}', null, '{"max_hp": 15}', 9),
  ('r_flurry', 'u_flurry', 'me', '연달아 베기 큰 강화', '세 번 → 다섯 번', 'flurry', '{"hits": 5}', 11),
  ('r_stand', 'u_stand', 'me', '앞에 서기 큰 강화', '방패 {was.shield} → {shield}', 'stand', '{"shield": 24}', 12),
  ('r_shot', 'u_shot', 'barista', '진한 커피 큰 강화', '피해 +{was.boost} → +{boost}', 'shot', '{"boost": 20}', 13),
  ('r_cup', 'u_cup', 'barista', '따뜻한 한 잔 큰 강화', '기력 {was.cost} → {cost}, 회복 {was.heal} → {heal}', 'cup', '{"cost": 1, "heal": 28}', 14),
  ('r_forge', 'u_forge', 'smith', '달군 쇠 큰 강화', '기력 {was.cost} → {cost}, 피해 {was.dmg} → {dmg}', 'forge', '{"cost": 2, "dmg": 27}', 15),
  ('r_anvil', 'u_anvil', 'smith', '모루 방패 큰 강화', '방패 {was.shield} → {shield}', 'anvil', '{"shield": 15}', 16),
  ('r_point', 'u_point', 'doctor', '약점 짚기 큰 강화', '기력 {was.cost} → {cost}, 피해 {was.dmg} → {dmg}', 'point', '{"cost": 0, "dmg": 14}', 17),
  ('r_dose', 'u_dose', 'doctor', '진정제 큰 강화', '적 모두에게, 피해 {was.dmg} → {dmg}', 'dose', '{"to": "foes", "dmg": 15}', 18),
  ('r_meteor', 'u_meteor', 'stargazer', '별똥별 큰 강화', '네 번 → 여섯 번', 'meteor', '{"hits": 6}', 19),
  ('r_ray', 'u_ray', 'stargazer', '별빛 큰 강화', '피해 {was.dmg} → {dmg}', 'ray', '{"dmg": 16}', 20),
  ('r_pick', 'u_pick', 'explorer', '얼음 도끼 큰 강화', '두 번 → 네 번', 'pick', '{"hits": 4}', 21),
  ('r_gale', 'u_gale', 'explorer', '눈보라 큰 강화', '피해 {was.dmg} → {dmg}', 'gale', '{"dmg": 15}', 22),
  ('r_flame', 'u_flame', 'chef', '센 불 큰 강화', '불 {was.burn} → {burn}', 'flame', '{"burn": 8}', 23),
  ('r_meal', 'u_meal', 'chef', '든든한 한 끼 큰 강화', '회복 {was.heal} → {heal}', 'meal', '{"heal": 14}', 24)
on conflict (id) do nothing;

-- 3. 속 함수
create or replace function public.run_setting(name text, fallback integer)
returns integer language sql stable set search_path = ''
as $$
  select coalesce((select floor(s.value)::integer from public.content_settings as s where s.key = 'run.' || name and s.enabled), fallback);
$$;

-- 지도 한 장. 칸마다 {id, floor, col, kind, map, to, foes?, event?}. 규칙에 맞을 때까지 다시 뽑는다(같은 씨앗이면 같은 지도)
create or replace function public.run_road(land text, seed bigint)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  top constant integer := 8;
  f public.content_run_floors%rowtype;
  wide integer[]; base integer[];           -- 층마다 칸 수와 첫 칸의 번호
  n_floor integer[]; n_col integer[]; n_to jsonb[]; kinds text[]; froms jsonb[];
  least_f integer[]; most integer[];        -- 여기까지 치른 전투의 최소, 같은 종류가 이어진 수의 최대
  maps text[]; packs text[]; evs text[];
  total integer; i integer; k integer; c integer; lo integer; hi integer; prev integer; x integer; b integer; m integer;
  chest_floor integer; good boolean; near text[]; pool text[]; one text; foes text[];
  nodes jsonb := '[]';
begin
  for attempt in 1..400 loop
    -- 층의 칸 수와 길
    wide := '{}'; base := '{}'; n_floor := '{}'; n_col := '{}'; n_to := '{}'; froms := '{}'; total := 0;
    for k in 1..top loop
      seed := seed * 48271 % 2147483647;
      wide[k] := case when k = top then 1 when seed % 5 < 2 then 2 else 3 end;
      base[k] := total;
      for c in 0..wide[k] - 1 loop
        total := total + 1;
        n_floor[total] := k; n_col[total] := c; n_to[total] := '[]'; froms[total] := '[]';
      end loop;
    end loop;
    for k in 1..top - 1 loop
      loop
        good := true; hi := -1;
        for c in 0..wide[k] - 1 loop
          i := base[k] + c + 1;
          prev := hi;
          seed := seed * 48271 % 2147483647;
          lo := case when c = 0 then 0 else prev + (seed % 2)::integer end;
          seed := seed * 48271 % 2147483647;
          hi := least(lo + (seed % 2)::integer, wide[k + 1] - 1);
          if lo > wide[k + 1] - 1 then good := false; exit; end if;
          n_to[i] := (select jsonb_agg(base[k + 1] + g.v order by g.v) from generate_series(lo, hi) as g (v));
        end loop;
        exit when good and hi = wide[k + 1] - 1;
      end loop;
    end loop;
    for i in 1..total loop
      for x in select v::integer from jsonb_array_elements_text(n_to[i]) as e (v) loop
        froms[x + 1] := froms[x + 1] || to_jsonb(i);
      end loop;
    end loop;

    -- 종류
    kinds := array_fill(null::text, array[total]);
    seed := seed * 48271 % 2147483647;
    chest_floor := 4 + (seed % 2)::integer;
    seed := seed * 48271 % 2147483647;
    kinds[base[chest_floor] + 1 + (seed % wide[chest_floor])::integer] := 'chest';
    seed := seed * 48271 % 2147483647;
    kinds[base[7] + 1 + (seed % wide[7])::integer] := 'rest';
    kinds[total] := 'boss';
    for i in 1..total loop
      continue when kinds[i] is not null;
      select * into strict f from public.content_run_floors r where r.region = land and r.floor = n_floor[i];
      seed := seed * 48271 % 2147483647;
      x := (seed % (f.fight + f.elite + f.rest + f.odd))::integer;
      kinds[i] := case when x < f.fight then 'fight' when x < f.fight + f.elite then 'elite' when x < f.fight + f.elite + f.rest then 'rest' else 'odd' end;
    end loop;

    -- 규칙에 맞는지
    good := true; least_f := '{}'; most := '{}';
    for i in 1..total loop
      select min(least_f[v::integer]), max(case when kinds[v::integer] = kinds[i] then most[v::integer] else 0 end) into b, m from jsonb_array_elements_text(froms[i]) as e (v);
      least_f[i] := coalesce(b, 0) + case when kinds[i] in ('fight', 'elite') then 1 else 0 end;
      most[i] := coalesce(m, 0) + 1;
      if most[i] > 3 then good := false; end if;
    end loop;
    if least_f[total] < 3 then good := false; end if;
    -- 3층부터는 한 층이 모두 같은 종류이지 않다
    for k in 3..top - 1 loop
      if (select count(distinct kinds[g.v]) from generate_series(base[k] + 1, base[k] + wide[k]) as g (v)) = 1 then good := false; end if;
    end loop;
    exit when good;
  end loop;
  if not good then
    raise exception 'no road';
  end if;

  -- 무리, 이야기, 작은 맵: 쓴 적 없는 것부터, 바로 앞 칸과 다른 맵으로
  maps := array_fill(null::text, array[total]); packs := maps; evs := maps;
  for i in 1..total loop
    if kinds[i] in ('fight', 'elite', 'boss') then
      pool := array(select p.id from public.content_run_packs p where p.region = land and p.kind = kinds[i] and p.enabled and n_floor[i] between p.low and p.high
          order by (select count(*) from unnest(packs) with ordinality as u (id, n) where u.id = p.id and n_floor[u.n::integer] = n_floor[i]), (select count(*) from unnest(packs) as u (id) where u.id = p.id), p.sort);
      if cardinality(pool) = 0 then raise exception 'no road'; end if;
      -- 가장 덜 쓴 것들 가운데 하나
      x := (select count(*) from unnest(pool) as q (id) where (select array[count(*) filter (where n_floor[u.n::integer] = n_floor[i]), count(*)] from unnest(packs) with ordinality as u (id, n) where u.id = q.id)
        = (select array[count(*) filter (where n_floor[u.n::integer] = n_floor[i]), count(*)] from unnest(packs) with ordinality as u (id, n) where u.id = pool[1]));
      seed := seed * 48271 % 2147483647;
      packs[i] := pool[1 + (seed % x)::integer];
    elsif kinds[i] = 'odd' then
      pool := array(select e.id from public.content_run_maps w cross join lateral unnest(w.events) as v (id) join public.content_trip_events e on e.id = v.id and e.enabled
        where w.region = land and w.kind = 'odd' and w.enabled and e.id <> all (array_remove(evs, null)) order by e.sort);
      if cardinality(pool) = 0 then
        pool := array(select v.id from public.content_run_maps w cross join lateral unnest(w.events) as v (id) where w.region = land and w.kind = 'odd' and w.enabled order by w.sort, v.id);
      end if;
      if cardinality(pool) = 0 then raise exception 'no road'; end if;
      seed := seed * 48271 % 2147483647;
      evs[i] := pool[1 + (seed % cardinality(pool))::integer];
    end if;
    near := array(select maps[v::integer] from jsonb_array_elements_text(froms[i]) as e (v) where maps[v::integer] is not null);
    pool := array(select w.id from public.content_run_maps w where w.region = land and w.kind = kinds[i] and w.enabled and (evs[i] is null or evs[i] = any (w.events)) order by w.sort);
    if cardinality(pool) = 0 then raise exception 'no road'; end if;
    if exists (select 1 from unnest(pool) as q (id) where q.id <> all (near)) then
      pool := array(select q.id from unnest(pool) with ordinality as q (id, n) where q.id <> all (near) order by q.n);
    end if;
    seed := seed * 48271 % 2147483647;
    maps[i] := pool[1 + (seed % cardinality(pool))::integer];
    foes := (select p.foes from public.content_run_packs p where p.id = packs[i]);
    nodes := nodes || jsonb_build_array(jsonb_build_object('id', i - 1, 'floor', n_floor[i], 'col', n_col[i], 'kind', kinds[i], 'map', maps[i], 'to', n_to[i])
      || case when foes is not null then jsonb_build_object('foes', to_jsonb(foes)) else '{}'::jsonb end
      || case when evs[i] is not null then jsonb_build_object('event', evs[i]) else '{}'::jsonb end);
  end loop;
  return nodes;
end;
$$;

-- 전투에 쓰는 값: plain_rules(내 힘을 곱한 것)에 더 좋은 것들을 넣고, 이 지역의 적만 남긴다. node는 지금 칸(없으면 null)이고 전투의 step은 늘 0이다
create or replace function public.run_rules(pow jsonb, land text, node jsonb)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  r jsonb := public.plain_rules(pow, land);
  gifts jsonb := '[]';
  e public.content_run_gifts%rowtype;
  f record;
  was jsonb; one jsonb; said text;
  a integer; h integer; b integer;
  power integer;
begin
  for e in select * from public.content_run_gifts x where x.enabled order by x.sort loop
    was := r -> 'skills' -> e.skill;
    a := (pow -> coalesce(was ->> 'who', 'me') ->> 'atk')::integer; h := (pow -> coalesce(was ->> 'who', 'me') ->> 'hp')::integer;
    one := e.patch; said := e.text;
    for f in select k.key, k.value from jsonb_each_text(e.patch) k loop
      -- plain_rules가 물건에 힘을 곱하는 것과 같다
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('dmg', 'vs_burn', 'boost') then a
        when f.key in ('heal', 'shield', 'after_heal', 'start_shield', 'break_shield', 'all_shield', 'max_hp') then h end;
      if b is not null then one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100); end if;
      said := replace(replace(said, '{' || f.key || '}', one ->> f.key), '{was.' || f.key || '}', coalesce(was ->> f.key, ''));
    end loop;
    gifts := gifts || jsonb_build_array(jsonb_build_object('id', e.id, 'who', e.who, 'name', e.name, 'text', said, 'skill', e.skill, 'patch', one, 'fine', true));
  end loop;
  if node ? 'foes' then
    select case when node ->> 'kind' = 'elite' then x.elite_power else x.power end into strict power from public.content_run_floors x where x.region = land and x.floor = (node ->> 'floor')::integer;
    power := (power * (100 + greatest(0, coalesce((pow ->> 'might')::integer, 100) - 100) * public.run_setting('follow', 0) / 100) + 50) / 100;
  end if;
  return r || jsonb_build_object('gifts', (r -> 'gifts') || gifts, 'packs', '{}'::jsonb, 'events', '[]'::jsonb,
    'foes', (select jsonb_object_agg(x.key, x.value) from jsonb_each(r -> 'foes') x join public.content_trip_foes t on t.id = x.key where t.region = land),
    'steps', case when power is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('always', jsonb_build_array(node -> 'kind'), 'one_of', '[]'::jsonb, 'early', power)
      -- 그 지역의 자리에 붙는 값(바람 같은 것)
      || coalesce((select x.v - 'always' - 'one_of' - 'early' from (select r -> 'steps' -> (select count(*) from public.content_plain_spots s
        where s.sort < (select min(q.sort) from public.content_plain_spots q where public.plain_region(split_part(q.id, ':', 1)) = land))::integer as v) x), '{}')) end);
end;
$$;

-- 지금 칸(없으면 null)
create or replace function public.run_node(p public.player_runs)
returns jsonb language sql immutable set search_path = ''
as $$ select p.road -> p.at; $$;

-- 고를 수 있는 칸. 전투는 이기고 챙겨야, 쉼터와 보물과 낯선 곳은 언제나 지나갈 수 있다
create or replace function public.run_next(p public.player_runs)
returns integer[] language sql immutable set search_path = ''
as $$
  select case
    when p.status <> 'on' or not (p.stage = 'road' or p.stage = 'in' and public.run_node(p) ->> 'kind' in ('rest', 'chest', 'odd')) then '{}'::integer[]
    when p.at is null then array(select (n.v ->> 'id')::integer from jsonb_array_elements(p.road) as n (v) where n.v ->> 'floor' = '1' order by 1)
    else array(select t.v::integer from jsonb_array_elements_text(public.run_node(p) -> 'to') as t (v) order by 1) end;
$$;

-- 힘과 최대 체력을 맞춘다. 최대 체력이 늘면 그만큼 지금 체력도 는다. fresh면 지금 스텟으로 힘을 다시 본다
create or replace function public.run_fit(p public.player_runs, fresh boolean)
returns public.player_runs language plpgsql stable set search_path = ''
as $$
declare
  r jsonb;
  id text;
  top integer;
  was jsonb;
  more integer;
  fit jsonb := '{}';
begin
  if fresh then p.pow := public.plain_pow(p.player); end if;
  r := public.run_rules(p.pow, p.land, null);
  select coalesce(sum((g -> 'patch' ->> 'max_hp')::integer), 0) into more from jsonb_array_elements(r -> 'gifts') g where g ->> 'skill' is null and g ->> 'id' = any (p.bag);
  foreach id in array array['me'] || p.party loop
    top := (r -> 'heroes' -> id ->> 'hp')::integer + more;
    was := p.hp -> id;
    fit := fit || jsonb_build_object(id, jsonb_build_object('max', top, 'hp',
      case when was is null then top else least(top, greatest(1, (was ->> 'hp')::integer + top - (was ->> 'max')::integer)) end)
      || case when (was ->> 'poison')::integer > 0 then jsonb_build_object('poison', was -> 'poison') else '{}'::jsonb end);
  end loop;
  p.hp := fit;
  return p;
end;
$$;

-- 챙길 것 n개(그 가운데 fine개는 더 좋은 것, 모자라면 보통 것으로). 데려간 사람에게 쓸모없는 것(붙일 불이 없는데 불씨)과 이미 더 좋은 것이 있는 강화는 나오지 않는다
create or replace function public.run_offer(p public.player_runs, n integer, fine integer, pool text)
returns text[] language plpgsql volatile set search_path = ''
as $$
declare
  got text[];
begin
  got := array(select g.id from public.content_run_gifts g where g.enabled and g.id <> all (p.bag) and (g.who is null or g.who = 'me' or g.who = any (p.party))
    and (pool = 'any' or (pool = 'skill') = (g.skill is not null))
    and (not g.patch ? 'burn' or g.skill is not null or exists (select 1 from public.content_trip_skills k where k.burn > 0 and (k.who = 'me' or k.who = any (p.party))))
    and (not g.patch ? 'mark_pct' or exists (select 1 from public.content_trip_skills k where k.mark > 0 and (k.who = 'me' or k.who = any (p.party))))
    order by random() limit least(n, fine));
  return got || array(select g.id from public.content_trip_gifts g where g.enabled and g.id <> all (p.bag) and (g.who is null or g.who = 'me' or g.who = any (p.party))
    and (pool = 'any' or (pool = 'skill') = (g.skill is not null))
    and not exists (select 1 from public.content_run_gifts b where b.base = g.id and (b.id = any (p.bag) or b.id = any (got)))
    and (not g.patch ? 'burn' or g.skill is not null or exists (select 1 from public.content_trip_skills k where k.burn > 0 and (k.who = 'me' or k.who = any (p.party))))
    and (not g.patch ? 'mark_pct' or exists (select 1 from public.content_trip_skills k where k.mark > 0 and (k.who = 'me' or k.who = any (p.party))))
    order by random() limit greatest(0, n - cardinality(got)));
end;
$$;

-- 하나를 챙긴다. 같은 기술의 보통 강화는 빠진다
create or replace function public.run_give(p public.player_runs, gift text)
returns public.player_runs language plpgsql stable set search_path = ''
as $$
begin
  p.bag := array_remove(p.bag, (select g.base from public.content_run_gifts g where g.id = gift)) || gift;
  return public.run_fit(p, false);
end;
$$;

-- 전투를 시작한 모습. 셈은 원정의 것이고, 장치는 시작한 뒤의 기력과 적의 체력만 바꾼다
create or replace function public.run_fight(p public.player_runs, r jsonb, seed bigint, trick text)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  node jsonb := public.run_node(p);
  one jsonb := r || jsonb_build_object('packs', jsonb_build_object(node ->> 'kind', jsonb_build_array(node -> 'foes')));
  talked text[] := array(select t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day());
  s jsonb := public.trip_new(one, p.party, seed, '{}'::jsonb);
  t public.content_run_tricks%rowtype;
begin
  -- 오늘 이야기한 사람은 방패를 얻고 시작한다(여정과 같다)
  s := s || jsonb_build_object('gifts', to_jsonb(p.bag), 'party', (select jsonb_agg(x.v || (p.hp -> (x.v ->> 'id')) || jsonb_build_object('bond', case when x.v ->> 'id' = any (talked) then 1 else 0 end) order by x.n)
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n)));
  s := public.trip_play(one, s, array['w:' || (node ->> 'kind')]) || jsonb_build_object('road', '[]'::jsonb, 'items', p.items);
  if trick is not null then
    select * into strict t from public.content_run_tricks x where x.id = trick;
    s := jsonb_set(jsonb_set(s, '{fight,energy}', to_jsonb((s #>> '{fight,energy}')::integer + t.energy)), '{fight,foes}',
      (select jsonb_agg(x.v || jsonb_build_object('hp', greatest(1, ((x.v ->> 'max')::integer * t.foe_hp + 50) / 100)) order by x.n) from jsonb_array_elements(s #> '{fight,foes}') with ordinality as x (v, n)));
  end if;
  return s;
end;
$$;

-- 여정의 줄(없으면 빈 것). 군주를 이긴 기록과 이야기가 여기에 있다
create or replace function public.run_book(who uuid, land text)
returns public.player_plains language plpgsql stable set search_path = ''
as $$
declare p public.player_plains%rowtype;
begin
  select * into p from public.player_plains x where x.player = who;
  if not found then
    p.player := who; p.party := '{}'; p.cleared := '{}'; p.beaten := '{}';
  end if;
  -- 이야기는 판의 지역 것이 먼저다
  p.region := land;
  return p;
end;
$$;

create or replace function public.run_row(p public.player_runs)
returns jsonb language sql immutable set search_path = ''
as $$ select jsonb_build_object('id', p.fight, 'count', cardinality(p.fight_moves), 'status', p.fight_status, 'state', p.fight_state, 'gains', p.gains); $$;

-- 지금 칸에서 할 일(RunHere)
create or replace function public.run_here(p public.player_runs)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  node jsonb := public.run_node(p);
  w public.content_run_maps%rowtype;
  kind text := node ->> 'kind';
  who text;
  book public.player_plains;
begin
  if node is null or p.status <> 'on' then
    return null;
  end if;
  select * into w from public.content_run_maps x where x.id = node ->> 'map';
  if kind = 'chest' then
    return jsonb_build_object('chests', to_jsonb(w.chests)) || case when cardinality(p.used) > 0 then jsonb_build_object('opened', p.used[1]) else '{}'::jsonb end;
  elsif p.stage <> 'in' then
    return '{}';
  elsif kind in ('fight', 'elite') then
    return jsonb_strip_nulls(jsonb_build_object('trick', w.trick));
  elsif kind = 'odd' then
    who := p.party[1 + (p.seed + p.at) % 2];
    return (select jsonb_build_object('odd', jsonb_build_object('id', e.id, 'who', who, 'say', case when h.tone = 'sida' then e.say_sida else e.say_yo end, 'a', e.a, 'b', e.b))
      from public.content_trip_events e, public.content_trip_heroes h where e.id = node ->> 'event' and h.id = who);
  elsif kind = 'rest' then
    book := public.run_book(p.player, p.land);
    return jsonb_build_object('used', to_jsonb(p.used), 'tales', (select jsonb_object_agg(q.id, (select jsonb_build_object('say', t.say, 'replies', t.replies) from public.content_trip_tales t
        where t.id = public.plain_tale(book, q.id) and not exists (select 1 from public.player_plain_tales d where d.player = p.player and d.who = q.id and d.day = public.plain_day())))
      from unnest(p.party) as q (id)));
  end if;
  return '{}';
end;
$$;

-- 화면에 줄 모습(RunView)
create or replace function public.run_view(p public.player_runs)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('id', p.id, 'step', p.step, 'land', p.land, 'status', p.status, 'stage', p.stage,
    'road', (select jsonb_agg(n.v - 'event' order by n.i) from jsonb_array_elements(p.road) with ordinality as n (v, i)),
    'at', p.at, 'path', to_jsonb(p.path), 'next', to_jsonb(public.run_next(p)), 'party', to_jsonb(p.party), 'hp', p.hp, 'bag', to_jsonb(p.bag), 'items', p.items, 'offer', to_jsonb(p.offer),
    'talked', to_jsonb(array(select distinct t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day() order by 1)),
    'here', public.run_here(p),
    'fight', case when p.status = 'on' and p.stage = 'fight' then jsonb_build_object('run', public.run_row(p)) end,
    'end', case when p.status <> 'on' then jsonb_build_object('ms', p.ms, 'turns', p.turns, 'wins', p.wins, 'gains', p.gains,
      'opened', (select jsonb_build_object('id', g.id, 'name', g.name) from public.content_plain_regions g where g.id = p.opened)) end);
$$;

create or replace function public.run_me()
returns uuid language plpgsql stable set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if public.run_setting('on', 0) < 1 then
    raise exception 'off';
  end if;
  return auth.uid();
end;
$$;

-- 판을 잠가 돌려준다. call은 부름을 알아보는 글자. 이미 적용한 부름이면 p.step이 step보다 하나 크다(부른 쪽은 그때 run_answer만 준다)
create or replace function public.run_enter(run uuid, step integer, call text)
returns public.player_runs language plpgsql volatile set search_path = ''
as $$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
begin
  select * into p from public.player_runs x where x.id = run_enter.run and x.player = me for update;
  if not found then
    raise exception 'no run';
  end if;
  if p.step = run_enter.step + 1 and p.last ->> 'call' = run_enter.call then
    return p;
  end if;
  if p.status <> 'on' then
    raise exception 'run over';
  end if;
  if p.step is distinct from run_enter.step then
    raise exception 'out of step';
  end if;
  return p;
end;
$$;

create or replace function public.run_answer(p public.player_runs)
returns jsonb language sql stable set search_path = ''
as $$ select jsonb_build_object('run', public.run_view(p)) || coalesce(p.last -> 'more', '{}'); $$;

-- 적고 답한다. more는 답에 더하는 것
create or replace function public.run_save(p public.player_runs, call text, more jsonb)
returns jsonb language plpgsql volatile set search_path = ''
as $$
begin
  p.step := p.step + 1;
  p.last := jsonb_build_object('call', call, 'more', coalesce(more, '{}'));
  -- 두 분 넘게 손을 놓은 때는 두 분으로 센다
  p.ms := p.ms + least(120000, greatest(0, floor(extract(epoch from clock_timestamp() - p.updated_at) * 1000)))::bigint;
  p.updated_at := clock_timestamp();
  if p.status <> 'on' then p.ended_at := coalesce(p.ended_at, p.updated_at); end if;
  update public.player_runs x set status = p.status, stage = p.stage, step = p.step, at = p.at, path = p.path, party = p.party, hp = p.hp, pow = p.pow, bag = p.bag, items = p.items, offer = p.offer, used = p.used,
    fight = p.fight, fight_status = p.fight_status, fight_state = p.fight_state, fight_moves = p.fight_moves, wins = p.wins, turns = p.turns, ms = p.ms, gains = p.gains, opened = p.opened, seen = p.seen, last = p.last,
    updated_at = p.updated_at, ended_at = p.ended_at
    where x.id = p.id;
  return public.run_answer(p);
end;
$$;

-- 지금 칸이 그 종류이고 아직 일을 마치지 않았는지
create or replace function public.run_at(p public.player_runs, kinds text[])
returns void language plpgsql immutable set search_path = ''
as $$
begin
  if p.stage <> 'in' or (public.run_node(p) ->> 'kind' = any (kinds)) is not true then
    raise exception 'not now';
  end if;
end;
$$;

-- 4. 화면이 부르는 함수
create or replace function public.run_open()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.player_runs%rowtype;
  book public.player_plains;
  lands jsonb;
  land text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.run_setting('on', 0) < 1 then
    return null;
  end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  -- 하던 판, 없으면 끝 화면을 아직 닫지 않은 마지막 판
  select * into p from public.player_runs x where x.player = me order by (x.status = 'on') desc, x.created_at desc limit 1;
  if p.status = 'quit' or p.seen or p.road is null then p := null; end if;
  book := public.run_book(me, coalesce(p.land, 'plain'));
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'open', public.plain_is_open(book, g.id), 'beaten', book.beaten ? g.id) order by g.sort), '[]'),
      coalesce(p.land, (array_agg(g.id order by g.sort))[1], 'plain')
    into lands, land from public.content_plain_regions g where g.enabled and g.run;
  return jsonb_build_object('run', case when p.id is not null then public.run_view(p) end, 'lands', lands,
    'rules', public.run_rules(coalesce(p.pow, public.plain_pow(me)), land, public.run_node(p)),
    'words', jsonb_build_object('tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h), 'events', '{}'::jsonb, 'tales', '{}'::jsonb,
      'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot || case when x.region = 'plain' then '' else '_' || x.region end as slot, jsonb_agg(x.text order by x.id) as list
          from public.content_trip_lines x join public.content_plain_regions g on g.id = x.region where x.enabled and (g.enabled or g.id = land) group by x.who, x.slot, x.region) y group by y.who) l)),
    'now', public.plain_ms());
end;
$$;

create or replace function public.run_start(companions text[], land text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  two text[] := public.plain_two(companions);
  dice bigint := 1 + floor(random() * 2147483645)::bigint;
begin
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.profiles x where x.id = me and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if not exists (select 1 from public.content_plain_regions g where g.id = run_start.land and g.enabled and g.run) or not public.plain_is_open(public.run_book(me, run_start.land), run_start.land) then
    raise exception 'not open';
  end if;
  insert into public.player_runs (player, land, seed, road, party, items) values (me, run_start.land, dice, public.run_road(run_start.land, dice), two, public.plain_items())
    on conflict (player) where status = 'on' do nothing returning * into p;
  if not found then
    -- 답을 못 받아 다시 부른 것이면 방금 만든 판을 준다
    select * into p from public.player_runs x where x.player = me and x.status = 'on' for update;
    if p.step is distinct from 0 or p.land <> run_start.land or p.party <> two then
      raise exception 'already on';
    end if;
  else
    -- 지난 판은 기록만 남긴다
    update public.player_runs x set road = null, seen = true, fight = null, fight_status = null, fight_state = null, fight_moves = '{}', last = null, offer = '{}' where x.player = me and x.id <> p.id and x.road is not null;
    p := public.run_fit(p, true);
    update public.player_runs x set hp = p.hp, pow = p.pow where x.id = p.id;
  end if;
  return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, null));
end;
$$;

create or replace function public.run_go(run uuid, step integer, node integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := 'go:' || coalesce(run_go.node, -1);
  p public.player_runs := public.run_enter(run_go.run, run_go.step, call);
  answer jsonb;
begin
  if p.step <> run_go.step then
    return public.run_answer(p) || jsonb_build_object('rules', public.run_rules(p.pow, p.land, public.run_node(p)));
  end if;
  if cardinality(public.run_next(p)) = 0 then
    raise exception 'not now';
  end if;
  if (run_go.node = any (public.run_next(p))) is not true then
    raise exception 'bad node';
  end if;
  p.at := run_go.node; p.path := p.path || run_go.node; p.stage := 'in'; p.used := '{}'; p.offer := '{}';
  p := public.run_fit(p, true);
  answer := public.run_save(p, call, null);
  return answer || jsonb_build_object('rules', public.run_rules(p.pow, p.land, public.run_node(p)));
end;
$$;

create or replace function public.run_meet(run uuid, step integer, trick text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := 'meet:' || coalesce(run_meet.trick, '');
  p public.player_runs := public.run_enter(run_meet.run, run_meet.step, call);
begin
  if p.step <> run_meet.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['fight', 'elite', 'boss']);
  if exists (select 1 from public.profiles x where x.id = p.player and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  if run_meet.trick is not null and not exists (select 1 from public.content_run_maps w where w.id = public.run_node(p) ->> 'map' and w.trick = run_meet.trick) then
    raise exception 'bad trick';
  end if;
  p.fight := gen_random_uuid(); p.fight_status := 'on'; p.fight_moves := '{}'; p.stage := 'fight';
  p.fight_state := public.run_fight(p, public.run_rules(p.pow, p.land, public.run_node(p)), 1 + floor(random() * 2147483645)::bigint, run_meet.trick);
  return public.run_save(p, call, null);
end;
$$;

-- after: 이 묶음 앞에 이미 보낸 수. 같은 것을 다시 보내면 한 번만 적용한다(plain_moves와 같다)
create or replace function public.run_moves(fight uuid, after integer, picks text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
  had integer;
  known text[];
  more text[];
  s jsonb;
  kind text;
  npc text;
  book public.player_plains;
begin
  select * into p from public.player_runs x where x.player = me and x.fight = run_moves.fight for update;
  if not found then
    raise exception 'no run';
  end if;
  if after is null or after < 0 or picks is null or array_ndims(picks) is distinct from 1 or cardinality(picks) > 80
    or exists (select 1 from unnest(picks) as q (v) where q.v is null or char_length(q.v) > 48) then
    raise exception 'bad move';
  end if;
  picks := array(select q.v from unnest(picks) with ordinality as q (v, n) order by q.n);
  had := cardinality(p.fight_moves);
  known := p.fight_moves[after + 1:after + cardinality(picks)];
  if after > had or picks[1:cardinality(known)] is distinct from known then
    raise exception 'out of step';
  end if;
  more := picks[cardinality(known) + 1:];
  if cardinality(more) = 0 then
    return jsonb_build_object('row', public.run_row(p), 'run', case when p.fight_status <> 'on' then public.run_view(p) end);
  end if;
  if p.fight_status <> 'on' or p.status <> 'on' then
    raise exception 'run over';
  end if;
  if had + cardinality(more) > 2000 then
    raise exception 'too long';
  end if;
  s := public.trip_play(public.run_rules(p.pow, p.land, public.run_node(p)), p.fight_state, more);
  p.fight_moves := p.fight_moves || more;
  p.fight_state := s;
  if s ->> 'phase' <> 'end' then
    update public.player_runs x set fight_moves = p.fight_moves, fight_state = p.fight_state, updated_at = clock_timestamp(),
      ms = x.ms + least(120000, greatest(0, floor(extract(epoch from clock_timestamp() - x.updated_at) * 1000)))::bigint where x.id = p.id;
    return jsonb_build_object('row', public.run_row(p), 'run', null);
  end if;
  kind := public.run_node(p) ->> 'kind';
  p.turns := p.turns + (s ->> 'turns')::integer;
  p.items := coalesce(s -> 'items', p.items);
  p.hp := (select jsonb_object_agg(h ->> 'id', jsonb_build_object('hp', h -> 'hp', 'max', h -> 'max') || case when h ? 'poison' then jsonb_build_object('poison', h -> 'poison') else '{}'::jsonb end) from jsonb_array_elements(s -> 'party') h);
  if not (s ->> 'won')::boolean then
    p.fight_status := 'lost'; p.status := 'lost'; p.stage := 'road';
  else
    p.fight_status := 'won';
    p.wins := p.wins + 1;
    if kind = 'boss' then
      p.status := 'won'; p.stage := 'road';
      insert into public.player_plains (player) values (me) on conflict on constraint player_plains_pkey do nothing;
      select * into strict book from public.player_plains x where x.player = me for update;
      if not book.beaten ? p.land then
        p.opened := (select g.id from public.content_plain_regions g where g.needs = p.land and g.enabled order by g.sort limit 1);
      end if;
      update public.player_plains x set beaten = jsonb_build_object(p.land, now()) || x.beaten, cleared = jsonb_build_object(p.land, now()) || x.cleared, lords = x.lords + 1, updated_at = now() where x.player = me;
      foreach npc in array p.party loop
        p.gains := p.gains || jsonb_build_object(npc, public.plain_gain(me, npc));
      end loop;
    else
      p.offer := public.run_offer(p, 3, case when kind = 'elite' then 3 else 0 end, 'any');
      p.stage := case when cardinality(p.offer) > 0 then 'gift' else 'road' end;
    end if;
  end if;
  s := public.run_save(p, 'moves', null);
  return jsonb_build_object('row', public.run_row(p), 'run', s -> 'run');
end;
$$;

create or replace function public.run_take(run uuid, step integer, gift text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := 'take:' || coalesce(run_take.gift, '');
  p public.player_runs := public.run_enter(run_take.run, run_take.step, call);
begin
  if p.step <> run_take.step then
    return public.run_answer(p);
  end if;
  if p.stage <> 'gift' then
    raise exception 'not now';
  end if;
  if (run_take.gift = any (p.offer)) is not true then
    raise exception 'no gift';
  end if;
  p := public.run_give(p, run_take.gift);
  p.offer := '{}'; p.stage := 'road';
  return public.run_save(p, call, null);
end;
$$;

create or replace function public.run_rest(run uuid, step integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_runs := public.run_enter(run_rest.run, run_rest.step, 'rest');
  was jsonb;
begin
  if p.step <> run_rest.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  if 'fire' = any (p.used) then
    raise exception 'not now';
  end if;
  was := p.hp;
  -- 쉬면 독도 없어진다
  p.hp := (select jsonb_object_agg(h.key, jsonb_build_object('max', h.value -> 'max', 'hp',
    least((h.value ->> 'max')::integer, (h.value ->> 'hp')::integer + ((h.value ->> 'max')::integer * public.run_setting('rest', 40) + 50) / 100))) from jsonb_each(p.hp) h);
  p.used := p.used || 'fire'::text;
  return public.run_save(p, 'rest', jsonb_build_object('healed', (select jsonb_object_agg(h.key, (h.value ->> 'hp')::integer - (was -> h.key ->> 'hp')::integer) from jsonb_each(p.hp) h)));
end;
$$;

create or replace function public.run_pack(run uuid, step integer, item text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := 'pack:' || coalesce(run_pack.item, '');
  p public.player_runs := public.run_enter(run_pack.run, run_pack.step, call);
begin
  if p.step <> run_pack.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  if 'pack' = any (p.used) then
    raise exception 'not now';
  end if;
  if not exists (select 1 from public.content_plain_items i where i.id = run_pack.item and i.enabled) then
    raise exception 'no item';
  end if;
  p.items := p.items || jsonb_build_object(run_pack.item, coalesce((p.items ->> run_pack.item)::integer, 0) + 1);
  p.used := p.used || 'pack'::text;
  return public.run_save(p, call, null);
end;
$$;

create or replace function public.run_talk(run uuid, step integer, who text, reply integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := concat_ws(':', 'talk', run_talk.who, run_talk.reply);
  p public.player_runs := public.run_enter(run_talk.run, run_talk.step, call);
  heard text;
  gain integer := 0;
begin
  if p.step <> run_talk.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  if (run_talk.who = any (p.party)) is not true then
    raise exception 'bad party';
  end if;
  if (run_talk.reply in (0, 1)) is not true then
    raise exception 'bad reply';
  end if;
  if not exists (select 1 from public.player_plain_tales t where t.player = p.player and t.who = run_talk.who and t.day = public.plain_day()) then
    heard := public.plain_tale(public.run_book(p.player, p.land), run_talk.who);
    if heard is not null then
      insert into public.player_plain_tales as t (player, tale, who, reply, day) values (p.player, heard, run_talk.who, run_talk.reply, public.plain_day())
        on conflict on constraint player_plain_tales_pkey do update set times = t.times + 1, reply = excluded.reply, day = excluded.day;
      gain := public.plain_gain(p.player, run_talk.who);
    end if;
  end if;
  return public.run_save(p, call, jsonb_build_object('gain', gain));
end;
$$;

create or replace function public.run_swap(run uuid, step integer, companions text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := 'swap:' || coalesce(array_to_string(run_swap.companions, ','), '');
  p public.player_runs := public.run_enter(run_swap.run, run_swap.step, call);
  two text[];
  gone text[];
  came text[];
  was jsonb;
begin
  if p.step <> run_swap.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['rest']);
  two := public.plain_two(run_swap.companions);
  gone := array(select x.id from unnest(p.party) with ordinality as x (id, n) where x.id <> all (two) order by x.n);
  came := array(select x.id from unnest(two) with ordinality as x (id, n) where x.id <> all (p.party) order by x.n);
  was := p.hp;
  p.party := two;
  p.hp := (select jsonb_object_agg(h.key, h.value) from jsonb_each(was) h where h.key = 'me' or h.key = any (two));
  p := public.run_fit(p, false);
  -- 새로 온 사람은 바뀐 사람과 같은 비율의 체력으로 온다(다친 사람을 바꿔 채우지 못한다)
  for i in 1..cardinality(came) loop
    p.hp := jsonb_set(p.hp, array[came[i], 'hp'], to_jsonb(greatest(1, ((p.hp -> came[i] ->> 'max')::integer * (was -> gone[i] ->> 'hp')::integer / (was -> gone[i] ->> 'max')::integer))));
  end loop;
  return public.run_save(p, call, null);
end;
$$;

create or replace function public.run_chest(run uuid, step integer, chest text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := 'chest:' || coalesce(run_chest.chest, '');
  p public.player_runs := public.run_enter(run_chest.run, run_chest.step, call);
  c public.content_run_chests%rowtype;
begin
  if p.step <> run_chest.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['chest']);
  select x.* into c from public.content_run_chests x join public.content_run_maps w on x.id = any (w.chests) where x.id = run_chest.chest and w.id = public.run_node(p) ->> 'map';
  if not found then
    raise exception 'no gift';
  end if;
  p.used := array[c.id];
  p.offer := public.run_offer(p, 3, c.fine, c.pool);
  p.stage := case when cardinality(p.offer) > 0 then 'gift' else 'road' end;
  return public.run_save(p, call, null);
end;
$$;

create or replace function public.run_odd(run uuid, step integer, pick text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  call text := 'odd:' || coalesce(run_odd.pick, '');
  p public.player_runs := public.run_enter(run_odd.run, run_odd.step, call);
  e public.content_trip_events%rowtype;
  hurt text;
  got text;
  n integer;
begin
  if p.step <> run_odd.step then
    return public.run_answer(p);
  end if;
  perform public.run_at(p, array['odd']);
  if (run_odd.pick in ('a', 'b')) is not true then
    raise exception 'bad move';
  end if;
  select * into strict e from public.content_trip_events x where x.id = public.run_node(p) ->> 'event';
  if run_odd.pick = 'a' then
    hurt := (array['me'] || p.party)[1 + floor(random() * 3)::integer];
    n := least((e.hurt * (p.pow -> hurt ->> 'hp')::integer + 50) / 100, (p.hp -> hurt ->> 'hp')::integer - 1);
    p.hp := jsonb_set(p.hp, array[hurt, 'hp'], to_jsonb((p.hp -> hurt ->> 'hp')::integer - n));
    got := (public.run_offer(p, 1, 0, 'any'))[1];
    if got is not null then
      p := public.run_give(p, got);
    end if;
    n := -n;
  else
    n := (e.heal * (p.pow -> 'me' ->> 'hp')::integer + 50) / 100;
    p.hp := (select jsonb_object_agg(h.key, h.value || jsonb_build_object('hp', least((h.value ->> 'max')::integer, (h.value ->> 'hp')::integer + n))) from jsonb_each(p.hp) h);
  end if;
  p.stage := 'road';
  return public.run_save(p, call, jsonb_build_object('odd', jsonb_build_object('who', hurt, 'n', n, 'gift', got, 'text', case when run_odd.pick = 'a' then e.got else e.passed end)));
end;
$$;

-- 어느 때나 그만둔다. 다시 불러도 같다
create or replace function public.run_quit(run uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.run_me();
  p public.player_runs%rowtype;
begin
  select * into p from public.player_runs x where x.id = run_quit.run and x.player = me for update;
  if not found then
    raise exception 'no run';
  end if;
  if p.status <> 'on' then
    return public.run_answer(p);
  end if;
  p.status := 'quit'; p.stage := 'road'; p.seen := true; p.offer := '{}';
  p.fight := null; p.fight_status := null; p.fight_state := null; p.fight_moves := '{}';
  return public.run_save(p, 'quit', null);
end;
$$;

create or replace function public.run_done(run uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := public.run_me();
begin
  update public.player_runs x set seen = true where x.id = run_done.run and x.player = me and x.status <> 'on' and not x.seen;
end;
$$;

do $do$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'run\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end;
$do$;
grant execute on function public.run_open(), public.run_start(text[], text), public.run_go(uuid, integer, integer), public.run_meet(uuid, integer, text), public.run_moves(uuid, integer, text[]),
  public.run_take(uuid, integer, text), public.run_rest(uuid, integer), public.run_pack(uuid, integer, text), public.run_talk(uuid, integer, text, integer), public.run_swap(uuid, integer, text[]),
  public.run_chest(uuid, integer, text), public.run_odd(uuid, integer, text), public.run_quit(uuid), public.run_done(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 3 from public.content_settings s where s.key in ('run.on', 'run.rest', 'run.follow')) as "설정_셋",
  (select count(*) = 8 and count(distinct r.floor) = 8 from public.content_run_floors r where r.region = 'plain') as "평원의_층_여덟",
  (select count(*) = 11 and bool_and(m.id like 'plainrun\_%') and count(distinct m.kind) = 6 from public.content_run_maps m where m.region = 'plain') as "평원의_맵_열하나",
  (select bool_and(e.id is not null and e.region = m.region) and count(*) = 6 from public.content_run_maps m cross join lateral unnest(m.events) as x (id) left join public.content_trip_events e on e.id = x.id where m.region = 'plain') as "이야기_여섯",
  (select bool_and(c.id is not null) from public.content_run_maps m cross join lateral unnest(m.chests) as x (id) left join public.content_run_chests c on c.id = x.id) as "상자가_모두_있음",
  (select bool_and(f.id is not null and f.region = p.region) from public.content_run_packs p cross join lateral unnest(p.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_그_지역_것",
  (select count(*) = 23 and count(g.base) = 14 and bool_and(g.base is null or (b.skill = g.skill and b.who is not distinct from g.who)) from public.content_run_gifts g left join public.content_trip_gifts b on b.id = g.base) as "더_좋은_것_스물셋",
  not exists (select 1 from public.content_run_gifts g join public.content_trip_gifts b on b.id = g.id) as "이름표가_겹치지_않음",
  (select count(*) = 0 from jsonb_array_elements(public.run_rules('{"me":{"atk":200,"hp":200},"barista":{"atk":200,"hp":200},"smith":{"atk":200,"hp":200},"doctor":{"atk":200,"hp":200},"stargazer":{"atk":200,"hp":200},"explorer":{"atk":200,"hp":200},"chef":{"atk":200,"hp":200}}', 'plain', null) -> 'gifts') g where g ->> 'text' ~ '[{}]') as "글에_빈칸_없음",
  (select bool_and(jsonb_array_length(public.run_road('plain', g)) between 15 and 22) from generate_series(1, 30) g) as "지도가_만들어짐",
  (select not public.trip_rules()::text like '%"r\_%' and not public.trip_rules()::text like '%fine%') as "전의_값에는_더_좋은_것_없음",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) and count(*) = 7
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and (c.relname like 'content\_run\_%' or c.relname = 'player_runs')) as "새_표_닫힘",
  (select count(*) = 14 and bool_and(p.prosecdef) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'run\_%' and has_function_privilege('authenticated', p.oid, 'execute')) as "부르는_함수_열넷",
  (select not bool_or(has_function_privilege('anon', p.oid, 'execute')) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'run\_%') as "로그인_없이는_못_부름",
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
