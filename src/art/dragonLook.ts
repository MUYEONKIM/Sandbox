import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, soft } from './plainLook';

/**
 * 얼어붙은 산속 굴의 겉모습(2026-12-28): 서리가 앉은 검푸른 바위, 발에 닳은 옅은 회청색 돌길, 속이 비치는 얼음(금 간 흰 줄과 기포).
 * 토질 stone은 바닥에 드러난 얼음, gravel은 흩어진 금화다. built 칸은 매끈한 얼음판이고 종류의 끝 네 자리(1 서, 2 북, 4 동, 8 남)는 판이 끝나는 변이다.
 * 반지름 1.6칸이 안 되는 둥근 마당은 바위에 난 발톱 자국, dirt를 깐 둥근 마당은 큰 것이 누웠던 자리다. 둘레의 얼음 턱과 굴벽은 iceDen.ts가 그린다. hillLook.ts에서는 타입만 가져온다.
 */
const ROCK = [0x2c394c, 0x334257, 0x283445, 0x3a4a60];
const PAVE = [0x8b97a5, 0x96a2af, 0x808c9b, 0xa1acb7];
const JOINT = 0x161f2d;
const PAVE_JOINT = 0x4b586a;
const FROST = 0x93a9bd;
const RIME = 0xc6d5e0;
/** 얼음: 깊은 속에서 겉의 흰 결까지 */
export const ICE = [0x203f5a, 0x2c5878, 0x3c6d92, 0x5489ad, 0x7dabc8, 0xb2d0e0, 0xe4f0f6];
/** 턱의 옆면: 물건과 금보다 앞서 보이지 않게 얼음보다 채도를 누른다 */
export const SIDE = [0x1c2b3b, 0x273d51, 0x345067, 0x46687f, 0x5e8299, 0x82a0b2];
export const GOLD = [0x3f3222, 0x674f2a, 0x917137, 0xb9934c, 0xe0bd78];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** 점 무늬의 문턱값 0~1 */
export const dots = (X: number, Y: number) => BAYER[(X & 3) + (Y & 3) * 4];

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 금빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

/** 깨진 판: 흩어진 점에서 가장 가까운 둘을 찾는다. gap 이음매까지의 거리(칸), one 그 판의 값, x·y 그 판의 가운데 */
export const plate = { gap: 0, one: 0, x: 0, y: 0 };
export function plates(gx: number, gy: number, wide: number, seed = 0) {
  const x = gx / wide + 60;
  const y = gy / wide + 60;
  const i = Math.floor(x);
  const j = Math.floor(y);
  let a = 9;
  let b = 9;
  for (let n = -1; n <= 1; n++) {
    for (let m = -1; m <= 1; m++) {
      const px = i + m + 0.12 + hash2(i + m + 11 + seed, j + n + 5) * 0.76;
      const py = j + n + 0.12 + hash2(i + m + 71, j + n + 35 + seed) * 0.76;
      const d = Math.hypot(px - x, py - y);
      if (d < a) {
        b = a;
        a = d;
        plate.one = hash2(i + m + 3, j + n + 91 + seed);
        plate.x = (px - 60) * wide;
        plate.y = (py - 60) * wide;
      } else if (d < b) b = d;
    }
  }
  plate.gap = (b - a) * wide;
  return plate;
}

