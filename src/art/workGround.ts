import { Terrain, type GameMap } from '../game/map';
import type { WorkId } from '../game/maps';
import { builtCells, hillMap, isHillMap, type HillMap, type HillMapId } from '../game/hillMaps';
import { riftAt } from '../game/rifts';
import { Hill } from '../game/terrain';
import { SNOW } from '../game/season';
import { ORIGIN_X, ORIGIN_Y, turnPoint } from '../iso';
import { farmGround } from './farmLook';
import { fieldAt, fieldPatternSteps, isField, screenStep } from './fieldPattern';
import { cityGround, softCells } from './fieldCity';
import { streetGround } from './fieldStreet';
import { duneShade } from './duneSea';
import { hueField } from './hueField';
import { moonTurns } from './moonShade';
import { rugAt } from './rugs';
import { CLEAR, cutStamps, stampAt, Swatch, type BackdropSource, type Box } from './backdropFloor';
import { paintTileRows, worldRect } from './ground';
import { HILL_LOOKS, type LookPoint, type WaterPoint } from './hillLook';
import { TOWN_TONES } from './townPalette';
import { PARK_H, PARK_W, parkPattern } from './parkPattern';
import { clamp01, frac, hash2, shade, type Color } from './pixels';

/**
 * 작업장 바닥(2026-11-16 사용자 "작업장들도 디자인을 제대로", 그림과 꾸밈은 디자인 세션이 정함).
 * paintGround로 맵 가장자리 옆면과 물 타일을 먼저 그린 뒤, 윗면을 작업장마다 픽셀 단위로 다시 칠한다.
 * 잡음과 길까지의 거리는 칸을 잘게 나눈 격자에 미리 계산해 두고 픽셀마다 찾아 쓴다(처음 들어갈 때 한 번, 매 프레임 비용 없음).
 * 길·고랑·물가는 칠한 그림이라 밟고 지나갈 수 있고 블록도 놓을 수 있다. 막는 것은 workLayouts.ts의 소품뿐이다.
 */

type Point = readonly [number, number];
/** back: 보기를 월드로 되돌리는 회전 수(0~3). 화면 빛을 맞추는 무늬만 본다. */
export type Shader = (gx: number, gy: number, sx: number, sy: number, back?: number) => Color;

/** 물 타일 윗면은 땅보다 이만큼 낮다(tiles.png 물 타일이 4픽셀 아래에서 시작한다). */
const WATER_DROP = 4;

const mix = (a: Color, b: Color, t: number): Color => {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};

/** 부드러운 값 잡음(0~1) */
export function noise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const s = seed * 7919;
  const a = hash2(xi + s, yi);
  const b = hash2(xi + 1 + s, yi);
  const c = hash2(xi + s, yi + 1);
  const d = hash2(xi + 1 + s, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const pick = (list: readonly Color[], t: number) => list[Math.min(list.length - 1, Math.max(0, Math.floor(t * list.length)))];

/** 맵을 한 칸에 res×res로 나눈 격자에 미리 계산한 값 */
class Field {
  readonly data: Float32Array;
  private readonly n: number;

  constructor(
    size: number,
    private readonly res: number,
    fn: (gx: number, gy: number) => number,
    /** 값이 쓰이는 칸(정사각형이 아닌 맵): 1인 칸만 셈하고 나머지는 0으로 둔다. 없으면 모두 셈한다. */
    used?: Uint8Array,
    /** 칸 전체가 같은 값이면 그 값(셈하지 않고 채운다), 아니면 undefined */
    flat?: (x: number, y: number) => number | undefined,
  ) {
    this.n = size * res;
    this.data = new Float32Array(this.n * this.n);
    if (used || flat) {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (used && !used[x + y * size]) continue;
          const same = flat?.(x, y);
          if (same !== undefined) {
            if (same) for (let j = y * res; j < (y + 1) * res; j++) this.data.fill(same, j * this.n + x * res, j * this.n + (x + 1) * res);
            continue;
          }
          for (let j = y * res; j < (y + 1) * res; j++) for (let i = x * res; i < (x + 1) * res; i++) this.data[j * this.n + i] = fn((i + 0.5) / res, (j + 0.5) / res);
        }
      }
      return;
    }
    for (let j = 0; j < this.n; j++) {
      for (let i = 0; i < this.n; i++) this.data[j * this.n + i] = fn((i + 0.5) / res, (j + 0.5) / res);
    }
  }

  /** 맵 안 좌표만 받는다(칠하는 픽셀은 늘 맵 안이다). */
  at(gx: number, gy: number) {
    return this.data[((gy * this.res) | 0) * this.n + ((gx * this.res) | 0)];
  }
}

/** 재질 얼룩 가운데 칸 (x, y)에서 margin칸 안에 가장자리가 닿는 것 */
function spotsNear(spots: NonNullable<HillMap['soils']>, x: number, y: number, margin: number) {
  return spots.filter(([, cx, cy, r]) => Math.hypot(Math.max(x - cx, 0, cx - x - 1), Math.max(y - cy, 0, cy - y - 1)) < r + margin);
}

/** 꺾인 길까지의 거리(가운데 선)와 길을 따라 잰 위치를 한 칸에 8×8로 미리 계산한다. 먼 곳은 거리 99다. */
function pathFields(size: number, points: readonly Point[], reach: number) {
  const res = 8;
  const n = size * res;
  const dist = new Float32Array(n * n).fill(99);
  const along = new Float32Array(n * n);
  const segs: { ax: number; ay: number; dx: number; dy: number; len: number; start: number }[] = [];
  let start = 0;
  for (let k = 0; k + 1 < points.length; k++) {
    const [ax, ay] = points[k];
    const [bx, by] = points[k + 1];
    const len = Math.hypot(bx - ax, by - ay);
    segs.push({ ax, ay, dx: bx - ax, dy: by - ay, len, start });
    start += len;
  }
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - reach));
  const x1 = Math.min(size - 1, Math.floor(Math.max(...xs) + reach));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - reach));
  const y1 = Math.min(size - 1, Math.floor(Math.max(...ys) + reach));
  // 칸마다 reach 안에 드는 토막만 잰다(긴 길이 굽이치는 큰 맵에서 대부분의 칸은 길에서 멀다).
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const near = segs.filter(
        ({ ax, ay, dx, dy }) =>
          Math.min(ax, ax + dx) - reach < x + 1 && Math.max(ax, ax + dx) + reach > x && Math.min(ay, ay + dy) - reach < y + 1 && Math.max(ay, ay + dy) + reach > y,
      );
      if (!near.length) continue;
      for (let j = y * res; j < (y + 1) * res; j++) {
        const gy = (j + 0.5) / res;
        for (let i = x * res; i < (x + 1) * res; i++) {
          const gx = (i + 0.5) / res;
          let best = reach;
          let at = 0;
          for (const sg of near) {
            const t = Math.max(0, Math.min(1, ((gx - sg.ax) * sg.dx + (gy - sg.ay) * sg.dy) / (sg.len * sg.len)));
            const ex = gx - sg.ax - t * sg.dx;
            const ey = gy - sg.ay - t * sg.dy;
            const d = Math.sqrt(ex * ex + ey * ey);
            if (d < best) {
              best = d;
              at = sg.start + t * sg.len;
            }
          }
          if (best < reach) {
            dist[j * n + i] = best;
            along[j * n + i] = at;
          }
        }
      }
    }
  }
  const index = (gx: number, gy: number) => ((gy * res) | 0) * n + ((gx * res) | 0);
  return { dist, d: { at: (gx: number, gy: number) => dist[index(gx, gy)] }, a: { at: (gx: number, gy: number) => along[index(gx, gy)] } };
}

const FLOWERS = [0xffffff, 0xffd84d, 0xff9ad0, 0xb79cff];

// ───────────────────────────── 채석장 ─────────────────────────────
const GRAVEL = [0x8c877d, 0x969186, 0xa09b90];
const BEDROCK = [0x9da1a4, 0xa7abae, 0xb1b4b6];
/** 돌을 실어 나르는 길: 도착 칸 옆에서 건물을 돌아 뒤쪽 바위 벽까지 굽이친다. 길 위쪽에는 수레 레일이 깔렸다. */
export const QUARRY_ROAD: readonly Point[] = [
  [43.5, 43],
  [43.5, 35],
  [37, 29.5],
  [30.5, 27],
  [25, 19.5],
  [21.5, 11],
  [14, 6.5],
  [6, 4],
];
const QUARRY_RAIL_FROM = 16;

function quarry(size: number): Shader {
  const road = pathFields(size, QUARRY_ROAD, 1.6);
  const rock = new Field(size, 4, (x, y) => noise(x / 5, y / 5, 1));
  const gravel = new Field(size, 4, (x, y) => noise(x / 2.5, y / 2.5, 2));
  const slab = new Field(size, 4, (x, y) => noise(x / 1.5, y / 1.5, 4));
  const crack = new Field(size, 4, (x, y) => noise(x / 2, y / 2, 7) * 2);
  return (gx, gy, sx, sy) => {
    const d = road.d.at(gx, gy);
    if (d < 0.95) {
      const along = road.a.at(gx, gy);
      if (along > QUARRY_RAIL_FROM && d < 0.48) {
        if (Math.abs(d - 0.24) < 0.05) return sx & 1 ? 0x9aa0a8 : 0x5b5f66;
        if (frac(along * 2.2) < 0.22) return (sx + sy) % 3 === 0 ? 0x5a3e28 : 0x6a4a30;
        return hash2(sx, sy) > 0.6 ? 0x6e6a62 : 0x7e796f;
      }
      if (d > 0.82) return 0x7e786c;
      if (Math.abs(d - 0.42) < 0.07) return 0xa59b86;
      return hash2(sx >> 1, sy) > 0.93 ? 0xc6bca4 : 0xb6ac96;
    }
    const n = rock.at(gx, gy);
    if (n > 0.64) {
      // 깎아 낸 암반 판: 뒤쪽 테는 밝고 앞쪽 테는 어두워 조금 솟아 보인다.
      if (n < 0.675) return rock.at(gx - 0.3, gy - 0.3) > n ? 0x6a6e72 : 0xc4c8ca;
      if (frac(gx * 0.8 + gy * 0.3 + crack.at(gx, gy)) < 0.022) return 0x6e7276;
      if (n > 0.72 && frac(gx * 2) < 0.07 && Math.abs(frac(gy * 1.5) - 0.5) < 0.06) return 0x55595d;
      return hash2(sx, sy) > 0.96 ? 0xc4c7c9 : pick(BEDROCK, slab.at(gx, gy));
    }
    let c = pick(GRAVEL, gravel.at(gx, gy));
    const h = hash2(sx, sy);
    if (h > 0.95) c = 0xbdb8ab;
    else if (h < 0.035) c = 0x6c6860;
    else if (hash2(sx >> 1, sy + 3) > 0.975) c = 0xd2ccbe;
    // 길가에 날린 먼지
    if (d < 1.6) c = mix(c, 0xc9bfa8, (1.6 - d) * 0.4);
    return c;
  };
}

// ───────────────────────────── 벌목장 ─────────────────────────────
const SOIL = [0x523d2a, 0x5c4530, 0x664d36];
const MOSS = [0x4a7236, 0x557f3e, 0x618c46];
const LEAVES = [0xc8742e, 0xd8a03a, 0x9a3a22, 0x8a8a34];
/** 숲으로 들어가는 오솔길 */
export const LOGGING_TRAIL: readonly Point[] = [
  [42.5, 43],
  [42.8, 34],
  [35, 27.5],
  [28, 22.5],
  [21.5, 14],
  [12, 8.5],
  [4, 3],
];
/** 톱밥이 날린 마당(건물과 통나무 더미 둘레) */
const SAWDUST = { x: 35.5, y: 40.5, r: 5.5 };

function logging(size: number): Shader {
  const trail = pathFields(size, LOGGING_TRAIL, 1);
  const moss = new Field(size, 4, (x, y) => noise(x / 4, y / 4, 3));
  const mossTone = new Field(size, 4, (x, y) => noise(x, y, 8));
  const soil = new Field(size, 4, (x, y) => noise(x / 2, y / 2, 5));
  return (gx, gy, sx, sy) => {
    const d = trail.d.at(gx, gy);
    if (d < 0.85) {
      if (d > 0.72) return 0x46331f;
      if (frac(trail.a.at(gx, gy) * 0.7) < 0.04 && d < 0.6) return 0x5a3e26;
      return hash2(sx >> 1, sy) > 0.92 ? 0x9a7c58 : 0x8a6c4c;
    }
    let c: Color;
    if (moss.at(gx, gy) > 0.64) {
      c = hash2(sx, sy) > 0.9 ? 0x7aa652 : pick(MOSS, mossTone.at(gx, gy));
    } else {
      c = pick(SOIL, soil.at(gx, gy));
      const h = hash2(sx, sy);
      if (h > 0.955) c = LEAVES[(hash2(sy, sx) * LEAVES.length) | 0];
      else if (h < 0.03) c = 0x3a2a1c;
    }
    const dx = gx - SAWDUST.x;
    const dy = gy - SAWDUST.y;
    const dust = 1 - Math.sqrt(dx * dx + dy * dy) / SAWDUST.r;
    if (dust > 0 && hash2(sx + 7, sy) < dust * 0.55) c = hash2(sx, sy + 9) > 0.5 ? 0xd8b98a : 0xc4a070;
    return c;
  };
}

