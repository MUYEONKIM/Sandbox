import { TILE_H, TILE_W } from '../config';
import { OUT_LOW, OUT_PAD, planOutland, type Outland, type OutlandPlan } from '../game/outland';
import type { HillMap } from '../game/hillMaps';
import { MAX_LEVEL, TERRACE, type HillView } from '../game/terrain';
import { ORIGIN_X, projectView, turnPoint } from '../iso';
import { HILL_LOOKS, type HillLook, type LookPoint } from './hillLook';
import { leafArt, leafFoot, type LeafTone } from './mapleLeaf';
import { PARK_H, PARK_W, parkPattern } from './parkPattern';
import { frac, hash2 } from './pixels';
import { groundPoint, sprite, spritePixels, type SpriteName } from './sprites';
import { cragAt, face, facesOf, fall, FACE_LEFT, FACE_RIGHT, LEVEL_LIGHT, mix, mul } from './terrainArt';
import { DEEP, HILL_MEADOW, MID, noise, PEBBLES, SHALLOW } from './workGround';

/**
 * 맵 바깥의 땅 그리기(2026-12-21, 셈은 game/outland.ts). 방향마다 그림 한 장을 구워 바닥 그림 밑에 깐다. 나무와 바위도 함께 구우므로 매 프레임 늘어나는 것은 그림 한 장이다.
 * - 맵의 바닥 그림이 늘 위에 있어 바깥 땅은 사람·포탈·다리를 가리지 못한다.
 * - 맵의 테두리 칸은 0단 아래로 이어지는 벼랑(물이면 폭포)만 여기서 그린다. 바닥 그림에 있던 바탕 타일의 옆면은 terrainArt.ts가 지운다.
 * - 멀수록 안개색이 옅게 섞여 걷는 땅과 구별되고, 그림의 가장자리는 안개로 끝난다.
 */

/** 그림이 덮는 월드 범위(px) */
export interface OutlandFrame {
  left: number;
  top: number;
  width: number;
  height: number;
}

const FROST = 0xeef6ff;
/** 크리스마스 눈 얼룩(xmas.ts paintSnowGround와 같은 그림, 한 칸짜리 넷)이 얹히는 칸의 비율 */
const PATCHES = 0.3;
const SNOWY = [0xd6e1ec, 0xe1e9f3, 0xebf2f8, 0xf3f8fc];
const LEAVES: readonly LeafTone[] = ['orange', 'red', 'gold'];
/** 한 번에 쓰는 시간(ms) */
const STEP_MS = 2.5;
/** 안개: 맵 바로 밖의 값(걷는 땅과 구별됨), 멀어지는 칸마다 짙어지는 만큼, 가장 짙은 값, 그림 가장자리에서 완전히 흐려지는 폭(px) */
const HAZE_NEAR = 0.05;
const HAZE = 0.014;
const HAZE_MAX = 0.4;
/** 안개가 더 짙어지지 않는 거리(칸) */
const HAZE_FAR = Math.ceil((HAZE_MAX - HAZE_NEAR) / HAZE);
const FADE = 150;

/** 칸 윗면 마름모의 픽셀: 세로줄, 가로줄, 칸 안 자리, 윗변에서 몇 번째 줄인지, 네 귀퉁이 값의 무게(칸 안을 이을 때) */
const TOP = (() => {
  const px: number[][] = [];
  for (let col = 0; col < TILE_W; col++) {
    const sx = col - 15.5;
    const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
    for (let row = r0; row < TILE_H - r0; row++) {
      const u = (sx / 16 + (row + 0.5) / 8) / 2;
      const v = ((row + 0.5) / 8 - sx / 16) / 2;
      px.push([col, row, u, v, row - r0, TILE_H - r0 - 1 - row, (1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]);
    }
  }
  const take = (k: number) => Float32Array.from(px, (p) => p[k]);
  const whole = (k: number) => Int32Array.from(px, (p) => p[k]);
  return { n: px.length, col: whole(0), row: whole(1), u: take(2), v: take(3), down: whole(4), up: whole(5), w00: take(6), w10: take(7), w01: take(8), w11: take(9) };
})();

/** 픽셀마다 다른 난수와, 가장자리를 흔드는 부드러운 물결(화면 자리로 되풀이) */
let grain: Float32Array | null = null;
let wobble: Float32Array | null = null;
const GRAIN = 256;
const WOB = 128;
function tables() {
  if (!grain) {
    grain = new Float32Array(GRAIN * GRAIN);
    for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) grain[x + y * GRAIN] = hash2(x + 4001, y + 917);
    wobble = new Float32Array(WOB * WOB);
    const cell = (x: number, y: number) => hash2((x + 16) % 16, 5000 + ((y + 16) % 16));
    for (let y = 0; y < WOB; y++) {
      for (let x = 0; x < WOB; x++) {
        const fx = (x / 8) % 1;
        const fy = (y / 8) % 1;
        const x0 = Math.floor(x / 8);
        const y0 = Math.floor(y / 8);
        wobble[x + y * WOB] = (cell(x0, y0) * (1 - fx) + cell(x0 + 1, y0) * fx) * (1 - fy) + (cell(x0, y0 + 1) * (1 - fx) + cell(x0 + 1, y0 + 1) * fx) * fy - 0.5;
      }
    }
  }
  return { grain: grain!, wobble: wobble! };
}

