import { PLAINS_SIZE, TILE_H, TILE_W } from '../config';
import { isRoadEnd, townCell, townFloorCode } from '../game/townPlan';
import { ORIGIN_Y } from '../iso';
import { hasSprite, sprite } from './sprites';

/**
 * 시작마을 지운 바닥의 맨땅(2026-12-13 PM 덧붙임 사용자 "깔려있는 타일도 자유롭게 했으면 좋겠다", 규칙은 PM이 정함).
 * 지운 칸은 둘레 잔디와 같은 그림이 된다: 바닥 굽기(art-source/town-b2/floor/bake_b2.py, 커밋 안 함)가 잔디 칸 'G'를 칠하는 식을 그대로 옮겼다.
 * - 공원 땅 무늬 위에 여러 칸 크기 얼룩으로 공원 풀밭 무늬(잡음 n ≥ 0.62에서 4×4 디더), 크리스마스 판은 눈 무늬 + 트리 밑 눈 둔덕.
 * - 무늬(화면 축 192 × 96 되풀이)는 공원 바닥 타일 시트(room/room-tiles-park, 같은 무늬에서 칸마다 잘라 낸 72가지)에서 되살린다.
 *   그래서 새 그림 파일이 없고, 둘레 바닥과 이음매 없이 이어진다(시트가 256색이라 색이 아주 조금 다를 수 있음).
 * - 칸이 덮는 픽셀은 굽기와 같은 셈(픽셀 가운데의 보기 점이 그 칸 안)이라 이웃 칸 픽셀은 건드리지 않는다.
 * - 경계석(2026-12-14 사용자 "경계석길 같은 경우는 어떻게 자연스럽게 이어붙여?" → "여기서 해 줘"): 지운 칸과 맞닿은 포장 칸(보도블록·판석·광장 돌)의
 *   그 변 안쪽에 굽기와 같은 경계석 띠를 그린다(굽기: 포장 칸이 포장 아닌 칸과 맞닿은 변마다 칸 안쪽 7줄, 건물 쪽·맵 끝은 없음).
 *   띠 무늬(가로 192px 되풀이 7줄)는 시작마을 바닥 타일 시트(room/room-tiles-town)의 경계석 길 그림에서 되살린다.
 *   모서리에서 띠가 겹치면 굽기와 같은 차례(뒤쪽 변 먼저, 앞쪽 변이 위)로 정하고, 원래 구운 띠가 위인 픽셀은 건드리지 않는다.
 *   상점 문 앞 매트 칸에는 그리지 않는다(매트 그림이 덮음, 제가 정한 것).
 *   지운 칸에 포장처럼 보이는 바닥 타일 블록이 깔리면 그 변 경계석은 뺀다(PM이 정한 것, 타일 고르기는 townDecor.ts tileHidesCurb).
 *   이미 그린 띠는 원래 바닥 그림(webp)에서 그 자리 픽셀을 잘라 와 되돌린다(GameScene restoreCurbs, 메인 스레드 밖에서 풂).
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

/** 경계석 띠 줄 수(굽기 town_tex.py CURB_ROWS 합: 틈 1·윗면 3·옆면 2·아래 1) */
const CT = 7;
/** 처음 바닥에서 포장인 칸 글자(매트 칸 'm'은 판석 위에 매트) */
const PAVED = new Set(['T', 'S', 'P', 'm']);
/** 월드 변(굽기 EDGES 차례 +x, −x, +y, −y): 이웃 방향과 변 끝점 둘(칸 왼쪽 위 기준 격자 점) */
const EDGES = [
  [1, 0, 1, 0, 1, 1],
  [-1, 0, 0, 0, 0, 1],
  [0, 1, 0, 1, 1, 1],
  [0, -1, 0, 0, 1, 0],
] as const;
/** 시트 경계석 길 묶음의 보기 변 차례(town_tiles.py VEDGES: +x, +y, −x, −y) → EDGES 차례. 띠를 되살릴 때는 앞 둘(↗·↘ 하나씩)만 본다 */
const SHEET_EDGES = [0, 2] as const;

/** 월드 점 → 회전 r 바닥 그림 점(굽기 canvas와 같음) */
function canvasPt(gx: number, gy: number, r: number): [number, number] {
  const [vx, vy] = r & 1 ? ((r & 3) === 1 ? [N - gy, gx] : [gy, N - gx]) : (r & 3) === 2 ? [N - gx, N - gy] : [gx, gy];
  return [OX + (vx - vy) * (TILE_W / 2), OY + (vx + vy) * (TILE_H / 2)];
}

