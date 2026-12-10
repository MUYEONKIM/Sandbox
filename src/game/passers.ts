import type { ResidentSpec } from './residents';
import { HOME_GATES, kstMinute, KST_OFFSET_MS, MINUTE_MS, PATH_SPOTS, PLAZA_SPOTS, villageAt, type Endpoint, type ResidentLeg } from './residentSchedule';

/**
 * 시작마을 행인(2026-12-11 NPC 생활 시스템 2단계 2c, 구현 계획 CLAUDE_IMPLEMENTATION_PLAN.md 2-4, 피드백 F-32, 기획 01_SYSTEM_v2).
 * 이름표·친밀도 없는 익명 행인이다. 시작마을에만 나온다. 말을 걸면 '안녕하세요.' 한 줄(주민과 같은 줄).
 * 서버·실시간 없이 한국 시각 10분 칸과 줄 번호(0~5)의 해시로 정해서 누구 화면에서나 같은 때 같은 행인이 같은 칸에 있다.
 *
 * - 줄(lane) 여섯이 10분 칸마다 한 번씩 행인을 낸다. 줄마다 칸 시작을 엇갈린다(LANE_OFFSET). 낮(06~19시) 여섯 줄, 밤(19~06시) 두 줄을 쓰고,
 *   쓰는 줄도 칸마다 80%만 나온다(모두 제가 정한 것). 7일 평균으로 낮 2.9명, 밤 1명쯤 보인다.
 * - 한 번 나오면: 마을 가장자리 칸(HOME_GATES)에서 나타나 마을 자리(광장·길)로 걸어가 2~6분 서 있다가 다른 가장자리 칸으로 걸어 사라진다.
 *   나오는 때는 칸 시작부터 0~2분 사이, 걸음은 1분씩 잡아 그 줄의 10분 칸 안에서 끝난다(한 줄에 한 사람).
 * - 서는 자리는 주민 자리 표(PLAZA_SPOTS·PATH_SPOTS)에서 고른다. 그 행인이 있는 동안 주민이 머물거나 가려는 자리와 때가 겹치는 앞 줄 행인의 자리는 빼서
 *   주민·행인과 같은 칸에 서지 않는다. 자리 표는 포탈·문·우편함·게시판 등에서 떨어지고 기본 시점에서 가리지 않는 칸만 고른 것이다(residentSchedule.ts).
 * - 겉모습 여덟 가지(PASSER_LOOKS)는 꾸미기 틀 색만 바꾼 것이고(새 그림 없음), 때가 겹치는 앞 줄 행인과 다른 겉모습을 고른다.
 * 걷기·그리기는 주민과 같은 코드(npcWalker.ts ResidentCrew)다.
 */

export const PASSER_LANES = 6;
const SLOT_MIN = 10;
/** 줄마다 칸 시작을 미루는 분(제가 정한 것). 낮 여섯 줄이 0·2·4·5·7·9분, 밤 두 줄이 0·5분에 칸을 연다. */
const LANE_OFFSET = [0, 5, 2, 7, 4, 9];
const DAY_LANES = 6;
const NIGHT_LANES = 2;
/** 쓰는 줄이 그 칸에 행인을 낼 확률(%) */
const ON_PCT = 80;
/** 칸 시작부터 나타나기까지(초, 0 ~ 이 값 − 1) */
const START_MAX_S = 120;
const STAY_MIN_S = 120;
const STAY_MAX_S = 360;
/** 걸어 들어오고 나가는 데 잡는 시간(초). 걸음은 55초 안에 끝난다(npcWalker.ts). */
const WALK_S = 60;

// 램프 번호(lookPalette LOOK_RAMP_NAMES 차례)와 머리 판(LOOK_HEADS 차례), residents.ts와 같다.
const BLACK = 2;
const DARK_GRAY = 3;
const GRAY = 4;
const WHITE = 5;
const BROWN = 6;
const KHAKI = 7;
const BLOND = 8;
const RED = 10;
const GREEN = 12;
const DENIM = 13;
const NAVY = 14;
const PURPLE = 15;
const HEAD_LONG = 0;
const HEAD_OLD1 = 1;
const HEAD_OLD3 = 3;
const HEAD_MEDIUM = 5;
const HEAD_TWIN = 8;
const HEAD_SHORT = 9;
const HEAD_BEANIE = 10;

