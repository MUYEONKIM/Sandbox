import { hash2 } from './pixels';

/**
 * 언덕 맵의 겉모습(2026-12-20 새 맵 다섯 곳, hillMaps.ts look): 바닥 무늬, 절벽 빛깔, 물빛, 다리. 적지 않은 맵은 원래 풀밭이다.
 * 맵 이름은 모르고 겉모습 이름만 안다. 바닥을 구울 때만 셈하므로 매 프레임 드는 비용은 없다.
 */
export type HillLookId = 'beach' | 'temple' | 'canyon' | 'spring' | 'sky';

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
  water: { shallow: number; mid: number; deep: number; foam: number; foamWide: number; fall?: readonly number[] };
  cliff: {
    /** 윗변에서 내려온 풀(모래) */
    tuft: readonly number[];
    vine: readonly number[] | null;
    /** 흙 벽과 그 속의 돌. masonry면 흙 벽 대신 쌓은 돌벽 */
    dirt: readonly number[];
    rock: readonly number[];
    masonry?: true;
    /** 켜켜이 쌓인 지층의 색들. 적으면 흙 벽과 바위벽 모두 가로 줄무늬 절벽이다. */
    strata?: readonly number[];
    /** 물에 닿은 턱: 광물이 흘러내려 굳은 벽(밝은 쪽부터). 맵 밖으로 떨어지는 절벽과 물에서 먼 절벽은 그대로다. */
    crust?: readonly number[];
    /** 줄눈이 있는 바윗덩이 대신 비스듬히 깨진 자연 바위 */
    broken?: true;
    /** 바위벽 */
    crag: readonly number[];
    joint: number;
  };
  stairs: readonly number[];
  /** 맵 가장자리에 남는 바탕 타일의 풀을 바꿀 색 */
  rim: readonly number[];
  /** 물이 맵 밖까지 이어져 보이게 가장자리 물 칸의 옆면을 지운다(맵 바탕색을 깊은 물빛으로 둔 맵). */
  openSea?: true;
  /** 맵 밖이 하늘인 떠 있는 섬들: 섬 밑면을 그리고 빈 하늘에 이 색(밝은 쪽부터)의 구름을 깐다. */
  sky?: readonly number[];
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
const OLD_SLAB = { stone: SLAB, gap: [SLAB_GAP, 0x4b6a33], stain: 0x7d9158 } as const;

