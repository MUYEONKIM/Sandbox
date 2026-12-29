import { hourOfMinute, NPC_TUNING } from './npcTuning';
import { RESIDENTS, type ResidentPlace, type ResidentSpec } from './residents';
import { outdoorGeneralScenes, personCast, sceneLength, sceneLines, sceneRun, type SceneRun } from './scenes';
import { SNOW, XMAS } from './season';
import { CAFE_RESIDENT_SEATS } from './cafe';
import { PLAZA_BENCH_COUNT, TOWN_BENCHES, TOWN_STOOLS, townZoneOf, type TownZoneId } from './townPlan';
// 2026-12-12 TZ2 야외 의자(1층 카페 B2와 합칠 때 부딪히지 않게 따로 가져옴)
import { TOWN_CHAIRS } from './townPlan';
import { TOWN_STOPS } from './townPlan';
import { downMoved } from './downSite';
import { CITY_TOUR_IDS, CITY_TOURS, cityHash, cityVisit, tourSpans, type CityMap, type CityTour, type CityVisit } from './cityRoam';

/**
 * 신규 주민 하루 일정(2026-12-11 NPC 생활 2단계 2-1, 기획 01_SYSTEM_v2·03_v2, 피드백 F-01 F-07 F-09).
 * 한국 시각과 주민만으로 정해진다(서버 저장 없음): 같은 시각이면 누구 화면에서나 같은 장소·같은 자리다.
 *
 * 1. 활동 창(03_v2)을 15~45분 머무름으로 자른다. 자르는 길이와 장소는 (날짜, 주민, 창, 차례)의 해시로 고른다. 좋아하는 장소 차례대로 3 : 2 : 1(제가 정한 것).
 * 2. 지킴이(F-09·01_v2 '00~06시에도 마을 공개 길에 1명 이상'): 시마다 그 시 내내 활동 창 안인 주민 하나를 고르고, 그 시에 걸친 머무름을 마을 장소로 바꾼다.
 *    02~05시 지킴이는 다희·병철 둘 가운데서만 고른다. 시마다 그 시 내내 활동하는 주민이 있어서 마을에는 늘 한 명 이상 있다.
 * 3. 상한(구현 계획 2-1): 한 맵에 동시에 낮 residentDayCap명, 밤(19~06시) residentNightCap명까지(npcTuning.ts, 2c까지는 6·3). 머무름마다 '바라는 사람'(위 1·2까지의 계획) 가운데 순위가 상한 안인지 머무는 분 내내 보고,
 *    한 번이라도 밖이면 그 머무름은 다른 맵(좋아하는 다른 맵, 없으면 집)으로 바꾼다. 지킴이 머무름이 언제나 앞 순위다.
 *    판정이 앞선 판정 결과에 기대지 않아서(바라는 사람만 봄) 몇 시를 물어도 바로 같은 답이 나온다.
 * 4. 마을 자리: 광장·길 자리 목록과 그루터기·통나무 자리. 넓힌 땅(town) 머무름은 그 주민 구역의 TOWN_SPOTS에서 고른다(2026-12-11 5C). 같은 때 같은 자리를 바라는 앞 번호 주민이 있으면 다음 자리로 간다(겹치지 않음).
 *    자리 목록은 리스폰·포탈·문과 문 앞·우편함·트리 앞·통나무·명예의 전당·게시판 칸에서 광장 자리는 2칸(포탈·문 앞은 3칸), 길 자리는 3칸 이상 떨어진 칸만 골랐다(F-07, 제가 정한 것).
 * 머무름이 끝나면 다음 장소로 걷는다. 마을을 떠나는 걸음은 머무름 끝 뒤 1분 안에 끝나고(셈에 넣음), 들어오는 걸음은 머무름 안이다.
 * 5. 다른 맵(2026-12-11 2b): 카페(아이티공간 1층)·상점·대장간·농협·성형외과·도박장·노동청·증권거래소·낚시터·캠프파이어는 그 맵 안에서도 보인다(`residentRoomLeg`).
 *    머무름 시작 1분 뒤 그 맵 문 칸에서 나타나 자리로 걷고, 끝나기 1분 전에 문 칸으로 걸어 사라진다(마을 쪽 걸음과 겹치지 않음). 같은 맵이 이어지면 맵 안에서 자리만 옮긴다.
 *    맵마다 상한은 마을과 같다. 상한에 밀린 머무름(마을·다른 맵 모두)은 집으로 간다(다른 맵 상한을 넘기지 않게).
 *    자리는 맵마다 미리 고른 칸이다(아래 ROOM_SPOTS). 캠프파이어는 통나무 자리에 앉는다. 농장은 아직 맵 안에 보이지 않는다.
 * 6. 자리 옮기기(2026-12-11 사용자 "npc들이 더 움직이도록", "정적인 마을의 정반대"): 마을 광장·길·그루터기와 건물 안(캠프파이어 빼고) 머무름은
 *    1~2분(앉으면 2~3분, npcTuning)마다 같은 장소 안 다른 자리로 옮긴다(hopsOf). 나누는 길이와 자리도 시각 해시라 모두 같은 자리를 본다.
 *    자리 고르기는 4·5와 같이 앞 번호 주민의 그때 자리를 빼고, 바로 앞 자리와 다른 자리를 먼저 고르며, 다른 주민이 선 자리 둘레를 먼저 골라 모여 선다.
 * 7. 걷기(같은 날): 마을에서 자리를 옮길 때 곧장 가지 않고 광장·길 자리 몇 곳을 거쳐 돌아서 걷는다(`ResidentLeg.via`). 거쳐 가는 곳 수는
 *    그 조각 시간의 residentWalkShare만큼 걷도록 고르고(walkGuess), 남는 시간에 자리에 선다. 거쳐 가는 곳에서는 서지 않아 자리 표와 상관없다.
 */

export const KST_OFFSET_MS = 9 * 3600_000;
export const MINUTE_MS = 60_000;
const DAY_MIN = 1440;
/** 마을을 떠나는 걸음을 셈에 넣는 시간(분) */
const LEAVE_MIN = 1;

/** 마을 안 장소(그 밖은 다른 맵이나 집) */
const VILLAGE: ReadonlySet<ResidentPlace> = new Set(['plaza', 'path', 'seat', 'fire', 'flowers', 'town']);
/** 맵 안에서도 주민이 보이는 다른 맵(장소 이름이 맵 id와 같다) */
export const ROOM_MAPS = ['tower1', 'mart', 'smithy', 'farmcoop', 'clinic', 'casino', 'labor', 'exchange', 'fishing', 'campfire'] as const;
export type RoomMap = (typeof ROOM_MAPS)[number];
export const isRoomMap = (id: string): id is RoomMap => (ROOM_MAPS as readonly string[]).includes(id);
/** 맵에 들어가 나타나는 데 걸리는 시간(분): 마을 쪽 걸음(55초 안)이 끝난 뒤 */
const ENTER_MIN = 1;
/** 맵을 나서는 걸음(분): 머무름 끝 1분 전에 문으로 걷기 시작한다 */
const EXIT_MIN = 1;
/** 02~05시 지킴이 후보(F-09) */
const LATE_KEEPERS = ['resident_08', 'resident_12', 'resident_17', 'resident_21'];

/**
 * 서는 자리(2026-12-12 B2 배치, B2_spots.csv 73곳에서). 2칸 안의 자리끼리가 한 무리다(SPOT_CLUSTER).
 * 코드 세션이 게임 화면에서 네 방향 가림을 쟀더니(occlusion.ts, 크리스마스 꾸밈) 30곳이 어느 방향에서 건물·트리 뒤였다(제가 정한 것, game.md 'B2 배치'):
 * 24곳은 가까운 칸으로 옮겼다. 고른 칸은 기본 방향에서 안 가리고(돌린 방향 하나까지만 가림 허용), 여덟 이웃 가운데 일곱 넘게 트였고,
 * 다른 자리와 2칸 넘게 떨어지고, 문 앞·도착 칸·출입 끝·벤치 앞이 아니다. 아이티공간·빌라 둘레의 길 자리 둘((20, 0)·(14, 9))은
 * 갈 만한 칸이 없어 뺐다(71곳). 2026-12-18 우체통이 (15, 22)로 와서 앞 칸 바로 옆이던 길목 자리 (14, 23)을 (12, 21)로 옮겼다(돌린 두 방향에서 선 몸과 우체통이 겹침). 옮긴 뒤에도 돌린 방향 하나에서 가려지는 자리가 10곳 있다. B2 자리는 처음부터 서로 3칸 넘게 떨어져 무리 자리가 없다.
 */
