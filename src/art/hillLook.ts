import { arts, artsway, downalley, downplaza, downtown, downwalk, homes, lanes, newtown, school, schoolback, schoolyard, towerhill, villas } from './cityLook';
import { park } from './parkLook';
import { river } from './riverLook';
import { market } from './marketLook';
import { fair } from './fairLook';
import { gate } from './gateLook';
import { bone, mist } from './hillLook2';
import { plainDusk, plainGold, plainRidge, plainScrub } from './plainLook';
import { cliffFoot, cliffGap, cliffLedge, cliffTop } from './cliffLook';
import { forestGate, forestGlade, forestOld, forestThorn } from './forestLook';
import { prism } from './prismLook';
import { cloud } from './cloudLook';
import { star } from './starLook';
import { abyss } from './abyssLook';
import { cave } from './caveLook';
import { dune } from './boneLook';
import { castle } from './castleLook';
import { hell } from './hellLook';
import { cinder } from './volcanoLook';
import { dragon } from './dragonLook';
import { marshFen, marshGate, marshIsle, marshPool } from './marshLook';
import { hash2 } from './pixels';

/**
 * 언덕 맵의 겉모습(2026-12-20 새 맵 다섯 곳, hillMaps.ts look): 바닥 무늬, 절벽 빛깔, 물빛, 다리. 적지 않은 맵은 원래 풀밭이다.
 * 맵 이름은 모르고 겉모습 이름만 안다. 바닥을 구울 때만 셈하므로 매 프레임 드는 비용은 없다.
 */
export type HillLookId = 'beach' | 'temple' | 'canyon' | 'spring' | 'sky' | 'lagoon' | 'desert' | 'bamboo' | 'volcano' | 'wind' | 'cape' | 'salt' | 'glacier' | 'moss' | 'falls' | 'mist' | 'bone' | 'grove' | 'keep' | 'geode' | 'homes' | 'newtown' | 'towerhill' | 'park' | 'downtown' | 'downwalk' | 'downplaza' | 'downalley' | 'school' | 'schoolyard' | 'schoolback' | 'lanes' | 'villas' | 'river' | 'market' | 'fair' | 'arts' | 'artsway' | 'gate' | 'plainDusk' | 'plainGold' | 'plainScrub' | 'plainRidge' | 'marshGate' | 'marshIsle' | 'marshPool' | 'marshFen' | 'forestGate' | 'forestGlade' | 'forestThorn' | 'forestOld' | 'cliffFoot' | 'cliffLedge' | 'cliffGap' | 'cliffTop' | 'prism' | 'cloud' | 'star' | 'abyss' | 'cave' | 'hell' | 'dune' | 'cinder' | 'castle' | 'dragon';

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
  /** 턱의 윗가장자리까지(멀면 1). HillLook.lips를 켠 겉모습만 채운다. */
  lip?: number;
  /** 땅에 고인 빛깔(빨강, 초록, 파랑의 세기)과 그중 가장 센 값. hues를 적은 맵만 채운다. */
  hue?: number[];
  glow?: number;
  /** 달그림자가 덮은 정도 0~1(Outland.dune이 있는 맵만, art/moonShade.ts) */
  cast?: number;
  /** 바닥에 깔린 융단의 빛깔(-1은 없음, -2는 그 둘레의 그늘. 천막 안만, art/rugs.ts) */
  rug?: number;
  /** 길 가장자리에서 안쪽으로 들어온 만큼. 길 밖이면 0보다 작다. */
  path: number;
  /** 넓은 얼룩과 잔 얼룩 0~1 */
  wide: number;
  fine: number;
  /** 재질 얼룩이 덮는지 */
  stone: boolean;
  grass: boolean;
  dirt: boolean;
  /** 적은 맵만 채운다(화산 기슭의 유황, 육각 바위 바닥 등) */
  sand?: boolean;
  gravel?: boolean;
  /** 불빛이 땅에 스민 정도 0~1(토질 glow를 적은 맵만) */
  warm?: number;
  /** 쌓은 벽 칸의 종류(hillMaps.ts built). 적지 않은 맵은 채우지 않는다. */
  built?: number;
  /** 이 칸을 덮는 둥근 돌마당(hillMaps.ts plazas)의 가운데와 반지름(칸). 없으면 null */
  court?: { readonly x: number; readonly y: number; readonly r: number } | null;
  /** 맵 바깥 땅(outlandArt.ts)이면 true. 걷는 땅과 빛깔을 달리할 겉모습만 본다. */
  out?: boolean;
  /** 둘레 한 칸 남짓에서 땅이 차지하는 비율 0~1 (softShore를 켠 겉모습만). 칸 모서리를 따라 꺾이지 않는 물가를 그릴 때 쓴다. */
  land?: number;
}

/** 물 한 픽셀: 원래 물빛 c와 물가까지 거리 at, 그 자리에 적힌 토질의 세기(0을 넘으면 얼룩 안, 없으면 -99) */
export interface WaterPoint {
  gx: number;
  gy: number;
  sx: number;
  sy: number;
  h: number;
  at: number;
  c: number;
  wide: number;
  fine: number;
  sand: number;
  stone: number;
  grass: number;
  /** 둘레의 땅 비율 0~1 (softShore를 켠 겉모습만) */
  land?: number;
  /** 물에 비친 빛깔과 그 세기(LookPoint.hue와 같음) */
  hue?: number[];
  glow?: number;
  /** 불빛이 물에 비친 정도 0~1(토질 glow를 적은 맵만) */
  warm?: number;
  /** 토질 gravel이 덮는지(적은 맵만) */
  gravel?: boolean;
  /** bed가 물이 아닌 바닥(드러난 자갈)을 칠했으면 true로 적는다. 그 픽셀에는 물결을 얹지 않는다. */
  dry?: boolean;
}

