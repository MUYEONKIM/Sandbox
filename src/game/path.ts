import type { Tile, World } from './world';

const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
  { dx: 1, dy: 1 },
  { dx: 1, dy: -1 },
  { dx: -1, dy: 1 },
  { dx: -1, dy: -1 },
];

/** 비용이 가장 작은 칸을 꺼내는 작은 힙 */
class Heap {
  private readonly items: { key: number; cost: number }[] = [];

  get size() {
    return this.items.length;
  }

  push(key: number, cost: number) {
    const items = this.items;
    items.push({ key, cost });
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent].cost <= items[i].cost) break;
      [items[parent], items[i]] = [items[i], items[parent]];
      i = parent;
    }
  }

  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop()!;
    if (items.length) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < items.length && items[l].cost < items[m].cost) m = l;
        if (r < items.length && items[r].cost < items[m].cost) m = r;
        if (m === i) break;
        [items[m], items[i]] = [items[i], items[m]];
        i = m;
      }
    }
    return top;
  }
}

/**
 * from에서 to까지 걸어갈 칸들을 찾는다 (from은 빼고 to까지).
 * 대각선은 걸리는 시간만큼 비싸게 친다. 포탈은 도착지일 때만 밟는다.
 * 남은 거리(대각선 √2) 어림으로 가까운 칸부터 본다(A*, 2026-12-11: 주민·행인이 많아져 길 찾기 한 번이 길게는 6ms였다). 찾는 길의 값은 그대로다.
 * to에 갈 수 없으면 갈 수 있는 칸 중 to에 가장 가까운 칸까지 간다.
 * avoid가 있으면 그 칸은 밟지 않는다(작업장 몬스터: 쉼터). extra가 있으면 그 칸을 밟는 데 그만큼 더 친다(주민·행인: 건물 뒤 가려지는 칸).
 * hop이면 한 단 턱도 넘는다(사람만, World.canWalk). 넘는 걸음은 두 걸음 값이라 계단이 곁에 있으면 계단으로 간다.
 */
export function findPath(world: World, from: Tile, to: Tile, avoid?: (x: number, y: number) => boolean, extra?: (x: number, y: number) => number, hop = false): Tile[] {
  const steps = pathSteps(world, from, to, avoid, extra, hop);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** 나눠 찾을 때 한 번에 꺼내 보는 칸 수 */
const SLICE = 24;

/** findPath와 같은 길을 조금씩 찾는다: SLICE칸마다 한 번 쉰다(도시 맵의 긴 길은 휴대폰에서 한 번에 수십 ms가 걸려 여러 프레임에 나눈다, npcWalker.ts). */
export function* pathSteps(world: World, from: Tile, to: Tile, avoid?: (x: number, y: number) => boolean, extra?: (x: number, y: number) => number, hop = false): Generator<undefined, Tile[], void> {
  const { size } = world.map;
  const key = (x: number, y: number) => x + y * size;
  const cost = new Float64Array(size * size).fill(Infinity);
  const came = new Int32Array(size * size).fill(-1);
  const start = key(from.x, from.y);
  const goal = key(to.x, to.y);
  cost[start] = 0;
  /** 남은 거리 어림(대각선 √2): 실제 값보다 크지 않다 */
  const guess = (x: number, y: number) => {
    const ax = Math.abs(x - to.x);
    const ay = Math.abs(y - to.y);
    return Math.max(ax, ay) + (Math.SQRT2 - 1) * Math.min(ax, ay);
  };

  const heap = new Heap();
  heap.push(start, guess(from.x, from.y));
  let best = start;
  let bestGap = Math.hypot(from.x - to.x, from.y - to.y);

  for (let n = 1; heap.size; n++) {
    if (n % SLICE === 0) yield;
    const { key: here, cost: f } = heap.pop();
    const x = here % size;
    const y = Math.floor(here / size);
    const spent = cost[here];
    if (f > spent + guess(x, y) + 1e-9) continue;
    if (here === goal) {
      best = goal;
      break;
    }
    const gap = Math.hypot(x - to.x, y - to.y);
    if (gap < bestGap) {
      best = here;
      bestGap = gap;
    }
    for (const { dx, dy } of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      const next = key(nx, ny);
      const level = world.canStep({ x, y }, dx, dy);
      if (!level && !(hop && world.canHop({ x, y }, dx, dy))) continue;
      if (next !== goal && world.crossingAt(nx, ny)) continue;
      if (avoid?.(nx, ny)) continue;
      const total = spent + (level ? Math.hypot(dx, dy) : 2) + (extra ? extra(nx, ny) : 0);
      if (total >= cost[next]) continue;
      cost[next] = total;
      came[next] = here;
      heap.push(next, total + guess(nx, ny));
    }
  }

  const path: Tile[] = [];
  for (let at = best; at !== start; at = came[at]) {
    path.push({ x: at % size, y: Math.floor(at / size) });
  }
  return path.reverse();
}
