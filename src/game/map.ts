import { penFences } from './ranchPlan';
import { ORCHARD_WILD } from './orchardPlan';
import { fieldProp } from '../art/fieldLeaves';
import { Rng } from '../art/pixels';
import { BLOCKS, footprintOf, isFlat, type BlockId } from '../blocks';
import { CAFE_FURNITURE } from './cafe';
import { homeFurniture } from './homes';
import { KITCHEN_FURNITURE } from './kitchenRoom';
import { fillMineMap } from './mine';
import { isShopRoom, shopFurniture } from './shopRooms';
import { villaFurniture } from './villaRooms';
import type { SpriteName } from '../art/sprites';
import { MAP_SIZE, PLAINS_SIZE } from '../config';
import { CAMP_TREES } from './campfire';
import { waySprites } from './waySigns';
import { CASTLE, isAdventure, isDungeon, MAPS, OFFICE, PORTAL_MARGIN, portalsOf, SHOP, type Area, type MapId, type WorkId } from './maps';
import { layoutDungeon } from './dungeon';
import { advLamps, advMap, advSize, infernus, decoArt } from './adventureMaps';
import { FARM_ROAD_TILES, isPlot } from './farm';
import {
  BULL,
  CASINO_FURNITURE,
  COUNTER,
  EXCHANGE_FURNITURE,
  FLOORS,
  isTower,
  ROOM_PROPS,
  SNAIL_TRACK,
  type PartitionKind,
  ANNEX_SWITCH,
} from './tower';
import { layoutBattlefield, type BattleProp } from './battlefield';
import { layoutVillage, type Scenery } from './village';
import type { Tile } from './world';
import { WORK_LAYOUTS } from './workLayouts';
import { FARM_PROPS, farmFences, type FenceEdge } from './farmLayout';
import { npcsOf, wanders } from './npcs';
import { TOWN_FIXTURE_CELLS, TOWN_RESERVED } from './townPlan';
import { exitCells, hillMap, hillSize, isHillMap, STOP_SPRITE, type HillMapId } from './hillMaps';
import { isRunMap } from './runMaps';
import { Hill } from './terrain';
import { decorFreedCells, decorGoneAt, isDecorGone, offSeasonFreedCells, TOWN_DECOR } from './townDecor';
import { roomClosed, roomFurniture, roomProps, roomReserved } from './cityRooms';
import { dressFurniture, dressProps } from './roomDress';
import { hillBuildings } from './cityBuildings';

/** Void는 아무것도 없는 칸이다. 건물 안처럼 맵의 일부만 쓸 때 나머지를 채운다. */
export const Terrain = { Ground: 0, Water: 1, Void: 2 } as const;

/** 맵에 놓인 건물. (x, y)는 차지하는 칸의 위쪽 모서리다. */
export interface Building extends Tile {
  sprite: SpriteName;
  w: number;
  d: number;
  /** 막지 않는 칸 [x0, y0, x1, y1](hillMaps.ts props) */
  open?: readonly [x0: number, y0: number, x1: number, y1: number];
}

/** 건물 층 안을 나누는 벽 칸 */
export interface PartitionTile extends Tile {
  kind: PartitionKind;
}

/** 맵에 박혀 있는 장식 벽. 블록 그림을 쓰지만 회수할 수 없다. */
export interface FixedWall extends Tile {
  id: BlockId;
}

