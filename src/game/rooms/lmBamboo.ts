import type { RoomDef } from '../cityRooms';

export const BAMBOO_ROOMS = {
  lm_bamboo: {
    name: '오층탑 다실',
    size: [26, 22],
    look: 'hanok',
    out: { at: 11, to: 'bamboo', sheet: 'city/lm-exit-bamboo' },
    steps: [
      { x: 22, y: 3, to: 'lm_sutra', label: '경전의 방', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    zones: [
      [1, 1, 10, 8, 'straw'], [0, 14, 8, 21, 'walnut'], [11, 5, 21, 16, 'dais'],
      [14, 8, 19, 14, 'green_rug'], [4, 0, 9, 7, 'sun'], [15, 0, 20, 5, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'shoji', 1, 4], ['right', 'post', 6],
      ['right', 'shelf', 7, 3], ['right', 'post', 11], ['right', 'lamp', 13],
      ['right', 'post', 15], ['right', 'shoji', 16, 4], ['right', 'post', 21],
      ['right', 'lamp', 23], ['right', 'post', 25], ['left', 'post', 0],
      ['left', 'shoji', 1, 4], ['left', 'post', 6], ['left', 'lamp', 8],
      ['left', 'post', 10], ['left', 'shoji', 11, 4], ['left', 'post', 16],
      ['left', 'shelf', 17, 3], ['left', 'post', 21], ['frontLeft', 'post', 1],
      ['frontLeft', 'shoji', 2, 4], ['frontLeft', 'post', 7], ['frontLeft', 'lamp', 9],
      ['frontLeft', 'post', 11], ['frontLeft', 'shoji', 12, 4], ['frontLeft', 'post', 17],
      ['frontLeft', 'lamp', 20], ['frontLeft', 'post', 23], ['frontRight', 'post', 1],
      ['frontRight', 'lamp', 3], ['frontRight', 'shoji', 4, 3], ['frontRight', 'post', 8],
      ['frontRight', 'post', 14], ['frontRight', 'shoji', 15, 4], ['frontRight', 'post', 20],
    ],
    props: [
      ['city/lm-tea', 16, 10, 3, 3], ['ruin/b-lantern', 3, 2, 1, 1], ['ruin/b-lantern', 8, 3, 1, 1],
      ['ruin/b-lantern', 12, 6, 1, 1], ['ruin/b-lantern', 19, 7, 1, 1], ['ruin/b-lantern', 17, 14, 1, 1],
      ['ruin/b-lantern', 21, 17, 1, 1], ['ruin/b-lantern', 6, 18, 1, 1], ['land/b-jars', 1, 15, 2, 2],
      ['land/b-jars', 9, 1, 2, 2], ['land/b-jars', 23, 18, 2, 2], ['land/b-seat-x', 2, 4, 1, 2],
      ['land/b-seat-x', 5, 5, 1, 2], ['land/b-seat-x', 13, 10, 1, 2], ['land/b-seat-x', 20, 11, 1, 2],
      ['ruin/b-tea', 4, 5, 1, 1], ['ruin/b-tea', 8, 17, 1, 1], ['ruin/b-tea', 22, 20, 1, 1],
      ['ruin/b-basket', 6, 3, 1, 1], ['ruin/b-basket', 9, 15, 1, 1], ['ruin/b-basket', 22, 6, 1, 1],
      ['ruin/b-basket', 3, 18, 1, 1], ['ruin/b-jar', 0, 10, 1, 1], ['ruin/b-jar', 7, 16, 1, 1],
      ['ruin/b-jar', 12, 2, 1, 1], ['ruin/b-jar', 22, 18, 1, 1], ['land/b-seat', 5, 1, 2, 1],
      ['land/b-seat', 15, 6, 2, 1], ['land/b-seat', 16, 16, 2, 1], ['land/b-seat', 4, 19, 2, 1],
      ['ruin/b-shoot', 3, 7, 1, 1], ['ruin/b-shoot', 7, 1, 1, 1], ['ruin/b-shoot', 10, 4, 1, 1],
      ['ruin/b-shoot', 15, 18, 1, 1], ['ruin/b-shoot', 20, 4, 1, 1], ['ruin/b-shoot', 24, 16, 1, 1],
      ['land/b-sheaves', 2, 13, 3, 1], ['land/b-sheaves', 11, 19, 3, 1], ['city/lm-shelf-1', 0, 3, 2, 1],
      ['city/lm-shelf-1', 2, 1, 2, 1], ['city/lm-shelf-0', 14, 1, 2, 1], ['city/lm-shelf-0', 12, 17, 2, 1],
      ['ruin/y-books', 14, 2, 1, 1], ['ruin/y-books', 6, 6, 1, 1], ['ruin/y-books', 17, 8, 1, 1],
      ['city/dr-bell', 0, 16, 1, 1],
      ['ruin/fm-sign', 17, 21, 1, 1],
      ['ruin/b-bamboo-a', 3, 5, 1, 1],
      ['city/dt-r-bell', 8, 19, 2, 2],
    ],
    spots: [
      { id: 'teapot', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'jars', x: 1, y: 16, stand: [1, 17], face: 'NE' },
      { id: 'cup', x: 4, y: 5, stand: [4, 4], face: 'SW' },
      { id: 'basket', x: 9, y: 15, stand: [10, 15], face: 'NW' },
      { id: 'bench', x: 17, y: 16, stand: [18, 16], face: 'NW' },
      { id: 'scrolls', x: 13, y: 17, stand: [14, 17], face: 'NW' },
      { id: 'works', x: 8, y: 9, stand: [8, 8], face: 'SW' },
      { id: 'npc-1', x: 11, y: 8, stand: [10, 8], face: 'SE' },
      { id: 'npc-2', x: 14, y: 15, stand: [14, 14], face: 'SW' },
      { id: 'npc-3', x: 21, y: 14, stand: [21, 15], face: 'NE' },
      { id: 'npc-4', x: 6, y: 13, stand: [6, 14], face: 'NE' },
      { id: 'find-1', x: 21, y: 8, stand: [21, 9], face: 'NE' },
      { id: 'find-2', x: 10, y: 17, stand: [10, 18], face: 'NE' },
      { id: 'find-3', x: 10, y: 6, stand: [10, 7], face: 'NE' },
      { id: 'event-scrolls', x: 9, y: 19, stand: [10, 19], face: 'NW' }, // 댓잎 그림자
      { id: 'event-teapot', x: 17, y: 14, stand: [17, 15], face: 'NE' }, // 층층 등불
      { id: 'event-basket', x: 9, y: 15, stand: [9, 16], face: 'NE' }, // 계단의 댓잎
      { id: 'event-jars', x: 0, y: 16, stand: [0, 17], face: 'NE' }, // 대숲 장단
      { id: 'event-bench', x: 17, y: 21, stand: [18, 21], face: 'NW' }, // 바꿔 단 목패
      { id: 'event-cup', x: 3, y: 5, stand: [3, 6], face: 'NE' }, // 눈 털기
      { id: 'event-npc-1', x: 11, y: 11, stand: [11, 12], face: 'NE' }, // 대화
    ],
  },
  lm_sutra: {
    name: '경전의 방',
    size: [19, 15],
    look: 'hanok',
    steps: [
      { x: 3, y: 2, to: 'lm_bamboo', label: '오층탑 다실', stand: [22, 4] },
      { x: 15, y: 2, to: 'lm_belfry', label: '오층탑 종루', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [14, 2, 15, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 17, 13, 'honey'], [4, 3, 12, 11, 'straw'], [6, 5, 11, 9, 'red_rug'],
      [6, 0, 11, 5, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'shelf', 2, 3], ['right', 'post', 5],
      ['right', 'shoji', 6, 5], ['right', 'post', 12], ['right', 'lamp', 14],
      ['right', 'post', 17], ['left', 'post', 0], ['left', 'shoji', 1, 3],
      ['left', 'post', 5], ['left', 'shelf', 7, 3], ['left', 'post', 11],
      ['left', 'shoji', 12, 2], ['frontLeft', 'lamp', 1], ['frontLeft', 'post', 4],
      ['frontLeft', 'shoji', 5, 4], ['frontLeft', 'post', 10], ['frontLeft', 'shelf', 12, 3],
      ['frontLeft', 'post', 16], ['frontRight', 'post', 1], ['frontRight', 'lamp', 4],
      ['frontRight', 'shoji', 6, 4], ['frontRight', 'post', 11], ['frontRight', 'lamp', 13],
    ],
    props: [
      ['city/lm-atlas', 8, 6, 3, 1], ['city/lm-shelf-1', 1, 1, 2, 1], ['city/lm-shelf-1', 5, 1, 2, 1],
      ['city/lm-shelf-1', 1, 6, 2, 1], ['city/lm-shelf-1', 5, 12, 2, 1], ['city/lm-shelf-1', 13, 11, 2, 1],
      ['city/lm-shelf-0', 3, 1, 2, 1], ['city/lm-shelf-0', 7, 1, 2, 1], ['city/lm-shelf-0', 1, 9, 2, 1],
      ['city/lm-shelf-0', 13, 5, 2, 1], ['ruin/y-books', 1, 10, 1, 1], ['ruin/y-books', 7, 2, 1, 1],
      ['ruin/y-books', 11, 7, 1, 1], ['ruin/y-books', 14, 9, 1, 1], ['ruin/b-lantern', 5, 5, 1, 1],
      ['ruin/b-lantern', 12, 5, 1, 1], ['ruin/b-lantern', 8, 11, 1, 1], ['ruin/b-lantern', 16, 7, 1, 1],
      ['ruin/b-jar', 4, 11, 1, 1], ['ruin/b-jar', 15, 13, 1, 1], ['land/b-seat', 7, 8, 2, 1],
      ['land/b-seat', 13, 8, 2, 1], ['ruin/b-tea', 9, 8, 1, 1], ['ruin/b-basket', 2, 12, 1, 1],
      ['ruin/b-basket', 12, 2, 1, 1], ['ruin/b-shoot', 4, 6, 1, 1], ['ruin/b-shoot', 16, 11, 1, 1],
      ['ruin/fm-sign', 5, 8, 1, 1],
      ['city/ch-screen', 12, 0, 2, 1],
    ],
    spots: [
      { id: 'script', x: 9, y: 6, stand: [9, 5], face: 'SW' },
      { id: 'roll', x: 13, y: 11, stand: [13, 12], face: 'NE' },
      { id: 'seat', x: 7, y: 8, stand: [7, 9], face: 'NE' },
      { id: 'ink', x: 9, y: 8, stand: [9, 9], face: 'NE' },
      { id: 'event-roll', x: 12, y: 0, stand: [12, 1], face: 'NE' }, // 발
      { id: 'event-script', x: 5, y: 8, stand: [5, 9], face: 'NE' }, // 종루의 이름표
      { id: 'event-ink', x: 14, y: 9, stand: [14, 10], face: 'NE' }, // 탑지기의 글
    ],
  },
  lm_belfry: {
    name: '오층탑 종루',
    size: [17, 14],
    look: 'hanok',
    steps: [
      { x: 3, y: 2, to: 'lm_sutra', label: '경전의 방', stand: [15, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [3, 2, 13, 11, 'dais'], [5, 4, 11, 9, 'red_rug'], [6, 0, 12, 5, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'arch', 1, 4], ['right', 'post', 6],
      ['right', 'arch', 7, 4], ['right', 'post', 12], ['right', 'arch', 13, 3],
      ['right', 'post', 17], ['left', 'post', 0], ['left', 'arch', 1, 5],
      ['left', 'post', 7], ['left', 'arch', 8, 5], ['left', 'post', 14],
      ['frontLeft', 'post', 0], ['frontLeft', 'arch', 1, 5], ['frontLeft', 'post', 7],
      ['frontLeft', 'arch', 8, 4], ['frontLeft', 'post', 13], ['frontLeft', 'arch', 14, 2],
      ['frontRight', 'post', 0], ['frontRight', 'arch', 1, 5], ['frontRight', 'post', 7],
      ['frontRight', 'arch', 8, 5], ['frontRight', 'post', 14],
    ],
    props: [
      ['ruin/b-lantern', 5, 3, 1, 1], ['ruin/b-lantern', 11, 3, 1, 1],
      ['ruin/b-lantern', 12, 10, 1, 1], ['ruin/b-lantern', 4, 11, 1, 1], ['land/b-seat', 2, 7, 2, 1],
      ['land/b-seat', 9, 11, 2, 1], ['land/b-jars', 13, 1, 2, 2], ['ruin/b-basket', 14, 9, 1, 1],
      ['ruin/b-shoot', 2, 10, 1, 1], ['ruin/b-shoot', 13, 4, 1, 1], ['ruin/b-shoot', 6, 1, 1, 1],
      ['ruin/b-tea', 11, 11, 1, 1], ['ruin/b-jar', 2, 8, 1, 1], ['ruin/b-jar', 15, 7, 1, 1],
      ['ruin/mp-drum', 5, 7, 1, 1], ['land/mp-bell', 11, 6, 2, 2],
      ['ruin/fm-sign', 14, 7, 1, 1],
      ['ruin/o-brazier', 7, 11, 1, 1],
      ['city/lm-chime', 9, 0, 3, 3],
    ],
    spots: [
      { id: 'bell', x: 10, y: 2, stand: [10, 3], face: 'NE' },
      { id: 'rest', x: 9, y: 11, stand: [9, 12], face: 'NE' },
      { id: 'offering', x: 14, y: 9, stand: [14, 10], face: 'NE' },
      { id: 'drum', x: 5, y: 7, stand: [5, 8], face: 'NE' },
      { id: 'chimes', x: 11, y: 7, stand: [11, 8], face: 'NE' },
      { id: 'event-chimes', x: 14, y: 7, stand: [14, 8], face: 'NE' }, // 목패
      { id: 'event-offering', x: 7, y: 11, stand: [7, 12], face: 'NE' }, // 향로
      { id: 'event-drum', x: 12, y: 7, stand: [12, 8], face: 'NE' }, // 층탑
    ],
  },
} satisfies Record<string, RoomDef>;
