import { BLOCK_HEIGHT } from '../config';
import { turnPoint } from '../iso';

/**
 * 땅 높낮이(언덕 1단계, 2026-12-19 사용자 "언덕도 시작해라"): 칸마다 단(0~MAX_LEVEL)과 비탈·계단, 물과 다리를 들고, 걷기·점프·총알·땅 높이를 셈한다.
 * 맵 id는 모른다. 맵마다 글자 지도(hillMaps.ts)를 주면 되고, 높낮이가 없는 맵은 이 물체가 없다(GameMap.hill = null, 예전 셈 그대로).
 * - 이어진 땅(canStep): 평평한 칸끼리는 같은 단일 때, 비탈·계단 칸은 오르는 방향 앞뒤로 오간다. 나란히 놓인 같은 비탈끼리는 옆으로도 오간다(넓은 비탈).
 *   바닥 굽기, 몬스터, 주민의 길은 이 규칙만 쓴다.
 * - 사람과 따라다니는 펫·동행은 한 단 차이도 가로나 세로로 넘는다(canHop, 2026-12-30 사용자 "길 앞에 단차가 있으면 안넘어 가졌는데 유도리 있게 넘어가지도록 해라").
 *   비탈·계단의 옆으로도 한 단 안쪽이면 들고 난다. 두 단부터는 비탈과 계단으로만 오르내린다.
 * - 높이(px)는 화면에만 쓴다. 칸 좌표와 서버가 저장하는 자리는 그대로다.
 */

/** 한 단의 높이(아트 px). 블록 상자 하나와 같다. */
export const TERRACE = BLOCK_HEIGHT;
/** 가장 높은 단(2026-12-19 뒷산 협곡, 사용자 "다양한 언덕 다양한 높이") */
export const MAX_LEVEL = 4;
/** 돌계단 한 칸의 디딤 수 */
export const STAIR_STEPS = 3;

/**
 * 글자 지도의 비탈·계단 글자 → 오르는 월드 방향. 비탈 ^v<>, 돌계단 nswe.
 * ^·n은 −y, v·s는 +y, <·w는 −x, >·e는 +x로 오른다(회전 0 화면에서 −y는 오른쪽 위, −x는 왼쪽 위).
 */
const SLOPES: Record<string, readonly [dx: number, dy: number, stairs: boolean]> = {
  '^': [0, -1, false],
  v: [0, 1, false],
  '<': [-1, 0, false],
  '>': [1, 0, false],
  n: [0, -1, true],
  s: [0, 1, true],
  w: [-1, 0, true],
  e: [1, 0, true],
};

/**
 * 물 글자: '~' 0단의 개울, 'a'~'d' 1~4단의 물(앞이 낮으면 폭포가 된다). 들어갈 수 없다.
 * 0단의 물을 건너는 글자: '=' 나무다리, 'o' 징검돌. 걷는 높이는 둑과 같다.
 * 'A'~'D'는 1~4단에 걸린 흔들다리다(2026-12-20 사용자 "모험, 관광, 탐험의 느낌"). 걷는 높이는 그 단이고, 밑에는 옆 칸의 물이 그대로 보인다. 다리 밑으로는 지나갈 수 없다(물 칸에만 놓는다).
 * 'E'~'H'는 1~4단에 걸린 천연 돌다리다(붉은 협곡). 규칙은 흔들다리와 같고 바위 아치로 그린다.
 * 다리 옆으로 물이 없고 맵 밖이면 빈 하늘 위에 걸린 다리다(하늘 섬). 밑에 아무것도 칠하지 않는다.
 */
const WATER = '~abcd';
/**
 * 맵 밖 글자(빈 칸): 땅이 없는 칸이다. 글자 지도는 정사각형 틀로 읽고(회전과 칸 번호 셈이 한 변 하나로 됨), 짧은 줄과 모자란 줄도 맵 밖으로 채운다.
 * 그래서 가로와 세로가 다른 맵이나 테두리가 들쭉날쭉한 맵도 같은 자료로 적는다(2026-12-20 사용자 "맵 무조건 정사각형 아니어도 되고 더 크거나 작아도된다").
 */
