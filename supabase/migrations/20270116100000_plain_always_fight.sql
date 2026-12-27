-- 평원: 닿으면 언제나 전투가 시작된다(2026-12-27 사용자 "모험 첫번째맵에서 닿기만했는데 몬스터가 그냥 쓰러진다").
--   들판의 무리를 싸우지 않고 이기던 경계 plain.weak(내 힘이 무리의 몇 백분율을 넘으면)를 아무도 닿지 않는 값으로 올린다.
--   내 힘은 500%를 넘지 않고(plain_grow) 가장 약한 무리는 50이라 1000이면 딱 걸린다. 그래서 10000으로 둔다.
-- 다시 켜려면 이 값을 210으로. 화면은 고칠 것이 없다(서버가 준 weak를 따른다). 두 번 실행해도 된다.
begin;
update public.content_settings set value = 10000, max_value = 10000, updated_at = now() where key = 'plain.weak' and value <> 10000;
commit;

select (select s.value = 10000 from public.content_settings s where s.key = 'plain.weak') as "경계",
  (select bool_and(public.plain_grade(500, s.id, s.power) <> 'weak') from public.content_plain_spots s) as "가장_센_사람도_싸움";
