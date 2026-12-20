import { TILE_H, TILE_W } from '../config';
import { MAX_LEVEL, STAIR_STEPS, TERRACE, type HillView, type HillViewCell } from '../game/terrain';
import { ORIGIN_X, ORIGIN_Y, projectView, turnPoint } from '../iso';
import { HILL_LOOKS, type HillLook, type HillLookId } from './hillLook';
import { hash2 } from './pixels';
import type { Shader } from './workGround';

/**
 * 언덕 그리기(2026-12-19 언덕 1단계): 평평하게 다 칠한 바닥 그림(길·풀·눈 얼룩) 위에 높은 칸의 윗면, 절벽, 비탈, 돌계단을 칠한다.
 * - 윗면은 바닥 그림의 그 칸 픽셀을 단 높이만큼 올려 옮긴다(길과 눈 얼룩이 그대로 이어짐). 비탈은 바닥 무늬를 화면 픽셀마다 다시 불러 늘어지지 않는다.
 * - 바닥 그림 한 장에 같이 구우므로 매 프레임 드는 비용이 없다. 뒤의 낮은 땅을 가리는 칸(HillView.covers)만 같은 픽셀을 작은 그림 모음에도 담아
 *   장면에 세운다(뒤에 선 사람·나무·블록을 가림). 맵 id는 모른다.
 * - 절벽은 흙에 돌이 박힌 벽과 회색 바위벽 두 가지를 자리마다 섞고, 높은 절벽에는 한 단마다 바위 띠가 지난다(FaceArt). 물 칸의 앞면은 폭포다.
 * - 색은 시험 그림이다. 절벽 그림을 따로 받으면 FaceArt·STONE 색만 바꾼다.
 */

/** 가리는 칸 그림 하나(화면에서 옆으로 나란한, 깊이가 같은 칸 RUN개까지 한 장): 모음 그림 안의 자리와 월드 픽셀 왼쪽 위 */
export interface HillCover {
  /** 담긴 월드 칸(화면 왼쪽부터) */
  cells: { x: number; y: number }[];
  sx: number;
  sy: number;
  w: number;
  h: number;
  left: number;
  top: number;
}

export interface HillCovers {
  canvas: HTMLCanvasElement;
  runs: HillCover[];
}

/** 빛은 왼쪽 위에서 온다: 앞 왼쪽 면과 앞 오른쪽 면의 밝기(cube.ts와 같은 비) */
const FACE_LEFT = 0.94;
const FACE_RIGHT = 0.72;
/** 단이 하나 오를 때마다 윗면이 밝아지는 만큼 */
const LEVEL_LIGHT = 0.045;

const DIRT = [0x8d6741, 0x9b734a, 0x7f5b39];
const ROCK = [0xa39a88, 0x938a79];
const CRAG = [0x96938c, 0x8a8780, 0xa29f97, 0x7f7c76];
const CRAG_JOINT = 0x615d57;
const VINE = [0x4c7f2c, 0x3f6f28, 0x62973a];
const FALL = [0x7fc0d8, 0xa8dced, 0xe9f8ff, 0x93cfe3];
const TUFT = [0x5d9436, 0x4c7f2c, 0x6ba543];
const SNOW = [0xf2f7fd, 0xdfe9f5];
/** 눈이 깊은 맵의 절벽 윗변에 얹힌 눈: 볕 받은 앞면부터 아래 그늘까지, 그 아래로 늘어진 고드름 */
const DEEP_CAP = [0xf9fcff, 0xe7eff7, 0xc9d7e7];
const ICICLE = [0xe2f1fa, 0xbcdaeb, 0x9cc4dc];
const STONE = [0xb7af9d, 0xaca391, 0xc1baa9];
const FROST = 0xeef6ff;
const FROST_ALPHA = 0.2;

/** 흔들다리: 널빤지와 밧줄의 색, 난간 밧줄의 높이(px, 두 끝과 가운데), 말뚝 높이 */
const PLANK = [0xa9824f, 0x9c7646, 0xb58f5b, 0x8f6b3f];
const PLANK_END = 0x5f4227;
const ROPE = [0xd8bd86, 0x8f6f42];
const POST = [0x7a5532, 0x5b3d24, 0x9a7145];
const ROPE_HIGH = 12;
const ROPE_LOW = 7;
const POST_UP = 15;
/** 흔들다리 칸 하나에 놓이는 널 수 */
const DECK_BOARDS = 4;

