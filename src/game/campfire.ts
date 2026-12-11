import Phaser from 'phaser';
import { spriteUrl, type SpriteName } from '../art/sprites';
import { gridToWorld } from '../iso';
import type { GlowLook } from '../art/glow';
import type { Building } from './map';
import type { Tile } from './world';
import { TOWN_BENCHES, TOWN_STOOLS } from './townPlan';
import { XMAS } from './xmasFlag';

/**
 * 캠프파이어(2026-11-28, 사용자 결정 "캠프파이어존은 중앙에 자그만하게"(2×2칸 안), 캠프파이어 맵 "산속 캠핑에서 모닥불과 함께
 * 빛나는 하늘의 별을 바라보는" 컨셉, 들어가는 길 "광장 옆 산길 입구 (추천)"). 값은 모두 디자인 세션 14의
 * art-source/campfire/final/campfire.json(chosen, campfireSmall.b)과 camp-map.json 그대로다. 장작 규칙은 기획 4 life-1127.md 4-1.
 * 2026-11-28 2판(사용자 의견 다섯: 산 배경, 확인 창 문구, 더 큰 불, 통나무 배치, 산길 입구)과 넓힌 맵(사용자 "산의 공간이 너무 좁다. 더 넓게"),
 * 길 안내 이름표 뺌(사용자 "모험하기, 농장가는 길 과같은 표지판은 이제 없앤다")을 넣었다: campfire.json v2·nosign, camp-map.json v2·wide.
 */

// ───────── 시작마을 2×2칸 캠프파이어 ─────────

/**
 * 화덕·통나무 셋·그루터기 둘·장작더미(2판 v2.logs)와 서쪽 숲 산길 아치·덤불·바위(2026-12-04 디자인 세션 14 6판 center4.always.trail).
 * 건물처럼 바닥 아래 꼭짓점에 맞춰 놓고 칸을 막는다. 크리스마스 동안은 화덕·통나무·장작더미를 빼고 트리를 둔다(xmas.ts XMAS_REMOVED).
 */
export const VILLAGE_CAMP_PROPS: Building[] = [
  { sprite: 'campfire/pit2', x: 23, y: 23, w: 2, d: 2 },
  { sprite: 'campfire/vlog-ne', x: 23, y: 22, w: 2, d: 1 },
  { sprite: 'campfire/vlog-nw', x: 22, y: 23, w: 1, d: 2 },
  { sprite: 'campfire/vstump', x: 25, y: 23, w: 1, d: 1 },
  { sprite: 'campfire/vstump', x: 25, y: 24, w: 1, d: 1 },
  { sprite: 'campfire/vlog-sw', x: 23, y: 25, w: 2, d: 1 },
  { sprite: 'campfire/woodpile', x: 26, y: 22, w: 1, d: 1 },
  // 산길 입구: 마을 서쪽 끝 숲(아이티공간과 상점 사이, 맵 가장자리). 옛 자리 (17, 20)에서 옮김(사용자 "캠핑장으로 가는길을 다른곳으로 옮긴다").
  { sprite: 'camp/arch-y', x: 0, y: 24, w: 1, d: 2 },
  { sprite: 'camp/bush-a', x: 1, y: 23, w: 1, d: 1 },
  { sprite: 'camp/bush-b', x: 2, y: 26, w: 1, d: 1 },
  { sprite: 'camp/rock-m', x: 3, y: 23, w: 1, d: 1 },
  { sprite: 'camp/rock-s', x: 5, y: 26, w: 1, d: 1 },
  { sprite: 'camp/bush-b', x: 6, y: 23, w: 1, d: 1 },
  { sprite: 'camp/bush-a', x: 9, y: 25, w: 1, d: 1 },
  { sprite: 'camp/rock-s', x: 1, y: 26, w: 1, d: 1 },
];

/** 산길 숲 어귀 나무 넷(6판 trail.trees). 마을 나무(village.ts FIXED_TREES)에 더한다. 플레이어 전나무 블록 (3, 22)은 (2, 22)·(4, 22) 사이에 그대로 남는다. */
export const TRAIL_TREES: { sprite: SpriteName; x: number; y: number }[] = [
  { sprite: 'pinetree', x: 0, y: 22 },
  { sprite: 'firtree', x: 2, y: 22 },
  { sprite: 'pinetree', x: 0, y: 29 },
  { sprite: 'firtree', x: 4, y: 22 },
];

/**
 * 광장 등 둘(6판 always.lamps): 서쪽·북쪽 길 어귀 옆. 건물처럼 놓고 FIXED_LIGHTS 'work-lantern' 빛을 쓴다.
 * 8판에서는 크리스마스 동안 북쪽 (24, 16)을 뺐으나(트리에 가림), 10판 트리 자리는 둘 다 가리지 않아 늘 둘이다(json always.lamps.xmasAt).
 */
