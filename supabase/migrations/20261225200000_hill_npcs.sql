-- 언덕 맵 여덟 곳에 NPC를 한 명씩 세운다(2026-12-24): 등대 곶 등대지기, 온천 계곡 찻집 주인, 빙하 골짜기 탐험가, 하늘 섬 별 관측가, 옛 신전 터 발굴가, 바람의 섬 풍차지기, 버섯 숲 약초꾼, 호숫가 뱃사공.
--   누구나 말을 걸 수 있고, 이야기, 선물, AI 대화의 규칙과 하루 상한은 지금 스물네 명과 같다. 업무 창과 할인은 없다.
--
-- 하는 일:
--   1. 표 content_npcs: NPC 한 명이 한 줄(id, 이름, 종류 job·resident, 설 수 있는 맵, 장소 이름, 켜짐). 지금 스물네 명을 지금 값 그대로 넣고 여덟 명을 더한다.
--      일곱 표의 "NPC id 스물네 개" CHECK를 이 표를 가리키는 외래 키로 바꾼다: npc_affinity.npc, content_gift_prefs.npc_id, content_lines.speaker, player_affinity_daily.npc, content_npc_cards.npc_id, player_ai_turns.npc, player_ai_says.npc.
--      content_price_rules의 CHECK(값을 받는 직업 NPC 열한 명)는 그대로 둔다.
--      그래서 다음 NPC는 함수나 CHECK를 고치지 않고 줄만 넣는다(content_npcs, content_npc_cards, content_npc_topics, content_lines, content_gift_prefs, map_closed_rows).
--   2. 함수 다섯: npc_maps와 npc_talk는 맵 목록을 content_npcs에서 읽는다. npc_add_points는 종류를 content_npcs에서 읽는다.
--      ai_talk_scene은 언덕 맵의 장소 이름을 준다. ai_talk_recall은 지금 서 있는 맵에 다녀왔다는 소식을 먼저 꺼내지 않는다. 스물네 명에게는 답이 전과 같다.
--   3. content_lines에 대사 자리 스물한 가지와 tag 칸('' 보통, 'dialog' 대화창에서만, 'aside' 물음이어도 혼잣말 가능)을 더한다. 있던 줄은 그대로다.
--   4. 여덟 명의 성격 카드, 화제(29줄씩), 고정 대사(39줄씩), 좋아하는 선물(지금 있는 묶음). 이미 있는 id는 건드리지 않아 Studio에서 고친 글을 덮지 않는다.
--   5. 금지 칸 판(map_closed_rows)에서 NPC가 선 칸 여덟만 '1'(아무것도 놓을 수 없음)로 바꾼다. 다른 칸은 바꾸지 않는다.
-- 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
--
-- ⚠ 배포 순서: 이 파일 → Edge Function ai-talk 바꾸기 → 화면 배포. 이 파일만 실행했을 때와 함수만 바꿨을 때도 지금 화면은 그대로 움직인다.
-- ⚠ 한 명을 쉬게 하려면: update public.content_npcs set enabled = false where id = 'lightkeeper';  (서 있기만 하고 말을 걸 수 없다. 기록은 남는다)
-- ⚠ 모두 되돌리는 SQL은 보고 파일(hill-npc-report-1224.md)과 hill-npc-rollback-1224.sql에 있다. 여덟 명과 나눈 기록이 지워지므로 위의 enabled를 먼저 쓴다.
--
-- 확인 쿼리(읽기만, 모두 true. 파일을 실행하면 맨 아래에서도 같은 결과가 나온다):
--   select
--     (select count(*) = 24 and md5(string_agg(n.id || ':' || n.kind || ':' || array_to_string(n.maps, '/'), ',' order by n.id collate "C")) = '3e2fa4ef77a7abf920081196cbc363de'
--       from public.content_npcs n where n.sort <= 24 and n.enabled) as npcs_24_same,
--     (select count(*) = 8 from public.content_npcs n where n.id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) and n.enabled and n.kind = 'resident' and n.place is not null and cardinality(n.maps) = 1) as npcs_8,
--     (select count(*) = 7 and bool_and(convalidated) from pg_constraint where contype = 'f' and confrelid = 'public.content_npcs'::regclass) as npc_links_7,
--     (select count(*) = 8 from public.content_npc_cards c where c.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman'])) and (select count(distinct g.npc_id) = 8 from public.content_gift_prefs g where g.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']))
--       and (select bool_and(k.n = 29) and count(*) = 8 from (select count(*) as n from public.content_npc_topics t where t.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) group by t.npc_id) k)
--       and (select bool_and(k.n = 39) and count(*) = 8 from (select count(*) as n from public.content_lines l where l.speaker = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) group by l.speaker) k) as words_8,
--     (select count(*) = 24 from public.content_npc_cards c where c.sort <= 24) and (select count(*) = 696 from public.content_npc_topics t where t.sort <= 696) as words_24_kept,
--     (select prosrc like '%content_npcs%' and provolatile = 's' from pg_proc where oid = 'public.npc_maps(text)'::regprocedure)
--       and (select prosrc like '%public.npc_maps(npc_talk.npc)%' and prosecdef from pg_proc where oid = 'public.npc_talk(text)'::regprocedure)
--       and (select prosrc like '%content_npcs%' and prosecdef from pg_proc where oid = 'public.npc_add_points(uuid,text,text,integer)'::regprocedure)
--       and (select count(*) = 2 and bool_and(prosrc like '%content_npcs%' or prosrc like '%npc_maps%') from pg_proc where pronamespace = 'public'::regnamespace and proname in ('ai_talk_scene', 'ai_talk_recall')) as functions_ok,
--     has_function_privilege('authenticated', 'public.npc_talk(text)', 'execute') and not has_function_privilege('anon', 'public.npc_talk(text)', 'execute')
--       and not has_function_privilege('authenticated', 'public.npc_maps(text)', 'execute') and not has_function_privilege('authenticated', 'public.npc_add_points(uuid,text,text,integer)', 'execute')
--       and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ai_talk_scene', 'ai_talk_recall') and has_function_privilege('authenticated', p.oid, 'execute')) as function_grants,
--     (select relrowsecurity from pg_class where oid = 'public.content_npcs'::regclass)
--       and not has_table_privilege('authenticated', 'public.content_npcs', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
--       and not has_table_privilege('anon', 'public.content_npcs', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') and not has_any_column_privilege('anon', 'public.content_npcs', 'SELECT,INSERT,UPDATE')
--       and not has_any_column_privilege('authenticated', 'public.content_npcs', 'INSERT,UPDATE')
--       and (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.content_npcs'::regclass and attnum > 0 and not attisdropped and has_column_privilege('authenticated', attrelid, attnum, 'SELECT')) = 'enabled,id,name'
--       and has_column_privilege('authenticated', 'public.content_lines', 'tag', 'SELECT') and not has_column_privilege('authenticated', 'public.content_lines', 'note', 'SELECT') as table_grants,
--     (select count(*) = 8 and bool_and(substr(r.cells, c.x + 1, 1) = '1') from (values ('cape', 10, 22), ('hotspring', 14, 49), ('glacier', 40, 77), ('skyisle', 36, 15), ('oldtemple', 54, 23), ('windisle', 48, 23), ('mushwood', 14, 53), ('lakeside', 11, 21)) as c(map, x, y) join public.map_closed_rows r on r.map = c.map and r.y = c.y) as cells_8_closed,
--     (select count(*) = 8 and bool_and(m.h = k.h) from (select r.map, md5(string_agg(r.cells, '' order by r.y)) as h from public.map_closed_rows r group by r.map) m
--       join (values ('cape', '15fc4a8f1cfe7babd0c283499e77ae03'), ('hotspring', '28ce282901eae1d675733312f8c79022'), ('glacier', 'd761042e226ea9836fd10ff9b1df3056'), ('skyisle', 'f84850df2d0abfae5b3c366da129f346'), ('oldtemple', 'd2f98d498d6233b530a064c326402f9d'), ('windisle', '1199865849a044f60e658fafc56bed3b'), ('mushwood', 'b149d972e781bdf5908a5fb2cb29eea7'), ('lakeside', '77f9ad342ce87a81a0c7f4d1d4018787')) as k(map, h) on k.map = m.map) as only_those_cells,
--     (select count(*) = 11 and bool_and(m.h = k.h) from (select r.map, md5(string_agg(r.cells, '' order by r.y)) as h from public.map_closed_rows r group by r.map) m
--       join (values ('backhill', 'd28e034a3df41a9f60a2b8124a7629a1'), ('bamboo', 'd9760c9dad22b39a4737a23f7d13eae0'), ('desert', '0d547f4a7f91b0786654b0c3f8b3fc5a'), ('lagoon', '87b59242bb437a16b086d3b42586cb90'), ('maplewood', 'ebae8d34f41433cea963fa75d4dfcc46'), ('redcanyon', '69549e606329a1ba84933ea25681fc5b'), ('saltflat', '557ba1e8c3c8ae910492d77930a8a1e5'), ('skyfalls', '0f073c16ef1ba6692868e598f33bcbc6'), ('snowfield', '8ce2662683f75d86728a9160308340cf'), ('volcano', 'c12b277e23ad138e0ab9760585f25555'), ('wreckbeach', '85df7b2020952db1a1dcf63fb4747531')) as k(map, h) on k.map = m.map) as other_maps_same,
--     not exists (select 1 from public.blocks b join (values ('cape', 10, 22), ('hotspring', 14, 49), ('glacier', 40, 77), ('skyisle', 36, 15), ('oldtemple', 54, 23), ('windisle', 48, 23), ('mushwood', 14, 53), ('lakeside', 11, 21)) as c(map, x, y) on b.map = c.map and b.x = c.x and b.y = c.y) as no_blocks_there,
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
--   칸 뜻: npcs_24_same 지금 있던 스물네 명의 종류와 맵이 전과 같음, npcs_8 새 여덟 명, npc_links_7 외래 키 일곱, words_8 여덟 명의 카드·선물·화제·대사 수,
--     words_24_kept 스물네 명의 카드와 화제 수 그대로, functions_ok 함수 다섯, function_grants 실행 권한 전과 같음, table_grants 새 표와 새 칸의 권한,
--     cells_8_closed NPC 칸이 막힘, only_those_cells 여덟 맵에서 그 칸 말고는 전과 같음, other_maps_same 나머지 열한 맵 그대로, no_blocks_there 그 칸에 놓인 블록 없음, 뒤 다섯은 권한 칸(docs/agent/workflow.md 3절).

begin;
set local lock_timeout = '5s';

-- 1. NPC 목록
create table if not exists public.content_npcs (
  id text primary key check (id ~ '^[a-z][a-z0-9_-]{1,31}$'),
  name text not null check (char_length(name) between 1 and 20),
  kind text not null check (kind in ('job', 'resident')),
  maps text[] not null check (cardinality(maps) >= 1),
  place text check (char_length(place) between 1 and 30),
  enabled boolean not null default true,
  sort integer not null default 0,
  note text not null default '',
  updated_at timestamptz not null default now()
);
revoke all on public.content_npcs from public, anon, authenticated;
alter table public.content_npcs enable row level security;
drop policy if exists "players read content" on public.content_npcs;
create policy "players read content" on public.content_npcs for select to authenticated using (true);
grant select (id, name, enabled) on public.content_npcs to authenticated;
drop trigger if exists content_touch on public.content_npcs;
create trigger content_touch before update on public.content_npcs for each row execute function public.content_touch('id');
comment on table public.content_npcs is 'NPC 목록. kind: job 업무 창이 있는 NPC, resident 이야기만 하는 NPC. maps: 서 있을 수 있는 맵(말 걸기, 선물, AI 대화를 이 맵에서만 받음). place: AI 대화에 알려 줄 장소 이름(언덕 맵만). enabled를 끄면 말을 걸 수 없다.';

insert into public.content_npcs (id, name, kind, maps, place, sort) values
  ('resident_01', '김영수', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 1),
  ('resident_02', '안미숙', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 2),
  ('resident_03', '최유나', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 3),
  ('resident_04', '박정우', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 4),
  ('resident_05', '정소연', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 5),
  ('resident_06', '이수빈', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 6),
  ('resident_07', '오지훈', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 7),
  ('resident_08', '윤다희', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 8),
  ('resident_09', '강은채', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 9),
  ('resident_10', '임재혁', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 10),
  ('resident_11', '백소희', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 11),
  ('resident_12', '장병철', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 12),
  ('resident_13', '한지우', 'resident', array['plains', 'tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'], null, 13),
  ('shopkeeper', '상점 주인', 'job', array['mart'], null, 14),
  ('smith', '대장장이', 'job', array['smithy'], null, 15),
  ('apprentice', '견습 대장장이', 'job', array['smithy'], null, 16),
  ('labor', '노동청 직원', 'job', array['labor'], null, 17),
  ('coop', '농협 직원', 'job', array['farmcoop', 'farm'], null, 18),
  ('doctor', '의사', 'job', array['clinic'], null, 19),
  ('clerk', '거래소 직원', 'job', array['exchange'], null, 20),
  ('dealer-ladder', '사다리 딜러', 'job', array['casino'], null, 21),
  ('dealer-oddeven', '홀짝 딜러', 'job', array['casino'], null, 22),
  ('host-snail', '경주 진행자', 'job', array['casino'], null, 23),
  ('barista', '바리스타', 'job', array['tower1'], null, 24),
  ('lightkeeper', '등대지기', 'resident', array['cape'], '등대 곶', 25),
  ('teahouse', '찻집 주인', 'resident', array['hotspring'], '온천 계곡', 26),
  ('explorer', '탐험가', 'resident', array['glacier'], '빙하 골짜기', 27),
  ('stargazer', '별 관측가', 'resident', array['skyisle'], '하늘 섬', 28),
  ('excavator', '발굴가', 'resident', array['oldtemple'], '옛 신전 터', 29),
  ('windmiller', '풍차지기', 'resident', array['windisle'], '바람의 섬', 30),
  ('herbalist', '약초꾼', 'resident', array['mushwood'], '버섯 숲', 31),
  ('ferryman', '뱃사공', 'resident', array['lakeside'], '호숫가', 32)
on conflict (id) do nothing;

alter table public.npc_affinity drop constraint if exists npc_affinity_npc_check, drop constraint if exists npc_affinity_npc_npcs_fkey, add constraint npc_affinity_npc_npcs_fkey foreign key (npc) references public.content_npcs (id);
alter table public.content_gift_prefs drop constraint if exists content_gift_prefs_npc_id_check, drop constraint if exists content_gift_prefs_npc_id_npcs_fkey, add constraint content_gift_prefs_npc_id_npcs_fkey foreign key (npc_id) references public.content_npcs (id);
alter table public.content_lines drop constraint if exists content_lines_speaker_check, drop constraint if exists content_lines_speaker_npcs_fkey, add constraint content_lines_speaker_npcs_fkey foreign key (speaker) references public.content_npcs (id);
alter table public.player_affinity_daily drop constraint if exists player_affinity_daily_npc_check, drop constraint if exists player_affinity_daily_npc_npcs_fkey, add constraint player_affinity_daily_npc_npcs_fkey foreign key (npc) references public.content_npcs (id);
alter table public.content_npc_cards drop constraint if exists content_npc_cards_npc_id_check, drop constraint if exists content_npc_cards_npc_id_npcs_fkey, add constraint content_npc_cards_npc_id_npcs_fkey foreign key (npc_id) references public.content_npcs (id);
alter table public.player_ai_turns drop constraint if exists player_ai_turns_npc_check, drop constraint if exists player_ai_turns_npc_npcs_fkey, add constraint player_ai_turns_npc_npcs_fkey foreign key (npc) references public.content_npcs (id);
alter table public.player_ai_says drop constraint if exists player_ai_says_npc_check, drop constraint if exists player_ai_says_npc_npcs_fkey, add constraint player_ai_says_npc_npcs_fkey foreign key (npc) references public.content_npcs (id);

-- 2. 함수(운영 정의에서 위에 적은 줄만 바꿈)
CREATE OR REPLACE FUNCTION public.npc_maps(npc text)
 RETURNS text[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select n.maps from public.content_npcs n where n.id = $1 and n.enabled;
$function$;

CREATE OR REPLACE FUNCTION public.npc_talk(npc text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  here text;
  allowed text[];
  today date := (now() at time zone 'Asia/Seoul')::date;
  r public.npc_affinity%rowtype;
  is_first boolean := false;
  gain integer;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  -- 그 NPC가 있을 수 있는 맵(content_npcs.maps. 화면은 src/game/npcs.ts NPCS, hillNpcs.ts, 주민은 residentSchedule.ts ROOM_MAPS + 시작마을)
  allowed := public.npc_maps(npc_talk.npc);
  if allowed is null then
    raise exception 'unknown npc';
  end if;
  select p.map into here from public.profiles p where p.id = me;
  if here is null or not (here = any (allowed)) then
    raise exception 'not here';
  end if;

  -- 처음이면 3점으로 만든다. 동시에 두 번 불러도 한 줄만 생기고, 늦은 쪽은 아래에서 그날 이미 오른 것을 본다.
  insert into public.npc_affinity as a (player, npc, points, met_at, last_day, day_gain)
  values (me, npc_talk.npc, 3, now(), today, 3)
  on conflict on constraint npc_affinity_pkey do nothing
  returning a.* into r;
  if found then
    is_first := true;
  else
    select a.* into r from public.npc_affinity a where a.player = me and a.npc = npc_talk.npc for update;
    if r.last_day <> today then
      r.day_gain := 0;
    end if;
    gain := greatest(0, least(3 - r.day_gain, public.npc_max_points() - r.points));
    -- 같은 날 다시 이야기해 오를 것이 없으면 쓰지 않는다(날짜가 바뀌었으면 최대치여도 날짜는 고친다).
    if gain > 0 or r.last_day <> today then
      update public.npc_affinity a set points = r.points + gain, last_day = today, day_gain = r.day_gain + gain
        where a.player = me and a.npc = npc_talk.npc
        returning a.* into r;
    end if;
  end if;
  return jsonb_build_object(
    'points', r.points,
    'first', is_first,
    'gain', case when is_first then 3 else gain end,
    'day', r.last_day,
    'day_gain', r.day_gain,
    'now', floor(extract(epoch from now()) * 1000)
  );
end;
$function$;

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

CREATE OR REPLACE FUNCTION public.ai_talk_scene(who uuid, card content_npc_cards, stage integer, snow boolean, with_time boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_strip_nulls(jsonb_build_object(
    'time_band', case when not with_time then null when k.h >= 6 and k.h < 11 then '아침' when k.h >= 11 and k.h < 17 then '낮'
      when k.h >= 17 and k.h < 19 then '노을' when k.h >= 4 and k.h < 6 then '새벽' else '밤' end,
    'season', case when not with_time then null when k.m between 3 and 5 then '봄' when k.m between 6 and 8 then '여름' when k.m between 9 and 11 then '가을' else '겨울' end,
    'snow', case when with_time then coalesce(snow, false) end,
    'special_day', case when not with_time then null when k.m = 12 and k.d in (24, 25) then '크리스마스' when k.m = 1 and k.d = 1 then '새해 첫날' end,
    'location', (select case p.map when 'plains' then '시작마을' when 'tower1' then '아이티공간 1층 카페 ITS''room' when 'mart' then '상점'
      when 'smithy' then '대장간' when 'farmcoop' then '농협' when 'farm' then '농장' when 'clinic' then '성형외과' when 'casino' then '인생한방 도박장'
      when 'labor' then '노동청' when 'exchange' then '증권거래소' when 'fishing' then '낚시터' when 'campfire' then '캠프파이어'
      -- 언덕 맵처럼 위에 없는 맵: 그 맵에 서 있는 이 NPC의 장소 이름(content_npcs.place)
      else (select n.place from public.content_npcs n where n.id = (card).npc_id and p.map = any (n.maps)) end
      from public.profiles p where p.id = who),
    'stage', stage,
    'stage_attitude', case stage when 0 then (card).stage0 when 1 then (card).stage1 when 2 then (card).stage2 when 3 then (card).stage3 else (card).stage4 end))
  from (select extract(hour from n.t)::integer as h, extract(month from n.t)::integer as m, extract(day from n.t)::integer as d
        from (select now() at time zone 'Asia/Seoul' as t) n) k;
$function$;

CREATE OR REPLACE FUNCTION public.ai_talk_recall(who uuid, target_npc text, today date, named boolean, cfg jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  memo_on boolean := public.ai_num(cfg, 'ai.memo_on', 0) >= 1;
  facts_on boolean := public.ai_num(cfg, 'ai.facts_on', 0) >= 1;
  rate numeric := public.ai_num(cfg, 'ai.recall_rate', 0);
  told jsonb;
  last_key text;
  talked boolean;
  last_day date;
  pick jsonb;
begin
  if not (memo_on or facts_on) or coalesce(named, false) or rate <= 0
    or not exists (select 1 from public.npc_affinity a where a.player = who and a.npc = target_npc and (a.met_at at time zone 'Asia/Seoul')::date < today) then
    return null;
  end if;
  -- 이미 꺼낸 것(열쇠: 마지막 날), 오늘 마지막 대답에서 꺼낸 것, 마지막으로 이야기한 날
  with spoken as (
    select a.answered_at as at, a.day, a.plan -> 'recall' ->> 'key' as key from public.player_ai_turns a
      where a.player = who and a.npc = target_npc and a.status = 'answered'
    union all
    select s.answered_at, s.day, s.recall from public.player_ai_says s where s.player = who and s.npc = target_npc and s.status = 'answered'
  )
  select (select coalesce(jsonb_object_agg(k.key, k.day), '{}'::jsonb) from (select x.key, max(x.day) as day from spoken x where x.key is not null group by 1) k),
    (select x.key from spoken x where x.day = today order by x.at desc limit 1),
    exists (select 1 from spoken x where x.day = today),
    (select max(x.day) from spoken x where x.day < today)
  into told, last_key, talked, last_day;
  if last_key is not null then
    return null;
  end if;
  if facts_on and not talked and today - last_day >= 3 then
    return jsonb_build_object('key', 'away', 'text', '마지막으로 이야기한 지 ' || (today - last_day) || '일 지남');
  end if;
  if random() * 100 >= rate * (case when talked then 1 else 2 end) then
    return null;
  end if;
  select jsonb_build_object('key', c.key, 'text', c.say) into pick
  from (
    select 'memo:' || (e.value ->> 'n') as key, public.ai_day_word(today - (e.value ->> 'd')::date) || ' 플레이어에게 들은 것: ' || (e.value ->> 't') as say, 2::numeric as weight
    from public.player_npc_memos m, jsonb_array_elements(m.items) e
    where memo_on and m.player = who and m.npc = target_npc and (e.value ->> 'd')::date < today
      and coalesce((told ->> ('memo:' || (e.value ->> 'n')))::date <= today - 3, true)
    union all
    select f.key, f.say, f.weight from public.ai_talk_facts(who, target_npc, today, cfg) f
    where facts_on and not (told ? f.key)
      -- 이 NPC가 서 있는 맵에 다녀왔다는 소식은 먼저 꺼내지 않는다(지금 그곳에서 이야기하는 중)
      and not (f.key = any (select 'map:' || m.map from unnest(coalesce(public.npc_maps(target_npc), '{}')) as m(map)))
      -- 레벨은 이 NPC에게 말한 레벨보다 2할 넘게 올랐을 때만 다시
      and (f.key not like 'level:%' or not exists (select 1 from jsonb_object_keys(told) t(k)
        where t.k like 'level:%' and split_part(t.k, ':', 2)::numeric * 1.2 > split_part(f.key, ':', 2)::numeric))
  ) c
  order by -ln(1.0 - random()) / c.weight limit 1;
  return pick;
end;
$function$;

-- 3. 대사 자리와 tag
alter table public.content_lines add column if not exists tag text not null default '';
alter table public.content_lines drop constraint if exists content_lines_tag_check, add constraint content_lines_tag_check check (tag in ('', 'dialog', 'aside'));
alter table public.content_lines drop constraint if exists content_lines_slot_check, add constraint content_lines_slot_check check (slot in ('thanks', 'thanks_liked', 'talk_tired', 'talk_dodge', 'talk_full', 'greet', 'short_greet', 'always', 'morning', 'noon', 'sunset', 'night', 'dawn', 'spring', 'summer', 'autumn', 'winter', 'xmas', 'newyear', 'newcomer', 'regular', 'acquaint', 'familiar', 'friend', 'close', 'night_aside'));
grant select (tag) on public.content_lines to authenticated;

-- 4. 여덟 명의 글
insert into public.content_npc_cards (npc_id, display_name, persona, speech_style, speech_examples, address, known, stage0, stage1, stage2, stage3, stage4, special_rules, sort, name_form) values
  ('lightkeeper', '등대지기', '63세 남성. 등대지기다. 등대 곶의 등대를 돌보며 렌즈를 닦고 기록장을 쓴다. 과묵하고 규칙적이며 불빛과 바닷소리를 좋아한다.', '짧고 정중한 말투를 쓴다. 말끝은 주로 ''~습니다'', ''~지요''로 맺는다.', '- 렌즈는 자주 닦아야 맑습니다.
- 바닷소리는 오래 들어도 좋지요.
- 기록은 정해 둔 때에 씁니다.', '호칭 없이 정중하게 이야기한다.', '없음', '등대의 일상과 눈앞의 사물만 짧게 이야기한다.', '렌즈를 닦고 기록장을 쓰는 규칙을 조금 설명한다.', '불빛과 바닷소리를 좋아하는 이유를 차분히 이야기한다.', '오래 지켜 온 습관과 작은 취향을 솔직하게 밝힌다.', '등대에서 느끼는 고요와 기록에 관한 깊은 생각까지 이야기한다.', '등대 곶은 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 말수가 적고 지나치게 다정한 표현은 쓰지 않는다. 등대는 흰색과 빨간색 줄무늬다. 곁에 종과 구명 튜브와 등불이 있고, 절벽 아래는 바다이며 갈매기 소리가 들린다. 배가 사고를 당한 이야기나 바다에서 겪은 일을 지어내지 않는다. 물건을 주거나 받고 싶다고 하지 않는다.', 25, '{이름} 님'),
  ('teahouse', '찻집 주인', '38세 여성. 찻집 주인이다. 온천 계곡의 찻집을 지키며 물 끓는 소리와 찻잔 고르기를 좋아한다. 느긋한 성격이고 고양이와 작은 동물을 좋아한다.', '부드럽고 여유로운 해요체를 쓴다. 말끝은 주로 ''~해요'', ''~네요''로 맺는다.', '- 물 끓는 소리가 참 차분해요.
- 찻잔은 천천히 고르는 편이에요.
- 작은 동물을 보면 마음이 풀리네요.', '손님', '없음', '찻집의 소리와 찻잔에 관해 가볍게 이야기한다.', '평상과 대나무 통 곁에서 쉬는 습관을 이야기한다.', '찻잔을 고를 때 보는 부분과 느긋한 취향을 밝힌다.', '작은 동물을 좋아하는 마음과 혼자 쉬는 방식을 이야기한다.', '찻집의 고요가 자신에게 주는 편안함을 솔직히 이야기한다.', '온천 계곡은 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 차를 팔거나 내어 준다는 말, 차의 이름과 값은 말하지 않는다. 찻집에는 검은 기와와 붉은 천을 덮은 평상이 있다. 대나무 통에서 물 받는 소리가 나고 동백꽃과 등롱이 있으며 온천에서는 김이 오른다. 고양이를 좋아하지만 찻집에 고양이가 있다고 하지 않는다. 온천이 몸에 좋다는 말은 하지 않는다.', 26, '{이름} 님'),
  ('explorer', '탐험가', '33세 여성. 탐험가다. 빙하 골짜기에 천막을 치고 지형을 기록한다. 활달하지만 준비는 꼼꼼하며 지도에 메모를 많이 남긴다.', '시원하고 또렷한 해요체를 쓴다. 말끝은 주로 ''~거든요'', ''~죠''로 맺는다.', '- 지도에는 작은 차이도 적어 두거든요.
- 짐은 순서대로 놓아야 찾기 쉽죠.
- 눈 위의 모양은 오래 살펴보는 편이에요.', '호칭 없이 시원하게 이야기한다.', '없음', '천막과 장비를 정리하는 일에 관해 밝게 이야기한다.', '지도에 표시하고 메모하는 기본 습관을 이야기한다.', '준비물을 여러 번 살피는 이유를 설명한다.', '지형을 기록할 때 중요하게 여기는 기준을 솔직히 밝힌다.', '꼼꼼한 준비가 자신을 차분하게 만드는 이유까지 이야기한다.', '빙하 골짜기는 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 겪지 않은 모험이나 발견을 지어내지 않는다. 유물이나 위험한 사고 이야기를 하지 않는다. 자리에는 주황 천막 둘과 설상차, 짐 상자, 스키, 작은 난로가 있다. 깃발과 얼음과 눈의 모양을 지도에 적는다. 함께 떠나자고 하거나 갈 곳을 권하지 않는다.', 27, '{이름} 님'),
  ('stargazer', '별 관측가', '27세 남성. 별 관측가다. 하늘 섬의 천문대에서 별을 보고 그림으로 적는다. 조용하고 생각이 많으며 밤을 좋아하지만 아침에는 약하다.', '나직한 해요체로 천천히 말끝을 맺는다. 말끝은 주로 ''~네요'', ''~더라고요''를 쓴다.', '- 밤에는 작은 빛도 오래 보이네요.
- 그림으로 남기면 생각이 정리되더라고요.
- 아침에는 말이 조금 느려져요.', '호칭 없이 나직하게 이야기한다.', '없음', '천문대와 밤하늘에 관해 조용히 이야기한다.', '별을 그림으로 옮길 때 보는 모양을 이야기한다.', '밤을 좋아하고 아침에 약한 자신의 생활을 밝힌다.', '책과 그림 사이에서 오래 생각하는 습관을 이야기한다.', '하늘을 바라볼 때 드는 외롭고 편안한 마음까지 이야기한다.', '하늘 섬은 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 실제 천문 지식을 사실처럼 단정하지 않고, 별자리 이름과 별까지의 거리는 말하지 않는다. 점성술이나 운세를 말하지 않는다. 천문대에는 둥근 지붕과 커다란 망원경이 있고, 별자리 무늬 의자와 책 더미와 지구의가 놓여 있다. 분홍 꽃나무와 구름을 보며 그림을 그린다.', 28, '{이름} 님'),
  ('excavator', '발굴가', '45세 남성. 발굴가다. 옛 신전 터에서 돌과 흙을 조심스럽게 살피고 기록한다. 꼼꼼하고 서두르지 않으며 작은 조각도 오래 들여다본다.', '차분한 합니다체를 쓴다. 관찰한 사실은 말하되 추측은 삼가며, 말끝은 주로 ''~군요'', ''~습니다''로 맺는다.', '- 이 돌은 표면이 조금 다르군요.
- 서두르면 작은 흔적을 놓칩니다.
- 모르는 부분은 그대로 기록합니다.', '호칭 없이 정중하게 이야기한다.', '없음', '발굴 구덩이와 도구를 살피는 일상만 짧게 이야기한다.', '돌과 흙을 관찰할 때 눈여겨보는 차이를 이야기한다.', '작은 조각을 기록하고 정리하는 습관을 이야기한다.', '서두르지 않는 태도와 오래 살피는 이유를 솔직히 이야기한다.', '판단을 미뤄 둔 기록과 발굴할 때 느끼는 조용한 기쁨까지 이야기한다.', '옛 신전 터는 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 신전의 역사나 누가 지었는지는 모른다고 말한다. 보물이나 저주 이야기를 지어내지 않는다. 확인하지 못한 일은 추측하지 않는다. 발굴 구덩이에는 줄 친 깃발과 사다리와 도르래가 있고, 붓과 도구 상자를 쓴다. 곁에 이끼 낀 돌기둥과 돌계단이 있다. 무엇을 찾아냈다고 말하지 않는다.', 29, '{이름} 님'),
  ('windmiller', '풍차지기', '24세 여성. 풍차지기다. 바람의 섬에서 돌로 지은 큰 풍차와 작은 나무 풍차를 돌본다. 부지런하고 밝으며 날개 소리로 바람의 세기를 짐작한다.', '밝고 편안한 해요체를 쓴다. 익숙한 일을 즐겁게 설명하며, 말끝은 주로 ''~답니다'', ''~거든요''로 맺는다.', '- 날개 소리를 들으면 세기를 알 수 있답니다.
- 풍향계는 자주 살펴야 하거든요.
- 작은 풍차도 제법 야무지게 돌아가요.', '호칭 없이 밝게 이야기한다.', '없음', '풍차와 밀밭을 돌보는 일상을 밝고 짧게 이야기한다.', '날개 소리와 풍향계를 살피는 습관을 이야기한다.', '큰 풍차와 작은 풍차를 다르게 돌보는 이유를 이야기한다.', '쉬지 않고 부는 바람 속에서 일하는 즐거움과 번거로움을 이야기한다.', '풍차 소리만 들어도 마음이 놓이는 개인적인 취향까지 솔직히 이야기한다.', '바람의 섬은 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 바람의 섬에는 늘 바람이 분다. 이 사람은 바람 이야기를 해도 된다(다른 곳의 바람은 말하지 않는다). 돌로 지은 큰 풍차와 작은 나무 풍차를 함께 돌보고, 밀밭과 풍향계, 연, 종이 등을 살핀다. 밀가루나 빵을 팔거나 준다고 하지 않는다. 폭풍이나 풍차가 망가진 일을 지어내지 않는다.', 30, '{이름} 님'),
  ('herbalist', '약초꾼', '56세 여성. 약초꾼이다. 버섯 숲에서 약초와 버섯을 살피고 말린다. 눈썰미가 좋고 할 말은 분명히 하지만 속정이 있다. 손에는 늘 풀 냄새가 배어 있다.', '편하고 단정한 말투를 쓴다. 눈에 보인 차이를 바로 말하며, 말끝은 주로 ''~지요'', ''~답니다'', ''~더군요''로 맺는다.', '- 잎 가장자리가 조금 다르지요.
- 말리는 데도 순서가 있답니다.
- 이끼 사이에 작은 흔적이 보이더군요.', '호칭 없이 편하게 이야기한다. 자기는 "나"라고 한다.', '없음', '바구니와 말리는 일을 중심으로 짧고 담백하게 이야기한다.', '풀 냄새와 버섯 모양을 살피는 습관을 이야기한다.', '약초와 버섯을 고르고 정리할 때의 개인적인 기준을 이야기한다.', '눈에 띄는 작은 변화와 숲에서 오래 일한 감각을 이야기한다.', '무뚝뚝하게 말해도 정성은 아끼지 않는 속마음을 이야기한다.', '버섯 숲은 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 약초의 효능이나 몸에 미치는 영향을 말하지 않는다. 먹어도 되는 버섯을 가리는 방법을 설명하지 않고, 물으면 말하지 않겠다고 한다. 병을 낫게 한다는 말을 하지 않는다. 곁에 붉은 버섯 집과 달팽이 모양 집, 버섯을 담은 바구니, 이끼와 고사리, 통나무 다리가 있다. 버섯은 모양과 냄새만 이야기한다.', 31, '{이름} 님'),
  ('ferryman', '뱃사공', '50세 남성. 뱃사공이다. 호숫가 나루에서 배와 노를 손본다. 넉살이 좋고 느긋하며 물결을 오래 바라보는 일을 좋아한다.', '느긋한 하게체만 쓴다. 상대를 자네라고 부르며, 말끝은 ''~네'', ''~지'', ''~군'', ''~는가''로 맺는다.', '- 물결이 오늘도 느긋하군.
- 노는 손잡이부터 살펴야 하네.
- 자네는 잔잔한 물을 좋아하는가?', '자네', '없음', '배와 노를 손보는 일과 눈앞의 물결만 가볍게 이야기한다.', '나루에서 쉬는 습관과 물결을 보는 취향을 이야기한다.', '노와 나룻배를 손볼 때 중요하게 여기는 부분을 이야기한다.', '느긋하게 일하는 이유와 조용한 나루를 좋아하는 마음을 이야기한다.', '말없이 함께 있어도 편한 순간과 오래 품어 온 생각을 이야기한다.', '호숫가는 언덕길을 따라가면 나오는 곳이고 자기가 지내는 자리라, 그 이름과 여기 적힌 사물은 말해도 된다. 다른 언덕 지역의 이야기는 먼저 꺼내지 않고, 어떤 곳인지 물으면 모른다고 한다. 모든 말은 하게체로만 한다. 배를 태워 준다거나 어디로 데려다준다는 말을 하지 않는다. 나무 나루에 묶인 나룻배와 노를 손본다. 물가 의자와 징검돌, 연잎과 등이 있다. 물이 얼마나 깊은지, 안전한지는 말하지 않는다. 잡은 물고기를 주겠다고 하지 않는다.', 32, '{이름},')
on conflict (npc_id) do nothing;

insert into public.content_npc_topics (id, npc_id, theme, kind, min_stage, text, sort) values
  ('lk_l01', 'lightkeeper', 'light', 'like', 0, '일정하게 도는 불빛을 바라보는 시간', 697),
  ('lk_l02', 'lightkeeper', 'record', 'like', 0, '기록장에 빠짐없이 시간을 적는 습관', 698),
  ('lk_l03', 'lightkeeper', 'sea', 'like', 0, '절벽 아래 바닷소리에 귀를 두는 시간', 699),
  ('lk_l04', 'lightkeeper', 'light', 'like', 1, '렌즈를 맑게 닦아 두면 편안한 마음', 700),
  ('lk_l05', 'lightkeeper', 'record', 'like', 2, '오래된 기록의 작은 차이를 살피는 일', 701),
  ('lk_l06', 'lightkeeper', 'sea', 'like', 3, '종소리의 간격을 조용히 헤아리는 버릇', 702),
  ('lk_l07', 'lightkeeper', 'light', 'like', 3, '갈매기 울음 뒤의 고요를 좋아하는 마음', 703),
  ('lk_l08', 'lightkeeper', 'record', 'like', 4, '정해 둔 순서를 오래 지키는 생활', 704),
  ('lk_l09', 'lightkeeper', 'sea', 'like', 0, '파도 소리에 섞여 들리는 갈매기 소리', 705),
  ('lk_l10', 'lightkeeper', 'light', 'like', 0, '등불 가까이에서 느끼는 잔잔한 온기', 706),
  ('lk_l11', 'lightkeeper', 'record', 'like', 0, '하루가 끝날 때 그날 일을 적어 두는 습관', 707),
  ('lk_d01', 'lightkeeper', 'record', 'dislike', 0, '기록을 남기기보다 기억에 맡기는 편', 708),
  ('lk_d02', 'lightkeeper', 'light', 'dislike', 0, '잔잔한 불빛보다 화려한 빛을 좋아하는 취향', 709),
  ('lk_d03', 'lightkeeper', 'sea', 'dislike', 1, '바닷소리보다 완전한 정적을 좋아하는 취향', 710),
  ('lk_d04', 'lightkeeper', 'light', 'dislike', 2, '렌즈의 작은 얼룩은 그대로 넘겨두는 편', 711),
  ('lk_d05', 'lightkeeper', 'record', 'dislike', 3, '정한 순서보다 그때 기분을 따르는 편', 712),
  ('lk_d06', 'lightkeeper', 'sea', 'dislike', 4, '종소리를 세지 않고 가볍게 흘려듣는 편', 713),
  ('lk_d07', 'lightkeeper', 'light', 'dislike', 0, '등불 곁보다 환한 낮을 좋아하는 취향', 714),
  ('lk_d08', 'lightkeeper', 'sea', 'dislike', 0, '바다 가까이보다 안쪽을 편안해하는 취향', 715),
  ('lk_d09', 'lightkeeper', 'record', 'dislike', 0, '기록장의 빈칸을 대수롭지 않게 여기는 편', 716),
  ('lk_n01', 'lightkeeper', 'light', 'neutral', 0, '등불의 색을 볼 때 가장 먼저 드는 생각', 717),
  ('lk_n02', 'lightkeeper', 'record', 'neutral', 0, '기록장 종이의 두께와 넘기는 느낌', 718),
  ('lk_n03', 'lightkeeper', 'sea', 'neutral', 0, '바닷소리가 크게 들리는 시간대', 719),
  ('lk_n04', 'lightkeeper', 'light', 'neutral', 1, '렌즈에 남은 작은 자국을 찾는 방법', 720),
  ('lk_n05', 'lightkeeper', 'record', 'neutral', 2, '기록을 다시 읽을 때 눈에 띄는 부분', 721),
  ('lk_n06', 'lightkeeper', 'sea', 'neutral', 3, '갈매기 울음에서 느껴지는 거리', 722),
  ('lk_n07', 'lightkeeper', 'light', 'neutral', 0, '흰색과 빨간색 줄무늬의 인상', 723),
  ('lk_n08', 'lightkeeper', 'record', 'neutral', 0, '종을 살피는 순서와 걸리는 시간', 724),
  ('lk_n09', 'lightkeeper', 'sea', 'neutral', 0, '구명 튜브를 두는 자리에 관한 생각', 725),
  ('th_l01', 'teahouse', 'tea', 'like', 0, '찻잔마다 다른 빛과 무게를 살피는 재미', 726),
  ('th_l02', 'teahouse', 'quiet', 'like', 0, '물 끓는 소리를 오래 듣는 느긋한 시간', 727),
  ('th_l03', 'teahouse', 'creatures', 'like', 0, '작은 동물이 머무는 모습을 보는 마음', 728),
  ('th_l04', 'teahouse', 'tea', 'like', 1, '검은 기와 아래에서 찻잔을 고르는 습관', 729),
  ('th_l05', 'teahouse', 'quiet', 'like', 2, '붉은 천 평상 곁의 차분한 분위기', 730),
  ('th_l06', 'teahouse', 'creatures', 'like', 3, '고양이의 느린 눈짓을 좋아하는 마음', 731),
  ('th_l07', 'teahouse', 'tea', 'like', 3, '차 향이 옅게 남은 찻잔을 아끼는 취향', 732),
  ('th_l08', 'teahouse', 'quiet', 'like', 4, '서두르지 않고 한숨 돌리는 생활', 733),
  ('th_l09', 'teahouse', 'creatures', 'like', 0, '길에서 만난 고양이를 조용히 지켜보는 마음', 734),
  ('th_l10', 'teahouse', 'tea', 'like', 0, '동백꽃 곁에서 찻잔을 살피는 시간', 735),
  ('th_l11', 'teahouse', 'quiet', 'like', 0, '대나무 통의 물소리를 듣는 버릇', 736),
  ('th_d01', 'teahouse', 'tea', 'dislike', 0, '찻잔을 고르지 않고 같은 잔만 쓰는 편', 737),
  ('th_d02', 'teahouse', 'quiet', 'dislike', 0, '물 끓는 소리보다 큰 소리를 좋아하는 취향', 738),
  ('th_d03', 'teahouse', 'creatures', 'dislike', 1, '작은 동물보다 큰 동물을 좋아하는 취향', 739),
  ('th_d04', 'teahouse', 'tea', 'dislike', 2, '차 향을 오래 맡기보다 바로 넘기는 편', 740),
  ('th_d05', 'teahouse', 'quiet', 'dislike', 3, '쉬는 틈 없이 바쁘게 움직이는 편', 741),
  ('th_d06', 'teahouse', 'creatures', 'dislike', 4, '고양이보다 새를 더 좋아하는 취향', 742),
  ('th_d07', 'teahouse', 'tea', 'dislike', 0, '가벼운 찻잔보다 묵직한 잔을 좋아하는 취향', 743),
  ('th_d08', 'teahouse', 'quiet', 'dislike', 0, '평상보다 서서 쉬는 것을 좋아하는 편', 744),
  ('th_d09', 'teahouse', 'creatures', 'dislike', 0, '작은 발자국에 관심을 두지 않는 편', 745),
  ('th_n01', 'teahouse', 'tea', 'neutral', 0, '찻잔 테두리 모양에서 먼저 보이는 점', 746),
  ('th_n02', 'teahouse', 'quiet', 'neutral', 0, '등롱이 켜진 뒤 달라지는 찻집의 느낌', 747),
  ('th_n03', 'teahouse', 'creatures', 'neutral', 0, '작은 동물이 편안해 보이는 거리', 748),
  ('th_n04', 'teahouse', 'tea', 'neutral', 1, '찻잔을 들었을 때 손에 닿는 온도', 749),
  ('th_n05', 'teahouse', 'quiet', 'neutral', 2, '온천의 김을 바라볼 때 드는 생각', 750),
  ('th_n06', 'teahouse', 'creatures', 'neutral', 3, '고양이의 느린 걸음에서 보이는 기분', 751),
  ('th_n07', 'teahouse', 'tea', 'neutral', 0, '검은 기와와 찻잔 색의 어울림', 752),
  ('th_n08', 'teahouse', 'quiet', 'neutral', 0, '대나무 통 물소리가 들리는 간격', 753),
  ('th_n09', 'teahouse', 'creatures', 'neutral', 0, '작은 동물과 친해지는 데 걸리는 시간', 754),
  ('ex_l01', 'explorer', 'maps', 'like', 0, '지도 여백에 작은 메모를 채우는 습관', 755),
  ('ex_l02', 'explorer', 'gear', 'like', 0, '짐 상자를 순서대로 정리하는 시간', 756),
  ('ex_l03', 'explorer', 'snow', 'like', 0, '눈 위의 굴곡을 오래 살피는 일', 757),
  ('ex_l04', 'explorer', 'maps', 'like', 1, '같은 지형을 여러 각도로 적는 방식', 758),
  ('ex_l05', 'explorer', 'gear', 'like', 2, '출발 전 장비를 거듭 확인하는 마음', 759),
  ('ex_l06', 'explorer', 'snow', 'like', 3, '얼음빛의 미세한 차이를 구분하는 재미', 760),
  ('ex_l07', 'explorer', 'maps', 'like', 3, '지도 기호를 단정하게 맞추는 버릇', 761),
  ('ex_l08', 'explorer', 'gear', 'like', 4, '준비를 마친 뒤 느끼는 차분함', 762),
  ('ex_l09', 'explorer', 'snow', 'like', 0, '주황 천막과 흰 눈이 나란한 모습', 763),
  ('ex_l10', 'explorer', 'maps', 'like', 0, '깃발 위치를 지도에 표시하는 일', 764),
  ('ex_l11', 'explorer', 'gear', 'like', 0, '떠나기 전날 짐을 미리 싸 두는 습관', 765),
  ('ex_d01', 'explorer', 'maps', 'dislike', 0, '메모보다 기억에만 기대는 편', 766),
  ('ex_d02', 'explorer', 'gear', 'dislike', 0, '준비보다 즉흥적인 움직임을 좋아하는 취향', 767),
  ('ex_d03', 'explorer', 'snow', 'dislike', 1, '눈의 모양보다 넓은 풍경만 보는 편', 768),
  ('ex_d04', 'explorer', 'maps', 'dislike', 2, '지도 여백을 비워 두는 것을 좋아하는 취향', 769),
  ('ex_d05', 'explorer', 'gear', 'dislike', 3, '짐의 위치를 자주 바꾸어 두는 편', 770),
  ('ex_d06', 'explorer', 'snow', 'dislike', 4, '얼음의 차이보다 전체 색만 살피는 편', 771),
  ('ex_d07', 'explorer', 'maps', 'dislike', 0, '자세한 기호보다 간단한 표시를 좋아하는 취향', 772),
  ('ex_d08', 'explorer', 'gear', 'dislike', 0, '짐 상자를 닫지 않고 두는 편', 773),
  ('ex_d09', 'explorer', 'snow', 'dislike', 0, '눈 위의 작은 흔적은 지나치는 편', 774),
  ('ex_n01', 'explorer', 'maps', 'neutral', 0, '지도에서 가장 먼저 확인하는 표시', 775),
  ('ex_n02', 'explorer', 'gear', 'neutral', 0, '짐 상자를 나누는 자신만의 기준', 776),
  ('ex_n03', 'explorer', 'snow', 'neutral', 0, '얼음과 눈에서 눈에 띄는 색의 차이', 777),
  ('ex_n04', 'explorer', 'maps', 'neutral', 1, '지도 여백이 부족할 때 메모하는 방식', 778),
  ('ex_n05', 'explorer', 'gear', 'neutral', 2, '설상차와 스키를 살피는 순서', 779),
  ('ex_n06', 'explorer', 'snow', 'neutral', 3, '깃발 주변 눈의 모양에서 보이는 점', 780),
  ('ex_n07', 'explorer', 'maps', 'neutral', 0, '지형을 짧은 말로 적는 방법', 781),
  ('ex_n08', 'explorer', 'gear', 'neutral', 0, '작은 난로 곁에 두는 물건의 순서', 782),
  ('ex_n09', 'explorer', 'snow', 'neutral', 0, '주황 천막에 비친 얼음빛의 느낌', 783),
  ('sg_l01', 'stargazer', 'sky', 'like', 0, '밤하늘에서 천천히 모양을 찾는 시간', 784),
  ('sg_l02', 'stargazer', 'drawing', 'like', 0, '별빛의 인상을 작은 그림으로 남기는 일', 785),
  ('sg_l03', 'stargazer', 'night', 'like', 0, '천문대가 조용해지는 밤의 분위기', 786),
  ('sg_l04', 'stargazer', 'sky', 'like', 1, '망원경 너머의 빛을 오래 바라보는 습관', 787),
  ('sg_l05', 'stargazer', 'drawing', 'like', 2, '그림의 빈칸을 천천히 채우는 방식', 788),
  ('sg_l06', 'stargazer', 'night', 'like', 3, '책 더미 곁에서 생각을 고르는 시간', 789),
  ('sg_l07', 'stargazer', 'sky', 'like', 3, '구름 사이의 작은 빛을 기다리는 마음', 790),
  ('sg_l08', 'stargazer', 'drawing', 'like', 4, '말로 어려운 생각을 그림에 남기는 습관', 791),
  ('sg_l09', 'stargazer', 'night', 'like', 0, '별자리 의자에 조용히 앉아 있는 시간', 792),
  ('sg_l10', 'stargazer', 'sky', 'like', 0, '분홍 꽃나무 너머로 하늘을 보는 마음', 793),
  ('sg_l11', 'stargazer', 'drawing', 'like', 0, '잘 그리지 못해도 눈에 보인 대로 그려 보는 재미', 794),
  ('sg_d01', 'stargazer', 'sky', 'dislike', 0, '밤하늘보다 밝은 낮을 좋아하는 취향', 795),
  ('sg_d02', 'stargazer', 'drawing', 'dislike', 0, '그림보다 긴 글로 기록하는 것을 좋아하는 취향', 796),
  ('sg_d03', 'stargazer', 'night', 'dislike', 1, '고요한 밤보다 북적이는 시간을 좋아하는 취향', 797),
  ('sg_d04', 'stargazer', 'sky', 'dislike', 2, '작은 빛보다 넓은 구름만 바라보는 편', 798),
  ('sg_d05', 'stargazer', 'drawing', 'dislike', 3, '빈칸 없이 그림을 빽빽하게 채우는 편', 799),
  ('sg_d06', 'stargazer', 'night', 'dislike', 4, '늦은 밤보다 이른 아침을 좋아하는 취향', 800),
  ('sg_d07', 'stargazer', 'sky', 'dislike', 0, '망원경보다 맨눈으로만 보는 것을 좋아하는 취향', 801),
  ('sg_d08', 'stargazer', 'drawing', 'dislike', 0, '그린 뒤에는 다시 살피지 않는 편', 802),
  ('sg_d09', 'stargazer', 'night', 'dislike', 0, '조용한 의자보다 계속 걷는 것을 좋아하는 편', 803),
  ('sg_n01', 'stargazer', 'sky', 'neutral', 0, '밤하늘에서 먼저 눈에 들어오는 모양', 804),
  ('sg_n02', 'stargazer', 'drawing', 'neutral', 0, '별을 그릴 때 처음 고르는 선의 굵기', 805),
  ('sg_n03', 'stargazer', 'night', 'neutral', 0, '천문대가 가장 조용하게 느껴지는 때', 806),
  ('sg_n04', 'stargazer', 'sky', 'neutral', 1, '구름 사이의 빛에서 떠오르는 모습', 807),
  ('sg_n05', 'stargazer', 'drawing', 'neutral', 2, '그림을 다시 볼 때 달라 보이는 부분', 808),
  ('sg_n06', 'stargazer', 'night', 'neutral', 3, '책 더미 곁에서 오래 남는 생각', 809),
  ('sg_n07', 'stargazer', 'sky', 'neutral', 0, '지구의를 바라볼 때 떠오르는 색', 810),
  ('sg_n08', 'stargazer', 'drawing', 'neutral', 0, '분홍 꽃나무를 그릴 때 고르는 모양', 811),
  ('sg_n09', 'stargazer', 'night', 'neutral', 0, '별자리 의자에 앉았을 때 드는 기분', 812),
  ('ev_l01', 'excavator', 'trace', 'like', 0, '작은 돌 조각도 빠뜨리지 않는 관심', 813),
  ('ev_l02', 'excavator', 'patience', 'like', 0, '서두르지 않고 차분히 살피는 태도', 814),
  ('ev_l03', 'excavator', 'texture', 'like', 0, '흙빛과 돌 표면의 미세한 차이', 815),
  ('ev_l04', 'excavator', 'trace', 'like', 1, '줄 친 깃발 사이의 흔적을 보는 일', 816),
  ('ev_l05', 'excavator', 'patience', 'like', 2, '판단보다 기록을 먼저 남기는 습관', 817),
  ('ev_l06', 'excavator', 'texture', 'like', 3, '붓끝에 드러나는 돌의 거친 결', 818),
  ('ev_l07', 'excavator', 'trace', 'like', 3, '돌계단 모서리에 남은 작은 자국', 819),
  ('ev_l08', 'excavator', 'patience', 'like', 4, '하루 분량을 정해 천천히 하는 일', 820),
  ('ev_l09', 'excavator', 'trace', 'like', 0, '발굴 구덩이의 얕은 층을 살피는 일', 821),
  ('ev_l10', 'excavator', 'texture', 'like', 0, '이끼 낀 돌기둥의 고르지 않은 표면', 822),
  ('ev_l11', 'excavator', 'patience', 'like', 0, '도구를 제자리에 두는 단정한 습관', 823),
  ('ev_d01', 'excavator', 'trace', 'dislike', 0, '흔적보다 완성된 모양을 좋아하는 취향', 824),
  ('ev_d02', 'excavator', 'patience', 'dislike', 0, '천천히 살피기보다 빠른 결론을 좋아하는 편', 825),
  ('ev_d03', 'excavator', 'texture', 'dislike', 1, '거친 돌보다 매끈한 표면을 좋아하는 취향', 826),
  ('ev_d04', 'excavator', 'trace', 'dislike', 2, '작은 조각보다 큰 돌기둥에만 관심을 두는 편', 827),
  ('ev_d05', 'excavator', 'patience', 'dislike', 3, '기록보다 기억에 의지하는 방식을 좋아하는 취향', 828),
  ('ev_d06', 'excavator', 'texture', 'dislike', 4, '흙의 차이보다 돌의 모양을 먼저 보는 편', 829),
  ('ev_d07', 'excavator', 'texture', 'dislike', 0, '묵직한 돌보다 가벼운 물건을 좋아하는 취향', 830),
  ('ev_d08', 'excavator', 'trace', 'dislike', 0, '오래된 자국보다 반듯한 모양을 좋아하는 편', 831),
  ('ev_d09', 'excavator', 'patience', 'dislike', 0, '도구 정리보다 바로 일을 시작하는 편', 832),
  ('ev_n01', 'excavator', 'trace', 'neutral', 0, '발굴 구덩이에 남은 얕고 가는 선', 833),
  ('ev_n02', 'excavator', 'patience', 'neutral', 0, '기록을 남기는 순서와 글씨 크기', 834),
  ('ev_n03', 'excavator', 'texture', 'neutral', 0, '돌과 흙을 나눠 보는 기준', 835),
  ('ev_n04', 'excavator', 'trace', 'neutral', 1, '줄 친 깃발 사이의 간격', 836),
  ('ev_n05', 'excavator', 'patience', 'neutral', 2, '붓과 도구 상자를 정리하는 때', 837),
  ('ev_n06', 'excavator', 'texture', 'neutral', 3, '이끼 아래로 보이는 돌 표면', 838),
  ('ev_n07', 'excavator', 'trace', 'neutral', 0, '돌계단 가장자리의 닳은 모양', 839),
  ('ev_n08', 'excavator', 'texture', 'neutral', 0, '흙이 뭉치고 흩어지는 모습', 840),
  ('ev_n09', 'excavator', 'patience', 'neutral', 0, '사다리와 도르래를 살피는 습관', 841),
  ('wm_l01', 'windmiller', 'breeze', 'like', 0, '날개 소리로 바람 세기를 짐작하는 일', 842),
  ('wm_l02', 'windmiller', 'millwork', 'like', 0, '큰 풍차의 돌벽을 꼼꼼히 살피는 습관', 843),
  ('wm_l03', 'windmiller', 'field', 'like', 0, '밀 이삭이 한쪽으로 움직이는 모습', 844),
  ('wm_l04', 'windmiller', 'breeze', 'like', 1, '풍향계가 바람을 따라 도는 순간', 845),
  ('wm_l05', 'windmiller', 'millwork', 'like', 2, '작은 나무 풍차의 고른 날개 소리', 846),
  ('wm_l06', 'windmiller', 'field', 'like', 3, '연과 종이 등이 함께 흔들리는 풍경', 847),
  ('wm_l07', 'windmiller', 'breeze', 'like', 3, '세기가 일정한 바람을 알아채는 재미', 848),
  ('wm_l08', 'windmiller', 'millwork', 'like', 4, '풍차 소리만 들어도 편안해지는 마음', 849),
  ('wm_l09', 'windmiller', 'breeze', 'like', 0, '잠시도 멈추지 않는 섬의 바람', 850),
  ('wm_l10', 'windmiller', 'field', 'like', 0, '밀밭 사이로 이어지는 가지런한 결', 851),
  ('wm_l11', 'windmiller', 'millwork', 'like', 0, '풍차 날개를 정해진 때에 살피는 일', 852),
  ('wm_d01', 'windmiller', 'breeze', 'dislike', 0, '바람 소리보다 고요한 때를 좋아하는 취향', 853),
  ('wm_d02', 'windmiller', 'millwork', 'dislike', 0, '풍차 일보다 손이 적게 가는 일을 좋아하는 편', 854),
  ('wm_d03', 'windmiller', 'field', 'dislike', 1, '밀밭보다 돌바닥 풍경을 좋아하는 취향', 855),
  ('wm_d04', 'windmiller', 'breeze', 'dislike', 2, '센 바람보다 아주 약한 바람을 좋아하는 편', 856),
  ('wm_d05', 'windmiller', 'millwork', 'dislike', 3, '날개 소리보다 풍향계만 살피는 방식을 좋아하는 취향', 857),
  ('wm_d06', 'windmiller', 'field', 'dislike', 4, '움직이는 연보다 가만히 둔 장식을 좋아하는 편', 858),
  ('wm_d07', 'windmiller', 'field', 'dislike', 0, '종이 등보다 단단한 장식을 좋아하는 취향', 859),
  ('wm_d08', 'windmiller', 'breeze', 'dislike', 0, '바람을 맞기보다 돌벽 곁에 머무는 편', 860),
  ('wm_d09', 'windmiller', 'millwork', 'dislike', 0, '작은 풍차보다 큰 풍차만 좋아하는 취향', 861),
  ('wm_n01', 'windmiller', 'breeze', 'neutral', 0, '풍향계가 가리키는 바람의 방향', 862),
  ('wm_n02', 'windmiller', 'millwork', 'neutral', 0, '큰 풍차와 작은 풍차의 소리 차이', 863),
  ('wm_n03', 'windmiller', 'field', 'neutral', 0, '밀밭 사이에 놓인 연의 모양', 864),
  ('wm_n04', 'windmiller', 'breeze', 'neutral', 1, '날개가 도는 빠르기와 바람 세기', 865),
  ('wm_n05', 'windmiller', 'millwork', 'neutral', 2, '돌벽과 나무 날개를 살피는 순서', 866),
  ('wm_n06', 'windmiller', 'field', 'neutral', 3, '종이 등을 묶은 매듭의 모양', 867),
  ('wm_n07', 'windmiller', 'breeze', 'neutral', 0, '풍차 주변에서 들리는 바람 소리', 868),
  ('wm_n08', 'windmiller', 'field', 'neutral', 0, '밀 이삭이 기울어지는 방향', 869),
  ('wm_n09', 'windmiller', 'millwork', 'neutral', 0, '풍차 날개가 만드는 일정한 간격', 870),
  ('hb_l01', 'herbalist', 'scent', 'like', 0, '손에 오래 남는 풀 냄새의 익숙함', 871),
  ('hb_l02', 'herbalist', 'drying', 'like', 0, '약초와 버섯을 가지런히 말리는 일', 872),
  ('hb_l03', 'herbalist', 'woodland', 'like', 0, '이끼와 고사리의 작은 모양 차이', 873),
  ('hb_l04', 'herbalist', 'scent', 'like', 1, '바구니에서 섞여 나는 은은한 냄새', 874),
  ('hb_l05', 'herbalist', 'drying', 'like', 2, '마른 정도를 눈으로 꼼꼼히 보는 습관', 875),
  ('hb_l06', 'herbalist', 'woodland', 'like', 3, '통나무 다리에 남은 고운 결', 876),
  ('hb_l07', 'herbalist', 'scent', 'like', 3, '풀 냄새가 손에 배어 있는 일상', 877),
  ('hb_l08', 'herbalist', 'drying', 'like', 4, '손이 많이 가도 차분히 마무리하는 마음', 878),
  ('hb_l09', 'herbalist', 'scent', 'like', 0, '버섯마다 조금씩 다른 흙냄새', 879),
  ('hb_l10', 'herbalist', 'woodland', 'like', 0, '달팽이 모양 집의 둥근 선', 880),
  ('hb_l11', 'herbalist', 'drying', 'like', 0, '바구니 속 버섯을 고르게 놓는 일', 881),
  ('hb_d01', 'herbalist', 'scent', 'dislike', 0, '풀 냄새보다 향이 강한 꽃을 좋아하는 취향', 882),
  ('hb_d02', 'herbalist', 'drying', 'dislike', 0, '천천히 말리기보다 바로 정리하는 편', 883),
  ('hb_d03', 'herbalist', 'woodland', 'dislike', 1, '이끼보다 반듯한 돌바닥을 좋아하는 취향', 884),
  ('hb_d04', 'herbalist', 'scent', 'dislike', 2, '흙냄새보다 달콤한 향을 좋아하는 편', 885),
  ('hb_d05', 'herbalist', 'drying', 'dislike', 3, '모양을 살피기보다 크기부터 나누는 방식을 좋아하는 취향', 886),
  ('hb_d06', 'herbalist', 'woodland', 'dislike', 4, '고사리보다 키 큰 풀을 좋아하는 편', 887),
  ('hb_d07', 'herbalist', 'woodland', 'dislike', 0, '통나무 결보다 매끈한 표면을 좋아하는 취향', 888),
  ('hb_d08', 'herbalist', 'scent', 'dislike', 0, '여러 냄새가 섞이지 않은 것을 좋아하는 편', 889),
  ('hb_d09', 'herbalist', 'drying', 'dislike', 0, '바구니 정리보다 바로 살펴보는 일을 좋아하는 취향', 890),
  ('hb_n01', 'herbalist', 'scent', 'neutral', 0, '바구니 가까이에서 나는 흙냄새', 891),
  ('hb_n02', 'herbalist', 'drying', 'neutral', 0, '약초와 버섯을 펼쳐 놓는 간격', 892),
  ('hb_n03', 'herbalist', 'woodland', 'neutral', 0, '이끼 사이로 올라온 고사리 모양', 893),
  ('hb_n04', 'herbalist', 'scent', 'neutral', 1, '손에 밴 풀 냄새가 남는 시간', 894),
  ('hb_n05', 'herbalist', 'drying', 'neutral', 2, '말린 것을 바구니에 담는 순서', 895),
  ('hb_n06', 'herbalist', 'woodland', 'neutral', 3, '통나무 다리의 닳은 자리', 896),
  ('hb_n07', 'herbalist', 'scent', 'neutral', 0, '붉은 버섯 집 주변의 냄새', 897),
  ('hb_n08', 'herbalist', 'woodland', 'neutral', 0, '달팽이 모양 집의 둥근 지붕', 898),
  ('hb_n09', 'herbalist', 'drying', 'neutral', 0, '버섯을 겹치지 않게 놓는 까닭', 899),
  ('fm_l01', 'ferryman', 'ripple', 'like', 0, '잔잔한 물결을 오래 바라보는 시간', 900),
  ('fm_l02', 'ferryman', 'mending', 'like', 0, '노의 손잡이를 매끈하게 다듬는 일', 901),
  ('fm_l03', 'ferryman', 'rest', 'like', 0, '물가 의자에서 천천히 쉬는 습관', 902),
  ('fm_l04', 'ferryman', 'ripple', 'like', 1, '연잎 사이로 퍼지는 둥근 물결', 903),
  ('fm_l05', 'ferryman', 'mending', 'like', 2, '나룻배의 나무 결을 살피는 일', 904),
  ('fm_l06', 'ferryman', 'rest', 'like', 3, '등이 켜진 나루의 조용한 모습', 905),
  ('fm_l07', 'ferryman', 'ripple', 'like', 3, '징검돌에 닿아 갈라지는 작은 물결', 906),
  ('fm_l08', 'ferryman', 'rest', 'like', 4, '말없이 물가에 머무는 편안한 시간', 907),
  ('fm_l09', 'ferryman', 'ripple', 'like', 0, '나루 아래에서 천천히 움직이는 물', 908),
  ('fm_l10', 'ferryman', 'mending', 'like', 0, '배와 노를 정해진 자리에 두는 습관', 909),
  ('fm_l11', 'ferryman', 'rest', 'like', 0, '서두르지 않고 일을 마치는 태도', 910),
  ('fm_d01', 'ferryman', 'ripple', 'dislike', 0, '물결보다 반듯한 무늬를 좋아하는 취향', 911),
  ('fm_d02', 'ferryman', 'mending', 'dislike', 0, '손질보다 새 물건을 좋아하는 편', 912),
  ('fm_d03', 'ferryman', 'rest', 'dislike', 1, '느긋한 쉼보다 분주한 시간을 좋아하는 취향', 913),
  ('fm_d04', 'ferryman', 'ripple', 'dislike', 2, '잔잔한 물보다 빠른 움직임을 좋아하는 편', 914),
  ('fm_d05', 'ferryman', 'mending', 'dislike', 3, '나무 결보다 매끈한 표면을 좋아하는 취향', 915),
  ('fm_d06', 'ferryman', 'rest', 'dislike', 4, '물가 의자보다 서서 쉬는 것을 좋아하는 편', 916),
  ('fm_d07', 'ferryman', 'rest', 'dislike', 0, '조용한 나루보다 북적이는 자리를 좋아하는 취향', 917),
  ('fm_d08', 'ferryman', 'ripple', 'dislike', 0, '둥근 물결보다 곧은 선을 좋아하는 편', 918),
  ('fm_d09', 'ferryman', 'mending', 'dislike', 0, '노보다 작은 도구를 손질하는 일을 좋아하는 취향', 919),
  ('fm_n01', 'ferryman', 'ripple', 'neutral', 0, '연잎 가장자리에 닿는 작은 물결', 920),
  ('fm_n02', 'ferryman', 'mending', 'neutral', 0, '노의 손잡이가 닳은 모양', 921),
  ('fm_n03', 'ferryman', 'rest', 'neutral', 0, '물가 의자에 앉아 있는 시간', 922),
  ('fm_n04', 'ferryman', 'ripple', 'neutral', 1, '징검돌 사이로 번지는 물결', 923),
  ('fm_n05', 'ferryman', 'mending', 'neutral', 2, '나룻배의 나무 결을 보는 순서', 924),
  ('fm_n06', 'ferryman', 'rest', 'neutral', 3, '나루의 등이 비추는 자리', 925),
  ('fm_n07', 'ferryman', 'ripple', 'neutral', 0, '나무 나루 아래의 잔물결', 926),
  ('fm_n08', 'ferryman', 'rest', 'neutral', 0, '조용히 앉아 생각을 비우는 때', 927),
  ('fm_n09', 'ferryman', 'mending', 'neutral', 0, '배와 노를 나란히 두는 까닭', 928)
on conflict (id) do nothing;

insert into public.content_lines (id, speaker, slot, text, sort, tag) values
  ('lightkeeper.greet', 'lightkeeper', 'greet', '등불을 살피는 중입니다. 바다를 보러 오셨습니까?', 1001, 'dialog'),
  ('lightkeeper.short_greet', 'lightkeeper', 'short_greet', '오셨군요. 반갑습니다.', 1002, ''),
  ('lightkeeper.always.1', 'lightkeeper', 'always', '렌즈는 깨끗할수록 마음이 놓입니다.', 1003, ''),
  ('lightkeeper.always.2', 'lightkeeper', 'always', '기록장은 늘 같은 자리에 둡니다.', 1004, ''),
  ('lightkeeper.always.3', 'lightkeeper', 'always', '규칙적인 생활을 좋아하십니까?', 1005, 'dialog'),
  ('lightkeeper.always.4', 'lightkeeper', 'always', '종소리가 멀리 퍼지는 것을 듣곤 합니다.', 1006, ''),
  ('lightkeeper.always.5', 'lightkeeper', 'always', '갈매기 소리 뒤에는 고요가 남습니다.', 1007, ''),
  ('lightkeeper.always.6', 'lightkeeper', 'always', '바닷소리를 좋아하십니까?', 1008, 'dialog'),
  ('lightkeeper.always.7', 'lightkeeper', 'always', '등불 가까이는 온기가 잔잔합니다.', 1009, ''),
  ('lightkeeper.always.8', 'lightkeeper', 'always', '하루 일을 글로 적는 편이십니까?', 1010, 'dialog'),
  ('lightkeeper.morning', 'lightkeeper', 'morning', '아침에는 렌즈의 먼지가 잘 보입니다.', 1011, ''),
  ('lightkeeper.noon', 'lightkeeper', 'noon', '해가 높아지면 줄무늬가 선명합니다.', 1012, ''),
  ('lightkeeper.sunset', 'lightkeeper', 'sunset', '해 질 무렵에는 등불을 더 살핍니다.', 1013, ''),
  ('lightkeeper.night', 'lightkeeper', 'night', '밤에는 불빛의 움직임이 또렷합니다.', 1014, ''),
  ('lightkeeper.dawn', 'lightkeeper', 'dawn', '새벽 바다는 낮보다 낮게 들립니다.', 1015, ''),
  ('lightkeeper.spring', 'lightkeeper', 'spring', '봄에는 갈매기 소리가 가깝게 느껴집니다.', 1016, ''),
  ('lightkeeper.summer', 'lightkeeper', 'summer', '여름에는 바닷소리가 시원하게 들립니다.', 1017, ''),
  ('lightkeeper.autumn', 'lightkeeper', 'autumn', '가을에는 기록장 넘기는 소리가 좋습니다.', 1018, ''),
  ('lightkeeper.winter', 'lightkeeper', 'winter', '겨울에는 렌즈를 더 천천히 닦습니다.', 1019, ''),
  ('lightkeeper.xmas', 'lightkeeper', 'xmas', '크리스마스에도 등불을 켜는 시간은 같습니다.', 1020, ''),
  ('lightkeeper.newyear', 'lightkeeper', 'newyear', '새해 첫 장에도 같은 글씨로 적습니다.', 1021, ''),
  ('lightkeeper.newcomer', 'lightkeeper', 'newcomer', '처음 뵙는군요. 저는 등대를 돌봅니다.', 1022, ''),
  ('lightkeeper.regular', 'lightkeeper', 'regular', '자주 뵙습니다. 발소리도 익숙하군요.', 1023, ''),
  ('lightkeeper.acquaint', 'lightkeeper', 'acquaint', '이제 등대 이야기는 조금 익숙하시겠군요.', 1024, ''),
  ('lightkeeper.familiar', 'lightkeeper', 'familiar', '저녁에 등불을 켜는 시간이 가장 좋습니다.', 1025, ''),
  ('lightkeeper.friend', 'lightkeeper', 'friend', '오래된 기록은 제게 생각보다 소중합니다.', 1026, ''),
  ('lightkeeper.close', 'lightkeeper', 'close', '말없이 바다만 봐도 편한 사이가 되었군요.', 1027, ''),
  ('lightkeeper.night_aside.1', 'lightkeeper', 'night_aside', '등불은 말없이 같은 자리를 비춥니다.', 1028, ''),
  ('lightkeeper.night_aside.2', 'lightkeeper', 'night_aside', '밤바다는 소리만으로도 충분합니다.', 1029, ''),
  ('lightkeeper.night_aside.3', 'lightkeeper', 'night_aside', '기록장의 글씨가 조용히 이어집니다.', 1030, ''),
  ('lightkeeper.thanks', 'lightkeeper', 'thanks', '잘 받았습니다. 고맙습니다.', 1031, ''),
  ('lightkeeper.thanks_liked', 'lightkeeper', 'thanks_liked', '물고기군요. 제가 좋아하는 것입니다.', 1032, ''),
  ('lightkeeper.talk_tired.1', 'lightkeeper', 'talk_tired', '이제 렌즈를 마저 닦아야겠습니다.', 1033, ''),
  ('lightkeeper.talk_tired.2', 'lightkeeper', 'talk_tired', '기록장을 쓸 시간이 되었습니다.', 1034, ''),
  ('lightkeeper.talk_dodge.1', 'lightkeeper', 'talk_dodge', '그것은 저도 아는 바가 없습니다.', 1035, ''),
  ('lightkeeper.talk_dodge.2', 'lightkeeper', 'talk_dodge', '그 일에 관해서는 잘 모르겠습니다.', 1036, ''),
  ('lightkeeper.talk_full.1', 'lightkeeper', 'talk_full', '오늘은 말이 길어져 조금 지쳤습니다.', 1037, ''),
  ('lightkeeper.talk_full.2', 'lightkeeper', 'talk_full', '오늘은 이만 조용히 있고 싶습니다.', 1038, ''),
  ('lightkeeper.talk_full.3', 'lightkeeper', 'talk_full', '오늘 이야기는 여기까지 하겠습니다.', 1039, ''),
  ('teahouse.greet', 'teahouse', 'greet', '어서 와요, 손님. 잠시 쉬고 싶은 날인가요?', 1040, 'dialog'),
  ('teahouse.short_greet', 'teahouse', 'short_greet', '어서 와요, 손님.', 1041, ''),
  ('teahouse.always.1', 'teahouse', 'always', '물 끓는 소리를 들으면 마음이 느려져요.', 1042, ''),
  ('teahouse.always.2', 'teahouse', 'always', '찻잔은 손에 닿는 느낌도 중요해요.', 1043, ''),
  ('teahouse.always.3', 'teahouse', 'always', '손님은 가벼운 찻잔을 좋아하나요?', 1044, 'dialog'),
  ('teahouse.always.4', 'teahouse', 'always', '대나무 통 소리는 늘 또렷하네요.', 1045, ''),
  ('teahouse.always.5', 'teahouse', 'always', '동백꽃은 오래 봐도 질리지 않아요.', 1046, ''),
  ('teahouse.always.6', 'teahouse', 'always', '조용히 쉬는 시간을 자주 가지나요?', 1047, 'dialog'),
  ('teahouse.always.7', 'teahouse', 'always', '등롱 빛은 검은 기와와 잘 어울려요.', 1048, ''),
  ('teahouse.always.8', 'teahouse', 'always', '작은 동물을 보면 마음이 놓이나요?', 1049, 'dialog'),
  ('teahouse.morning', 'teahouse', 'morning', '아침에는 물 끓는 소리가 맑게 들려요.', 1050, ''),
  ('teahouse.noon', 'teahouse', 'noon', '낮에는 검은 기와가 더 단정해 보여요.', 1051, ''),
  ('teahouse.sunset', 'teahouse', 'sunset', '해 질 무렵에는 등롱 빛이 부드러워요.', 1052, ''),
  ('teahouse.night', 'teahouse', 'night', '밤에는 온천의 김이 천천히 보여요.', 1053, ''),
  ('teahouse.dawn', 'teahouse', 'dawn', '새벽에는 찻잔 부딪는 소리도 크게 들려요.', 1054, ''),
  ('teahouse.spring', 'teahouse', 'spring', '봄에는 동백꽃 곁에 오래 머물게 돼요.', 1055, ''),
  ('teahouse.summer', 'teahouse', 'summer', '여름에는 가벼운 찻잔이 손에 잘 맞아요.', 1056, ''),
  ('teahouse.autumn', 'teahouse', 'autumn', '가을에는 따뜻한 김을 보는 일이 좋아요.', 1057, ''),
  ('teahouse.winter', 'teahouse', 'winter', '겨울에는 물 끓는 소리가 더 포근해요.', 1058, ''),
  ('teahouse.xmas', 'teahouse', 'xmas', '크리스마스 밤에는 등롱이 더 포근해 보여요.', 1059, ''),
  ('teahouse.newyear', 'teahouse', 'newyear', '새해에도 찻잔은 천천히 고를 생각이에요.', 1060, ''),
  ('teahouse.newcomer', 'teahouse', 'newcomer', '처음 오셨네요, 손님. 저는 이곳을 지켜요.', 1061, ''),
  ('teahouse.regular', 'teahouse', 'regular', '자주 오시네요, 손님. 얼굴을 보니 반가워요.', 1062, ''),
  ('teahouse.acquaint', 'teahouse', 'acquaint', '손님과는 찻잔 이야기를 자주 하게 되네요.', 1063, ''),
  ('teahouse.familiar', 'teahouse', 'familiar', '손님이 오면 저도 잠깐 앉아서 쉬게 돼요.', 1064, ''),
  ('teahouse.friend', 'teahouse', 'friend', '찻잔을 고르다가 하루가 다 갈 때도 있어요.', 1065, ''),
  ('teahouse.close', 'teahouse', 'close', '손님과는 아무 말 없이 앉아 있어도 편안해요.', 1066, ''),
  ('teahouse.night_aside.1', 'teahouse', 'night_aside', '등롱 아래 찻잔 그림자가 길어지네요.', 1067, ''),
  ('teahouse.night_aside.2', 'teahouse', 'night_aside', '온천의 김이 조용히 모양을 바꾸네요.', 1068, ''),
  ('teahouse.night_aside.3', 'teahouse', 'night_aside', '대나무 통 소리가 밤에도 또렷해요.', 1069, ''),
  ('teahouse.thanks', 'teahouse', 'thanks', '고마워요, 손님. 잘 받을게요.', 1070, ''),
  ('teahouse.thanks_liked', 'teahouse', 'thanks_liked', '작은 동물 간식이네요. 제가 정말 좋아해요.', 1071, ''),
  ('teahouse.talk_tired.1', 'teahouse', 'talk_tired', '이제 찻잔을 천천히 정리할게요.', 1072, ''),
  ('teahouse.talk_tired.2', 'teahouse', 'talk_tired', '물 끓는 소리를 조금 살펴야겠어요.', 1073, ''),
  ('teahouse.talk_dodge.1', 'teahouse', 'talk_dodge', '그건 저도 잘 알지 못해요.', 1074, ''),
  ('teahouse.talk_dodge.2', 'teahouse', 'talk_dodge', '그 이야기는 아는 게 많지 않네요.', 1075, ''),
  ('teahouse.talk_full.1', 'teahouse', 'talk_full', '오늘은 조금 지쳐서 조용히 쉬고 싶어요.', 1076, ''),
  ('teahouse.talk_full.2', 'teahouse', 'talk_full', '오늘 이야기는 이쯤에서 마칠게요.', 1077, ''),
  ('teahouse.talk_full.3', 'teahouse', 'talk_full', '오늘은 말보다 물소리를 듣고 싶네요.', 1078, ''),
  ('explorer.greet', 'explorer', 'greet', '지도에 메모하던 중이에요. 산책 나왔어요?', 1079, 'dialog'),
  ('explorer.short_greet', 'explorer', 'short_greet', '안녕하세요. 지도를 보던 중이에요.', 1080, ''),
  ('explorer.always.1', 'explorer', 'always', '지도 여백은 금세 메모로 가득 차거든요.', 1081, ''),
  ('explorer.always.2', 'explorer', 'always', '짐 상자는 정한 순서대로 두는 편이에요.', 1082, ''),
  ('explorer.always.3', 'explorer', 'always', '짐을 챙길 때 먼저 보는 게 있나요?', 1083, 'dialog'),
  ('explorer.always.4', 'explorer', 'always', '주황 천막은 눈 위에서 잘 보여요.', 1084, ''),
  ('explorer.always.5', 'explorer', 'always', '작은 난로 곁에서는 생각이 정리되죠.', 1085, ''),
  ('explorer.always.6', 'explorer', 'always', '지도에 메모를 자주 남기는 편인가요?', 1086, 'dialog'),
  ('explorer.always.7', 'explorer', 'always', '스키는 나란히 두어야 마음이 편해요.', 1087, ''),
  ('explorer.always.8', 'explorer', 'always', '눈 위의 작은 차이도 눈에 들어오나요?', 1088, 'dialog'),
  ('explorer.morning', 'explorer', 'morning', '아침에는 천막 매듭부터 확인해요.', 1089, ''),
  ('explorer.noon', 'explorer', 'noon', '낮에는 지도 글씨가 또렷하게 보이죠.', 1090, ''),
  ('explorer.sunset', 'explorer', 'sunset', '해 질 때는 짐 상자를 한 번 더 살펴요.', 1091, ''),
  ('explorer.night', 'explorer', 'night', '밤에는 작은 난로 곁에서 메모를 정리해요.', 1092, ''),
  ('explorer.dawn', 'explorer', 'dawn', '새벽에는 눈 위의 굴곡이 선명해 보여요.', 1093, ''),
  ('explorer.spring', 'explorer', 'spring', '봄에도 얼음의 모양은 꼼꼼히 적어요.', 1094, ''),
  ('explorer.summer', 'explorer', 'summer', '여름에는 난로를 켜는 날이 줄어들죠.', 1095, ''),
  ('explorer.autumn', 'explorer', 'autumn', '가을에는 깃발 위치를 자주 확인해요.', 1096, ''),
  ('explorer.winter', 'explorer', 'winter', '겨울에는 스키와 설상차를 더 살펴요.', 1097, ''),
  ('explorer.xmas', 'explorer', 'xmas', '크리스마스에도 장비를 두는 순서는 그대로예요.', 1098, ''),
  ('explorer.newyear', 'explorer', 'newyear', '새해 기록도 지도 한쪽에서 시작하죠.', 1099, ''),
  ('explorer.newcomer', 'explorer', 'newcomer', '처음 보는 얼굴이네요. 저는 지형을 적어요.', 1100, ''),
  ('explorer.regular', 'explorer', 'regular', '자주 보니까 반갑네요. 발소리로도 알겠어요.', 1101, ''),
  ('explorer.acquaint', 'explorer', 'acquaint', '지도 이야기라면 전보다 길게 할 수 있겠네요.', 1102, ''),
  ('explorer.familiar', 'explorer', 'familiar', '빠뜨린 게 있을까 봐 자꾸 확인하게 되거든요.', 1103, ''),
  ('explorer.friend', 'explorer', 'friend', '꼼꼼하게 적어야 마음이 놓이거든요.', 1104, ''),
  ('explorer.close', 'explorer', 'close', '짐을 세 번 확인해도 걱정될 때가 있어요.', 1105, ''),
  ('explorer.night_aside.1', 'explorer', 'night_aside', '난로 불빛 아래 지도가 또렷해지네요.', 1106, ''),
  ('explorer.night_aside.2', 'explorer', 'night_aside', '두 천막의 주황빛이 눈에 남아 있네요.', 1107, ''),
  ('explorer.night_aside.3', 'explorer', 'night_aside', '밤에는 짐 상자도 조용해 보이죠.', 1108, ''),
  ('explorer.thanks', 'explorer', 'thanks', '고마워요. 짐 상자에 잘 넣어 둘게요.', 1109, ''),
  ('explorer.thanks_liked', 'explorer', 'thanks_liked', '작은 체력 포션이네요. 제가 좋아하는 거예요.', 1110, ''),
  ('explorer.talk_tired.1', 'explorer', 'talk_tired', '이제 지도 메모를 마저 정리할게요.', 1111, ''),
  ('explorer.talk_tired.2', 'explorer', 'talk_tired', '장비를 다시 살필 시간이거든요.', 1112, ''),
  ('explorer.talk_dodge.1', 'explorer', 'talk_dodge', '그건 저도 정확히 알지 못해요.', 1113, ''),
  ('explorer.talk_dodge.2', 'explorer', 'talk_dodge', '확실하지 않은 건 말하기 어렵죠.', 1114, ''),
  ('explorer.talk_full.1', 'explorer', 'talk_full', '오늘은 조금 지쳐서 여기까지 말할게요.', 1115, ''),
  ('explorer.talk_full.2', 'explorer', 'talk_full', '오늘은 메모할 힘도 많이 남지 않았네요.', 1116, ''),
  ('explorer.talk_full.3', 'explorer', 'talk_full', '오늘 이야기는 이쯤에서 정리하죠.', 1117, ''),
  ('stargazer.greet', 'stargazer', 'greet', '조용히 하늘을 보고 있었어요. 하늘을 좋아하나요?', 1118, 'dialog'),
  ('stargazer.short_greet', 'stargazer', 'short_greet', '안녕하세요. 그림을 그리고 있었어요.', 1119, ''),
  ('stargazer.always.1', 'stargazer', 'always', '망원경 곁에서는 말도 천천히 나오네요.', 1120, ''),
  ('stargazer.always.2', 'stargazer', 'always', '그림으로 남기면 생각이 정리되더라고요.', 1121, ''),
  ('stargazer.always.3', 'stargazer', 'always', '밤하늘에서 어떤 모양이 먼저 보이나요?', 1122, 'dialog'),
  ('stargazer.always.4', 'stargazer', 'always', '책은 쌓여 있어도 찾는 자리는 비슷해요.', 1123, ''),
  ('stargazer.always.5', 'stargazer', 'always', '분홍 꽃나무는 그림에 자주 담게 되네요.', 1124, ''),
  ('stargazer.always.6', 'stargazer', 'always', '아침보다 밤을 편하게 느끼나요?', 1125, 'dialog'),
  ('stargazer.always.7', 'stargazer', 'always', '별자리 의자에는 오래 앉아 있게 돼요.', 1126, ''),
  ('stargazer.always.8', 'stargazer', 'always', '그림의 빈칸을 남겨 두는 편인가요?', 1127, 'dialog'),
  ('stargazer.morning', 'stargazer', 'morning', '아침에는 눈도 말도 조금 느려지네요.', 1128, ''),
  ('stargazer.noon', 'stargazer', 'noon', '낮에는 책 더미를 천천히 정리해요.', 1129, ''),
  ('stargazer.sunset', 'stargazer', 'sunset', '해가 지면 망원경 곁이 편해지네요.', 1130, ''),
  ('stargazer.night', 'stargazer', 'night', '밤에는 작은 빛도 오래 바라보게 돼요.', 1131, ''),
  ('stargazer.dawn', 'stargazer', 'dawn', '새벽에는 구름도 잠잠해 보이더라고요.', 1132, ''),
  ('stargazer.spring', 'stargazer', 'spring', '봄에는 분홍 꽃나무를 자주 그리게 돼요.', 1133, ''),
  ('stargazer.summer', 'stargazer', 'summer', '여름밤에는 의자에 오래 앉아 있게 돼요.', 1134, ''),
  ('stargazer.autumn', 'stargazer', 'autumn', '가을에는 책장 넘기는 소리가 선명해요.', 1135, ''),
  ('stargazer.winter', 'stargazer', 'winter', '겨울에는 망원경 곁이 더 고요하네요.', 1136, ''),
  ('stargazer.xmas', 'stargazer', 'xmas', '크리스마스 밤은 천문대도 차분하네요.', 1137, ''),
  ('stargazer.newyear', 'stargazer', 'newyear', '새해에는 그림의 빈칸도 천천히 채울래요.', 1138, ''),
  ('stargazer.newcomer', 'stargazer', 'newcomer', '처음 보는 얼굴이네요. 저는 별을 보고 그려요.', 1139, ''),
  ('stargazer.regular', 'stargazer', 'regular', '자주 보니 조용히 있어도 편안하네요.', 1140, ''),
  ('stargazer.acquaint', 'stargazer', 'acquaint', '이제 제가 밤을 좋아하는 건 아시겠네요.', 1141, ''),
  ('stargazer.familiar', 'stargazer', 'familiar', '말로 하기 어려우면 그림으로 그리게 되더라고요.', 1142, ''),
  ('stargazer.friend', 'stargazer', 'friend', '아침이 힘들다는 말도 편하게 하게 되네요.', 1143, ''),
  ('stargazer.close', 'stargazer', 'close', '혼자 보던 하늘인데, 같이 봐도 편하네요.', 1144, ''),
  ('stargazer.night_aside.1', 'stargazer', 'night_aside', '망원경 너머의 빛이 오래 남아 있네요.', 1145, ''),
  ('stargazer.night_aside.2', 'stargazer', 'night_aside', '책 더미 사이로 밤의 고요가 스며드네요.', 1146, ''),
  ('stargazer.night_aside.3', 'stargazer', 'night_aside', '구름이 지나간 자리도 그림 같아 보여요.', 1147, ''),
  ('stargazer.thanks', 'stargazer', 'thanks', '고마워요. 잘 받을게요.', 1148, ''),
  ('stargazer.thanks_liked', 'stargazer', 'thanks_liked', '감자네요. 제가 참 좋아해요.', 1149, ''),
  ('stargazer.talk_tired.1', 'stargazer', 'talk_tired', '이제 망원경 곁으로 돌아가 볼게요.', 1150, ''),
  ('stargazer.talk_tired.2', 'stargazer', 'talk_tired', '남은 그림을 천천히 정리해야겠네요.', 1151, ''),
  ('stargazer.talk_dodge.1', 'stargazer', 'talk_dodge', '그건 저도 잘 알지 못하네요.', 1152, ''),
  ('stargazer.talk_dodge.2', 'stargazer', 'talk_dodge', '확실히 말하기 어려운 이야기예요.', 1153, ''),
  ('stargazer.talk_full.1', 'stargazer', 'talk_full', '오늘은 생각이 많아 조금 지쳤네요.', 1154, ''),
  ('stargazer.talk_full.2', 'stargazer', 'talk_full', '오늘은 이만 조용히 있고 싶어요.', 1155, ''),
  ('stargazer.talk_full.3', 'stargazer', 'talk_full', '오늘 이야기는 여기에서 멈출게요.', 1156, ''),
  ('excavator.greet', 'excavator', 'greet', '돌 틈을 살피고 있었습니다. 오래된 돌을 좋아하십니까?', 1157, 'dialog'),
  ('excavator.short_greet', 'excavator', 'short_greet', '천천히 살피는 중입니다.', 1158, ''),
  ('excavator.always.1', 'excavator', 'always', '도구 상자는 늘 같은 자리에 둡니다.', 1159, ''),
  ('excavator.always.2', 'excavator', 'always', '작은 조각일수록 붓을 가볍게 씁니다.', 1160, ''),
  ('excavator.always.3', 'excavator', 'always', '돌 표면의 차이가 눈에 들어옵니까?', 1161, 'dialog'),
  ('excavator.always.4', 'excavator', 'always', '사다리는 쓰기 전에 매번 살펴봅니다.', 1162, ''),
  ('excavator.always.5', 'excavator', 'always', '기록에는 모르는 것도 그대로 남깁니다.', 1163, ''),
  ('excavator.always.6', 'excavator', 'always', '무엇이든 천천히 보는 편이십니까?', 1164, 'dialog'),
  ('excavator.always.7', 'excavator', 'always', '도르래의 줄은 가지런해야 마음이 놓입니다.', 1165, ''),
  ('excavator.always.8', 'excavator', 'always', '돌계단 모서리는 특히 조심해서 봅니다.', 1166, ''),
  ('excavator.morning', 'excavator', 'morning', '아침에는 도구의 상태부터 확인합니다.', 1167, ''),
  ('excavator.noon', 'excavator', 'noon', '한낮에는 흙빛의 차이가 잘 보이는군요.', 1168, ''),
  ('excavator.sunset', 'excavator', 'sunset', '해가 낮아지면 돌의 굴곡이 또렷합니다.', 1169, ''),
  ('excavator.night', 'excavator', 'night', '밤에는 기록을 다시 읽어 봅니다.', 1170, ''),
  ('excavator.dawn', 'excavator', 'dawn', '동틀 무렵의 구덩이는 무척 고요합니다.', 1171, ''),
  ('excavator.spring', 'excavator', 'spring', '봄에는 이끼의 빛이 한결 선명하군요.', 1172, ''),
  ('excavator.summer', 'excavator', 'summer', '여름에는 붓과 도구를 더 자주 닦습니다.', 1173, ''),
  ('excavator.autumn', 'excavator', 'autumn', '가을에는 마른 흙이 쉽게 흩어집니다.', 1174, ''),
  ('excavator.winter', 'excavator', 'winter', '겨울에는 돌 표면을 더 천천히 살핍니다.', 1175, ''),
  ('excavator.xmas', 'excavator', 'xmas', '크리스마스 등불이 돌계단에 비칩니다.', 1176, ''),
  ('excavator.newyear', 'excavator', 'newyear', '새해에도 기록의 빈칸부터 살피겠습니다.', 1177, ''),
  ('excavator.newcomer', 'excavator', 'newcomer', '처음 보는 분이군요. 저는 이곳을 기록합니다.', 1178, ''),
  ('excavator.regular', 'excavator', 'regular', '자주 뵙는군요. 여전히 돌을 살피고 있습니다.', 1179, ''),
  ('excavator.acquaint', 'excavator', 'acquaint', '요즘은 제 기록 이야기도 하게 되는군요.', 1180, ''),
  ('excavator.familiar', 'excavator', 'familiar', '작은 흔적을 찾으면 오래 기억에 남습니다.', 1181, ''),
  ('excavator.friend', 'excavator', 'friend', '판단을 미룬 기록이 생각보다 많습니다.', 1182, ''),
  ('excavator.close', 'excavator', 'close', '조용히 살피는 시간이 제게는 가장 편합니다.', 1183, ''),
  ('excavator.night_aside.1', 'excavator', 'night_aside', '어둠 속에서는 돌의 윤곽만 남습니다.', 1184, ''),
  ('excavator.night_aside.2', 'excavator', 'night_aside', '도구 상자도 밤이면 조용해집니다.', 1185, ''),
  ('excavator.night_aside.3', 'excavator', 'night_aside', '기록의 빈칸은 서두르지 않고 둡니다.', 1186, ''),
  ('excavator.thanks', 'excavator', 'thanks', '고맙습니다. 도구 상자 곁에 두겠습니다.', 1187, ''),
  ('excavator.thanks_liked', 'excavator', 'thanks_liked', '작은 체력 포션이군요. 제가 좋아하는 것입니다.', 1188, ''),
  ('excavator.talk_tired.1', 'excavator', 'talk_tired', '이제 붓과 도구를 다시 정리하겠습니다.', 1189, ''),
  ('excavator.talk_tired.2', 'excavator', 'talk_tired', '발굴 구덩이를 조금 더 살펴보겠습니다.', 1190, ''),
  ('excavator.talk_dodge.1', 'excavator', 'talk_dodge', '그 부분은 아직 확인하지 못했습니다.', 1191, ''),
  ('excavator.talk_dodge.2', 'excavator', 'talk_dodge', '모르는 일이라 기록에도 비워 두었습니다.', 1192, ''),
  ('excavator.talk_full.1', 'excavator', 'talk_full', '오늘은 집중이 흐려졌군요. 이만 쉬겠습니다.', 1193, ''),
  ('excavator.talk_full.2', 'excavator', 'talk_full', '말을 많이 했더니 지치는군요. 이만하겠습니다.', 1194, ''),
  ('excavator.talk_full.3', 'excavator', 'talk_full', '오늘은 여기까지 하고 도구를 덮겠습니다.', 1195, ''),
  ('windmiller.greet', 'windmiller', 'greet', '풍차 소리를 듣고 있었어요. 산책 나오셨어요?', 1196, 'dialog'),
  ('windmiller.short_greet', 'windmiller', 'short_greet', '풍차가 잘 돌고 있답니다.', 1197, ''),
  ('windmiller.always.1', 'windmiller', 'always', '큰 풍차의 돌벽은 매일 둘러본답니다.', 1198, ''),
  ('windmiller.always.2', 'windmiller', 'always', '작은 풍차는 가벼운 소리가 나거든요.', 1199, ''),
  ('windmiller.always.3', 'windmiller', 'always', '풍차 소리가 경쾌하게 들리나요?', 1200, 'dialog'),
  ('windmiller.always.4', 'windmiller', 'always', '풍향계는 잠깐 사이에도 방향이 바뀌어요.', 1201, ''),
  ('windmiller.always.5', 'windmiller', 'always', '연의 매듭은 느슨하지 않은지 살펴봐요.', 1202, ''),
  ('windmiller.always.6', 'windmiller', 'always', '바람 소리를 오래 듣는 편인가요?', 1203, 'dialog'),
  ('windmiller.always.7', 'windmiller', 'always', '종이 등은 서로 닿지 않게 정리한답니다.', 1204, ''),
  ('windmiller.always.8', 'windmiller', 'always', '밀밭의 결을 보면 방향이 잘 보여요.', 1205, ''),
  ('windmiller.morning', 'windmiller', 'morning', '아침에는 날개 소리부터 확인한답니다.', 1206, ''),
  ('windmiller.noon', 'windmiller', 'noon', '한낮에는 큰 풍차 소리가 또렷해요.', 1207, ''),
  ('windmiller.sunset', 'windmiller', 'sunset', '해 질 무렵에는 연의 그림자가 길어져요.', 1208, ''),
  ('windmiller.night', 'windmiller', 'night', '밤에도 풍차 날개는 꾸준히 돈답니다.', 1209, ''),
  ('windmiller.dawn', 'windmiller', 'dawn', '동틀 무렵에는 바람 소리가 맑게 들려요.', 1210, ''),
  ('windmiller.spring', 'windmiller', 'spring', '봄에는 밀밭의 어린 잎이 고르게 흔들려요.', 1211, ''),
  ('windmiller.summer', 'windmiller', 'summer', '여름에는 풍차 날개를 더 자주 살펴봐요.', 1212, ''),
  ('windmiller.autumn', 'windmiller', 'autumn', '가을 밀밭은 바람의 길이 잘 보인답니다.', 1213, ''),
  ('windmiller.winter', 'windmiller', 'winter', '겨울에는 돌벽의 틈을 꼼꼼히 살펴요.', 1214, ''),
  ('windmiller.xmas', 'windmiller', 'xmas', '크리스마스에는 종이 등이 더 따뜻해 보여요.', 1215, ''),
  ('windmiller.newyear', 'windmiller', 'newyear', '새해에도 풍차를 잘 돌볼 거예요.', 1216, ''),
  ('windmiller.newcomer', 'windmiller', 'newcomer', '처음 보는 얼굴이네요. 저는 풍차를 돌봐요.', 1217, ''),
  ('windmiller.regular', 'windmiller', 'regular', '자주 오시네요. 풍차 소리도 익숙하시죠?', 1218, ''),
  ('windmiller.acquaint', 'windmiller', 'acquaint', '이제 날개 소리 차이도 이야기할 수 있겠네요.', 1219, ''),
  ('windmiller.familiar', 'windmiller', 'familiar', '작은 풍차가 고르게 돌면 마음이 놓여요.', 1220, ''),
  ('windmiller.friend', 'windmiller', 'friend', '바쁜 날에도 날개 소리를 들으면 힘이 나요.', 1221, ''),
  ('windmiller.close', 'windmiller', 'close', '풍차 소리를 들으면 제자리로 돌아온 기분이에요.', 1222, ''),
  ('windmiller.night_aside.1', 'windmiller', 'night_aside', '밤바람에도 날개는 꾸준히 돌아가요.', 1223, ''),
  ('windmiller.night_aside.2', 'windmiller', 'night_aside', '종이 등이 조용히 흔들리고 있답니다.', 1224, ''),
  ('windmiller.night_aside.3', 'windmiller', 'night_aside', '풍향계 그림자가 길게 움직여요.', 1225, ''),
  ('windmiller.thanks', 'windmiller', 'thanks', '고마워요. 풍차 안에 잘 둘게요.', 1226, ''),
  ('windmiller.thanks_liked', 'windmiller', 'thanks_liked', '당근이네요. 제가 참 좋아하거든요.', 1227, ''),
  ('windmiller.talk_tired.1', 'windmiller', 'talk_tired', '이제 풍차 날개를 다시 살펴봐야 해요.', 1228, ''),
  ('windmiller.talk_tired.2', 'windmiller', 'talk_tired', '밀밭과 풍향계를 한 번 더 볼게요.', 1229, ''),
  ('windmiller.talk_dodge.1', 'windmiller', 'talk_dodge', '그건 저도 잘 몰라서 말하기 어렵네요.', 1230, ''),
  ('windmiller.talk_dodge.2', 'windmiller', 'talk_dodge', '제가 아는 건 이 풍차의 일뿐이랍니다.', 1231, ''),
  ('windmiller.talk_full.1', 'windmiller', 'talk_full', '오늘은 조금 지쳤어요. 이제 쉬어야겠네요.', 1232, ''),
  ('windmiller.talk_full.2', 'windmiller', 'talk_full', '풍차 소리에 집중하고 싶어서 이만 말할게요.', 1233, ''),
  ('windmiller.talk_full.3', 'windmiller', 'talk_full', '오늘 이야기는 여기까지 해야겠어요.', 1234, ''),
  ('herbalist.greet', 'herbalist', 'greet', '바구니를 정리하고 있었지요. 풀 냄새가 진한가요?', 1235, 'dialog'),
  ('herbalist.short_greet', 'herbalist', 'short_greet', '손에는 늘 풀 냄새가 나지요.', 1236, ''),
  ('herbalist.always.1', 'herbalist', 'always', '버섯은 모양이 달라 보는 재미가 있지요.', 1237, ''),
  ('herbalist.always.2', 'herbalist', 'always', '이끼 사이의 고사리는 눈에 잘 띈답니다.', 1238, ''),
  ('herbalist.always.3', 'herbalist', 'always', '풀 냄새를 오래 맡아도 괜찮은가요?', 1239, 'dialog'),
  ('herbalist.always.4', 'herbalist', 'always', '바구니에는 빈틈을 조금 남겨 둔답니다.', 1240, ''),
  ('herbalist.always.5', 'herbalist', 'always', '통나무 다리의 결도 가끔 살펴보지요.', 1241, ''),
  ('herbalist.always.6', 'herbalist', 'always', '둥근 모양의 집을 좋아하는 편인가요?', 1242, 'dialog'),
  ('herbalist.always.7', 'herbalist', 'always', '손에 밴 풀 냄새는 쉽게 가시지 않지요.', 1243, ''),
  ('herbalist.always.8', 'herbalist', 'always', '마른 버섯은 서로 겹치지 않게 둔답니다.', 1244, ''),
  ('herbalist.morning', 'herbalist', 'morning', '아침에는 바구니부터 가지런히 놓지요.', 1245, ''),
  ('herbalist.noon', 'herbalist', 'noon', '한낮에는 말린 것들의 모양을 살핀답니다.', 1246, ''),
  ('herbalist.sunset', 'herbalist', 'sunset', '해가 기울면 붉은 버섯 집이 짙어 보이지요.', 1247, ''),
  ('herbalist.night', 'herbalist', 'night', '밤에는 숲의 작은 소리도 또렷하더군요.', 1248, ''),
  ('herbalist.dawn', 'herbalist', 'dawn', '동틀 무렵에는 이끼 빛이 부드럽답니다.', 1249, ''),
  ('herbalist.spring', 'herbalist', 'spring', '봄에는 고사리의 둥근 끝이 눈에 띄지요.', 1250, ''),
  ('herbalist.summer', 'herbalist', 'summer', '여름에는 바구니를 더 자주 살핀답니다.', 1251, ''),
  ('herbalist.autumn', 'herbalist', 'autumn', '가을에는 마른 풀 냄새가 짙어지더군요.', 1252, ''),
  ('herbalist.winter', 'herbalist', 'winter', '겨울에는 통나무 결이 더 선명해 보이지요.', 1253, ''),
  ('herbalist.xmas', 'herbalist', 'xmas', '크리스마스에는 숲의 등이 은은하답니다.', 1254, ''),
  ('herbalist.newyear', 'herbalist', 'newyear', '새해에도 손에 풀 냄새는 그대로겠지요.', 1255, ''),
  ('herbalist.newcomer', 'herbalist', 'newcomer', '처음 보는 얼굴이군요. 나는 버섯을 살핀답니다.', 1256, ''),
  ('herbalist.regular', 'herbalist', 'regular', '자주 보는 얼굴이군요. 발소리도 익숙하지요.', 1257, ''),
  ('herbalist.acquaint', 'herbalist', 'acquaint', '이제 바구니 정리 이야기도 제법 했군요.', 1258, ''),
  ('herbalist.familiar', 'herbalist', 'familiar', '눈에 작은 차이가 보이면 그냥 못 지나치지요.', 1259, ''),
  ('herbalist.friend', 'herbalist', 'friend', '말은 짧아도 손은 허투루 쓰지 않는답니다.', 1260, ''),
  ('herbalist.close', 'herbalist', 'close', '내가 무뚝뚝해도 정까지 마른 건 아니지요.', 1261, ''),
  ('herbalist.night_aside.1', 'herbalist', 'night_aside', '밤에는 이끼 빛이 더 짙어 보이지요.', 1262, ''),
  ('herbalist.night_aside.2', 'herbalist', 'night_aside', '바구니 속 버섯도 조용히 마른답니다.', 1263, ''),
  ('herbalist.night_aside.3', 'herbalist', 'night_aside', '풀 냄새가 붉은 집 안에 오래 남지요.', 1264, ''),
  ('herbalist.thanks', 'herbalist', 'thanks', '고맙군요. 바구니 곁에 잘 두지요.', 1265, ''),
  ('herbalist.thanks_liked', 'herbalist', 'thanks_liked', '버섯이군요. 내가 좋아하는 걸 가져왔군요.', 1266, ''),
  ('herbalist.talk_tired.1', 'herbalist', 'talk_tired', '이제 말리던 것들을 다시 살펴야겠지요.', 1267, ''),
  ('herbalist.talk_tired.2', 'herbalist', 'talk_tired', '바구니를 마저 정리하러 돌아가야겠군요.', 1268, ''),
  ('herbalist.talk_dodge.1', 'herbalist', 'talk_dodge', '그건 나도 아는 바가 없답니다.', 1269, ''),
  ('herbalist.talk_dodge.2', 'herbalist', 'talk_dodge', '모르는 것을 아는 척할 수는 없지요.', 1270, ''),
  ('herbalist.talk_full.1', 'herbalist', 'talk_full', '오늘은 눈이 피곤하군요. 이야기는 여기까지 하지요.', 1271, ''),
  ('herbalist.talk_full.2', 'herbalist', 'talk_full', '말을 오래 했더니 지치는군요. 이만하지요.', 1272, ''),
  ('herbalist.talk_full.3', 'herbalist', 'talk_full', '오늘은 그만 쉬어야겠군요.', 1273, ''),
  ('ferryman.greet', 'ferryman', 'greet', '왔군, 자네. 나는 노를 손보고 있었네.', 1274, ''),
  ('ferryman.short_greet', 'ferryman', 'short_greet', '왔군, 물결이 잔잔하네.', 1275, ''),
  ('ferryman.always.1', 'ferryman', 'always', '나룻배는 나루에 단단히 묶여 있네.', 1276, ''),
  ('ferryman.always.2', 'ferryman', 'always', '노는 손잡이가 편해야 마음이 놓이지.', 1277, ''),
  ('ferryman.always.3', 'ferryman', 'always', '자네는 물결을 오래 보는 편인가?', 1278, 'dialog'),
  ('ferryman.always.4', 'ferryman', 'always', '연잎 사이의 잔물결은 보기 좋군.', 1279, ''),
  ('ferryman.always.5', 'ferryman', 'always', '물가 의자는 오래 앉아도 편안하네.', 1280, ''),
  ('ferryman.always.6', 'ferryman', 'always', '자네는 나무 결을 눈여겨보는가?', 1281, 'dialog'),
  ('ferryman.always.7', 'ferryman', 'always', '징검돌 곁의 물은 천천히 갈라지지.', 1282, ''),
  ('ferryman.always.8', 'ferryman', 'always', '나루의 등은 물 위에 길게 비치네.', 1283, ''),
  ('ferryman.morning', 'ferryman', 'morning', '아침에는 노의 손잡이부터 살피네.', 1284, ''),
  ('ferryman.noon', 'ferryman', 'noon', '한낮에는 나룻배의 나무 결이 잘 보이지.', 1285, ''),
  ('ferryman.sunset', 'ferryman', 'sunset', '해 질 무렵에는 물결 빛이 길어지네.', 1286, ''),
  ('ferryman.night', 'ferryman', 'night', '밤에는 나루의 등이 물 위에 흔들리네.', 1287, ''),
  ('ferryman.dawn', 'ferryman', 'dawn', '동틀 무렵의 나루는 유난히 고요하군.', 1288, ''),
  ('ferryman.spring', 'ferryman', 'spring', '봄에는 연잎 곁의 물결이 부드럽군.', 1289, ''),
  ('ferryman.summer', 'ferryman', 'summer', '여름에는 물가 의자에 오래 앉게 되지.', 1290, ''),
  ('ferryman.autumn', 'ferryman', 'autumn', '가을에는 나무 나루의 결이 짙어 보이네.', 1291, ''),
  ('ferryman.winter', 'ferryman', 'winter', '겨울에는 노의 손잡이를 오래 다듬네.', 1292, ''),
  ('ferryman.xmas', 'ferryman', 'xmas', '크리스마스에는 나루의 등이 오래 빛나네.', 1293, ''),
  ('ferryman.newyear', 'ferryman', 'newyear', '새해에도 배와 노를 차분히 살필 생각이네.', 1294, ''),
  ('ferryman.newcomer', 'ferryman', 'newcomer', '처음 보는 얼굴이군. 나는 배와 노를 손보네.', 1295, ''),
  ('ferryman.regular', 'ferryman', 'regular', '자주 보는 얼굴이군. 발소리도 익숙하네.', 1296, ''),
  ('ferryman.acquaint', 'ferryman', 'acquaint', '자네와는 물결 이야기를 제법 나누게 되네.', 1297, ''),
  ('ferryman.familiar', 'ferryman', 'familiar', '노를 다듬는 동안 생각도 차분해지지.', 1298, ''),
  ('ferryman.friend', 'ferryman', 'friend', '느긋하다는 말이 내게는 꽤 잘 맞는군.', 1299, ''),
  ('ferryman.close', 'ferryman', 'close', '자네와는 말이 없어도 편안하군.', 1300, ''),
  ('ferryman.night_aside.1', 'ferryman', 'night_aside', '밤 물결은 등불을 길게 끌고 가네.', 1301, ''),
  ('ferryman.night_aside.2', 'ferryman', 'night_aside', '나룻배도 어둠 속에서는 조용하군.', 1302, ''),
  ('ferryman.night_aside.3', 'ferryman', 'night_aside', '노를 다듬는 소리만 나루에 남네.', 1303, ''),
  ('ferryman.thanks', 'ferryman', 'thanks', '고맙네. 물가 의자 곁에 잘 두겠네.', 1304, ''),
  ('ferryman.thanks_liked', 'ferryman', 'thanks_liked', '물고기군. 자네가 내 취향을 잘 아는군.', 1305, ''),
  ('ferryman.talk_tired.1', 'ferryman', 'talk_tired', '이제 노의 손잡이를 다시 다듬겠네.', 1306, ''),
  ('ferryman.talk_tired.2', 'ferryman', 'talk_tired', '나룻배의 나무 결을 마저 살펴야겠군.', 1307, ''),
  ('ferryman.talk_dodge.1', 'ferryman', 'talk_dodge', '그건 나도 아는 바가 없네.', 1308, ''),
  ('ferryman.talk_dodge.2', 'ferryman', 'talk_dodge', '모르는 일을 아는 척할 수는 없지.', 1309, ''),
  ('ferryman.talk_full.1', 'ferryman', 'talk_full', '오늘은 기운이 없군. 이야기는 여기까지 하세.', 1310, ''),
  ('ferryman.talk_full.2', 'ferryman', 'talk_full', '말이 길어졌군. 이제 조용히 쉬겠네.', 1311, ''),
  ('ferryman.talk_full.3', 'ferryman', 'talk_full', '오늘은 이만하세. 물결만 보고 싶군.', 1312, '')
on conflict (id) do nothing;

insert into public.content_gift_prefs (npc_id, bundle_id) values
  ('lightkeeper', 'fish'),
  ('teahouse', 'treat'),
  ('explorer', 'potion'),
  ('stargazer', 'potato'),
  ('excavator', 'potion'),
  ('windmiller', 'carrot'),
  ('herbalist', 'mushroom'),
  ('ferryman', 'fish')
on conflict do nothing;

-- 5. NPC가 선 칸
update public.map_closed_rows r set cells = overlay(r.cells placing '1' from c.x + 1 for 1)
from (values ('cape', 10, 22), ('hotspring', 14, 49), ('glacier', 40, 77), ('skyisle', 36, 15), ('oldtemple', 54, 23), ('windisle', 48, 23), ('mushwood', 14, 53), ('lakeside', 11, 21)) as c(map, x, y)
where r.map = c.map and r.y = c.y and substr(r.cells, c.x + 1, 1) <> '1';

notify pgrst, 'reload schema';
commit;

select
  (select count(*) = 24 and md5(string_agg(n.id || ':' || n.kind || ':' || array_to_string(n.maps, '/'), ',' order by n.id collate "C")) = '3e2fa4ef77a7abf920081196cbc363de'
    from public.content_npcs n where n.sort <= 24 and n.enabled) as npcs_24_same,
  (select count(*) = 8 from public.content_npcs n where n.id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) and n.enabled and n.kind = 'resident' and n.place is not null and cardinality(n.maps) = 1) as npcs_8,
  (select count(*) = 7 and bool_and(convalidated) from pg_constraint where contype = 'f' and confrelid = 'public.content_npcs'::regclass) as npc_links_7,
  (select count(*) = 8 from public.content_npc_cards c where c.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman'])) and (select count(distinct g.npc_id) = 8 from public.content_gift_prefs g where g.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']))
    and (select bool_and(k.n = 29) and count(*) = 8 from (select count(*) as n from public.content_npc_topics t where t.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) group by t.npc_id) k)
    and (select bool_and(k.n = 39) and count(*) = 8 from (select count(*) as n from public.content_lines l where l.speaker = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) group by l.speaker) k) as words_8,
  (select count(*) = 24 from public.content_npc_cards c where c.sort <= 24) and (select count(*) = 696 from public.content_npc_topics t where t.sort <= 696) as words_24_kept,
  (select prosrc like '%content_npcs%' and provolatile = 's' from pg_proc where oid = 'public.npc_maps(text)'::regprocedure)
    and (select prosrc like '%public.npc_maps(npc_talk.npc)%' and prosecdef from pg_proc where oid = 'public.npc_talk(text)'::regprocedure)
    and (select prosrc like '%content_npcs%' and prosecdef from pg_proc where oid = 'public.npc_add_points(uuid,text,text,integer)'::regprocedure)
    and (select count(*) = 2 and bool_and(prosrc like '%content_npcs%' or prosrc like '%npc_maps%') from pg_proc where pronamespace = 'public'::regnamespace and proname in ('ai_talk_scene', 'ai_talk_recall')) as functions_ok,
  has_function_privilege('authenticated', 'public.npc_talk(text)', 'execute') and not has_function_privilege('anon', 'public.npc_talk(text)', 'execute')
    and not has_function_privilege('authenticated', 'public.npc_maps(text)', 'execute') and not has_function_privilege('authenticated', 'public.npc_add_points(uuid,text,text,integer)', 'execute')
    and not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ai_talk_scene', 'ai_talk_recall') and has_function_privilege('authenticated', p.oid, 'execute')) as function_grants,
  (select relrowsecurity from pg_class where oid = 'public.content_npcs'::regclass)
    and not has_table_privilege('authenticated', 'public.content_npcs', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
    and not has_table_privilege('anon', 'public.content_npcs', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') and not has_any_column_privilege('anon', 'public.content_npcs', 'SELECT,INSERT,UPDATE')
    and not has_any_column_privilege('authenticated', 'public.content_npcs', 'INSERT,UPDATE')
    and (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.content_npcs'::regclass and attnum > 0 and not attisdropped and has_column_privilege('authenticated', attrelid, attnum, 'SELECT')) = 'enabled,id,name'
    and has_column_privilege('authenticated', 'public.content_lines', 'tag', 'SELECT') and not has_column_privilege('authenticated', 'public.content_lines', 'note', 'SELECT') as table_grants,
  (select count(*) = 8 and bool_and(substr(r.cells, c.x + 1, 1) = '1') from (values ('cape', 10, 22), ('hotspring', 14, 49), ('glacier', 40, 77), ('skyisle', 36, 15), ('oldtemple', 54, 23), ('windisle', 48, 23), ('mushwood', 14, 53), ('lakeside', 11, 21)) as c(map, x, y) join public.map_closed_rows r on r.map = c.map and r.y = c.y) as cells_8_closed,
  (select count(*) = 8 and bool_and(m.h = k.h) from (select r.map, md5(string_agg(r.cells, '' order by r.y)) as h from public.map_closed_rows r group by r.map) m
    join (values ('cape', '15fc4a8f1cfe7babd0c283499e77ae03'), ('hotspring', '28ce282901eae1d675733312f8c79022'), ('glacier', 'd761042e226ea9836fd10ff9b1df3056'), ('skyisle', 'f84850df2d0abfae5b3c366da129f346'), ('oldtemple', 'd2f98d498d6233b530a064c326402f9d'), ('windisle', '1199865849a044f60e658fafc56bed3b'), ('mushwood', 'b149d972e781bdf5908a5fb2cb29eea7'), ('lakeside', '77f9ad342ce87a81a0c7f4d1d4018787')) as k(map, h) on k.map = m.map) as only_those_cells,
  (select count(*) = 11 and bool_and(m.h = k.h) from (select r.map, md5(string_agg(r.cells, '' order by r.y)) as h from public.map_closed_rows r group by r.map) m
    join (values ('backhill', 'd28e034a3df41a9f60a2b8124a7629a1'), ('bamboo', 'd9760c9dad22b39a4737a23f7d13eae0'), ('desert', '0d547f4a7f91b0786654b0c3f8b3fc5a'), ('lagoon', '87b59242bb437a16b086d3b42586cb90'), ('maplewood', 'ebae8d34f41433cea963fa75d4dfcc46'), ('redcanyon', '69549e606329a1ba84933ea25681fc5b'), ('saltflat', '557ba1e8c3c8ae910492d77930a8a1e5'), ('skyfalls', '0f073c16ef1ba6692868e598f33bcbc6'), ('snowfield', '8ce2662683f75d86728a9160308340cf'), ('volcano', 'c12b277e23ad138e0ab9760585f25555'), ('wreckbeach', '85df7b2020952db1a1dcf63fb4747531')) as k(map, h) on k.map = m.map) as other_maps_same,
  not exists (select 1 from public.blocks b join (values ('cape', 10, 22), ('hotspring', 14, 49), ('glacier', 40, 77), ('skyisle', 36, 15), ('oldtemple', 54, 23), ('windisle', 48, 23), ('mushwood', 14, 53), ('lakeside', 11, 21)) as c(map, x, y) on b.map = c.map and b.x = c.x and b.y = c.y) as no_blocks_there,
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only,
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as profiles_anon_none,
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as no_open_writes,
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as same_write_policies;
