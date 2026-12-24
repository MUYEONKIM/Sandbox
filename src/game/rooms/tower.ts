import type { RoomDef } from '../cityRooms';

type Prop = NonNullable<RoomDef['props']>[number];
type Piece = NonNullable<RoomDef['furniture']>[number];

/** 승강장 안(위아래 같은 짜임): 뒤 벽에 매표소와 노선판, 왼쪽 끝이 타는 곳(개찰구 사이로 지나감), 문 쪽이 기다리는 자리 */
const STATION_PROPS: readonly Prop[] = [
  ['city/tw-rope-x', 3, 0, 1, 2],
  ['city/tw-turnstile-x', 3, 2, 1, 2],
  ['city/tw-turnstile-x', 3, 6, 1, 2],
  ['city/tw-rope-x', 3, 8, 1, 2],
  ['city/tw-ticket', 4, 0, 3, 1],
  ['city/tw-board', 8, 0, 2, 1],
  ['city/tw-planter', 11, 0, 2, 1],
  ['city/tw-seats', 6, 3, 3, 1],
  ['city/tw-seats', 6, 8, 3, 1],
  ['city/tw-seats', 10, 8, 3, 1],
  ['city/tw-planter-x', 0, 0, 1, 2],
  ['city/tw-planter-x', 0, 8, 1, 2],
  ['city/tw-rack', 13, 1, 1, 1],
];
const STATION_FURNITURE: readonly Piece[] = [
  ['rd_rug_runner_2', 0, 4],
  ['rd_rug_runner_2', 0, 5],
  ['rd_locker_1', 10, 3],
  ['rd_locker_1', 11, 3],
  ['rd_plant_palm', 13, 9],
  ['rd_plant_tall', 13, 0],
  ['rd_plant_monstera', 5, 9],
  ['rd_lamp_floor', 7, 0],
  ['rd_doormat_2', 12, 5],
];

