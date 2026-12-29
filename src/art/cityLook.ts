import type { HillLook, LookPoint, StreetLook } from './hillLook';
import { hash2 } from './pixels';
import { groundsExtra, streetExtra } from './schoolLook';

/**
 * 포장한 거리의 겉모습(2026-12-24 시안): 차도, 보도, 횡단보도, 골목, 마당. hillLook.ts에서는 타입만 가져온다.
 * 바닥의 종류는 맵 자료의 built 칸 값으로 받는다(hillMaps.ts built, 값 = 종류 × 16 + 덧값). 맵 이름은 모른다.
 *   1 차도(x로 뻗음)·2 차도(y로 뻗음): 덧값 = (폭 − 1) × 4 + 길을 가로질러 몇째 칸인지. 폭 4는 가운데 노란 두 줄, 양 끝 칸에는 흰 가장자리 줄
 *   3 교차로(줄 없는 아스팔트)   4 횡단보도(x로 뻗은 차도 위)·5 횡단보도(y로 뻗은 차도 위)
 *   6 보도: 덧값 = 차도와 닿은 변(1 −x, 2 +x, 4 −y, 8 +y)에 경계석   7 골목: 덧값 = 풀밭과 닿은 변(같은 차례)
 *   8 마당: 0 잔디, 1 텃밭, 2 자갈   9 쉼터 바닥   10 정류장 앞 차도(덧값은 차도와 같음)   13 점자 블록
 *   14 둥근 광장(겉모습의 rings를 가운데로 고리 모양 돌바닥. rings가 없는 겉모습에서는 쉼터 바닥)
 *   11 대각선 횡단보도가 있는 사거리(겉모습의 scramble을 가운데로 X 꼴 흰 줄. scramble이 없으면 줄 없는 아스팔트)
 * 값이 0인 칸(적지 않은 칸)은 풀이 자란 빈 땅이다.
 */
export const CITY = { roadX: 1, roadY: 2, cross: 3, zebraX: 4, zebraY: 5, walk: 6, alley: 7, yard: 8, plaza: 9, bay: 10, tactile: 13, ring: 14, scramble: 11 } as const;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

interface Tones {
  asphalt: readonly number[];
  /** 덧씌운 자리(조금 다른 빛) */
  patch: readonly number[];
  line: number;
  centre: number;
  gutter: number;
  curb: readonly number[];
  /** 보도 블록의 빛깔들과 줄눈, 한 장의 크기(칸: 길이, 너비) */
  paver: readonly number[];
  paverGap: number;
  paverSize: readonly [number, number];
  alley: readonly number[];
  alleyGap: number;
  alleySize: number;
  /** 골목 가장자리에 낀 이끼(없으면 깨끗한 가장자리 돌) */
  alleyEdge: readonly number[];
  lawn: readonly number[];
  bloom: readonly number[];
  soil: readonly number[];
  sprout: number;
  gravel: readonly number[];
  plaza: readonly number[];
  plazaGap: number;
  tactile: readonly [number, number];
  wild: readonly number[];
  wildDark: number;
  /** 오래된 길: 금과 얼룩이 있다 */
  worn: boolean;
  /** 둥근 광장(14)의 가운데(칸)와 고리 돌의 빛깔. 한 맵에 둥근 광장은 하나다. */
  rings?: { at: readonly [number, number]; dark: readonly number[] };
  /** 맵 밖에서 이 x(칸)보다 동쪽으로 나가는 길은 차도가 아니라 돌 깔린 산책길로 그린다(폭 두 칸). */
  walkEast?: number;
  /** 맵 밖에서 이 x(칸)보다 동쪽으로 나가는 길은 차도 두 칸과 좁은 보도로 그린다(작은 마을로 가는 길). */
  slimEast?: number;
  /** 대각선 횡단보도(11)가 있는 사거리의 가운데(칸) */
  scramble?: readonly [number, number];
  /** 풀은 화단에만 있다: 빈 땅도 보도 돌로 깐다. */
  paved?: true;
  /** 맵 밖으로 나가는 길을 차도가 아니라 보도 돌로 그린다(차가 다니지 않는 거리) */
  walkOut?: true;
  /** 시작마을의 색으로 칠할 때의 돌과 길(fieldStreet.ts) */
  street?: Partial<StreetLook>;
  /** 이 빛깔표만의 바닥(학교 운동장처럼 한 구역에만 있는 것). 값을 돌려주면 그 빛깔로 칠하고 아니면 아래 셈으로 간다. */
  extra?: (p: LookPoint) => number | undefined;
}

