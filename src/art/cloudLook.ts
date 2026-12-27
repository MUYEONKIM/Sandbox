import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, ring, soft } from './plainLook';

/**
 * 구름 위 정원의 겉모습(2026-12-28): 닳은 흰 대리석 길과 광장, 먹빛 초록 잔디, 섬 밑의 바위와 뿌리. 맵 밖은 먹구름 바다다(Outland.gale).
 * 땅은 어둡고 대리석만 밝아 밤에도 길이 먼저 보인다. 불빛은 HillMap.hues로 바닥에 스민다. hillLook.ts에서는 타입만 가져온다(plainLook.ts와 같음).
 */
const MARBLE = [0x8f97a9, 0x9aa2b3, 0x858da0, 0xa5adbc];
const WORN = [0x5f687b, 0x687184, 0x576073, 0x707a8d];
const JOINT = 0x3a4354;
const MOSS_JOINT = 0x27383a;
const LAWN = [0x1b2c2e, 0x203334, 0x182729, 0x253a39];
const LEAF = [0x35504a, 0x2b4340, 0x40604f];
const SOIL = [0x2a2c36, 0x31333e, 0x23252e];
const PETAL = [0xd9dde6, 0xb9c1cf, 0xe8eaee];

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 불빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

/** 대리석 결: 비스듬히 흐르는 가는 금. 0 없음, 1 옅은 결, 2 갈라진 금 */
function vein(gx: number, gy: number) {
  const bend = soft(gx + 60, gy + 60, 1.7, 21) * 1.5 + soft(gx + 60, gy + 60, 0.6, 33) * 0.35;
  const at = Math.abs((((gx * 0.5 + gy * 0.31 + bend) % 1) + 1) % 1 - 0.5);
  if (at < 0.011 && soft(gx + 30, gy + 30, 2.3, 5) > 0.55) return 2;
  return at < 0.05 ? 1 : 0;
}

/** 바닥에 떨어진 흰 꽃잎 한 픽셀(9 × 6픽셀 칸마다 많아야 한 장). 없으면 -1 */
function petal(sx: number, sy: number, much: number) {
  const col = Math.floor(sx / 9);
  const row = Math.floor(sy / 6);
  if (hash2(col + 401, row + 63) > much) return -1;
  const x = sx - col * 9 - 2 - Math.floor(hash2(col, row + 19) * 5);
  const y = sy - row * 6 - 2 - Math.floor(hash2(col + 7, row) * 3);
  return y === 0 && (x === 0 || x === 1) ? PETAL[(hash2(col + 3, row + 8) * 3) | 0] : -1;
}

const NONE = [0, 0, 0];
export const cloud: HillLook = {
  ground({ gx, gy, sx, sy, h, level, near, foot, lip = 1, path, wide, fine, stone, grass, dirt, built, court, hue = NONE, glow = 0 }) {
    const air = 0.94 + level * 0.05;
    const slab = (c: number, f: number) => {
      const line = vein(gx, gy);
      return lit(c, f * (line === 2 ? 0.66 : line === 1 ? 0.93 : 1) * (0.94 + wide * 0.12), hue, glow, 92);
    };
    if (built) {
      const c = flag(gx * 1.1, gy * 1.1, h, 0, MARBLE, JOINT);
      return c === JOINT ? lit(c, 1, hue, glow, 40) : slab(c, 0.94 * air);
    }
    if (court) {
      const c = ring(gx - court.x, gy - court.y, court.r, h, MARBLE, JOINT, 0xb2b9c6);
      if (c >= 0) return c === JOINT ? lit(c, 1, hue, glow, 40) : slab(c, 1.02);
    }
    if (path > 0) {
      // 닳은 대리석 길: 가운데는 매끈하고 밝고, 가장자리는 돌이 빠져 잔디가 올라온다.
      const c = flag(gx * 0.92, gy * 0.92, h, path < 0.2 ? 0.34 : 0.02, MARBLE, path < 0.45 ? MOSS_JOINT : JOINT);
      if (c === JOINT || c === MOSS_JOINT) return lit(c, 1, hue, glow, 40);
      if (c >= 0) return slab(c, path < 0.12 ? 0.86 : 1);
      // 다리 위와 섬 끝에서는 돌이 빠지지 않는다.
      if (near < 0.6) return slab(MARBLE[2], 0.92);
    }
    if (stone) {
      const c = flag(gx * 0.8 + 0.4, gy * 0.8 + 0.3, h, 0.07, WORN, MOSS_JOINT);
      if (c === MOSS_JOINT) return lit(c, 1, hue, glow, 40);
      if (c >= 0) return slab(c, air);
    }
    if (near < 0.2) return lit(h > 0.6 ? 0x7d879a : 0x5b6577, 1, hue, glow, 60);
    if (foot < 0.24) return lit(h > 0.84 ? 0x7d879a : SOIL[(h * 3) | 0], 1, hue, glow, 60);
    if (dirt) return lit(SOIL[(hash2(sx >> 1, sy) * 3) | 0], 1 + wide * 0.2, hue, glow, 80);
    const white = petal(sx, sy, grass ? 0.3 : 0.035);
    if (white >= 0) return lit(white, 0.86, hue, glow, 30);
    // 잔디: 세로로 두세 픽셀 선 잎. 섬 끝의 잎은 구름빛을 받아 조금 밝다.
    const edge = lip < 0.34 ? 1.5 : 1;
    const blade = hash2(sx, Math.floor((sy + (sx & 3)) / 4));
    if (blade > (grass ? 0.84 : 0.92)) return lit(LEAF[(hash2(sx >> 1, sy >> 2) * 3) | 0], ((sy & 3) === 3 ? 0.72 : 1) * edge * air, hue, glow, 70);
    const c = LAWN[Math.min(3, Math.floor((fine * 0.55 + wide * 0.35 + h * 0.1) * 4))];
    return lit(c, (blade < 0.1 ? 0.8 : 1) * (lip < 0.34 ? 1.2 : 1) * air, hue, glow, 62);
  },
  lips: true,
  bank: [0x8a93a6, 0x626c80, 0x444d60],
  water: { shallow: 0x1c2b40, mid: 0x142034, deep: 0x0f1929, foam: 0x8393b3, foamWide: 0.05, ripple: 0x3a4d6e, fall: [0x5f7398, 0x465a80, 0x7d90b4, 0x35466a] },
  cliff: {
    tuft: [0x3d5a4f, 0x2b4340, 0x203334],
    vine: [0x2b4340, 0x20332f, 0x3a5548],
    dirt: [0x33343f, 0x2b2c36, 0x3b3c48],
    rock: [0x5a6375, 0x485062],
    broken: true,
    crag: [0x485164, 0x3b4356, 0x566074, 0x2f3647],
    joint: 0x181d29,
    built: { kind: 'ashlar', colors: [0x7f889b, 0x737c90, 0x8a93a5], joint: 0x3a4354, cap: 0xb2b9c6 },
  },
  stairs: [0x9aa2b3, 0x858da0, 0xa9b1bf],
  rim: [0x1b2c2e, 0x203334],
  archBridge: { deck: [0x8f97a9, 0x9aa2b3, 0x858da0], stone: [0x9595b3, 0x757993, 0x535769], joint: JOINT, cap: 0xc3cbe8, garden: 0x141622 },
  stoneBridge: { slab: [0x8f97a9, 0x9aa2b3, 0x858da0], gap: 0x3a4354, rim: 0xb2b9c6, side: [0x737c90, 0x5f687b, 0x4b5366], blocks: true },
  sky: [],
};
