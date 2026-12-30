import type { PropSeat } from '../campfire';
import type { RoomDef } from '../cityRooms';

/** 방 바닥의 뒤 모서리 칸(cityRooms.ts ROOM_AT과 같은 값. 서로 불러오지 않게 여기 따로 적는다) */
const ROOM_AT = 15;

/** 벽에 거는 그림(art/roomLook.ts HANGINGS의 차례) */
const WINDOW = 0, GLASS = 1, HORSE = 2, STAR = 3, MIRROR = 4, PAINT = 5, LAMP = 6, CURTAIN = 7, PORTRAIT = 8, SHIELD = 9;
type Side = 'left' | 'right' | 'frontLeft' | 'frontRight';
const hang = (side: Side, ...list: (readonly [at: number, what: number])[]) => list.map(([at, what]) => [side, 'art', at, what] as const);

/** 세 칸짜리 거울의 뒤 왼쪽 칸. 출구를 가리지 않게 안쪽 두 개는 앞으로 뺀다. */
export const FAIR_MIRRORS = [[0, 4], [5, 7], [12, 7], [17, 4], [4, 11], [13, 11]] as const;

/** 성의 다섯 방(홀, 무도회장, 거울, 보물, 탑), 귀신의 집 세 방, 정문과 큰길의 가게들. */
export const FAIR_ROOMS = {
  fair_castle: {
    name: '성의 홀',
    size: [30, 26],
    look: 'palace',
    out: { at: 12, to: 'fairgate', sheet: 'city/fc-gate' },
    doors: [{ at: 5, to: 'fair_mirror', sheet: 'city/fc-shell' }, { at: 23, to: 'fair_treasure', sheet: 'city/fc-bolt' }],
    steps: [
      { x: 12, y: 3, to: 'fair_ball', label: '무도회장', stand: [19, 10] },
      { x: 15, y: 3, to: 'fair_tower', label: '성의 탑', stand: [6, 9] },
    ],
    flights: [{ area: [11, 1, 13, 2], up: 'y-' }, { area: [14, 1, 16, 2], up: 'y-' }],
    zones: [
      [1, 1, 28, 24, 'marble'], [1, 7, 6, 17, 'stage'], [2, 9, 6, 15, 'red_rug'], [7, 10, 29, 14, 'runner'],
      [10, 3, 17, 5, 'red_rug'], [4, 0, 7, 2, 'teal_rug'], [22, 0, 25, 2, 'plum_rug'], [8, 17, 23, 22, 'cream_rug'],
      [14, 10, 18, 14, 'crest'], [1, 0, 3, 6, 'sun'], [25, 0, 27, 6, 'sun'], [26, 17, 29, 22, 'red_rug'],
      [1, 19, 6, 24, 'plum_rug'], [20, 4, 23, 7, 'crest'],
    ],
    walls: [
      ...hang('right', [0.6, WINDOW], [2.6, WINDOW], [8.1, PORTRAIT], [18.1, SHIELD], [21, WINDOW], [26, WINDOW], [28, WINDOW]),
      ...hang('left', [0.8, GLASS], [3, HORSE], [6.4, LAMP], [8.6, CURTAIN], [12.8, CURTAIN], [17.6, LAMP], [20, STAR], [23.4, GLASS]),
      ...hang('frontLeft', [1, WINDOW], [3.4, LAMP], [6, PORTRAIT], [10.6, WINDOW], [13, HORSE], [16.6, WINDOW], [19.4, SHIELD], [24, LAMP], [27, WINDOW]),
      ...hang('frontRight', [1, WINDOW], [3.6, SHIELD], [7.4, LAMP], [16, LAMP], [18.4, PORTRAIT], [22.6, WINDOW]),
    ],
    props: [
      ['city/lm-throne-x', 2, 11, 3, 3], ['city/fc-banquet', 9, 18, 8, 2], ['city/fc-cake', 20, 18, 3, 3],
      ['city/fc-rope-x', 7, 7, 1, 2], ['city/fc-rope-x', 7, 16, 1, 2],
      ['city/fc-sofa', 3, 24, 3, 1], ['city/fc-sofa', 26, 24, 3, 1],
      ['city/fc-hearth', 1, 19, 4, 1], ['city/fc-roses', 6, 19, 1, 1], ['city/fc-gifts', 27, 19, 2, 1],
      ['city/fc-roses', 26, 21, 1, 1], ['city/fc-gifts', 1, 22, 2, 1], ['city/fc-roses', 26, 4, 1, 1],
      ['city/fc-gifts', 7, 4, 2, 1], ['city/fc-roses', 3, 4, 1, 1], ['city/fc-harp', 19, 4, 1, 1],
      ['city/fc-candle', 2, 8, 1, 1], ['city/fc-candle', 2, 16, 1, 1], ['city/fc-candle', 9, 1, 1, 1], ['city/fc-candle', 18, 1, 1, 1], ['city/fc-candle', 19, 17, 1, 1], ['city/fc-candle', 24, 21, 1, 1],
    ],
    // 갑옷 여덟: 붉은 길 양쪽
    closed: [[11, 0, 16, 2], ...[9, 14, 19, 24].flatMap((x) => [[x, 8, x, 8], [x, 16, x, 16]] as const)],
    art: ['city/fc-stars', 'city/fc-ascent', 'city/fc-crest', 'city/fc-armor', 'city/fc-chandelier', 'city/fc-court'],
    furniture: [
      ...[10, 12, 14, 16].flatMap((x) => [['rd_chair_wood_navy_1', x, 17], ['rd_chair_wood_navy_3', x, 20]] as const),
      ['rd_plant_tall', 0, 0], ['rd_plant_tall', 0, 25], ['rd_plant_tall', 28, 0], ['rd_plant_round', 28, 8], ['rd_plant_round', 28, 16],
      ['rd_plant_palm', 9, 24], ['rd_plant_palm', 21, 24],
    ],
  },
  fair_ball: {
    name: '무도회장',
    size: [24, 20],
    look: 'ballroom',
    steps: [{ x: 22, y: 10, to: 'fair_castle', label: '성의 홀', stand: [12, 5] }],
    flights: [{ area: [21, 9, 23, 11], up: 'x-' }],
    zones: [[4, 3, 18, 17, 'blue_rug'], [5, 4, 17, 16, 'marble'], [7, 6, 15, 14, 'roseCompass'], [7, 0, 9, 5, 'sun'], [13, 0, 15, 5, 'sun'], [0, 7, 2, 13, 'navy_rug'], [1, 0, 5, 1, 'red_rug'], [17, 0, 22, 1, 'red_rug']],
    walls: [
      ...hang('right', [0.6, CURTAIN], [4.8, LAMP], [7, GLASS], [9.2, WINDOW], [13.4, WINDOW], [15.6, GLASS], [17.6, LAMP], [19.8, CURTAIN]),
      ...hang('left', [0.8, STAR], [4, WINDOW], [6, LAMP], [8.2, CURTAIN], [12.6, LAMP], [14.8, WINDOW], [17, STAR]),
      ...hang('frontLeft', [1, CURTAIN], [6, LAMP], [9, GLASS], [13, GLASS], [16, LAMP], [19, CURTAIN]),
      ...hang('frontRight', [1, GLASS], [4, STAR], [7.4, LAMP], [12.6, LAMP], [15, STAR], [18, GLASS]),
    ],
    props: [
      ['city/fc-sofa', 2, 1, 3, 1], ['city/fc-sofa', 19, 1, 3, 1], ['city/fc-sofa', 8, 19, 3, 1], ['city/fc-sofa', 13, 19, 3, 1],
      ['city/fc-roses', 6, 1, 1, 1], ['city/fc-roses', 17, 1, 1, 1], ['city/fc-harp', 0, 9, 1, 1],
      ['city/fc-roses', 1, 14, 1, 1], ['city/fc-roses', 22, 15, 1, 1],
      ['city/fc-music', 10, 1, 2, 2], ['city/fc-candle', 14, 2, 1, 1], ['city/fc-candle', 8, 2, 1, 1],
      ['city/fc-candle', 2, 17, 1, 1], ['city/fc-candle', 20, 17, 1, 1], ['city/dr-cakes', 1, 4, 2, 1], ['city/fc-rope', 4, 18, 2, 1], ['city/fc-rope', 16, 18, 2, 1],
    ],
    art: ['city/fc-court', 'city/fc-compass', 'city/fc-chandelier', ...(['a', 'b', 'c', 'd'] as const).flatMap((c) => [`city/fc-doll-${c}`, `city/fc-doll-${c}-back`] as const)],
    furniture: [
      ['rd_plant_tall', 0, 0], ['rd_plant_tall', 23, 0], ['rd_plant_tall', 0, 19], ['rd_plant_tall', 23, 19],
    ],
  },
  fair_mirror: {
    name: '거울의 방',
    size: [20, 16],
    look: 'mirrors',
    doors: [{ at: 9, to: 'fair_castle', sheet: 'city/fc-shell' }],
    zones: [[8, 0, 11, 14, 'cream_rug'], [1, 5, 7, 9, 'teal_rug'], [12, 5, 18, 9, 'teal_rug'], [3, 12, 16, 14, 'teal_rug']],
    walls: [
      ...hang('right', [0.6, MIRROR], [3, LAMP], [5, MIRROR], [12, MIRROR], [14.6, LAMP], [16.8, MIRROR]),
      ...hang('left', [0.8, MIRROR], [3.4, MIRROR], [6.2, LAMP], [8.4, MIRROR], [11, MIRROR], [13.6, LAMP]),
      ...hang('frontLeft', [1, MIRROR], [4, LAMP], [6.4, MIRROR], [11, MIRROR], [14, LAMP], [16.6, MIRROR]),
      ...hang('frontRight', [1, MIRROR], [4, LAMP], [6.4, MIRROR], [10, LAMP], [12.4, MIRROR]),
    ],
    props: [
      ['city/fc-sofa', 3, 15, 3, 1], ['city/fc-sofa', 14, 15, 3, 1],
      ['city/fc-roses', 1, 1, 1, 1], ['city/fc-roses', 18, 1, 1, 1], ['city/fc-roses', 9, 15, 1, 1], ['city/fc-roses', 8, 4, 1, 1], ['city/fc-roses', 11, 4, 1, 1],
      ...FAIR_MIRRORS.map(([x, y]) => ['city/fc-mirror', x, y, 3, 1] as const),
      ['city/fc-candle', 3, 3, 1, 1], ['city/fc-candle', 16, 3, 1, 1], ['city/fc-candle', 1, 14, 1, 1], ['city/fc-candle', 18, 14, 1, 1],
    ],
    art: ['city/fc-court'],
    furniture: [['rd_plant_round', 0, 0], ['rd_plant_round', 19, 0], ['rd_plant_round', 0, 15], ['rd_plant_round', 19, 15]],
  },
  fair_treasure: {
    name: '보물의 방',
    size: [18, 16],
    look: 'jewels',
    doors: [{ at: 8, to: 'fair_castle', sheet: 'city/fc-bolt' }],
    zones: [[7, 0, 10, 5, 'runner'], [5, 5, 12, 12, 'plum_rug'], [7, 7, 10, 10, 'crest'], [1, 1, 4, 2, 'plum_rug'], [12, 1, 16, 2, 'plum_rug']],
    walls: [
      ...hang('right', [0.8, STAR], [4.4, LAMP], [11.4, LAMP], [14.4, STAR]),
      ...hang('left', [1, LAMP], [3.2, PAINT], [7.2, CURTAIN], [11.4, LAMP], [13.2, HORSE]),
      ...hang('frontLeft', [1, HORSE], [4.6, LAMP], [7, PAINT], [11.6, LAMP], [14.4, HORSE]),
      ...hang('frontRight', [1, STAR], [4.6, LAMP], [6.6, CURTAIN], [11, LAMP], [13, STAR]),
    ],
    props: [
      ['ruin/dr-coins', 15, 13, 1, 1], ['ruin/dr-goblet', 12, 14, 1, 1], ['city/fc-gifts', 2, 1, 2, 1], ['city/fc-harp', 15, 1, 1, 1],
      ['city/fc-gems', 1, 4, 3, 1], ['city/fc-map', 13, 3, 3, 1], ['city/fc-chest', 14, 11, 2, 2], ['ruin/y-globe', 2, 7, 1, 1], ['ruin/dr-coins', 13, 13, 1, 1], ['ruin/dr-coins', 16, 10, 1, 1], ['ruin/dr-goblet', 13, 10, 1, 1],
      ['city/ar-r-plinth-c', 1, 11, 1, 1], ['city/ar-r-plinth-b', 4, 13, 1, 1], ['city/ar-r-plinth-a', 16, 7, 1, 1],
      ['city/fc-rope', 6, 5, 2, 1], ['city/fc-rope', 10, 5, 2, 1], ['city/fc-rope', 6, 12, 2, 1], ['city/fc-rope', 10, 12, 2, 1],
      ['city/fc-candle', 6, 2, 1, 1], ['city/fc-candle', 11, 2, 1, 1], ['city/fc-candle', 1, 14, 1, 1], ['city/fc-candle', 16, 14, 1, 1],
    ],
    closed: [[8, 8, 8, 8]],
    art: ['city/fc-crest', 'city/fc-crown', 'city/fc-plinth', 'city/fc-crown-worn', 'city/fc-court'],
    furniture: [['rd_plant_tall', 0, 0], ['rd_plant_tall', 17, 0]],
  },
  fair_tower: {
    name: '성의 탑',
    size: [16, 14],
    look: 'parkTower',
    steps: [{ x: 6, y: 11, to: 'fair_castle', label: '성의 홀', stand: [15, 5] }],
    flights: [{ area: [5, 10, 7, 12], up: 'y-' }],
    zones: [[1, 1, 14, 12, 'marble'], [4, 3, 10, 9, 'roseCompass']],
    art: ['city/fc-court', 'city/fc-compass'],
    props: [['city/fc-easel', 5, 1, 1, 1], ['city/fc-roses', 1, 9, 1, 1], ['city/fc-roses', 14, 4, 1, 1], ['city/fc-scope', 2, 2, 1, 1], ['city/fc-scope', 12, 2, 1, 1], ['city/dr-bell', 13, 8, 1, 1], ['land/y-seat', 10, 11, 2, 1]],
    furniture: [['rd_lamp_floor', 1, 6], ['rd_lamp_floor', 14, 6], ['rd_plant_round', 2, 11], ['rd_plant_round', 13, 11]],
  },
  fair_haunted: {
    name: '귀신의 집',
    size: [15, 13],
    look: 'haunted',
    out: { at: 6, to: 'fairgate', art: 'wood' },
    steps: [{ x: 2, y: 1, to: 'fair_gallery', label: '어두운 복도', stand: [15, 6] }],
    zones: [[2, 5, 14, 7, 'runner'], [1, 1, 3, 4, 'runner']],
    walls: [['left', 'drape', 3, 3], ['right', 'drape', 6, 4], ['right', 'banner', 12]],
    props: [
      ['land/kc-armor', 4, 4, 1, 1], ['land/kc-frame', 9, 3, 2, 1], ['land/kc-sofa', 6, 10, 3, 1],
      ['land/kc-shroud', 1, 10, 1, 1], ['land/kc-armor2', 13, 10, 1, 1], ['land/kc-chest', 3, 10, 1, 1],
    ],
    furniture: [['rd_candle', 1, 1], ['rd_candle', 8, 3], ['rd_candle', 12, 9]],
  },
  fair_gallery: {
    name: '어두운 복도',
    size: [18, 10],
    look: 'haunted',
    steps: [
      { x: 16, y: 6, to: 'fair_haunted', label: '귀신의 집', stand: [2, 2] },
      { x: 1, y: 5, to: 'fair_organ', label: '오르간 방', stand: [12, 7] },
    ],
    zones: [[1, 4, 16, 6, 'runner']],
    walls: [['right', 'drape', 1, 3], ['right', 'pillar', 7], ['right', 'drape', 13, 3], ['left', 'banner', 2]],
    props: [
      ['land/kc-chest', 5, 3, 1, 1], ['land/kc-musicbox', 12, 3, 2, 1],
      ['land/kc-armor2', 2, 8, 1, 1], ['land/kc-armor2', 8, 8, 1, 1], ['land/kc-armor2', 14, 8, 1, 1],
      ['land/kc-frame', 2, 1, 2, 1], ['land/kc-frame', 8, 1, 2, 1], ['land/kc-frame', 14, 1, 2, 1],
    ],
    furniture: [['rd_candle', 1, 3], ['rd_candle', 9, 3], ['rd_candle', 16, 3]],
  },
  fair_organ: {
    name: '오르간 방',
    size: [15, 14],
    look: 'haunted',
    steps: [
      { x: 13, y: 7, to: 'fair_gallery', label: '어두운 복도', stand: [2, 5] },
      { x: 1, y: 11, to: 'fair_haunted', label: '입구 홀', stand: [12, 6] },
    ],
    zones: [[4, 1, 10, 4, 'stage'], [5, 5, 9, 10, 'red_rug']],
    walls: [['right', 'drape', 3, 8], ['left', 'pillar', 2], ['left', 'drape', 7, 3]],
    props: [
      ['land/kc-organ', 6, 2, 3, 2], ['land/kc-coffin', 2, 6, 3, 2],
      ['land/kc-shroud', 11, 3, 1, 1], ['land/kc-shroud', 12, 11, 1, 1], ['land/kc-armor', 5, 2, 1, 1],
    ],
    furniture: [['rd_candle', 2, 10], ['rd_candle', 4, 4], ['rd_candle', 10, 4], ['rd_candle', 11, 10]],
  },
  fair_gift: {
    name: '기념품 가게',
    size: [15, 12],
    look: 'boutique',
    out: { at: 6, to: 'fairgate', art: 'shop' },
    zones: [[1, 1, 13, 10, 'honey'], [4, 4, 10, 8, 'teal_rug'], [11, 5, 14, 7, 'runner']],
    walls: [['right', 'flags', 1, 8], ['right', 'clock', 11], ['left', 'window', 2, 3], ['left', 'shelf', 7, 3]],
    props: [
      ['city/fr-r-prizes', 2, 0, 2, 1], ['city/fr-r-prizes', 5, 0, 2, 1], ['city/fr-r-counter', 9, 2, 3, 1],
      ['city/fr-r-pony-x', 1, 5, 1, 2], ['city/fr-r-pony-x', 1, 8, 1, 2], ['city/fr-bunch', 12, 2, 1, 1],
      ['city/fr-r-prizes', 6, 6, 2, 1], ['city/fr-r-prizes', 6, 9, 2, 1], ['city/fr-bunch', 5, 6, 1, 1],
    ],
    furniture: [['rd_plant_tall', 0, 0], ['rd_plant_monstera', 13, 10], ['rd_lamp_floor', 13, 4], ['rd_doormat_2', 13, 6]],
  },
  fair_ticket: {
    name: '매표소',
    size: [10, 8],
    look: 'station',
    out: { at: 4, to: 'fairgate', art: 'wood' },
    zones: [
      [3, 0, 9, 1, 'red_rug'],
      [0, 0, 2, 3, 'teal_rug'],
      [1, 4, 5, 7, 'cream_rug'],
    ],
    walls: [
      ['right', 'flags', 0.4, 5],
      ['right', 'clock', 3.6],
      ['right', 'window', 5.2, 2],
      ['right', 'lamp', 8.4],
      ['left', 'paint', 0.8],
      ['left', 'lamp', 2.6],
      ['left', 'frame', 3.6, 2],
      ['left', 'banner', 6.4],
      ['frontRight', 'frame', 0.8, 1],
      ['frontRight', 'lamp', 2.4],
      ['frontRight', 'lamp', 6.6],
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'banner', 4.4],
      ['frontLeft', 'window', 6, 2],
    ],
    props: [
      ['city/fr-r-counter', 5, 1, 3, 1],
      ['city/fr-r-prizes', 1, 0, 2, 1],
      ['city/fr-r-pony-x', 0, 2, 1, 2],
      ['city/pk-r-wait', 2, 5, 3, 1],
    ],
    furniture: [
      ['rd_plant_tall', 0, 0],
      ['rd_plant_palm', 9, 0],
      ['rd_basket_rattan', 3, 0],
      ['rd_stool_round', 1, 7],
      ['rd_plant_monstera', 0, 7],
      ['rd_coat_rack', 9, 7],
      ['rd_lamp_floor', 0, 4],
    ],
  },
  fair_snack: {
    name: '과자 가게',
    size: [17, 14],
    look: 'diner',
    out: { at: 5, to: 'fairgate', art: 'glass' },
    zones: [
      [3, 0, 11, 1, 'terra'],
      [0, 0, 2, 9, 'honey'],
      [5, 4, 8, 7, 'mustard_rug'],
      [9, 7, 11, 9, 'teal_rug'],
      [0, 10, 16, 13, 'honey'], [12, 1, 15, 3, 'teal_rug'], [12, 4, 16, 6, 'runner'],
    ],
    walls: [
      ['right', 'menu', 6.4],
      ['right', 'shelf', 8.6, 2],
      ['right', 'lamp', 5.2],
      ['right', 'flags', 0.4, 4],
      ['right', 'lamp', 11],
      ['left', 'window', 0.6, 2],
      ['left', 'lamp', 3],
      ['left', 'window', 4, 2],
      ['left', 'paint', 7.2],
      ['left', 'lamp', 8.8],
      ['frontRight', 'frame', 1, 2],
      ['frontRight', 'lamp', 3.6],
      ['frontRight', 'lamp', 7.6],
      ['frontRight', 'clock', 8.6],
      ['frontLeft', 'window', 1, 2],
      ['frontLeft', 'banner', 4.6],
      ['frontLeft', 'window', 6.4, 2],
      ['frontLeft', 'frame', 9.6, 1],
    ],
    props: [
      ['city/fr-r-snackbar', 6, 1, 3, 1],
      ['city/fr-r-freezer', 9, 1, 2, 1],
      ['city/fr-r-soda', 10, 0, 2, 1],
      ['city/fr-r-candy', 3, 0, 2, 1],
      ['city/fr-r-popper', 5, 12, 2, 1],
      ['city/fr-r-candy', 8, 12, 2, 1], ['city/fr-r-candy', 11, 12, 2, 1],
      ['city/fr-r-freezer', 13, 1, 2, 1], ['city/fr-bunch', 15, 2, 1, 1],
    ],
    furniture: [
      // 창가 자리 둘
      ['rd_chair_wood_navy_1', 1, 1],
      ['rd_table_cafe', 1, 2],
      ['rd_chair_wood_navy_3', 1, 3],
      ['rd_chair_wood_navy_1', 1, 5],
      ['rd_table_cafe', 1, 6],
      ['rd_chair_wood_navy_3', 1, 7],
      ['rd_plant_tall', 0, 0],
      ['rd_plant_monstera', 0, 9],
      // 가운데 큰 탁자
      ['rd_table_big', 6, 5],
      ['rd_chair_wood_navy_1', 6, 4],
      ['rd_chair_wood_navy_1', 7, 4],
      ['rd_chair_wood_navy_3', 6, 7],
      ['rd_chair_wood_navy_3', 7, 7],
      // 문 옆 작은 탁자
      ['rd_table_cafe', 10, 8],
      ['rd_chair_wood_navy_2', 9, 8],
      ['rd_chair_wood_navy_4', 11, 8],
      ['rd_stool_round', 4, 2],
      ['rd_stool_round', 5, 2],
      ['rd_plant_palm', 11, 9],
      ['rd_plant_round', 5, 0],
      ['rd_lamp_floor', 3, 9],
      ['rd_table_cafe', 14, 9], ['rd_stool_round', 13, 9], ['rd_stool_round', 15, 9],
      ['rd_plant_tall', 1, 12], ['rd_lamp_floor', 15, 12], ['rd_doormat_2', 15, 5],
    ],
  },
} satisfies Record<string, RoomDef>;

