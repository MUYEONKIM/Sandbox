import type { HillLook, LookPoint } from './hillLook';
import { hash2 } from './pixels';

/**
 * 시장 골목의 겉모습(2026-12-25): 닳은 조약돌 골목, 천막 밑 그늘진 널 바닥, 가게 앞 벽돌, 안뜰의 판석과 다진 흙, 이끼 낀 풀.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값). 맵 이름은 모른다.
 *   1 조약돌 골목(덧값 1은 물 뿌린 젖은 자리)   2 천막 밑(그늘진 널 바닥. 덧값 0은 널이 x로, 1은 y로 뻗음)
 *   3 가게 앞 벽돌   4 안뜰 판석   5 다진 흙   6 이끼 풀
 * 값이 0인 칸(적지 않은 칸)은 잡풀이 섞인 흙바닥이다.
 */
export const MARKET = { lane: 1, tent: 2, brick: 3, slab: 4, earth: 5, moss: 6 } as const;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const COBBLE = [0xb4b2ac, 0xaaa8a2, 0xbdbbb5, 0xa19f99, 0xb0aca4, 0xb9b5ad];
const COBBLE_GAP = 0x77746d;
const WET = [0x97979a, 0x8e8e92, 0xa0a0a3];
const WET_GAP = 0x5f5f64;
const BOARD = [0xa98a63, 0x9f8059, 0xb2936c, 0x97784f];
const BOARD_GAP = 0x6b5237;
const BRICK = [0xc47f63, 0xb97459, 0xcd8a6e, 0xae6a50, 0xc98468];
const BRICK_GAP = 0xd9c7ae;
const SLAB = [0xd6ccb8, 0xcbc0aa, 0xdfd6c4, 0xc1b59e];
const SLAB_GAP = 0x9a8d74;
const EARTH = [0xcdb48a, 0xc4aa7f, 0xd4bd95, 0xbba177];
const EARTH_DARK = 0xa98f68;
const PEBBLE = [0xe4dccb, 0xbfb5a2, 0xa89d89];
const MOSS = [0x8fb86a, 0x86ae60, 0x98c074, 0x7fa65a];
const MOSS_DARK = 0x6f9650;
const BLOOM = [0xffffff, 0xfff0b0, 0xf2c9d4];
const WEED = [0x9bb070, 0x8ea364, 0xa9bb7e];

/** 조약돌: 한 칸에 석 줄, 줄마다 어긋난 둥근 돌 */
function cobble(gx: number, gy: number, colors: readonly number[], gap: number, h: number) {
  const row = Math.floor(gy * 3);
  const u = gx * 3 + hash2(row, 3) * 0.8;
  const fu = frac(u);
  const fv = frac(gy * 3);
  if (fu < 0.1 || fv < 0.12) return gap;
  // 돌 모서리를 깎아 둥글게
  if ((fu < 0.2 || fu > 0.92) && (fv < 0.24 || fv > 0.9)) return gap;
  const c = pick(colors, hash2(Math.floor(u) + 5, row + 9) * 0.999);
  return fv > 0.82 ? shade(c, 0.93) : h > 0.97 ? shade(c, 1.06) : c;
}

/** 큰 판석: 한 칸에 n장, 줄마다 반 장씩 어긋난다 */
function slab(gx: number, gy: number, n: number, colors: readonly number[], gap: number, h: number) {
  const row = Math.floor(gy * n);
  const u = gx * n + (row & 1) * 0.5;
  if (frac(u) < 0.07 || frac(gy * n) < 0.07) return gap;
  const c = pick(colors, hash2(Math.floor(u) + 11, row + 5) * 0.999);
  return h > 0.965 ? shade(c, 0.9) : c;
}

function earth(p: LookPoint, weeds: boolean) {
  const { sx, sy, h } = p;
  if (h > 0.975) return pick(PEBBLE, hash2(sy, sx));
  if (weeds && p.fine > 0.66 && hash2(sx >> 1, sy >> 1) > 0.55) return pick(WEED, hash2(sy, sx >> 1));
  if (h < 0.05) return EARTH_DARK;
  return pick(EARTH, p.wide * 0.55 + p.fine * 0.35 + h * 0.1);
}

function ground(p: LookPoint): number {
  const { gx, gy, sx, sy, h } = p;
  if (p.out) {
    // 맵 밖: 길 끝에서 나가는 길은 조약돌, 그 밖은 잡풀 섞인 흙
    const d = 3.6 - p.path;
    if (d < 1.2) return cobble(gx, gy, COBBLE, COBBLE_GAP, h);
    if (d < 1.32) return COBBLE_GAP;
    return earth(p, true);
  }
  const kind = p.built ?? 0;
  const type = kind >> 4;
  const sub = kind & 15;
  if (type === MARKET.lane) return sub === 1 ? cobble(gx, gy, WET, WET_GAP, h) : cobble(gx, gy, COBBLE, COBBLE_GAP, h);
  if (type === MARKET.tent) {
    const across = sub === 1 ? gx : gy;
    const along = sub === 1 ? gy : gx;
    const row = Math.floor(across * 3);
    const u = along / 2 + hash2(row, 7) * 0.9;
    if (frac(across * 3) < 0.11 || frac(u) < 0.025) return BOARD_GAP;
    const c = pick(BOARD, hash2(Math.floor(u) + 3, row + 17) * 0.999);
    return h > 0.94 ? shade(c, 0.92) : c;
  }
  if (type === MARKET.brick) {
    // 헤링본 대신 가로 줄눈 벽돌: 한 칸에 넉 줄, 줄마다 반 장 어긋남
    const row = Math.floor(gy * 4);
    const u = gx * 2 + (row & 1) * 0.5;
    if (frac(u) < 0.06 || frac(gy * 4) < 0.14) return BRICK_GAP;
    const c = pick(BRICK, hash2(Math.floor(u) + 7, row + 3) * 0.999);
    return h > 0.96 ? shade(c, 0.9) : c;
  }
  if (type === MARKET.slab) return slab(gx, gy, 1, SLAB, SLAB_GAP, h);
  if (type === MARKET.earth) return earth(p, false);
  if (type === MARKET.moss) {
    if (h > 0.994) return pick(BLOOM, hash2(sy, sx));
    if (h < 0.07) return MOSS_DARK;
    return pick(MOSS, hash2(sx >> 1, sy >> 1) * 0.6 + p.fine * 0.39);
  }
  return earth(p, true);
}

export const market: HillLook = {
  ground,
  straightRoads: true,
  street: { brick: false, kind: 'market' },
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
  rim: [EARTH[0], EARTH[1]],
};
