import type { HillLook, LookPoint } from './hillLook';
import { hash2 } from './pixels';

/**
 * 호수가 있는 공원의 겉모습(2026-12-25): 깎은 잔디, 자갈 산책로, 둥근 광장의 돌 포장, 꽃밭, 돌다리 바닥, 물가의 자갈. hillLook.ts에서는 타입만 가져온다.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값). 맵 이름은 모른다.
 *   1 돌 타일(덧값 1은 객석의 넓은 판석)   3 돌다리와 그 계단 바닥   4 모래
 *   5~10 꽃밭(종류 − 5 = 꽃 빛깔 0~5): 덧값 = 꽃밭이 아닌 칸과 닿은 변(1 −x, 2 +x, 4 −y, 8 +y)에 낮은 돌 테두리
 * 둥근 광장은 칸이 아니라 가운데와 반지름(ROUNDS)으로 그려 테두리가 매끈하다. 맵 자료(공유 노트의 생성기)와 같은 값이다.
 * 산책로는 맵의 paths에서 가운데 SEEN 반폭만 자갈로 칠한다(맵의 pathHalf는 맵 밖 길까지 그리는 폭).
 */
export const PARK = { tile: 1, deck: 3, sand: 4, bed: 5 } as const;

/** 둥근 광장: 가운데 (칸 좌표)와 반지름 */
export const ROUNDS: readonly (readonly [number, number, number])[] = [
  [32.5, 47.5, 5.4],
  [32.5, 39.5, 3.5],
];
/** 두 광장과 남문, 다리를 잇는 곧은 길: 가운데 x와 반폭, y 범위 */
export const AXIS = { x: 32.5, half: 1.5, from: 34 };
/** 맵의 pathHalf와 그 안에서 자갈을 까는 반폭 */
const HALF = 1.5;
const SEEN = 1.05;
/** 길(LookPoint.path)에서 자갈이 시작되는 값 */
export const PATH_SEEN = HALF - SEEN;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const LAWN = [0x7cc35a, 0x74bb53, 0x85ca62, 0x6fb650];
const LAWN_DARK = 0x5a9f45;
const BLOOM = [0xffffff, 0xffe27a, 0xffb3c4, 0xfff3b0];
const GRAVEL = [0xe9dcc0, 0xe0d2b4, 0xf0e5cc, 0xd6c7a8, 0xe5d6b6];
const GRAVEL_DOT = [0xc9b998, 0xbfae8c, 0xf7eedb];
const EDGE = [0xbfb7a6, 0xb2aa99, 0xcbc4b4];
const EDGE_GAP = 0x8f8778;
const STONE = [0xf1e6cf, 0xe8dcc3, 0xf6eeda, 0xe2d5ba];
const STONE_GAP = 0xb9aa8c;
const BRICK = [0xd9916f, 0xcf8665, 0xe09c7b, 0xc67c5c];
const BRICK_GAP = 0xa8674c;
const RIM = [0xdcd6c8, 0xd0c9ba, 0xe6e1d5];
const SOIL = [0x6b5038, 0x74583e, 0x624832];
const LEAF = [0x4f9a3e, 0x5aa648, 0x468c38];
const SAND = [0xecdcae, 0xe4d2a0, 0xf2e5bd];
const PEBBLE = [0xcfc8b8, 0xbdb6a6, 0xdcd6c8, 0xa9a394];
const WET = 0x8fa37a;
/** 꽃밭 빛깔(덧값 0~5): 꽃 두 빛깔씩 */
const BEDS: readonly (readonly [number, number])[] = [
  [0xe8483f, 0xffd24a],
  [0xffffff, 0x6fa8e8],
  [0xff8f3a, 0xfff0a0],
  [0xf4a7b9, 0xffffff],
  [0xffd24a, 0xffffff],
  [0xd94a4a, 0xf4a7b9],
];