export interface HillLook {
  ground(p: LookPoint): number;
  /** 물가를 칸 모서리 대신 둘레의 땅 비율(LookPoint.land, WaterPoint.land)로 그린다 */
  softShore?: true;
  /** 맵 밖으로 나가는 길의 가장자리를 흔들지 않는다(포장한 차도) */
  straightRoads?: true;
  /** 포장한 거리(fieldStreet.ts): 붉은 벽돌 보도인지, 대각선 횡단보도의 가운데 */
  street?: { brick: boolean; scramble?: readonly [number, number] };
  /** 물 뒤로 드러나는 둑 */
  bank: readonly number[];
  /** 얕은 물, 중간, 깊은 물, 물가의 흰 물결과 그 폭(칸) */
  water: {
    shallow: number;
    mid: number;
    deep: number;
    foam: number;
    foamWide: number;
    /** 물결 줄과 반짝이는 점의 색. 적지 않으면 밝은 하늘빛 */
    ripple?: number;
    fall?: readonly number[];
    /** 물 위에 적은 토질(soils)로 물 바닥을 달리 칠한다(석호의 산호 바닥과 깊은 구멍, 논의 모). 없으면 거리로만 칠한다. 바닥을 구울 때 한 번만 부른다. */
    bed?(p: WaterPoint): number;
  };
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
    /** 맵이 적은 쌓은 벽 칸(hillMaps.ts built)의 면. bark는 살아 있는 나무껍질, ashlar는 쌓은 돌. cap은 윗변의 테 */
    /** slab과 함께 쓴다. 옆면 한 픽셀을 이 함수가 고른다(along: 변을 따라 간 px, down: 윗변에서 내려온 px). */
    side?(along: number, down: number): number;
    built?: { kind: 'bark' | 'ashlar'; colors: readonly number[]; joint: number; cap: number };
  };
  stairs: readonly number[];
  /** 맵 가장자리에 남는 바탕 타일의 풀을 바꿀 색 */
  rim: readonly number[];
  /** 물이 맵 밖까지 이어져 보이게 가장자리 물 칸의 옆면을 지운다(맵 바탕색을 깊은 물빛으로 둔 맵). 'river': 바깥 강으로 이어지는 물 칸 귀퉁이의 어두운 점도 물빛으로 바꾼다. */
  openSea?: true | 'river';
  /** 늘 눈인 맵의 바닥: 0단에서 이만큼 어둡게 하고 이 빛깔을 이만큼 섞는다. 4단은 그대로이고 그 사이는 단에 비례한다(골짜기 바닥이 둘레보다 낮아 보이게). */
  snowShadow?: readonly [dark: number, color: number, amount: number];
  /** 맵 밖이 하늘인 떠 있는 섬들: 섬 밑면을 그리고 빈 하늘에 이 색(밝은 쪽부터)의 구름을 깐다. 비워 두면(빈 목록) 구름은 바깥 그림(outlandArt.ts)만 깐다. */
  sky?: readonly number[];
  /** sky와 함께 쓴다. 섬이 떠 있지 않고 안개 속에서 솟은 돌기둥이다: 밑동이 뾰족하게 끝나지 않고 길게 곧게 내려가 안개빛에 잠긴다(terrainArt.ts hang). */
  pillars?: true;
  /** sky와 함께 쓴다. 섬이 떠 있지 않고 물 위에 놓인 얇은 돌판이다: 옆면은 쌓은 돌(cliff.built)이 그 단만큼만 보이고 바로 물이다(outland.ts still). 길의 가장자리는 흔들지 않는다. */
  slab?: true;
  /** slab과 함께 쓴다. 0단의 둘레에 옆면이 없고, 같은 빛깔의 땅이 맵 밖으로 이어진다(outland.ts dune). */
  melt?: true;
  /** sky와 함께 쓴다. 섬이 떠 있지 않고 지하 강 위로 솟은 석회 바닥이다: 옆면은 촛농처럼 흘러내린 돌(caveLook.ts flowSide)이고 0단의 둘레는 바깥 그림(stillCave.ts)이 그린다. 함수를 적으면 옆면을 그것으로 칠한다(along: 변을 따라 잰 px, down: 윗변에서 내려온 px, thick: 높이). */
  flow?: true | ((along: number, down: number, thick: number) => number);
  /** 흔들다리의 빛깔: 널, 널 끝의 두께, 밧줄 [밝음, 어둠], 두 끝의 말뚝. 적지 않으면 새 나무빛 */
  /** LookPoint.lip을 셈해 넘긴다. */
  lips?: true;
  ropes?: { boards: readonly number[]; end: number; rope: readonly number[]; post: readonly number[] };
  /** 돌 아치 다리('E'~'H')를 천연 바위 대신 지은 다리로 그린다: 판석 윗면, 낮은 난간과 끝 기둥, 둥근 아치가 열린 옆면(terrainArt.ts paintArch) */
  archBridge?: { deck: readonly number[]; stone: readonly number[]; joint: number; cap: number; /** 윗면을 판석 대신 그 자리의 땅(길) 무늬로 잇고, 난간을 배흘림 기둥이 선 정원 난간(어두운 테두리 색)으로 세운다. */ garden?: number };
  /** 나무다리 널의 색. 적지 않으면 새 나무빛 */
  plank?: { boards: readonly number[]; gap: number; rim: number; side: readonly number[]; leg: number };
  /** 나무다리 대신 돌다리. blocks: 긴 판돌 대신 줄마다 어긋나게 쌓은 네모난 돌 */
  stoneBridge?: { slab: readonly number[]; gap: number; rim: number; side: readonly number[]; blocks?: true };
  /** 나무다리 대신 쓰러진 나무줄기: 다리 한 칸 폭이 둥근 줄기 하나이고, 나무껍질 결과 이끼가 있다(hillFloor.ts) */
  logBridge?: { bark: readonly number[]; moss: readonly number[]; rim: number; side: readonly number[] };
}

const mix = (a: number, b: number, t: number) => {
  const k = Math.max(0, Math.min(1, t));
  const at = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return at(16) | at(8) | at(0);
};
const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

/** 이어지는 얼룩(0~1). 물에 비친 구름처럼 겉모습 안에서만 쓰는 무늬 */
function haze(x: number, y: number, seed: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = x - i;
  const v = y - j;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const at = (m: number, n: number) => hash2(m + seed * 31, n + seed * 17);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}

/** 울퉁불퉁한 판들 사이 금까지의 거리(0이면 금 위)와 그 판의 난수. size는 판 하나의 크기(칸) */
function plates(gx: number, gy: number, size: number): [edge: number, id: number] {
  const x = gx / size;
  const y = gy / size;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  let a = 9;
  let b = 9;
  let id = 0;
  for (let j = cy - 1; j <= cy + 1; j++) {
    for (let i = cx - 1; i <= cx + 1; i++) {
      const d = Math.hypot(i + 0.15 + hash2(i, j) * 0.7 - x, j + 0.15 + hash2(j + 57, i) * 0.7 - y);
      if (d < a) {
        b = a;
        a = d;
        id = hash2(i + 13, j + 5);
      } else if (d < b) b = d;
    }
  }
  return [b - a, id];
}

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

