import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { soft } from './plainLook';

/**
 * 달밤의 흰 모래밭 겉모습(2026-12-28): 바람결이 난 뼈빛 모래와, 모래에 반쯤 묻힌 납작한 황토빛 돌판 길. 맵 밖은 비탈로 흘러내리는 모래다(Outland.dune, art/duneSea.ts).
 * 모래 한 점의 빛깔(sandAt)은 걷는 바닥과 맵 밖이 함께 쓰므로 경계가 보이지 않는다. 그림자는 땅에 누운 달그림자(art/moonShade.ts)다. hillLook.ts에서는 타입만 가져온다.
 */
/** 그늘 쪽의 푸른 모래와, 밝기가 같은 달빛 쪽의 금빛 모래 */
const SAND = [0x4d5274, 0x53587b, 0x595e81, 0x5f6486];
const GOLD = [0x69533a, 0x6f593e, 0x765e42, 0x7d6446];
const CREST = 0x9a9cae;
const GOLD_CREST = 0xbd9c66;
const LEE = 0x3a3d5e;
const SLAB = [0x73542f, 0x7a5a33, 0x6b4f30, 0x805f36];
const SLAB_DARK = 0x352f3c;
export const BLOCK = [0x6b5236, 0x735839, 0x624c34, 0x785d3d];
const JOINT = 0x23252f;
/** 달그림자가 덮은 자리의 밝기와 물드는 빛깔 */
const NIGHT = 0x1f2350;