export interface GameMap extends Scenery {
  /** 맵 한 변의 칸 수. 칸 번호는 x + y * size다. */
  size: number;
  /** 바닥에 섞어 까는 타일 번호 */
  floor: number[];
  /** 타일 그림에서 윗면이 시작하는 높이 (아트 픽셀) */
  floorTop: number;
  terrain: Uint8Array;
  /** 맵에 고정된 장애물 칸 */
  solid: Uint8Array;
  /** 자원을 캘 수 있는 칸 */
  spots: Tile[];
  buildings: Building[];
  /** 블록을 놓을 수 있는 구역 */
  buildZones: Area[];
  /** 바닥이 있는 범위. 미니맵이 이 범위를 그린다. */
  bounds: Area;
  /** 난간이 서 있는 칸 */
  railings: Tile[];
  /** 장식 벽 */
  walls: FixedWall[];
  /** 건물 층 안의 벽. 칸을 막고 뛰어넘을 수도 없다. */
  partitions: PartitionTile[];
  /** 블록을 놓으면 안 되는 칸. 숨은 방을 여는 칸이 막히지 않게 한다. */
  reserved: Tile[];
  /** 전쟁터 전용 장애물과 포탄 구덩이 */
  battleProps: BattleProp[];
  /** 칸 사이 변을 막는 울타리(농장 farmLayout.ts, 목장의 구역 ranchPlan.ts). 걸음(World.canStep)과 점프가 넘지 못한다. */
  fences: FenceEdge[];
  /** 모험 맵의 Infernus 조각(infernus.png). (x, y)가 맨 앞 칸이고 막는 칸은 이미 solid에 넣었다. */
  pieces: { id: string; x: number; y: number }[];
  /** 모험 맵 새 바닥(2026-11-20): 칸 번호 → 지역 아틀라스 tiles 번호(땅 칸만). tiles.png 번호인 floorTiles와 섞지 않는다. */
  decoTiles: Map<number, number>;
  /** 모험 맵 새 서 있는 조각(지역 아틀라스 props). (x, y)가 맨 앞 칸이고 막는 칸은 이미 solid에 넣었다. */
  decoPieces: { id: string; x: number; y: number }[];
  /** 땅 높낮이(2026-12-19 언덕, terrain.ts). 평평한 맵은 null이다. */
  hill: Hill | null;
  /** 블록 금지 칸(reserved) 가운데 바닥 타일은 깔 수 있는 칸(비탈·계단의 두 끝 칸). 높낮이가 있는 맵만 쓴다. */
  tileOpen: ReadonlySet<number>;
  /** 아무것도 놓을 수 없는 맵(runMaps.ts) */
  noBlocks?: true;
}

/** 작업장 건물이 들어가는 자리. 도착하는 귀퉁이 근처다. */
const WORK_SITE = { x: 38, y: 38, w: 4, d: 4 };

/** 작업장을 꾸미는 건물. 벌목장 오두막(cabin)은 시작마을 농협을 현대풍으로 다시 그리기 전의 초가집 그림이다(2026-11-15). */
const WORK_BUILDINGS: Partial<Record<MapId, SpriteName>> = {
  quarry: 'watchtower',
  logging: 'cabin',
  gathering: 'fruit',
  fishing: 'fish',
};

/**
 * 작업장 장식 벽: 도착하는 귀퉁이 근처에 한두 줄만 둔다. [블록, x0, y0, x1, y1] (끝 칸 포함)
 * 자원, 물, 건물, 포탈 근처와 겹치는 칸은 건너뛴다.
 */
const WORK_WALLS: Record<WorkId, [BlockId, number, number, number, number][]> = {
  // 채석장: 돌벽으로 두른 돌 쌓아 두는 곳
  quarry: [
    ['stone', 32, 41, 35, 41],
    ['stone', 32, 37, 32, 40],
  ],
  // 벌목장: 나무 울타리
  logging: [
    ['wood', 31, 43, 35, 43],
    ['wood', 31, 39, 31, 42],
  ],
  // 채집장: 밭 가장자리 덤불
  gathering: [
    ['hedge', 32, 35, 36, 35],
    ['hedge', 32, 36, 32, 38],
  ],
  // 낚시터: 물가 나무 울타리
  fishing: [
    ['wood', 34, 36, 37, 36],
    ['wood', 37, 32, 37, 35],
  ],
};

/** 작업장 자원은 이 간격의 격자에 흩어 놓는다. */
const SPOT_SPACING = 6;
/** 맵 가장자리와 포탈 근처를 비워 둔다. */
const SPOT_MARGIN = 3;
const PORTAL_CLEARANCE = 9;

const POND_RADIUS = 13;
const POND_CENTER = Math.floor(MAP_SIZE / 2);

function scatterSpots(id: MapId, solid: Uint8Array): Tile[] {
  const rng = new Rng(id.length * 7919 + id.charCodeAt(0));
  const spots: Tile[] = [];
  const end = MAP_SIZE - 1;
  for (let gy = SPOT_MARGIN; gy < MAP_SIZE - SPOT_MARGIN; gy += SPOT_SPACING) {
    for (let gx = SPOT_MARGIN; gx < MAP_SIZE - SPOT_MARGIN; gx += SPOT_SPACING) {
      const x = gx + rng.int(0, SPOT_SPACING - 2);
      const y = gy + rng.int(0, SPOT_SPACING - 2);
      if (x > end - PORTAL_CLEARANCE && y > end - PORTAL_CLEARANCE) continue;
      spots.push({ x, y });
      solid[x + y * MAP_SIZE] = 1;
    }
  }
  return spots;
}

