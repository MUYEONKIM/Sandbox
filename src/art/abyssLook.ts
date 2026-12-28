import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, soft } from './plainLook';

/**
 * 가라앉은 도시의 겉모습(2026-12-28): 고운 회녹색 모래와, 모래에 반쯤 묻힌 깨진 모자이크 길(바랜 산호빛, 상아빛, 청록 조각의 물결과 물고기). 맵 밖은 아래로 꺼지는 골짜기다(Outland.deep).
 * 모자이크는 칸의 격자와 같은 각도로 눕고, 물결은 x 방향으로 흐른다. 'sand' 얼룩을 깐 자리만 y 방향으로 흐른다. hillLook.ts에서는 타입만 가져온다.
 */
export const SAND = [0x36493f, 0x3c5045, 0x324339, 0x42574a];
const RIPPLE = 0x2b3b34;
const IVORY = 0x98a28b;
const PALE = 0xacb397;
const TEAL = 0x2f6865;
const DEEP_TEAL = 0x275558;
const DARK = 0x1f3f41;
const CORAL = 0xa0614c;
export const STONE = [0x6c7a6a, 0x627061, 0x778573, 0x586657];
const JOINT = 0x26332e;
const GROUT = 0x46564b;
const SHELL = [0xc3c4ab, 0xb08474, 0x8fa898];
/** 한 칸에 놓이는 조각의 수 */
const BITS = 8;

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 불빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

/** 물고기 한 마리: 가운데가 (0, 0)이고 +a를 보는 모습. 길이는 두 칸 남짓. 몸 밖이면 -1 */
function fish(a: number, b: number) {
  const wide = 0.46 * Math.sqrt(Math.max(0, 1 - ((a - 0.18) / 1) ** 2));
  const off = Math.abs(b);
  if (off < wide) {
    if (Math.abs(a - 0.8) < 0.1 && b < 0.02 && b > -0.17) return DARK;
    if (off > wide - 0.14) return DARK;
    if (Math.abs(a - 0.46) < 0.07) return PALE;
    return b > 0.1 ? PALE : CORAL;
  }
  const fan = 0.08 + (-0.66 - a) * 0.75;
  if (a < -0.66 && a > -1.24 && off < fan) return off > fan - 0.13 || a < -1.12 ? DARK : CORAL;
  return -1;
}

/** 물결 띠와 그 사이를 헤엄치는 물고기. a는 물결이 흐르는 쪽, b는 길의 가운데에서 잰 너비 */
function waves(a: number, b: number) {
  const bend = b + 0.3 * Math.sin(a * 1.5);
  const row = Math.floor((bend + 1.375) / 2.75);
  const at = bend - row * 2.75;
  const col = Math.floor(a / 4.2 + (row & 1) * 0.5);
  if (hash2(col + 61, row + 23) > 0.25) {
    const c = fish(a - (col + 0.5 - (row & 1) * 0.5) * 4.2, b - row * 2.75 + 0.12);
    if (c >= 0) return c;
  }
  const off = Math.abs(at);
  return off < 0.62 ? IVORY : off < 0.74 ? DARK : off < 1.02 ? TEAL : off < 1.14 ? PALE : DEEP_TEAL;
}

