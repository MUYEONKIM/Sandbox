import type { SpriteName } from '../art/sprites';
import { hash2 } from '../art/pixels';
import { exitCells, type HillMap } from './hillMaps';
import { Hill, TERRACE } from './terrain';

/**
 * 맵 바깥의 땅(2026-12-21 사용자 "큰 대륙이 있고, 우리의 맵은 그 일부분을 보여주는 식이다"): 글자 지도 밖과 틀 안의 패인 빈 칸에 이어지는 땅의 단, 길, 물줄기, 숲을 셈한다.
 * - 그림으로만 쓴다(art/outlandArt.ts). 걷기·블록·총알·미니맵·서버는 이 땅을 모른다.
 * - 맵 이름은 모른다. 글자 지도의 테두리에서 저절로 나오고, 맵 자료(HillMap.outland)에는 빛깔과 이웃 쪽 성격만 적는다. 적지 않은 맵에는 바깥 땅이 없다.
 * - 월드 칸으로 셈해 어느 방향에서 보아도 같은 땅이다.
 * - 맵 가까이는 낮고(맵의 끝이 벼랑으로 보임) 멀수록 높아진다. 네 방향 모두 앞쪽이 될 수 있어, 맵까지의 거리로만 높이와 나무 키를 막는다(keepsClear).
 */

export type OutlandSide = 'north' | 'south' | 'east' | 'west';

/** 맵에서 그쪽으로 멀어질수록 짙어지는 이웃 땅의 성격 */
export interface OutlandNeighbor {
  /** 더 높아지는 단 */
  rise?: number;
  /** 눈이 덮는 정도 0~1 */
  snow?: number;
  /** 단풍 든 나무의 비율 0~1 */
  autumn?: number;
}

export interface Outland {
  /** 멀리 흐려지는 안개. 그림 밖(카메라 바탕)도 이 색이다. */
  fog: number;
  /** 숲을 이루는 나무와 섞이는 비율. 맵에 가까운 자리에는 사람을 가리지 않는 키의 것만 선다. */
  woods: readonly (readonly [tree: SpriteName, share: number])[];
  /** 이웃에 단풍이 들었을 때 서는 나무(art/mapleLeaf.ts가 물들이는 그림) */
  autumnWoods?: readonly (readonly [tree: SpriteName, share: number])[];
  /** 벼랑 밑과 빈터에 흩어지는 낮은 것 */
  brush: readonly SpriteName[];
  sides?: Partial<Record<OutlandSide, OutlandNeighbor>>;
  /** 길 끝(exits)의 길은 저절로 이어진다. 포탈처럼 길 끝이 아닌 자리에서 나가는 길: 시작 점과 나가는 쪽 */
  roads?: readonly { from: readonly [number, number]; to: readonly [number, number] }[];
}

/** 틀에서 이만큼(칸) 더 나간 데까지 셈한다. 배율 1의 2560 × 1440 화면을 네 방향 모두 덮는다. */
export const OUT_PAD = 58;
/** 맵 둘레의 낮은 땅 */
export const OUT_LOW = -2;
const OUT_HIGH = 6;
/** 길 가운데에서 이만큼(칸)은 길과 같은 높이다. 맵 가까이에서는 좁혀, 길 끝 너머로 걸을 수 있는 땅처럼 보이지 않게 한다. */
const SHOULDER = 2.3;
const SHOULDER_NEAR = 1.5;

type Line = { points: [number, number, number][]; half: number };

