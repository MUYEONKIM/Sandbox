import type { HillMap } from './hillMaps';
import { RUN_MARSH } from './run/marsh';
import { RUN_PLAIN } from './run/plain';

/**
 * 한 가지 일만 하는 작은 맵들(16~24칸). 지역마다 파일 하나(run/<지역>.ts)이고, 새 지역은 아래 RUN_MAPS에 한 줄을 더하면 된다.
 * 이름, 바닥, 화면 회전, 곡, 도움말, 블록 금지는 모두 여기서 나오므로 맵마다 고칠 곳이 없다. id는 <지역>run_<이름>이다(서버도 이 꼴로 작은 맵을 알아본다).
 * 길 끝이 없고 대륙 지도에 나오지 않는다(offMap).
 */
export const RUN_MAPS = { ...RUN_PLAIN, ...RUN_MARSH };

export type RunMapId = keyof typeof RUN_MAPS;
export const isRunMap = (id: string): id is RunMapId => Object.hasOwn(RUN_MAPS, id);
/** 이 작은 맵의 지역(plain 등) */
export const runRegion = (id: RunMapId) => id.slice(0, id.indexOf('run_'));

export type RunCell = readonly [x: number, y: number];

/** 물건 하나를 세우는 자리: 그림과 차지하는 칸, 다가가 서는 칸 */
export interface RunThing {
  sprite: NonNullable<HillMap['props']>[number]['sprite'];
  x: number;
  y: number;
  w: number;
  d: number;
  stand: RunCell;
}

/** 작은 맵의 자리들. 맵의 종류에 맞는 것만 적는다. */
export interface RunSpots {
  /** 들어서는 칸과 바라보는 쪽(칸 방향) */
  enter: { at: RunCell; face: RunCell };
  /** 무리, 강적, 군주가 서는 칸과 어슬렁거리는 반지름(0이면 제자리) */
  foe?: { at: RunCell; r: number };
  /** 걸어 들어갈 수 있는 키 큰 풀숲 칸들 */
  grass?: readonly RunCell[];
  /** 바위가 놓인 네 칸, 미는 사람이 서는 칸들, 굴러가며 지나는 칸들(차례대로, 바위의 위쪽 귀퉁이 칸) */
  rock?: { cells: readonly RunCell[]; push: readonly RunCell[]; path: readonly RunCell[] };
  /** 상자 셋: 놓인 칸과 여는 사람이 서는 칸. 그림은 나무, 쇠, 돌 차례다 */
  chests?: readonly { at: RunCell; stand: RunCell }[];
  /** 물건 하나를 이야기마다 갈아 끼운다(dressRun). 처음에는 첫 이야기의 것이 서 있다. */
  odd?: Readonly<Record<string, RunThing>>;
  fire?: { at: RunCell; stand: RunCell };
  /** 동료가 앉는 통나무 칸 둘과 바라보는 쪽 */
  seats?: readonly { at: RunCell; face: RunCell }[];
  pack?: { at: RunCell; stand: RunCell };
  tent?: { cells: readonly RunCell[]; stand: RunCell };
  /** 물결이 차례로 도는 물 칸들(한 바퀴, 끝에서 처음으로 이어진다). 칸마다 바로 옆에 걸을 수 있는 땅이 있다. foe.at은 그 가운데 들어서는 칸에서 가까운 물 칸이다. */
  ripple?: { water: readonly RunCell[] };
  /** 물막이: 놓인 자리(두 칸의 위쪽 귀퉁이), 닫힌 그림(맵의 props에 서 있다)과 열린 그림, 돌리는 사람이 서는 칸, 물이 빠질 칸들 */
  sluice?: { at: RunCell; sprite: RunThing['sprite']; turned: RunThing['sprite']; stand: RunCell; pool: readonly RunCell[] };
  /** 징검돌: 들어온 쪽 끝 칸 a, 건너편 끝 칸 b, 그 사이의 돌이 놓인 물 칸들(a 쪽부터). 돌 그림은 맵의 trees에 있다. */
  stones?: { a: readonly RunCell[]; b: readonly RunCell[]; over: readonly RunCell[] };
  /** 떠다니는 불빛이 처음 떠 있는 칸(물 위) */
  wisp?: { rest: RunCell };
}

/** 낯선 곳의 맵에 이 이야기의 물건을 세운다. 맵에 들어가기 전에 부른다. 그 이야기가 없는 맵이면 false */
export function dressRun(id: RunMapId, tale: string): boolean {
  const map: HillMap = RUN_MAPS[id];
  const thing = map.run?.odd?.[tale];
  if (!thing) return false;
  const old = new Set(Object.values(map.run!.odd!).map(({ sprite }) => sprite));
  const { sprite, x, y, w, d } = thing;
  map.props = [...(map.props ?? []).filter((p) => !old.has(p.sprite)), { sprite, x, y, w, d }];
  return true;
}
