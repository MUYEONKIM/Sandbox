-- 시작마을의 담과 화단. 걷기와 기존 금지 칸은 그대로 두고 블록 놓기만 막는다.
begin;
set local lock_timeout = '3s';

-- src/blocks.ts footprintOf와 같은 큰 가구 크기. 놓은 기준 칸 밖까지 살핀다.
create or replace function public.town_footprint(px integer, py integer, kind text)
returns table (gx integer, gy integer)
language sql immutable security invoker set search_path = '' as $$
  with sizes(a,b,ids) as (values
    (2,3, array['f_bed_md_greyblue_1','f_bed_md_greyblue_3','f_bed_md_blue_1','f_bed_md_red_1','f_bed_md_red_3','f_bed_md_space_1','f_bed_md_space_3','f_bed_ms_greyblue_1','f_bed_ms_blue_1','f_bed_ms_red_1','f_bed_ms_space_1','f_bed_wd_greyblue_1','f_bed_wd_blue_1','f_bed_wd_red_1','f_bed_wd_red_3','f_bed_wd_space_1','f_bed_ws_greyblue_1','f_bed_ws_blue_1','f_bed_ws_red_1','f_bed_ws_space_1','rd_rug_stripe_1','rd_rug_persian_1','rd_mat_hwamunseok_1','rd_table_pingpong_1','rd_table_pool_1','rd4_rug_shag_cream_1','rd4_rug_plain_gray_1','rd4_rug_stripe_navy_1','rd4_rug_check_red_l_1','rd4_rug_buffalo_red_l_1','rd4_rug_tartan_1','rd4_rug_diamond_1','rd4_rug_trellis_1','rd4_rug_border_1','rd4_rug_persian_red_1','rd4_rug_persian_navy_1','rd4_rug_oval_braid_1','rd4_mat_road_1','rdx_rug_green_stripe_1']),
    (3,2, array['f_bed_md_greyblue_2','f_bed_md_greyblue_4','f_bed_md_blue_2','f_bed_md_red_2','f_bed_md_red_4','f_bed_md_space_2','f_bed_md_space_4','f_bed_ms_greyblue_2','f_bed_ms_blue_2','f_bed_ms_red_2','f_bed_ms_space_2','f_bed_wd_greyblue_2','f_bed_wd_blue_2','f_bed_wd_red_2','f_bed_wd_red_4','f_bed_wd_space_2','f_bed_ws_greyblue_2','f_bed_ws_blue_2','f_bed_ws_red_2','f_bed_ws_space_2','rd_rug_stripe_2','rd_rug_persian_2','rd_mat_hwamunseok_2','rd_table_pingpong_2','rd_table_pool_2','rd4_rug_shag_cream_2','rd4_rug_plain_gray_2','rd4_rug_stripe_navy_2','rd4_rug_check_red_l_2','rd4_rug_buffalo_red_l_2','rd4_rug_tartan_2','rd4_rug_diamond_2','rd4_rug_trellis_2','rd4_rug_border_2','rd4_rug_persian_red_2','rd4_rug_persian_navy_2','rd4_rug_oval_braid_2','rd4_mat_road_2','rdx_rug_green_stripe_2']),
    (2,2, array['f_table_s_glass_1','f_table_s_glass_2','f_table_s_white_1','f_table_s_white_2','f_table_s_wood_1','f_table_s_wood_2','f_table_glass_1','f_table_glass_2','f_table_white_1','f_table_white_2','f_table_wood_1','f_table_wood_2','f_carpet_stripe_1','f_carpet_stripe_2','f_carpet_plain_1','f_carpet_plain_2','rd_rug_round','rd_bed_double_oak_1','rd_bed_double_oak_2','rd_bed_double_oak_3','rd_bed_double_oak_4','rd_bed_double_white_1','rd_bed_double_white_2','rd_bed_double_white_3','rd_bed_double_white_4','rd_table_big','rd_bed_low_1','rd_bed_low_2','rd_bed_low_3','rd_bed_low_4','rd_rug_jute','rd_rug_flower','rd_rug_cloud','rd_sofa_corner_1','rd_sofa_corner_2','rd_sofa_corner_3','rd_sofa_corner_4','rd_rug_checker','rd_rug_star','rd_mat_baby','rd_drum_set_1','rd_drum_set_2','rd_drum_set_3','rd_drum_set_4','rd_ball_pit','rd4_rug_shag_rose','rd4_rug_shag_navy','rd4_rug_shag_sage','rd4_rug_shag_mustard','rd4_rug_shag_plum','rd4_rug_stripe_mono_1','rd4_rug_stripe_mono_2','rd4_rug_gingham_red','rd4_rug_buffalo_red','rd4_rug_gingham_blue','rd4_rug_zigzag_1','rd4_rug_zigzag_2','rd4_rug_triangle','rd4_rug_hex','rd4_rug_persian_sage','rd4_rug_medallion','rd4_rug_round_target','rd4_rug_round_braid','rd4_rug_round_mandala','rd4_rug_round_shag','rd4_rug_round_sun','rd4_rug_round_mint','rd4_rug_cowhide_1','rd4_rug_cowhide_2','rd4_rug_fur_gray_1','rd4_rug_fur_gray_2','rdx_tree_grand','rdx_tree_grand_off','rdx_rug_snowflake','bed_stone_2x2']),
    (1,2, array['f_cupboard_1','rd_bed_single_1','rd_bed_single_3','rd_bed_bunk_1','rd_bed_bunk_3','rd_bed_canopy_1','rd_bed_canopy_3','rd_bed_single_navy_1','rd_bed_single_navy_3','rd_bed_single_sage_1','rd_bed_single_sage_3','rd_futon_yo_1','rd_sofa_two_2','rd_sofa_two_4','rd_desk_drawer_2','rd_desk_drawer_4','rd_cupboard_kitchen_2','rd_cupboard_kitchen_4','rd_tv_stand_low_2','rd_tv_stand_low_4','rd_tv_big_2','rd_tv_big_4','rd_bed_iron_1','rd_bed_iron_3','rd_daybed_2','rd_daybed_4','rd_hammock_1','rd_bed_drawer_1','rd_bed_drawer_3','rd_sleeping_bag_1','rd_sleeping_bag_3','rd_bench_wood_1','rd_table_coffee_1','rd_table_long_1','rd_desk_hutch_2','rd_desk_hutch_4','rd_fireplace_2','rd_fireplace_4','rd_bathtub_1','rd_bathtub_3','rd_piano_upright_2','rd_piano_upright_4','rd_yoga_mat_1','rd_crib_1','rd_slide_1','rd_slide_3','rd_sofa_bed_2','rd_sofa_bed_4','rd_sofa_chester_2','rd_sofa_chester_4','rd_wardrobe_pearl_2','rd_wardrobe_pearl_4','rd_rack_clothes_1','rd_recycle_bins_2','rd_recycle_bins_4','rd_rug_halfmoon_1','rd_rug_halfmoon_3','rd_ironing_board_1','rd_ironing_board_3','rd_table_island_2','rd_table_island_4','rd_treadmill_1','rd_treadmill_3','rd_sleigh_1','rd_sleigh_3','rd_fireplace_off_2','rd_fireplace_off_4','rd_string_bulbs_2','rd_string_bulbs_off_2','rd_bunting_pastel_2','rd_garland_star_2','rd4_rug_plain_red_1','rd4_rug_stripe_rainbow_1','rd4_rug_check_red_m_1','rd4_rug_kilim_1','rd4_rug_oval_cream_1','rd4_rug_fur_white_1','rd4_mat_kitchen_1','rd4_table_oak_wide_1','rd4_table_oak_low_wide_1','rd4_table_glass_wide_1','rd4_table_glass_low_wide_1','rd4_table_white_wide_1','rd4_table_white_low_wide_1','rd4_table_walnut_wide_1','rd4_table_walnut_low_wide_1','rd4_table_oval_1','rd4_table_oval_low_1','rdx_hang_tinsel_2','rdx_hang_string_color_2','rdx_hang_string_color_off_2','garden_rail_2','bed_stone_2x1_2','bike_rack_2','bike_rack_4','fruit_stand_1','fruit_stand_3']),
    (2,1, array['f_cupboard_2','rd_bed_single_2','rd_bed_single_4','rd_bed_bunk_2','rd_bed_bunk_4','rd_bed_canopy_2','rd_bed_canopy_4','rd_bed_single_navy_2','rd_bed_single_navy_4','rd_bed_single_sage_2','rd_bed_single_sage_4','rd_futon_yo_2','rd_sofa_two_1','rd_sofa_two_3','rd_desk_drawer_1','rd_desk_drawer_3','rd_cupboard_kitchen_1','rd_cupboard_kitchen_3','rd_tv_stand_low_1','rd_tv_stand_low_3','rd_tv_big_1','rd_tv_big_3','rd_bed_iron_2','rd_bed_iron_4','rd_daybed_1','rd_daybed_3','rd_hammock_2','rd_bed_drawer_2','rd_bed_drawer_4','rd_sleeping_bag_2','rd_sleeping_bag_4','rd_bench_wood_2','rd_table_coffee_2','rd_table_long_2','rd_desk_hutch_1','rd_desk_hutch_3','rd_fireplace_1','rd_fireplace_3','rd_bathtub_2','rd_bathtub_4','rd_piano_upright_1','rd_piano_upright_3','rd_yoga_mat_2','rd_crib_2','rd_slide_2','rd_slide_4','rd_sofa_bed_1','rd_sofa_bed_3','rd_sofa_chester_1','rd_sofa_chester_3','rd_wardrobe_pearl_1','rd_wardrobe_pearl_3','rd_rack_clothes_2','rd_recycle_bins_1','rd_recycle_bins_3','rd_rug_halfmoon_2','rd_rug_halfmoon_4','rd_ironing_board_2','rd_ironing_board_4','rd_table_island_1','rd_table_island_3','rd_treadmill_2','rd_treadmill_4','rd_sleigh_2','rd_sleigh_4','rd_fireplace_off_1','rd_fireplace_off_3','rd_string_bulbs_1','rd_string_bulbs_off_1','rd_bunting_pastel_1','rd_garland_star_1','rd4_rug_plain_red_2','rd4_rug_stripe_rainbow_2','rd4_rug_check_red_m_2','rd4_rug_kilim_2','rd4_rug_oval_cream_2','rd4_rug_fur_white_2','rd4_mat_kitchen_2','rd4_table_oak_wide_2','rd4_table_oak_low_wide_2','rd4_table_glass_wide_2','rd4_table_glass_low_wide_2','rd4_table_white_wide_2','rd4_table_white_low_wide_2','rd4_table_walnut_wide_2','rd4_table_walnut_low_wide_2','rd4_table_oval_2','rd4_table_oval_low_2','rdx_hang_tinsel_1','rdx_hang_string_color_1','rdx_hang_string_color_off_1','garden_rail_1','bed_stone_2x1_1','bike_rack_1','bike_rack_3','fruit_stand_2','fruit_stand_4']),
    (3,3, array['f_carpet_round_greyblue','f_carpet_round_blue','f_carpet_round_red','rd_rug_big']),
    (4,4, array['f_carpet_big_white_1','f_carpet_big_white_2']),
    (2,4, array['f_futon_1']),
    (4,2, array['f_futon_2']),
    (3,1, array['rd_sofa_long_1','rd_sofa_long_3','rd_rug_runner_2','rd4_rug_stripe_mint_2']),
    (1,3, array['rd_sofa_long_2','rd_sofa_long_4','rd_rug_runner_1','rd4_rug_stripe_mint_1'])
  ), span as (
    select coalesce(a,1) as w, coalesce(b,1) as h from (values (kind)) k(id) left join sizes on id = any(ids)
  )
  select px - (w-1)/2 + i, py - (h-1)/2 + j
  from span, generate_series(0,w-1) i, generate_series(0,h-1) j
