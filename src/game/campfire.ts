import Phaser from 'phaser';
import { spriteUrl, type SpriteName } from '../art/sprites';
import { areaDepth, depthOf, gridToWorld } from '../iso';
import type { GlowLook } from '../art/glow';
import type { Building } from './map';
import { CAFE_SEATS, cafeSeatDepth } from './cafe';
import { shopSeats } from './shopRooms';
import { roomProps, type RoomDef } from './cityRooms';
import { dressProps, dressSeats } from './roomDress';
import { furnitureSeats, roomSeats } from './roomSeats';
import { villaFurniture } from './villaRooms';
import { LANDMARK_ROOMS } from './rooms/landmarks';
import { TOWN_ROOMS } from './rooms/town';
import { riverSeats } from './rooms/river';
import { LANE_ROOMS } from './rooms/lanes';
import { HOMEALLEY } from './hills/homealley';
import { HOMEVILLA } from './hills/homevilla';
import { CITYARTS } from './hills/cityarts';
import { ARTSWAY } from './hills/artsway';
import { ARTS_ROOMS } from './rooms/arts';
import type { HillMap } from './hillMaps';
import { CITYRIVER } from './hills/cityriver';
import { CITYMARKET } from './hills/citymarket';
import { MARKETYARD } from './hills/marketyard';
import { BIG_TOWN_ROOMS } from './rooms/down';
import { MARKET_ROOMS } from './rooms/market';
import { fairSeats } from './rooms/fair';
import { FAIRGATE } from './hills/fairgate';
import { CITYGATE } from './hills/citygate';
import { GATE_ROOMS, gateSeats } from './rooms/gate';
import { PLAZA_BENCH_COUNT, TOWN_BENCHES, TOWN_CHAIRS, TOWN_STOOLS } from './townPlan';
import { decorGoneAt } from './townDecor';
import { SNOW } from './season';
import { CITYDOWN } from './hills/citydown';
import { CITYHOMES } from './hills/cityhomes';
import { CITYPARK } from './hills/citypark';
import { CITYSCHOOL } from './hills/cityschool';
import { SCHOOLYARD } from './hills/schoolyard';
import { npcSeatedAt } from './hillNpcs';
import { SCHOOL_ROOMS } from './rooms/school';
import { SCHOOL_HALLS } from './rooms/schoolHalls';

/**
 * 캠프파이어(2026-11-28, 사용자 결정 "캠프파이어존은 중앙에 자그만하게"(2×2칸 안), 캠프파이어 맵 "산속 캠핑에서 모닥불과 함께
 * 빛나는 하늘의 별을 바라보는" 컨셉, 들어가는 길 "광장 옆 산길 입구 (추천)"). 값은 모두 디자인 세션 14의
 * art-source/campfire/final/campfire.json(chosen, campfireSmall.b)과 camp-map.json 그대로다. 장작 규칙은 기획 4 life-1127.md 4-1.
 * 2026-11-28 2판(사용자 의견 다섯: 산 배경, 확인 창 문구, 더 큰 불, 통나무 배치, 산길 입구)과 넓힌 맵(사용자 "산의 공간이 너무 좁다. 더 넓게"),
 * 길 안내 이름표 뺌(사용자 "모험하기, 농장가는 길 과같은 표지판은 이제 없앤다")을 넣었다: campfire.json v2·nosign, camp-map.json v2·wide.
 */

// ───────── 시작마을 2×2칸 캠프파이어 ─────────

/**
 * 2026-12-12 B2 배치(townPlan.ts): 가운데 광장 모닥불(화덕 2×2, (27~28, 22~23))과 산길 아치((0, 32~33)).
 * 건물처럼 바닥 아래 꼭짓점에 맞춰 놓고 칸을 막는다. 크리스마스 동안은 화덕을 빼고 같은 자리에 트리를 둔다(xmas.ts XMAS_REMOVED·XMAS_PLAZA).
 * 둘레 그루터기 넷은 townPlan.ts 소품(크리스마스가 아닐 때만)이다. 예전 통나무 셋·장작더미·산길 덤불·바위·산길 나무 넷·광장 등 둘은 B2에 없어 뺐다.
 */
export const VILLAGE_CAMP_PROPS: Building[] = [
  { sprite: 'campfire/pit2', x: 27, y: 22, w: 2, d: 2 },
  { sprite: 'camp/arch-y', x: 0, y: 32, w: 1, d: 2 },
];

