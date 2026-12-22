import { hash2 } from './pixels';

/**
 * 언덕 맵의 겉모습(2026-12-20 새 맵 다섯 곳, hillMaps.ts look): 바닥 무늬, 절벽 빛깔, 물빛, 다리. 적지 않은 맵은 원래 풀밭이다.
 * 맵 이름은 모르고 겉모습 이름만 안다. 바닥을 구울 때만 셈하므로 매 프레임 드는 비용은 없다.
 */
export type HillLookId = 'beach' | 'temple' | 'canyon' | 'spring' | 'sky' | 'lagoon' | 'desert' | 'bamboo' | 'volcano' | 'wind' | 'cape' | 'salt' | 'glacier' | 'moss' | 'falls';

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
  /** 맵 바깥 땅(outlandArt.ts)이면 true. 걷는 땅과 빛깔을 달리할 겉모습만 본다. */
  out?: boolean;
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
  /** 늘 눈인 맵의 바닥: 0단에서 이만큼 어둡게 하고 이 빛깔을 이만큼 섞는다. 4단은 그대로이고 그 사이는 단에 비례한다(골짜기 바닥이 둘레보다 낮아 보이게). */
  snowShadow?: readonly [dark: number, color: number, amount: number];
  /** 맵 밖이 하늘인 떠 있는 섬들: 섬 밑면을 그리고 빈 하늘에 이 색(밝은 쪽부터)의 구름을 깐다. */
  sky?: readonly number[];
  /** 나무다리 대신 돌다리 */
  stoneBridge?: { slab: readonly number[]; gap: number; rim: number; side: readonly number[] };
  /** 나무다리 대신 쓰러진 나무줄기: 다리 한 칸 폭이 둥근 줄기 하나이고, 나무껍질 결과 이끼가 있다(hillFloor.ts) */
  logBridge?: { bark: readonly number[]; moss: readonly number[]; rim: number; side: readonly number[] };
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

// ---- 산호 석호: 흰 모래와 청록 얕은 물, 곶은 밝은 석회암
const WHITE_SAND = [0xfbf5e4, 0xf6eed8, 0xf1e7cb, 0xf9f1dc];
const WHITE_TRODDEN = [0xe7d8b2, 0xddcda4, 0xebdfbd];
const BEACH_GRASS = [0x92bd55, 0xa1c95f, 0x86b04c, 0xafd16b];
const CORAL_BITS = [0xffffff, 0xff9d8c, 0xf9c7b8, 0xf7a3c2];

const lagoon: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass }) {
    if (near < 0.7) {
      const c = WHITE_SAND[(h * WHITE_SAND.length) | 0];
      return near < 0.14 ? shade(c, 0.8) : near < 0.45 ? shade(c, 0.88) : near < 0.5 ? 0xffffff : shade(c, 0.95);
    }
    if (path > 0) return path < 0.08 && h > 0.5 ? 0xd2c092 : pick(WHITE_TRODDEN, hash2(sx >> 1, sy));
    if (foot < 0.28) return h > 0.84 ? 0x9d988a : h > 0.7 ? 0xbdb8aa : shade(WHITE_SAND[(h * 4) | 0], 0.86);
    if (stone) {
      // 바닷물에 깎인 석회암: 구멍과 가는 금
      const pit = hash2(sx >> 2, sy >> 1);
      if (pit > 0.94) return 0x8f8a7c;
      return pit > 0.9 ? 0xe4e0d4 : pick([0xcac6b8, 0xbdb9aa, 0xd6d2c5, 0xc2bdae], fine + (h - 0.5) * 0.3);
    }
    const green = grass ? 1 : level >= 2 ? 0.78 - wide * 0.5 : level === 1 ? 0.5 - wide * 0.7 : 0.06 - wide * 0.4;
    if (green + (h - 0.5) * 0.12 > 0.42) return h > 0.985 ? 0xfff4c4 : h < 0.08 ? 0x6f9a3c : pick(BEACH_GRASS, fine * 0.9 + h * 0.2);
    if (green > 0.28 && hash2(sx >> 1, sy >> 1) > 0.8) return 0xb4c27a;
    if (hash2(sx >> 1, sy) > 0.995) return CORAL_BITS[(hash2(sy, sx >> 1) * CORAL_BITS.length) | 0];
    const ripple = frac(gx * 0.45 + gy * 1.1 + wide * 3);
    const c = WHITE_SAND[(hash2((sx + ((sy * 3) & 7)) >> 2, sy) * WHITE_SAND.length) | 0];
    return ripple < 0.08 ? shade(c, 0.95) : c;
  },
  bank: [0xe6d8b2, 0xd4c497, 0xc3b285],
  water: { shallow: 0x9ef1e2, mid: 0x3ccfd0, deep: 0x1a9ac0, foam: 0xffffff, foamWide: 0.16 },
  cliff: {
    tuft: [0x92bd55, 0xbcc98c, 0x86b04c],
    vine: null,
    dirt: [0xece2c6, 0xe0d4b2, 0xf4ecd6],
    rock: [0xcac6b8, 0xa9a494],
    broken: true,
    crag: [0xc6c2b4, 0xb5b0a1, 0xd4d0c4, 0xa4a091],
    joint: 0x7b7668,
  },
  stairs: [0xe9dec2, 0xddd0b1, 0xf1e8d0],
  rim: [0xf1e7cb, 0xe2d4ae],
  openSea: true,
};

