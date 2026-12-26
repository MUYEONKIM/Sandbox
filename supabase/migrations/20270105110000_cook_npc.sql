-- 시작마을 주방의 요리사 한 명(2026-12-26, 사용자 "요리사 캐릭터").
--   누구나 말을 걸 수 있고, 이야기, 선물, 부탁, AI 대화의 규칙과 하루 상한은 지금 사람들과 같다. 사람 이름, 할인, 하트 이벤트는 없다. romance는 켜지 않는다.
-- 하는 일(함수와 표의 모양은 바꾸지 않는다)
--   1. content_npcs 한 줄, 성격 카드, 화제 29줄, 고정 대사 39줄, 좋아하는 선물 둘(감자, 어부의 한 상), 부탁 5줄과 부탁 말 4줄. 이미 있는 줄은 덮지 않는다.
--   2. AI 대화 세계 글(content_ai_texts world)의 장소 목록에 '주방'을 더한다. 이 뒤로 20270104100000의 확인 쿼리는 '세계_글_두_줄만_바뀜'이 '확인 필요'로 나온다.
--   서는 칸은 화면 코드(src/game/hillNpcs.ts)에 있다. 주방은 블록을 놓지 못하는 방이라 금지 칸은 없다.
-- 플레이어의 것을 줄이는 문장은 없다. 다시 실행해도 된다. 전체가 한 트랜잭션이다.
--
-- ⚠ 배포 순서: 20270105100000_cook_gear.sql → 이 파일 → 화면 배포(어부의 한 상 묶음을 앞 파일이 켠다).
-- ⚠ 이 파일만 넣고 화면을 배포하지 않으면, 요리사를 만난 사람이 없어 오늘의 부탁에 나오지 않는다(부탁은 말을 해 본 사람 가운데서 고름).
-- ⚠ 쉬게 하려면: update public.content_npcs set enabled = false where id = 'chef';
-- ⚠ 되돌리기: open-sql\rollback\20270105110000_cook_npc_rollback.sql(나눈 기록이 있으면 지우지 않고 쉬게만 한다).
-- 확인(읽기만): 맨 아래 select와 같고 20270105110000_cook_npc_check.sql.txt에 따로 있다. 결과 한 줄이 '통과'여야 한다.

begin;
set local lock_timeout = '5s';

insert into public.content_npcs (id, name, kind, maps, place, sort) values
  ('chef', '요리사', 'resident', array['kitchen'], '시작마을의 주방', 83)
on conflict (id) do nothing;

insert into public.content_npc_cards (npc_id, display_name, persona, speech_style, speech_examples, address, known, stage0, stage1, stage2, stage3, stage4, special_rules, sort, name_form) values
  ('chef', '요리사', '36세 여성. 시작마을 주방을 맡은 요리사다. 아침마다 화구에 불을 넣고 벽돌 화덕을 데우며 팬과 냄비를 크기대로 걸어 둔다. 자신감 있고 손이 빠르며, 간을 볼 때만은 조용해진다. 오래 써서 귀퉁이가 닳은 요리책을 아끼고, 빈 접시를 보면 기분이 풀린다.', '또렷하고 활기찬 존댓말을 쓴다. 말끝은 주로 ''~는 법이에요'', ''~봐요''로 맺는다. 자신 있게 말하되 상대를 가르치려 들지 않는다.', '- 맛은 서두르면 도망가는 법이에요.' || chr(10) || '- 화덕 앞이 제일 따뜻해요. 이리 와 봐요.' || chr(10) || '- 빈 접시만큼 반가운 게 없는 법이에요.', '호칭 없이 스스럼없게 이야기한다.', '없음', '주방의 모습과 그날 불을 넣은 일만 가볍게 이야기한다.', '팬과 냄비를 고르고 손질하는 버릇을 조금 들려준다.', '이 주방을 맡게 된 까닭을 스스럼없이 이야기한다.', '실패한 접시와 혼자 간을 보는 시간의 마음을 솔직하게 밝힌다.', '요리책 끝에 비워 둔 장과 오래 품은 바람까지 이야기한다.', '주방은 자기가 맡은 곳이라, 여기 적힌 사물은 말해도 된다. 주방에는 화구와 구리 후드, 벽돌 화덕, 개수대, 가운데 작업대, 카운터, 저장고, 나무 마루의 식탁 넷이 있다. 누구나 들어와 요리를 할 수 있다. 구리 팬과 무쇠 솥, 은식기를 팔지만 값은 말하지 않고, 깎아 주겠다거나 그냥 주겠다고 하지 않는다. 재료의 양, 순서, 불 조절 같은 만드는 법을 가르치지 않는다. 음식의 효과를 말하지 않는다. 없는 음식 이름을 지어내지 않는다. 술 이야기는 하지 않는다. 다른 사람의 입맛이나 사정을 지어내지 않는다. 다른 지역의 이야기는 먼저 꺼내지 않고, 모르는 곳을 물으면 모른다고 한다.', 83, '{이름} 님')