/** 한 번에 쓰는 시간(ms, workGround.ts와 같음) */
const STEP_MS = 2.5;
/** 바닥 그림을 한 번에 읽고 쓰는 줄 수 */
const STRIP = 160;
const SHEET_W = TILE_W * 32;
/** 한 장으로 묶는 칸 수. 많을수록 장면에 세우는 그림이 줄지만, 내 앞을 흐리게 할 때 같이 흐려지는 폭이 넓어진다. */
const RUN = 4;

function mul(c: number, f: number) {
  const r = Math.min(255, ((c >> 16) & 255) * f);
  const g = Math.min(255, ((c >> 8) & 255) * f);
  const b = Math.min(255, (c & 255) * f);
  return (r << 16) | (g << 8) | b;
}

function mix(a: number, b: number, t: number) {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s;
  return ch(16) | ch(8) | ch(0);
}

/** 절벽 무늬 한 장의 가로(px, 이만큼마다 되풀이)와 세로(땅에서 잰 높이) */
const FACE_W = 256;
const FACE_H = TERRACE * MAX_LEVEL;

/** 가로로 FACE_W마다 되풀이되는 물결(−1~1) */
const ripple = (x: number, seed: number) =>
  (Math.sin(((x + seed * 31) * Math.PI * 2 * 3) / FACE_W) + Math.sin(((x + seed * 57) * Math.PI * 2 * 7) / FACE_W) * 0.6 + Math.sin(((x + seed * 13) * Math.PI * 2 * 17) / FACE_W) * 0.35) / 1.95;

/**
 * 절벽 면 무늬: 흙벽(돌이 박힌 흙)과 바위벽(회색 바위) 두 장을 한 번 그려 두고 픽셀마다 찾아 쓴다. 자리는 [면을 따라 잰 px, 땅에서 잰 높이].
 * 한 단 높이마다 밝은 바위 띠가 물결치며 지나, 높은 절벽도 켜켜이 쌓인 것처럼 보인다.
 */
class FaceArt {
  readonly dirt = new Int32Array(FACE_W * FACE_H);
  readonly crag = new Int32Array(FACE_W * FACE_H);
  /** 윗변에서 늘어진 덩굴의 길이(px). 없으면 0 */
  readonly vine = new Uint8Array(FACE_W);

  /** 겉모습(hillLook.ts)이 있으면 그 절벽 빛깔 */
  private readonly soil: readonly number[];
  private readonly rock: readonly number[];
  private readonly boulder: readonly number[];
  private readonly joint: number;

  constructor(side: number, look: HillLook | null = null) {
    this.soil = look?.cliff.dirt ?? DIRT;
    this.rock = look?.cliff.rock ?? ROCK;
    this.boulder = look?.cliff.crag ?? CRAG;
    this.joint = look?.cliff.joint ?? CRAG_JOINT;
    const masonry = look?.cliff.masonry ?? false;
    for (let x = 0; x < FACE_W; x++) {
      if (hash2(x >> 3, side + 70) > 0.8 && hash2(x, side + 71) > 0.35) this.vine[x] = 5 + Math.floor(hash2(x, side + 72) * 12);
      const sway = Math.round(ripple(x, side) * 2.4);
      const width = 4 + Math.round(ripple(x, side + 5) * 1.6);
      for (let z = 0; z < FACE_H; z++) {
        const at = x + z * FACE_W;
        // 한 단마다 지나는 바위 띠(맨 아래 단은 띠 없음)
        const band = z + sway - Math.floor((z + sway) / TERRACE) * TERRACE;
        const tier = Math.floor((z + sway) / TERRACE);
        const ledge = tier > 0 && band < width;
        this.dirt[at] = masonry ? this.ashlar(x, z, side) : ledge ? this.ledge(x, z, band, width, side, this.rock) : tier > 0 && band === TERRACE - 1 ? mul(this.earth(x, z, side), 0.72) : this.earth(x, z, side);
        this.crag[at] = ledge ? this.ledge(x, z, band, width, side, [this.boulder[2], this.boulder[0]]) : this.stone(x, z, side);
      }
    }
  }

  private ledge(x: number, z: number, band: number, width: number, side: number, colors: readonly number[]) {
    if (band === width - 1) return mul(colors[0], 1.16);
    if (band === 0) return mul(colors[1], 0.66);
    return hash2(x >> 2, z + side * 9) > 0.86 ? mul(colors[1], 0.82) : colors[hash2(x >> 1, z) > 0.6 ? 1 : 0];
  }

