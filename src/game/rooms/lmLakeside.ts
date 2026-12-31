import type { RoomDef } from '../cityRooms';

export const LAKESIDE_ROOMS = {
  lm_lakeside: {
    name: '호숫가 오두막',
    size: [20, 16],
    windowRow: 8,
    look: 'house_teal',
    out: { at: 8, to: 'lakeside', sheet: 'city/lm-exit-lakeside' },
    steps: [
      { x: 16, y: 2, to: 'lm_fishing', label: '낚시 창고', stand: [3, 3] },
    ],
    flights: [
      { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [9, 5, 16, 11, 'blue_rug'], [0, 0, 7, 15, 'walnut'], [2, 2, 6, 6, 'honey'],
      [2, 10, 6, 14, 'navy_rug'], [10, 0, 15, 6, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'oars', 2], ['right', 'post', 4],
      ['right', 'window', 5, 4], ['right', 'post', 10], ['right', 'fish', 12],
      ['right', 'window', 14, 4], ['right', 'post', 19], ['left', 'lamp', 1],
      ['left', 'window', 2, 3], ['left', 'shelf', 6, 3], ['left', 'post', 10],
      ['left', 'oars', 13], ['frontLeft', 'window', 1, 3], ['frontLeft', 'ring', 5],
      ['frontLeft', 'lamp', 8], ['frontLeft', 'post', 10], ['frontLeft', 'window', 11, 4],
      ['frontLeft', 'post', 16], ['frontLeft', 'fish', 18], ['frontRight', 'lamp', 1],
      ['frontRight', 'oars', 4], ['frontRight', 'post', 6], ['frontRight', 'post', 11],
      ['frontRight', 'window', 12, 3],
    ],
    props: [
      ['city/lm-chart', 11, 7, 3, 2], ['city/pk-r-rack-x', 0, 2, 1, 3], ['city/pk-r-work-x', 0, 7, 1, 3],
      ['city/pk-r-oars', 4, 0, 2, 1], ['city/pk-r-vests', 7, 0, 2, 1], ['city/pk-r-cooler', 0, 5, 1, 1],
      ['city/pk-r-buoys', 2, 2, 1, 1], ['city/pk-r-buoys', 13, 1, 1, 1], ['city/pk-r-wait', 9, 13, 3, 1],
      ['ruin/n-fish', 2, 8, 1, 1], ['ruin/n-fish', 14, 3, 1, 1], ['ruin/n-fish', 14, 13, 1, 1],
      ['kroom/barrel', 17, 13, 1, 1], ['kroom/barrel', 17, 14, 1, 1], ['kroom/barrel', 16, 14, 1, 1],
      ['kroom/barrel', 10, 1, 1, 1], ['land/n-dory', 12, 0, 2, 1], ['city/ln-r-bookpile', 4, 13, 1, 1],
      ['city/lm-shelf-0', 1, 10, 2, 1], ['city/lm-shelf-0', 1, 14, 2, 1], ['land/k-net', 4, 1, 3, 1],
      ['city/dr-glass', 0, 0, 2, 1],
      ['city/dr-windowseat', 9, 15, 2, 1],
      ['city/dr-aqua', 16, 0, 2, 1],
      ['ruin/w-reel', 5, 15, 1, 1],
      ['city/pk-r-oars-x', 5, 7, 1, 2],
    ],
    furniture: [
      ['rd_chair_wood_1', 11, 6], ['rd_chair_wood_1', 13, 6], ['rd_chair_wood_1', 12, 10],
      ['rd_bed_double_white_1', 1, 12],
    ],
    spots: [
      { id: 'chart', x: 12, y: 8, stand: [12, 9], face: 'NE' },
      { id: 'rack', x: 0, y: 3, stand: [1, 3], face: 'NW' },
      { id: 'work', x: 0, y: 8, stand: [1, 8], face: 'NW' },
      { id: 'oars', x: 4, y: 0, stand: [3, 0], face: 'SE' },
      { id: 'cooler', x: 0, y: 5, stand: [0, 6], face: 'NE' },
      { id: 'bench', x: 10, y: 13, stand: [10, 14], face: 'NE' },
      { id: 'fish', x: 2, y: 8, stand: [3, 8], face: 'NW' },
      { id: 'works', x: 6, y: 6, stand: [6, 5], face: 'SW' },
      { id: 'npc-1', x: 11, y: 4, stand: [10, 4], face: 'SE' },
      { id: 'npc-2', x: 10, y: 11, stand: [11, 11], face: 'NW' },
      { id: 'npc-3', x: 16, y: 11, stand: [17, 11], face: 'NW' },
      { id: 'npc-4', x: 4, y: 10, stand: [4, 11], face: 'NE' },
      { id: 'find-1', x: 15, y: 6, stand: [15, 7], face: 'NE' },
      { id: 'find-2', x: 8, y: 11, stand: [8, 12], face: 'NE' },
      { id: 'find-3', x: 9, y: 4, stand: [9, 3], face: 'SW' },
      { id: 'event-cooler', x: 0, y: 0, stand: [0, 1], face: 'NE' }, // 물안개
      { id: 'event-npc-2', x: 10, y: 15, stand: [11, 15], face: 'NW' }, // 창가의 물새
      { id: 'event-chart', x: 17, y: 0, stand: [17, 1], face: 'NE' }, // 물안경
      { id: 'event-work', x: 5, y: 15, stand: [6, 15], face: 'NW' }, // 릴
      { id: 'event-bench', x: 13, y: 1, stand: [13, 2], face: 'NE' }, // 나란한 두 찌
      { id: 'event-oars', x: 5, y: 8, stand: [5, 9], face: 'NE' }, // 노
    ],
  },
  lm_fishing: {
    name: '낚시 창고',
    size: [17, 13],
    windowRow: 8,
    look: 'coast',
    steps: [
      { x: 3, y: 2, to: 'lm_lakeside', label: '호숫가 오두막', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 16, 12, 'stage'], [5, 5, 14, 9, 'flood'], [1, 5, 5, 10, 'dais'],
      [5, 5, 14, 10, 'waterlight'],
    ],
    walls: [
      ['right', 'post', 1], ['right', 'shelf', 2, 3], ['right', 'post', 6],
      ['right', 'oars', 8], ['right', 'post', 10], ['right', 'window', 11, 4],
      ['right', 'lamp', 16], ['left', 'post', 1], ['left', 'lamp', 3],
      ['left', 'fish', 6], ['left', 'shelf', 8, 3], ['frontLeft', 'post', 1],
      ['frontLeft', 'window', 2, 4], ['frontLeft', 'post', 7], ['frontLeft', 'fish', 9],
      ['frontLeft', 'oars', 12], ['frontLeft', 'lamp', 15], ['frontRight', 'post', 1],
      ['frontRight', 'window', 2, 3], ['frontRight', 'lamp', 6], ['frontRight', 'post', 8],
      ['frontRight', 'shelf', 9, 3],
    ],
    props: [
      ['land/n-boat', 8, 6, 4, 2], ['land/n-pots', 6, 2, 2, 1], ['land/n-pots', 12, 2, 2, 1],
      ['land/n-pots', 2, 9, 2, 1], ['ruin/n-ring', 11, 4, 1, 1], ['ruin/n-fish', 4, 8, 1, 1],
      ['ruin/n-fish', 12, 10, 1, 1], ['land/k-net', 5, 10, 3, 1], ['city/pk-r-rack-x', 1, 5, 1, 3],
      ['city/pk-r-vests', 6, 1, 2, 1], ['city/pk-r-oars', 9, 2, 2, 1], ['city/pk-r-buoys', 4, 6, 1, 1],
      ['city/pk-r-buoys', 14, 8, 1, 1], ['city/pk-r-cooler', 3, 10, 1, 1], ['kroom/barrel', 14, 3, 1, 1],
      ['kroom/barrel', 15, 3, 1, 1], ['kroom/barrel', 14, 4, 1, 1], ['ruin/n-bollard', 7, 6, 1, 1],
      ['ruin/n-bollard', 12, 7, 1, 1],
      ['ruin/hl-books-open', 3, 12, 1, 1],
      ['city/rv-rod', 9, 0, 1, 1],
    ],
    spots: [
      { id: 'skiff', x: 9, y: 7, stand: [9, 8], face: 'NE' },
      { id: 'pots', x: 6, y: 2, stand: [6, 3], face: 'NE' },
      { id: 'net', x: 6, y: 10, stand: [6, 11], face: 'NE' },
      { id: 'paddle', x: 9, y: 2, stand: [9, 3], face: 'NE' },
      { id: 'box', x: 3, y: 10, stand: [3, 11], face: 'NE' },
      { id: 'event-pots', x: 4, y: 6, stand: [5, 6], face: 'NW' }, // 부표
      { id: 'event-box', x: 3, y: 12, stand: [4, 12], face: 'NW' }, // 낚시 수첩
      { id: 'event-paddle', x: 9, y: 0, stand: [9, 1], face: 'NE' }, // 찌낚시
    ],
  },
} satisfies Record<string, RoomDef>;