// ───────────────────────────── 채집장 ─────────────────────────────
const MEADOW = [0x6ea440, 0x78ae48, 0x82b850];
export const GATHER_PATHS: readonly (readonly Point[])[] = [
  [
    [42.5, 43],
    [42.5, 30],
    [30, 22.5],
    [17, 16.5],
    [4, 9],
  ],
  [
    [30, 22.5],
    [33, 12],
    [38.5, 3.5],
  ],
];
/** 고랑 낸 밭: [x0, y0, x1, y1] (자원 칸 사이 빈 땅) */
export const FURROWS: readonly (readonly [number, number, number, number])[] = [
  [6, 26, 13, 31],
  [20, 32, 27, 36],
  [32, 15, 37, 20],
];

function gathering(size: number): Shader {
  // 두 길의 거리를 하나로 합치고, 밭 자리는 칸 단위 표로 미리 만든다.
  const [first, ...rest] = GATHER_PATHS.map((p) => pathFields(size, p, 0.95));
  for (const p of rest) for (let i = 0; i < first.dist.length; i++) first.dist[i] = Math.min(first.dist[i], p.dist[i]);
  const furrow = new Uint8Array(size * size);
  for (const [x0, y0, x1, y1] of FURROWS) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) furrow[x + y * size] = 1;
  const meadow = new Field(size, 4, (x, y) => noise(x / 3, y / 3, 11));
  const clover = new Field(size, 4, (x, y) => noise(x / 2, y / 2, 12));
  return (gx, gy, sx, sy) => {
    const d = first.d.at(gx, gy);
    if (d < 0.8) {
      if (d > 0.68) return hash2(sx, sy) > 0.5 ? 0x5f9a3c : 0x8a6c48;
      if (Math.abs(d - 0.3) < 0.06) return 0x86643e;
      return hash2(sx >> 1, sy) > 0.94 ? 0xb89a6a : 0xa58658;
    }
    if (furrow[(gx | 0) + (gy | 0) * size]) {
      const ridge = frac(gy * 2.5) < 0.5;
      if (ridge && (sx & 3) === 0 && hash2(sx, (gy * 2.5) | 0) > 0.55) return 0x7cc24f;
      return ridge ? 0x7a5638 : 0x5e4028;
    }
    let c = clover.at(gx, gy) > 0.7 ? 0x5f9a3c : pick(MEADOW, meadow.at(gx, gy));
    const h = hash2(sx, sy);
    if (h > 0.985) return FLOWERS[(hash2(sy, sx) * FLOWERS.length) | 0];
    if (h < 0.06) c = 0x5a8c36;
    return c;
  };
}

// ───────────────────────────── 낚시터 ─────────────────────────────
/** map.ts의 연못(가운데 23, 반지름 13, 칸 가운데 기준)에 맞춘 원 */
const POND = { x: 23.5, y: 23.5, r: 13.5 };
const SHORE_GRASS = [0x66a442, 0x70ae4a, 0x7ab852];
export const FISHING_PATH: readonly Point[] = [
  [42.5, 43],
  [43, 35.5],
  [38, 31.5],
  [34.6, 30.5],
];
/** 연잎 자리(칸 좌표, 연못 물 위) */
const LILIES: readonly Point[] = [
  [14.5, 17],
  [16, 31.5],
  [30.5, 13.5],
  [33, 28],
  [21, 12],
  [12.5, 25],
];
export const DEEP = 0x1f4e7a;
export const MID = 0x3a7fae;
export const SHALLOW = 0x68b2cc;

function fishing(size: number): { ground: Shader; water: Shader } {
  const path = pathFields(size, FISHING_PATH, 0.95);
  const grass = new Field(size, 4, (x, y) => noise(x / 3, y / 3, 21));
  const swirl = new Field(size, 4, (x, y) => noise(x / 3, y / 3, 31) * 1.2);
  const ground: Shader = (gx, gy, sx, sy) => {
    const d = path.d.at(gx, gy);
    if (d < 0.8) {
      if (d > 0.68) return 0x8a6c48;
      return hash2(sx >> 1, sy) > 0.93 ? 0xc8b48a : 0xb59e74;
    }
    const ex = gx - POND.x;
    const ey = gy - POND.y;
    const edge = Math.sqrt(ex * ex + ey * ey) - POND.r;
    if (edge < 1.6) {
      const h = hash2(sx, sy);
      if (h > 0.93) return h > 0.97 ? 0x8a8a84 : 0xa8a49a;
      if (edge < 0.7) return 0xb5a27a;
      if (edge > 1.3 && hash2(sx >> 1, sy) > 0.5) return 0x8ab05a;
      return 0xd2c196;
    }
    const h = hash2(sx, sy);
    if (h > 0.988) return FLOWERS[(hash2(sy, sx) * FLOWERS.length) | 0];
    return h < 0.06 ? 0x5a8c36 : pick(SHORE_GRASS, grass.at(gx, gy));
  };
  const water: Shader = (gx, gy, sx, sy) => {
    const ex = gx - POND.x;
    const ey = gy - POND.y;
    const r = Math.sqrt(ex * ex + ey * ey);
    const depth = Math.max(0, Math.min(1, (POND.r - r) / 6));
    // 물가 갈대
    if (POND.r - r < 0.9 && hash2(sx >> 1, 77) > 0.55 && (sy + (sx >> 1)) % 5 < 3) return hash2(sx, 3) > 0.5 ? 0x3f6a2a : 0x6a7a34;
    for (const [lx, ly] of LILIES) {
      const ldx = (gx - lx) * 1.2;
      const ldy = gy - ly;
      const d = Math.sqrt(ldx * ldx + ldy * ldy);
      if (d < 0.42) {
        if (d < 0.1 && (lx * 3) % 2 < 1) return 0xff9ad0;
        if (Math.abs(Math.atan2(ldy, ldx) - 0.6) >= 0.35) return d > 0.34 ? 0x3f7a30 : 0x5aa040;
      }
    }
    let c = depth < 0.5 ? mix(SHALLOW, MID, depth * 2) : mix(MID, DEEP, (depth - 0.5) * 2);
    // 물결은 성기게, 바람 부는 쪽(뒤쪽)만
    if (gx + gy < 44 && frac(r * 0.9 + swirl.at(gx, gy)) < 0.03) c = mix(c, 0xd8f0ff, 0.3);
    if ((sx * 7 + sy * 13) % 151 === 0) c = 0xe8f6ff;
    return c;
  };
  return { ground, water };
}

// ───── 낚시터 바닥을 배경 그림 그림체로(2026-12-03 사용자 "배경과 현재 타일이 … 그림체가 달라서 어색하다", "바닥을 배경에 맞춤", PM 전달) ─────
// 낚시터 맵 바깥 풍경 그림(mapBackdrop.ts)을 읽은 뒤 바닥을 한 번 더 굽는다(GameScene backdropFloor).
// - 풀밭은 칠하지 않는다(CLEAR): 맵 아래에 깔린 배경 그림의 가운데 풀밭이 그대로 비친다. 맵 마름모가 그림 풀밭과 거의 겹치게 놓여 있어서
//   맵 테두리에서 바닥과 배경이 끊기지 않고, 같은 무늬가 되풀이되지도 않는다. 맵 안에 들던 그림 속 물가(위 귀퉁이)와 바위는
//   그림 파일(public/sprites/work/bg/fishing.webp)을 만들 때 풀밭으로 덮어 두었다(본 저장소 art-source/work-bg/convert.py).
// - 흙길·물가 모래는 그림 왼쪽 아래 오솔길, 연못 물은 그림 위쪽 호수, 연잎은 그림 속 연잎을 그대로 가져다 칠한다(backdropFloor.ts). 바닥 픽셀은 배경 그림 픽셀과
//   같은 격자(배경 배율로 놓음)라 원본 픽셀을 그대로 쓰고, 배경과 같은 거르기로 키운다(mapBackdrop.ts setBackdropFilter, GameScene applyBackdropFilter).
// - 연못 모양·칸, 길 경로, 연잎 자리는 예전 바닥(fishing)과 같다.

/**
 * 배경 그림 안에서 무늬를 가져올 자리. 1672×941 그림(휴대폰용 public/sprites/work/bg/fishing.webp) 기준 픽셀이고,
 * 큰 그림(PC용 fishing-4k.webp, 3840×2160, 같은 그림을 키운 것이라 자리가 같음)은 그림 크기에 맞춰 늘려 읽는다(artScale).
 */
const FISHING_ART_SIZE = { width: 1672, height: 941 };
const FISHING_ART: { water: readonly Box[]; dirt: readonly Box[]; lilies: readonly Box[] } = {
  // 위쪽 호수의 탁 트인 물(연잎·갈대는 keep으로 뺌)
  water: [[600, 0, 990, 112]],
  // 왼쪽 아래 오솔길(풀·바위는 keep으로 뺌)
  dirt: [[300, 770, 760, 941]],
  // 연잎 넷
  lilies: [
    [1001, 70, 1034, 85],
    [1032, 81, 1067, 98],
    [1546, 356, 1589, 374],
    [1596, 369, 1640, 390],
  ],
};
/** 물: 파란 픽셀과 물비늘(흰 점) */
const isLakeWater = (r: number, g: number, b: number) => (b > r + 15 && b > g - 6) || (r > 170 && g > 190 && b > 190);
/** 흙: 붉은빛이 도는 누런 픽셀 */
const isPathDirt = (r: number, g: number, b: number) => r > g + 6 && r > b + 30 && r > 110;
/** 연잎: 초록이 파랑보다 진한 픽셀 */
const isLeaf = (_r: number, g: number, b: number) => g >= b - 4;
const SAND_TINT = 0xe6d29c;
const WET_SAND = 0x6b5a3c;
const DIRT_RIM = 0x6e5434;
/**
 * 맵 위 귀퉁이에서 맵 밖이 그림 속 호수인 테두리: gy = 0 변은 gx 0~top, gx = 0 변은 gy 0~left 칸.
 * 여기에 물가 모래를 얇게 깔아 풀밭이 호수에 곧게 잘려 보이지 않게 한다(배경 그림 위치가 바뀌면 다시 잰다).
 */
const FISHING_LAKE_EDGE = { top: 6.3, left: 6.8 };
/** 얕은 물에 비치는 모래 빛(물가 쪽 물에 섞음) */
const SHALLOW_TINT = 0x8fc4c8;
/** 배경 그림을 읽기 전 바닥 단색(그림 무늬 평균에 가깝게) */
const PLACEHOLDER = { water: 0x2f6b8a, bank: 0x7a6a48, sand: 0xd9c38c, dirt: 0xc9a467 };

/**
 * 기준 크기(base)로 적은 그림 자리를 실제 그림 크기에 맞춘 것과, 가로 배율 k(무늬 조각 크기·흔들림을 늘릴 때).
 * pad는 넓은 그림(2026-12-07, 둘레를 이어 그린 그림) 안에서 원래 그림이 놓인 자리(픽셀)다. 원래 그림이면 0.
 */
function artScale(source: BackdropSource, base: { width: number; height: number }, pad: { x: number; y: number }) {
  const kx = (source.width - pad.x * 2) / base.width;
  const ky = (source.height - pad.y * 2) / base.height;
  const box = ([x0, y0, x1, y1]: Box): Box => [Math.round(x0 * kx) + pad.x, Math.round(y0 * ky) + pad.y, Math.round(x1 * kx) + pad.x, Math.round(y1 * ky) + pad.y];
  return { k: kx, boxes: (list: readonly Box[]) => list.map(box) };
}

/** 칸마다 이웃 여덟 칸 가운데 조건에 맞는 칸을 비트로(왼 1, 오른 2, 위 4, 아래 8, 왼위 16, 오른위 32, 왼아래 64, 오른아래 128) */
function neighborMask(size: number, match: (x: number, y: number) => boolean) {
  const mask = new Uint8Array(size * size);
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && match(x, y);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      mask[x + y * size] =
        (at(x - 1, y) ? 1 : 0) |
        (at(x + 1, y) ? 2 : 0) |
        (at(x, y - 1) ? 4 : 0) |
        (at(x, y + 1) ? 8 : 0) |
        (at(x - 1, y - 1) ? 16 : 0) |
        (at(x + 1, y - 1) ? 32 : 0) |
        (at(x - 1, y + 1) ? 64 : 0) |
        (at(x + 1, y + 1) ? 128 : 0);
    }
  }
  return mask;
}

/** 칸 안 자리 (fx, fy)에서 mask가 가리키는 이웃 칸까지 거리(칸, 이웃이 없으면 9) */
function edgeDistance(m: number, fx: number, fy: number) {
  if (!m) return 9;
  let d = 9;
  if (m & 1) d = fx;
  if (m & 2) d = Math.min(d, 1 - fx);
  if (m & 4) d = Math.min(d, fy);
  if (m & 8) d = Math.min(d, 1 - fy);
  if (m & 16) d = Math.min(d, Math.hypot(fx, fy));
  if (m & 32) d = Math.min(d, Math.hypot(1 - fx, fy));
  if (m & 64) d = Math.min(d, Math.hypot(fx, 1 - fy));
  if (m & 128) d = Math.min(d, Math.hypot(1 - fx, 1 - fy));
  return d;
}

