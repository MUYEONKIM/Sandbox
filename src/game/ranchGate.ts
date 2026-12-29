/**
 * 목장이 열렸는지, 내 축사가 몇 번인지, 축사마다 얼마나 넓은지(2026-12-29). 서버가 준 값만 들고 있고 다른 파일을 부르지 않는다.
 * 닫혀 있으면 시작마을의 축사는 서 있고 문만 열리지 않는다. 정류장 이름도 없다.
 */
export const BARN_COUNT = 60;
/** 시작마을 축사의 문 앞 칸(maps.ts VILLAGE_DOORS). 나오면 여기에 선다. */
export const RANCH_DOOR = { x: 59, y: 21 } as const;
export type BarnLevel = 1 | 2 | 3;

let open = false;
/** 열렸는지는 접속할 때 한 번 정한다: 문과 정류장이 도중에 어긋나지 않게 한다. */
let settled = false;
let mine = 0;
const levels = new Map<number, BarnLevel>();

export const ranchOpen = () => open;
/** 축사 맵의 번호(barn7 → 7). 축사가 아니면 0 */
export function barnNo(id: unknown): number {
  const found = typeof id === 'string' ? /^barn([1-9]\d?)$/.exec(id) : null;
  const no = found ? Number(found[1]) : 0;
  return no <= BARN_COUNT ? no : 0;
}
/** 목장의 축사 문이 들어가는 맵: 내 축사. 아직 받은 번호가 없으면 null */
export const myBarn = () => (mine ? `barn${mine}` : null);
export const barnLevel = (no: number): BarnLevel => levels.get(no) ?? 1;

export interface RanchFacts {
  on: boolean;
  /** 이 값이 말하는 축사 번호. 0이면 아직 받지 못했다 */
  barn: number;
  level: number;
}

/** 첫 답을 더 기다리지 않는다: 이 뒤로는 열림이 바뀌지 않는다. */
export const settleRanch = () => void (settled = true);

/** 서버 값을 넣는다. own이면 내 축사의 것이다. 달라진 것이 있으면 true */
export function setRanch({ on, barn, level }: RanchFacts, own: boolean): boolean {
  const size = Math.max(1, Math.min(3, Math.round(level) || 1)) as BarnLevel;
  const same = (!own || barn === mine) && (!barn || barnLevel(barn) === size);
  if (own && !settled) {
    open = on;
    settled = true;
  }
  if (own) mine = barn >= 1 && barn <= BARN_COUNT ? barn : 0;
  if (barn) levels.set(barn, size);
  return !same;
}
