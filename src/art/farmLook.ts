import { orchardOpen, ORCHARD_FARM_ROW } from '../game/orchardGate';
import { ranchOpen } from '../game/ranchGate';
import { isPlot } from '../game/farm';
import { FARM_KNOLL, FARM_MAX_LEVEL, FARM_PAD, FARM_POND, farmRoads, FARM_SPAN, FARM_STREAM, FARM_STREAM_HALF, FARM_ZONES, Zone } from '../game/farmLand';
import { FARM_PROPS, isGate, plotFenceStyle } from '../game/farmLayout';
import { TILE_W } from '../config';
import { ORIGIN_X } from '../iso';
import { FIELD_W, fieldAt, fieldPatternSteps, screenStep, TRACK, type FieldPattern } from './fieldPattern';
import { frac, hash2, type Color } from './pixels';
import { TOWN_TONES } from './townPalette';

/**
 * 농장의 땅 그림(2026-12-24 농장 다시 디자인). 맵 안 바닥(farmGround, workGround.ts가 구움)과 맵 밖 들판(farmBeyond, farmOutland.ts가 구움)의 색을
 * 고른다. 두 그림이 같은 무늬(fieldPattern.ts)를 같은 화면 자리로 읽어 맵 가장자리에서 이어진다. 보기 방향과 상관없이 같은 땅이다.
 * - 구획 25개는 울타리 종류(farmLayout.ts fenceStyle)마다 아직 안 산 땅의 풀과 둑이 다르다. 산 땅은 FarmField의 밭 타일과 작물이 덮는다.
 * - 구획 사이 길은 모두 밟아 다져진 흙길이다(2026-12-29 사용자 "돌로 되있으면 안되지않아"). 큰길(16~17)이 넓고, 샛길(8~9, 32~33) 가운데에는 풀이 남는다.
 * - 앞쪽 띠: 포탈 앞 흙 마당, 모퉁이 건초 마당, 꽃과 채소 소품 밑의 흙 두둑. 뒤쪽 가장자리: 꽃 띠(소품 없음).
 * - 크리스마스(snow)에는 눈 덮인 땅이다. 길은 언 진흙에 녹다 만 눈, 안 산 땅은 고랑 그늘이 진 눈이라 밭 타일과 작물이 또렷하다.
 * 색과 무늬는 모두 제가 정한 것이다.
 */

