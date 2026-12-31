import type { RoomDef } from '../cityRooms';

export const MUSHWOOD_ROOMS = {
  lm_mushwood: {
    name: '버섯 집',
    size: [22, 18],
    windowRow: 0,
    look: 'house_rose',
    out: { at: 9, to: 'mushwood', sheet: 'city/lm-exit-mushwood' },
    steps: [
      { x: 18, y: 2, to: 'lm_spores', label: '포자 온실', stand: [3, 3] },
    ],
    flights: [
      { area: [17, 2, 18, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 8, 7, 'green_rug'], [9, 6, 18, 13, 'cream_rug'], [1, 11, 8, 16, 'rose_rug'],
      [14, 14, 20, 17, 'moss_rug'], [2, 0, 6, 6, 'sun'],
    ],
    walls: [
      ['right', 'shelf', 1, 3], ['right', 'window', 5, 3], ['right', 'lamp', 9],
      ['right', 'post', 11], ['right', 'window', 12, 3], ['right', 'clock', 17],
      ['right', 'shelf', 18, 3], ['left', 'lamp', 1], ['left', 'window', 2, 3],
      ['left', 'post', 6], ['left', 'shelf', 7, 3], ['left', 'lamp', 11],
      ['left', 'window', 13, 3], ['frontLeft', 'window', 1, 4], ['frontLeft', 'lamp', 6],
      ['frontLeft', 'shelf', 8, 3], ['frontLeft', 'window', 13, 4], ['frontLeft', 'post', 18],
      ['frontLeft', 'lamp', 20], ['frontRight', 'lamp', 1], ['frontRight', 'window', 2, 3],
      ['frontRight', 'post', 6], ['frontRight', 'post', 12], ['frontRight', 'window', 13, 3],
      ['frontRight', 'lamp', 17],
    ],
    props: [
      ['city/lm-kettle', 13, 8, 3, 3], ['land/m-table', 3, 3, 2, 2], ['land/m-table', 15, 14, 2, 2],
      ['ruin/m-stool', 3, 5, 1, 1], ['ruin/m-stool', 5, 3, 1, 1], ['ruin/m-stool', 12, 10, 1, 1],
      ['ruin/m-stool', 16, 9, 1, 1], ['ruin/m-stool', 14, 15, 1, 1], ['ruin/m-jar', 3, 0, 1, 1],
      ['ruin/m-jar', 11, 6, 1, 1], ['ruin/m-jar', 17, 15, 1, 1], ['ruin/m-jar', 19, 2, 1, 1],
      ['ruin/m-basket', 8, 3, 1, 1], ['ruin/m-basket', 2, 10, 1, 1], ['ruin/m-basket', 17, 7, 1, 1],
      ['ruin/m-lamp', 2, 6, 1, 1], ['ruin/m-lamp', 9, 4, 1, 1], ['ruin/m-lamp', 17, 12, 1, 1],
      ['ruin/m-lamp', 20, 14, 1, 1], ['ruin/m-lamp', 6, 15, 1, 1], ['land/m-seat', 2, 13, 2, 1],
      ['land/m-seat', 14, 5, 2, 1], ['ruin/m-tiny', 2, 8, 1, 1], ['ruin/m-tiny', 5, 1, 1, 1],
      ['ruin/m-tiny', 15, 3, 1, 1], ['ruin/m-tiny', 10, 12, 1, 1], ['ruin/m-tiny', 18, 15, 1, 1],
      ['ruin/m-puff', 19, 6, 1, 1], ['ruin/m-puff', 7, 14, 1, 1], ['ruin/m-puff', 10, 1, 1, 1],
      ['ruin/m-red', 5, 15, 1, 1], ['ruin/m-red', 20, 16, 1, 1], ['ruin/m-red', 8, 6, 1, 1],
      ['ruin/m-fiddle', 5, 11, 1, 1], ['ruin/m-fiddle', 19, 1, 1, 1], ['city/ln-r-bookbin', 4, 13, 2, 1],
      ['city/ln-r-bookbin', 10, 2, 2, 1], ['kroom/shelf', 1, 1, 2, 1], ['kroom/shelf', 12, 1, 2, 1],
      ['land/m-log', 3, 16, 3, 1], ['land/m-log', 11, 15, 3, 1],
      ['city/mk-r-dry', 4, 12, 2, 1],
      ['ruin/hl-cabinet', 5, 4, 1, 1],
      ['ruin/cg-moss', 0, 11, 1, 1],
      ['ruin/m-puff', 21, 6, 1, 1],
    ],
    furniture: [
      ['rd_bed_low_1', 1, 14],
    ],
    spots: [
      { id: 'kettle', x: 14, y: 10, stand: [14, 11], face: 'NE' },
      { id: 'table', x: 4, y: 4, stand: [4, 5], face: 'NE' },
      { id: 'stool', x: 12, y: 10, stand: [12, 11], face: 'NE' },
      { id: 'jar', x: 11, y: 6, stand: [11, 7], face: 'NE' },
      { id: 'basket', x: 2, y: 10, stand: [2, 11], face: 'NE' },
      { id: 'seat', x: 2, y: 13, stand: [2, 12], face: 'SW' },
      { id: 'fiddle', x: 5, y: 11, stand: [6, 11], face: 'NW' },
      { id: 'works', x: 6, y: 7, stand: [6, 6], face: 'SW' },
      { id: 'npc-1', x: 15, y: 1, stand: [16, 1], face: 'NW' },
      { id: 'npc-2', x: 12, y: 13, stand: [13, 13], face: 'NW' },
      { id: 'npc-3', x: 19, y: 12, stand: [20, 12], face: 'NW' },
      { id: 'npc-4', x: 4, y: 11, stand: [4, 10], face: 'SW' },
      { id: 'find-1', x: 17, y: 6, stand: [18, 6], face: 'NW' },
      { id: 'find-2', x: 8, y: 12, stand: [8, 13], face: 'NE' },
      { id: 'find-3', x: 11, y: 4, stand: [12, 4], face: 'NW' },
      { id: 'event-fiddle', x: 5, y: 12, stand: [6, 12], face: 'NW' }, // 건조대
      { id: 'event-table', x: 5, y: 4, stand: [5, 5], face: 'NE' }, // 찬장의 이름표
      { id: 'event-basket', x: 0, y: 11, stand: [1, 11], face: 'NW' }, // 벽 이끼
      { id: 'event-npc-3', x: 21, y: 6, stand: [21, 7], face: 'NE' }, // 시든 갓
      { id: 'event-jar', x: 3, y: 0, stand: [3, 1], face: 'NE' }, // 유리병
    ],
  },
  lm_spores: {
    name: '포자 온실',
    size: [17, 14],
    windowRow: 0,
    look: 'heartwood',
    steps: [
      { x: 3, y: 2, to: 'lm_mushwood', label: '버섯 집', stand: [18, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 3], [0, 10, 2, 13], [14, 0, 16, 2],
      [13, 12, 16, 13],
    ],
    zones: [
      [4, 3, 12, 10, 'moss_rug'], [1, 7, 7, 12, 'bilge'], [2, 7, 8, 13, 'waterlight'],
      [6, 0, 11, 6, 'sun'],
    ],
    walls: [
      ['right', 'arch', 5, 4], ['right', 'arch', 11, 3], ['left', 'arch', 5, 4],
      ['frontLeft', 'arch', 3, 4], ['frontLeft', 'arch', 9, 3], ['frontRight', 'arch', 4, 5],
    ],
    props: [
      ['land/m-egg', 8, 6, 2, 2], ['land/m-root', 6, 1, 4, 2], ['land/m-log', 10, 10, 3, 1],
      ['land/m-violet', 3, 6, 2, 2], ['land/m-lean', 12, 3, 2, 2], ['ruin/m-tiny', 5, 5, 1, 1],
      ['ruin/m-tiny', 12, 6, 1, 1], ['ruin/m-tiny', 9, 10, 1, 1], ['ruin/m-tiny', 4, 11, 1, 1],
      ['ruin/m-puff', 6, 7, 1, 1], ['ruin/m-puff', 11, 4, 1, 1], ['ruin/m-puff', 3, 9, 1, 1],
      ['ruin/m-red', 8, 4, 1, 1], ['ruin/m-red', 10, 8, 1, 1], ['ruin/m-red', 15, 7, 1, 1],
      ['ruin/m-fiddle', 4, 4, 1, 1], ['ruin/m-fiddle', 12, 8, 1, 1], ['ruin/m-basket', 7, 9, 1, 1],
      ['ruin/m-basket', 11, 2, 1, 1], ['ruin/m-lamp', 6, 3, 1, 1], ['ruin/m-lamp', 14, 6, 1, 1],
      ['ruin/m-lamp', 7, 11, 1, 1], ['land/m-seat', 12, 7, 2, 1],
    ],
    spots: [
      { id: 'egg', x: 9, y: 6, stand: [10, 6], face: 'NW' },
      { id: 'log', x: 11, y: 10, stand: [11, 11], face: 'NE' },
      { id: 'violet', x: 3, y: 7, stand: [3, 8], face: 'NE' },
      { id: 'puff', x: 3, y: 9, stand: [4, 9], face: 'NW' },
      { id: 'gather', x: 7, y: 9, stand: [7, 10], face: 'NE' },
      { id: 'event-gather', x: 10, y: 8, stand: [10, 9], face: 'NE' }, // 갓
    ],
  },
} satisfies Record<string, RoomDef>;
