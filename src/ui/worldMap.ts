import { HILL_LOOKS, type HillLook, type LookPoint, type WaterPoint } from '../art/hillLook';
import { hash2 } from '../art/pixels';
import { DEEP, HILL_MEADOW, MID, noise, PEBBLES, SHALLOW } from '../art/workGround';
import { PLAINS_SIZE } from '../config';
import { continent, TOWN, type Continent, type ContinentId, type ContinentSpot } from '../game/continent';
import { hillMap, hillSize, isHillMap, type HillMapId, type HillSoil } from '../game/hillMaps';
import { Hill } from '../game/terrain';
import { townCell, townFloorCode } from '../game/townPlan';
import type { Tile } from '../game/world';
import { sound } from '../sound/engine';
import { element } from './dom';
import './worldMap.css';

/**
 * 대륙 지도(2026-12-22, 공유 노트 world-map-1222.md, 사용자 "추천대로"): 언덕 맵과 시작마을에서 M·미니맵 지도 단추·휴대폰 메뉴 '대륙 지도'로 연다.
 * 양피지 위에 다녀온 맵만 대륙 위 제자리(continent.ts)에 그 맵의 실제 땅 모양과 색으로 그리고, 나머지 대륙은 고른 안개로 덮는다.
 * 안 가 본 맵은 이름·윤곽·자리 가운데 어느 것도 그리지 않는다. 길은 두 맵을 모두 다녀왔을 때만 잇는다. 숫자는 "다녀온 곳 N"(시작마을은 세지 않음)뿐이다.
 *
 * 성능(렌더링 우선): 맵 작은 그림과 둘레 색 번짐은 맵마다 처음 한 번만 굽고 둔다. 밑그림은 다녀온 목록·지금 맵·창 크기가 바뀔 때만 다시 굽고,
 * 닫아도 버리지 않아 다시 열 때는 굽지 않는다. 노란 네모(나)는 GameScene이 0.1초마다 견주어 칸이 바뀌었을 때만 덧그림에 다시 그린다. 닫혀 있으면 아무것도 돌지 않는다.
 * 그림판은 CSS 픽셀 크기다(지역 전체지도와 같음). 맵 이름은 휴대폰에서도 또렷하게 DOM 글자로 단다.
 */

const PHONE_QUERY = '(max-width: 620px)';
const FONT = "'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
/** PC: 대륙 둘레에 남기는 틈(픽셀). 휴대폰: 맵 한 칸을 그리는 픽셀과 대륙 둘레 틈(제가 정한 것) */
const PC_MARGIN = 26;
const PHONE_SCALE = 1.3;
const PHONE_MARGIN = 40;
/** 작은 그림은 맵 한 칸을 SUB × SUB 픽셀로 굽는다(PC는 한 칸이 1픽셀보다 작게, 휴대폰은 1.3픽셀로 그려져 1이면 넉넉함). */
const SUB = 1;
/** 둘레 색 번짐: 맵 칸 Q칸을 한 픽셀로, 땅에서 REACH칸까지 번진다. */
const Q = 4;
const REACH = 54;

const C = {
  paper: '#e8d5ac',
  ink: 'rgba(64,40,20,0.75)',
  road: 'rgba(84,52,24,0.85)',
  me: '#ffe14d',
  edge: '#1f1510',
};
/** 공원 바닥 재질 무늬(room/room-tiles-park)의 평균 빛깔. 풀밭 맵의 재질 얼룩을 한 빛으로 칠한다. */
const PARK = { dry: 0xb29835, leaf: 0xb68531, dirt: 0xddab7c, stone: 0xaa9474 };
const SAND = 0xe0cd9c;
/** 큰길(HillMap.roads) */
const ROAD = 0xe6dab8;
const GRAVEL = 0xbab3a3;
const WOOD = 0x9a6a3a;
/** 눈이 깊은 맵의 눈(workGround.ts DRIFT와 같은 빛), 다져진 눈길, 얼음 */
const DRIFT = [0xbfcde0, 0xccd8e7, 0xd7e1ed, 0xe1e9f3, 0xebf2f8];
const SNOW_PATH = 0xb3b8c3;
const SNOW_BARE = 0xa7a6a8;
const ICE = 0xa9cfe4;
const CREAM = 0xfff8e6;
/** 바다(맵 끝에 닿은 물)가 짙은 거리, 사라지는 거리, 맵 끝에서 옅어지는 거리(칸) */
const SEA_NEAR = 3;
const SEA_FAR = 20;
const SEA_EDGE = 8;
/** 맵 네모 끝에 닿은 땅이 옅어지는 거리(칸) */
const LAND_EDGE = 10;

function mix(a: number, b: number, t: number) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
  const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
  return (r << 16) | (g << 8) | Math.round((a & 255) * (1 - k) + (b & 255) * k);
}
function shade(c: number, f: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  return (r << 16) | (g << 8) | Math.min(255, Math.round((c & 255) * f));
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** 같은 씨앗이면 늘 같은 수(종이 결과 구름이 열 때마다 바뀌지 않게) */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 칸 사이 거리(네 이웃 한 걸음)를 seed 칸에서부터 cap까지 센다. */
function stepsFrom(size: number, seed: (i: number) => boolean, pass: (i: number) => boolean, cap: number) {
  const dist = new Uint8Array(size * size).fill(255);
  const queue: number[] = [];
  for (let i = 0; i < size * size; i++) if (seed(i)) {
    dist[i] = 0;
    queue.push(i);
  }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (dist[i] >= cap) continue;
    const x = i % size;
    const y = (i - x) / size;
    for (const j of [x > 0 ? i - 1 : -1, x < size - 1 ? i + 1 : -1, y > 0 ? i - size : -1, y < size - 1 ? i + size : -1]) {
      if (j < 0 || dist[j] !== 255 || !pass(j)) continue;
      dist[j] = dist[i] + 1;
      queue.push(j);
    }
  }
  return dist;
}

/** 맵 하나의 작은 그림(맵마다 처음 한 번만 굽는다) */
interface Mini {
  /** 맵 한 칸을 SUB × SUB 픽셀로. 맵 밖은 비어 있다. */
  art: HTMLCanvasElement;
  /** 맵 한 칸을 한 픽셀로: 물이 아닌 땅(먹선을 두름) */
  land: HTMLCanvasElement;
  /** 칸마다 대표 빛깔(맵 밖 −1). 둘레 색 번짐의 씨앗 */
  cells: Int32Array;
  size: number;
  /** 떠 있는 섬: 둘레를 구름빛으로, 섬 아래에 그림자 */
  sky: number | null;
}

interface Halo {
  canvas: HTMLCanvasElement;
  /** 그림 왼쪽 위가 맵 칸 (0, 0)에서 떨어진 칸 수 */
  pad: number;
}

interface Prepared {
  mini: Mini;
  halo: Halo;
}

