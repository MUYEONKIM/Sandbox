import { DOWN, HUB } from '../art/downLook';
import type { SpriteName } from '../art/sprites';
import { hash2 } from '../art/pixels';

/**
 * 큰 번화가의 울타리 밖(2026-12-30): 울타리를 따라 도는 길, 그 너머로 줄집과 뜰과 뒷길이 번갈아 이어진다. 네 큰길은 줄 사이로 뻗어 나간다.
 * 모두 바깥 땅 그림(art/outlandArt.ts)에 함께 굽는다. 걷는 셈, 이름, 문, 새 빛은 없다.
 * 깊이는 울타리에서 바깥으로 잰 칸(0부터), 자리는 울타리를 따라 잰 칸이다. 남북 변의 줄이 네 귀퉁이까지 맡고 동서 변의 줄은 맵의 너비만큼만 선다.
 */
type Side = 'north' | 'south' | 'west' | 'east';
/** 바라보는 쪽: 0 +y, 1 +x, 2 −y, 3 −x */
type Facing = 0 | 1 | 2 | 3;
export interface TownThing {
  sprite: SpriteName;
  x: number;
  y: number;
  w: number;
  d: number;
  /** 앞뒤가 있는 집만. 없으면 칸 가운데에 서는 나무나 등 */
  face?: Facing;
}

/** 남쪽 울타리 밖만 시내인 맵(강변): 큰길의 가운데 x, 시내가 시작하는 줄 */
export interface TownSouth {
  hub: number;
  at: number;
}

/** 줄집이 서는 깊이. 울타리 바로 앞줄은 낮은 집만 써서, 화면 아래쪽에 와도 지붕이 맵에 걸리지 않는다. */
const ROWS: readonly { at: number; inward: boolean; low: boolean }[] = [
  { at: 7, inward: true, low: true },
  { at: 15, inward: false, low: false },
  { at: 25, inward: true, low: false },
  { at: 33, inward: false, low: true },
  { at: 43, inward: true, low: true },
  { at: 51, inward: false, low: true },
];
const STREETS = [[2, 4], [21, 23], [39, 41]] as const;
const WALKS = [1, 5, 20, 24, 38, 42] as const;
/** 큰길 가운데에서 첫 집까지, 집이 이어지는 길이, 그 사이 골목의 너비(칸) */
const FROM = 6;
const BLOCK = 20;
const LANE = 3;
/** [그림, 줄을 따라 차지하는 칸, 깊이] */
const LOW = [['city/dt-alley-b', 5, 4], ['city/dt-alley-c', 4, 5], ['city/dt-alley-b', 5, 4], ['city/dt-alley-a', 5, 5]] as const;
const TALL = [['city/dt-row-a', 5, 5], ['city/dt-row-b', 5, 5], ['city/dt-row-c', 5, 5]] as const;
const YARD: readonly SpriteName[] = ['city/hm-tree-a', 'city/dt-tree', 'city/hm-tree-b', 'work-bush'];
/** 바깥에만 서는 것을 포함해 읽어 둘 그림들 */
export const TOWN_SPRITES: readonly SpriteName[] = [...LOW, ...TALL].map(([name]) => name as SpriteName).concat(YARD, 'city/dt-lamp', 'ruin/ct-laundry');

/** 줄을 따라 잰 자리가 골목이나 큰길이면 true */
const gap = (a: number, hub: number = HUB) => {
  const t = a < hub ? hub - 1 - a : a - hub;
  return t < FROM || (t - FROM) % (BLOCK + LANE) >= BLOCK;
};

/** 맵 밖 칸의 [변, 줄을 따라 잰 자리, 깊이] */
function placeOf(x: number, y: number, size: number): readonly [Side, number, number] {
  if (y < 0) return ['north', x, -1 - y];
  if (y >= size) return ['south', x, y - size];
  return x < 0 ? ['west', y, -1 - x] : ['east', y, x - size];
}

