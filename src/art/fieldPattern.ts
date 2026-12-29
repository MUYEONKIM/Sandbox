import { turnPoint } from '../iso';
import type { Color } from './pixels';
import { TOWN_TONES } from './townPalette';

/**
 * 시작마을의 땅과 같은 색과 도트로 칠하는 바닥 무늬(2026-12-29). 무늬는 화면 축으로 FIELD_W × FIELD_H마다 되풀이되고 맵들이 함께 쓴다.
 * 빛은 늘 화면 왼쪽 위에서 온다: 무늬를 월드가 아니라 화면 자리로 읽으므로 어느 방향으로 돌려도 같다.
 */
export const FIELD_W = 512;
export const FIELD_H = 256;
const SIZE = FIELD_W * FIELD_H;
const { mus, herbs, gravel, autumn, petals, rocks, snowRocks, powder, straw, trace, thaw } = TOWN_TONES;

/** 바닥을 이 무늬로 칠하는 맵. 눈도 무늬에 들어 있어 서리나 눈 얼룩을 따로 얹지 않는다. */
const FIELD_MAPS: ReadonlySet<string> = new Set([
  'farm', 'orchard', 'ranch', 'backhill', 'cityhomes', 'citydown', 'downshops', 'downplaza', 'downalley', 'citytower', 'cityriver', 'riverdock', 'riverbridge', 'citymarket', 'marketyard',
  'fairgate', 'fairround', 'fairwheel', 'citygate', 'citypark', 'cityschool', 'schoolyard', 'schoolback', 'homealley', 'homevilla', 'cityarts', 'artsway',
]);
export const isField = (id: string) => FIELD_MAPS.has(id);

export interface FieldPattern {
  /** 풀밭(겨울에는 풀이 솟은 눈밭) */
  lawn: Int32Array;
  /** 울타리 밑과 길가의 빽빽한 풀 */
  verge: Int32Array;
  /** 자연석 길과, 그 픽셀이 든 돌의 가운데까지(화면 px). 틈이면 id 0 */
  stone: Int32Array;
  stoneId: Uint16Array;
  toX: Int8Array;
  toY: Int8Array;
  /** 밟은 흙길 */
  soil: Int32Array;
  /** 다져진 농장 길: 밭 흙보다 옅은 회갈색. 겨울에는 언 진흙에 눈이 남는다. */
  track: Int32Array;
  /** 포장 위에 떨어진 낙엽(없는 자리는 −1) */
  litter: Int32Array;
  /** 완만한 얼룩 값(대략 −1~1) */
  drift: Float32Array;
  /** 재질이 만나는 가장자리를 뜯는 값(−0.5~0.5) */
  rag: Float32Array;
}

