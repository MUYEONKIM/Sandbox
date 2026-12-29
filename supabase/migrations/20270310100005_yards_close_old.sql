-- 목장과 과수원의 옛 화면이 부르던 함수를 닫는다. 새 판이 올라가는 동안 열려 있던 옛 화면이
-- 새 규칙의 자료에 옛 셈으로 거두거나 베거나 파는 일을 막는다. 함수와 자료는 지우지 않는다.
-- 20270310100000_yards가 먼저 닫는다. 그 순간에 걸쳐 있던 요청이 옛 여물통에 부은 사료를 여기서 마저 옮긴다.
begin;
set local lock_timeout='3s';
revoke execute on function
  public.ranch_action(uuid,text,jsonb), public.ranch_state(int), public.ranch_pasture(),
  public.orchard_action(uuid,text,jsonb), public.orchard_state(uuid[]), public.sell_goods(text,text)
  from public, anon, authenticated;
update public.ranch_barns set feed=feed+fodder,fodder=0 where fodder>0;
commit;
