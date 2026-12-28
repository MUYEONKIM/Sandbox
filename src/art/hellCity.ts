import type { HillMap } from '../game/hillMaps';
import type { CityWall, Outland } from '../game/outland';
import { lineGap } from '../game/rifts';
import type { HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, turnPoint } from '../iso';
import { hell, ledgeSide } from './hellLook';
import type { LookPoint } from './hillLook';
import { hueField } from './hueField';
import { hash2 } from './pixels';
import { FACE_LEFT, FACE_RIGHT, mix, mul } from './terrainArt';
import { noise } from './workGround';

/**
 * 담으로 둘린 마당의 바깥(Outland.still.city, 2026-12-28): 붉은 안개가 찬 틈, 그 밑에서 겹겹이 솟은 기와지붕과 성벽, 마당 둘레의 낮은 난간과 기와를 인 검은 담.
 * 모두 월드 칸에 선 상자와 지붕이고, 픽셀마다 더 높은 것이 앞이다(보는 눈금에서 높이가 곧 앞뒤다). 담은 보는 방향에서 뒤에 오는 변만 서고, 앞에 오는 변은 낮은 난간만 남는다.
 * 방향마다 한 번 굽고 매 프레임 하는 일은 없다. 내리는 재와 사슬은 game/hellAir.ts가 위에 얹는다.
 */
const DEEP = 0x231216;
const MIST = 0x5c2026;
const HAZE = 0x38181d;
const FIRE = 0xd8323a;
const HOT = 0xffb9a0;
/** 마당 밑의 축대가 안개에 다 묻히는 깊이(px) */
const SINK = 118;
/** 난간의 두께(칸)와 앞에 온 변, 뒤에 온 변의 높이(px). 앞의 것은 바닥을 가리지 않을 만큼 낮다. */
const KERB = 0.42;
const KERB_FRONT = 3;
const KERB_BACK = 9;
/** 담의 두께(칸), 처마가 나온 만큼 */
const THICK = 0.62;
const EAVE = 0.24;
/** 길이 맵 밖으로 이어지다 사라지는 길이(칸) */
const WAY = 4.6;
/** 한 토막에 쓰는 시간(ms) */
const STEP_MS = 3;

const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dots = (X: number, Y: number) => BAYER[(X & 3) + (Y & 3) * 4];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 0~1을 스무 단으로 끊고 사이는 옅은 점 무늬로 */
const steps = (t: number, X: number, Y: number) => clamp(Math.floor(t * 20 + dots(X, Y)) / 20);

/** 보기 칸의 네모. x1, y1이 앞이다. */
interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
const LEFT = 0;
const RIGHT = 1;
const TOP = 2;
/** 지붕의 네 면: 앞 왼쪽, 앞 오른쪽, 뒤 왼쪽(x가 작은 쪽), 뒤 오른쪽 */
type Shade = (face: number, vx: number, vy: number, z: number, X: number, Y: number) => number;

/** 담에 붙는 것의 너비와 높이(px) */
const MARKS: Record<CityWall['marks'][number][0], readonly [wide: number, high: number, up: number]> = {
  gate: [60, 66, 0],
  ajar: [60, 66, 0],
  great: [92, 96, 0],
  bars: [26, 26, 20],
  shelf: [42, 44, 6],
  stack: [42, 66, 3],
  lamp: [12, 22, 26],
};
const SPINE = [0x5c4038, 0x4a3430, 0x6a4a3e, 0x3c2c2a, 0x6e2c30, 0x453c40];
const SCROLL = [0x948066, 0x786852];

