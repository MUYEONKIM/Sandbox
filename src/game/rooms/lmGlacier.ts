import type { RoomDef } from '../cityRooms';

export const GLACIER_ROOMS = {
  lm_glacier: {
    name: '얼음 동굴',
    size: [26, 22],
    look: 'frost',
    out: { at: 11, to: 'glacier', sheet: 'city/lm-exit-glacier' },
    steps: [
      { x: 22, y: 3, to: 'lm_floe', label: '빙하 호수', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    closed: [
      [0, 0, 3, 3], [0, 4, 1, 7], [0, 13, 2, 15],
      [0, 16, 4, 21], [5, 20, 7, 21], [11, 0, 14, 1],
      [20, 0, 25, 1], [24, 2, 25, 5], [22, 18, 25, 21],
      [20, 20, 21, 21],
    ],
    zones: [
      [1, 2, 9, 9, 'drift'], [8, 14, 20, 21, 'drift'], [10, 0, 20, 5, 'flood'],
      [10, 0, 21, 9, 'waterlight'], [3, 12, 10, 16, 'flood'], [2, 11, 9, 19, 'waterlight'],
    ],
    walls: [
      ['right', 'dragon', 9], ['frontLeft', 'dragon', 8],
    ],
    props: [
      ['city/lm-frost', 16, 10, 3, 3], ['land/i-arch', 4, 1, 4, 2], ['land/i-berg', 20, 16, 3, 2],
      ['land/i-berg', 1, 10, 3, 2], ['land/i-berg-b', 5, 17, 2, 2], ['land/i-berg-b', 15, 19, 2, 2],
      ['ruin/i-shard', 2, 6, 1, 1], ['ruin/i-shard', 6, 16, 1, 1], ['ruin/i-spike', 3, 4, 1, 1],
      ['ruin/i-spike', 4, 12, 1, 1], ['ruin/i-tusk', 5, 5, 1, 1], ['land/i-core', 8, 17, 2, 1],
      ['ruin/i-crate', 4, 6, 1, 1], ['ruin/i-crate', 5, 6, 1, 1], ['ruin/i-crate', 14, 4, 1, 1],
      ['ruin/i-lamp', 3, 7, 1, 1], ['ruin/i-lamp', 6, 14, 1, 1], ['ruin/i-lamp', 15, 10, 1, 1],
      ['ruin/i-lamp', 24, 7, 1, 1], ['ruin/i-lamp', 19, 18, 1, 1], ['ruin/i-ski', 6, 6, 1, 1],
      ['ruin/ice-b', 1, 9, 1, 1], ['ruin/ice-a', 6, 19, 1, 1], ['land/i-seat', 16, 15, 2, 1],
      ['land/i-seat', 4, 8, 2, 1], ['land/i-deck', 6, 12, 3, 2],
      ['land/dr-frostblock', 9, 20, 1, 1],
      ['ruin/o-slab', 11, 4, 1, 1],
      ['land/icecave', 17, 3, 3, 3],
      ['ruin/i-lamp', 13, 11, 1, 1],
      ['ruin/i-ski', 7, 9, 1, 1],
    ],
    spots: [
      { id: 'frost', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'sample', x: 9, y: 17, stand: [10, 17], face: 'NW' },
      { id: 'crate', x: 14, y: 4, stand: [14, 5], face: 'NE' },
      { id: 'lamp', x: 15, y: 10, stand: [14, 10], face: 'SE' },
      { id: 'ski', x: 6, y: 6, stand: [7, 6], face: 'NW' },
      { id: 'seat', x: 17, y: 15, stand: [18, 15], face: 'NW' },
      { id: 'platform', x: 7, y: 12, stand: [7, 11], face: 'SW' },
      { id: 'works', x: 9, y: 8, stand: [9, 7], face: 'SW' },
      { id: 'npc-1', x: 15, y: 6, stand: [16, 6], face: 'NW' },
      { id: 'npc-2', x: 14, y: 14, stand: [14, 15], face: 'NE' },
      { id: 'npc-3', x: 21, y: 12, stand: [21, 11], face: 'SW' },
      { id: 'npc-4', x: 4, y: 14, stand: [4, 13], face: 'SW' },
      { id: 'find-1', x: 20, y: 7, stand: [20, 8], face: 'NE' },
      { id: 'find-2', x: 10, y: 15, stand: [11, 15], face: 'NW' },
      { id: 'find-3', x: 11, y: 5, stand: [11, 6], face: 'NE' },
      { id: 'event-frost', x: 19, y: 4, stand: [20, 4], face: 'NW' }, // 얼음창
      { id: 'event-sample', x: 9, y: 20, stand: [10, 20], face: 'NW' }, // 결빙석
      { id: 'event-crate', x: 11, y: 4, stand: [12, 4], face: 'NW' }, // 얼음 속의 돌판
      { id: 'event-ski', x: 7, y: 9, stand: [8, 9], face: 'NW' }, // 따뜻한 숨결
      { id: 'event-platform', x: 7, y: 13, stand: [7, 14], face: 'NE' }, // 금 간 빙판
      { id: 'event-lamp', x: 13, y: 11, stand: [13, 12], face: 'NE' }, // 초록 오로라
    ],
  },
  lm_floe: {
    name: '빙하 호수',
    size: [20, 16],
    look: 'frost',
    steps: [
      { x: 3, y: 2, to: 'lm_glacier', label: '얼음 동굴', stand: [22, 4] },
      { x: 16, y: 2, to: 'lm_camp', label: '빙벽 야영지', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [15, 2, 16, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 4], [0, 12, 3, 15], [17, 0, 19, 3],
      [17, 12, 19, 15], [8, 0, 10, 1], [9, 12, 12, 14],
    ],
    zones: [
      [1, 1, 17, 6, 'drift'], [1, 5, 18, 15, 'flood'], [1, 5, 18, 15, 'waterlight'],
      [3, 0, 10, 5, 'screen_glow'],
    ],
    props: [
      ['land/i-arch', 6, 2, 4, 2], ['land/i-berg', 12, 10, 3, 2], ['land/i-berg', 1, 8, 3, 2],
      ['land/i-berg-b', 5, 5, 2, 2], ['land/i-berg-b', 14, 6, 2, 2], ['land/i-berg-b', 7, 13, 2, 2],
      ['ruin/i-spike', 9, 4, 1, 1], ['ruin/i-spike', 11, 11, 1, 1], ['ruin/i-spike', 3, 10, 1, 1],
      ['ruin/i-shard', 2, 5, 1, 1], ['ruin/i-shard', 6, 13, 1, 1], ['ruin/i-shard', 13, 2, 1, 1],
      ['ruin/i-shard', 16, 9, 1, 1], ['ruin/i-shard', 11, 4, 1, 1], ['land/i-deck', 8, 6, 3, 2],
      ['land/i-core', 13, 4, 2, 1], ['land/i-core', 4, 11, 2, 1], ['ruin/i-lamp', 4, 5, 1, 1],
      ['ruin/i-lamp', 7, 7, 1, 1], ['ruin/i-lamp', 12, 7, 1, 1], ['ruin/i-lamp', 14, 12, 1, 1],
      ['land/i-seat', 8, 10, 2, 1], ['ruin/ice-b', 2, 10, 1, 1], ['ruin/ice-b', 5, 3, 1, 1],
      ['ruin/ice-b', 16, 5, 1, 1], ['ruin/ice-b', 13, 13, 1, 1], ['ruin/ice-b', 16, 10, 1, 1],
      ['ruin/ice-a', 7, 9, 1, 1], ['ruin/ice-a', 13, 8, 1, 1], ['ruin/ice-a', 4, 7, 1, 1],
      ['ruin/ice-a', 5, 12, 1, 1], ['ruin/ice-a', 10, 2, 1, 1], ['ruin/i-tusk', 10, 11, 1, 1],
      ['ruin/i-spike', 11, 15, 1, 1],
      ['land/i-berg-b', 18, 8, 2, 2],
    ],
    spots: [
      { id: 'bridge', x: 9, y: 7, stand: [9, 8], face: 'NE' },
      { id: 'core', x: 13, y: 4, stand: [13, 5], face: 'NE' },
      { id: 'ledge', x: 8, y: 10, stand: [8, 11], face: 'NE' },
      { id: 'tusk', x: 10, y: 11, stand: [10, 10], face: 'SW' },
      { id: 'event-core', x: 13, y: 10, stand: [13, 9], face: 'SW' }, // 빙벽
      { id: 'event-tusk', x: 11, y: 15, stand: [12, 15], face: 'NW' }, // 고드름
      { id: 'event-ledge', x: 18, y: 9, stand: [18, 10], face: 'NE' }, // 빙판
      { id: 'event-bridge', x: 10, y: 6, stand: [11, 6], face: 'NW' }, // 기포 행렬
    ],
  },
  lm_camp: {
    name: '빙벽 야영지',
    size: [18, 15],
    look: 'frost',
    steps: [
      { x: 3, y: 2, to: 'lm_floe', label: '빙하 호수', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    closed: [
      [0, 0, 1, 3], [0, 11, 3, 14], [12, 0, 17, 1],
      [15, 2, 17, 4], [16, 11, 17, 14],
    ],
    zones: [
      [1, 1, 15, 13, 'drift'], [5, 4, 12, 10, 'navy_rug'], [11, 8, 15, 12, 'steel_tile'],
      [5, 0, 13, 6, 'screen_glow'],
    ],
    props: [
      ['land/i-tent', 7, 4, 3, 3], ['city/lm-sledge', 12, 9, 3, 3], ['land/i-berg', 12, 2, 3, 2],
      ['land/i-berg', 4, 12, 3, 2], ['land/i-berg-b', 1, 6, 2, 2], ['land/i-berg-b', 8, 12, 2, 2],
      ['ruin/i-shard', 2, 9, 1, 1], ['ruin/i-shard', 6, 3, 1, 1], ['ruin/i-shard', 13, 6, 1, 1],
      ['ruin/i-shard', 15, 11, 1, 1], ['land/i-core', 4, 10, 2, 1], ['ruin/i-crate', 3, 9, 1, 1],
      ['ruin/i-crate', 1, 9, 1, 1], ['ruin/i-crate', 11, 5, 1, 1], ['ruin/i-crate', 11, 6, 1, 1],
      ['ruin/i-crate', 12, 6, 1, 1], ['ruin/i-ski', 10, 5, 1, 1], ['ruin/i-ski', 6, 5, 1, 1],
      ['ruin/i-lamp', 5, 7, 1, 1], ['ruin/i-lamp', 10, 7, 1, 1], ['ruin/i-lamp', 11, 11, 1, 1],
      ['ruin/i-lamp', 4, 3, 1, 1], ['land/i-seat', 7, 9, 2, 1], ['ruin/ice-a', 10, 12, 1, 1],
      ['ruin/ice-a', 14, 5, 1, 1], ['ruin/ice-a', 15, 7, 1, 1], ['ruin/ice-a', 4, 5, 1, 1],
      ['ruin/ice-a', 9, 1, 1, 1], ['ruin/ice-b', 12, 12, 1, 1], ['ruin/ice-b', 7, 11, 1, 1],
      ['ruin/ice-b', 0, 9, 1, 1],
      ['land/dr-gold-chest', 13, 7, 1, 1],
      ['ruin/i-spike', 6, 6, 1, 1],
    ],
    spots: [
      { id: 'tent', x: 8, y: 6, stand: [8, 7], face: 'NE' },
      { id: 'sled', x: 13, y: 9, stand: [13, 8], face: 'SW' },
      { id: 'drill', x: 5, y: 10, stand: [5, 9], face: 'SW' },
      { id: 'campseat', x: 8, y: 9, stand: [9, 9], face: 'NW' },
      { id: 'event-drill', x: 5, y: 12, stand: [5, 11], face: 'SW' }, // 얼음 조각
      { id: 'event-sled', x: 13, y: 7, stand: [14, 7], face: 'NW' }, // 얼음에 갇힌 금화
      { id: 'event-campseat', x: 7, y: 11, stand: [8, 11], face: 'NW' }, // 포개진 손
      { id: 'event-tent', x: 6, y: 6, stand: [6, 7], face: 'NE' }, // 자라는 얼음
    ],
  },
} satisfies Record<string, RoomDef>;
