import type { HillLook, LookPoint } from './hillLook';
import { FAIRGATE } from '../game/hills/fairgate';
import { hash2 } from './pixels';

/**
 * 놀이동산의 겉모습(2026-12-25): 크림빛 광장 돌, 붉은 벽돌 길, 청록과 크림 바둑판(놀이 기구 둘레), 깎은 잔디, 자갈. hillLook.ts에서는 타입만 가져온다.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값).
 *   1 광장 돌(크림빛 판석)   2 붉은 벽돌 길   3 바둑판(청록과 크림)   4 깎은 잔디   5 자갈
 * 값이 0인 칸(적지 않은 칸)은 꽃이 섞인 풀밭이다.
 */
export const FAIR = { plaza: 1, brick: 2, check: 3, lawn: 4, gravel: 5, track: 6 } as const;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const PAVE = [0xf0e2c4, 0xe8d9b8, 0xf5ead0, 0xe1d1ae];
const PAVE_GAP = 0xb8a47c;
const BRICK = [0xc0604a, 0xb65743, 0xc96a53, 0xad503d, 0xbb5c48];
const BRICK_GAP = 0x8a4333;
const TEAL = [0x4f9f9a, 0x489590, 0x57a8a2];
const CREAM = [0xf3e8cf, 0xece0c4, 0xf8efdb];
const CHECK_GAP = 0x3d7d79;
const LAWN = [0x8ec466, 0x85bb5e, 0x97cc6f, 0x7fb559];
const GRASS = [0x9cc56c, 0x93bd64, 0xa5cd76, 0x8ab65c];
const GRASS_DARK = 0x74a04c;
const BLOOM = [0xffffff, 0xffe27a, 0xf06a5a, 0xfff0b0];
const GRAVEL = [0xe2d6ba, 0xd8cbac, 0xebe0c8, 0xcdbf9e];

function meadow(p: LookPoint) {
  const { sx, sy, h } = p;
  if (p.foot < 0.2) return GRASS_DARK;
  if (h > 0.99) return pick(BLOOM, hash2(sy, sx));
  if (h < 0.05) return GRASS_DARK;
  return pick(GRASS, p.wide * 0.6 + p.fine * 0.3 + h * 0.1);
}

export function plaza(gx: number, gy: number, h: number) {
  if (frac(gx * 2) < 0.07 || frac(gy * 2) < 0.07) return PAVE_GAP;
  const c = pick(PAVE, hash2(Math.floor(gx * 2) + 11, Math.floor(gy * 2) + 5) * 0.999);
  return h > 0.965 ? shade(c, 0.92) : c;
}

function brick(gx: number, gy: number, h: number) {
  // 벽돌 한 장은 반 칸 × 1/4 칸, 줄마다 반 장 어긋난다
  const row = Math.floor(gy * 4);
  const u = gx * 2 + (row & 1) * 0.5;
  if (frac(u) < 0.08 || frac(gy * 4) < 0.14) return BRICK_GAP;
  const c = pick(BRICK, hash2(Math.floor(u) + 3, row + 17) * 0.999);
  return h > 0.95 ? shade(c, 0.9) : c;
}

// 나무 밑동과 화단 가장자리에만 눈이 남는다.
const snow = new Uint8Array(10000);
for (const t of [...FAIRGATE.trees, ...(FAIRGATE.props ?? [])]) {
  if (t.sprite === 'city/fr-bed') snow[t.x + 100 * t.y] = snow[t.x + 1 + 100 * t.y] = 2;
  else if (/tree-|willow/.test(t.sprite)) snow[t.x + 100 * t.y] = 1;
}

function rosette(x: number, y: number, radius: number, h: number) {
  const r = Math.sqrt(x * x + y * y) / radius;
  if (r > 1) return;
  const a = Math.atan2(y, x) * 4 / Math.PI;
  const spoke = Math.abs(frac(a + 0.5) - 0.5);
  const edge = Math.abs(r - 0.95) < 0.014 || Math.abs(r - 0.78) < 0.014 || Math.abs(r - 0.17) < 0.02;
  if (edge || frac(a * 4) < 0.045 && r > 0.78) return 0xa5763a;
  const c = r > 0.95 || r < 0.17 ? 0xe7b355 : r > 0.78 ? spoke < 0.25 ? 0x438e91 : 0x60b5ac
    : r < 0.77 - spoke * 0.96 ? frac(a) < 0.5 ? 0xe2bd77 : 0xf3d99c : 0xfff3d6;
  return h < 0.17 ? shade(c, 0.95) : c;
}

// 물과 땅이 같은 원을 그린다. 발판, 이동 판정은 원래 칸 그대로다.
function quay(r: number, gx: number, gy: number, h: number) {
  if (r < 12.94) return r > 12.83 + h * 0.06 ? 0xe5f5ec : h < 0.5 ? 0x95cecf : 0x99d1d1;
  if (r < 13.07) return 0x9c8a67;
  if (r < 13.37) return r > 13.3 ? 0xb89d71 : 0xffefc8;
  return plaza(gx, gy, h);
}

