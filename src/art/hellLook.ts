import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { flag, soft } from './plainLook';

/**
 * 담으로 둘린 잿빛 도시의 겉모습(2026-12-28): 재가 얇게 앉은 넓은 포석, 재가 쓸린 옅은 돌길, 쇠못과 쇠띠가 박힌 문턱(built 칸, 1 동서로 놓인 띠, 2 남북으로 놓인 띠).
 * 바닥 둘레의 난간과 담, 그 너머의 지붕들은 hellCity.ts가 그린다(flow). 반지름 1.8칸이 안 되는 둥근 마당은 바닥에 놓인 큰 쇠 접시다. hillLook.ts에서는 타입만 가져온다.
 */
const FLOOR = [0x444248, 0x4a474e, 0x3f3d43, 0x504d54];
const PAVE = [0x7e797d, 0x878286, 0x747074, 0x908a8e];
const JOINT = 0x2b292d;
const PAVE_JOINT = 0x4c484c;
const ASH = 0x8e888a;
const IRON = [0x2c2b30, 0x3a393f, 0x1c1b1f];
const STUD = 0x7b7880;

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 불빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}
const blend = (a: number, b: number, k: number) => {
  let c = 0;
  for (let i = 16; i >= 0; i -= 8) c |= Math.round(((a >> i) & 255) * (1 - k) + ((b >> i) & 255) * k) << i;
  return c;
};

/** 바닥에 놓인 쇠 접시: 두꺼운 테, 안쪽의 얕은 그늘, 테에 달린 고리 넷 */
function pan(dx: number, dy: number, r: number) {
  const at = Math.hypot(dx, dy) / r;
  const turn = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) * 4 + 0.5) % 1;
  if (at > 0.92) return Math.abs(turn - 0.5) < 0.05 ? STUD : IRON[2];
  if (at > 0.8) return at > 0.88 ? 0x6d6a72 : IRON[1];
  if (at > 0.74) return IRON[2];
  return at > 0.4 && at < 0.44 ? IRON[2] : at < 0.4 ? IRON[1] : at > 0.68 ? 0x232227 : IRON[0];
}

