import { RESIDENTS, type ResidentPlace, type ResidentSpec } from './residents';
import { XMAS } from './xmasFlag';

/**
 * 신규 주민 하루 일정(2026-12-11 NPC 생활 2단계 2-1, 기획 01_SYSTEM_v2·03_v2, 피드백 F-01 F-07 F-09).
 * 한국 시각과 주민만으로 정해진다(서버 저장 없음): 같은 시각이면 누구 화면에서나 같은 장소·같은 자리다.
 *
 * 1. 활동 창(03_v2)을 15~45분 머무름으로 자른다. 자르는 길이와 장소는 (날짜, 주민, 창, 차례)의 해시로 고른다. 좋아하는 장소 차례대로 3 : 2 : 1(제가 정한 것).
 * 2. 지킴이(F-09·01_v2 '00~06시에도 마을 공개 길에 1명 이상'): 시마다 그 시 내내 활동 창 안인 주민 하나를 고르고, 그 시에 걸친 머무름을 마을 장소로 바꾼다.
 *    02~05시 지킴이는 다희·병철 둘 가운데서만 고른다. 시마다 그 시 내내 활동하는 주민이 있어서 마을에는 늘 한 명 이상 있다.
 * 3. 상한(구현 계획 2-1): 마을에 동시에 6명, 밤(19~06시) 3명까지. 머무름마다 '바라는 사람'(위 1·2까지의 계획) 가운데 순위가 상한 안인지 머무는 분 내내 보고,
 *    한 번이라도 밖이면 그 머무름은 다른 맵(좋아하는 다른 맵, 없으면 집)으로 바꾼다. 지킴이 머무름이 언제나 앞 순위다.
 *    판정이 앞선 판정 결과에 기대지 않아서(바라는 사람만 봄) 몇 시를 물어도 바로 같은 답이 나온다.
 * 4. 마을 자리: 광장·길 자리 목록과 그루터기·통나무 자리. 같은 때 같은 자리를 바라는 앞 번호 주민이 있으면 다음 자리로 간다(겹치지 않음).
 *    자리 목록은 리스폰·포탈·문과 문 앞·우편함·트리 앞·통나무·명예의 전당·게시판 칸에서 광장 자리는 2칸(포탈·문 앞은 3칸), 길 자리는 3칸 이상 떨어진 칸만 골랐다(F-07, 제가 정한 것).
 * 머무름이 끝나면 다음 장소로 걷는다. 마을을 떠나는 걸음은 머무름 끝 뒤 1분 안에 끝나고(셈에 넣음), 들어오는 걸음은 머무름 안이다.
 * 5. 다른 맵(2026-12-11 2b): 카페(아이티공간 1층)·상점·대장간·농협·성형외과·도박장·노동청·증권거래소·낚시터·캠프파이어는 그 맵 안에서도 보인다(`residentRoomLeg`).
 *    머무름 시작 1분 뒤 그 맵 문 칸에서 나타나 자리로 걷고, 끝나기 1분 전에 문 칸으로 걸어 사라진다(마을 쪽 걸음과 겹치지 않음). 같은 맵이 이어지면 맵 안에서 자리만 옮긴다.
 *    맵마다 상한은 마을과 같다(낮 6, 밤 3). 상한에 밀린 머무름(마을·다른 맵 모두)은 집으로 간다(다른 맵 상한을 넘기지 않게).
 *    자리는 맵마다 미리 고른 칸이다(아래 ROOM_SPOTS). 캠프파이어는 통나무 자리에 앉는다. 농장은 아직 맵 안에 보이지 않는다.
 */

export const KST_OFFSET_MS = 9 * 3600_000;
export const MINUTE_MS = 60_000;
const DAY_MIN = 1440;
const STAY_MIN = 15;
const STAY_MAX = 45;
/** 마을을 떠나는 걸음을 셈에 넣는 시간(분) */
const LEAVE_MIN = 1;
const DAY_CAP = 6;
const NIGHT_CAP = 3;

