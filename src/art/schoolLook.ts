import type { LookPoint } from './hillLook';
import { hash2 } from './pixels';

/**
 * 학교 구역의 바닥 가운데 거리 겉모습(cityLook.ts)에 없는 것(2026-12-25): 운동장의 모래와 달리기 트랙, 꽃밭, 맵 밖으로 나가는 돌 깔린 길.
 * cityLook.ts의 빛깔표에 extra로 끼운다. 값을 돌려주지 않으면 거리 겉모습이 그대로 칠한다. 맵 이름은 모른다.
 *   built 종류 15 운동장(모래. 트랙을 적은 겉모습에서는 그 자리에 트랙과 잔디)   12 꽃밭: 덧값 = 꽃밭이 아닌 칸과 닿은 변(1 −x, 2 +x, 4 −y, 8 +y)에 돌 테
 */
export const SCHOOL = { field: 15, bed: 12 } as const;

/** 트랙: 곧은 두 줄을 잇는 가운데 선의 두 끝(칸)과 안쪽·바깥쪽 반지름. 맵 자료(hills/schoolyard.ts)와 달리기(play/track.ts)가 같은 값을 쓴다. */
export const TRACK = { a: [13.5, 62], b: [25.5, 62], inner: 6, outer: 10 } as const;
/** 운동장 칸(field)의 덧값: 0 흙과 트랙, 1 농구장, 2 테니스장, 3 놀이터의 고무 바닥, 4 관람석의 돌, 5 물가의 널 마루 */
export const FIELD = { earth: 0, hoops: 1, tennis: 2, play: 3, stand: 4, deck: 5 } as const;
/** 농구장과 테니스장의 칸 네모 [x0, y0, x1, y1](끝 금까지). 둘 다 긴 쪽이 x다. 맵 자료와 같은 값이다. */
export const COURTS = { hoops: [54, 54, 69, 63], tennis: [3, 76, 18, 84] } as const;

const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

const SAND = [0xe2d2a8, 0xdac89c, 0xe8d9b3, 0xd3c093];
const TRACK_RED = [0xc96b50, 0xc0634a, 0xd07459];
const LINE = 0xf3eee2;
const TURF = [0x80b65a, 0x77ad52, 0x89bf63];
const SOIL = [0x6f5540, 0x7a5e47, 0x664d3a];
const BED_EDGE = [0xd9d2c2, 0xcbc4b3, 0xe3ddcf];
const SPROUT = [0x6fae4e, 0x86c05c, 0xf2a9c0, 0xf6d86a];
const WALK = [0xdccfb4, 0xd2c4a8, 0xe5d9c0, 0xc9ba9c];
const WALK_GAP = 0xa89a7e;
const WILD = [0x78a850, 0x82b158, 0x6f9f49, 0x8cba60];
const WILD_DARK = 0x5a883c;

/** 맵 밖 풀밭 */
function wild(p: LookPoint) {
  if (p.foot < 0.2) return WILD_DARK;
  return p.fine > 0.74 ? shade(pick(WILD, p.h), 0.93) : pick(WILD, p.wide * 0.7 + p.h * 0.3);
}

/** 맵 밖으로 나가는 돌 깔린 길(폭 두 칸 남짓). from은 길 가운데에서의 거리(칸) */
function walkOut(p: LookPoint, from: number, half: number) {
  if (from < half) {
    const u = p.gx * 2;
    const v = p.gy * 2;
    if (frac(u) < 0.1 || frac(v) < 0.1) return WALK_GAP;
    return pick(WALK, hash2(Math.floor(u) + 3, Math.floor(v) + 9) * 0.999);
  }
  if (from < half + 0.14) return BED_EDGE[0];
  return wild(p);
}

