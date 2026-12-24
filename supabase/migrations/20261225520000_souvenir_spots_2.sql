-- 새 언덕 맵 다섯 곳에 기념품이 놓이는 자리 12곳씩, 60줄(2026-12-24).
-- ⚠ 실행 순서: 20261225300000과 20261225400000(새 맵의 금지 칸), 20261225500000과 20261225510000(새 맵의 기념품) 다음에 이 파일.
--   자리를 금지 칸과 견주어 '1'(길 끝, 다리, 계단, 물, 막힌 칸)이거나 금지 칸 줄이 없으면 오류를 내고 아무것도 바꾸지 않는다.
-- 앞의 자리 228줄은 건드리지 않는다. 다시 실행해도 된다(관리 화면에서 끈 자리는 꺼진 채로 둔다). 되돌리기: souvenir-rollback-4.sql.
--
-- 확인 쿼리(읽기만, 다섯 칸 모두 true. 파일을 실행하면 맨 아래에서도 같은 결과가 나온다):
--   select
--     (select count(*) = 60 from public.content_souvenir_spots s join (values
--     ('worldtree', 1, 38), ('worldtree', 17, 27), ('worldtree', 17, 53), ('worldtree', 32, 38), ('worldtree', 34, 4), ('worldtree', 36, 61), ('worldtree', 41, 35), ('worldtree', 50, 79), ('worldtree', 53, 10), ('worldtree', 55, 60), ('worldtree', 64, 32), ('worldtree', 80, 49),
--     ('oldcastle', 1, 46), ('oldcastle', 7, 24), ('oldcastle', 13, 1), ('oldcastle', 24, 82), ('oldcastle', 30, 30), ('oldcastle', 39, 21), ('oldcastle', 50, 61), ('oldcastle', 59, 2), ('oldcastle', 59, 82), ('oldcastle', 71, 42), ('oldcastle', 79, 70), ('oldcastle', 83, 16),
--     ('crystal', 3, 37), ('crystal', 6, 17), ('crystal', 8, 57), ('crystal', 24, 68), ('crystal', 26, 37), ('crystal', 28, 1), ('crystal', 34, 47), ('crystal', 47, 20), ('crystal', 52, 68), ('crystal', 53, 49), ('crystal', 69, 12), ('crystal', 73, 47),
--     ('mistpeak', 6, 20), ('mistpeak', 10, 24), ('mistpeak', 10, 32), ('mistpeak', 19, 19), ('mistpeak', 21, 8), ('mistpeak', 27, 41), ('mistpeak', 28, 29), ('mistpeak', 29, 34), ('mistpeak', 44, 7), ('mistpeak', 44, 32), ('mistpeak', 47, 11), ('mistpeak', 53, 8),
--     ('bonevale', 2, 12), ('bonevale', 2, 27), ('bonevale', 4, 49), ('bonevale', 12, 38), ('bonevale', 13, 3), ('bonevale', 23, 19), ('bonevale', 25, 40), ('bonevale', 25, 49), ('bonevale', 31, 1), ('bonevale', 43, 54), ('bonevale', 46, 9), ('bonevale', 49, 34)
--     ) v (map, x, y) using (map, x, y) where s.enabled) as "새_자리_60",
--     (select count(*) = 5 and min(n) >= 12 from (select s.map, count(*) as n from public.content_souvenir_spots s where s.map = any (array['worldtree', 'oldcastle', 'crystal', 'mistpeak', 'bonevale']) group by s.map) k) as "맵마다_12",
--     (select count(*) >= 228 and count(distinct s.map) >= 19 from public.content_souvenir_spots s where s.map <> all (array['worldtree', 'oldcastle', 'crystal', 'mistpeak', 'bonevale'])) as "앞의_자리_228",
--     not exists (select 1 from public.content_souvenir_spots s where not exists (select 1 from public.content_souvenirs c where c.map = s.map)) as "자리마다_종류_있음",
--     not exists (select 1 from public.content_souvenir_spots s left join public.map_closed_rows r on r.map = s.map and r.y = s.y
--       where s.enabled and coalesce(substr(r.cells, s.x + 1, 1), '1') <> '0') as "자리_빈_땅";
begin;
set local lock_timeout = '5s';

