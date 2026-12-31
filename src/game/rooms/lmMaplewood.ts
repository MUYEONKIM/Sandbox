import type { RoomDef } from '../cityRooms';

export const MAPLEWOOD_ROOMS = {
  lm_maplewood: {
    name: '단풍 산장',
    size: [20, 16],
    windowRow: 7,
    look: 'house_red',
    out: { at: 8, to: 'maplewood', sheet: 'city/lm-exit-maplewood' },
    steps: [
      { x: 16, y: 2, to: 'lm_studio', label: '가을 화실', stand: [3, 3] },
    ],
    flights: [
      { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 7, 7, 'mustard_rug'], [9, 5, 17, 12, 'red_rug'], [0, 10, 7, 15, 'honey'],
      [1, 11, 6, 14, 'cream_rug'], [2, 0, 6, 6, 'sun'],
    ],
    walls: [
      ['right', 'lamp', 1], ['right', 'window', 2, 4], ['right', 'post', 7],
      ['right', 'frame', 9, 4], ['right', 'post', 14], ['right', 'shelf', 15, 3],
      ['right', 'lamp', 19], ['left', 'shelf', 0, 3], ['left', 'window', 4, 4],
      ['left', 'lamp', 9], ['left', 'frame', 11, 3], ['frontLeft', 'frame', 1, 4],
      ['frontLeft', 'lamp', 6], ['frontLeft', 'post', 8], ['frontLeft', 'window', 9, 4],
      ['frontLeft', 'post', 14], ['frontLeft', 'lamp', 17], ['frontRight', 'lamp', 1],
      ['frontRight', 'window', 2, 3], ['frontRight', 'post', 6], ['frontRight', 'post', 11],
      ['frontRight', 'frame', 12, 3],
    ],
    props: [
      ['city/ar-r-readtable', 12, 7, 3, 2], ['city/dr-hearth', 3, 1, 2, 1], ['city/sc-r-newbooks', 7, 1, 2, 1],
      ['city/sc-r-newbooks', 9, 1, 2, 1], ['city/ln-r-bookpile', 15, 8, 1, 1], ['city/ln-r-bookpile', 6, 3, 1, 1],
      ['city/ln-r-bookpile', 2, 10, 1, 1], ['city/ln-r-bookpile', 13, 12, 1, 1], ['city/ar-r-lowshelf', 2, 6, 2, 1],
      ['city/ar-r-lowshelf', 5, 12, 2, 1], ['city/ln-r-catbed', 5, 5, 1, 1], ['city/sc-r-plant', 1, 1, 1, 1],
      ['city/sc-r-plant', 11, 3, 1, 1], ['city/sc-r-plant', 17, 13, 1, 1], ['ruin/b-basket', 2, 7, 1, 1],
      ['ruin/b-basket', 8, 11, 1, 1], ['ruin/b-basket', 16, 5, 1, 1], ['city/sc-r-arttable', 13, 2, 2, 1],
      ['city/sc-r-notes', 9, 13, 2, 1],
      ['city/lm-stove', 14, 12, 3, 3],
      ['ruin/b-basket', 0, 11, 1, 1],
      ['ruin/wt-leaves', 17, 0, 1, 1],
      ['city/dr-glass-x', 0, 6, 1, 2],
    ],
    furniture: [
      ['rd_chair_wood_1', 12, 6], ['rd_chair_wood_1', 14, 6], ['rd_chair_wood_1', 13, 10],
      ['rd_chair_wood_1', 14, 3], ['rd_armchair_2', 1, 4], ['rd_armchair_2', 4, 6],
      ['rd_bed_low_1', 2, 12], ['rd_firewood_1', 5, 1], ['rd_firewood_1', 6, 1],
    ],
    spots: [
      { id: 'book', x: 13, y: 8, stand: [13, 9], face: 'NE' },
      { id: 'hearth', x: 3, y: 1, stand: [3, 2], face: 'NE' },
      { id: 'pages', x: 15, y: 8, stand: [15, 9], face: 'NE' },
      { id: 'shelf', x: 3, y: 6, stand: [3, 7], face: 'NE' },
      { id: 'mat', x: 5, y: 5, stand: [6, 5], face: 'NW' },
      { id: 'basket', x: 8, y: 11, stand: [9, 11], face: 'NW' },
      { id: 'palette', x: 13, y: 2, stand: [13, 3], face: 'NE' },
      { id: 'works', x: 7, y: 6, stand: [7, 5], face: 'SW' },
      { id: 'npc-1', x: 11, y: 5, stand: [10, 5], face: 'SE' },
      { id: 'npc-2', x: 11, y: 11, stand: [11, 12], face: 'NE' },
      { id: 'npc-3', x: 16, y: 11, stand: [17, 11], face: 'NW' },
      { id: 'npc-4', x: 4, y: 10, stand: [5, 10], face: 'NW' },
      { id: 'find-1', x: 18, y: 5, stand: [19, 5], face: 'NW' },
      { id: 'find-2', x: 8, y: 13, stand: [8, 14], face: 'NE' },
      { id: 'find-3', x: 9, y: 4, stand: [9, 3], face: 'SW' },
      { id: 'event-palette', x: 17, y: 0, stand: [17, 1], face: 'NE' }, // 녹는 서리
      { id: 'event-npc-3', x: 16, y: 12, stand: [17, 12], face: 'NW' }, // 막힌 굴뚝
      { id: 'event-mat', x: 6, y: 3, stand: [6, 4], face: 'NE' }, // 두 잎갈피
      { id: 'event-shelf', x: 0, y: 7, stand: [0, 8], face: 'NE' }, // 붉은 잎비
      { id: 'event-basket', x: 0, y: 11, stand: [1, 11], face: 'NW' }, // 바구니
    ],
  },
  lm_studio: {
    name: '가을 화실',
    size: [16, 13],
    windowRow: 7,
    look: 'house_coral',
    steps: [
      { x: 3, y: 2, to: 'lm_maplewood', label: '단풍 산장', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [2, 2, 13, 10, 'maple'], [5, 4, 10, 9, 'cream_rug'], [4, 0, 11, 7, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'window', 1, 4], ['right', 'post', 5],
      ['right', 'window', 6, 4], ['right', 'post', 11], ['right', 'frame', 12, 3],
      ['left', 'lamp', 1], ['left', 'canvas', 4, 3], ['left', 'post', 8],
      ['left', 'shelf', 9, 3], ['frontLeft', 'frame', 2, 3], ['frontLeft', 'lamp', 6],
      ['frontLeft', 'window', 7, 4], ['frontLeft', 'post', 12], ['frontLeft', 'lamp', 14],
      ['frontRight', 'shelf', 1, 3], ['frontRight', 'post', 5], ['frontRight', 'canvas', 7, 3],
      ['frontRight', 'lamp', 11],
    ],
    props: [
      ['city/sc-r-arttable', 7, 6, 2, 1], ['city/sc-r-arttable', 5, 1, 2, 1], ['city/sc-r-arttable-x', 2, 7, 1, 2],
      ['city/ar-r-plinth-c', 11, 4, 1, 1], ['city/ar-r-plinth-a', 13, 7, 1, 1], ['city/sc-r-bust', 6, 9, 1, 1],
      ['city/sc-r-plant', 1, 1, 1, 1], ['city/sc-r-plant', 12, 11, 1, 1], ['city/ln-r-bookpile', 5, 6, 1, 1],
      ['city/ln-r-bookpile', 10, 8, 1, 1], ['city/ln-r-desk', 10, 2, 2, 1], ['city/sc-r-notes', 8, 10, 2, 1],
      ['city/dr-windowseat', 7, 0, 2, 1],
      ['orchard/place/press', 14, 0, 2, 2],
      ['land/y-moongate', 13, 8, 3, 2],
    ],
    furniture: [
      ['rd_chair_wood_3', 7, 7], ['rd_chair_wood_3', 11, 3],
    ],
    spots: [
      { id: 'paint', x: 8, y: 6, stand: [9, 6], face: 'NW' },
      { id: 'brush', x: 2, y: 8, stand: [2, 9], face: 'NE' },
      { id: 'study', x: 11, y: 4, stand: [11, 5], face: 'NE' },
      { id: 'sketch', x: 11, y: 2, stand: [12, 2], face: 'NW' },
      { id: 'letter', x: 9, y: 10, stand: [10, 10], face: 'NW' },
      { id: 'event-paint', x: 8, y: 0, stand: [8, 1], face: 'NE' }, // 숲길
      { id: 'event-study', x: 14, y: 1, stand: [14, 2], face: 'NE' }, // 압화틀
      { id: 'event-sketch', x: 14, y: 9, stand: [14, 10], face: 'NE' }, // 담장 위 달
    ],
  },
} satisfies Record<string, RoomDef>;