export const PLAZA_LAMPS: Building[] = [
  { sprite: 'work-lantern', x: 16, y: 24, w: 1, d: 1 },
  { sprite: 'work-lantern', x: 24, y: 16, w: 1, d: 1 },
];

/**
 * 우편함(디자인 세션 14 xmas/mailbox, 32 × 46, 1×1 소품): 아이티공간 정문 앞 칸 (11, 16) 바로 옆 보도 (11, 15)(2026-12-04 사용자 "우체통 위치를 아이티공간 빌딩 출입구 옆으로 옮긴다", 디자인 8판).
 * 앞 칸은 (12, 15)(+y 칸은 정문 앞 칸이라 건물에 들어갈 때 창이 뜨지 않게, 디자인이 정함). 우편함 칸과 앞 칸은 블록 못 놓는 칸이다. 크리스마스와 상관없이 늘 둔다.
 * 그 칸에 서거나 그림을 누르면 우편함 창. 옛 자리 (31, 21)은 광장 안이라 블록 금지 칸 그대로.
 */
export const VILLAGE_MAILBOX = { sprite: 'xmas/mailbox' as SpriteName, x: 11, y: 15, w: 32, h: 46, front: { x: 12, y: 15 } };

/**
 * 시작마을 바닥 한 장(2026-12-04 디자인 세션 14 5·6판 들판 바닥, 1472 × 824 webp, paintGround와 같은 크기·자리).
 * 들풀 잔디, 마을 길·넓은 광장은 같은 밝은 모래빛 흙, 산길은 숲 흙빛, 상점 문 앞 매트까지 들어 있다. 크리스마스 동안은 서리·눈 더미·트리 밑 눈 둔덕이 있는 판.
 */
export const VILLAGE_FIELD = (XMAS ? 'village/ground-field-snow' : 'village/ground-field') as SpriteName;

/**
 * 산길 흙길 18칸(6판 trail.dirt): 아치 앞에서 성 둘레 길 서쪽 (14, 23)까지. 바닥 그림(VILLAGE_FIELD)에 이미 칠해져 있고, 지도 길 칸(floorTiles)도 그림과 같게 둔다.
 */
export const TRAIL_DIRT: readonly Tile[] = (
  [
    [1, 24], [1, 25], [2, 24], [2, 25], [3, 24], [3, 25], [4, 25], [5, 25], [6, 25],
    [7, 24], [7, 25], [8, 24], [9, 24], [10, 24], [11, 24], [11, 23], [12, 23], [13, 23],
  ] as const
).map(([x, y]) => ({ x, y }));
export const TRAIL_TILES = [14, 16, 11, 15];

/**
 * 블록 못 놓는 칸(사용자 "캠프파이어 광장 원 안에는 블록을 못 놓게"): 2026-12-04 넓은 중앙 광장(디자인 세션 14 4~6판 안 1 넓게 퍼진 광장,
 * 성 둘레 길 안쪽 (16~31, 16~31)의 둥근 네모) 242칸과 아이티공간 정문 옆 우편함 칸·앞 칸 (11, 15)·(12, 15)(8판) = 244칸. 일어나는 칸 (19, 24)와 트리·통나무·광장 등이 모두 들어 있다.
 * 크리스마스를 켜고 끄는 것과 상관없이 늘 이 칸이다. 서버 SQL plains_reserved(20261204600000_plains_reserved_mailbox.sql)와 같아야 한다.
 */
const RESERVED_ROWS: readonly (readonly [number, number, number])[] = [
  // [y, x 처음, x 끝]
  [16, 17, 30],
  [17, 17, 30],
  [18, 16, 30],
  [19, 16, 30],
  [20, 16, 31],
  [21, 16, 31],
  [22, 16, 31],
  [23, 16, 31],
  [24, 16, 31],
  [25, 16, 31],
  [26, 16, 31],
  [27, 16, 31],
  [28, 16, 31],
  [29, 16, 31],
  [30, 17, 30],
  [31, 19, 28],
];
export const CAMP_RESERVED: Tile[] = [
  ...RESERVED_ROWS.flatMap(([y, x0, x1]) => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }))),
  { x: 11, y: 15 },
  { x: 12, y: 15 },
];

/** 노란 이름표: '캠프파이어'는 화덕 가운데 땅 점에서 74px 위. 길 안내 이름표('산길 ↖')는 2026-11-28 뺐다(campfire.json nosign). */
export const VILLAGE_CAMP_SIGNS = [{ text: '캠프파이어', gx: 24, gy: 24, lift: 74 }];

// ───────── 불꽃 ─────────

/** 불꽃 그림 한 벌: 프레임 크기, 기준점(그림 안 px), 프레임 수. FLAME_MS마다 다음 장이다. */
export interface FlameArt {
  sprite: SpriteName;
  w: number;
  h: number;
  ax: number;
  ay: number;
  frames: number;
}

