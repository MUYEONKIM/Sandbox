import type { RoomDef } from '../cityRooms';

export const OLDTEMPLE_ROOMS = {
  lm_oldtemple: {
    name: '옛 신전',
    size: [26, 22],
    look: 'mossstone',
    out: { at: 11, to: 'oldtemple', sheet: 'city/lm-exit-oldtemple' },
    steps: [
      { x: 22, y: 3, to: 'lm_cloister', label: '물이 흐르는 중정', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    zones: [
      [11, 5, 22, 16, 'star'], [1, 2, 7, 7, 'moss_rug'], [1, 13, 10, 18, 'bilge'],
      [1, 12, 10, 20, 'waterlight'], [3, 1, 9, 8, 'sun'], [11, 1, 18, 6, 'sun'],
    ],
    walls: [
      ['right', 'pillar', 1], ['right', 'arch', 2, 4], ['right', 'pillar', 7],
      ['right', 'lamp', 9], ['right', 'pillar', 11], ['right', 'arch', 12, 5],
      ['right', 'pillar', 18], ['right', 'lamp', 20], ['right', 'pillar', 22],
      ['right', 'banner', 24], ['left', 'pillar', 1], ['left', 'arch', 2, 3],
      ['left', 'pillar', 6], ['left', 'lamp', 8], ['left', 'pillar', 10],
      ['left', 'arch', 11, 5], ['left', 'pillar', 17], ['left', 'lamp', 19],
      ['frontLeft', 'pillar', 0], ['frontLeft', 'arch', 1, 4], ['frontLeft', 'pillar', 6],
      ['frontLeft', 'lamp', 8], ['frontLeft', 'pillar', 10], ['frontLeft', 'arch', 11, 5],
      ['frontLeft', 'pillar', 17], ['frontLeft', 'arch', 18, 4], ['frontLeft', 'pillar', 23],
      ['frontRight', 'arch', 1, 4], ['frontRight', 'pillar', 6], ['frontRight', 'lamp', 8],
      ['frontRight', 'pillar', 14], ['frontRight', 'arch', 15, 4], ['frontRight', 'pillar', 20],
    ],
    props: [
      ['land/o-head', 16, 10, 3, 3], ['ruin/o-brazier', 14, 9, 1, 1], ['ruin/o-brazier', 14, 13, 1, 1],
      ['ruin/o-brazier', 20, 8, 1, 1], ['ruin/o-brazier', 20, 14, 1, 1], ['ruin/o-brazier', 4, 8, 1, 1],
      ['ruin/o-brazier', 10, 17, 1, 1], ['land/o-arcade', 5, 0, 5, 1], ['land/o-arcade', 14, 0, 5, 1],
      ['land/o-relief', 3, 7, 3, 1], ['land/o-relief', 16, 18, 3, 1], ['land/o-roots', 0, 0, 3, 3],
      ['land/o-seat', 5, 4, 2, 1], ['land/o-seat', 5, 10, 2, 1],
      ['land/o-seat', 16, 15, 2, 1], ['land/o-seat', 13, 5, 2, 1], ['ruin/o-slab', 1, 6, 1, 1],
      ['ruin/o-slab', 2, 7, 1, 1], ['ruin/o-slab', 1, 8, 1, 1], ['ruin/o-slab', 9, 3, 1, 1],
      ['ruin/o-slab', 18, 6, 1, 1], ['ruin/o-slab', 23, 16, 1, 1], ['ruin/o-urn', 11, 1, 1, 1],
      ['ruin/o-urn', 5, 19, 1, 1], ['ruin/o-urn', 20, 17, 1, 1], ['ruin/t-half-a', 1, 12, 1, 1],
      ['ruin/t-half-a', 12, 2, 1, 1], ['ruin/t-half-a', 19, 19, 1, 1], ['ruin/o-fern', 4, 1, 1, 1],
      ['ruin/o-fern', 12, 16, 1, 1], ['ruin/o-fern', 2, 11, 1, 1], ['ruin/o-fern', 6, 16, 1, 1],
      ['ruin/o-fern', 11, 5, 1, 1], ['ruin/o-fern', 15, 19, 1, 1], ['ruin/o-fern', 23, 6, 1, 1],
      ['land/o-dig', 3, 17, 3, 2], ['ruin/o-tools', 6, 18, 1, 1], ['ruin/o-tools', 7, 17, 1, 1],
      ['ruin/o-relic', 4, 15, 1, 1], ['ruin/o-relic', 6, 7, 1, 1], ['ruin/o-relic', 17, 4, 1, 1],
      ['land/o-fount', 7, 13, 2, 2],
      ['ruin/cv-paint', 4, 20, 1, 1],
      ['land/o-roots', 16, 19, 3, 3],
      ['ruin/hl-mill', 20, 0, 1, 1],
      ['land/cv-handslab', 21, 11, 1, 1],
      ['land/cv-handslab', 22, 20, 1, 1],
    ],
    spots: [
      { id: 'idol', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'fire', x: 14, y: 9, stand: [14, 10], face: 'NE' },
      { id: 'relief', x: 4, y: 7, stand: [4, 6], face: 'SW' },
      { id: 'seat', x: 17, y: 15, stand: [18, 15], face: 'NW' },
      { id: 'urn', x: 11, y: 1, stand: [11, 2], face: 'NE' },
      { id: 'dig', x: 4, y: 18, stand: [4, 19], face: 'NE' },
      { id: 'fount', x: 8, y: 14, stand: [8, 15], face: 'NE' },
      { id: 'works', x: 8, y: 8, stand: [8, 7], face: 'SW' },
      { id: 'npc-1', x: 16, y: 7, stand: [17, 7], face: 'NW' },
      { id: 'npc-2', x: 14, y: 15, stand: [14, 16], face: 'NE' },
      { id: 'npc-3', x: 22, y: 14, stand: [23, 14], face: 'NW' },
      { id: 'npc-4', x: 5, y: 13, stand: [5, 14], face: 'NE' },
      { id: 'find-1', x: 22, y: 8, stand: [23, 8], face: 'NW' },
      { id: 'find-2', x: 10, y: 15, stand: [10, 16], face: 'NE' },
      { id: 'find-3', x: 11, y: 6, stand: [11, 7], face: 'NE' },
      { id: 'event-idol', x: 21, y: 11, stand: [22, 11], face: 'NW' }, // 문턱의 손자국
      { id: 'event-dig', x: 4, y: 20, stand: [4, 21], face: 'NE' }, // 손도장
      { id: 'event-seat', x: 22, y: 20, stand: [23, 20], face: 'NW' }, // 나란한 손도장
      { id: 'event-fount', x: 6, y: 16, stand: [7, 16], face: 'NW' }, // 문턱의 제비꽃
      { id: 'event-urn', x: 20, y: 0, stand: [20, 1], face: 'NE' }, // 돌절구
      { id: 'event-fire', x: 10, y: 17, stand: [11, 17], face: 'NW' }, // 횃불
    ],
  },
  lm_cloister: {
    name: '물이 흐르는 중정',
    size: [19, 17],
    look: 'mossstone',
    steps: [
      { x: 3, y: 2, to: 'lm_oldtemple', label: '옛 신전', stand: [22, 4] },
      { x: 15, y: 2, to: 'lm_relics', label: '발굴 작업실', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [14, 2, 15, 4], up: 'y-' },
    ],
    zones: [
      [3, 4, 14, 12, 'flood'], [6, 6, 12, 10, 'marble'], [1, 7, 17, 9, 'marble'],
      [4, 3, 15, 13, 'waterlight'], [6, 0, 14, 8, 'sun'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'arch', 1, 5], ['right', 'pillar', 7],
      ['right', 'arch', 8, 4], ['right', 'pillar', 13], ['right', 'arch', 14, 4],
      ['left', 'arch', 1, 4], ['left', 'pillar', 6], ['left', 'arch', 7, 4],
      ['left', 'pillar', 12], ['left', 'arch', 13, 3], ['frontLeft', 'arch', 1, 4],
      ['frontLeft', 'pillar', 6], ['frontLeft', 'arch', 7, 5], ['frontLeft', 'pillar', 13],
      ['frontLeft', 'arch', 14, 4], ['frontRight', 'pillar', 1], ['frontRight', 'arch', 2, 4],
      ['frontRight', 'pillar', 7], ['frontRight', 'arch', 8, 5], ['frontRight', 'pillar', 14],
    ],
    props: [
      ['land/o-fount', 8, 7, 2, 2], ['land/o-arcade', 5, 1, 5, 1], ['land/o-arcade-x', 0, 4, 1, 4],
      ['ruin/o-fern', 2, 6, 1, 1], ['ruin/o-fern', 5, 4, 1, 1], ['ruin/o-fern', 6, 12, 1, 1],
      ['ruin/o-fern', 11, 14, 1, 1], ['ruin/o-fern', 14, 9, 1, 1], ['ruin/o-fern', 15, 5, 1, 1],
      ['ruin/o-urn', 6, 8, 1, 1],
      ['ruin/o-urn', 15, 6, 1, 1], ['land/o-seat', 8, 12, 2, 1], ['land/o-seat', 12, 4, 2, 1],
      ['ruin/f-lotus', 5, 6, 1, 1], ['ruin/f-lotus', 12, 10, 1, 1], ['ruin/f-lotus', 10, 4, 1, 1],
      ['ruin/o-slab', 2, 9, 1, 1], ['ruin/o-slab', 13, 3, 1, 1], ['ruin/o-slab', 10, 13, 1, 1],
      ['ruin/o-brazier', 4, 10, 1, 1], ['ruin/o-brazier', 13, 6, 1, 1],
      ['land/o-relief', 9, 10, 3, 1],
      ['land/cv-handslab', 8, 5, 1, 1],
      ['land/o-roots', 16, 8, 3, 3],
      ['land/o-roots', 8, 14, 3, 3],
    ],
    spots: [
      { id: 'spring', x: 8, y: 8, stand: [8, 9], face: 'NE' },
      { id: 'vessel', x: 6, y: 8, stand: [6, 9], face: 'NE' },
      { id: 'stonebench', x: 12, y: 4, stand: [12, 5], face: 'NE' },
      { id: 'lotus', x: 12, y: 10, stand: [12, 11], face: 'NE' },
      { id: 'event-lotus', x: 11, y: 10, stand: [11, 11], face: 'NE' }, // 움직이는 벽화
      { id: 'event-spring', x: 8, y: 5, stand: [8, 6], face: 'NE' }, // 햇빛 받은 손
    ],
  },
  lm_relics: {
    name: '발굴 작업실',
    size: [18, 14],
    look: 'stone',
    steps: [
      { x: 3, y: 2, to: 'lm_cloister', label: '물이 흐르는 중정', stand: [15, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 17, 13, 'concrete'], [4, 4, 13, 9, 'walnut'], [11, 1, 16, 4, 'green_rug'],
      [4, 0, 9, 4, 'sun'],
    ],
    walls: [
      ['right', 'post', 1], ['right', 'lamp', 3], ['right', 'shelf', 5, 3],
      ['right', 'post', 9], ['right', 'map', 11, 3], ['right', 'post', 15],
      ['right', 'lamp', 17], ['left', 'lamp', 2], ['left', 'shelf', 5, 3],
      ['left', 'post', 9], ['left', 'window', 10, 3], ['frontLeft', 'shelf', 1, 3],
      ['frontLeft', 'post', 5], ['frontLeft', 'lamp', 8], ['frontLeft', 'window', 10, 3],
      ['frontLeft', 'post', 14], ['frontRight', 'post', 1], ['frontRight', 'map', 3, 3],
      ['frontRight', 'post', 7], ['frontRight', 'lamp', 10], ['frontRight', 'post', 13],
    ],
    props: [
      ['land/o-dig', 7, 6, 3, 2], ['land/o-dig', 2, 9, 3, 2], ['ruin/o-tools', 10, 6, 1, 1],
      ['ruin/o-tools', 12, 4, 1, 1], ['ruin/o-tools', 4, 11, 1, 1], ['ruin/o-relic', 8, 9, 1, 1],
      ['ruin/o-relic', 14, 2, 1, 1], ['ruin/o-relic', 3, 8, 1, 1], ['ruin/o-urn', 1, 5, 1, 1],
      ['ruin/o-urn', 12, 7, 1, 1], ['ruin/o-urn', 5, 2, 1, 1], ['ruin/o-slab', 11, 9, 1, 1],
      ['ruin/o-slab', 12, 10, 1, 1], ['ruin/o-slab', 13, 9, 1, 1], ['ruin/o-slab', 5, 6, 1, 1],
      ['ruin/bv-crate', 1, 1, 1, 1], ['ruin/bv-crate', 2, 1, 1, 1], ['ruin/bv-crate', 5, 11, 1, 1],
      ['ruin/bv-crate', 6, 11, 1, 1], ['ruin/bv-crate', 6, 12, 1, 1], ['ruin/bv-crate', 15, 11, 1, 1],
      ['ruin/bv-tools', 13, 11, 1, 1], ['land/y-desk', 7, 2, 2, 1], ['ruin/o-relic', 9, 1, 1, 1],
      ['ruin/o-relic', 15, 6, 1, 1], ['ruin/y-books', 9, 3, 1, 1], ['ruin/y-books', 14, 7, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_1', 7, 3],
    ],
    spots: [
      { id: 'pit', x: 8, y: 7, stand: [8, 8], face: 'NE' },
      { id: 'brush', x: 10, y: 6, stand: [11, 6], face: 'NW' },
      { id: 'relic', x: 8, y: 9, stand: [8, 10], face: 'NE' },
      { id: 'notes', x: 8, y: 2, stand: [9, 2], face: 'NW' },
      { id: 'event-relic', x: 11, y: 9, stand: [11, 10], face: 'NE' }, // 돌판
      { id: 'event-notes', x: 5, y: 6, stand: [6, 6], face: 'NW' }, // 깨진 돌판
      { id: 'event-pit', x: 13, y: 9, stand: [13, 10], face: 'NE' }, // 떨어진 돌판
    ],
  },
} satisfies Record<string, RoomDef>;