/** 낚시터 가운데에 연못을 파고, 물가 칸 몇 곳을 낚시 자리로 쓴다. */
function digPond(terrain: Uint8Array): Tile[] {
  const isWater = (x: number, y: number) => Math.hypot(x - POND_CENTER, y - POND_CENTER) <= POND_RADIUS;
  const spots: Tile[] = [];
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      if (!isWater(x, y)) continue;
      terrain[x + y * MAP_SIZE] = Terrain.Water;
      const shore = !isWater(x + 1, y) || !isWater(x - 1, y) || !isWater(x, y + 1) || !isWater(x, y - 1);
      if (shore && (x + y * 3) % 5 === 0) spots.push({ x, y });
    }
  }
  return spots;
}

/** 건물 층의 바닥 앞쪽에 남기는 빈칸 수 */
const FRONT_GAP = 3;

/** 맵 한 변의 칸 수. 건물 층은 바닥에 맞추고, 모험 맵은 맵 자료 size(v5 64·46), 나머지 맵은 기본 크기다. 4층 숨은 방은 2026-11-27부터 따로 된 맵이라 4층은 바닥 크기로 돌아왔다. */
export function mapSize(id: MapId) {
  if (isAdventure(id)) return advSize(id);
  // 시작마을은 2026-12-11 넓히기로 64칸이다(config PLAINS_SIZE). 다른 바깥 맵은 46칸 그대로다.
  if (id === 'plains') return PLAINS_SIZE;
  // 높낮이가 있는 맵은 글자 지도를 담는 틀의 크기다(hillMaps.ts hillSize)
  if (isHillMap(id)) return hillSize(hillMap(id));
  if (!isTower(id)) return MAP_SIZE;
  const [, , x1, y1] = FLOORS[id].area;
  return Math.max(MAP_SIZE, x1 + FRONT_GAP + 1, y1 + FRONT_GAP + 1);
}