insert into public.content_souvenir_spots (map, x, y) values
  ('worldtree', 1, 38), ('worldtree', 17, 27), ('worldtree', 17, 53), ('worldtree', 32, 38), ('worldtree', 34, 4), ('worldtree', 36, 61), ('worldtree', 41, 35), ('worldtree', 50, 79), ('worldtree', 53, 10), ('worldtree', 55, 60), ('worldtree', 64, 32), ('worldtree', 80, 49),
  ('oldcastle', 1, 46), ('oldcastle', 7, 24), ('oldcastle', 13, 1), ('oldcastle', 24, 82), ('oldcastle', 30, 30), ('oldcastle', 39, 21), ('oldcastle', 50, 61), ('oldcastle', 59, 2), ('oldcastle', 59, 82), ('oldcastle', 71, 42), ('oldcastle', 79, 70), ('oldcastle', 83, 16),
  ('crystal', 3, 37), ('crystal', 6, 17), ('crystal', 8, 57), ('crystal', 24, 68), ('crystal', 26, 37), ('crystal', 28, 1), ('crystal', 34, 47), ('crystal', 47, 20), ('crystal', 52, 68), ('crystal', 53, 49), ('crystal', 69, 12), ('crystal', 73, 47),
  ('mistpeak', 6, 20), ('mistpeak', 10, 24), ('mistpeak', 10, 32), ('mistpeak', 19, 19), ('mistpeak', 21, 8), ('mistpeak', 27, 41), ('mistpeak', 28, 29), ('mistpeak', 29, 34), ('mistpeak', 44, 7), ('mistpeak', 44, 32), ('mistpeak', 47, 11), ('mistpeak', 53, 8),
  ('bonevale', 2, 12), ('bonevale', 2, 27), ('bonevale', 4, 49), ('bonevale', 12, 38), ('bonevale', 13, 3), ('bonevale', 23, 19), ('bonevale', 25, 40), ('bonevale', 25, 49), ('bonevale', 31, 1), ('bonevale', 43, 54), ('bonevale', 46, 9), ('bonevale', 49, 34)
on conflict (map, x, y) do nothing;

do $$
begin
  if exists (select 1 from public.content_souvenir_spots s left join public.map_closed_rows r on r.map = s.map and r.y = s.y
    where s.map = any (array['worldtree', 'oldcastle', 'crystal', 'mistpeak', 'bonevale']) and s.enabled and coalesce(substr(r.cells, s.x + 1, 1), '1') <> '0') then
    raise exception '새 맵의 금지 칸(20261225300000, 20261225400000)을 먼저 실행해 주세요';
  end if;
end $$;

commit;

select
  (select count(*) = 60 from public.content_souvenir_spots s join (values
  ('worldtree', 1, 38), ('worldtree', 17, 27), ('worldtree', 17, 53), ('worldtree', 32, 38), ('worldtree', 34, 4), ('worldtree', 36, 61), ('worldtree', 41, 35), ('worldtree', 50, 79), ('worldtree', 53, 10), ('worldtree', 55, 60), ('worldtree', 64, 32), ('worldtree', 80, 49),
  ('oldcastle', 1, 46), ('oldcastle', 7, 24), ('oldcastle', 13, 1), ('oldcastle', 24, 82), ('oldcastle', 30, 30), ('oldcastle', 39, 21), ('oldcastle', 50, 61), ('oldcastle', 59, 2), ('oldcastle', 59, 82), ('oldcastle', 71, 42), ('oldcastle', 79, 70), ('oldcastle', 83, 16),
  ('crystal', 3, 37), ('crystal', 6, 17), ('crystal', 8, 57), ('crystal', 24, 68), ('crystal', 26, 37), ('crystal', 28, 1), ('crystal', 34, 47), ('crystal', 47, 20), ('crystal', 52, 68), ('crystal', 53, 49), ('crystal', 69, 12), ('crystal', 73, 47),
  ('mistpeak', 6, 20), ('mistpeak', 10, 24), ('mistpeak', 10, 32), ('mistpeak', 19, 19), ('mistpeak', 21, 8), ('mistpeak', 27, 41), ('mistpeak', 28, 29), ('mistpeak', 29, 34), ('mistpeak', 44, 7), ('mistpeak', 44, 32), ('mistpeak', 47, 11), ('mistpeak', 53, 8),
  ('bonevale', 2, 12), ('bonevale', 2, 27), ('bonevale', 4, 49), ('bonevale', 12, 38), ('bonevale', 13, 3), ('bonevale', 23, 19), ('bonevale', 25, 40), ('bonevale', 25, 49), ('bonevale', 31, 1), ('bonevale', 43, 54), ('bonevale', 46, 9), ('bonevale', 49, 34)
  ) v (map, x, y) using (map, x, y) where s.enabled) as "새_자리_60",
  (select count(*) = 5 and min(n) >= 12 from (select s.map, count(*) as n from public.content_souvenir_spots s where s.map = any (array['worldtree', 'oldcastle', 'crystal', 'mistpeak', 'bonevale']) group by s.map) k) as "맵마다_12",
  (select count(*) >= 228 and count(distinct s.map) >= 19 from public.content_souvenir_spots s where s.map <> all (array['worldtree', 'oldcastle', 'crystal', 'mistpeak', 'bonevale'])) as "앞의_자리_228",
  not exists (select 1 from public.content_souvenir_spots s where not exists (select 1 from public.content_souvenirs c where c.map = s.map)) as "자리마다_종류_있음",
  not exists (select 1 from public.content_souvenir_spots s left join public.map_closed_rows r on r.map = s.map and r.y = s.y
    where s.enabled and coalesce(substr(r.cells, s.x + 1, 1), '1') <> '0') as "자리_빈_땅";
