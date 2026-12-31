import type { RoomDef } from '../cityRooms';

export const BONEVALE_ROOMS = {
  lm_bonevale: {
    name: '머리뼈 속',
    size: [26, 22],
    look: 'ivory',
    out: { at: 11, to: 'bonevale', sheet: 'city/lm-exit-bonevale' },
    steps: [
      { x: 22, y: 3, to: 'lm_jaw', label: '턱뼈 길', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    closed: [
      [0, 0, 5, 2], [0, 3, 2, 6], [0, 15, 3, 18],
      [0, 19, 6, 21], [10, 0, 15, 1], [21, 0, 25, 1],
      [24, 2, 25, 5], [20, 19, 25, 21], [23, 16, 25, 18],
    ],
    zones: [
      [12, 7, 21, 15, 'straw'], [4, 12, 10, 17, 'walnut'], [5, 0, 10, 8, 'sun'],
      [15, 0, 20, 8, 'sun'],
    ],
    walls: [
      ['right', 'arch', 5, 5], ['right', 'arch', 15, 5],
    ],
    props: [
      ['city/lm-fossil', 16, 10, 3, 3], ['land/bv-frame', 5, 4, 2, 2], ['land/bv-frame', 4, 14, 2, 2],
      ['land/bv-spine-x', 1, 8, 1, 4], ['land/bv-spine-x', 12, 3, 1, 4], ['land/bv-tusk', 5, 9, 2, 1],
      ['land/bv-tusk', 12, 16, 2, 1], ['land/bv-tusk', 19, 3, 2, 1], ['land/bv-rib-x', 4, 6, 1, 1],
      ['land/bv-rib-x', 15, 5, 1, 1], ['land/bv-rib-x', 19, 6, 1, 1], ['land/bv-ribo-x', 4, 17, 1, 1],
      ['land/bv-ribo-x', 15, 16, 1, 1], ['land/bv-ribo-x', 20, 15, 1, 1], ['ruin/bv-bone', 3, 7, 1, 1],
      ['ruin/bv-bone', 6, 16, 1, 1], ['ruin/bv-bone', 10, 4, 1, 1], ['ruin/bv-bone', 13, 7, 1, 1],
      ['ruin/bv-bone', 19, 13, 1, 1], ['ruin/bv-bone', 24, 8, 1, 1], ['ruin/bv-vert', 2, 11, 1, 1],
      ['ruin/bv-vert', 11, 17, 1, 1], ['ruin/bv-vert', 16, 4, 1, 1], ['ruin/bv-vert', 19, 16, 1, 1],
      ['ruin/bv-tools', 6, 13, 1, 1], ['ruin/bv-tools', 20, 7, 1, 1], ['ruin/bv-lamp', 4, 8, 1, 1],
      ['ruin/bv-lamp', 8, 5, 1, 1], ['ruin/bv-lamp', 14, 9, 1, 1], ['ruin/bv-lamp', 19, 14, 1, 1],
      ['ruin/bv-lamp', 7, 17, 1, 1], ['ruin/bv-lamp', 21, 6, 1, 1], ['ruin/bv-crate', 8, 13, 1, 1],
      ['ruin/bv-crate', 9, 13, 1, 1], ['ruin/bv-crate', 8, 14, 1, 1], ['ruin/bv-crate', 7, 3, 1, 1],
      ['ruin/bv-crate', 22, 16, 1, 1], ['ruin/bv-stack', 4, 12, 1, 1], ['ruin/bv-stack', 10, 18, 1, 1],
      ['ruin/bv-stack', 22, 14, 1, 1], ['ruin/bv-claw', 5, 16, 1, 1], ['ruin/bv-claw', 13, 13, 1, 1],
      ['ruin/bv-claw', 20, 5, 1, 1], ['kroom/table-c', 7, 15, 2, 2],
      ['land/bv-skull', 13, 10, 3, 3],
      ['land/tc-pit', 7, 19, 2, 2],
      ['land/bn-flute', 3, 9, 1, 1],
      ['ruin/bv-ribs', 4, 18, 1, 1],
      ['ruin/l-torch', 11, 21, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_1', 7, 14], ['rd_chair_wood_1', 8, 17],
    ],
    spots: [
      { id: 'fossil', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'frame', x: 6, y: 5, stand: [6, 6], face: 'NE' },
      { id: 'tusk', x: 6, y: 9, stand: [7, 9], face: 'NW' },
      { id: 'tools', x: 6, y: 13, stand: [6, 12], face: 'SW' },
      { id: 'crate', x: 8, y: 13, stand: [8, 12], face: 'SW' },
      { id: 'claw', x: 5, y: 16, stand: [5, 17], face: 'NE' },
      { id: 'table', x: 8, y: 15, stand: [9, 15], face: 'NW' },
      { id: 'works', x: 8, y: 8, stand: [8, 7], face: 'SW' },
      { id: 'npc-1', x: 21, y: 10, stand: [22, 10], face: 'NW' },
      { id: 'npc-2', x: 15, y: 14, stand: [15, 15], face: 'NE' },
      { id: 'npc-3', x: 21, y: 13, stand: [21, 12], face: 'SW' },
      { id: 'npc-4', x: 6, y: 11, stand: [5, 11], face: 'SE' },
      { id: 'find-1', x: 20, y: 9, stand: [20, 10], face: 'NE' },
      { id: 'find-2', x: 10, y: 15, stand: [11, 15], face: 'NW' },
      { id: 'find-3', x: 10, y: 6, stand: [10, 5], face: 'SW' },
      { id: 'event-fossil', x: 15, y: 12, stand: [15, 13], face: 'NE' }, // 눈구멍
      { id: 'event-table', x: 8, y: 19, stand: [9, 19], face: 'NW' }, // 가려 준 모닥불
      { id: 'event-tusk', x: 3, y: 9, stand: [4, 9], face: 'NW' }, // 피리
      { id: 'event-claw', x: 4, y: 18, stand: [5, 18], face: 'NW' }, // 두 빛줄기
      { id: 'event-frame', x: 4, y: 12, stand: [5, 12], face: 'NW' }, // 불 피운 자리의 돌
      { id: 'event-tools', x: 11, y: 21, stand: [12, 21], face: 'NW' }, // 한 걸음 더
    ],
  },
  lm_jaw: {
    name: '턱뼈 길',
    size: [21, 13],
    look: 'ivory',
    steps: [
      { x: 3, y: 2, to: 'lm_bonevale', label: '머리뼈 속', stand: [22, 4] },
      { x: 17, y: 2, to: 'lm_bone_camp', label: '발굴대의 숙소', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [16, 2, 17, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 3], [0, 10, 3, 12], [16, 11, 20, 12],
      [19, 0, 20, 4],
    ],
    zones: [
      [6, 0, 12, 6, 'sun'], [7, 5, 14, 8, 'straw'],
    ],
    walls: [
      ['right', 'arch', 6, 6], ['frontLeft', 'arch', 7, 5],
    ],
    props: [
      ['land/bv-spine-x', 9, 4, 1, 4], ['land/bv-rib-x', 5, 3, 1, 1], ['land/bv-rib-x', 9, 2, 1, 1],
      ['land/bv-rib-x', 13, 3, 1, 1], ['land/bv-rib-x', 15, 4, 1, 1], ['land/bv-ribo-x', 4, 8, 1, 1],
      ['land/bv-ribo-x', 8, 10, 1, 1], ['land/bv-ribo-x', 12, 10, 1, 1], ['land/bv-ribo-x', 16, 8, 1, 1],
      ['land/bv-tusk', 6, 7, 2, 1], ['land/bv-tusk', 12, 5, 2, 1], ['land/bv-tusk', 3, 6, 2, 1],
      ['ruin/bv-vert', 6, 4, 1, 1], ['ruin/bv-vert', 4, 9, 1, 1], ['ruin/bv-vert', 10, 8, 1, 1],
      ['ruin/bv-vert', 14, 6, 1, 1], ['ruin/bv-lamp', 4, 5, 1, 1], ['ruin/bv-lamp', 8, 8, 1, 1],
      ['ruin/bv-lamp', 11, 4, 1, 1], ['ruin/bv-lamp', 15, 7, 1, 1], ['ruin/bv-stack', 13, 9, 1, 1],
      ['ruin/bv-stack', 3, 5, 1, 1], ['ruin/bv-bone', 1, 8, 1, 1], ['ruin/bv-bone', 7, 3, 1, 1],
      ['ruin/bv-bone', 14, 4, 1, 1], ['ruin/bv-bone', 17, 9, 1, 1], ['ruin/bv-claw', 11, 6, 1, 1],
      ['ruin/bv-claw', 5, 9, 1, 1],
      ['land/bn-skull', 14, 9, 2, 2],
      ['land/bn-flute', 10, 9, 1, 1],
      ['ruin/bv-ribs', 5, 1, 1, 1],
      ['land/tc-pit', 19, 8, 2, 2],
    ],
    spots: [
      { id: 'spine', x: 9, y: 6, stand: [10, 6], face: 'NW' },
      { id: 'ivory', x: 6, y: 7, stand: [6, 8], face: 'NE' },
      { id: 'joint', x: 14, y: 6, stand: [14, 7], face: 'NE' },
      { id: 'talon', x: 11, y: 6, stand: [11, 7], face: 'NE' },
      { id: 'event-joint', x: 15, y: 10, stand: [15, 11], face: 'NE' }, // 턱뼈
      { id: 'event-ivory', x: 19, y: 9, stand: [19, 10], face: 'NE' }, // 모닥불 그림자
      { id: 'event-spine', x: 5, y: 1, stand: [5, 2], face: 'NE' }, // 갈비뼈
      { id: 'event-talon', x: 10, y: 9, stand: [11, 9], face: 'NW' }, // 바람 피리
    ],
  },
  lm_bone_camp: {
    name: '발굴대의 숙소',
    size: [18, 15],
    look: 'ivory',
    steps: [
      { x: 3, y: 2, to: 'lm_jaw', label: '턱뼈 길', stand: [17, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 2], [0, 11, 3, 14], [14, 0, 17, 1],
      [16, 2, 17, 4], [13, 13, 17, 14],
    ],
    zones: [
      [5, 3, 13, 11, 'walnut'], [6, 4, 11, 9, 'straw'], [6, 0, 11, 7, 'sun'],
    ],
    walls: [
      ['right', 'arch', 6, 5],
    ],
    props: [
      ['land/bv-camp', 7, 4, 3, 3], ['land/bv-frame', 12, 8, 2, 2], ['ruin/bv-crate', 5, 2, 1, 1],
      ['ruin/bv-crate', 6, 2, 1, 1], ['ruin/bv-crate', 6, 3, 1, 1], ['ruin/bv-crate', 4, 9, 1, 1],
      ['ruin/bv-crate', 4, 10, 1, 1], ['ruin/bv-crate', 14, 6, 1, 1], ['ruin/bv-stack', 2, 7, 1, 1],
      ['ruin/bv-stack', 12, 4, 1, 1], ['ruin/bv-tools', 9, 9, 1, 1], ['ruin/bv-lamp', 6, 7, 1, 1],
      ['ruin/bv-lamp', 10, 5, 1, 1], ['ruin/bv-lamp', 4, 11, 1, 1], ['ruin/bv-lamp', 14, 9, 1, 1],
      ['ruin/bv-bone', 2, 9, 1, 1], ['ruin/bv-bone', 13, 5, 1, 1], ['ruin/bv-bone', 11, 9, 1, 1],
      ['ruin/bv-vert', 11, 11, 1, 1], ['ruin/bv-vert', 4, 5, 1, 1], ['ruin/bv-claw', 5, 8, 1, 1],
      ['ruin/bv-claw', 13, 7, 1, 1], ['land/y-desk', 7, 10, 2, 1], ['ruin/y-books', 6, 10, 1, 1],
      ['land/tc-pit', 7, 1, 2, 2],
      ['ruin/bv-grass', 15, 9, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_3', 7, 11],
    ],
    spots: [
      { id: 'tent', x: 8, y: 6, stand: [8, 7], face: 'NE' },
      { id: 'display', x: 13, y: 9, stand: [13, 10], face: 'NE' },
      { id: 'brush', x: 9, y: 9, stand: [9, 10], face: 'NE' },
      { id: 'diary', x: 8, y: 10, stand: [8, 11], face: 'NE' },
      { id: 'event-tent', x: 8, y: 2, stand: [8, 3], face: 'NE' }, // 불씨
      { id: 'event-display', x: 15, y: 9, stand: [15, 10], face: 'NE' }, // 구르는 마른 풀
    ],
  },
} satisfies Record<string, RoomDef>;
