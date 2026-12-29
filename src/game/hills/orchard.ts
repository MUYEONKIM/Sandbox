import { gridToWorld } from '../../iso';
import { TERRACE } from '../terrain';
import type { HillMap } from '../hillMaps';
import { ORCHARD_PLOTS } from '../orchardPlan';

// 윗밭과 아랫밭에 각각 세 갈래, 가운데와 양옆으로도 비탈을 이어 둔다.
const lanes = [9, 17, 25, 33, 41];
const rows = Array.from({ length: 44 }, (_, y) => {
  const edge = Math.max(0, 4 - Math.min(y, 43 - y));
  return Array.from({ length: 52 }, (_, x) => {
    if (x < edge || x >= 52 - edge) return ' ';
    if (x >= 47 && y >= 23 && y < 29) {
      if (x === 47 && y >= 26) return '<';
      if (y === 23 && x >= 48 && x <= 50) return '^';
      return x > 47 ? '.' : '1';
    }
    if ((y === 14 || y === 29) && lanes.some(c => Math.abs(x - c) <= 1)) return '^';
    return y < 14 ? '2' : y < 29 ? '1' : '.';
  }).join('');
});

type OrchardProp =
  | 'shed' | 'house' | 'lights' | 'press' | 'cart' | 'swing' | 'picnic'
  | 'basket' | 'hive' | 'sack' | 'pinwheel' | 'water' | 'can' | 'ladder';
const prop = (kind: OrchardProp, x: number, y: number, w = 1, d = 1) => ({
  sprite: `orchard/place/${kind}` as const, x, y, w, d,
});

export const ORCHARD: HillMap = {
  info: { name: '과수원', color: 0x91ae56, accent: 0xe9ae53, links: {} },
  rows,
  exits: [{ side: 'east', from: 27, width: 2 }],
  paths: [
    [[52, 27.6], [43, 27.3], [34, 27.5], [26, 26], [25.5, 22], [25.4, 14], [25.4, 12]],
    [[4, 14.7], [16, 14.6], [25.4, 14.8], [34, 14.5], [46, 14.9]],
    [[3, 27], [10, 27.5], [17, 27], [26, 26]],
    [[17.1, 4], [17.4, 15], [17, 21.6], [18.3, 24.5], [18.4, 26.2], [17.6, 28], [17.3, 39]],
    [[33.7, 4], [33.2, 14], [33.6, 22], [33.3, 28], [33.6, 39]],
    [[17, 21.6], [21, 21.3], [26, 22.4], [33.6, 22]],
    [[9, 27.4], [9.2, 31]], [[25.8, 26], [25.4, 31]], [[41.4, 27.3], [41.4, 31]],
  ],
  pathHalf: 0.95,
  soils: [['dirt', 25.3, 22.4, 3.3], ['dirt', 22, 20.5, 2.1], ['dirt', 29.6, 21, 2]],
  buildings: [
    { ...prop('shed', 19, 16, 5, 4), name: '과일 헛간' },
    { ...prop('house', 28, 16, 4, 4), name: '다래의 집' },
  ],
  props: [
    { ...prop('lights', 22, 22, 7, 1), open: [23, 22, 27, 22] },
    prop('press', 22, 20, 2, 2), prop('cart', 28, 23, 2, 2),
    prop('swing', 19, 24, 3, 2), prop('picnic', 22, 24, 2, 2),
    { sprite: 'farm-well', x: 31, y: 23, w: 1, d: 1 },
    prop('basket', 48, 30), prop('sack', 49, 30),
    prop('pinwheel', 31, 24), prop('water', 30, 23), prop('can', 30, 24),
    prop('basket', 21, 20), prop('ladder', 19, 20, 2, 1), prop('sack', 28, 20), prop('hive', 31, 21),
    ...ORCHARD_PLOTS.flatMap(({ slots, water }) => [
      prop('ladder', slots[0].x - 1, water.y, 2, 1),
      prop('basket', slots[0].x + 1, water.y),
    ]),
  ],
  trees: [
    ...[2, 18, 34, 49].flatMap(x => [3, 40].map(y => ({ sprite: 'land/fm-apple' as const, x, y }))),
    ...[2, 49].flatMap(x => [7, 11, 18, 21, 32, 37].map(y => ({ sprite: 'ruin/fm-birch' as const, x, y }))),
    ...[6, 13, 21, 29, 37, 45].flatMap(x => [1, 42].map(y => ({ sprite: 'land/fm-oak' as const, x, y }))),
    { sprite: 'land/fm-oak-b', x: 17, y: 25 },
    { sprite: 'ruin/fm-lamp', x: 49, y: 24 },
    { sprite: 'ruin/fm-lamp', x: 27, y: 20 },
    { sprite: 'ruin/fm-lamp', x: 32, y: 25 },
  ],
  pieces: ORCHARD_PLOTS.flatMap(({ slots }) => slots.map(({ x, y }, i) => ({
    id: i % 3 === 0 ? 'flower' as const : 'weed' as const, x: x + 1, y: y + (i % 2 ? -1 : 1),
  }))),
  outland: {
    fog: 0xc2d7b7, flat: true, smooth: true, square: true, dirtRoad: true,
    woods: [['land/fm-apple', 5], ['land/fm-oak', 3], ['ruin/fm-birch', 2], ['work-fruittree', 2]],
    brush: ['ruin/fm-shrub', 'ruin/fm-rock'],
    cover: 0.6, sides: { north: { rise: 1.6 }, west: { rise: 1 }, south: { rise: 0.4 } }, seed: 14,
  },
  offMap: true,
};

/** 등줄은 마당 위 한 단에 걸린다. far_town의 빛 중심은 받침보다 14px 위다. */
export function orchardLights() {
  return Array.from({ length: 8 }, (_, i) => ({
    sprite: 'glow/far', x: 22 + i, y: 22,
    at: () => {
      const t = (i + 0.5) / 8;
      const p = gridToWorld(22.5 + 6 * t, 22.5);
      return { x: p.x, y: p.y - TERRACE - 36 + Math.round(9 * Math.sin(t * Math.PI)) };
    },
  }));
}
