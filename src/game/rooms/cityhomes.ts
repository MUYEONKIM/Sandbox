import type { RoomDef } from '../cityRooms';

/**
 * 집이 있는 동네(hills/cityhomes.ts)의 집 안과 동네 가게 안(2026-12-25). 집은 견본 셋(두 층 집, 한 층 좌식 집, 작업실 집)에서 집마다 제 방(맵)을 만들어 낸다.
 * 여러 집이 방 하나를 나눠 쓰면 나올 때 들어온 집 앞으로 나오지 못하기 때문이다. 방은 글자 자료뿐이고 소품 그림(city/ch-*)은 그 방에 들어갈 때 읽는다.
 *
 * - 집 목록은 CITY_HOUSES다. 집 하나를 더하려면 한 줄(id, 견본, 꾸밈 번호 0~3)을 더하고, 바깥 맵의 그 집 건물 줄에 door: { to: id }를 단다.
 *   id는 ch_ 앞머리로 짓는다(서버가 맵 이름으로 따로 다루는 adv_, villa, home 앞머리를 피함). 위층 맵은 id 뒤에 _up이 붙는다.
 * - 꾸밈 번호는 벽 빛깔, 깔개, 소파와 침대, 벽난로 자리의 가구, 벽 액자를 바꾼다. 방의 짜임(문, 계단, 걸을 수 있는 길)은 견본마다 같다.
 * - 사람 자리(자리만 정함, 사람은 넣지 않음): 집은 CITY_HOME_SPOTS의 견본별 칸, 가게 주인은 계산대 뒤 CITY_SHOP_SPOT. 방 안쪽 (0, 0)부터 센 칸이다.
 * 칸 수와 자리는 모두 제가 정한 것.
 */

type Piece = NonNullable<RoomDef['furniture']>[number];
type Zone = NonNullable<RoomDef['zones']>[number];
type Floor = Zone[4];
type Look = RoomDef['look'];

export type HouseKind = 'two' | 'floor' | 'studio';
type Style = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

/**
 * 동네의 집들: 맵 id, 견본, 꾸밈 번호. 차례는 바깥 맵의 집 차례(hills/cityhomes.ts의 buildings)다.
 * 견본은 바깥 그림에 맞춘다: 두 층으로 그려진 집은 두 층 집, 낮은 집은 좌식 집, 지붕창이 있는 집은 작업실 집.
 * 꾸밈 번호 4부터는 벽 빛깔은 0~3을 다시 쓰고 가구와 깔개는 한 칸씩 밀려, 같은 견본의 다른 집과 겹치지 않는다(pick).
 */
export const CITY_HOUSES = [
  { id: 'ch_h01', kind: 'floor', style: 0 },
  { id: 'ch_h02', kind: 'two', style: 0 },
  { id: 'ch_h03', kind: 'floor', style: 1 },
  { id: 'ch_h04', kind: 'two', style: 1 },
  { id: 'ch_h05', kind: 'studio', style: 0 },
  { id: 'ch_h06', kind: 'two', style: 2 },
  { id: 'ch_h07', kind: 'studio', style: 1 },
  { id: 'ch_h08', kind: 'two', style: 3 },
  { id: 'ch_h09', kind: 'floor', style: 2 },
  { id: 'ch_h10', kind: 'two', style: 4 },
  { id: 'ch_h11', kind: 'floor', style: 3 },
  { id: 'ch_h12', kind: 'studio', style: 2 },
  { id: 'ch_h13', kind: 'floor', style: 4 },
  { id: 'ch_h14', kind: 'two', style: 5 },
  { id: 'ch_h15', kind: 'floor', style: 5 },
  { id: 'ch_h16', kind: 'two', style: 6 },
  { id: 'ch_h17', kind: 'studio', style: 3 },
  { id: 'ch_h18', kind: 'floor', style: 6 },
] as const satisfies readonly { id: string; kind: HouseKind; style: Style }[];

type House = (typeof CITY_HOUSES)[number];
type UpId = { [H in House as H['kind'] extends 'floor' ? never : `${H['id']}_up`]: true };
export type CityHomeRoomId = House['id'] | keyof UpId | 'ch_shop';

/** 집에 사는 사람이 서는 칸(견본마다 같음, 1층) */
export const CITY_HOME_SPOTS: Readonly<Record<HouseKind, readonly [number, number]>> = { two: [7, 1], floor: [6, 4], studio: [6, 4] };
/** 가게 주인이 서는 칸(계산대 뒤) */
export const CITY_SHOP_SPOT: readonly [number, number] = [13, 1];