const mul = (c: number, f: number) => (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const mix = (a: number, b: number, k: number) => {
  const at = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return at(16) | at(8) | at(0);
};
/** 그림자가 k(0~1)만큼 덮은 빛깔 */
export const shaded = (c: number, k: number) => (k > 0 ? mix(c, mix(mul(c, 0.46), NIGHT, 0.54), k) : c);

const rgb = [0, 0, 0];
/** 스민 불빛을 더한다 */
function lit(c: number, hue: readonly number[], glow: number, add: number) {
  if (glow <= 0) return c;
  const k = (Math.min(1, glow) / glow) * add;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

/** 바람결의 자리: 정수가 바뀌는 곳이 물마루다. 넓게 휘어 방향과 간격이 곳마다 다르다. */
const combAt = (gx: number, gy: number) => combFrom(gx, gy, soft(gx + 80, gy + 80, 13, 5), soft(gx + 60, gy + 60, 3.4, 17));
/** 넓은 무늬와 잔무늬의 값을 이미 아는 자리(art/duneSea.ts가 줄마다 셈한다) */
export const combFrom = (gx: number, gy: number, wide: number, small: number) => gx * 0.62 - gy * 1.75 + wide * 15 + small * 2.2;
const rise = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 바람결이 또렷한 정도(0이면 매끈하다): 절반쯤은 매끈한 자리이고, 결이 난 자리에서도 줄이 굵어졌다 가늘어지며 끊긴다. */
const windAt = (gx: number, gy: number) => {
  const calm = soft(gx + 40, gy + 40, 5.6, 31);
  return calm <= 0.46 ? 0 : windFrom(calm, soft(gx + 40, gy + 40, 1.7, 37));
};
export const windFrom = (calm: number, torn: number) => rise(0.46, 0.62, calm) * (0.2 + 0.8 * rise(0.3, 0.66, torn));

/** 달빛이 드는 넓은 얼룩. 크면 금빛, 작으면 푸른빛 */
export const sunAt = (gx: number, gy: number) => sunFrom(soft(gx + 50, gy + 50, 6.5, 53));
export const sunFrom = (wide: number) => 0.25 + rise(0.2, 0.52, wide) * 0.75;

/** 모래 한 점. comb와 wind는 위의 두 값, h는 픽셀마다 다른 난수, sun은 달빛이 드는 정도(0~1) */
export function sandAt(comb: number, wind: number, sx: number, sy: number, h: number, sun: number) {
  const row = Math.floor(comb);
  const at = comb - row;
  const one = hash2(row + 512, 7);
  // 줄마다 굵기와 짙기가 다르고, 옅은 줄은 바람이 약한 데서 먼저 사라진다.
  const force = wind - one * 0.42;
  // 두 빛깔은 섞되 네 단으로 끊고 사이는 점으로 잇는다.
  const gold = Math.max(0, Math.min(1, Math.floor(sun * 4 + hash2(sy, sx >> 1)) / 4));
  if (force > 0.08) {
    const wide = 0.05 + force * 0.17;
    if (at < wide) return mix(mix(SAND[1], GOLD[1], gold * 0.5), LEE, Math.min(1, 0.4 + force * 0.9));
    if (at < wide * 1.9) return mix(mix(SAND[1], GOLD[1], gold), LEE, force * 0.4);
    if (at > 1 - wide * 0.8) return mix(mix(SAND[2], GOLD[2], gold), mix(CREST, GOLD_CREST, 0.35 + gold * 0.65), Math.min(1, force * 1.15));
  }
  if (h > 0.9972) return 0xa08c6c;
  if (h < 0.01) return mix(0x42486a, 0x584632, gold);
  const fine = hash2(sx >> 1, sy);
  const tone = Math.min(3, Math.floor((fine * 0.42 + wind * (1 - at) * 0.3 + (1 - wind) * 0.2 + 0.18) * 4));
  return mix(SAND[tone], GOLD[tone], gold);
}

/** 모래가 돌을 덮은 정도 */
const drift = (gx: number, gy: number) => soft(gx + 30, gy + 30, 2.1, 43) * 0.66 + soft(gx + 30, gy + 30, 0.6, 47) * 0.34;

/** 길의 돌판 한 점: 격자와 같은 각도의 크고 작은 판. 모래에 묻힌 자리는 -1 */
function paving(gx: number, gy: number, edge: number, h: number, missing: number) {
  const row = Math.floor(gy / 0.86);
  const inV = gy / 0.86 - row;
  const u = gx / 1.16 + hash2(row, 19) * 0.9;
  const col = Math.floor(u);
  const inU = u - col;
  const one = hash2(col + 251, row + 83);
  if (one < missing) return -1;
  // 판마다 가라앉은 만큼이 달라 네 변이 고르지 않게 덮인다.
  const sunk = 0.055 + ((one * 31.7) % 1) * 0.07;
  const rough = (hash2(Math.floor(gx * 7), Math.floor(gy * 7)) - 0.5) * 0.05;
  const rim = Math.min(inU * 1.16, (1 - inU) * 1.16, inV * 0.86, (1 - inV) * 0.86) - sunk - rough;
  if (rim < 0) return rim > -0.045 && (inU > 0.8 || inV > 0.8) ? SLAB_DARK : -1;
  if (drift(gx, gy) + (0.18 - Math.min(0.18, edge)) * 1.7 > 0.6 + ((one * 7.3) % 1) * 0.16) return -1;
  const c = SLAB[((one * 97.3) % 1 * SLAB.length) | 0];
  if (rim < 0.05) return mul(c, inU < 0.5 && inV < 0.5 ? 1.16 : 0.84);
  return hash2(Math.floor(gx * 11) + 5, Math.floor(gy * 11)) > 0.93 ? mul(c, 0.88) : h > 0.94 ? mul(c, 1.08) : c;
}

/** 둥근 마당의 돌판: 가운데 큰 돌 둘레로 고리마다 엇갈린다. */
function circle(dx: number, dy: number, r: number, h: number) {
  const reach = Math.hypot(dx, dy);
  const hub = 1.1;
  if (reach < hub) return reach > hub - 0.1 ? SLAB_DARK : mul(SLAB[1], h > 0.94 ? 1.08 : 1);
  const at = (reach - hub) / 0.98;
  const band = Math.floor(at);
  const inBand = at - band;
  const mid = hub + (band + 0.5) * 0.98;
  const many = Math.max(7, Math.round((mid * 6.2832) / 1.5));
  const turn = ((Math.atan2(dy, dx) / 6.2832 + 1) * many + band * 0.5) % many;
  const slot = Math.floor(turn);
  const inSlot = turn - slot;
  const one = hash2(slot + band * 37, band + 11);
  const gone = 0.08 + Math.max(0, (reach - r * 0.5) / r) * 0.5;
  if (one < gone) return -1;
  const wide = (mid * 6.2832) / many;
  const rim = Math.min(inBand * 0.98, (1 - inBand) * 0.98, inSlot * wide, (1 - inSlot) * wide) - 0.05 - ((one * 13.1) % 1) * 0.05;
  if (rim < 0) return rim > -0.035 ? SLAB_DARK : -1;
  const c = SLAB[((one * 57.3) % 1 * SLAB.length) | 0];
  return rim < 0.05 ? mul(c, 0.86) : h > 0.94 ? mul(c, 1.08) : c;
}

/** 턱의 옆면 한 픽셀: 쌓은 돌이고 군데군데 모래가 윗변을 넘어 흘러내린다 */
export function sandStep(along: number, down: number): number {
  const pour = soft(along / 16 + 90, 3, 1.4, 41) + (hash2(along >> 1, 7) - 0.5) * 0.16;
  if (pour > 0.58) return mul(GOLD[(hash2(along, down >> 3) * 3) | 0], down < 2 ? 1.2 : hash2(along, (down + (along & 3) * 3) >> 2) > 0.7 ? 1.02 : 0.84);
  if (down < 1) return 0xac905f;
  if (down < 3) return 0x967b50;
  if (pour > 0.545) return JOINT;
  const course = Math.floor((down - 3) / 10);
  const at = along + (course & 1) * 10 + 4096;
  if (at % 21 === 0 || (down - 3) % 10 === 9) return JOINT;
  return mul(BLOCK[(hash2(Math.floor(at / 21), course + 3) * 4) | 0], hash2(along >> 1, down) > 0.9 ? 0.78 : 0.88);
}

const NONE = [0, 0, 0];
export const dune: HillLook = {
  ground({ gx, gy, sx, sy, h, level, lip = 1, path, stone, dirt, sand, court, built, hue = NONE, glow = 0, cast = 0, rug = -1 }) {
    const base = (() => {
      if (built || (level > 0 && lip < 0.5)) {
        const c = paving(gx * 1.1, gy * 1.1, 9, h, 0);
        return c < 0 ? (drift(gx, gy) > 0.58 ? SAND[1] : SLAB_DARK) : lip < 0.08 ? mul(c, 1.26) : c;
      }
      if (court) {
        const reach = Math.hypot(gx - court.x, gy - court.y);
        const c = circle(gx - court.x, gy - court.y, court.r, h);
        if (c >= 0 && drift(gx, gy) + Math.max(0, reach - court.r + 1.4) * 0.2 < 0.66) return c;
      } else if (path > 0) {
        const c = paving(gx, gy, path * 0.3, h, 0.1);
        if (c >= 0) return c;
      } else if (stone && !sand) {
        const c = paving(gx * 0.92 + 0.4, gy * 0.92 + 0.3, 9, h, 0.24);
        if (c >= 0) return c;
      }
      const wind = sand || dirt ? 0 : windAt(gx, gy);
      // 매끈한 자리는 바람결의 자리를 쓰지 않는다.
      return sandAt(wind > 0 ? combAt(gx, gy) : 0, wind, sx, sy, h, sunAt(gx, gy));
    })();
    // dirt: 지붕 밑이라 달빛이 들지 않는 모래. 제 빛은 어둡고 불빛에만 밝다.
    if (rug >= 0) return lit(mul(rug, 0.6 + Math.min(1, glow) * 0.5), hue, glow, 34);
    const c = dirt ? mix(mul(base, rug === -2 ? 0.34 : 0.52), 0x4a2e20, 0.42) : shaded(base, cast);
    return lit(c, hue, glow, dirt ? 118 : 74);
  },
  lips: true,
  slab: true,
  melt: true,
  bank: [0x9c8a6c, 0x6b5f58, 0x484a66],
  water: { shallow: 0x3a4660, mid: 0x26304a, deep: 0x161d33, foam: 0x9aa2b4, foamWide: 0.04 },
  cliff: {
    tuft: SAND,
    vine: null,
    dirt: [0x7a6850, 0x72614b, 0x837056],
    rock: BLOCK,
    crag: BLOCK,
    joint: JOINT,
    side: sandStep,
  },
  stairs: [0x9a7c50, 0x8e7148, 0xa58659],
  rim: [0x69533a, 0x6f593e],
  sky: [],
};
