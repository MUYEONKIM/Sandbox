import { fieldAt, screenStep, type FieldPattern } from './fieldPattern';
import type { LookPoint } from './hillLook';
import { frac, hash2, type Color } from './pixels';
import { TOWN_TONES } from './townPalette';

/**
 * 포장한 바닥을 시작마을과 같은 색과 도트로 칠하는 붓(2026-12-29). 거리(fieldStreet.ts)와 강변, 시장, 놀이동산, 역 앞, 공원(fieldCity.ts)이 함께 쓴다.
 * 돌 한 장마다 화면 왼쪽 위를 보는 변이 밝고 오른쪽 아래가 틈이다. 눈은 얼룩진 자리와 돌 틈에 쌓인다.
 * 색표(ramp)는 어두운 색부터 여섯이나 일곱 단이다.
 */
const { rocks, snowRocks, powder, herbs } = TOWN_TONES;
export type Ramp = readonly Color[];
/** [가을, 겨울] */
export type Tones = readonly [readonly Ramp[], readonly Ramp[]];
const ramp = (list: string): Ramp => list.split(' ').map((c) => parseInt(c, 16));
const pair = (warm: string, cold: string): Tones => [[ramp(warm)], [ramp(cold)]];

export const BRICKS = pair('6f4a40 8f6151 a87460 b98570 c99a82 dab496', '68505a 856a70 9a7c7f ab8d8d bda09d d2b9b3');
export const RED = pair('6a332a 8a4536 a35642 b86850 cb7d62 df9a7c', '63393b 81504e 98635d ab776f be8d84 d4aca2');
export const APRICOT = pair('7a5743 9a705a b88a6f cfa286 dfb89c eed0b7', '75605f 917977 ab918d c0a7a1 d1bbb4 e3d2cb');
export const PLANK = pair('553a28 765239 93694a ac8059 c2976c d7b186', '51423f 6d5a53 887268 9f887b b59f90 cbb8a9');
export const TEAL = pair('2c5f5b 3d7a74 4d918a 5fa59d 77b8af 98cec5', '3a5f66 4b7780 5d8b93 709ea5 88b1b7 a8c8cc');
export const SLATE = pair('4b4744 5e5a57 716d6a 827e7b 93908d aaa7a3', '4b505e 5f6574 737989 868c9c 999fae b2b8c4');
export const DARK: Tones = [
  [ramp('46423f 5a5551 6d6762 7e7771 8f8780 a39a91'), ramp('44453a 585a4b 6a6c5a 7b7d69 8b8d78 9fa08a')],
  [ramp('454852 595d68 6c707b 7d818c 8e929d a5a9b3'), ramp('48454f 5c5863 6f6a75 807b86 918c97 a8a3ac')],
];
/** 번화가의 상아빛 판석, 장밋빛 벽돌, 전차 길의 밤빛 벽돌. 눈이 쌓이지 않는 맵이라 겨울에도 같은 빛이다. */
export const IVORY = pair('8a7468 b09c8d cbb8a6 d9c9b6 e5d8c7 f1e8db', '8a7468 b09c8d cbb8a6 d9c9b6 e5d8c7 f1e8db');
export const ROSE = pair('6e3937 90504b a8625a b77168 c6857a d9a094', '6e3937 90504b a8625a b77168 c6857a d9a094');
/** 강변 산책로의 남색 돌띠 */
export const NAVY = pair('1f2a44 2c3a5c 3b4d74 4d6290 6479a6 8799bd', '1f2a44 2c3a5c 3b4d74 4d6290 6479a6 8799bd');
export const UMBER = pair('463734 5f4a45 725953 81665f 927670 a68a82', '463734 5f4a45 725953 81665f 927670 a68a82');
/** 마을의 네 가지 돌빛을 섞은 보도 */
export const STONES: Tones = [rocks, snowRocks];
export const PALE: Tones = [[rocks[0]], [snowRocks[1]]];
export const WARM: Tones = [[rocks[3], rocks[0]], [snowRocks[1], snowRocks[0]]];
export const GREY: Tones = [[rocks[2]], [snowRocks[2]]];
export const MIXED: Tones = [[rocks[0], rocks[2]], [snowRocks[1], snowRocks[0]]];

/** 돌이 빛을 받는 변: 화면 위쪽이 월드의 어느 쪽인지 */
const ups = [0, 1, 2, 3].map((back) => screenStep(0, -8, back));

