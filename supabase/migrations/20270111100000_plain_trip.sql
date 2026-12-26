-- 평원 여정(2026-12-27, 사용자 "추천대로한다"): 원정의 전투를 맵 위의 무리와 잇는다. 내 힘, 자리마다의 무리, 이어지는 여정, 쉼터, 낯선 곳, 이야기.
-- 하는 일
--   1. 내용 표 셋: content_plain_spots(자리마다 선 무리, 힘, 다시 나오는 시간), content_plain_nooks(낯선 곳마다 어느 이야기인지), content_plain_items(전투에서 쓰는 것의 이름, 개수, 값)
--      있는 표에 칸 더하기: content_trip_tales.hearts, after_lord(들을 수 있는 조건), content_trip_gifts.grow_text(힘이 곱해진 값으로 보일 글)
--   2. 플레이어 표 둘: player_plains(한 사람 한 줄, 여정과 하던 전투), player_plain_tales(들은 이야기와 그날)
--   3. 화면이 부르는 함수: plain_open, plain_leave, plain_meet, plain_moves, plain_rest, plain_take, plain_talk, plain_swap, plain_nook, plain_home
--   4. trip_play: rules의 cfg.plain이 1일 때만 이기면 바로 끝나고 무리의 힘이 막기와 힘 모으기에도 들며, 수 'i:<아이템>[:<사람>]'을 받는다. trip_words: 조건이 붙은 이야기를 뺀다.
--      그래서 지금 배포된 화면이 부르는 trip_* 함수의 답은 전과 같다(src/game/tripRules.ts와 같은 셈, scripts/trip-parity.mjs).
--      plain_open의 packs에는 세기 갈래 grade(weak, calm, hard, danger)가 있다(plain_grade).
--   5. 설정 plain.*, 이야기 열둘
-- 규칙
--   - 내 힘은 profiles의 str, def, agi, luk, max_hp와 가진 무기의 가장 높은 강화 단계에서 나온다(마을 전투 hit_player가 보는 값에 행운을 더함). 마을 전투와 같이 음식은 들지 않는다.
--   - 화면은 어느 자리에 닿았는지와 고른 순서만 보낸다. 맵은 profiles.map으로 본다. 이겼는지, 다시 나오는 때, 체력은 서버가 정한다.
--   - 지면 체력이 차고 아무것도 잃지 않는다. 골드, 경험치, 물건, 모험 기록은 건드리지 않는다. 친밀도는 있는 행동 'trip'과 그 하루 한도를 쓴다.
-- 모든 새 표는 RLS를 켜고 권한을 거뒀다. 함수로만 읽고 쓴다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 지금 배포된 화면은 새 함수를 부르지 않는다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다. 전체가 한 트랜잭션이다.
-- ⚠ 끄기: update public.content_settings set value = 0 where key = 'plain.on';  (0이면 전의 원정 창이 그대로 열린다)
-- ⚠ 되돌리기: open-sql/rollback/20270111100000_plain_trip_rollback.sql. 확인만: 20270111100000_plain_trip_check.sql.txt

begin;
set local lock_timeout = '5s';