/**
 * 무늬를 떼어 셰이더를 만든다. 한 프레임이 길어지지 않게 무늬 하나마다 쉰다(yield, BackdropFloorJob).
 * 바닥 픽셀 격자(frame)가 배경 그림 픽셀과 같으므로 무늬는 원본 픽셀을 그대로(배율 1) 읽는다.
 * 조각 크기·흔들림·물빛 고르기 반지름은 1672 그림 기준 값을 그림 크기(art.k)만큼 늘린다: 큰 그림에서도 월드에서 보이는 무늬 크기가 같다.
 *
 * 돌린 방향(2026-12-07, 배경 B를 고침): 셰이더는 방향마다 만든다(돌려주는 함수에 방향 r). 무늬는 화면 픽셀(sx, sy)로 읽어 늘 똑바로 서고,
 * 연못·흙길·연잎은 맵과 함께 돈다. 위 귀퉁이 호숫가 모래는 배경 그림 속 호수에 붙은 것이라 돌리지 않고 화면 자리 그대로 둔다(보기 좌표로 고름).
 * 풀밭은 어느 방향에서나 투명해 돌지 않는 배경 그림이 그대로 비친다.
 */
function* fishingOverBackdrop(
  map: GameMap,
  source: BackdropSource,
  frame: FloorFrame,
  pad: { x: number; y: number },
): Generator<void, (r: number) => FloorShaders, void> {
  const { size, terrain } = map;
  const art = artScale(source, FISHING_ART_SIZE, pad);
  const k = art.k;
  // 물은 큰 밝고 어두운 덩어리를 지우고(flatten) 조각 네 벌을 겹쳐 섞는다(blend). 대신 아래 swell로 부드러운 물빛 차이를 새로 준다.
  const water = yield* Swatch.build(source, { boxes: art.boxes(FISHING_ART.water), keep: isLakeWater, patch: Math.round(48 * k), wobble: 0, flatten: Math.round(16 * k), blend: true }, 1, 1);
  const dirt = yield* Swatch.build(source, { boxes: art.boxes(FISHING_ART.dirt), keep: isPathDirt, patch: Math.round(12 * k), wobble: 3 * k, allow: 0.04 }, 1, 2);
  const lilies = cutStamps(source, art.boxes(FISHING_ART.lilies), isLeaf);
  yield;
  // 연잎은 물 높이(WATER_DROP 아래)에 놓는다. 자리는 방향 r 보기의 바닥 픽셀 좌표다(그림은 늘 똑바로).
  const liliesFor = (r: number) =>
    LILIES.map(([lx, ly], i) => {
      const stamp = lilies[i % lilies.length];
      const v = r ? turnPoint(lx, ly, r, size) : { x: lx, y: ly };
      const x = (ORIGIN_X + (v.x - v.y) * 16 - frame.left) / frame.scale;
      const y = (ORIGIN_Y + (v.x + v.y) * 8 + WATER_DROP - frame.top) / frame.scale;
      return { x, y, stamp, hw: stamp.w / 2 + 1, hh: stamp.h / 2 + 1 };
    });
  const isWater = (x: number, y: number) => terrain[x + y * size] === Terrain.Water;
  const waterNear = neighborMask(size, isWater);
  const groundNear = neighborMask(size, (x, y) => !isWater(x, y));
  yield;
  const path = pathFields(size, FISHING_PATH, 1.2);
  yield;
  const rag = new Field(size, 4, (x, y) => noise(x * 1.7, y * 1.7, 41));
  yield;
  const shoreRag = new Field(size, 4, (x, y) => noise(x / 1.4, y / 1.4, 43));
  yield;
  const swell = new Field(size, 4, (x, y) => noise(x / 4.5, y / 4.5, 47));
  yield;
  // 모래는 흙 무늬의 다른 자리(흙길과 같은 무늬가 나란히 보이지 않게 비켜 읽음)
  const sandDx = Math.round(397 * k);
  const sandDy = Math.round(211 * k);
  const sand = (sx: number, sy: number) => mix(dirt.at(sx + sandDx, sy + sandDy), SAND_TINT, 0.3);

  // 흙길·물가에서 이만큼 먼 땅은 바로 투명(대부분의 풀밭 픽셀이 여기서 끝나 굽기가 빠르다)
  const far2 = (POND.r + 1.3) ** 2;
  /**
   * 위 귀퉁이 호숫가 모래: 보기 좌표(vx, vy, 회전 0 맵 좌표와 같은 화면 자리)로 고른다. 테두리까지 거리(칸)는 호수가 끝나는 쪽으로 갈수록 빨리 늘어
   * 띠가 가늘어지며 끝난다. 모래가 아니면 CLEAR.
   */
  const lakeSand = (vx: number, vy: number, sx: number, sy: number, grain: number): Color => {
    if (vx + vy > FISHING_LAKE_EDGE.left + 2) return CLEAR;
    const lake = Math.min(vx + Math.max(0, vy - FISHING_LAKE_EDGE.left) * 2, vy + Math.max(0, vx - FISHING_LAKE_EDGE.top) * 2);
    if (lake < 0.7 + (shoreRag.at(vx, vy) - 0.5) * 0.9 + (rag.at(vx, vy) - 0.5) * 0.3 + grain * 0.12) {
      const c = sand(sx, sy);
      return lake < 0.3 ? mix(c, WET_SAND, (0.3 - lake) * 1.4) : c;
    }
    return CLEAR;
  };
  const groundFor = (r: number): Shader => {
    // 화면 픽셀 → 보기 좌표(바닥 높이). 회전 0이면 맵 좌표와 같다.
    const view = (sx: number, sy: number) => {
      const u = (frame.left + (sx + 0.5) * frame.scale - ORIGIN_X) / 16;
      const v = (frame.top + (sy + 0.5) * frame.scale - ORIGIN_Y) / 8;
      return [(u + v) / 2, (v - u) / 2] as const;
    };
    const lakeAt = (gx: number, gy: number, sx: number, sy: number, grain: number) => {
      if (!r) return lakeSand(gx, gy, sx, sy, grain);
      const [vx, vy] = view(sx, sy);
      return lakeSand(vx, vy, sx, sy, grain);
    };
    return (gx, gy, sx, sy) => {
      const d = path.d.at(gx, gy);
      const cx = gx | 0;
      const cy = gy | 0;
      const near = waterNear[cx + cy * size];
      const ex = gx - POND.x;
      const ey = gy - POND.y;
      if (d > 1.1 && !near && ex * ex + ey * ey > far2) return lakeAt(gx, gy, sx, sy, hash2(sx, sy) - 0.5);
      return paintGroundAt(gx, gy, sx, sy, d, cx, cy, near, ex, ey, lakeAt);
    };
  };
  const paintGroundAt = (
    gx: number,
    gy: number,
    sx: number,
    sy: number,
    d: number,
    cx: number,
    cy: number,
    near: number,
    ex: number,
    ey: number,
    lakeAt: (gx: number, gy: number, sx: number, sy: number, grain: number) => Color,
  ): Color => {
    const grain = hash2(sx, sy) - 0.5;
    // 흙길: 가장자리를 들쭉날쭉하게 끊고, 가장자리 띠는 조금 어둡게(그림 오솔길처럼)
    const edge = 0.7 + (rag.at(gx, gy) - 0.5) * 0.32 + grain * 0.1;
    if (d < edge) {
      const c = dirt.at(sx, sy);
      return d > edge - 0.12 ? mix(c, DIRT_RIM, 0.22) : c;
    }
    // 연못 둘레 모래: 물 칸 바로 옆은 늘 모래, 바깥쪽 끝은 원을 따라 들쭉날쭉
    const stair = edgeDistance(near, gx - cx, gy - cy);
    const ring = Math.sqrt(ex * ex + ey * ey) - POND.r;
    const reach = 0.7 + (shoreRag.at(gx, gy) - 0.5) * 0.9 + grain * 0.12;
    if (stair < 0.3 + grain * 0.1 || ring < reach) {
      // 물에 가까운(원 안쪽으로 파고든) 모래는 젖어 조금 어둡다.
      const wet = clamp01(0.3 - ring) * 0.7;
      const c = sand(sx, sy);
      return wet > 0 ? mix(c, WET_SAND, wet) : c;
    }
    return lakeAt(gx, gy, sx, sy, grain);
  };

  const waterFor = (lilyAt: ReturnType<typeof liliesFor>): Shader => (gx, gy, sx, sy) => {
    for (const l of lilyAt) {
      if (Math.abs(sx - l.x) < l.hw && Math.abs(sy - l.y) < l.hh) {
        const c = stampAt(l.stamp, 1, l.x, l.y, sx, sy);
        if (c >= 0) return c;
      }
    }
    const grain = hash2(sx, sy) - 0.5;
    const cx = gx | 0;
    const cy = gy | 0;
    const stair = edgeDistance(groundNear[cx + cy * size], gx - cx, gy - cy);
    const ex = gx - POND.x;
    const ey = gy - POND.y;
    const circle = POND.r - Math.sqrt(ex * ex + ey * ey);
    // 칸 계단이 원 밖으로 튀어나온 물 칸 귀퉁이는 젖은 모래로 칠해 물가를 둥글게 한다(물 칸 가운데는 늘 원 안 0.5칸 넘게 들어가 물로 보임).
    if (circle < 0.3 + grain * 0.15) return mix(sand(sx, sy), WET_SAND, 0.35);
    // 물가까지 거리(칸): 원으로 잰 값을 주로 쓴다(칸 계단보다 둥근 물가). 칸 경계 바로 옆은 늘 얕다.
    const inward = Math.min(circle, stair + 0.3) + grain * 0.15;
    // 부드러운 물빛 차이와, 깊은 가운데는 조금 어둡게
    let c = shade(water.at(sx, sy), 0.94 + swell.at(gx, gy) * 0.12 - clamp01((inward - 2.5) / 5) * 0.08);
    // 물가는 얕아서 모래가 비친다(그림 호숫가처럼).
    const shallow = clamp01(1 - inward / 2.6);
    if (shallow > 0) c = mix(c, mix(sand(sx, sy), SHALLOW_TINT, 0.35), shallow * shallow * 0.85);
    // 물이 모래에 닿는 곳은 젖은 모래 빛으로 이어 칸 경계를 흐린다.
    if (stair < 0.18) c = mix(c, mix(sand(sx, sy), WET_SAND, 0.35), (0.18 - stair) * 3.5);
    return c;
  };

  // 물이 땅보다 낮아 연못 뒤쪽에 드러나는 땅 옆면: 젖은 모래(돌린 보기로 구우면 그 보기의 뒤쪽에 생김)
  const bank: Shader = (_gx, _gy, sx, sy) => mix(sand(sx, sy), WET_SAND, 0.3);
  const made = new Map<number, FloorShaders>();
  return (r: number) => {
    let shaders = made.get(r);
    if (!shaders) {
      shaders = { ground: groundFor(r), water: waterFor(liliesFor(r)), bank };
      made.set(r, shaders);
    }
    return shaders;
  };
}

/** 낚시터 바닥을 배경 그림 무늬로 굽기 전(그림을 읽는 동안): 물 칸, 물가 모래 칸, 흙길 칸을 칸 모양 단색으로 */
function fishingPlaceholder(map: GameMap, ctx: CanvasRenderingContext2D) {
  const { size, terrain } = map;
  const left = worldRect(size).left;
  const cell = (x: number, y: number, color: number, drop: number) => {
    const p = (gx: number, gy: number) => [ORIGIN_X + (gx - gy) * 16 - left, ORIGIN_Y + (gx + gy) * 8 + drop] as const;
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.beginPath();
    ctx.moveTo(...p(x, y));
    ctx.lineTo(...p(x + 1, y));
    ctx.lineTo(...p(x + 1, y + 1));
    ctx.lineTo(...p(x, y + 1));
    ctx.closePath();
    ctx.fill();
  };
  const isWater = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && terrain[x + y * size] === Terrain.Water;
  // 둑(물 칸을 땅 높이에) → 물(WATER_DROP 아래) → 물가 모래와 흙길(땅 높이)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (isWater(x, y)) cell(x, y, PLACEHOLDER.bank, 0);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (isWater(x, y)) cell(x, y, PLACEHOLDER.water, WATER_DROP);
  const path = FISHING_PATH;
  const nearPath = (x: number, y: number) => {
    for (let k = 0; k + 1 < path.length; k++) {
      const [ax, ay] = path[k];
      const [bx, by] = path[k + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < 0.75) return true;
    }
    return false;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (isWater(x, y)) continue;
      if (nearPath(x + 0.5, y + 0.5)) cell(x, y, PLACEHOLDER.dirt, 0);
      else if (isWater(x - 1, y) || isWater(x + 1, y) || isWater(x, y - 1) || isWater(x, y + 1)) cell(x, y, PLACEHOLDER.sand, 0);
    }
  }
}