// 지금 칠하는 픽셀(픽셀마다 새로 만들지 않게 하나를 돌려쓴다)
export let f: FieldPattern;
export let snow = false;
export let at = 0;
/** 완만한 얼룩 값(대략 −1~1)과 가장자리를 뜯는 값(−0.5~0.5) */
export let n = 0;
export let rag = 0;
export let gx = 0;
export let gy = 0;
let up = ups[0];

export function aim(pattern: FieldPattern, p: LookPoint, cold: boolean, back: number) {
  f = pattern;
  snow = cold;
  at = fieldAt(p.sx, p.sy);
  n = f.drift[at];
  rag = f.rag[at];
  gx = p.gx;
  gy = p.gy;
  up = ups[back];
}

export const tones = (t: Tones) => t[snow ? 1 : 0];
/** 쌓인 눈. deep이 클수록 두껍고, 얇은 가장자리에는 푸른 그늘이 진다. 없으면 −1 */
export const snowed = (deep: number): Color => (deep < 0 ? -1 : powder[deep < 0.05 ? 3 : deep < 0.13 ? 4 : deep < 0.4 ? 6 : 7]);

/** 돌 한 장의 픽셀. one은 그 돌의 난수, high와 low는 밝은 변과 틈까지의 거리(px) */
function face(c: Ramp, one: number, high: number, low: number, lift: number): Color {
  if (snow) {
    const s = snowed(n + (one - 0.5) * 0.5 + (low < 1 ? 0.12 : 0) - 0.34);
    if (s >= 0) return s;
  }
  if (low < 0.95) return !snow && rag > 0.24 ? herbs[rag > 0.36 ? 3 : 1] : c[0];
  if (f.litter[at] >= 0) return f.litter[at];
  const base = lift + (one < 0.3 ? 2 : one < 0.8 ? 3 : 4);
  const top = Math.min(c.length - 1, base + 1);
  if (high < 0.95) return c[top];
  if (low < 1.9) return c[base - 1];
  return rag > 0.42 ? c[top] : rag < -0.42 ? c[base - 1] : c[base];
}

/** 네모난 돌: 긴 쪽이 x인 돌을 줄마다 반 장씩 어긋나게 깐다. */
export function slab(long: number, short: number, set: Tones, lift = 0): Color {
  const v = gy / short;
  const row = Math.floor(v);
  const u = gx / long + (row & 1) * 0.5;
  const col = Math.floor(u);
  const wide = long * 16;
  const tall = short * 16;
  const a = (u - col) * wide;
  const b = (v - row) * tall;
  const ramps = tones(set);
  const x = up.x < 0 ? a : wide - a;
  const y = up.y < 0 ? b : tall - b;
  return face(ramps[Math.floor(hash2(col + 5, row + 71) * ramps.length)], hash2(col + 37, row + 5), Math.min(x, y), Math.min(wide - x, tall - y), lift);
}

/** 닳은 조약돌: 반 칸 남짓한 돌을 줄마다 어긋나게 깔고 모서리를 둥글린다. */
export function cobble(set: Tones, lift = 0): Color {
  const v = gy * 2;
  const row = Math.floor(v);
  const u = gx * 1.75 + hash2(row, 3) * 0.8;
  const col = Math.floor(u);
  const wide = 16 / 1.75;
  const a = (u - col) * wide;
  const b = (v - row) * 8;
  const x = up.x < 0 ? a : wide - a;
  const y = up.y < 0 ? b : 8 - b;
  const ramps = tones(set);
  const corner = Math.min(a, wide - a) + Math.min(b, 8 - b);
  return face(ramps[Math.floor(hash2(col + 5, row + 71) * ramps.length)], hash2(col + 37, row + 5), corner < 3.2 ? 0 : Math.min(x, y), corner < 2.2 ? 0 : Math.min(wide - x, 8 - y), lift);
}

/** 널 바닥: 폭이 1/per 칸인 널. across는 널을 가로지르는 쪽, along은 뻗은 쪽의 자리(칸) */
export function boards(alongY: boolean, per: number, lift = 0): Color {
  const across = (alongY ? gx : gy) * per;
  const along = alongY ? gy : gx;
  const row = Math.floor(across);
  const u = along / 2 + hash2(row, 7) * 0.9;
  const col = Math.floor(u);
  const wide = 16 / per;
  const a = (across - row) * wide;
  const lit = (alongY ? up.x : up.y) < 0 ? a : wide - a;
  const end = (u - col) * 32;
  const c = tones(PLANK)[0];
  const one = hash2(col + 3, row + 17);
  if (snow) {
    const s = snowed(n + (one - 0.5) * 0.4 + (wide - lit < 1 ? 0.14 : 0) - 0.3);
    if (s >= 0) return s;
  }
  if (wide - lit < 0.95 || end < 0.7) return c[0];
  if (f.litter[at] >= 0) return f.litter[at];
  const base = lift + (one < 0.35 ? 2 : one < 0.8 ? 3 : 4);
  if (end > 1.6 && end < 2.7 && Math.abs(lit - wide / 2) < 0.6) return c[0];
  if (lit < 0.95) return c[Math.min(5, base + 1)];
  // 나뭇결: 널을 따라 길게 늘어난 얼룩
  const grain = hash2(Math.floor(along * 3 + one * 9), Math.floor(lit) + row * 9);
  return grain < 0.16 ? c[base - 1] : c[base];
}

