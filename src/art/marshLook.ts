import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, ring, soft } from './plainLook';

/**
 * 늪 맵의 겉모습(2026-12-27): 젖은 검은 흙과 이끼, 밟혀 바랜 길, 얕은 물과 깊은 검은 물, 물에 잠긴 돌바닥, 회색으로 삭은 널다리.
 * 땅은 어둡게, 길은 밝게 두어 밤에도 길이 먼저 보인다. hillLook.ts에서는 타입만 가져온다(plainLook.ts와 같음).
 */
const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const blend = (a: number, b: number, t: number) => {
  const at = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return at(16) | at(8) | at(0);
};
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];

/** 맵마다 다른 땅 빛깔: soil 젖은 흙, moss 이끼, sedge 잔풀, road 밟힌 길, slab 돌바닥, mossy 이끼가 덮는 문턱(낮을수록 넓음), 물빛 셋 */
interface Tones {
  soil: readonly number[];
  moss: readonly number[];
  sedge: number;
  road: readonly number[];
  slab: readonly number[];
  mossy: number;
  shallow: number;
  mid: number;
  deep: number;
}

const JOINT = 0x33392f;
const PUDDLE = [0x3f5450, 0x4a605b, 0x384b48];
const CAPS = [0xd9cfae, 0xc98f6a, 0xb9c7b4];
const WEED = [0x5c7a34, 0x6b8a3c, 0x4e6a30];

/** 땅에 굽는 잔풀 포기와 작은 버섯 한 픽셀. 빈 자리는 -1 */
function sprig(sx: number, sy: number, wet: number, t: Tones) {
  const col = Math.floor(sx / 12);
  const row = Math.floor(sy / 8);
  const one = hash2(col + 409, row + 53);
  if (one > (wet > 0.55 ? 0.42 : 0.16)) return -1;
  const x = sx - col * 12 - 3 - Math.floor(hash2(col, row + 31) * 6);
  const y = sy - row * 8 - 3 - Math.floor(hash2(col + 17, row) * 2);
  if (one < 0.035) {
    if (y === 0 && x >= 0 && x <= 2) return CAPS[Math.floor(hash2(col + 5, row + 3) * CAPS.length)];
    return x === 1 && (y === 1 || y === 2) ? 0xa39a80 : -1;
  }
  if (y < 0 || y > 2 || (x !== 0 && Math.abs(x) !== 2 - y)) return -1;
  return y === 2 ? shade(t.moss[0], 0.78) : shade(t.sedge, y ? 0.88 : 1.06);
}

/** 물 위의 연잎과 꽃 한 픽셀(grass 얼룩 안에서만). 빈 자리는 -1 */
function pad(sx: number, sy: number) {
  const row = Math.floor(sy / 9);
  const off = (row & 1) * 11;
  const col = Math.floor((sx + off) / 22);
  const one = hash2(col + 83, row + 211);
  if (one > 0.62) return -1;
  const cx = 7 + hash2(col, row + 7) * 8;
  const cy = 3.4 + hash2(col + 9, row) * 1.8;
  const r = 4 + hash2(col + 3, row + 3) * 3.2;
  const dx = (sx + off - col * 22 + 0.5 - cx) / r;
  const dy = ((sy - row * 9 + 0.5 - cy) * 2) / r;
  const d = Math.hypot(dx, dy);
  if (one < 0.1 && d < 0.5) return d < 0.2 ? 0xf0d58a : dy < 0 ? 0xf6f1e6 : 0xdccfc9;
  if (d > 1 || (dx > 0.1 && Math.abs(dy) < dx * 0.34)) return -1;
  return d > 0.78 ? (dy > 0 ? 0x2f4a26 : 0x7f9c4e) : hash2(sx >> 1, sy) > 0.8 ? 0x64833c : 0x56743a;
}

/** 물가의 젖은 진흙: 물에 가까울수록 검고, 드문드문 돌과 삭은 풀뿌리가 있다 */
function mud(sx: number, sy: number, wet: number) {
  const row = Math.floor(sy / 3);
  const at = sx + Math.floor(hash2(row, 19) * 5);
  const col = Math.floor(at / 5);
  const one = hash2(col + 61, row + 41);
  const x = at - col * 5;
  const y = sy - row * 3;
  if (one > 0.86 && x < 3 && !(y === 0 && x !== 1)) return shade(one > 0.93 ? 0x7b8272 : 0x656c5e, y === 2 ? 0.8 : 1);
  return shade(hash2(sx >> 1, sy + 3) > 0.7 ? 0x343428 : 0x2c2c23, 1 + wet * 0.35);
}

/** 불빛이 스민 땅: 세 단계로 끊어 가운데로 갈수록 밝고 누렇다 */
const warmed = (c: number, warm: number, h: number) => {
  const t = Math.min(3, Math.floor(warm * 3 + h * 0.9)) / 3;
  return t > 0 ? blend(shade(c, 1 + t * 0.26), 0xe39a48, t * 0.24) : c;
};

