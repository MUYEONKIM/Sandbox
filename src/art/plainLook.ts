import type { HillLook } from './hillLook';
import { hash2 } from './pixels';

/**
 * 평원 맵의 겉모습(2026-12-27): 누런 올리브빛 풀밭, 바람에 눕는 금빛 키 큰 풀, 다져진 흙길, 바랜 회색 돌바닥과 둥근 돌마당, 흙 벼랑.
 * hillLook.ts에서는 타입만 가져온다(값을 가져오면 서로 물린다).
 */
const shade = (c: number, f: number) =>
  (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const pick = (colors: readonly number[], at: number) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(at * colors.length)))];
const frac = (v: number) => v - Math.floor(v);

/** 맵마다 다른 땅 빛깔: field 풀밭, gold 키 큰 풀(어두운 밑동에서 밝은 이삭까지), scrub 덤불 밑 풀, lush·dry 풀밭의 짙은·마른 얼룩, blade 풀 획, bloom 들꽃, stony 잔돌이 드러난 정도 */
interface Tones {
  field: readonly number[];
  gold: readonly number[];
  scrub: readonly number[];
  lush: readonly number[];
  dry: readonly number[];
  blade: number;
  bloom: readonly number[];
  stony: number;
}

const ROAD = [0xb8906a, 0xc09972, 0xb08862, 0xc7a17b];
const SLAB = [0xa9a89a, 0x9d9c90, 0xb4b2a3, 0x929287];
const SLAB_JOINT = 0x6d6c58;

/** 어긋나게 깐 돌판. 빠진 돌이면 -1 */
export function flag(gx: number, gy: number, h: number, missing: number, slab: readonly number[] = SLAB, joint = SLAB_JOINT) {
  const row = Math.floor(gy);
  const u = gx * 0.75 + (row & 1) * 0.5;
  const at = Math.floor(u);
  const one = hash2(at + 137, row + 71);
  if (one < missing) return -1;
  const inU = u - at;
  const inV = gy - row;
  if (inU < 0.05 || inV < 0.07) return joint;
  const c = slab[(((one * 97.3) % 1) * slab.length) | 0];
  return inV < 0.14 ? shade(c, 1.08) : inV > 0.94 ? shade(c, 0.88) : h > 0.95 ? shade(c, 0.9) : c;
}

/** 둥근 돌마당: 가운데 큰 돌 둘레로 판석이 고리로 돈다. 가장자리로 갈수록 돌이 빠져 풀이 올라온다. 빠진 자리는 -1 */
export function ring(dx: number, dy: number, r: number, h: number, slab: readonly number[] = SLAB, joint = SLAB_JOINT, hub = 0xbdbaa9) {
  const reach = Math.hypot(dx, dy);
  if (reach > r) return -1;
  if (reach < 0.95) return reach > 0.86 ? joint : shade(hub, h > 0.94 ? 0.93 : 1);
  const at = (reach - 0.95) / 0.94;
  const band = Math.floor(at);
  const inBand = at - band;
  const mid = 0.95 + (band + 0.5) * 0.94;
  const n = Math.max(7, Math.round((Math.PI * 2 * mid) / 1.25));
  const a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1 + hash2(band * 7 + 3, 77)) * n;
  const slot = Math.floor(a);
  const one = hash2((slot % n) * 3 + 11, band * 5 + 7);
  if (one < (reach / r - 0.45) * 0.42) return -1;
  const across = (Math.min(a - slot, slot + 1 - a) * (Math.PI * 2 * mid)) / n;
  if (across < 0.05 || inBand < 0.08) return joint;
  // 한 줄 걸러 조금 어두운 돌이라 둥근 무늬가 멀리서도 읽힌다.
  const c = shade(slab[(((one * 97.3) % 1) * slab.length) | 0], band % 2 ? 0.92 : 1.04);
  return inBand < 0.16 ? shade(c, 1.07) : h > 0.95 ? shade(c, 0.9) : c;
}