/** 맵의 pathHalf와 같은 값: 맵 밖에서 차도와 보도를 그리는 폭(칸) */
export const OUT_HALF = 3.6;

function ground(t: Tones, p: LookPoint): number {
  const { gx, gy, sx, sy, h } = p;
  const more = t.extra?.(p);
  if (more !== undefined) return more;
  const kind = p.built ?? 0;
  const type = kind >> 4;
  const sub = kind & 15;
  const fx = frac(gx);
  const fy = frac(gy);
  const asphalt = () => {
    const c = pick(p.wide > 0.63 && t.worn ? t.patch : t.asphalt, hash2(sx >> 1, sy) * 0.999);
    if (t.worn && h > 0.975) return shade(c, 0.86);
    return h > 0.992 ? shade(c, 1.18) : c;
  };
  if (p.out) {
    // 맵 밖: 길 끝에서 나가는 길은 아스팔트와 좁은 보도, 그 밖은 풀밭
    // p.path = 길 반폭(OUT_HALF) - 길 가운데에서의 거리(칸)
    const d = OUT_HALF - p.path;
    if (t.walkOut) {
      if (d < 1.5) return pick(t.plaza, hash2(sx >> 2, sy >> 1) * 0.999);
      if (d < 1.64) return pick(t.curb, h);
      return pick(t.paver, hash2(sx >> 2, sy >> 1) * 0.999);
    }
    if (t.walkEast !== undefined && gx >= t.walkEast) {
      if (d < 1.0) return pick(t.paver, hash2(sx >> 2, sy >> 1) * 0.999);
      if (d < 1.14) return pick(t.curb, h);
      if (p.foot < 0.2) return t.wildDark;
      return p.fine > 0.74 ? shade(pick(t.wild, h), 0.93) : pick(t.wild, p.wide * 0.7 + h * 0.3);
    }
    if (t.slimEast !== undefined && gx >= t.slimEast) {
      if (d < 0.93) return asphalt();
      if (d < 1.0) return t.gutter;
      if (d < 1.16) return pick(t.curb, h);
      if (d < 2.0) return pick(t.paver, hash2(sx >> 2, sy >> 1) * 0.999);
      if (p.foot < 0.2) return t.wildDark;
      return p.fine > 0.74 ? shade(pick(t.wild, h), 0.93) : pick(t.wild, p.wide * 0.7 + h * 0.3);
    }
    if (d < 1.72) return d < 0.06 && frac(sy / 14) < 0.55 ? t.centre : asphalt();
    if (d < 1.82) return t.gutter;
    if (d < 1.98) return pick(t.curb, h);
    if (d < 3.2) return pick(t.paver, hash2(sx >> 2, sy >> 1) * 0.999);
    if (p.foot < 0.2) return t.wildDark;
    return p.fine > 0.74 ? shade(pick(t.wild, h), 0.93) : pick(t.wild, p.wide * 0.7 + h * 0.3);
  }
  if (type === CITY.roadX || type === CITY.roadY || type === CITY.bay) {
    const wide = (sub >> 2) + 1;
    const a = (sub & 3) + (type === CITY.roadY ? fx : fy);
    const along = type === CITY.roadY ? gy : gx;
    if (a < 0.07 || a > wide - 0.07) return t.gutter;
    if (wide >= 3 && ((a > 0.2 && a < 0.3) || (a > wide - 0.3 && a < wide - 0.2))) return t.worn && h > 0.8 ? asphalt() : t.line;
    if (wide === 4) {
      const off = Math.abs(a - 2);
      if (off > 0.05 && off < 0.14) return t.worn && h > 0.86 ? asphalt() : t.centre;
    }
    if (type === CITY.bay) {
      // 정류장 앞: 보도 쪽 한 칸에 노란 빗금
      const side = a < 1 ? a : a > wide - 1 ? wide - a : 9;
      if (side > 0.36 && side < 0.94 && frac((along + (a < 1 ? a : -a)) * 0.9) < 0.2) return t.centre;
    }
    return asphalt();
  }
  if (type === CITY.scramble && t.scramble) {
    // 사거리 가운데에서 네 귀퉁이로 가는 띠 둘. 띠를 가로지르는 흰 줄을 긋는다.
    const dx = gx - t.scramble[0];
    const dy = gy - t.scramble[1];
    const off = Math.abs(Math.abs(dx) - Math.abs(dy));
    if (off < 0.8 && frac((Math.abs(dx) + Math.abs(dy)) * 1.1 + 0.1) < 0.56) return h > 0.6 ? t.line : shade(t.line, 0.95);
    return asphalt();
  }
  if (type === CITY.cross || type === CITY.scramble) return asphalt();
  if (type === CITY.zebraX || type === CITY.zebraY) {
    const across = type === CITY.zebraX ? gy : gx;
    const along = type === CITY.zebraX ? fx : fy;
    const ends = (sub & 1 && along < 0.14) || (sub & 2 && along > 0.86);
    if (!ends && frac(across * 2 + 0.2) < 0.56) return t.worn && h > 0.9 ? asphalt() : h > 0.6 ? t.line : shade(t.line, 0.95);
    return asphalt();
  }
  if (type === CITY.walk || type === CITY.tactile) {
    const edge = Math.min(sub & 1 ? fx : 9, sub & 2 ? 1 - fx : 9, sub & 4 ? fy : 9, sub & 8 ? 1 - fy : 9);
    if (type === CITY.walk) {
      if (edge < 0.15) return pick(t.curb, hash2(Math.floor(gx * 2), Math.floor(gy * 2)) * 0.999);
      if (edge < 0.2) return t.paverGap;
    }
    if (type === CITY.tactile) {
      const dot = Math.hypot(frac(gx * 4) - 0.5, frac(gy * 4) - 0.5);
      return dot < 0.3 ? t.tactile[1] : t.tactile[0];
    }
    return paver(t, gx, gy, h);
  }
  if (type === CITY.alley) {
    const edge = Math.min(sub & 1 ? fx : 9, sub & 2 ? 1 - fx : 9, sub & 4 ? fy : 9, sub & 8 ? 1 - fy : 9);
    if (edge < 0.1 + (t.worn ? p.fine * 0.16 : 0)) return pick(t.alleyEdge, h);
    const n = t.alleySize;
    const row = Math.floor(gy * n);
    const u = gx * n + (row & 1) * 0.5;
    const one = hash2(Math.floor(u) + 91, row + 13);
    if (frac(u) < 0.06 * n || frac(gy * n) < 0.06 * n) return t.alleyGap;
    if (t.worn) {
      // 맨홀 뚜껑과 덧바른 자리
      const lid = hash2(Math.floor(gx) + 5, Math.floor(gy) + 71) > 0.93 ? Math.hypot(fx - 0.5, fy - 0.5) : 9;
      if (lid < 0.3) return lid > 0.24 ? 0x4c4a48 : frac(fx * 5) < 0.3 || frac(fy * 5) < 0.3 ? 0x5e5c58 : 0x6f6c66;
      if (h > 0.97) return shade(pick(t.alley, one), 0.86);
    }
    return pick(t.alley, (one * 0.8 + p.wide * 0.2) * 0.999);
  }
  if (type === CITY.yard) {
    if (sub === 1) {
      // 텃밭: 이랑과 고랑, 줄지어 난 싹
      const furrow = frac(gy * 3);
      if (furrow > 0.38 && furrow < 0.62 && hash2(Math.floor(gx * 5), Math.floor(gy * 3)) > 0.45 && frac(gx * 5) > 0.3 && frac(gx * 5) < 0.7) return t.sprout;
      return furrow < 0.22 ? shade(pick(t.soil, h), 0.84) : pick(t.soil, hash2(sx >> 1, sy));
    }
    if (sub === 2) return h > 0.93 ? shade(pick(t.gravel, h), 0.8) : pick(t.gravel, hash2(sx >> 1, sy) * 0.999);
    // 깎은 잔디: 넓은 줄무늬가 엇갈린다.
    if (h > 0.994) return pick(t.bloom, hash2(sy, sx));
    const band = frac((gx + gy) * 0.5) < 0.5 ? 1 : 0.955;
    return shade(pick(t.lawn, hash2(sx >> 1, sy >> 1) * 0.999), band);
  }
  if (type === CITY.ring && t.rings) {
    // 고리 모양 돌바닥: 한 칸 폭의 고리마다 돌을 돌려 깔고, 가운데 두 칸은 별 무늬
    const dx = gx - t.rings.at[0];
    const dy = gy - t.rings.at[1];
    const r = Math.hypot(dx, dy);
    const turn = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5;
    if (r < 1.9) {
      const star = Math.abs(frac(turn * 8) - 0.5) * 2;
      if (r > 1.75) return t.plazaGap;
      return r < 0.35 ? t.rings.dark[0] : star > r / 1.9 ? pick(t.rings.dark, 0.99) : pick(t.plaza, 0.99);
    }
    const band = Math.floor(r);
    if (frac(r) < 0.09) return t.plazaGap;
    const n = band * 5;
    const u = turn * n + (band & 1) * 0.5;
    if (frac(u) < (0.08 * n) / (Math.PI * 2 * r)) return t.plazaGap;
    const c = pick(band % 3 === 0 ? t.rings.dark : t.plaza, hash2(Math.floor(u) + 7, band + 3) * 0.999);
    return h > 0.97 ? shade(c, 0.92) : c;
  }
  if (type === CITY.plaza || type === CITY.ring) {
    const u = gx * 2;
    const v = gy * 2;
    if (frac(u) < 0.1 || frac(v) < 0.1) return t.plazaGap;
    const c = pick(t.plaza, hash2(Math.floor(u) + 3, Math.floor(v) + 9) * 0.999);
    return (Math.floor(u) + Math.floor(v)) & 1 ? c : shade(c, 0.95);
  }
  // 빈 땅: 풀과 들꽃, 벼랑 밑은 짙다. 길(paths)은 밟아 난 흙길
  if (p.foot < 0.22) return h > 0.82 ? pick(t.curb, h) : t.wildDark;
  if (p.stone) return hash2(sx >> 2, sy >> 1) > 0.6 ? pick(t.curb, hash2(sy >> 1, sx >> 2)) : pick(t.wild, h);
  if (p.dirt && hash2(sx >> 1, sy >> 1) > 0.8) return pick(t.bloom, hash2(sy >> 1, sx >> 1));
  if (h > 0.996) return pick(t.bloom, hash2(sy, sx));
  if (h < 0.07) return t.wildDark;
  return shade(pick(t.wild, p.fine * 0.6 + p.wide * 0.3 + h * 0.1), 0.98 + p.level * 0.012);
}

