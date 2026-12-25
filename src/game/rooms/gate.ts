import type { PropSeat } from '../campfire';
import { ROOM_AT, type RoomDef } from '../cityRooms';

/**
 * 역 앞 광장의 건물 안(2026-12-25, hills/citygate.ts의 역과 버스 종점 대합실). 자리는 모두 제가 정한 것. 기차는 다니지 않는다.
 * 구역마다 바닥이 다르고(zones) 벽에는 높은 창, 큰 시계, 벽등을 칠했다(walls). 문은 앞 오른쪽 변이다.
 *
 * 역 대합실(24 × 16, 문 y 8): 문에서 곧게 들어오면 가운데 통로(x 10~12)가 뒤 오른쪽 벽의 관광 안내소 창구로 이어진다
 *   (직원 자리 x 11, y 0 / 손님이 서는 칸 x 11, y 2. 여기서 도감의 도장 쪽을 연다).
 *   통로 서쪽은 긴 의자 여덟 줄, 문 쪽 남동은 의자 네 줄이다. 뒤 오른쪽 벽의 동쪽 끝이 매점(주인 자리 x 19, y 1 / 손님 x 19, y 3),
 *   뒤 왼쪽 벽을 따라 물품 보관함과 안내 지도, 앞 서쪽 구석이 짐 수레와 가방 더미다.
 * 버스 종점 대합실(14 × 10, 문 y 4): 가운데 난로를 의자 줄이 둘러싼다. 뒤 오른쪽 벽에 노선 그림판과 자판기 둘,
 *   뒤 왼쪽 벽을 따라 긴 의자, 문 옆에 기사가 쉬는 작은 탁자(기사 자리 x 11, y 7).
 */
