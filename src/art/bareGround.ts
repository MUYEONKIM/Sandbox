import { PLAINS_SIZE, TILE_H, TILE_W } from '../config';
import { ORIGIN_Y } from '../iso';
import { hasSprite, sprite } from './sprites';

/**
 * 시작마을 지운 바닥의 맨땅(2026-12-13 PM 덧붙임 사용자 "깔려있는 타일도 자유롭게 했으면 좋겠다", 규칙은 PM이 정함).
 * 지운 칸은 둘레 잔디와 같은 그림이 된다: 바닥 굽기(art-source/town-b2/floor/bake_b2.py, 커밋 안 함)가 잔디 칸 'G'를 칠하는 식을 그대로 옮겼다.
 * - 공원 땅 무늬 위에 여러 칸 크기 얼룩으로 공원 풀밭 무늬(잡음 n ≥ 0.62에서 4×4 디더), 크리스마스 판은 눈 무늬 + 트리 밑 눈 둔덕.
 * - 무늬(화면 축 192 × 96 되풀이)는 공원 바닥 타일 시트(room/room-tiles-park, 같은 무늬에서 칸마다 잘라 낸 72가지)에서 되살린다.
 *   그래서 새 그림 파일이 없고, 둘레 바닥과 이음매 없이 이어진다(시트가 256색이라 색이 아주 조금 다를 수 있음).
 * - 칸이 덮는 픽셀은 굽기와 같은 셈(픽셀 가운데의 보기 점이 그 칸 안)이라 이웃 칸 픽셀은 건드리지 않는다.
 *   이웃 포장 칸 가장자리에 경계석을 새로 그리지는 않는다(제가 정한 것).
 * 그리기는 지울 때와 바닥 그림을 구울 때만 하고, 그린 뒤에는 바닥 그림 한 장 그대로라 매 프레임 비용이 없다(GameScene paintFieldBare·patchFieldBare).
 */

const N = PLAINS_SIZE;
const OX = (PLAINS_SIZE * TILE_W) / 2;
const OY = ORIGIN_Y;
const TW = 192;
const TH = 96;
const TREE_X = 28;
const TREE_Y = 23;
const TREE_R = 3.2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** bake_b2.py town_common hash3·smooth와 같은 값(32비트 정수 셈) */
function hash3(a: number, b: number, c: number) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 굽기 smooth(x, y, seed)와 같은 값. 이웃 픽셀은 거의 같은 격자 칸이라 네 모서리 값을 마지막 격자 칸 하나만큼 기억한다 */
function smoother(seed: number) {
  let lx = NaN;
  let ly = NaN;
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;
  return (x: number, y: number) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    if (x0 !== lx || y0 !== ly) {
      lx = x0;
      ly = y0;
      a = hash3(x0, y0, seed);
      b = hash3(x0 + 1, y0, seed);
      c = hash3(x0, y0 + 1, seed);
      d = hash3(x0 + 1, y0 + 1, seed);
    }
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
}
const big = smoother(41);
const small = smoother(42);

/** 공원 풀밭 얼룩 문턱(굽기 blotch_grid와 같음: 1/16칸 격자 가운데 값, float32로 담음) */
function blotch(gx: number, gy: number) {
  const x = (Math.floor(gx * 16) + 0.5) / 16;
  const y = (Math.floor(gy * 16) + 0.5) / 16;
  const n = big(x / 3.4, y / 3.4) * 0.65 + small(x / 1.3 + 5, y / 1.3 + 9) * 0.35;
  return Math.fround((n - 0.62) / 0.05);
}

/** 땅·풀밭 무늬(RGB, 192 × 96). 철마다 한 번 되살린다 */
interface BareTex {
  ground: Uint8ClampedArray;
  grass: Uint8ClampedArray;
}
const texCache = new Map<boolean, BareTex>();

/** 공원 바닥 타일 시트에서 무늬를 되살린다. 시트를 아직 못 읽었으면 null */
function bareTex(snow: boolean): BareTex | null {
  const cached = texCache.get(snow);
  if (cached) return cached;
  if (!hasSprite('room/room-tiles-park')) return null;
  const image = sprite('room/room-tiles-park');
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const sheet = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  // parkTiles.ts·park_tiles.py: 묶음 g = 재질 × 2 + 철(땅 0, 풀밭 1), 차례 k의 칸 그림(34 × 19)은 무늬 (a·16 − 17 + i, b·8 − 2 + j)
  const variants: [number, number][] = [];
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) if ((a - b) % 2 === 0) variants.push([a, b]);
  const rebuild = (mat: number) => {
    const out = new Uint8ClampedArray(TW * TH * 3);
    const g = mat * 2 + (snow ? 1 : 0);
    variants.forEach(([a, b], k) => {
      const fx = (k % 24) * 35;
      const fy = (g * 3 + Math.floor(k / 24)) * 20;
      for (let j = 0; j < 19; j++) {
        for (let i = 0; i < 34; i++) {
          const s = ((fy + j) * canvas.width + fx + i) * 4;
          if (sheet[s + 3] === 0) continue;
          const t = ((((b * 8 - 2 + j) % TH) + TH) % TH) * TW + ((((a * 16 - 17 + i) % TW) + TW) % TW);
          out[t * 3] = sheet[s];
          out[t * 3 + 1] = sheet[s + 1];
          out[t * 3 + 2] = sheet[s + 2];
        }
      }
    });
    return out;
  };
  const tex = { ground: rebuild(0), grass: rebuild(1) };
  texCache.set(snow, tex);
  return tex;
}

