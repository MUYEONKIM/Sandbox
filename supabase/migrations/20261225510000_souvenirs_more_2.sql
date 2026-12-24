-- 기념품 더하기 둘째(2026-12-24): 새 언덕 맵 두 곳의 기념품 6가지와 선물 묶음 6줄. 20261225500000_souvenirs_more.sql 다음에 실행한다.
-- 놓이는 자리는 넣지 않는다(맵의 땅이 정해진 뒤 다른 파일로). 자리가 없는 동안에는 나오지 않는다. 다시 실행해도 된다. 되돌리기: souvenir-rollback-3.sql.
--
-- 확인 쿼리(읽기만, 세 칸 모두 true. 파일을 실행하면 맨 아래에서도 같은 결과가 나온다):
--   select
--     (select count(*) = 6 from public.content_souvenirs s where s.id = any (array['half_geode', 'miner_lamp', 'crystal_fork', 'fern_fossil', 'dig_brush', 'fang_charm'])) as "새_종류",
--     not exists (select 1 from public.content_souvenirs s where s.enabled group by s.map having count(*) filter (where s.rare) = 0 or count(*) filter (where not s.rare) = 0) as "맵마다_흔한것_드문것",
--     (select count(*) = 6 from public.content_gift_bundles g join public.content_souvenirs s on s.id = g.item where g.item_kind = 'souvenir' and s.id = any (array['half_geode', 'miner_lamp', 'crystal_fork', 'fern_fossil', 'dig_brush', 'fang_charm'])) as "새_선물";
begin;
set local lock_timeout = '5s';

insert into public.content_souvenirs (id, map, name, note, rare, sort) values
  ('half_geode', 'crystal', '반쪽 자수정 돌', '속에 보랏빛 수정이 박힌 돌이다.', false, 67),
  ('miner_lamp', 'crystal', '광부의 등', '놋쇠로 만든 네모난 등이다.', false, 68),
  ('crystal_fork', 'crystal', '수정 소리굽쇠', '은 손잡이가 달린 보랏빛 소리굽쇠다.', true, 69),
  ('fern_fossil', 'bonevale', '고사리 화석', '고사리 자국이 남은 납작한 돌이다.', false, 70),
  ('dig_brush', 'bonevale', '발굴 솔', '흙을 털어 내는 짧은 솔이다.', false, 71),
  ('fang_charm', 'bonevale', '송곳니 목걸이', '가죽끈을 단 오래된 큰 이빨이다.', true, 72)
on conflict (id) do nothing;

insert into public.content_gift_bundles (id, item_kind, item, count, sort) values
  ('sv_half_geode', 'souvenir', 'half_geode', 1, 167),
  ('sv_miner_lamp', 'souvenir', 'miner_lamp', 1, 168),
  ('sv_crystal_fork', 'souvenir', 'crystal_fork', 1, 169),
  ('sv_fern_fossil', 'souvenir', 'fern_fossil', 1, 170),
  ('sv_dig_brush', 'souvenir', 'dig_brush', 1, 171),
  ('sv_fang_charm', 'souvenir', 'fang_charm', 1, 172)
on conflict (id) do nothing;

commit;

select
  (select count(*) = 6 from public.content_souvenirs s where s.id = any (array['half_geode', 'miner_lamp', 'crystal_fork', 'fern_fossil', 'dig_brush', 'fang_charm'])) as "새_종류",
  not exists (select 1 from public.content_souvenirs s where s.enabled group by s.map having count(*) filter (where s.rare) = 0 or count(*) filter (where not s.rare) = 0) as "맵마다_흔한것_드문것",
  (select count(*) = 6 from public.content_gift_bundles g join public.content_souvenirs s on s.id = g.item where g.item_kind = 'souvenir' and s.id = any (array['half_geode', 'miner_lamp', 'crystal_fork', 'fern_fossil', 'dig_brush', 'fang_charm'])) as "새_선물";