$$;
revoke execute on function public.town_footprint(integer,integer,text) from public, anon;
grant execute on function public.town_footprint(integer,integer,text) to authenticated;

-- 설치 시점에 이미 놓인 블록은 건드리지 않는다. 재실행 때도 처음 건너뛴 칸은 열어 둔다.
lock table public.blocks in share row exclusive mode;
do $$
begin
  if not exists (select from pg_policies where schemaname = 'public' and tablename = 'blocks'
      and cmd = 'INSERT' and with_check like '%map_block_open%') then raise exception 'Missing block guard'; end if;
  if exists (select from public.map_closed_rows where map = 'plains') then
    if not ((select count(*) from public.map_closed_rows where map = 'plains') = 64
    and not exists (select from public.map_closed_rows r, generate_series(0,63) x where r.map = 'plains'
      and (r.y > 63 or length(r.cells) <> 64 or r.cells like '%t%' or
        (substr(r.cells, x+1, 1) = '1' and r.y*64+x <> all(array[294,295,296,297,361,425,504,564,565,566,567,568,784,787,848,851,912,913,914,915,951,952,953,954,955,956,957,958,959,1013,1023,1065,1066,1067,1068,1069,1077,1087,1129,1141,1151,1193,1205,1206,1207,1208,1209,1210,1211,1212,1213,1214,1215,1257,1336,1337,1338,1402,1466,1530,1594,1829,1893,1957,2021,2085,2149,2150,2151,2152,2153,2256,2257,2258,2259,2260,2261,2320,2384,2448]))))) then raise exception 'Unexpected plains board'; end if;
    return;
  end if;
  with occupied as materialized (
    select distinct gx,gy from public.blocks b cross join lateral public.town_footprint(b.x,b.y,b.block) where b.map = 'plains'
  )
  insert into public.map_closed_rows(map,y,cells)
  select 'plains', y, string_agg(case when y*64+x = any(array[294,295,296,297,361,425,504,564,565,566,567,568,784,787,848,851,912,913,914,915,951,952,953,954,955,956,957,958,959,1013,1023,1065,1066,1067,1068,1069,1077,1087,1129,1141,1151,1193,1205,1206,1207,1208,1209,1210,1211,1212,1213,1214,1215,1257,1336,1337,1338,1402,1466,1530,1594,1829,1893,1957,2021,2085,2149,2150,2151,2152,2153,2256,2257,2258,2259,2260,2261,2320,2384,2448]) and o.gx is null then '1' else '0' end, '' order by x)
  from generate_series(0,63) y cross join generate_series(0,63) x left join occupied o on (o.gx,o.gy) = (x,y)
  group by y;
