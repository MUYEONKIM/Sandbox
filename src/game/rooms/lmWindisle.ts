import type { RoomDef } from '../cityRooms';

export const WINDISLE_ROOMS = {
  lm_windisle: {
    name: '풍차 제분소',
    size: [22, 18],
    look: 'attic',
    out: { at: 9, to: 'windisle', sheet: 'city/lm-exit-windisle' },
    steps: [
      { x: 18, y: 2, to: 'lm_bake', label: '빵 굽는 다락', stand: [3, 3] },
    ],
    flights: [
      { area: [17, 2, 18, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 21, 17, 'honey'], [10, 5, 18, 13, 'stage'], [1, 11, 9, 16, 'straw'],
      [0, 0, 7, 5, 'walnut'], [7, 0, 13, 6, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'shelf', 1, 3], ['right', 'post', 5],
      ['right', 'wheel', 8, 4], ['right', 'post', 11], ['right', 'window', 12, 4],
      ['right', 'post', 17], ['right', 'lamp', 19], ['right', 'post', 21],
      ['left', 'post', 1], ['left', 'window', 2, 4], ['left', 'post', 7],
      ['left', 'shelf', 9, 4], ['left', 'post', 14], ['left', 'lamp', 16],
      ['frontLeft', 'post', 1], ['frontLeft', 'wheel', 4, 4], ['frontLeft', 'post', 7],
      ['frontLeft', 'window', 8, 4], ['frontLeft', 'post', 13], ['frontLeft', 'lamp', 15],
      ['frontLeft', 'post', 17], ['frontLeft', 'shelf', 18, 3], ['frontRight', 'post', 0],
      ['frontRight', 'window', 1, 4], ['frontRight', 'post', 6], ['frontRight', 'post', 12],
      ['frontRight', 'wheel', 15, 4], ['frontRight', 'post', 17],
    ],
    props: [
      ['city/lm-mill', 13, 8, 3, 3], ['land/b-sheaves', 1, 12, 3, 1], ['land/b-sheaves', 3, 14, 3, 1],
      ['land/b-sheaves', 5, 12, 3, 1], ['land/b-sheaves', 7, 15, 3, 1], ['ruin/w-ear', 7, 11, 1, 1],
      ['ruin/w-ear', 2, 14, 1, 1], ['ruin/w-ear', 4, 15, 1, 1], ['ruin/w-ear', 8, 13, 1, 1],
      ['ruin/w-ear', 5, 10, 1, 1], ['ruin/w-ear', 11, 15, 1, 1], ['ruin/w-ear', 15, 12, 1, 1],
      ['ruin/w-vane', 12, 3, 1, 1], ['ruin/w-reel', 17, 13, 1, 1], ['ruin/b-basket', 3, 10, 1, 1],
      ['ruin/b-basket', 11, 12, 1, 1], ['ruin/b-basket', 18, 7, 1, 1], ['ruin/b-basket', 7, 2, 1, 1],
      ['kroom/barrel', 1, 1, 1, 1], ['kroom/barrel', 1, 2, 1, 1], ['kroom/barrel', 2, 2, 1, 1],
      ['kroom/barrel', 10, 15, 1, 1], ['kroom/barrel', 19, 15, 1, 1], ['kroom/crates', 2, 4, 1, 1],
      ['kroom/crates', 3, 4, 1, 1], ['kroom/crates', 3, 3, 1, 1], ['kroom/crates', 18, 14, 1, 1],
      ['kroom/crates', 19, 14, 1, 1], ['kroom/crates', 9, 2, 1, 1], ['city/mk-r-pull', 5, 1, 2, 1],
      ['kroom/bread', 5, 4, 1, 1], ['kroom/bread', 17, 6, 1, 1], ['kroom/prep', 4, 3, 2, 1],
      ['kroom/prep', 12, 14, 2, 1], ['land/w-bench', 1, 7, 2, 1], ['land/w-bench', 14, 5, 2, 1],
      ['land/w-bench', 14, 13, 2, 1],
      ['city/lm-mill', 0, 8, 3, 3],
      ['land/w-mini', 11, 0, 2, 2],
      ['land/w-mini', 16, 16, 2, 2],
      ['land/w-mini', 20, 11, 2, 2],
      ['ruin/fm-sacks', 1, 14, 1, 1],
      ['ranch/place/bin', 12, 17, 2, 1],
      ['shoproom/scale', 17, 0, 2, 1],
    ],
    furniture: [
      ['rd_stool_round', 6, 3], ['rd_stool_round', 11, 8], ['rd_stool_round', 17, 10],
    ],
    spots: [
      { id: 'mill', x: 14, y: 10, stand: [14, 11], face: 'NE' },
      { id: 'wheat', x: 2, y: 14, stand: [2, 15], face: 'NE' },
      { id: 'vane', x: 12, y: 3, stand: [12, 4], face: 'NE' },
      { id: 'reel', x: 17, y: 13, stand: [17, 14], face: 'NE' },
      { id: 'basket', x: 11, y: 12, stand: [12, 12], face: 'NW' },
      { id: 'pulley', x: 6, y: 1, stand: [7, 1], face: 'NW' },
      { id: 'board', x: 4, y: 3, stand: [4, 4], face: 'NE' },
      { id: 'works', x: 5, y: 6, stand: [4, 6], face: 'SE' },
      { id: 'npc-1', x: 10, y: 8, stand: [9, 8], face: 'SE' },
      { id: 'npc-2', x: 11, y: 10, stand: [11, 11], face: 'NE' },
      { id: 'npc-3', x: 18, y: 12, stand: [19, 12], face: 'NW' },
      { id: 'npc-4', x: 4, y: 12, stand: [4, 13], face: 'NE' },
      { id: 'find-1', x: 19, y: 6, stand: [20, 6], face: 'NW' },
      { id: 'find-2', x: 9, y: 13, stand: [10, 13], face: 'NW' },
      { id: 'find-3', x: 10, y: 4, stand: [10, 5], face: 'NE' },
      { id: 'event-board', x: 2, y: 8, stand: [3, 8], face: 'NW' }, // 제분기에 붙은 종이
      { id: 'event-vane', x: 12, y: 1, stand: [12, 2], face: 'NE' }, // 풍차 날개
      { id: 'event-reel', x: 17, y: 16, stand: [18, 16], face: 'NW' }, // 날개 축의 새김
      { id: 'event-npc-3', x: 20, y: 12, stand: [20, 13], face: 'NE' }, // 멎은 날개
      { id: 'event-wheat', x: 1, y: 14, stand: [1, 15], face: 'NE' }, // 자루
      { id: 'event-pulley', x: 18, y: 0, stand: [18, 1], face: 'NE' }, // 톱니
      { id: 'event-npc-2', x: 7, y: 11, stand: [8, 11], face: 'NW' }, // 황금 이삭
      { id: 'event-basket', x: 13, y: 17, stand: [14, 17], face: 'NW' }, // 체
    ],
  },
  lm_bake: {
    name: '빵 굽는 다락',
    size: [17, 13],
    look: 'tavern',
    steps: [
      { x: 3, y: 2, to: 'lm_windisle', label: '풍차 제분소', stand: [18, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [5, 0, 12, 4, 'brick_floor'], [3, 5, 13, 11, 'honey'], [5, 6, 10, 10, 'cream_rug'],
      [11, 0, 15, 4, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'lamp', 2], ['right', 'shelf', 4, 2],
      ['right', 'post', 6], ['right', 'menu', 8], ['right', 'post', 10],
      ['right', 'shelf', 11, 2], ['right', 'window', 13, 3], ['left', 'lamp', 2],
      ['left', 'shelf', 4, 3], ['left', 'post', 8], ['left', 'window', 9, 3],
      ['frontLeft', 'window', 1, 3], ['frontLeft', 'lamp', 6], ['frontLeft', 'shelf', 9, 3],
      ['frontLeft', 'post', 13], ['frontLeft', 'lamp', 15], ['frontRight', 'post', 1],
      ['frontRight', 'window', 2, 4], ['frontRight', 'post', 7], ['frontRight', 'shelf', 8, 3],
      ['frontRight', 'lamp', 12],
    ],
    props: [
      ['kroom/range', 7, 1, 3, 1], ['kroom/table-b', 7, 7, 2, 2], ['kroom/barrel', 1, 6, 1, 1],
      ['kroom/barrel', 1, 7, 1, 1], ['kroom/barrel', 2, 7, 1, 1], ['kroom/barrel', 13, 2, 1, 1],
      ['kroom/crates', 13, 10, 1, 1], ['kroom/crates', 14, 10, 1, 1], ['kroom/crates', 14, 9, 1, 1],
      ['kroom/bread', 5, 6, 1, 1], ['kroom/bread', 10, 8, 1, 1], ['kroom/bread', 12, 3, 1, 1],
      ['kroom/prep', 5, 3, 2, 1], ['kroom/prep', 10, 3, 2, 1], ['kroom/shelf', 4, 0, 2, 1],
      ['kroom/shelf', 10, 0, 2, 1], ['city/rv-r-pastry', 11, 10, 2, 1], ['city/mk-r-spice', 1, 10, 2, 1],
      ['ruin/b-basket', 5, 10, 1, 1], ['ruin/b-basket', 12, 7, 1, 1], ['ruin/w-ear', 4, 8, 1, 1],
      ['ruin/w-ear', 3, 10, 1, 1],
      ['land/w-mini', 4, 1, 2, 2],
      ['ruin/fm-sacks', 4, 6, 1, 1],
      ['ruin/fm-sacks', 0, 10, 1, 1],
      ['ruin/fm-sacks', 8, 11, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_3', 7, 9], ['rd_chair_wood_3', 9, 7],
    ],
    spots: [
      { id: 'oven', x: 8, y: 1, stand: [8, 2], face: 'NE' },
      { id: 'dough', x: 8, y: 8, stand: [8, 9], face: 'NE' },
      { id: 'loaf', x: 5, y: 6, stand: [5, 7], face: 'NE' },
      { id: 'pastry', x: 11, y: 10, stand: [11, 11], face: 'NE' },
      { id: 'spice', x: 1, y: 10, stand: [1, 11], face: 'NE' },
      { id: 'event-oven', x: 5, y: 1, stand: [6, 1], face: 'NW' }, // 날개 그림자
      { id: 'event-dough', x: 8, y: 11, stand: [8, 12], face: 'NE' }, // 햇살 속 밀가루
      { id: 'event-loaf', x: 4, y: 6, stand: [4, 7], face: 'NE' }, // 자루 속 들쥐
      { id: 'event-pastry', x: 12, y: 3, stand: [12, 4], face: 'NE' }, // 빵 반죽
      { id: 'event-spice', x: 0, y: 10, stand: [0, 11], face: 'NE' }, // 밀가루 묻은 뺨
    ],
  },
} satisfies Record<string, RoomDef>;