const OUTSIDE = ' ';
const ROPES = ' ABCD';
const ARCHES = ' EFGH';
const CROSSINGS: Record<string, HillCrossing> = { '=': 'bridge', o: 'stones', A: 'rope', B: 'rope', C: 'rope', D: 'rope', E: 'arch', F: 'arch', G: 'arch', H: 'arch' };

/** 다리 밑이 빈 하늘(맵 밖)일 때의 값 */
const HOLLOW = -1;

export type HillCrossing = 'bridge' | 'stones' | 'rope' | 'arch';

export interface HillSlope {
  /** 오르는 월드 방향 */
  dx: number;
  dy: number;
  stairs: boolean;
}

interface Cell {
  x: number;
  y: number;
}

export class Hill {
  /** 칸의 단. 비탈·계단은 아래쪽 단이다. */
  private readonly levels: Uint8Array;
  private readonly slopes = new Map<number, HillSlope>();
  private readonly water = new Set<number>();
  private readonly crossings = new Map<number, HillCrossing>();
  /** 흔들다리·돌다리 칸 → 그 밑 물의 단. 빈 하늘 위에 걸렸으면 HOLLOW */
  private readonly beneath = new Map<number, number>();
  /** 틀 안의 맵 밖 칸 */
  private readonly voids = new Set<number>();

