import { MAP_SIZE, TILE_H, TILE_W } from './config';

/** 월드 좌표에서 맵 (0,0) 칸의 위쪽 꼭짓점 위치 */
export const ORIGIN_X = (MAP_SIZE * TILE_W) / 2;
export const ORIGIN_Y = 72;

/**
 * 보기 회전(2026-12-05, Q/E 90도 화면 전환 0단계, 공유 노트 plan-rotate-1205.md 1.1).
 * 칸 좌표(월드)는 그대로 두고 화면에 그릴 때만 맵 가운데를 중심으로 r번 90도 돌린다. 맵의 틀은 모두 정사각형이라(map.size) 돌려도 월드 범위가 같다. 가로와 세로가 다르거나 테두리가 들쭉날쭉한 맵은 틀 안에 맵 밖 칸을 둔다(terrain.ts).
 * - 이어진 점(칸 모서리 기준, 0~N): r=1이면 (N − gy, gx), r=2면 (N − gx, N − gy), r=3이면 (gy, N − gx).
 * - 칸 번호(칸 왼쪽 위 = 정수): 칸 (x, y)는 r=1에서 칸 (N − 1 − y, x)가 된다. depthOf·viewCell이 이 셈이다.
 * - r=1은 화면에서 맵이 시계 방향으로 돈 모습이다(월드 +x가 화면 왼쪽 아래로 감). E가 r+1, Q가 r−1(제가 정한 것).
 * 회전 0일 때는 모든 함수가 예전과 같은 값을 준다. 회전은 맵마다 GameScene이 setView로 정한다.
 */
let turn = 0;
let span = MAP_SIZE;

/**
 * 이어진 점 (gx, gy)를 한 변 n인 맵에서 회전 r로 돌린 점(지금 보기 상태와 상관없는 순수한 셈, 미리 굽기용).
 * 칸 번호는 n − 1을, 방향(한 칸 이동량)은 n = 0을 넣으면 같은 셈이다. 되돌리기는 r 대신 (4 − r) % 4.
 */
export function turnPoint(gx: number, gy: number, r: number, n: number) {
  switch (r) {
    case 1:
      return { x: n - gy, y: gx };
    case 2:
      return { x: n - gx, y: n - gy };
    case 3:
      return { x: gy, y: n - gx };
    default:
      return { x: gx, y: gy };
  }
}

/** 지금 보기 회전(0~3) */
export function viewTurn() {
  return turn;
}

/** 맵 한 변 칸 수와 보기 회전을 정한다. 맵에 들어갈 때와 Q/E를 누를 때 GameScene이 부른다. */
export function setView(r: number, size: number) {
  turn = ((Math.round(r) % 4) + 4) % 4;
  span = size;
}

/** 월드의 이어진 점을 보기 좌표로 */
export function toView(gx: number, gy: number) {
  switch (turn) {
    case 1:
      return { x: span - gy, y: gx };
    case 2:
      return { x: span - gx, y: span - gy };
    case 3:
      return { x: gy, y: span - gx };
    default:
      return { x: gx, y: gy };
  }
}

/** 보기 좌표의 이어진 점을 월드로 */
export function fromView(vx: number, vy: number) {
  switch (turn) {
    case 1:
      return { x: vy, y: span - vx };
    case 2:
      return { x: span - vx, y: span - vy };
    case 3:
      return { x: span - vy, y: vx };
    default:
      return { x: vx, y: vy };
  }
}

/** 칸 번호(월드)를 보기 칸 번호로. 소수도 된다(칸 안의 자리). */
export function viewCell(x: number, y: number) {
  const n = span - 1;
  switch (turn) {
    case 1:
      return { x: n - y, y: x };
    case 2:
      return { x: n - x, y: n - y };
    case 3:
      return { x: y, y: n - x };
    default:
      return { x, y };
  }
}

/** 보기 칸 번호를 월드 칸 번호로 */
export function worldCell(vx: number, vy: number) {
  const n = span - 1;
  switch (turn) {
    case 1:
      return { x: vy, y: n - vx };
    case 2:
      return { x: n - vx, y: n - vy };
    case 3:
      return { x: n - vy, y: vx };
    default:
      return { x: vx, y: vy };
  }
}

/** 월드 방향(격자 한 칸 이동량)을 보기 방향으로 */
export function viewDir(dx: number, dy: number) {
  switch (turn) {
    case 1:
      return { dx: -dy, dy: dx };
    case 2:
      return { dx: -dx, dy: -dy };
    case 3:
      return { dx: dy, dy: -dx };
    default:
      return { dx, dy };
  }
}

/** 보기 방향을 월드 방향으로 */
export function worldDir(dx: number, dy: number) {
  switch (turn) {
    case 1:
      return { dx: dy, dy: -dx };
    case 2:
      return { dx: -dx, dy: -dy };
    case 3:
      return { dx: -dy, dy: dx };
    default:
      return { dx, dy };
  }
}