/** 집들이 나가는 바깥 맵 */
const OUT = 'cityhomes';

/** 꾸밈 번호로 고른다. 벽 빛깔(wall)은 번호를 넷으로 나눈 나머지로, 그 밖은 4부터 한 칸씩 밀어 고른다. */
const pick = <T>(list: readonly T[], style: number, wall = false): T => list[(wall ? style & 3 : style + (style >> 2)) % list.length];

// ───────── 가. 두 층 집 ─────────
// 1층 14 × 12: 뒤 오른쪽 벽을 따라 계단, 부엌, 냉장고와 창 아래 조리대. 부엌 앞에 식탁, 왼쪽 벽난로 둘레가 거실, 문 앞이 현관이다.
// 2층 12 × 10: 계단 구멍 옆으로 침대와 옷장, 왼쪽 벽에 책상, 왼쪽 앞이 볕 드는 창가다.

const TWO_LOOK: readonly Look[] = ['house_cream', 'house_sage', 'house_blue', 'house_rose'];
const TWO_RUG: readonly Floor[] = ['red_rug', 'green_rug', 'navy_rug', 'mustard_rug'];
const TWO_KITCHEN: readonly Floor[] = ['mint_check', 'terra', 'blue_check', 'cream_tile'];
/** 벽난로 자리(왼쪽 벽 두 칸, +x를 봄)에 놓는 것 */
const HEARTH = ['rd_fireplace_2', 'rd_piano_upright_2', 'rd_fireplace_2', 'rd_tv_big_2'] as const;
const SOFA3 = ['rd_sofa_long_1', 'rd_sofa_long_1', 'rd_sofa_long_1', 'rd_sofa_long_1'] as const;
const ARM = ['rd_armchair_2', 'rd_chair_rocking_2', 'rd_papasan_2', 'rd_armchair_2'] as const;
const BED2 = ['rd_bed_double_oak_1', 'rd_bed_double_white_1', 'rd_bed_low_1', 'rd_bed_double_white_1'] as const;
const PLANT = ['rd_plant_tall', 'rd_plant_palm', 'rd_plant_monstera', 'rd_plant_olive'] as const;

function twoDown(id: string, s: Style): RoomDef {
  return {
    name: '집 1층',
    size: [14, 12],
    look: pick(TWO_LOOK, s, true),
    out: { at: 8, to: OUT, art: 'wood' },
    steps: [{ x: 4, y: 0, to: `${id}_up`, label: '2층', stand: [0, 1] }],
    zones: [
      [5, 0, 13, 4, pick(TWO_KITCHEN, s)],
      [1, 5, 6, 9, pick(TWO_RUG, s)],
      [11, 7, 13, 9, 'slate'],
    ],
    walls: [
      // 뒤 오른쪽 벽: 계단과 부엌 장이 가리고, 조리대 위로 창
      ['right', 'sash', 10, 2],
      ['right', 'lamp', 12.6],
      // 뒤 왼쪽 벽: 창, 벽난로 위 큰 액자, 벽등
      ['left', 'sash', 1.5, 2],
      ['left', 'lamp', 4.6],
      ['left', 'frame', 7, 3 + (s % 2)],
      ['left', 'lamp', 9.4],
      ['left', 'frame', 10.5, s % 3],
      // 문이 난 벽(문은 y 7~9)
      ['frontRight', 'sash', 1, 2],
      ['frontRight', 'frame', 4, (s + 1) % 3],
      ['frontRight', 'lamp', 6.2],
      ['frontRight', 'clock', 10.8],
      // 앞 왼쪽 벽
      ['frontLeft', 'sash', 1.5, 2],
      ['frontLeft', 'frame', 5.5, 3],
      ['frontLeft', 'sash', 8, 2],
      ['frontLeft', 'lamp', 11.5],
    ],
    props: [
      ['city/ch-stairs', 1, 0, 3, 1],
      ['city/ch-kitchen', 5, 0, 4, 1],
      ['city/ch-dining', 10, 2, 2, 2],
    ],
    furniture: [
      [pick(PLANT, s), 0, 0],
      // 부엌
      ['rd_fridge_1', 9, 0],
      ['rd_kitchen_counter_1', 10, 0],
      ['rd_kitchen_counter_1', 11, 0],
      ['rd_microwave_1', 10, 0],
      ['rd_rice_cooker_1', 11, 0],
      ['rd_cabinet_dish_1', 12, 0],
      ['rd_trolley_1', 13, 0],
      ['rd_table_island_1', 6, 2],
      ['rd_fruit_bowl', 6, 2],
      ['rd_mug_1', 7, 2],
      ['rd_bar_stool', 6, 3],
      ['rd_bar_stool', 7, 3],
      // 거실: 벽난로 자리, 책장, 소파와 탁자
      ['rd_console_2', 0, 2],
      ['rd_vase_flowers', 0, 2],
      [pick(PLANT, s + 1), 0, 3],
      ['rd_bookshelf_tall_2', 0, 5],
      [pick(HEARTH, s), 0, 6],
      ['rd_bookshelf_tall_2', 0, 8],
      ['rd_basket_rattan', 0, 9],
      [pick(SOFA3, s), 3, 5],
      ['rd_table_coffee_2', 3, 7],
      ['rd_books_stack_1', 3, 7],
      ['rd_mug_2', 4, 7],
      [pick(ARM, s), 1, 8],
      ['rd_lamp_floor', 5, 5],
      ['rd_ottoman', 5, 8],
      ['rd_cat_sleep_1', 4, 9],
      // 현관
      ['rd_shoe_cabinet_1', 13, 5],
      ['rd_coat_rack', 12, 5],
      ['rd_doormat_2', 12, 8],
      ['rd_slippers_1', 11, 9],
      ['rd_umbrella_stand_1', 13, 10],
      // 앞쪽
      [pick(PLANT, s + 2), 0, 11],
      ['rd_toy_chest_1', 2, 11],
      ['rd_rug_flower', 3, 10],
      ['rd_rocking_horse_1', 5, 11],
      ['rd_plant_monstera', 7, 11],
      ['rd_bench_wood_2', 9, 11],
      ['rd_plant_palm', 13, 11],
    ],
  };
}