/**
 * 우편함(디자인 세션 14 xmas/mailbox, 32 × 46, 1×1 소품). 2026-12-12 B2 배치로 아이티공간 정문 옆 (11, 15)에서 광장 서쪽 (19, 25)로,
 * 2026-12-18 다시 아이티공간 앞 큰길 옆 (15, 22)로 옮겼다(사용자 "우체통 위로 3칸 좌상 대각선으로 1칸": 옮긴 증권거래소가 기본 보기에서 가렸다).
 * 앞 칸은 그림 앞판 쪽 +y 칸 (15, 23)이고 큰길 (14, 23)에 붙는다(제가 정한 것). 그 칸에 서거나 그림을 누르면 우편함 창. 크리스마스와 상관없이 늘 둔다. 우편함 칸과 앞 칸은 블록 못 놓는 칸이다.
 */
export const VILLAGE_MAILBOX = { sprite: 'xmas/mailbox' as SpriteName, x: 15, y: 22, w: 32, h: 46, front: { x: 15, y: 23 } };

/**
 * 시작마을 바닥 한 장(2026-12-12 B2 바닥으로 다시 구움, art-source/town-b2). 겨울에는 눈 판.
 */
export const VILLAGE_FIELD = (SNOW ? 'village/ground-field-snow' : 'village/ground-field') as SpriteName;

/** 노란 이름표: '캠프파이어'는 화덕 가운데 땅 점에서 74px 위 */
export const VILLAGE_CAMP_SIGNS = [{ text: '캠프파이어', gx: 28, gy: 23, lift: 74 }];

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
export const VILLAGE_FIRE = { gx: 28, gy: 23, lift: 3, art: FLAME2 };
/** 강변 야영장의 모닥불(가운데 땅 점) */
export const RIVER_FIRE = [75, 12] as const;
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
  /** 주민·행인이 앉으러 가는 칸(1층 카페 cafe.ts, 시작마을 야외 의자 TOWN_CHAIR_SEATS). 없으면 둘레에서 닿는 칸 */
  from?: { x: number; y: number };
  /** 여러 칸 소품의 칸들: 앉은 사람을 이 칸들 가운데 가장 앞 칸보다 앞에 그린다(등받이 없는 벤치) */
  over?: readonly { x: number; y: number }[];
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
 * 맵마다 소품 앉는 자리(2판 v2.logs·v2.campLogs, 통나무 축 위 점). 캠프파이어 맵은 통나무 넷 10자리(8.2)·그루터기 둘(9)과 캠핑 의자 2자리(10)다.
 */
/** 크리스마스 동안 시작마을 트리 둘레 통나무 자리: 2026-12-12 B2 배치에는 통나무가 없어 비었다(트리 둘레는 벤치·서는 자리) */
export const XMAS_PLAINS_SEATS: PropSeat[] = [];

/**
 * 벤치(townPlan.ts TOWN_BENCHES, villa/bench-out 한 칸 한 사람) 자리. 앉는 높이는 그림에서 잰 앉는 판 높이,
 * 모두 기본 방향에서 남동쪽을 보고 화면을 돌리면 같이 돈다(turns).
 */
const BENCH_Z = 8;
export const TOWN_BENCH_SEATS: PropSeat[] = TOWN_BENCHES.flatMap(({ x, y, f }) => seatsOf(x, y, 1, 1, [[0, 0, 0, 0, BENCH_Z, SEAT_FACES[f]]]).map((seat) => ({ ...seat, turns: true })));
/**
 * 2026-12-12 TZ2 야외 의자(townPlan.ts TOWN_CHAIRS, rd_chair_wood 한 칸 한 사람) 자리: 앉는 높이는 블록 윗면 11(roomDecor.ts),
 * 보는 쪽은 탁자 쪽이고 화면을 돌리면 같이 돈다. 주민·행인은 TZ_seats.csv의 다가가는 칸(from)으로 와서 앉는다.
 */