function ground(p: LookPoint): number {
  const { gx, gy, sx, sy, h } = p;
  if (p.out) {
    // 맵 밖: 길 끝에서 나가는 길은 붉은 벽돌, 그 밖은 풀밭. p.path = 길 반폭(3.6) - 길 가운데에서의 거리(칸)
    const d = 3.6 - p.path;
    if (d < 1.5) return brick(gx, gy, h);
    if (d < 1.62) return BRICK_GAP;
    return meadow(p);
  }
  const type = (p.built ?? 0) >> 4;
  const drift = snow[Math.floor(gx) + Math.floor(gy) * 100];
  if (drift) {
    const x = frac(gx) - 0.5;
    const y = frac(gy) - (drift === 1 ? 0.57 : 0.84);
    const d = x * x * (drift === 1 ? 1 : 0.24) + y * y * (drift === 1 ? 1.6 : 4)
      + hash2(sx >> 2, sy >> 1) * 0.08;
    if (d < 0.2) return d > 0.15 ? 0xcddfe7 : h < 0.3 ? 0xeaf2f4 : 0xfffdf5;
  }
  const x = gx - 50;
  const y = gy - 39.5;
  if (Math.abs(x) < 5 && gy >= 52) {
    const medallion = gy < 62 ? rosette(x, gy - 56.5, 3.35, h) : gy > 85 ? rosette(x + 0.5, gy - 91.5, 4.4, h) : undefined;
    if (medallion !== undefined) return medallion;
  }
  const rr = x * x + y * y;
  if (rr > 144 && rr < 324 || gy >= 55 && gy < 88 && Math.abs(x) <= 3.5) {
    const r = Math.sqrt(rr);
    if (r < 13.65) return quay(r, gx, gy, h);
    const edge = Math.min(Math.abs(r - 15.85) - 0.9, gy >= 55 && gy < 88 ? Math.abs(x) - 2.7 : 100);
    if (edge < 0) return brick(gx, gy, h);
    if (edge < 0.5) return edge < 0.09 || edge > 0.41 ? 0xbb904d : 0xfff1cc;
    return plaza(gx, gy, h);
  }
  if (type === FAIR.track) {
    const axis = (p.built ?? 0) & 3;
    const rail = (v: number) => Math.abs(Math.abs(frac(v) - 0.5) - 0.29);
    const edge = Math.min(axis & 1 ? rail(gx) : 1, axis & 2 ? rail(gy) : 1);
    if (edge < 0.065) return edge < 0.032 ? 0xe8d4a8 : 0x544541;
    return frac((axis & 1 ? gy : gx) * 2) < 0.55 ? 0x896048 : pick(GRAVEL, h);
  }
  if (type === FAIR.plaza) return plaza(gx, gy, h);
  if (type === FAIR.brick) return brick(gx, gy, h);
  if (type === FAIR.check) {
    if (frac(gx) < 0.05 || frac(gy) < 0.05) return CHECK_GAP;
    return pick((Math.floor(gx) + Math.floor(gy)) & 1 ? TEAL : CREAM, hash2(sx >> 1, sy >> 1) * 0.999);
  }
  if (type === FAIR.lawn) {
    if (h > 0.994) return pick(BLOOM, hash2(sy, sx));
    const band = frac((gx + gy) * 0.5) < 0.5 ? 1 : 0.955;
    return shade(pick(LAWN, hash2(sx >> 1, sy >> 1) * 0.999), band);
  }
  if (type === FAIR.gravel) return h > 0.93 ? shade(pick(GRAVEL, hash2(sy, sx)), 0.88) : pick(GRAVEL, hash2(sx >> 1, sy) * 0.999);
  return meadow(p);
}

export const fair: HillLook = {
  ground,
  straightRoads: true,
  street: { brick: false, kind: 'fair' },
  bank: [0xd9cfb8, 0xc9bea6, 0xb5aa92],
  bankAt(gx, gy, h) {
    const rr = (gx - 50) ** 2 + (gy - 39.5) ** 2;
    if (rr > 144 && rr < 196) return quay(Math.sqrt(rr), gx, gy, h);
  },
  archBridge: { deck: [0xf2dbad, 0xeed3a1, 0xffebc4], stone: [0xd79a3d, 0xb6772d, 0xe9b957], joint: 0x885524, cap: 0xffdf83 },
  water: { shallow: 0x9ad0cf, mid: 0x5aa3b8, deep: 0x4f98b2, foam: 0xeef8f5, foamWide: 0.06,
    bed(p) {
      const rr = (p.gx - 50) ** 2 + (p.gy - 39.5) ** 2;
      if (rr < 144 || rr > 196) return p.c;
      p.dry = true;
      return quay(Math.sqrt(rr), p.gx, p.gy, p.h);
    },
  },
  cliff: {
    tuft: [0x8ec466, 0x7fb559, 0x97cc6f],
    vine: [0x6f9f4a, 0x639340, 0x80ae58],
    dirt: [0xd6c8ab, 0xcabb9d, 0xdfd3b9, 0xbdae90],
    rock: [0xdfd3b9, 0xbdae90],
    masonry: true,
    crag: [0xc9bda3, 0xbdb096, 0xd3c8b0, 0xb0a389],
    joint: 0x857a62,
    built: { kind: 'ashlar', colors: [0xe6dcc4, 0xdacfb5, 0xeee6d2, 0xcfc3a8], joint: 0x9a8e74, cap: 0xf6f0e0 },
  },
  stairs: [0xe9e0cb, 0xddd3bc, 0xf1ead9],
  rim: [GRASS[0], GRASS[1]],
};
