-- NPC의 하루 부탁(2026-12-24): 하루(한국 시각)에 한 명이 물건 하나를 부탁한다. 건네면 골드와 친밀도를 받는다. 안 들어줘도 잃는 것이 없다.
--
-- 바뀌는 것
--   1. 새 표 넷(모두 잠금, 함수로만 드나듦)
--      content_favor_items  부탁할 수 있는 물건(종류, 물건, 수, 받는 골드). 골드는 2026-12-24 운영 값으로 그 물건을 파는 값의 1.5배다
--      content_favor_wants  누가 어느 물건을 부탁하는지(무게가 클수록 자주)
--      content_favor_lines  부탁하는 말과 고마워하는 말(사람마다 두 줄씩). {물건}은 "당근 4개"처럼 바뀐다
--      player_favors        사람마다 하루 한 줄(누가, 무엇을, 몇 개, 골드, 건넨 때)
--   2. 새 함수: favor_today(오늘의 부탁. 없으면 서버가 정해 적고 그날은 바뀌지 않음), favor_give(건네기)
--      누가 부탁하는지: 한 번이라도 말을 해 본 NPC 가운데서(없으면 시작마을 주민), 어제와 다른 사람과 다른 물건을 먼저 고른다.
--   3. 친밀도: content_affinity_actions에 favor 줄(+2, 한 NPC 하루 1번 2점, 계정 하루 1번 2점). 점수는 지금 있는 npc_add_points가 올리므로
--      하루 상한(한 NPC에게 대화 밖 2점, 계정 6점)을 그대로 따른다. 상한에 걸리면 들어가는 만큼만 오르고(0일 수도 있음) 골드는 그대로 받는다.
--   4. 설정 한 줄: favor.on(1이면 켬, 0이면 부탁이 나오지 않음)
-- 바뀌지 않는 것: 선물, 대화 점수, 파는 값. 음식은 요리가 들어간 뒤 content_favor_items의 item_kind 제약과 favor_give에 한 갈래를 더하면 된다.
--
-- 두 번 실행해도 같은 결과다(줄은 없을 때만 넣는다. 관리 화면에서 고친 값을 덮지 않는다).
-- 되돌리기: D:\its-sandbox-notes\open-sql\rollback\20261227210000_favors_rollback.sql

begin;
set local lock_timeout = '5s';

