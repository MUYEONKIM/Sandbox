-- 언덕 맵 기념품과 도감(2026-12-24, 사용자 "기념품과 도감").
-- 하는 일
--   1. 새 표 넷. 모두 닫혀 있고(화면이 직접 읽거나 쓰지 못함) 아래 함수로만 다룬다. 앞 둘은 사용자가 관리 화면에서 고친다.
--      content_souvenirs       기념품 종류(맵, 이름, 설명, 드문 것인지). 맵 19곳에 셋씩 57줄
--      content_souvenir_spots  놓일 수 있는 자리(맵, x, y). 228줄. 날마다 이 가운데 몇 곳에만 놓인다
--      player_souvenirs        가진 수와 처음 찾은 때. 다 선물해도 줄은 남아 도감에 그대로 있다
--      player_souvenir_picks   누가 언제 어느 자리에서 주웠는지(하루 한 번 확인용, 7일 지난 것은 줍기 때 지움)
--   2. 설정 두 줄(content_settings): souvenir.daily_spots 3(맵마다 하루에 놓이는 수), souvenir.rare_days 4(드문 것이 나오는 간격: 이 날 수마다 하루)
--   3. 새 함수: souvenir_book(내 도감), souvenir_today(그 맵의 오늘 자리 가운데 내가 줍지 않은 것), souvenir_pick(줍기),
--      속 함수 souvenir_spots_on(날짜와 맵으로 자리 정하기), souvenir_take(선물할 때 빼기)
--   4. 선물: 묶음 종류 souvenir를 더하고 묶음 57줄, 좋아하는 것 72줄. 하루 횟수와 점수는 그대로다.
--      npc_gift는 기념품일 때만 souvenir_take를 부른다. 편지와 함께 쓰는 letter_gift_take와 send_letter는 바꾸지 않아 편지로는 보낼 수 없다.
--      ai_talk_facts는 지난 선물이 기념품일 때 그 이름을 쓴다. 두 함수 모두 2026-12-24 운영의 정의에서 이 부분만 바꿨다.
--   기념품은 자원 가방(stash)과 따로라서 팔기(sell_all)에 들어가지 않는다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 지금 배포된 화면은 새 묶음 종류를 건너뛰므로 미리 실행해도 달라지는 것이 없다.
-- ⚠ 다시 실행해도 된다. 그때 이미 있는 줄(이름, 설명, 자리, 설정, 선물)은 그대로 두므로 관리 화면에서 고친 값이 되돌아가지 않는다.
--   전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- ⚠ 되돌리기: 따로 둔 souvenir-rollback.sql. 플레이어가 모은 기념품이 지워진다.
--
-- 확인: 이 파일을 실행하면 맨 아래 쿼리의 결과 한 줄이 나오고 모든 칸이 true여야 한다. 따로 볼 때는 아래(읽기만 함)에서 앞의 "-- "를 떼고 실행한다.
-- select
--   (select count(*) >= 57 and count(distinct s.map) >= 19 from public.content_souvenirs s) as "종류_57",
--   not exists (select 1 from public.content_souvenirs s where s.enabled group by s.map having count(*) filter (where s.rare) = 0 or count(*) filter (where not s.rare) = 0) as "맵마다_흔한것_드문것",
--   (select count(*) >= 228 from public.content_souvenir_spots) as "자리_있음",
--   -- 금지 표의 '1'은 길 끝, 다리, 계단, 물, 막힌 칸이다
--   not exists (select 1 from public.content_souvenir_spots s left join public.map_closed_rows r on r.map = s.map and r.y = s.y
--     where s.enabled and coalesce(substr(r.cells, s.x + 1, 1), '1') <> '0') as "자리_빈_땅",
--   (select count(*) = 2 from public.content_settings where key in ('souvenir.daily_spots', 'souvenir.rare_days')) as "설정_둘",
--   (select count(*) >= 57 from public.content_gift_bundles g join public.content_souvenirs s on s.id = g.item where g.item_kind = 'souvenir') as "선물_57",
--   (select count(*) >= 72 from public.content_gift_prefs f join public.content_gift_bundles g on g.id = f.bundle_id where g.item_kind = 'souvenir') as "좋아하는것",
--   (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 4
--     from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('content_souvenirs', 'content_souvenir_spots', 'player_souvenirs', 'player_souvenir_picks')) as "새_표_닫힘",
--   (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
--     from unnest(array['public.souvenir_book()', 'public.souvenir_today(text)', 'public.souvenir_pick(integer,integer)', 'public.npc_gift(text,text)']) f) as "로그인만_부름",
--   (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
--     from unnest(array['public.souvenir_spots_on(date,text)', 'public.souvenir_take(uuid,text,integer)', 'public.letter_gift_take(uuid,jsonb)', 'public.ai_talk_facts(uuid,text,date,jsonb)']) f) as "속_함수_닫힘",
--   (select position('souvenir' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.letter_gift_take(uuid,jsonb)'::regprocedure) as "편지_그대로",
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

create table if not exists public.content_souvenirs (
  id text primary key check (id ~ '^[a-z0-9_]{2,21}$'),
  map text not null check (char_length(map) between 1 and 32),
  name text not null check (name ~ '^[가-힣0-9 ]{1,12}$'),
  note text not null default '' check (char_length(note) <= 60),
  rare boolean not null default false,
  sort integer not null default 0,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.content_souvenir_spots (
  map text not null check (char_length(map) between 1 and 32),
  x smallint not null check (x between 0 and 99),
  y smallint not null check (y between 0 and 99),
  enabled boolean not null default true,
  primary key (map, x, y)
);
create table if not exists public.player_souvenirs (
  player uuid not null references public.profiles (id) on delete cascade,
  souvenir text not null references public.content_souvenirs (id),
  count integer not null default 0 check (count >= 0),
  first_at timestamptz not null default now(),
  primary key (player, souvenir)
);
create table if not exists public.player_souvenir_picks (
  player uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  map text not null,
  x smallint not null,
  y smallint not null,
  souvenir text not null,
  primary key (player, day, map, x, y)
);
alter table public.content_souvenirs enable row level security;
alter table public.content_souvenir_spots enable row level security;
alter table public.player_souvenirs enable row level security;
alter table public.player_souvenir_picks enable row level security;
revoke all on public.content_souvenirs, public.content_souvenir_spots, public.player_souvenirs, public.player_souvenir_picks from public, anon, authenticated;

create or replace trigger content_touch before update on public.content_souvenirs for each row execute function public.content_touch('id');

insert into public.content_souvenirs (id, map, name, note, rare, sort) values
  ('pine_cone', 'backhill', '솔방울', '겹비늘이 포개진 갈색 열매다.', false, 1),
  ('oak_leaf', 'backhill', '참나무 잎', '둥근 갈래가 있는 두꺼운 잎이다.', false, 2),
  ('spring_gourd', 'backhill', '약수 표주박', '허리가 잘록한 말린 표주박이다.', true, 3),
  ('reed_head', 'lakeside', '갈대 이삭', '잔털이 모인 길쭉한 갈색 이삭이다.', false, 4),
  ('skipping_stone', 'lakeside', '납작한 조약돌', '넓고 납작한 회청색 조약돌이다.', false, 5),
  ('lake_float', 'lakeside', '호수 낚시찌', '붉은 띠가 둘린 길쭉한 찌다.', true, 6),
  ('maple_leaf', 'maplewood', '붉은 단풍잎', '끝이 뾰족한 다섯 갈래 잎이다.', false, 7),
  ('acorn', 'maplewood', '도토리', '줄무늬 깍지를 쓴 갈색 열매다.', false, 8),
  ('winged_seed', 'maplewood', '날개 단풍씨', '금빛 날개가 짝지은 단풍 씨다.', true, 9),
  ('wool_glove', 'snowfield', '털장갑', '손목에 흰 털이 달린 장갑이다.', false, 10),
  ('fir_sprig', 'snowfield', '전나무 가지', '짧은 바늘잎이 빽빽한 가지다.', false, 11),
  ('snow_compass', 'snowfield', '눈꽃 나침반', '눈꽃 테두리를 두른 은빛 나침반이다.', true, 12),
  ('mosaic_chip', 'oldtemple', '모자이크 조각', '금빛 무늬가 남은 사각 타일이다.', false, 13),
  ('ritual_cup', 'oldtemple', '청동 잔', '푸른 녹이 밴 굽 높은 청동잔이다.', false, 14),
  ('fig_seal', 'oldtemple', '무화과 인장', '무화과 무늬를 새긴 원통 인장이다.', true, 15),
  ('rope_knot', 'wreckbeach', '밧줄 매듭', '바랜 밧줄을 둥글게 묶은 매듭이다.', false, 16),
  ('cabin_key', 'wreckbeach', '선실 열쇠', '청록 녹이 슨 넓은 황동 열쇠다.', false, 17),
  ('wreck_pulley', 'wreckbeach', '난파 도르래', '밧줄 홈이 깊게 팬 나무 도르래다.', true, 18),
  ('sulfur_bead', 'hotspring', '유황 구슬', '노란 알갱이가 뭉친 둥근 덩어리다.', false, 19),
  ('camellia_soap', 'hotspring', '동백 비누', '붉은 동백 모양의 둥근 비누다.', false, 20),
  ('spring_egg', 'hotspring', '온천 달걀', '옥색 그물에 담긴 흰 달걀이다.', true, 21),
  ('pump_handle', 'redcanyon', '펌프 손잡이', '청록 녹이 밴 굽은 쇠손잡이다.', false, 22),
  ('pigment_cake', 'redcanyon', '청록 안료', '납작하게 굳힌 짙은 청록 안료다.', false, 23),
  ('mural_shard', 'redcanyon', '벽화 조각', '소용돌이 그림이 남은 붉은 사암이다.', true, 24),
  ('sundial_pin', 'skyisle', '해시계 바늘', '삼각 날이 선 작은 황동 바늘이다.', false, 25),
  ('blossom_pin', 'skyisle', '벚꽃 비녀', '분홍 꽃 장식이 달린 흰 비녀다.', false, 26),
  ('sky_armillary', 'skyisle', '천구의 고리', '별빛 구슬을 감싼 작은 금속 고리다.', true, 27),
  ('pandanus_fruit', 'lagoon', '판다누스 열매', '주황 쐐기들이 모인 타원형 열매다.', false, 28),
  ('sea_sponge', 'lagoon', '바다 해면', '구멍이 많은 노란 부채꼴 해면이다.', false, 29),
  ('toy_canoe', 'lagoon', '카누 모형', '산호색 선수가 솟은 작은 카누다.', true, 30),
  ('date_cluster', 'desert', '대추야자 송이', '붉은 갈색 열매가 모인 작은 송이다.', false, 31),
  ('desert_rose', 'desert', '사막 장미', '모래빛 결정판이 꽃처럼 겹친 광물이다.', false, 32),
  ('sand_idol_head', 'desert', '작은 석상 머리', '흰 사암으로 깎은 손바닥만 한 머리다.', true, 33),
  ('tea_fruit', 'bamboo', '차나무 열매', '세 갈래로 갈라진 짙은 갈색 열매다.', false, 34),
  ('bamboo_flask', 'bamboo', '대나무 물통', '마디 하나를 잘라 만든 원통 물통이다.', false, 35),
  ('pagoda_bell', 'bamboo', '처마 풍경', '잎 모양 추가 달린 작은 청동 종이다.', true, 36),
  ('lava_drop', 'volcano', '용암 방울', '붉은 속이 드러난 검은 돌이다.', false, 37),
  ('obsidian_fan', 'volcano', '흑요석 조각', '검은 유리가 부채처럼 갈라진 조각이다.', false, 38),
  ('crater_thermo', 'volcano', '분화구 온도계', '주황 눈금판과 긴 탐침이 붙은 계기다.', true, 39),
  ('kite_tail', 'windisle', '연 꼬리띠', '파란 천 조각을 이어 묶은 긴 꼬리다.', false, 40),
  ('wind_cog', 'windisle', '풍차 톱니', '여덟 이가 달린 작은 나무 톱니다.', false, 41),
  ('toy_windmill', 'windisle', '풍차 모형', '흰 날개 넷이 달린 작은 나무 풍차다.', true, 42),
  ('gull_feather', 'cape', '갈매기 깃', '끝이 짙은 회색인 길쭉한 흰 깃이다.', false, 43),
  ('sea_glass', 'cape', '바다 유리', '파도에 모서리가 닳은 남빛 유리다.', false, 44),
  ('beacon_lens', 'cape', '등대 렌즈', '층진 홈이 있는 붉은 유리 렌즈다.', true, 45),
  ('salt_hex', 'saltflat', '소금 육각판', '얇은 육각 모양으로 굳은 소금이다.', false, 46),
  ('train_spring', 'saltflat', '기차 용수철', '흰 소금이 낀 굵은 검은 용수철이다.', false, 47),
  ('train_whistle', 'saltflat', '증기 기적', '세 관이 나란히 선 황동 기적이다.', true, 48),
  ('snow_goggles', 'glacier', '눈길 고글', '주황 테두리와 푸른 렌즈의 고글이다.', false, 49),
  ('moss_vial', 'glacier', '이끼 표본병', '초록 이끼가 든 가느다란 유리병이다.', false, 50),
  ('glacier_core', 'glacier', '빙하 표본', '푸른 층이 줄지은 원통 모양 얼음이다.', true, 51),
  ('spore_pouch', 'mushwood', '포자 주머니', '청록 포자가 든 둥근 천 주머니다.', false, 52),
  ('snail_shell', 'mushwood', '달팽이 껍데기', '갈색 나선이 선명한 빈 껍데기다.', false, 53),
  ('mycelium_core', 'mushwood', '빛나는 균사', '청록 균사가 둥글게 얽힌 매듭이다.', true, 54),
  ('sky_propeller', 'skyfalls', '하늘배 프로펠러', '세 잎이 달린 작은 청동 프로펠러다.', false, 55),
  ('rainbow_drop', 'skyfalls', '무지개 물방울', '여섯 색이 비치는 투명한 방울 결정이다.', false, 56),
  ('falls_medal', 'skyfalls', '쌍폭포 장식', '두 물줄기와 무지개를 새긴 은빛 장식이다.', true, 57)
on conflict (id) do nothing;

insert into public.content_souvenir_spots (map, x, y) values
  ('backhill', 3, 21), ('backhill', 4, 70), ('backhill', 14, 32), ('backhill', 17, 48), ('backhill', 21, 8), ('backhill', 28, 27), ('backhill', 29, 68), ('backhill', 37, 15), ('backhill', 43, 62), ('backhill', 45, 48), ('backhill', 47, 2), ('backhill', 47, 29),
  ('lakeside', 3, 8), ('lakeside', 8, 30), ('lakeside', 8, 49), ('lakeside', 21, 48), ('lakeside', 22, 16), ('lakeside', 31, 6), ('lakeside', 32, 40), ('lakeside', 45, 9), ('lakeside', 56, 50), ('lakeside', 58, 37), ('lakeside', 59, 22), ('lakeside', 60, 8),
  ('maplewood', 6, 33), ('maplewood', 7, 58), ('maplewood', 12, 6), ('maplewood', 14, 45), ('maplewood', 26, 24), ('maplewood', 26, 57), ('maplewood', 27, 7), ('maplewood', 29, 41), ('maplewood', 41, 12), ('maplewood', 43, 53), ('maplewood', 50, 30), ('maplewood', 60, 56),
  ('snowfield', 5, 7), ('snowfield', 6, 20), ('snowfield', 16, 37), ('snowfield', 21, 4), ('snowfield', 21, 19), ('snowfield', 32, 38), ('snowfield', 37, 7), ('snowfield', 39, 21), ('snowfield', 45, 44), ('snowfield', 48, 32), ('snowfield', 55, 23), ('snowfield', 57, 11),
  ('oldtemple', 2, 15), ('oldtemple', 3, 35), ('oldtemple', 17, 57), ('oldtemple', 20, 15), ('oldtemple', 20, 38), ('oldtemple', 27, 1), ('oldtemple', 32, 26), ('oldtemple', 42, 48), ('oldtemple', 45, 8), ('oldtemple', 50, 31), ('oldtemple', 62, 17), ('oldtemple', 63, 44),
  ('wreckbeach', 2, 11), ('wreckbeach', 8, 31), ('wreckbeach', 17, 6), ('wreckbeach', 26, 42), ('wreckbeach', 32, 24), ('wreckbeach', 33, 7), ('wreckbeach', 59, 2), ('wreckbeach', 60, 24), ('wreckbeach', 67, 37), ('wreckbeach', 70, 12), ('wreckbeach', 82, 43), ('wreckbeach', 84, 16),
  ('hotspring', 1, 31), ('hotspring', 4, 58), ('hotspring', 10, 10), ('hotspring', 21, 36), ('hotspring', 24, 73), ('hotspring', 25, 17), ('hotspring', 32, 55), ('hotspring', 38, 4), ('hotspring', 42, 32), ('hotspring', 50, 65), ('hotspring', 54, 45), ('hotspring', 58, 25),
  ('redcanyon', 8, 14), ('redcanyon', 13, 33), ('redcanyon', 23, 7), ('redcanyon', 29, 42), ('redcanyon', 31, 21), ('redcanyon', 39, 2), ('redcanyon', 50, 27), ('redcanyon', 52, 44), ('redcanyon', 63, 2), ('redcanyon', 69, 43), ('redcanyon', 70, 24), ('redcanyon', 83, 11),
  ('skyisle', 1, 65), ('skyisle', 12, 48), ('skyisle', 21, 20), ('skyisle', 28, 4), ('skyisle', 28, 35), ('skyisle', 29, 68), ('skyisle', 39, 21), ('skyisle', 46, 37), ('skyisle', 47, 5), ('skyisle', 56, 62), ('skyisle', 58, 22), ('skyisle', 67, 42),
  ('lagoon', 1, 36), ('lagoon', 2, 14), ('lagoon', 6, 50), ('lagoon', 12, 25), ('lagoon', 17, 5), ('lagoon', 20, 50), ('lagoon', 25, 19), ('lagoon', 40, 1), ('lagoon', 41, 61), ('lagoon', 44, 21), ('lagoon', 58, 43), ('lagoon', 62, 17),
  ('desert', 4, 13), ('desert', 11, 42), ('desert', 19, 24), ('desert', 27, 7), ('desert', 28, 50), ('desert', 35, 33), ('desert', 49, 2), ('desert', 49, 51), ('desert', 61, 29), ('desert', 71, 53), ('desert', 83, 15), ('desert', 83, 34),
  ('bamboo', 3, 23), ('bamboo', 21, 10), ('bamboo', 24, 55), ('bamboo', 31, 39), ('bamboo', 35, 70), ('bamboo', 43, 11), ('bamboo', 48, 49), ('bamboo', 53, 26), ('bamboo', 58, 66), ('bamboo', 59, 3), ('bamboo', 68, 44), ('bamboo', 71, 16),
  ('volcano', 6, 9), ('volcano', 6, 32), ('volcano', 14, 55), ('volcano', 19, 19), ('volcano', 32, 7), ('volcano', 35, 32), ('volcano', 38, 57), ('volcano', 51, 49), ('volcano', 57, 34), ('volcano', 58, 11), ('volcano', 64, 58), ('volcano', 79, 38),
  ('windisle', 6, 28), ('windisle', 16, 45), ('windisle', 25, 15), ('windisle', 38, 40), ('windisle', 43, 22), ('windisle', 46, 6), ('windisle', 59, 20), ('windisle', 64, 38), ('windisle', 77, 1), ('windisle', 81, 40), ('windisle', 89, 9), ('windisle', 89, 25),
  ('cape', 4, 23), ('cape', 21, 29), ('cape', 38, 22), ('cape', 40, 47), ('cape', 48, 2), ('cape', 48, 31), ('cape', 53, 58), ('cape', 55, 18), ('cape', 61, 35), ('cape', 62, 2), ('cape', 71, 12), ('cape', 73, 52),
  ('saltflat', 2, 30), ('saltflat', 12, 7), ('saltflat', 12, 51), ('saltflat', 25, 32), ('saltflat', 38, 4), ('saltflat', 40, 58), ('saltflat', 46, 31), ('saltflat', 52, 14), ('saltflat', 61, 38), ('saltflat', 64, 3), ('saltflat', 70, 52), ('saltflat', 74, 27),
  ('glacier', 1, 10), ('glacier', 1, 31), ('glacier', 10, 57), ('glacier', 19, 84), ('glacier', 20, 2), ('glacier', 32, 35), ('glacier', 34, 66), ('glacier', 39, 3), ('glacier', 49, 84), ('glacier', 55, 13), ('glacier', 58, 59), ('glacier', 60, 36),
  ('mushwood', 7, 26), ('mushwood', 22, 64), ('mushwood', 25, 4), ('mushwood', 25, 40), ('mushwood', 29, 22), ('mushwood', 40, 60), ('mushwood', 43, 3), ('mushwood', 44, 20), ('mushwood', 47, 39), ('mushwood', 58, 55), ('mushwood', 60, 13), ('mushwood', 66, 29),
  ('skyfalls', 6, 37), ('skyfalls', 18, 13), ('skyfalls', 18, 30), ('skyfalls', 29, 48), ('skyfalls', 32, 34), ('skyfalls', 37, 8), ('skyfalls', 45, 28), ('skyfalls', 47, 46), ('skyfalls', 52, 64), ('skyfalls', 62, 6), ('skyfalls', 63, 51), ('skyfalls', 71, 28)
on conflict (map, x, y) do nothing;

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('souvenir.daily_spots', 3, 0, 10, '언덕 맵 기념품: 맵마다 하루에 놓이는 수. 0이면 놓이지 않음'),
  ('souvenir.rare_days', 4, 1, 60, '언덕 맵 기념품: 이 날 수마다 하루 드문 것이 하나 놓임. 1이면 날마다')
on conflict (key) do nothing;

-- 그날 그 맵의 자리와 놓이는 것. 날짜와 맵으로만 정해져 누가 언제 물어도 같다.
-- 드문 것: rare_days일을 한 묶음으로 보고 묶음마다 하루를 골라 첫 자리에 놓는다. 나머지 자리는 흔한 것을 번갈아 놓는다.
create or replace function public.souvenir_spots_on(on_day date, place text)
returns table (x smallint, y smallint, souvenir text)
language sql stable set search_path = ''
as $$
  with cfg as (
    select coalesce((select c.value from public.content_settings c where c.key = 'souvenir.daily_spots' and c.enabled), 3)::integer as spots,
      greatest(coalesce((select c.value from public.content_settings c where c.key = 'souvenir.rare_days' and c.enabled), 4)::integer, 1) as days,
      on_day - date '2026-01-01' as n
  ), dice as (
    select cfg.spots,
      ('x' || substr(md5('rare:' || place || ':' || (cfg.n / cfg.days)), 1, 7))::bit(28)::integer % cfg.days = cfg.n % cfg.days as rare_day,
      ('x' || substr(md5('kind:' || place || ':' || on_day), 1, 7))::bit(28)::integer as roll
    from cfg
  ), spot as (
    select s.x, s.y, row_number() over (order by md5(on_day || ':' || s.map || ':' || s.x || ':' || s.y), s.x, s.y) as nth
    from public.content_souvenir_spots s where s.map = place and s.enabled
  ), kind as (
    select s.id, s.rare, row_number() over (partition by s.rare order by s.sort, s.id) - 1 as nth, count(*) over (partition by s.rare) as total
    from public.content_souvenirs s where s.map = place and s.enabled
  )
  select spot.x, spot.y, kind.id
  from dice
  join spot on spot.nth <= dice.spots
  join kind on case when dice.rare_day and spot.nth = 1 and exists (select 1 from kind k where k.rare)
      then kind.rare and kind.nth = dice.roll % kind.total
      else not kind.rare and kind.nth = (dice.roll + spot.nth) % kind.total end;
$$;

-- 내 도감: 켜진 종류 모두. 이름과 설명은 찾은 것만 준다.
create or replace function public.souvenir_book()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'map', s.map, 'rare', s.rare, 'found', p.player is not null, 'count', coalesce(p.count, 0))
      || case when p.player is null then '{}'::jsonb else jsonb_build_object('name', s.name, 'note', s.note) end order by s.sort, s.id)
    from public.content_souvenirs s
    left join public.player_souvenirs p on p.player = me and p.souvenir = s.id
    where s.enabled or p.player is not null
  ), '[]'::jsonb);