const quick = (x: number, y: number, s = 0) => {
  let h = (Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(s, 19719273)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
const wrapX = (x: number) => x & (FIELD_W - 1);
const wrapY = (y: number) => y & (FIELD_H - 1);
export const fieldAt = (sx: number, sy: number) => wrapX(sx) + wrapY(sy) * FIELD_W;

const TUFTS = [
  ['...2....', '...12.2.', '2..01.1.', '.1.01.0.', '..1010..'],
  ['.32..3.', '.12.2..', '..00...'],
  ['.....2..', '..2..12.', '.21.21..', '..101...', '..000...'],
  ['3...3.2.', '.2.2.21.', '..1010..'],
  ['..2...3.', '...2.2..', '..101...'],
  ['..2....2.', '.12.3.21.', '..12101..', '...000...'],
  ['....22.', '..2.12.', '...01..'],
  ['.2...3..', '.12.2.2.', '..1010..'],
];
const FALLEN = ['........3.....', '.......44.....', '...3...54.4...', '...43.55434...', '.3.5435534.3..', '..33454433443.', '...43333332...', '.34432223323..', '...211122333..', '....1....22...', '...0..........'];

/** 다져진 길의 흙(어두운 색부터). 0~5는 가을, 언 진흙은 겨울 */
export const TRACK = ['78634a 937c60 a98f70 bba182 ccb496 decbae', '5d5047 786757 8d7b69 a08e7a b3a28e c9bba8'].map((t) => t.split(' ').map((c) => parseInt(c, 16)));

const made = new Map<boolean, FieldPattern>();
/** 작업 스레드가 만든 무늬를 넣어 둔다(fieldReady.ts). */
export const keepField = (snow: boolean, pattern: FieldPattern) => void (made.has(snow) || made.set(snow, pattern));

/** 무늬 한 벌(계절마다 한 번 만들어 둔다). 만드는 데 드는 시간은 여러 번에 나눠 쓴다. */
export function* fieldPatternSteps(snow: boolean): Generator<void, FieldPattern, void> {
  const had = made.get(snow);
  if (had) return had;
  const wave = new Float32Array(SIZE);
  const drift = new Float32Array(SIZE);
  const rag = new Float32Array(SIZE);
  const turn = (a: number, b: number, x: number, y: number) => Math.sin(Math.PI * 2 * ((a * x) / FIELD_W + (b * y) / FIELD_H));
  for (let y = 0; y < FIELD_H; y++) {
    for (let x = 0; x < FIELD_W; x++) {
      const i = x + y * FIELD_W;
      const w = turn(7, 1, x, y) * 0.32 + turn(2, -4, x, y) * 0.24 + turn(3, 2, x, y) * 0.27 + turn(14, 7, x, y) * 0.14 + turn(15, -5, x, y) * 0.16;
      wave[i] = w;
      drift[i] = w * 0.81 + turn(3, 1, x, y) * 0.24 + turn(9, 2, x, y) * 0.13 + (quick(x >> 2, y >> 1) - 0.5) * 0.22 + (quick(x >> 1, y, 10) - 0.5) * 0.1;
      rag[i] = (quick(x >> 2, y >> 1, 84) - 0.5) * 0.65 + (quick(x >> 1, y, 85) - 0.5) * 0.35;
    }
    if ((y & 31) === 31) yield;
  }

  const oval = (t: Int32Array, x: number, y: number, w: number, h: number, c: Color) => {
    for (let j = -h; j <= h; j++) {
      const n = Math.round(w * Math.sqrt(1 - (j / (h + 0.36)) ** 2));
      for (let k = -n; k <= n; k++) t[fieldAt(x + k, y + j)] = c;
    }
  };
  const mark = (t: Int32Array, x: number, y: number, art: readonly string[], colors: readonly Color[], flip: boolean) => {
    art.forEach((line, j) => {
      for (let i = 0; i < line.length; i++) if (line[i] !== '.') t[fieldAt(x + (flip ? -1 : 1) * (i - (line.length >> 1)), y + j - art.length)] = colors[Number(line[i])];
    });
  };
  const snowBank = (t: Int32Array, x: number, y: number, n: number) => {
    const span = 8 + Math.floor(n * 12);
    for (let dx = -span; dx < span; dx++) {
      const q = Math.max(0, 1 - (dx / span) ** 2);
      const cut = quick((x + dx) >> 1, y, 14);
      if (cut < 0.11 && q < 0.6) continue;
      const v = y + Math.floor(q * 2 + Math.sin(dx * 0.3 + n * 19) * 0.6);
      const dot = (up: number, c: number) => (t[fieldAt(x + dx, v - up)] = powder[c]);
      if (q > 0.4) dot(-1, 3);
      dot(0, q < 0.3 ? 4 : 2);
      dot(1, 4);
      if (q > 0.26) dot(2, 6);
      if (q > 0.45 || cut > 0.65) dot(3, 7);
      if (q > 0.58 && cut > 0.4) dot(4, 8);
    }
  };
  const boulder = (t: Int32Array, x: number, y: number, n: number) => {
    const c = snow ? snowRocks[2] : rocks[2];
    const w = n > 0.6 ? 7 : 5;
    const h = n > 0.6 ? 4 : 3;
    oval(t, x + 2, y + 1, w + 1, 2, snow ? powder[2] : herbs[0]);
    oval(t, x, y - 1, w, h, c[0]);
    oval(t, x, y - 2, w - 1, h - 1, c[2]);
    oval(t, x - 1, y - 3, w - 2, h - 2, c[4]);
    if (snow) {
      oval(t, x - 1, y - h, w - 2, 1, powder[7]);
      oval(t, x + 1, y - 1, 2, 0, thaw[1]);
    } else {
      oval(t, x - 2, y - 3, 2, 1, herbs[3]);
      oval(t, x - 3, y - 4, 1, 0, herbs[5]);
      oval(t, x + 3, y, 2, 0, herbs[2]);
    }
  };
  /** 풀밭 한 벌. thick이면 풀 무더기가 빽빽하다. */
  const meadow = function* (thick: boolean): Generator<void, Int32Array, void> {
    const t = new Int32Array(SIZE);
    for (let y = 0; y < FIELD_H; y++) {
      for (let x = 0; x < FIELD_W; x++) {
        const i = x + y * FIELD_W;
        if (snow) {
          const s = drift[i] - (thick ? 0.3 : 0);
          t[i] = s < -1.08 ? straw[quick(x >> 1, y, 36) < 0.68 ? 1 : 2] : powder[s < -0.9 ? 1 : s < -0.63 ? 3 : s < -0.25 ? 4 : s < 0.28 ? 5 : s < 0.7 ? 6 : 7];
          continue;
        }
        const a = quick(x >> 2, y >> 1, 4);
        const n = wave[i] + a * 0.51 + quick(x >> 1, y, 23) * 0.36 - 0.44 - (thick ? 0.16 : 0);
        const k = n < -0.75 ? 1 : n < -0.36 ? 2 : n < 0.14 ? 3 : n < 0.54 ? 4 : n < 0.81 ? 5 : 6;
        t[i] = (thick || n < -0.3 || (n < 0 && a > 0.55) ? herbs : mus)[k];
      }
      if ((y & 31) === 31) yield;
    }
    for (let row = 0; row < FIELD_H / 8; row++) {
      for (let col = 0; col < FIELD_W / 32; col++) {
        const x = col * 32 + (row & 1) * 16;
        const y = row * 8;
        const seed = quick(col, row, 221);
        const spot = (s: number) => [x + Math.round((quick(col, row, s) - quick(col, row, s + 40)) * 16), y + Math.round((quick(col, row, s) + quick(col, row, s + 40) - 1) * 8)] as const;
        if (snow) {
          const [dx, dy] = spot(21);
          if (quick(col, row, 80) < 0.24) snowBank(t, dx, dy, quick(col, row, 18));
          if (seed < (thick ? 0.8 : 0.42)) {
            const count = 2 + Math.floor(quick(col, row, 22) * (thick ? 5 : 4));
            for (let a = 0; a < count; a++) {
              const [ax, ay] = spot(a + 2);
              oval(t, ax + 1, ay, 4, 1, powder[2]);
              if (count > 3) oval(t, ax, ay - 1, 3, 1, thaw[1 + Math.floor(quick(col, row, a + 37) * 3)]);
              mark(t, ax, ay + 1, TUFTS[Math.floor(quick(col, row, a + 5) * 8)], [straw[0], straw[1], straw[3], straw[5]], (a & 1) === 1);
              t[fieldAt(ax, ay)] = powder[6];
            }
          }
          if (seed > (thick ? 0.95 : 0.965)) boulder(t, dx, dy, quick(col, row, 1));
          else if (seed > 0.935 && !thick) mark(t, dx, dy + 2, FALLEN, [straw[0], straw[1], straw[2], autumn[2], autumn[3], autumn[4]], seed > 0.95);
          continue;
        }
        for (let h = 0; h < (thick ? 9 : 6); h++) {
          const [ax, ay] = spot(20 + h);
          const n = wave[fieldAt(ax, ay)];
          const g = thick || n < 0 ? herbs : mus;
          const k = n < -0.4 ? 1 : n < 0.35 ? 2 : 3;
          if (h < 3 || n > 0.28 || thick) mark(t, ax, ay, TUFTS[Math.floor(quick(col, row, h + 5) * 8)], [g[k - 1], g[k + 1], g[k + 3], h % 2 ? 0xf4df78 : 0xdbe069], (h & 1) === 1);
          else for (let d = 0; d < 3; d++) t[fieldAt(ax + d, ay - (d >> 1))] = g[k + 2 + (d >> 1)];
        }
        const [dx, dy] = spot(61);
        if (seed > 0.955) mark(t, dx, dy, FALLEN, autumn, seed > 0.98);
        else if (seed < 0.018) boulder(t, dx, dy, quick(col, row, 1));
        else if (seed > 0.85 && seed < 0.88) {
          for (let k = -1; k <= 1; k++) {
            const fx = dx + k * 4;
            const fy = dy + (k & 1);
            oval(t, fx, fy, 2, 1, herbs[1]);
            for (const [ox, oy, c] of [[-1, -3, 2], [1, -3, 2], [0, -4, 2], [0, -2, 2], [0, -3, 3]] as const) t[fieldAt(fx + ox, fy + oy)] = petals[c];
          }
        }
      }
    }
    return t;
  };
  const lawn = yield* meadow(false);
  yield;
  const verge = yield* meadow(true);
  yield;

  // 자연석: 흔들어 놓은 점마다 돌 하나, 넷에 하나는 옆 돌과 합쳐 크다.
  const COLS = FIELD_W / 32;
  const ROWS = FIELD_H / 16;
  const count = COLS * ROWS;
  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const owner = new Uint16Array(count);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const k = c + r * COLS;
      px[k] = (c + 0.5 + (r & 1) * 0.5 + (quick(c, r, 7) - 0.5) * 0.7) * 32;
      py[k] = (r + 0.5 + (quick(c, r, 8) - 0.5) * 0.7) * 16;
      owner[k] = k;
    }
  }
  for (let k = 0; k < count; k++) {
    const side = (k % COLS === COLS - 1 ? k - COLS + 1 : k + 1);
    if (quick(k, 5, 9) < 0.2 && owner[k] === k && owner[side] === side && !owner.some((o, i) => o === k && i !== k)) owner[side] = k;
  }
  const midX = Float32Array.from(px);
  const midY = Float32Array.from(py);
  for (let k = 0; k < count; k++) {
    if (owner[k] === k) continue;
    const o = owner[k];
    midX[o] = px[o] + (((px[k] - px[o] + FIELD_W * 1.5) % FIELD_W) - FIELD_W / 2) / 2;
    midY[o] = (py[o] + py[k]) / 2;
  }
  const stoneId = new Uint16Array(SIZE);
  const toX = new Int8Array(SIZE);
  const toY = new Int8Array(SIZE);
  const near = (d: number, span: number) => d - Math.round(d / span) * span;
  for (let y = 0; y < FIELD_H; y++) {
    const r0 = y >> 4;
    for (let x = 0; x < FIELD_W; x++) {
      const i = x + y * FIELD_W;
      const wx = x + Math.sin(y * 0.442) * 1.1;
      const c0 = x >> 5;
      let best = 1e9;
      let second = 1e9;
      let own = 0;
      for (let dr = -2; dr <= 2; dr++) {
        const r = (r0 + dr + ROWS) % ROWS;
        for (let dc = -2; dc <= 1; dc++) {
          const k = ((c0 + dc + COLS) % COLS) + r * COLS;
          const d = Math.hypot(near(wx - px[k], FIELD_W), near(y - py[k], FIELD_H) * 2) - quick(k, 3, 4) * 5;
          const o = owner[k];
          if (d < best) {
            if (o !== own) second = best;
            best = d;
            own = o;
          } else if (d < second && o !== own) second = d;
        }
      }
      if (second - best < 3.4) continue;
      stoneId[i] = own + 1;
      toX[i] = Math.max(-127, Math.min(127, Math.round(near(midX[own] - x, FIELD_W))));
      toY[i] = Math.max(-127, Math.min(127, Math.round(near(midY[own] - y, FIELD_H))));
    }
    if ((y & 7) === 7) yield;
  }
  const stone = new Int32Array(SIZE);
  for (let y = 0; y < FIELD_H; y++) {
    for (let x = 0; x < FIELD_W; x++) {
      const i = x + y * FIELD_W;
      const id = stoneId[i];
      const is = (dx: number, dy: number) => stoneId[fieldAt(x + dx, y + dy)];
      const n = drift[i];
      if (snow && n + (id ? 0 : 0.2) > 0.62) {
        const crust = n + (id ? 0 : 0.2);
        stone[i] = powder[crust > 1 ? 7 : crust > 0.82 ? 6 : crust > 0.72 ? 5 : 3];
        continue;
      }
      if (!id) {
        const g = quick(x >> 1, y, 15);
        const under = is(0, 1) || is(1, 0);
        if (snow) stone[i] = is(0, -1) || is(-1, 0) ? snowRocks[2][1] : under ? snowRocks[2][2] : n < -0.4 ? snowRocks[2][2] : powder[n < 0 ? 1 : 3];
        else stone[i] = under ? (g < 0.14 ? mus[1] : rocks[0][0]) : is(0, -1) || is(-1, 0) ? rocks[1][0] : g < 0.26 ? mus[1] : g > 0.89 ? mus[4] : mus[quick(x >> 2, y >> 1, 18) > 0.5 ? 2 : 3];
        continue;
      }
      const k = quick(id, 1, 7);
      const c = (snow ? snowRocks : rocks)[k < 0.39 ? 0 : k < 0.72 ? 1 : k < 0.82 ? 2 : 3];
      const base = quick(id, 2, 9) > 0.7 ? 3 : 4;
      const t = quick(x >> 1, y, 14);
      let v: number;
      if (is(0, 1) !== id || is(1, 0) !== id) v = t < 0.75 ? 1 : 2;
      else if (is(0, -1) !== id || is(-1, 0) !== id) v = t < 0.73 ? 5 : 4;
      else if (is(1, 2) !== id) v = 2;
      else if (is(-2, -1) !== id && t > 0.29) v = 5;
      else {
        const u = quick((x + (y >> 2) * 3) >> 2, y >> 1, 41);
        v = u < 0.165 || t < 0.035 ? base - 1 : u > 0.88 && t > 0.33 ? base + 1 : quick(x >> 3, y >> 2, 21) < 0.36 ? 3 : base;
      }
      stone[i] = snow && is(-1, -1) !== id && n > 0.12 ? powder[6] : c[v];
    }
    if ((y & 31) === 31) yield;
  }
  const soil = new Int32Array(SIZE);
  for (let y = 0; y < FIELD_H; y++) {
    for (let x = 0; x < FIELD_W; x++) {
      const i = x + y * FIELD_W;
      const n = quick(x >> 1, y, 60) * 0.28 + quick(x >> 2, y >> 1, 9) * 0.62 + wave[i] * 0.27;
      if (snow) soil[i] = drift[i] > 0.5 ? powder[drift[i] > 0.76 ? 6 : 5] : drift[i] > 0.38 ? powder[3] : trace[drift[i] < -0.74 ? 1 : drift[i] < -0.28 ? 2 : n < 0.45 ? 3 : 4];
      else soil[i] = gravel[n < 0.03 ? 1 : n < 0.37 ? 2 : n < 0.78 ? 3 : n < 0.91 ? 4 : 5];
    }
    if ((y & 63) === 63) yield;
  }
  for (let k = 0; k < 150; k++) {
    const x = Math.floor(quick(k, 1, 31) * FIELD_W);
    const y = Math.floor(quick(k, 2, 31) * FIELD_H);
    oval(soil, x, y, 2, 1, snow ? trace[0] : gravel[0]);
    oval(soil, x, y - 1, 1, 0, snow ? powder[6] : rocks[1][5]);
  }
  yield;
  const track = new Int32Array(SIZE);
  const earth = TRACK[snow ? 1 : 0];
  for (let y = 0; y < FIELD_H; y++) {
    for (let x = 0; x < FIELD_W; x++) {
      const i = x + y * FIELD_W;
      const d = drift[i];
      if (snow && d > 0.42) {
        // 녹다 만 눈: 얇은 가장자리에 푸른 그늘이 진다.
        track[i] = powder[d > 0.8 ? 6 : d > 0.58 ? 5 : d > 0.48 ? 4 : 2];
        continue;
      }
      const n = wave[i] * 0.62 + quick(x >> 3, y >> 1, 9) * 0.3 + quick(x >> 1, y, 60) * 0.26;
      track[i] = earth[n < -0.18 ? 1 : n < 0.2 ? 2 : n < 0.74 ? 3 : 4];
    }
    if ((y & 63) === 63) yield;
  }
  for (let k = 0; k < 230; k++) {
    const x = Math.floor(quick(k, 1, 71) * FIELD_W);
    const y = Math.floor(quick(k, 2, 71) * FIELD_H);
    const t = quick(k, 3, 71);
    if (t < 0.42) {
      // 자갈: 왼쪽 위가 밝고 오른쪽 아래에 그늘이 진다.
      const big = t < 0.12 ? 2 : 1;
      const c = (snow ? snowRocks : rocks)[2];
      oval(track, x + 1, y + 1, big, 1, earth[0]);
      oval(track, x, y, big, big - 1, c[2]);
      oval(track, x, y - 1, big - 1, 0, c[5]);
    } else if (t < 0.74) {
      // 밟혀 패인 자국
      for (let d = 0; d < 5; d++) track[fieldAt(x + d, y)] = earth[1];
      for (let d = 1; d < 5; d++) track[fieldAt(x + d, y + 1)] = earth[4];
    } else if (!snow || t > 0.86) {
      const g = snow ? straw : t < 0.88 ? mus : herbs;
      mark(track, x, y, TUFTS[k & 7], [g[1], g[2], g[4], g[5]], (k & 8) === 0);
    }
  }
  const litter = new Int32Array(SIZE).fill(-1);
  for (let k = 0; k < (snow ? 26 : 60); k++) {
    const x = Math.floor(quick(k, 1, 51) * FIELD_W);
    const y = Math.floor(quick(k, 2, 51) * FIELD_H);
    if (quick(k, 3, 51) < 0.4) mark(litter, x, y, FALLEN, autumn, (k & 1) === 1);
    else for (const [dx, dy, c] of [[0, 0, 3], [1, 0, 4], [2, 0, 2], [1, -1, 5], [0, 1, 1]] as const) litter[fieldAt(x + dx, y + dy)] = autumn[c];
  }
  const pattern: FieldPattern = { litter, lawn, verge, stone, stoneId, toX, toY, soil, track, drift, rag };
  made.set(snow, pattern);
  return pattern;
}

/** 화면에서 (dx, dy)px 떨어진 만큼을 월드 칸 벡터로 바꾼다. back은 보기를 월드로 되돌리는 회전 수 */
export function screenStep(dx: number, dy: number, back: number) {
  return turnPoint((dx / 16 + dy / 8) / 2, (dy / 8 - dx / 16) / 2, back, 0);
}