  /** rows: 맵 한 줄(y)마다 글자 size개까지. '.'은 0단, '1'~'4'는 그 단, 비탈·계단은 SLOPES, 물은 WATER, 다리는 CROSSINGS 글자, 빈 칸과 모자란 칸은 맵 밖 */
  constructor(
    readonly size: number,
    rows: readonly string[],
  ) {
    this.levels = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const c = rows[y]?.[x] ?? OUTSIDE;
        if (c === OUTSIDE) {
          this.voids.add(x + y * size);
          continue;
        }
        const slope = SLOPES[c];
        const wet = WATER.indexOf(c);
        if (wet >= 0) {
          this.water.add(x + y * size);
          this.levels[x + y * size] = wet;
        } else if (CROSSINGS[c]) {
          this.crossings.set(x + y * size, CROSSINGS[c]);
          this.levels[x + y * size] = Math.max(0, ROPES.indexOf(c), ARCHES.indexOf(c));
        }
        else if (slope) this.slopes.set(x + y * size, { dx: slope[0], dy: slope[1], stairs: slope[2] });
        else this.levels[x + y * size] = c === '.' ? 0 : Math.min(MAX_LEVEL, Number(c) || 0);
      }
    }
    // 비탈의 아래쪽 단은 내려가는 쪽으로 처음 만나는 평평한 칸의 단에 사이에 낀 비탈 수를 더한 것이다.
    for (const [key, { dx, dy }] of this.slopes) {
      let x = (key % size) - dx;
      let y = Math.floor(key / size) - dy;
      let run = 0;
      while (this.slopeAt(x, y)) {
        x -= dx;
        y -= dy;
        run++;
      }
      this.levels[key] = this.levelAt(x, y) + run;
    }
    // 흔들다리·돌다리 밑은 다리 옆으로 처음 만나는 물의 단이다.
    for (const [key, kind] of this.crossings) {
      if (kind !== 'rope' && kind !== 'arch') continue;
      const x = key % size;
      const y = Math.floor(key / size);
      const [dx, dy] = this.crossingAxis(x, y) === 'x' ? [0, 1] : [1, 0];
      for (let k = 1; k < size && !this.beneath.has(key); k++) {
        const side = [k, -k].find((d) => this.isWater(x + dx * d, y + dy * d));
        if (side !== undefined) this.beneath.set(key, this.levelAt(x + dx * side, y + dy * side));
        else if (this.isOutside(x + dx * k, y + dy * k) || this.isOutside(x - dx * k, y - dy * k)) this.beneath.set(key, HOLLOW);
      }
    }
  }

  private inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.size && y < this.size;
  }

  /** 땅이 없는 칸(틀 밖도 그렇다) */
  isOutside(x: number, y: number) {
    return !this.inside(x, y) || this.voids.has(x + y * this.size);
  }

  /** 틀 안에 맵 밖 칸이 있는지(정사각형이 아닌 맵) */
  get ragged() {
    return this.voids.size > 0;
  }

  /** 땅이 있는 칸을 모두 담는 가장 작은 사각형 [x0, y0, x1, y1] */
  get bounds(): [number, number, number, number] {
    const box: [number, number, number, number] = [this.size, this.size, -1, -1];
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (this.voids.has(x + y * this.size)) continue;
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
      }
    }
    return box;
  }

  /** 칸의 단(비탈·계단은 아래쪽 단). 맵 밖은 0 */
  levelAt(x: number, y: number) {
    return this.inside(x, y) ? this.levels[x + y * this.size] : 0;
  }

  /** 그림에서 땅(물)이 깔리는 단: 흔들다리·돌다리 칸만 다리 밑 물의 단(빈 하늘이면 0)이고, 나머지는 levelAt과 같다. */
  floorAt(x: number, y: number) {
    const under = this.inside(x, y) ? this.beneath.get(x + y * this.size) : undefined;
    return under === undefined ? this.levelAt(x, y) : Math.max(0, under);
  }

  /** 빈 하늘 위에 걸린 다리 칸: 걷지만 바닥에는 아무것도 깔리지 않는다. */
  isHollow(x: number, y: number) {
    return this.inside(x, y) && this.beneath.get(x + y * this.size) === HOLLOW;
  }

  slopeAt(x: number, y: number): HillSlope | undefined {
    return this.inside(x, y) ? this.slopes.get(x + y * this.size) : undefined;
  }

  /** reach칸 안에 물이 있는지(다리 칸도 물로 봄) */
  isNearWater(x: number, y: number, reach: number) {
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) if (this.isWater(x + i, y + j) || this.crossingAt(x + i, y + j)) return true;
    }
    return false;
  }

  /** 물 칸(들어갈 수 없음) */
  isWater(x: number, y: number) {
    return this.inside(x, y) && this.water.has(x + y * this.size);
  }

  /** 물 위의 다리·징검돌 칸. 아니면 undefined */
  crossingAt(x: number, y: number) {
    return this.inside(x, y) ? this.crossings.get(x + y * this.size) : undefined;
  }

  /** 다리 칸에서 건너는 축: 그 축으로 다리를 끝까지 따라가면 두 끝이 모두 땅이다. */
  crossingAxis(x: number, y: number): 'x' | 'y' {
    // 그 쪽으로 다리 칸을 따라가 닿는 곳이 땅인지와 거기까지의 칸 수
    const shore = (dx: number, dy: number) => {
      let cx = x;
      let cy = y;
      let run = 0;
      while (this.crossingAt(cx, cy)) {
        cx += dx;
        cy += dy;
        run++;
      }
      return { land: !this.isOutside(cx, cy) && !this.isWater(cx, cy), run };
    };
    const [e, w] = [shore(1, 0), shore(-1, 0)];
    if (!(e.land && w.land)) return 'y';
    // 여러 칸 너비 다리의 끝 줄은 양옆도 땅일 수 있다(물가에 걸친 끝). 양쪽 다 땅에 닿으면 더 길게 이어진 쪽이 다리의 방향이다.
    const [s, n] = [shore(0, 1), shore(0, -1)];
    return s.land && n.land && s.run + n.run > e.run + w.run ? 'y' : 'x';
  }

  /** 높은 땅(1단 이상)이거나 비탈·계단인 칸 */
  isRaised(x: number, y: number) {
    return this.levelAt(x, y) > 0 || this.slopeAt(x, y) !== undefined;
  }

  /** 칸 가운데의 땅 높이(px): 18 × 단, 비탈·계단은 반 단을 더한다. */
  lift(x: number, y: number) {
    return (this.levelAt(x, y) + (this.slopeAt(x, y) ? 0.5 : 0)) * TERRACE;
  }

  /** 칸에서 가장 높은 자리의 땅 높이(px) */
  topLift(x: number, y: number) {
    return (this.levelAt(x, y) + (this.slopeAt(x, y) ? 1 : 0)) * TERRACE;
  }

  /** 칸 (x, y)의 꼭짓점 (u, v)(0 또는 1)의 땅 높이(px). 칸 테두리를 땅에 맞춰 그을 때 쓴다. */
  cornerLift(x: number, y: number, u: number, v: number) {
    const slope = this.slopeAt(x, y);
    const along = slope ? (slope.dx ? (slope.dx > 0 ? u : 1 - u) : slope.dy > 0 ? v : 1 - v) : 0;
    return (this.levelAt(x, y) + along) * TERRACE;
  }

  /** 이어진 점 (gx, gy)(칸 모서리 기준)의 땅 높이(px). 비탈·계단은 고르게 오르는 것으로 본다. */
  groundAt(gx: number, gy: number) {
    const x = Math.floor(gx);
    const y = Math.floor(gy);
    const slope = this.slopeAt(x, y);
    const base = this.levelAt(x, y) * TERRACE;
    if (!slope) return base;
    const along = slope.dx ? gx - x : gy - y;
    return base + TERRACE * (slope.dx + slope.dy > 0 ? along : 1 - along);
  }

  /** 칸 (x, y)의 (dx, dy) 쪽 변이 어떤 높이인지. 두 칸이 맞닿은 변의 값이 같아야 오간다. 비탈의 옆 변은 같은 비탈끼리만 같다. */
  private edge(x: number, y: number, dx: number, dy: number) {
    const level = this.levelAt(x, y);
    const slope = this.slopeAt(x, y);
    if (!slope) return level;
    if (dx === slope.dx && dy === slope.dy) return level + 1;
    if (dx === -slope.dx && dy === -slope.dy) return level;
    return 100 + level * 10 + (slope.dx + 1) * 3 + (slope.dy + 1);
  }

  /** 가로·세로로 맞닿은 칸으로 걸어갈 수 있는 높이인지 */
  canCross(x: number, y: number, dx: number, dy: number) {
    return this.edge(x, y, dx, dy) === this.edge(x + dx, y + dy, -dx, -dy);
  }

  /** 한 걸음(대각선 포함)의 높이 규칙. 대각선은 네 칸이 모두 같은 단의 평평한 칸일 때만 간다. */
  canStep(x: number, y: number, dx: number, dy: number) {
    if (!dx || !dy) return this.canCross(x, y, dx, dy);
    return this.sameFlat(x, y, x + dx, y) && this.sameFlat(x, y, x, y + dy) && this.sameFlat(x, y, x + dx, y + dy);
  }

  /** 맞닿은 변의 높이(단). 비탈의 옆 변은 가운데 높이로 친다. */
  private rim(x: number, y: number, dx: number, dy: number) {
    const slope = this.slopeAt(x, y);
    const along = slope ? dx * slope.dx + dy * slope.dy : 0;
    return this.levelAt(x, y) + (slope ? (along + 1) / 2 : 0);
  }

  /** 사람이 가로·세로로 맞닿은 칸으로 한 단 안쪽의 턱을 넘을 수 있는지. 물, 맵 밖, 다리와는 넘나들지 못한다. */
  canHop(x: number, y: number, dx: number, dy: number) {
    if ((dx !== 0) === (dy !== 0) || this.canCross(x, y, dx, dy)) return false;
    for (const [cx, cy] of [[x, y], [x + dx, y + dy]]) {
      if (this.isOutside(cx, cy) || this.isWater(cx, cy) || this.crossingAt(cx, cy)) return false;
    }
    return Math.abs(this.rim(x, y, dx, dy) - this.rim(x + dx, y + dy, -dx, -dy)) <= 1;
  }

  /** 대각선으로 가려다 막혔을 때 먼저 가 볼 축: 비탈·계단 위이거나 바로 앞이 그 입구이면 오르내리는 쪽(옆으로 미끄러지지 않게), 아니면 턱을 넘는 쪽. 없으면 null */
  alongSlope(x: number, y: number, dx: number, dy: number) {
    if (!dx || !dy) return null;
    const here = this.slopeAt(x, y);
    if (here) return here.dx ? { dx, dy: 0 } : { dx: 0, dy };
    for (const step of [{ dx, dy: 0 }, { dx: 0, dy }]) {
      const slope = this.slopeAt(x + step.dx, y + step.dy);
      if (slope && (step.dx ? slope.dx : slope.dy) && this.canCross(x, y, step.dx, step.dy)) return step;
    }
    for (const step of [{ dx, dy: 0 }, { dx: 0, dy }]) if (this.canHop(x, y, step.dx, step.dy)) return step;
    return null;
  }

  /** 두 칸이 같은 단의 평평한 칸인지(점프, 여러 칸 가구). 맵 밖 칸은 아니다. */
  sameFlat(ax: number, ay: number, bx: number, by: number) {
    return !this.isOutside(ax, ay) && !this.isOutside(bx, by) && !this.slopeAt(ax, ay) && !this.slopeAt(bx, by) && this.levelAt(ax, ay) === this.levelAt(bx, by);
  }

  /** 쏘거나 휘두르는 사람의 단: 비탈·계단 위에서는 위쪽 단으로 친다(오르며 위를 겨눌 수 있게). */
  shotLevel(x: number, y: number) {
    return this.levelAt(x, y) + (this.slopeAt(x, y) ? 1 : 0);
  }

  /** 길을 막지 않게 비워 두는 칸(블록 금지): 비탈·계단, 다리·징검돌과 그 두 끝 칸. end가 true면 끝 칸이다(바닥 타일은 깔 수 있음). */
  keepCells(): (Cell & { end: boolean })[] {
    const cells = new Map<number, Cell & { end: boolean }>();
    for (const key of this.crossings.keys()) {
      const x = key % this.size;
      const y = Math.floor(key / this.size);
      cells.set(key, { x, y, end: false });
      for (const [dx, dy] of this.crossingAxis(x, y) === 'x' ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]) {
        const near = x + dx + (y + dy) * this.size;
        if (!this.isOutside(x + dx, y + dy) && !this.crossings.has(near) && !this.water.has(near)) cells.set(near, { x: x + dx, y: y + dy, end: true });
      }
    }
    for (const [key, { dx, dy }] of this.slopes) {
      const x = key % this.size;
      const y = Math.floor(key / this.size);
      cells.set(key, { x, y, end: false });
      for (const side of [-1, 1]) {
        const ex = x + dx * side;
        const ey = y + dy * side;
        if (!this.isOutside(ex, ey) && !this.slopeAt(ex, ey)) cells.set(ex + ey * this.size, { x: ex, y: ey, end: true });
      }
    }
    return [...cells.values()];
  }
}

