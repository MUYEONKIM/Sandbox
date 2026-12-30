import type Phaser from 'phaser';
import { sprite, type SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, projectView, tileCenter, tileCorner, toView, viewTurn } from '../iso';
import { interiorView } from '../art/interior';
import { TURN_FLOORS, TURN_WORKS } from './interiorTurn';
import type { Area, MapId } from './maps';
import { FLOORS, isVillaRoom, VILLA_HALL, VILLA_HALL_DOORS, VILLA_ROOM, VILLA_ROOM_DOOR, type TowerId } from './tower';
import { viewSide, wallAlong, type WallCell } from './roomArt';
import { WALK_DOOR_SIZE, type WalkDoor } from './walkDoor';
import { XMAS } from './season';

/**
 * 모든 맵 크리스마스 장식(2026-12-06 사용자 "모험을 제외한 모든맵에서 지금처럼 눈이 내리고 있고, 크리스마스 장식이 있어야 된다",
 * 디자인 세션 18 시안 xmas-all-1206.md, 사용자 "이대로 놓기"). 보기만 하는 장식이라 칸을 막지 않고, 얻는 가구·꾸밈도 없다.
 * XMAS가 꺼져 있으면 아무것도 놓지 않는다. 모험 맵과 시작마을(이미 크리스마스 마을)은 표에 없다.
 *
 * 좌표 읽는 법(시안 스크립트 mock.cjs와 같은 셈):
 * - 바닥 (x, y): 1×1 소품처럼. 그림 밑줄 = 칸 아래 꼭짓점, 가로 가운데 = 칸 가운데, 깊이 depthOf(x, y) + 0.5.
 * - 벽 R(x, y0, z): 오른쪽 뒤 벽(y0 모서리)의 점 (x, y0)에서 높이 z px에 그림의 매다는 점(hx, hy)을 맞춘다. n개면 x, x+2, … (2칸마다 이어 붙임).
 * - 벽 L(x0, y, z): 왼쪽 뒤 벽(x0 모서리)의 점 (x0, y). n개면 y, y+2, …
 *
 * 렌더링(제가 정한 것): 벽 장식은 맵에 들어올 때 최대 8개(16칸)씩 한 장으로 이어 구운 그림을 놓는다(맵마다 몇 장, 움직임 없음, 텍스처는 맵끼리 같이 씀).
 * 층 그림(바닥·벽 한 장)에 바로 굽지 않은 것은 사람이 붙인 벽지(0.52)가 그 위를 덮기 때문이다. 그래서 벽지 위·벽걸이(0.53) 아래 깊이에 둔다.
 * 바닥 소품은 맵마다 1~10장, 사람이 그 칸에 블록·가구를 놓았으면 숨는다(syncBlocks, 블록이 바뀔 때만).
 */

/** 그림 크기와 매다는 점(그림 px, 디자인 art.json). span은 이어 붙이는 칸 수다. */
interface DecoArt {
  sprite: SpriteName;
  w: number;
  h: number;
  hx: number;
  hy: number;
  span: number;
}

const art = (sprite: SpriteName, w: number, h: number, hx = 0, hy = 0, span = 1): DecoArt => ({ sprite, w, h, hx, hy, span });

const ART = {
  'tree-small': art('xmas/deco/tree-small', 28, 44),
  'tree-snow': art('xmas/deco/tree-snow', 39, 60),
  poinsettia: art('xmas/deco/poinsettia', 21, 22),
  sled: art('xmas/deco/sled', 28, 26),
  'candy-canes': art('xmas/deco/candy-canes', 18, 26),
  reindeer: art('xmas/deco/reindeer', 22, 30),
  lantern: art('xmas/deco/lantern', 14, 22),
  snowman: art('xmas/snowman', 32, 43),
  gifts: art('xmas/gifts', 32, 28),
  'garland-r': art('xmas/deco/garland-r', 34, 31, 1, 4, 2),
  'garland-l': art('xmas/deco/garland-l', 34, 31, 32, 4, 2),
  'lights-r': art('xmas/deco/lights-r', 34, 26, 1, 2, 2),
  'lights-l': art('xmas/deco/lights-l', 34, 26, 32, 2, 2),
  'wreath-r': art('xmas/deco/wreath-r', 18, 27, 9, 4),
  'wreath-l': art('xmas/deco/wreath-l', 18, 27, 8, 4),
  'stockings-r': art('xmas/deco/stockings-r', 30, 34, 15, 7),
} as const;
type ArtId = keyof typeof ART;