/** 부드러운 값 잡음(0~1, workGround.ts noise와 같은 셈) */
function vnoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const s = seed * 7919;
  const a = hash2(xi + s, yi);
  const b = hash2(xi + 1 + s, yi);
  const c = hash2(xi + s, yi + 1);
  const d = hash2(xi + 1 + s, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** 가을 물과 겨울 얼음의 색 */
const ICE = [0x86b4d3, 0x97c2dc, 0xa9cfe4, 0xbcdcec];

const { herbs, mus, gravel, powder, trace, straw, petals } = TOWN_TONES;

const LANE_KIND = [2, 0, 1, 2, 1] as const; // 0 큰길, 1 흙길, 2 가운데 풀이 남은 샛길 (8~9, 16~17, 24~25, 32~33, 40~41)
const laneOf = (v: number) => (v >= 2 && v <= 41 && (v - 2) % 8 >= 6 ? (v - 2) >> 3 : -1);
const BEDS = /fm-(tulips|daisies|lavender|sunflower|cabbage|tomato|pumpkins|berry|wheat)$/;

const K_PLOT = 0;
const K_LANE = 1;
const K_MEADOW = 2;
const K_PLAZA = 3;
const K_YARD = 4;
const K_BED = 5;
const K_BORDER = 6;

/** 화면 위쪽이 월드의 어느 쪽인지(패인 자리의 그늘과 빛) */
const ups = [0, 1, 2, 3].map((back) => screenStep(0, -8, back));

/** 맵 안 바닥. 무늬는 시작마을과 같은 것(fieldPattern.ts)이다. */
export function farmGround(size: number, snow: boolean, f: FieldPattern): (gx: number, gy: number, sx: number, sy: number, back?: number) => Color {
  const kinds = new Uint8Array(size * size);
  const near = new Uint8Array(size * size);
  const gates = new Uint8Array(size * size);
  const styles = new Int8Array(size * size);
  const inside = (v: number) => v >= 2 && v <= 41;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = x + y * size;
      const sides: readonly [number, number][] = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
      styles[i] = plotFenceStyle(x, y);
      if (isPlot(x, y)) {
        kinds[i] = K_PLOT;
        continue;
      }
      sides.forEach(([px, py], bit) => {
        if (!isPlot(px, py)) return;
        near[i] |= 1 << bit;
        if (isGate(px, py)) gates[i] |= 1 << bit;
      });
      if ((laneOf(x) >= 0 && inside(y)) || (laneOf(y) >= 0 && inside(x))) kinds[i] = K_LANE;
      else if (x <= 6 && y >= 42) kinds[i] = K_PLAZA;
      else if (x >= 42 && y >= 42) kinds[i] = K_YARD;
      else if (x < 2 || y < 2) kinds[i] = K_BORDER;
      else kinds[i] = K_MEADOW;
    }
  }
  for (const { sprite, x, y } of FARM_PROPS) if (BEDS.test(sprite) && kinds[x + y * size] === K_MEADOW) kinds[x + y * size] = K_BED;

  const earth = TRACK[snow ? 1 : 0];
  const orchardPath = orchardOpen();
  const ranchPath = ranchOpen();
  /** 심을 수 있는 땅: 이랑이 진 묵은 밭. 칸마다 가는 고랑으로 나뉘고 모서리 넷에 하나꼴로 말뚝이 선다. */
  const plot = (gx: number, gy: number, at: number, style: number): Color => {
    const fx = frac(gx);
    const fy = frac(gy);
    const rag = f.rag[at];
    const corner = Math.max(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy));
    if (corner < 0.12 && !((Math.round(gx) | Math.round(gy)) & 1)) return corner < 0.07 ? (snow ? straw[0] : gravel[0]) : snow ? powder[8] : gravel[5];
    const n = f.drift[at];
    const row = frac((style === 4 ? fx : fy) * 3);
    const tuft = f.verge[at];
    if (Math.min(fx, 1 - fx, fy, 1 - fy) < 0.045 && rag > -0.12) return snow ? powder[3] : herbs[1];
    if (snow) {
      // 눈 밑으로 이랑이 비치고, 고랑에는 그루터기가 드문드문 남는다.
      if (row < 0.24) return rag > 0.36 ? straw[n > 0 ? 2 : 1] : powder[n < -0.3 ? 3 : n < 0.35 ? 4 : 5];
      return rag > (n < -0.5 ? 0.1 : 0.42) ? tuft : powder[row > 0.75 && n > -0.2 ? 7 : n < -0.1 ? 5 : 6];
    }
    if (rag > (n < -0.2 ? 0 : 0.2)) return tuft;
    if (row < 0.22) return rag < -0.36 ? gravel[0] : herbs[n < 0 ? 1 : 2];
    return (n > 0.1 ? mus : herbs)[row > 0.75 ? 5 : n < -0.4 ? 3 : 4];
  };
  /** 바퀴 자국: 위쪽 벽은 그늘, 바닥은 젖어 어둡고, 아래쪽 턱은 볕을 받는다. 자국 밖이면 −1 */
  const rut = (off: number, low: boolean, at: number): Color => {
    const s = low ? off : -off;
    const rag = f.rag[at] * 0.05;
    if (s < -0.1 + rag || s > 0.17 + rag) return -1;
    if (s > 0.1 + rag) return snow && f.drift[at] > 0.1 ? powder[5] : earth[4];
    return s < -0.03 ? earth[0] : earth[1];
  };

  return (gx, gy, sx, sy, back = 0) => {
    const cx = gx | 0;
    const cy = gy | 0;
    const i = cx + cy * size;
    const at = fieldAt(sx, sy);
    const rag = f.rag[at];
    const kind = kinds[i];
    if (kind === K_PLOT) return plot(gx, gy, at, styles[i]);
    const fx = frac(gx);
    const fy = frac(gy);
    const up = ups[back];
    // 울타리 밑: 풀이 무성하고, 입구 앞은 밟혀 흙이 드러난다.
    const m = near[i];
    const open = gates[i] !== 0;
    let bank = 9;
    if (m & 1) bank = fx;
    if (m & 2) bank = Math.min(bank, 1 - fx);
    if (m & 4) bank = Math.min(bank, fy);
    if (m & 8) bank = Math.min(bank, 1 - fy);
    if (!open && bank < 0.2 + rag * 0.24) return f.verge[at];
    const soft = () => (bank < 0.42 + rag * 0.5 && !open ? f.verge[at] : f.lawn[at]);
    /** 길 안쪽으로 들어온 깊이. 풀이 삐져나온 가장자리 밑에는 가는 그늘이 진다. */
    const dirt = (deep: number) => (deep < 0 ? soft() : deep < 0.07 ? earth[1] : f.track[at]);
    if (orchardPath && gx < 2.1 && Math.abs(gy - ORCHARD_FARM_ROW - 1) < 1.3) {
      return dirt(1 + rag * 0.4 - Math.abs(gy - ORCHARD_FARM_ROW - 1));
    }
    if (kind === K_LANE) {
      const lx = laneOf(cx);
      const ly = laneOf(cy);
      const kx = lx >= 0 && inside(cy) ? LANE_KIND[lx] : 9;
      const ky = ly >= 0 && inside(cx) ? LANE_KIND[ly] : 9;
      const alongY = kx <= ky;
      const across = (alongY ? gx - (lx * 8 + 8) : gy - (ly * 8 + 8)) - 1;
      const off = Math.abs(across);
      const main = Math.min(kx, ky);
      if (kx !== 9 && ky !== 9) {
        // 네거리: 수레가 돌며 다져져 자국 없이 넓다. 모퉁이에만 풀이 든다.
        const ox = Math.abs(gx - (lx * 8 + 9));
        const oy = Math.abs(gy - (ly * 8 + 9));
        return dirt(1.72 - ox - oy + rag * 0.4);
      }
      if (open) return f.track[at];
      const edge = (main === 0 ? 0.86 : main === 1 ? 0.76 : 0.7) + rag * 0.42 - off;
      if (edge < 0.07) return dirt(edge);
      // 바퀴 자국은 군데군데 끊긴다.
      const low = alongY ? up.x < 0 : up.y < 0;
      const along = alongY ? gy : gx;
      const sway = Math.sin(along * 0.9 + lx * 2 + ly) * 0.045;
      const c = f.drift[at] < (main === 0 ? 0.62 : 0.45) ? rut(across - (across < 0 ? -0.42 : 0.42) - sway, low, at) : -1;
      if (c >= 0) return c;
      // 샛길 가운데에는 풀이 남는다.
      if (main > 0 && off < (main === 2 ? 0.2 : 0.07) + rag * 0.36 && f.drift[at] < 0.5) return main === 2 ? f.lawn[at] : f.verge[at];
      return f.track[at];
    }
    if (kind === K_PLAZA) return dirt(Math.min(6.85 - gx, gy - 42.15) + rag * 0.6);
    if (kind === K_YARD) {
      const deep = Math.min(gx - 42.1, gy - 42.1) + rag * 0.6;
      return deep > 0.07 && rag > 0.36 ? straw[f.drift[at] > 0 ? 4 : 3] : dirt(deep);
    }
    if (kind === K_BED) {
      // 꽃과 채소 밑의 두둑: 갈아 놓은 짙은 흙에 풀 테두리
      const d = Math.max(Math.abs(fx - 0.5), Math.abs(fy - 0.5)) + rag * 0.07;
      if (d > 0.43) return f.verge[at];
      if (snow && f.drift[at] > 0.25) return powder[f.drift[at] > 0.45 ? 6 : 4];
      const row = frac(gx * 4);
      return d > 0.39 || row < 0.24 ? 0x553529 : row > 0.72 ? 0x9f7048 : 0x795034;
    }
    // 목장으로 가는 두 줄: 둘레 길에서 맵 끝까지 밟힌 흙길
    if (ranchPath && gx > 42 && gy > 5.4 && gy < 8.6) {
      const deep = 0.98 + rag * 0.5 - Math.abs(gy - 7 - Math.sin(gx * 1.3) * 0.07);
      if (deep >= 0) return dirt(deep);
      if (deep > -0.24) return f.verge[at];
    }
    if (kind === K_BORDER) return !snow && rag > 0.4 ? petals[f.drift[at] > 0 ? 3 : 2] : f.verge[at];
    return soft();
  };
}