-- 1. 표
create table if not exists public.content_plain_spots (
  id text primary key check (id ~ '^(duskfield|goldpath|bramble|beasthill):(field|pass|court):[0-9]{1,2}$'),
  kind text not null check (kind in ('easy', 'mid', 'hard', 'elite', 'boss')),
  foes text[] not null check (cardinality(foes) between 1 and 3),
  power integer not null check (power between 10 and 1000),
  back_s integer not null check (back_s between 10 and 604800),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on table public.content_plain_spots is '평원의 자리마다 선 무리. id는 맵:종류:번호(번호는 맵 자료 spots의 차례), foes의 첫째가 맵에 보인다, power 무리의 체력과 피해(백분율), back_s 이긴 뒤 다시 나오는 시간(초). 줄을 지우지 말고 enabled를 끈다(전투가 줄의 차례를 본다)';
create table if not exists public.content_plain_nooks (
  id text primary key check (id ~ '^(duskfield|goldpath|bramble|beasthill):nook:[0-9]{1,2}$'),
  event text not null references public.content_trip_events (id),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on table public.content_plain_nooks is '평원의 낯선 곳마다 어느 이야기인지(content_trip_events)';
create table if not exists public.content_plain_items (
  id text primary key check (id ~ '^[a-z_]{1,20}$'),
  name text not null check (char_length(name) between 1 and 12),
  n integer not null check (n between 0 and 9),
  heal integer not null default 0 check (heal between 0 and 100),
  energy integer not null default 0 check (energy between 0 and 9),
  sort integer not null unique,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  check ((heal > 0) <> (energy > 0))
);
comment on table public.content_plain_items is '평원의 전투에서 쓰는 것. n 떠날 때와 쉴 때 채워지는 수, heal 고른 한 사람의 최대 체력에서 차는 몫(백분율), energy 더하는 기력. 가방의 물건과는 상관없다';
alter table public.content_trip_tales add column if not exists hearts integer not null default 0 check (hearts between 0 and 4);
alter table public.content_trip_tales add column if not exists after_lord boolean not null default false;
comment on column public.content_trip_tales.hearts is '이 친밀도 단계부터 들을 수 있다(평원). 0보다 크면 전의 원정 창에는 나오지 않는다';
comment on column public.content_trip_tales.after_lord is 'true면 군주를 이긴 뒤에 들을 수 있다(평원). 전의 원정 창에는 나오지 않는다';
alter table public.content_trip_gifts add column if not exists grow_text text check (char_length(grow_text) between 1 and 60);
comment on column public.content_trip_gifts.grow_text is '평원에서 보일 글. {칸 이름}은 patch의 값, {was.칸 이름}은 기술의 처음 값이고 둘 다 내 힘이 곱해진 숫자다. 비어 있으면 text를 쓴다';

create table if not exists public.player_plains (
  player uuid primary key references public.profiles (id) on delete cascade,
  party text[] not null default '{}' check (cardinality(party) in (0, 2)),
  hp jsonb not null default '{}',
  pow jsonb not null default '{}',
  bag text[] not null default '{}',
  items jsonb not null default '{}',
  rest text check (rest in ('goldpath', 'bramble')),
  fresh boolean not null default false,
  offer text[] not null default '{}',
  nooks text[] not null default '{}',
  gone jsonb not null default '{}',
  passed boolean not null default false,
  opened_at timestamptz,
  wins integer not null default 0,
  losses integer not null default 0,
  lords integer not null default 0,
  run uuid,
  run_spot text,
  run_status text check (run_status in ('on', 'won', 'lost')),
  run_state jsonb,
  run_moves text[] not null default '{}',
  run_gains jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint player_plains_run check ((run is null) = (run_status is null) and (run is null) = (run_state is null) and (run is null) = (run_spot is null))
);
alter table public.player_plains add column if not exists items jsonb not null default '{}';
comment on table public.player_plains is '평원 여정. items 남은 아이템의 수, pow 전투에 쓰는 힘(백분율, 전투를 시작할 때 값으로 끝까지 간다), fresh 쉰 뒤 아직 아무 일도 없었는지, run_* 하는 전투나 막 끝난 전투';
create table if not exists public.player_plain_tales (
  player uuid not null references public.profiles (id) on delete cascade,
  tale text not null references public.content_trip_tales (id),
  who text not null references public.content_trip_heroes (id),
  times integer not null default 1 check (times >= 1),
  reply integer not null check (reply in (0, 1)),
  day date not null,
  primary key (player, tale)
);
create index if not exists player_plain_tales_day on public.player_plain_tales (player, day);

do $do$
declare t text;
begin
  foreach t in array array['content_plain_spots', 'content_plain_nooks', 'content_plain_items', 'player_plains', 'player_plain_tales'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    if t like 'content%' then
      execute format('create or replace trigger content_touch before update on public.%I for each row execute function public.content_touch(%L)', t, 'id');
    end if;
  end loop;
end;
$do$;

-- 2. 설정
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('plain.on', 1, 0, 1, true, '평원 여정 켜기(1)와 끄기(0). 0이면 깃발에서 전의 원정 창이 열린다'),
  ('plain.grow', 400, 0, 900, true, '스텟으로 늘어나는 힘의 끝(백분율). 400이면 아무리 높아도 처음의 다섯 배를 넘지 않는다'),
  ('plain.atk_half', 600, 1, 100000, true, '피해가 끝의 절반까지 늘어나는 점수(힘 + 민첩과 행운의 절반 + 무기 강화)'),
  ('plain.hp_half', 900, 1, 100000, true, '체력이 끝의 절반까지 늘어나는 점수(체력 스텟 + 방어 + 민첩과 행운의 절반)'),
  ('plain.gear', 3, 0, 100, true, '가진 무기의 가장 높은 강화 한 단계가 피해에 주는 점수'),
  ('plain.share', 60, 0, 100, true, '동료가 받는 내 늘어난 힘의 몫(백분율)'),
  ('plain.heart', 5, 0, 100, true, '하트 한 단계마다 동료의 힘에 더하는 값(백분율)'),
  ('plain.weak', 210, 100, 1000, true, '내 힘이 무리의 힘의 이 백분율을 넘으면 싸우지 않고 이긴다(들판의 무리만)'),
  ('plain.calm_field', 110, 1, 10000, true, '들판: 내 힘이 무리의 힘의 이 백분율부터 calm(대충 두어도 이김)'),
  ('plain.hard_field', 90, 1, 10000, true, '들판: 이 백분율부터 hard(잘 두면 이김), 아래는 danger'),
  ('plain.calm_pass', 100, 1, 10000, true, '길목의 강적: calm의 경계'),
  ('plain.hard_pass', 70, 1, 10000, true, '길목의 강적: hard의 경계'),
  ('plain.calm_court', 190, 1, 10000, true, '군주: calm의 경계'),
  ('plain.hard_court', 140, 1, 10000, true, '군주: hard의 경계')
on conflict (key) do nothing;

-- 3. 내용
insert into public.content_plain_spots (id, kind, foes, power, back_s, sort) values
  ('duskfield:field:0', 'easy', '{rat}', 55, 300, 1),
  ('duskfield:field:1', 'easy', '{dog}', 60, 300, 2),
  ('duskfield:field:2', 'easy', '{slime,rat}', 60, 300, 3),
  ('duskfield:field:3', 'easy', '{rat,dog}', 60, 300, 4),
  ('duskfield:field:4', 'easy', '{slime,dog}', 65, 300, 5),
  ('duskfield:field:5', 'easy', '{rat,rat}', 55, 300, 6),
  ('duskfield:field:6', 'easy', '{rat}', 50, 300, 7),
  ('duskfield:field:7', 'easy', '{archer,rat}', 65, 300, 8),
  ('duskfield:field:8', 'easy', '{dog,rat}', 60, 300, 9),
  ('duskfield:field:9', 'easy', '{archer,dog}', 65, 300, 10),
  ('goldpath:field:0', 'easy', '{archer,rat}', 75, 300, 11),
  ('goldpath:field:1', 'easy', '{slime,dog}', 75, 300, 12),
  ('goldpath:field:2', 'mid', '{bandit}', 80, 300, 13),
  ('goldpath:field:3', 'mid', '{boar}', 80, 300, 14),
  ('goldpath:field:4', 'mid', '{bandit,dog}', 80, 300, 15),
  ('goldpath:field:5', 'mid', '{spear,rat}', 85, 300, 16),
  ('goldpath:field:6', 'mid', '{boar,rat}', 80, 300, 17),
  ('goldpath:field:7', 'easy', '{dog,dog}', 75, 300, 18),
  ('goldpath:field:8', 'mid', '{spear,archer}', 85, 300, 19),
  ('goldpath:field:9', 'mid', '{bandit,slime}', 85, 300, 20),
  ('goldpath:pass:0', 'elite', '{chief,archer}', 115, 3600, 21),
  ('bramble:field:0', 'mid', '{scarecrow,rat}', 90, 300, 22),
  ('bramble:field:1', 'mid', '{spear,rat}', 85, 300, 23),
  ('bramble:field:2', 'mid', '{boar,slime}', 90, 300, 24),
  ('bramble:field:3', 'mid', '{bandit,archer}', 95, 300, 25),
  ('bramble:field:4', 'mid', '{scarecrow,dog}', 90, 300, 26),
  ('bramble:field:5', 'mid', '{spear,slime}', 95, 300, 27),
  ('bramble:field:6', 'hard', '{boar,spear}', 95, 300, 28),
  ('bramble:field:7', 'hard', '{scarecrow,spear}', 95, 300, 29),
  ('bramble:field:8', 'hard', '{bandit,archer,dog}', 95, 300, 30),
  ('bramble:field:9', 'hard', '{scarecrow,dog,rat}', 95, 300, 31),
  ('bramble:field:10', 'mid', '{slime,slime}', 90, 300, 32),
  ('bramble:pass:0', 'elite', '{knight}', 130, 3600, 33),
  ('beasthill:field:0', 'hard', '{boar,spear}', 110, 300, 34),
  ('beasthill:field:1', 'hard', '{bandit,archer,dog}', 105, 300, 35),
  ('beasthill:field:2', 'hard', '{spear,spear}', 110, 300, 36),
  ('beasthill:field:3', 'hard', '{boar,bandit}', 110, 300, 37),
  ('beasthill:field:4', 'hard', '{scarecrow,spear,rat}', 110, 300, 38),
  ('beasthill:field:5', 'hard', '{boar,boar}', 115, 300, 39),
  ('beasthill:field:6', 'hard', '{bandit,spear}', 115, 300, 40),
  ('beasthill:field:7', 'hard', '{spear,archer,dog}', 110, 300, 41),
  ('beasthill:field:8', 'hard', '{scarecrow,boar}', 115, 300, 42),
  ('beasthill:field:9', 'hard', '{bandit,boar,rat}', 110, 300, 43),
  ('beasthill:court:0', 'boss', '{minotaur}', 112, 10800, 44)
on conflict (id) do nothing;

insert into public.content_plain_items (id, name, n, heal, energy, sort) values
  ('salve', '상처약', 2, 40, 0, 1), ('candy', '기운 사탕', 1, 0, 2, 2)
on conflict (id) do nothing;

insert into public.content_plain_nooks (id, event) values
  ('goldpath:nook:0', 'pillar'), ('bramble:nook:0', 'well'), ('bramble:nook:1', 'thorn')
on conflict (id) do nothing;

update public.content_trip_gifts g set grow_text = v.t from (values
  ('whet', '때릴 때마다 피해 +{dmg}'), ('lunch', '싸움이 끝나면 모두 체력 +{after_heal}'), ('boots', '싸움을 시작할 때 모두 방패 {start_shield}'),
  ('ember', '불을 붙일 때 불 +{burn}'), ('bell', '큰 공격을 끊으면 기력 +{break_energy}, 모두 방패 {break_shield}'),
  ('knot', '셋이 모두 움직인 차례에 모두 방패 {all_shield}'), ('heart', '모두 최대 체력 +{max_hp}'),
  ('u_stand', '방패 {was.shield} → {shield}'), ('u_shot', '피해 +{was.boost} → +{boost}'), ('u_cup', '기력 {was.cost} → {cost}, 회복 {was.heal} → {heal}'),
  ('u_anvil', '방패 {was.shield} → {shield}'), ('u_ray', '피해 {was.dmg} → {dmg}'), ('u_gale', '피해 {was.dmg} → {dmg}'),
  ('u_flame', '불 {was.burn} → {burn}'), ('u_meal', '회복 {was.heal} → {heal}')) as v (id, t)
  where g.id = v.id and g.grow_text is null;

insert into public.content_trip_tales (id, who, seq, hearts, after_lord, say, replies) values
  ('barista.5', 'barista', 5, 2, false, '맛있는 걸 먹으면 이건 입맛에 맞으실까, 그 생각이 먼저 나더라고요. 고소한 쪽이 좋아요, 달콤한 쪽이 좋아요?', '[{"t":"고소한 쪽이요.","mood":"fond","a":"저랑 같네요. 괜히 반갑지 않아요?"},{"t":"달콤한 쪽이요.","mood":"smile","a":"저도 두 번째로 좋아해요. 기억해 둘게요."}]'),
  ('barista.6', 'barista', 6, 0, true, '언덕에서 내려올 때는 다리가 풀렸는데, 배가 고프더라고요. 그제야 마음이 놓인 것 같아요.', '[{"t":"저도 배고팠어요.","mood":"smile","a":"그렇죠? 그때 먹은 빵이 제일 맛있었거든요."},{"t":"같이 있어서 괜찮았어요.","mood":"fond","a":"저도요. 돌아보면 늘 옆에 계시더라고요."}]'),
  ('smith.5', 'smith', 5, 2, false, '제 망치 옆에 자리를 하나 비워 두었습니다. 자주 오는 사람이 생기니 그렇게 되더군요.', '[{"t":"제 자리예요?","mood":"smile","a":"그렇습니다. 앉으실 때 불똥만 조심하십시오."},{"t":"고마워요.","mood":"smile","a":"별일 아닙니다. 치워 둔 것뿐입니다."}]'),
  ('smith.6', 'smith', 6, 0, true, '언덕을 다녀온 뒤로 망치 자루를 다시 보았습니다. 금 간 곳이 없었습니다. 잘 버텼습니다.', '[{"t":"자루 이야기예요?","mood":"smile","a":"자루도 그렇고, 사람도 그렇습니다."},{"t":"기본이 좋았네요.","mood":"smile","a":"제 말을 기억하시는군요. 맞습니다."}]'),
  ('doctor.5', 'doctor', 5, 2, false, '걸음이 빨라질 때를 이제 알 것 같습니다. 반가운 것을 보셨을 때더군요.', '[{"t":"그것도 보였어요?","mood":"smile","a":"눈에 들어왔습니다. 일부러 본 것은 아니지요."},{"t":"아까 빨리 걸은 건요?","mood":"fond","a":"제가 앞에 있었지요. 그래서 묻지 않았습니다."}]'),
  ('doctor.6', 'doctor', 6, 0, true, '언덕 위에서는 말이 나오지 않았습니다. 내려와서야 하고 싶던 말이 떠오르더군요.', '[{"t":"무슨 말이었어요?","mood":"fond","a":"곁에 계셔서 다행이었다는 말입니다. 늦었지만 지금 합니다."},{"t":"저도 그랬어요.","mood":"smile","a":"그렇군요. 말이 늦는 사람이 둘이면 편하지요."}]'),
  ('stargazer.5', 'stargazer', 5, 2, false, '그림을 그리다가 손이 멈출 때가 있네요. 같이 봤던 하늘이 생각나서요.', '[{"t":"어떤 하늘이요?","mood":"smile","a":"구름이 조금 있던 날이요. 저는 그날이 좋았네요."},{"t":"저도 생각났어요.","mood":"fond","a":"그럼 같은 걸 그린 셈이네요. 마음이 놓여요."}]'),
  ('stargazer.6', 'stargazer', 6, 0, true, '언덕 꼭대기는 하늘이 가까웠네요. 그때는 볼 틈이 없었는데, 나중에 자꾸 떠오르더라고요.', '[{"t":"그림으로 남겼어요?","mood":"smile","a":"네. 우리가 서 있던 자리부터 그렸네요."},{"t":"무섭지 않았어요?","mood":"smile","a":"조금요. 옆에서 숨소리가 들려서 괜찮았네요."}]'),
  ('explorer.5', 'explorer', 5, 2, false, '메모를 다시 읽어 보니까 날씨 옆에 같이 걸은 사람 이름을 적어 뒀더라고요. 저도 모르게 그랬거든요.', '[{"t":"뭐라고 적었어요?","mood":"fond","a":"맑음, 그리고 이름이요. 둘이 잘 어울리죠."},{"t":"좋은 기록이네요.","mood":"smile","a":"그렇죠? 이런 건 지우지 않거든요."}]'),
  ('explorer.6', 'explorer', 6, 0, true, '언덕 꼭대기까지 선을 이었어요. 선 하나 긋는데 손이 떨리는 건 처음이었거든요.', '[{"t":"잘 그었어요.","mood":"smile","a":"조금 흔들렸어요. 그래서 더 마음에 들죠."},{"t":"저도 떨렸어요.","mood":"fond","a":"둘 다 그랬네요. 옆에 그렇게 적어 둘게요."}]'),
  ('chef.5', 'chef', 5, 2, false, '간을 볼 때는 늘 혼자였는데, 요즘은 숟가락을 두 개 꺼내게 돼요. 이상하죠?', '[{"t":"하나는 제 거예요?","mood":"smile","a":"그럼 누구 거겠어요. 자, 먼저 먹어 봐요."},{"t":"좋은 버릇이네요.","mood":"smile","a":"맛은 둘이 봐야 정확한 법이에요."}]'),
  ('chef.6', 'chef', 6, 0, true, '언덕에 다녀와서 솥을 닦는데 콧노래가 나오더라고요. 큰일을 치르고 나면 손이 가벼워지는 법이에요.', '[{"t":"어떤 노래였어요?","mood":"smile","a":"글쎄요, 닦다 보니 끝나 버렸어요. 솥은 반짝반짝해요."},{"t":"푹 쉬지 그랬어요.","mood":"smile","a":"솥 앞이 제일 편한 자리예요. 걱정 말고 많이 먹어 봐요."}]')
on conflict (id) do nothing;

-- 4. 원정과 함께 쓰는 함수(전의 본문에서 위 4에 적은 곳만 다르다)
create or replace function public.trip_words()
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'tones', (select jsonb_object_agg(h.id, h.tone) from public.content_trip_heroes h),
    'events', (select jsonb_object_agg(e.id, jsonb_build_object('yo', e.say_yo, 'sida', e.say_sida, 'a', e.a, 'b', e.b, 'got', e.got, 'passed', e.passed)) from public.content_trip_events e),
    'tales', (select jsonb_object_agg(t.who, t.list) from (select x.who, jsonb_agg(jsonb_build_object('say', x.say, 'replies', x.replies) order by x.seq) as list from public.content_trip_tales x where x.hearts = 0 and not x.after_lord group by x.who) t),
    'lines', (select jsonb_object_agg(l.who, l.slots) from (select y.who, jsonb_object_agg(y.slot, y.list) as slots
        from (select x.who, x.slot, jsonb_agg(x.text order by x.id) as list from public.content_trip_lines x where x.enabled group by x.who, x.slot) y group by y.who) l));
$$;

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
  -- 평원의 전투(plain_rules): 이기면 바로 끝나고, 무리의 힘이 막기와 힘 모으기에도 든다
  c_plain integer := coalesce((r -> 'cfg' ->> 'plain')::integer, 0);
  -- 평원의 아이템: 남은 수와, 이번 차례에 썼는지
  items jsonb := s -> 'items';
  f_used boolean := coalesce((s -> 'fight' ->> 'used')::boolean, false);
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

    elsif head = 'i' and phase = 'fight' and a is not null then
      select g.v into k from jsonb_array_elements(r -> 'items') as g (v) where g.v ->> 'id' = a;
      if k is null or f_used or coalesce((items ->> a)::integer, 0) <= 0 then
        raise exception 'bad move';
      end if;
      if (k ->> 'heal')::integer > 0 then
        p := array_position(h_id, b);
        if p is null or h_hp[p] <= 0 or h_hp[p] >= h_max[p] then
          raise exception 'bad move';
        end if;
        h_hp[p] := least(h_max[p], h_hp[p] + (h_max[p] * (k ->> 'heal')::integer + 50) / 100);
      elsif b is not null then
        raise exception 'bad move';
      end if;
      energy := energy + (k ->> 'energy')::integer;
      items := items || jsonb_build_object(a, (items ->> a)::integer - 1);
      f_used := true;

    elsif pick = 't' and phase = 'fight' then
      early := (r -> 'steps' -> step ->> 'early')::integer;
      for i in 1..cardinality(e_hp) loop
        continue when e_hp[i] <= 0;
        m := r -> 'foes' -> e_kind[i] -> 'moves' -> e_move[i];
        if e_broken[i] then
          null;
        elsif m ->> 't' = 'guard' then
          n := coalesce((m ->> 'shield')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_sh[i] := e_sh[i] + n;
        elsif m ->> 't' = 'up' then
          n := coalesce((m ->> 'n')::integer, 0);
          if c_plain = 1 then n := (n * early + 50) / 100; end if;
          e_up[i] := e_up[i] + n;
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
      if f_kind = 'boss' or c_plain = 1 then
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
      f_used := false;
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
        from generate_subscripts(e_hp, 1) as g (i))) || case when f_used then '{"used": true}'::jsonb else '{}'::jsonb end end)
    || case when items is null then '{}'::jsonb else jsonb_build_object('items', items) end;
