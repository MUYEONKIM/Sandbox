-- 직접 하는 낚시 첫 판의 물 칸(2026-12-24). 20261226100000_fishing.sql 다음에 실행한다.
-- 하는 일: fish_spots에 찌를 던질 수 있는 물 칸 사각형을 넣는다(낚시터 한 줄, 호숫가 한 줄, 등대 곶 두 줄).
--   사각형 안의 물 칸 가운데, 물가의 설 수 있는 칸에서 곧게 세 칸 떨어진 칸에 찌가 뜬다(화면이 맵에서 찾는다).
--   호숫가는 선착장과 북쪽·동쪽 물가, 등대 곶은 방파제의 바깥 바다 쪽과 서쪽 끝이다(배가 떠 있는 항구 안쪽과 소품이 많은 나루는 뺐다).
--   서버는 던진 칸이 사각형 안인지와 내 자리에서 세 칸 안인지를 본다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다(관리 화면에서 고친 값이 되돌아가지 않는다).
-- ⚠ 되돌리기: delete from public.fish_spots; (전체 되돌리기는 fishing-rollback.sql)
--
-- 확인: 실행하면 맨 아래 쿼리의 결과 한 줄이 나오고 모든 칸이 true여야 한다.

begin;
set local lock_timeout = '5s';

insert into public.fish_spots (map, x0, y0, x1, y1, water) values
  ('fishing', 10, 10, 36, 36, 'fresh'),
  ('lakeside', 40, 17, 55, 22, 'fresh'),
  ('cape', 39, 49, 43, 56, 'sea'),
  ('cape', 37, 34, 41, 38, 'sea')
on conflict (map, x0, y0) do nothing;

commit;

select
  (select count(distinct map) >= 3 from public.fish_spots where enabled) as "물_칸_세_맵",
  not exists (select 1 from public.fish_places p where not exists (select 1 from public.fish_spots s join public.fish_kinds k on k.water = s.water where s.map = p.map and k.id = p.fish)) as "나오는_곳마다_물_칸",
  (select relrowsecurity and not has_table_privilege('anon', oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', oid, 'SELECT,INSERT,UPDATE,DELETE')
    from pg_class where oid = 'public.fish_spots'::regclass) as "물_칸_표_닫힘";
