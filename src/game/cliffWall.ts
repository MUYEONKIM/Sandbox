import { hash2 } from '../art/pixels';
import type { HillMap } from './hillMaps';
import type { HillView } from './terrain';
import { turnPoint } from '../iso';
import type { OutlandSide } from './outland';

/**
 * 벼랑 맵(Outland.storm)의 바깥으로 이어져 올라가는 벽(2026-12-27): 맵의 끝에서 같은 바위가 층층이 높아진다. 그림으로만 쓰고 걷기와 서버는 모른다.
 * 화면에서 맵보다 앞에 오는 벽은 걷는 땅과 길을 가리지 않는 높이로 낮춘다. 그래서 단은 보는 방향마다 셈한다.
 */
export interface StormWall {
  side: OutlandSide;
  /** 그 변을 따라 잰 칸의 처음과 끝(맵 밖이어도 됨) */
  from: number;
  to: number;
}

/** 벽이 맵 밖으로 뻗는 칸 */
const REACH = 30;
/** 앞에 온 벽이 가리는지 살피는 칸 */
const LOOK_BACK = 22;

function noise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi));
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const at = (i: number, j: number) => hash2(xi + i + seed * 131, yi + j + 7);
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

/** 칸이 든 바위 덩이의 가운데와 높낮이(0~1): 여섯 칸 바둑판에서 흩어진 점 가운데 가장 가까운 것 */
function rockAt(x: number, y: number) {
  const N = 6;
  const px = x + (noise(x / 2.5, y / 2.5, 8) - 0.5) * 2.2;
  const py = y + (noise(x / 2.5, y / 2.5, 9) - 0.5) * 2.2;
  let best = Infinity;
  const found = { x: 0, y: 0, h: 0 };
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(px / N) + i;
      const cy = Math.floor(py / N) + j;
      const sx = (cx + 0.15 + hash2(cx + 60, cy + 61) * 0.7) * N;
      const sy = (cy + 0.15 + hash2(cx + 62, cy + 63) * 0.7) * N;
      const far = (sx - px) ** 2 + (sy - py) ** 2;
      if (far >= best) continue;
      best = far;
      found.x = sx;
      found.y = sy;
      found.h = hash2(cx + 64, cy + 65);
    }
  }
  return found;
}

const made = new WeakMap<HillView, Map<number, number>>();
const KEY = 4096;
const keyOf = (x: number, y: number) => x + 1024 + (y + 1024) * KEY;

/** 이 방향에서 본 바깥 벽의 단(월드 칸 열쇠). 벽이 없는 칸은 들어 있지 않다. */
function wallOf(data: HillMap, view: HillView) {
  let found = made.get(view);
  if (found) return found;
  made.set(view, (found = new Map()));
  const { hill, r } = view;
  const { size } = hill;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y);
  for (const { side, from, to } of data.outland?.storm?.walls ?? []) {
    const upright = side === 'east' || side === 'west';
    const out = side === 'east' || side === 'south' ? 1 : -1;
    const cell = (t: number, q: number) => (upright ? { x: q, y: t } : { x: t, y: q });
    const edges: number[] = [];
    for (let t = from; t <= to; t++) {
      let edge = NaN;
      for (let q = out > 0 ? size - 1 : 0; q >= 0 && q < size; q -= out) {
        const c = cell(t, q);
        if (inside(c.x, c.y)) {
          edge = q;
          break;
        }
      }
      edges.push(edge);
    }
    // 그 변에서 가장 높은 단을 바탕으로 삼는다. 덩이가 줄마다 어긋나지 않는다.
    let base = 0;
    const low = new Map<number, number>();
    const cells: { key: number; id: number; level: number }[] = [];
    edges.forEach((edge, k) => {
      const c = cell(from + k, edge);
      if (!Number.isNaN(edge)) base = Math.max(base, hill.floorAt(c.x, c.y));
    });
    for (let t = from; t <= to; t++) {
      // 땅이 없는 줄은 가장 가까운 땅 줄의 끝을 잇는다.
      let k = t - from;
      for (let n = 1; Number.isNaN(edges[k]) && n < edges.length; n++) k = !Number.isNaN(edges[t - from - n] ?? NaN) ? t - from - n : !Number.isNaN(edges[t - from + n] ?? NaN) ? t - from + n : k;
      const edge = edges[k];
      if (Number.isNaN(edge)) continue;
      for (let d = 1; d <= REACH; d++) {
        const { x, y } = cell(t, edge + out * d);
        if (inside(x, y)) continue;
        // 예닐곱 칸 너비의 비뚤비뚤한 바위 덩이마다 높이가 하나다. 멀어질수록 높고, 양 끝은 구름 속으로 내려간다.
        const rock = rockAt(x, y);
        const off = (upright ? rock.x : rock.y) - (edge + out * 0.5);
        const deep = Math.max(1, off * out);
        const rise = 2 + Math.min(deep, 18) * 0.5 + (rock.h - 0.45) * 6;
        const end = Math.min((upright ? rock.y : rock.x) - from, to - (upright ? rock.y : rock.x));
        const level = Math.round(Math.min(base + Math.max(2, rise), base - 6 + end * 1.5));
        if (level < -7) continue;
        const v = turnPoint(x, y, r, size - 1);
        let cap = Infinity;
        for (let n = 1; n <= LOOK_BACK && cap === Infinity; n++) {
          for (const [a, b] of [[n, n], [n - 1, n], [n, n - 1]]) {
            const c = view.at(v.x - a, v.y - b);
            if (c && !c.hollow) cap = Math.min(cap, c.level - 3 + Math.floor((a + b) / 11) * 3);
          }
        }
        const id = keyOf(Math.floor(rock.x), Math.floor(rock.y));
        low.set(id, Math.min(low.get(id) ?? Infinity, cap));
        cells.push({ key: keyOf(x, y), id, level });
      }
    }
    // 덩이째 낮춘다: 칸마다 낮추면 모서리가 톱니가 된다.
    for (const { key, id, level } of cells) found.set(key, Math.max(found.get(key) ?? -99, Math.min(level, low.get(id)!)));
  }
  return found;
}

export class StormWalls {
  private readonly cells: Map<number, number>;
  constructor(
    data: HillMap,
    readonly view: HillView,
  ) {
    this.cells = wallOf(data, view);
  }

  /** 월드 칸의 벽 단. 벽이 아니면 undefined */
  at(x: number, y: number) {
    return this.cells.get(keyOf(x, y));
  }

  /** 보기 칸의 벽 단 */
  seen(vx: number, vy: number) {
    const { x, y } = turnPoint(vx, vy, (4 - this.view.r) % 4, this.view.hill.size - 1);
    return this.at(x, y);
  }

  *[Symbol.iterator]() {
    for (const [key, level] of this.cells) yield { x: (key % KEY) - 1024, y: Math.floor(key / KEY) - 1024, level };
  }
}