// ───────── 농장(2026-11-16 사용자 "농장도 꾸며졌으면 좋겠다", 디자인 세션 farm-decor.md 2-1) ─────────
// 2026-12-24 농장 다시 디자인: 바닥 무늬는 farmLook.ts farmGround가 칠한다(구획마다 다른 풀과 둑, 돌길·흙길·풀길, 앞쪽 띠의 마당과 두둑, 크리스마스의 눈).

// ───────── 높낮이가 있는 맵(2026-12-19 언덕 1단계, hillMaps.ts) ─────────
// 맵 자료만 보고 칠한다: 흙길, 재질 얼룩(낙엽·흙·돌바닥·마른 풀), 물가와 절벽 밑의 자갈, 개울. 풀은 낮은 골짜기가 푸르고 높은 단일수록 마른 풀이 많다
// (크리스마스에는 높을수록 눈이 덮인다). 재질은 공원 바닥 타일 무늬(parkPattern.ts)다. 절벽·비탈·계단은 이 그림을 다 칠한 뒤 terrainArt.ts가 얹는다.
/** 눈이 깊은 맵(hillMaps.ts deepSnow): 눈골의 그늘부터 볕 받은 눈마루까지, 밟혀 다져진 눈길, 언 물 */
const DRIFT = [0xbfcde0, 0xccd8e7, 0xd7e1ed, 0xe1e9f3, 0xebf2f8];
const TRODDEN = [0xb3b8c3, 0xbcc1cb, 0xabb0bc];
const CRAG_STONES = [0xa7a6a8, 0x93939a, 0xb9b9bc];
const ICE = [0x86b4d3, 0x97c2dc, 0xa9cfe4, 0xbcdcec];
export const HILL_MEADOW = [0x68a03e, 0x72aa46, 0x7cb44e];
export const PEBBLES = [0xa8a196, 0x8f887c, 0xc0b9ab];
/** 큰길 판석(HillMap.roads) */
const ROAD_STONES = [0xb7b1a0, 0xa8a293, 0xc3bdab, 0x9c988c];
const ROAD_WORN = 0xd6d0bd;
const ROAD_JOINT = 0x857f6e;
/** 광장 판석 한 겹의 너비와 가운데 큰 돌의 반지름(칸) */
const PLAZA_RING = 0.62;
const PLAZA_HUB = 0.8;
/** 모래와 자갈: 들판 바닥 타일(room/room-tiles-field.png)의 모래빛 흙·자갈 섞인 흙과 같은 색 */
const SAND = [0xeedfb4, 0xd2bb86, 0xe0cd9c, 0xeedfb4, 0xd2bb86, 0xe0cd9c, 0xeedfb4];
const SAND_STONES = [0xbab3a3, 0xbda170, 0xa39c8d];

/** 점에서 칸 조건에 맞는 가장 가까운 칸까지의 거리(칸). reach보다 멀면 reach */
function cellDistance(size: number, res: number, reach: number, match: (x: number, y: number) => boolean, used?: Uint8Array) {
  const hit = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (match(x, y)) hit[x + y * size] = 1;
  const span = Math.ceil(reach);
  const near = (cx: number, cy: number) => {
    const found: number[] = [];
    for (let y = Math.max(0, cy - span); y <= Math.min(size - 1, cy + span); y++) {
      for (let x = Math.max(0, cx - span); x <= Math.min(size - 1, cx + span); x++) if (hit[x + y * size]) found.push(x, y);
    }
    return found;
  };
  const cells: number[][] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) cells.push(used && !used[x + y * size] ? [] : near(x, y));
  return new Field(size, res, (gx, gy) => {
    let best = reach;
    const found = cells[Math.floor(gx) + Math.floor(gy) * size];
    for (let i = 0; i < found.length; i += 2) {
      const dx = Math.max(found[i] - gx, 0, gx - found[i] - 1);
      const dy = Math.max(found[i + 1] - gy, 0, gy - found[i + 1] - 1);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < best) best = d;
    }
    return best;
  }, used, (x, y) => (hit[x + y * size] ? 0 : cells[x + y * size].length ? undefined : reach));
}

/** 땅 칸과 그 둘레 한 칸이면 1(칸 변에 걸친 픽셀이 이웃 칸 값을 읽기도 함) */
function landCells(hill: Hill) {
  const { size } = hill;
  const used = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (hill.isOutside(x, y)) continue;
      for (let j = Math.max(0, y - 1); j <= Math.min(size - 1, y + 1); j++) used.fill(1, Math.max(0, x - 1) + j * size, Math.min(size - 1, x + 1) + 1 + j * size);
    }
  }
  return used;
}