/** 바닥돌 한 픽셀. wide 칸 너비로 어긋나게 깐다. 빠진 돌이면 −1 */
function slab(gx: number, gy: number, per: number, h: number, missing: number, kind: { stone: readonly number[]; gap: readonly [number, number]; stain: number } = OLD_SLAB) {
  const v = gy * per;
  const row = Math.floor(v);
  const u = gx * per * 0.75 + (row & 1) * 0.5;
  const at = Math.floor(u);
  const pickStone = hash2(at + 311, row + 97);
  if (pickStone < missing) return -1;
  const inU = u - at;
  const inV = v - row;
  const edge = 0.07 * per;
  if (inU < edge * 0.75 || inV < edge) return kind.gap[h > 0.5 ? 0 : 1];
  const c = kind.stone[(pickStone * 97.3) % 1 * kind.stone.length | 0];
  if (inV < edge * 2) return shade(c, 1.1);
  if (inV > 1 - edge * 0.8) return shade(c, 0.88);
  // 이끼 얼룩
  return hash2(Math.floor(gx * 9), Math.floor(gy * 9)) > 0.88 ? kind.stain : h > 0.94 ? shade(c, 0.86) : c;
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

// ---- 붉은 협곡: 마르고 갈라진 붉은 흙, 지층이 드러난 절벽, 골 바닥의 오아시스
const RED = [0xcf7c48, 0xc67340, 0xd98a54, 0xbf6a3a];
const PALE = [0xe0a268, 0xd6965c, 0xe8b07a, 0xcb8a52];
const OASIS = [0x7f9a3e, 0x8fab48, 0x6f8a36, 0xa2ba55];

const canyon: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt }) {
    if (near < 0.2) return near < 0.08 ? 0x7c4a2e : 0x95593a;
    if (grass) return h > 0.985 ? 0xf2d27a : h < 0.08 ? 0x5f7a2e : pick(OASIS, fine * 0.8 + h * 0.2);
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0xb06c40 : hash2((sx + row * 5) >> 3, row) > 0.8 && sy % 4 < 1 ? 0xcf9862 : pick([0xe7b783, 0xdfad77, 0xeec392], hash2(sx >> 1, sy));
    }
    if (foot < 0.28) return h > 0.8 ? 0x7a3a26 : h > 0.6 ? 0xe0935e : 0xa65a36;
    if (stone) {
      // 드러난 너럭바위: 넓은 판과 가는 금
      const u = Math.abs(frac(gx * 0.42 + wide * 1.6) - 0.5);
      const v = Math.abs(frac(gy * 0.42 + fine * 1.1) - 0.5);
      return u < 0.022 || v < 0.022 ? 0x8a4028 : u < 0.05 || v < 0.05 ? 0xd07c52 : h > 0.93 ? 0xa9502f : pick([0xb85a36, 0xc26541, 0xb0522f], fine + (h - 0.5) * 0.25);
    }
    // 마른 바닥의 금: 칸보다 잔 다각형 무늬
    if (dirt || (wide < 0.36 && level === 0)) {
      const u = gx * 2.1 + Math.sin(gy * 3.1 + gx) * 0.35;
      const v = gy * 2.1 + Math.sin(gx * 2.7 - gy) * 0.35 + (Math.floor(u) & 1) * 0.5;
      if (frac(u) < 0.09 || frac(v) < 0.1) return 0x9a5333;
    }
    const tone = fine * 0.6 + wide * 0.5 + (h - 0.5) * 0.2;
    const c = pick(level >= 3 || wide > 0.68 ? PALE : RED, tone);
    if (h > 0.994) return 0x8a4028;
    // 바람에 쓸린 얕은 물결
    return frac(gx * 0.7 + gy * 0.35 + wide * 2.4) < 0.09 ? shade(c, 0.93) : c;
  },
  bank: [0xb56a40, 0x96522f, 0x7f4327],
  water: { shallow: 0x6fd0bd, mid: 0x2f9d9c, deep: 0x1c6b78, foam: 0xd9f3e2, foamWide: 0.05 },
  cliff: {
    tuft: [0xd98a54, 0xe29a62, 0xc67340],
    vine: null,
    dirt: [0xb85a36, 0xc26541, 0xa84c2c],
    rock: [0xd07c52, 0xa9502f],
    strata: [0xb5502f, 0xcf7442, 0xe29a5e, 0xa84629, 0xc4623a, 0xdb8850, 0x8f3d25, 0xd47c48],
    crag: [0xa9502f, 0xb85a36, 0x9c4528, 0xc26541],
    joint: 0x6e2f1e,
  },
  stairs: [0xd79a68, 0xc98b5a, 0xe2ab7a],
  rim: [0xcf7c48, 0xb0623a],
};

// ---- 온천 계곡: 화산 자갈과 검은 바위, 물가에 엉겨 붙은 흰 광물, 청록 물
const ASH = [0x74726f, 0x7e7c78, 0x6a6866, 0x888580];
const HEATH = [0x5e7546, 0x6a824e, 0x769059, 0x536a3e];
const WARM_SLAB = { stone: [0x8f8d8b, 0x84827f, 0x9b9996, 0x7a7876], gap: [0x4f4e4d, 0x5c5b59], stain: 0xc9c0a4 } as const;

