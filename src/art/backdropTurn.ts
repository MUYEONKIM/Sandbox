import { TILE_H, TILE_W } from '../config';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import type { BackdropSource } from './backdropFloor';

/**
 * 낚시터 배경 B(2026-12-06, 사용자 "B로 해", PM 전달): 화면을 돌려도 맵 바깥 배경 그림은 돌리지 않고 그대로 두고,
 * 맵 마름모 안 바닥만 회전 0 모습(배경 그림 + 그 위에 다시 구운 바닥 -bd)을 돌려서 보인다.
 * - 회전 0 모습을 배경 그림 픽셀 격자 그대로 한 번 합쳐 둔다(buildTurnSource, 맵에 있는 동안 CPU에 둠).
 * - 돌린 방향 바닥은 그 픽셀을 90도 단위로 옮겨 굽는다(warpTurnFloor, 여러 프레임에 나눔). 마름모 안은 불투명이라 아래 배경이 비치지 않는다.
 * - 맵 가장자리 TURN_RING칸 안의 배경 그림 픽셀(풀밭·갈대·눈 둔덕)은 돌리면 바깥 배경과 이어지지 않아, 안쪽 맨 풀밭 한 조각(pickPatch)을
 *   화면 방향 그대로 거울처럼 되풀이해 채운다(조각 이음매가 보이지 않게). 띠 안쪽 경계는 조금 굽이치게 한다. 흙길·연못(-bd 픽셀)은 그대로 돌린다.
 *   조각은 그 철 그림(여름·겨울)에서 고르므로 철마다 따로 정해 둘 것이 없다.
 * 다른 방향 그림 파일을 따로 받지 않는다(사용자 "화면을 회전해도 배경은 안돌아가도 된다").
 */

/** 돌린 바닥 그림의 픽셀 격자: 배경 그림과 같은 격자로 맵 마름모를 덮는 사각형 */
export interface TurnFrame {
  /** 왼쪽 위 월드 자리와 배율(배경 그림 1픽셀 = 월드 scale px) */
  left: number;
  top: number;
  scale: number;
  width: number;
  height: number;
  /** 배경 그림 안에서 왼쪽 위 픽셀 */
  i0: number;
  j0: number;
}

/** 합친 픽셀의 알파: 다시 구운 바닥(흙길·연못) 픽셀, 배경 그림 픽셀. 마름모 밖은 0 */
const FLOOR = 255;
const PAINTED = 254;
/** 32비트 픽셀(RGBA 바이트 순서)의 알파 자리 */
const PAINTED_BITS = PAINTED << 24;
const OPAQUE_BITS = 255 << 24;

/** 가장자리 띠 폭(칸). 이 안의 배경 그림 픽셀은 맨 풀밭 조각으로 채운다(2026-12-06 시안 B4, 제가 정한 것). */
export const TURN_RING = 4;
/** 가장자리를 채울 맨 풀밭 조각 한 변(칸, 제가 정한 것) */
const PATCH_SIZE = 6;
/** 띠 안쪽 경계가 굽이치는 폭(칸, ±). 표로 미리 셈(WOBBLE_STEPS칸마다 한 값) */
const WOBBLE = 0.7;
const WOBBLE_STEPS = 8;

/** 한 번에 다루는 픽셀 수(띠 하나). 띠마다 쉰다(yield): 4K 그림에서 띠 하나 1~2ms */
const BAND_PIXELS = 1 << 17;

export function turnFrame(grid: { left: number; top: number; scale: number }, n: number): TurnFrame {
  const i0 = Math.floor((projectView(0, n).x - grid.left) / grid.scale);
  const j0 = Math.floor((projectView(0, 0).y - grid.top) / grid.scale);
  const i1 = Math.ceil((projectView(n, 0).x - grid.left) / grid.scale);
  const j1 = Math.ceil((projectView(n, n).y - grid.top) / grid.scale);
  return { left: grid.left + i0 * grid.scale, top: grid.top + j0 * grid.scale, scale: grid.scale, width: i1 - i0, height: j1 - j0, i0, j0 };
}