end;
$$;

-- 5. 평원의 속 함수
create or replace function public.plain_setting(name text, fallback integer)
returns integer language sql stable set search_path = ''
as $$
  select coalesce((select floor(s.value)::integer from public.content_settings as s where s.key = 'plain.' || name and s.enabled), fallback);
$$;

-- 스텟 → 힘(백분율, 처음은 100). 처음에는 점수대로 늘고 갈수록 덜 는다
create or replace function public.plain_grow(str bigint, def bigint, agi bigint, luk bigint, max_hp bigint, gear integer)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object(
      'atk', 100 + (q.top * q.a / (q.a + public.plain_setting('atk_half', 600)))::integer,
      'hp', 100 + (q.top * q.h / (q.h + public.plain_setting('hp_half', 900)))::integer)
    from (select public.plain_setting('grow', 400)::bigint as top,
      least(1000000000, str) + (least(1000000000, agi) + least(1000000000, luk)) / 2 + coalesce(gear, 0) * public.plain_setting('gear', 3) as a,
      least(1000000000, max_hp - 100) + least(1000000000, def) + (least(1000000000, agi) + least(1000000000, luk)) / 2 as h) q;
$$;

-- 나와 여섯 사람의 힘. 동료는 늘어난 내 힘의 몫에 하트 단계를 더한다. 'might'는 무리와 견주는 내 힘
create or replace function public.plain_pow(who uuid)
returns jsonb language sql stable set search_path = ''
as $$
  with g as (select public.plain_grow(p.str, p.def, p.agi, p.luk, p.max_hp, (select max(x.level) from public.gear x where x.player = p.id)::integer) as v from public.profiles p where p.id = who),
    m as (select (g.v ->> 'atk')::integer as atk, (g.v ->> 'hp')::integer as hp from g)
  select jsonb_build_object('me', jsonb_build_object('atk', m.atk, 'hp', m.hp), 'might', (m.atk + m.hp) / 2)
    || (select jsonb_object_agg(h.id, jsonb_build_object('atk', 100 + (m.atk - 100) * q.share / 100 + q.up, 'hp', 100 + (m.hp - 100) * q.share / 100 + q.up))
      from public.content_trip_heroes h
      cross join lateral (select public.plain_setting('share', 60) as share, public.plain_setting('heart', 5)
        * coalesce((select public.npc_stage(a.points) from public.npc_affinity a where a.player = who and a.npc = h.npc), 0) as up) q
      where h.id <> 'me')
    from m;
