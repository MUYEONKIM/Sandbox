import type { PropSeat } from '../campfire';
import type { RoomDef } from '../cityRooms';

/** 방 바닥의 뒤 모서리 칸(cityRooms.ts ROOM_AT과 같은 값. 서로 불러오지 않게 여기 따로 적는다) */
const ROOM_AT = 15;

/**
 * 강변의 건물 안(2026-12-25, hills/riverdock.ts의 매표소와 hills/cityriver.ts의 강변 카페). 자리는 모두 제가 정한 것.
 * 구역마다 바닥이 다르고(zones) 벽에는 창, 깃발 줄, 구명환, 지도, 키를 칠했다(walls). 문은 앞 오른쪽 변이다.
 *
 * 매표소(14 × 12, 문 y 6): 뒤 오른쪽 벽 앞에 매표 창구(직원 자리 x 9, y 0)와 시간표 판, 강 지도, 구명환 걸이.
 *   가운데 나침반 바닥에 배 모형, 앞 왼쪽이 기다리는 자리(푸른 깔개, 의자 두 줄과 벤치)다. 창구 옆 칸에서 유람선을 바로 탄다.
 * 강변 카페(18 × 14, 문 y 7): 뒤 오른쪽 벽 앞에 진열장과 계산대(주인 자리 x 9, y 0), 구석에 벽난로와 안락의자.
 *   뒤 왼쪽 벽은 강이 보이는 큰 창 셋이고 창마다 탁자와 의자가 있다. 그 벽 끝이 테라스로 나가는 흰 문이다(그림만). 가운데 큰 탁자, 앞쪽에 소파 자리.
 */
