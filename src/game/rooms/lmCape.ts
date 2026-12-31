import type { RoomDef } from '../cityRooms';

export const CAPE_ROOMS = {
  lm_cape: {
    name: '등대지기의 방',
    size: [22, 18],
    look: 'coast',
    out: { at: 9, to: 'cape', sheet: 'city/lm-exit-cape' },
    steps: [
      { x: 18, y: 2, to: 'lm_spiral', label: '나선 층계', stand: [3, 3] },
    ],
    flights: [
      { area: [17, 2, 18, 4], up: 'y-' },
    ],
    zones: [
      [11, 6, 18, 12, 'navy_rug'], [0, 0, 7, 6, 'walnut'], [0, 12, 7, 17, 'mint_check'],
      [1, 1, 6, 5, 'cream_rug'], [15, 0, 21, 5, 'steel_tile'], [10, 0, 15, 6, 'waterlight'],
    ],
    walls: [
      ['right', 'post', 1], ['right', 'shelf', 2, 3], ['right', 'post', 6],
      ['right', 'clock', 8], ['right', 'post', 10], ['right', 'window', 11, 4],
      ['right', 'post', 16], ['right', 'map', 18, 3], ['left', 'window', 1, 3],
      ['left', 'post', 5], ['left', 'lamp', 7], ['left', 'ring', 9],
      ['left', 'post', 11], ['left', 'shelf', 12, 3], ['left', 'post', 16],
      ['frontLeft', 'post', 0], ['frontLeft', 'oars', 2], ['frontLeft', 'post', 4],
      ['frontLeft', 'window', 5, 3], ['frontLeft', 'post', 9], ['frontLeft', 'fish', 12],
      ['frontLeft', 'post', 14], ['frontLeft', 'window', 15, 4], ['frontLeft', 'post', 20],
      ['frontRight', 'lamp', 2], ['frontRight', 'window', 3, 3], ['frontRight', 'post', 7],
      ['frontRight', 'post', 11], ['frontRight', 'window', 12, 3], ['frontRight', 'lamp', 16],
    ],
    props: [
      ['city/lm-chart', 14, 8, 3, 2], ['ruin/n-bell', 10, 5, 1, 1], ['ruin/n-ring', 1, 8, 1, 1],
      ['land/y-desk', 12, 1, 2, 1], ['ruin/o-tools', 17, 15, 1, 1], ['city/pk-r-buoys', 1, 11, 1, 1],
      ['city/pk-r-buoys', 18, 6, 1, 1], ['city/pk-r-oars', 7, 1, 2, 1], ['city/pk-r-oars', 8, 16, 2, 1],
      ['land/k-seat', 13, 12, 2, 1], ['land/k-seat', 4, 3, 2, 1], ['ruin/n-bollard', 19, 1, 1, 1],
      ['ruin/n-bollard', 20, 14, 1, 1], ['ruin/n-fish', 11, 2, 1, 1], ['ruin/n-fish', 3, 15, 1, 1],
      ['kroom/range', 1, 12, 3, 1], ['kroom/prep', 4, 12, 2, 1], ['kroom/table-a', 4, 14, 2, 2],
      ['kroom/barrel', 0, 16, 1, 1], ['kroom/barrel', 1, 16, 1, 1], ['kroom/barrel', 2, 16, 1, 1],
      ['kroom/barrel', 20, 2, 1, 1], ['ruin/i-crate', 18, 16, 1, 1], ['ruin/i-crate', 19, 16, 1, 1],
      ['ruin/i-crate', 12, 15, 1, 1], ['city/ar-r-lowshelf', 4, 1, 2, 1], ['city/ar-r-lowshelf', 6, 0, 2, 1],
      ['city/ar-r-lowshelf', 10, 16, 2, 1], ['ruin/y-books', 5, 2, 1, 1], ['ruin/y-books', 13, 10, 1, 1],
      ['city/dr-glass-x', 0, 14, 1, 2],
      ['city/dr-glass', 16, 0, 2, 1],
      ['land/hl-desk', 18, 9, 2, 1],
      ['ruin/n-lamp', 0, 11, 1, 1],
    ],
    furniture: [
      ['rd_bed_double_white_1', 1, 2], ['rd_chair_wood_1', 14, 7], ['rd_chair_wood_1', 16, 7],
      ['rd_chair_wood_1', 5, 16],
    ],
    spots: [
      { id: 'log', x: 15, y: 9, stand: [15, 10], face: 'NE' },
      { id: 'bell', x: 10, y: 5, stand: [10, 6], face: 'NE' },
      { id: 'map', x: 13, y: 1, stand: [14, 1], face: 'NW' },
      { id: 'tools', x: 17, y: 15, stand: [17, 16], face: 'NE' },
      { id: 'range', x: 2, y: 12, stand: [2, 13], face: 'NE' },
      { id: 'meal', x: 5, y: 14, stand: [6, 14], face: 'NW' },
      { id: 'works', x: 7, y: 8, stand: [7, 7], face: 'SW' },
      { id: 'npc-1', x: 11, y: 8, stand: [11, 9], face: 'NE' },
      { id: 'npc-2', x: 11, y: 13, stand: [11, 14], face: 'NE' },
      { id: 'npc-3', x: 18, y: 12, stand: [18, 13], face: 'NE' },
      { id: 'npc-4', x: 4, y: 10, stand: [5, 10], face: 'NW' },
      { id: 'find-1', x: 16, y: 6, stand: [16, 5], face: 'SW' },
      { id: 'find-2', x: 8, y: 13, stand: [8, 14], face: 'NE' },
      { id: 'find-3', x: 9, y: 3, stand: [9, 4], face: 'NE' },
      { id: 'event-meal', x: 0, y: 14, stand: [1, 14], face: 'NW' }, // 섬의 등불
      { id: 'event-tools', x: 17, y: 0, stand: [18, 0], face: 'NW' }, // 젖은 깃털
      { id: 'event-log', x: 18, y: 9, stand: [18, 10], face: 'NE' }, // 등대 일지
      { id: 'event-range', x: 0, y: 11, stand: [0, 12], face: 'NE' }, // 심지
    ],
  },
  lm_spiral: {
    name: '나선 층계',
    size: [16, 14],
    look: 'station_high',
    steps: [
      { x: 3, y: 2, to: 'lm_cape', label: '등대지기의 방', stand: [18, 3] },
      { x: 12, y: 2, to: 'lm_lens', label: '등대 등실', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [11, 2, 12, 4], up: 'y-' },
      { area: [4, 5, 5, 8], up: 'y+' }, { area: [6, 9, 9, 10], up: 'x-' },
      { area: [11, 5, 12, 8], up: 'y-' },
    ],
    zones: [
      [0, 0, 15, 13, 'slate'], [2, 1, 13, 12, 'navy_rug'], [3, 3, 12, 11, 'marble'],
      [4, 3, 11, 10, 'compass'], [6, 5, 8, 7, 'steel_tile'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'window', 1, 3], ['right', 'lamp', 4],
      ['right', 'pillar', 5], ['right', 'window', 6, 4], ['right', 'pillar', 11],
      ['right', 'lamp', 12], ['right', 'window', 13, 2], ['left', 'pillar', 0],
      ['left', 'window', 1, 3], ['left', 'pillar', 5], ['left', 'lamp', 7],
      ['left', 'pillar', 9], ['left', 'window', 10, 3], ['frontLeft', 'window', 1, 3],
      ['frontLeft', 'pillar', 5], ['frontLeft', 'window', 6, 4], ['frontLeft', 'pillar', 11],
      ['frontLeft', 'window', 12, 3], ['frontRight', 'pillar', 0], ['frontRight', 'window', 1, 3],
      ['frontRight', 'pillar', 5], ['frontRight', 'oars', 7], ['frontRight', 'pillar', 9],
      ['frontRight', 'window', 10, 3],
    ],
    props: [
      ['city/lm-stairs', 6, 5, 3, 3], ['ruin/n-bell', 7, 3, 1, 1], ['ruin/st-gears', 10, 9, 1, 1],
      ['ruin/st-gears', 5, 9, 1, 1], ['ruin/n-ring', 4, 7, 1, 1], ['ruin/n-ring', 11, 7, 1, 1],
      ['city/pk-r-oars', 1, 12, 2, 1], ['city/pk-r-oars', 13, 1, 2, 1], ['ruin/bv-tools', 7, 11, 1, 1],
      ['city/pk-r-buoys', 2, 6, 1, 1], ['city/pk-r-buoys', 2, 7, 1, 1], ['city/pk-r-buoys', 13, 8, 1, 1],
      ['city/pk-r-buoys', 13, 9, 1, 1], ['kroom/barrel', 0, 9, 1, 1], ['kroom/barrel', 1, 9, 1, 1],
      ['kroom/barrel', 15, 5, 1, 1], ['kroom/barrel', 14, 5, 1, 1], ['land/k-seat', 6, 1, 2, 1],
      ['land/k-seat', 6, 13, 2, 1],
      ['city/dr-glass', 6, 0, 2, 1],
      ['ruin/f-prism', 1, 7, 1, 1],
      ['ruin/pr-mirror', 10, 11, 1, 1],
    ],
    spots: [
      { id: 'chime', x: 7, y: 3, stand: [8, 3], face: 'NW' },
      { id: 'ring', x: 4, y: 7, stand: [4, 8], face: 'NE' },
      { id: 'wrench', x: 7, y: 11, stand: [8, 11], face: 'NW' },
      { id: 'event-chime', x: 7, y: 0, stand: [8, 0], face: 'NW' }, // 먼 소나기
      { id: 'event-ring', x: 1, y: 7, stand: [1, 8], face: 'NE' }, // 렌즈
      { id: 'event-wrench', x: 10, y: 11, stand: [10, 12], face: 'NE' }, // 반사경
    ],
  },
  lm_lens: {
    name: '등대 등실',
    size: [17, 15],
    look: 'station_high',
    steps: [
      { x: 3, y: 2, to: 'lm_spiral', label: '나선 층계', stand: [12, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 16, 14, 'steel_tile'], [3, 2, 13, 12, 'compass'], [4, 0, 12, 5, 'waterlight'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'window', 1, 4], ['right', 'pillar', 5],
      ['right', 'flags', 6, 4], ['right', 'lamp', 11], ['right', 'window', 12, 4],
      ['right', 'pillar', 17], ['left', 'window', 0, 4], ['left', 'lamp', 4],
      ['left', 'window', 5, 5], ['left', 'pillar', 10], ['left', 'flags', 11, 4],
      ['frontLeft', 'window', 0, 5], ['frontLeft', 'pillar', 5], ['frontLeft', 'flags', 6, 4],
      ['frontLeft', 'lamp', 11], ['frontLeft', 'window', 12, 5], ['frontRight', 'window', 0, 4],
      ['frontRight', 'pillar', 4], ['frontRight', 'window', 5, 5], ['frontRight', 'lamp', 10],
      ['frontRight', 'window', 11, 4],
    ],
    props: [
      ['city/lm-beacon', 7, 6, 3, 3], ['land/y-desk', 13, 5, 2, 1], ['city/lm-optic', 2, 9, 3, 3],
      ['ruin/st-gear', 6, 4, 1, 1], ['ruin/st-gear', 10, 10, 1, 1], ['ruin/st-gears', 10, 4, 1, 1],
      ['ruin/st-gears', 6, 10, 1, 1], ['ruin/o-tools', 3, 6, 1, 1], ['land/k-seat', 7, 1, 2, 1],
      ['land/k-seat', 7, 13, 2, 1], ['kroom/barrel', 12, 2, 1, 1], ['kroom/barrel', 13, 2, 1, 1],
      ['kroom/barrel', 14, 3, 1, 1], ['kroom/barrel', 15, 11, 1, 1], ['ruin/n-ring', 15, 6, 1, 1],
      ['land/n-boat', 13, 7, 4, 2],
      ['ruin/k-wheel', 8, 14, 1, 1],
    ],
    spots: [
      { id: 'beacon', x: 8, y: 8, stand: [8, 9], face: 'NE' },
      { id: 'chart', x: 13, y: 5, stand: [13, 6], face: 'NE' },
      { id: 'toolbox', x: 3, y: 11, stand: [3, 12], face: 'NE' },
      { id: 'seat', x: 8, y: 13, stand: [9, 13], face: 'NW' },
      { id: 'event-chart', x: 13, y: 8, stand: [13, 9], face: 'NE' }, // 바다의 답신
      { id: 'event-seat', x: 8, y: 14, stand: [9, 14], face: 'NW' }, // 둘이 든 손잡이
    ],
  },
} satisfies Record<string, RoomDef>;