/** 처음 한 번 만드는 데 130ms쯤이라 무늬 자료 하나마다 멈춘다(들어가기 전에 나눠 굽는다, GameScene bakeAhead). */
/** 계단을 받친 통나무의 빛깔(어두운 색부터) */
const LOGS = [0x3f2a22, 0x6b4530, 0x8d5c35, 0xb07a47, 0xd09c62];
function* hills(id: HillMapId, size: number, r = 0): Generator<void, FloorShaders, void> {
  const data = hillMap(id);
  const { paths, pathHalf, soils = [] } = data;
  const deep = data.deepSnow === true;
  const snow = deep || (SNOW && !data.snowless);
  const warm = data.warmWater === true;
  const look = data.look ? HILL_LOOKS[data.look] : null;
  // 시작마을과 같은 무늬로 칠하는 맵(fieldPattern.ts). 겉모습이 없으면 풀밭의 얼룩과 무늬는 셈하지 않는다.
  const field = isField(id) ? yield* fieldPatternSteps(snow && !data.thinSnow) : null;
  // 눈이 얇게만 앉는 맵(HillMap.thinSnow): 초록 풀밭에 눈밭 무늬를 군데군데 얹는다.
  const frost = field && snow && data.thinSnow ? yield* fieldPatternSteps(true) : null;
  const plain = field !== null && !look;
  const hill = new Hill(size, data.rows);
  // 얇은 눈이 쌓인 정도: 바깥 칸 1, 돌담 바로 밑과 나무 그늘은 그보다 옅다. 칸보다 잘게 물결쳐 경계가 곧지 않다.
  let lie: Field | null = null;
  if (frost) {
    const shade = data.thinSnow!;
    lie = new Field(size, 4, (x, y) => {
      let v = 0;
      const [cx, cy] = [Math.floor(x), Math.floor(y)];
      const here = hill.isOutside(cx, cy) ? 0 : hill.levelAt(cx, cy);
      for (let j = cy - 3; j <= cy + 3; j++) {
        for (let i = cx - 3; i <= cx + 3; i++) {
          const out = hill.isOutside(i, j);
          if (!out && (hill.levelAt(i, j) <= here || hill.slopeAt(i, j))) continue;
          const d = Math.hypot(Math.max(i - x, 0, x - i - 1), Math.max(j - y, 0, y - j - 1));
          v = Math.max(v, out ? 1.12 - d * 0.4 : 0.78 - d * 0.3);
        }
      }
      for (const [tx, ty, r] of shade) v = Math.max(v, 0.82 - (Math.hypot(x - tx, y - ty) / r) * 0.45);
      return v + (noise(x / 2.6, y / 2.6, 57) - 0.5) * 0.62;
    });
    yield;
  }
  const wet = (x: number, y: number) => hill.isWater(x, y) || (hill.crossingAt(x, y) !== undefined && !hill.isHollow(x, y));
  const dryLand = (x: number, y: number) => !wet(x, y) && !hill.isOutside(x, y) && !hill.isHollow(x, y);
  // 정사각형이 아닌 맵은 땅 칸과 그 둘레 한 칸만 셈한다(맵 밖이 넓어도 굽는 시간이 늘지 않게).
  const used = hill.ragged ? landCells(hill) : undefined;
  const first = pathFields(size, paths[0], pathHalf + 0.4);
  for (const path of paths.slice(1)) {
    yield;
    const p = pathFields(size, path, pathHalf + 0.4);
    for (let i = 0; i < first.dist.length; i++) first.dist[i] = Math.min(first.dist[i], p.dist[i]);
  }
  // 큰길(HillMap.roads): 길 가장자리에서 안쪽으로 들어온 깊이(칸, 한 칸에 8×8). 적지 않은 맵은 셈하지 않는다.
  let roadIn: Float32Array | null = null;
  for (const { points, half } of data.roads ?? []) {
    yield;
    const p = pathFields(size, points, half + 0.5);
    roadIn ??= new Float32Array(p.dist.length).fill(-9);
    for (let i = 0; i < roadIn.length; i++) if (p.dist[i] < 99 && half - p.dist[i] > roadIn[i]) roadIn[i] = half - p.dist[i];
  }
  const roadSpan = size * 8;
  const roadAt = (gx: number, gy: number) => (gx < 0 || gy < 0 || gx >= size || gy >= size ? -9 : roadIn![((gy * 8) | 0) * roadSpan + ((gx * 8) | 0)]);
  yield;
  const none = new Int32Array(0);
  const tex = plain ? { dry: none, leaf: none, dirt: none, stone: none } : { dry: parkPattern('dry', snow), leaf: parkPattern('leaf', snow), dirt: parkPattern('dirt', snow), stone: parkPattern('stone', snow) };
  const left = worldRect(size).left - ORIGIN_X;
  const sample = (t: Int32Array, sx: number, sy: number) => t[(((sx + left) % PARK_W) + PARK_W) % PARK_W + ((((sy - ORIGIN_Y) % PARK_H) + PARK_H) % PARK_H) * PARK_W];
  yield;
  const blank = new Field(1, 1, () => 0);
  const meadow = plain ? blank : new Field(size, 4, (x, y) => noise(x / 3.2, y / 3.2, 31), used);
  yield;
  const clover = plain ? blank : new Field(size, 4, (x, y) => noise(x / 2, y / 2, 32), used);
  yield;
  // 길과 재질 얼룩의 가장자리가 자로 그은 듯 곧지 않게 흔든다.
  const wave = new Field(size, 4, (x, y) => (noise(x * 1.1, y * 1.1, 34) - 0.5) * 0.5, used);
  yield;
  // 마른 풀이 덮는 정도(0.5 넘으면 덮음)
  const dryness = field ? blank : new Field(size, 4, (x, y) => {
    const top = hill.levelAt(Math.floor(x), Math.floor(y)) + (hill.slopeAt(Math.floor(x), Math.floor(y)) ? 0.5 : 0);
    return top * 0.19 + (noise(x / 4.2, y / 4.2, 35) - 0.5) * 0.62 + 0.08;
  }, used);
  yield;
  const soilAt = (kind: string) => {
    const spots = soils.filter(([soil]) => soil === kind);
    if (!spots.length) return null;
    // 칸마다 닿을 수 있는 얼룩만 본다. 한 칸 넘게 떨어진 얼룩은 흔들림(±0.45)을 더해도 칠하는 문턱에 못 미친다.
    let cell = -1;
    let near: typeof spots = [];
    const nearOf = (x: number, y: number) => spotsNear(spots, x, y, 1);
    return new Field(size, 4, (x, y) => {
      const at = Math.floor(x) + Math.floor(y) * size;
      if (at !== cell) {
        cell = at;
        near = nearOf(Math.floor(x), Math.floor(y));
      }
      let best = -99;
      for (const [, cx, cy, r] of near) best = Math.max(best, (r - Math.hypot(x - cx, y - cy)) / Math.min(2, r));
      return best + (noise(x * 0.9, y * 0.9, 36) - 0.5) * 0.9;
    }, used, (x, y) => (nearOf(x, y).length ? undefined : -99));
  };
  const leaf = soilAt('leaf');
  yield;
  const dirt = soilAt('dirt');
  yield;
  const stone = soilAt('stone');
  yield;
  const dry = field ? null : soilAt('dry');
  yield;
  const sand = soilAt('sand');
  const gravel = soilAt('gravel');
  if (sand || gravel) yield;
  const mud = field ? soilAt('mud') : null;
  const ember = soilAt('glow');
  if (ember) yield;
  /** 모래밭의 한 픽셀(모래도 자갈도 아니면 −1). 물에 닿는 자리는 젖어 어둡다. */
  const beach = (gx: number, gy: number, sx: number, sy: number, blur: number, near: number): Color => {
    const stony = gravel !== null && gravel.at(gx, gy) > 0.3 + blur;
    if (!stony && !(sand && sand.at(gx, gy) > 0.3 + blur)) return -1;
    const run = (sx + Math.floor(hash2(sy, 61) * 5)) >> 2;
    const h = hash2(run, sy);
    const c = hash2(sx >> 1, sy + 7) > (stony ? 0.74 : 0.97) ? SAND_STONES[(hash2(sy, sx >> 1) * 3) | 0] : SAND[(h * SAND.length) | 0];
    return near < 0.3 ? shade(c, near < 0.12 ? 0.74 : 0.85) : c;
  };
  const lawn = look ? soilAt('grass') : null;
  const shore = cellDistance(size, 8, 1, wet, used);
  // 둘레의 땅 비율: 반지름 1.2칸 안의 스물네 점에서 잰다(맵 밖은 세지 않음).
  const landShare = look?.softShore
    ? new Field(size, 4, (gx, gy) => {
        let dryAt = 0;
        let all = 0;
        for (let k = 0; k < 24; k++) {
          const r = 1.2 * Math.sqrt((k + 0.5) / 24);
          const x = Math.floor(gx + Math.cos(k * 2.39996) * r);
          const y = Math.floor(gy + Math.sin(k * 2.39996) * r);
          if (x < 0 || y < 0 || x >= size || y >= size || hill.isOutside(x, y)) continue;
          all++;
          if (!hill.isWater(x, y)) dryAt++;
        }
        return all ? dryAt / all : 1;
      }, used)
    : null;
  yield;
  // 절벽 밑: 이 칸보다 높은 칸(비탈의 입구는 빼고)까지의 거리
  const levelOf = (x: number, y: number) => hill.floorAt(x, y);
  const sides = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;
  // 칸마다 높은 이웃이 있는 변(비트 0~3)을 먼저 찾아 두고, 없는 칸은 셈하지 않는다.
  const under = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((used && !used[x + y * size]) || hill.slopeAt(x, y)) continue;
      sides.forEach(([dx, dy], k) => {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size || hill.canCross(x, y, dx, dy)) return;
        if (levelOf(nx, ny) > levelOf(x, y)) under[x + y * size] |= 1 << k;
      });
    }
  }
  const foot = new Field(size, 8, (gx, gy) => {
    const x = Math.floor(gx);
    const y = Math.floor(gy);
    const bits = under[x + y * size];
    let best = 1;
    if (bits & 1) best = Math.min(best, gx - x);
    if (bits & 2) best = Math.min(best, x + 1 - gx);
    if (bits & 4) best = Math.min(best, gy - y);
    if (bits & 8) best = Math.min(best, y + 1 - gy);
    return best;
  }, used, (x, y) => (under[x + y * size] ? undefined : 1));
  // 턱의 윗가장자리까지의 거리(겉모습이 쓰겠다고 한 맵만): 낮은 이웃이나 하늘과 맞닿은 변까지
  const rifts = data.outland?.rifts;
  const lipSides = look?.lips
    ? (x: number, y: number) => {
        let bits = 0;
        if (hill.slopeAt(x, y)) return bits;
        sides.forEach(([dx, dy], k) => {
          const nx = x + dx;
          const ny = y + dy;
          const out = nx < 0 || ny < 0 || nx >= size || ny >= size || hill.isOutside(nx, ny);
          // 땅이 틈으로 갈라진 맵: 틈에 닿은 변만 턱이다.
          const off = out && (!rifts || riftAt(rifts, nx, ny, true));
          if (off || (!hill.canCross(x, y, dx, dy) && levelOf(nx, ny) < levelOf(x, y))) bits |= 1 << k;
        });
        return bits;
      }
    : null;
  let lipCell = -1;
  let lipBits = 0;
  const lipAt = (gx: number, gy: number) => {
    const x = Math.floor(gx);
    const y = Math.floor(gy);
    if (x + y * size !== lipCell) {
      lipCell = x + y * size;
      lipBits = lipSides!(x, y);
    }
    let best = 1;
    if (lipBits & 1) best = Math.min(best, gx - x);
    if (lipBits & 2) best = Math.min(best, x + 1 - gx);
    if (lipBits & 4) best = Math.min(best, gy - y);
    if (lipBits & 8) best = Math.min(best, y + 1 - gy);
    return best;
  };
  // 얼음 가장자리는 다른 재질보다 매끈하게 굽이친다.
  const pond = deep ? soils.filter(([soil]) => soil === 'ice') : [];
  if (deep) yield;
  // 못에서 먼 자리(맵의 대부분)는 흔들 것도 없이 얼음이 아니다. 칸마다 가까운 얼룩만 본다(모든 칸에서 얼룩을 다 재면 빙하 골짜기를 처음 구울 때 한 번에 0.5초까지 멈췄다, 2026-12-24).
  let iceCell = -1;
  let iceNear: typeof pond = [];
  const ice = pond.length
    ? new Field(size, 8, (x, y) => {
        const at = Math.floor(x) + Math.floor(y) * size;
        if (at !== iceCell) {
          iceCell = at;
          iceNear = spotsNear(pond, Math.floor(x), Math.floor(y), 0.7);
        }
        let best = -99;
        for (const [, cx, cy, r] of iceNear) best = Math.max(best, r - Math.hypot(x - cx, y - cy));
        return best < -0.6 ? -1 : best + (noise(x * 0.7, y * 0.7, 36) - 0.5) * 1.1;
      }, used, (x, y) => (spotsNear(pond, x, y, 0.7).length ? undefined : -1))
    : null;
  if (deep) yield;
  const drift = deep ? new Field(size, 4, (x, y) => noise(x / 5.5, y / 5.5, 41) * 0.8 + noise(x / 1.7, y / 1.7, 42) * 0.2, used) : null;
  if (deep) yield;
  const lane = deep ? new Field(size, 4, (x, y) => noise(x / 3, y / 3, 43) * 2.4, used) : null;
  if (deep) yield;
  /** 언 물의 한 픽셀: 비스듬한 빛줄기와 금, 바람에 쓸려 온 눈 */
  const frozen = (gx: number, gy: number, sx: number, sy: number, h: number, edge: number): Color => {
    if (edge < 0.12) return 0xf7fbfe;
    if (edge < 0.26) return 0x7ba7c6;
    if (drift!.at(gx, gy) + (h - 0.5) * 0.1 > 0.66) return 0xe1ebf4;
    const crack = Math.abs(frac(lane!.at(gx, gy) * 1.5 + (gx - gy) * 0.09) - 0.5);
    if (crack < 0.012 && h > 0.12) return 0xe6f3fa;
    const streak = frac((sx + sy * 2) / 46 + lane!.at(gx, gy) * 0.2);
    if (streak < 0.1 && h > 0.25) return 0xd3eaf5;
    return ICE[Math.min(ICE.length - 1, Math.floor(clamp01(drift!.at(gx, gy) * 1.2 + (h - 0.5) * 0.3) * ICE.length))];
  };
  /** 눈이 깊은 맵의 바닥: 바람 결이 진 눈밭, 다져진 눈길, 언 물, 눈이 쓸려 드러난 땅(stone·gravel·dirt·dry). 높은 단일수록 밝다. */
  const snowfield: Shader = (gx, gy, sx, sy) => {
    const h = hash2(sx, sy);
    const w = wave.at(gx, gy);
    const blur = (h - 0.5) * 0.16;
    const lit = 0.93 + Math.min(4, hill.levelAt(Math.floor(gx), Math.floor(gy))) * 0.0175;
    const cold = ice ? ice.at(gx, gy) : -1;
    if (cold > 0) return shade(frozen(gx, gy, sx, sy, h, cold), lit);
    const near = shore.at(gx, gy) + w * 0.5;
    if (near < 0.3) return near < 0.1 ? 0x9dbcd3 : 0xf3f9fd;
    const bare = Math.max(stone ? stone.at(gx, gy) : -1, gravel ? gravel.at(gx, gy) : -1, dirt ? dirt.at(gx, gy) : -1, dry ? dry.at(gx, gy) : -1) + blur;
    const d = first.d.at(gx, gy) + w * 0.6;
    if (d < pathHalf) {
      if (d > pathHalf - 0.1) return shade(0x929bab, lit);
      // 다져진 눈: 작은 발자국들이 오목하게 찍혀 있고(위는 그늘, 아래는 볕), 가장자리로 갈수록 덜 밟혔다.
      const row = Math.floor(sy / 5);
      const at = sx + hash2(row, 77) * 11;
      const cell = Math.floor(at / 9);
      const inX = Math.floor(at - cell * 9 - hash2(cell, row) * 5);
      const inY = sy - row * 5 - Math.floor(hash2(cell + 9, row) * 3);
      if (hash2(cell + 31, row) > 0.5 + Math.max(0, d / pathHalf - 0.5) * 0.9 && inX >= 0 && inX < 4 && inY >= 0 && inY < 3) {
        if (inY === 0) return shade(inX === 0 || inX === 3 ? 0xa3aab8 : 0x939bab, lit);
        if (inY === 1) return shade(0x9ea5b3, lit);
        if (inX > 0 && inX < 3) return shade(0xd0d5de, lit);
      }
      return shade(h > 0.94 ? 0xcdd2db : TRODDEN[(hash2(sx >> 2, sy >> 1) * TRODDEN.length) | 0], lit);
    }
    if (d < pathHalf + 0.16) return shade(0xf8fbfe, lit);
    if (bare > 0.3) {
      if (stone && stone.at(gx, gy) + blur > 0.3) return sample(tex.stone, sx, sy);
      if (gravel && gravel.at(gx, gy) + blur > 0.3) return hash2(sx >> 1, sy + 7) > 0.66 ? CRAG_STONES[(hash2(sy, sx >> 1) * 3) | 0] : h > 0.62 ? 0xd9e2ec : shade(0x8d8a86, 0.94 + h * 0.12);
      return sample(dirt && dirt.at(gx, gy) + blur > 0.3 ? tex.dirt : tex.dry, sx, sy);
    }
    // 드러난 땅 둘레는 눈이 얇아 풀끝이 비친다.
    if (bare > 0.12 && h > 0.86) return 0xa39a78;
    const base = foot.at(gx, gy) + w * 0.4;
    if (base < 0.3 + blur) return shade(DRIFT[0], lit);
    if (h > 0.9965) return 0xffffff;
    const ripple = frac(gx * 0.75 - gy * 1.35 + lane!.at(gx, gy));
    const tone = drift!.at(gx, gy) * 1.5 - 0.25 + (h - 0.5) * 0.14 + (ripple < 0.1 ? -0.2 : ripple < 0.24 ? 0.16 : 0);
    return shade(DRIFT[Math.max(0, Math.min(DRIFT.length - 1, Math.round(tone * (DRIFT.length - 1))))], lit);
  };
  /**
   * 큰길의 한 픽셀(길 밖이면 −1): 크기가 다른 판석을 섞어 깔고 줄을 살짝 굽혀 격자로 보이지 않게 했다.
   * 가운데는 닳아 밝고 줄눈에 풀이 자라며, 가장자리 돌은 드문드문 빠져 흙과 풀이 스며든다. 눈 철에는 가운데만 드러나고 가장자리에 눈이 쌓인다.
   * 광장(HillMap.plazas)은 가운데 큰 돌 둘레로 판석이 둥글게 돈다.
   */
  const plazas = data.plazas ?? [];
  const paved = (gx: number, gy: number, sx: number, sy: number, h: number): Color => {
    const road = roadAt(gx, gy);
    let here = road;
    let plaza = null as (typeof plazas)[number] | null;
    let reach = 0;
    for (const p of plazas) {
      const r = Math.hypot(gx - p.x, gy - p.y);
      if (p.r - r > -0.03 && p.r - r > here - 0.4) {
        plaza = p;
        reach = r;
        here = Math.max(here, p.r - r);
      }
    }
    if (here < -0.45) return -1;
    let edge: number;
    let depth: number;
    let k: number;
    if (plaza) {
      if (reach < PLAZA_HUB) {
        edge = PLAZA_HUB - reach;
        depth = plaza.r;
        k = 0.5;
      } else {
        const ring = Math.floor((reach - PLAZA_HUB) / PLAZA_RING);
        const mid = PLAZA_HUB + (ring + 0.5) * PLAZA_RING;
        const n = Math.max(6, Math.round((Math.PI * 2 * mid) / 0.95));
        const turn = hash2(ring * 7 + 3, 77);
        const a = (Math.atan2(gy - plaza.y, gx - plaza.x) / (Math.PI * 2) + 1 + turn) * n;
        const slot = Math.floor(a);
        const at = ((slot + 0.5) / n - turn) * Math.PI * 2;
        const across = Math.min(a - slot, slot + 1 - a) * ((Math.PI * 2 * mid) / n);
        edge = Math.min(reach - PLAZA_HUB - ring * PLAZA_RING, PLAZA_HUB + (ring + 1) * PLAZA_RING - reach, across, plaza.r - reach + (road > 0 ? 0 : 1));
        depth = Math.max(plaza.r - mid, roadAt(plaza.x + Math.cos(at) * mid, plaza.y + Math.sin(at) * mid));
        k = hash2((slot % n) * 3 + 11, ring * 5 + 7);
      }
    } else {
      // 줄을 살짝 굽히고 줄마다 어긋나게 놓은 한 칸 틀을 큰 돌 하나, 눕힌 돌 둘, 세운 돌 둘, 눕힌 돌 하나에 작은 돌 둘 가운데 하나로 나눈다.
      const wy = gy + 0.3 * Math.sin(gx * 0.83 + 0.4);
      const by = Math.floor(wy);
      const shift = hash2(by * 17 + 3, 5);
      const wx = gx + 0.3 * Math.sin(gy * 0.71 + 1.3) + shift;
      const bx = Math.floor(wx);
      const u = wx - bx;
      const v = wy - by;
      const kind = hash2(bx * 7 + 1, by * 13 + 5);
      const cut = 0.4 + 0.2 * hash2(bx + 31, by + 57);
      let x0 = 0;
      let x1 = 1;
      let y0 = 0;
      let y1 = 1;
      let part = 0;
      if (kind < 0.2) part = 0;
      else if (kind >= 0.48 && kind < 0.72) {
        if (u < cut) x1 = cut;
        else x0 = cut;
        part = u < cut ? 1 : 2;
      } else if (v < cut) {
        y1 = cut;
        part = 1;
      } else {
        y0 = cut;
        part = 2;
        if (kind >= 0.72) {
          const half = 0.35 + 0.3 * hash2(bx + 5, by + 91);
          if (u < half) x1 = half;
          else x0 = half;
          part = u < half ? 2 : 3;
        }
      }
      const ex = Math.min(u - x0, x1 - u);
      const ey = Math.min(v - y0, y1 - v);
      edge = ex + ey < 0.13 ? 0 : Math.min(ex, ey);
      depth = roadAt(gx + (x0 + x1) / 2 - u, gy + (y0 + y1) / 2 - v);
      k = hash2(bx * 3 + part * 101 + 11, by * 5 + part * 37 + 7);
    }
    if (depth < 0.08 || (depth < 0.7 && k < 0.42 - depth * 0.5)) {
      // 돌이 빠진 자리: 길 바로 밖은 다져진 흙, 안쪽은 흙에 풀이 섞이고, 그 밖은 풀밭 그대로
      if (here < -0.22 + (h - 0.5) * 0.2) return -1;
      if (here > 0 && h > 0.72) return -1;
      return here < -0.1 && h > 0.45 ? (snow ? 0x9d8f80 : 0x8a6a40) : sample(tex.dirt, sx, sy);
    }
    const worn = Math.max(0, Math.min(1, (here - 0.45) / 0.8));
    // 눈: 돌 하나가 통째로 덮이거나 드러난다. 가장자리 돌일수록 덮이고 가운데는 발자국으로 드러난다.
    const drift = snow ? 1.2 - depth * 0.95 + (plaza && depth > 1.2 ? -0.2 : 0) : 0;
    const buried = ((k * 7.13 + 0.31) % 1) < drift;
    if (edge < 0.06) {
      if (snow) return buried || drift > 0.45 ? 0xccd8e7 : ROAD_JOINT;
      return h > 0.4 + worn * 0.4 ? MEADOW[(hash2(sy, sx) * 3) | 0] : h > 0.2 ? MOSS[(hash2(sy + 3, sx) * 3) | 0] : ROAD_JOINT;
    }
    if (buried) return edge < 0.12 ? 0xd7e1ed : h > 0.93 ? 0xffffff : 0xebf2f8;
    let c = mix(ROAD_STONES[(k * 3.999) | 0], ROAD_WORN, worn * 0.45);
    if (depth < 0.7 && k > 0.6) c = mix(c, 0x8fa866, 0.28);
    if (edge < 0.12 && hash2(sx >> 1, sy >> 1) > 0.5) c = shade(c, 0.93);
    else if (h > 0.97) c = shade(c, 0.9);
    else if (h < 0.03) c = shade(c, 1.05);
    else if (!snow && worn < 0.3 && h > 0.955) c = MOSS[2];
    else if (snow && h > 0.95 - drift * 0.2) c = 0xe1e9f3;
    return c;
  };
  /** 판석 길 안쪽으로 들어온 깊이(칸). 광장도 센다. */
  const pavedIn = (gx: number, gy: number) => {
    let deep = roadIn ? roadAt(gx, gy) : -9;
    for (const p of plazas) deep = Math.max(deep, p.r - Math.hypot(gx - p.x, gy - p.y));
    return deep;
  };
  const fieldland: Shader = (gx, gy, sx, sy, back = 0) => {
    const f = field!;
    const at = fieldAt(sx, sy);
    const rag = f.rag[at];
    const id = f.stoneId[at];
    const step = id ? screenStep(f.toX[at], f.toY[at], back) : { x: 0, y: 0 };
    // 돌은 가운데가 길 위에 있으면 통째로 놓이고, 틈은 길 안쪽에만 보인다.
    if (pavedIn(gx + step.x, gy + step.y) > (id ? 0.1 : 0.25)) return f.stone[at];
    const x = Math.max(0, Math.min(size - 0.01, gx + step.x));
    const y = Math.max(0, Math.min(size - 0.01, gy + step.y));
    if (stone && stone.at(x, y) > 0.3) return f.stone[at];
    const near = shore.at(gx, gy) + rag * 0.4;
    if (near < 0.4) return near < 0.14 ? shade(f.soil[at], 0.8) : f.verge[at];
    const base = foot.at(gx, gy) + rag * 0.4;
    if (base < 0.16) return shade(f.verge[at], 0.84);
    const d = first.d.at(gx, gy) + rag * 0.5;
    if (mud) {
      // 진흙: 짓이겨진 테두리, 젖은 가운데, 하늘이 비친 고인 물
      const wet = mud.at(gx, gy) + rag * 0.5;
      if (wet > 0.3) {
        const c = shade(f.soil[at], wet < 0.46 ? 0.8 : 0.62);
        if (wet > 0.8 && f.drift[at] > 0.12) return snow ? (rag > 0.3 ? 0xdfeaf2 : 0xa9bccb) : rag > 0.34 ? 0xa9b7b4 : rag < -0.3 ? 0x5d5148 : 0x74746c;
        return rag > 0.38 ? shade(c, 1.22) : c;
      }
    }
    if (gravel && gravel.at(gx, gy) > 0.3 + rag * 0.5) return f.track[at];
    if (d < pathHalf || (dirt && dirt.at(gx, gy) > 0.3 + rag)) return f.soil[at];
    const edge = Math.min(d - pathHalf, -pavedIn(gx, gy), base - 0.16);
    return edge < 0.3 + rag * 0.5 || (leaf && leaf.at(gx, gy) > 0.25 + rag) ? f.verge[at] : f.lawn[at];
  };
  /** 얇은 눈: 돌담 밑과 나무 그늘, 맵 바깥쪽에 넓게 모이고 가장자리는 옅게 풀린다. 길의 눈은 밟혀 거의 없다. */
  const frosted: Shader = (gx, gy, sx, sy, back) => {
    const at = fieldAt(sx, sy);
    const c = fieldland(gx, gy, sx, sy, back);
    const path = first.d.at(gx, gy) + field!.rag[at] * 0.5 < pathHalf || (dirt !== null && dirt.at(gx, gy) > 0.3 + field!.rag[at]);
    const lying = lie!.at(gx, gy) + field!.drift[at] * 0.13 + field!.rag[at] * 0.16 - (path ? 0.4 : 0);
    const base = path ? mix(c, frost!.soil[at], 0.35) : mix(c, 0x4f7f46, 0.28);
    if (lying > 0.66) return (path ? frost!.soil : frost!.lawn)[at];
    if (lying > 0.56) return mix(base, TOWN_TONES.powder[5], 0.68);
    if (lying > 0.47) return mix(base, TOWN_TONES.powder[4], 0.42);
    return lying > 0.39 ? mix(base, TOWN_TONES.powder[3], 0.2) : base;
  };
  const meadowland: Shader = (gx, gy, sx, sy) => {
    const h = hash2(sx, sy);
    const w = wave.at(gx, gy);
    const blur = (h - 0.5) * 0.16;
    if (stone && stone.at(gx, gy) > 0.3 + blur) return sample(tex.stone, sx, sy);
    const near = shore.at(gx, gy) + w * 0.5;
    const wash = beach(gx, gy, sx, sy, blur, near);
    if (wash >= 0) return wash;
    if (near < 0.34) return h > 0.9 ? PEBBLES[(hash2(sy, sx) * 3) | 0] : shade(sample(tex.dirt, sx, sy), near < 0.12 ? 0.82 : 0.94);
    if (roadIn) {
      const c = paved(gx, gy, sx, sy, h);
      if (c >= 0) return c;
    }
    const d = first.d.at(gx, gy) + w;
    if (d < pathHalf) return d > pathHalf - 0.14 && h > 0.4 ? (snow ? 0x9d8f80 : 0x8a6a40) : sample(tex.dirt, sx, sy);
    const base = foot.at(gx, gy) + w * 0.4;
    if (base < 0.24 + blur) return h > 0.82 ? PEBBLES[(hash2(sy, sx) * 3) | 0] : shade(sample(tex.dirt, sx, sy), 0.86);
    if (dirt && dirt.at(gx, gy) > 0.3 + blur) return sample(tex.dirt, sx, sy);
    if (leaf && leaf.at(gx, gy) > 0.25 + blur * 3) return sample(tex.leaf, sx, sy);
    if (dryness.at(gx, gy) > 0.5 + blur * 0.6 || (dry && dry.at(gx, gy) > 0.25 + blur * 2)) return sample(tex.dry, sx, sy);
    if (h > 0.988) return FLOWERS[(hash2(sy, sx) * FLOWERS.length) | 0];
    if (h < 0.06) return 0x548834;
    return clover.at(gx, gy) > 0.72 ? 0x5c963a : pick(HILL_MEADOW, meadow.at(gx, gy));
  };
  // 겉모습을 정한 맵: 무늬는 hillLook.ts가 고르고 여기서는 거리와 얼룩만 채운다(픽셀마다 새로 만들지 않게 하나를 돌려쓴다).
  const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 1, foot: 1, path: -1, wide: 0, fine: 0, stone: false, grass: false, dirt: false };
  const hues = data.hues ? hueField(data, size) : null;
  const hue = [0, 0, 0];
  if (hues) point.hue = hue;
  const casts = data.outland?.dune ? yield* duneShade(data, hill, r) : null;
  const tent = data.outland?.dune?.tent;
  const walled = builtCells(data, size);
  const soft = field && look?.street ? softCells(look.street) : null;
  const lookedAt = (gx: number, gy: number, sx: number, sy: number, over: boolean, back = 0) => {
    const h = hash2(sx, sy);
    const w = look!.slab ? 0 : wave.at(gx, gy);
    const blur = (h - 0.5) * 0.16;
    point.gx = gx;
    point.gy = gy;
    point.sx = sx;
    point.sy = sy;
    point.h = h;
    point.level = hill.levelAt(Math.floor(gx), Math.floor(gy));
    // 돌다리 윗면은 물 위에 높이 걸려 있어 물가로 치지 않는다.
    point.near = over ? 9 : shore.at(gx, gy) + w * 0.5;
    point.foot = over ? 1 : foot.at(gx, gy) + w * 0.4;
    if (lipSides) point.lip = over ? 1 : lipAt(gx, gy);
    point.path = pathHalf - first.d.at(gx, gy) - w;
    point.wide = meadow.at(gx, gy);
    point.fine = clover.at(gx, gy);
    point.stone = over || (stone !== null && stone.at(gx, gy) > 0.3 + blur);
    point.grass = lawn !== null && lawn.at(gx, gy) > 0.3 + blur * 2;
    point.dirt = dirt !== null && dirt.at(gx, gy) > 0.3 + blur;
    point.sand = sand !== null && sand.at(gx, gy) > 0.3 + blur;
    point.gravel = gravel !== null && gravel.at(gx, gy) > 0.3 + blur;
    if (ember) point.warm = Math.max(0, Math.min(1, ember.at(gx, gy) / 2));
    if (landShare) point.land = over ? 1 : landShare.at(gx, gy);
    if (plazas.length) point.court = plazas.find((p) => Math.hypot(gx - p.x, gy - p.y) < p.r) ?? null;
    if (walled) {
      const own = walled[Math.floor(gx) + Math.floor(gy) * size];
      point.built = own;
      if (soft?.has(own)) {
        // 흙과 풀이 만나는 자리는 칸 모서리를 따라 곧지 않게 이웃 칸의 바닥과 섞는다.
        const at = fieldAt(sx, sy);
        const x = Math.floor(gx + field!.rag[at] * 0.9);
        const y = Math.floor(gy + field!.rag[fieldAt(sx + 97, sy + 61)] * 0.9);
        const other = x < 0 || y < 0 || x >= size || y >= size ? own : walled[x + y * size];
        if (soft.has(other)) point.built = other;
      }
    }
    if (hues) point.glow = hues.read(gx, gy, hue);
    if (casts) {
      point.cast = casts.read(gx, gy);
      if (tent) {
        point.rug = rugAt(tent.rugs, gx, gy);
        point.dirt = gx >= tent.box[0] && gy >= tent.box[1] && gx < tent.box[2] && gy < tent.box[3];
      }
    }
    if (field && look!.street) {
      const street = look!.street;
      const c = street.kind ? cityGround(street.kind, field, point, snow, back) : streetGround(field, point, street, snow, back);
      if (c >= 0) return c;
    }
    const c = look!.ground(point);
    if (warm && point.near < 1) return c;
    // 크리스마스: 눈은 얼룩으로 따로 얹히고(GameScene), 바닥은 조금 차게 바랜다.
    return snow ? mix(c, 0xe6eef6, 0.16) : c;
  };
  const looked: Shader = (gx, gy, sx, sy, back) => lookedAt(gx, gy, sx, sy, false, back);
  // 늘 눈인 맵의 겉모습이 정하면 낮은 단의 눈을 그늘지게 한다(빙하 골짜기: 바닥이 얼음 벽 사이로 낮아 보이게).
  const shadow = deep ? look?.snowShadow : undefined;
  const shadowed: Shader | null = shadow
    ? (gx, gy, sx, sy) => {
        const t = (4 - Math.min(4, hill.levelAt(Math.floor(gx), Math.floor(gy)))) / 4;
        return mix(shade(snowfield(gx, gy, sx, sy), 1 - t * shadow[0]), shadow[1], t * shadow[2]);
      }
    : null;
  const ground = deep ? (shadowed ?? snowfield) : look ? looked : frost ? frosted : field ? fieldland : meadowland;
  yield;
  const depth = cellDistance(size, 8, 1.5, dryLand, used);
  yield;
  // 넓은 호수는 물가에서 멀수록 더 깊은 빛깔이 된다(개울과 작은 못은 여기까지 닿지 않음).
  const broad = cellDistance(size, 2, 5, dryLand, used);
  yield;
  const swirl = new Field(size, 4, (x, y) => noise(x * 0.8, y * 0.8, 37) * 1.6, used);
  yield;
  // 폭포가 떨어지는 자리까지의 거리
  const falls = cellDistance(size, 4, 1.6, (x, y) => hill.isWater(x, y) && hill.levelAt(x, y) > 0, used);
  yield;
  const tint = look?.water ?? { shallow: SHALLOW, mid: MID, deep: DEEP, foam: 0xbfe0ea, foamWide: 0.07 };
  const bed = look?.water.bed;
  const wetAt: WaterPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, at: 0, c: 0, wide: 0, fine: 0, sand: -99, stone: -99, grass: -99 };
  const water: Shader = (gx, gy, sx, sy) => {
    const at = depth.at(gx, gy);
    const h = hash2(sx, sy);
    const low = !hill.floorAt(Math.floor(gx), Math.floor(gy));
    if (low) {
      const fall = falls.at(gx, gy);
      if (fall < 0.5 + (h - 0.5) * 0.9) return h > 0.35 ? 0xf4fbff : 0xbfe3f2;
    }
    let c = mix(tint.shallow, tint.mid, at * 1.1);
    if (at > 0.9) c = mix(c, tint.deep, (at - 0.9) * 0.9);
    const far = broad.at(gx, gy) + (h - 0.5) * 0.5;
    if (far > 2) c = mix(c, tint.deep, (far - 2) * 0.28);
    if (bed) {
      wetAt.gx = gx;
      wetAt.gy = gy;
      wetAt.sx = sx;
      wetAt.sy = sy;
      wetAt.h = h;
      wetAt.at = at;
      wetAt.c = c;
      wetAt.wide = meadow.at(gx, gy);
      wetAt.fine = clover.at(gx, gy);
      wetAt.sand = sand ? sand.at(gx, gy) : -99;
      wetAt.stone = stone ? stone.at(gx, gy) : -99;
      wetAt.grass = lawn ? lawn.at(gx, gy) : -99;
      wetAt.dry = false;
      if (gravel) wetAt.gravel = gravel.at(gx, gy) > 0.3;
      if (ember) wetAt.warm = Math.max(0, Math.min(1, ember.at(gx, gy) / 2));
      if (landShare) wetAt.land = landShare.at(gx, gy);
      if (hues) {
        wetAt.hue = hue;
        wetAt.glow = hues.read(gx, gy, hue);
      }
      c = bed(wetAt);
      if (wetAt.dry) return c;
    }
    // 얕은 가장자리의 흰 물결과, 크리스마스에는 살얼음
    const icy = snow && !warm;
    if (at < (icy ? 0.2 : tint.foamWide) + wave.at(gx, gy) * 0.2) return icy ? (h > 0.3 ? 0xd5e8f3 : 0xb9d6e6) : tint.foam;
    if (frac(at * 2.2 + swirl.at(gx, gy)) < 0.07 && h > 0.25) c = mix(c, look?.water.ripple ?? 0xd8f0ff, 0.42);
    if ((sx * 7 + sy * 13) % 151 === 0) c = look?.water.ripple ?? 0xe8f6ff;
    return c;
  };
  const bank: Shader = (gx, gy, sx, sy) => {
    const h = hash2(sx >> 1, sy);
    if (deep) return h > 0.6 ? 0xc3d7e6 : 0xa9c4d9;
    if (look) return look.bankAt?.(gx, gy, h) ?? look.bank[h > 0.75 ? 0 : h > 0.35 ? 1 : 2];
    if (beach(gx, gy, sx, sy, 0, 1) >= 0) return h > 0.6 ? 0xb89f6c : 0xa58d5d;
    return h > 0.8 ? 0x8e8270 : h > 0.4 ? 0x74573a : 0x664b31;
  };
  const over: Shader = look ? (gx, gy, sx, sy, back) => lookedAt(gx, gy, sx, sy, true, back) : ground;
  if (!field) return { ground, water, bank, over };
  // 돌계단: 디딤돌마다 돌빛이 다르고, 앞 모서리가 밝으며 안쪽에 눈이나 이끼가 앉는다.
  const { rocks, snowRocks, powder, herbs } = TOWN_TONES;
  const stones = snow ? snowRocks : rocks;
  if (data.logStairs) {
    // 통나무로 받친 흙 계단: 디딤마다 앞에 통나무 하나, 뒤는 다져진 흙
    const log = (sx: number, sy: number, step: number, climb: number, cross: number, cell: number): Color => {
      const at = fieldAt(sx, sy);
      const rag = field.rag[at];
      if (climb < 0.42) {
        if (Math.abs(cross - 0.5) > 0.485 && (cell + step) % 2) return LOGS[0];
        if (snow && climb < 0.3 && field.drift[at] + rag * 0.5 > 0.42) return powder[7];
        return LOGS[climb < 0.16 ? 4 : climb < 0.3 ? 3 : 2];
      }
      return climb > 0.86 ? shade(field.soil[at], 0.76) : field.soil[at];
    };
    return { ground, water, bank, over, field: { tread: log, risers: [LOGS[1], LOGS[2]] } };
  }
  const tread = (sx: number, sy: number, step: number, climb: number, cross: number, cell: number): Color => {
    const at = fieldAt(sx, sy);
    const split = step % 2 ? 0.34 : 0.68;
    const block = hash2(step + cell * 7, cross < split ? 3 : 8);
    const ramp = stones[Math.floor(block * 4)];
    const rag = field.rag[at];
    if (snow && field.drift[at] + (climb > 0.6 ? 0.5 : 0) + rag * 0.3 > 0.5) return powder[climb > 0.6 ? 6 : 7];
    if (Math.abs(cross - split) < 0.035) return ramp[1];
    if (climb < 0.24) return ramp[6];
    if (climb > 0.8) return !snow && rag > 0.05 ? herbs[2] : ramp[2];
    return ramp[rag > 0.36 ? 5 : rag < -0.36 ? 3 : 4];
  };
  return { ground, water, bank, over, field: { tread, risers: [stones[2][3], stones[0][3]] } };
}