/** 보도 블록: 긴 쪽이 x인 블록을 어긋나게 깐다. */
function paver(t: Tones, gx: number, gy: number, h: number) {
  const [long, short] = t.paverSize;
  const v = gy / short;
  const row = Math.floor(v);
  const u = gx / long + (row & 1) * 0.5;
  const one = hash2(Math.floor(u) + 37, row + 5);
  if (frac(u) < 0.07 / long || frac(v) < 0.07 / short) return t.paverGap;
  const c = pick(t.paver, one * 0.999);
  return h > 0.96 ? shade(c, 0.9) : frac(v) > 0.82 ? shade(c, 0.95) : c;
}

function city(t: Tones, wall: { dirt: readonly number[]; rock: readonly number[]; crag: readonly number[]; joint: number; built: readonly number[]; builtJoint: number; cap: number; stairs: readonly number[]; tuft: readonly number[]; vine: readonly number[] | null }): HillLook {
  return {
    ground: (p) => ground(t, p),
    straightRoads: true,
    street: { brick: t.worn, paved: t.paved, scramble: t.scramble, walkOut: t.walkOut, walkEast: t.walkEast, slimEast: t.slimEast, rings: t.rings?.at, ...t.street },
    bank: [wall.built[0], wall.built[1], wall.rock[0]],
    water: { shallow: 0x8fc7c4, mid: 0x4f97a4, deep: 0x2f6a84, foam: 0xe6f4f0, foamWide: 0.06 },
    cliff: {
      tuft: wall.tuft,
      vine: wall.vine,
      dirt: wall.dirt,
      rock: wall.rock,
      masonry: true,
      crag: wall.crag,
      joint: wall.joint,
      built: { kind: 'ashlar', colors: wall.built, joint: wall.builtJoint, cap: wall.cap },
    },
    stairs: wall.stairs,
    rim: [t.wild[0], t.wild[1]],
  };
}

