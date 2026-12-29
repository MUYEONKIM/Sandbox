import { fieldAt, fieldPatternSteps, isField, type FieldPattern } from './fieldPattern';
import { cityGround } from './fieldCity';
import { propArt } from '../game/interiorTurn';
import { townThings, type TownThing } from '../game/townEdge';
import { TOWN_TONES } from './townPalette';
import { streetBeyond } from './fieldStreet';
import { TILE_H, TILE_W } from '../config';
import { StormWalls } from '../game/cliffWall';
import { OUT_LOW, OUT_PAD, planOutland, type Outland, type OutlandPlan } from '../game/outland';
import type { HillMap } from '../game/hillMaps';
import { MAX_LEVEL, TERRACE, type HillView } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { HILL_LOOKS, type HillLook, type LookPoint } from './hillLook';
import { leafArt, leafFoot, type LeafTone } from './mapleLeaf';
import { paintNightSteps } from './nightField';
import { PARK_H, PARK_W, parkPattern } from './parkPattern';
import { frac, hash2 } from './pixels';
import { groundPoint, sprite, spritePixels, type SpriteName } from './sprites';
import { FAR_LIT_KINDS, farLitBase, farLitWindows, farWindowCount, farWindowPixels, townWindows } from './farWindows';
import { cragAt, face, facesOf, fall, FACE_LEFT, FACE_RIGHT, LEVEL_LIGHT, mix, mul, wallDark } from './terrainArt';
import { paintDeepSteps } from './abyssDeep';
import { paintDuneSteps } from './duneSea';
import { paintCitySteps } from './hellCity';
import { paintAshSteps } from './ashField';
import { paintDenSteps } from './iceDen';
import { paintCaveSteps } from './stillCave';
import { paintHallSteps } from './stillHall';
import { paintStillSteps, type StillThing } from './stillSea';
import { DEEP, HILL_MEADOW, MID, noise, PEBBLES, SHALLOW } from './workGround';

/**
 * 맵 바깥의 땅 그리기(2026-12-21, 셈은 game/outland.ts). 방향마다 그림 한 장을 구워 바닥 그림 밑에 깐다. 나무와 바위도 함께 구우므로 매 프레임 늘어나는 것은 그림 한 장이다.
 * - 맵의 바닥 그림이 늘 위에 있어 바깥 땅은 사람·포탈·다리를 가리지 못한다.
 * - 맵의 테두리 칸은 0단 아래로 이어지는 벼랑(물이면 폭포)만 여기서 그린다. 바닥 그림에 있던 바탕 타일의 옆면은 terrainArt.ts가 지운다.
 * - 멀수록 안개색이 옅게 섞여 걷는 땅과 구별되고, 그림의 가장자리는 안개로 끝난다.
 */

/** 그림이 덮는 월드 범위(px) */
export interface OutlandFrame {
  /** 화면이 그림보다 작아 카메라가 그림 끝을 넘지 못한다. 폭풍 구름(Outland.storm)은 이때 가장자리를 흐리지 않는다. */
  covers?: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
}

const FROST = 0xeef6ff;
/** 크리스마스 눈 얼룩(xmas.ts paintSnowGround와 같은 그림, 한 칸짜리 넷)이 얹히는 칸의 비율 */
const PATCHES = 0.3;
const SNOWY = [0xd6e1ec, 0xe1e9f3, 0xebf2f8, 0xf3f8fc];
/** 늘 눈이 깊은 맵의 눈밭(workGround.ts DRIFT와 같음) */
const DRIFT = [0xbfcde0, 0xccd8e7, 0xd7e1ed, 0xe1e9f3, 0xebf2f8];
const LEAVES: readonly LeafTone[] = ['orange', 'red', 'gold'];
/** 늘 눈이 깊은 맵의 다져진 눈길(workGround.ts와 같은 색) */
const TRODDEN = [0xb3b8c3, 0xbcc1cb, 0xabb0bc];
/** 물 윗면은 땅보다 이만큼 낮다(workGround.ts WATER_DROP). 넓은 물 칸도 맵의 물과 같은 높이로 칠한다. */
const WATER_DROP = 4;
/** 물 뒤로 드러나는 둑(workGround.ts 언덕 맵의 bank와 같은 색) */
const BANK = [0x8e8270, 0x74573a, 0x664b31];
const DEEP_BANK = [0xc3d7e6, 0xa9c4d9, 0xa9c4d9];
/** 한 번에 쓰는 시간(ms) */
const STEP_MS = 2.5;
/** 안개: 맵 바로 밖의 값(걷는 땅과 구별됨), 멀어지는 칸마다 짙어지는 만큼, 가장 짙은 값, 그림 가장자리에서 완전히 흐려지는 폭(px) */
const HAZE_NEAR = 0.05;
const HAZE = 0.014;
const HAZE_MAX = 0.4;
/** 빽빽한 숲(Outland.thicket)의 안개: 맵 끝에서 0이고 훨씬 빨리 짙어진다. */
const THICK = 0.036;
const THICK_MAX = 0.72;
/** 숲의 겉모습이 맵 밖 땅에 곱하는 0.8(forestLook.ts)을 되돌리는 값 */
const OUT_LIGHT = 1.25;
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
      // 네 조각으로 끊은 자리(맵의 물결은 한 칸에 4 × 4 값이다, workGround.ts swirl)
      const uq = (Math.floor(u * 4) + 0.5) / 4;
      const vq = (Math.floor(v * 4) + 0.5) / 4;
      px.push([col, row, u, v, row - r0, TILE_H - r0 - 1 - row, (1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v, (1 - uq) * (1 - vq), uq * (1 - vq), (1 - uq) * vq, uq * vq]);
    }
  }
  const take = (k: number) => Float32Array.from(px, (p) => p[k]);
  const whole = (k: number) => Int32Array.from(px, (p) => p[k]);
  return { n: px.length, col: whole(0), row: whole(1), u: take(2), v: take(3), down: whole(4), up: whole(5), w00: take(6), w10: take(7), w01: take(8), w11: take(9), q00: take(10), q10: take(11), q01: take(12), q11: take(13) };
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
  /** 시작마을과 같은 무늬로 칠하는 맵의 무늬 */
  field?: FieldPattern | null;
  /** 맵 바닥 그림의 왼쪽 끝까지(월드 px): 무늬가 맵 가장자리에서 이어진다. */
  shift: number;
  /** 들판 무늬 맵의 바깥 길이 흙길이다(outland.ts dirtRoad) */
  dirtRoad?: boolean;
  /** 보기를 월드로 되돌리는 회전 수와 맵 한 변 */
  back: number;
  size: number;
  grain: Float32Array;
  wobble: Float32Array;
  dirt: Int32Array;
  leaf: Int32Array;
  dry: Int32Array;
  look: HillLook | null;
  tint: HillLook['water'];
  pathHalf: number;
  /** 늘 눈이 깊은 바깥: 길도 다져진 눈 */
  deep: boolean;
  /** 크리스마스에 물가에 살얼음이 낀다(따뜻한 물이 아닌 맵) */
  icy: boolean;
}