/** 가운데 광장(C) 9곳(하나는 광장 위쪽 끝 주거가 칸) */
export const PLAZA_SPOTS: readonly { x: number; y: number }[] = [
  { x: 30, y: 26 }, { x: 22, y: 22 }, { x: 30, y: 25 }, { x: 28, y: 17 }, { x: 32, y: 20 }, { x: 21, y: 32 }, { x: 18, y: 22 }, { x: 23, y: 14 }, { x: 20, y: 31 },
];
/** 마을 길목 20곳: 주거·진료가(R) 5, 공방가(W) 10, 금융가(F) 2, 산길(T) 3(공방가·산길에 금융가에서 옮긴 자리가 하나씩 있다) */
export const PATH_SPOTS: readonly { x: number; y: number }[] = [
  { x: 13, y: 5 }, { x: 27, y: 10 }, { x: 11, y: 1 }, { x: 33, y: 1 }, { x: 32, y: 12 },
  { x: 7, y: 39 }, { x: 11, y: 34 }, { x: 12, y: 30 }, { x: 1, y: 38 }, { x: 10, y: 31 }, { x: 0, y: 44 }, { x: 4, y: 40 }, { x: 12, y: 26 }, { x: 14, y: 33 },
  { x: 11, y: 28 }, { x: 5, y: 8 }, { x: 12, y: 21 }, { x: 9, y: 28 },
  { x: 6, y: 28 }, { x: 1, y: 23 },
];
/**
 * 주민 구역 자리(townPlan.ts townZoneOf): 새 만남 광장(Q) 8, 시장(M) 8, 공원(P) 8, 정원(G) 9, 주택가(H) 9.
 * 주민 넓힌 땅(town) 머무름과 행인 멈춤이 쓴다.
 * 2026-12-18 단독주택 문 앞 통로에 걸린 둘을 옆으로 옮겼다(제가 정한 것): (46, 17) → (49, 19), (12, 52) → (11, 53),
 * 기본 보기에서 새 집 그림이 선 몸을 가리는 길목 자리 (15, 33) → (14, 33)(공방가),
 * 돌린 보기에서 가리는 (16, 48) → (17, 50)·(9, 49) → (8, 49)(주택가).
 * 같은 날 증권거래소를 정원 위쪽으로 옮겨 네 보기 가운데 하나라도 새 건물·집 그림에 선 몸이 가려지는 자리를 옮겼다(제가 정한 것, 네 보기 모두 새 그림이 가리지 않는 칸):
 * 광장 (27, 28) → (28, 27)·(21, 25) → (22, 22)·(31, 26) → (30, 25)·(20, 19) → (28, 17)(처음 옮긴 (27, 18)은 크리스마스 기본 방향에서 트리 뒤라 2026-12-18 다시 옮김)·(30, 29) → (32, 22)·(24, 31) → (19, 31),
 * 길목 (28, 13) → (32, 12)(단독주택 8 칸), 정원 (39, 43) → (41, 44)(증권거래소 뒤).
 * 2026-12-19 뒷산 포탈 (50, 0)이 생겨 시장 둘을 옮겼다(PM 결정, 칸은 제가 정한 것): (48, 2) → (54, 2)(Q를 한 번 누른 방향에서 선 몸이 포탈을 덮음),
 * (50, 5) → (55, 6)(기본 방향과 도는 중간에 도착 칸 (49, 3)에 선 몸을 덮음). 차례와 개수는 그대로라 주민이 머무는 자리 번호와 시각은 바뀌지 않는다.
 * 2026-12-25 마을 꾸밈을 다시 배치해 새 장식·연못·벤치 앞 칸과 겹치거나 기본 방향에서 새 나무에 가려지는 열다섯 자리를 같은 구역의 가까운 칸으로 옮겼다(제가 정한 것):
 * 광장 (28, 27) → (30, 26)·(32, 22) → (32, 20)·(19, 31) → (20, 31), 길목 (32, 1) → (33, 1)·(13, 30) → (12, 30)·(3, 43) → (1, 38)·(15, 27) → (11, 28),
 * 구역 (54, 55) → (54, 54)·(51, 62) → (52, 62)·(54, 59) → (59, 60)·(48, 57) → (48, 56)·(48, 62) → (48, 60)·(45, 8) → (47, 8) → (50, 8)(2026-12-27 주방 문 옆이 되어 옮김)·(57, 36) → (58, 36)·(22, 46) → (22, 48).
 * 2026-12-28 원정대 야영지(tripCamp.ts)의 천막과 등줄 뒤에 서 있으면 그 위에 선 것처럼 보여 (58, 36) → (60, 29)·(49, 36) → (45, 34)·(54, 35) → (54, 26).
 */
export const TOWN_SPOTS: readonly { x: number; y: number }[] = [
  { x: 54, y: 54 }, { x: 52, y: 62 }, { x: 59, y: 60 }, { x: 56, y: 62 }, { x: 49, y: 53 }, { x: 58, y: 48 }, { x: 48, y: 56 }, { x: 48, y: 60 },
  { x: 50, y: 25 }, { x: 53, y: 12 }, { x: 54, y: 2 }, { x: 57, y: 10 }, { x: 55, y: 6 }, { x: 50, y: 8 }, { x: 49, y: 19 }, { x: 50, y: 10 },
  { x: 48, y: 45 }, { x: 49, y: 32 }, { x: 44, y: 39 }, { x: 48, y: 28 }, { x: 60, y: 29 }, { x: 45, y: 34 }, { x: 49, y: 42 }, { x: 54, y: 26 },
  { x: 37, y: 49 }, { x: 35, y: 58 }, { x: 43, y: 48 }, { x: 35, y: 46 }, { x: 41, y: 44 }, { x: 34, y: 55 }, { x: 30, y: 48 }, { x: 34, y: 50 }, { x: 32, y: 58 },
  { x: 4, y: 48 }, { x: 17, y: 50 }, { x: 11, y: 53 }, { x: 22, y: 48 }, { x: 25, y: 46 }, { x: 8, y: 49 }, { x: 0, y: 51 }, { x: 1, y: 48 }, { x: 25, y: 50 },
];
/** 자리 key(plaza:i, path:i, town:i)의 칸 */
export function villageSpot(key: string): { x: number; y: number } | undefined {
  const [kind, n] = key.split(':');
  return kind === 'plaza' ? PLAZA_SPOTS[Number(n)] : kind === 'path' ? PATH_SPOTS[Number(n)] : kind === 'town' ? TOWN_SPOTS[Number(n)] : undefined;
}
/** 자리 key → 같은 무리 자리 key들(자기 먼저, 나머지는 목록 차례). 2칸 안에 있는 자리끼리 잇는다. */
export const SPOT_CLUSTER: ReadonlyMap<string, readonly string[]> = (() => {
  const keys = [...PLAZA_SPOTS.map((_, i) => `plaza:${i}`), ...PATH_SPOTS.map((_, i) => `path:${i}`), ...TOWN_SPOTS.map((_, i) => `town:${i}`)];
  const at = keys.map((k) => villageSpot(k)!);
  const root = keys.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      if (Math.max(Math.abs(at[i].x - at[j].x), Math.abs(at[i].y - at[j].y)) <= 2) root[find(i)] = find(j);
    }
  }
  const out = new Map<string, string[]>();
  for (let i = 0; i < keys.length; i++) {
    const mates = keys.filter((_, j) => j !== i && find(j) === find(i));
    out.set(keys[i], [keys[i], ...mates]);
  }
  return out;
})();
/**
 * 시작마을 앉는 자리 수(campfire.ts PROP_SEATS.plains 차례): 벤치(2026-12-12 TZ2 35), 모닥불 둘레 그루터기(크리스마스가 아닐 때 4),
 * 같은 날 TZ2 야외 의자 10(맨 뒤, townPlan.ts TOWN_CHAIRS)
 */