/** 윗면을 칠할 때 바뀌지 않는 것들. keep은 지금 칸에서 안개에 묻히지 않고 남는 비율 */
interface Kit {
  dst: Uint32Array;
  W: number;
  H: number;
  fogR: number;
  fogG: number;
  fogB: number;
  keep: number;
  snow: boolean;
  grain: Float32Array;
  wobble: Float32Array;
  dirt: Int32Array;
  leaf: Int32Array;
  dry: Int32Array;
  look: HillLook | null;
  tint: HillLook['water'];
  pathHalf: number;
}

/** 윗면 한 칸: 그림 안의 자리, 무늬의 자리(월드 px), 보기 칸, 둘레보다 높고 낮음, 네 귀퉁이의 얼룩·길·물 값 */
interface TopCell {
  px: number;
  Y0: number;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  level: number;
  light: number;
  shady: boolean;
  white: number;
  riseA: number;
  riseB: number;
  dropL: boolean;
  dropR: boolean;
  wide: Float64Array;
  fine: Float64Array;
  arid: Float64Array;
  road: Float64Array;
  river: Float64Array;
}

function corners(out: Float64Array, field: Float32Array, a: number, b: number, c: number, d: number) {
  out[0] = field[a];
  out[1] = field[b];
  out[2] = field[c];
  out[3] = field[d];
}

/** 색 rgb에 밝기 f를 곱하고 이 칸의 안개를 섞은 픽셀 */
function tone(kit: Kit, rgb: number, f: number) {
  const { keep } = kit;
  const haze = 1 - keep;
  const R = ((rgb >> 16) & 255) * f;
  const G = ((rgb >> 8) & 255) * f;
  const B = (rgb & 255) * f;
  return (0xff000000 | (((B > 255 ? 255 : B) * keep + kit.fogB * haze) << 16) | (((G > 255 ? 255 : G) * keep + kit.fogG * haze) << 8) | ((R > 255 ? 255 : R) * keep + kit.fogR * haze)) >>> 0;
}

/**
 * 길도 물도 벼랑 밑도 아닌 윗면(바깥 땅의 대부분). 픽셀마다 도는 일은 이렇게 따로 둔 함수에서 해야 빠르다
 * (나눠 굽는 generator 안에서 바로 돌리면 세 배 넘게 걸렸다).
 */
