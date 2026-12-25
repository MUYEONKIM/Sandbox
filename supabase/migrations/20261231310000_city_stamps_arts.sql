-- 도시 도장 둘(2026-12-25, 문화 거리의 미술관 관람과 극장): city_stamps에 줄만 더한다. 표와 함수는 그대로다(20261229500000_city_stamps.sql).
--   미술관(arts_gallery)에서 그림을 하나 크게 보면 '미술관 관람'이, 극장 객석(arts_stage)에 앉아 상영 목록을 열면 '극장'이 찍힌다. 도장첩에서는 '문화 거리' 줄에 나온다.
-- 화면은 모르는 맵의 도장을 그리지 않으므로, 문화 거리가 아직 열리지 않았어도 보이지 않는다.
-- 골드, 경험치, 물건, 친밀도는 건드리지 않는다. 플레이어가 찍은 도장도 그대로다.
--
-- ⚠ 배포 순서: 20261230620000_city_stamps_play.sql과 20261231300000_arts_maps_closed.sql이 들어간 뒤 이 파일 → 화면 배포. 도장 그림 시트(public/stamps/city-stamps.png)의 15, 16번 칸이 함께 나가야 한다.
-- ⚠ 다시 실행해도 된다. 이미 있는 줄은 그대로 두므로 관리 화면에서 고친 값(켜고 끄기 포함)이 되돌아가지 않는다.
-- ⚠ 되돌리기: 따로 둔 city-stamps-arts-rollback.sql(두 도장을 끈다. 찍은 기록은 지우지 않는다).
-- 확인: 실행하면 맨 아래 쿼리가 결과 한 줄(결과, 확인한_칸, 통과_못_한_칸)을 보여 준다.

begin;
set local lock_timeout = '5s';

insert into public.city_stamps (id, name, zone, maps, acts, fish, art, sort, enabled) values
  ('arts-gallery', '미술관 관람', 'cityarts', array['arts_gallery'], array['arts-gallery-1', 'arts-gallery-2', 'arts-gallery-3', 'arts-gallery-4', 'arts-gallery-5', 'arts-gallery-6', 'arts-gallery-7', 'arts-gallery-8'], false, 15, 160, true),
  ('arts-theater', '극장', 'cityarts', array['arts_stage'], array['arts-theater'], false, 16, 170, true)
on conflict (id) do nothing;

commit;

-- ───────── 확인: 결과가 '통과'여야 한다(읽기만 한다) ─────────
select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 2 from public.city_stamps where (id = 'arts-gallery' and art = 15 and maps = array['arts_gallery'] and cardinality(acts) = 8 and not fish)
    or (id = 'arts-theater' and art = 16 and maps = array['arts_stage'] and acts = array['arts-theater'] and not fish)) as "도장_둘",
  (select count(*) = count(distinct art) from public.city_stamps) as "그림_칸_안_겹침",
  not exists (select 1 from public.city_stamps a join public.city_stamps b on a.id < b.id and a.acts && b.acts) as "체험_이름_안_겹침",
  (select count(*) = 1 from pg_trigger t where t.tgrelid = 'public.fish_book'::regclass and not t.tgisinternal and t.tgname = 'city_fish_caught' and t.tgenabled = 'O') as "낚시_트리거_그대로",
  (select bool_and(c.relrowsecurity and not has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE')) and count(*) = 3
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('city_stamps', 'city_stamps_got', 'city_fish_catches')) as "도장_표_닫힘",
  -- 권한 다섯 칸(docs/agent/workflow.md 3절)
  (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
    and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as "프로필_고칠_칸_넷",
  (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
    where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as "프로필_읽기만",
  not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as "프로필_밖에서_못_봄",
  not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
    and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
      or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as "열린_쓰기_없음",
  (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
    where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL'))
    = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE,town_decor_removed:INSERT,town_floor_removed:INSERT' as "쓰기_정책_그대로"
  ) a, jsonb_each(to_jsonb(a)) e) v;
