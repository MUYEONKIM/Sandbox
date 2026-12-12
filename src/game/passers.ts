import { hourOfMinute, NPC_TUNING } from './npcTuning';
import { TOWN_PROPS, townAreaOf, townZoneOf } from './townPlan';
import { HEAD, NEW_HEAD, RAMP, type ResidentSpec } from './residents';
import { PROP_SEATS } from './campfire';
import { CAFE_SEATS, CAFE_VISITOR_SEAT_GROUPS, cafeSeatGroup } from './cafe';
import {
  CAMP_SEAT_COUNT,
  HOME_GATES,
  kstMinute,
  KST_OFFSET_MS,
  OPEN_SEATS,
  PATH_SPOTS,
  PLAZA_SEAT_COUNT,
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
 * 시작마을 행인과 다른 맵 익명 방문자(2026-12-11 2c, 같은 날 기획 CHATGPT_REPLY_1211_LIVELY.md 2.5단계 '북적이는 마을'로 다시 씀,
 * 2026-12-12 사용자 "행인이 너무 많다… 쉴 새 없이 계속 돌아다닌다… 어디에 그냥 앉아 있어도 된다"로 시작마을 행인을 기획 CHATGPT_REPLY_NPC_DETAIL_1211.md A절대로 다시 씀).
 * 이름표·친밀도 없는 익명 사람이다. 서버·실시간 없이 시각(ms)과 줄 번호의 해시로 정해서 누구 화면에서나 같은 때 같은 사람이 같은 칸에 있다.
 *
 * - 줄(lane)마다 칸(시작마을 passerSlotS 300초, 다른 맵 roomVisitorSlotS)마다 한 사람을 낸다. 세 줄씩 묶어 묶음마다 칸 시작을 엇갈린다(laneOffset).
 *   시작마을 줄 수는 시마다 행인 목표(villagePassers)를 한 사람이 칸 안에 있는 몫(PRESENT_SHARE, 7일 검사로 잰 값)으로 나눠 올린 것이고, 다른 맵은 roomVisitorLanes다.
 * - 시작마을 행인(villageTrip): 가장자리 칸(HOME_GATES)에서 나타나 3~6곳을 들르고(그중 2~4곳에서 멈춤) 다른 가장자리 칸으로 사라진다.
 *   먼저 들를 곳과 나갈 길을 정하고 남는 시간을 멈춤에 나눈다. 걷는 몫이 사람마다 고른 목표(평균 40%)보다 모자라면 들를 곳 사이에 거쳐 갈 자리를 넣어 돌아 걷는다.
 *   멈춤은 앉기(혼자만, 주민이 고르는 자리를 같이 씀, 동시 8명·구역별 상한, 주민 먼저), 서서 쉬기, 구경(시장 물건·트리나 모닥불·공원 모닥불·정원 화분을 봄),
 *   무리 수다(무리만, 일반형 장면)다. 들를 곳의 구역은 구역 나눔 목표(passerZonePeak·Dawn) 무게로 고른다. 걸음은 사람마다 350~480ms/칸.
 * - 다른 맵 방문자(roomTrip): 그 맵 문 칸에서 나타나 자리(ROOM_SPOTS, 캠프파이어는 통나무 자리)를 6~18초씩 둘러보며 옮기다가 문 칸으로 사라진다. 300~400ms/칸.
 * - 무리: 세 줄 묶음이 칸마다 groupPct(시작마을 45%, 다른 맵 40%)로 2~3명 무리가 된다. 뒷사람은 앞사람 길을 늦게(시작마을 무리마다 0.6~1.0초, 다른 맵 0.6초) 따라 걷고
 *   멈출 때는 같은 무리 자리(SPOT_CLUSTER)나 옆 칸에 선다. 시작마을에서는 나타나며 G01도 한다. 무리 속도는 앞사람 한 값이다.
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
/** 다른 맵 방문자 무리 뒷사람이 늦게 걷는 시간(ms, 제가 정한 것). 시작마을은 NPC_TUNING.groupFollowMs */
const FOLLOW_MS = 600;
/** 다른 맵 방문자 무리 확률·셋 비율(%, 2026-12-11 값 그대로) */
const ROOM_GROUP_PCT = 40;
const ROOM_GROUP_THREE_PCT = 35;
/** 칸 끝 이만큼 앞에 사라진다(ms) */
const SLOT_END_SPARE_MS = 3000;
/** 길 어림에 더하는 여유(ms) */
const WALK_SPARE_MS = 500;
/**
 * 한 사람이 칸 안에 보이는 몫(나타나기 0~20초, 끝 여유, 일찍 나가는 사람을 뺀 평균, 7일 검사로 맞춤).
 * 2026-12-12 300초 칸으로 바꾼 뒤 7일 검사로 다시 잼(기획 어림 0.957보다 낮다: 멈춤 시간이 활동 시간 상한에 걸리면 남는 시간만큼 일찍 나간다).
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

/** 시작마을 멈춤 활동(기획 A-3) */
export type PasserAct = 'sit' | 'rest' | 'look' | 'chat';

/** 들르는 자리 하나: start에 앞 자리를 떠나(via를 거쳐) arrive에 닿고 end까지 선다(지나가는 자리는 arrive = end, ms) */
interface Stop {
  at: AreaSpot;
  start: number;
  arrive: number;
  end: number;
  pause: boolean;
  /** 앞 자리에서 여기까지 거쳐 가는 칸(시작마을, 걷는 몫을 채우려고 돌아 걷는 곳) */
  via?: readonly { x: number; y: number }[];
  act?: PasserAct;
  /** 구경할 때 보는 칸 */
  face?: { x: number; y: number };
  /** 무리 수다: 이 자리에서 하는 장면 */
  scene?: string;
}

/** 줄 하나의 한 칸 일정(시각은 ms) */
interface Trip {
  look: number;
  enterAt: number;
  goneAt: number;
  from: Endpoint;
  stops: Stop[];
  /** 마지막 자리에서 나가는 칸까지 거쳐 가는 칸 */
  exitVia?: readonly { x: number; y: number }[];
  to: Endpoint;
  step: number;
  /** 무리 앞사람이거나 혼자면 무리 크기(1~3), 뒷사람이면 0 */
  lead: number;
  /** 무리 뒷사람이 늦게 걷는 시간(ms) */
  followMs: number;
  scenes: SceneRun[];
  /** 걸음 일: 멈추는 자리마다 하나, 지나가는 자리는 via로 이어 걷는다(멈칫하지 않게) */
  legs: PasserLeg[];
  /** 시험용: 앉으려 한 번 수와 그중 자리가 없어 다른 활동으로 바꾼 번 수 */
  sitTried: number;
  sitFailed: number;
}

/** 행인·방문자의 지금 일(주민 일과 같은 모양에 겉모습 차례, 없으면 −1) */
export interface PasserLeg extends ResidentLeg {
  look: number;
  /** 이 사람이 앞사람인 무리의 장면들 */
  scenes?: readonly SceneRun[];
  /** 시작마을 멈춤 활동(머무는 자리 일만) */
  act?: PasserAct;
  /** 구경: 머무는 동안 이 칸 쪽을 본다 */
  faceTo?: { x: number; y: number };
}

type Cell = { x: number; y: number };

/** 들르는 자리들을 걸음 일로: 멈추는 자리까지 지나가는 자리와 거쳐 가는 칸을 via로 묶는다 */
function legsOf(from: Endpoint, enterAt: number, stops: readonly Stop[], to: Endpoint, goneAt: number, exitVia: readonly Cell[] = [], shift = { dx: 0, dy: 0 }): PasserLeg[] {
  const out: PasserLeg[] = [];
  const moved = (p: Cell) => ({ x: p.x + shift.dx, y: p.y + shift.dy });
  let via: Cell[] = [];
  let start = enterAt;
  let at = from;
  for (const s of stops) {
    if (s.via) via.push(...s.via.map(moved));
    if (!s.pause) {
      via.push(moved(s.at));
      continue;
    }
    out.push({ start, end: s.end, from: at, to: s.at.ep, via: via.length ? via : undefined, look: -1, act: s.act, faceTo: s.face });
    via = [];
    start = s.end;
    at = s.at.ep;
  }
  via.push(...exitVia.map(moved));
  out.push({ start, end: goneAt, from: at, to, via: via.length ? via : undefined, look: -1 });
  return out;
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
const cheb = (a: Cell, b: Cell) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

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

/** 시작마을 행인 줄 수(시마다, 그 시 목표 ÷ PRESENT_SHARE 올림, 기획 A-2) */
const VILLAGE_LANES = NPC_TUNING.villagePassers.map((n) => Math.ceil(n / PRESENT_SHARE));

const VILLAGE_STAND: readonly AreaSpot[] = [
  ...PLAZA_SPOTS.map((p, i) => spotOf(`plaza:${i}`, p.x, p.y)),
  ...PATH_SPOTS.map((p, i) => spotOf(`path:${i}`, p.x, p.y)),
  ...TOWN_SPOTS.map((p, i) => spotOf(`town:${i}`, p.x, p.y)),
];

const VILLAGE: Area = {
  id: 'plains',
  salt: 1,
  village: true,
  slotMs: NPC_TUNING.passerSlotS * 1000,
  maxLanes: Math.max(...VILLAGE_LANES),
  lanesAt: (m) => VILLAGE_LANES[hourOfMinute(m)],
  gates: HOME_GATES.map((p, g) => ({ ep: { kind: 'home', gate: g, key: `home:${g}` }, x: p.x, y: p.y })),
  spots: VILLAGE_STAND,
  residentKeys: cachedKeys((m) => villageAt(m).flatMap((r) => (r.key ? [r.key] : []))),
  step: NPC_TUNING.passerStepMs,
};

// ───────── 시작마을 구역·앉는 자리·구경 자리(기획 A-3·A-4·A-6) ─────────

/** 구역(예전 광장, 예전 길, 새 다섯 구역) */
export type PasserZone = 'plaza' | 'path' | 'market' | 'park' | 'houses' | 'garden' | 'square';
const ZONES: readonly PasserZone[] = ['plaza', 'path', 'market', 'park', 'houses', 'garden', 'square'];

/** 서는 자리의 구역: 광장 자리는 예전 광장, 길 자리는 예전 길, 넓힌 땅 자리는 그 구역 */
function standZone(key: string, x: number, y: number): PasserZone {
  if (key.startsWith('plaza')) return 'plaza';
  if (key.startsWith('town')) return townZoneOf(x, y) ?? 'path';
  return 'path';
}

/** 칸이 든 구역(시험·사진용 잼): B2 구역 글자로 주민 구역 다섯은 그 구역, 가운데 광장(C)은 광장, 나머지(공방가·주거가·금융가·산길)는 길 */
export function passerZoneAt(x: number, y: number): PasserZone {
  const z = townZoneOf(x, y);
  if (z) return z;
  return townAreaOf(x, y) === 'C' ? 'plaza' : 'path';
}

type SeatSpot = AreaSpot & { zone: PasserZone };
type LookSpot = AreaSpot & { face: Cell };

/** 앉는 자리: 주민이 고르는 자리(OPEN_SEATS)만, 칸은 그림 쪽 자리표(campfire.ts) */
const SEATS: readonly SeatSpot[] = OPEN_SEATS.flatMap((i) => {
  const seat = PROP_SEATS.plains?.[i];
  if (!seat) return [];
  // 가운데 광장(C) 야외 의자도 광장 자리로 센다(2026-12-12 TZ2).
  const zone: PasserZone = i < PLAZA_SEAT_COUNT || townAreaOf(seat.x, seat.y) === 'C' ? 'plaza' : (townZoneOf(seat.x, seat.y) ?? 'path');
  return [{ ep: { kind: 'seat', seat: i, key: `seat:${i}` } as Endpoint, x: seat.x, y: seat.y, zone }];
});

/**
 * 구경할 것(제가 정한 것, 기획 A-3 '현재 있는 대상만'): 광장 트리(크리스마스)나 모닥불(평소, 같은 자리), 시장 물건(상자·자루·과일 진열대),
 * 공원·정원 화단과 화분. 모두 늘 있는 것이다. 2026-12-12 B2 배치로 공원 모닥불이 없어져 화단으로 바꿨다.
 */
const LOOK_TARGETS: readonly Cell[] = [
  { x: 27.5, y: 22.5 },
  ...TOWN_PROPS.filter((p) => {
    const zone = townZoneOf(p.x, p.y);
    if (zone === 'market') return /crates|sacks|town\/crate-|fruit-stand/.test(p.sprite);
    if (zone === 'park' || zone === 'garden') return /town\/bed-|plant/.test(p.sprite);
    return false;
  }).map((p) => ({ x: p.x + (p.w - 1) / 2, y: p.y + (p.d - 1) / 2 })),
];
/** 구경하는 칸에서 대상까지 칸 거리 상한 */
const LOOK_NEAR = 4;

interface ZoneSpots {
  stand: AreaSpot[];
  look: LookSpot[];
  seats: SeatSpot[];
}
const BY_ZONE: ReadonlyMap<PasserZone, ZoneSpots> = (() => {
  const out = new Map<PasserZone, ZoneSpots>(ZONES.map((z) => [z, { stand: [], look: [], seats: [] }]));
  for (const spot of VILLAGE_STAND) {
    const zone = out.get(standZone(spot.ep.key, spot.x, spot.y))!;
    zone.stand.push(spot);
    // 구경은 길 자리에서 하지 않는다(통행 칸에 서지 않음)
    if (spot.ep.key.startsWith('path')) continue;
    let best: Cell | null = null;
    let bestD = Infinity;
    for (const t of LOOK_TARGETS) {
      const d = cheb(t, spot);
      if (d >= 1 && d <= LOOK_NEAR && d < bestD) {
        best = t;
        bestD = d;
      }
    }
    if (best) zone.look.push({ ...spot, face: best });
  }
  for (const seat of SEATS) out.get(seat.zone)!.seats.push(seat);
  return out;
})();

/**
 * 구역 무게 고침(7일 검사로 맞춤, 제가 정한 것): 목표 표는 주민을 넣은 수이고, 행인은 걸으며 지나는 구역에도 잡혀서
 * 무게를 표 그대로 두면 정원이 많고 새 만남 광장·주택가가 모자랐다. 주민 평균을 뺀 행인 몫 ÷ 잰 행인 수의 18시·3시 평균이다.
 */
const ZONE_FIX: Readonly<Record<PasserZone, number>> = { plaza: 0.95, path: 1.13, market: 0.85, park: 0.79, houses: 1.35, garden: 0.74, square: 1.43 };

/** 시마다 구역 무게: 행인 목표로 새벽 표(가장 적은 때)와 18시 표(가장 많은 때) 사이를 잇는다 */
const ZONE_WEIGHTS: readonly (readonly number[])[] = (() => {
  const targets = NPC_TUNING.villagePassers;
  const lo = Math.min(...targets);
  const hi = Math.max(...targets);
  return targets.map((n) => {
    const f = hi > lo ? (n - lo) / (hi - lo) : 1;
    return ZONES.map((z) => (NPC_TUNING.passerZoneDawn[z] * (1 - f) + NPC_TUNING.passerZonePeak[z] * f) * ZONE_FIX[z]);
  });
})();

/**
 * 활동 고르는 몫(번 수 기준). 시간 몫(A-3: 앉기 25·서서 쉬기 25·구경 30·무리 수다 20)을 혼자·무리로 나눠 맞추고 한 번 평균 시간으로 나눈 것.
 * 무리에 드는 사람은 약 3분의 1(45% × 평균 2.25명 ÷ 3줄)이라 혼자는 앉기 38·쉬기 29·구경 33, 무리는 수다 59·구경 24·쉬기 17(시간 몫, 제가 정한 셈).
 * 앉기를 못 하면 서서 쉬기로 바뀌어 쉬기가 많아지므로, 혼자 쉬기 몫은 7일 검사로 낮췄다(혼자 앉기 40·쉬기 22·구경 38).
 */
const ACT_TIME = { solo: { sit: 40, rest: 22, look: 38, chat: 0 }, group: { sit: 0, rest: 17, look: 24, chat: 59 } } as const;
const ACTS: readonly PasserAct[] = ['sit', 'rest', 'look', 'chat'];
function actPick(kind: 'solo' | 'group') {
  const w = ACTS.map((a) => {
    const [lo, hi] = NPC_TUNING.passerActs[a].s;
    return ACT_TIME[kind][a] / ((lo + hi) / 2);
  });
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((v) => v / sum);
}
const ACT_SOLO = actPick('solo');
const ACT_GROUP = actPick('group');
function pickAct(size: number, h: number): PasserAct {
  const w = size > 1 ? ACT_GROUP : ACT_SOLO;
  let r = (h % 10000) / 10000;
  for (let i = 0; i < ACTS.length; i++) {
    r -= w[i];
    if (r < 0) return ACTS[i];
  }
  return size > 1 ? 'chat' : 'rest';
}

function roomArea(map: RoomMap, salt: number): Area {
  const [day, dawn] = NPC_TUNING.roomVisitorLanes[map] ?? [0, 0];
  const door = ROOM_DOORS[map].door;
  const spots =
    map === 'campfire'
      ? Array.from({ length: CAMP_SEAT_COUNT }, (_, i): AreaSpot => ({ ep: { kind: 'seat', seat: i, key: `seat:${i}` }, x: door.x, y: door.y }))
      : (ROOM_SPOTS[map] ?? []).map((p, i) => spotOf(`room:${i}`, p.x, p.y));
  // 1층 카페(2026-12-12 안 B2): 방문자는 서는 자리와 원탁·대기 소파 자리(cafe.ts CAFE_VISITOR_SEAT_GROUPS)를 함께 들른다.
  if (map === 'tower1') {
    for (const i of CAFE_VISITOR_SEAT_GROUPS.flat()) {
      const seat = CAFE_SEATS[i];
      spots.push({ ep: { kind: 'seat', seat: i, key: `seat:${i}` }, x: seat.x, y: seat.y });
    }
  }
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

function walkMs(area: Area, a: Cell, b: Cell, step: number) {
  if (area.id === 'campfire') return CAMP_WALK_MS;
  return walkGuess(a, b, step) + WALK_SPARE_MS;
}

/** a에서 via를 차례로 거쳐 b까지 걷는 어림(ms) */
function walkVia(area: Area, a: Cell, via: readonly Cell[], b: Cell, step: number) {
  let ms = 0;
  let at = a;
  for (const v of via) {
    ms += walkGuess(at, v, step);
    at = v;
  }
  return ms + walkMs(area, at, b, step);
}

const trips = new Map<string, Trip | null>();

/** KST 달(1~12) */
const monthOf = (ms: number) => new Date(ms + KST_OFFSET_MS).getUTCMonth() + 1;

/** 줄 lane의 k번째 칸: 칸 때, 쓰는 줄인지, 무리 크기와 뒤따르는 시간(셈 없이 해시만) */
function slotPlan(area: Area, lane: number, k: number) {
  const s0 = slotStart(area, lane, k);
  const s1 = s0 + area.slotMs;
  const lanes = Math.min(area.lanesAt(kstMinute(s0)), area.lanesAt(kstMinute(s1 - 1)));
  const r = lane % 3;
  const group = Math.floor(lane / 3);
  const hg = hash(k, group, area.salt, 11);
  // 세 줄이 모두 쓰일 때만 무리(줄 수가 3의 배수가 아닌 끝 묶음은 따로 걷는다)
  const whole = group * 3 + 2 < lanes;
  const [pct, three] = area.village ? [NPC_TUNING.groupPct, NPC_TUNING.groupThreePct] : [ROOM_GROUP_PCT, ROOM_GROUP_THREE_PCT];
  const size = whole && hg % 100 < pct ? ((hg >>> 8) % 100 < three ? 3 : 2) : 1;
  const [flo, fhi] = NPC_TUNING.groupFollowMs;
  const followMs = area.village ? between(flo, fhi, hash(k, group, area.salt, 13)) : FOLLOW_MS;
  return { s0, s1, on: lane < lanes, r, size, follows: r > 0 && r < size, followMs };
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
    const size = plan.r === 0 ? plan.size : 1;
    if (leader) trip = followerOf(leader, plan.r);
    else if (area.village) trip = villageTrip(area, lane, k, plan.s0, plan.s1, size, plan.followMs);
    else trip = roomTrip(area, lane, k, plan.s0, plan.s1, size);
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
 * 처음 들어올 때처럼 아무것도 셈해 두지 않은 때는 줄을 한꺼번에 셈하면 수십 ms 걸려서(2026-12-11 5C 잼), npcWalker가 이것으로 보고 나눠 셈한다.
 */
export function passerReady(lane: number, ms: number, map = 'plains') {
  const area = map === 'plains' ? VILLAGE : ROOMS.get(map);
  if (!area || lane >= area.maxLanes) return true;
  // 셈한 칸은 기대는 앞 줄 칸을 셈하며 나왔으므로 그 칸만 보면 된다
  return trips.has(`${area.id}:${lane}:${slotOf(area, lane, ms)}`);
}

/** 무리 뒷사람: 앞사람 길을 r × followMs 늦게, 멈출 때는 같은 무리 자리(없으면 옆 칸: 오른쪽 또는 아래, 제가 정한 것) */
function followerOf(leader: Trip, r: number): Trip {
  const d = r * leader.followMs;
  const [dx, dy] = r === 1 ? [1, 0] : [0, 1];
  const shift = (s: Stop): Stop => {
    let at: AreaSpot;
    const cafe = s.at.ep.kind === 'seat' && leader.from.kind === 'door' && leader.from.place === 'tower1' ? cafeSeatGroup(s.at.ep.seat) : undefined;
    if (s.at.ep.kind === 'seat' && cafe) {
      // 1층 카페: 앞사람 자리 묶음의 r번째 다음 자리(cafe.ts)
      const seat = cafe[(cafe.indexOf(s.at.ep.seat) + r) % cafe.length];
      at = { ep: { kind: 'seat', seat, key: `seat:${seat}` }, x: CAFE_SEATS[seat].x, y: CAFE_SEATS[seat].y };
    } else if (s.at.ep.kind === 'seat') {
      const seat = (s.at.ep.seat + r) % CAMP_SEAT_COUNT;
      at = { ep: { kind: 'seat', seat, key: `seat:${seat}` }, x: s.at.x, y: s.at.y };
    } else if (s.pause) {
      // 시작마을은 앞사람 무리 자리의 다른 자리(사이 1칸), 건물 안은 옆 칸
      const mate = SPOT_CLUSTER.get(s.at.ep.key)?.[r];
      const p = mate ? villageSpot(mate) : undefined;
      at = mate && p ? spotOf(mate, p.x, p.y) : spotOf(`${s.at.ep.key}~${r}`, s.at.x + dx, s.at.y + dy);
    } else at = s.at;
    return { ...s, at, start: s.start + d, arrive: s.arrive + d, end: s.end + d };
  };
  const stops = leader.stops.map(shift);
  return {
    look: (leader.look + 5 * r) % PASSER_LOOKS.length,
    enterAt: leader.enterAt + d,
    goneAt: leader.goneAt + d,
    from: leader.from,
    stops,
    exitVia: leader.exitVia,
    to: leader.to,
    step: leader.step,
    lead: 0,
    followMs: leader.followMs,
    scenes: [],
    legs: legsOf(leader.from, leader.enterAt + d, stops, leader.to, leader.goneAt + d, leader.exitVia, { dx, dy }),
    sitTried: 0,
    sitFailed: 0,
  };
}

/** 1층 카페 자리 묶음에서 앞사람 자리 seat 다음으로 무리 뒷사람(size − 1명)이 앉는 자리 키 */
function cafeMates(group: readonly number[], seat: number, size: number): string[] {
  const at = group.indexOf(seat);
  return Array.from({ length: size - 1 }, (_, r) => `seat:${group[(at + r + 1) % group.length]}`);
}

function pick(list: readonly string[], h: number) {
  return list.length ? list[h % list.length] : null;
}

/** 때가 겹치는 앞 줄 사람들 */
function othersOf(area: Area, lane: number, s0: number, s1: number) {
  const others: Trip[] = [];
  for (let o = 0; o < lane; o++) {
    for (let kk = slotOf(area, o, s0); slotStart(area, o, kk) < s1; kk++) {
      const t = tripOf(area, o, kk);
      if (t && t.enterAt < s1 && s0 < t.goneAt) others.push(t);
    }
  }
  return others;
}

/** 앞 줄 사람이 멈추는 자리(무리 뒷사람의 옆 칸은 앞사람 자리로 친다)와 주민 자리로 '그때 그 자리가 찼나'를 묻는 함수 */
function takenBy(area: Area, others: readonly Trip[]) {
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
  return (key: string, a: number, b: number) => {
    for (const [s0, s1] of pausesAt.get(key) ?? []) if (s0 < b && a < s1) return true;
    for (let m = kstMinute(a) - 1; m <= kstMinute(b - 1) + 1; m++) if (area.residentKeys(m).includes(key)) return true;
    return false;
  };
}

/** 겉모습: 때가 겹치는 앞 줄 사람과 다른 것(모두 겹치면 해시로 고른 것) */
function lookOf(others: readonly Trip[], enterAt: number, goneAt: number, size: number, h: number) {
  const used = new Set(others.filter((o) => o.enterAt < goneAt && enterAt < o.goneAt).map((o) => o.look));
  const first = h % PASSER_LOOKS.length;
  for (let i = 0; i < PASSER_LOOKS.length; i++) {
    const c = (first + i * 3) % PASSER_LOOKS.length;
    const mates = [c, (c + 5) % PASSER_LOOKS.length, (c + 10) % PASSER_LOOKS.length].slice(0, size);
    if (!mates.some((x) => used.has(x))) return c;
  }
  return first;
}

/** 걸음을 늘리려고 a → b 사이에 거쳐 갈 칸(돌아 걷는 시간이 extra ms를 넘지 않게, 많아야 둘) */
function viasFor(a: Cell, b: Cell, extra: number, step: number, h: number) {
  const out: Cell[] = [];
  let from = a;
  for (let n = 0; n < 2 && extra > 6000; n++) {
    const base = walkGuess(from, b, step);
    let best: AreaSpot | null = null;
    let bestDetour = 0;
    for (let i = 0; i < 24; i++) {
      const c = VILLAGE_STAND[hash(h, n, i, 31) % VILLAGE_STAND.length];
      if (cheb(c, from) < 6 || cheb(c, b) < 6) continue;
      const detour = walkGuess(from, c, step) + walkGuess(c, b, step) - base;
      if (detour <= extra && detour > bestDetour) {
        best = c;
        bestDetour = detour;
      }
    }
    if (!best) break;
    out.push({ x: best.x, y: best.y });
    extra -= bestDetour;
    from = best;
  }
  return out;
}

/** 무게 목록의 차례를 해시로 섞는다(무게가 큰 것이 앞에 오기 쉽다) */
function weightedOrder(weights: readonly number[], h: number) {
  const keys = weights.map((w, i) => ({ i, k: w > 0 ? -Math.log(((hash(h, i, 7, 41) % 100000) + 1) / 100001) / w : Infinity }));
  return keys.sort((a, b) => a.k - b.k).map((x) => x.i);
}

/**
 * 시작마을 행인 한 사람(무리면 앞사람) 일정(기획 A-2~A-6). 들를 곳을 차례로 고르며, 멈추는 곳마다 활동과 시간을 정한다.
 * 걷는 몫 목표에 모자라는 만큼은 들를 곳 사이에 거쳐 갈 칸을 넣고, 남는 시간은 멈춤 시간을 늘려(활동 시간 안에서) 채운다.
 * 슬롯 끝이 가까우면 새 멈춤을 시작하지 않는다(남은 시간이 그 활동 가장 짧은 시간보다 적으면 고르지 않음).
 */
function villageTrip(area: Area, lane: number, k: number, s0: number, s1: number, size: number, followMs: number): Trip | null {
  const h = (n: number, m = 0) => hash(k, lane, area.salt * 100 + n, m);
  const step = between(area.step[0], area.step[1], h(2));
  const enterAt = s0 + (h(3) % (NPC_TUNING.passerEnterMaxS * 1000 + 1));
  const tail = (size - 1) * followMs;
  const budgetEnd = s1 - SLOT_END_SPARE_MS - tail;
  const g0 = h(4) % area.gates.length;
  const g1 = (g0 + 1 + (h(5) % (area.gates.length - 1))) % area.gates.length;
  const A = area.gates[g0];
  const B = area.gates[g1];
  const others = othersOf(area, lane, s0, s1);
  const taken = takenBy(area, others);
  // 앞 줄 사람들이 앉는 때와 구역(동시 상한·구역 상한)
  const sits: { a: number; b: number; zone: PasserZone }[] = [];
  for (const t of others) {
    for (const s of t.stops) {
      if (s.act !== 'sit') continue;
      const seat = SEATS.find((x) => x.ep.key === s.at.ep.key);
      if (seat) sits.push({ a: s.arrive, b: s.end, zone: seat.zone });
    }
  }
  const sitFull = (a: number, b: number, zone: PasserZone) => {
    const points = [a, ...sits.filter((x) => x.a > a && x.a < b).map((x) => x.a)];
    for (const p of points) {
      let all = 0;
      let inZone = 0;
      for (const x of sits) {
        if (x.a <= p && p < x.b) {
          all++;
          if (x.zone === zone) inZone++;
        }
      }
      if (all >= NPC_TUNING.passerSitMax || inZone >= (NPC_TUNING.passerSitZone[zone] ?? 0)) return true;
    }
    return false;
  };
  const hour = hourOfMinute(kstMinute(enterAt));
  // 무리 수다 장면: 수다 자리마다 하나, 한 사람 일정 안에서는 겹치지 않게(장면이 다 떨어지면 수다 대신 구경)
  const sceneList = size < 2 ? [] : outdoorGeneralScenes(hour, monthOf(enterAt), XMAS, true);
  const usedScenes: string[] = [];
  const present = budgetEnd - enterAt;
  const [wlo, whi] = NPC_TUNING.passerWalkShare;
  const walkShare = wlo + ((h(20) % 1001) / 1000) * (whi - wlo);
  const pauses = between(NPC_TUNING.passerPauses[0], NPC_TUNING.passerPauses[1], h(7));
  const visits = between(Math.max(NPC_TUNING.passerVisits[0], pauses), NPC_TUNING.passerVisits[1], h(8));
  // 어느 차례에서 멈추나: 차례를 해시로 섞어 앞 pauses개
  const order = Array.from({ length: visits }, (_, i) => i).sort((a, b) => hash(k, lane, a, 51) - hash(k, lane, b, 51));
  const pauseAt = new Set(order.slice(0, pauses));
  const legWalk = (walkShare * present) / (visits + 1);
  const stops: Stop[] = [];
  let at: AreaSpot = A;
  let t = enterAt;
  let pausesLeft = pauses;
  let sitTried = 0;
  let sitFailed = 0;
  for (let i = 0; i < visits; i++) {
    const pause = pauseAt.has(i);
    let act: PasserAct | null = pause ? pickAct(size, h(30, i)) : null;
    const scene = act === 'chat' ? pick(sceneList.filter((x) => !usedScenes.includes(x)), h(6, i)) : null;
    if (act === 'chat' && !scene) act = 'look';
    const sceneHold = scene ? sceneLength(sceneLines(scene)) + 1500 + tail : 0;
    const legsLeft = visits - i + 1;
    const recent = stops.slice(-2).map((s) => s.at.ep.key);
    const zoneOrder = weightedOrder(ZONE_WEIGHTS[hour], h(21, i));
    const tryAct = (want: PasserAct | null, near: number): Stop | null => {
      for (const zi of zoneOrder) {
        const spots = BY_ZONE.get(ZONES[zi])!;
        const list: readonly (AreaSpot & { face?: Cell; zone?: PasserZone })[] = want === 'sit' ? spots.seats : want === 'look' ? spots.look : spots.stand;
        const n = list.length;
        for (let j = 0; j < n; j++) {
          const c = list[(h(11, i * 16 + zi) + j * 7) % n];
          if (c.ep.key === at.ep.key || recent.includes(c.ep.key) || cheb(at, c) < near) continue;
          // 무리는 한 무리 자리의 자리 여럿을 함께 쓴다(뒷사람은 SPOT_CLUSTER 차례 자리)
          const slots = want && size > 1 ? (SPOT_CLUSTER.get(c.ep.key) ?? [c.ep.key]).slice(0, size) : [c.ep.key];
          if (want && slots.length < size) continue;
          const base = walkMs(area, at, c, step);
          const via = viasFor(at, c, legWalk - base, step, h(40, i * 16 + j));
          const arrive = t + walkVia(area, at, via, c, step);
          const exitNeed = walkMs(area, c, B, step);
          if (!want) {
            if (arrive + exitNeed > budgetEnd) continue;
            return { at: c, start: t, arrive, end: arrive, pause: false, via: via.length ? via : undefined };
          }
          const [lo, hi] = NPC_TUNING.passerActs[want].s;
          const min = want === 'chat' ? Math.max(lo * 1000, sceneHold) : lo * 1000;
          const room = budgetEnd - exitNeed - arrive;
          if (room < min) continue;
          // 남는 시간을 남은 멈춤에 나눈 값과 활동 시간 안 무작위 값의 가운데(활동 시간 범위 안)
          const fill = (budgetEnd - arrive - exitNeed - (legsLeft - 1) * legWalk) / pausesLeft;
          const rand = (lo + ((h(12, i) % 1001) / 1000) * (hi - lo)) * 1000;
          const dur = Math.min(room, Math.round(Math.min(Math.max(hi * 1000, min), Math.max(min, (rand + fill) / 2))));
          const end = arrive + dur;
          if (slots.some((key) => taken(key, arrive - 1000, end + 1000 + tail))) continue;
          if (want === 'sit' && c.zone && sitFull(arrive, end, c.zone)) continue;
          return { at: c, start: t, arrive, end, pause: true, via: via.length ? via : undefined, act: want, face: c.face, scene: want === 'chat' && scene ? scene : undefined };
        }
      }
      return null;
    };
    let chosen: Stop | null = null;
    let triedSit = false;
    for (const near of [12, 6]) {
      if (act === 'sit') {
        triedSit = true;
        // 앉을 자리가 없으면 서서 쉬기(그 다음 구경). 자리를 찾느라 더 걷지 않는다(A-3)
        chosen = tryAct('sit', near) ?? tryAct('rest', near) ?? tryAct('look', near);
      } else if (act) chosen = tryAct(act, near) ?? tryAct('rest', near);
      else chosen = tryAct(null, near);
      if (chosen) break;
    }
    if (triedSit) {
      sitTried++;
      if (chosen?.act !== 'sit') sitFailed++;
    }
    if (!chosen) continue;
    if (chosen.pause) pausesLeft--;
    if (chosen.scene) usedScenes.push(chosen.scene);
    stops.push(chosen);
    at = chosen.at;
    t = chosen.end;
  }
  if (!stops.some((s) => s.pause)) return null;
  const exitBase = walkMs(area, at, B, step);
  const exitVia = viasFor(at, B, Math.min(legWalk - exitBase, budgetEnd - t - exitBase), step, h(41));
  const goneAt = t + walkVia(area, at, exitVia, B, step);
  const look = lookOf(others, enterAt, goneAt, size, h(13));
  const scenes: SceneRun[] = [];
  if (size >= 2) {
    const cast = { A: `pas:${area.id}:${lane}`, B: `pas:${area.id}:${lane + 1}` };
    scenes.push(sceneRun('G01', enterAt + 1500 + followMs, cast));
    for (const p of stops) if (p.scene) scenes.push(sceneRun(p.scene, p.arrive + tail + 800, cast));
  }
  return {
    look,
    enterAt,
    goneAt,
    from: A.ep,
    stops,
    exitVia: exitVia.length ? exitVia : undefined,
    to: B.ep,
    step,
    lead: size,
    followMs,
    scenes,
    legs: legsOf(A.ep, enterAt, stops, B.ep, goneAt, exitVia),
    sitTried,
    sitFailed,
  };
}

/** 다른 맵 방문자 한 사람(무리면 앞사람): 문에서 나타나 자리를 6~18초씩 둘러보며 옮기다가 문으로 사라진다(2026-12-11 그대로) */
function roomTrip(area: Area, lane: number, k: number, s0: number, s1: number, size: number): Trip | null {
  const h = (n: number, m = 0) => hash(k, lane, area.salt * 100 + n, m);
  const step = between(area.step[0], area.step[1], h(2));
  const enterAt = s0 + (h(3) % (NPC_TUNING.passerEnterMaxS * 1000 + 1));
  const tail = (size - 1) * FOLLOW_MS;
  const budgetEnd = s1 - SLOT_END_SPARE_MS - tail;
  const A = area.gates[0];
  const B = area.gates[0];
  const others = othersOf(area, lane, s0, s1);
  const taken = takenBy(area, others);
  const pauseScene = size < 2 ? null : (ROOM_GENERAL_SCENE[area.id] ?? null);
  const sceneHold = pauseScene ? sceneLength(sceneLines(pauseScene)) + 1500 + tail : 0;
  const [pauseLo, pauseHi] = NPC_TUNING.visitorPauseS;
  const [seatLo, seatHi] = NPC_TUNING.visitorSeatS;
  const stops: Stop[] = [];
  let at = A;
  let t = enterAt;
  for (let n = 0; n < 40; n++) {
    const scenePause = pauseScene !== null && !stops.length;
    const pauseMs = Math.max(between(pauseLo, pauseHi, h(10, n)) * 1000, scenePause ? sceneHold : 0);
    const recent = stops.slice(-2).map((s) => s.at.ep.key);
    let chosen: Stop | null = null;
    // 둘러볼 시간이 들어가는 자리가 없으면 잠깐 들르기만 한다(2026-12-11 그대로)
    for (const hold of [pauseMs, 0]) {
      for (let i = 0; i < area.spots.length && !chosen; i++) {
        const c = area.spots[(h(11, n) + i * 7) % area.spots.length];
        if (recent.includes(c.ep.key) || c.ep.key === at.ep.key) continue;
        // 1층 카페 자리: 무리는 한 묶음(원탁·대기 소파)에 함께 앉고, 앉으면 seatLo~seatHi초 머문다. 잠깐 들르기만 할 때는 앉지 않는다.
        const group = c.ep.kind === 'seat' && area.id === 'tower1' ? cafeSeatGroup(c.ep.seat) : undefined;
        if (group && (!hold || group.length < size)) continue;
        const arrive = t + walkMs(area, at, c, step);
        const end = arrive + (group ? Math.max(between(seatLo, seatHi, h(13, n)) * 1000, scenePause ? sceneHold : 0) : hold);
        if (end + walkMs(area, c, B, step) > budgetEnd) continue;
        if (taken(c.ep.key, arrive - 1000, end + 1000 + tail)) continue;
        if (group && cafeMates(group, (c.ep as { seat: number }).seat, size).some((key) => taken(key, arrive - 1000, end + 1000 + tail))) continue;
        chosen = { at: c, start: t, arrive, end, pause: true };
      }
      if (chosen) break;
    }
    if (!chosen) break;
    stops.push(chosen);
    at = chosen.at;
    t = chosen.end;
  }
  if (!stops.length) return null;
  const goneAt = t + walkMs(area, at, B, step);
  const look = lookOf(others, enterAt, goneAt, size, h(12));
  const scenes: SceneRun[] = [];
  if (size >= 2 && pauseScene) {
    const cast = { A: `pas:${area.id}:${lane}`, B: `pas:${area.id}:${lane + 1}` };
    const p = stops.find((s) => s.end - s.arrive >= sceneHold);
    if (p) scenes.push(sceneRun(pauseScene, p.arrive + tail + 800, cast));
  }
  return {
    look,
    enterAt,
    goneAt,
    from: A.ep,
    stops,
    to: B.ep,
    step,
    lead: size,
    followMs: FOLLOW_MS,
    scenes,
    legs: legsOf(A.ep, enterAt, stops, B.ep, goneAt),
    sitTried: 0,
    sitFailed: 0,
  };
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
          step: t.step,
          enterAt: t.enterAt,
          goneAt: t.goneAt,
          from: t.from.key,
          fromAt: { x: area.gates.find((g) => g.ep.key === t.from.key)?.x ?? -1, y: area.gates.find((g) => g.ep.key === t.from.key)?.y ?? -1 },
          stops: t.stops.map((s) => ({ key: s.at.ep.key, x: s.at.x, y: s.at.y, start: s.start, arrive: s.arrive, end: s.end, pause: s.pause, act: s.act, via: s.via })),
          exitVia: t.exitVia,
          to: t.to.key,
          toAt: { x: area.gates.find((g) => g.ep.key === t.to.key)?.x ?? -1, y: area.gates.find((g) => g.ep.key === t.to.key)?.y ?? -1 },
          scenes: t.scenes,
          sitTried: t.sitTried,
          sitFailed: t.sitFailed,
        }
      : null;
  });
}

export const passerLimits = {
  VILLAGE_LANES,
  PRESENT_SHARE,
  laneOffset: (lane: number) => laneOffset(VILLAGE, lane),
  lanesAt: VILLAGE.lanesAt,
  SEATS,
  BY_ZONE,
  ZONE_WEIGHTS,
  ACT_SOLO,
  ACT_GROUP,
};
