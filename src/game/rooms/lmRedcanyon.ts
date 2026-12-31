import type { RoomDef } from '../cityRooms';

export const REDCANYON_ROOMS = {
  lm_redcanyon: {
    name: '벼랑 마을 집',
    size: [22, 18],
    windowRow: 2,
    look: 'clay',
    out: { at: 9, to: 'redcanyon', sheet: 'city/lm-exit-redcanyon' },
    steps: [
      { x: 18, y: 2, to: 'lm_pottery', label: '도자기 가마', stand: [3, 3] },
    ],
    flights: [
      { area: [17, 2, 18, 4], up: 'y-' },
    ],
    zones: [
      [0, 0, 8, 7, 'terra'], [10, 5, 18, 13, 'mustard_rug'], [12, 7, 16, 11, 'red_rug'],
      [0, 12, 8, 17, 'brick_floor'], [9, 0, 16, 7, 'sun'],
    ],
    walls: [
      ['right', 'shelf', 1, 3], ['right', 'lamp', 5], ['right', 'post', 7],
      ['right', 'window', 8, 4], ['right', 'post', 13], ['right', 'banner', 15],
      ['right', 'shelf', 17, 3], ['left', 'post', 1], ['left', 'window', 2, 4],
      ['left', 'banner', 8], ['left', 'lamp', 11], ['left', 'shelf', 13, 3],
      ['frontLeft', 'post', 1], ['frontLeft', 'window', 2, 3], ['frontLeft', 'banner', 7],
      ['frontLeft', 'post', 9], ['frontLeft', 'lamp', 11], ['frontLeft', 'window', 13, 4],
      ['frontLeft', 'post', 18], ['frontRight', 'lamp', 1], ['frontRight', 'window', 2, 3],
      ['frontRight', 'post', 6], ['frontRight', 'post', 12], ['frontRight', 'lamp', 14],
      ['frontRight', 'window', 15, 2],
    ],
    props: [
      ['city/lm-loom', 13, 8, 3, 3], ['ruin/c-loom', 2, 2, 1, 1], ['ruin/c-chili', 5, 2, 1, 1],
      ['ruin/c-chili', 13, 1, 1, 1], ['ruin/c-chili', 3, 14, 1, 1], ['ruin/c-pots', 1, 5, 1, 1],
      ['ruin/c-pots', 6, 12, 1, 1], ['ruin/c-pots', 12, 16, 1, 1], ['ruin/c-pots', 17, 15, 1, 1],
      ['city/mk-r-pot', 1, 0, 3, 1], ['city/mk-r-glaze', 2, 12, 2, 1], ['city/mk-r-wheel', 5, 15, 2, 1],
      ['ruin/c-crate', 0, 7, 1, 1], ['ruin/c-crate', 0, 8, 1, 1], ['ruin/c-crate', 8, 1, 1, 1],
      ['ruin/c-crate', 9, 2, 1, 1], ['ruin/c-barrel', 2, 16, 1, 1], ['ruin/c-barrel', 3, 16, 1, 1],
      ['ruin/c-barrel', 7, 13, 1, 1], ['ruin/c-barrel', 17, 5, 1, 1], ['ruin/c-agave', 19, 16, 1, 1],
      ['ruin/c-agave', 11, 2, 1, 1], ['ruin/c-agave', 1, 11, 1, 1], ['ruin/c-agave', 16, 14, 1, 1],
      ['land/c-glyph', 10, 1, 2, 1], ['land/c-seat', 3, 7, 2, 1], ['land/c-seat', 14, 13, 2, 1],
      ['land/c-seat', 10, 7, 2, 1], ['land/d-rug', 3, 5, 2, 2], ['land/d-rug', 14, 4, 2, 2],
      ['ruin/b-basket', 4, 9, 1, 1], ['ruin/b-basket', 12, 8, 1, 1], ['ruin/b-basket', 17, 10, 1, 1],
      ['city/dr-glass', 0, 12, 2, 1],
      ['land/c-pump', 11, 10, 2, 1],
      ['land/rope', 0, 2, 2, 1],
      ['city/ch-ladder', 6, 16, 1, 1],
      ['ruin/c-lantern', 11, 0, 1, 1],
      ['ruin/hl-scrolls', 13, 13, 1, 1],
      ['ruin/ct-laundry', 20, 12, 1, 1],
    ],
    spots: [
      { id: 'loom', x: 14, y: 10, stand: [14, 11], face: 'NE' },
      { id: 'weft', x: 2, y: 2, stand: [2, 3], face: 'NE' },
      { id: 'pots', x: 1, y: 5, stand: [1, 6], face: 'NE' },
      { id: 'glaze', x: 3, y: 12, stand: [4, 12], face: 'NW' },
      { id: 'wheel', x: 6, y: 15, stand: [7, 15], face: 'NW' },
      { id: 'glyph', x: 10, y: 1, stand: [10, 0], face: 'SW' },
      { id: 'rest', x: 14, y: 13, stand: [14, 14], face: 'NE' },
      { id: 'works', x: 6, y: 7, stand: [6, 6], face: 'SW' },
      { id: 'npc-1', x: 12, y: 6, stand: [12, 5], face: 'SW' },
      { id: 'npc-2', x: 12, y: 12, stand: [12, 13], face: 'NE' },
      { id: 'npc-3', x: 18, y: 12, stand: [18, 13], face: 'NE' },
      { id: 'npc-4', x: 4, y: 10, stand: [4, 11], face: 'NE' },
      { id: 'find-1', x: 17, y: 7, stand: [17, 8], face: 'NE' },
      { id: 'find-2', x: 9, y: 13, stand: [9, 14], face: 'NE' },
      { id: 'find-3', x: 10, y: 4, stand: [10, 5], face: 'NE' },
      { id: 'event-glaze', x: 1, y: 12, stand: [1, 13], face: 'NE' }, // 덧문
      { id: 'event-loom', x: 12, y: 10, stand: [12, 11], face: 'NE' }, // 도르래
      { id: 'event-weft', x: 1, y: 2, stand: [1, 3], face: 'NE' }, // 밧줄
      { id: 'event-wheel', x: 6, y: 16, stand: [7, 16], face: 'NW' }, // 줄사다리
      { id: 'event-glyph', x: 11, y: 0, stand: [12, 0], face: 'NW' }, // 창가의 등
      { id: 'event-npc-2', x: 17, y: 10, stand: [17, 11], face: 'NE' }, // 바구니 속 꽃
      { id: 'event-rest', x: 13, y: 13, stand: [13, 14], face: 'NE' }, // 건너온 편지
      { id: 'event-npc-3', x: 20, y: 12, stand: [20, 13], face: 'NE' }, // 걸린 빨래
    ],
  },
  lm_pottery: {
    name: '도자기 가마',
    size: [17, 14],
    windowRow: 2,
    look: 'clay',
    steps: [
      { x: 3, y: 2, to: 'lm_redcanyon', label: '벼랑 마을 집', stand: [18, 3] },
    ],
    flights: [
      { area: [2, 2, 3, 4], up: 'y-' },
    ],
    zones: [
      [1, 1, 15, 12, 'brick_floor'], [4, 1, 12, 6, 'soot'], [6, 3, 10, 5, 'ember'],
      [3, 8, 8, 12, 'straw'],
    ],
    walls: [
      ['right', 'post', 1], ['right', 'shelf', 2, 3], ['right', 'lamp', 6],
      ['right', 'post', 8], ['right', 'lamp', 10], ['right', 'shelf', 12, 3],
      ['left', 'post', 1], ['left', 'window', 2, 4], ['left', 'lamp', 7],
      ['left', 'shelf', 9, 3], ['frontLeft', 'post', 0], ['frontLeft', 'shelf', 1, 4],
      ['frontLeft', 'post', 6], ['frontLeft', 'banner', 9], ['frontLeft', 'post', 11],
      ['frontLeft', 'window', 12, 3], ['frontRight', 'post', 1], ['frontRight', 'lamp', 4],
      ['frontRight', 'window', 6, 4], ['frontRight', 'post', 11],
    ],
    props: [
      ['city/mk-r-kiln', 7, 3, 2, 2], ['city/mk-r-wheel', 5, 8, 2, 1], ['city/mk-r-glaze', 2, 6, 2, 1],
      ['city/mk-r-glaze', 12, 7, 2, 1], ['city/mk-r-pot', 10, 11, 3, 1], ['city/mk-r-pot', 11, 1, 3, 1],
      ['city/mk-r-dry', 1, 0, 2, 1], ['city/mk-r-dry', 11, 4, 2, 1], ['city/mk-r-dry', 4, 12, 2, 1],
      ['ruin/c-pots', 10, 3, 1, 1], ['ruin/c-pots', 9, 9, 1, 1], ['ruin/c-pots', 3, 10, 1, 1],
      ['ruin/c-crate', 14, 10, 1, 1], ['ruin/c-crate', 15, 10, 1, 1], ['ruin/c-crate', 15, 11, 1, 1],
      ['ruin/c-barrel', 1, 8, 1, 1], ['ruin/c-barrel', 1, 9, 1, 1], ['land/c-seat', 12, 9, 2, 1],
      ['ruin/c-chili', 6, 1, 1, 1], ['ruin/c-chili', 3, 11, 1, 1],
      ['city/dr-glass', 11, 0, 2, 1],
      ['land/c-glyph', 5, 4, 2, 1],
      ['land/c-glyph', 2, 7, 2, 1],
      ['ruin/c-lantern', 11, 13, 1, 1],
      ['ruin/b-basket', 6, 7, 1, 1],
    ],
    spots: [
      { id: 'kiln', x: 7, y: 4, stand: [7, 5], face: 'NE' },
      { id: 'turntable', x: 6, y: 8, stand: [7, 8], face: 'NW' },
      { id: 'dye', x: 3, y: 6, stand: [4, 6], face: 'NW' },
      { id: 'pottery', x: 11, y: 11, stand: [11, 12], face: 'NE' },
      { id: 'stool', x: 12, y: 9, stand: [11, 9], face: 'SE' },
      { id: 'event-stool', x: 12, y: 0, stand: [13, 0], face: 'NW' }, // 협곡의 매
      { id: 'event-kiln', x: 6, y: 4, stand: [6, 5], face: 'NE' }, // 붉어진 절벽
      { id: 'event-dye', x: 3, y: 7, stand: [4, 7], face: 'NW' }, // 벽의 키 눈금
      { id: 'event-pottery', x: 11, y: 13, stand: [12, 13], face: 'NW' }, // 이웃집 신호
      { id: 'event-turntable', x: 6, y: 7, stand: [7, 7], face: 'NW' }, // 공중 배달
    ],
  },
} satisfies Record<string, RoomDef>;