/**
 * 벽 장식 깊이(제가 정한 것): 벽지(0.52) 위, 사람이 건 벽걸이(0.53) 아래라 겹치면 가구가 앞에 온다(시안 노트 빌라 방 줄).
 * 문 위 리스는 걸어 지나가는 문 그림(0.57) 바로 위다.
 */
export const XMAS_WALL_DEPTH = 0.525;
const XMAS_DOOR_DEPTH = 0.575;
/** 한 장으로 이어 굽는 벽 장식 수(16칸, 가랜드 한 장 290 × 143px) */
const RUN_CHUNK = 8;

/**
 * 벽 장식 줄. side R은 오른쪽 뒤 벽(x를 따라), L은 왼쪽 뒤 벽(y를 따라). n은 이어 붙이는 수(기본 1).
 * depth: 'wall'(벽, 기본), 'front'(앞 난간: 층의 맨 앞 칸보다 앞, 사람보다 앞), 숫자(작업장 건물 벽 = 건물 + 1).
 */
interface WallRun {
  a: ArtId;
  side: 'R' | 'L';
  x: number;
  y: number;
  z: number;
  n?: number;
  depth?: 'wall' | 'front' | number;
  /** 그림을 좌우로 뒤집어 건다(돌린 보기에서 짝 그림이 없는 것을 반대쪽 벽에 걸 때) */
  flip?: boolean;
}
interface FloorProp {
  a: ArtId;
  x: number;
  y: number;
}
interface MapDecor {
  walls?: WallRun[];
  floor?: FloorProp[];
  /** 'front' 깊이를 셀 층의 맨 앞 칸(앞 난간 줄전구) */
  front?: { x: number; y: number };
}

const R = (a: ArtId, x: number, y: number, z: number, n = 1, depth?: WallRun['depth']): WallRun => ({ a, side: 'R', x, y, z, n, depth });
const L = (a: ArtId, x: number, y: number, z: number, n = 1, depth?: WallRun['depth']): WallRun => ({ a, side: 'L', x, y, z, n, depth });
const F = (a: ArtId, x: number, y: number): FloorProp => ({ a, x, y });
/** 가랜드 두 벽(같은 모서리에서 시작, 수가 같은 방) */
const garlands = (x: number, y: number, nr: number, nl = nr) => [R('garland-r', x, y, 72, nr), L('garland-l', x, y, 72, nl)];

/**
 * 자리 표(디자인 세션 18 xmas-all-1206.md 4절, specs/all.json 그대로). 빌라 방 201~210은 화면 회전을 따라가야 해서 backGarlands가 만든다.
 * 1.5단계로 도는 건물 안 층 열 곳은 회전 0이면 이 표 그대로, 돌리면 가랜드는 backGarlands, 양말·리스는 turnedItems가 다시 건다.
 * 빌라 복도와 빌라 방의 문 위 리스는 문 그림을 따라 doorWreaths가 단다.
 */