/** 보기 회전 r에서 본 칸 하나(그리기와 도는 애니메이션이 같이 씀) */
export interface HillViewCell {
  /** 보기 칸 */
  vx: number;
  vy: number;
  /** 월드 칸 */
  x: number;
  y: number;
  level: number;
  /** 오르는 보기 방향(평평하면 0, 0) */
  dx: number;
  dy: number;
  stairs: boolean;
  water: boolean;
  /** 위에 걸린 흔들다리·돌다리의 단. 없으면 0(이때 level이 걷는 단이고, 있으면 level은 밑의 물) */
  deck: number;
  /** 걸린 것이 천연 돌다리인지 */
  arch: boolean;
  /** 다리 밑이 빈 하늘인지 */
  hollow: boolean;
}

/** 가린다고 치는 사람·물건의 발이 칸 가운데보다 아래로 나오는 픽셀 */
const FOOT = 10;
/** 가장 높은 절벽이 뒤를 가리는 거리(칸) */
export const HIDE_REACH = Math.ceil((MAX_LEVEL * TERRACE + FOOT) / 16);

/**
 * 보기 회전 하나에서 본 언덕: 보기 칸마다의 높이와, 뒤의 낮은 땅을 가리는 칸(앞에 세울 그림이 있어야 하는 칸)을 셈한다.
 * 맵과 방향마다 한 번 만든다.
 */