function twoUp(id: string, s: Style): RoomDef {
  return {
    name: '집 2층',
    size: [12, 10],
    look: pick(TWO_LOOK, s, true),
    steps: [{ x: 0, y: 0, to: id, label: '1층', stand: [4, 1] }],
    zones: [
      [6, 0, 11, 4, pick(TWO_RUG, s + 1)],
      [1, 6, 3, 8, 'sun'],
    ],
    walls: [
      ['right', 'sash', 4.5, 2],
      ['right', 'frame', 8, 3 + ((s + 1) % 2)],
      ['right', 'lamp', 6.7],
      ['right', 'lamp', 10.3],
      ['left', 'shelf', 2, 2],
      ['left', 'frame', 4.5, s % 3],
      ['left', 'sash', 6, 3],
      ['frontRight', 'sash', 1.5, 2],
      ['frontRight', 'frame', 5, 3],
      ['frontRight', 'sash', 7, 2],
      ['frontLeft', 'sash', 1.5, 2],
      ['frontLeft', 'frame', 5.5, (s + 2) % 3],
      ['frontLeft', 'sash', 8, 2],
    ],
    props: [['city/ch-well', 1, 0, 3, 1]],
    furniture: [
      // 침대 둘레
      ['rd_bookcase_small_1', 4, 0],
      ['rd_plant_round', 4, 0],
      ['rd_dresser_white_1', 5, 0],
      ['rd_photo_stand_1', 5, 0],
      ['rd_vanity_1', 6, 0],
      ['rd_nightstand_1', 7, 0],
      ['rd_lamp_desk', 7, 0],
      [pick(BED2, s), 8, 0],
      ['rd_nightstand_1', 10, 0],
      ['rd_clock_desk', 10, 0],
      ['rd_wardrobe_oak_1', 11, 0],
      ['rd_bench_wood_2', 8, 2],
      ['rd_mirror_stand_1', 11, 2],
      ['rd_slippers_1', 7, 2],
      // 책상
      ['rd_bookshelf_tall_2', 0, 2],
      ['rd_desk_hutch_2', 0, 3],
      ['rd_laptop_on_2', 0, 4],
      ['rd_chair_office_4', 1, 3],
      // 볕 드는 창가
      ['rd_daybed_2', 0, 6],
      [pick(PLANT, s), 0, 8],
      ['rd_cat_sit_1', 2, 7],
      ['rd_table_marble', 1, 9],
      ['rd_books_stack_2', 1, 9],
      [pick(ARM, s + 1), 0, 9],
      // 앞쪽
      ['rd_laundry_basket', 11, 9],
      ['rd_rack_clothes_2', 8, 9],
      ['rd_plant_monstera', 5, 9],
      ['rd_lamp_floor', 11, 5],
      ['rd_rug_round', 5, 5],
      ['rd_beanbag', 4, 6],
      ['rd_toy_chest_1', 3, 9],
      ['rd_bear', 3, 9],
    ],
  };
}

