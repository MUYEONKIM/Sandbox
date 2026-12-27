-- 대화창을 열자마자 NPC가 묻지 않는다(2026-12-27 사용자 "Npc들이 대화하기를 하지 않았는데도 바로 질문부터 한다").
--   첫마디로 묻는 비율 ask.open_rate를 0으로. 묻는 말(content_npc_asks)과 답한 기록은 그대로 둔다.
--   [대화하기]를 누른 뒤의 물음은 ai.ask_rate를 따르고 바꾸지 않는다. 다시 켜려면 이 값을 35로. 두 번 실행해도 된다.
begin;
update public.content_settings set value = 0, updated_at = now() where key = 'ask.open_rate' and value <> 0;
commit;

select (select s.value = 0 and s.enabled from public.content_settings s where s.key = 'ask.open_rate') as "첫마디로_묻지_않음",
  (select s.value > 0 and s.enabled from public.content_settings s where s.key = 'ai.ask_rate') as "대화하기_뒤에는_물음";