/** 윗면 한 칸: 그림 안의 자리, 무늬의 자리(월드 px), 보기 칸, 둘레보다 높고 낮음, 네 귀퉁이의 얼룩·길·물 값 */
interface TopCell {
  /** 눈이 깊은 맵: 칸 귀퉁이의 월드 자리와 보기 축 둘의 월드 방향 */
  world: readonly number[];
  px: number;
  Y0: number;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  level: number;
  /** 마른 풀이 더 덮는 만큼 0~1 */
  parch: number;
  light: number;
  shady: boolean;
  white: number;
  /** 도시(town) 바닥의 종류 */
  floor: number;
  riseA: number;
  riseB: number;
  dropL: boolean;
  dropR: boolean;
  wide: Float64Array;
  fine: Float64Array;
  arid: Float64Array;
  road: Float64Array;
  river: Float64Array;
  /** thicket: 네 귀퉁이의 밝기. 맵 끝에서는 걷는 땅과 같고 멀수록 어둡다. */
  dusk?: Float64Array;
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
  const { dst, W, H, grain, leaf, dry, snow, keep, field } = kit;
  const { px, Y0, wx, wy, light, shady, riseA, riseB, dropL, dropR } = cell;
  const addR = kit.fogR * (1 - keep);
  const addG = kit.fogG * (1 - keep);
  const addB = kit.fogB * (1 - keep);
  const { n, col: cols, row: rows, down, up, w00, w10, w01, w11 } = TOP;
  const [wa, wb, wc, wd] = [cell.wide[0], cell.wide[1], cell.wide[2], cell.wide[3]];
  const [fa, fb, fc, fd] = [cell.fine[0], cell.fine[1], cell.fine[2], cell.fine[3]];
  const [aa, ab, ac, ad] = [cell.arid[0], cell.arid[1], cell.arid[2], cell.arid[3]];
  const arid0 = (cell.level - OUT_LOW) * 0.14 - 0.34 + cell.parch;
  const parkX = ((wx % PARK_W) + PARK_W) % PARK_W;
  const parkY = ((wy % PARK_H) + PARK_H) % PARK_H;
  const [M0, M1, M2] = HILL_MEADOW;
  const ground = field ? (shady ? field.verge : field.lawn) : null;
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
    if (ground) c = ground[fieldAt(wx + kit.shift + col, wy + row)];
    else if (shady && h < 0.75) {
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
    if (snow && !field) {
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

const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 9, foot: 1, path: -9, wide: 0, fine: 0, stone: false, grass: false, dirt: false, out: true };

/** 길·물·벼랑 밑·눈이 걸친 윗면, 겉모습(hillLook.ts)을 정한 맵의 윗면 */
function richTop(kit: Kit, cell: TopCell, hasRoad: boolean, hasRiver: boolean) {
  const { dst, W, H, grain, wobble, look, tint, snow, pathHalf } = kit;
  const { px, Y0, wx, wy, level, light, shady, white, riseA, riseB, dropL, dropR, wide, fine, arid, road, river, dusk } = cell;
  const { n, w00, w10, w01, w11 } = TOP;
  // 포장한 차도는 가장자리가 곧다.
  const roadWob = look?.straightRoads ? 0 : 0.5;
  const arid0 = (level - OUT_LOW) * 0.14 - 0.34 + cell.parch;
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
    const path = hasRoad ? road[0] * ka + road[1] * kb + road[2] * kc + road[3] * kd + wob * roadWob : 9;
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
      point.built = cell.floor << 4;
      if (kit.field && look.street) {
        const g = turnPoint(point.gx, point.gy, kit.back, kit.size);
        point.gx = g.x;
        point.gy = g.y;
        point.sx += kit.shift;
        c = look.street.kind ? cityGround(look.street.kind, kit.field, point, snow, kit.back) : streetBeyond(kit.field, point, look.street, snow, kit.back);
      } else c = look.ground(point);
    } else if (kit.field) {
      const at = fieldAt(sx + kit.shift, sy);
      const rag = kit.field.rag[at];
      const f = kit.field;
      // 큰길은 맵 안과 같은 자연석이 이어지고, 가장자리는 밟은 흙이다.
      if (water < 0.4 + rag * 0.3) c = water < 0.14 ? mul(f.soil[at], 0.8) : f.verge[at];
      else if (path < pathHalf + rag * 0.4) c = !kit.dirtRoad && path < pathHalf * 0.8 && f.stoneId[at] ? f.stone[at] : f.soil[at];
      else c = base < 0.24 || shady || path < pathHalf + 0.35 + rag * 0.5 ? f.verge[at] : f.lawn[at];
    } else if (water < 0.34) c = h > 0.9 ? PEBBLES[Math.floor(h * 997) % 3] : mul(dirt, water < 0.12 ? 0.82 : 0.94);
    else if (path < pathHalf) c = kit.deep ? (path > pathHalf - 0.14 ? 0x929bab : TRODDEN[Math.floor(h * 2.99)]) : path > pathHalf - 0.14 && h > 0.4 ? (snow ? 0x9d8f80 : 0x8a6a40) : dirt;
    else if (base < 0.24 + blur) c = h > 0.82 ? PEBBLES[Math.floor(h * 997) % 3] : mul(dirt, 0.86);
    else if (shady && h < 0.75) c = mul(kit.leaf[park], 0.9);
    else if (arid[0] * ka + arid[1] * kb + arid[2] * kc + arid[3] * kd + arid0 > blur * 0.6) c = kit.dry[park];
    else if (h < 0.06) c = 0x548834;
    else c = fineHere > 0.72 ? 0x5c963a : HILL_MEADOW[Math.min(2, Math.floor(wideHere * 3))];
    if (snow && !kit.field) c = mix(c, FROST, 0.2);
    // 눈 덮인 이웃 쪽: 성기게 시작해 멀수록 다 덮인다.
    if (white > 0 && path > pathHalf - 0.2 && white + (wideHere - 0.5) * 0.7 + wob * 0.25 + blur > 0.42) {
      if (kit.field) {
        const at = fieldAt(sx + kit.shift, sy);
        c = snow ? kit.field.lawn[at] : TOWN_TONES.powder[Math.max(3, Math.min(8, Math.round(5.5 + kit.field.drift[at] * 2 + kit.field.rag[at])))];
      } else if (kit.deep) {
        const g = cell.world;
        const ripple = frac((g[0] + u * g[2] + v * g[4]) * 0.75 - (g[1] + u * g[3] + v * g[5]) * 1.35 + fineHere * 2.4);
        const drift = wideHere * 1.5 - 0.25 + (h - 0.5) * 0.14 + (ripple < 0.1 ? -0.2 : ripple < 0.24 ? 0.16 : 0);
        c = DRIFT[base < 0.3 + blur ? 0 : Math.max(0, Math.min(4, Math.round(drift * 4)))];
      } else c = SNOWY[Math.min(3, Math.floor((fineHere * 0.8 + h * 0.2) * 4))];
    }
    let f = dusk ? light * (path < pathHalf ? 1 / OUT_LIGHT : 1) * (dusk[0] * ka + dusk[1] * kb + dusk[2] * kc + dusk[3] * kd) : light;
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

/** 넓은 물 칸의 윗면: 땅보다 WATER_DROP 낮게, 맵의 물(workGround.ts)과 같은 빛깔로 칠한다. cell.river의 네 귀퉁이 값은 가장 가까운 땅까지(칸), cell.fine은 물결의 결 */
function waterTop(kit: Kit, cell: TopCell) {
  const { dst, W, H, grain, wobble, tint, icy } = kit;
  const { px, wx, wy, river, fine } = cell;
  const Y0 = cell.Y0 + WATER_DROP;
  const { n, col: cols, row: rows, w00, w10, w01, w11, q00, q10, q01, q11 } = TOP;
  const [ra, rb, rc, rd] = [river[0], river[1], river[2], river[3]];
  const foam = icy ? 0.2 : tint.foamWide;
  for (let i = 0; i < n; i++) {
    const col = cols[i];
    const row = rows[i];
    const X = px + col;
    const Y = Y0 + row;
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const sx = wx + col;
    const sy = wy + row;
    const h = grain[(sx & 255) + (sy & 255) * GRAIN];
    const wob = wobble[(sx & 127) + (sy & 127) * WOB];
    const reach = ra * w00[i] + rb * w10[i] + rc * w01[i] + rd * w11[i];
    // 맵 물과 같은 거리까지만 셈한다(workGround.ts depth 1.5칸, broad 5칸).
    const at = Math.min(1.5, reach);
    let c: number;
    if (at < foam + wob * 0.2) c = icy ? (h > 0.3 ? 0xd5e8f3 : 0xb9d6e6) : tint.foam;
    else {
      c = mix(tint.shallow, tint.mid, Math.min(1, at * 1.1));
      if (at > 0.9) c = mix(c, tint.deep, Math.min(1, (at - 0.9) * 0.9));
      const far = Math.min(5, reach) + (h - 0.5) * 0.5;
      if (far > 2) c = mix(c, tint.deep, Math.min(1, (far - 2) * 0.28));
      if (frac(at * 2.2 + fine[0] * q00[i] + fine[1] * q10[i] + fine[2] * q01[i] + fine[3] * q11[i]) < 0.07 && h > 0.25) c = mix(c, tint.ripple ?? 0xd8f0ff, 0.42);
    }
    if ((((sx * 7 + sy * 13) % 151) + 151) % 151 === 0) c = tint.ripple ?? 0xe8f6ff;
    dst[X + Y * W] = tone(kit, c, 1);
  }
}

function copy(dst: Uint32Array, spot: number, at: Int32Array, rgb: Uint32Array) {
  for (let i = 0; i < rgb.length; i++) dst[spot + at[i]] = rgb[i];
}

/** 그림 가장자리 FADE px을 다섯 단계로 끊어 안개에 묻는다. 맨 끝 두 줄은 안개색 그대로다(그림 밖 바탕과 이어짐). */
function fadeRow({ dst, W, H, grain, wobble, fogR, fogG, fogB }: Pick<Kit, 'dst' | 'W' | 'H' | 'grain' | 'wobble' | 'fogR' | 'fogG' | 'fogB'>, y: number) {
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
/** 벽을 타일 줄에 맞추며 앞 모서리가 내려온 먼 집들(px). 세울 자리를 고를 때는 빼서 배치가 그대로다. */
const LOWERED: Record<string, number> = {
  'land/ct-far-b': 2, 'land/ct-far-c': 4, 'land/ct-far-d': 4,
  'city/tw-far-e': 3, 'city/tw-far-f': 4, 'city/tw-far-g': 4,
  'city/dn-far-a': 1, 'city/dn-far-b': 3, 'city/dn-far-c': 3, 'city/dn-far-d': 1,
};
/** 땅에서 그림 꼭대기까지(px) */
function tallOf(name: SpriteName) {
  let tall = talls.get(name);
  if (tall === undefined) talls.set(name, (tall = stampOf(sprite(name), groundPoint(name), false).tall - (LOWERED[name.replace(/-x$/, '')] ?? 0)));
  return tall;
}

const plans = new WeakMap<HillMap, OutlandPlan>();

/** 넓은 얼룩(칸 귀퉁이 값, 칸 안은 이어서 셈함). 월드 자리로 셈해 네 방향이 같이 쓴다. */
const stainsOf = new WeakMap<OutlandPlan, { wide: Float32Array; fine: Float32Array; arid: Float32Array }>();
function* stainSteps(w1: number, deep: boolean) {
  const wide = new Float32Array(w1 * w1);
  const fine = new Float32Array(w1 * w1);
  const arid = new Float32Array(w1 * w1);
  for (let j = 0; j < w1; j++) {
    for (let i = 0; i < w1; i++) {
      const x = i - OUT_PAD;
      const y = j - OUT_PAD;
      // 눈이 깊은 맵은 눈밭의 결(workGround.ts drift, lane)과 같은 자료를 쓴다.
      wide[i + j * w1] = deep ? noise(x / 5.5, y / 5.5, 41) * 0.8 + noise(x / 1.7, y / 1.7, 42) * 0.2 : noise(x / 3.2, y / 3.2, 31);
      fine[i + j * w1] = deep ? noise(x / 3, y / 3, 43) : noise(x / 2, y / 2, 32);
      arid[i + j * w1] = (noise(x / 4.2, y / 4.2, 35) - 0.5) * 0.62;
    }
    if (j % 32 === 31) yield;
  }
  return { wide, fine, arid };
}

/** 빽빽한 숲(Outland.thicket)의 칸 귀퉁이 밝기: 맵 끝에서는 걷는 땅과 같고 여덟 칸에 걸쳐 어두워진다. */
function duskField({ span, land, away }: OutlandPlan) {
  const w1 = span + 1;
  const field = new Float32Array(w1 * w1);
  const at = (i: number, j: number) => {
    const k = Math.max(0, Math.min(span - 1, i)) + Math.max(0, Math.min(span - 1, j)) * span;
    return land[k] ? 0 : away[k];
  };
  for (let j = 0; j < w1; j++) {
    for (let i = 0; i < w1; i++) {
      const d = (at(i - 1, j - 1) + at(i, j - 1) + at(i - 1, j) + at(i, j)) / 4;
      field[i + j * w1] = OUT_LIGHT - Math.min(1, d / 8) * 0.7;
    }
  }
  return field;
}

/**
 * 넓은 물 둘레의 칸 귀퉁이 값: 물 칸에서 가장 가까운 땅까지(deep), 땅 칸에서 가장 가까운 물까지에 0.3을 더한 것과 강을 합친 값(near, 물가의 모래·자갈).
 * 넓은 물이 없는 맵은 null. 월드 자리로 셈해 네 방향이 같이 쓴다.
 */
const shoresOf = new WeakMap<OutlandPlan, { deep: Float32Array; near: Float32Array; swirl: Float32Array } | null>();
function shoreFields(plan: OutlandPlan) {
  if (shoresOf.has(plan)) return shoresOf.get(plan)!;
  const { span, wet, land, depth, hill } = plan;
  let fields: { deep: Float32Array; near: Float32Array; swirl: Float32Array } | null = null;
  if (wet.includes(1)) {
    const coast = new Float32Array(span * span);
    for (let k = 0; k < coast.length; k++) coast[k] = wet[k] || (land[k] && hill.isWater((k % span) - OUT_PAD, Math.floor(k / span) - OUT_PAD)) ? 0 : 99;
    const pass = (k: number, steps: readonly (readonly [number, number])[]) => {
      for (const [s, c] of steps) if (coast[k + s] + c < coast[k]) coast[k] = coast[k + s] + c;
    };
    for (let y = 1; y < span - 1; y++) for (let x = 1; x < span - 1; x++) pass(x + y * span, [[-1, 1], [-span, 1], [-span - 1, 1.41], [-span + 1, 1.41]]);
    for (let y = span - 2; y > 0; y--) for (let x = span - 2; x > 0; x--) pass(x + y * span, [[1, 1], [span, 1], [span + 1, 1.41], [span - 1, 1.41]]);
    const w1 = span + 1;
    const deep = new Float32Array(w1 * w1);
    const near = new Float32Array(w1 * w1);
    // 물결의 결은 맵의 물(workGround.ts swirl)과 같은 무늬가 이어진다.
    const swirl = new Float32Array(w1 * w1);
    for (let cj = 0; cj <= span; cj++) {
      for (let ci = 0; ci <= span; ci++) {
        let d = 99;
        let c = 99;
        for (const [i, j] of [[ci - 1, cj - 1], [ci, cj - 1], [ci - 1, cj], [ci, cj]]) {
          if (i < 0 || j < 0 || i >= span || j >= span) continue;
          d = Math.min(d, depth[i + j * span]);
          c = Math.min(c, coast[i + j * span]);
        }
        deep[ci + cj * w1] = d;
        if (d > 0 || c < 2) swirl[ci + cj * w1] = noise((ci - OUT_PAD) * 0.8, (cj - OUT_PAD) * 0.8, 37) * 1.6;
        near[ci + cj * w1] = Math.min(plan.river[ci + cj * w1], c + 0.3);
      }
    }
    fields = { deep, near, swirl };
  }
  shoresOf.set(plan, fields);
  return fields;
}

/** 하늘 섬(Outland.sky): 먼 대륙은 맵 한 칸에 네 칸씩 작게 그려 아주 높이 떠 있어 보이게 한다. 구름 바다와 먼 대륙의 단 */
const MINI = 4;
const FAR = -26;
const CLOUD_LEVEL = -5;
const FAR_KEEP = 0.4;
/** 먼 대륙 무늬(512칸 정사각형, 되풀이): 눈 덮인 산, 침엽수 숲, 풀밭, 밭, 호수와 강 */
let farLand: Uint32Array | null = null;
function* farLandSteps(): Generator<void, Uint32Array, void> {
  if (farLand) return farLand;
  const N = 512;
  const land = new Uint32Array(N * N);
  const wrap = (x: number, y: number, s: number, seed: number) => {
    // 되풀이되는 값 잡음: 512칸마다 이어진다.
    const p = N / s;
    const fx = x / s;
    const fy = y / s;
    const xi = Math.floor(fx);
    const yi = Math.floor(fy);
    const u = fx - xi;
    const v = fy - yi;
    const g = (a: number, b: number) => hash2((((a % p) + p) % p) + seed * 977, ((b % p) + p) % p);
    const a = g(xi, yi);
    const b = g(xi + 1, yi);
    const c = g(xi, yi + 1);
    const d = g(xi + 1, yi + 1);
    const su = u * u * (3 - 2 * u);
    const sv = v * v * (3 - 2 * v);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const high = wrap(x, y, 64, 1) * 0.7 + wrap(x, y, 16, 2) * 0.3;
      const wet = wrap(x, y, 32, 3) * 0.75 + wrap(x, y, 8, 4) * 0.25;
      const ridge = Math.abs(wrap(x, y, 128, 5) - 0.5);
      const h = hash2(x + 7, y + 3);
      let c: number;
      if (wet < 0.27 || ridge < 0.012) c = h > 0.85 ? 0x8ec0e6 : 0x6fa6d6;
      else if (high > 0.62) c = h > 0.5 ? 0xeef3f8 : 0xdde6ef;
      else if (high > 0.57) c = h > 0.6 ? 0x9a9aa0 : 0xb8bcc4;
      else if (wrap(x, y, 24, 6) > 0.56) c = h > 0.8 ? 0x5a8c4c : h > 0.3 ? 0x3f6b3a : 0x35603a;
      else if (wrap(x, y, 12, 7) > 0.62) c = (x + (y >> 1)) % 4 < 2 ? 0xb9c56a : 0xa7b85c;
      else c = h > 0.7 ? 0x8bb862 : 0x7fae5a;
      land[x + y * N] = c;
    }
    if ((y & 31) === 31) yield;
  }
  return (farLand = land);
}

/** 뭉게구름 한 덩이: 둥근 덩어리들을 이어 붙이고 밑은 평평하다. px는 0 빈 곳, 1~5 밝은 빛깔부터 */
interface Cloud {
  w: number;
  h: number;
  /** 구름이 놓이는 바닥 줄(위에서부터) */
  base: number;
  px: Uint8Array;
}
let clouds: Cloud[] | null = null;
/** 폭풍 구름: 밑도 둥글둥글하다. 벽 앞에 뜬 구름은 밑을 가려 줄 앞 구름이 없다. */
let stormClouds: Cloud[] | null = null;
/** 구름 그림: 좁은 것부터 넓은 것까지 여섯 폭에 셋씩 */
const CLOUD_WIDTHS = [34, 52, 72, 96, 122, 150];
function* cloudSteps(storm = false): Generator<void, Cloud[], void> {
  const kept = storm ? stormClouds : clouds;
  if (kept) return kept;
  const made: Cloud[] = [];
  for (const wide of CLOUD_WIDTHS) {
    for (let n = 0; n < 3; n++) {
      const seed = wide * 7 + n * 131;
      const balls: { x: number; y: number; r: number }[] = [];
      const count = 4 + Math.round(wide / 22);
      for (let i = 0; i < count; i++) {
        const t = ((i + 0.5) / count) * 2 - 1;
        const r = wide * (0.1 + 0.09 * (1 - t * t) + 0.05 * hash2(i, seed));
        balls.push({ x: wide / 2 + t * (wide / 2 - r), y: -r * 0.45 - (1 - t * t) * wide * 0.07 * hash2(i + 9, seed), r });
      }
      for (let i = 0; i < Math.round(wide / 34); i++) {
        const t = (hash2(i + 21, seed) - 0.5) * 0.9;
        const r = wide * (0.1 + 0.05 * hash2(i + 31, seed));
        balls.push({ x: wide / 2 + t * wide * 0.7, y: -wide * (0.17 + 0.07 * hash2(i + 41, seed)), r });
      }
      const high = Math.ceil(Math.max(...balls.map((b) => b.r * 0.86 - b.y)));
      const body = high + 4;
      const h = storm ? high + Math.ceil(Math.max(...balls.map((b) => b.r * 0.86 + b.y))) : body;
      const px = new Uint8Array(wide * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < wide; x++) {
          const v = y - high;
          let best = 0;
          let light = 0;
          for (const b of balls) {
            const dx = (x + 0.5 - b.x) / b.r;
            const dy = (v + 0.5 - b.y) / (b.r * 0.86);
            const z = 1 - dx * dx - dy * dy;
            if (z <= 0) continue;
            const up = z * b.r * b.r;
            if (up > best) {
              best = up;
              light = -dy * 0.9 - dx * 0.35;
            }
          }
          if (!best) continue;
          // 덩어리마다의 볕과 구름 전체의 위아래 그늘을 섞는다.
          const shade = light * 0.45 + (0.5 - y / body) * 0.95 + (hash2(x + seed, y) - 0.5) * 0.1;
          px[x + y * wide] = shade > 0.3 ? 1 : shade > 0.02 ? 2 : shade > -0.26 ? 3 : shade > -0.5 ? 4 : 5;
        }
      }
      made.push({ w: wide, h, px, base: body });
      yield;
    }
  }
  return storm ? (stormClouds = made) : (clouds = made);
}

function putCloud({ dst, W, H }: Kit, { w, h, px }: Cloud, x0: number, y0: number, flip: boolean, colors: Uint32Array) {
  for (let y = Math.max(0, -y0); y < h && y0 + y < H; y++) {
    const row = (y0 + y) * W + x0;
    for (let x = Math.max(0, -x0); x < w && x0 + x < W; x++) {
      const c = px[(flip ? w - 1 - x : x) + y * w];
      if (c) dst[row + x] = colors[c];
    }
  }
}

/** 무지개: 폭포 윗변에서 이만큼 아래가 원의 가운데, 바깥 반지름, 띠 하나의 두께(px), 가장 짙은 곳의 불투명도 */
const RAINBOW_DROP = 290;
const RAINBOW_R = 168;
const RAINBOW_BAND = 5;
const RAINBOW_ALPHA = 0.62;
const RAINBOW = [0xe8584a, 0xf2a03e, 0xf6dc5c, 0x7ccc6a, 0x58a8e8, 0x8c74d8];

/** 구름 바다 위에 반투명한 무지개 반원을 섞는다. 두 끝은 구름 속으로 흐려진다. 섬과 폭포는 바닥 그림이 그 위를 덮는다. */
function paintRainbow({ dst, W, H }: Kit, cx: number, cy: number) {
  const inner = RAINBOW_R - RAINBOW.length * RAINBOW_BAND;
  for (let Y = Math.max(0, Math.round(cy - RAINBOW_R)); Y < Math.min(H, Math.round(cy + 4)); Y++) {
    const dy = Y + 0.5 - cy;
    for (let X = Math.max(0, Math.round(cx - RAINBOW_R)); X < Math.min(W, Math.round(cx + RAINBOW_R)); X++) {
      const dx = X + 0.5 - cx;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= RAINBOW_R || d < inner) continue;
      // 두 끝(원의 가운데 높이 가까이)은 흐려진다.
      const up = Math.min(1, Math.max(0, -dy / (RAINBOW_R * 0.55)));
      const a = RAINBOW_ALPHA * up * up * (3 - 2 * up);
      if (a <= 0.02) continue;
      const c = RAINBOW[Math.floor((RAINBOW_R - d) / RAINBOW_BAND)];
      const i = X + Y * W;
      const o = dst[i];
      const r = (o & 255) * (1 - a) + ((c >> 16) & 255) * a;
      const g = ((o >> 8) & 255) * (1 - a) + ((c >> 8) & 255) * a;
      const b = ((o >> 16) & 255) * (1 - a) + (c & 255) * a;
      dst[i] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
    }
  }
}

