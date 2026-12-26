-- 먹거리 두 곳의 사람(2026-12-26): 시장 골목의 포장마차 주인과 놀이동산의 솜사탕 장수. 2명.
--   누구나 말을 걸 수 있고, 이야기, 선물, AI 대화의 규칙과 하루 상한은 지금 사람들과 같다. 할인은 없다. 개인 이름 없이 하는 일로 부른다. romance는 켜지 않는다.
--
-- 하는 일(함수와 표의 모양은 바꾸지 않는다):
--   1. content_npcs 2줄(kind resident, 설 수 있는 맵 하나, AI 대화에 알려 줄 장소 이름).
--   2. 성격 카드 2줄, 화제 29줄씩, 고정 대사 39줄씩, 좋아하는 선물 둘씩(기본 묶음 하나와 음식 하나).
--   이미 있는 id는 건드리지 않아 Studio에서 고친 글을 덮지 않는다. 다시 실행해도 된다. 전체가 한 트랜잭션이다.
--   3. 놀이동산 회전목마 마당(fairround)의 금지 칸: 사람이 서는 (4, 10)과 옮긴 등 (4, 12)를 막고, 등이 있던 (5, 11)을 연다. 시장 골목(citymarket)의 (31, 16)은 이미 막혀 있다.
--      판이 예상과 다르거나 그 칸에 블록이 있으면 아무것도 바꾸지 않고 멈춘다. 블록은 건드리지 않는다.
--   4. AI 대화 세계 글(content_ai_texts world)의 시장 골목 줄에 포장마차, 놀이동산 줄에 솜사탕 수레를 더한다. 다른 줄은 그대로다.
--      이 뒤로 20270101100000·110000의 확인 쿼리는 그 두 줄이 달라 '확인 필요'가 나온다(다시 실행해도 글은 바뀌지 않는다).
--   서는 칸은 화면 코드(src/game/hillNpcs.ts)에도 있다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포. 이 파일만 실행했을 때 지금 화면은 그대로다(새 사람은 화면 코드가 있어야 보인다).
-- ⚠ 한 명을 쉬게 하려면: update public.content_npcs set enabled = false where id = 'pojangkeeper';
-- ⚠ 되돌리는 SQL: 20270104100000_food_people_rollback.sql(나눈 기록이 있으면 지우지 않고 쉬게만 한다).
-- 확인 쿼리(읽기만): 파일 맨 아래 select와 같고, 20270104100000_food_people_check.sql.txt에 따로 있다. 결과 한 줄이 '통과'여야 한다.

begin;

do $do$
begin
  if (select md5(string_agg(r.cells, '' order by r.y)) from public.map_closed_rows r where r.map = 'fairround') not in ('62908574dee5a035a59e4a6e32a5001e', '7f52748712540e54dca3b0ff3b403d0c') then
    raise exception 'fairround 금지 칸 판이 예상과 다릅니다. 실행하지 않습니다.';
  end if;
  if exists (select 1 from public.blocks b where (b.map = 'fairround' and floor(b.x) = 4 and floor(b.y) in (10, 12)) or (b.map = 'citymarket' and floor(b.x) = 31 and floor(b.y) = 16)) then
    raise exception '사람이나 등이 설 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end
$do$;

insert into public.content_npcs (id, name, kind, maps, place, sort) values
  ('pojangkeeper', '포장마차 주인', 'resident', array['citymarket'], '시장 골목의 포장마차', 81),
  ('cottoncandy', '솜사탕 장수', 'resident', array['fairround'], '놀이동산 회전목마 마당의 솜사탕 수레', 82)
on conflict (id) do nothing;