/** 불꽃·불티 한 장 시간(2판 90ms, 1판 120ms) */
export const FLAME_MS = 90;
/** 마을 2×2칸 불(2판: 크기 그대로 36 × 42 여덟 장) */
export const FLAME2: FlameArt = { sprite: 'campfire/flame2', w: 36, h: 42, ax: 18, ay: 40, frames: 8 };
/** 캠프파이어 맵 큰 불(2판 camp-map.json v2.fire.flame), 장작을 넣으면 1.6초 큰 불(v2.fire.flare) */
export const BLAZE: FlameArt = { sprite: 'campfire/blaze', w: 72, h: 84, ax: 36, ay: 80, frames: 8 };
export const BLAZE_FLARE: FlameArt = { sprite: 'campfire/blaze-flare', w: 92, h: 107, ax: 46, ay: 101, frames: 8 };
/** 큰 불 위로 늘 오르는 불티(v2.fire.embers): 불꽃과 같은 타이머로 넘긴다. */
export const EMBERS: FlameArt = { sprite: 'campfire/embers', w: 64, h: 110, ax: 32, ay: 102, frames: 8 };
/** 장작을 넣을 때 한 번 튀는 불티(1판 그대로, 80ms) */
export const SPARKS: FlameArt = { sprite: 'camp/sparks', w: 80, h: 80, ax: 40, ay: 70, frames: 6 };

/** 불이 서는 땅 점(칸 좌표)과 그 점에서 그림 기준점까지 올림(px). 캠프파이어 맵 불티는 같은 땅 점에서 embersLift 위 */
export const VILLAGE_FIRE = { gx: 24, gy: 24, lift: 3, art: FLAME2 };
export const CAMP_FIRE = { gx: 23.5, gy: 23.5, lift: 3, art: BLAZE, embers: EMBERS, embersLift: 8 };

// ───────── 소품 자리에 앉기(통나무·캠핑 의자) ─────────

/** 블록이 아닌 맵 소품의 앉는 자리 하나. dx·dy는 그 소품 바닥 가운데에서 화면 px, z는 앉는 면 높이(USE_SEATS와 같은 꼴) */
export interface PropSeat {
  x: number;
  y: number;
  /** 소품 바닥 가운데 칸 좌표 */
  cx: number;
  cy: number;
  dx: number;
  dy: number;
  z: number;
  face: 'SE' | 'SW' | 'NW' | 'NE';
  /** 앞뒤가 있는 소품(벤치)이라 화면을 돌리면 보는 쪽도 같이 돈다. 없으면 face는 화면 방향 그대로(둥근 그루터기·통나무) */
  turns?: boolean;
}

const SEAT_FACES = ['SE', 'SW', 'NW', 'NE'] as const;
/** 지금 보기 방향(viewTurn)에서 앉은 사람이 보는 화면 쪽. 기본 방향의 남동(+x)은 한 번 돌릴 때마다 남서·북서·북동이 된다 */
export function seatFace(seat: PropSeat, turn: number): PropSeat['face'] {
  if (!seat.turns || !turn) return seat.face;
  return SEAT_FACES[(SEAT_FACES.indexOf(seat.face) + turn) % 4];
}

/** 소품 하나의 자리들(소품 왼쪽 위 칸 x·y, 넓이 w·d, 자리마다 그 소품 안 칸 [i, j]) */
function seatsOf(x: number, y: number, w: number, d: number, list: [number, number, number, number, number, PropSeat['face']][]): PropSeat[] {
  return list.map(([i, j, dx, dy, z, face]) => ({ x: x + i, y: y + j, cx: x + w / 2, cy: y + d / 2, dx, dy, z, face }));
}

/**
 * 맵마다 소품 앉는 자리(2판 v2.logs·v2.campLogs, 통나무 축 위 점). 시작마을은 통나무 셋 6자리(앉는 높이 7.6)와 그루터기 둘(9),
 * 캠프파이어 맵은 통나무 넷 10자리(8.2)·그루터기 둘(9)과 캠핑 의자 2자리(10)다.
 */
/**
 * 크리스마스 동안 시작마을 트리 둘레 통나무 7자리(2026-12-05, 디자인 세션 14 10판 안 A center4.xmas.logs): 트리 가운데 (23, 22)에서 반지름 약 4.5칸 앞쪽 반원 고리
 * (7판에서 넓힌 고리를 트리와 함께 옮김).
 * 그루터기 (19, 25)·(26, 25)·(26, 18)(앉는 높이 9), 2칸 통나무 (22~23, 26)·(27, 22~23)(7.6). 모두 트리를 본다. 모두 블록 금지 칸 안. 소품은 xmas.ts XMAS_PLAZA.
 */