function plainTop(kit: Kit, cell: TopCell) {
  const { dst, W, H, grain, leaf, dry, snow, keep } = kit;
  const { px, Y0, wx, wy, light, shady, riseA, riseB, dropL, dropR } = cell;
  const addR = kit.fogR * (1 - keep);
  const addG = kit.fogG * (1 - keep);
  const addB = kit.fogB * (1 - keep);
  const { n, col: cols, row: rows, down, up, w00, w10, w01, w11 } = TOP;
  const [wa, wb, wc, wd] = [cell.wide[0], cell.wide[1], cell.wide[2], cell.wide[3]];
  const [fa, fb, fc, fd] = [cell.fine[0], cell.fine[1], cell.fine[2], cell.fine[3]];
  const [aa, ab, ac, ad] = [cell.arid[0], cell.arid[1], cell.arid[2], cell.arid[3]];
  const arid0 = (cell.level - OUT_LOW) * 0.14 - 0.34;
  const parkX = ((wx % PARK_W) + PARK_W) % PARK_W;
  const parkY = ((wy % PARK_H) + PARK_H) % PARK_H;
  const [M0, M1, M2] = HILL_MEADOW;
  for (let i = 0; i < n; i++) {
    const col = cols[i];
    const row = rows[i];
    const X = px + col;
    const Y = Y0 + row;
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const h = grain[((wx + col) & 255) + ((wy + row) & 255) * GRAIN];
    let x = parkX + col;
    if (x >= PARK_W) x -= PARK_W;
    let y = parkY + row;
    if (y >= PARK_H) y -= PARK_H;
    let f = light;
    if (down[i] < 2) {
      if ((col < 16 ? riseA : riseB) < 0) f *= down[i] ? 1.14 : 1.34;
    } else if (!up[i] && (col < 16 ? dropL : dropR)) f *= 1.14;
    let c: number;
    if (shady && h < 0.75) {
      c = leaf[x + y * PARK_W];
      f *= 0.9;
    } else {
      const ka = w00[i];
      const kb = w10[i];
      const kc = w01[i];
      const kd = w11[i];
      if (aa * ka + ab * kb + ac * kc + ad * kd + arid0 > (h - 0.5) * 0.096) c = dry[x + y * PARK_W];
      else if (h < 0.06) c = 0x548834;
      else if (fa * ka + fb * kb + fc * kc + fd * kd > 0.72) c = 0x5c963a;
      else {
        const tone = wa * ka + wb * kb + wc * kc + wd * kd;
        c = tone < 1 / 3 ? M0 : tone < 2 / 3 ? M1 : M2;
      }
    }
    let R = (c >> 16) & 255;
    let G = (c >> 8) & 255;
    let B = c & 255;
    if (snow) {
      R = R * 0.8 + 47.6;
      G = G * 0.8 + 49.2;
      B = B * 0.8 + 51;
    }
    R *= f;
    G *= f;
    B *= f;
    dst[X + Y * W] = (0xff000000 | (((B > 255 ? 255 : B) * keep + addB) << 16) | (((G > 255 ? 255 : G) * keep + addG) << 8) | ((R > 255 ? 255 : R) * keep + addR)) >>> 0;
  }
}

const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 9, foot: 1, path: -9, wide: 0, fine: 0, stone: false, grass: false, dirt: false };

/** 길·물·벼랑 밑·눈이 걸친 윗면, 겉모습(hillLook.ts)을 정한 맵의 윗면 */
function richTop(kit: Kit, cell: TopCell, hasRoad: boolean, hasRiver: boolean) {
  const { dst, W, H, grain, wobble, look, tint, snow, pathHalf } = kit;
  const { px, Y0, wx, wy, level, light, shady, white, riseA, riseB, dropL, dropR, wide, fine, arid, road, river } = cell;
  const { n, w00, w10, w01, w11 } = TOP;
  const arid0 = (level - OUT_LOW) * 0.14 - 0.34;
  const parkX = ((wx % PARK_W) + PARK_W) % PARK_W;
  const parkY = ((wy % PARK_H) + PARK_H) % PARK_H;
  for (let i = 0; i < n; i++) {
    const col = TOP.col[i];
    const row = TOP.row[i];
    const X = px + col;
    const Y = Y0 + row;
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const sx = wx + col;
    const sy = wy + row;
    const h = grain[(sx & 255) + (sy & 255) * GRAIN];
    const park = ((parkX + col) % PARK_W) + ((parkY + row) % PARK_H) * PARK_W;
    const blur = (h - 0.5) * 0.16;
    const ka = w00[i];
    const kb = w10[i];
    const kc = w01[i];
    const kd = w11[i];
    const wob = wobble[(sx & 127) + (sy & 127) * WOB];
    let c: number;
    const water = hasRiver ? river[0] * ka + river[1] * kb + river[2] * kc + river[3] * kd + wob * 0.5 : 9;
    if (water < 0) {
      const at = -water;
      c = mix(tint.shallow, tint.mid, Math.min(1, at * 1.1));
      if (at > 0.9) c = mix(c, tint.deep, Math.min(0.8, (at - 0.9) * 0.6));
      if (at < tint.foamWide + 0.05 + wob * 0.08) c = tint.foam;
      else if (frac(at * 2.2 + wob * 2) < 0.07 && h > 0.25) c = mix(c, 0xd8f0ff, 0.42);
      if ((((sx * 7 + sy * 13) % 151) + 151) % 151 === 0) c = 0xe8f6ff;
      dst[X + Y * W] = tone(kit, c, 1);
      continue;
    }
    const path = hasRoad ? road[0] * ka + road[1] * kb + road[2] * kc + road[3] * kd + wob * 0.5 : 9;
    const u = TOP.u[i];
    const v = TOP.v[i];
    const wideHere = wide[0] * ka + wide[1] * kb + wide[2] * kc + wide[3] * kd;
    const fineHere = fine[0] * ka + fine[1] * kb + fine[2] * kc + fine[3] * kd;
    const dirt = kit.dirt[park];
    const base = Math.min(riseA > 0 ? u : 1, riseB > 0 ? v : 1) + wob * 0.3;
    if (look) {
      point.gx = cell.vx + u;
      point.gy = cell.vy + v;
      point.sx = sx;
      point.sy = sy;
      point.h = h;
      point.level = Math.max(0, level);
      point.near = water;
      point.foot = base;
      point.path = pathHalf - path;
      point.wide = wideHere;
      point.fine = fineHere;
      c = look.ground(point);
    } else if (water < 0.34) c = h > 0.9 ? PEBBLES[Math.floor(h * 997) % 3] : mul(dirt, water < 0.12 ? 0.82 : 0.94);
    else if (path < pathHalf) c = path > pathHalf - 0.14 && h > 0.4 ? (snow ? 0x9d8f80 : 0x8a6a40) : dirt;
    else if (base < 0.24 + blur) c = h > 0.82 ? PEBBLES[Math.floor(h * 997) % 3] : mul(dirt, 0.86);
    else if (shady && h < 0.75) c = mul(kit.leaf[park], 0.9);
    else if (arid[0] * ka + arid[1] * kb + arid[2] * kc + arid[3] * kd + arid0 > blur * 0.6) c = kit.dry[park];
    else if (h < 0.06) c = 0x548834;
    else c = fineHere > 0.72 ? 0x5c963a : HILL_MEADOW[Math.min(2, Math.floor(wideHere * 3))];
    if (snow) c = mix(c, FROST, 0.2);
    // 눈 덮인 이웃 쪽: 성기게 시작해 멀수록 다 덮인다.
    if (white > 0 && path > pathHalf - 0.2 && white + (wideHere - 0.5) * 0.7 + wob * 0.25 + blur > 0.42) c = SNOWY[Math.min(3, Math.floor((fineHere * 0.8 + h * 0.2) * 4))];
    let f = light;
    if (TOP.down[i] < 2 && (col < 16 ? riseA : riseB) < 0) f *= TOP.down[i] ? 1.14 : 1.34;
    else if (!TOP.up[i] && (col < 16 ? dropL : dropR)) f *= 1.14;
    if (riseB > 0 && v < 0.2) f *= 0.76 + v * 1.2;
    if (riseA > 0) {
      const reach = 0.3 * Math.min(3, riseA);
      if (u < reach) f *= 0.76;
      else if (u < reach + 0.08) f *= 0.88;
    }
    dst[X + Y * W] = tone(kit, c, f);
  }
}