/**
 * 행인 겉모습 여덟 가지(제가 정한 것). 겨울 옷 색으로 주민 13명과 머리·윗옷·바지 조합이 겹치지 않게 골랐다.
 * 주민이 쓰지 않는 머리 판(털모자, 옛 1번, 옛 3번, 양 갈래)은 그 판 머리색 그대로다.
 */
export const PASSER_LOOKS: readonly ResidentSpec['look'][] = [
  { head: HEAD_BEANIE, top: NAVY, bottom: GRAY, shoes: BLACK, accent: { part: 'cuffs', ramp: WHITE } },
  { head: HEAD_BEANIE, top: BROWN, bottom: BLACK, shoes: BROWN, accent: { part: 'collar', ramp: WHITE } },
  { head: HEAD_OLD1, top: GRAY, bottom: NAVY, shoes: BLACK, accent: { part: 'collar', ramp: DARK_GRAY } },
  { head: HEAD_OLD3, top: WHITE, bottom: DARK_GRAY, shoes: BROWN, accent: { part: 'collar', ramp: RED } },
  { head: HEAD_TWIN, top: PURPLE, bottom: DENIM, shoes: WHITE },
  { head: HEAD_SHORT, top: GREEN, bottom: BLACK, shoes: BLACK, accent: { part: 'pockets', ramp: KHAKI } },
  { head: HEAD_LONG, hair: BLOND, top: RED, bottom: DARK_GRAY, shoes: BLACK, accent: { part: 'collar', ramp: WHITE } },
  { head: HEAD_MEDIUM, top: DARK_GRAY, bottom: DENIM, shoes: BROWN, accent: { part: 'collar', ramp: RED } },
];

/** 행인 겉모습 장 이름 앞머리(npcWalker.ts 그림 한 장) */
export const passerFrameId = (look: number) => `passer_${look}`;

/** 이 맵에 없음 */
const AWAY: Endpoint = { kind: 'home', gate: -1, key: 'away' };

/** 줄 하나의 한 칸 일정(시각은 ms) */
interface Trip {
  look: number;
  enterAt: number;
  leaveAt: number;
  goneAt: number;
  from: Endpoint;
  spot: Endpoint;
  to: Endpoint;
}