// ---- 모래 사막: 금빛 모래 언덕, 마른 바위, 오아시스 둘레의 풀
const GOLD = [0xe8c27a, 0xe1b86d, 0xeecb87, 0xdbb065];
const GOLD_HIGH = [0xf1d396, 0xebca89, 0xf5daa2];
const PACKED = [0xc99c5b, 0xbf9251, 0xd2a767];
const DRY_ROCK = [0xb18a5a, 0xa37d4f, 0xbe976a, 0x9a744a];

const desert: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt }) {
    if (near < 0.22) return near < 0.09 ? 0x8a7146 : h > 0.5 ? 0xb39a63 : 0xa88f5a;
    if (grass || near < 0.6) {
      // 오아시스 물가의 풀은 물에서 멀어질수록 성기다.
      const keep = grass ? 1 : 1 - (near - 0.22) / 0.38;
      if (hash2(sx >> 1, sy >> 1) < keep * 0.95) return h > 0.985 ? 0xf2d27a : h < 0.08 ? 0x5f7a2e : pick(OASIS, fine * 0.8 + h * 0.2);
    }
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0xae8146 : hash2((sx + row * 5) >> 3, row) > 0.82 && sy % 4 < 1 ? 0xdcb27a : pick(PACKED, hash2(sx >> 1, sy));
    }
    if (foot < 0.26) return h > 0.8 ? 0x7c5a34 : h > 0.6 ? 0xc49a62 : 0x9a744a;
    if (stone) {
      const u = Math.abs(frac(gx * 0.38 + wide * 1.4) - 0.5);
      const v = Math.abs(frac(gy * 0.38 + fine * 1.2) - 0.5);
      return u < 0.024 || v < 0.024 ? 0x7d5b38 : u < 0.05 || v < 0.05 ? 0xc9a273 : h > 0.94 ? 0x8d6a42 : pick(DRY_ROCK, fine + (h - 0.5) * 0.25);
    }
    if (dirt) {
      const u = gx * 2.3 + Math.sin(gy * 3.3 + gx) * 0.3;
      const v = gy * 2.3 + Math.sin(gx * 2.9 - gy) * 0.3 + (Math.floor(u) & 1) * 0.5;
      if (frac(u) < 0.08 || frac(v) < 0.09) return 0xa9824e;
    }
    const tone = fine * 0.6 + wide * 0.5 + (h - 0.5) * 0.2;
    const c = pick(level >= 2 || wide > 0.7 ? GOLD_HIGH : GOLD, tone);
    if (h > 0.996) return 0xb0874f;
    // 바람이 남긴 모래 물결: 비스듬한 줄의 어두운 골과 밝은 등
    const ripple = frac(gx * 0.85 + gy * 0.42 + wide * 2.6 + Math.sin(gy * 0.6) * 0.3);
    return ripple < 0.1 ? shade(c, 0.9) : ripple < 0.18 ? shade(c, 1.05) : c;
  },
  bank: [0xc49a5c, 0xa98048, 0x93703f],
  water: { shallow: 0x7fd6c0, mid: 0x33a7a4, deep: 0x227789, foam: 0xe9f6e4, foamWide: 0.06 },
  cliff: {
    tuft: [0xe8c27a, 0xdbb065, 0xeecb87],
    vine: null,
    dirt: [0xd4a565, 0xc99858, 0xdcb174],
    rock: [0xb88d58, 0x9a7448],
    strata: [0xc9955a, 0xdcae6e, 0xe8c584, 0xb8844c, 0xd4a265, 0xe2b978, 0xa8783f, 0xd9aa68],
    broken: true,
    crag: [0xb88d58, 0xc99a62, 0xa87d4a, 0xd1a46a],
    joint: 0x76552f,
  },
  stairs: [0xd9b27a, 0xcca46c, 0xe4be88],
  rim: [0xe1b86d, 0xcfa35a],
};