/** 칸 (x, y)의 월드 변 e를 회전 r 바닥 그림에서 본 직선(굽기 edge_line과 같음). front: 칸이 선 위(화면 앞쪽 변) */
interface CurbLine {
  m: number;
  px: number;
  py: number;
  front: boolean;
  fresh: boolean;
  /** 타일이 깔려 경계석을 뺀 변(되돌릴 띠 자리를 가리는 데만 씀) */
  cover?: boolean;
}
function edgeLine(x: number, y: number, e: number, r: number, fresh: boolean): CurbLine {
  const [, , ax, ay, bx, by] = EDGES[e];
  let p = canvasPt(x + ax, y + ay, r);
  let q = canvasPt(x + bx, y + by, r);
  if (p[0] > q[0]) [p, q] = [q, p];
  const m = (q[1] - p[1]) / (q[0] - p[0]);
  const [cx, cy] = canvasPt(x + 0.5, y + 0.5, r);
  return { m, px: p[0], py: p[1], front: cy < p[1] + m * (cx - p[0]), fresh };
}

/** 픽셀 (X, Y)가 그 변의 띠 안이면 띠 줄 번호(0 = 위), 아니면 −1(굽기 curb_row와 같음) */
function curbRow(X: number, Y: number, l: CurbLine) {
  const ly = l.py + l.m * (X + 0.5 - l.px);
  const d = l.front ? ly - (Y + 0.5) : Y + 0.5 - ly;
  if (!(d > 0 && d <= CT)) return -1;
  const v = Math.floor(l.front ? CT - d : d);
  return v >= 0 && v < CT ? v : -1;
}

/** 경계석 띠 무늬(↗ 방향, CT줄 × 192 × RGB). ↘ 변은 좌우로 뒤집어 쓴다. 철마다 한 번 되살린다 */
const curbCache = new Map<boolean, Uint8ClampedArray>();

/**
 * 바닥 타일 시트의 경계석 길 그림(town_tiles.py: 묶음 6 + 보기 변 × 2 + 철, 굽기와 같은 띠 셈)에서 띠 무늬를 되살린다. 시트를 아직 못 읽었으면 null.
 * 띠 색은 화면 가로 자리와 줄에만 달려 있어 a(= vx − vy)마다 b 하나, ↗·↘ 변 하나씩이면 띠 7줄 × 192칸을 다 덮는다(72가지 × 네 변과 같은 값, 굽기 원본 띠와 견줘 확인).
 */
function curbStrip(snow: boolean): Uint8ClampedArray | null {
  const cached = curbCache.get(snow);
  if (cached) return cached;
  if (!hasSprite('room/room-tiles-town')) return null;
  const image = sprite('room/room-tiles-town');
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = 120;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  // 묶음 하나는 3줄(60px): 쓸 두 묶음만 옮겨 읽는다
  SHEET_EDGES.forEach((_, ve) => ctx.drawImage(image, 0, (6 + ve * 2 + (snow ? 1 : 0)) * 60, image.width, 60, 0, ve * 60, image.width, 60));
  const sheet = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const out = new Uint8ClampedArray(CT * TW * 3);
  for (let a = 0; a < 12; a++) {
    // 72가지 차례(a마다 6개, b 작은 것부터)에서 b = a mod 2는 6a번째
    const b = a % 2;
    const k = 6 * a;
    const vx = (a + b) / 2;
    const vy = (b - a) / 2;
    SHEET_EDGES.forEach((e, ve) => {
      const line = edgeLine(vx, vy, e, 0, true);
      const fx = (k % 24) * 35;
      const fy = ve * 60 + Math.floor(k / 24) * 20;
      for (let j = 0; j < 19; j++) {
        for (let i = 0; i < 34; i++) {
          const s = ((fy + j) * canvas.width + fx + i) * 4;
          if (sheet[s + 3] === 0) continue;
          // 칸 그림(34 × 19)의 픽셀 (i, j)는 바닥 그림 점 (OX + 16a − 17 + i, OY + 8b − 2 + j)
          const X = OX + 16 * a - 17 + i;
          const v = curbRow(X, OY + 8 * b - 2 + j, line);
          if (v < 0) continue;
          const c = (((X - OX) % TW) + TW) % TW;
          const t = (v * TW + (line.m < 0 ? c : TW - 1 - c)) * 3;
          out[t] = sheet[s];
          out[t + 1] = sheet[s + 1];
          out[t + 2] = sheet[s + 2];
        }
      }
    });
  }
  curbCache.set(snow, out);
  return out;
}

