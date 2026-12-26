import { PLAINS_SIZE } from '../config';
import { exitCells, HILL_MAP_IDS, hillMap, hillSize, type HillExit, type HillMapId, type MapSide } from './hillMaps';
import { MAP_LINKS, type LinkEnd } from './mapLinks';
import { townCell } from './townPlan';

/**
 * 대륙 위 맵 자리(2026-12-22 대륙 지도, 공유 노트 world-map-1222.md, 사용자 "추천대로").
 * 지도용 자료를 따로 적지 않는다: 뒷산을 대륙 칸 (0, 0)에 두고 MAP_LINKS의 길 끝 방향으로 한 칸씩 자리를 정한다.
 * 한 칸은 가로 PITCH_X × 세로 PITCH_Y 맵 칸이고, 맵은 칸 안에서 앞 맵의 길 끝과 줄이 맞게 조금 비켜 선다.
 * 그래서 새 맵은 HILL_MAPS와 MAP_LINKS에 한 줄씩 더하면 지도에 저절로 들어간다. 두 맵이 같은 칸에 오거나 길로 닿지 않는 맵이 있으면
 * 개발 서버 콘솔에 오류를 낸다(그 맵은 지도에 그리지 않음). 시작마을은 뒷산 남쪽의 마을 줄(TOWN_ROW)에 선다.
 * 언덕 맵(HILL_MAPS)과 시작마을만 셈한다.
 */

/** 대륙 한 칸의 크기(맵 칸). 가장 큰 언덕 맵(100칸)이 옆 칸과 겹치지 않을 만큼(제가 정한 것) */
const PITCH_X = 104;
const PITCH_Y = 100;
/**
 * 시작마을이 서는 줄의 높이(맵 칸, 2026-12-26). 뒷산 줄과 그 아래 줄 사이에 끼운다: 마을의 뒷산 길은 북쪽 끝이라 마을이 뒷산 남쪽에 있어야 방향이 맞는다.
 * 아래 줄들(row 1부터)은 통째로 이만큼 내려간다. 마을은 이 줄에서 가운데보다 조금 위에 선다(아래쪽 길 끝 이름 자리).
 */
const TOWN_ROW = 100;
const TOWN_UP = 14;
/** 맵을 칸 가운데에서 비킬 때 칸 끝에서 남기는 틈(맵 칸) */
const KEEP = 4;
const ROOT: HillMapId = 'backhill';
export const TOWN = 'plains';
export type ContinentId = HillMapId | typeof TOWN;

const STEP: Record<MapSide, readonly [number, number]> = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] };

export interface ContinentSpot {
  id: ContinentId;
  /** 대륙 칸 */
  col: number;
  row: number;
  /** 맵 칸 (0, 0)의 대륙 좌표(맵 칸 단위, 뒷산 칸 가운데가 0) */
  ox: number;
  oy: number;
  /** 글자 지도의 틀(정사각형 한 변)과 땅이 있는 범위(맵 칸) */
  size: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Continent {
  spots: ReadonlyMap<ContinentId, ContinentSpot>;
  /** 두 맵을 잇는 길: 양 끝 길 끝의 바깥 가장자리 점(대륙 좌표)과 나가는 방향 */
  roads: readonly { a: ContinentId; b: ContinentId; from: Point; to: Point; out: readonly [number, number]; into: readonly [number, number] }[];
  /** 모든 맵의 땅을 덮는 범위(대륙 좌표) */
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

interface Point {
  x: number;
  y: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 땅 칸이 있는 범위 */
export function landBounds(rows: readonly string[]) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ' ') continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  });
  return { x0, y0, x1, y1 };
}

/** 길 끝 가운데의 바깥 가장자리 점(맵 칸 좌표) */
export function exitPoint(id: HillMapId, exit: HillExit): Point {
  const { cells, inward } = exitCells(hillMap(id), exit);
  const mid = cells[Math.floor(cells.length / 2)];
  const half = cells.length % 2 ? 0.5 : 0;
  const along = inward.dx ? { x: 0, y: half } : { x: half, y: 0 };
  return { x: mid.x + 0.5 - inward.dx * 0.5 + along.x, y: mid.y + 0.5 - inward.dy * 0.5 + along.y };
}

let made: Continent | null = null;