// ---- 가 안, 따뜻한 옛 동네: 볕에 바랜 아스팔트와 덧바른 자리, 붉은 보도 블록, 금 간 콘크리트 골목과 이끼, 노란빛 도는 잔디
export const homes = city(
  {
    asphalt: [0x6f6a66, 0x77726d, 0x68635f, 0x7d7873],
    patch: [0x5f5b58, 0x666260, 0x595553],
    line: 0xe9e4d6,
    centre: 0xe2b33c,
    gutter: 0x55514e,
    curb: [0xc9c2b4, 0xbdb6a8, 0xd3cdc0],
    paver: [0xc98a6a, 0xbf7f60, 0xd29676, 0xb5795c, 0xc4a089],
    paverGap: 0x9a6a52,
    paverSize: [0.5, 0.25],
    alley: [0xb5ad9e, 0xaba393, 0xbfb7a8, 0xa39b8c],
    alleyGap: 0x857d70,
    alleySize: 1,
    alleyEdge: [0x6f8a44, 0x7c9650, 0x8a8468],
    lawn: [0x8fb250, 0x86a94a, 0x98ba58],
    bloom: [0xffffff, 0xf6d86a, 0xf2a9c0],
    soil: [0x7b5d40, 0x856648, 0x72553a],
    sprout: 0x6fae3e,
    gravel: [0xb9b2a4, 0xaaa396, 0xc6c0b3, 0x9c968a],
    plaza: [0xd8c6a4, 0xcdb996, 0xe0d0b0],
    plazaGap: 0xa8946f,
    tactile: [0xe8c244, 0xc99f2c],
    wild: [0x7fa246, 0x89ab4c, 0x769a40, 0x93b455],
    wildDark: 0x5f8236,
    worn: true,
    slimEast: 50,
  },
  {
    dirt: [0xb9a58a, 0xad997e, 0xc4b196, 0xa38f75],
    rock: [0xc4b196, 0xa38f75],
    crag: [0xa99a84, 0x9c8d78, 0xb6a791, 0x8f816d],
    joint: 0x6d5f4c,
    built: [0xc6b7a0, 0xbbab93, 0xd0c2ac, 0xb09f87, 0xc0b29c],
    builtJoint: 0x8a7b66,
    cap: 0xddd2bf,
    stairs: [0xcfc4b0, 0xc3b8a3, 0xdad0bd],
    tuft: [0x7fa246, 0x6f9240, 0x93b455],
    vine: [0x5f8a34, 0x537c2e, 0x74a044],
  },
);