/** 맵 하나의 작은 그림과 둘레 색 번짐을 조각조각 굽는다(조각 사이에서 쉼). */
function* prepareSteps(id: ContinentId): Generator<void, Prepared, void> {
  const mini = id === TOWN ? yield* bakeTown() : yield* bakeHill(id);
  yield;
  const halo = yield* bakeHalo(mini);
  return { mini, halo };
}

/**
 * 언덕 맵의 작은 그림: 단, 물 깊이, 다리, 흙길, 재질 얼룩을 맵 자료와 겉모습(hillLook.ts)으로 칠한다. 새 겉모습도 저절로 맞는다.
 * 굽는 시간을 줄이려고 노이즈(얼룩 가장자리 흔들림, 넓은·잔 얼룩)는 칸마다 한 번 셈하고, 픽셀마다 고르는 것은 겉모습의 바닥 빛뿐이다.
 */
function* bakeHill(id: HillMapId): Generator<void, Mini, void> {
  const data = hillMap(id);
  const size = hillSize(data);
  const hill = new Hill(size, data.rows);
  const look: HillLook | null = data.look ? HILL_LOOKS[data.look] : null;
  const deep = data.deepSnow === true;
  const n = size * size;
  // 칸 종류(0 맵 밖, 1 땅, 2 물, 3 다리)와 단(비탈은 아래쪽 단)
  const kind = new Uint8Array(n);
  const level = new Uint8Array(n);
  const slope = new Uint8Array(n);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (hill.isOutside(x, y)) continue;
      const i = x + y * size;
      kind[i] = hill.crossingAt(x, y) !== undefined ? 3 : hill.isWater(x, y) ? 2 : 1;
      level[i] = hill.levelAt(x, y);
      slope[i] = hill.slopeAt(x, y) ? 1 : 0;
    }
  }
  // 물은 마른 땅에서 몇 칸(깊이), 땅은 물에서 몇 칸(물가), 모두 맵 끝에서 몇 칸
  yield;
  const depth = stepsFrom(size, (i) => kind[i] === 1, (i) => kind[i] >= 2, SEA_FAR);
  const shore = stepsFrom(size, (i) => kind[i] >= 2, (i) => kind[i] !== 0, 2);
  const edge = stepsFrom(size, (i) => kind[i] === 0 || i % size === 0 || i % size === size - 1 || i < size || i >= n - size, () => true, SEA_EDGE);
  // 바다: 맵 끝에 닿은 물(물길로 이어진 것까지). 땅에서 멀수록 옅어져 양피지에 번진다. 땅에 둘린 못과 냇물은 그대로.
  const sea = stepsFrom(size, (i) => kind[i] === 2 && edge[i] <= 1, (i) => kind[i] === 2, 254);
  // 맵 네모 끝(맵 밖 칸이 아니라 자료의 첫 줄·끝 줄)에 닿은 땅도 몇 칸에 걸쳐 옅게
  const border = stepsFrom(size, (i) => i % size === 0 || i % size === size - 1 || i < size || i >= n - size, () => true, LAND_EDGE);

  const span = size * SUB;
  const subs = span * span;
  yield;
  // 흙길: 작은 그림 픽셀마다 가장 가까운 길 선까지 거리(칸)
  const pathD = new Float32Array(subs).fill(99);
  const reach = data.pathHalf + 1;
  for (const line of data.paths) {
    for (let s = 1; s < line.length; s++) {
      const ax = line[s - 1][0] + 0.5;
      const ay = line[s - 1][1] + 0.5;
      const dx = line[s][0] + 0.5 - ax;
      const dy = line[s][1] + 0.5 - ay;
      const len = dx * dx + dy * dy || 1;
      const x0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - reach) * SUB));
      const x1 = Math.min(span - 1, Math.ceil((Math.max(ax, ax + dx) + reach) * SUB));
      const y0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - reach) * SUB));
      const y1 = Math.min(span - 1, Math.ceil((Math.max(ay, ay + dy) + reach) * SUB));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const gx = (px + 0.5) / SUB;
          const gy = (py + 0.5) / SUB;
          const t = clamp(((gx - ax) * dx + (gy - ay) * dy) / len, 0, 1);
          const d = Math.hypot(gx - ax - t * dx, gy - ay - t * dy);
          const k = px + py * span;
          if (d < pathD[k]) pathD[k] = d;
        }
      }
    }
  }
  // 큰길(HillMap.roads): 작은 그림 픽셀마다 길 안쪽으로 들어온 깊이(칸). 없는 맵은 셈하지 않는다.
  let roadIn: Float32Array | null = null;
  for (const { points, half } of data.roads ?? []) {
    roadIn ??= new Float32Array(subs).fill(-9);
    for (let s = 1; s < points.length; s++) {
      const [ax, ay] = points[s - 1];
      const dx = points[s][0] - ax;
      const dy = points[s][1] - ay;
      const len = dx * dx + dy * dy || 1;
      const x0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - half) * SUB));
      const x1 = Math.min(span - 1, Math.ceil((Math.max(ax, ax + dx) + half) * SUB));
      const y0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - half) * SUB));
      const y1 = Math.min(span - 1, Math.ceil((Math.max(ay, ay + dy) + half) * SUB));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const gx = (px + 0.5) / SUB;
          const gy = (py + 0.5) / SUB;
          const t = clamp(((gx - ax) * dx + (gy - ay) * dy) / len, 0, 1);
          const k = px + py * span;
          roadIn[k] = Math.max(roadIn[k], half - Math.hypot(gx - ax - t * dx, gy - ay - t * dy));
        }
      }
    }
  }
  // 재질 얼룩: 재질마다 픽셀의 값(workGround.ts soilAt과 같은 식, 흔들림을 더해 0.3을 넘으면 덮음)
  const soilOf = new Map<HillSoil, Float32Array>();
  for (const [name, cx, cy, r] of data.soils ?? []) {
    let field = soilOf.get(name);
    if (!field) soilOf.set(name, (field = new Float32Array(subs).fill(-99)));
    const x0 = Math.max(0, Math.floor((cx - r - 1) * SUB));
    const x1 = Math.min(span - 1, Math.ceil((cx + r + 1) * SUB));
    const y0 = Math.max(0, Math.floor((cy - r - 1) * SUB));
    const y1 = Math.min(span - 1, Math.ceil((cy + r + 1) * SUB));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const v = (r - Math.hypot((px + 0.5) / SUB - cx, (py + 0.5) / SUB - cy)) / Math.min(2, r);
        const k = px + py * span;
        if (v > field[k]) field[k] = v;
      }
    }
  }
  yield;
  const F = {
    stone: soilOf.get('stone'),
    dirt: soilOf.get('dirt'),
    leaf: soilOf.get('leaf'),
    dry: soilOf.get('dry'),
    sand: soilOf.get('sand'),
    gravel: soilOf.get('gravel'),
    grass: soilOf.get('grass'),
    ice: soilOf.get('ice'),
  };
  const on = (field: Float32Array | undefined, k: number, wob: number) => field !== undefined && field[k] + wob > 0.3;

  const point: LookPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, level: 0, near: 1, foot: 1, path: -1, wide: 0, fine: 0, stone: false, grass: false, dirt: false };
  const tint = look?.water ?? { shallow: SHALLOW, mid: MID, deep: DEEP };
  // 물 바닥을 달리 칠하는 겉모습(석호의 얕은 모래, 층층 논, 하늘이 비치는 소금 호수): 게임 바닥과 같은 값을 넘긴다(workGround.ts water).
  const bed = look?.water.bed;
  const wet: WaterPoint = { gx: 0, gy: 0, sx: 0, sy: 0, h: 0, at: 0, c: 0, wide: 0, fine: 0, sand: -99, stone: -99, grass: -99 };
  const bridge = look?.stoneBridge?.slab[0] ?? look?.logBridge?.bark[0] ?? WOOD;
  const snowShadow = deep ? look?.snowShadow : undefined;
  const lv = (x: number, y: number, own: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return own;
    const j = x + y * size;
    return kind[j] === 1 ? level[j] : own;
  };

  const img = new ImageData(span, span);
  const px32 = new Uint32Array(img.data.buffer);
  const cells = new Int32Array(n).fill(-1);
  const landImg = new ImageData(size, size);
  for (let y = 0; y < size; y++) {
    // 열두 줄마다 쉰다(한 조각이 1ms 안팎).
    if (y % 12 === 11) yield;
    for (let x = 0; x < size; x++) {
      const i = x + y * size;
      const what = kind[i];
      if (!what) continue;
      const own = level[i];
      // 칸마다 한 번: 얼룩 가장자리 흔들림, 길 가장자리 흔들림, 넓은·잔 얼룩, 마른 풀, 눈 결
      const cx = x + 0.5;
      const cy = y + 0.5;
      const bedHere = what === 2 && bed !== undefined;
      const wob = what === 1 || bedHere ? (noise(cx * 0.9, cy * 0.9, 36) - 0.5) * 0.9 : 0;
      const pathWob = what === 1 ? (noise(cx * 1.1, cy * 1.1, 34) - 0.5) * 0.25 : 0;
      const wide = bedHere || (what === 1 && (look || !deep)) ? noise(cx / 3.2, cy / 3.2, 31) : 0;
      const fine = bedHere || (what === 1 && (look || !deep)) ? noise(cx / 2, cy / 2, 32) : 0;
      const near = shore[i] === 1 ? 0.5 : 1;
      const dryness = what === 1 && !look && !deep ? own * 0.19 + (noise(cx / 4.2, cy / 4.2, 35) - 0.5) * 0.62 + 0.08 : 0;
      const drift = what === 1 && deep ? DRIFT[clamp(Math.round((noise(cx / 5.5, cy / 5.5, 41) * 1.5 - 0.25) * (DRIFT.length - 1)), 0, DRIFT.length - 1)] : 0;
      // 땅은 왼쪽 위가 높으면 그늘, 오른쪽 아래가 높으면 볕(단의 결이 보이게). 높은 단은 조금 밝게, 비탈은 조금 어둡게.
      const relief =
        what === 1
          ? (1 - clamp(lv(x - 1, y, own) + lv(x, y - 1, own) - lv(x + 1, y, own) - lv(x, y + 1, own), -2, 2) * 0.08) * (1 + Math.min(4, own) * 0.025) * (slope[i] ? 0.92 : 1)
          : 1;
      // 바다는 땅에서 SEA_NEAR칸까지 짙고 SEA_FAR칸 안팎에서 사라진다(경계는 노이즈로 흔들어 네모나 띠가 보이지 않게). 맵 끝에서도 한 번 더 옅게.
      // 땅과 다리는 맵 네모 끝에서 LAND_EDGE칸 안쪽까지 흔들리는 경계로 옅게.
      let alpha = 255;
      const seaHere = what === 2 && sea[i] !== 255;
      const landEdge = what !== 2 && border[i] < LAND_EDGE;
      if (seaHere || landEdge) {
        const wave = (noise(cx / 6, cy / 6, 57) - 0.5) * 2 + (noise(cx / 2.5, cy / 2.5, 58) - 0.5) * 0.8;
        let t: number;
        if (seaHere) {
          const fromLand = 1 - (depth[i] - SEA_NEAR + wave * 3.5) / (SEA_FAR - 4 - SEA_NEAR);
          const fromEdge = (edge[i] - 1 + wave * 1.5) / (SEA_EDGE - 2);
          t = clamp(Math.min(fromLand, fromEdge), 0, 1);
        } else t = clamp((border[i] - 1 + wave * 3) / (LAND_EDGE - 3), 0, 1);
        alpha = Math.round(t * t * (3 - 2 * t) * 255);
      }
      if (what === 1) landImg.data[i * 4 + 3] = alpha;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let j = 0; j < SUB; j++) {
        for (let s = 0; s < SUB; s++) {
          const px = x * SUB + s;
          const py = y * SUB + j;
          const k = px + py * span;
          let c: number;
          if (what === 3) c = bridge;
          else if (what === 2) {
            const d = depth[i] + (hash2(px, py) - 0.5) * 0.6;
            c = mix(tint.shallow, tint.mid, (d - 0.6) * 0.55);
            if (d > 2.6) c = mix(c, tint.deep, (d - 2.6) * 0.3);
            if (bedHere) {
              wet.gx = (px + 0.5) / SUB;
              wet.gy = (py + 0.5) / SUB;
              wet.sx = Math.floor(wet.gx * 16);
              wet.sy = Math.floor(wet.gy * 8);
              wet.h = hash2(wet.sx, wet.sy);
              wet.at = Math.min(1.5, depth[i] - 0.5);
              wet.c = c;
              wet.wide = wide;
              wet.fine = fine;
              wet.sand = F.sand ? F.sand[k] + wob : -99;
              wet.stone = F.stone ? F.stone[k] + wob : -99;
              wet.grass = F.grass ? F.grass[k] + wob : -99;
              c = bed(wet);
            }
            if (own > 0) c = shade(c, 1.06);
          } else {
            const path = data.pathHalf - pathD[k] + pathWob;
            if (deep) {
              if (on(F.ice, k, wob)) c = ICE;
              else if (path > 0) c = SNOW_PATH;
              else if (on(F.stone, k, wob) || on(F.gravel, k, wob) || on(F.dirt, k, wob)) c = SNOW_BARE;
              else c = drift;
              c = shade(c, 0.93 + Math.min(4, own) * 0.0175);
              if (snowShadow) {
                const t = (4 - Math.min(4, own)) / 4;
                c = mix(shade(c, 1 - t * snowShadow[0]), snowShadow[1], t * snowShadow[2]);
              }
            } else if (look) {
              const gx = (px + 0.5) / SUB;
              const gy = (py + 0.5) / SUB;
              point.gx = gx;
              point.gy = gy;
              point.sx = Math.floor(gx * 16);
              point.sy = Math.floor(gy * 8);
              point.h = hash2(point.sx, point.sy);
              point.level = own;
              point.near = near;
              point.path = path;
              point.wide = wide;
              point.fine = fine;
              point.stone = on(F.stone, k, wob);
              point.grass = on(F.grass, k, wob);
              point.dirt = on(F.dirt, k, wob);
              point.sand = on(F.sand, k, wob);
              point.gravel = on(F.gravel, k, wob);
              c = look.ground(point);
            } else if (roadIn && roadIn[k] > 0) c = ROAD;
            else if (on(F.stone, k, wob)) c = PARK.stone;
            // 풀밭(겉모습을 적지 않은 맵): workGround.ts meadowland를 재질마다 한 빛으로 줄인 것
            else if (on(F.gravel, k, wob)) c = GRAVEL;
            else if (on(F.sand, k, wob)) c = SAND;
            else if (near < 1) c = hash2(px, py) > 0.7 ? PEBBLES[0] : shade(PARK.dirt, 0.9);
            else if (path > 0 || on(F.dirt, k, wob)) c = PARK.dirt;
            else if (on(F.leaf, k, wob)) c = PARK.leaf;
            else if (dryness > 0.5 || on(F.dry, k, wob)) c = PARK.dry;
            else c = fine > 0.72 ? 0x5c963a : HILL_MEADOW[clamp(Math.floor(wide * 3), 0, 2)];
            c = shade(c, relief);
          }
          r += (c >> 16) & 255;
          g += (c >> 8) & 255;
          b += c & 255;
          // 픽셀 하나를 한 번에(작은 끝 순서: 빨강이 맨 아래 바이트)
          px32[k] = (alpha << 24) | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);
        }
      }
      const m = SUB * SUB;
      // 둘레 색 번짐은 땅과 짙은 물에서만 퍼진다(옅어진 바다까지 넣으면 번짐이 맵 네모 모양이 됨).
      if (alpha >= 140 || !seaHere) cells[i] = (Math.round(r / m) << 16) | (Math.round(g / m) << 8) | Math.round(b / m);
    }
  }
  yield;
  const art = canvasOf(span, span);
  art.getContext('2d')!.putImageData(img, 0, 0);
  const land = canvasOf(size, size);
  land.getContext('2d')!.putImageData(landImg, 0, 0);
  const sky = data.outland?.sky ? mix(data.outland.fog, 0xffffff, 0.6) : null;
  return { art, land, cells, size, sky };
}