export const VILLAGE_SEAT_COUNT = TOWN_BENCHES.length + TOWN_STOOLS.length + TOWN_CHAIRS.length;
/**
 * 앞 그림에 몸이 가려지는 자리(게임에서 잰 것, occlusion.ts와 같은 기준). 주민이 고르지 않는다.
 * 2026-12-12 B2: 기본 방향에서 앉은 몸(높이 32, 앉는 높이 8)이 가려지는 벤치는 꾸밈으로만 둔다(제가 정한 것). TZ2에서 가로등을 옮겨 (37, 56)이 풀려 넷(빌라·증권거래소·성형외과·대장간 뒤).
 * 2026-12-25 마을 꾸밈을 다시 배치하면서 벤치와 의자를 기본 방향에서 가려지지 않는 칸에만 두어 지금은 비어 있다(두 철 모두 잰 것).
 * 2026-12-28 원정대 야영지의 천막 자리와 그 바로 뒤 벤치 넷을 넣었다.
 * 돌린 방향에서만 가려지는 자리는 예전처럼 그대로 앉는다. 차례는 철마다 그루터기 수가 달라 벤치 칸으로 찾는다.
 */
const HIDDEN_BENCHES = new Set<string>(['54,37', '59,38', '57,35', '56,40']);
const HIDDEN_SEATS: readonly number[] = [
  ...TOWN_BENCHES.flatMap((b, j) => (HIDDEN_BENCHES.has(`${b.x},${b.y}`) ? [j < PLAZA_BENCH_COUNT ? j : j + TOWN_STOOLS.length] : [])),
  ...TOWN_CHAIRS.flatMap(([x, y], k) => (HIDDEN_BENCHES.has(`${x},${y}`) ? [TOWN_BENCHES.length + TOWN_STOOLS.length + k] : [])),
];
/** 주민이 고르는 시작마을 앉는 자리 차례(가려지는 자리를 뺀 것). 행인도 이 자리만 쓴다(passers.ts, 2026-12-12 기획 A-4) */
export const OPEN_SEATS: readonly number[] = Array.from({ length: VILLAGE_SEAT_COUNT }, (_, i) => i).filter((i) => !HIDDEN_SEATS.includes(i));
/** 가운데 광장 앉는 자리 수(PROP_SEATS.plains 앞쪽): 광장 벤치 다섯과 그루터기(크리스마스가 아닐 때 넷). 그 뒤는 다른 구역 벤치다 */
export const PLAZA_SEAT_COUNT = PLAZA_BENCH_COUNT + TOWN_STOOLS.length;

/**
 * 집으로 드나드는 마을 가장자리 칸. 캠프파이어로 갈 때도 여기로 나간다. 행인도 여기로 드나든다(passers.ts).
 * 2026-12-13부터 (63, 49)·(10, 63)은 모험하기·전쟁터 포탈과 같은 칸이고, (63, 28)은 농장 포탈 (63, 27) 바로 옆이다(maps.ts PLAINS_PORTALS).
 * 2026-12-11 넓히기 5C(기획 4절 표): 예전 북쪽·서쪽 (24, 0)·(0, 40)은 그대로, 안쪽이 된 (20, 45)·(38, 45)·(45, 28)을 빼고
 * 새 오른쪽 (63, 28)·(63, 49)와 새 아래 (10, 63)·(24, 63)·(42, 63)을 더해 일곱 곳(townPlan.ts 'g').
 * 2026-12-26 끝을 줄인 길의 (24, 0)·(42, 63)을 뒷산 길 끝 (49, 0)과 전쟁터 길 끝 (11, 63)으로 옮겼다.
 */
export const HOME_GATES: readonly { x: number; y: number }[] = [
  { x: 49, y: 0 },
  { x: 0, y: 40 },
  { x: 63, y: 28 },
  { x: 63, y: 49 },
  { x: 10, y: 63 },
  { x: 24, y: 63 },
  { x: 11, y: 63 },
];

/**
 * 번화가로 옮긴 거래소, 성형외과, 도박장에 들르는 주민이 타고 내리는 곳(2026-12-25): 시작마을 정류장(townPlan.ts TOWN_STOPS)의 서는 칸.
 * 정류장까지 걸어가 사라지고 그 방에 나타난다. 돌아올 때도 여기서 나타난다.
 */
const BUS_STOP = { door: { x: TOWN_STOPS[0].stand[0], y: TOWN_STOPS[0].stand[1] }, front: { x: TOWN_STOPS[0].stand[0] + 1, y: TOWN_STOPS[0].stand[1] } };

/** 다른 맵으로 드나드는 문(문 칸과 문 앞 칸, maps.ts VILLAGE_DOORS). 낚시터는 노동청 문, 농장은 오른쪽 귀퉁이 포탈이다. */
// 2026-12-12 B2 배치로 상점·대장간·노동청(낚시터)·성형외과·증권거래소 문을 건물과 같이 옮겼다(maps.ts VILLAGE_DOORS와 같음).
export const PLACE_DOORS: Partial<Record<ResidentPlace, { door: { x: number; y: number }; front: { x: number; y: number } }>> = {
  tower1: { door: { x: 10, y: 16 }, front: { x: 11, y: 16 } },
  mart: { door: { x: 43, y: 26 }, front: { x: 44, y: 26 } },
  smithy: { door: { x: 5, y: 33 }, front: { x: 5, y: 34 } },
  farmcoop: { door: { x: 38, y: 8 }, front: { x: 38, y: 9 } },
  fishing: { door: { x: 7, y: 1 }, front: { x: 8, y: 1 } },
  // 농장 포탈은 2026-12-11 넓히기로 (45, 0)에서 (63, 0)으로, 2026-12-13 동쪽 큰길 끝 (63, 27)로 옮김(도착 칸 (60, 26), maps.ts PLAINS_PORTALS)
  farm: { door: { x: 63, y: 27 }, front: { x: 60, y: 26 } },
  // 번화가로 옮긴 세 곳(downSite.ts)은 아래 BUS_STOP에서 드나든다.
  clinic: downMoved() ? BUS_STOP : { door: { x: 27, y: 5 }, front: { x: 27, y: 6 } },
  casino: downMoved() ? BUS_STOP : { door: { x: 40, y: 38 }, front: { x: 41, y: 38 } },
  labor: { door: { x: 7, y: 1 }, front: { x: 8, y: 1 } },
  // 2026-12-18 증권거래소를 (14, 12)에서 정원 위쪽 (26, 31)로 옮김(maps.ts EXCHANGE)
  exchange: downMoved() ? BUS_STOP : { door: { x: 28, y: 36 }, front: { x: 28, y: 37 } },
};

/**
 * 다른 맵 안에서 드나드는 칸(문 칸)과 그 앞 칸(닿는 칸을 셀 때 시작점). 건물 안은 시작마을로 나가는 문 세 칸의 가운데,
 * 낚시터는 오른쪽 아래 귀퉁이 포탈, 캠프파이어는 아래 오솔길 포탈이다(맵 가장자리).
 */
