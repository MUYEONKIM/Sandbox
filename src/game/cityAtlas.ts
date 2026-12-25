import type { SpriteName } from '../art/sprites';
import { PLAINS_SIZE } from '../config';
import { doorSpot, hillBuildings } from './cityBuildings';
import { liftStops } from './cityRooms';
import { continent, exitPoint, landBounds, TOWN, type Continent, type ContinentId, type ContinentSpot } from './continent';
import { hillMap, hillSize, isHillMap, type HillExit, type HillMapId, type MapSide } from './hillMaps';
import { MAP_LINKS, TOWN_ENDS } from './mapLinks';
import { isMapId, portalsOf } from './maps';
import { isVilla } from './tower';
import { TOWN_STOPS } from './townPlan';
import type { Tile } from './world';

/**
 * 도시 지도의 자리표(2026-12-25). 대륙 지도(continent.ts)와 따로 둔 한 장이고, 대륙 지도에 없는 구역(hillMaps.ts offMap)을 놓는다.
 * 구역은 칸(col, row)에 적는다: col은 동쪽으로, row는 남쪽으로 커진다. 구역이 늘면 CITY_SPOTS에 한 줄 더한다(음수 칸도 됨).
 * 길, 정류장 점, 대표 건물 자리는 적지 않는다. 맵 자료(MAP_LINKS, TOWN_LINKS, stops, buildings, props)에서 읽는다.
 * 한 칸의 크기는 놓인 맵들 가운데 가장 넓은 땅에 틈(GAP)을 더한 것이고, 맵은 칸 가운데에 선다.
 */

/** 집이 있는 동네의 맵. 겉모습이 다른 안으로 정해지면 이 이름만 바꾼다. */
const HOMES: HillMapId = 'cityhomes';

export interface CitySpotDef {
  map: ContinentId;
  col: number;
  row: number;
  /** 지도에 작은 그림으로 올리는 대표 건물(그 맵의 buildings나 props에 있는 그림 이름). 자리는 맵 자료에서 찾는다. */
  sights?: readonly SpriteName[];
}

export const CITY_SPOTS: readonly CitySpotDef[] = [
  { map: 'citytower', col: 0, row: 0, sights: ['city/tw-tower'] },
  { map: 'citypark', col: 1, row: 0, sights: ['city/pk-pavilion'] },
  { map: HOMES, col: 1, row: 1, sights: ['villa/house'] },
  { map: TOWN, col: 2, row: 1 },
  // 한 구역의 작은 맵들은 구역 칸 (번화가는 0, 1) 둘레에 소수 칸으로 놓는다. 이웃과 겹치지 않게 맵 크기의 반과 틈을 본다.
  { map: 'citydown', col: 0, row: 1.1, sights: ['city/dn-clock'] },
  { map: 'downshops', col: 0, row: 0.72 },
  { map: 'downplaza', col: 0.52, row: 0.72 },
  { map: 'downalley', col: -0.2, row: 1.62 },
  { map: 'cityschool', col: 1.05, row: 1.62, sights: ['city/sc-shop'] },
  { map: 'schoolyard', col: 0.42, row: 1.9, sights: ['city/sc-main'] },
  { map: 'schoolback', col: 0.42, row: 1.38, sights: ['city/sc-greenhouse'] },
  { map: 'homealley', col: 0.72, row: 2.42, sights: ['city/ln-books'] },
  { map: 'homevilla', col: 1.2, row: 2.3, sights: ['city/ln-villa-a'] },
  // 문화 거리는 중앙공원 (1, 0)의 북쪽
  { map: 'cityarts', col: 1, row: -0.78, sights: ['city/ar-library'] },
  { map: 'artsway', col: 1.63, row: -0.78, sights: ['city/ar-theater'] },
  // 강변은 (-1, 1) 둘레
  { map: 'cityriver', col: -0.72, row: 1.12, sights: ['city/rv-cafe'] },
  { map: 'riverdock', col: -1.3, row: 1.05, sights: ['city/rv-ticket'] },
  { map: 'riverbridge', col: -0.72, row: 0.62 },
  // 시장 골목은 뒷골목 아래 (-0.2, 2) 둘레
  { map: 'citymarket', col: -0.2, row: 2.0, sights: ['city/mk-noodle'] },
  { map: 'marketyard', col: -0.12, row: 2.39, sights: ['city/mk-pottery'] },
  // 놀이동산은 강 건너 북쪽으로 한 줄
  { map: 'fairgate', col: -0.72, row: 0.08, sights: ['city/fr-ticket'] },
  { map: 'fairround', col: -0.72, row: -0.48, sights: ['city/fr-snack'] },
  { map: 'fairwheel', col: -0.72, row: -1.05 },
  // 역 앞 광장은 시장 골목 서쪽
  { map: 'citygate', col: -0.86, row: 2.02, sights: ['city/pk-clock'] },
];

