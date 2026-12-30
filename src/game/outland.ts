import type { LeafTone } from '../art/mapleLeaf';
import type { Rug } from '../art/rugs';
import type { SpriteName } from '../art/sprites';
import { hash2 } from '../art/pixels';
import type { StormWall } from './cliffWall';
import { exitCells, type HillMap } from './hillMaps';
import type { Rift } from './rifts';
import { townFloor, type TownSouth } from './townEdge';
import { Hill, TERRACE } from './terrain';

/**
 * 맵 바깥의 땅(2026-12-21 사용자 "큰 대륙이 있고, 우리의 맵은 그 일부분을 보여주는 식이다"): 글자 지도 밖과 틀 안의 패인 빈 칸에 이어지는 땅의 단, 길, 물줄기, 숲을 셈한다.
 * - 그림으로만 쓴다(art/outlandArt.ts). 걷기·블록·총알·미니맵·서버는 이 땅을 모른다.
 * - 맵 이름은 모른다. 글자 지도의 테두리에서 저절로 나오고, 맵 자료(HillMap.outland)에는 빛깔과 이웃 쪽 성격만 적는다. 적지 않은 맵에는 바깥 땅이 없다.
 * - 월드 칸으로 셈해 어느 방향에서 보아도 같은 땅이다.
 * - 맵 가까이는 낮고(맵의 끝이 벼랑으로 보임) 멀수록 높아진다. 네 방향 모두 앞쪽이 될 수 있어, 맵까지의 거리로만 높이와 나무 키를 막는다(keepsClear).
 */

export type OutlandSide = 'north' | 'south' | 'east' | 'west';

/** 맵에서 그쪽으로 멀어질수록 짙어지는 이웃 땅의 성격 */
export interface OutlandNeighbor {
  /** 더 높아지는 단 */
  rise?: number;
  /** 눈이 덮는 정도 0~1 */
  snow?: number;
  /** 단풍 든 나무의 비율 0~1 */
  autumn?: number;
  /** 마른 풀이 덮는 정도 0~1 */
  dry?: number;
}

/** 넓은 물: 호수(가운데 칸과 반지름), 바다(그쪽 변 너머 at줄부터 그림 끝까지. reach를 적으면 맵 테두리를 따라 도는 물은 그 줄에서 이만큼 안쪽까지만) */
export type OutlandWater = { lake: readonly [x: number, y: number]; r: number } | { sea: OutlandSide; at: number; reach?: number };

/** 동굴 벽 하나: 방의 side 쪽 변(칸 금 at)을 따라 from에서 to까지 선다. high는 높이(px), marks는 벽화 [그림, 변을 따라 잰 자리(칸), 밑에서 높이(px), 뒤집기] */
export interface CaveWall {
  side: OutlandSide;
  at: number;
  from: number;
  to: number;
  high: number;
  marks: readonly (readonly [name: SpriteName, t: number, z: number, flip?: 1])[];
}

/** 별 대신 검은 지하 강이다(art/stillCave.ts). far는 강 건너 먼 돌기둥 [칸 x, 칸 y, 모습](0 등잔 없음, 1 등잔 있음, 2 가는 기둥과 등잔) */
export interface CaveWater {
  walls: readonly CaveWall[];
  far: readonly (readonly [x: number, y: number, kind: 0 | 1 | 2])[];
  /** 강 위의 어둠에 빛벌레의 가는 실이 드문드문 드리운다 */
  worms?: true;
}

/**
 * 물 대신 옛 성 안의 방이다(art/stillHall.ts). rooms는 방의 칸 사각형 [x0, y0, x1, y1](끝 금까지, 여럿이면 이어 붙임), round는 둥근 방 [가운데 x, y, 반지름]이다.
 * marks는 벽에 붙는 것 [변, 정면 그림, 변을 따라 잰 자리(칸, 둥근 방은 도), 밑에서 높이(px), 튀어나온 두께(px)]. 이름에 -door가 든 그림의 뚫린 자리에는 복도가, 나머지에는 비 오는 밤이 보인다.
 * lamps는 매단 샹들리에 [그림, 칸 x, 칸 y, 바닥에서 높이(px)], beam은 천장이 낮아 벽이 들보로 끝나는 방이다(적지 않으면 벽 위가 어둠에 묻힌다).
 */
export interface CastleHall {
  rooms: readonly (readonly [x0: number, y0: number, x1: number, y1: number])[];
  round?: readonly [x: number, y: number, r: number];
  high: number;
  cover: 'damask' | 'green' | 'oak' | 'marble' | 'stone' | 'cellar';
  beam?: true;
  marks: readonly (readonly [side: OutlandSide | 'round', name: SpriteName, t: number, z?: number, deep?: number])[];
  lamps?: readonly (readonly [name: SpriteName, x: number, y: number, z: number])[];
}

/** 담 하나: 마당의 side 쪽 변(칸 금 at)을 따라 from에서 to까지. high는 높이(px), marks는 담에 붙는 것 [모습, 변을 따라 잰 자리(칸)](art/hellCity.ts) */
export interface CityWall {
  side: OutlandSide;
  at: number;
  from: number;
  to: number;
  high: number;
  /** 붙는 것, 벽을 따라 놓인 자리(칸), 바닥에서 올린 높이(px) */
  marks: readonly (readonly [kind: 'gate' | 'ajar' | 'great' | 'bars' | 'shelf' | 'stack' | 'lamp', t: number, up?: number])[];
}

/** 별 대신 붉은 안개가 찬 틈과 그 밑의 지붕들이다(art/hellCity.ts). ways는 맵 밖으로 이어지는 길의 끝 [칸 네모 x0, y0, x1, y1, 나가는 쪽], chains는 하늘에서 드리운 사슬의 칸(맵 밖이어도 됨, game/hellAir.ts) */
export interface CityYard {
  walls: readonly CityWall[];
  ways: readonly (readonly [x0: number, y0: number, x1: number, y1: number, side: OutlandSide])[];
  chains: readonly (readonly [x: number, y: number])[];
  /** 밑이 홍예로 뚫린 돌다리다 */
  bridge?: true;
}