export const RIVER_ROOMS = {
  river_ticket: {
    name: '매표소',
    size: [14, 12],
    look: 'station_high',
    out: { at: 6, to: 'riverdock', art: 'wood' },
    boards: [{ x: 12, y: 2, name: '유람선', map: 'riverdock', ride: 'river-boat' }],
    zones: [
      [6, 0, 13, 1, 'walnut'],
      [3, 3, 8, 6, 'compass'],
      [0, 7, 6, 11, 'blue_rug'],
      [0, 0, 5, 1, 'slate'],
      [9, 2, 12, 7, 'navy_rug'],
    ],
    walls: [
      // 뒤 오른쪽 벽: 판들 위로 깃발 줄, 시계, 창구 뒤의 창
      ['right', 'flags', 0.5, 6],
      ['right', 'clock', 6.6],
      ['right', 'window', 8, 3],
      ['right', 'lamp', 11.6],
      // 뒤 왼쪽 벽: 구명환 셋, 강 지도, 키
      ['left', 'ring', 0.6],
      ['left', 'ring', 2],
      ['left', 'ring', 3.4],
      ['left', 'lamp', 4.7],
      ['left', 'map', 6],
      ['left', 'wheel', 9],
      ['left', 'lamp', 10.6],
      // 문이 난 벽(문은 y 5~7)
      ['frontRight', 'frame', 1.5, 1],
      ['frontRight', 'lamp', 4.3],
      ['frontRight', 'lamp', 8.7],
      ['frontRight', 'fish', 10],
      // 앞 왼쪽 벽
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'oars', 5],
      ['frontLeft', 'window', 8, 3],
      ['frontLeft', 'ring', 12],
    ],
    props: [
      ['city/pk-r-map', 1, 0, 2, 1],
      ['city/rv-r-timetable', 4, 0, 2, 1],
      ['city/rv-r-window', 8, 1, 3, 1],
      ['city/rv-r-rings', 12, 0, 2, 1],
      ['city/rv-r-rings-x', 0, 2, 1, 2],
      ['city/pk-r-lockers-x', 0, 4, 1, 2],
      ['city/rv-r-model', 5, 4, 2, 1],
      ['city/pk-r-wait', 2, 8, 3, 1],
      ['city/pk-r-wait', 2, 10, 3, 1],
      ['city/pk-r-barrel', 0, 0, 1, 1],
      ['city/pk-r-buoys', 13, 11, 1, 1],
      ['city/pk-r-crates', 0, 11, 1, 1],
    ],
    furniture: [
      ['rd_plant_tall', 6, 0],
      ['rd_basket_rattan', 3, 0],
      ['rd_bench_wood_1', 8, 9],
      ['rd_plant_palm', 13, 9],
      ['rd_coat_rack', 13, 3],
      ['rd_plant_monstera', 7, 11],
      ['rd_heater_round_on', 6, 8],
      ['rd_table_cafe', 11, 10],
      ['rd_stool_round', 10, 10],
      ['rd_stool_round', 12, 10],
    ],
  },
  river_cafe: {
    name: '강변 카페',
    size: [18, 14],
    look: 'house_blue',
    out: { at: 7, to: 'cityriver', art: 'glass' },
    zones: [
      [5, 0, 13, 1, 'slate'],
      [14, 0, 17, 4, 'mustard_rug'],
      [0, 0, 2, 13, 'honey'],
      [6, 5, 9, 8, 'cream_rug'],
      [10, 9, 14, 12, 'navy_rug'],
      [3, 9, 9, 12, 'terra'],
    ],
    walls: [
      // 뒤 오른쪽 벽: 차림 그림판, 선반, 벽난로 위 액자
      ['right', 'menu', 6.5],
      ['right', 'shelf', 8.5, 3],
      ['right', 'lamp', 5.3],
      ['right', 'lamp', 13.6],
      ['right', 'frame', 3, 2],
      ['right', 'window', 0.6, 2],
      // 뒤 왼쪽 벽: 강이 보이는 큰 창 셋, 끝에 테라스 문
      ['left', 'view', 0.6, 3],
      ['left', 'lamp', 4],
      ['left', 'view', 4.6, 3],
      ['left', 'lamp', 8],
      ['left', 'view', 8.6, 3],
      ['left', 'door', 12.3, 1],
      // 문이 난 벽(문은 y 6~8)
      ['frontRight', 'frame', 1.5, 2],
      ['frontRight', 'lamp', 5.3],
      ['frontRight', 'lamp', 9.7],
      ['frontRight', 'clock', 11],
      ['frontRight', 'frame', 12, 1],
      // 앞 왼쪽 벽
      ['frontLeft', 'window', 1, 3],
      ['frontLeft', 'frame', 5.5, 3],
      ['frontLeft', 'window', 8, 3],
      ['frontLeft', 'paint', 12.5],
      ['frontLeft', 'window', 14, 3],
    ],
    props: [
      ['city/rv-r-pastry', 6, 1, 2, 1],
      ['city/rv-r-bar', 8, 1, 3, 1],
      ['city/rv-r-beans', 12, 0, 2, 1],
      ['city/rv-r-beans', 5, 0, 2, 1],
      ['city/rv-r-fireplace', 15, 0, 2, 1],
    ],
    furniture: [
      // 창가 자리 셋
      ['rd_chair_wood_navy_1', 1, 1],
      ['rd_table_cafe', 1, 2],
      ['rd_chair_wood_navy_3', 1, 3],
      ['rd_chair_wood_navy_1', 1, 5],
      ['rd_table_cafe', 1, 6],
      ['rd_chair_wood_navy_3', 1, 7],
      ['rd_chair_wood_navy_1', 1, 9],
      ['rd_table_cafe', 1, 10],
      ['rd_chair_wood_navy_3', 1, 11],
      ['rd_plant_tall', 0, 4],
      ['rd_plant_monstera', 0, 8],
      // 가운데 큰 탁자
      ['rd_table_big', 7, 6],
      ['rd_chair_wood_navy_1', 7, 5],
      ['rd_chair_wood_navy_1', 8, 5],
      ['rd_chair_wood_navy_3', 7, 8],
      ['rd_chair_wood_navy_3', 8, 8],
      // 벽난로 자리
      ['rd_armchair_2', 14, 2],
      ['rd_table_coffee_2', 15, 2],
      ['rd_armchair_4', 17, 2],
      ['rd_plant_palm', 14, 0],
      ['rd_books_stack_1', 17, 0],
      ['rd_lamp_floor', 14, 4],
      // 소파 자리
      ['rd_sofa_long_1', 11, 10],
      ['rd_table_coffee_2', 11, 12],
      ['rd_papasan_4', 14, 12],
      ['rd_lamp_arc_1', 10, 10],
      // 그 밖
      ['rd_plant_palm', 17, 13],
      ['rd_bookshelf_tall_4', 17, 10],
      ['rd_bookshelf_tall_4', 17, 11],
      ['rd_coat_rack', 17, 4],
      ['rd_plant_round', 4, 0],
      ['rd_plant_tall', 4, 13],
      ['rd_stool_round', 6, 2],
      ['rd_stool_round', 7, 2],
      // 앞쪽 작은 탁자 둘
      ['rd_table_cafe', 5, 10],
      ['rd_chair_wood_navy_2', 4, 10],
      ['rd_chair_wood_navy_4', 6, 10],
      ['rd_table_cafe', 8, 12],
      ['rd_chair_wood_navy_2', 7, 12],
      ['rd_chair_wood_navy_4', 9, 12],
    ],
  },
} satisfies Record<string, RoomDef>;

