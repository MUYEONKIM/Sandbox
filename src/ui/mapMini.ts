import { HILL_LOOKS, type HillLook, type LookPoint, type WaterPoint } from '../art/hillLook';
import { hash2 } from '../art/pixels';
import { DEEP, HILL_MEADOW, MID, noise, PEBBLES, SHALLOW } from '../art/workGround';
import { PLAINS_SIZE } from '../config';
import { TOWN, type ContinentId } from '../game/continent';
import { builtCells, hillMap, hillSize, type HillMapId, type HillSoil } from '../game/hillMaps';
import { Hill } from '../game/terrain';
import { townCell, townFloorCode } from '../game/townPlan';

/**
 * 지도에 올리는 맵 작은 그림(2026-12-25, 대륙 지도 worldMap.ts에서 떼어 냄): 맵 자료와 겉모습으로 그 맵의 실제 땅 모양과 색을 굽는다.
 * 대륙 지도와 도시 지도가 함께 쓴다. 적는 것이 없으면(MiniOptions) 대륙 지도의 예전 그림 그대로다.
 */

/** 굽는 방법. 적지 않은 값은 대륙 지도의 것이다. */
export interface MiniOptions {
  /** 맵 한 칸을 sub × sub 픽셀로 굽는다(기본 1). */
  sub?: number;
  /** 바닥 종류(hillMaps.ts built)를 겉모습에 넘긴다: 차도, 보도, 광장처럼 칸 값으로 칠하는 바닥이 그려진다. */
  built?: boolean;
  /** false면 맵 끝과 바다를 옅게 번지게 하지 않고 또렷이 자른다. */
  fade?: boolean;
  /** false면 둘레 색 번짐을 굽지 않는다(halo는 null). */
  halo?: boolean;
}

/** 둘레 색 번짐: 맵 칸 Q칸을 한 픽셀로, 땅에서 REACH칸까지 번진다. */
export const Q = 4;
const REACH = 54;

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