const DECOR: Readonly<Record<string, MapDecor>> = {
  villa1: { walls: garlands(15, 15, 5), floor: [F('tree-small', 15, 15), F('gifts', 15, 16)] },
  villa2: { walls: [R('garland-r', 3, 20, 72, 16)] },
  villa_lift: { walls: garlands(21, 21, 2) },
  elevator: { walls: garlands(21, 21, 2) },
  tower1: {
    walls: [...garlands(13, 13, 10), R('stockings-r', 15.5, 13, 46)],
    // 포인세티아는 2026-12-12 안 B2 자리 (30, 30)
    floor: [F('tree-small', 14, 13), F('gifts', 13, 14), F('poinsettia', 30, 30)],
  },
  tower4: { walls: garlands(3, 3, 20), floor: [F('tree-small', 25, 3), F('gifts', 24, 3), F('poinsettia', 37, 4)] },
  // 7·8층 왼쪽 벽은 창문 벽 위 띠다.
  tower7: { walls: garlands(3, 3, 31, 40), floor: [F('tree-small', 61, 57), F('gifts', 62, 57), F('poinsettia', 54, 57)] },
  tower8: { walls: garlands(3, 3, 31, 40), floor: [F('tree-small', 39, 3), F('gifts', 40, 3)] },
  labor: { walls: garlands(15, 15, 11, 9), floor: [F('tree-small', 29, 20), F('poinsettia', 15, 28)] },
  mart: { walls: garlands(15, 15, 11, 9), floor: [F('tree-small', 35, 30), F('gifts', 35, 31)] },
  smithy: { walls: [...garlands(15, 15, 10, 9), L('wreath-l', 15, 22.5, 60)], floor: [F('tree-small', 33, 15), F('gifts', 32, 15)] },
  farmcoop: { walls: [...garlands(15, 15, 11, 9), L('wreath-l', 15, 22, 60)], floor: [F('tree-small', 28, 15), F('poinsettia', 35, 15)] },
  // 성형외과(2026-12-06, 노동청과 같은 꼴, 자리는 제가 정한 것: 소품·의사·문 앞을 비킨 뒤 벽 쪽)
  // 2026-12-25 넓힌 방 셋(가랜드 수를 벽 길이에 맞춤, 포인세티아는 새 소품을 비킨 자리)
  clinic: { walls: garlands(15, 15, 10, 9), floor: [F('tree-small', 24, 15), F('poinsettia', 15, 22)] },
  exchange: { walls: garlands(13, 13, 13, 11), floor: [F('tree-small', 14, 13), F('poinsettia', 37, 13)] },
  casino: { walls: garlands(13, 13, 13, 11), floor: [F('tree-small', 27, 13), F('gifts', 15, 13)] },
  // 2026-12-25 새 가게 방 넷(자리는 제가 정한 것: 가구와 일하는 사람 자리를 비킨 뒤 벽 쪽 빈칸). 오락실은 가랜드 대신 전구 줄이다.
  down_arcade: { walls: [R('lights-r', 15, 15, 76, 9), L('lights-l', 15, 15, 76, 7)], floor: [F('tree-small', 20, 15), F('gifts', 15, 15)] },
  down_photo: { walls: garlands(15, 15, 7, 6), floor: [F('tree-small', 15, 15), F('poinsettia', 22, 15)] },
  down_cafe: { walls: garlands(15, 15, 9, 7), floor: [F('tree-small', 20, 15), F('poinsettia', 23, 15)] },
  down_wear: { walls: garlands(15, 15, 8, 6), floor: [F('tree-small', 19, 15), F('gifts', 22, 15)] },
  annex: { walls: garlands(16, 16, 12, 10), floor: [F('tree-small', 16, 16)] },
  hideout: { walls: garlands(44, 15, 5, 7), floor: [F('tree-small', 44, 15), F('lantern', 45, 15)] },
  // 바깥 높은 곳: 난간을 따라 줄전구. 앞 난간(계단·발코니)은 난간 앞, 사람보다 앞.
  stairs: { walls: [R('lights-r', 6, 23, 20, 17, 'front')], front: { x: 39, y: 22 } },
  rooftop: {
    walls: [R('lights-r', 3, 3, 12, 20), L('lights-l', 3, 3, 12, 15)],
    floor: [F('tree-snow', 5, 31), F('snowman', 5, 37), F('gifts', 6, 31), F('tree-snow', 41, 4), F('tree-snow', 4, 41)],
  },
  villa3: { walls: [R('lights-r', 4, 3, 20, 6), L('lights-l', 3, 7, 20, 4)], floor: [F('tree-snow', 4, 11), F('snowman', 15, 12)] },
  balcony4: {
    walls: [R('lights-r', 16, 21, 24, 6, 'front'), R('wreath-r', 19.5, 16, 40)],
    floor: [F('tree-small', 26, 16), F('lantern', 17, 16)],
    front: { x: 27, y: 20 },
  },
  balcony: { walls: [R('lights-r', 16, 21, 24, 6, 'front')], floor: [F('lantern', 17, 16), F('lantern', 26, 16)], front: { x: 27, y: 20 } },
  // 바깥 땅: 들어오는 자리 둘레. 작업장 리스는 작업장 건물 벽(깊이 = 건물 + 1, 시안 921).
  campfire: { floor: [F('tree-snow', 29, 21), F('gifts', 30, 21), F('snowman', 19, 31), F('tree-snow', 16, 33), F('lantern', 26, 28)] },
  quarry: {
    walls: [R('wreath-r', 40, 42, 30, 1, 921)],
    floor: [F('tree-snow', 37, 41), F('snowman', 36, 43), F('candy-canes', 39, 43)],
  },
  logging: {
    walls: [L('wreath-l', 42, 39.5, 30, 1, 921)],
    floor: [F('tree-snow', 37, 41), F('snowman', 36, 41), F('sled', 39, 43)],
  },
  gathering: { floor: [F('tree-snow', 37, 41), F('snowman', 36, 42), F('reindeer', 39, 43)] },
  fishing: { floor: [F('tree-snow', 37, 41), F('snowman', 36, 43), F('gifts', 39, 43)] },
  snow: {
    floor: [
      F('tree-snow', 40, 40),
      F('tree-snow', 38, 42),
      F('snowman', 41, 38),
      F('sled', 39, 40),
      F('reindeer', 37, 40),
      F('candy-canes', 43, 40),
      F('gifts', 40, 41),
      F('tree-snow', 20, 20),
      F('tree-snow', 10, 30),
      F('tree-snow', 30, 8),
    ],
  },
  farm: { floor: [F('tree-snow', 1, 41), F('snowman', 8, 44), F('sled', 11, 43), F('candy-canes', 6, 41)] },
  forest: { floor: [F('tree-snow', 42, 3), F('gifts', 43, 4), F('tree-snow', 3, 3), F('gifts', 4, 3)] },
  meadow: { floor: [F('tree-snow', 4, 2), F('snowman', 2, 5), F('gifts', 5, 3)] },
  inferno: { floor: [F('tree-snow', 4, 2), F('lantern', 2, 5), F('gifts', 5, 3)] },
};