export const ROOM_DOORS: Record<RoomMap, { door: { x: number; y: number }; front: { x: number; y: number } }> = {
  tower1: { door: { x: 33, y: 23 }, front: { x: 32, y: 23 } },
  mart: { door: { x: 37, y: 24 }, front: { x: 36, y: 24 } },
  smithy: { door: { x: 35, y: 24 }, front: { x: 34, y: 24 } },
  farmcoop: { door: { x: 37, y: 24 }, front: { x: 36, y: 24 } },
  clinic: { door: { x: 35, y: 23 }, front: { x: 34, y: 23 } },
  casino: { door: { x: 39, y: 24 }, front: { x: 38, y: 24 } },
  labor: { door: { x: 37, y: 24 }, front: { x: 36, y: 24 } },
  exchange: { door: { x: 26, y: 35 }, front: { x: 26, y: 34 } },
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
  // 1층은 2026-12-12 안 B2 배치로 다시 골랐다(제가 정한 것: 창가, 카페 가운데, 카페와 로비 사이, 카페 북동 구석, 로비 남쪽, 라운지 남쪽에 하나씩, 서로 5칸 이상).
  // 같은 규칙(문·엘리베이터·주문 칸 3칸 밖, 바리스타 말 걸기 범위 밖, 가구에서 2칸 밖, 통로와 앉으러 가는 칸 밖)이고 네 방향 모두 그림 픽셀로 재어 몸이 가리지 않는다.
  // 로비 북쪽 (31, 15)는 돌린 보기 r1에서 자판기에 82px 가려 (24, 15)로 바꿨다. 주민은 cafe.ts 자리에도 앉는다.
  tower1: [{ x: 13, y: 19 }, { x: 18, y: 23 }, { x: 24, y: 23 }, { x: 24, y: 15 }, { x: 27, y: 30 }, { x: 16, y: 31 }],
  mart: [{ x: 18, y: 20 }, { x: 21, y: 23 }, { x: 19, y: 29 }, { x: 25, y: 17 }, { x: 34, y: 18 }, { x: 29, y: 25 }],
  smithy: [{ x: 25, y: 19 }, { x: 28, y: 24 }, { x: 23, y: 25 }, { x: 30, y: 23 }, { x: 27, y: 30 }, { x: 32, y: 25 }],
  farmcoop: [{ x: 25, y: 19 }, { x: 32, y: 23 }, { x: 27, y: 23 }],
  // 2026-12-25 넓힌 방 셋: 새 가구와 플레이어 블록 칸을 비킨 열린 칸으로 다시 골랐다(제가 정한 것, 문과 직원 말 걸기 범위 밖).
  clinic: [{ x: 19, y: 21 }, { x: 27, y: 18 }, { x: 20, y: 23 }, { x: 28, y: 20 }, { x: 23, y: 31 }, { x: 18, y: 26 }],
  casino: [{ x: 18, y: 20 }, { x: 29, y: 24 }, { x: 19, y: 28 }, { x: 28, y: 26 }, { x: 33, y: 23 }, { x: 25, y: 24 }],
  labor: [{ x: 24, y: 20 }, { x: 29, y: 22 }, { x: 27, y: 27 }, { x: 32, y: 21 }, { x: 24, y: 29 }, { x: 31, y: 26 }],
  exchange: [{ x: 19, y: 17 }, { x: 25, y: 17 }, { x: 20, y: 23 }, { x: 22, y: 28 }, { x: 29, y: 25 }, { x: 30, y: 31 }],
  fishing: [{ x: 39, y: 29 }, { x: 38, y: 22 }, { x: 37, y: 25 }, { x: 39, y: 24 }],
};
/** 캠프파이어 통나무 자리 수(campfire.ts PROP_SEATS.campfire) */
export const CAMP_SEAT_COUNT = 14;

/** 주민이 가는 곳: 마을 자리, 그루터기·통나무 자리, 다른 맵 문, 집(가장자리) */
export type Endpoint =
  | { kind: 'spot'; x: number; y: number; key: string }
  | { kind: 'seat'; seat: number; key: string }
  | { kind: 'door'; place: ResidentPlace; key: string }
  | { kind: 'home'; gate: number; key: string }
  /** 도시 맵의 길 끝, 건물 문(door), 정류장: 그 칸에서 나타나고 그 칸으로 사라진다(cityRoam.ts) */
  | { kind: 'gate'; x: number; y: number; door: boolean; key: string };

/** 이 맵에 없음(다른 맵 안 일정에서) */
export const AWAY: Endpoint = { kind: 'home', gate: -1, key: 'away' };

/** 지금 하는 일: from에서 to로 start(ms)에 떠나 end(ms)까지 머문다. from이 null이면 처음부터 to에 있다. via가 있으면 그 칸들을 차례로 거쳐 간다. */
export interface ResidentLeg {
  start: number;
  end: number;
  from: Endpoint | null;
  to: Endpoint;
  via?: readonly { x: number; y: number }[];
  /** 한 칸 걷는 시간(ms). 없으면 npcWalker STEP_MS */
  stepMs?: number;
  /** 이 때(ms)에 to에 닿도록 떠나는 때를 늦춘다: 길 끝에서 사라지는 때와 다음 맵에 나타나는 때를 맞춘다 */
  arriveAt?: number;
  /** 두 끝이 모두 드나드는 곳이어도 걷는 모습을 보인다 */
  through?: boolean;
  /** 떠나는 때를 늦추는 대신 천천히 걷는다(멈추지 않고 지나가는 맵) */
  stretch?: boolean;
  /** 이 사람이 시작하는 다인 대화(scenes.ts). 턴마다 말하는 사람 tag가 있다 */
  scene?: SceneRun;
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


/** 분 m에 맵 map에 동시에 있을 수 있는 주민 수: 시작마을은 시마다 목표 + 여유(LIVELY 2-1), 다른 맵은 roomResidentCap */
const capAt = (m: number, map = 'plains') =>
  map === 'plains'
    ? NPC_TUNING.villageResidents[hourOfMinute(m)] + NPC_TUNING.villageResidentSlack
    : map === 'city'
      ? NPC_TUNING.cityResidents[hourOfMinute(m)] + NPC_TUNING.cityResidentSlack
      : NPC_TUNING.roomResidentCap;

/** 도시 나들이로 나가는 시작마을의 길 끝(서쪽, 주택가와 닿음): HOME_GATES의 차례 */
const CITY_GATE = 1;
const CITY_EXIT: Endpoint = { kind: 'home', gate: CITY_GATE, key: `home:${CITY_GATE}` };

/** 시(0~23)마다 활동 창 안인 주민 수 */
const ACTIVE_BY_HOUR = Array.from({ length: 24 }, (_, h) =>
  RESIDENTS.filter((r) => r.windows.some(([s, e]) => (s <= h + 0.5 && h + 0.5 < e) || (s <= h + 24.5 && h + 24.5 < e))).length,
);
/** 그 시에 방문을 시작마을로 고를 몫(0~1): 마을 목표 ÷ 활동 중인 주민 수(LIVELY 2-1, 제가 정한 고르는 법) */
const villageShare = (hour: number) => Math.min(1, NPC_TUNING.villageResidents[hour] / Math.max(1, ACTIVE_BY_HOUR[hour]));

/** 그 시에 도시에 나가 있을 몫(0~0.5): 도시 목표 ÷ 활동 중인 주민 수 */
const cityShare = (hour: number) => Math.min(0.5, NPC_TUNING.cityResidents[hour] / Math.max(1, ACTIVE_BY_HOUR[hour]));
/** 나들이는 다른 머무름보다 길다. 시간 몫이 cityShare가 되도록 고르는 확률로 바꾼다. */
function cityOdds(hour: number) {
  const mid = ([lo, hi]: readonly [number, number]) => (lo + hi) / 2;
  const long = mid(NPC_TUNING.residentCityStayMin);
  const short = mid(NPC_TUNING.residentStayMin);
  const share = cityShare(hour);
  return (share * short) / (long - share * (long - short));
}

/** 주민마다 한 칸 걷는 시간(ms, LIVELY 2-3 '주민 300~400ms/칸') */
export function residentStepMs(ord: number) {
  const [lo, hi] = NPC_TUNING.residentStepMs;
  return lo + (hash(ord, 77, 0, 0) % (hi - lo + 1));
}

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
  // 시작마을 장소와 다른 맵 장소로 나눈다. 방문마다 그 시의 마을 몫(villageShare)으로 마을을 고르고, 아니면 다른 맵을 좋아하는 차례 무게로 고른다.
  // 마을 장소는 좋아하는 마을 장소들(바꿔 쓴 뒤 같은 것은 하나로)에 그 주민의 새 구역(town, 2026-12-11 5C)을 더해 고르게 고른다.
  const villageChoices = [...new Set([...choices.map(usable).filter(isVillage), 'town' as const])];
  const rooms = choices.map((c, i) => ({ place: usable(c), weight: weights[i] })).filter((c) => !isVillage(c.place));
  const roomTotal = rooms.reduce((a, c) => a + c.weight, 0);
  for (let t = day * DAY_MIN + s * 60, k = 0; t < end; k++) {
    const h = hash(day, ord, win, k);
    const hourNow = hourOfMinute(t);
    // 도시 나들이: 잇따라 나가지 않고, 지킴이인 시에 걸치지 않고, 창 안에 다녀올 수 있을 때만
    const c = hash(day, ord, win, k + 5000);
    const [clo, chi] = NPC_TUNING.residentCityStayMin;
    const trip = clo + ((c >>> 12) % (chi - clo + 1));
    if (blocks[blocks.length - 1]?.place !== 'city' && c % 1000 < cityOdds(hourNow) * 1000 && t + trip <= end) {
      let kept = false;
      for (let hour = Math.floor(t / 60); hour * 60 < t + trip; hour++) if (keeperOf(hour) === ord) kept = true;
      if (!kept) {
        blocks.push({ start: t, end: t + trip, place: 'city', forced: false, day, win, k });
        t += trip;
        continue;
      }
    }
    let place: ResidentPlace;
    if (!rooms.length || (h >>> 8) % 1000 < (villageShare(hourNow) / (1 - cityShare(hourNow))) * 1000) {
      place = villageChoices.length ? villageChoices[(h >>> 18) % villageChoices.length] : 'plaza';
    } else {
      let roll = (h >>> 18) % roomTotal;
      let i = 0;
      while (roll >= rooms[i].weight) roll -= rooms[i++].weight;
      place = rooms[i].place;
    }
    const [lo, hi] = isVillage(place) ? NPC_TUNING.residentStayMin : NPC_TUNING.residentRoomStayMin;
    let len = lo + (h % (hi - lo + 1));
    if (end - t - len < lo) len = end - t;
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
    if (ahead >= capAt(m, map)) ok = false;
  }
  if (survived.size > 20000) survived.clear();
  survived.set(key, ok);
  return ok;
}

