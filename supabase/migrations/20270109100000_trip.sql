-- 동료 원정 평원 시험판(2026-12-26, 사용자 "추천대로"): 규칙, 글, 판 저장, 기록.
-- 하는 일
--   1. 내용 표 아홉(content_trip_*): 사람, 기술, 적, 적 무리, 챙길 것, 길, 낯선 곳, 쉼터 이야기, 한마디. 이름과 값과 글은 모두 여기서 고친다.
--   2. 플레이어 표 셋: player_trips(판, 고른 순서, 지금 모습), player_trip_teams(함께 간 두 사람마다 끝까지 간 횟수와 가장 빠른 차례 수), player_trip_tales(들은 이야기 수)
--   3. 함수: trip_open() 열기, trip_start(두 사람), trip_moves(판, 몇 번째부터, 고른 것들), trip_quit(판)
--      속 함수: trip_setting, trip_rules, trip_words, trip_new, trip_play(규칙. src/game/tripRules.ts와 같은 셈), trip_view
--   4. 설정: trip.on(켜기), trip.daily_max(하루에 새로 떠나는 판 수), trip.energy 등 셈에 쓰는 값
--   5. 친밀도 행동 'trip'(+1, 한 NPC에게 하루 한 번). 선물과 부탁의 하루 합 한도(affinity.extra_*)는 쓰지도 막히지도 않는다.
--      그래서 npc_add_points에서 'walk'처럼 'trip'도 합에서 뺀다(운영의 2026-12-27 정의에서 그 세 곳만 다르다).
-- 규칙
--   - 판의 시작값은 서버가 정한다. 화면은 고른 순서만 보내고, 이겼는지와 기록은 서버가 같은 규칙으로 다시 세어 정한다.
--   - 한 사람의 하고 있는 판은 하나(player_trips_one). 다른 기기에서도 이어 한다.
--   - 골드, 블록, 모험 재화와 기록은 건드리지 않는다.
-- 모든 표는 RLS를 켜고 권한을 거뒀다. 함수로만 읽고 쓴다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 지금 배포된 화면은 새 함수를 부르지 않는다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다. 전체가 한 트랜잭션이다.
-- ⚠ 끄기: update public.content_settings set value = 0 where key = 'trip.on';
-- ⚠ 되돌리기: open-sql/rollback/20270109100000_trip_rollback.sql. 확인만: 20270109100000_trip_check.sql.txt. 숫자 세기: 20270109100000_trip_stats.sql.txt

begin;
set local lock_timeout = '5s';