/** 물속 산호밭 한 픽셀: 청록 바탕에 산호 빛깔이 점점이 비친다 */
const REEF = [0x46bdb2, 0x35a79f, 0x58cbbd];
const REEF_DOTS = [0xf0906e, 0xf3c56a, 0xa58ad6, 0xf4a9a0];
const reefDot = (sx: number, sy: number, h: number) => {
  const d = hash2(sx >> 1, sy);
  return d > 0.86 ? REEF_DOTS[(hash2(sy, sx >> 2) * REEF_DOTS.length) | 0] : pick(REEF, d * 0.8 + h * 0.2);
};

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
  water: {
    shallow: 0x9ef1e2,
    mid: 0x3ccfd0,
    deep: 0x1a9ac0,
    foam: 0xffffff,
    foamWide: 0.16,
    // 토질 sand = 모래가 비치는 얕은 석호, stone = 그 가운데의 깊은 구멍(2026-12-23 다시 디자인)
    bed({ gx, gy, sx, sy, h, at, c, wide, fine, sand, stone }) {
      if (stone > -0.55) {
        // 구멍 둘레를 두른 산호 테와 급히 깊어지는 물
        if (stone < 0.05 + (fine - 0.5) * 0.3) return reefDot(sx, sy, h);
        return mix(0x2b9cc4, 0x0b3f86, Math.min(1, stone / 1.7) + (h - 0.5) * 0.06);
      }
      if (sand <= 0) return c;
      if (sand < 0.2) return h > 0.5 ? 0xe6fff8 : 0x6fded4;
      const bottom = mix(0xaef5e8, 0x6fe0d8, Math.min(1, at * 0.7) * 0.8 + wide * 0.35);
      if (at > 0.7 && fine * 0.6 + wide * 0.55 > 0.74 + (h - 0.5) * 0.1) return reefDot(sx, sy, h);
      const ripple = frac(gx * 0.7 + gy * 1.5 + wide * 4);
      return ripple < 0.07 && h > 0.3 ? mix(bottom, 0xffffff, 0.5) : bottom;
    },
  },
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
  water: {
    shallow: 0x9fd0b0,
    mid: 0x5ea79c,
    deep: 0x2f7275,
    foam: 0xe6f5ea,
    foamWide: 0.05,
    // 토질 grass = 모를 심은 논: 하늘이 비치는 얕은 물에 모가 줄지어 선다(2026-12-23 다시 디자인)
    bed({ gx, gy, h, at, c, wide, grass }) {
      if (grass <= 0.1) return c;
      const u = frac(gx * 3);
      const v = frac(gy * 3);
      if (at > 0.12 && u > 0.22 && u < 0.62 && v > 0.26 && v < 0.6) return h > 0.6 ? 0x9ccf58 : h > 0.2 ? 0x74b043 : 0x5a9438;
      return mix(0xbfe0d2, 0x86bfb0, Math.min(1, at * 0.5) + wide * 0.3);
    },
  },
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

const SULFUR = [0xf0d24a, 0xe6c23c, 0xf6e070, 0xdcb234];

const volcano: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt, sand, gravel, out }) {
    // 유황이 엉긴 물가
    if (near < 0.34) return near < 0.1 ? 0xb98a24 : h > 0.9 ? 0xfdf0a4 : pick(SULFUR, h * 0.6 + fine * 0.4);
    if (path > 0) {
      const row = Math.floor(sy / 4);
      if (path < 0.1 && h > 0.5) return 0x3a2623;
      return hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0x8a6a5e : pick([0x5c423b, 0x654942, 0x553c36], hash2(sx >> 1, sy));
    }
    // 식은 용암 강: 검은 판들 사이로 주황빛이 비친다. 넓은 얼룩을 따라 덜 식은 데가 더 밝다. 흐르는 용암은 없다.
    if (dirt) {
      const [e, id] = plates(gx, gy, 1.5);
      const hot = 0.5 + wide * 0.9 + (h - 0.5) * 0.12;
      if (e < 0.05 * hot) return h > 0.5 ? 0xffd968 : 0xffc24c;
      if (e < 0.1 * hot) return h > 0.4 ? 0xff9232 : 0xf77d28;
      if (e < 0.15 * hot) return 0xd84a1c;
      if (e < 0.2 * hot) return 0x7a2616;
      if (e < 0.27) return 0x1c1614;
      const t = frac(gx * 0.9 + id * 5 + Math.sin(gy * 2.4 + id * 9) * 0.35);
      return t < 0.12 ? 0x4e3c37 : h > 0.97 ? 0x5a4640 : pick([0x2c2320, 0x352a27, 0x3e322e], id * 0.7 + fine * 0.3);
    }
    // 유황 밭
    if (sand) {
      const [e] = plates(gx, gy, 0.9);
      return e < 0.06 ? 0xc08e28 : h > 0.97 ? 0xfff6b8 : pick(SULFUR, fine * 0.7 + (h - 0.5) * 0.3);
    }
    // 육각 바위의 윗면: 단마다 같은 결로 이어지는 검은 육각판
    if (gravel) {
      const e = hexEdge(gx, gy, 0.62);
      return e < 0.1 ? 0x171210 : e < 0.2 ? 0x5a4640 : h > 0.97 ? 0x6e5850 : pick([0x362b28, 0x40332f, 0x4a3b36], hash2(Math.round(gx * 1.6), Math.round(gy * 1.6)) * 0.5 + fine * 0.4);
    }
    if (grass) return h > 0.985 ? 0xd8d070 : h < 0.1 ? 0x3f6a2e : pick([0x4f8a3a, 0x5c9a42, 0x47803a], fine * 0.8 + h * 0.2);
    if (foot < 0.24) return h > 0.85 ? 0x6a2a22 : 0x4a1f1a;
    // 굳은 용암: 밧줄처럼 휘어 감긴 결
    if (stone) {
      const t = frac(gx * 0.9 + Math.sin(gy * 1.7 + wide * 6) * 0.55 + fine * 0.3);
      return t < 0.12 ? 0x1f1a18 : t < 0.22 ? 0x55403a : h > 0.95 ? 0x6a3a30 : pick([0x352b28, 0x3d312d, 0x302725], fine);
    }
    if (h > 0.995) return 0x2a201e;
    // 바깥: 붉은 재 언덕. 군데군데 검은 용암이 드러난다.
    if (out) {
      if (wide < 0.2) return pick(BASALT, fine * 0.7 + (h - 0.5) * 0.2);
      return pick(CINDER, fine * 0.7 + wide * 0.3 + (h - 0.5) * 0.15);
    }
    // 걷는 땅: 밝은 붉은 화산재. 비탈을 따라 흘러내린 결이 옅게 비친다.
    if (h > 0.985) return 0x4a2a24;
    const c = pick(SCORIA, fine * 0.7 + wide * 0.3 + (h - 0.5) * 0.15);
    const run = frac(gx * 0.31 + gy * 0.27 + wide * 2.4);
    const lit = run < 0.07 ? 1.08 : run < 0.13 ? 0.93 : 1;
    return shade(c, lit * (level >= 3 ? 1.05 : 1));
  },
  bank: [0xc89a30, 0x9a7024, 0x6a4a20],
  // 유황이 녹은 산성 호수: 가장자리는 노란 연두, 깊은 데는 초록
  water: { shallow: 0xdce65c, mid: 0x6fca72, deep: 0x1f8f74, foam: 0xfdf3a2, foamWide: 0.12 },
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
  stairs: [0x7a4a3e, 0x6a3f35, 0x8a584a],
  rim: [0xc8402e, 0xb83a2a],
};