/** 칸과 칸 사이에 남기는 틈(맵 칸, 제가 정한 것) */
const GAP = 16;
const STEP: Record<MapSide, readonly [number, number]> = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };

interface Point {
  x: number;
  y: number;
}

const rowsOf = (id: ContinentId) => (id === TOWN ? null : hillMap(id).rows);

/** 길 끝 가운데의 바깥 가장자리 점(맵 칸 좌표). 시작마을은 네모라 그 변 위의 점이다. */
function endPoint(map: ContinentId, end: HillExit): Point {
  if (map !== TOWN) return exitPoint(map, end);
  const mid = end.from + end.width / 2;
  return end.side === 'west' ? { x: 0, y: mid } : end.side === 'east' ? { x: PLAINS_SIZE, y: mid } : end.side === 'north' ? { x: mid, y: 0 } : { x: mid, y: PLAINS_SIZE };
}

let made: Continent | null = null;

/** 도시 지도의 자리(한 번 셈하고 둔다). 꼴은 대륙 자리(continent.ts Continent)와 같다. */
export function cityAtlas(): Continent {
  if (made) return made;
  const bounds = new Map<ContinentId, ReturnType<typeof landBounds>>();
  let pitchX = 0;
  let pitchY = 0;
  for (const { map } of CITY_SPOTS) {
    const rows = rowsOf(map);
    const b = rows ? landBounds(rows) : { x0: 0, y0: 0, x1: PLAINS_SIZE - 1, y1: PLAINS_SIZE - 1 };
    bounds.set(map, b);
    pitchX = Math.max(pitchX, b.x1 - b.x0 + 1 + GAP);
    pitchY = Math.max(pitchY, b.y1 - b.y0 + 1 + GAP);
  }
  const spots = new Map<ContinentId, ContinentSpot>();
  let u0 = Infinity;
  let v0 = Infinity;
  let u1 = -Infinity;
  let v1 = -Infinity;
  for (const { map, col, row } of CITY_SPOTS) {
    const b = bounds.get(map)!;
    const rows = rowsOf(map);
    const spot: ContinentSpot = {
      id: map,
      col,
      row,
      ox: col * pitchX - (b.x0 + (b.x1 - b.x0 + 1) / 2),
      oy: row * pitchY - (b.y0 + (b.y1 - b.y0 + 1) / 2),
      size: rows ? hillSize({ rows }) : PLAINS_SIZE,
      ...b,
    };
    spots.set(map, spot);
    u0 = Math.min(u0, spot.ox + b.x0);
    v0 = Math.min(v0, spot.oy + b.y0);
    u1 = Math.max(u1, spot.ox + b.x1 + 1);
    v1 = Math.max(v1, spot.oy + b.y1 + 1);
  }
  const roads: Continent['roads'][number][] = [];
  for (const [a, b] of [...MAP_LINKS, ...TOWN_ENDS]) {
    const p = spots.get(a.map);
    const q = spots.get(b.map);
    if (!p || !q) continue;
    const from = endPoint(a.map, a);
    const to = endPoint(b.map, b);
    roads.push({ a: a.map, b: b.map, from: { x: p.ox + from.x, y: p.oy + from.y }, to: { x: q.ox + to.x, y: q.oy + to.y }, out: STEP[a.side], into: STEP[b.side] });
  }
  made = { spots, roads, u0, v0, u1, v1 };
  return made;
}