// ───────── 나. 한 층 좌식 집 ─────────
// 14 × 12: 뒤 왼쪽이 부엌(타일), 뒤 오른쪽이 안방(장판, 병풍 앞에 요), 가운데 마루에 다과상, 왼쪽 앞이 작은 서재다. 방 사이는 창호 칸막이와 바닥으로 나눈다.

const FLOOR_ROOM: readonly Floor[] = ['ondol', 'straw', 'ondol', 'straw'];
const FLOOR_KITCHEN: readonly Floor[] = ['slate', 'terra', 'blue_check', 'mint_check'];
const FLOOR_STUDY: readonly Floor[] = ['navy_rug', 'green_rug', 'red_rug', 'cream_rug'];
const FLOOR_TV = ['rd_tv_big_1', 'rd_tv_stand_low_1', 'rd_tv_big_1', 'rd_tv_stand_low_1'] as const;

function floorHome(s: Style): RoomDef {
  return {
    name: '집',
    size: [14, 12],
    look: 'hanok',
    out: { at: 8, to: OUT, art: 'wood' },
    zones: [
      [0, 0, 3, 5, pick(FLOOR_KITCHEN, s)],
      [9, 0, 13, 4, pick(FLOOR_ROOM, s)],
      [0, 7, 3, 11, pick(FLOOR_STUDY, s)],
      [11, 7, 13, 9, 'concrete'],
    ],
    walls: [
      ['right', 'post', 4.2],
      ['right', 'frame', 6, 3 + (s % 2)],
      ['right', 'post', 8.5],
      ['right', 'shoji', 9, 2],
      ['right', 'lamp', 13.4],
      ['left', 'post', 5.6],
      ['left', 'shoji', 5.8, 1],
      ['left', 'post', 6.9],
      ['left', 'sash', 9, 2],
      ['frontRight', 'shoji', 1, 3],
      ['frontRight', 'post', 5.5],
      ['frontRight', 'lamp', 6.2],
      ['frontRight', 'frame', 10.8, s % 3],
      ['frontLeft', 'sash', 1, 2],
      ['frontLeft', 'post', 4.5],
      ['frontLeft', 'shoji', 6, 3],
      ['frontLeft', 'post', 10],
      ['frontLeft', 'sash', 11, 2],
    ],
    props: [
      // 부엌
      ['city/ch-kitchen-x', 0, 1, 1, 4],
      ['city/ch-jars', 0, 0, 1, 1],
      // 칸막이: 안방 옆과 서재 위(부엌과 안방 앞은 바닥으로만 나눈다)
      ['city/ch-screen-x', 8, 0, 1, 3],
      ['city/ch-screen', 1, 6, 3, 1],
      // 안방의 병풍, 마루의 다과상
      ['city/ch-byeong', 11, 0, 2, 1],
      ['city/ch-tea', 5, 6, 2, 2],
      ['city/ch-trunk', 13, 11, 1, 1],
    ],
    furniture: [
      // 부엌
      ['rd_fridge_1', 1, 0],
      ['rd_cupboard_kitchen_1', 2, 0],
      ['rd_kettle_1', 2, 0],
      ['rd_fruit_bowl', 3, 0],
      ['rd_table_low', 2, 3],
      ['rd_cushion_check', 2, 4],
      ['rd_fridge_kimchi_2', 0, 5],
      // 마루
      [pick(FLOOR_TV, s), 5, 0],
      ...(s % 2 ? ([['rd_tv_small_1', 5, 0], ['rd_bonsai', 6, 0]] as Piece[]) : []),
      ['rd_plant_bamboo_1', 7, 0],
      ['rd_bookcase_small_1', 4, 0],
      ['rd_radio_1', 4, 0],
      ['rd_floor_chair_3', 5, 3],
      ['rd_floor_chair_3', 6, 3],
      ['rd_lantern_paper', 7, 4],
      ['rd_baduk', 6, 9],
      ['rd_cushion_rose', 5, 9],
      ['rd_cushion_check', 7, 9],
      ['rd_chest_wood_1', 5, 11],
      [pick(PLANT, s), 6, 11],
      // 안방
      ['rd_chest_bandaji_1', 9, 0],
      ['rd_lamp_moon', 9, 0],
      ['rd_wardrobe_oak_1', 10, 0],
      ['rd_lantern_paper', 13, 0],
      ['rd_futon_yo_1', 11, 1],
      ['rd_futon_yo_1', 12, 1],
      ['rd_vanity_4', 13, 4],
      ['rd_basket_rattan', 9, 4],
      ['rd_table_low', 9, 3],
      ['rd_candle', 9, 3],
      // 서재
      ['rd_plant_bamboo_1', 0, 6],
      ['rd_bookshelf_tall_2', 0, 7],
      ['rd_bookshelf_tall_2', 0, 8],
      ['rd_desk_low_2', 0, 9],
      ['rd_books_stack_1', 0, 9],
      ['rd_floor_chair_4', 1, 9],
      ['rd_desk_low_2', 0, 10],
      ['rd_lamp_desk', 0, 10],
      ['rd_chest_bandaji_2', 0, 11],
      ['rd_globe', 0, 11],
      ['rd_cushion_rose', 2, 10],
      // 현관
      ['rd_shoe_cabinet_1', 13, 6],
      ['rd_doormat_2', 12, 8],
      ['rd_slippers_1', 11, 8],
      ['rd_umbrella_stand_1', 13, 10],
      ['rd_plant_bamboo_1', 9, 11],
      ['rd_bench_wood_2', 10, 11],
    ],
  };
}

