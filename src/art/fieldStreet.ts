import { CITY, OUT_HALF } from './cityLook';
import { fieldAt, screenStep, type FieldPattern } from './fieldPattern';
import type { LookPoint, StreetLook } from './hillLook';
import { frac, hash2, type Color } from './pixels';
import { TOWN_TONES } from './townPalette';

/**
 * 포장한 거리를 시작마을과 같은 색과 도트로 칠한다(2026-12-29). 칸의 종류는 cityLook.ts의 CITY와 같다.
 * 아스팔트는 넓은 얼룩과 금으로, 보도 돌은 한 장마다 왼쪽 위 테와 오른쪽 아래 그늘로 칠한다. 눈은 연석 밑과 얼룩진 자리에 쌓인다.
 */
const { rocks, snowRocks, powder, herbs, petals } = TOWN_TONES;
const ROAD = [0x575154, 0x635d5f, 0x6e6869, 0x7c7575];
const ICY_ROAD = [0x5b5f6c, 0x676b77, 0x737783, 0x858995];
const BRICK = [0x6f4a40, 0x8f6151, 0xa87460, 0xb98570, 0xc99a82, 0xdab496];
const ICY_BRICK = [0x68505a, 0x856a70, 0x9a7c7f, 0xab8d8d, 0xbda09d, 0xd2b9b3];
const LINE = 0xe9e0cc;

/** 돌 한 장이 빛을 받는 변: 화면 위쪽이 월드의 어느 쪽인지 */
const ups = [0, 1, 2, 3].map((back) => screenStep(0, -8, back));

// 지금 칠하는 픽셀(픽셀마다 새로 만들지 않게 하나를 돌려쓴다)
let f: FieldPattern;
let snow = false;
let at = 0;
let n = 0;
let rag = 0;
let gx = 0;
let gy = 0;
let up = ups[0];