/** 맵은 기본적으로 평지다. 맵마다 바닥색이 다르고, 건물이나 자원이 있는 맵은 여기서 채운다. */
export function generateMap(id: MapId): GameMap {
  const size = mapSize(id);
  const terrain = new Uint8Array(size * size).fill(Terrain.Ground);
  const solid = new Uint8Array(size * size);
  const buildings: Building[] = [];
  let spots: Tile[] = [];
  let scenery: Scenery = { floorTiles: new Map(), decals: new Map(), props: [], trees: [] };
  let battleProps: BattleProp[] = [];
  let battleWalls: FixedWall[] = [];
  const pieces: GameMap['pieces'] = [];
  const decoTiles: GameMap['decoTiles'] = new Map();
  const decoPieces: GameMap['decoPieces'] = [];

  if (id === 'plains') {
    for (const { sprite, x, y, w, d } of [OFFICE, CASTLE, SHOP]) buildings.push({ sprite, x, y, w, d });
    const village = layoutVillage();
    scenery = village;
    buildings.push(...village.buildings);
    for (const { x, y } of village.water) terrain[x + y * size] = Terrain.Water;
    // 2026-12-12 TZ2 마을 가구(탁자·의자·개집)와 이어지는 난간 칸은 지나갈 수 없다(townPlan.ts TOWN_FIXTURE_CELLS, 그림은 GameScene.showTownFurniture).
    // 플레이어가 지운 가구·난간 칸(2026-12-13, townDecor.ts)은 비운다.
    for (const { x, y } of TOWN_FIXTURE_CELLS) if (!decorGoneAt(x, y)) solid[x + y * size] = 1;
  } else if (isTower(id)) {
    terrain.fill(Terrain.Void);
    const [x0, y0, x1, y1] = FLOORS[id].area;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) terrain[x + y * size] = Terrain.Ground;
    }
    for (const [vx0, vy0, vx1, vy1] of FLOORS[id].voids) {
      for (let y = vy0; y <= vy1; y++) {
        for (let x = vx0; x <= vx1; x++) terrain[x + y * size] = Terrain.Void;
      }
    }
    if (id === 'tower1') {
      buildings.push({ ...COUNTER });
      // 카페 가구(2026-12-12 안 B2, cafe.ts): 블록 그림을 쓰는 맵 소품이라 차지한 칸 모두 막는다.
      for (const { id: block, x, y } of CAFE_FURNITURE) {
        const { x0, y0, a, b } = footprintOf(block, x, y);
        for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) solid[i + j * size] = 1;
      }
    }
    // 단독주택 안 가구(2026-12-18, homes.ts): 카페 가구처럼 막되 깔개(납작한 것)는 밟고 지나간다.
    // 주방 안 가구(2026-12-24, kitchenRoom.ts)도 같은 길이다.
    // 시작마을 가게 안 가구(2026-12-25, shopRooms.ts)도 같은 길이다.
    for (const { id: block, x, y } of id === 'kitchen' ? KITCHEN_FURNITURE : isShopRoom(id) ? shopFurniture(id) : homeFurniture(id)) {
      if (isFlat(block)) continue;
      const { x0, y0, a, b } = footprintOf(block, x, y);
      for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) solid[i + j * size] = 1;
    }
    // 빌라 로비와 2층 복도의 가구(2026-12-25, villaRooms.ts): 같은 길
    for (const { id: block, x, y } of villaFurniture(id)) {
      if (isFlat(block)) continue;
      const { x0, y0, a, b } = footprintOf(block, x, y);
      for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) solid[i + j * size] = 1;
    }
    // 자료로 더한 방(cityRooms.ts)의 가구와 소품: 단독주택 가구, 건물 안 소품과 같은 길
    for (const { id: block, x, y } of [...roomFurniture(id), ...dressFurniture(id)]) {
      if (isFlat(block)) continue;
      const { x0, y0, a, b } = footprintOf(block, x, y);
      for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) solid[i + j * size] = 1;
    }
    buildings.push(...roomProps(id));
    // 예전부터 있던 방에 얹은 소품(roomDress.ts)
    buildings.push(...dressProps(id));
    for (const { x, y } of roomClosed(id)) solid[x + y * size] = 1;
    if (id === 'annex') solid[ANNEX_SWITCH.x + ANNEX_SWITCH.y * size] = 1;
    if (id === 'casino') {
      scenery.trees.push(...CASINO_FURNITURE);
      const [tx0, ty0, tx1, ty1] = SNAIL_TRACK;
      for (let y = ty0; y <= ty1; y++) {
        for (let x = tx0; x <= tx1; x++) solid[x + y * size] = 1;
      }
    }
    // 건물 안 소품(2026-11-16 다시 꾸미기, 노동청·농협 안)
    buildings.push(...(ROOM_PROPS[id] ?? []));
    // 캠프파이어 맵 둘레 큰 나무(2026-11-28 넓힌 맵, campfire.ts CAMP_TREES)
    if (id === 'campfire') scenery.trees.push(...CAMP_TREES);
    if (id === 'exchange') {
      buildings.push({ ...BULL });
      scenery.trees.push(...EXCHANGE_FURNITURE);
    }
  } else if (id === 'forest') {
    const battle = layoutBattlefield();
    scenery.trees.push(...battle.trees);
    battleProps = battle.props;
    battleWalls = battle.walls;
    for (const { kind, x, y } of battleProps) if (kind !== 'crater') solid[x + y * size] = 1;
    for (const { x, y } of battleWalls) solid[x + y * size] = 1;
  } else if (id === 'farm') {
    // 땅이 아닌 칸(구획 사이 2칸 길과 가장자리)은 흙길이다. 산 땅의 밭 그림은 FarmField가 덮는다.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) if (!isPlot(x, y)) scenery.floorTiles.set(x + y * size, FARM_ROAD_TILES[(x * 7 + y * 13) % FARM_ROAD_TILES.length]);
    }
    // 농장 꾸밈 소품(2026-11-16, farmLayout.ts): 작업장 소품처럼 건물로 놓고 아래 반복문이 칸을 막는다.
    buildings.push(...FARM_PROPS.map(fieldProp));
  } else if (isAdventure(id)) {
    battleWalls = layoutAdventure(id, size, terrain, solid, scenery, pieces, decoTiles, decoPieces);
  } else if (id === 'mine') {
    fillMineMap(terrain, solid, size);
  } else if (isDungeon(id)) {
    const dungeon = layoutDungeon(id);
    scenery.trees.push(...dungeon.trees);
    battleWalls = dungeon.walls;
    for (const { x, y } of battleWalls) solid[x + y * size] = 1;
  } else if (isHillMap(id)) {
    // 땅의 나무 자리는 주인이 있을 때만 막는다(orchardView.ts).
    if (id === 'orchard') for (const [x, y] of ORCHARD_WILD) solid[x + y * size] = 1;
    const { trees, props = [], pieces: decor = [], rails = [], stops = [], rides = [] } = hillMap(id);
    scenery.trees.push(...trees.map((t) => ({ ...t })));
    buildings.push(...props.map((p) => ({ ...p })));
    // 문으로 드나드는 건물, 정류장 표지판(한 칸), 탈것 타는 곳(2026-12-24 건물 틀). 모두 칸을 막는다.
    buildings.push(...hillBuildings(id).map(({ sprite, x, y, w, d }) => ({ sprite, x, y, w, d })));
    scenery.trees.push(...stops.map((s) => ({ sprite: s.sprite ?? STOP_SPRITE, x: s.x, y: s.y })));
    buildings.push(...rides.map(({ sprite, x, y, w, d }) => ({ sprite, x, y, w, d })));
    for (const { id: block, x, y } of decor) {
      if (!BLOCKS[block].solid) continue;
      const { x0, y0, a, b } = footprintOf(block, x, y);
      for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) solid[i + j * size] = 1;
    }
    for (const [, cells] of rails) for (const [x, y] of cells) solid[x + y * size] = 1;
  } else if (id === 'fishing') {
    spots = digPond(terrain);
  } else if (MAPS[id].work) {
    spots = scatterSpots(id, solid);
  }

  const workBuilding = WORK_BUILDINGS[id];
  if (workBuilding) buildings.push({ sprite: workBuilding, ...WORK_SITE });
  // 작업장 소품(2026-11-16 디자인 세션, workLayouts.ts): 건물처럼 놓고 아래 반복문이 차지하는 칸을 막는다.
  const workLayout = MAPS[id].work ? WORK_LAYOUTS[id as WorkId] : undefined;
  if (workLayout) buildings.push(...workLayout.props);

  for (const { x, y, w, d, open } of buildings) {
    for (let j = y; j < y + d; j++) {
      for (let i = x; i < x + w; i++) {
        if (open && i >= open[0] && j >= open[1] && i <= open[2] && j <= open[3]) continue;
        solid[i + j * size] = 1;
      }
    }
  }
  // 이정표와 길 끝 표지(2026-12-26, waySigns.ts)
  scenery.trees.push(...waySprites(id));
  for (const { x, y } of [...scenery.props, ...scenery.trees]) solid[x + y * size] = 1;
  // NPC 칸은 지나갈 수 없고 블록을 놓을 수 없다(2026-11-28 건물 안 창구를 NPC로 바꿈, npcs.ts).
  // 근처를 오가는 사람(roam·pace)의 자리는 비어 있을 때가 있어 지나갈 수 있고, 블록만 놓지 못한다(서버 금지 칸은 그대로).
  const roamers = npcsOf(id).filter(wanders);
  for (const npc of npcsOf(id)) if (!wanders(npc)) solid[npc.x + npc.y * size] = 1;

  const { floor, floorTop } = MAPS[id];
  const railings = isTower(id) ? FLOORS[id].railings : [];
  for (const { x, y } of railings) solid[x + y * size] = 1;
  const partitions: PartitionTile[] = [];
  for (const { kind, area } of isTower(id) ? FLOORS[id].partitions : []) {
    const [px0, py0, px1, py1] = area;
    for (let y = py0; y <= py1; y++) {
      for (let x = px0; x <= px1; x++) {
        if (solid[x + y * size]) continue;
        partitions.push({ x, y, kind });
        solid[x + y * size] = 1;
      }
    }
  }
  // 소품으로 바꾼 작업장은 예전 장식 벽(WORK_WALLS)을 세우지 않는다.
  const walls = workLayout && !workLayout.removeWalls ? workWalls(id as WorkId, terrain, solid) : battleWalls;
  const hill = isHillMap(id) ? new Hill(size, hillMap(id).rows) : null;
  const bounds: Area = isTower(id) ? FLOORS[id].area : (hill?.bounds ?? [0, 0, size - 1, size - 1]);
  // 블록은 어느 맵이든 바닥 전체에 놓는다. 벽, 물, 포탈 둘레처럼 놓을 수 없는 칸은 World.canPlace가 거른다.
  // 던전에는 놓지 않는다(몬스터 길을 막지 않게, 에이전트가 정함). 모험 필드도 블록이 없다(기획 3장).
  // 4층 숨은 방 입구 칸은 숨은 포탈(Portal.secret)이라 포탈 칸·도착 칸 규칙(World.isPortalArea)으로 비운다.
  // 캠프파이어 맵도 블록을 못 놓는다(2026-11-28 디자인 camp-map.json blocks: false, 서버 정책도 막음).
  const buildZones = isDungeon(id) || isAdventure(id) || id === 'campfire' || id === 'mine' ? [] : [bounds];
  // 시작마을 블록 금지 칸(서버 plains_reserved): 2026-12-12 B2 배치로 예전 땅 전부와 새 땅의 자유 건축 칸 아닌 칸 3793칸
  // (사용자 예전 땅 "금지하기", 필지 "무늬만", townPlan.ts). 같은 날 fix2로 빈터 여덟 곳도 꾸며 64×64 전부(사용자 "굳이 사용자가 꾸미기 위해서
  // 빈공간으로 놔둘 필요없다"). 이미 놓인 블록은 그대로 두고 지울 수 있다.
  // 2026-12-13: 플레이어가 지운 장식 칸 가운데 쓰임·가림이 아닌 칸은 블록을 놓을 수 있다(서버 plains_decor_freed, townDecor.ts).
  if (hill) {
    for (let i = 0; i < terrain.length; i++) {
      const x = i % size;
      const y = Math.floor(i / size);
      if (hill.isOutside(x, y)) terrain[i] = Terrain.Void;
      else if (hill.isWater(x, y)) terrain[i] = Terrain.Water;
    }
  }
  const kept = hill ? hillReserved(id as HillMapId, hill) : null;
  const reserved: Tile[] = id === 'plains' ? plainsReserved() : [...(kept?.cells ?? []), ...roomReserved(id), ...roamers.map(({ x, y }) => ({ x, y }))];
  const tileOpen: ReadonlySet<number> = kept?.tileOpen ?? new Set();
  const fences = id === 'farm' ? farmFences() : id === 'ranch' ? penFences() : [];
  return { ...scenery, size, floor, floorTop, terrain, solid, spots, buildings, buildZones, bounds, railings, walls, partitions, reserved, battleProps, fences, pieces, decoTiles, decoPieces, hill, tileOpen, ...((isRunMap(id) || id === 'orchard' || id === 'ranch') && { noBlocks: true as const }) };
}

