import { SNOW } from './season';
import type { Color } from '../art/pixels';
import { MAP_SIZE, PLAINS_SIZE } from '../config';
import { GAMES, isGame, type GameId } from './casino';
import { COUNTER_INFO, FLOORS, isTower, PANEL_INFO, VILLA_ROOMS, villaRoomId, type TowerId, type VillaRoomId } from './tower';
import { advEntry, advMap, advArrival, type AdvPortalSpot } from './adventureMaps';
import { HOME_IDS, HOMES, type HomeId } from './homes';
import { exitCells, HILL_MAP_IDS, hillMap, isHillMap, type HillMapId } from './hillMaps';
import { edgePortals } from './mapLinks';
import { RANCH_DOOR, ranchOpen } from './ranchGate';
import { CITY_ROOMS, CITY_ROOM_IDS, LIFT, type CityRoomId } from './cityRooms';
import { ROOM_LOOKS } from '../art/roomLook';
import { hillDoorPortals } from './cityBuildings';
import { villaSite } from './villaSite';
import { downMoved } from './downSite';

const END = MAP_SIZE - 1;
/** 시작마을 맨 끝 칸(2026-12-11 넓히기: 46칸 → 64칸, 귀퉁이 포탈 셋이 새 귀퉁이로 감) */
const PLAINS_END = PLAINS_SIZE - 1;

/** 한 변 끝 칸이 end인 맵의 네 귀퉁이 칸과 맵 안쪽으로 향하는 방향 */
const cornersOf = (end: number) =>
  ({
    top: { x: 0, y: 0, inX: 1, inY: 1 },
    right: { x: end, y: 0, inX: -1, inY: 1 },
    bottom: { x: end, y: end, inX: -1, inY: -1 },
    left: { x: 0, y: end, inX: 1, inY: -1 },
  }) as const;
const CORNERS = cornersOf(END);

type Corner = keyof typeof CORNERS;

/** 포탈에서 나와 서는 칸. 다시 포탈을 타지 않고 포탈 그림에도 가리지 않도록 비껴 선다. */
const LANDING_ALONG = 3;
const LANDING_ACROSS = 1;

/**
 * 시작마을 포탈 세 곳(2026-12-13 PM 전달 사용자 "전쟁터도 위치를 바꾼다. 아래 맵의 도로끝의 위치로 바꾼다. 이는 다른 곳도 마찬가지이다",
 * 사용자가 고른 뜻 "마을 길이 끝나는 가장자리"): 귀퉁이 (63, 0)·(0, 63)·(63, 63)에서 가장 가까운 길 끝으로 옮겼다(PM이 정한 것).
 * 전쟁터 (10, 63)·모험하기 (63, 49)는 행인이 드나드는 끝(townPlan.ts 'g', residentSchedule.ts HOME_GATES)과 같은 칸이라 행인도 포탈로 드나든다.
 * 농장은 동쪽 큰길 끝 두 칸 (63, 27)·(63, 28) 가운데 (63, 27)이다: (63, 28)은 돌린 한 방향에서 공원 쇠 난간 끝 (61, 29)가 포탈을 덮어서다
 * (제가 정한 것, 난간은 끊지 않음). 행인은 바로 옆 (63, 28)로 드나든다.
 * 도착 칸은 맵 안쪽으로 3칸, 마을 가운데 쪽으로 1칸 비껴 선다(귀퉁이 때의 3칸·1칸과 같은 뜻, 제가 정한 것). 농장·전쟁터 맵 쪽 포탈은 그 맵 귀퉁이 그대로다.
 * 뒷산(2026-12-19 언덕 1단계)은 북쪽 시장 길 끝(x 47~53, y 0) 가운데 칸 (50, 0)이고 도착 칸은 (49, 3)이다. 포탈·도착 칸과 그 둘레 2칸은 블록 금지 칸이다(townPlan.ts RESERVED_ROWS).
 */
const PLAINS_PORTALS = {
  farm: { x: PLAINS_END, y: 27, landing: { x: PLAINS_END - LANDING_ALONG, y: 27 - LANDING_ACROSS } },
  forest: { x: 10, y: PLAINS_END, landing: { x: 10 + LANDING_ACROSS, y: PLAINS_END - LANDING_ALONG } },
  adventure: { x: PLAINS_END, y: 49, landing: { x: PLAINS_END - LANDING_ALONG, y: 49 - LANDING_ACROSS } },
  backhill: { x: 50, y: 0, landing: { x: 50 - LANDING_ACROSS, y: LANDING_ALONG } },
} as const;

/**
 * 시작마을 길 끝에서 포탈과 함께 밟히는 칸(2026-12-26, 총괄이 정함): 두 표지(waySigns.ts marks)나 나무 문의 기둥(village.ts) 사이의 나머지 칸이다. 길은 폭이 세 칸 안팎인데 포탈은 한 칸이라,
 * 옆줄로 걸어가면 맵 끝에 서기만 했다. 모두 블록 금지 칸이다(townPlan.ts RESERVED_ROWS).
 */
const PLAINS_GATES: Partial<Record<Portal['to'], readonly { x: number; y: number }[]>> = {
  backhill: [48, 49, 51].map((x) => ({ x, y: 0 })),
  farm: [{ x: PLAINS_END, y: 28 }],
  adventure: [48, 50, 51].map((y) => ({ x: PLAINS_END, y })),
  forest: [9, 11].map((x) => ({ x, y: PLAINS_END })),
};

/** 포탈 주변은 이만큼 비워 둔다. */
export const PORTAL_MARGIN = 2;

/** 직사각형 구역: x0, y0, x1, y1 (끝 칸 포함) */
export type Area = readonly [number, number, number, number];

