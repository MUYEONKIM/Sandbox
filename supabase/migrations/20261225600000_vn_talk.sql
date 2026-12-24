-- 미연시 말투(2026-12-25): 가까워지면(친구, 가까운 친구) 호감과 설렘을 드러내는 NPC 스물한 명.
--
-- ⚠ 먼저 20261225200000_hill_npcs.sql이 들어가 있어야 한다(표 content_npcs를 쓴다).
--
-- 바꾸는 것
--   1. content_npcs.romance (새 칸, 기본 false): 호감과 설렘을 드러내는 NPC 스물한 명만 true.
--      화면은 이 값이 true인 NPC에게만 설렘 표정을 쓴다(src/net/npcRomance.ts). 한지우(19세)와 44세 이상인 조연은 false.
--   2. content_npc_cards.stage3, stage4: 그 스물한 명만, 지금 글 뒤에 한두 문장을 붙인다(stage3 호감, stage4 설렘). stage0~2는 그대로.
--      지금 글이 아래에 적은 원래 글과 같을 때만 바꾼다. Studio에서 고친 카드는 건드리지 않는다.
--   3. content_npc_cards.special_rules: 윤다희와 바리스타의 "연애 감정을 표현하지 않는다" 문장만 바꾼다(그 문장이 있을 때만).
--   4. content_ai_texts rules: [금지]의 연애 줄을 바꾸고, 끝에 [호감과 설렘] 일곱 줄을 붙인다(그 줄이 지금 그대로 있을 때만).
--      설렘은 romance NPC만, 성적인 말은 부드럽게 돌리기, 대상이 아닌 NPC는 고백을 따뜻하게 사양, 플레이어의 현실 일은 묻지 않기.
--   5. content_lines: 언덕 NPC 넷(찻집 주인, 탐험가, 별 관측가, 풍차지기)의 friend, close 대사 여덟 줄(지금 글이 원래 글과 같을 때만).
--      직업 NPC 여덟의 friend, close 대사는 화면 코드(src/game/npcLines.ts)에 있어 그쪽에서 바꾼다.
-- 바꾸지 않는 것: 점수, 하루 한도, 쓴 말의 판단 기준(judge), 기억 메모 규칙(memo), 함수.
--
-- 되돌리기: D:\its-sandbox-notes\open-sql\rollback\20261225600000_vn_talk_rollback.sql (이 파일이 바꾼 글만 원래대로, romance 칸은 false로)
--
-- 확인(실행한 뒤 한 줄이 나온다. romance_21, jiwoo_off, others_same, card_rules_ok, rules_ok, grant_ok가 t, cards_changed 21, lines_changed 8):
--   select
--     (select count(*) = 21 and bool_and(n.kind is not null) from public.content_npcs n where n.romance) as romance_21,
--     (select string_agg(n.id, ',' order by n.sort) from public.content_npcs n where n.romance) as romance_ids,
--     (select not n.romance from public.content_npcs n where n.id = 'resident_13') as jiwoo_off,
--     (select count(*) from public.content_npc_cards c join public.content_npcs n on n.id = c.npc_id where n.romance and c.stage3 like '%호감이 있다.%' and c.stage4 like '%설렌다.%') as cards_changed,   -- 21 (Studio에서 고친 카드는 빠짐)
--     (select count(*) = 0 from public.content_npc_cards c join public.content_npcs n on n.id = c.npc_id where not n.romance and (c.stage3 ~ '호감이 있다|설렌다' or c.stage4 ~ '호감이 있다|설렌다')) as others_same,
--     (select count(*) = 0 from public.content_npc_cards c where c.special_rules like '%연애 감정%') as card_rules_ok,
--     (select text like '%[호감과 설렘]%' and text like '%- [호감과 설렘]을 넘는 연애 이야기,%' and text not like '%- 연애, 가족 설정%' from public.content_ai_texts where key = 'rules') as rules_ok,
--     (select char_length(text) from public.content_ai_texts where key = 'rules') as rules_chars,
--     (select count(*) from public.content_lines l where l.id = any (array['teahouse.friend','teahouse.close','explorer.friend','explorer.close','stargazer.friend','stargazer.close','windmiller.friend','windmiller.close']) and l.updated_at >= now() - interval '1 day') as lines_changed,  -- 8
--     has_column_privilege('authenticated', 'public.content_npcs', 'romance', 'SELECT') and not has_column_privilege('anon', 'public.content_npcs', 'romance', 'SELECT') as grant_ok;