/**
 * 높낮이가 있는 맵의 블록 금지 칸(2026-12-19): 비탈·계단과 그 두 끝 칸(사용자 "그렇게 해"), 다리·징검돌과 그 두 끝 칸, 포탈·도착 칸과 그 둘레 2칸, 길 끝과 그 둘레 2칸,
 * 솟는 바람의 짝(spots.lift)의 네 칸씩, 지나갈 수 있는 꾸밈(꽃·풀·침낭 등)이 있는 칸(꾸밈은 지울 수 없어 블록과 겹쳐 보임). 나무·막는 꾸밈·물은 solid와 terrain이 막는다.
 * 길 끝은 다른 맵과 이어지기 전이나 뒤나 같은 칸을 막는다(이어진 길의 보이지 않는 포탈은 따로 셈하지 않음). 그래서 새 맵을 이어도 예전 맵의 서버 표는 그대로다.
 * 비탈·계단·다리의 두 끝 칸은 바닥 타일은 깔 수 있다(다른 까닭으로도 금지인 칸은 빼고). 서버 금지 표(map_closed_rows, 20261219000000_hill_reserved.sql)는
 * 이 맵에서 World.canPlace가 답하는 값과 칸마다 같다. 맵 자료를 바꾸면 표도 다시 만든다.
 */