end;
$$;

-- 그 맵의 오늘(한국 날짜) 자리 가운데 내가 아직 줍지 않은 것과, 날짜가 바뀔 때까지 남은 시간(ms)
create or replace function public.souvenir_today(place text)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  local_now timestamp := now() at time zone 'Asia/Seoul';
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  return jsonb_build_object(
    'left', (extract(epoch from local_now::date + 1 - local_now) * 1000)::bigint,
    'spots', coalesce((
      select jsonb_agg(jsonb_build_object('x', t.x, 'y', t.y, 'id', t.souvenir) order by t.x, t.y)
      from public.souvenir_spots_on(local_now::date, place) t
      where not exists (select 1 from public.player_souvenir_picks k
        where k.player = me and k.day = local_now::date and k.map = place and k.x = t.x and k.y = t.y)
    ), '[]'::jsonb));
end;
$$;

-- 줍기: 저장된 내 맵과 자리가 그 칸에서 2칸 안이어야 한다. 화면이 보내는 것은 칸뿐이고, 무엇을 줍는지는 서버가 정한다.
create or replace function public.souvenir_pick(x integer, y integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
  p record;
  got public.content_souvenirs%rowtype;
  have integer;
  is_first boolean;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select f.map, f.x, f.y into p from public.profiles f where f.id = me;
  if p.map is null or souvenir_pick.x is null or souvenir_pick.y is null
    or greatest(abs(p.x::bigint - souvenir_pick.x), abs(p.y::bigint - souvenir_pick.y)) > 2 then
    raise exception 'not here';
  end if;
  select s.* into got from public.souvenir_spots_on(today, p.map) t join public.content_souvenirs s on s.id = t.souvenir
    where t.x = souvenir_pick.x and t.y = souvenir_pick.y;
  if not found then
    raise exception 'gone';
  end if;
  insert into public.player_souvenir_picks (player, day, map, x, y, souvenir)
    values (me, today, p.map, souvenir_pick.x, souvenir_pick.y, got.id)
    on conflict do nothing;
  if not found then
    raise exception 'already';
  end if;
  insert into public.player_souvenirs as b (player, souvenir, count) values (me, got.id, 1)
    on conflict (player, souvenir) do update set count = b.count + 1
    returning b.count, b.xmax = 0 into have, is_first;
  delete from public.player_souvenir_picks k where k.player = me and k.day < today - 7;
  return jsonb_build_object('id', got.id, 'map', got.map, 'rare', got.rare, 'found', true, 'count', have, 'name', got.name, 'note', got.note, 'first', is_first);
end;
$$;

-- 선물할 때 가방에서 뺀다(npc_gift만 부름). 돌려주는 꼴은 letter_gift_take와 같다.
create or replace function public.souvenir_take(who uuid, item text, amount integer)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  left_count integer;
begin
  if amount is null or amount < 1 then
    raise exception 'bad gift';
  end if;
  update public.player_souvenirs s set count = s.count - amount
    where s.player = who and s.souvenir = souvenir_take.item and s.count >= amount
    returning s.count into left_count;
  if not found then
    raise exception 'not enough';
  end if;
  return jsonb_build_object('kind', 'souvenir', 'item', item, 'count', amount, 'left', left_count);
end;
$$;

revoke all on function public.souvenir_spots_on(date, text), public.souvenir_take(uuid, text, integer),
  public.souvenir_book(), public.souvenir_today(text), public.souvenir_pick(integer, integer) from public, anon, authenticated;
grant execute on function public.souvenir_book(), public.souvenir_today(text), public.souvenir_pick(integer, integer) to authenticated;

-- ───────── 선물 ─────────
alter table public.content_gift_bundles drop constraint if exists content_gift_bundles_item_kind_check;
alter table public.content_gift_bundles add constraint content_gift_bundles_item_kind_check
  check (item_kind in ('stash', 'crop', 'potion', 'treat', 'souvenir'));

insert into public.content_gift_bundles (id, item_kind, item, count, sort) values
  ('sv_pine_cone', 'souvenir', 'pine_cone', 1, 101),
  ('sv_oak_leaf', 'souvenir', 'oak_leaf', 1, 102),
  ('sv_spring_gourd', 'souvenir', 'spring_gourd', 1, 103),
  ('sv_reed_head', 'souvenir', 'reed_head', 1, 104),
  ('sv_skipping_stone', 'souvenir', 'skipping_stone', 1, 105),
  ('sv_lake_float', 'souvenir', 'lake_float', 1, 106),
  ('sv_maple_leaf', 'souvenir', 'maple_leaf', 1, 107),
  ('sv_acorn', 'souvenir', 'acorn', 1, 108),
  ('sv_winged_seed', 'souvenir', 'winged_seed', 1, 109),
  ('sv_wool_glove', 'souvenir', 'wool_glove', 1, 110),
  ('sv_fir_sprig', 'souvenir', 'fir_sprig', 1, 111),
  ('sv_snow_compass', 'souvenir', 'snow_compass', 1, 112),
  ('sv_mosaic_chip', 'souvenir', 'mosaic_chip', 1, 113),
  ('sv_ritual_cup', 'souvenir', 'ritual_cup', 1, 114),
  ('sv_fig_seal', 'souvenir', 'fig_seal', 1, 115),
  ('sv_rope_knot', 'souvenir', 'rope_knot', 1, 116),
  ('sv_cabin_key', 'souvenir', 'cabin_key', 1, 117),
  ('sv_wreck_pulley', 'souvenir', 'wreck_pulley', 1, 118),
  ('sv_sulfur_bead', 'souvenir', 'sulfur_bead', 1, 119),
  ('sv_camellia_soap', 'souvenir', 'camellia_soap', 1, 120),
  ('sv_spring_egg', 'souvenir', 'spring_egg', 1, 121),
  ('sv_pump_handle', 'souvenir', 'pump_handle', 1, 122),
  ('sv_pigment_cake', 'souvenir', 'pigment_cake', 1, 123),
  ('sv_mural_shard', 'souvenir', 'mural_shard', 1, 124),
  ('sv_sundial_pin', 'souvenir', 'sundial_pin', 1, 125),
  ('sv_blossom_pin', 'souvenir', 'blossom_pin', 1, 126),
  ('sv_sky_armillary', 'souvenir', 'sky_armillary', 1, 127),
  ('sv_pandanus_fruit', 'souvenir', 'pandanus_fruit', 1, 128),
  ('sv_sea_sponge', 'souvenir', 'sea_sponge', 1, 129),
  ('sv_toy_canoe', 'souvenir', 'toy_canoe', 1, 130),
  ('sv_date_cluster', 'souvenir', 'date_cluster', 1, 131),
  ('sv_desert_rose', 'souvenir', 'desert_rose', 1, 132),
  ('sv_sand_idol_head', 'souvenir', 'sand_idol_head', 1, 133),
  ('sv_tea_fruit', 'souvenir', 'tea_fruit', 1, 134),
  ('sv_bamboo_flask', 'souvenir', 'bamboo_flask', 1, 135),
  ('sv_pagoda_bell', 'souvenir', 'pagoda_bell', 1, 136),
  ('sv_lava_drop', 'souvenir', 'lava_drop', 1, 137),
  ('sv_obsidian_fan', 'souvenir', 'obsidian_fan', 1, 138),
  ('sv_crater_thermo', 'souvenir', 'crater_thermo', 1, 139),
  ('sv_kite_tail', 'souvenir', 'kite_tail', 1, 140),
  ('sv_wind_cog', 'souvenir', 'wind_cog', 1, 141),
  ('sv_toy_windmill', 'souvenir', 'toy_windmill', 1, 142),
  ('sv_gull_feather', 'souvenir', 'gull_feather', 1, 143),
  ('sv_sea_glass', 'souvenir', 'sea_glass', 1, 144),
  ('sv_beacon_lens', 'souvenir', 'beacon_lens', 1, 145),
  ('sv_salt_hex', 'souvenir', 'salt_hex', 1, 146),
  ('sv_train_spring', 'souvenir', 'train_spring', 1, 147),
  ('sv_train_whistle', 'souvenir', 'train_whistle', 1, 148),
  ('sv_snow_goggles', 'souvenir', 'snow_goggles', 1, 149),
  ('sv_moss_vial', 'souvenir', 'moss_vial', 1, 150),
  ('sv_glacier_core', 'souvenir', 'glacier_core', 1, 151),
  ('sv_spore_pouch', 'souvenir', 'spore_pouch', 1, 152),
  ('sv_snail_shell', 'souvenir', 'snail_shell', 1, 153),
  ('sv_mycelium_core', 'souvenir', 'mycelium_core', 1, 154),
  ('sv_sky_propeller', 'souvenir', 'sky_propeller', 1, 155),
  ('sv_rainbow_drop', 'souvenir', 'rainbow_drop', 1, 156),
  ('sv_falls_medal', 'souvenir', 'falls_medal', 1, 157)
on conflict (id) do nothing;

insert into public.content_gift_prefs (npc_id, bundle_id) values
  ('resident_01', 'sv_reed_head'), ('resident_01', 'sv_skipping_stone'), ('resident_01', 'sv_lake_float'),
  ('resident_02', 'sv_bamboo_flask'), ('resident_02', 'sv_cabin_key'), ('resident_02', 'sv_date_cluster'),
  ('resident_03', 'sv_oak_leaf'), ('resident_03', 'sv_tea_fruit'), ('resident_03', 'sv_maple_leaf'),
  ('resident_04', 'sv_lake_float'), ('resident_04', 'sv_rope_knot'), ('resident_04', 'sv_sea_sponge'),
  ('resident_05', 'sv_mosaic_chip'), ('resident_05', 'sv_sky_armillary'), ('resident_05', 'sv_snow_goggles'),
  ('resident_06', 'sv_fig_seal'), ('resident_06', 'sv_maple_leaf'), ('resident_06', 'sv_sundial_pin'),
  ('resident_07', 'sv_wreck_pulley'), ('resident_07', 'sv_wind_cog'), ('resident_07', 'sv_obsidian_fan'),
  ('resident_08', 'sv_snow_compass'), ('resident_08', 'sv_blossom_pin'), ('resident_08', 'sv_sea_glass'),
  ('resident_09', 'sv_pigment_cake'), ('resident_09', 'sv_mural_shard'), ('resident_09', 'sv_rainbow_drop'),
  ('resident_10', 'sv_crater_thermo'), ('resident_10', 'sv_snow_goggles'), ('resident_10', 'sv_kite_tail'),
  ('resident_11', 'sv_ritual_cup'), ('resident_11', 'sv_spring_egg'), ('resident_11', 'sv_pandanus_fruit'),
  ('resident_12', 'sv_cabin_key'), ('resident_12', 'sv_bamboo_flask'), ('resident_12', 'sv_beacon_lens'),
  ('resident_13', 'sv_sea_sponge'), ('resident_13', 'sv_spore_pouch'), ('resident_13', 'sv_toy_canoe'),
  ('shopkeeper', 'sv_spring_gourd'), ('shopkeeper', 'sv_mosaic_chip'), ('shopkeeper', 'sv_salt_hex'),
  ('smith', 'sv_train_whistle'), ('smith', 'sv_wind_cog'), ('smith', 'sv_obsidian_fan'),
  ('apprentice', 'sv_pagoda_bell'), ('apprentice', 'sv_lava_drop'), ('apprentice', 'sv_desert_rose'),
  ('labor', 'sv_glacier_core'), ('labor', 'sv_salt_hex'), ('labor', 'sv_sundial_pin'),
  ('coop', 'sv_winged_seed'), ('coop', 'sv_acorn'), ('coop', 'sv_date_cluster'),
  ('doctor', 'sv_wool_glove'), ('doctor', 'sv_camellia_soap'), ('doctor', 'sv_blossom_pin'),
  ('clerk', 'sv_sky_armillary'), ('clerk', 'sv_ritual_cup'), ('clerk', 'sv_skipping_stone'),
  ('dealer-ladder', 'sv_glacier_core'), ('dealer-ladder', 'sv_pump_handle'), ('dealer-ladder', 'sv_moss_vial'),
  ('dealer-oddeven', 'sv_sea_glass'), ('dealer-oddeven', 'sv_desert_rose'), ('dealer-oddeven', 'sv_rainbow_drop'),
  ('host-snail', 'sv_mycelium_core'), ('host-snail', 'sv_snail_shell'), ('host-snail', 'sv_tea_fruit'),
  ('barista', 'sv_spring_egg'), ('barista', 'sv_acorn'), ('barista', 'sv_pandanus_fruit')
on conflict (npc_id, bundle_id) do nothing;

CREATE OR REPLACE FUNCTION public.npc_gift(npc text, bundle text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  allowed text[] := public.npc_maps(npc_gift.npc);
  here text;
  b public.content_gift_bundles%rowtype;
  a public.content_affinity_actions%rowtype;
  liked boolean;
  pts integer;
  gain integer;
  taken jsonb;
  now_points integer;
  line text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if allowed is null then
    raise exception 'unknown npc';
  end if;
  -- 계정 줄을 잠가 한 계정의 쌓기 요청을 줄 세운다(계정 하루 상한을 함께 봄)
  select p.map into here from public.profiles p where p.id = me for update;
  if here is null or not (here = any (allowed)) then
    raise exception 'not here';
  end if;
  select * into b from public.content_gift_bundles g where g.id = npc_gift.bundle and g.enabled;
  if not found then
    raise exception 'unknown bundle';
  end if;
  select * into a from public.content_affinity_actions c where c.action = 'gift' and c.enabled;
  if not found then
    raise exception 'off';
  end if;
  liked := exists (select 1 from public.content_gift_prefs f where f.npc_id = npc_gift.npc and f.bundle_id = b.id and f.enabled);
  pts := case when liked then coalesce(a.preferred_points, a.points) else a.points end;
  -- 상한을 먼저 본다(모자라면 여기서 거절, 아래 물건 빼기까지 같은 트랜잭션이라 물건이 모자라면 점수도 되돌아감)
  gain := public.npc_add_points(me, npc_gift.npc, 'gift', pts);
  -- 기념품은 편지로 보낼 수 없어 편지와 함께 쓰는 letter_gift_take에 넣지 않고 따로 뺀다(2026-12-24)
  if b.item_kind = 'souvenir' then
    taken := public.souvenir_take(me, b.item, b.count);
  else
    taken := public.letter_gift_take(me, jsonb_build_object('kind', b.item_kind, 'item', b.item, 'count', b.count)
      || case when b.item_kind = 'crop' then jsonb_build_object('grade', 'normal') else '{}'::jsonb end);
  end if;
  -- 마지막 선물(NPC AI 대화의 소식에 씀)
  update public.npc_affinity f set last_gift = b.id, last_gift_day = (now() at time zone 'Asia/Seoul')::date where f.player = me and f.npc = npc_gift.npc;
  select f.points into now_points from public.npc_affinity f where f.player = me and f.npc = npc_gift.npc;
  -- 고마움 대사 한 줄(weight 무게로 고름)
  select l.text into line from public.content_lines l
    where l.speaker = npc_gift.npc and l.slot = case when liked then 'thanks_liked' else 'thanks' end and l.enabled
    order by -ln(1.0 - random()) / l.weight
    limit 1;
  return jsonb_build_object('points', now_points, 'gain', gain, 'preferred', liked, 'line', line, 'taken', taken);
end;
$function$;

CREATE OR REPLACE FUNCTION public.ai_talk_facts(who uuid, target_npc text, today date, cfg jsonb)
 RETURNS TABLE(key text, say text, weight numeric)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with me as (
    select p.*, today - public.ai_num(cfg, 'ai.facts_days', 14)::integer as since from public.profiles p where p.id = who
  ), happened as (
    select 'map:' || v.map as key, (v.first_at at time zone 'Asia/Seoul')::date as day, v.name || '에 다녀옴' as say
    from public.player_map_visits v where v.player = who
    union all
    select 'gift:' || a.last_gift_day || ':' || a.last_gift, a.last_gift_day, '이 NPC에게 선물을 줌: ' || coalesce(
      case g.item_kind when 'stash' then (select l.name from public.loot l where l.item = g.item)
        when 'crop' then (select c.name from public.crops c where c.id = g.item)
        when 'potion' then (select o.name from public.potions o where o.id = g.item)
        when 'treat' then '펫 간식'
        when 'souvenir' then (select s.name from public.content_souvenirs s where s.id = g.item) end, '작은 물건')
    from public.npc_affinity a join public.content_gift_bundles g on g.id = a.last_gift
    where a.player = who and a.npc = target_npc and a.last_gift_day < today
    union all
    select 'forge:' || p.best_forge, (p.best_forge_at at time zone 'Asia/Seoul')::date, '무기를 +' || p.best_forge || '까지 강화함'
    from me p where p.best_forge >= 5 and p.best_forge_at is not null
    union all
    select 'boss:' || b.zone, (b.first_at at time zone 'Asia/Seoul')::date, '모험에서 보스를 이김: ' || z.name
    from public.adventure_bosses b join public.adventure_zones z on z.id = b.zone where b.player = who
  )
  select h.key, public.ai_day_word(today - h.day) || ' ' || h.say, 3
  from (select x.*, row_number() over (partition by split_part(x.key, ':', 1) order by x.day desc, x.key) as nth from happened x, me where x.day between me.since and today) h
  where h.nth <= 3
  union all
  select 'level:' || floor(p.level), '플레이어의 지금 레벨은 ' || floor(p.level), 1 from me p where p.level between 10 and 9999999
  union all
  -- 펫 이름은 플레이어가 지은 글이라 글자와 낱말을 보고, 닉네임이 들어 있으면 이름을 뺀다
  select 'pet:' || k.kind || ':' || coalesce(k.name, ''), '플레이어가 키우는 펫: ' || k.kind || coalesce(', 이름은 ' || k.name, ''), 1
  from (
    select n.kind, case when c.name <> n.kind and c.name ~ '^[가-힣A-Za-z0-9 ]+$' and public.ai_talk_bad_words(c.name, null) is null
        and strpos(lower(replace(c.name, ' ', '')), lower(replace(p.nickname, ' ', ''))) = 0
        and strpos(lower(replace(p.nickname, ' ', '')), lower(replace(c.name, ' ', ''))) = 0 then c.name end as name
    from me p
    join (values ('dog', '황토색 강아지'), ('dog_brown', '갈색 강아지'), ('cat', '고양이'), ('blackcat', '검은 고양이'),
      ('rabbit', '토끼'), ('fox', '여우'), ('panda', '판다'), ('penguin', '펭귄')) n(id, kind) on n.id = p.pet
    left join public.pet_care c on c.player = p.id
  ) k
  union all
  select 'home', '플레이어는 빌라에 방이 있음', 1 from me p where exists (select 1 from public.villa_rooms r where r.owner = p.id)
  union all
  select 'farm:' || f.crop, '플레이어가 농장에 심어 둔 것: ' || c.name, 1
  from (select l.crop from public.farm_plots l where l.owner = who and l.crop is not null order by l.planted_at desc nulls last limit 1) f
  join public.crops c on c.id = f.crop;
$function$;

notify pgrst, 'reload schema';

commit;

-- ───────── 확인: 모든 칸 true ─────────
select
  (select count(*) >= 57 and count(distinct s.map) >= 19 from public.content_souvenirs s) as "종류_57",
  not exists (select 1 from public.content_souvenirs s where s.enabled group by s.map having count(*) filter (where s.rare) = 0 or count(*) filter (where not s.rare) = 0) as "맵마다_흔한것_드문것",
  (select count(*) >= 228 from public.content_souvenir_spots) as "자리_있음",
  -- 금지 표의 '1'은 길 끝, 다리, 계단, 물, 막힌 칸이다
  not exists (select 1 from public.content_souvenir_spots s left join public.map_closed_rows r on r.map = s.map and r.y = s.y
    where s.enabled and coalesce(substr(r.cells, s.x + 1, 1), '1') <> '0') as "자리_빈_땅",
  (select count(*) = 2 from public.content_settings where key in ('souvenir.daily_spots', 'souvenir.rare_days')) as "설정_둘",
  (select count(*) >= 57 from public.content_gift_bundles g join public.content_souvenirs s on s.id = g.item where g.item_kind = 'souvenir') as "선물_57",
  (select count(*) >= 72 from public.content_gift_prefs f join public.content_gift_bundles g on g.id = f.bundle_id where g.item_kind = 'souvenir') as "좋아하는것",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 4
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('content_souvenirs', 'content_souvenir_spots', 'player_souvenirs', 'player_souvenir_picks')) as "새_표_닫힘",
  (select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.souvenir_book()', 'public.souvenir_today(text)', 'public.souvenir_pick(integer,integer)', 'public.npc_gift(text,text)']) f) as "로그인만_부름",
  (select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute'))
    from unnest(array['public.souvenir_spots_on(date,text)', 'public.souvenir_take(uuid,text,integer)', 'public.letter_gift_take(uuid,jsonb)', 'public.ai_talk_facts(uuid,text,date,jsonb)']) f) as "속_함수_닫힘",
  (select position('souvenir' in p.prosrc) = 0 from pg_proc p where p.oid = 'public.letter_gift_take(uuid,jsonb)'::regprocedure) as "편지_그대로",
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
