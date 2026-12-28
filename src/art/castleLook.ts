import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { soft } from './plainLook';

/**
 * 옛 성 안의 겉모습(2026-12-28): 반들거리는 검은 나무 마루, 흑백 대리석, 흰 대리석, 부엌의 판석, 금실을 두른 와인빛 융단.
 * 칸마다의 바닥은 맵의 built가 정한다(FLOOR). 융단은 128에 테를 두를 변(북 1, 동 2, 남 4, 서 8)을 더한 값이고, 짠 깔개는 32에 테를 두를 변을 더한다. 융단의 안쪽으로 꺾인 귀퉁이는 64와 귀퉁이 번호(북서 0, 북동 1, 남동 2, 남서 3) × 16을 더한다.
 * 벽과 방의 둘레는 바깥 그림(stillHall.ts)이 그린다. hillLook.ts에서는 타입만 가져온다.
 */
export const FLOOR = { oak: 0, checker: 1, white: 2, flag: 3, cellar: 4, parquet: 5, wet: 6 } as const;
/** 바닥마다 비치는 정도 0~1(stillHall.ts의 비침) */
export const glossOf = (kind: number) => (kind >= 128 ? 0 : [0.62, 0.85, 1, 0.12, 0.08, 0.62, 1][kind] ?? 0);

const OAK = [0x35271f, 0x3d2d24, 0x463329, 0x4f3a2e, 0x402f26];
const PARQUET = [0x4a3327, 0x573c2d, 0x634634, 0x523828];
const BLACK = [0x2c2a30, 0x35323a, 0x26242a];
const PALE = [0x958c83, 0xa1988d, 0x8a8179];
/** 비에 젖은 판: 검은 대리석과 흰 결 */
const SLATE = [0x4b4e5b, 0x545866, 0x434653];
/** 거울처럼 닦인 푸른 잿빛 대리석 */
const WHITE = [0x525868, 0x5a6171, 0x4b5160];
const FLAG = [0x65503e, 0x705a46, 0x5b4737, 0x7a634d];
const CELLAR = [0x4a4240, 0x544b48, 0x413a39, 0x5d5350];
const WINE = 0x5e1a24;
const WINE_DARK = 0x42111a;
const WINE_LIGHT = 0x6d232c;
const GOLD = 0xb48d4a;
const GOLD_DIM = 0x8a6733;

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 불빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}
const pick = (list: readonly number[], v: number) => list[Math.floor(v * list.length) % list.length];
const frac = (v: number) => v - Math.floor(v);

/** 융단 한 점의 색. edge: 가까운 테까지(칸, 테가 없으면 9) */
function carpet(gx: number, gy: number, sx: number, sy: number, edge: number) {
  if (edge < 0.07) return 0x35101a;
  if (edge < 0.15) return WINE_DARK;
  if (edge < 0.23) return hash2(sx >> 1, sy) > 0.9 ? GOLD_DIM : GOLD;
  if (edge < 0.31) return WINE_DARK;
  if (edge < 0.36) return GOLD_DIM;
  // 칸마다 옅은 마름모 무늬가 하나씩 놓인다.
  const d = Math.abs(frac(gx) - 0.5) + Math.abs(frac(gy) - 0.5);
  const weave = (sx + sy) % 4 === 0 ? 1 : 0;
  if (d < 0.1) return 0x8f4a3a;
  if (d > 0.24 && d < 0.33) return WINE_LIGHT;
  return weave ? 0x571720 : WINE;
}

/** 흰 대리석의 잿빛 결 0~1 */
function vein(gx: number, gy: number, seed: number) {
  const v = Math.abs(soft(gx + 40, gy + 40, 1.7, seed) - 0.5 + (soft(gx + 40, gy + 40, 0.5, seed + 3) - 0.5) * 0.3);
  return v < 0.018 ? 1 : v < 0.045 ? 0.4 : 0;
}