/** 시작마을의 작은 그림: 건물 지붕, 깔린 바닥(보도블록·판석·광장 돌·흙길·꽃밭), 소품 자리 */
function* bakeTown(): Generator<void, Mini, void> {
  const size = PLAINS_SIZE;
  const span = size * SUB;
  const img = new ImageData(span, span);
  const cells = new Int32Array(size * size);
  const landImg = new ImageData(size, size);
  const floor: Record<string, number> = { g: 0x7cb04e, T: 0xcdb48f, S: 0xc2b8a6, P: 0xd6cdb8, d: PARK.dirt, f: 0x8fbf5a, m: 0xb05a44, w: 0x5aa0c8 };
  for (let y = 0; y < size; y++) {
    if (y % 16 === 15) yield;
    for (let x = 0; x < size; x++) {
      const i = x + y * size;
      const plan = townCell(x, y);
      landImg.data[i * 4 + 3] = 255;
      let c = floor[townFloorCode(x, y)] ?? floor.g;
      if (plan === 'B') c = hash2(x >> 1, y >> 1) > 0.75 ? 0x7a3e30 : 0x96483a;
      else if (plan === 'o') c = 0x6f8f4c;
      cells[i] = c;
      for (let j = 0; j < SUB; j++) {
        for (let s = 0; s < SUB; s++) {
          const o = (x * SUB + s + (y * SUB + j) * span) * 4;
          const dot = townFloorCode(x, y) === 'f' && hash2(x * SUB + s, y * SUB + j) > 0.8 ? 0xf2d27a : c;
          img.data[o] = (dot >> 16) & 255;
          img.data[o + 1] = (dot >> 8) & 255;
          img.data[o + 2] = dot & 255;
          img.data[o + 3] = 255;
        }
      }
    }
  }
  const art = canvasOf(span, span);
  art.getContext('2d')!.putImageData(img, 0, 0);
  const land = canvasOf(size, size);
  land.getContext('2d')!.putImageData(landImg, 0, 0);
  return { art, land, cells, size, sky: null };
}

