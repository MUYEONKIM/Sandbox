-- 시작마을 길 끝(2026-12-26): 맵 끝까지 가지만 이어지는 곳이 없던 길 셋(북쪽 가장자리, 서쪽 y 49~51, 남쪽 x 41~42)의 끝 51칸을 잔디로 한다.
-- 깔린 바닥 판(plains_floor_code)만 바꾼다. 데이터는 바꾸지 않는다. 화면 쪽 판은 src/game/townPlan.ts FLOOR_ROWS와 TOWN_ROAD_ENDS다.
--
-- 배포 순서: 20270107100000_way_signs.sql → 이 파일 → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 되돌리기: 20270107110000_road_ends_rollback.sql(이 파일을 실행하기 전의 판으로 돌아간다).
--
-- 맨 아래 확인 줄이 모두 true여야 한다.
--   town_floor_matches 바닥 판 4096칸이 새 화면과 같음, town_road_ends_untouched 줄인 칸에 바닥을 지운 기록이 없음,
--   town_function_same_shape 함수의 성질과 권한이 그대로임.

begin;
set local lock_timeout = '5s';

-- 지금 판이 이 파일을 만들 때 본 판도, 이 파일이 넣는 판도 아니면 멈춘다(다른 작업이 먼저 바꾼 것을 덮지 않는다).
do $$
begin
  if not ((select md5(string_agg(public.plains_floor_code(gx, gy), '' order by gy, gx)) = 'f946381c955ade39fd3ac036d1875230' from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx)
    or (select md5(string_agg(public.plains_floor_code(gx, gy), '' order by gy, gx)) = 'b6f1a73157f43427009033d7618df8b3' from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx)) then
    raise exception '시작마을 바닥 판이 예상과 다릅니다. 실행하지 않습니다.';
  end if;
  -- 줄이는 칸의 바닥을 플레이어가 이미 지웠으면 멈춘다(그 기록을 건드리지 않는다).
  if (select md5(string_agg(public.plains_floor_code(gx, gy), '' order by gy, gx)) = 'f946381c955ade39fd3ac036d1875230' from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx)
    and exists (select 1 from public.town_floor_removed f where f.map = 'plains' and (f.x, f.y) in ((8, 0), (9, 0), (10, 0), (11, 0), (12, 0), (13, 0), (14, 0), (15, 0), (16, 0), (17, 0), (18, 0), (19, 0), (20, 0), (21, 0), (22, 0), (23, 0), (24, 0), (25, 0), (26, 0), (15, 1), (16, 1), (17, 1), (18, 1), (19, 1), (20, 1), (21, 1), (22, 1), (23, 1), (24, 1), (25, 1), (26, 1), (0, 49), (1, 49), (2, 49), (3, 49), (0, 50), (1, 50), (2, 50), (3, 50), (0, 51), (1, 51), (2, 51), (3, 51), (41, 60), (42, 60), (41, 61), (42, 61), (41, 62), (42, 62), (41, 63), (42, 63))) then
    raise exception '줄이는 칸에 바닥을 지운 기록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

