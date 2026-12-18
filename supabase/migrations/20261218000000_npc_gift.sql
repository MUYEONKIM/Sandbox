-- NPC 선물(2026-12-18, 코드 세션 37, 사용자 "3. NPC가 좋아하는 물건을 추가하고, 해당 물건을 줄 시 호감도가 조금 씩 오르도록 한다.", PM 전달).
-- 기획: 본 checkout docs/balance/ITS_NPC_DESIGN/CONTENT_DB_DESIGN_1212.md 3-9(선물 묶음·선호·쌓기 상한)·4-1(고마움 대사)·5절 npc_gift,
--       CHATGPT_REPLY_AFFINITY_PERKS2_1212.md I·I-1(숫자), CHATGPT_REPLY_GIFT_LINES_1212.md L(고마움 대사 48줄). 선물에 꼭 필요한 표만 만든다
--       (부탁·함께 앉기·다른 내용 옮기기는 이번에 하지 않음).
--
-- 하는 일:
--   1. 사용자가 Studio에서 고치는 표(로그인한 사람은 읽기만, 쓰기는 Studio·SQL Editor만):
--      content_affinity_actions  대화 말고 친밀도를 쌓는 방법. 이번에는 gift 한 줄: 보통 묶음 +1, 그 NPC가 좋아하는 묶음 +2,
--                                NPC 한 명에게 하루 1번·2점, 계정 전체 하루 2번·4점, 주민·직업 NPC 모두(target both), 켬.
--                                (대화 +3은 이 표가 아니라 npc_talk 규칙 그대로다.)
--      content_gift_bundles      받는 선물 묶음 여섯: fish 말 안 듣는 붕어 10, mushroom 이름 모를 버섯 40, carrot 당근 4, potato 감자 2,
--                                potion 작은 체력 포션 2, treat 펫 간식 1. 작물은 일반 등급만 뺀다(칭찬·비난 작물은 받지 않음).
--      content_gift_prefs        NPC가 좋아하는 묶음 24줄(주민 13, 직업 NPC 11. 농장 농협 직원은 coop과 같은 사람).
--      content_lines             대사 한 줄. 이번에는 고마움 대사 48줄만(slot thanks 보통, thanks_liked 좋아하는 묶음, 24명 × 2).
--      content_settings          두 줄 더함: affinity.extra_npc_daily_max 2(대화 말고 다른 방법으로 NPC 한 명에게 하루 오르는 점수 합),
--                                affinity.extra_account_daily_max 6(계정 전체 하루 합).
--   2. 하루 기록 player_affinity_daily(계정·한국 날짜·NPC·방법마다 한 줄, 자기 줄만 읽음, 30일 지난 줄은 쌓기 함수가 가끔 지움).
--   3. 함수
--      npc_gift(npc, bundle)  화면이 부름. 확인: 로그인, 아는 NPC, 내 지금 맵이 그 NPC가 있을 수 있는 맵(npc_talk과 같은 목록),
--                             켜진 묶음, 켜진 gift 방법, 이미 이야기한 NPC(npc_affinity 줄이 있음), 하루 상한 넷(방법별 NPC당·계정,
--                             추가 합 NPC당·계정). 하나라도 모자라면 가방에서 빼지 않고 거절한다. 다 맞으면 가방에서 묶음을 빼고
--                             (편지 선물과 같은 속 함수 letter_gift_take) 점수를 올린다(100까지). 화면이 보낸 것은 NPC id와 묶음 id뿐이다.
--                             돌려주는 것: {points(지금 점수), gain(이번에 오른 점수), preferred(좋아하는 묶음이었나), line(고마움 대사 한 줄,
--                             켜진 줄이 없으면 null), taken(뺀 물건과 남은 수)}.
--      npc_gift_menu()        화면이 접속할 때 한 번: {target(gift 방법이 꺼졌으면 null), bundles: [{id, kind, item, count}]}.
--      npc_add_points(...)    속 함수(화면 권한 없음). 방법 하나로 점수를 올리고 하루 기록에 더한다. 뒤에 함께 앉기·부탁도 이것을 쓴다.
--      npc_maps(npc)          속 함수(화면 권한 없음). NPC가 있을 수 있는 맵. npc_talk 안의 목록과 같다(바꿀 때 둘 다 고친다).
--   npc_affinity 표와 npc_talk·npc_affinity_view 함수는 바꾸지 않는다. npc_affinity.day_gain은 지금처럼 그날 대화로 오른 점수이고,
--   선물로 오른 점수는 player_affinity_daily에 적는다(설계서 3-16의 day_gain 넓히기는 하지 않음, 제가 정한 것).
--   다시 실행해도 된다(create table if not exists, 첫 값은 on conflict do nothing이라 Studio에서 고친 값을 덮지 않음,
--   정책·트리거는 지우고 다시, 함수는 create or replace).
--
-- ⚠ 배포 순서: 이 SQL을 먼저 실행한 뒤 화면을 배포한다. SQL만 들어가고 화면이 예전 것이면 아무 일도 없다(아무도 부르지 않음).
--   화면을 먼저 올리면 npc_gift_menu가 없어 대화창에 [선물] 단추가 나오지 않는다(깨지지는 않음).
-- ⚠ 끄기: update public.content_affinity_actions set enabled = false where action = 'gift';  (화면은 다음 접속부터 [선물] 단추가 없다)
-- ⚠ 되돌리기(선물 하루 기록과 Studio에서 고친 선물 값이 사라짐. 이미 오른 친밀도와 빠진 물건은 그대로):
--   drop function public.npc_gift(text, text); drop function public.npc_gift_menu(); drop function public.npc_add_points(uuid, text, text, integer);
--   drop function public.npc_maps(text);
--   drop table public.player_affinity_daily, public.content_gift_prefs, public.content_gift_bundles, public.content_affinity_actions, public.content_lines;
--   drop sequence public.content_lines_u_seq;
--   delete from public.content_settings where key in ('affinity.extra_npc_daily_max', 'affinity.extra_account_daily_max');
--
-- 확인 쿼리(운영 DB에서 읽기만, 14칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select string_agg(action || ':' || target || ':' || points || ':' || coalesce(preferred_points::text, '-') || ':' || npc_daily_times || ':'
--         || npc_daily_points || ':' || coalesce(account_daily_times::text, '-') || ':' || coalesce(account_daily_points::text, '-') || ':' || enabled, ',')
--       from public.content_affinity_actions) = 'gift:both:1:2:1:2:2:4:true' as gift_action,
--     (select string_agg(id || ':' || item_kind || ':' || item || ':' || count, ',' order by sort) from public.content_gift_bundles)
--       = 'fish:stash:rebel_carp:10,mushroom:stash:unknown_mushroom:40,carrot:crop:carrot:4,potato:crop:potato:2,potion:potion:potion_small:2,treat:treat:pet_treat:1' as bundles,
--     md5((select string_agg(npc_id || ':' || bundle_id, ',' order by npc_id, bundle_id) from public.content_gift_prefs)) = 'b5c47566339036033a1c9040addea721' as prefs,
--     (select count(*) = 48 and count(distinct speaker) = 24 and count(*) filter (where slot = 'thanks') = 24 from public.content_lines) as lines_48,
--     (select string_agg(key || ':' || value || ':' || min_value || ':' || max_value, ',' order by key) from public.content_settings
--       where key like 'affinity.%') = 'affinity.extra_account_daily_max:6:0:30,affinity.extra_npc_daily_max:2:0:2' as settings,
--     (select bool_and(c.relrowsecurity) from pg_class c where c.oid in ('public.content_affinity_actions'::regclass, 'public.content_gift_bundles'::regclass,
--       'public.content_gift_prefs'::regclass, 'public.content_lines'::regclass, 'public.player_affinity_daily'::regclass)) as rls_on,
--     coalesce((select bool_and(not has_table_privilege('authenticated', t, 'INSERT,UPDATE,DELETE,TRUNCATE')
--         and not has_table_privilege('anon', t, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'))
--       from unnest(array['public.content_affinity_actions', 'public.content_gift_bundles', 'public.content_gift_prefs', 'public.content_lines',
--         'public.player_affinity_daily']) t)
--       and has_column_privilege('authenticated', 'public.content_gift_bundles', 'item', 'SELECT')
--       and not has_column_privilege('authenticated', 'public.content_gift_bundles', 'note', 'SELECT')
--       and has_table_privilege('authenticated', 'public.player_affinity_daily', 'SELECT'), false) as table_grants,
--     (select string_agg(tablename || ':' || policyname || ':' || cmd, ',' order by tablename) from pg_policies where schemaname = 'public'
--       and tablename in ('content_affinity_actions', 'content_gift_bundles', 'content_gift_prefs', 'content_lines', 'player_affinity_daily'))
--       = 'content_affinity_actions:players read content:SELECT,content_gift_bundles:players read content:SELECT,content_gift_prefs:players read content:SELECT,content_lines:players read content:SELECT,player_affinity_daily:players read own affinity daily:SELECT' as policies,
--     coalesce(has_function_privilege('authenticated', 'public.npc_gift(text,text)', 'execute')
--       and not has_function_privilege('anon', 'public.npc_gift(text,text)', 'execute')
--       and has_function_privilege('authenticated', 'public.npc_gift_menu()', 'execute')
--       and not has_function_privilege('anon', 'public.npc_gift_menu()', 'execute')
--       and not has_function_privilege('authenticated', 'public.npc_add_points(uuid,text,text,integer)', 'execute')
--       and not has_function_privilege('authenticated', 'public.npc_maps(text)', 'execute')
--       and (select prosecdef from pg_proc where oid = 'public.npc_gift(text,text)'::regprocedure)
--       and (select prosecdef from pg_proc where oid = 'public.npc_add_points(uuid,text,text,integer)'::regprocedure), false) as fn_grants,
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
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
--       = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
--   칸 뜻: gift_action 선물 방법 한 줄의 숫자, bundles 묶음 여섯, prefs 좋아하는 묶음 24줄(md5), lines_48 고마움 대사 48줄(24명 × 2),
--   settings 추가 합 상한 두 줄, rls_on 새 표 다섯 RLS, table_grants 새 표에 쓰기 권한·anon 권한 없음(메모 칸은 못 읽음),
--   policies 새 표 읽기 정책 다섯뿐, fn_grants 화면 함수 둘은 authenticated만·속 함수 둘은 권한 없음·security definer.
--   (이 칸들은 처음 실행한 직후의 값이다. Studio에서 값을 고친 뒤에는 첫 다섯 칸이 false일 수 있다.)

-- ───────── 0. NPC가 있을 수 있는 맵(npc_talk 안의 목록과 같다) ─────────
create or replace function public.npc_maps(npc text) returns text[]
language sql immutable set search_path = ''
as $$
  select case $1
    when 'shopkeeper' then array['mart']
    when 'smith' then array['smithy']
    when 'apprentice' then array['smithy']
    when 'labor' then array['labor']
    when 'coop' then array['farmcoop', 'farm']
    when 'doctor' then array['clinic']
    when 'clerk' then array['exchange']
    when 'dealer-ladder' then array['casino']
    when 'dealer-oddeven' then array['casino']
    when 'host-snail' then array['casino']
    when 'barista' then array['tower1']
    else case when $1 ~ '^resident_(0[1-9]|1[0-3])$'
      then array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'] end
  end;
$$;
revoke execute on function public.npc_maps(text) from public, anon, authenticated;

-- ───────── 1. 사용자가 고치는 표 ─────────
create table if not exists public.content_affinity_actions (
  action text primary key check (action in ('sit', 'gift', 'favor')),
  target text not null check (target in ('resident', 'job', 'both')),
  points integer not null check (points between 0 and 2),
  preferred_points integer check (preferred_points between 0 and 2),
  npc_daily_times integer not null check (npc_daily_times between 0 and 5),
  npc_daily_points integer not null check (npc_daily_points between 0 and 5),
  account_daily_times integer check (account_daily_times between 0 and 50),
  account_daily_points integer check (account_daily_points between 0 and 50),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now()
);
comment on table public.content_affinity_actions is '대화 말고 친밀도를 쌓는 방법. 지금은 gift(선물)만 씁니다. points 보통 점수, preferred_points 그 NPC가 좋아하는 묶음일 때 점수(비면 points), npc_daily_* NPC 한 명에게 하루 횟수·점수, account_daily_* 계정 전체 하루 횟수·점수(비면 제한 없음). target resident 주민만, job 직업 NPC만, both 모두. enabled를 끄면 그 방법으로 점수가 오르지 않습니다. 대화 +3은 이 표가 아니라 서버 함수 npc_talk 규칙입니다.';

create table if not exists public.content_gift_bundles (
  id text primary key check (id ~ '^[a-z0-9_]{2,24}$'),
  item_kind text not null check (item_kind in ('stash', 'crop', 'potion', 'treat')),
  item text not null check (item ~ '^[a-z0-9_]{1,40}$'),
  count integer not null check (count between 1 and 100),
  sort integer not null default 0,
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now(),
  constraint content_gift_bundles_treat check (item_kind <> 'treat' or item = 'pet_treat')
);
comment on table public.content_gift_bundles is '선물 묶음 하나. item_kind stash 자원(loot 표 item), crop 작물(crops 표 id, 일반 등급만 뺌), potion 포션(potions 표 id), treat 펫 간식(item은 pet_treat). count 한 번에 주는 개수. 대화창에는 물건 이름과 count가 sort 차례로 보입니다. enabled를 끄면 단추가 사라지고(다음 접속부터) 서버도 받지 않습니다. 줄을 지우지 말고 enabled를 끄세요.';

create table if not exists public.content_gift_prefs (
  -- 받는 NPC. 친밀도 표 npc_affinity와 같은 24개 id. content_npcs 표가 생기면 그 표의 외래 키로 바꾼다.
  npc_id text not null check (npc_id in (
    'shopkeeper', 'smith', 'apprentice', 'labor', 'coop', 'doctor', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista',
    'resident_01', 'resident_02', 'resident_03', 'resident_04', 'resident_05', 'resident_06', 'resident_07',
    'resident_08', 'resident_09', 'resident_10', 'resident_11', 'resident_12', 'resident_13')),
  bundle_id text not null references public.content_gift_bundles (id),
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now(),
  constraint content_gift_prefs_pkey primary key (npc_id, bundle_id)
);
comment on table public.content_gift_prefs is 'NPC가 좋아하는 선물 묶음. 이 묶음을 주면 preferred_points(+2), 다른 묶음은 points(+1)이고 고마움 대사도 thanks_liked가 나옵니다. 한 NPC에 여러 줄을 둘 수 있습니다. bundle_id는 바꿀 수 있고 npc_id는 바꿀 수 없습니다. enabled를 끄면 그 묶음도 보통 선물(+1)입니다.';

create sequence if not exists public.content_lines_u_seq;
create table if not exists public.content_lines (
  id text primary key default ('u' || nextval('public.content_lines_u_seq')) check (id ~ '^[a-z0-9_.-]{1,64}$'),
  -- 말하는 이. content_npcs 표가 생기면 그 표의 외래 키로 바꾼다.
  speaker text not null check (speaker in (
    'shopkeeper', 'smith', 'apprentice', 'labor', 'coop', 'doctor', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista',
    'resident_01', 'resident_02', 'resident_03', 'resident_04', 'resident_05', 'resident_06', 'resident_07',
    'resident_08', 'resident_09', 'resident_10', 'resident_11', 'resident_12', 'resident_13')),
  -- 지금은 선물 고마움 대사만(thanks 보통 묶음, thanks_liked 좋아하는 묶음). 다른 대사를 옮길 때 넓힌다.
  slot text not null check (slot in ('thanks', 'thanks_liked')),
  text text not null check (char_length(text) between 1 and 120),
  weight integer not null default 1 check (weight between 1 and 10),
  sort integer not null default 0,
  enabled boolean not null default true,
  note text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists content_lines_speaker_slot_idx on public.content_lines (speaker, slot);
comment on table public.content_lines is '대사 한 줄. 지금은 선물 고마움 대사(slot thanks 보통 묶음, thanks_liked 그 NPC가 좋아하는 묶음)만 있습니다. 선물을 받으면 그 NPC·slot의 켜진 줄 가운데 하나를 weight 무게로 골라 대화창에 한 번 보입니다. 줄을 더할 때 id는 비워 두면 u1, u2…가 됩니다. 켜진 줄이 없으면 대사 없이 하트만 바뀝니다.';

drop trigger if exists content_touch on public.content_affinity_actions;
create trigger content_touch before update on public.content_affinity_actions for each row execute function public.content_touch('action');
drop trigger if exists content_touch on public.content_gift_bundles;
create trigger content_touch before update on public.content_gift_bundles for each row execute function public.content_touch('id');
drop trigger if exists content_touch on public.content_gift_prefs;
create trigger content_touch before update on public.content_gift_prefs for each row execute function public.content_touch('npc_id');
drop trigger if exists content_touch on public.content_lines;
create trigger content_touch before update on public.content_lines for each row execute function public.content_touch('id');

-- 첫 값(설계서 3-9, ChatGPT 2차 I·I-1, 고마움 대사 L 글 그대로). 이미 있는 줄(Studio에서 고친 값)은 덮지 않는다.
insert into public.content_affinity_actions
  (action, target, points, preferred_points, npc_daily_times, npc_daily_points, account_daily_times, account_daily_points, note) values
  ('gift', 'both', 1, 2, 1, 2, 2, 4, '선물: 보통 +1, 좋아하는 묶음 +2. NPC당 하루 1번 2점, 계정 하루 2번 4점.')
on conflict (action) do nothing;

insert into public.content_gift_bundles (id, item_kind, item, count, sort) values
  ('fish', 'stash', 'rebel_carp', 10, 1),
  ('mushroom', 'stash', 'unknown_mushroom', 40, 2),
  ('carrot', 'crop', 'carrot', 4, 3),
  ('potato', 'crop', 'potato', 2, 4),
  ('potion', 'potion', 'potion_small', 2, 5),
  ('treat', 'treat', 'pet_treat', 1, 6)
on conflict (id) do nothing;

insert into public.content_gift_prefs (npc_id, bundle_id) values
  ('resident_01', 'fish'), ('resident_02', 'potato'), ('resident_03', 'carrot'), ('resident_04', 'fish'), ('resident_05', 'treat'),
  ('resident_06', 'mushroom'), ('resident_07', 'potion'), ('resident_08', 'treat'), ('resident_09', 'mushroom'), ('resident_10', 'potion'),
  ('resident_11', 'treat'), ('resident_12', 'potion'), ('resident_13', 'potato'),
  ('shopkeeper', 'potato'), ('smith', 'potion'), ('apprentice', 'potion'), ('coop', 'carrot'), ('doctor', 'potion'), ('barista', 'potato'),
  ('labor', 'mushroom'), ('clerk', 'treat'), ('dealer-ladder', 'treat'), ('dealer-oddeven', 'treat'), ('host-snail', 'treat')
on conflict on constraint content_gift_prefs_pkey do nothing;

insert into public.content_lines (id, speaker, slot, text, sort) values
  ('resident_01.thanks', 'resident_01', 'thanks', '고맙네. 잘 받겠네.', 1),
  ('resident_01.thanks_liked', 'resident_01', 'thanks_liked', '허허, 내가 좋아하는 걸 가져왔구먼. 고맙네.', 2),
  ('resident_02.thanks', 'resident_02', 'thanks', '어머, 내 것도 챙겨 왔네. 고마워.', 3),
  ('resident_02.thanks_liked', 'resident_02', 'thanks_liked', '아이고, 내가 좋아하는 거네. 잘 쓸게.', 4),
  ('resident_03.thanks', 'resident_03', 'thanks', '챙겨 주셔서 고마워요.', 5),
  ('resident_03.thanks_liked', 'resident_03', 'thanks_liked', '제가 좋아하는 거예요. 정말 기뻐요.', 6),
  ('resident_04.thanks', 'resident_04', 'thanks', '고맙습니다. 잘 받겠습니다.', 7),
  ('resident_04.thanks_liked', 'resident_04', 'thanks_liked', '제가 좋아하는 걸 가져오셨군요. 감사합니다.', 8),
  ('resident_05.thanks', 'resident_05', 'thanks', '와, 선물이에요? 고마워요!', 9),
  ('resident_05.thanks_liked', 'resident_05', 'thanks_liked', '어, 저 이거 좋아해요! 정말 반가운데요.', 10),
  ('resident_06.thanks', 'resident_06', 'thanks', '아, 고마워요. 소중히 받을게요.', 11),
  ('resident_06.thanks_liked', 'resident_06', 'thanks_liked', '제가 좋아하는 거네요. 기분이 좋아요.', 12),
  ('resident_07.thanks', 'resident_07', 'thanks', '덕분에 잘 쓰겠습니다. 감사합니다.', 13),
  ('resident_07.thanks_liked', 'resident_07', 'thanks_liked', '마침 원하던 것이군요. 정말 고맙습니다.', 14),
  ('resident_08.thanks', 'resident_08', 'thanks', '선물 고마워요. 잘 받을게요.', 15),
  ('resident_08.thanks_liked', 'resident_08', 'thanks_liked', '이거 제가 좋아하는 거예요. 고마워요.', 16),
  ('resident_09.thanks', 'resident_09', 'thanks', '아, 선물이네요. 감사해요.', 17),
  ('resident_09.thanks_liked', 'resident_09', 'thanks_liked', '이거 참 좋아하는데! 기분이 좋아졌어요.', 18),
  ('resident_10.thanks', 'resident_10', 'thanks', '감사합니다. 잘 쓰겠습니다.', 19),
  ('resident_10.thanks_liked', 'resident_10', 'thanks_liked', '평소에 좋아하는 것이군요. 더욱 고맙습니다.', 20),
  ('resident_11.thanks', 'resident_11', 'thanks', '어머, 선물을 다 주시네요. 고마워요.', 21),
  ('resident_11.thanks_liked', 'resident_11', 'thanks_liked', '제가 좋아하는 걸 골라 오셨네요. 정말 고마워요.', 22),
  ('resident_12.thanks', 'resident_12', 'thanks', '감사히 받겠습니다.', 23),
  ('resident_12.thanks_liked', 'resident_12', 'thanks_liked', '이건 제가 좋아하는 것입니다. 고맙습니다.', 24),
  ('resident_13.thanks', 'resident_13', 'thanks', '저 주시는 거예요? 고마워요.', 25),
  ('resident_13.thanks_liked', 'resident_13', 'thanks_liked', '아, 제가 좋아하는 거네요! 기분 좋아요.', 26),
  ('shopkeeper.thanks', 'shopkeeper', 'thanks', '손님께 선물을 받다니, 고마워요.', 27),
  ('shopkeeper.thanks_liked', 'shopkeeper', 'thanks_liked', '어머, 제가 좋아하는 거군요. 잘 받을게요.', 28),
  ('smith.thanks', 'smith', 'thanks', '고맙습니다. 유용하게 쓰겠습니다.', 29),
  ('smith.thanks_liked', 'smith', 'thanks_liked', '마침 반가운 물건이군요. 감사히 받겠습니다.', 30),
  ('apprentice.thanks', 'apprentice', 'thanks', '감사해요! 잘 쓸게요.', 31),
  ('apprentice.thanks_liked', 'apprentice', 'thanks_liked', '앗, 제가 좋아하는 거예요! 정말 감사합니다.', 32),
  ('labor.thanks', 'labor', 'thanks', '챙겨 주셨군요. 감사합니다.', 33),
  ('labor.thanks_liked', 'labor', 'thanks_liked', '제가 좋아하는 것을 받으니 기분이 좋군요.', 34),
  ('coop.thanks', 'coop', 'thanks', '고마워요. 감사히 받지요.', 35),
  ('coop.thanks_liked', 'coop', 'thanks_liked', '이건 제가 제법 좋아하는 것이지요. 고맙습니다.', 36),
  ('doctor.thanks', 'doctor', 'thanks', '세심하게 챙겨 주셨군요. 감사합니다.', 37),
  ('doctor.thanks_liked', 'doctor', 'thanks_liked', '평소에 좋아하는 것이군요. 감사히 받겠습니다.', 38),
  ('clerk.thanks', 'clerk', 'thanks', '뜻밖의 선물이군요. 감사합니다.', 39),
  ('clerk.thanks_liked', 'clerk', 'thanks_liked', '이건 참 반갑군요. 제가 좋아하는 겁니다.', 40),
  ('dealer-ladder.thanks', 'dealer-ladder', 'thanks', '선물까지 가져오셨군요. 고맙습니다.', 41),
  ('dealer-ladder.thanks_liked', 'dealer-ladder', 'thanks_liked', '제가 좋아하는 걸 주시는군요. 기쁩니다.', 42),
  ('dealer-oddeven.thanks', 'dealer-oddeven', 'thanks', '감사합니다. 잘 받아 두겠습니다.', 43),
  ('dealer-oddeven.thanks_liked', 'dealer-oddeven', 'thanks_liked', '아, 마음에 드는 선물이네요. 정말 고맙습니다.', 44),
  ('host-snail.thanks', 'host-snail', 'thanks', '저한테도 선물을 주시네요. 고마워요!', 45),
  ('host-snail.thanks_liked', 'host-snail', 'thanks_liked', '어, 제가 참 좋아하는 거예요! 신나네요.', 46),
  ('barista.thanks', 'barista', 'thanks', '어머, 선물까지요? 고마워요!', 47),
  ('barista.thanks_liked', 'barista', 'thanks_liked', '와, 저 이거 정말 좋아해요! 고마워요.', 48)
on conflict (id) do nothing;

insert into public.content_settings (key, value, min_value, max_value, note) values
  ('affinity.extra_npc_daily_max', 2, 0, 2, '대화 말고 다른 방법(선물 등)으로 NPC 한 명에게 하루 오르는 점수 합.'),
  ('affinity.extra_account_daily_max', 6, 0, 30, '대화 말고 다른 방법(선물 등)으로 계정 전체가 하루 얻는 점수 합.')
on conflict (key) do nothing;
comment on table public.content_settings is '숫자 설정. value만 고칩니다(min_value~max_value 안). 줄을 지우지 말고 enabled를 끄면 기본값으로 돌아갑니다. perk.discounts_on: 친밀도 할인 1 켬, 0 끔. affinity.extra_npc_daily_max·affinity.extra_account_daily_max: 대화 말고 다른 방법(선물 등)으로 하루 오르는 점수 합(NPC 한 명에게, 계정 전체).';

-- ───────── 2. 하루 기록 ─────────
create table if not exists public.player_affinity_daily (
  player uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  npc text not null check (npc in (
    'shopkeeper', 'smith', 'apprentice', 'labor', 'coop', 'doctor', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista',
    'resident_01', 'resident_02', 'resident_03', 'resident_04', 'resident_05', 'resident_06', 'resident_07',
    'resident_08', 'resident_09', 'resident_10', 'resident_11', 'resident_12', 'resident_13')),
  action text not null check (action in ('sit', 'gift', 'favor')),
  times integer not null default 0 check (times >= 0),
  points integer not null default 0 check (points >= 0),
  constraint player_affinity_daily_pkey primary key (player, day, npc, action)
);

-- 권한: content 표는 로그인한 사람이 모두 읽고(note, updated_at은 주지 않음), 기록은 자기 줄만 읽는다. 쓰기 권한·쓰기 정책은 없다.
alter table public.content_affinity_actions enable row level security;
alter table public.content_gift_bundles enable row level security;
alter table public.content_gift_prefs enable row level security;
alter table public.content_lines enable row level security;
alter table public.player_affinity_daily enable row level security;
revoke all on table public.content_affinity_actions, public.content_gift_bundles, public.content_gift_prefs, public.content_lines,
  public.player_affinity_daily from public, anon, authenticated;
revoke all on sequence public.content_lines_u_seq from public, anon, authenticated;
grant select (action, target, points, preferred_points, npc_daily_times, npc_daily_points, account_daily_times, account_daily_points, enabled)
  on table public.content_affinity_actions to authenticated;
grant select (id, item_kind, item, count, sort, enabled) on table public.content_gift_bundles to authenticated;
grant select (npc_id, bundle_id, enabled) on table public.content_gift_prefs to authenticated;
grant select (id, speaker, slot, text, weight, sort, enabled) on table public.content_lines to authenticated;
grant select on table public.player_affinity_daily to authenticated;
drop policy if exists "players read content" on public.content_affinity_actions;
create policy "players read content" on public.content_affinity_actions for select to authenticated using (true);
drop policy if exists "players read content" on public.content_gift_bundles;
create policy "players read content" on public.content_gift_bundles for select to authenticated using (true);
drop policy if exists "players read content" on public.content_gift_prefs;
create policy "players read content" on public.content_gift_prefs for select to authenticated using (true);
drop policy if exists "players read content" on public.content_lines;
create policy "players read content" on public.content_lines for select to authenticated using (true);
drop policy if exists "players read own affinity daily" on public.player_affinity_daily;
create policy "players read own affinity daily" on public.player_affinity_daily for select to authenticated using (player = (select auth.uid()));

-- ───────── 3. 쌓기(속 함수) ─────────
-- 방법 act로 who의 target_npc 점수를 pts만큼 올리고 이번에 오른 점수를 돌려준다(100에서 멈춤).
-- 부르는 쪽이 계정 줄(profiles)을 잠근 뒤 부른다(계정 하루 합을 함께 보므로). 상한이 모자라면 'limit', 꺼졌으면 'off', 만난 적 없으면 'not met'.
create or replace function public.npc_add_points(who uuid, target_npc text, act text, pts integer) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Seoul')::date;
  a public.content_affinity_actions%rowtype;
  npc_kind text := case when target_npc ~ '^resident_' then 'resident' else 'job' end;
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
    coalesce(sum(d.points) filter (where d.npc = target_npc), 0),
    coalesce(sum(d.points), 0)
  into npc_times, npc_points, account_times, account_points, extra_npc, extra_account
  from public.player_affinity_daily d
  where d.player = who and d.day = today;
  -- 모자라면 줄여 주지 않고 거절한다(설계서 3-9: 재고를 빼지 않고 거절)
  if npc_times + 1 > a.npc_daily_times or npc_points + pts > a.npc_daily_points
    or (a.account_daily_times is not null and account_times + 1 > a.account_daily_times)
    or (a.account_daily_points is not null and account_points + pts > a.account_daily_points)
    or extra_npc + pts > extra_npc_max or extra_account + pts > extra_account_max then
    raise exception 'limit';
  end if;
  gain := greatest(0, least(pts, 100 - cur));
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
$$;
revoke execute on function public.npc_add_points(uuid, text, text, integer) from public, anon, authenticated;

-- ───────── 4. 선물 주기 ─────────
create or replace function public.npc_gift(npc text, bundle text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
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
  taken := public.letter_gift_take(me, jsonb_build_object('kind', b.item_kind, 'item', b.item, 'count', b.count)
    || case when b.item_kind = 'crop' then jsonb_build_object('grade', 'normal') else '{}'::jsonb end);
  select f.points into now_points from public.npc_affinity f where f.player = me and f.npc = npc_gift.npc;
  -- 고마움 대사 한 줄(weight 무게로 고름)
  select l.text into line from public.content_lines l
    where l.speaker = npc_gift.npc and l.slot = case when liked then 'thanks_liked' else 'thanks' end and l.enabled
    order by -ln(1.0 - random()) / l.weight
    limit 1;
  return jsonb_build_object('points', now_points, 'gain', gain, 'preferred', liked, 'line', line, 'taken', taken);
end;
$$;
revoke execute on function public.npc_gift(text, text) from public, anon;
grant execute on function public.npc_gift(text, text) to authenticated;

-- ───────── 5. 대화창 선물 단추 ─────────
create or replace function public.npc_gift_menu() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'target', (select c.target from public.content_affinity_actions c where c.action = 'gift' and c.enabled),
    'bundles', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'kind', g.item_kind, 'item', g.item, 'count', g.count) order by g.sort, g.id)
      from public.content_gift_bundles g
      where g.enabled
    ), '[]'::jsonb)
  );
$$;
revoke execute on function public.npc_gift_menu() from public, anon;
grant execute on function public.npc_gift_menu() to authenticated;
