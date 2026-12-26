import { PROP_SEATS } from './campfire';
import { hillDoorPortals } from './cityBuildings';
import { CITY_ROAM_DATA } from './cityRoamData';
import { hillMap } from './hillMaps';
import { edgePortals } from './mapLinks';
import type { Endpoint, ResidentLeg } from './residentSchedule';

/**
 * 도시 맵을 다니는 사람의 자리와 걸음(2026-12-26). 주민(residentSchedule.ts)과 행인(cityPassers.ts)이 같이 쓴다.
 * 시각은 여기서 정하지 않는다: 들어오는 곳, 나가는 곳, 두 때를 받으면 그 사이에 들를 자리를 해시로 골라 걸음 일(ResidentLeg)로 나눈다.
 * 서는 자리와 길값은 화면에서 잰 자료(cityRoamData.ts), 길 끝과 문과 정류장은 맵 자료에서 그대로 읽는다.
 */

export type CityMap = keyof typeof CITY_ROAM_DATA;
export const CITY_MAPS = Object.keys(CITY_ROAM_DATA) as CityMap[];
export const isCityMap = (id: string): id is CityMap => Object.hasOwn(CITY_ROAM_DATA, id);

type Cell = { x: number; y: number };
export interface CityNode extends Cell {
  ep: Endpoint;
  /** 길 끝이면 닿는 맵 */
  to?: string;
}

interface CityPlaces {
  /** 닿는 칸을 셀 때 시작하는 칸(길 끝 안쪽) */
  hub: Cell;
  edges: readonly CityNode[];
  /** 집의 문 */
  homes: readonly CityNode[];
  /** 가게의 문 */
  shops: readonly CityNode[];
  stops: readonly CityNode[];
  spots: readonly CityNode[];
  seats: readonly CityNode[];
}

const isHome = (room: string) => room.startsWith('ch_h') || room.startsWith('villa');

const known = new Map<CityMap, CityPlaces>();
export function cityPlaces(map: CityMap): CityPlaces {
  let p = known.get(map);
  if (p) return p;
  const data = CITY_ROAM_DATA[map];
  const edges = edgePortals(map);
  const doors = hillDoorPortals(map).map((d) => ({ x: d.x, y: d.y, to: d.to as string, ep: { kind: 'gate', x: d.x, y: d.y, door: true, key: `door:${d.x},${d.y}` } as const }));
  const seats = PROP_SEATS[map] ?? [];
  p = {
    hub: edges[0].landing,
    edges: edges.map((e) => ({ x: e.x, y: e.y, to: e.to, ep: { kind: 'gate', x: e.x, y: e.y, door: false, key: `edge:${e.x},${e.y}` } })),
    homes: doors.filter((d) => isHome(d.to)),
    shops: doors.filter((d) => !isHome(d.to)),
    stops: (hillMap(map).stops ?? []).map(({ stand: [x, y] }) => ({ x, y, ep: { kind: 'gate', x, y, door: false, key: `stop:${x},${y}` } })),
    spots: data.spots.map(([x, y], i) => ({ x, y, ep: { kind: 'spot', x, y, key: `city:${i}` } })),
    seats: data.seats.flatMap((i: number) => (seats[i] ? [{ x: seats[i].x, y: seats[i].y, ep: { kind: 'seat', seat: i, key: `seat:${i}` } as const }] : [])),
  };
  known.set(map, p);
  return p;
}

/** 맵 a에서 b로 넘어가는 길 끝의 i번째 칸(b 쪽의 같은 차례 칸과 이어진다) */
export function edgeTo(a: CityMap, b: string, i: number): CityNode {
  const list = cityPlaces(a).edges.filter((e) => e.to === b);
  return list[i % list.length];
}

const costs = new Map<CityMap, Uint8Array>();
/** 길 찾기에 덧붙는 값: 건물 뒤로 가리는 칸과 차도를 되도록 돌아가게 한다(cityRoamData.ts cost) */
export function cityCost(map: CityMap): (x: number, y: number) => number {
  let bytes = costs.get(map);
  if (!bytes) costs.set(map, (bytes = Uint8Array.from(atob(CITY_ROAM_DATA[map].cost), (c) => c.charCodeAt(0))));
  const { size } = CITY_ROAM_DATA[map];
  const table = bytes;
  return (x, y) => {
    const i = y * size + x;
    return (table[i >> 1] >> (i & 1 ? 4 : 0)) & 15;
  };
}

/** 32비트 해시(정수 넷) */
export function cityHash(a: number, b: number, c: number, d: number) {
  let h = 0x7f4a7c15;
  for (const v of [a, b, c, d]) {
    h = Math.imul(h ^ (v | 0), 0x9e3779b1);
    h ^= h >>> 14;
    h = Math.imul(h, 0x85ebca77);
    h ^= h >>> 15;
  }
  return h >>> 0;
}

/** 두 칸 사이를 걷는 시간 어림(ms). 넉넉하게 잡고, 때를 맞춰야 하는 걸음은 npcWalker가 떠나는 때를 늦춘다(arriveAt). */
export const cityWalkMs = (a: Cell, b: Cell, step: number) => Math.ceil(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 1.3 + 2) * step;

/** 멈추는 시간(ms): 서기, 앉기, 가게에 들어가 있기(제가 정한 것) */
const PAUSE = { spot: [18_000, 50_000], seat: [60_000, 140_000], shop: [40_000, 90_000] } as const;
/** 남은 시간이 짧으면 이만큼까지 줄여서 멈춘다 */
const PAUSE_MIN = 8_000;
/** 나가는 때에 맞추려고 마지막 자리에 더 머물 수 있는 시간 */
const TAIL_MS = 30_000;
const MAX_STOPS = 12;