-- 1. 표
create table if not exists public.content_trip_heroes (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  npc text unique references public.content_npcs (id),
  name text not null check (char_length(name) between 1 and 20),
  tone text not null default 'yo' check (tone in ('yo', 'sida')),
  hp integer not null check (hp between 1 and 500),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint content_trip_heroes_me check ((id = 'me') = (npc is null))
);
create table if not exists public.content_trip_skills (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  who text not null references public.content_trip_heroes (id),
  name text not null check (char_length(name) between 1 and 20),
  cost integer not null check (cost between 0 and 9),
  target text not null check (target in ('foe', 'foes', 'random', 'self', 'ally', 'allies')),
  dmg integer not null default 0 check (dmg between 0 and 200),
  hits integer not null default 1 check (hits between 1 and 9),
  brk integer not null default 0 check (brk between 0 and 9),
  burn integer not null default 0 check (burn between 0 and 50),
  mark integer not null default 0 check (mark in (0, 1)),
  weak integer not null default 0 check (weak between 0 and 9),
  vs_burn integer not null default 0 check (vs_burn between 0 and 100),
  heal integer not null default 0 check (heal between 0 and 200),
  shield integer not null default 0 check (shield between 0 and 200),
  boost integer not null default 0 check (boost between 0 and 100),
  energy integer not null default 0 check (energy between 0 and 9),
  cover integer not null default 0 check (cover in (0, 1)),
  big integer not null default 0 check (big in (0, 1)),
  sort integer not null unique,
  updated_at timestamptz not null default now()
);
comment on table public.content_trip_skills is '동료 원정의 기술. brk 끊기에 더하는 점수, burn 불, mark 틈, weak 힘 빠지는 차례 수, vs_burn 불붙은 적에게 더하는 피해, boost 다음 피해, energy 돌려받는 기력, cover 대신 맞기, big 쓸 때 큰 그림';
create table if not exists public.content_trip_foes (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  name text not null check (char_length(name) between 1 and 20),
  hp integer not null check (hp between 1 and 5000),
  starts integer not null default 2 check (starts between 1 and 9),
  moves jsonb not null check (jsonb_typeof(moves) = 'array' and jsonb_array_length(moves) between 1 and 9),
  updated_at timestamptz not null default now()
);
comment on column public.content_trip_foes.starts is '싸움을 시작할 때 moves의 앞에서 몇 개 가운데 하나로 시작하는지';
comment on column public.content_trip_foes.moves is 't: hit 한 사람, big 큰 공격(brk 끊기 점수), all 모두, guard 방패(shield), up 힘(n). dmg 피해, hits 번';
create table if not exists public.content_trip_packs (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  kind text not null check (kind in ('easy', 'mid', 'hard', 'elite', 'boss')),
  foes text[] not null check (cardinality(foes) between 1 and 3),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.content_trip_gifts (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  who text references public.content_trip_heroes (id),
  name text not null check (char_length(name) between 1 and 30),
  text text not null check (char_length(text) between 1 and 60),
  skill text references public.content_trip_skills (id),
  patch jsonb not null check (jsonb_typeof(patch) = 'object'),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on column public.content_trip_gifts.patch is 'skill이 있으면 그 기술의 값을 이 값으로 바꾼다(cost, dmg, hits, burn, heal, shield, boost, to). 없으면 모두에게 드는 힘: dmg, burn, first_energy, start_shield, after_heal, mark_pct, break_energy, break_shield, all_shield, max_hp';
create table if not exists public.content_trip_steps (
  step integer primary key check (step between 0 and 30),
  always text[] not null check (cardinality(always) >= 1 and always <@ array['easy', 'mid', 'hard', 'elite', 'boss', 'event', 'rest']),
  one_of text[] not null default '{}' check (one_of <@ array['easy', 'mid', 'hard', 'elite', 'boss', 'event', 'rest']),
  early integer not null default 100 check (early between 10 and 300),
  updated_at timestamptz not null default now()
);
comment on column public.content_trip_steps.early is '이 칸의 적의 체력과 피해(백분율)';
create table if not exists public.content_trip_events (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  say_yo text not null check (char_length(say_yo) between 1 and 80),
  say_sida text not null check (char_length(say_sida) between 1 and 80),
  a text not null check (char_length(a) between 1 and 20),
  b text not null check (char_length(b) between 1 and 20),
  got text not null check (char_length(got) between 1 and 80),
  passed text not null check (char_length(passed) between 1 and 80),
  hurt integer not null default 8 check (hurt between 0 and 100),
  heal integer not null default 4 check (heal between 0 and 100),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.content_trip_tales (
  id text primary key,
  who text not null references public.content_trip_heroes (id),
  seq integer not null check (seq between 1 and 20),
  say text not null check (char_length(say) between 1 and 160),
  replies jsonb not null check (jsonb_typeof(replies) = 'array' and jsonb_array_length(replies) = 2),
  updated_at timestamptz not null default now(),
  constraint content_trip_tales_seq unique (who, seq)
);
comment on column public.content_trip_tales.replies is '두 개: t 내 대답, mood smile이나 fond, a 돌아오는 말';
create table if not exists public.content_trip_lines (
  id text primary key,
  who text not null references public.content_trip_heroes (id),
  slot text not null check (slot in ('cry', 'boss', 'won', 'lost', 'again')),
  text text not null check (char_length(text) between 1 and 80),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on column public.content_trip_lines.slot is 'cry 큰 기술, boss 군주 앞, won 끝까지 갔을 때, lost 돌아설 때, again 같은 판에서 두 번째 쉼터';

create table if not exists public.player_trips (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references public.profiles (id) on delete cascade,
  party text[] not null check (cardinality(party) = 2),
  seed bigint not null check (seed between 1 and 2147483646),
  tales jsonb not null,
  moves text[] not null default '{}',
  state jsonb not null,
  status text not null default 'on' check (status in ('on', 'won', 'lost', 'quit')),
  step integer not null default 0,
  turns integer not null default 0,
  gains jsonb not null default '{}',
  play_ms bigint not null default 0,
  started_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint player_trips_ended check ((status = 'on') = (ended_at is null))
);
create unique index if not exists player_trips_one on public.player_trips (player) where status = 'on';
create index if not exists player_trips_when on public.player_trips (player, started_at);
comment on column public.player_trips.play_ms is '고른 것을 보낸 사이의 시간을 더한 값(한 번에 2분까지만 센다)';
create table if not exists public.player_trip_teams (
  player uuid not null references public.profiles (id) on delete cascade,
  a text not null references public.content_trip_heroes (id),
  b text not null references public.content_trip_heroes (id),
  clears integer not null default 0,
  best_turns integer not null,
  updated_at timestamptz not null default now(),
  primary key (player, a, b)
);
create table if not exists public.player_trip_tales (
  player uuid not null references public.profiles (id) on delete cascade,
  who text not null references public.content_trip_heroes (id),
  heard integer not null default 0 check (heard >= 0),
  primary key (player, who)
);

do $do$
declare t text;
begin
  foreach t in array array['content_trip_heroes', 'content_trip_skills', 'content_trip_foes', 'content_trip_packs', 'content_trip_gifts', 'content_trip_steps',
    'content_trip_events', 'content_trip_tales', 'content_trip_lines', 'player_trips', 'player_trip_teams', 'player_trip_tales'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    if t like 'content%' then
      execute format('create or replace trigger content_touch before update on public.%I for each row execute function public.content_touch(%L)', t,
        case when t = 'content_trip_steps' then 'step' else 'id' end);
    end if;
  end loop;
end;
$do$;

-- 2. 설정과 친밀도 행동
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('trip.on', 1, 0, 1, true, '동료 원정 켜기(1)와 끄기(0). 끄면 입구가 나오지 않는다'),
  ('trip.daily_max', 60, 1, 500, true, '하루에 새로 떠날 수 있는 판 수'),
  ('trip.energy', 4, 1, 9, true, '한 차례의 기력'),
  ('trip.mark', 150, 100, 300, true, '틈이 생겼거나 휘청하는 적이 받는 피해(백분율)'),
  ('trip.weak', 65, 10, 100, true, '힘 빠진 적의 피해(백분율)'),
  ('trip.rest', 40, 0, 100, true, '쉼터에서 차는 체력(최대 체력의 백분율)'),
  ('trip.revive', 25, 1, 100, true, '쓰러진 사람이 싸움 뒤 일어날 때의 체력(백분율)'),
  ('trip.bond', 4, 0, 50, true, '쉼터에서 이야기한 사람과 내가 싸움을 시작할 때 얻는 방패')
on conflict (key) do nothing;

alter table public.content_affinity_actions drop constraint if exists content_affinity_actions_action_check;
alter table public.content_affinity_actions add constraint content_affinity_actions_action_check check (action in ('sit', 'gift', 'favor', 'walk', 'trip'));
alter table public.player_affinity_daily drop constraint if exists player_affinity_daily_action_check;
alter table public.player_affinity_daily add constraint player_affinity_daily_action_check check (action in ('sit', 'gift', 'favor', 'walk', 'trip'));
insert into public.content_affinity_actions (action, target, points, preferred_points, npc_daily_times, npc_daily_points, account_daily_times, account_daily_points, enabled, note) values
  ('trip', 'both', 1, null, 1, 1, null, null, true, '동료 원정: 끝까지 다녀오면 함께 간 두 사람에게 +1. 한 NPC에게 하루 한 번. 선물과 부탁의 하루 합 한도와 따로 센다.')
on conflict (action) do nothing;

CREATE OR REPLACE FUNCTION public.npc_add_points(who uuid, target_npc text, act text, pts integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  a public.content_affinity_actions%rowtype;
  npc_kind text := coalesce((select n.kind from public.content_npcs n where n.id = target_npc), 'job');
  extra_npc_max integer := coalesce((select floor(s.value) from public.content_settings s
    where s.key = 'affinity.extra_npc_daily_max' and s.enabled), 2);
  extra_account_max integer := coalesce((select floor(s.value) from public.content_settings s
    where s.key = 'affinity.extra_account_daily_max' and s.enabled), 6);
  cur integer;
  npc_times integer;
  npc_points integer;
  account_times integer;
  account_points integer;
  extra_npc integer;
  extra_account integer;
  gain integer;
begin
  select * into a from public.content_affinity_actions c where c.action = act and c.enabled;
  if not found or (a.target <> 'both' and a.target <> npc_kind) then
    raise exception 'off';
  end if;
  if pts is null or pts < 0 then
    raise exception 'bad points';
  end if;
  -- 이미 이야기한 NPC만(그 줄을 잠근다)
  select f.points into cur from public.npc_affinity f where f.player = who and f.npc = target_npc for update;
  if not found then
    raise exception 'not met';
  end if;
  select
    coalesce(sum(d.times) filter (where d.npc = target_npc and d.action = act), 0),
    coalesce(sum(d.points) filter (where d.npc = target_npc and d.action = act), 0),
    coalesce(sum(d.times) filter (where d.action = act), 0),
    coalesce(sum(d.points) filter (where d.action = act), 0),
    coalesce(sum(d.points) filter (where d.npc = target_npc and d.action not in ('walk', 'trip')), 0),
    coalesce(sum(d.points) filter (where d.action not in ('walk', 'trip')), 0)
  into npc_times, npc_points, account_times, account_points, extra_npc, extra_account
  from public.player_affinity_daily d
  where d.player = who and d.day = today;
  -- 모자라면 줄여 주지 않고 거절한다(설계서 3-9: 재고를 빼지 않고 거절)
  if npc_times + 1 > a.npc_daily_times or npc_points + pts > a.npc_daily_points
    or (a.account_daily_times is not null and account_times + 1 > a.account_daily_times)
    or (a.account_daily_points is not null and account_points + pts > a.account_daily_points)
    -- 같이 다니기와 동료 원정으로 오른 점수는 제 한도(content_affinity_actions 'walk', 'trip')만 본다. 합 한도에 넣으면 그날 선물과 부탁이 거절된다.
    or (act not in ('walk', 'trip') and (extra_npc + pts > extra_npc_max or extra_account + pts > extra_account_max)) then
    raise exception 'limit';
  end if;
  gain := greatest(0, least(pts, public.npc_max_points() - cur));
  if gain > 0 then
    update public.npc_affinity f set points = cur + gain where f.player = who and f.npc = target_npc;
  end if;
  insert into public.player_affinity_daily as d (player, day, npc, action, times, points)
  values (who, today, target_npc, act, 1, gain)
  on conflict on constraint player_affinity_daily_pkey do update set times = d.times + 1, points = d.points + excluded.points;
  -- 30일 지난 기록은 가끔 지운다(제가 정한 것: 스무 번에 한 번, 그 계정 줄만)
  if random() < 0.05 then
    delete from public.player_affinity_daily d where d.player = who and d.day < today - 30;
  end if;
  return gain;
end;
$function$;

-- 3. 내용
insert into public.content_trip_heroes (id, npc, name, tone, hp, sort) values
  ('me', null, '나', 'yo', 44, 0),
  ('barista', 'barista', '매니저님', 'yo', 36, 1),
  ('smith', 'smith', '대장장이', 'sida', 48, 2),
  ('doctor', 'doctor', '의사', 'sida', 34, 3),
  ('stargazer', 'stargazer', '별 관측가', 'yo', 34, 4),
  ('explorer', 'explorer', '탐험가', 'yo', 40, 5),
  ('chef', 'chef', '요리사', 'yo', 40, 6)
on conflict (id) do nothing;

insert into public.content_trip_skills (id, who, name, cost, target, dmg, hits, brk, burn, mark, weak, vs_burn, heal, shield, boost, energy, cover, big, sort) values
  ('cut', 'me', '베기', 1, 'foe', 8, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1),
  ('flurry', 'me', '연달아 베기', 2, 'foe', 5, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2),
  ('stand', 'me', '앞에 서기', 1, 'self', 0, 1, 0, 0, 0, 0, 0, 0, 9, 0, 0, 1, 0, 3),
  ('pour', 'barista', '뜨거운 물', 1, 'foe', 6, 1, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 11),
  ('shot', 'barista', '진한 커피', 1, 'ally', 0, 1, 0, 0, 0, 0, 0, 0, 0, 6, 0, 0, 0, 12),
  ('cup', 'barista', '따뜻한 한 잔', 2, 'ally', 0, 1, 0, 0, 0, 0, 0, 18, 0, 0, 0, 0, 1, 13),
  ('hammer', 'smith', '망치질', 1, 'foe', 7, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 21),
  ('anvil', 'smith', '모루 방패', 2, 'allies', 0, 1, 0, 0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 22),
  ('forge', 'smith', '달군 쇠', 3, 'foe', 20, 1, 2, 0, 0, 0, 10, 0, 0, 0, 0, 0, 1, 23),
  ('point', 'doctor', '약점 짚기', 1, 'foe', 4, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 31),
  ('aid', 'doctor', '응급 처치', 1, 'ally', 0, 1, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 32),
  ('dose', 'doctor', '진정제', 2, 'foe', 9, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 33),
  ('ray', 'stargazer', '별빛', 1, 'foe', 6, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 41),
  ('meteor', 'stargazer', '별똥별', 2, 'random', 5, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 42),
  ('chart', 'stargazer', '별자리 읽기', 0, 'self', 0, 1, 0, 0, 0, 0, 0, 0, 3, 0, 1, 0, 0, 43),
  ('pick', 'explorer', '얼음 도끼', 1, 'foe', 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 51),
  ('gale', 'explorer', '눈보라', 2, 'foes', 5, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 52),
  ('rope', 'explorer', '밧줄 걸기', 2, 'foe', 4, 1, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 53),
  ('pan', 'chef', '무쇠 팬', 1, 'foe', 8, 1, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 61),
  ('flame', 'chef', '센 불', 2, 'foes', 5, 1, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 1, 62),
  ('meal', 'chef', '든든한 한 끼', 2, 'allies', 0, 1, 0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0, 63)
on conflict (id) do nothing;

insert into public.content_trip_foes (id, name, hp, starts, moves) values
  ('rat', '역병 쥐 짐승', 36, 2, '[{"t":"hit","dmg":13,"hits":1},{"t":"hit","dmg":7,"hits":2}]'),
  ('dog', '굶주린 들개', 42, 2, '[{"t":"hit","dmg":17,"hits":1},{"t":"up","n":3},{"t":"hit","dmg":17,"hits":1}]'),
  ('slime', '독 슬라임', 50, 2, '[{"t":"all","dmg":10},{"t":"guard","shield":12},{"t":"all","dmg":11}]'),
  ('archer', '고블린 저격수', 36, 2, '[{"t":"hit","dmg":12,"hits":1},{"t":"big","dmg":28,"brk":3}]'),
  ('spear', '고블린 광전사', 49, 2, '[{"t":"hit","dmg":17,"hits":1},{"t":"hit","dmg":9,"hits":2},{"t":"big","dmg":30,"brk":3}]'),
  ('scarecrow', '허수아비 괴물', 45, 2, '[{"t":"up","n":4},{"t":"hit","dmg":15,"hits":1},{"t":"all","dmg":11}]'),
  ('boar', '쇠엄니 멧돼지', 57, 2, '[{"t":"big","dmg":30,"brk":3},{"t":"hit","dmg":15,"hits":1}]'),
  ('bandit', '해골 가면 산적', 49, 2, '[{"t":"hit","dmg":10,"hits":2},{"t":"guard","shield":12},{"t":"hit","dmg":19,"hits":1}]'),
  ('knight', '검은 기사', 126, 2, '[{"t":"hit","dmg":23,"hits":1},{"t":"guard","shield":16},{"t":"big","dmg":44,"brk":5},{"t":"hit","dmg":13,"hits":2}]'),
  ('chief', '고블린 대족장', 98, 2, '[{"t":"up","n":4},{"t":"hit","dmg":20,"hits":1},{"t":"all","dmg":15},{"t":"big","dmg":40,"brk":4}]'),
  ('minotaur', '미노타우로스 군주', 254, 1, '[{"t":"all","dmg":22},{"t":"hit","dmg":33,"hits":1},{"t":"big","dmg":60,"brk":6},{"t":"up","n":4},{"t":"hit","dmg":19,"hits":2},{"t":"all","dmg":24}]')
on conflict (id) do nothing;

insert into public.content_trip_packs (id, kind, foes, sort) values
  ('easy_1', 'easy', '{rat,dog}', 1), ('easy_2', 'easy', '{slime,rat}', 2), ('easy_3', 'easy', '{archer,dog}', 3),
  ('mid_1', 'mid', '{spear,archer}', 11), ('mid_2', 'mid', '{boar,rat}', 12), ('mid_3', 'mid', '{bandit,slime}', 13), ('mid_4', 'mid', '{scarecrow,dog,rat}', 14),
  ('hard_1', 'hard', '{boar,spear}', 21), ('hard_2', 'hard', '{bandit,archer,dog}', 22), ('hard_3', 'hard', '{scarecrow,spear,rat}', 23),
  ('elite_1', 'elite', '{knight}', 31), ('elite_2', 'elite', '{chief,archer}', 32),
  ('boss_1', 'boss', '{minotaur}', 41)
on conflict (id) do nothing;

insert into public.content_trip_gifts (id, who, name, text, skill, patch, sort) values
  ('whet', null, '숫돌', '때릴 때마다 피해 +1', null, '{"dmg":1}', 1),
  ('lunch', null, '도시락', '싸움이 끝나면 모두 체력 +7', null, '{"after_heal":7}', 2),
  ('pack', null, '큰 배낭', '싸움 첫 차례에 기력 +2', null, '{"first_energy":2}', 3),
  ('boots', null, '두꺼운 외투', '싸움을 시작할 때 모두 방패 5', null, '{"start_shield":5}', 4),
  ('ember', null, '불씨 주머니', '불을 붙일 때 불 +2', null, '{"burn":2}', 5),
  ('lens', null, '돋보기', '틈이 생긴 적에게 피해 2배', null, '{"mark_pct":50}', 6),
  ('bell', null, '작은 종', '큰 공격을 끊으면 기력 +2, 모두 방패 5', null, '{"break_energy":2,"break_shield":5}', 7),
  ('knot', null, '붉은 끈', '셋이 모두 움직인 차례에 모두 방패 3', null, '{"all_shield":3}', 8),
  ('heart', null, '튼튼한 몸', '모두 최대 체력 +8', null, '{"max_hp":8}', 9),
  ('u_flurry', 'me', '연달아 베기 강화', '세 번 → 네 번', 'flurry', '{"hits":4}', 11),
  ('u_stand', 'me', '앞에 서기 강화', '방패 9 → 15', 'stand', '{"shield":15}', 12),
  ('u_shot', 'barista', '진한 커피 강화', '피해 +6 → +10', 'shot', '{"boost":10}', 13),
  ('u_cup', 'barista', '따뜻한 한 잔 강화', '기력 2 → 1, 회복 18 → 22', 'cup', '{"cost":1,"heal":22}', 14),
  ('u_forge', 'smith', '달군 쇠 강화', '기력 3 → 2', 'forge', '{"cost":2}', 15),
  ('u_anvil', 'smith', '모루 방패 강화', '방패 7 → 11', 'anvil', '{"shield":11}', 16),
  ('u_point', 'doctor', '약점 짚기 강화', '기력 1 → 0', 'point', '{"cost":0}', 17),
  ('u_dose', 'doctor', '진정제 강화', '적 모두에게', 'dose', '{"to":"foes"}', 18),
  ('u_meteor', 'stargazer', '별똥별 강화', '네 번 → 다섯 번', 'meteor', '{"hits":5}', 19),
  ('u_ray', 'stargazer', '별빛 강화', '피해 6 → 10', 'ray', '{"dmg":10}', 20),
  ('u_pick', 'explorer', '얼음 도끼 강화', '두 번 → 세 번', 'pick', '{"hits":3}', 21),
  ('u_gale', 'explorer', '눈보라 강화', '피해 5 → 9', 'gale', '{"dmg":9}', 22),
  ('u_flame', 'chef', '센 불 강화', '불 4 → 6', 'flame', '{"burn":6}', 23),
  ('u_meal', 'chef', '든든한 한 끼 강화', '회복 7 → 12', 'meal', '{"heal":12}', 24)
on conflict (id) do nothing;

insert into public.content_trip_steps (step, always, one_of, early) values
  (0, '{easy}', '{}', 75), (1, '{mid}', '{event,mid}', 90), (2, '{mid,event}', '{}', 90), (3, '{elite,mid}', '{}', 100),
  (4, '{rest,event}', '{}', 100), (5, '{hard}', '{elite,event}', 100), (6, '{rest}', '{}', 100), (7, '{boss}', '{}', 100)
on conflict (step) do nothing;

insert into public.content_trip_events (id, say_yo, say_sida, a, b, got, passed, sort) values
  ('well', '오래된 우물이 있어요. 두레박에 뭔가 걸려 있네요.', '오래된 우물입니다. 두레박에 뭔가 걸려 있군요.', '줄을 당긴다', '지나간다', '두레박 안에 챙길 만한 것이 있었다.', '우물가에서 잠깐 숨을 골랐다.', 1),
  ('pillar', '무너진 기둥 아래에 상자가 있어요. 돌이 좀 무거워 보여요.', '무너진 기둥 아래에 상자가 있습니다. 돌이 꽤 무거워 보이는군요.', '돌을 치운다', '지나간다', '돌을 치우고 상자를 꺼냈다.', '기둥 그늘에서 잠깐 쉬었다.', 2),
  ('thorn', '가시덤불 안쪽에 버려진 짐이 보여요.', '가시덤불 안쪽에 버려진 짐이 있습니다.', '헤치고 들어간다', '지나간다', '긁힌 자리는 따갑지만 짐은 멀쩡했다.', '덤불을 돌아 천천히 걸었다.', 3),
  ('brook', '냇물 건너편에 보따리가 걸려 있어요. 물살이 조금 세네요.', '냇물 건너편에 보따리가 걸려 있습니다. 물살이 조금 셉니다.', '물을 건넌다', '지나간다', '옷은 젖었지만 보따리는 마른 채였다.', '냇가에 앉아 땀을 식혔다.', 4),
  ('cart', '바퀴 빠진 수레가 있어요. 짐칸 문이 꽉 끼었네요.', '바퀴 빠진 수레입니다. 짐칸 문이 꽉 끼었군요.', '문을 뜯는다', '지나간다', '문이 떨어지며 손등을 스쳤다. 안쪽에 쓸 만한 것이 있었다.', '수레 옆에서 신발 끈을 고쳐 맸다.', 5),
  ('nest', '저 높은 바위 위에 반짝이는 게 있어요. 새가 물어다 둔 것 같아요.', '저 높은 바위 위에 반짝이는 것이 있습니다. 새가 물어다 둔 모양입니다.', '바위를 오른다', '지나간다', '내려오다 무릎을 찧었지만 손에는 쥐고 있었다.', '바위에 기대어 바람을 쐬었다.', 6)
on conflict (id) do nothing;

insert into public.content_trip_tales (id, who, seq, say, replies) values
  ('barista.1', 'barista', 1, '밖에서 물을 끓이면 조금 늦게 끓어요. 그 시간이 싫지 않더라고요.', '[{"t":"저도 좋아요.","mood":"smile","a":"그럼 한 잔 더 끓일게요. 이번엔 조금 진하게요."},{"t":"향이 여기까지 와요.","mood":"smile","a":"바람이 좋아서 그래요. 자, 뜨거우니까 천천히요."}]'),
  ('barista.2', 'barista', 2, '어릴 때 집이 조용했어요. 밥 먹을 때만 다 같이 앉았거든요. 지금 이 자리가 조금 그래요.', '[{"t":"그래서 음식 이야기를 좋아하는군요.","mood":"smile","a":"들켰네요. 맛 이야기를 하면 다들 가까이 앉잖아요."},{"t":"조금 더 가까이 앉을게요.","mood":"fond","a":"좋아요. 이제 정말 밥상 같네요."}]'),
  ('barista.3', 'barista', 3, '빵을 구워 왔는데 한쪽이 눌렸어요. 버터는 듬뿍 발랐으니까 맛은 괜찮을 거예요.', '[{"t":"눌린 쪽이 더 고소해요.","mood":"smile","a":"정말요? 다음엔 일부러 눌러 볼까요."},{"t":"반씩 나눠 먹어요.","mood":"fond","a":"그러려고 큰 걸로 가져왔어요."}]'),
  ('barista.4', 'barista', 4, '쉬는 날에는 만두를 빚어 봐요. 모양은 아직 제각각인데, 다음에는 처음부터 같이 빚을 사람이 있으면 좋겠어요.', '[{"t":"제가 갈게요.","mood":"fond","a":"약속했어요. 앞치마 하나 더 꺼내 둘게요."},{"t":"제각각이라 고르는 재미가 있겠어요.","mood":"smile","a":"그 말 마음에 들어요. 제일 큰 걸 남겨 둘게요."}]'),
  ('smith.1', 'smith', 1, '날이 조금 상했습니다. 이리 주십시오. 불 앞이니 손볼 수 있습니다.', '[{"t":"부탁할게요.","mood":"smile","a":"맡겨 두십시오. 내일은 더 잘 들 겁니다."},{"t":"손부터 녹이세요.","mood":"smile","a":"그럼 잠깐만 앉아 있겠습니다."}]'),
  ('smith.2', 'smith', 2, '이 망치는 자루를 세 번 갈았습니다. 머리는 처음 것 그대로입니다.', '[{"t":"오래 쓰셨네요.","mood":"smile","a":"기본이 좋으면 오래갑니다. 사람도 그렇지요."},{"t":"들어 봐도 돼요?","mood":"smile","a":"무겁습니다. 두 손으로 받으십시오."}]'),
  ('smith.3', 'smith', 3, '견습에게 불을 맡기고 왔습니다. 처음입니다. 걱정은 하지 않으려 합니다.', '[{"t":"잘하고 있을 거예요.","mood":"smile","a":"그렇겠지요. 손끝이 야무진 아이입니다."},{"t":"그 말을 직접 해 주면 좋아할 거예요.","mood":"smile","a":"돌아가면 해 보겠습니다. 짧게라도요."}]'),
  ('smith.4', 'smith', 4, '대장간은 늘 혼자라 조용한 줄도 몰랐습니다. 함께 걸어 보니 알겠습니다.', '[{"t":"또 같이 와요.","mood":"smile","a":"그러지요. 망치는 늘 챙겨 두겠습니다."},{"t":"든든했어요.","mood":"smile","a":"저도 그랬습니다. 빈말은 하지 않습니다."}]'),
  ('doctor.1', 'doctor', 1, '걸을 때 자주 뒤를 돌아보시더군요. 뒤에 오는 사람을 살피는 습관 같습니다.', '[{"t":"몰랐어요.","mood":"smile","a":"작은 습관은 옆 사람이 먼저 알지요. 좋은 습관입니다."},{"t":"보고 계셨네요.","mood":"smile","a":"사람을 보는 것이 제 버릇입니다. 불편하셨다면 줄이겠습니다."}]'),
  ('doctor.2', 'doctor', 2, '진료실 밖에서 이렇게 오래 앉아 있는 것은 오랜만입니다. 의자가 없으니 오히려 편하군요.', '[{"t":"편해 보여요.","mood":"smile","a":"그렇습니까. 어깨에서 힘이 빠진 모양입니다."},{"t":"담요 덮으세요.","mood":"smile","a":"감사합니다. 반은 그쪽에서 덮으시지요."}]'),
  ('doctor.3', 'doctor', 3, '사람들은 제가 말수가 적은 줄 압니다. 사실은 할 말을 고르는 데 오래 걸릴 뿐입니다.', '[{"t":"천천히 골라도 돼요.","mood":"fond","a":"그 말씀이 고맙습니다. 그럼 조금 더 고르겠습니다."},{"t":"지금은 길게 말하셨어요.","mood":"smile","a":"그렇군요. 불 앞이라 그런 것 같습니다."}]'),
  ('doctor.4', 'doctor', 4, '오늘 걸으면서 세어 보았습니다. 제가 웃은 것이 평소보다 많았습니다.', '[{"t":"저도 세고 있었어요.","mood":"fond","a":"그럼 숫자를 맞춰 보지요. 돌아가는 길에요."},{"t":"내일도 세어 봐요.","mood":"smile","a":"좋습니다. 내일은 더 많을 것 같습니다."}]'),
  ('stargazer.1', 'stargazer', 1, '오늘은 별이 일찍 나왔네요. 저기, 산 위에요.', '[{"t":"이름이 뭐예요?","mood":"smile","a":"모르겠어요. 그래서 그림에는 점만 찍어 두더라고요."},{"t":"같이 볼래요.","mood":"smile","a":"이쪽이 더 잘 보이네요. 앉아요."}]'),
  ('stargazer.2', 'stargazer', 2, '아침에는 약한데, 오늘은 일찍 눈이 떠졌네요. 창밖이 아직 파랬어요.', '[{"t":"설렜어요?","mood":"fond","a":"조금요. 짐을 두 번이나 다시 쌌네요."},{"t":"졸리지 않아요?","mood":"smile","a":"지금은 괜찮네요. 밤이 되면 깨더라고요."}]'),
  ('stargazer.3', 'stargazer', 3, '걸어온 길을 그려 봤어요. 하늘은 많이 비워 뒀네요.', '[{"t":"왜 비워 뒀어요?","mood":"smile","a":"다 채우면 다시 보러 올 까닭이 없어지더라고요."},{"t":"우리도 그렸네요.","mood":"fond","a":"네. 작게 그렸는데, 바로 알아보네요."}]'),
  ('stargazer.4', 'stargazer', 4, '혼자 볼 때는 하늘이 넓어서 외로웠는데, 오늘은 넓어서 좋네요.', '[{"t":"옆에 있을게요.","mood":"fond","a":"그럼 조금 더 오래 보고 싶네요."},{"t":"저도 그래요.","mood":"smile","a":"같은 마음이면 말이 없어도 편하더라고요."}]'),
  ('explorer.1', 'explorer', 1, '지도에 여기를 표시했어요. 이름을 붙여야 하는데, 뭐가 좋을까요?', '[{"t":"우리 자리.","mood":"smile","a":"좋아요! 그렇게 적을게요. 펜으로 썼으니까 못 지우죠."},{"t":"노을 자리.","mood":"smile","a":"딱 맞네요. 이 시간에 다시 와 봐야죠."}]'),
  ('explorer.2', 'explorer', 2, '양말을 두 켤레 챙겼거든요. 하나 줄게요. 젖은 채로 걸으면 금방 지치죠.', '[{"t":"고마워요.","mood":"smile","a":"준비는 넉넉해야죠. 마른 걸로 신어요."},{"t":"역시 꼼꼼하네요.","mood":"smile","a":"빠뜨린 게 있을까 봐 세 번 봤거든요."}]'),
  ('explorer.3', 'explorer', 3, '꼼꼼하게 챙기는 건 사실 겁이 많아서거든요. 다 챙기고 나면 그제야 마음이 가라앉죠.', '[{"t":"그래서 믿음이 가요.","mood":"fond","a":"그렇게 말해 주니까 짐이 가벼워지네요."},{"t":"저도 겁나요.","mood":"smile","a":"그럼 같이 확인하면 되죠. 둘이면 빨라요."}]'),
  ('explorer.4', 'explorer', 4, '예전 지도에는 발자국을 한 줄만 그렸거든요. 이번 지도는 나란히 그렸어요.', '[{"t":"보여 줘요.","mood":"fond","a":"여기요. 조금 비뚤어졌지만 제일 마음에 드는 쪽이죠."},{"t":"다음 길도 그려요.","mood":"smile","a":"빈 종이는 넉넉히 챙겨 왔죠."}]'),
  ('chef.1', 'chef', 1, '재료가 적어도 불이 좋으면 맛이 나는 법이에요. 간 좀 봐 줄래요?', '[{"t":"맛있어요.","mood":"smile","a":"그럴 줄 알았어요. 많이 먹어 봐요."},{"t":"조금 싱거워요.","mood":"smile","a":"솔직해서 좋네요. 소금 한 꼬집만 더 넣어 봐요."}]'),
  ('chef.2', 'chef', 2, '주방에서는 뒤를 볼 틈이 없어요. 오늘은 옆에 누가 있는지 다 보이네요.', '[{"t":"저도 봤어요.","mood":"smile","a":"눈이 마주쳤죠. 그때 팬을 놓칠 뻔했어요."},{"t":"잘 싸우던데요.","mood":"smile","a":"팬은 손목으로 드는 법이에요. 다들 놀라더라고요."}]'),
  ('chef.3', 'chef', 3, '처음 주방을 맡은 날 솥을 통째로 태웠어요. 그 솥은 아직 버리지 않았어요.', '[{"t":"왜요?","mood":"smile","a":"볼 때마다 불을 줄이게 되거든요. 좋은 선생인 법이에요."},{"t":"저라면 숨겼을 거예요.","mood":"smile","a":"저도 처음엔 숨겼어요. 지금은 잘 보이는 데 걸어 뒀어요."}]'),
  ('chef.4', 'chef', 4, '요리책 마지막 장을 비워 뒀는데, 오늘 끓인 걸 적을까 봐요.', '[{"t":"이름은요?","mood":"smile","a":"들판 냄비요. 같이 먹은 사람 이름도 적어 둘게요."},{"t":"더 좋은 게 나올지도 몰라요.","mood":"smile","a":"그럼 한 장 더 붙이면 되죠. 책은 두꺼워지는 법이에요."}]')
on conflict (id) do nothing;

insert into public.content_trip_lines (id, who, slot, text) values
  ('me.cry1', 'me', 'cry', '간다.'), ('me.cry2', 'me', 'cry', '여기서 끝내자.'),
  ('barista.cry1', 'barista', 'cry', '식기 전에 드세요.'), ('barista.cry2', 'barista', 'cry', '한 모금이면 돼요.'),
  ('smith.cry1', 'smith', 'cry', '비켜 서십시오.'), ('smith.cry2', 'smith', 'cry', '쇠는 뜨거울 때 칩니다.'),
  ('doctor.cry1', 'doctor', 'cry', '잠시 쉬게 하겠습니다.'), ('doctor.cry2', 'doctor', 'cry', '이제 힘이 빠질 겁니다.'),
  ('stargazer.cry1', 'stargazer', 'cry', '저 별이 내려오네요.'), ('stargazer.cry2', 'stargazer', 'cry', '하늘을 봐요.'),
  ('explorer.cry1', 'explorer', 'cry', '바람 방향, 좋아요!'), ('explorer.cry2', 'explorer', 'cry', '눈 감아요!'),
  ('chef.cry1', 'chef', 'cry', '불 올려요!'), ('chef.cry2', 'chef', 'cry', '뒤로 한 걸음요.'),
  ('barista.boss', 'barista', 'boss', '저기 있어요. 발밑이 울리네요.'), ('smith.boss', 'smith', 'boss', '저놈입니다. 뿔부터 보십시오.'),
  ('doctor.boss', 'doctor', 'boss', '숨을 고르고 가지요. 서두르지 않아도 됩니다.'), ('stargazer.boss', 'stargazer', 'boss', '구름이 저쪽만 어둡네요.'),
  ('explorer.boss', 'explorer', 'boss', '앞에 있어요. 바람이 이쪽으로 불거든요.'), ('chef.boss', 'chef', 'boss', '크네요. 불을 세게 올려야겠어요.'),
  ('barista.won', 'barista', 'won', '돌아가서 따뜻한 것부터 마셔요.'), ('smith.won', 'smith', 'won', '수고하셨습니다. 날은 제가 갈아 두겠습니다.'),
  ('doctor.won', 'doctor', 'won', '끝까지 왔군요. 오늘은 편히 쉬시지요.'), ('stargazer.won', 'stargazer', 'won', '별이 다 나왔네요. 천천히 돌아가요.'),
  ('explorer.won', 'explorer', 'won', '지도에 끝까지 그렸어요. 우리가요!'), ('chef.won', 'chef', 'won', '배고프죠? 오늘은 많이 차릴게요.'),
  ('barista.lost', 'barista', 'lost', '괜찮아요. 오늘은 여기까지만 해요.'), ('smith.lost', 'smith', 'lost', '물러나는 것도 방법입니다. 다시 오면 됩니다.'),
  ('doctor.lost', 'doctor', 'lost', '말씀은 나중에 하시지요. 기대셔도 됩니다.'), ('stargazer.lost', 'stargazer', 'lost', '길은 외워 뒀어요. 다음에는 더 갈 수 있겠네요.'),
  ('explorer.lost', 'explorer', 'lost', '여기까지 표시해 뒀어요. 다음엔 더 갈 수 있죠.'), ('chef.lost', 'chef', 'lost', '우선 먹고, 자고, 그다음에 생각해 봐요.'),
  ('barista.again', 'barista', 'again', '한 잔 더 드릴까요? 불이 아직 좋아요.'), ('smith.again', 'smith', 'again', '불은 제가 보겠습니다. 쉬십시오.'),
  ('doctor.again', 'doctor', 'again', '잠시 말없이 앉아 있는 것도 좋군요.'), ('stargazer.again', 'stargazer', 'again', '아까보다 하늘이 맑아졌네요.'),
  ('explorer.again', 'explorer', 'again', '짐은 다 확인했어요. 조금만 쉬었다 가죠.'), ('chef.again', 'chef', 'again', '아직 냄비가 따뜻해요. 한 그릇 더 먹어 봐요.')
on conflict (id) do nothing;

-- 4. 규칙과 글 읽기
create or replace function public.trip_setting(name text, fallback integer)
returns integer language sql stable set search_path = ''
as $$
  select coalesce((select floor(s.value)::integer from public.content_settings as s where s.key = 'trip.' || name and s.enabled), fallback);
$$;

-- 셈에 쓰는 값. 화면의 TripRules(src/game/tripRules.ts)와 같은 모양이다
create or replace function public.trip_rules()
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'heroes', (select jsonb_object_agg(h.id, jsonb_build_object('name', h.name, 'hp', h.hp,
        'skills', (select jsonb_agg(k.id order by k.sort) from public.content_trip_skills k where k.who = h.id))) from public.content_trip_heroes h),
    'crew', (select jsonb_agg(h.id order by h.sort) from public.content_trip_heroes h where h.enabled and h.id <> 'me'),
    'skills', (select jsonb_object_agg(k.id, to_jsonb(k) - 'target' - 'sort' - 'updated_at' || jsonb_build_object('to', k.target)) from public.content_trip_skills k),
    'foes', (select jsonb_object_agg(f.id, jsonb_build_object('name', f.name, 'hp', f.hp, 'start', f.starts, 'moves', f.moves)) from public.content_trip_foes f),
    'packs', (select jsonb_object_agg(p.kind, p.list) from (select x.kind, jsonb_agg(to_jsonb(x.foes) order by x.sort) as list from public.content_trip_packs x where x.enabled group by x.kind) p),
    'gifts', (select jsonb_agg(jsonb_build_object('id', g.id, 'who', g.who, 'name', g.name, 'text', g.text, 'skill', g.skill, 'patch', g.patch) order by g.sort) from public.content_trip_gifts g where g.enabled),
    'steps', (select jsonb_agg(jsonb_build_object('always', to_jsonb(t.always), 'one_of', to_jsonb(t.one_of), 'early', t.early) order by t.step) from public.content_trip_steps t),
    'events', (select jsonb_agg(jsonb_build_object('id', e.id, 'hurt', e.hurt, 'heal', e.heal) order by e.sort) from public.content_trip_events e where e.enabled),
    'cfg', jsonb_build_object('energy', public.trip_setting('energy', 4), 'mark', public.trip_setting('mark', 150), 'weak', public.trip_setting('weak', 65),
      'rest', public.trip_setting('rest', 40), 'revive', public.trip_setting('revive', 25), 'bond', public.trip_setting('bond', 4)));
$$;

create or replace function public.trip_words()
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h),
    'events', (select jsonb_object_agg(e.id, jsonb_build_object('yo', e.say_yo, 'sida', e.say_sida, 'a', e.a, 'b', e.b, 'got', e.got, 'passed', e.passed)) from public.content_trip_events e),
    'tales', (select jsonb_object_agg(t.who, t.list) from (select x.who, jsonb_agg(jsonb_build_object('say', x.say, 'replies', x.replies) order by x.seq) as list from public.content_trip_tales x group by x.who) t),
    'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot, jsonb_agg(x.text order by x.id) as list from public.content_trip_lines x where x.enabled group by x.who, x.slot) y group by y.who) l));
$$;

-- 5. 규칙. src/game/tripRules.ts의 tripNew와 같은 셈
create or replace function public.trip_new(r jsonb, party text[], seed bigint, tales jsonb)
returns jsonb language plpgsql immutable set search_path = ''
as $$
declare
  st jsonb;
  opts text[];
  one text;
  extra text[];
  road jsonb := '[]';
begin
  for st in select x.v from jsonb_array_elements(r -> 'steps') with ordinality as x (v, n) order by x.n loop
    opts := array(select jsonb_array_elements_text(st -> 'always'));
    extra := array(select jsonb_array_elements_text(st -> 'one_of'));
    if cardinality(extra) > 0 then
      seed := seed * 48271 % 2147483647;
      one := extra[1 + seed % cardinality(extra)];
      if one <> all (opts) then
        opts := opts || one;
      end if;
    end if;
    road := road || jsonb_build_array(to_jsonb(opts));
  end loop;
  return jsonb_build_object('seed', seed, 'step', 0, 'phase', 'road', 'road', road, 'kinds', '[]'::jsonb,
    'party', (select jsonb_agg(jsonb_build_object('id', h.id, 'hp', r -> 'heroes' -> h.id -> 'hp', 'max', r -> 'heroes' -> h.id -> 'hp',
        'shield', 0, 'boost', 0, 'acted', false, 'bond', 0) order by h.n) from unnest(array['me'] || party) with ordinality as h (id, n)),
    'gifts', '[]'::jsonb, 'fight', null, 'offer', '[]'::jsonb, 'left', 0, 'event', null, 'tales', tales, 'told', '[]'::jsonb,
    'turns', 0, 'breaks', 0, 'best', 0, 'by', 'me', 'won', null);
end;
$$;

-- 고른 것들을 차례로 적용한 모습을 돌려준다. 할 수 없는 것이 하나라도 있으면 'bad move'. src/game/tripRules.ts의 tripPlay와 같은 셈
create or replace function public.trip_play(r jsonb, s jsonb, picks text[])
returns jsonb language plpgsql immutable set search_path = ''
as $$
#variable_conflict use_variable
declare
  -- 판
  seed bigint := (s ->> 'seed')::bigint;
  step integer := (s ->> 'step')::integer;
  phase text := s ->> 'phase';
  kinds text[] := array(select jsonb_array_elements_text(s -> 'kinds'));
  gifts text[] := array(select jsonb_array_elements_text(s -> 'gifts'));
  offer text[] := array(select jsonb_array_elements_text(s -> 'offer'));
  told text[] := array(select jsonb_array_elements_text(s -> 'told'));
  lefts integer := (s ->> 'left')::integer;
  ev_id text := s -> 'event' ->> 'id';
  ev_who text := s -> 'event' ->> 'who';
  turns integer := (s ->> 'turns')::integer;
  breaks integer := (s ->> 'breaks')::integer;
  best integer := (s ->> 'best')::integer;
  best_by text := s ->> 'by';
  won boolean := (s ->> 'won')::boolean;
  -- 우리 셋(1은 나)
  h_id text[]; h_hp integer[]; h_max integer[]; h_sh integer[]; h_bo integer[]; h_act boolean[]; h_bond integer[];
  -- 싸움
  f_kind text := s -> 'fight' ->> 'kind';
  f_turn integer := (s -> 'fight' ->> 'turn')::integer;
  energy integer := (s -> 'fight' ->> 'energy')::integer;
  cover text := s -> 'fight' ->> 'cover';
  e_kind text[]; e_hp integer[]; e_max integer[]; e_sh integer[]; e_burn integer[]; e_mark boolean[]; e_weak integer[]; e_up integer[];
  e_turn integer[]; e_move integer[]; e_dmg integer[]; e_at text[]; e_brk integer[]; e_broken boolean[];
  -- 셈에 쓰는 값
  c_mark integer := (r -> 'cfg' ->> 'mark')::integer;
  c_weak integer := (r -> 'cfg' ->> 'weak')::integer;
  c_bond integer := (r -> 'cfg' ->> 'bond')::integer;
  perks jsonb;
  pick text; w text[]; head text; a text; b text;
  k jsonb; m jsonb; me integer; early integer;
  k_dmg integer; k_hits integer; k_burn integer; k_brk integer; k_vs integer; k_weak integer; k_shield integer; k_heal integer; k_boost integer; k_to text;
  targets integer[]; live integer[]; marked integer[]; friends integer[]; pool text[];
  i integer; j integer; n integer; x integer; p integer; base integer; mark_pct integer; hits integer; block integer;
  starting text; begins boolean; moving boolean; taking text; want integer; fresh boolean := true;
begin
  select array_agg(x.v ->> 'id' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
      array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'boost')::integer order by x.n),
      array_agg((x.v ->> 'acted')::boolean order by x.n), array_agg((x.v ->> 'bond')::integer order by x.n)
    into h_id, h_hp, h_max, h_sh, h_bo, h_act, h_bond
    from jsonb_array_elements(s -> 'party') with ordinality as x (v, n);
  if f_kind is not null then
    select array_agg(x.v ->> 'kind' order by x.n), array_agg((x.v ->> 'hp')::integer order by x.n), array_agg((x.v ->> 'max')::integer order by x.n),
        array_agg((x.v ->> 'shield')::integer order by x.n), array_agg((x.v ->> 'burn')::integer order by x.n), array_agg((x.v ->> 'mark')::boolean order by x.n),
        array_agg((x.v ->> 'weak')::integer order by x.n), array_agg((x.v ->> 'up')::integer order by x.n), array_agg((x.v ->> 'turn')::integer order by x.n),
        array_agg((x.v ->> 'move')::integer order by x.n), array_agg((x.v ->> 'dmg')::integer order by x.n), array_agg(x.v ->> 'at' order by x.n),
        array_agg((x.v ->> 'brk')::integer order by x.n), array_agg((x.v ->> 'broken')::boolean order by x.n)
      into e_kind, e_hp, e_max, e_sh, e_burn, e_mark, e_weak, e_up, e_turn, e_move, e_dmg, e_at, e_brk, e_broken
      from jsonb_array_elements(s -> 'fight' -> 'foes') with ordinality as x (v, n);
  end if;

  foreach pick in array picks loop
    w := string_to_array(pick, ':');
    if pick is null or cardinality(w) not between 1 and 3 then
      raise exception 'bad move';
    end if;
    head := w[1]; a := w[2]; b := w[3];
    starting := null; begins := false; moving := false; taking := null; want := 0;
    if fresh then
      -- 챙긴 것들이 모두에게 주는 힘의 합
      select coalesce(jsonb_object_agg(q.key, q.v), '{}') into perks from (
        select e.key, sum((e.value #>> '{}')::integer) as v from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e
          where g ->> 'skill' is null and g ->> 'id' = any (gifts) group by e.key) q;
      fresh := false;
    end if;

    if head = 'w' and phase = 'road' and a is not null and b is null and (r -> 'steps' -> step) is not null and (s -> 'road' -> step) ? a then
      kinds := kinds || a;
      if a = 'event' then
        phase := 'event';
        seed := seed * 48271 % 2147483647;
        ev_id := r -> 'events' -> (seed % jsonb_array_length(r -> 'events'))::integer ->> 'id';
        seed := seed * 48271 % 2147483647;
        ev_who := h_id[2 + seed % 2];
      elsif a = 'rest' then
        phase := 'rest';
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (r -> 'cfg' ->> 'rest')::integer + 50) / 100);
        end loop;
      else
        if a = 'boss' then
          -- 군주 앞에서 말하는 사람을 고른다(화면만 쓴다)
          seed := seed * 48271 % 2147483647;
        end if;
        starting := a;
      end if;

    elsif head = 'a' and phase = 'fight' and a is not null then
      k := r -> 'skills' -> a;
      me := array_position(h_id, k ->> 'who');
      if k is null or me is null or h_hp[me] <= 0 or h_act[me] then
        raise exception 'bad move';
      end if;
      select k || coalesce(jsonb_object_agg(e.key, e.value order by array_position(gifts, g ->> 'id')), '{}') into k
        from jsonb_array_elements(r -> 'gifts') g, jsonb_each(g -> 'patch') e where g ->> 'skill' = a and g ->> 'id' = any (gifts);
      if (k ->> 'cost')::integer > energy then
        raise exception 'bad move';
      end if;
      k_to := k ->> 'to';
      targets := '{}';
      if k_to = 'foe' then
        if b is null or b !~ '^[0-9]$' or coalesce(e_hp[b::integer + 1], 0) <= 0 then
          raise exception 'bad move';
        end if;
        targets := array[b::integer + 1];
      elsif k_to = 'ally' then
        if b is null or coalesce(h_hp[array_position(h_id, b)], 0) <= 0 then
          raise exception 'bad move';
        end if;
      elsif b is not null then
        raise exception 'bad move';
      end if;
      if k_to = 'foes' then
        targets := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
      end if;
      k_dmg := (k ->> 'dmg')::integer; k_hits := (k ->> 'hits')::integer; k_burn := (k ->> 'burn')::integer; k_brk := (k ->> 'brk')::integer;
      k_vs := (k ->> 'vs_burn')::integer; k_weak := (k ->> 'weak')::integer; k_shield := (k ->> 'shield')::integer; k_heal := (k ->> 'heal')::integer; k_boost := (k ->> 'boost')::integer;
      if k_dmg > 0 then k_dmg := k_dmg + coalesce((perks ->> 'dmg')::integer, 0); end if;
      if k_burn > 0 then k_burn := k_burn + coalesce((perks ->> 'burn')::integer, 0); end if;
      energy := energy + (k ->> 'energy')::integer - (k ->> 'cost')::integer;
      h_act[me] := true;
      if k_dmg > 0 then
        base := k_dmg + h_bo[me];
        h_bo[me] := 0;
        mark_pct := c_mark + coalesce((perks ->> 'mark_pct')::integer, 0);
        marked := '{}';
        hits := case when k_to = 'random' then k_hits else cardinality(targets) * k_hits end;
        for j in 0..hits - 1 loop
          if k_to = 'random' then
            live := array(select g.i from generate_subscripts(e_hp, 1) as g (i) where e_hp[g.i] > 0 order by g.i);
            exit when cardinality(live) = 0;
            seed := seed * 48271 % 2147483647;
            i := live[1 + seed % cardinality(live)];
          else
            i := targets[1 + j / k_hits];
          end if;
          continue when e_hp[i] <= 0;
          n := base + case when e_burn[i] > 0 then k_vs else 0 end;
          if e_mark[i] then
            marked := marked || i;
            n := (n * mark_pct + 50) / 100;
          end if;
          if e_broken[i] then
            n := (n * c_mark + 50) / 100;
          end if;
          block := least(e_sh[i], n);
          e_sh[i] := e_sh[i] - block;
          e_hp[i] := greatest(0, e_hp[i] - (n - block));
          if n - block > best then
            best := n - block;
            best_by := h_id[me];
          end if;
          if e_hp[i] > 0 and e_brk[i] > 0 then
            e_brk[i] := greatest(0, e_brk[i] - 1 - k_brk);
            if e_brk[i] = 0 then
              e_broken[i] := true;
              breaks := breaks + 1;
              energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
              for p in 1..3 loop
                if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
              end loop;
            end if;
          end if;
        end loop;
        foreach i in array marked loop
          e_mark[i] := false;
        end loop;
        foreach i in array targets loop
          continue when e_hp[i] <= 0;
          e_burn[i] := e_burn[i] + k_burn;
          e_mark[i] := e_mark[i] or (k ->> 'mark')::integer = 1;
          e_weak[i] := greatest(e_weak[i], k_weak);
        end loop;
      end if;
      friends := case k_to when 'ally' then array[array_position(h_id, b)] when 'allies' then array[1, 2, 3] else array[me] end;
      foreach p in array friends loop
        continue when h_hp[p] <= 0;
        h_sh[p] := h_sh[p] + k_shield;
        h_hp[p] := least(h_max[p], h_hp[p] + k_heal);
        h_bo[p] := h_bo[p] + k_boost;
      end loop;
      if (k ->> 'cover')::integer = 1 then
        cover := h_id[me];
      end if;
      if (h_act[1] or h_hp[1] <= 0) and (h_act[2] or h_hp[2] <= 0) and (h_act[3] or h_hp[3] <= 0) then
        for p in 1..3 loop
          if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'all_shield')::integer, 0); end if;
        end loop;
      end if;

    elsif pick = 't' and phase = 'fight' then
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        if e_broken[i] then
          null;
        elsif m ->> 't' = 'guard' then
          e_sh[i] := e_sh[i] + coalesce((m ->> 'shield')::integer, 0);
        elsif m ->> 't' = 'up' then
          e_up[i] := e_up[i] + coalesce((m ->> 'n')::integer, 0);
        else
          n := e_dmg[i] + e_up[i];
          if e_weak[i] > 0 then n := (n * c_weak + 50) / 100; end if;
          n := greatest(1, n);
          if m ->> 't' = 'all' then
            friends := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
          else
            x := array_position(h_id, cover);
            if x is null or h_hp[x] <= 0 then x := array_position(h_id, e_at[i]); end if;
            friends := array_fill(x, array[coalesce((m ->> 'hits')::integer, 1)]);
          end if;
          foreach p in array friends loop
            if h_hp[p] <= 0 then
              p := case when h_hp[1] > 0 then 1 when h_hp[2] > 0 then 2 when h_hp[3] > 0 then 3 end;
              exit when p is null;
            end if;
            block := least(h_sh[p], n);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (n - block));
          end loop;
        end if;
        if h_hp[1] <= 0 and h_hp[2] <= 0 and h_hp[3] <= 0 then
          phase := 'end';
          won := false;
          exit;
        end if;
      end loop;
      if phase = 'fight' then
        for i in 1..cardinality(e_hp) loop
          continue when e_hp[i] <= 0;
          e_weak[i] := greatest(0, e_weak[i] - 1);
          e_turn[i] := e_turn[i] + 1;
          if e_burn[i] > 0 then
            e_hp[i] := greatest(0, e_hp[i] - e_burn[i]);
            e_burn[i] := e_burn[i] - 1;
          end if;
        end loop;
        begins := true;
      end if;

    elsif head = 'g' and phase = 'gift' and a is not null and b is null and a = any (offer) then
      taking := a;
      lefts := lefts - 1;
      offer := '{}';
      if lefts > 0 then want := 3; else moving := true; end if;

    elsif head = 'e' and phase = 'event' and b is null and a in ('a', 'b') then
      select e into m from jsonb_array_elements(r -> 'events') e where e ->> 'id' = ev_id;
      if m is null then
        raise exception 'bad move';
      end if;
      if a = 'a' then
        seed := seed * 48271 % 2147483647;
        p := 1 + seed % 3;
        h_hp[p] := h_hp[p] - least((m ->> 'hurt')::integer, h_hp[p] - 1);
        want := 1;
      else
        for p in 1..3 loop
          h_hp[p] := least(h_max[p], h_hp[p] + (m ->> 'heal')::integer);
        end loop;
        moving := true;
      end if;

    elsif head = 'c' and phase = 'rest' and b in ('0', '1') and a = any (h_id[2:3]) then
      p := array_position(h_id, a);
      h_bond[p] := h_bond[p] + 1;
      if a <> all (told) then told := told || a; end if;
      moving := true;

    else
      raise exception 'bad move';
    end if;

    -- 싸움에서 이겼다
    if phase = 'fight' and starting is null and not exists (select 1 from unnest(e_hp) as g (hp) where g.hp > 0) then
      begins := false;
      for p in 1..3 loop
        if h_hp[p] <= 0 then h_hp[p] := (h_max[p] * (r -> 'cfg' ->> 'revive')::integer + 50) / 100; end if;
        h_hp[p] := least(h_max[p], h_hp[p] + coalesce((perks ->> 'after_heal')::integer, 0));
      end loop;
      h_sh := array[0, 0, 0]; h_bo := array[0, 0, 0]; h_act := array[false, false, false];
      if f_kind = 'boss' then
        phase := 'end';
        won := true;
      else
        lefts := case when f_kind = 'elite' then 2 else 1 end;
        want := 3;
      end if;
    end if;

    -- 챙기기와 셋 가운데 고르기(고른 것을 챙긴 뒤 다음 셋, 낯선 곳에서는 하나를 뽑아 바로 챙김)
    for j in 1..2 loop
      if taking is not null then
        gifts := gifts || taking;
        fresh := true;
        select coalesce((g -> 'patch' ->> 'max_hp')::integer, 0) into x from jsonb_array_elements(r -> 'gifts') g where g ->> 'id' = taking and g ->> 'skill' is null;
        for p in 1..3 loop
          h_max[p] := h_max[p] + coalesce(x, 0);
          h_hp[p] := h_hp[p] + coalesce(x, 0);
        end loop;
        taking := null;
      end if;
      if want > 0 then
        pool := array(select g.v ->> 'id' from jsonb_array_elements(r -> 'gifts') with ordinality as g (v, n)
          where g.v ->> 'id' <> all (gifts) and (g.v ->> 'who' is null or g.v ->> 'who' = any (h_id)) order by g.n);
        offer := '{}';
        while cardinality(offer) < want and cardinality(pool) > 0 loop
          seed := seed * 48271 % 2147483647;
          x := 1 + seed % cardinality(pool);
          offer := offer || pool[x];
          pool := pool[:x - 1] || pool[x + 1:];
        end loop;
        want := 0;
        if phase = 'event' then
          taking := offer[1];
          moving := true;
        elsif cardinality(offer) = 0 then
          moving := true;
        else
          phase := 'gift';
          f_kind := null;
        end if;
      end if;
    end loop;

    if starting is not null then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      seed := seed * 48271 % 2147483647;
      e_kind := array(select jsonb_array_elements_text(r -> 'packs' -> starting -> (seed % jsonb_array_length(r -> 'packs' -> starting))::integer));
      phase := 'fight'; f_kind := starting; f_turn := 0; energy := 0; cover := null;
      n := cardinality(e_kind);
      e_hp := '{}'; e_turn := '{}';
      for i in 1..n loop
        e_hp[i] := ((r -> 'foes' -> e_kind[i] ->> 'hp')::integer * early + 50) / 100;
        seed := seed * 48271 % 2147483647;
        e_turn[i] := seed % (r -> 'foes' -> e_kind[i] ->> 'start')::integer;
      end loop;
      e_max := e_hp;
      e_sh := array_fill(0, array[n]); e_burn := e_sh; e_weak := e_sh; e_up := e_sh; e_dmg := e_sh; e_brk := e_sh;
      e_mark := array_fill(false, array[n]); e_broken := e_mark;
      e_move := array_fill(-1, array[n]); e_at := array_fill(null::text, array[n]);
      x := coalesce((perks ->> 'start_shield')::integer, 0);
      h_bo := array[0, 0, 0];
      h_sh := array[x + (h_bond[1] + h_bond[2] + h_bond[3]) * c_bond, x + h_bond[2] * c_bond, x + h_bond[3] * c_bond];
      begins := true;
    end if;

    if begins then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      f_turn := f_turn + 1;
      turns := turns + 1;
      energy := (r -> 'cfg' ->> 'energy')::integer + case when f_turn = 1 then coalesce((perks ->> 'first_energy')::integer, 0) else 0 end;
      cover := null;
      h_act := array[false, false, false];
      if f_turn > 1 then h_sh := array[0, 0, 0]; end if;
      live := array(select g.i from generate_series(1, 3) as g (i) where h_hp[g.i] > 0 order by g.i);
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves';
        if e_move[i] < 0 or m -> e_move[i] ->> 't' <> 'guard' or e_broken[i] then e_sh[i] := 0; end if;
        e_move[i] := e_turn[i] % jsonb_array_length(m);
        m := m -> e_move[i];
        e_dmg[i] := (coalesce((m ->> 'dmg')::integer, 0) * early + 50) / 100;
        e_brk[i] := case when m ->> 't' = 'big' then coalesce((m ->> 'brk')::integer, 0) else 0 end;
        e_broken[i] := false;
        e_at[i] := null;
        if m ->> 't' in ('hit', 'big') then
          seed := seed * 48271 % 2147483647;
          e_at[i] := h_id[live[1 + seed % cardinality(live)]];
        end if;
      end loop;
    end if;

    if moving then
      step := step + 1;
      phase := 'road'; f_kind := null; offer := '{}'; lefts := 0; ev_id := null; ev_who := null;
    end if;
  end loop;

  return s || jsonb_build_object('seed', seed, 'step', step, 'phase', phase, 'kinds', to_jsonb(kinds), 'gifts', to_jsonb(gifts), 'offer', to_jsonb(offer), 'left', lefts,
    'event', case when ev_id is null then null else jsonb_build_object('id', ev_id, 'who', ev_who) end, 'told', to_jsonb(told),
    'turns', turns, 'breaks', breaks, 'best', best, 'by', best_by, 'won', won,
    'party', (select jsonb_agg(jsonb_build_object('id', h_id[g.i], 'hp', h_hp[g.i], 'max', h_max[g.i], 'shield', h_sh[g.i], 'boost', h_bo[g.i], 'acted', h_act[g.i], 'bond', h_bond[g.i]) order by g.i)
      from generate_series(1, 3) as g (i)),
    'fight', case when f_kind is null then null else jsonb_build_object('kind', f_kind, 'turn', f_turn, 'energy', energy, 'cover', cover,
      'foes', (select jsonb_agg(jsonb_build_object('kind', e_kind[g.i], 'hp', e_hp[g.i], 'max', e_max[g.i], 'shield', e_sh[g.i], 'burn', e_burn[g.i], 'mark', e_mark[g.i],
          'weak', e_weak[g.i], 'up', e_up[g.i], 'turn', e_turn[g.i], 'move', e_move[g.i], 'dmg', e_dmg[g.i], 'at', e_at[g.i], 'brk', e_brk[g.i], 'broken', e_broken[g.i]) order by g.i)
        from generate_subscripts(e_hp, 1) as g (i))) end);