export const isInside = ([x0, y0, x1, y1]: Area, x: number, y: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

export type WorkId = 'quarry' | 'logging' | 'gathering' | 'fishing';
/** 던전(2026-11-15 사용자 요청). id는 서버 dungeons 표와 같다. */
export type DungeonId = 'meadow' | 'inferno';
export const DUNGEON_IDS: readonly DungeonId[] = ['meadow', 'inferno'];
/**
 * 모험 맵 스물다섯 장(2026-11-18 밤 맵 나누기, 기획 docs/balance/dungeon-rework.md 19장, 디자인 세션 adventure-maps13.md): 입구 맵 adv_gate와 지역 맵 열둘(평원 셋, 지옥 둘, 구름 정원 둘, 나머지 한 장씩).
 * 2026-11-19 새 지역 여섯(심연 골짜기 ~ 화산 폭풍, 지역마다 두 장, 기획 19장 '새 지역 여섯(A안)', 디자인 노트 adventure-maps-v4.md)을 더했다.
 * 맵 id는 서버 adventure_maps.map과 같다(지역은 adventure_maps.zone, 지역의 첫 맵이 adventure_zones.map). 맵 모양과 꾸밈은 디자인 세션 자료(adventureMaps.ts)를 읽는다.
 */
export type AdventureMapId =
  | 'adv_gate'
  | 'adv_1a'
  | 'adv_1b'
  | 'adv_1r'
  | 'adv_1c'
  | 'adv_2a'
  | 'adv_2l'
  | 'adv_2r'
  | 'adv_2b'
  | 'adv_3a'
  | 'adv_3l'
  | 'adv_3r'
  | 'adv_3'
  | 'adv_4a'
  | 'adv_4l'
  | 'adv_4r'
  | 'adv_4'
  | 'adv_5a'
  | 'adv_5l'
  | 'adv_5r'
  | 'adv_5'
  | 'adv_6a'
  | 'adv_6l'
  | 'adv_6r'
  | 'adv_6b'
  | 'adv_7a'
  | 'adv_7l'
  | 'adv_7r'
  | 'adv_7'
  | 'adv_8a'
  | 'adv_8l'
  | 'adv_8r'
  | 'adv_8'
  | 'adv_9a'
  | 'adv_9l'
  | 'adv_9r'
  | 'adv_9b'
  | 'adv_10a'
  | 'adv_10l'
  | 'adv_10r'
  | 'adv_10b'
  | 'adv_11a'
  | 'adv_11l'
  | 'adv_11r'
  | 'adv_11b'
  | 'adv_12a'
  | 'adv_12l'
  | 'adv_12r'
  | 'adv_12b'
  | 'adv_13a'
  | 'adv_13l'
  | 'adv_13r'
  | 'adv_13b'
  | 'adv_14a'
  | 'adv_14l'
  | 'adv_14r'
  | 'adv_14b';
export const ADVENTURE_GATE_MAP: AdventureMapId = 'adv_gate';
export const ADVENTURE_MAPS: readonly AdventureMapId[] = [
  'adv_gate', 'adv_1a', 'adv_1b', 'adv_1r', 'adv_1c', 'adv_2a', 'adv_2l', 'adv_2r',
  'adv_2b', 'adv_3a', 'adv_3l', 'adv_3r', 'adv_3', 'adv_4a', 'adv_4l', 'adv_4r',
  'adv_4', 'adv_5a', 'adv_5l', 'adv_5r', 'adv_5', 'adv_6a', 'adv_6l', 'adv_6r',
  'adv_6b', 'adv_7a', 'adv_7l', 'adv_7r', 'adv_7', 'adv_8a', 'adv_8l', 'adv_8r',
  'adv_8', 'adv_9a', 'adv_9l', 'adv_9r', 'adv_9b', 'adv_10a', 'adv_10l', 'adv_10r',
  'adv_10b', 'adv_11a', 'adv_11l', 'adv_11r', 'adv_11b', 'adv_12a', 'adv_12l', 'adv_12r',
  'adv_12b', 'adv_13a', 'adv_13l', 'adv_13r', 'adv_13b', 'adv_14a', 'adv_14l', 'adv_14r',
  'adv_14b',
];
export type MapId = 'plains' | 'snow' | 'farm' | 'forest' | HillMapId | TowerId | WorkId | DungeonId | AdventureMapId | 'mine';

/** tiles.png의 타일 번호. 왼쪽 위부터 오른쪽으로 센다. 번호를 여러 번 넣으면 더 자주 나온다. */
const GRASS = [22, 23, 24];
const CRACKED_DIRT = [11, 14, 15, 16];
const SCORCHED_DIRT = [17, 18, 21];
const STONE = [63, 63, 63, 61];
const FARMLAND = [25, 26];
const ICE = [110, 110, 110, 110, 113, 116];

/** 타일 그림에서 윗면이 시작하는 높이. 블록보다 얇은 판은 더 아래에서 시작한다. */
const BLOCK_TOP = 8;
const SLAB_TOP = 12;

export interface MapInfo {
  name: string;
  /** 바닥에 섞어 까는 타일 번호 */
  floor: number[];
  /** 타일 그림에서 윗면이 시작하는 높이 */
  floorTop: number;
  /** 미니맵에 칠하는 바닥색 */
  color: Color;
  /** 이 맵으로 가는 포탈의 색 */
  accent: Color;
  /** 귀퉁이별로 이어지는 맵 */
  links: Partial<Record<Corner, MapId>>;
  /** 작업장이면 true. 이 맵에서 자원을 캘 수 있다. */
  work?: boolean;
  /** true면 늘 어둡고 내 손전등 시야만 보인다(전쟁터, 2026-11-13 사용자 요청). */
  dark?: boolean;
  /** 던전이면 true. 몬스터가 나오고, 블록을 놓을 수 없고, 사람끼리는 총알이 맞지 않는다. */
  dungeon?: boolean;
  /** 모험 맵이면 true. 몬스터는 보이지 않고, 걸으면 조우 게이지가 차서 혼자 하는 전투가 열린다. 블록은 없다. */
  adventure?: boolean;
  /** 맵 밖(빈 땅) 배경색. mood가 없을 때 쓴다(모험 맵, 디자인 세션 자료의 background). */
  background?: string;
  /**
   * 늘 같은 분위기로 덮는 색(시간대 밝기 대신)과 맵 밖 배경색. 있으면 용암 불빛과 불똥, 화면 가장자리 어둠도 켠다(src/game/gloom.ts).
   * 지옥 던전(2026-11-15 사용자 요청 "조금 더 음습하게").
   */
  mood?: { color: number; alpha: number; background: string };
}

/** 맵 목록. 평원을 중심으로 귀퉁이가 각 맵으로 이어지고, 작업장은 노동청에서 간다. 블록은 어느 맵이든 바닥 전체에 놓는다(2026-11-11 사용자 요청). */
export const MAPS: Record<MapId, MapInfo> = {
  plains: {
    // 2026-12-26 '평원'에서 바꿈: 이정표, 대륙 지도, 정류장과 같은 이름으로(모험 첫 지역의 이름도 평원이라 헷갈림)
    name: '시작마을',
    floor: GRASS,
    floorTop: BLOCK_TOP,
    color: 0xa5d04f,
    accent: 0x9df08f,
    links: { right: 'farm', left: 'forest' },
  },
  snow: {
    name: '설원',
    floor: ICE,
    floorTop: SLAB_TOP,
    color: 0x8fd0ea,
    accent: 0x7fd3ff,
    links: { bottom: 'forest' },
  },
  // 농장(2026-11-15 사용자 요청). 사막과 화산을 없애고 시작마을 오른쪽 포탈이 농장으로 간다. 공격이 된다.
  farm: {
    name: '농장',
    floor: GRASS,
    floorTop: BLOCK_TOP,
    color: 0x8fbf4f,
    accent: 0xf2d16b,
    links: { left: 'plains' },
  },
  // 높낮이가 있는 바깥 맵(2026-12-19 언덕 1단계, hillMaps.ts). 공격은 작업장처럼 된다.
  ...(Object.fromEntries(
    HILL_MAP_IDS.map((id): [HillMapId, MapInfo] => [id, { floor: GRASS, floorTop: BLOCK_TOP, ...hillMap(id).info }]),
  ) as Record<HillMapId, MapInfo>),
  // 아이티공간 건물 안
  tower1: {
    name: '아이티공간 1층',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0xd9d4ca,
    accent: 0xff7ad9,
    links: {},
  },
  tower4: {
    name: '아이티공간 4층',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x6b7280,
    accent: 0xbfe6ff,
    links: {},
  },
  tower7: {
    name: '아이티공간 7층',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x6b7280,
    accent: 0xbfe6ff,
    links: {},
  },
  tower8: {
    name: '아이티공간 8층',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x6b7280,
    accent: 0x7fe3a0,
    links: {},
  },
  // 엘리베이터 안. 층 버튼을 눌러 1, 4, 7층으로 간다.
  elevator: {
    name: '엘리베이터',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x8a929c,
    accent: 0xbfe6ff,
    links: {},
  },
  // 8층과 옥상 사이의 바깥 계단. 블록은 놓을 수 없다.
  stairs: {
    name: '바깥 계단',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x8a9098,
    accent: 0x7fe3a0,
    links: {},
  },
  // 시작마을 주점을 고친 도박장
  casino: {
    name: '인생한방 도박장',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x7a1824,
    accent: 0xffc34d,
    links: {},
  },
  // 이름 없는 방(src/game/hush.ts)
  annex: {
    name: '???',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0xd9d4c8,
    accent: 0xc9b8ff,
    links: {},
  },
  // 4층 숨은 방(2026-11-27부터 따로 된 방, tower.ts HIDEOUT). 4층 바닥 끝 숨은 입구를 밟으면 온다.
  hideout: {
    name: '???',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x5a3e28,
    accent: 0xffd98a,
    links: {},
  },
  // 그 방의 발코니(2026-11-27). 맵 밖은 밤 도시 야경이다(src/game/cityView.ts).
  balcony: {
    name: '???',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x755740,
    accent: 0xffcf7a,
    background: '#05081a',
    links: {},
  },
  // 시작마을 빌라(2026-11-27, 디자인 세션 11 villa.json): 로비·엘리베이터·2층 복도·옥상·방 열. 공격은 다른 맵처럼 된다(2026-12-24).
  villa1: { name: '빌라 1층', floor: [], floorTop: BLOCK_TOP, color: 0xcfc6b4, accent: 0xffb37a, links: {} },
  villa_lift: { name: '엘리베이터', floor: [], floorTop: BLOCK_TOP, color: 0x8a929c, accent: 0xbfe6ff, links: {} },
  villa2: { name: '빌라 2층', floor: [], floorTop: BLOCK_TOP, color: 0xb9ae98, accent: 0xffb37a, links: {} },
  villa3: { name: '빌라 옥상', floor: [], floorTop: BLOCK_TOP, color: 0x5f8a62, accent: 0x8fd0ff, links: {} },
  ...(Object.fromEntries(
    VILLA_ROOMS.map((room): [VillaRoomId, MapInfo] => [
      villaRoomId(room),
      { name: `${room}호`, floor: [], floorTop: BLOCK_TOP, color: 0xd9d4c8, accent: 0xffb37a, links: {} },
    ]),
  ) as Record<VillaRoomId, MapInfo>),
  // 시작마을 단독주택 안(2026-12-18, homes.ts): 집마다 맵 하나. 공격은 다른 맵처럼 된다(2026-12-24).
  ...(Object.fromEntries(
    HOMES.map((h): [HomeId, MapInfo] => [h.id, { name: h.name, floor: [], floorTop: BLOCK_TOP, color: 0xd9d4c8, accent: 0xffb37a, links: {} }]),
  ) as Record<HomeId, MapInfo>),
  // 자료로 더한 건물 안 방(2026-12-24 건물 틀, cityRooms.ts). 공격 금지 맵이 아니다.
  ...(Object.fromEntries(
    CITY_ROOM_IDS.map((id): [CityRoomId, MapInfo] => {
      const room = CITY_ROOMS[id];
      return [id, { name: room.name, floor: [], floorTop: BLOCK_TOP, color: room.color ?? ROOM_LOOKS[room.look].tones[0], accent: 0xffb37a, links: {} }];
    }),
  ) as Record<CityRoomId, MapInfo>),
  // 캠프파이어 맵(2026-11-28, 디자인 세션 14 camp-map.json): 산속 밤하늘 아래 모닥불. 마을 광장 옆 산길 아치로 간다. 블록이 막힌다(공격은 2026-12-24부터 된다).
  campfire: { name: '캠프파이어', floor: [], floorTop: BLOCK_TOP, color: 0x3a3226, accent: 0xffb36a, background: '#04061a', links: {} },
  // 4층 발코니(2026-11-27, 비밀 아님). 맵 밖은 시간대마다 바뀌는 도시 풍경이다(src/game/cityViews.ts).
  balcony4: {
    name: '아이티공간 4층 발코니',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0xb89466,
    accent: 0xbfe6ff,
    links: {},
  },
  // 상점 안(2026-11-15 사용자 요청). 공격은 다른 맵처럼 된다(2026-12-24).
  // 노동청 안과 농협 안(2026-11-16 사용자 "둘 다 만들어"). 공격은 다른 맵처럼 된다(2026-12-24).
  labor: {
    name: '노동청',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x8a6a48,
    accent: 0xffd84d,
    links: {},
  },
  farmcoop: {
    name: '농협',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x8a6a40,
    accent: 0xf2d16b,
    links: {},
  },
  // 성형외과 안(2026-12-06 사용자 "마을에 성형외과를 하나 지어서, 거기서 의사선생님한테 말걸면 창이 뜨는거로"). 공격은 다른 맵처럼 된다(2026-12-24).
  clinic: {
    name: '성형외과',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0xd6e6e2,
    accent: 0x7fd6c4,
    links: {},
  },
  // 주방 안(2026-12-24 요리). 함께 쓰는 방이고 요리는 사람마다 따로 건다.
  kitchen: {
    name: '주방',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0xb8673f,
    accent: 0xffd27a,
    links: {},
  },
  // 대장간 안(2026-11-16). 공격은 다른 맵처럼 된다(2026-12-24).
  smithy: {
    name: '대장간',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x6b4a3a,
    accent: 0xff9a3c,
    links: {},
  },
  mart: {
    name: '상점',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0xd9d4c8,
    accent: 0xb58cff,
    links: {},
  },
  // 증권거래소 안
  exchange: {
    name: '증권거래소',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x2b3342,
    accent: 0xff6a5c,
    links: {},
  },
  rooftop: {
    name: '아이티공간 옥상',
    floor: [],
    floorTop: BLOCK_TOP,
    color: 0x9a9a96,
    accent: 0x8fd0ff,
    links: {},
  },
  // 예전 숲. 2026-11-13 사용자 요청으로 전쟁터가 됐다. 저장된 위치와 블록이 'forest'를 쓰므로 id는 그대로 둔다.
  // 손전등 시야(src/game/vision.ts)와 장애물 배치(src/game/battlefield.ts)가 이 맵에만 있다.
  forest: {
    name: '전쟁터',
    floor: [...CRACKED_DIRT, ...SCORCHED_DIRT, 0, 3],
    floorTop: BLOCK_TOP,
    color: 0x5a4a3a,
    accent: 0xff7a4d,
    links: { right: 'plains', top: 'snow' },
    dark: true,
  },
  quarry: {
    name: '채석장',
    floor: STONE,
    floorTop: BLOCK_TOP,
    color: 0x84948c,
    accent: 0xc9c4bc,
    links: { bottom: 'plains' },
    work: true,
  },
  // 광산(2026-12-25, game/mine.ts): 혼자 들어가는 곳이고 층마다 서버가 짠 모양으로 다시 그린다. 채석장 굴 입구로 드나든다.
  mine: {
    name: '광산',
    floor: STONE,
    floorTop: BLOCK_TOP,
    color: 0x5e452f,
    accent: 0xffc46b,
    links: {},
    mood: { color: 0x120c06, alpha: 0.32, background: '#0b0806' },
  },
  logging: {
    name: '벌목장',
    floor: CRACKED_DIRT,
    floorTop: BLOCK_TOP,
    color: 0xb08468,
    accent: 0x4fdc86,
    links: { bottom: 'plains' },
    work: true,
  },
  gathering: {
    name: '채집장',
    floor: FARMLAND,
    floorTop: BLOCK_TOP,
    color: 0x8a5a3c,
    accent: 0xf2a65a,
    links: { bottom: 'plains' },
    work: true,
  },
  fishing: {
    name: '낚시터',
    floor: GRASS,
    floorTop: BLOCK_TOP,
    color: 0xa5d04f,
    accent: 0x5fc8ff,
    links: { bottom: 'plains' },
    work: true,
    // 맵 바깥 풍경 그림(mapBackdrop.ts) 속 맵 자리 풀밭의 평균색: 바닥 풀밭이 투명해(workGround.ts fishingOverBackdrop) 그림을 읽는 동안·못 읽었을 때
    // 맵 자리에 이 색이 보인다. 그림을 깔면 그림 가장자리 평균색(MAP_BACKDROPS edge)으로 바뀐다(2026-12-03).
    background: SNOW ? '#d1dcd5' : '#9dbb3f',
  },
  // 던전은 시작마을 아래 "던전 입장" 포탈의 창에서 고른다. 위쪽 귀퉁이 포탈로 시작마을에 돌아간다.
  meadow: {
    name: '평원 던전',
    floor: GRASS,
    floorTop: BLOCK_TOP,
    color: 0x86b048,
    accent: 0x9df08f,
    links: { top: 'plains' },
    dungeon: true,
  },
  inferno: {
    name: '지옥 던전',
    floor: SCORCHED_DIRT,
    floorTop: BLOCK_TOP,
    color: 0x5a2418,
    accent: 0xff4a2a,
    links: { top: 'plains' },
    dungeon: true,
    mood: { color: 0x1a0207, alpha: 0.5, background: '#0b0305' },
  },
  // 모험 맵(2026-11-18). 모양, 바닥, 꾸밈, 포탈 자리는 디자인 세션 자료(adv-maps.json)를 읽는다(map.ts generateMap).
  // 나가는 포탈은 없다(마을로는 귀환과 BP 0뿐, 기획 3장). accent는 입구 맵 지역 포탈 색(디자인 세션 시안).
  // v5(2026-11-21, 디자인 adventure-maps-v5.md): 지역마다 맵 넷(들머리, 왼길, 오른길, 보스 마당). 바탕은 맵 자료 background, 색은 그 지역 지금 색(에이전트가 정함).
  // 이름은 장소 분위기에 맞춘 이름(2026-11-21 사용자 "맵이름도 분위기에 걸맞게 바꿔줘", 이름은 에이전트가 정함). 맵 자료 name('지역 + 번호')은 화면에 쓰지 않는다.
  // 바탕(빈 땅) 색은 2026-11-22 밝기 수정으로 디자인 adventure-brightness.md 4절 새 색이다(구름 정원은 그대로, 지옥 분위기 덮개 50% → 20%). 맵 자료 background는 예전 값이고 게임은 읽지 않는다.
  adv_gate: adventureInfo('모험 입구', 0x8a8f9e, 0xffffff, '#242b3a'),
  adv_1a: adventureInfo('어스름 들판', 0x86b048, 0x7fd36a, '#212c3a'),
  adv_1b: adventureInfo('덤불 샛길', 0x86b048, 0x7fd36a, '#212c3a'),
  adv_1r: adventureInfo('금빛 풀길', 0x86b048, 0x7fd36a, '#212c3a'),
  adv_1c: adventureInfo('괴수의 언덕', 0x86b048, 0x7fd36a, '#212c3a'),
  adv_2a: { ...adventureInfo('불길 어귀', 0x5a2418, 0xff4a2a, '#2c0b0e'), mood: { color: 0x1a0207, alpha: 0.2, background: '#2c0b0e' } },
  adv_2l: { ...adventureInfo('용암 굴길', 0x5a2418, 0xff4a2a, '#2c0b0e'), mood: { color: 0x1a0207, alpha: 0.2, background: '#2c0b0e' } },
  adv_2r: { ...adventureInfo('잿불 골짜기', 0x5a2418, 0xff4a2a, '#2c0b0e'), mood: { color: 0x1a0207, alpha: 0.2, background: '#2c0b0e' } },
  adv_2b: { ...adventureInfo('불꽃 제단', 0x5a2418, 0xff4a2a, '#2c0b0e'), mood: { color: 0x1a0207, alpha: 0.2, background: '#2c0b0e' } },
  adv_3a: adventureInfo('뿌리 어귀', 0x2f5a2a, 0x2f8a3a, '#132019'),
  adv_3l: adventureInfo('빈터 샛길', 0x2f5a2a, 0x2f8a3a, '#132019'),
  adv_3r: adventureInfo('가시 덤불길', 0x2f5a2a, 0x2f8a3a, '#132019'),
  adv_3: adventureInfo('고목의 뜰', 0x2f5a2a, 0x2f8a3a, '#132019'),
  adv_4a: adventureInfo('벼랑 어귀', 0x6a6a72, 0x9a9aa6, '#1e2633'),
  adv_4l: adventureInfo('바위 난간길', 0x6a6a72, 0x9a9aa6, '#1e2633'),
  adv_4r: adventureInfo('바람 벼랑길', 0x6a6a72, 0x9a9aa6, '#1e2633'),
  adv_4: adventureInfo('낭떠러지 끝', 0x6a6a72, 0x9a9aa6, '#1e2633'),
  adv_5a: adventureInfo('무지개 어귀', 0x8a8a96, 0xffffff, '#22222e'),
  adv_5l: adventureInfo('빛살 들판', 0x8a8a96, 0xffffff, '#22222e'),
  adv_5r: adventureInfo('빛무리 들판', 0x8a8a96, 0xffffff, '#22222e'),
  adv_5: adventureInfo('일곱 빛 제단', 0x8a8a96, 0xffffff, '#22222e'),
  adv_6a: adventureInfo('구름 계단', 0x8fd0ea, 0x8fd0ff, '#86bfe6'),
  adv_6l: adventureInfo('떠 있는 섬', 0x8fd0ea, 0x8fd0ff, '#86bfe6'),
  adv_6r: adventureInfo('구름 다리', 0x8fd0ea, 0x8fd0ff, '#86bfe6'),
  adv_6b: adventureInfo('하늘 정원', 0x8fd0ea, 0x8fd0ff, '#86bfe6'),
  adv_7a: adventureInfo('별빛 어귀', 0x3a4a8a, 0x6a5cff, '#141c46'),
  adv_7l: adventureInfo('은하 길', 0x3a4a8a, 0x6a5cff, '#141c46'),
  adv_7r: adventureInfo('별똥 언덕', 0x3a4a8a, 0x6a5cff, '#141c46'),
  adv_7: adventureInfo('두 별의 뜰', 0x3a4a8a, 0x6a5cff, '#141c46'),
  adv_8a: adventureInfo('어둠 굴 입구', 0x3a2a4a, 0x7a3aa8, '#0d0a13'),
  adv_8l: adventureInfo('보랏빛 굴길', 0x3a2a4a, 0x7a3aa8, '#0d0a13'),
  adv_8r: adventureInfo('메아리 굴길', 0x3a2a4a, 0x7a3aa8, '#0d0a13'),
  adv_8: adventureInfo('가장 깊은 그늘', 0x3a2a4a, 0x7a3aa8, '#0d0a13'),
  adv_9a: adventureInfo('심연 가장자리', 0x1f5a5a, 0x2fc8c0, '#0b2132'),
  adv_9l: adventureInfo('물안개 동굴', 0x1f5a5a, 0x2fc8c0, '#0b2132'),
  adv_9r: adventureInfo('가라앉은 폐허', 0x1f5a5a, 0x2fc8c0, '#0b2132'),
  adv_9b: adventureInfo('심연 밑바닥', 0x1f5a5a, 0x2fc8c0, '#0b2132'),
  adv_10a: adventureInfo('안개 늪 어귀', 0x3a6a30, 0x6fbf5a, '#14251b'),
  adv_10l: adventureInfo('외딴 섬길', 0x3a6a30, 0x6fbf5a, '#14251b'),
  adv_10r: adventureInfo('검은 웅덩이', 0x3a6a30, 0x6fbf5a, '#14251b'),
  adv_10b: adventureInfo('망령의 늪', 0x3a6a30, 0x6fbf5a, '#14251b'),
  adv_11a: adventureInfo('모래 언덕', 0x8a7a50, 0xe8d29a, '#2e2618'),
  adv_11l: adventureInfo('해골 구덩이', 0x8a7a50, 0xe8d29a, '#2e2618'),
  adv_11r: adventureInfo('모래 무덤', 0x8a7a50, 0xe8d29a, '#2e2618'),
  adv_11b: adventureInfo('백골 평원', 0x8a7a50, 0xe8d29a, '#2e2618'),
  adv_12a: adventureInfo('무너진 성문', 0x4a3a6a, 0x9a6ad8, '#1d1929'),
  adv_12l: adventureInfo('망루 회랑', 0x4a3a6a, 0x9a6ad8, '#1d1929'),
  adv_12r: adventureInfo('버려진 예배당', 0x4a3a6a, 0x9a6ad8, '#1d1929'),
  adv_12b: adventureInfo('저주받은 왕좌', 0x4a3a6a, 0x9a6ad8, '#1d1929'),
  adv_13a: adventureInfo('얼음 계곡', 0x2a3a7a, 0x5a7aff, '#15233a'),
  adv_13l: adventureInfo('서리 동굴', 0x2a3a7a, 0x5a7aff, '#15233a'),
  adv_13r: adventureInfo('용의 굴', 0x2a3a7a, 0x5a7aff, '#15233a'),
  adv_13b: adventureInfo('용의 둥지', 0x2a3a7a, 0x5a7aff, '#15233a'),
  adv_14a: adventureInfo('잿빛 분화구', 0x6a2a10, 0xff7a1a, '#2c0f08'),
  adv_14l: adventureInfo('검은 바위길', 0x6a2a10, 0xff7a1a, '#2c0f08'),
  adv_14r: adventureInfo('불벼락 능선', 0x6a2a10, 0xff7a1a, '#2c0f08'),
  adv_14b: adventureInfo('폭풍의 화구', 0x6a2a10, 0xff7a1a, '#2c0f08'),
};

function adventureInfo(name: string, color: Color, accent: Color, background: string): MapInfo {
  return { name, floor: GRASS, floorTop: BLOCK_TOP, color, accent, links: {}, adventure: true, background };
}

/** 모험 지역 맵 다음 지역 포탈 색(디자인 세션 시안: 빨강) */
const NEXT_PORTAL_COLOR = 0xff4a2a;

export function isDungeon(id: MapId): id is DungeonId {
  return MAPS[id].dungeon === true;
}

export function isAdventure(id: MapId): id is AdventureMapId {
  return MAPS[id].adventure === true;
}

/**
 * 지붕이 있는 건물 안이면 true, 하늘이 보이는 바깥이면 false(2026-12-06 사용자 "작업장, 대장간 등... 건물안은 눈이 안와야한다", PM이 맵마다 나눔).
 * 크리스마스에 내리는 눈(GameScene.syncSnow)은 false인 맵에만 내린다. 모험 맵은 따로 빼서 여기 없다.
 * 맵을 더하면 여기에도 꼭 적는다(빠지면 타입 검사가 막는다).
 */
export const INDOOR: Record<Exclude<MapId, AdventureMapId>, boolean> = {
  // 바깥: 시작마을, 설원, 농장, 전쟁터, 작업장 넷, 던전 둘, 바깥 계단, 옥상 둘, 발코니 둘, 캠프파이어, 높낮이가 있는 맵(hillMaps.ts)
  plains: false,
  snow: false,
  farm: false,
  forest: false,
  quarry: false,
  mine: true,
  logging: false,
  gathering: false,
  fishing: false,
  meadow: false,
  inferno: false,
  stairs: false,
  rooftop: false,
  villa3: false,
  balcony4: false,
  balcony: false,
  campfire: false,
  ...(Object.fromEntries(HILL_MAP_IDS.map((id): [HillMapId, boolean] => [id, false])) as Record<HillMapId, boolean>),
  // 건물 안: 아이티공간 층, 엘리베이터 둘, 시작마을 가게와 관청, 빌라 복도와 방
  tower1: true,
  tower4: true,
  tower7: true,
  tower8: true,
  elevator: true,
  villa_lift: true,
  casino: true,
  exchange: true,
  mart: true,
  smithy: true,
  labor: true,
  farmcoop: true,
  clinic: true,
  kitchen: true,
  annex: true,
  hideout: true,
  villa1: true,
  villa2: true,
  ...(Object.fromEntries(VILLA_ROOMS.map((room): [VillaRoomId, boolean] => [villaRoomId(room), true])) as Record<VillaRoomId, boolean>),
  ...(Object.fromEntries(HOME_IDS.map((id): [HomeId, boolean] => [id, true])) as Record<HomeId, boolean>),
  ...(Object.fromEntries(CITY_ROOM_IDS.map((id): [CityRoomId, boolean] => [id, true])) as Record<CityRoomId, boolean>),
};

/** 지붕이 있는 건물 안 맵인가(모험 맵은 false) */
export function isIndoor(id: MapId): boolean {
  return !isAdventure(id) && INDOOR[id];
}

/**
 * 시작마을 '모험하기' 포탈(2026-11-17, 2026-12-13부터 오른쪽 길 끝 (63, 49), 기획 docs/balance/dungeon-rework.md 14장). 예전에는 던전 입장 포탈이었고,
 * 기존 던전 입구는 동굴(CAVE)로 옮겼다. 밟으면 모험 창이 열리고, 모험 필드에서 돌아오면 이 앞에 선다(배포 2).
 * 포탈 색은 예전 던전 입장 빨강을 그대로 둔다(에이전트가 정함).
 */
export const ADVENTURE_GATE = {
  // 2026-12-11 넓히기 5B: 예전 아래 귀퉁이 (45, 45)에서 새 귀퉁이 (63, 63)으로(기획 3절). 2026-12-13 오른쪽 길 끝 (63, 49)로(PLAINS_PORTALS).
  door: { x: PLAINS_PORTALS.adventure.x, y: PLAINS_PORTALS.adventure.y },
  landing: PLAINS_PORTALS.adventure.landing,
  name: '모험하기',
  accent: 0xff5a5a,
};

/**
 * 예전 모험의 입구(2026-12-29, 사용자 "입구를 원정 하나로 모으고, 예전 모험은 야영지 안의 문으로 옮긴다"): 원정대 야영지 서쪽 안쪽 구석.
 * 야영지가 설 때(서버 설정 trip.on)만 GameScene.raiseTripGate가 세우고, 그때 길 끝의 '모험하기' 포탈은 동료 원정을 연다. 원정이 꺼져 있으면
 * 이 포탈은 없고 길 끝 포탈이 예전처럼 모험 창을 연다.
 */
export const OLD_ADVENTURE_PORTAL: Portal = { x: 52, y: 42, to: 'adventure', label: '예전 모험', old: true, landing: { x: 52, y: 43 } };

let campStands = false;
/** 야영지가 서는 서버면 부른다. 예전 모험에서 돌아와 서는 칸이 야영지의 포탈 앞이 된다. */
export function setCampStands() {
  campStands = true;
}

/**
 * 기존 던전 입구인 동굴(2026-11-17, 사용자가 디자인 세션 시안 "후보 2: 상점·증권거래소 사이"를 고름, 공유 노트 adventure-cave.md).
 * 땅 4×4, 문이 오른쪽 면이라 문 칸은 (x + 4, y + 1)이고 성을 두르는 길 왼쪽 변을 본다. 길과 나무는 바꾸지 않았다.
 * 문 앞 칸이 '던전 입장' 포탈이고 타면 던전 고르는 창이 열린다. 던전에서 돌아오면 이 앞에 선다. 포탈 색은 예전 던전 빨강이다.
 */
export const CAVE = {
  sprite: 'cave-x' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (9, 27)에서 서쪽 산길 옆 (1, 25)로. 문 칸·도착 칸은 건물과 같이 옮김
  x: 1,
  y: 25,
  w: 4,
  d: 4,
  door: { x: 5, y: 26 },
  landing: { x: 7, y: 27 },
  name: '던전 입장',
  accent: 0xff5a5a,
};

export const DEFAULT_MAP: MapId = 'plains';

/** 평원 위쪽 귀퉁이의 노동청 건물. 문 앞 칸이 포탈이다. */
export const OFFICE = {
  sprite: 'inn' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (5, 5)에서 옮겼다. B2 자리 (11, 3)은 기본 방향에서 문이 빌라 뒤로 가려
  // 금융가 위 귀퉁이 (4, 0)으로 했다(제가 정한 것, 네 방향 가림 검사). landing은 문 앞 칸(옛 도착 칸은 이제 쓰지 않음)
  x: 4,
  y: 0,
  w: 4,
  d: 4,
  door: { x: 8, y: 1 },
  landing: { x: 8, y: 1 },
  name: '노동청',
  accent: 0xffd84d,
};

/**
 * 시작마을 왼쪽 위의 아이티공간. 정문 앞 칸이 포탈이고, 타면 건물 1층으로 들어간다.
 * 2026-11-28 마을 가운데(18, 18)에서 옮김(사용자 "후보 2에서 왼쪽 위로 살짝, 노동청이랑 겹치지 않게", 디자인 세션 14 campfire.json chosen.castle). 안의 층은 그대로다.
 */
export const CASTLE = {
  sprite: 'castle' as const,
  x: 0,
  y: 11,
  w: 11,
  d: 11,
  door: { x: 11, y: 16 },
  landing: { x: 13, y: 17 },
  name: '아이티공간',
  accent: 0xff7ad9,
};

/**
 * 시작마을 왼쪽의 상점. 문 앞 칸이 포탈이고, 타면 상점 안(mart 맵)으로 들어간다(2026-11-15 사용자 요청 "상점도 건물 내부로 들어가서").
 * 사고파는 것은 안의 계산대 앞 창구에서 한다(src/game/shopRooms.ts).
 * 2026-11-28 입구를 광장 쪽 오른쪽 앞 면 가운데(옛 셔터 자리)로 옮겼다(사용자 "상점 같은경우 입구를 찾기가 너무 어렵다", "안 A",
 * 디자인 세션 13 doors-npc/final/shop-fix/shop-fix.json): 문 앞 칸 (9, 32), 문 칸 (8, 32). 옛 문 앞 칸 (3, 38)은 문이 아니다.
 * landing은 예전 도착 칸 (4, 40)이다(나무·꽃 흩는 자리를 그대로 비우려고 둠, VillageDoor.old).
 */
export const SHOP = {
  sprite: 'villa' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (3, 30)에서 시장 어귀 (38, 24)로. 문은 같은 면 같은 자리(문 칸 (43, 26))
  x: 38,
  y: 24,
  w: 6,
  d: 8,
  door: { x: 44, y: 26 },
  landing: { x: 44, y: 26 },
  name: '상점',
  accent: 0xb58cff,
};

/**
 * 대장간(2026-11-16, 사용자 "새 건물 + 포탈"). 성 아래쪽 길 너머 잔디밭(전쟁터 길과 던전 길 사이)에 선 벽돌 공방이다.
 * 자리는 디자인 세션이 포탈·안내판을 가리지 않게 골랐다(PM을 거쳐 사용자가 "같이 넣기"로 정함, 공유 노트 occlusion.md).
 * 그림은 디자인 세션이 그렸고(public/sprites/smithy.png, 땅 4×4), 문은 왼쪽 면 gx 1~2라 문 칸은 (x + 1, y + 4)다.
 * 문 앞 칸이 포탈이고, 타면 대장간 안(smithy 맵)으로 들어간다. 사고, 강화하고, 파는 것은 안의 창구에서 한다.
 */
export const SMITHY = {
  sprite: 'smithy' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (22, 36)에서 공방가로. B2 자리 (5, 29)는 기본 방향에서 동굴 포탈을 가려
  // 한 칸 왼쪽 아래 (4, 30)으로 했다(제가 정한 것, 네 방향 가림 검사)
  x: 4,
  y: 30,
  w: 4,
  d: 4,
  door: { x: 5, y: 34 },
  landing: { x: 5, y: 34 },
  name: '대장간',
};

/**
 * 시작마을 빌라(2026-11-27, 디자인 세션 11 villa.json 2판): '농장 가는 길' 표지판 위 잔디밭의 나무 둘(소나무 (29, 4)·참나무 (23, 7))을 빼고
 * 8 × 6칸 건물을 세웠다(사용자 "둘 다 빼고 그 자리에"). 현관은 광장 쪽 앞 왼쪽 면이고 문 앞 칸이 포탈이다.
 * 2026-12-06 (21, 2)에서 화면 왼쪽 위로 네 칸(−x 4) 옮겼다(사용자 "빌라를 왼쪽위로 몇칸을 더 올리고, 빌라와 농협 사이에 성형외과를 둔다", PM 전달).
 * 칸 수는 코드 세션이 정했다: 세 칸이면 성형외과와 한 칸만 떨어져 빌라 오른쪽 앞 귀퉁이·산울타리에 붙어 보이고, 다섯 칸이면 노동청 길(x 14~15)에 붙는다.
 * 네 칸이어도 왼쪽 끝이 플레이어 가로등 (14, 5)를 가리지 않는다(화면 확인). 앞뜰(산울타리·벤치, village.ts)과 현관 길도 같이 옮겼다.
 * landing(옛 도착 칸, 나무·꽃 흩는 자리만 비움)도 같이 옮겼다.
 */
export const VILLA = {
  sprite: 'villa/house' as const,
  x: 17,
  y: 2,
  w: 8,
  d: 6,
  door: { x: 20, y: 8 },
  landing: { x: 21, y: 10 },
  name: '빌라',
};

/** 대장간 안 창구 포탈 */
const FORGE_INFO = { name: '대장간', accent: 0xff9a3c };

/** 시작마을 오른쪽 귀퉁이 주점(tavern)의 오른쪽 벽 문. 문 앞 칸이 포탈이고, 타면 도박장으로 들어간다. 맵 끝이라 벽을 따라 비껴 선다. */
export const CASINO_DOOR = { door: { x: 41, y: 38 }, landing: { x: 43, y: 38 } };

/** 주점(도박장) 건물 자리. 오른쪽 벽에 그려진 문이 CASINO_DOOR다. */
export const TAVERN = { sprite: 'tavern' as const, x: 37, y: 36, w: 4, d: 4, name: downMoved() ? '주점' : '인생한방 도박장' };

// 귀퉁이 포탈 길 안내판 셋(GUIDEPOSTS: '농장 가는 길 ↗', '↙ 전쟁터 가는 길', '모험하기 ↘', 2026-11-15)은
// 2026-11-28 뺐다(사용자 "모험하기, 농장가는 길 과같은 표지판은 이제 없앤다"). 그 칸 (31, 11)·(16, 36)·(31, 40)은 빈 땅이다.

/**
 * 광장 오른쪽 잔디밭의 명예의 전당 간판. 앞 칸이 포탈이고, 타면 레벨 순위 창이 열린다.
 * 2026-11-12에 광장 안(32, 21)에서 옮겼다(사용자 요청 "중앙 메인 건물과 너무 겹침"). 아래 게시판과 나란히 선다.
 */
export const FAME = {
  sprite: 'board' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (37, 20)에서 상점 앞으로. B2 자리 (35, 25)는 기본 방향에서 상점 건물 뒤라
  // 상점 문 (44, 26)에서 세 칸 위 (44, 23)으로 했다(제가 정한 것, 네 방향 가림 검사. 게시판과 문 양쪽에 같은 거리)
  x: 44,
  y: 23,
  door: { x: 45, y: 24 },
  landing: { x: 45, y: 25 },
  name: '명예의 전당',
  accent: 0xfff1b8,
};

/**
 * 누구나 글을 쓰는 게시판(2026-11-12 사용자 요청 "마을 중앙에 누구나 글을 쓰는 게시판", 같은 날 이름을 "게시판"으로).
 * 처음엔 광장 안(32, 26)이었는데 아이티공간과 겹쳐 보여 광장 오른쪽 잔디밭, 명예의 전당 아래로 옮겼다.
 * 앞 칸이 포탈이고, 타면 게시판 창이 열린다.
 */
export const BOARD = {
  sprite: 'board' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (37, 25)에서 상점 앞으로. B2 자리 (35, 28)은 기본 방향에서 상점 건물 뒤라
  // 상점 문 (44, 26)에서 세 칸 아래 (44, 29)로 했다(제가 정한 것, 네 방향 가림 검사. (44, 28)은 상점 문을 반쯤 가림)
  x: 44,
  y: 29,
  door: { x: 45, y: 30 },
  landing: { x: 45, y: 31 },
  name: '게시판',
  accent: 0x9fe0ff,
};

/**
 * 증권거래소(2026-11-12 사용자 요청 "증권거래소 건물에서 주식을 사고판다"). 게시판 아래쪽 잔디밭에 선다.
 * 기둥이 선 정면(왼쪽 아래 면) 가운데 문 앞 칸이 포탈이고, 타면 거래소 안(exchange 맵)으로 들어간다.
 * 거래는 안의 종목 창구에서 한다(2026-11-12 사용자 요청 "도박장처럼 안에 들어가서 거래").
 */
export const EXCHANGE = {
  sprite: 'exchange' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (26, 34)에서 금융가 (14, 12)로
  // 2026-12-18 사용자 "증권거래소가 위의 노동청과 아이티공간 건물을 묘하게 가리는것이 마음에 안드는것이다. 더 내린다": (14, 12)에서 정원 위쪽 (26, 31)로
  // (네 방향 모두 노동청·아이티공간·빌라를 가리지 않는 가장 가까운 자리, 사용자가 사진을 보고 고름). 옛 자리에는 단독주택 10
  x: 26,
  y: 31,
  w: 6,
  d: 6,
  door: { x: 28, y: 37 },
  landing: { x: 28, y: 37 },
  name: '증권거래소',
};

/**
 * 캠프파이어 맵으로 가는 산길 입구(2026-11-28 사용자 "광장 옆 산길 입구 (추천)", 디자인 세션 14 campfire.json chosen.trail).
 * 2026-12-04 사용자 "캠핑장으로 가는길을 다른곳으로 옮긴다"로 마을 서쪽 끝 숲(아이티공간과 상점 사이, 맵 가장자리)으로 옮겼다(디자인 6판 center4.always.trail).
 * 아치(1×2칸, 막음) 바로 앞 두 칸이 숨은 포탈이고, 캠프파이어 맵에서 돌아오면 오솔길 위 back에 선다(캠프파이어 맵 쪽 도착 칸 (23, 28)은 그대로).
 */
export const CAMP_TRAIL = {
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): 아치를 (0, 24)에서 산길 남쪽 (0, 32)로
  arch: { x: 0, y: 32 },
  triggers: [
    { x: 1, y: 32 },
    { x: 1, y: 33 },
  ],
  back: { x: 3, y: 33 },
};