/** 마을 안 장소(그 밖은 다른 맵이나 집) */
const VILLAGE: ReadonlySet<ResidentPlace> = new Set(['plaza', 'path', 'seat', 'fire', 'flowers']);
/** 맵 안에서도 주민이 보이는 다른 맵(장소 이름이 맵 id와 같다) */
export const ROOM_MAPS = ['tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'] as const;
export type RoomMap = (typeof ROOM_MAPS)[number];
export const isRoomMap = (id: string): id is RoomMap => (ROOM_MAPS as readonly string[]).includes(id);
/** 맵에 들어가 나타나는 데 걸리는 시간(분): 마을 쪽 걸음(55초 안)이 끝난 뒤 */
const ENTER_MIN = 1;
/** 맵을 나서는 걸음(분): 머무름 끝 1분 전에 문으로 걷기 시작한다 */
const EXIT_MIN = 1;
/** 02~05시 지킴이 후보(F-09) */
const LATE_KEEPERS = ['resident_08', 'resident_12'];

/**
 * 광장 자리(울타리 안과 그 둘레). 기본 방향에서 큰 트리·건물·나무·가로등에 몸이 가려지는 칸(그림 픽셀로 잼)과 울타리 틈·울타리 바로 옆 칸은 뺐다(제가 정한 것).
 * 화면을 돌리면(Q/E) 다른 칸이 트리 뒤가 되는 것은 그대로 둔다.
 */
export const PLAZA_SPOTS: readonly { x: number; y: number }[] = [
  { x: 28, y: 17 }, { x: 30, y: 17 }, { x: 28, y: 19 }, { x: 30, y: 19 }, { x: 26, y: 20 }, { x: 29, y: 21 },
  { x: 29, y: 23 }, { x: 31, y: 23 }, { x: 33, y: 23 }, { x: 17, y: 24 }, { x: 28, y: 25 }, { x: 30, y: 25 },
  { x: 32, y: 25 }, { x: 17, y: 26 }, { x: 25, y: 27 }, { x: 27, y: 27 }, { x: 29, y: 27 },
  { x: 31, y: 27 }, { x: 33, y: 27 },
  { x: 33, y: 31 },
];
/** 마을 길 자리. 기본 방향에서 건물·트리·나무·가로등에 몸이 가려지는 칸과 울타리 틈은 뺐다. */
export const PATH_SPOTS: readonly { x: number; y: number }[] = [
  { x: 42, y: 5 }, { x: 13, y: 7 }, { x: 31, y: 7 }, { x: 25, y: 9 }, { x: 42, y: 9 },
  { x: 37, y: 12 }, { x: 41, y: 13 }, { x: 21, y: 14 }, { x: 34, y: 16 }, { x: 41, y: 17 },
  { x: 41, y: 21 }, { x: 14, y: 22 }, { x: 41, y: 25 }, { x: 32, y: 28 }, { x: 41, y: 29 },
  { x: 36, y: 30 }, { x: 12, y: 32 }, { x: 10, y: 36 }, { x: 14, y: 36 }, { x: 33, y: 38 },
  { x: 3, y: 39 }, { x: 7, y: 40 }, { x: 11, y: 40 }, { x: 15, y: 40 }, { x: 37, y: 41 },
  { x: 41, y: 41 },
];
/** 그루터기·통나무 자리 수(campfire.ts PROP_SEATS.plains 차례): 크리스마스 7, 평소 8 */
export const VILLAGE_SEAT_COUNT = XMAS ? 7 : 8;

/**
 * 집으로 드나드는 마을 가장자리 칸(제가 정한 것). 캠프파이어로 갈 때도 여기로 나간다.
 */
export const HOME_GATES: readonly { x: number; y: number }[] = [
  { x: 24, y: 0 },
  { x: 0, y: 40 },
  { x: 20, y: 45 },
  { x: 38, y: 45 },
  { x: 45, y: 28 },
];