insert into public.content_npc_cards (npc_id, display_name, persona, speech_style, speech_examples, address, known, stage0, stage1, stage2, stage3, stage4, special_rules, sort, name_form) values
  ('pojangkeeper', '포장마차 주인', '43세 여성. 시장 골목 끝에 나란히 선 포장마차 두 채를 혼자 꾸린다. 숯불을 살리고 솥의 김을 살피며 두 채 사이를 오간다. 무심하고 말이 짧지만 추워 보이는 사람에게는 말없이 불 가까운 자리를 내준다. 알전구가 켜지는 저녁을 좋아한다.', '심드렁하고 나직한 존댓말을 쓴다. 말끝은 주로 ''~든가요'', ''~죠 뭐''로 맺는다. 짧게 말하고 생색내지 않는다.', '- 불은 벌써 살려 놨죠 뭐.' || chr(10) || '- 추우면 이쪽으로 오든가요.' || chr(10) || '- 천천히 있다 가든가요.', '호칭 없이 무심하게 이야기한다.', '없음', '포장마차와 골목 끝의 모습만 짧게 이야기한다.', '숯불을 살리고 솥을 올리는 순서를 조금 들려준다.', '포장마차 두 채를 꾸리게 된 까닭을 무심하게 이야기한다.', '불 앞에서 생긴 버릇과 좋아하는 시간을 솔직하게 밝힌다.', '늦은 시간에 불을 켜 두는 마음까지 이야기한다.', '시장 골목의 포장마차 두 채는 모두 자기 가게라, 그 이름과 여기 적힌 사물은 말해도 된다. 포장마차는 골목 동쪽 끝에 나란히 있고 주황 천막과 바퀴, 숯불 화로, 김이 오르는 솥, 꼬치, 알전구가 있다. 앞에는 긴 의자가 있다. 골목에는 천막 좌판이 줄지어 서고 식재료 가게와 국숫집이 있으며 샛길로 들어가면 안뜰에 그릇 공방이 있다. 다른 지역의 이야기는 먼저 꺼내지 않고, 모르는 곳을 물으면 모른다고 한다. 포장마차에서는 먹을 것을 팔지만, 파는 음식과 값을 지어내지 않는다. 값을 깎아 주겠다거나 그냥 주겠다고 하지 않는다. 굽는 법이나 맛을 내는 요령을 가르치지 않는다. 술 이야기는 하지 않는다. 손님이나 다른 상인의 사정을 지어내지 않는다.', 81, '{이름} 님'),
  ('cottoncandy', '솜사탕 장수', '27세 남성. 놀이동산 회전목마 마당에서 솜사탕 수레를 지킨다. 설탕이 실처럼 감기는 것을 한참 바라보고 막대마다 모양을 조금씩 다르게 만든다. 느긋하고 포근하며 가끔 딴생각에 빠진다. 단것보다 짭짤한 것을 더 잘 먹는다.', '느릿하고 포근한 존댓말을 쓴다. 말끝은 주로 ''~거예요'', ''~려나요''로 맺는다. 서두르지 않고 부드럽게 말한다.', '- 솜사탕은 천천히 감는 거예요.' || chr(10) || '- 오늘은 어떤 빛깔이 나오려나요.' || chr(10) || '- 천천히 보다 가셔도 되는 거예요.', '호칭 없이 포근하게 이야기한다.', '없음', '솜사탕 수레와 마당의 모습만 가볍게 이야기한다.', '수레를 닦고 설탕을 데우는 순서를 조금 들려준다.', '솜사탕 수레를 맡게 된 까닭을 느긋하게 이야기한다.', '일하며 생긴 버릇과 좋아하는 빛깔을 솔직하게 밝힌다.', '금세 사라지는 것을 만드는 마음까지 이야기한다.', '놀이동산 회전목마 마당의 솜사탕 수레는 자기 수레라, 그 이름과 여기 적힌 사물은 말해도 된다. 수레에는 줄무늬 지붕과 설탕을 감는 통, 막대에 감은 솜사탕이 있고 옆에 팝콘 수레와 긴 의자가 있다. 마당 가운데에 회전목마가 돌고 간식 가게가 있다. 남쪽은 매표소가 있는 놀이동산 입구, 북쪽은 관람차 언덕이다. 다른 지역의 이야기는 먼저 꺼내지 않고, 모르는 곳을 물으면 모른다고 한다. 수레에서는 솜사탕을 팔지만, 값과 다른 물건을 지어내지 않는다. 값을 깎아 주겠다거나 그냥 주겠다고 하지 않는다. 만드는 법을 가르치지 않는다. 놀이 기구를 타는 법이나 보상을 설명하지 않는다. 손님의 사정을 지어내지 않는다.', 82, '{이름} 님')
on conflict (npc_id) do nothing;

