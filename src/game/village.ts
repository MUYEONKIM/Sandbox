import { hash2, Rng } from '../art/pixels';
import type { Leaf } from '../art/mapleLeaf';
import type { SpriteName } from '../art/sprites';
import { MAP_SIZE, PLAINS_SIZE } from '../config';
import type { Building } from './map';
import { BARN, BOARD, CAVE, CLINIC, COOP, EXCHANGE, FAME, KITCHEN, SMITHY, TAVERN, VILLA, type Area } from './maps';
import type { Tile } from './world';
import { VILLAGE_CAMP_PROPS, VILLAGE_MAILBOX } from './campfire';
import { XMAS, XMAS_PLAZA, XMAS_REMOVED } from './xmas';
import { TOWN_BENCHES, TOWN_PROPS, TOWN_STOPS, TOWN_WATER } from './townPlan';
import { decorKey, isDecorGone } from './townDecor';
import { HOMES } from './homes';
import { villaSite } from './villaSite';
import { downMoved } from './downSite';

/**
 * 2026-12-12 B2 배치(townPlan.ts): 길·광장 바닥은 미리 구운 한 장 그림에 들어 있어 칸 바닥 타일(floorTiles)을 깔지 않는다.
 * 예전 돌길(STONE_ROADS)·산길 흙길·흩어 심던 나무와 꽃·산울타리·옛 소나무·전나무·빌라 앞뜰 벤치는 B2 지도에 없어 뺐다.
 */

/** 아이티공간, 상점, 노동청 말고 세운 건물과 마을 소품 */
const BUILDINGS: Building[] = [
  { sprite: TAVERN.sprite, x: TAVERN.x, y: TAVERN.y, w: TAVERN.w, d: TAVERN.d },
  { sprite: COOP.sprite, x: COOP.x, y: COOP.y, w: COOP.w, d: COOP.d },
  // 거래소와 성형외과를 번화가로 옮기면(downSite.ts) 시작마을에는 세우지 않는다. 빈자리 꾸밈은 townPlan.ts
  ...(downMoved() ? [] : [{ sprite: EXCHANGE.sprite, x: EXCHANGE.x, y: EXCHANGE.y, w: EXCHANGE.w, d: EXCHANGE.d }]),
  { sprite: SMITHY.sprite, x: SMITHY.x, y: SMITHY.y, w: SMITHY.w, d: SMITHY.d },
  { sprite: CAVE.sprite, x: CAVE.x, y: CAVE.y, w: CAVE.w, d: CAVE.d },
  // 빌라를 다른 맵으로 옮기면(villaSite.ts) 시작마을에는 세우지 않는다. 빈자리는 그대로 둔다.
  ...(villaSite() ? [] : [{ sprite: VILLA.sprite, x: VILLA.x, y: VILLA.y, w: VILLA.w, d: VILLA.d }]),
  ...(downMoved() ? [] : [{ sprite: CLINIC.sprite, x: CLINIC.x, y: CLINIC.y, w: CLINIC.w, d: CLINIC.d }]),
  { sprite: KITCHEN.sprite, x: KITCHEN.x, y: KITCHEN.y, w: KITCHEN.w, d: KITCHEN.d },
  { sprite: BARN.sprite, x: BARN.x, y: BARN.y, w: BARN.w, d: BARN.d },
  // 농장과 과수원으로 나가는 나무 문: 기둥 사이 칸은 지나다닌다.
  { sprite: 'town/farm-arch-x', x: 63, y: 26, w: 1, d: 4, open: [63, 27, 63, 28] },
  { sprite: 'town/orchard-arch-x', x: 63, y: 31, w: 1, d: 4, open: [63, 32, 63, 33] },
  // 단독주택 10채(2026-12-18, homes.ts)
  ...HOMES.map(({ sprite, x, y, w, d }) => ({ sprite, x, y, w, d })),
  // 가운데 광장 모닥불과 산길 아치(campfire.ts). 크리스마스 동안은 모닥불 대신 큰 트리(xmas.ts XMAS_PLAZA)
  ...(XMAS ? [...VILLAGE_CAMP_PROPS.filter((p) => !XMAS_REMOVED.has(p.sprite)), ...XMAS_PLAZA] : VILLAGE_CAMP_PROPS),
  { sprite: VILLAGE_MAILBOX.sprite, x: VILLAGE_MAILBOX.x, y: VILLAGE_MAILBOX.y, w: 1, d: 1 },
  // B2 소품(townPlan.ts TOWN_PROPS, 철에 맞는 것만)
  ...TOWN_PROPS.map(({ sprite, x, y, w, d }) => ({ sprite, x, y, w, d })),
];
/** BUILDINGS 가운데 B2 소품(지울 수 있는 것, 그루터기는 townDecor가 뺌) */
const TOWN_PROP_AT: ReadonlySet<Building> = new Set(BUILDINGS.slice(BUILDINGS.length - TOWN_PROPS.length).filter((b) => b.sprite !== 'campfire/vstump'));