// ---- 나 안, 산뜻한 새 동네: 짙고 고른 아스팔트와 또렷한 흰 줄, 밝은 화강석 보도, 무늬 블록 골목, 선명한 잔디
export const newtown = city(
  {
    asphalt: [0x4e545c, 0x535961, 0x494f57, 0x575d66],
    patch: [0x4e545c, 0x535961, 0x494f57],
    line: 0xf4f6f8,
    centre: 0xf2c94a,
    gutter: 0x3b4047,
    curb: [0xe3e6ea, 0xd8dce1, 0xeceff2],
    paver: [0xcfd4da, 0xc5cbd2, 0xd8dde2, 0xbcc3cb],
    paverGap: 0x9aa3ad,
    paverSize: [1, 0.5],
    alley: [0xe4d9c4, 0xdccfb8, 0xeadfcc, 0xd2c4ac, 0xc9a48c],
    alleyGap: 0xb3a58c,
    alleySize: 2,
    alleyEdge: [0xb9c0c8, 0xaab2bb],
    lawn: [0x6fc25a, 0x66b852, 0x7acb64],
    bloom: [0xffffff, 0xffe27a, 0xff9fb8, 0x9fd0ff],
    soil: [0x6e5a48, 0x786350, 0x655241],
    sprout: 0x58b648,
    gravel: [0xdfe2e6, 0xd2d6db, 0xeaedf0, 0xc4c9cf],
    plaza: [0xf0e6d2, 0xe6dac4, 0xf6eede],
    plazaGap: 0xbfb199,
    tactile: [0xf4d04e, 0xd9ae30],
    wild: [0x63b454, 0x6dbd5c, 0x5aaa4c, 0x78c666],
    wildDark: 0x47913e,
    worn: false,
  },
  {
    dirt: [0xcfd4da, 0xc3c9d0, 0xdadfe4, 0xb8bfc7],
    rock: [0xdadfe4, 0xb8bfc7],
    crag: [0xbfc6ce, 0xb2bac3, 0xcbd1d8, 0xa6aeb8],
    joint: 0x7e8791,
    built: [0xd9dde2, 0xcfd4da, 0xe3e6ea, 0xc5cbd2, 0xd4d9de],
    builtJoint: 0x98a1ab,
    cap: 0xf1f3f5,
    stairs: [0xe0e3e7, 0xd4d8dd, 0xebeef1],
    tuft: [0x63b454, 0x57a64a, 0x78c666],
    vine: null,
  },
);

