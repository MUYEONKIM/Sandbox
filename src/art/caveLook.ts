import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { soft } from './plainLook';

/**
 * 옛 벽화가 남은 석회 동굴의 겉모습(2026-12-28): 물에 닳아 반들거리는 먹갈색 석회 바닥, 크림색의 둥근 디딤돌 길, 물이 굳으며 남긴 가는 테.
 * 바닥의 둘레는 칸을 따라 꺾이지 않고 촛농처럼 둥글게 흘러내린다(flow, 둘레의 층은 stillCave.ts가 그린다). hillLook.ts에서는 타입만 가져온다.
 */
const FLOOR = [0x5c4431, 0x664c37, 0x70543c, 0x7a5d43];
const PAVE = [0xae8b62, 0xb99669, 0xa28058, 0xc1a074];
const PEBBLE = [0x6b5644, 0x7d6751, 0x5b4838, 0x8b745b, 0x746050];
const SEAM = 0x6a523d;

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 불빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

/** 둥근 디딤돌: 흩어진 점에서 가장 가까운 둘을 찾아 그 사이가 좁으면 이음매다. */
const near = { gap: 0, one: 0 };
function stones(gx: number, gy: number, wide: number) {
  const x = gx / wide + 40;
  const y = gy / wide + 40;
  const i = Math.floor(x);
  const j = Math.floor(y);
  let a = 9;
  let b = 9;
  for (let n = -1; n <= 1; n++) {
    for (let m = -1; m <= 1; m++) {
      const px = i + m + 0.18 + hash2(i + m + 11, j + n + 5) * 0.64;
      const py = j + n + 0.18 + hash2(i + m + 71, j + n + 35) * 0.64;
      const d = Math.hypot(px - x, py - y);
      if (d < a) {
        b = a;
        a = d;
        near.one = hash2(i + m + 3, j + n + 91);
      } else if (d < b) b = d;
    }
  }
  near.gap = (b - a) * wide;
  return near;
}

const NONE = [0, 0, 0];
export const cave: HillLook = {
  ground({ gx, gy, sx, sy, level, path, dirt, court, stone, gravel, hue = NONE, glow = 0 }) {
    // 넓은 얼룩과 물이 굳은 결. 픽셀마다 튀지 않게 묶는다.
    const wide = soft(gx + 40, gy + 40, 2.6, 17);
    const fine = soft(gx + 40, gy + 40, 0.55, 29);
    const air = (0.96 + level * 0.05) * (0.94 + fine * 0.12) * (hash2(sx >> 1, sy) > 0.94 ? 0.95 : 1);
    // 반들거리는 물기: 비스듬히 누운 옅은 빛
    const sheen = soft(gx - gy + 80, (gx + gy) * 0.4 + 80, 0.8, 41) > 0.7 ? 1.07 : 1;
    const on = court ? Math.max(path, court.r - Math.hypot(gx - court.x, gy - court.y) + (soft(gx + 20, gy + 20, 1.1, 51) - 0.6) * 0.8) : path;
    const edge = on + (soft(gx + 9, gy + 9, 0.8, 63) - 0.5) * 0.5;
    if (edge > 0) {
      const { gap, one } = stones(gx, gy, court && path <= 0 ? 1.35 : 1.05);
      if (gap < 0.06) return lit(SEAM, 1, hue, glow, 70);
      // 길의 가장자리에서는 돌이 드문드문 빠진다.
      if (edge > 0.18 || one > 0.4) {
        const c = PAVE[(one * 97.3 % 1 * PAVE.length) | 0];
        return lit(c, (gap < 0.13 ? 0.88 : gap > 0.42 ? 1.04 : 1) * air * sheen * (court && path <= 0 ? 0.86 : 0.95), hue, glow, 74);
      }
    }
    // 강가의 둥근 자갈
    if (gravel) {
      const { gap, one } = stones(gx, gy, 0.42);
      if (gap < 0.05) return lit(0x43301f, 1, hue, glow, 60);
      return lit(PEBBLE[(one * 97.3 % 1 * PEBBLE.length) | 0], (gap < 0.1 ? 0.86 : gap > 0.22 ? 1.1 : 1) * air, hue, glow, 84);
    }
    const c = FLOOR[Math.max(0, Math.min(3, Math.floor((wide * 0.75 + fine * 0.25) * 4.4 - 0.2)))];
    // 물이 고였다 마르며 남긴 가는 테: 얼룩의 높이가 같은 자리를 따라 돈다.
    const rim = (soft(gx + 60, gy + 60, 2.1, 77) * 7) % 1;
    const mark = rim < 0.05 ? 1.2 : rim < 0.12 ? 0.86 : 1;
    return lit(c, mark * air * sheen * (dirt ? 0.8 : 1) * (stone ? 1.12 : 1), hue, glow, 92);
  },
  flow: true,
  bank: [0x8d745a, 0x6b5441, 0x4b3829],
  water: { shallow: 0x140e0a, mid: 0x0f0a07, deep: 0x0b0705, foam: 0x5a4430, foamWide: 0.03, ripple: 0x2a1e15, fall: [0x3b2c20, 0x2a1f16, 0x4a3828, 0x1d150f] },
  cliff: {
    tuft: [0x9d8465, 0x8d745a, 0xab9272],
    vine: null,
    dirt: [0x6b5441, 0x5f4a39, 0x755d48],
    rock: [0x8d745a, 0x7b644d],
    crag: [0x6b5441, 0x5f4a39, 0x755d48, 0x523f30],
    joint: 0x33251a,
    built: { kind: 'ashlar', colors: [0x8d745a, 0x7b644d, 0x9d8465], joint: 0x33251a, cap: 0xc4aa85 },
  },
  stairs: [0x9d8465, 0x8d745a, 0xab9272],
  rim: [0x5a4535, 0x634d3b],
  sky: [],
};

const mul = (c: number, f: number) => (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const DRAPE = [0x4b3829, 0x5f4a39, 0x755d48, 0x8d745a, 0xa58b6a];
/** 흘러내려 굳은 석회의 옆면 한 픽셀. along: 변을 따라 잰 px, down: 윗변에서 내려온 px, thick: 옆면의 높이 */
export function flowSide(along: number, down: number, thick: number) {
  if (down < 2) return down ? 0xb79d79 : 0xc9af8a;
  // 촛농 줄기: 줄기마다 너비와 길이가 다르고 줄기 사이가 어둡다.
  const bend = Math.sin(down * 0.16 + Math.floor(along / 23)) * 1.2;
  const at = along + 4096 + bend;
  const fold = 0.5 + 0.5 * Math.sin(at * 0.72 + Math.sin(at * 0.19) * 2.4);
  // 중간에 한 번 불룩하게 겹친다.
  const lap = Math.abs(down - thick * 0.55 - Math.sin(at * 0.24) * 2);
  const tone = fold * 3.1 + (down < 6 ? 1 : 0) + (lap < 1 ? 1.2 : lap < 2.4 ? -0.9 : 0) - (down / thick) * 0.9;
  return mul(DRAPE[Math.max(0, Math.min(4, Math.round(tone)))], thick - down <= 2 ? 0.66 : 1);
}