/** 쌓인 눈. deep이 클수록 두껍고, 얇은 가장자리에는 푸른 그늘이 진다. */
const snowed = (deep: number) => (deep < 0 ? -1 : powder[deep < 0.05 ? 3 : deep < 0.13 ? 4 : deep < 0.4 ? 6 : 7]);
let drifted = false;
/** 아스팔트. curb는 길 가장자리까지의 거리(칸)다. 눈이 덮었으면 drifted를 켠다(그 위에는 줄을 긋지 않음). */
function road(curb: number, sx: number, sy: number): Color {
  drifted = false;
  if (snow) {
    const c = snowed(n * 0.8 + rag * 0.25 - 0.62 + Math.max(0, 0.75 - curb) * 0.95);
    if (c >= 0) {
      drifted = true;
      return c;
    }
  }
  const tones = snow ? ICY_ROAD : ROAD;
  // 금: 얼룩 값이 0을 지나는 가는 선을 군데군데 잇는다.
  if (Math.abs(n + 0.35) < 0.02 && f.drift[fieldAt(sx + 37, sy + 90)] > 0.1) return !snow && rag > 0.2 ? herbs[2] : tones[0];
  if (f.litter[at] >= 0 && curb < 1.3) return f.litter[at];
  if (rag > 0.44) return tones[3];
  return tones[n < -0.45 ? 0 : n < 0.35 ? 1 : 2];
}
/** 보도 돌: 긴 쪽이 x인 돌을 어긋나게 깐다. */
function slab(long: number, short: number, ramps: readonly (readonly Color[])[], lift = 0): Color {
  const v = gy / short;
  const row = Math.floor(v);
  const u = gx / long + (row & 1) * 0.5;
  const col = Math.floor(u);
  const a = (u - col) * long * 16;
  const b = (v - row) * short * 16;
  const wide = long * 16;
  const tall = short * 16;
  const one = hash2(col + 37, row + 5);
  const ramp = ramps[Math.floor(hash2(col + 5, row + 71) * ramps.length)];
  // 화면 위쪽을 보는 두 변이 밝고, 아래쪽 두 변이 틈이다.
  const litX = up.x < 0 ? a : wide - a;
  const litY = up.y < 0 ? b : tall - b;
  const low = Math.min(wide - litX, tall - litY);
  const high = Math.min(litX, litY);
  if (snow) {
    const c = snowed(n + (one - 0.5) * 0.5 + (low < 1 ? 0.12 : 0) - 0.34);
    if (c >= 0) return c;
  }
  if (low < 0.95) return !snow && rag > 0.24 ? herbs[rag > 0.36 ? 3 : 1] : ramp[0];
  if (f.litter[at] >= 0) return f.litter[at];
  const base = lift + (one < 0.3 ? 2 : one < 0.8 ? 3 : 4);
  if (high < 0.95) return ramp[Math.min(ramp.length - 1, base + 1)];
  if (low < 1.9) return ramp[base - 1];
  return rag > 0.42 ? ramp[Math.min(ramp.length - 1, base + 1)] : rag < -0.42 ? ramp[base - 1] : ramp[base];
}
// 도시의 돌은 네 가지 돌빛을 섞어 한 가지 회색으로 보이지 않게 한다.
const walk = (brick: boolean) => (brick ? slab(1, 0.5, snow ? COLD_BRICKS : BRICKS) : slab(1, 1, snow ? snowRocks : rocks, 1));
const BRICKS = [BRICK];
const COLD_BRICKS = [ICY_BRICK];
const PLAZA = [rocks[0]];
const COLD_PLAZA = [snowRocks[1]];
const ALLEY = [rocks[0], rocks[2]];
const COLD_ALLEY = [snowRocks[1], snowRocks[0]];
/** 차도와 만나는 경계석. 보도 안쪽이면 −1 */
const curbstone = (edge: number): Color => {
  const pale = snow ? snowRocks[0] : rocks[2];
  if (edge < 0.07) return pale[1];
  if (edge < 0.17) return snow && n > -0.2 ? powder[7] : pale[6];
  return edge < 0.23 ? pale[2] : -1;
};
function aim(pattern: FieldPattern, p: LookPoint, cold: boolean, back: number) {
  f = pattern;
  snow = cold;
  at = fieldAt(p.sx, p.sy);
  n = f.drift[at];
  rag = f.rag[at];
  gx = p.gx;
  gy = p.gy;
  up = ups[back];
}
/** 풀이 자란 빈 땅. 거리가 모두 포장된 동네는 보도 돌로 잇는다. */
const spare = (foot: number, look: StreetLook) => (look.paved ? walk(look.brick) : foot < 0.3 + rag * 0.3 ? f.verge[at] : f.lawn[at]);

/** 맵 밖으로 나가는 길과 그 둘레. p.path = OUT_HALF − 길 가운데까지의 거리(칸) */
export function streetBeyond(pattern: FieldPattern, p: LookPoint, look: StreetLook, cold: boolean, back: number): Color {
  aim(pattern, p, cold, back);
  const d = OUT_HALF - p.path;
  if (look.walkOut) return d < 1.5 ? slab(1, 0.5, snow ? COLD_PLAZA : PLAZA, 1) : walk(look.brick);
  if (look.walkEast !== undefined && gx >= look.walkEast) {
    if (d < 1) return walk(look.brick);
    const c = curbstone(1.23 - d);
    return d < 1.23 && c >= 0 ? c : spare(p.foot, look);
  }
  const slim = look.slimEast !== undefined && gx >= look.slimEast;
  const half = slim ? 0.98 : 1.82;
  if (d < half) {
    const c = road(half - d, p.sx, p.sy);
    if (drifted) return c;
    if (half - d < 0.07) return (snow ? ICY_ROAD : ROAD)[0];
    return !slim && d > 0.05 && d < 0.14 && rag < 0.3 ? petals[2] : c;
  }
  const c = curbstone(d - half);
  if (c >= 0) return c;
  return d < half + (slim ? 1 : 1.4) ? walk(look.brick) : spare(p.foot, look);
}