// ---- 등대 곶: 짧은 바닷가 풀밭에 보라 히스가 번지고, 둘레는 검은 바위 벼랑이다. 짙은 남색 바다와 넓은 흰 파도. 산호 석호의 흰 모래·옥빛 물, 난파선 해변의 모래톱과 다르게.
const HEADLAND = [0x6a9444, 0x76a04c, 0x5f893e, 0x82aa56];
/** 히스: 보라와 분홍 꽃, 사이의 마른 줄기 */
const HEATHER = [0x9a5fb4, 0xb072c4, 0x864f9e, 0xc58ad0];
/** 맵 밖: 누렇게 마른 바닷가 황야 */
const MOOR = [0x7e7f48, 0x88884e, 0x737444, 0x919058];
const PEBBLE = [0x9a9a96, 0x8a8a87, 0xaaa9a4, 0x7b7c7a];

const cape: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, gravel, out }) {
    if (near < 0.7) {
      // 자갈 바닷가: 물에 가까울수록 젖어 어둡다.
      const c = pick(PEBBLE, hash2(sx >> 1, sy >> 1) * 0.8 + h * 0.2);
      return near < 0.18 ? shade(c, 0.74) : near < 0.45 ? shade(c, 0.86) : h > 0.97 ? 0xe9e6de : c;
    }
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0x8f8568 : hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0xc9bfa4 : pick([0xb3a888, 0xaa9e7e, 0xbbb192], hash2(sx >> 1, sy));
    }
    if (gravel) {
      const c = pick(PEBBLE, hash2(sx >> 1, sy >> 1) * 0.8 + h * 0.2);
      return h > 0.97 ? 0xe9e6de : c;
    }
    if (foot < 0.26) return h > 0.8 ? 0x5a5f68 : h > 0.55 ? 0x454a53 : 0x4a6a34;
    if (stone) {
      // 드러난 회색 바위: 비스듬히 갈라진 판
      const u = Math.abs(frac(gx * 0.5 + gy * 0.22 + wide * 1.4) - 0.5);
      return u < 0.03 ? 0x2c3038 : h > 0.94 ? 0x7c828c : pick([0x4c525c, 0x565c66, 0x434952], fine + (h - 0.5) * 0.25);
    }
    // 바람에 누운 짙은 풀과 하얀 들꽃(바깥 땅은 조금 더 누렇고 흐리다)
    const streak = frac(gx * 0.42 - gy * 0.3 + wide * 2 + Math.sin(gy * 0.8) * 0.2);
    // 히스: 둥근 포기마다 밝고 어둡다. 가장자리로 갈수록 풀이 비친다.
    if (grass) {
      const [e, id] = plates(gx, gy, 0.42);
      if (e < 0.14 || h < 0.06) return h > 0.5 ? 0x5b5a34 : 0x4c5a30;
      return h > 0.93 ? 0xe2b6e4 : pick(HEATHER, id * 0.65 + (h - 0.5) * 0.5 + fine * 0.2);
    }
    if (!out && h > 0.994) return hash2(sy >> 1, sx >> 1) > 0.5 ? 0xf6f3e8 : 0xf2d55c;
    const d = pick(out ? MOOR : HEADLAND, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15);
    return streak < 0.07 ? shade(d, 1.1) : streak < 0.12 ? shade(d, 0.92) : level >= 3 ? shade(d, 1.04) : d;
  },
  bank: [0x6a6f78, 0x545962, 0x444952],
  water: { shallow: 0x3f8fc0, mid: 0x1d5f9c, deep: 0x113f75, foam: 0xf7fbff, foamWide: 0.34 },
  cliff: {
    tuft: [0x6a9444, 0x76a04c, 0x5f893e],
    vine: null,
    dirt: [0x3f444d, 0x4a505a, 0x363b44],
    rock: [0x5e6570, 0x2f343c],
    strata: [0x3d424b, 0x4a505a, 0x343942, 0x555c67, 0x40464f, 0x2f343c],
    broken: true,
    crag: [0x474d57, 0x3a3f48, 0x545b66, 0x30353d],
    joint: 0x1c2026,
  },
  stairs: [0xa3a6aa, 0x8f9297, 0xb4b7ba],
  rim: [0x76a04c, 0x6a9444],
  openSea: true,
  // 항구의 돌 방파제
  stoneBridge: { slab: [0x9ea2a7, 0x8f9399, 0xacb0b4, 0x858a90], gap: 0x4a4f57, rim: 0xc4c7ca, side: [0x5c626b, 0x4a5059] },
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
  ground({ gx, gy, sx, sy, h, near, foot, path, wide, fine, stone, dirt, grass, out }) {
    if (out) {
      // 맵 밖: 마른 흙벌에 소금기가 군데군데 하얗게 남았다
      if (near < 0.4) return near < 0.15 ? 0xa89a86 : 0xd8d2c6;
      if (wide > 0.66 && fine > 0.45) return h > 0.5 ? 0xe9e6de : 0xdedad0;
      const c = pick(PLAYA, fine * 0.7 + wide * 0.3);
      return foot < 0.24 ? shade(c, 0.88) : h > 0.97 ? 0xe2d8c4 : c;
    }
    // 소금에 반쯤 묻힌 옛 철길: 네 칸마다 한 줄 자리가 있고, 얼룩(dirt)이 덮은 줄만 드러난다.
    if (dirt) {
      const v = Math.abs((((gy + 2) % 4) + 4) % 4 - 2);
      if (v > 0.38 && v < 0.49) return h > 0.8 ? 0xb06a44 : v < 0.42 ? 0x9a8f88 : 0x6e4f42;
      const tie = frac(gx * 1.3);
      if (v < 0.68 && tie < 0.42 && hash2(Math.floor(gx * 1.3), 7) > 0.12) return tie < 0.07 || v > 0.63 ? 0x5c4436 : pick([0x8a6a52, 0x7a5c46, 0x97775c], hash2(sx, sy >> 1));
      if (v < 0.86 && fine + h * 0.3 > 0.42) return h > 0.7 ? 0xd9cfc6 : 0xe9e2da;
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
    // 붉은 염생초 띠: 키 작은 붉은 풀이 소금 위에 점점이 번진다.
    if (grass && hash2(sx >> 1, sy >> 1) > 0.46) return h > 0.9 ? 0xf0b0a0 : pick([0xb8433c, 0xc9564a, 0xa33a3a, 0xd66c58], fine * 0.5 + h * 0.5);
    const e = hexEdge(gx + wide * 0.3, gy - wide * 0.2, 1.15);
    if (e < 0.05) return h > 0.3 ? 0xffffff : 0xfdfdfb;
    if (e < 0.11) return 0xd3d8da;
    return pick(SALT, fine * 0.6 + h * 0.4);
  },
  bank: [0xe8e4dc, 0xd8d2c8, 0xc8c0b4],
  water: {
    shallow: 0xf1cbd3,
    mid: 0xc3e3f1,
    deep: 0x9fd0ec,
    foam: 0xffffff,
    foamWide: 0.2,
    // 하늘이 비치는 얕은 물. 얼룩을 적은 못은 소금물 빛이 다르다: sand 분홍, stone 청록, grass 살구빛
    bed({ sx, sy, h, at, c, fine, sand, stone, grass }) {
      const brine = Math.max(sand, stone, grass);
      if (brine > 0) {
        const [pale, rich] = sand === brine ? [0xf6c3c4, 0xe98f98] : stone === brine ? [0xb9ece4, 0x6fcfca] : [0xf7d9ae, 0xeeb070];
        return mix(pale, rich, at * 0.75 + (fine - 0.5) * 0.5 + (h - 0.5) * 0.08);
      }
      // 비친 구름: 화면에서 가로로 길게 눕는다. 한 덩이의 아래쪽이 밝다(물에 거꾸로 비친 하늘).
      const u = haze(sx / 74, sy / 21, 5) * 0.62 + haze(sx / 27, sy / 9, 6) * 0.28 + haze(sx / 11, sy / 4, 7) * 0.1;
      const sky = mix(c, 0x8fc6ea, 0.45);
      if (at < 0.25) return mix(c, sky, at * 4);
      if (u > 0.6) return u > 0.66 ? 0xfdfefe : 0xe9f3f9;
      return u > 0.565 ? mix(sky, 0xffffff, 0.45) : u < 0.3 ? mix(sky, 0x6fb0e0, 0.35) : sky;
    },
  },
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

// ---- 바람의 섬: 연둣빛 풀밭에 바람결이 은빛으로 길게 지나가고, 풍차 언덕 층계는 금빛 보리밭이다. 절벽은 흰 석회암(하늘 섬의 초록 풀밭·회색 절벽과 다르게)
const BREEZE = [0xa4d25c, 0xb0db66, 0xbce474, 0x98c952];
const BARLEY = [0xe8cf74, 0xdec264, 0xf1dc8c, 0xd2b456];
const FLAX = [0x7fb4ec, 0x94c4f4, 0x6fa4e0];
/** 바람이 지나간 결: 온 섬에 같은 방향으로 굽이치는 물결(0~1) */
const gust = (gx: number, gy: number, wide: number) => frac((gx * 0.5 + gy) * 0.34 + Math.sin((gx - gy * 0.5) * 0.24) * 0.55 + wide * 0.5);

const wind: HillLook = {
  ...sky,
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, dirt, grass, sand }) {
    if (stone) {
      const c = slab(gx, gy, 1, h, 0.03, WHITE_SLAB);
      if (c >= 0) return c;
    }
    if (path > 0) {
      const row = Math.floor(sy / 4);
      return path < 0.1 && h > 0.5 ? 0xb9a57c : hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0xf6eed8 : pick([0xe6dabb, 0xddd0ae, 0xeee4c8], hash2(sx >> 1, sy));
    }
    if (near < 0.2) return h > 0.6 ? 0xf2f5f9 : 0xc3cfdd;
    if (foot < 0.24) return h > 0.8 ? 0xeef1f4 : 0x7fae48;
    const g = gust(gx, gy, wide);
    // 보리밭: 이삭이 한쪽으로 누워 물결친다.
    if (grass) {
      const ear = hash2((sx + sy) >> 1, sy);
      const c = pick(BARLEY, ear * 0.45 + fine * 0.35 + (g < 0.3 ? 0.3 : 0));
      return g < 0.12 ? shade(c, 1.12) : g > 0.82 ? shade(c, 0.88) : h < 0.05 ? 0xa8b04c : c;
    }
    // 아마꽃 띠: 하늘색 작은 꽃
    if (sand && hash2(sx >> 1, sy >> 1) > 0.36) return h > 0.94 ? 0xf4fbff : pick(FLAX, fine * 0.6 + h * 0.4);
    // 흰 들국화
    if (dirt ? hash2(sx >> 1, sy >> 1) > 0.78 : h > 0.996) return hash2(sy >> 1, sx >> 1) > 0.35 ? 0xffffff : 0xf8df66;
    const c = pick(BREEZE, fine * 0.6 + wide * 0.35 + (h - 0.5) * 0.15);
    // 은빛 바람결: 풀이 눕는 자리가 길게 밝다.
    if (g < 0.05) return h > 0.25 ? 0xe2f2b4 : shade(c, 1.12);
    return g < 0.11 ? shade(c, 1.1) : g > 0.9 ? shade(c, 0.92) : level ? c : shade(c, 0.98);
  },
  cliff: {
    tuft: [0xa4d25c, 0x92c04e, 0xbce474],
    vine: null,
    dirt: [0xf1efe6, 0xe4e1d4, 0xd6d2c2],
    rock: [0xf4f2ea, 0xdcd8ca],
    strata: [0xf3f1e9, 0xe6e3d6, 0xf8f6f0, 0xdcd8ca, 0xeceadf, 0xd2cebf],
    broken: true,
    crag: [0xeceadf, 0xe0dccf, 0xf4f2ea, 0xd2cebf],
    joint: 0xa9a796,
  },
  rim: [0xb0db66, 0xa4d25c],
};