export const XMAS_PLAINS_SEATS: PropSeat[] = [
  ...seatsOf(19, 25, 1, 1, [[0, 0, 0, 0, 9, 'SE']]),
  ...seatsOf(22, 26, 2, 1, [[0, 0, -6.1, -4.6, 7.6, 'NE'], [1, 0, 6.2, 4.6, 7.6, 'NE']]),
  ...seatsOf(26, 25, 1, 1, [[0, 0, 0, 0, 9, 'NW']]),
  ...seatsOf(27, 22, 1, 2, [[0, 0, 9.1, -3.3, 7.6, 'NW'], [0, 1, -8.7, 3.5, 7.6, 'NW']]),
  ...seatsOf(26, 18, 1, 1, [[0, 0, 0, 0, 9, 'SW']]),
];

/**
 * 넓힌 땅 벤치(townPlan.ts TOWN_BENCHES, villa/bench-out 한 칸 한 사람) 자리(2026-12-11, 제가 정한 것). 앉는 높이는 그림에서 잰 앉는 판 높이,
 * 모두 기본 방향에서 남동쪽을 보고 화면을 돌리면 같이 돈다(turns). 시작마을 자리 목록 뒤에 붙어서 예전 자리 차례(주민 일정 seat:i)는 그대로다.
 */
const BENCH_Z = 8;
export const TOWN_BENCH_SEATS: PropSeat[] = TOWN_BENCHES.flatMap(({ x, y }) => seatsOf(x, y, 1, 1, [[0, 0, 0, 0, BENCH_Z, 'SE']]).map((seat) => ({ ...seat, turns: true })));
/** 넓힌 땅 그루터기(townPlan.ts TOWN_STOOLS) 자리: 마을 가운데 그루터기와 같은 앉는 높이 9, 둥글어서 화면 방향 그대로 남동쪽(공원 모닥불 쪽, 제가 정한 것). 벤치 자리 뒤에 붙는다 */
export const TOWN_STOOL_SEATS: PropSeat[] = TOWN_STOOLS.flatMap(({ x, y }) => seatsOf(x, y, 1, 1, [[0, 0, 0, 0, 9, 'SE']]));

export const PROP_SEATS: Partial<Record<string, PropSeat[]>> = {
  plains: XMAS ? [...XMAS_PLAINS_SEATS, ...TOWN_BENCH_SEATS, ...TOWN_STOOL_SEATS] : [
    ...seatsOf(23, 22, 2, 1, [
      [0, 0, -8.8, -3.4, 7.6, 'SW'],
      [1, 0, 9.1, 3.3, 7.6, 'SW'],
    ]),
    ...seatsOf(22, 23, 1, 2, [
      [0, 0, 9.1, -3.3, 7.6, 'SE'],
      [0, 1, -8.7, 3.5, 7.6, 'SE'],
    ]),
    ...seatsOf(25, 23, 1, 1, [[0, 0, 0, 0, 9, 'NW']]),
    ...seatsOf(25, 24, 1, 1, [[0, 0, 0, 0, 9, 'NW']]),
    ...seatsOf(23, 25, 2, 1, [
      [0, 0, -6.1, -4.6, 7.6, 'NE'],
      [1, 0, 6.2, 4.6, 7.6, 'NE'],
    ]),
    ...TOWN_BENCH_SEATS,
    ...TOWN_STOOL_SEATS,
  ],
  campfire: [
    // camp/log-a (21~23, 20)
    ...seatsOf(21, 20, 3, 1, [
      [0, 0, -18, -6.7, 8.2, 'SW'],
      [1, 0, -0.1, 0.1, 8.2, 'SW'],
      [2, 0, 17.8, 6.8, 8.2, 'SW'],
    ]),
    // camp/log-b (19~20, 22~23) 대각선
    ...seatsOf(19, 22, 2, 2, [
      [0, 1, -16, 0, 8.2, 'SE'],
      [1, 0, 16, 0, 8.2, 'SE'],
    ]),
    // camp/log-c (26, 22~24)
    ...seatsOf(26, 22, 1, 3, [
      [0, 0, 14.2, -8.7, 8.2, 'NW'],
      [0, 1, 0, 0, 8.2, 'NW'],
      [0, 2, -14.2, 8.7, 8.2, 'NW'],
    ]),
    // camp/log-d (22~23, 26)
    ...seatsOf(22, 26, 2, 1, [
      [0, 0, -6.6, -4.5, 8.2, 'NE'],
      [1, 0, 5.9, 4.7, 8.2, 'NE'],
    ]),
    // 그루터기 둘
    ...seatsOf(24, 27, 1, 1, [[0, 0, 0, 0, 9, 'NE']]),
    ...seatsOf(19, 25, 1, 1, [[0, 0, 0, 0, 9, 'SE']]),
    // 캠핑 의자 둘
    ...seatsOf(26, 20, 1, 1, [[0, 0, 0, 0, 10, 'SW']]),
    ...seatsOf(20, 26, 1, 1, [[0, 0, 0, 0, 10, 'SE']]),
  ],
};

/** 그 맵 그 칸의 소품 앉는 자리 */
export function propSeatAt(map: string, x: number, y: number) {
  return PROP_SEATS[map]?.find((seat) => seat.x === x && seat.y === y);
}

// ───────── 캠프파이어 맵 ─────────

