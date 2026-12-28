import { hash2 } from './pixels';

/** 바닥에 깔린 융단 하나: 왼쪽 위 칸 자리와 크기(칸), 무늬. 뒤에 적은 것이 위에 겹친다 */
export type Rug = readonly [x: number, y: number, w: number, d: number, kind: number];

/** 한 칸의 올 수. 올 하나가 화면의 1px 안팎이다 */
const THREAD = 16;
/** 바탕, 무늬, 둘째 무늬, 가장자리 띠, 가는 줄 */
const DYES = [
  [0x74302c, 0xc0a988, 0x2f3c54, 0x4c2024, 0xb08a5a],
  [0x2f3f5c, 0xb58d56, 0xb9a88c, 0x1f2a42, 0x8a4038],
  [0x4b3630, 0x8f3f34, 0xbfa987, 0x33262a, 0xa88358],
  [0x9a733f, 0x6a2c2a, 0x3a2c30, 0x7c5430, 0xc7b18e],
  [0x5a5f4a, 0xb7a481, 0x7c3a30, 0x3c4236, 0xa07a48],
  [0x7d4a34, 0x2c3950, 0xc4ae8a, 0x512c26, 0xb89158],
] as const;
const NAP = [0.93, 1, 1.05, 0.97];
const mul = (c: number, f: number) => (Math.min(255, (c >> 16) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
/** 0부터 n까지 갔다가 돌아오는 톱니 */
const tooth = (v: number, n: number) => Math.abs((((v % (n * 2)) + n * 2) % (n * 2)) - n);

/** 안쪽 무늬: u는 긴 쪽 올, v는 짧은 쪽 올, L과 S는 그 끝 */
function field(kind: number, u: number, v: number, L: number, S: number, dye: readonly number[]) {
  const cu = Math.abs(u - (L >> 1));
  const cv = Math.abs(v - (S >> 1));
  if (kind === 0) {
    // 가운데 줄줄이 선 큰 마름모와 그 속의 작은 마름모
    const at = tooth(u - (L >> 1), 9) + cv;
    return at < 3 ? dye[2] : at < 5 ? dye[1] : at < 8 ? dye[0] : at < 9 ? dye[4] : (u + v) % 8 === 0 && (u - v) % 8 === 0 ? dye[1] : dye[0];
  }
  if (kind === 1) {
    // 긴 지그재그 줄들
    const row = (v + tooth(u, 5)) % 10;
    return row < 2 ? dye[1] : row < 3 ? dye[2] : row === 6 ? dye[4] : dye[0];
  }
  if (kind === 2) {
    // 촘촘한 마름모 그물
    const a = tooth(u, 6) + tooth(v, 6);
    return a === 6 ? dye[1] : a < 2 || a > 10 ? dye[2] : dye[0];
  }
  if (kind === 3) {
    // 너비가 다른 가로줄과 톱니 띠
    const band = u % 22;
    if (band < 3) return dye[1];
    if (band < 4 || band === 12) return dye[4];
    if (band > 5 && band < 11) return Math.abs(band - 8) < tooth(v, 3) ? dye[2] : dye[0];
    return band > 15 && band < 18 ? dye[1] : dye[0];
  }
  if (kind === 4) {
    // 계단 무늬 큰 마름모 하나
    const step = (cu >> 2) + (cv >> 1);
    return step < 2 ? dye[2] : step < 4 ? dye[1] : step === 6 ? dye[4] : step === 8 ? dye[2] : u % 6 === 0 && v % 6 === 3 ? dye[1] : dye[0];
  }
  // 네모 칸마다 빛깔이 번갈고 속에 십자
  const a = u % 12;
  const b = v % 12;
  if (a === 0 || b === 0) return dye[4];
  const cross = (Math.abs(a - 6) < 1 && Math.abs(b - 6) < 4) || (Math.abs(b - 6) < 1 && Math.abs(a - 6) < 4);
  const odd = (Math.floor(u / 12) + Math.floor(v / 12)) & 1;
  return cross ? (odd ? dye[2] : dye[4]) : odd ? dye[1] : dye[0];
}

/** (gx, gy) 칸 자리에 깔린 융단의 빛깔. 없으면 -1, 융단 가장자리가 바닥에 드리운 그늘이면 -2 */
export function rugAt(rugs: readonly Rug[], gx: number, gy: number) {
  let dim = false;
  for (let i = rugs.length - 1; i >= 0; i--) {
    const [x, y, w, d, kind] = rugs[i];
    const a = Math.floor((gx - x) * THREAD);
    const b = Math.floor((gy - y) * THREAD);
    const W = Math.round(w * THREAD);
    const D = Math.round(d * THREAD);
    if (a < -2 || b < -2 || a >= W + 2 || b >= D + 2) continue;
    const wide = W >= D;
    const [u, v, L, S] = wide ? [a, b, W, D] : [b, a, D, W];
    const inside = u >= 0 && v >= 0 && u < L && v < S;
    if (!inside) {
      // 짧은 두 끝의 술
      if (v >= 0 && v < S && v % 3 !== 2) return shade(DYES[kind][1], dim, 0.86);
      if (v >= 0 && v < S + 2) dim = true;
      continue;
    }
    const edge = Math.min(u, v, L - 1 - u, S - 1 - v);
    const dye = DYES[kind];
    const c = edge < 1 ? dye[3] : edge < 2 ? dye[4] : edge < 6 ? (tooth(u + v, 3) > 1 ? dye[1] : dye[3]) : edge < 7 ? dye[4] : field(kind, u - 7, v - 7, L - 14, S - 14, dye);
    return shade(c, dim, NAP[(hash2(u + kind * 31, v >> 1) * 4) | 0]);
  }
  return dim ? -2 : -1;
}
const shade = (c: number, dim: boolean, f: number) => mul(c, dim ? f * 0.66 : f);
