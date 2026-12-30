import { ORCHARD } from './hills/orchard';
import { withFieldPlants } from '../art/fieldLeaves';
import { gridToWorld, viewTurn } from '../iso';
import { TERRACE } from './terrain';
import type { GlowLookId } from '../art/glow';
import type { HillLookId } from '../art/hillLook';
import type { Leaf } from '../art/mapleLeaf';
import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';
import type { LinkGate } from './mapLinks';
import type { MapInfo } from './maps';
import { RUN_MAPS, type RunSpots } from './runMaps';
import type { Outland } from './outland';
import { downGlows } from '../art/downLook';
import { RIVER_ART, riverGlows } from '../art/riverLook';
import { TOWN_SPRITES } from './townEdge';
import { BACKHILL } from './hills/backhill';
import { BAMBOO } from './hills/bamboo';
import { CAPE } from './hills/cape';
import { CITYHOMES } from './hills/cityhomes';
import { CITYTOWER } from './hills/citytower';
import { CITYDOWN } from './hills/citydown';
import { CITYRIVER } from './hills/cityriver';
import { CITYMARKET } from './hills/citymarket';
import { MARKETYARD } from './hills/marketyard';
import { FAIRGATE } from './hills/fairgate';
import { PARK_ART } from './fairPark';
import { CITYGATE } from './hills/citygate';
import { CITYPARK } from './hills/citypark';
import { CITYSCHOOL } from './hills/cityschool';
import { HOMEALLEY } from './hills/homealley';
import { HOMEVILLA } from './hills/homevilla';
import { CITYARTS } from './hills/cityarts';
import { ARTSWAY } from './hills/artsway';
import { SCHOOLBACK } from './hills/schoolback';
import { SCHOOLYARD } from './hills/schoolyard';
import { DESERT } from './hills/desert';
import { GLACIER } from './hills/glacier';
import { HOTSPRING } from './hills/hotspring';
import { LAGOON } from './hills/lagoon';
import { LAKESIDE } from './hills/lakeside';
import { MAPLEWOOD } from './hills/maplewood';
import { BONEVALE } from './hills/bonevale';
import { DUSKFIELD } from './hills/duskfield';
import { GOLDPATH } from './hills/goldpath';
import { BRAMBLE } from './hills/bramble';
import { BEASTHILL } from './hills/beasthill';
import { ROOTGATE } from './hills/rootgate';
import { GLADEWAY } from './hills/gladeway';
import { THORNWAY } from './hills/thornway';
import { OLDGROVE } from './hills/oldgrove';
import { CRAGFOOT } from './hills/cragfoot';
import { LEDGEPATH } from './hills/ledgepath';
import { WINDGAP } from './hills/windgap';
import { CRAGTOP } from './hills/cragtop';
import { MARSHGATE } from './hills/marshgate';
import { ISLEWAY } from './hills/isleway';
import { BLACKPOOL } from './hills/blackpool';
import { WRAITHFEN } from './hills/wraithfen';
import { MISTPEAK } from './hills/mistpeak';
import { MUSHWOOD } from './hills/mushwood';
import { OLDTEMPLE } from './hills/oldtemple';
import { REDCANYON } from './hills/redcanyon';
import { SALTFLAT } from './hills/saltflat';
import { SKYFALLS } from './hills/skyfalls';
import { WORLDTREE } from './hills/worldtree';
import { OLDCASTLE } from './hills/oldcastle';
import { CRYSTAL } from './hills/crystal';
import { SKYISLE } from './hills/skyisle';
import { SNOWFIELD } from './hills/snowfield';
import { VOLCANO } from './hills/volcano';
import { WINDISLE } from './hills/windisle';
import { WRECKBEACH } from './hills/wreckbeach';
import { waySprites } from './waySigns';

/**
 * 높낮이가 있는 바깥 맵 목록(2026-12-19 언덕 1단계, 사용자 "언덕 뒷산맵은 해당 맵을 통해서 다른맵들도 많이 생성해 오픈월드의 느낌으로 진행할것이다").
 * 맵 하나는 자료 파일 하나(hills/<맵>.ts)와 아래 HILL_MAPS 한 줄이다. 이름·색(MAPS), 높이 규칙(terrain.ts), 바닥·절벽 그리기(art/terrainArt.ts),
 * 화면 회전(interiorTurn.ts TURN_WORKS), 눈(xmas.ts), 미니맵, 블록 금지 칸이 모두 이 자료만 보고 맵 id는 모른다.
 */

/** 맵의 변: west x 0, north y 0, east x 끝, south y 끝 */
export type MapSide = 'west' | 'north' | 'east' | 'south';

/** 길이 맵 가장자리까지 이어진 곳: 변과 그 변을 따라 잰 첫 칸, 폭(칸). 테두리가 들쭉날쭉하면 그 줄에서 처음 만나는 땅 칸이 길 끝이다(exitCells). */
export interface HillExit {
  side: MapSide;
  from: number;
  width: number;
}

export interface HillSign {
  x: number;
  y: number;
  ways?: readonly { to: readonly [number, number]; text: string }[];
  text?: string;
  /** 판을 기둥 그림에 붙이는 높이(px, waySigns.ts). 적으면 사람 이름표를 비켜 올라가지 않는다. */
  lift?: number;
}

export interface HillRoad {
  points: readonly (readonly [number, number])[];
  half: number;
}

/** 바닥에 얼룩으로 번지는 재질: leaf 낙엽, dirt 마른 흙, stone 돌바닥, dry 마른 풀, sand 모래, gravel 자갈 섞인 모래(물가까지 이어지고 흙길 위에도 덮임), ice 걸을 수 있는 얼음(deepSnow 맵만, 길 위에도 덮임), glow 땅과 물에 스민 불빛(늪의 겉모습만). 늪의 겉모습에서 gravel은 고인 웅덩이를 비우고 물가의 진흙을 좁히는 자리다 */
export type HillSoil = 'leaf' | 'dirt' | 'stone' | 'dry' | 'sand' | 'gravel' | 'ice' | 'grass' | 'glow' | 'mud';