function noise(x: number, y: number, seed: number) {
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

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export class OutlandPlan {
  /** 셈한 정사각형의 한 변(칸). 칸 (x, y)의 자리 = (x + OUT_PAD) + (y + OUT_PAD) * span */
  readonly span: number;
  /** 맵의 땅 칸이면 1 */
  readonly land: Uint8Array;
  /** 가장 가까운 땅 칸까지(체비쇼프, 칸) */
  readonly away: Uint8Array;
  readonly levels: Int8Array;
  /** 눈이 덮는 정도, 단풍 든 정도(0~255) */
  readonly snow: Uint8Array;
  readonly autumn: Uint8Array;
  /** 칸 귀퉁이(span + 1)²마다: 길 가운데까지, 물 가장자리까지(안쪽이 −)의 거리(칸, 멀면 9) */
  readonly road: Float32Array;
  readonly river: Float32Array;
  /** 칸마다 서는 것: 0 없음, 1~ woods, 101~ brush, 201~ autumnWoods */
  readonly things: Uint8Array;

  constructor(
    readonly hill: Hill,
    readonly size: number,
  ) {
    const span = (this.span = size + OUT_PAD * 2);
    const n = span * span;
    this.land = new Uint8Array(n);
    this.away = new Uint8Array(n);
    this.levels = new Int8Array(n);
    this.snow = new Uint8Array(n);
    this.autumn = new Uint8Array(n);
    this.road = new Float32Array((span + 1) ** 2).fill(9);
    this.river = new Float32Array((span + 1) ** 2).fill(9);
    this.things = new Uint8Array(n);
  }

  index(x: number, y: number) {
    return x + OUT_PAD + (y + OUT_PAD) * this.span;
  }

  has(x: number, y: number) {
    return x >= -OUT_PAD && y >= -OUT_PAD && x < this.size + OUT_PAD && y < this.size + OUT_PAD;
  }
}

/** 맵 칸에 선 사람을 가리지 않는 높이인지: 땅 칸에서 away칸 떨어진 자리의 level 단 위로 tall px까지 솟은 것 */
export const keepsClear = (away: number, level: number, tall: number) => level * TERRACE + tall <= away * 16 - 20;

/** 나무 키(px)를 재는 함수는 그리는 쪽이 준다. yield마다 몇 ms */
export function* planOutland(data: HillMap, hill: Hill, out: Outland, tallOf: (name: SpriteName) => number): Generator<void, OutlandPlan, void> {
  const { size } = hill;
  const plan = new OutlandPlan(hill, size);
  const { span, land, away, levels } = plan;
  const [x0, y0, x1, y1] = hill.bounds;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y);

  // 1. 땅까지의 거리
  away.fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!inside(x, y)) continue;
      land[plan.index(x, y)] = 1;
      away[plan.index(x, y)] = 0;
    }
  }
  const reach = (k: number, steps: readonly number[]) => {
    for (const s of steps) if (away[k + s] + 1 < away[k]) away[k] = away[k + s] + 1;
  };
  for (let y = 1; y < span - 1; y++) for (let x = 1; x < span - 1; x++) reach(x + y * span, [-1, -span, -span - 1, -span + 1]);
  for (let y = span - 2; y > 0; y--) for (let x = span - 2; x > 0; x--) reach(x + y * span, [1, span, span + 1, span - 1]);
  yield;

  // 2. 길 끝마다 바깥으로 굽이져 나가는 길, 맵 끝에 닿은 물마다 흘러가는 강
  const roads: Line[] = [];
  const rivers: Line[] = [];
  const starts: { x: number; y: number; dx: number; dy: number; river: boolean; half: number }[] = [];
  for (const exit of data.exits) {
    const { cells, inward } = exitCells(data, exit);
    const mid = cells[Math.floor(cells.length / 2)];
    starts.push({ x: mid.x + 0.5 - inward.dx * 0.5, y: mid.y + 0.5 - inward.dy * 0.5, dx: -inward.dx, dy: -inward.dy, river: false, half: data.pathHalf });
  }
  for (const { from, to } of out.roads ?? []) {
    const far = Math.hypot(to[0], to[1]);
    starts.push({ x: from[0], y: from[1], dx: to[0] / far, dy: to[1] / far, river: false, half: data.pathHalf });
  }
  // 물: 맵 밖과 맞닿은 물 칸을 쪽마다 이어진 줄로 묶는다.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const seen = new Set<number>();
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const open = (a: number, b: number) => inside(a, b) && hill.isWater(a, b) && !inside(a + dx, b + dy) && !seen.has(a + b * size);
        if (!open(x, y)) continue;
        let k = 0;
        while (open(x + k * Math.abs(dy), y + k * Math.abs(dx))) {
          seen.add(x + k * Math.abs(dy) + (y + k * Math.abs(dx)) * size);
          k++;
        }
        starts.push({ x: x + 0.5 + dx * 0.5 + ((k - 1) / 2) * Math.abs(dy), y: y + 0.5 + dy * 0.5 + ((k - 1) / 2) * Math.abs(dx), dx, dy, river: true, half: k / 2 });
      }
    }
  }
  starts.forEach((s, i) => {
    // 나란히 나가는 길과 강은 서로 멀어지게 굽이진다.
    let lean = hash2(i * 13 + s.x, s.y) > 0.5 ? 1 : -1;
    let push = 0.12;
    for (const t of starts) {
      if (t === s || Math.hypot(t.x - s.x, t.y - s.y) > 9 || t.dx * s.dx + t.dy * s.dy < 0.7) continue;
      lean = Math.sign((s.x - t.x) * -s.dy + (s.y - t.y) * s.dx) || lean;
      push = 0.5;
    }
    const line: Line = { points: [], half: s.half };
    for (let t = 0; t < OUT_PAD * 1.5; t += 0.5) {
      const bend = lean * (push * t * Math.min(1, t / 6) * (t < 14 ? 1 : 14 / t) + 0) + (noise(t / 9, i * 7 + 3, 71) - 0.5) * Math.min(t, 16) * 0.75;
      // 강은 흘러갈수록 넓어진다.
      line.points.push([s.x + s.dx * t - s.dy * bend, s.y + s.dy * t + s.dx * bend, s.river ? s.half + Math.min(2.6, t * 0.07) + (noise(t / 4, i + 9, 72) - 0.5) * Math.min(1, t / 6) : s.half]);
    }
    (s.river ? rivers : roads).push(line);
  });
  const near = (field: Float32Array, lines: Line[], bank: boolean) => {
    const w = span + 1;
    for (const { points } of lines) {
      for (const [px, py, half] of points) {
        const cx = px + OUT_PAD;
        const cy = py + OUT_PAD;
        const span2 = 9 + (bank ? half : 0);
        for (let y = Math.max(0, Math.ceil(cy - span2)); y <= Math.min(w - 1, cy + span2); y++) {
          for (let x = Math.max(0, Math.ceil(cx - span2)); x <= Math.min(w - 1, cx + span2); x++) {
            const d = Math.hypot(x - cx, y - cy) - (bank ? half : 0);
            if (d < field[x + y * w]) field[x + y * w] = d;
          }
        }
      }
    }
  };
  near(plan.road, roads, false);
  yield;
  near(plan.river, rivers, true);
  yield;

  // 3. 단
  const w1 = span + 1;
  const mid = (field: Float32Array, k: number, row: number) => {
    const at = k + row;
    return (field[at] + field[at + 1] + field[at + w1] + field[at + w1 + 1]) / 4;
  };
  const sides = out.sides ?? {};
  const beyond = { north: 0, south: 0, east: 0, west: 0 };
  for (let j = 0; j < span; j++) {
    for (let i = 0; i < span; i++) {
      const k = i + j * span;
      if (land[k]) continue;
      const x = i - OUT_PAD;
      const y = j - OUT_PAD;
      const d = away[k];
      beyond.north = clamp01((y0 + 5 - y) / 22);
      beyond.south = clamp01((y - y1 + 5) / 22);
      beyond.west = clamp01((x0 + 5 - x) / 22);
      beyond.east = clamp01((x - x1 + 5) / 22);
      let rise = 0;
      let snow = 0;
      let autumn = 0;
      for (const side of ['north', 'south', 'east', 'west'] as const) {
        const s = sides[side];
        if (!s) continue;
        rise += (s.rise ?? 0) * beyond[side];
        snow = Math.max(snow, (s.snow ?? 0) * beyond[side]);
        autumn = Math.max(autumn, (s.autumn ?? 0) * Math.min(1, beyond[side] * 1.8));
      }
      plan.autumn[k] = autumn * 255;
      const rd = mid(plan.road, k, j);
      const vr = mid(plan.river, k, j);
      let level = -2.6 + noise(x / 10, y / 10, 73) * 4.2 + noise(x / 4.5, y / 4.5, 74) * 1.1 + rise;
      // 맵 둘레를 따라 나란한 단이 지지 않게 거리도 흔든다.
      level = d <= 3 ? OUT_LOW : Math.min(level, OUT_LOW + (d - 2 + (noise(x / 5, y / 5, 78) - 0.5) * 7) / 1.6);
      if (vr < 6) level = Math.min(level, OUT_LOW + Math.max(0, vr - 0.8) / 1.4);
      level = Math.max(OUT_LOW, Math.min(OUT_HIGH, Math.round(level)));
      const open = clamp01((d - 3) / 7);
      const verge = SHOULDER_NEAR + (SHOULDER - SHOULDER_NEAR) * open + noise(x / 3, y / 3, 75) * (0.3 + open);
      if (rd < verge && vr > 0.6) level = 0;
      else if (rd < verge + 8 && d > 3) level = Math.max(Math.min(level, Math.floor((rd - verge) / 1.5)), -Math.ceil((rd - verge) / 1.3));
      while (level > OUT_LOW && !keepsClear(d, level, 0) && !(rd < verge)) level--;
      levels[k] = level;
      plan.snow[k] = clamp01(snow * 1.25 + (level - 3) * 0.14 * (snow > 0 ? 1 : 0)) * 255;
    }
    if (j % 24 === 23) yield;
  }
  // 한 칸짜리 돌출과 구덩이는 이웃 단으로 고른다.
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 1; j < span - 1; j++) {
      for (let i = 1; i < span - 1; i++) {
        const k = i + j * span;
        if (land[k] || away[k] < 3) continue;
        const around = [levels[k - 1], levels[k + 1], levels[k - span], levels[k + span]].sort((a, b) => a - b);
        if (levels[k] > around[2] && mid(plan.road, k, j) > 3.5) levels[k] = around[2];
        else if (levels[k] < around[1] && mid(plan.river, k, j) > 1) levels[k] = around[1];
        while (levels[k] > OUT_LOW && mid(plan.road, k, j) > 3.5 && !keepsClear(away[k], levels[k], 0)) levels[k]--;
      }
    }
    yield;
  }

  // 4. 숲: 맵을 둘러싼 띠와 군데군데의 덩어리. 길과 물은 비워 두고, 사람을 가릴 만큼 크면 세우지 않는다.
  const talls = (list: Outland['woods']) => list.map(([name, share]) => ({ tall: tallOf(name), share }));
  const woods = talls(out.woods);
  const autumnWoods = talls(out.autumnWoods ?? []);
  const brush = out.brush.map(tallOf);
  for (let j = 0; j < span; j++) {
    for (let i = 0; i < span; i++) {
      const k = i + j * span;
      if (land[k]) continue;
      const x = i - OUT_PAD;
      const y = j - OUT_PAD;
      const d = away[k];
      const rd = mid(plan.road, k, j);
      const vr = mid(plan.river, k, j);
      if (rd < 2.1 || vr < 1) continue;
      const wood = noise(x / 6.5, y / 6.5, 76) + (d >= 2 && d <= 7 ? 0.22 : 0) - (rd < 3.2 ? 0.1 : 0);
      const h = hash2(x * 3 + 11, y * 5 + 7);
      const which = hash2(x + 301, y + 17);
      if (wood > 0.44 && h < 0.5 + (wood - 0.44) * 1.6) {
        const red = autumnWoods.length > 0 && hash2(x + 77, y + 91) < plan.autumn[k] / 255;
        const list = red ? autumnWoods : woods;
        // 이 자리에 서도 되는 키의 나무 가운데서 비율대로 고른다.
        let sum = 0;
        for (const { tall, share } of list) if (keepsClear(d, levels[k], tall)) sum += share;
        let at = which * sum;
        for (let c = 0; c < list.length && sum; c++) {
          if (!keepsClear(d, levels[k], list[c].tall)) continue;
          at -= list[c].share;
          if (at >= 0) continue;
          plan.things[k] = (red ? 201 : 1) + c;
          break;
        }
        if (plan.things[k]) continue;
      }
      if (brush.length && h > 0.955) {
        const c = Math.floor(which * brush.length);
        if (keepsClear(d, levels[k], brush[c])) plan.things[k] = 101 + c;
      }
    }
    if (j % 48 === 47) yield;
  }
  return plan;
}