/**
 * 농협(2026-11-15 사용자 요청 "시작마을에 농협 건물, 땅과 씨앗을 산다"). 농장으로 가는 길 옆 오른쪽 잔디밭에 선 초가집이고(2026-11-15 건물을 네 방향으로 고루 나누며 옮김),
 * 앞 왼쪽 면 가운데 문 앞 칸이 포탈이라 타면 농협 창이 열린다. 자리와 그림(마을 에셋의 초가집)은 에이전트가 정했다.
 */
export const COOP = {
  sprite: 'thatched' as const,
  x: 37,
  y: 5,
  w: 4,
  d: 4,
  door: { x: 38, y: 9 },
  landing: { x: 39, y: 11 },
  name: '농협',
  accent: 0xf2d16b,
};

/**
 * 성형외과(2026-12-06 사용자 "꾸미기창은 마을에 성형외과를 하나 지어서, 거기서 의사선생님한테 말걸면 창이 뜨는거로", PM 전달).
 * 2026-12-06 같은 날 농협 오른쪽 (41, 5)에서 빌라와 농협 사이 (27, 3)으로 옮겼다(사용자 "빌라를 왼쪽위로 몇칸을 더 올리고, 빌라와 농협 사이에 성형외과를 둔다", PM 전달).
 * 농장 길(x 32~33) 서쪽, 빌라와 두 칸(x 25~26) 띄워 선다. 앞면 줄(y 6)은 빌라 앞면(y 7)보다 한 줄 뒤다. 문은 앞 왼쪽 면 둘째 칸이라 문 칸은 (28, 6), 문 앞 칸은 (28, 7)이고,
 * 문 앞에서 농장 길까지 두 칸 폭 돌길(village.ts)이 난다. 자리는 코드 세션이 정했다: 운영 DB에 놓인 블록이 없는 칸(플레이어 가로등 (31, 7)은 그 돌길이 농장 길과 만나는 끝에 그대로 남음),
 * 포탈·문(빌라 문 x - y 13, 농협 문 x - y 29, 농장 포탈 x - y 45)이 이 건물에 가리지 않는 자리(이 건물은 x - y 20~28, 뒤쪽에는 맵 끝 잔디뿐).
 * landing은 예전 도착 칸이 없어 문 앞 칸을 그대로 둔다(VillageDoor.old, 나무·꽃 흩는 자리만 비움).
 */
