import { hash2, Rng } from '../art/pixels';
import type { SpriteName } from '../art/sprites';
import { MAP_SIZE, PLAINS_SIZE } from '../config';
import type { Building } from './map';
import { BOARD, CASTLE, CAVE, CLINIC, COOP, EXCHANGE, PORTAL_MARGIN, FAME, isInside, OFFICE, portalsOf, SHOP, SMITHY, TAVERN, VILLA, VILLAGE_DOORS, type Area } from './maps';
import type { Tile } from './world';
import { CAMP_RESERVED, PLAZA_LAMPS, TRAIL_DIRT, TRAIL_TILES, TRAIL_TREES, VILLAGE_CAMP_PROPS, VILLAGE_MAILBOX } from './campfire';
import { XMAS, XMAS_PLAZA, XMAS_REMOVED } from './xmas';
import { TOWN_BENCHES, TOWN_HEDGE_ROWS, TOWN_PROPS } from './townPlan';

/** tiles.png의 타일 번호 */
const PAVING = [63, 63, 63, 63, 61];
const HEDGES = [27, 28];
const FLOWERS = [41, 44, 46, 47];

/** 시드를 고정해야 모든 플레이어에게 같은 마을이 보이고 충돌 판정도 같아진다. */
const SEED = 7919;

/**
 * 시작마을은 중요한 건물만 두고 장식을 최소로 한다(2026-11-11 사용자 요청 "너무 많이 꾸며져 있다").
 * 블록과 꾸미기를 누구나 어디에나 놓을 수 있으니 빈 땅을 넉넉히 남긴다.
 * 2026-11-16부터 나무는 정한 자리(FIXED_TREES)에만 심는다. 무작위로 심으면 건물이 하나만 늘어도 자리가 통째로 바뀌어
 * 나무가 안내판을 가리거나 맵 귀퉁이 밖으로 걸쳐 보였다(사용자 "가려지면 안 되고 지형지물이 잘 조화되게", 자리는 디자인 세션이 정함).
 */
const TREE_COUNT = 0;
const FLOWER_COUNT = 18;
const SLIM_TREES: SpriteName[] = ['pinetree', 'firtree'];
const ALL_TREES: SpriteName[] = ['pinetree', 'firtree', 'oaktree'];

/**
 * 나무는 화면 위쪽으로 솟아 뒤에 있는 것을 가린다. 품이 넓은 참나무는
 * 뒤에 가릴 것이 적은 맵 안쪽 귀퉁이(x + y가 작은 곳)에만 심는다.
 */
const OAK_LINE = 30;


/**
 * 길은 모두 같은 돌길이다(2026-11-15 사용자 요청 "도로 색깔이 다르다"). 건물은 성 둘레 네 방향에 고루 나눴다(같은 날 "건물이 다
 * 상단에 몰려 있다"): 위쪽 노동청, 오른쪽 농협(농장 길 옆), 아래쪽 도박장(던전 길 옆), 왼쪽 상점과 증권거래소(전쟁터 길 옆).
 * 자리는 에이전트가 정했다.
 */
const STONE_ROADS: Area[] = [
  // 2026-11-28 아이티공간을 왼쪽 위로 옮기며 성문 앞 광장 [29, 19, 33, 28]과 옛 상점 길 [3, 25, 13, 26]을 뺐다(디자인 세션 14 chosen.roads).
  // 아이티공간 정문 앞에서 링 도로 왼쪽까지, 상점 문 앞
  [11, 15, 13, 17],
  [3, 39, 4, 40],
  // 상점 새 입구(2026-11-28 안 A, shop-fix.json road): 문 앞 칸 (9, 32)에서 광장 쪽 동서 돌길까지
  [9, 32, 13, 33],
  // 가운데 캠프파이어로 이어지던 네 길(CAMP_ROADS)은 2026-12-04 넓은 중앙 광장이 덮어 뺐다(디자인 세션 14 4~6판 center4.always.roads).
  // 명예의 전당과 게시판 간판 앞으로
  [34, 21, 37, 22],
  [34, 26, 37, 27],
  // 성을 두르는 길
  [14, 14, 33, 15],
  [14, 32, 33, 33],
  [14, 14, 15, 33],
  [32, 14, 33, 33],
  // 노동청: 성을 두르는 길 왼쪽 위 귀퉁이에서 위로, 다시 왼쪽으로
  [14, 6, 15, 13],
  [10, 6, 13, 7],
  // 상점(2026-11-28부터 왼쪽 아래): 전쟁터 길에서 왼쪽으로(예전 증권거래소 길)
  [5, 39, 13, 40],
  // 농협: 농장 길에서 오른쪽으로
  [34, 10, 40, 11],
  // 대장간: 문 앞에서 던전 길까지(2026-11-16)
  [23, 41, 31, 42],
  // 도박장: 던전 길에서 위로
  [42, 37, 43, 42],
  // 빌라: 현관 문에서 성을 두르는 길까지(2026-11-27, 디자인 세션 11). 2026-12-06 빌라와 같이 네 칸 옮김(끝 y 13은 성 둘레 길 y 14 바로 앞)
  [VILLA.door.x, VILLA.door.y, VILLA.door.x + 1, 13],
  // 성형외과: 문 앞 칸에서 농장 길(x 32)까지 두 칸 폭 돌길(2026-12-06 빌라와 농협 사이로 옮기며, 농협 길처럼 농장 길에 붙임, 제가 정한 것)
  [CLINIC.door.x, CLINIC.door.y, 31, CLINIC.door.y + 1],
  // 농장(오른쪽 귀퉁이)
  [32, 1, 33, 13],
  [32, 1, 44, 2],
  // 전쟁터(왼쪽 귀퉁이)
  [14, 34, 15, 44],
  [1, 43, 15, 44],
  // 던전 입장(아래 귀퉁이)
  [32, 34, 33, 44],
  [34, 43, 44, 44],
];