/** 거리의 한 픽셀. 다루지 않는 바닥이면 −1 */
export function streetGround(pattern: FieldPattern, p: LookPoint, look: StreetLook, cold: boolean, back: number): Color {
  aim(pattern, p, cold, back);
  const { sx, sy } = p;
  const kind = p.built ?? 0;
  const type = kind >> 4;
  const sub = kind & 15;
  const fx = frac(gx);
  const fy = frac(gy);
  const sideOf = () => Math.min(sub & 1 ? fx : 9, sub & 2 ? 1 - fx : 9, sub & 4 ? fy : 9, sub & 8 ? 1 - fy : 9);

  switch (type) {
    case CITY.roadX:
    case CITY.roadY:
    case CITY.bay: {
      const wide = (sub >> 2) + 1;
      const a = (sub & 3) + (type === CITY.roadY ? fx : fy);
      const curb = Math.min(a, wide - a);
      const c = road(curb, sx, sy);
      if (drifted) return c;
      if (curb < 0.07) return (snow ? ICY_ROAD : ROAD)[0];
      if (rag > 0.3) return c;
      if (wide >= 3 && curb > 0.2 && curb < 0.29) return LINE;
      const off = Math.abs(a - 2);
      if (wide === 4 && off > 0.05 && off < 0.14) return petals[2];
      if (type === CITY.bay) {
        // 정류장 앞: 보도 쪽 한 칸에 노란 빗금
        const side = a < 1 ? a : a > wide - 1 ? wide - a : 9;
        if (side > 0.36 && side < 0.94 && frac((gx + (a < 1 ? a : -a)) * 0.9) < 0.2) return petals[2];
      }
      return c;
    }
    case CITY.cross:
      return road(9, sx, sy);
    case CITY.scramble: {
      const c = road(9, sx, sy);
      if (!look.scramble || drifted) return c;
      const dx = Math.abs(gx - look.scramble[0]);
      const dy = Math.abs(gy - look.scramble[1]);
      return Math.abs(dx - dy) < 0.8 && frac((dx + dy) * 1.1 + 0.1) < 0.56 && rag < 0.36 ? LINE : c;
    }
    case CITY.zebraX:
    case CITY.zebraY: {
      const across = type === CITY.zebraX ? gy : gx;
      const along = type === CITY.zebraX ? fx : fy;
      const c = road(9, sx, sy);
      if (drifted) return c;
      const ends = (sub & 1 && along < 0.14) || (sub & 2 && along > 0.86);
      return !ends && frac(across * 2 + 0.2) < 0.56 && rag < 0.36 ? LINE : c;
    }
    case CITY.walk: {
      const c = curbstone(sideOf());
      return c >= 0 ? c : walk(look.brick);
    }
    case CITY.tactile: {
      const dot = Math.hypot(frac(gx * 4) - 0.5, frac(gy * 4) - 0.5) < 0.3;
      if (snow && n > 0.62) return snowed(n - 0.62);
      return dot ? 0xc08a30 : 0xe0b04a;
    }
    case CITY.alley:
      if (sideOf() < 0.12 + rag * 0.2) return f.verge[at];
      return slab(1, 1, snow ? COLD_ALLEY : ALLEY);
    case CITY.plaza:
      return slab(1, 0.5, snow ? COLD_PLAZA : PLAZA, 1);
    case CITY.yard:
      if (sub === 1) {
        const row = frac(gy * 3);
        if (snow && n > 0.3) return snowed(n - 0.3);
        return row < 0.24 ? 0x4d3120 : row > 0.72 ? 0x87603f : 0x6b4630;
      }
      return sub === 2 ? f.soil[at] : f.lawn[at];
    case 0:
      if (p.near < 0.3) return p.near < 0.14 ? f.soil[at] : f.verge[at];
      return spare(p.foot, look);
    default:
      return -1;
  }
}