/** 픽셀 줄 j에서 맵 마름모 안에 드는 픽셀 [첫, 끝) (픽셀 가운데 기준) */
function rowSpan(frame: TurnFrame, n: number, j: number): [number, number] {
  const b = (frame.top + (j + 0.5) * frame.scale - ORIGIN_Y) / (TILE_H / 2);
  const half = Math.min(b, 2 * n - b);
  if (half < 0) return [0, 0];
  const h = half * (TILE_W / 2);
  const first = Math.ceil((ORIGIN_X - h - frame.left) / frame.scale - 0.5);
  const end = Math.floor((ORIGIN_X + h - frame.left) / frame.scale - 0.5) + 1;
  return [Math.max(0, first), Math.min(frame.width, end)];
}

const isBitmap = (image: unknown): image is ImageBitmap => typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap;

/**
 * 그림의 보이는 사각형 (sx, sy, w, h)를 (dx, dy)에 그린다. ImageBitmap은 위아래를 뒤집어 만들었으므로(backdropFloor.ts readBox와 같은 규칙) 다시 뒤집는다.
 */
function drawVisual(ctx: CanvasRenderingContext2D, image: BackdropSource | HTMLCanvasElement, sx: number, sy: number, w: number, h: number, dx: number, dy: number) {
  if (!isBitmap(image)) {
    ctx.drawImage(image, sx, sy, w, h, dx, dy, w, h);
    return;
  }
  ctx.setTransform(1, 0, 0, -1, 0, 2 * dy + h);
  ctx.drawImage(image, sx, image.height - sy - h, w, h, dx, dy, w, h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * 회전 0 모습(배경 그림 위에 다시 구운 바닥)을 frame 격자로 합친다. 마름모 밖은 투명(알파 0)이다.
 * 알파에 그 픽셀이 어디서 왔는지 적는다(FLOOR: 다시 구운 바닥, PAINTED: 배경 그림). 띠마다 쉰다. 다 합치면 가장자리 조각도 고른다(pickPatch).
 */
export function* buildTurnSource(
  source: BackdropSource,
  floor: { image: ImageBitmap | HTMLCanvasElement; x: number; y: number } | null,
  frame: TurnFrame,
  n: number,
): Generator<void, { data: Uint8ClampedArray; patch: { u: number; v: number } }, void> {
  const { width: W, height: H } = frame;
  const out = new Uint8ClampedArray(W * H * 4);
  const out32 = new Uint32Array(out.buffer);
  const rows = Math.max(1, Math.floor(BAND_PIXELS / W));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const fx = floor ? Math.round((floor.x - frame.left) / frame.scale) : 0;
  const fy = floor ? Math.round((floor.y - frame.top) / frame.scale) : 0;
  for (let y0 = 0; y0 < H; y0 += rows) {
    const h = Math.min(rows, H - y0);
    ctx.clearRect(0, 0, W, rows);
    drawVisual(ctx, source, frame.i0, frame.j0 + y0, W, h, 0, 0);
    const paint = ctx.getImageData(0, 0, W, h).data;
    let over: Uint8ClampedArray | null = null;
    if (floor) {
      const a = Math.max(y0, fy);
      const b = Math.min(y0 + h, fy + floor.image.height);
      if (b > a) {
        ctx.clearRect(0, 0, W, rows);
        drawVisual(ctx, floor.image, 0, a - fy, floor.image.width, b - a, fx, a - y0);
        over = ctx.getImageData(0, 0, W, h).data;
      }
    }
    // 픽셀 하나를 32비트 하나로 옮긴다(RGBA 바이트 순서, 알파가 맨 위 8비트).
    const p32 = new Uint32Array(paint.buffer, paint.byteOffset, paint.length >> 2);
    const o32 = over ? new Uint32Array(over.buffer, over.byteOffset, over.length >> 2) : null;
    for (let j = 0; j < h; j++) {
      const [first, end] = rowSpan(frame, n, y0 + j);
      let k = j * W + first;
      let o = (y0 + j) * W + first;
      for (let i = first; i < end; i++, k++, o++) {
        const ov = o32 ? o32[k] : 0;
        const fa = ov >>> 24;
        if (fa === 0) out32[o] = (p32[k] & 0xffffff) | PAINTED_BITS;
        else if (fa === 255) out32[o] = ov;
        else {
          // 반투명 가장자리(드묾): 직접 섞는다.
          const t = fa / 255;
          const b = k * 4;
          out[o * 4] = over![b] * t + paint[b] * (1 - t);
          out[o * 4 + 1] = over![b + 1] * t + paint[b + 1] * (1 - t);
          out[o * 4 + 2] = over![b + 2] * t + paint[b + 2] * (1 - t);
          out[o * 4 + 3] = fa >= 128 ? FLOOR : PAINTED;
        }
      }
    }
    yield;
  }
  const patch = yield* pickPatch(out, frame, n);
  return { data: out, patch };
}

/**
 * 가장자리를 채울 맨 풀밭 조각을 고른다(회전 0 칸 (u, v)부터 PATCH_SIZE칸): 가장자리 띠 밖에서 흙길·연못 픽셀이 하나도 없고
 * 밝기가 가장 고른 자리. 합친 픽셀을 다 합친 뒤 u 한 줄마다 쉬며 고른다.
 */
function* pickPatch(src: Uint8ClampedArray, frame: TurnFrame, n: number): Generator<void, { u: number; v: number }, void> {
  const s32 = new Uint32Array(src.buffer, src.byteOffset, src.length >> 2);
  const SAMPLES = 16;
  const count = SAMPLES * SAMPLES;
  const kx = TILE_W / 2 / frame.scale;
  const ky = TILE_H / 2 / frame.scale;
  const ox = (ORIGIN_X - frame.left) / frame.scale;
  const oy = (ORIGIN_Y - frame.top) / frame.scale;
  let best = { u: TURN_RING + 1, v: TURN_RING + 1 };
  let bestScore = Infinity;
  for (let u = TURN_RING + 1; u + PATCH_SIZE <= n - TURN_RING - 1; u++) {
    for (let v = TURN_RING + 1; v + PATCH_SIZE <= n - TURN_RING - 1; v++) {
      let sum = 0;
      let sq = 0;
      let ok = true;
      for (let a = 0; a < SAMPLES && ok; a++) {
        const uu = u + ((a + 0.5) * PATCH_SIZE) / SAMPLES;
        for (let b = 0; b < SAMPLES; b++) {
          const vv = v + ((b + 0.5) * PATCH_SIZE) / SAMPLES;
          const px = s32[Math.floor(oy + (uu + vv) * ky) * frame.width + Math.floor(ox + (uu - vv) * kx)];
          if (px >>> 24 !== PAINTED) {
            ok = false;
            break;
          }
          const lum = (px & 0xff) * 0.3 + ((px >>> 8) & 0xff) * 0.59 + ((px >>> 16) & 0xff) * 0.11;
          sum += lum;
          sq += lum * lum;
        }
      }
      if (!ok) continue;
      const score = sq / count - (sum / count) ** 2;
      if (score < bestScore) {
        bestScore = score;
        best = { u, v };
      }
    }
    yield;
  }
  return best;
}

/**
 * 합친 회전 0 픽셀(src)을 방향 r로 돌린 바닥 그림(같은 frame 격자, 마름모 안 불투명)을 굽는다. 띠마다 쉰다.
 * ring은 가장자리 띠 폭(칸), patch는 그 띠를 채울 조각(pickPatch)이다. 회전 0 불투명 사본(도는 동안 쓰는 것)은 r 0, ring 0으로 부른다.
 */
export function* warpTurnFloor(
  src: Uint8ClampedArray,
  frame: TurnFrame,
  n: number,
  r: number,
  patch: { u: number; v: number },
  ring = TURN_RING,
): Generator<void, HTMLCanvasElement, void> {
  const { width: W, height: H, scale: s } = frame;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const rows = Math.max(1, Math.floor(BAND_PIXELS / W));
  const band = new ImageData(W, rows);
  const d32 = new Uint32Array(band.data.buffer);
  const s32 = new Uint32Array(src.buffer, src.byteOffset, src.length >> 2);
  // 출력 픽셀 (i, j) 가운데의 보기 좌표(방향 r 화면의 이어진 점). i, j에 대해 1차식이다.
  const view = (i: number, j: number) => {
    const a = (frame.left + (i + 0.5) * s - ORIGIN_X) / (TILE_W / 2);
    const b = (frame.top + (j + 0.5) * s - ORIGIN_Y) / (TILE_H / 2);
    return { x: (a + b) / 2, y: (b - a) / 2 };
  };
  const v0 = view(0, 0);
  const vI = view(1, 0);
  const vJ = view(0, 1);
  const uxI = vI.x - v0.x;
  const uyI = vI.y - v0.y;
  const uxJ = vJ.x - v0.x;
  const uyJ = vJ.y - v0.y;
  // 보기 좌표 → 같은 땅 점의 회전 0 픽셀(소수). 보기 좌표에 대해 1차식이다.
  const back = (4 - r) % 4;
  const pixelOf = (vx: number, vy: number) => {
    const g = turnPoint(vx, vy, back, n);
    const p = projectView(g.x, g.y);
    return { x: (p.x - frame.left) / s, y: (p.y - frame.top) / s };
  };
  const p0 = pixelOf(0, 0);
  const pU = pixelOf(1, 0);
  const pV = pixelOf(0, 1);
  const sxU = pU.x - p0.x;
  const syU = pU.y - p0.y;
  const sxV = pV.x - p0.x;
  const syV = pV.y - p0.y;
  // 가장자리 조각: 회전 0 보기 (u, v)의 픽셀(소수)
  const q = projectView(patch.u, patch.v);
  const q0 = { x: (q.x - frame.left) / s, y: (q.y - frame.top) / s };
  const qx = TILE_W / 2 / s;
  const qy = TILE_H / 2 / s;
  const P = PATCH_SIZE;
  const far = n - ring;
  // 띠 안쪽 경계의 굽이: 변마다 다른 자리(+0, 11, 23, 37칸)를 읽어 네 변이 같은 모양이 되지 않게 한다.
  const wobble = new Float32Array((n + 40) * WOBBLE_STEPS + 2);
  for (let k = 0; k < wobble.length; k++) {
    const t = k / WOBBLE_STEPS;
    wobble[k] = ring ? WOBBLE * (0.6 * Math.sin(t * 1.1) + 0.4 * Math.sin(t * 2.7 + 1.3)) : 0;
  }
  const near = ring + WOBBLE;
  const farIn = far - WOBBLE;
  for (let y0 = 0; y0 < H; y0 += rows) {
    const h = Math.min(rows, H - y0);
    d32.fill(0);
    for (let j = 0; j < h; j++) {
      const jj = y0 + j;
      const [first, end] = rowSpan(frame, n, jj);
      let vx = v0.x + first * uxI + jj * uxJ;
      let vy = v0.y + first * uyI + jj * uyJ;
      let di = j * W + first;
      for (let i = first; i < end; i++, di++, vx += uxI, vy += uyI) {
        let sx = Math.floor(p0.x + vx * sxU + vy * sxV);
        let sy = Math.floor(p0.y + vx * syU + vy * syV);
        if (sx < 0) sx = 0;
        else if (sx >= W) sx = W - 1;
        if (sy < 0) sy = 0;
        else if (sy >= H) sy = H - 1;
        let px = s32[sy * W + sx];
        if (ring && (vx < near || vy < near || vx > farIn || vy > farIn) && px >>> 24 !== FLOOR) {
          const edge =
            vx < ring + wobble[(vy * WOBBLE_STEPS) | 0] ||
            vy < ring + wobble[((vx + 11) * WOBBLE_STEPS) | 0] ||
            vx > far - wobble[((vy + 23) * WOBBLE_STEPS) | 0] ||
            vy > far - wobble[((vx + 37) * WOBBLE_STEPS) | 0];
          if (edge) {
            // 조각을 거울처럼 되풀이한다(이웃 조각과 맞닿는 줄이 이어짐).
            let pu = vx % (2 * P);
            let pv = vy % (2 * P);
            if (pu > P) pu = 2 * P - pu;
            if (pv > P) pv = 2 * P - pv;
            px = s32[Math.floor(q0.y + (pu + pv) * qy) * W + Math.floor(q0.x + (pu - pv) * qx)];
          }
        }
        d32[di] = px | OPAQUE_BITS;
      }
    }
    ctx.putImageData(band, 0, y0, 0, 0, W, h);
    yield;
  }
  return canvas;
}
