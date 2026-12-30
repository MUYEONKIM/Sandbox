import type { PropSeat } from '../campfire';
import type { RoomDef } from '../cityRooms';

/** 방 바닥의 뒤 모서리 칸(cityRooms.ts ROOM_AT과 같은 값. 서로 불러오지 않게 여기 따로 적는다) */
const ROOM_AT = 15;

/**
 * 강변의 건물 안(2026-12-25, hills/cityriver.ts의 매표소와 유리 온실 카페). 자리는 모두 제가 정한 것.
 * 구역마다 바닥이 다르고(zones) 벽에는 창, 깃발 줄, 구명환, 지도, 키를 칠했다(walls). 문은 앞 오른쪽 변이다.
 *
 * 매표소(14 × 12, 문 y 6): 뒤 오른쪽 벽 앞에 매표 창구(직원 자리 x 9, y 0)와 시간표 판, 강 지도, 구명환 걸이.
 *   가운데 나침반 바닥에 배 모형, 앞 왼쪽이 기다리는 자리(푸른 깔개, 의자 두 줄과 벤치)다. 창구 옆 칸에서 유람선을 바로 탄다.
 * 강변 카페(18 × 14, 문 y 7): 뒤 오른쪽 벽 앞에 진열장과 계산대(주인 자리 x 9, y 0), 구석에 벽난로와 안락의자.
 *   뒤 왼쪽 벽은 강이 보이는 큰 창 셋이고 창마다 탁자와 의자가 있다. 그 벽 끝이 테라스로 나가는 흰 문이다(그림만). 가운데 큰 탁자, 앞쪽에 소파 자리.
 * 배 창고(28 × 22, 문 y 11, 2026-12-30): 가운데 받침 위에 반쯤 지은 나무배, 둘레에 작업대 넷. 물로 열린 문으로 강물이 안까지 들어와 나룻배 둘이 떠 있다.
 * 물레방앗간(20 × 16, 문 y 8): 가운데 맷돌, 뒤 벽 앞에서 바깥 물레와 함께 도는 톱니 둘, 자루를 쌓은 다락.
 * 등대(18 × 16, 문 y 8): 벽을 도는 계단으로 올라온 등실. 가운데 큰 유리 등, 뒤 오른쪽 창 앞에 망원경(sights/river.ts).
 */