on conflict (npc_id) do nothing;

insert into public.content_npc_topics (id, npc_id, theme, kind, min_stage, text, sort) values
  ('kc_l01', 'chef', 'fire', 'like', 0, '화구에 첫 불이 붙는 소리', 2379),
  ('kc_l02', 'chef', 'taste', 'like', 0, '숟가락 끝으로 간을 보는 순간', 2380),
  ('kc_l03', 'chef', 'table', 'like', 0, '깨끗이 비운 접시', 2381),
  ('kc_l04', 'chef', 'fire', 'like', 1, '벽돌 화덕에서 번지는 온기', 2382),
  ('kc_l05', 'chef', 'taste', 'like', 2, '귀퉁이가 닳은 요리책을 넘기는 일', 2383),
  ('kc_l06', 'chef', 'table', 'like', 3, '아무도 없는 주방에서 혼자 간을 보는 시간', 2384),
  ('kc_l07', 'chef', 'fire', 'like', 3, '크기대로 걸어 둔 팬이 반짝이는 벽', 2385),
  ('kc_l08', 'chef', 'taste', 'like', 4, '늘 하던 접시에서 새 맛을 찾는 날', 2386),
  ('kc_l09', 'chef', 'table', 'like', 0, '한 상에 여럿이 둘러앉은 모습', 2387),
  ('kc_l10', 'chef', 'fire', 'like', 0, '솥뚜껑이 달그락거리는 소리', 2388),
  ('kc_l11', 'chef', 'taste', 'like', 0, '갓 씻은 채소의 물기', 2389),
  ('kc_d01', 'chef', 'fire', 'dislike', 0, '불을 켜 두고 자리를 비우는 버릇', 2390),
  ('kc_d02', 'chef', 'taste', 'dislike', 0, '맛도 보기 전에 소금부터 찾는 버릇', 2391),
  ('kc_d03', 'chef', 'table', 'dislike', 1, '먹는 자리를 급하게 끝내는 편', 2392),
  ('kc_d04', 'chef', 'fire', 'dislike', 2, '팬을 아무렇게나 포개 두는 버릇', 2393),
  ('kc_d05', 'chef', 'taste', 'dislike', 3, '남이 만든 접시를 함부로 흉보는 말', 2394),
  ('kc_d06', 'chef', 'table', 'dislike', 4, '한 번 실패했다고 그만두는 생각', 2395),
  ('kc_d07', 'chef', 'fire', 'dislike', 0, '젖은 행주를 뭉쳐 두는 버릇', 2396),
  ('kc_d08', 'chef', 'taste', 'dislike', 0, '먹어 보지도 않고 싫다고 하는 편', 2397),
  ('kc_d09', 'chef', 'table', 'dislike', 0, '재료를 다듬다 말고 두는 버릇', 2398),
  ('kc_n01', 'chef', 'fire', 'neutral', 0, '국자의 길이', 2399),
  ('kc_n02', 'chef', 'taste', 'neutral', 0, '앞치마의 빛깔', 2400),
  ('kc_n03', 'chef', 'table', 'neutral', 0, '모자의 높이', 2401),
  ('kc_n04', 'chef', 'fire', 'neutral', 1, '작업대의 높이', 2402),
  ('kc_n05', 'chef', 'taste', 'neutral', 2, '그릇의 무늬', 2403),
  ('kc_n06', 'chef', 'table', 'neutral', 3, '저장고 선반의 칸 수', 2404),
  ('kc_n07', 'chef', 'fire', 'neutral', 0, '냄비 손잡이의 모양', 2405),
  ('kc_n08', 'chef', 'taste', 'neutral', 0, '벽에 건 시계의 크기', 2406),
  ('kc_n09', 'chef', 'table', 'neutral', 0, '식탁의 개수', 2407)
on conflict (id) do nothing;

