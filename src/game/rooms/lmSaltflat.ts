import type { RoomDef } from '../cityRooms';

export const SALTFLAT_ROOMS = {
  lm_saltflat: {
    name: '옛 기차 객차',
    size: [28, 9],
    look: 'station',
    out: { at: 4, to: 'saltflat', sheet: 'city/lm-exit-saltflat' },
    steps: [
      { x: 24, y: 2, to: 'lm_dining', label: '옛 기차 식당차', stand: [3, 3] },
    ],
    flights: [
      { area: [23, 2, 24, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 27, 8, 'walnut'], [1, 3, 26, 5, 'red_rug'], [17, 0, 22, 2, 'navy_rug'],
      [0, 0, 3, 8, 'steel_tile'], [24, 0, 27, 8, 'steel_tile'],
    ],
    walls: [
      ['right', 'clock', 1], ['right', 'window', 3, 3], ['right', 'window', 7, 3],
      ['right', 'window', 11, 3], ['right', 'window', 15, 3], ['right', 'window', 19, 3],
      ['right', 'window', 23, 3], ['right', 'lamp', 27], ['left', 'lamp', 1],
      ['left', 'map', 4, 3], ['left', 'lamp', 7], ['frontLeft', 'lamp', 1],
      ['frontLeft', 'window', 3, 3], ['frontLeft', 'window', 7, 3], ['frontLeft', 'window', 11, 3],
      ['frontLeft', 'window', 15, 3], ['frontLeft', 'window', 19, 3], ['frontLeft', 'window', 23, 3],
      ['frontLeft', 'clock', 27], ['frontRight', 'lamp', 1], ['frontRight', 'lamp', 7],
    ],
    props: [
      ['city/rv-r-model', 19, 1, 2, 1], ['city/gt-r-bench-x', 2, 0, 1, 3], ['city/gt-r-bench-x', 5, 0, 1, 3],
      ['city/gt-r-bench-x', 8, 0, 1, 3], ['city/gt-r-bench-x', 13, 0, 1, 3], ['city/gt-r-bench-x', 16, 0, 1, 3],
      ['city/gt-r-bench-x', 2, 6, 1, 3], ['city/gt-r-bench-x', 6, 6, 1, 3], ['city/gt-r-bench-x', 11, 6, 1, 3],
      ['city/gt-r-bench-x', 14, 6, 1, 3], ['city/gt-r-bench-x', 18, 6, 1, 3], ['city/gt-r-bench-x', 22, 6, 1, 3],
      ['city/gt-r-bags', 3, 1, 2, 1], ['city/gt-r-bags', 9, 7, 2, 1], ['city/gt-r-bags', 19, 7, 2, 1],
      ['city/gt-r-bags', 25, 7, 2, 1], ['city/gt-r-board', 23, 0, 2, 1], ['city/rv-r-timetable', 10, 0, 2, 1],
      ['ruin/u-lamp', 0, 2, 1, 1], ['ruin/u-lamp', 12, 1, 1, 1], ['ruin/u-lamp', 21, 2, 1, 1],
      ['ruin/u-lamp', 26, 8, 1, 1], ['ruin/u-wheel', 0, 6, 1, 1], ['ruin/u-basket', 16, 7, 1, 1],
      ['ruin/u-basket', 21, 1, 1, 1], ['ruin/u-basket', 6, 1, 1, 1], ['land/u-seat', 20, 6, 2, 1],
      ['land/u-seat', 3, 7, 2, 1],
      ['city/dr-glass', 14, 0, 2, 1],
      ['ruin/hl-scrolls', 8, 8, 1, 1],
      ['city/ar-r-ticket', 2, 4, 2, 2],
      ['city/dr-glass', 17, 0, 2, 1],
      ['ruin/u-whistle', 27, 0, 1, 1],
    ],
    furniture: [
      ['rd_lamp_floor', 1, 0], ['rd_lamp_floor', 15, 2], ['rd_lamp_floor', 26, 0],
    ],
    spots: [
      { id: 'model', x: 19, y: 1, stand: [19, 2], face: 'NE' },
      { id: 'bags', x: 3, y: 1, stand: [3, 2], face: 'NE' },
      { id: 'board', x: 24, y: 0, stand: [25, 0], face: 'NW' },
      { id: 'timetable', x: 10, y: 0, stand: [10, 1], face: 'NE' },
      { id: 'lantern', x: 0, y: 2, stand: [0, 3], face: 'NE' },
      { id: 'wheel', x: 0, y: 6, stand: [0, 7], face: 'NE' },
      { id: 'seat', x: 20, y: 6, stand: [20, 5], face: 'SW' },
      { id: 'works', x: 7, y: 3, stand: [6, 3], face: 'SE' },
      { id: 'npc-1', x: 25, y: 5, stand: [24, 5], face: 'SE' },
      { id: 'npc-2', x: 14, y: 5, stand: [14, 4], face: 'SW' },
      { id: 'npc-3', x: 23, y: 6, stand: [24, 6], face: 'NW' },
      { id: 'npc-4', x: 4, y: 5, stand: [4, 4], face: 'SW' },
      { id: 'find-1', x: 21, y: 3, stand: [21, 4], face: 'NE' },
      { id: 'find-2', x: 12, y: 5, stand: [12, 4], face: 'SW' },
      { id: 'find-3', x: 12, y: 3, stand: [13, 3], face: 'NW' },
      { id: 'event-model', x: 15, y: 0, stand: [15, 1], face: 'NE' }, // 차창
      { id: 'event-wheel', x: 27, y: 0, stand: [27, 1], face: 'NE' }, // 기적
      { id: 'event-board', x: 3, y: 5, stand: [3, 6], face: 'NE' }, // 검표기
      { id: 'event-timetable', x: 11, y: 0, stand: [11, 1], face: 'NE' }, // 신호기
      { id: 'event-lantern', x: 18, y: 0, stand: [19, 0], face: 'NW' }, // 빛나는 레일
      { id: 'event-seat', x: 8, y: 8, stand: [8, 7], face: 'SW' }, // 차표
      { id: 'event-npc-3', x: 25, y: 7, stand: [25, 8], face: 'NE' }, // 놓고 간 가방
    ],
  },
  lm_dining: {
    name: '옛 기차 식당차',
    size: [28, 9],
    look: 'diner',
    steps: [
      { x: 3, y: 2, to: 'lm_saltflat', label: '옛 기차 객차', stand: [24, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 27, 8, 'walnut'], [0, 3, 27, 5, 'runner'], [18, 0, 27, 2, 'cream_tile'],
      [19, 6, 27, 8, 'terra'],
    ],
    walls: [
      ['right', 'lamp', 1], ['right', 'window', 3, 3], ['right', 'window', 7, 3],
      ['right', 'window', 11, 3], ['right', 'window', 15, 3], ['right', 'shelf', 19, 3],
      ['right', 'menu', 23], ['right', 'lamp', 26], ['left', 'lamp', 1],
      ['left', 'menu', 4], ['left', 'lamp', 7], ['frontLeft', 'lamp', 1],
      ['frontLeft', 'window', 3, 3], ['frontLeft', 'window', 7, 3], ['frontLeft', 'window', 11, 3],
      ['frontLeft', 'window', 15, 3], ['frontLeft', 'window', 19, 3], ['frontLeft', 'window', 23, 3],
      ['frontLeft', 'lamp', 27], ['frontRight', 'lamp', 2], ['frontRight', 'clock', 4],
      ['frontRight', 'lamp', 7],
    ],
    props: [
      ['kroom/table-a', 5, 1, 2, 2], ['kroom/table-a', 13, 6, 2, 2], ['kroom/table-b', 6, 6, 2, 2],
      ['kroom/table-b', 14, 1, 2, 2], ['kroom/table-c', 9, 1, 2, 2], ['kroom/table-c', 9, 6, 2, 2],
      ['city/rv-r-bar', 19, 1, 3, 1], ['city/rv-r-pastry', 23, 1, 2, 1], ['city/rv-r-beans', 25, 1, 2, 1],
      ['kroom/range', 23, 7, 3, 1], ['kroom/prep', 20, 7, 2, 1], ['kroom/bread', 19, 7, 1, 1],
      ['kroom/shelf', 1, 7, 2, 1], ['kroom/shelf', 21, 0, 2, 1], ['city/gt-r-bags', 16, 7, 2, 1],
      ['ruin/u-lamp', 1, 1, 1, 1], ['ruin/u-lamp', 12, 1, 1, 1], ['ruin/u-lamp', 18, 7, 1, 1],
      ['city/dr-rail', 16, 0, 2, 1],
      ['ruin/hl-books-open', 26, 2, 1, 1],
      ['city/dr-windowseat', 7, 0, 2, 1],
      ['city/dr-windowseat-x', 0, 2, 1, 2],
      ['city/dr-glass', 25, 0, 2, 1],
    ],
    furniture: [
      ['rd_chair_wood_2', 4, 1], ['rd_chair_wood_2', 7, 1], ['rd_chair_wood_2', 8, 1],
      ['rd_chair_wood_2', 11, 1], ['rd_chair_wood_2', 13, 1], ['rd_chair_wood_2', 16, 1],
      ['rd_chair_wood_2', 5, 7], ['rd_chair_wood_2', 8, 7], ['rd_chair_wood_2', 11, 7],
      ['rd_chair_wood_2', 12, 7], ['rd_chair_wood_2', 15, 7], ['rd_stool_round', 20, 2],
      ['rd_stool_round', 22, 2],
    ],
    spots: [
      { id: 'dinner', x: 5, y: 2, stand: [5, 3], face: 'NE' },
      { id: 'tea', x: 9, y: 7, stand: [9, 8], face: 'NE' },
      { id: 'bar', x: 20, y: 1, stand: [20, 0], face: 'SW' },
      { id: 'cake', x: 23, y: 1, stand: [23, 2], face: 'NE' },
      { id: 'beans', x: 26, y: 1, stand: [27, 1], face: 'NW' },
      { id: 'galley', x: 24, y: 7, stand: [24, 8], face: 'NE' },
      { id: 'event-cake', x: 17, y: 0, stand: [17, 1], face: 'NE' }, // 흔들린 손잡이
      { id: 'event-bar', x: 7, y: 0, stand: [6, 0], face: 'SE' }, // 세 정거장
      { id: 'event-tea', x: 0, y: 3, stand: [1, 3], face: 'NW' }, // 창가 자리
      { id: 'event-galley', x: 26, y: 0, stand: [27, 0], face: 'NW' }, // 성에 너머 역
      { id: 'event-dinner', x: 1, y: 1, stand: [0, 1], face: 'SE' }, // 역의 불
      { id: 'event-beans', x: 26, y: 2, stand: [27, 2], face: 'NW' }, // 차장의 수첩
    ],
  },
} satisfies Record<string, RoomDef>;
