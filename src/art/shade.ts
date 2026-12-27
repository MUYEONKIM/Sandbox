import type { HillMap } from '../game/hillMaps';
import type { Hill } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, turnPoint } from '../iso';
import { MIST_SCALE, mistFrame } from './mist';
import { soft } from './plainLook';
import type { HillCovers } from './terrainArt';

/**
 * 숲의 그늘 한 장(2026-12-27, hillMaps.ts shade). 안개(mist.ts)와 같은 틀과 크기로 굽고 부드럽게 키워 깐다.
 * 맵 가장자리와 나무 사이는 어둡고, 길과 빛버섯과 달빛 자리는 밝다. 달빛 줄기는 한 번 구운 그림(paintBeam)을 자리마다 세운다.
 * 그늘은 바닥 위, 사람 아래에 깐다. 바닥에서 솟아 뒤를 가리는 절벽 그림에는 구울 때 같은 그늘을 입히고(shadeCovers),
 * 서 있는 나무와 물건은 선 칸의 어둡기로 한 번 물들인다(shadeTint). 사람, 몬스터, 빛버섯은 물들이지 않는다.
 * 들어갈 때와 화면을 돌릴 때만 굽는다. 매 프레임 하는 일은 없다.
 */
const FADE = 300;
/** 땅에 고인 달빛의 가장 밝은 곳(0~1) */
const POOL = 0.24;
/** 불빛이 깔린 땅의 빛깔과, 그 자리에 선 물건에 곱하는 빛깔 */
const EMBER = 0xff9440;
const EMBER_TINT = [1.18, 0.98, 0.74];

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
      for (const [bx, by, r] of data.shade!.warm ?? []) v *= 0.1 + 0.9 * step(r * 0.4, r, Math.hypot(px - bx, py - by));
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

/** 물결지는 어둡기: 같은 칸 자리면 바닥과 물건이 같은 값을 쓴다. */
const drift = (x: number, y: number) => 0.8 + soft(x + 200, y + 200, 6, 3) * 0.4;

const fieldOf = (data: HillMap, hill: Hill, size: number) => {
  const field = made.get(data) ?? cells(data, hill, size);
  made.set(data, field);
  return field;
};

/** 서 있는 그림의 보통 밝기. 그늘 빛깔이 더해지는 만큼을 곱하는 값으로 바꿀 때 쓴다. */
const STAND_LIGHT = 70;

/** 그 칸 자리에 깔린 불빛의 세기(0~1) */
const warmAt = (data: HillMap, x: number, y: number) =>
  (data.shade!.warm ?? []).reduce((most, [bx, by, r, power]) => Math.max(most, power * (1 - step(0.15, 1, Math.hypot(x - bx, y - by) / (r * (0.9 + soft(x + 40, y + 40, 1.6, 9) * 0.25))))), 0);

/** 칸 (x, y)부터 w × d칸에 선 나무나 물건에 곱할 색. 바닥에 깐 그늘과 같은 어둡기다. */
export function shadeTint(data: HillMap, hill: Hill, size: number, x: number, y: number, w = 1, d = 1): number {
  const { raw, n } = fieldOf(data, hill, size);
  const { color, amount } = data.shade!;
  let sum = 0;
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) sum += Math.min(0.92, raw[x + i + 1 + (y + j + 1) * n] * drift(x + i + 0.5, y + j + 0.5));
  const a = (sum / (w * d)) * amount;
  const ember = warmAt(data, x + w / 2, y + d / 2);
  const part = (c: number, k: number) => Math.round(255 * Math.min(1, (1 - a + (a * c) / STAND_LIGHT) * (1 + (EMBER_TINT[k] - 1) * ember)));
  return (part(color >> 16, 0) << 16) | (part((color >> 8) & 255, 1) << 8) | part(color & 255, 2);
}

/** 달빛이 닿는 자리의 화면 위치(땅 높이까지)와 땅에 고인 타원의 반지름(px) */
export function beamSpots(data: HillMap, hill: Hill, size: number, r: number) {
  return data.shade!.beams.map(([x, y, reach]) => {
    const p = turnPoint(x, y, r, size);
    return { x: ORIGIN_X + (p.x - p.y) * 16, y: ORIGIN_Y + (p.x + p.y) * 8 - hill.lift(Math.floor(x), Math.floor(y)), reach: reach * 21 };
  });
}

const shades = new WeakMap<HillMap, HTMLCanvasElement[]>();
/** 방향마다 한 번 구운 그늘 그림. 바닥을 구울 때 만든 것을 들어갈 때와 돌릴 때 다시 쓴다. */
export function shadeArt(data: HillMap, hill: Hill, size: number, r: number) {
  const all = shades.get(data) ?? [];
  shades.set(data, all);
  return (all[r] ??= paintShade(data, hill, size, r));
}

