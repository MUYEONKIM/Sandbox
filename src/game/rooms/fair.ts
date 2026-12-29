import type { PropSeat } from '../campfire';
import type { RoomDef } from '../cityRooms';

/** 방 바닥의 뒤 모서리 칸(cityRooms.ts ROOM_AT과 같은 값. 서로 불러오지 않게 여기 따로 적는다) */
const ROOM_AT = 15;

/**
 * 놀이동산의 건물 안(2026-12-25, hills/fairgate.ts의 매표소와 hills/fairgate.ts의 간식 가게). 자리는 모두 제가 정한 것.
 * 구역마다 바닥이 다르고(zones) 벽에는 깃발 줄, 그림, 창을 칠했다(walls). 문은 앞 오른쪽 변이다.
 *
 * 매표소(10 × 8, 문 y 4): 뒤 오른쪽 벽 앞에 매표 창구(직원 자리 x 6, y 0)와 경품 선반, 뒤 왼쪽 벽 앞에 옛 회전목마 말.
 *   앞 왼쪽이 기다리는 자리(크림빛 깔개, 의자 한 줄과 둥근 의자)다.
 * 간식 가게(12 × 10, 문 y 5): 뒤 오른쪽 벽 앞에 계산대(주인 자리 x 7, y 0)와 아이스크림 통, 음료 기계, 사탕 선반. 앞 왼쪽 벽 앞에 팝콘 기계.
 *   뒤 왼쪽 벽 창가에 탁자 둘, 가운데 큰 탁자, 문 옆에 작은 탁자.
 */
export const FAIR_ROOMS = {
  fair_castle: { name: '성의 홀', size: [20, 18], look: 'station', out: { at: 10, to: 'fairgate', art: 'wood' } },
  fair_haunted: { name: '귀신의 집', size: [14, 12], look: 'station', out: { at: 6, to: 'fairgate', art: 'wood' } },
  fair_gift: { name: '기념품 가게', size: [15, 12], look: 'station', out: { at: 6, to: 'fairgate', art: 'glass' } },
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
    name: '간식 가게',
    size: [12, 10],
    look: 'diner',
    out: { at: 5, to: 'fairgate', art: 'glass' },
    zones: [
      [3, 0, 11, 1, 'terra'],
      [0, 0, 2, 9, 'honey'],
      [5, 4, 8, 7, 'mustard_rug'],
      [9, 7, 11, 9, 'teal_rug'],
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
      ['city/fr-r-popper', 5, 9, 2, 1],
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
    ],
  },
} satisfies Record<string, RoomDef>;

/** 앉는 자리 하나(방 안쪽 좌표): 칸, 보는 쪽(+x 남동, +y 남서, -x 북서, -y 북동), 앉는 면 높이, 앉으러 가는 칸 */
type SeatSpec = readonly [x: number, y: number, face: PropSeat['face'], z: number, fx: number, fy: number];
const SEATS: Record<keyof typeof FAIR_ROOMS, SeatSpec[]> = {
  // 대기 의자 한 줄(10), 둥근 의자(9)
  fair_castle: [], fair_haunted: [], fair_gift: [],
  fair_ticket: [...[2, 3, 4].map((x): SeatSpec => [x, 5, 'SW', 10, x, 6]), [1, 7, 'NE', 9, 2, 7]],
  // 창가 의자 넷, 큰 탁자 의자 넷, 문 옆 의자 둘, 계산대 앞 둥근 의자 둘
  fair_snack: [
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
