import type { HillMap } from '../hillMaps';
import { lotDepth, LOTS, ORCHARD_OLDTREE, ORCHARD_WILD, ORCHARD_SIZE, ORCHARD_STALL } from '../orchardPlan';

/**
 * 과수원(2026-12-29 "언덕의 과일 숲"): 둥근 언덕 세 단 위에 꽃덤불을 두른 둥근 뜰들이 흩어져 있고, 굽은 흙길 하나가 서쪽 어귀에서 꼭대기의 늙은 사과나무까지 돌아 올라간다.
 * 단의 모양은 아래의 점들을 잇는 부드러운 곡선이다. 뜰의 덤불과 아치, 흙 자리는 주인에 따라 달라져 orchardView.ts가 그린다.
 */
const { w: W, h: H } = ORCHARD_SIZE;
type Point = readonly [x: number, y: number];

/** 닫힌 곡선(점마다 지나가는 스플라인) */
function loop(points: readonly Point[]) {
  const out: Point[] = [];
  points.forEach((b, i) => {
    const n = points.length;
    const a = points[(i + n - 1) % n];
    const c = points[(i + 1) % n];
    const d = points[(i + 2) % n];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([at(0), at(1)]);
    }
  });
  return out;
}
const within = (ring: readonly Point[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};
const reach = (points: readonly Point[], x: number, y: number) => {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const dx = points[i][0] - ax;
    const dy = points[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
};

const TOP = loop([[11.2, 5], [10.6, 9], [13, 15], [18, 19], [25, 21.6], [32, 19.6], [37.5, 15.5], [40.6, 9], [39.6, 3.4], [34, 1.4], [22, 1.2], [14, 1.8]]);
const MID = loop([[4, 17.4], [11.5, 19.4], [13, 24], [13.4, 30], [18, 33], [27, 34.4], [36, 32.4], [44, 31], [50, 31.4], [54.4, 28.4], [55.4, 14], [54.6, 3], [49, 0.8], [30, 0.6], [8, 0.8], [1.8, 3], [0.8, 9], [1, 15]]);
/** 꼭대기 샘에서 흘러내려 굽이굽이 연못에 닿는 개울. 폭은 군데군데 다르다. */
const BROOK: readonly Point[] = loop([[28.4, 3.9], [30, 3.4], [32.5, 2.9], [35, 3.3], [38, 3], [41, 4.3], [42.8, 6.6], [42.6, 9], [42.9, 11.6], [40.9, 14.6], [43, 17.2], [42.8, 20.4], [44.9, 23.4], [43.6, 26.6], [45.6, 29], [45.2, 31.4], [47, 34], [47.6, 36]]).slice(8, -8);
const wetness = (px: number, py: number) => reach(BROOK, px, py) - 0.98 - 0.3 * Math.sin(px * 0.9 + py * 1.3);
const inPond = (px: number, py: number) => {
  const dx = (px - 48.4) / 4.7;
  const dy = (py - 36.6) / 3.4;
  return Math.hypot(dx, dy) < 0.94 + 0.1 * Math.sin(Math.atan2(dy, dx) * 3 + 1);
};
/** 돌담을 뚫고 북쪽으로 오르는 계단(세 칸 폭): 왼쪽 칸 x, 줄 y, 오른 단 */
const STAIRS: readonly (readonly [x: number, y: number, level: number])[] = [[8, 18, 1], [31, 33, 1], [17, 18, 2], [29, 20, 2]];
/** 꼭대기에서 동쪽으로 내려가는 계단: 칸 x, 위쪽 줄 y */
const EAST = { x: 40, y: 9 };
/** 어귀 마당에서 동쪽으로 바로 오르는 계단 */
const YARD = { x: 13, y: 20 };
/** 가운데 단의 개울을 건너는 다리의 줄들 */
const BRIDGES = [9, 10, 11, 18, 19, 20];

/** 맵 밖(숲과 눈 덮인 비탈): 네 귀를 크게 둥글리고 변도 완만하게 굽혀 언덕의 바깥선이 둥글게 보인다. 어귀 앞은 곧다. */
const CORNER = 14;
const outside = (x: number, y: number) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return true;
  const px = x + 0.5;
  const py = y + 0.5;
  const bay = Math.abs(py - 25) < 6 && px < 8 ? 0 : (py > 40 || px > 40 ? 0.2 : 0.55) * (1 + Math.sin(px * 0.31 + py * 0.37 + 0.6));
  const ex = Math.min(px, W - px) - bay;
  const ey = Math.min(py, H - py) - bay;
  return ex < CORNER && ey < CORNER ? Math.hypot(CORNER - ex, CORNER - ey) > CORNER : Math.min(ex, ey) < 0;
};
const rim = (x: number, y: number) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => outside(x + dx, y + dy)));
const cells: number[][] = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => {
  const px = x + 0.5;
  const py = y + 0.5;
  // 맵의 맨 끝 칸은 모두 0단이라 바깥 땅으로 돌담이 이어지지 않는다.
  if (rim(x, y)) return 0;
  return within(TOP, px, py) ? 2 : within(MID, px, py) ? 1 : 0;
}));
for (const [x0, y0, level] of STAIRS) {
  for (let x = x0 - 1; x <= x0 + 3; x++) for (let y = y0 - 2; y <= y0 + 2; y++) cells[y][x] = y < y0 || (y === y0 && (x < x0 || x > x0 + 2)) ? level : level - 1;
}
for (let y = EAST.y - 1; y <= EAST.y + 3; y++) for (let x = EAST.x - 2; x <= EAST.x + 1; x++) cells[y][x] = x < EAST.x || (x === EAST.x && (y < EAST.y || y > EAST.y + 2)) ? 2 : 1;
for (let y = YARD.y - 1; y <= YARD.y + 3; y++) for (let x = YARD.x - 1; x <= YARD.x + 2; x++) cells[y][x] = x > YARD.x || (x === YARD.x && (y < YARD.y || y > YARD.y + 2)) ? 1 : 0;
const rows = cells.map((line, y) => line.map((level, x) => {
  if (outside(x, y)) return ' ';
  const px = x + 0.5;
  const py = y + 0.5;
  if (STAIRS.some(([sx, sy]) => y === sy && x >= sx && x < sx + 3)) return 'n';
  if (x === EAST.x && y >= EAST.y && y < EAST.y + 3) return 'w';
  if (x === YARD.x && y >= YARD.y && y < YARD.y + 3) return 'e';
  if (wetness(px, py) < 0 || inPond(px, py)) return level === 1 && BRIDGES.includes(y) ? 'A' : '~ab'[level];
  return '.12'[level];
}).join(''));