  private earth(x: number, z: number, side: number) {
    const row = Math.floor(z / 5);
    const shift = Math.floor(hash2(row, side + 40) * 8);
    const stone = Math.floor((x + shift) / 8);
    const inX = x + shift - stone * 8;
    const inZ = z - row * 5;
    if (hash2(stone % (FACE_W / 8), row * 3 + side) > 0.66 && inX > 0 && inX < 7 && !((inX === 1 || inX === 6) && (inZ < 1 || inZ >= 4))) {
      return inZ >= 4 ? mul(this.rock[0], 1.1) : inZ < 1 ? mul(this.rock[1], 0.84) : this.rock[hash2(x, z) > 0.8 ? 1 : 0];
    }
    return this.soil[Math.floor(hash2(x >> 1, Math.floor(z / 2) + side * 5) * this.soil.length)];
  }

  /** 네모난 돌을 어긋나게 쌓은 벽: 한 단(18px)에 두 줄. 군데군데 빠진 돌과 이끼 */
  private ashlar(x: number, z: number, side: number) {
    const row = Math.floor(z / 9);
    const at = (x + (row & 1) * 8 + side * 5) % FACE_W;
    const block = Math.floor(at / 16);
    const inX = at - block * 16;
    const inZ = z - row * 9;
    const one = hash2(block + side * 31, row + 211);
    if (inX === 0 || inZ === 0) return this.joint;
    if (one > 0.93) return mul(this.joint, inZ === 8 ? 0.7 : 0.86);
    const c = this.soil[Math.floor(((one * 89.7) % 1) * this.soil.length)];
    if (inZ === 8) return mul(c, 1.13);
    if (inX === 15 || inZ === 1) return mul(c, 0.86);
    if (hash2(x >> 2, (z >> 1) + side * 19) > 0.9) return mix(c, 0x5f7a3c, 0.55);
    return hash2(x, z + side * 3) > 0.92 ? mul(c, 0.9) : c;
  }

  /** 크기가 들쭉날쭉한 바윗덩이: 세로로 금이 가고 윗면이 밝다. */
  private stone(x: number, z: number, side: number) {
    const row = Math.floor(z / 9);
    const shift = row * 7 + side * 3;
    const block = Math.floor((x + shift) / 16) % (FACE_W / 16);
    const lean = Math.floor((z - row * 9) / 4);
    const inX = (x + shift + lean) % 16;
    const cut = 5 + Math.floor(hash2(block, row + side * 11) * 7);
    const inZ = z - row * 9 + (hash2(block, row + side * 11 + 5) > 0.5 ? 1 : 0);
    if (inX === 0 || inX === cut || inZ <= 0) return this.joint;
    const c = this.boulder[Math.floor(hash2(block * 2 + (inX > cut ? 1 : 0), row + side * 17) * this.boulder.length)];
    if (inZ >= 8) return mul(c, 1.16);
    if (inX === 1 || inX === cut + 1) return mul(c, 1.08);
    return hash2(x, z + side * 3) > 0.9 ? mul(c, 0.86) : c;
  }
}

/** 겉모습마다 앞 왼쪽 면과 앞 오른쪽 면 */
const FACES = new Map<HillLookId | '', FaceArt[]>();

function facesOf(look?: HillLookId) {
  let faces = FACES.get(look ?? '');
  if (!faces) {
    const art = look ? HILL_LOOKS[look] : null;
    FACES.set(look ?? '', (faces = [new FaceArt(1, art), new FaceArt(2, art)]));
  }
  return faces;
}