/** 담에 붙은 것의 한 픽셀. i: 가운데에서 잰 px, z: 밑에서 잰 px. 담이 그대로 보이면 -1 */
function markAt(kind: CityWall['marks'][number][0], i: number, z: number): number {
  const [wide, high, up] = MARKS[kind];
  const half = wide / 2;
  const y = z - up;
  if (i < -half || i >= half || y < 0 || y >= high) return -1;
  const edge = Math.min(i + half, half - 1 - i, high - 1 - y);
  if (kind === 'lamp') {
    // 붉은 종이등: 걸쇠 밑에 위아래로 검은 테를 두른 통. 불은 아래쪽에 있다.
    const x = Math.abs(i + 0.5);
    if (y > 18) return x < 1 ? 0x17161a : -1;
    if (y < 3) return x < 1 ? 0x8a2026 : -1;
    if (y < 5 || y > 16) return x < 4 ? (y === 4 || y === 18 ? 0x4a474f : 0x17161a) : -1;
    if (x > (y < 7 || y > 14 ? 4 : 5)) return -1;
    if (x > 4) return 0x7a1c23;
    if (y % 4 === 0) return 0xa3252d;
    return y < 12 && x < 2 ? (y < 10 && x < 1 ? HOT : 0xf0705f) : y > 13 ? 0xb52c33 : FIRE;
  }
  if (kind === 'bars') {
    if (edge < 3) return edge === 0 ? 0x151418 : edge === 1 ? 0x5d5a62 : 0x2a282d;
    if ((i + 40) % 5 === 0 || y % 9 === 4) return (i + 40) % 5 === 0 ? 0x37353b : 0x2a282d;
    return mix(0x1b0c0f, 0x7a1f26, clamp(1 - y / high) * 0.8);
  }
  if (kind === 'shelf' || kind === 'stack') {
    if (edge < 3) return edge === 0 ? 0x120f10 : edge === 1 ? 0x4b3a33 : 0x2c211e;
    const row = Math.floor(y / 11);
    const h = y % 11;
    if (h < 2) return h ? 0x4b3a33 : 0x1a1413;
    const at = Math.floor((i + 40 + row * 2) / 4);
    const one = hash2(at + 7, row + 31);
    // 군데군데 책 대신 두루마리가 누워 쌓여 있다.
    const heap = Math.floor((i + 40) / 10);
    if (hash2(heap + 3, row * 5 + 2) > 0.82) {
      const cx = (i + 40) % 5;
      return h > 6 && (i + 40) % 10 > 7 ? 0x120f10 : cx === 4 || h === 5 ? 0x2a1f1b : cx === 2 && (h === 3 || h === 7) ? 0x5c4a3c : SCROLL[h > 5 ? 0 : 1];
    }
    if (h > 6 + one * 4) return 0x120f10;
    return (i + 40 + row * 2) % 4 === 0 ? 0x1f1816 : mul(SPINE[Math.floor(one * 97) % SPINE.length], h === 5 ? 1.18 : 0.86);
  }
  if (kind === 'gate') {
    // 쇠살문: 둥근 돌 문틀 안에 굵은 쇠살이 내려와 있고, 그 너머로 붉은 안개가 비친다.
    const top = high - half;
    const rim = y > top ? half - Math.hypot(i + 0.5, y - top) : edge;
    if (rim < 0) return -1;
    if (rim < 6) return rim < 1 ? 0x1c1a1e : rim > 5 ? 0x18161a : Math.floor((y > top ? Math.atan2(y - top, i + 0.5) * 22 : y) + 200) % 11 === 0 ? 0x3a373d : rim < 3 ? 0x7a757b : 0x646066;
    const bar = (i + 63) % 7;
    if (y < 5 && bar > 2) return mix(0x3a1216, 0x7e2228, y / 5);
    if (bar < 2) return y < 5 && bar !== (y < 2 ? 0 : bar) ? 0x3a1216 : bar ? 0x1b1a1e : 0x4a474f;
    if (y % 13 > 10) return bar === 4 ? 0x7b7880 : y % 13 === 12 ? 0x4a474f : 0x222126;
    return mix(0x1d0d10, 0x7e2228, Math.round(clamp(1 - y / high) * 5) / 5);
  }
  // 성문: 돌 문틀 안의 두 짝 쇠문
  const frame = kind === 'great' ? 7 : 5;
  if (edge < frame) return edge === 0 ? 0x1c1a1e : edge === frame - 1 ? 0x232126 : y % 12 === 0 ? 0x3a373d : edge < 3 ? 0x7a757b : 0x646066;
  const gap = kind === 'ajar' ? 10 : 20;
  const from = Math.abs(i + 0.5);
  if (from < gap) {
    // 열린 틈: 안쪽의 진홍빛이 아래로 갈수록 밝다.
    const t = clamp(1 - y / high) * (1 - (from / gap) * 0.45);
    return y < 2 ? 0x8a2026 : mix(0x2a0c10, 0xc42c34, Math.round(t * 7) / 7);
  }
  if (from < gap + 3) return from < gap + 1 ? 0xe05a58 : 0x6b1c22;
  const out = Math.floor(from - gap);
  if (y % 18 < 3) return y % 18 === 2 ? 0x55535a : out % 6 === 3 ? 0x8d8a92 : 0x3f3d44;
  if (out % 9 === 0) return 0x19181c;
  if (Math.floor(y / 18) === 1 && out > 3 && out < 8) return (out === 4 || out === 7 || y % 18 === 4 || y % 18 === 12) && y % 18 > 3 && y % 18 < 13 ? 0x9a969e : 0x2b2a2f;
  return y % 9 === 8 && out % 9 === 5 ? 0x6a6870 : out % 9 === 1 ? 0x3a383e : 0x2b2a2f;
}

/** 도시 너머에 선 큰 저울의 한 점. i: 가운데에서 잰 px, z: 땅에서 잰 px. 없으면 -1 */
function balanceAt(i: number, z: number): number {
  const x = Math.abs(i + 0.5);
  const lit = i < 0 ? 1.25 : 0.85;
  const iron = (c: number) => mul(c, lit);
  if (z < 8) return x < 17 ? iron(z > 6 ? 0x5a565e : z < 0 && (z % 12 === 0 || (i + 60 + (Math.floor(z / 12) & 1) * 8) % 16 === 0) ? 0x2a282d : 0x3a373d) : -1;
  if (z < 16) return x < 12 ? iron(z > 14 ? 0x5a565e : 0x3a373d) : -1;
  if (z < 104 && x < (z < 26 ? 6 : z < 92 ? 4 : 5)) return iron(z % 22 < 2 ? 0x6a666e : 0x403d44);
  if (z >= 100 && z < 116 && Math.hypot(i + 0.5, z - 107) < 6) return iron(Math.hypot(i + 0.5, z - 107) < 2 ? 0x7a767e : 0x4a474f);
  if (z >= 114 && z < 121 && x < (121 - z) / 2) return iron(0x5a565e);
  // 들보는 한쪽으로 조금 기울었다. 끝마다 사슬 두 줄에 접시가 달린다.
  const beam = 105 - i * 0.12 - (x * x) / 260;
  if (x < 40 && z <= beam && z > beam - 4) return iron(z > beam - 1.5 ? 0x6a666e : 0x403d44);
  const hang = i < 0 ? -36 : 36;
  const end = 105 - hang * 0.12 - 5;
  const down = end - z;
  const off = Math.abs(i - hang + 0.5);
  if (down < 0 || down > 38) return -1;
  if (down < 32) return Math.abs(off - down * 0.38) < 0.8 && z % 3 ? iron(0x55515a) : -1;
  return off < 14 - (down - 32) * 1.6 ? iron(down < 34 ? 0x6a666e : 0x36333a) : -1;
}