/** 비치는 얼음 한 점. shine이면 매끈하게 닦인 판이라 더 밝고 비스듬한 빛이 눕는다. */
function ice(gx: number, gy: number, sx: number, sy: number, shine: boolean) {
  const { gap, one } = plates(gx + soft(gx + 9, gy + 9, 0.7, 5) * 0.5, gy, shine ? 2.7 : 1.9, 7);
  // 흰 금: 끊어졌다 이어진다.
  if (gap < 0.035 && soft(gx + 30, gy + 30, 0.8, 13) > 0.36) return ICE[6];
  if (gap < 0.09) return ICE[shine ? 5 : 4];
  // 속에 갇힌 기포: 세로로 줄지은 작은 점
  const col = Math.floor(sx / 9);
  if (hash2(col + 5, Math.floor(sy / 17) + 3) > 0.86 && sx % 9 === 4 && (sy % 17 === 4 || sy % 17 === 7 || sy % 17 === 11)) return ICE[5];
  const depth = soft(gx + 50, gy + 50, 1.7, 23) * 0.7 + soft(gx + 50, gy + 50, 0.5, 31) * 0.3 + (one - 0.5) * 0.16;
  // 비스듬히 누운 빛
  const lay = ((gx - gy) * 0.34 + soft(gx + 20, gy + 20, 2.4, 41) * 0.8 + 40) % 1;
  const sheen = lay < 0.12 ? 1.5 : lay > 0.2 && lay < 0.25 ? 1 : 0;
  const tone = depth * 3.6 - 0.4 + (shine ? 1.35 : 0) + sheen + (dots(sx, sy) - 0.5) * 0.7;
  return ICE[Math.max(0, Math.min(5, Math.round(tone)))];
}

/** 바닥에 흩어진 금화 한 점. 없으면 -1 */
function coins(gx: number, gy: number, many: number) {
  const s = 0.23;
  const i = Math.floor(gx / s);
  const j = Math.floor(gy / s);
  let c = -1;
  for (let n = -1; n <= 0; n++) {
    for (let m = -1; m <= 0; m++) {
      const one = hash2(i + m + 41, j + n + 17);
      if (one > many) continue;
      const x = (i + m + 0.7 + hash2(i + m, j + n + 9) * 0.6) * s;
      const y = (j + n + 0.7 + hash2(i + m + 9, j + n) * 0.6) * s;
      const d = Math.hypot(gx - x, gy - y);
      if (d < 0.1) c = gx + gy < x + y - 0.06 ? GOLD[4] : GOLD[one * 97 % 1 > 0.5 ? 3 : 2];
      else if (d < 0.15 && c < 0) c = GOLD[0];
    }
  }
  return c;
}

/** 바위에 난 발톱 자국: 나란한 네 줄. 자국이 아니면 0, 패인 속 1, 밝은 가 2 */
function claws(dx: number, dy: number, r: number, seed: number) {
  const a = 0.5 + seed * 0.6;
  const u = dx * Math.cos(a) + dy * Math.sin(a);
  const v = dy * Math.cos(a) - dx * Math.sin(a) + u * u * 0.07;
  for (let k = 0; k < 4; k++) {
    const long = r * (0.95 - Math.abs(k - 1.4) * 0.16);
    const t = (u + k * 0.09) / long;
    if (Math.abs(t) > 1) continue;
    const off = v - (k - 1.5) * r * 0.38;
    const wide = 0.085 * Math.sqrt(1 - t * t) * (1.15 - t * 0.35);
    if (Math.abs(off) < wide) return 1;
    if (off < 0 && off > -wide - 0.07) return 2;
  }
  return 0;
}

