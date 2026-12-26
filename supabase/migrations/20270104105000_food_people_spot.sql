-- 솜사탕 장수의 자리 옮기기(2026-12-26): 놀이동산 회전목마 마당(fairround) (4, 10) → (3, 10), 옆의 등 (4, 12) → (3, 12).
--   네 방향 어디서도 수레가 얼굴 앞에 오지 않게 한 칸 옮긴다. 금지 칸 판(map_closed_rows)의 y 10~12 세 줄만 고친다. 블록은 건드리지 않는다.
--   20270104100000_food_people.sql 다음에 실행한다. 자리를 담은 다른 줄은 DB에 없다(서는 칸은 화면 코드 src/game/hillNpcs.ts).
--   판이 예상과 다르거나 새로 막는 칸에 블록이 있으면 아무것도 바꾸지 않고 멈춘다. 다시 실행해도 된다. 전체가 한 트랜잭션이다.
--   이 파일 뒤에는 100000의 확인 쿼리에서 '놀이동산_금지_칸'과 '사람_칸_막힘'이 옛 칸을 보므로 '확인 필요'가 나온다. 마지막 상태는 이 파일의 확인으로 본다.
--   100000을 이 뒤에 다시 실행하면 판이 달라 멈춘다(바뀌는 것 없음).
-- 확인(읽기만): 맨 아래 select, 20270104105000_food_people_spot_check.sql.txt와 같다. 결과 한 줄이 '통과'여야 한다. 되돌리기: 20270104105000_food_people_spot_rollback.sql을 먼저, 그다음 100000의 것.

begin;

do $do$
begin
  if (select md5(string_agg(r.cells, '' order by r.y)) from public.map_closed_rows r where r.map = 'fairround') not in ('7f52748712540e54dca3b0ff3b403d0c', '6abbe86fcd2c151df15dd9cbba97726b') then
    raise exception 'fairround 금지 칸 판이 예상과 다릅니다. 20270104100000을 먼저 실행합니다.';
  end if;
  if exists (select 1 from public.blocks b where b.map = 'fairround' and floor(b.x) = 3 and floor(b.y) in (10, 12)) then
    raise exception '새로 막을 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end
$do$;

update public.map_closed_rows set cells = '0111000100000000001111110001' where map = 'fairround' and y = 10;
update public.map_closed_rows set cells = '1110001100011111100001000111' where map = 'fairround' and y = 11;
update public.map_closed_rows set cells = '1111000000011111100000000101' where map = 'fairround' and y = 12;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select md5(string_agg(r.cells, '' order by r.y)) = '6abbe86fcd2c151df15dd9cbba97726b' from public.map_closed_rows r where r.map = 'fairround') as "놀이동산_금지_칸",
  not public.map_block_open('fairround', 3, 10, 0, 'stone') and not public.map_block_open('fairround', 3, 12, 0, 'stone') and not public.map_block_open('citymarket', 31, 16, 0, 'stone') as "사람과_등_칸_막힘",
  public.map_block_open('fairround', 4, 10, 0, 'stone') and public.map_block_open('fairround', 4, 12, 0, 'stone') and public.map_block_open('fairround', 5, 11, 0, 'stone') as "빈_칸_열림",
  not exists (select 1 from public.blocks b where b.map in ('fairround', 'citymarket') and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as "금지_칸에_블록_없음",
  (select count(*) = 2 and bool_and(n.enabled) from public.content_npcs n where (n.id = 'pojangkeeper' and n.maps = array['citymarket']) or (n.id = 'cottoncandy' and n.maps = array['fairround'])) as "두_사람_있음",
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE') as "표_잠김"
  ) a, jsonb_each(to_jsonb(a)) e) v;
