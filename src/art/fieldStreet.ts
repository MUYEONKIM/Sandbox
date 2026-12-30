import { CITY, OUT_HALF } from './cityLook';
import { fieldAt, type FieldPattern } from './fieldPattern';
import { aim, APRICOT, at, boards, BRICKS, cobble, DARK, f, flowers, GREY, gx, gy, kerb, MIXED, n, PALE, rag, round, sideOf, slab, snow, snowed, STONES, WARM } from './fieldBrush';
import type { LookPoint, StreetLook } from './hillLook';
import { frac, type Color } from './pixels';
import { COURTS, FIELD, SCHOOL, TRACK } from './schoolLook';
import { TOWN_TONES } from './townPalette';

/**
 * 포장한 거리를 시작마을과 같은 색과 도트로 칠한다(2026-12-29). 칸의 종류는 cityLook.ts의 CITY, schoolLook.ts의 SCHOOL과 같다.
 * 아스팔트는 넓은 얼룩과 금으로, 보도 돌은 fieldBrush.ts의 붓으로 칠한다. 눈은 연석 밑과 얼룩진 자리에 쌓인다.
 */
const { herbs, petals } = TOWN_TONES;
const ROAD = [0x575154, 0x635d5f, 0x6e6869, 0x7c7575];
const ICY_ROAD = [0x5b5f6c, 0x676b77, 0x737783, 0x858995];
/** 달리기 트랙의 붉은 흙 */
const CINDER = [0x8a4434, 0xa85845, 0xb96852, 0xc97a61];
const ICY_CINDER = [0x7d4f4c, 0x99645e, 0xaa756d, 0xba877e];
export const roadLine = 0xe9e0cc;
const LINE = roadLine;