/** 경계석 띠 무늬를 미리 되살려 둔다(바닥 그림을 구울 때 한 단계). 시트를 못 읽었으면 false */
export function warmCurb(snow: boolean) {
  return curbStrip(snow) !== null;
}

/** 월드 칸 (x, y)의 네 이웃(맵 안만, 경계석을 다시 볼 칸) */
export function curbNeighbours(x: number, y: number): [number, number][] {
  const out: [number, number][] = [];
  for (const [dx, dy] of EDGES) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push([nx, ny]);
  }
  return out;
}

/**
 * 포장 칸 (x, y)에 지운 이웃 쪽 경계석을 그릴 픽셀 구간들(회전 r 바닥 그림). gone은 그 바닥 그림에서 지운 칸.
 * covered는 지운 칸에 포장처럼 보이는 바닥 타일이 깔렸는지: 깔린 이웃 쪽 변에는 경계석을 두지 않는다.
 * back은 방금 포장 타일이 깔린 지운 칸과 원래 바닥 그림의 그 둘레 픽셀: 그 쪽 변 띠가 맨 위였을 픽셀(전에 새 띠를 그린 픽셀)을
 *   지금 모습으로 되돌린다(다른 새 띠가 위면 그 띠, 아니면 원래 그림 픽셀 = 원래 띠나 포장). back이 없으면 되돌릴 것이 없다(구운 그림이 원래 그림).
 * 원래 구운 띠가 위인 픽셀과 크리스마스 트리 밑 눈 둔덕 픽셀은 빼고, 새 띠가 맨 위인 픽셀(과 되돌릴 픽셀)만이다. 그릴 것이 없으면 빈 배열, 시트를 못 읽었으면 null.
 */
export function curbRows(
  x: number,
  y: number,
  r: number,
  snow: boolean,
  gone: (x: number, y: number) => boolean,
  covered?: (x: number, y: number) => boolean,
  back?: CurbBack,
): BareRow[] | null {
  const code = townFloorCode(x, y);
  if ((code !== 'T' && code !== 'S' && code !== 'P') || gone(x, y)) return [];
  const lines: CurbLine[] = [];
  let restore = false;
  EDGES.forEach(([dx, dy], e) => {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N || townCell(nx, ny) === 'B') return;
    // 끝을 줄인 길 칸은 바닥 그림에 포장이 구워져 있어, 지운 칸처럼 경계석을 새로 두른다.
    const cut = isRoadEnd(nx, ny);
    const original = !cut && !PAVED.has(townFloorCode(nx, ny));
    if (original) lines.push(edgeLine(x, y, e, r, false));
    else if (cut || gone(nx, ny)) {
      if (!covered?.(nx, ny)) lines.push(edgeLine(x, y, e, r, true));
      else if (back && back.cell[0] === nx && back.cell[1] === ny) {
        lines.push({ ...edgeLine(x, y, e, r, false), cover: true });
        restore = true;
      }
    }
  });
  if (!restore && !lines.some((l) => l.fresh)) return [];
  const strip = curbStrip(snow);
  if (!strip) return null;
  lines.sort((a, b) => Number(a.front) - Number(b.front));
  const [vx, vy] = viewOf(x, y, r);
  const box = bareBox(x, y, r);
  const rows: BareRow[] = [];
  const buf = new Uint8ClampedArray(box.w * 4);
  for (let Y = box.y; Y < box.y + box.h; Y++) {
    const s = (Y - OY + 0.5) / 16;
    let x0 = -1;
    let n = 0;
    const flush = () => {
      if (n) rows.push({ y: Y, x: x0, data: buf.slice(0, n) });
      x0 = -1;
      n = 0;
    };
    for (let X = box.x; X < box.x + box.w; X++) {
      const q = (X - OX + 0.5) / 32;
      const fvx = s + q;
      const fvy = s - q;
      // top: 지금 맨 위 띠(뺀 변 제외), under: 뺀 변 띠까지 넣으면 그것이 맨 위(전에 그 띠를 그렸을 수 있음)
      let top: CurbLine | null = null;
      let tv = -1;
      let under = false;
      if (Math.floor(fvx) === vx && Math.floor(fvy) === vy) {
        for (const l of lines) {
          const v = curbRow(X, Y, l);
          if (v < 0) continue;
          under = !!l.cover;
          if (l.cover) continue;
          top = l;
          tv = v;
        }
      }
      // 새 띠가 맨 위이거나, 되돌릴 띠 자리일 때만 쓴다(트리 밑 눈 둔덕은 굽기처럼 늘 맨땅이라 건드리지 않음)
      let write = !!top?.fresh || under;
      if (write) {
        const [gx, gy] = unturn(fvx, fvy, r);
        if (snow) {
          const e = (TREE_R - Math.hypot(gx - TREE_X, gy - TREE_Y)) / 0.5;
          if (e >= 1 || (e > 0 && BAYER[(X & 3) + (Y & 3) * 4] < e)) write = false;
        }
      }
      if (!write) {
        flush();
        continue;
      }
      if (x0 < 0) x0 = X;
      const c = (((X - OX) % TW) + TW) % TW;
      if (top?.fresh) {
        const t = (tv * TW + (top.m < 0 ? c : TW - 1 - c)) * 3;
        buf[n++] = strip[t];
        buf[n++] = strip[t + 1];
        buf[n++] = strip[t + 2];
        buf[n++] = 255;
      } else {
        const t = ((Y - back!.y) * back!.w + X - back!.x) * 4;
        buf[n++] = back!.data[t];
        buf[n++] = back!.data[t + 1];
        buf[n++] = back!.data[t + 2];
        buf[n++] = back!.data[t + 3];
      }
    }
    flush();
  }
  return rows;
}