/** 별 대신 검은 껍질이 덮인 용암이다(art/ashField.ts, 움직임은 game/ashAir.ts) */
export interface AshGround {
  /** 바닥에서 용암까지 내려간 만큼(px) */
  deep: number;
  /** 높은 돌기둥이 모여 선 자리 [칸 x, 칸 y, 반지름, 높이(px)](맵 밖이어도 됨). 걷는 땅을 가리는 방향에서는 저절로 낮아진다 */
  peaks?: readonly (readonly [x: number, y: number, r: number, high: number])[];
  /** 둘레가 트인 용암 호수다: 솟은 섬이 없고 바닥 끝의 계단이 좁다 */
  lake?: true;
  /** 뜨거운 용암 줄기마다 지나는 점들(칸) */
  streams?: readonly (readonly (readonly [x: number, y: number])[])[];
  /** 큰 바위 지붕 밑의 칸 네모. 이 위에는 재가 내리지 않고, 둘레의 높은 기둥은 위쪽이 어둠에 묻힌다 */
  roof?: readonly [x0: number, y0: number, x1: number, y1: number];
  /** 바닥을 기는 덩굴 줄기마다 지나는 칸들(차례대로) */
  vines?: readonly (readonly (readonly [x: number, y: number])[])[];
}

/** 굴벽 하나: 방의 side 쪽 변(칸 금 at)을 따라 from에서 to까지 선다. high는 높이(px), gold는 벽에 기대어 쌓인 금화 언덕 [변을 따라 잰 가운데(칸), 반너비(칸), 높이(px), 한쪽으로 흘러내린 정도(-1~1)] */
export type IceWall = Omit<CaveWall, 'marks'> & { gold?: readonly (readonly [t: number, half: number, high: number, lean?: number])[] };

/** 별 대신 찬 안개가 고인 깊은 얼음 틈이다(art/iceDen.ts, 움직임은 game/denAir.ts) */
export interface IceDen {
  walls: readonly IceWall[];
  /** 김이 느리게 오르는 칸들 */
  steam?: readonly (readonly [x: number, y: number])[];
  /** 위가 뚫려 눈이 드문드문 내리는 자리 [칸 x, 칸 y, 반지름] */
  open?: readonly [x: number, y: number, r: number];
}