// ---- 대나무 산골: 짙은 풀밭, 다져진 흙길, 돌로 쌓은 축대, 차밭 이랑, 푸른빛이 도는 논물
const VALLEY = [0x4e8a3a, 0x58953f, 0x62a046, 0x468034];
const PADDY_BANK = [0x6f8f4a, 0x7d9a52, 0x64844a];
const GREY_SLAB = { stone: [0x9a9c92, 0x8e9086, 0xa6a89e, 0x84877c], gap: [0x5e6158, 0x6a6d63], stain: 0x7f9a5e } as const;

const bamboo: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt }) {
    if (stone) {
      const c = slab(gx, gy, 1.2, h, 0.05, GREY_SLAB);
      if (c >= 0) return c;
    }
    if (near < 0.2) return h > 0.8 ? 0x8a8a6a : near < 0.08 ? 0x4d5b35 : pick(PADDY_BANK, fine);
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0x7a5f3e : hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0xb39468 : pick([0xa3845a, 0x9a7b52, 0xab8d63], hash2(sx >> 1, sy));
    }
    // 차밭 이랑: 동서로 난 흙 고랑
    if (dirt) return frac(gy * 0.5 + 0.25) < 0.3 ? (h > 0.7 ? 0x6b4f33 : 0x5c432b) : pick([0x7a5a3a, 0x846343, 0x6f5236], fine);
    if (foot < 0.26) return h > 0.84 ? 0x8e9086 : h > 0.5 ? 0x3f6f2c : 0x386427;
    if (h > 0.993) return grass ? 0xf6f0c8 : 0xdcd27a;
    if (h < 0.06) return 0x3a6a2a;
    const c = pick(VALLEY, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    return level >= 3 ? shade(c, 0.94) : c;
  },
  bank: [0x8a8a6a, 0x707254, 0x5a5c42],
  water: { shallow: 0x9fd0b0, mid: 0x5ea79c, deep: 0x2f7275, foam: 0xe6f5ea, foamWide: 0.05 },
  cliff: {
    tuft: [0x4e8a3a, 0x58953f, 0x3f7a30],
    vine: [0x3f6f28, 0x4c7a34, 0x58953f],
    dirt: [0x9a9c92, 0x8e9086, 0xa6a89e, 0x84877c],
    rock: [0x9a9c92, 0x84877c],
    masonry: true,
    crag: [0x8e9086, 0x80837a, 0x9a9c92, 0x74776d],
    joint: 0x4b4e45,
  },
  stairs: [0xa6a89e, 0x9a9c92, 0xb2b4aa],
  rim: [0x4e8a3a, 0x468034],
};

// ---- 화산 기슭(2026-12-22 사용자 "회색계열이 아닌 붉은색 계열", "더 밝은 붉은색"): 밝은 붉은 화산암 위에 검은 굳은 용암, 주황빛으로 빛나는 넓은 틈, 바깥은 붉은 재 언덕.
// 붉은 협곡(주황빛 사암)과 헷갈리지 않게 노란 기가 적은 새빨간 쪽으로 두고 검은 용암을 섞는다.
const SCORIA = [0xcc3a2e, 0xd44436, 0xc2342a, 0xdc4e3e];
const BASALT = [0x3a2b28, 0x43312d, 0x4d3631, 0x332623];
const CINDER = [0x8e3a30, 0x983f34, 0x86352c, 0xa04638];

