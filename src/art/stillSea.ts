import { TILE_H } from '../config';
import type { Outland } from '../game/outland';
import type { HillMap } from '../game/hillMaps';
import { TERRACE, type HillView } from '../game/terrain';
import { projectView, turnPoint } from '../iso';
import { hash2 } from './pixels';
import { spritePixels, type SpriteName } from './sprites';
import { FACE_LEFT, FACE_RIGHT, mix, mul, SLAB_DROP, slabSide } from './terrainArt';
import { HILL_LOOKS } from './hillLook';
import { noise } from './workGround';

/**
 * 거울처럼 잔잔한 검은 물(Outland.still, 2026-12-28): 별이 비치고, 바닥판의 옆면과 그 위에 선 물건의 비침이 옅게 얹힌다.
 * 물은 0단보다 조금(SLAB_DROP) 낮다. 바닥판(HillLook.slab)은 얇은 옆면만 보이고 바로 물이다. 방향마다 한 번 굽고, 반짝이는 큰 별과 별똥별만 game/starSea.ts가 위에서 움직인다.
 */
export interface StillThing {
  name: SpriteName;
  flip: boolean;
  /** 놓인 칸 사각형(보기 칸)과 그 땅의 단 */
  vx: number;
  vy: number;
  w: number;
  d: number;
  level: number;
}

const DEEP = 0x070b15;
const PALE = 0x101a2c;
const STAR = 0xdfe9f8;
const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >> 16)) >>> 0;
const unpack = (v: number) => ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);

/** 물에 비친 큰 별들의 자리(월드 칸)와 크기 0~1. 맵의 땅에서 두 칸 넘게 떨어진 물 위다. */
export function bigStars(view: HillView, seed: number): { x: number; y: number; power: number }[] {
  const { hill } = view;
  const { size } = hill;
  const land = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y);
  const out: { x: number; y: number; power: number }[] = [];
  for (let j = -14; j < size + 14; j += 7) {
    for (let i = -14; i < size + 14; i += 7) {
      const one = hash2(i * 13 + seed * 7 + 401, j * 17 + 77);
      if (one < 0.42) continue;
      const x = i + hash2(i + 5, j + seed + 31) * 6;
      const y = j + hash2(i + 51, j + seed + 9) * 6;
      let clear = true;
      for (let b = -2; b <= 2 && clear; b++) for (let a = -2; a <= 2 && clear; a++) if (land(Math.floor(x) + a, Math.floor(y) + b)) clear = false;
      if (clear) out.push({ x, y, power: one > 0.86 ? 1 : one > 0.66 ? 0.7 : 0.45 });
    }
  }
  return out;
}

interface Sheet {
  dst: Uint32Array;
  W: number;
  H: number;
}

const blend = ({ dst, W, H }: Sheet, X: number, Y: number, c: number, k: number) => {
  if (X < 0 || Y < 0 || X >= W || Y >= H || k <= 0) return;
  dst[X + Y * W] = pack(mix(unpack(dst[X + Y * W]), c, k));
};

/** 비친 별 하나: 가운데가 밝고 위아래로 길게 끌린다. power가 클수록 길다. */
function putStar(sheet: Sheet, X: number, Y: number, power: number) {
  const long = Math.round(3 + power * 9);
  for (let k = -long; k <= long; k++) {
    const t = 1 - Math.abs(k) / (long + 1);
    // 잔물결에 끊긴 아래쪽
    if (k > 3 && (k & 3) === 1) continue;
    blend(sheet, X + (k > 5 && (k >> 2) % 2 ? 1 : 0), Y + k, STAR, t * t * (0.35 + power * 0.4));
  }
  for (let k = -3; k <= 3; k++) blend(sheet, X + k, Y, STAR, (1 - Math.abs(k) / 4) ** 2 * 0.5 * power);
  blend(sheet, X, Y, 0xffffff, 0.55 + power * 0.4);
}

/** 그림의 불투명한 픽셀의 평균색과 맨 위 줄. 같은 그림을 여러 번 비추므로 기억한다. */
const TONES = new Map<string, { tone: number; first: number }>();
function toneOf(name: SpriteName) {
  let got = TONES.get(name);
  if (got) return got;
  const { data, width, height } = spritePixels(name);
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  let first = height;
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] < 128) continue;
    if (!n) first = Math.floor(i / width);
    r += data[i * 4];
    g += data[i * 4 + 1];
    b += data[i * 4 + 2];
    n++;
  }
  got = { tone: n ? (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n) : 0, first };
  TONES.set(name, got);
  return got;
}