/** 다른 맵으로 드나드는 문(문 칸과 문 앞 칸, maps.ts VILLAGE_DOORS). 낚시터는 노동청 문, 농장은 오른쪽 귀퉁이 포탈이다. */
export const PLACE_DOORS: Partial<Record<ResidentPlace, { door: { x: number; y: number }; front: { x: number; y: number } }>> = {
  tower1: { door: { x: 10, y: 16 }, front: { x: 11, y: 16 } },
  mart: { door: { x: 8, y: 32 }, front: { x: 9, y: 32 } },
  smithy: { door: { x: 23, y: 39 }, front: { x: 23, y: 40 } },
  farmcoop: { door: { x: 38, y: 8 }, front: { x: 38, y: 9 } },
  fishing: { door: { x: 8, y: 6 }, front: { x: 9, y: 6 } },
  farm: { door: { x: 45, y: 0 }, front: { x: 42, y: 1 } },
  clinic: { door: { x: 28, y: 6 }, front: { x: 28, y: 7 } },
  casino: { door: { x: 40, y: 38 }, front: { x: 41, y: 38 } },
  labor: { door: { x: 8, y: 6 }, front: { x: 9, y: 6 } },
  exchange: { door: { x: 28, y: 39 }, front: { x: 28, y: 40 } },
};

/**
 * 다른 맵 안에서 드나드는 칸(문 칸)과 그 앞 칸(닿는 칸을 셀 때 시작점). 건물 안은 시작마을로 나가는 문 세 칸의 가운데,
 * 낚시터는 오른쪽 아래 귀퉁이 포탈, 캠프파이어는 아래 오솔길 포탈이다(맵 가장자리).
 */
export const ROOM_DOORS: Record<RoomMap, { door: { x: number; y: number }; front: { x: number; y: number } }> = {
  tower1: { door: { x: 33, y: 23 }, front: { x: 32, y: 23 } },
  mart: { door: { x: 29, y: 22 }, front: { x: 28, y: 22 } },
  smithy: { door: { x: 29, y: 22 }, front: { x: 28, y: 22 } },
  farmcoop: { door: { x: 29, y: 22 }, front: { x: 28, y: 22 } },
  clinic: { door: { x: 29, y: 22 }, front: { x: 28, y: 22 } },
  casino: { door: { x: 31, y: 22 }, front: { x: 30, y: 22 } },
  labor: { door: { x: 29, y: 22 }, front: { x: 28, y: 22 } },
  exchange: { door: { x: 22, y: 31 }, front: { x: 22, y: 30 } },
  fishing: { door: { x: 45, y: 45 }, front: { x: 42, y: 44 } },
  campfire: { door: { x: 23, y: 36 }, front: { x: 23, y: 28 } },
};

/**
 * 다른 맵 안 머무는 자리(2026-12-11, 제가 정한 것). 맵마다 3~6칸이고, 그 맵을 좋아하거나 들르는 주민 수 이상이라 겹치지 않는다.
 * 고른 규칙: 문·포탈에서 3칸 이상, 직업 NPC 말 걸기 범위(4칸) 밖이고 NPC 앞을 가리는 대각선 줄이 아님,
 * 진열대·냉장고·카운터·기둥·가구(벽에 붙은 것과 운영 맵의 플레이어 블록 포함)에서 2칸 안(대각선은 3칸 안)에 들지 않아 Q/E로 어느 쪽을 보아도 그 뒤에 가리지 않음.
 * 네 방향(Q/E)마다 그림 픽셀로 재어 몸이 앞 그림에 가리지 않는 칸만 남기고, 그 가운데 서로 멀리 떨어진 칸. 낚시터는 연못에서 2~3칸(물가 작업 칸에서 2칸 이상), 나무·소품에서 4칸이다.
 * 캠프파이어는 자리 대신 통나무 자리(campfire.ts PROP_SEATS.campfire 14곳)에 앉는다.
 */