export const TOWN_CHAIR_SEATS: PropSeat[] = TOWN_CHAIRS.map(([x, y, face, fx, fy]) => ({ ...seatsOf(x, y, 1, 1, [[0, 0, 0, 0, 11, face]])[0], turns: true, from: { x: fx, y: fy } }));
/**
 * 모닥불 둘레 그루터기(townPlan.ts TOWN_STOOLS, 크리스마스가 아닐 때) 자리: 앉는 높이 9. 모두 모닥불(27~28, 22~23)을 보고,
 * 화면을 돌려도 모닥불을 보게 같이 돈다(제가 정한 것: 불이 화면 왼쪽인 (29, 21)은 남서, 위인 (29, 24)는 북서, 오른쪽인 (26, 24)는 남동, 오른쪽 위인 (27, 24)는 북동.
 * 왼쪽·오른쪽은 앞모습이 보이는 쪽을 골랐다).
 */
const STOOL_FACE: Readonly<Record<string, PropSeat['face']>> = { '29,21': 'SW', '29,24': 'NW', '26,24': 'SE', '27,24': 'NE' };
export const TOWN_STOOL_SEATS: PropSeat[] = TOWN_STOOLS.flatMap(({ x, y }) =>
  seatsOf(x, y, 1, 1, [[0, 0, 0, 0, 9, STOOL_FACE[`${x},${y}`] ?? 'SE']]).map((seat) => ({ ...seat, turns: true })),
);
/**
 * 언덕 방식 맵에 놓은 나무 벤치(pieces의 rd_bench_wood_1 1×2칸, _2 2×1칸)의 두 자리. 자리와 높이는 roomUse.ts USE_SEATS와 같고,
 * _1은 +x를, _2는 +y를 보며 화면을 돌리면 같이 돈다.
 */
function benchSeats(pieces: readonly { id: string; x: number; y: number }[]): PropSeat[] {
  return pieces.flatMap(({ id, x, y }) => {
    // 자리마다 제 칸 가운데에 앉는다(화면을 돌려도 칸을 따라간다).
    const cells = id === 'rd_bench_wood_1' ? [[x, y], [x, y + 1]] : id === 'rd_bench_wood_2' ? [[x, y], [x + 1, y]] : [];
    const seats = cells.flatMap(([cx, cy]) => seatsOf(cx, cy, 1, 1, [[0, 0, 0, 0, 11, id === 'rd_bench_wood_1' ? 'SE' : 'SW']]));
    return seats.map((seat) => ({ ...seat, turns: true, over: seats.map(({ x, y }) => ({ x, y })) }));
  });
}

/**
 * 학교 안 방의 앉는 자리: 가구 목록의 긴 의자(rd_bench_wood_*)와 분식집 바 의자(그림 city/sc-r-stool, 조리대 쪽 −y를 본다).
 * 방 칸은 맵 (15, 15)부터다(cityRooms.ts ROOM_AT).
 */
function schoolSeats(): Record<string, PropSeat[]> {
  const out: Record<string, PropSeat[]> = {};
  for (const [id, room] of Object.entries<RoomDef>({ ...SCHOOL_ROOMS, ...SCHOOL_HALLS })) {
    const benches = benchSeats((room.furniture ?? []).map(([piece, x, y]) => ({ id: piece, x: x + 15, y: y + 15 })));
    const stools = (room.props ?? [])
      .filter(([sprite]) => sprite === 'city/sc-r-stool')
      .flatMap(([, x, y]) => seatsOf(x + 15, y + 15, 1, 1, [[0, 0, 0, 0, 13, 'NE']]).map((seat) => ({ ...seat, turns: true, over: [{ x: seat.x, y: seat.y }] })));
    // 강당 객석(무대 쪽을 본다), 급식실 긴 식탁의 앞쪽 의자, 옥상의 긴 의자
    const rows = (room.props ?? []).flatMap(([sprite, x, y]) =>
      sprite === 'city/ar-r-seats' ? theaterSeats(x + 15, y + 15) : sprite === 'city/sg-r-table' ? tableSeats(x + 15, y + 15) : townBenches([{ sprite, x: x + 15, y: y + 15 }]),
    );
    if (benches.length || stools.length || rows.length) out[id] = [...benches, ...stools, ...rows];
  }
  return out;
}

/** 극장 의자 한 줄(다섯 자리)의 칸마다 한 사람, 무대 쪽(−y)을 본다. 앉는 판 높이는 그림에서 잰 값 */
const theaterSeats = (x: number, y: number): PropSeat[] => [0, 1, 2, 3, 4].flatMap((i) => seatsOf(x + i, y, 1, 1, [[0, 0, 0, 0, 10, 'NE']])).map((seat) => ({ ...seat, turns: true }));

