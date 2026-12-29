-- 과수원의 땅 값과 축사의 구역을 넓히는 값(2026-12-30 사용자 "과수원 땅이 너무 싸다. 100만골드가 기본", "축사도 100만골드부터 기본").
-- 처음 받는 땅과 구역은 그대로 그냥 준다. 이미 산 땅과 넓힌 구역은 그대로다. 내놓을 때 돌려받는 것은 산 값의 반이다.
begin;
update public.content_settings s set value=v.price, max_value=100000000
from (values
 ('orchard.lot2',1000000),('orchard.lot3',2000000),('orchard.lot4',3500000),('orchard.lot5',5500000),
 ('ranch.level2',1000000),('ranch.level3',3000000)
) v(key,price)
where s.key=v.key;
commit;