/**
 * 안개 골짜기(Outland.mist): 바탕을 안개빛으로 채우고, 맵에서 떨어진 자리에 먼 돌기둥 봉우리를 흐리게 세운다. 멀수록 안개에 묻힌다.
 * 밑동은 뒤이어 깔리는 구름 바다가 덮는다. 한 번 굽는 그림이라 매 프레임 비용은 없다.
 */
function* paintMistSteps(kit: Kit, plan: OutlandPlan, r: number, left: number, top: number): Generator<void, void, void> {
  const { dst, W, H, fogR, fogG, fogB } = kit;
  const { size, span, away } = plan;
  // 골짜기 바닥 쪽은 조금 어둡고 푸르다: 넓은 얼룩으로만 달라진다.
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const v = noise((X + left) / 190, (Y + top) / 95, 61) * 0.7 + noise((X + left) / 60, (Y + top) / 30, 62) * 0.3;
      const k = v < 0.42 ? 0.9 : v < 0.6 ? 0.95 : 1;
      dst[X + Y * W] = (0xff000000 | ((fogB * (k + (1 - k) * 0.4)) << 16) | ((fogG * k) << 8) | (fogR * k)) >>> 0;
    }
    if ((Y & 31) === 31) yield;
  }
  const peaks: { x: number; y: number; wide: number; tall: number; keep: number; seed: number }[] = [];
  for (let wy = -OUT_PAD; wy < size + OUT_PAD; wy += 5) {
    for (let wx = -OUT_PAD; wx < size + OUT_PAD; wx += 5) {
      if (hash2(wx + 17, wy + 53) < 0.52) continue;
      const x = wx + hash2(wx + 7, wy + 3) * 4;
      const y = wy + hash2(wx + 29, wy + 11) * 4;
      const d = away[Math.min(span - 1, Math.max(0, Math.floor(x) + OUT_PAD)) + Math.min(span - 1, Math.max(0, Math.floor(y) + OUT_PAD)) * span];
      if (d < 7) continue;
      const v = turnPoint(x, y, r, size);
      const p = projectView(v.x, v.y);
      const seed = wx * 31 + wy * 7;
      peaks.push({ x: Math.round(p.x - left), y: Math.round(p.y - top), wide: 16 + Math.floor(hash2(seed, 1) * 26), tall: 70 + Math.floor(hash2(seed, 2) * 120), keep: Math.max(0.14, 0.62 - d * 0.012), seed });
    }
  }
  peaks.sort((a, b) => a.y - b.y);
  yield;
  for (const { x, y, wide, tall, keep, seed } of peaks) {
    kit.keep = keep;
    const rock = [tone(kit, 0x9aa5aa, 1), tone(kit, 0x7f8b92, 1), tone(kit, 0x66727a, 1)];
    const moss = [tone(kit, 0x5f9a77, 1), tone(kit, 0x477a5d, 1)];
    for (let i = 0; i < wide; i++) {
      const X = x - (wide >> 1) + i;
      if (X < 0 || X >= W) continue;
      const t = (i + 0.5) / wide;
      // 꼭대기는 몇 픽셀 너비의 바위 줄기마다 높이가 다르고 가운데가 높다.
      const crown = Math.round(tall * (0.78 + 0.22 * Math.sin(t * Math.PI)) - hash2((i >> 2) + seed, 5) * 16 - hash2((i >> 1) + seed, 6) * 5);
      const cap = 3 + Math.floor(hash2((i >> 2) + seed, 7) * 5);
      for (let k = 0; k < crown + 40; k++) {
        const Y = y - crown + k;
        if (Y < 0 || Y >= H) continue;
        dst[X + Y * W] = k < cap ? moss[t > 0.55 ? 1 : 0] : rock[t < 0.3 ? 0 : t < 0.68 || hash2(i + seed, k >> 3) > 0.8 ? 1 : 2];
      }
    }
  }
  kit.keep = FAR_KEEP;
  yield;
}

/** 폭풍 구름의 단과, 벽이 어둠에 묻혀 끝나는 단 */
const STORM_LEVEL = -8;
const STORM_ROOT = -13;

/**
 * 폭풍 구름 너머의 먼 벼랑(Outland.storm): 크고 비뚤비뚤한 봉우리를 드문드문 세운다. 봉우리 하나는 높이가 다른 등성이 네댓이 겹친 덩이이고 왼쪽 비탈이 밝다. 밑으로 갈수록 바탕색에 묻힌다.
 */
function* paintCragSteps(kit: Kit, plan: OutlandPlan, r: number, left: number, top: number): Generator<void, void, void> {
  const { dst, W, H, fogR, fogG, fogB } = kit;
  const { size, span, away } = plan;
  dst.fill((0xff000000 | (fogB << 16) | (fogG << 8) | fogR) >>> 0);
  const peaks: { x: number; y: number; wide: number; tall: number; keep: number; seed: number }[] = [];
  for (let wy = -OUT_PAD; wy < size + OUT_PAD; wy += 15) {
    for (let wx = -OUT_PAD; wx < size + OUT_PAD; wx += 15) {
      const seed = wx * 31 + wy * 7;
      if (hash2(seed, 53) < 0.36) continue;
      const x = wx + hash2(seed, 3) * 12;
      const y = wy + hash2(seed, 11) * 12;
      const d = away[Math.min(span - 1, Math.max(0, Math.floor(x) + OUT_PAD)) + Math.min(span - 1, Math.max(0, Math.floor(y) + OUT_PAD)) * span];
      if (d < 13) continue;
      const v = turnPoint(x, y, r, size);
      const p = projectView(v.x, v.y);
      peaks.push({ x: Math.round(p.x - left), y: Math.round(p.y - top - STORM_LEVEL * TERRACE), wide: 150 + Math.floor(hash2(seed, 1) * 170), tall: 170 + Math.floor(hash2(seed, 2) * 150), keep: Math.max(0.3, 0.95 - d * 0.011), seed });
    }
  }
  peaks.sort((a, b) => a.y - b.y);
  yield;
  for (const { x, y, wide, tall, keep, seed } of peaks) {
    // 등성이: 가운데 큰 것과 둘레의 낮은 것. 꼭대기는 한쪽으로 쏠린다.
    const ribs = Array.from({ length: 5 }, (_, k) => {
      const at = k ? (hash2(seed, k + 20) - 0.5) * 0.8 : (hash2(seed, 20) - 0.5) * 0.24;
      return { at, high: k ? (0.4 + hash2(seed, k + 30) * 0.42) * (1 - Math.abs(at) * 0.6) : 1, lean: 0.1 + hash2(seed, k + 40) * 0.15, run: 0.16 + hash2(seed, k + 50) * 0.16 };
    });
    const x0 = x - (wide >> 1);
    for (let i = Math.max(0, -x0); i < wide && x0 + i < W; i++) {
      const t = i / wide - 0.5;
      let crown = 0;
      let lit = 0;
      for (const { at, high, lean, run } of ribs) {
        const u = t - at;
        const h = high * (1 - Math.max(0, u < 0 ? -u / run : u / (lean + 0.06)) ** 0.82);
        if (h > crown) {
          crown = h;
          lit = u < 0 ? 1 : 0;
        }
      }
      if (crown <= 0) continue;
      // 바위 줄기마다 꼭대기가 들쭉날쭉하다.
      const jag = hash2((i >> 3) + seed, 5) * 0.09 + hash2((i >> 1) + seed, 6) * 0.03;
      const rise = Math.round(tall * Math.max(0, crown - jag * Math.min(1, crown * 2)));
      const X = x0 + i;
      for (let k = 0; k < rise; k++) {
        const Y = y - rise + k;
        if (Y < 0 || Y >= H) continue;
        const slab = hash2(((i + (k >> 2)) >> 3) + seed, (k >> 4) + 9);
        const c = lit ? (k < 3 ? 0x8b8fa4 : slab > 0.72 ? 0x5d6175 : 0x6c7085) : slab > 0.8 ? 0x4a4d60 : 0x3b3d4e;
        // 밑으로 갈수록 아홉 단계로 묻혀, 발치는 바탕색으로 없어진다.
        const sunk = Math.floor(Math.min(1, ((tall - (rise - k)) / tall) ** 1.6 * 1.2) * 9) / 9;
        if (sunk >= 1) break;
        kit.keep = keep * (1 - sunk) ** 2;
        dst[X + Y * W] = tone(kit, c, 1);
      }
    }
    yield;
  }
  kit.keep = FAR_KEEP;
}