end $$;

-- 기본 정책은 놓은 칸을 검사한다. 큰 가구가 이웃의 담까지 덮는 경우도 막는다.
drop policy if exists town_border_clear on public.blocks;
create policy town_border_clear on public.blocks as restrictive for insert to authenticated
with check (map <> 'plains' or not exists (
  select from public.town_footprint(blocks.x,blocks.y,blocks.block) f
  where (gx,gy) <> (blocks.x,blocks.y) and not public.map_block_open('plains',gx,gy,blocks.z,blocks.block)
));

-- 기존 장식 조회에 담이 빠진 칸만 묶어서 보낸다. 호출자의 기존 읽기 권한만 쓴다.
create or replace function public.town_decor_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'removed', array(select x::text || ',' || y::text from public.town_decor_removed where map = 'plains'),
    'skipped', array(select n from unnest(array[294,295,296,297,361,425,504,564,565,566,567,568,784,787,848,851,912,913,914,915,951,952,953,954,955,956,957,958,959,1013,1023,1065,1066,1067,1068,1069,1077,1087,1129,1141,1151,1193,1205,1206,1207,1208,1209,1210,1211,1212,1213,1214,1215,1257,1336,1337,1338,1402,1466,1530,1594,1829,1893,1957,2021,2085,2149,2150,2151,2152,2153,2256,2257,2258,2259,2260,2261,2320,2384,2448]) n
      where public.map_block_open('plains',n%64,n/64,0,'stone'))
  )
$$;
revoke execute on function public.town_decor_snapshot() from public, anon;
grant execute on function public.town_decor_snapshot() to authenticated;
notify pgrst, 'reload schema';
commit;
