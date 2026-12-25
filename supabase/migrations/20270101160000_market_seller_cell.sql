-- 시장 골목(citymarket)의 사람 자리 한 칸 옮기기(2026-12-25): (11, 6) → (11, 7). 좌판 배치가 바뀌어 옛 칸이 솥에 가린다.
--   금지 칸 판(map_closed_rows)에서 옛 칸을 열고 새 칸을 막는다. 다른 칸과 다른 맵은 바꾸지 않는다. 블록은 건드리지 않는다.
--   citymarket 줄을 넣는 앞의 SQL(2026123xxxxxxx_*_closed.sql)을 모두 실행한 뒤에 실행한다. 판이 예상과 다르거나 새 칸에 블록이 있으면 아무것도 바꾸지 않고 멈춘다.
--   다시 실행해도 된다. 확인: 맨 아래 select 다섯 칸이 모두 true.

begin;
do $$
begin
  if (select md5(string_agg(r.cells, '' order by r.y)) from public.map_closed_rows r where r.map = 'citymarket') not in ('5563cff59cc6673cf9ef408c022a7f80', '9262ce3e0acf73669e4300c8ca20193d') then
    raise exception '금지 칸 판이 예상과 다릅니다. 실행하지 않습니다.';
  end if;
  if exists (select 1 from public.blocks b where b.map = 'citymarket' and floor(b.x) = 11 and floor(b.y) = 7) then
    raise exception '새 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;
update public.map_closed_rows set cells = '0111100011101111111111111111100010000010' where map = 'citymarket' and y = 6;
update public.map_closed_rows set cells = '0111100000010111110000000000000000000000' where map = 'citymarket' and y = 7;
commit;

select
  (select md5(string_agg(r.cells, '' order by r.y)) = '9262ce3e0acf73669e4300c8ca20193d' from public.map_closed_rows r where r.map = 'citymarket') as "판_그대로_맞음",
  not public.map_block_open('citymarket', 11, 7, 0, 'stone') as "새_칸_막힘",
  public.map_block_open('citymarket', 11, 6, 0, 'stone') as "옛_칸_열림",
  not exists (select 1 from public.blocks b where b.map = 'citymarket' and not public.map_block_open(b.map, b.x, b.y, b.z, b.block)) as "금지_칸에_블록_없음",
  not has_table_privilege('authenticated', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('anon', 'public.map_closed_rows', 'SELECT,INSERT,UPDATE,DELETE') as "표_잠김";
