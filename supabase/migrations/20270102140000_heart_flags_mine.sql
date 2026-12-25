-- 하트 이벤트 조건 둘을 붙인다(2026-12-25): '주석을_캔_적'(광산), '구리_팬이_있음'(주방 설비). 전에는 늘 거짓이었다. 나머지 넷은 운영 정의 그대로다.
-- 쉬는 곳에 닿거나 나가서 내 것이 된 주석만 센다(판의 가방에 든 것은 아직 아니다). 다 팔았어도 참이다.
-- 20270102100000 뒤에 실행한다. 두 번 실행해도 같다. 20261227200000·20261227300000(또는 cooking-release)을 다시 실행했으면 이것도 다시 실행한다.
-- 되돌리기: open-sql/rollback/20270102140000_heart_flags_mine_rollback.sql. 광산 표를 지우기 전에 이것부터 되돌려야 한다(없는 표를 읽으면 하트 이벤트가 멈춘다).
-- 확인(읽기만 함):
-- select
--   (select position('mine_stock' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.heart_flags(uuid)'::regprocedure) as "주석_조건",
--   (select position('kitchen_gear' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.heart_flags(uuid)'::regprocedure) as "구리_팬_조건",
--   (select position('corn_soup' in p.prosrc) > 0 and position('fish_book' in p.prosrc) > 0 and position('fish_stock' in p.prosrc) > 0 and position('farm_stock' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.heart_flags(uuid)'::regprocedure) as "전_조건_넷_그대로",
--   (select count(*) = 6 and bool_and(e.value = 'false'::jsonb) from jsonb_each(public.heart_flags(null)) e) as "아무도_아니면_거짓",
--   (not has_function_privilege('authenticated', 'public.heart_flags(uuid)', 'execute') and not has_function_privilege('anon', 'public.heart_flags(uuid)', 'execute')) as "밖에서_못_부름";

begin;
set local lock_timeout = '5s';

create or replace function public.heart_flags(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    '물고기를_낚은_적', exists (select 1 from public.fish_book b where b.player = who and b.caught > 0),
    '물고기를_가짐', exists (select 1 from public.fish_stock t where t.player = who and t.count > 0),
    '감자를_거둔_적', exists (select 1 from public.farm_stock f where f.player = who and f.crop = 'potato' and f.kind <> 'seed'),
    -- 요리(2026-12-27): 음식 가방에 옥수수 수프가 있는지. 장면은 가진 것만 보고 가져가지 않는다
    '옥수수_수프를_가짐', exists (select 1 from public.food_stock s where s.player = who and s.food = 'corn_soup' and s.count > 0),
    -- 광산(2026-12-25): 내 것이 된 주석이 한 번이라도 있었는지. 다 팔아도 0개인 줄이 남으므로 개수는 보지 않는다
    '주석을_캔_적', exists (select 1 from public.mine_stock m where m.player = who and m.ore = 'tin'),
    '구리_팬이_있음', exists (select 1 from public.kitchen_gear g where g.player = who and g.gear = 'copper_pan'));
$function$;

revoke all on function public.heart_flags(uuid) from public, anon, authenticated;

select
  (select position('mine_stock' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.heart_flags(uuid)'::regprocedure) as "주석_조건",
  (select position('kitchen_gear' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.heart_flags(uuid)'::regprocedure) as "구리_팬_조건",
  (select position('corn_soup' in p.prosrc) > 0 and position('fish_book' in p.prosrc) > 0 and position('fish_stock' in p.prosrc) > 0 and position('farm_stock' in p.prosrc) > 0 from pg_proc p where p.oid = 'public.heart_flags(uuid)'::regprocedure) as "전_조건_넷_그대로",
  (select count(*) = 6 and bool_and(e.value = 'false'::jsonb) from jsonb_each(public.heart_flags(null)) e) as "아무도_아니면_거짓",
  (not has_function_privilege('authenticated', 'public.heart_flags(uuid)', 'execute') and not has_function_privilege('anon', 'public.heart_flags(uuid)', 'execute')) as "밖에서_못_부름";

commit;