/** 보기 회전 r에서 본 그늘과, 땅에 고인 달빛 */
function paintShade(data: HillMap, hill: Hill, size: number, r: number): HTMLCanvasElement {
  const { left, top, width, height } = mistFrame(size);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const { raw, n } = fieldOf(data, hill, size);
  const { color, amount, moon } = data.shade!;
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
      const alpha = Math.min(0.92, dark * drift(p.x, p.y)) * amount * Math.min(1, (Math.min(x + 0.5, width - x - 0.5) * MIST_SCALE) / FADE) * ey;
      const k = (x + y * width) * 4;
      image.data[k] = color >> 16;
      image.data[k + 1] = (color >> 8) & 255;
      image.data[k + 2] = color & 255;
      image.data[k + 3] = Math.round(alpha * 255);
      const ember = data.shade!.warm ? warmAt(data, p.x, p.y) * 0.42 : 0;
      if (!ember) continue;
      const under = alpha * (1 - ember);
      for (let c = 0; c < 3; c++) image.data[k + c] = Math.round((image.data[k + c] * under + ((EMBER >> (16 - c * 8)) & 255) * ember) / (under + ember));
      image.data[k + 3] = Math.round((under + ember) * 255);
    }
  }
  // 땅에 고인 달빛은 그 둘레만 셈해 그늘 위에 한 색으로 얹는다.
  for (const pool of beamSpots(data, hill, size, r)) {
    const near = (at: number, from: number, most: number) => Math.max(0, Math.min(most, Math.round((at - from) / MIST_SCALE)));
    for (let y = near(pool.y - pool.reach / 2, top, height); y < near(pool.y + pool.reach / 2, top, height); y++) {
      for (let x = near(pool.x - pool.reach, left, width); x < near(pool.x + pool.reach, left, width); x++) {
        const far = Math.hypot(left + (x + 0.5) * MIST_SCALE - pool.x, (top + (y + 0.5) * MIST_SCALE - pool.y) * 2) / pool.reach;
        const lit = POOL * (1 - step(0.45, 1, far));
        if (!lit) continue;
        const k = (x + y * width) * 4;
        const under = (image.data[k + 3] / 255) * (1 - lit);
        for (let c = 0; c < 3; c++) image.data[k + c] = Math.round((image.data[k + c] * under + ((moon >> (16 - c * 8)) & 255) * lit) / (under + lit));
        image.data[k + 3] = Math.round((under + lit) * 255);
      }
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** 바닥에서 솟아 뒤를 가리는 절벽 그림에 바닥과 같은 그늘과 달빛 줄기를 입힌다. 바닥을 구울 때 방향마다 한 번, 여러 프레임에 나눠서 한다. */
export function* shadeCovers({ canvas, runs }: HillCovers, data: HillMap, hill: Hill, size: number, r: number): Generator<void, void, void> {
  const ctx = canvas.getContext('2d')!;
  const shade = shadeArt(data, hill, size, r);
  yield;
  const beam = beamArt(data.shade!.moon);
  yield;
  const { left, top } = mistFrame(size);
  const layers = [{ art: shade, x: left, y: top, w: shade.width * MIST_SCALE, h: shade.height * MIST_SCALE }];
  for (const spot of beamSpots(data, hill, size, r)) {
    const k = spot.reach / BEAM.reach;
    layers.push({ art: beam, x: spot.x - BEAM.x * k, y: spot.y - BEAM.y * k, w: BEAM.width * k, h: BEAM.height * k });
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (const [i, run] of runs.entries()) {
    // 한 번에 다 그리면 휴대폰에서 한 프레임이 길어져 나눈다.
    if (i && i % 64 === 0) yield;
    ctx.save();
    ctx.beginPath();
    ctx.rect(run.sx, run.sy, run.w, run.h);
    ctx.clip();
    for (const { art, x, y, w, h } of layers) {
      if (x < run.left + run.w && x + w > run.left && y < run.top + run.h && y + h > run.top) ctx.drawImage(art, run.sx + x - run.left, run.sy + y - run.top, w, h);
    }
    ctx.restore();
  }
  ctx.restore();
}

/** 달빛 줄기 그림의 크기(px)와 바닥에 닿는 타원의 가운데 */
export const BEAM = { width: 224, height: 260, x: 84, y: 214, reach: 64 };

/**
 * 오른쪽 위에서 비스듬히 내려오는 곧고 나란한 빛 세 가닥. 한 번만 굽는다. 땅에 고인 빛은 그늘 그림에 있다.
 * 가닥의 옆은 부드럽게 흐려지고 위로 갈수록 옅어진다.
 */
function paintBeam(moon: number): HTMLCanvasElement {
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
      let glow = 0;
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

const beams = new Map<number, HTMLCanvasElement>();
/** 달빛 빛깔마다 한 번 구운 줄기 그림 */
export function beamArt(moon: number) {
  const art = beams.get(moon) ?? paintBeam(moon);
  beams.set(moon, art);
  return art;
}