export const CLINIC = {
  sprite: 'clinic' as const,
  // 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (27, 3)에서 한 칸 왼쪽 위 (26, 2)로
  x: 26,
  y: 2,
  w: 4,
  d: 4,
  door: { x: 27, y: 6 },
  landing: { x: 27, y: 6 },
  name: '성형외과',
};

/**
 * 주방(2026-12-24 요리, 기획 life-plan 4장). 농협 동쪽 텃밭 자리 (43, 5) 4×4이고, 문은 오른쪽 앞 면(+x) 셋째 칸이라 문 칸은 (46, 7), 문 앞 칸은 (47, 7)이다.
 * 문 앞 한 칸(보도블록)에서 장터 큰길(x 48~50)로 나온다. 그림은 ChatGPT가 그린 네 방향(2026-12-24 다시 그림, 공유 노트 kitchen-house-v2)이고 단독주택과 같은 방법으로 줄였다.
 * landing은 예전 도착 칸이 없어 문 앞 칸을 그대로 둔다(성형외과와 같음).
 */
export const KITCHEN = {
  sprite: 'kitchen/house-x' as const,
  x: 43,
  y: 5,
  w: 4,
  d: 4,
  door: { x: 47, y: 7 },
  landing: { x: 47, y: 7 },
  name: '주방',
};
/** 자료로 더한 건물의 엘리베이터 칸(cityRooms.ts RoomDef.lift) */
const LIFT_INFO = { name: '엘리베이터', accent: 0xbfe6ff };