/**
 * 문으로 드나드는 건물(2026-12-24 건물 틀). 시작마을 건물과 같은 방식으로 선다: 네 방향 그림, 이름표, 굴뚝 연기, 문 앞에서 걸어 들어가는 문.
 * (x, y)는 차지하는 칸의 위쪽 귀퉁이이고 모든 칸이 같은 단이어야 한다. 밤 불빛은 그림 이름으로 art/glow.ts FIXED_LIGHTS에 적는다.
 */
export interface HillBuilding {
  sprite: SpriteName;
  x: number;
  y: number;
  w: number;
  d: number;
  /** 지붕 위 이름표. 한 맵 안에서 겹치지 않게 짓는다. */
  name?: string;
  door?: HillDoor;
  /**
   * 방향 그림마다(그림 이름) 그림 왼쪽 위에서 잰 이름표 자리와 굴뚝 연기 자리(px). 적지 않은 그림의 이름표는 그림 위 가운데에 달고 연기는 없다.
   * 시작마을 건물 그림(inn, clinic 등)을 쓰면 villageTurn.ts VILLAGE_ART의 값이 그대로 쓰인다.
   */
  art?: Readonly<Record<string, { sign?: { x: number; y: number }; chimney?: { x: number; y: number } }>>;
}

/**
 * 건물 문: 문이 난 면(y = 앞 왼쪽 면, x = 앞 오른쪽 면)과 그 면을 따라 센 칸(0부터), 들어가는 맵.
 * 문 칸은 건물 바닥의 그 칸이고 문 앞 칸은 한 칸 바깥이다. 들어가는 맵에는 이 맵으로 나오는 문이 있어야 한다(cityRooms.ts RoomDef.out).
 * 여닫힘 그림을 적지 않으면 건물 그림에 그려진 문 그대로다(단독주택과 같음).
 */
export interface HillDoor {
  to: string;
  face: 'x' | 'y';
  at: number;
  /** 잔교 끝과 사다리 사이의 물 칸 수 */
  gap?: number;
  /** 그려진 문이 문 칸의 가운데에서 벗어난 만큼(px, 기본 그림에서 면을 따라 at이 커지는 쪽이 +). 눌러서 들어가는 자리를 그림의 문에 맞춘다. */
  nudge?: number;
  /** 여닫힘 네 장(가로로 0 닫힘 → 3 열림): 그림 묶음, 한 장 크기, 건물 기본 그림 왼쪽 위에서 문 왼쪽 위까지, 묶음 안 줄의 y. sheet를 적지 않으면 doors/village-doors */
  swing?: { sheet?: SpriteName; w: number; h: number; x: number; y: number; row: number };
}

/** 정류장 표지판 그림을 적지 않았을 때 세우는 임시 표지판 */
export const STOP_SPRITE: SpriteName = 'ruin/fm-sign';

/** 정류장: 표지판이 서는 칸(막힘)과 이름, 타고 내려 서는 칸. 이름은 고르는 창에 그대로 뜬다. */
export interface HillStop {
  /** 정류장을 고르는 목록의 이름 */
  name: string;
  /** 표지판 이름표에 다르게 적을 이름(시작마을). 적지 않으면 name */
  sign?: string;
  x: number;
  y: number;
  stand: readonly [number, number];
  /** 표지판 그림(한 칸). 적지 않으면 임시 표지판 */
  sprite?: SpriteName;
}

/**
 * 탈것(타면 화면이 정해진 길을 따라 움직이는 것).
 * 타는 곳 소품(칸을 막음) 옆 stand 칸에서 타고, path를 ms 동안 지나 to에 내린다. path의 점은 [칸 x, 칸 y, 땅에서 뜬 높이 px]이고 첫 점은 타는 자리 둘레, 끝 점은 내리는 자리 둘레로 둔다.
 * to.map을 적으면 길 끝에서 그 맵으로 넘어가 to.at에 선다(그 맵도 걸어서 닿는 곳이어야 한다). 내리는 칸은 걸을 수 있는 칸이어야 한다.
 */