$$;

-- 원정의 값(trip_rules)에 힘을 곱한 것. 피해는 atk, 체력과 회복과 방패는 hp. 불은 쌓인 만큼 여러 차례 타므로 늘어난 만큼의 절반만
create or replace function public.plain_rules(pow jsonb)
returns jsonb language plpgsql stable set search_path = ''
as $$
#variable_conflict use_variable
declare
  r jsonb := public.trip_rules();
  skills jsonb := '{}';
  gifts jsonb := '[]';
  e record;
  f record;
  a integer; h integer; b integer;
  one jsonb; was jsonb; said text;
begin
  for e in select x.key, x.value as v from jsonb_each(r -> 'skills') x loop
    a := (pow -> (e.v ->> 'who') ->> 'atk')::integer; h := (pow -> (e.v ->> 'who') ->> 'hp')::integer;
    one := e.v;
    for f in select k.key, k.value from jsonb_each_text(e.v) k where k.key in ('dmg', 'vs_burn', 'boost', 'burn', 'heal', 'shield') loop
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('heal', 'shield') then h else a end;
      one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100);
    end loop;
    skills := skills || jsonb_build_object(e.key, one);
  end loop;
  for e in select x.v, g.grow_text from jsonb_array_elements(r -> 'gifts') with ordinality as x (v, n)
      join public.content_trip_gifts g on g.id = x.v ->> 'id' order by x.n loop
    was := skills -> (e.v ->> 'skill');
    a := (pow -> coalesce(was ->> 'who', 'me') ->> 'atk')::integer; h := (pow -> coalesce(was ->> 'who', 'me') ->> 'hp')::integer;
    one := e.v -> 'patch';
    for f in select k.key, k.value from jsonb_each_text(e.v -> 'patch') k
        where k.key in ('dmg', 'vs_burn', 'boost', 'burn', 'heal', 'shield', 'after_heal', 'start_shield', 'break_shield', 'all_shield', 'max_hp') loop
      b := case when f.key = 'burn' then (100 + a) / 2 when f.key in ('dmg', 'vs_burn', 'boost') then a else h end;
      one := one || jsonb_build_object(f.key, (f.value::integer * b + 50) / 100);
    end loop;
    said := e.grow_text;
    if said is not null then
      for f in select k.key, k.value from jsonb_each_text(one) k loop
        said := replace(replace(said, '{' || f.key || '}', f.value), '{was.' || f.key || '}', coalesce(was ->> f.key, ''));
      end loop;
    end if;
    gifts := gifts || jsonb_build_array(e.v || jsonb_build_object('patch', one, 'text', coalesce(said, e.v ->> 'text')));
  end loop;
  return r || jsonb_build_object('skills', skills, 'gifts', gifts,
    'heroes', (select jsonb_object_agg(x.key, x.value || jsonb_build_object('hp', ((x.value ->> 'hp')::integer * (pow -> x.key ->> 'hp')::integer + 50) / 100)) from jsonb_each(r -> 'heroes') x),
    'cfg', (r -> 'cfg') || jsonb_build_object('plain', 1, 'bond', ((r -> 'cfg' ->> 'bond')::integer * (pow -> 'me' ->> 'hp')::integer + 50) / 100),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'n', i.n, 'heal', i.heal, 'energy', i.energy) order by i.sort) from public.content_plain_items i where i.enabled), '[]'),
    -- 전투의 step은 이 차례(0부터)이고 early가 무리의 힘이다
    'steps', (select jsonb_agg(jsonb_build_object('always', jsonb_build_array(s.kind), 'one_of', '[]'::jsonb, 'early', s.power) order by s.sort) from public.content_plain_spots s));
