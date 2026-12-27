import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, ring, soft } from './plainLook';

/**
 * 숲 맵의 겉모습(2026-12-27): 짙은 이끼와 검은 부엽토, 낙엽이 떨어진 밝은 흙길, 달빛을 받은 빈터의 풀과 흰 꽃, 땅 위로 솟은 굵은 뿌리.
 * 땅은 어둡게, 길은 밝게 두어 밤에도 길이 먼저 보인다. hillLook.ts에서는 타입만 가져온다(plainLook.ts와 같음).
 */
const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const blend = (a: number, b: number, t: number) => {
  const at = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return at(16) | at(8) | at(0);
};
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];

/** 맵마다 다른 땅 빛깔: loam 부엽토, moss 이끼, blade 풀 획, glade 빈터의 풀, road 흙길, fall 낙엽, strewn 길 밖에 낙엽이 깔린 정도(0~1), mossy 이끼가 덮는 문턱(낮을수록 넓음) */
interface Tones {
  loam: readonly number[];
  moss: readonly number[];
  blade: number;
  glade: readonly number[];
  road: readonly number[];
  fall: readonly number[];
  strewn: number;
  mossy: number;
}

const BARK = [0x4a4038, 0x564a40, 0x403832, 0x61544a];
const SLAB = [0x7c8078, 0x71756e, 0x888c83, 0x676b65];
const JOINT = 0x30332f;
const PETAL = [0xf2f3ea, 0xe6ebf2, 0xf6f0dc];

/** 땅에 굽는 풀 포기와 흰 꽃 한 픽셀. 빈 자리는 -1 */
function sprig(sx: number, sy: number, lush: number, open: boolean, t: Tones) {
  const col = Math.floor(sx / 11);
  const row = Math.floor(sy / 8);
  const one = hash2(col + 331, row + 87);
  if (one > (open ? 0.62 : lush > 0.55 ? 0.34 : 0.14)) return -1;
  const x = sx - col * 11 - 3 - Math.floor(hash2(col, row + 31) * 5);
  const y = sy - row * 8 - 3 - Math.floor(hash2(col + 17, row) * 2);
  if (one < (open ? 0.24 : 0.02)) {
    // 흰 꽃: 십자 꽃잎과 노란 가운데
    if (y === 0 && x === 1) return 0xe2c56a;
    if ((y === 0 && (x === 0 || x === 2)) || (x === 1 && (y === -1 || y === 1))) return PETAL[Math.floor(hash2(col + 5, row + 3) * PETAL.length)];
    return x === 1 && y === 2 ? shade(t.moss[0], 0.8) : -1;
  }
  if (y < 0 || y > 2 || (x !== 0 && Math.abs(x) !== 2 - y)) return -1;
  return y === 2 ? shade(t.moss[0], 0.75) : shade(open ? t.glade[t.glade.length - 1] : t.blade, y ? 0.9 : 1.05);
}

/** 떨어진 잎 한 픽셀: 두세 픽셀짜리 낙엽. share는 덮는 정도, 빈 자리는 -1 */
function leaf(sx: number, sy: number, share: number, fall: readonly number[]) {
  const row = Math.floor(sy / 3);
  const at = sx + Math.floor(hash2(row, 23) * 5);
  const col = Math.floor(at / 5);
  const one = hash2(col + 71, row + 113);
  if (one > share) return -1;
  const x = at - col * 5;
  const y = sy - row * 3;
  if (x > 2 || y > 1 || (y === 1 && x === (one * 997 % 1 > 0.5 ? 0 : 2))) return -1;
  return shade(fall[Math.floor(hash2(col + 3, row + 9) * fall.length)], y ? 0.84 : 1);
}