/** 이 맵에 크리스마스 장식이 있는지 */
function hasXmasDecor(mapId: string) {
  return XMAS && (isVillaRoom(mapId) || mapId in DECOR);
}

/**
 * 뒤 벽 가랜드(빌라 방, 돌린 건물 안 층): 지금 화면 회전에서 뒤 벽이 된 두 변(보기 사각형의 위 두 변)을 따라 단다(Q/E로 돌려도 뒤 벽을 따라감, 제가 정한 것).
 * 길이가 짝수 칸인 벽은 모서리부터, 홀수 칸인 벽은 반 칸 띄워 시작한다(빌라 방은 회전 0에서 시안 R(16, 16) ×8, L(16, 16.5) ×6과 같다).
 * 1.5단계로 도는 건물 안 층 열 곳은 벽 길이가 모두 짝수 칸이라, 회전 0이면 표의 garlands와 같은 자리다.
 */
function backGarlands(area: Area, size: number, r = viewTurn()): WallRun[] {
  const [vx0, vy0, vx1, vy1] = interiorView(area, r, size).view;
  const run = (side: 'R' | 'L', length: number): WallRun => {
    const skip = length % 2 ? 0.5 : 0;
    const n = Math.floor((length - skip) / 2);
    return side === 'R' ? R('garland-r', vx0 + skip, vy0, 72, n) : L('garland-l', vx0, vy0 + skip, 72, n);
  };
  return [run('R', vx1 - vx0 + 1), run('L', vy1 - vy0 + 1)];
}