/** 바닥 픽셀마다 칠할 셰이더. 땅 칸, 물 칸(땅보다 WATER_DROP 낮음), 물 뒤로 드러나는 땅 옆면(둑) */
export interface FloorShaders {
  ground: Shader;
  water?: Shader | null;
  /** 없으면 둑은 칠하지 않는다(바탕 tiles.png 옆면이 보임). */
  bank?: Shader;
  /** 천연 돌다리의 윗면(밑의 물에 젖지 않은 땅) */
  over?: Shader;
  /** 시작마을과 같은 무늬(fieldPattern.ts)의 맵: 눈이 무늬에 들어 있어 서리를 덧칠하지 않는다. 돌계단의 디딤면과 앞면 빛깔 */
  field?: { tread: (sx: number, sy: number, step: number, climb: number, cross: number, cell: number) => Color; risers: readonly Color[] };
}

/**
 * 맵 마름모 픽셀을 셰이더로 칠한다(칠하지 않은 픽셀과 CLEAR를 돌려준 픽셀은 투명). 바닥 그림과 같은 크기와 자리다.
 * 셰이더가 받는 gx, gy는 그 픽셀이 보이는 칸 좌표(물 칸과 둑은 물 높이로 잰 좌표)다.
 * 위에서부터 줄 단위로 나눠 칠할 수 있다(배경 위 바닥은 여러 프레임에 나눠 굽는다).
 */