export interface Outland {
  /** 멀리 흐려지는 안개. 그림 밖(카메라 바탕)도 이 색이다. */
  fog: number;
  /** 숲을 이루는 나무와 섞이는 비율(가로수는 잎 빛깔도). 맵에 가까운 자리에는 사람을 가리지 않는 키의 것만 선다. */
  woods: readonly (readonly [tree: SpriteName, share: number, leaf?: LeafTone])[];
  /** 이웃에 단풍이 들었을 때 서는 나무(art/mapleLeaf.ts가 물들이는 그림) */
  autumnWoods?: readonly (readonly [tree: SpriteName, share: number])[];
  /** 벼랑 밑과 빈터에 흩어지는 낮은 것 */
  brush: readonly SpriteName[];
  sides?: Partial<Record<OutlandSide, OutlandNeighbor>>;
  /** 길 끝(exits)의 길은 저절로 이어진다. 포탈처럼 길 끝이 아닌 자리에서 나가는 길: 시작 점과 나가는 쪽 */
  roads?: readonly { from: readonly [number, number]; to: readonly [number, number] }[];
  /** 어디에나 깔리는 눈 0~1. 1이면 늘 눈이 깊은 맵처럼 길도 다져진 눈이다. 적으면 sides의 snow는 그쪽으로 갈수록 이 값에서 그 값으로 바뀐다. */
  snow?: number;
  /** 어디에나 단풍 든 비율 0~1. 적으면 sides의 autumn은 그쪽으로 갈수록 이 값에서 그 값으로 바뀐다. */
  autumn?: number;
  /** 숲이 서는 정도 0~1(적지 않으면 1). 마른 땅은 성기게 */
  cover?: number;
  /**
   * 넓은 물. 맵의 0단 물과 같은 높이(물 윗면이 땅보다 4픽셀 낮음)로 이어져 폭포가 지지 않는다.
   * 0~1단 땅이 맞닿은 맵 바로 밖은 이 물로 채워 걷는 땅의 끝이 물가로 보이고, 길 끝의 길은 물 사이로 이어진다.
   */
  waters?: readonly OutlandWater[];
  /** 길 가까이에서 강바닥이 층지는 옛 셈을 그대로 쓴다(먼저 배포한 뒷산의 모습을 바꾸지 않으려고 남김). */
  steppedRiver?: true;
  /** 땅 대신 아래에 구름 바다가 깔리고 그 밑으로 먼 대륙이 흐리게 보인다(떠 있는 섬). 맵의 테두리에 벼랑을 잇지 않는다. */
  sky?: true;
  /** sky와 함께 쓴다. 구름 밑에 먼 대륙을 그리지 않고 골짜기를 메운 안개만 깔며, 그 위로 먼 돌기둥 봉우리들이 흐리게 솟는다(2026-12-24 안개 봉우리). */
  mist?: true;
  /** mist와 함께 쓴다. 안개 대신 어두운 폭풍 구름이 깔린다. 먼 봉우리는 먹빛 바위다. glow는 번개로 흐리게 밝은 구름 안쪽 [칸 x, 칸 y, 반지름](맵 밖이어도 됨), walls는 맵 밖으로 이어져 올라가는 벽(cliffWall.ts). */
  storm?: { glow: readonly (readonly [x: number, y: number, r: number])[]; walls: readonly StormWall[] };
  /**
   * sky와 함께 쓴다. 밤의 먹구름 바다(2026-12-28 구름 위 정원의 작은 맵): 대륙 대신 먹빛 구름이 깔리고 떠 있는 섬들의 검은 모습이 멀리 보인다.
   * glow는 구름 안쪽이 흐리게 밝고 번개가 치는 자리 [칸 x, 칸 y, 반지름](맵 밖이어도 됨, game/galeSky.ts), swirl은 구름이 소용돌이치며 도는 가운데 칸이다.
   */
  gale?: { glow: readonly (readonly [x: number, y: number, r: number])[]; swirl?: readonly [x: number, y: number] };
  /**
   * sky와 함께 쓴다. 구름 대신 거울처럼 잔잔한 검은 물이 0단 높이로 깔리고 별과 바닥판과 물건이 비친다(art/stillSea.ts, 겉모습은 slab).
   * eclipse는 물에 비친 개기일식의 가운데 칸과 반지름(칸), thick은 별이 더 촘촘히 비친 물이다.
   */
  still?: { eclipse?: readonly [x: number, y: number, r: number]; thick?: true; cave?: CaveWater; city?: CityYard; ash?: AshGround; hall?: CastleHall; den?: IceDen };
  /** sky와 함께 쓴다. 구름 대신 물속 골짜기가 층층이 꺼져 내려간다(art/abyssDeep.ts, 겉모습은 slab). ruins는 턱에 서는 물건들(그림, 칸의 너비와 깊이, 나오는 비율), steep은 턱 없이 바로 꺼지는 쪽 */
  deep?: { ruins: readonly (readonly [sprite: SpriteName, w: number, d: number, share: number])[]; steep?: OutlandSide; /** 옥빛이 희미하게 새는 검은 구덩이 [칸 x, 칸 y, 반지름] */ pit?: readonly [x: number, y: number, r: number]; /** 공기가 찬 자리 [칸 x, 칸 y, 반지름]: 둘레에 옅은 테가 보인다(game/abyssSea.ts) */ air?: readonly [x: number, y: number, r: number] };
  /**
   * sky와 함께 쓴다. 구름 대신 달밤의 모래밭이다: 모래가 비탈로 흘러내려 달안개에 잠긴다(art/duneSea.ts, 겉모습은 melt). hills는 맵 밖에 솟은 언덕 [칸 x, 칸 y, 반지름, 높이 px],
   * ruins는 먼 모래에 묻힌 것들(deep과 같은 꼴), tent는 이 맵이 천막 안일 때의 벽이다(달그림자가 없다).
   */
  dune?: { hills?: readonly (readonly [x: number, y: number, r: number, tall: number])[]; ruins: readonly (readonly [sprite: SpriteName, w: number, d: number, share: number])[]; tent?: TentWall };
  /** 이 변 너머를 구름이 덮는다(2026-12-24 세계수 언덕: 하늘에서 내려오는 북쪽 턱). at줄부터 바깥으로 갈수록 빈틈이 없고, 그쪽 길 끝에서는 땅으로 길을 내지 않는다. */
  clouds?: { side: OutlandSide; at: number };
  /** 하늘 섬(sky)의 큰 폭포 밑 구름에 걸리는 무지개(2026-12-22 하늘 폭포): 폭포가 떨어지는 섬 끝 칸(그 칸의 남쪽 변), 그 칸의 단, 폭포가 보이는 보기(r) */
  rainbow?: { at: readonly [x: number, y: number]; level: number; faces: readonly number[] };
  /**
   * 포장한 거리처럼 맵 밖이 맵의 끝과 같은 높이로 이어진다(2026-12-24 시안): 맵 둘레를 낮추지 않고 가장 가까운 맵 칸의 단을 그대로 잇고, 멀어지면 그 위로 조금씩만 높아진다.
   * 길 끝에서 나가는 길은 굽이지지 않고 곧게 간다. 맵의 끝에는 벼랑이 없으므로 담장이나 울타리로 막아 보인다.
   */
  flat?: true;
  /** flat과 함께 쓴다. 맵 끝에서 단이 바뀌는 자리의 경계를 맵 밖으로 곧게 잇는다(적지 않으면 낮은 단이 대각으로 번져 경계가 톱니로 보인다, 2026-12-25). */
  square?: true;
  /** flat과 함께 쓴다. 둑으로 둘러싼 맵(2026-12-27 평원 맵): 맵 밖은 한 단 높은 땅으로 고르게 이어지고, 길과 냇물이 나가는 자리만 0단으로 비운다. */
  bank?: true;
  /**
   * flat, bank와 함께 쓴다. 맵 밖이 맵 끝에서부터 빽빽한 숲이다(2026-12-27 숲의 작은 맵): 단 없이 고르고, 멀수록 나무가 빽빽해지고 안개색에 깊이 묻힌다.
   * 나무는 키를 따지지 않고 고르고, 걷는 땅을 덮는 나무는 그리는 쪽이 보는 방향마다 낮은 것으로 바꾼다.
   */
  thicket?: true;
  /** 넓은 물이 맵 테두리를 따라 번지지 않게 한다(2026-12-25 강변: 강이 맵 옆으로만 이어지고 둑을 돌아 도랑처럼 감기지 않게). */
  stillWaters?: true;
  /** flat과 함께 쓴다. 바깥 땅을 네 칸 네모 단위로 높이고 넓은 물가는 높이지 않는다. 적지 않으면 대각으로 이어진 칸들이 곧은 기둥처럼 솟아 보일 수 있다(2026-12-27 늪의 작은 맵). */
  smooth?: true;
  /** 들판 무늬 맵(art/fieldPattern.ts)에서 맵 밖으로 이어지는 길이 자연석이 아니라 흙길이다(2026-12-29 목장). */
  dirtRoad?: true;
  /** 바깥 땅의 단과 숲이 놓이는 모양을 맵마다 다르게 하는 값(적지 않으면 0). 크기와 자료가 비슷한 작은 맵들이 같은 자리로 보이지 않게 한다(2026-12-27). */
  seed?: number;
  /**
   * flat과 함께 쓴다. 맵 밖이 어두운 들판이고 멀수록 어둠에 묻힌다(art/nightField.ts). 숲과 물은 셈하지 않고, 길은 roads만 곧게 그린다.
   * trees는 드문드문 선 먼 나무와 그 밑에 번지는 빛깔이다.
   */
  night?: { trees: readonly (readonly [tree: SpriteName, color: number])[] };
  /** night와 함께 쓴다. 땅의 틈들. 맵 안의 빈 칸 틈이 맵 밖까지 이어져 보인다. */
  rifts?: readonly Rift[];
  /** 맵 밖이 숲이 아니라 줄집이 늘어선 도시다(townEdge.ts). 맵 끝과 같은 높이로 고르고, woods와 brush는 쓰지 않는다. */
  town?: true;
  /** flat과 함께 쓴다. 남쪽 울타리 밖만 줄집이 늘어선 시내이고 나머지는 보통의 바깥 땅이다(2026-12-30 강변). */
  townSouth?: TownSouth;
  /** 같은 나무끼리 무리 짓고 무리 사이에 덤불 있는 빈터를 둔다(2026-12-30 강변). 적지 않으면 자리마다 따로 고른다. */
  groves?: true;
  /** 밤에 먼 건물(art/farWindows.ts에 창 자리를 적은 그림)의 창 몇에 불을 켠다(game/outlandLayer.ts) */
  lit?: true;
}

/** 천막의 네 변(칸 [x0, y0, x1, y1])과 드나드는 트인 변. 벽은 보는 방향에서 뒤에 오는 변만 높이 선다 */
export interface TentWall {
  box: readonly [x0: number, y0: number, x1: number, y1: number];
  open: OutlandSide;
  /** 트인 자리(그 변을 따라 잰 월드 칸의 처음과 끝) */
  door: readonly [from: number, to: number];
  rugs: readonly Rug[];
}

/** 틀에서 이만큼(칸) 더 나간 데까지 셈한다. 배율 1의 2560 × 1440 화면을 네 방향 모두 덮는다. */
export const OUT_PAD = 58;
/** 맵 둘레의 낮은 땅 */
export const OUT_LOW = -2;
const OUT_HIGH = 6;
/** 길 가운데에서 이만큼(칸)은 길과 같은 높이다. 맵 가까이에서는 좁혀, 길 끝 너머로 걸을 수 있는 땅처럼 보이지 않게 한다. */
const SHOULDER = 2.3;
const SHOULDER_NEAR = 1.5;