end;
$$;

-- 자리에서 전투를 시작한 모습. heroes는 사람마다 {hp, max, bond}
create or replace function public.plain_fight(r jsonb, spot text, party text[], seed bigint, heroes jsonb, bag text[])
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  c public.content_plain_spots%rowtype;
  one jsonb;
  s jsonb;
begin
  select * into strict c from public.content_plain_spots x where x.id = plain_fight.spot;
  -- 갈 곳이 그 무리 하나뿐인 길을 만들어 원정의 셈으로 시작한다
  one := r || jsonb_build_object('steps', jsonb_build_array(jsonb_build_object('always', jsonb_build_array(c.kind), 'one_of', '[]'::jsonb, 'early', c.power)),
    'packs', jsonb_build_object(c.kind, jsonb_build_array(to_jsonb(c.foes))));
  s := public.trip_new(one, party, seed, '{}'::jsonb);
  s := s || jsonb_build_object('gifts', to_jsonb(bag),
    'party', (select jsonb_agg(x.v || (heroes -> (x.v ->> 'id')) order by x.n) from jsonb_array_elements(s -> 'party') with ordinality as x (v, n)));
  return public.trip_play(one, s, array['w:' || c.kind])
    || jsonb_build_object('road', '[]'::jsonb, 'step', (select count(*) from public.content_plain_spots x where x.sort < c.sort));
end;
$$;

-- 떠날 때와 쉴 때 채워지는 아이템의 수
create or replace function public.plain_items()
returns jsonb language sql stable set search_path = ''
as $$ select coalesce(jsonb_object_agg(i.id, i.n), '{}') from public.content_plain_items i where i.enabled; $$;

-- 내 힘(might)으로 본 무리의 세기. weak는 바로 이기는 무리(들판만), calm은 대충 두어도, hard는 잘 두면 열에 아홉은 이기는 무리
create or replace function public.plain_grade(might integer, spot text, power integer)
returns text language sql stable set search_path = ''
as $$
  select case
      when q.at = 'field' and might * 100 >= power * public.plain_setting('weak', 210) then 'weak'
      when might * 100 >= power * public.plain_setting('calm_' || q.at, 110) then 'calm'
      when might * 100 >= power * public.plain_setting('hard_' || q.at, 90) then 'hard'
      else 'danger' end
    from (select split_part(spot, ':', 2) as at) q;
$$;

create or replace function public.plain_ms()
returns bigint language sql volatile set search_path = ''
as $$ select floor(extract(epoch from clock_timestamp()) * 1000)::bigint; $$;
create or replace function public.plain_day()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Seoul')::date; $$;

-- 지금 스텟으로 힘과 체력을 맞춘다. 최대 체력이 늘면 그만큼 지금 체력도 는다. 전투 중에는 바꾸지 않는다
create or replace function public.plain_fit(p public.player_plains)
returns public.player_plains language plpgsql stable set search_path = ''
as $$
declare
  r jsonb;
  id text;
  top integer;
  was jsonb;
  more integer;
  fit jsonb := '{}';
begin
  if p.run_status = 'on' then
    return p;
  end if;
  p.pow := public.plain_pow(p.player);
  if cardinality(p.party) = 0 then
    p.hp := '{}';
    return p;
  end if;
  r := public.plain_rules(p.pow);
  select coalesce(sum((g -> 'patch' ->> 'max_hp')::integer), 0) into more from jsonb_array_elements(r -> 'gifts') g where g ->> 'skill' is null and g ->> 'id' = any (p.bag);
  foreach id in array array['me'] || p.party loop
    top := (r -> 'heroes' -> id ->> 'hp')::integer + more;
    was := p.hp -> id;
    fit := fit || jsonb_build_object(id, jsonb_build_object('max', top, 'hp',
      case when was is null then top else least(top, greatest(1, (was ->> 'hp')::integer + top - (was ->> 'max')::integer)) end));
  end loop;
  p.hp := fit;
  return p;
end;
$$;

-- 그 사람이 다음에 할 이야기: 조건에 맞는 것 가운데 아직 못 들은 것, 다 들었으면 가장 덜 들은 것. 원정에서 들은 앞의 이야기는 들은 것으로 본다
create or replace function public.plain_tale(player uuid, who text, opened boolean)
returns text language sql stable set search_path = ''
as $$
  select t.id from public.content_trip_tales t
    left join public.player_plain_tales h on h.player = plain_tale.player and h.tale = t.id
    where t.who = plain_tale.who and (plain_tale.opened or not t.after_lord)
      and t.hearts <= coalesce((select public.npc_stage(a.points) from public.npc_affinity a join public.content_trip_heroes c on c.npc = a.npc where c.id = plain_tale.who and a.player = plain_tale.player), 0)
    order by coalesce(h.times, 0) + case when t.hearts = 0 and not t.after_lord
        and t.seq <= coalesce((select l.heard from public.player_trip_tales l where l.player = plain_tale.player and l.who = plain_tale.who), 0) then 1 else 0 end, h.day nulls first, t.seq
    limit 1;
$$;

create or replace function public.plain_run_view(p public.player_plains)
returns jsonb language sql immutable set search_path = ''
as $$
  select jsonb_build_object('id', p.run, 'count', cardinality(p.run_moves), 'status', p.run_status, 'state', p.run_state, 'gains', p.run_gains);
$$;

-- 화면에 줄 모습(PlainMe). p는 plain_fit을 지난 것
create or replace function public.plain_view(p public.player_plains)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  ms bigint := public.plain_ms();
  talked text[] := array(select distinct t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day());