/**
 * 바닥 25×25칸(넓힌 맵 camp-map.json wide.area, 2판 17×17 [15, 15, 31, 31]). 불은 그대로 (23.5, 23.5)이고 뒤로 2칸, 옆·앞으로 6칸 넓혔다.
 * 바닥 그림 왼쪽 위 = (gridToWorld(13, 38).x, gridToWorld(13, 13).y)
 */
export const CAMP_AREA = [13, 13, 37, 37] as const;
export const CAMP_FLOOR = 'camp/floor' as const;
/** 들어오면 서는 칸이자 일어나는 칸 */
export const CAMP_ARRIVE = { x: 23, y: 28 };
/** 숲길 끝 아치 앞 두 칸(숨은 포탈) → 마을 */
export const CAMP_EXIT = [
  { x: 22, y: 36 },
  { x: 23, y: 36 },
];
/** 늘 밤: 바닥·소품·나무·사람에 곱하는 색(옥상 floorTint와 같은 길). 불꽃·빛·하늘 층은 곱하지 않는다. */
export const CAMP_NIGHT_TINT = 0x8a92b4;
/** 카메라가 캐릭터보다 이만큼 위를 본다(하늘을 넓게, 2판부터 데스크톱도 100). 폭 620px 이하는 휴대폰 값 */
export const CAMP_CAMERA_LIFT = { desktop: 100, mobile: 100 };

type Prop = Building;
const prop = (sprite: SpriteName, x: number, y: number, w = 1, d = 1): Prop => ({ sprite, x, y, w, d });

/**
 * 맵 소품(건물처럼 놓고 칸을 막음). 석쇠는 굽기(요리 묶음)가 들어오기 전까지 꾸밈이다.
 * 화덕·통나무·그루터기·의자·장작더미·석쇠는 2판(v2.campLogs), 텐트 넷과 랜턴·아치·바위·덤불·어린 전나무는 넓힌 맵(wide.tents·wide.props) 그대로다.
 */
export const CAMP_PROPS: Prop[] = [
  prop('campfire/pit', 22, 22, 3, 3),
  prop('camp/log-a', 21, 20, 3, 1),
  prop('camp/log-b', 19, 22, 2, 2),
  prop('camp/log-c', 26, 22, 1, 3),
  prop('camp/log-d', 22, 26, 2, 1),
  prop('camp/stump', 24, 27),
  prop('camp/stump', 19, 25),
  prop('camp/chair', 26, 20),
  prop('camp/chair-x', 20, 26),
  prop('camp/tent-a', 16, 19, 3, 3),
  prop('camp/tent-b', 19, 16, 3, 3),
  prop('camp/tent-a', 14, 30, 3, 3),
  prop('camp/tent-b', 30, 14, 3, 3),
  prop('camp/lantern', 19, 19),
  prop('camp/lantern', 24, 32),
  prop('camp/lantern', 18, 32),
  prop('camp/lantern', 33, 18),
  prop('campfire/woodpile', 28, 20),
  prop('campfire/woodpile', 28, 21),
  prop('camp/grill', 28, 23, 2, 1),
  prop('camp/arch-x', 22, 37, 2, 1),
  prop('camp/rock-m', 21, 35),
  prop('camp/lantern', 24, 35),
  prop('camp/rock-s', 21, 33),
  prop('camp/bush-b', 25, 37),
  prop('camp/bush-a', 20, 37),
  prop('camp/rock-m', 33, 25),
  prop('camp/rock-s', 33, 22),
  prop('camp/bush-b', 31, 31),
  prop('camp/bush-a', 14, 25),
  prop('camp/rock-s', 13, 16),
  prop('camp/rock-m', 14, 14),
  prop('camp/bush-b', 16, 13),
  prop('camp/rock-m', 26, 14),
  prop('camp/rock-s', 27, 33),
  prop('camp/bush-b', 35, 28),
  prop('camp/rock-m', 16, 36),
  prop('camp/bush-a', 29, 34),
  prop('camp/rock-s', 35, 32),
  prop('camp/bush-a', 33, 29),
  prop('camp/rock-s', 18, 28),
  prop('camp/fir-m', 15, 14),
  prop('camp/fir-s', 14, 15),
  prop('camp/fir-m', 13, 22),
  prop('camp/fir-s', 13, 28),
  prop('camp/fir-m', 22, 13),
  prop('camp/fir-s', 28, 13),
  prop('camp/fir-m', 15, 36),
  prop('camp/fir-m', 19, 36),
  prop('camp/fir-s', 18, 35),
  prop('camp/fir-s', 18, 37),
  prop('camp/fir-m', 26, 35),
  prop('camp/fir-s', 27, 36),
  prop('camp/fir-m', 36, 34),
  prop('camp/fir-m', 34, 37),
  prop('camp/fir-s', 35, 36),
  prop('camp/fir-s', 37, 32),
  prop('camp/fir-m', 35, 24),
  prop('camp/fir-s', 36, 25),
  prop('camp/fir-m', 34, 20),
  prop('camp/fir-s', 35, 19),
  prop('camp/fir-m', 37, 17),
];

