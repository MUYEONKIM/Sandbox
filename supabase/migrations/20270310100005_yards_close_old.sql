-- 목장과 과수원의 옛 화면이 부르던 함수를 닫는다. 새 판이 올라가는 동안 열려 있던 옛 화면이
-- 새 규칙의 자료에 옛 셈으로 거두거나 베거나 파는 일을 막는다. 함수와 자료는 지우지 않는다.
begin;
set local lock_timeout='3s';
revoke execute on function
  public.ranch_action(uuid,text,jsonb), public.ranch_state(int), public.ranch_pasture(),
  public.orchard_action(uuid,text,jsonb), public.orchard_state(uuid[]), public.sell_goods(text,text)
  from public, anon, authenticated;
commit;
