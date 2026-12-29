import type { PropSeat } from '../campfire';
import type { RoomDef } from '../cityRooms';

/** 방 바닥의 뒤 모서리 칸(cityRooms.ts ROOM_AT과 같은 값. 서로 불러오지 않게 여기 따로 적는다) */
const ROOM_AT = 15;

/** 성의 홀과 탑, 귀신의 집 세 방, 정문과 큰길의 가게들. */
export const FAIR_ROOMS = {
  fair_castle: {
    name: '성의 홀',
    size: [22, 20],
    look: 'ivory',
    out: { at: 10, to: 'fairgate', art: 'wood' },
    zones: [
      [1, 1, 20, 18, 'marble'], [1, 6, 6, 13, 'stage'], [2, 7, 5, 12, 'red_rug'],
      [6, 8, 21, 11, 'runner'], [7, 3, 15, 4, 'red_rug'], [7, 15, 15, 16, 'red_rug'],
    ],
    walls: [
      ['right', 'arch', 1, 4], ['right', 'pillar', 6], ['right', 'banner', 8],
      ['right', 'arch', 10, 4], ['right', 'pillar', 15], ['right', 'banner', 17],
      ['left', 'lamp', 3], ['left', 'pillar', 6], ['left', 'drape', 8, 4], ['left', 'pillar', 13], ['left', 'lamp', 16],
      ['frontLeft', 'arch', 1, 4], ['frontLeft', 'banner', 7], ['frontLeft', 'arch', 10, 4], ['frontLeft', 'banner', 17],
      ['frontRight', 'banner', 4], ['frontRight', 'banner', 15],
    ],
    steps: [
      { x: 2, y: 3, to: 'fair_tower', label: '성의 탑', stand: [6, 9] },
      { x: 2, y: 16, to: 'fair_tower', label: '성의 탑', stand: [6, 9] },
    ],
    flights: [{ area: [2, 2, 6, 5], up: 'x-' }, { area: [2, 14, 6, 17], up: 'x-' }],
    props: [
      ['land/kc-throne-x', 2, 8, 3, 4], ['land/kc-armor', 5, 6, 1, 1], ['land/kc-armor', 5, 13, 1, 1],
      ['land/oc-knight', 16, 4, 2, 2], ['land/oc-knight', 16, 14, 2, 2],
      ['land/kc-chandelier', 10, 6, 1, 1], ['land/kc-chandelier', 10, 13, 1, 1],
    ],
    furniture: [
      ['rd_candle', 4, 7], ['rd_candle', 4, 12], ['rd_plant_tall', 0, 0], ['rd_plant_tall', 0, 19],
      ['rd_bench_wood_2', 12, 4], ['rd_bench_wood_2', 12, 15], ['rd_lamp_floor', 20, 7], ['rd_lamp_floor', 20, 12],
    ],
  },
  fair_tower: {
    name: '성의 탑',
    size: [16, 14],
    look: 'parkTower',
    steps: [{ x: 6, y: 11, to: 'fair_castle', label: '성의 홀', stand: [7, 3] }],
    flights: [{ area: [5, 10, 7, 12], up: 'y-' }],
    zones: [[1, 1, 14, 12, 'marble'], [4, 3, 10, 8, 'compass']],
    props: [['land/y-scope', 2, 2, 2, 2], ['land/y-scope', 12, 2, 2, 2], ['land/y-seat', 11, 10, 2, 1]],
    furniture: [['rd_lamp_floor', 1, 6], ['rd_lamp_floor', 14, 6], ['rd_plant_round', 2, 11], ['rd_plant_round', 13, 11]],
  },
  fair_haunted: {
    name: '귀신의 집',
    size: [15, 13],
    look: 'haunted',
    out: { at: 6, to: 'fairgate', art: 'wood' },
    steps: [{ x: 2, y: 1, to: 'fair_gallery', label: '어두운 복도', stand: [15, 6] }],
    zones: [[2, 5, 14, 7, 'runner'], [1, 1, 3, 4, 'runner']],
    walls: [['left', 'drape', 3, 3], ['right', 'drape', 6, 4], ['right', 'banner', 12]],
    props: [
      ['land/kc-armor', 4, 4, 1, 1], ['land/kc-frame', 9, 3, 2, 1], ['land/kc-sofa', 6, 10, 3, 1],
      ['land/kc-shroud', 1, 10, 1, 1], ['land/kc-armor2', 13, 10, 1, 1], ['land/kc-chest', 3, 10, 1, 1],
    ],
    furniture: [['rd_candle', 1, 1], ['rd_candle', 8, 3], ['rd_candle', 12, 9]],
  },
  fair_gallery: {
    name: '어두운 복도',
    size: [18, 10],
    look: 'haunted',
    steps: [
      { x: 16, y: 6, to: 'fair_haunted', label: '귀신의 집', stand: [2, 2] },
      { x: 1, y: 5, to: 'fair_organ', label: '오르간 방', stand: [12, 7] },
    ],
    zones: [[1, 4, 16, 6, 'runner']],
    walls: [['right', 'drape', 1, 3], ['right', 'pillar', 7], ['right', 'drape', 13, 3], ['left', 'banner', 2]],
    props: [
      ['land/kc-chest', 5, 3, 1, 1], ['land/kc-musicbox', 12, 3, 2, 1],
      ['land/kc-armor2', 2, 8, 1, 1], ['land/kc-armor2', 8, 8, 1, 1], ['land/kc-armor2', 14, 8, 1, 1],
      ['land/kc-frame', 2, 1, 2, 1], ['land/kc-frame', 8, 1, 2, 1], ['land/kc-frame', 14, 1, 2, 1],
    ],
    furniture: [['rd_candle', 1, 3], ['rd_candle', 9, 3], ['rd_candle', 16, 3]],
  },
  fair_organ: {
    name: '오르간 방',
    size: [15, 14],
    look: 'haunted',
    steps: [
      { x: 13, y: 7, to: 'fair_gallery', label: '어두운 복도', stand: [2, 5] },
      { x: 1, y: 11, to: 'fair_haunted', label: '입구 홀', stand: [12, 6] },
    ],
    zones: [[4, 1, 10, 4, 'stage'], [5, 5, 9, 10, 'red_rug']],
    walls: [['right', 'drape', 3, 8], ['left', 'pillar', 2], ['left', 'drape', 7, 3]],
    props: [
      ['land/kc-organ', 6, 2, 3, 2], ['land/kc-coffin', 2, 6, 3, 2],
      ['land/kc-shroud', 11, 3, 1, 1], ['land/kc-shroud', 12, 11, 1, 1], ['land/kc-armor', 5, 2, 1, 1],
    ],
    furniture: [['rd_candle', 2, 10], ['rd_candle', 4, 4], ['rd_candle', 10, 4], ['rd_candle', 11, 10]],
  },
  fair_gift: {
    name: '기념품 가게',
    size: [15, 12],
    look: 'boutique',
    out: { at: 6, to: 'fairgate', art: 'shop' },
    zones: [[1, 1, 13, 10, 'honey'], [4, 4, 10, 8, 'teal_rug'], [11, 5, 14, 7, 'runner']],
    walls: [['right', 'flags', 1, 8], ['right', 'clock', 11], ['left', 'window', 2, 3], ['left', 'shelf', 7, 3]],
    props: [
      ['city/fr-r-prizes', 2, 0, 2, 1], ['city/fr-r-prizes', 5, 0, 2, 1], ['city/fr-r-counter', 9, 2, 3, 1],
      ['city/fr-r-pony-x', 1, 5, 1, 2], ['city/fr-r-pony-x', 1, 8, 1, 2], ['city/fr-bunch', 12, 2, 1, 1],
      ['city/fr-r-prizes', 6, 6, 2, 1], ['city/fr-r-prizes', 6, 9, 2, 1], ['city/fr-bunch', 5, 6, 1, 1],
    ],
    furniture: [['rd_plant_tall', 0, 0], ['rd_plant_monstera', 13, 10], ['rd_lamp_floor', 13, 4], ['rd_doormat_2', 13, 6]],
  },
  fair_ticket: {
    name: '매표소',
    size: [10, 8],
    look: 'station',
    out: { at: 4, to: 'fairgate', art: 'wood' },
    zones: [
      [3, 0, 9, 1, 'red_rug'],
      [0, 0, 2, 3, 'teal_rug'],
      [1, 4, 5, 7, 'cream_rug'],
    ],
    walls: [
      ['right', 'flags', 0.4, 5],
      ['right', 'clock', 3.6],
      ['right', 'window', 5.2, 2],
      ['right', 'lamp', 8.4],
      ['left', 'paint', 0.8],
      ['left', 'lamp', 2.6],
      ['left', 'frame', 3.6, 2],
      ['left', 'banner', 6.4],
      ['frontRight', 'frame', 0.8, 1],
      ['frontRight', 'lamp', 2.4],
      ['frontRight', 'lamp', 6.6],
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'banner', 4.4],
      ['frontLeft', 'window', 6, 2],
    ],
    props: [
      ['city/fr-r-counter', 5, 1, 3, 1],
      ['city/fr-r-prizes', 1, 0, 2, 1],
      ['city/fr-r-pony-x', 0, 2, 1, 2],
      ['city/pk-r-wait', 2, 5, 3, 1],
    ],
    furniture: [
      ['rd_plant_tall', 0, 0],
      ['rd_plant_palm', 9, 0],
      ['rd_basket_rattan', 3, 0],
      ['rd_stool_round', 1, 7],
      ['rd_plant_monstera', 0, 7],
      ['rd_coat_rack', 9, 7],
      ['rd_lamp_floor', 0, 4],
    ],
  },
  fair_snack: {
    name: '과자 가게',
    size: [17, 14],
    look: 'diner',
    out: { at: 5, to: 'fairgate', art: 'glass' },
    zones: [
      [3, 0, 11, 1, 'terra'],
      [0, 0, 2, 9, 'honey'],
      [5, 4, 8, 7, 'mustard_rug'],
      [9, 7, 11, 9, 'teal_rug'],
      [0, 10, 16, 13, 'honey'], [12, 1, 15, 3, 'teal_rug'], [12, 4, 16, 6, 'runner'],
    ],
    walls: [
      ['right', 'menu', 6.4],
      ['right', 'shelf', 8.6, 2],
      ['right', 'lamp', 5.2],
      ['right', 'flags', 0.4, 4],
      ['right', 'lamp', 11],
      ['left', 'window', 0.6, 2],
      ['left', 'lamp', 3],
      ['left', 'window', 4, 2],
      ['left', 'paint', 7.2],
      ['left', 'lamp', 8.8],
      ['frontRight', 'frame', 1, 2],
      ['frontRight', 'lamp', 3.6],
      ['frontRight', 'lamp', 7.6],
      ['frontRight', 'clock', 8.6],
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'banner', 4.6],
      ['frontLeft', 'window', 6.4, 2],
      ['frontLeft', 'frame', 9.6, 1],
    ],
    props: [
      ['city/fr-r-snackbar', 6, 1, 3, 1],
      ['city/fr-r-freezer', 9, 1, 2, 1],
      ['city/fr-r-soda', 10, 0, 2, 1],
      ['city/fr-r-candy', 3, 0, 2, 1],
      ['city/fr-r-popper', 5, 12, 2, 1],
      ['city/fr-r-candy', 8, 12, 2, 1], ['city/fr-r-candy', 11, 12, 2, 1],
      ['city/fr-r-freezer', 13, 1, 2, 1], ['city/fr-bunch', 15, 2, 1, 1],
    ],
    furniture: [
      // 창가 자리 둘
      ['rd_chair_wood_navy_1', 1, 1],
      ['rd_table_cafe', 1, 2],
      ['rd_chair_wood_navy_3', 1, 3],
      ['rd_chair_wood_navy_1', 1, 5],
      ['rd_table_cafe', 1, 6],
      ['rd_chair_wood_navy_3', 1, 7],
      ['rd_plant_tall', 0, 0],
      ['rd_plant_monstera', 0, 9],
      // 가운데 큰 탁자
      ['rd_table_big', 6, 5],
      ['rd_chair_wood_navy_1', 6, 4],
      ['rd_chair_wood_navy_1', 7, 4],
      ['rd_chair_wood_navy_3', 6, 7],
      ['rd_chair_wood_navy_3', 7, 7],
      // 문 옆 작은 탁자
      ['rd_table_cafe', 10, 8],
      ['rd_chair_wood_navy_2', 9, 8],
      ['rd_chair_wood_navy_4', 11, 8],
      ['rd_stool_round', 4, 2],
      ['rd_stool_round', 5, 2],
      ['rd_plant_palm', 11, 9],
      ['rd_plant_round', 5, 0],
      ['rd_lamp_floor', 3, 9],
      ['rd_table_cafe', 14, 9], ['rd_stool_round', 13, 9], ['rd_stool_round', 15, 9],
      ['rd_plant_tall', 1, 12], ['rd_lamp_floor', 15, 12], ['rd_doormat_2', 15, 5],
    ],
  },
} satisfies Record<string, RoomDef>;