/** 벽 픽셀이 어느 칸의 어느 앞면인지: (보기 x + PLANE) × PLANE_ROW + 보기 y + PLANE, 오른쪽 앞면이면 음수. 윗면은 PLANE_TOP, 0은 벽이 아니다. */
const PLANE = 500;
const PLANE_ROW = 2000;
const PLANE_TOP = 0x7fffffff;

function putStormCloud({ dst, W, H }: Kit, { w, h, px }: Cloud, x0: number, y0: number, flip: boolean, colors: Uint32Array, planes: Int32Array, misted: Uint8Array, vx: number, vy: number) {
  for (let y = Math.max(0, -y0); y < h && y0 + y < H; y++) {
    const row = (y0 + y) * W + x0;
    for (let x = Math.max(0, -x0); x < w && x0 + x < W; x++) {
      const c = px[(flip ? w - 1 - x : x) + y * w];
      if (!c) continue;
      const plane = planes[row + x];
      if (plane === PLANE_TOP) continue;
      if (plane) {
        // 그 면의 앞쪽이거나 그 칸보다 화면 앞에 있는 구름만 덮는다. 여섯 칸 뒤까지는 앞으로 친다(벽의 작은 턱 사이가 비지 않게).
        const at = Math.abs(plane);
        const px = Math.floor(at / PLANE_ROW) - PLANE;
        const py = (at % PLANE_ROW) - PLANE;
        if ((plane > 0 ? vy < py - 6 : vx < px - 6) && vx + vy < px + py + 1) continue;
      }
      dst[row + x] = colors[c];
      misted[row + x] = 1;
    }
  }
}

/** 이보다 긴 세로 경계(px)를 구름으로 덮는다. */
const SEAM_MIN = 9;
/**
 * 구름이 벽을 덮다가 세로로 곧게 끊긴 곳: 이웃한 두 픽셀이 다 벽인데 한쪽만 구름에 덮인 줄. side는 드러난 벽이 있는 쪽(1 오른쪽, -1 왼쪽).
 * 벽의 모서리가 뒤의 구름과 맞닿은 윤곽은 한쪽이 벽이 아니라 들지 않는다.
 */