/** 상한까지 반영한 장소(밀리면 집) */
function placeOf(ord: number, block: Block): ResidentPlace | 'home' {
  return survives(ord, block) ? block.place : 'home';
}

/** 머무는 동안 자리를 옮기는 장소: 마을 광장·길, 건물 안과 낚시터. 그루터기·통나무(마을 seat, 캠프파이어)는 옮기지 않는다. */
const hopsHere = (place: ResidentPlace) => place === 'plaza' || place === 'path' || place === 'seat' || place === 'town' || (isRoomMap(place) && place !== 'campfire');

interface Hop {
  start: number;
  end: number;
}
const blockKey = (ord: number, block: Block) => `${ord}:${block.day}:${block.win}:${block.k}`;
const hopPlans = new Map<string, Hop[]>();
/** 머무름(상한 전 계획)을 자리 하나에 서 있는 동안으로 나눈 것(분). 옮기지 않는 장소면 하나다. 마지막 조각도 residentHopMin[0]분 이상이다. */
function hopsOf(ord: number, block: Block): Hop[] {
  const key = blockKey(ord, block);
  const cached = hopPlans.get(key);
  if (cached) return cached;
  const out: Hop[] = [];
  if (!hopsHere(block.place)) out.push({ start: block.start, end: block.end });
  else {
    const [lo, hi] = block.place === 'seat' ? NPC_TUNING.residentSeatHopMin : NPC_TUNING.residentHopMin;
    for (let t = block.start, j = 0; t < block.end; j++) {
      const rest = block.end - t;
      let len = rest <= hi ? rest : lo + (hash(block.day * 4 + block.win, ord, block.k, 3000 + j) % (hi - lo + 1));
      if (rest - len > 0 && rest - len < lo) len = rest - lo;
      out.push({ start: t, end: t + len });
      t += len;
    }
  }
  if (hopPlans.size > 20000) hopPlans.clear();
  hopPlans.set(key, out);
  return out;
}

const hopAt = (hops: readonly Hop[], m: number) => Math.max(0, hops.findIndex((h) => h.start <= m && m < h.end));

/**
 * 마을 머무름 안에서 j번째 조각으로 떠나는 실제 때(ms): 조각 시작 분에서 사람마다 0~40초 늦춘다(첫 조각은 늦추지 않음).
 * 자리 표는 분 단위로 떠나는 1분까지 잡아 두어서(LEAVE_MIN) 늦춰도 다른 주민과 겹치지 않는다. 건물 안은 늦추지 않는다.
 */
function hopStartMs(ord: number, block: Block, hops: readonly Hop[], j: number) {
  if (j <= 0) return msOf(hops[0].start);
  const [lo, hi] = NPC_TUNING.residentHopDelayS;
  return msOf(hops[j].start) + (lo + (hash(block.day * 4 + block.win, ord, block.k, 5000 + j) % (hi - lo + 1))) * 1000;
}

const spots = new Map<string, Endpoint>();
const gateOf = (ord: number): Endpoint => {
  const gate = ord % HOME_GATES.length;
  return { kind: 'home', gate, key: `home:${gate}` };
};

/** 새 구역마다 넓힌 땅 자리 key(TOWN_SPOTS 차례) */
const TOWN_KEYS = new Map<TownZoneId, string[]>();
TOWN_SPOTS.forEach((p, i) => {
  const zone = townZoneOf(p.x, p.y);
  if (zone) TOWN_KEYS.set(zone, [...(TOWN_KEYS.get(zone) ?? []), `town:${i}`]);
});

/** 마을 자리 후보 key 목록(넓힌 땅은 주민 ord의 구역) */
function candidates(place: ResidentPlace, ord: number): string[] {
  if (place === 'seat') return OPEN_SEATS.map((i) => `seat:${i}`);
  if (place === 'town') return TOWN_KEYS.get(RESIDENTS[ord].town) ?? [];
  const list = place === 'path' ? PATH_SPOTS : PLAZA_SPOTS;
  return list.map((_, i) => `${place === 'path' ? 'path' : 'plaza'}:${i}`);
}

function endpointFromKey(key: string): Endpoint {
  const [kind, n] = key.split(':');
  const i = Number(n);
  if (kind === 'seat') return { kind: 'seat', seat: i, key };
  const p = villageSpot(key) ?? PLAZA_SPOTS[0];
  return { kind: 'spot', x: p.x, y: p.y, key };
}

/**
 * 마을 머무름(상한 전 계획)의 j번째 조각 자리. 같은 때 마을에 있기를 바라는 앞 번호 주민 자리는 건너뛰고(떠나는 1분까지),
 * 바로 앞 조각 자리와 다른 자리를 먼저 고른다. 그루터기 자리가 다 차면 광장, 광장이 다 차면 길(길은 반대).
 */