/**
 * 둘레 색 번짐과 안개를 걷는 가면(한 장): 맵 끝의 빛깔을 바깥으로 이어 칠하고, 땅에서 멀어질수록 옅어진다.
 * 맵 칸 Q칸을 한 픽셀로 셈하고(가까운 씨앗의 빛을 함께 옮기는 거리 셈), 그릴 때 부드럽게 늘린다.
 */
function* bakeHalo(mini: Mini): Generator<void, Halo, void> {
  const pad = Math.ceil(REACH / Q) + 1;
  const inner = Math.ceil(mini.size / Q);
  const w = inner + pad * 2;
  const dist = new Float32Array(w * w).fill(Infinity);
  const color = new Int32Array(w * w);
  for (let py = 0; py < inner; py++) {
    for (let px = 0; px < inner; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let y = py * Q; y < Math.min(mini.size, py * Q + Q); y++) {
        for (let x = px * Q; x < Math.min(mini.size, px * Q + Q); x++) {
          const c = mini.cells[x + y * mini.size];
          if (c < 0) continue;
          r += (c >> 16) & 255;
          g += (c >> 8) & 255;
          b += c & 255;
          count++;
        }
      }
      if (!count) continue;
      const k = px + pad + (py + pad) * w;
      dist[k] = 0;
      color[k] = (Math.round(r / count) << 16) | (Math.round(g / count) << 8) | Math.round(b / count);
    }
  }
  yield;
  // 앞뒤 두 번 훑는 거리 셈(대각선 √2). 가장 가까운 씨앗의 빛을 함께 옮긴다.
  const relax = (k: number, j: number, step: number) => {
    if (dist[j] + step < dist[k]) {
      dist[k] = dist[j] + step;
      color[k] = color[j];
    }
  };
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const k = x + y * w;
      if (x > 0) relax(k, k - 1, 1);
      if (y > 0) {
        relax(k, k - w, 1);
        if (x > 0) relax(k, k - w - 1, Math.SQRT2);
        if (x < w - 1) relax(k, k - w + 1, Math.SQRT2);
      }
    }
  }
  for (let y = w - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const k = x + y * w;
      if (x < w - 1) relax(k, k + 1, 1);
      if (y < w - 1) {
        relax(k, k + w, 1);
        if (x < w - 1) relax(k, k + w + 1, Math.SQRT2);
        if (x > 0) relax(k, k + w - 1, Math.SQRT2);
      }
    }
  }
  yield;
  // 옮긴 빛깔이 줄무늬로 뻗지 않게 가로·세로로 두 번 고르게 섞는다(반지름 2픽셀).
  const rgb = new Float32Array(w * w * 3);
  for (let k = 0; k < w * w; k++) {
    rgb[k * 3] = (color[k] >> 16) & 255;
    rgb[k * 3 + 1] = (color[k] >> 8) & 255;
    rgb[k * 3 + 2] = color[k] & 255;
  }
  const tmp = new Float32Array(rgb.length);
  const blur = (from: Float32Array, to: Float32Array, dx: number, dy: number) => {
    for (let y = 0; y < w; y++) {
      for (let x = 0; x < w; x++) {
        let r = 0;
        let g = 0;
        let b = 0;
        let count = 0;
        for (let d = -2; d <= 2; d++) {
          const nx = x + dx * d;
          const ny = y + dy * d;
          if (nx < 0 || ny < 0 || nx >= w || ny >= w || !Number.isFinite(dist[nx + ny * w])) continue;
          const j = (nx + ny * w) * 3;
          r += from[j];
          g += from[j + 1];
          b += from[j + 2];
          count++;
        }
        const k = (x + y * w) * 3;
        to[k] = count ? r / count : from[k];
        to[k + 1] = count ? g / count : from[k + 1];
        to[k + 2] = count ? b / count : from[k + 2];
      }
    }
  };
  for (let pass = 0; pass < 2; pass++) {
    blur(rgb, tmp, 1, 0);
    blur(tmp, rgb, 0, 1);
    yield;
  }
  const img = new ImageData(w, w);
  const full = (REACH * 0.3) / Q;
  const end = REACH / Q;
  for (let k = 0; k < w * w; k++) {
    const d = dist[k];
    if (d >= end) continue;
    const t = d <= full ? 0 : (d - full) / (end - full);
    const a = 1 - t * t * (3 - 2 * t);
    const c = mini.sky ?? mix((Math.round(rgb[k * 3]) << 16) | (Math.round(rgb[k * 3 + 1]) << 8) | Math.round(rgb[k * 3 + 2]), CREAM, 0.28);
    img.data[k * 4] = (c >> 16) & 255;
    img.data[k * 4 + 1] = (c >> 8) & 255;
    img.data[k * 4 + 2] = c & 255;
    img.data[k * 4 + 3] = Math.round(a * 255);
  }
  const canvas = canvasOf(w, w);
  canvas.getContext('2d')!.putImageData(img, 0, 0);
  return { canvas, pad: pad * Q };
}