/** 앉는 자리 하나(방 안쪽 좌표): 칸, 보는 쪽(+x 남동, +y 남서, -x 북서, -y 북동), 앉는 면 높이, 앉으러 가는 칸 */
type SeatSpec = readonly [x: number, y: number, face: PropSeat['face'], z: number, fx: number, fy: number];
const SEATS: Record<keyof typeof FAIR_ROOMS, SeatSpec[]> = {
  // 대기 의자 한 줄(10), 둥근 의자(9)
  fair_castle: [], fair_tower: [], fair_haunted: [], fair_gallery: [], fair_organ: [], fair_gift: [],
  fair_ticket: [...[2, 3, 4].map((x): SeatSpec => [x, 5, 'SW', 10, x, 6]), [1, 7, 'NE', 9, 2, 7]],
  // 창가 의자 넷, 큰 탁자 의자 넷, 문 옆 의자 둘, 계산대 앞 둥근 의자 둘
  fair_snack: [
    [13, 9, 'SE', 9, 13, 10], [15, 9, 'NW', 9, 15, 10],
    ...[1, 5].flatMap((y): SeatSpec[] => [[1, y, 'SW', 11, 2, y], [1, y + 2, 'NE', 11, 2, y + 2]]),
    [6, 4, 'SW', 11, 5, 4],
    [7, 4, 'SW', 11, 8, 4],
    [6, 7, 'NE', 11, 5, 7],
    [7, 7, 'NE', 11, 8, 7],
    [9, 8, 'SE', 11, 9, 7],
    [11, 8, 'NW', 11, 11, 7],
    [4, 2, 'NE', 9, 4, 3],
    [5, 2, 'NE', 9, 5, 3],
  ],
};

/** 그 방의 앉는 자리(맵 좌표, campfire.ts PROP_SEATS가 쓴다). 화면을 돌리면 보는 쪽도 같이 돈다. */
export function fairSeats(id: keyof typeof FAIR_ROOMS): PropSeat[] {
  return SEATS[id].map(([x, y, face, z, fx, fy]) => ({ x: x + ROOM_AT, y: y + ROOM_AT, cx: x + ROOM_AT + 0.5, cy: y + ROOM_AT + 0.5, dx: 0, dy: 0, z, face, turns: true, from: { x: fx + ROOM_AT, y: fy + ROOM_AT } }));
}
