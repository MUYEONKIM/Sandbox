import type { PlainMapId, SpotKey } from '../net/plains';
import type { MapId } from './maps';

/** 평원 여정의 맵과 자리(2026-12-27). 몬스터 자리는 HillMap.spots가 갖고, 여기에는 드나드는 곳과 F로 쓰는 물건의 칸만 있다. */
const PLAIN_MAPS: readonly string[] = ['duskfield', 'goldpath', 'bramble', 'beasthill'];
export const isPlainMap = (id: string): id is PlainMapId => PLAIN_MAPS.includes(id);

/** 떠나면 서는 칸(들판 북서쪽 길 끝 안쪽)과, 나오면 서는 칸(시작마을 깃발 앞) */
export const PLAIN_ENTRY = { x: 2, y: 13 } as const;
export const PLAIN_FLAG = { x: 57, y: 49 } as const;

interface UseSpot {
  /** 물건이 차지한 칸들과 그 앞에 서는 칸 */
  cells: readonly (readonly [number, number])[];
  stand: readonly [number, number];
}
const area = (x: number, y: number, w: number, d: number) => Array.from({ length: w * d }, (_, i) => [x + (i % w), y + Math.floor(i / w)] as const);

/** 쉼터의 모닥불. stand가 지고 나서 일어나는 칸이다 */
export const PLAIN_CAMPS: Partial<Record<MapId, UseSpot>> = {
  goldpath: { cells: [[13, 40]], stand: [13, 39] },
  bramble: { cells: [[11, 31]], stand: [11, 30] },
};
/** 낯선 곳의 물건. 번호는 HillMap.spots.nook의 차례다 */
export const PLAIN_NOOKS: Partial<Record<MapId, readonly (UseSpot & { spot: SpotKey })[]>> = {
  goldpath: [{ spot: 'goldpath:nook:0', cells: area(56, 31, 3, 1), stand: [57, 32] }],
  bramble: [
    { spot: 'bramble:nook:0', cells: area(10, 16, 2, 2), stand: [11, 18] },
    { spot: 'bramble:nook:1', cells: area(48, 6, 2, 2), stand: [48, 8] },
  ],
};