/** 아이티공간, 상점, 노동청 말고 세운 건물: 도박장이 된 주점, 농협, 증권거래소, 대장간, 동굴(기존 던전 입구), 빌라, 성형외과 */
const BUILDINGS: Building[] = [
  { sprite: TAVERN.sprite, x: TAVERN.x, y: TAVERN.y, w: TAVERN.w, d: TAVERN.d },
  { sprite: COOP.sprite, x: COOP.x, y: COOP.y, w: COOP.w, d: COOP.d },
  { sprite: EXCHANGE.sprite, x: EXCHANGE.x, y: EXCHANGE.y, w: EXCHANGE.w, d: EXCHANGE.d },
  { sprite: SMITHY.sprite, x: SMITHY.x, y: SMITHY.y, w: SMITHY.w, d: SMITHY.d },
  { sprite: CAVE.sprite, x: CAVE.x, y: CAVE.y, w: CAVE.w, d: CAVE.d },
  { sprite: VILLA.sprite, x: VILLA.x, y: VILLA.y, w: VILLA.w, d: VILLA.d },
  // 성형외과(2026-12-06, 같은 날 농협 오른쪽에서 빌라와 농협 사이로 옮김)
  { sprite: CLINIC.sprite, x: CLINIC.x, y: CLINIC.y, w: CLINIC.w, d: CLINIC.d },
  // 가운데 2×2칸 캠프파이어와 서쪽 숲 산길 아치(2026-11-28, 2026-12-04 옮김, campfire.ts). 크리스마스 동안은 모닥불 대신 큰 트리·둘레 통나무·눈사람·선물(2026-12-04, xmas.ts)
  ...(XMAS ? [...VILLAGE_CAMP_PROPS.filter((p) => !XMAS_REMOVED.has(p.sprite)), ...XMAS_PLAZA] : VILLAGE_CAMP_PROPS),
  // 넓은 중앙 광장 등 둘과 우편함(2026-12-04, 늘)
  ...PLAZA_LAMPS,
  { sprite: VILLAGE_MAILBOX.sprite, x: VILLAGE_MAILBOX.x, y: VILLAGE_MAILBOX.y, w: 1, d: 1 },
  // 넓힌 땅 소품(2026-12-11, townPlan.ts TOWN_PROPS). xmas/ 그림은 크리스마스가 꺼지면 읽지 않으므로(sprites.ts) 그 소품도 뺀다.
  ...TOWN_PROPS.filter(({ sprite }) => XMAS || !sprite.startsWith('xmas/')).map(({ sprite, x, y, w, d }) => ({ sprite: sprite as SpriteName, x, y, w: w ?? 1, d: d ?? 1 })),
];

const FIXED_TREES: Tree[] = [
  // 옛 성문 양옆 소나무 (30, 20)·(18, 17)은 2026-12-04 넓은 중앙 광장 안이라 뺐다(디자인 세션 14 4~6판 removeTrees).
  // 광장 오른쪽 잔디밭의 명예의 전당 간판과 게시판
  { sprite: FAME.sprite, x: FAME.x, y: FAME.y },
  { sprite: BOARD.sprite, x: BOARD.x, y: BOARD.y },
  // 귀퉁이 포탈 길 안내판 셋은 2026-11-28 뺐다(maps.ts 주석). 아래는 서쪽 숲 산길 어귀 나무 넷(2026-12-04 6판, campfire.ts TRAIL_TREES)
  ...TRAIL_TREES,
  // 마을 나무(2026-11-16 디자인 세션이 포탈·안내판을 가리지 않는 자리로 고름, occlusion.md). 참나무 (23, 7)와 소나무 (29, 4)는
  // 2026-11-27 빌라 자리라 뺐다(사용자 "둘 다 빼고 그 자리에").
  { sprite: 'firtree', x: 39, y: 17 },
  { sprite: 'pinetree', x: 41, y: 33 },
  // 전나무 (6, 13)은 2026-11-28 아이티공간 바닥이라 뺐다.
  { sprite: 'firtree', x: 21, y: 43 },
  // 빌라 앞뜰 벤치 둘(장식, 칸 하나를 막음, 앉기 없음, 디자인 세션 11). 2026-12-06 빌라와 같이 옮기려고 빌라 자리에서 셈(옛 (22, 11)·(27, 11))
  { sprite: 'villa/bench-out', x: VILLA.x + 1, y: 11 },
  { sprite: 'villa/bench-out', x: VILLA.x + 6, y: 11 },
  // 넓힌 땅 벤치(2026-12-11, townPlan.ts TOWN_BENCHES, 앉는 자리 campfire.ts TOWN_BENCH_SEATS)
  ...TOWN_BENCHES.map(({ x, y }) => ({ sprite: 'villa/bench-out' as SpriteName, x, y })),
];