// ---- 전망 탑이 선 산: 크림빛 돌길과 고리 돌 광장, 낙엽이 깔린 짙은 숲 바닥. 벽은 이끼 낀 잿빛 돌
export const towerhill = city(
  {
    asphalt: [0x6b6763, 0x73706b, 0x64605c, 0x797570],
    patch: [0x5c5956, 0x63605d, 0x565350],
    line: 0xe9e4d6,
    centre: 0xe2b33c,
    gutter: 0x52504c,
    curb: [0xcfc8b8, 0xc3bcac, 0xd8d2c4],
    paver: [0xd6c9ae, 0xccbea2, 0xdfd3ba, 0xc4b598, 0xd0bfa6],
    paverGap: 0xa4967a,
    paverSize: [0.5, 0.25],
    alley: [0xd9ccb0, 0xcfc1a4, 0xe2d6bc, 0xc6b79a, 0xd4bfa0],
    alleyGap: 0x9f9074,
    alleySize: 2,
    alleyEdge: [0x6f8a44, 0x7c9650, 0x9a9274],
    lawn: [0x7fa64a, 0x769d44, 0x88af52],
    bloom: [0xe0641a, 0xf0c03a, 0xc23a22, 0xffe07a],
    soil: [0x7b5d40, 0x856648, 0x72553a],
    sprout: 0x6fae3e,
    gravel: [0xb9b2a4, 0xaaa396, 0xc6c0b3, 0x9c968a],
    plaza: [0xe3d7bd, 0xd9ccb0, 0xeadfc8],
    plazaGap: 0xa89a7c,
    tactile: [0xe8c244, 0xc99f2c],
    wild: [0x6c9440, 0x769d46, 0x638a3a, 0x80a64e],
    wildDark: 0x4f7430,
    worn: true,
    walkEast: 48,
    street: { pave: 'pale' },
    rings: { at: [25, 12.5], dark: [0xc9a98a, 0xbf9c7c, 0xd3b596] },
  },
  {
    dirt: [0xa99f8c, 0x9d9380, 0xb5ab98, 0x938976],
    rock: [0xb5ab98, 0x938976],
    crag: [0x9c9484, 0x8f8778, 0xa9a191, 0x827a6c],
    joint: 0x625a4c,
    built: [0xc6bca6, 0xbbb09a, 0xd0c7b2, 0xb0a58e, 0xc0b5a0],
    builtJoint: 0x8a7f6a,
    cap: 0xddd5c2,
    stairs: [0xd6cdb8, 0xcabfa9, 0xe0d8c5],
    tuft: [0x6c9440, 0x5d8436, 0x80a64e],
    vine: [0x5f8a34, 0x537c2e, 0x74a044],
  },
);

