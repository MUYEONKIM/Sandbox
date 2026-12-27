import type { HillMap } from '../game/hillMaps';
import type { Hill } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, turnPoint } from '../iso';
import { worldRect } from './ground';
import { soft } from './plainLook';

/**
 * 맵 위에 얹는 옅은 안개 한 장(2026-12-27, hillMaps.ts mist). 월드 16픽셀을 1픽셀로 줄여 굽고 부드럽게 키워 깐다(64칸 맵이 약 170 × 110).
 * 물 위와 맵 가장자리가 짙고, 길과 등불 둘레는 걷힌다. 들어갈 때와 화면을 돌릴 때만 굽는다.
 */
export const MIST_SCALE = 16;
/** 맵 틀에서 더 나가는 만큼(px)과, 그 끝에서 옅어지는 폭 */
const PAD = 360;
const FADE = 300;
/** 등불이 걷어 내는 반지름(칸): 안쪽은 맑고 바깥쪽부터 안개가 돌아온다 */
const LAMP_IN = 2.5;
const LAMP_OUT = 7;

const step = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function mistFrame(size: number) {
  const rect = worldRect(size);
  return { left: rect.left - PAD, top: -PAD, width: Math.ceil((rect.width + PAD * 2) / MIST_SCALE), height: Math.ceil((rect.height + PAD * 2) / MIST_SCALE) };
}

/** 셈해 둔 칸 값. 셈이 굽기보다 무거워 맵마다 처음 한 번만 하고, 화면을 돌릴 때는 다시 쓴다. */
const made = new WeakMap<HillMap, ReturnType<typeof cells>>();

/** 칸마다의 짙기(0~1쯤). 물이 많고 땅의 끝에 가까울수록 짙다. */
function cells(data: HillMap, hill: Hill, size: number) {
  const n = size + 2;
  const raw = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const outside = hill.isOutside(x - 1, y - 1);
      raw[x + y * n] = outside ? 0.86 : hill.isWater(x - 1, y - 1) ? 0.7 : 0.2;
    }
  }
  // 둘레 다섯 칸으로 두 번 고르게 한다.
  for (let pass = 0; pass < 2; pass++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const from = raw.slice();
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          let sum = 0;
          for (let k = -2; k <= 2; k++) sum += from[Math.max(0, Math.min(n - 1, x + dx * k)) + Math.max(0, Math.min(n - 1, y + dy * k)) * n];
          raw[x + y * n] = sum / 5;
        }
      }
    }
  }
  // 길과 등불. 길은 반쯤만, 등불 둘레는 거의 다 걷는다.
  const lamps = data.trees.filter(({ sprite }) => sprite.includes('lamp') || sprite === 'work-campfire');
  // 징검돌이 놓인 줄도 길처럼 걷힌다(돌 위의 사람이 흐려 보이지 않게)
  const stones = data.run?.stones?.over.map(([x, y]) => [x + 0.5, y + 0.5] as const);
  const lines = [...(data.roads ?? []).map((r) => r.points), ...data.paths, ...(stones ? [stones] : [])];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x - 0.5;
      const py = y - 0.5;
      let far = 99;
      for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
          const [ax, ay] = line[i - 1];
          const dx = line[i][0] - ax;
          const dy = line[i][1] - ay;
          const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
          far = Math.min(far, Math.hypot(px - ax - t * dx, py - ay - t * dy));
        }
      }
      let v = raw[x + y * n];
      for (const [tx, ty, r, more] of data.mist!.thick ?? []) v += more * (1 - step(r * 0.4, r, Math.hypot(px - tx, py - ty)));
      v *= 0.45 + 0.55 * step(1, 4.5, far);
      for (const lamp of lamps) v *= 0.08 + 0.92 * step(LAMP_IN, LAMP_OUT, Math.hypot(px - lamp.x - 0.5, py - lamp.y - 0.5));
      raw[x + y * n] = v;
    }
  }
  return { raw, n };
}

/** 보기 회전 r에서 본 안개. 맵 하나에 한 번 셈한 칸 값을 방향마다 옮겨 칠한다. */
export function paintMist(data: HillMap, hill: Hill, size: number, r: number): HTMLCanvasElement {
  const { left, top, width, height } = mistFrame(size);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = ctx.createImageData(width, height);
  const field = made.get(data) ?? cells(data, hill, size);
  made.set(data, field);
  const { raw, n } = field;
  const { color, amount } = data.mist!;
  const back = (4 - r) % 4;
  for (let y = 0; y < height; y++) {
    const v = (top + (y + 0.5) * MIST_SCALE - ORIGIN_Y) / 8;
    const ey = Math.min(y + 0.5, height - y - 0.5) * MIST_SCALE;
    for (let x = 0; x < width; x++) {
      const u = (left + (x + 0.5) * MIST_SCALE - ORIGIN_X) / 16;
      const p = turnPoint((u + v) / 2, (v - u) / 2, back, size);
      // 칸 가운데 사이를 고르게 잇는다(맵 밖은 가장자리 값).
      const cx = Math.max(0, Math.min(n - 1.001, p.x + 0.5));
      const cy = Math.max(0, Math.min(n - 1.001, p.y + 0.5));
      const i = Math.floor(cx);
      const j = Math.floor(cy);
      const a = cx - i;
      const b = cy - j;
      const at = i + j * n;
      const thick = (raw[at] * (1 - a) + raw[at + 1] * a) * (1 - b) + (raw[at + n] * (1 - a) + raw[at + n + 1] * a) * b;
      const drift = soft(p.x + 200, p.y + 200, 9, 3) * 0.6 + soft(p.x + 200, p.y + 200, 3.4, 8) * 0.4;
      const ex = Math.min(x + 0.5, width - x - 0.5) * MIST_SCALE;
      const alpha = Math.min(0.92, thick * (0.45 + drift * 1.1)) * amount * Math.min(1, ex / FADE) * Math.min(1, ey / FADE);
      const k = (x + y * width) * 4;
      image.data[k] = color >> 16;
      image.data[k + 1] = (color >> 8) & 255;
      image.data[k + 2] = color & 255;
      image.data[k + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
