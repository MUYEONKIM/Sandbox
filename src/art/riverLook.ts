import type { HillLook, LookPoint } from './hillLook';
import { hash2 } from './pixels';

/**
 * 강변의 겉모습(2026-12-25): 나무 데크, 붉은 자전거길, 모래빛 산책로 돌, 깎은 둑 잔디, 억새가 자란 빈 땅, 돌 물가. hillLook.ts에서는 타입만 가져온다.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값). 맵 이름은 모른다.
 *   1 나무 데크(덧값 0은 널이 x로, 1은 y로 뻗음)   2 자전거길(x로 뻗음. 덧값 = 길을 가로질러 몇째 칸인지, 두 칸 폭)
 *   3 산책로 돌   4 깎은 잔디(둑 비탈과 둔치)   5 돌 물가(큰 판석)   6 다리 그늘(짙은 판석)   7 모래와 자갈
 * 값이 0인 칸(적지 않은 칸)은 억새가 섞인 풀밭이다.
 */
export const RIVER = { deck: 1, bike: 2, walk: 3, lawn: 4, quay: 5, shade: 6, sand: 7 } as const;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const PLANK = [0xc49a6a, 0xba8f60, 0xcda575, 0xb08557, 0xc7a27a];
const PLANK_GAP = 0x7d5c3c;
const NAIL = 0x6a4c30;
const BIKE = [0xb9634e, 0xb05b47, 0xc16b56, 0xa85542];
const BIKE_LINE = 0xf1e9d8;
const BIKE_EDGE = 0x8a4636;
const PAVE = [0xe2d3b4, 0xd9c9a8, 0xe9dcc0, 0xd0bf9d, 0xdccaa6];
const PAVE_GAP = 0xab9972;
const LAWN = [0x8fbf62, 0x86b65a, 0x98c76b, 0x80b055];
const MEADOW = [0xa9b86a, 0xb4bf72, 0x9fae60, 0xbdc47c];
const MEADOW_DARK = 0x86984f;
const STRAW = [0xd9c88f, 0xe4d6a4, 0xcbb97e];
const BLOOM = [0xffffff, 0xfff0b0, 0xf4c6d0];
const SLAB = [0xcfc8b8, 0xc4bcab, 0xd9d3c5, 0xb9b1a0];
const SLAB_GAP = 0x8d8573;
const DARK = [0x9d998f, 0x949086, 0xa6a298, 0x8b877d];
const DARK_GAP = 0x66635c;
const SAND = [0xe6d7ac, 0xdecd9e, 0xeee1bb];
const PEBBLE = [0xcfc8b8, 0xbdb6a6, 0xdcd6c8, 0xa9a394];
const WET = 0x8f9f72;

/** 큰 판석: 한 칸에 n장, 줄마다 반 장씩 어긋난다 */
function slab(gx: number, gy: number, n: number, colors: readonly number[], gap: number, h: number) {
  const row = Math.floor(gy * n);
  const u = gx * n + (row & 1) * 0.5;
  if (frac(u) < 0.07 || frac(gy * n) < 0.07) return gap;
  const c = pick(colors, hash2(Math.floor(u) + 11, row + 5) * 0.999);
  return h > 0.965 ? shade(c, 0.9) : c;
}

function meadow(p: LookPoint) {
  const { sx, sy, h } = p;
  if (p.foot < 0.2) return MEADOW_DARK;
  // 억새 이삭: 군데군데 밝은 짚빛 점이 모여 있다
  if (p.fine > 0.62 && hash2(sx >> 1, sy) > 0.72) return pick(STRAW, hash2(sy, sx >> 1));
  if (h > 0.996) return pick(BLOOM, hash2(sy, sx));
  if (h < 0.06) return MEADOW_DARK;
  return pick(MEADOW, p.wide * 0.6 + p.fine * 0.3 + h * 0.1);
}