/** 둥근 마당: 가운데 조개꽃, 도는 물고기, 물결 고리, 테두리 */
function rosette(dx: number, dy: number, reach: number, r: number) {
  const turn = Math.atan2(dy, dx);
  if (reach > r - 0.14) return DARK;
  if (reach > r - 0.42) return PALE;
  if (reach > r - 0.54) return DARK;
  // 물결 고리: 한쪽으로 말리는 물마루
  const n = Math.max(6, Math.round(r * 2.3));
  const phase = ((((turn / 6.2832) * n) % 1) + 1) % 1;
  const crest = r - 1.36 + 0.5 * phase ** 1.6;
  if (reach > crest) return PALE;
  if (reach > crest - 0.13) return DARK;
  if (reach > r - 1.56) return TEAL;
  if (reach > r - 1.7) return DARK;
  const hub = Math.min(1.35, r * 0.3);
  if (reach < hub + 0.24) {
    if (reach > hub + 0.1) return DARK;
    const petal = hub * (0.62 + 0.38 * Math.abs(Math.cos(turn * 4)));
    return reach < 0.24 ? CORAL : reach < 0.36 ? DARK : reach < petal - 0.13 ? (Math.abs(Math.sin(turn * 4)) < 0.18 ? CORAL : PALE) : reach < petal ? DARK : TEAL;
  }
  const mid = (hub + 0.24 + r - 1.7) / 2;
  if (r - 1.94 - hub > 0.96) {
    const many = Math.max(3, Math.floor((mid * 6.2832) / 2.7));
    const slot = ((((turn / 6.2832) * many + 0.5) % 1) + 1) % 1;
    const c = fish(((slot - 0.5) * mid * 6.2832) / many, reach - mid);
    if (c >= 0) return c;
  }
  // 큰 마당은 상아빛 고리 하나 대신 물빛 띠를 번갈아 두어 눈부시지 않게 한다.
  if (r > 6) {
    const off = Math.abs(reach - mid);
    return off < 0.72 ? IVORY : off < 0.86 ? DARK : off < 1.5 ? DEEP_TEAL : off < 1.62 ? PALE : TEAL;
  }
  return IVORY;
}

/** 모래가 덮은 정도(0.5쯤에서 덮인다) */
const drift = (gx: number, gy: number) => soft(gx + 40, gy + 40, 1.9, 13) * 0.62 + soft(gx + 40, gy + 40, 0.55, 29) * 0.38;

const NONE = [0, 0, 0];
export const abyss: HillLook = {
  ground({ gx, gy, sx, sy, h, level, lip = 1, path, wide, fine, stone, dirt, sand, court, built, hue = NONE, glow = 0 }) {
    const air = 0.95 + level * 0.06;
    const heap = drift(gx, gy);
    // 가장자리에는 모래 밑의 돌 턱이 드러난다. 모래가 두꺼운 자리에서는 턱을 넘어 흘러내린다.
    const bare = lip < 0.1 + (0.62 - heap) * 0.9;
    if (built || (bare && lip < 0.5)) {
      const c = flag(gx * 1.02, gy * 1.02, h, 0, STONE, JOINT);
      const rim = lip < 0.07 ? 1.42 : lip < 0.14 ? 1.14 : 1;
      const worn = 0.92 + fine * 0.14;
      if (heap > 0.7 && !built) return lit(SAND[1], air, hue, glow, 90);
      return c === JOINT ? lit(c, 1, hue, glow, 50) : lit(c, (built ? 1.12 : 0.92) * worn * air * rim, hue, glow, 96);
    }
    // 모자이크: 조각 하나는 한 빛깔이고, 모래에 덮이는 것도 조각째다.
    const way = court ? 1 : path;
    if (way > -0.25) {
      const u = gx * BITS;
      const v = gy * BITS;
      const cx = (Math.floor(u) + 0.5) / BITS;
      const cy = (Math.floor(v) + 0.5) / BITS;
      // 길 가장자리에서 들어온 만큼으로는 어느 쪽 가장자리인지 알 수 없어, 두 칸 남짓한 되풀이로 이어 붙는다.
      const across = sand ? cx : cy;
      const one = hash2(Math.floor(u) + 311, Math.floor(v) + 97);
      const reach = court ? Math.hypot(cx - court.x, cy - court.y) : 0;
      const cover = drift(cx, cy) + (one - 0.5) * 0.12;
      const edge = court ? (court.r - reach) * 0.16 : path * 0.34;
      const line = 0.49 + Math.min(0.2, edge);
      if (cover < line && (court ? reach < court.r : true)) {
        const c = court ? rosette(cx - court.x, cy - court.y, reach, court.r) : sand ? waves(cy, across) : waves(cx, across);
        const gap = u - Math.floor(u) < 0.22 || v - Math.floor(v) < 0.22;
        if (one > 0.972) return lit(GROUT, 0.86 * air, hue, glow, 80);
        const f = (gap ? 0.86 : 1) * (0.9 + ((one * 53.7) % 1) * 0.16) * air;
        // 모래와 맞닿은 조각에는 모래가 얇게 앉는다.
        const dusty = cover > line - 0.07 && h > 0.45;
        return lit(dusty ? SAND[2] : c, dusty ? 1.05 * air : f, hue, glow, 100);
      }
    }
    if (stone) {
      const c = flag(gx * 0.86 + 0.3, gy * 0.86 + 0.2, h, 0.22, STONE, JOINT);
      if (c >= 0 && heap < 0.56) return c === JOINT ? lit(c, 1, hue, glow, 50) : lit(c, 0.86 * air * (0.92 + fine * 0.14), hue, glow, 96);
    }
    const speck = hash2(sx >> 1, sy);
    if (speck > 0.9972) return lit(SHELL[(hash2(sy, sx >> 1) * 3) | 0], 0.8, hue, glow, 60);
    // 모래: 물살이 남긴 가는 물결 자국
    const comb = gx * 0.9 + gy * 1.7 + soft(gx + 20, gy + 20, 1.5, 7) * 2.4;
    const mark = comb * 1.5 - Math.floor(comb * 1.5);
    const calm = soft(gx + 70, gy + 70, 3, 3);
    if (mark < 0.13 && calm > 0.36) return lit(RIPPLE, 1.12 * air, hue, glow, 80);
    const tone = SAND[Math.min(3, Math.floor((wide * 0.5 + fine * 0.34 + h * 0.16) * 4))];
    return lit(tone, (mark < 0.26 && calm > 0.36 ? 1.1 : 1) * (dirt ? 0.8 : 1) * (lip < 0.12 ? 1.16 : 1) * air, hue, glow, 90);
  },
  lips: true,
  slab: true,
  bank: [0x6c7a6a, 0x4e5c50, 0x36453d],
  water: { shallow: 0x12333a, mid: 0x0a242b, deep: 0x061a21, foam: 0x4e7a74, foamWide: 0.03, ripple: 0x17404a, fall: [0x24504f, 0x1a3d40, 0x2e6360, 0x143034] },
  cliff: {
    tuft: [0x6c7a6a, 0x627061, 0x778573],
    vine: null,
    dirt: [0x3a4a41, 0x334239, 0x425348],
    rock: [0x55645a, 0x47564d],
    crag: [0x3f5047, 0x36463e, 0x495b50, 0x2f3d37],
    joint: 0x16221f,
    side: (along, down) => ledge(along, down),
  },
  stairs: [0x7a8875, 0x6c7a6a, 0x879480],
  rim: [0x36493f, 0x3c5045],
  sky: [],
};

