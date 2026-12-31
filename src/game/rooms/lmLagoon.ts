import type { RoomDef } from '../cityRooms';

export const LAGOON_ROOMS = {
  lm_lagoon: {
    name: '산호 수상집',
    size: [20, 16],
    windowRow: 4,
    look: 'coast',
    out: { at: 8, to: 'lagoon', sheet: 'city/lm-exit-lagoon' },
    steps: [
      { x: 16, y: 2, to: 'lm_coral', label: '산호 작업실', stand: [3, 3] },
    ],
    flights: [
      { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [9, 5, 16, 10, 'teal_rug'], [7, 0, 14, 6, 'waterlight'], [1, 10, 8, 14, 'straw'],
      [2, 1, 7, 4, 'straw'], [9, 11, 19, 15, 'honey'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'window', 1, 4], ['right', 'post', 5],
      ['right', 'oars', 8], ['right', 'post', 10], ['right', 'window', 11, 4],
      ['right', 'post', 16], ['right', 'ring', 18], ['left', 'lamp', 1],
      ['left', 'window', 2, 4], ['left', 'fish', 8], ['left', 'post', 10],
      ['left', 'window', 11, 3], ['frontLeft', 'post', 1], ['frontLeft', 'oars', 3],
      ['frontLeft', 'post', 5], ['frontLeft', 'window', 6, 4], ['frontLeft', 'post', 11],
      ['frontLeft', 'shelf', 12, 3], ['frontLeft', 'post', 16], ['frontLeft', 'lamp', 18],
      ['frontRight', 'lamp', 1], ['frontRight', 'window', 2, 3], ['frontRight', 'post', 6],
      ['frontRight', 'post', 11], ['frontRight', 'lamp', 12], ['frontRight', 'fish', 14],
    ],
    props: [
      ['city/pk-r-rowboat', 11, 7, 3, 1], ['city/pk-r-vests', 9, 0, 2, 1], ['city/pk-r-oars', 15, 0, 2, 1],
      ['ruin/l-cocos', 0, 5, 1, 1], ['ruin/l-cocos', 18, 12, 1, 1], ['ruin/l-cocos', 5, 14, 1, 1],
      ['ruin/l-towel', 13, 1, 1, 1], ['ruin/l-towel', 1, 12, 1, 1], ['ruin/l-clam', 14, 13, 1, 1],
      ['ruin/l-clam', 2, 3, 1, 1], ['ruin/shell-a', 2, 7, 1, 1], ['ruin/shell-a', 15, 12, 1, 1],
      ['ruin/shell-a', 4, 13, 1, 1], ['ruin/shell-c', 5, 2, 1, 1], ['ruin/shell-c', 8, 1, 1, 1],
      ['ruin/shell-c', 12, 14, 1, 1], ['ruin/l-hibi', 18, 0, 1, 1], ['ruin/l-hibi', 0, 8, 1, 1],
      ['ruin/l-hibi', 9, 14, 1, 1], ['city/pk-r-buoys', 0, 4, 1, 1], ['city/pk-r-buoys', 9, 1, 1, 1],
      ['city/pk-r-cooler', 17, 14, 1, 1], ['city/lm-bunk', 1, 10, 4, 1], ['land/k-seat', 0, 7, 2, 1],
      ['land/k-seat', 10, 1, 2, 1], ['city/pk-r-work-x', 1, 4, 1, 3],
      ['ruin/l-hibi', 0, 1, 1, 1], ['ruin/l-clam', 0, 2, 1, 1], ['kroom/barrel', 7, 0, 1, 1], ['kroom/barrel', 8, 0, 1, 1],
      ['city/dr-glass', 13, 0, 2, 1],
      ['land/fm-laundry-x', 0, 11, 1, 2],
      ['ruin/m-jar', 18, 14, 1, 1],
      ['ruin/ct-laundry', 0, 14, 1, 1],
      ['city/lm-porthole', 0, 0, 2, 1],
      ['ruin/l-crab', 3, 0, 1, 1],
      ['ruin/l-clam', 5, 0, 1, 1],
    ],
    furniture: [
      ['rd_stool_round', 10, 10], ['rd_stool_round', 14, 7],
    ],
    spots: [
      { id: 'boat', x: 12, y: 7, stand: [12, 8], face: 'NE' },
      { id: 'vests', x: 10, y: 0, stand: [11, 0], face: 'NW' },
      { id: 'oars', x: 16, y: 0, stand: [17, 0], face: 'NW' },
      { id: 'towel', x: 1, y: 12, stand: [1, 13], face: 'NE' },
      { id: 'clam', x: 14, y: 13, stand: [14, 14], face: 'NE' },
      { id: 'cooler', x: 17, y: 14, stand: [17, 15], face: 'NE' },
      { id: 'hammock', x: 3, y: 10, stand: [3, 11], face: 'NE' },
      { id: 'works', x: 6, y: 5, stand: [6, 4], face: 'SW' },
      { id: 'npc-1', x: 11, y: 4, stand: [12, 4], face: 'NW' },
      { id: 'npc-2', x: 11, y: 12, stand: [12, 12], face: 'NW' },
      { id: 'npc-3', x: 15, y: 10, stand: [15, 11], face: 'NE' },
      { id: 'npc-4', x: 4, y: 8, stand: [4, 7], face: 'SW' },
      { id: 'find-1', x: 16, y: 6, stand: [16, 7], face: 'NE' },
      { id: 'find-2', x: 8, y: 12, stand: [9, 12], face: 'NW' },
      { id: 'find-3', x: 9, y: 3, stand: [10, 3], face: 'NW' },
      { id: 'event-vests', x: 13, y: 0, stand: [12, 0], face: 'SE' }, // 창문
      { id: 'event-boat', x: 1, y: 0, stand: [2, 0], face: 'NW' }, // 바닥창
      { id: 'event-towel', x: 0, y: 11, stand: [1, 11], face: 'NW' }, // 빨랫줄
      { id: 'event-cooler', x: 18, y: 14, stand: [18, 15], face: 'NE' }, // 병 속의 종이
      { id: 'event-npc-2', x: 3, y: 0, stand: [3, 1], face: 'NE' }, // 옆걸음 손님
      { id: 'event-hammock', x: 9, y: 1, stand: [9, 2], face: 'NE' }, // 물장구
      { id: 'event-oars', x: 5, y: 0, stand: [5, 1], face: 'NE' }, // 분홍빛 알
      { id: 'event-npc-3', x: 0, y: 14, stand: [1, 14], face: 'NW' }, // 날리는 편지
    ],
  },
  lm_coral: {
    name: '산호 작업실',
    size: [17, 13],
    windowRow: 4,
    look: 'coast',
    steps: [
      { x: 3, y: 2, to: 'lm_lagoon', label: '산호 수상집', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 16, 12, 'walnut'], [5, 3, 12, 9, 'flood'], [6, 5, 10, 8, 'dais'],
      [4, 3, 13, 11, 'waterlight'],
    ],
    walls: [
      ['right', 'window', 1, 4], ['right', 'post', 6], ['right', 'lamp', 8],
      ['right', 'oars', 10], ['right', 'window', 12, 4], ['left', 'post', 1],
      ['left', 'shelf', 3, 3], ['left', 'post', 7], ['left', 'fish', 9],
      ['frontLeft', 'post', 1], ['frontLeft', 'lamp', 4], ['frontLeft', 'window', 5, 4],
      ['frontLeft', 'post', 10], ['frontLeft', 'oars', 12], ['frontRight', 'window', 1, 3],
      ['frontRight', 'lamp', 6], ['frontRight', 'shelf', 8, 3],
    ],
    props: [
      ['land/l-reef', 7, 6, 2, 2], ['ruin/l-clam', 5, 4, 1, 1], ['ruin/l-clam', 12, 8, 1, 1],
      ['ruin/l-cocos', 2, 9, 1, 1], ['ruin/l-cocos', 14, 5, 1, 1], ['ruin/l-towel', 3, 6, 1, 1],
      ['ruin/l-hibi', 4, 10, 1, 1], ['ruin/l-hibi', 12, 3, 1, 1], ['city/pk-r-work-x', 1, 6, 1, 3],
      ['city/pk-r-rack-x', 15, 7, 1, 3], ['city/pk-r-boat', 7, 1, 3, 1], ['ruin/shell-a', 6, 9, 1, 1],
      ['ruin/shell-a', 9, 4, 1, 1], ['ruin/shell-a', 4, 6, 1, 1], ['ruin/shell-c', 10, 10, 1, 1],
      ['ruin/shell-c', 2, 8, 1, 1], ['ruin/shell-c', 13, 6, 1, 1], ['city/pk-r-buoys', 4, 3, 1, 1],
      ['city/pk-r-buoys', 12, 11, 1, 1],
      ['land/k-net', 0, 5, 3, 1],
      ['ruin/ct-laundry', 0, 10, 1, 1],
      ['land/shells', 0, 0, 2, 2],
      ['ruin/ab-anemone', 4, 0, 1, 1],
    ],
    spots: [
      { id: 'coral', x: 8, y: 7, stand: [8, 8], face: 'NE' },
      { id: 'shell', x: 5, y: 4, stand: [6, 4], face: 'NW' },
      { id: 'cloth', x: 3, y: 6, stand: [3, 7], face: 'NE' },
      { id: 'workbench', x: 1, y: 7, stand: [0, 7], face: 'SE' },
      { id: 'canoe', x: 8, y: 1, stand: [8, 2], face: 'NE' },
      { id: 'event-workbench', x: 0, y: 5, stand: [0, 6], face: 'NE' }, // 산호 낚시
      { id: 'event-shell', x: 1, y: 1, stand: [1, 2], face: 'NE' }, // 소라
      { id: 'event-canoe', x: 4, y: 0, stand: [4, 1], face: 'NE' }, // 말미잘
      { id: 'event-cloth', x: 0, y: 10, stand: [1, 10], face: 'NW' }, // 빨랫줄
    ],
  },
} satisfies Record<string, RoomDef>;