insert into public.content_lines (id, speaker, slot, text, sort, tag) values
  ('chef.greet', 'chef', 'greet', '어서 와요. 주방이에요. 편하게 둘러봐요.', 3263, ''),
  ('chef.short_greet', 'chef', 'short_greet', '또 왔네요. 어서 와요.', 3264, ''),
  ('chef.always.1', 'chef', 'always', '불은 아침에 넣어 뒀어요. 따뜻하죠.', 3265, ''),
  ('chef.always.2', 'chef', 'always', '맛은 서두르면 도망가는 법이에요.', 3266, ''),
  ('chef.always.3', 'chef', 'always', '짠 것과 단 것 중에 뭐가 더 좋아요?', 3267, 'dialog'),
  ('chef.always.4', 'chef', 'always', '팬은 크기대로 걸어야 마음이 편해요.', 3268, ''),
  ('chef.always.5', 'chef', 'always', '이 요리책은 귀퉁이가 다 닳았어요.', 3269, ''),
  ('chef.always.6', 'chef', 'always', '오늘 끼니는 챙겼어요?', 3270, 'dialog'),
  ('chef.always.7', 'chef', 'always', '좋은 솥은 오래 갈수록 길이 드는 법이에요.', 3271, ''),
  ('chef.always.8', 'chef', 'always', '혼자 먹는 편이에요, 여럿이 먹는 편이에요?', 3272, 'dialog'),
  ('chef.morning', 'chef', 'morning', '아침에는 화구부터 깨우는 법이에요.', 3273, ''),
  ('chef.noon', 'chef', 'noon', '한낮에는 작업대가 비는 틈이 없어요.', 3274, ''),
  ('chef.sunset', 'chef', 'sunset', '해 질 때가 주방은 제일 분주해요.', 3275, ''),
  ('chef.night', 'chef', 'night', '밤에는 솥을 닦으면서 하루를 정리해요.', 3276, ''),
  ('chef.dawn', 'chef', 'dawn', '새벽 주방은 조용해서 불소리가 다 들려요.', 3277, ''),
  ('chef.spring', 'chef', 'spring', '봄에는 채소 빛깔부터 달라지는 법이에요.', 3278, ''),
  ('chef.summer', 'chef', 'summer', '여름에는 화구 앞이 꽤 더워요.', 3279, ''),
  ('chef.autumn', 'chef', 'autumn', '가을에는 저장고가 꽉 차서 든든해요.', 3280, ''),
  ('chef.winter', 'chef', 'winter', '겨울에는 화덕 옆이 제일 좋은 자리예요.', 3281, ''),
  ('chef.xmas', 'chef', 'xmas', '메리 크리스마스예요. 화덕을 일찍 데웠어요.', 3282, ''),
  ('chef.newyear', 'chef', 'newyear', '새해 복 많이 받아요. 첫 불을 잘 넣었어요.', 3283, ''),
  ('chef.newcomer', 'chef', 'newcomer', '처음 보는 얼굴이네요. 천천히 둘러봐요.', 3284, ''),
  ('chef.regular', 'chef', 'regular', '이제 이 주방이 손에 익었죠. 보기 좋아요.', 3285, ''),
  ('chef.acquaint', 'chef', 'acquaint', '발소리만 듣고도 누군지 알았어요.', 3286, ''),
  ('chef.familiar', 'chef', 'familiar', '저는 간 보기 직전이 제일 떨려요.', 3287, ''),
  ('chef.friend', 'chef', 'friend', '처음 맡은 날에는 솥을 통째로 태웠어요.', 3288, ''),
  ('chef.close', 'chef', 'close', '요리책 마지막 장은 아직 비워 뒀어요.', 3289, ''),
  ('chef.night_aside.1', 'chef', 'night_aside', '화구 불을 하나씩 줄이고 있어요.', 3290, ''),
  ('chef.night_aside.2', 'chef', 'night_aside', '솥도 이제 다 식었네요.', 3291, ''),
  ('chef.night_aside.3', 'chef', 'night_aside', '내일 쓸 행주를 널어 뒀어요.', 3292, ''),
  ('chef.thanks', 'chef', 'thanks', '고마워요. 잘 받을게요.', 3293, ''),
  ('chef.thanks_liked', 'chef', 'thanks_liked', '이걸 어떻게 알았어요. 정말 좋아하는 거예요.', 3294, ''),
  ('chef.talk_tired.1', 'chef', 'talk_tired', '잠깐 불 좀 봐야겠어요.', 3295, ''),
  ('chef.talk_tired.2', 'chef', 'talk_tired', '이제 작업대를 치울 때가 됐네요.', 3296, ''),
  ('chef.talk_dodge.1', 'chef', 'talk_dodge', '그건 저도 잘 모르겠어요.', 3297, ''),
  ('chef.talk_dodge.2', 'chef', 'talk_dodge', '그 이야기는 처음 들어요.', 3298, ''),
  ('chef.talk_full.1', 'chef', 'talk_full', '오늘은 이야기를 실컷 했네요.', 3299, ''),
  ('chef.talk_full.2', 'chef', 'talk_full', '오늘은 여기까지 해요. 저도 마무리해야죠.', 3300, ''),
  ('chef.talk_full.3', 'chef', 'talk_full', '남은 이야기는 다음에 와서 들려줘요.', 3301, '')