/** 앉는 자리 하나(방 안쪽 좌표): 칸, 보는 쪽(+x 남동, +y 남서, -x 북서, -y 북동), 앉는 면 높이, 앉으러 가는 칸 */
type SeatSpec = readonly [x: number, y: number, face: PropSeat['face'], z: number, fx: number, fy: number];
const SEATS: Record<keyof typeof RIVER_ROOMS, SeatSpec[]> = {
  // 대기 의자 두 줄(10), 벤치(11), 작은 탁자의 둥근 의자 둘(9)
  river_ticket: [
    ...[2, 3, 4].flatMap((x): SeatSpec[] => [[x, 8, 'SW', 10, x, 9], [x, 10, 'SW', 10, x, 11]]),
    [8, 9, 'SE', 11, 9, 9],
    [8, 10, 'SE', 11, 9, 10],
    [10, 10, 'SE', 9, 10, 9],
    [12, 10, 'NW', 9, 12, 9],
  ],
  // 창가 의자 여섯, 큰 탁자 의자 넷, 안락의자 둘, 소파 셋, 라탄 의자, 진열장 앞 둥근 의자 둘, 앞쪽 작은 탁자 의자 넷
  river_cafe: [
    ...[1, 5, 9].flatMap((y): SeatSpec[] => [[1, y, 'SW', 11, 2, y], [1, y + 2, 'NE', 11, 2, y + 2]]),
    [7, 5, 'SW', 11, 6, 5],
    [8, 5, 'SW', 11, 9, 5],
    [7, 8, 'NE', 11, 6, 8],
    [8, 8, 'NE', 11, 9, 8],
    [14, 2, 'SE', 11, 14, 3],
    [17, 2, 'NW', 11, 17, 3],
    [11, 10, 'SW', 11, 11, 11],
    [12, 10, 'SW', 11, 12, 11],
    [13, 10, 'SW', 11, 13, 11],
    [14, 12, 'NW', 11, 14, 11],
    [6, 2, 'NE', 9, 6, 3],
    [7, 2, 'NE', 9, 7, 3],
    [4, 10, 'SE', 11, 4, 11],
    [6, 10, 'NW', 11, 6, 11],
    [7, 12, 'SE', 11, 7, 11],
    [9, 12, 'NW', 11, 9, 11],
  ],
};

/** 그 방의 앉는 자리(맵 좌표, campfire.ts PROP_SEATS가 쓴다). 화면을 돌리면 보는 쪽도 같이 돈다. */
export function riverSeats(id: keyof typeof RIVER_ROOMS): PropSeat[] {
  return SEATS[id].map(([x, y, face, z, fx, fy]) => ({ x: x + ROOM_AT, y: y + ROOM_AT, cx: x + ROOM_AT + 0.5, cy: y + ROOM_AT + 0.5, dx: 0, dy: 0, z, face, turns: true, from: { x: fx + ROOM_AT, y: fy + ROOM_AT } }));
}
