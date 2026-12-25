-- 광산: 한 층의 광맥 수를 8~12에서 6~9로 줄인다(2026-12-25). 네 층을 다 캐면 기획의 10분 수입(9,800 / 13,400 / 17,900G)과 거의 같아진다. 광석 값은 그대로다.
-- 관리 화면에서 이미 고친 구간(8~12가 아닌 줄)은 건드리지 않는다. 두 번 실행해도 같다. 20270102100000 뒤에 실행한다(그 파일을 다시 실행해도 이 값은 돌아가지 않는다).
-- 지금 하고 있는 판의 층은 그대로이고, 새로 만드는 층부터 바뀐다.
-- 되돌리기: update public.mine_bands set veins_min = 8, veins_max = 12 where veins_min = 6 and veins_max = 9;
-- 확인(읽기만 함). 관리 화면에서 고친 구간이 있으면 "광맥_여섯에서_아홉"은 거짓이 맞다:
-- select
--   (select count(*) = 3 from public.mine_bands) as "구간_셋",
--   (select count(*) = 0 from public.mine_bands where veins_min = 8 and veins_max = 12) as "옛_광맥_수_없음",
--   (select bool_and(veins_min = 6 and veins_max = 9) from public.mine_bands) as "광맥_여섯에서_아홉",
--   (select bool_and(price > 0) and count(*) filter (where (id, price) in (('coal', 90), ('tin', 170), ('copper', 200), ('iron', 250), ('crystal', 1500))) = 5 from public.mine_ores) as "광석_값_그대로";

begin;
set local lock_timeout = '5s';

update public.mine_bands set veins_min = 6, veins_max = 9 where veins_min = 8 and veins_max = 12;

select
  (select count(*) = 3 from public.mine_bands) as "구간_셋",
  (select count(*) = 0 from public.mine_bands where veins_min = 8 and veins_max = 12) as "옛_광맥_수_없음",
  (select bool_and(veins_min = 6 and veins_max = 9) from public.mine_bands) as "광맥_여섯에서_아홉",
  (select bool_and(price > 0) and count(*) filter (where (id, price) in (('coal', 90), ('tin', 170), ('copper', 200), ('iron', 250), ('crystal', 1500))) = 5 from public.mine_ores) as "광석_값_그대로";

commit;