export const ROOM_SPOTS: Record<Exclude<RoomMap, 'campfire'>, readonly { x: number; y: number }[]> = {
  tower1: [{ x: 22, y: 22 }, { x: 32, y: 16 }, { x: 32, y: 27 }, { x: 16, y: 32 }, { x: 14, y: 16 }, { x: 24, y: 30 }],
  mart: [{ x: 21, y: 24 }, { x: 28, y: 27 }, { x: 19, y: 28 }, { x: 23, y: 28 }, { x: 24, y: 24 }, { x: 19, y: 24 }],
  smithy: [{ x: 22, y: 21 }, { x: 20, y: 28 }, { x: 27, y: 28 }, { x: 26, y: 21 }, { x: 21, y: 24 }, { x: 24, y: 24 }],
  farmcoop: [{ x: 19, y: 23 }, { x: 24, y: 23 }, { x: 19, y: 24 }],
  clinic: [{ x: 20, y: 23 }, { x: 27, y: 18 }, { x: 19, y: 28 }, { x: 19, y: 25 }, { x: 21, y: 27 }],
  casino: [{ x: 22, y: 21 }, { x: 18, y: 30 }, { x: 29, y: 30 }, { x: 30, y: 17 }, { x: 28, y: 23 }, { x: 24, y: 30 }],
  labor: [{ x: 21, y: 23 }, { x: 28, y: 26 }, { x: 19, y: 28 }, { x: 23, y: 27 }, { x: 26, y: 23 }, { x: 19, y: 23 }],
  exchange: [{ x: 25, y: 21 }, { x: 16, y: 29 }, { x: 26, y: 30 }, { x: 17, y: 13 }, { x: 27, y: 13 }, { x: 30, y: 18 }],
  fishing: [{ x: 39, y: 29 }, { x: 38, y: 22 }, { x: 37, y: 25 }, { x: 39, y: 24 }],
};
/** 캠프파이어 통나무 자리 수(campfire.ts PROP_SEATS.campfire) */
export const CAMP_SEAT_COUNT = 14;

/** 주민이 가는 곳: 마을 자리, 그루터기·통나무 자리, 다른 맵 문, 집(가장자리) */
export type Endpoint =
  | { kind: 'spot'; x: number; y: number; key: string }
  | { kind: 'seat'; seat: number; key: string }
  | { kind: 'door'; place: ResidentPlace; key: string }
  | { kind: 'home'; gate: number; key: string };

/** 이 맵에 없음(다른 맵 안 일정에서) */
const AWAY: Endpoint = { kind: 'home', gate: -1, key: 'away' };

/** 지금 하는 일: from에서 to로 start(ms)에 떠나 end(ms)까지 머문다. from이 null이면 처음부터 to에 있다. */
export interface ResidentLeg {
  start: number;
  end: number;
  from: Endpoint | null;
  to: Endpoint;
}

interface Block {
  /** 절대 분(한국 시각 기준 1970-01-01 0시부터) */
  start: number;
  end: number;
  /** 지킴이 반영 장소(상한 전) */
  place: ResidentPlace;
  forced: boolean;
  day: number;
  win: number;
  k: number;
}

const ORD = new Map(RESIDENTS.map((r, i) => [r.id, i]));

