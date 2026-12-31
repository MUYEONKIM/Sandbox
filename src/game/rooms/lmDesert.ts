import type { RoomDef } from '../cityRooms';

export const DESERT_ROOMS = {
  lm_desert: {
    name: '모래에 묻힌 신전',
    size: [26, 22],
    look: 'sandstone',
    out: { at: 11, to: 'desert', sheet: 'city/lm-exit-desert' },
    steps: [
      { x: 22, y: 3, to: 'lm_sandpass', label: '사암 회랑', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    zones: [
      [3, 3, 10, 8, 'mustard_rug'], [11, 5, 21, 17, 'terra'], [13, 8, 20, 14, 'red_rug'],
      [20, 10, 25, 12, 'runner'], [1, 14, 7, 20, 'soot'], [9, 0, 14, 5, 'sun'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'banner', 2], ['right', 'pillar', 4],
      ['right', 'lamp', 6], ['right', 'pillar', 8], ['right', 'arch', 9, 4],
      ['right', 'pillar', 14], ['right', 'lamp', 16], ['right', 'pillar', 18],
      ['right', 'banner', 20], ['right', 'pillar', 22], ['right', 'lamp', 24],
      ['left', 'pillar', 0], ['left', 'lamp', 2], ['left', 'pillar', 4],
      ['left', 'banner', 6], ['left', 'pillar', 8], ['left', 'lamp', 11],
      ['left', 'pillar', 13], ['left', 'banner', 15], ['left', 'pillar', 17],
      ['left', 'lamp', 19], ['left', 'pillar', 21], ['frontLeft', 'pillar', 1],
      ['frontLeft', 'banner', 3], ['frontLeft', 'pillar', 5], ['frontLeft', 'lamp', 7],
      ['frontLeft', 'pillar', 9], ['frontLeft', 'arch', 10, 4], ['frontLeft', 'pillar', 15],
      ['frontLeft', 'lamp', 17], ['frontLeft', 'pillar', 19], ['frontLeft', 'banner', 21],
      ['frontLeft', 'pillar', 23], ['frontRight', 'pillar', 1], ['frontRight', 'lamp', 3],
      ['frontRight', 'pillar', 5], ['frontRight', 'banner', 7], ['frontRight', 'pillar', 9],
      ['frontRight', 'pillar', 14], ['frontRight', 'lamp', 16], ['frontRight', 'pillar', 18],
      ['frontRight', 'banner', 20],
    ],
    props: [
      ['city/lm-sun', 16, 10, 3, 3], ['land/d-ram-x', 13, 6, 1, 2], ['land/d-ram-x', 13, 15, 1, 2],
      ['land/d-ram-x', 3, 5, 1, 2], ['ruin/d-obel', 5, 3, 1, 1], ['ruin/d-obel', 5, 8, 1, 1],
      ['ruin/d-obel', 18, 5, 1, 1], ['ruin/d-obel', 18, 16, 1, 1], ['ruin/d-lamp', 15, 8, 1, 1],
      ['ruin/d-lamp', 15, 14, 1, 1], ['ruin/d-lamp', 21, 8, 1, 1], ['ruin/d-lamp', 21, 14, 1, 1],
      ['ruin/d-lamp', 8, 4, 1, 1], ['ruin/d-lamp', 4, 16, 1, 1], ['ruin/d-lamp', 10, 18, 1, 1],
      ['ruin/d-jars', 1, 2, 1, 1], ['ruin/d-jars', 1, 15, 1, 1], ['ruin/d-jars', 22, 18, 1, 1],
      ['land/d-colon', 7, 0, 4, 1], ['land/d-colon', 15, 0, 4, 1], ['land/d-fallen', 0, 11, 3, 1],
      ['land/d-fallen', 8, 19, 3, 1], ['land/d-fallen', 21, 1, 3, 1], ['ruin/d-rocks-a', 2, 7, 1, 1],
      ['ruin/d-rocks-a', 12, 18, 1, 1], ['ruin/d-rocks-a', 23, 16, 1, 1], ['ruin/d-rocks-a', 10, 2, 1, 1],
      ['ruin/d-rose', 5, 18, 1, 1], ['ruin/d-rose', 11, 3, 1, 1], ['ruin/d-rose', 17, 18, 1, 1],
      ['ruin/d-rose', 22, 6, 1, 1], ['ruin/d-rocks-b', 4, 2, 1, 1], ['ruin/d-rocks-b', 0, 12, 1, 1],
      ['ruin/d-rocks-b', 9, 15, 1, 1], ['ruin/d-rocks-b', 8, 7, 1, 1], ['land/d-rug', 2, 16, 2, 2],
      ['land/d-rug', 6, 5, 2, 2], ['land/d-fallen-x', 0, 5, 1, 3], ['land/d-fallen-x', 23, 18, 1, 3],
      ['ruin/d-hourglass', 16, 20, 1, 1],
      ['ruin/d-spice', 4, 0, 1, 1],
    ],
    spots: [
      { id: 'sun', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'ram', x: 13, y: 7, stand: [13, 8], face: 'NE' },
      { id: 'obelisk', x: 5, y: 3, stand: [6, 3], face: 'NW' },
      { id: 'jars', x: 1, y: 15, stand: [1, 14], face: 'SW' },
      { id: 'rose', x: 5, y: 18, stand: [5, 19], face: 'NE' },
      { id: 'cushion', x: 2, y: 17, stand: [2, 18], face: 'NE' },
      { id: 'works', x: 8, y: 9, stand: [7, 9], face: 'SE' },
      { id: 'npc-1', x: 10, y: 8, stand: [9, 8], face: 'SE' },
      { id: 'npc-2', x: 15, y: 16, stand: [15, 17], face: 'NE' },
      { id: 'npc-3', x: 21, y: 16, stand: [21, 17], face: 'NE' },
      { id: 'npc-4', x: 5, y: 13, stand: [5, 14], face: 'NE' },
      { id: 'find-1', x: 19, y: 7, stand: [19, 8], face: 'NE' },
      { id: 'find-2', x: 11, y: 16, stand: [11, 15], face: 'SW' },
      { id: 'find-3', x: 11, y: 5, stand: [11, 6], face: 'NE' },
      { id: 'event-jars', x: 4, y: 0, stand: [4, 1], face: 'NE' }, // 모래 그림
      { id: 'event-sun', x: 16, y: 20, stand: [17, 20], face: 'NW' }, // 모래시계
      { id: 'event-rose', x: 9, y: 15, stand: [9, 16], face: 'NE' }, // 앞선 발자국
    ],
  },
  lm_sandpass: {
    name: '사암 회랑',
    size: [21, 13],
    look: 'sandstone',
    steps: [
      { x: 3, y: 2, to: 'lm_desert', label: '모래에 묻힌 신전', stand: [22, 4] },
      { x: 17, y: 2, to: 'lm_sandwell', label: '지하 샘', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [16, 2, 17, 4], up: 'y-' },
    ],
    zones: [
      [0, 4, 20, 8, 'terra'], [1, 5, 19, 7, 'runner'], [5, 1, 13, 3, 'soot'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'banner', 2], ['right', 'pillar', 4],
      ['right', 'lamp', 6], ['right', 'pillar', 8], ['right', 'banner', 10],
      ['right', 'pillar', 12], ['right', 'lamp', 14], ['right', 'pillar', 16],
      ['right', 'banner', 18], ['right', 'pillar', 20], ['left', 'pillar', 1],
      ['left', 'lamp', 3], ['left', 'banner', 6], ['left', 'lamp', 9],
      ['left', 'pillar', 12], ['frontLeft', 'pillar', 1], ['frontLeft', 'lamp', 3],
      ['frontLeft', 'pillar', 5], ['frontLeft', 'arch', 6, 4], ['frontLeft', 'pillar', 11],
      ['frontLeft', 'banner', 14], ['frontLeft', 'pillar', 16], ['frontLeft', 'lamp', 18],
      ['frontLeft', 'pillar', 20], ['frontRight', 'pillar', 1], ['frontRight', 'lamp', 3],
      ['frontRight', 'banner', 6], ['frontRight', 'lamp', 9], ['frontRight', 'pillar', 12],
    ],
    props: [
      ['land/d-colon', 5, 1, 4, 1], ['land/d-colon', 12, 1, 4, 1], ['land/d-colon', 2, 10, 4, 1],
      ['land/d-fallen', 10, 10, 3, 1], ['land/d-fallen', 16, 11, 3, 1], ['ruin/d-rocks-a', 1, 3, 1, 1],
      ['ruin/d-rocks-a', 4, 9, 1, 1], ['ruin/d-rocks-a', 13, 11, 1, 1], ['ruin/d-rocks-a', 17, 10, 1, 1],
      ['ruin/d-jars', 1, 6, 1, 1], ['ruin/d-jars', 18, 4, 1, 1], ['land/d-ram-x', 7, 3, 1, 2],
      ['land/d-ram-x', 11, 8, 1, 2], ['ruin/d-obel', 6, 8, 1, 1], ['ruin/d-obel', 14, 3, 1, 1],
      ['ruin/d-rose', 8, 9, 1, 1], ['ruin/d-rose', 15, 4, 1, 1], ['ruin/d-lamp', 3, 5, 1, 1],
      ['ruin/d-lamp', 7, 7, 1, 1], ['ruin/d-lamp', 10, 4, 1, 1], ['ruin/d-lamp', 15, 8, 1, 1],
      ['ruin/d-lamp', 18, 6, 1, 1],
      ['land/oc-well', 9, 6, 2, 2],
      ['ruin/o-slab', 8, 11, 1, 1],
      ['ruin/d-rocks-a', 20, 11, 1, 1],
    ],
    spots: [
      { id: 'slab', x: 11, y: 10, stand: [11, 11], face: 'NE' },
      { id: 'urn', x: 1, y: 6, stand: [1, 7], face: 'NE' },
      { id: 'guardian', x: 11, y: 8, stand: [11, 7], face: 'SW' },
      { id: 'fire', x: 15, y: 8, stand: [15, 9], face: 'NE' },
      { id: 'event-guardian', x: 10, y: 7, stand: [10, 8], face: 'NE' }, // 우물별
      { id: 'event-slab', x: 8, y: 11, stand: [9, 11], face: 'NW' }, // 석판
      { id: 'event-fire', x: 20, y: 11, stand: [20, 12], face: 'NE' }, // 돌 틈 이슬
    ],
  },
  lm_sandwell: {
    name: '지하 샘',
    size: [18, 16],
    look: 'sandstone',
    steps: [
      { x: 3, y: 2, to: 'lm_sandpass', label: '사암 회랑', stand: [17, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [5, 4, 13, 11, 'flood'], [6, 6, 11, 9, 'dais'], [3, 4, 15, 13, 'waterlight'],
    ],
    walls: [
      ['right', 'pillar', 1], ['right', 'arch', 2, 3], ['right', 'pillar', 6],
      ['right', 'lamp', 9], ['right', 'pillar', 11], ['right', 'arch', 12, 4],
      ['right', 'pillar', 17], ['left', 'lamp', 2], ['left', 'pillar', 5],
      ['left', 'banner', 7], ['left', 'pillar', 10], ['left', 'lamp', 13],
      ['frontLeft', 'pillar', 1], ['frontLeft', 'banner', 4], ['frontLeft', 'pillar', 6],
      ['frontLeft', 'arch', 7, 4], ['frontLeft', 'pillar', 12], ['frontLeft', 'lamp', 15],
      ['frontRight', 'lamp', 1], ['frontRight', 'pillar', 4], ['frontRight', 'banner', 7],
      ['frontRight', 'pillar', 10], ['frontRight', 'lamp', 13],
    ],
    props: [
      ['land/oc-well', 8, 7, 2, 2], ['ruin/d-jars', 4, 6, 1, 1], ['ruin/d-jars', 12, 3, 1, 1],
      ['ruin/d-jars', 14, 11, 1, 1], ['ruin/d-lamp', 6, 3, 1, 1], ['ruin/d-lamp', 13, 6, 1, 1],
      ['ruin/d-lamp', 9, 12, 1, 1], ['ruin/d-lamp', 2, 11, 1, 1], ['ruin/d-rose', 4, 9, 1, 1],
      ['ruin/d-rose', 12, 10, 1, 1], ['ruin/d-rose', 14, 4, 1, 1], ['land/d-fallen', 6, 1, 3, 1],
      ['land/d-fallen', 2, 13, 3, 1], ['ruin/d-rocks-b', 1, 7, 1, 1], ['ruin/d-rocks-b', 3, 10, 1, 1],
      ['ruin/d-rocks-b', 13, 2, 1, 1], ['ruin/d-rocks-b', 10, 13, 1, 1], ['land/d-rug', 14, 7, 2, 2],
      ['land/d-ram-x', 7, 12, 1, 2], ['land/d-colon-x', 0, 3, 1, 4], ['land/d-colon-x', 16, 2, 1, 4],
      ['land/d-colon', 13, 10, 4, 1],
      ['land/oc-well', 16, 7, 2, 2],
      ['city/mk-well', 0, 14, 2, 2],
    ],
    spots: [
      { id: 'well', x: 8, y: 8, stand: [8, 9], face: 'NE' },
      { id: 'water', x: 4, y: 6, stand: [4, 7], face: 'NE' },
      { id: 'flower', x: 12, y: 10, stand: [12, 11], face: 'NE' },
      { id: 'mat', x: 14, y: 8, stand: [14, 9], face: 'NE' },
      { id: 'event-flower', x: 13, y: 10, stand: [13, 11], face: 'NE' }, // 신기루
      { id: 'event-water', x: 1, y: 14, stand: [2, 14], face: 'NW' }, // 수문
      { id: 'event-mat', x: 16, y: 8, stand: [16, 9], face: 'NE' }, // 우물 속의 두 목소리
    ],
  },
} satisfies Record<string, RoomDef>;