export interface HillRide {
  /** 이름표만 표시하고 탑승은 받지 않는다. */
  closed?: true;
  /** 바뀌지 않는 짧은 영문 이름. 다 타고 내릴 때 experience(id)에 넘긴다(game/experience.ts). 화면 이름(name)은 바뀔 수 있어 열쇠로 쓰지 않는다. */
  id: string;
  name: string;
  /** 타는 곳 소품 */
  sprite: SpriteName;
  x: number;
  y: number;
  w: number;
  d: number;
  stand: readonly [number, number];
  /** 타고 가는 것의 그림(가운데 아래가 path 점에 온다). carBack을 적으면 화면에서 왼쪽 아래를 보는 앞모습이다. */
  car: SpriteName;
  /**
   * 화면 위쪽으로 갈 때 쓰는 뒷모습(왼쪽 위를 봄). 적으면 화면에서 가는 쪽(화면을 돌린 뒤 기준)에 맞춰 앞모습과 뒷모습을 바꾸고 오른쪽으로 갈 때는 뒤집는다.
   * 적지 않으면 car 한 장을 그대로 쓴다.
   */
  carBack?: SpriteName;
  /** 탄 사람 위에 덧그리는 앞 테두리(car·carBack과 크기가 같은 그림). seat을 적었을 때만 쓴다. */
  rim?: SpriteName;
  rimBack?: SpriteName;
  /** 적으면 캐릭터를 숨기지 않고 앉은 모습으로 태운다: car 그림 가운데 아래에서 잰 앉는 자리(px). 뒤집힌 그림에서는 dx도 뒤집힌다. */
  seat?: readonly [dx: number, dy: number];
  /** 둘이 탈 때의 두 자리(2026-12-26, seat과 같은 셈). 첫째가 탄 사람이다. 적지 않은 도는 놀이 기구는 둘째가 옆자리(다음 번호)에 앉는다. */
  pair?: readonly [readonly [dx: number, dy: number], readonly [dx: number, dy: number]];
  /**
   * 배 옆의 물갈퀴 바퀴(2026-12-30 외륜 유람선): 여덟 장짜리 그림 이름의 앞부분과, 배 그림 안에서 축의 자리(px). 앞모습은 7에서 0으로, 뒷모습은 0에서 7로 넘긴다.
   * 배를 뒤집으면 바퀴도 함께 뒤집는다.
   */
  paddle?: { front: string; at: readonly [number, number]; back: string; backAt: readonly [number, number] };
  /** 밤에 불을 켜고 가는 탈것(2026-12-25 유람선): 탈것을 따라가는 빛 하나 */
  lit?: true;
  /** 제자리에서 도는 놀이 기구(2026-12-25 놀이동산): 탈것 자리는 game/fairRides.ts가 준다. path에는 타는 칸을 두 번 적는다. */
  spin?: true;
  /** 물 위를 가는 탈것: 다리 칸에서도 다리 밑 물 높이에 그리고 다리 상판보다 뒤에 둔다. */
  afloat?: true;
  /**
   * 공중 줄에 매달린 탈것(2026-12-25): path의 점과 점 사이를 화면에서 곧게 잇는다. 땅 높이는 점에서만 재므로 층진 땅 위를 지나도 칸마다 튀지 않는다.
   * 깊이는 그 자리에 선 키 큰 것처럼 매겨 앞의 나무와 건물에 가려진다.
   */
  straight?: true;
  path: readonly (readonly [number, number, number])[];
  ms: number;
  /** 한 탈것에 타는 곳이 여럿일 때 본래 탈것의 id(2026-12-30 놀이공원 기차역 셋). 그림, 자리, 도장은 본래 것을 함께 쓴다. */
  as?: string;
  /** 맵을 한 바퀴 도는 탈것에서 이 타는 곳이 가는 구간: 한 바퀴를 1로 본 [떠나는 곳, 내리는 곳]. 적으면 to에 내린다. */
  leg?: readonly [number, number];
  to: { map?: string; at: readonly [number, number] };
}

/** 그림, 자리, 도장을 함께 쓰는 탈것의 이름 */
export const rideKey = (ride: HillRide) => ride.as ?? ride.id;

/**
 * 공중에 걸린 줄(2026-12-25, cableLine.ts): 두 가닥의 줄이 points를 곧게 잇는다. 점은 [칸 x, 칸 y(소수 가능), 그 칸의 땅에서 줄까지 px]이고,
 * 기둥 그림은 맵의 소품으로 따로 세운다. car를 적으면 빈 객차 한 장이 한쪽 가닥으로 가서 다른 가닥으로 돌아온다(한쪽 가는 데 ms).
 */
export interface HillCable {
  points: readonly (readonly [number, number, number])[];
  /** 두 가닥 사이(칸) */
  gap: number;
  /** 객차 그림. 그림의 맨 위 가운데가 줄에 걸린다. */
  car?: SpriteName;
  ms?: number;
}

/**
 * 맵의 이름 붙인 자리(칸): field 비워 둔 터(가운데와 반지름), pass 길목, rest 쉬는 곳, nook 외딴 곳, court 돌마당 가운데, wisp 차례로 지나는 자리들.
 * glow 빛버섯이 선 칸(그림은 trees의 ruin/fo-glow-*, 꺼진 그림은 이름 끝에 -off).
 * lift 솟는 바람의 짝(낮은 자리와 높은 자리의 위쪽 귀퉁이 칸. 가로세로 두 칸의 빈 바닥이고 바닥에 옅은 소용돌이가 깔린다).
 * beam 틈 양쪽 빛기둥의 짝(두 자리의 위쪽 귀퉁이 칸. lift처럼 가로세로 두 칸의 빈 바닥이고, 둘 사이는 한 방향으로 곧은 4~9칸의 빈 칸이다).
 * 터에 mirror를 적으면 가운데 칸에 거울 기둥이 서 있고(막힘) 반지름 3칸이 고르게 트인 터다.
 * 터에 cover를 적으면 구름에 가린 채 그 칸들을 한 칸에 ms씩 돈다. loop를 적으면 모습을 드러낸 채 그 칸들을 돈다.
 * 터에 fly를 적으면 둘레 여섯 칸이 트이고 위가 열린 터다. perch까지 적으면 그 칸들에만 내려앉고, 내가 선 칸에도 내려앉는다. lurk에 round까지 적으면 잠긴 채 그 물 칸들을 한 칸에 ms씩 돈다. 터에 hunt를 적으면 둘레가 트인 터다. lurk를 적으면 물가의 터다: 가운데 칸이 물이고, 반지름 안에 걸어서 닿는 물가 칸이 있다.
 */
export interface HillSpots {
  field?: readonly (readonly [x: number, y: number, r: number, more?: { readonly lurk?: true; readonly loop?: { readonly cells: readonly (readonly [x: number, y: number])[]; readonly ms: number }; readonly cover?: { readonly cells: readonly (readonly [x: number, y: number])[]; readonly ms: number }; readonly round?: { readonly cells: readonly (readonly [x: number, y: number])[]; readonly ms: number }; readonly hunt?: true; readonly dazzle?: true; readonly fly?: true; readonly mirror?: true; readonly perch?: readonly (readonly [x: number, y: number])[] }])[];
  pass?: readonly (readonly [x: number, y: number])[];
  rest?: readonly (readonly [x: number, y: number])[];
  nook?: readonly (readonly [x: number, y: number])[];
  court?: readonly (readonly [x: number, y: number])[];
  wisp?: readonly (readonly [x: number, y: number])[];
  glow?: readonly (readonly [x: number, y: number])[];
  lift?: readonly { readonly low: readonly [x: number, y: number]; readonly high: readonly [x: number, y: number] }[];
  beam?: readonly { readonly a: readonly [x: number, y: number]; readonly b: readonly [x: number, y: number] }[];
}

