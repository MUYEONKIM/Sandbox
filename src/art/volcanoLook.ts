import type { HillLook } from './hillLook';
import { hash2 } from './pixels';
import { soft } from './plainLook';

/**
 * 재가 앉은 검은 현무암 땅의 겉모습(2026-12-28): 옅은 잿빛 재, 재가 쓸린 길에 드러난 여섯모 돌기둥의 머리, 밧줄처럼 굳은 주름, 유황, 가는 불빛 금.
 * 여섯모의 격자는 월드 칸으로 정해서 바닥 가장자리의 기둥이 맵 밖의 기둥(ashField.ts)과 그대로 이어진다. hillLook.ts에서는 타입만 가져온다.
 * 토질: stone 재가 쓸린 여섯모 바닥, dirt 밧줄처럼 굳은 주름, gravel 유황이 앉은 자리, sand 불빛이 비치는 금
 */
const ASH = [0x745345, 0x7e5b4c, 0x8a6354, 0x976c5b];
const TOPS = [0x5b3c4a, 0x654353, 0x6f4a5b, 0x543845];
const SEAM = 0x34222b;
const ROPE = [0x412c2b, 0x4e3534, 0x5d3f3d, 0x6f4b4a];
const SULPHUR = [0x9c7428, 0xb4862a, 0xcc9c38];
/** 용암의 빛깔: 식은 가장자리부터 가장 뜨거운 가운데까지 */
export const EMBER = [0x3a1c14, 0x7a2f12, 0xc4541a, 0xf0923a];
/** 여섯모 하나의 마주 보는 두 변 사이(칸) */
export const HEX = 0.7;
const ROW = HEX * 0.8660254;

/** 그 자리를 덮는 여섯모: 칸 번호(q, r)와 가운데, 가장 가까운 변까지의 거리(칸), 그 변의 번호 0~5 */
export const hexed = { q: 0, r: 0, x: 0, y: 0, edge: 0, side: 0 };
export function hexAt(gx: number, gy: number) {
  const r0 = Math.floor(gy / ROW);
  let best = 9;
  for (let r = r0; r <= r0 + 1; r++) {
    const off = r & 1 ? HEX / 2 : 0;
    const q = Math.round((gx - off) / HEX);
    const x = q * HEX + off;
    const y = r * ROW;
    const d = (gx - x) ** 2 + (gy - y) ** 2;
    if (d < best) {
      best = d;
      hexed.q = q;
      hexed.r = r;
      hexed.x = x;
      hexed.y = y;
    }
  }
  const dx = gx - hexed.x;
  const dy = gy - hexed.y;
  let most = -9;
  for (let k = 0; k < 6; k++) {
    const t = dx * NX[k] + dy * NY[k];
    if (t > most) {
      most = t;
      hexed.side = k;
    }
  }
  hexed.edge = HEX / 2 - most;
  return hexed;
}
/** 변마다 바깥을 보는 쪽 */
export const NX = [0, 1, 2, 3, 4, 5].map((k) => Math.cos((k * Math.PI) / 3));
export const NY = [0, 1, 2, 3, 4, 5].map((k) => Math.sin((k * Math.PI) / 3));
export const hexTone = (q: number, r: number) => hash2(q * 3 + 911, r * 5 + 377);