// ---- 버섯 숲(2026-12-22 셋째 차례 둘째 묶음): 푸른빛 도는 짙은 이끼 바닥, 검은 흙 오솔길, 이끼 낀 회색 바위, 뿌리가 드러난 검은 흙 벼랑. 대나무 산골의 밝은 초록·차밭과 다르게. 2026-12-24부터 볕 드는 밝은 이끼 방석과 큰 뿌리의 껍질을 더하고 높은 단일수록 조금 밝게 칠한다.
const MOSS_FLOOR = [0x3f6e3c, 0x467a42, 0x386436, 0x4f8448];
const MOSS_DEEP = [0x2f5a34, 0x335f38, 0x2b5230];
const LOAM = [0x5a4632, 0x634e38, 0x52402e];
const LITTER = [0x6a5236, 0x5e4a30, 0x765c3c];
const MOSS_ROCK = [0x7a7f78, 0x868b82, 0x6e736c];
/** 볕이 드는 밝은 이끼 방석(grass 얼룩) */
const MOSS_BRIGHT = [0x5f8f3e, 0x6b9b45, 0x568439, 0x78a84e];
/** 땅 위로 드러난 큰 뿌리의 껍질(gravel 얼룩) */
const ROOT_BARK = [0x6b4a30, 0x5e4029, 0x775337, 0x4f3522];
const moss: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, gravel, dirt, out }) {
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
    if (gravel && level > 0) {
      // 굵은 뿌리의 등: 길게 갈라진 껍질 사이로 이끼가 낀다
      if (wide > 0.62 && h > 0.35) return pick(MOSS_FLOOR, h);
      return pick(ROOT_BARK, hash2(sx >> 2, sy) * 0.6 + fine * 0.4);
    }
    if (foot < 0.24) return h > 0.8 ? 0x5a6b4a : 0x2f5333;
    if (dirt) return fine > 0.7 ? pick(MOSS_FLOOR, h) : pick(LITTER, h * 0.4 + fine * 0.6);
    // 이끼 바닥: 넓은 이끼 덩이의 명암과 드문 흰·빨간 작은 버섯 점(바깥 땅에는 없음)
    if (!out && h > 0.994) return hash2(sy >> 1, sx >> 1) > 0.6 ? 0xf2efe6 : 0xd9584a;
    // 높은 단일수록 조금 밝아 층이 읽힌다. 바깥 땅은 0단과 같다.
    const c = shade(pick(grass ? MOSS_BRIGHT : MOSS_FLOOR, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15), 1 + level * 0.045);
    return wide < 0.3 ? shade(c, 0.9) : wide > 0.75 ? shade(c, 1.07) : c;
  },
  bank: [0x3a5a3a, 0x2f4d32, 0x26402a],
  water: {
    shallow: 0x4f8a78,
    mid: 0x2f6a62,
    deep: 0x1f4f4c,
    foam: 0xd8efe6,
    foamWide: 0.1,
    // 빛나는 못(stone 얼룩): 가운데로 갈수록 밝은 청록이고 떠다니는 포자가 점점이 빛난다.
    bed({ sx, sy, h, at, c, fine, stone }) {
      if (stone <= 0) return c;
      if (hash2(sx >> 1, sy >> 1) > 0.988) return 0xeafff2;
      return mix(mix(0x2f8f86, 0x54e0c8, stone * 0.9 + (fine - 0.5) * 0.7 + (h - 0.5) * 0.08), c, Math.max(0, 0.16 - at) * 4);
    },
  },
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