function* seamSteps({ W, H }: Kit, planes: Int32Array, misted: Uint8Array): Generator<void, { x: number; y0: number; y1: number; side: number }[], void> {
  const seams: { x: number; y0: number; y1: number; side: number }[] = [];
  const from = new Int32Array(W).fill(-1);
  const last = new Int32Array(W);
  const sides = new Int8Array(W);
  const close = (x: number) => {
    if (from[x] >= 0 && last[x] - from[x] >= SEAM_MIN) seams.push({ x, y0: from[x], y1: last[x], side: sides[x] });
    from[x] = -1;
  };
  let t0 = performance.now();
  for (let y = 0; y < H; y++) {
    for (let x = 1, i = y * W + 1; x < W; x++, i++) {
      const side = planes[i] && planes[i - 1] ? misted[i - 1] - misted[i] : 0;
      if (from[x] >= 0 && (y - last[x] > 5 || (side && side !== sides[x]))) close(x);
      if (!side) continue;
      if (from[x] < 0) {
        from[x] = y;
        sides[x] = side;
      }
      last[x] = y;
    }
    if ((y & 15) === 15 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  for (let x = 1; x < W; x++) close(x);
  return seams;
}

interface WallCell {
  vx: number;
  vy: number;
  level: number;
  /** 맵의 땅 칸: 윗면은 바닥 그림이 그린다. */
  land: boolean;
}

/** 폭풍 구름 위에 그릴 칸(뒤에서 앞으로): 빈 하늘과 맞닿은 맵의 칸과 바깥으로 이어지는 벽 */
function wallCells(view: HillView, walls: StormWalls): WallCell[] {
  const { hill, r } = view;
  const { size } = hill;
  const cells: WallCell[] = [];
  for (let vy = 0; vy < size; vy++) {
    for (let vx = 0; vx < size; vx++) {
      const c = view.at(vx, vy);
      if (!c || c.hollow) continue;
      const [a, b] = [view.at(vx, vy + 1), view.at(vx + 1, vy)];
      if (!a || a.hollow || !b || b.hollow) cells.push({ vx, vy, level: c.level, land: true });
    }
  }
  for (const { x, y, level } of walls) {
    const v = turnPoint(x, y, r, size - 1);
    cells.push({ vx: v.x, vy: v.y, level, land: false });
  }
  return cells.sort((a, b) => a.vx + a.vy - b.vx - b.vy || a.vx - b.vx);
}

function paintWallCell(kit: Kit, data: HillMap, view: HillView, walls: StormWalls, { vx, vy, level, land }: WallCell, plan: OutlandPlan, left: number, top: number, planes: Int32Array) {
  const { dst, W, H } = kit;
  const p = projectView(vx, vy);
  const X0 = p.x - left - 16;
  if (X0 + 32 < 0 || X0 >= W) return;
  const { size } = view.hill;
  const look = HILL_LOOKS[data.look!];
  const faces = facesOf(data.look);
  const w = turnPoint(vx, vy, (4 - view.r) % 4, size - 1);
  const d = plan.away[Math.min(plan.span - 1, Math.max(0, w.x + OUT_PAD)) + Math.min(plan.span - 1, Math.max(0, w.y + OUT_PAD)) * plan.span];
  // 멀수록 어둠에 묻힌다. 바로 옆의 벽도 걷는 땅보다 한 겹 어둡다.
  kit.keep = land ? 1 : Math.max(0.34, 0.86 - d * 0.017);
  const high = level * TERRACE;
  const Y0 = p.y - top - high;
  const back = (4 - view.r) % 4;
  if (!land) {
    const light = 0.8 + Math.min(8, Math.max(-4, level)) * 0.035;
    const riseA = (walls.seen(vx - 1, vy) ?? view.at(vx - 1, vy)?.level ?? -99) < level;
    const riseB = (walls.seen(vx, vy - 1) ?? view.at(vx, vy - 1)?.level ?? -99) < level;
    for (let col = 0; col < 32; col++) {
      const X = X0 + col;
      if (X < 0 || X >= W) continue;
      const r0 = Math.floor(Math.abs(col - 15.5) / 2 + 0.5);
      for (let row = r0; row < TILE_H - r0; row++) {
        const Y = Y0 + row;
        if (Y < 0 || Y >= H) continue;
        const u = ((col - 15.5) / 16 + (row + 0.5) / 8) / 2;
        const v = ((row + 0.5) / 8 - (col - 15.5) / 16) / 2;
        const g = turnPoint(vx + u, vy + v, back, size);
        point.gx = g.x;
        point.gy = g.y;
        point.sx = p.x + col;
        point.sy = p.y + row - high;
        point.h = hash2(point.sx, point.sy);
        point.level = Math.min(4, Math.max(0, level));
        point.near = 9;
        point.foot = 1;
        point.path = -9;
        point.wide = noise(g.x / 3, g.y / 3, 11);
        point.fine = noise(g.x, g.y, 12);
        point.stone = point.grass = point.dirt = false;
        point.court = null;
        const rim = row <= r0 + 1 && (col < 16 ? riseA : riseB);
        dst[X + Y * W] = tone(kit, look.ground(point), light * (rim ? 1.24 : 1));
        planes[X + Y * W] = PLANE_TOP;
      }
    }
  }
  for (const leftSide of [true, false]) {
    const [ax, ay] = leftSide ? [vx, vy + 1] : [vx + 1, vy];
    const ahead = view.at(ax, ay);
    if (land && ahead && !ahead.hollow) continue;
    const beside = ahead && !ahead.hollow ? 0 : walls.seen(ax, ay);
    const foot = beside ?? STORM_ROOT;
    // 바로 앞에 바깥 벽이 있는 틈에는 구름을 넣지 않는다.
    const shut = beside !== undefined || [2, 3, 4, 5, 6].some((k) => walls.seen(ax + k, ay + k) !== undefined);
    const drop = (level - foot) * TERRACE;
    if (drop <= 0) continue;
    const side = leftSide ? 1 : 2;
    const art = faces[side - 1];
    const f = leftSide ? FACE_LEFT : FACE_RIGHT;
    for (let i = 0; i < 16; i++) {
      const col = leftSide ? i : 16 + i;
      const X = X0 + col;
      if (X < 0 || X >= W) continue;
      const r0 = Math.floor(Math.abs(col - 15.5) / 2 + 0.5);
      const t = leftSide ? (i + 0.5) / 16 : 1 - (i + 0.5) / 16;
      const along = (leftSide ? vx : vy) * 16 + Math.floor(t * 16);
      const crag = land || hash2((leftSide ? vx : vy) >> 2, 71) > 0.3;
      for (let k = 0; k < drop; k++) {
        const Y = Y0 + TILE_H - r0 + k;
        if (Y >= H) break;
        if (Y < 0) continue;
        const c = face(art, along, TERRACE * MAX_LEVEL - 1 - (k % (TERRACE * MAX_LEVEL)), k, drop - k + 2, side, false, crag && k > 10, false, look);
        const dark = wallDark(k - high);
        // 맨 아래 다섯 단은 바탕색으로 사라진다. 그 앞을 구름이 덮는다.
        const sunk = Math.min(1, Math.max(0, (k - high - 120) / 110));
        const keep = kit.keep;
        if (sunk > 0) kit.keep = keep * (1 - Math.floor(sunk * 7) / 7);
        // 깊은 곳은 검정이 아니라 바탕색으로 간다: 구름 사이로 보여도 바탕보다 어두운 구멍이 되지 않는다.
        if (dark < 0.62) kit.keep *= dark / 0.62;
        dst[X + Y * W] = tone(kit, c, f * Math.max(0.62, dark));
        planes[X + Y * W] = shut ? PLANE_TOP : ((vx + PLANE) * PLANE_ROW + vy + PLANE) * (leftSide ? 1 : -1);
        kit.keep = keep;
      }
    }
  }
}

/** 폭풍 구름(Outland.storm)의 볕 든 쪽부터 그늘까지 */
const STORM_CLOUD = [0x6d6883, 0x575369, 0x464357, 0x383649, 0x2c2b3b];
const STORM_LIGHT = 0xb9b4e6;

/** 구름 안쪽이 번개로 흐리게 밝은 자리: 가장자리로 갈수록 없어지는 넓은 빛. 구름의 결은 그대로 남는다. */
function paintStormGlow({ dst, W, H }: Kit, cx: number, cy: number, reach: number, light = STORM_LIGHT, power = 0.62) {
  for (let y = Math.max(0, Math.floor(cy - reach / 2)); y < Math.min(H, cy + reach / 2); y++) {
    for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(W, cx + reach); x++) {
      const d = Math.hypot(x - cx, (y - cy) * 2) / reach;
      if (d >= 1) continue;
      const a = (1 - d) * (1 - d) * power;
      const o = dst[x + y * W];
      const add = (s: number, c: number) => Math.min(255, ((o >> s) & 255) * (1 + a * 0.7) + c * a * 0.5) | 0;
      dst[x + y * W] = (0xff000000 | (add(16, light & 255) << 16) | (add(8, (light >> 8) & 255) << 8) | add(0, light >> 16)) >>> 0;
    }
  }
}

/** 밤의 먹구름(Outland.gale)의 달빛 든 쪽부터 그늘까지, 번개로 밝은 구름 안쪽의 빛깔 */
const GALE_CLOUD = [0x4a5e86, 0x374a70, 0x283858, 0x1d2a45, 0x151f35];
const GALE_LIGHT = 0x9cc0ff;
/** 먹구름 바다의 단 */
export const GALE_LEVEL = -6;

/** 먹구름 바다 위를 흐르는 큰 구름 한 장(game/galeSky.ts): 같은 구름 덩이를 겹쳐 한 번 굽는다. */
export function galePuff(n: number): HTMLCanvasElement {
  const steps = cloudSteps(true);
  let step = steps.next();
  while (!step.done) step = steps.next();
  const stock = step.value;
  const W = 380;
  const H = 150;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const colors = new Uint32Array(6);
  // 바다보다 한 걸음 밝다.
  for (let c = 1; c < 6; c++) {
    const rgb = mix(GALE_CLOUD[c - 1], 0x6c84b0, 0.14);
    colors[c] = (0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
  }
  const parts = Array.from({ length: 11 }, (_, i) => {
    const t = ((i * 0.618 + n * 0.37) % 1) * 2 - 1;
    const width = Math.max(0, Math.min(5, Math.round((1 - Math.abs(t)) * 4 + hash2(i, n + 9) * 1.4)));
    return { cloud: stock[width * 3 + Math.floor(hash2(i + 3, n) * 3)], x: W / 2 + t * 125, y: 78 + hash2(i + 7, n) * 42 * (1 - Math.abs(t) * 0.6), flip: hash2(i, n + 5) > 0.5 };
  }).sort((a, b) => a.y - b.y);
  for (const { cloud, x, y, flip } of parts) putCloud({ dst, W, H } as Kit, cloud, Math.round(x - cloud.w / 2), Math.round(y - cloud.base), flip, colors);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.getContext('2d', { willReadFrequently: true })!.putImageData(image, 0, 0);
  return canvas;
}

/** 맵 안의 작은 먹구름 한 덩이(game/plainMobs.ts): 바깥 구름과 같은 다섯 빛깔과 같은 그늘로 칠하고, 아래쪽 끝은 몇 단계로 옅어진다. fade는 옅어지는 높이(px) */
export function galeClump(w: number, h: number, lumps: readonly (readonly [x: number, y: number, r: number])[], fade: number): HTMLCanvasElement {
  const image = new ImageData(w, h);
  const dst = new Uint32Array(image.data.buffer);
  const colors = GALE_CLOUD.map((rgb) => mix(rgb, 0x6c84b0, 0.22));
  const top = Math.min(...lumps.map(([, y, r]) => y - r));
  for (let x = 0; x < w; x++) {
    let under = 0;
    for (let y = h - 1; y >= 0; y--) {
      let best = 0;
      let light = 0;
      for (const [cx, cy, r] of lumps) {
        const dx = (x + 0.5 - cx) / r;
        const dy = (y + 0.5 - cy) / r;
        const z = 1 - dx * dx - dy * dy;
        if (z * r * r <= best) continue;
        best = z * r * r;
        light = -dy * 0.9 - dx * 0.35;
      }
      if (!best) continue;
      under++;
      const shade = light * 0.45 + (0.5 - (y - top) / (h - top)) * 0.95 + (hash2(x, y) - 0.5) * 0.1;
      const rgb = colors[shade > 0.3 ? 0 : shade > 0.02 ? 1 : shade > -0.26 ? 2 : shade > -0.5 ? 3 : 4];
      const alpha = Math.round((255 * Math.min(5, Math.ceil((under / fade) * 5))) / 5);
      dst[x + y * w] = ((alpha << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d', { willReadFrequently: true })!.putImageData(image, 0, 0);
  return canvas;
}

/** 먹구름의 밝기: 넓은 자리마다 크게 달라 달빛 든 골과 어두운 골이 생기고, 섬 바로 둘레는 어두워 섬이 또렷하다. */
const galeDim = (x: number, y: number, d: number) => 0.46 + 0.6 * Math.min(1, Math.max(0, noise(x / 12 + 30, y / 12 + 30, 95) * 1.7 - 0.38)) - (d < 7 ? (7 - d) * 0.018 : 0);
const galeThick = (x: number, y: number, d: number, eye?: readonly [number, number]) => {
  if (!eye) return d < 5 ? 0.12 : d < 12 ? -0.02 : -0.06;
  // 소용돌이: 두 갈래로 감기는 띠를 따라 구름이 짙고 사이는 비어 있다.
  const far = Math.hypot(x - eye[0], y - eye[1]);
  const turn = Math.atan2(y - eye[1], x - eye[0]) * 2 + far * 0.34;
  return Math.cos(turn) * 0.34 - 0.06;
};

/** 먹구름 바다의 바탕(Outland.gale): 구름 사이로 보이는, 넓게 결지는 먹빛 남색 */
function* paintGaleSteps({ dst, W, H, fogR, fogG, fogB }: Kit, left: number, top: number): Generator<void, void, void> {
  for (let Y = 0; Y < H; Y++) {
    for (let X = 0; X < W; X++) {
      const v = noise((X + left) / 260 + 40, (Y + top) / 70 + 40, 61) * 0.62 + noise((X + left) / 80 + 40, (Y + top) / 24 + 40, 62) * 0.38;
      const k = v < 0.36 ? 0.78 : v < 0.48 ? 0.9 : v < 0.6 ? 1 : v < 0.7 ? 1.14 : 1.3;
      dst[X + Y * W] = (0xff000000 | (Math.min(255, fogB * k) << 16) | (Math.min(255, fogG * k) << 8) | Math.min(255, fogR * k)) >>> 0;
    }
    if ((Y & 31) === 31) yield;
  }
}

/** 구름 바다 위에 멀리 뜬 섬들. 구름을 다 깐 뒤에 그린다. 위에는 기둥, 아치, 사이프러스의 검은 모습이 솟고 밑은 뾰족한 바위다. */
function* paintIsleSteps(kit: Kit, plan: OutlandPlan, r: number, left: number, top: number): Generator<void, void, void> {
  const { dst, W, H } = kit;
  const { size, span, away } = plan;
  const isles: { x: number; y: number; wide: number; keep: number; seed: number }[] = [];
  for (let wy = -OUT_PAD; wy < size + OUT_PAD; wy += 13) {
    for (let wx = -OUT_PAD; wx < size + OUT_PAD; wx += 13) {
      const seed = wx * 31 + wy * 7 + 5;
      if (hash2(seed, 53) < 0.5) continue;
      const x = wx + hash2(seed, 3) * 10;
      const y = wy + hash2(seed, 11) * 10;
      const d = away[Math.min(span - 1, Math.max(0, Math.floor(x) + OUT_PAD)) + Math.min(span - 1, Math.max(0, Math.floor(y) + OUT_PAD)) * span];
      if (d < 11) continue;
      const v = turnPoint(x, y, r, size);
      const p = projectView(v.x, v.y);
      isles.push({ x: Math.round(p.x - left), y: Math.round(p.y - top - GALE_LEVEL * TERRACE * 0.4), wide: 46 + Math.floor(hash2(seed, 1) * 84), keep: Math.max(0.34, 0.9 - d * 0.014), seed });
    }
  }
  isles.sort((a, b) => a.y - b.y);
  yield;
  for (const { x, y, wide, keep, seed } of isles) {
    kit.keep = keep;
    const top = tone(kit, 0x223342, 1);
    const crest = tone(kit, 0x3a5068, 1);
    const rock = [tone(kit, 0x1f2a40, 1), tone(kit, 0x172034, 1), tone(kit, 0x101828, 1)];
    const put = (X: number, Y: number, c: number) => {
      if (X >= 0 && X < W && Y >= 0 && Y < H) dst[X + Y * W] = c;
    };
    const x0 = x - (wide >> 1);
    for (let i = 0; i < wide; i++) {
      const t = ((i + 0.5) / wide) * 2 - 1;
      const round = Math.sqrt(Math.max(0, 1 - t * t));
      const back = Math.round(round * wide * 0.09);
      for (let k = -back; k <= back; k++) put(x0 + i, y + k, k === -back ? crest : top);
      const spike = hash2((i >> 3) + seed, 5) * 0.5 + hash2((i >> 1) + seed, 6) * 0.22 + 0.34;
      const deep = Math.round(round * round * wide * 0.52 * spike) + 3;
      for (let k = 1; k <= deep; k++) put(x0 + i, y + back + k, rock[t < -0.35 ? 0 : hash2((i >> 2) + seed, k >> 3) > 0.72 || t < 0.3 ? 1 : 2]);
    }
    // 섬 위의 검은 모습: 부러진 기둥, 아치 하나, 사이프러스
    const stone = tone(kit, 0x40506a, 1);
    const shade = tone(kit, 0x243147, 1);
    const tree = tone(kit, 0x13202a, 1);
    const count = 2 + Math.floor(wide / 26);
    for (let n = 0; n < count; n++) {
      const cx = Math.round(x0 + wide * (0.2 + (0.6 * (n + hash2(seed, n + 60) * 0.7)) / count));
      const foot = y + Math.round((hash2(seed, n + 70) - 0.5) * wide * 0.05);
      const kind = hash2(seed, n + 80);
      if (kind < 0.42) {
        const high = 7 + Math.floor(hash2(seed, n + 90) * 11);
        for (let k = 0; k < high; k++) for (let i = 0; i < 3; i++) put(cx + i, foot - k, i ? shade : stone);
        for (let i = -1; i < 4; i++) put(cx + i, foot - high, stone);
      } else if (kind < 0.6) {
        for (let i = -6; i <= 6; i++) {
          const rise = Math.round(Math.sqrt(49 - i * i));
          for (let k = Math.abs(i) > 4 ? 0 : 7 + Math.round(Math.sqrt(Math.max(0, 20 - i * i))); k < 8 + rise; k++) put(cx + i, foot - k, i < -4 || k > 6 + rise ? stone : shade);
        }
      } else {
        const high = 12 + Math.floor(hash2(seed, n + 90) * 12);
        for (let k = 0; k < high; k++) {
          const half = Math.round(Math.sin(Math.min(1, (high - k) / high + 0.08) * 2.6) * 2.4);
          for (let i = -half; i <= half; i++) put(cx + i, foot - k, tree);
        }
      }
    }
    yield;
  }
  kit.keep = FAR_KEEP;
}

function* paintSkySteps(data: HillMap, plan: OutlandPlan, out: Outland, view: HillView, frame: OutlandFrame, snow: boolean): Generator<void, HTMLCanvasElement, void> {
  const { r } = view;
  const { size, span, away } = plan;
  const { grain, wobble } = tables();
  const land = out.mist || out.gale ? null : yield* farLandSteps();
  const { left, top, width: W, height: H } = frame;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const fog = outlandFog(out, snow);
  const [fogR, fogG, fogB] = [(fog >> 16) & 255, (fog >> 8) & 255, fog & 255];
  const empty = new Int32Array(0);
  const kit: Kit = { dst, W, H, fogR, fogG, fogB, keep: FAR_KEEP, snow, grain, wobble, dirt: empty, leaf: empty, dry: empty, look: null, tint: { shallow: 0, mid: 0, deep: 0, foam: 0, foamWide: 0 }, pathHalf: 0, deep: false, icy: false, shift: 0, back: 0, size };
  yield;
  // 먼 대륙: 화면 픽셀에서 그 단의 월드 자리로(한 줄 안에서는 곧게 변한다)
  const back = (4 - r) % 4;
  const worldOf = (X: number, Y: number) => {
    const a = (X + left + 0.5 - ORIGIN_X) / 16;
    const b = (Y + top + 0.5 + FAR * TERRACE - ORIGIN_Y) / 8;
    return turnPoint((a + b) / 2, (b - a) / 2, back, size);
  };
  const hazed = new Uint32Array(land ? land.length : 0);
  for (let i = 0; i < hazed.length; i++) {
    const c = land![i];
    hazed[i] = tone(kit, c, 1);
  }
  yield;
  let t0 = performance.now();
  const walls = out.storm ? new StormWalls(data, view) : null;
  if (walls) yield* paintCragSteps(kit, plan, r, left, top);
  else if (out.gale) yield* paintGaleSteps(kit, left, top);
  else if (out.mist) yield* paintMistSteps(kit, plan, r, left, top);
  for (let Y = 0; land && Y < H; Y++) {
    const p0 = worldOf(0, Y);
    const p1 = worldOf(1, Y);
    let x = p0.x * MINI;
    let y = p0.y * MINI;
    const dx = (p1.x - p0.x) * MINI;
    const dy = (p1.y - p0.y) * MINI;
    const row = Y * W;
    for (let X = 0; X < W; X++) {
      dst[row + X] = hazed[(Math.floor(x) & 511) + (Math.floor(y) & 511) * 512];
      x += dx;
      y += dy;
    }
    if ((Y & 7) === 0 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  // 구름 바다: 월드 칸 세 개마다 한 덩이. 섬 가까이는 빈틈없이 깔리고 멀어질수록 성기다. 구름의 가장자리일수록 작은 것이 놓인다.
  const stock = yield* cloudSteps(!!out.storm || !!out.gale);
  const tones = out.gale ? GALE_CLOUD : out.storm ? STORM_CLOUD : out.mist ? [0xf6f8f6, 0xeaf0ed, 0xdce6e2, 0xccd9d4, 0xbdccc7] : [0xffffff, 0xf3f8fd, 0xe3eef8, 0xd0e1f0, 0xbed3e8];
  const list: { x: number; y: number; cloud: Cloud; flip: boolean; d: number; dim: number; vx: number; vy: number }[] = [];
  const deck = walls ? STORM_LEVEL : out.gale ? GALE_LEVEL : CLOUD_LEVEL;
  const eye = out.gale?.swirl;
  for (let wy = -OUT_PAD; wy < size + OUT_PAD; wy += 3) {
    for (let wx = -OUT_PAD; wx < size + OUT_PAD; wx += 3) {
      const x = wx + hash2(wx + 3, wy + 71) * 2.8;
      const y = wy + hash2(wx + 41, wy + 5) * 2.8;
      const d = away[Math.min(span - 1, Math.max(0, Math.floor(x) + OUT_PAD)) + Math.min(span - 1, Math.max(0, Math.floor(y) + OUT_PAD)) * span];
      const thick = noise(x / 11, y / 11, 91) * 0.8 + noise(x / 4, y / 4, 92) * 0.25 + (walls ? (d < 9 ? 0.5 : Math.max(0.12, 0.4 - (d - 9) * 0.012)) : (d < 14 ? 0.3 : d < 24 ? (24 - d) * 0.03 : 0) * (out.mist ? 0.45 : 1)) - Math.max(0, d - 30) * 0.01 + (out.gale ? galeThick(x, y, d, eye) : 0);
      if (thick < (out.mist ? 0.6 : 0.58)) continue;
      // 벽 속에는 구름이 없다.
      if (walls && (walls.at(Math.floor(x), Math.floor(y)) ?? -99) > STORM_LEVEL) continue;
      const v = turnPoint(x, y, r, size);
      const p = projectView(v.x, v.y);
      const width = Math.min(CLOUD_WIDTHS.length - 1, Math.max(0, Math.floor((thick - 0.58) * 17 + hash2(wx, wy + 9) * 1.6)));
      const cloud = stock[width * 3 + Math.floor(hash2(wx + 13, wy + 29) * 3)];
      const cx = Math.round(p.x - left - cloud.w / 2);
      const cy = Math.round(p.y - top + 8 - deck * TERRACE) - cloud.base;
      if (cx + cloud.w < 0 || cx >= W || cy + cloud.h < 0 || cy >= H) continue;
      list.push({ x: cx, y: cy, cloud, flip: hash2(wx + 5, wy + 83) > 0.5, d, dim: out.gale ? galeDim(x, y, d) : noise(x / 6, y / 6, 93), vx: v.x, vy: v.y });
    }
  }
  list.sort((a, b) => a.y + a.cloud.base - b.y - b.cloud.base);
  yield;
  t0 = performance.now();
  const colors = new Uint32Array(6);
  // 폭풍 구름: 벽을 먼저 그리고 픽셀마다 어느 면인지 적어 둔다. 구름은 그 면보다 앞에 있을 때만 덮어, 벽의 밑동이 앞의 구름 덩이에 묻힌다.
  const planes = walls ? new Int32Array(W * H) : null;
  const misted = new Uint8Array(walls ? W * H : 0);
  const stones = walls ? wallCells(view, walls) : [];
  let stone = 0;
  for (; stone < stones.length; stone++) {
    paintWallCell(kit, data, view, walls!, stones[stone], plan, left, top, planes!);
    if ((stone & 7) === 7 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  for (let i = 0; i < list.length; i++) {
    const { x, y, cloud, flip, d, dim } = list[i];
    kit.keep = 1 - Math.min(0.32, 0.04 + d * 0.006);
    // 구름 바다의 너른 굴곡: 군데군데 조금 가라앉아 그늘진다.
    for (let c = 1; c < 6; c++) colors[c] = tone(kit, tones[c - 1], out.gale ? dim : dim < 0.34 ? 0.965 : 1);
    if (planes) putStormCloud(kit, cloud, x, y, flip, colors, planes, misted, list[i].vx, list[i].vy);
    else putCloud(kit, cloud, x, y, flip, colors);
    if ((i & 7) === 7 && performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  if (planes) {
    // 세로로 끊긴 경계마다 구름을 벽 쪽으로 넘겨 덮는다. 아래로 갈수록 크고 멀리 넘어가, 벽의 밑동이 비스듬히 잠긴다.
    const hems: { x: number; y: number; cloud: Cloud; flip: boolean }[] = [];
    for (const { x, y0, y1, side } of yield* seamSteps(kit, planes, misted)) {
      const tall = y1 - y0;
      const count = 1 + Math.ceil(tall / 15);
      for (let n = 0; n < count; n++) {
        const t = count > 1 ? n / (count - 1) : 1;
        const seed = hash2(x + left + n * 37, y1 + top);
        const width = Math.min(CLOUD_WIDTHS.length - 1, Math.floor(Math.min(tall / 26, 3) * t + seed * 1.8) + (tall > 40 ? 1 : 0));
        const cloud = stock[width * 3 + Math.floor(hash2(x + left + n, y0 + top) * 3)];
        const over = side * cloud.w * (0.04 + 0.26 * t);
        hems.push({ x: Math.round(x + over - cloud.w / 2), y: Math.round(y0 + (tall + 6) * t + cloud.base * 0.6 * (1 - t)) - cloud.base + 6, cloud, flip: seed > 0.5 });
      }
    }
    hems.sort((a, b) => a.y + a.cloud.base - b.y - b.cloud.base);
    kit.keep = 0.94;
    for (let c = 1; c < 6; c++) colors[c] = tone(kit, tones[c - 1], 1);
    for (let i = 0; i < hems.length; i++) {
      putCloud(kit, hems[i].cloud, hems[i].x, hems[i].y, hems[i].flip, colors);
      if ((i & 7) === 7 && performance.now() - t0 > STEP_MS) {
        yield;
        t0 = performance.now();
      }
    }
    yield;
    t0 = performance.now();
  }
  if (out.rainbow?.faces.includes(r)) {
    const { at, level } = out.rainbow;
    const v = turnPoint(at[0] + 0.5, at[1] + 1, r, size);
    const p = projectView(v.x, v.y);
    paintRainbow(kit, p.x - left, p.y - top + 8 - level * TERRACE + RAINBOW_DROP);
    yield;
    t0 = performance.now();
  }
  if (out.gale) yield* paintIsleSteps(kit, plan, r, left, top);
  for (const [gx, gy, reach] of out.gale?.glow ?? []) {
    const v = turnPoint(gx, gy, r, size);
    const p = projectView(v.x, v.y);
    paintStormGlow(kit, p.x - left, p.y - top - GALE_LEVEL * TERRACE, reach * 16, GALE_LIGHT, 0.5);
    yield;
    t0 = performance.now();
  }
  for (const [gx, gy, reach] of out.storm?.glow ?? []) {
    const v = turnPoint(gx, gy, r, size);
    const p = projectView(v.x, v.y);
    paintStormGlow(kit, p.x - left, p.y - top - STORM_LEVEL * TERRACE, reach * 16);
    yield;
    t0 = performance.now();
  }
  for (let y = 0; y < H; y++) {
    if (walls && frame.covers) break;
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

/** 안개색. 크리스마스에는 눈빛이 섞인다. 그림 밖의 바탕도 같은 색이어야 한다. */
export const outlandFog = (out: Outland, snow: boolean) => (snow ? mix(out.fog, 0xe6eef5, 0.6) : out.fog);

/** 밤에 창에 불을 켜는 먼 건물 하나: 그림 이름과 모습, 왼쪽 위 자리(월드 px), 뒤집혔는지, 진하기(안개에 묻히는 만큼 옅다) */
export interface FarLit {
  base: string;
  kind: number;
  x: number;
  y: number;
  flip: boolean;
  alpha: number;
}
/** 한 맵에 켜는 건물 수의 위 끝. 맵에 가까운 것부터 고른다(걸으며 보이는 곳이 먼저, 조금 섞음). */
const FAR_LIT_MAX = 80;
/** 맵 뒤쪽의 건물은 맵의 땅과 나무가 가릴 수 있어, 맵 위 끝에서 이만큼(px) 더 위에 선 것만 켠다(네 단과 나무 키). */
const FAR_LIT_CLEAR = MAX_LEVEL * TERRACE + 120;
const litOf = new WeakMap<HTMLCanvasElement, FarLit[]>();
/** 그 바깥 땅 그림에서 밤에 창을 켤 건물들(Outland.lit을 적은 맵만, 없으면 빈 목록) */
export const outlandLit = (canvas: HTMLCanvasElement): readonly FarLit[] => litOf.get(canvas) ?? [];

/** 도시(town)의 안개: 울타리 앞은 맑고, 멀수록 빠르게 짙어져 먼 집은 지붕만 어렴풋하다. */
const townHaze = (d: number) => Math.min(0.88, 0.03 + d * d * 0.0006);
/** 밤에 켜는 집과 등의 수의 위 끝. 가까운 것부터 */
const TOWN_LIT_MAX = 200;
/** 밤에 켜는 창을 모은 한 장과, 그 장에서 오려 놓을 자리들(월드 px) */
export interface TownLit {
  sheet: HTMLCanvasElement;
  spots: { x: number; y: number; sx: number; sy: number; w: number; h: number; alpha: number }[];
}
const townLitOf = new WeakMap<HTMLCanvasElement, TownLit>();
export const outlandTownLit = (canvas: HTMLCanvasElement) => townLitOf.get(canvas);

/** 울타리 밖 도시의 집, 가로수, 등을 뒤에서 앞으로 그리고, 밤에 창을 켤 자리를 돌려준다. things: 맵 안에 선 것들(창을 가리는 자리를 뺀다) */
function* townSteps(kit: Kit, plan: OutlandPlan, r: number, left: number, top: number, things: readonly StillThing[]): Generator<void, TownLit, void> {
  const { dst, W, H } = kit;
  const { size } = plan;
  const views = townThings(size, OUT_PAD - 2, plan.south).map((thing: TownThing) => {
    const a = turnPoint(thing.x, thing.y, r, size);
    const b = turnPoint(thing.x + thing.w, thing.y + thing.d, r, size);
    const [vx, vy, w, d] = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y)];
    return { thing, vx, vy, w, d, sum: vx + vy + (w + d) / 2 };
  });
  views.sort((a, b) => a.sum - b.sum || a.vx - b.vx);
  // 맵 안의 것이 덮는 자리(그림의 네모를 조금 줄인 것). 바깥 그림은 맵의 물건 밑에 깔리지만 켜진 창은 밤 덮개 위에 놓이므로, 여기에 드는 창은 켜지 않는다.
  const blocks = things.map(({ name, vx, vy, w, d, level }) => {
    const foot = projectView(vx + w, vy + d);
    const art = sprite(name);
    const mid = foot.x - (w - d) * 8;
    return [mid - art.width / 2 + 2, foot.y - level * TERRACE - art.height + 4, mid + art.width / 2 - 2, foot.y] as const;
  });
  const arts = new Map<SpriteName, ReturnType<typeof spritePixels>>();
  const pixelsOf = (name: SpriteName) => arts.get(name) ?? arts.set(name, spritePixels(name)).get(name)!;
  /** 켤 창이 있는 집과 등: 찍은 바로 뒤의 창 픽셀을 적어 두고, 다 찍은 뒤에 그대로 남은 창만 켠다. */
  const seen: { name: SpriteName; flip: boolean; x0: number; y0: number; alpha: number; order: number; wins: { list: readonly number[]; was: Uint32Array }[] }[] = [];
  const spotAt = (k: number, width: number, flip: boolean, x0: number, y0: number) => x0 + (flip ? width - 1 - (k % width) : k % width) + (y0 + Math.floor(k / width)) * W;
  let t0 = performance.now();
  for (const { thing, vx, vy, w, d } of views) {
    const { face } = thing;
    const house = face !== undefined;
    // 이름은 +y(기본)나 +x(-x)를 본다. 반대쪽을 보는 집은 반 바퀴 더 돌려 고른다.
    const { name, flip } = house ? propArt((face & 1 ? `${thing.sprite}-x` : thing.sprite) as SpriteName, thing.w, thing.d, undefined, (r + (face > 1 ? 2 : 0)) % 4) : { name: thing.sprite, flip: false };
    const art = pixelsOf(name);
    const foot = projectView(vx + w, vy + d);
    const point = groundPoint(name);
    const x0 = house ? foot.x - left - (w - d) * 8 - (art.width >> 1) : foot.x - left - Math.round(point.x);
    const y0 = house ? foot.y - top - Math.round(point.y) : foot.y - top - 8 - Math.round(point.y);
    if (x0 + art.width < 0 || x0 >= W || y0 + art.height < 0 || y0 >= H) continue;
    const away = plan.away[plan.index(thing.x + (thing.w >> 1), thing.y + (thing.d >> 1))];
    if (!house) shadow(dst, W, H, foot.x - left, foot.y - top - 8, 9);
    const { data, width, height } = art;
    // 먼 집은 아래가 먼저 안개에 잠긴다.
    const base = townHaze(away);
    const sink = Math.min(0.3, Math.max(0, away - 16) * 0.016);
    for (let y = Math.max(0, -y0); y < height && y0 + y < H; y++) {
      kit.keep = 1 - Math.min(0.94, base + (house ? sink * (y / height) : 0));
      for (let x = Math.max(0, -x0); x < width && x0 + x < W; x++) {
        const i = ((flip ? width - 1 - x : x) + y * width) * 4;
        if (data[i + 3] < 128) continue;
        dst[x0 + x + (y0 + y) * W] = tone(kit, (data[i] << 16) | (data[i + 1] << 8) | data[i + 2], 1);
      }
    }
    const lamp = name === 'city/dt-lamp';
    if ((house || lamp) && x0 >= 0 && y0 >= 0 && x0 + width <= W && y0 + height <= H) {
      const edge = Math.min(x0 + width / 2, W - x0 - width / 2, y0 + height / 2, H - y0 - height / 2);
      const fade = Math.max(0, 1 - edge / FADE);
      const alpha = (1 - fade * fade) * (1 - base) * (1 - sink);
      if (alpha > 0.15) {
        const wins = townWindows(name, lamp)
          // 한 창을 이루는 조각들은 같이 켜진다. 아래쪽의 가게 진열창은 거의 다 켠다.
          .filter(([k]) => lamp || hash2(Math.floor((k % width) / 14) + thing.x * 5, Math.floor(k / width / 20) + thing.y * 7) < (k / width > height * 0.72 ? 0.95 : 0.74))
          .map((list) => ({ list, was: Uint32Array.from(list, (k) => dst[spotAt(k, width, flip, x0, y0)]) }));
        seen.push({ name, flip, x0, y0, alpha, wins, order: away + hash2(thing.x, thing.y + 5) * 6 });
      }
    }
    if (performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  // 켠 창만 집마다 네모로 오려 한 장에 줄지어 담는다.
  const wide = 1024;
  const spots: TownLit['spots'] = [];
  const inks: { at: number; rgb: number }[][] = [];
  let [sx, sy, row] = [0, 0, 0];
  for (const { name, flip, x0, y0, alpha, wins } of seen.sort((a, b) => a.order - b.order)) {
    if (spots.length >= TOWN_LIT_MAX) break;
    const { data, width } = pixelsOf(name);
    const ink: { at: number; rgb: number }[] = [];
    let [l, t, e, f] = [W, H, 0, 0];
    for (const { list, was } of wins) {
      const at = list.map((k) => spotAt(k, width, flip, x0, y0));
      const [x, y] = [(at[0] % W) + left, Math.floor(at[0] / W) + top];
      if (blocks.some(([a, b, c, g]) => x > a - 8 && x < c + 8 && y > b - 14 && y < g)) continue;
      at.forEach((spot, i) => {
        if (dst[spot] !== was[i]) return;
        const k = list[i] * 4;
        ink.push({ at: spot, rgb: (Math.min(255, data[k] + 8) << 16) | (Math.min(255, data[k + 1] + 14) << 8) | Math.min(255, data[k + 2] + 20) });
        l = Math.min(l, spot % W);
        e = Math.max(e, spot % W);
        t = Math.min(t, Math.floor(spot / W));
        f = Math.max(f, Math.floor(spot / W));
      });
    }
    if (ink.length < 6) continue;
    const [w, h] = [e - l + 1, f - t + 1];
    if (sx + w > wide) [sx, sy, row] = [0, sy + row + 1, 0];
    spots.push({ x: l + left, y: t + top, sx, sy, w, h, alpha });
    inks.push(ink);
    sx += w + 1;
    row = Math.max(row, h);
    if (performance.now() - t0 > STEP_MS) {
      yield;
      t0 = performance.now();
    }
  }
  const sheet = document.createElement('canvas');
  sheet.width = wide;
  sheet.height = sy + row + 1;
  const ctx = sheet.getContext('2d')!;
  const image = ctx.createImageData(wide, sheet.height);
  const px = new Uint32Array(image.data.buffer);
  spots.forEach((spot, n) => {
    for (const { at, rgb } of inks[n]) px[spot.sx + (at % W) + left - spot.x + (spot.sy + Math.floor(at / W) + top - spot.y) * wide] = (0xff000000 | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0;
  });
  ctx.putImageData(image, 0, 0);
  return { sheet, spots };
}

/** data.outland의 땅을 view가 보는 방향으로 frame 크기에 칠한다. snow: 크리스마스 눈이 쌓인 맵 */
export function* paintOutlandSteps(data: HillMap, out: Outland, view: HillView, frame: OutlandFrame, snow: boolean, things: readonly StillThing[] = [], id = ''): Generator<void, HTMLCanvasElement, void> {
  const { hill, r } = view;
  const { size } = hill;
  if (out.still) {
    const { width: W, height: H } = frame;
    const [fogR, fogG, fogB] = [(out.fog >> 16) & 255, (out.fog >> 8) & 255, out.fog & 255];
    if (out.still.city) return yield* paintCitySteps(data, out, view, frame, (dst, y) => fadeRow({ dst, W, H, ...tables(), fogR, fogG, fogB }, y));
    if (out.still.ash) return yield* paintAshSteps(data, out, view, frame, (dst, y) => fadeRow({ dst, W, H, ...tables(), fogR, fogG, fogB }, y));
    if (out.still.den) return yield* paintDenSteps(data, out, view, frame, (dst, y) => fadeRow({ dst, W, H, ...tables(), fogR, fogG, fogB }, y));
    return yield* (out.still.hall ? paintHallSteps : out.still.cave ? paintCaveSteps : paintStillSteps)(data, out, view, frame, things, (dst, y) => fadeRow({ dst, W, H, ...tables(), fogR, fogG, fogB }, y));
  }
  if (out.deep) return yield* paintDeepSteps(out, view, frame, (dst, y) => fadeRow({ dst, W: frame.width, H: frame.height, ...tables(), fogR: (out.fog >> 16) & 255, fogG: (out.fog >> 8) & 255, fogB: out.fog & 255 }, y));
  if (out.dune) return yield* paintDuneSteps(data, out, view, frame, (dst, y) => fadeRow({ dst, W: frame.width, H: frame.height, ...tables(), fogR: (out.fog >> 16) & 255, fogG: (out.fog >> 8) & 255, fogB: out.fog & 255 }, y));
  let plan = plans.get(data);
  if (!plan) plans.set(data, (plan = yield* planOutland(data, hill, out, tallOf)));
  if (out.sky) return yield* paintSkySteps(data, plan, out, view, frame, snow);
  if (out.night) {
    const [fogR, fogG, fogB] = [(out.fog >> 16) & 255, (out.fog >> 8) & 255, out.fog & 255];
    const { width: W, height: H } = frame;
    const made = new Map<SpriteName, Stamp>();
    const stampOnce = (name: SpriteName) => made.get(name) ?? made.set(name, stampOf(sprite(name), groundPoint(name), false)).get(name)!;
    return yield* paintNightSteps(data, plan, out, view, frame, stampOnce, (dst, y) => fadeRow({ dst, W, H, ...tables(), fogR, fogG, fogB }, y));
  }
  const { span, land, away, levels } = plan;
  const look = data.look ? HILL_LOOKS[data.look] : null;
  const { grain, wobble } = tables();
  // 땅을 시작마을과 같은 무늬로 칠하는 맵(fieldPattern.ts)
  const field = isField(id) ? yield* fieldPatternSteps(snow) : null;
  const none = new Int32Array(0);
  const tex = field ? { dirt: none, leaf: none, dry: none } : { dirt: parkPattern('dirt', snow), leaf: parkPattern('leaf', snow), dry: parkPattern('dry', snow) };
  yield;
  const stamps = new Map<number, Stamp>();
  const stamp = (thing: number, capped: boolean, tone: number) => {
    const key = (thing * 2 + Number(capped)) * LEAVES.length + (thing > 200 ? tone : 0);
    let s = stamps.get(key);
    if (!s) {
      const at = (thing - 1) % 100;
      const name = thing > 200 ? out.autumnWoods![at][0] : thing > 100 ? out.brush[at] : out.woods[at][0];
      const leaf = thing > 200 ? LEAVES[tone] : thing > 100 ? undefined : out.woods[at][2];
      if (name.startsWith('field/')) capped = false;
      s = leaf ? stampOf(leafArt(name, { tone: leaf }), leafFoot(name, { tone: leaf }), capped) : stampOf(sprite(name), groundPoint(name), capped);
      stamps.set(key, s);
      if (name.startsWith('field/')) {
        // 이미 구운 잎은 눈이나 단풍 색이 달라도 같은 그림 한 장이다.
        const start = thing * 2 * LEAVES.length;
        for (let i = 0; i < 2 * LEAVES.length; i++) stamps.set(start + i, s);
      }
    }
    return s;
  };
  const faces = facesOf(data.look, id === 'backhill' ? snow ? 'winter' : 'autumn' : undefined);
  yield;

  const w1 = span + 1;
  const deepSnow = (out.snow ?? 0) >= 1;
  let stains = stainsOf.get(plan);
  if (!stains) stainsOf.set(plan, (stains = yield* stainSteps(w1, deepSnow)));
  const { wide, fine, arid } = stains;
  const shores = shoreFields(plan);

  const { left, top, width: W, height: H } = frame;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  const fog = outlandFog(out, snow);
  const [fogR, fogG, fogB] = [(fog >> 16) & 255, (fog >> 8) & 255, fog & 255];
  // 늘 눈인 맵(data.deepSnow)은 크리스마스를 꺼도 같게 그린다. 끄면 xmas 그림을 읽지 않으므로 눈 얼룩은 크리스마스 눈 맵에만 쓴다.
  const patches = snow && !deepSnow && !data.deepSnow ? spritePixels('xmas/snow-patches') : null;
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
    field,
    shift: size * 16,
    back: (4 - r) % 4,
    size,
    dirtRoad: out.dirtRoad,
    look,
    tint: look?.water ?? { shallow: SHALLOW, mid: MID, deep: DEEP, foam: 0xbfe0ea, foamWide: 0.07 },
    pathHalf: data.pathHalf,
    deep: deepSnow,
    icy: snow && !data.warmWater,
  };
  const banks = deepSnow ? DEEP_BANK : (look?.bank ?? BANK);
  const four = () => new Float64Array(4);
  const dusk = out.thicket ? duskField(plan) : null;
  const cell: TopCell = { world: [], px: 0, Y0: 0, wx: 0, wy: 0, vx: 0, vy: 0, level: 0, parch: 0, light: 1, shady: false, white: 0, floor: 0, riseA: 0, riseB: 0, dropL: false, dropR: false, wide: four(), fine: four(), arid: four(), road: four(), river: four(), ...(dusk && { dusk: four() }) };
  const { pathHalf } = data;
  const setHaze = (haze: number) => {
    kit.keep = 1 - haze;
  };
  const hazeAt = (d: number) => (out.town ? townHaze(d) : out.thicket ? Math.min(THICK_MAX, d * THICK) : Math.min(HAZE_MAX, HAZE_NEAR + d * HAZE));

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

  /** thicket: 맵의 땅을 덮는 나무는 낮은 것으로, 낮은 것도 덮으면 비운다. 바닥 그림이 바깥 그림 위에 있어 그대로 두면 나무가 잘려 보인다. */
  const covers = (thing: number, vx: number, vy: number) => {
    const { tall, reach } = stamp(thing, false, 0);
    const wide = Math.ceil(reach / 16) + 1;
    for (let sum = 0; sum * 8 < tall + 12; sum++) {
      for (let j = -wide; j <= wide; j++) {
        if ((sum + j) & 1) continue;
        const n = cellAt(vx - (sum - j) / 2, vy - (sum + j) / 2);
        if (n >= 0 && land[n]) return true;
      }
    }
    return false;
  };
  const clearThing = (thing: number, vx: number, vy: number) => {
    if (!thing || !covers(thing, vx, vy)) return thing;
    const low = 101 + ((((vx * 7 + vy * 3) % out.brush.length) + out.brush.length) % out.brush.length);
    return thing < 100 && !covers(low, vx, vy) ? low : 0;
  };

  /** 한 칸의 앞 두 면: from단의 윗변에서 앞 칸의 윗면까지 */
  const cliffs = (vx: number, vy: number, px: number, py: number, from: number, wet: boolean, snowy: boolean) => {
    for (const leftSide of [true, false]) {
      const n = cellAt(vx + (leftSide ? 0 : 1), vy + (leftSide ? 1 : 0));
      if (n < 0) continue;
      // 바깥 땅 앞에 맵의 0단 물이 있으면(넓은 물이 있는 맵) 그 사이의 둑을 그린다. 맵의 다른 칸 쪽은 맵이 가린다.
      let pool = false;
      // 둑으로 둘러싼 맵(bank): 바깥 둑 앞에 더 낮은 맵 칸이 있으면 둑의 앞면이 드러난다.
      let foot = levels[n];
      const under = out.bank && land[n] && !land[cellAt(vx, vy)] ? view.at(vx + (leftSide ? 0 : 1), vy + (leftSide ? 1 : 0)) : undefined;
      if (under && !under.hollow && under.level < from) {
        foot = under.level;
        pool = under.water;
      } else if (land[n]) {
        const c = shores && !land[cellAt(vx, vy)] ? view.at(vx + (leftSide ? 0 : 1), vy + (leftSide ? 1 : 0)) : undefined;
        if (!c?.water || c.level) continue;
        pool = true;
      }
      // 넓은 물 칸은 윗면이 WATER_DROP 낮아 같은 단의 땅 앞에도 둑이 드러난다. 맵의 물과 넓은 물 사이에는 면이 없다.
      const sink = pool || plan!.wet[n] ? WATER_DROP : 0;
      if (foot > from || (foot === from && !sink) || (wet && sink)) continue;
      const drop = (from - foot) * TERRACE + sink;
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
          const rgb = wet ? fall(along, z, down, up, look?.water.fall) : up < sink ? mul(banks[Math.floor(hash2(along >> 1, down) * 2.99)], f) : mul(face(faces[side - 1], along, z, down, up, side, snowy, crag, deepSnow, look), f);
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

  // 밤에 창을 켤 건물: 찍은 바로 뒤의 창 픽셀을 적어 두고, 다 찍은 뒤에 그대로 남은 것(앞의 나무·건물에 가리지 않은 것)만 고른다.
  const litSeen: { lit: FarLit; at: Int32Array[]; was: Uint32Array[]; order: number }[] = [];
  const litPixels = new Map<string, number[][]>();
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
          // 0단 칸 뒤의 넓은 물은 같은 높이라 누르지 않는다.
          const flat = view.floorTop(c) <= 0;
          // 맵의 물이 같은 높이의 바깥 강으로 이어지는 자리도 마찬가지다.
          const same = (n: number) => flat && (plan.wet[n] || (out.bank && c.water && levels[n] === 0)) || ((out.thicket || out.dirtRoad || out.town || out.townSouth) && levels[n] === c.level);
          lip(px, py, view.floorTop(c), l >= 0 && !land[l] && !same(l), b >= 0 && !land[b] && !same(b));
          // 맵의 물 윗면은 4픽셀 낮아 뒤쪽 네 줄이 빈다. 이어지는 바깥 강의 물빛으로 채운다.
          if (out.bank && c.water && flat) {
            for (let col = l >= 0 && !land[l] && same(l) ? 0 : 16; col < (b >= 0 && !land[b] && same(b) ? TILE_W : 16); col++) {
              const X = px + col;
              const y0 = py + Math.floor(Math.abs(col - 15.5) / 2 + 0.5);
              if (X < 0 || X >= W || y0 < 5 || y0 + 5 >= H) continue;
              for (let k = 0; k <= 5; k++) dst[X + (y0 + k) * W] = dst[X + (y0 - 1 - (k % 4)) * W];
            }
          }
          // bank: 맵의 둑이 바깥의 길·냇물 자리(0단)와 만나면 둑 높이부터 앞면을 그린다(맵 쪽은 바깥이 같은 높이인 줄 알고 그리지 않음).
          cliffs(vx, vy, px, py, out.bank ? c.level : 0, c.water && !c.level, snow);
        }
        continue;
      }
      const level = levels[k];
      const Y0 = py - level * TERRACE;
      const d = away[k];
      setHaze(plan.floor[k] && out.townSouth ? townHaze(d) : hazeAt(d));
      if (plan.wet[k]) {
        if (Y0 < H && Y0 + TILE_H + WATER_DROP > 0) {
          cell.px = px;
          cell.Y0 = Y0;
          cell.wx = px + left - ORIGIN_X;
          cell.wy = p.y;
          const at = [cornerAt(vx, vy), cornerAt(vx + 1, vy), cornerAt(vx, vy + 1), cornerAt(vx + 1, vy + 1)] as const;
          corners(cell.river, shores!.deep, ...at);
          corners(cell.fine, shores!.swirl, ...at);
          // 맵의 물과 이어지는 자리에서 빛깔이 끊기지 않게 안개는 0에서 시작한다.
          setHaze(hazeAt(d) - HAZE_NEAR);
          waterTop(kit, cell);
        }
      } else if (Y0 - 160 < H && Y0 + TILE_H + 8 * TERRACE > 0) {
        const thing = out.thicket && d < 12 ? clearThing(plan.things[k], vx, vy) : plan.things[k];
        const white = plan.snow[k] / 255;
        const shady = thing > 0 && thing < 100;
        const a = cellAt(vx - 1, vy);
        const b = cellAt(vx, vy - 1);
        const heightOf = (n: number) => {
          if (n < 0 || !land[n]) return n < 0 ? level : levels[n];
          return out.thicket || out.dirtRoad || out.townSouth ? hill.levelAt((n % span) - OUT_PAD, Math.floor(n / span) - OUT_PAD) : 0;
        };
        const riseA = heightOf(a) - level;
        const riseB = heightOf(b) - level;
        const c00 = cornerAt(vx, vy);
        const c10 = cornerAt(vx + 1, vy);
        const c01 = cornerAt(vx, vy + 1);
        const c11 = cornerAt(vx + 1, vy + 1);
        const { road } = plan;
        const river = shores?.near ?? plan.river;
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
        cell.parch = (plan.dry[k] / 255) * 0.9;
        cell.light = deepSnow ? 0.93 + level * 0.0175 : 1 + level * LEVEL_LIGHT;
        if (deepSnow) {
          const o = turnPoint(vx, vy, back, size);
          const a1 = turnPoint(vx + 1, vy, back, size);
          const b1 = turnPoint(vx, vy + 1, back, size);
          cell.world = [o.x, o.y, a1.x - o.x, a1.y - o.y, b1.x - o.x, b1.y - o.y];
        }
        cell.shady = shady;
        cell.white = white;
        cell.floor = plan.floor[k];
        cell.riseA = riseA;
        cell.riseB = riseB;
        cell.dropL = nl >= 0 && !land[nl] && levels[nl] < level;
        cell.dropR = nr >= 0 && !land[nr] && levels[nr] < level;
        if (dusk) corners(cell.dusk!, dusk, c00, c10, c01, c11);
        corners(cell.wide, wide, c00, c10, c01, c11);
        corners(cell.fine, fine, c00, c10, c01, c11);
        corners(cell.arid, arid, c00, c10, c01, c11);
        if (hasRoad || hasRiver || riseA > 0 || riseB > 0 || white || look) {
          corners(cell.road, road, c00, c10, c01, c11);
          corners(cell.river, river, c00, c10, c01, c11);
          richTop(kit, cell, hasRoad, hasRiver);
        } else plainTop(kit, cell);
        lip(px, py, level * TERRACE, riseA < 0, riseB < 0);
        if (patches && !thing && !hasRiver && !field) {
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
          const far = out.lit && thing < 100 ? farLitBase(out.woods[(thing - 1) % 100][0]) : null;
          if (far && fx - s.reach >= 0 && fx + s.reach < W && fy - s.tall > 0 && fy + s.low < H) {
            const name = out.woods[(thing - 1) % 100][0];
            const kind = Math.floor(hash2(x + 77, y + 19) * FAR_LIT_KINDS);
            let cells = litPixels.get(far.base);
            if (!cells) litPixels.set(far.base, (cells = Array.from({ length: farWindowCount(far.base) }, (_, i) => farWindowPixels(far.base, i))));
            const wide = sprite(name).width;
            const foot = groundPoint(name);
            const footX = Math.round(foot.x);
            const footY = Math.round(foot.y);
            const at = cells.map((list) => Int32Array.from({ length: list.length / 2 }, (_, i) => spot + ((far.mirror ? wide - 1 - list[i * 2] : list[i * 2]) - footX) * flip + (list[i * 2 + 1] - footY) * W));
            const was = at.map((list) => Uint32Array.from(list, (i) => dst[i]));
            // 안개: 멀수록, 그림 가장자리일수록 옅다.
            const mid = fy - (s.tall >> 1);
            const edge = Math.min(fx, W - 1 - fx, mid, H - 1 - mid);
            const fade = Math.max(0, Math.min(1, 1 - edge / FADE));
            const alpha = (1 - fade * fade) * (1 - Math.min(HAZE_MAX, HAZE_NEAR + Math.min(d, HAZE_FAR) * HAZE));
            // 맵의 땅과 나무가 가릴 수 있는 자리(맵 마름모의 뒤쪽 바로 너머)와 맵 앞쪽 변에 걸치는 것은 뺀다.
            const peak = projectView(0, 0);
            const low = projectView(size, size);
            const half = projectView(size, 0).x - peak.x;
            const u = Math.abs(fx + left - peak.x) / half;
            const span2 = ((low.y - peak.y) / 2) * u;
            const clear = u >= 1 + 48 / half || fy + top - s.tall >= low.y - span2 || fy + top <= peak.y + span2 - FAR_LIT_CLEAR;
            if (clear && alpha > 0.12) {
              const mirrored = far.mirror !== flip < 0;
              litSeen.push({ lit: { base: far.base, kind, x: left + (flip > 0 ? fx - footX : fx + footX - wide + 1), y: top + fy - footY, flip: mirrored, alpha }, at, was, order: d + hash2(x + 3, y + 91) * 8 });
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

  // 한쪽 변 너머를 덮는 구름: 맵 바로 밖은 성기고 멀수록 빈틈없으며 높이 쌓인다.
  if (out.clouds) {
    const { side, at: edge } = out.clouds;
    const stock = yield* cloudSteps();
    const tones = [0xffffff, 0xf3f8fd, 0xe3eef8, 0xd0e1f0, 0xbed3e8];
    const list: { x: number; y: number; cloud: Cloud; flip: boolean; d: number; dim: number }[] = [];
    for (let wy = -OUT_PAD; wy < size + OUT_PAD; wy += 3) {
      for (let wx = -OUT_PAD; wx < size + OUT_PAD; wx += 3) {
        const x = wx + hash2(wx + 3, wy + 71) * 2.8;
        const y = wy + hash2(wx + 41, wy + 5) * 2.8;
        const past = side === 'north' ? edge - y : side === 'south' ? y - edge : side === 'west' ? edge - x : x - edge;
        const over = past + (noise(x / 9, y / 9, 94) - 0.5) * 12;
        const thick = Math.min(1, over / 14) + (noise(x / 5, y / 5, 92) - 0.5) * 0.5;
        const k = Math.floor(x) + OUT_PAD + (Math.floor(y) + OUT_PAD) * span;
        if (over < 0 || thick < 0.2 || land[k]) continue;
        const v = turnPoint(x, y, r, size);
        const p = projectView(v.x, v.y);
        // 맵 가까이의 구름은 작다.
        const width = Math.min(CLOUD_WIDTHS.length - 1, away[k] < 5 ? 1 : Math.floor(thick * 4 + hash2(wx, wy + 9) * 1.6));
        const cloud = stock[width * 3 + Math.floor(hash2(wx + 13, wy + 29) * 3)];
        const cx = Math.round(p.x - left - cloud.w / 2);
        const cy = Math.round(p.y - top + 8 - Math.min(2.4, over / 7) * TERRACE) - cloud.h;
        if (cx + cloud.w < 0 || cx >= W || cy + cloud.h < 0 || cy >= H) continue;
        list.push({ x: cx, y: cy, cloud, flip: hash2(wx + 5, wy + 83) > 0.5, d: away[k], dim: noise(x / 6, y / 6, 93) });
      }
    }
    list.sort((a, b) => a.y + a.cloud.h - b.y - b.cloud.h);
    yield;
    t0 = performance.now();
    const colors = new Uint32Array(6);
    for (let i = 0; i < list.length; i++) {
      const { x, y, cloud, flip, d, dim } = list[i];
      kit.keep = 1 - Math.min(0.32, 0.04 + d * 0.006);
      for (let c = 1; c < 6; c++) colors[c] = tone(kit, tones[c - 1], dim < 0.34 ? 0.965 : 1);
      putCloud(kit, cloud, x, y, flip, colors);
      if ((i & 7) === 7 && performance.now() - t0 > STEP_MS) {
        yield;
        t0 = performance.now();
      }
    }
  }

  const townLit = out.town || out.townSouth ? yield* townSteps(kit, plan, r, left, top, things) : null;

  // 창마다 그대로 남았는지 보고, 남은 창만으로 되는 모습을 고른다(섞은 모습이 먼저, 안 되면 창 하나).
  const lit: FarLit[] = [];
  for (const { lit: one, at, was } of litSeen.sort((a, b) => a.order - b.order)) {
    if (lit.length >= FAR_LIT_MAX) break;
    const open = at.map((list, w) => list.every((i, n) => dst[i] === was[w][n]));
    const kinds = [one.kind, (one.kind + 1) % FAR_LIT_KINDS, (one.kind + 2) % FAR_LIT_KINDS];
    for (let w = 0; w < open.length; w++) kinds.push(FAR_LIT_KINDS + ((w + one.kind * 5) % open.length));
    const kind = kinds.find((k) => farLitWindows(one.base, k).every((w) => open[w]));
    if (kind !== undefined) lit.push({ ...one, kind });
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
  if (lit.length) litOf.set(canvas, lit);
  if (townLit) townLitOf.set(canvas, townLit);
  return canvas;
}

