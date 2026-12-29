/**
 * 목장(2026-12-29)의 자리표. 그림과 맵(hills/ranch.ts, rooms/barn.ts)과 동물(규칙)이 함께 읽는다. 다른 파일을 부르지 않는 자료뿐이다.
 * 칸 좌표는 모두 그 맵의 칸이다. 축사 안은 방 안쪽 (0, 0)부터 세고, 맵의 칸은 거기에 15(cityRooms.ts ROOM_AT)를 더한 것이다(barnTile).
 */
export type Cell = readonly [x: number, y: number];
/** 끝 칸까지 드는 칸 사각형 */
export type Rect = readonly [x0: number, y0: number, x1: number, y1: number];

export type RanchKind = 'hen' | 'duck' | 'pig' | 'sheep' | 'goat' | 'cow';

export interface RanchField {
  /** 동물이 다니는 칸 사각형(울타리 안쪽). 그 안의 막힌 칸(나무, 구유, 물)은 World.isWalkable로 거른다. */
  graze: Rect;
  /** 울타리의 열린 자리(칸들) */
  gate: readonly Cell[];
}

/** 동물마다 낮에 나와 있는 자리 */
export const RANCH_FIELDS: Readonly<Record<RanchKind, RanchField>> = {
  hen: { graze: [15, 12, 24, 14], gate: [] },
  duck: { graze: [34, 28, 45, 37], gate: [[38, 27], [39, 27]] },
  pig: { graze: [19, 19, 24, 23], gate: [[21, 18], [22, 18]] },
  sheep: { graze: [18, 28, 29, 37], gate: [[17, 31], [17, 32]] },
  goat: { graze: [32, 1, 36, 7], gate: [] },
  cow: { graze: [29, 15, 40, 23], gate: [[28, 19], [28, 20]] },
};

/** 연못의 물 칸을 도는 길(오리가 헤엄치는 차례, 끝에서 처음으로 이어진다) */
export const RANCH_SWIM: readonly Cell[] = [[38, 32], [39, 31], [40, 31], [41, 31], [42, 32], [43, 33], [42, 34], [41, 35], [40, 35], [39, 34], [38, 33]];
/** 진흙 자리의 가운데와 반지름(칸). 돼지가 눕는 곳 */
export const RANCH_MUD = { x: 22, y: 21.4, r: 2.3 } as const;
/** 염소가 올라서는 자리: 칸(소품이 막는 칸)과 그 위의 높이(px) */
export const RANCH_PERCHES: readonly { at: Cell; up: number }[] = [
  { at: [32, 5], up: 14 },
  { at: [33, 4], up: 24 },
  { at: [34, 3], up: 36 },
  { at: [45, 9], up: 38 },
];
/** 닭이 드나드는 바깥 닭장의 문 앞 칸 */
export const RANCH_COOP_DOOR: Cell = [17, 12];
/** 목장지기 보리가 서는 칸 */
export const RANCH_KEEPER: Cell = [4, 16];
/** 축사 문 앞 칸 */
export const RANCH_BARN_FRONT: Cell = [10, 13];
/** 바깥 여물통과 물통이 놓일 빈 칸(그림은 규칙이 놓음) */
export const RANCH_TROUGHS: readonly { kind: 'trough' | 'water'; at: Cell }[] = [
  { kind: 'trough', at: [32, 22] },
  { kind: 'water', at: [36, 22] },
  { kind: 'trough', at: [24, 23] },
  { kind: 'water', at: [26, 36] },
];

/** 목장의 울타리: 칸 사각형의 둘레에 서고 gate 칸만 비운다. */
export const RANCH_PENS: readonly { ring: Rect; gate: readonly Cell[] }[] = [
  { ring: [28, 14, 41, 24], gate: RANCH_FIELDS.cow.gate },
  { ring: [17, 27, 30, 38], gate: RANCH_FIELDS.sheep.gate },
  { ring: [33, 27, 46, 38], gate: RANCH_FIELDS.duck.gate },
  { ring: [18, 18, 25, 24], gate: RANCH_FIELDS.pig.gate },
];

/* ── 축사 안(barn1~barn60) ── */

export const BARN_SIZE = [26, 22] as const;
/** 방 안쪽 칸 → 맵의 칸 */
export const barnTile = ([x, y]: Cell): { x: number; y: number } => ({ x: x + 15, y: y + 15 });

export interface BarnStall {
  /** 이 우리가 열리는 축사의 크기 */
  level: 1 | 2 | 3;
  /** 우리 안쪽 칸들 */
  area: Rect;
  /** 자고 쉬는 칸 */
  bed: Cell;
  /** 우리에서 통로로 나오는 칸 */
  out: Cell;
}

/**
 * 우리 열두 자리: 뒤 오른쪽 벽(y 0)을 따라 여섯, 앞 왼쪽 벽(y 21)을 따라 여섯. 문(x 25)에서 가까운 넷이 1, 그 안쪽 넷이 2, 가장 안쪽 넷이 3이다.
 * 한 자리는 두 칸 폭 네 칸 깊이이고, 칸막이는 자리와 자리 사이의 칸(x + 2)에 선다. 문 앞 여덟 칸(x 18~25)은 우유 선반과 작업대, 닭 자리다.
 */
const stall = (level: 1 | 2 | 3, x: number, back: boolean): BarnStall =>
  back ? { level, area: [x, 0, x + 1, 3], bed: [x, 1], out: [x, 5] } : { level, area: [x, 18, x + 1, 21], bed: [x, 20], out: [x, 16] };
export const BARN_STALLS: readonly BarnStall[] = ([[1, 15], [1, 12], [2, 9], [2, 6], [3, 3], [3, 0]] as const).flatMap(([level, x]) => [stall(level, x, true), stall(level, x, false)]);
export const barnStalls = (level: number) => BARN_STALLS.filter((s) => s.level <= level);
/** 크기마다 열린 바닥의 가장 안쪽 x. 이보다 안쪽은 판자와 짐으로 막혀 있다. */
export const BARN_OPEN_X = { 1: 12, 2: 6, 3: 0 } as const;
/** 가운데 통로에서 동물이 다니는 칸 사각형 */
export const barnAisle = (level: 1 | 2 | 3): Rect => [level === 3 ? 3 : BARN_OPEN_X[level], 5, 23, 16];
/** 닭의 홰(횃대에 앉는 칸, 소품이 막는 칸)와 둥지 */
export const BARN_ROOSTS: readonly Cell[] = [[19, 18], [20, 18], [21, 18]];
export const BARN_NESTS: readonly Cell[] = [[19, 21], [20, 21], [21, 21]];
/** 긴 여물통(x축으로 긺, 두 칸씩 두 개)과 물통. 그림은 규칙이 놓고 칸도 규칙이 막는다. */
export const BARN_TROUGHS: readonly Cell[] = [[14, 10], [16, 10]];
export const BARN_WATER: Cell = [19, 10];
