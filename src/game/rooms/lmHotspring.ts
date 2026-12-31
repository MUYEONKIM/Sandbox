import type { RoomDef } from '../cityRooms';

export const HOTSPRING_ROOMS = {
  lm_hotspring: {
    name: '온천 찻집',
    size: [22, 18],
    windowRow: 1,
    look: 'hanok',
    out: { at: 9, to: 'hotspring', sheet: 'city/lm-exit-hotspring' },
    steps: [
      { x: 18, y: 2, to: 'lm_baths', label: '노천탕', stand: [3, 3] },
    ],
    flights: [
      { area: [17, 2, 18, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 10, 7, 'straw'], [10, 6, 18, 13, 'green_rug'], [0, 11, 21, 17, 'walnut'],
      [2, 12, 8, 16, 'straw'], [13, 14, 18, 16, 'moss_rug'], [2, 1, 7, 6, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'shoji', 1, 4], ['right', 'post', 5],
      ['right', 'shelf', 6, 3], ['right', 'lamp', 10], ['right', 'post', 12],
      ['right', 'shoji', 13, 4], ['right', 'post', 18], ['right', 'lamp', 20],
      ['left', 'lamp', 1], ['left', 'shoji', 2, 4], ['left', 'post', 7],
      ['left', 'lamp', 9], ['left', 'post', 11], ['left', 'shoji', 12, 4],
      ['frontLeft', 'post', 0], ['frontLeft', 'shoji', 1, 4], ['frontLeft', 'post', 6],
      ['frontLeft', 'lamp', 8], ['frontLeft', 'post', 10], ['frontLeft', 'shoji', 11, 4],
      ['frontLeft', 'post', 16], ['frontLeft', 'shelf', 17, 3], ['frontRight', 'lamp', 2],
      ['frontRight', 'shoji', 3, 3], ['frontRight', 'post', 7], ['frontRight', 'post', 12],
      ['frontRight', 'shoji', 13, 3], ['frontRight', 'lamp', 17],
    ],
    props: [
      ['city/lm-tea', 13, 8, 3, 3], ['ruin/h-steamer', 2, 2, 1, 1], ['ruin/h-steamer', 3, 2, 1, 1],
      ['ruin/h-steamer', 7, 2, 1, 1], ['land/h-rack', 14, 1, 2, 1], ['land/h-rack', 20, 15, 2, 1],
      ['ruin/h-bucket', 15, 2, 1, 1], ['ruin/h-bucket', 18, 14, 1, 1], ['ruin/h-bucket', 4, 13, 1, 1],
      ['ruin/h-iris', 5, 1, 1, 1], ['ruin/h-iris', 1, 7, 1, 1], ['ruin/h-iris', 16, 4, 1, 1],
      ['ruin/h-iris', 16, 13, 1, 1], ['land/h-seat', 2, 5, 2, 1], ['land/h-seat', 5, 6, 2, 1],
      ['land/h-seat', 11, 11, 2, 1], ['land/h-seat', 15, 15, 2, 1], ['ruin/h-camellia', 19, 1, 1, 1],
      ['ruin/h-camellia', 1, 15, 1, 1], ['ruin/h-camellia', 13, 12, 1, 1], ['ruin/h-lime', 8, 3, 1, 1],
      ['ruin/h-lime', 4, 6, 1, 1], ['ruin/h-lime', 19, 16, 1, 1], ['kroom/shelf', 5, 0, 2, 1],
      ['kroom/shelf', 7, 0, 2, 1], ['kroom/shelf', 1, 12, 2, 1], ['ruin/b-tea', 5, 4, 1, 1],
      ['ruin/b-tea', 17, 8, 1, 1], ['ruin/b-tea', 5, 14, 1, 1], ['land/b-seat-x', 4, 14, 1, 2],
      ['land/b-seat-x', 7, 13, 1, 2], ['land/h-tub', 9, 14, 2, 2], ['ruin/b-jar', 11, 2, 1, 1],
      ['ruin/b-jar', 6, 12, 1, 1],
      ['city/ch-tea', 1, 2, 1, 1],
      ['ruin/hl-tea', 13, 1, 1, 1],
      ['ruin/hl-tea', 5, 3, 1, 1],
      ['ruin/hl-scrolls', 8, 1, 1, 1],
      ['city/ch-tea', 9, 17, 1, 1],
      ['city/ch-tea', 1, 5, 1, 1],
      ['ruin/o-brazier', 20, 12, 1, 1],
    ],
    spots: [
      { id: 'tea', x: 14, y: 10, stand: [14, 11], face: 'NE' },
      { id: 'steam', x: 2, y: 2, stand: [2, 3], face: 'NE' },
      { id: 'rack', x: 14, y: 1, stand: [14, 2], face: 'NE' },
      { id: 'bench', x: 2, y: 5, stand: [2, 6], face: 'NE' },
      { id: 'lime', x: 8, y: 3, stand: [8, 4], face: 'NE' },
      { id: 'cup', x: 5, y: 4, stand: [6, 4], face: 'NW' },
      { id: 'tub', x: 9, y: 15, stand: [9, 16], face: 'NE' },
      { id: 'works', x: 6, y: 8, stand: [5, 8], face: 'SE' },
      { id: 'npc-1', x: 12, y: 4, stand: [13, 4], face: 'NW' },
      { id: 'npc-2', x: 12, y: 14, stand: [12, 15], face: 'NE' },
      { id: 'npc-3', x: 18, y: 12, stand: [19, 12], face: 'NW' },
      { id: 'npc-4', x: 4, y: 11, stand: [4, 12], face: 'NE' },
      { id: 'find-1', x: 17, y: 6, stand: [18, 6], face: 'NW' },
      { id: 'find-2', x: 9, y: 13, stand: [10, 13], face: 'NW' },
      { id: 'find-3', x: 10, y: 4, stand: [10, 5], face: 'NE' },
      { id: 'event-steam', x: 1, y: 2, stand: [1, 3], face: 'NE' }, // 다관
      { id: 'event-rack', x: 13, y: 1, stand: [13, 2], face: 'NE' }, // 차선
      { id: 'event-cup', x: 5, y: 3, stand: [6, 3], face: 'NW' }, // 빈 잔의 김
      { id: 'event-lime', x: 8, y: 1, stand: [8, 2], face: 'NE' }, // 찻잎을 싼 종이
      { id: 'event-npc-2', x: 5, y: 14, stand: [5, 15], face: 'NE' }, // 상 위의 찻잎
      { id: 'event-tub', x: 9, y: 17, stand: [10, 17], face: 'NW' }, // 차 우리기
      { id: 'event-bench', x: 1, y: 5, stand: [1, 6], face: 'NE' }, // 서로의 잔
      { id: 'event-npc-3', x: 20, y: 12, stand: [20, 13], face: 'NE' }, // 남은 숯
    ],
  },
  lm_baths: {
    name: '노천탕',
    size: [18, 14],
    windowRow: 1,
    look: 'coast',
    steps: [
      { x: 3, y: 2, to: 'lm_hotspring', label: '온천 찻집', stand: [18, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 17, 13, 'walnut'], [6, 3, 15, 10, 'flood'], [8, 5, 12, 8, 'dais'],
      [5, 3, 16, 12, 'waterlight'], [1, 7, 4, 11, 'straw'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'arch', 1, 4], ['right', 'post', 6],
      ['right', 'arch', 7, 4], ['right', 'post', 12], ['right', 'arch', 13, 4],
      ['left', 'lamp', 1], ['left', 'arch', 2, 4], ['left', 'post', 7],
      ['left', 'shelf', 9, 3], ['frontLeft', 'arch', 1, 4], ['frontLeft', 'post', 6],
      ['frontLeft', 'arch', 7, 4], ['frontLeft', 'post', 12], ['frontLeft', 'arch', 13, 4],
      ['frontRight', 'arch', 1, 5], ['frontRight', 'post', 7], ['frontRight', 'arch', 8, 5],
    ],
    props: [
      ['land/h-tub', 9, 6, 2, 2], ['land/h-tub', 3, 8, 2, 2], ['land/h-pipe', 7, 1, 3, 1],
      ['land/h-rack', 1, 5, 2, 1], ['land/h-rack', 13, 11, 2, 1], ['land/h-seat', 5, 11, 2, 1],
      ['land/h-seat', 12, 2, 2, 1], ['ruin/h-bucket', 8, 7, 1, 1], ['ruin/h-bucket', 2, 9, 1, 1],
      ['ruin/h-bucket', 15, 11, 1, 1], ['ruin/h-iris', 6, 4, 1, 1], ['ruin/h-iris', 14, 8, 1, 1],
      ['ruin/h-iris', 4, 12, 1, 1], ['ruin/h-lime', 10, 5, 1, 1], ['ruin/h-lime', 5, 8, 1, 1],
      ['ruin/h-camellia', 1, 1, 1, 1], ['ruin/h-camellia', 12, 9, 1, 1], ['ruin/h-steamer', 4, 6, 1, 1],
      ['ruin/h-steamer', 11, 3, 1, 1], ['ruin/h-steamer', 15, 7, 1, 1],
      ['land/hl-desk', 12, 13, 2, 1],
      ['ruin/b-lantern', 11, 7, 1, 1],
      ['ruin/hl-tea', 13, 1, 1, 1],
      ['city/rg-wheel-0', 16, 0, 2, 2],
    ],
    spots: [
      { id: 'bath', x: 10, y: 7, stand: [10, 8], face: 'NE' },
      { id: 'pipe', x: 8, y: 1, stand: [8, 2], face: 'NE' },
      { id: 'towels', x: 13, y: 11, stand: [13, 12], face: 'NE' },
      { id: 'rest', x: 13, y: 2, stand: [14, 2], face: 'NW' },
      { id: 'pail', x: 8, y: 7, stand: [8, 8], face: 'NE' },
      { id: 'event-pail', x: 8, y: 1, stand: [8, 2], face: 'NE' }, // 대통
      { id: 'event-pipe', x: 16, y: 1, stand: [16, 2], face: 'NE' }, // 물레방아
      { id: 'event-towels', x: 13, y: 13, stand: [14, 13], face: 'NW' }, // 손님 장부
      { id: 'event-bath', x: 11, y: 7, stand: [11, 8], face: 'NE' }, // 행등의 나방
      { id: 'event-rest', x: 13, y: 1, stand: [14, 1], face: 'NW' }, // 찻잔에 비친 단풍
    ],
  },
} satisfies Record<string, RoomDef>;
