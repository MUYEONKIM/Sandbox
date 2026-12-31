import type { RoomDef } from '../cityRooms';

export const BACKHILL_ROOMS = {
  lm_backhill: {
    name: '뒷산 오두막',
    size: [20, 16],
    windowRow: 9,
    look: 'attic',
    out: { at: 8, to: 'backhill', sheet: 'city/lm-exit-backhill' },
    steps: [
      { x: 16, y: 2, to: 'lm_herbs', label: '약초 다락', stand: [3, 3] },
    ],
    flights: [
      { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [9, 6, 17, 12, 'green_rug'], [1, 1, 8, 6, 'brick_floor'], [0, 10, 8, 15, 'stage'],
      [11, 0, 19, 5, 'honey'], [10, 0, 15, 6, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'shelf', 1, 3], ['right', 'post', 4],
      ['right', 'lamp', 6], ['right', 'post', 8], ['right', 'window', 9, 4],
      ['right', 'post', 14], ['right', 'frame', 15, 3], ['right', 'post', 19],
      ['left', 'window', 1, 3], ['left', 'lamp', 5], ['left', 'post', 7],
      ['left', 'shelf', 8, 3], ['left', 'lamp', 13], ['frontLeft', 'post', 1],
      ['frontLeft', 'frame', 2, 3], ['frontLeft', 'lamp', 6], ['frontLeft', 'window', 7, 4],
      ['frontLeft', 'post', 12], ['frontLeft', 'shelf', 14, 3], ['frontRight', 'lamp', 1],
      ['frontRight', 'window', 2, 3], ['frontRight', 'post', 6], ['frontRight', 'post', 11],
      ['frontRight', 'shelf', 12, 3],
    ],
    props: [
      ['city/lm-botany', 11, 7, 3, 3], ['kroom/table-a', 2, 5, 2, 2], ['kroom/range', 1, 0, 3, 1],
      ['kroom/shelf', 5, 0, 2, 1], ['kroom/shelf', 7, 0, 2, 1], ['kroom/shelf', 1, 9, 2, 1],
      ['kroom/barrel', 0, 4, 1, 1], ['kroom/barrel', 0, 5, 1, 1], ['kroom/crates', 1, 8, 1, 1],
      ['kroom/crates', 2, 8, 1, 1], ['kroom/crates', 2, 10, 1, 1], ['kroom/crates', 18, 12, 1, 1],
      ['kroom/bread', 5, 1, 1, 1], ['city/ln-r-desk', 12, 0, 2, 1], ['city/dr-hearth', 8, 1, 2, 1],
      ['ruin/b-basket', 15, 13, 1, 1], ['ruin/b-basket', 7, 2, 1, 1], ['ruin/b-basket', 1, 14, 1, 1],
      ['city/sc-r-plant', 1, 7, 1, 1], ['city/sc-r-plant', 16, 1, 1, 1], ['city/sc-r-plant', 17, 13, 1, 1],
      ['city/ln-r-bookpile', 14, 1, 1, 1], ['city/ln-r-bookpile', 4, 12, 1, 1], ['city/lm-shelf-2', 6, 14, 2, 1],
      ['city/lm-shelf-2', 8, 14, 2, 1],
      ['city/dr-windowseat', 16, 0, 2, 1],
      ['city/fr-fence', 14, 15, 2, 1],
      ['ruin/ab-blanket', 0, 2, 2, 1],
      ['ruin/f-puff', 11, 14, 1, 1],
      ['city/ln-gatewall-x', 16, 7, 1, 2],
      ['ruin/ab-blanket', 2, 15, 2, 1],
      ['ruin/fm-sign', 5, 5, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_1', 2, 4], ['rd_chair_wood_1', 3, 4], ['rd_chair_wood_1', 11, 6],
      ['rd_chair_wood_3', 2, 7], ['rd_chair_wood_3', 13, 2], ['rd_chair_wood_3', 12, 10],
      ['rd_bed_double_oak_1', 1, 11], ['rd_firewood_1', 10, 1], ['rd_firewood_1', 11, 1],
    ],
    spots: [
      { id: 'herbs', x: 13, y: 8, stand: [14, 8], face: 'NW' },
      { id: 'meal', x: 3, y: 6, stand: [4, 6], face: 'NW' },
      { id: 'range', x: 2, y: 0, stand: [2, 1], face: 'NE' },
      { id: 'bread', x: 5, y: 1, stand: [5, 2], face: 'NE' },
      { id: 'desk', x: 13, y: 0, stand: [14, 0], face: 'NW' },
      { id: 'fireplace', x: 8, y: 1, stand: [8, 2], face: 'NE' },
      { id: 'bin', x: 15, y: 13, stand: [15, 14], face: 'NE' },
      { id: 'works', x: 6, y: 6, stand: [6, 5], face: 'SW' },
      { id: 'npc-1', x: 13, y: 3, stand: [13, 4], face: 'NE' },
      { id: 'npc-2', x: 10, y: 11, stand: [10, 12], face: 'NE' },
      { id: 'npc-3', x: 16, y: 11, stand: [17, 11], face: 'NW' },
      { id: 'npc-4', x: 4, y: 10, stand: [4, 11], face: 'NE' },
      { id: 'find-1', x: 15, y: 6, stand: [15, 7], face: 'NE' },
      { id: 'find-2', x: 8, y: 12, stand: [8, 11], face: 'SW' },
      { id: 'find-3', x: 9, y: 4, stand: [9, 5], face: 'NE' },
      { id: 'event-herbs', x: 16, y: 0, stand: [15, 0], face: 'SE' }, // 목초지
      { id: 'event-meal', x: 3, y: 15, stand: [4, 15], face: 'NW' }, // 담요
      { id: 'event-bin', x: 15, y: 15, stand: [16, 15], face: 'NW' }, // 울타리
      { id: 'event-range', x: 1, y: 2, stand: [2, 2], face: 'NW' }, // 한 담요
      { id: 'event-bread', x: 5, y: 5, stand: [5, 6], face: 'NE' }, // 문 옆 문패
      { id: 'event-npc-2', x: 11, y: 14, stand: [12, 14], face: 'NW' }, // 굴러온 양털
      { id: 'event-npc-3', x: 16, y: 8, stand: [17, 8], face: 'NW' }, // 풀린 빗장
    ],
  },
  lm_herbs: {
    name: '약초 다락',
    size: [16, 13],
    windowRow: 9,
    look: 'attic',
    steps: [
      { x: 3, y: 2, to: 'lm_backhill', label: '뒷산 오두막', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 13, 10, 'dais'], [4, 4, 10, 9, 'straw'], [5, 0, 11, 6, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'shelf', 1, 3], ['right', 'post', 4],
      ['right', 'window', 5, 4], ['right', 'lamp', 10], ['right', 'post', 12],
      ['right', 'shelf', 13, 2], ['left', 'post', 1], ['left', 'lamp', 4],
      ['left', 'window', 5, 3], ['left', 'post', 9], ['left', 'shelf', 10, 2],
      ['frontLeft', 'shelf', 0, 3], ['frontLeft', 'post', 4], ['frontLeft', 'window', 5, 4],
      ['frontLeft', 'post', 10], ['frontLeft', 'lamp', 12], ['frontLeft', 'post', 14],
      ['frontRight', 'lamp', 1], ['frontRight', 'shelf', 3, 3], ['frontRight', 'post', 7],
      ['frontRight', 'window', 8, 3],
    ],
    props: [
      ['city/mk-r-dry', 7, 5, 2, 1], ['city/mk-r-dry', 11, 1, 2, 1], ['city/mk-r-garlic', 6, 1, 2, 1],
      ['city/mk-r-garlic', 12, 8, 2, 1], ['city/mk-r-spice', 6, 8, 2, 1], ['kroom/shelf', 9, 1, 2, 1],
      ['kroom/shelf', 1, 6, 2, 1], ['kroom/shelf', 1, 9, 2, 1], ['kroom/prep', 10, 7, 2, 1],
      ['city/sc-r-plant', 1, 1, 1, 1], ['city/sc-r-plant', 4, 8, 1, 1], ['city/sc-r-plant', 13, 10, 1, 1],
      ['ruin/b-basket', 5, 5, 1, 1], ['ruin/b-basket', 3, 10, 1, 1], ['ruin/b-basket', 12, 3, 1, 1],
      ['kroom/crates', 10, 10, 1, 1], ['kroom/crates', 11, 10, 1, 1], ['kroom/crates', 11, 11, 1, 1],
      ['kroom/crates', 13, 5, 1, 1],
      ['city/fr-fence', 8, 7, 2, 1],
      ['city/dr-bell', 5, 1, 1, 1],
      ['city/sc-r-horse', 7, 12, 1, 1],
      ['ruin/dr-oillamp', 1, 12, 1, 1],
      ['ruin/fm-hayroll', 1, 3, 1, 1],
    ],
    furniture: [
      ['rd_stool_round', 8, 8], ['rd_stool_round', 10, 6],
    ],
    spots: [
      { id: 'drying', x: 7, y: 5, stand: [7, 6], face: 'NE' },
      { id: 'garlic', x: 6, y: 1, stand: [6, 2], face: 'NE' },
      { id: 'spice', x: 6, y: 8, stand: [6, 9], face: 'NE' },
      { id: 'mortar', x: 10, y: 7, stand: [10, 8], face: 'NE' },
      { id: 'harvest', x: 5, y: 5, stand: [5, 6], face: 'NE' },
      { id: 'event-mortar', x: 9, y: 7, stand: [9, 8], face: 'NE' }, // 양 몰이
      { id: 'event-harvest', x: 1, y: 3, stand: [2, 3], face: 'NW' }, // 새끼 양의 첫걸음
      { id: 'event-garlic', x: 5, y: 1, stand: [5, 2], face: 'NE' }, // 방울
      { id: 'event-drying', x: 7, y: 12, stand: [8, 12], face: 'NW' }, // 이슬 맺힌 발굽
      { id: 'event-spice', x: 1, y: 12, stand: [2, 12], face: 'NW' }, // 등잔의 풀벌레
    ],
  },
} satisfies Record<string, RoomDef>;