const NONE = [0, 0, 0];
export const hell: HillLook = {
  ground({ gx, gy, sx, sy, h, level, path, stone, dirt, court, built, hue = NONE, glow = 0 }) {
    const worn = 0.94 + soft(gx + 40, gy + 40, 0.8, 17) * 0.12;
    const air = (0.97 + level * 0.07) * worn * (hash2(sx >> 1, sy) > 0.95 ? 0.95 : 1);
    // 문턱: 쇠띠 두 줄 사이의 쇠판에 못이 고르게 박혀 있다.
    if (built === 1 || built === 2) {
      const over = built === 1 ? gy : gx;
      const t = over - Math.floor(over);
      const s = (built === 1 ? gx : gy) * 2;
      if (t > 0.2 && t < 0.8) {
        if (t < 0.26 || t > 0.74) return lit(IRON[2], 1, hue, glow, 40);
        if (t < 0.32 || t > 0.7) return lit(0x5a5860, worn, hue, glow, 80);
        const off = Math.hypot(s - Math.floor(s) - 0.5, (t - 0.51) * 2);
        return lit(off < 0.12 ? STUD : off < 0.2 ? IRON[2] : IRON[1], worn, hue, glow, 70);
      }
    }
    if (court && court.r < 1.8) {
      const dx = gx - court.x;
      const dy = gy - court.y;
      if (Math.hypot(dx, dy) < court.r) return lit(pan(dx, dy, court.r), 1.1 * worn, hue, glow, 80);
    }
    const yard = court && court.r >= 1.8 ? court : null;
    const reach = yard ? Math.hypot(gx - yard.x, gy - yard.y) : 0;
    // 둥근 마당: 잿빛 큰 돌이 고리로 돌고 가에 쇠띠가 박혀 있다.
    if (yard && reach < yard.r) {
      const rim = yard.r - reach;
      if (rim > 0.16 && rim < 0.34) return lit(rim < 0.2 || rim > 0.3 ? IRON[2] : 0x55535a, worn, hue, glow, 60);
      const band = Math.floor(reach / 1.15);
      const n = Math.max(1, Math.round((Math.PI * 2 * (band + 0.5) * 1.15) / 1.9));
      const a = (Math.atan2(gy - yard.y, gx - yard.x) / (Math.PI * 2) + 1) * n + (band & 1) * 0.5;
      const slot = Math.floor(a);
      const side = (Math.min(a - slot, slot + 1 - a) * Math.PI * 2 * (band + 0.5) * 1.15) / n;
      if (reach - band * 1.15 < 0.06 || (n > 1 && side < 0.035)) return lit(PAVE_JOINT, 0.9, hue, glow, 60);
      const c = PAVE[(hash2((slot % n) * 3 + 11, band * 5 + 7) * PAVE.length) | 0];
      return lit(c, 0.88 * air, hue, glow, 100);
    }
    if (path > 0) {
      if (path < 0.12) return lit(PAVE_JOINT, 0.8, hue, glow, 60);
      if (path < 0.34) return lit(PAVE[2], 0.86 * air, hue, glow, 96);
      const c = flag(gx * 0.8 + 0.2, gy * 0.8 + 0.2, h, 0, PAVE, PAVE_JOINT);
      return c === PAVE_JOINT ? lit(c, 1, hue, glow, 60) : lit(c, air, hue, glow, 100);
    }
    // 포석: 길보다 크고 어두운 돌. 바람이 덜 드는 데에는 재가 얇게 앉아 이음매를 덮는다.
    const c = flag(gx * 0.55 + 0.13, gy * 0.55 + 0.13, h, 0, FLOOR, JOINT);
    const lie = soft(gx + 60, gy + 60, 2.3, 21) * 0.7 + soft(gx + 60, gy + 60, 0.6, 33) * 0.3;
    const ash = lie > 0.62 ? (lie > 0.72 ? 0.34 : 0.18) : 0;
    const bend = soft(gx + 60, gy + 60, 1.5, 27) * 2.2;
    const crack = c !== JOINT && Math.abs(((((gx * 0.31 - gy * 0.23 + bend) % 1) + 1) % 1) - 0.5) < 0.008 && soft(gx + 30, gy + 30, 2.6, 5) > 0.58;
    const base = crack ? 0x353338 : c;
    return lit(ash ? blend(base, ASH, ash) : base, air * (dirt ? 0.82 : 1) * (stone ? 1.1 : 1), hue, glow, 92);
  },
  flow: ledgeSide,
  bank: [0x6a666a, 0x524e52, 0x3a373b],
  water: { shallow: 0x1c1114, mid: 0x170e11, deep: 0x120b0d, foam: 0x4a3236, foamWide: 0.03, ripple: 0x2a181c, fall: [0x3b2a2e, 0x2a1e21, 0x4a3438, 0x1d1417] },
  cliff: {
    tuft: [0x837d80, 0x767174, 0x8d8789],
    vine: null,
    dirt: [0x4d4a4e, 0x434045, 0x565357],
    rock: [0x6a666a, 0x5c585d],
    crag: [0x4d4a4e, 0x434045, 0x565357, 0x3b393d],
    joint: 0x232125,
    built: { kind: 'ashlar', colors: [0x57545a, 0x4d4a50, 0x615d63], joint: 0x232125, cap: 0x9a9496 },
  },
  stairs: [0x837d80, 0x79747a, 0x8d8789],
  rim: [0x4d4a4e, 0x545156],
  sky: [],
};

const mul = (c: number, f: number) => (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
const BLOCK = [0x57545a, 0x4d4a50, 0x615d63, 0x524f55];
/** 단과 바닥 둘레의 옆면 한 픽셀: 밝은 갓돌 밑으로 큰 돌이 줄마다 어긋나게 쌓여 있다. along: 변을 따라 잰 px, down: 윗변에서 내려온 px */
export function ledgeSide(along: number, down: number) {
  if (down < 1) return 0xa8a2a3;
  if (down < 4) return down < 3 ? 0x6f6a6e : 0x5b575b;
  if (down === 4) return 0x232125;
  const course = Math.floor((down - 5) / 10);
  const at = along + (course & 1) * 12 + 4096;
  if (at % 24 === 0 || (down - 5) % 10 === 9) return 0x232125;
  const c = BLOCK[Math.floor(hash2(Math.floor(at / 24), course + 3) * BLOCK.length)];
  return mul(c, (down - 5) % 10 === 0 ? 1.12 : hash2(along >> 1, down) > 0.93 ? 0.88 : 1);
}
