import { hourOfMinute, NPC_TUNING } from './npcTuning';
import { townZoneOf } from './townPlan';
import { HEAD, NEW_HEAD, RAMP, type ResidentSpec } from './residents';
import {
  CAMP_SEAT_COUNT,
  HOME_GATES,
  kstMinute,
  KST_OFFSET_MS,
  PATH_SPOTS,
  PLAZA_SPOTS,
  ROOM_DOORS,
  ROOM_MAPS,
  ROOM_SPOTS,
  roomAt,
  SPOT_CLUSTER,
  TOWN_SPOTS,
  villageSpot,
  villageAt,
  walkGuess,
  type Endpoint,
  type ResidentLeg,
  type RoomMap,
} from './residentSchedule';
import { outdoorGeneralScenes, ROOM_GENERAL_SCENE, sceneLength, sceneLines, sceneRun, type SceneRun } from './scenes';
import { XMAS } from './xmasFlag';

/**
 * 시작마을 행인과 다른 맵 익명 방문자(2026-12-11 2c, 같은 날 기획 CHATGPT_REPLY_1211_LIVELY.md 2.5단계 '북적이는 마을'로 다시 씀).
 * 이름표·친밀도 없는 익명 사람이다. 서버·실시간 없이 시각(ms)과 줄 번호의 해시로 정해서 누구 화면에서나 같은 때 같은 사람이 같은 칸에 있다.
 *
 * - 줄(lane)마다 칸(시작마을 passerSlotS, 다른 맵 roomVisitorSlotS)마다 한 사람을 낸다. 세 줄씩 묶어 묶음마다 칸 시작을 엇갈린다(laneOffset).
 *   시작마을 줄 수는 시마다 행인 목표(LIVELY 2-1 villagePassers)를 한 사람이 칸 안에 있는 몫(PRESENT_SHARE)으로 나눈 것이고, 다른 맵은 roomVisitorLanes다.
 * - 시작마을 행인: 가장자리 칸(HOME_GATES)에서 나타나 광장·길 자리를 차례로 지나며 돌아다니고(6~18칸씩, 지나가는 자리에서는 서지 않음),
 *   0~2번 광장 자리나 넓힌 땅 자리(TOWN_SPOTS, 2026-12-11 5C)에서 3~12초 멈췄다가 다른 가장자리 칸으로 사라진다. 칸 끝 3초 전까지 돌아다닌다. 걸음은 사람마다 220~350ms/칸.
 * - 다른 맵 방문자: 그 맵 문 칸에서 나타나 자리(ROOM_SPOTS, 캠프파이어는 통나무 자리)를 6~18초씩 둘러보며 옮기다가 문 칸으로 사라진다. 300~400ms/칸.
 * - 무리(LIVELY 2-3 '그룹 보행'): 세 줄 묶음은 칸마다 groupPct로 2~3명 무리가 된다. 뒷사람은 앞사람 길을 0.6초씩 늦게 따라 걷고 멈출 때는 옆 칸에 선다.
 *   무리는 멈추는 자리에서 일반형 장면(scenes.ts)을 하고, 시작마을에서는 나타나며 G01도 한다. 무리 속도는 앞사람 한 값이다.
 * - 멈추는 자리는 그때 주민이 머물거나 가려는 자리와 앞 줄 사람이 멈추는 자리를 뺀다(지나가는 자리는 빼지 않음).
 * - 겉모습 16가지(PASSER_LOOKS, 외형 기획 r2). 때가 겹치는 앞 줄 사람과 다른 것을 고른다.
 * 걷기·그리기는 주민과 같은 코드(npcWalker.ts ResidentCrew)다.
 */

const { BLACK, DARK_GRAY, GRAY, WHITE, BROWN, KHAKI, BLOND, MUSTARD, RED, PINK, GREEN, DENIM, NAVY, PURPLE } = RAMP;