// ---- 세계수 언덕(2026-12-24): 볕이 드는 금빛 섞인 밝은 풀, 잎 그늘의 이끼, 나무 부스러기 오솔길, 나무껍질과 널로 된 나무 길. 버섯 숲의 짙은 이끼, 하늘 폭포의 에메랄드와 다르게.
const SUNLIT = [0x9cc64a, 0x8dbb42, 0xabd156, 0x82b03c];
const LEAF_SHADE = [0x5f9140, 0x558539, 0x6a9c47];
const CHIPS = [0xb08a5a, 0xa27d4f, 0xbe9866];
const DECK_BOARD = [0xb88a56, 0xac7e4c, 0xc49662, 0xa27646];
const LIVE_BARK = [0x7a5a3c, 0x6d4f34, 0x886646, 0x5f452d];
const CLOVER = [0xffffff, 0xf6e27a, 0xf2b8d0];
const grove: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt, built }) {
    if (built === 1 || built === 2) {
      // 나무 길의 널: 걷는 방향을 가로질러 놓인다.
      const along = (built === 1 ? gx : gy) * 3;
      const board = Math.floor(along);
      const t = along - board;
      const across = Math.floor((built === 1 ? gy : gx) * 0.5 + hash2(board, 31));
      if (t < 0.14) return 0x6d4a2c;
      const c = DECK_BOARD[(hash2(board, across + 17) * DECK_BOARD.length) | 0];
      if (fine > 0.74 && h > 0.45) return pick(LEAF_SHADE, h);
      return h > 0.93 ? shade(c, 0.86) : t > 0.8 ? shade(c, 0.93) : c;
    }
    if (built === 3) {
      // 뿌리의 등: 길게 이어진 껍질 결과 군데군데 낀 이끼
      if (wide + fine * 0.4 > 0.86 && h > 0.2) return pick(LEAF_SHADE, h);
      return pick(LIVE_BARK, hash2(sx >> 2, sy) * 0.6 + fine * 0.4);
    }
    if (near < 0.3) return near < 0.12 ? 0x8a7a52 : pick(LEAF_SHADE, fine);
    if (path > 0) {
      if (path < 0.1) return h > 0.5 ? 0x8f9a48 : 0x86713f;
      const row = Math.floor(sy / 3);
      return hash2((sx + row * 7) >> 2, row) > 0.86 ? 0xd2b184 : pick(CHIPS, hash2(sx >> 1, sy));
    }
    if (stone) return fine > 0.66 ? pick(LEAF_SHADE, h) : pick([0xa8a48e, 0x9c9882, 0xb4b09a], fine + (h - 0.5) * 0.25);
    if (foot < 0.22) return h > 0.8 ? 0x8f8258 : 0x648c3a;
    // 잎 그늘(grass): 사이사이로 볕이 동그랗게 떨어진다.
    if (grass) {
      const sun = haze(gx * 1.5, gy * 1.5, 7);
      if (sun > 0.78) return pick(SUNLIT, fine + (h - 0.5) * 0.2);
      return shade(pick(LEAF_SHADE, fine * 0.7 + wide * 0.35 + (h - 0.5) * 0.15), sun > 0.72 ? 1.12 : 1);
    }
    // 토끼풀밭(dirt)
    if (dirt ? hash2(sx >> 1, sy >> 1) > 0.84 : h > 0.996) return CLOVER[(hash2(sy >> 1, sx >> 1) * CLOVER.length) | 0];
    const c = shade(pick(SUNLIT, fine * 0.65 + wide * 0.35 + (h - 0.5) * 0.15), 0.97 + level * 0.025);
    return wide > 0.7 ? shade(c, 1.05) : c;
  },
  bank: [0x7a6844, 0x6c5b3a, 0x5f5032],
  water: {
    shallow: 0x9fe0d6,
    mid: 0x4fb4bc,
    deep: 0x2a7f96,
    foam: 0xf4fff8,
    foamWide: 0.1,
    fall: [0xc4eef0, 0x92d8e2, 0xf8ffff, 0xaae4ea],
    // 수액 못(stone 얼룩): 투명한 호박빛. 가운데로 갈수록 짙고 결이 천천히 굽이친다.
    bed({ gx, gy, sx, sy, h, at, c, fine, stone }) {
      if (stone <= 0) return c;
      const flow = frac(haze(gx * 0.5, gy * 0.5, 3) * 3 + (gx - gy) * 0.06);
      if (hash2(sx >> 1, sy >> 1) > 0.992) return 0xfff6cc;
      const amber = mix(0xffdc7e, 0xe09a2c, Math.min(1, at * 0.6) + (fine - 0.5) * 0.25 + (h - 0.5) * 0.06);
      return at < 0.1 ? 0xffe9a4 : flow < 0.09 ? shade(amber, 1.2) : amber;
    },
  },
  cliff: {
    tuft: [0x8dbb42, 0x7ca83a, 0x9cc64a],
    vine: [0x6a9c47, 0x558539, 0x8dbb42],
    dirt: [0x9a7a52, 0x8c6d47, 0xa8875e],
    rock: [0xb4a888, 0x9c9072],
    broken: true,
    crag: [0xa89c80, 0x9a8e72, 0xb6ab8f, 0x8c8066],
    joint: 0x5e5540,
    built: { kind: 'bark', colors: LIVE_BARK, joint: 0x3a2818, cap: 0xc49662 },
  },
  stairs: [0xb9b29a, 0xaaa38b, 0xc6c0aa],
  rim: [0x8dbb42, 0x82b03c],
};