/** 행인의 지금 일(주민 일과 같은 모양에 겉모습 차례, 없으면 −1) */
export interface PasserLeg extends ResidentLeg {
  look: number;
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

const msOf = (m: number) => m * MINUTE_MS - KST_OFFSET_MS;

/** 분(절대)의 쓰는 줄 수: 낮 6, 밤(19~06시) 2 */
function lanesAt(m: number) {
  const hour = Math.floor((((m % 1440) + 1440) % 1440) / 60);
  return hour >= 19 || hour < 6 ? NIGHT_LANES : DAY_LANES;
}

/** 줄 lane의 k번째 칸이 시작하는 분(절대). 줄마다 칸 시작을 엇갈려 행인이 한꺼번에 오가지 않는다. */
const slotStart = (lane: number, k: number) => k * SLOT_MIN + LANE_OFFSET[lane];
/** 분 m이 든 줄 lane의 칸 번호 */
const slotOf = (lane: number, m: number) => Math.floor((m - LANE_OFFSET[lane]) / SLOT_MIN);

const gate = (g: number): Endpoint => ({ kind: 'home', gate: g, key: `home:${g}` });

const residentKeys = new Map<number, string[]>();
/** 분 m에 주민이 머물거나 가려는 마을 자리 key */
function residentSpots(m: number) {
  let keys = residentKeys.get(m);
  if (!keys) {
    keys = [];
    for (const r of villageAt(m)) if (r.key) keys.push(r.key);
    if (residentKeys.size > 5000) residentKeys.clear();
    residentKeys.set(m, keys);
  }
  return keys;
}

const trips = new Map<string, Trip | null>();
/**
 * 줄 lane의 k번째 칸 행인(없으면 null). 앞 줄(번호가 작은 줄) 가운데 때가 겹치는 행인의 자리와 겉모습만 보고,
 * 앞 칸 결과에는 기대지 않아 어느 때를 먼저 물어도 같은 답이다.
 */
function tripOf(lane: number, k: number): Trip | null {
  const id = `${lane}:${k}`;
  const cached = trips.get(id);
  if (cached !== undefined) return cached;
  const m0 = slotStart(lane, k);
  const m1 = m0 + SLOT_MIN;
  const h = hash(k, lane, 1, 0);
  let trip: Trip | null = null;
  // 칸 처음과 끝이 모두 그 줄을 쓰는 때여야 한다(밤이 되기 전 칸이 밤까지 이어지지 않게).
  if (lane < Math.min(lanesAt(m0), lanesAt(m1 - 1)) && h % 100 < ON_PCT) {
    const h2 = hash(k, lane, 2, 0);
    const enterAt = msOf(m0) + (h2 % START_MAX_S) * 1000;
    const stay = STAY_MIN_S + ((h2 >>> 10) % (STAY_MAX_S - STAY_MIN_S + 1));
    const leaveAt = enterAt + (WALK_S + stay) * 1000;
    const goneAt = leaveAt + WALK_S * 1000;
    // 때가 겹치는 앞 줄 행인
    const others: Trip[] = [];
    for (let o = 0; o < lane; o++) {
      for (let kk = slotOf(o, m0); slotStart(o, kk) < m1; kk++) {
        const t = tripOf(o, kk);
        if (t && t.enterAt < goneAt && enterAt < t.goneAt) others.push(t);
      }
    }
    const taken = new Set<string>(others.map((t) => t.spot.key));
    for (let m = kstMinute(enterAt); msOf(m) < goneAt; m++) for (const key of residentSpots(m)) taken.add(key);
    const h3 = hash(k, lane, 3, 0);
    const lists = (h >>> 16) % 2 ? (['path', 'plaza'] as const) : (['plaza', 'path'] as const);
    let spot: Endpoint | null = null;
    for (const kind of lists) {
      const list = kind === 'path' ? PATH_SPOTS : PLAZA_SPOTS;
      for (let i = 0; i < list.length && !spot; i++) {
        const n = (h3 + i) % list.length;
        const key = `${kind}:${n}`;
        if (!taken.has(key)) spot = { kind: 'spot', x: list[n].x, y: list[n].y, key };
      }
      if (spot) break;
    }
    if (spot) {
      // 겉모습: 때가 겹치는 앞 줄 행인과 다른 것(모두 겹치면 해시로 고른 것)
      const used = new Set(others.map((t) => t.look));
      const first = (h3 >>> 12) % PASSER_LOOKS.length;
      let look = first;
      for (let i = 0; i < PASSER_LOOKS.length; i++) {
        const c = (first + i) % PASSER_LOOKS.length;
        if (!used.has(c)) {
          look = c;
          break;
        }
      }
      const g0 = (h >>> 8) % HOME_GATES.length;
      const g1 = (g0 + 1 + ((h >>> 12) % (HOME_GATES.length - 1))) % HOME_GATES.length;
      trip = { look, enterAt, leaveAt, goneAt, from: gate(g0), spot, to: gate(g1) };
    }
  }
  if (trips.size > 20000) trips.clear();
  trips.set(id, trip);
  return trip;
}

/** 줄 lane의 지금(ms) 일. 같은 ms면 언제나 같은 답이다. */
export function passerLeg(lane: number, ms: number): PasserLeg {
  const k = slotOf(lane, kstMinute(ms));
  const start = msOf(slotStart(lane, k));
  const end = start + SLOT_MIN * MINUTE_MS;
  const trip = tripOf(lane, k);
  if (!trip) return { start, end, from: null, to: AWAY, look: -1 };
  if (ms < trip.enterAt) return { start, end: trip.enterAt, from: null, to: AWAY, look: trip.look };
  if (ms < trip.leaveAt) return { start: trip.enterAt, end: trip.leaveAt, from: trip.from, to: trip.spot, look: trip.look };
  if (ms < trip.goneAt) return { start: trip.leaveAt, end: trip.goneAt, from: trip.spot, to: trip.to, look: trip.look };
  return { start: trip.goneAt, end, from: null, to: AWAY, look: trip.look };
}

/** 시험용: 분 m(한국 시각 절대 분)에 줄마다 그 칸의 행인(없으면 null)과 칸 시작·끝(ms) */
export function passerTrips(m: number) {
  return Array.from({ length: PASSER_LANES }, (_, lane) => {
    const k = slotOf(lane, m);
    const t = tripOf(lane, k);
    const slot0 = msOf(slotStart(lane, k));
    return t ? { lane, k, slot0, slot1: slot0 + SLOT_MIN * MINUTE_MS, look: t.look, enterAt: t.enterAt, leaveAt: t.leaveAt, goneAt: t.goneAt, from: t.from.key, spot: t.spot.key, to: t.to.key } : null;
  });
}

export const passerLimits = { SLOT_MIN, DAY_LANES, NIGHT_LANES, ON_PCT, LANE_OFFSET, lanesAt };