/** 둥근 광장의 포장: 동심원 띠와 방사 줄눈. 가운데에서의 거리 d, 반지름 r */
function round(gx: number, gy: number, cx: number, cy: number, d: number, r: number, h: number) {
  if (d > r - 0.3) {
    // 테두리 돌
    const a = Math.atan2(gy - cy, gx - cx) / (Math.PI * 2);
    if (d > r - 0.06 || d < r - 0.26 || frac(a * Math.round(r * 9)) < 0.07) return EDGE_GAP;
    return pick(RIM, hash2(Math.floor(a * Math.round(r * 9)) + 7, Math.round(r * 10)));
  }
  const band = d * 1.9;
  const ring = Math.floor(band);
  const n = Math.max(8, ring * 7);
  const a = (Math.atan2(gy - cy, gx - cx) / (Math.PI * 2) + 1) * n + (ring & 1) * 0.5;
  // 세 띠마다 붉은 벽돌 띠가 한 줄
  const red = ring % 3 === 2;
  if (frac(band) < 0.1 || frac(a) < (red ? 0.1 : 0.07)) return red ? BRICK_GAP : STONE_GAP;
  const c = pick(red ? BRICK : STONE, hash2(Math.floor(a) + ring * 31, ring + 5) * 0.999);
  return h > 0.97 ? shade(c, 0.92) : c;
}

/** 네모난 판석(n = 한 칸에 몇 장) */
function slab(gx: number, gy: number, n: number, colors: readonly number[], gap: number, h: number) {
  const row = Math.floor(gy * n);
  const u = gx * n + (row & 1) * 0.5;
  if (frac(u) < 0.07 * n || frac(gy * n) < 0.07 * n) return gap;
  const c = pick(colors, hash2(Math.floor(u) + 17, row + 3) * 0.999);
  return h > 0.97 ? shade(c, 0.92) : c;
}

function lawn(p: LookPoint) {
  const { gx, gy, sx, sy, h } = p;
  if (p.foot < 0.2) return LAWN_DARK;
  if (h > 0.9965) return pick(BLOOM, hash2(sy, sx));
  // 깎은 잔디: 넓은 줄무늬가 엇갈리고, 넓은 얼룩으로 조금씩 짙다.
  const band = frac((gx + gy) * 0.25) < 0.5 ? 1 : 0.955;
  const c = pick(LAWN, hash2(sx >> 1, sy >> 1) * 0.6 + p.wide * 0.4);
  return shade(c, band * (h < 0.05 ? 0.9 : 1) * (1 + p.level * 0.03));
}