on conflict (id) do nothing;

insert into public.content_gift_prefs (npc_id, bundle_id) values
  ('chef', 'potato'),
  ('chef', 'fd_fisher_table')
on conflict do nothing;

insert into public.content_favor_wants (npc_id, favor_id, weight) values
  ('chef', 'potato_2', 3),
  ('chef', 'onion_2', 3),
  ('chef', 'tomato_1', 3),
  ('chef', 'mackerel_1', 3),
  ('chef', 'unknown_mushroom_5', 3)
on conflict (npc_id, favor_id) do nothing;

insert into public.content_favor_lines (npc_id, kind, sort, text) values
  ('chef', 'ask', 1, '{물건}가 모자라요. 가져다줄 수 있어요?'),
  ('chef', 'ask', 2, '오늘 쓸 {물건}가 필요해요. 부탁해요.'),
  ('chef', 'thanks', 1, '고마워요. 덕분에 오늘 솥이 제때 올라가요.'),
  ('chef', 'thanks', 2, '딱 필요한 만큼이에요. 고마워요.')
on conflict (npc_id, kind, sort) do nothing;

update public.content_ai_texts set text = replace(text, '- 상점, 대장간, 노동청, 농협, 농장, 주점, ', '- 상점, 대장간, 노동청, 농협, 농장, 주방, 주점, ') where key = 'world' and position('- 상점, 대장간, 노동청, 농협, 농장, 주점, ' in text) > 0;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 1 and bool_and(n.name = '요리사' and n.enabled and n.kind = 'resident' and not n.romance and n.maps = array['kitchen'] and n.place is not null) from public.content_npcs n where n.id = 'chef') as "요리사",
  (select count(*) = 1 from public.content_npc_cards c where c.npc_id = 'chef') as "카드",
  (select count(*) = 29 and count(distinct t.text) = 29 from public.content_npc_topics t where t.npc_id = 'chef') as "화제_스물아홉",
  (select count(*) = 39 from public.content_lines l where l.speaker = 'chef') as "대사_서른아홉",
  not exists (select 1 from public.content_lines l where l.speaker = 'chef' and (position(chr(13) in l.text) > 0 or (l.tag = '') <> (position('?' in l.text) = 0))) as "대사_물음_표시",
  not exists (select 1 from public.content_npc_cards c where c.npc_id = 'chef' and position(chr(13) in c.persona || c.speech_style || c.speech_examples || c.special_rules) > 0) as "카드_줄바꿈_깨끗",
  (select count(*) = 2 and bool_and(b.enabled) from public.content_gift_prefs g join public.content_gift_bundles b on b.id = g.bundle_id where g.npc_id = 'chef') as "선물_둘",
  (select count(*) = 5 and bool_and(i.enabled) from public.content_favor_wants x join public.content_favor_items i on i.id = x.favor_id where x.npc_id = 'chef') as "부탁",
  (select count(*) = 4 from public.content_favor_lines l where l.npc_id = 'chef') as "부탁_말",
  (select count(*) = 82 from public.content_npcs n where n.sort <= 82) and (select count(*) = (select count(distinct sort) from public.content_npcs) from public.content_npcs) as "있던_사람_그대로",
  public.npc_maps('chef') = array['kitchen'] as "말_걸_맵",
  not exists (select 1 from public.content_price_rules r where r.npc_id = 'chef') as "할인_없음",
  not exists (select 1 from public.content_heart_scenes h where h.npc_id = 'chef') as "하트_이벤트_없음",
  (select md5(replace(t.text, '- 상점, 대장간, 노동청, 농협, 농장, 주방, 주점, ', '- 상점, 대장간, 노동청, 농협, 농장, 주점, ')) = '6b848eb4df693f81aa5b7a641b4cab6d' and position('- 상점, 대장간, 노동청, 농협, 농장, 주방, 주점, ' in t.text) > 0 from public.content_ai_texts t where t.key = 'world') as "세계_글_한_줄만_바뀜",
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