/** 큰 나무 11그루(wide.trees): 뒤 두 변에 띄엄띄엄, 왼쪽·오른쪽·앞 꼭짓점에 전나무 무리. 마을 나무처럼 발끝이 칸 가운데다. */
export const CAMP_TREES: { sprite: SpriteName; x: number; y: number }[] = [
  { sprite: 'pinetree', x: 13, y: 19 },
  { sprite: 'firtree', x: 13, y: 25 },
  { sprite: 'pinetree', x: 13, y: 31 },
  { sprite: 'pinetree', x: 13, y: 35 },
  { sprite: 'pinetree', x: 19, y: 13 },
  { sprite: 'firtree', x: 25, y: 13 },
  { sprite: 'pinetree', x: 31, y: 13 },
  { sprite: 'pinetree', x: 35, y: 13 },
  { sprite: 'firtree', x: 14, y: 37 },
  { sprite: 'firtree', x: 37, y: 14 },
  { sprite: 'firtree', x: 37, y: 37 },
];

/** 큰 불 빛(2판 v2.fire.light: 1판 124·40·22·0.18보다 크고 더 깜빡임) */
const BONFIRE: GlowLook = { color: 0xff8a3a, pool: 150, halo: 50, head: 32, flicker: 0.28, fire: true };
const CAMP_LANTERN: GlowLook = { color: 0xffd890, pool: 46, halo: 16, head: 10, flicker: 0.05, fire: false };
const ARCH_LANTERN: GlowLook = { color: 0xffd890, pool: 40, halo: 14, head: 35, flicker: 0.08, fire: false };

/**
 * 늘 켠 빛(wide.lights): 큰 불(화덕 가운데), 랜턴 다섯(옛 자리 하나, 마을 가는 길 옆·길 끝, 새 텐트 곁 둘), 나가는 아치 랜턴.
 * 자리는 칸 좌표(땅 점). key는 빛 그림 이름(이 맵에서만 만들고 나가면 지움). 길 안내 이름표는 없다(wide.sign null).
 */
export const CAMP_LIGHTS: { key: string; look: GlowLook; gx: number; gy: number; fire?: boolean }[] = [
  { key: 'glow-camp-bonfire', look: BONFIRE, gx: 23.5, gy: 23.5, fire: true },
  { key: 'glow-camp-lantern', look: CAMP_LANTERN, gx: 19.5, gy: 19.5 },
  { key: 'glow-camp-lantern', look: CAMP_LANTERN, gx: 24.5, gy: 32.5 },
  { key: 'glow-camp-lantern', look: CAMP_LANTERN, gx: 18.5, gy: 32.5 },
  { key: 'glow-camp-lantern', look: CAMP_LANTERN, gx: 33.5, gy: 18.5 },
  { key: 'glow-camp-lantern', look: CAMP_LANTERN, gx: 24.5, gy: 35.5 },
  { key: 'glow-camp-arch', look: ARCH_LANTERN, gx: 23.68, gy: 37.5 },
];

/** 장작 넣는 칸: 화덕에 맞닿은 고리 16칸(x 21·25의 y 21~25, y 21·25의 x 21~25) */
export function isFuelTile(x: number, y: number) {
  const inRing = x >= 21 && x <= 25 && y >= 21 && y <= 25;
  return inRing && (x === 21 || x === 25 || y === 21 || y === 25);
}

/** 장작 넣기 간격(서버 campfire_tuning gap_seconds의 처음 값). 화면은 이 안에 다시 누르면 아무것도 하지 않는다. */
export const FUEL_GAP_MS = 60_000;
/** 장작 던지기 0.4초(가운데 26px 솟음), 큰 불(blaze-flare) 1.6초, 튀는 불티 프레임 80ms, 불빛 1.35배에서 천천히 1로 */
export const FUEL = { throwMs: 400, arc: 26, flareMs: 1600, sparkMs: 80, boost: 1.35, hand: 20, target: 10 };

// ───────── 맵 밖 하늘(화면에 붙은 층) ─────────

interface CampLayer {
  key: string;
  file: string;
  /** 그림 높이(아트 px) */
  h: number;
  /** 층 위 끝 = 화면높이/2 + (바닥 뒤 꼭짓점 월드 y + A − 카메라 가운데 y) × fy */
  A: number;
  fy: number;
  /** 가로 밀림 배율 */
  fx: number;
  /** 프레임이 있으면 [한 장 너비, 높이, 장 수]와 바꾸는 간격 */
  frames?: [number, number, number];
  frameMs?: number;
  /** 이 층 아래 끝부터 화면 아래 끝까지 채우는 색 */
  fillBelow?: number;
}