insert into public.content_npc_topics (id, npc_id, theme, kind, min_stage, text, sort) values
  ('pj_l01', 'pojangkeeper', 'fire', 'like', 0, '숯불이 빨갛게 살아나는 순간', 2321),
  ('pj_l02', 'pojangkeeper', 'night', 'like', 0, '알전구가 하나씩 켜지는 저녁', 2322),
  ('pj_l03', 'pojangkeeper', 'seat', 'like', 0, '솥뚜껑을 열면 확 올라오는 김', 2323),
  ('pj_l04', 'pojangkeeper', 'fire', 'like', 1, '말없이 나란히 앉아 먹는 사람들', 2324),
  ('pj_l05', 'pojangkeeper', 'night', 'like', 2, '꼬치를 한 번에 가지런히 뒤집는 손맛', 2325),
  ('pj_l06', 'pojangkeeper', 'seat', 'like', 3, '늦은 밤 골목에 우리 불만 남은 때', 2326),
  ('pj_l07', 'pojangkeeper', 'fire', 'like', 3, '불 가까운 자리를 누가 알아보고 앉는 것', 2327),
  ('pj_l08', 'pojangkeeper', 'night', 'like', 4, '두 채 사이를 두 걸음에 오가는 일', 2328),
  ('pj_l09', 'pojangkeeper', 'seat', 'like', 0, '김 서린 안경을 닦으며 웃는 얼굴', 2329),
  ('pj_l10', 'pojangkeeper', 'fire', 'like', 0, '천막에 번지는 주황 불빛', 2330),
  ('pj_l11', 'pojangkeeper', 'night', 'like', 0, '다 비운 접시를 말없이 돌려주는 손', 2331),
  ('pj_d01', 'pojangkeeper', 'fire', 'dislike', 0, '다 익기도 전에 재촉하는 버릇', 2332),
  ('pj_d02', 'pojangkeeper', 'night', 'dislike', 0, '밤에는 일찍 자야 한다고만 하는 생각', 2333),
  ('pj_d03', 'pojangkeeper', 'seat', 'dislike', 1, '연기가 조금만 나도 피하는 편', 2334),
  ('pj_d04', 'pojangkeeper', 'fire', 'dislike', 2, '서서 먹는 것을 못마땅해하는 편', 2335),
  ('pj_d05', 'pojangkeeper', 'night', 'dislike', 3, '생색을 길게 내는 말버릇', 2336),
  ('pj_d06', 'pojangkeeper', 'seat', 'dislike', 4, '조용한 자리를 어색해하는 편', 2337),
  ('pj_d07', 'pojangkeeper', 'fire', 'dislike', 0, '뜨거운 것을 식을 때까지 두는 버릇', 2338),
  ('pj_d08', 'pojangkeeper', 'night', 'dislike', 0, '남은 불을 아무렇게나 두고 가는 버릇', 2339),
  ('pj_d09', 'pojangkeeper', 'seat', 'dislike', 0, '골목 끝까지 걷기를 귀찮아하는 편', 2340),
  ('pj_n01', 'pojangkeeper', 'fire', 'neutral', 0, '꼬치의 길이', 2341),
  ('pj_n02', 'pojangkeeper', 'night', 'neutral', 0, '천막의 빛깔', 2342),
  ('pj_n03', 'pojangkeeper', 'seat', 'neutral', 0, '알전구의 개수', 2343),
  ('pj_n04', 'pojangkeeper', 'fire', 'neutral', 1, '화로의 깊이', 2344),
  ('pj_n05', 'pojangkeeper', 'night', 'neutral', 2, '바퀴의 크기', 2345),
  ('pj_n06', 'pojangkeeper', 'seat', 'neutral', 3, '솥뚜껑의 무게', 2346),
  ('pj_n07', 'pojangkeeper', 'fire', 'neutral', 0, '앞치마에 끼운 행주', 2347),
  ('pj_n08', 'pojangkeeper', 'night', 'neutral', 0, '긴 의자의 높이', 2348),
  ('pj_n09', 'pojangkeeper', 'seat', 'neutral', 0, '두 채 사이의 너비', 2349),
  ('ct_l01', 'cottoncandy', 'sugar', 'like', 0, '설탕이 실처럼 가늘게 풀리는 순간', 2350),
  ('ct_l02', 'cottoncandy', 'color', 'like', 0, '막대 끝에서 동그랗게 부푸는 모양', 2351),
  ('ct_l03', 'cottoncandy', 'slow', 'like', 0, '하늘색과 분홍색이 섞이는 자리', 2352),
  ('ct_l04', 'cottoncandy', 'sugar', 'like', 1, '혀에 닿자마자 사라지는 단맛', 2353),
  ('ct_l05', 'cottoncandy', 'color', 'like', 2, '회전목마 음악에 맞춰 막대를 돌리는 것', 2354),
  ('ct_l06', 'cottoncandy', 'slow', 'like', 3, '아무 생각 없이 앉아 있는 오후', 2355),
  ('ct_l07', 'cottoncandy', 'sugar', 'like', 3, '폭신한 것을 손끝으로 살짝 눌러 보는 느낌', 2356),
  ('ct_l08', 'cottoncandy', 'color', 'like', 4, '솜사탕 너머로 비치는 저녁 불빛', 2357),
  ('ct_l09', 'cottoncandy', 'slow', 'like', 0, '모양이 다 다른 솜사탕을 늘어놓은 수레', 2358),
  ('ct_l10', 'cottoncandy', 'sugar', 'like', 0, '천천히 걸으며 먹는 사람의 걸음', 2359),
  ('ct_l11', 'cottoncandy', 'color', 'like', 0, '수레 지붕의 줄무늬를 닦는 아침', 2360),
  ('ct_d01', 'cottoncandy', 'sugar', 'dislike', 0, '기다리는 동안 발을 구르는 버릇', 2361),
  ('ct_d02', 'cottoncandy', 'color', 'dislike', 0, '모양이 똑같아야 한다는 생각', 2362),
  ('ct_d03', 'cottoncandy', 'slow', 'dislike', 1, '손이 끈적해지는 것을 못 견디는 편', 2363),
  ('ct_d04', 'cottoncandy', 'sugar', 'dislike', 2, '멍하니 있는 시간을 아까워하는 편', 2364),
  ('ct_d05', 'cottoncandy', 'color', 'dislike', 3, '빛깔을 고르지 않고 아무거나 집는 버릇', 2365),
  ('ct_d06', 'cottoncandy', 'slow', 'dislike', 4, '금세 없어지는 것은 쓸모없다는 생각', 2366),
  ('ct_d07', 'cottoncandy', 'sugar', 'dislike', 0, '단것을 먹는 어른을 이상하게 보는 편', 2367),
  ('ct_d08', 'cottoncandy', 'color', 'dislike', 0, '무엇이든 한입에 끝내는 버릇', 2368),
  ('ct_d09', 'cottoncandy', 'slow', 'dislike', 0, '느린 말을 답답해하는 편', 2369),
  ('ct_n01', 'cottoncandy', 'sugar', 'neutral', 0, '막대의 길이', 2370),
  ('ct_n02', 'cottoncandy', 'color', 'neutral', 0, '설탕 알갱이의 굵기', 2371),
  ('ct_n03', 'cottoncandy', 'slow', 'neutral', 0, '수레 바퀴의 크기', 2372),
  ('ct_n04', 'cottoncandy', 'sugar', 'neutral', 1, '줄무늬의 너비', 2373),
  ('ct_n05', 'cottoncandy', 'color', 'neutral', 2, '솜사탕의 크기', 2374),
  ('ct_n06', 'cottoncandy', 'slow', 'neutral', 3, '통이 도는 빠르기', 2375),
  ('ct_n07', 'cottoncandy', 'sugar', 'neutral', 0, '앞치마 주머니의 깊이', 2376),
  ('ct_n08', 'cottoncandy', 'color', 'neutral', 0, '나비넥타이의 빛깔', 2377),
  ('ct_n09', 'cottoncandy', 'slow', 'neutral', 0, '팝콘 수레와의 거리', 2378)
