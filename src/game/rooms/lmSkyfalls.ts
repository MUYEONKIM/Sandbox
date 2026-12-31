import type { RoomDef } from '../cityRooms';

export const SKYFALLS_ROOMS = {
  lm_skyfalls: {
    name: '흰 신전',
    size: [26, 22],
    look: 'cloudstone',
    out: { at: 11, to: 'skyfalls', sheet: 'city/lm-exit-skyfalls' },
    steps: [
      { x: 22, y: 3, to: 'lm_pool', label: '구름 못', stand: [3, 3] },
    ],
    flights: [
      { area: [21, 3, 22, 5], up: 'y-' },
    ],
    zones: [
      [1, 1, 24, 20, 'marble'], [11, 5, 22, 16, 'compass'], [2, 3, 6, 8, 'flood'],
      [2, 13, 6, 18, 'flood'], [12, 0, 21, 7, 'screen_glow'], [0, 2, 9, 9, 'waterlight'],
      [1, 12, 9, 20, 'waterlight'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'arch', 1, 5], ['right', 'pillar', 7],
      ['right', 'arch', 8, 4], ['right', 'pillar', 13], ['right', 'arch', 14, 5],
      ['right', 'pillar', 20], ['right', 'arch', 21, 4], ['right', 'pillar', 26],
      ['left', 'pillar', 0], ['left', 'arch', 1, 5], ['left', 'pillar', 7],
      ['left', 'arch', 8, 5], ['left', 'pillar', 14], ['left', 'arch', 15, 6],
      ['left', 'pillar', 22], ['frontLeft', 'pillar', 0], ['frontLeft', 'arch', 1, 6],
      ['frontLeft', 'pillar', 8], ['frontLeft', 'arch', 9, 4], ['frontLeft', 'pillar', 14],
      ['frontLeft', 'arch', 15, 5], ['frontLeft', 'pillar', 21], ['frontLeft', 'arch', 22, 3],
      ['frontLeft', 'pillar', 26], ['frontRight', 'pillar', 0], ['frontRight', 'arch', 1, 5],
      ['frontRight', 'pillar', 7], ['frontRight', 'lamp', 8], ['frontRight', 'pillar', 14],
      ['frontRight', 'arch', 15, 5], ['frontRight', 'pillar', 21],
    ],
    props: [
      ['land/f-fountain', 16, 10, 3, 3], ['land/f-bell', 4, 10, 2, 2], ['land/f-seat', 8, 6, 2, 1],
      ['land/f-seat', 8, 15, 2, 1], ['land/f-seat', 14, 3, 2, 1], ['land/f-seat', 16, 17, 2, 1],
      ['land/f-seat', 22, 16, 2, 1], ['ruin/f-vase', 1, 2, 1, 1], ['ruin/f-vase', 7, 2, 1, 1],
      ['ruin/f-vase', 3, 19, 1, 1], ['ruin/f-vase', 12, 18, 1, 1], ['ruin/f-vase', 23, 15, 1, 1],
      ['ruin/f-lamp', 12, 7, 1, 1], ['ruin/f-lamp', 12, 14, 1, 1], ['ruin/f-lamp', 19, 6, 1, 1],
      ['ruin/f-lamp', 20, 15, 1, 1], ['ruin/f-lamp', 8, 11, 1, 1], ['ruin/f-drop', 2, 4, 1, 1],
      ['ruin/f-drop', 6, 7, 1, 1], ['ruin/f-drop', 5, 15, 1, 1], ['ruin/f-drop', 15, 15, 1, 1],
      ['ruin/f-lotus', 3, 5, 1, 1], ['ruin/f-lotus', 5, 7, 1, 1], ['ruin/f-lotus', 3, 16, 1, 1],
      ['ruin/f-lotus', 6, 14, 1, 1], ['ruin/f-lotus', 18, 8, 1, 1], ['ruin/f-chime', 11, 2, 1, 1],
      ['ruin/f-chime', 21, 18, 1, 1], ['ruin/f-bloom', 3, 10, 1, 1], ['ruin/f-bloom', 8, 3, 1, 1],
      ['ruin/f-bloom', 10, 16, 1, 1], ['ruin/f-bloom', 16, 6, 1, 1], ['ruin/f-bloom', 21, 8, 1, 1],
      ['ruin/f-prism', 18, 4, 1, 1], ['ruin/f-prism', 13, 13, 1, 1], ['ruin/f-prism', 7, 19, 1, 1],
      ['land/f-arbor', 3, 0, 4, 2], ['land/f-wisteria', 1, 12, 3, 3],
      ['ruin/f-bath', 22, 12, 1, 1],
      ['city/sc-r-umbrella', 17, 20, 1, 1],
    ],
    spots: [
      { id: 'fountain', x: 17, y: 12, stand: [17, 13], face: 'NE' },
      { id: 'bell', x: 5, y: 11, stand: [5, 12], face: 'NE' },
      { id: 'seat', x: 17, y: 17, stand: [18, 17], face: 'NW' },
      { id: 'lotus', x: 3, y: 5, stand: [3, 6], face: 'NE' },
      { id: 'chime', x: 11, y: 2, stand: [11, 3], face: 'NE' },
      { id: 'prism', x: 18, y: 4, stand: [19, 4], face: 'NW' },
      { id: 'works', x: 9, y: 9, stand: [9, 8], face: 'SW' },
      { id: 'npc-1', x: 13, y: 10, stand: [13, 11], face: 'NE' },
      { id: 'npc-2', x: 13, y: 16, stand: [13, 17], face: 'NE' },
      { id: 'npc-3', x: 21, y: 13, stand: [21, 14], face: 'NE' },
      { id: 'npc-4', x: 5, y: 13, stand: [5, 14], face: 'NE' },
      { id: 'find-1', x: 20, y: 8, stand: [20, 9], face: 'NE' },
      { id: 'find-2', x: 11, y: 16, stand: [11, 17], face: 'NE' },
      { id: 'find-3', x: 11, y: 5, stand: [12, 5], face: 'NW' },
      { id: 'event-npc-3', x: 22, y: 12, stand: [23, 12], face: 'NW' }, // 넘친 수반
      { id: 'event-lotus', x: 1, y: 2, stand: [1, 3], face: 'NE' }, // 꽃병
      { id: 'event-bell', x: 7, y: 19, stand: [7, 20], face: 'NE' }, // 흰 돌의 끝
      { id: 'event-chime', x: 7, y: 2, stand: [7, 3], face: 'NE' }, // 꽃병 밑 종이
      { id: 'event-seat', x: 17, y: 20, stand: [18, 20], face: 'NW' }, // 폭포 아래 우산
    ],
  },
  lm_pool: {
    name: '구름 못',
    size: [18, 16],
    look: 'cloudstone',
    steps: [
      { x: 3, y: 2, to: 'lm_skyfalls', label: '흰 신전', stand: [22, 4] },
      { x: 14, y: 2, to: 'lm_wind', label: '하늘 종각', stand: [3, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' }, { area: [13, 2, 14, 4], up: 'y-' },
    ],
    zones: [
      [1, 2, 16, 13, 'flood'], [1, 6, 16, 9, 'marble'], [7, 2, 10, 13, 'marble'],
      [5, 4, 12, 11, 'star'], [1, 3, 16, 14, 'waterlight'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'arch', 1, 5], ['right', 'pillar', 7],
      ['right', 'arch', 8, 4], ['right', 'pillar', 13], ['right', 'arch', 14, 3],
      ['left', 'pillar', 0], ['left', 'arch', 1, 6], ['left', 'pillar', 8],
      ['left', 'arch', 9, 6], ['frontLeft', 'pillar', 1], ['frontLeft', 'arch', 2, 5],
      ['frontLeft', 'pillar', 8], ['frontLeft', 'arch', 9, 5], ['frontLeft', 'pillar', 15],
      ['frontRight', 'arch', 1, 6], ['frontRight', 'pillar', 8], ['frontRight', 'arch', 9, 6],
    ],
    props: [
      ['land/f-arbor', 7, 5, 4, 2], ['land/f-wisteria', 2, 11, 3, 3], ['land/f-seat', 4, 7, 2, 1],
      ['land/f-seat', 12, 8, 2, 1], ['ruin/f-lotus', 5, 4, 1, 1], ['ruin/f-lotus', 3, 9, 1, 1],
      ['ruin/f-lotus', 6, 11, 1, 1], ['ruin/f-lotus', 12, 4, 1, 1], ['ruin/f-lotus', 14, 10, 1, 1],
      ['ruin/f-prism', 8, 8, 1, 1], ['ruin/f-drop', 4, 5, 1, 1], ['ruin/f-drop', 10, 11, 1, 1],
      ['ruin/f-drop', 12, 3, 1, 1], ['ruin/f-drop', 15, 5, 1, 1], ['ruin/f-lamp', 7, 10, 1, 1],
      ['ruin/f-lamp', 10, 10, 1, 1], ['ruin/f-vase', 8, 1, 1, 1], ['ruin/f-vase', 9, 14, 1, 1],
      ['ruin/f-bloom', 3, 6, 1, 1], ['ruin/f-bloom', 11, 6, 1, 1], ['ruin/f-bloom', 13, 12, 1, 1],
      ['ruin/f-rose', 8, 10, 1, 1],
      ['ruin/f-float', 0, 3, 1, 1],
      ['ruin/f-bath', 10, 0, 1, 1],
    ],
    spots: [
      { id: 'arch', x: 8, y: 6, stand: [8, 7], face: 'NE' },
      { id: 'sit', x: 13, y: 8, stand: [14, 8], face: 'NW' },
      { id: 'lily', x: 12, y: 4, stand: [12, 5], face: 'NE' },
      { id: 'light', x: 8, y: 8, stand: [8, 9], face: 'NE' },
      { id: 'event-lily', x: 10, y: 0, stand: [10, 1], face: 'NE' }, // 수반
      { id: 'event-light', x: 8, y: 10, stand: [8, 11], face: 'NE' }, // 푸른 장미 그림자
      { id: 'event-arch', x: 0, y: 3, stand: [1, 3], face: 'NW' }, // 폭포
    ],
  },
  lm_wind: {
    name: '하늘 종각',
    size: [17, 14],
    look: 'cloudstone',
    steps: [
      { x: 3, y: 2, to: 'lm_pool', label: '구름 못', stand: [14, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 15, 12, 'marble'], [5, 3, 11, 10, 'blue_rug'], [5, 0, 13, 6, 'screen_glow'],
    ],
    walls: [
      ['right', 'pillar', 0], ['right', 'arch', 1, 6], ['right', 'pillar', 8],
      ['right', 'arch', 9, 7], ['left', 'arch', 1, 5], ['left', 'pillar', 7],
      ['left', 'arch', 8, 5], ['frontLeft', 'arch', 1, 7], ['frontLeft', 'pillar', 9],
      ['frontLeft', 'arch', 10, 6], ['frontRight', 'arch', 1, 5], ['frontRight', 'pillar', 7],
      ['frontRight', 'arch', 8, 5],
    ],
    props: [
      ['land/f-bell', 7, 6, 2, 2], ['ruin/f-chime', 3, 7, 1, 1], ['ruin/f-chime', 12, 5, 1, 1],
      ['ruin/f-chime', 10, 10, 1, 1], ['ruin/f-lamp', 5, 4, 1, 1], ['ruin/f-lamp', 11, 8, 1, 1],
      ['ruin/f-bloom', 6, 2, 1, 1], ['ruin/f-bloom', 12, 10, 1, 1], ['ruin/f-bloom', 2, 9, 1, 1],
      ['land/f-seat', 6, 11, 2, 1], ['land/f-seat', 14, 6, 2, 1], ['ruin/f-prism', 9, 3, 1, 1],
      ['ruin/f-vase', 2, 11, 1, 1], ['ruin/f-vase', 13, 2, 1, 1], ['ruin/f-drop', 4, 6, 1, 1],
      ['ruin/f-drop', 8, 10, 1, 1], ['ruin/f-drop', 11, 4, 1, 1],
      ['city/fc-w-curtain', 4, 0, 2, 1],
      ['land/f-arbor', 4, 9, 4, 2],
      ['ruin/f-lotus', 9, 1, 1, 1],
      ['ruin/f-lotus', 16, 0, 1, 1],
    ],
    spots: [
      { id: 'greatbell', x: 7, y: 7, stand: [7, 8], face: 'NE' },
      { id: 'wind', x: 3, y: 7, stand: [3, 8], face: 'NE' },
      { id: 'bench', x: 15, y: 6, stand: [16, 6], face: 'NW' },
      { id: 'glass', x: 9, y: 3, stand: [9, 4], face: 'NE' },
      { id: 'event-wind', x: 4, y: 0, stand: [4, 1], face: 'NE' }, // 휘장
      { id: 'event-greatbell', x: 7, y: 9, stand: [8, 9], face: 'NW' }, // 흰 비둘기
      { id: 'event-glass', x: 9, y: 1, stand: [9, 2], face: 'NE' }, // 물 위 정원
      { id: 'event-bench', x: 16, y: 0, stand: [16, 1], face: 'NE' }, // 떠오른 꽃잎
    ],
  },
} satisfies Record<string, RoomDef>;