let drifted = false;
/** 아스팔트. curb는 길 가장자리까지의 거리(칸)다. 눈이 덮었으면 drifted를 켠다(그 위에는 줄을 긋지 않음). */
export function road(curb: number, sx: number, sy: number): Color {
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
const walk = (look: StreetLook): Color => {
  switch (look.pave) {
    case 'pale':
      return slab(1, 0.5, WARM, 1);
    case 'grey':
      return slab(1, 0.5, GREY, 1);
    case 'apricot':
      return slab(1, 0.5, APRICOT);
    case 'warm':
      return slab(1, 1, WARM, 1);
    case 'dark':
      return slab(1, 1, DARK);
    default:
      return look.brick ? slab(1, 0.5, BRICKS) : slab(1, 1, STONES, 1);
  }
};
/** 운동장: 모래 위의 세 줄 트랙과 안쪽 잔디 */
function track(): Color {
  const [ax, ay] = TRACK.a;
  const [bx] = TRACK.b;
  const r = Math.hypot(gx - Math.max(ax, Math.min(bx, gx)), gy - ay);
  if (r > TRACK.outer + 0.08) return f.soil[at];
  const chalk = rag < 0.36 && !(snow && n > 0.42);
  const mid = (ax + bx) / 2;
  if (r < TRACK.inner - 0.08) {
    if (chalk && (Math.abs(gx - mid) < 0.06 || Math.abs(Math.hypot(gx - mid, gy - ay) - 1.8) < 0.06 || pitch(Math.abs(gx - mid), Math.abs(gy - ay)))) return LINE;
    // 엇갈려 깎은 잔디 줄
    return (Math.floor(gx / 2) & 1) && rag > 0.18 ? f.verge[at] : f.lawn[at];
  }
  if (snow) {
    const c = snowed(n * 0.8 + rag * 0.25 - 0.5);
    if (c >= 0) return c;
  }
  const lane = frac(r - TRACK.inner);
  const line = r > TRACK.outer || r < TRACK.inner || (lane < 0.08 && r > TRACK.inner + 0.5) || (gy > ay && Math.abs(gx - mid) < 0.09);
  if (line && chalk) return LINE;
  if (f.litter[at] >= 0) return f.litter[at];
  return (snow ? ICY_CINDER : CINDER)[rag > 0.42 ? 3 : rag < -0.42 ? 0 : n < 0 ? 1 : 2];
}
/** 축구장의 금: 바깥 금과 골대 앞의 두 네모. (u, v)는 가운데에서의 거리(칸) */
const pitch = (u: number, v: number) => {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.06;
  if (u > 10.06 || v > 4.36) return false;
  return near(u, 10) || near(v, 4.3) || (u > 7.4 && near(v, 2.4)) || (v < 2.4 && near(u, 7.4)) || (u > 9 && near(v, 1.3)) || (v < 1.3 && near(u, 9));
};
/** 칠한 코트 바닥: 넓은 얼룩과 닳은 자리. 눈은 얼룩진 자리에 얇게 앉는다. */
const paint = (c: readonly Color[], deep: number): Color => {
  if (snow) {
    const s = snowed(n * 0.8 + rag * 0.25 - deep);
    if (s >= 0) return s;
  }
  if (f.litter[at] >= 0) return f.litter[at];
  return c[rag > 0.43 ? 3 : rag < -0.43 ? 0 : n < -0.1 ? 1 : 2];
};
const TEAL_FLOOR = [0x47676c, 0x52767a, 0x5b8185, 0x6e9396];
const CLAY_FLOOR = [0x8f5340, 0xa6644c, 0xb27058, 0xc6866c];
const GREEN_FLOOR = [0x3f6650, 0x4a765c, 0x548266, 0x6a977a];
const RUBBER = [
  [0xa0654a, 0xb77a58, 0xc28664, 0xd49b78],
  [0x557f80, 0x64908f, 0x6f9c9a, 0x86b0ac],
  [0xb08a45, 0xc59f56, 0xd0ab63, 0xdfc07e],
] as const;
/** 농구장: 바깥은 청록, 문 앞은 붉은 칠 */
function hoops(): Color {
  const [x0, y0, x1, y1] = COURTS.hoops;
  const u = Math.abs(gx - (x0 + x1) / 2);
  const v = Math.abs(gy - (y0 + y1) / 2);
  const long = (x1 - x0) / 2 - 0.55;
  const wide = (y1 - y0) / 2 - 0.45;
  const ring = Math.hypot(gx - (x0 + x1) / 2, gy - (y0 + y1) / 2);
  const hoop = Math.hypot(long - 0.6 - u, v);
  const key = u > long - 3 && u < long && v < 1.35;
  const near = (a: number, b: number) => Math.abs(a - b) < 0.06;
  if (rag < 0.36 && u < long + 0.06 && v < wide + 0.06) {
    if (near(u, long) || near(v, wide) || u < 0.06 || near(ring, 1.3)) return LINE;
    if ((key && (v > 1.29 || u < long - 2.94)) || (near(Math.hypot(long - 3 - u, v), 1.3) && u < long - 3) || (near(hoop, 3.9) && u < long)) return LINE;
  }
  return paint(key || ring < 1.3 ? CLAY_FLOOR : TEAL_FLOOR, 0.72);
}
/** 테니스장: 초록 둘레 안에 붉은 흙빛 코트 */
function tennis(): Color {
  const [x0, y0, x1, y1] = COURTS.tennis;
  const u = Math.abs(gx - (x0 + x1) / 2);
  const v = Math.abs(gy - (y0 + y1) / 2);
  const near = (a: number, b: number) => Math.abs(a - b) < 0.055;
  if (rag < 0.36 && u < 6.06 && v < 2.86) {
    if (near(u, 6) || near(v, 2.8) || near(v, 2.1) || (near(u, 3.2) && v < 2.1) || (v < 0.055 && u < 3.2)) return LINE;
  }
  return paint(u < 6 && v < 2.8 ? CLAY_FLOOR : GREEN_FLOOR, 0.72);
}
/** 놀이터: 세 빛깔의 둥근 자리가 겹친 고무 바닥 */
function rubber(): Color {
  const a = Math.hypot(gx - 24, gy - 79) < 3.4;
  const b = Math.hypot(gx - 28.5, gy - 82.5) < 2.9;
  return paint(RUBBER[a ? 1 : b ? 2 : 0], 0.6);
}
function field(sub: number, look: StreetLook): Color {
  switch (sub) {
    case FIELD.hoops:
      return hoops();
    case FIELD.tennis:
      return tennis();
    case FIELD.play:
      return rubber();
    case FIELD.stand:
      return slab(1, 1, GREY, 1);
    case FIELD.deck:
      return boards(false, 3);
    default:
      return look.track ? track() : f.soil[at];
  }
}
/** 풀이 자란 빈 땅. 거리가 모두 포장된 동네는 보도 돌로 잇는다. */
const spare = (foot: number, look: StreetLook) => (look.paved ? walk(look) : foot < 0.3 + rag * 0.3 ? f.verge[at] : f.lawn[at]);

/** 맵 밖으로 나가는 길과 그 둘레. p.path = OUT_HALF − 길 가운데까지의 거리(칸) */
export function streetBeyond(pattern: FieldPattern, p: LookPoint, look: StreetLook, cold: boolean, back: number): Color {
  aim(pattern, p, cold, back);
  const d = OUT_HALF - p.path;
  if (look.outside && (look.outside.gate === undefined || (gx < look.outside.gate && gy < 1) || gy > look.outside.south! || (gx < 0 && gy > look.outside.west!))) {
    // 돌 깔린 길
    const half = gy > (look.outside.south ?? Infinity) ? 1 : gx < 0 && gy > (look.outside.west ?? Infinity) ? 1.5 : look.outside.half;
    return d < half ? slab(1, 0.5, WARM, 1) : d < half + 0.23 ? kerb(half + 0.23 - d) : spare(p.foot, look);
  }
  if (look.walkOut) return d < 1.5 ? slab(1, 0.5, PALE, 1) : walk(look);
  if (look.walkEast !== undefined && gx >= look.walkEast) {
    if (d < 1) return walk(look);
    const c = kerb(1.23 - d);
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
  const c = kerb(d - half);
  if (c >= 0) return c;
  return d < half + (slim ? 1 : 1.4) ? walk(look) : spare(p.foot, look);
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
      const c = kerb(sideOf(sub));
      return c >= 0 ? c : walk(look);
    }
    case CITY.tactile: {
      const dot = Math.hypot(frac(gx * 4) - 0.5, frac(gy * 4) - 0.5) < 0.3;
      if (snow && n > 0.62) return snowed(n - 0.62);
      return dot ? 0xc08a30 : 0xe0b04a;
    }
    case CITY.alley:
      if (sideOf(sub) < 0.12 + rag * 0.2) return f.verge[at];
      return look.lane === 'cobble' ? cobble(MIXED) : slab(1, look.lane === 'wet' ? 0.5 : 1, look.lane === 'wet' ? DARK : MIXED);
    case CITY.ring:
      if (look.rings) {
        // 고리 돌바닥: 가운데는 별 무늬, 세 고리마다 붉은 돌
        const dx = gx - look.rings[0];
        const dy = gy - look.rings[1];
        const r = Math.hypot(dx, dy);
        if (r < 1.9) {
          const star = Math.abs(frac((Math.atan2(dy, dx) / (Math.PI * 2)) * 8) - 0.5) * 2;
          return slab(0.5, 0.5, r < 0.35 || star > r / 1.9 ? APRICOT : PALE, r > 1.78 ? 0 : 1);
        }
        return round(dx, dy, 1, (ring) => ring * 5, (ring) => (ring % 3 === 0 ? APRICOT : PALE));
      }
      return slab(1, 0.5, PALE, 1);
    case CITY.plaza:
      return look.lane === 'wet' ? slab(1, 1, GREY) : slab(1, 0.5, PALE, 1);
    case SCHOOL.bed:
      return flowers(sub, 5, 1);
    case SCHOOL.field:
      return field(sub, look);
    case CITY.yard:
      if (sub === 1) {
        const row = frac(gy * 3);
        if (snow && n > 0.3) return snowed(n - 0.3);
        return row < 0.24 ? 0x4d3120 : row > 0.72 ? 0x87603f : 0x6b4630;
      }
      return sub === 2 ? (look.lane === 'wet' ? f.track[at] : f.soil[at]) : f.lawn[at];
    case 0:
      if (p.stone && !look.paved && f.stoneId[at]) return f.stone[at];
      if (p.near < 0.3) return p.near < 0.14 ? f.soil[at] : f.verge[at];
      return spare(p.foot, look);
    default:
      return -1;
  }
}