/**
 * 바닥 그림의 픽셀 격자: 픽셀 (sx, sy)의 가운데는 월드 (left + (sx + 0.5) × scale, top + (sy + 0.5) × scale)다.
 * 보통 바닥은 월드 1픽셀 = 1픽셀(scale 1, 왼쪽 위 worldRect(size).left, 0)이고, 배경 위 바닥은 배경 그림 픽셀과 같은 격자(scale = 배경 배율)다.
 */
export interface FloorFrame {
  left: number;
  top: number;
  scale: number;
  width: number;
  height: number;
}

class FloorPainter {
  readonly image: ImageData;
  /** 칠한 픽셀이 든 사각형 [x0, y0, x1, y1](x1·y1은 들지 않음, 칠한 것이 없으면 x0 > x1) */
  readonly painted = [Infinity, Infinity, -Infinity, -Infinity];
  private row: number;
  private readonly bottom: number;

  /** 보기 좌표를 월드로 되돌리는 회전 수(보기 회전 r이면 4 − r). 0이면 화면 그대로가 월드다. */
  private readonly back: number;

  constructor(
    private readonly map: GameMap,
    private readonly shaders: FloorShaders,
    private readonly frame: FloorFrame,
    r = 0,
  ) {
    this.back = (4 - r) % 4;
    this.image = new ImageData(frame.width, frame.height);
    this.row = Math.max(0, Math.floor((ORIGIN_Y - frame.top) / frame.scale));
    this.bottom = Math.min(frame.height, Math.ceil((ORIGIN_Y + map.size * 16 + WATER_DROP - frame.top) / frame.scale));
  }

  /** rows 줄을 더 칠한다. 다 칠했으면 true */
  paint(rows: number) {
    const data = this.image.data;
    const width = this.image.width;
    const { size, terrain } = this.map;
    const { left, top: frameTop, scale } = this.frame;
    const { ground, water, bank } = this.shaders;
    const kindAt = (gx: number, gy: number) => (gx < 0 || gy < 0 || gx >= size || gy >= size ? -1 : terrain[(gx | 0) + (gy | 0) * size]);
    const end = Math.min(this.bottom, this.row + rows);
    const box = this.painted;
    const back = this.back;
    for (let sy = this.row; sy < end; sy++) {
      const v = (frameTop + (sy + 0.5) * scale - ORIGIN_Y) / 8;
      const w = v - WATER_DROP / 8;
      // 이 줄에서 맵 마름모가 걸치는 가로 범위만 돈다.
      const half = Math.min(v, size * 2 - v) * 16;
      const x0 = Math.max(0, Math.floor((ORIGIN_X - left - half - 16) / scale));
      const x1 = Math.min(width, Math.ceil((ORIGIN_X - left + half + 16) / scale));
      for (let sx = x0; sx < x1; sx++) {
        const u = (left + (sx + 0.5) * scale - ORIGIN_X) / 16;
        // 화면 픽셀 → 보기 좌표 → 월드 좌표(돌린 보기로 구울 때, 2026-12-06 작업장 Q/E). 지형과 무늬는 월드 좌표로 고른다.
        let gx = (u + v) / 2;
        let gy = (v - u) / 2;
        if (back) ({ x: gx, y: gy } = turnPoint(gx, gy, back, size));
        const top = kindAt(gx, gy);
        let paint: Shader | null | undefined = top === Terrain.Ground ? ground : null;
        if (top !== Terrain.Ground && water) {
          gx = (u + w) / 2;
          gy = (w - u) / 2;
          if (back) ({ x: gx, y: gy } = turnPoint(gx, gy, back, size));
          const low = kindAt(gx, gy);
          if (low === Terrain.Water) paint = water;
          else if (top === Terrain.Water && low === Terrain.Ground) paint = bank;
        }
        if (!paint) continue;
        const c = paint(gx, gy, sx, sy, back);
        if (c < 0) continue;
        const i = (sy * width + sx) * 4;
        data[i] = (c >> 16) & 255;
        data[i + 1] = (c >> 8) & 255;
        data[i + 2] = c & 255;
        data[i + 3] = 255;
        if (sx < box[0]) box[0] = sx;
        if (sx >= box[2]) box[2] = sx + 1;
        if (sy < box[1]) box[1] = sy;
        if (sy >= box[3]) box[3] = sy + 1;
      }
    }
    this.row = end;
    return end >= this.bottom;
  }
}

/** 맵마다 만든 바닥 무늬 함수. 월드 칸 좌표만 보므로 보기 방향마다 같이 쓴다(만들기 20~130ms라 한 번만, 2026-12-06 작업장 Q/E). */
const SHADERS = new Map<string, FloorShaders>();

/** 코드로 칠한 바닥이 있는 맵 */
export type GroundId = WorkId | 'farm' | HillMapId;