const look = (t: Tones, rim: readonly number[], crag: readonly number[]): HillLook => ({
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, dirt, built, court, out }) {
    if (built) {
      // 이끼 낀 둔덕: 이끼 사이로 둥글게 휘어 도는 뿌리가 드러난다.
      const bend = soft(gx, gy, 2.6, 41) * 9 + soft(gx, gy, 0.9, 43) * 1.1;
      const vein = Math.abs((bend % 1) - 0.5);
      if (vein < 0.13) return vein > 0.09 ? 0x25211c : shade(pick(BARK, vein * 9), vein < 0.04 ? 1.2 : 1);
      const c = sprig(sx, sy, 0.6, false, t);
      return c >= 0 ? c : shade(pick(t.moss, fine * 0.6 + wide * 0.3 + (h - 0.5) * 0.24 + 0.08), 1.1);
    }
    if (court) {
      const c = ring(gx - court.x, gy - court.y, court.r, h, SLAB, JOINT, 0x9b9f94);
      if (c >= 0) {
        const f = leaf(sx, sy, 0.16 + soft(gx, gy, 2.2, 91) * 0.3, t.fall);
        return f >= 0 ? f : soft(gx, gy, 2.4, 19) > 0.72 && h > 0.35 ? blend(c, t.moss[1], 0.5) : c;
      }
    }
    if (stone) {
      const c = flag(gx, gy, h, 0.3, SLAB, JOINT);
      if (c >= 0) return soft(gx, gy, 1.8, 77) > 0.6 && h > 0.3 ? blend(c, t.moss[1], 0.5) : c;
    }
    if (near < 0.34) return h > 0.86 ? 0x6d7469 : shade(pick(t.loam, h), 0.82);
    if (path > 0 || dirt) {
      // 밝은 흙길: 가장자리는 이끼가 파고들고 잎이 흩어져 있다.
      const inside = dirt ? 0.4 : path;
      if (inside > 0.2 || h < 0.35 + inside * 3) {
        const f = leaf(sx, sy, inside < 0.35 ? 0.4 : 0.2, t.fall);
        if (f >= 0) return f;
        if (hash2(sx >> 1, sy) > 0.987) return shade(t.road[0], 1.16);
        return shade(pick(t.road, fine * 0.55 + hash2(sx >> 1, sy) * 0.45), inside < 0.22 ? 0.88 : 1);
      }
    }
    if (foot < 0.24) return h > 0.84 ? 0x4b5148 : shade(t.loam[0], 0.7);
    const lit = (0.94 + level * 0.09) * (out ? 0.8 : 1);
    const damp = soft(gx, gy, 5.2, 13) * 0.66 + soft(gx, gy, 1.7, 29) * 0.34;
    const clear = path < -0.2;
    if (clear && !out) {
      const c = sprig(sx, sy, damp, grass, t);
      if (c >= 0) return shade(c, lit);
    }
    const litter = leaf(sx, sy, t.strewn * (0.25 + soft(gx, gy, 3.1, 57) * 0.95) * (grass ? 0.35 : 1), t.fall);
    if (litter >= 0 && clear) return shade(litter, lit * 0.94);
    if (grass) return shade(pick(t.glade, fine * 0.55 + wide * 0.35 + (h - 0.5) * 0.24 + 0.05), lit);
    const edge = damp + (h - 0.5) * 0.14;
    if (edge > t.mossy) {
      if (hash2((sx + (sy >> 1)) >> 1, sy >> 2) > 0.95) return shade(t.blade, lit * 0.86);
      return shade(pick(t.moss, fine * 0.5 + (edge - t.mossy) * 1.2 + (h - 0.5) * 0.2), lit);
    }
    if (hash2(sx >> 1, sy) > 0.991) return 0x5c6157;
    return shade(pick(t.loam, fine * 0.5 + wide * 0.45 + (h - 0.5) * 0.2), lit);
  },
  bank: [0x322e28, 0x28251f, 0x1f1d19],
  water: { shallow: 0x3d6c78, mid: 0x234a5c, deep: 0x142f42, foam: 0x8fb6bd, foamWide: 0.05, ripple: 0xa9cddb },
  cliff: {
    tuft: [t.moss[2], t.moss[0], t.blade],
    vine: [t.moss[0], shade(t.moss[0], 0.78), t.moss[2]],
    dirt: [0x3d352c, 0x332d26, 0x483f35],
    rock: [0x5e625a, 0x4f534c],
    broken: true,
    crag,
    joint: 0x1f211d,
  },
  stairs: [0x868a80, 0x787c73, 0x94988d],
  rim,
});

const CRAG = [0x565a52, 0x4a4e47, 0x62665d, 0x3f433d];

/** 어귀: 이끼가 짙은 초록 */
export const forestGate = look({
  loam: [0x252a1f, 0x2c3224, 0x333a2a, 0x3b4230],
  moss: [0x2b4527, 0x34522d, 0x3e6034, 0x4a703d],
  blade: 0x78a052,
  glade: [0x3c6233, 0x467039, 0x528042, 0x62924c],
  road: [0x8a8474, 0x958f7f, 0x807a6b, 0xa09a89],
  fall: [0xb9803c, 0xc99a4a, 0x9a6433, 0x8a8a44],
  strewn: 0.16,
  mossy: 0.4,
}, [0x34522d, 0x243a22], CRAG);
/** 빈터: 달빛에 젖은 푸른 초록 */
export const forestGlade = look({
  loam: [0x1f2826, 0x26302d, 0x2d3834, 0x35413c],
  moss: [0x234239, 0x2b4f43, 0x345d4d, 0x3f6d59],
  blade: 0x7fb492,
  glade: [0x4c8f6c, 0x5a9f7a, 0x6bb08a, 0x85c49e],
  road: [0x858a80, 0x90958a, 0x7b8077, 0x9ca196],
  fall: [0x8f9a5a, 0xb09a58, 0x7a8450, 0x9c7a48],
  strewn: 0.1,
  mossy: 0.36,
}, [0x2b4f43, 0x1f3a33], CRAG);
/** 골짜기: 누런 이끼와 마른 흙 */
export const forestThorn = look({
  loam: [0x2c2a20, 0x343126, 0x3c382c, 0x454034],
  moss: [0x3a4426, 0x454f2c, 0x515c33, 0x5f6b3c],
  blade: 0x93994f,
  glade: [0x4b5a31, 0x576738, 0x647540, 0x74864b],
  road: [0x91857a, 0x9c9084, 0x867b70, 0xa89c8f],
  fall: [0xa56a38, 0xb98848, 0x85522c, 0x8a7a3c],
  strewn: 0.2,
  mossy: 0.5,
}, [0x454f2c, 0x30371f], [0x645c50, 0x585146, 0x70685b, 0x4b453b]);
/** 고목의 뜰: 불씨 빛깔의 낙엽이 땅을 덮는다 */
export const forestOld = look({
  loam: [0x33241c, 0x3d2b20, 0x483225, 0x533a2a],
  moss: [0x5a3320, 0x6b3b22, 0x7c4526, 0x8d512b],
  blade: 0xc9803a,
  glade: [0x4a4a2a, 0x565632, 0x63633a, 0x727244],
  road: [0x968c85, 0xa19790, 0x8b817b, 0xada39b],
  fall: [0xd9622a, 0xe88a35, 0xb9461f, 0xf0a94a],
  strewn: 0.62,
  mossy: 0.3,
}, [0x6b3b22, 0x43271a], [0x5c5450, 0x504945, 0x69605b, 0x443e3b]);
