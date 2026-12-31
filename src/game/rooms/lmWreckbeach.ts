import type { RoomDef } from '../cityRooms';

export const WRECKBEACH_ROOMS = {
  wreck_cabin: {
    name: '난파선 선실',
    size: [26, 22],
    look: 'cabin',
    out: { at: 11, to: 'wreckbeach', sheet: 'city/lm-exit-wreck_cabin' },
    steps: [
      { x: 22, y: 3, to: 'wreck_hold', label: '물 찬 화물칸', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    zones: [
      [0, 0, 6, 8, 'stage'], [0, 15, 10, 21, 'walnut'], [13, 8, 21, 14, 'teal_rug'],
      [11, 0, 19, 3, 'bilge'], [13, 4, 18, 5, 'bilge'], [10, 0, 19, 7, 'waterlight'],
      [19, 17, 24, 21, 'navy_rug'], [2, 16, 8, 19, 'honey'],
    ],
    walls: [
      ['right', 'breach', 12], ['frontLeft', 'breach', 11],
    ],
    props: [
      ['city/lm-chart', 17, 10, 3, 2], ['city/lm-bunk', 1, 1, 4, 1], ['city/lm-bunk', 1, 5, 4, 1],
      ['ruin/k-chest', 0, 3, 1, 1], ['ruin/k-chest', 5, 4, 1, 1], ['ruin/k-chest', 1, 20, 1, 1],
      ['ruin/k-chest', 21, 18, 1, 1], ['ruin/k-lantern', 5, 1, 1, 1], ['ruin/k-lantern', 2, 7, 1, 1],
      ['ruin/k-lantern', 10, 2, 1, 1], ['ruin/k-lantern', 15, 10, 1, 1], ['ruin/k-lantern', 20, 13, 1, 1],
      ['ruin/k-lantern', 22, 6, 1, 1], ['ruin/k-lantern', 24, 17, 1, 1], ['ruin/k-lantern', 7, 16, 1, 1],
      ['ruin/k-lantern', 0, 12, 1, 1], ['ruin/k-kelp', 12, 1, 1, 1], ['ruin/k-kelp', 16, 4, 1, 1],
      ['ruin/k-kelp', 14, 2, 1, 1], ['ruin/k-kelp', 18, 3, 1, 1], ['ruin/k-floats', 13, 4, 1, 1],
      ['ruin/k-floats', 17, 1, 1, 1], ['ruin/k-floats', 3, 15, 1, 1], ['ruin/k-floats', 1, 9, 1, 1],
      ['ruin/k-floats', 22, 19, 1, 1], ['land/k-haul', 10, 17, 2, 2], ['land/k-haul', 23, 19, 2, 2],
      ['land/k-haul', 15, 0, 2, 2], ['ruin/k-shells', 14, 5, 1, 1], ['ruin/k-shells', 18, 5, 1, 1],
      ['ruin/k-shells', 9, 16, 1, 1], ['ruin/k-shells', 3, 20, 1, 1], ['ruin/k-shells', 13, 14, 1, 1],
      ['land/k-seat', 17, 14, 2, 1], ['land/k-seat', 5, 18, 2, 1], ['land/k-seat', 8, 20, 2, 1],
      ['land/k-net', 0, 14, 3, 1], ['land/k-net', 7, 0, 3, 1], ['land/k-net', 16, 20, 3, 1],
      ['ruin/k-barrel', 0, 18, 1, 1], ['ruin/k-barrel', 1, 17, 1, 1], ['ruin/k-barrel', 2, 17, 1, 1],
      ['ruin/k-barrel', 8, 2, 1, 1], ['ruin/k-barrel', 7, 3, 1, 1], ['ruin/k-barrel', 24, 1, 1, 1],
      ['ruin/k-barrel', 24, 2, 1, 1], ['ruin/k-barrel', 19, 20, 1, 1], ['ruin/k-barrel', 20, 20, 1, 1],
      ['ruin/k-wheel', 4, 17, 1, 1], ['ruin/k-wheel', 19, 2, 1, 1],
      ['land/hl-desk', 0, 6, 2, 1],
      ['ruin/k-wheel', 4, 21, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_1', 17, 9], ['rd_chair_wood_1', 19, 9], ['rd_chair_wood_3', 16, 12],
      ['rd_chair_wood_3', 20, 11],
    ],
    spots: [
      { id: 'tide', x: 15, y: 5, stand: [15, 6], face: 'NE' },
      { id: 'chart', x: 18, y: 11, stand: [18, 12], face: 'NE' },
      { id: 'hammock', x: 2, y: 1, stand: [2, 2], face: 'NE' },
      { id: 'chest', x: 0, y: 3, stand: [0, 4], face: 'NE' },
      { id: 'lantern', x: 15, y: 10, stand: [15, 11], face: 'NE' },
      { id: 'bench', x: 17, y: 14, stand: [17, 15], face: 'NE' },
      { id: 'wheel', x: 4, y: 17, stand: [4, 18], face: 'NE' },
      { id: 'works', x: 8, y: 9, stand: [8, 8], face: 'SW' },
      { id: 'npc-1', x: 15, y: 7, stand: [14, 7], face: 'SE' },
      { id: 'npc-2', x: 15, y: 15, stand: [15, 16], face: 'NE' },
      { id: 'npc-3', x: 21, y: 15, stand: [21, 16], face: 'NE' },
      { id: 'npc-4', x: 5, y: 13, stand: [5, 14], face: 'NE' },
      { id: 'find-1', x: 20, y: 7, stand: [20, 8], face: 'NE' },
      { id: 'find-2', x: 11, y: 15, stand: [11, 14], face: 'SW' },
      { id: 'find-3', x: 11, y: 5, stand: [11, 6], face: 'NE' },
      { id: 'event-bench', x: 4, y: 5, stand: [4, 6], face: 'NE' }, // 옆 해먹
      { id: 'event-chest', x: 0, y: 6, stand: [0, 7], face: 'NE' }, // 선장의 항해 일지
      { id: 'event-wheel', x: 4, y: 21, stand: [5, 21], face: 'NW' }, // 세 번의 노크
    ],
  },
  wreck_hold: {
    name: '물 찬 화물칸',
    size: [19, 16],
    look: 'cabin',
    steps: [
      { x: 3, y: 2, to: 'wreck_cabin', label: '난파선 선실', stand: [22, 4] },
      { x: 15, y: 2, to: 'wreck_bow', label: '부러진 뱃머리', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [14, 2, 15, 4], up: 'y-' },
    ],
    closed: [
      [0, 9, 3, 15], [4, 12, 6, 15], [14, 9, 18, 15],
    ],
    zones: [
      [0, 0, 18, 15, 'flood'], [1, 1, 17, 5, 'stage'], [6, 4, 12, 14, 'walnut'],
      [2, 6, 7, 9, 'dais'], [9, 10, 15, 13, 'stage'], [0, 7, 5, 15, 'waterlight'],
      [13, 7, 18, 15, 'waterlight'],
    ],
    walls: [
      ['right', 'breach', 10], ['frontLeft', 'breach', 2],
    ],
    props: [
      ['land/k-haul', 0, 2, 2, 2], ['land/k-haul', 5, 3, 2, 2], ['land/k-haul', 8, 1, 2, 2],
      ['land/k-haul', 10, 12, 2, 2], ['land/k-haul', 12, 11, 2, 2], ['land/k-net', 1, 7, 3, 1],
      ['land/k-net', 5, 0, 3, 1], ['land/k-net', 15, 7, 3, 1], ['ruin/k-lantern', 4, 4, 1, 1],
      ['ruin/k-lantern', 11, 4, 1, 1], ['ruin/k-lantern', 17, 1, 1, 1], ['ruin/k-lantern', 7, 11, 1, 1],
      ['ruin/k-barrel', 0, 0, 1, 1], ['ruin/k-barrel', 1, 1, 1, 1], ['ruin/k-barrel', 9, 3, 1, 1],
      ['ruin/k-barrel', 14, 1, 1, 1], ['ruin/k-barrel', 13, 2, 1, 1], ['ruin/k-barrel', 13, 3, 1, 1],
      ['ruin/k-barrel', 6, 8, 1, 1], ['ruin/k-barrel', 5, 8, 1, 1], ['ruin/k-barrel', 11, 11, 1, 1],
      ['ruin/k-barrel', 9, 12, 1, 1], ['ruin/k-floats', 2, 8, 1, 1], ['ruin/k-floats', 17, 8, 1, 1],
      ['ruin/k-floats', 5, 6, 1, 1], ['ruin/k-floats', 10, 3, 1, 1], ['ruin/k-kelp', 0, 8, 1, 1],
      ['ruin/k-kelp', 4, 11, 1, 1], ['ruin/k-kelp', 5, 11, 1, 1], ['ruin/k-kelp', 7, 14, 1, 1],
      ['ruin/k-kelp', 17, 6, 1, 1], ['ruin/k-kelp', 13, 13, 1, 1], ['ruin/k-kelp', 13, 10, 1, 1],
      ['ruin/k-shells', 1, 8, 1, 1], ['ruin/k-shells', 6, 10, 1, 1], ['ruin/k-shells', 14, 8, 1, 1],
      ['ruin/k-chest', 9, 9, 1, 1], ['ruin/k-chest', 8, 9, 1, 1], ['ruin/k-chest', 1, 5, 1, 1],
      ['ruin/k-chest', 13, 14, 1, 1], ['land/k-boat', 11, 6, 3, 1],
      ['land/fo-chest', 12, 8, 1, 1],
    ],
    spots: [
      { id: 'haul', x: 6, y: 4, stand: [7, 4], face: 'NW' },
      { id: 'net', x: 2, y: 7, stand: [2, 6], face: 'SW' },
      { id: 'barrel', x: 14, y: 1, stand: [14, 0], face: 'SW' },
      { id: 'casket', x: 9, y: 9, stand: [10, 9], face: 'NW' },
      { id: 'boat', x: 12, y: 6, stand: [12, 7], face: 'NE' },
      { id: 'event-casket', x: 12, y: 8, stand: [12, 9], face: 'NE' }, // 선창 자물쇠
    ],
  },
  wreck_bow: {
    name: '부러진 뱃머리',
    size: [20, 14],
    look: 'cabin',
    steps: [
      { x: 3, y: 2, to: 'wreck_hold', label: '물 찬 화물칸', stand: [15, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    closed: [
      [0, 9, 4, 13], [5, 11, 8, 13], [16, 0, 19, 2],
      [18, 3, 19, 4], [16, 11, 19, 13], [18, 9, 19, 10],
    ],
    zones: [
      [0, 0, 19, 13, 'flood'], [0, 0, 8, 8, 'stage'], [4, 3, 15, 10, 'stage'],
      [9, 1, 15, 12, 'walnut'], [13, 3, 17, 10, 'dais'], [16, 5, 19, 8, 'walnut'],
      [13, 0, 19, 5, 'waterlight'], [13, 10, 19, 13, 'waterlight'],
    ],
    walls: [
      ['right', 'breach', 6], ['frontLeft', 'breach', 7],
    ],
    props: [
      ['ruin/k-wheel', 15, 6, 1, 1], ['land/k-bow', 9, 4, 4, 2], ['land/k-seat', 11, 9, 2, 1],
      ['land/k-seat', 6, 6, 2, 1], ['ruin/k-lantern', 5, 2, 1, 1], ['ruin/k-lantern', 14, 4, 1, 1],
      ['ruin/k-lantern', 14, 9, 1, 1], ['ruin/k-lantern', 7, 9, 1, 1], ['land/k-net', 0, 6, 3, 1],
      ['land/k-boat', 1, 8, 3, 1], ['land/k-boat', 15, 10, 3, 1], ['ruin/k-floats', 1, 7, 1, 1],
      ['ruin/k-floats', 5, 10, 1, 1], ['ruin/k-floats', 16, 3, 1, 1], ['ruin/k-floats', 12, 12, 1, 1],
      ['ruin/k-shells', 15, 8, 1, 1], ['ruin/k-shells', 4, 5, 1, 1], ['ruin/k-shells', 9, 7, 1, 1],
      ['ruin/k-kelp', 5, 9, 1, 1], ['ruin/k-kelp', 7, 10, 1, 1], ['ruin/k-kelp', 15, 12, 1, 1],
      ['ruin/k-kelp', 17, 9, 1, 1], ['ruin/k-kelp', 15, 2, 1, 1], ['ruin/k-kelp', 14, 1, 1, 1],
      ['ruin/k-barrel', 7, 1, 1, 1], ['ruin/k-barrel', 6, 1, 1, 1], ['ruin/k-barrel', 2, 7, 1, 1],
      ['ruin/k-chest', 10, 9, 1, 1],
      ['ruin/hl-books-open', 9, 9, 1, 1],
      ['city/dr-rail', 14, 13, 2, 1],
    ],
    spots: [
      { id: 'helm', x: 15, y: 6, stand: [16, 6], face: 'NW' },
      { id: 'prow', x: 11, y: 5, stand: [11, 6], face: 'NE' },
      { id: 'signal', x: 14, y: 9, stand: [14, 10], face: 'NE' },
      { id: 'locker', x: 10, y: 9, stand: [10, 10], face: 'NE' },
      { id: 'event-signal', x: 14, y: 13, stand: [13, 13], face: 'SE' }, // 난간을 넘는 날치
      { id: 'event-locker', x: 9, y: 9, stand: [9, 10], face: 'NE' }, // 일지 마지막 장
    ],
  },
} satisfies Record<string, RoomDef>;
