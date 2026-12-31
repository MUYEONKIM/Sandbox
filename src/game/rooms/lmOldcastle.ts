import type { RoomDef } from '../cityRooms';

export const OLDCASTLE_ROOMS = {
  lm_oldcastle: {
    name: '성채의 대전',
    size: [26, 22],
    look: 'keep',
    out: { at: 11, to: 'oldcastle', sheet: 'city/lm-exit-oldcastle' },
    steps: [
      { x: 22, y: 3, to: 'lm_armory', label: '갑옷 회랑', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    zones: [
      [0, 0, 7, 21, 'slate'], [9, 3, 22, 18, 'marble'], [11, 7, 21, 15, 'red_rug'],
      [18, 10, 25, 12, 'runner'], [1, 13, 6, 20, 'soot'], [2, 2, 6, 6, 'dais'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'banner', 2], ['right', 'pillar', 4],
      ['right', 'arch', 5, 3], ['right', 'pillar', 9], ['right', 'lamp', 11],
      ['right', 'pillar', 13], ['right', 'arch', 14, 3], ['right', 'pillar', 18],
      ['right', 'banner', 20], ['right', 'pillar', 22], ['right', 'lamp', 24],
      ['left', 'pillar', 1], ['left', 'lamp', 3], ['left', 'banner', 5],
      ['left', 'pillar', 7], ['left', 'arch', 9, 4], ['left', 'pillar', 14],
      ['left', 'banner', 16], ['left', 'lamp', 18], ['left', 'pillar', 21],
      ['frontLeft', 'pillar', 1], ['frontLeft', 'banner', 3], ['frontLeft', 'pillar', 6],
      ['frontLeft', 'lamp', 8], ['frontLeft', 'pillar', 10], ['frontLeft', 'arch', 12, 4],
      ['frontLeft', 'pillar', 17], ['frontLeft', 'lamp', 19], ['frontLeft', 'pillar', 21],
      ['frontLeft', 'banner', 24], ['frontRight', 'pillar', 0], ['frontRight', 'arch', 1, 3],
      ['frontRight', 'pillar', 5], ['frontRight', 'lamp', 7], ['frontRight', 'pillar', 9],
      ['frontRight', 'pillar', 14], ['frontRight', 'lamp', 16], ['frontRight', 'arch', 17, 3],
      ['frontRight', 'pillar', 21],
    ],
    props: [
      ['city/lm-throne', 16, 10, 3, 3], ['land/oc-knight', 13, 5, 2, 2], ['land/oc-knight', 13, 16, 2, 2],
      ['land/oc-knight', 19, 5, 2, 2], ['land/oc-knight', 20, 16, 2, 2], ['ruin/oc-banner', 16, 7, 1, 1],
      ['ruin/oc-banner', 16, 15, 1, 1], ['ruin/oc-banner', 2, 8, 1, 1], ['ruin/oc-banner', 2, 13, 1, 1],
      ['ruin/oc-rack', 0, 2, 1, 1], ['ruin/oc-rack', 0, 16, 1, 1], ['ruin/oc-rack', 5, 19, 1, 1],
      ['ruin/oc-barrel', 1, 19, 1, 1], ['ruin/oc-barrel', 2, 19, 1, 1], ['ruin/oc-barrel', 3, 18, 1, 1],
      ['ruin/oc-barrel', 4, 1, 1, 1], ['ruin/oc-barrel', 24, 18, 1, 1], ['ruin/oc-helmet', 2, 16, 1, 1],
      ['ruin/oc-helmet', 6, 18, 1, 1], ['ruin/oc-helmet', 5, 3, 1, 1], ['ruin/oc-helmet', 21, 20, 1, 1],
      ['ruin/oc-lamp', 3, 2, 1, 1], ['ruin/oc-lamp', 3, 6, 1, 1], ['ruin/oc-lamp', 4, 15, 1, 1],
      ['ruin/oc-lamp', 4, 19, 1, 1], ['ruin/oc-lamp', 11, 7, 1, 1], ['ruin/oc-lamp', 11, 15, 1, 1],
      ['ruin/oc-lamp', 19, 8, 1, 1], ['ruin/oc-lamp', 19, 14, 1, 1], ['ruin/oc-lamp', 24, 6, 1, 1],
      ['ruin/oc-lamp', 24, 16, 1, 1], ['land/oc-window', 9, 0, 4, 1], ['land/oc-window', 15, 0, 4, 1],
      ['land/oc-window-b', 2, 14, 3, 1], ['ruin/oc-stones', 3, 8, 1, 1], ['ruin/oc-stones', 6, 13, 1, 1],
      ['ruin/oc-stones', 14, 18, 1, 1], ['ruin/oc-stones', 24, 3, 1, 1], ['land/oc-rubble', 0, 10, 3, 2],
      ['land/oc-rubble', 19, 1, 3, 2], ['land/oc-rubble', 8, 17, 3, 2], ['land/oc-rubble-x', 24, 19, 2, 3],
      ['city/gt-r-bench-x', 5, 9, 1, 3], ['city/gt-r-bench-x', 8, 3, 1, 3], ['city/gt-r-bench-x', 7, 15, 1, 3],
      ['city/gt-r-bench-x', 21, 7, 1, 3], ['city/gt-r-bench-x', 21, 13, 1, 3], ['kroom/table-c', 4, 4, 2, 2],
      ['land/kc-organ', 0, 4, 2, 2],
      ['city/fc-candle', 18, 8, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_1', 4, 3], ['rd_chair_wood_1', 4, 6],
    ],
    spots: [
      { id: 'throne', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'guard', x: 13, y: 6, stand: [13, 7], face: 'NE' },
      { id: 'rack', x: 0, y: 2, stand: [0, 3], face: 'NE' },
      { id: 'visor', x: 2, y: 16, stand: [2, 17], face: 'NE' },
      { id: 'brazier', x: 19, y: 8, stand: [19, 9], face: 'NE' },
      { id: 'table', x: 5, y: 5, stand: [6, 5], face: 'NW' },
      { id: 'works', x: 8, y: 9, stand: [8, 8], face: 'SW' },
      { id: 'npc-1', x: 23, y: 11, stand: [23, 12], face: 'NE' },
      { id: 'npc-2', x: 14, y: 14, stand: [14, 13], face: 'SW' },
      { id: 'npc-3', x: 23, y: 14, stand: [24, 14], face: 'NW' },
      { id: 'npc-4', x: 4, y: 12, stand: [4, 13], face: 'NE' },
      { id: 'find-1', x: 23, y: 8, stand: [24, 8], face: 'NW' },
      { id: 'find-2', x: 9, y: 15, stand: [9, 14], face: 'SW' },
      { id: 'find-3', x: 11, y: 5, stand: [11, 6], face: 'NE' },
      { id: 'event-throne', x: 17, y: 0, stand: [17, 1], face: 'NE' }, // 긴 창
      { id: 'event-guard', x: 4, y: 14, stand: [5, 14], face: 'NW' }, // 창살 그림자
      { id: 'event-rack', x: 0, y: 5, stand: [0, 6], face: 'NE' }, // 건반
      { id: 'event-brazier', x: 18, y: 8, stand: [18, 9], face: 'NE' }, // 촛대
      { id: 'event-visor', x: 2, y: 13, stand: [3, 13], face: 'NW' }, // 문장
    ],
  },
  lm_armory: {
    name: '갑옷 회랑',
    size: [20, 14],
    look: 'keep',
    steps: [
      { x: 3, y: 2, to: 'lm_oldcastle', label: '성채의 대전', stand: [22, 4] },
      { x: 16, y: 2, to: 'lm_cellar', label: '지하 술광', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 19, 13, 'slate'], [0, 6, 19, 8, 'runner'], [4, 1, 14, 4, 'marble'],
      [4, 10, 14, 12, 'marble'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'lamp', 2], ['right', 'pillar', 4],
      ['right', 'banner', 6], ['right', 'pillar', 8], ['right', 'arch', 9, 3],
      ['right', 'pillar', 12], ['right', 'banner', 14], ['right', 'pillar', 16],
      ['right', 'lamp', 18], ['left', 'lamp', 2], ['left', 'pillar', 4],
      ['left', 'banner', 7], ['left', 'pillar', 10], ['left', 'lamp', 12],
      ['frontLeft', 'pillar', 0], ['frontLeft', 'banner', 3], ['frontLeft', 'pillar', 5],
      ['frontLeft', 'lamp', 7], ['frontLeft', 'arch', 9, 3], ['frontLeft', 'pillar', 13],
      ['frontLeft', 'lamp', 15], ['frontLeft', 'banner', 18], ['frontRight', 'lamp', 2],
      ['frontRight', 'pillar', 4], ['frontRight', 'banner', 7], ['frontRight', 'pillar', 10],
      ['frontRight', 'lamp', 12],
    ],
    props: [
      ['land/oc-knight', 5, 2, 2, 2], ['land/oc-knight', 9, 2, 2, 2], ['land/oc-knight', 13, 2, 2, 2],
      ['land/oc-knight', 5, 10, 2, 2], ['land/oc-knight', 9, 10, 2, 2], ['land/oc-knight', 13, 10, 2, 2],
      ['ruin/oc-lamp', 4, 3, 1, 1], ['ruin/oc-lamp', 8, 3, 1, 1], ['ruin/oc-lamp', 12, 3, 1, 1],
      ['ruin/oc-lamp', 4, 10, 1, 1], ['ruin/oc-lamp', 8, 10, 1, 1], ['ruin/oc-lamp', 12, 10, 1, 1],
      ['ruin/oc-rack', 1, 8, 1, 1], ['ruin/oc-rack', 1, 11, 1, 1], ['ruin/oc-rack', 17, 8, 1, 1],
      ['ruin/oc-rack', 17, 11, 1, 1], ['ruin/oc-helmet', 6, 4, 1, 1], ['ruin/oc-helmet', 10, 4, 1, 1],
      ['ruin/oc-helmet', 14, 9, 1, 1], ['ruin/oc-helmet', 18, 4, 1, 1], ['ruin/oc-banner', 2, 0, 1, 1],
      ['ruin/oc-banner', 8, 0, 1, 1], ['ruin/oc-banner', 14, 0, 1, 1], ['ruin/oc-banner', 7, 13, 1, 1],
      ['ruin/oc-banner', 11, 13, 1, 1], ['land/oc-window-b', 5, 0, 3, 1], ['land/oc-window-b', 11, 0, 3, 1],
      ['land/oc-rubble', 16, 0, 3, 2], ['ruin/bv-tools', 17, 6, 1, 1], ['city/gt-r-bench', 1, 5, 3, 1],
      ['city/gt-r-bench', 16, 13, 3, 1],
      ['city/sc-r-stagepiano', 16, 5, 2, 1],
    ],
    spots: [
      { id: 'armor', x: 10, y: 2, stand: [11, 2], face: 'NW' },
      { id: 'weapons', x: 17, y: 8, stand: [17, 9], face: 'NE' },
      { id: 'tools', x: 17, y: 6, stand: [18, 6], face: 'NW' },
      { id: 'rest', x: 17, y: 13, stand: [17, 12], face: 'SW' },
      { id: 'event-weapons', x: 13, y: 0, stand: [13, 1], face: 'NE' }, // 긁힌 벽
      { id: 'event-tools', x: 17, y: 5, stand: [18, 5], face: 'NW' }, // 건반 연주
    ],
  },
  lm_cellar: {
    name: '지하 술광',
    size: [18, 14],
    look: 'vault',
    steps: [
      { x: 3, y: 2, to: 'lm_armory', label: '갑옷 회랑', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 17, 13, 'soot'], [1, 5, 16, 8, 'walnut'], [6, 4, 11, 10, 'dais'],
      [7, 6, 10, 8, 'ember'],
    ],
    walls: [
      ['right', 'pillar', 1], ['right', 'arch', 2, 4], ['right', 'pillar', 6],
      ['right', 'lamp', 10], ['right', 'pillar', 12], ['right', 'lamp', 15],
      ['left', 'pillar', 1], ['left', 'arch', 3, 4], ['left', 'pillar', 8],
      ['left', 'lamp', 11], ['frontLeft', 'pillar', 1], ['frontLeft', 'lamp', 5],
      ['frontLeft', 'pillar', 8], ['frontLeft', 'lamp', 12], ['frontLeft', 'pillar', 15],
      ['frontRight', 'pillar', 1], ['frontRight', 'lamp', 4], ['frontRight', 'pillar', 6],
      ['frontRight', 'lamp', 9], ['frontRight', 'pillar', 11],
    ],
    props: [
      ['kroom/barrel', 0, 2, 1, 1], ['kroom/barrel', 0, 3, 1, 1], ['kroom/barrel', 1, 3, 1, 1],
      ['kroom/barrel', 5, 1, 1, 1], ['kroom/barrel', 6, 1, 1, 1], ['kroom/barrel', 6, 2, 1, 1],
      ['kroom/barrel', 7, 1, 1, 1], ['kroom/barrel', 10, 1, 1, 1], ['kroom/barrel', 11, 1, 1, 1],
      ['kroom/barrel', 11, 2, 1, 1], ['kroom/barrel', 12, 1, 1, 1], ['kroom/barrel', 15, 1, 1, 1],
      ['kroom/barrel', 16, 1, 1, 1], ['kroom/barrel', 16, 2, 1, 1], ['kroom/barrel', 16, 3, 1, 1],
      ['kroom/barrel', 15, 12, 1, 1], ['kroom/barrel', 16, 12, 1, 1], ['kroom/barrel', 11, 12, 1, 1],
      ['kroom/barrel', 10, 12, 1, 1], ['kroom/barrel', 9, 12, 1, 1], ['kroom/barrel', 6, 12, 1, 1],
      ['kroom/barrel', 5, 12, 1, 1], ['kroom/barrel', 6, 11, 1, 1], ['kroom/barrel', 1, 11, 1, 1],
      ['kroom/barrel', 1, 10, 1, 1], ['kroom/barrel', 2, 10, 1, 1], ['kroom/crates', 1, 6, 1, 1],
      ['kroom/crates', 2, 6, 1, 1], ['kroom/crates', 2, 7, 1, 1], ['kroom/crates', 15, 10, 1, 1],
      ['kroom/crates', 15, 11, 1, 1], ['kroom/crates', 16, 10, 1, 1], ['kroom/crates', 4, 10, 1, 1],
      ['kroom/table-b', 8, 6, 2, 2], ['kroom/pass', 14, 5, 2, 1], ['kroom/bread', 13, 6, 1, 1],
      ['kroom/shelf', 8, 0, 2, 1], ['kroom/shelf', 13, 13, 2, 1], ['ruin/oc-lamp', 4, 3, 1, 1],
      ['ruin/oc-lamp', 8, 2, 1, 1], ['ruin/oc-lamp', 13, 2, 1, 1], ['ruin/oc-lamp', 4, 8, 1, 1],
      ['ruin/oc-lamp', 12, 9, 1, 1], ['ruin/oc-lamp', 7, 12, 1, 1], ['land/oc-cart', 1, 8, 3, 2],
      ['land/oc-window', 10, 0, 4, 1],
      ['kroom/table-c', 8, 3, 2, 2],
      ['camp/chair', 0, 9, 1, 1],
      ['ruin/dr-candles', 12, 6, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_1', 8, 5], ['rd_chair_wood_1', 9, 8],
    ],
    spots: [
      { id: 'wine', x: 10, y: 1, stand: [10, 2], face: 'NE' },
      { id: 'supper', x: 9, y: 6, stand: [10, 6], face: 'NW' },
      { id: 'counter', x: 15, y: 5, stand: [16, 5], face: 'NW' },
      { id: 'bread', x: 13, y: 6, stand: [13, 7], face: 'NE' },
      { id: 'cart', x: 3, y: 9, stand: [3, 10], face: 'NE' },
      { id: 'event-supper', x: 13, y: 0, stand: [13, 1], face: 'NE' }, // 창가의 눈
      { id: 'event-wine', x: 9, y: 3, stand: [10, 3], face: 'NW' }, // 두 잔의 그림자
      { id: 'event-cart', x: 0, y: 9, stand: [0, 10], face: 'NE' }, // 밀려난 의자
      { id: 'event-bread', x: 12, y: 6, stand: [12, 7], face: 'NE' }, // 꺼진 촛불
    ],
  },
} satisfies Record<string, RoomDef>;
