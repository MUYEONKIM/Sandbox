/**
 * 시작마을 B2 소품을 꾸미기 장식품으로(2026-12-12, 꾸미기 아이템 목록 docs/balance/ITS_NPC_DESIGN/TOWN_DECOR_ITEMS_B2_1212.md 2절, 처음부터 무제한).
 * art-source/town-b2/props/make_town_decor_ts.py가 만드는 파일이다(그림·프레임은 make_town_props.py). 손으로 고치면 다시 만들 때 사라진다.
 * - 그림은 시작마을에 세우는 public/sprites/town/*.png와 같고, 시트 room/room-decor-town.png에 내용 상자로 잘라 넣었다.
 *   frame = [x, y, 너비, 높이, ax, ay, 칸 a, 칸 b], (ax, ay)는 차지한 칸들의 가운데 바닥(방 꾸미기 장식품과 같은 규칙).
 * - 여러 칸 것은 방향마다 id: _1 앞이 +y, _2 +x(좌우 뒤집은 그림), _3 −y(뒷모습), _4 −x(뒷모습을 뒤집은 그림). R은 TOWN_DECOR_NEXT 차례.
 *   정원 난간·작은 석재 화단은 앞뒤가 같아 _1·_2 두 방향이다(돌린 보기에서는 같은 축 반대 방향 그림을 그대로 씀, facing.ts).
 * - 한 칸 것은 한 방향(id 그대로, 제가 정한 것: 기획 문서의 '좌우 뒤집기'는 아직 넣지 않음).
 * - 눈 판: 크리스마스 동안 시작마을에서는 TOWN_SNOW_FRAMES의 프레임으로 그린다(GameScene dressBlock, 프레임은 처음 쓸 때 닮).
 */

export const TOWN_DECOR_SHEET = 'room/room-decor-town' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: true, art: { kind: 'room', sheet: TOWN_DECOR_SHEET, slot: 'floor', frame } }) as const;

/** 블록 정의(blocks.ts BLOCKS에 합침) */
export const TOWN_DECOR_BLOCKS = {
  planter_fence: prop('울타리 화분', [0, 0, 32, 27, 16, 18, 1, 1]),
  planter_stone: prop('돌 화분', [33, 0, 32, 30, 16, 21, 1, 1]),
  garden_rail_1: prop('정원 난간', [66, 0, 40, 30, 22, 21, 2, 1]),
  garden_rail_2: prop('정원 난간', [107, 0, 40, 30, 18, 21, 1, 2]),
  bollard: prop('볼라드', [148, 0, 8, 17, 4, 14, 1, 1]),
  trash_bin: prop('쓰레기통', [157, 0, 14, 20, 7, 16, 1, 1]),
  aframe_board: prop('입간판', [172, 0, 16, 18, 8, 14, 1, 1]),
  crate_apple: prop('사과 상자', [189, 0, 18, 14, 9, 9, 1, 1]),
  crate_pear: prop('배 상자', [208, 0, 18, 15, 9, 10, 1, 1]),
  crate_stack: prop('채소 상자 더미', [227, 0, 18, 21, 9, 16, 1, 1]),
  basket_veg: prop('채소 바구니', [0, 31, 13, 12, 6, 8, 1, 1]),
  bed_stone_2x1_1: prop('석재 화단(작은)', [14, 31, 48, 33, 24, 20, 2, 1]),
  bed_stone_2x1_2: prop('석재 화단(작은)', [63, 31, 48, 33, 24, 20, 1, 2]),
  bed_stone_2x2: prop('석재 화단(큰)', [112, 31, 64, 43, 32, 26, 2, 2]),
  street_tree: prop('가로수', [177, 31, 57, 84, 29, 76, 1, 1]),
  bike_rack_1: prop('자전거 거치대', [0, 116, 48, 36, 24, 24, 2, 1]),
  bike_rack_2: prop('자전거 거치대', [49, 116, 48, 36, 24, 24, 1, 2]),
  bike_rack_3: prop('자전거 거치대', [98, 116, 48, 38, 24, 26, 2, 1]),
  bike_rack_4: prop('자전거 거치대', [147, 116, 48, 38, 24, 26, 1, 2]),
  fruit_stand_1: prop('과일 진열대', [196, 116, 48, 45, 24, 32, 1, 2]),
  fruit_stand_2: prop('과일 진열대', [0, 162, 48, 45, 24, 32, 2, 1]),
  fruit_stand_3: prop('과일 진열대', [49, 162, 48, 42, 24, 29, 1, 2]),
  fruit_stand_4: prop('과일 진열대', [98, 162, 48, 42, 24, 29, 2, 1]),
};

/** R 돌리기 다음 방향 */
export const TOWN_DECOR_NEXT: Readonly<Record<string, string>> = {
  garden_rail_1: 'garden_rail_2',
  garden_rail_2: 'garden_rail_1',
  bed_stone_2x1_1: 'bed_stone_2x1_2',
  bed_stone_2x1_2: 'bed_stone_2x1_1',
  bike_rack_1: 'bike_rack_2',
  bike_rack_2: 'bike_rack_3',
  bike_rack_3: 'bike_rack_4',
  bike_rack_4: 'bike_rack_1',
  fruit_stand_1: 'fruit_stand_2',
  fruit_stand_2: 'fruit_stand_3',
  fruit_stand_3: 'fruit_stand_4',
  fruit_stand_4: 'fruit_stand_1',
};

/** 인벤토리 꾸미기 탭(바깥 장식품 다음)에 내는 차례(방향 있는 것은 첫 방향만) */
export const TOWN_DECOR_TAB = ['planter_fence', 'planter_stone', 'garden_rail_1', 'bollard', 'trash_bin', 'aframe_board', 'crate_apple', 'crate_pear', 'crate_stack', 'basket_veg', 'bed_stone_2x1_1', 'bed_stone_2x2', 'street_tree', 'bike_rack_1', 'fruit_stand_1'] as const;

/** 눈 판 프레임(같은 시트). 이름은 '<id>-snow' */
export const TOWN_SNOW_FRAMES: Readonly<Record<string, Frame>> = {
  planter_fence: [147, 162, 32, 28, 16, 19, 1, 1],
  planter_stone: [180, 162, 32, 31, 16, 22, 1, 1],
  garden_rail_1: [213, 162, 40, 31, 22, 22, 2, 1],
  garden_rail_2: [0, 208, 40, 31, 18, 22, 1, 2],
  bed_stone_2x1_1: [41, 208, 48, 34, 24, 21, 2, 1],
  bed_stone_2x1_2: [90, 208, 48, 34, 24, 21, 1, 2],
  bed_stone_2x2: [139, 208, 64, 44, 32, 27, 2, 2],
  street_tree: [0, 253, 57, 84, 29, 76, 1, 1],
};
