import type { SpriteName } from '../../art/sprites';
import type { RoomDef } from '../cityRooms';

/**
 * 백화점 네 층과 옥상 정원(2026-12-30 "백화점이 너무 작고 휑하다"). 자리는 모두 제가 정한 것이다.
 * - 네 층은 모두 40 × 32칸이고 같은 자리에 같은 것이 있다: 엘리베이터(뒤 오른쪽 벽 x 36), 에스컬레이터 두 대(x 26~34, y 8과 y 22), 가운데 뚫린 바닥(x 14~24, y 10~20).
 * - 에스컬레이터는 층마다 하나는 오르고 하나는 내려가는 구멍이다. 두 줄 가운데 y가 작은 줄이 오르는 줄이다(game/storeLife.ts가 디딤판을 돌리고 사람을 태운다).
 * - 1층 가운데는 분수이고, 2층과 3층은 그 위가 뚫려 난간 너머로 아래층이 보인다(well, art/interior.ts paintWell).
 * - 옥상은 하늘이 트인 32 × 28칸이고 난간 밖은 game/roofView.ts가 그린다.
 * 엘리베이터 창에는 여기 적은 차례(위층부터)로 뜬다.
 */
type Prop = readonly [sprite: SpriteName, x: number, y: number, w: number, d: number];
type Piece = readonly [id: string, x: number, y: number];

/** 에스컬레이터 두 대의 자리(왼쪽 위 칸)와 크기, 뚫린 바닥 */
const NORTH = { x: 26, y: 8 } as const;
const SOUTH = { x: 26, y: 22 } as const;
const WELL = [14, 10, 24, 20] as const;

type Slot = { readonly x: number; readonly y: number };
const rising = ({ x, y }: Slot) => [[x, y, x + 7, y], [x, y + 1, x + 8, y + 1]] as const;
const sinking = ({ x, y }: Slot) => [[x, y, x + 8, y], [x + 1, y + 1, x + 8, y + 1]] as const;
/** 오르는 에스컬레이터: 밟는 칸은 아래 끝(x + 8), 위층에서는 위 끝 앞 칸에 선다 */
const up = (s: Slot, to: string, label: string, stand: readonly [number, number] = [s.x - 1, s.y]) => ({ x: s.x + 8, y: s.y, to, label, stand }) as const;
const down = (s: Slot, to: string, label: string, stand: readonly [number, number] = [s.x + 9, s.y + 1]) => ({ x: s.x, y: s.y + 1, to, label, stand }) as const;
const lift = (floor: string) => ({ x: 36, y: 1, group: 'depart', floor, stand: [36, 2] }) as const;

const row = (sprite: SpriteName, w: number, d: number, ...at: readonly (readonly [number, number])[]): Prop[] => at.map(([x, y]) => [sprite, x, y, w, d]);
const pieces = (id: string, ...at: readonly (readonly [number, number])[]): Piece[] => at.map(([x, y]) => [id, x, y]);

/** 뚫린 바닥을 두른 난간. 앞뒤 두 줄이 모서리를 접어 감싼다. */
const RAILS: Prop[] = [
  ['city/st-r-rail-a', 14, 20, 11, 1], ['city/st-r-rail-b', 14, 10, 11, 1],
  ['city/st-r-rail-c-x', 24, 11, 1, 9], ['city/st-r-rail-d-x', 14, 11, 1, 9],
];

/** 층의 벽: 기둥 사이마다 창 하나와 벽등. 엘리베이터 자리(뒤 오른쪽 벽 x 35~38)는 비운다. */
function storeWall(side: 'left' | 'right' | 'frontLeft' | 'frontRight', len: number, pane: 'tallwin' | 'sash' | 'frame', skip: readonly [number, number] = [99, 99]) {
  const out: (readonly [typeof side, 'pillar' | 'tallwin' | 'lamp' | 'sash' | 'frame', number, number?])[] = [];
  for (let at = 0; at + 1 <= len; at += 6) {
    if (at < skip[0] || at > skip[1]) out.push([side, 'pillar', at]);
    if (at + 6 > len || (at + 6 > skip[0] && at < skip[1])) continue;
    if (pane === 'frame') out.push([side, 'frame', at + 3, 3 + ((at / 6) % 3)]);
    else out.push([side, pane, at + 1.2, 4]);
    out.push([side, 'lamp', at + 5.6]);
  }
  return out;
}
const DOORSIDE = [12, 19] as const;