const bare = (t: Tones, rim: readonly number[], fen: boolean): HillLook => ({
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, dirt, gravel, court, land, out }) {
    if (court) {
      const c = ring(gx - court.x, gy - court.y, court.r, h, t.slab, JOINT, 0x959c86);
      if (c >= 0) return soft(gx, gy, 2.4, 91) > 0.7 && h > 0.35 ? blend(c, t.moss[1], 0.55) : c;
    }
    if (stone) {
      const c = flag(gx, gy, h, 0.2, t.slab, JOINT);
      if (c >= 0) return soft(gx, gy, 1.8, 77) > 0.64 && h > 0.3 ? blend(c, t.moss[1], 0.5) : c;
    }
    if (land === undefined ? near < 0.3 : level === 0 && land < 0.85) {
      const strand = land === undefined ? 1 : 0.5 + soft(gx, gy, 1.6, 5) * 0.28;
      const share = land ?? 0;
      if (share < strand && path < 0.1) return mud(sx, sy, Math.max(0, share - 0.3));
    }
    if (path > 0) {
      // 밟혀 바랜 길: 가장자리는 이끼가 파고들고, 반쯤 묻힌 널 조각과 잔돌이 섞인다.
      if (fen && path > 0.12) {
        const c = flag(gx * 1.3, gy * 1.3, h, 0.3, t.road, 0x4a4d3e);
        if (c >= 0) return c;
      }
      if (path > 0.2 || h < 0.3 + path * 3) {
        const row = Math.floor(sy / 5);
        const at = sx + row * 7;
        if (hash2(at >> 4, row + 5) > 0.86 && sy % 5 < 2 && at % 16 < 11) return sy % 5 ? 0x6b5c45 : 0xa8977a;
        if (hash2(sx >> 1, sy) > 0.988) return 0xb9ae94;
        return pick(t.road, fine * 0.5 + hash2(sx >> 1, sy) * 0.5);
      }
    }
    if (dirt) return pick(t.road, fine * 0.6 + h * 0.4);
    if (foot < 0.22) return h > 0.8 ? 0x5a5f50 : 0x26281f;
    const lit = (0.96 + level * 0.07) * (out ? 0.86 : 1);
    const damp = soft(gx, gy, 4.6, 13) * 0.66 + soft(gx, gy, 1.5, 29) * 0.34;
    const open = path < -0.25;
    if (open && !out) {
      const c = sprig(sx, sy, damp, t);
      if (c >= 0) return shade(c, lit);
    }
    // 고인 물: 얕게 비치는 웅덩이(걸을 수 있다). 토질 gravel을 적은 자리는 비운다
    const pool = level === 0 && open && !gravel ? soft(gx, gy, 1.9, 61) : 0;
    if (pool > 0.8) return pool < 0.825 ? 0x262a24 : hash2(sx >> 2, sy) > 0.93 ? 0x7f958c : pick(PUDDLE, hash2(sx >> 2, sy >> 1));
    const edge = damp + (h - 0.5) * 0.12;
    if (edge > t.mossy) {
      const blade = hash2((sx + (sy >> 1)) >> 1, sy >> 2);
      if (blade > 0.95) return shade(t.sedge, lit * 0.9);
      return shade(pick(t.moss, fine * 0.5 + (edge - t.mossy) * 1.2 + (h - 0.5) * 0.2), lit);
    }
    if (hash2(sx >> 1, sy) > 0.99) return 0x77796a;
    return shade(pick(t.soil, fine * 0.5 + wide * 0.45 + (h - 0.5) * 0.2), lit);
  },
  bank: [0x3e3d30, 0x2f2f25, 0x26271f],
  water: {
    shallow: t.shallow,
    mid: t.mid,
    deep: t.deep,
    foam: blend(t.shallow, 0x9fb3a2, 0.4),
    foamWide: 0.03,
    ripple: blend(t.mid, 0xb7ccc0, 0.42),
    bed: (p) => {
      const share = p.land ?? 0;
      // gravel을 적은 못은 진흙이 물을 덜 덮는다.
      const strand = share - (p.gravel ? 0.43 : 0.24) - (soft(p.gx, p.gy, 1.4, 47) - 0.5) * 0.1;
      if (strand > 0) {
        p.dry = true;
        return mud(p.sx, p.sy, 0);
      }
      // 잠긴 돌바닥: 물빛을 덮어쓴 판석
      if (p.stone > 0.2) {
        const s = flag(p.gx, p.gy, p.h, 0.24, t.slab, JOINT);
        if (s >= 0) return blend(s, p.c, 0.62);
      }
      if (p.grass > 0.15) {
        const leaf = pad(p.sx, p.sy);
        if (leaf >= 0) {
          p.dry = true;
          return leaf;
        }
        // 연잎 사이의 개구리밥
        if (p.grass > 0.5 && hash2(p.sx >> 1, p.sy) > 0.93) return WEED[Math.floor(p.h * WEED.length)];
      }
      // 등불이 비친 자리: 세로로 흔들리는 짧은 줄
      if (p.sand > 0 && hash2(p.sx >> 2, p.sy) < Math.min(0.5, p.sand * 0.34)) return blend(p.c, 0xf0b060, 0.5);
      if (p.warm && hash2(p.sx >> 2, p.sy) < p.warm * 0.6) return blend(p.c, 0xf0b060, 0.3 + p.warm * 0.35);
      return p.c;
    },
  },
  cliff: {
    tuft: [t.moss[2], t.moss[0], t.sedge],
    vine: [t.moss[0], shade(t.moss[0], 0.8), t.moss[2]],
    dirt: fen ? t.slab : [0x4a4435, 0x3e392c, 0x564f3d],
    rock: [0x6c7263, 0x5b6154],
    ...(fen ? { masonry: true as const } : { broken: true as const }),
    crag: [0x646a5c, 0x565c50, 0x707667, 0x4b5146],
    joint: 0x23261f,
  },
  stairs: [0x8a907c, 0x7c826f, 0x979d88],
  rim,
  softShore: true,
  openSea: true,
  plank: { boards: [0x8f8168, 0x847660, 0x9a8c72, 0x7b6e59], gap: 0x3b3328, rim: 0x2c261e, side: [0x5d5240, 0x4c4334], leg: 0x2f281f },
  ...(fen && { stoneBridge: { slab: [0x8d937f, 0x80866f, 0x99a08b, 0x757b67], gap: 0x3a4035, rim: 0x2c3029, side: [0x646a5a, 0x535949], blocks: true as const } }),
});