// ---- 고성 언덕(2026-12-24): 바람에 눕는 올리브빛 풀과 마른 이삭, 볕에 바랜 꿀빛 돌. 옛 신전 터의 이끼 낀 회색 돌, 등대 곶의 보라 히스와 다르게.
const OLIVE = [0x9aa95a, 0x8c9c4f, 0xa8b566, 0x808f46];
const STRAW = [0xcdbd78, 0xbfae69, 0xd9ca8a, 0xb09f5c];
const HONEY = [0xcdbb92, 0xc1ae84, 0xd8c8a2, 0xb5a27a];
const ROAD = [0xb9a47c, 0xac9770, 0xc6b28a];
const FIELD = [0xd9493c, 0xf4efe0, 0xe8c84a];
const keep: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt, built, out }) {
    if (built) {
      // 판돌: 성벽 길은 크고 고르며, 마당은 작고 틈마다 풀이 돋았다.
      const worn = built === 2 ? fine * 0.6 + wide * 0.5 : fine * 0.8;
      if (worn > (built === 2 ? 0.62 : 0.72)) return h > 0.94 ? pick(FIELD, hash2(sy, sx)) : pick(OLIVE, h * 0.5 + wide * 0.5);
      const size = built === 2 ? 2 : 1.25;
      const row = Math.floor(gy * size);
      const u = gx * size + (row & 1) * 0.5;
      const v = gy * size - row;
      const t = u - Math.floor(u);
      if (t < 0.07 || v < 0.07) return worn > 0.5 ? 0x7c8648 : 0x8a7a5a;
      const c = HONEY[(hash2(Math.floor(u) + 7, row) * HONEY.length) | 0];
      return h > 0.95 ? shade(c, 0.88) : v > 0.86 || t > 0.9 ? shade(c, 0.93) : c;
    }
    if (near < 0.2) return h > 0.7 ? 0xb5a27a : 0x7d7a4e;
    if (path > 0) {
      if (path < 0.12) return h > 0.5 ? 0x97954f : 0x9a865c;
      const row = Math.floor(sy / 4);
      return hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0xd8c8a2 : pick(ROAD, hash2(sx >> 1, sy));
    }
    if (stone) {
      const c = hash2(sx >> 2, sy >> 1);
      if (c > 0.62) return pick(HONEY, hash2(sy >> 1, sx >> 2));
    }
    if (foot < 0.22) return h > 0.8 ? 0xb5a27a : 0x7f8c48;
    // 바람결: 누운 이삭이 비스듬한 띠로 밝다.
    const blow = frac((gx * 0.35 + gy) * 0.3 + Math.sin((gx - gy) * 0.2) * 0.5 + wide * 0.4);
    if (grass) {
      const c = pick(STRAW, hash2((sx + sy) >> 1, sy) * 0.5 + fine * 0.4);
      return blow < 0.12 ? shade(c, 1.1) : blow > 0.85 ? shade(c, 0.9) : h < 0.08 ? 0x9a9a4e : c;
    }
    if (dirt ? hash2(sx >> 1, sy >> 1) > 0.82 : !out && h > 0.997) return FIELD[(hash2(sy >> 1, sx >> 1) * FIELD.length) | 0];
    const c = shade(pick(OLIVE, fine * 0.6 + wide * 0.35 + (h - 0.5) * 0.15), 0.97 + level * 0.02);
    return blow < 0.1 ? shade(c, 1.045) : blow > 0.9 ? shade(c, 0.97) : c;
  },
  bank: [0x8a7a5a, 0x7a6c4e, 0x6b5e44],
  water: { shallow: 0x7fb0a8, mid: 0x3f7f8c, deep: 0x265a70, foam: 0xe6f0ea, foamWide: 0.07 },
  cliff: {
    tuft: [0x8c9c4f, 0x7d8c45, 0xa3b060],
    vine: null,
    dirt: [0xa08a62, 0x927d57, 0xae986e],
    rock: [0xc1ae84, 0xa9966e],
    broken: true,
    crag: [0xb3a27e, 0xa59470, 0xc0b08c, 0x988864],
    joint: 0x5f5440,
    built: { kind: 'ashlar', colors: [0xcbb98f, 0xbfac82, 0xd6c59e, 0xb3a078, 0xc4b48e], joint: 0x86765a, cap: 0xe0d2ae },
  },
  stairs: [0xcdbb92, 0xc1ae84, 0xd8c8a2],
  rim: [0x9aa95a, 0x8c9c4f],
};