/**
 * 행인·방문자 겉모습 16가지(외형 기획 r2 '행인 16가지' 표 그대로, 행인 0~15 차례). 머리 판·색, 옷 색, 하의 모양, 강조 부위가 표와 같다.
 * 표의 무늬 가운데 강조 부위로 그릴 수 없는 것(가로줄, 허리띠, 단추, 지퍼, 배낭 끈)은 아직 넣지 않았다.
 */
export const PASSER_LOOKS: readonly ResidentSpec['look'][] = [
  { head: HEAD.BEANIE, top: NAVY, bottom: GRAY, shoes: BROWN, accent: { part: 'cuffs', ramp: WHITE } },
  { head: NEW_HEAD.NEW02, hair: BLACK, top: BROWN, bottom: DARK_GRAY, shoes: BROWN, skirt: true, accent: { part: 'collar', ramp: GRAY } },
  { head: NEW_HEAD.NEW01, hair: BLACK, top: GRAY, bottom: NAVY, shoes: DARK_GRAY, accent: { part: 'pockets', ramp: NAVY } },
  { head: HEAD.OLD3, top: WHITE, bottom: DARK_GRAY, shoes: BROWN, accent: { part: 'collar', ramp: RED } },
  { head: HEAD.TWIN, hair: BROWN, top: PURPLE, bottom: DENIM, shoes: WHITE, skirt: true, accent: { part: 'cuffs', ramp: GRAY } },
  { head: HEAD.SHORT, top: GREEN, bottom: DARK_GRAY, shoes: BROWN, accent: { part: 'pockets', ramp: BROWN } },
  { head: HEAD.OLD4, top: RED, bottom: GRAY, shoes: BROWN, accent: { part: 'collar', ramp: KHAKI } },
  { head: HEAD.OLD5, top: BLACK, bottom: DENIM, shoes: BROWN, accent: { part: 'collar', ramp: RED } },
  { head: NEW_HEAD.NEW03, hair: DARK_GRAY, top: KHAKI, bottom: BROWN, shoes: BROWN, accent: { part: 'sleeves', ramp: GRAY } },
  { head: NEW_HEAD.NEW04, top: PINK, bottom: PINK, shoes: DARK_GRAY, skirt: true, accent: { part: 'collar', ramp: GRAY } },
  { head: NEW_HEAD.NEW05, top: DENIM, bottom: NAVY, shoes: WHITE, accent: { part: 'sleeves', ramp: GRAY } },
  { head: NEW_HEAD.NEW06, top: DARK_GRAY, bottom: KHAKI, shoes: BROWN, accent: { part: 'cuffs', ramp: BROWN } },
  { head: HEAD.PONY, hair: BLACK, top: MUSTARD, bottom: DARK_GRAY, shoes: BROWN, accent: { part: 'pockets', ramp: DARK_GRAY } },
  { head: HEAD.OLD0, hair: BROWN, top: BLOND, bottom: BROWN, shoes: BROWN, skirt: true, accent: { part: 'collar', ramp: BROWN } },
  { head: HEAD.OLD1, top: GRAY, bottom: GRAY, shoes: BLACK, accent: { part: 'pockets', ramp: WHITE } },
  { head: HEAD.OLD2, hair: BROWN, top: KHAKI, bottom: NAVY, shoes: BROWN, accent: { part: 'collar', ramp: GREEN } },
];

/** 행인 겉모습 장 이름 앞머리(npcWalker.ts 그림 한 장) */
export const passerFrameId = (look: number) => `passer_${look}`;

/** 이 맵에 없음 */
const AWAY: Endpoint = { kind: 'home', gate: -1, key: 'away' };
/** 뒷사람이 앞사람보다 늦게 걷는 시간(ms, 제가 정한 것) */
const FOLLOW_MS = 600;
/** 칸 끝 이만큼 앞에 사라진다(ms) */
const SLOT_END_SPARE_MS = 3000;
/** 길 어림에 더하는 여유(ms) */
const WALK_SPARE_MS = 500;
/**
 * 한 사람이 칸 안에 보이는 몫(나타나기 0~20초, 끝 여유를 뺀 평균, 7일 검사로 맞춤).
 * 64칸 마을(2026-12-11 5C)에서 새 자리와 새 만남 광장 무게(SQUARE_WEIGHT)를 넣은 뒤 7일 검사로 다시 맞춤(0.86 → 0.88).
 */