const rgb = [0, 0, 0];
/** 바탕빛 c를 f배 하고 스민 불빛을 add만큼 더한다. */
function lit(c: number, f: number, hue: readonly number[], glow: number, add: number) {
  const k = glow > 0 ? (Math.min(1, glow) / glow) * add : 0;
  for (let i = 0; i < 3; i++) rgb[i] = Math.min(255, ((c >> (16 - i * 8)) & 255) * f + hue[i] * k);
  return (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
}

/** 밧줄처럼 굳은 주름: 활처럼 휜 골이 겹겹이 밀려 있다. 0~1의 밝기 */
export function rope(gx: number, gy: number) {
  const bend = soft(gx + 30, gy + 30, 1.7, 5) * 3.2;
  const lobe = Math.floor((gx - gy) / 2.6 + soft(gx + 9, gy + 9, 2.4, 71) * 1.3);
  const across = ((((gx - gy) / 2.6 + soft(gx + 9, gy + 9, 2.4, 71) * 1.3) % 1) + 1) % 1;
  const v = (gx + gy) * 1.5 + bend + (across - 0.5) ** 2 * 5 + hash2(lobe + 40, 7) * 3;
  const at = v - Math.floor(v);
  return across < 0.06 ? 0 : at < 0.16 ? 0.04 : at < 0.4 ? 1 : at < 0.72 ? 0.62 : 0.34;
}

/** 재가 덮은 정도 0~1 */
const cover = (gx: number, gy: number) => soft(gx + 40, gy + 40, 2.1, 13) * 0.6 + soft(gx + 40, gy + 40, 0.6, 29) * 0.4;

/** 바람이 한쪽(화면의 오른쪽)으로 끌고 간 재의 자락 0~1: 바람받이는 뚝 끊기고 뒤로 길게 옅어진다. */
function trail(gx: number, gy: number) {
  const along = (gx - gy) * 0.7071;
  const across = (gx + gy) * 0.7071;
  const v = along * 0.3 + soft(across * 1.5 + 90, along * 0.12 + 90, 1, 37) * 2.4 + 50;
  return (1 - (v - Math.floor(v))) * soft(across * 2.1 + 90, along * 0.2 + 90, 1, 53);
}

const NONE = [0, 0, 0];
export const cinder: HillLook = {
  ground({ gx, gy, sx, sy, h, level, lip = 1, path, fine, stone, dirt, gravel, sand, court, hue = NONE, glow = 0 }) {
    const air = 0.96 + level * 0.05;
    const blown = trail(gx, gy);
    const heap = cover(gx, gy) + (blown - 0.3) * 0.75;
    const { q, r, edge } = hexAt(gx, gy);
    const one = hexTone(q, r);
    // 불빛 금: 갈라진 자리의 가는 줄. 가운데만 밝다.
    if (sand) {
      const v = Math.abs(soft(gx + 15, gy + 15, 1.25, 83) - 0.5) + Math.abs(soft(gx + 15, gy + 15, 0.34, 19) - 0.5) * 0.09;
      if (v < 0.011) return lit(EMBER[3], 1, hue, glow, 40);
      if (v < 0.024) return lit(EMBER[2], 1, hue, glow, 40);
      if (v < 0.045) return lit(EMBER[0], 1.05, hue, glow, 50);
      if (v < 0.075) return lit(mix(TOPS[1], EMBER[1], 0.35), 1, hue, glow, 60);
    }
    const way = court ? Math.max(path, court.r - Math.hypot(gx - court.x, gy - court.y)) : path;
    // 길과 둘레에서는 재가 쓸려 여섯모의 머리가 드러난다. 돌 하나는 통째로 드러나거나 통째로 덮인다.
    const swept = Math.max(way * 0.72 + 0.16, stone ? 0.62 : -1, (0.34 - lip) * 2.2);
    if (swept + (one - 0.5) * 0.5 > heap * 0.62) {
      if (edge < 0.034) return lit(SEAM, air, hue, glow, 50);
      const c = TOPS[(((one * 57.3) % 1) * TOPS.length) | 0];
      // 왼쪽 위의 모서리가 밝고, 모서리 안쪽에 재가 조금 남는다.
      const up = gx + gy < hexed.x + hexed.y;
      const rim = edge < 0.075 ? (up ? 1.42 : 0.82) : 1;
      const dust = rim === 1 && soft(gx + 20, gy + 20, 0.3, 3) + one * 0.3 > 0.86;
      return lit(dust ? mix(c, ASH[1], 0.5) : c, rim * air * (0.95 + fine * 0.1), hue, glow, 96);
    }
    if (dirt) {
      const t = rope(gx, gy);
      const c = ROPE[Math.min(3, (t * 4) | 0)];
      // 주름의 등에만 재가 앉는다.
      return lit(t >= 1 && heap > 0.5 ? mix(c, ASH[2], 0.45) : c, air, hue, glow, 90);
    }
    if (gravel && heap > 0.36) {
      const crust = soft(gx + 60, gy + 60, 0.28, 47);
      if (crust > 0.34) return lit(SULPHUR[Math.min(2, ((crust - 0.34) * 5) | 0)], air * (h > 0.92 ? 0.84 : 1), hue, glow, 70);
    }
    // 재: 바람이 남긴 아주 옅은 물결과 드문 돌부리
    const wide = soft(gx + 70, gy + 70, 3.1, 3);
    const comb = gx * 0.5 - gy * 1.1 + soft(gx + 20, gy + 20, 1.4, 7) * 2.6;
    const mark = comb - Math.floor(comb);
    const speck = hash2(sx >> 1, sy);
    if (speck > 0.996) return lit(0x4b3332, 1, hue, glow, 70);
    const tone = ASH[Math.max(0, Math.min(3, Math.floor((wide * 0.5 + heap * 0.5) * 5.2 - 0.6)))];
    return lit(tone, (mark < 0.1 ? 1.07 : mark < 0.2 ? 0.94 : 1) * (speck < 0.03 ? 0.94 : 1) * air, hue, glow, 92);
  },
  lips: true,
  flow: (along, down) => columns(along, down),
  bank: [0x774f61, 0x5b3c4a, 0x412b35],
  water: { shallow: 0x1f1b1b, mid: 0x181516, deep: 0x121011, foam: 0x5a3a2a, foamWide: 0.03, ripple: 0x2a2424, fall: [0x7a2f12, 0x3a1c14, 0xc4541a, 0x241816] },
  cliff: {
    tuft: [0x976d5a, 0x8b6553, 0xaa7b66],
    vine: null,
    dirt: [0x5b3c4a, 0x4f3441, 0x654353],
    rock: [0x6f4a5b, 0x5f3f4d],
    crag: [0x543845, 0x4a313d, 0x61404f, 0x402a34],
    joint: 0x23171d,
  },
  stairs: [0x85586d, 0x744d5f, 0x946279],
  rim: [0x774f61, 0x82566b],
  sky: [],
};

const SIDE = [0x422c36, 0x4f3441, 0x5d3e4c, 0x6d4859];
/** 돌기둥 묶음의 옆면 한 픽셀. along: 변을 따라 잰 px, down: 윗변에서 내려온 px */
export function columns(along: number, down: number) {
  const at = along + 4096;
  const n = Math.floor(at / 9);
  const one = hash2(n, 61);
  const x = at - n * 9;
  if (down < 1) return 0xaa7b66;
  if (down < 3 && one > 0.3) return 0x83576c;
  if (x === 0) return 0x271a20;
  // 기둥마다 다른 높이에서 가로로 금이 간다.
  if ((down + Math.floor(one * 23)) % 23 === 0) return 0x2d1d24;
  return SIDE[x < 3 ? 3 : x < 6 ? 2 : one > 0.5 ? 1 : 0];
}

function mix(a: number, b: number, t: number) {
  const at = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return at(16) | at(8) | at(0);
}