const volcano: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt, out }) {
    if (near < 0.2) return h > 0.9 ? 0xd2bd58 : near < 0.08 ? 0x34302d : 0x5e5a52;
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0x4a3a36 : hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0x9a8e86 : pick([0x7d716b, 0x857971, 0x776b65], hash2(sx >> 1, sy));
    }
    // 붉은 틈: 검은 껍질 사이로 주황빛이 넓게 비친다(가운데일수록 밝다). 흐르는 용암은 없다.
    if (dirt) {
      const u = gx * 1.25 + Math.sin(gy * 2.1 + gx) * 0.4;
      const v = gy * 1.25 + Math.sin(gx * 1.9 - gy) * 0.4 + (Math.floor(u) & 1) * 0.5;
      const e = Math.min(0.5 - Math.abs(frac(u) - 0.5), 0.5 - Math.abs(frac(v) - 0.5)) + (h - 0.5) * 0.02;
      if (e < 0.035) return h > 0.5 ? 0xffd36a : 0xffbe4f;
      if (e < 0.075) return h > 0.4 ? 0xff9232 : 0xf77d28;
      if (e < 0.11) return 0xe0521e;
      if (e < 0.15) return h > 0.5 ? 0x8a2a18 : 0x6e2216;
      return h > 0.96 ? 0x7a2a18 : pick([0x2f2422, 0x372926, 0x2a201e], fine);
    }
    if (grass) return h > 0.985 ? 0xd8d070 : h < 0.1 ? 0x5a2a22 : pick([0x5f7a3a, 0x6b8442, 0x56703a], fine * 0.8 + h * 0.2);
    if (foot < 0.24) return h > 0.85 ? 0x6a2a22 : 0x3a2623;
    // 굳은 용암: 밧줄처럼 휘어 감긴 결
    if (stone) {
      const t = frac(gx * 0.9 + Math.sin(gy * 1.7 + wide * 6) * 0.55 + fine * 0.3);
      return t < 0.12 ? 0x1f1a18 : t < 0.22 ? 0x55403a : h > 0.95 ? 0x6a3a30 : pick([0x352b28, 0x3d312d, 0x302725], fine);
    }
    if (h > 0.995) return 0x2a201e;
    // 바깥: 붉은 재 언덕. 군데군데 검은 용암이 드러난다.
    if (out) {
      if (wide < 0.24) return pick(BASALT, fine * 0.7 + (h - 0.5) * 0.2);
      return pick(CINDER, fine * 0.7 + wide * 0.3 + (h - 0.5) * 0.15);
    }
    // 걷는 땅: 밝은 붉은 화산암. 낮은 데에 검은 용암 얼룩, 잔 검은 돌이 흩어진다.
    if (wide < 0.24 - level * 0.05) return pick(BASALT, fine * 0.7 + wide * 0.4 + (h - 0.5) * 0.15);
    if (h > 0.975) return 0x3a2b28;
    const c = pick(SCORIA, fine * 0.7 + wide * 0.3 + (h - 0.5) * 0.15);
    return level >= 3 ? shade(c, 1.05) : c;
  },
  bank: [0x5e5a52, 0x4a4541, 0x3a3532],
  water: { shallow: 0xa6dcd2, mid: 0x62b5b0, deep: 0x2f7f86, foam: 0xeef6ee, foamWide: 0.06 },
  cliff: {
    tuft: [0xc8402e, 0xb83a2a, 0xd44c36],
    vine: null,
    dirt: [0x8a2e24, 0x9a3428, 0x7a2a22],
    rock: [0xa83a2c, 0x4a2c27],
    strata: [0x8e2e24, 0x3a2724, 0xa8382a, 0x2e2220, 0x9a3226, 0x4a2e2a, 0xb4402e, 0x34241f],
    broken: true,
    crag: [0x7e2c24, 0x4a2c27, 0x93342a, 0x3a2622],
    joint: 0x1e1412,
  },
  stairs: [0x77716a, 0x6a645e, 0x857f77],
  rim: [0xc8402e, 0xb83a2a],
  stoneBridge: { slab: [0x6a645e, 0x5e5852, 0x77716a, 0x544e49], gap: 0x2a2624, rim: 0x1f1c1b, side: [0x4a4442, 0x3a3533] },
};

// ---- 등대 곶(2026-12-22): 바닷바람에 낮게 자란 짙은 초록 풀밭, 회색 해안 절벽과 자갈 바닷가, 짙은 파란 바다와 흰 파도. 산호 석호의 흰 모래·청록 물과 다르게.
const HEADLAND = [0x2f6a2c, 0x3a7a33, 0x2a6128, 0x44843a];
/** 맵 밖: 누렇게 마른 바닷가 황야 */
const MOOR = [0x76783f, 0x828446, 0x6b6e3a, 0x8c8a4e];
const PEBBLE = [0x9a9a96, 0x8a8a87, 0xaaa9a4, 0x7b7c7a];