/** 작은 무늬(값 노이즈)를 낮은 해상도로 만들어 부드럽게 늘린 한 장 */
function softNoise(w: number, h: number, cell: number, rgb: readonly [number, number, number], alphaMax: number, seed: number, cut?: (v: number) => number) {
  const sw = Math.ceil(w / cell) + 2;
  const sh = Math.ceil(h / cell) + 2;
  const random = rng(seed);
  const img = new ImageData(sw, sh);
  for (let i = 0; i < sw * sh; i++) {
    const v = random();
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = Math.round((cut ? cut(v) : v) * alphaMax * 255);
  }
  const small = canvasOf(sw, sh);
  small.getContext('2d')!.putImageData(img, 0, 0);
  return { small, sw, sh, cell };
}

/**
 * 구름 덩이: 값 노이즈 두 겹(둘째 겹은 비스듬히 돌려 격자 결이 보이지 않게)을 4픽셀 격자로 셈하고 문턱을 넘는 곳만 남긴 낮은 해상도 그림.
 * 그릴 때 4배로 부드럽게 늘린다.
 */
function puffs(w: number, h: number, cell: number, seed: number, alpha: number) {
  const step = 4;
  const lw = Math.ceil(w / step) + 1;
  const lh = Math.ceil(h / step) + 1;
  const big = step / cell;
  const fine = big * 2.1;
  const cos = Math.cos(0.62);
  const sin = Math.sin(0.62);
  const img = new ImageData(lw, lh);
  for (let y = 0; y < lh; y++) {
    for (let x = 0; x < lw; x++) {
      const n = noise(x * big, y * big, seed) * 0.62 + noise((x * cos - y * sin) * fine + 17.3, (x * sin + y * cos) * fine + 5.1, seed + 50) * 0.38;
      const o = (x + y * lw) * 4;
      img.data[o] = 251;
      img.data[o + 1] = 251;
      img.data[o + 2] = 248;
      img.data[o + 3] = Math.round(clamp((n - 0.45) * 3.6, 0, 1) * alpha * 255);
    }
  }
  const small = canvasOf(lw, lh);
  small.getContext('2d')!.putImageData(img, 0, 0);
  return { small, step };
}

let grainTile: HTMLCanvasElement | null = null;
/** 종이 결 한 장(128px, 반복해 깐다) */
function grain() {
  if (grainTile) return grainTile;
  const size = 128;
  const img = new ImageData(size, size);
  const random = rng(5);
  for (let i = 0; i < size * size; i++) {
    img.data[i * 4] = 120;
    img.data[i * 4 + 1] = 84;
    img.data[i * 4 + 2] = 44;
    img.data[i * 4 + 3] = Math.round(random() * 22);
  }
  grainTile = canvasOf(size, size);
  grainTile.getContext('2d')!.putImageData(img, 0, 0);
  return grainTile;
}

function compass(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const tip = (len: number, a: number): [number, number] => [x + Math.sin(a) * len, y - Math.cos(a) * len];
  g.save();
  g.strokeStyle = 'rgba(70,44,22,0.85)';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x, y, r * 0.62, 0, Math.PI * 2);
  g.stroke();
  for (let n = 0; n < 8; n++) {
    const a = (n * Math.PI) / 4;
    const len = n % 2 ? r * 0.55 : r;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(...tip(len, a));
      g.lineTo(...tip(r * 0.16, a + (side * Math.PI) / 4));
      g.closePath();
      // 북쪽 바늘만 빨강(글자 없음)
      g.fillStyle = n === 0 ? (side < 0 ? '#9c2412' : '#c8432a') : side < 0 ? 'rgba(70,44,22,0.9)' : 'rgba(232,213,172,0.95)';
      g.fill();
      g.stroke();
    }
  }
  g.restore();
}

export interface WorldMapState {
  /** 지금 맵 id(언덕 맵이나 시작마을) */
  now: string;
  me: Tile;
  /** 다녀온 언덕 맵 id(지금 맵 포함) */
  visited: ReadonlySet<string>;
}

interface Frame {
  small: boolean;
  /** 대륙 좌표 → 그림판 픽셀 */
  k: number;
  u0: number;
  v0: number;
  /** 그림판 크기와 창 몸통 크기 */
  w: number;
  h: number;
  bw: number;
  bh: number;
}