/** 숲의 그늘과 달빛: 그늘 빛깔과 가장 어두운 곳의 진하기(0~1), 달빛 빛깔, 달빛이 고이는 자리 [칸 x, 칸 y, 반지름]. 길과 빛버섯 둘레는 밝다. */
export interface HillShade {
  color: number;
  amount: number;
  moon: number;
  beams: readonly (readonly [x: number, y: number, r: number])[];
  /** 길 위에 남는 어둡기(0~1). 적지 않으면 0.12 */
  lane?: number;
  /** 불빛이 은은하게 깔린 자리 [칸 x, 칸 y, 반지름, 가운데의 진하기(0~1)]. 그늘과 함께 한 번 굽는다. */
  warm?: readonly (readonly [x: number, y: number, r: number, power: number])[];
}

/** 안개: 빛깔, 가장 짙은 곳의 진하기(0~1), 더 짙은 자리 [칸 x, 칸 y, 반지름, 더하는 만큼]. 물 위와 맵 가장자리가 짙고 길과 등불(이름에 lamp가 든 소품) 둘레는 걷힌다. */
export interface HillMist {
  color: number;
  amount: number;
  thick?: readonly (readonly [x: number, y: number, r: number, more: number])[];
}

/** 땅에 고인 빛깔 하나: 꺾인 선(점 하나면 둥근 자리)이나 고리 [칸 x, 칸 y, 반지름]을 따라 half칸까지 밝고 그 밖으로 스민다(art/hueField.ts). power는 가운데의 세기(0~1쯤). */
export interface HillHue {
  color: number;
  power: number;
  half: number;
  line?: readonly (readonly [x: number, y: number])[];
  ring?: readonly [x: number, y: number, r: number];
}

/** 맵 끝에서 밖으로 놓인 빛의 다리(art/lightBridge.ts): 시작하는 변의 가운데(칸), 나가는 방향, 폭과 길이(칸). gate를 적으면 그 이음이 열려 있을 때만 보인다. */
export interface HillBridge {
  at: readonly [x: number, y: number];
  to: readonly [dx: number, dy: number];
  width: number;
  length: number;
  gate?: LinkGate;
}