const cape: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, out }) {
    if (near < 0.7) {
      // 자갈 바닷가: 물에 가까울수록 젖어 어둡다.
      const c = pick(PEBBLE, hash2(sx >> 1, sy >> 1) * 0.8 + h * 0.2);
      return near < 0.18 ? shade(c, 0.74) : near < 0.45 ? shade(c, 0.86) : h > 0.97 ? 0xe9e6de : c;
    }
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0x8f8568 : hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0xc9bfa4 : pick([0xb3a888, 0xaa9e7e, 0xbbb192], hash2(sx >> 1, sy));
    }
    if (foot < 0.26) return h > 0.8 ? 0x6e6f6c : h > 0.55 ? 0x585a58 : 0x3d5f30;
    if (stone) {
      // 드러난 회색 바위: 비스듬히 갈라진 판
      const u = Math.abs(frac(gx * 0.5 + gy * 0.22 + wide * 1.4) - 0.5);
      return u < 0.03 ? 0x4e504f : h > 0.92 ? 0x9a9b97 : pick([0x7b7d7a, 0x868884, 0x707270], fine + (h - 0.5) * 0.25);
    }
    // 바람에 누운 짙은 풀과 하얀 들꽃(바깥 땅은 조금 더 누렇고 흐리다)
    const streak = frac(gx * 0.42 - gy * 0.3 + wide * 2 + Math.sin(gy * 0.8) * 0.2);
    if (!out && !grass && h > 0.992) return hash2(sy >> 1, sx >> 1) > 0.5 ? 0xf6f3e8 : 0xf2d55c;
    const d = pick(out ? MOOR : HEADLAND, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    return streak < 0.07 ? shade(d, 1.1) : streak < 0.12 ? shade(d, 0.92) : level >= 3 ? shade(d, 1.04) : d;
  },
  bank: [0x8a8a87, 0x6f706e, 0x5c5d5b],
  water: { shallow: 0x3f8fc0, mid: 0x1d5f9c, deep: 0x113f75, foam: 0xf7fbff, foamWide: 0.24 },
  cliff: {
    tuft: [0x3f7a34, 0x4a863a, 0x55913f],
    vine: null,
    dirt: [0x77736a, 0x6b675f, 0x827e74],
    rock: [0x8e8f8b, 0x6d6e6b],
    strata: [0x7b7c79, 0x8a8b87, 0x6c6d6a, 0x959692, 0x757673, 0x828380],
    broken: true,
    crag: [0x7f807c, 0x6f706d, 0x8d8e8a, 0x626360],
    joint: 0x3a3b3a,
  },
  stairs: [0x9a9b97, 0x8a8b87, 0xa8a9a5],
  rim: [0x4a863a, 0x3f7a34],
  openSea: true,
};

// ---- 소금 평원(2026-12-22): 육각으로 갈라진 흰 소금 바닥, 하늘이 비치는 얕은 호수(물가는 옅은 분홍), 흰·분홍 켜의 소금 둔덕. 맵 밖은 베이지·회색 마른 흙.
const SALT = [0xf4f3ee, 0xefeee8, 0xf8f7f2, 0xeae9e2];
const PLAYA = [0xc9b79a, 0xbfae8f, 0xd3c3a6, 0xb5a487];

/** 육각 금까지의 거리(0이면 금 위). 월드 칸 자리를 육각 격자로 나눈다. */
function hexEdge(gx: number, gy: number, size: number) {
  const x = gx / size;
  const y = gy / size;
  const q = x * 0.57735 - y / 3;
  const r = (y * 2) / 3;
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  const fq = q - rq;
  const fr = r - rr;
  const fs = -fq - fr;
  return 1 - Math.max(Math.abs(fq - fr), Math.abs(fr - fs), Math.abs(fs - fq));
}