/** 앉는 자리 하나(방 안쪽 좌표): 칸, 보는 쪽(+x 남동, +y 남서, -x 북서, -y 북동), 앉는 면 높이, 앉으러 가는 칸 */
type SeatSpec = readonly [x: number, y: number, face: PropSeat['face'], z: number, fx: number, fy: number, back?: number];
const SEATS: Record<keyof typeof FAIR_ROOMS, SeatSpec[]> = {
  // 대기 의자 한 줄(10), 둥근 의자(9)
  // 왕좌, 연회상 의자 여덟
  fair_castle: [[4, 12, 'SE', 31, 5, 12, 0.9], ...[10, 12, 14, 16].flatMap((x): SeatSpec[] => [[x, 17, 'SW', 11, x + 1, 17], [x, 20, 'NE', 11, x + 1, 20]])],
  fair_ball: [], fair_mirror: [], fair_treasure: [], fair_tower: [], fair_haunted: [], fair_gallery: [], fair_organ: [], fair_gift: [],
  fair_ticket: [...[2, 3, 4].map((x): SeatSpec => [x, 5, 'SW', 10, x, 6]), [1, 7, 'NE', 9, 2, 7]],
  // 창가 의자 넷, 큰 탁자 의자 넷, 문 옆 의자 둘, 계산대 앞 둥근 의자 둘
  fair_snack: [
    [13, 9, 'SE', 9, 13, 10], [15, 9, 'NW', 9, 15, 10],
    ...[1, 5].flatMap((y): SeatSpec[] => [[1, y, 'SW', 11, 2, y], [1, y + 2, 'NE', 11, 2, y + 2]]),
    [6, 4, 'SW', 11, 5, 4],
    [7, 4, 'SW', 11, 8, 4],
    [6, 7, 'NE', 11, 5, 7],
    [7, 7, 'NE', 11, 8, 7],
    [9, 8, 'SE', 11, 9, 7],
    [11, 8, 'NW', 11, 11, 7],
    [4, 2, 'NE', 9, 4, 3],
    [5, 2, 'NE', 9, 5, 3],
  ],
};

/** 그 방의 앉는 자리(맵 좌표, campfire.ts PROP_SEATS가 쓴다). 화면을 돌리면 보는 쪽도 같이 돈다. */
export function fairSeats(id: keyof typeof FAIR_ROOMS): PropSeat[] {
  return SEATS[id].map(([x, y, face, z, fx, fy, back = 0]) => ({ x: x + ROOM_AT, y: y + ROOM_AT, cx: x + ROOM_AT + 0.5 - back, cy: y + ROOM_AT + 0.5, dx: 0, dy: 0, z, face, turns: true, from: { x: fx + ROOM_AT, y: fy + ROOM_AT } }));
}