// ---- 번화가(2026-12-25): 짙고 고른 아스팔트와 또렷한 줄, 밝은 화강석 보도, 크림빛 광장 돌. 풀은 화단에만 있다.
const DOWN_TONES: Tones = {
  asphalt: [0x50555c, 0x555a61, 0x4b5057, 0x595e66],
  patch: [0x50555c, 0x555a61, 0x4b5057],
  line: 0xf2f3f0,
  centre: 0xf0c64a,
  gutter: 0x3d4148,
  curb: [0xe0e2e4, 0xd5d8db, 0xe9ebed],
  paver: [0xcdd0d2, 0xc4c8cb, 0xd6d9db, 0xbcc0c4, 0xc9c6bf],
  paverGap: 0x9da2a8,
  paverSize: [1, 0.5],
  alley: [0xd9cfbd, 0xd0c5b1, 0xe1d8c8, 0xc7bba6, 0xc2a591],
  alleyGap: 0xa99c86,
  alleySize: 2,
  alleyEdge: [0xb9bec4, 0xaab0b7],
  lawn: [0x74b85a, 0x6bae52, 0x7fc264],
  bloom: [0xffffff, 0xffe27a, 0xff9fb8, 0x9fd0ff],
  soil: [0x6e5a48, 0x786350, 0x655241],
  sprout: 0x58b648,
  gravel: [0xd3d0c8, 0xc6c3bb, 0xdedbd4, 0xb9b6ae],
  plaza: [0xeadfc9, 0xe1d4bb, 0xf1e8d6],
  plazaGap: 0xb9aa8f,
  tactile: [0xf2cc4a, 0xd6aa2e],
  wild: [0xc9ccce, 0xc1c5c8, 0xd1d4d6, 0xbdc0c3],
  wildDark: 0xa3a8ad,
  worn: false,
  paved: true,
};
const DOWN_WALL = {
  dirt: [0xcdd0d2, 0xc1c5c8, 0xd8dbdd, 0xb6babe],
  rock: [0xd8dbdd, 0xb6babe],
  crag: [0xbdc1c5, 0xb0b5ba, 0xc9cdd0, 0xa4a9af],
  joint: 0x7c838a,
  built: [0xd7dadc, 0xcdd0d3, 0xe1e3e5, 0xc3c7ca, 0xd2d5d8],
  builtJoint: 0x969ca3,
  cap: 0xeff0f1,
  stairs: [0xdee0e2, 0xd2d5d8, 0xe9ebec],
  tuft: [0x74b85a, 0x5fa24a, 0x7fc264],
  vine: null,
};
/** 사거리: 대각선 횡단보도의 가운데는 맵 자료(hills/citydown.ts)의 사거리 한가운데다 */
export const downtown = city({ ...DOWN_TONES, scramble: [18, 17] }, DOWN_WALL);
/** 가게 거리: 차가 다니지 않아 맵 밖의 길도 돌바닥이다 */
export const downwalk = city({ ...DOWN_TONES, walkOut: true }, DOWN_WALL);
/** 작은 광장: 고리 돌바닥의 가운데는 분수다 */
export const downplaza = city({ ...DOWN_TONES, walkOut: true, rings: { at: [13.5, 13.5], dark: [0xcdb79a, 0xc3ab8c, 0xd7c3a8] } }, DOWN_WALL);
/** 뒷골목: 젖어 어두운 돌바닥과 이끼 */
export const downalley = city(
  { ...DOWN_TONES, walkOut: true, street: { pave: 'dark', lane: 'wet' }, alley: [0x8e8a86, 0x86827e, 0x97938e, 0x7d7975, 0x8a8078], alleyGap: 0x5f5c59, alleySize: 1, alleyEdge: [0x5f7a4a, 0x6b8654, 0x7a7668], plaza: [0xa9a39a, 0x9f998f, 0xb3ada4], plazaGap: 0x716c65, paver: [0x9a9792, 0x928f8a, 0xa3a09b, 0x8a8782], paverGap: 0x6a6763, gravel: [0x8f8b84, 0x858179, 0x99958e, 0x7b776f] },
  DOWN_WALL,
);
// ---- 학교 구역(정문 앞 거리, 운동장, 뒤뜰이 함께 쓴다): 밝은 모래빛 보도와 잿빛 차도, 상아빛 돌담, 맑은 풀빛. 운동장과 꽃밭은 art/schoolLook.ts가 칠한다.
const SCHOOL_TONES: Tones = {
  asphalt: [0x6a6c70, 0x727478, 0x636569, 0x787a7e],
  patch: [0x5d5f63, 0x646669, 0x57595d],
  line: 0xf0ece0,
  centre: 0xe8bb40,
  gutter: 0x505256,
  curb: [0xd6d0c2, 0xcac4b5, 0xe0dbce],
  paver: [0xe0d2b4, 0xd6c7a8, 0xe8dcc1, 0xccbc9c, 0xdcc7ae],
  paverGap: 0xab9c80,
  paverSize: [0.5, 0.5],
  alley: [0xcfc6b4, 0xc4bba8, 0xd9d1c0, 0xbab09c],
  alleyGap: 0x988e7a,
  alleySize: 3,
  alleyEdge: [0xb5ad9b, 0xa9a08d],
  lawn: [0x80b65a, 0x77ad52, 0x89bf63],
  bloom: [0xffffff, 0xf6d86a, 0xf7b6cc],
  soil: [0x6f5540, 0x7a5e47, 0x664d3a],
  sprout: 0x6cb048,
  gravel: [0xd2cab8, 0xc5bda9, 0xddd6c6, 0xb8af9b],
  plaza: [0xe3d5b8, 0xd9caab, 0xebdfc6],
  plazaGap: 0xad9d80,
  tactile: [0xeec648, 0xcfa430],
  wild: [0x78a850, 0x82b158, 0x6f9f49, 0x8cba60],
  wildDark: 0x5a883c,
  worn: false,
};
const SCHOOL_WALL = {
  dirt: [0xcabfa8, 0xbeb39b, 0xd5cbb5, 0xb3a78f],
  rock: [0xd5cbb5, 0xb3a78f],
  crag: [0xb4a994, 0xa79c87, 0xc0b6a2, 0x9a8f7b],
  joint: 0x776b58,
  built: [0xd9cfba, 0xcec3ad, 0xe3dac7, 0xc3b8a1, 0xd3c9b4],
  builtJoint: 0x94886f,
  cap: 0xeee7d6,
  stairs: [0xe2dac8, 0xd6cdb9, 0xece5d5],
  tuft: [0x78a850, 0x6a9a44, 0x8cba60],
  vine: [0x5f8a34, 0x537c2e, 0x74a044],
};
/** 정문 앞 거리: 맵 밖 북쪽의 x 14 서쪽은 학교로 들어가는 돌길 */
export const school = city({ ...SCHOOL_TONES, extra: streetExtra(14, OUT_HALF, 21.5), street: { pave: 'pale', outside: { half: 2, gate: 14, south: 21.5 } } }, SCHOOL_WALL);
/** 운동장: 트랙이 있다 */
export const schoolyard = city({ ...SCHOOL_TONES, extra: groundsExtra(true, OUT_HALF, 2), street: { pave: 'pale', outside: { half: 2 }, track: true } }, SCHOOL_WALL);
/** 뒤뜰 */
export const schoolback = city({ ...SCHOOL_TONES, extra: groundsExtra(false, OUT_HALF, 1), street: { pave: 'pale', outside: { half: 1 } } }, SCHOOL_WALL);
// ---- 골목길과 빌라촌(2026-12-25): 학교 구역의 빛깔을 바탕으로, 골목은 잔돌 바닥과 흰 회벽 축대, 빌라촌은 살구빛 보도다. 맵 밖으로 나가는 길은 돌길이다.
const LANE_WALL = {
  ...SCHOOL_WALL,
  built: [0xe6e1d6, 0xdcd6c9, 0xeeeae0, 0xd1cabb, 0xe2dccf],
  builtJoint: 0xa39c8c,
  cap: 0x55657a,
  stairs: [0xd9d4c8, 0xcbc5b7, 0xe6e2d8],
};
/** 골목길: 잔돌 골목과 이끼 낀 가장자리, 집 앞은 회색 보도 돌 */
export const lanes = city(
  {
    ...SCHOOL_TONES,
    alley: [0xb9aa8e, 0xad9e82, 0xc5b79b, 0xa39476, 0xb5a08a],
    alleyGap: 0x7d7260,
    alleySize: 1,
    alleyEdge: [0x7f9a58, 0x8ea766, 0xa9a08d],
    paver: [0xd7d2c6, 0xccc6b9, 0xe0dcd1, 0xc2bbad],
    paverGap: 0x9d9686,
    plaza: [0xdcd3c0, 0xd1c7b2, 0xe6decd],
    extra: groundsExtra(false, OUT_HALF, 1.5),
    street: { pave: 'grey', lane: 'cobble', outside: { half: 1.5 } },
  },
  LANE_WALL,
);
/** 빌라촌: 살구빛 보도와 밝은 잔디 마당, 놀이터 모래 */
export const villas = city(
  { ...SCHOOL_TONES, paver: [0xe6c9ae, 0xdcbda1, 0xeed5bd, 0xd3b396, 0xe2c4b0], paverGap: 0xad8f76, extra: groundsExtra(false, OUT_HALF, 1), street: { pave: 'apricot', outside: { half: 1 } } },
  SCHOOL_WALL,
);
// ---- 문화 거리(2026-12-25): 따뜻한 돌빛 광장과 기단. 조각상 둘레는 고리 돌바닥이다.
const ARTS_WALL = {
  ...SCHOOL_WALL,
  built: [0xe4d6b8, 0xdacba9, 0xecdfc4, 0xd0c09d, 0xe0d1b1],
  builtJoint: 0xa8946c,
  cap: 0xf0e6d0,
  stairs: [0xeadfc8, 0xddd0b4, 0xf3ead8],
};
const ARTS_TONES: Tones = {
  ...SCHOOL_TONES,
  plaza: [0xe6dac2, 0xdccfb4, 0xeee4d0, 0xd5c7aa],
  plazaGap: 0xb3a384,
  paver: [0xd9c4a8, 0xcfb898, 0xe3d0b6, 0xc7ae8c, 0xd5bea4],
  paverGap: 0xa58c6c,
  street: { pave: 'warm', outside: { half: 1.5 } },
};
/** 계단 광장: 가운데 조각상을 도는 고리 돌바닥 */
export const arts = city({ ...ARTS_TONES, rings: { at: [17.5, 20.5], dark: [0xcfb08c, 0xc4a37e, 0xd9bd9c] }, extra: groundsExtra(false, OUT_HALF, 1.5) }, ARTS_WALL);
/** 극장 앞 길: 막다른 끝의 작은 둥근 쉼터 */
export const artsway = city({ ...ARTS_TONES, rings: { at: [24.5, 13.5], dark: [0xcfb08c, 0xc4a37e, 0xd9bd9c] }, extra: groundsExtra(false, OUT_HALF, 1.5) }, ARTS_WALL);