type Line = { points: [number, number, number][]; half: number };

function noise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const s = seed * 7919;
  const a = hash2(xi + s, yi);
  const b = hash2(xi + 1 + s, yi);
  const c = hash2(xi + s, yi + 1);
  const d = hash2(xi + 1 + s, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export class OutlandPlan {
  /** 셈한 정사각형의 한 변(칸). 칸 (x, y)의 자리 = (x + OUT_PAD) + (y + OUT_PAD) * span */
  readonly span: number;
  /** 맵의 땅 칸이면 1 */
  readonly land: Uint8Array;
  /** 가장 가까운 땅 칸까지(체비쇼프, 칸) */
  readonly away: Uint8Array;
  readonly levels: Int8Array;
  /** 눈이 덮는 정도, 단풍 든 정도(0~255) */
  readonly snow: Uint8Array;
  readonly autumn: Uint8Array;
  /** 칸 귀퉁이(span + 1)²마다: 길 가운데까지, 물 가장자리까지(안쪽이 −)의 거리(칸, 멀면 9) */
  readonly road: Float32Array;
  readonly river: Float32Array;
  /** 칸마다 서는 것: 0 없음, 1~ woods, 101~ brush, 201~ autumnWoods */
  readonly things: Uint8Array;
  /** 넓은 물 칸이면 1(0단, 물 윗면은 땅보다 4픽셀 낮음) */
  readonly wet: Uint8Array;
  /** 물 칸에서 가장 가까운 땅까지(칸, 맵의 물도 물로 침). 물빛의 깊이 */
  readonly depth: Float32Array;
  /** 마른 풀이 덮는 정도(0~255) */
  readonly dry: Uint8Array;
  /** 도시(town)의 바닥 종류(art/downLook.ts DOWN) */
  readonly floor: Uint8Array;
  /** 남쪽 울타리 밖만 시내인 맵(Outland.townSouth) */
  south?: TownSouth;

  constructor(
    readonly hill: Hill,
    readonly size: number,
  ) {
    const span = (this.span = size + OUT_PAD * 2);
    const n = span * span;
    this.land = new Uint8Array(n);
    this.away = new Uint8Array(n);
    this.levels = new Int8Array(n);
    this.snow = new Uint8Array(n);
    this.autumn = new Uint8Array(n);
    this.road = new Float32Array((span + 1) ** 2).fill(9);
    this.river = new Float32Array((span + 1) ** 2).fill(9);
    this.things = new Uint8Array(n);
    this.wet = new Uint8Array(n);
    this.depth = new Float32Array(n);
    this.dry = new Uint8Array(n);
    this.floor = new Uint8Array(n);
  }

  index(x: number, y: number) {
    return x + OUT_PAD + (y + OUT_PAD) * this.span;
  }

  has(x: number, y: number) {
    return x >= -OUT_PAD && y >= -OUT_PAD && x < this.size + OUT_PAD && y < this.size + OUT_PAD;
  }
}

/** 맵 칸에 선 사람을 가리지 않는 높이인지: 땅 칸에서 away칸 떨어진 자리의 level 단 위로 tall px까지 솟은 것 */
export const keepsClear = (away: number, level: number, tall: number) => level * TERRACE + tall <= away * 16 - 20;

/** 넓은 물 셈에 쓰는 자료(OutlandPlan이거나, 맵을 칠할 때 물 자리만 셈하는 작은 틀) */
interface WaterGrid {
  readonly span: number;
  readonly land: Uint8Array;
  readonly away: Uint8Array;
  readonly wet: Uint8Array;
}

/** land와 away를 채운다. */
function measure({ span, land, away }: WaterGrid, hill: Hill) {
  const { size } = hill;
  away.fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (hill.isOutside(x, y)) continue;
      const k = x + OUT_PAD + (y + OUT_PAD) * span;
      land[k] = 1;
      away[k] = 0;
    }
  }
  const reach = (k: number, steps: readonly number[]) => {
    for (const s of steps) if (away[k + s] + 1 < away[k]) away[k] = away[k + s] + 1;
  };
  for (let y = 1; y < span - 1; y++) for (let x = 1; x < span - 1; x++) reach(x + y * span, [-1, -span, -span - 1, -span + 1]);
  for (let y = span - 2; y > 0; y--) for (let x = span - 2; x > 0; x--) reach(x + y * span, [1, span, span + 1, span - 1]);
}

/**
 * 넓은 물(waters)의 칸을 wet에 채운다. 물가는 들쭉날쭉하다.
 * 넓은 물에 이어진 맵 바로 밖(두 칸 안)은 0~1단 땅이나 물이 가까우면 물로 채운다. 물 옆에 물보다 낮은 땅이 생기지 않고, 걷는 땅의 끝이 물가가 된다.
 * 길 끝에서 나가는 길 자리는 비워 둔다(길은 물 사이로 이어짐).
 */