export const GATE_ROOMS = {
  gate_station: {
    name: '역 대합실',
    size: [24, 16],
    look: 'station_high',
    out: { at: 8, to: 'citygate', art: 'wood' },
    zones: [
      // 안내소 앞 나침반 바닥, 가운데 통로와 문 통로, 매점, 의자 구역 둘, 짐 구역
      [8, 0, 15, 4, 'compass'],
      [10, 5, 12, 15, 'runner'],
      [13, 7, 23, 9, 'runner'],
      [17, 0, 23, 4, 'mint_check'],
      [1, 5, 9, 13, 'walnut'],
      [13, 10, 21, 14, 'walnut'],
      [0, 0, 7, 3, 'slate'],
      [0, 14, 8, 15, 'slate'],
    ],
    walls: [
      // 뒤 오른쪽 벽: 높은 창 셋 사이에 큰 시계와 벽등
      ['right', 'window', 1.5, 3],
      ['right', 'lamp', 7.4],
      ['right', 'clock', 11],
      ['right', 'lamp', 15.4],
      ['right', 'window', 17, 3],
      ['right', 'lamp', 22.6],
      // 뒤 왼쪽 벽: 높은 창 둘과 지도, 액자
      ['left', 'window', 1, 3],
      ['left', 'lamp', 5.4],
      ['left', 'map', 6.5],
      ['left', 'lamp', 9.6],
      ['left', 'window', 10.5, 3],
      ['left', 'frame', 14.2, 1],
      // 문이 난 벽(문은 y 7~9)
      ['frontRight', 'window', 1, 3],
      ['frontRight', 'lamp', 5.4],
      ['frontRight', 'lamp', 10.6],
      ['frontRight', 'window', 11.5, 3],
      // 앞 왼쪽 벽
      ['frontLeft', 'window', 1.5, 3],
      ['frontLeft', 'frame', 6.5, 2],
      ['frontLeft', 'window', 10, 3],
      ['frontLeft', 'frame', 15, 2],
      ['frontLeft', 'window', 18.5, 3],
    ],
    props: [
      // 관광 안내소 창구와 그 곁의 지도, 안내 책자
      ['city/gt-r-info', 10, 1, 3, 1],
      ['city/pk-r-map', 7, 0, 2, 1],
      ['city/gt-r-depart', 14, 0, 2, 1],
      ['city/dr-mags', 9, 2, 1, 1],
      ['city/dr-news', 13, 2, 1, 1],
      // 매점: 계산대, 과자 선반, 음료, 냉장고, 커피
      ['city/gt-r-kiosk', 18, 2, 3, 1],
      ['city/pk-r-snacks', 17, 0, 2, 1],
      ['city/pk-r-drinks', 19, 0, 2, 1],
      ['city/pk-r-fridge', 21, 0, 2, 1],
      // 뒤 왼쪽 벽: 물품 보관함 셋과 정수기
      ['city/pk-r-lockers', 1, 0, 2, 1],
      ['city/pk-r-lockers', 3, 0, 2, 1],
      ['city/pk-r-lockers-x', 0, 2, 1, 2],
      ['city/sc-r-water', 5, 0, 1, 1],
      // 긴 의자 줄: 통로 서쪽 여덟, 문 쪽 넷
      ['city/gt-r-bench', 2, 6, 3, 1],
      ['city/gt-r-bench', 6, 6, 3, 1],
      ['city/gt-r-bench', 2, 8, 3, 1],
      ['city/gt-r-bench', 6, 8, 3, 1],
      ['city/gt-r-bench', 2, 10, 3, 1],
      ['city/gt-r-bench', 6, 10, 3, 1],
      ['city/gt-r-bench', 2, 12, 3, 1],
      ['city/gt-r-bench', 6, 12, 3, 1],
      ['city/gt-r-bench', 14, 11, 3, 1],
      ['city/gt-r-bench', 18, 11, 3, 1],
      ['city/gt-r-bench', 14, 13, 3, 1],
      ['city/gt-r-bench', 18, 13, 3, 1],
      // 짐: 가방 더미, 수레, 꾸러미
      ['city/gt-r-bags', 1, 14, 2, 1],
      ['city/ch-trunk', 2, 15, 1, 1],
      ['city/ch-trunk', 0, 15, 1, 1],
      ['city/ln-r-cart', 4, 15, 1, 1],
      ['city/ln-r-parcel', 3, 14, 1, 1],
      ['city/ln-r-parcel', 6, 15, 1, 1],
      ['city/sc-r-umbrella', 23, 11, 1, 1],
    ],
    furniture: [
      ['rd_plant_palm', 0, 0],
      ['rd_plant_palm', 23, 5],
      ['rd_plant_tall', 16, 0],
      ['rd_plant_tall', 6, 0],
      ['rd_plant_monstera', 0, 5],
      ['rd_plant_monstera', 23, 15],
      ['rd_plant_olive', 13, 15],
      ['rd_plant_rubber', 9, 15],
      ['rd_bench_wood_1', 0, 8],
      ['rd_bench_wood_1', 0, 11],
      ['rd_coat_rack', 23, 12],
      ['rd_trolley_1', 7, 14],
      ['rd_lamp_floor', 22, 10],
      ['rd_table_cafe', 15, 3],
      ['rd_stool_round', 14, 3],
      ['rd_stool_round', 16, 3],
    ],
  },
  gate_bus: {
    name: '버스 종점 대합실',
    size: [14, 10],
    look: 'station',
    out: { at: 4, to: 'citygate', art: 'wood' },
    zones: [
      [3, 2, 9, 8, 'green_rug'],
      [0, 0, 13, 1, 'slate'],
      [10, 6, 13, 9, 'walnut'],
    ],
    walls: [
      ['right', 'window', 0.6, 2],
      ['right', 'lamp', 3.2],
      ['right', 'map', 6],
      ['right', 'lamp', 8.6],
      ['right', 'clock', 12],
      ['left', 'window', 1, 2],
      ['left', 'lamp', 4.4],
      ['left', 'window', 5.5, 2],
      ['frontRight', 'frame', 0.8, 1],
      ['frontRight', 'lamp', 2.4],
      ['frontRight', 'lamp', 6.6],
      ['frontRight', 'window', 7.2, 2],
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'frame', 5, 2],
      ['frontLeft', 'window', 9, 2],
    ],
    props: [
      // 시간표와 노선 그림판, 자판기 둘, 가방 더미
      ['city/gt-r-depart', 3, 0, 2, 1],
      ['city/gt-r-board', 5, 0, 2, 1],
      ['city/gt-r-vend', 8, 0, 2, 1],
      ['city/gt-r-bags', 10, 0, 2, 1],
      // 난로를 둘러싼 의자 줄
      ['city/gt-r-bench', 4, 3, 3, 1],
      ['city/gt-r-bench', 4, 7, 3, 1],
      ['city/gt-r-bench-x', 0, 3, 1, 3],
      ['city/gt-r-bench-x', 8, 4, 1, 3],
      ['city/ch-trunk', 0, 9, 1, 1],
      ['city/dr-news', 12, 0, 1, 1],
      ['city/gt-r-stove', 5, 5, 1, 1],
      ['city/sc-r-umbrella', 13, 6, 1, 1],
    ],
    furniture: [
      ['rd_plant_tall', 0, 0],
      ['rd_plant_palm', 13, 0],
      ['rd_table_cafe', 11, 8],
      ['rd_stool_round', 10, 8],
      ['rd_stool_round', 12, 8],
      ['rd_coat_rack', 13, 9],
      ['rd_plant_monstera', 1, 9],
      ['rd_bench_wood_2', 1, 1],
    ],
  },
} satisfies Record<string, RoomDef>;

/** 줄 의자(소품)의 앉는 자리: 방 안 칸, 보는 쪽, 앉으러 가는 칸. 가구 의자는 roomSeats.ts가 뽑는다 */
type SeatSpec = readonly [x: number, y: number, face: PropSeat['face'], fx: number, fy: number];
const row = (x: number, y: number): SeatSpec[] => [0, 1, 2].map((i): SeatSpec => [x + i, y, 'SW', x + i, y + 1]);
const SEATS: Record<keyof typeof GATE_ROOMS, SeatSpec[]> = {
  gate_station: [...[6, 8, 10, 12].flatMap((y) => [...row(2, y), ...row(6, y)]), ...[11, 13].flatMap((y) => [...row(14, y), ...row(18, y)])],
  gate_bus: [...row(4, 3), ...row(4, 7), ...[3, 4, 5].map((y): SeatSpec => [0, y, 'SE', 1, y]), ...[4, 5, 6].map((y): SeatSpec => [8, y, 'SE', 9, y])],
};

export function gateSeats(id: keyof typeof GATE_ROOMS): PropSeat[] {
  return SEATS[id].map(([x, y, face, fx, fy]) => ({ x: x + ROOM_AT, y: y + ROOM_AT, cx: x + ROOM_AT + 0.5, cy: y + ROOM_AT + 0.5, dx: 0, dy: 0, z: 10, face, turns: true, from: { x: fx + ROOM_AT, y: fy + ROOM_AT } }));
}
