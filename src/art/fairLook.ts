import type { HillLook, LookPoint } from './hillLook';
import { hash2 } from './pixels';

/**
 * 놀이동산의 겉모습(2026-12-25): 크림빛 광장 돌, 붉은 벽돌 길, 청록과 크림 바둑판(놀이 기구 둘레), 깎은 잔디, 자갈. hillLook.ts에서는 타입만 가져온다.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값). 맵 이름은 모른다.
 *   1 광장 돌(크림빛 판석, 네 칸마다 붉은 마름모)   2 붉은 벽돌 길   3 바둑판(청록과 크림)   4 깎은 잔디   5 자갈
 * 값이 0인 칸(적지 않은 칸)은 꽃이 섞인 풀밭이다.
 */
export const FAIR = { plaza: 1, brick: 2, check: 3, lawn: 4, gravel: 5, track: 6 } as const;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const PAVE = [0xf0e2c4, 0xe8d9b8, 0xf5ead0, 0xe1d1ae];
const PAVE_GAP = 0xb8a47c;
const RED = [0xc9503f, 0xbf4838, 0xd25a48];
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
  if (h > 0.18 && hash2(sx >> 4, sy >> 3) > 0.87 && hash2(sx >> 2, sy >> 1) > 0.28) return h > 0.48 ? 0xfffdf5 : 0xdbeaf1;
  if (p.foot < 0.2) return GRASS_DARK;
  if (h > 0.99) return pick(BLOOM, hash2(sy, sx));
  if (h < 0.05) return GRASS_DARK;
  return pick(GRASS, p.wide * 0.6 + p.fine * 0.3 + h * 0.1);
}

function plaza(gx: number, gy: number, h: number) {
  // 한 칸에 두 장. 네 칸마다 모서리에 붉은 마름모 하나
  const u = frac(gx / 4) * 4;
  const v = frac(gy / 4) * 4;
  if (Math.abs(u - 2) + Math.abs(v - 2) < 0.42) return pick(RED, h);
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
  archBridge: { deck: [0xd9d6cf, 0xcfccc4, 0xe2dfd9], stone: [0xbfbab0, 0xb3aea3, 0xc9c5bc], joint: 0x7f7a70, cap: 0xeeebe5 },
  water: { shallow: 0x9ad0cf, mid: 0x5aa3b8, deep: 0x4f98b2, foam: 0xeef8f5, foamWide: 0.06 },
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