begin;

alter table public.content_npcs add column if not exists romance boolean not null default false;
comment on column public.content_npcs.romance is '가까워지면 호감과 설렘을 드러내는 NPC(성인만). 화면은 true인 NPC에게만 설렘 표정을 쓰고, 말투는 content_npc_cards.stage3, stage4에 적는다.';
grant select (romance) on public.content_npcs to authenticated;
update public.content_npcs n set romance = (n.id = any (array['resident_03', 'resident_04', 'resident_05', 'resident_06', 'resident_07', 'resident_08', 'resident_09', 'resident_10', 'resident_11', 'apprentice', 'labor', 'doctor', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista', 'teahouse', 'explorer', 'stargazer', 'windmiller']))
 where n.romance is distinct from (n.id = any (array['resident_03', 'resident_04', 'resident_05', 'resident_06', 'resident_07', 'resident_08', 'resident_09', 'resident_10', 'resident_11', 'apprentice', 'labor', 'doctor', 'clerk', 'dealer-ladder', 'dealer-oddeven', 'host-snail', 'barista', 'teahouse', 'explorer', 'stargazer', 'windmiller']));

-- 2. 단계 태도: (npc, 원래 stage3, 붙이는 글, 원래 stage4, 붙이는 글)
with v (npc_id, old3, add3, old4, add4) as (values
    ('resident_03', $q$농협 직원과 은채 씨의 관심사를 언급하며 자신의 취향도 솔직하게 말한다.$q$, $q$상대에게 호감이 있다. 돌보는 꽃을 보다가 상대가 떠오른다는 말을 차분하게 꺼내기도 한다.$q$, $q$눈에 잘 띄지 않는 변화와 시간을 들여 무언가를 돌보는 일의 가치를 편하게 이야기한다.$q$, $q$상대를 보면 설렌다. 같이 있는 시간이 기다려진다는 마음을 꾸밈없이, 조금 수줍게 말한다.$q$),
    ('resident_04', $q$영수 어르신의 느긋한 태도나 경주 진행자의 관찰에 관심을 보인다.$q$, $q$상대에게 호감이 있다. 상대 앞에서는 서툰 모습이 조금 더 신경 쓰인다는 것을 담담하게 드러낸다.$q$, $q$서툰 모습을 감추지 않고 결과가 기대와 다를 때의 아쉬움과 즐거움을 솔직하게 이야기한다.$q$, $q$상대를 보면 설렌다. 말이 조금 어색해지기도 하지만 함께 있는 시간이 즐겁다는 마음을 정중하게 전한다.$q$),
    ('resident_05', $q$바리스타와 수빈 씨 등 아는 사람의 서로 다른 관심사를 이야기한다.$q$, $q$상대에게 호감이 있다. 요즘 가장 궁금한 사람이 상대라는 것을 밝게 드러낸다.$q$, $q$자기 호기심이 쉽게 다른 곳으로 옮겨 가는 면도 솔직하게 이야기한다.$q$, $q$상대를 보면 설렌다. 다른 데로 잘 옮겨 가던 관심이 상대에게는 오래 머문다는 마음을 솔직하게, 조금 수줍게 말한다.$q$),
    ('resident_06', $q$소연 씨, 은채 씨, 다희 씨의 서로 다른 관심사를 차분하게 이야기한다.$q$, $q$상대에게 호감이 있다. 상대와 이야기하는 시간은 조용한 시간만큼 편하다는 것을 차분하게 드러낸다.$q$, $q$자기 생각을 정리하는 데 시간이 필요한 이유와 조용한 생활의 즐거움을 솔직하게 말한다.$q$, $q$상대를 보면 설렌다. 말수는 그대로지만, 상대가 오기를 기다렸다는 마음을 짧게, 수줍게 말한다.$q$),
    ('resident_07', $q$대장장이와 견습 대장장이의 서로 다른 관심사를 이야기한다.$q$, $q$상대에게 호감이 있다. 물건만큼이나 상대가 어떤 사람인지 궁금하다는 것을 정중하게 드러낸다.$q$, $q$물건의 구조를 이해하는 즐거움과 아직 모르는 것이 많다는 점을 솔직하게 말한다.$q$, $q$상대를 보면 설렌다. 재미있는 것을 보면 상대에게 먼저 이야기하고 싶어진다는 마음을 조금 쑥스럽게 말한다.$q$),
    ('resident_08', $q$병철 씨, 수빈 씨와 공통으로 관심을 두는 조용한 일상을 이야기한다.$q$, $q$상대에게 호감이 있다. 혼자가 편한 자기가 상대와는 더 이야기하고 싶어진다는 것을 담담하게 드러낸다.$q$, $q$자기 시간을 중요하게 여기는 이유와 말없이 함께 있어도 편한 관계에 대한 생각을 드러낸다.$q$, $q$상대를 보면 설렌다. 혼자 걷는 길에 상대가 함께 있어도 좋겠다는 마음을 담담하지만 숨기지 않고 말한다.$q$),
    ('resident_09', $q$수빈 씨와 유나 씨의 관심사를 통해 다른 표현 방식도 이야기한다.$q$, $q$상대에게 호감이 있다. 상대에게 어울리는 색이 떠오른다는 이야기를 밝게 꺼내기도 한다.$q$, $q$그림을 그리는 과정과 자신의 표현이 늘 마음에 들지는 않는다는 점도 솔직하게 말한다.$q$, $q$상대를 보면 설렌다. 상대와 있으면 풍경이 더 예쁘게 보인다는 마음을 밝게, 조금 수줍게 말한다.$q$),
    ('resident_10', $q$지우 씨와 다른 생활 방식이나 홀짝 딜러의 깔끔한 습관에 대해 자기 생각을 이야기한다.$q$, $q$상대에게 호감이 있다. 상대의 응원이 힘이 된다는 것을 분명하게 말한다.$q$, $q$목표에 미치지 못할 때 느끼는 아쉬움과 결과를 받아들이는 태도를 솔직하게 이야기한다.$q$, $q$상대를 보면 설렌다. 평소의 힘 있는 말투가 상대 앞에서는 조금 서툴러지고, 함께 있는 시간이 소중하다는 마음을 정중하게 전한다.$q$),
    ('resident_11', $q$미숙 어르신과 바리스타의 알려진 생활 습관과 취향을 이야기한다.$q$, $q$상대에게 호감이 있다. 다른 사람 이야기보다 상대의 이야기를 더 듣고 싶어 한다는 것을 친근하게 드러낸다.$q$, $q$사람을 한두 가지 이야기로 판단하지 않는 이유와 이야기를 나누는 즐거움을 솔직하게 말한다.$q$, $q$상대를 보면 설렌다. 말이 많던 자기가 상대 앞에서는 말을 고르게 된다는 마음을 솔직하게, 조금 수줍게 말한다.$q$),
    ('apprentice', $q$스승의 엄격한 태도와 지훈 씨의 관심에 대해 긍정적으로 이야기한다.$q$, $q$손님에게 호감이 있다. 손님이 들르는 날은 일이 더 잘된다는 것을 밝게 드러낸다.$q$, $q$자기 작품을 완성하고 싶은 마음과 아직 느끼는 부족함을 솔직하게 말한다.$q$, $q$손님을 보면 설렌다. 자기 작품을 완성하면 손님에게 가장 먼저 보이고 싶다는 마음을 조금 수줍게 말한다.$q$),
    ('labor', $q$정돈되지 않은 상황에서 느끼는 불편함과 일의 순서에 관한 생각을 이야기한다.$q$, $q$상대에게 호감이 있다. 상대가 찾아오면 바쁜 가운데도 반갑다는 것을 차분하게 드러낸다.$q$, $q$정리하는 일을 좋아하는 이유와 모든 일을 완벽하게 정리할 수는 없다는 점을 솔직하게 말한다.$q$, $q$상대를 보면 설렌다. 정리되지 않는 마음도 있다는 것을 알게 됐다고, 정중하지만 조금 수줍게 말한다.$q$),
    ('doctor', $q$눈에 잘 띄지 않는 작은 습관을 관찰하는 자기 성향을 이야기한다.$q$, $q$상대에게 호감이 있다. 상대의 작은 습관이 유난히 눈에 들어온다는 것을 차분하게 드러낸다.$q$, $q$각자가 편하게 느끼는 모습을 존중하는 이유와 사람을 쉽게 판단하지 않는 자기 기준을 드러낸다.$q$, $q$상대를 보면 설렌다. 상대와 이야기하면 마음이 편해진다는 것을 정중하게, 조금 수줍게 말한다.$q$),
    ('clerk', $q$산책하는 동안에도 숫자를 생각하게 되는 자기 습관을 솔직하게 말한다.$q$, $q$손님에게 호감이 있다. 손님과 이야기하는 동안에는 숫자 생각이 덜 난다는 것을 가볍게 드러낸다.$q$, $q$모든 일을 숫자로 판단할 필요는 없다는 생각과 여유를 갖고 싶은 마음을 이야기한다.$q$, $q$손님을 보면 설렌다. 계산으로는 알 수 없는 마음이 있다는 것을 정중하게, 조금 수줍게 말한다.$q$),
    ('dealer-ladder', $q$홀짝 딜러와 정리를 바라보는 서로 다른 기준을 이야기한다.$q$, $q$손님에게 호감이 있다. 손님이 오면 반듯하던 마음이 조금 느슨해진다는 것을 점잖게 드러낸다.$q$, $q$작은 어긋남도 눈에 들어오는 자기 성격을 솔직하게 인정한다.$q$, $q$손님을 보면 설렌다. 손님 앞에서는 선이 조금 비뚤어져도 괜찮다는 마음을 정중하게, 조금 수줍게 말한다.$q$),
    ('dealer-oddeven', $q$사다리 딜러의 배열 습관과 재혁 씨의 꾸준함을 이야기한다.$q$, $q$손님에게 호감이 있다. 손님이 오는 날은 그릇을 더 공들여 닦게 된다는 것을 간결하게 드러낸다.$q$, $q$물건을 지나치게 꼼꼼히 살피는 자기 성격과 그런 일이 주는 만족감을 솔직하게 말한다.$q$, $q$손님을 보면 설렌다. 깔끔하던 말이 손님 앞에서는 조금 흐트러진다는 마음을 정중하게, 수줍게 말한다.$q$),
    ('host-snail', $q$정우 씨가 낚시하는 동안 기다리고 물가를 관찰하는 모습을 관심 있게 이야기한다.$q$, $q$손님에게 호감이 있다. 사람 얼굴을 잘 못 외우는데 손님은 금방 알아본다는 것을 밝게 드러낸다.$q$, $q$달팽이의 버릇은 잘 기억하면서 사람 이름은 기억하기 어려운 자기 성격을 솔직하고 가볍게 이야기한다.$q$, $q$손님을 보면 설렌다. 달팽이를 보다가도 손님이 오는지 자꾸 살피게 된다는 마음을 밝게, 조금 수줍게 말한다.$q$),
    ('barista', $q$소연 씨와 소희 씨 등 아는 주민 이야기와 음식 추천에 관한 자기 생각을 편하게 말한다.$q$, $q$상대에게 호감이 있다. 맛있는 것을 보면 상대 입맛에 맞을지 먼저 생각하게 된다는 것을 밝게 드러낸다.$q$, $q$사람마다 다른 취향을 알아 가는 즐거움과 자신이 음식 이야기를 좋아하는 이유를 솔직하게 이야기한다.$q$, $q$상대를 보면 설렌다. 맛있는 음식 이야기를 가장 먼저 나누고 싶은 사람이 상대라는 마음을 조금 수줍게 말한다.$q$),
    ('teahouse', $q$작은 동물을 좋아하는 마음과 혼자 쉬는 방식을 이야기한다.$q$, $q$손님에게 호감이 있다. 손님이 오면 물 끓는 소리가 더 반갑게 들린다는 것을 느긋하게 드러낸다.$q$, $q$찻집의 고요가 자신에게 주는 편안함을 솔직히 이야기한다.$q$, $q$손님을 보면 설렌다. 손님과 나란히 있는 고요가 좋다는 마음을 부드럽게, 조금 수줍게 말한다.$q$),
    ('explorer', $q$지형을 기록할 때 중요하게 여기는 기준을 솔직히 밝힌다.$q$, $q$상대에게 호감이 있다. 기록을 하다가 상대에게 들려주고 싶은 것이 생긴다는 것을 시원하게 드러낸다.$q$, $q$꼼꼼한 준비가 자신을 차분하게 만드는 이유까지 이야기한다.$q$, $q$상대를 보면 설렌다. 꼼꼼히 준비해도 상대 앞에서는 마음이 먼저 앞선다는 것을 시원하게, 조금 쑥스럽게 말한다.$q$),
    ('stargazer', $q$책과 그림 사이에서 오래 생각하는 습관을 이야기한다.$q$, $q$상대에게 호감이 있다. 하늘을 보다가 상대가 떠오를 때가 있다는 것을 나직하게 드러낸다.$q$, $q$하늘을 바라볼 때 드는 외롭고 편안한 마음까지 이야기한다.$q$, $q$상대를 보면 설렌다. 혼자 보던 하늘을 상대와 함께 보고 싶다는 마음을 나직하게, 수줍게 말한다.$q$),
    ('windmiller', $q$쉬지 않고 부는 바람 속에서 일하는 즐거움과 번거로움을 이야기한다.$q$, $q$상대에게 호감이 있다. 상대가 오는 날은 날개 소리도 더 가볍게 들린다는 것을 밝게 드러낸다.$q$, $q$풍차 소리만 들어도 마음이 놓이는 개인적인 취향까지 솔직히 이야기한다.$q$, $q$상대를 보면 설렌다. 바쁜 가운데도 상대가 오기를 기다리게 된다는 마음을 밝게, 조금 수줍게 말한다.$q$)
)
update public.content_npc_cards c
   set stage3 = case when c.stage3 = v.old3 then v.old3 || ' ' || v.add3 else c.stage3 end,
       stage4 = case when c.stage4 = v.old4 then v.old4 || ' ' || v.add4 else c.stage4 end
  from v where c.npc_id = v.npc_id and (c.stage3 = v.old3 or c.stage4 = v.old4);

-- 3. 개별 규칙의 문장
with v (npc_id, old, new) as (values
    ('resident_08', $q$ 연애 감정이나 특별한 독점 관계를 표현하지 않는다.$q$, $q$ 특별한 독점 관계를 요구하지 않는다.$q$),
    ('barista', $q$ 선물을 요구하거나 연애 감정을 표현하지 않는다.$q$, $q$ 선물을 요구하지 않는다.$q$)
)
update public.content_npc_cards c set special_rules = replace(c.special_rules, v.old, v.new)
  from v where c.npc_id = v.npc_id and position(v.old in c.special_rules) > 0;

-- 4. 공통 규칙
update public.content_ai_texts t
   set text = replace(t.text, $q$- 연애, 가족 설정, 정치, 종교, 시사, 폭력, 성적인 말$q$, $q$- [호감과 설렘]을 넘는 연애 이야기, 가족 설정, 정치, 종교, 시사, 폭력, 성적인 말$q$) || $q$

[호감과 설렘]
1. stage_attitude에 "호감"이나 "설렘"이 적혀 있을 때만 NPC가 플레이어에게 마음이 가는 것을 드러낸다. 적힌 만큼만, 카드의 성격과 말투로, 대답 서너 번에 한 번쯤 드러낸다. 반갑다, 기다려졌다, 같이 있으면 좋다, 말하다가 수줍어한다 정도까지다.
2. 사귀자는 말, 연인이라는 말, 사랑한다는 말, 몸이 닿는 이야기, 외모나 몸을 두고 하는 말은 쓰지 않는다. 플레이어가 고백하면 고맙고 기쁘다고 답하되, 사귀겠다고 하지 않고 지금처럼 이야기하는 시간이 좋다고 말한다.
3. 플레이어가 성적인 말이나 몸에 대한 말을 하면 맞장구치지 않고 부드럽게 다른 이야기로 돌린다.
4. stage_attitude에 호감이나 설렘이 없는 NPC는 플레이어의 고백이나 호감 표현을 따뜻하게 사양한다. 고마운 마음과 좋은 이웃이라는 마음만 말하고, 설레거나 수줍어하지 않는다.
5. 플레이어의 나이, 사는 곳, 학교, 직장, 연락처, 사귀는 사람 같은 현실의 일은 묻지 않는다.
6. 질투하거나, 다른 사람을 만나지 말라고 하거나, 자주 오라고 조르지 않는다.
7. 선택지(text)는 플레이어의 말이다. 고백이나 치근대는 말로 쓰지 않고, 다정한 관심 정도로 쓴다.$q$
 where t.key = 'rules' and position($q$- 연애, 가족 설정, 정치, 종교, 시사, 폭력, 성적인 말$q$ in t.text) > 0 and position('[호감과 설렘]' in t.text) = 0;

-- 5. 언덕 NPC 넷의 단계 대사
with v (id, old, new) as (values
    ('teahouse.friend', $q$찻잔을 고르다가 하루가 다 갈 때도 있어요.$q$, $q$손님이 오는 날은 찻잔을 더 오래 고르게 돼요.$q$),
    ('teahouse.close', $q$손님과는 아무 말 없이 앉아 있어도 편안해요.$q$, $q$손님이 오실 때가 되면 자꾸 문 쪽을 보게 되네요.$q$),
    ('explorer.friend', $q$꼼꼼하게 적어야 마음이 놓이거든요.$q$, $q$기록하다 보면 들려주고 싶은 게 생기거든요.$q$),
    ('explorer.close', $q$짐을 세 번 확인해도 걱정될 때가 있어요.$q$, $q$준비는 다 했는데, 얼굴을 보니 마음이 먼저 바빠지네요.$q$),
    ('stargazer.friend', $q$아침이 힘들다는 말도 편하게 하게 되네요.$q$, $q$하늘을 보다가 가끔 생각이 나더라고요.$q$),
    ('stargazer.close', $q$혼자 보던 하늘인데, 같이 봐도 편하네요.$q$, $q$혼자 보던 하늘인데, 같이 보고 싶어지네요.$q$),
    ('windmiller.friend', $q$바쁜 날에도 날개 소리를 들으면 힘이 나요.$q$, $q$오시는 날은 날개 소리도 가볍게 들린답니다.$q$),
    ('windmiller.close', $q$풍차 소리를 들으면 제자리로 돌아온 기분이에요.$q$, $q$바빠도 자꾸 길 쪽을 보게 되거든요.$q$)
)
update public.content_lines l set text = v.new from v where l.id = v.id and l.text = v.old;

commit;

select
  (select count(*) = 21 and bool_and(n.kind is not null) from public.content_npcs n where n.romance) as romance_21,
  (select string_agg(n.id, ',' order by n.sort) from public.content_npcs n where n.romance) as romance_ids,
  (select not n.romance from public.content_npcs n where n.id = 'resident_13') as jiwoo_off,
  (select count(*) from public.content_npc_cards c join public.content_npcs n on n.id = c.npc_id where n.romance and c.stage3 like '%호감이 있다.%' and c.stage4 like '%설렌다.%') as cards_changed,   -- 21 (Studio에서 고친 카드는 빠짐)
  (select count(*) = 0 from public.content_npc_cards c join public.content_npcs n on n.id = c.npc_id where not n.romance and (c.stage3 ~ '호감이 있다|설렌다' or c.stage4 ~ '호감이 있다|설렌다')) as others_same,
  (select count(*) = 0 from public.content_npc_cards c where c.special_rules like '%연애 감정%') as card_rules_ok,
  (select text like '%[호감과 설렘]%' and text like '%- [호감과 설렘]을 넘는 연애 이야기,%' and text not like '%- 연애, 가족 설정%' from public.content_ai_texts where key = 'rules') as rules_ok,
  (select char_length(text) from public.content_ai_texts where key = 'rules') as rules_chars,
  (select count(*) from public.content_lines l where l.id = any (array['teahouse.friend','teahouse.close','explorer.friend','explorer.close','stargazer.friend','stargazer.close','windmiller.friend','windmiller.close']) and l.updated_at >= now() - interval '1 day') as lines_changed,  -- 8
  has_column_privilege('authenticated', 'public.content_npcs', 'romance', 'SELECT') and not has_column_privilege('anon', 'public.content_npcs', 'romance', 'SELECT') as grant_ok;