/** 급식실 긴 식탁(3 × 2)의 앞쪽 긴 의자 세 자리 */
function tableSeats(x: number, y: number): PropSeat[] {
  const over = [0, 1, 2].flatMap((i) => [0, 1].map((j) => ({ x: x + i, y: y + j })));
  return [0, 1, 2].flatMap((i) => seatsOf(x + i, y + 1, 1, 1, [[0, 0, 0, 0, 7, 'NE']])).map((seat) => ({ ...seat, turns: true, over }));
}

function townBenches(props: readonly { sprite: string; x: number; y: number }[]): PropSeat[] {
  return props.flatMap(({ sprite, x, y }) =>
    sprite === 'city/dt-bench' || sprite === 'city/dt-seat'
      ? seatsOf(x, y, 1, 1, [[0, 0, 0, 0, 11, sprite === 'city/dt-bench' ? 'SW' : 'NE']]).map((seat) => ({ ...seat, turns: true, over: [{ x, y }] }))
      : [],
  );
}

/** 강변: 네 방향 벤치, 모닥불 둘레 통나무(한 칸에 한 사람, 불을 본다), 돗자리 */
function riverSitting(map: HillMap): PropSeat[] {
  const props = map.props ?? [];
  const facing = { 'city/dt-bench': 'SW', 'city/dt-seat': 'NE', 'city/dt-bench-x': 'SE', 'city/dt-seat-x': 'NW' } as const;
  const fire = props.find(({ sprite }) => sprite === 'campfire/pit2') ?? { x: 0, y: 0 };
  return [
    ...props.flatMap(({ sprite, x, y, w, d }) => {
      const bench = facing[sprite as keyof typeof facing];
      if (bench) return seatsOf(x, y, 1, 1, [[0, 0, 0, 0, 11, bench]]).map((seat) => ({ ...seat, turns: true, over: [{ x, y }] }));
      if (!sprite.startsWith('city/rg-log')) return [];
      const log = w > d ? (y < fire.y ? 'SW' : 'NE') : x < fire.x ? 'SE' : 'NW';
      const cells = Array.from({ length: Math.max(w, d) }, (_, i) => (w > d ? { x: x + i, y } : { x, y: y + i }));
      return cells.flatMap((c) => seatsOf(c.x, c.y, 1, 1, [[0, 0, 0, 0, 7, log]]).map((seat) => ({ ...seat, turns: true, over: cells })));
    }),
    // 정자 마루: 난간을 등지고 안쪽을 보며 앉는 네 자리
    ...props.filter(({ sprite }) => sprite === 'city/rg-gazebo-base').flatMap(({ x, y }) =>
      ([[1, 0, 'SW'], [2, 0, 'SW'], [0, 1, 'SE'], [0, 2, 'SE']] as const).flatMap(([i, j, face]) =>
        seatsOf(x + i, y + j, 1, 1, [[0, 0, 0, 0, 5, face]]).map((seat) => ({ ...seat, turns: true, over: [{ x: x + i, y: y + j }] })))),
    ...map.trees.filter(({ sprite }) => sprite === 'city/pk-mat').flatMap(({ x, y }) => seatsOf(x, y, 1, 1, [[0, 0, 0, 0, 1, 'SW']]).map((seat) => ({ ...seat, turns: true, over: [{ x, y }] }))),
  ];
}