export interface HillMap {
  /** MAPS에 넣을 값(바닥 타일은 공통이라 뺌) */
  info: Pick<MapInfo, 'name' | 'color' | 'accent' | 'links' | 'background'>;
  /** 글자 지도(terrain.ts Hill). 맵의 크기와 모양도 여기서 나온다: 빈 칸(공백)은 맵 밖이고, 줄 수와 줄 길이는 100까지(서버 좌표 0~99) 마음대로다. */
  rows: readonly string[];
  /** 흙길: 꺾인 선(이어진 칸 좌표)들과 반폭(칸) */
  paths: readonly (readonly (readonly [number, number])[])[];
  pathHalf: number;
  /**
   * 큰길(2026-12-24 사용자 "뒷산 첫 맵이 길이 가는방법이 너무 어렵다"): 들머리에서 길 끝으로 가는 넓은 길. 꺾인 선과 반폭(칸)을 적으면 흙길 위에 밝은 돌 깔린 길로 칠하고,
   * 미니맵과 대륙 지도에도 따로 보인다. 걷는 규칙은 바꾸지 않으므로 글자 지도에서 이 선을 따라 같은 단의 땅이 이어져 있어야 한다. 적지 않은 맵은 예전과 한 픽셀도 다르지 않다.
   */
  roads?: readonly HillRoad[];
  /** 바닥 무늬로 길을 직접 칠한 맵의 작은 지도용 중심선. */
  miniRoads?: readonly HillRoad[];
  /** 큰길이 만나는 광장: 가운데 (x, y)에서 반지름 r칸까지 판석을 둥글게 깐다(바닥 그림만). */
  plazas?: readonly { x: number; y: number; r: number }[];
  /**
   * 이정표의 글. 그림은 trees에 따로 적는다(갈림길 기둥 ruin/c-sign, 샛길 어귀 ruin/c-trail).
   * ways를 적으면 갈림길 기둥이다: 줄마다 화살표와 가는 곳을 달고, 화살표는 지금 보는 방향에서 to(칸 방향)가 화면에 놓이는 쪽을 가리킨다. 늘 보인다.
   * text만 적으면 샛길 어귀의 작은 표지다: 가까이 갔을 때만 이름이 보인다.
   */
  signs?: readonly HillSign[];
  exits: readonly HillExit[];
  /** info.links의 포탈 자리와 거기서 나와 서는 칸. 적지 않으면 46칸 맵의 귀퉁이 자리(maps.ts portalAt) */
  portal?: { x: number; y: number; landing: { x: number; y: number } };
  /** 맵 전용 화단 시트를 읽는 곳 */
  fieldBeds?: boolean;
  /** 한 칸을 막고 서는 나무·덤불·바위. leaf를 적으면 잎을 가을 빛깔로 물들인다(art/mapleLeaf.ts). */
  trees: readonly { sprite: SpriteName; x: number; y: number; leaf?: Leaf }[];
  /** 칸을 막지 않는 키 큰 풀. 걸어 들어가면 다리가 풀에 가린다. */
  tall?: readonly { sprite: SpriteName; x: number; y: number }[];
  /** 여러 칸 소품(건물처럼 놓고 칸을 막음). (x, y)는 차지하는 칸의 위쪽 귀퉁이, 모든 칸이 같은 단이어야 한다. */
  /** open [x0, y0, x1, y1]을 적으면 그 칸들은 막지 않는다(아치 밑으로 지나감). 그 칸에는 블록과 바닥 타일을 놓을 수 없다. */
  props?: readonly { sprite: SpriteName; x: number; y: number; w: number; d: number; open?: readonly [x0: number, y0: number, x1: number, y1: number] }[];
  /** 블록 그림으로 세우는 꾸밈(놓은 블록이 아니라 맵에 붙은 것). 막는 블록이면 칸도 막는다. */
  /** look을 적으면 그 꾸밈의 빛만 그 모양으로 바꾼다(등이 모여 선 자리). */
  pieces?: readonly { id: BlockId; x: number; y: number; look?: GlowLookId }[];
  /** 이어지는 난간(난간 블록의 모양 이름, 칸들). 이웃 칸끼리 저절로 이어진다. */
  rails?: readonly (readonly [style: string, cells: readonly (readonly [number, number])[]])[];
  /** 바닥에 구워 넣는 바닥 타일: 칸 사각형 [x0, y0, x1, y1]들 */
  tiles?: readonly (readonly [id: BlockId, areas: readonly (readonly [number, number, number, number])[]])[];
  /** 바닥 재질 얼룩: 가운데(칸 좌표)와 반지름(칸). 가장자리는 저절로 들쭉날쭉하다. */
  soils?: readonly (readonly [soil: HillSoil, x: number, y: number, r: number])[];
  /**
   * 쌓거나 깎은 벽이 되는 칸 사각형 [x0, y0, x1, y1, 종류]들(2026-12-24 세계수 언덕의 나무 길과 뿌리, 고성 언덕의 성벽): 그 칸 아래의 면을 흙·바위 대신 겉모습(hillLook.ts cliff.built)의 벽으로 칠하고,
   * 윗면은 겉모습의 바닥 무늬가 종류(LookPoint.built)를 보고 정한다. 비탈 칸은 옆면만 바뀐다.
   */
  built?: readonly (readonly [x0: number, y0: number, x1: number, y1: number, kind: number])[];
  /** 바닥 무늬·절벽·물빛의 겉모습(art/hillLook.ts). 적지 않으면 풀밭과 흙길이다. 재질은 stone·dirt·grass만 쓴다. */
  look?: HillLookId;
  /** 크리스마스에도 바닥·나무·놓은 것에 눈을 얹지 않는 맵(내리는 눈은 다른 바깥 맵과 같음, xmas.ts SNOW_MAPS) */
  snowless?: true;
  /** 크리스마스 눈이 군데군데 얇게만 앉고 풀이 초록으로 보인다(시작마을과 같은 무늬의 맵에서만) */
  thinSnow?: readonly (readonly [x: number, y: number, r: number])[];
  /** 돌계단 대신 통나무로 받친 흙 계단, 절벽 대신 담쟁이가 붙은 낮은 돌담 */
  logStairs?: true;
  /** 따뜻한 물: 크리스마스에도 물가에는 눈이 쌓이지 않고 살얼음도 끼지 않는다. */
  warmWater?: true;
  /** 김이 피어오르는 칸들(art/steam.ts) */
  steams?: readonly (readonly [x: number, y: number, up?: number])[];
  /** 번화가: 시계 바늘과 등 줄처럼 스스로 움직이는 것들(downTown.ts) */
  downtown?: true;
  /** 윤슬이 반짝이는 물 칸들(art/glint.ts). 빛깔은 시간대를 따른다. */
  glints?: readonly (readonly [x: number, y: number])[];
  /** 맵 위에 얹는 옅은 안개(art/mist.ts). 방향마다 작은 그림 한 장을 들어갈 때 굽고 매 프레임 하는 일은 없다. */
  mist?: HillMist;
  /** 성기게 내리는 비(game/galeSky.ts, 먹구름 바다 gale이 있는 맵만). dry는 지붕 밑이라 비가 떨어지지 않는 자리 [칸 x, 칸 y, 반지름] */
  rain?: { dry?: readonly (readonly [x: number, y: number, r: number])[] };
  /** 바닥이 밝은 돌이다: 모닥불의 바닥 빛을 옅고 붉게 둔다(glow.ts campfire_pale). */
  pale?: true;
  /** 맵 위에 얹는 그늘과 달빛 줄기(art/shade.ts). mist와 같은 방식으로 굽고, 둘을 함께 쓰지 않는다. */
  shade?: HillShade;
  /** 땅에 고인 빛깔들. 바닥과 맵 밖 땅을 구울 때 함께 칠한다. */
  hues?: readonly HillHue[];
  /** 해가 들지 않는 곳: 시간대 색을 덮지 않고 등과 빛은 늘 밤처럼 켜 둔다(바닥이 이미 어두운 맵). */
  sunless?: true;
  bridges?: readonly HillBridge[];
  /** 놀이공원의 기구와 행렬. game/fairRides.ts가 그린다. */
  fair?: true;
  /** 물줄기가 움직이는 3 × 3칸 분수 소품의 위쪽 귀퉁이 칸들(art/spray.ts). 소품 그림은 props에 따로 적는다. */
  fountains?: readonly (readonly [x: number, y: number])[];
  /** 유리 지붕(city/dt-vault) 밑의 칸 [x0, y0, x1, y1]. 이 안에 들어서면 지붕이 옅어진다(covers.ts under). */
  glassRoof?: readonly [number, number, number, number];
  /** 크리스마스와 상관없이 늘 눈이 내리고 깊게 쌓인 맵: 바닥은 눈밭과 다져진 눈길(workGround.ts), 나무와 꾸밈에는 두꺼운 눈(art/deepSnow.ts) */
  deepSnow?: true;
  /** 이름 붙인 자리(hillSpots.ts). 그림과 걷는 규칙에는 쓰지 않는다. */
  spots?: HillSpots;
  /** 작은 맵의 자리들(runMaps.ts) */
  run?: RunSpots;
  /** 맵 바깥으로 이어져 보이는 땅(outland.ts). 적지 않으면 예전처럼 맵이 배경색 위에 떠 보인다. */
  outland?: Outland;
  /** 문으로 드나드는 건물, 정류장, 탈것(2026-12-24 건물 틀, cityBuildings.ts·cityTransit.ts) */
  buildings?: readonly HillBuilding[];
  stops?: readonly HillStop[];
  rides?: readonly HillRide[];
  cables?: readonly HillCable[];
  /** 맵 밖 먼 마을의 밤 불빛 자리(칸, 맵 밖이어도 됨). 그림은 없고 밤에 작은 빛만 켜진다(glow.ts 'glow/far'). */
  farLights?: readonly (readonly [x: number, y: number])[];
  /** 대륙 지도에 그리지 않는 맵(길로 이어지지 않은 맵). 적으면 길로 닿지 않는다는 개발 서버 오류도 내지 않는다. */
  offMap?: true;
}