/** 전망 탑과 승강장 둘의 안(2026-12-25). 구역: 로비는 매표·안내·기념품·기다리는 자리, 전망층은 찻집·사진 자리·쉬는 자리·전시와 사방의 망원경 */
export const TOWER_ROOMS = {
  tw_lobby: {
    name: '타워 로비',
    size: [20, 16],
    look: 'foyer',
    out: { at: 8, to: 'citytower', art: 'glass' },
    lift: { x: 9, y: 1, group: 'tower', floor: '1층 로비', stand: [9, 2] },
    props: [
      // 뒤 벽: 매표소 둘, 엘리베이터, 노선판, 기념품 진열장
      ['city/tw-ticket', 1, 0, 3, 1],
      ['city/tw-ticket', 5, 0, 3, 1],
      ['city/tw-lift', 9, 0, 2, 1],
      ['city/tw-board', 12, 0, 2, 1],
      ['city/tw-shelf', 14, 0, 2, 1],
      ['city/tw-shelf', 16, 0, 2, 1],
      ['city/tw-shelf', 18, 0, 2, 1],
      // 줄 서는 길
      ['city/tw-rope-x', 4, 1, 1, 2],
      ['city/tw-rope-x', 8, 1, 1, 2],
      ['city/tw-rope-x', 11, 1, 1, 2],
      // 기념품 가게
      ['city/tw-counter', 15, 3, 3, 1],
      ['city/tw-rack', 14, 2, 1, 1],
      ['city/tw-rack', 19, 3, 1, 1],
      ['city/tw-rack', 13, 5, 1, 1],
      ['city/tw-rope', 14, 5, 2, 1],
      ['city/tw-rope', 17, 5, 2, 1],
      // 가운데: 탑 모형과 안내대
      ['city/tw-model', 11, 7, 2, 2],
      ['city/tw-desk-x', 6, 7, 1, 3],
      // 왼쪽 벽: 긴 의자
      ['city/tw-seats-x', 0, 3, 1, 3],
      ['city/tw-planter-x', 0, 7, 1, 2],
      ['city/tw-seats-x', 0, 10, 1, 3],
      // 앞쪽: 기다리는 자리
      ['city/tw-seats', 12, 12, 3, 1],
      ['city/tw-seats', 12, 14, 3, 1],
      ['city/tw-seats', 16, 14, 3, 1],
      ['city/tw-planter-x', 19, 4, 1, 2],
      ['city/tw-planter-x', 19, 11, 1, 2],
      ['city/tw-photo', 2, 13, 2, 1],
    ],
    furniture: [
      ['rd_rug_big', 9, 3],
      ['rd_rug_persian_2', 15, 1],
      ['rd_rug_runner_2', 13, 8],
      ['rd_rug_runner_2', 16, 8],
      ['rd_plant_palm', 0, 0],
      ['rd_plant_palm', 0, 15],
      ['rd_plant_palm', 19, 15],
      ['rd_plant_tall', 4, 0],
      ['rd_plant_tall', 8, 0],
      ['rd_plant_tall', 11, 0],
      ['rd_plant_monstera', 0, 6],
      ['rd_plant_monstera', 0, 9],
      ['rd_sofa_long_1', 5, 12],
      ['rd_table_coffee_2', 5, 13],
      ['rd_armchair_2', 8, 13],
      ['rd_lamp_floor', 4, 12],
      ['rd_lamp_floor', 19, 13],
      ['rd_lamp_floor', 15, 12],
      ['rd_console_1', 6, 6],
      ['rd_globe', 6, 6],
      ['rd_plant_monstera', 6, 10],
    ],
  },
  tw_deck: {
    name: '전망층',
    size: [22, 22],
    look: 'lookout',
    lift: { x: 10, y: 12, group: 'tower', floor: '전망층', stand: [10, 13] },
    props: [
      // 가운데 엘리베이터 기둥과 둘레 화단
      ['city/tw-core', 10, 10, 2, 2],
      ['city/tw-planter', 10, 9, 2, 1],
      ['city/tw-planter-x', 9, 10, 1, 2],
      ['city/tw-planter-x', 12, 10, 1, 2],
      // 사방의 망원경
      ['city/tw-scope', 11, 0, 1, 1],
      ['city/tw-scope', 21, 11, 1, 1],
      ['city/tw-scope', 11, 21, 1, 1],
      ['city/tw-scope', 0, 11, 1, 1],
      // 찻집(뒤 구석)
      ['city/tw-cafe', 2, 1, 4, 1],
      ['city/tw-rack', 7, 1, 1, 1],
      // 사진 자리(오른쪽 뒤 구석)
      ['city/tw-photo', 17, 2, 2, 1],
      ['city/tw-rope', 15, 4, 2, 1],
      ['city/tw-rope', 19, 4, 2, 1],
      ['city/tw-planter', 14, 1, 2, 1],
      // 전시(오른쪽 앞 구석)
      ['city/tw-board', 13, 17, 2, 1],
      ['city/tw-board', 17, 14, 2, 1],
      ['city/tw-model', 18, 18, 2, 2],
      ['city/tw-rope', 14, 20, 2, 1],
      // 쉬는 자리(왼쪽 앞 구석)
      ['city/tw-seats', 2, 14, 3, 1],
      ['city/tw-seats', 6, 14, 3, 1],
      ['city/tw-planter-x', 1, 17, 1, 2],
      ['city/tw-planter', 6, 20, 2, 1],
    ],
    furniture: [
      // 찻집 탁자 여섯
      ['rd_table_cafe', 2, 4], ['rd_stool_round', 1, 4], ['rd_stool_round', 3, 4],
      ['rd_table_cafe', 5, 4], ['rd_stool_round', 4, 4], ['rd_stool_round', 6, 4],
      ['rd_table_cafe', 8, 4], ['rd_stool_round', 7, 4], ['rd_stool_round', 9, 4],
      ['rd_table_cafe', 2, 7], ['rd_stool_round', 1, 7], ['rd_stool_round', 3, 7],
      ['rd_table_cafe', 5, 7], ['rd_stool_round', 4, 7], ['rd_stool_round', 6, 7],
      ['rd_table_cafe', 8, 7], ['rd_stool_round', 7, 7], ['rd_stool_round', 9, 7],
      ['rd_plant_palm', 1, 1],
      ['rd_plant_tall', 8, 1],
      ['rd_bar_stool', 3, 2], ['rd_bar_stool', 4, 2],
      // 사진 자리
      ['rd_rug_round', 17, 4],
      ['rd_lamp_floor', 16, 2],
      ['rd_lamp_floor', 19, 2],
      ['rd_bench_wood_2', 15, 7],
      ['rd_bench_wood_2', 18, 7],
      // 쉬는 자리
      ['rd_rug_big', 3, 16],
      ['rd_sofa_long_1', 3, 16],
      ['rd_table_coffee_2', 4, 18],
      ['rd_armchair_2', 7, 17],
      ['rd_armchair_1', 3, 19],
      ['rd_plant_monstera', 1, 20],
      ['rd_plant_monstera', 9, 14],
      ['rd_lamp_floor', 5, 14],
      // 전시
      ['rd_console_1', 20, 16],
      ['rd_globe', 20, 16],
      ['rd_plant_palm', 20, 20],
      ['rd_plant_tall', 15, 17],
      ['rd_plant_palm', 20, 1],
      // 창가 긴 의자
      ['rd_bench_wood_1', 20, 6],
      ['rd_bench_wood_1', 20, 14],
      ['rd_bench_wood_2', 5, 0],
      ['rd_bench_wood_2', 14, 0],
      ['rd_bench_wood_1', 0, 5],
      ['rd_bench_wood_1', 0, 15],
      ['rd_bench_wood_2', 3, 21],
      ['rd_bench_wood_2', 17, 21],
    ],
  },
  tw_low: { name: '아래 승강장', size: [14, 10], look: 'station', out: { at: 5, to: 'citytower', art: 'glass' }, boards: [{ x: 0, y: 4, name: '올라가는 케이블카', map: 'citytower', ride: 'tower-cable-up' }], props: STATION_PROPS, furniture: STATION_FURNITURE },
  tw_up: { name: '위 승강장', size: [14, 10], look: 'station', out: { at: 5, to: 'citytower', art: 'glass' }, boards: [{ x: 0, y: 4, name: '내려가는 케이블카', map: 'citytower', ride: 'tower-cable-down' }], props: STATION_PROPS, furniture: STATION_FURNITURE },
} satisfies Record<string, RoomDef>;