function spotOfHop(ord: number, block: Block, j: number): Endpoint {
  const key = `${blockKey(ord, block)}:${j}`;
  const cached = spots.get(key);
  if (cached) return cached;
  const hop = hopsOf(ord, block)[j];
  const taken = new Set<string>();
  for (let o = 0; o < ord; o++) {
    for (const other of blocksBetween(o, hop.start, hop.end + LEAVE_MIN, isVillage, LEAVE_MIN)) {
      const hops = hopsOf(o, other);
      for (let jj = 0; jj < hops.length; jj++) {
        if (hops[jj].start < hop.end + LEAVE_MIN && hops[jj].end + LEAVE_MIN > hop.start) taken.add(spotOfHop(o, other, jj).key);
      }
    }
  }
  const prev = j > 0 ? spotOfHop(ord, block, j - 1).key : null;
  const h = hash(block.day, ord, block.win * 64 + j, block.k + 1000);
  const order =
    block.place === 'seat'
      ? (['seat', 'plaza', 'path'] as const)
      : block.place === 'path'
        ? (['path', 'plaza'] as const)
        : block.place === 'town'
          ? (['town', 'path', 'plaza'] as const)
          : (['plaza', 'path'] as const);
  // 모여 서기: 다른 주민이 그때 서 있는 무리 자리의 빈 자리를 먼저 본다(그루터기는 빼고).
  // 혼자 서는 사람은 아무도 없는 무리 자리를 먼저 봐서 무리끼리 떨어진다(2026-12-11 PM 결정).
  const busy = (c: string) => (SPOT_CLUSTER.get(c) ?? [c]).some((k) => taken.has(k));
  const someone = [...taken].some((k) => !k.startsWith('seat'));
  const group = someone && block.place !== 'seat' && (h >>> 3) % 100 < NPC_TUNING.residentGroupPct;
  let chosen: string | null = null;
  for (const want of group ? (['with', 'any'] as const) : (['alone', 'any'] as const)) {
    for (const avoidPrev of [true, false]) {
      for (const place of order) {
        // 넓힌 땅 머무름은 같은 구역에서만 무리에 낀다(다른 곳 무리를 찾아 예전 광장으로 가지 않게)
        if (want === 'with' && block.place === 'town' && place !== 'town') continue;
        const list = candidates(place, ord);
        for (let i = 0; i < list.length && !chosen; i++) {
          const c = list[(h + i) % list.length];
          const fits = want === 'any' || (want === 'with' ? !c.startsWith('seat') && busy(c) : !busy(c));
          if (!taken.has(c) && !(avoidPrev && c === prev) && fits) chosen = c;
        }
        if (chosen) break;
      }
      if (chosen) break;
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
const roomVisitorCache = new Map<string, number[]>();
/** 그 맵을 좋아하거나 들르는 주민 차례들(번호 차례). 맵마다 이 수 이상 자리가 있다(ROOM_SPOTS). */
function roomVisitors(place: ResidentPlace): number[] {
  let list = roomVisitorCache.get(place);
  if (!list) {
    list = RESIDENTS.map((r, i) => ([...r.likes, ...(r.errand ? [r.errand] : [])].map(usable).includes(place) ? i : -1)).filter((i) => i >= 0);
    roomVisitorCache.set(place, list);
  }
  return list;
}

/**
 * 다른 맵 머무름(상한 전 계획)의 j번째 조각 자리. 캠프파이어는 통나무 자리이고 옮기지 않는다.
 * 건물 안은 그 맵을 찾는 주민마다 제 자리(ROOM_SPOTS 차례 = 찾는 주민 차례)가 하나씩 있고, 남는 자리와 그 조각 동안 오지 않는 주민의 자리를 함께 쓴다.
 * 같은 때 앞 번호 주민이 쓰는 자리는 건너뛰고 바로 앞 조각 자리와 다른 자리를 먼저 고르며, 갈 곳이 없으면 제 자리에 선다
 * (제 자리는 그 주민이 있는 동안 아무도 쓰지 않아 겹치지 않는다).
 */
function roomSpotOfHop(ord: number, block: Block, j: number): Endpoint {
  const key = `${blockKey(ord, block)}:${j}`;
  const cached = roomSpots.get(key);
  if (cached) return cached;
  const place = block.place;
  const hop = hopsOf(ord, block)[j];
  const taken = new Set<string>();
  for (let o = 0; o < ord; o++) {
    for (const other of blocksBetween(o, hop.start, hop.end, (p) => p === place, 0)) {
      const hops = hopsOf(o, other);
      for (let jj = 0; jj < hops.length; jj++) {
        if (hops[jj].start < hop.end && hops[jj].end > hop.start) taken.add(roomSpotOfHop(o, other, jj).key);
      }
    }
  }
  const prev = j > 0 ? roomSpotOfHop(ord, block, j - 1).key : null;
  const h = hash(block.day, ord, block.win * 64 + j, block.k + 2000);
  let chosen: string | null = null;
  if (place === 'campfire') {
    const seats = Array.from({ length: CAMP_SEAT_COUNT }, (_, i) => `seat:${i}`);
    for (let i = 0; i < seats.length && !chosen; i++) {
      const key = seats[(h + i) % seats.length];
      if (!taken.has(key)) chosen = key;
    }
    chosen ??= seats[h % seats.length];
  } else {
    const count = ROOM_SPOTS[place as Exclude<RoomMap, 'campfire'>]?.length ?? 0;
    const visitors = roomVisitors(place);
    const own = `room:${Math.max(0, visitors.indexOf(ord)) % Math.max(1, count)}`;
    // 이 조각 동안 와 있을 수 있는(상한 전 계획) 다른 주민의 제 자리는 쓰지 않는다.
    const homes = new Set<string>();
    visitors.forEach((o, i) => {
      if (o !== ord && blocksBetween(o, hop.start, hop.end, (p) => p === place, 0).length) homes.add(`room:${i % Math.max(1, count)}`);
    });
    const list = Array.from({ length: count }, (_, i) => `room:${i}`).filter((key) => !homes.has(key));
    // 1층 카페(2026-12-12 안 B2): 창가·라운지 자리(cafe.ts CAFE_RESIDENT_SEATS)도 함께 고른다. 앉은 주민은 한 조각(1분) 동안 앉아 있다.
    if (place === 'tower1') list.unshift(...CAFE_RESIDENT_SEATS.map((i) => `seat:${i}`));
    for (let i = 0; i < list.length && !chosen; i++) {
      const key = list[(h + i) % list.length];
      if (!taken.has(key) && key !== prev) chosen = key;
    }
    chosen ??= own;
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

/** 마을에서 본 머무름 j번째 조각의 끝점: 마을 자리, 다른 맵 문, 집(캠프파이어도 가장자리로 나감) */
function endpointOf(ord: number, block: Block, j: number): Endpoint {
  const place = placeOf(ord, block);
  if (place === 'city') return CITY_EXIT;
  if (place === 'home' || place === 'campfire') return gateOf(ord);
  if (isVillage(place)) return spotOfHop(ord, block, j);
  return { kind: 'door', place, key: `door:${place}` };
}

/** 머무름 마지막 조각의 끝점(다음 머무름으로 떠나는 곳) */
const lastEndpoint = (ord: number, block: Block) => endpointOf(ord, block, villageHops(ord, block).length - 1);

/** 마을에서 본 머무름 조각(마을 머무름만 나누고, 다른 맵·집은 하나) */
const villageHops = (ord: number, block: Block): readonly Hop[] => (isVillage(placeOf(ord, block)) ? hopsOf(ord, block) : [{ start: block.start, end: block.end }]);

/** 거쳐 가는 칸 후보(광장·길·넓힌 땅 자리) */
const VIA_SPOTS = [...PLAZA_SPOTS, ...PATH_SPOTS, ...TOWN_SPOTS];
/** 두 칸 사이 걷는 시간 어림(ms): 광장·길 자리끼리 실제 길 걸음 수는 칸 거리의 0.9배 + 1 정도(게임에서 잰 것), 한 걸음 0.4초 */
export const walkGuess = (a: { x: number; y: number }, b: { x: number; y: number }, step = 400) => (Math.ceil(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 0.9) + 1) * step;
/** 거쳐 가는 걷기 어림 상한(ms). npcWalker는 거쳐 가는 곳이 있는 걸음을 STROLL_WALK_MS까지 걷는다(길이 어림보다 길면 조금 빨리) */
const STROLL_MAX_MS = 70_000;
export const STROLL_WALK_MS = 80_000;
const viaPlans = new Map<string, readonly { x: number; y: number }[]>();
/**
 * 마을 j번째 조각으로 옮길 때 거쳐 가는 칸(7). 광장·길 자리끼리 옮길 때만이고, 조각 시간의 residentWalkShare(어림 최대 70초)를 채울 때까지
 * 지금 칸에서 6~24칸 떨어진 자리를 해시 차례로 고른다(가는 곳까지 어림이 목표의 1.25배를 넘지 않는 것).
 */
function viasOf(ord: number, block: Block, j: number, from: Endpoint, to: Endpoint, durMs: number) {
  const step = residentStepMs(ord);
  if (from.kind !== 'spot' || to.kind !== 'spot') return undefined;
  const key = `${blockKey(ord, block)}:${j}`;
  const cached = viaPlans.get(key);
  if (cached) return cached.length ? cached : undefined;
  const target = Math.min(STROLL_MAX_MS, durMs * NPC_TUNING.residentWalkShare);
  const out: { x: number; y: number }[] = [];
  let cur: { x: number; y: number } = from;
  let walked = 0;
  for (let n = 0; n < NPC_TUNING.residentViaMax; n++) {
    if (walked + walkGuess(cur, to, step) >= target) break;
    const h = hash(block.day * 4 + block.win, ord, block.k * 64 + j, 9000 + n);
    let pick: { x: number; y: number } | null = null;
    for (let i = 0; i < VIA_SPOTS.length && !pick; i++) {
      const v = VIA_SPOTS[(h + i) % VIA_SPOTS.length];
      const d = Math.max(Math.abs(v.x - cur.x), Math.abs(v.y - cur.y));
      if (d < 6 || d > 24 || (v.x === to.x && v.y === to.y)) continue;
      if (walked + walkGuess(cur, v, step) + walkGuess(v, to, step) > Math.min(target * 1.25, STROLL_MAX_MS)) continue;
      pick = v;
    }
    if (!pick) break;
    out.push(pick);
    walked += walkGuess(cur, pick, step);
    cur = pick;
  }
  if (viaPlans.size > 20000) viaPlans.clear();
  viaPlans.set(key, out);
  return out.length ? out : undefined;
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
    const hops = villageHops(ord, block);
    let j = hopAt(hops, m);
    if (j > 0 && ms < hopStartMs(ord, block, hops, j)) j--;
    const to = endpointOf(ord, block, j);
    const from = j > 0 ? endpointOf(ord, block, j - 1) : i > 0 ? lastEndpoint(ord, plan[i - 1]) : gateOf(ord);
    const end = j + 1 < hops.length ? hopStartMs(ord, block, hops, j + 1) : msOf(hops[j].end);
    const start = hopStartMs(ord, block, hops, j);
    const scene = isVillage(placeOf(ord, block)) ? (villageScene(ord, block, j)?.run ?? undefined) : undefined;
    // 도시로 나갈 때는 주택가에 나타나는 때에 길 끝에 닿게 떠나고, 건물 문에서 길 끝까지 걷는 모습도 보인다.
    if (to === CITY_EXIT) return { start, end, from, to, stepMs: residentStepMs(ord), arriveAt: start + CITY_WALK_MIN * MINUTE_MS, through: true };
    if (from === CITY_EXIT && to.kind === 'door') return { start, end, from, to, stepMs: residentStepMs(ord), through: true };
    return { start, end, from, to, via: j > 0 ? viasOf(ord, block, j, from, to, end - start) : undefined, stepMs: residentStepMs(ord), scene };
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
    from: last ? lastEndpoint(ord, last.block) : home,
    to: home,
    stepMs: residentStepMs(ord),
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
  const hops = hopsOf(ord, block);
  const enter = prevSame ? block.start : block.start + ENTER_MIN;
  const exit = nextSame ? block.end : block.end - EXIT_MIN;
  if (m < enter) return { start: msOf(block.start), end: msOf(enter), from: null, to: AWAY };
  if (m < exit) {
    const j = hopAt(hops, m);
    // 들어온 때가 든 조각이 그 맵 첫 걸음이다(문 칸 또는 앞 머무름 자리에서). 그 뒤 조각은 앞 조각 자리에서.
    const first = hops[j].start <= enter;
    const from = !first ? roomSpotOfHop(ord, block, j - 1) : prevSame ? roomSpotOfHop(ord, prev!, hopsOf(ord, prev!).length - 1) : door;
    const start = first ? enter : hops[j].start;
    const end = msOf(Math.min(hops[j].end, exit));
    const scene = first && !prevSame ? roomScene(ord, map, plan, i, msOf(start), end) : undefined;
    return { start: msOf(start), end, from, to: roomSpotOfHop(ord, block, j), stepMs: residentStepMs(ord), scene };
  }
  return { start: msOf(exit), end: msOf(block.end), from: roomSpotOfHop(ord, block, hops.length - 1), to: door, stepMs: residentStepMs(ord) };
}

// ───────── 도시 나들이(cityRoam.ts, 2026-12-26) ─────────

/** 나들이 머무름이 시작되고 주택가에 나타나기까지(분): 그동안 시작마을 서쪽 길 끝까지 걷는다 */
const CITY_WALK_MIN = 1;

interface CityTripPlan {
  tour: CityTour;
  visits: readonly CityVisit[];
}
const cityTrips = new Map<string, CityTripPlan>();
/**
 * 나들이 머무름 하나를 맵마다 걸음 일로 나눈 것. 시작마을 서쪽 길 끝에서 사라진 때에 주택가 동쪽 길 끝에서 나타나고, 맵을 넘을 때마다 같은 때에 이어진다.
 * 가는 곳은 좋아하는 나들이(ResidentSpec city)를 먼저 고르되, 그때 앞 번호 주민이 cityMapCap명 있는 맵은 피한다. 자리도 앞 번호 주민과 겹치지 않게 고른다.
 */
function cityTrip(ord: number, block: Block): CityTripPlan {
  const key = blockKey(ord, block);
  const cached = cityTrips.get(key);
  if (cached) return cached;
  const hash = (n: number) => cityHash(block.start, ord, block.k, n);
  const t0 = msOf(block.start + CITY_WALK_MIN);
  const t1 = msOf(block.end);
  const step = residentStepMs(ord);
  const others: { ord: number; visit: CityVisit }[] = [];
  for (let o = 0; o < ord; o++) {
    for (const b of blocksBetween(o, block.start, block.end, (p) => p === 'city', 0)) {
      if (survives(o, b)) for (const visit of cityTrip(o, b).visits) others.push({ ord: o, visit });
    }
  }
  const likes = RESIDENTS[ord].city;
  const first = hash(0) % 100 < NPC_TUNING.residentCityLikePct ? likes[hash(1) % likes.length] : CITY_TOUR_IDS[hash(1) % CITY_TOUR_IDS.length];
  const turn = hash(2);
  const tours = [first, ...CITY_TOUR_IDS.map((_, i) => CITY_TOUR_IDS[(turn + i) % CITY_TOUR_IDS.length])];
  /** 그 나들이가 가는 맵에 그동안 들르는 앞 번호 주민 수 */
  const crowd = (tour: CityTour) => {
    const maps: readonly CityMap[] = CITY_TOURS[tour];
    const goal = maps[maps.length - 1];
    return new Set(others.filter((v) => v.visit.map === goal).map((v) => v.ord)).size;
  };
  const tour = tours.find((id) => crowd(id) < NPC_TUNING.cityMapCap) ?? first;
  const visits = tourSpans(tour, t0, t1, step, hash(3)).map(({ map, from, to, start, end }, i): CityVisit => {
    const near = others.filter((v) => v.visit.map === map).flatMap((v) => v.visit.legs);
    const free = (spot: string, s: number, e: number) => spot.startsWith('door') || !near.some((leg) => leg.to.key === spot && leg.start < e && leg.end > s);
    return { map, start, end, legs: cityVisit({ map, from, to, t0: start, t1: end, step, hash: (n) => hash(100 + i * 20 + n), free }) };
  });
  const plan = { tour, visits };
  if (cityTrips.size > 4000) cityTrips.clear();
  cityTrips.set(key, plan);
  return plan;
}

/** 주민 id의 지금(ms) 도시 맵 map 안 일. 그 맵에 없으면 to가 '없음'이다. */
export function residentCityLeg(id: string, map: CityMap, ms: number): ResidentLeg | null {
  const ord = ORD.get(id as ResidentSpec['id']);
  if (ord === undefined) return null;
  const m = kstMinute(ms);
  const block = blockAt(ord, m);
  if (!block) return { start: msOf(m), end: msOf(m + 1), from: null, to: AWAY };
  let start = msOf(block.start);
  if (placeOf(ord, block) === 'city') {
    for (const visit of cityTrip(ord, block).visits) {
      if (visit.map !== map) continue;
      if (ms < visit.start) return { start, end: visit.start, from: null, to: AWAY };
      if (ms < visit.end) return visit.legs.find((leg) => ms < leg.end)!;
      start = visit.end;
    }
  }
  return { start, end: msOf(block.end), from: null, to: AWAY };
}

/** [s, e) ms에 맵 map에서 주민이 쓰는 자리들(행인이 피한다) */
export function cityStops(map: CityMap, s: number, e: number): { key: string; start: number; end: number }[] {
  const out: { key: string; start: number; end: number }[] = [];
  for (let o = 0; o < RESIDENTS.length; o++) {
    for (const block of blocksBetween(o, kstMinute(s), kstMinute(e) + 1, (p) => p === 'city', 0)) {
      if (!survives(o, block)) continue;
      for (const visit of cityTrip(o, block).visits) {
        if (visit.map !== map || visit.end <= s || visit.start >= e) continue;
        for (const leg of visit.legs) out.push({ key: leg.to.key, start: leg.start, end: leg.end });
      }
    }
  }
  return out;
}

// ───────── 다인 대화(scenes.ts, LIVELY 2-3·4절) ─────────

/** 주민이 그 맵에 들어가면 그 맵 직업 NPC와 하는 고정 장면(LIVELY 4-1) */
const ROOM_PERSON_SCENES: Partial<Record<RoomMap, Partial<Record<ResidentSpec['id'], string>>>> = {
  tower1: { resident_05: 'S02' },
  farmcoop: { resident_03: 'S04' },
  smithy: { resident_07: 'S09', resident_12: 'S15' },
  labor: { resident_07: 'S18' },
};
/** 걸어 들어와 자리에 닿기까지 기다리는 시간(ms, 방은 좁아서 몇 걸음, 제가 정한 것) */
const ROOM_SCENE_AFTER_MS = 10_000;
/** 같은 짝은 이 분 칸마다 한 번 */
const SCENE_BUCKET_MIN = NPC_TUNING.sceneRepeatMin;
/** 조각에서 걷고 난 뒤로 보는 몫(걷는 몫 residentWalkShare에 여유를 더함, 제가 정한 것) */
const SCENE_AFTER_SHARE = NPC_TUNING.residentWalkShare + 0.05;
/** 다음 조각으로 떠나기 이만큼 앞에 끝낸다(ms) */
const SCENE_END_SPARE_MS = 1500;

/** KST 달(1~12) */
const monthOfMs = (ms: number) => new Date(ms + KST_OFFSET_MS).getUTCMonth() + 1;

/**
 * 다른 맵 머무름 첫 조각에서 그 맵 직업 NPC와 하는 고정 장면. 같은 맵에 10분 안에 왔다 간 적이 있으면 하지 않는다.
 * 같은 사람이 다른 장면과 겹치면 npcWalker가 먼저 시작한 장면만 보인다.
 */
function roomScene(ord: number, map: RoomMap, plan: readonly Block[], i: number, startMs: number, endMs: number): SceneRun | undefined {
  const id = ROOM_PERSON_SCENES[map]?.[RESIDENTS[ord].id];
  if (!id) return undefined;
  for (let p = i - 1; p >= 0 && plan[p].end > plan[i].start - SCENE_BUCKET_MIN; p--) if (placeOf(ord, plan[p]) === map) return undefined;
  const at = startMs + ROOM_SCENE_AFTER_MS;
  if (at + sceneLength(sceneLines(id)) > endMs - SCENE_END_SPARE_MS) return undefined;
  return sceneRun(id, at, personCast(id));
}

/** 마을 조각 하나의 ms 범위 */
function hopMs(ord: number, block: Block, j: number) {
  const hops = hopsOf(ord, block);
  const start = hopStartMs(ord, block, hops, j);
  const end = j + 1 < hops.length ? hopStartMs(ord, block, hops, j + 1) : msOf(hops[j].end);
  return { start, end };
}

const villageScenes = new Map<string, { run: SceneRun; mate: number } | null>();
/**
 * 마을 j번째 조각에서 3칸 안에 선 앞 차례 주민과 하는 일반형 장면(G02 광장, G07 눈, G08 밤, G09 겨울).
 * 둘 다 걷는 몫이 끝난 뒤에 시작해 먼저 떠나는 사람보다 1.5초 앞에 끝난다. 같은 짝은 10분 칸마다 한 번(제가 정한 것).
 * 고정 인물 장면 S08·S10·S12·S16·S19는 쉬기·같이 걷기 일정이 아직 없어서 쓰지 않는다(LIVELY 4-1 끝 규칙).
 */
function villageScene(ord: number, block: Block, j: number): { run: SceneRun; mate: number } | null {
  const key = `${blockKey(ord, block)}:${j}`;
  const cached = villageScenes.get(key);
  if (cached !== undefined) return cached;
  let out: { run: SceneRun; mate: number } | null = null;
  const me = spotOfHop(ord, block, j);
  const hop = hopsOf(ord, block)[j];
  if (me.kind === 'spot') {
    const mine = hopMs(ord, block, j);
    const bucket = Math.floor(hop.start / SCENE_BUCKET_MIN);
    for (let o = 0; o < ord && !out; o++) {
      for (const other of blocksBetween(o, hop.start, hop.end, isVillage, 0)) {
        if (out) break;
        if (!isVillage(placeOf(o, other))) continue;
        const ohops = hopsOf(o, other);
        for (let jj = 0; jj < ohops.length && !out; jj++) {
          if (!(ohops[jj].start < hop.end && ohops[jj].end > hop.start)) continue;
          const them = spotOfHop(o, other, jj);
          if (them.kind !== 'spot' || Math.max(Math.abs(them.x - me.x), Math.abs(them.y - me.y)) > 3) continue;
          const theirs = hopMs(o, other, jj);
          const from = Math.max(mine.start + (mine.end - mine.start) * SCENE_AFTER_SHARE, theirs.start + (theirs.end - theirs.start) * SCENE_AFTER_SHARE);
          const until = Math.min(mine.end, theirs.end) - SCENE_END_SPARE_MS;
          const options = outdoorGeneralScenes(hourOfMinute(hop.start), monthOfMs(mine.start), SNOW, me.key.startsWith('plaza') && them.key.startsWith('plaza'));
          if (!options.length) continue;
          const id = options[hash(hop.start, ord, o, 9000) % options.length];
          const at = Math.round(until - sceneLength(sceneLines(id)));
          if (at < from) continue;
          // 같은 10분 칸에 이 짝이 앞 조각에서 이미 이야기했으면 건너뛴다
          let said = false;
          for (const prev of blocksBetween(ord, bucket * SCENE_BUCKET_MIN, hop.start, isVillage, 0)) {
            if (!isVillage(placeOf(ord, prev))) continue;
            const phops = hopsOf(ord, prev);
            for (let pj = 0; pj < phops.length && !said; pj++) {
              if (phops[pj].start < bucket * SCENE_BUCKET_MIN || phops[pj].start >= hop.start) continue;
              if (villageScene(ord, prev, pj)?.mate === o) said = true;
            }
          }
          if (said) continue;
          out = { run: sceneRun(id, at, { A: `res:${RESIDENTS[ord].id}`, B: `res:${RESIDENTS[o].id}` }), mate: o };
        }
      }
    }
  }
  if (villageScenes.size > 20000) villageScenes.clear();
  villageScenes.set(key, out);
  return out;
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
      out.push({ ord: o, key: endpointOf(o, now, hopAt(hopsOf(o, now), m)).key });
      continue;
    }
    const prev = blockAt(o, m - LEAVE_MIN);
    if (prev && isVillage(placeOf(o, prev))) out.push({ ord: o, key: null });
  }
  return out;
}

export const scheduleLimits = { capAt, ENTER_MIN, EXIT_MIN, villageShare, ACTIVE_BY_HOUR };
