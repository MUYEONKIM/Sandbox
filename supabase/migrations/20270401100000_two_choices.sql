-- NPC AI 대화의 선택지를 둘로 줄인다(2026-12-30 사용자 "ai 대화 선택지 2개로 줄이고 … 직접 답하기 버튼을 3번째 선택지로 준다").
-- 수는 서버가 두 무게로 고른다(20261218100000_ai_talk.sql). 이미 셋으로 만들어 둔 턴은 화면이 앞의 둘만 보인다(npcTalk.ts CHOICES).
-- 다시 실행해도 같다.
update public.content_settings set value = 100 where key = 'ai.choice2_weight';
update public.content_settings set value = 0 where key = 'ai.choice3_weight';