function copy(dst: Uint32Array, spot: number, at: Int32Array, rgb: Uint32Array) {
  for (let i = 0; i < rgb.length; i++) dst[spot + at[i]] = rgb[i];
}

/** 그림 가장자리 FADE px을 다섯 단계로 끊어 안개에 묻는다. 맨 끝 두 줄은 안개색 그대로다(그림 밖 바탕과 이어짐). */
function fadeRow({ dst, W, H, grain, wobble, fogR, fogG, fogB }: Kit, y: number) {
  const ey = Math.min(y, H - 1 - y);
  const middle = ey >= FADE;
  for (let x = 0; x < W; x++) {
    if (middle && x === FADE) x = W - FADE;
    const ex = x < W - 1 - x ? x : W - 1 - x;
    const e = ex < ey ? ex : ey;
    const raw = 1 - e / FADE + wobble[((x >> 2) & 127) + ((y >> 1) & 127) * WOB] * 0.35 + (grain[(x & 255) + (y & 255) * GRAIN] - 0.5) * 0.12;
    if (raw <= 0) continue;
    const t = Math.min(1, Math.ceil(raw * 6) / 6);
    const k = e < 2 ? 1 : t * t;
    const o = dst[x + y * W];
    const B = (o >> 16) & 255;
    const G = (o >> 8) & 255;
    const R = o & 255;
    dst[x + y * W] = (0xff000000 | ((B + (fogB - B) * k) << 16) | ((G + (fogG - G) * k) << 8) | (R + (fogR - R) * k)) >>> 0;
  }
}

/** 발밑 그늘(반폭 rx의 납작한 타원) */
function shadow(dst: Uint32Array, W: number, H: number, fx: number, fy: number, rx: number) {
  for (let j = -3; j <= 3; j++) {
    const Y = fy + j;
    if (Y < 0 || Y >= H) continue;
    const half = Math.floor(rx * Math.sqrt(1 - (j * j) / 10));
    for (let X = Math.max(0, fx - half); X <= Math.min(W - 1, fx + half); X++) {
      const o = dst[X + Y * W];
      dst[X + Y * W] = (0xff000000 | ((((o >> 16) & 255) * 0.74) << 16) | ((((o >> 8) & 255) * 0.74) << 8) | ((o & 255) * 0.74)) >>> 0;
    }
  }
}