/** 맵 밖 칸의 바닥(downLook.ts DOWN). 큰길은 그리는 쪽(fieldCity.ts)이 자리로 안다. */
export function townFloor(x: number, y: number, size: number, south?: TownSouth): number {
  const [, a, d] = south ? (['south', x, y - south.at] as const) : placeOf(x, y, size);
  if (STREETS.some(([from, to]) => d >= from && d <= to)) return DOWN.street;
  if ((WALKS as readonly number[]).includes(d)) return DOWN.path;
  if (d > 5 && gap(a, south?.hub)) return DOWN.street;
  return DOWN.lawn;
}

/** 맵 밖에 서는 것 모두. reach: 울타리에서 이만큼(칸)까지 */
export function townThings(size: number, reach: number, one?: TownSouth): TownThing[] {
  const out: TownThing[] = [];
  const hub = one?.hub ?? HUB;
  const box = (side: Side, a: number, d: number, along: number, deep: number) =>
    side === 'north' ? { x: a, y: -d - deep, w: along, d: deep }
    : side === 'south' ? { x: a, y: (one?.at ?? size) + d, w: along, d: deep }
    : side === 'west' ? { x: -d - deep, y: a, w: deep, d: along }
    : { x: size + d, y: a, w: deep, d: along };
  const inwards = { north: 0, west: 1, south: 2, east: 3 } as const;
  (['north', 'south', 'west', 'east'] as const).forEach((side, s) => {
    if (one && side !== 'south') return;
    const wide = side === 'north' || side === 'south';
    const [from, to] = wide ? [-reach, size + reach] : [0, size];
    for (const { at, inward, low } of ROWS) {
      if (at + 5 > reach) continue;
      const face = (inward ? inwards[side] : (inwards[side] + 2) % 4) as Facing;
      // 큰길에서 양쪽으로 한 덩어리씩
      for (const way of [-1, 1]) {
        for (let t = FROM; t < reach + size; t += BLOCK + LANE) {
          let used = 0;
          for (let n = 0; used < BLOCK; n++) {
            const roll = hash2(t * 3 + n * 17 + s * 101, at * 7 + way * 5);
            const list = low || roll > 0.72 ? LOW : TALL;
            const [sprite, along, deep] = list[Math.floor(hash2(t + n * 29 + s * 53, at * 13 + way) * list.length)];
            if (used + along > BLOCK) break;
            const a = way > 0 ? hub + t + used : hub - t - used - along;
            used += along;
            if (a < from || a + along > to) continue;
            // 바라보는 길 쪽에 앞벽을 맞춘다.
            out.push({ sprite, ...box(side, a, inward ? at : at + 5 - deep, along, deep), face });
          }
        }
      }
    }
    for (let d = 0; d < reach; d++) {
      const yard = (d >= 12 && d <= 14) || (d >= 30 && d <= 32) || (d >= 48 && d <= 50);
      const kerb = d === 5 || d === 20 || d === 24;
      for (let a = from; a < to; a++) {
        const near = Math.abs(a + 0.5 - hub);
        if (near < FROM) continue;
        const one = (sprite: SpriteName) => out.push({ sprite, ...box(side, a, d, 1, 1) });
        const h = hash2(a * 5 + s * 71, d * 11 + 3);
        if (kerb) {
          // 보도의 가로수와 등이 네 칸마다 번갈아 선다.
          const t = Math.floor(near) - FROM;
          if (t % 4 === 1) one(t % 8 === 1 ? 'city/dt-lamp' : 'city/dt-tree');
        } else if (d === 0) {
          if (h < 0.16) one('work-bush');
        } else if (yard && !gap(a, hub)) {
          if (h < 0.24) one(YARD[Math.floor(hash2(a + 7, d * 3 + s) * YARD.length)]);
          else if (h < 0.27) one('ruin/ct-laundry');
        }
      }
    }
  });
  return out;
}