const look = (t: Tones, rim: readonly number[], fen = false): HillLook => {
  const plain = bare(t, rim, fen);
  return { ...plain, ground: (p) => (p.warm ? warmed(plain.ground(p), p.warm, p.h) : plain.ground(p)) };
};

const SLAB = [0x767d6c, 0x6b7262, 0x828978, 0x626959];

/** 어귀: 마른 흙이 많이 남은 갈빛 */
export const marshGate = look({
  soil: [0x3a3528, 0x433d2e, 0x4b4433, 0x534b38],
  moss: [0x435030, 0x4d5c36, 0x58683d, 0x647545],
  sedge: 0x8b9454,
  road: [0x94835f, 0x9d8c67, 0x8a7a58, 0xa6956f],
  slab: SLAB,
  mossy: 0.5,
  shallow: 0x46605a,
  mid: 0x27413f,
  deep: 0x142a2d,
}, [0x4d5c36, 0x38432a]);
/** 섬길: 이끼가 짙은 초록 */
export const marshIsle = look({
  soil: [0x30362a, 0x383f30, 0x414837, 0x4a513e],
  moss: [0x3d5636, 0x47633d, 0x527046, 0x5f7e50],
  sedge: 0x86a062,
  road: [0x8d8464, 0x978e6d, 0x827a5c, 0xa19875],
  slab: SLAB,
  mossy: 0.4,
  shallow: 0x416a66,
  mid: 0x21484a,
  deep: 0x112e35,
}, [0x47633d, 0x33472d]);
/** 나루의 고요한 물. 물가의 진흙과 얕은 바닥만 남기고 먼 물에는 가는 가로결을 띄운다. */
export const ferry: HillLook = {
  ...marshIsle,
  water: {
    shallow: 0x244344, mid: 0x102c37, deep: 0x091e2d, foam: 0x35595a, foamWide: 0.02, ripple: 0x173340,
    bed(p) {
      const bank = marshIsle.water.bed!(p);
      if (p.dry) return bank;
      p.dry = true;
      const streak = hash2((p.sx + Math.floor(hash2(p.sy, 5) * 15)) >> 4, p.sy);
      if (streak > 0.974 && p.h > 0.24) return blend(bank, 0x9dc9cb, (streak - 0.974) * 12);
      return shade(bank, 0.94 + soft(p.sx, p.sy * 6, 39, 27) * 0.17);
    },
  },
};
/** 웅덩이: 푸른 기가 도는 검은 흙과 잿빛 이끼 */
export const marshPool = look({
  soil: [0x31323a, 0x3a3b43, 0x43444b, 0x4c4d53],
  moss: [0x44504a, 0x4e5b53, 0x59675d, 0x667569],
  sedge: 0x8b9a86,
  road: [0x8c8478, 0x968e81, 0x81796e, 0xa0988b],
  slab: [0x74787a, 0x696d70, 0x808486, 0x5f6366],
  mossy: 0.54,
  shallow: 0x3b4d58,
  mid: 0x1d2c37,
  deep: 0x0c161f,
}, [0x4e5b53, 0x363f3a]);
/** 신전: 물때 낀 돌과 청록 이끼 */
export const marshFen = look({
  soil: [0x303a36, 0x39443f, 0x424e48, 0x4b5851],
  moss: [0x3c5a4c, 0x466756, 0x527562, 0x5f8470],
  sedge: 0x84a68c,
  road: [0x8f9580, 0x848a75, 0x9aa08b, 0x7a806c],
  slab: [0x7f8874, 0x737c69, 0x8b9480, 0x68715f],
  mossy: 0.46,
  shallow: 0x3f6a68,
  mid: 0x1f4549,
  deep: 0x0f2a32,
}, [0x466756, 0x33493e], true);
