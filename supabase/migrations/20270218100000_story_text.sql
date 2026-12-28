-- 옷과 소지품에 맞춘 대사와 지문. 선택의 기억과 읽은 기록은 그대로 둔다.
do $story$
declare
  r record;
begin
  for r in select * from (values
  ('lamplighter.1', '{10,지문}', '(장대가 이쪽으로 기울어진다. 끝에 작은 불이 붙어 있다.)', '(장대가 이쪽으로 기울어진다. 끝에 은빛 등이 매달려 있다.)'),
  ('lamplighter.1', '{16,지문}', '(여울이 비옷 안쪽에서 초대장을 꺼낸다. 이상하게 하나도 젖지 않았다.)', '(여울이 긴 소매 안쪽에서 초대장을 꺼낸다. 이상하게 하나도 젖지 않았다.)'),
  ('watcher.1', '{2,지문}', '(붉은 망토를 두른 사람이 바위에서 뛰어내린다.)', '(깃 망토를 두른 사람이 바위에서 뛰어내린다.)'),
  ('rosekeeper.1', '{2,지문}', '(노란 비옷을 입은 사람이 뛰어온다. 오다가 한 번 넘어진다.)', '(노란 망토를 두른 사람이 뛰어온다. 오다가 한 번 넘어진다.)'),
  ('rosekeeper.1', '{14,지문}', '(비옷 주머니에서 꽃잎이 한 움큼 쏟아진다. 그 사이에 초대장이 있다.)', '(망토 안쪽에서 꽃잎이 한 움큼 쏟아진다. 그 사이에 초대장이 있다.)'),
  ('letterdiver.1', '{4,고르기,1,글}', '허리의 병이 다 편지예요?', '가진 병이 다 편지예요?'),
  ('eggkeeper.1', '{1,지문}', '(검은 갑옷을 입은 사람이 용과 우리 사이에 선다. 어깨에서 새끼 용이 하품을 한다.)', '(검은 갑옷을 입은 사람이 용과 우리 사이에 선다. 품에는 푸른 알이 있고, 어깨에서 새끼 용이 하품을 한다.)'),
  ('darktown.2', '{1,지문}', '(상아빛 외투를 입은 사람이 책을 안고 걷는다. 이쪽이 멈추면 저쪽도 멈춘다.)', '(상아빛 망토를 두른 사람이 책을 안고 걷는다. 이쪽이 멈추면 저쪽도 멈춘다.)'),
  ('castle.3', '{7,지문}', '(상아빛 외투를 입은 사람이 그의 곁에 앉는다. 책 사이에서 끝이 그을린 종이 한 장을 꺼낸다.)', '(상아빛 망토를 두른 사람이 그의 곁에 앉는다. 책 사이에서 끝이 그을린 종이 한 장을 꺼낸다.)'),
  ('home.3', '{0,지문}', '(광장 한쪽에서 흙을 파는 소리가 난다. 노란 비옷이 보인다.)', '(광장 한쪽에서 흙을 파는 소리가 난다. 노란 망토가 보인다.)')
  ) as d(id, path, old_text, new_text) loop
    update public.content_story_scenes t set script = jsonb_set(t.script, r.path::text[], to_jsonb(r.new_text), false)
      where t.id = r.id and (t.script #>> r.path::text[]) = r.old_text;
    if not found and not exists (select 1 from public.content_story_scenes t
      where t.id = r.id and (t.script #>> r.path::text[]) = r.new_text) then
      raise exception 'Unexpected text in content_story_scenes at %', r.id;
    end if;
  end loop;
  for r in select * from (values
  ('trapper', 2, '{2,지문}', '(낡은 장갑을 벗는다. 손등에 작은 흉터가 많다. 그가 얼른 손을 뒤로 감춘다.)', '(쇠장갑과 낡은 가죽 장갑을 벗는다. 손등에 작은 흉터가 많다. 그가 얼른 손을 뒤로 감춘다.)'),
  ('trapper', 4, '{3,글}', '봐요. 초록 장갑이에요. 쉬는 날이 생겼어요.', '초록 장갑 가져왔어요. 쉬는 날이 생겼어요.'),
  ('trapper', 4, '{5,지문}', '(그가 허리의 유리병을 푼다. 푸른빛이 물에 어린다.)', '(그가 망토 안쪽에서 유리병을 꺼낸다. 푸른빛이 물에 어린다.)'),
  ('lamplighter', 1, '{8,고르기,0,글}', '주머니에 넣어요.', '소매에 넣어요.'),
  ('lamplighter', 1, '{8,고르기,0,답,0,글}', '아. 되네. 주머니가 이런 데 쓰는 거구나.', '아. 되네. 소매가 이런 데 쓰는 거구나.'),
  ('lamplighter', 2, '{3,지문}', '(난로 앞에 앉는다. 비옷에서 김이 오른다. 흰 머리끝이 천천히 마른다.)', '(난로 앞에 앉는다. 겹겹의 옷자락에서 김이 오른다. 흰 머리끝이 천천히 마른다.)'),
  ('lamplighter', 4, '{3,지문}', '(옷자락을 본다. 비옷이 다 말라 있다.)', '(옷자락을 본다. 끝까지 다 말라 있다.)'),
  ('lamplighter', 4, '{6,글}', '봐요, 손은 주머니에 넣고 왔어요. 떨리는 거 안 보이게. 말해 버렸네.', '봐요, 손은 소매에 넣고 왔어요. 떨리는 거 안 보이게. 말해 버렸네.'),
  ('watcher', 2, '{0,지문}', '(약속보다 늦었다. 비까지 온다. 광장 시계 아래 붉은 망토가 서 있다.)', '(약속보다 늦었다. 비까지 온다. 광장 시계 아래 깃 망토가 서 있다.)'),
  ('rosekeeper', 1, '{0,지문}', '(아침 농장. 노란 비옷이 밭이랑에 엎드려 있다.)', '(아침 농장. 노란 망토가 밭이랑에 엎드려 있다.)'),
  ('rosekeeper', 1, '{2,고르기,0,답,0,글}', '몰라요! 노란색이에요! 제 비옷이랑 똑같아요!', '몰라요! 노란색이에요! 제 망토랑 똑같아요!'),
  ('rosekeeper', 1, '{6,지문}', '(그가 주머니에서 시든 꽃잎을 꺼내 노란 꽃 옆에 살며시 놓는다.)', '(그가 망토 안쪽에서 시든 꽃잎을 꺼내 노란 꽃 옆에 살며시 놓는다.)'),
  ('rosekeeper', 1, '{8,고르기,0,글}', '주머니가 무겁겠어요.', '망토가 무겁겠어요.'),
  ('rosekeeper', 3, '{0,지문}', '(밤 언덕. 비옷이 웬일로 뛰지 않고 앉아 있다.)', '(밤 언덕. 노란 망토가 웬일로 뛰지 않고 앉아 있다.)'),
  ('cavepainter', 2, '{7,지문}', '(목에 건 물감통이 비었다. 붉은색을 거의 다 썼다.)', '(허리에 찬 물감통이 비었다. 붉은색을 거의 다 썼다.)'),
  ('letterdiver', 3, '{0,지문}', '(밤 호숫가. 허리의 병을 하나씩 풀어 나란히 세워 놓는다. 달빛이 병마다 하나씩 들어 있다.)', '(밤 호숫가. 자루에서 병을 하나씩 꺼내 나란히 세워 놓는다. 달빛이 병마다 하나씩 들어 있다.)'),
  ('eggkeeper', 2, '{3,지문}', '(알 지키는 자 미르가 바위 아래로 내려가 두 팔을 벌린다. 새끼 용이 낑낑거린다.)', '(알 지키는 자 미르가 알을 풀밭에 내려놓고 바위 아래로 내려가 두 팔을 벌린다. 새끼 용이 낑낑거린다.)'),
  ('gatekeeper', 3, '{7,지문}', '(그가 열쇠 꾸러미를 만지작거린다. 소리가 나지 않게 쥔다.)', '(그가 떠 있는 열쇠 하나를 만지작거린다. 소리가 나지 않게 쥔다.)'),
  ('gatekeeper', 4, '{0,지문}', '(밤의 광장. 문 여는 자 벼리가 열쇠 꾸러미 없이 서 있다. 늘 나던 소리가 나지 않는다.)', '(밤의 광장. 문 여는 자 벼리가 열쇠 없이 서 있다. 늘 나던 소리가 나지 않는다.)')
  ) as d(npc_id, seq, path, old_text, new_text) loop
    update public.content_heart_scenes t set script = jsonb_set(t.script, r.path::text[], to_jsonb(r.new_text), false)
      where t.npc_id = r.npc_id and t.seq = r.seq and (t.script #>> r.path::text[]) = r.old_text;
    if not found and not exists (select 1 from public.content_heart_scenes t
      where t.npc_id = r.npc_id and t.seq = r.seq and (t.script #>> r.path::text[]) = r.new_text) then
      raise exception 'Unexpected text in content_heart_scenes at %', r.npc_id;
    end if;
  end loop;
  for r in select * from (values
  ('trapper', 3, '유리병이 허리에 없으니까 밤 숲이 조금 어두워요. 그런데 덜 무서워요. 그 빛이 지금 어디 있는지 알아서 그런가 봐요. 오늘도 다친 애 없이 돌아왔어요. 도담 드림.', '유리병이 품에 없으니까 밤 숲이 조금 어두워요. 그런데 덜 무서워요. 그 빛이 지금 어디 있는지 알아서 그런가 봐요. 오늘도 다친 애 없이 돌아왔어요. 도담 드림.'),
  ('rosekeeper', 3, '농장에 핀 그 노란 꽃이요, 이름이 민들레래요! 어제 알았어요. 이름을 부르면서 보니까 더 예뻤어요. 제 비옷이랑 나란히 세워 놓고 한참 봤어요. 라온 드림!', '농장에 핀 그 노란 꽃이요, 이름이 민들레래요! 어제 알았어요. 이름을 부르면서 보니까 더 예뻤어요. 제 망토랑 나란히 두고 한참 봤어요. 라온 드림!')
  ) as d(npc_id, seq, old_text, new_text) loop
    update public.content_heart_letters t set body = r.new_text
      where t.npc_id = r.npc_id and t.seq = r.seq and t.body = r.old_text;
    if not found and not exists (select 1 from public.content_heart_letters t
      where t.npc_id = r.npc_id and t.seq = r.seq and t.body = r.new_text) then
      raise exception 'Unexpected text in content_heart_letters at %', r.npc_id;
    end if;
  end loop;
end;
$story$;

-- 쉼터에서 말을 건 동료의 첫 대화와 다시 말을 걸었을 때의 한마디.
insert into public.content_trip_tales (id, who, seq, hearts, after_lord, region, say, replies, story) values
  ('shepherd.1', 'shepherd', 1, 0, true, 'plain', '저 양 좀 봐요. 아까부터 내 휘파람을 따라 해요. 누가 더 잘 부나 들어 볼래요?', '[{"t":"양이요!","a":"앗, 아직 안 불었는데! 한 번만 더 들어 봐요.","mood":"smile"},{"t":"둘이 같이 불어 봐요.","a":"그럼 박자는 그쪽이 맞춰 줘요. 자, 하나, 둘!","mood":"fond"}]', true),
  ('trapper.1', 'trapper', 1, 0, true, 'forest', '이 장갑에 구멍이 났어요. 꿰매려고 보니까 안에 누가 자고 있네요.', '[{"t":"살짝 들여다봐도 돼요?","a":"손톱만 하죠? 들쥐도 이렇게 작을 때가 있네요.","mood":"smile"},{"t":"제 장갑 빌려 드릴게요.","a":"한 짝만요. 남은 한 짝은 같이 끼게요.","mood":"fond"}]', true),
  ('lamplighter.1', 'lamplighter', 1, 0, true, 'marsh', '불을 낮추면 저 너머에 작은 등이 보여요. 어제는 셋이었는데 오늘은 몇 개일까요?', '[{"t":"넷이네요.","a":"하나 늘었네요. 저쪽도 오늘 누가 놀러 왔나 봐요.","mood":"smile"},{"t":"하나는 여기로 오는데요?","a":"그래요? 그럼 조금만 붙어 앉아요. 자리 하나 비워 주게.","mood":"fond"}]', true),
  ('watcher.1', 'watcher', 1, 0, true, 'cliff', '딱 한 모금 남았네요. 차가 식기 전에 누가 먼저 마시나 내기할까요?', '[{"t":"벌써 마셨는데요.","a":"이야, 빠르시네. 제가 질 줄 알고 한 주전자 더 끓였죠.","mood":"smile"},{"t":"한결 씨 차례예요.","a":"이상하네. 양보받는 건 셈에 안 넣었는데. 한 잔 더 같이 하시죠.","mood":"fond"}]', true),
  ('mirrorkeeper.1', 'mirrorkeeper', 1, 0, true, 'prism', '가만있어 봐요. 옷깃이 반듯하네요. 오늘은 혼자 했어요?', '[{"t":"세 번 만에 됐어요.","a":"세 번이면 빠른 거예요. …저는 다섯 번 걸렸어요.","mood":"smile"},{"t":"윤슬 씨 옷깃도 봐 드릴까요?","a":"흰 장갑부터 껴요. 여기, 당신 손에 맞는 거예요.","mood":"fond"}]', true),
  ('rosekeeper.1', 'rosekeeper', 1, 0, true, 'cloud', '꽃잎을 책에 끼웠더니 책이 안 닫혀요! 한 장만 골라 줄래요?', '[{"t":"이 구불구불한 거요.","a":"그거 제일 멀리 날아간 거예요. 잡느라 언덕을 세 번이나 돌았어요!","mood":"smile"},{"t":"책을 한 권 더 가져올게요.","a":"그럼 두 번째 책은 같이 채워요! 첫 장은 비워 둘게요.","mood":"fond"}]', true),
  ('ringsmith.1', 'ringsmith', 1, 0, true, 'star', '이 렌치 좀 잡아 줘요. 잠깐 눈 좀… 얼마나 지났어요?', '[{"t":"눈 깜짝할 사이요.","a":"아, 잘 잤다. …이게 왜 아직도 안 조여져 있지?","mood":"smile"},{"t":"조금 더 자요. 제가 들고 있을게요.","a":"그럼 딱 다섯 분만. 저, 렌치 안 놓고 있어 줄 거죠?","mood":"fond"}]', true),
  ('duneguide.1', 'duneguide', 1, 0, true, 'bone', '오늘은 하나만 묻겠습니다. 물이 끓는 소리는 무엇을 닮았습니까?', '[{"t":"멀리서 오는 비요.","a":"그렇군요. 비가 이 작은 주전자까지 오느라 오래 걸렸습니다.","mood":"smile"},{"t":"두 사람이 소곤대는 소리요.","a":"그럼 잠시 귀를 기울입시다. 우리 이야기를 할지도 모르겠습니다.","mood":"fond"}]', true),
  ('cavepainter.1', 'cavepainter', 1, 0, true, 'cave', '방금 네 그림자가 나보다 먼저 손을 흔들었어. 다시 해 볼래?', '[{"t":"이렇게?","a":"잠깐, 그 손 그대로! 여기 숯으로 손가락 하나만 더 그리면 돼.","mood":"smile"},{"t":"네 그림자랑 인사했나 봐.","a":"그러네. 우리도 할까? 안녕, 오늘 처음 본 것처럼.","mood":"fond"}]', true),
  ('letterdiver.1', 'letterdiver', 1, 0, true, 'abyss', '병에 넣을 종이가 딱 한 줄 남았대요. 아, 제 얘기는 아니고요. 뭐라고 쓸까요?', '[{"t":"추신은 다음 병에.","a":"어머, 그러면 답장 오기 전에 한 병 더 보내도 되겠네요!","mood":"smile"},{"t":"보고 싶어요.","a":"…그 네 글자면 되네요. 잠깐 저쪽 좀 보고 계실래요?","mood":"fond"}]', true),
  ('eggkeeper.1', 'eggkeeper', 1, 0, true, 'dragon', '얘가 눈을 감고도 내 손을 따라온다. 뭘 쥐었는지 알겠나?', '[{"t":"과자 한 조각?","a":"맞다. 이 반쪽은 네 거다. 빨리 먹어라. 눈 뜬다.","mood":"smile"},{"t":"빈손 같은데.","a":"벌써 먹었군. 너 줄 것도 있었는데. …다음엔 너부터 주겠다.","mood":"fond"}]', true),
  ('glassblower.1', 'glassblower', 1, 0, true, 'volcano', '하하! 이 유리에 입김을 불어 봐요. 뭐가 보입니까?', '[{"t":"웃는 얼굴이요.","a":"제 얼굴이 비쳤군요! 그 옆에 조그만 게 제가 그린 겁니다.","mood":"smile"},{"t":"작은 별이 둘이네요.","a":"잘 보셨네요. 둘이 나란히 있는 게 좋아서 하나 더 새겼어요.","mood":"fond"}]', true),
  ('gatekeeper.1', 'gatekeeper', 1, 0, true, 'hell', '문이 없는 곳에선 문지기가 뭘 하는지 아세요?', '[{"t":"쉬겠죠?","a":"맞아요. 아주 잘하고 있어요, 지금.","mood":"smile"},{"t":"옆자리를 지켜 주나요?","a":"들켰네요. 비워 두느라 꽤 애썼어요. 앉으세요.","mood":"fond"}]', true),
  ('namekeeper.1', 'namekeeper', 1, 0, true, 'castle', '책갈피를 두 장 만들었어요. 한 장은 어디에 끼울까요?', '[{"t":"좋아하는 구절에 끼워요.","a":"그러면 자꾸 옮겨야겠어요. 한 장만 더 읽어 볼게요.","mood":"smile"},{"t":"제가 읽어 드릴 차례예요.","a":"저한테 읽어 주시게요? …그럼 여기요. 오늘은 첫 장부터요.","mood":"fond"}]', true)
on conflict (id) do nothing;
insert into public.content_trip_lines (id, who, slot, text, region) values
  ('shepherd.again', 'shepherd', 'again', '쉿. 저 녀석, 자면서도 휘파람을 불어요.', 'plain'),
  ('trapper.again', 'trapper', 'again', '아직 자요. 이 손은 좀 이따 쓸게요.', 'plain'),
  ('lamplighter.again', 'lamplighter', 'again', '우리 등도 저쪽에서 잘 보이겠죠.', 'plain'),
  ('watcher.again', 'watcher', 'again', '이번엔 모래시계를 눕혀 뒀어요. 천천히 마셔요.', 'plain'),
  ('mirrorkeeper.again', 'mirrorkeeper', 'again', '오늘은 손댈 데가 없네요. 참 잘했어요.', 'plain'),
  ('rosekeeper.again', 'rosekeeper', 'again', '이 책 좀 누르고 있어야겠어요. 무릎이 온통 꽃 냄새예요!', 'plain'),
  ('ringsmith.again', 'ringsmith', 'again', '렌치 자국이 손에 다 남았네. 이리 줘요, 이제.', 'plain'),
  ('duneguide.again', 'duneguide', 'again', '물은 아직 따뜻합니다. 잔을 이쪽으로 주십시오.', 'plain'),
  ('cavepainter.again', 'cavepainter', 'again', '손에 숯 묻었다. 나랑 똑같아.', 'plain'),
  ('letterdiver.again', 'letterdiver', 'again', '다 썼어요. 아, 다 썼대요.', 'plain'),
  ('eggkeeper.again', 'eggkeeper', 'again', '이제야 잔다. 부스러기까지 다 먹었다.', 'plain'),
  ('glassblower.again', 'glassblower', 'again', '식은 것만 만져요. 이건 괜찮아요.', 'plain'),
  ('gatekeeper.again', 'gatekeeper', 'again', '바람이 드네요. 닫을 문이 없으니 이쪽으로 오세요.', 'plain'),
  ('namekeeper.again', 'namekeeper', 'again', '읽던 데는 제가 잘 표시해 뒀어요.', 'plain')
on conflict (id) do nothing;
