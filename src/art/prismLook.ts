import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, ring, soft } from './plainLook';

/**
 * 어두운 꽃밭의 겉모습(2026-12-27): 먹빛 풀밭과 검은 유리 바닥, 바랜 돌길, 거울 같은 못. 제 빛깔은 거의 없고 땅에 고인 빛깔(HillMap.hues)만 비친다.
 * 풀밭은 맵 밖 들판(nightField.ts)과 같은 빛깔이라 맵의 끝이 이어져 보인다.
 */
const GROUND = [0x172029, 0x1b2630, 0x151d27];
const EARTH = [0x24262c, 0x292a30, 0x1f2229];
const GLASS = [0x111924, 0x151e2b, 0x0e151f, 0x182332];
const PATH = [0x59626e, 0x525b67, 0x616a76, 0x4c5561];
const PATH_JOINT = 0x2a323c;
const COURT = [0x6d7682, 0x656e7a, 0x757e8a, 0x5e6773];

const out = [0, 0, 0];
/** 바탕빛 c를 f배 하고, 고인 빛깔을 add만큼 더한 뒤 흰빛을 white만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number, white = 0) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) out[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k + white);
  return (out[0] << 16) | (out[1] << 8) | out[2];
}

/** 바닥에 굽는 잔꽃 한 픽셀: 9×6픽셀 칸마다 많아야 한 송이. 0 없음, 1 줄기, 2 꽃잎, 3 꽃 가운데 */
function bloom(sx: number, sy: number, much: number) {
  const row = Math.floor(sy / 6);
  const u = sx + (row & 1) * 4;
  const col = Math.floor(u / 9);
  if (hash2(col + 311, row + 57) > much) return 0;
  const x = u - col * 9 - 2 - Math.floor(hash2(col, row + 13) * 5);
  const y = sy - row * 6 - 1 - Math.floor(hash2(col + 29, row) * 3);
  if (y === 0 && x === 0) return 3;
  if (y === 0 && Math.abs(x) === 1) return 2;
  if (x === 0 && y === -1) return hash2(col + 5, row + 91) > 0.4 ? 2 : 0;
  return x === 0 && y === 1 ? 1 : 0;
}

/** 돌길 한 픽셀. 빠진 돌이면 -1. 맵 밖 길(nightField.ts)도 이것을 쓴다. */
export const pathStone = (gx: number, gy: number, h: number) => flag(gx * 1.15, gy * 1.15, h, 0.1, PATH, PATH_JOINT);
export const PATH_EARTH = EARTH[0];

const NONE = [0, 0, 0];
export const prism: HillLook = {
  ground({ gx, gy, sx, sy, h, near, path, wide, stone, grass, dirt, court, hue = NONE, glow = 0 }) {
    if (court) {
      const c = ring(gx - court.x, gy - court.y, court.r, h, COURT, PATH_JOINT, 0x9aa3ae);
      if (c >= 0) return lit(c, 0.92, hue, glow, 74);
    }
    if (path > 0) {
      const c = pathStone(gx, gy, h);
      if (c >= 0) return lit(c, path < 0.12 ? 0.8 : 1, hue, glow, 52);
      return lit(EARTH[(hash2(sx >> 1, sy) * 3) | 0], 1.1, hue, glow, 44);
    }
    if (near < 0.22 && near < 1) return lit(h > 0.86 ? 0x4b5663 : EARTH[(hash2(sx >> 1, sy) * 3) | 0], 1, hue, glow, 70);
    if (stone) {
      // 검은 유리 바닥: 넓은 판마다 밝기가 조금 다르고, 비친 빛깔이 세로로 흐른다.
      const u = gx * 0.62 + soft(gx, gy, 5, 3) * 0.35;
      const v = gy * 0.62 + soft(gx, gy, 5, 8) * 0.35;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const edge = Math.min(u - i, v - j);
      const streak = 0.35 + 0.65 * soft(sx / 3 + 40, sy / 26 + 40, 1, 5);
      const one = hash2(i + 71, j + 23);
      if (edge < 0.035) return lit(0x2f3c4c, 1, hue, glow, 120);
      return lit(GLASS[(one * GLASS.length) | 0], 1, hue, glow, 40 + 90 * streak * streak * (0.6 + one * 0.6), edge < 0.08 ? 7 : 0);
    }
    if (dirt) return lit(EARTH[(hash2(sx >> 1, sy) * 3) | 0], h > 0.93 ? 1.35 : 0.95 + wide * 0.2, hue, glow, 66);
    // 풀밭과 꽃 융단: 빛깔이 짙은 자리일수록 잔꽃이 빽빽하다.
    const f = bloom(sx, sy, grass ? Math.min(0.9, glow * 1.15) : glow * 0.4);
    const back = grass ? 122 : 88;
    if (f === 3) return lit(0x1b2630, 1, hue, glow, 175, 62);
    if (f === 2) return lit(0x1b2630, 1, hue, glow, 200, 6);
    const base = GROUND[(hash2(sx >> 2, sy >> 1) * 3) | 0];
    if (f === 1) return lit(base, 0.7, hue, glow, back * 0.6);
    // 잔풀: 세로로 두세 픽셀 선 어두운 잎
    const blade = hash2(sx, Math.floor((sy + (sx & 3)) / 4));
    if (blade > 0.955) return lit(0x2a3a4a, (sy & 3) === 3 ? 0.7 : 1, hue, glow, back * 1.45);
    return lit(base, 0.88 + wide * 0.24 + (h - 0.5) * 0.08, hue, glow, back * (blade < 0.12 ? 0.6 : 0.92));
  },
  bank: [0x46515f, 0x2a323d, 0x1d242e],
  water: {
    shallow: 0x141d29,
    mid: 0x0d1520,
    deep: 0x0a111a,
    foam: 0x71809a,
    foamWide: 0.045,
    ripple: 0x33445a,
    bed({ sx, sy, c, at, hue = NONE, glow = 0 }) {
      // 비친 나무 빛: 세로로 길게 늘어지고 잔결에 가로로 끊긴다.
      const s = soft(sx / 5 + 20, sy / 34 + 20, 1, 9);
      const cut = hash2(Math.floor(sx / 9) + 3, sy >> 1) < 0.2 ? 0.55 : 1;
      return lit(c, 1, hue, glow, (30 + 185 * s * s) * cut * Math.min(1, 0.5 + at));
    },
  },
  cliff: {
    tuft: [0x2a3a4a, 0x1f2b38],
    vine: null,
    dirt: [0x2f3a48, 0x27313d, 0x1f2832],
    rock: [0x435062, 0x364252],
    broken: true,
    crag: [0x3c4959, 0x303c4a, 0x26303c, 0x1d2630],
    joint: 0x131a23,
  },
  stairs: [0x717b88, 0x5d6673, 0x474f5b],
  rim: [0x1b2630, 0x172029],
};
