-- 같이 다니기(2026-12-26): 친해진 NPC나 쉬고 있는 사람과 함께 다닌다.
-- 하는 일
--   1. 새 표 일곱(모두 RLS, 권한 없음. 읽고 쓰는 것은 아래 함수로만 한다):
--      content_mate_people   NPC의 말투(tone)와 함께 다닐 수 있는지(enabled). 줄이 없는 NPC는 해요체로 말하고 함께 다닐 수 있다
--      content_mate_places   한마디가 나오는 장소(맵, 탈것 id). 탈것이 적힌 장소는 함께 탔을 때 나온다
--      content_mate_lines    한마디. npc가 없으면 공통 줄(말투 tone이 맞는 NPC가 씀), 있으면 그 NPC만 쓰는 줄. weight 무게로 고른다
--      player_mates          지금 함께 다니는 사람(한 사람에 한 줄)
--      player_mate_walks     내가 쉬는 동안 나와 다닌 사람(돌아왔을 때 알림에 쓰고 지운다)
--      player_mate_settings  나와 다니는 것을 막았는지(줄이 없으면 허용)
--      player_mate_days      오늘 한마디가 나온 장소(하루 한 번)
--   2. 함수: mate_enter() 접속할 때, mate_can(사람), mate_start(npc|player, id), mate_stop(), mate_back() 쉬다가 움직였을 때, mate_block(막기), mate_place(장소)
--      속 함수 mate_release, mate_player_ok, mate_setting.
--   3. 설정: mate.on, mate.npc_stage(친밀도 단계 0~4), mate.idle_ms(움직이지 않은 시간)
--   4. 친밀도 행동 'walk'(+1, 한 NPC에게 하루 한 번). 대화 밖 하루 한도(affinity.extra_npc_daily_max) 안에서만 오른다.
-- 규칙
--   - 쉬는 사람: 마지막으로 움직인 때(profiles.seen_at)가 mate.idle_ms보다 오래된 사람. 접속하지 않은 사람도 같다. 같은 맵에 있거나 내가 시작마을에 있을 때만 데려간다.
--   - 데려간 사람의 profiles 줄(자리, 물건, 골드, 기록, 마지막 접속)은 바꾸지 않는다.
--   - 여러 사람이 같은 사람과 다닐 수 있다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 지금 배포된 화면은 새 함수를 부르지 않는다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다. 전체가 한 트랜잭션이다.
-- ⚠ 되돌리기: open-sql/rollback/20270106100000_mates_rollback.sql. 확인만: 20270106100000_mates_check.sql.txt

begin;
set local lock_timeout = '5s';