function flood({ span, land, away, wet }: WaterGrid, data: HillMap, hill: Hill, out: Outland) {
  for (let j = 0; j < span; j++) {
    for (let i = 0; i < span; i++) {
      const k = i + j * span;
      if (land[k]) continue;
      const x = i - OUT_PAD + 0.5;
      const y = j - OUT_PAD + 0.5;
      for (const w of out.waters ?? []) {
        if ('lake' in w) {
          if (Math.hypot(x - w.lake[0], y - w.lake[1]) < w.r * (0.8 + noise(x / 6, y / 6, 81) * 0.4)) wet[k] = 1;
        } else {
          const along = w.sea === 'north' || w.sea === 'south' ? x : y;
          const past = w.sea === 'south' ? y - w.at : w.sea === 'north' ? w.at - y : w.sea === 'east' ? x - w.at : w.at - x;
          if (past > (noise(along / 9, 5, 82) - 0.5) * 9 + (noise(x / 3, y / 3, 83) - 0.5) * 2.5) wet[k] = 1;
        }
      }
    }
  }
  // 번지지 않는 물이 맵의 땅에 바로 닿으면 그 사이의 벽이 비어 보인다: 땅 옆 한 칸은 땅으로 남긴다.
  if (out.groves)
    for (let k = span; k < span * (span - 1); k++) {
      if (wet[k] && [1, -1, span, -span].some((s) => land[k + s] && hill.levelAt(((k + s) % span) - OUT_PAD, Math.floor((k + s) / span) - OUT_PAD) > 0 && !hill.isWater(((k + s) % span) - OUT_PAD, Math.floor((k + s) / span) - OUT_PAD))) wet[k] = 0;
    }
  const lanes = [
    ...data.exits.filter(({ side }) => side !== out.clouds?.side).map((exit) => {
      const { cells, inward } = exitCells(data, exit);
      const mid = cells[Math.floor(cells.length / 2)];
      return { x: mid.x + 0.5 - inward.dx * 0.5, y: mid.y + 0.5 - inward.dy * 0.5, dx: -inward.dx, dy: -inward.dy };
    }),
    ...(out.roads ?? []).map(({ from, to }) => {
      const far = Math.hypot(to[0], to[1]);
      return { x: from[0], y: from[1], dx: to[0] / far, dy: to[1] / far };
    }),
  ];
  const reach = data.pathHalf + SHOULDER + 0.6;
  const onLane = (x: number, y: number) =>
    lanes.some((s) => {
      const t = Math.max(0, Math.min(4, (x - s.x) * s.dx + (y - s.y) * s.dy));
      return Math.hypot(x - s.x - s.dx * t, y - s.y - s.dy * t) < reach;
    });
  const low = (i: number, j: number) => {
    for (let b = -2; b <= 2; b++) {
      for (let a = -2; a <= 2; a++) {
        const x = i + a - OUT_PAD;
        const y = j + b - OUT_PAD;
        if (land[i + a + (j + b) * span] && (hill.isWater(x, y) || hill.levelAt(x, y) <= 1)) return true;
      }
    }
    return false;
  };
  /** 바다마다 적은 reach보다 안쪽인지(하나라도 적지 않은 물이 있으면 막지 않음) */
  const beyond = (x: number, y: number) =>
    (out.waters ?? []).every((w) => 'sea' in w && w.reach !== undefined && (w.sea === 'south' ? y - w.at : w.sea === 'north' ? w.at - y : w.sea === 'east' ? x - w.at : w.at - x) < -w.reach);
  const todo: number[] = [];
  if (!out.stillWaters) for (let k = 0; k < span * span; k++) if (wet[k]) todo.push(k);
  while (todo.length) {
    const k = todo.pop()!;
    for (const s of [1, -1, span, -span]) {
      const m = k + s;
      const i = m % span;
      const j = Math.floor(m / span);
      if (i < 2 || j < 2 || i >= span - 2 || j >= span - 2 || wet[m] || land[m] || away[m] > 2) continue;
      if (onLane(i - OUT_PAD + 0.5, j - OUT_PAD + 0.5) || !low(i, j) || beyond(i - OUT_PAD, j - OUT_PAD)) continue;
      wet[m] = 1;
      todo.push(m);
    }
  }
}

const brims = new WeakMap<HillMap, Uint8Array>();
/**
 * 맵 칸 (x, y) 둘레 바깥의 넓은 물 칸인지 알려 주는 함수. 바깥에 넓은 물이 없는 맵은 null이다.
 * 맵을 칠하는 쪽(terrainArt.ts)이 맵의 물과 바깥 물 사이를 비우지 않고 잇는 데 쓴다. 길이 물을 건너는 자리(둑길)는 맵 바로 밖이 아니라서 다르지 않다.
 */
export function outlandBrim(data: HillMap, hill: Hill): ((x: number, y: number) => boolean) | null {
  const out = data.outland;
  if (!out?.waters?.length) return null;
  const { size } = hill;
  const span = size + OUT_PAD * 2;
  let wet = brims.get(data);
  if (!wet) {
    const n = span * span;
    const grid: WaterGrid = { span, land: new Uint8Array(n), away: new Uint8Array(n), wet: new Uint8Array(n) };
    measure(grid, hill);
    flood(grid, data, hill, out);
    brims.set(data, (wet = grid.wet));
  }
  const cells = wet;
  return (x, y) => x >= -OUT_PAD && y >= -OUT_PAD && x < size + OUT_PAD && y < size + OUT_PAD && cells[x + OUT_PAD + (y + OUT_PAD) * span] === 1;
}