/** 이 구역의 대표 건물: 그림 이름과 건물 바닥의 앞쪽 가운데(맵 칸 좌표, 작은 그림의 아래 가운데가 오는 점) */
export function citySights(id: ContinentId): { sprite: SpriteName; x: number; y: number }[] {
  const def = CITY_SPOTS.find((spot) => spot.map === id);
  if (!def?.sights || id === TOWN) return [];
  const placed = [...hillBuildings(id), ...(hillMap(id).props ?? [])];
  return def.sights.flatMap((sprite) => {
    const at = placed.find((p) => p.sprite === sprite);
    return at ? [{ sprite, x: at.x + at.w / 2, y: at.y + at.d }] : [];
  });
}

/** 이 구역의 정류장 표지판 칸 가운데(맵 칸 좌표) */
export function cityStops(id: ContinentId): Point[] {
  return (id === TOWN ? TOWN_STOPS : (hillMap(id).stops ?? [])).map(({ x, y }) => ({ x: x + 0.5, y: y + 0.5 }));
}

let inside: Map<string, { map: HillMapId; x: number; y: number }> | null = null;

/** 도시 구역의 건물 안 맵마다 그 건물이 선 구역과 문 앞 칸. 문에서 방 문, 계단, 엘리베이터로 이어지는 안쪽 맵을 모두 그 건물로 친다. */
function rooms() {
  if (inside) return inside;
  inside = new Map();
  for (const { map } of CITY_SPOTS) {
    if (map === TOWN) continue;
    for (const building of hillBuildings(map)) {
      const front = doorSpot(building)?.front;
      if (!front || !building.door) continue;
      const queue = [building.door.to];
      for (let head = 0; head < queue.length; head++) {
        const room = queue[head];
        if (inside.has(room) || !isMapId(room) || isHillMap(room) || room === TOWN) continue;
        inside.set(room, { map, x: front.x, y: front.y });
        for (const portal of portalsOf(room)) queue.push(portal.to);
        for (const stop of liftStops(room)) queue.push(stop.map);
      }
    }
  }
  return inside;
}

/**
 * 도시 지도에서 내가 있는 구역과 칸. 구역 안이면 내 칸, 그 구역의 건물 안이면 그 건물 문 앞 칸이다. 도시 지도에 없는 곳이면 undefined.
 * 시작마을은 도시 지도의 동쪽 끝에도 놓여 있어 여기서도 자리가 나온다.
 */
export function cityPlace(id: string, me: Tile): { map: ContinentId; x: number; y: number } | undefined {
  if (cityAtlas().spots.has(id as ContinentId)) return { map: id as ContinentId, x: me.x, y: me.y };
  // 빌라는 층과 방이 엘리베이터 창으로 이어져 문으로 따라갈 수 없다. 로비가 놓인 건물로 친다.
  return rooms().get(id) ?? (isVilla(id) ? rooms().get('villa1') : undefined);
}

/** 이 맵에서 M으로 먼저 여는 지도: 도시 구역과 그 건물 안은 도시 지도, 언덕 맵과 시작마을은 대륙 지도, 그 밖은 없음 */
export function chartHere(id: string): 'land' | 'city' | null {
  if (id === TOWN) return 'land';
  if (isHillMap(id)) return continent().spots.has(id) ? 'land' : cityAtlas().spots.has(id) ? 'city' : null;
  return cityPlace(id, { x: 0, y: 0 }) ? 'city' : null;
}

/** 지도 단추와 휴대폰 메뉴에 쓰는 지도 이름 */
export const CHART_NAMES = { land: '대륙 지도', city: '도시 지도' } as const;