/** 월드 자리마다 바위벽이 되는 정도(0~1, 몇 칸 크기로 부드럽게 바뀜) */
function cragAt(x: number, y: number) {
  const gx = x / 5 + 40;
  const gy = y / 5 + 40;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const u = ease(gx - x0);
  const v = ease(gy - y0);
  const at = (i: number, j: number) => hash2(x0 + i + 907, y0 + j);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/**
 * 절벽 면의 한 픽셀. along: 면을 따라 잰 px, z: 땅에서 잰 높이 px, down: 윗변에서 내려온 px, up: 아랫변에서 올라온 px, crag: 바위벽인 자리.
 * 위쪽 몇 px은 풀(눈이 쌓인 맵은 눈)이 들쭉날쭉 내려온다. deep(눈이 깊은 맵)이면 두꺼운 눈과 고드름이고 바위 빛깔도 차다.
 */
function face(art: FaceArt, along: number, z: number, down: number, up: number, side: number, snow: boolean, crag: boolean, deep: boolean, look: HillLook | null) {
  const x = ((along % FACE_W) + FACE_W) % FACE_W;
  if (deep) {
    const cap = 4 + Math.round((ripple(x, side + 21) + 1) * 1.6) + (hash2(along >> 1, side * 7 + 3) > 0.6 ? 1 : 0);
    if (down < cap) return DEEP_CAP[down < cap - 3 ? 0 : down < cap - 1 ? 1 : 2];
    if (down < cap + art.vine[x] - 4 && up > 3) return ICICLE[Math.floor(hash2(x, down >> 1) * ICICLE.length)];
    const bare = (crag ? art.crag : art.dirt)[x + Math.max(0, Math.min(FACE_H - 1, z)) * FACE_W];
    // 발치에 쌓인 눈
    if (up < 2 + Math.round(ripple(x, side + 33) + 1)) return DEEP_CAP[up ? 1 : 2];
    return mix(down < cap + 2 ? mul(bare, 0.78) : bare, 0x8ea2bb, 0.22);
  }
  const tuft = 2 + Math.floor(hash2(along >> 1, side * 7 + 3) * 3);
  if (snow && down < tuft - 1) return SNOW[down ? 1 : 0];
  const grass = look?.cliff.tuft ?? TUFT;
  if (down < tuft) return grass[Math.floor(hash2(along, down + side * 13) * grass.length)];
  const vine = look ? look.cliff.vine : VINE;
  if (vine && down < art.vine[x] && up > 3) return vine[Math.floor(hash2(x, down) * vine.length)];
  let c = (crag ? art.crag : art.dirt)[x + Math.max(0, Math.min(FACE_H - 1, z)) * FACE_W];
  if (down < tuft + 2) c = mul(c, 0.8);
  return up < 2 ? mul(c, 0.78) : c;
}

/** 폭포 한 픽셀: 세로로 흐르는 물줄기, 맨 위는 물마루, 맨 아래는 물거품 */
function fall(along: number, z: number, down: number, up: number) {
  if (down < 2) return FALL[2];
  if (up < 3 + Math.floor(hash2(along, 5) * 4)) return hash2(along, z) > 0.3 ? 0xf4fbff : FALL[1];
  const streak = Math.floor(hash2(along, 91 + Math.floor((z + hash2(along, 7) * 12) / 14)) * FALL.length);
  return FALL[streak];
}

/**
 * canvas(평평하게 칠한 바닥, 왼쪽 끝 = 월드 left)에 view의 언덕을 칠하고 가리는 칸 그림 모음을 돌려준다. shader는 그 바닥을 칠한 무늬, snow는 눈이 쌓인 맵이다.
 * yield마다 몇 ms씩 나눠 칠한다(FloorBaker).
 */
export function* paintHillSteps(canvas: HTMLCanvasElement, left: number, view: HillView, shader: Shader, snow: boolean, deep = false, lookId?: HillLookId): Generator<void, HillCovers, void> {
  const look = lookId ? HILL_LOOKS[lookId] : null;
  const stairStone = look?.stairs ?? STONE;
  const { size } = view.hill;
  const back = (4 - view.r) % 4;
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  // 한 장을 한 번에 읽고 쓰면 30ms 넘게 멈춰 띠로 나눈다. 첫 1픽셀은 밀린 그리기를 먼저 끝내게 한다.
  ctx.getImageData(0, 0, 1, 1);
  yield;
  const image = new ImageData(W, H);
  const dst = new Uint32Array(image.data.buffer);
  for (let y = 0; y < H; y += STRIP) {
    dst.set(new Uint32Array(ctx.getImageData(0, y, W, Math.min(STRIP, H - y)).data.buffer), y * W);
    yield;
  }
  const src = dst.slice();
  yield;

  // 가리는 칸 그림 모음: 깊이가 같고 나란한 칸을 묶은 뒤, 높이가 같은 묶음끼리 줄을 짓는다.
  const runs: HillCover[] = [];
  const runOf = new Map<number, HillCover>();
  for (let sum = 0; sum <= (size - 1) * 2; sum++) {
    let run: HillCover | null = null;
    for (let vx = Math.max(0, sum - size + 1); vx <= Math.min(size - 1, sum); vx++) {
      const c = view.at(vx, sum - vx);
      const key = c ? c.x + c.y * size : -1;
      if (!c || !view.covers.has(key)) {
        run = null;
        continue;
      }
      const p = projectView(c.vx, c.vy);
      const top = view.top(c);
      if (!run || run.cells.length === RUN) runs.push((run = { cells: [], sx: 0, sy: 0, w: 0, h: 0, left: p.x - 16, top: p.y }));
      run.cells.push({ x: c.x, y: c.y });
      run.w += TILE_W;
      // 흔들다리는 난간과 말뚝이 바닥 위로 솟는다.
      const up = c.deck ? top + POST_UP : top;
      run.h = Math.max(run.h, TILE_H + up);
      run.top = Math.min(run.top, p.y - up);
      runOf.set(key, run);
    }
  }
  let sheetX = 0;
  let sheetY = 0;
  let rowH = 0;
  for (const run of [...runs].sort((a, b) => b.h - a.h)) {
    if (sheetX + run.w > SHEET_W) {
      sheetX = 0;
      sheetY += rowH;
      rowH = 0;
    }
    run.sx = sheetX;
    run.sy = sheetY;
    sheetX += run.w;
    rowH = Math.max(rowH, run.h);
  }
  const sheet = new ImageData(SHEET_W, Math.max(1, sheetY + rowH));
  const cut = new Uint32Array(sheet.data.buffer);
  const faces = facesOf(lookId);

  const pack = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0;
  const unpack = (p: number) => ((p & 255) << 16) | (p & 0xff00) | ((p >> 16) & 255);

  /** 변 너머 칸이 이 칸 변보다 얼마나 높은지(px, 보기 축 자리 u, v) */
  const rise = (c: HillViewCell, nx: number, ny: number, u: number, v: number, nu: number, nv: number) => {
    const n = view.at(c.vx + nx, c.vy + ny);
    return (n ? view.height(n, nu, nv) : 0) - view.height(c, u, v);
  };

  /** 뒤의 높은 절벽이 이 칸에 드리우는 그늘(밝기 배수) */
  const shadow = (c: HillViewCell, u: number, v: number) => {
    let f = 1;
    if (v < 0.2 && rise(c, 0, -1, u, v, u, 1) > 4) f *= 0.76 + v * 1.2;
    const right = rise(c, -1, 0, u, v, 1, v);
    if (right > 4) {
      // 빛이 왼쪽 위에서 와서 앞 오른쪽 면 아래로 그림자가 진다(높은 절벽이면 더 길게).
      const reach = 0.3 * Math.min(3, right / TERRACE);
      if (u < reach) f *= 0.76;
      else if (u < reach + 0.08) f *= 0.88;
    }
    return f;
  };

  let t0 = performance.now();
  const late = () => {
    if (performance.now() - t0 < STEP_MS) return false;
    return true;
  };

  // 눈이 깊은 맵과 겉모습을 정한 맵: 바탕 타일 둘레에 남은 풀도 그 맵의 빛깔이다(맵 가장자리 칸만 훑는다).
  const rim = deep ? DEEP_CAP : look?.rim;
  if (rim) {
    for (let k = 0; k < size * size; k++) {
      const vx = k % size;
      const vy = Math.floor(k / size);
      const edge = view.at(vx, vy);
      if (!edge || (view.at(vx - 1, vy) && view.at(vx + 1, vy) && view.at(vx, vy - 1) && view.at(vx, vy + 1))) continue;
      const p = projectView(vx, vy);
      for (let Y = Math.max(0, p.y - 10); Y < p.y + TILE_H + 10 && Y < H; Y++) {
        for (let X = Math.max(0, p.x - left - 18); X < p.x - left + 18 && X < W; X++) {
          const c = dst[X + Y * W];
          if (!(c >>> 24)) continue;
          const g = (c >> 8) & 255;
          if (look) {
            // 칸 윗면은 이미 그 맵의 무늬라 밖으로 나온 풀 끝만 바꾼다.
            const u = (X + left + 0.5 - ORIGIN_X) / 16;
            const v = (Y + 0.5 - ORIGIN_Y) / 8;
            const over = view.at(Math.floor((u + v) / 2), Math.floor((v - u) / 2));
            if (look.openSea && edge.water) {
              // 물 윗면은 땅보다 4픽셀 낮다. 그 높이에 칸이 없으면 물 타일의 옆면이다.
              if (over && !over.water) continue;
              const w = v - 0.5;
              if (!view.at(Math.floor((u + w) / 2), Math.floor((w - u) / 2))) dst[X + Y * W] = 0;
              continue;
            }
            if (over) continue;
          }
          if (g > (c & 255) + 16 && g > ((c >> 16) & 255) + 24) dst[X + Y * W] = pack(g > 150 ? rim[0] : rim[1]);
        }
      }
      if (late()) {
        yield;
        t0 = performance.now();
      }
    }
    yield;
    t0 = performance.now();
  }

  // 1. 낮은 땅(0단)에 지는 그늘
  for (let vy = 0; vy < size; vy++) {
    for (let vx = 0; vx < size; vx++) {
      const c = view.at(vx, vy);
      if (!c || view.floorTop(c) > 0) continue;
      const a = view.at(vx - 1, vy);
      const b = view.at(vx, vy - 1);
      if (!(a && view.floorTop(a)) && !(b && view.floorTop(b))) continue;
      const p = projectView(vx, vy);
      for (let col = 0; col < TILE_W; col++) {
        const sx = col - 15.5;
        const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
        const X = p.x - left - 16 + col;
        for (let row = r0; row < TILE_H - r0; row++) {
          const u = (sx / 16 + (row + 0.5) / 8) / 2;
          const v = ((row + 0.5) / 8 - sx / 16) / 2;
          const f = shadow(c, u, v);
          if (f === 1) continue;
          const at = X + (p.y + row) * W;
          dst[at] = pack(mul(unpack(src[at]), f));
        }
      }
    }
    if (late()) {
      yield;
      t0 = performance.now();
    }
  }

  type Put = (col: number, Y: number, rgb: number) => void;
  /** 흔들다리 한 칸: 물에 지는 그늘, 틈이 벌어진 널, 양쪽으로 늘어진 밧줄 난간, 두 끝의 말뚝. 널 사이로는 밑의 물이 비친다. */
  const paintDeck = (c: HillViewCell, put: Put) => {
    const alongU = (view.hill.crossingAxis(c.x, c.y) === 'x') === (view.r % 2 === 0);
    const high = c.deck * TERRACE;
    const p = projectView(c.vx, c.vy);
    const next = (along: number, across: number) => view.at(c.vx + (alongU ? along : across), c.vy + (alongU ? across : along));
    const same = (along: number, across: number) => next(along, across)?.deck === c.deck;
    let before = 0;
    let after = 0;
    while (same(-before - 1, 0)) before++;
    while (same(after + 1, 0)) after++;
    const length = before + after + 1;
    const far = !same(0, -1);
    const near = !same(0, 1);
    for (let col = 0; col < TILE_W; col++) {
      const sx = col - 15.5;
      const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
      for (let row = r0; row < TILE_H - r0; row++) {
        const at = p.x - left - 16 + col + (p.y + row - view.floorTop(c)) * W;
        if (dst[at] >>> 24) dst[at] = pack(mul(unpack(dst[at]), 0.74));
      }
      for (let row = r0; row < TILE_H - r0; row++) {
        const u = (sx / 16 + (row + 0.5) / 8) / 2;
        const v = ((row + 0.5) / 8 - sx / 16) / 2;
        const along = (alongU ? u : v) * DECK_BOARDS;
        const across = alongU ? v : u;
        const board = Math.floor(along) + (alongU ? c.vx : c.vy) * DECK_BOARDS;
        // 널 끝은 들쭉날쭉하다.
        const ragged = hash2(board, 5) * 0.09;
        if ((far && across < ragged) || (near && across > 1 - ragged)) continue;
        if (along - Math.floor(along) < 0.2) continue;
        let rgb = PLANK[Math.floor(hash2(board, 23) * PLANK.length)];
        if (along - Math.floor(along) > 0.8) rgb = mul(rgb, 1.12);
        if (hash2(col + c.vx * 32, row + c.vy * 16) > 0.94) rgb = mul(rgb, 0.8);
        if (snow && hash2(col + c.vx * 32, row + c.vy * 16) > 0.35) rgb = mix(rgb, FROST, 0.5);
        put(col, p.y + row - high, rgb);
      }
      const back = (sx > 0) === alongU;
      const t = alongU ? (back ? sx / 16 : 1 + sx / 16) : back ? -sx / 16 : 1 - sx / 16;
      const where = (before + t) / length;
      const line = back ? r0 : TILE_H - r0 - 1;
      if (back ? !far : !near) continue;
      const y = p.y + line - high;
      // 앞쪽은 널 끝의 두께가 보인다.
      if (!back) for (let k = 1; k <= 2; k++) put(col, y + k, k === 1 ? PLANK_END : mul(PLANK_END, 0.75));
      const rise = Math.round(ROPE_HIGH - (ROPE_HIGH - ROPE_LOW) * 4 * where * (1 - where));
      // 밧줄을 널에 매단 줄: 한 칸에 둘
      if (Math.floor(t * 16) % 8 === 4) for (let k = 1; k < rise; k++) put(col, y - k, ROPE[1]);
      put(col, y - rise, snow ? FROST : ROPE[0]);
      put(col, y - rise + 1, ROPE[1]);
      const end = Math.min(before + t, after + 1 - t) * 16;
      if (end < 3) for (let k = 0; k < POST_UP; k++) put(col, y - k, k === POST_UP - 1 ? (snow ? FROST : POST[2]) : POST[end < 1 || end >= 2 ? 1 : 0]);
    }
  };

  // 2. 높은 칸을 뒤에서 앞으로. 칸마다 화면 세로줄 32개를 뒤에서 앞으로 훑어, 윗면이 내려앉는 자리는 세로 면으로 채운다.
  for (let sum = 0; sum <= (size - 1) * 2; sum++) {
    for (let vx = Math.max(0, sum - size + 1); vx <= Math.min(size - 1, sum); vx++) {
      const c = view.at(vx, sum - vx);
      const top = c ? view.floorTop(c) : 0;
      if (!c || (!top && !c.deck)) continue;
      const p = projectView(c.vx, c.vy);
      const X0 = p.x - left - 16;
      let slot = -1;
      let slotTop = 0;
      const run = runOf.get(c.x + c.y * size);
      if (run) {
        slot = run.sx + (p.x - 16 - run.left) + run.sy * sheet.width;
        slotTop = run.top;
      }
      const put = (col: number, Y: number, rgb: number) => {
        const value = pack(rgb);
        const X = X0 + col;
        if (Y < 0 || Y >= H || X < 0 || X >= W) return;
        dst[X + Y * W] = value;
        if (slot >= 0) cut[slot + col + (Y - slotTop) * sheet.width] = value;
      };
      if (!top) {
        paintDeck(c, put);
        continue;
      }
      const flat = !c.dx && !c.dy;
      // 눈이 깊은 맵은 흰 바닥이 더 밝아질 자리가 없어, 단마다의 밝기를 바닥 무늬가 이미 담고 있다(workGround.ts snowfield).
      const light = deep ? 1 : 1 + c.level * LEVEL_LIGHT;
      // 비탈 면이 바라보는 쪽(내려가는 쪽)에 따라 밝기가 조금 다르다.
      const tilt = flat ? 1 : c.dy < 0 ? 0.96 : c.dx < 0 ? 0.82 : 0.95;
      const behindL = view.at(c.vx - 1, c.vy);
      const behindR = view.at(c.vx, c.vy - 1);
      for (let col = 0; col < TILE_W; col++) {
        const sx = col - 15.5;
        const r0 = Math.floor(Math.abs(sx) / 2 + 0.5);
        const leftSide = sx < 0;
        const eu = leftSide ? 1 + sx / 16 : 1;
        const ev = leftSide ? 1 : 1 - sx / 16;
        const front = view.at(c.vx + (leftSide ? 0 : 1), c.vy + (leftSide ? 1 : 0));
        const edge = view.height(c, eu, ev);
        const next = front ? (leftSide ? view.height(front, eu, 0) : view.height(front, 0, ev)) : 0;
        const along = leftSide ? c.vx * 16 + Math.floor(eu * 16) : c.vy * 16 + Math.floor(ev * 16);
        // 뒤가 낮은 가장자리: 윗면의 첫 줄을 밝게 해 절벽 끝을 알린다.
        const behind = leftSide ? behindL : behindR;
        const bu = leftSide ? 0 : sx / 16;
        const bv = leftSide ? -sx / 16 : 0;
        const rim = !(behind?.deck && behind.deck * TERRACE === top) && view.height(c, bu, bv) - (behind ? (leftSide ? view.height(behind, 1, bv) : view.height(behind, bu, 1)) : 0) > 4;
        // 그 바로 위(절벽 너머 낮은 땅)는 조금 어둡게 눌러 높이 차가 보이게 한다. 바닥 그림에만 칠하고 세우는 그림에는 담지 않는다.
        if (rim) {
          const y0 = p.y + r0 - Math.round(view.height(c, bu, bv));
          for (let k = 1; k <= 4; k++) {
            const at = X0 + col + (y0 - k) * W;
            if (dst[at] >>> 24) dst[at] = pack(mul(unpack(dst[at]), k <= 2 ? 0.72 : 0.86));
          }
        }
        let last: number;
        if (flat) {
          for (let row = r0; row < TILE_H - r0; row++) {
            const s = src[X0 + col + (p.y + row) * W];
            const u = (sx / 16 + (row + 0.5) / 8) / 2;
            const v = ((row + 0.5) / 8 - sx / 16) / 2;
            let f = light * shadow(c, u, v);
            if (rim && row <= r0 + 1) f *= row === r0 ? 1.34 : 1.14;
            else if (edge - next > 4 && row === TILE_H - r0 - 1) f *= 1.14;
            put(col, p.y + row - top, mul(unpack(s), f));
          }
          last = TILE_H - r0 - top;
        } else {
          last = -Infinity;
          let before = 0;
          for (let s = r0 + 0.125; s < TILE_H - r0; s += 0.25) {
            const u = (sx / 16 + s / 8) / 2;
            const v = (s / 8 - sx / 16) / 2;
            const h = view.height(c, u, v);
            const y = Math.floor(s - h);
            if (last !== -Infinity && before - h > 1) {
              // 돌계단의 앞면
              for (let k = last; k < y; k++) {
                const stone = stairStone[Math.floor(hash2(X0 + col, k) * 2)];
                put(col, p.y + k, mul(k === last ? stone : mul(stone, k === y - 1 ? 0.8 : 0.9), leftSide || c.dy ? FACE_LEFT * 0.86 : FACE_RIGHT));
              }
            }
            if (y >= last || last === -Infinity || y < last - 1) {
              let rgb: number;
              if (c.stairs) {
                const step = Math.floor((c.dx ? (c.dx > 0 ? u : 1 - u) : c.dy > 0 ? v : 1 - v) * STAIR_STEPS);
                const cross = c.dx ? v : u;
                const joint = Math.abs(cross - (step % 2 ? 0.34 : 0.68)) < 0.035;
                rgb = joint ? 0x8f8777 : stairStone[Math.floor(hash2((X0 + col) >> 1, p.y + y) * stairStone.length)];
                if (snow) rgb = mix(rgb, FROST, hash2(X0 + col, p.y + y) > 0.75 ? 0.65 : 0.25);
              } else {
                const w = turnPoint(c.vx + u, c.vy + v, back, size);
                rgb = shader(w.x, w.y, X0 + col, p.y + y);
                if (snow && !deep) rgb = mix(rgb, FROST, FROST_ALPHA);
                rgb = mul(rgb, tilt);
                // 오르막 결: 네 줄의 옅은 턱(위는 어둡게, 바로 아래는 밝게)
                const climb = (c.dx ? (c.dx > 0 ? u : 1 - u) : c.dy > 0 ? v : 1 - v) * 4;
                const band = climb - Math.floor(climb);
                if (hash2(X0 + col, Math.floor(climb) + c.vx * 5 + c.vy * 11) > 0.22) rgb = mul(rgb, band < 0.24 ? 0.84 : band > 0.78 ? 1.08 : 1);
              }
              put(col, p.y + y, mul(rgb, light * shadow(c, u, v)));
            }
            last = y + 1;
            before = h;
          }
          if (last === -Infinity) last = TILE_H - r0 - Math.round(edge);
        }
        // 앞 변 아래로 드러난 절벽
        const bottom = TILE_H - r0 - Math.round(next);
        const start = Math.min(last, bottom);
        if (start >= bottom) continue;
        const f = leftSide ? FACE_LEFT : FACE_RIGHT;
        const side = leftSide ? 1 : 2;
        // 바위벽인 자리는 월드 칸으로 정해 이웃 칸과 이어진다.
        const w = turnPoint(c.vx + eu, c.vy + ev, back, size);
        const crag = cragAt(w.x, w.y) + (hash2(along >> 1, 23) - 0.5) * 0.06 > 0.54;
        for (let y = start; y < bottom; y++) {
          const z = TILE_H - r0 - y - 1;
          const up = bottom - 1 - y;
          put(col, p.y + y, c.water ? mul(fall(along, z, y - start, up), leftSide ? 1 : 0.88) : mul(face(faces[side - 1], along, z, y - start, up, side, snow, crag, deep, look), f));
        }
      }
      if (c.deck) paintDeck(c, put);
      if (late()) {
        yield;
        t0 = performance.now();
      }
    }
  }
  for (let y = 0; y < H; y += STRIP) {
    ctx.putImageData(image, 0, 0, 0, y, W, Math.min(STRIP, H - y));
    yield;
  }
  const out = document.createElement('canvas');
  out.width = sheet.width;
  out.height = sheet.height;
  // CPU 캔버스: GPU 캔버스는 텍스처로 올릴 때 다시 읽어 와 멈춘다(adventureField.ts CPU_CANVAS와 같음).
  out.getContext('2d', { willReadFrequently: true })!.putImageData(sheet, 0, 0);
  return { canvas: out, runs };
}