begin
  return jsonb_build_object('party', to_jsonb(p.party), 'hp', p.hp, 'bag', to_jsonb(p.bag), 'rest', p.rest, 'offer', to_jsonb(p.offer), 'talked', to_jsonb(talked),
    'tale', coalesce((select jsonb_object_agg(q.id, case when q.id = any (talked) then null else
        (select count(*) from public.content_trip_tales t where t.who = q.id and t.seq < (select n.seq from public.content_trip_tales n where n.id = public.plain_tale(p.player, q.id, p.opened_at is not null))) end)
      from unnest(p.party) as q (id)), '{}'),
    'passed', p.passed, 'opened', p.opened_at is not null,
    'gone', coalesce((select jsonb_object_agg(g.key, g.value) from jsonb_each(p.gone) g where (g.value #>> '{}')::bigint > ms), '{}')
      || coalesce((select jsonb_object_agg(n.id, 8640000000000000) from unnest(p.nooks) as n (id)), '{}'),
    'fight', case when p.run_status = 'on' then jsonb_build_object('spot', p.run_spot, 'run', public.plain_run_view(p)) end);
end;
$$;

create or replace function public.plain_offer(p public.player_plains, had text[], n integer)
returns text[] language plpgsql volatile set search_path = ''
as $$
declare
  kept text[] := array(select g.id from unnest(had) with ordinality as x (id, k) join public.content_trip_gifts g on g.id = x.id
    where g.enabled and (g.who is null or g.who = 'me' or g.who = any (p.party)) order by x.k);
begin
  return kept || array(select g.id from public.content_trip_gifts g where g.enabled and (g.who is null or g.who = 'me' or g.who = any (p.party))
    and g.id <> all (p.bag) and g.id <> all (kept) order by random() limit greatest(0, n - cardinality(kept)));
end;
$$;

-- 두 사람을 늘 같은 차례로. 틀리면 'bad party'
create or replace function public.plain_two(companions text[])
returns text[] language plpgsql stable set search_path = ''
as $$
declare
  two text[] := array(select h.id from public.content_trip_heroes h where h.enabled and h.id <> 'me' and h.id = any (companions) order by h.sort);
begin
  if cardinality(companions) is distinct from 2 or cardinality(two) <> 2 then
    raise exception 'bad party';
  end if;
  return two;
end;
$$;

-- 부른 사람의 줄을 잠가 돌려준다(없으면 만든다). at: 있어야 할 맵 가운데 하나. free: 전투 중이면 거절
create or replace function public.plain_enter(at text[], free boolean)
returns public.player_plains language plpgsql volatile set search_path = ''
as $$
declare
  me uuid := auth.uid();
  here text;
  p public.player_plains%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.plain_setting('on', 0) < 1 then
    raise exception 'off';
  end if;
  select x.map into here from public.profiles x where x.id = me;
  if not found then
    raise exception 'no profile';
  end if;
  if (here = any (at)) is not true then
    raise exception 'not here';
  end if;
  insert into public.player_plains (player) values (me) on conflict on constraint player_plains_pkey do nothing;
  select * into strict p from public.player_plains x where x.player = me for update;
  if free and p.run_status = 'on' then
    raise exception 'in fight';
  end if;
  return public.plain_fit(p);
end;
$$;

create or replace function public.plain_save(p public.player_plains)
returns jsonb language plpgsql volatile set search_path = ''
as $$
begin
  p := public.plain_fit(p);
  -- 지난 자리는 적어 둘 까닭이 없다
  p.gone := coalesce((select jsonb_object_agg(g.key, g.value) from jsonb_each(p.gone) g where (g.value #>> '{}')::bigint > public.plain_ms()), '{}');
  update public.player_plains x set party = p.party, hp = p.hp, pow = p.pow, bag = p.bag, items = p.items, rest = p.rest, fresh = p.fresh, offer = p.offer, nooks = p.nooks, gone = p.gone,
    passed = p.passed, opened_at = p.opened_at, wins = p.wins, losses = p.losses, lords = p.lords,
    run = p.run, run_spot = p.run_spot, run_status = p.run_status, run_state = p.run_state, run_moves = p.run_moves, run_gains = p.run_gains, updated_at = now()
    where x.player = p.player;
  return public.plain_view(p);
end;
$$;

-- 친밀도 행동 'trip'으로 오른 점수. 이야기한 적 없는 사람, 오늘 이미 오른 사람, 다 찬 사람은 0
create or replace function public.plain_gain(player uuid, who text)
returns integer language plpgsql volatile set search_path = ''
as $$
declare
  pts integer := coalesce((select c.points from public.content_affinity_actions c where c.action = 'trip' and c.enabled), 0);
begin
  if pts <= 0 then
    return 0;
  end if;
  return public.npc_add_points(plain_gain.player, (select h.npc from public.content_trip_heroes h where h.id = plain_gain.who), 'trip', pts);
exception when raise_exception then
  return 0;
end;
$$;

-- 6. 화면이 부르는 함수
create or replace function public.plain_open()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.player_plains%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.plain_setting('on', 0) < 1 then
    return null;
  end if;
  if not exists (select 1 from public.profiles x where x.id = me) then
    raise exception 'no profile';
  end if;
  select * into p from public.player_plains x where x.player = me;
  if not found then
    p.player := me; p.party := '{}'; p.hp := '{}'; p.pow := '{}'; p.bag := '{}'; p.offer := '{}'; p.nooks := '{}'; p.gone := '{}'; p.passed := false; p.run_moves := '{}'; p.run_gains := '{}';
  end if;
  p := public.plain_fit(p);
  return jsonb_build_object('rules', public.plain_rules(p.pow),
    'words', public.trip_words() || jsonb_build_object('tales', (select jsonb_object_agg(t.who, t.list) from (select x.who, jsonb_agg(jsonb_build_object('say', x.say, 'replies', x.replies) order by x.seq) as list
      from public.content_trip_tales x group by x.who) t)),
    'me', public.plain_view(p),
    'packs', (select jsonb_agg(jsonb_build_object('spot', s.id, 'lead', s.foes[1], 'foes', to_jsonb(s.foes), 'power', s.power,
      'grade', public.plain_grade((p.pow ->> 'might')::integer, s.id, s.power),
      'weak', s.id like '%:field:%' and (p.pow ->> 'might')::integer * 100 >= s.power * public.plain_setting('weak', 210)) order by s.sort) from public.content_plain_spots s where s.enabled),
    'nooks', coalesce((select jsonb_object_agg(n.id, n.event) from public.content_plain_nooks n where n.enabled), '{}'),
    'now', public.plain_ms());
end;
$$;

create or replace function public.plain_leave(companions text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array['plains', 'duskfield'], true);
begin
  p.party := public.plain_two(companions);
  p.items := public.plain_items();
  p.hp := '{}'; p.bag := '{}'; p.offer := '{}'; p.nooks := '{}'; p.rest := null; p.fresh := false;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_home()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array['plains', 'duskfield'], true);
begin
  p.party := '{}'; p.hp := '{}'; p.items := '{}'; p.bag := '{}'; p.offer := '{}'; p.nooks := '{}'; p.rest := null; p.fresh := false;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_meet(spot text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array[split_part(plain_meet.spot, ':', 1)], false);
  c public.content_plain_spots%rowtype;
  r jsonb;
  talked text[];
begin
  if p.run_status = 'on' then
    -- 같은 자리를 다시 부르면(응답을 못 받았을 때) 하던 전투를 돌려준다
    if p.run_spot is distinct from plain_meet.spot then
      raise exception 'in fight';
    end if;
    return jsonb_build_object('won', false, 'run', public.plain_run_view(p), 'rules', public.plain_rules(p.pow));
  end if;
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  if exists (select 1 from public.profiles x where x.id = p.player and x.hp <= 0) then
    raise exception 'player is down';
  end if;
  select * into c from public.content_plain_spots x where x.id = plain_meet.spot and x.enabled;
  if not found then
    raise exception 'no spot';
  end if;
  if coalesce((p.gone ->> c.id)::bigint, 0) > public.plain_ms() then
    raise exception 'gone';
  end if;
  if c.kind = 'boss' and not p.passed then
    raise exception 'no pass';
  end if;
  p.fresh := false;
  p.offer := '{}';
  if c.id like '%:field:%' and (p.pow ->> 'might')::integer * 100 >= c.power * public.plain_setting('weak', 210) then
    p.gone := p.gone || jsonb_build_object(c.id, public.plain_ms() + c.back_s * 1000::bigint);
    p.wins := p.wins + 1;
    return jsonb_build_object('won', true, 'me', public.plain_save(p));
  end if;
  r := public.plain_rules(p.pow);
  talked := array(select t.who from public.player_plain_tales t where t.player = p.player and t.day = public.plain_day());
  p.run := gen_random_uuid(); p.run_spot := c.id; p.run_status := 'on'; p.run_moves := '{}'; p.run_gains := '{}';
  -- 오늘 이야기한 사람은 원정의 쉼터에서처럼 방패를 얻고 시작한다
  p.run_state := public.plain_fight(r, c.id, p.party, 1 + floor(random() * 2147483645)::bigint,
    (select jsonb_object_agg(h.key, h.value || jsonb_build_object('bond', case when h.key = any (talked) then 1 else 0 end)) from jsonb_each(p.hp) h), p.bag) || jsonb_build_object('items', p.items);
  perform public.plain_save(p);
  return jsonb_build_object('won', false, 'run', public.plain_run_view(p), 'rules', r);
end;
$$;

-- after: 이 묶음 앞에 이미 보낸 수. 같은 것을 다시 보내면 한 번만 적용한다(trip_moves와 같다)
create or replace function public.plain_moves(run uuid, after integer, picks text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  who uuid := auth.uid();
  p public.player_plains%rowtype;
  c public.content_plain_spots%rowtype;
  had integer;
  known text[];
  more text[];
  s jsonb;
  npc text;
begin
  if who is null then
    raise exception 'not signed in';
  end if;
  select * into p from public.player_plains x where x.player = who and x.run = plain_moves.run for update;
  if not found then
    raise exception 'no run';
  end if;
  if after is null or after < 0 or picks is null or array_ndims(picks) is distinct from 1 or cardinality(picks) > 80
    or exists (select 1 from unnest(picks) as q (v) where q.v is null or char_length(q.v) > 48) then
    raise exception 'bad move';
  end if;
  picks := array(select q.v from unnest(picks) with ordinality as q (v, n) order by q.n);
  had := cardinality(p.run_moves);
  known := p.run_moves[after + 1:after + cardinality(picks)];
  if after > had or picks[1:cardinality(known)] is distinct from known then
    raise exception 'out of step';
  end if;
  more := picks[cardinality(known) + 1:];
  if cardinality(more) = 0 then
    return jsonb_build_object('row', public.plain_run_view(p), 'me', case when p.run_status <> 'on' then public.plain_view(public.plain_fit(p)) end);
  end if;
  if p.run_status <> 'on' then
    raise exception 'run over';
  end if;
  if had + cardinality(more) > 2000 then
    raise exception 'too long';
  end if;
  s := public.trip_play(public.plain_rules(p.pow), p.run_state, more);
  p.run_moves := p.run_moves || more;
  p.run_state := s;
  if s ->> 'phase' <> 'end' then
    update public.player_plains x set run_moves = p.run_moves, run_state = p.run_state, updated_at = now() where x.player = who;
    return jsonb_build_object('row', public.plain_run_view(p), 'me', null);
  end if;
  if (s ->> 'won')::boolean then
    select * into strict c from public.content_plain_spots x where x.id = p.run_spot;
    p.run_status := 'won';
    p.wins := p.wins + 1;
    p.gone := p.gone || jsonb_build_object(c.id, public.plain_ms() + c.back_s * 1000::bigint);
    p.items := coalesce(s -> 'items', p.items);
    p.passed := p.passed or c.id like '%:pass:%';
    p.hp := (select jsonb_object_agg(h ->> 'id', jsonb_build_object('hp', h -> 'hp', 'max', h -> 'max')) from jsonb_array_elements(s -> 'party') h);
    if c.kind = 'boss' then
      p.opened_at := coalesce(p.opened_at, now());
      p.lords := p.lords + 1;
      foreach npc in array p.party loop
        p.run_gains := p.run_gains || jsonb_build_object(npc, public.plain_gain(who, npc));
      end loop;
    end if;
  else
    -- 마지막에 쉰 곳에서 체력과 아이템이 찬 채 일어난다. 챙긴 것은 그대로다
    p.items := public.plain_items();
    p.run_status := 'lost';
    p.losses := p.losses + 1;
    p.hp := '{}';
  end if;
  s := public.plain_save(p);
  return jsonb_build_object('row', public.plain_run_view(p), 'me', s);
end;
$$;

create or replace function public.plain_rest(map text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array[plain_rest.map], true);
begin
  if plain_rest.map not in ('goldpath', 'bramble') then
    raise exception 'not here';
  end if;
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  -- 쉬고 나서 아무 일도 없었으면 그대로다(물건을 골라 둔 뒤 다시 불러도 잃지 않고, 셋을 다시 뽑지도 못한다)
  if p.rest is distinct from plain_rest.map or not p.fresh then
    p.rest := plain_rest.map; p.fresh := true; p.hp := '{}'; p.items := public.plain_items(); p.bag := '{}'; p.nooks := '{}';
    p.offer := public.plain_offer(p, '{}', 3);
  end if;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_take(gift text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array['goldpath', 'bramble'], true);
begin
  if exists (select 1 from public.profiles x where x.id = p.player and x.map is distinct from p.rest) then
    raise exception 'not here';
  end if;
  if gift = any (p.offer) then
    p.bag := p.bag || gift;
    p.offer := '{}';
  elsif gift is null or gift <> all (p.bag) then
    raise exception 'no gift';
  end if;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_talk(who text, reply integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array['goldpath', 'bramble'], true);
  heard text;
  gain integer := 0;
begin
  if exists (select 1 from public.profiles x where x.id = p.player and x.map is distinct from p.rest) then
    raise exception 'not here';
  end if;
  if who is null or who <> all (p.party) then
    raise exception 'bad party';
  end if;
  if reply is null or reply not in (0, 1) then
    raise exception 'bad reply';
  end if;
  if not exists (select 1 from public.player_plain_tales t where t.player = p.player and t.who = plain_talk.who and t.day = public.plain_day()) then
    heard := public.plain_tale(p.player, plain_talk.who, p.opened_at is not null);
    if heard is not null then
      insert into public.player_plain_tales as t (player, tale, who, reply, day) values (p.player, heard, plain_talk.who, plain_talk.reply, public.plain_day())
        on conflict on constraint player_plain_tales_pkey do update set times = t.times + 1, reply = excluded.reply, day = excluded.day;
      gain := public.plain_gain(p.player, plain_talk.who);
    end if;
  end if;
  return jsonb_build_object('me', public.plain_save(p), 'gain', gain);
end;
$$;

create or replace function public.plain_swap(companions text[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array['goldpath', 'bramble'], true);
begin
  if exists (select 1 from public.profiles x where x.id = p.player and x.map is distinct from p.rest) then
    raise exception 'not here';
  end if;
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  p.party := public.plain_two(companions);
  if cardinality(p.offer) > 0 then
    p.offer := public.plain_offer(p, p.offer, 3);
  end if;
  return public.plain_save(p);
end;
$$;

create or replace function public.plain_nook(spot text, pick text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.player_plains := public.plain_enter(array[split_part(plain_nook.spot, ':', 1)], true);
  e public.content_trip_events%rowtype;
  hurt text;
  got text;
  n integer;
begin
  if cardinality(p.party) = 0 then
    raise exception 'not out';
  end if;
  if pick is null or pick not in ('a', 'b') then
    raise exception 'bad move';
  end if;
  select v.* into e from public.content_plain_nooks k join public.content_trip_events v on v.id = k.event where k.id = plain_nook.spot and k.enabled;
  if not found then
    raise exception 'no spot';
  end if;
  if plain_nook.spot = any (p.nooks) then
    raise exception 'gone';
  end if;
  p.nooks := p.nooks || plain_nook.spot;
  p.fresh := false;
  p.offer := '{}';
  if pick = 'a' then
    hurt := (array['me'] || p.party)[1 + floor(random() * 3)::integer];
    n := least((e.hurt * (p.pow -> hurt ->> 'hp')::integer + 50) / 100, (p.hp -> hurt ->> 'hp')::integer - 1);
    p.hp := jsonb_set(p.hp, array[hurt, 'hp'], to_jsonb((p.hp -> hurt ->> 'hp')::integer - n));
    got := (public.plain_offer(p, '{}', 1))[1];
    if got is not null then
      p.bag := p.bag || got;
    end if;
    n := -n;
  else
    n := (e.heal * (p.pow -> 'me' ->> 'hp')::integer + 50) / 100;
    p.hp := (select jsonb_object_agg(h.key, h.value || jsonb_build_object('hp', least((h.value ->> 'max')::integer, (h.value ->> 'hp')::integer + n))) from jsonb_each(p.hp) h);
  end if;
  return jsonb_build_object('me', public.plain_save(p), 'who', hurt, 'n', n, 'gift', got);
end;
$$;

do $do$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'plain\_%' or p.proname in ('trip_play', 'trip_words')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end;
$do$;
grant execute on function public.plain_open(), public.plain_leave(text[]), public.plain_meet(text), public.plain_moves(uuid, integer, text[]), public.plain_rest(text),
  public.plain_take(text), public.plain_talk(text, integer), public.plain_swap(text[]), public.plain_nook(text, text), public.plain_home() to authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 44 and count(*) filter (where s.id like '%:field:%') = 41 and count(*) filter (where s.kind = 'elite' and s.id like '%:pass:%') = 2 and count(*) filter (where s.kind = 'boss' and s.id = 'beasthill:court:0') = 1 from public.content_plain_spots s) as "자리_마흔넷",
  (select bool_and(f.id is not null) from public.content_plain_spots s cross join lateral unnest(s.foes) as x (id) left join public.content_trip_foes f on f.id = x.id) as "무리의_적이_모두_있음",
  (select count(*) = 3 from public.content_plain_nooks) as "낯선_곳_셋",
  (select count(*) = 2 and bool_and(public.plain_items() ? i.id) from public.content_plain_items i) as "아이템_둘",
  (select not public.trip_rules() ? 'items') as "전의_창에는_아이템_없음",
  (select array_agg(public.plain_grade(x.might, x.spot, 100) order by x.n) = array['weak', 'calm', 'hard', 'danger', 'calm', 'danger'] from (values (1, 400, 'duskfield:field:0'), (2, 150, 'duskfield:field:0'),
    (3, 95, 'duskfield:field:0'), (4, 50, 'duskfield:field:0'), (5, 400, 'beasthill:court:0'), (6, 100, 'beasthill:court:0')) as x (n, might, spot)) as "세기_갈래",
  (select count(*) = 6 and bool_and(q.n = 6 and q.top = 6) from (select count(*) as n, max(t.seq) as top from public.content_trip_tales t group by t.who) q) as "이야기_여섯씩",
  (select count(*) = 12 and count(*) filter (where t.after_lord) = 6 from public.content_trip_tales t where t.hearts > 0 or t.after_lord) as "조건_붙은_이야기_열둘",
  (select bool_and(jsonb_array_length(e.value) = 4) and count(*) = 6 from jsonb_each(public.trip_words() -> 'tales') e) as "전의_창에는_이야기_넷씩",
  (select count(*) = 0 from jsonb_array_elements(public.plain_rules('{"me":{"atk":200,"hp":200},"barista":{"atk":200,"hp":200},"smith":{"atk":200,"hp":200},"doctor":{"atk":200,"hp":200},"stargazer":{"atk":200,"hp":200},"explorer":{"atk":200,"hp":200},"chef":{"atk":200,"hp":200}}') -> 'gifts') g where g ->> 'text' ~ '[{}]') as "물건_글에_빈칸_없음",
  (select public.plain_grow(0, 0, 0, 0, 100, 0) = '{"atk":100,"hp":100}') as "처음_힘_백",
  (select public.plain_grow(9007199254740991, 9007199254740991, 9007199254740991, 9007199254740991, 9007199254740991, 99) is not null) as "아주_높은_스텟도_셈",
  (select count(*) = 14 from public.content_settings s where s.key like 'plain.%') as "설정_열넷",
  (select p.prosrc like '%c_plain%' from pg_proc p where p.oid = 'public.trip_play(jsonb,jsonb,text[])'::regprocedure) as "전투_셈_바뀜",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 5
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname in ('content_plain_spots', 'content_plain_nooks', 'content_plain_items', 'player_plains', 'player_plain_tales')) as "새_표_닫힘",
  (select count(*) = 10 from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'plain\_%' or p.proname in ('trip_play', 'trip_words')) and has_function_privilege('authenticated', p.oid, 'execute')) as "부르는_함수_열",
  (select bool_and(has_function_privilege('authenticated', f, 'execute')) from unnest(array['public.plain_open()', 'public.plain_leave(text[])', 'public.plain_meet(text)', 'public.plain_moves(uuid,integer,text[])', 'public.plain_rest(text)',
    'public.plain_take(text)', 'public.plain_talk(text,integer)', 'public.plain_swap(text[])', 'public.plain_nook(text,text)', 'public.plain_home()', 'public.trip_open()', 'public.trip_start(text[])', 'public.trip_moves(uuid,integer,text[])', 'public.trip_quit(uuid)']) f) as "로그인하면_부름",
  (select not bool_or(has_function_privilege('anon', p.oid, 'execute')) from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'plain\_%' or p.proname like 'trip\_%')) as "로그인_없이는_못_부름",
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