end;
$$;

-- 6. 화면이 부르는 함수
create or replace function public.trip_view(t public.player_trips)
returns jsonb language sql immutable set search_path = ''
as $$
  select jsonb_build_object('id', t.id, 'count', cardinality(t.moves), 'status', t.status, 'state', t.state, 'gains', t.gains);
$$;

create or replace function public.trip_open()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  who uuid := auth.uid();
begin
  if who is null then
    raise exception 'not signed in';
  end if;
  if public.trip_setting('on', 0) < 1 then
    return jsonb_build_object('on', false);
  end if;
  return jsonb_build_object('on', true, 'rules', public.trip_rules(), 'words', public.trip_words(),
    'run', (select public.trip_view(t) from public.player_trips t where t.player = who and t.status = 'on'),
    'teams', coalesce((select jsonb_agg(jsonb_build_object('a', m.a, 'b', m.b, 'clears', m.clears, 'best', m.best_turns) order by m.a, m.b) from public.player_trip_teams m where m.player = who), '[]'));
end;
$$;

create or replace function public.trip_start(companions text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  r jsonb;
  two text[];
  seed bigint := 1 + floor(random() * 2147483646)::bigint;
  heard jsonb;
  t public.player_trips%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.trip_setting('on', 0) < 1 then
    raise exception 'off';
  end if;
  -- 두 사람은 늘 같은 차례로 적는다(기록이 갈리지 않게)
  two := array(select h.id from public.content_trip_heroes h where h.enabled and h.id <> 'me' and h.id = any (companions) order by h.sort);
  if cardinality(companions) is distinct from 2 or cardinality(two) <> 2 then
    raise exception 'bad party';
  end if;
  perform 1 from public.profiles p where p.id = me for update;
  if not found then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.player_trips x where x.player = me and x.status = 'on') then
    raise exception 'already on';
  end if;
  if (select count(*) from public.player_trips x where x.player = me
      and x.started_at >= date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul') >= public.trip_setting('daily_max', 60) then
    raise exception 'limit';
  end if;
  r := public.trip_rules();
  select jsonb_object_agg(c.id, coalesce((select l.heard from public.player_trip_tales l where l.player = me and l.who = c.id), 0)) into heard from unnest(two) as c (id);
  insert into public.player_trips (player, party, seed, tales, state) values (me, two, seed, heard, public.trip_new(r, two, seed, heard)) returning * into t;
  return public.trip_view(t);
end;
$$;

-- after: 이 묶음 앞에 이미 보낸 수. 같은 것을 다시 보내면(응답을 못 받았을 때) 한 번만 적용한다
create or replace function public.trip_moves(run uuid, after integer, picks text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  t public.player_trips%rowtype;
  had integer;
  known text[];
  more text[];
  s jsonb;
  npc text;
  pts integer;
  gain integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into t from public.player_trips x where x.id = run and x.player = me for update;
  if not found then
    raise exception 'no run';
  end if;
  if after is null or after < 0 or picks is null or array_ndims(picks) is distinct from 1 or cardinality(picks) > 80
    or exists (select 1 from unnest(picks) as q (v) where q.v is null or char_length(q.v) > 48) then
    raise exception 'bad move';
  end if;
  picks := array(select q.v from unnest(picks) with ordinality as q (v, n) order by q.n);
  had := cardinality(t.moves);
  known := t.moves[after + 1:after + cardinality(picks)];
  if after > had or picks[1:cardinality(known)] is distinct from known then
    raise exception 'out of step';
  end if;
  more := picks[cardinality(known) + 1:];
  if cardinality(more) = 0 then
    return public.trip_view(t);
  end if;
  if t.status <> 'on' then
    raise exception 'run over';
  end if;
  if had + cardinality(more) > 2000 then
    raise exception 'too long';
  end if;
  s := public.trip_play(public.trip_rules(), t.state, more);
  -- 쉼터에서 새로 나눈 이야기
  insert into public.player_trip_tales as l (player, who, heard)
    select me, q.v, 1 from jsonb_array_elements_text(s -> 'told') as q (v) where not (t.state -> 'told') ? q.v
    on conflict on constraint player_trip_tales_pkey do update set heard = l.heard + 1;
  t.moves := t.moves || more;
  t.state := s;
  t.step := (s ->> 'step')::integer;
  t.turns := (s ->> 'turns')::integer;
  t.play_ms := t.play_ms + least(120000, greatest(0, extract(epoch from now() - t.seen_at) * 1000))::bigint;
  t.seen_at := now();
  if s ->> 'phase' = 'end' then
    t.status := case when (s ->> 'won')::boolean then 'won' else 'lost' end;
    t.ended_at := now();
  end if;
  if t.status = 'won' then
    insert into public.player_trip_teams as m (player, a, b, clears, best_turns) values (me, t.party[1], t.party[2], 1, t.turns)
      on conflict on constraint player_trip_teams_pkey do update set clears = m.clears + 1, best_turns = least(m.best_turns, excluded.best_turns), updated_at = now();
    pts := coalesce((select c.points from public.content_affinity_actions c where c.action = 'trip' and c.enabled), 0);
    foreach npc in array t.party loop
      gain := 0;
      if pts > 0 then
        -- 아직 이야기한 적 없는 사람, 오늘 이미 오른 사람, 하루 상한을 채운 사람은 오르지 않는다
        begin
          gain := public.npc_add_points(me, npc, 'trip', pts);
        exception when raise_exception then
          gain := 0;
        end;
      end if;
      t.gains := t.gains || jsonb_build_object(npc, gain);
    end loop;
  end if;
  update public.player_trips x set moves = t.moves, state = t.state, step = t.step, turns = t.turns, play_ms = t.play_ms, seen_at = t.seen_at,
    status = t.status, ended_at = t.ended_at, gains = t.gains where x.id = t.id;
  return public.trip_view(t);
end;
$$;

create or replace function public.trip_quit(run uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  update public.player_trips x set status = 'quit', ended_at = now() where x.id = run and x.player = auth.uid() and x.status = 'on';
  if not found then
    raise exception 'no run';
  end if;
end;
$$;

revoke all on function public.trip_setting(text, integer), public.trip_rules(), public.trip_words(), public.trip_new(jsonb, text[], bigint, jsonb),
  public.trip_play(jsonb, jsonb, text[]), public.trip_view(public.player_trips), public.trip_open(), public.trip_start(text[]),
  public.trip_moves(uuid, integer, text[]), public.trip_quit(uuid) from public, anon, authenticated;
grant execute on function public.trip_open(), public.trip_start(text[]), public.trip_moves(uuid, integer, text[]), public.trip_quit(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 7 and count(*) filter (where h.npc is not null) = 6 from public.content_trip_heroes h) as "사람_일곱",
  (select count(*) = 7 and bool_and(q.n = 3) from (select count(*) as n from public.content_trip_skills k group by k.who) q) as "기술_셋씩",
  (select count(*) = 11 from public.content_trip_foes) as "적_열하나",
  (select bool_and(f.id is not null) and count(distinct p.kind) = 5 from public.content_trip_packs p cross join lateral unnest(p.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_모두_있음",
  (select count(*) = 23 and bool_and((g.skill is null) = (g.who is null)) from public.content_trip_gifts g) as "챙길_것_스물셋",
  (select count(*) = 8 and min(t.step) = 0 and max(t.step) = 7 and bool_or(t.step = 7 and t.always = '{boss}') from public.content_trip_steps t) as "길_여덟_칸",
  (select count(*) = 6 from public.content_trip_events) as "낯선_곳_여섯",
  (select count(*) = 6 and bool_and(q.n = 4 and q.top = 4) from (select count(*) as n, max(t.seq) as top from public.content_trip_tales t group by t.who) q) as "이야기_넷씩",
  (select count(*) = 6 and bool_and(q.n = 5) from (select count(distinct l.slot) as n from public.content_trip_lines l where l.who <> 'me' group by l.who) q) as "한마디_다섯_자리",
  (select count(*) = 8 from public.content_settings s where s.key like 'trip.%') as "설정_여덟",
  (select count(*) = 1 from public.content_affinity_actions c where c.action = 'trip' and c.points = 1 and c.npc_daily_times = 1 and c.npc_daily_points = 1) as "친밀도_행동",
  (select p.prosrc like '%d.npc = target_npc and d.action not in (''walk'', ''trip'')%' and p.prosrc like '%filter (where d.action not in (''walk'', ''trip'')%' from pg_proc p where p.oid = 'public.npc_add_points(uuid,text,text,integer)'::regprocedure) as "원정_받은_날에도_2점_선물",
  (select p.prosrc like '%(act not in (''walk'', ''trip'') and (extra_npc + pts > extra_npc_max or extra_account + pts > extra_account_max))%' from pg_proc p where p.oid = 'public.npc_add_points(uuid,text,text,integer)'::regprocedure) as "선물_상한_찬_날에도_원정",
  (select not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute') from (select 'public.npc_add_points(uuid,text,text,integer)'::text as f) q) as "점수_함수_닫힘",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 12
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and (c.relname like 'content\_trip\_%' or c.relname in ('player_trips', 'player_trip_teams', 'player_trip_tales'))) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.trip_open()', 'public.trip_start(text[])', 'public.trip_moves(uuid,integer,text[])', 'public.trip_quit(uuid)']) f) as "로그인만_부름",
  (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.trip_setting(text,integer)', 'public.trip_rules()', 'public.trip_words()', 'public.trip_new(jsonb,text[],bigint,jsonb)', 'public.trip_play(jsonb,jsonb,text[])', 'public.trip_view(public.player_trips)']) f) as "속_함수_닫힘",
  (select count(*) = 10 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'trip\_%') as "함수_열",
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