export const HILL_MAPS = {
  backhill: withFieldPlants(BACKHILL),
  orchard: withFieldPlants(ORCHARD),
  lakeside: LAKESIDE,
  maplewood: MAPLEWOOD,
  snowfield: SNOWFIELD,
  wreckbeach: WRECKBEACH,
  oldtemple: OLDTEMPLE,
  redcanyon: REDCANYON,
  hotspring: HOTSPRING,
  skyisle: SKYISLE,
  lagoon: LAGOON,
  desert: DESERT,
  bamboo: BAMBOO,
  volcano: VOLCANO,
  windisle: WINDISLE,
  cape: CAPE,
  saltflat: SALTFLAT,
  glacier: GLACIER,
  mushwood: MUSHWOOD,
  skyfalls: SKYFALLS,
  mistpeak: MISTPEAK,
  bonevale: BONEVALE,
  worldtree: WORLDTREE,
  oldcastle: OLDCASTLE,
  crystal: CRYSTAL,
  cityhomes: withFieldPlants(CITYHOMES),
  citytower: withFieldPlants(CITYTOWER),
  // 번화가(2026-12-30: 작은 맵 넷을 큰 맵 하나로)
  // 땅과 나무가 철마다 바뀌지 않는다: 가을 나무와 옅은 첫눈이 늘 같다.
  citydown: CITYDOWN,
  // 강변의 작은 맵 셋(2026-12-25): 산책로, 선착장, 다리 밑
  cityriver: CITYRIVER,
  // 시장 골목의 작은 맵 둘(2026-12-25): 골목, 안뜰
  citymarket: withFieldPlants(CITYMARKET),
  marketyard: withFieldPlants(MARKETYARD),
  fairgate: FAIRGATE,
  // 역 앞 광장(2026-12-25)
  citygate: withFieldPlants(CITYGATE),
  citypark: withFieldPlants(CITYPARK),
  cityschool: withFieldPlants(CITYSCHOOL),
  schoolyard: withFieldPlants(SCHOOLYARD),
  homealley: withFieldPlants(HOMEALLEY),
  homevilla: withFieldPlants(HOMEVILLA),
  cityarts: withFieldPlants(CITYARTS),
  artsway: withFieldPlants(ARTSWAY),
  schoolback: withFieldPlants(SCHOOLBACK),
  // 평원 맵 넷(2026-12-27)
  duskfield: DUSKFIELD,
  goldpath: GOLDPATH,
  bramble: BRAMBLE,
  beasthill: BEASTHILL,
  // 늪 맵 넷(2026-12-27)
  marshgate: MARSHGATE,
  isleway: ISLEWAY,
  blackpool: BLACKPOOL,
  wraithfen: WRAITHFEN,
  rootgate: ROOTGATE,
  gladeway: GLADEWAY,
  thornway: THORNWAY,
  oldgrove: OLDGROVE,
  cragfoot: CRAGFOOT,
  ledgepath: LEDGEPATH,
  windgap: WINDGAP,
  cragtop: CRAGTOP,
  // 한 가지 일만 하는 작은 맵들(runMaps.ts)
  ...RUN_MAPS,
} as const satisfies Record<string, HillMap>;

export type HillMapId = keyof typeof HILL_MAPS;
export const HILL_MAP_IDS = Object.keys(HILL_MAPS) as HillMapId[];

/** 아주 큰 맵: 들어가기 전에 그림을 나눠 올리고, 굽는 묶음을 짧게 끊는다. 바닥을 몇 방향 두는지는 outlandLayer.ts의 threeSided가 정한다. */
export const WIDE_MAPS: ReadonlySet<string> = new Set(['fairgate', 'citydown', 'cityriver']);

export function isHillMap(id: string): id is HillMapId {
  return Object.hasOwn(HILL_MAPS, id);
}

export const hillMap = (id: HillMapId): HillMap => HILL_MAPS[id];

/** 칸마다 쌓은 벽의 종류(built, 없으면 0). built를 적지 않은 맵은 null */
export function builtCells({ built }: Pick<HillMap, 'built'>, size: number): Uint8Array | null {
  if (!built) return null;
  const cells = new Uint8Array(size * size);
  for (const [x0, y0, x1, y1, kind] of built) for (let y = y0; y <= y1; y++) cells.fill(kind, x0 + y * size, x1 + 1 + y * size);
  return cells;
}

/** 글자 지도를 담는 정사각형 틀의 한 변(칸): 줄 수와 가장 긴 줄 가운데 큰 쪽 */
export const hillSize = ({ rows }: Pick<HillMap, 'rows'>) => Math.max(rows.length, ...rows.map((row) => row.length));