-- 1. 표
create table if not exists public.content_mate_people (
  npc text primary key references public.content_npcs (id),
  tone text not null check (tone in ('yo', 'sida', 'hage', 'plain', 'hao')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on column public.content_mate_people.tone is 'yo 해요체, sida 합니다체, hage 하게체, plain 반말, hao 하오체';
create table if not exists public.content_mate_places (
  id text primary key check (id ~ '^[a-z][a-z0-9_-]{1,31}$'),
  name text not null check (char_length(name) between 1 and 20),
  maps text[] not null check (cardinality(maps) between 1 and 12),
  rides text[] not null default '{}',
  sort integer not null default 0,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.content_mate_lines (
  id text primary key check (id ~ '^[a-z][a-z0-9_.-]{1,63}$'),
  place text not null references public.content_mate_places (id),
  npc text references public.content_npcs (id),
  tone text check (tone in ('yo', 'sida', 'hage', 'plain', 'hao')),
  text text not null check (char_length(text) between 1 and 80),
  weight integer not null default 1 check (weight between 1 and 100),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  constraint content_mate_lines_who check ((npc is null) <> (tone is null))
);
create index if not exists content_mate_lines_place on public.content_mate_lines (place);
create table if not exists public.player_mates (
  player uuid primary key references public.profiles (id) on delete cascade,
  npc text references public.content_npcs (id),
  target uuid references public.profiles (id) on delete cascade,
  since timestamptz not null default now(),
  constraint player_mates_one check ((npc is null) <> (target is null)),
  constraint player_mates_other check (target is distinct from player)
);
create index if not exists player_mates_target on public.player_mates (target) where target is not null;
create table if not exists public.player_mate_walks (
  target uuid not null references public.profiles (id) on delete cascade,
  player uuid not null references public.profiles (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (target, player)
);
create table if not exists public.player_mate_settings (
  player uuid primary key references public.profiles (id) on delete cascade,
  blocked boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.player_mate_days (
  player uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  place text not null references public.content_mate_places (id),
  npc text not null,
  primary key (player, day, place)
);

do $do$
declare t text;
begin
  foreach t in array array['content_mate_people', 'content_mate_places', 'content_mate_lines', 'player_mates', 'player_mate_walks', 'player_mate_settings', 'player_mate_days'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
  end loop;
end;
$do$;

drop trigger if exists content_touch on public.content_mate_people;
create trigger content_touch before update on public.content_mate_people for each row execute function public.content_touch('npc');
drop trigger if exists content_touch on public.content_mate_places;
create trigger content_touch before update on public.content_mate_places for each row execute function public.content_touch('id');
drop trigger if exists content_touch on public.content_mate_lines;
create trigger content_touch before update on public.content_mate_lines for each row execute function public.content_touch('id');

-- 2. 설정과 친밀도 행동
insert into public.content_settings (key, value, min_value, max_value, enabled, note) values
  ('mate.on', 1, 0, 1, true, '같이 다니기 켜기(1)와 끄기(0)'),
  ('mate.npc_stage', 1, 0, 4, true, '함께 다닐 수 있는 친밀도 단계(0 낯선 사이 ~ 4 가까운 친구)'),
  ('mate.idle_ms', 300000, 60000, 86400000, true, '이 시간(ms) 넘게 움직이지 않은 사람과 함께 다닐 수 있다')
on conflict (key) do nothing;

alter table public.content_affinity_actions drop constraint if exists content_affinity_actions_action_check;
alter table public.content_affinity_actions add constraint content_affinity_actions_action_check check (action in ('sit', 'gift', 'favor', 'walk'));
alter table public.player_affinity_daily drop constraint if exists player_affinity_daily_action_check;
alter table public.player_affinity_daily add constraint player_affinity_daily_action_check check (action in ('sit', 'gift', 'favor', 'walk'));
insert into public.content_affinity_actions (action, target, points, preferred_points, npc_daily_times, npc_daily_points, account_daily_times, account_daily_points, enabled, note) values
  ('walk', 'both', 1, null, 1, 1, 4, 4, true, '같이 다니기: 함께 간 장소에서 한마디가 나오면 +1. 한 NPC에게 하루 한 번, 대화 밖 하루 한도 안에서만 오른다.')
on conflict (action) do nothing;

-- 3. 말투, 장소, 대사
insert into public.content_mate_people (npc, tone)
select v.npc, v.tone from (values
  ('angler', 'hage'),
  ('apprentice', 'yo'),
  ('arcadeowner', 'yo'),
  ('balloonseller', 'yo'),
  ('barista', 'yo'),
  ('boatclerk', 'yo'),
  ('bookcart', 'hage'),
  ('bookshopkeeper', 'yo'),
  ('busdriver', 'sida'),
  ('busker', 'yo'),
  ('cafeclerk', 'yo'),
  ('carouselkeeper', 'sida'),
  ('citylibrarian', 'sida'),
  ('clerk', 'sida'),
  ('coop', 'sida'),
  ('cornershop', 'yo'),
  ('cottoncandy', 'yo'),
  ('dealer-ladder', 'sida'),
  ('dealer-oddeven', 'sida'),
  ('deckguide', 'sida'),
  ('doctor', 'sida'),
  ('elder', 'hage'),
  ('excavator', 'sida'),
  ('explorer', 'yo'),
  ('fairsnack', 'yo'),
  ('fairticket', 'sida'),
  ('ferryman', 'hage'),
  ('fishmonger', 'yo'),
  ('florist', 'yo'),
  ('galleryguide', 'sida'),
  ('giftclerk', 'sida'),
  ('greengrocer', 'hao'),
  ('herbalist', 'sida'),
  ('host-snail', 'yo'),
  ('infoclerk', 'sida'),
  ('kiosk', 'sida'),
  ('labor', 'sida'),
  ('laundrykeeper', 'yo'),
  ('librarian', 'sida'),
  ('lightkeeper', 'sida'),
  ('musicteacher', 'yo'),
  ('noodlecook', 'sida'),
  ('painter', 'sida'),
  ('pantrykeeper', 'yo'),
  ('photographer', 'sida'),
  ('pojangkeeper', 'yo'),
  ('porter', 'sida'),
  ('postman', 'sida'),
  ('potter', 'sida'),
  ('resident_01', 'hage'),
  ('resident_02', 'plain'),
  ('resident_03', 'yo'),
  ('resident_04', 'sida'),
  ('resident_05', 'yo'),
  ('resident_06', 'yo'),
  ('resident_07', 'sida'),
  ('resident_08', 'yo'),
  ('resident_09', 'yo'),
  ('resident_10', 'sida'),
  ('resident_11', 'yo'),
  ('resident_12', 'sida'),
  ('resident_13', 'yo'),
  ('rivercafe', 'sida'),
  ('runner', 'yo'),
  ('shoeshiner', 'sida'),
  ('shopkeeper', 'yo'),
  ('smith', 'sida'),
  ('snackowner', 'yo'),
  ('stargazer', 'yo'),
  ('stationer', 'sida'),
  ('stationkiosk', 'plain'),
  ('stationlow', 'sida'),
  ('stationup', 'yo'),
  ('tavernkeeper', 'sida'),
  ('teahouse', 'yo'),
  ('ticketclerk', 'sida'),
  ('villakeeper', 'hao'),
  ('violinist', 'yo'),
  ('walker', 'plain'),
  ('wearclerk', 'yo'),
  ('wheelkeeper', 'sida'),
  ('windmiller', 'yo')
) as v (npc, tone) join public.content_npcs as n on n.id = v.npc
on conflict (npc) do nothing;

insert into public.content_mate_places (id, name, maps, rides, sort) values
  ('park', '중앙공원', '{citypark}', '{}', 1),
  ('swan', '오리배', '{citypark}', '{park-swan}', 2),
  ('river', '강변', '{cityriver,riverbridge}', '{}', 3),
  ('boat', '유람선', '{riverdock}', '{river-boat}', 4),
  ('cable', '케이블카', '{citytower}', '{tower-cable-up,tower-cable-down}', 5),
  ('deck', '전망층', '{tw_deck}', '{}', 6),
  ('carousel', '회전목마', '{fairround}', '{fair-carousel}', 7),
  ('wheel', '관람차', '{fairwheel}', '{fair-wheel}', 8),
  ('fair', '놀이동산', '{fairgate,fairround}', '{}', 9),
  ('cafe', '카페', '{tower1,down_cafe,river_cafe}', '{}', 10),
  ('down', '번화가', '{citydown,downshops,downplaza}', '{}', 11),
  ('market', '시장', '{citymarket,marketyard}', '{}', 12),
  ('arts', '문화 거리', '{cityarts,artsway}', '{}', 13),
  ('gallery', '미술관', '{arts_gallery}', '{}', 14),
  ('stage', '극장', '{arts_stage}', '{}', 15),
  ('lookout', '주택가 쉼터', '{cityhomes}', '{}', 16),
  ('cape', '등대 곶', '{cape}', '{}', 17),
  ('lake', '호숫가', '{lakeside}', '{}', 18),
  ('spring', '온천 계곡', '{hotspring}', '{}', 19),
  ('sky', '하늘 섬', '{skyisle}', '{}', 20)
on conflict (id) do nothing;

insert into public.content_mate_lines (id, place, npc, tone, text, weight)
select v.id, v.place, v.npc, v.tone, v.line, v.weight from (values
  ('park.yo-1', 'park', null, 'yo', '나무 그늘이 시원해요. 조금 천천히 걸어요.', 1),
  ('park.yo-2', 'park', null, 'yo', '호수 쪽에서 바람이 불어와요.', 1),
  ('park.sida-1', 'park', null, 'sida', '공원이 넓군요. 한 바퀴 돌아도 좋겠습니다.', 1),
  ('park.sida-2', 'park', null, 'sida', '잔디 냄새가 납니다. 걷기 좋은 곳이군요.', 1),
  ('park.hage-1', 'park', null, 'hage', '나무가 잘 자랐구먼. 좀 걸어 보세.', 1),
  ('park.plain-1', 'park', null, 'plain', '그늘이 참 시원하다. 여기 좋다.', 1),
  ('park.hao-1', 'park', null, 'hao', '나무 그늘이 참 시원하구려.', 1),
  ('swan.yo-1', 'swan', null, 'yo', '물이 바로 옆이에요. 생각보다 잔잔해요.', 1),
  ('swan.yo-2', 'swan', null, 'yo', '호수 가운데서 보니 공원이 달라 보여요.', 1),
  ('swan.sida-1', 'swan', null, 'sida', '천천히 가도 좋습니다. 물이 맑군요.', 1),
  ('swan.sida-2', 'swan', null, 'sida', '호수가 조용합니다. 이대로 조금 더 있고 싶군요.', 1),
  ('swan.hage-1', 'swan', null, 'hage', '물 위에 앉아 있으니 마음이 느긋해지는구먼.', 1),
  ('swan.plain-1', 'swan', null, 'plain', '물이 잔잔하다. 천천히 가자.', 1),
  ('swan.hao-1', 'swan', null, 'hao', '물 위가 조용해서 좋구려.', 1),
  ('river.yo-1', 'river', null, 'yo', '물소리가 계속 들려서 좋아요.', 1),
  ('river.yo-2', 'river', null, 'yo', '강물에 하늘이 비쳐요.', 1),
  ('river.sida-1', 'river', null, 'sida', '강바람이 부는군요. 걷기 좋습니다.', 1),
  ('river.sida-2', 'river', null, 'sida', '강이 넓습니다. 한참 보고 있게 되는군요.', 1),
  ('river.hage-1', 'river', null, 'hage', '강물 소리가 좋구먼. 잠깐 보고 가세.', 1),
  ('river.plain-1', 'river', null, 'plain', '강바람이 시원하다. 물도 맑네.', 1),
  ('river.hao-1', 'river', null, 'hao', '강바람이 시원하구려.', 1),
  ('boat.yo-1', 'boat', null, 'yo', '배에서 보니 둑이 높아 보여요.', 1),
  ('boat.yo-2', 'boat', null, 'yo', '다리 밑을 지날 때가 기다려져요.', 1),
  ('boat.sida-1', 'boat', null, 'sida', '배가 부드럽게 나아가는군요.', 1),
  ('boat.sida-2', 'boat', null, 'sida', '물 위에서 보는 도시도 좋습니다.', 1),
  ('boat.hage-1', 'boat', null, 'hage', '배가 천천히 가니 더 좋구먼.', 1),
  ('boat.plain-1', 'boat', null, 'plain', '배에서 보니까 또 다르다.', 1),
  ('boat.hao-1', 'boat', null, 'hao', '배가 천천히 가서 좋구려.', 1),
  ('cable.yo-1', 'cable', null, 'yo', '발밑으로 나무가 지나가요.', 1),
  ('cable.yo-2', 'cable', null, 'yo', '조금 높긴 한데, 옆에 있으니 괜찮아요.', 1),
  ('cable.sida-1', 'cable', null, 'sida', '벌써 이만큼 올라왔군요. 멀리까지 보입니다.', 1),
  ('cable.sida-2', 'cable', null, 'sida', '줄이 단단해 보입니다. 마음 놓고 봐도 되겠군요.', 1),
  ('cable.hage-1', 'cable', null, 'hage', '산이 발밑에 있구먼.', 1),
  ('cable.plain-1', 'cable', null, 'plain', '꽤 높다. 그래도 경치는 좋다.', 1),
  ('cable.hao-1', 'cable', null, 'hao', '산이 다 내려다보이는구려.', 1),
  ('deck.yo-1', 'deck', null, 'yo', '저기 걸어온 길이 보여요.', 1),
  ('deck.yo-2', 'deck', null, 'yo', '도시가 한눈에 들어와요. 같이 보길 잘했어요.', 1),
  ('deck.sida-1', 'deck', null, 'sida', '멀리까지 잘 보이는군요. 오길 잘했습니다.', 1),
  ('deck.sida-2', 'deck', null, 'sida', '저 아래가 우리가 지나온 길 같습니다.', 1),
  ('deck.hage-1', 'deck', null, 'hage', '높은 데서 보니 도시가 작구먼.', 1),
  ('deck.plain-1', 'deck', null, 'plain', '저기까지 다 보인다. 올라오길 잘했다.', 1),
  ('deck.hao-1', 'deck', null, 'hao', '여기서 보니 도시가 작아 보이는구려.', 1),
  ('carousel.yo-1', 'carousel', null, 'yo', '목마마다 표정이 달라요.', 1),
  ('carousel.yo-2', 'carousel', null, 'yo', '음악에 맞춰 도는 것 같아요.', 1),
  ('carousel.sida-1', 'carousel', null, 'sida', '오랜만에 타는군요. 생각보다 재미있습니다.', 1),
  ('carousel.sida-2', 'carousel', null, 'sida', '불빛이 곱습니다. 한 바퀴가 금방이군요.', 1),
  ('carousel.hage-1', 'carousel', null, 'hage', '이 나이에 목마를 다 타는구먼. 재미있네그려.', 1),
  ('carousel.plain-1', 'carousel', null, 'plain', '한 바퀴가 금방이다. 재미있다.', 1),
  ('carousel.hao-1', 'carousel', null, 'hao', '목마를 다 타 보는구려.', 1),
  ('wheel.yo-1', 'wheel', null, 'yo', '꼭대기에 가면 조용해질 것 같아요.', 1),
  ('wheel.yo-2', 'wheel', null, 'yo', '조금씩 올라가는 게 좋아요. 서두르지 않아서요.', 1),
  ('wheel.sida-1', 'wheel', null, 'sida', '천천히 올라가는군요. 창밖을 보고 있겠습니다.', 1),
  ('wheel.sida-2', 'wheel', null, 'sida', '꼭대기에서 보는 풍경이 궁금합니다.', 1),
  ('wheel.hage-1', 'wheel', null, 'hage', '천천히 올라가니 구경하기 좋구먼.', 1),
  ('wheel.plain-1', 'wheel', null, 'plain', '점점 높아진다. 창밖 좀 보자.', 1),
  ('wheel.hao-1', 'wheel', null, 'hao', '높이 올라가니 조용하구려.', 1),
  ('fair.yo-1', 'fair', null, 'yo', '여기 오면 발걸음이 가벼워져요.', 1),
  ('fair.yo-2', 'fair', null, 'yo', '어디부터 볼지 고르는 것도 재미있어요.', 1),
  ('fair.sida-1', 'fair', null, 'sida', '사람들 표정이 밝군요. 보기 좋습니다.', 1),
  ('fair.sida-2', 'fair', null, 'sida', '불빛이 많습니다. 천천히 둘러보고 싶군요.', 1),
  ('fair.hage-1', 'fair', null, 'hage', '음악 소리가 흥겹구먼.', 1),
  ('fair.plain-1', 'fair', null, 'plain', '여긴 늘 북적북적하다. 구경하기 좋다.', 1),
  ('fair.hao-1', 'fair', null, 'hao', '음악 소리가 듣기 좋구려.', 1),
  ('cafe.yo-1', 'cafe', null, 'yo', '커피 향이 좋아요. 잠깐 앉았다 가요.', 1),
  ('cafe.yo-2', 'cafe', null, 'yo', '창가 자리가 비면 좋겠어요.', 1),
  ('cafe.sida-1', 'cafe', null, 'sida', '따뜻한 것 한 잔이면 좋겠습니다.', 1),
  ('cafe.sida-2', 'cafe', null, 'sida', '조용히 이야기하기 좋은 곳이군요.', 1),
  ('cafe.hage-1', 'cafe', null, 'hage', '차 한 잔 하면서 쉬었다 가세. 냄새가 좋구먼.', 1),
  ('cafe.plain-1', 'cafe', null, 'plain', '냄새 좋다. 앉았다 가자.', 1),
  ('cafe.hao-1', 'cafe', null, 'hao', '잠깐 앉아 쉬기 좋구려.', 1),
  ('down.yo-1', 'down', null, 'yo', '간판이 다 달라서 보는 재미가 있어요.', 1),
  ('down.yo-2', 'down', null, 'yo', '사람이 많으니까 가까이 걸어요.', 1),
  ('down.sida-1', 'down', null, 'sida', '볼 것이 많군요. 천천히 걷겠습니다.', 1),
  ('down.sida-2', 'down', null, 'sida', '번화가는 오랜만입니다. 활기가 있군요.', 1),
  ('down.hage-1', 'down', null, 'hage', '번화가는 볼 게 많구먼.', 1),
  ('down.plain-1', 'down', null, 'plain', '사람 많다. 잘 보고 걷자.', 1),
  ('down.hao-1', 'down', null, 'hao', '거리가 북적이는구려.', 1),
  ('market.yo-1', 'market', null, 'yo', '맛있는 냄새가 여기저기서 나요.', 1),
  ('market.yo-2', 'market', null, 'yo', '시장은 구경만 해도 시간이 잘 가요.', 1),
  ('market.sida-1', 'market', null, 'sida', '상인들 목소리가 활기찹니다.', 1),
  ('market.sida-2', 'market', null, 'sida', '물건이 싱싱해 보이는군요.', 1),
  ('market.hage-1', 'market', null, 'hage', '시장에 오니 배가 고프구먼.', 1),
  ('market.plain-1', 'market', null, 'plain', '장 구경이 제일 재미있다.', 1),
  ('market.hao-1', 'market', null, 'hao', '시장은 언제 와도 정겹구려.', 1),
  ('arts.yo-1', 'arts', null, 'yo', '거리에서 음악이 들려요.', 1),
  ('arts.yo-2', 'arts', null, 'yo', '포스터를 하나씩 보면서 걷고 싶어요.', 1),
  ('arts.sida-1', 'arts', null, 'sida', '거리가 차분하군요. 마음에 듭니다.', 1),
  ('arts.sida-2', 'arts', null, 'sida', '건물들이 멋있습니다. 천천히 보고 싶군요.', 1),
  ('arts.hage-1', 'arts', null, 'hage', '거리가 점잖구먼.', 1),
  ('arts.plain-1', 'arts', null, 'plain', '여긴 조용해서 걷기 좋다.', 1),
  ('arts.hao-1', 'arts', null, 'hao', '건물이 하나같이 번듯하구려.', 1),
  ('gallery.yo-1', 'gallery', null, 'yo', '저 그림 앞에 조금 더 있고 싶어요.', 1),
  ('gallery.yo-2', 'gallery', null, 'yo', '어떤 그림이 좋았는지 나중에 말해 줘요.', 1),
  ('gallery.sida-1', 'gallery', null, 'sida', '조용히 보기 좋은 곳이군요.', 1),
  ('gallery.sida-2', 'gallery', null, 'sida', '같은 그림도 둘이 보니 다르게 보입니다.', 1),
  ('gallery.hage-1', 'gallery', null, 'hage', '오래 볼수록 좋은 그림이구먼.', 1),
  ('gallery.plain-1', 'gallery', null, 'plain', '이 그림 참 곱다.', 1),
  ('gallery.hao-1', 'gallery', null, 'hao', '그림이 다 정성스럽구려.', 1),
  ('stage.yo-1', 'stage', null, 'yo', '무대가 가까워서 좋아요.', 1),
  ('stage.yo-2', 'stage', null, 'yo', '막이 오르기 전이 제일 설레요.', 1),
  ('stage.sida-1', 'stage', null, 'sida', '객석에 앉으니 저절로 조용해지는군요.', 1),
  ('stage.sida-2', 'stage', null, 'sida', '무대 조명이 멋있습니다.', 1),
  ('stage.hage-1', 'stage', null, 'hage', '무대가 훌륭하구먼.', 1),
  ('stage.plain-1', 'stage', null, 'plain', '무대가 생각보다 크다.', 1),
  ('stage.hao-1', 'stage', null, 'hao', '무대가 아주 번듯하구려.', 1),
  ('lookout.yo-1', 'lookout', null, 'yo', '지붕들이 계단처럼 내려가요.', 1),
  ('lookout.yo-2', 'lookout', null, 'yo', '여기 앉으면 한참 있게 될 것 같아요.', 1),
  ('lookout.sida-1', 'lookout', null, 'sida', '동네가 조용하군요. 쉬어 가기 좋습니다.', 1),
  ('lookout.sida-2', 'lookout', null, 'sida', '골목이 다 내려다보입니다.', 1),
  ('lookout.hage-1', 'lookout', null, 'hage', '지붕 구경이 재미있구먼.', 1),
  ('lookout.plain-1', 'lookout', null, 'plain', '동네가 다 보인다. 좀 쉬자.', 1),
  ('lookout.hao-1', 'lookout', null, 'hao', '올라온 보람이 있구려.', 1),
  ('cape.yo-1', 'cape', null, 'yo', '파도 소리가 크게 들려요.', 1),
  ('cape.yo-2', 'cape', null, 'yo', '등대가 생각보다 높아요.', 1),
  ('cape.sida-1', 'cape', null, 'sida', '바닷바람이 셉니다. 춥지 않으십니까.', 1),
  ('cape.sida-2', 'cape', null, 'sida', '수평선이 곧군요. 보기 좋습니다.', 1),
  ('cape.hage-1', 'cape', null, 'hage', '바다 냄새가 나는구먼.', 1),
  ('cape.plain-1', 'cape', null, 'plain', '바다다. 바람이 시원하다.', 1),
  ('cape.hao-1', 'cape', null, 'hao', '파도 소리가 시원하구려.', 1),
  ('lake.yo-1', 'lake', null, 'yo', '물가에 앉아 있고 싶어요.', 1),
  ('lake.yo-2', 'lake', null, 'yo', '호수에 산이 비쳐요.', 1),
  ('lake.sida-1', 'lake', null, 'sida', '물결이 잔잔하군요. 마음이 놓입니다.', 1),
  ('lake.sida-2', 'lake', null, 'sida', '여기는 조용해서 좋습니다.', 1),
  ('lake.hage-1', 'lake', null, 'hage', '물이 맑구먼. 오래 보게 되는군.', 1),
  ('lake.plain-1', 'lake', null, 'plain', '물이 참 맑다.', 1),
  ('lake.hao-1', 'lake', null, 'hao', '호수가 거울 같구려.', 1),
  ('spring.yo-1', 'spring', null, 'yo', '김이 올라와서 따뜻해요.', 1),
  ('spring.yo-2', 'spring', null, 'yo', '발만 담가도 좋을 것 같아요.', 1),
  ('spring.sida-1', 'spring', null, 'sida', '공기가 따뜻하군요. 피로가 풀립니다.', 1),
  ('spring.sida-2', 'spring', null, 'sida', '물소리와 김이 좋습니다. 쉬어 가고 싶군요.', 1),
  ('spring.hage-1', 'spring', null, 'hage', '뜨끈하니 몸이 풀리는구먼.', 1),
  ('spring.plain-1', 'spring', null, 'plain', '따뜻하다. 쉬었다 가자.', 1),
  ('spring.hao-1', 'spring', null, 'hao', '뜨끈해서 좋구려.', 1),
  ('sky.yo-1', 'sky', null, 'yo', '구름이 발밑에 있어요.', 1),
  ('sky.yo-2', 'sky', null, 'yo', '밤에 오면 별이 많이 보이겠어요.', 1),
  ('sky.sida-1', 'sky', null, 'sida', '하늘이 가깝군요. 공기도 맑습니다.', 1),
  ('sky.sida-2', 'sky', null, 'sida', '구름이 천천히 지나갑니다. 보고 있으면 시간을 잊겠군요.', 1),
  ('sky.hage-1', 'sky', null, 'hage', '구름 위에 다 와 보는구먼.', 1),
  ('sky.plain-1', 'sky', null, 'plain', '구름이 손에 닿을 것 같다.', 1),
  ('sky.hao-1', 'sky', null, 'hao', '구름이 가까이 보이는구려.', 1),
  ('river.angler', 'river', 'angler', null, '여기 물살이면 고기가 있겠구먼. 오늘은 대를 두고 왔지.', 3),
  ('down.apprentice', 'down', 'apprentice', null, '저 간판 쇠 장식, 두드린 자국이 고르더라고요. 저도 저렇게 해 보고 싶어요.', 3),
  ('cape.apprentice', 'cape', 'apprentice', null, '등대 난간이 녹슬지 않게 잘 손질돼 있어요. 가까이서 보고 싶었거든요.', 3),
  ('wheel.apprentice', 'wheel', 'apprentice', null, '이 큰 바퀴를 쇠로 이었다니, 이음매만 봐도 즐거워요.', 3),
  ('fair.arcadeowner', 'fair', 'arcadeowner', null, '기계 도는 소리가 고르네요. 손질을 잘한 거죠.', 3),
  ('fair.balloonseller', 'fair', 'balloonseller', null, '풍선이 여기저기 떠 있어요. 하늘이 심심하지 않다니까요.', 3),
  ('cafe.barista', 'cafe', 'barista', null, '다른 자리에서 마시니까 맛이 다르더라고요. 고소한 쪽으로 골라 볼까요?', 3),
  ('market.barista', 'market', 'barista', null, '냄새만 맡아도 어디가 맛집인지 알 것 같아요. 조금씩 나눠 먹으면 좋지 않아요?', 3),
  ('deck.barista', 'deck', 'barista', null, '저 아래 식당이 몇 개나 될까요. 하나씩 다 가 보고 싶어요.', 3),
  ('swan.boatclerk', 'swan', 'boatclerk', null, '오늘은 손님으로 탔어요. 물 위에 앉으니 역시 좋죠.', 3),
  ('arts.bookcart', 'arts', 'bookcart', null, '이 길은 책 읽는 사람이 많아서 좋다네.', 3),
  ('cafe.bookshopkeeper', 'cafe', 'bookshopkeeper', null, '창가에 멍하니 앉아 있기 좋은 곳이네요. 책은 안 펴도 된달까요.', 3),
  ('cable.busdriver', 'cable', 'busdriver', null, '남이 모는 것을 타 보니 편합니다. 창밖을 볼 수 있거든요.', 3),
  ('down.busker', 'down', 'busker', null, '오늘 거리는 느린 곡이 어울리더라고요. 걸음에 맞춰 흥얼거려도 돼요?', 3),
  ('river.cafeclerk', 'river', 'cafeclerk', null, '앉아 있는 손님만 보다가 걸으니까 좋아요. 바람이 시원하거든요.', 3),
  ('carousel.carouselkeeper', 'carousel', 'carouselkeeper', null, '이 아이는 웃는 얼굴이랍니다. 손님 자리에서 보니 더 다정하군요.', 3),
  ('park.citylibrarian', 'park', 'citylibrarian', null, '나뭇잎 소리가 책장 넘기는 소리 같지요. 조금 들어 보고 싶군요.', 3),
  ('park.clerk', 'park', 'clerk', null, '여기서는 숫자를 세지 않기로 했습니다. 방금 나무를 세고 있었던 것 같습니다.', 3),
  ('cafe.clerk', 'cafe', 'clerk', null, '커피 한 잔이면 충분합니다. 오늘은 시계도 보지 않겠습니다.', 3),
  ('river.clerk', 'river', 'clerk', null, '물결은 오르내려도 마음이 편하더군요. 자주 걷고 싶습니다.', 3),
  ('park.coop', 'park', 'coop', null, '흙이 좋습니다. 이런 흙이면 나무가 잘 자라지요.', 3),
  ('market.cornershop', 'market', 'cornershop', null, '채소가 싱싱하네요. 보고 있으면 저녁 반찬이 떠올라요.', 3),
  ('sky.cottoncandy', 'sky', 'cottoncandy', null, '구름이 막대에 감길 것 같은 모양인 거예요. 한참 보게 되네요.', 3),
  ('arts.dealer-ladder', 'arts', 'dealer-ladder', null, '창문 줄이 반듯하게 맞습니다. 이런 거리는 걷기만 해도 편하군요.', 3),
  ('deck.dealer-ladder', 'deck', 'dealer-ladder', null, '길이 곧게 뻗은 것이 보입니다. 위에서 보니 더 단정하군요.', 3),
  ('wheel.dealer-ladder', 'wheel', 'dealer-ladder', null, '같은 간격으로 천천히 오르는 것이 마음에 듭니다. 옆자리도 편하고요.', 3),
  ('gallery.dealer-oddeven', 'gallery', 'dealer-oddeven', null, '유리에 얼룩 하나 없더군요. 그림도 더 잘 보입니다.', 3),
  ('cafe.dealer-oddeven', 'cafe', 'dealer-oddeven', null, '잔이 깨끗하게 닦여 있습니다. 이런 곳은 오래 앉아 있고 싶지요.', 3),
  ('lake.dealer-oddeven', 'lake', 'dealer-oddeven', null, '물이 맑아 바닥까지 보입니다. 보고 있으니 마음이 개운하군요.', 3),
  ('park.deckguide', 'park', 'deckguide', null, '늘 위에서만 보던 공원입니다. 걸어 보니 꽤 넓습니다.', 3),
  ('park.doctor', 'park', 'doctor', null, '걸음이 느긋해지셨습니다. 보기 좋군요.', 3),
  ('cafe.doctor', 'cafe', 'doctor', null, '자주 앉는 자리가 있으신 것 같습니다. 오늘은 그 자리로 가시지요.', 3),
  ('gallery.doctor', 'gallery', 'doctor', null, '어느 그림 앞에서 오래 서 계시는지 보았습니다. 그 그림이 저도 좋습니다.', 3),
  ('lookout.elder', 'lookout', 'elder', null, '늘 보던 지붕인데 같이 보니 새롭구먼.', 3),
  ('market.excavator', 'market', 'excavator', null, '바닥 돌이 오래되었군요. 많은 사람이 걸은 자국입니다.', 3),
  ('cable.explorer', 'cable', 'explorer', null, '지도로만 그리던 능선이 다 보여요. 적어 두고 싶거든요.', 3),
  ('cape.explorer', 'cape', 'explorer', null, '여기가 땅끝이죠. 돌아가는 길도 이미 봐 뒀어요.', 3),
  ('down.explorer', 'down', 'explorer', null, '골짜기보다 번화가가 더 헷갈려요. 오늘은 앞장서 주면 좋겠어요.', 3),
  ('market.fairsnack', 'market', 'fairsnack', null, '지나가는 데마다 냄새가 좋지 뭐예요. 하나씩 다 맛보고 싶어요.', 3),
  ('carousel.fairticket', 'carousel', 'fairticket', null, '표를 드리기만 했지 타 본 것은 오랜만입니다. 목마가 여전히 곱지요.', 3),
  ('boat.ferryman', 'boat', 'ferryman', null, '노를 안 젓고 가는 배도 편하네. 물결이 곱지.', 3),
  ('river.fishmonger', 'river', 'fishmonger', null, '저기 반짝하는 거 봤어요? 비늘이라고요.', 3),
  ('park.florist', 'park', 'florist', null, '꽃대가 곧게 섰어요. 누가 아침마다 돌보는 걸요.', 3),
  ('park.galleryguide', 'park', 'galleryguide', null, '나무 사이로 보이는 호수가 액자 같습니다.', 3),
  ('deck.giftclerk', 'deck', 'giftclerk', null, '이 풍경을 모형으로 만들면 저 다리부터 넣고 싶습니다.', 3),
  ('market.greengrocer', 'market', 'greengrocer', null, '저 무는 참 실하우. 딱 보면 안다우.', 3),
  ('park.herbalist', 'park', 'herbalist', null, '이 풀은 비 온 뒤에 향이 진하답니다. 나는 자꾸 바닥만 보게 되더군요.', 3),
  ('park.host-snail', 'park', 'host-snail', null, '풀잎 뒤에 달팽이가 있을 것 같아요. 비 온 뒤면 꼭 나오거든요.', 3),
  ('wheel.host-snail', 'wheel', 'host-snail', null, '달팽이처럼 천천히 올라가더라고요. 이 빠르기가 저는 재미있어요.', 3),
  ('lake.host-snail', 'lake', 'host-snail', null, '물가 돌이 촉촉해요. 달팽이가 좋아할 자리거든요.', 3),
  ('river.infoclerk', 'river', 'infoclerk', null, '지도에는 선 하나인데 실제로 걸으면 이렇게 넓어요.', 3),
  ('down.kiosk', 'down', 'kiosk', null, '사람 구경은 여기가 으뜸이지요. 한참 서 있어도 좋습니다.', 3),
  ('lookout.labor', 'lookout', 'labor', null, '지붕이 줄 맞춰 있군요. 보고 있으니 마음이 정리되는 것 같습니다.', 3),
  ('gallery.labor', 'gallery', 'labor', null, '그림 간격이 일정합니다. 차례대로 보니 편하군요.', 3),
  ('cafe.labor', 'cafe', 'labor', null, '오늘은 서류를 두고 왔습니다. 빈손으로 앉아 있는 것도 괜찮군요.', 3),
  ('lookout.laundrykeeper', 'lookout', 'laundrykeeper', null, '볕이 좋아요. 이런 날은 빨래가 금방 마르고요.', 3),
  ('arts.librarian', 'arts', 'librarian', null, '책 읽기 좋은 거리네요. 목소리를 낮추게 됩니다.', 3),
  ('deck.lightkeeper', 'deck', 'lightkeeper', null, '여기서도 바다 쪽을 먼저 보게 됩니다.', 3),
  ('stage.musicteacher', 'stage', 'musicteacher', null, '객석이 조용해서 작은 소리도 들릴 것 같군요. 귀를 기울이게 돼요.', 3),
  ('cafe.noodlecook', 'cafe', 'noodlecook', null, '남이 차려 주는 것은 다 맛있습니다. 그렇고말고요.', 3),
  ('lake.painter', 'lake', 'painter', null, '물빛이 조금 전과 다릅니다. 잠시 더 보고 싶군요.', 3),
  ('spring.pantrykeeper', 'spring', 'pantrykeeper', null, '물 냄새에 유황이 조금 섞였어요. 몸에는 좋은 셈이에요.', 3),
  ('wheel.photographer', 'wheel', 'photographer', null, '창에 비친 표정이 좋습니다. 이런 순간은 기다려야 오지요.', 3),
  ('river.pojangkeeper', 'river', 'pojangkeeper', null, '바람 차죠. 이쪽이 덜 불어요. 그냥 그렇다고요.', 3),
  ('cable.porter', 'cable', 'porter', null, '가방 없이 산을 오르니 몸이 가볍지요! 경치도 시원하고요!', 3),
  ('lookout.postman', 'lookout', 'postman', null, '문패가 다 아는 이름입니다. 편지 없이 온 것은 처음이네요.', 3),
  ('river.potter', 'river', 'potter', null, '강가 흙이 곱더군요. 손이 먼저 갑니다.', 3),
  ('river.resident_01', 'river', 'resident_01', null, '예전에 이런 물가에서 낚시를 했지. 기다리는 맛이 있었구먼.', 3),
  ('market.resident_02', 'market', 'resident_02', null, '값은 천천히 보고 골라야지. 저 집 물건이 괜찮더라.', 3),
  ('park.resident_03', 'park', 'resident_03', null, '이 나무, 새잎이 나기 시작했더라고요. 지난번보다 조금 자란 것 같아요.', 3),
  ('down.resident_03', 'down', 'resident_03', null, '꽃 노점 앞은 그냥 못 지나가요. 색이 참 고르게 피었더라고요.', 3),
  ('spring.resident_03', 'spring', 'resident_03', null, '따뜻한 곳이라 이끼가 푸르네요. 이런 데서도 꾸준히 자라는 게 좋아요.', 3),
  ('river.resident_04', 'river', 'resident_04', null, '낚싯대를 가져왔어도 못 잡았을 것 같습니다. 그래도 물가는 좋습니다.', 3),
  ('swan.resident_04', 'swan', 'resident_04', null, '발을 맞추기가 어렵군요. 조금씩 나아지고 있습니다.', 3),
  ('lake.resident_04', 'lake', 'resident_04', null, '여기서 한 마리도 못 잡은 적이 있습니다. 오늘은 풍경만 보니 편하군요.', 3),
  ('down.resident_05', 'down', 'resident_05', null, '저 가게 진열장이 바뀌었네요! 들어가 보고 싶지 않아요?', 3),
  ('fair.resident_05', 'fair', 'resident_05', null, '저건 처음 봐요! 뭐부터 좋아하는지 궁금해요.', 3),
  ('market.resident_05', 'market', 'resident_05', null, '이건 어디에 쓰는 물건일까요? 이런 걸 찾는 게 재미있더라고요.', 3),
  ('arts.resident_06', 'arts', 'resident_06', null, '조용한 거리가 편해요. 말없이 걸어도 좋아요.', 3),
  ('cafe.resident_06', 'cafe', 'resident_06', null, '책을 한 권 가져왔어요. 같이 앉아 있는 정도가 좋아요.', 3),
  ('lookout.resident_06', 'lookout', 'resident_06', null, '여기는 바람 소리만 들려요. 오래 있어도 괜찮은 편이에요.', 3),
  ('cable.resident_07', 'cable', 'resident_07', null, '도르래가 줄을 어떻게 잡는지 궁금합니다. 가까이서 보니 단순하군요.', 3),
  ('carousel.resident_07', 'carousel', 'resident_07', null, '가운데 축 하나로 전부 도는군요. 밑이 어떻게 생겼는지 궁금합니다.', 3),
  ('cape.resident_07', 'cape', 'resident_07', null, '등대 렌즈는 여러 겹이라고 들었습니다. 올라가서 보고 싶군요.', 3),
  ('river.resident_08', 'river', 'resident_08', null, '밤에 걸으면 더 좋더라고요. 오늘은 둘이라도 괜찮아요.', 3),
  ('deck.resident_08', 'deck', 'resident_08', null, '혼자 오려던 곳인데, 같이 보는 것도 괜찮아요.', 3),
  ('sky.resident_08', 'sky', 'resident_08', null, '여기는 밤이 어울려요. 저는 조용한 쪽이 좋더라고요.', 3),
  ('gallery.resident_09', 'gallery', 'resident_09', null, '저 파란색 예뻐요. 비 그친 뒤의 하늘 같아요.', 3),
  ('lookout.resident_09', 'lookout', 'resident_09', null, '지붕 색이 물감통 같아요. 저라면 저 집을 노랗게 칠할 것 같아요.', 3),
  ('sky.resident_09', 'sky', 'resident_09', null, '저 구름은 고래 같아요. 꼬리까지 있는 걸로 상상해 봤어요.', 3),
  ('park.resident_10', 'park', 'resident_10', null, '한 바퀴 뛰기 좋은 길이군요. 오늘은 걷겠습니다.', 3),
  ('lookout.resident_10', 'lookout', 'resident_10', null, '계단이 많아 좋은 운동이 되었습니다. 끝까지 함께 올라온 것이 좋군요.', 3),
  ('swan.resident_10', 'swan', 'resident_10', null, '발로 젓는 배는 다리 힘이 중요하다고 생각합니다. 오늘은 천천히 가겠습니다.', 3),
  ('down.resident_11', 'down', 'resident_11', null, '저 가게 주인이 바뀌었대요. 저도 들은 이야기라 직접 보고 싶더라고요.', 3),
  ('market.resident_11', 'market', 'resident_11', null, '다들 단골 가게가 다르더라고요. 고르는 것만 봐도 재미있어요.', 3),
  ('cafe.resident_11', 'cafe', 'resident_11', null, '카페에서는 이야기가 길어지더라고요. 오늘은 제가 듣는 쪽 할게요.', 3),
  ('river.resident_12', 'river', 'resident_12', null, '걷기 좋습니다. 더 걸어도 괜찮습니다.', 3),
  ('park.resident_13', 'park', 'resident_13', null, '벤치가 비었네요. 조금 앉았다 가도 괜찮겠죠.', 3),
  ('boat.rivercafe', 'boat', 'rivercafe', null, '창으로만 보던 물길이죠. 배에서는 이렇게 보이는군요.', 3),
  ('river.runner', 'river', 'runner', null, '이 둑길은 뛰어도 좋고 걸어도 좋네요. 바람이 등을 밀어 주거든요.', 3),
  ('down.shoeshiner', 'down', 'shoeshiner', null, '지나는 구두만 봐도 걸어온 길이 보입죠.', 3),
  ('market.shopkeeper', 'market', 'shopkeeper', null, '진열이 참 가지런하지요. 보고 있으면 기분이 좋더라고요.', 3),
  ('cable.smith', 'cable', 'smith', null, '이음쇠가 단단합니다. 좋은 쇠를 썼습니다.', 3),
  ('market.snackowner', 'market', 'snackowner', null, '이 냄새에 어떻게 그냥 지나가요. 뭐라도 나눠 먹어야 맛있잖아요.', 3),
  ('sky.stargazer', 'sky', 'stargazer', null, '여기 별자리는 제가 다 그려 뒀어요. 옆에서 같이 보니 새롭네요.', 3),
  ('deck.stargazer', 'deck', 'stargazer', null, '불빛이 많으면 별은 덜 보이네요. 대신 도시가 별 같더라고요.', 3),
  ('cafe.stargazer', 'cafe', 'stargazer', null, '아침에는 이런 데 앉아서 겨우 깨더라고요. 따뜻해서 좋네요.', 3),
  ('arts.stationer', 'arts', 'stationer', null, '포스터 종이가 도톰하지요. 이런 건 오래간답니다.', 3),
  ('cafe.stationkiosk', 'cafe', 'stationkiosk', null, '남이 내려 준 커피가 제일 맛있어. 뜨개실도 가져올걸 그랬거든.', 3),
  ('deck.stationlow', 'deck', 'stationlow', null, '손님들을 올려 보내기만 했습니다. 직접 보니 좋습니다.', 3),
  ('river.stationup', 'river', 'stationup', null, '산 위 공기도 좋지만 강바람도 맑아요.', 3),
  ('cafe.tavernkeeper', 'cafe', 'tavernkeeper', null, '잔이 잘 닦였습니다. 조용해서 좋지요.', 3),
  ('cafe.teahouse', 'cafe', 'teahouse', null, '물 끓는 소리가 좋네요. 저는 잔부터 보게 돼요.', 3),
  ('lookout.teahouse', 'lookout', 'teahouse', null, '담장 위에 고양이가 있을 것 같아요. 천천히 가면 도망가지 않아요.', 3),
  ('spring.teahouse', 'spring', 'teahouse', null, '늘 있던 계곡인데 손님 걸음으로 걸으니 다르네요. 김이 참 고와요.', 3),
  ('boat.ticketclerk', 'boat', 'ticketclerk', null, '배가 떠나는 것만 보다가 타 보니 새롭습니다. 창구가 저기 보입니다.', 3),
  ('lookout.villakeeper', 'lookout', 'villakeeper', null, '난간이 튼튼하오. 기대도 되겠소.', 3),
  ('stage.violinist', 'stage', 'violinist', null, '이 무대에 서면 떨리겠네요. 그래도 한 번은 서 보고 싶어요.', 3),
  ('river.walker', 'river', 'walker', null, '어제보다 물이 맑구나. 천천히 걷자꾸나.', 3),
  ('down.wearclerk', 'down', 'wearclerk', null, '저 옷감은 볕에서 봐야 색이 살아요. 같이 걸으니 거리도 달라 보인답니다.', 3),
  ('wheel.wheelkeeper', 'wheel', 'wheelkeeper', null, '나사는 아침에 다 살폈습니다. 오늘은 풍경만 보면 되네요.', 3),
  ('sky.windmiller', 'sky', 'windmiller', null, '바람이 부드러워요. 풍차라면 천천히 한 바퀴 돌 바람이거든요.', 3),
  ('wheel.windmiller', 'wheel', 'windmiller', null, '풍차 날개에 앉으면 이런 느낌일 것 같아요. 바람 소리도 비슷하답니다.', 3),
  ('cape.windmiller', 'cape', 'windmiller', null, '바닷바람은 힘이 세답니다. 날개가 잘 돌겠어요.', 3)
) as v (id, place, npc, tone, line, weight)
where v.npc is null or exists (select 1 from public.content_npcs as n where n.id = v.npc)
on conflict (id) do nothing;

-- 4. 함수
create or replace function public.mate_setting(name text, fallback numeric)
returns numeric language sql stable set search_path to '' as $$
  select coalesce((select s.value from public.content_settings as s where s.key = 'mate.' || name and s.enabled), fallback);
$$;

-- 그 사람과 함께 다닐 수 있는가: 쉬고 있고, 막지 않았고, 같은 맵이거나 내가 시작마을에 있음
create or replace function public.mate_player_ok(me uuid, other uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select public.mate_setting('on', 1) >= 1 and me <> other and exists (
    select 1 from public.profiles as a, public.profiles as b
    where a.id = me and b.id = other
      and b.seen_at < now() - public.mate_setting('idle_ms', 300000) * interval '1 millisecond'
      and (a.map = b.map or a.map = 'plains')
      and not exists (select 1 from public.player_mate_settings as s where s.player = b.id and s.blocked));
$$;

-- 이 사람을 데리고 다니던 것을 모두 끝내고 접속한 사람들에게 알린다.
create or replace function public.mate_release(who uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  delete from public.player_mates as m where m.target = who;
  if found then
    perform realtime.send(jsonb_build_object('id', who), 'mate-end', 'world-chat', true);
  end if;
end;
$$;

-- 쉬다가 움직였다: 나와 다니던 것을 끝내고, 그동안 나와 다닌 사람의 이름을 준다.
create or replace function public.mate_back()
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  me uuid := auth.uid();
  names jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  perform public.mate_release(me);
  with gone as (delete from public.player_mate_walks as w where w.target = me returning w.player, w.at)
  select jsonb_agg(p.nickname order by g.at desc) into names from gone as g join public.profiles as p on p.id = g.player;
  return coalesce(names, '[]'::jsonb);
end;
$$;

-- 접속: 지난번에 함께 다니던 것은 끝난 것으로 하고 화면이 쓸 값을 준다.
create or replace function public.mate_enter()
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
  names jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  delete from public.player_mates as m where m.player = me;
  delete from public.player_mate_days as d where d.player = me and d.day < today;
  names := public.mate_back();
  return jsonb_build_object(
    'on', public.mate_setting('on', 1) >= 1,
    'stage', public.mate_setting('npc_stage', 1),
    'idle', public.mate_setting('idle_ms', 300000),
    'blocked', coalesce((select s.blocked from public.player_mate_settings as s where s.player = me), false),
    'walked', names,
    'off', coalesce((select jsonb_agg(c.npc) from public.content_mate_people as c where not c.enabled), '[]'::jsonb),
    'places', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'maps', c.maps, 'rides', c.rides) order by c.sort, c.id)
      from public.content_mate_places as c where c.enabled), '[]'::jsonb));
end;
$$;

create or replace function public.mate_can(other uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select auth.uid() is not null and coalesce(public.mate_player_ok(auth.uid(), other), false);
$$;

create or replace function public.mate_start(kind text, who text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  me uuid := auth.uid();
  here text;
  other uuid;
  got jsonb;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.mate_setting('on', 1) < 1 then
    raise exception 'off';
  end if;
  select p.map into here from public.profiles as p where p.id = me;
  if mate_start.kind = 'npc' then
    if here is null or not coalesce(here = any (public.npc_maps(who)), false) then
      raise exception 'not here';
    end if;
    if exists (select 1 from public.content_mate_people as c where c.npc = who and not c.enabled) then
      raise exception 'off';
    end if;
    if coalesce((select public.npc_stage(a.points) from public.npc_affinity as a where a.player = me and a.npc = who), -1) < public.mate_setting('npc_stage', 1) then
      raise exception 'not close';
    end if;
    select jsonb_build_object('kind', 'npc', 'id', n.id, 'name', n.name) into got from public.content_npcs as n where n.id = who;
  elsif mate_start.kind = 'player' then
    if who !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
      raise exception 'unknown';
    end if;
    other := who::uuid;
    if not coalesce(public.mate_player_ok(me, other), false) then
      raise exception 'not idle';
    end if;
    select jsonb_build_object('kind', 'player', 'id', p.id, 'name', p.nickname, 'skin', p.skin, 'ver', coalesce(l.ver, 0)) into got
      from public.profiles as p left join public.avatar_looks as l on l.id = p.id where p.id = other;
  else
    raise exception 'unknown';
  end if;
  insert into public.player_mates as m (player, npc, target) values (me, case when other is null then who end, other)
    on conflict (player) do update set npc = excluded.npc, target = excluded.target, since = now();
  if other is not null then
    insert into public.player_mate_walks as w (target, player) values (other, me)
      on conflict (target, player) do update set at = now();
  end if;
  return got;
end;
$$;

create or replace function public.mate_stop()
returns void language sql security definer set search_path to '' as $$
  delete from public.player_mates as m where m.player = auth.uid();
$$;

create or replace function public.mate_block(blocked boolean)
returns boolean language plpgsql security definer set search_path to '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  insert into public.player_mate_settings as s (player, blocked) values (me, coalesce(mate_block.blocked, false))
    on conflict (player) do update set blocked = excluded.blocked, updated_at = now();
  if mate_block.blocked then
    perform public.mate_release(me);
  end if;
  return coalesce(mate_block.blocked, false);
end;
$$;

-- 함께 온 장소의 한마디. 하루 한 번이고, 이미 나왔거나 NPC와 다니는 중이 아니면 null
create or replace function public.mate_place(place text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
  with_npc text;
  how text;
  line text;
  gain integer := 0;
  pts integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if public.mate_setting('on', 1) < 1 then
    return null;
  end if;
  select m.npc into with_npc from public.player_mates as m where m.player = me and m.npc is not null for update;
  if not found then
    return null;
  end if;
  if not exists (select 1 from public.content_mate_places as c join public.profiles as p on p.id = me and p.map = any (c.maps)
      where c.id = mate_place.place and c.enabled) then
    return null;
  end if;
  how := coalesce((select c.tone from public.content_mate_people as c where c.npc = with_npc), 'yo');
  select l.text into line from public.content_mate_lines as l
    where l.place = mate_place.place and l.enabled and (l.npc = with_npc or l.tone = how)
    order by -ln(1.0 - random()) / l.weight limit 1;
  if line is null then
    return null;
  end if;
  insert into public.player_mate_days (player, day, place, npc) values (me, today, mate_place.place, with_npc)
    on conflict on constraint player_mate_days_pkey do nothing;
  if not found then
    return null;
  end if;
  pts := coalesce((select c.points from public.content_affinity_actions as c where c.action = 'walk' and c.enabled), 0);
  if pts > 0 then
    begin
      gain := public.npc_add_points(me, with_npc, 'walk', pts);
    exception when raise_exception then
      gain := 0;
    end;
  end if;
  return jsonb_build_object('npc', with_npc, 'line', line, 'gain', gain,
    'points', (select a.points from public.npc_affinity as a where a.player = me and a.npc = with_npc));
end;
$$;

revoke all on function public.mate_setting(text, numeric), public.mate_player_ok(uuid, uuid), public.mate_release(uuid), public.mate_back(), public.mate_enter(),
  public.mate_can(uuid), public.mate_start(text, text), public.mate_stop(), public.mate_block(boolean), public.mate_place(text) from public, anon, authenticated;
grant execute on function public.mate_back(), public.mate_enter(), public.mate_can(uuid), public.mate_start(text, text), public.mate_stop(),
  public.mate_block(boolean), public.mate_place(text) to authenticated;

notify pgrst, 'reload schema';
commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 7 and bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')) from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relname in ('content_mate_people', 'content_mate_places', 'content_mate_lines', 'player_mates', 'player_mate_walks', 'player_mate_settings', 'player_mate_days')) as "새_표_일곱_닫힘",
  (select count(*) = 3 from public.content_settings s where s.key in ('mate.on', 'mate.npc_stage', 'mate.idle_ms') and s.enabled) as "설정_셋",
  (select count(*) = 1 from public.content_affinity_actions a where a.action = 'walk' and a.points <= 1) as "친밀도_행동",
  (select count(*) = 2 and bool_and(c.convalidated and pg_get_constraintdef(c.oid) like '%walk%' and pg_get_constraintdef(c.oid) like '%favor%') from pg_constraint c
    where c.conname in ('content_affinity_actions_action_check', 'player_affinity_daily_action_check')) as "행동_제약_둘",
  (select count(*) >= 82 from public.content_mate_people) as "말투",
  (select count(*) >= 20 from public.content_mate_places) as "장소_스물",
  (select count(*) >= 264 from public.content_mate_lines) as "대사",
  not exists (select 1 from public.content_mate_places p cross join unnest(array['yo', 'sida', 'hage', 'plain', 'hao']) t
    where p.enabled and not exists (select 1 from public.content_mate_lines l where l.place = p.id and l.tone = t and l.enabled)) as "장소마다_말투마다_대사",
  not exists (select 1 from public.content_mate_people c where not exists (select 1 from public.content_mate_lines l where l.npc = c.npc)) as "사람마다_대사",
  not exists (select 1 from public.content_mate_lines l where position(chr(13) in l.text) > 0) as "줄바꿈_깨끗함",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.mate_back()', 'public.mate_enter()', 'public.mate_can(uuid)', 'public.mate_start(text,text)', 'public.mate_stop()', 'public.mate_block(boolean)', 'public.mate_place(text)']) f) as "로그인만_부름",
  (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.mate_setting(text,numeric)', 'public.mate_player_ok(uuid,uuid)', 'public.mate_release(uuid)']) f) as "속_함수_닫힘",
  (select count(*) = 10 and bool_and(p.proconfig @> array['search_path=""']) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('mate_setting', 'mate_player_ok', 'mate_release', 'mate_back', 'mate_enter', 'mate_can', 'mate_start', 'mate_stop', 'mate_block', 'mate_place')) as "함수_열과_길_고정",
  (select bool_and(p.prosrc !~* 'update public\.profiles') from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'mate\_%') as "프로필을_고치지_않음",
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
