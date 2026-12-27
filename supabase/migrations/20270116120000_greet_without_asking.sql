-- 첫마디로 묻지 않는다(2026-12-27 사용자 "Npc들이 대화하기를 하지 않았는데도 바로 질문부터 한다"). 20270116110000의 뒤를 잇는다.
--   대화창 전용 인사말(slot always, tag dialog) 가운데 물음으로 끝나는 줄을 쉬게 한다(지우지 않는다. 한 사람에 다섯 줄 넘게 남는다).
--   처음 만날 때와 친해졌을 때의 인사 열넷은 묻지 않는 말로 바꾼다. 관리 화면에서 먼저 고친 줄은 덮지 않는다.
--   [대화하기]를 누른 뒤의 물음(ai.ask_rate)은 그대로다. 플레이어 기록은 건드리지 않는다. 두 번 실행해도 된다.
begin;
update public.content_lines set enabled = false, note = '첫마디 물음 쉼 2026-12-27', updated_at = now()
  where enabled and slot = 'always' and tag = 'dialog' and text ~ '\?\s*$';

update public.content_lines c set text = v.now, updated_at = now()
from (values
  ('lightkeeper.greet', $q$등불을 살피는 중입니다. 바다를 보러 오셨습니까?$q$, $q$등불을 살피는 중입니다. 바다를 보기 좋은 자리입니다.$q$),
  ('teahouse.greet', $q$어서 와요, 손님. 잠시 쉬고 싶은 날인가요?$q$, $q$어서 와요, 손님. 편한 자리에 앉아요.$q$),
  ('explorer.greet', $q$지도에 메모하던 중이에요. 산책 나왔어요?$q$, $q$지도에 메모하던 중이에요. 여기서 만나니 반갑네요.$q$),
  ('stargazer.greet', $q$조용히 하늘을 보고 있었어요. 하늘을 좋아하나요?$q$, $q$조용히 하늘을 보고 있었어요. 곁에서 같이 봐도 좋아요.$q$),
  ('excavator.greet', $q$돌 틈을 살피고 있었습니다. 오래된 돌을 좋아하십니까?$q$, $q$돌 틈을 살피고 있었습니다. 천천히 둘러보십시오.$q$),
  ('windmiller.greet', $q$풍차 소리를 듣고 있었어요. 산책 나오셨어요?$q$, $q$풍차 소리를 듣고 있었어요. 여기는 바람이 좋아요.$q$),
  ('windmiller.regular', $q$자주 오시네요. 풍차 소리도 익숙하시죠?$q$, $q$자주 오시네요. 이제 풍차 소리도 익숙하시겠어요.$q$),
  ('herbalist.greet', $q$바구니를 정리하고 있었지요. 풀 냄새가 진한가요?$q$, $q$바구니를 정리하고 있었지요. 풀 냄새가 조금 진할 거예요.$q$),
  ('kiosk.greet', $q$어서 오십시오. 공원은 둘러보셨습니까?$q$, $q$어서 오십시오. 공원은 천천히 둘러보십시오.$q$),
  ('resident_15.familiar', $q$또 만났네. 오늘은 기분이 어때?$q$, $q$또 만났네. 얼굴 보니까 반갑다.$q$),
  ('resident_17.familiar', $q$또 만났네요. 오늘 하루는 어땠어요?$q$, $q$또 만났네요. 오늘도 반가워요.$q$),
  ('resident_19.greet', $q$안녕하세요! 오늘 기분 어때요?$q$, $q$안녕하세요! 이렇게 만나니까 반가워요!$q$),
  ('resident_19.familiar', $q$또 만났네요! 오늘은 어디까지 가요?$q$, $q$또 만났네요! 오늘은 운이 좋은데요.$q$),
  ('resident_20.familiar', $q$또 뵙네요. 오늘은 어떤 말로 하루를 적으시겠어요?$q$, $q$또 뵙네요. 오늘은 하루가 짧게 느껴져요.$q$),
  ('resident_21.familiar', $q$또 보네요. 오늘은 어떤 하루였어요?$q$, $q$또 보네요. 얼굴 보니 좋네요.$q$)
) as v (id, was, now) where c.id = v.id and c.text = v.was;
commit;

select (select count(*) = 0 from public.content_lines c where c.enabled and c.slot = 'always' and c.tag = 'dialog' and c.text ~ '\?\s*$') as "평소_인사에_물음_없음",
  (select count(*) = 0 from public.content_lines c where c.enabled and c.slot in ('greet', 'familiar', 'regular', 'friend', 'close', 'acquaint') and c.text ~ '\?\s*$') as "첫인사에_물음_없음",
  (select min(q.n) >= 5 from (select count(*) as n from public.content_lines c where c.enabled and c.slot = 'always' group by c.speaker) q) as "남은_인사_다섯_넘음";
