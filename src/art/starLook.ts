import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, soft } from './plainLook';

/**
 * 별 바다 위 천문대의 겉모습(2026-12-28): 검푸른 슬레이트 바닥판, 조금 밝은 청회색 돌길, 길을 따라 이음매에 박힌 가는 은빛 줄. 맵 밖은 잔잔한 검은 물이다(Outland.still).
 * 돌은 모두 칸의 격자에 맞고 길의 가장자리도 곧다(slab). hillLook.ts에서는 타입만 가져온다.
 */
const SLATE = [0x27303f, 0x2b3545, 0x242c3a, 0x2f394a];
const PAVE = [0x4a586f, 0x536179, 0x445168, 0x5a6981];
const JOINT = 0x161c28;
const PAVE_JOINT = 0x2b3547;
const SILVER = 0xb9c9de;
const BRASS = 0x6d6547;

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 불빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

/** 둥근 마당의 돌: 고리마다 부채꼴로 깐 판석. 이음매면 -1 */
function round(dx: number, dy: number, reach: number) {
  if (reach < 0.8) return PAVE[1];
  const at = (reach - 0.8) / 1.1;
  const band = Math.floor(at);
  const mid = 0.8 + (band + 0.5) * 1.1;
  const n = Math.max(8, Math.round((Math.PI * 2 * mid) / 1.7 / 4) * 4);
  const a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) * n + (band & 1) * 0.5;
  const slot = Math.floor(a);
  if (at - band < 0.05 || (Math.min(a - slot, slot + 1 - a) * Math.PI * 2 * mid) / n < 0.035) return -1;
  return PAVE[(hash2((slot % n) * 3 + 11, band * 5 + 7) * PAVE.length) | 0];
}

const NONE = [0, 0, 0];
export const star: HillLook = {
  ground({ gx, gy, sx, sy, h, level, lip = 1, path, wide, stone, dirt, court, built, hue = NONE, glow = 0 }) {
    // 잔 얼룩: 닳은 돌의 옅은 결. 픽셀마다 튀지 않게 두세 픽셀씩 묶는다.
    const worn = 0.95 + soft(gx + 40, gy + 40, 0.9, 17) * 0.1 + (hash2(sx >> 1, sy) > 0.93 ? 0.04 : 0);
    const air = (0.96 + level * 0.05) * worn;
    // 바닥판의 가장자리에는 별빛이 얇게 앉는다.
    const edge = lip < 0.07 ? 1.55 : lip < 0.16 ? 1.12 : 1;
    if (court && !built) {
      const dx = gx - court.x;
      const dy = gy - court.y;
      const reach = Math.hypot(dx, dy);
      for (const at of [court.r - 0.22, court.r * 0.56]) {
        const off = Math.abs(reach - at);
        if (off < 0.036) return lit(SILVER, 0.94, hue, glow, 40);
        if (off < 0.09) return lit(PAVE_JOINT, 1, hue, glow, 40);
      }
      // 톱니 바닥(dirt 얼룩을 깐 마당): 바깥 고리에 놋쇠 톱니가 맞물려 박혀 있다.
      if (dirt && reach > court.r - 0.95 && reach < court.r - 0.3) {
        const teeth = Math.round(court.r * 6);
        const turn = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) * teeth) % 1;
        if (reach < court.r - 0.72 || turn < 0.5) return lit(Math.abs(reach - court.r + 0.72) < 0.05 ? 0x2c2a20 : BRASS, (turn < 0.08 ? 1.3 : 0.82) * worn, hue, glow, 80);
      }
      const c = round(dx, dy, reach);
      return c < 0 ? lit(PAVE_JOINT, 1, hue, glow, 60) : lit(c, air * edge * (reach < court.r * 0.56 ? 1.04 : 0.95), hue, glow, 104);
    }
    if (path > 0) {
      // 길 양쪽 이음매의 은빛 줄: 길을 따라 끊기지 않고 이어진다.
      // 길까지의 거리는 1/8칸마다 잰 값이라 줄의 너비도 그 한 눈이다.
      if (path > 0.1 && path < 0.2) return lit(SILVER, 0.9, hue, glow, 40);
      if (path > 0.2 && path < 0.3) return lit(PAVE_JOINT, 1, hue, glow, 40);
      if (path < 0.1) return lit(PAVE[2], 0.86 * air * edge, hue, glow, 90);
      const c = flag(gx * 0.98, gy * 0.98, h, 0, PAVE, PAVE_JOINT);
      return c === PAVE_JOINT ? lit(c, 1, hue, glow, 60) : lit(c, air * edge, hue, glow, 104);
    }
    // 바닥판: 두 칸 너비의 큰 슬레이트. 어떤 판은 깨져 어둡고, 금이 가늘게 지난다.
    const c = flag(gx * 0.62 + 0.1, gy * 0.62 + 0.1, h, 0, SLATE, JOINT);
    if (c === JOINT) return lit(JOINT, stone ? 1.5 : 1, hue, glow, 50);
    if (built) return lit(hash2(Math.floor(gx * 2), Math.floor(gy * 2)) > 0.93 ? BRASS : c, 1.12 * air * edge, hue, glow, 90);
    const bend = soft(gx + 60, gy + 60, 1.5, 21) * 2.2 + soft(gx + 60, gy + 60, 0.5, 33) * 0.3;
    const crack = Math.abs(((((gx * 0.33 + gy * 0.27 + bend) % 1) + 1) % 1) - 0.5) < 0.008 && soft(gx + 30, gy + 30, 2.6, 5) > 0.56;
    return lit(c, (crack ? 0.62 : 1) * (dirt ? 0.84 : 1) * (0.94 + wide * 0.14) * air * edge, hue, glow, 92);
  },
  lips: true,
  slab: true,
  bank: [0x4a586f, 0x39455a, 0x2b3547],
  water: { shallow: 0x0d1422, mid: 0x0a101c, deep: 0x080d18, foam: 0x3a4a66, foamWide: 0.03, ripple: 0x16203a, fall: [0x24304a, 0x1a2438, 0x2e3c58, 0x141c2e] },
  cliff: {
    tuft: [0x53617a, 0x47546b, 0x5d6c86],
    vine: null,
    dirt: [0x2b3546, 0x26303f, 0x313c4e],
    rock: [0x3a465a, 0x303b4d],
    crag: [0x2b3546, 0x26303f, 0x313c4e, 0x222a38],
    joint: 0x111722,
    built: { kind: 'ashlar', colors: [0x3b475c, 0x344053, 0x414e64], joint: 0x161d2a, cap: 0x8fa2bd },
  },
  stairs: [0x55647d, 0x4a586f, 0x60708a],
  rim: [0x27303f, 0x2b3545],
  sky: [],
};