const salt: HillLook = {
  ground({ gx, gy, sx, sy, h, near, foot, path, wide, fine, stone, out }) {
    if (out) {
      // 맵 밖: 마른 흙벌에 소금기가 군데군데 하얗게 남았다
      if (near < 0.4) return near < 0.15 ? 0xa89a86 : 0xd8d2c6;
      if (wide > 0.66 && fine > 0.45) return h > 0.5 ? 0xe9e6de : 0xdedad0;
      const c = pick(PLAYA, fine * 0.7 + wide * 0.3);
      return foot < 0.24 ? shade(c, 0.88) : h > 0.97 ? 0xe2d8c4 : c;
    }
    if (near < 0.7) {
      // 젖은 물가: 소금이 녹아 매끈하고 옅은 분홍이 비친다
      return near < 0.2 ? 0xd9c9ce : near < 0.45 ? (h > 0.8 ? 0xffffff : 0xeedfe2) : h > 0.9 ? 0xffffff : 0xf3ecea;
    }
    if (path > 0) return path < 0.1 && h > 0.5 ? 0xc8c4ba : pick([0xdedbd2, 0xd6d3c9, 0xe4e1d9], hash2(sx >> 1, sy));
    if (foot < 0.26) return h > 0.6 ? 0xd8d0c8 : 0xc9beb5;
    if (stone) {
      // 소금 블록 둔덕: 흰 덩이 사이의 분홍 줄눈
      const row = Math.floor(gy * 2.2);
      const col = Math.floor(gx * 1.6 + (row & 1) * 0.5);
      const seam = frac(gy * 2.2) < 0.12 || frac(gx * 1.6 + (row & 1) * 0.5) < 0.08;
      return seam ? 0xd9bcbc : pick([0xf7f2ee, 0xefe6e2, 0xfbf8f5], hash2(col, row) * 0.8 + h * 0.2);
    }
    const e = hexEdge(gx + wide * 0.3, gy - wide * 0.2, 1.15);
    if (e < 0.05) return h > 0.3 ? 0xffffff : 0xfdfdfb;
    if (e < 0.11) return 0xd3d8da;
    return pick(SALT, fine * 0.6 + h * 0.4);
  },
  bank: [0xe8e4dc, 0xd8d2c8, 0xc8c0b4],
  water: { shallow: 0xf1cbd3, mid: 0xc3e3f1, deep: 0x9fd0ec, foam: 0xffffff, foamWide: 0.2 },
  cliff: {
    tuft: [0xffffff, 0xf4f3ee, 0xeae9e2],
    vine: null,
    dirt: [0xe6ddd5, 0xd8cdc4, 0xefe8e1],
    rock: [0xe6e0d8, 0xcfc6bc],
    strata: [0xf3efe8, 0xe8d6d2, 0xfaf7f2, 0xdcc6be, 0xeee6dd, 0xd2bcb4],
    crag: [0xf3efe8, 0xe2d4ce, 0xfaf7f2, 0xcdbcb4],
    joint: 0xb8a89c,
  },
  stairs: [0xf4f1ea, 0xe6e0d6, 0xfbf9f4],
  rim: [0xffffff, 0xf1efe8],
};

// ---- 빙하 골짜기(2026-12-22): 바닥은 깊은 눈(deepSnow, workGround.ts)이라 이 겉모습은 절벽·물·바깥 땅에만 쓰인다. 절벽은 푸른 얼음 켜 사이로 회색 바위 띠가 지난다.
const SCREE = [0x8d939a, 0x7f868e, 0x9aa1a8, 0x737a82];

const glacier: HillLook = {
  ground({ sx, sy, h, near, foot, path, fine }) {
    if (near < 0.5) return near < 0.18 ? 0x9dbcd3 : 0xdbe6ef;
    if (path > 0) return pick([0xcdd2db, 0xc4cad4, 0xd6dbe3], hash2(sx >> 1, sy));
    return foot < 0.26 ? shade(pick(SCREE, h), 0.86) : pick(SCREE, fine * 0.7 + h * 0.3);
  },
  bank: [0xb9c6d2, 0x9fb0c0, 0x8a9bab],
  water: { shallow: 0xbfe6f4, mid: 0x7cc4e6, deep: 0x3f8fc8, foam: 0xf4fbff, foamWide: 0.2, fall: [0xd8f2fb, 0xa8dcf2, 0xf4fcff, 0x8fcbe8] },
  cliff: {
    tuft: [0xffffff, 0xeef4fa, 0xdde8f2],
    vine: null,
    dirt: [0x8a949e, 0x7a848e, 0x9aa3ac],
    rock: [0x9aa3ac, 0x7a848e],
    strata: [0x9fd3ee, 0x7fbfe4, 0xb9e2f4, 0x8a949e, 0x6fb0dc, 0xa7d9f0],
    crag: [0x8fcbe8, 0x6fb0dc, 0xb3e0f2, 0x5a9ccc],
    joint: 0x3f6f96,
  },
  stairs: [0xc8d6e2, 0xb4c4d2, 0xdce6ee],
  rim: [0xffffff, 0xeef4fa],
  snowShadow: [0.12, 0x84a8d2, 0.28],
};