// ───────────────────────────── 맵 밖 들판 ─────────────────────────────

/** 미리 셈한 값 격자의 한 칸 나눔 수 */
const RES = 2;
const LO = -FARM_PAD;
const CELLS = FARM_SPAN + FARM_PAD * 2;
const N = CELLS * RES + 1;
/** 맵 바닥 그림의 왼쪽 끝(월드 픽셀)에서 무늬를 세기 시작한다. */
const SHIFT = FIELD_W * 64 + (FARM_SPAN * TILE_W) / 2 - ORIGIN_X;

export interface FarmBeyond {
  /** 그 자리의 땅 색(높이는 치지 않음) */
  color(gx: number, gy: number, sx: number, sy: number): Color;
  /** 언덕의 단(0~FARM_MAX_LEVEL) */
  level(gx: number, gy: number): number;
  /** 길 가장자리까지(칸, 길 안은 음수) */
  road(gx: number, gy: number): number;
  /** 물 가장자리까지(칸, 물 안은 음수) */
  water(gx: number, gy: number): number;
  /** 밭 종류(Zone)와 그 밭의 번호(없으면 −1) */
  zone(gx: number, gy: number): number;
  zoneIndex(gx: number, gy: number): number;
  /** 맵 틀에서 떨어진 거리(칸) */
  away(gx: number, gy: number): number;
  /** 숲이 시작되는 거리(칸) */
  woods(gx: number, gy: number): number;
}

