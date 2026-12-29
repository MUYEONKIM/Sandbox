import type { HillMap } from '../hillMaps';
import { LOT, LOT_COLS, LOT_ROWS, LOTS, ORCHARD_SIZE, ORCHARD_STALL } from '../orchardPlan';

/**
 * 과수원(2026-12-29 다시 만듦): 시작마을 동쪽 끝에서 서쪽 어귀로 들어온다. 어귀 바로 앞이 다래의 가판대와 마당이고, 그 둘레로 땅 서른두 개가 바둑판처럼 놓인다.
 * 높낮이가 없고 길은 모두 흙이다. 땅의 흙과 나무 테, 팻말은 주인에 따라 달라져 orchardView.ts가 그린다.
 */
const { w: W, h: H } = ORCHARD_SIZE;
type OrchardProp = 'shed' | 'house' | 'press' | 'cart' | 'swing' | 'picnic' | 'basket' | 'sack' | 'pinwheel' | 'water' | 'can' | 'ladder';
const prop = (kind: OrchardProp, x: number, y: number, w = 1, d = 1) => ({ sprite: `orchard/place/${kind}` as const, x, y, w, d });

/** 땅 사이의 세로 길 다섯과 가로 길 넷, 어귀에서 곧게 뻗은 큰 길 하나 */
const downs = LOT_COLS.slice(1).map((x) => x - 1);
const acrosses = [LOT_ROWS[1], LOT_ROWS[2], LOT_ROWS[4], LOT_ROWS[5]].map((y) => y - 1);
const top = LOT_ROWS[0];
const bottom = LOT_ROWS[5] + LOT;
const right = LOT_COLS[5] + LOT;

/** 땅과 땅 사이의 빈 귀와 맵 가장자리에 선 낮은 풀과 꽃 */
const flowers = ['flower', 'weed', 'hd_lupine', 'hd_iris', 'hd_tulip', 'hd_lily'] as const;
const rim = Array.from({ length: 12 }, (_, i) => ({ id: flowers[i % 6], x: i % 2 ? 50 : 51, y: 3 + i * 4 }))
  .concat(Array.from({ length: 8 }, (_, i) => ({ id: flowers[(i + 2) % 6], x: 1 + (i % 3), y: i < 4 ? 3 + i * 5 : 30 + (i - 4) * 5 })));

export const ORCHARD: HillMap = {
  info: { name: '과수원', color: 0x91ae56, accent: 0xe9ae53, links: {} },
  rows: Array.from({ length: H }, (_, y) => {
    const cut = Math.max(0, 2 - Math.min(y, H - 1 - y));
    return Array.from({ length: W }, (_, x) => (x < cut || x >= W - cut ? ' ' : '.')).join('');
  }),
  exits: [{ side: 'west', from: 24, width: 2 }],
  paths: [
    [[0, 25], [right - 1, 25]],
    ...downs.map((x): [number, number][] => [[x, top + 1], [x, bottom - 1]]),
    ...acrosses.map((y): [number, number][] => [[LOT_COLS[0] + 0.5, y], [right - 0.5, y]]),
  ],
  pathHalf: 0.92,
  // 마당과 갈림목은 밟혀 넓게 다져졌다.
  soils: [['dirt', 7.5, 24.6, 2.7], ['dirt', 12, 25, 2.4], ['dirt', 13.4, 22.6, 1.6], ['dirt', 14.2, 28, 1.7], ['dirt', 3.4, 25, 1.7], ...downs.slice(1).map((x): ['dirt', number, number, number] => ['dirt', x, 25, 1.7])],
  buildings: [
    { ...prop('shed', 4, 17, 5, 4), name: '과일 헛간' },
    { ...prop('house', 6, 30, 4, 4), name: '다래의 집' },
  ],
  props: [
    { sprite: 'land/fm-stall', ...ORCHARD_STALL },
    prop('basket', 5, 22), prop('sack', 8, 22),
    prop('press', 13, 19, 2, 2), prop('cart', 15, 21, 2, 2), prop('ladder', 12, 18, 2, 1), prop('water', 16, 19),
    prop('swing', 12, 29, 3, 2), prop('picnic', 15, 29, 2, 2),
    { sprite: 'farm-well', x: 4, y: 29, w: 1, d: 1 }, prop('can', 5, 29), prop('pinwheel', 10, 32),
  ],
  trees: [
    ...[8, 16, 34, 42].map((y) => ({ sprite: 'ruin/fm-birch' as const, x: 1, y })),
    ...[4, 12, 20, 38, 46].map((y) => ({ sprite: 'land/fm-apple' as const, x: 2, y })),
    ...[6, 15, 33, 42].map((y) => ({ sprite: 'ruin/fm-shrub' as const, x: 51, y })),
    { sprite: 'ruin/fm-shrub', x: 2, y: 29 }, { sprite: 'ruin/fm-shrub', x: 3, y: 21 },
    { sprite: 'ruin/fm-lamp', x: 2, y: 22 }, { sprite: 'ruin/fm-lamp', x: 11, y: 22 }, { sprite: 'ruin/fm-lamp', x: 11, y: 28 },
    { sprite: 'ruin/fm-lavender', x: 10, y: 29 }, { sprite: 'ruin/fm-daisies', x: 16, y: 32 }, { sprite: 'ruin/fm-tulips', x: 12, y: 32 },
    { sprite: 'land/fm-oak-b', x: 14, y: 32 },
  ],
  pieces: rim,
  outland: {
    fog: 0xc2d7b7, flat: true, smooth: true, square: true, dirtRoad: true,
    woods: [['land/fm-apple', 5], ['land/fm-oak', 3], ['ruin/fm-birch', 2], ['work-fruittree', 2]],
    brush: ['ruin/fm-shrub', 'ruin/fm-rock'],
    cover: 0.6, sides: { north: { rise: 1.6 }, east: { rise: 1 }, south: { rise: 0.4 } }, seed: 14,
  },
  offMap: true,
};

if (import.meta.env?.DEV && LOTS.length !== 32) throw new Error('orchard lots');
