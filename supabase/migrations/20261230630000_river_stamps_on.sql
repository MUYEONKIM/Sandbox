-- 강변의 도장 둘(유람선, 강 낚시)을 켠다(2026-12-25). 20261230620000_city_stamps_play.sql이 꺼 둔 채로 넣은 줄이고, 강변 맵 셋과 함께 배포한다.
-- 표와 함수, 다른 도장의 줄은 바꾸지 않는다. 플레이어의 기록은 건드리지 않는다.
-- 배포 순서: 20261230510000, 20261230620000 → 이 파일 → 화면 배포. 다시 실행해도 된다.
-- 되돌리기: update public.city_stamps set enabled = false where id in ('river-boat', 'river-fish');
-- 확인: 맨 아래 select의 두 칸이 모두 true여야 한다.
begin;
set local lock_timeout = '5s';
update public.city_stamps set enabled = true where id in ('river-boat', 'river-fish') and not enabled;
commit;
select
  (select count(*) = 2 and bool_and(enabled) from public.city_stamps where id in ('river-boat', 'river-fish')) as river_two_on,
  exists (select 1 from public.fish_spots where map = 'riverbridge' and enabled) as river_fishing_in;