export const STORE_ROOMS = {
  down_roof: {
    name: '옥상 정원',
    size: [32, 28],
    look: 'rooftop',
    steps: [down({ x: 20, y: 24 }, 'down_depart_3f', '3층', [35, 9])],
    lift: { x: 29, y: 1, group: 'depart', floor: '옥상 정원', stand: [29, 2] },
    escalators: [{ kind: 'down', x: 20, y: 24 }],
    zones: [
      // 연못 정원, 온실 찻집, 장미 길, 음악대, 별 보는 잔디
      [0, 0, 11, 9, 'lawn'], [2, 2, 8, 7, 'pond'], [13, 0, 26, 7, 'deck'], [0, 12, 8, 27, 'lawn'], [2, 13, 5, 27, 'garden_path'],
      [10, 9, 21, 20, 'star'], [23, 10, 31, 21, 'lawn'], [9, 22, 18, 27, 'deck'], [27, 0, 31, 5, 'marble'],
    ],
    props: [
      ['city/tw-lift', 29, 0, 2, 1],
      // 연못과 돌다리
      ['land/fm-bridge', 4, 4, 3, 2], ['land/y-weep', 0, 0, 3, 3], ['city/pk-rocks', 8, 2, 1, 1], ['city/pk-rocks', 2, 7, 1, 1], ['city/pk-reeds', 7, 2, 1, 1], ['city/pk-reeds', 3, 7, 1, 1],
      ['city/pk-lotus', 3, 3, 1, 1], ['city/pk-lotus', 7, 6, 1, 1], ['city/pk-lotus', 5, 6, 1, 1], ['ruin/f-lotus', 6, 3, 1, 1],
      ['city/dt-bench', 10, 3, 1, 1], ['city/dt-bench', 10, 6, 1, 1], ['city/pk-hydrangea', 9, 0, 1, 1], ['city/pk-hydrangea', 10, 0, 1, 1], ['city/pk-hydrangea', 0, 5, 1, 1], ['city/pk-hydrangea', 0, 8, 1, 1],
      // 온실 찻집
      ['city/st-r-tea', 17, 0, 4, 4], ['city/dr-coffee', 22, 0, 2, 1], ['city/hm-potshelf', 13, 0, 1, 1], ['city/hm-potshelf', 25, 0, 1, 1],
      ['city/dt-parasol', 14, 3, 1, 1], ['city/dt-parasol', 15, 6, 1, 1], ['city/dt-parasol', 22, 4, 1, 1], ['city/dt-parasol', 25, 6, 1, 1], ['city/dt-parasol', 24, 2, 1, 1],
      // 장미 아치 길
      ...row('city/pk-roses', 1, 1, [0, 12], [1, 12], [6, 12], [7, 12], [0, 15], [1, 15], [6, 15], [7, 15], [0, 18], [1, 18], [6, 18], [7, 18], [0, 21], [1, 21], [6, 21], [7, 21], [0, 24], [7, 24]), ['city/st-r-gazebo', 2, 23, 4, 4],
      ...row('city/pk-topiary', 1, 1, [0, 13], [7, 13], [0, 19], [7, 19], [0, 25], [7, 25]),
      // 별을 보는 긴 의자와 망원경
      ['land/y-seat', 25, 12, 2, 1], ['land/y-seat', 28, 12, 2, 1], ['land/y-scope', 29, 15, 2, 2], ['land/y-scope', 1, 9, 2, 2], ['ruin/y-star', 24, 15, 1, 1], ['ruin/y-star', 27, 19, 1, 1], ['ruin/y-globe', 24, 19, 1, 1],
      // 음악대 무대
      ['city/pk-stage', 11, 24, 5, 3], ['city/pk-urn', 9, 27, 1, 1], ['city/pk-urn', 17, 27, 1, 1],
      // 회전목마 둘레
      ...row('city/bf-planter-a', 1, 1, [10, 9], [21, 9], [10, 20], [21, 20]), ...row('city/dt-lamp', 1, 1, [9, 11], [22, 11], [9, 18], [22, 18]),
      ['city/dt-bench', 13, 9, 1, 1], ['city/dt-bench', 18, 9, 1, 1], ['city/dt-seat', 13, 21, 1, 1], ['city/dt-seat', 18, 21, 1, 1],
      ...row('city/dt-tree', 1, 1, [12, 0], [31, 8], [31, 22], [31, 27], [8, 27]), ...row('city/dt-bed', 2, 1, [23, 21], [28, 21]),
      // 내려가는 구멍 앞 쉼터
      ...row('city/dt-parasol', 1, 1, [23, 27], [27, 26]), ...row('city/dt-bed', 2, 1, [24, 27], [28, 27]), ['city/pk-urn', 31, 20, 1, 1], ['city/dt-bench', 29, 24, 1, 1], ['city/pk-urn', 19, 27, 1, 1],
      ...row('city/pk-topiary', 1, 1, [27, 4], [31, 5]), ['city/pk-hydrangea', 9, 13, 1, 1], ['city/pk-hydrangea', 9, 16, 1, 1],
    ],
    closed: [...sinking({ x: 20, y: 24 }), [13, 12, 18, 17], [2, 2, 8, 7]],
    rides: [{
      id: 'roof-carousel', name: '옥상 회전목마', sprite: 'city/fr-blank', x: 13, y: 12, w: 6, d: 6, stand: [15, 18],
      car: 'city/fr-blank', spin: true, path: [[15, 18, 0], [15, 18, 0]], ms: 60000, to: { at: [15, 18] },
    }],
  },
  down_depart_3f: {
    name: '백화점 3층',
    size: [40, 32],
    look: 'store_toys',
    steps: [down(SOUTH, 'down_depart_2f', '2층'), up(NORTH, 'down_roof', '옥상 정원', [19, 25])],
    lift: lift('3층 장난감과 책'),
    escalators: [{ kind: 'up', ...NORTH }, { kind: 'down', ...SOUTH }],
    well: { area: WELL, below: 'down_depart_2f' },
    zones: [
      [10, 6, 37, 25, 'track'],
      [1, 1, 8, 9, 'sky_rug'], [12, 1, 22, 4, 'mustard_rug'], [1, 12, 8, 21, 'moss_rug'], [1, 24, 13, 30, 'cream_rug'], [16, 27, 24, 31, 'rose_rug'], [27, 27, 38, 31, 'blue_rug'], [27, 12, 35, 19, 'sky_rug'],
    ],
    walls: [
      ...storeWall('right', 40, 'frame', [35, 38]), ...storeWall('left', 32, 'sash'), ...storeWall('frontLeft', 40, 'sash'), ...storeWall('frontRight', 32, 'sash'),
      ['right', 'flags', 1, 8], ['right', 'flags', 13, 8], ['left', 'flags', 13, 8],
    ],
    props: [
      ['city/tw-lift', 36, 0, 2, 1], ...RAILS,
      // 장난감
      ['city/sc-r-toys', 1, 0, 2, 1], ['city/fr-r-prizes', 3, 0, 2, 1], ['city/sc-r-toys', 5, 0, 2, 1], ['city/fr-r-prizes', 7, 0, 2, 1], ['city/sc-r-toys-x', 0, 2, 1, 2], ['city/sc-r-toys-x', 0, 5, 1, 2],
      ['city/st-r-plush', 2, 3, 5, 5], ['city/fr-r-pony-x', 8, 7, 1, 2], ['city/fr-bunch', 9, 0, 1, 1], ['city/fr-bunch', 0, 9, 1, 1],
      // 배와 비행기 모형
      ['city/rv-r-model', 12, 0, 2, 1], ['city/tw-model', 15, 2, 2, 2], ['city/rv-r-model', 15, 0, 2, 1], ['land/w-mini', 19, 2, 2, 2], ['city/pk-r-case', 18, 0, 2, 1], ['city/sc-r-capsule', 21, 0, 1, 1], ['city/sc-r-capsule', 22, 0, 1, 1],
      ['city/dr-prize', 24, 0, 3, 1], ['city/sc-r-arttable', 28, 3, 2, 1], ['city/sc-r-arttable', 32, 3, 2, 1], ['city/ar-r-cardrack', 28, 0, 1, 1], ['city/sc-r-notes', 29, 0, 2, 1], ['city/sc-r-till', 32, 0, 2, 1],
      // 책
      ['city/ln-r-bookwall-x', 0, 12, 1, 3], ['city/ln-r-bookwall-x', 0, 15, 1, 3], ['city/ln-r-bookwall-x', 0, 18, 1, 3], ['city/ar-r-lowshelf', 3, 11, 2, 1], ['city/ar-r-lowshelf', 6, 11, 2, 1],
      ['city/sc-r-reading', 3, 14, 2, 2], ['city/sc-r-reading', 6, 17, 2, 2], ['city/ln-r-bookbin', 3, 20, 2, 1], ['city/ln-r-bookpile', 8, 13, 1, 1], ['city/sc-r-globe', 8, 20, 1, 1], ['city/ln-r-catbed', 2, 18, 1, 1],
      // 침대와 등이 놓인 견본 방
      ['city/dr-lowwall', 6, 24, 2, 1], ['city/dr-lowwall', 10, 24, 2, 1],
      // 부엌과 그릇
      ['city/ch-kitchen', 17, 28, 4, 1], ['city/ch-dining', 22, 29, 2, 2], ['city/lm-shelf-0', 16, 31, 2, 1], ['city/lm-shelf-2', 19, 31, 2, 1],
      // 오르골
      ['city/st-r-music', 30, 14, 3, 3], ['city/fr-r-pony', 32, 18, 2, 1], ['city/ln-r-iron', 38, 26, 1, 1],
    ],
    furniture: [
      ...pieces('rd_play_tent_1', [1, 7]), ...pieces('rd_rocking_horse_1', [10, 2], [29, 12]), ...pieces('rd_toy_chest_1', [10, 0], [28, 16]), ...pieces('rd_slide_1', [2, 9]),
      ...pieces('rd_globe', [15, 0]), ...pieces('rd_beanbag', [2, 14], [5, 17]), ...pieces('rd_table_low', [5, 14]), ...pieces('rd_books_stack_1', [5, 14]),
      // 견본 방 하나(남색 침대)와 둘(흰 침대)
      ['rd_bed_double_oak_1', 1, 25], ['rd_nightstand_1', 3, 25], ['rd_lamp_desk', 3, 25], ['rd_dresser_tall_1', 0, 25], ['rd_rug_round', 2, 28], ['rd_armchair_2', 4, 29], ['rd_lamp_arc_1', 0, 28], ['rd_plant_monstera', 0, 31],
      ['rd_bed_double_white_1', 9, 26], ['rd_nightstand_1', 11, 26], ['rd_lamp_moon', 11, 26], ['rd_vanity_1', 12, 26], ['rd_wardrobe_oak_1', 8, 26], ['rd_rug_sheep', 9, 29], ['rd_plant_palm', 13, 31], ['rd_bookcase_small_1', 6, 26],
      // 등
      ['rd_lamp_floor', 27, 29], ['rd_lamp_arc_1', 29, 29], ['rd_lantern_paper', 31, 29], ['rd_lamp_floor', 33, 29], ['rd_table_long_2', 28, 31], ['rd_lamp_lava', 28, 31], ['rd_lamp_mushroom', 29, 31], ['rd_table_long_2', 32, 31], ['rd_lamp_moon', 32, 31], ['rd_lamp_desk', 33, 31],
      ['rd_sofa_chester_1', 35, 30], ['rd_plant_palm', 39, 31], ['rd_plant_palm', 39, 6], ['rd_plant_palm', 39, 25], ['rd_plant_monstera', 0, 22], ['rd_plant_palm', 39, 0],
      ['rd_armchair_4', 34, 14], ['rd_armchair_2', 28, 14], ['rd_balloons', 35, 12], ['rd_bench_wood_1', 12, 13], ['rd_bench_wood_1', 12, 17],
    ],
    closed: [...rising(NORTH), ...sinking(SOUTH), [15, 11, 23, 19]],
  },
  down_depart_2f: {
    name: '백화점 2층',
    size: [40, 32],
    look: 'store_wear',
    steps: [up(SOUTH, 'down_depart_3f', '3층'), down(NORTH, 'down_depart', '1층')],
    lift: lift('2층 옷과 구두'),
    escalators: [{ kind: 'up', ...SOUTH }, { kind: 'down', ...NORTH }],
    well: { area: WELL, below: 'down_depart' },
    zones: [
      [1, 1, 11, 8, 'rose_rug'], [13, 1, 24, 6, 'cream_rug'], [26, 1, 33, 6, 'plum_rug'], [1, 11, 9, 20, 'violet_soft'], [1, 23, 12, 30, 'red_rug'], [15, 24, 24, 30, 'mustard_rug'], [27, 26, 38, 30, 'navy_rug'], [28, 11, 38, 20, 'runner_soft'],
    ],
    walls: [...storeWall('right', 40, 'tallwin', [35, 38]), ...storeWall('left', 32, 'tallwin'), ...storeWall('frontLeft', 40, 'tallwin'), ...storeWall('frontRight', 32, 'tallwin')],
    props: [
      ['city/tw-lift', 36, 0, 2, 1], ...RAILS,
      // 구두
      ...row('city/dr-shoes', 2, 1, [1, 0], [3, 0], [6, 0], [8, 0]), ...row('city/dr-shoes-x', 1, 2, [0, 2], [0, 5]), ['city/dr-shoes', 4, 4, 2, 1], ['city/dr-shoes', 7, 4, 2, 1],
      // 옷걸이와 마네킹
      ...row('city/dr-rack-a', 3, 1, [13, 0], [17, 0], [21, 0]), ...row('city/dr-rack-a', 3, 1, [14, 4], [19, 4]), ...row('city/dr-manq-a', 1, 1, [16, 0], [24, 0], [12, 8]), ...row('city/dr-manq-b', 1, 1, [20, 0], [25, 2], [25, 6]),
      // 가방과 모자
      ['city/gt-r-bags', 26, 0, 2, 1], ['city/gt-r-bags', 29, 0, 2, 1], ['city/dt-r-hats', 32, 0, 2, 1], ['city/dt-r-hats', 27, 4, 2, 1], ['city/gt-r-bags', 31, 4, 2, 1],
      // 입어 보는 방
      ['city/dr-fitting', 1, 10, 2, 1], ['city/dr-fitting', 4, 10, 2, 1], ['city/dr-fitting', 7, 10, 2, 1], ['clinic-mirror', 2, 14, 1, 1], ['clinic-mirror', 5, 14, 1, 1], ['clinic-mirror', 8, 14, 1, 1],
      ['city/dr-rack-a-x', 0, 12, 1, 3], ['city/dr-rack-a-x', 0, 16, 1, 3], ['city/dr-rack-b', 3, 18, 2, 1], ['city/dr-rack-b', 6, 18, 2, 1],
      // 작은 무대
      ['city/dr-stage', 4, 24, 4, 2], ['city/dr-torch', 2, 24, 1, 1], ['city/dr-torch', 9, 24, 1, 1], ...row('city/dr-rope', 2, 1, [2, 27], [8, 27]), ['city/dr-manq-a', 11, 24, 1, 1], ['city/dr-manq-b', 0, 24, 1, 1],
      // 계산대와 포근한 옷
      ['city/dr-wcounter', 17, 25, 3, 1], ['city/dr-rack-b', 15, 28, 2, 1], ['city/dr-rack-b', 18, 28, 2, 1], ['city/dr-rack-b', 21, 28, 2, 1], ['city/dr-manq-a', 23, 25, 1, 1], ['city/dr-manq-b', 14, 25, 1, 1],
      // 앞쪽 신사복과 앉는 자리
      ['city/dr-rack-a', 28, 26, 3, 1], ['city/dr-rack-a', 33, 26, 3, 1], ['city/dr-manq-b', 32, 26, 1, 1], ['city/dr-manq-a', 37, 26, 1, 1],
      ['city/dr-sofa-x', 30, 12, 2, 2], ['city/dr-sofa-x', 30, 17, 2, 2], ['city/dr-vanity', 35, 11, 2, 1],
    ],
    furniture: [
      ['rd_ottoman', 3, 7], ['rd_ottoman', 6, 7], ['rd_ottoman', 9, 7], ['rd_mirror_tall', 10, 0], ['rd_mirror_stand_1', 11, 0], ['rd_plant_palm', 12, 0], ['rd_plant_palm', 0, 0], ['rd_plant_palm', 34, 0], ['rd_plant_palm', 39, 0],
      ['rd_plant_palm', 0, 9], ['rd_plant_monstera', 0, 21], ['rd_plant_palm', 0, 31], ['rd_plant_palm', 39, 31], ['rd_plant_monstera', 13, 31], ['rd_plant_monstera', 25, 31], ['rd_plant_palm', 39, 10], ['rd_plant_palm', 39, 21],
      ['rd_chair_wood_rose_3', 4, 29], ['rd_chair_wood_rose_3', 5, 29], ['rd_chair_wood_rose_3', 6, 29], ['rd_chair_wood_rose_3', 7, 29], ['rd_chair_wood_rose_3', 4, 30], ['rd_chair_wood_rose_3', 5, 30], ['rd_chair_wood_rose_3', 6, 30], ['rd_chair_wood_rose_3', 7, 30],
      ['rd_table_marble', 33, 13], ['rd_vase_flowers', 33, 13], ['rd_table_marble', 33, 18], ['rd_vase_flowers', 33, 18], ['rd_armchair_4', 35, 13], ['rd_armchair_4', 35, 18], ['rd_ottoman', 33, 15],
      ['rd_bench_wood_1', 12, 13], ['rd_bench_wood_1', 12, 17], ['rd_sofa_chester_1', 28, 29], ['rd_table_coffee_1', 32, 29], ['rd_sofa_chester_1', 34, 29], ['rd_shelf_cube_1', 38, 26], ['rd_coat_rack', 27, 26], ['rd_mirror_stand_1', 12, 24],
    ],
    closed: [...rising(SOUTH), ...sinking(NORTH), [15, 11, 23, 19]],
  },
  down_depart: {
    name: '백화점',
    size: [40, 32],
    look: 'salon',
    out: { at: 15, to: 'citydown', art: 'shop' },
    steps: [up(NORTH, 'down_depart_2f', '2층'), down(SOUTH, 'down_depart_b1', '지하 식품관')],
    lift: lift('1층 나가는 문'),
    escalators: [{ kind: 'up', ...NORTH }, { kind: 'down', ...SOUTH }],
    zones: [
      [12, 8, 26, 22, 'star'], [27, 13, 39, 17, 'runner'], [35, 1, 39, 5, 'compass'],
      [1, 1, 11, 7, 'rose_rug'], [14, 1, 24, 6, 'navy_rug'], [27, 1, 33, 5, 'green_rug'], [1, 11, 9, 20, 'teal_rug'], [1, 24, 11, 30, 'mustard_rug'], [14, 25, 24, 30, 'moss_rug'], [28, 26, 38, 30, 'cream_rug'],
    ],
    walls: [
      ...storeWall('right', 40, 'tallwin', [35, 38]), ...storeWall('left', 32, 'tallwin'), ...storeWall('frontLeft', 40, 'tallwin'), ...storeWall('frontRight', 32, 'tallwin', DOORSIDE),
      ['frontRight', 'lamp', 12.6], ['frontRight', 'lamp', 18.4],
    ],
    props: [
      ['city/tw-lift', 36, 0, 2, 1], ['city/bf-fountain', 17, 13, 5, 5],
      // 분수를 두른 낮은 나무와 돌 꽃밭
      ...row('city/pk-topiary', 1, 1, [13, 9], [25, 9], [13, 21], [25, 21]),
      // 향수
      ...row('city/dt-r-perfume', 2, 1, [1, 0], [3, 0], [7, 0], [9, 0]), ['city/dr-vanity', 5, 0, 2, 1], ...row('city/dt-r-perfume-x', 1, 2, [0, 2], [0, 4]), ...row('city/dt-r-perfume', 2, 1, [3, 4], [5, 4], [8, 4]), ['city/dr-vanity', 5, 7, 2, 1],
      // 보석
      ...row('city/ar-r-plinth-a', 1, 1, [14, 0], [24, 0]), ['city/ar-r-plinth-b', 16, 0, 1, 1], ['city/ar-r-plinth-c', 22, 0, 1, 1], ['city/dr-wcounter', 18, 1, 3, 1], ...row('city/st-r-jewel', 2, 1, [15, 4], [18, 4], [21, 4], [15, 6], [21, 6]),
      // 시계
      ...row('city/dt-r-watch', 2, 1, [27, 0], [29, 0], [31, 0]), ...row('city/dt-r-watch', 2, 1, [28, 4], [31, 4]),
      // 피아노 자리
      ['city/sc-r-piano', 3, 13, 3, 2], ['city/dr-torch', 1, 12, 1, 1], ['city/dr-torch', 8, 12, 1, 1], ['land/kc-sofa', 3, 18, 2, 1],
      // 모자와 장갑
      ...row('city/dt-r-hats', 2, 1, [2, 24], [5, 24], [8, 24], [2, 28], [5, 28]), ['city/dr-manq-b', 0, 24, 1, 1], ['city/dr-manq-a', 11, 24, 1, 1], ['city/dr-rack-b', 8, 28, 2, 1],
      // 꽃과 선물 포장
      ['city/dn-flowerstall', 15, 25, 2, 1], ['city/dn-flowerstall', 21, 25, 2, 1], ['city/dr-pcounter', 17, 29, 3, 1], ['city/fr-bunch', 14, 28, 1, 1], ['city/fr-bunch', 23, 28, 1, 1],
      // 안내대와 여행 가방
      ['city/dr-recept-x', 37, 19, 1, 3], ['city/gt-r-bags', 28, 26, 2, 1], ['city/gt-r-bags', 31, 26, 2, 1], ['city/gt-r-bags', 34, 26, 2, 1], ['city/gt-luggage', 29, 30, 2, 1], ['city/gt-luggage', 33, 30, 2, 1],
      ['city/dr-manq-a', 37, 26, 1, 1], ['city/dr-manq-b', 37, 30, 1, 1], ['city/gt-r-info', 28, 11, 3, 1], ['city/dr-manq-b', 37, 11, 1, 1],
    ],
    furniture: [
      ['rd_ottoman', 3, 6], ['rd_ottoman', 8, 6], ['rd_mirror_tall', 11, 0], ['rd_plant_palm', 12, 0], ['rd_plant_palm', 26, 0], ['rd_plant_palm', 34, 0], ['rd_plant_palm', 39, 0], ['rd_plant_palm', 0, 8],
      ['rd_jewelry_box_1', 19, 1], ['rd_armchair_2', 2, 16], ['rd_armchair_4', 7, 16], ['rd_armchair_4', 7, 18], ['rd_table_marble', 5, 16], ['rd_vase_flowers', 5, 16], ['rd_plant_monstera', 0, 12], ['rd_plant_monstera', 0, 20], ['rd_plant_palm', 9, 20],
      ['rd_bench_wood_2', 18, 10], ['rd_bench_wood_2', 18, 20], ['rd_bench_wood_1', 14, 14], ['rd_bench_wood_1', 24, 11], ['rd_plant_palm', 0, 31], ['rd_plant_palm', 13, 31], ['rd_plant_palm', 26, 31], ['rd_plant_palm', 39, 31],
      ['rd_gift_big', 15, 29], ['rd_gift_big', 21, 29], ['rd_gift_box', 15, 28], ['rd_gift_small', 22, 29], ['rd_balloons', 21, 28], ['rd_plant_monstera', 39, 12], ['rd_plant_monstera', 39, 18], ['rd_plant_monstera', 39, 22], ['rd_mirror_stand_1', 11, 29],
    ],
    closed: [...rising(NORTH), ...sinking(SOUTH)],
  },
  down_depart_b1: {
    name: '백화점 지하 식품관',
    size: [40, 32],
    look: 'store_food',
    steps: [up(SOUTH, 'down_depart', '1층')],
    lift: lift('지하 식품관'),
    escalators: [{ kind: 'up', ...SOUTH }],
    zones: [
      [1, 1, 12, 8, 'brick_floor'], [14, 1, 25, 7, 'cream_tile'], [27, 1, 33, 6, 'slate'], [1, 11, 8, 21, 'pink_check'], [13, 9, 25, 21, 'market_star'], [1, 24, 15, 30, 'walnut'], [18, 25, 24, 30, 'walnut'], [27, 26, 38, 30, 'mint_check'], [27, 9, 38, 19, 'dais'],
    ],
    walls: [
      ...storeWall('right', 40, 'frame', [35, 38]), ['left', 'pillar', 0], ['left', 'shelf', 2, 6], ['left', 'lamp', 9], ['left', 'shelf', 11, 9], ['left', 'lamp', 21.5], ['left', 'menu', 24], ['left', 'lamp', 28], ['left', 'pillar', 31],
      ...storeWall('frontLeft', 40, 'frame'), ...storeWall('frontRight', 32, 'frame'),
    ],
    props: [
      ['city/tw-lift', 36, 0, 2, 1],
      // 빵 굽는 화덕
      ...row('city/st-r-oven', 5, 1, [1, 1], [7, 1]), ['city/rv-r-pastry', 1, 6, 2, 1], ['city/dr-cakes', 4, 6, 2, 1], ['city/rv-r-pastry', 7, 6, 2, 1], ['city/dr-pastry', 10, 6, 1, 1], ['land/kc-ktable', 10, 3, 3, 2],
      ['ruin/fm-sacks', 0, 0, 1, 1], ['ruin/fm-sacks', 0, 4, 1, 1], ['city/mk-firewood', 10, 0, 2, 1],
      // 치즈와 햄
      ['city/ch-chiller', 14, 0, 3, 1], ['city/ch-chiller', 18, 0, 3, 1], ['city/mk-r-garlic', 22, 0, 2, 1], ...row('city/st-r-cheese', 2, 1, [14, 4], [17, 4], [20, 4], [14, 6], [17, 6]), ['ruin/fm-milk', 24, 0, 1, 1], ['ruin/fm-barrel', 24, 4, 1, 1], ['city/st-r-cheese', 20, 6, 2, 1],
      // 생선과 푸성귀
      ['city/mk-fish', 27, 0, 2, 1], ['city/mk-fish', 30, 0, 2, 1], ['city/mk-veg', 27, 4, 2, 1], ['city/mk-tent', 30, 4, 2, 1], ['ruin/fm-barrel', 33, 0, 1, 1],
      // 가운데 과일 산과 과일 가게
      ['city/st-r-fruit', 17, 13, 5, 5], ...row('city/ch-fruit', 2, 1, [14, 10], [22, 10], [14, 20], [22, 20]), ...row('ruin/fm-crate', 1, 1, [13, 13], [13, 17], [24, 13], [24, 17]), ...row('ruin/fm-apples', 1, 1, [13, 14], [24, 16]), ...row('ruin/fm-pumpkins', 1, 1, [13, 16], [24, 14]),
      // 과자 유리병 벽
      ...row('city/st-r-candy-x', 1, 5, [0, 11], [0, 16]), ['city/fr-r-candy', 3, 12, 2, 1], ['city/fr-r-candy', 6, 12, 2, 1], ['city/fr-cotton', 3, 16, 1, 1], ['city/fr-popcorn', 6, 16, 1, 1], ['city/fr-r-soda', 3, 20, 2, 1], ['city/fr-r-popper', 6, 20, 2, 1],
      // 시식대
      ['city/fr-r-counter', 28, 10, 3, 1], ['city/fr-r-snackbar', 33, 10, 3, 1], ['city/rv-r-bar', 28, 17, 3, 1], ['city/dr-backshelf', 33, 17, 3, 1], ['city/dr-hearth', 37, 10, 2, 1], ['city/ch-baskets', 26, 12, 1, 1],
      // 먹는 자리
      ['city/dr-espresso', 2, 24, 4, 1], ['city/dr-backshelf', 7, 24, 3, 1], ['city/dr-communal', 2, 27, 3, 2], ['city/dr-communal', 7, 27, 3, 2], ['city/dr-duo', 12, 25, 2, 2], ['city/dr-duo', 12, 28, 2, 2], ['city/ch-dining', 18, 26, 2, 2], ['city/ch-dining', 22, 28, 2, 2], ['city/pk-r-booth', 28, 27, 2, 2], ['city/pk-r-booth', 32, 27, 2, 2], ['city/pk-r-booth', 36, 27, 2, 2],
      // 장바구니와 마른 것들
      ['city/ch-gondola-a', 28, 13, 3, 1], ['city/ch-gondola-b', 33, 13, 3, 1], ['city/ch-checkout', 34, 7, 3, 1], ['city/mk-r-spice', 38, 14, 2, 1],
    ],
    furniture: [
      ['rd_plant_palm', 13, 0], ['rd_plant_palm', 26, 0], ['rd_plant_palm', 34, 0], ['rd_plant_palm', 39, 0], ['rd_plant_monstera', 0, 23], ['rd_plant_palm', 0, 31], ['rd_plant_palm', 16, 31], ['rd_plant_palm', 26, 31], ['rd_plant_palm', 39, 31], ['rd_plant_monstera', 39, 20], ['rd_plant_monstera', 39, 8],
      ['rd_bar_stool', 28, 19], ['rd_bar_stool', 29, 19], ['rd_bar_stool', 30, 19], ['rd_bench_wood_2', 18, 10], ['rd_bench_wood_2', 18, 20], ['rd_lamp_floor', 16, 24], ['rd_lamp_floor', 25, 24],
    ],
    closed: rising(SOUTH),
  },
} as const satisfies Record<string, RoomDef>;