/** 나무·바위 그림 한 장의 픽셀(불투명한 것만, 0xRRGGBB)과 땅에 닿는 점 */
interface Stamp {
  xs: Int16Array;
  ys: Int16Array;
  rgb: Int32Array;
  tall: number;
  half: number;
  /** 땅 점에서 옆으로, 아래로 가장 먼 픽셀 */
  reach: number;
  low: number;
}

function stampOf(image: CanvasImageSource & { width: number; height: number }, foot: { x: number; y: number }, snowy: boolean): Stamp {
  const { width, height } = image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  const xs: number[] = [];
  const ys: number[] = [];
  const rgb: number[] = [];
  const solid = (x: number, y: number) => y >= 0 && data[(x + y * width) * 4 + 3] > 127;
  let top = height;
  let wide = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!solid(x, y)) continue;
      const i = (x + y * width) * 4;
      let c = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      // 눈 얹은 나무: 위쪽 가장자리 두 줄과 그 아래 한 줄은 성기게(xmas.ts snowCapTexture와 같은 모양)
      if (snowy) {
        if (!solid(x, y - 1)) c = mix(c, 0xf4f8ff, 0.95);
        else if (!solid(x, y - 2)) c = mix(c, 0xf4f8ff, 0.8);
        else if (!solid(x, y - 3) && (x + y) & 1) c = mix(c, 0xf4f8ff, 0.6);
      }
      xs.push(x - Math.round(foot.x));
      ys.push(y - Math.round(foot.y));
      rgb.push(c);
      top = Math.min(top, y);
      if (y > foot.y - 6) wide = Math.max(wide, Math.abs(x - foot.x));
    }
  }
  return { xs: Int16Array.from(xs), ys: Int16Array.from(ys), rgb: Int32Array.from(rgb), tall: Math.round(foot.y) - top + 1, half: Math.max(6, wide), reach: Math.max(...xs.map(Math.abs)), low: Math.max(0, height - Math.round(foot.y)) };
}

const talls = new Map<string, number>();
/** 땅에서 그림 꼭대기까지(px) */
function tallOf(name: SpriteName) {
  let tall = talls.get(name);
  if (tall === undefined) talls.set(name, (tall = stampOf(sprite(name), groundPoint(name), false).tall));
  return tall;
}

const plans = new WeakMap<HillMap, OutlandPlan>();

/** 넓은 얼룩(칸 귀퉁이 값, 칸 안은 이어서 셈함). 월드 자리로 셈해 네 방향이 같이 쓴다. */
const stainsOf = new WeakMap<OutlandPlan, { wide: Float32Array; fine: Float32Array; arid: Float32Array }>();
function* stainSteps(w1: number) {
  const wide = new Float32Array(w1 * w1);
  const fine = new Float32Array(w1 * w1);
  const arid = new Float32Array(w1 * w1);
  for (let j = 0; j < w1; j++) {
    for (let i = 0; i < w1; i++) {
      const x = i - OUT_PAD;
      const y = j - OUT_PAD;
      wide[i + j * w1] = noise(x / 3.2, y / 3.2, 31);
      fine[i + j * w1] = noise(x / 2, y / 2, 32);
      arid[i + j * w1] = (noise(x / 4.2, y / 4.2, 35) - 0.5) * 0.62;
    }
    if (j % 32 === 31) yield;
  }
  return { wide, fine, arid };
}

/** 안개색. 크리스마스에는 눈빛이 섞인다. 그림 밖의 바탕도 같은 색이어야 한다. */
export const outlandFog = (out: Outland, snow: boolean) => (snow ? mix(out.fog, 0xe6eef5, 0.6) : out.fog);