/** 둥글게 돌려 깐 돌. (dx, dy)는 가운데에서의 자리(칸), band는 고리의 폭(칸), count(고리 번호)는 그 고리의 돌 수, set(고리 번호)은 돌빛 */
export function round(dx: number, dy: number, band: number, count: (ring: number) => number, set: (ring: number) => Tones, lift = 1): Color {
  const r = Math.hypot(dx, dy);
  const ring = Math.floor(r / band);
  const many = count(ring);
  const u = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) * many + (ring & 1) * 0.5;
  const col = Math.floor(u);
  const wide = (Math.PI * 2 * r * 16) / many;
  const tall = band * 16;
  const a = (u - col) * wide;
  const b = (r / band - ring) * tall;
  // 가운데에서 바깥을 보는 변과 도는 쪽 변이 화면 위쪽을 보는지
  const x = dx * up.y - dy * up.x > 0 ? wide - a : a;
  const y = dx * up.x + dy * up.y > 0 ? tall - b : b;
  const ramps = tones(set(ring));
  return face(ramps[col % ramps.length], hash2((col % many) + 37, ring + 5), Math.min(x, y), Math.min(wide - x, tall - y), lift);
}

/** 길과 화단에 두르는 낮은 돌 테. edge는 변까지의 거리(칸), 테 안쪽이면 −1 */
export function kerb(edge: number): Color {
  const c = snow ? snowRocks[0] : rocks[2];
  if (edge < 0.07) return c[1];
  if (edge < 0.17) return snow && n > -0.2 ? powder[7] : c[6];
  return edge < 0.23 ? c[2] : -1;
}

/** 칸 값의 덧값(1 −x, 2 +x, 4 −y, 8 +y)이 가리키는 변까지의 거리(칸). 없으면 9 */
export const sideOf = (sub: number) => {
  const fx = frac(gx);
  const fy = frac(gy);
  return Math.min(sub & 1 ? fx : 9, sub & 2 ? 1 - fx : 9, sub & 4 ? fy : 9, sub & 8 ? 1 - fy : 9);
};

const PETALS = ['b8402f dc6a50', 'e0a530 f9d76e', 'd3c8b2 f6efdc', '5f83b8 8fb0d8', 'd0662a f59b3a', 'c9788a e8a9b2'].map(ramp);
/** 꽃밭: 돌 테와 흙 띠 안에 두 빛깔의 꽃이 줄지어 핀다. 겨울에는 꽃이 드물고 잎 위에 눈이 앉는다. */
export function flowers(sub: number, one: number, two: number): Color {
  const edge = sideOf(sub);
  const stone = kerb(edge);
  if (stone >= 0) return stone;
  if (edge < 0.3) return snow && rag > 0 ? powder[4] : 0x553a28;
  // 한 포기는 반 칸 남짓: 가운데가 밝고 아래쪽이 짙은 꽃송이와 그 둘레의 잎
  const v = gy * 2.3;
  const row = Math.floor(v);
  const u = gx * 2.3 + (row & 1) * 0.5;
  const col = Math.floor(u);
  const a = u - col - 0.5 + (hash2(col, row) - 0.5) * 0.24;
  const b = v - row - 0.5 + (hash2(row, col + 9) - 0.5) * 0.24;
  const high = a * up.x + b * up.y;
  const pick = hash2(col + 13, row + 29);
  const far = Math.hypot(a, b) + rag * 0.12;
  if (far < 0.36 && pick > (snow ? 0.5 : 0.08)) {
    const c = PETALS[pick * 7 - Math.floor(pick * 7) > 0.45 ? one : two];
    if (high < -0.13) return snow ? 0x6d5a53 : herbs[1];
    return high > 0.03 || far < 0.12 ? c[1] : c[0];
  }
  if (snow && n + rag * 0.8 + high * 0.8 > -0.15) return powder[high > 0 ? 7 : 5];
  return herbs[high > 0.1 ? 4 : rag > 0 ? 3 : rag > -0.25 ? 2 : 0];
}
