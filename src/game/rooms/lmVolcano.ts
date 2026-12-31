import type { RoomDef } from '../cityRooms';

export const VOLCANO_ROOMS = {
  lm_volcano: {
    name: '화산 관측소',
    size: [20, 16],
    windowRow: 3,
    look: 'basalt',
    out: { at: 8, to: 'volcano', sheet: 'city/lm-exit-volcano' },
    steps: [
      { x: 16, y: 2, to: 'lm_records', label: '지질 자료실', stand: [3, 3] },
    ],
    flights: [
      { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 18, 14, 'soot'], [2, 2, 7, 5, 'ember'], [10, 5, 16, 11, 'ember'],
      [2, 11, 10, 14, 'soot'], [10, 0, 15, 5, 'soot'],
    ],
    walls: [
      ['right', 'map', 1, 3], ['right', 'post', 4], ['right', 'window', 5, 4],
      ['right', 'clock', 10], ['right', 'shelf', 12, 3], ['right', 'post', 16],
      ['right', 'lamp', 18], ['left', 'lamp', 2], ['left', 'cork', 5],
      ['left', 'window', 7, 3], ['left', 'shelf', 11, 3], ['frontLeft', 'map', 2, 3],
      ['frontLeft', 'lamp', 6], ['frontLeft', 'window', 8, 4], ['frontLeft', 'shelf', 14, 3],
      ['frontLeft', 'post', 18], ['frontRight', 'lamp', 2], ['frontRight', 'window', 3, 2],
      ['frontRight', 'post', 5], ['frontRight', 'post', 11], ['frontRight', 'lamp', 13],
    ],
    props: [
      ['city/lm-analyzer', 12, 7, 3, 3], ['land/v-kit', 2, 11, 2, 1], ['land/v-basalt', 2, 1, 3, 2],
      ['land/v-basalt', 6, 1, 3, 2], ['ruin/v-sulfur', 1, 6, 1, 1], ['ruin/v-sulfur', 13, 0, 1, 1],
      ['ruin/v-sulfur', 4, 14, 1, 1], ['ruin/v-cinder', 1, 4, 1, 1], ['ruin/v-cinder', 5, 2, 1, 1],
      ['ruin/v-cinder', 8, 14, 1, 1], ['ruin/v-cinder', 15, 1, 1, 1], ['ruin/v-pot', 10, 1, 1, 1],
      ['ruin/st-gears', 1, 12, 1, 1], ['kroom/table-c', 1, 8, 2, 2], ['ruin/v-hex', 1, 14, 1, 1],
      ['ruin/v-hex', 7, 0, 1, 1], ['ruin/v-hex', 14, 13, 1, 1], ['land/v-bomb', 11, 13, 2, 2],
      ['land/v-rail', 1, 5, 3, 1], ['land/v-rail', 10, 0, 3, 1], ['ruin/y-books', 3, 9, 1, 1],
      ['ruin/y-books', 6, 14, 1, 1], ['ruin/i-crate', 4, 13, 1, 1], ['ruin/i-crate', 5, 13, 1, 1],
      ['ruin/i-crate', 5, 14, 1, 1], ['ruin/i-crate', 1, 10, 1, 1],
      ['city/dr-glass', 14, 0, 2, 1],
      ['city/lm-stove', 12, 1, 3, 3],
      ['city/ch-tea', 11, 10, 1, 1],
      ['city/dn-clockpost', 18, 11, 1, 1],
      ['ruin/dr-bowl', 0, 12, 1, 1],
      ['city/ch-screen', 18, 0, 2, 1],
    ],
    furniture: [
      ['rd_stool_round', 3, 8], ['rd_stool_round', 4, 11],
    ],
    spots: [
      { id: 'seismograph', x: 13, y: 9, stand: [13, 10], face: 'NE' },
      { id: 'kit', x: 2, y: 11, stand: [2, 12], face: 'NE' },
      { id: 'sulfur', x: 1, y: 6, stand: [1, 7], face: 'NE' },
      { id: 'pot', x: 10, y: 1, stand: [10, 2], face: 'NE' },
      { id: 'sample', x: 1, y: 12, stand: [1, 13], face: 'NE' },
      { id: 'journal', x: 1, y: 8, stand: [0, 8], face: 'SE' },
      { id: 'rock', x: 11, y: 14, stand: [11, 15], face: 'NE' },
      { id: 'works', x: 6, y: 6, stand: [6, 5], face: 'SW' },
      { id: 'npc-1', x: 18, y: 5, stand: [18, 4], face: 'SW' },
      { id: 'npc-2', x: 11, y: 11, stand: [12, 11], face: 'NW' },
      { id: 'npc-3', x: 16, y: 11, stand: [16, 12], face: 'NE' },
      { id: 'npc-4', x: 5, y: 11, stand: [6, 11], face: 'NW' },
      { id: 'find-1', x: 16, y: 6, stand: [16, 7], face: 'NE' },
      { id: 'find-2', x: 8, y: 12, stand: [9, 12], face: 'NW' },
      { id: 'find-3', x: 9, y: 4, stand: [10, 4], face: 'NW' },
      { id: 'event-seismograph', x: 15, y: 0, stand: [16, 0], face: 'NW' }, // 관측창
      { id: 'event-npc-3', x: 19, y: 0, stand: [19, 1], face: 'NE' }, // 닫힌 환기창
      { id: 'event-kit', x: 18, y: 11, stand: [19, 11], face: 'NW' }, // 계기판
      { id: 'event-pot', x: 12, y: 1, stand: [11, 1], face: 'SE' }, // 풀무
      { id: 'event-sulfur', x: 0, y: 12, stand: [0, 13], face: 'NE' }, // 재받이
      { id: 'event-sample', x: 8, y: 14, stand: [8, 15], face: 'NE' }, // 걷히는 재
      { id: 'event-journal', x: 14, y: 8, stand: [15, 8], face: 'NW' }, // 관측 일지
      { id: 'event-npc-2', x: 11, y: 10, stand: [12, 10], face: 'NW' }, // 떨리는 잔
    ],
  },
  lm_records: {
    name: '지질 자료실',
    size: [16, 13],
    windowRow: 3,
    look: 'stone',
    steps: [
      { x: 3, y: 2, to: 'lm_volcano', label: '화산 관측소', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 15, 12, 'concrete'], [1, 6, 6, 11, 'steel_tile'], [8, 3, 13, 9, 'navy_rug'],
      [5, 0, 11, 4, 'screen_glow'],
    ],
    walls: [
      ['right', 'shelf', 0, 3], ['right', 'lamp', 4], ['right', 'window', 5, 4],
      ['right', 'cork', 11], ['right', 'clock', 14], ['left', 'lamp', 1],
      ['left', 'map', 4, 3], ['left', 'post', 8], ['left', 'window', 9, 3],
      ['frontLeft', 'cork', 2], ['frontLeft', 'lamp', 5], ['frontLeft', 'shelf', 7, 4],
      ['frontLeft', 'map', 12, 3], ['frontRight', 'shelf', 1, 3], ['frontRight', 'lamp', 5],
      ['frontRight', 'window', 7, 4],
    ],
    props: [
      ['city/sc-r-libdesk', 8, 6, 3, 1], ['city/sc-r-globe', 12, 6, 1, 1], ['city/sc-r-newbooks', 7, 1, 2, 1],
      ['city/sc-r-newbooks', 10, 1, 2, 1], ['land/v-kit', 2, 8, 2, 1], ['land/v-kit', 4, 10, 2, 1],
      ['ruin/v-pot', 13, 2, 1, 1], ['ruin/v-cinder', 1, 7, 1, 1], ['ruin/v-cinder', 2, 10, 1, 1],
      ['ruin/v-cinder', 6, 9, 1, 1], ['ruin/v-sulfur', 3, 6, 1, 1], ['ruin/v-sulfur', 5, 8, 1, 1],
      ['city/ln-r-bookpile', 8, 5, 1, 1], ['city/ln-r-bookpile', 10, 9, 1, 1], ['city/ln-r-cart', 12, 10, 1, 1],
      ['ruin/m-jar', 4, 12, 1, 1],
      ['city/rg-r-lens', 7, 6, 1, 1],
      ['ruin/v-lava-a', 12, 12, 1, 1],
      ['city/dn-clockpost', 0, 3, 1, 1],
      ['city/mk-kilnout', 14, 0, 2, 2],
    ],
    furniture: [
      ['rd_stool_round', 9, 5], ['rd_stool_round', 4, 7],
    ],
    spots: [
      { id: 'register', x: 9, y: 6, stand: [9, 7], face: 'NE' },
      { id: 'globe', x: 12, y: 6, stand: [12, 7], face: 'NE' },
      { id: 'test', x: 2, y: 8, stand: [2, 9], face: 'NE' },
      { id: 'case', x: 4, y: 10, stand: [4, 11], face: 'NE' },
      { id: 'cart', x: 12, y: 10, stand: [12, 11], face: 'NE' },
      { id: 'event-test', x: 0, y: 3, stand: [1, 3], face: 'NW' }, // 압력관
      { id: 'event-case', x: 4, y: 12, stand: [5, 12], face: 'NW' }, // 재를 담은 유리병
      { id: 'event-globe', x: 14, y: 1, stand: [14, 2], face: 'NE' }, // 유리 불기
      { id: 'event-register', x: 7, y: 6, stand: [7, 7], face: 'NE' }, // 비뚤어진 보안경
      { id: 'event-cart', x: 12, y: 12, stand: [13, 12], face: 'NW' }, // 아지랑이
    ],
  },
} satisfies Record<string, RoomDef>;
