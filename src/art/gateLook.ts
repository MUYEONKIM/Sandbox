import type { HillLook, LookPoint } from './hillLook';
import { hash2 } from './pixels';

/**
 * 역 앞 광장의 겉모습(2026-12-25): 무늬를 넣은 넓은 돌 광장, 버스가 서는 찻길, 승차장, 잔디와 꽃 화단, 시장으로 가는 조약돌 길.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값). 맵 이름은 모른다.
 *   1 광장 돌(덧값 0 밝은 돌, 1 회색 띠, 2 붉은 띠, 3 짙은 띠)   2 찻길(덧값 1은 흰 줄)   3 승차장과 보도(덧값 1은 노란 턱)
 *   4 잔디   5 화단 흙   6 조약돌 길
 * 값이 0인 칸(적지 않은 칸)은 밝은 광장 돌이다. 맵 밖의 길은 광장 돌이고, ROAD_ROWS 줄의 길만 찻길로 칠한다.
 */
export const GATE = { plaza: 1, road: 2, deck: 3, grass: 4, bed: 5, lane: 6 } as const;
/** 찻길이 맵 밖으로 이어지는 줄(칸 y). 이 겉모습을 쓰는 맵의 찻길 자리와 같아야 한다 */
export const ROAD_ROWS: readonly [number, number] = [25, 28];

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const STONE = [
  [0xe6dfd0, 0xddd5c4, 0xece6d9, 0xd6cdbb], // 밝은 돌
  [0xc2bcb0, 0xb8b2a6, 0xcbc5ba, 0xafa99d], // 회색 띠
  [0xcf9479, 0xc5896e, 0xd89e84, 0xbb7f65], // 붉은 띠
  [0x8f93a0, 0x858996, 0x999daa, 0x7c808c], // 짙은 띠
] as const;
const STONE_GAP = [0xaea590, 0x8f897d, 0x9a654e, 0x5f6370] as const;
const ASPHALT = [0x70737c, 0x6a6d76, 0x777a83, 0x646770];
const PAINT = 0xe9e6dc;
const DECK = [0xd0cdc6, 0xc6c3bc, 0xd8d5cf, 0xbcb9b2];
const DECK_GAP = 0x9c9992;
const CURB = [0xe2b84e, 0xd9ae44];
const GRASS = [0x8cc06e, 0x83b764, 0x96c878, 0x7bae5c];
const GRASS_DARK = 0x6c9c50;
const BLOOM = [0xffffff, 0xfff0b0, 0xf6c1d0];
const SOIL = [0x8a6a4c, 0x7f6044, 0x957455];
const COBBLE = [0xb4b2ac, 0xaaa8a2, 0xbdbbb5, 0xa19f99, 0xb0aca4, 0xb9b5ad];
const COBBLE_GAP = 0x77746d;

/** 판석: 한 칸에 n장, 줄마다 반 장씩 어긋난다 */
function slab(gx: number, gy: number, n: number, colors: readonly number[], gap: number, h: number) {
  const row = Math.floor(gy * n);
  const u = gx * n + (row & 1) * 0.5;
  if (frac(u) < 0.06 || frac(gy * n) < 0.06) return gap;
  const c = pick(colors, hash2(Math.floor(u) + 11, row + 5) * 0.999);
  return h > 0.97 ? shade(c, 0.93) : c;
}

function cobble(gx: number, gy: number, h: number) {
  const row = Math.floor(gy * 3);
  const u = gx * 3 + hash2(row, 3) * 0.8;
  const fu = frac(u);
  const fv = frac(gy * 3);
  if (fu < 0.1 || fv < 0.12) return COBBLE_GAP;
  if ((fu < 0.2 || fu > 0.92) && (fv < 0.24 || fv > 0.9)) return COBBLE_GAP;
  const c = pick(COBBLE, hash2(Math.floor(u) + 5, row + 9) * 0.999);
  return fv > 0.82 ? shade(c, 0.93) : h > 0.97 ? shade(c, 1.06) : c;
}

function asphalt(p: LookPoint) {
  if (p.h > 0.985) return shade(ASPHALT[0], 1.14);
  if (p.h < 0.03) return shade(ASPHALT[0], 0.88);
  return pick(ASPHALT, p.wide * 0.5 + p.fine * 0.4 + p.h * 0.1);
}

function ground(p: LookPoint): number {
  const { gx, gy, sx, sy, h } = p;
  if (p.out) {
    const d = 3.6 - p.path;
    if (d < 1.5) return gy >= ROAD_ROWS[0] && gy < ROAD_ROWS[1] + 1 ? asphalt(p) : slab(gx, gy, 1, STONE[0], STONE_GAP[0], h);
    if (d < 1.62) return STONE_GAP[1];
    if (h > 0.994) return pick(BLOOM, hash2(sy, sx));
    return h < 0.06 ? GRASS_DARK : pick(GRASS, hash2(sx >> 1, sy >> 1) * 0.6 + p.fine * 0.39);
  }
  const kind = p.built ?? 0;
  const type = kind >> 4;
  const sub = kind & 15;
  if (type === GATE.road) {
    // 흰 줄: 칸 가운데를 지나는 짧은 줄(x로 뻗음)
    if (sub === 1 && Math.abs(frac(gy) - 0.5) < 0.09 && frac(gx / 2) < 0.6) return PAINT;
    return asphalt(p);
  }
  if (type === GATE.deck) {
    if (sub === 1 && frac(gy) > 0.8) return pick(CURB, hash2(sx >> 2, 3));
    return slab(gx, gy, 2, DECK, DECK_GAP, h);
  }
  if (type === GATE.grass) {
    if (h > 0.994) return pick(BLOOM, hash2(sy, sx));
    if (h < 0.06) return GRASS_DARK;
    return pick(GRASS, hash2(sx >> 1, sy >> 1) * 0.6 + p.fine * 0.39);
  }
  if (type === GATE.bed) return h > 0.9 ? shade(SOIL[0], 0.86) : pick(SOIL, p.fine * 0.6 + h * 0.39);
  if (type === GATE.lane) return cobble(gx, gy, h);
  const tone = type === GATE.plaza ? Math.min(sub, 3) : 0;
  return slab(gx, gy, tone === 0 ? 1 : 2, STONE[tone], STONE_GAP[tone], h);
}

export const gate: HillLook = {
  ground,
  straightRoads: true,
  street: { brick: false, kind: 'gate' },
  bank: [0xcfc8b8, 0xbdb6a6, 0xa9a394],
  water: { shallow: 0x9ad0cf, mid: 0x5aa3b8, deep: 0x4f98b2, foam: 0xeef8f5, foamWide: 0.06 },
  cliff: {
    tuft: [0x9bb070, 0x8ea364, 0xa9bb7e],
    vine: [0x6f9f4a, 0x639340, 0x80ae58],
    dirt: [0xc9bda6, 0xbdb19a, 0xd3c8b2, 0xb1a58e],
    rock: [0xd3c8b2, 0xb1a58e],
    masonry: true,
    crag: [0xbab09c, 0xaea490, 0xc5bca9, 0xa29884],
    joint: 0x7d735f,
    built: { kind: 'ashlar', colors: [0xcfc6b2, 0xc4baa5, 0xd8d0be, 0xb9af9a], joint: 0x8a806c, cap: 0xe6dfd0 },
  },
  stairs: [0xddd5c3, 0xd1c8b5, 0xe6dfd0],
  rim: [STONE[0][0], STONE[0][1]],
};
