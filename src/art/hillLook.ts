import { hash2 } from './pixels';

/**
 * 언덕 맵의 겉모습(2026-12-20 새 맵 다섯 곳, hillMaps.ts look): 바닥 무늬, 절벽 빛깔, 물빛, 다리. 적지 않은 맵은 원래 풀밭이다.
 * 맵 이름은 모르고 겉모습 이름만 안다. 바닥을 구울 때만 셈하므로 매 프레임 드는 비용은 없다.
 */
export type HillLookId = 'beach' | 'temple';

/** 바닥 한 픽셀을 고를 때 쓰는 값들(workGround.ts hills()가 채움). 거리와 폭은 칸 */
export interface LookPoint {
  gx: number;
  gy: number;
  sx: number;
  sy: number;
  /** 픽셀마다 다른 난수 0~1 */
  h: number;
  /** 단(비탈은 아래쪽 단) */
  level: number;
  /** 물까지, 절벽 밑까지(멀면 1) */
  near: number;
  foot: number;
  /** 길 가장자리에서 안쪽으로 들어온 만큼. 길 밖이면 0보다 작다. */
  path: number;
  /** 넓은 얼룩과 잔 얼룩 0~1 */
  wide: number;
  fine: number;
  /** 재질 얼룩이 덮는지 */
  stone: boolean;
  grass: boolean;
  dirt: boolean;
}

export interface HillLook {
  ground(p: LookPoint): number;
  /** 물 뒤로 드러나는 둑 */
  bank: readonly number[];
  /** 얕은 물, 중간, 깊은 물, 물가의 흰 물결과 그 폭(칸) */
  water: { shallow: number; mid: number; deep: number; foam: number; foamWide: number };
  cliff: {
    /** 윗변에서 내려온 풀(모래) */
    tuft: readonly number[];
    vine: readonly number[] | null;
    /** 흙 벽과 그 속의 돌. masonry면 흙 벽 대신 쌓은 돌벽 */
    dirt: readonly number[];
    rock: readonly number[];
    masonry?: true;
    /** 바위벽 */
    crag: readonly number[];
    joint: number;
  };
  stairs: readonly number[];
  /** 맵 가장자리에 남는 바탕 타일의 풀을 바꿀 색 */
  rim: readonly number[];
  /** 물이 맵 밖까지 이어져 보이게 가장자리 물 칸의 옆면을 지운다(맵 바탕색을 깊은 물빛으로 둔 맵). */
  openSea?: true;
  /** 나무다리 대신 돌다리 */
  stoneBridge?: { slab: readonly number[]; gap: number; rim: number; side: readonly number[] };
}

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

// ---- 바닷가: 밝은 모래, 높은 단은 바닷바람 맞는 풀
const SAND = [0xf1e2b6, 0xebd9a8, 0xe4cf9b, 0xeedeb0];
const TRODDEN = [0xd3bb84, 0xc9af77, 0xdbc58f];
const DUNE = [0x8aa650, 0x97b25a, 0xa5be66];
const SHELLS = [0xffffff, 0xf7c9bb, 0xd9b79a];

const beach: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass }) {
    if (near < 0.75) {
      // 젖은 모래: 물에 가까울수록 어둡고, 밀려왔던 자리에 옅은 줄이 남는다.
      const c = SAND[(h * SAND.length) | 0];
      return near < 0.16 ? shade(c, 0.72) : near < 0.5 ? shade(c, 0.82) : near < 0.56 ? shade(c, 1.05) : shade(c, 0.93);
    }
    if (path > 0) {
      const row = Math.floor(sy / 5);
      const step = hash2((sx + row * 7) >> 3, row) > 0.62 && sy % 5 < 2 && (sx + row * 7) % 8 < 4;
      return path < 0.08 && h > 0.45 ? 0xb99d68 : step ? 0xbfa46c : TRODDEN[(hash2(sx >> 1, sy) * TRODDEN.length) | 0];
    }
    if (foot < 0.3) return h > 0.86 ? 0x6b686a : h > 0.74 ? 0x8f8a82 : shade(SAND[(h * SAND.length) | 0], 0.84);
    if (stone) return h > 0.9 ? 0x4d4c52 : pick([0x626066, 0x706d72, 0x7d7a7c], fine + (h - 0.5) * 0.3);
    const green = grass ? 1 : level >= 2 ? 0.82 - wide * 0.45 : level === 1 ? 0.62 - wide * 0.7 : 0.16 - wide * 0.5;
    if (green + (h - 0.5) * 0.12 > 0.42) return h > 0.985 ? 0xf6ecc0 : h < 0.1 ? 0x77923f : pick(DUNE, fine * 0.9 + h * 0.2);
    // 모래톱 가장자리에는 풀포기가 듬성듬성하다.
    if (green > 0.3 && hash2(sx >> 1, sy >> 1) > 0.8) return 0xa2ab5e;
    if (hash2(sx >> 1, sy) > 0.9965) return SHELLS[(hash2(sy, sx >> 1) * 3) | 0];
    const ripple = frac(gx * 0.5 + gy * 1.15 + wide * 3.2);
    const c = SAND[(hash2((sx + ((sy * 3) & 7)) >> 2, sy) * SAND.length) | 0];
    return ripple < 0.1 ? shade(c, 0.93) : ripple < 0.2 ? shade(c, 1.04) : c;
  },
  bank: [0xc8ac74, 0xb4965f, 0xa58753],
  water: { shallow: 0x74d3d4, mid: 0x2f9fc6, deep: 0x17639c, foam: 0xf4fcff, foamWide: 0.2 },
  cliff: {
    tuft: [0x93a852, 0xb9ad63, 0x83994a],
    vine: null,
    dirt: [0xd9b67e, 0xcda770, 0xe2c38d],
    rock: [0xb89262, 0xa98355],
    crag: [0x66646a, 0x59575e, 0x737077, 0x4d4c53],
    joint: 0x333238,
  },
  stairs: [0xcbb489, 0xbfa77b, 0xd6c197],
  rim: [0xe4cf9b, 0xd2ba84],
  openSea: true,
};