type OrchardProp = 'press' | 'cart' | 'picnic' | 'basket' | 'sack' | 'can' | 'oldtree';
const prop = (kind: OrchardProp, x: number, y: number, w = 1, d = 1) => ({ sprite: `orchard/place/${kind}` as const, x, y, w, d });

/** 뜰의 아치에서 큰길까지 잇는 짧은 길 */
const lane = (no: number, x: number, y: number): [number, number][] => {
  const { gate } = LOTS[no - 1];
  return [[gate.x - gate.dx, gate.y - gate.dy], [gate.x + gate.dx * 0.8, gate.y + gate.dy * 0.8], [x, y]];
};

const PATHS: [number, number][][] = [
  // 어귀에서 꼭대기까지
  [[0, 25], [5, 25.3], [8.4, 23.6], [9.5, 20.5], [9.5, 18.5], [10, 17.2], [12.4, 17.6], [15, 19.6], [17.4, 20.6], [18.5, 19], [18.6, 16.5], [20, 12.5], [22.4, 10.2], [25.5, 9.6], [28.6, 10.4], [30.2, 13.5], [30.4, 17], [30.5, 20.5], [30.4, 22.6]],
  // 가운데 단을 도는 길
  [[17.4, 20.8], [21, 22.6], [26, 23.4], [31, 23], [34.6, 21], [38, 19.6], [43, 19.5], [45.7, 19.6]],
  [[30.2, 13.2], [33, 15.2], [36.4, 14.4], [38.6, 11.2], [40.5, 10.5], [45.6, 10.4]],
  [[45.4, 9.6], [45.4, 12], [45.4, 16.8], [45.8, 22.8]],
  [[31.4, 23.4], [33, 26.5], [32.6, 30.5], [32.5, 33.5], [32.4, 38], [32.2, 43.4]],
  [[7, 24.8], [10.4, 23], [13.5, 21.6], [17, 21.2]],
  // 아래 단
  [[6.6, 25.6], [9.6, 28.4], [11.6, 32], [11.7, 38], [12.4, 42], [16, 43.8], [22, 44.1], [28, 43.7], [34, 43.2], [40, 43.6], [44.6, 42.9]],
  lane(1, 9, 17), lane(2, 11.5, 33.6), lane(3, 19.4, 21.8), lane(4, 13, 43), lane(5, 20.4, 11.8), lane(6, 14.6, 43.6), lane(7, 19.8, 13.4), lane(8, 17.8, 44), lane(9, 25, 23.4),
  lane(10, 28.4, 43.8), lane(11, 26.6, 44), lane(12, 28.6, 11.4), lane(13, 35.6, 43.4), lane(14, 36, 20.4), lane(15, 40.4, 43.6), lane(16, 44.6, 43.4), lane(17, 45.6, 12.2), lane(18, 45.4, 13.6), lane(19, 45.8, 22.6), lane(20, 44.4, 43),
];