-- ───────── 1. 표 ─────────
create table if not exists public.content_favor_items (
  id text primary key check (id ~ '^[a-z0-9_]{2,30}$'),
  item_kind text not null check (item_kind in ('crop', 'stash', 'fish')),
  item text not null check (item ~ '^[a-z0-9_]{1,40}$'),
  count integer not null check (count between 1 and 99),
  gold integer not null check (gold between 0 and 100000),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.content_favor_items is 'NPC가 부탁할 수 있는 물건. gold는 건넸을 때 받는 골드(그 물건을 파는 값의 1.5배로 넣어 둠).';
comment on column public.content_favor_items.item_kind is 'crop 작물(보통 등급), stash 작업장 자원, fish 낚은 물고기';

create table if not exists public.content_favor_wants (
  npc_id text not null references public.content_npcs (id),
  favor_id text not null references public.content_favor_items (id),
  weight integer not null default 1 check (weight between 1 and 10),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (npc_id, favor_id)
);

create table if not exists public.content_favor_lines (
  npc_id text not null references public.content_npcs (id),
  kind text not null check (kind in ('ask', 'thanks')),
  sort smallint not null check (sort between 1 and 9),
  text text not null check (char_length(text) between 1 and 80),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (npc_id, kind, sort)
);
comment on table public.content_favor_lines is '부탁하는 말(ask)과 고마워하는 말(thanks). ask의 {물건}은 "당근 4개"처럼 바뀝니다(끝 글자에 받침이 없으니 뒤에 가, 를을 씁니다).';

create table if not exists public.player_favors (
  player uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  npc text not null references public.content_npcs (id),
  favor_id text not null,
  item_kind text not null,
  item text not null,
  count integer not null,
  gold integer not null,
  line integer not null default 0,
  done_at timestamptz,
  gain integer,
  primary key (player, day)
);

alter table public.content_favor_items enable row level security;
alter table public.content_favor_wants enable row level security;
alter table public.content_favor_lines enable row level security;
alter table public.player_favors enable row level security;
revoke all on public.content_favor_items, public.content_favor_wants, public.content_favor_lines, public.player_favors from public, anon, authenticated;

create or replace trigger content_touch before update on public.content_favor_items for each row execute function public.content_touch('id');
create or replace trigger content_touch before update on public.content_favor_wants for each row execute function public.content_touch('npc_id');
create or replace trigger content_touch before update on public.content_favor_lines for each row execute function public.content_touch('npc_id');

-- ───────── 2. 값 ─────────
insert into public.content_settings (key, value, min_value, max_value, note) values
  ('favor.on', 1, 0, 1, 'NPC의 하루 부탁: 1이면 켬, 0이면 부탁이 나오지 않음')
on conflict (key) do nothing;

insert into public.content_affinity_actions (action, target, points, preferred_points, npc_daily_times, npc_daily_points, account_daily_times, account_daily_points, note) values
  ('favor', 'both', 2, null, 1, 2, 1, 2, '하루 부탁: 들어주면 +2. 하루 한 번. 한 NPC에게 대화 밖으로 오르는 하루 2점 안에서만 오른다.')
on conflict (action) do nothing;

-- 받는 골드 = 2026-12-24 운영 값으로 그 물건을 파는 값 × 수 × 1.5 (작물 crops.sell_price, 자원 loot.price, 물고기 fish_kinds.price)
insert into public.content_favor_items (id, item_kind, item, count, gold, note) values
  ('carrot_4', 'crop', 'carrot', 4, 420, '70 × 4 × 1.5'),
  ('potato_2', 'crop', 'potato', 2, 840, '280 × 2 × 1.5'),
  ('onion_2', 'crop', 'onion', 2, 1680, '560 × 2 × 1.5'),
  ('tomato_1', 'crop', 'tomato', 1, 1365, '910 × 1 × 1.5'),
  ('plain_rock_10', 'stash', 'plain_rock', 10, 45, '3 × 10 × 1.5'),
  ('chewed_rock_6', 'stash', 'chewed_rock', 6, 45, '5 × 6 × 1.5'),
  ('roadside_grass_15', 'stash', 'roadside_grass', 15, 45, '2 × 15 × 1.5'),
  ('unknown_mushroom_5', 'stash', 'unknown_mushroom', 5, 45, '6 × 5 × 1.5'),
  ('lone_sock_8', 'stash', 'lone_sock', 8, 36, '3 × 8 × 1.5'),
  ('chicken_radish_3', 'stash', 'chicken_radish', 3, 54, '12 × 3 × 1.5'),
  ('wet_firewood_10', 'stash', 'wet_firewood', 10, 60, '4 × 10 × 1.5'),
  ('old_chopstick_6', 'stash', 'old_chopstick', 6, 63, '7 × 6 × 1.5'),
  ('silent_friend_3', 'stash', 'silent_friend', 3, 54, '12 × 3 × 1.5'),
  ('empty_bottle_8', 'stash', 'empty_bottle', 8, 60, '5 × 8 × 1.5'),
  ('rebel_carp_3', 'stash', 'rebel_carp', 3, 90, '20 × 3 × 1.5'),
  ('minnow_1', 'fish', 'minnow', 1, 375, '250 × 1 × 1.5'),
  ('carp_1', 'fish', 'carp', 1, 375, '250 × 1 × 1.5'),
  ('horse_mackerel_1', 'fish', 'horse_mackerel', 1, 375, '250 × 1 × 1.5'),
  ('mackerel_1', 'fish', 'mackerel', 1, 375, '250 × 1 × 1.5'),
  ('catfish_1', 'fish', 'catfish', 1, 750, '500 × 1 × 1.5')
on conflict (id) do nothing;

insert into public.content_favor_wants (npc_id, favor_id)
select v.npc_id, v.favor_id from (values
  ('resident_01', 'minnow_1'), ('resident_01', 'carp_1'), ('resident_01', 'rebel_carp_3'),
  ('resident_02', 'potato_2'), ('resident_02', 'onion_2'), ('resident_02', 'carrot_4'),
  ('resident_03', 'roadside_grass_15'), ('resident_03', 'carrot_4'), ('resident_03', 'tomato_1'),
  ('resident_04', 'carp_1'), ('resident_04', 'minnow_1'), ('resident_04', 'empty_bottle_8'),
  ('resident_05', 'unknown_mushroom_5'), ('resident_05', 'lone_sock_8'), ('resident_05', 'chicken_radish_3'),
  ('resident_06', 'silent_friend_3'), ('resident_06', 'potato_2'), ('resident_06', 'unknown_mushroom_5'),
  ('resident_07', 'old_chopstick_6'), ('resident_07', 'chewed_rock_6'), ('resident_07', 'wet_firewood_10'),
  ('resident_08', 'minnow_1'), ('resident_08', 'wet_firewood_10'), ('resident_08', 'onion_2'),
  ('resident_09', 'tomato_1'), ('resident_09', 'plain_rock_10'), ('resident_09', 'roadside_grass_15'),
  ('resident_10', 'potato_2'), ('resident_10', 'carp_1'), ('resident_10', 'carrot_4'),
  ('resident_11', 'chicken_radish_3'), ('resident_11', 'tomato_1'), ('resident_11', 'unknown_mushroom_5'),
  ('resident_12', 'wet_firewood_10'), ('resident_12', 'rebel_carp_3'), ('resident_12', 'onion_2'),
  ('resident_13', 'potato_2'), ('resident_13', 'chicken_radish_3'), ('resident_13', 'lone_sock_8'),
  ('shopkeeper', 'empty_bottle_8'), ('shopkeeper', 'old_chopstick_6'), ('shopkeeper', 'plain_rock_10'),
  ('smith', 'chewed_rock_6'), ('smith', 'plain_rock_10'), ('smith', 'wet_firewood_10'),
  ('apprentice', 'plain_rock_10'), ('apprentice', 'wet_firewood_10'), ('apprentice', 'minnow_1'),
  ('labor', 'old_chopstick_6'), ('labor', 'lone_sock_8'), ('labor', 'roadside_grass_15'),
  ('coop', 'carrot_4'), ('coop', 'potato_2'), ('coop', 'onion_2'), ('coop', 'tomato_1'),
  ('doctor', 'carrot_4'), ('doctor', 'unknown_mushroom_5'), ('doctor', 'tomato_1'),
  ('clerk', 'potato_2'), ('clerk', 'empty_bottle_8'), ('clerk', 'carp_1'),
  ('dealer-ladder', 'old_chopstick_6'), ('dealer-ladder', 'horse_mackerel_1'), ('dealer-ladder', 'onion_2'),
  ('dealer-oddeven', 'catfish_1'), ('dealer-oddeven', 'chewed_rock_6'), ('dealer-oddeven', 'carrot_4'),
  ('host-snail', 'roadside_grass_15'), ('host-snail', 'minnow_1'), ('host-snail', 'unknown_mushroom_5'),
  ('barista', 'potato_2'), ('barista', 'onion_2'), ('barista', 'mackerel_1'),
  ('lightkeeper', 'horse_mackerel_1'), ('lightkeeper', 'mackerel_1'), ('lightkeeper', 'wet_firewood_10'),
  ('teahouse', 'roadside_grass_15'), ('teahouse', 'unknown_mushroom_5'), ('teahouse', 'carrot_4'),
  ('explorer', 'wet_firewood_10'), ('explorer', 'potato_2'), ('explorer', 'plain_rock_10'),
  ('stargazer', 'silent_friend_3'), ('stargazer', 'onion_2'), ('stargazer', 'tomato_1'),
  ('excavator', 'plain_rock_10'), ('excavator', 'chewed_rock_6'), ('excavator', 'old_chopstick_6'),
  ('windmiller', 'carrot_4'), ('windmiller', 'potato_2'), ('windmiller', 'roadside_grass_15'),
  ('herbalist', 'unknown_mushroom_5'), ('herbalist', 'roadside_grass_15'), ('herbalist', 'carp_1'),
  ('ferryman', 'carp_1'), ('ferryman', 'minnow_1'), ('ferryman', 'catfish_1')
) v (npc_id, favor_id)
where exists (select 1 from public.content_npcs n where n.id = v.npc_id)
on conflict (npc_id, favor_id) do nothing;

insert into public.content_favor_lines (npc_id, kind, sort, text)
select v.npc_id, v.kind, v.sort, v.text from (values
  ('resident_01', 'ask', 1, $q${물건}가 좀 필요한데, 구해다 줄 수 있겠나.$q$), ('resident_01', 'ask', 2, $q$오늘은 {물건}를 찾고 있다네. 있으면 좀 나눠 주게.$q$),
  ('resident_01', 'thanks', 1, $q$고맙네. 잘 쓰겠구먼.$q$), ('resident_01', 'thanks', 2, $q$덕분에 수월해졌네. 고맙구먼.$q$),
  ('resident_02', 'ask', 1, $q${물건}가 필요한데, 좀 구해다 줄래?$q$), ('resident_02', 'ask', 2, $q$마침 {물건}가 떨어졌지 뭐야. 있으면 좀 줘.$q$),
  ('resident_02', 'thanks', 1, $q$고마워. 잘 쓸게.$q$), ('resident_02', 'thanks', 2, $q$딱 필요했던 거야. 고마워.$q$),
  ('resident_03', 'ask', 1, $q${물건}를 구하고 있어요. 혹시 있으면 나눠 주실 수 있어요?$q$), ('resident_03', 'ask', 2, $q$오늘은 {물건}가 필요하더라고요. 부탁드려도 될까요?$q$),
  ('resident_03', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('resident_03', 'thanks', 2, $q$덕분에 일이 수월해졌어요. 고마워요.$q$),
  ('resident_04', 'ask', 1, $q${물건}를 구하고 있습니다. 혹시 부탁드려도 되겠습니까.$q$), ('resident_04', 'ask', 2, $q${물건}가 필요한데 아직 구하지 못했습니다. 도와주실 수 있겠습니까.$q$),
  ('resident_04', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('resident_04', 'thanks', 2, $q$덕분에 해결했습니다. 고맙습니다.$q$),
  ('resident_05', 'ask', 1, $q${물건}를 찾고 있어요. 혹시 구해 주실 수 있어요?$q$), ('resident_05', 'ask', 2, $q${물건}가 있으면 좀 나눠 주실래요? 써 보고 싶은 데가 있거든요.$q$),
  ('resident_05', 'thanks', 1, $q$고마워요! 잘 쓸게요.$q$), ('resident_05', 'thanks', 2, $q$딱 필요했어요. 고마워요.$q$),
  ('resident_06', 'ask', 1, $q${물건}가 필요해요. 부탁해도 될까요.$q$), ('resident_06', 'ask', 2, $q${물건}를 구하는 중이에요. 있으면 나눠 주세요.$q$),
  ('resident_06', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('resident_06', 'thanks', 2, $q$도움이 됐어요. 고마워요.$q$),
  ('resident_07', 'ask', 1, $q${물건}가 필요합니다. 구해 주실 수 있겠습니까.$q$), ('resident_07', 'ask', 2, $q${물건}를 살펴볼 일이 있습니다. 부탁드려도 되겠습니까.$q$),
  ('resident_07', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('resident_07', 'thanks', 2, $q$덕분에 궁금한 게 풀리겠습니다. 고맙습니다.$q$),
  ('resident_08', 'ask', 1, $q${물건}가 필요한데, 부탁해도 괜찮을까요.$q$), ('resident_08', 'ask', 2, $q${물건}를 구하고 있어요. 있으면 나눠 주세요.$q$),
  ('resident_08', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('resident_08', 'thanks', 2, $q$덕분에 편해졌어요. 고마워요.$q$),
  ('resident_09', 'ask', 1, $q${물건}가 필요해요. 구해 주실 수 있어요?$q$), ('resident_09', 'ask', 2, $q${물건}를 보고 그리고 싶은 게 있어요. 부탁해도 될까요?$q$),
  ('resident_09', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('resident_09', 'thanks', 2, $q$마음에 들어요. 고마워요.$q$),
  ('resident_10', 'ask', 1, $q${물건}가 필요합니다. 부탁드려도 되겠습니까.$q$), ('resident_10', 'ask', 2, $q${물건}를 구하고 있습니다. 도와주시면 좋겠습니다.$q$),
  ('resident_10', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('resident_10', 'thanks', 2, $q$큰 도움이 됐습니다. 고맙습니다.$q$),
  ('resident_11', 'ask', 1, $q${물건}가 필요해졌어요. 혹시 구해 주실 수 있어요?$q$), ('resident_11', 'ask', 2, $q${물건}를 찾는 중이에요. 있으면 나눠 주세요.$q$),
  ('resident_11', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('resident_11', 'thanks', 2, $q$덕분에 해결됐어요. 고마워요.$q$),
  ('resident_12', 'ask', 1, $q${물건}가 필요합니다. 부탁드립니다.$q$), ('resident_12', 'ask', 2, $q${물건}를 구해 주실 수 있겠습니까.$q$),
  ('resident_12', 'thanks', 1, $q$고맙습니다. 잘 쓰겠습니다.$q$), ('resident_12', 'thanks', 2, $q$도움이 됐습니다.$q$),
  ('resident_13', 'ask', 1, $q${물건}가 필요한데, 구해 주실 수 있을까요.$q$), ('resident_13', 'ask', 2, $q${물건}를 찾고 있어요. 천천히 주셔도 괜찮아요.$q$),
  ('resident_13', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('resident_13', 'thanks', 2, $q$덕분에 한시름 놓았어요. 고마워요.$q$),
  ('shopkeeper', 'ask', 1, $q${물건}가 필요한데, 구해 주실 수 있을까요.$q$), ('shopkeeper', 'ask', 2, $q${물건}를 찾고 있답니다. 있으면 나눠 주세요.$q$),
  ('shopkeeper', 'thanks', 1, $q$고맙습니다. 잘 쓸게요.$q$), ('shopkeeper', 'thanks', 2, $q$덕분에 도움이 됐답니다.$q$),
  ('smith', 'ask', 1, $q${물건}가 필요합니다. 구해 주십시오.$q$), ('smith', 'ask', 2, $q${물건}를 구하는 중입니다. 부탁드리지요.$q$),
  ('smith', 'thanks', 1, $q$고맙습니다. 잘 쓰겠습니다.$q$), ('smith', 'thanks', 2, $q$도움이 됐습니다.$q$),
  ('apprentice', 'ask', 1, $q${물건}가 필요한데, 구해 주실 수 있어요?$q$), ('apprentice', 'ask', 2, $q${물건}를 찾고 있거든요. 부탁드려도 될까요?$q$),
  ('apprentice', 'thanks', 1, $q$고마워요! 잘 쓸게요.$q$), ('apprentice', 'thanks', 2, $q$덕분에 하던 일을 이어 가겠어요. 고마워요.$q$),
  ('labor', 'ask', 1, $q${물건}가 필요합니다. 부탁드려도 되겠습니까.$q$), ('labor', 'ask', 2, $q${물건}를 구하고 있습니다. 도와주실 수 있겠습니까.$q$),
  ('labor', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('labor', 'thanks', 2, $q$덕분에 정리가 됐습니다. 고맙습니다.$q$),
  ('coop', 'ask', 1, $q${물건}가 필요하답니다. 구해 주실 수 있을까요.$q$), ('coop', 'ask', 2, $q${물건}를 찾고 있거든요. 부탁드려도 될까요.$q$),
  ('coop', 'thanks', 1, $q$고맙습니다. 잘 쓸게요.$q$), ('coop', 'thanks', 2, $q$덕분에 도움이 됐답니다.$q$),
  ('doctor', 'ask', 1, $q${물건}가 필요합니다. 부탁드려도 되겠습니까.$q$), ('doctor', 'ask', 2, $q${물건}를 구하고 있습니다. 여유가 있으시면 나눠 주시지요.$q$),
  ('doctor', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('doctor', 'thanks', 2, $q$도움이 됐습니다. 고맙습니다.$q$),
  ('clerk', 'ask', 1, $q${물건}가 필요합니다. 구해 주실 수 있겠습니까.$q$), ('clerk', 'ask', 2, $q${물건}를 구하는 중입니다. 부탁드려도 되겠습니까.$q$),
  ('clerk', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('clerk', 'thanks', 2, $q$덕분에 해결했습니다.$q$),
  ('dealer-ladder', 'ask', 1, $q${물건}가 필요합니다. 부탁드려도 되겠습니까.$q$), ('dealer-ladder', 'ask', 2, $q${물건}를 구해 주시면 좋겠습니다.$q$),
  ('dealer-ladder', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('dealer-ladder', 'thanks', 2, $q$도움이 됐습니다. 고맙습니다.$q$),
  ('dealer-oddeven', 'ask', 1, $q${물건}가 필요합니다. 구해 주실 수 있겠습니까.$q$), ('dealer-oddeven', 'ask', 2, $q${물건}를 찾고 있습니다. 부탁드리지요.$q$),
  ('dealer-oddeven', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('dealer-oddeven', 'thanks', 2, $q$덕분에 깔끔하게 해결했습니다.$q$),
  ('host-snail', 'ask', 1, $q${물건}가 필요한데, 구해 주실 수 있어요?$q$), ('host-snail', 'ask', 2, $q${물건}를 찾고 있거든요. 부탁해도 될까요?$q$),
  ('host-snail', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('host-snail', 'thanks', 2, $q$덕분에 도움이 됐어요.$q$),
  ('barista', 'ask', 1, $q${물건}가 필요한데, 혹시 구해 주실 수 있어요?$q$), ('barista', 'ask', 2, $q${물건}를 찾고 있거든요. 부탁드려도 될까요?$q$),
  ('barista', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('barista', 'thanks', 2, $q$딱 필요했거든요. 고마워요.$q$),
  ('lightkeeper', 'ask', 1, $q${물건}가 필요합니다. 부탁드려도 되겠습니까.$q$), ('lightkeeper', 'ask', 2, $q${물건}를 구해 주시면 좋겠습니다.$q$),
  ('lightkeeper', 'thanks', 1, $q$고맙습니다. 잘 쓰겠습니다.$q$), ('lightkeeper', 'thanks', 2, $q$도움이 됐습니다.$q$),
  ('teahouse', 'ask', 1, $q${물건}가 필요해요. 구해 주실 수 있을까요.$q$), ('teahouse', 'ask', 2, $q${물건}를 찾고 있네요. 부탁드려도 될까요.$q$),
  ('teahouse', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('teahouse', 'thanks', 2, $q$덕분에 마음이 놓이네요.$q$),
  ('explorer', 'ask', 1, $q${물건}가 필요하거든요. 구해 주실 수 있어요?$q$), ('explorer', 'ask', 2, $q${물건}를 챙겨 둬야 하거든요. 부탁해도 되죠?$q$),
  ('explorer', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('explorer', 'thanks', 2, $q$덕분에 준비가 끝났어요.$q$),
  ('stargazer', 'ask', 1, $q${물건}가 필요하네요. 부탁해도 될까요.$q$), ('stargazer', 'ask', 2, $q${물건}를 구하고 있어요. 있으면 나눠 주세요.$q$),
  ('stargazer', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('stargazer', 'thanks', 2, $q$도움이 됐네요. 고마워요.$q$),
  ('excavator', 'ask', 1, $q${물건}가 필요합니다. 구해 주실 수 있겠습니까.$q$), ('excavator', 'ask', 2, $q${물건}를 찾고 있습니다. 부탁드립니다.$q$),
  ('excavator', 'thanks', 1, $q$감사합니다. 잘 쓰겠습니다.$q$), ('excavator', 'thanks', 2, $q$도움이 됐습니다.$q$),
  ('windmiller', 'ask', 1, $q${물건}가 필요하거든요. 구해 주실 수 있어요?$q$), ('windmiller', 'ask', 2, $q${물건}를 찾고 있답니다. 부탁드려도 될까요?$q$),
  ('windmiller', 'thanks', 1, $q$고마워요. 잘 쓸게요.$q$), ('windmiller', 'thanks', 2, $q$덕분에 일이 수월해졌답니다.$q$),
  ('herbalist', 'ask', 1, $q${물건}가 필요하답니다. 구해 주실 수 있겠어요?$q$), ('herbalist', 'ask', 2, $q${물건}를 찾고 있지요. 부탁드려도 될까요.$q$),
  ('herbalist', 'thanks', 1, $q$고맙습니다. 잘 쓸게요.$q$), ('herbalist', 'thanks', 2, $q$덕분에 도움이 됐답니다.$q$),
  ('ferryman', 'ask', 1, $q${물건}가 필요하네. 구해다 줄 수 있겠는가.$q$), ('ferryman', 'ask', 2, $q${물건}를 찾고 있네. 있으면 좀 나눠 주게.$q$),
  ('ferryman', 'thanks', 1, $q$고맙네. 잘 쓰겠네.$q$), ('ferryman', 'thanks', 2, $q$덕분에 수월해졌군.$q$)
) v (npc_id, kind, sort, text)
where exists (select 1 from public.content_npcs n where n.id = v.npc_id)
on conflict (npc_id, kind, sort) do nothing;

-- ───────── 3. 함수 ─────────
-- 물건 이름과 수: "당근 4개", "피라미 1마리"
create or replace function public.favor_what(item_kind text, item text, amount integer)
returns text
language sql stable set search_path = ''
as $$
  select coalesce(case item_kind when 'crop' then (select c.name from public.crops c where c.id = item)
      when 'stash' then (select l.name from public.loot l where l.item = favor_what.item)
      when 'fish' then (select k.name from public.fish_kinds k where k.id = item) end, '물건')
    || ' ' || amount || case when item_kind = 'fish' then '마리' else '개' end;
$$;

-- 오늘의 부탁. 아직 없으면 정해서 적는다(그날은 바뀌지 않음). 부탁이 꺼져 있거나 부탁할 사람이 없으면 null.
create or replace function public.favor_today()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  local_now timestamp := now() at time zone 'Asia/Seoul';
  today date := local_now::date;
  r public.player_favors%rowtype;
  prev public.player_favors%rowtype;
  met boolean;
  who text;
  want public.content_favor_items%rowtype;
  have integer;
  what text;
  ask text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if coalesce((select c.value from public.content_settings c where c.key = 'favor.on' and c.enabled), 1) < 1 then
    return null;
  end if;
  select f.* into r from public.player_favors f where f.player = me and f.day = today;
  if not found then
    -- 한 계정의 요청을 줄 세운다
    perform 1 from public.profiles p where p.id = me for update;
    select f.* into prev from public.player_favors f where f.player = me and f.day < today order by f.day desc limit 1;
    -- 부탁할 수 있는 사람: 켜진 물건 줄이 있는 NPC. 말을 해 본 사람이 있으면 그 가운데서, 없으면 시작마을 주민 가운데서
    met := exists (select 1 from public.npc_affinity a join public.content_npcs n on n.id = a.npc where a.player = me and n.enabled
      and exists (select 1 from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id where w.npc_id = n.id and w.enabled and i.enabled));
    select n.id into who from public.content_npcs n
      where n.enabled
        and exists (select 1 from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id where w.npc_id = n.id and w.enabled and i.enabled)
        and case when met then exists (select 1 from public.npc_affinity a where a.player = me and a.npc = n.id)
          else n.kind = 'resident' and 'plains' = any (n.maps) end
      order by (n.id is not distinct from prev.npc), random() limit 1;
    if who is null then
      return null;
    end if;
    -- 물건: 어제와 다른 물건, 다른 종류를 먼저. 그다음은 무게대로
    select i.* into want from public.content_favor_wants w join public.content_favor_items i on i.id = w.favor_id
      where w.npc_id = who and w.enabled and i.enabled
      order by (i.id is not distinct from prev.favor_id), (i.item_kind is not distinct from prev.item_kind), -ln(1.0 - random()) / w.weight limit 1;
    insert into public.player_favors (player, day, npc, favor_id, item_kind, item, count, gold, line)
      values (me, today, who, want.id, want.item_kind, want.item, want.count, want.gold, floor(random() * 1000)::integer)
      on conflict (player, day) do nothing;
    select f.* into r from public.player_favors f where f.player = me and f.day = today;
    delete from public.player_favors f where f.player = me and f.day < today - 30;
  end if;
  what := public.favor_what(r.item_kind, r.item, r.count);
  have := coalesce(case r.item_kind
    when 'crop' then (select s.count from public.farm_stock s where s.player = me and s.kind = 'normal' and s.crop = r.item)
    when 'stash' then (select s.count from public.stash s where s.player = me and s.item = r.item)
    when 'fish' then (select s.count from public.fish_stock s where s.player = me and s.fish = r.item) end, 0);
  select l.text into ask from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'ask' and l.enabled
    order by l.sort offset r.line % greatest((select count(*) from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'ask' and l.enabled), 1)::integer limit 1;
  return jsonb_build_object(
    'day', today, 'npc', r.npc, 'name', (select n.name from public.content_npcs n where n.id = r.npc),
    'kind', r.item_kind, 'item', r.item, 'count', r.count, 'what', what, 'have', have, 'done', r.done_at is not null,
    'ask', replace(coalesce(ask, '{물건}'), '{물건}', what),
    'left', floor(extract(epoch from (today + 1)::timestamp - local_now) * 1000));
end;
$$;

-- 건넨다: 물건을 빼고 골드를 주고 친밀도를 올린다(하루 상한 안에서). 하루에 한 번만 된다.
create or replace function public.favor_give()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
  here text;
  r public.player_favors%rowtype;
  taken jsonb;
  left_count integer;
  pts integer;
  got integer := 0;
  total numeric;
  now_points integer;
  thanks text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if coalesce((select c.value from public.content_settings c where c.key = 'favor.on' and c.enabled), 1) < 1 then
    raise exception 'off';
  end if;
  -- 계정 줄을 잠가 한 계정의 요청을 줄 세운다(동시에 두 번 불러도 한 번만)
  select p.map into here from public.profiles p where p.id = me for update;
  select f.* into r from public.player_favors f where f.player = me and f.day = today for update;
  if not found then
    raise exception 'none';
  end if;
  if r.done_at is not null then
    raise exception 'done';
  end if;
  if here is null or not (here = any (public.npc_maps(r.npc))) then
    raise exception 'not here';
  end if;
  if r.item_kind = 'fish' then
    update public.fish_stock t set count = t.count - r.count where t.player = me and t.fish = r.item and t.count >= r.count
      returning t.count into left_count;
    if not found then
      raise exception 'not enough';
    end if;
    taken := jsonb_build_object('kind', 'fish', 'item', r.item, 'count', r.count, 'left', left_count);
  else
    taken := public.letter_gift_take(me, jsonb_build_object('kind', r.item_kind, 'item', r.item, 'count', r.count)
      || case when r.item_kind = 'crop' then jsonb_build_object('grade', 'normal') else '{}'::jsonb end);
  end if;
  -- 친밀도: 상한에 걸리면 들어가는 만큼만(2 → 1 → 0). 말을 해 본 적이 없으면 오르지 않는다.
  pts := coalesce((select c.points from public.content_affinity_actions c where c.action = 'favor' and c.enabled), 0);
  while pts > 0 loop
    begin
      got := public.npc_add_points(me, r.npc, 'favor', pts);
      exit;
    exception when raise_exception then
      got := 0;
      if sqlerrm <> 'limit' then
        exit;
      end if;
      pts := pts - 1;
    end;
  end loop;
  update public.profiles p set gold = p.gold + r.gold where p.id = me returning p.gold into total;
  update public.player_favors f set done_at = now(), gain = got where f.player = me and f.day = today;
  select a.points into now_points from public.npc_affinity a where a.player = me and a.npc = r.npc;
  select l.text into thanks from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'thanks' and l.enabled
    order by l.sort offset r.line % greatest((select count(*) from public.content_favor_lines l where l.npc_id = r.npc and l.kind = 'thanks' and l.enabled), 1)::integer limit 1;
  return jsonb_build_object('gold', total::text, 'earned', r.gold, 'points', now_points, 'gain', got, 'line', thanks, 'taken', taken,
    'what', public.favor_what(r.item_kind, r.item, r.count));
end;
$$;

revoke all on function public.favor_what(text, text, integer), public.favor_today(), public.favor_give() from public, anon, authenticated;
grant execute on function public.favor_today(), public.favor_give() to authenticated;

notify pgrst, 'reload schema';

commit;