/** 매끄러운 얼룩 0~1 (한 덩이가 span칸쯤) */
export function soft(gx: number, gy: number, span: number, seed: number) {
  const x = gx / span + seed;
  const y = gy / span + seed;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = (x - i) * (x - i) * (3 - 2 * (x - i));
  const v = (y - j) * (y - j) * (3 - 2 * (y - j));
  return (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - v) + (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * v;
}

/** 풀밭에 굽는 잔풀 포기와 들꽃 한 픽셀. 11×8픽셀 칸마다 많아야 하나이고, 빈 자리는 -1 */
function sprig(sx: number, sy: number, lush: number, t: Tones) {
  const col = Math.floor(sx / 11);
  const row = Math.floor(sy / 8);
  const one = hash2(col + 211, row + 97);
  const flowers = lush > 0.6;
  if (one > (flowers ? 0.5 : 0.2)) return -1;
  const x = sx - col * 11 - 3 - Math.floor(hash2(col, row + 31) * 5);
  const y = sy - row * 8 - 3 - Math.floor(hash2(col + 17, row) * 2);
  if (flowers && one < 0.3) {
    // 들꽃: 두 픽셀 꽃잎과 그 밑의 줄기
    if (y === 0 && (x === 0 || x === 1)) return t.bloom[Math.floor(hash2(col + 5, row + 3) * t.bloom.length)];
    return x === 0 && (y === 1 || y === 2) ? shade(t.lush[0], 0.82) : -1;
  }
  // 잔풀: 밑동에서 세 갈래로 벌어진 짧은 잎
  if (y < 0 || y > 2 || (x !== 0 && Math.abs(x) !== 2 - y)) return -1;
  return y === 2 ? shade(t.lush[0], 0.8) : shade(t.blade, y ? 0.92 : 1.04);
}

/** 물가의 자갈과 젖은 흙 한 픽셀 */
function pebble(sx: number, sy: number, wet: number) {
  // 5×3픽셀 칸마다 귀퉁이가 둥근 돌 하나이거나 젖은 흙이다.
  const row = Math.floor(sy / 3);
  const at = sx + Math.floor(hash2(row, 19) * 5);
  const col = Math.floor(at / 5);
  const one = hash2(col + 61, row + 41);
  const x = at - col * 5;
  const y = sy - row * 3;
  const size = one > 0.62 ? 4 : one > 0.36 ? 3 : 0;
  if (x >= size || (y === 0 && (x === 0 || x === size - 1))) return shade(hash2(sx >> 1, sy + 3) > 0.6 ? 0x937b52 : 0x86704a, wet < 0.1 ? 0.84 : 1);
  const c = one > 0.86 ? 0xbdb7a1 : one > 0.7 ? 0xa39c87 : one > 0.5 ? 0x948c77 : 0xaca48c;
  return shade(c, (y === 0 ? 1.06 : y === 2 ? 0.82 : 0.96) * (wet < 0.1 ? 0.88 : 1));
}

const look = (t: Tones, rim: readonly number[]): HillLook => ({
  ground({ gx, gy, sx, sy, h, level, near, foot, path, wide, fine, stone, grass, gravel, dirt, sand, court, land, out }) {
    if (court) {
      const c = ring(gx - court.x, gy - court.y, court.r, h);
      if (c >= 0) return c;
    }
    if (stone) {
      const c = flag(gx, gy, h, 0.16);
      if (c >= 0) return c;
    }
    // 물가: 둘레의 땅 비율로 자갈 띠를 두르고 띠 끝은 풀이 덮는다. 칸 모서리를 따라 꺾이지 않는다.
    if (land === undefined ? near < 0.3 : level === 0 && land < 0.85) {
      const strand = land === undefined ? 1 : 0.52 + soft(gx, gy, 1.6, 5) * 0.26;
      const share = land ?? 0;
      if (share < strand) return share > strand - 0.07 && h > 0.45 ? shade(t.lush[Math.floor(h * 9) % t.lush.length], 0.94) : pebble(sx, sy, 1);
    }
    if (path > 0) {
      // 다져진 흙길: 가장자리는 풀이 파고들고, 가운데에는 잔돌이 드문드문하다.
      if (path > 0.24 || h < 0.25 + path * 3) {
        if (hash2(sx >> 1, sy) > 0.992) return 0xd9c3a0;
        const row = Math.floor(sy / 4);
        return hash2((sx + row * 5) >> 3, row) > 0.84 && sy % 4 < 1 ? 0xa37c57 : pick(ROAD, fine * 0.5 + hash2(sx >> 1, sy) * 0.5);
      }
    }
    if (dirt) return h > 0.97 ? 0xd9c3a0 : pick(ROAD, fine * 0.6 + h * 0.4);
    if (foot < 0.22) return h > 0.8 ? 0xb3a279 : 0x7f7440;
    const lit = 0.95 + level * 0.035;
    if (grass) {
      // 키 큰 풀: 바람결을 따라 눕는 밝은 띠와 짧은 세로 획
      const gust = frac(gx * 0.17 - gy * 0.11 + wide * 0.9);
      const blade = hash2((sx + (sy >> 1)) >> 1, sy >> 2);
      return shade(pick(t.gold, blade * 0.55 + fine * 0.2 + (gust < 0.22 ? 0.3 : gust > 0.7 ? -0.08 : 0.08)), lit);
    }
    if (gravel) return h > 0.985 ? t.blade : shade(pick(t.scrub, fine * 0.65 + h * 0.35), lit);
    if (sand && hash2(sx >> 1, sy >> 1) > 0.86) return h > 0.8 ? 0xf4e9a8 : 0xf7f5ea;
    // 풀밭: 짙은 풀과 마른 풀의 얼룩이 섞이고, 얼룩마다 잔풀과 들꽃이 선다. 길가 한 걸음은 고르게 둔다.
    const open = path < -0.3 ? 1 : 0;
    const lush = soft(gx, gy, 5.5, 13) * 0.7 + soft(gx, gy, 1.7, 29) * 0.3;
    if (open && !out) {
      const c = sprig(sx, sy, lush, t);
      if (c >= 0) return shade(c, lit);
      if (hash2(sx >> 1, sy) < t.stony * (1 - lush)) return h > 0.5 ? 0xb3ab94 : 0x8f8875;
    }
    const stroke = hash2((sx + (sy >> 1)) >> 1, sy >> 2);
    if (stroke > (wide > 0.6 ? 0.9 : 0.965)) return shade(t.blade, out ? lit * 0.94 : lit);
    if (stroke < 0.02) return shade(t.lush[0], lit * 0.92);
    // 얼룩의 경계는 픽셀을 흩어 섞는다.
    const edge = lush + (h - 0.5) * 0.09;
    const tones = open && edge > 0.58 ? t.lush : open && edge < 0.38 ? t.dry : t.field;
    return shade(pick(tones, fine * 0.55 + wide * 0.45 + (h - 0.5) * 0.14), lit);
  },
  bank: [0x9d9681, 0x86704a, 0x7a6643],
  water: { shallow: 0x8fc7c4, mid: 0x5b9fb0, deep: 0x3f7b95, foam: 0xe6f3ee, foamWide: 0.06,
    // 물 칸의 가장자리에도 같은 자갈을 깔아 물과 땅의 경계가 매끈하게 이어진다.
    bed: (p) => {
      if (p.land === undefined) return p.c;
      const strand = p.land - 0.2 - (soft(p.gx, p.gy, 1.4, 47) - 0.5) * 0.09;
      if (strand > 0) {
        p.dry = true;
        return pebble(p.sx, p.sy, strand > 0.05 ? 1 : 0);
      }
      if (strand > -0.03) return 0xe6f3ee;
      return strand > -0.1 && hash2(p.sx >> 1, p.sy + 9) > 0.8 ? shade(p.c, 0.88) : p.c;
    },
  },
  cliff: {
    tuft: [t.field[2], t.field[0], t.blade],
    vine: null,
    dirt: [0x9a7a52, 0x8c6d48, 0xa7875d],
    rock: [0xa39c86, 0x8f8975],
    broken: true,
    crag: [0x9b9582, 0x8e8876, 0xa8a28e, 0x827c6b],
    joint: 0x5b523f,
  },
  stairs: [0xb1afa0, 0xa4a294, 0xbdbbab],
  rim,
  softShore: true,
  openSea: 'river',
  stoneBridge: { slab: [0xaeac9e, 0xa09e91, 0xbab8a9, 0x959488], gap: 0x6d6c58, rim: 0x5b594b, side: [0x8b897b, 0x767467], blocks: true },
});

/** 들판: 저녁 빛이 든 호박빛 풀 */
export const plainDusk = look({
  field: [0x8c7443, 0x967d48, 0xa1874e, 0xac9155],
  gold: [0x9c6a32, 0xb27c3e, 0xc6914b, 0xd8a85f, 0xeac384],
  scrub: [0x6c5f3c, 0x776942, 0x625637, 0x82734a],
  lush: [0x7d7042, 0x877947, 0x91824c],
  dry: [0xac8c54, 0xb7965b, 0xc1a064],
  blade: 0xcf9f55,
  bloom: [0xf0dcc0, 0xe0a070, 0xb88fb0],
  stony: 0.004,
}, [0x967d48, 0x84703f]);
/** 풀길: 밝은 금빛 풀 */
export const plainGold = look({
  field: [0xaa9c48, 0xb4a64d, 0xbfb054, 0xcabb5d],
  gold: [0xb8903a, 0xcca346, 0xdeb85a, 0xecce76, 0xf7e39e],
  scrub: [0x7f7c40, 0x8a8746, 0x74713a, 0x95914d],
  lush: [0x969442, 0xa09e48, 0xaaa84f],
  dry: [0xc9ad54, 0xd3b75c, 0xdcc267],
  blade: 0xe2c862,
  bloom: [0xfbf6e4, 0xf6df70, 0xe9b04e],
  stony: 0.002,
}, [0xb4a64d, 0xa09443]);
/** 샛길: 짙은 풀빛 */
export const plainScrub = look({
  field: [0x6c7740, 0x758046, 0x7e894c, 0x889353],
  gold: [0x8f8238, 0xa39443, 0xb6a751, 0xc6b964, 0xd8cc84],
  scrub: [0x505c36, 0x59663b, 0x485331, 0x637042],
  lush: [0x5b6b3a, 0x64753f, 0x6d7e45],
  dry: [0x8a8a4c, 0x949352, 0x9d9c5a],
  blade: 0xa5a856,
  bloom: [0xf0efe2, 0xc7b2dc, 0xe4d77e],
  stony: 0.003,
}, [0x758046, 0x66713c]);
/** 언덕: 마른 바위 빛 */
export const plainRidge = look({
  field: [0x9a8f6e, 0xa39876, 0xada27f, 0xb7ac89],
  gold: [0xa08a5c, 0xb19b6b, 0xc2ad7c, 0xd1be90, 0xe2d2aa],
  scrub: [0x7a7358, 0x857d61, 0x6f684f, 0x90886a],
  lush: [0x8a8562, 0x938e69, 0x9d9771],
  dry: [0xb3a585, 0xbdb08f, 0xc7ba9a],
  blade: 0xcbbb8a,
  bloom: [0xf1ebdc, 0xd9c98e],
  stony: 0.03,
}, [0xa39876, 0x908564]);