/** 울타리처럼 줄지어 심은 덤불: 성 앞 정원. 가운데는 지나다닐 수 있게 비운다. */
const HEDGE_ROWS: Area[] = [
  [18, 30, 22, 30],
  [24, 30, 28, 30],
  // 빌라 앞 양쪽(2026-11-27, 현관 돌길은 비움). 2026-12-06 빌라와 같이 옮기려고 빌라 자리에서 셈(옛 [21, 8, 22, 8]·[27, 8, 28, 8])
  [VILLA.x, VILLA.y + 6, VILLA.x + 1, VILLA.y + 6],
  [VILLA.x + 6, VILLA.y + 6, VILLA.x + 7, VILLA.y + 6],
  // 넓힌 땅 정원 산울타리(2026-12-11, townPlan.ts)
  ...TOWN_HEDGE_ROWS,
];

/** 나무를 심지 않는 구역: 건물과 그 앞길 둘레 */
const TREELESS: Area[] = [
  [3, 3, 16, 13],
  [1, 14, 13, 28],
  [2, 30, 13, 41],
  [34, 3, 42, 12],
  [34, 34, 45, 45],
  [34, 19, 40, 28],
  [16, 34, 31, 44],
  [16, 0, 31, 13],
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

/** 시작마을: 성을 두른 돌길, 포탈로 가는 흙길, 성 앞 정원, 드문드문한 나무와 꽃 */
export function layoutVillage(): Village {
  const { rng, mark, isFree, hasRoom, scatter } = makePlot(SEED);
  const floorTiles = new Map<number, number>();
  const decals = new Map<number, number>();
  const props: TileProp[] = [];
  const trees: Tree[] = [...FIXED_TREES];

  for (const area of STONE_ROADS) {
    eachTile(area, (x, y) => {
      floorTiles.set(tileIndex(x, y), pickTile(PAVING, x, y));
      mark(x, y);
    });
  }

  // 캠프파이어 산길 흙길(서쪽 숲 아치 앞에서 성 둘레 길 서쪽까지, 2026-12-04 6판). 바닥 그림(campfire.ts VILLAGE_FIELD)에도 같은 자리로 칠해져 있다.
  for (const { x, y } of TRAIL_DIRT) {
    floorTiles.set(tileIndex(x, y), TRAIL_TILES[(x * 3 + y * 5) % TRAIL_TILES.length]);
    mark(x, y);
  }
  // 넓은 중앙 광장(블록 못 놓는 칸, 일어나는 칸 포함)에는 꽃을 두지 않는다.
  for (const { x, y } of CAMP_RESERVED) mark(x, y);

  for (const { x, y, w, d } of [OFFICE, CASTLE, SHOP, ...BUILDINGS]) eachTile([x, y, x + w - 1, y + d - 1], mark);

  // 건물 출입문(2026-11-28 걸어서 지나가는 문)은 예전 포탈 칸(지금 문 앞 칸) 둘레와 예전 도착 칸을 그대로 비운다(나무·꽃 자리가 바뀌지 않게).
  const cleared = [
    ...portalsOf('plains')
      .filter((portal) => !portal.door)
      .map((portal) => ({ at: { x: portal.x, y: portal.y }, landing: portal.landing })),
    ...VILLAGE_DOORS.map((door) => ({ at: door.front, landing: door.old })),
  ];
  for (const { at, landing } of cleared) {
    const c = PORTAL_MARGIN;
    eachTile([at.x - c, at.y - c, at.x + c, at.y + c], mark);
    mark(landing.x, landing.y);
  }

  for (const { x, y } of FIXED_TREES) mark(x, y);
  for (const area of HEDGE_ROWS) {
    eachTile(area, (x, y) => {
      props.push({ x, y, tile: pickTile(HEDGES, x, y) });
      mark(x, y);
    });
  }

  const canPlant = (x: number, y: number) => hasRoom(x, y) && !TREELESS.some((area) => isInside(area, x, y));
  scatter(TREE_COUNT, canPlant, (x, y) => {
    trees.push({ x, y, sprite: rng.pick(x + y < OAK_LINE ? ALL_TREES : SLIM_TREES) });
  });
  scatter(FLOWER_COUNT, isFree, (x, y) => decals.set(tileIndex(x, y), rng.pick(FLOWERS)));

  return { floorTiles, decals, props, trees, buildings: BUILDINGS, water: [] };
}