// ---- 수정 골짜기(2026-12-24): 푸른빛 도는 어두운 바위, 틈으로 비치는 보랏빛 광맥, 잔 수정이 깔린 밝은 길. 눈과 얼음뿐인 빙하 골짜기, 검붉은 화산 기슭과 다르게.
const SLATE = [0x565e7c, 0x4d5571, 0x616989, 0x474e69];
const AMETHYST = [0xa45cf0, 0x8a3fe0, 0xc184fb, 0x7430c4];
const GEMSAND = [0xb7acd6, 0xa99dca, 0xc6bce2];
const PALE_MOSS = [0x86b4cc, 0x78a6c0, 0x98c4d8];
const geode: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt, sand, out }) {
    if (near < 0.26) return near < 0.1 ? 0x7c5cc0 : h > 0.9 ? 0xf0e2ff : pick(GEMSAND, fine);
    if (path > 0) {
      if (path < 0.1) return h > 0.5 ? 0x6d6a8c : 0x3f4560;
      const row = Math.floor(sy / 3);
      return h > 0.985 ? 0xf0dcff : hash2((sx + row * 7) >> 2, row) > 0.86 ? 0xc6bce2 : pick([0x938daf, 0x8883a5, 0x9f99ba], hash2(sx >> 1, sy));
    }
    // 광맥(dirt): 갈라진 판 사이로 보랏빛이 비친다.
    if (dirt) {
      const [e, id] = plates(gx, gy, 1.7);
      const lit = 0.7 + wide * 0.9;
      if (e < 0.05 * lit) return h > 0.4 ? 0xf0d8ff : 0xdcb0ff;
      if (e < 0.11 * lit) return h > 0.4 ? 0xb972ff : 0xa45cf0;
      if (e < 0.17 * lit) return 0x6a35b0;
      if (e < 0.23) return 0x343a56;
      return pick(SLATE, id * 0.6 + fine * 0.4);
    }
    // 수정 바닥(stone): 넓은 보랏빛 면이 각도마다 다르게 빛난다.
    if (stone) {
      const [e, id] = plates(gx, gy, 1.15);
      if (e < 0.05) return 0xe6ccff;
      if (e < 0.09) return 0x6a35b0;
      const c = pick(AMETHYST, id);
      return frac(gx * 0.8 - gy * 0.5 + id * 7) < 0.13 ? shade(c, 1.16) : h > 0.985 ? 0xf6eaff : c;
    }
    if (sand) return h > 0.965 ? 0xf6eaff : h < 0.03 ? 0x8a3fe0 : pick(GEMSAND, fine * 0.7 + h * 0.3);
    if (grass) return h > 0.985 ? 0xe4f6ff : h < 0.1 ? 0x5d86a4 : pick(PALE_MOSS, fine * 0.8 + h * 0.2);
    if (foot < 0.22) return h > 0.85 ? 0x6d7596 : 0x3a4159;
    if (!out && h > 0.997) return 0xc184fb;
    const c = shade(pick(SLATE, fine * 0.6 + wide * 0.35 + (h - 0.5) * 0.15), 0.96 + level * 0.035);
    const run = frac(gx * 0.23 - gy * 0.31 + wide * 1.8);
    return run < 0.05 ? shade(c, 1.1) : run < 0.09 ? shade(c, 0.92) : c;
  },
  bank: [0x7c5cc0, 0x4a4470, 0x343a56],
  water: { shallow: 0xc4a0f4, mid: 0x8257cc, deep: 0x4c3394, foam: 0xf2e6ff, foamWide: 0.1, fall: [0xdcc4fc, 0xb48af0, 0xf8f0ff, 0xc8a6f6] },
  cliff: {
    tuft: [0x6d7596, 0x5f6786, 0x7b83a4],
    vine: null,
    dirt: [0x3f4662, 0x384058, 0x47506e],
    rock: [0x9a5cf0, 0x59618a],
    broken: true,
    crag: [0x47506e, 0x3f4662, 0x525b7c, 0x363d55],
    joint: 0x20263a,
  },
  stairs: [0x8f95b2, 0x8187a5, 0x9ea4c0],
  rim: [0x565e7c, 0x4d5571],
  stoneBridge: { slab: [0x9aa0bc, 0x8b91ae, 0xa8aecb, 0x8086a4], gap: 0x4a4470, rim: 0xc8b4ee, side: [0x59618a, 0x474e69] },
};

export const HILL_LOOKS: Record<HillLookId, HillLook> = { beach, temple, canyon, spring, sky, lagoon, desert, bamboo, volcano, wind, cape, salt, glacier, moss, falls, mist, bone, grove, keep, geode, homes, newtown, towerhill, park, downtown, downwalk, downplaza, downalley, school, schoolyard, schoolback, lanes, villas, river, market, fair, arts, artsway, gate, plainDusk, plainGold, plainScrub, plainRidge, marshGate, marshIsle, marshPool, marshFen, forestGate, forestGlade, forestThorn, forestOld, cliffFoot, cliffLedge, cliffGap, cliffTop, prism, cloud, star, abyss, cave, hell, dune, cinder, castle, dragon };