export interface VisitAsk {
  map: CityMap;
  from: CityNode;
  to: CityNode;
  /** 나타나는 때와 사라지는 때(ms) */
  t0: number;
  t1: number;
  step: number;
  hash: (n: number) => number;
  /** 그 자리를 [s, e) 동안 아무도 쓰지 않는지 */
  free: (key: string, s: number, e: number) => boolean;
}

/** from에서 t0에 나타나 몇 곳에 들렀다가 to에서 t1에 사라지는 걸음 일들. 멈출 곳이 없으면 그대로 지나간다. */
export function cityVisit({ map, from, to, t0, t1, step, hash, free }: VisitAsk): ResidentLeg[] {
  const { spots, seats, shops } = cityPlaces(map);
  const legs: ResidentLeg[] = [];
  let cur = from;
  let t = t0;
  for (let n = 0; n < MAX_STOPS; n++) {
    const h = hash(n);
    const roll = h % 100;
    const kind = roll < 15 && shops.length && cur.ep.kind !== 'gate' ? 'shop' : roll < 45 && seats.length ? 'seat' : 'spot';
    let next: CityNode | null = null;
    let end = 0;
    for (const k of kind === 'spot' ? (['spot', 'seat'] as const) : ([kind, 'spot'] as const)) {
      const list = k === 'spot' ? spots : k === 'seat' ? seats : shops;
      const [lo, hi] = PAUSE[k];
      const want = lo + ((h >>> 7) % (hi - lo + 1));
      for (let i = 0; i < list.length && !next; i++) {
        const c = list[((h >>> 12) + i) % list.length];
        if (c.ep.key === cur.ep.key || c.ep.key === to.ep.key) continue;
        const there = t + cityWalkMs(cur, c, step);
        const room = t1 - cityWalkMs(c, to, step) - there;
        if (room < PAUSE_MIN) continue;
        const stay = there + Math.min(want, room);
        if (!free(c.ep.key, t, stay + TAIL_MS)) continue;
        next = c;
        end = stay;
      }
      if (next) break;
    }
    if (!next) break;
    legs.push({ start: t, end, from: cur.ep, to: next.ep, stepMs: step });
    cur = next;
    t = end;
  }
  if (!legs.length) return [{ start: t0, end: t1, from: from.ep, to: to.ep, stepMs: step, arriveAt: t1, through: true, stretch: true }];
  // 남는 시간은 마지막 자리에 더 있다가, 사라질 때에 맞춰 떠난다.
  const leave = Math.max(t, Math.min(t + TAIL_MS, t1 - cityWalkMs(cur, to, step)));
  legs[legs.length - 1].end = leave;
  legs.push({ start: leave, end: t1, from: cur.ep, to: to.ep, stepMs: step, arriveAt: t1, through: cur.ep.kind === 'gate' });
  return legs;
}

// ───────── 주민의 나들이 ─────────

/** 시작마을 서쪽 길 끝에서 떠나 차례로 지나가는 맵(마지막이 가는 곳). 돌아올 때는 거꾸로다. */
export const CITY_TOURS = {
  homes: ['cityhomes'],
  park: ['cityhomes', 'citypark'],
  school: ['cityhomes', 'cityschool'],
  down: ['cityhomes', 'citydown'],
  shops: ['cityhomes', 'citydown', 'downshops'],
  plaza: ['cityhomes', 'citydown', 'downshops', 'downplaza'],
  market: ['cityhomes', 'citydown', 'downalley', 'citymarket'],
} as const satisfies Record<string, readonly CityMap[]>;
export type CityTour = keyof typeof CITY_TOURS;
export const CITY_TOUR_IDS = Object.keys(CITY_TOURS) as CityTour[];

export interface CityVisit {
  map: CityMap;
  start: number;
  end: number;
  legs: readonly ResidentLeg[];
}

/** 지나가기만 하는 맵(설 자리가 없음)에 쓰는 시간과, 그 밖의 맵에 적어도 쓰는 시간 */
const PASS_SPARE_MS = 4_000;

/** 나들이 하나를 맵마다 머무는 때로 나눈다(t0에 주택가 동쪽 길 끝에서 나타나 t1에 같은 곳으로 사라진다). */
export function tourSpans(tour: CityTour, t0: number, t1: number, step: number, lane: number) {
  const go = CITY_TOURS[tour];
  const maps: CityMap[] = [...go, ...go.slice(0, -1).reverse()];
  const ends = maps.map((map, i) => ({
    map,
    from: edgeTo(map, i === 0 ? 'plains' : maps[i - 1], lane),
    to: edgeTo(map, i === maps.length - 1 ? 'plains' : maps[i + 1], lane),
  }));
  const pass = ends.map(({ map, from, to }) => cityWalkMs(from, to, step) + PASS_SPARE_MS + (cityPlaces(map).spots.length ? PAUSE_MIN : 0));
  // 남는 시간은 가는 곳에 셋, 지나는 맵에 하나씩(설 자리가 없는 맵은 빼고)
  const share = maps.map((map, i): number => (!cityPlaces(map).spots.length ? 0 : i === go.length - 1 ? 3 : 1));
  const rest = Math.max(0, t1 - t0 - pass.reduce((a, b) => a + b, 0));
  const total = share.reduce((a, b) => a + b, 0);
  let t = t0;
  return ends.map((e, i) => {
    const start = t;
    t = i === ends.length - 1 ? t1 : Math.round(t + pass[i] + (rest * share[i]) / total);
    return { ...e, start, end: t };
  });
}
