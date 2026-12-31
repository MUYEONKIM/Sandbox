import type { RoomDef } from '../cityRooms';

export const WORLDTREE_ROOMS = {
  lm_worldtree: {
    name: '뿌리의 방',
    size: [26, 22],
    look: 'heartwood',
    out: { at: 11, to: 'worldtree', sheet: 'city/lm-exit-worldtree' },
    steps: [
      { x: 22, y: 3, to: 'lm_rings', label: '나이테 층계', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    closed: [
      [0, 0, 4, 1], [0, 2, 1, 5], [21, 0, 25, 1],
      [24, 2, 25, 4], [0, 15, 1, 21], [2, 19, 5, 21],
      [21, 20, 25, 21], [24, 17, 25, 19], [10, 0, 12, 1],
      [0, 9, 2, 10],
    ],
    zones: [
      [12, 6, 21, 15, 'green_rug'], [14, 8, 20, 14, 'star'], [3, 3, 7, 6, 'straw'],
      [4, 14, 10, 18, 'moss_rug'], [3, 0, 8, 6, 'sun'], [14, 0, 19, 7, 'sun'],
    ],
    walls: [
      ['right', 'arch', 5, 3], ['right', 'arch', 14, 3], ['left', 'arch', 6, 3],
      ['left', 'arch', 12, 3], ['frontLeft', 'arch', 6, 4], ['frontLeft', 'arch', 16, 3],
      ['frontRight', 'arch', 5, 3], ['frontRight', 'arch', 14, 3],
    ],
    props: [
      ['city/lm-seed', 16, 10, 3, 3], ['land/wt-arch', 13, 1, 4, 2], ['land/wt-fruit', 3, 3, 2, 2],
      ['land/wt-fruit', 20, 17, 2, 2], ['land/wt-fruit', 4, 14, 2, 2], ['land/wt-acorn', 19, 2, 2, 2],
      ['land/wt-acorn', 7, 19, 2, 2], ['ruin/wt-jar', 7, 4, 1, 1], ['ruin/wt-jar', 19, 4, 1, 1],
      ['ruin/wt-jar', 10, 17, 1, 1], ['ruin/wt-jar', 22, 16, 1, 1], ['ruin/wt-basket', 6, 5, 1, 1],
      ['ruin/wt-basket', 8, 15, 1, 1], ['ruin/wt-basket', 18, 19, 1, 1], ['ruin/wt-leaves', 3, 6, 1, 1],
      ['ruin/wt-leaves', 12, 3, 1, 1], ['ruin/wt-leaves', 7, 7, 1, 1], ['ruin/wt-leaves', 14, 7, 1, 1],
      ['ruin/wt-leaves', 15, 14, 1, 1], ['ruin/wt-leaves', 4, 11, 1, 1], ['ruin/wt-leaves', 10, 13, 1, 1],
      ['ruin/wt-leaves', 21, 14, 1, 1], ['ruin/wt-leaves', 23, 6, 1, 1], ['ruin/wt-leaves', 11, 18, 1, 1],
      ['ruin/wt-leaves', 20, 6, 1, 1], ['ruin/wt-stool', 5, 16, 1, 1], ['ruin/wt-stool', 5, 17, 1, 1],
      ['ruin/wt-stool', 6, 4, 1, 1], ['ruin/wt-stool', 3, 8, 1, 1], ['land/wt-bench', 15, 5, 2, 1],
      ['land/wt-bench', 16, 17, 2, 1], ['land/wt-bench', 2, 12, 2, 1], ['land/wt-bench', 21, 7, 2, 1],
      ['land/wt-sprout', 1, 6, 2, 2], ['land/wt-sprout', 8, 1, 2, 2], ['land/wt-sprout', 11, 15, 2, 2],
      ['land/wt-sprout', 22, 18, 2, 2], ['land/wt-cap', 2, 16, 3, 3], ['land/wt-cap', 17, 5, 3, 3],
      ['ruin/wt-lamp', 4, 8, 1, 1], ['ruin/wt-lamp', 5, 13, 1, 1], ['ruin/wt-lamp', 10, 5, 1, 1],
      ['ruin/wt-lamp', 12, 17, 1, 1], ['ruin/wt-lamp', 15, 9, 1, 1], ['ruin/wt-lamp', 19, 13, 1, 1],
      ['ruin/wt-lamp', 23, 7, 1, 1], ['ruin/wt-lamp', 23, 15, 1, 1], ['ruin/wt-nuts', 6, 16, 1, 1],
      ['ruin/wt-nuts', 8, 4, 1, 1], ['ruin/wt-nuts', 19, 18, 1, 1], ['ruin/wt-daisy', 12, 5, 1, 1],
      ['ruin/wt-daisy', 17, 4, 1, 1], ['ruin/wt-daisy', 21, 9, 1, 1], ['ruin/wt-daisy', 20, 14, 1, 1],
      ['ruin/wt-daisy', 5, 18, 1, 1], ['ruin/wt-daisy', 7, 14, 1, 1], ['ruin/wt-daisy', 2, 4, 1, 1],
      ['ruin/wt-daisy', 9, 18, 1, 1],
      ['land/wt-leaf', 12, 12, 3, 2],
      ['land/wt-leaf', 16, 8, 3, 2],
      ['land/cl-oldnest', 5, 0, 2, 2],
    ],
    spots: [
      { id: 'seed', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'fruit', x: 4, y: 4, stand: [4, 5], face: 'NE' },
      { id: 'acorn', x: 19, y: 2, stand: [19, 1], face: 'SW' },
      { id: 'basket', x: 6, y: 5, stand: [6, 6], face: 'NE' },
      { id: 'bench', x: 16, y: 17, stand: [16, 18], face: 'NE' },
      { id: 'lamp', x: 15, y: 9, stand: [15, 10], face: 'NE' },
      { id: 'nuts', x: 6, y: 16, stand: [7, 16], face: 'NW' },
      { id: 'works', x: 9, y: 8, stand: [9, 7], face: 'SW' },
      { id: 'npc-1', x: 23, y: 5, stand: [23, 4], face: 'SW' },
      { id: 'npc-2', x: 14, y: 16, stand: [14, 17], face: 'NE' },
      { id: 'npc-3', x: 21, y: 12, stand: [21, 11], face: 'SW' },
      { id: 'npc-4', x: 7, y: 12, stand: [7, 13], face: 'NE' },
      { id: 'find-1', x: 20, y: 9, stand: [20, 10], face: 'NE' },
      { id: 'find-2', x: 9, y: 15, stand: [9, 16], face: 'NE' },
      { id: 'find-3', x: 12, y: 6, stand: [12, 7], face: 'NE' },
      { id: 'event-nuts', x: 13, y: 2, stand: [13, 3], face: 'NE' }, // 안쪽 벽
      { id: 'event-seed', x: 14, y: 12, stand: [15, 12], face: 'NW' }, // 잎맥
      { id: 'event-lamp', x: 18, y: 9, stand: [19, 9], face: 'NW' }, // 빛나는 잎맥
      { id: 'event-basket', x: 6, y: 1, stand: [6, 2], face: 'NE' }, // 기운 둥지
    ],
  },
  lm_rings: {
    name: '나이테 층계',
    size: [18, 16],
    look: 'heartwood',
    steps: [
      { x: 3, y: 2, to: 'lm_worldtree', label: '뿌리의 방', stand: [22, 4] },
      { x: 14, y: 2, to: 'lm_nest', label: '가지 위 둥지', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [13, 2, 14, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 3], [0, 11, 1, 15], [2, 14, 4, 15],
      [14, 14, 17, 15], [16, 0, 17, 5],
    ],
    zones: [
      [2, 2, 15, 13, 'stage'], [4, 3, 13, 12, 'honey'], [5, 4, 12, 11, 'walnut'],
      [6, 5, 11, 10, 'star'], [6, 0, 11, 8, 'sun'],
    ],
    walls: [
      ['right', 'arch', 5, 4], ['left', 'arch', 6, 3], ['frontLeft', 'arch', 6, 4],
      ['frontRight', 'arch', 7, 3],
    ],
    props: [
      ['land/wt-arch', 7, 6, 4, 2], ['land/wt-fruit', 2, 10, 2, 2], ['land/wt-fruit', 11, 1, 2, 2],
      ['land/wt-sprout', 6, 1, 2, 2], ['land/wt-sprout', 12, 11, 2, 2], ['land/wt-sprout', 15, 7, 2, 2],
      ['land/wt-bench', 8, 11, 2, 1], ['land/wt-bench', 3, 6, 2, 1], ['land/wt-cap', 4, 11, 3, 3],
      ['land/wt-cap', 8, 0, 3, 3], ['ruin/wt-leaves', 4, 4, 1, 1], ['ruin/wt-leaves', 11, 7, 1, 1],
      ['ruin/wt-leaves', 13, 5, 1, 1], ['ruin/wt-leaves', 14, 12, 1, 1], ['ruin/wt-leaves', 8, 10, 1, 1],
      ['ruin/wt-leaves', 7, 12, 1, 1], ['ruin/wt-leaves', 10, 3, 1, 1], ['ruin/wt-lamp', 5, 5, 1, 1],
      ['ruin/wt-lamp', 5, 10, 1, 1], ['ruin/wt-lamp', 12, 5, 1, 1], ['ruin/wt-lamp', 12, 10, 1, 1],
      ['ruin/wt-jar', 2, 7, 1, 1], ['ruin/wt-jar', 9, 3, 1, 1], ['ruin/wt-basket', 3, 9, 1, 1],
      ['ruin/wt-basket', 11, 12, 1, 1], ['ruin/wt-daisy', 5, 6, 1, 1], ['ruin/wt-daisy', 9, 12, 1, 1],
      ['ruin/wt-daisy', 14, 6, 1, 1], ['ruin/wt-daisy', 8, 3, 1, 1],
      ['work-stump', 0, 4, 1, 1],
      ['ruin/wt-knob', 15, 0, 1, 1],
      ['ruin/wt-knob', 16, 11, 1, 1],
    ],
    spots: [
      { id: 'rings', x: 8, y: 7, stand: [8, 8], face: 'NE' },
      { id: 'sprout', x: 6, y: 2, stand: [6, 3], face: 'NE' },
      { id: 'light', x: 12, y: 10, stand: [12, 9], face: 'SW' },
      { id: 'jar', x: 2, y: 7, stand: [2, 8], face: 'NE' },
      { id: 'event-rings', x: 0, y: 4, stand: [1, 4], face: 'NW' }, // 나이테
      { id: 'event-sprout', x: 15, y: 0, stand: [15, 1], face: 'NE' }, // 뿌리
      { id: 'event-light', x: 16, y: 11, stand: [17, 11], face: 'NW' }, // 뿌리의 물줄기
    ],
  },
  lm_nest: {
    name: '가지 위 둥지',
    size: [19, 15],
    look: 'heartwood',
    steps: [
      { x: 3, y: 2, to: 'lm_rings', label: '나이테 층계', stand: [14, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 2], [0, 12, 4, 14], [16, 0, 18, 3],
      [16, 11, 18, 14], [8, 0, 9, 1],
    ],
    zones: [
      [5, 4, 13, 11, 'straw'], [6, 5, 12, 10, 'moss_rug'], [7, 0, 14, 8, 'sun'],
    ],
    walls: [
      ['right', 'arch', 2, 4], ['right', 'arch', 7, 5], ['right', 'arch', 13, 4],
      ['left', 'arch', 1, 5], ['left', 'arch', 8, 5], ['frontLeft', 'arch', 2, 5],
      ['frontLeft', 'arch', 9, 6], ['frontRight', 'arch', 2, 4], ['frontRight', 'arch', 8, 4],
    ],
    props: [
      ['land/wt-leaf', 8, 6, 3, 2], ['land/wt-leaf', 8, 8, 3, 2], ['land/wt-leaf-x', 5, 7, 3, 2],
      ['land/wt-leaf-x', 11, 7, 3, 2], ['land/wt-acorn', 13, 3, 2, 2], ['land/wt-cap', 2, 8, 3, 3],
      ['land/wt-sprout', 14, 11, 2, 2], ['land/wt-sprout', 4, 1, 2, 2], ['ruin/wt-jar', 4, 6, 1, 1],
      ['ruin/wt-jar', 8, 2, 1, 1], ['ruin/wt-nuts', 9, 5, 1, 1], ['ruin/wt-nuts', 12, 10, 1, 1],
      ['ruin/wt-basket', 11, 4, 1, 1], ['ruin/wt-basket', 7, 10, 1, 1], ['ruin/wt-leaves', 5, 4, 1, 1],
      ['ruin/wt-leaves', 7, 3, 1, 1], ['ruin/wt-leaves', 12, 6, 1, 1], ['ruin/wt-leaves', 6, 10, 1, 1],
      ['ruin/wt-leaves', 5, 12, 1, 1], ['ruin/wt-leaves', 15, 10, 1, 1], ['ruin/wt-leaves', 14, 7, 1, 1],
      ['ruin/wt-lamp', 3, 5, 1, 1], ['ruin/wt-lamp', 7, 12, 1, 1], ['ruin/wt-lamp', 14, 5, 1, 1],
      ['ruin/wt-lamp', 15, 9, 1, 1], ['ruin/wt-stool', 8, 11, 1, 1], ['ruin/wt-stool', 10, 11, 1, 1],
      ['ruin/wt-daisy', 6, 6, 1, 1], ['ruin/wt-daisy', 9, 12, 1, 1], ['ruin/wt-daisy', 12, 9, 1, 1],
      ['ruin/wt-daisy', 3, 7, 1, 1], ['ruin/wt-daisy', 13, 12, 1, 1], ['ruin/wt-daisy', 11, 2, 1, 1],
      ['land/cl-oldnest', 9, 2, 2, 2],
    ],
    spots: [
      { id: 'nest', x: 8, y: 6, stand: [8, 5], face: 'SW' },
      { id: 'egg', x: 13, y: 3, stand: [13, 2], face: 'SW' },
      { id: 'kernel', x: 12, y: 10, stand: [12, 11], face: 'NE' },
      { id: 'hamper', x: 7, y: 10, stand: [7, 11], face: 'NE' },
      { id: 'event-nest', x: 9, y: 3, stand: [9, 4], face: 'NE' }, // 둥지
      { id: 'event-kernel', x: 14, y: 11, stand: [13, 11], face: 'SE' }, // 나무 키우기
      { id: 'event-egg', x: 5, y: 2, stand: [6, 2], face: 'NW' }, // 연둣빛 새눈
    ],
  },
} satisfies Record<string, RoomDef>;