// ---- 바람의 섬: 하늘 섬과 같은 하늘에, 바람에 눕는 밝은 풀결과 흰 석회암 절벽
const BREEZE = [0x7cc15a, 0x8acb63, 0x98d46e, 0x6fb551];

const wind: HillLook = {
  ...sky,
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, dirt }) {
    if (stone) {
      const c = slab(gx, gy, 1, h, 0.03, WHITE_SLAB);
      if (c >= 0) return c;
    }
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0xb9a57c : hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0xf0e6cc : pick([0xdccfae, 0xd3c5a2, 0xe4d8b9], hash2(sx >> 1, sy));
    }
    if (near < 0.2) return h > 0.6 ? 0xf2f5f9 : 0xc3cfdd;
    if (foot < 0.24) return h > 0.8 ? 0xeef1f4 : 0x5f9a4c;
    // 짧은 들꽃(흰색과 노란색)
    if (dirt ? hash2(sx >> 1, sy >> 1) > 0.8 : h > 0.993) return hash2(sy >> 1, sx >> 1) > 0.5 ? 0xffffff : 0xf6dc5a;
    // 바람에 누운 풀결: 비스듬한 밝은 줄
    const streak = frac(gx * 0.55 - gy * 0.25 + wide * 2.2 + Math.sin(gy * 0.9) * 0.2);
    const c = pick(BREEZE, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    return streak < 0.08 ? shade(c, 1.12) : streak < 0.14 ? shade(c, 0.94) : level ? c : shade(c, 0.98);
  },
  cliff: {
    tuft: [0x7cc15a, 0x6fb551, 0x98d46e],
    vine: [0x6fb551, 0x5a9e44, 0x8acb63],
    dirt: [0xf1efe6, 0xe4e1d4, 0xd6d2c2],
    rock: [0xf4f2ea, 0xdcd8ca],
    strata: [0xf3f1e9, 0xe6e3d6, 0xf8f6f0, 0xdcd8ca, 0xeceadf, 0xd2cebf],
    broken: true,
    crag: [0xeceadf, 0xe0dccf, 0xf4f2ea, 0xd2cebf],
    joint: 0xa9a796,
  },
  rim: [0x8acb63, 0x7cc15a],
};

// ---- 버섯 숲(2026-12-22 셋째 차례 둘째 묶음): 푸른빛 도는 짙은 이끼 바닥, 검은 흙 오솔길, 이끼 낀 회색 바위, 뿌리가 드러난 검은 흙 벼랑. 대나무 산골의 밝은 초록·차밭과 다르게.
const MOSS_FLOOR = [0x3f6e3c, 0x467a42, 0x386436, 0x4f8448];
const MOSS_DEEP = [0x2f5a34, 0x335f38, 0x2b5230];
const LOAM = [0x5a4632, 0x634e38, 0x52402e];
const LITTER = [0x6a5236, 0x5e4a30, 0x765c3c];
const MOSS_ROCK = [0x7a7f78, 0x868b82, 0x6e736c];