/** 빛버섯의 꺼진 그림. 빛버섯이 아니면 null */
/** 꺼진 채 서 있다가 기믹이 켜는 등(PlainHost.light) */
export const lampShut = (sprite: string) => sprite === 'ruin/cv-covered';
export const capOff = (sprite: SpriteName): SpriteName | null => (sprite.startsWith('ruin/fo-glow-') ? (`${sprite}-off` as SpriteName) : null);

/**
 * 처음에 읽지 않았을 수 있어 이 맵을 그리기 전에 있어야 하는 그림들: 대표 장소와 유적(land/, ruin/. 다른 방향 그림은 읽는 쪽의 spriteViews가 더함),
 * 늘 눈이 깊은 맵은 내리는 눈과 세워 둔 것 모두(크리스마스가 아니면 xmas/ 그림을 처음에 읽지 않음)
 */
export function hillSprites(id: HillMapId): SpriteName[] {
  const { deepSnow, trees, tall = [], props = [], run, outland, buildings = [], stops = [], rides = [], cables = [] } = hillMap(id);
  const beyond = outland ? [...[...outland.woods, ...(outland.autumnWoods ?? [])].map(([name]) => name), ...outland.brush, ...(outland.night?.trees ?? []).map(([name]) => name), ...(outland.town || outland.townSouth ? TOWN_SPRITES : [])] : [];
  // 건물, 정류장 표지판, 탈것은 land/·ruin/·city/ 그림과 시작마을 집·빌라 그림일 때만 여기서 읽는다(다른 이름은 처음에 읽어 둔 그림).
  const city = [...buildings.map((b) => b.sprite), ...stops.map((s) => s.sprite ?? STOP_SPRITE), ...rides.flatMap((r) => [r.sprite, r.car, ...[r.carBack, r.rim, r.rimBack].filter((name): name is SpriteName => name !== undefined)]), ...cables.flatMap((c) => (c.car ? [c.car] : []))];
  if (hillMap(id).fair) city.push(...PARK_ART);
  if (id === 'cityriver') city.push(...RIVER_ART, 'city/rg-steamer-x', 'city/rg-steamer-back');
  if (hillMap(id).downtown) city.push('city/dt-r-tram', 'city/dt-r-tram-light', 'city/dt-r-windows', 'city/dt-pigeon-stand', 'city/dt-pigeon-peck', 'city/dt-pigeon-fly');
  // 이정표와 길 끝 표지(waySigns.ts)
  city.push(...waySprites(id).map(({ sprite }) => sprite));
  // 빛버섯은 꺼진 그림도 쓴다(plainCaps.ts).
  city.push(...trees.map(({ sprite }) => capOff(sprite)).filter((name): name is SpriteName => name !== null));
  // 물막이를 연 뒤의 그림과 물이 빠진 자리의 진흙(ruin/ms-mud: 한 칸)
  if (run?.sluice) city.push(run.sluice.turned, 'ruin/ms-mud');
  if (run?.stones) city.push('ruin/ms-step-low');
  // 일으킨 피뢰침, 구름 발판, 꽃봉오리의 다른 모습
  if (run?.rod) city.push(run.rod.raised);
  if (run?.drift) city.push(run.drift.sprite);
  if (run?.bloom) city.push(run.bloom.big, run.bloom.small, run.bloom.open);
  // 멈춘 천구의의 돌아간 모습과 돌릴 때 쓰는 조각
  if (run?.orrery) city.push(run.orrery.turned, run.orrery.base, run.orrery.arm, 'land/st-orrery-bar');
  // 덮개를 연 등잔, 끈 등잔
  if (run?.hunt) city.push(run.hunt.turned);
  if (run?.worms) city.push(run.worms.turned);
  // 줄지어 걷는 그림자, 실눈을 뜬 개, 접시에 얹힌 추
  if (run?.march) city.push('ruin/hl-marchers');
  if (run?.doze) city.push(run.doze.awake, 'land/hl-dog-ear');
  if (run?.scale) city.push('ruin/hl-weights', 'ruin/hl-weight');
  if (run?.fuse || run?.plug || run?.vents || run?.plume) city.push('ruin/va-smoke');
  if (run?.plume) city.push('ruin/va-raft');
  if (run?.fuse) city.push(run.fuse.turned, 'ruin/va-ball');
  if (run?.plug) city.push(run.plug.shut);
  if (run?.vents) city.push(run.vents.turned, 'land/va-chest', 'land/va-chest-open', 'ruin/va-boulder');
  // 시위를 건 쇠뇌와 깨진 얼음 턱, 새끼 용과 금 간 알, 서리가 걷힌 얼음 덩이
  if (run?.ballista) city.push(run.ballista.drawn, run.ballista.spent, run.ballista.wall.low);
  if (run?.hatch) city.push('ruin/dr-hatchling', 'ruin/dr-egg-crack', 'ruin/dr-shards');
  if (run?.frost) city.push('ruin/dr-clear');
  if (run?.hatch || run?.frost) city.push('land/dr-chest', 'land/dr-chest-open');
  // 동굴 벽의 그림과 먼 돌기둥
  const cave = outland?.still?.cave;
  if (cave) city.push('land/cv-pillar', 'land/cv-pillar-thin', ...cave.walls.flatMap(({ marks }) => marks.map(([name]) => name)));
  // 성 안의 벽에 붙는 것과 샹들리에
  const hall = outland?.still?.hall;
  if (hall) city.push(...hall.marks.map(([, name]) => name), ...(hall.lamps ?? []).map(([name]) => name));
  const names = new Set<SpriteName>([...[...trees, ...tall, ...props, ...Object.values(run?.odd ?? {}), ...(run?.log ? [run.log.hung, run.log.bare, run.log.swing].map((sprite) => ({ sprite })) : []), ...(run?.lamp ? [{ sprite: run.lamp.turned }] : [])].map(({ sprite }) => sprite), ...(run?.knell ? [run.knell.struck] : []), ...(run?.hoist ? [run.hoist.link] : []), ...city, ...beyond].filter((name) => deepSnow || name === 'town/street-tree-snow' || /^(field|orchard|land|ruin|city|houses|ranch)\/|^villa\/house/.test(name)));
  if (hillMap(id).fieldBeds) names.add('field/beds');
  return deepSnow ? ['xmas/snow-far', 'xmas/snow-near', ...names] : [...names];
}