/** side 벽에 거는 그림: 이름 끝(-r, -l)이 벽과 다르면 짝 그림을 쓰고, 짝이 없으면(양말) 같은 그림을 좌우로 뒤집는다. */
function sideArt(a: ArtId, side: 'R' | 'L'): { a: ArtId; flip: boolean } {
  const own = a.endsWith('-r') ? 'R' : a.endsWith('-l') ? 'L' : side;
  if (own === side) return { a, flip: false };
  const pair = `${a.slice(0, -2)}-${side === 'R' ? 'r' : 'l'}`;
  return pair in ART ? { a: pair as ArtId, flip: false } : { a, flip: true };
}

/**
 * 돌린 건물 안 층의 한 점짜리 벽 장식(1층 양말, 대장간·농협 리스): 걸린 월드 벽이 지금 뒤 벽이면 그 벽의 같은 자리에 걸고,
 * 앞 변이 되면 놓지 않는다(빌라 방 현관문 리스와 같은 셈, 제가 정한 것). 벽 내용(창·엘리베이터 문)도 월드 벽을 따라 돌아서 빈 벽 자리 그대로다.
 * 여러 칸을 잇는 줄(가랜드)은 backGarlands가 뒤 벽 둘에 다시 건다.
 */
function turnedItems(runs: readonly WallRun[]): WallRun[] {
  const out: WallRun[] = [];
  for (const run of runs) {
    if (ART[run.a].span > 1 || (run.n ?? 1) !== 1) continue;
    const side = viewSide({ x: 0, y: 0, side: run.side === 'R' ? 'right' : 'left' });
    if (!side) continue;
    const at = toView(run.x, run.y);
    const turned = side === 'right' ? 'R' : 'L';
    out.push({ ...run, ...sideArt(run.a, turned), side: turned, x: at.x, y: at.y });
  }
  return out;
}

/** 가랜드 대신 전구 줄을 건 방(오락실)은 돌린 보기의 뒤 벽에도 같은 높이로 전구 줄을 건다. */
function lightsFor(decor: MapDecor | undefined, run: WallRun): WallRun {
  const lights = decor?.walls?.find((w) => w.a === 'lights-r' && w.depth === undefined);
  return lights ? { ...run, a: run.side === 'R' ? 'lights-r' : 'lights-l', z: lights.z } : run;
}

/** 벽 장식 줄 n개를 이어 구운 텍스처 이름(처음 쓸 때 한 번 굽고 맵끼리 같이 쓴다). R은 오른쪽 아래로, L은 왼쪽 아래로 이어진다. */
function runTexture(scene: Phaser.Scene, a: ArtId, side: 'R' | 'L', n: number) {
  const key = `xmas-run-${a}-${n}`;
  if (scene.textures.exists(key)) return key;
  const { sprite: name, w, h, span } = ART[a];
  const stepX = span * 16;
  const stepY = span * 8;
  const canvas = document.createElement('canvas');
  canvas.width = (n - 1) * stepX + w;
  canvas.height = (n - 1) * stepY + h;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const image = sprite(name);
  for (let k = 0; k < n; k++) g.drawImage(image, side === 'R' ? k * stepX : (n - 1 - k) * stepX, k * stepY);
  scene.textures.addCanvas(key, canvas);
  return key;
}

/** 처음 쓸 때 그림을 텍스처로 등록한다. */
function ensureTexture(scene: Phaser.Scene, name: SpriteName) {
  if (!scene.textures.exists(name)) scene.textures.addImage(name, sprite(name));
  // 다른 맵에서 띠로 나눈 그림이어도 전체를 쓴다(GameScene.spriteTexture와 같음).
  scene.textures.get(name).firstFrame = '__BASE';
  return name;
}

/** 문 위 리스 하나: 그림, 붙은 문, 바닥에서 매다는 점 높이(px) */
interface Wreath {
  image: Phaser.GameObjects.Image;
  door: WalkDoor;
  z: number;
}

/** 바닥 소품 하나와 그 칸 */
interface Placed {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  a: ArtId;
}