const moss: HillLook = {
  ground({ gx, gy, sx, sy, h, near, foot, path, wide, fine, stone, dirt, out }) {
    if (near < 0.45) return near < 0.16 ? 0x2c4a33 : pick(MOSS_DEEP, fine);
    if (path > 0) {
      if (path < 0.12) return h > 0.5 ? 0x4a5a34 : 0x3e4d2e;
      const row = Math.floor(sy / 4);
      return hash2((sx + row * 5) >> 3, row) > 0.86 && sy % 4 < 1 ? 0x766048 : pick(LOAM, hash2(sx >> 1, sy));
    }
    if (stone) {
      // 이끼 낀 회색 바위: 비스듬히 갈라진 판 위에 이끼 덩이
      if (fine > 0.62) return pick(MOSS_FLOOR, h);
      const u = Math.abs(frac(gx * 0.5 + gy * 0.22 + wide * 1.4) - 0.5);
      return u < 0.03 ? 0x4b4f4a : pick(MOSS_ROCK, fine + (h - 0.5) * 0.25);
    }
    if (foot < 0.24) return h > 0.8 ? 0x5a6b4a : 0x2f5333;
    if (dirt) return fine > 0.7 ? pick(MOSS_FLOOR, h) : pick(LITTER, h * 0.4 + fine * 0.6);
    // 이끼 바닥: 넓은 이끼 덩이의 명암과 드문 흰·빨간 작은 버섯 점(바깥 땅에는 없음)
    if (!out && h > 0.994) return hash2(sy >> 1, sx >> 1) > 0.6 ? 0xf2efe6 : 0xd9584a;
    const c = pick(MOSS_FLOOR, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    return wide < 0.3 ? shade(c, 0.9) : wide > 0.75 ? shade(c, 1.07) : c;
  },
  bank: [0x3a5a3a, 0x2f4d32, 0x26402a],
  water: { shallow: 0x4f8a78, mid: 0x2f6a62, deep: 0x1f4f4c, foam: 0xd8efe6, foamWide: 0.1 },
  cliff: {
    tuft: [0x467a42, 0x3f6e3c, 0x55894c],
    vine: [0x3f6e3c, 0x2f5a34, 0x55894c],
    dirt: [0x4a3a2a, 0x564432, 0x3f3124],
    rock: [0x6e736c, 0x5a5f58],
    crag: [0x6a7066, 0x5f655c, 0x767c72, 0x545a52],
    joint: 0x2f332e,
  },
  stairs: [0x7a7f78, 0x6e736c, 0x868b82],
  rim: [0x467a42, 0x3f6e3c],
  logBridge: { bark: [0x6b4a30, 0x5e4029, 0x775337], moss: [0x4f8448, 0x467a42], rim: 0x2e1f14, side: [0x4a3220, 0x3b2819] },
};

// ---- 하늘 폭포(2026-12-22 셋째 차례 둘째 묶음): 물보라에 젖은 짙은 에메랄드 풀, 젖은 푸른 회색 바위, 청록 물. 하늘 섬·바람의 섬의 흰 돌·연두와 다르게.
const EMERALD = [0x3f9a5a, 0x48a764, 0x378e52, 0x52b06c];
const WET_SLAB = { stone: [0x9fb2bf, 0x93a7b5, 0xabbdc9, 0x8a9eac], gap: [0x5d7080, 0x67798a], stain: 0x6fae7c } as const;
/** 무지개 빛 들꽃 */
const BOW_PETAL = [0xe8584a, 0xf29a3e, 0xf4d65a, 0x6fb8f0, 0x9a7ad8];

const falls: HillLook = {
  ...sky,
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, dirt }) {
    if (stone) {
      const c = slab(gx, gy, 1, h, 0.04, WET_SLAB);
      if (c >= 0) return c;
    }
    if (path > 0) {
      const c = slab(gx, gy, 2, h, path < 0.22 ? 0.5 : 0.16, WET_SLAB);
      if (c >= 0) return c;
    }
    if (near < 0.2) return h > 0.6 ? 0xe8f4f6 : 0xa9c4cc;
    if (foot < 0.24) return h > 0.8 ? 0xb8ccd6 : 0x2f7a48;
    if (dirt ? hash2(sx >> 1, sy >> 1) > 0.78 : h > 0.993) return BOW_PETAL[(hash2(sy >> 1, (sx >> 1) + (dirt ? 0 : 9)) * BOW_PETAL.length) | 0];
    const c = pick(EMERALD, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    return level ? c : shade(c, 0.97);
  },
  bank: [0xb8ccd6, 0x9fb2bf, 0x87a0ae],
  water: { shallow: 0xa8f0f0, mid: 0x4fcbe0, deep: 0x2898c8, foam: 0xffffff, foamWide: 0.14, fall: [0xc8f4fa, 0x8fe0f0, 0xffffff, 0xa8eaf4] },
  cliff: {
    tuft: [0x48a764, 0x3f9a5a, 0x5cbc74],
    vine: [0x3f9a5a, 0x2f7a48, 0x5cbc74],
    dirt: [0x8a7a66, 0x7c6c58, 0x978873],
    rock: [0x9fb2bf, 0x8296a6],
    broken: true,
    crag: [0x93a7b5, 0x879cab, 0xa1b4c1, 0x7a8fa0],
    joint: 0x4d5f6e,
  },
  stairs: [0xb7c7d2, 0xa9bbc8, 0xc5d3dd],
  rim: [0x52b06c, 0x48a764],
};

export const HILL_LOOKS: Record<HillLookId, HillLook> = { beach, temple, canyon, spring, sky, lagoon, desert, bamboo, volcano, wind, cape, salt, glacier, moss, falls };