const FIXED_TREES: Tree[] = [
  // 명예의 전당 간판과 게시판(B2 시장 어귀, maps.ts)
  { sprite: FAME.sprite, x: FAME.x, y: FAME.y },
  { sprite: BOARD.sprite, x: BOARD.x, y: BOARD.y },
  // 벤치 33(townPlan.ts TOWN_BENCHES, 앉는 자리 campfire.ts TOWN_BENCH_SEATS)
  ...TOWN_BENCHES.map(({ x, y }) => ({ sprite: 'villa/bench-out' as SpriteName, x, y })),
  // 정류장 표지판(townPlan.ts TOWN_STOPS, cityTransit.ts)
  ...TOWN_STOPS.map(({ sprite, x, y }) => ({ sprite, x, y })),
];

export function eachTile([x0, y0, x1, y1]: Area, visit: (x: number, y: number) => void) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) visit(x, y);
  }
}

/** 시작마을 칸 번호(맵 한 변 PLAINS_SIZE, 2026-12-11 넓히기로 64) */
export const tileIndex = (x: number, y: number) => x + y * PLAINS_SIZE;

/** 같은 칸에는 항상 같은 타일이 나오도록 좌표로 고른다. */
export function pickTile(tiles: number[], x: number, y: number) {
  return tiles[Math.floor(hash2(x, y) * tiles.length)];
}

export interface TileProp extends Tile {
  tile: number;
}

export interface Tree extends Tile {
  sprite: SpriteName;
  /** 잎을 가을 빛깔로 바꾼 사본으로 세운다(art/mapleLeaf.ts) */
  leaf?: Leaf;
}

export interface Scenery {
  /** 칸 번호 → 맵 기본 바닥 대신 까는 타일 */
  floorTiles: Map<number, number>;
  /** 칸 번호 → 바닥에 그려 넣어 밟고 지나갈 수 있는 타일 */
  decals: Map<number, number>;
  /** 칸을 차지하고 서 있는 타일 */
  props: TileProp[];
  /** 칸을 차지하고 서 있는 나무와 게시판 */
  trees: Tree[];
}

export interface Village extends Scenery {
  buildings: Building[];
  water: Tile[];
}

/**
 * 칸을 차지해 가며 장식을 흩어 놓는 도구. 시드가 같으면 항상 같은 배치가 나온다.
 * 46칸 범위만 본다: 시작마을을 64칸으로 넓힌 뒤(2026-12-11)에도 꽃 자리가 바뀌지 않게 예전 땅에만 흩는다.
 */
export function makePlot(seed: number) {
  const rng = new Rng(seed);
  /** 길, 건물, 물처럼 이미 쓰고 있는 칸 */
  const used = new Uint8Array(MAP_SIZE * MAP_SIZE);
  const at = (x: number, y: number) => x + y * MAP_SIZE;

  const mark = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < MAP_SIZE && y < MAP_SIZE) used[at(x, y)] = 1;
  };
  const isFree = (x: number, y: number) => used[at(x, y)] === 0;

  /** 자기와 주변 8칸이 비어 있어야 한다. 그래서 흩어 놓은 장애물끼리 길을 막지 못한다. */
  const hasRoom = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        const inside = nx >= 0 && ny >= 0 && nx < MAP_SIZE && ny < MAP_SIZE;
        if (inside && !isFree(nx, ny)) return false;
      }
    }
    return true;
  };

  /** 조건에 맞는 칸을 골라 count개를 놓는다. */
  const scatter = (count: number, fits: (x: number, y: number) => boolean, place: (x: number, y: number) => void) => {
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 40; tries++) {
      const x = rng.int(0, MAP_SIZE - 1);
      const y = rng.int(0, MAP_SIZE - 1);
      if (!fits(x, y)) continue;
      place(x, y);
      mark(x, y);
      placed++;
    }
  };

  return { rng, mark, isFree, hasRoom, scatter };
}

/**
 * 시작마을: 건물·소품·게시판·벤치(B2). 길과 광장은 바닥 그림에 있다.
 * 플레이어가 지운 소품·벤치(2026-12-13, townDecor.ts)는 빼고 놓는다. 맵을 그릴 때마다 부른다(GameScene.showMap이 먼저 beginDecorBuild).
 */
export function layoutVillage(): Village {
  const kept = (b: { x: number; y: number }) => !isDecorGone(decorKey(b.x, b.y));
  const buildings = BUILDINGS.filter((b) => !TOWN_PROP_AT.has(b) || kept(b));
  const trees = FIXED_TREES.filter((t) => t.sprite !== 'villa/bench-out' || kept(t));
  return { floorTiles: new Map(), decals: new Map(), props: [], trees, buildings, water: [...TOWN_WATER] };
}
