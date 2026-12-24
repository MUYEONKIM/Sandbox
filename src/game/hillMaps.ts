import type { HillLookId } from '../art/hillLook';
import type { Leaf } from '../art/mapleLeaf';
import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';
import type { MapInfo } from './maps';
import type { Outland } from './outland';
import { BACKHILL } from './hills/backhill';
import { BAMBOO } from './hills/bamboo';
import { CAPE } from './hills/cape';
import { DESERT } from './hills/desert';
import { GLACIER } from './hills/glacier';
import { HOTSPRING } from './hills/hotspring';
import { LAGOON } from './hills/lagoon';
import { LAKESIDE } from './hills/lakeside';
import { MAPLEWOOD } from './hills/maplewood';
import { BONEVALE } from './hills/bonevale';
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
}

export interface HillRoad {
  points: readonly (readonly [number, number])[];
  half: number;
}

/** 바닥에 얼룩으로 번지는 재질: leaf 낙엽, dirt 마른 흙, stone 돌바닥, dry 마른 풀, sand 모래, gravel 자갈 섞인 모래(물가까지 이어지고 흙길 위에도 덮임), ice 걸을 수 있는 얼음(deepSnow 맵만, 길 위에도 덮임) */
export type HillSoil = 'leaf' | 'dirt' | 'stone' | 'dry' | 'sand' | 'gravel' | 'ice' | 'grass';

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
  /** 한 칸을 막고 서는 나무·덤불·바위. leaf를 적으면 잎을 가을 빛깔로 물들인다(art/mapleLeaf.ts). */
  trees: readonly { sprite: SpriteName; x: number; y: number; leaf?: Leaf }[];
  /** 여러 칸 소품(건물처럼 놓고 칸을 막음). (x, y)는 차지하는 칸의 위쪽 귀퉁이, 모든 칸이 같은 단이어야 한다. */
  props?: readonly { sprite: SpriteName; x: number; y: number; w: number; d: number }[];
  /** 블록 그림으로 세우는 꾸밈(놓은 블록이 아니라 맵에 붙은 것). 막는 블록이면 칸도 막는다. */
  pieces?: readonly { id: BlockId; x: number; y: number }[];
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
  /** 따뜻한 물: 크리스마스에도 물가에는 눈이 쌓이지 않고 살얼음도 끼지 않는다. */
  warmWater?: true;
  /** 김이 피어오르는 칸들(art/steam.ts) */
  steams?: readonly (readonly [x: number, y: number])[];
  /** 크리스마스와 상관없이 늘 눈이 내리고 깊게 쌓인 맵: 바닥은 눈밭과 다져진 눈길(workGround.ts), 나무와 꾸밈에는 두꺼운 눈(art/deepSnow.ts) */
  deepSnow?: true;
  /** 맵 바깥으로 이어져 보이는 땅(outland.ts). 적지 않으면 예전처럼 맵이 배경색 위에 떠 보인다. */
  outland?: Outland;
}

export const HILL_MAPS = {
  backhill: BACKHILL,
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
} as const satisfies Record<string, HillMap>;

export type HillMapId = keyof typeof HILL_MAPS;
export const HILL_MAP_IDS = Object.keys(HILL_MAPS) as HillMapId[];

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

/**
 * 처음에 읽지 않았을 수 있어 이 맵을 그리기 전에 있어야 하는 그림들: 대표 장소와 유적(land/, ruin/. 다른 방향 그림은 읽는 쪽의 spriteViews가 더함),
 * 늘 눈이 깊은 맵은 내리는 눈과 세워 둔 것 모두(크리스마스가 아니면 xmas/ 그림을 처음에 읽지 않음)
 */
export function hillSprites(id: HillMapId): SpriteName[] {
  const { deepSnow, trees, props = [], outland } = hillMap(id);
  const beyond = outland ? [...[...outland.woods, ...(outland.autumnWoods ?? [])].map(([name]) => name), ...outland.brush] : [];
  const names = new Set<SpriteName>([...[...trees, ...props].map(({ sprite }) => sprite), ...beyond].filter((name) => deepSnow || /^(land|ruin)\//.test(name)));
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