/** 거래소 안 종목 창구 포탈. 이름은 포탈마다 종목 이름(label)을 쓴다. */
const TRADE_INFO = { name: '매매 창구', accent: 0xffd84d };

/**
 * 마을 건물 출입문(2026-11-28 사용자 "모든 맵에서 포탈 대신 출입문으로 들어간다", 그림과 값은 디자인 세션 13 doors-npc.json villageDoors).
 * 걸어서 지나가는 문(Portal.door)이다. 건물 상수의 door(예전 포탈 칸)가 문 앞 칸(front)이고, 거기서 건물 쪽(walkIn)으로 한 칸이 문 칸(건물 바닥 칸)이다.
 * 문 그림은 건물 그림에 그려진 문 자리에 얹는 여닫힘 네 장(0번 = 건물 그림과 같은 픽셀)이고, 건물처럼 16px 띠로 잘라
 * 그 띠의 건물 깊이 + 0.001에 둔다(GameScene.showVillageBuilding). 건물이 반투명해질 때 같이 반투명해진다.
 * old는 예전 도착 칸(건물 상수의 landing)이다. 이제 거기 서지 않지만 나무·꽃을 흩는 자리(village.ts)가 바뀌지 않게 계속 비운다.
 */
export interface VillageDoor {
  to: TowerId;
  building: { sprite: string; x: number; y: number };
  front: { x: number; y: number };
  walkIn: { dx: number; dy: number };
  old: { x: number; y: number };
  /** 문 그림 한 장 크기(px). 여닫힘 그림이 없는 문(단독주택, 2026-12-18)은 셋 모두 없고 건물 그림에 그려진 문 그대로다. */
  frame?: { w: number; h: number };
  /** 건물 그림 왼쪽 위에서 문 그림 왼쪽 위까지(px) */
  art?: { x: number; y: number };
  /** 그림(doors/village-doors)에서 이 건물 줄의 y(px). 줄 안에 장 네 개가 가로로 있다. */
  row?: number;
  /** 여닫힘 그림 묶음. 적지 않으면 doors/village-doors(언덕 방식 맵의 건물이 제 그림을 쓸 때, hillMaps.ts HillDoor.swing) */
  sheet?: string;
  /** 누르는 자리를 변을 따라 옮기는 만큼(px, hillMaps.ts HillDoor.nudge) */
  nudge?: number;
}