/**
 * 뒤 → 앞. 그림·높이·fy·fx는 camp-map.json v2.layers, A는 넓힌 맵 wide.backdrop(2판 A + 32: 바닥 뒤 꼭짓점이 32px 올라가서
 * 불에서 본 층 자리를 2판 그대로 둠). 하늘·별(fy 0.1)은 거의 화면에 붙고, 산·숲(fy 1)은 바닥 뒤에 붙어 fx로 가로 깊이를 낸다.
 */
const CAMP_LAYERS: CampLayer[] = [
  { key: 'camp-bg-sky', file: 'camp/sky', h: 320, A: -1932, fy: 0.1, fx: 0.02 },
  { key: 'camp-bg-stars', file: 'camp/stars', h: 320, A: -1932, fy: 0.1, fx: 0.02, frames: [256, 320, 3], frameMs: 450 },
  { key: 'camp-bg-ridge-far', file: 'camp/ridge-far', h: 110, A: -68, fy: 1, fx: 0.1 },
  { key: 'camp-bg-ridge-near', file: 'camp/ridge-near', h: 90, A: -28, fy: 1, fx: 0.2 },
  { key: 'camp-bg-trees-back', file: 'camp/trees-back', h: 80, A: -23, fy: 1, fx: 0.3 },
  { key: 'camp-bg-trees', file: 'camp/trees', h: 120, A: -16, fy: 1, fx: 0.45, fillBelow: 0x080b1e },
];
/** 하늘 맨 위 색(카메라 배경, 2판 v2.skyTop) */
export const CAMP_SKY_TOP = 0x04061a;
const SHOOT = { key: 'camp-bg-shoot', file: 'camp/shoot', w: 72, h: 40, frames: 8, frameMs: 60, minMs: 20_000, maxMs: 40_000, top: 0.35 };

interface Strip {
  layer: CampLayer;
  obj: Phaser.GameObjects.TileSprite;
  fill: Phaser.GameObjects.Rectangle | null;
}

/**
 * 캠프파이어 맵 밖의 하늘·별·먼 산·가까운 산·숲(화면에 붙은 층, cityViews.ts Skyline과 같은 셈)과 별똥별.
 * 그림은 이 맵에 들어올 때 읽고 나가면 GPU에서 지운다. 층 자리는 카메라가 1px 이상 움직였거나 화면 크기가 바뀐 때만 다시 맞춘다.
 * 큰 별은 세 장을 0.45초마다 돌리고(프레임이 바뀔 때만), 별똥별은 20~40초에 한 번 화면 위쪽 35% 안 무작위 자리를 내 화면에서만 지나간다.
 */
export class CampSky {
  private strips: Strip[] = [];
  private shoot: Phaser.GameObjects.Image | null = null;
  private starTimer: Phaser.Time.TimerEvent | null = null;
  private shootTimer: Phaser.Time.TimerEvent | null = null;
  private shootFrame: Phaser.Time.TimerEvent | null = null;
  private cornerY = 0;
  private laidOut = '';
  private epoch = 0;
  private shown = false;
  /** 성능 확인용: 층 자리를 다시 맞춘 횟수, 별 프레임을 바꾼 횟수, 별똥별 수 */
  moves = 0;
  starFlips = 0;
  shots = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {}

  get active() {
    return this.shown;
  }

  /** 맵에 들어올 때. cornerY는 바닥 뒤 꼭짓점 월드 y다. 그림을 다 읽은 뒤 층을 만든다. */
  show(cornerY: number) {
    this.hide();
    this.shown = true;
    this.cornerY = cornerY;
    const epoch = ++this.epoch;
    const load = this.scene.load;
    let waiting = 0;
    for (const { key, file } of [...CAMP_LAYERS, SHOOT]) {
      if (this.scene.textures.exists(key)) continue;
      load.image(key, spriteUrl(file));
      waiting++;
    }
    const build = () => {
      // 읽는 동안 맵을 떠났으면 읽힌 그림을 바로 지운다(다시 들어오면 새로 읽음).
      if (epoch !== this.epoch || !this.shown) {
        if (!this.shown) for (const { key } of [...CAMP_LAYERS, SHOOT]) if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
        return;
      }
      this.build();
    };
    if (!waiting) {
      build();
      return;
    }
    load.once(Phaser.Loader.Events.COMPLETE, build);
    load.start();
  }