// ───────── 다. 작업실 집 ─────────
// 1층 12 × 12: 뒤 왼쪽이 작업실(작업대와 큰 탁자), 뒤 오른쪽이 작은 부엌, 왼쪽 앞이 거실이다. 구석의 사다리로 다락에 오른다.
// 다락 10 × 8: 침대와 트렁크, 볕이 떨어지는 가운데, 오래된 물건들.

const STUDIO_RUG: readonly Floor[] = ['mustard_rug', 'navy_rug', 'green_rug', 'rose_rug'];
/** 작업실 가운데(2 × 2 자리 (3, 3))와 그 옆에 놓는 것: 목공, 그림, 음악, 책 */
const STUDIO_CRAFT: readonly (readonly Piece[])[] = [
  [['rd_table_big', 3, 3], ['rd_books_stack_1', 3, 3], ['rd_mug_1', 4, 4], ['rd_plant_succulent', 4, 3], ['rd_stool_round', 5, 3], ['rd_easel_1', 2, 6]],
  [['rd_table_big', 3, 3], ['rd_vase_flowers', 3, 3], ['rd_mug_2', 4, 4], ['rd_easel_1', 2, 6], ['rd_easel_2', 5, 3], ['rd_stool_round', 3, 6]],
  [['rd_drum_set_1', 3, 3], ['rd_cello_1', 5, 3], ['rd_guitar_stand_1', 2, 6], ['rd_speaker_tall_1', 5, 5]],
  [['rd_table_big', 3, 3], ['rd_globe', 3, 3], ['rd_books_stack_2', 4, 3], ['rd_laptop_on_1', 3, 4], ['rd_chair_office_1', 5, 4], ['rd_telescope_1', 2, 6]],
];