/** 턱의 옆면 한 픽셀. down: 윗변에서 내려온 px. 쌓은 돌 두어 줄 밑은 거친 바위이고, 군데군데 모래가 윗변을 넘어 흘러내린다. */
export function ledge(along: number, down: number, built = true): number {
  const pour = soft(along / 16 + 90, 3, 1.5, 41) + (hash2(along >> 1, 7) - 0.5) * 0.14 - Math.max(0, down - 26) * 0.0016;
  if (pour > 0.63) return mul(SAND[(hash2(along, down >> 3) * 3) | 0], down < 2 ? 1.25 : hash2(along, (down + (along & 3) * 3) >> 2) > 0.7 ? 1.12 : 0.9);
  if (down < 1) return 0x93a08a;
  if (down < 3) return 0x6f7d6b;
  if (pour > 0.59) return 0x26332e;
  const deep = Math.max(0, down - 3);
  if (built && deep < 22) {
    const course = Math.floor(deep / 11);
    const at = along + (course & 1) * 11 + 4096;
    const one = hash2(Math.floor(at / 22), course + 3);
    if (at % 22 === 0 || deep % 11 === 10) return 0x18231f;
    return mul(STONE[(one * 4) | 0], (deep % 11 === 0 ? 0.86 : 0.7) * (hash2(along >> 1, down) > 0.9 ? 0.86 : 1));
  }
  // 바위: 비스듬한 켜와 세로 골
  const cut = along + Math.floor((deep + hash2(along >> 4, 9) * 18) / 13) * 7;
  const lump = hash2(cut >> 3, Math.floor((deep + (cut & 7)) / 9) + 31);
  if ((cut & 7) === 0 && lump > 0.4) return 0x1a2622;
  return mul([0x3f5047, 0x36463e, 0x495b50, 0x2f3d37][(lump * 4) | 0], hash2(along, down) > 0.92 ? 0.84 : 1);
}

function mul(c: number, f: number) {
  return (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
}