function ground(p: LookPoint): number {
  const { gx, gy, sx, sy, h } = p;
  if (p.out) {
    // 맵 밖: 길 끝에서 나가는 길은 자갈길, 그 밖은 풀밭
    if (p.path > HALF - SEEN) return p.path < HALF - SEEN + 0.16 ? pick(EDGE, h) : h > 0.9 ? pick(GRAVEL_DOT, hash2(sy, sx)) : pick(GRAVEL, hash2(sx >> 1, sy) * 0.999);
    if (h > 0.997) return pick(BLOOM, hash2(sy, sx));
    return shade(pick(LAWN, p.fine * 0.5 + p.wide * 0.5), 0.93);
  }
  const kind = p.built ?? 0;
  const type = kind >> 4;
  const sub = kind & 15;
  if (type === PARK.deck) return slab(gx, gy, 2, RIM, EDGE_GAP, h);
  for (const [cx, cy, r] of ROUNDS) {
    const d = Math.hypot(gx - cx, gy - cy);
    if (d < r) return round(gx, gy, cx, cy, d, r, h);
  }
  if (gy >= AXIS.from && Math.abs(gx - AXIS.x) < AXIS.half) {
    const off = AXIS.half - Math.abs(gx - AXIS.x);
    if (off < 0.2) return off < 0.04 || off > 0.17 || frac(gy * 2) < 0.08 ? EDGE_GAP : pick(RIM, hash2(Math.floor(gy * 2), 3));
    return slab(gy, gx, 2, STONE, STONE_GAP, h);
  }
  if (type === PARK.tile) return sub === 1 ? slab(gx, gy, 1, RIM, EDGE_GAP, h) : slab(gx, gy, 2, STONE, STONE_GAP, h);
  if (type === PARK.sand) return h > 0.95 ? shade(pick(SAND, h), 0.9) : pick(SAND, hash2(sx >> 1, sy) * 0.999);
  if (p.path > HALF - SEEN) {
    // 자갈 산책로: 가장자리에 낮은 경계석, 안은 고운 자갈
    const inn = p.path - (HALF - SEEN);
    if (inn < 0.14) return inn < 0.03 ? EDGE_GAP : pick(EDGE, hash2(sx >> 2, sy >> 1));
    if (h > 0.9) return pick(GRAVEL_DOT, hash2(sy, sx));
    return pick(GRAVEL, hash2(sx >> 1, sy) * 0.7 + p.fine * 0.3);
  }
  if (type >= PARK.bed && type < PARK.bed + BEDS.length) {
    // 꽃밭: 낮은 돌 테두리와 흙 띠 안에 꽃이 줄지어 빽빽하다(한 칸에 네 줄, 줄마다 반 포기씩 어긋남).
    const fx = frac(gx);
    const fy = frac(gy);
    const edge = Math.min(sub & 1 ? fx : 9, sub & 2 ? 1 - fx : 9, sub & 4 ? fy : 9, sub & 8 ? 1 - fy : 9);
    if (edge < 0.13) return edge < 0.02 || edge > 0.11 || frac((sub & 3 && Math.min(fx, 1 - fx) === edge ? gy : gx) * 3) < 0.1 ? EDGE_GAP : pick(RIM, hash2(Math.floor(gx * 3), Math.floor(gy * 3)));
    if (edge < 0.2) return pick(SOIL, h);
    const [a, b] = BEDS[type - PARK.bed];
    const row = Math.floor(gy * 4);
    const u = gx * 4 + (row & 1) * 0.5;
    const one = hash2(Math.floor(u) + 13, row + 29);
    const d = Math.hypot(frac(u) - 0.5, frac(gy * 4) - 0.5);
    if (d < 0.36 && one > 0.08) {
      const c = one > 0.55 ? a : b;
      return d < 0.13 ? shade(c, 1.12) : h > 0.8 ? shade(c, 0.88) : c;
    }
    return h > 0.7 ? LEAF[2] : pick(LEAF, one);
  }
  // 물가: 젖은 풀과 자갈 띠
  if (p.near < 0.11) return h > 0.5 ? pick(PEBBLE, hash2(sx >> 1, sy)) : WET;
  if (p.near < 0.3 && hash2(sx >> 1, sy >> 1) > 0.25 + p.near * 2.2) return pick(PEBBLE, hash2(sy >> 1, sx >> 1));
  return lawn(p);
}

export const park: HillLook = {
  ground,
  street: { brick: false, kind: 'park' },
  bank: [0xcfc8b8, 0xbdb6a6, 0xa9a394],
  archBridge: { deck: [0xe6e1d6, 0xdcd6c9, 0xeeeae1], stone: [0xd9d3c5, 0xcdc6b7, 0xe3ded2], joint: 0x8f8778, cap: 0xf6f3ec },
  water: { shallow: 0x9fdcd2, mid: 0x5fb0c8, deep: 0x3f86b6, foam: 0xeefaf6, foamWide: 0.07 },
  cliff: {
    tuft: [0x7cc35a, 0x6fb650, 0x85ca62],
    vine: [0x5aa648, 0x4f9a3e, 0x74bb53],
    dirt: [0xd8cfbd, 0xcbc2af, 0xe2dacb, 0xbeb5a2],
    rock: [0xe2dacb, 0xbeb5a2],
    masonry: true,
    crag: [0xd3ccbd, 0xc6bfaf, 0xdfd9cc, 0xb8b1a1],
    joint: 0x8f8778,
    built: { kind: 'ashlar', colors: [0xe4dfd3, 0xd8d2c4, 0xece8de, 0xcbc5b6], joint: 0x9a9283, cap: 0xf4f1ea },
  },
  stairs: [0xe6e1d5, 0xdad4c6, 0xf0ece3],
  rim: [LAWN[0], LAWN[1]],
};
