-- 트리 장식 72종(2026-12-04, 배포 57 뒤 사용자 "꾸밀 수 있는게 너무 적다. 3배로 늘려라. 꾸미는 장식품 크기를 더 키워도 된다.", 디자인 세션 14 ★7판, 코드 세션 13).
-- 화면 src/game/xmasArt.ts XMAS_ORNAMENT_ART(꼭대기 별 top_star 뺀 72줄)와 같은 목록이다. 6판 24종은 그대로 들어 있어 이미 단 장식은 그대로 남는다.
-- 하는 일: public.ornament_kind_ok만 create or replace. 표 tree_ornaments, 좌표 검사(x 0~191, y 0~309, 트리 그림 크기 그대로), add_ornament·move_ornament·remove_ornament, 권한은 그대로다.
--
-- ⚠ 배포 순서: 이 파일 → 화면 배포(먼저 푸시하면 새 장식을 달 때 서버가 거절한다).
-- ⚠ 되돌리기 어려운 것: 없다. 표의 줄을 건드리지 않는다. 되돌리려면 20261204100000_tree_ornaments.sql의 ornament_kind_ok 본문(24종)으로 다시 create or replace(그러면 새 48종 장식은 더 달 수 없고, 이미 단 것은 남는다).
-- 다시 실행해도 된다.
--
-- 확인 쿼리(운영 DB에서 읽기만, 8칸 모두 true. 뒤 다섯 칸은 docs/agent/workflow.md 3절 권한 칸):
--   select
--     (select count(*) from unnest(array[
--         'rdx_wreath_bow', 'rdx_wreath_snow', 'rdx_wreath_light', 'rdx_bells', 'rdx_candy_canes', 'rdx_snowflakes',
--         'rdx_star_wall', 'rdx_mistletoe', 'rdx_stockings', 'rdx_hang_kissing_ball', 'rdx_hang_ornaments', 'rdx_hang_star_lamp',
--         'rdx_hang_snowflakes', 'rdx_lantern_red', 'rdx_poinsettia', 'rdx_gift_tower', 'rdx_rudolph_1', 'rdx_nutcracker',
--         'rdx_snowglobe_tree', 'rd4_neon_star', 'rd4_neon_heart_pink', 'rdx_string_color', 'rdx_garland_tinsel', 'rd4_string_stars',
--         'rdx_garland_pine', 'rdx_garland_light', 'rdx_string_icicle', 'rdx_banner_pennant', 'rdx_advent', 'rdx_tree_mini',
--         'rdx_tree_mini_snow', 'rdx_candle_red', 'rdx_candle_advent', 'rdx_gingerbread_house', 'rdx_cake_log', 'rdx_cake_berry',
--         'rdx_cocoa', 'rdx_village_house', 'rdx_party_set', 'rdx_ornament_bowl', 'rdx_cookie_plate', 'rd4_string_bulbs',
--         'rd4_string_lanterns', 'rd4_garland_lantern', 'rd4_neon_moon', 'rd4_neon_note', 'rd4_neon_cat', 'rd_lamp_mushroom',
--         'rd_balloons', 'rd4_wind_chime', 'rd4_paper_cranes', 'rd4_pennants', 'rd4_plant_wall_flower', 'rd_bear',
--         'rd_bear_xmas_1', 'rd_santa_doll', 'rd_gift_box', 'rd_gift_small', 'rd_snow_globe', 'rd_snowman',
--         'rd_xmas_tree_small', 'rd_candle', 'rd_candle_jar', 'rd_lamp_moon', 'rd_music_box', 'rd_cookie_jar',
--         'rd_lucky_pouch', 'rd_bunny', 'rd_wreath', 'rd_bunting', 'rd_string_lights', 'rd_cat_sit_1'
--       ]) as k where public.ornament_kind_ok(k)) = 72 as all_72_ok,
--     not public.ornament_kind_ok('no_such_ornament') and not public.ornament_kind_ok('') and not public.ornament_kind_ok('top_star') as unknown_rejected,
--     coalesce(not has_function_privilege('authenticated', 'public.ornament_kind_ok(text)', 'execute')
--       and has_function_privilege('authenticated', 'public.add_ornament(text,integer,integer)', 'execute'), false) as fn_grants,
--     (select string_agg(attname, ',' order by attname) from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped
--       and has_column_privilege('authenticated', attrelid, attnum, 'UPDATE')) = 'inventory,map,x,y' as profiles_update_cols,
--     (select string_agg(p, ',') from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) p
--       where has_table_privilege('authenticated', 'public.profiles', p)) = 'SELECT' as profiles_auth_select_only,
--     not has_table_privilege('anon', 'public.profiles', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as profiles_anon_none,
--     not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
--       and (c.relkind not in ('r', 'p') or not c.relrowsecurity)
--       and (has_table_privilege('anon', c.oid, 'INSERT,UPDATE,DELETE') or has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE')
--         or exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
--           and (has_column_privilege('anon', c.oid, a.attnum, 'INSERT,UPDATE') or has_column_privilege('authenticated', c.oid, a.attnum, 'INSERT,UPDATE'))))) as no_open_writes,
--     (select string_agg(distinct tablename || ':' || cmd, ',' order by tablename || ':' || cmd) from pg_policies
--       where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')) = 'blocks:DELETE,blocks:INSERT,profiles:UPDATE' as same_write_policies;

-- 꾸미기 장식 72종(디자인 세션 14 xmas-final.json ornaments.items, 7판). 화면 src/game/xmasArt.ts XMAS_ORNAMENT_ART와 같아야 한다.
create or replace function public.ornament_kind_ok(kind text) returns boolean
language sql immutable set search_path = ''
as $$
  select kind in (
    'rdx_wreath_bow', 'rdx_wreath_snow', 'rdx_wreath_light', 'rdx_bells', 'rdx_candy_canes', 'rdx_snowflakes',
    'rdx_star_wall', 'rdx_mistletoe', 'rdx_stockings', 'rdx_hang_kissing_ball', 'rdx_hang_ornaments', 'rdx_hang_star_lamp',
    'rdx_hang_snowflakes', 'rdx_lantern_red', 'rdx_poinsettia', 'rdx_gift_tower', 'rdx_rudolph_1', 'rdx_nutcracker',
    'rdx_snowglobe_tree', 'rd4_neon_star', 'rd4_neon_heart_pink', 'rdx_string_color', 'rdx_garland_tinsel', 'rd4_string_stars',
    'rdx_garland_pine', 'rdx_garland_light', 'rdx_string_icicle', 'rdx_banner_pennant', 'rdx_advent', 'rdx_tree_mini',
    'rdx_tree_mini_snow', 'rdx_candle_red', 'rdx_candle_advent', 'rdx_gingerbread_house', 'rdx_cake_log', 'rdx_cake_berry',
    'rdx_cocoa', 'rdx_village_house', 'rdx_party_set', 'rdx_ornament_bowl', 'rdx_cookie_plate', 'rd4_string_bulbs',
    'rd4_string_lanterns', 'rd4_garland_lantern', 'rd4_neon_moon', 'rd4_neon_note', 'rd4_neon_cat', 'rd_lamp_mushroom',
    'rd_balloons', 'rd4_wind_chime', 'rd4_paper_cranes', 'rd4_pennants', 'rd4_plant_wall_flower', 'rd_bear',
    'rd_bear_xmas_1', 'rd_santa_doll', 'rd_gift_box', 'rd_gift_small', 'rd_snow_globe', 'rd_snowman',
    'rd_xmas_tree_small', 'rd_candle', 'rd_candle_jar', 'rd_lamp_moon', 'rd_music_box', 'rd_cookie_jar',
    'rd_lucky_pouch', 'rd_bunny', 'rd_wreath', 'rd_bunting', 'rd_string_lights', 'rd_cat_sit_1'
  );
$$;
revoke execute on function public.ornament_kind_ok(text) from public, anon, authenticated;