/** 대륙 자리(한 번 셈하고 둔다). 맵 자료만 본다. */
export function continent(): Continent {
  if (made) return made;
  const spots = new Map<ContinentId, ContinentSpot>();
  const taken = new Map<string, ContinentId>();
  const roads: Continent['roads'][number][] = [];
  const problem = (text: string) => {
    if (import.meta.env.DEV) console.error(`대륙 지도: ${text}`);
  };
  const place = (id: ContinentId, col: number, row: number, rows: readonly string[] | null, align: ((b: ContinentSpot) => Point) | null) => {
    const key = `${col},${row}`;
    const clash = taken.get(key);
    if (clash) {
      problem(`${id}와 ${clash}가 같은 칸 (${key})에 옵니다.`);
      return null;
    }
    const size = rows ? hillSize({ rows }) : PLAINS_SIZE;
    const b = rows ? landBounds(rows) : { x0: 0, y0: 0, x1: PLAINS_SIZE - 1, y1: PLAINS_SIZE - 1 };
    const w = b.x1 - b.x0 + 1;
    const h = b.y1 - b.y0 + 1;
    const spot: ContinentSpot = { id, col, row, ox: col * PITCH_X - (b.x0 + w / 2), oy: row * PITCH_Y + (row >= 1 ? TOWN_ROW : 0) - (b.y0 + h / 2), size, ...b };
    if (align) {
      // 칸 안에서만 비켜 앞 맵의 길 끝(포탈)과 줄을 맞춘다.
      const want = align(spot);
      const sx = Math.max(0, (PITCH_X - w) / 2 - KEEP);
      const sy = Math.max(0, (PITCH_Y - h) / 2 - KEEP);
      spot.ox = clamp(want.x, spot.ox - sx, spot.ox + sx);
      spot.oy = clamp(want.y, spot.oy - sy, spot.oy + sy);
    }
    taken.set(key, id);
    spots.set(id, spot);
    return spot;
  };

  place(ROOT, 0, 0, hillMap(ROOT).rows, null);
  const order: HillMapId[] = [ROOT];
  const ends = (here: HillMapId) =>
    MAP_LINKS.flatMap(([a, b]) => (a.map === here ? [[a, b] as const] : b.map === here ? [[b, a] as const] : []));
  const roadOf = (from: LinkEnd, to: LinkEnd) => {
    const p = spots.get(from.map)!;
    const q = spots.get(to.map)!;
    const a = exitPoint(from.map, from);
    const b = exitPoint(to.map, to);
    roads.push({ a: from.map, b: to.map, from: { x: p.ox + a.x, y: p.oy + a.y }, to: { x: q.ox + b.x, y: q.oy + b.y }, out: STEP[from.side], into: STEP[to.side] });
  };
  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    for (const [here, there] of ends(id)) {
      if (spots.has(there.map)) continue;
      const [dx, dy] = STEP[here.side];
      const from = spots.get(id)!;
      const out = exitPoint(id, here);
      const into = exitPoint(there.map, there);
      // 동서로 이으면 세로 줄을, 남북으로 이으면 가로 줄을 맞춘다.
      const spot = place(there.map, from.col + dx, from.row + dy, hillMap(there.map).rows, (s) => ({
        x: dx ? s.ox : from.ox + out.x - into.x,
        y: dy ? s.oy : from.oy + out.y - into.y,
      }));
      if (spot) order.push(there.map);
    }
  }
  for (const [a, b] of MAP_LINKS) if (spots.has(a.map) && spots.has(b.map)) roadOf(a, b);
  for (const id of HILL_MAP_IDS) if (!spots.has(id) && !hillMap(id).offMap) problem(`${id}는 뒷산에서 길로 닿지 않아 지도에 없습니다.`);

  // 시작마을: 뒷산 남동쪽의 마을 줄. 가로로는 마을의 뒷산 포탈('4')이 뒷산 포탈 쪽을 보게 비킨다(뒷산에서 호숫가로 내려가는 길을 가리지 않는 만큼만).
  const hill = spots.get(ROOT)!;
  const gate = hillMap(ROOT).portal;
  let mark: Point | null = null;
  for (let y = 0; y < PLAINS_SIZE && !mark; y++) for (let x = 0; x < PLAINS_SIZE && !mark; x++) if (townCell(x, y) === '4') mark = { x: x + 0.5, y };
  const town = place(TOWN, hill.col + 1, hill.row + 0.5, null, (s) => ({ x: gate && mark ? hill.ox + gate.x - mark.x : s.ox, y: s.oy }));
  // 줄 0과 1 사이(0.5줄)에서 끼운 줄의 가운데로 내린다.
  if (town) town.oy += TOWN_ROW / 2 - TOWN_UP;
  if (town && gate && mark) {
    roads.push({
      a: ROOT,
      b: TOWN,
      from: { x: hill.ox + gate.x + 0.5, y: hill.oy + gate.y + 1 },
      to: { x: town.ox + mark.x, y: town.oy + mark.y },
      out: [0, 1],
      into: [0, -1],
    });
  }

  let u0 = Infinity;
  let v0 = Infinity;
  let u1 = -Infinity;
  let v1 = -Infinity;
  for (const s of spots.values()) {
    u0 = Math.min(u0, s.ox + s.x0);
    v0 = Math.min(v0, s.oy + s.y0);
    u1 = Math.max(u1, s.ox + s.x1 + 1);
    v1 = Math.max(v1, s.oy + s.y1 + 1);
  }
  made = { spots, roads, u0, v0, u1, v1 };
  return made;
}