export function workShaders(id: GroundId, size: number): FloorShaders {
  const steps = workShaderSteps(id, size);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

function* workShaderSteps(id: GroundId, size: number, r = 0): Generator<void, FloorShaders, void> {
  const key = `${id}:${size}${isHillMap(id) && hillMap(id).outland?.dune && moonTurns(hillMap(id)) ? `:${r}` : ''}`;
  let shaders = SHADERS.get(key);
  if (!shaders) {
    shaders = isHillMap(id) ? yield* hills(id, size, r) : id === 'fishing' ? fishing(size) : { ground: id === 'farm' ? farmGround(size, SNOW, yield* fieldPatternSteps(SNOW)) : id === 'quarry' ? quarry(size) : id === 'logging' ? logging(size) : gathering(size) };
    SHADERS.set(key, shaders);
  }
  return shaders;
}

/** 한 번에 칠하는 줄 수와, 한 번 멈출 때까지 쓰는 시간(ms). 물 줄은 한 줄 0.3ms 가까이 들어 줄 수로 끊으면 13ms까지 갔다(2026-12-06 낚시터).
 * 여섯 줄이던 것을 한 줄로 줄였다: 브라우저가 칠 함수를 다시 최적화하는 동안 한 줄이 20~30ms까지 걸려 여섯 줄에 110ms(버섯 숲), 두 줄에 68ms(바람의 섬)가 났다(2026-12-24). */
const PAINT_ROWS = 1;
const PAINT_STEP_MS = 2.5;

/**
 * 작업장(과 농장) 바닥 한 장을 조금씩 굽는다(yield마다 몇 ms). paintGround와 같은 크기와 자리(왼쪽 위 = worldRect(size).left, 0)다.
 * r은 보기 회전이다(2026-12-06 작업장 Q/E: 돌린 보기 그림은 들어온 뒤 쉬는 프레임에 굽는다, interiorTurn.ts FloorBaker).
 */
export function* paintWorkGroundSteps(map: GameMap, id: GroundId, r = 0): Generator<void, HTMLCanvasElement, void> {
  // 언덕 맵은 절벽을 얹을 때 이 그림의 픽셀을 다시 읽으므로 CPU 쪽 캔버스로 만든다(GPU 캔버스를 읽어 오면 한 번 멈춤).
  // 빈 하늘 위에 걸린 다리 칸은 바닥을 칠하지 않는다(다리는 terrainArt.ts가 세움).
  const { hill, size } = map;
  const bare = hill && hill.ragged ? map.terrain.map((t, i) => (hill.isHollow(i % size, Math.floor(i / size)) ? Terrain.Void : t)) : map.terrain;
  const canvas = yield* paintTileRows(hill ? { ...map, terrain: bare } : map, undefined, r, isHillMap(id));
  yield;
  if (isHillMap(id)) {
    // 밀린 칸 그리기를 여기서 끝내 둔다(나중에 읽을 때 한 프레임에 몰리지 않게).
    canvas.getContext('2d')!.getImageData(0, 0, 1, 1);
    yield;
  }
  // 칠한 픽셀만 불투명한 덧그림을 따로 만들어 위에 얹는다(바닥 그림을 읽어 오는 getImageData는 느리다).
  const shaders = yield* workShaderSteps(id, size, r);
  yield;
  // 다리·징검돌 칸은 걷는 땅이지만 바닥에는 물을 칠한다(그 위에 hillFloor.ts가 다리를 놓음).
  const terrain = hill ? bare.map((t, i) => (t !== Terrain.Void && hill.crossingAt(i % size, Math.floor(i / size)) ? Terrain.Water : t)) : map.terrain;
  const painter = new FloorPainter(hill ? { ...map, terrain } : map, shaders, { left: worldRect(size).left, top: 0, scale: 1, width: canvas.width, height: canvas.height }, r);
  for (;;) {
    const t0 = performance.now();
    let done = painter.paint(PAINT_ROWS);
    while (!done && performance.now() - t0 < PAINT_STEP_MS) done = painter.paint(PAINT_ROWS);
    if (done) break;
    yield;
  }
  const overlay = document.createElement('canvas');
  overlay.width = canvas.width;
  overlay.height = canvas.height;
  overlay.getContext('2d', isHillMap(id) ? { willReadFrequently: true } : undefined)!.putImageData(painter.image, 0, 0);
  yield;
  canvas.getContext('2d')!.drawImage(overlay, 0, 0);
  return canvas;
}

/** 작업장(과 농장) 바닥 한 장을 한 번에 굽는다(맵에 들어올 때). */
export function paintWorkGround(map: GameMap, id: GroundId, r = 0): HTMLCanvasElement {
  const steps = paintWorkGroundSteps(map, id, r);
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
  }
}

/**
 * 배경 그림 위에 까는 바닥(풀밭은 투명해 배경이 비침, 2026-12-03 낚시터부터). 배경 그림(source)을 읽은 뒤 굽는다.
 * - make: 배경 그림에서 무늬를 떼어 셰이더를 만든다(배경 그림 안에서 무늬를 가져올 자리, 투명하게 둘 땅).
 * - placeholder: 배경 그림을 읽기 전에 쓰는 바닥. 픽셀을 돌지 않고 칸 모양만 단색으로 칠한다(한 번에 수 ms). 풀밭 자리는
 *   mapBackdrop.ts가 그림 풀밭 평균색 마름모로 채운다.
 * 다른 작업장도 같은 식으로 하려면 여기에 한 줄을 넣고, mapBackdrop.ts MAP_BACKDROPS에 그 맵 그림과 floor 색을 넣는다.
 */
const BACKDROP_FLOORS: Partial<
  Record<
    WorkId,
    {
      make: (map: GameMap, source: BackdropSource, frame: FloorFrame, pad: { x: number; y: number }) => Generator<void, (r: number) => FloorShaders, void>;
      placeholder: (map: GameMap, ctx: CanvasRenderingContext2D) => void;
    }
  >
> = {
  fishing: { make: fishingOverBackdrop, placeholder: fishingPlaceholder },
};

export const hasBackdropFloor = (id: string) => (BACKDROP_FLOORS as Record<string, unknown>)[id] !== undefined;

/** 배경 그림을 읽기 전 바닥(풀밭 자리는 투명). 크기와 자리는 paintGround와 같다. */
export function paintBackdropPlaceholder(map: GameMap, id: WorkId): HTMLCanvasElement {
  const rect = worldRect(map.size);
  const canvas = document.createElement('canvas');
  canvas.width = rect.width;
  canvas.height = rect.height;
  BACKDROP_FLOORS[id]?.placeholder(map, canvas.getContext('2d')!);
  return canvas;
}

/**
 * 배경 위 바닥 굽기. 한 프레임이 길어지지 않게 step(budgetMs)으로 여러 프레임에 나눠 한다(GameScene이 매 프레임 부름).
 * 바닥 픽셀은 배경 그림 픽셀과 같은 격자다(grid: 배경 그림 왼쪽 위 월드 자리와 배율). 그래서 흙길·연못 픽셀이 둘레 풀밭 픽셀과 크기·자리가 같다.
 * 끝나면 canvas가 생긴다: 칠한 픽셀이 든 사각형만 잘라 낸 그림이고, 월드 (x, y)에 scale배로 놓는다(텍스처 메모리를 줄임).
 */
export class BackdropFloorJob {
  canvas: HTMLCanvasElement | null = null;
  /** 잘라 낸 그림의 왼쪽 위 월드 자리와 배율 */
  x = 0;
  y = 0;
  scale = 1;
  /** 확인용: 무늬 읽기(합), 칠하기(합), 걸린 프레임 수, 한 프레임에 가장 오래 일한 시간 */
  readMs = 0;
  paintMs = 0;
  frames = 0;
  maxStepMs = 0;
  /** 방향마다 셰이더를 주는 함수(무늬를 다 떼면 생김). 돌린 방향 바닥을 구울 때 다시 쓴다(paintBackdropTurn). */
  shaders: ((r: number) => FloorShaders) | null = null;
  private maker: Generator<void, (r: number) => FloorShaders, void> | null = null;
  private painter: FloorPainter | null = null;
  readonly frame: FloorFrame;
  /** 한 번에 칠할 줄 수: 한 줄 픽셀 수가 배율에 반비례하므로 배율에 비례하게(1672 그림 6줄, 4K 그림 3줄) */
  private readonly rows: number;
  private readonly pad: { x: number; y: number };

  constructor(
    private readonly map: GameMap,
    private readonly id: WorkId,
    private readonly source: BackdropSource,
    grid: { left: number; top: number; scale: number; pad?: { x: number; y: number } },
  ) {
    this.pad = grid.pad ?? { x: 0, y: 0 };
    // 맵 바닥 범위를 덮는 배경 그림 픽셀들(격자에 맞춤)
    const rect = worldRect(map.size);
    const i0 = Math.floor((rect.left - grid.left) / grid.scale);
    const j0 = Math.floor(-grid.top / grid.scale);
    const i1 = Math.ceil((rect.left + rect.width - grid.left) / grid.scale);
    const j1 = Math.ceil((rect.height - grid.top) / grid.scale);
    this.frame = { left: grid.left + i0 * grid.scale, top: grid.top + j0 * grid.scale, scale: grid.scale, width: i1 - i0, height: j1 - j0 };
    this.scale = grid.scale;
    this.rows = Math.max(1, Math.round(5.4 * grid.scale));
  }

  /** 배경 그림(source)을 다 읽었는지: 셰이더를 다 만들면 더 읽지 않는다(원본 그림을 닫아도 됨). */
  get sourceDone() {
    return this.painter !== null || this.canvas !== null;
  }

  /** budgetMs 남짓 일한다. 다 구웠으면 true */
  step(budgetMs: number): boolean {
    if (this.canvas) return true;
    const make = BACKDROP_FLOORS[this.id]?.make;
    if (!make) return true;
    this.frames++;
    const started = performance.now();
    if (!this.painter) {
      // 무늬 떼기: 쉬는 곳(yield)마다 남은 시간을 보고 이 프레임 몫을 넘으면 다음 프레임에 잇는다.
      this.maker ??= make(this.map, this.source, this.frame, this.pad);
      while (!this.painter && performance.now() - started < budgetMs) {
        const next = this.maker.next();
        if (next.done) {
          this.shaders = next.value;
          this.painter = new FloorPainter(this.map, next.value(0), this.frame);
        }
      }
      const spent = performance.now() - started;
      this.readMs += spent;
      this.maxStepMs = Math.max(this.maxStepMs, spent);
      return false;
    }
    let done = false;
    while (!done && performance.now() - started < budgetMs) done = this.painter.paint(this.rows);
    if (done) {
      const cut = cropPainted(this.painter, this.frame);
      this.canvas = cut.canvas;
      this.x = cut.x;
      this.y = cut.y;
      this.painter = null;
    }
    const spent = performance.now() - started;
    this.paintMs += spent;
    this.maxStepMs = Math.max(this.maxStepMs, spent);
    return done;
  }
}

/** 칠한 픽셀이 든 사각형만 잘라 낸 캔버스와 그 왼쪽 위 월드 자리(텍스처 메모리를 줄임). CPU 쪽 캔버스(willReadFrequently)로 만든다. */
function cropPainted(painter: FloorPainter, frame: FloorFrame) {
  const [x0, y0, x1, y1] = painter.painted;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, x1 - x0);
  canvas.height = Math.max(1, y1 - y0);
  if (x1 > x0) canvas.getContext('2d', { willReadFrequently: true })!.putImageData(painter.image, -x0, -y0, x0, y0, x1 - x0, y1 - y0);
  return { canvas, x: frame.left + (x1 > x0 ? x0 : 0) * frame.scale, y: frame.top + (y1 > y0 ? y0 : 0) * frame.scale };
}

/**
 * 배경 위 바닥의 돌린 방향(2026-12-07, 낚시터 배경 B를 고침): 회전 0 바닥(BackdropFloorJob)이 뗀 무늬로 방향 r 보기를 다시 굽는다.
 * 그림을 돌려 떠 오지 않고 셰이더로 칠하므로 물·흙 무늬와 연잎은 똑바로 서고, 연못 둑은 그 보기의 뒤쪽에 생긴다. 풀밭은 투명해 배경 그림이 비친다.
 * 몇 ms마다 쉰다(FloorBaker가 프레임마다 나눠 부름). 다 구우면 칠한 곳만 잘라 at(월드 자리, 배율)으로 알리고 캔버스를 돌려준다.
 */
export function* paintBackdropTurn(
  map: GameMap,
  shaders: (r: number) => FloorShaders,
  frame: FloorFrame,
  r: number,
  at: (x: number, y: number, scale: number) => void,
): Generator<void, HTMLCanvasElement, void> {
  const painter = new FloorPainter(map, shaders(r), frame, r);
  const rows = Math.max(1, Math.round(5.4 * frame.scale));
  yield;
  for (;;) {
    const t0 = performance.now();
    let done = painter.paint(rows);
    while (!done && performance.now() - t0 < PAINT_STEP_MS) done = painter.paint(rows);
    if (done) break;
    yield;
  }
  const cut = cropPainted(painter, frame);
  at(cut.x, cut.y, frame.scale);
  return cut.canvas;
}