export class HillView {
  private readonly cells: (HillViewCell | undefined)[];
  /** 뒤의 낮은 칸에 선 것을 가리는 칸(월드 칸 번호) */
  readonly covers = new Set<number>();

  constructor(
    readonly hill: Hill,
    readonly r: number,
  ) {
    const n = hill.size;
    const back = (4 - r) % 4;
    this.cells = new Array(n * n);
    for (let vy = 0; vy < n; vy++) {
      for (let vx = 0; vx < n; vx++) {
        const { x, y } = r ? turnPoint(vx, vy, back, n - 1) : { x: vx, y: vy };
        if (hill.isOutside(x, y)) continue;
        const slope = hill.slopeAt(x, y);
        const dir = slope ? turnPoint(slope.dx, slope.dy, r, 0) : { x: 0, y: 0 };
        const over = hill.crossingAt(x, y);
        const arch = over === 'arch';
        this.cells[vx + vy * n] = { vx, vy, x, y, level: hill.floorAt(x, y), dx: dir.x, dy: dir.y, stairs: slope?.stairs ?? false, water: hill.isWater(x, y), deck: arch || over === 'rope' ? hill.levelAt(x, y) : 0, arch, hollow: hill.isHollow(x, y) };
      }
    }
    for (const c of this.cells) if (c && this.top(c) > 0 && this.hidesBehind(c)) this.covers.add(c.x + c.y * n);
  }