export function hillReserved(id: HillMapId, hill: Hill): { cells: Tile[]; tileOpen: Set<number> } {
  const { size } = hill;
  const closed = new Set<number>();
  const ends = new Set<number>();
  for (const { x, y, end } of hill.keepCells()) (end ? ends : closed).add(x + y * size);
  const around = [
    ...portalsOf(id).flatMap((p) => (p.edge ? [] : [{ x: p.x, y: p.y }, p.landing])),
    ...hillMap(id).exits.flatMap((exit) => exitCells(hillMap(id), exit).cells),
    // 정류장에서 서는 칸, 탈것을 타는 칸과 내리는 칸(2026-12-24 건물 틀). 건물 문 칸과 문 앞 칸은 위 포탈에 들어 있다.
    ...(hillMap(id).stops ?? []).map((s) => ({ x: s.stand[0], y: s.stand[1] })),
    ...(hillMap(id).rides ?? []).flatMap((r) => [{ x: r.stand[0], y: r.stand[1] }, ...(r.to.map ? [] : [{ x: r.to.at[0], y: r.to.at[1] }])]),
  ];
  for (const { x, y } of around) {
    for (let j = Math.max(0, y - PORTAL_MARGIN); j <= Math.min(size - 1, y + PORTAL_MARGIN); j++) {
      for (let i = Math.max(0, x - PORTAL_MARGIN); i <= Math.min(size - 1, x + PORTAL_MARGIN); i++) closed.add(i + j * size);
    }
  }
  for (const { id: block, x, y } of hillMap(id).pieces ?? []) {
    if (BLOCKS[block].solid) continue;
    const { x0, y0, a, b } = footprintOf(block, x, y);
    for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) closed.add(i + j * size);
  }
  for (const { open } of hillMap(id).props ?? []) {
    if (open) for (let j = open[1]; j <= open[3]; j++) for (let i = open[0]; i <= open[2]; i++) closed.add(i + j * size);
  }
  // 솟는 바람의 짝은 양쪽 네 칸을 비워 둔다(바닥 타일도 무늬를 가려 막는다).
  for (const { low, high } of hillMap(id).spots?.lift ?? []) {
    for (const [x, y] of [low, high]) for (let j = y; j < y + 2; j++) for (let i = x; i < x + 2; i++) closed.add(i + j * size);
  }
  const tileOpen = new Set([...ends].filter((key) => !closed.has(key)));
  const cells = [...new Set([...closed, ...ends])].sort((a, b) => a - b).map((key) => ({ x: key % size, y: Math.floor(key / size) }));
  return { cells, tileOpen };
}