function bed(p: LookPoint) {
  const sub = (p.built ?? 0) & 15;
  const fx = frac(p.gx);
  const fy = frac(p.gy);
  const edge = Math.min(sub & 1 ? fx : 9, sub & 2 ? 1 - fx : 9, sub & 4 ? fy : 9, sub & 8 ? 1 - fy : 9);
  if (edge < 0.14) return pick(BED_EDGE, hash2(Math.floor(p.gx * 3), Math.floor(p.gy * 3)) * 0.999);
  if (edge < 0.19) return shade(SOIL[2], 0.8);
  if (p.h > 0.9) return pick(SPROUT, hash2(p.sy, p.sx) * 0.999);
  return pick(SOIL, hash2(p.sx >> 1, p.sy) * 0.999);
}

function sand(p: LookPoint) {
  const c = pick(SAND, (p.wide * 0.6 + hash2(p.sx >> 1, p.sy) * 0.4) * 0.999);
  return p.h > 0.985 ? shade(c, 0.9) : p.h < 0.012 ? shade(c, 1.06) : c;
}

function field(p: LookPoint) {
  const [ax, ay] = TRACK.a;
  const [bx] = TRACK.b;
  const cx = Math.max(ax, Math.min(bx, p.gx));
  const r = Math.hypot(p.gx - cx, p.gy - ay);
  if (r > TRACK.outer + 0.08) return sand(p);
  if (r > TRACK.outer) return LINE;
  if (r < TRACK.inner && r > TRACK.inner - 0.08) return LINE;
  if (r >= TRACK.inner) {
    // 세 줄 트랙: 줄 사이 흰 선, 남쪽 곧은 줄 가운데에 출발선
    const lane = frac(r - TRACK.inner);
    if (lane < 0.07 && r > TRACK.inner + 0.5) return LINE;
    const mid = (ax + bx) / 2;
    if (p.gy > ay && Math.abs(p.gx - mid) < 0.09) return LINE;
    const c = pick(TRACK_RED, hash2(p.sx >> 1, p.sy >> 1) * 0.999);
    return p.h > 0.97 ? shade(c, 0.92) : c;
  }
  // 안쪽 잔디: 엇갈린 줄무늬, 가운데 선과 원
  const mid = (ax + bx) / 2;
  if (Math.abs(p.gx - mid) < 0.06) return LINE;
  const ring = Math.hypot(p.gx - mid, p.gy - ay);
  if (Math.abs(ring - 1.8) < 0.06) return LINE;
  const band = Math.floor(p.gx) & 1 ? 1 : 0.95;
  return shade(pick(TURF, hash2(p.sx >> 1, p.sy >> 1) * 0.999), band);
}

/** 맵 안의 운동장과 꽃밭 */
function inside(p: LookPoint, track: boolean) {
  const type = (p.built ?? 0) >> 4;
  if (type === SCHOOL.bed) return bed(p);
  if (type === SCHOOL.field) return track ? field(p) : sand(p);
  return undefined;
}

/** 정문 앞 거리: 맵 밖에서 x가 gate보다 작은 북쪽은 학교 안으로 들어가는 돌길이고 나머지는 거리 그대로다. half는 맵의 pathHalf */
export const streetExtra = (gate: number, half: number, south = Infinity, west = Infinity) => (p: LookPoint) => {
  // 맵 밖 남쪽(gy가 south보다 큰 곳)으로 나가는 길은 폭 두 칸의 돌길이다(빌라촌으로 내려가는 길).
  if (p.out && p.gy > south) return half - p.path < 1.14 ? walkOut(p, half - p.path, 1) : undefined;
  // 서쪽의 산책 둑 길(시장 골목으로)은 폭 세 칸의 돌길이다.
  if (p.out && p.gx < 0 && p.gy > west) return half - p.path < 1.64 ? walkOut(p, half - p.path, 1.5) : undefined;
  if (p.out) return p.gx < gate && p.gy < 1 ? walkOut(p, half - p.path, 2) : undefined;
  return inside(p, false);
};

/** 학교 안의 맵(운동장, 뒤뜰): 맵 밖은 풀밭이고 나가는 길은 돌길이다. */
export const groundsExtra = (track: boolean, half: number, walk: number) => (p: LookPoint) => (p.out ? walkOut(p, half - p.path, walk) : inside(p, track));