  /** 보기 칸. 맵 밖이면 undefined(그리는 쪽은 높이 0의 빈 곳으로 본다) */
  at(vx: number, vy: number): HillViewCell | undefined {
    const n = this.hill.size;
    return vx < 0 || vy < 0 || vx >= n || vy >= n ? undefined : this.cells[vx + vy * n];
  }

  /** 월드 칸의 보기 칸 */
  cellOf(x: number, y: number) {
    const v = turnPoint(x, y, this.r, this.hill.size - 1);
    return this.at(v.x, v.y);
  }

  /** 칸의 가장 높은 자리(px). 흔들다리·돌다리가 걸렸으면 다리 바닥이다. */
  top(c: HillViewCell) {
    return c.deck ? c.deck * TERRACE : this.floorTop(c);
  }

  /** 땅의 가장 높은 자리(px): 흔들다리는 셈하지 않는다. */
  floorTop(c: HillViewCell) {
    return (c.level + (c.dx || c.dy ? 1 : 0)) * TERRACE;
  }

  /** 뒤쪽 몇 줄 안에 이 칸보다 낮아서, 거기 선 것의 발이 이 칸에 가려지는 칸이 있는지 */
  private hidesBehind(c: HillViewCell) {
    for (let j = 0; j <= HIDE_REACH; j++) {
      for (let i = Math.max(0, j - 1); i <= Math.min(HIDE_REACH, j + 1); i++) {
        if (!i && !j) continue;
        const b = this.at(c.vx - i, c.vy - j);
        if (!b) continue;
        const drop = this.top(c) - (b.deck || b.level) * TERRACE;
        if (drop > 0 && 8 * (i + j) + 4 * Math.abs(i - j) - drop < FOOT) return true;
      }
    }
    return false;
  }

  /** 칸 안 자리 (u, v)(보기 축, 0~1)의 높이(px). 돌계단은 디딤 높이로 끊는다. */
  height(c: HillViewCell, u: number, v: number) {
    const base = c.level * TERRACE;
    if (!c.dx && !c.dy) return base;
    const along = c.dx ? (c.dx > 0 ? u : 1 - u) : c.dy > 0 ? v : 1 - v;
    if (!c.stairs) return base + TERRACE * along;
    return base + (TERRACE / STAIR_STEPS) * Math.min(STAIR_STEPS, Math.floor(along * STAIR_STEPS + 1e-6) + 1);
  }
}

const VIEWS = new WeakMap<Hill, (HillView | undefined)[]>();

/** 맵과 보기 회전마다 한 번 셈해 두는 HillView */
export function hillView(hill: Hill, r: number) {
  let views = VIEWS.get(hill);
  if (!views) VIEWS.set(hill, (views = []));
  return (views[r] ??= new HillView(hill, r));
}