/** 32비트 해시(정수 넷) */
function hash(a: number, b: number, c: number, d: number) {
  let h = 0x9e3779b9;
  for (const v of [a, b, c, d]) {
    h = Math.imul(h ^ (v | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

/** 크리스마스 동안 마을 모닥불은 트리로 바뀌어 광장, 화단은 아직 없어서 광장이다(03_v2). 평소 모닥불은 통나무 자리다. */
function usable(place: ResidentPlace): ResidentPlace {
  if (place === 'fire') return XMAS ? 'plaza' : 'seat';
  if (place === 'flowers') return 'plaza';
  return place;
}

const isVillage = (place: ResidentPlace | 'home') => place !== 'home' && VILLAGE.has(place);
/** 장소가 있는 맵(마을 장소는 plains, 집은 없음) */
const mapOf = (place: ResidentPlace | 'home'): string | null => (place === 'home' ? null : isVillage(place) ? 'plains' : place);

/** 지킴이가 머무는 마을 장소: 좋아하는 마을 장소 가운데 처음, 없으면 광장 */
function keeperPlace(spec: ResidentSpec): ResidentPlace {
  return spec.likes.map(usable).find(isVillage) ?? 'plaza';
}


const capAt = (m: number) => {
  const hour = Math.floor((((m % DAY_MIN) + DAY_MIN) % DAY_MIN) / 60);
  return hour >= 19 || hour < 6 ? NIGHT_CAP : DAY_CAP;
};

/** 시(절대 시)마다 그 시 내내 활동 창 안인 주민 차례들 */
function fullHour(ord: number, hour: number) {
  const m0 = hour * 60;
  const day = Math.floor(m0 / DAY_MIN);
  for (const d of [day - 1, day]) {
    for (const [s, e] of RESIDENTS[ord].windows) {
      if (d * DAY_MIN + s * 60 <= m0 && m0 + 60 <= d * DAY_MIN + e * 60) return true;
    }
  }
  return false;
}

const keepers = new Map<number, number>();
/** 그 시의 지킴이 주민 차례(없으면 −1, 시험이 확인한다) */
export function keeperOf(hour: number): number {
  let k = keepers.get(hour);
  if (k !== undefined) return k;
  const local = ((hour % 24) + 24) % 24;
  let pool = RESIDENTS.map((_, i) => i).filter((i) => fullHour(i, hour));
  if (local >= 2 && local < 5) pool = pool.filter((i) => LATE_KEEPERS.includes(RESIDENTS[i].id));
  k = pool.length ? pool[hash(hour, 7, 0, 0) % pool.length] : -1;
  if (keepers.size > 4000) keepers.clear();
  keepers.set(hour, k);
  return k;
}

const plans = new Map<string, Block[]>();
/** 주민 ord의 day날 창 win을 머무름으로 자른 것(지킴이 반영) */
function planOf(ord: number, day: number, win: number): Block[] {
  const key = `${ord}:${day}:${win}`;
  const cached = plans.get(key);
  if (cached) return cached;
  const spec = RESIDENTS[ord];
  const [s, e] = spec.windows[win];
  const end = day * DAY_MIN + e * 60;
  const blocks: Block[] = [];
  const choices = spec.errand ? [...spec.likes, spec.errand] : spec.likes;
  const weights = choices.map((_, i) => (i < spec.likes.length ? spec.likes.length - i : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  for (let t = day * DAY_MIN + s * 60, k = 0; t < end; k++) {
    const h = hash(day, ord, win, k);
    let len = end - t <= STAY_MAX ? end - t : STAY_MIN + (h % (STAY_MAX - STAY_MIN + 1));
    if (end - t - len > 0 && end - t - len < STAY_MIN) len = end - t - STAY_MIN;
    let roll = (h >>> 8) % total;
    let i = 0;
    while (roll >= weights[i]) roll -= weights[i++];
    let place = usable(choices[i]);
    let forced = false;
    for (let hour = Math.floor(t / 60); hour * 60 < t + len; hour++) {
      if (keeperOf(hour) === ord) forced = true;
    }
    if (forced) place = keeperPlace(spec);
    blocks.push({ start: t, end: t + len, place, forced, day, win, k });
    t += len;
  }
  if (plans.size > 4000) plans.clear();
  plans.set(key, blocks);
  return blocks;
}

/** 분 m에 주민 ord가 있는 창(날짜·창 번호), 없으면 null */
function windowAt(ord: number, m: number): { day: number; win: number } | null {
  const day = Math.floor(m / DAY_MIN);
  const windows = RESIDENTS[ord].windows;
  for (const d of [day - 1, day]) {
    for (let w = 0; w < windows.length; w++) {
      const [s, e] = windows[w];
      if (d * DAY_MIN + s * 60 <= m && m < d * DAY_MIN + e * 60) return { day: d, win: w };
    }
  }
  return null;
}

function blockAt(ord: number, m: number): Block | null {
  const at = windowAt(ord, m);
  if (!at) return null;
  for (const b of planOf(ord, at.day, at.win)) if (b.start <= m && m < b.end) return b;
  return null;
}

/**
 * 분 m에 주민 ord가 맵 map에 있기를 바라면 그 순위 값(작을수록 앞), 아니면 −1.
 * 마을은 머무름, 또는 막 끝난 마을 머무름에서 떠나는 1분이다. 둘 가운데 지킴이 머무름이 있으면 지킴이 순위다. 다른 맵은 머무름만이다.
 * 지킴이가 아니면 (3시간 칸, 주민) 해시 순위다.
 */
function wantValue(ord: number, m: number, map: string) {
  const now = blockAt(ord, m);
  const prev = map === 'plains' ? blockAt(ord, m - LEAVE_MIN) : null;
  const nowIn = now !== null && mapOf(now.place) === map;
  const prevIn = prev !== null && isVillage(prev.place);
  if (!nowIn && !prevIn) return -1;
  if ((nowIn && now!.forced) || (prevIn && prev!.forced)) return ord;
  return 100 + (hash(Math.floor(m / 180), ord, 3, 0) % 100_000) * 16 + ord;
}

const survived = new Map<string, boolean>();
/** 머무름이 그 맵 상한 안에 드는지(머무는 분 내내, 마을은 떠나는 1분까지) */
function survives(ord: number, block: Block) {
  const map = mapOf(block.place);
  if (block.forced || map === null) return true;
  const key = `${ord}:${block.day}:${block.win}:${block.k}`;
  const cached = survived.get(key);
  if (cached !== undefined) return cached;
  let ok = true;
  const tail = map === 'plains' ? LEAVE_MIN : 0;
  for (let m = block.start; m < block.end + tail && ok; m++) {
    const value = wantValue(ord, m, map);
    if (value < 0) continue;
    let ahead = 0;
    for (let o = 0; o < RESIDENTS.length; o++) {
      if (o === ord) continue;
      const other = wantValue(o, m, map);
      if (other >= 0 && other < value) ahead++;
    }
    if (ahead >= capAt(m)) ok = false;
  }
  if (survived.size > 20000) survived.clear();
  survived.set(key, ok);
  return ok;
}

/** 상한까지 반영한 장소(밀리면 집) */
function placeOf(ord: number, block: Block): ResidentPlace | 'home' {
  return survives(ord, block) ? block.place : 'home';
}

const spots = new Map<string, Endpoint>();
const gateOf = (ord: number): Endpoint => {
  const gate = ord % HOME_GATES.length;
  return { kind: 'home', gate, key: `home:${gate}` };
};

/** 마을 자리 후보 key 목록 */
function candidates(place: ResidentPlace): string[] {
  if (place === 'seat') return Array.from({ length: VILLAGE_SEAT_COUNT }, (_, i) => `seat:${i}`);
  const list = place === 'path' ? PATH_SPOTS : PLAZA_SPOTS;
  return list.map((_, i) => `${place === 'path' ? 'path' : 'plaza'}:${i}`);
}

function endpointFromKey(key: string): Endpoint {
  const [kind, n] = key.split(':');
  const i = Number(n);
  if (kind === 'seat') return { kind: 'seat', seat: i, key };
  const p = (kind === 'path' ? PATH_SPOTS : PLAZA_SPOTS)[i];
  return { kind: 'spot', x: p.x, y: p.y, key };
}

/** 마을 머무름(상한 전 계획)의 자리. 같은 때 같은 자리를 바라는 앞 번호 주민 자리는 건너뛴다. 그루터기 자리가 다 차면 광장, 광장이 다 차면 길(길은 반대). */
function spotOf(ord: number, block: Block): Endpoint {
  const key = `${ord}:${block.day}:${block.win}:${block.k}`;
  const cached = spots.get(key);
  if (cached) return cached;
  const taken = new Set<string>();
  for (let o = 0; o < ord; o++) {
    for (const other of blocksBetween(o, block.start, block.end + LEAVE_MIN, isVillage, LEAVE_MIN)) taken.add(spotOf(o, other).key);
  }
  const h = hash(block.day, ord, block.win, block.k + 1000);
  let chosen: string | null = null;
  const order = block.place === 'seat' ? (['seat', 'plaza', 'path'] as const) : block.place === 'path' ? (['path', 'plaza'] as const) : (['plaza', 'path'] as const);
  for (const place of order) {
    const list = candidates(place);
    for (let i = 0; i < list.length && !chosen; i++) {
      const c = list[(h + i) % list.length];
      if (!taken.has(c)) chosen = c;
    }
    if (chosen) break;
  }
  const end = endpointFromKey(chosen ?? 'plaza:0');
  if (spots.size > 20000) spots.clear();
  spots.set(key, end);
  return end;
}

/** 주민 o의 머무름(상한 전) 가운데 장소가 test에 맞고 [m0, m1)에 머무는 분(끝 뒤 tail분까지)이 겹치는 것 */
function blocksBetween(o: number, m0: number, m1: number, test: (place: ResidentPlace) => boolean, tail: number): Block[] {
  const out: Block[] = [];
  const day = Math.floor(m0 / DAY_MIN);
  const windows = RESIDENTS[o].windows;
  for (const d of [day - 1, day, day + 1]) {
    for (let w = 0; w < windows.length; w++) {
      const [s, e] = windows[w];
      if (d * DAY_MIN + e * 60 + tail <= m0 || d * DAY_MIN + s * 60 >= m1) continue;
      for (const b of planOf(o, d, w)) {
        if (test(b.place) && b.start < m1 && b.end + tail > m0) out.push(b);
      }
    }
  }
  return out;
}

const roomSpots = new Map<string, Endpoint>();
/** 다른 맵 머무름(상한 전 계획)의 자리. 같은 때 같은 맵을 바라는 앞 번호 주민 자리는 건너뛴다. 캠프파이어는 통나무 자리다. */
function roomSpotOf(ord: number, block: Block): Endpoint {
  const key = `${ord}:${block.day}:${block.win}:${block.k}`;
  const cached = roomSpots.get(key);
  if (cached) return cached;
  const place = block.place;
  const taken = new Set<string>();
  for (let o = 0; o < ord; o++) {
    for (const other of blocksBetween(o, block.start, block.end, (p) => p === place, 0)) taken.add(roomSpotOf(o, other).key);
  }
  const list =
    place === 'campfire'
      ? Array.from({ length: CAMP_SEAT_COUNT }, (_, i) => `seat:${i}`)
      : (ROOM_SPOTS[place as Exclude<RoomMap, 'campfire'>] ?? []).map((_, i) => `room:${i}`);
  const h = hash(block.day, ord, block.win, block.k + 2000);
  let chosen = list[h % Math.max(1, list.length)] ?? 'room:0';
  for (let i = 0; i < list.length; i++) {
    const c = list[(h + i) % list.length];
    if (!taken.has(c)) {
      chosen = c;
      break;
    }
  }
  const [kind, n] = chosen.split(':');
  const i = Number(n);
  let end: Endpoint;
  if (kind === 'seat') end = { kind: 'seat', seat: i, key: chosen };
  else {
    const p = ROOM_SPOTS[place as Exclude<RoomMap, 'campfire'>]?.[i] ?? ROOM_DOORS[place as RoomMap].front;
    end = { kind: 'spot', x: p.x, y: p.y, key: chosen };
  }
  if (roomSpots.size > 20000) roomSpots.clear();
  roomSpots.set(key, end);
  return end;
}

function endpointOf(ord: number, block: Block): Endpoint {
  const place = placeOf(ord, block);
  if (place === 'home' || place === 'campfire') return gateOf(ord);
  if (isVillage(place)) return spotOf(ord, block);
  return { kind: 'door', place, key: `door:${place}` };
}

/** 시각(ms)을 한국 시각 절대 분으로 */
export function kstMinute(ms: number) {
  return Math.floor((ms + KST_OFFSET_MS) / MINUTE_MS);
}

const msOf = (m: number) => m * MINUTE_MS - KST_OFFSET_MS;

/** 주민 id의 지금(ms) 일. 같은 ms면 언제나 같은 답이다. */
export function residentLeg(id: string, ms: number): ResidentLeg | null {
  const ord = ORD.get(id as ResidentSpec['id']);
  if (ord === undefined) return null;
  const m = kstMinute(ms);
  const at = windowAt(ord, m);
  if (at) {
    const plan = planOf(ord, at.day, at.win);
    const i = plan.findIndex((b) => b.start <= m && m < b.end);
    const block = plan[i];
    const to = endpointOf(ord, block);
    const from = i > 0 ? endpointOf(ord, plan[i - 1]) : gateOf(ord);
    return { start: msOf(block.start), end: msOf(block.end), from, to };
  }
  // 창 밖: 가장 최근에 끝난 창의 마지막 머무름에서 집으로
  const day = Math.floor(m / DAY_MIN);
  let last: { end: number; block: Block } | null = null;
  let next = Infinity;
  const windows = RESIDENTS[ord].windows;
  for (const d of [day - 2, day - 1, day, day + 1]) {
    for (let w = 0; w < windows.length; w++) {
      const s = d * DAY_MIN + windows[w][0] * 60;
      const e = d * DAY_MIN + windows[w][1] * 60;
      if (e <= m && (!last || e > last.end)) {
        const plan = planOf(ord, d, w);
        last = { end: e, block: plan[plan.length - 1] };
      }
      if (s > m) next = Math.min(next, s);
    }
  }
  const home = gateOf(ord);
  return {
    start: last ? msOf(last.end) : msOf(m),
    end: Number.isFinite(next) ? msOf(next) : msOf(m + 60),
    from: last ? endpointOf(ord, last.block) : home,
    to: home,
  };
}

/**
 * 주민 id의 지금(ms) 맵 map 안 일(다른 맵 안 일정, 2b). 그 맵에 없으면 to가 '없음'이다.
 * 들어오는 걸음은 머무름 시작 1분 뒤 문 칸에서, 나가는 걸음은 끝 1분 전에 문 칸으로. 같은 맵 머무름이 이어지면 자리만 옮긴다.
 */
export function residentRoomLeg(id: string, map: RoomMap, ms: number): ResidentLeg | null {
  const ord = ORD.get(id as ResidentSpec['id']);
  if (ord === undefined) return null;
  const m = kstMinute(ms);
  const at = windowAt(ord, m);
  if (!at) return { start: msOf(m), end: msOf(m + 1), from: null, to: AWAY };
  const plan = planOf(ord, at.day, at.win);
  const i = plan.findIndex((b) => b.start <= m && m < b.end);
  const block = plan[i];
  if (placeOf(ord, block) !== map) return { start: msOf(block.start), end: msOf(block.end), from: null, to: AWAY };
  const prev = i > 0 ? plan[i - 1] : null;
  const next = i + 1 < plan.length ? plan[i + 1] : null;
  const prevSame = prev !== null && placeOf(ord, prev) === map;
  const nextSame = next !== null && placeOf(ord, next) === map;
  const door: Endpoint = { kind: 'door', place: map, key: `door:${map}` };
  const spot = roomSpotOf(ord, block);
  const enter = prevSame ? block.start : block.start + ENTER_MIN;
  const exit = nextSame ? block.end : block.end - EXIT_MIN;
  if (m < enter) return { start: msOf(block.start), end: msOf(enter), from: null, to: AWAY };
  if (m < exit) return { start: msOf(enter), end: msOf(exit), from: prevSame ? roomSpotOf(ord, prev!) : door, to: spot };
  return { start: msOf(exit), end: msOf(block.end), from: spot, to: door };
}

/** 시험용: 분 m에 맵 map 안에 있는(들어오는 1분 뒤부터 나가는 걸음까지) 주민 차례와 자리 key */
export function roomAt(map: RoomMap, m: number): { ord: number; key: string; walking: boolean }[] {
  const out: { ord: number; key: string; walking: boolean }[] = [];
  const ms = msOf(m);
  for (const r of RESIDENTS) {
    const leg = residentRoomLeg(r.id, map, ms);
    if (!leg || leg.to.key === 'away') continue;
    const walking = leg.from !== null && leg.from.key !== leg.to.key && ms - leg.start < MINUTE_MS;
    out.push({ ord: ORD.get(r.id)!, key: leg.to.kind === 'door' ? leg.from!.key : leg.to.key, walking });
  }
  return out;
}

/** 분 m에 마을에 있는(머무르거나 떠나는 1분) 주민 차례와 그 자리 key. 시험과 행인 자리 고르기(passers.ts)가 쓴다. */
export function villageAt(m: number): { ord: number; key: string | null }[] {
  const out: { ord: number; key: string | null }[] = [];
  for (let o = 0; o < RESIDENTS.length; o++) {
    const now = blockAt(o, m);
    if (now && isVillage(placeOf(o, now))) {
      out.push({ ord: o, key: endpointOf(o, now).key });
      continue;
    }
    const prev = blockAt(o, m - LEAVE_MIN);
    if (prev && isVillage(placeOf(o, prev))) out.push({ ord: o, key: null });
  }
  return out;
}

export const scheduleLimits = { DAY_CAP, NIGHT_CAP, capAt, ENTER_MIN, EXIT_MIN };
