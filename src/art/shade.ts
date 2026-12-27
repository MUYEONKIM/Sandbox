import type { HillMap } from '../game/hillMaps';
import type { Hill } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, turnPoint } from '../iso';
import { MIST_SCALE, mistFrame } from './mist';
import { soft } from './plainLook';

/**
 * 숲의 그늘 한 장(2026-12-27, hillMaps.ts shade). 안개(mist.ts)와 같은 틀과 크기로 굽고 부드럽게 키워 깐다.
 * 맵 가장자리와 나무 사이는 어둡고, 길과 빛버섯과 달빛 자리는 밝다. 달빛 줄기는 한 번 구운 그림(paintBeam)을 자리마다 세운다.
 * 들어갈 때와 화면을 돌릴 때만 굽는다. 매 프레임 하는 일은 없다.
 */
const FADE = 300;

const step = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const made = new WeakMap<HillMap, ReturnType<typeof cells>>();

/** 칸마다의 어둡기(0~1) */
function cells(data: HillMap, hill: Hill, size: number) {
  const n = size + 2;
  const raw = new Float32Array(n * n);
  const lines = [...(data.roads ?? []).map((r) => r.points), ...data.paths];
  const lights = data.trees.filter(({ sprite }) => sprite.startsWith('ruin/fo-glow') || sprite === 'work-campfire');
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x - 0.5;
      const py = y - 0.5;
      if (hill.isOutside(x - 1, y - 1)) {
        raw[x + y * n] = 1;
        continue;
      }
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
      const lane = data.shade!.lane ?? 0.12;
      let v = lane + (1 - lane) * step(1.2, 8, far);
      for (const [bx, by, r] of data.shade!.beams) v *= 0.04 + 0.96 * step(r * 0.8, r * 1.35, Math.hypot(px - bx, py - by));
      for (const lamp of lights) v *= 0.35 + 0.65 * step(1.5, 4, Math.hypot(px - lamp.x - 0.5, py - lamp.y - 0.5));
      raw[x + y * n] = v;
    }
  }
  // 둘레 세 칸으로 한 번 고르게
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const from = raw.slice();
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        let sum = 0;
        for (let k = -1; k <= 1; k++) sum += from[Math.max(0, Math.min(n - 1, x + dx * k)) + Math.max(0, Math.min(n - 1, y + dy * k)) * n];
        raw[x + y * n] = sum / 3;
      }
    }
  }
  return { raw, n };
}

/** 보기 회전 r에서 본 그늘과 달빛 */
export function paintShade(data: HillMap, hill: Hill, size: number, r: number): HTMLCanvasElement {
  const { left, top, width, height } = mistFrame(size);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const field = made.get(data) ?? cells(data, hill, size);
  made.set(data, field);
  const { raw, n } = field;
  const { color, amount } = data.shade!;
  const back = (4 - r) % 4;
  for (let y = 0; y < height; y++) {
    const wy = top + (y + 0.5) * MIST_SCALE;
    const v = (wy - ORIGIN_Y) / 8;
    const ey = Math.min(1, (Math.min(y + 0.5, height - y - 0.5) * MIST_SCALE) / FADE);
    for (let x = 0; x < width; x++) {
      const wx = left + (x + 0.5) * MIST_SCALE;
      const u = (wx - ORIGIN_X) / 16;
      const p = turnPoint((u + v) / 2, (v - u) / 2, back, size);
      const cx = Math.max(0, Math.min(n - 1.001, p.x + 0.5));
      const cy = Math.max(0, Math.min(n - 1.001, p.y + 0.5));
      const i = Math.floor(cx);
      const j = Math.floor(cy);
      const a = cx - i;
      const b = cy - j;
      const at = i + j * n;
      const dark = (raw[at] * (1 - a) + raw[at + 1] * a) * (1 - b) + (raw[at + n] * (1 - a) + raw[at + n + 1] * a) * b;
      const drift = 0.8 + soft(p.x + 200, p.y + 200, 6, 3) * 0.4;
      const alpha = Math.min(0.92, dark * drift) * amount * Math.min(1, (Math.min(x + 0.5, width - x - 0.5) * MIST_SCALE) / FADE) * ey;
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

/** 달빛 줄기 그림의 크기(px)와 바닥에 닿는 타원의 가운데 */
export const BEAM = { width: 224, height: 260, x: 84, y: 214, reach: 64 };

/**
 * 오른쪽 위에서 비스듬히 내려오는 곧고 나란한 빛 세 가닥과, 땅에 닿은 옅은 타원 빛. 한 번만 굽는다.
 * 가닥의 옆은 부드럽게 흐려지고 위로 갈수록 옅어진다.
 */
export function paintBeam(moon: number): HTMLCanvasElement {
  const { width, height, x: ox, y: oy, reach } = BEAM;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  // 가닥마다 [가운데에서 옆으로, 반폭, 세기]
  const rays = [[-37, 12, 0.7], [-2, 19, 1], [38, 9, 0.6]] as const;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const up = oy - y;
      const side = x - ox - up * 0.42;
      const pool = Math.hypot((x - ox) / reach, (up * 2) / reach);
      let glow = 0.2 * (1 - step(0.45, 1, pool));
      for (const [at, half, power] of rays) {
        // 가닥의 발끝은 바닥 타원의 앞 가장자리를 따라 둥글다.
        const foot = up + Math.sqrt(Math.max(0, 1 - (at / reach) ** 2)) * reach * 0.3;
        if (foot < 0) continue;
        glow += 0.25 * power * (1 - step(0.5, 1, Math.abs(side - at) / half)) * step(0, 12, foot) * (1 - step(0.3, 1, up / oy));
      }
      const k = (x + y * width) * 4;
      image.data[k] = moon >> 16;
      image.data[k + 1] = (moon >> 8) & 255;
      image.data[k + 2] = moon & 255;
      image.data[k + 3] = Math.round(Math.min(0.5, glow) * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