/** 포장 타일이 깔린 지운 칸 cell과, 원래 바닥 그림에서 그 둘레(네 이웃 칸 상자를 덮는 x, y, w × h)를 잘라 온 RGBA 픽셀 */
export interface CurbBack {
  cell: readonly [number, number];
  x: number;
  y: number;
  w: number;
  data: Uint8ClampedArray;
}

/** 지운 칸 (x, y)의 네 이웃 칸 상자를 다 덮는 바닥 그림 자리(되돌릴 원래 픽셀을 잘라 올 곳) */
export function curbBackBox(x: number, y: number, r: number) {
  const box = bareBox(x, y, r);
  return { x: box.x - 16, y: box.y - 8, w: box.w + 32, h: box.h + 16 };
}

/** 칸 하나를 옮겨 그릴 작은 캔버스(칸 밖 픽셀은 투명) */
let scratch: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; image: ImageData } | null = null;

/** 칸 상자 안 픽셀 구간들을 캔버스에 덮어 그린다(구간 밖은 투명이라 그대로). 바닥 그림 픽셀은 읽지 않는다 */
export function drawRows(canvas: HTMLCanvasElement, box: { x: number; y: number; w: number; h: number }, rows: readonly BareRow[]) {
  if (!rows.length) return;
  if (!scratch) {
    const c = document.createElement('canvas');
    c.width = TILE_W;
    c.height = TILE_H;
    const sctx = c.getContext('2d')!;
    scratch = { canvas: c, ctx: sctx, image: sctx.createImageData(TILE_W, TILE_H) };
  }
  const { image } = scratch;
  image.data.fill(0);
  for (const row of rows) image.data.set(row.data, ((row.y - box.y) * box.w + (row.x - box.x)) * 4);
  scratch.ctx.putImageData(image, 0, 0);
  canvas.getContext('2d')!.drawImage(scratch.canvas, box.x, box.y);
}

/** 캔버스(바닥 그림)에 포장 칸들의 지운 이웃 쪽 경계석을 그린다. 그린 칸 수(시트를 못 읽었으면 −1) */
export function paintCurbs(
  canvas: HTMLCanvasElement,
  cells: Iterable<readonly [number, number]>,
  r: number,
  snow: boolean,
  gone: (x: number, y: number) => boolean,
  covered?: (x: number, y: number) => boolean,
) {
  let n = 0;
  for (const [x, y] of cells) {
    const rows = curbRows(x, y, r, snow, gone, covered);
    if (!rows) return -1;
    if (!rows.length) continue;
    drawRows(canvas, bareBox(x, y, r), rows);
    n++;
  }
  return n;
}

/**
 * 캔버스(바닥 그림)에 칸들을 맨땅으로 칠한다. 칠한 칸 수(시트를 못 읽었으면 0).
 * 바닥 그림의 픽셀을 읽지 않는다(읽으면 캔버스가 GPU 밖으로 나와 굽기·올리기가 느려짐): 칸 밖이 투명한 작은 그림을 덮어 그린다.
 */
export function paintBare(canvas: HTMLCanvasElement, cells: Iterable<readonly [number, number]>, r: number, snow: boolean) {
  let n = 0;
  for (const [x, y] of cells) {
    const rows = bareRows(x, y, r, snow);
    if (!rows) return 0;
    drawRows(canvas, bareBox(x, y, r), rows);
    n++;
  }
  return n;
}