/** 시작마을 블록 금지 칸에서 지운 장식이 풀어 준 칸을 뺀다 */
function plainsReserved(): Tile[] {
  const freed = new Set<string>();
  for (const d of TOWN_DECOR.values()) if (isDecorGone(d.key)) for (const { x, y } of decorFreedCells(d)) freed.add(`${x},${y}`);
  // 이번 철에 서지 않는 장식(크리스마스 전용)을 지운 자리도 서버처럼 푼다(2026-12-13).
  for (const { x, y } of offSeasonFreedCells()) freed.add(`${x},${y}`);
  return freed.size ? TOWN_RESERVED.filter(({ x, y }) => !freed.has(`${x},${y}`)) : [...TOWN_RESERVED];
}

/** 장식 벽을 놓을 수 있는 칸에만 세우고 그 칸을 막는다. */
function workWalls(id: WorkId, terrain: Uint8Array, solid: Uint8Array): FixedWall[] {
  const nearPortal = (x: number, y: number) =>
    portalsOf(id).some(
      (p) =>
        (Math.abs(p.x - x) <= PORTAL_MARGIN && Math.abs(p.y - y) <= PORTAL_MARGIN) ||
        (p.landing.x === x && p.landing.y === y),
    );
  const walls: FixedWall[] = [];
  for (const [block, x0, y0, x1, y1] of WORK_WALLS[id]) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = x + y * MAP_SIZE;
        if (terrain[i] !== Terrain.Ground || solid[i] || nearPortal(x, y)) continue;
        walls.push({ x, y, id: block });
        solid[i] = 1;
      }
    }
  }
  return walls;
}