/** 농장 거리의 큰 축사(동쪽 큰길 북쪽 빈터). 목장으로 들어간다. */
export const BARN = { sprite: 'ranch/place/barn', name: '목장', x: 56, y: 16, w: 7, d: 5 } as const;

const villageDoor = (
  to: TowerId,
  building: { sprite: string; x: number; y: number; door: { x: number; y: number }; landing: { x: number; y: number } },
  walkIn: VillageDoor['walkIn'],
  frame: VillageDoor['frame'],
  art: VillageDoor['art'],
  row: number,
): VillageDoor => ({ to, building: { sprite: building.sprite, x: building.x, y: building.y }, front: building.door, walkIn, old: building.landing, frame, art, row });

// 2026-12-07 시작마을 후속: 새 건물 그림(2026-12-06 ChatGPT)에 그려진 문 자리에 맞춰 다시 만든 여닫힘 네 장
// (art-source/village-follow/make_doors.py: 두 짝 문은 짝마다 안쪽으로 좁아지며 열리고, 유리 문은 옆으로 밀린다. 안쪽 색은 그 건물 창의 불빛 색, 제가 정한 것).
// art는 기본 그림(회전 0) 왼쪽 위에서 문 그림 왼쪽 위까지다. 문이 보이는 다른 한 방향 그림은 기본 그림의 좌우 거울이라 같은 장을 뒤집어 쓴다(GameScene.showVillageBuilding).
export const VILLAGE_DOORS: readonly VillageDoor[] = [
  villageDoor('mart', SHOP, { dx: -1, dy: 0 }, { w: 20, h: 37 }, { x: 171, y: 116 }, 0),
  villageDoor('smithy', SMITHY, { dx: 0, dy: -1 }, { w: 17, h: 31 }, { x: 29, y: 96 }, 37),
  villageDoor('labor', OFFICE, { dx: -1, dy: 0 }, { w: 15, h: 23 }, { x: 93, y: 114 }, 68),
  villageDoor('farmcoop', COOP, { dx: 0, dy: -1 }, { w: 14, h: 28 }, { x: 25, y: 66 }, 91),
  // 거래소, 도박장, 성형외과를 번화가로 옮기면(downSite.ts) 시작마을의 문은 없다. 주점 건물은 남고 문만 닫힌다.
  // 주점 건물의 문(2026-12-25): 도박장을 옮겼으면 주점 안(rooms/town.ts tavern)으로, 아니면 예전처럼 도박장으로 들어간다. 문 자리와 그림은 같다.
  villageDoor(downMoved() ? 'tavern' : 'casino', { ...TAVERN, ...CASINO_DOOR }, { dx: -1, dy: 0 }, { w: 17, h: 30 }, { x: 91, y: 91 }, 119),
  ...(downMoved() ? [] : [villageDoor('exchange', EXCHANGE, { dx: 0, dy: -1 }, { w: 22, h: 43 }, { x: 39, y: 178 }, 149)]),
  villageDoor('tower1', CASTLE, { dx: -1, dy: 0 }, { w: 31, h: 41 }, { x: 244, y: 277 }, 192),
  // 빌라를 다른 맵으로 옮기면(villaSite.ts) 시작마을의 문은 없다.
  ...(villaSite() ? [] : [villageDoor('villa1', VILLA, { dx: 0, dy: -1 }, { w: 17, h: 34 }, { x: 82, y: 163 }, 291)]),
  ...(downMoved() ? [] : [villageDoor('clinic', CLINIC, { dx: 0, dy: -1 }, { w: 14, h: 25 }, { x: 24, y: 62 }, 266)]),
  // 주방(2026-12-24): 문 장은 디자인 세션 15의 house-r-door-frames(0장이 건물 그림의 닫힌 문과 같다)
  villageDoor('kitchen', KITCHEN, { dx: -1, dy: 0 }, { w: 16, h: 31 }, { x: 86, y: 66 }, 233),
  // 큰 축사(2026-12-29): 여닫힘 그림 없이 그려진 문 그대로다. 닫혀 있으면 문 포탈만 없다(portalsOf).
  { to: 'ranch', building: { sprite: BARN.sprite, x: BARN.x, y: BARN.y }, front: RANCH_DOOR, walkIn: { dx: 0, dy: -1 }, old: RANCH_DOOR },
  // 단독주택 10채(2026-12-18, homes.ts): 여닫힘 그림 없이 걸어서 지나가는 문
  ...HOMES.map((h): VillageDoor => ({ to: h.id, building: { sprite: h.sprite, x: h.x, y: h.y }, front: h.door, walkIn: h.walkIn, old: h.landing })),
];