function studioDown(id: string, s: Style): RoomDef {
  return {
    name: '작업실 집',
    size: [12, 12],
    look: 'atelier',
    out: { at: 6, to: OUT, art: 'wood' },
    steps: [{ x: 1, y: 0, to: `${id}_up`, label: '다락', stand: [1, 1] }],
    zones: [
      [6, 0, 11, 2, 'mint_check'],
      [0, 7, 6, 11, 'walnut'],
      [1, 8, 4, 10, pick(STUDIO_RUG, s)],
    ],
    walls: [
      ['right', 'sash', 6.5, 2],
      ['right', 'shelf', 9, 2],
      ['right', 'lamp', 5.4],
      ['left', 'sash', 4.5, 2],
      ['left', 'frame', 8, 3 + (s % 2)],
      ['left', 'frame', 9.6, s % 3],
      ['left', 'lamp', 10.6],
      ['frontRight', 'sash', 1, 2],
      ['frontRight', 'lamp', 3.8],
      ['frontRight', 'frame', 9, (s + 1) % 3],
      ['frontRight', 'sash', 10, 1],
      ['frontLeft', 'sash', 1.5, 2],
      ['frontLeft', 'frame', 5, 3],
      ['frontLeft', 'sash', 8, 3],
    ],
    props: [
      ['city/ch-ladder', 0, 0, 1, 1],
      ['city/pk-r-tools', 2, 0, 2, 1],
      ['city/ch-bench-x', 0, 1, 1, 3],
      ['city/ch-stock-x', 0, 4, 1, 2],
    ],
    furniture: [
      // 작업실
      ['rd_shelf_ladder_1', 4, 0],
      ['rd_stool_round', 1, 2],
      ['rd_box_cardboard', 0, 6],
      ...pick(STUDIO_CRAFT, s),
      // 부엌
      ['rd_plant_tall', 5, 0],
      ['rd_kitchen_sink_1', 6, 0],
      ['rd_kitchen_stove_1', 7, 0],
      ['rd_kitchen_counter_1', 8, 0],
      ['rd_kettle_1', 8, 0],
      ['rd_fridge_1', 9, 0],
      ['rd_cupboard_kitchen_1', 10, 0],
      ['rd_cookie_jar', 10, 0],
      ['rd_table_cafe', 8, 2],
      ['rd_chair_wood_2', 7, 2],
      ['rd_chair_wood_4', 9, 2],
      // 거실
      ['rd_bookshelf_tall_2', 0, 7],
      ['rd_sofa_two_2', 0, 8],
      [pick(PLANT, s), 0, 10],
      ['rd_table_coffee_1', 2, 8],
      ['rd_mug_1', 2, 8],
      ['rd_books_stack_1', 2, 9],
      ['rd_armchair_1', 4, 7],
      ['rd_lamp_arc_2', 1, 7],
      ['rd_heater_round_on', 4, 10],
      ['rd_console_2', 0, 11],
      ['rd_record_player_2', 0, 11],
      ['rd_guitar_stand_1', 2, 11],
      [pick(PLANT, s + 1), 5, 11],
      // 현관
      ['rd_coat_rack', 11, 3],
      ['rd_doormat_2', 10, 6],
      ['rd_shoe_cabinet_1', 11, 8],
      ['rd_plant_palm', 11, 11],
      ['rd_bike_indoor_1', 8, 11],
      ['rd_rack_clothes_2', 8, 9],
    ],
  };
}

function studioUp(id: string, s: Style): RoomDef {
  return {
    name: '다락',
    size: [10, 8],
    look: 'attic',
    steps: [{ x: 1, y: 0, to: id, label: '1층', stand: [1, 1] }],
    zones: [
      [3, 3, 5, 5, 'sun'],
      [5, 0, 8, 3, pick(STUDIO_RUG, s + 1)],
    ],
    walls: [
      ['right', 'sash', 2.5, 2],
      ['right', 'frame', 8.5, s % 3],
      ['left', 'sash', 4, 2],
      ['frontRight', 'sash', 3, 2],
      ['frontLeft', 'sash', 4, 2],
    ],
    props: [
      ['city/ch-hatch', 0, 0, 1, 1],
      ['city/ch-trunk', 7, 2, 1, 1],
      ['city/ch-trunk', 0, 7, 1, 1],
    ],
    furniture: [
      ['rd_bookcase_small_1', 2, 0],
      ['rd_lamp_mushroom', 2, 0],
      ['rd_nightstand_1', 5, 0],
      ['rd_lamp_moon', 5, 0],
      ['rd_bed_iron_1', 6, 0],
      ['rd_chest_wood_1', 7, 0],
      ['rd_wardrobe_oak_1', 8, 0],
      ['rd_box_cardboard', 9, 0],
      ['rd_bookcase_small_2', 0, 2],
      ['rd_bookcase_small_2', 0, 3],
      ['rd_telescope_2', 0, 5],
      ['rd_beanbag', 2, 4],
      ['rd_cat_sleep_1', 4, 4],
      ['rd_rocking_horse_1', 9, 3],
      ['rd_toy_chest_1', 9, 4],
      ['rd_box_cardboard', 9, 6],
      ['rd_box_cardboard', 9, 7],
      ['rd_box_cardboard', 8, 7],
      [pick(PLANT, s), 3, 7],
      ['rd_guitar_stand_1', 5, 7],
      ['rd_lamp_floor', 0, 6],
    ],
  };
}

