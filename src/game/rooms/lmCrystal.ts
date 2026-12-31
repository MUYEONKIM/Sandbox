import type { RoomDef } from '../cityRooms';

export const CRYSTAL_ROOMS = {
  lm_crystal: {
    name: '수정 정동',
    size: [26, 22],
    look: 'amethyst',
    out: { at: 11, to: 'crystal', sheet: 'city/lm-exit-crystal' },
    steps: [
      { x: 22, y: 3, to: 'lm_mine', label: '갱도', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    closed: [
      [0, 0, 3, 2], [0, 3, 1, 6], [0, 14, 2, 18],
      [0, 18, 6, 21], [7, 0, 9, 1], [22, 0, 25, 1],
      [24, 2, 25, 6], [20, 19, 25, 21], [23, 16, 25, 18],
    ],
    zones: [
      [2, 0, 10, 8, 'screen_glow'], [14, 1, 22, 8, 'screen_glow'], [11, 8, 22, 17, 'waterlight'],
      [3, 12, 11, 18, 'bilge'],
    ],
    props: [
      ['land/cg-twin', 16, 10, 3, 3], ['land/cg-wide', 5, 2, 5, 3], ['land/cg-fang', 3, 13, 3, 3],
      ['land/cg-fang', 18, 3, 3, 3], ['ruin/cg-shard-a', 3, 6, 1, 1], ['ruin/cg-shard-a', 9, 16, 1, 1],
      ['ruin/cg-shard-a', 12, 5, 1, 1], ['ruin/cg-shard-a', 20, 14, 1, 1], ['ruin/cg-shard-a', 22, 7, 1, 1],
      ['ruin/cg-shard-b', 6, 5, 1, 1], ['ruin/cg-shard-b', 3, 9, 1, 1], ['ruin/cg-shard-b', 17, 7, 1, 1],
      ['ruin/cg-shard-b', 10, 14, 1, 1], ['ruin/cg-shard-b', 19, 18, 1, 1], ['ruin/cg-shard-c', 4, 12, 1, 1],
      ['ruin/cg-shard-c', 7, 16, 1, 1], ['ruin/cg-shard-c', 13, 14, 1, 1], ['ruin/cg-shard-c', 17, 17, 1, 1],
      ['ruin/cg-shard-c', 22, 16, 1, 1], ['ruin/cg-chime', 10, 5, 1, 1], ['ruin/cg-chime', 17, 16, 1, 1],
      ['ruin/cg-cart', 5, 8, 1, 1], ['ruin/cg-cart', 7, 18, 1, 1], ['ruin/cg-rock', 2, 7, 1, 1],
      ['ruin/cg-rock', 6, 12, 1, 1], ['ruin/cg-rock', 12, 2, 1, 1], ['ruin/cg-rock', 19, 6, 1, 1],
      ['ruin/cg-rock', 15, 18, 1, 1], ['ruin/cg-rock', 23, 15, 1, 1], ['ruin/cg-bloom', 4, 9, 1, 1],
      ['ruin/cg-bloom', 7, 5, 1, 1], ['ruin/cg-bloom', 18, 8, 1, 1], ['ruin/cg-bloom', 12, 16, 1, 1],
      ['ruin/cg-bloom', 21, 17, 1, 1], ['ruin/cg-lamp', 3, 10, 1, 1], ['ruin/cg-lamp', 8, 5, 1, 1],
      ['ruin/cg-lamp', 14, 9, 1, 1], ['ruin/cg-lamp', 19, 13, 1, 1], ['ruin/cg-lamp', 12, 18, 1, 1],
      ['ruin/cg-lamp', 22, 6, 1, 1], ['ruin/cg-moss', 6, 14, 1, 1], ['ruin/cg-moss', 10, 6, 1, 1],
      ['ruin/cg-moss', 6, 9, 1, 1], ['ruin/cg-moss', 13, 13, 1, 1], ['ruin/cg-moss', 22, 15, 1, 1],
      ['land/cg-arch', 12, 0, 5, 2], ['ruin/bv-tools', 8, 17, 1, 1], ['ruin/bv-crate', 5, 17, 1, 1],
      ['ruin/bv-crate', 6, 17, 1, 1], ['ruin/bv-crate', 7, 19, 1, 1], ['ruin/bv-crate', 10, 3, 1, 1],
      ['ruin/f-prism', 12, 10, 1, 1],
      ['land/pr-glasschest', 8, 13, 1, 1],
    ],
    spots: [
      { id: 'twin', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'chime', x: 10, y: 5, stand: [11, 5], face: 'NW' },
      { id: 'cart', x: 5, y: 8, stand: [5, 7], face: 'SW' },
      { id: 'flower', x: 4, y: 9, stand: [4, 10], face: 'NE' },
      { id: 'lamp', x: 14, y: 9, stand: [14, 10], face: 'NE' },
      { id: 'arch', x: 14, y: 1, stand: [14, 2], face: 'NE' },
      { id: 'pick', x: 8, y: 17, stand: [9, 17], face: 'NW' },
      { id: 'works', x: 8, y: 9, stand: [8, 8], face: 'SW' },
      { id: 'npc-1', x: 22, y: 10, stand: [22, 11], face: 'NE' },
      { id: 'npc-2', x: 15, y: 15, stand: [15, 16], face: 'NE' },
      { id: 'npc-3', x: 20, y: 15, stand: [20, 16], face: 'NE' },
      { id: 'npc-4', x: 7, y: 14, stand: [8, 14], face: 'NW' },
      { id: 'find-1', x: 20, y: 8, stand: [20, 9], face: 'NE' },
      { id: 'find-2', x: 11, y: 16, stand: [11, 17], face: 'NE' },
      { id: 'find-3', x: 12, y: 7, stand: [13, 7], face: 'NW' },
      { id: 'event-lamp', x: 12, y: 10, stand: [13, 10], face: 'NW' }, // 프리즘
      { id: 'event-pick', x: 9, y: 16, stand: [10, 16], face: 'NW' }, // 깨진 결정
      { id: 'event-chime', x: 8, y: 13, stand: [9, 13], face: 'NW' }, // 공명함
    ],
  },
  lm_mine: {
    name: '갱도',
    size: [21, 14],
    look: 'amethyst',
    steps: [
      { x: 3, y: 2, to: 'lm_crystal', label: '수정 정동', stand: [22, 4] },
      { x: 17, y: 2, to: 'lm_resonance', label: '울림의 방', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [16, 2, 17, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 2], [0, 10, 3, 13], [8, 0, 10, 1],
      [18, 0, 20, 1], [19, 2, 20, 4], [16, 11, 20, 13],
    ],
    zones: [
      [3, 6, 18, 7, 'pit'], [8, 4, 12, 9, 'walnut'], [4, 0, 12, 7, 'screen_glow'],
    ],
    props: [
      ['ruin/cg-cart', 9, 6, 1, 1], ['ruin/cg-cart', 4, 7, 1, 1], ['ruin/cg-cart', 16, 6, 1, 1],
      ['land/cg-fang', 11, 1, 3, 3], ['ruin/cg-shard-a', 5, 4, 1, 1], ['ruin/cg-shard-a', 10, 11, 1, 1],
      ['ruin/cg-shard-a', 14, 9, 1, 1], ['ruin/cg-shard-c', 2, 8, 1, 1], ['ruin/cg-shard-c', 14, 4, 1, 1],
      ['ruin/cg-lamp', 4, 5, 1, 1], ['ruin/cg-lamp', 8, 8, 1, 1], ['ruin/cg-lamp', 15, 5, 1, 1],
      ['ruin/cg-lamp', 18, 9, 1, 1], ['ruin/cg-rock', 6, 9, 1, 1], ['ruin/cg-rock', 10, 10, 1, 1],
      ['ruin/cg-rock', 2, 5, 1, 1], ['ruin/cg-rock', 15, 8, 1, 1], ['ruin/cg-moss', 4, 9, 1, 1],
      ['ruin/cg-moss', 12, 4, 1, 1], ['ruin/bv-crate', 5, 1, 1, 1], ['ruin/bv-crate', 6, 1, 1, 1],
      ['ruin/bv-crate', 5, 2, 1, 1], ['ruin/bv-crate', 14, 11, 1, 1], ['ruin/bv-crate', 15, 11, 1, 1],
      ['ruin/bv-crate', 15, 10, 1, 1], ['ruin/bv-tools', 6, 3, 1, 1], ['ruin/bv-tools', 12, 9, 1, 1],
      ['ruin/cg-chime', 2, 6, 1, 1],
      ['ruin/cg-chime', 6, 2, 1, 1],
    ],
    spots: [
      { id: 'wagon', x: 9, y: 6, stand: [10, 6], face: 'NW' },
      { id: 'lantern', x: 15, y: 5, stand: [15, 6], face: 'NE' },
      { id: 'hammer', x: 6, y: 3, stand: [7, 3], face: 'NW' },
      { id: 'tone', x: 2, y: 6, stand: [2, 7], face: 'NE' },
      { id: 'event-hammer', x: 6, y: 2, stand: [7, 2], face: 'NW' }, // 돌아온 울림
    ],
  },
  lm_resonance: {
    name: '울림의 방',
    size: [19, 16],
    look: 'amethyst',
    steps: [
      { x: 3, y: 2, to: 'lm_mine', label: '갱도', stand: [17, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 4], [0, 12, 4, 15], [15, 0, 18, 2],
      [16, 12, 18, 15], [11, 14, 15, 15],
    ],
    zones: [
      [2, 1, 13, 9, 'screen_glow'], [5, 7, 14, 13, 'waterlight'],
    ],
    props: [
      ['land/cg-spire', 7, 6, 4, 4], ['land/cg-wide', 12, 3, 5, 3], ['ruin/cg-chime', 4, 7, 1, 1],
      ['ruin/cg-chime', 12, 10, 1, 1], ['ruin/cg-bloom', 6, 10, 1, 1], ['ruin/cg-bloom', 9, 4, 1, 1],
      ['ruin/cg-bloom', 14, 8, 1, 1], ['ruin/cg-bloom', 3, 5, 1, 1], ['ruin/cg-shard-b', 2, 9, 1, 1],
      ['ruin/cg-shard-b', 5, 12, 1, 1], ['ruin/cg-shard-b', 13, 6, 1, 1], ['ruin/cg-shard-c', 6, 4, 1, 1],
      ['ruin/cg-shard-c', 5, 8, 1, 1], ['ruin/cg-shard-c', 11, 12, 1, 1], ['ruin/cg-shard-c', 16, 7, 1, 1],
      ['ruin/cg-lamp', 4, 10, 1, 1], ['ruin/cg-lamp', 10, 3, 1, 1], ['ruin/cg-lamp', 12, 7, 1, 1],
      ['ruin/cg-rock', 3, 11, 1, 1], ['ruin/cg-rock', 9, 13, 1, 1], ['ruin/cg-rock', 14, 11, 1, 1],
      ['ruin/cg-moss', 7, 11, 1, 1], ['ruin/cg-moss', 11, 4, 1, 1], ['ruin/cg-moss', 6, 5, 1, 1],
      ['land/cg-fang', 4, 0, 3, 3],
    ],
    spots: [
      { id: 'spire', x: 9, y: 9, stand: [9, 10], face: 'NE' },
      { id: 'low', x: 4, y: 7, stand: [4, 8], face: 'NE' },
      { id: 'high', x: 12, y: 10, stand: [12, 11], face: 'NE' },
      { id: 'lichen', x: 6, y: 5, stand: [6, 6], face: 'NE' },
      { id: 'event-lichen', x: 6, y: 2, stand: [6, 3], face: 'NE' }, // 보랏빛 맥
      { id: 'event-high', x: 14, y: 8, stand: [14, 9], face: 'NE' }, // 수정 눈꽃
    ],
  },
} satisfies Record<string, RoomDef>;