const NONE = [0, 0, 0];
export const dragon: HillLook = {
  ground({ gx, gy, sx, sy, h, level, lip = 1, path, dirt, court, stone, gravel, built, hue = NONE, glow = 0 }) {
    const fine = soft(gx + 40, gy + 40, 0.55, 29);
    const air = (0.96 + level * 0.06) * (0.95 + fine * 0.1) * (hash2(sx >> 1, sy) > 0.95 ? 0.95 : 1);
    if (gravel) {
      const c = coins(gx, gy, 0.62);
      if (c >= 0) return lit(c, 1, hue, glow, 40);
    }
    // 매끈한 얼음판: 가장자리는 서리로 흐려지고, 얼음이 둘레 바위의 틈으로 스며든다.
    if (built && built >= 16) {
      const fx = gx - Math.floor(gx);
      const fy = gy - Math.floor(gy);
      const ax = Math.min(built & 1 ? fx : 9, built & 4 ? 1 - fx : 9);
      const ay = Math.min(built & 2 ? fy : 9, built & 8 ? 1 - fy : 9);
      const edge = 1 - Math.hypot(Math.max(0, 1 - ax), Math.max(0, 1 - ay));
      const wave = 0.12 + soft(gx + 70, gy + 70, 0.9, 3) * 0.62;
      if (edge > wave) return lit(edge < wave + 0.3 && (edge - wave) / 0.3 < dots(sx, sy) * 0.8 ? FROST : ice(gx, gy, sx, sy, true), 1, hue, glow, 46);
      const { gap } = plates(gx, gy, 1.7);
      if (gap < 0.13) return lit(gap < 0.05 ? ICE[3] : ICE[2], 1, hue, glow, 46);
      if (edge > wave - 0.34 && (wave - edge) / 0.34 < 1 - dots(sx, sy)) return lit(FROST, 0.8, hue, glow, 60);
    }
    if (court) {
      const dx = gx - court.x;
      const dy = gy - court.y;
      const reach = Math.hypot(dx, dy);
      if (court.r < 1.6) {
        const cut = claws(dx, dy, court.r, hash2(Math.round(court.x * 2), Math.round(court.y * 2)));
        if (cut) return lit(cut === 1 ? 0x121a27 : 0x71849a, 1, hue, glow, 36);
      } else if (dirt) {
        // 누웠던 자리: 서리가 녹아 젖은 바위가 우묵하고, 둘레로 밀려난 금화와 돌가루가 쌓였다.
        const at = reach / court.r + (soft(gx + 15, gy + 15, 1.2, 19) - 0.5) * 0.24;
        if (at < 0.86) {
          const low = at < 0.82 ? 0 : 1;
          // 우묵한 바닥에 잔 금화가 물결처럼 쓸려 있다.
          const swept = at > 0.24 && at < 0.8 ? coins(gx, gy, (0.5 - Math.abs(((at * 3.4 + soft(gx + 8, gy + 8, 1.4, 27) * 0.8) % 1) - 0.5)) * 1.1 - 0.2) : -1;
          if (swept >= 0) return lit(swept, 0.82, hue, glow, 60);
          return lit(low ? 0x352e2e : [0x494243, 0x584e48, 0x685a4d][Math.floor((0.4 + (1 - at) * 0.5 + fine * 0.3) * 2.6) % 3], air, hue, glow, 74);
        }
        // 밀려난 금화는 한쪽에 몰려 끊어졌다 이어진다.
        const c = coins(gx, gy, (soft(gx + 25, gy + 25, 1.5, 37) - 0.2) * 1.9);
        if (c >= 0) return lit(c, 1, hue, glow, 50);
        if (at < 0.93) return lit(0x56657a, air, hue, glow, 90);
      }
    }
    const round = court && court.r >= 1.6 ? court.r - 0.35 - Math.hypot(gx - court.x, gy - court.y) + (soft(gx + 17, gy + 17, 1.3, 53) - 0.5) * 0.9 : -9;
    const edge = Math.max(path, round) + (soft(gx + 9, gy + 9, 0.7, 63) - 0.5) * 0.34;
    if (edge > 0) {
      // 길: 닳은 돌. 가장자리에서는 돌이 드문드문 빠진다.
      const c = path > 0 || edge < 0.1 ? flag(gx * 0.92 + 0.2, gy * 0.92 + 0.2, h, 0, PAVE, PAVE_JOINT) : -2;
      const slab = c === -2 ? plates(gx, gy, 1.25, 3) : null;
      const tone = slab ? (slab.gap < 0.055 ? PAVE_JOINT : PAVE[(((slab.one * 97.3) % 1) * PAVE.length) | 0]) : c;
      const rimed = edge < 0.2 && soft(gx + 33, gy + 33, 0.5, 9) > 0.6;
      if (tone === PAVE_JOINT) return lit(tone, 1, hue, glow, 60);
      return lit(rimed ? RIME : tone, (slab ? 0.8 : 0.96) * air * (slab && slab.gap < 0.12 ? 0.92 : 1), hue, glow, 84);
    }
    if (stone) return lit(ice(gx, gy, sx, sy, false), 0.92, hue, glow, 54);
    // 바위: 크게 갈라진 판과 그 위에 앉은 서리
    const { gap, one } = plates(gx, gy, 1.7);
    if (gap < 0.05) return lit(JOINT, 1, hue, glow, 60);
    const c = ROCK[(((one * 97.3) % 1) * ROCK.length) | 0];
    const lie = soft(gx + 60, gy + 60, 2.2, 21) * 0.66 + soft(gx + 60, gy + 60, 0.55, 33) * 0.34 + (gap < 0.16 ? 0.05 : 0) + (lip < 0.3 ? 0.12 : 0);
    const frost = (lie - 0.56) * 3.4 * (dirt ? 0 : 1);
    if (frost > dots(sx, sy)) return lit(FROST, frost > 0.9 ? 0.86 : 0.72, hue, glow, 70);
    return lit(c, (gap < 0.11 ? 1.2 : 1) * air * (dirt ? 0.84 : 1), hue, glow, 118);
  },
  lips: true,
  flow: shelfSide,
  bank: [0x6497b3, 0x386484, 0x2a4d6c],
  water: { shallow: 0x111c2a, mid: 0x0e1723, deep: 0x0b121d, foam: 0x5f7a90, foamWide: 0.03, ripple: 0x1e2c3d, fall: [0x386484, 0x2a4d6c, 0x4a7c9c, 0x1c3348] },
  cliff: {
    tuft: [0x93a9bd, 0x8299ae, 0xa3b8ca],
    vine: null,
    dirt: [0x2c394c, 0x334257, 0x283445],
    rock: [0x4a7c9c, 0x386484],
    crag: [0x2c394c, 0x334257, 0x283445, 0x202b3a],
    joint: 0x121a27,
    built: { kind: 'ashlar', colors: [0x3a4a60, 0x334257, 0x445670], joint: 0x161f2d, cap: 0xb4c6d4 },
  },
  stairs: [0x8b97a5, 0x808c9b, 0x96a2af],
  rim: [0x2c394c, 0x334257],
  sky: [],
};