// ---- 옛 신전: 짙은 풀과 이끼 낀 돌바닥, 쌓은 돌벽
const MOSS = [0x426f2e, 0x4c7a34, 0x57863b, 0x62923f];
const SLAB = [0xa3a28e, 0x959581, 0xb0ae99, 0x898b76];
const SLAB_GAP = 0x55603f;

/** 바닥돌 한 픽셀. wide 칸 너비로 어긋나게 깐다. 빠진 돌이면 −1 */
function slab(gx: number, gy: number, per: number, h: number, missing: number) {
  const v = gy * per;
  const row = Math.floor(v);
  const u = gx * per * 0.75 + (row & 1) * 0.5;
  const at = Math.floor(u);
  const pickStone = hash2(at + 311, row + 97);
  if (pickStone < missing) return -1;
  const inU = u - at;
  const inV = v - row;
  const edge = 0.07 * per;
  if (inU < edge * 0.75 || inV < edge) return h > 0.5 ? SLAB_GAP : 0x4b6a33;
  const c = SLAB[(pickStone * 97.3) % 1 * SLAB.length | 0];
  if (inV < edge * 2) return shade(c, 1.1);
  if (inV > 1 - edge * 0.8) return shade(c, 0.88);
  // 이끼 얼룩
  return hash2(Math.floor(gx * 9), Math.floor(gy * 9)) > 0.88 ? 0x7d9158 : h > 0.94 ? shade(c, 0.86) : c;
}

const temple: HillLook = {
  ground({ gx, gy, h, near, foot, path, wide, fine, stone, dirt }) {
    if (stone) {
      const c = slab(gx, gy, 1, h, 0.06);
      if (c >= 0) return c;
    }
    if (path > 0) {
      const c = slab(gx, gy, 2, h, path < 0.2 ? 0.42 : 0.1);
      if (c >= 0) return c;
    }
    if (near < 0.22) return h > 0.8 ? 0x8d917b : near < 0.1 ? 0x4c5a3a : 0x5f6b47;
    if (foot < 0.26) return h > 0.84 ? 0x9a9a86 : h > 0.5 ? 0x47632f : 0x3d572a;
    if (dirt) return h > 0.9 ? 0x9a8a68 : pick([0x6f5d3f, 0x7b6847, 0x86724f], fine);
    if (h > 0.992) return 0xf1ecd2;
    if (wide > 0.66 && h > 0.35) return fine > 0.5 ? 0x7c9a4a : 0x6f8d43;
    return h < 0.07 ? 0x365d26 : pick(MOSS, fine * 0.75 + wide * 0.35);
  },
  bank: [0x8b8d78, 0x73765f, 0x5d6149],
  water: { shallow: 0x78b7a4, mid: 0x3d8583, deep: 0x1f5560, foam: 0xd3eee2, foamWide: 0.05 },
  cliff: {
    tuft: [0x4c7a34, 0x3f6c2c, 0x5a893a],
    vine: [0x3f6f28, 0x35602a, 0x548638],
    dirt: [0x9b9b87, 0x8c8d78, 0xa8a793, 0x7f826c],
    rock: [0x9b9b87, 0x8c8d78],
    masonry: true,
    crag: [0x85877a, 0x777a6c, 0x93947f, 0x6b6f60],
    joint: 0x474c3b,
  },
  stairs: [0xaeac98, 0xa1a08c, 0xbab8a3],
  rim: [0x4c7a34, 0x3f6c2c],
  stoneBridge: { slab: [0xa9a793, 0x9a9985, 0xb4b29d, 0x8f907b], gap: 0x5c6148, rim: 0x4a4e3c, side: [0x7f826c, 0x696d58] },
};

export const HILL_LOOKS: Record<HillLookId, HillLook> = { beach, temple };