const PRESENT_SHARE = 0.88;
/** 캠프파이어 문에서 통나무 자리까지 어림(ms, 자리 좌표가 그림 쪽에 있어 일정에서는 모름) */
const CAMP_WALK_MS = 7000;

interface AreaSpot {
  ep: Endpoint;
  x: number;
  y: number;
}

/** 사람이 나오는 곳(시작마을 또는 다른 맵 하나) */
interface Area {
  id: string;
  salt: number;
  village: boolean;
  slotMs: number;
  maxLanes: number;
  lanesAt(m: number): number;
  gates: readonly AreaSpot[];
  spots: readonly AreaSpot[];
  residentKeys(m: number): readonly string[];
  step: readonly [number, number];
}

/** 들르는 자리 하나: start에 앞 자리를 떠나 arrive에 닿고 end까지 선다(지나가는 자리는 arrive = end, ms) */
interface Stop {
  at: AreaSpot;
  start: number;
  arrive: number;
  end: number;
  pause: boolean;
}

/** 줄 하나의 한 칸 일정(시각은 ms) */
interface Trip {
  look: number;
  enterAt: number;
  goneAt: number;
  from: Endpoint;
  stops: Stop[];
  to: Endpoint;
  step: number;
  /** 무리 앞사람이거나 혼자면 무리 크기(1~3), 뒷사람이면 0 */
  lead: number;
  scenes: SceneRun[];
  /** 걸음 일: 멈추는 자리마다 하나, 지나가는 자리는 via로 이어 걷는다(멈칫하지 않게) */
  legs: ResidentLeg[];
}

/** 들르는 자리들을 걸음 일로: 멈추는 자리까지 지나가는 자리를 via로 묶는다 */
function legsOf(from: Endpoint, enterAt: number, stops: readonly Stop[], to: Endpoint, goneAt: number, shift = { dx: 0, dy: 0 }): ResidentLeg[] {
  const out: ResidentLeg[] = [];
  let via: { x: number; y: number }[] = [];
  let start = enterAt;
  let at = from;
  for (const s of stops) {
    if (!s.pause) {
      via.push({ x: s.at.x + shift.dx, y: s.at.y + shift.dy });
      continue;
    }
    out.push({ start, end: s.end, from: at, to: s.at.ep, via: via.length ? via : undefined });
    via = [];
    start = s.end;
    at = s.at.ep;
  }
  out.push({ start, end: goneAt, from: at, to, via: via.length ? via : undefined });
  return out;
}

/** 행인·방문자의 지금 일(주민 일과 같은 모양에 겉모습 차례, 없으면 −1) */
export interface PasserLeg extends ResidentLeg {
  look: number;
  /** 이 사람이 앞사람인 무리의 장면들 */
  scenes?: readonly SceneRun[];
}

