import type { PlainBook, PlainMapId, PlainRegion, SpotKey } from '../net/plains';
import type { MapId } from './maps';

/** 평원 여정의 맵과 자리(2026-12-27). 몬스터 자리는 HillMap.spots가 갖고, 여기에는 드나드는 곳과 F로 쓰는 물건의 칸만 있다. */
const FIRST: PlainRegion = { id: 'plain', name: '평원', maps: ['duskfield', 'goldpath', 'bramble', 'beasthill'], entry: 'duskfield', rests: ['goldpath', 'bramble'] };
const MARSH: readonly PlainMapId[] = ['marshgate', 'isleway', 'blackpool', 'wraithfen'];
const FOREST: readonly PlainMapId[] = ['rootgate', 'gladeway', 'thornway', 'oldgrove'];
const CLIFF: readonly PlainMapId[] = ['cragfoot', 'ledgepath', 'windgap', 'cragtop'];
const PLAIN_MAPS: readonly string[] = [...FIRST.maps, ...MARSH, ...FOREST, ...CLIFF];
export const isPlainMap = (id: string): id is PlainMapId => PLAIN_MAPS.includes(id);

/** 이 맵의 지역. 켠 지역이 하나뿐인 서버는 지역을 주지 않는다: 첫 지역으로 본다. 꺼진 지역의 맵이면 undefined */
export const regionOf = (book: PlainBook, map: string) => (book.regions ?? [FIRST]).find((r) => r.maps.includes(map));

/** 맵 위 몬스터의 그림 장(public/sprites/trip/). 다른 지역의 그림은 그 지역에 들어갈 때 받는다 */
export const foeSheetOf = (map: PlainMapId) => (MARSH.includes(map) ? 'field-marsh' : FOREST.includes(map) ? 'field-forest' : CLIFF.includes(map) ? 'field-cliff' : 'field');

/** 지역마다 떠나면 서는 칸(입구 맵의 길 끝 안쪽)과, 나오면 서는 칸(시작마을 야영지의 돌문 앞) */
export const PLAIN_ENTRY: Partial<Record<MapId, { x: number; y: number }>> = { duskfield: { x: 2, y: 13 }, marshgate: { x: 39, y: 57 }, rootgate: { x: 28, y: 57 }, cragfoot: { x: 26, y: 57 } };
export const PLAIN_FLAG = { x: 53, y: 49 } as const;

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
  isleway: { cells: [[24, 47]], stand: [24, 46] },
  blackpool: { cells: [[47, 14]], stand: [47, 13] },
  gladeway: { cells: [[22, 43]], stand: [22, 42] },
  thornway: { cells: [[46, 19]], stand: [46, 18] },
  ledgepath: { cells: [[31, 23]], stand: [30, 23] },
  windgap: { cells: [[51, 47]], stand: [51, 46] },
};
/** 낯선 곳의 물건. 번호는 HillMap.spots.nook의 차례다 */
export const PLAIN_NOOKS: Partial<Record<MapId, readonly (UseSpot & { spot: SpotKey })[]>> = {
  goldpath: [{ spot: 'goldpath:nook:0', cells: area(56, 31, 3, 1), stand: [57, 32] }],
  bramble: [
    { spot: 'bramble:nook:0', cells: area(10, 16, 2, 2), stand: [11, 18] },
    { spot: 'bramble:nook:1', cells: area(48, 6, 2, 2), stand: [48, 8] },
  ],
  isleway: [
    { spot: 'isleway:nook:0', cells: area(45, 43, 3, 2), stand: [46, 45] },
    { spot: 'isleway:nook:1', cells: area(28, 10, 2, 2), stand: [29, 12] },
  ],
  blackpool: [{ spot: 'blackpool:nook:0', cells: area(33, 28, 2, 2), stand: [33, 30] }],
  gladeway: [
    { spot: 'gladeway:nook:0', cells: area(35, 9, 2, 2), stand: [36, 11] },
    { spot: 'gladeway:nook:1', cells: area(55, 26, 3, 3), stand: [55, 29] },
  ],
  thornway: [{ spot: 'thornway:nook:0', cells: area(8, 30, 2, 2), stand: [10, 31] }],
  ledgepath: [{ spot: 'ledgepath:nook:0', cells: area(5, 26, 4, 3), stand: [7, 29] }],
  windgap: [
    { spot: 'windgap:nook:0', cells: area(9, 7, 3, 3), stand: [10, 10] },
    { spot: 'windgap:nook:1', cells: area(56, 28, 2, 2), stand: [56, 30] },
  ],
};