/** 월드 칸 사각형(왼쪽 위 칸 x0, y0에서 x로 a칸, y로 b칸)이 보기에서 차지하는 사각형 */
export function viewRect(x0: number, y0: number, a: number, b: number) {
  const p = viewCell(x0, y0);
  const q = viewCell(x0 + a - 1, y0 + b - 1);
  const vx = Math.min(p.x, q.x);
  const vy = Math.min(p.y, q.y);
  return { x0: vx, y0: vy, a: Math.abs(q.x - p.x) + 1, b: Math.abs(q.y - p.y) + 1 };
}

/** 보기 좌표의 이어진 점을 월드 픽셀로(손으로 쓰던 투영 식은 이것을 쓴다) */
export function projectView(vx: number, vy: number) {
  return {
    x: ORIGIN_X + ((vx - vy) * TILE_W) / 2,
    y: ORIGIN_Y + ((vx + vy) * TILE_H) / 2,
  };
}

/** 격자 좌표(소수 가능)를 월드 픽셀 좌표로 변환한다. */
export function gridToWorld(gx: number, gy: number) {
  let vx = gx;
  let vy = gy;
  if (turn === 1) {
    vx = span - gy;
    vy = gx;
  } else if (turn === 2) {
    vx = span - gx;
    vy = span - gy;
  } else if (turn === 3) {
    vx = gy;
    vy = span - gx;
  }
  return {
    x: ORIGIN_X + ((vx - vy) * TILE_W) / 2,
    y: ORIGIN_Y + ((vx + vy) * TILE_H) / 2,
  };
}

/** 월드 픽셀 좌표를 격자 좌표(소수)로 변환한다. */
export function worldToGrid(wx: number, wy: number) {
  const u = (wx - ORIGIN_X) / (TILE_W / 2);
  const v = (wy - ORIGIN_Y) / (TILE_H / 2);
  const vx = (u + v) / 2;
  const vy = (v - u) / 2;
  if (!turn) return { gx: vx, gy: vy };
  const g = fromView(vx, vy);
  return { gx: g.x, gy: g.y };
}

/** 칸 중심의 월드 좌표 */
export function tileCenter(x: number, y: number) {
  return gridToWorld(x + 0.5, y + 0.5);
}

/** 칸의 화면 꼭짓점(월드 픽셀): 위·오른쪽·아래·왼쪽. 회전해도 화면에서 그 자리인 꼭짓점이다. */
export function tileCorner(x: number, y: number, corner: 'top' | 'right' | 'bottom' | 'left') {
  const c = viewCell(x, y);
  const dx = corner === 'right' || corner === 'bottom' ? 1 : 0;
  const dy = corner === 'left' || corner === 'bottom' ? 1 : 0;
  return projectView(c.x + dx, c.y + dy);
}

/** 화면 아래쪽(앞쪽)에 있을수록 나중에 그려지도록 하는 깊이 값. (gx, gy)는 칸 번호(소수 가능)다. */
export function depthOf(gx: number, gy: number) {
  switch (turn) {
    case 1:
      return 100 + (span - 1 - gy + gx) * 10;
    case 2:
      return 100 + (2 * (span - 1) - gx - gy) * 10;
    case 3:
      return 100 + (gy + span - 1 - gx) * 10;
    default:
      return 100 + (gx + gy) * 10;
  }
}

/** 칸의 화면 앞뒤 차례(보기 칸 x + y). 회전 0이면 x + y다. 같은 층 안 작은 깊이 차(바닥 타일 등)에 쓴다. */
export function viewOrder(x: number, y: number) {
  const c = viewCell(x, y);
  return c.x + c.y;
}

/** 칸 사각형 중 화면에서 가장 앞 칸의 깊이(큰 가구·건물). 회전 0이면 depthOf(x0 + a − 1, y0 + b − 1)과 같다. */
export function areaDepth(x0: number, y0: number, a: number, b: number) {
  if (!turn) return depthOf(x0 + a - 1, y0 + b - 1);
  return Math.max(depthOf(x0, y0), depthOf(x0 + a - 1, y0), depthOf(x0, y0 + b - 1), depthOf(x0 + a - 1, y0 + b - 1));
}

/** 두 칸 사이를 걷는 동안의 깊이: 보기에서 축마다 앞쪽 값을 고른 칸. 회전 0이면 depthOf(max x, max y)와 같다. */
export function stepDepth(ax: number, ay: number, bx: number, by: number) {
  if (!turn) return depthOf(Math.max(ax, bx), Math.max(ay, by));
  const p = viewCell(ax, ay);
  const q = viewCell(bx, by);
  return 100 + (Math.max(p.x, q.x) + Math.max(p.y, q.y)) * 10;
}

/**
 * 깊이가 바뀔 때만 setDepth를 부른다. Phaser는 같은 값을 넣어도 장면의 그림 전체를 다시 정렬하므로(블록이 많은 벌목장에서 매 프레임 1.2ms),
 * 매 프레임 깊이를 맞추는 곳(캐릭터, 설치 미리보기)은 이것을 쓴다.
 */
export function keepDepth<T extends { depth: number; setDepth(value: number): unknown }>(object: T, depth: number): T {
  if (object.depth !== depth) object.setDepth(depth);
  return object;
}