/** 32비트 해시(정수 넷). 주민 일정과 섞이지 않게 시작값이 다르다. */
function hash(a: number, b: number, c: number, d: number) {
  let h = 0x2545f491;
  for (const v of [a, b, c, d]) {
    h = Math.imul(h ^ (v | 0), 0xcc9e2d51);
    h ^= h >>> 15;
    h = Math.imul(h, 0x1b873593);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

const between = (lo: number, hi: number, h: number) => lo + (h % (hi - lo + 1));
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function cachedKeys(get: (m: number) => string[]) {
  const cache = new Map<number, string[]>();
  return (m: number) => {
    let keys = cache.get(m);
    if (!keys) {
      keys = get(m);
      if (cache.size > 5000) cache.clear();
      cache.set(m, keys);
    }
    return keys;
  };
}

const spotOf = (key: string, x: number, y: number): AreaSpot => ({ ep: { kind: 'spot', x, y, key }, x, y });

/** 새 만남 광장 자리를 행인 자리 후보에 넣는 번 수 */
const SQUARE_WEIGHT = 3;

/** 시작마을 행인 줄 수(시마다, 그 시 목표 ÷ PRESENT_SHARE) */
const VILLAGE_LANES = NPC_TUNING.villagePassers.map((n) => Math.round(n / PRESENT_SHARE));

const VILLAGE: Area = {
  id: 'plains',
  salt: 1,
  village: true,
  slotMs: NPC_TUNING.passerSlotS * 1000,
  maxLanes: Math.max(...VILLAGE_LANES),
  lanesAt: (m) => VILLAGE_LANES[hourOfMinute(m)],
  gates: HOME_GATES.map((p, g) => ({ ep: { kind: 'home', gate: g, key: `home:${g}` }, x: p.x, y: p.y })),
  spots: [
    ...PLAZA_SPOTS.map((p, i) => spotOf(`plaza:${i}`, p.x, p.y)),
    ...PATH_SPOTS.map((p, i) => spotOf(`path:${i}`, p.x, p.y)),
    ...TOWN_SPOTS.map((p, i) => spotOf(`town:${i}`, p.x, p.y)),
    // 새 만남 광장은 맵 귀퉁이라 6~18칸씩 옮겨 다니는 행인이 잘 닿지 않아서(7일 검사 18시 4.2명, 자리당 0.26명으로 가장 적음)
    // 후보에 SQUARE_WEIGHT번 넣는다(2026-12-11 5C, 제가 정한 것). key가 같아 멈춤 겹침 검사는 그대로다.
    ...Array.from({ length: SQUARE_WEIGHT - 1 }, () =>
      TOWN_SPOTS.flatMap((p, i) => (townZoneOf(p.x, p.y) === 'square' ? [spotOf(`town:${i}`, p.x, p.y)] : [])),
    ).flat(),
  ],
  residentKeys: cachedKeys((m) => villageAt(m).flatMap((r) => (r.key ? [r.key] : []))),
  step: NPC_TUNING.passerStepMs,
};

function roomArea(map: RoomMap, salt: number): Area {
  const [day, dawn] = NPC_TUNING.roomVisitorLanes[map] ?? [0, 0];
  const door = ROOM_DOORS[map].door;
  const spots =
    map === 'campfire'
      ? Array.from({ length: CAMP_SEAT_COUNT }, (_, i): AreaSpot => ({ ep: { kind: 'seat', seat: i, key: `seat:${i}` }, x: door.x, y: door.y }))
      : (ROOM_SPOTS[map] ?? []).map((p, i) => spotOf(`room:${i}`, p.x, p.y));
  return {
    id: map,
    salt,
    village: false,
    slotMs: NPC_TUNING.roomVisitorSlotS * 1000,
    maxLanes: Math.max(day, dawn),
    lanesAt: (m) => (hourOfMinute(m) < 6 ? dawn : day),
    gates: [{ ep: { kind: 'door', place: map, key: `door:${map}` }, x: door.x, y: door.y }],
    spots,
    residentKeys: cachedKeys((m) => roomAt(map, m).map((r) => r.key)),
    step: NPC_TUNING.residentStepMs,
  };
}

const ROOMS = new Map<string, Area>(ROOM_MAPS.map((map, i) => [map, roomArea(map, 10 + i)]));

/** 시작마을 행인 그림 줄 수(가장 많은 시) */
export const PASSER_LANES = VILLAGE.maxLanes;
/** 다른 맵 방문자 줄 수(맵마다, 가장 많은 때) */
export const visitorLanes = (map: string) => ROOMS.get(map)?.maxLanes ?? 0;

/** 줄마다 칸 시작을 미루는 ms. 세 줄 묶음은 같고(무리가 같은 칸을 씀) 묶음끼리는 황금비로 흩는다(제가 정한 것) */
const laneOffset = (area: Area, lane: number) => Math.floor((((Math.floor(lane / 3) * 0.381966 + area.salt * 0.137) % 1) + 1) % 1 * area.slotMs);
const slotOf = (area: Area, lane: number, ms: number) => Math.floor((ms - laneOffset(area, lane)) / area.slotMs);
const slotStart = (area: Area, lane: number, k: number) => k * area.slotMs + laneOffset(area, lane);

function walkMs(area: Area, a: AreaSpot, b: AreaSpot, step: number) {
  if (area.id === 'campfire') return CAMP_WALK_MS;
  return walkGuess(a, b, step) + WALK_SPARE_MS;
}

const trips = new Map<string, Trip | null>();

/** KST 달(1~12) */
const monthOf = (ms: number) => new Date(ms + KST_OFFSET_MS).getUTCMonth() + 1;

/** 줄 lane의 k번째 칸: 칸 때, 쓰는 줄인지, 무리 크기(셈 없이 해시만) */
function slotPlan(area: Area, lane: number, k: number) {
  const s0 = slotStart(area, lane, k);
  const s1 = s0 + area.slotMs;
  const lanes = Math.min(area.lanesAt(kstMinute(s0)), area.lanesAt(kstMinute(s1 - 1)));
  const r = lane % 3;
  const group = Math.floor(lane / 3);
  const hg = hash(k, group, area.salt, 11);
  // 세 줄이 모두 쓰일 때만 무리(줄 수가 3의 배수가 아닌 끝 묶음은 따로 걷는다)
  const whole = group * 3 + 2 < lanes;
  const size = whole && hg % 100 < NPC_TUNING.groupPct ? ((hg >>> 8) % 100 < NPC_TUNING.groupThreePct ? 3 : 2) : 1;
  return { s0, s1, on: lane < lanes, r, size, follows: r > 0 && r < size };
}

/** 줄 lane의 k번째 칸 사람(없으면 null). 앞 줄 결과에만 기대고 앞 칸에는 기대지 않아 어느 때를 먼저 물어도 같은 답이다. */
function tripOf(area: Area, lane: number, k: number): Trip | null {
  const id = `${area.id}:${lane}:${k}`;
  const cached = trips.get(id);
  if (cached !== undefined) return cached;
  let trip: Trip | null = null;
  const plan = slotPlan(area, lane, k);
  if (plan.on) {
    const leader = plan.follows ? tripOf(area, lane - plan.r, k) : null;
    trip = leader ? followerOf(leader, plan.r) : leadTrip(area, lane, k, plan.s0, plan.s1, plan.r === 0 ? plan.size : 1);
  }
  if (trips.size > 30000) trips.clear();
  trips.set(id, trip);
  return trip;
}

/** 아직 셈하지 않은 것 가운데, 기대는 칸이 모두 셈해진 첫 칸(없으면 null). 셈은 하지 않는다 */
function firstMissing(area: Area, lane: number, k: number): [number, number] | null {
  if (trips.has(`${area.id}:${lane}:${k}`)) return null;
  const plan = slotPlan(area, lane, k);
  if (!plan.on) return [lane, k];
  if (plan.follows) return firstMissing(area, lane - plan.r, k) ?? [lane, k];
  for (let o = 0; o < lane; o++) {
    for (let kk = slotOf(area, o, plan.s0); slotStart(area, o, kk) < plan.s1; kk++) {
      const miss = firstMissing(area, o, kk);
      if (miss) return miss;
    }
  }
  return [lane, k];
}

/**
 * 미리 셈(npcWalker가 한 프레임에 한 번): 줄 lane의 ms 때 칸을 얻으려면 셈해야 하는 칸 가운데 하나만 셈한다.
 * 한 칸은 앞 줄 칸들에 기대서, 한꺼번에 셈하면 한 프레임에 몇 ms가 걸린다(2026-12-11 잼). 다 셈해져 있으면 false.
 */
export function warmPasser(lane: number, ms: number, map = 'plains') {
  const area = map === 'plains' ? VILLAGE : ROOMS.get(map);
  if (!area || lane >= area.maxLanes) return false;
  const miss = firstMissing(area, lane, slotOf(area, lane, ms));
  if (miss) tripOf(area, miss[0], miss[1]);
  return miss !== null;
}

/**
 * 줄 lane의 ms 때 칸이 더 셈하지 않고 바로 나오는지(그 칸과 기대는 앞 줄 칸이 모두 셈해져 있는지).
 * 처음 들어올 때처럼 아무것도 셈해 두지 않은 때는 66줄을 한꺼번에 셈하면 70~100ms 걸려서(2026-12-11 5C 잼), npcWalker가 이것으로 보고 나눠 셈한다.
 */
export function passerReady(lane: number, ms: number, map = 'plains') {
  const area = map === 'plains' ? VILLAGE : ROOMS.get(map);
  if (!area || lane >= area.maxLanes) return true;
  // 셈한 칸은 기대는 앞 줄 칸을 셈하며 나왔으므로 그 칸만 보면 된다
  return trips.has(`${area.id}:${lane}:${slotOf(area, lane, ms)}`);
}

/** 무리 뒷사람: 앞사람 길을 r × 0.6초 늦게, 멈출 때는 옆 칸(오른쪽 또는 아래, 제가 정한 것) */
function followerOf(leader: Trip, r: number): Trip {
  const d = r * FOLLOW_MS;
  const [dx, dy] = r === 1 ? [1, 0] : [0, 1];
  const shift = (s: Stop): Stop => {
    let at: AreaSpot;
    if (s.at.ep.kind === 'seat') {
      const seat = (s.at.ep.seat + r) % CAMP_SEAT_COUNT;
      at = { ep: { kind: 'seat', seat, key: `seat:${seat}` }, x: s.at.x, y: s.at.y };
    } else if (s.pause) {
      // 시작마을은 앞사람 무리 자리의 다른 자리(사이 1칸), 건물 안은 옆 칸
      const mate = SPOT_CLUSTER.get(s.at.ep.key)?.[r];
      const p = mate ? villageSpot(mate) : undefined;
      at = mate && p ? spotOf(mate, p.x, p.y) : spotOf(`${s.at.ep.key}~${r}`, s.at.x + dx, s.at.y + dy);
    } else at = s.at;
    return { at, start: s.start + d, arrive: s.arrive + d, end: s.end + d, pause: s.pause };
  };
  const stops = leader.stops.map(shift);
  return {
    look: (leader.look + 5 * r) % PASSER_LOOKS.length,
    enterAt: leader.enterAt + d,
    goneAt: leader.goneAt + d,
    from: leader.from,
    stops,
    to: leader.to,
    step: leader.step,
    lead: 0,
    scenes: [],
    legs: legsOf(leader.from, leader.enterAt + d, stops, leader.to, leader.goneAt + d, { dx, dy }),
  };
}

function pick(list: readonly string[], h: number) {
  return list.length ? list[h % list.length] : null;
}

function leadTrip(area: Area, lane: number, k: number, s0: number, s1: number, size: number): Trip | null {
  const h = (n: number, m = 0) => hash(k, lane, area.salt * 100 + n, m);
  const step = between(area.step[0], area.step[1], h(2));
  const enterAt = s0 + (h(3) % (NPC_TUNING.passerEnterMaxS * 1000 + 1));
  const budgetEnd = s1 - SLOT_END_SPARE_MS - (size - 1) * FOLLOW_MS;
  const g0 = h(4) % area.gates.length;
  const g1 = area.gates.length > 1 ? (g0 + 1 + (h(5) % (area.gates.length - 1))) % area.gates.length : g0;
  const A = area.gates[g0];
  const B = area.gates[g1];
  // 때가 겹치는 앞 줄 사람(무리 뒷사람은 앞사람 자리 옆이라 앞사람만 본다)
  const others: Trip[] = [];
  for (let o = 0; o < lane; o++) {
    for (let kk = slotOf(area, o, s0); slotStart(area, o, kk) < s1; kk++) {
      const t = tripOf(area, o, kk);
      if (t && t.enterAt < s1 && s0 < t.goneAt) others.push(t);
    }
  }
  // 앞 줄 사람이 멈추는 자리(무리 뒷사람의 옆 칸은 앞사람 자리로 친다)와 그 때
  const pausesAt = new Map<string, [number, number][]>();
  for (const t of others) {
    for (const s of t.stops) {
      if (!s.pause) continue;
      const key = s.at.ep.key.split('~')[0];
      let list = pausesAt.get(key);
      if (!list) pausesAt.set(key, (list = []));
      list.push([s.start, s.end]);
    }
  }
  const taken = (key: string, a: number, b: number) => {
    for (const [s0, s1] of pausesAt.get(key) ?? []) if (s0 < b && a < s1) return true;
    for (let m = kstMinute(a) - 1; m <= kstMinute(b - 1) + 1; m++) if (area.residentKeys(m).includes(key)) return true;
    return false;
  };
  // 무리 장면: 멈추는 자리에서 하나(그 맵 일반형), 시작마을은 나타나며 G01도
  const hour = hourOfMinute(kstMinute(enterAt));
  const pauseScene =
    size < 2 ? null : area.village ? pick(outdoorGeneralScenes(hour, monthOf(enterAt), XMAS, true), h(6)) : (ROOM_GENERAL_SCENE[area.id] ?? null);
  const sceneHold = pauseScene ? sceneLength(sceneLines(pauseScene)) + 1500 + (size - 1) * FOLLOW_MS : 0;
  const [pauseLo, pauseHi] = area.village ? NPC_TUNING.passerPauseS : NPC_TUNING.visitorPauseS;
  let pausesLeft = area.village ? between(NPC_TUNING.passerPauses[0], NPC_TUNING.passerPauses[1], h(7)) : 99;
  if (pauseScene && pausesLeft < 1) pausesLeft = 1;
  const firstPause = area.village ? between(1, 3, h(8)) : 0;
  const stops: Stop[] = [];
  let at = A;
  let t = enterAt;
  for (let n = 0; n < 40; n++) {
    const wantPause = pausesLeft > 0 && n >= firstPause && (!area.village || n === firstPause || h(9, n) % 3 === 0);
    const scenePause = wantPause && pauseScene !== null && !stops.some((s) => s.pause);
    const pauseMs = wantPause ? Math.max(between(pauseLo, pauseHi, h(10, n)) * 1000, scenePause ? sceneHold : 0) : 0;
    const recent = stops.slice(-2).map((s) => s.at.ep.key);
    let chosen: Stop | null = null;
    for (const pause of wantPause ? [true, false] : [false]) {
      for (let i = 0; i < area.spots.length && !chosen; i++) {
        const c = area.spots[(h(11, n) + i * 7) % area.spots.length];
        if (recent.includes(c.ep.key) || c.ep.key === at.ep.key) continue;
        if (area.village) {
          const d = cheb(at, c);
          if (d < 6 || d > 18) continue;
          // 멈추는 곳은 광장 자리와 넓힌 땅 자리(시장·공원·주택가·정원·새 광장, 2026-12-11 5C)
          if (pause && !c.ep.key.startsWith('plaza') && !c.ep.key.startsWith('town')) continue;
        }
        // 시작마을 무리는 한 무리 자리의 자리 여럿을 함께 쓴다(뒷사람은 SPOT_CLUSTER 차례 자리)
        const slots = pause && area.village ? (SPOT_CLUSTER.get(c.ep.key) ?? [c.ep.key]).slice(0, size) : [c.ep.key];
        if (slots.length < (pause && area.village ? size : 1)) continue;
        const arrive = t + walkMs(area, at, c, step);
        const end = arrive + (pause ? pauseMs : 0);
        if (end + walkMs(area, c, B, step) > budgetEnd) continue;
        const tail = (size - 1) * FOLLOW_MS;
        if ((pause || !area.village) && slots.some((key) => taken(key, arrive - 1000, end + 1000 + tail))) continue;
        chosen = { at: c, start: t, arrive, end, pause: pause || !area.village };
      }
      if (chosen) break;
    }
    if (!chosen) break;
    if (chosen.pause && area.village) pausesLeft--;
    stops.push(chosen);
    at = chosen.at;
    t = chosen.end;
  }
  if (!stops.length && (!area.village || t + walkMs(area, A, B, step) > budgetEnd)) return null;
  const goneAt = t + walkMs(area, at, B, step);
  // 겉모습: 때가 겹치는 앞 줄 사람과 다른 것(모두 겹치면 해시로 고른 것)
  const used = new Set(others.filter((o) => o.enterAt < goneAt && enterAt < o.goneAt).map((o) => o.look));
  const first = h(12) % PASSER_LOOKS.length;
  let look = first;
  for (let i = 0; i < PASSER_LOOKS.length; i++) {
    const c = (first + i * 3) % PASSER_LOOKS.length;
    const mates = [c, (c + 5) % PASSER_LOOKS.length, (c + 10) % PASSER_LOOKS.length].slice(0, size);
    if (!mates.some((x) => used.has(x))) {
      look = c;
      break;
    }
  }
  const scenes: SceneRun[] = [];
  if (size >= 2) {
    const cast = { A: `pas:${area.id}:${lane}`, B: `pas:${area.id}:${lane + 1}` };
    if (area.village) scenes.push(sceneRun('G01', enterAt + 1500 + FOLLOW_MS, cast));
    const p = stops.find((s) => s.pause && s.end - s.arrive >= sceneHold);
    if (pauseScene && p) scenes.push(sceneRun(pauseScene, p.arrive + (size - 1) * FOLLOW_MS + 800, cast));
  }
  return { look, enterAt, goneAt, from: A.ep, stops, to: B.ep, step, lead: size, scenes, legs: legsOf(A.ep, enterAt, stops, B.ep, goneAt) };
}

function legOf(area: Area, lane: number, ms: number): PasserLeg {
  const k = slotOf(area, lane, ms);
  const start = slotStart(area, lane, k);
  const end = start + area.slotMs;
  const trip = tripOf(area, lane, k);
  if (!trip) return { start, end, from: null, to: AWAY, look: -1 };
  if (ms < trip.enterAt) return { start, end: trip.enterAt, from: null, to: AWAY, look: trip.look };
  for (const leg of trip.legs) {
    if (ms < leg.end) return { ...leg, look: trip.look, stepMs: trip.step, scenes: trip.scenes.length ? trip.scenes : undefined };
  }
  return { start: trip.goneAt, end, from: null, to: AWAY, look: trip.look };
}

/** 시작마을 행인 줄 lane, 또는 다른 맵 map 방문자 줄 lane의 지금(ms) 일. 같은 ms면 언제나 같은 답이다. */
export function passerLeg(lane: number, ms: number, map = 'plains'): PasserLeg {
  const area = map === 'plains' ? VILLAGE : ROOMS.get(map);
  if (!area) return { start: ms, end: ms + 60_000, from: null, to: AWAY, look: -1 };
  return legOf(area, lane, ms);
}

/** 시험용: 시각 ms에 줄마다 그 칸의 사람(없으면 null). map을 주면 그 맵 방문자 */
export function passerTrips(ms: number, map = 'plains') {
  const area = map === 'plains' ? VILLAGE : ROOMS.get(map)!;
  return Array.from({ length: area.maxLanes }, (_, lane) => {
    const k = slotOf(area, lane, ms);
    const t = tripOf(area, lane, k);
    const slot0 = slotStart(area, lane, k);
    return t
      ? {
          lane,
          k,
          slot0,
          slot1: slot0 + area.slotMs,
          look: t.look,
          lead: t.lead,
          enterAt: t.enterAt,
          goneAt: t.goneAt,
          from: t.from.key,
          stops: t.stops.map((s) => ({ key: s.at.ep.key, start: s.start, arrive: s.arrive, end: s.end, pause: s.pause })),
          to: t.to.key,
          scenes: t.scenes,
        }
      : null;
  });
}

export const passerLimits = { VILLAGE_LANES, PRESENT_SHARE, FOLLOW_MS, laneOffset: (lane: number) => laneOffset(VILLAGE, lane), lanesAt: VILLAGE.lanesAt };