/**
 * 물건 하나의 비침. 한 칸짜리와 정사각 물건은 가운데에 선 것으로 보고 그대로 뒤집고, 벽이나 돔처럼 긴 것은 앞 밑변을 따라 세로줄마다 뒤집는다.
 * 안쪽의 밝은 선은 평균색 쪽으로 눌러 덩어리로 보이게 하고, 물건 높이의 3분의 2에서 사라진다.
 */
export function putMirror(sheet: Sheet, { name, flip, vx, vy, w, d, level }: StillThing, left: number, top: number, drop = SLAB_DROP, tint = 0x22345a, reach = 999) {
  const art = spritePixels(name);
  const { tone, first } = toneOf(name);
  const p = projectView(vx + w, vy + d);
  const px = p.x - left;
  const py = p.y - top;
  // 그림의 가운데가 발자국 가로 폭의 가운데다. 앞 꼭짓점은 그보다 (w - d) × 8 오른쪽이다.
  const x0 = Math.round(px - (w - d) * 8 - art.width / 2);
  const foot = py - level * TERRACE;
  const centred = w === d;
  const middle = py + drop - (w + d) * 4;
  const gone = Math.max(14, Math.min(reach, (art.height - first) * 0.67));
  for (let i = 0; i < art.width; i++) {
    const col = flip ? art.width - 1 - i : i;
    const X = x0 + i;
    const edge = py + drop - Math.abs(X - px) / 2;
    const axis = centred ? middle : edge;
    for (let j = art.height - 1; j >= 0; j--) {
      const at = (col + j * art.width) * 4;
      if (art.data[at + 3] < 128) continue;
      const down = Math.round(2 * axis - (foot - (art.height - 1 - j)));
      if (down < edge) continue;
      // 물에 잠긴 만큼이 아니라 물건의 발에서 잰 높이로 옅어진다.
      const high = down - axis - drop - level * TERRACE;
      const k = 0.6 * (1 - Math.max(0, high / gone) ** 1.4);
      if (k <= 0.02) continue;
      // 네 줄씩 묶어 한 점 안에서 천천히 휜다.
      const sway = high > 8 ? Math.round(Math.sin((down >> 2) * 0.42)) : 0;
      blend(sheet, X + sway, down, mix(mix((art.data[at] << 16) | (art.data[at + 1] << 8) | art.data[at + 2], tone, 0.68), tint, 0.2), k);
    }
  }
}

/** 개기일식의 비침: 검은 원과 둘레의 가는 흰 빛 */
function putEclipse(sheet: Sheet, cx: number, cy: number, r: number) {
  const far = r * 2.6;
  for (let y = Math.floor(cy - far); y < cy + far * 1.25; y++) {
    for (let x = Math.floor(cx - far); x < cx + far; x++) {
      const dy = y - cy;
      const d = Math.hypot(x - cx, dy > 0 ? dy * 0.92 : dy);
      if (d < r - 1) {
        blend(sheet, x, y, 0x03050a, 0.9);
        continue;
      }
      const out = (d - r) / (far - r);
      if (out >= 1) continue;
      const turn = Math.atan2(dy, x - cx);
      const ray = 0.78 + 0.22 * Math.sin(turn * 7 + Math.sin(turn * 3) * 2);
      const cut = y % 5 === 0 && dy > 0 ? 0.72 : 1;
      blend(sheet, x, y, 0xe8f0fc, d < r + 1.6 ? 0.92 : (1 - Math.max(0, out)) ** 5 * 0.62 * ray * cut);
    }
  }
}

