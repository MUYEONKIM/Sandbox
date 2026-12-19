import type { Leaf } from '../art/mapleLeaf';
import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';
import { MAP_SIZE } from '../config';
import type { MapInfo } from './maps';
import { BACKHILL } from './hills/backhill';
import { LAKESIDE } from './hills/lakeside';
import { MAPLEWOOD } from './hills/maplewood';

/**
 * 높낮이가 있는 바깥 맵 목록(2026-12-19 언덕 1단계, 사용자 "언덕 뒷산맵은 해당 맵을 통해서 다른맵들도 많이 생성해 오픈월드의 느낌으로 진행할것이다").
 * 맵 하나는 자료 파일 하나(hills/<맵>.ts)와 아래 HILL_MAPS 한 줄이다. 이름·색(MAPS), 높이 규칙(terrain.ts), 바닥·절벽 그리기(art/terrainArt.ts),
 * 화면 회전(interiorTurn.ts TURN_WORKS), 눈(xmas.ts), 미니맵, 블록 금지 칸이 모두 이 자료만 보고 맵 id는 모른다.
 */

/** 맵의 변: west x 0, north y 0, east x 끝, south y 끝 */
export type MapSide = 'west' | 'north' | 'east' | 'south';

/** 길이 맵 가장자리까지 이어진 곳: 변과 그 변을 따라 잰 첫 칸, 폭(칸) */
export interface HillExit {
  side: MapSide;
  from: number;
  width: number;
}

/** 바닥에 얼룩으로 번지는 재질: leaf 낙엽, dirt 마른 흙, stone 돌바닥, dry 마른 풀, sand 모래, gravel 자갈 섞인 모래(물가까지 이어지고 흙길 위에도 덮임) */
export type HillSoil = 'leaf' | 'dirt' | 'stone' | 'dry' | 'sand' | 'gravel';

export interface HillMap {
  /** MAPS에 넣을 값(바닥 타일은 공통이라 뺌) */
  info: Pick<MapInfo, 'name' | 'color' | 'accent' | 'links' | 'background'>;
  /** 글자 지도(terrain.ts Hill) */
  rows: readonly string[];
  /** 흙길: 꺾인 선(이어진 칸 좌표)들과 반폭(칸) */
  paths: readonly (readonly (readonly [number, number])[])[];
  pathHalf: number;
  exits: readonly HillExit[];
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
  /** 크리스마스에도 바닥·나무·놓은 것에 눈을 얹지 않는 맵(내리는 눈은 다른 바깥 맵과 같음, xmas.ts SNOW_MAPS) */
  snowless?: true;
}

export const HILL_MAPS = {
  backhill: BACKHILL,
  lakeside: LAKESIDE,
  maplewood: MAPLEWOOD,
} as const satisfies Record<string, HillMap>;

export type HillMapId = keyof typeof HILL_MAPS;
export const HILL_MAP_IDS = Object.keys(HILL_MAPS) as HillMapId[];

export function isHillMap(id: string): id is HillMapId {
  return Object.hasOwn(HILL_MAPS, id);
}

export const hillMap = (id: HillMapId): HillMap => HILL_MAPS[id];

/** 칸 가운데가 흙길 위인지(눈 얼룩을 길에는 덜 얹음) */
export function onHillPath({ paths, pathHalf }: HillMap, x: number, y: number) {
  const px = x + 0.5;
  const py = y + 0.5;
  return paths.some((points) =>
    points.slice(1).some(([bx, by], i) => {
      const [ax, ay] = points[i];
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(px - ax - t * dx, py - ay - t * dy) < pathHalf;
    }),
  );
}

/** 길 끝의 가장자리 칸들과 거기서 맵 안쪽으로 향하는 방향 */
export function exitCells({ side, from, width }: HillExit, size = MAP_SIZE) {
  const end = size - 1;
  const inward = side === 'west' ? { dx: 1, dy: 0 } : side === 'north' ? { dx: 0, dy: 1 } : side === 'east' ? { dx: -1, dy: 0 } : { dx: 0, dy: -1 };
  const cells = Array.from({ length: width }, (_, i) =>
    side === 'west' ? { x: 0, y: from + i } : side === 'north' ? { x: from + i, y: 0 } : side === 'east' ? { x: end, y: from + i } : { x: from + i, y: end },
  );
  return { cells, inward };
}