export const PROP_SEATS: Partial<Record<string, readonly PropSeat[]>> = {
  ...schoolSeats(),
  // 연못가의 소풍 자리
  orchard: [
    ...seatsOf(40, 32, 1, 1, [[0, 0, 0, 0, 1, 'SE']]),
    ...seatsOf(41, 31, 1, 1, [[0, 0, 0, 0, 1, 'SW']]),
  ].map((seat) => ({ ...seat, turns: true, over: [{ x: 40, y: 31 }, { x: 41, y: 31 }, { x: 40, y: 32 }, { x: 41, y: 32 }] })),
  citypark: benchSeats(CITYPARK.pieces ?? []),
  cityschool: benchSeats(CITYSCHOOL.pieces ?? []),
  schoolyard: townBenches(SCHOOLYARD.props ?? []),
  // 전망 쉼터와 공터의 나무 벤치. 어르신이 앉은 벤치 (7, 9)는 뺀다(hillNpcs.ts)
  cityhomes: benchSeats((CITYHOMES.pieces ?? []).filter(({ x, y }) => !(x === 7 && y === 9))),
  // 1층 카페 25자리(2026-12-12 안 B2, cafe.ts CAFE_SEATS 차례)
  tower1: CAFE_SEATS,
  // 시작마을 가게 안의 의자·벤치·대기 의자(2026-12-25, shopRooms.ts)
  mart: shopSeats('mart'),
  smithy: shopSeats('smithy'),
  labor: shopSeats('labor'),
  farmcoop: shopSeats('farmcoop'),
  // 넓힌 거래소의 날개 의자와 새 카페의 창가 긴 의자(2026-12-25, rooms/down.ts DOWN_SEATS)
  exchange: dressSeats('exchange'),
  down_cafe: dressSeats('down_cafe'),
  // 시작마을 주점과 단독주택 안의 의자·소파·벤치(2026-12-25, rooms/town.ts): 가구 이름에서 뽑는다(roomSeats.ts)
  ...Object.fromEntries(Object.entries({ ...TOWN_ROOMS, ...LANDMARK_ROOMS }).map(([id, room]) => [id, roomSeats(room)])),
  // 성채의 옥좌: 세 칸짜리 받침의 앞 가운데 칸에서 올라앉는다
  lm_oldcastle: [
    ...roomSeats(LANDMARK_ROOMS.lm_oldcastle),
    ...LANDMARK_ROOMS.lm_oldcastle.props.filter(([sprite]) => sprite === 'city/lm-throne')
      .flatMap(([, x, y]) => seatsOf(x + 15, y + 15, 3, 3, [[1, 2, -8, 0, 30, 'SW']])).map((seat) => ({ ...seat, turns: true })),
  ],
  // 빌라 로비와 2층 복도의 소파·의자·벤치(2026-12-25, villaRooms.ts)
  villa1: furnitureSeats(villaFurniture('villa1'), [15, 15, 24, 24], [{ x: 21, y: 24 }, { x: 22, y: 24 }]),
  villa2: furnitureSeats(villaFurniture('villa2'), [3, 20, 35, 23]),
  // 큰 번화가의 새 방 넷(2026-12-30): 가구 이름에서 뽑고, 옥상은 거리와 같은 벤치 둘을 더한다
  ...Object.fromEntries(Object.entries(BIG_TOWN_ROOMS).map(([id, room]) => [id, roomSeats(room)])),
  down_roof: townBenches(BIG_TOWN_ROOMS.down_roof.props.map(([sprite, x, y]) => ({ sprite, x: x + 15, y: y + 15 }))),
  // 강변(2026-12-30): 물가와 다리 위의 벤치, 야영장의 통나무, 잔디밭의 돗자리
  cityriver: riverSitting(CITYRIVER),
  // 번화가의 벤치 두 가지: dt-bench는 +y를, dt-seat는 −y(무대)를 본다. 한 칸에 한 사람
  citydown: townBenches(CITYDOWN.props ?? []),
  fairgate: benchSeats(FAIRGATE.pieces ?? []),
  river_ticket: riverSeats('river_ticket'),
  river_cafe: riverSeats('river_cafe'),
  river_boathouse: riverSeats('river_boathouse'),
  river_mill: riverSeats('river_mill'),
  river_light: riverSeats('river_light'),
  // 골목길과 빌라촌의 벤치, 그 건물 안의 의자·소파·긴 의자(2026-12-25, rooms/lanes.ts): 가구 이름에서 뽑는다(roomSeats.ts)
  homealley: benchSeats(HOMEALLEY.pieces ?? []),
  homevilla: benchSeats(HOMEVILLA.pieces ?? []),
  ...Object.fromEntries(Object.entries(LANE_ROOMS).map(([id, room]) => [id, roomSeats(room)])),
  // 시장 골목(2026-12-25): 두 맵의 나무 벤치, 국숫집과 공방의 의자(가구 이름에서 뽑는다)
  citymarket: benchSeats(CITYMARKET.pieces ?? []),
  marketyard: benchSeats(MARKETYARD.pieces ?? []),
  ...Object.fromEntries(Object.entries(MARKET_ROOMS).map(([id, room]) => [id, roomSeats(room)])),
  fair_castle: fairSeats('fair_castle'),
  fair_ticket: fairSeats('fair_ticket'),
  fair_snack: fairSeats('fair_snack'),
  cityarts: benchSeats(CITYARTS.pieces ?? []),
  artsway: benchSeats(ARTSWAY.pieces ?? []),
  ...Object.fromEntries(Object.entries(ARTS_ROOMS).map(([id, room]) => [id, roomSeats(room)])),
  // 작은 극장 객석의 붉은 의자(2026-12-25): 다섯 자리 한 줄 그림(city/ar-r-seats)의 칸마다 한 사람, 무대 쪽(−y)을 본다. 앉는 판 높이는 그림에서 잰 값.
  arts_stage: [
    ...roomSeats(ARTS_ROOMS.arts_stage),
    ...(ARTS_ROOMS.arts_stage.props ?? [])
      .filter(([sprite]) => sprite === 'city/ar-r-seats')
      .flatMap(([, x, y]) => theaterSeats(x + 15, y + 15)),
  ],
  // 역 앞 광장(2026-12-25): 광장의 벤치, 두 대합실의 줄 의자(소품)와 가구 의자
  citygate: benchSeats(CITYGATE.pieces ?? []),
  gate_station: [...gateSeats('gate_station'), ...roomSeats(GATE_ROOMS.gate_station)],
  gate_bus: [...gateSeats('gate_bus'), ...roomSeats(GATE_ROOMS.gate_bus)],
  // 광장 벤치 다섯, 그루터기, 나머지 벤치 차례(주민 일정 seat:i가 이 차례를 쓴다)
  plains: [...TOWN_BENCH_SEATS.slice(0, PLAZA_BENCH_COUNT), ...TOWN_STOOL_SEATS, ...TOWN_BENCH_SEATS.slice(PLAZA_BENCH_COUNT), ...TOWN_CHAIR_SEATS],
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
  // 플레이어가 지운 시작마을 벤치·의자(2026-12-13, townDecor.ts)는 앉는 자리가 아니다.
  if (map === 'plains' && decorGoneAt(x, y)) return undefined;
  // NPC가 앉아 있는 자리(hillNpcs.ts)에는 앉지 못한다.
  if (npcSeatedAt(map, x, y)) return undefined;
  return PROP_SEATS[map]?.find((seat) => seat.x === x && seat.y === y);
}