export function* paintStillSteps(data: HillMap, out: Outland, view: HillView, frame: { left: number; top: number; width: number; height: number }, things: readonly StillThing[], fade: (dst: Uint32Array, y: number) => void): Generator<void, HTMLCanvasElement, void> {
  const { left, top, width: W, height: H } = frame;
  const { r, hill } = view;
  const { size } = hill;
  const seed = out.seed ?? 0;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const sheet: Sheet = { dst, W, H };
  const midX = left + W / 2;
  // 물빛: 넓게 번지는 거의 검은 남색. 비스듬히 한 줄, 잿빛 은하수가 아주 옅게 비친다.
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const gx = X + left;
      const gy = Y + top;
      const v = noise(gx / 340 + 40, gy / 90 + 40, 61) * 0.7 + noise(gx / 110 + 40, gy / 16 + 40, 62) * 0.3;
      let c = mix(DEEP, PALE, Math.round(Math.max(0, Math.min(1, (v - 0.25) * 1.7)) * 7) / 7);
      const band = Math.abs(gy - 330 + (gx - midX) * 0.34 + (noise(gx / 90 + 9, gy / 90 + 9, 71) - 0.5) * 130) / 130;
      if (band < 1) {
        const milk = (1 - band) ** 1.5 * (0.35 + noise(gx / 26 + 20, gy / 20 + 20, 72) * 0.8);
        c = mix(c, 0x5d6b80, Math.round(milk * 6) / 6 * 0.26);
        if (hash2(gx * 3 + 1, gy * 5 + 2) > 1 - milk * 0.006) c = mix(c, STAR, 0.5);
      }
      dst[X + Y * W] = pack(c);
    }
    if ((Y & 31) === 31) yield;
  }
  // 작은 별: 넓은 칸마다 많아야 하나
  const CELL = 15;
  for (let j = 0; j < H / CELL; j++) {
    for (let i = 0; i < W / CELL; i++) {
      const one = hash2(i * 3 + 7 + seed, j * 5 + 11 + r);
      if (one < (out.still?.thick ? 0.3 : 0.62)) continue;
      const X = Math.floor((i + hash2(i + 3, j + 90)) * CELL);
      const Y = Math.floor((j + hash2(i + 70, j + 4)) * CELL);
      const k = one > 0.985 ? 0.95 : one > (out.still?.thick ? 0.86 : 0.93) ? 0.62 : one > 0.8 ? 0.4 : 0.24;
      blend(sheet, X, Y, one > 0.9 ? STAR : 0xa9bbd6, k);
      if (one > 0.93) {
        blend(sheet, X, Y - 1, STAR, k * 0.3);
        blend(sheet, X, Y + 1, STAR, k * 0.42);
        blend(sheet, X, Y + 3, STAR, k * 0.2);
      }
    }
  }
  yield;
  for (const s of bigStars(view, seed)) {
    const v = turnPoint(s.x, s.y, r, size);
    const p = projectView(v.x, v.y);
    putStar(sheet, Math.round(p.x - left), Math.round(p.y - top), s.power * 0.8);
  }
  if (out.still?.eclipse) {
    const [x, y, reach] = out.still.eclipse;
    const v = turnPoint(x, y, r, size);
    const p = projectView(v.x, v.y);
    putEclipse(sheet, p.x - left, p.y - top, reach * 16);
  }
  yield;
  // 비침: 뒤의 것부터 앞의 것으로. 물건을 먼저, 그 앞의 바닥판 옆면을 나중에 얹는다.
  const look = HILL_LOOKS[data.look!];
  const order = [...things].sort((a, b) => a.vx + a.w + a.vy + a.d - b.vx - b.w - b.vy - b.d);
  let next = 0;
  for (let sum = 0; sum <= (size - 1) * 2; sum++) {
    for (; next < order.length && order[next].vx + order[next].w + order[next].vy + order[next].d - 2 <= sum; next++) putMirror(sheet, order[next], left, top);
    for (let vx = Math.max(0, sum - size + 1); vx <= Math.min(size - 1, sum); vx++) {
      const c = view.at(vx, sum - vx);
      if (!c || c.hollow) continue;
      const p = projectView(c.vx, c.vy);
      const high = view.floorTop(c) + SLAB_DROP;
      for (let col = 0; col < 32; col++) {
        const leftSide = col < 16;
        const ahead = view.at(c.vx + (leftSide ? 0 : 1), c.vy + (leftSide ? 1 : 0));
        if (ahead && !ahead.hollow) continue;
        const r0 = Math.floor(Math.abs(col - 15.5) / 2 + 0.5);
        const X = p.x - left - 16 + col;
        const Y = p.y - top + TILE_H - r0 + SLAB_DROP;
        const t = leftSide ? 1 + (col - 15.5) / 16 : 1 - (col - 15.5) / 16;
        const along = (leftSide ? c.vx : c.vy) * 16 + Math.floor(t * 16);
        // 물이 닿는 줄에 끊어진 은빛 물금이 있고, 그 아래로 옆면이 거꾸로 비친다.
        const cut = noise(along / 9 + 30, (leftSide ? c.vy : c.vx) * 3 + (leftSide ? 5 : 90), 83);
        for (let k = 0; k < high + 16; k++) {
          const wall = k < high ? slabSide(look, along, high - 1 - k, high) : 0x05080f;
          const keep = k < high ? 0.62 - (k / (high + 16)) * 0.4 : 0.3 * (1 - (k - high) / 16);
          blend(sheet, X, Y + k, mul(wall, (leftSide ? FACE_LEFT : FACE_RIGHT) * 0.72), keep);
        }
        if (cut > 0.4) blend(sheet, X, Y, 0x9fb6da, cut > 0.52 ? 0.6 : 0.32);
        const far = noise(along / 13 + 70, (leftSide ? c.vy : c.vx) * 3 + (leftSide ? 40 : 7), 84);
        if (far > 0.56) blend(sheet, X, Y + 4, 0x8ba2c8, 0.24);
        if (far < 0.36) blend(sheet, X, Y + 8, 0x8ba2c8, 0.14);
      }
    }
    if ((sum & 7) === 7) yield;
  }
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