/** 칸 가운데가 흙길 위인지(눈 얼룩을 길에는 덜 얹음). 칸마다 여러 번 물으므로 먼 토막은 거리를 재지 않는다(길이 긴 맵에서 한 번에 70ms 걸렸다, 2026-12-24). */
export function onHillPath({ paths, pathHalf, roads }: HillMap, x: number, y: number) {
  const px = x + 0.5;
  const py = y + 0.5;
  if (roads && onHillRoad(roads, px, py)) return true;
  for (const points of paths) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const ax = a[0];
      const ay = a[1];
      const bx = b[0];
      const by = b[1];
      if (px < Math.min(ax, bx) - pathHalf || px > Math.max(ax, bx) + pathHalf || py < Math.min(ay, by) - pathHalf || py > Math.max(ay, by) + pathHalf) continue;
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(px - ax - t * dx, py - ay - t * dy) < pathHalf) return true;
    }
  }
  return false;
}

/** 점 (px, py)(칸 모서리 기준)가 큰길 위인지 */
export function onHillRoad(roads: readonly HillRoad[], px: number, py: number) {
  for (const { points, half } of roads) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      if (px < Math.min(ax, bx) - half || px > Math.max(ax, bx) + half || py < Math.min(ay, by) - half || py > Math.max(ay, by) + half) continue;
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(px - ax - t * dx, py - ay - t * dy) < half) return true;
    }
  }
  return false;
}

/** 길 끝의 가장자리 칸들과 거기서 맵 안쪽으로 향하는 방향. 테두리가 안으로 들어간 줄은 맵 밖 칸을 지나 처음 만나는 땅 칸이 길 끝이다. */
export function exitCells({ rows }: Pick<HillMap, 'rows'>, { side, from, width }: HillExit) {
  const end = hillSize({ rows }) - 1;
  const inward = side === 'west' ? { dx: 1, dy: 0 } : side === 'north' ? { dx: 0, dy: 1 } : side === 'east' ? { dx: -1, dy: 0 } : { dx: 0, dy: -1 };
  const land = (x: number, y: number) => (rows[y]?.[x] ?? ' ') !== ' ';
  const cells = Array.from({ length: width }, (_, i) => {
    let { x, y } = side === 'west' ? { x: 0, y: from + i } : side === 'north' ? { x: from + i, y: 0 } : side === 'east' ? { x: end, y: from + i } : { x: from + i, y: end };
    for (let step = 0; step < end && !land(x, y); step++) {
      x += inward.dx;
      y += inward.dy;
    }
    return { x, y };
  });
  return { cells, inward };
}

/** 이 맵의 먼 불빛을 등 빛 목록(lights.ts enter)에 넣을 꼴로 준다. */
export function hillGlows(id: string): { sprite: string; x: number; y: number; over?: boolean; at?: () => { x: number; y: number } | null }[] {
  if (!isHillMap(id)) return [];
  const { farLights = [], props = [] } = hillMap(id);
  // 불이 앞면(그림의 왼쪽 아래)에만 있는 물건: 그 면이 보이는 방향에서만 켠다.
  const faces = props.flatMap(({ sprite, x, y, d }) => {
    const lamp = FACE_LIGHTS[sprite];
    return lamp ? [{ sprite: lamp[0], x, y, at: () => (gridToWorld(x, y + d).y > gridToWorld(x, y).y ? gridToWorld(x + lamp[1], y + lamp[2]) : null) }] : [];
  });
  // 늙은 사과나무(5 × 5칸)의 가지에 매단 등불 넷. 보기마다 그림에서 등불이 놓인 자리다.
  const lanterns = props.filter(({ sprite }) => sprite === 'orchard/place/oldtree').flatMap(({ x, y, w, d }) => LANTERNS.front.map((_, i) => ({
    sprite: 'glow/pane', x, y,
    at: () => {
      const turn = viewTurn();
      const [lx, ly] = (turn === 1 || turn === 2 ? LANTERNS.back : LANTERNS.front)[i];
      const corners = [[x, y], [x + w, y], [x, y + d], [x + w, y + d]].map(([gx, gy]) => gridToWorld(gx, gy));
      const foot = corners.reduce((a, b) => (b.y > a.y ? b : a));
      return { x: foot.x + (turn % 2 ? 156 - lx : lx - 156), y: foot.y - 302 + ly - Number(hillMap(id).rows[y][x]) * TERRACE };
    },
  })));
  return [...(hillMap(id).downtown ? downGlows() : []), ...(id === 'cityriver' ? riverGlows() : []), ...lanterns, ...farLights.map(([x, y]) => ({ sprite: 'glow/far', x, y })), ...faces];
}
const LANTERNS = {
  front: [[51, 165], [66, 174], [85, 178], [103, 176]],
  back: [[225, 176], [243, 179], [258, 174], [268, 165]],
} as const;
const FACE_LIGHTS: Readonly<Record<string, readonly [glow: string, x: number, y: number] | undefined>> = { 'land/va-oven': ['glow/mouth', 0.8, 1.8], 'land/va-ashhut': ['glow/pane', 3.3, 2.8] };