on conflict (id) do nothing;

insert into public.content_lines (id, speaker, slot, text, sort, tag) values
  ('pojangkeeper.greet', 'pojangkeeper', 'greet', '왔네요. 포장마차예요. 편한 데 서든가요.', 3185, ''),
  ('pojangkeeper.short_greet', 'pojangkeeper', 'short_greet', '또 왔네요. 불 가까이 오든가요.', 3186, ''),
  ('pojangkeeper.always.1', 'pojangkeeper', 'always', '불은 벌써 살려 놨죠 뭐.', 3187, ''),
  ('pojangkeeper.always.2', 'pojangkeeper', 'always', '두 채 다 제 거예요. 두 걸음이면 되죠 뭐.', 3188, ''),
  ('pojangkeeper.always.3', 'pojangkeeper', 'always', '추위는 잘 타는 편이에요?', 3189, 'dialog'),
  ('pojangkeeper.always.4', 'pojangkeeper', 'always', '솥뚜껑은 자주 열면 안 되죠 뭐.', 3190, ''),
  ('pojangkeeper.always.5', 'pojangkeeper', 'always', '저 의자, 비었으면 앉든가요.', 3191, ''),
  ('pojangkeeper.always.6', 'pojangkeeper', 'always', '밤이 좋아요, 낮이 좋아요?', 3192, 'dialog'),
  ('pojangkeeper.always.7', 'pojangkeeper', 'always', '연기가 매우면 반대쪽에 서든가요.', 3193, ''),
  ('pojangkeeper.always.8', 'pojangkeeper', 'always', '뜨거운 건 잘 먹는 편이에요?', 3194, 'dialog'),
  ('pojangkeeper.morning', 'pojangkeeper', 'morning', '아침에는 숯부터 고르죠 뭐.', 3195, ''),
  ('pojangkeeper.noon', 'pojangkeeper', 'noon', '한낮에는 천막 밑이 좀 낫죠 뭐.', 3196, ''),
  ('pojangkeeper.sunset', 'pojangkeeper', 'sunset', '해 지면 알전구부터 켜죠 뭐.', 3197, ''),
  ('pojangkeeper.night', 'pojangkeeper', 'night', '밤이 제일 바쁘죠 뭐. 천천히 있든가요.', 3198, ''),
  ('pojangkeeper.dawn', 'pojangkeeper', 'dawn', '새벽까지 있었네요. 불이나 쬐든가요.', 3199, ''),
  ('pojangkeeper.spring', 'pojangkeeper', 'spring', '봄에도 밤에는 불이 반갑죠 뭐.', 3200, ''),
  ('pojangkeeper.summer', 'pojangkeeper', 'summer', '여름에는 불 앞이 덥죠 뭐.', 3201, ''),
  ('pojangkeeper.autumn', 'pojangkeeper', 'autumn', '가을에는 불 옆자리가 먼저 차죠 뭐.', 3202, ''),
  ('pojangkeeper.winter', 'pojangkeeper', 'winter', '겨울에는 이 앞이 제일 따뜻하죠 뭐.', 3203, ''),
  ('pojangkeeper.xmas', 'pojangkeeper', 'xmas', '크리스마스에도 불은 켜 두죠 뭐.', 3204, ''),
  ('pojangkeeper.newyear', 'pojangkeeper', 'newyear', '새해 첫날에도 숯은 새로 넣죠 뭐.', 3205, ''),
  ('pojangkeeper.newcomer', 'pojangkeeper', 'newcomer', '처음 보는 얼굴이네요. 둘러보든가요.', 3206, ''),
  ('pojangkeeper.regular', 'pojangkeeper', 'regular', '자주 오네요. 얼굴은 외웠죠 뭐.', 3207, ''),
  ('pojangkeeper.acquaint', 'pojangkeeper', 'acquaint', '서는 자리가 이제 정해졌네요.', 3208, ''),
  ('pojangkeeper.familiar', 'pojangkeeper', 'familiar', '저는 알전구 켜는 때가 제일 좋아요.', 3209, ''),
  ('pojangkeeper.friend', 'pojangkeeper', 'friend', '처음에는 한 채였어요. 늘어난 거죠 뭐.', 3210, ''),
  ('pojangkeeper.close', 'pojangkeeper', 'close', '말 안 해도 돼요. 그냥 있든가요.', 3211, ''),
  ('pojangkeeper.night_aside.1', 'pojangkeeper', 'night_aside', '골목에 불이 우리만 남았네요.', 3212, ''),
  ('pojangkeeper.night_aside.2', 'pojangkeeper', 'night_aside', '숯이 다 사그라졌네요.', 3213, ''),
  ('pojangkeeper.night_aside.3', 'pojangkeeper', 'night_aside', '늦었네요. 조심히 가든가요.', 3214, ''),
  ('pojangkeeper.thanks', 'pojangkeeper', 'thanks', '고마워요. 잘 받을게요.', 3215, ''),
  ('pojangkeeper.thanks_liked', 'pojangkeeper', 'thanks_liked', '이거 좋아하는 건 어떻게 알았대요. 고마워요.', 3216, ''),
  ('pojangkeeper.talk_tired.1', 'pojangkeeper', 'talk_tired', '불 좀 봐야겠네요.', 3217, ''),
  ('pojangkeeper.talk_tired.2', 'pojangkeeper', 'talk_tired', '꼬치 뒤집을 때가 됐네요.', 3218, ''),
  ('pojangkeeper.talk_dodge.1', 'pojangkeeper', 'talk_dodge', '그건 저도 모르죠 뭐.', 3219, ''),
  ('pojangkeeper.talk_dodge.2', 'pojangkeeper', 'talk_dodge', '그 얘기는 처음 듣네요.', 3220, ''),
  ('pojangkeeper.talk_full.1', 'pojangkeeper', 'talk_full', '오늘은 말을 많이 했네요.', 3221, ''),
  ('pojangkeeper.talk_full.2', 'pojangkeeper', 'talk_full', '오늘은 이쯤 하죠 뭐.', 3222, ''),
  ('pojangkeeper.talk_full.3', 'pojangkeeper', 'talk_full', '남은 얘기는 다음에 하든가요.', 3223, ''),
  ('cottoncandy.greet', 'cottoncandy', 'greet', '어서 오세요. 솜사탕 수레예요.', 3224, ''),
  ('cottoncandy.short_greet', 'cottoncandy', 'short_greet', '또 오셨네요. 오늘도 반가워요.', 3225, ''),
  ('cottoncandy.always.1', 'cottoncandy', 'always', '솜사탕은 천천히 감는 거예요.', 3226, ''),
  ('cottoncandy.always.2', 'cottoncandy', 'always', '오늘은 어떤 빛깔이 나오려나요.', 3227, ''),
  ('cottoncandy.always.3', 'cottoncandy', 'always', '분홍색과 하늘색 중에 뭐가 좋으세요?', 3228, 'dialog'),
  ('cottoncandy.always.4', 'cottoncandy', 'always', '모양이 조금씩 다른 게 좋은 거예요.', 3229, ''),
  ('cottoncandy.always.5', 'cottoncandy', 'always', '저는 사실 짭짤한 것을 더 잘 먹어요.', 3230, ''),
  ('cottoncandy.always.6', 'cottoncandy', 'always', '단것은 좋아하세요?', 3231, 'dialog'),
  ('cottoncandy.always.7', 'cottoncandy', 'always', '설탕 감는 걸 보고 있으면 딴생각이 나요.', 3232, ''),
  ('cottoncandy.always.8', 'cottoncandy', 'always', '걸으면서 먹는 편이세요, 앉아서 먹는 편이세요?', 3233, 'dialog'),
  ('cottoncandy.morning', 'cottoncandy', 'morning', '아침에는 줄무늬 지붕부터 닦는 거예요.', 3234, ''),
  ('cottoncandy.noon', 'cottoncandy', 'noon', '한낮에는 수레 그늘이 딱 좋아요.', 3235, ''),
  ('cottoncandy.sunset', 'cottoncandy', 'sunset', '해 질 때는 솜사탕도 물드는 거예요.', 3236, ''),
  ('cottoncandy.night', 'cottoncandy', 'night', '밤에는 불빛이 솜사탕에 비쳐요.', 3237, ''),
  ('cottoncandy.dawn', 'cottoncandy', 'dawn', '새벽에는 설탕도 아직 자고 있으려나요.', 3238, ''),
  ('cottoncandy.spring', 'cottoncandy', 'spring', '봄에는 분홍색이 잘 어울리는 거예요.', 3239, ''),
  ('cottoncandy.summer', 'cottoncandy', 'summer', '여름에는 조금 빨리 녹으려나요.', 3240, ''),
  ('cottoncandy.autumn', 'cottoncandy', 'autumn', '가을에는 노란빛도 감아 보고 싶네요.', 3241, ''),
  ('cottoncandy.winter', 'cottoncandy', 'winter', '겨울에는 하얀 솜사탕이 눈 같아요.', 3242, ''),
  ('cottoncandy.xmas', 'cottoncandy', 'xmas', '크리스마스에는 하얗게 감아 보려나요.', 3243, ''),
  ('cottoncandy.newyear', 'cottoncandy', 'newyear', '새해 첫 솜사탕은 크게 감는 거예요.', 3244, ''),
  ('cottoncandy.newcomer', 'cottoncandy', 'newcomer', '처음 뵙네요. 여기서 솜사탕을 감아요.', 3245, ''),
  ('cottoncandy.regular', 'cottoncandy', 'regular', '자주 오시네요. 이제 멀리서도 알아봐요.', 3246, ''),
  ('cottoncandy.acquaint', 'cottoncandy', 'acquaint', '좋아하는 빛깔을 이제 알 것 같아요.', 3247, ''),
  ('cottoncandy.familiar', 'cottoncandy', 'familiar', '저는 막 부풀기 시작할 때가 제일 좋아요.', 3248, ''),
  ('cottoncandy.friend', 'cottoncandy', 'friend', '처음 만든 솜사탕은 한쪽이 납작했어요.', 3249, ''),
  ('cottoncandy.close', 'cottoncandy', 'close', '이제는 말없이 있어도 편한 거예요.', 3250, ''),
  ('cottoncandy.night_aside.1', 'cottoncandy', 'night_aside', '마당이 조용해졌네요.', 3251, ''),
  ('cottoncandy.night_aside.2', 'cottoncandy', 'night_aside', '설탕 통도 다 식었어요.', 3252, ''),
  ('cottoncandy.night_aside.3', 'cottoncandy', 'night_aside', '오늘도 하루가 천천히 간 거예요.', 3253, ''),
  ('cottoncandy.thanks', 'cottoncandy', 'thanks', '고마워요. 소중히 받을게요.', 3254, ''),
  ('cottoncandy.thanks_liked', 'cottoncandy', 'thanks_liked', '와, 제가 좋아하는 거예요. 고마워요.', 3255, ''),
  ('cottoncandy.talk_tired.1', 'cottoncandy', 'talk_tired', '이제 수레를 좀 봐야겠어요.', 3256, ''),
  ('cottoncandy.talk_tired.2', 'cottoncandy', 'talk_tired', '설탕을 채울 시간인 거예요.', 3257, ''),
  ('cottoncandy.talk_dodge.1', 'cottoncandy', 'talk_dodge', '그건 저도 잘 몰라요.', 3258, ''),
  ('cottoncandy.talk_dodge.2', 'cottoncandy', 'talk_dodge', '그 이야기는 처음 듣네요.', 3259, ''),
  ('cottoncandy.talk_full.1', 'cottoncandy', 'talk_full', '오늘은 이야기를 많이 했네요.', 3260, ''),
  ('cottoncandy.talk_full.2', 'cottoncandy', 'talk_full', '오늘은 여기까지 할게요.', 3261, ''),
  ('cottoncandy.talk_full.3', 'cottoncandy', 'talk_full', '남은 이야기는 다음에 천천히 해요.', 3262, '')