const NONE = [0, 0, 0];
export const castle: HillLook = {
  ground({ gx, gy, sx, sy, court, built = 0, hue = NONE, glow = 0 }) {
    // 넓게 번지는 윤기. 픽셀마다 튀지 않게 묶는다.
    const wide = soft(gx + 40, gy + 40, 2.8, 17);
    const sheen = 0.93 + wide * 0.16;
    if (built >= 128) {
      const u = frac(gx);
      const v = frac(gy);
      let edge = 9;
      if (built & 1) edge = Math.min(edge, v);
      if (built & 2) edge = Math.min(edge, 1 - u);
      if (built & 4) edge = Math.min(edge, 1 - v);
      if (built & 8) edge = Math.min(edge, u);
      if (built & 64) {
        const corner = (built >> 4) & 3;
        edge = Math.min(edge, Math.max(corner === 0 || corner === 3 ? u : 1 - u, corner < 2 ? v : 1 - v));
      }
      return lit(carpet(gx, gy, sx, sy, edge), 1, hue, glow, 62);
    }
    if (built >= 32) {
      // 짠 깔개: 넓은 줄무늬와 양 끝의 술
      const u = frac(gx);
      const v = frac(gy);
      const end = Math.min(built & 8 ? u : 9, built & 2 ? 1 - u : 9);
      const side = Math.min(built & 1 ? v : 9, built & 4 ? 1 - v : 9);
      const c = side < 0.06 ? 0x2a1c14 : end < 0.12 ? ((sy + (sx >> 1)) & 1 ? 0xa8895f : 0x4a3626) : side < 0.16 ? 0x7a5a3c : [0x6b2a28, 0x8d6a45, 0x4f3426, 0x8d6a45, 0x6b2a28, 0x3f3a30][Math.floor(gx * 3) % 6];
      return lit(c, (sx + sy) % 3 === 0 ? 0.86 : 0.98, hue, glow, 62);
    }
    if (court) {
      // 무도회장의 둥근 바닥: 검은 테와 금줄을 두른 고리, 가운데의 열여섯 갈래 별
      const dx = gx - court.x;
      const dy = gy - court.y;
      const d = Math.hypot(dx, dy);
      const near = (r: number, w: number) => Math.abs(d - r) < w;
      if (near(court.r - 0.12, 0.12) || near(court.r - 1.3, 0.06) || near(court.r * 0.42, 0.06)) return lit(GOLD_DIM, sheen, hue, glow, 70);
      const turn = Math.atan2(dy, dx) / (Math.PI * 2) + 1;
      let dark: boolean;
      if (d > court.r - 1.3) dark = Math.floor(turn * Math.round(court.r * 5)) % 2 === 0;
      else if (d > court.r * 0.42) {
        const ring = Math.floor((d - court.r * 0.42) / 1.15);
        dark = Math.floor(turn * 24 + ring * 0.5) % 2 === 0;
      } else dark = Math.abs(frac(turn * 8) - 0.5) * 2 < 1 - d / (court.r * 0.42);
      const c = pick(dark ? BLACK : PALE, hash2(Math.floor(turn * 48) + 3, Math.floor(d) + 7));
      return lit(c, sheen * (vein(gx, gy, 31) ? 0.94 : 1), hue, glow, 66);
    }
    const x = Math.floor(gx);
    const y = Math.floor(gy);
    const u = frac(gx);
    const v = frac(gy);
    switch (built) {
      case FLOOR.checker:
      case FLOOR.wet: {
        if (u < 0.05 || v < 0.05) return lit(0x201d22, 1, hue, glow, 50);
        const dark = (x + y) % 2 === 0;
        const c = pick(dark ? BLACK : built === FLOOR.wet ? SLATE : PALE, hash2(x + 13, y + 29));
        const crack = built === FLOOR.wet && hash2(x + 5, y + 81) > 0.92 && Math.abs(u - v * 0.7 - 0.2 - soft(gx + 9, gy + 9, 0.3, 5) * 0.2) < 0.04;
        const line = vein(gx, gy, 31);
        if (built === FLOOR.wet) return lit(crack ? 0x1f1d24 : line === 1 ? 0x656a79 : c, sheen * (line && line < 1 ? 1.06 : 1), hue, glow, 66);
        return lit(c, sheen * (line && !dark ? 0.88 : 1), hue, glow, 66);
      }
      case FLOOR.white: {
        // 두 칸짜리 큰 판. 네 귀퉁이에 작은 검은 마름모가 박혀 있다.
        const p = frac(gx / 2) * 2;
        const q = frac(gy / 2) * 2;
        const c = Math.min(p, 2 - p) + Math.min(q, 2 - q);
        if (c < 0.36) return lit(0x1b1c23, sheen, hue, glow, 60);
        if (p < 0.05 || q < 0.05) return lit(0x3a3f4b, 1, hue, glow, 60);
        const tone = pick(WHITE, hash2(Math.floor(gx / 2) + 13, Math.floor(gy / 2) + 29));
        const mark = vein(gx + Math.floor(gx / 2) * 5, gy, 31);
        return lit(tone, sheen * (1 - mark * 0.14), hue, glow, 74);
      }
      case FLOOR.flag:
      case FLOOR.cellar: {
        // 줄마다 어긋난 큰 판석
        const row = Math.floor(gy / 1.1);
        const at = gx / 1.5 + hash2(row, 3) * 0.9;
        const col = Math.floor(at);
        const e = Math.min(frac(at) * 1.5, (1 - frac(at)) * 1.5, frac(gy / 1.1) * 1.1, (1 - frac(gy / 1.1)) * 1.1);
        const kitchen = built === FLOOR.flag;
        // 부엌은 불빛이 닿지 않는 구석이 갈색으로 가라앉는다.
        const dusk = kitchen ? 0.52 + 0.46 * Math.min(1, glow * 2.2) : 1;
        if (e < 0.045) return lit(kitchen ? 0x47382d : 0x2b2625, dusk, hue, glow, 56);
        const c = pick(kitchen ? FLAG : CELLAR, hash2(col + 11, row + 5));
        const worn = soft(gx + 40, gy + 40, 0.5, 29) > 0.68 ? 0.93 : 1;
        return lit(c, sheen * worn * dusk * (e < 0.11 ? 0.9 : 1), hue, glow, 78);
      }
      case FLOOR.parquet: {
        // 한 칸마다 널의 방향이 바뀌는 쪽마루
        const turn = (x + y) % 2 === 0;
        const w = (turn ? u : v) * 4;
        if (u < 0.05 || v < 0.05) return lit(0x2a1b15, 1, hue, glow, 56);
        if (frac(w) < 0.2) return lit(0x3a271e, 1, hue, glow, 60);
        return lit(pick(PARQUET, hash2(Math.floor(w) + x * 7, y * 5 + 2)), sheen, hue, glow, 80);
      }
      default: {
        // 긴 마루널: 맵의 동서로 달리고 이음매는 널마다 어긋난다.
        const board = Math.floor(gy / 0.4);
        const long = gx / 3.6 + hash2(board, 17);
        if (frac(gy / 0.4) < 0.16) return lit(0x261a16, 1, hue, glow, 56);
        if (frac(long) < 0.018) return lit(0x261a16, 1, hue, glow, 56);
        const c = pick(OAK, hash2(board + 9, Math.floor(long) + 31));
        const grain = hash2(Math.floor(gx * 3 + board * 5), board * 3 + Math.floor(frac(gy / 0.4) * 3)) > 0.82 ? 0.92 : 1;
        return lit(c, sheen * grain, hue, glow, 82);
      }
    }
  },
  flow: true,
  bank: [0x5a4134, 0x3d2c25, 0x261a16],
  water: { shallow: 0x0c090b, mid: 0x0c090b, deep: 0x0c090b, foam: 0x2a2024, foamWide: 0.03, ripple: 0x1a1418, fall: [0x1a1418, 0x120d10, 0x221a1e, 0x0c090b] },
  cliff: {
    tuft: [0x5a4134, 0x50392e, 0x63493a],
    vine: null,
    dirt: [0x3d2c25, 0x463229, 0x35261f],
    rock: [0x50392e, 0x463229],
    crag: [0x3d2c25, 0x463229, 0x35261f, 0x2c1f1a],
    joint: 0x1d1412,
    built: { kind: 'ashlar', colors: [0x50392e, 0x463229, 0x5a4134], joint: 0x1d1412, cap: 0x8a6733 },
  },
  stairs: [0x5a4134, 0x50392e, 0x63493a],
  rim: [0x3d2c25, 0x463229],
  sky: [],
};