export function mix(a: number, b: number, t: number) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
  const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
  return (r << 16) | (g << 8) | Math.round((a & 255) * (1 - k) + (b & 255) * k);
}
export function shade(c: number, f: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  return (r << 16) | (g << 8) | Math.min(255, Math.round((c & 255) * f));
}
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** 같은 씨앗이면 늘 같은 수(종이 결과 구름이 열 때마다 바뀌지 않게) */
export function rng(seed: number) {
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
export interface Mini {
  /** 맵 한 칸을 sub × sub 픽셀로. 맵 밖은 비어 있다. */
  art: HTMLCanvasElement;
  /** 맵 한 칸을 한 픽셀로: 물이 아닌 땅(먹선을 두름) */
  land: HTMLCanvasElement;
  /** 칸마다 대표 빛깔(맵 밖 −1). 둘레 색 번짐의 씨앗 */
  cells: Int32Array;
  size: number;
  /** 떠 있는 섬: 둘레를 구름빛으로, 섬 아래에 그림자 */
  sky: number | null;
}

export interface Halo {
  canvas: HTMLCanvasElement;
  /** 그림 왼쪽 위가 맵 칸 (0, 0)에서 떨어진 칸 수 */
  pad: number;
}

export interface Prepared {
  mini: Mini;
  /** 둘레 색 번짐. 굽지 않게 했으면(MiniOptions.halo) null */
  halo: Halo | null;
}

/** 맵 하나의 작은 그림과 둘레 색 번짐을 조각조각 굽는다(조각 사이에서 쉼). */
export function* prepareSteps(id: ContinentId, { sub = 1, built = false, fade = true, halo = true }: MiniOptions = {}): Generator<void, Prepared, void> {
  const mini = id === TOWN ? yield* bakeTown(sub) : yield* bakeHill(id, sub, built, fade);
  yield;
  return { mini, halo: halo ? yield* bakeHalo(mini) : null };
}

/**
 * 언덕 맵의 작은 그림: 단, 물 깊이, 다리, 흙길, 재질 얼룩을 맵 자료와 겉모습(hillLook.ts)으로 칠한다. 새 겉모습도 저절로 맞는다.
 * 굽는 시간을 줄이려고 노이즈(얼룩 가장자리 흔들림, 넓은·잔 얼룩)는 칸마다 한 번 셈하고, 픽셀마다 고르는 것은 겉모습의 바닥 빛뿐이다.
 */
function* bakeHill(id: HillMapId, sub: number, useBuilt: boolean, fade: boolean): Generator<void, Mini, void> {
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

  const span = size * sub;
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
      const x0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - reach) * sub));
      const x1 = Math.min(span - 1, Math.ceil((Math.max(ax, ax + dx) + reach) * sub));
      const y0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - reach) * sub));
      const y1 = Math.min(span - 1, Math.ceil((Math.max(ay, ay + dy) + reach) * sub));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const gx = (px + 0.5) / sub;
          const gy = (py + 0.5) / sub;
          const t = clamp(((gx - ax) * dx + (gy - ay) * dy) / len, 0, 1);
          const d = Math.hypot(gx - ax - t * dx, gy - ay - t * dy);
          const k = px + py * span;
          if (d < pathD[k]) pathD[k] = d;
        }
      }
    }
    // 한 칸을 여러 픽셀로 구울 때는 길 한 줄마다 쉰다(길이 많은 맵에서 이 셈이 한 조각에 몰리지 않게).
    if (sub > 1) yield;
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
      const x0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - half) * sub));
      const x1 = Math.min(span - 1, Math.ceil((Math.max(ax, ax + dx) + half) * sub));
      const y0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - half) * sub));
      const y1 = Math.min(span - 1, Math.ceil((Math.max(ay, ay + dy) + half) * sub));
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const gx = (px + 0.5) / sub;
          const gy = (py + 0.5) / sub;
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
    const x0 = Math.max(0, Math.floor((cx - r - 1) * sub));
    const x1 = Math.min(span - 1, Math.ceil((cx + r + 1) * sub));
    const y0 = Math.max(0, Math.floor((cy - r - 1) * sub));
    const y1 = Math.min(span - 1, Math.ceil((cy + r + 1) * sub));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const v = (r - Math.hypot((px + 0.5) / sub - cx, (py + 0.5) / sub - cy)) / Math.min(2, r);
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

  const rest = Math.max(1, Math.round(12 / (sub * sub)));
  // 바닥 종류(차도, 보도 같은 칸 값): 넘기게 했을 때만 겉모습에 준다.
  const kinds = useBuilt ? builtCells(data, size) : null;
  const img = new ImageData(span, span);
  const px32 = new Uint32Array(img.data.buffer);
  const cells = new Int32Array(n).fill(-1);
  const landImg = new ImageData(size, size);
  for (let y = 0; y < size; y++) {
    // 열두 줄마다 쉰다(한 조각이 1ms 안팎). 한 칸을 여러 픽셀로 구울 때는 그만큼 자주 쉰다.
    if (y % rest === rest - 1) yield;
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
      if (fade && (seaHere || landEdge)) {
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
      for (let j = 0; j < sub; j++) {
        for (let s = 0; s < sub; s++) {
          const px = x * sub + s;
          const py = y * sub + j;
          const k = px + py * span;
          let c: number;
          if (what === 3) c = bridge;
          else if (what === 2) {
            const d = depth[i] + (hash2(px, py) - 0.5) * 0.6;
            c = mix(tint.shallow, tint.mid, (d - 0.6) * 0.55);
            if (d > 2.6) c = mix(c, tint.deep, (d - 2.6) * 0.3);
            if (bedHere) {
              wet.gx = (px + 0.5) / sub;
              wet.gy = (py + 0.5) / sub;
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
              const gx = (px + 0.5) / sub;
              const gy = (py + 0.5) / sub;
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
              if (data.plazas) point.court = data.plazas.find((p) => Math.hypot(gx - p.x, gy - p.y) < p.r) ?? null;
              if (kinds) point.built = kinds[i];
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
      const m = sub * sub;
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
function* bakeTown(sub: number): Generator<void, Mini, void> {
  const size = PLAINS_SIZE;
  const span = size * sub;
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
      for (let j = 0; j < sub; j++) {
        for (let s = 0; s < sub; s++) {
          const o = (x * sub + s + (y * sub + j) * span) * 4;
          const dot = townFloorCode(x, y) === 'f' && hash2(x * sub + s, y * sub + j) > 0.8 ? 0xf2d27a : c;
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
export function softNoise(w: number, h: number, cell: number, rgb: readonly [number, number, number], alphaMax: number, seed: number, cut?: (v: number) => number) {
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

/** 나침반의 빛깔. 적지 않으면 대륙 지도의 갈색 먹 */
export interface CompassInks {
  line: string;
  dark: string;
  light: string;
  /** 북쪽 바늘의 왼쪽과 오른쪽 */
  north: readonly [string, string];
}

const BROWN_INKS: CompassInks = { line: 'rgba(70,44,22,0.85)', dark: 'rgba(70,44,22,0.9)', light: 'rgba(232,213,172,0.95)', north: ['#9c2412', '#c8432a'] };

export function compass(g: CanvasRenderingContext2D, x: number, y: number, r: number, inks: CompassInks = BROWN_INKS) {
  const tip = (len: number, a: number): [number, number] => [x + Math.sin(a) * len, y - Math.cos(a) * len];
  g.save();
  g.strokeStyle = inks.line;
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
      g.fillStyle = n === 0 ? (side < 0 ? inks.north[0] : inks.north[1]) : side < 0 ? inks.dark : inks.light;
      g.fill();
      g.stroke();
    }
  }
  g.restore();
}