CREATE OR REPLACE FUNCTION public.plains_floor_code(px integer, py integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  -- 시작마을 깔린 바닥 판(2026-12-25): g 잔디, T 보도블록, S 판석, P 광장 돌, d 흙길, f 꽃밭, m 매트, w 연못 물
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      'ggggggggggggggggggggggggggggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggTTTTTTTgggggggggggggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSgggggggdggggg',
      'ggggggggggggTTTggggggggggTTTTgggggggggggggggggggSSSgggggggdggggg',
      'ggggggggggggTTTggggggggggTTTTggggggggggggggggggTSSSgggggggdggggg',
      'ggggggggggggTTTggffTTTffTTTTTTTTggggggggggggggggSSSgggggggdggggg',
      'ggggggggggggTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTSSSggggffgdggggg',
      'ggggggggggggTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTSSSggggffgdggggg',
      'ggggggggggggTTTgggggggggTTgggggggggggTTgggggggSSSSSSSTTTTTTggggg',
      'ggggggggggggTTTgggggggggTTgggggggggggTTgggggggSSSSSSSTTTTTTggggg',
      'ggggggggggggTTTgggggggggTTggggdddddggTTgggggggSSSSSSSggggggggggg',
      'ggggggggggggTTTgggggggggTTggggggggdggTTgggggggSSSSSSSggggggggggg',
      'gggggggggggTTTTffgggggggTTgffffffgdggTTgggggggSSSSSSSggggggggggg',
      'gggggggggggTTTTffgggggggTTggggggggdggTTgggggggSSSSSSSggggggggggg',
      'gggggggggggTTTTffggggPPPPPPPPPPPPPPggTTggggggggSSSSSSggggggggggg',
      'ggggggggggggTTTTTTTTTPPPPPPPPPPPPPPggTTggggggdgSSSSSSggggggggggg',
      'ggggggggggggTTTTTTTTTPPPPPPPPPPPPPPggTTggggggdgSSSSSSggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPSSSSSSSSSSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPSSSSSSSSSSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'ggggggggggggTTTTgggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggmSSSSSSSSSSSSSSSSSSS',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggddggggg',
      'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSgdddddddddddg',
      'ggggggggTTggggggggggggggTTggggggggggggggggggSSSSSSSgdddddddddddg',
      'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg',
      'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgfffffgddg',
      'gddddddddddgggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg',
      'gddddddddddgggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg',
      'gddddddddddgggggggfgggggTTggggggggggggggggggggggSSSgddgggggggddg',
      'gddddddddddgggggggfgggddTTPPPPPgggggggggggggggggSSSdddgggggggddg',
      'ggggggggTTggggggggfgggggTTPPPPPggggggggggSSSSSSSSSSdddgggggggddg',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTgggggggggggggggSSSSSSSSSSgddgggggggddg',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTggggggggggggggggggggggSSSgddgggggggddg',
      'ggggggggggggggggggggggggTTggggggggggggggggggggggSSSgddgggggggddg',
      'ggggggggggggggggggggggggTTddddddddddddddddddddddSSSgddgggggggddg',
      'ggggfffffgggggggggggggggTTddddddddddddddddddddddSSSgddgfffffgddg',
      'ggggggggggggggggggffffggTTggggggggggggggggggggggSSSgddgggggggddg',
      'gggggggggggfffggggggggggTTgfffffffffffffffffffffSSSgdddddddddddg',
      'ggggggdgggggggggggggggggTTgfffffffffffffffffffffSSSgdddddddddddg',
      'ggggggdgggggggggggggggggTTggggggggggggggggggggggSSSggggggddggggg',
      'ggggggdgggggggggggTTTgggTTggggggggggggggggggggggSSSggggggddSSSSS',
      'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'gggggdggggTTggggddgggggTTTgggggggddggggggTTgggggggggggdddggggggg',
      'gggggdggggTTggggddgggggTTTgggggggddggggggTTggggggggdddddddddgggg',
      'gggggdggggTTggggddgggggTTTggfffffddfffffgTTgggggggdddddddddddggg',
      'ggggggggggTTgddddddddggTTTggfffffddfffffgTTggggggdddwwwwwwwdddgg',
      'ggggggggggTTgddddddddggTTTggfffffddfffffgTTgggggdddwwwwwwwwwdddg',
      'ggggggggggTTgddddddddggTTTggffffddddffffgTTgggggddwwwwwwwwwwwddg',
      'ggggggggggTTgddddddddggTTTdddddddddddddddTTdddddddwwwwwwwwwwwddg',
      'ggggggggggTTgddddddddggTTTdddddddddddddddTTddddddddwwwwwwwwwdddg',
      'ggggggggggTTgddddddddggTTTggffffddddffffgggggggggdddwwwwwwwdddgg',
      'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffggggggggggdddddddddddggg',
      'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffgggggggggggdddddddddgggg',
      'ggggggggggTTgggggggggggTTTggggggggggggggggggggggggggggdddggggggg'
  ])[py + 1], px + 1, 1) else 'g' end;
$function$;

commit;

select
  (select md5(string_agg(public.plains_floor_code(gx, gy), '' order by gy, gx)) = 'b6f1a73157f43427009033d7618df8b3' from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) as town_floor_matches,
  not exists (select 1 from public.town_floor_removed f where f.map = 'plains' and (f.x, f.y) in ((8, 0), (9, 0), (10, 0), (11, 0), (12, 0), (13, 0), (14, 0), (15, 0), (16, 0), (17, 0), (18, 0), (19, 0), (20, 0), (21, 0), (22, 0), (23, 0), (24, 0), (25, 0), (26, 0), (15, 1), (16, 1), (17, 1), (18, 1), (19, 1), (20, 1), (21, 1), (22, 1), (23, 1), (24, 1), (25, 1), (26, 1), (0, 49), (1, 49), (2, 49), (3, 49), (0, 50), (1, 50), (2, 50), (3, 50), (0, 51), (1, 51), (2, 51), (3, 51), (41, 60), (42, 60), (41, 61), (42, 61), (41, 62), (42, 62), (41, 63), (42, 63))) as town_road_ends_untouched,
  (select count(*) = 1 and bool_and(p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""'] and has_function_privilege('authenticated', p.oid, 'EXECUTE') and not has_function_privilege('anon', p.oid, 'EXECUTE'))
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'plains_floor_code') as town_function_same_shape;