function ground(p: LookPoint): number {
  const { gx, gy, sx, sy, h } = p;
  if (p.out) {
    // 맵 밖: 길 끝에서 나가는 길은 산책로 돌, 그 밖은 억새 풀밭
    // p.path = 길 반폭(맵의 pathHalf 3.6) - 길 가운데에서의 거리(칸)
    const d = 3.6 - p.path;
    if (d < 1.5) return slab(gx, gy, 2, PAVE, PAVE_GAP, h);
    if (d < 1.62) return PAVE_GAP;
    return meadow(p);
  }
  const kind = p.built ?? 0;
  const type = kind >> 4;
  const sub = kind & 15;
  if (type === RIVER.deck) {
    // 널 한 장은 칸의 1/4 폭, 길이 두 칸. 이음매에 못 두 개
    const across = sub === 1 ? gx : gy;
    const along = sub === 1 ? gy : gx;
    const row = Math.floor(across * 4);
    const u = along / 2 + hash2(row, 7) * 0.9;
    if (frac(across * 4) < 0.13) return PLANK_GAP;
    if (frac(u) < 0.02) return PLANK_GAP;
    if (frac(u) < 0.05 && Math.abs(frac(across * 4) - 0.56) > 0.2) return NAIL;
    const c = pick(PLANK, hash2(Math.floor(u) + 3, row + 17) * 0.999);
    return h > 0.93 ? shade(c, 0.92) : frac(across * 4) > 0.82 ? shade(c, 0.94) : c;
  }
  if (type === RIVER.bike) {
    const a = sub + frac(gy);
    if (a < 0.08 || a > 1.92) return BIKE_EDGE;
    if (Math.abs(a - 1) < 0.045 && frac(gx / 1.5) < 0.6) return BIKE_LINE;
    const c = pick(BIKE, hash2(sx >> 1, sy) * 0.999);
    return h > 0.985 ? shade(c, 1.12) : c;
  }
  if (type === RIVER.walk) return slab(gx, gy, 2, PAVE, PAVE_GAP, h);
  if (type === RIVER.quay) return slab(gx, gy, 1, SLAB, SLAB_GAP, h);
  if (type === RIVER.shade) return slab(gx, gy, 1, DARK, DARK_GAP, h);
  if (type === RIVER.sand) {
    if (h > 0.9) return pick(PEBBLE, hash2(sy, sx));
    return pick(SAND, hash2(sx >> 1, sy) * 0.999);
  }
  if (type === RIVER.lawn) {
    if (h > 0.995) return pick(BLOOM, hash2(sy, sx));
    const band = frac((gx + gy) * 0.5) < 0.5 ? 1 : 0.955;
    return shade(pick(LAWN, hash2(sx >> 1, sy >> 1) * 0.999), band);
  }
  // 물가: 젖은 풀과 자갈 띠
  if (p.near < 0.1) return h > 0.5 ? pick(PEBBLE, hash2(sx >> 1, sy)) : WET;
  if (p.near < 0.26 && hash2(sx >> 1, sy >> 1) > 0.3 + p.near * 2.2) return pick(PEBBLE, hash2(sy >> 1, sx >> 1));
  return meadow(p);
}

export const river: HillLook = {
  ground,
  straightRoads: true,
  street: { brick: false, kind: 'river' },
  bank: [0xcfc8b8, 0xbdb6a6, 0xa9a394],
  // 큰 다리: 밝은 화강암 상판과 잿빛 교각
  archBridge: { deck: [0xd9d6cf, 0xcfccc4, 0xe2dfd9], stone: [0xbfbab0, 0xb3aea3, 0xc9c5bc], joint: 0x7f7a70, cap: 0xeeebe5 },
  water: { shallow: 0x9ad0cf, mid: 0x5aa3b8, deep: 0x4f98b2, foam: 0xeef8f5, foamWide: 0.06 },
  cliff: {
    tuft: [0x8fbf62, 0x80b055, 0x98c76b],
    vine: [0x6f9f4a, 0x639340, 0x80ae58],
    dirt: [0xc9bda6, 0xbdb19a, 0xd3c8b2, 0xb1a58e],
    rock: [0xd3c8b2, 0xb1a58e],
    masonry: true,
    crag: [0xbab09c, 0xaea490, 0xc5bca9, 0xa29884],
    joint: 0x7d735f,
    built: { kind: 'ashlar', colors: [0xcfc6b2, 0xc4baa5, 0xd8d0be, 0xb9af9a], joint: 0x8a806c, cap: 0xe6dfd0 },
  },
  stairs: [0xddd5c3, 0xd1c8b5, 0xe6dfd0],
  rim: [MEADOW[0], MEADOW[1]],
};