export const RIVER_ROOMS = {
  river_ticket: {
    name: '매표소',
    size: [14, 12],
    look: 'station_high',
    out: { at: 6, to: 'cityriver', art: 'wood' },
    boards: [{ x: 12, y: 2, name: '유람선', map: 'cityriver', ride: 'river-boat' }],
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
  river_boathouse: {
    name: '배 창고',
    size: [28, 22],
    look: 'boatshed',
    out: { at: 11, to: 'cityriver', art: 'barn' },
    zones: [
      [6, 6, 20, 14, 'stage'],
      [0, 5, 4, 16, 'slip'],
      [5, 5, 5, 16, 'barn_walk'],
      [20, 1, 26, 5, 'navy_rug'],
      [21, 10, 27, 12, 'runner'],
      [19, 16, 26, 20, 'terra'],
    ],
    walls: [
      ['right', 'beam', 0.5], ['right', 'oars', 3], ['right', 'pane', 5, 3], ['right', 'beam', 9], ['right', 'tack', 11.5], ['right', 'pane', 14, 3], ['right', 'beam', 18], ['right', 'map', 20], ['right', 'ring', 23], ['right', 'pane', 24.5, 2], ['right', 'beam', 27.5],
      // 물로 열린 문 둘. 안으로 들어온 물길(zones slip)과 이어진다
      ['left', 'beam', 0.5], ['left', 'tack', 2.8], ['left', 'arch', 5.2, 5], ['left', 'beam', 11], ['left', 'arch', 11.8, 5], ['left', 'oars', 19], ['left', 'beam', 21.5],
      ['frontRight', 'beam', 0.5], ['frontRight', 'pane', 3, 3], ['frontRight', 'lamp', 8], ['frontRight', 'lamp', 15], ['frontRight', 'pane', 17, 3], ['frontRight', 'beam', 21.5],
      ['frontLeft', 'beam', 0.5], ['frontLeft', 'arch', 5.5, 5], ['frontLeft', 'ring', 12], ['frontLeft', 'arch', 13.5, 5], ['frontLeft', 'oars', 21], ['frontLeft', 'pane', 23.5, 3], ['frontLeft', 'beam', 27.5],
    ],
    props: [
      // 받침 위에서 짓고 있는 배와 둘레의 작업대
      ['city/rg-r-hull', 10, 9, 7, 3],
      ['city/rg-r-bench', 8, 6, 3, 1], ['city/rg-r-bench', 14, 6, 3, 1], ['city/rg-r-bench', 11, 14, 3, 1], ['city/rg-r-bench-x', 20, 7, 1, 3],
      ['work-sawhorse', 7, 13, 2, 1], ['work-sawhorse', 16, 14, 2, 1],
      // 뒤 벽: 켜 놓은 널, 통나무, 노, 밧줄
      ['city/rg-r-rack', 1, 0, 3, 1], ['city/rg-r-rack', 5, 0, 3, 1], ['city/rg-r-rack', 9, 0, 3, 1], ['work-logpile', 13, 0, 2, 1], ['work-logpile', 15, 0, 2, 1],
      ['city/pk-r-oars', 17, 0, 2, 1], ['city/rg-r-coils', 12, 0, 1, 1], ['city/rg-r-coils', 19, 0, 1, 1], ['city/rg-r-coils', 0, 1, 1, 1], ['city/rg-r-coils', 0, 3, 1, 1],
      // 물길에 띄워 둔 나룻배 둘
      ['city/rv-rowboat-x', 2, 7, 1, 2], ['city/rv-rowboat-x', 2, 13, 1, 2],
      ['city/rg-r-rack-x', 0, 18, 1, 3], ['city/rv-r-rings', 3, 21, 2, 1], ['city/rv-nets', 5, 21, 2, 1], ['city/rv-canoes', 22, 21, 2, 1], ['city/rv-canoes', 24, 21, 2, 1],
      ['city/rv-r-model', 24, 0, 2, 1], ['smithy-barrel', 7, 21, 1, 1], ['smithy-barrel', 8, 21, 1, 1], ['coop-crates', 9, 21, 1, 1], ['city/pk-r-buoys', 27, 21, 1, 1],
      ['city/rg-r-rack', 11, 21, 3, 1], ['city/hm-tools', 19, 14, 1, 1], ['city/hm-tools', 6, 6, 1, 1],
    ],
    closed: [[0, 5, 4, 16]],
    furniture: [
      // 도면을 펴 놓은 큰 탁자
      ['rd_table_long_1', 22, 2], ['rd_lamp_desk', 23, 2], ['rd_books_stack_1', 22, 2], ['rd_stool_round', 22, 4], ['rd_stool_round', 23, 4], ['rd_bookshelf_tall_1', 26, 0], ['rd_chest_wood_1', 21, 0], ['rd_clock_desk', 21, 0],
      // 쉬는 자리
      ['rd_heater_round_on', 25, 17], ['rd_bench_wood_1', 20, 17], ['rd_armchair_3', 24, 19], ['rd_table_cafe', 22, 18], ['rd_kettle_1', 22, 18], ['rd_firewood_1', 26, 16], ['rd_coat_rack', 27, 14],
      ['rd_box_cardboard', 17, 21], ['rd_box_cardboard', 18, 21], ['rd_lamp_floor', 27, 6], ['rd_plant_tall', 27, 8], ['rd_basket_rattan', 15, 21],
    ],
  },
  river_mill: {
    name: '물레방앗간',
    size: [20, 16],
    look: 'millhouse',
    out: { at: 8, to: 'cityriver', art: 'wood' },
    zones: [
      [7, 5, 13, 11, 'dais'],
      [0, 0, 9, 3, 'barn_walk'],
      [14, 7, 19, 9, 'runner'],
      [14, 1, 19, 5, 'terra'],
      [1, 11, 6, 14, 'straw'],
    ],
    walls: [
      ['right', 'beam', 9.6], ['right', 'window', 16.5, 2], ['right', 'lamp', 15.6], ['right', 'beam', 19.5],
      ['left', 'beam', 3.6], ['left', 'window', 5, 3], ['left', 'lamp', 9], ['left', 'window', 10, 3], ['left', 'beam', 14.5],
      ['frontRight', 'window', 1, 3], ['frontRight', 'lamp', 5.5], ['frontRight', 'lamp', 11], ['frontRight', 'window', 12, 3],
      ['frontLeft', 'beam', 0.5], ['frontLeft', 'window', 3, 3], ['frontLeft', 'lamp', 8], ['frontLeft', 'window', 10, 3], ['frontLeft', 'lamp', 15], ['frontLeft', 'beam', 19.5],
    ],
    props: [
      ['city/rg-r-loft', 0, 0, 9, 3], ['city/rg-r-millstone', 9, 7, 3, 3],
      ['city/ch-sacks', 7, 5, 1, 1], ['city/ch-sacks', 8, 5, 1, 1], ['city/ch-sacks', 13, 11, 1, 1], ['city/ch-sacks', 12, 11, 1, 1], ['city/ch-sacks', 13, 10, 1, 1],
      ['city/ch-sacks', 0, 10, 1, 1], ['city/ch-sacks', 0, 11, 1, 1], ['city/ch-sacks', 1, 10, 1, 1], ['city/ch-sacks', 0, 4, 1, 1],
      ['farm-bales', 2, 14, 2, 1], ['farm-bales', 4, 15, 2, 1], ['farm-bales-x', 0, 13, 1, 2], ['smithy-barrel', 0, 6, 1, 1], ['smithy-barrel', 0, 7, 1, 1], ['coop-crates', 0, 8, 1, 1], ['city/hm-tools', 19, 14, 1, 1],
    ],
    // 벽 앞에서 도는 큰 톱니(game/riverSide.ts)
    closed: [[10, 0, 15, 1]],
    furniture: [
      // 가루를 담고 다는 탁자
      ['rd_table_long_1', 15, 3], ['rd_bread_basket', 15, 3], ['rd_books_stack_1', 16, 3], ['rd_stool_round', 15, 5], ['rd_stool_round', 16, 5], ['rd_bookshelf_tall_1', 18, 0], ['rd_shelf_cube_1', 17, 0], ['rd_bread_basket', 17, 0], ['rd_chest_wood_1', 19, 3],
      ['rd_table_oak', 15, 12], ['rd_bench_wood_1', 13, 13], ['rd_armchair_4', 18, 12], ['rd_heater_round_on', 18, 14], ['rd_firewood_1', 16, 15], ['rd_plant_tall', 19, 5], ['rd_plant_monstera', 19, 11],
      ['rd_basket_rattan', 7, 15], ['rd_box_cardboard', 8, 15], ['rd_lamp_floor', 10, 15],
    ],
  },
  river_light: {
    name: '등대',
    size: [18, 16],
    look: 'lamproom',
    out: { at: 8, to: 'cityriver', art: 'wood' },
    zones: [
      [5, 5, 12, 12, 'compass'],
      [13, 7, 17, 9, 'runner'],
      [10, 0, 16, 3, 'navy_rug'],
      [1, 11, 4, 14, 'cream_rug'],
      [4, 4, 13, 13, 'lantern'],
    ],
    walls: [
      ['right', 'view', 9.2, 3], ['right', 'view', 12.2, 3], ['right', 'view', 15.2, 2], ['right', 'lamp', 8.6],
      ['left', 'view', 5.4, 3], ['left', 'view', 8.4, 3], ['left', 'view', 11.4, 3], ['left', 'lamp', 15],
      ['frontRight', 'view', 0.6, 3], ['frontRight', 'view', 3.4, 2], ['frontRight', 'lamp', 6], ['frontRight', 'lamp', 11], ['frontRight', 'view', 12, 3],
      ['frontLeft', 'view', 0.8, 3], ['frontLeft', 'view', 4, 3], ['frontLeft', 'lamp', 7.6], ['frontLeft', 'view', 8.2, 3], ['frontLeft', 'view', 11.4, 3], ['frontLeft', 'view', 14.6, 3],
    ],
    props: [
      ['city/dt-r-stair-b', 0, 0, 9, 2], ['city/dt-r-stair-a', 0, 2, 2, 3],
      ['city/rg-r-lens', 8, 8, 2, 2], ['city/tw-scope', 13, 1, 1, 1],
      ['city/rv-r-model', 3, 15, 2, 1], ['city/rg-r-coils', 0, 15, 1, 1], ['smithy-barrel', 17, 15, 1, 1], ['smithy-barrel', 16, 15, 1, 1], ['city/rv-r-rings', 6, 15, 2, 1], ['city/pk-r-buoys', 17, 13, 1, 1],
    ],
    furniture: [
      // 등대지기의 책상과 쉬는 자리
      ['rd_table_long_1', 1, 8], ['rd_books_stack_1', 1, 8], ['rd_lamp_desk', 1, 9], ['rd_stool_round', 3, 8], ['rd_bookshelf_tall_1', 0, 6], ['rd_chest_wood_1', 16, 0],
      ['rd_armchair_1', 1, 12], ['rd_table_cafe', 2, 12], ['rd_kettle_1', 2, 12], ['rd_armchair_4', 3, 12], ['rd_heater_round_on', 1, 14],
      ['rd_plant_tall', 17, 5], ['rd_plant_monstera', 17, 11], ['rd_coat_rack', 17, 3], ['rd_plant_snake', 0, 10], ['rd_bench_wood_1', 13, 13], ['rd_clock_desk', 16, 0], ['rd_basket_rattan', 10, 15], ['rd_lamp_floor', 12, 15],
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
  // 도면 탁자의 의자 둘, 긴 의자, 안락의자
  river_boathouse: [[22, 4, 'NE', 9, 22, 5], [23, 4, 'NE', 9, 23, 5], [20, 17, 'SE', 11, 21, 17], [20, 18, 'SE', 11, 21, 18], [24, 19, 'SW', 11, 24, 20]],
  river_mill: [[15, 5, 'NE', 9, 15, 6], [16, 5, 'NE', 9, 16, 6], [13, 13, 'SE', 11, 14, 13], [13, 14, 'SE', 11, 14, 14], [18, 12, 'NW', 11, 18, 11]],
  river_light: [[3, 8, 'NW', 9, 4, 8], [1, 12, 'SE', 11, 1, 11], [3, 12, 'NW', 11, 3, 11], [13, 13, 'SE', 11, 14, 13], [13, 14, 'SE', 11, 14, 14]],
};

/** 그 방의 앉는 자리(맵 좌표, campfire.ts PROP_SEATS가 쓴다). 화면을 돌리면 보는 쪽도 같이 돈다. */
export function riverSeats(id: keyof typeof RIVER_ROOMS): PropSeat[] {
  return SEATS[id].map(([x, y, face, z, fx, fy]) => ({ x: x + ROOM_AT, y: y + ROOM_AT, cx: x + ROOM_AT + 0.5, cy: y + ROOM_AT + 0.5, dx: 0, dy: 0, z, face, turns: true, from: { x: fx + ROOM_AT, y: fy + ROOM_AT } }));
}