/** 마을 건물 문 포탈: 문 칸이 x·y, 문 앞 칸이 landing */
function villageDoorPortal({ to, front, walkIn }: VillageDoor): Portal {
  return { x: front.x + walkIn.dx, y: front.y + walkIn.dy, to, door: true, landing: front };
}

export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && Object.hasOwn(MAPS, value);
}

export interface Portal {
  x: number;
  y: number;
  /** 'office', 'dungeon', 'adventure', 'coop', 'shop', 'forge-shop', 'forge-anvil', 'counter', 'fame', 'board', 'trade', 'panel'과 도박장 게임은 맵을 옮기지 않고 창을 연다. */
  to: MapId | 'office' | 'dungeon' | 'adventure' | 'coop' | 'shop' | 'forge-shop' | 'forge-anvil' | 'counter' | 'fame' | 'board' | 'trade' | 'panel' | typeof LIFT | GameId;
  /** 야영지의 '예전 모험' 포탈(OLD_ADVENTURE_PORTAL). 길 끝 표지의 이름을 쓰지 않는다. */
  old?: true;
  /** 포탈 위에 띄울 이름. 없으면 가는 곳의 이름이다. */
  label?: string;
  /** 이름표를 달지 않는다(두 칸짜리 문의 둘째 칸). */
  quiet?: boolean;
  /**
   * 걸어서 지나가는 문(2026-11-27, 빈방 ↔ 발코니): x·y는 문 칸(벽 칸), landing은 문 앞 바닥 칸이다. 포탈 그림·이름표가 없고 밟아서 타지 않는다.
   * 문 앞 칸에서 문 쪽으로 걸으면 문이 열리고 한 걸음 들어가며 맵이 바뀐다(GameScene.startDoorPass, src/game/walkDoor.ts).
   */
  door?: true;
  /** 건물 안에서 바깥으로 나가는 문(앞 변 발판 앞에 선 두 짝 문, tower.ts exitDoorPortals·cityRooms.ts). 시작마을이 아닌 맵으로 나가는 문도 같은 그림과 발판을 쓴다. */
  front?: true;
  /** 숨은 입구(2026-11-27, 4층 숨은 방): 그림·이름표·미니맵 점이 없고, 밟으면 탄다. */
  secret?: true;
  /** 길 끝의 빛기둥(2026-12-27 사용자 "전부다 포탈있도록"): 그림이 없는 길 끝 칸들 가운데 이것을 켠 한 칸에만 포탈 그림, 이름표, 미니맵 점이 있다. */
  light?: true;
  /** 걸어서 이어지는 맵의 길 끝(2026-12-19, mapLinks.ts): 소리 없이 넘어가고 누르던 방향 그대로 이어 걷는다. arrive는 상대 맵에서 서는 칸이다. */
  edge?: true;
  arrive?: { x: number; y: number };
  /** 밟으면 이 포탈을 타는 다른 칸(길 폭만큼, world.ts crossingAt). 그림과 이름표는 x·y 한 곳에만 있다. */
  gate?: readonly { x: number; y: number }[];
  /** 포탈 색. 없으면 가는 곳의 색이다. */
  color?: Color;
  /**
   * 모험 맵 포탈(adventureMaps.ts): 보스방 옆 다음 지역 포탈('next')만 이번 판에 그 지역 보스를 잡았을 때 보인다(서버 run_bosses).
   * 입구 맵 포탈('zone', 평원 1로 하나), 같은 지역 다음 맵('next_map')·앞 맵('prev_map'), 지역 첫 맵의 앞 지역 포탈('prev_zone')은 늘 열려 있다.
   * 평원 1의 높은 지역 포탈('jump', 한쪽으로만)은 이번 판에 그 칸의 수문장을 이겼을 때 선다(2026-11-19 사용자). 'gate'(화산 폭풍 1 → 입구)는 2026-11-19 뺐다.
   * 가는 곳은 맵 v8(2026-11-25)부터 벼랑 어귀(adv_4a)이고, 그 앞은 화산 폭풍 1이었다.
   */
  adventure?: 'zone' | 'link' | 'next' | 'next_map' | 'prev_map' | 'prev_zone' | 'jump' | 'gate';
  /** 이 포탈 근처에서 플레이어가 서는 칸 */
  landing: { x: number; y: number };
}