/** data.outland의 땅을 view가 보는 방향으로 frame 크기에 칠한다. snow: 크리스마스 눈이 쌓인 맵 */
export function* paintOutlandSteps(data: HillMap, out: Outland, view: HillView, frame: OutlandFrame, snow: boolean): Generator<void, HTMLCanvasElement, void> {
  const { hill, r } = view;
  const { size } = hill;
  let plan = plans.get(data);
  if (!plan) plans.set(data, (plan = yield* planOutland(data, hill, out, tallOf)));
  const { span, land, away, levels } = plan;
  const look = data.look ? HILL_LOOKS[data.look] : null;
  const { grain, wobble } = tables();
  const tex = { dirt: parkPattern('dirt', snow), leaf: parkPattern('leaf', snow), dry: parkPattern('dry', snow) };
  yield;
  const stamps = new Map<string, Stamp>();
  const stamp = (thing: number, capped: boolean, tone: number) => {
    const key = `${thing}:${capped ? 1 : 0}:${thing > 200 ? tone : 0}`;
    let s = stamps.get(key);
    if (!s) {
      const at = (thing - 1) % 100;
      const name = thing > 200 ? out.autumnWoods![at][0] : thing > 100 ? out.brush[at] : out.woods[at][0];
      s = thing > 200 ? stampOf(leafArt(name, { tone: LEAVES[tone] }), leafFoot(name, { tone: LEAVES[tone] }), capped) : stampOf(sprite(name), groundPoint(name), capped);
      stamps.set(key, s);
    }
    return s;
  };
  const faces = facesOf(data.look);
  yield;

  const w1 = span + 1;
  let stains = stainsOf.get(plan);
  if (!stains) stainsOf.set(plan, (stains = yield* stainSteps(w1)));
  const { wide, fine, arid } = stains;

  const { left, top, width: W, height: H } = frame;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const fog = outlandFog(out, snow);
  const [fogR, fogG, fogB] = [(fog >> 16) & 255, (fog >> 8) & 255, fog & 255];
  const patches = snow ? spritePixels('xmas/snow-patches') : null;
  const fogged = (0xff000000 | (fogB << 16) | (fogG << 8) | fogR) >>> 0;
  dst.fill(fogged);
  yield;
  const kit: Kit = {
    dst,
    W,
    H,
    fogR,
    fogG,
    fogB,
    keep: 1,
    snow,
    grain,
    wobble,
    ...tex,
    look,
    tint: look?.water ?? { shallow: SHALLOW, mid: MID, deep: DEEP, foam: 0xbfe0ea, foamWide: 0.07 },
    pathHalf: data.pathHalf,
  };
  const four = () => new Float64Array(4);
  const cell: TopCell = { px: 0, Y0: 0, wx: 0, wy: 0, vx: 0, vy: 0, level: 0, light: 1, shady: false, white: 0, riseA: 0, riseB: 0, dropL: false, dropR: false, wide: four(), fine: four(), arid: four(), road: four(), river: four() };
  const { pathHalf } = data;
  const setHaze = (haze: number) => {
    kit.keep = 1 - haze;
  };
  const hazeAt = (d: number) => Math.min(HAZE_MAX, HAZE_NEAR + d * HAZE);

  const back = (4 - r) % 4;
  /** 보기 칸의 자리(셈한 범위 밖이면 −1) */
  const cellAt = (vx: number, vy: number) => {
    const { x, y } = turnPoint(vx, vy, back, size - 1);
    return plan!.has(x, y) ? plan!.index(x, y) : -1;
  };
  const cornerAt = (vx: number, vy: number) => {
    const { x, y } = turnPoint(vx, vy, back, size);
    return x + OUT_PAD + (y + OUT_PAD) * w1;
  };

  /** 한 칸의 앞 두 면: from단의 윗변에서 앞 칸의 윗면까지 */
  const cliffs = (vx: number, vy: number, px: number, py: number, from: number, wet: boolean, snowy: boolean) => {
    for (const leftSide of [true, false]) {
      const n = cellAt(vx + (leftSide ? 0 : 1), vy + (leftSide ? 1 : 0));
      if (n < 0 || land[n] || levels[n] >= from) continue;
      const drop = (from - levels[n]) * TERRACE;
      const side = leftSide ? 1 : 2;
      const f = leftSide ? FACE_LEFT : FACE_RIGHT;
      const w = turnPoint(vx + (leftSide ? 0.5 : 1), vy + (leftSide ? 1 : 0.5), back, size);
      const rocky = cragAt(w.x, w.y);
      for (let k = 0; k < 16; k++) {
        const col = leftSide ? k : k + 16;
        const sx = col - 15.5;
        const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
        const along = leftSide ? vx * 16 + k : vy * 16 + 15 - k;
        const X = px + col;
        if (X < 0 || X >= W) continue;
        const crag = rocky + (hash2(along >> 1, 23) - 0.5) * 0.06 > 0.54;
        const Y = py + TILE_H - r0 - from * TERRACE;
        for (let down = 0; down < drop; down++) {
          const z = (((from * TERRACE - 1 - down) % (TERRACE * MAX_LEVEL)) + TERRACE * MAX_LEVEL) % (TERRACE * MAX_LEVEL);
          const up = drop - 1 - down;
          const rgb = wet ? fall(along, z, down, up, look?.water.fall) : mul(face(faces[side - 1], along, z, down, up, side, snowy, crag, false, look), f);
          const at = Y + down;
          if (at >= 0 && at < H) dst[X + at * W] = tone(kit, rgb, 1);
        }
      }
    }
  };

  /** 뒤가 낮은 가장자리의 바로 위(너머의 낮은 땅)를 조금 어둡게 눌러 높이 차가 보이게 한다(terrainArt.ts와 같음). high: 이 칸 윗면의 높이(px) */
  const lip = (px: number, py: number, high: number, leftLow: boolean, rightLow: boolean) => {
    if (!leftLow && !rightLow) return;
    for (let col = leftLow ? 0 : 16; col < (rightLow ? TILE_W : 16); col++) {
      const y0 = py + Math.floor(Math.abs(col - 15.5) / 2 + 0.5) - high;
      const X = px + col;
      if (X < 0 || X >= W) continue;
      for (let k = 1; k <= 4; k++) {
        const Y = y0 - k;
        if (Y < 0 || Y >= H) continue;
        const f = k <= 2 ? 0.76 : 0.88;
        const o = dst[X + Y * W];
        dst[X + Y * W] = (0xff000000 | ((((o >> 16) & 255) * f) << 16) | ((((o >> 8) & 255) * f) << 8) | ((o & 255) * f)) >>> 0;
      }
    }
  };

  /** 안개와 밝기까지 입힌 나무 픽셀과 그림 안의 자리(땅 점에서 잰 배열 거리) */
  const inks = new Map<Stamp, { at: Int32Array; rgb: Uint32Array }[]>();
  const tinted = (s: Stamp, flip: number, d: number, bright: number) => {
    let list = inks.get(s);
    if (!list) inks.set(s, (list = []));
    const slot = (d * 3 + bright) * 2 + (flip > 0 ? 1 : 0);
    const had = list[slot];
    if (had) return had;
    const twin = list[slot ^ 1];
    const at = new Int32Array(s.rgb.length);
    for (let i = 0; i < at.length; i++) at[i] = s.xs[i] * flip + s.ys[i] * W;
    const rgb = twin?.rgb ?? Uint32Array.from(s.rgb, (c) => tone(kit, c, 0.92 + bright * 0.07));
    return (list[slot] = { at, rgb });
  };

  // 뒤에서 앞으로: 칸마다 윗면, 앞 두 면, 서 있는 것
  const tallest = (6 * TERRACE + 160) / 8;
  const from = Math.floor((top - projectView(0, 0).y) / 8) - 2;
  const to = Math.ceil((top + H - projectView(0, 0).y) / 8) + tallest;
  const d0 = Math.floor((left - ORIGIN_X) / 16) - 3;
  const d1 = Math.ceil((left + W - ORIGIN_X) / 16) + 3;
  let count = 0;
  let t0 = performance.now();
  for (let sum = from; sum <= to; sum++) {
    for (let diff = d0 + ((((sum - d0) % 2) + 2) % 2); diff <= d1; diff += 2) {
      const vx = (sum + diff) / 2;
      const vy = (sum - diff) / 2;
      const k = cellAt(vx, vy);
      if (k < 0) continue;
      const p = projectView(vx, vy);
      const px = p.x - left - 16;
      const py = p.y - top;
      if (land[k]) {
        // 맵의 테두리: 0단 아래로 이어지는 벼랑
        const c = view.at(vx, vy);
        setHaze(0);
        if (c && !c.hollow) {
          const l = cellAt(vx - 1, vy);
          const b = cellAt(vx, vy - 1);
          lip(px, py, view.floorTop(c), l >= 0 && !land[l], b >= 0 && !land[b]);
          cliffs(vx, vy, px, py, 0, c.water && !c.level, snow);
        }
        continue;
      }
      const level = levels[k];
      const Y0 = py - level * TERRACE;
      const d = away[k];
      setHaze(hazeAt(d));
      if (Y0 - 160 < H && Y0 + TILE_H + 8 * TERRACE > 0) {
        const thing = plan.things[k];
        const white = plan.snow[k] / 255;
        const shady = thing > 0 && thing < 100;
        const a = cellAt(vx - 1, vy);
        const b = cellAt(vx, vy - 1);
        const heightOf = (n: number) => (n < 0 ? level : land[n] ? 0 : levels[n]);
        const riseA = heightOf(a) - level;
        const riseB = heightOf(b) - level;
        const c00 = cornerAt(vx, vy);
        const c10 = cornerAt(vx + 1, vy);
        const c01 = cornerAt(vx, vy + 1);
        const c11 = cornerAt(vx + 1, vy + 1);
        const { road, river } = plan;
        const hasRoad = Math.min(road[c00], road[c10], road[c01], road[c11]) < pathHalf + 0.8;
        const hasRiver = Math.min(river[c00], river[c10], river[c01], river[c11]) < 1;
        const nl = cellAt(vx, vy + 1);
        const nr = cellAt(vx + 1, vy);
        cell.px = px;
        cell.Y0 = Y0;
        cell.wx = px + left - ORIGIN_X;
        cell.wy = p.y;
        cell.vx = vx;
        cell.vy = vy;
        cell.level = level;
        cell.light = 1 + level * LEVEL_LIGHT;
        cell.shady = shady;
        cell.white = white;
        cell.riseA = riseA;
        cell.riseB = riseB;
        cell.dropL = nl >= 0 && !land[nl] && levels[nl] < level;
        cell.dropR = nr >= 0 && !land[nr] && levels[nr] < level;
        corners(cell.wide, wide, c00, c10, c01, c11);
        corners(cell.fine, fine, c00, c10, c01, c11);
        corners(cell.arid, arid, c00, c10, c01, c11);
        if (hasRoad || hasRiver || riseA > 0 || riseB > 0 || white || look) {
          corners(cell.road, road, c00, c10, c01, c11);
          corners(cell.river, river, c00, c10, c01, c11);
          richTop(kit, cell, hasRoad, hasRiver);
        } else plainTop(kit, cell);
        lip(px, py, level * TERRACE, riseA < 0, riseB < 0);
        if (patches && !thing && !hasRiver) {
          const { x, y } = turnPoint(vx, vy, back, size - 1);
          if (hash2(x + 13, y + 57) < (hasRoad ? PATCHES * 0.4 : PATCHES)) {
            const f = Math.floor(hash2(x + 3, y + 71) * 4) * 32;
            for (let t = 0; t < TOP.n; t++) {
              const col = TOP.col[t];
              const row = TOP.row[t];
              const i = (f + col + row * patches.width) * 4;
              const alpha = patches.data[i + 3] / 255;
              const X = px + col;
              const Y = Y0 + row;
              if (!alpha || X < 0 || Y < 0 || X >= W || Y >= H) continue;
              const add = alpha * kit.keep;
              const rest = 1 - add;
              const o = dst[X + Y * W];
              dst[X + Y * W] = (0xff000000 | ((((o >> 16) & 255) * rest + patches.data[i + 2] * add) << 16) | ((((o >> 8) & 255) * rest + patches.data[i + 1] * add) << 8) | ((o & 255) * rest + patches.data[i] * add)) >>> 0;
            }
          }
        }
        if (level > OUT_LOW) cliffs(vx, vy, px, py, level, false, snow || white > 0.5);
        if (thing) {
          const { x, y } = turnPoint(vx, vy, back, size - 1);
          const s = stamp(thing, snow || white > 0.45, Math.floor(hash2(x + 5, y + 63) * LEAVES.length));
          const flip = thing < 200 && hash2(x + 9, y + 3) > 0.5 ? -1 : 1;
          const fx = px + 16 + Math.round((hash2(x + 21, y) - 0.5) * 8);
          const fy = Y0 + 8 + Math.round((hash2(x, y + 33) - 0.5) * 3);
          shadow(dst, W, H, fx, fy, Math.round(s.half + 3));
          // 같은 나무·같은 거리·같은 밝기는 한 번만 물들여 두고 그대로 옮긴다.
          const shadeTree = thing < 100 ? Math.floor(hash2(x + 41, y + 8) * 3) : 1;
          const { at, rgb } = tinted(s, flip, Math.min(d, HAZE_FAR), shadeTree);
          const spot = fx + fy * W;
          if (fx - s.reach >= 0 && fx + s.reach < W && fy - s.tall > 0 && fy + s.low < H) copy(dst, spot, at, rgb);
          else {
            for (let i = 0; i < rgb.length; i++) {
              const X = fx + s.xs[i] * flip;
              const Y = fy + s.ys[i];
              if (X >= 0 && Y >= 0 && X < W && Y < H) dst[X + Y * W] = rgb[i];
            }
          }
        }
      }
      // 시각을 읽는 것도 칸마다 하면 굽는 시간의 십분의 일이 넘는다.
      if ((++count & 15) === 0 && performance.now() - t0 > STEP_MS) {
        yield;
        t0 = performance.now();
      }
    }
  }

  // 가장자리 안개
  for (let y = 0; y < H; y++) {
    fadeRow(kit, y);
    if ((y & 7) === 0 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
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