export class WorldMap {
  private readonly root: HTMLElement;
  private readonly count: HTMLElement;
  private readonly body: HTMLElement;
  /** 끌어서 옮기는 판(밑그림·덧그림·이름) */
  private readonly sheet: HTMLElement;
  private readonly base: HTMLCanvasElement;
  private readonly over: HTMLCanvasElement;
  private readonly names: HTMLElement;
  private open = false;
  private state: WorldMapState | null = null;
  private frame: Frame | null = null;
  /** 밑그림을 마지막으로 구운 조건(다녀온 목록, 지금 맵, 크기). 같으면 굽지 않는다. */
  private baseKey = '';
  /** 마지막으로 그린 노란 네모(지울 자리) */
  private meBox: [number, number, number, number] | null = null;
  /** 맵마다 한 번 구운 작은 그림과 둘레 색 번짐, 굽는 중인 것, 미리 구울 차례 */
  private readonly ready = new Map<ContinentId, Prepared>();
  private readonly pending = new Map<ContinentId, Generator<void, Prepared, void>>();
  private queue: ContinentId[] = [];
  private idle = 0;
  /** 끌어서 옮긴 만큼(픽셀, 0 이하) */
  private pan = { x: 0, y: 0 };
  private drag: { id: number; x: number; y: number; px: number; py: number } | null = null;
  private panFrame = 0;
  /** 확인용: 마지막 밑그림 굽기, 그 안에서 기다리지 못하고 바로 구운 작은 그림(ms), 쉬는 틈에 미리 구운 시간의 합과 가장 긴 한 조각(ms) */
  lastBakeMs = 0;
  lastMiniMs = 0;
  prepMs = 0;
  prepLongest = 0;
  /** 확인용: 밑그림 굽기의 차례마다 걸린 시간(ms) */
  lastParts: Record<string, number> = {};
  onToggle: ((open: boolean) => void) | null = null;

  constructor(parent: HTMLElement) {
    // 창 틀·머리·닫기 단추는 지역 전체지도(.chapter-map)와 같은 모양과 자리다.
    this.root = element('chapter-map world-map', parent);
    this.root.hidden = true;
    const head = element('chapter-map-head', this.root);
    this.count = element('world-map-count', head);
    element('world-map-title', head).textContent = '대륙 지도';
    const close = element('chapter-map-close', head, 'button') as HTMLButtonElement;
    close.type = 'button';
    close.tabIndex = -1;
    close.title = '닫기';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    this.body = element('chapter-map-body world-map-body', this.root);
    this.sheet = element('world-map-sheet', this.body);
    this.base = element('world-map-canvas', this.sheet, 'canvas') as HTMLCanvasElement;
    this.over = element('world-map-canvas', this.sheet, 'canvas') as HTMLCanvasElement;
    this.names = element('world-map-names', this.sheet);
    this.body.addEventListener('pointerdown', (e) => this.dragStart(e));
    this.body.addEventListener('pointermove', (e) => this.dragMove(e));
    this.body.addEventListener('pointerup', (e) => this.dragEnd(e));
    this.body.addEventListener('pointercancel', (e) => this.dragEnd(e));
    window.addEventListener('resize', () => {
      if (this.open && this.state) this.render(this.state, true);
    });
  }

  get isOpen() {
    return this.open;
  }

  /** 연다. 이미 열려 있으면 지금 상태로 맞춘다. */
  show(state: WorldMapState) {
    if (!this.spotOf(state.now)) return;
    const opening = !this.open;
    if (opening) {
      this.open = true;
      sound.play('ui_open');
      this.root.hidden = false;
      this.onToggle?.(true);
    }
    this.render(state, opening);
  }

  /** 열려 있을 때 상태가 바뀌었다(GameScene이 바뀐 것이 있을 때만 부름). */
  update(state: WorldMapState) {
    if (!this.open) return;
    if (!this.spotOf(state.now)) {
      this.close();
      return;
    }
    this.render(state, state.now !== this.state?.now);
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.drag = null;
    sound.play('ui_close');
    this.root.hidden = true;
    this.onToggle?.(false);
  }

  private spotOf(id: string) {
    return isHillMap(id) || id === TOWN ? continent().spots.get(id as ContinentId) : undefined;
  }

  /** 창 크기에 맞춰 배율을 정하고, 밑그림이 달라졌을 때만 굽는다. 덧그림(나)은 늘 다시 그린다. */
  private render(state: WorldMapState, center: boolean) {
    this.state = state;
    const land = continent();
    const small = matchMedia(PHONE_QUERY).matches;
    const bw = this.body.clientWidth;
    const bh = this.body.clientHeight;
    if (bw < 10 || bh < 10) return;
    const U = land.u1 - land.u0;
    const V = land.v1 - land.v0;
    const cu = (land.u0 + land.u1) / 2;
    const cv = (land.v0 + land.v1) / 2;
    let k: number;
    let w: number;
    let h: number;
    if (small) {
      k = PHONE_SCALE;
      w = Math.max(bw, Math.ceil(U * k + PHONE_MARGIN * 2));
      h = Math.max(bh, Math.ceil(V * k + PHONE_MARGIN * 2));
    } else {
      k = Math.min((bw - PC_MARGIN * 2) / U, (bh - PC_MARGIN * 2) / V);
      w = bw;
      h = bh;
    }
    const frame: Frame = { small, k, u0: cu - w / 2 / k, v0: cv - h / 2 / k, w, h, bw, bh };
    const seen = [...state.visited].filter((id) => land.spots.has(id as ContinentId));
    const visited = new Set<ContinentId>([...seen, TOWN] as ContinentId[]);
    if (isHillMap(state.now)) visited.add(state.now);
    const key = `${w}x${h}|${k.toFixed(4)}|${state.now}|${[...visited].sort().join(',')}`;
    if (key !== this.baseKey) {
      this.frame = frame;
      this.bake(land, frame, visited, state.now);
      this.baseKey = key;
      const n = [...visited].filter((id) => id !== TOWN).length;
      this.count.textContent = `다녀온 곳 ${n}`;
    }
    if (center) this.centerOn(state);
    this.paintMe(state);
  }

  /** 휴대폰: 지금 있는 곳을 가운데로(끌 수 있는 범위 안에서) */
  private centerOn(state: WorldMapState) {
    const f = this.frame;
    const spot = this.spotOf(state.now);
    if (!f || !spot) return;
    const x = (spot.ox + state.me.x + 0.5 - f.u0) * f.k;
    const y = (spot.oy + state.me.y + 0.5 - f.v0) * f.k;
    this.setPan(f.bw / 2 - x, f.bh / 2 - y);
  }