/**
 * 한 맵의 장식 그림들. 맵에 들어올 때 show, 화면을 돌릴 때 relayout, 블록이 바뀔 때 syncBlocks, 맵을 떠날 때 clear.
 * 그림은 움직이지 않고 매 프레임 하는 일이 없다.
 */
export class XmasDecor {
  private mapId = '';
  private size = 0;
  private floor: Placed[] = [];
  private walls: Phaser.GameObjects.Image[] = [];
  private wreaths: Wreath[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** 장식을 놓고, 새로 만든 그림(시간대 색을 곱할 맵이면 GameScene이 같이 칠함)과 바닥 소품(가림 흐리기용)을 돌려준다. */
  show(mapId: string, size: number, doors: readonly WalkDoor[]): { all: Phaser.GameObjects.Image[]; floor: Phaser.GameObjects.Image[] } {
    this.clear();
    if (!hasXmasDecor(mapId)) return { all: [], floor: [] };
    this.mapId = mapId;
    this.size = size;
    for (const { a, x, y } of DECOR[mapId]?.floor ?? []) {
      const image = this.scene.add.image(0, 0, ensureTexture(this.scene, ART[a].sprite)).setOrigin(0, 0);
      this.floor.push({ image, x, y, a });
    }
    this.placeFloor();
    this.placeWalls();
    this.hangWreaths(doors);
    return { all: [...this.walls, ...this.wreaths.map((w) => w.image), ...this.floor.map((f) => f.image)], floor: this.floor.map((f) => f.image) };
  }

  /**
   * 돌릴 수 있는 맵에 들어왔을 때: 다른 세 방향의 뒤 벽 가랜드 텍스처를 한 장씩 미리 굽는 일(쉬는 프레임에 FloorBaker가 나눠 부름).
   * 처음 돌 때 새 길이를 굽느라 도는 애니메이션 반쯤에서 11ms쯤 멈추던 것을 없앤다(2026-12-06 회전 2단계, 제가 정한 것).
   */
  *warmTurns(): Generator<void, void, void> {
    const id = this.mapId;
    // 작업장(2026-12-06 Q/E 2부): 벽 장식은 회전 0에서만 건다. 돌린 채 들어왔으면 회전 0의 줄 그림을 미리 굽는다(처음 돌아올 때 90ms 멈추던 것).
    if (id && TURN_WORKS.has(id as MapId)) {
      for (const run of DECOR[id]?.walls ?? []) {
        const total = run.n ?? 1;
        for (let k0 = 0; k0 < total; k0 += RUN_CHUNK) {
          if (this.mapId !== id) return;
          const n = Math.min(RUN_CHUNK, total - k0);
          if (this.scene.textures.exists(`xmas-run-${run.a}-${n}`)) continue;
          runTexture(this.scene, run.a, run.side, n);
          yield;
        }
      }
      return;
    }
    if (!id || (!isVillaRoom(id) && !TURN_FLOORS.has(id as MapId))) return;
    const area = isVillaRoom(id) ? VILLA_ROOM : FLOORS[id as TowerId].area;
    for (let r = 0; r < 4; r++) {
      for (const run of backGarlands(area, this.size, r)) {
        const total = run.n ?? 1;
        for (let k0 = 0; k0 < total; k0 += RUN_CHUNK) {
          if (this.mapId !== id) return;
          const key = `xmas-run-${run.a}-${Math.min(RUN_CHUNK, total - k0)}`;
          if (this.scene.textures.exists(key)) continue;
          runTexture(this.scene, run.a, run.side, Math.min(RUN_CHUNK, total - k0));
          yield;
        }
      }
    }
    // 돌린 보기에서 다른 벽으로 옮겨 거는 한 점짜리 장식(대장간·농협 리스는 짝 그림으로 바뀜): 처음 돌 때 18ms쯤 멈추던 것
    if (isVillaRoom(id)) return;
    for (const run of DECOR[id]?.walls ?? []) {
      if (ART[run.a].span > 1 || (run.n ?? 1) !== 1) continue;
      for (const side of ['R', 'L'] as const) {
        const { a } = sideArt(run.a, side);
        if (this.mapId !== id) return;
        if (this.scene.textures.exists(`xmas-run-${a}-1`)) continue;
        runTexture(this.scene, a, side, 1);
        yield;
      }
    }
  }

  /** 화면 회전이 바뀐 뒤(빌라 방·건물 안 층 Q/E): 바닥 소품 자리·깊이, 벽 장식, 문 위 리스를 지금 보기로 다시 놓는다. */
  relayout() {
    if (!this.mapId) return;
    this.placeFloor();
    this.placeWalls();
    for (const w of this.wreaths) this.placeWreath(w);
  }

  /** 사람이 놓은 블록·가구가 있는 칸의 바닥 소품은 숨긴다(블록이 놓이거나 빠질 때 부름, 많아야 10칸). */
  syncBlocks(occupied: (x: number, y: number) => boolean) {
    for (const f of this.floor) f.image.setVisible(!occupied(f.x, f.y));
  }

  /** 문이 다 닫혀 있고 문 그림이 보일 때만 리스를 보인다(WalkDoor가 장을 넘길 때 부름). */
  static wreathShown(door: WalkDoor) {
    return door.closed && door.images[0].visible;
  }

  clear() {
    for (const f of this.floor) f.image.destroy();
    for (const image of this.walls) image.destroy();
    for (const w of this.wreaths) {
      w.door.decor = null;
      w.image.destroy();
    }
    this.floor = [];
    this.walls = [];
    this.wreaths = [];
    this.mapId = '';
  }

  /** 바닥 소품: 그림 밑줄 = 칸 아래 꼭짓점, 가운데 맞춤(시안 셈 그대로, 회전하면 보기에서 그 칸의 아래 꼭짓점) */
  private placeFloor() {
    for (const { image, x, y, a } of this.floor) {
      const { w, h } = ART[a];
      const c = tileCenter(x, y);
      const bottom = tileCorner(x, y, 'bottom');
      image.setPosition(Math.round(c.x - w / 2), bottom.y - h + 1).setDepth(depthOf(x, y) + 0.5);
    }
  }

  /**
   * 벽 장식을 다시 만든다. 빌라 방과 1.5단계로 도는 건물 안 층 열 곳(TURN_FLOORS)은 지금 보기의 뒤 벽을 따라 다시 걸고
   * (건물 안 층의 회전 0은 표 그대로), 돌지 않는 맵은 회전 0의 자리이고 돌린 보기에서는 놓지 않는다.
   */
  private placeWalls() {
    for (const image of this.walls) image.destroy();
    this.walls = [];
    const id = this.mapId;
    const turned = viewTurn() !== 0;
    const villaRoom = isVillaRoom(id);
    if (turned && !villaRoom && !TURN_FLOORS.has(id as MapId)) return;
    const decor = DECOR[id];
    const runs = villaRoom
      ? backGarlands(VILLA_ROOM, this.size)
      : turned
        ? [...backGarlands(FLOORS[id as TowerId].area, this.size).map((run) => lightsFor(decor, run)), ...turnedItems(decor?.walls ?? [])]
        : (decor?.walls ?? []);
    for (const run of runs) {
      const depth = run.depth === 'front' ? frontDepth(decor) : typeof run.depth === 'number' ? run.depth : XMAS_WALL_DEPTH;
      const total = run.n ?? 1;
      for (let k0 = 0; k0 < total; k0 += RUN_CHUNK) {
        const n = Math.min(RUN_CHUNK, total - k0);
        const a = ART[run.a];
        const along = k0 * a.span;
        // 매다는 점: 뒤집어 걸면 그림 안에서 좌우가 바뀐다(한 점짜리만 뒤집는다).
        const hx = run.flip ? a.w - 1 - a.hx : a.hx;
        // 보기 좌표(돌린 맵은 돌린 뒤의 뒤 벽, 회전 0이면 월드 좌표와 같다)
        const p = run.side === 'R' ? projectView(run.x + along, run.y) : projectView(run.x, run.y + along);
        const left = p.x - hx - (run.side === 'L' ? (n - 1) * a.span * 16 : 0);
        const image = this.scene.add
          .image(left, p.y - run.z - a.hy, runTexture(this.scene, run.a, run.side, n))
          .setOrigin(0, 0)
          .setFlipX(!!run.flip)
          .setDepth(depth);
        this.walls.push(image);
      }
    }
  }

  /**
   * 문 위 리스: 빌라 방 현관문(시안 R(19, 16, 46), 문 가운데)과 빌라 복도 방문 열 개(R(6 + 3k, 20, 48)). 문 그림 가운데에 맞춘다.
   * 리스는 문 그림 위에 그려지고, 문이 열리는 동안과 문 그림이 숨은 동안(돌린 방의 앞 변)은 숨는다.
   */
  private hangWreaths(doors: readonly WalkDoor[]) {
    const wanted: { door: WalkDoor; z: number }[] = [];
    if (isVillaRoom(this.mapId)) {
      const door = doors.find((d) => d.portals.some((p) => p.to === 'villa2'));
      if (door) wanted.push({ door, z: 46 });
    } else if (this.mapId === 'villa2') {
      for (const { map } of VILLA_HALL_DOORS) {
        const door = doors.find((d) => d.portals.some((p) => p.to === map));
        if (door) wanted.push({ door, z: 48 });
      }
    }
    ensureTexture(this.scene, ART['wreath-l'].sprite);
    for (const { door, z } of wanted) {
      const image = this.scene.add.image(0, 0, ensureTexture(this.scene, ART['wreath-r'].sprite)).setOrigin(0, 0).setDepth(XMAS_DOOR_DEPTH);
      const w: Wreath = { image, door, z };
      this.wreaths.push(w);
      door.decor = () => image.setVisible(XmasDecor.wreathShown(door));
      this.placeWreath(w);
    }
  }

  private placeWreath({ image, door, z }: Wreath) {
    if (this.mapId === 'villa2') {
      // 복도 문 그림 왼쪽 위 = 바닥 뒤 모서리 + (u, floor(u / 2) − 50), 가운데는 u + 15(VILLA_HALL_DOORS, 회전 없음)
      const hall = VILLA_HALL_DOORS.find(({ map }) => door.portals.some((p) => p.to === map));
      if (!hall) return;
      const along = hall.u + WALK_DOOR_SIZE.w / 2;
      const p = gridToWorld(VILLA_HALL[0] + along / 16, VILLA_HALL[1]);
      const a = ART['wreath-r'];
      image.setTexture(a.sprite).setPosition(p.x - a.hx, p.y - z - a.hy);
    } else {
      // 빌라 방: 문이 있는 월드 오른쪽 벽이 지금 보기에서 어느 뒤 벽인지(placeVillaDoor와 같은 셈). 앞 변이면 숨는다.
      const cells = VILLA_ROOM_DOOR.x.map((x): WallCell => ({ x, y: VILLA_ROOM[1] - 1, side: 'right' }));
      const side = viewSide(cells[0]);
      if (side) {
        const [vx0, vy0] = interiorView(VILLA_ROOM, viewTurn(), this.size).view;
        const mid = Math.min(...cells.map(wallAlong)) + 1;
        const a = ART[side === 'right' ? 'wreath-r' : 'wreath-l'];
        const p = side === 'right' ? projectView(mid, vy0) : projectView(vx0, mid);
        image.setTexture(a.sprite).setPosition(p.x - a.hx, p.y - z - a.hy);
      }
    }
    image.setVisible(XmasDecor.wreathShown(door));
  }
}

/** 앞 난간 줄전구 깊이: 층 맨 앞 칸(난간)보다 조금 앞, 그 층의 사람보다 앞(시간대 색 50000보다 한참 아래). */
function frontDepth(decor: MapDecor | undefined) {
  const at = decor?.front;
  return at ? depthOf(at.x, at.y) + 5 : XMAS_WALL_DEPTH;
}