const spring: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt }) {
    // 물가의 광물 테: 물에 가까울수록 희고, 바깥으로 누렇게 번진다.
    if (near < 0.62) {
      const ring = near + (fine - 0.5) * 0.16;
      if (ring < 0.1) return h > 0.5 ? 0xfffdf4 : 0xf1ead6;
      if (ring < 0.26) return frac(ring * 14) < 0.34 ? 0xddd0ad : h > 0.9 ? 0xfffdf4 : 0xf3ecd9;
      if (ring < 0.42) return h > 0.86 ? 0xf3ecd9 : 0xd9c692;
      if (h < 0.62 - near * 0.5) return 0xb59f74;
    }
    if (stone) {
      const c = slab(gx, gy, 1.5, h, 0.04, WARM_SLAB);
      if (c >= 0) return c;
    }
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.45 ? 0x7f786c : hash2((sx + row * 7) >> 2, row) > 0.83 ? 0x9c9484 : pick([0xb9b1a0, 0xaea695, 0xc3bbab], hash2(sx >> 1, sy));
    }
    if (dirt) return h > 0.93 ? 0xf2e48c : fine + (h - 0.5) * 0.4 > 0.6 ? 0xc2ad5c : pick([0x8b8052, 0x9a8c55, 0x7d7650], wide);
    if (foot < 0.28) return h > 0.8 ? 0x8a8884 : h > 0.5 ? 0x4a494b : 0x565557;
    const green = grass ? 1 : 0.24 + level * 0.05 + wide * 0.5 - fine * 0.12;
    if (green + (h - 0.5) * 0.1 > 0.53) return h > 0.99 ? 0xe9e2b8 : h < 0.08 ? 0x465b34 : pick(HEATH, fine * 0.75 + h * 0.25);
    if (green > 0.47 && hash2(sx >> 1, sy >> 1) > 0.72) return 0x6a7d52;
    if (hash2(sx >> 1, sy) > 0.965) return hash2(sy, sx >> 1) > 0.5 ? 0x4e4d4f : 0xa29f9a;
    return pick(ASH, fine * 0.6 + h * 0.4);
  },
  bank: [0xf3ecd9, 0xdccfae, 0xc2b084],
  water: { shallow: 0xaeeee0, mid: 0x4cc4c0, deep: 0x1c8d9c, foam: 0xfbfff6, foamWide: 0.14, fall: [0x8fded6, 0xb9f0e6, 0xf6fffb, 0xa2e6dd] },
  cliff: {
    tuft: [0x6a824e, 0x5e7546, 0x7e7c78],
    vine: null,
    dirt: [0x5f5d60, 0x69676a, 0x555357, 0x737174],
    rock: [0x8a8784, 0x7a7775],
    crust: [0xfffaea, 0xf7edd2, 0xeeddb0, 0xdfc889, 0xc7aa6a],
    crag: [0x4c4b51, 0x58575c, 0x424147, 0x646268],
    joint: 0x2b2a30,
  },
  stairs: [0x9b9996, 0x8f8d8b, 0xa8a5a1],
  rim: [0x74726f, 0x5f5d60],
};

// ---- 하늘 섬: 볕 받은 풀밭, 흰 돌, 빈 하늘의 구름
const AIRY = [0x7dbb62, 0x8ac76d, 0x98d37a, 0x71ad58];
const PETAL = [0xffffff, 0xffd3e4, 0xf7a9c8, 0xcfe4ff, 0xfff0b0];
const WHITE_SLAB = { stone: [0xe6ebf2, 0xdae1eb, 0xf2f5f9, 0xcfd8e4], gap: [0x9fb0c6, 0xaebdd0], stain: 0xbfd9b4 } as const;

const sky: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, dirt }) {
    if (stone) {
      const c = slab(gx, gy, 1, h, 0.03, WHITE_SLAB);
      if (c >= 0) return c;
    }
    if (path > 0) {
      const c = slab(gx, gy, 2, h, path < 0.22 ? 0.5 : 0.16, WHITE_SLAB);
      if (c >= 0) return c;
    }
    if (near < 0.2) return h > 0.6 ? 0xf2f5f9 : 0xc3cfdd;
    if (foot < 0.24) return h > 0.8 ? 0xe6ebf2 : 0x5f9a4c;
    const petal = hash2(sx >> 1, sy >> 1);
    if (dirt ? petal > 0.72 : petal > 0.992 - wide * 0.012) return PETAL[(hash2(sy >> 1, (sx >> 1) + (dirt ? 0 : 9)) * PETAL.length) | 0];
    if (h < 0.06) return 0x62a04b;
    const c = pick(AIRY, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    return level ? c : shade(c, 0.98);
  },
  bank: [0xe6ebf2, 0xc9d4e2, 0xb3c1d3],
  water: { shallow: 0xc6eefa, mid: 0x7fcdee, deep: 0x4ba0d8, foam: 0xffffff, foamWide: 0.1 },
  cliff: {
    tuft: [0x71ad58, 0x62a04b, 0x8ac76d],
    vine: [0x62a04b, 0x4f8c3e, 0x86c268],
    dirt: [0xcdb894, 0xbfa985, 0xd9c6a4],
    rock: [0xdfe6ef, 0xc6d1df],
    broken: true,
    crag: [0xcbd5e2, 0xc1ccdb, 0xd5deea, 0xb6c3d4],
    joint: 0x8596ae,
  },
  stairs: [0xe6ebf2, 0xd8e0ea, 0xf2f5f9],
  rim: [0x7dbb62, 0x62a04b],
  sky: [0xffffff, 0xeaf4fc, 0xd2e4f4],
};

export const HILL_LOOKS: Record<HillLookId, HillLook> = { beach, temple, canyon, spring, sky };