  private setPan(x: number, y: number) {
    const f = this.frame;
    if (!f) return;
    this.pan = { x: Math.round(clamp(x, f.bw - f.w, 0)), y: Math.round(clamp(y, f.bh - f.h, 0)) };
    this.sheet.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px)`;
  }

  // ───────── 끌기(그림판이 창보다 클 때만: 휴대폰) ─────────
  private dragStart(e: PointerEvent) {
    const f = this.frame;
    if (!f || (f.w <= f.bw && f.h <= f.bh) || this.drag) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y };
    this.body.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  private dragMove(e: PointerEvent) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const x = d.px + e.clientX - d.x;
    const y = d.py + e.clientY - d.y;
    // 손가락 움직임은 화면 그리기 한 번에 한 번만 옮긴다.
    if (this.panFrame) cancelAnimationFrame(this.panFrame);
    this.panFrame = requestAnimationFrame(() => {
      this.panFrame = 0;
      this.setPan(x, y);
    });
  }

  private dragEnd(e: PointerEvent) {
    if (this.drag?.id !== e.pointerId) return;
    this.drag = null;
    if (this.body.hasPointerCapture(e.pointerId)) this.body.releasePointerCapture(e.pointerId);
  }

  /**
   * 다녀온 맵의 작은 그림과 둘레 색 번짐을 게임이 쉬는 틈에 조금씩 미리 굽는다(지도를 처음 열 때 기다리지 않게).
   * 한 조각은 1ms 안팎이고, 쉬는 틈이 2ms보다 짧으면 다음 틈으로 미룬다. 이미 구운 맵은 다시 굽지 않는다.
   */
  prepare(ids: Iterable<string>) {
    for (const id of ids) {
      if (!this.spotOf(id)) continue;
      const spot = id as ContinentId;
      if (!this.ready.has(spot) && !this.queue.includes(spot)) this.queue.push(spot);
    }
    this.schedule();
  }

  private schedule() {
    if (this.idle || !this.queue.length) return;
    const run = (left: () => number) => {
      this.idle = 0;
      while (this.queue.length && left() > 2) {
        const t0 = performance.now();
        this.step(this.queue[0]);
        const spent = performance.now() - t0;
        this.prepMs += spent;
        this.prepLongest = Math.max(this.prepLongest, spent);
      }
      this.schedule();
    };
    if (typeof requestIdleCallback === 'function') this.idle = requestIdleCallback((d) => run(() => d.timeRemaining()));
    // 쉬는 틈을 알려 주지 않는 브라우저(iOS Safari 등): 0.1초마다 3ms까지
    else
      this.idle = window.setTimeout(() => {
        const end = performance.now() + 3;
        run(() => end - performance.now());
      }, 100);
  }

  /** 한 조각 굽는다. 그 맵을 다 구웠으면 true */
  private step(id: ContinentId) {
    let job = this.pending.get(id);
    if (!job) this.pending.set(id, (job = prepareSteps(id)));
    const next = job.next();
    if (!next.done) return false;
    this.pending.delete(id);
    this.ready.set(id, next.value);
    this.queue = this.queue.filter((q) => q !== id);
    return true;
  }

  /** 다 구운 것을 돌려준다. 아직이면 남은 조각을 바로 굽는다. */
  private prepared(id: ContinentId) {
    let done = this.ready.get(id);
    if (!done) {
      const t0 = performance.now();
      while (!this.step(id));
      this.lastMiniMs += performance.now() - t0;
      done = this.ready.get(id)!;
    }
    return done;
  }

  /** 밑그림: 종이 → 둘레 색 → 안개 → 길 → 맵 → 종이 결·테두리·나침반, 그리고 이름(DOM) */
  private bake(land: Continent, f: Frame, visited: ReadonlySet<ContinentId>, now: string) {
    const t0 = performance.now();
    this.lastMiniMs = 0;
    this.lastParts = {};
    let tp = t0;
    const lap = (name: string) => {
      const now = performance.now();
      this.lastParts[name] = Math.round((now - tp) * 10) / 10;
      tp = now;
    };
    const { w, h, k } = f;
    const X = (u: number) => (u - f.u0) * k;
    const Y = (v: number) => (v - f.v0) * k;
    for (const c of [this.base, this.over]) {
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    this.sheet.style.width = `${w}px`;
    this.sheet.style.height = `${h}px`;
    this.meBox = null;
    const g = this.base.getContext('2d')!;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const spots = [...visited].map((id) => land.spots.get(id)).filter((s): s is ContinentSpot => s !== undefined);

    // 종이
    g.fillStyle = C.paper;
    g.fillRect(0, 0, w, h);
    for (const [cell, rgb, a, seed] of [
      [90, [150, 104, 52], 0.22, 11],
      [30, [255, 246, 222], 0.25, 12],
      [10, [140, 96, 50], 0.1, 13],
    ] as const) {
      const n = softNoise(w, h, cell, rgb, a, seed);
      g.drawImage(n.small, -cell, -cell, n.sw * cell, n.sh * cell);
    }
    g.fillStyle = g.createPattern(grain(), 'repeat')!;
    g.fillRect(0, 0, w, h);
    lap('paper');

    // 둘레 색(다녀온 맵 둘레의 땅이 이어져 보이게, 옅게)과 안개를 걷는 가면
    const reveal = canvasOf(w, h);
    const rg = reveal.getContext('2d')!;
    rg.imageSmoothingQuality = 'high';
    g.globalAlpha = 0.55;
    for (const s of spots) {
      const { halo } = this.prepared(s.id);
      const x = X(s.ox - halo.pad);
      const y = Y(s.oy - halo.pad);
      const size = halo.canvas.width * Q * k;
      g.drawImage(halo.canvas, x, y, size, size);
      rg.drawImage(halo.canvas, x, y, size, size);
    }
    g.globalAlpha = 1;
    lap('halo');

    // 안개: 대륙 전체를 고르게 덮고 다녀온 곳 둘레만 걷힌다(구름 덩이와 그 밑 옅은 그늘).
    const fog = canvasOf(w, h);
    const fg = fog.getContext('2d')!;
    fg.imageSmoothingQuality = 'high';
    fg.fillStyle = 'rgba(238,236,228,0.55)';
    fg.fillRect(0, 0, w, h);
    for (const [cell, seed, alpha] of [
      [f.small ? 52 : 46, 21, 1],
      [f.small ? 22 : 19, 22, 0.6],
    ] as const) {
      const p = puffs(w, h, cell, seed, alpha);
      const pw = p.small.width * p.step;
      const ph = p.small.height * p.step;
      const shadow = canvasOf(p.small.width, p.small.height);
      const sg = shadow.getContext('2d')!;
      sg.drawImage(p.small, 0, 0);
      sg.globalCompositeOperation = 'source-in';
      sg.fillStyle = 'rgba(118,114,120,0.28)';
      sg.fillRect(0, 0, shadow.width, shadow.height);
      fg.drawImage(shadow, 2, 3, pw, ph);
      fg.drawImage(p.small, 0, 0, pw, ph);
    }
    fg.globalCompositeOperation = 'destination-out';
    fg.drawImage(reveal, 0, 0);
    fg.drawImage(reveal, 0, 0);
    g.globalAlpha = 0.9;
    g.drawImage(fog, 0, 0);
    g.globalAlpha = 1;
    lap('fog');

    // 길: 두 맵을 모두 다녀왔을 때만 점선으로
    g.save();
    g.setLineDash(f.small ? [4, 3] : [5, 3]);
    g.lineWidth = f.small ? 1.6 : 1.8;
    g.strokeStyle = C.road;
    g.lineCap = 'round';
    for (const road of land.roads) {
      if (!visited.has(road.a) || !visited.has(road.b)) continue;
      const a = { x: X(road.from.x), y: Y(road.from.y) };
      const b = { x: X(road.to.x), y: Y(road.to.y) };
      const bend = Math.max(8, Math.hypot(b.x - a.x, b.y - a.y) * 0.4);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.bezierCurveTo(a.x + road.out[0] * bend, a.y + road.out[1] * bend, b.x + road.into[0] * bend, b.y + road.into[1] * bend, b.x, b.y);
      g.stroke();
    }
    g.restore();
    lap('roads');

    // 맵: 떠 있는 섬은 그림자 먼저, 그 위에 작은 그림, 땅 둘레 먹선
    const scratch = canvasOf(8, 8);
    const sc = scratch.getContext('2d')!;
    for (const s of spots) {
      const m = this.prepared(s.id).mini;
      const x = X(s.ox);
      const y = Y(s.oy);
      const size = m.size * k;
      if (m.sky !== null) {
        scratch.width = Math.ceil(size);
        scratch.height = Math.ceil(size);
        sc.drawImage(m.land, 0, 0, size, size);
        sc.globalCompositeOperation = 'source-in';
        sc.fillStyle = 'rgba(70,90,110,0.35)';
        sc.fillRect(0, 0, scratch.width, scratch.height);
        sc.globalCompositeOperation = 'source-over';
        g.drawImage(scratch, x + 3 * (k + 0.5), y + 5 * (k + 0.5));
      }
      g.drawImage(m.art, x, y, size, size);
      scratch.width = Math.ceil(size) + 4;
      scratch.height = Math.ceil(size) + 4;
      sc.imageSmoothingEnabled = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sc.drawImage(m.land, 2 + dx, 2 + dy, size, size);
      sc.globalCompositeOperation = 'destination-out';
      sc.drawImage(m.land, 2, 2, size, size);
      sc.globalCompositeOperation = 'source-in';
      sc.fillStyle = C.ink;
      sc.fillRect(0, 0, scratch.width, scratch.height);
      sc.globalCompositeOperation = 'source-over';
      g.drawImage(scratch, x - 2, y - 2);
    }
    lap('maps');

    // 종이에 칠한 느낌(종이 결을 얇게 곱함), 가장자리 그늘과 테두리, 나침반
    const paper = softNoise(w, h, 40, [214, 190, 150], 0.6, 31);
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.35;
    g.drawImage(paper.small, -40, -40, paper.sw * 40, paper.sh * 40);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const shadeEdge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.58);
    shadeEdge.addColorStop(0, 'rgba(110,70,30,0)');
    shadeEdge.addColorStop(1, 'rgba(110,70,30,0.42)');
    g.fillStyle = shadeEdge;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(92,58,28,0.6)';
    g.lineWidth = 2;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.lineWidth = 1;
    g.strokeRect(10.5, 10.5, w - 21, h - 21);
    if (f.small) {
      g.globalAlpha = 0.8;
      compass(g, 30, 32, 14);
      g.globalAlpha = 1;
    } else compass(g, 42, h - 44, 22);

    lap('finish');
    this.placeNames(spots, f, now, g);
    this.over.getContext('2d')!.clearRect(0, 0, w, h);
    lap('names');
    this.lastBakeMs = performance.now() - t0;
  }

  /** 다녀온 맵의 이름: 맵 위, 아래, 안쪽 위 차례로 다른 이름과 겹치지 않는 자리에 단다. 지금 맵은 진한 빨강. */
  private placeNames(spots: ContinentSpot[], f: Frame, now: string, g: CanvasRenderingContext2D) {
    const size = f.small ? 12 : 13;
    g.font = `bold ${size}px ${FONT}`;
    const taken: [number, number, number, number][] = [];
    const hit = (b: [number, number, number, number]) => taken.some((t) => b[0] < t[2] && t[0] < b[2] && b[1] < t[3] && t[1] < b[3]);
    const list = document.createElement('div');
    for (const s of spots) {
      const name = s.id === TOWN ? '시작마을' : hillMap(s.id).info.name;
      const tw = g.measureText(name).width;
      const left = (s.ox + s.x0 - f.u0) * f.k;
      const right = (s.ox + s.x1 + 1 - f.u0) * f.k;
      const top = (s.oy + s.y0 - f.v0) * f.k;
      const bottom = (s.oy + s.y1 + 1 - f.v0) * f.k;
      const cx = clamp((left + right) / 2, tw / 2 + 14, f.w - tw / 2 - 14);
      const tries = [top - 6, bottom + size + 4, top + size + 4];
      const base = tries.find((y) => !hit([cx - tw / 2 - 3, y - size - 2, cx + tw / 2 + 3, y + 3]) && y - size > 2 && y < f.h - 2) ?? tries[0];
      taken.push([cx - tw / 2 - 3, base - size - 2, cx + tw / 2 + 3, base + 3]);
      const label = element(`world-map-name${s.id === now ? ' now' : ''}`, list, 'span');
      label.textContent = name;
      label.style.left = `${Math.round(cx)}px`;
      label.style.top = `${Math.round(base - size)}px`;
      label.style.fontSize = `${size}px`;
    }
    this.names.replaceChildren(...list.childNodes);
  }

  /** 노란 네모(나): 예전 자리만 지우고 새 자리에 그린다. */
  private paintMe(state: WorldMapState) {
    const f = this.frame;
    const spot = this.spotOf(state.now);
    if (!f || !spot) return;
    const g = this.over.getContext('2d')!;
    if (this.meBox) g.clearRect(...this.meBox);
    const s = f.small ? 7 : 6;
    const x = Math.round((spot.ox + state.me.x + 0.5 - f.u0) * f.k);
    const y = Math.round((spot.oy + state.me.y + 0.5 - f.v0) * f.k);
    const half = Math.floor(s / 2);
    g.fillStyle = C.edge;
    g.fillRect(x - half - 1, y - half - 1, s + 2, s + 2);
    g.fillStyle = C.me;
    g.fillRect(x - half, y - half, s, s);
    this.meBox = [x - half - 2, y - half - 2, s + 4, s + 4];
  }
}

/** 이 맵에서 대륙 지도를 여는지(언덕 맵과 시작마을) */
export function worldMapHere(id: string) {
  return isHillMap(id) || id === TOWN;
}

