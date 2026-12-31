import type { RoomDef } from '../cityRooms';

export const SNOWFIELD_ROOMS = {
  lm_snowfield: {
    name: '눈 산장',
    size: [20, 16],
    windowRow: 6,
    look: 'house_blue',
    out: { at: 8, to: 'snowfield', sheet: 'city/lm-exit-snowfield' },
    steps: [
      { x: 16, y: 2, to: 'lm_ski', label: '스키 장비실', stand: [3, 3] },
    ],
    flights: [
      { area: [15, 2, 16, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 6, 6, 'navy_rug'], [7, 0, 19, 6, 'walnut'], [9, 5, 16, 11, 'soot'],
      [11, 6, 15, 10, 'ember'], [1, 10, 8, 14, 'cream_rug'], [15, 12, 19, 15, 'steel_tile'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'window', 1, 4], ['right', 'post', 5],
      ['right', 'clock', 7], ['right', 'window', 9, 4], ['right', 'post', 14],
      ['right', 'shelf', 15, 3], ['right', 'lamp', 19], ['left', 'lamp', 1],
      ['left', 'window', 2, 4], ['left', 'post', 7], ['left', 'shelf', 8, 3],
      ['left', 'post', 12], ['left', 'lamp', 14], ['frontLeft', 'window', 1, 4],
      ['frontLeft', 'lamp', 6], ['frontLeft', 'post', 8], ['frontLeft', 'window', 9, 4],
      ['frontLeft', 'shelf', 15, 3], ['frontRight', 'lamp', 1], ['frontRight', 'window', 2, 3],
      ['frontRight', 'post', 6], ['frontRight', 'post', 11], ['frontRight', 'lamp', 12],
      ['frontRight', 'window', 13, 2],
    ],
    props: [
      ['city/lm-stove', 12, 7, 3, 3], ['ruin/i-ski', 15, 1, 1, 1], ['ruin/i-ski', 16, 1, 1, 1],
      ['ruin/i-ski', 18, 13, 1, 1], ['ruin/i-lamp', 3, 0, 1, 1], ['ruin/i-lamp', 14, 13, 1, 1],
      ['ruin/i-crate', 14, 2, 1, 1], ['ruin/i-crate', 17, 2, 1, 1], ['ruin/i-crate', 14, 3, 1, 1],
      ['ruin/i-crate', 18, 14, 1, 1], ['city/rv-r-fireplace', 7, 0, 2, 1], ['city/gt-r-bags', 4, 12, 2, 1],
      ['city/gt-r-bags', 16, 14, 2, 1], ['city/lm-shelf-0', 1, 2, 2, 1], ['city/lm-shelf-0', 9, 13, 2, 1],
      ['city/ln-r-catbed', 6, 13, 1, 1], ['city/gt-r-bench', 11, 12, 3, 1], ['city/gt-r-bench', 2, 8, 3, 1],
      ['city/sc-r-shoes', 12, 2, 2, 1], ['city/sc-r-shoes', 2, 10, 2, 1],
      ['city/dr-windowseat', 12, 0, 2, 1],
      ['city/dr-glass-x', 0, 14, 1, 2],
      ['land/dr-hearth', 9, 14, 2, 1],
      ['land/i-seat', 12, 14, 2, 1],
      ['ruin/hl-scrolls', 4, 15, 1, 1],
      ['city/dr-glass', 0, 0, 2, 1],
      ['ruin/i-rabbit', 6, 15, 1, 1],
      ['land/u-heap', 18, 10, 2, 2],
    ],
    furniture: [
      ['rd_armchair_2', 2, 4], ['rd_armchair_2', 5, 4], ['rd_armchair_2', 10, 7],
      ['rd_table_coffee_1', 3, 4], ['rd_firewood_1', 6, 1], ['rd_firewood_1', 10, 10],
      ['rd_firewood_1', 11, 10], ['rd_bed_double_white_1', 1, 12],
    ],
    spots: [
      { id: 'stove', x: 13, y: 9, stand: [13, 10], face: 'NE' },
      { id: 'ski', x: 15, y: 1, stand: [15, 0], face: 'SW' },
      { id: 'fire', x: 8, y: 0, stand: [9, 0], face: 'NW' },
      { id: 'bags', x: 4, y: 12, stand: [4, 13], face: 'NE' },
      { id: 'cushion', x: 6, y: 13, stand: [6, 14], face: 'NE' },
      { id: 'bench', x: 12, y: 12, stand: [12, 13], face: 'NE' },
      { id: 'logs', x: 10, y: 10, stand: [10, 11], face: 'NE' },
      { id: 'works', x: 5, y: 6, stand: [4, 6], face: 'SE' },
      { id: 'npc-1', x: 7, y: 5, stand: [6, 5], face: 'SE' },
      { id: 'npc-2', x: 8, y: 11, stand: [8, 12], face: 'NE' },
      { id: 'npc-3', x: 16, y: 11, stand: [16, 12], face: 'NE' },
      { id: 'npc-4', x: 4, y: 10, stand: [5, 10], face: 'NW' },
      { id: 'find-1', x: 16, y: 6, stand: [16, 7], face: 'NE' },
      { id: 'find-2', x: 7, y: 11, stand: [7, 12], face: 'NE' },
      { id: 'find-3', x: 9, y: 4, stand: [9, 5], face: 'NE' },
      { id: 'event-stove', x: 13, y: 0, stand: [13, 1], face: 'NE' }, // 설경
      { id: 'event-ski', x: 1, y: 0, stand: [1, 1], face: 'NE' }, // 성에꽃
      { id: 'event-cushion', x: 0, y: 14, stand: [1, 14], face: 'NW' }, // 달빛 눈밭
      { id: 'event-logs', x: 10, y: 14, stand: [10, 15], face: 'NE' }, // 벽난로 위 금화 한 닢
      { id: 'event-bench', x: 13, y: 14, stand: [13, 15], face: 'NE' }, // 썰매 뒷자리
      { id: 'event-bags', x: 4, y: 15, stand: [5, 15], face: 'NW' }, // 사냥꾼의 쪽지
      { id: 'event-npc-2', x: 6, y: 15, stand: [7, 15], face: 'NW' }, // 눈 묻은 토끼
      { id: 'event-npc-3', x: 18, y: 11, stand: [18, 12], face: 'NE' }, // 문 앞 눈더미
    ],
  },
  lm_ski: {
    name: '스키 장비실',
    size: [16, 13],
    windowRow: 6,
    look: 'attic',
    steps: [
      { x: 3, y: 2, to: 'lm_snowfield', label: '눈 산장', stand: [16, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 14, 5, 'stage'], [4, 6, 11, 10, 'blue_rug'], [12, 7, 15, 12, 'steel_tile'],
      [5, 0, 10, 6, 'sun'],
    ],
    walls: [
      ['right', 'post', 0], ['right', 'shelf', 1, 3], ['right', 'lamp', 4],
      ['right', 'window', 6, 4], ['right', 'post', 11], ['right', 'clock', 13],
      ['left', 'post', 1], ['left', 'lamp', 3], ['left', 'shelf', 4, 3],
      ['left', 'post', 8], ['left', 'window', 9, 3], ['frontLeft', 'lamp', 1],
      ['frontLeft', 'post', 3], ['frontLeft', 'window', 4, 4], ['frontLeft', 'post', 9],
      ['frontLeft', 'shelf', 10, 4], ['frontRight', 'post', 0], ['frontRight', 'lamp', 2],
      ['frontRight', 'window', 4, 3], ['frontRight', 'shelf', 8, 3],
    ],
    props: [
      ['ruin/i-ski', 6, 2, 1, 1], ['ruin/i-ski', 7, 2, 1, 1], ['ruin/i-ski', 8, 2, 1, 1],
      ['ruin/i-ski', 12, 3, 1, 1], ['ruin/i-ski', 13, 3, 1, 1], ['ruin/i-ski', 2, 7, 1, 1],
      ['ruin/i-crate', 11, 1, 1, 1], ['ruin/i-crate', 11, 2, 1, 1], ['ruin/i-crate', 13, 10, 1, 1],
      ['ruin/i-crate', 14, 10, 1, 1], ['ruin/i-crate', 14, 9, 1, 1], ['ruin/i-stove', 3, 10, 1, 1],
      ['land/i-seat', 7, 7, 2, 1], ['city/sc-r-shoes', 5, 4, 2, 1], ['city/sc-r-shoes', 10, 4, 2, 1],
      ['city/gt-r-bags', 2, 9, 2, 1], ['city/gt-r-bags', 10, 10, 2, 1], ['city/gt-r-bench', 6, 10, 3, 1],
      ['city/gt-r-bench', 12, 6, 3, 1], ['city/sc-r-broom', 1, 6, 1, 1],
      ['city/lm-sledge', 12, 0, 3, 3],
      ['ruin/dr-towels', 0, 10, 1, 1],
      ['ruin/va-boots', 0, 3, 1, 1],
      ['ruin/i-spike', 0, 2, 1, 1],
    ],
    spots: [
      { id: 'pair', x: 7, y: 2, stand: [7, 3], face: 'NE' },
      { id: 'heater', x: 3, y: 10, stand: [3, 11], face: 'NE' },
      { id: 'sled', x: 8, y: 7, stand: [9, 7], face: 'NW' },
      { id: 'boots', x: 5, y: 4, stand: [5, 5], face: 'NE' },
      { id: 'broom', x: 1, y: 6, stand: [1, 7], face: 'NE' },
      { id: 'event-broom', x: 0, y: 2, stand: [0, 1], face: 'SW' }, // 지붕의 고드름
      { id: 'event-pair', x: 14, y: 2, stand: [14, 3], face: 'NE' }, // 썰매
      { id: 'event-boots', x: 0, y: 3, stand: [1, 3], face: 'NW' }, // 장화
      { id: 'event-heater', x: 0, y: 10, stand: [0, 11], face: 'NE' }, // 털장갑
    ],
  },
} satisfies Record<string, RoomDef>;