/** 두 정수에서 고르게 섞인 0~1 */
const pick = (x: number, y: number, seed: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
const LAMPS: readonly Point[] = [[2, 23], [7, 19], [12, 28], [16, 20], [28, 19], [27, 11], [30, 34], [36, 18], [41, 17], [39, 16], [34, 42], [19, 42]];
const HOUSES: readonly Point[] = [[11, 16], [35, 30], [21, 34], [41, 34], [2, 41]];
/** 빈 풀밭의 들꽃과 덤불, 물가의 갈대. 길과 뜰, 계단 앞은 비운다. */
const PLANTS = (() => {
  const out: { sprite: 'ruin/fm-shrub' | 'ruin/fm-berry' | 'ruin/fm-daisies' | 'ruin/fm-tulips' | 'ruin/fm-lavender' | 'ruin/fm-apples' | 'ruin/fm-rock' | 'ruin/fm-reeds' | 'ruin/fm-lamp' | 'ruin/fm-birdhouse'; x: number; y: number }[] = [
    ...LAMPS.map(([x, y]) => ({ sprite: 'ruin/fm-lamp' as const, x, y })),
    ...HOUSES.map(([x, y]) => ({ sprite: 'ruin/fm-birdhouse' as const, x, y })),
  ];
  const yard = [ORCHARD_OLDTREE, { x: 1, y: 19, w: 12, d: 11 }, { x: 39, y: 30, w: 4, d: 4 }];
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      if (!/[.12]/.test(rows[y][x])) continue;
      if (PATHS.some((path) => reach(path, px, py) < 1.75) || LOTS.some((lot) => lotDepth(lot, px, py) > (rim(x, y) ? -0.5 : -0.85))) continue;
      if (yard.some((r) => x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.d)) continue;
      const near = (dx: number, dy: number) => rows[y + dy]?.[x + dx] ?? ' ';
      const sides = [near(1, 0), near(-1, 0), near(0, 1), near(0, -1)];
      const wet = sides.some((c) => /[~ab]/.test(c));
      // 물가의 바위와 갈대는 붙어 서기도 하고, 나머지는 한 칸씩 떨어뜨린다.
      const room = wet ? 1 : 2;
      if (out.some((o) => Math.abs(o.x - x) < room && Math.abs(o.y - y) < room) || ORCHARD_WILD.some(([wx, wy]) => Math.abs(wx - x) < 2 && Math.abs(wy - y) < 2)) continue;
      // 단의 가장자리와 돌담 밑, 맵 끝에는 덤불을 더 놓는다.
      const edge = sides.some((c) => c !== rows[y][x]);
      const n = pick(x, y, 3);
      // 바위가 줄지어 서지 않게 이미 옆에 하나 있으면 드물게만 놓는다.
      const beside = wet && out.some((o) => Math.abs(o.x - x) < 2 && Math.abs(o.y - y) < 2);
      if (n > (beside ? 0.16 : wet ? 0.5 : edge ? 0.5 : 0.24)) continue;
      const k = pick(x, y, 9);
      const sprite = wet ? (k < 0.55 && rows[y][x] === '.' ? 'ruin/fm-reeds' : k < 0.7 ? 'ruin/fm-rock' : k < 0.85 ? 'ruin/fm-shrub' : 'ruin/fm-daisies')
        : k < 0.24 ? 'ruin/fm-shrub' : k < 0.38 ? 'ruin/fm-berry' : k < 0.55 ? 'ruin/fm-daisies' : k < 0.7 ? 'ruin/fm-tulips' : k < 0.86 ? 'ruin/fm-lavender' : k < 0.94 ? 'ruin/fm-apples' : 'ruin/fm-rock';
      out.push({ sprite, x, y });
    }
  }
  return out;
})();

export const ORCHARD: HillMap = {
  info: { name: '과수원', color: 0x91ae56, accent: 0xe9ae53, links: {} },
  rows,
  exits: [{ side: 'west', from: 24, width: 2 }],
  paths: PATHS,
  pathHalf: 0.95,
  soils: [['dirt', 6.4, 24.6, 2.7], ['dirt', 9, 25.4, 2.2], ['dirt', 3, 25, 1.7], ['dirt', 25.4, 9.4, 1.7]],
  props: [
    { sprite: 'land/fm-stall', ...ORCHARD_STALL },
    prop('basket', 5, 22), prop('sack', 8, 22),
    prop('press', 2, 20, 2, 2), prop('cart', 10, 27, 2, 2), prop('can', 4, 21), prop('picnic', 40, 31, 2, 2),
    prop('oldtree', ORCHARD_OLDTREE.x, ORCHARD_OLDTREE.y, ORCHARD_OLDTREE.w, ORCHARD_OLDTREE.d),
  ],
  trees: PLANTS,
  outland: {
    fog: 0xc2d7b7, flat: true, smooth: true, square: true, dirtRoad: true,
    woods: [['land/fm-apple', 5], ['land/fm-oak', 3], ['ruin/fm-birch', 2], ['work-fruittree', 2]],
    brush: ['ruin/fm-shrub', 'ruin/fm-rock'],
    cover: 0.6, sides: { north: { rise: 0.3 }, east: { rise: 0.3 }, south: { rise: 0.2 } }, seed: 14,
  },
  thinSnow: [[ORCHARD_OLDTREE.x + 2.5, ORCHARD_OLDTREE.y + 2.5, 5], ...ORCHARD_WILD.map(([x, y]) => [x + 0.5, y + 0.5, 1.9] as const)],
  logStairs: true,
  offMap: true,
};
