import { CITY_MAPS, cityHash, cityPlaces, cityVisit, type CityMap, type CityNode } from './cityRoam';
import { hourOfMinute, NPC_TUNING } from './npcTuning';
import { PASSER_LOOKS, type PasserLeg } from './passers';
import { AWAY, cityStops, kstMinute, type ResidentLeg } from './residentSchedule';

/**
 * 도시 맵의 행인(2026-12-26). 시작마을 행인(passers.ts)처럼 이름이 없고, 시각과 줄 번호의 해시로만 정해져 누구 화면에서나 같다.
 * 집 문, 가게 문, 정류장, 길 끝 가운데 한 곳에서 나와 한두 곳에 들렀다가 다른 곳으로 사라진다.
 * 줄마다 cityPasserSlotS 칸에 한 사람이고, 앞 줄 사람과 주민이 쓰는 자리는 고르지 않는다.
 * 휴대폰은 앞 줄 몇 개만 그린다(npcWalker). 뒤 줄은 앞 줄에 영향을 주지 않으므로 남은 사람은 PC와 같은 자리에 있다.
 */

interface CityTrip {
  look: number;
  start: number;
  end: number;
  legs: readonly ResidentLeg[];
}

const SLOT_MS = NPC_TUNING.cityPasserSlotS * 1000;
const maxLanes = (map: CityMap) => NPC_TUNING.cityPassers[map];
export const cityLanes = (map: CityMap, phone: boolean) => (phone ? Math.min(NPC_TUNING.cityPasserPhoneMax, maxLanes(map)) : maxLanes(map));

const lanesAt = (map: CityMap, ms: number) => Math.ceil(maxLanes(map) * NPC_TUNING.cityPasserShare[hourOfMinute(kstMinute(ms))]);
const salt = (map: CityMap) => 101 + CITY_MAPS.indexOf(map);
const offset = (map: CityMap, lane: number) => Math.floor(((lane * 0.381966 + salt(map) * 0.137) % 1) * SLOT_MS);
const slotOf = (map: CityMap, lane: number, ms: number) => Math.floor((ms - offset(map, lane)) / SLOT_MS);

const trips = new Map<string, CityTrip | null>();

/** 나오고 사라지는 곳: 길 끝 다섯, 문 넷, 정류장 하나의 비율(없는 것은 길 끝으로) */
function nodeOf(map: CityMap, h: number, not?: CityNode): CityNode {
  const { edges, homes, shops, stops } = cityPlaces(map);
  const doors = [...homes, ...shops];
  const roll = h % 10;
  const list = roll < 4 && doors.length ? doors : roll === 4 && stops.length ? stops : edges;
  for (const from of [list, edges]) {
    for (let i = 0; i < from.length; i++) {
      const c = from[((h >>> 5) + i) % from.length];
      if (!not || (c.ep.key !== not.ep.key && (c.to === undefined || c.to !== not.to))) return c;
    }
  }
  return edges[0];
}

function tripOf(map: CityMap, lane: number, k: number): CityTrip | null {
  const id = `${map}:${lane}:${k}`;
  const seen = trips.get(id);
  if (seen !== undefined) return seen;
  const s0 = k * SLOT_MS + offset(map, lane);
  let trip: CityTrip | null = null;
  if (lane < lanesAt(map, s0)) {
    const hash = (n: number) => cityHash(k, lane, salt(map), n);
    const start = s0 + (hash(1) % 15_000);
    const end = s0 + SLOT_MS - 2_000 - (hash(2) % 15_000);
    const [lo, hi] = NPC_TUNING.passerStepMs;
    const step = lo + (hash(3) % (hi - lo + 1));
    const others: CityTrip[] = [];
    for (let o = 0; o < lane; o++) {
      for (let kk = slotOf(map, o, s0); kk * SLOT_MS + offset(map, o) < s0 + SLOT_MS; kk++) {
        const other = tripOf(map, o, kk);
        if (other) others.push(other);
      }
    }
    const used = [...cityStops(map, start, end), ...others.flatMap(({ legs }) => legs.map((leg) => ({ key: leg.to.key, start: leg.start, end: leg.end })))];
    const from = nodeOf(map, hash(4));
    const to = nodeOf(map, hash(5), from);
    const looks = new Set(others.map(({ look }) => look));
    let look = hash(6) % PASSER_LOOKS.length;
    for (let i = 0; i < PASSER_LOOKS.length && looks.has(look); i++) look = (look + 1) % PASSER_LOOKS.length;
    const legs = cityVisit({ map, from, to, t0: start, t1: end, step, hash: (n) => hash(20 + n), free: (key, s, e) => !key.startsWith('door') && !used.some((u) => u.key === key && u.start < e && u.end > s) });
    trip = { look, start, end, legs };
  }
  if (trips.size > 4000) trips.clear();
  trips.set(id, trip);
  return trip;
}

/** 맵 map의 줄 lane이 지금(ms) 하는 일. 같은 ms면 언제나 같은 답이다. */
export function cityPasserLeg(map: CityMap, lane: number, ms: number): PasserLeg {
  const k = slotOf(map, lane, ms);
  const s0 = k * SLOT_MS + offset(map, lane);
  const trip = tripOf(map, lane, k);
  if (!trip) return { start: s0, end: s0 + SLOT_MS, from: null, to: AWAY, look: -1 };
  if (ms < trip.start) return { start: s0, end: trip.start, from: null, to: AWAY, look: trip.look };
  for (const leg of trip.legs) if (ms < leg.end) return { ...leg, look: trip.look };
  return { start: trip.end, end: s0 + SLOT_MS, from: null, to: AWAY, look: trip.look };
}
