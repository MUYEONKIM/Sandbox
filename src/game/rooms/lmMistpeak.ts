import type { RoomDef } from '../cityRooms';

export const MISTPEAK_ROOMS = {
  lm_mistpeak: {
    name: '안개 오두막',
    size: [20, 16],
    windowRow: 5,
    look: 'hanok',
    out: { at: 8, to: 'mistpeak', sheet: 'city/lm-exit-mistpeak' },
    steps: [
      { x: 16, y: 2, to: 'lm_retreat', label: '안개 명상실', stand: [3, 3] },
    ],
    flights: [
      { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [2, 2, 16, 12, 'straw'], [10, 5, 16, 10, 'green_rug'], [0, 13, 19, 15, 'walnut'],
      [2, 0, 7, 6, 'sun'], [10, 0, 15, 5, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'arch', 1, 4], ['right', 'post', 5],
      ['right', 'frame', 6, 3], ['right', 'post', 10], ['right', 'arch', 11, 4],
      ['right', 'post', 15], ['right', 'lamp', 17], ['left', 'shoji', 1, 4],
      ['left', 'post', 5], ['left', 'lamp', 7], ['left', 'post', 9],
      ['left', 'shoji', 10, 4], ['frontLeft', 'post', 1], ['frontLeft', 'shoji', 2, 4],
      ['frontLeft', 'post', 7], ['frontLeft', 'lamp', 9], ['frontLeft', 'post', 11],
      ['frontLeft', 'arch', 12, 5], ['frontLeft', 'post', 18], ['frontRight', 'lamp', 1],
      ['frontRight', 'shoji', 2, 3], ['frontRight', 'post', 6], ['frontRight', 'post', 11],
      ['frontRight', 'lamp', 13],
    ],
    props: [
      ['land/mp-table', 12, 8, 2, 2], ['land/mp-bell', 2, 2, 2, 2], ['ruin/mp-seat', 12, 11, 1, 1],
      ['ruin/mp-lantern', 1, 5, 1, 1], ['ruin/mp-drum', 6, 1, 1, 1], ['ruin/mp-azalea', 15, 1, 1, 1],
      ['ruin/mp-cairn', 2, 12, 1, 1], ['ruin/b-tea', 6, 10, 1, 1], ['ruin/b-tea', 12, 1, 1, 1],
      ['city/ln-r-bookbin', 1, 8, 2, 1], ['kroom/shelf', 8, 0, 2, 1], ['kroom/shelf', 10, 0, 2, 1],
      ['kroom/shelf', 0, 10, 2, 1], ['ruin/b-jar', 13, 1, 1, 1], ['ruin/b-jar', 14, 1, 1, 1],
      ['ruin/b-jar', 0, 13, 1, 1], ['ruin/b-basket', 1, 14, 1, 1], ['land/mp-oldpine', 1, 6, 2, 2],
      ['city/lm-shelf-1', 3, 14, 2, 1],
      ['city/dr-windowseat', 5, 0, 2, 1],
      ['city/sc-r-notes', 0, 9, 2, 1],
      ['city/lm-chart', 4, 12, 3, 2],
      ['ruin/w-vane', 13, 10, 1, 1],
      ['ruin/hl-tea', 7, 11, 1, 1],
      ['city/sc-r-umbrella', 12, 14, 1, 1],
      ['ruin/f-puff', 9, 8, 1, 1],
    ],
    furniture: [
      ['rd_table_low', 6, 9], ['rd_table_low', 7, 9], ['rd_cushion_rose', 6, 8],
      ['rd_cushion_rose', 7, 10], ['rd_cushion_check', 5, 10], ['rd_cushion_check', 7, 8],
      ['rd_bed_low_1', 0, 11],
    ],
    spots: [
      { id: 'board', x: 13, y: 8, stand: [14, 8], face: 'NW' },
      { id: 'bell', x: 3, y: 3, stand: [3, 4], face: 'NE' },
      { id: 'bench', x: 12, y: 11, stand: [12, 12], face: 'NE' },
      { id: 'drum', x: 6, y: 1, stand: [6, 2], face: 'NE' },
      { id: 'stones', x: 2, y: 12, stand: [3, 12], face: 'NW' },
      { id: 'cup', x: 6, y: 10, stand: [6, 11], face: 'NE' },
      { id: 'books', x: 2, y: 8, stand: [3, 8], face: 'NW' },
      { id: 'works', x: 6, y: 4, stand: [5, 4], face: 'SE' },
      { id: 'npc-1', x: 11, y: 6, stand: [12, 6], face: 'NW' },
      { id: 'npc-2', x: 10, y: 11, stand: [10, 12], face: 'NE' },
      { id: 'npc-3', x: 16, y: 11, stand: [16, 12], face: 'NE' },
      { id: 'npc-4', x: 3, y: 10, stand: [4, 10], face: 'NW' },
      { id: 'find-1', x: 15, y: 6, stand: [15, 7], face: 'NE' },
      { id: 'find-2', x: 8, y: 12, stand: [8, 13], face: 'NE' },
      { id: 'find-3', x: 9, y: 2, stand: [10, 2], face: 'NW' },
      { id: 'event-drum', x: 6, y: 0, stand: [7, 0], face: 'NW' }, // 달무리
      { id: 'event-books', x: 1, y: 9, stand: [2, 9], face: 'NW' }, // 벽의 달력
      { id: 'event-stones', x: 4, y: 12, stand: [4, 11], face: 'SW' }, // 구름 지도
      { id: 'event-board', x: 13, y: 10, stand: [14, 10], face: 'NW' }, // 풍향계
      { id: 'event-cup', x: 7, y: 11, stand: [7, 12], face: 'NE' }, // 찻잔 둘
      { id: 'event-bench', x: 12, y: 14, stand: [12, 15], face: 'NE' }, // 우산 속의 두 사람
      { id: 'event-npc-2', x: 9, y: 8, stand: [10, 8], face: 'NW' }, // 낮은 구름
    ],
  },
  lm_retreat: {
    name: '안개 명상실',
    size: [17, 13],
    windowRow: 5,
    look: 'hanok',
    steps: [
      { x: 3, y: 2, to: 'lm_mistpeak', label: '안개 오두막', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 15, 11, 'dais'], [4, 3, 12, 9, 'straw'], [6, 4, 10, 8, 'moss_rug'],
      [6, 0, 11, 6, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'arch', 1, 4], ['right', 'post', 6],
      ['right', 'arch', 7, 4], ['right', 'post', 12], ['right', 'arch', 13, 3],
      ['left', 'shoji', 1, 4], ['left', 'post', 6], ['left', 'shoji', 7, 4],
      ['frontLeft', 'post', 1], ['frontLeft', 'shoji', 2, 3], ['frontLeft', 'lamp', 6],
      ['frontLeft', 'arch', 7, 5], ['frontLeft', 'post', 13], ['frontLeft', 'lamp', 15],
      ['frontRight', 'arch', 1, 4], ['frontRight', 'post', 6], ['frontRight', 'shoji', 7, 4],
    ],
    props: [
      ['land/mp-bell', 0, 1, 2, 2], ['ruin/mp-cairn', 1, 9, 1, 1], ['ruin/mp-seat', 12, 2, 1, 1],
      ['ruin/mp-drum', 4, 0, 1, 1], ['ruin/b-tea', 9, 6, 1, 1], ['ruin/b-basket', 1, 4, 1, 1],
      ['ruin/b-basket', 13, 2, 1, 1], ['kroom/shelf', 6, 0, 2, 1], ['kroom/shelf', 8, 0, 2, 1],
      ['kroom/shelf', 10, 0, 2, 1], ['ruin/b-jar', 1, 8, 1, 1], ['ruin/b-jar', 4, 12, 1, 1],
      ['ruin/b-jar', 5, 12, 1, 1],
      ['city/dr-glass-x', 0, 11, 1, 2],
      ['city/dr-glass', 12, 0, 2, 1],
      ['city/ln-gatewall-x', 0, 4, 1, 2],
      ['ruin/b-jar', 5, 8, 1, 1],
      ['city/sc-r-broom', 16, 0, 1, 1],
    ],
    furniture: [
      ['rd_table_low', 8, 6], ['rd_table_low', 8, 7], ['rd_cushion_check', 7, 6],
      ['rd_cushion_check', 9, 7],
    ],
    spots: [
      { id: 'gong', x: 0, y: 2, stand: [0, 3], face: 'NE' },
      { id: 'cairn', x: 1, y: 9, stand: [1, 10], face: 'NE' },
      { id: 'meditate', x: 12, y: 2, stand: [12, 3], face: 'NE' },
      { id: 'beat', x: 4, y: 0, stand: [4, 1], face: 'NE' },
      { id: 'tea', x: 9, y: 6, stand: [10, 6], face: 'NW' },
      { id: 'event-cairn', x: 0, y: 11, stand: [1, 11], face: 'NW' }, // 창의 물무늬
      { id: 'event-meditate', x: 12, y: 0, stand: [12, 1], face: 'NE' }, // 구름 바다
      { id: 'event-gong', x: 0, y: 5, stand: [1, 5], face: 'NW' }, // 바람문
      { id: 'event-tea', x: 5, y: 8, stand: [5, 9], face: 'NE' }, // 차통
      { id: 'event-beat', x: 16, y: 0, stand: [16, 1], face: 'NE' }, // 빗자루
    ],
  },
} satisfies Record<string, RoomDef>;