function segDist(px: number, py: number, pts: readonly (readonly [number, number])[]) {
  let best = 99;
  for (let k = 0; k + 1 < pts.length; k++) {
    const ax = pts[k][0];
    const ay = pts[k][1];
    const dx = pts[k + 1][0] - ax;
    const dy = pts[k + 1][1] - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(px - ax - t * dx, py - ay - t * dy);
    if (d < best) best = d;
  }
  return best;
}

const beyonds = new Map<boolean, FarmBeyond>();

/** 맵 밖 들판의 색 함수를 만든다(길·물까지의 거리를 미리 셈한다, 여러 프레임에 나눠서). 눈 올 때와 아닐 때 하나씩 두고 다시 쓴다. */
export function* farmBeyondSteps(snow: boolean): Generator<void, FarmBeyond, void> {
  const had = beyonds.get(snow);
  if (had) return had;
  const f = yield* fieldPatternSteps(snow);
  const earth = TRACK[snow ? 1 : 0];
  const roads = farmRoads();
  const roadF = new Float32Array(N * N);
  const waterF = new Float32Array(N * N);
  let t0 = performance.now();
  for (let j = 0; j < N; j++) {
    const y = LO + j / RES;
    for (let i = 0; i < N; i++) {
      const x = LO + i / RES;
      let road = 99;
      for (const { points, half } of roads) {
        const d = segDist(x, y, points) - half;
        if (d < road) road = d;
      }
      roadF[i + j * N] = road;
      waterF[i + j * N] = Math.min(segDist(x, y, FARM_STREAM) - FARM_STREAM_HALF, Math.hypot(x - FARM_POND.x, y - FARM_POND.y) - FARM_POND.r);
    }
    if ((j & 7) === 7 && performance.now() - t0 > 2.5) {
      yield;
      t0 = performance.now();
    }
  }
  const zones = new Int8Array(CELLS * CELLS).fill(-1);
  FARM_ZONES.forEach(([x0, y0, x1, y1], index) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) zones[x - LO + (y - LO) * CELLS] = index;
  });
  // 언덕의 단: 가운데에서 멀어질수록 낮고, 가장자리는 잡음으로 굽이진다. 한 칸에 4로 나눈 격자
  const KR = 4;
  const k0x = Math.floor(FARM_KNOLL.x - FARM_KNOLL.r - 2);
  const k0y = Math.floor(FARM_KNOLL.y - FARM_KNOLL.r - 2);
  const kn = Math.ceil(FARM_KNOLL.r * 2 + 4) * KR;
  const levels = new Uint8Array(kn * kn);
  for (let j = 0; j < kn; j++) {
    for (let i = 0; i < kn; i++) {
      const x = k0x + (i + 0.5) / KR;
      const y = k0y + (j + 0.5) / KR;
      const d = Math.hypot(x - FARM_KNOLL.x, y - FARM_KNOLL.y) / FARM_KNOLL.r + (vnoise(x / 2.5, y / 2.5, 41) - 0.5) * 0.2;
      levels[i + j * kn] = d < 0.34 ? FARM_MAX_LEVEL : d < 0.64 ? 2 : d < 0.96 ? 1 : 0;
    }
  }
  yield;

  const sample = (f: Float32Array, gx: number, gy: number) => {
    let x = (gx - LO) * RES;
    let y = (gy - LO) * RES;
    if (x < 0) x = 0;
    else if (x > N - 1.001) x = N - 1.001;
    if (y < 0) y = 0;
    else if (y > N - 1.001) y = N - 1.001;
    const i = x | 0;
    const j = y | 0;
    const fx = x - i;
    const fy = y - j;
    const o = i + j * N;
    const a = f[o];
    const b = f[o + 1];
    const c = f[o + N];
    const d = f[o + N + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const zoneIndex = (gx: number, gy: number) => {
    const x = Math.floor(gx) - LO;
    const y = Math.floor(gy) - LO;
    return x < 0 || y < 0 || x >= CELLS || y >= CELLS ? -1 : zones[x + y * CELLS];
  };
  const level = (gx: number, gy: number) => {
    const i = Math.floor((gx - k0x) * KR);
    const j = Math.floor((gy - k0y) * KR);
    return i < 0 || j < 0 || i >= kn || j >= kn ? 0 : levels[i + j * kn];
  };
  const away = (gx: number, gy: number) => {
    const dx = gx < 0 ? -gx : gx > FARM_SPAN ? gx - FARM_SPAN : 0;
    const dy = gy < 0 ? -gy : gy > FARM_SPAN ? gy - FARM_SPAN : 0;
    return dx && dy ? Math.sqrt(dx * dx + dy * dy) : dx + dy;
  };
  const woods = (gx: number, gy: number) => 19 + vnoise(gx / 6, gy / 6, 51) * 7;

  /** 밭 한 자리. 줄은 월드 칸, 얼룩은 화면 무늬에서 읽는다. 풀밭으로 두면 −1 */
  const field = (kind: number, gx: number, gy: number, at: number, edge: number): Color => {
    const rag = f.rag[at];
    const n = f.drift[at];
    const white = powder[n < -0.3 ? 4 : n < 0.4 ? 5 : 6];
    if (kind === Zone.Yard) return edge + rag * 0.7 < 0.3 ? -1 : rag > 0.42 ? straw[3] : f.track[at];
    if (kind === Zone.Orchard) return !snow && frac(gy / 3) < 0.5 ? f.verge[at] : -1;
    if (edge < 0.28 + rag * 0.2) return f.verge[at];
    if (kind === Zone.Wheat || kind === Zone.Corn) {
      const row = frac(gx * 2.5);
      if (snow) return row < 0.3 && rag > -0.25 ? straw[rag > 0.15 ? 3 : 2] : white;
      if (kind === Zone.Corn) return row < 0.22 ? herbs[0] : rag > 0.4 ? petals[3] : herbs[rag < -0.2 ? 1 : n > 0.2 ? 3 : 2];
      return row < 0.22 ? straw[1] : straw[(n > 0.3 ? 4 : 3) + (rag > 0.36 ? 1 : rag < -0.36 ? -1 : 0)];
    }
    if (kind === Zone.Hay) {
      const band = frac((gx + gy * 0.15) / 1.5) < 0.5;
      if (snow) return rag > 0.42 ? straw[3] : band ? white : f.lawn[at];
      return rag > 0.34 ? straw[4] : mus[(band ? 5 : 4) + (rag < -0.36 ? -1 : 0)];
    }
    if (kind === Zone.Lavender) {
      const row = frac(gy * 1.5);
      if (row > 0.6) return snow ? white : herbs[rag < 0 ? 1 : 2];
      if (snow) return rag > 0.12 ? white : 0x9a90ab;
      return rag > 0.3 ? 0xb8a2cf : rag < -0.25 ? 0x665582 : 0x8c78ab;
    }
    if (kind === Zone.Cabbage) {
      const fx = frac(gx * 2) - 0.5;
      const fy = frac(gy * 2) - 0.5;
      const d = fx * fx + fy * fy + rag * 0.03;
      if (d < 0.09) return snow && d < 0.04 ? powder[7] : d < 0.02 ? 0xd3d88a : d < 0.05 ? 0xa3b45a : 0x6f8440;
      return snow && n > -0.7 ? white : frac(gy * 2) < 0.14 ? 0x553529 : rag > 0.3 ? 0x9f7048 : 0x795034;
    }
    // 해바라기밭
    const fx = frac(gx * 2 + (Math.floor(gy * 2) & 1) * 0.5) - 0.5;
    const fy = frac(gy * 2) - 0.5;
    const d = fx * fx + fy * fy;
    if (snow) return d < 0.03 ? straw[1] : white;
    return d < 0.012 ? 0x6b4630 : d < 0.07 ? petals[d < 0.04 ? 2 : 3] : herbs[rag < 0 ? 1 : 2];
  };

  const color = (gx: number, gy: number, sx: number, sy: number): Color => {
    // 바깥 그림의 (sx, sy)는 월드 픽셀이라 맵 바닥 그림의 왼쪽 끝만큼 옮겨 읽는다(맵 가장자리에서 무늬가 이어진다).
    const at = fieldAt(sx + SHIFT, sy);
    const rag = f.rag[at];
    const n = f.drift[at];
    // 물
    const w = sample(waterF, gx, gy);
    if (w < 0) {
      const pond = Math.hypot(gx - FARM_POND.x, gy - FARM_POND.y) < FARM_POND.r + 0.2;
      if (snow) {
        if (pond) {
          const m = vnoise(gx * 1.2, gy * 1.2, 71);
          if (Math.abs(frac(gx * 0.8 + gy * 0.45 + m) - 0.5) < 0.03) return 0xe4f2fa;
          return w > -0.3 ? 0xdbe9f3 : ICE[Math.min(3, (m * 4) | 0)];
        }
        if (w > -0.28) return rag > -0.1 ? 0xdbe9f3 : 0xb7d3e6;
        return vnoise(gx * 2.5, gy * 0.9, 72) > 0.76 ? 0x7fa9c6 : w > -0.6 ? 0x4a7a9c : 0x2f5f86;
      }
      if (w > -0.16) return 0x9ad0dc;
      if (pond && w < -1.2) {
        // 수련 잎
        const cx = Math.floor(gx * 1.4);
        const cy = Math.floor(gy * 1.4);
        if (hash2(cx + 7, cy + 3) > 0.8) {
          const dx = frac(gx * 1.4) - 0.5;
          const dy = frac(gy * 1.4) - 0.5;
          const d = dx * dx + dy * dy;
          if (d < 0.05) return d < 0.006 && hash2(cx, cy) > 0.5 ? 0xffc0dc : herbs[4];
        }
      }
      const glint = vnoise(gx * (pond ? 1.6 : 2.6), gy * (pond ? 1.6 : 0.9), 72);
      if (glint > 0.78) return 0xa8dcea;
      return w > -0.42 ? 0x68b2cc : w > -0.85 ? 0x3a7fae : glint < 0.25 ? 0x1f4e7a : 0x2a628f;
    }
    if (w < 0.3 + rag * 0.25) return w < 0.12 ? earth[1] : f.verge[at];
    // 길
    const r = sample(roadF, gx, gy) + rag * 0.3;
    if (r < 0) return r > -0.07 ? earth[1] : f.track[at];
    // 밭과 마당
    const zi = zoneIndex(gx, gy);
    if (zi >= 0) {
      const [x0, y0, x1, y1, kind] = FARM_ZONES[zi];
      const c = field(kind, gx, gy, at, Math.min(gx - x0, x1 - gx, gy - y0, y1 - gy));
      if (c >= 0) return c;
    }
    if (r < 0.2 + rag * 0.3) return f.verge[at];
    // 숲 바닥
    if (away(gx, gy) > woods(gx, gy) + rag) return snow ? (n < -0.3 ? trace[1] : f.verge[at]) : rag > 0.3 ? f.verge[at] : herbs[n < -0.2 ? 0 : 1];
    return f.lawn[at];
  };

  const made: FarmBeyond = {
    color,
    level,
    road: (gx, gy) => sample(roadF, gx, gy),
    water: (gx, gy) => sample(waterF, gx, gy),
    zone: (gx, gy) => {
      const zi = zoneIndex(gx, gy);
      return zi < 0 ? -1 : FARM_ZONES[zi][4];
    },
    zoneIndex,
    away,
    woods,
  };
  beyonds.set(snow, made);
  return made;
}