/**
 * 모험 맵(2026-11-18, 디자인 세션 자료 adv-maps.json, 공유 노트 adventure-maps.md 3절): 땅·물·빈 땅, 칸마다 바닥 타일, 블록 벽, 나무, 꽃 타일,
 * Infernus 조각(막는 칸 fp × fp)을 자료 그대로 놓는다. 자료를 아직 읽지 않았으면 빈 땅이다(맵을 올리기 전에 loadAdventureMaps를 기다린다).
 * 바닥 조각, 일곱 빛 색, 별, 띠 경계 점선은 바닥 그림을 그릴 때 더한다(art/adventureGround.ts).
 */
function layoutAdventure(
  id: string,
  size: number,
  terrain: Uint8Array,
  solid: Uint8Array,
  scenery: Scenery,
  pieces: GameMap['pieces'],
  decoTiles: GameMap['decoTiles'],
  decoPieces: GameMap['decoPieces'],
): FixedWall[] {
  const data = advMap(id);
  const meta = infernus()?.meta;
  if (!data || !meta) {
    terrain.fill(Terrain.Void);
    return [];
  }
  for (let y = 0; y < size; y++) {
    const row = data.rows[y] ?? '';
    const floor = data.floor[y] ?? '';
    for (let x = 0; x < size; x++) {
      const c = row[x];
      terrain[x + y * size] = c === '.' ? Terrain.Ground : c === '~' ? Terrain.Water : Terrain.Void;
      const f = floor.slice(2 * x, 2 * x + 2);
      if (f && f !== '--') scenery.floorTiles.set(x + y * size, parseInt(f, 36));
    }
  }
  const walls: FixedWall[] = [];
  for (const w of data.walls) {
    if (!(w.id in BLOCKS)) continue;
    walls.push({ x: w.x, y: w.y, id: w.id as BlockId });
    solid[w.x + w.y * size] = 1;
  }
  for (const t of data.trees) scenery.trees.push({ sprite: t.sprite as SpriteName, x: t.x, y: t.y });
  for (const t of data.tileProps) scenery.props.push({ tile: t.tile, x: t.x, y: t.y });
  for (const p of data.props) {
    const piece = meta.props[p.id];
    if (!piece) continue;
    pieces.push({ id: p.id, x: p.x, y: p.y });
    for (let j = 0; j < piece.fp; j++) {
      for (let i = 0; i < piece.fp; i++) {
        const x = p.x - i;
        const y = p.y - j;
        if (x >= 0 && y >= 0 && x < size && y < size) solid[x + y * size] = 1;
      }
    }
  }
  // 새 바닥·꾸밈(2026-11-20, 디자인 세션 adventure-deco.md): 땅 칸 바닥 번호와 서 있는 조각(fp × fp 칸을 막음, fp 0은 막지 않음).
  // 막는 칸은 아틀라스 json의 fp로 센다. 아틀라스를 읽기 전에는 맵을 올리지 않는다(loadAdventureMaps(map), adventureMapsReady(map)).
  const art = decoArt(id);
  if (art && data.decoFloor) {
    for (let y = 0; y < size; y++) {
      const row = data.decoFloor[y] ?? '';
      for (let x = 0; x < size; x++) {
        const f = row.slice(2 * x, 2 * x + 2);
        if (f && f !== '--' && terrain[x + y * size] === Terrain.Ground) decoTiles.set(x + y * size, parseInt(f, 36));
      }
    }
  }
  for (const p of art ? (data.decoProps ?? []) : []) {
    const piece = art!.meta.props[p.id];
    if (!piece) continue;
    decoPieces.push({ id: p.id, x: p.x, y: p.y });
    for (let j = 0; j < piece.fp; j++) {
      for (let i = 0; i < piece.fp; i++) {
        const x = p.x - i;
        const y = p.y - j;
        if (x >= 0 && y >= 0 && x < size && y < size) solid[x + y * size] = 1;
      }
    }
  }
  // 등불(2026-11-24, 디자인 adv-lights.md 8절): fp 1이면 그 칸을 막는다(마을 가로등 블록처럼 지나갈 수 없음). 서버는 칸을 보지 않는다.
  const lamps = advLamps(id);
  if (lamps?.frame.fp) {
    for (const [x, y] of lamps.spots) if (x >= 0 && y >= 0 && x < size && y < size) solid[x + y * size] = 1;
  }
  return walls;
}