  private build() {
    const add = this.scene.add;
    this.scene.cameras.main.setBackgroundColor(CAMP_SKY_TOP);
    CAMP_LAYERS.forEach((layer, i) => {
      if (!this.scene.textures.exists(layer.key)) return;
      const depth = this.depth + 0.01 * (i + 1);
      const texture = this.scene.textures.get(layer.key);
      if (layer.frames) {
        const [w, h, n] = layer.frames;
        for (let f = 0; f < n; f++) if (!texture.has(String(f))) texture.add(String(f), 0, f * w, 0, w, h);
      }
      const obj = add.tileSprite(0, 0, 16, layer.h, layer.key, layer.frames ? '0' : undefined).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
      const fill = layer.fillBelow !== undefined ? add.rectangle(0, 0, 16, 16, layer.fillBelow).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 0.001) : null;
      this.strips.push({ layer, obj, fill });
      if (layer.frames && layer.frameMs) {
        let frame = 0;
        const count = layer.frames[2];
        this.starTimer = this.scene.time.addEvent({
          delay: layer.frameMs,
          loop: true,
          callback: () => {
            frame = (frame + 1) % count;
            obj.setFrame(String(frame));
            this.starFlips++;
          },
        });
      }
    });
    if (this.scene.textures.exists(SHOOT.key)) {
      const texture = this.scene.textures.get(SHOOT.key);
      for (let f = 0; f < SHOOT.frames; f++) if (!texture.has(String(f))) texture.add(String(f), 0, f * SHOOT.w, 0, SHOOT.w, SHOOT.h);
      // 하늘 층(맨 뒤) 바로 위
      this.shoot = add.image(0, 0, SHOOT.key, '0').setOrigin(0, 0).setScrollFactor(0).setDepth(this.depth + 0.015).setVisible(false);
      this.queueShoot();
    }
    this.laidOut = '';
    this.update(this.scene.cameras.main);
  }

  private queueShoot() {
    const wait = Phaser.Math.Between(SHOOT.minMs, SHOOT.maxMs);
    this.shootTimer = this.scene.time.delayedCall(wait, () => this.shootStar());
  }

  /** 별똥별 하나: 화면 위쪽 35% 안 무작위 자리에서 8장을 60ms마다 넘기고 숨긴다. */
  private shootStar() {
    const shoot = this.shoot;
    if (!shoot || !this.shown) return;
    const cam = this.scene.cameras.main;
    const viewW = Math.ceil(cam.width / cam.zoom);
    const viewH = Math.ceil(cam.height / cam.zoom);
    const ox = Math.floor(cam.width / 2 - cam.width / (2 * cam.zoom));
    const oy = Math.floor(cam.height / 2 - cam.height / (2 * cam.zoom));
    const x = ox + Phaser.Math.Between(0, Math.max(0, viewW - SHOOT.w));
    const y = oy + Phaser.Math.Between(0, Math.max(0, Math.round(viewH * SHOOT.top) - SHOOT.h));
    shoot.setPosition(x, y).setFrame('0').setVisible(true);
    this.shots++;
    let frame = 0;
    this.shootFrame = this.scene.time.addEvent({
      delay: SHOOT.frameMs,
      repeat: SHOOT.frames - 1,
      callback: () => {
        frame++;
        if (frame >= SHOOT.frames) {
          shoot.setVisible(false);
          return;
        }
        shoot.setFrame(String(frame));
      },
    });
    this.queueShoot();
  }

  /** 맵을 떠날 때: 층을 지우고 그림을 GPU에서 뺀다. */
  hide() {
    this.epoch++;
    for (const { obj, fill } of this.strips) {
      obj.destroy();
      fill?.destroy();
    }
    this.strips = [];
    this.shoot?.destroy();
    this.shoot = null;
    this.starTimer?.remove();
    this.shootTimer?.remove();
    this.shootFrame?.remove();
    this.starTimer = this.shootTimer = this.shootFrame = null;
    if (this.shown) for (const { key } of [...CAMP_LAYERS, SHOOT]) if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    this.shown = false;
  }

  /** 카메라가 이번 프레임 자리를 정한 뒤(FOLLOW_UPDATE) 부른다. */
  update(cam: Phaser.Cameras.Scene2D.Camera) {
    if (!this.strips.length) return;
    const cx = Math.round(cam.midPoint.x);
    const cy = Math.round(cam.midPoint.y);
    const key = `${cam.width},${cam.height},${cam.zoom},${cx},${cy}`;
    if (key === this.laidOut) return;
    this.laidOut = key;
    this.moves++;
    const viewW = Math.ceil(cam.width / cam.zoom);
    const viewH = Math.ceil(cam.height / cam.zoom);
    const ox = Math.floor(cam.width / 2 - cam.width / (2 * cam.zoom));
    const oy = Math.floor(cam.height / 2 - cam.height / (2 * cam.zoom));
    for (const { layer, obj, fill } of this.strips) {
      const top = Math.round(viewH / 2 + (this.cornerY + layer.A - cy) * layer.fy);
      if (obj.width !== viewW + 2) obj.setSize(viewW + 2, layer.h);
      obj.setPosition(ox, oy + top);
      obj.tilePositionX = Math.round(cx * layer.fx);
      if (fill) {
        const y = top + layer.h;
        fill.setVisible(y < viewH).setPosition(ox, oy + y).setSize(viewW + 2, Math.max(1, viewH - y + 2));
      }
    }
  }
}

/** 칸 좌표 땅 점(월드) */
export function groundAt(gx: number, gy: number) {
  return gridToWorld(gx, gy);
}