/** 무늬를 미리 되살려 둔다(바닥 그림을 구울 때 칸을 칠하기 전 한 단계, 철마다 처음 한 번 약 6ms). 시트를 못 읽었으면 false */
export function warmBare(snow: boolean) {
  return bareTex(snow) !== null;
}

/** 월드 칸 → 회전 r의 보기 칸(src/iso.ts와 같음) */
function viewOf(x: number, y: number, r: number): [number, number] {
  switch (r & 3) {
    case 1:
      return [N - 1 - y, x];
    case 2:
      return [N - 1 - x, N - 1 - y];
    case 3:
      return [y, N - 1 - x];
    default:
      return [x, y];
  }
}

/** 보기 점 → 월드 점(굽기 unturn과 같음) */
function unturn(vx: number, vy: number, r: number): [number, number] {
  switch (r & 3) {
    case 1:
      return [vy, N - vx];
    case 2:
      return [N - vx, N - vy];
    case 3:
      return [N - vy, vx];
    default:
      return [vx, vy];
  }
}

/** 칸 하나의 맨땅 줄들: 바닥 그림 픽셀 줄 Y마다 [X0, X0 + 너비)와 RGBA */
export interface BareRow {
  y: number;
  x: number;
  data: Uint8ClampedArray;
}

/** 칸 그림 상자(바닥 그림 픽셀): 왼쪽 위와 크기 */
export function bareBox(x: number, y: number, r: number) {
  const [vx, vy] = viewOf(x, y, r);
  return { x: OX + (vx - vy) * (TILE_W / 2) - TILE_W / 2, y: OY + (vx + vy) * (TILE_H / 2), w: TILE_W, h: TILE_H };
}

/**
 * 월드 칸 (x, y)를 회전 r 바닥 그림에서 맨땅으로 칠할 줄들. 시트를 못 읽었으면 null.
 * 줄마다 그 칸이 덮는 픽셀만이다(마름모 한 줄은 이어진 구간).
 */
export function bareRows(x: number, y: number, r: number, snow: boolean): BareRow[] | null {
  const tex = bareTex(snow);
  if (!tex) return null;
  const [vx, vy] = viewOf(x, y, r);
  const box = bareBox(x, y, r);
  const rows: BareRow[] = [];
  const line = new Uint8ClampedArray(box.w * 4);
  for (let Y = box.y; Y < box.y + box.h; Y++) {
    const s = (Y - OY + 0.5) / 16;
    let x0 = -1;
    let n = 0;
    for (let X = box.x; X < box.x + box.w; X++) {
      const q = (X - OX + 0.5) / 32;
      const fvx = s + q;
      const fvy = s - q;
      if (Math.floor(fvx) !== vx || Math.floor(fvy) !== vy) continue;
      if (x0 < 0) x0 = X;
      const [gx, gy] = unturn(fvx, fvy, r);
      const bay = BAYER[(X & 3) + (Y & 3) * 4];
      const k = blotch(gx, gy);
      let grass = k >= 1 || (k > 0 && bay < k);
      if (snow) {
        const e = (TREE_R - Math.hypot(gx - TREE_X, gy - TREE_Y)) / 0.5;
        if (e >= 1 || (e > 0 && bay < e)) grass = false;
      }
      const t = ((((Y - OY) % TH) + TH) % TH) * TW + ((((X - OX) % TW) + TW) % TW);
      const src = grass ? tex.grass : tex.ground;
      line[n++] = src[t * 3];
      line[n++] = src[t * 3 + 1];
      line[n++] = src[t * 3 + 2];
      line[n++] = 255;
    }
    if (x0 >= 0) rows.push({ y: Y, x: x0, data: line.slice(0, n) });
  }
  return rows;
}

/** 칸 하나를 옮겨 그릴 작은 캔버스(칸 밖 픽셀은 투명) */
let scratch: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; image: ImageData } | null = null;

/**
 * 캔버스(바닥 그림)에 칸들을 맨땅으로 칠한다. 칠한 칸 수(시트를 못 읽었으면 0).
 * 바닥 그림의 픽셀을 읽지 않는다(읽으면 캔버스가 GPU 밖으로 나와 굽기·올리기가 느려짐): 칸 밖이 투명한 작은 그림을 덮어 그린다.
 */
export function paintBare(canvas: HTMLCanvasElement, cells: Iterable<readonly [number, number]>, r: number, snow: boolean) {
  const ctx = canvas.getContext('2d')!;
  if (!scratch) {
    const c = document.createElement('canvas');
    c.width = TILE_W;
    c.height = TILE_H;
    const sctx = c.getContext('2d')!;
    scratch = { canvas: c, ctx: sctx, image: sctx.createImageData(TILE_W, TILE_H) };
  }
  const { image } = scratch;
  let n = 0;
  for (const [x, y] of cells) {
    const rows = bareRows(x, y, r, snow);
    if (!rows) return 0;
    const box = bareBox(x, y, r);
    image.data.fill(0);
    for (const row of rows) image.data.set(row.data, ((row.y - box.y) * box.w + (row.x - box.x)) * 4);
    scratch.ctx.putImageData(image, 0, 0);
    ctx.drawImage(scratch.canvas, box.x, box.y);
    n++;
  }
  return n;
}