/** 나무 키(px)를 재는 함수는 그리는 쪽이 준다. yield마다 몇 ms */
export function* planOutland(data: HillMap, hill: Hill, out: Outland, tallOf: (name: SpriteName) => number): Generator<void, OutlandPlan, void> {
  const { size } = hill;
  const plan = new OutlandPlan(hill, size);
  plan.south = out.townSouth;
  const { span, land, away, levels } = plan;
  const [x0, y0, x1, y1] = hill.bounds;
  // flat: 칸마다 가장 가까운 맵 칸들의 가장 낮은 단(맵에서 한 칸씩 바깥으로 번짐)
  const base = out.flat ? new Int8Array(span * span) : null;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !hill.isOutside(x, y);

  // 1. 땅까지의 거리
  measure(plan, hill);
  if (base) {
    const rings: number[][] = [];
    for (let k = 0; k < span * span; k++) {
      if (land[k]) base[k] = hill.levelAt((k % span) - OUT_PAD, Math.floor(k / span) - OUT_PAD);
      else if (away[k] < 255 && k % span > 0 && k % span < span - 1 && k >= span && k < span * (span - 1)) (rings[away[k]] ??= []).push(k);
    }
    for (const ring of rings) {
      if (!ring) continue;
      for (const k of ring) {
        let low = 99;
        // square: 변을 맞댄 안쪽 칸의 단을 먼저 잇는다(단이 바뀌는 경계가 맵의 변에 수직으로 곧게 나감). 그런 칸이 없는 귀퉁이만 대각 이웃을 본다.
        if (out.square) for (const s of [-1, 1, -span, span]) if (away[k + s] < away[k] && base[k + s] < low) low = base[k + s];
        if (low === 99) for (const s of [-1, 1, -span, span, -span - 1, -span + 1, span - 1, span + 1]) if (away[k + s] < away[k] && base[k + s] < low) low = base[k + s];
        base[k] = low === 99 ? 0 : low;
      }
    }
  }
  yield;
  // 떠 있는 섬은 땅이 없다(구름 바다는 그리는 쪽이 칠함).
  if (out.sky || out.night) return plan;
  if (out.town) {
    for (let k = 0; k < span * span; k++) if (!land[k]) plan.floor[k] = townFloor((k % span) - OUT_PAD, Math.floor(k / span) - OUT_PAD, size);
    return plan;
  }

  // 1-2. 넓은 물: 호수와 바다
  const { wet } = plan;
  const waters = out.waters ?? [];
  if (waters.length) {
    flood(plan, data, hill, out);
    yield;
  }

  // 2. 길 끝마다 바깥으로 굽이져 나가는 길, 맵 끝에 닿은 물마다 흘러가는 강
  const roads: Line[] = [];
  const rivers: Line[] = [];
  const starts: { x: number; y: number; dx: number; dy: number; river: boolean; half: number }[] = [];
  for (const exit of data.exits) {
    if (exit.side === out.clouds?.side) continue;
    const { cells, inward } = exitCells(data, exit);
    const mid = cells[Math.floor(cells.length / 2)];
    starts.push({ x: mid.x + 0.5 - inward.dx * 0.5, y: mid.y + 0.5 - inward.dy * 0.5, dx: -inward.dx, dy: -inward.dy, river: false, half: data.pathHalf });
  }
  for (const { from, to } of out.roads ?? []) {
    const far = Math.hypot(to[0], to[1]);
    starts.push({ x: from[0], y: from[1], dx: to[0] / far, dy: to[1] / far, river: false, half: data.pathHalf });
  }
  // 물: 맵 밖과 맞닿은 물 칸을 쪽마다 이어진 줄로 묶고, 두 칸 안에 있는 줄끼리 한 물목으로 모아 강을 하나만 낸다(들쭉날쭉한 물가에서 강이 여럿 생기지 않게).
  // 반 넘게 넓은 물에 닿은 물목은 그 물로 이어지므로 강을 내지 않는다.
  const runs: { x: number; y: number; dx: number; dy: number; k: number; into: number }[] = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const seen = new Set<number>();
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const open = (a: number, b: number) => inside(a, b) && hill.isWater(a, b) && !inside(a + dx, b + dy) && !seen.has(a + b * size);
        if (!open(x, y)) continue;
        let k = 0;
        let into = 0;
        while (open(x + k * Math.abs(dy), y + k * Math.abs(dx))) {
          seen.add(x + k * Math.abs(dy) + (y + k * Math.abs(dx)) * size);
          into += wet[plan.index(x + k * Math.abs(dy) + dx, y + k * Math.abs(dx) + dy)];
          k++;
        }
        runs.push({ x, y, dx, dy, k, into });
      }
    }
  }
  const cellsOf = (r: (typeof runs)[number]) => Array.from({ length: r.k }, (_, t) => [r.x + t * Math.abs(r.dy), r.y + t * Math.abs(r.dx)] as const);
  const root = runs.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  for (let i = 0; i < runs.length; i++) {
    for (let j = i + 1; j < runs.length; j++) {
      if (find(i) === find(j)) continue;
      const a = cellsOf(runs[i]);
      if (cellsOf(runs[j]).some(([x, y]) => a.some(([u, v]) => Math.max(Math.abs(u - x), Math.abs(v - y)) <= 2))) root[find(j)] = find(i);
    }
  }
  for (let i = 0; i < runs.length; i++) {
    if (find(i) !== i) continue;
    const group = runs.filter((_, j) => find(j) === i);
    const faces = group.reduce((n, r) => n + r.k, 0);
    if (group.reduce((n, r) => n + r.into, 0) * 2 > faces) continue;
    if (group.length === 1) {
      const { x, y, dx, dy, k } = group[0];
      starts.push({ x: x + 0.5 + dx * 0.5 + ((k - 1) / 2) * Math.abs(dy), y: y + 0.5 + dy * 0.5 + ((k - 1) / 2) * Math.abs(dx), dx, dy, river: true, half: k / 2 });
      continue;
    }
    // 여러 줄: 바깥으로 향한 쪽들의 평균으로, 물가 칸들의 가운데에서 나간다.
    let sx = 0;
    let sy = 0;
    for (const r of group) {
      sx += r.dx * r.k;
      sy += r.dy * r.k;
    }
    const big = group.reduce((a, b) => (b.k > a.k ? b : a));
    const far = Math.hypot(sx, sy);
    const [dx, dy] = far < 0.3 * faces ? [big.dx, big.dy] : [sx / far, sy / far];
    const cells = group.flatMap(cellsOf);
    const cx = cells.reduce((n, [x]) => n + x, 0) / cells.length + 0.5;
    const cy = cells.reduce((n, [, y]) => n + y, 0) / cells.length + 0.5;
    const across = cells.map(([x, y]) => (x + 0.5 - cx) * -dy + (y + 0.5 - cy) * dx);
    const half = Math.max(0.5, Math.min(3, (Math.max(...across) - Math.min(...across) + 1) / 2));
    starts.push({ x: cx + dx * 0.5, y: cy + dy * 0.5, dx, dy, river: true, half });
  }
  starts.forEach((s, i) => {
    // 나란히 나가는 길과 강은 서로 멀어지게 굽이진다.
    let lean = hash2(i * 13 + s.x, s.y) > 0.5 ? 1 : -1;
    let push = 0.12;
    for (const t of starts) {
      if (t === s || Math.hypot(t.x - s.x, t.y - s.y) > 9 || t.dx * s.dx + t.dy * s.dy < 0.7) continue;
      lean = Math.sign((s.x - t.x) * -s.dy + (s.y - t.y) * s.dx) || lean;
      push = 0.5;
    }
    const line: Line = { points: [], half: s.half };
    for (let t = 0; t < OUT_PAD * 1.5; t += 0.5) {
      const bend = out.flat ? 0 : lean * (push * t * Math.min(1, t / 6) * (t < 14 ? 1 : 14 / t) + 0) + (noise(t / 9, i * 7 + 3, 71) - 0.5) * Math.min(t, 16) * 0.75;
      // 강은 흘러갈수록 넓어진다.
      line.points.push([s.x + s.dx * t - s.dy * bend, s.y + s.dy * t + s.dx * bend, s.river ? s.half + Math.min(2.6, t * 0.07) + (noise(t / 4, i + 9, 72) - 0.5) * Math.min(1, t / 6) : s.half]);
    }
    (s.river ? rivers : roads).push(line);
  });
  const near = (field: Float32Array, lines: Line[], bank: boolean) => {
    const w = span + 1;
    for (const { points } of lines) {
      for (const [px, py, half] of points) {
        const cx = px + OUT_PAD;
        const cy = py + OUT_PAD;
        const span2 = 9 + (bank ? half : 0);
        for (let y = Math.max(0, Math.ceil(cy - span2)); y <= Math.min(w - 1, cy + span2); y++) {
          for (let x = Math.max(0, Math.ceil(cx - span2)); x <= Math.min(w - 1, cx + span2); x++) {
            const d = Math.hypot(x - cx, y - cy) - (bank ? half : 0);
            if (d < field[x + y * w]) field[x + y * w] = d;
          }
        }
      }
    }
  };
  near(plan.road, roads, false);
  yield;
  near(plan.river, rivers, true);
  yield;

  const w1 = span + 1;
  const mid = (field: Float32Array, k: number, row: number) => {
    const at = k + row;
    return (field[at] + field[at + 1] + field[at + w1] + field[at + w1 + 1]) / 4;
  };
  if (waters.length) {
    // 길은 물을 건너는 둑길이 된다.
    for (let k = 0; k < span * span; k++) if (wet[k] && mid(plan.road, k, Math.floor(k / span)) < SHOULDER + 0.4) wet[k] = 0;
    yield;
  }

  // 3. 단
  // 무늬를 뽑는 자리(seed만큼 옮김)
  const du = (out.seed ?? 0) * 37;
  const dv = (out.seed ?? 0) * 53;
  const sides = out.sides ?? {};
  const beyond = { north: 0, south: 0, east: 0, west: 0 };
  for (let j = 0; j < span; j++) {
    for (let i = 0; i < span; i++) {
      const k = i + j * span;
      if (land[k]) continue;
      const x = i - OUT_PAD;
      const y = j - OUT_PAD;
      const d = away[k];
      if (out.townSouth && y >= out.townSouth.at) {
        levels[k] = base ? base[k] : 0;
        plan.floor[k] = townFloor(x, y, size, out.townSouth);
        continue;
      }
      beyond.north = clamp01((y0 + 5 - y) / 22);
      beyond.south = clamp01((y - y1 + 5) / 22);
      beyond.west = clamp01((x0 + 5 - x) / 22);
      beyond.east = clamp01((x - x1 + 5) / 22);
      let rise = 0;
      let snow = out.snow ?? 0;
      let autumn = out.autumn ?? 0;
      let dry = 0;
      for (const side of ['north', 'south', 'east', 'west'] as const) {
        const s = sides[side];
        if (!s) continue;
        rise += (s.rise ?? 0) * beyond[side];
        // 바탕 값이 있으면 그쪽으로 갈수록 그 쪽 값으로 바뀐다(줄 수도 있음).
        if (out.snow !== undefined) snow += ((s.snow ?? out.snow) - out.snow) * beyond[side];
        else snow = Math.max(snow, (s.snow ?? 0) * beyond[side]);
        if (out.autumn !== undefined) autumn += ((s.autumn ?? out.autumn) - out.autumn) * Math.min(1, beyond[side] * 1.8);
        else autumn = Math.max(autumn, (s.autumn ?? 0) * Math.min(1, beyond[side] * 1.8));
        dry = Math.max(dry, (s.dry ?? 0) * Math.min(1, beyond[side] * 1.5));
      }
      snow = clamp01(snow);
      autumn = clamp01(autumn);
      plan.autumn[k] = autumn * 255;
      plan.dry[k] = dry * 255;
      if (wet[k]) {
        levels[k] = 0;
        continue;
      }
      const rd = mid(plan.road, k, j);
      const vr = mid(plan.river, k, j);
      if (base) {
        // bank: 맵 끝의 높은 단은 바깥으로 네 칸마다 한 단씩 낮아져 둑 높이가 된다.
        if (out.bank) base[k] = rd < 3.1 + noise((x + du) / 4, (y + dv) / 4, 76) || vr < 2.4 + noise((x + du) / 4, (y + dv) / 4, 77) * 0.8 ? 0 : Math.max(1, base[k] - (d >> 2));
        // 맵 가까이는 맵과 같은 단, 여섯 칸 밖부터 사람을 가리지 않는 만큼만 높아진다.
        let up = out.thicket || d <= 5 || rd < SHOULDER + 1 || (out.bank && vr < 4) ? 0 : Math.round(Math.max(0, noise((x + du) / 11, (y + dv) / 11, 73) * 3.6 - 1.1 + rise) * Math.min(1, (d - 5) / 8));
        while (up > 0 && !keepsClear(d, up, 0)) up--;
        levels[k] = Math.min(OUT_HIGH, base[k] + up);
        plan.snow[k] = clamp01(snow * 1.25) * 255;
        continue;
      }
      let level = -2.6 + noise((x + du) / 10, (y + dv) / 10, 73) * 4.2 + noise((x + du) / 4.5, (y + dv) / 4.5, 74) * 1.1 + rise;
      // 맵 둘레를 따라 나란한 단이 지지 않게 거리도 흔든다.
      level = d <= 3 ? OUT_LOW : Math.min(level, OUT_LOW + (d - 2 + (noise((x + du) / 5, (y + dv) / 5, 78) - 0.5) * 7) / 1.6);
      if (vr < 6) level = Math.min(level, OUT_LOW + Math.max(0, vr - 0.8) / 1.4);
      level = Math.max(OUT_LOW, Math.min(OUT_HIGH, Math.round(level)));
      const open = clamp01((d - 3) / 7);
      const verge = SHOULDER_NEAR + (SHOULDER - SHOULDER_NEAR) * open + noise((x + du) / 3, (y + dv) / 3, 75) * (0.3 + open);
      if (rd < verge && vr > 0.6) level = 0;
      else if (rd < verge + 8 && d > 3) level = Math.max(Math.min(level, Math.floor((rd - verge) / 1.5)), -Math.ceil((rd - verge) / 1.3));
      while (level > OUT_LOW && !keepsClear(d, level, 0) && !(rd < verge)) level--;
      // 길 둘레를 돋운 자리에서도 강바닥은 고르다(물 위로 단이 드러나지 않게).
      if (vr < 1 && !out.steppedRiver) level = OUT_LOW;
      levels[k] = level;
      plan.snow[k] = clamp01(snow * 1.25 + (level - 3) * 0.14 * (snow > 0 ? 1 : 0)) * 255;
    }
    if (j % 24 === 23) yield;
  }
  if (base && out.smooth) {
    // 네 칸 네모마다 그 안에서 가장 덜 높아진 만큼만 높인다. 물이나 맵에 닿은 네모는 높이지 않는다.
    const step = 4;
    for (let j = 1; j + step < span; j += step) {
      for (let i = 1; i + step < span; i += step) {
        let up = 9;
        for (let b = -1; b <= step; b++) for (let a = -1; a <= step; a++) {
          const k = i + a + (j + b) * span;
          if (land[k] || wet[k]) up = 0;
          else if (a >= 0 && b >= 0 && a < step && b < step) up = Math.min(up, levels[k] - base[k]);
        }
        for (let b = 0; b < step; b++) for (let a = 0; a < step; a++) {
          const k = i + a + (j + b) * span;
          if (!land[k] && !wet[k]) levels[k] = base[k] + Math.max(0, up);
        }
      }
    }
    yield;
  }
  // 한 칸짜리 돌출과 구덩이는 이웃 단으로 고른다.
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 1; j < span - 1; j++) {
      for (let i = 1; i < span - 1; i++) {
        const k = i + j * span;
        if (land[k] || away[k] < 3 || wet[k] || base) continue;
        const around = [levels[k - 1], levels[k + 1], levels[k - span], levels[k + span]].sort((a, b) => a - b);
        if (levels[k] > around[2] && mid(plan.road, k, j) > 3.5) levels[k] = around[2];
        else if (levels[k] < around[1] && mid(plan.river, k, j) > 1) levels[k] = around[1];
        while (levels[k] > OUT_LOW && mid(plan.road, k, j) > 3.5 && !keepsClear(away[k], levels[k], 0)) levels[k]--;
      }
    }
    yield;
  }
  if (waters.length) {
    // 물가의 땅은 물보다 낮지 않다.
    // 넓은 물에서 세 칸 안의 맵 물(0단) 앞도 0단이다(길 옆이라 물로 채우지 않은 자리에서 맵 물이 떨어지지 않게).
    const lake = (k: number) => land[k] === 1 && hill.isWater((k % span) - OUT_PAD, Math.floor(k / span) - OUT_PAD) && hill.levelAt((k % span) - OUT_PAD, Math.floor(k / span) - OUT_PAD) === 0;
    const beside = (k: number) => {
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (wet[k + a + b * span]) return true;
      return false;
    };
    const next = [1, -1, span, -span];
    for (let k = span * 3; k < span * (span - 3); k++) {
      if (land[k] || wet[k] || levels[k] >= 0) continue;
      if (next.some((s) => wet[k + s]) || (next.some((s) => lake(k + s)) && beside(k))) levels[k] = 0;
    }
    // 물가를 돋우고 나서 몇 칸만 꺼져 남은 구덩이는 메운다.
    const seen = new Uint8Array(span * span);
    for (let k = span * 3; k < span * (span - 3); k++) {
      if (land[k] || seen[k] || levels[k] >= 0 || away[k] > 6 || !beside(k)) continue;
      const pit = [k];
      seen[k] = 1;
      for (let i = 0; i < pit.length && pit.length <= 12; i++) {
        for (const s of next) {
          const n = pit[i] + s;
          if (land[n] || seen[n] || levels[n] >= 0) continue;
          seen[n] = 1;
          pit.push(n);
        }
      }
      if (pit.length <= 12) for (const n of pit) levels[n] = 0;
    }
    // 물빛의 깊이: 가장 가까운 땅까지(맵의 물도 물로 침)
    const { depth } = plan;
    for (let j = 0; j < span; j++) {
      for (let i = 0; i < span; i++) {
        const k = i + j * span;
        depth[k] = wet[k] || (land[k] && hill.isWater(i - OUT_PAD, j - OUT_PAD)) ? 99 : 0;
      }
    }
    const pass = (k: number, steps: readonly (readonly [number, number])[]) => {
      if (!depth[k]) return;
      for (const [s, c] of steps) if (depth[k + s] + c < depth[k]) depth[k] = depth[k + s] + c;
    };
    const back = [[-1, 1], [-span, 1], [-span - 1, 1.41], [-span + 1, 1.41]] as const;
    const ahead = [[1, 1], [span, 1], [span + 1, 1.41], [span - 1, 1.41]] as const;
    for (let y = 1; y < span - 1; y++) for (let x = 1; x < span - 1; x++) pass(x + y * span, back);
    for (let y = span - 2; y > 0; y--) for (let x = span - 2; x > 0; x--) pass(x + y * span, ahead);
    yield;
  }

  // 4. 숲: 맵을 둘러싼 띠와 군데군데의 덩어리. 길과 물은 비워 두고, 사람을 가릴 만큼 크면 세우지 않는다.
  const talls = (list: Outland['woods']) => list.map(([name, share]) => ({ tall: tallOf(name), share }));
  const woods = talls(out.woods);
  const autumnWoods = talls(out.autumnWoods ?? []);
  const brush = out.brush.map(tallOf);
  for (let j = 0; j < span; j++) {
    for (let i = 0; i < span; i++) {
      const k = i + j * span;
      if (land[k]) continue;
      const x = i - OUT_PAD;
      const y = j - OUT_PAD;
      const d = away[k];
      // 시내의 집은 숲보다 나중에 그리므로, 시내와 가까운 자리에는 나무를 세우지 않는다.
      if (out.townSouth && y >= out.townSouth.at - 6) continue;
      const rd = mid(plan.road, k, j);
      const vr = mid(plan.river, k, j);
      if (rd < (out.thicket ? 2.5 : out.flat ? 3.9 : 2.1) || vr < 1 || wet[k]) continue;
      // flat: 높이는 맵의 끝에서 더 올라간 만큼만 따진다.
      const over = base ? levels[k] - base[k] : levels[k];
      const wood = noise((x + du) / 6.5, (y + dv) / 6.5, 76) + (d >= 2 && d <= 7 ? 0.22 : 0) - (rd < 3.2 ? 0.1 : 0);
      const h = hash2((x + du) * 3 + 11, (y + dv) * 5 + 7);
      const lone = hash2(x + du + 301, y + dv + 17);
      const which = out.groves ? Math.min(0.999, Math.max(0, 0.5 + (noise((x + du) / 5.5, (y + dv) / 5.5, 131) - 0.5) * 1.9) * 0.74 + lone * 0.26) : lone;
      const glade = out.groves && noise((x + du) / 7, (y + dv) / 7, 57) > 0.57;
      if (out.thicket) {
        const thick = Math.min(1, d / 6);
        if (h < 0.3 + thick * 0.3) {
          let at = which * woods.reduce((n, { share }) => n + share, 0);
          plan.things[k] = 1 + Math.max(0, woods.findIndex(({ share }) => (at -= share) < 0));
        } else if (brush.length && h > 0.68 + thick * 0.2) plan.things[k] = 101 + Math.floor(which * brush.length);
        continue;
      }
      if (!glade && wood > 0.44 && h < (0.5 + (wood - 0.44) * 1.6) * (out.cover ?? 1)) {
        const red = autumnWoods.length > 0 && hash2(x + 77, y + 91) < plan.autumn[k] / 255;
        const list = red ? autumnWoods : woods;
        // 이 자리에 서도 되는 키의 나무 가운데서 비율대로 고른다.
        let sum = 0;
        for (const { tall, share } of list) if (keepsClear(d, over, tall)) sum += share;
        let at = which * sum;
        for (let c = 0; c < list.length && sum; c++) {
          if (!keepsClear(d, over, list[c].tall)) continue;
          at -= list[c].share;
          if (at >= 0) continue;
          plan.things[k] = (red ? 201 : 1) + c;
          break;
        }
        if (plan.things[k]) continue;
      }
      if (brush.length && h > (glade ? 0.84 : 0.955)) {
        const c = Math.floor(lone * brush.length);
        if (keepsClear(d, over, brush[c])) plan.things[k] = 101 + c;
      }
    }
    if (j % 48 === 47) yield;
  }
  return plan;
}