/**
 * 소품 자리에 앉은 사람의 깊이: 앉은 칸 깊이 ± 0.5(등 돌린 자리는 뒤). 1층 카페는 자리 가구 그림 깊이에 맞춘다(cafe.ts).
 * 세 칸이 한 그림인 방 안 긴 의자(역 대합실, 창가 자리)에 앞을 보고 앉으면 바로 옆 칸의 띠보다 앞이라, 안쪽에 앉아도 의자가 흐려지지 않는다.
 * 옆 한 칸(깊이 10)까지만 앞으로 온다. 자리 바로 앞에 선 사람(칸 깊이 + 1)은 앉은 사람을 덮어야 한다.
 * 나란히 앉은 사람끼리는 앉은 칸 차례를 지킨다. 등 돌린 자리는 띠마다 깊이가 달라 앉은 칸 바로 뒤여야 등받이가 사람을 덮는다.
 */
export function propSeatDepth(map: string, x: number, y: number, back: boolean) {
  if (map === 'tower1') return cafeSeatDepth(x, y, back);
  const over = propSeatAt(map, x, y)?.over;
  if (over) return Math.max(...over.map((cell) => depthOf(cell.x, cell.y))) + 0.5;
  const own = depthOf(x, y);
  if (back) return own - 0.5;
  const long = [...roomProps(map), ...dressProps(map)].find((p) => p.w * p.d > 1 && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.d);
  const front = long ? Math.min(areaDepth(long.x, long.y, long.w, long.d), own + 10) : own;
  return front + 0.5 + (own - front) * 0.01;
}

/** 모닥불 곁 쉼으로 치는 소품 자리(펫 말·쉼). 1층 카페 자리는 뺀다(2026-12-12). */
export function campSeatAt(map: string, x: number, y: number) {
  return map !== 'tower1' && !!propSeatAt(map, x, y);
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