/** 부러진 얼음 턱의 옆면 한 픽셀: 흰 서리 갓 밑으로 세로로 갈라진 얼음이 아래로 갈수록 깊고 어둡다. along: 변을 따라 잰 px, down: 윗변에서 내려온 px, thick: 옆면의 높이 */
export function shelfSide(along: number, down: number, thick: number) {
  // 흰 서리 갓은 드문드문 끊긴다.
  const rime = soft(along / 16 + 300, 7, 0.7, 11) > 0.52;
  if (down < 1) return rime ? 0xc3d3dd : 0x6d8394;
  if (down < (rime ? 3 : 2)) return rime ? 0x8fa6b6 : 0x566c7e;
  // 세로로 갈라진 면: 면마다 너비와 밝기가 다르다.
  const at = along + 4096;
  const block = Math.floor(at / 17);
  const cut = block * 17 + Math.floor(hash2(block, 3) * 11);
  const face = at < cut ? block - 1 : block;
  if (at === cut) return down < thick * 0.7 ? SIDE[1] : SIDE[0];
  const crack = Math.abs(((at * 0.7 + down * (hash2(face, 8) - 0.5) * 2.4) % 23) - 11) < 0.5 && hash2(face, 21) > 0.45;
  const tone = 1.1 + hash2(face, 11) * 1.7 - (down / Math.max(14, thick)) * 1.3 + (at - cut < 3 ? 0.8 : 0) + (crack ? 1.6 : 0);
  return SIDE[Math.max(0, Math.min(5, Math.round(tone)))];
}