export function* paintCitySteps(data: HillMap, out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const city = out.still!.city!;
  const seed = out.seed ?? 0;
  const back = (4 - r) % 4;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const near = new Float32Array(W * H).fill(-999);
  const hues = hueField(data, size);
  const hue = [0, 0, 0];
  let t0 = performance.now();
  const late = () => performance.now() - t0 > STEP_MS;

  /** 다음에 찍을 점이 바탕에 비치는 만큼(0~1). put이 읽고 되돌린다. */
  let ghost = 0;
  /** 안개: 깊을수록, 멀수록 붉은 안개에 묻히고 끝내 바탕에 녹아든다. */
  const mist = (c: number, z: number, far: number, X: number, Y: number) => {
    const k = Math.max(smooth(4, -SINK, z), far);
    if (k <= 0) return c;
    if (k > 0.66) ghost = Math.max(ghost, smooth(0.66, 0.99, k));
    return mix(c, mix(MIST, HAZE, clamp(far * 1.3)), steps(k, X, Y));
  };
  const put = (X: number, Y: number, z: number, c: number) => {
    const veil = ghost;
    ghost = 0;
    if (c < 0 || veil >= 0.98) return;
    const at = X + Y * W;
    if (z < near[at]) return;
    near[at] = z;
    // 바탕과 섞는 셈은 점 무늬 없이 촘촘한 단으로 한다(점이 서면 화면 잡티처럼 보인다).
    dst[at] = pack(veil > 0 ? mix(c, pack(dst[at] & 0xffffff) & 0xffffff, Math.round(veil * 24) / 24) : c);
  };
  /** 세로줄 X에서 상자의 앞뒤 끝(vx + vy) */
  const span = (b: Box, u: number) => [Math.max(2 * b.x0 - u, 2 * b.y0 + u), Math.min(2 * b.x1 - u, 2 * b.y1 + u)];
  const columns = (b: Box) => [Math.max(0, Math.ceil((b.x0 - b.y1) * 16 + ORIGIN_X - left - 0.5)), Math.min(W - 1, Math.floor((b.x1 - b.y0) * 16 + ORIGIN_X - left - 0.5))];
  const box = (b: Box, z0: number, z1: number, shade: Shade, start = 0, end = W) => {
    const [from, to] = columns(b);
    for (let X = Math.max(from, start); X <= Math.min(to, end); X++) {
      const u = (X + left + 0.5 - ORIGIN_X) / 16;
      const [s0, s1] = span(b, u);
      if (s1 <= s0) continue;
      const face = 2 * b.x1 - u < 2 * b.y1 + u ? RIGHT : LEFT;
      const foot = s1 * 8 + ORIGIN_Y - top;
      const Y1 = Math.min(H - 1, Math.floor(foot - z0 - 0.5));
      for (let Y = Math.max(0, Math.ceil(s0 * 8 + ORIGIN_Y - top - z1 - 0.5)); Y <= Y1; Y++) {
        const z = foot - Y - 0.5;
        if (z < z1) put(X, Y, z, shade(face, (u + s1) / 2, (s1 - u) / 2, z, X, Y));
        else {
          const s = (Y + top + 0.5 - ORIGIN_Y + z1) / 8;
          put(X, Y, z1, shade(TOP, (u + s) / 2, (s - u) / 2, z1, X, Y));
        }
      }
    }
  };
  /** 처마 높이 z0에서 안쪽으로 한 칸에 rise(px)씩 솟는 지붕. hip이면 네 면, 아니면 긴 변의 두 면이고 짧은 변은 곧게 선다. 넷보다 가파르지 않다(rise < 16). */
  const roof = (b: Box, z0: number, rise: number, hip: boolean, far: number, tone: readonly number[]) => {
    const wideX = b.x1 - b.x0 >= b.y1 - b.y0;
    const [from, to] = columns(b);
    const peak = z0 + (Math.min(b.x1 - b.x0, b.y1 - b.y0) / 2) * rise;
    for (let X = from; X <= to; X++) {
      const u = (X + left + 0.5 - ORIGIN_X) / 16;
      const [s0, s1] = span(b, u);
      if (s1 <= s0) continue;
      const Y1 = Math.min(H - 1, Math.floor(s1 * 8 + ORIGIN_Y - top - z0 + 2.5));
      for (let Y = Math.max(0, Math.ceil(s0 * 8 + ORIGIN_Y - top - peak - 0.5)); Y <= Y1; Y++) {
        const v0 = (Y + top + 0.5 - ORIGIN_Y) / 8;
        // 앞을 보는 면마다 그 픽셀이 지붕 안에 드는 가장 높은 자리
        let s = s1;
        let face = -1;
        if (hip || !wideX) {
          const a = (z0 + 8 * v0 + rise * (b.x1 - u / 2)) / (8 + rise / 2);
          if (a < s) (s = a), (face = 1);
          const c = (z0 + 8 * v0 + rise * (u / 2 - b.x0)) / (8 - rise / 2);
          if (c < s) (s = c), (face = 2);
        }
        if (hip || wideX) {
          const a = (z0 + 8 * v0 + rise * (b.y1 + u / 2)) / (8 + rise / 2);
          if (a < s) (s = a), (face = 0);
          const c = (z0 + 8 * v0 + rise * (-u / 2 - b.y0)) / (8 - rise / 2);
          if (c < s) (s = c), (face = 3);
        }
        const z = (s - v0) * 8;
        const vx = (u + s) / 2;
        const vy = (s - u) / 2;
        if (s < s0) continue;
        if (z < z0) {
          // 처마 끝: 둥근 막새가 줄지어 있다.
          const s2 = s1;
          const z2 = (s2 - v0) * 8;
          if (z2 < z0 - 3 || z2 > z0) continue;
          const a = Math.floor((2 * b.x1 - u < 2 * b.y1 + u ? (s2 - u) / 2 : (u + s2) / 2) * 16 + 4096);
          put(X, Y, z2, mist(a % 4 < 2 ? tone[3] : tone[0], z2, far, X, Y));
          continue;
        }
        const along = Math.floor((face === 0 || face === 3 ? vx : vy) * 16 + 4096);
        const up = z - z0;
        let c = tone[along % 4 === 0 ? 0 : along % 4 === 3 ? 2 : 1];
        if (Math.floor(up * 1.3) % 6 === 0) c = mul(c, 0.8);
        // 용마루와 모서리는 밝은 기와로 마감한다.
        if (peak - z < 1.6 || (hip && Math.abs(Math.min(b.x1 - vx, vx - b.x0) - Math.min(b.y1 - vy, vy - b.y0)) < 0.09)) c = tone[3];
        else c = mul(c, face === 0 ? 1.1 : face === 1 ? 0.82 : face === 2 ? 1.02 : 0.92);
        put(X, Y, z, mist(c, z, far, X, Y));
      }
    }
  };
  const toView = (x0: number, y0: number, x1: number, y1: number): Box => {
    const a = turnPoint(x0, y0, r, size);
    const b = turnPoint(x1, y1, r, size);
    return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
  };
  const glowAt = (vx: number, vy: number) => {
    const p = turnPoint(vx, vy, back, size);
    return hues.read(p.x, p.y, hue);
  };
  const warm = (c: number, glow: number, k: number) => (c >= 0 && glow > 0.02 ? mix(c, (Math.min(255, (hue[0] / glow) * 235) << 16) | (Math.min(255, (hue[1] / glow) * 235) << 8) | Math.min(255, (hue[2] / glow) * 235), Math.min(0.55, glow * k)) : c);

  // 바탕: 붉은 안개가 가로로 길게 겹친 틈. 위(먼 쪽)로 갈수록 조금 밝다.
  for (let Y = 0; Y < H; Y++) {
    const lift = 0.5 - (Y / H) * 0.32;
    for (let X = 0; X < W; X++) {
      const v = noise((X + left) / 230 + 40, (Y + top) / 46 + 40, 61) * 0.7 + noise((X + left) / 70 + 40, (Y + top) / 15 + 40, 62) * 0.3;
      dst[X + Y * W] = pack(mix(DEEP, MIST, steps(clamp((v - 0.32) * 1.5) * lift * 1.5, X, Y)));
    }
    if ((Y & 7) === 7 && late()) {
      yield;
      t0 = performance.now();
    }
  }

  const lands: { x: number; y: number }[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!hill.isOutside(x, y)) lands.push({ x: x + 0.5, y: y + 0.5 });
  const edges = lands.filter(({ x, y }) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a < 0 || y + b < 0 || x + a >= size || y + b >= size || hill.isOutside(Math.floor(x + a), Math.floor(y + b))));
  const ways = city.ways.map(([x0, y0, x1, y1, side]) => {
    const [dx, dy] = side === 'north' ? [0, -1] : side === 'south' ? [0, 1] : side === 'west' ? [-1, 0] : [1, 0];
    return { x0: dx < 0 ? x0 - WAY : dx > 0 ? x1 : x0, x1: dx > 0 ? x1 + WAY : dx < 0 ? x0 : x1, y0: dy < 0 ? y0 - WAY : dy > 0 ? y1 : y0, y1: dy > 0 ? y1 + WAY : dy < 0 ? y0 : y1, dx, dy };
  });
  /** 네모에서 가장 가까운 땅까지(칸). 길이 이어지는 자리도 땅으로 친다. */
  const gapTo = (x0: number, y0: number, x1: number, y1: number) => {
    let best = 99;
    for (const c of edges) best = Math.min(best, Math.hypot(Math.max(x0 - c.x, 0, c.x - x1), Math.max(y0 - c.y, 0, c.y - y1)) - 0.5);
    for (const w of ways) best = Math.min(best, Math.hypot(Math.max(x0 - w.x1, 0, w.x0 - x1), Math.max(y0 - w.y1, 0, w.y0 - y1)) + 0.6);
    return best;
  };

  // 아랫도시: 지붕이 겹겹이 솟는다. 가까운 것은 마당보다 낮고, 멀수록 높아지며 안개에 묻힌다.
  const TILE = [0x141317, 0x25242a, 0x302e35, 0x4b4850];
  const WALLS = [0x2e2b30, 0x37333a, 0x29262b];
  const body = (one: number, far: number, z0: number, lights: boolean): Shade => (face, vx, vy, z, X, Y) => {
    const along = Math.floor((face === LEFT ? vx : vy) * 16 + 4096);
    const down = z0 - z;
    let c = mul(WALLS[Math.floor(one * 3)], face === LEFT ? 1.12 : 0.8);
    if (down < 3) c = 0x141216;
    else if (along % 12 === 0) c = mul(c, 0.62);
    // 드문드문 불 켜진 창
    else if (lights && down > 5 && down < 12 && along % 12 > 3 && along % 12 < 9 && hash2(Math.floor(along / 12), Math.floor(one * 999)) > 0.72) return mist(along % 12 === 6 ? 0x5a1a1e : 0xb8343a, 0, far * 0.8, X, Y);
    return mist(c, z, Math.max(far, smooth(4, 52, down)), X, Y);
  };
  for (let j = -26; j < size + 26; j += 5) {
    for (let i = -26; i < size + 26; i += 5) {
      const h = (k: number) => hash2(i * 7 + seed * 13 + k * 31 + 900, j * 11 + k * 17 + 900);
      const long = h(1) > 0.5;
      const w = long ? 3.4 + h(2) * 1.4 : 2 + h(2) * 1.2;
      const d = long ? 2 + h(3) * 1.2 : 3.4 + h(3) * 1.4;
      const x = i + h(4) * (4.7 - w) * 0.9;
      const y = j + h(5) * (4.7 - d) * 0.9;
      const gap = gapTo(x, y, x + w, y + d);
      if (gap < 2 || h(6) < 0.12) continue;
      const far = clamp((gap - 3) * 0.04);
      if (far > 0.94) continue;
      const eave = Math.min(-58 + gap * 5.2 + h(7) * 26, gap * 9 - 34);
      const b = toView(x, y, x + w, y + d);
      box(b, eave - 56, eave, body(h(8), far, eave, true));
      roof({ x0: b.x0 - 0.45, y0: b.y0 - 0.45, x1: b.x1 + 0.45, y1: b.y1 + 0.45 }, eave, 10, true, far, TILE);
      // 몇 채는 위에 작은 층을 하나 더 얹는다.
      if (h(9) > 0.74 && gap > 5) {
        const up = eave + 12;
        const c = { x0: b.x0 + 0.65, y0: b.y0 + 0.65, x1: b.x1 - 0.65, y1: b.y1 - 0.65 };
        box(c, eave, up + 8, body(h(10), far, up + 8, true));
        roof({ x0: c.x0 - 0.4, y0: c.y0 - 0.4, x1: c.x1 + 0.4, y1: c.y1 + 0.4 }, up + 8, 11, true, far, TILE);
      }
      if (late()) {
        yield;
        t0 = performance.now();
      }
    }
  }
  yield;

  /** 난간과 그 밑의 축대 한 점 */
  const kerb = (f: number, along: number, z: number, cap: number, lift: number, far: number, X: number, Y: number, span = 0, half = 0) => {
    // 네 칸마다 작은 기둥돌
    if (f === TOP) return mist(mul(along % 64 < 7 ? 0x9a9496 : 0x7d777a, along % 32 === 16 ? 0.7 : 1), 9, far, X, Y);
    if (z > cap - 2) return mist(mul(0x8b8587, f === LEFT ? 1 : 0.8), 9, far, X, Y);
    if (half && z < -26) {
      // 다리 밑의 홍예: 안은 어둡고 깊을수록 붉은 안개가 비친다. span은 그 홍예의 가운데에서 잰 px
      const a = Math.abs(span);
      const arch = a < half ? -34 - (half - Math.sqrt(half * half - a * a)) : -999;
      if (z < arch) return mist(mix(0x140c0f, 0x4a181e, clamp((-z - 40) / 80)), z + 20, far, X, Y);
      if (z < arch + 7) return mist(mul(Math.floor(a) % 9 === 0 ? 0x2f2c32 : 0x6d686e, f === LEFT ? 1 : 0.8), z, far, X, Y);
    }
    const wide = along % 64 < 9 ? 1.14 : along % 64 === 9 ? 0.6 : 1;
    return mist(mul(ledgeSide(along, Math.floor(cap - z)), (f === LEFT ? FACE_LEFT : FACE_RIGHT) * wide), z + lift, far, X, Y);
  };

  // 담: 뒤에 오는 변만 선다. 먼저 어디에 설지 정한다(그 뒤에 걷는 땅이 있으면 비운다).
  const walls = city.walls.flatMap((wall) => {
    const upright = wall.side === 'east' || wall.side === 'west';
    const inward = wall.side === 'east' || wall.side === 'south' ? -1 : 1;
    const face = turnPoint(upright ? inward : 0, upright ? 0 : inward, r, 0);
    if (face.x + face.y < 0) return [];
    const at = (t: number) => {
      const v = upright ? turnPoint(wall.at, t, r, size) : turnPoint(t, wall.at, r, size);
      return { X: (v.x - v.y) * 16, Y: (v.x + v.y) * 8, s: v.x + v.y };
    };
    const behindLand = lands.map((c) => {
      const v = turnPoint(c.x, c.y, r, size);
      return { X: (v.x - v.y) * 16, Y: (v.x + v.y) * 8, behind: (upright ? (wall.at - c.x) * inward : (wall.at - c.y) * inward) > 0 };
    });
    const open = (t: number) => {
      const p = at(t);
      return !behindLand.some((c) => c.behind && Math.abs(c.X - p.X) < 20 && c.Y + 8 > p.Y - wall.high - 18);
    };
    const runs: { from: number; to: number }[] = [];
    let start = -1;
    for (let t = wall.from; t <= wall.to + 0.001; t += 0.25) {
      const ok = open(t);
      if (ok && start < 0) start = t;
      if ((!ok || t + 0.25 > wall.to + 0.001) && start >= 0) {
        const end = ok ? wall.to : t - 0.25;
        if (end - start > 2.2) runs.push({ from: start, to: end });
        start = -1;
      }
    }
    return runs.map((run) => ({ wall, upright, inward, left: face.y > 0, ...run }));
  });
  yield;
  t0 = performance.now();
  // 도시 너머에 선 큰 저울 하나: 들어선 자리에서 볼 때 화면 안이고, 걷는 땅과 길을 가리지 않으며, 담 위로 가장 많이 솟는 자리
  const enter = data.run?.enter?.at;
  const eye = enter && turnPoint(enter[0] + 0.5, enter[1] + 0.5, r, size);
  const spans = walls.map(({ wall, upright, from, to }) => [from, to].map((t) => (upright ? turnPoint(wall.at, t, r, size) : turnPoint(t, wall.at, r, size))).map((v) => ({ u: v.x - v.y, s: v.x + v.y, high: wall.high })));
  const seen = lands.map((c) => turnPoint(c.x, c.y, r, size)).map((v) => ({ u: v.x - v.y, s: v.x + v.y }));
  let place: { u: number; s: number; score: number } | null = null;
  for (let ds = -8; eye && !data.run?.scale && ds <= 6; ds++) {
    if (late()) {
      yield;
      t0 = performance.now();
    }
    for (let du = -10; du <= 10; du++) {
      const s = eye.x + eye.y + ds;
      const u = eye.x - eye.y + du;
      const p = turnPoint((u + s) / 2, (s - u) / 2, back, size);
      if (gapTo(p.x, p.y, p.x, p.y) < 2.4 || seen.some((c) => Math.abs(c.u - u) < 4 && c.s < s && (s - c.s) * 8 < 150)) continue;
      let shown = 121;
      for (const [a, b] of spans) {
        if (u + 3 < Math.min(a.u, b.u) || u - 3 > Math.max(a.u, b.u)) continue;
        const at = a.s + (b.s - a.s) * clamp((u - a.u) / (b.u - a.u || 1));
        if (at > s) shown = Math.min(shown, 121 - (a.high + 16 - (at - s) * 8));
      }
      const score = shown - Math.max(0, Math.abs(du) - 8) * 12 - Math.abs(ds + 6);
      if (shown > 44 && (!place || score > place.score)) place = { u, s, score };
    }
  }
  if (place) {
    const mid = Math.round(place.u * 16 + ORIGIN_X - left);
    const foot = Math.round(place.s * 8 + ORIGIN_Y - top);
    for (let Y = Math.max(0, foot - 122); Y < Math.min(H, foot + SINK); Y++) {
      for (let X = Math.max(0, mid - 54); X < Math.min(W, mid + 54); X++) {
        const c = balanceAt(X - mid, foot - Y);
        if (c >= 0) put(X, Y, foot - Y, mist(c, foot - Y, 0.3, X, Y));
      }
    }
  }
  yield;
  const walled = (x: number, y: number, side: string) => walls.some(({ wall, upright, from, to }) => wall.side === side && Math.abs((upright ? x : y) - wall.at) < 0.6 && (upright ? y : x) > from - 0.1 && (upright ? y : x) < to + 0.1);

  // 마당 둘레: 난간과 그 밑의 축대. 앞에 온 난간은 발목보다 낮다.
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(Math.floor(x), Math.floor(y));
  const rim = (x: number, y: number, dx: number, dy: number) => land(x, y) && !land(x + dx, y + dy);
  const SIDES = [['east', 1, 0], ['west', -1, 0], ['south', 0, 1], ['north', 0, -1]] as const;
  for (const c of edges) {
    for (const [side, dx, dy] of SIDES) {
      const nx = Math.floor(c.x + dx);
      const ny = Math.floor(c.y + dy);
      if (nx >= 0 && ny >= 0 && nx < size && ny < size && !hill.isOutside(nx, ny)) continue;
      if (ways.some((w) => (dx ? w.dx === dx && c.y > w.y0 && c.y < w.y1 && Math.abs((dx > 0 ? w.x0 : w.x1) - c.x) < 0.6 : w.dy === dy && c.x > w.x0 && c.x < w.x1 && Math.abs((dy > 0 ? w.y0 : w.y1) - c.y) < 0.6))) continue;
      const face = turnPoint(dx, dy, r, 0);
      const front = face.x + face.y > 0;
      const lift = hill.levelAt(Math.floor(c.x), Math.floor(c.y)) * 18;
      if (!front && walled(c.x + dx * 0.5, c.y + dy * 0.5, side)) continue;
      const ex = c.x + dx * 0.5;
      const ey = c.y + dy * 0.5;
      const b = toView(dx ? Math.min(ex, ex + dx * KERB) : c.x - 0.5 - (dy ? 0.01 : 0), dy ? Math.min(ey, ey + dy * KERB) : c.y - 0.5, dx ? Math.max(ex, ex + dx * KERB) : c.x + 0.5 + 0.01, dy ? Math.max(ey, ey + dy * KERB) : c.y + 0.5);
      const cap = front ? KERB_FRONT : KERB_BACK;
      // 다리면 이 변이 곧게 이어진 처음과 끝을 찾아 홍예를 고르게 나눈다.
      let start = dx ? c.y - 0.5 : c.x - 0.5;
      let end = start + 1;
      if (city.bridge) {
        while (rim(dx ? c.x : start - 0.5, dx ? start - 0.5 : c.y, dx, dy)) start--;
        while (rim(dx ? c.x : end + 0.5, dx ? end + 0.5 : c.y, dx, dy)) end++;
      }
      const wide = (end - start) / Math.max(1, Math.round((end - start) / 4.5));
      const arched = city.bridge && end - start >= 3 ? wide * 5.8 : 0;
      box(b, front ? -SINK : -2, cap, (f, vx, vy, z, X, Y) => {
        const p = turnPoint(vx, vy, back, size);
        const along = Math.floor((f === TOP ? (dx ? p.y : p.x) : f === LEFT ? vx : vy) * 16 + 4096);
        const glow = glowAt(vx, vy);
        return warm(kerb(f, along, z, cap, lift, 0, X, Y, ((((dx ? p.y : p.x) - start) % wide) - wide / 2) * 16, arched), glow, f === TOP ? 0.4 : z > -10 ? 0.3 : 0);
      });
    }
    if (late()) {
      yield;
      t0 = performance.now();
    }
  }
  yield;

  // 담과 그 양 끝의 기둥
  const CAP = [0x17161a, 0x2f2d34, 0x3d3a42, 0x625e67];
  const pillar = (x: number, y: number, high: number) => {
    const b = toView(x - 0.42, y - 0.42, x + 0.42, y + 0.42);
    box(b, -SINK, high, (f, vx, vy, z, X, Y) => {
      const along = Math.floor((f === LEFT ? vx - b.x0 : vy - b.y0) * 16);
      const c = z > high - 4 ? 0x232126 : along < 1 || along > 12 ? 0x2f2c32 : Math.floor(z + 400) % 13 === 0 ? 0x322f35 : 0x55515a;
      return warm(mist(mul(c, f === LEFT ? 1 : 0.76), z, 0, X, Y), glowAt(vx, vy), Math.exp(-((z / 50) ** 2)) * 0.5);
    });
    roof({ x0: b.x0 - 0.26, y0: b.y0 - 0.26, x1: b.x1 + 0.26, y1: b.y1 + 0.26 }, high, 14, true, 0, CAP);
  };
  for (const { wall, upright, inward, from, to, left: lit } of walls) {
    const { at, high, marks } = wall;
    const outer = at - inward * THICK;
    const [n0, n1] = [Math.min(at, outer), Math.max(at, outer)];
    const b = upright ? toView(n0, from, n1, to) : toView(from, n0, to, n1);
    const face = lit ? LEFT : RIGHT;
    const spots = marks.filter(([kind, t]) => t - MARKS[kind][0] / 32 > from && t + MARKS[kind][0] / 32 < to);
    const brick: Shade = (f, vx, vy, z, X, Y) => {
      const p = turnPoint(vx, vy, back, size);
      const t = upright ? p.y : p.x;
      const along = Math.floor(t * 16 + 4096);
      if (f !== face || z < 0) return mist(mul(0x35323a, f === LEFT ? 0.9 : 0.68), z, 0, X, Y);
      let c = -1;
      for (const [kind, mt, up = 0] of spots) if (c < 0) c = markAt(kind, Math.round((t - mt) * 16), Math.floor(z) - up);
      const glow = glowAt(vx + (lit ? 0 : 0.8), vy + (lit ? 0.8 : 0));
      const bright = Math.exp(-((z / 58) ** 2));
      if (c >= 0) return warm(mul(c, lit ? 1 : 0.86), glow * bright, 0.22);
      const top2 = high - z;
      if (top2 < 4) c = 0x141316;
      else if (top2 < 9) c = along % 16 === 8 && top2 > 5 && top2 < 8 ? 0x8d8a92 : top2 < 5 ? 0x4e4b53 : 0x34323a;
      else if (z < 15) c = z >= 13 ? 0x7d787c : ledgeSide(along, Math.floor(14 - z) + 5);
      else {
        // 검은 벽돌
        const row = Math.floor(z / 6);
        const cell = along + (row & 1) * 6;
        const one = hash2(Math.floor(cell / 12), row);
        c = cell % 12 === 0 || Math.floor(z) % 6 === 0 ? 0x1e1d21 : one > 0.9 ? 0x413e46 : one > 0.5 ? 0x322f36 : 0x2b292f;
      }
      return warm(mul(c, lit ? 1.06 : 0.82), glow * bright, 0.62);
    };
    // 긴 담은 세로로 잘라 조금씩 굽는다.
    const [c0, c1] = columns(b);
    for (let X = c0; X <= c1; X += 24) {
      box(b, -SINK, high, brick, X, X + 23);
      if (late()) {
        yield;
        t0 = performance.now();
      }
    }
    roof({ x0: b.x0 - (upright === (r % 2 === 0) ? EAVE : 0), x1: b.x1 + (upright === (r % 2 === 0) ? EAVE : 0), y0: b.y0 - (upright === (r % 2 === 0) ? 0 : EAVE), y1: b.y1 + (upright === (r % 2 === 0) ? 0 : EAVE) }, high, 14, false, 0, CAP);
    for (const t of [from, to]) {
      const mid = at - inward * 0.36;
      if (upright) pillar(mid, t, high + 5);
      else pillar(t, mid, high + 5);
    }
    if (late()) {
      yield;
      t0 = performance.now();
    }
  }
  yield;

  // 이어지는 길: 바닥과 같은 돌길이 점점이 안개로 사라진다. 뒤에 비치는 것이 다 그려진 다음에 놓는다.
  const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 1, foot: 1, path: -1, wide: 0.5, fine: 0.5, stone: false, grass: false, dirt: false, hue };
  const half = data.pathHalf ?? 1;
  for (const way of ways) {
    const b = toView(way.x0, way.y0, way.x1, way.y1);
    const gone = (vx: number, vy: number) => {
      const p = turnPoint(vx, vy, back, size);
      const t = way.dx > 0 ? p.x - way.x0 : way.dx < 0 ? way.x1 - p.x : way.dy > 0 ? p.y - way.y0 : way.y1 - p.y;
      return smooth(0.4, WAY - 0.7, t);
    };
    box(b, -SINK, 0, (face, vx, vy, z, X, Y) => {
      const k = gone(vx, vy);
      ghost = k;
      if (face !== TOP) return mist(mul(ledgeSide(Math.floor((face === LEFT ? vx : vy) * 16) + 4096, Math.floor(-z)), face === LEFT ? FACE_LEFT : FACE_RIGHT), z, k * 0.8, X, Y);
      const p = turnPoint(vx, vy, back, size);
      point.gx = p.x;
      point.gy = p.y;
      point.sx = X + left;
      point.sy = Y + top;
      point.path = half - data.paths.reduce((best, line) => Math.min(best, lineGap(line, p.x, p.y)), 9);
      point.glow = hues.read(p.x, p.y, hue);
      return mix(hell.ground(point), HAZE, k * 0.35);
    });
    for (const side of [-1, 1]) {
      const face2 = turnPoint(way.dy ? side : 0, way.dx ? side : 0, r, 0);
      const cap = face2.x + face2.y > 0 ? KERB_FRONT : KERB_BACK;
      const rail = way.dx ? toView(way.x0, side < 0 ? way.y0 - KERB : way.y1, way.x1, side < 0 ? way.y0 : way.y1 + KERB) : toView(side < 0 ? way.x0 - KERB : way.x1, way.y0, side < 0 ? way.x0 : way.x1 + KERB, way.y1);
      box(rail, cap === KERB_FRONT ? -SINK : -2, cap, (f, vx, vy, z, X, Y) => {
        const k = gone(vx, vy);
        ghost = k;
        const p = turnPoint(vx, vy, back, size);
        const along = Math.floor((f === TOP ? (way.dx ? p.x : p.y) : f === LEFT ? vx : vy) * 16 + 4096);
        const t = Math.abs(way.dx ? p.x - (way.dx > 0 ? way.x0 : way.x1) : p.y - (way.dy > 0 ? way.y0 : way.y1));
        return kerb(f, along, z, cap, 0, k * 0.8, X, Y, ((t % 4) - 2) * 16, city.bridge ? 23 : 0);
      });
    }
    if (late()) {
      yield;
      t0 = performance.now();
    }
  }
  yield;

  for (let y = 0; y < H; y++) {
    fade(dst, y);
    if ((y & 63) === 63) yield;
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  yield;
  for (let y = 0; y < H; y += 160) {
    ctx.putImageData(image, 0, 0, 0, y, W, Math.min(160, H - y));
    yield;
  }
  return canvas;
}

/** 보는 방향 r에서 뒤에 선 담의 바로 뒤라 담에 가리는 자리인지 */
export function behindCity(walls: readonly CityWall[], r: number, x: number, y: number) {
  return walls.some(({ side, at, from, to }) => {
    const upright = side === 'east' || side === 'west';
    const inward = side === 'east' || side === 'south' ? -1 : 1;
    const face = turnPoint(upright ? inward : 0, upright ? 0 : inward, r, 0);
    const behind = (at - (upright ? x : y)) * inward;
    const along = upright ? y : x;
    return face.x + face.y > 0 && behind > 0 && behind < 16 && along > from - 12 && along < to + 12;
  });
}
