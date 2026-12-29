import type { Tile } from './world';

/**
 * 과수원의 자리표(2026-12-29 "언덕의 과일 숲"): 세 단 언덕 위에 둥근 뜰(땅)이 스물 놓이고, 뜰마다 나무 여덟 자리가 둘레를 따라 선다.
 * 땅 번호는 어귀에서 가까운 차례이고 서버 표(orchard_lots)도 같은 번호를 쓰므로 차례를 바꾸지 않는다.
 */
export const ORCHARD_SIZE = { w: 56, h: 54 } as const;
/** 들어서는 칸(서쪽 변의 길 끝 바로 안쪽) */
export const ORCHARD_ENTRY = { x: 1, y: 25 } as const;
/** 다래가 서는 칸. 네 방향 어디서 보아도 가리는 것이 없게 둘레를 비워 두고, 폭 375 화면에서도 어귀에서 보이게 가까이 세운다. */
export const ORCHARDIST = { x: 5, y: 25 } as const;
/** 다래의 가판대(두 칸)와 그 앞에 서는 칸 */
export const ORCHARD_STALL = { x: 6, y: 22, w: 2, d: 1 } as const;
/** 꼭대기의 늙은 사과나무와 나무집이 차지하는 칸 */
export const ORCHARD_OLDTREE = { x: 23, y: 3, w: 5, d: 5 } as const;

/** 땅 하나에 심는 나무. 서버(orchard_do)도 나무 번호를 여덟씩 끊어 몇째 땅인지 안다. */
export const LOT_TREES = 8;
/**
 * 가운데에서 본 나무 여덟 자리. 네 축을 비우고 두 그루씩 서서, 아치에서 가운데로 곧게 걸어 들어가고 어느 방향에서 보아도 한가운데에 선 사람이 덜 가린다.
 */
const RING = [[-3, -1], [-1, -3], [1, -3], [3, -1], [3, 1], [1, 3], [-1, 3], [-3, 1]] as const;

/** 누가 심지 않아도 늘 서 있는 큰 과일나무. 땅의 나무와 섞이지 않게 흙 자리와 꽃덤불을 두르지 않는다. */
export const ORCHARD_WILD: readonly (readonly [x: number, y: number, kind: 'apple' | 'tangerine' | 'cherry' | 'pear' | 'peach' | 'persimmon'])[] = [
  [12, 24, 'apple'], [2, 32, 'persimmon'], [4, 16, 'cherry'], [15, 32, 'pear'],
  [1, 39, 'apple'], [7, 51, 'tangerine'], [24, 34, 'peach'], [37, 32, 'apple'],
  [5, 4, 'peach'], [11, 4, 'pear'], [34, 1, 'cherry'], [47, 2, 'tangerine'], [38, 14, 'persimmon'],
  [42, 22, 'tangerine'], [53, 12, 'apple'], [53, 34, 'pear'], [54, 40, 'cherry'],
];

type Point = readonly [x: number, y: number];

/** 땅 하나. (x, y)는 가운데 칸이다. */
export interface OrchardLot extends Tile {
  no: number;
  /** 뜰의 두 반지름(칸). 둥근 것에 길쭉한 것을 섞는다. */
  rx: number;
  ry: number;
  /** 아치가 선 자리(칸 좌표, 뜰의 가장자리)와 아치가 보는 방향, 가운데에서 본 각도 */
  gate: { x: number; y: number; dx: number; dy: number; angle: number };
  /** 나무가 서는 칸들 */
  slots: readonly Tile[];
}

/** [가운데 x, y, 아치가 보는 방향, 두 반지름] 어귀에서 가까운 차례 */
type Side = 'n' | 's' | 'w' | 'e';
const PLOTS: readonly (readonly [x: number, y: number, side: Side, rx: number, ry: number])[] = [
  [6, 11, 's', 4.4, 4.2],
  [6, 36, 'e', 4.3, 4.6],
  [17, 27, 'n', 4.7, 4.2],
  [7, 45, 'e', 4.2, 4.2],
  [16, 9, 'e', 4.2, 4.5],
  [17, 38, 's', 4.5, 4.3],
  [24, 16, 'w', 4.4, 4.2],
  [15, 49, 'n', 4.2, 4.2],
  [27, 29, 'n', 4.4, 4.3],
  [26, 39, 's', 4.3, 4.3],
  [24, 49, 'n', 4.3, 4.2],
  [33, 9, 'w', 4.3, 4.5],
  [33, 49, 'n', 4.3, 4.2],
  [38, 25, 'n', 4.1, 4.5],
  [38, 38, 's', 4.5, 4.2],
  [42, 49, 'n', 4.3, 4.2],
  [50, 17, 'w', 4.1, 4.1],
  [48, 8, 's', 4.1, 4.2],
  [50, 26, 'w', 4.1, 4.1],
  [50, 44, 'w', 4.1, 4.2],
];

const FACING: Record<Side, Point> = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

/** 가운데에서 각도 쪽으로 뜰의 가장자리까지의 거리(칸) */
export function lotRadius({ rx, ry }: Pick<OrchardLot, 'rx' | 'ry'>, angle: number) {
  return (rx * ry) / Math.hypot(ry * Math.cos(angle), rx * Math.sin(angle));
}

export const LOTS: readonly OrchardLot[] = PLOTS.map(([x, y, side, rx, ry], i) => {
  const [dx, dy] = FACING[side];
  const angle = Math.atan2(dy, dx);
  const r = lotRadius({ rx, ry }, angle);
  return {
    no: i + 1, x, y, rx, ry,
    gate: { x: x + 0.5 + Math.cos(angle) * r, y: y + 0.5 + Math.sin(angle) * r, dx, dy, angle },
    slots: RING.map(([ox, oy]) => ({ x: x + ox, y: y + oy })),
  };
});

/** 점(칸 좌표)이 뜰의 가장자리에서 안쪽으로 얼마나 들어왔는지(칸). 밖이면 음수 */
export function lotDepth(lot: OrchardLot, gx: number, gy: number) {
  const dx = gx - lot.x - 0.5;
  const dy = gy - lot.y - 0.5;
  return lotRadius(lot, Math.atan2(dy, dx)) - Math.hypot(dx, dy);
}

const cells = new Map<number, OrchardLot>();
for (const lot of LOTS) for (let y = lot.y - 5; y <= lot.y + 5; y++) for (let x = lot.x - 5; x <= lot.x + 5; x++) if (lotDepth(lot, x + 0.5, y + 0.5) >= 0) cells.set(x + y * 64, lot);
/** 이 칸이 든 땅 */
export const lotAt = (x: number, y: number) => cells.get(x + y * 64);