// ───────── 동네 가게 ─────────
// 16 × 12: 뒤 오른쪽 벽을 따라 냉장 진열장, 음료 냉장고, 아이스크림 통, 창고 문과 쌓인 상자. 왼쪽 벽이 채소와 과일, 가운데가 진열대 세 줄,
// 문 위쪽이 계산대(주인 자리는 그 뒤 (13, 1)), 왼쪽 앞이 창가의 작은 탁자다.
const SHOP: RoomDef = {
  name: '동네 가게',
  size: [16, 12],
  look: 'grocery',
  out: { at: 6, to: OUT, art: 'shop' },
  zones: [
    [0, 1, 1, 7, 'straw'],
    [0, 8, 2, 11, 'walnut'],
    [11, 0, 15, 3, 'honey'],
    [13, 5, 15, 7, 'green_rug'],
  ],
  walls: [
    ['right', 'door', 8, 1],
    ['right', 'lamp', 11.4],
    ['right', 'shelf', 12, 3],
    ['left', 'lamp', 0.6],
    ['left', 'sash', 8.5, 2],
    ['left', 'lamp', 11.2],
    ['frontRight', 'sash', 1, 3],
    ['frontRight', 'sash', 8.5, 3],
    ['frontLeft', 'sash', 2, 3],
    ['frontLeft', 'clock', 6.5],
    ['frontLeft', 'frame', 8, 2],
    ['frontLeft', 'sash', 10, 3],
  ],
  props: [
    // 뒤 오른쪽 벽
    ['city/ch-sacks', 0, 0, 1, 1],
    ['city/ch-chiller', 1, 0, 3, 1],
    ['city/ch-drinks', 4, 0, 2, 1],
    ['city/ch-freezer', 6, 0, 2, 1],
    ['city/ch-stock', 9, 0, 2, 1],
    // 왼쪽 벽: 채소와 과일
    ['city/ch-produce-x', 0, 2, 1, 3],
    ['city/ch-fruit-x', 0, 5, 1, 2],
    // 진열대 세 줄
    ['city/ch-gondola-a', 3, 3, 3, 1],
    ['city/ch-gondola-b', 6, 3, 3, 1],
    ['city/ch-gondola-b', 3, 6, 3, 1],
    ['city/ch-gondola-c', 6, 6, 3, 1],
    ['city/ch-gondola-c', 3, 9, 3, 1],
    ['city/ch-gondola-a', 6, 9, 3, 1],
    // 계산대와 문 둘레
    ['city/ch-checkout', 12, 2, 3, 1],
    ['city/ch-baskets', 14, 8, 1, 1],
    ['city/ch-baskets', 14, 4, 1, 1],
    ['city/ch-sacks', 11, 11, 1, 1],
    ['city/pk-r-crates', 12, 11, 1, 1],
  ],
  furniture: [
    ['rd_plant_tall', 11, 0],
    ['rd_stool_round', 13, 0],
    ['rd_box_cardboard', 15, 0],
    ['rd_box_cardboard', 0, 7],
    // 창가의 작은 탁자
    ['rd_stool_round', 0, 8],
    ['rd_table_cafe', 0, 9],
    ['rd_vase_flowers', 0, 9],
    ['rd_stool_round', 0, 10],
    ['rd_plant_monstera', 0, 11],
    ['rd_doormat_2', 14, 6],
    ['rd_trolley_1', 10, 4],
    ['rd_plant_palm', 15, 11],
    ['rd_water_cooler_1', 15, 9],
    ['rd_bench_wood_2', 8, 11],
  ],
};

/** 집 목록에서 방을 만든다: 집마다 1층 맵, 두 층 집과 작업실 집은 위층 맵(_up)도 하나씩 */
function houseRooms(): Record<string, RoomDef> {
  const rooms: Record<string, RoomDef> = {};
  for (const { id, kind, style } of CITY_HOUSES) {
    if (kind === 'two') {
      rooms[id] = twoDown(id, style);
      rooms[`${id}_up`] = twoUp(id, style);
    } else if (kind === 'studio') {
      rooms[id] = studioDown(id, style);
      rooms[`${id}_up`] = studioUp(id, style);
    } else rooms[id] = floorHome(style);
  }
  return rooms;
}

export const CITYHOME_ROOMS = { ...houseRooms(), ch_shop: SHOP } as Record<CityHomeRoomId, RoomDef>;