function portalAt(corner: Corner, to: MapId): Portal {
  const { x, y, inX, inY } = CORNERS[corner];
  return { x, y, to, landing: { x: x + inX * LANDING_ALONG, y: y + inY * LANDING_ACROSS } };
}

/**
 * 모험 맵 포탈 자리 전부(맵 자료). 보일지는 GameScene이 서버 값으로 고른다(열린 지역, 잡은 보스).
 * 모험 맵에서는 나와서 서는 칸이 늘 그 맵 입구라 landing은 포탈 칸 그대로 둔다.
 */
/**
 * v5 포탈(2026-11-21, 디자인 adventure-maps-v5.md 6절)의 화면 종류: link는 need로 나눈다. boss는 예전 '다음 지역'(next, 이번 판 지역 보스를 잡으면 보임, 빨강),
 * gate는 예전 '높은 지역'(jump, 이번 판 수문장을 이기면 보임), 비우면 늘 보이는 'link'(가는 맵 색). 서버 adventure_move도 같은 need를 본다.
 */
function portalKind(p: AdvPortalSpot): NonNullable<Portal['adventure']> {
  if (p.kind !== 'link') return p.kind;
  return p.need === 'boss' ? 'next' : p.need === 'gate' ? 'jump' : 'link';
}

function adventurePortals(id: AdventureMapId): Portal[] {
  return (advMap(id)?.portals ?? []).flatMap((p): Portal[] => {
    if (!isMapId(p.to)) return [];
    const kind = portalKind(p);
    // 글씨는 '→ 가는 맵 이름'만(v5, 디자인 확인 도구 view.js와 같음). 다음 지역 포탈만 빨강.
    const color = kind === 'next' ? { color: NEXT_PORTAL_COLOR } : {};
    return [{ x: p.x, y: p.y, to: p.to, landing: { x: p.x, y: p.y }, adventure: kind, ...color }];
  });
}

export function portalsOf(id: MapId): Portal[] {
  if (isTower(id)) return FLOORS[id].portals;
  if (isAdventure(id)) return adventurePortals(id);
  // 시작마을 농장·전쟁터 포탈은 2026-12-11 넓히기 5B로 귀퉁이 (63, 0)·(0, 63)에 갔다가 2026-12-13 길 끝 (63, 27)·(10, 63)으로 옮겼다(PLAINS_PORTALS). 뒷산 포탈은 귀퉁이가 아니라 아래에서 따로 넣는다.
  const portals = (Object.entries(MAPS[id].links) as [Corner, MapId][]).map(([corner, to]): Portal => {
    const own = isHillMap(id) ? hillMap(id).portal : undefined;
    if (own) return { ...own, to };
    if (id !== 'plains' || (to !== 'farm' && to !== 'forest')) return portalAt(corner, to);
    const { x, y, landing } = PLAINS_PORTALS[to];
    return { x, y, to, landing: { ...landing }, gate: PLAINS_GATES[to] };
  });
  // 언덕 방식 맵의 건물 문(2026-12-24, cityBuildings.ts)은 길 끝 포탈 뒤에 둔다(첫 포탈이 일어나는 칸이라 차례를 바꾸지 않음).
  if (isHillMap(id)) portals.push(...edgePortals(id), ...hillDoorPortals(id));
  if (id === 'farm') portals.push(...edgePortals(id));
  if (id === 'plains') {
    // 걸어서 이어지는 길 끝(mapLinks.ts TOWN_LINKS). 집이 있는 동네와 과수원으로 간다.
    portals.push(...edgePortals(id));
    // 건물 아홉 곳은 걸어서 지나가는 출입문이다(2026-11-28, VILLAGE_DOORS, 2026-12-06 성형외과를 더함). 창을 여는 간판·동굴·모험하기는 그대로 포탈이다.
    for (const door of VILLAGE_DOORS) if (door.front !== RANCH_DOOR || ranchOpen()) portals.push(villageDoorPortal(door));
    portals.push({ ...FAME.door, to: 'fame', landing: FAME.landing });
    portals.push({ ...BOARD.door, to: 'board', landing: BOARD.landing });
    portals.push({ ...ADVENTURE_GATE.door, to: 'adventure', landing: ADVENTURE_GATE.landing, gate: PLAINS_GATES.adventure });
    portals.push({ ...PLAINS_PORTALS.backhill, to: 'backhill', gate: PLAINS_GATES.backhill });
    portals.push({ ...CAVE.door, to: 'dungeon', landing: CAVE.landing });
    // 캠프파이어 맵으로 가는 산길 아치 앞 두 칸(밟으면 넘어감). 빛기둥은 첫 칸에만 선다.
    CAMP_TRAIL.triggers.forEach((at, i) => portals.push({ ...at, to: 'campfire', secret: true, ...(i === 0 && { light: true as const }), landing: CAMP_TRAIL.back }));
  }
  return portals;
}

function portalInfo({ to }: Portal) {
  if (to === 'office') return OFFICE;
  if (to === 'dungeon') return CAVE;
  if (to === 'adventure') return ADVENTURE_GATE;
  if (to === 'coop') return COOP;
  if (to === 'counter') return COUNTER_INFO;
  if (to === 'panel') return PANEL_INFO;
  if (to === LIFT) return LIFT_INFO;
  if (to === 'fame') return FAME;
  if (to === 'board') return BOARD;
  if (to === 'trade') return TRADE_INFO;
  if (to === 'forge-shop' || to === 'forge-anvil') return FORGE_INFO;
  if (isGame(to)) return GAMES[to];
  return to === 'shop' ? SHOP : MAPS[to];
}

export function portalName(portal: Portal) {
  return portal.label ?? portalInfo(portal).name;
}

export function portalColor(portal: Portal) {
  return portal.color ?? portalInfo(portal).accent;
}

/**
 * from에서 to로 넘어갔을 때 서는 칸: 돌아오는 포탈 앞이다. 모험 맵은 늘 그 맵 입구 칸이다(맵 자료의 entry).
 * 엘리베이터로 오면 엘리베이터 앞이고, 작업장에서 돌아오면 노동청 앞, 던전에서 돌아오면 동굴(던전 입장 포탈) 앞, 모험 필드에서 돌아오면 아래 귀퉁이 모험하기 포탈 앞이다.
 * 작업장은 노동청 안(labor)의 창에서 가도 작업장 포탈 앞에 선다(2026-11-16 노동청 안 맵을 낸 뒤 노동청 앞 좌표 (11, 7)에 서던 것을 고침).
 */
export function arrivalFor(to: MapId, from: MapId) {
  // 모험 맵: 타고 온 포탈의 도착 칸(앞 맵 포탈이면 그 맵의 돌아오는 자리), 없으면 입구.
  if (isAdventure(to)) return (isAdventure(from) ? advArrival(from, to) : undefined) ?? advEntry(to);
  if (to === DEFAULT_MAP && isDungeon(from)) return CAVE.landing;
  if (to === DEFAULT_MAP && isAdventure(from)) return campStands ? OLD_ADVENTURE_PORTAL.landing : ADVENTURE_GATE.landing;
  // 길 끝이 없는 작은 맵(runMaps.ts)은 늘 들어서는 칸이다.
  if (isHillMap(to) && hillMap(to).run) return respawnTile(to);
  const portals = portalsOf(to);
  const back =
    portals.find((p) => p.to === from) ??
    portals.find((p) => p.to === 'elevator') ??
    (isTower(to) || MAPS[to].work || isHillMap(to) ? portals[0] : undefined);
  // 작업장에서 돌아오면 노동청 출입문 앞 칸(2026-11-28 문으로 바꾸며 예전 도착 칸 (11, 7)에서 옮김. 블록을 못 놓는 칸이다)
  return back ? back.landing : OFFICE.door;
}

/**
 * 시작마을에서 쓰러진 뒤 일어나는 칸(2026-11-28 캠프파이어 동쪽 길 (30, 23), 2026-12-04 넓은 중앙 광장 서쪽 (19, 24)로 옮김, 디자인 세션 14 4~6판 respawn).
 * 블록을 못 놓는 칸이다(campfire.ts의 CAMP_RESERVED, SQL plains_reserved).
 */
// 2026-12-12 B2 배치(townPlan.ts, 사용자 "B2로 만들기"): (19, 24)에서 광장 남서쪽 (23, 26)으로
export const PLAINS_RESPAWN = { x: 23, y: 26 };

/** 쓰러진 뒤 일어나는 칸. 블록을 놓을 수 없는 칸이라 갇힐 일이 없다. 모험 맵은 입구 칸이다(나가는 포탈이 없음). */
export function respawnTile(id: MapId) {
  if (isAdventure(id)) return advEntry(id);
  if (id === DEFAULT_MAP) return PLAINS_RESPAWN;
  // 아직 길로 잇지 않은 언덕 맵(시안)은 포탈이 없다: 첫 길 끝에 선다.
  const enter = isHillMap(id) ? hillMap(id).run?.enter.at : undefined;
  if (enter) return { x: enter[0], y: enter[1] };
  return portalsOf(id)[0]?.landing ?? (isHillMap(id) ? exitCells(hillMap(id), hillMap(id).exits[0]).cells[0] : PLAINS_RESPAWN);
}