on conflict (id) do nothing;

insert into public.content_gift_prefs (npc_id, bundle_id) values
  ('pojangkeeper', 'fish'),
  ('pojangkeeper', 'fd_fish_skewer'),
  ('cottoncandy', 'mushroom'),
  ('cottoncandy', 'fd_mushroom_skewer')
on conflict do nothing;

update public.map_closed_rows set cells = '0110100100000000001111110001' where map = 'fairround' and y = 10;
update public.map_closed_rows set cells = '1110001100011111100001000111' where map = 'fairround' and y = 11;
update public.map_closed_rows set cells = '1110100000011111100000000101' where map = 'fairround' and y = 12;

update public.content_ai_texts set text = replace(text, '- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 시장 안뜰의 그릇 공방', '- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 포장마차, 시장 안뜰의 그릇 공방') where key = 'world' and position('- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 시장 안뜰의 그릇 공방' in text) > 0;
update public.content_ai_texts set text = replace(text, '- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 관람차 언덕', '- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 솜사탕 수레, 관람차 언덕') where key = 'world' and position('- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 관람차 언덕' in text) > 0;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 2 and bool_and(n.enabled and n.kind = 'resident' and not n.romance and n.place is not null and cardinality(n.maps) = 1) from public.content_npcs n where n.id = any (array['pojangkeeper', 'cottoncandy'])) as "새_사람_수",
  (select count(*) = 2 from public.content_npc_cards c where c.npc_id = any (array['pojangkeeper', 'cottoncandy'])) as "카드_수",
  (select count(*) = 2 and bool_and(k.n = 29) from (select count(*) as n from public.content_npc_topics t where t.npc_id = any (array['pojangkeeper', 'cottoncandy']) group by t.npc_id) k) as "화제_스물아홉씩",
  (select count(*) = 2 and bool_and(k.n = 39) from (select count(*) as n from public.content_lines l where l.speaker = any (array['pojangkeeper', 'cottoncandy']) group by l.speaker) k) as "대사_서른아홉씩",
  (select count(*) = 0 from public.content_lines l where l.speaker = any (array['pojangkeeper', 'cottoncandy']) and (position(chr(13) in l.text) > 0 or (l.tag = '') <> (position('?' in l.text) = 0))) as "대사_물음_표시",
  (select count(*) = 2 and bool_and(k.n = 2) from (select count(*) as n from public.content_gift_prefs g join public.content_gift_bundles b on b.id = g.bundle_id where g.npc_id = any (array['pojangkeeper', 'cottoncandy']) group by g.npc_id) k) as "선물_둘씩",
  (select count(*) = 0 from public.content_npc_cards c where c.npc_id = any (array['pojangkeeper', 'cottoncandy']) and position(chr(13) in c.persona || c.speech_style || c.speech_examples || c.special_rules) > 0) as "카드_줄바꿈_깨끗",
  (select count(*) = 0 from public.content_npc_topics t where t.npc_id = any (array['pojangkeeper', 'cottoncandy']) and position(chr(13) in t.text) > 0) as "화제_줄바꿈_깨끗",
  (select count(*) = 42 from public.content_npcs n where n.sort <= 42) and (select count(*) = 42 from public.content_npc_cards c where c.sort <= 42)
    and (select count(*) = 1218 from public.content_npc_topics t where t.sort <= 1218) and (select count(*) = 918 from public.content_lines l where l.sort <= 1702) as "있던_사람_그대로",
  (select count(*) = (select count(distinct sort) from public.content_npcs) from public.content_npcs) as "사람_차례_안_겹침",
  (select bool_and(public.npc_maps(n.id) = n.maps) from public.content_npcs n where n.id = any (array['pojangkeeper', 'cottoncandy'])) as "말_걸_맵",
  not exists (select 1 from public.content_price_rules r where r.npc_id = any (array['pojangkeeper', 'cottoncandy'])) as "할인_없음",
  (select md5(string_agg(r.cells, '' order by r.y)) = '7f52748712540e54dca3b0ff3b403d0c' from public.map_closed_rows r where r.map = 'fairround') as "놀이동산_금지_칸",
  not public.map_block_open('fairround', 4, 10, 0, 'stone') and not public.map_block_open('fairround', 4, 12, 0, 'stone') and public.map_block_open('fairround', 5, 11, 0, 'stone')
    and not public.map_block_open('citymarket', 31, 16, 0, 'stone') as "사람_칸_막힘",
  not exists (select 1 from public.blocks b where b.map in ('fairround', 'citymarket') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as "금지_칸에_블록_없음",
  (select md5(replace(replace(t.text, '- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 포장마차, 시장 안뜰의 그릇 공방', '- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 시장 안뜰의 그릇 공방'), '- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 솜사탕 수레, 관람차 언덕', '- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 관람차 언덕')) = '0a2721c0894c9a9967091a7dc44f12bd' and position('- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 포장마차, 시장 안뜰의 그릇 공방' in t.text) > 0 and position('- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 솜사탕 수레, 관람차 언덕' in t.text) > 0
    from public.content_ai_texts t where t.key = 'world') as "세계_글_두_줄만_바뀜",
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
