import { hash2 } from './art/pixels';
import { sprite, type SpriteName } from './art/sprites';
import { paintCube } from './art/cube';
import { BLOCK_HEIGHT } from './config';
import { FURNITURE_BLOCKS, FURNITURE_NEXT } from './furniture';
import { OUTDOOR_FRAMES, ROOM_BLOCKS, ROOM_NEXT, ROOM_WALL_FRAMES } from './roomDecor';
import { USE_BLOCKS, USE_LAYER_FRAMES, USE_NEXT, USE_WALL_FRAMES, USE_WALL_HEIGHT, USE_WALL_SHEET } from './roomUse';
import { FIELD_BLOCKS } from './fieldTiles';
import { PARK_BLOCKS } from './parkTiles';
import { TOWN_TILE_BLOCKS, TOWN_TILE_NEXT } from './townTiles';
import { HILL_DECOR_BLOCKS } from './hillDecor';
import { HILL_DECOR_B_BLOCKS } from './hillDecorB';
import { HILL_DECOR2_BLOCKS } from './hillDecor2';
import { SOUVENIR_BLOCKS } from './souvenirDecor';
import { HEART_BLOCKS } from './heartDecor';
import { TOWER_BLOCKS } from './towerDecor';
import { TOWN_DECOR_BLOCKS, TOWN_DECOR_NEXT } from './townDecor';
import { CAFE_DECOR_BLOCKS, CAFE_DECOR_NEXT } from './cafeDecor';
import { MORE_BLOCKS, MORE_LAYER_FRAMES, MORE_NEXT } from './roomMore';

/** tiles.png는 32×32 칸이 가로 11개씩 놓인 그림이다. */
const TILE_CELL = 32;
const TILE_COLUMNS = 11;

/**
 * 블록 그림의 종류.
 * cube: block-textures.png의 텍스처 칸으로 그린 상자(기본 블록). 그 위에 다른 블록을 쌓을 수 있다. side는 옆면 텍스처.
 * sprite: public/sprites의 그림 한 장을 칸 위에 세운다(나무, 가구).
 * tile: tiles.png의 칸 그림이고, 같은 칸에는 늘 같은 그림이 나오도록 위치로 하나를 고른다(꽃, 바위 등).
 * furniture: furniture.png 한 장 안의 한 자리(사용자가 준 실내 꾸미기 에셋, src/furniture.ts). sheet가 있으면 그 시트(뒷모습 furniture-back, 2026-12-05).
 *   frame은 [x, y, 너비, 높이, 차지하는 칸들의 가운데에 맞출 점 x, y, 차지하는 칸 수 x 방향, y 방향]이다.
 */
export type Frame = readonly [number, number, number, number, number, number, number, number];

/**
 * 방 꾸미기(2026-11-24, src/roomDecor.ts) 그림 종류.
 * room: 장식품 시트의 한 자리(furniture와 같은 frame). slot floor 바닥 가구, rug 바닥 깔개(지나감), top 다른 것 위에도 올리는 작은 소품.
 * paper: 벽지(뒤쪽 벽 칸에 붙임, 16 × 76 무늬). hang: 벽걸이(뒤쪽 벽 칸에 검, 납작한 앞모습, hang은 바닥에서 그림 아래 끝 px, span은 벽을 따라 칸 수).
 * pwall: 놓는 벽(칸 가운데를 지나는 얇은 판, 이음 모양 16칸은 ROOM_WALL_FRAMES). ftile: 바닥 타일(z 0에만, 윗면 0).
 * outdoor: 바깥용 장식품의 새 그림(OUTDOOR_FRAMES, 칸 자리로 하나를 고름).
 *
 * 방 꾸미기 새 거리(2026-11-27, src/roomUse.ts, 공유 노트 room-rules.md).
 * room의 slot ceil: 천장에 매다는 것(천장 자리 z 9, 그림에 줄까지 들어 있어 칸 가운데 바닥이 기준점).
 * pwall의 axis none: 난간(제 방향 없이 옆 칸 벽·난간 쪽으로만 팔을 뻗음).
 * door: 문(곧은 벽 칸 하나, 문 구멍 벽 + 문 두 겹, 가까이 가면 열림). window: 끼우는 창문(창 구멍 벽 + 창문, 낮·밤).
 * curtain: 창문 칸 바로 위 z에 얹는 커튼·블라인드(열림·닫힘은 짝 id).
 */
export type RoomSheet =
  | 'room/room-decor'
  | 'room/room-decor-more'
  | 'room/room-decor-3'
  | 'room/new-decor'
  | 'room/room-decor-4'
  | 'room/room-decor-4-sides'
  | 'room/room-decor-xmas'
  | 'room/room-decor-back'
  | 'room/room-decor-town'
  | 'room/room-decor-cafe'
  | 'room/room-decor-hills'
  | 'room/room-decor-hills-b'
  | 'room/room-decor-hills-2'
  | 'room/room-decor-souvenir'
  | 'room/room-decor-heart'
  | 'room/room-decor-landmark'
  | 'room/room-decor-tower';
export type BlockArt =
  | { kind: 'cube'; texture: number; side?: number }
  | { kind: 'sprite'; sprite: SpriteName }
  | { kind: 'tile'; tiles: readonly number[] }
  | { kind: 'furniture'; sheet?: 'furniture-back'; frame: Frame }
  | { kind: 'room'; sheet: RoomSheet; slot: 'floor' | 'rug' | 'top' | 'ceil'; frame: Frame }
  | { kind: 'paper'; sheet: 'room/wall-textures' | 'room/wall-textures-more' | 'room/wall-textures-3' | 'room/wall-textures-plain'; frame: readonly [number, number, number, number] }
  | {
      kind: 'hang';
      sheet: RoomSheet;
      frame: Frame;
      hang: number;
      span: number;
      low?: number | null;
      /** 벽 쪽마다 따로 그린 그림(2026-11-27, 디자인 wall-hang-sides.md): [x, y, 너비, 높이, ax, ay], 같은 시트. (ax, ay)는 차지한 벽 칸 시작 끝·높이 hang인 벽 위 점 */
      sides?: { right: readonly number[]; left: readonly number[] };
      /** sides 그림이 든 시트(없으면 sheet와 같음, 4차는 room-decor-4-sides) */
      sidesSheet?: RoomSheet;
    }
  | { kind: 'pwall'; style: string; axis: 'x' | 'y' | 'none' }
  | { kind: 'door'; door: string; axis: 'x' | 'y' }
  | { kind: 'window'; win: string; axis: 'x' | 'y' }
  | { kind: 'curtain'; cur: string; axis: 'x' | 'y'; open: boolean }
  | { kind: 'ftile'; sheet?: 'room/room-tiles-3' | 'room/room-tiles-plain' | 'room/room-tiles-field' | 'room/room-tiles-park' | 'room/room-tiles-town'; frame: Frame }
  | { kind: 'outdoor' };

interface BlockInfo {
  name: string;
  /** true면 캐릭터가 지나갈 수 없고 총알도 막는다. */
  solid: boolean;
  art: BlockArt;
  /** 윗면 높이(아트 px). 있으면 그 위에 올릴 수 있다. 0은 바닥 타일·얇은 깔개처럼 납작해서 그 위가 바닥과 같다. 상자는 BLOCK_HEIGHT. */
  top?: number;
  /** 다른 것의 윗면에 올리는 작은 소품 */
  onTop?: boolean;
  /** 놓는 벽: 점프로 넘지 못한다(맵 벽 partitions와 같음). */
  wall?: boolean;
  /** 높은 놓는 벽(76px): 벽걸이를 건다. */
  tall?: boolean;
  /** 단: 바닥처럼 그 위에 무엇이든 놓고, 그 칸의 캐릭터를 top만큼 올려 그린다. */
  dais?: boolean;
  /** 계단: 그 칸의 캐릭터를 이만큼(아트 px) 올려 그린다. */
  step?: number;
  /** 천장에 매다는 것(천장 자리) */
  ceil?: boolean;
  /** 매단 것의 가장 낮은 곳(바닥에서 px) */
  drop?: number;
  /** 꺼진 등(짝 id는 pairOf) */
  off?: boolean;
  /** 꺼진 그림이 따로 없어 켠 그림을 어둡게 칠해 쓰는 꺼진 등 */
  dim?: boolean;
  /** 커튼을 달지 않는 창문(4차 내닫이창, 유리가 벽 앞으로 나옴) */
  noCurtain?: boolean;
}

/** 바깥용 장식품 21개(2026-11-24 같은 id·크기·막힘에 새 그림, 디자인 세션 3). 맵에 박힌 고정 장식은 옛 그림 그대로다. */
const outdoor = (name: string, solid: boolean) => ({ name, solid, art: { kind: 'outdoor' } }) as const;

/**
 * 놓을 수 있는 블록 목록. 새 블록은 여기에 한 줄 추가하면 인벤토리, 설치, 충돌에 모두 반영된다.
 * 상점에서 팔려면 DB의 shop_items 표에도 같은 id로 가격을 넣는다.
 */
export const BLOCKS = {
  stone: { name: '돌벽', solid: true, art: { kind: 'cube', texture: 0 } },
  brick: { name: '벽돌벽', solid: true, art: { kind: 'cube', texture: 1 } },
  wood: { name: '나무벽', solid: true, art: { kind: 'cube', texture: 2 } },
  hedge: { name: '덤불벽', solid: true, art: { kind: 'cube', texture: 3 } },
  cobble: { name: '조약돌', solid: true, art: { kind: 'cube', texture: 4 } },
  dirt: { name: '흙', solid: true, art: { kind: 'cube', texture: 5 } },
  grass: { name: '잔디', solid: true, art: { kind: 'cube', texture: 6, side: 7 } },
  sand: { name: '모래', solid: true, art: { kind: 'cube', texture: 8 } },
  glass: { name: '유리', solid: true, art: { kind: 'cube', texture: 9 } },
  snow: { name: '눈 블록', solid: true, art: { kind: 'cube', texture: 10 } },
  white_block: { name: '흰 블록', solid: true, art: { kind: 'cube', texture: 11 } },
  black_block: { name: '검은 블록', solid: true, art: { kind: 'cube', texture: 12 } },
  red_block: { name: '빨간 블록', solid: true, art: { kind: 'cube', texture: 13 } },
  blue_block: { name: '파란 블록', solid: true, art: { kind: 'cube', texture: 14 } },
  yellow_block: { name: '노란 블록', solid: true, art: { kind: 'cube', texture: 15 } },
  // 2026-11-12 사용자 요청 "블록 추가해 줘": 텍스처 묶음에서 쓰지 않던 무늬로 만든 상자 블록. texture 번호는 art-source/textures/make-sheet.cjs의 순서다.
  mossy_stone: { name: '이끼 돌벽', solid: true, art: { kind: 'cube', texture: 17 } },
  marble: { name: '대리석', solid: true, art: { kind: 'cube', texture: 18 } },
  ice: { name: '얼음', solid: true, art: { kind: 'cube', texture: 19 } },
  water: { name: '물 블록', solid: true, art: { kind: 'cube', texture: 20 } },
  lava: { name: '용암 블록', solid: true, art: { kind: 'cube', texture: 21 } },
  birch: { name: '자작나무 벽', solid: true, art: { kind: 'cube', texture: 22 } },
  cactus: { name: '선인장', solid: true, art: { kind: 'cube', texture: 23 } },
  gold_ore: { name: '금광석', solid: true, art: { kind: 'cube', texture: 24 } },
  diamond_ore: { name: '다이아 광석', solid: true, art: { kind: 'cube', texture: 25 } },
  ruby_ore: { name: '루비 광석', solid: true, art: { kind: 'cube', texture: 26 } },
  crate: { name: '나무 궤짝', solid: true, art: { kind: 'cube', texture: 27 } },
  bookshelf: { name: '책장', solid: true, art: { kind: 'cube', texture: 28 } },
  fireplace: { name: '벽난로', solid: true, art: { kind: 'cube', texture: 29 } },
  lamp: { name: '조명', solid: true, art: { kind: 'cube', texture: 30 } },
  jack_lantern: { name: '호박등', solid: true, art: { kind: 'cube', texture: 31 } },
  strawberry: { name: '딸기 블록', solid: true, art: { kind: 'cube', texture: 32 } },
  mushroom: { name: '버섯 블록', solid: true, art: { kind: 'cube', texture: 33 } },
  chocolate: { name: '초콜릿 블록', solid: true, art: { kind: 'cube', texture: 34 } },
  cookie: { name: '쿠키 블록', solid: true, art: { kind: 'cube', texture: 35 } },
  mint_choco: { name: '민트초코 블록', solid: true, art: { kind: 'cube', texture: 36 } },
  honeycomb: { name: '벌집', solid: true, art: { kind: 'cube', texture: 37 } },
  hazard: { name: '공사 줄무늬', solid: true, art: { kind: 'cube', texture: 38 } },
  target: { name: '과녁', solid: true, art: { kind: 'cube', texture: 39 } },
  checker: { name: '체크무늬', solid: true, art: { kind: 'cube', texture: 40 } },
  green_block: { name: '초록 블록', solid: true, art: { kind: 'cube', texture: 41 } },
  orange_block: { name: '주황 블록', solid: true, art: { kind: 'cube', texture: 42 } },
  sky_block: { name: '하늘색 블록', solid: true, art: { kind: 'cube', texture: 43 } },
  pink_block: { name: '분홍 블록', solid: true, art: { kind: 'cube', texture: 44 } },
  purple_block: { name: '보라 블록', solid: true, art: { kind: 'cube', texture: 45 } },
  light_wood: { name: '밝은 나무판', solid: true, art: { kind: 'cube', texture: 46 } },
  hay: { name: '짚단', solid: true, art: { kind: 'cube', texture: 47 } },
  // 바깥용 장식품: 2026-11-12에 tiles.png·맵 소품 그림으로 만들었고, 2026-11-24에 같은 id·크기·막힘으로 새로 그렸다(outdoor-decor.png).
  oak: outdoor('참나무', true),
  pine: outdoor('소나무', true),
  fir: outdoor('전나무', true),
  flower: outdoor('꽃', false),
  weed: outdoor('풀', false),
  rock: outdoor('바위', true),
  log: outdoor('통나무', true),
  bush: outdoor('작은 덤불', true),
  leafy_bush: outdoor('넓은잎 덤불', true),
  thicket: outdoor('풀숲', true),
  red_rock: outdoor('붉은 바위', true),
  rubble: outdoor('돌무더기', true),
  spire_rock: outdoor('뾰족 바위', true),
  signboard: outdoor('나무 간판', true),
  water_rock: outdoor('물가 바위', true),
  stepping_stone: outdoor('징검돌', false),
  gravel_mound: outdoor('자갈 흙더미', true),
  vine_mound: outdoor('덩굴 흙더미', true),
  cafe_table: outdoor('카페 테이블', true),
  plant: outdoor('화분', true),
  // 2026-11-16 사용자 "빛나는 가로등을 플레이어도 설치": 바깥 맵에서 밤에 빛난다(src/game/lights.ts). 새 그림의 등 머리는 칸 가운데 위 37px이다.
  street_lamp: outdoor('가로등', true),
  // 2026-11-13 사용자 요청 "데코 에셋도 장식품으로": 가구 91종(방향마다 한 블록). 목록은 art-source/deco/make-furniture.cjs가 만든다.
  // 2026-11-24부터 인벤토리 탭에는 내지 않는다(옛 가구). 놓인 것은 그대로 보이고 회수할 수 있다.
  ...FURNITURE_BLOCKS,
  // 2026-11-24 방 꾸미기 새 장식품(rd_, src/roomDecor.ts)
  ...ROOM_BLOCKS,
  // 2026-11-27 방 꾸미기 새 거리(src/roomUse.ts)
  ...USE_BLOCKS,
  // 2026-11-27 방 꾸미기 4차(rd4_)와 연말·크리스마스 묶음(rdx_, src/roomMore.ts)
  ...MORE_BLOCKS,
  // 2026-12-04 시작마을 들판 바닥 타일(모래빛 흙·자갈 섞인 흙·숲길 흙·들판 잔디, src/fieldTiles.ts)
  ...FIELD_BLOCKS,
  // 2026-12-07 공원 바닥 타일(땅·풀밭·흙길·돌길, 크리스마스 시작마을은 눈 판, src/parkTiles.ts)
  ...PARK_BLOCKS,
  // 2026-12-12 시작마을 B2 바닥 타일(보도블록·판석·경계석 길·꽃밭, src/townTiles.ts)과 소품(화분·난간·상자·화단·가로수·거치대·진열대 등, src/townDecor.ts)
  ...TOWN_TILE_BLOCKS,
  ...TOWN_DECOR_BLOCKS,
  // 2026-12-12 1층 카페 로비 소품(안내대·잡지꽂이·우산꽂이, src/cafeDecor.ts)
  ...CAFE_DECOR_BLOCKS,
  // 2026-12-23 언덕 맵의 한 칸짜리 새 소품(등·선인장·수국 등, src/hillDecor.ts)
  ...HILL_DECOR_BLOCKS,
  // 2026-12-24 새 언덕 맵 세 곳의 한 칸 소품(src/hillDecorB.ts)
  ...HILL_DECOR_B_BLOCKS,
  ...HILL_DECOR2_BLOCKS,
  // 2026-12-24 언덕 맵 기념품(찾은 것만 인벤토리에 보임, src/souvenirDecor.ts)
  ...SOUVENIR_BLOCKS,
  // 2026-12-24 하트 이벤트의 결말로 받는 장식품(결말을 본 사람의 인벤토리에만 보임, src/heartDecor.ts)
  ...HEART_BLOCKS,
  // 2026-12-25 기념품 가게에서 사는 방 장식(산 사람의 인벤토리에만 보임, src/towerDecor.ts)
  ...TOWER_BLOCKS,
} as const satisfies Record<string, BlockInfo>;

export type BlockId = keyof typeof BLOCKS;

export const BLOCK_IDS = Object.keys(BLOCKS) as BlockId[];

/** 상자 모양의 기본 블록. 위에 다른 블록을 쌓을 수 있다. */
export const CUBE_IDS = BLOCK_IDS.filter((id) => BLOCKS[id].art.kind === 'cube');

export function blockArt(id: BlockId): BlockArt {
  return BLOCKS[id].art as BlockArt;
}

export function isCube(id: BlockId) {
  return BLOCKS[id].art.kind === 'cube';
}

/** 옛 가구(f_, 2026-11-13). 2026-11-24부터 인벤토리 탭에 내지 않는다. */
export function isFurniture(id: BlockId) {
  return BLOCKS[id].art.kind === 'furniture';
}

const infoOf = (id: BlockId): BlockInfo => BLOCKS[id];

/** 윗면 높이(아트 px). 상자는 BLOCK_HEIGHT, 윗면이 없으면 null(그 위에 놓지 못함). */
export function topOf(id: BlockId): number | null {
  if (isCube(id)) return BLOCK_HEIGHT;
  return infoOf(id).top ?? null;
}

/** 바닥 타일·얇은 깔개(윗면 0)와 단: 그 위가 바닥과 같아 무엇이든 놓는다. */
export function isFlat(id: BlockId) {
  return topOf(id) === 0 || isDais(id);
}

/** 단(보이기만 높은 바닥) */
export function isDais(id: BlockId) {
  return !!infoOf(id).dais;
}

/** 그 블록이 있는 칸에 선 캐릭터를 올려 그리는 높이(단은 윗면, 계단은 step) */
export function standLift(id: BlockId) {
  const info = infoOf(id);
  return info.dais ? (info.top ?? 0) : (info.step ?? 0);
}

/** 천장에 매다는 것 */
export function isCeil(id: BlockId) {
  return !!infoOf(id).ceil;
}

/** 매단 것의 가장 낮은 곳(바닥에서 px) */
export function dropOf(id: BlockId) {
  return infoOf(id).drop ?? 52;
}

/** 꺼진 등 */
export function isOff(id: BlockId) {
  return !!infoOf(id).off;
}

/** 꺼진 그림이 따로 없는 꺼진 등(켠 그림을 어둡게 칠함) */
export function isDim(id: BlockId) {
  return !!infoOf(id).dim;
}

/** 바닥 타일 그림이 든 시트 */
export function tileSheet(id: BlockId): 'room/room-tiles' | 'room/room-tiles-3' | 'room/room-tiles-plain' | 'room/room-tiles-field' | 'room/room-tiles-park' | 'room/room-tiles-town' {
  const art = BLOCKS[id].art as BlockArt;
  return (art.kind === 'ftile' && art.sheet) || 'room/room-tiles';
}

/** 높은 놓는 벽(벽걸이를 검) */
export function isTallWall(id: BlockId) {
  return !!infoOf(id).tall;
}

export function isDoor(id: BlockId) {
  return BLOCKS[id].art.kind === 'door';
}

export function isWindow(id: BlockId) {
  return BLOCKS[id].art.kind === 'window';
}

export function isCurtain(id: BlockId) {
  return BLOCKS[id].art.kind === 'curtain';
}

/** 벽처럼 옆 칸과 이어지는 것: 놓는 벽, 난간, 문, 끼우는 창문 */
export function isWallLike(id: BlockId) {
  const { kind } = BLOCKS[id].art;
  return kind === 'pwall' || kind === 'door' || kind === 'window';
}

/**
 * 켜고 끄기·여닫기의 짝 id(서버 toggle_block과 같은 규칙: 상태 토막 _on·_off·_open·_shut을 뺀 나머지가 같음).
 * 켠 등 ↔ 끈 등(_off를 방향 번호 앞에 붙임), _on ↔ _off, _open ↔ _shut. 짝이 없으면 null
 */
export function pairOf(id: BlockId): BlockId | null {
  const swap = (from: string, to: string) => {
    const next = (id as string).replace(new RegExp(`_${from}(?=_|$)`), `_${to}`);
    return next !== id && Object.hasOwn(BLOCKS, next) ? (next as BlockId) : null;
  };
  const found = swap('open', 'shut') ?? swap('shut', 'open') ?? swap('on', 'off');
  if (found) return found;
  if (/_off(?=_|$)/.test(id)) {
    const on = swap('off', 'on');
    if (on) return on;
    const plain = (id as string).replace(/_off(?=_|$)/, '');
    return Object.hasOwn(BLOCKS, plain) ? (plain as BlockId) : null;
  }
  const m = /^(.*?)(_\d)?$/.exec(id)!;
  const off = `${m[1]}_off${m[2] ?? ''}`;
  return Object.hasOwn(BLOCKS, off) ? (off as BlockId) : null;
}

/** 다른 것의 윗면에 올리는 작은 소품 */
export function isOnTop(id: BlockId) {
  return !!infoOf(id).onTop;
}

/** 바닥 타일(z 0에만 놓음) */
export function isFloorTile(id: BlockId) {
  return BLOCKS[id].art.kind === 'ftile';
}

/** 뒤쪽 벽 칸에 붙이는 것(벽지, 벽걸이) */
export function isWallDecor(id: BlockId) {
  const { kind } = BLOCKS[id].art;
  return kind === 'paper' || kind === 'hang';
}

/** 벽지(뒤쪽 벽 칸이나 놓는 벽 위에 바름) */
export function isPaper(id: BlockId) {
  return BLOCKS[id].art.kind === 'paper';
}

/** 놓는 벽(점프로 넘지 못함) */
export function isPlacedWall(id: BlockId) {
  return !!infoOf(id).wall;
}

/** 바닥에 깔리는 것(방석·러그·카펫·꽃처럼 바닥 바로 위에 그려 캐릭터가 위로 지나감) */
export function isRug(id: BlockId) {
  const art = blockArt(id);
  if (art.kind === 'room') return art.slot === 'rug';
  if (art.kind === 'furniture') return !BLOCKS[id].solid;
  return false;
}

/**
 * below 위(같은 칸 바로 위 z)에 id를 쌓을 수 있는지(2026-11-24 장식품 위에 장식품).
 * 상자 위에는 지금처럼 한 칸짜리 무엇이든, 윗면 0(바닥 타일·얇은 깔개) 위에는 바닥처럼 무엇이든(깔개 위 깔개는 빼고),
 * 그 밖의 윗면(탁자, 의자, 방석 등) 위에는 작은 소품만 올린다. 바닥 타일·벽지·벽걸이는 쌓지 않는다.
 */
export function canStackOn(below: BlockId, id: BlockId) {
  // 벽지는 놓는 벽 바로 위에 바른다(2026-11-25 사용자 "내가 세운 벽에도 벽지를"). 유리 칸막이와 난간에는 바르지 않는다(PM이 정함).
  if (isPaper(id)) {
    const art = BLOCKS[below].art;
    return art.kind === 'pwall' && art.style !== 'rd_wall_glass' && art.axis !== 'none';
  }
  // 커튼·블라인드는 같은 방향의 끼우는 창문 바로 위에만 단다(2026-11-27).
  if (isCurtain(id)) {
    const a = BLOCKS[below].art;
    const c = BLOCKS[id].art;
    return a.kind === 'window' && c.kind === 'curtain' && a.axis === c.axis && !infoOf(below).noCurtain;
  }
  // 천장 것은 천장 자리에만(쌓지 않음), 커튼 위에는 아무것도 얹지 않는다.
  if (isCeil(id) || isCeil(below) || isCurtain(below)) return false;
  if (isFloorTile(id) || isWallDecor(id) || isWallDecor(below)) return false;
  // 단은 빈 바닥이나 바닥 타일 바로 위에만 놓는다. 단 위에는 바닥처럼 무엇이든(단 위 단은 빼고).
  if (isDais(id)) return isFloorTile(below);
  if (isDais(below)) return true;
  const top = topOf(below);
  if (top === null) return false;
  if (top === 0) return !(isRug(below) && isRug(id));
  // 문·난간·끼우는 창문은 바닥(바닥 타일·단 위 포함)에만 세운다.
  if (isWallLike(id)) return false;
  if (isCube(below)) return !isLarge(id) && !isPlacedWall(id);
  return isOnTop(id);
}

/** 블록이 차지하는 칸들: 왼쪽 위(뒤) 모서리 칸 (x0, y0)에서 x 방향 a칸, y 방향 b칸 */
export interface Footprint {
  x0: number;
  y0: number;
  a: number;
  b: number;
}

/**
 * 칸 (x, y)에 놓은 블록이 차지하는 칸들. 큰 가구(2026-11-13 사용자 요청 "한 칸 블록이 아니어도 된다")는
 * 놓은 칸이 가운데쯤 오게 퍼진다(2×2는 놓은 칸이 뒤 모서리, 3×3은 한가운데). 다른 블록은 그 칸 하나다.
 */
export function footprintOf(id: BlockId, x: number, y: number): Footprint {
  const art = blockArt(id);
  if (art.kind !== 'furniture' && art.kind !== 'room') return { x0: x, y0: y, a: 1, b: 1 };
  const [, , , , , , a, b] = art.frame;
  return { x0: x - Math.floor((a - 1) / 2), y0: y - Math.floor((b - 1) / 2), a, b };
}

/** 한 칸보다 큰 블록인지. 큰 가구는 다른 블록 위에 쌓지 않는다. */
export function isLarge(id: BlockId) {
  const { a, b } = footprintOf(id, 0, 0);
  return a > 1 || b > 1;
}

/** 가구를 돌렸을 때(R) 바뀌는 다음 방향. 방향이 하나뿐이거나 가구가 아니면 null */
export function rotatedBlock(id: BlockId): BlockId | null {
  return ((FURNITURE_NEXT[id] ?? ROOM_NEXT[id] ?? USE_NEXT[id] ?? MORE_NEXT[id] ?? TOWN_DECOR_NEXT[id] ?? TOWN_TILE_NEXT[id] ?? CAFE_DECOR_NEXT[id]) as BlockId | undefined) ?? null;
}

/** tile 블록이 칸 (x, y)에서 쓰는 tiles.png 번호 */
export function blockTile(tiles: readonly number[], x: number, y: number) {
  return tiles[Math.floor(hash2(x, y) * tiles.length)];
}

/** 바깥용 장식품이 칸 (x, y)에서 쓰는 그림 번호(outdoor-decor.png의 variants 차례) */
export function outdoorVariant(id: BlockId, x: number, y: number) {
  const n = OUTDOOR_FRAMES[id]?.length ?? 1;
  return Math.floor(hash2(x, y) * n);
}

/** 바깥용 장식품의 칸 (x, y) 그림 frame */
export function outdoorFrame(id: BlockId, x: number, y: number): Frame {
  return OUTDOOR_FRAMES[id][outdoorVariant(id, x, y)] as unknown as Frame;
}

/** 놓는 벽의 이음 모양 mask 그림 */
export function wallFrame(style: string, mask: number): Frame {
  return (USE_WALL_FRAMES[style] ?? ROOM_WALL_FRAMES[style])[mask] as unknown as Frame;
}

/** 놓는 벽 그림이 든 시트(새 벽·높은 벽은 room-walls-3, 난간은 new-rails) */
export function wallSheet(style: string): 'room/room-walls' | 'room/room-walls-3' | 'room/new-rails' {
  return USE_WALL_SHEET[style] ?? 'room/room-walls';
}

/** 놓는 벽 재질의 높이(아트 px): 높은 벽 76, 난간 14, 그 밖 36 */
export function wallStyleHeight(style: string) {
  return USE_WALL_HEIGHT[style] ?? 36;
}

/** 겹 그림이 든 시트: 구멍 벽은 벽 시트, 문·창문·커튼은 room-openings, 4차 창문은 room-openings-4 */
export function layerSheet(name: string): 'room/room-walls-3' | 'room/room-openings' | 'room/room-openings-4' {
  if (name.startsWith('slot:') || name.startsWith('winslot:')) return 'room/room-walls-3';
  return MORE_LAYER_FRAMES[name] ? 'room/room-openings-4' : 'room/room-openings';
}

/** 문·창문·커튼 겹 그림(roomUse.ts USE_LAYER_FRAMES, 4차 창문은 roomMore.ts MORE_LAYER_FRAMES). 없으면 null */
export function layerFrame(name: string): Frame | null {
  return ((USE_LAYER_FRAMES[name] ?? MORE_LAYER_FRAMES[name]) as unknown as Frame | undefined) ?? null;
}

/** 놓는 벽이 제 방향으로 늘 뻗는 이음 비트(x면 +x|−x, y면 +y|−y, 난간은 없음) */
export function wallAxisMask(axis: 'x' | 'y' | 'none') {
  return axis === 'none' ? 0 : axis === 'x' ? 1 | 2 : 4 | 8;
}

/** 시트 한 자리를 정사각형 캔버스 가운데에 그린다(아이콘). */
function frameIcon(image: CanvasImageSource, x: number, y: number, w: number, h: number) {
  const canvas = document.createElement('canvas');
  const size = Math.max(w, h);
  canvas.width = canvas.height = size;
  canvas.getContext('2d')!.drawImage(image, x, y, w, h, Math.floor((size - w) / 2), Math.floor((size - h) / 2), w, h);
  return canvas;
}

/** 기본 블록의 상자 그림. 기본 블록이 아니면 쓰지 않는다. */
export function paintBlock(id: BlockId): HTMLCanvasElement {
  const art = blockArt(id);
  return art.kind === 'cube' ? paintCube(art.texture, art.side) : paintCube(0);
}

/** 인벤토리와 상점에 쓰는 정사각형 아이콘 */
export function paintBlockIcon(id: BlockId): HTMLCanvasElement {
  const art = blockArt(id);
  if (art.kind === 'cube') return paintBlock(id);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  if (art.kind === 'tile') {
    canvas.width = canvas.height = TILE_CELL;
    const tile = art.tiles[0];
    const sx = (tile % TILE_COLUMNS) * TILE_CELL;
    const sy = Math.floor(tile / TILE_COLUMNS) * TILE_CELL;
    context.drawImage(sprite('tiles'), sx, sy, TILE_CELL, TILE_CELL, 0, 0, TILE_CELL, TILE_CELL);
    return canvas;
  }
  if (art.kind === 'furniture') {
    const [x, y, w, h] = art.frame;
    const size = Math.max(w, h);
    canvas.width = canvas.height = size;
    context.drawImage(sprite(art.sheet ?? 'furniture'), x, y, w, h, Math.floor((size - w) / 2), Math.floor((size - h) / 2), w, h);
    return canvas;
  }
  if (art.kind === 'room' || art.kind === 'hang') {
    const [x, y, w, h] = art.frame;
    return frameIcon(sprite(art.sheet), x, y, w, h);
  }
  if (art.kind === 'ftile') {
    const [x, y, w, h] = art.frame;
    return frameIcon(sprite(tileSheet(id)), x, y, w, h);
  }
  if (art.kind === 'pwall') {
    const [x, y, w, h] = wallFrame(art.style, art.axis === 'none' ? 3 : wallAxisMask(art.axis));
    return frameIcon(sprite(wallSheet(art.style)), x, y, w, h);
  }
  if (art.kind === 'door' || art.kind === 'window' || art.kind === 'curtain') {
    // 높은 흰 벽에 끼운 모습으로 그린다(커튼은 커튼만).
    const layers =
      art.kind === 'door'
        ? [`slot:rd_wallh_white:${art.axis}`, `door:${art.door}:76:${art.axis}:shut`]
        : art.kind === 'window'
          ? [`winslot:rd_wallh_white:${art.axis}`, `window:${art.win}:76:${art.axis}:morning`]
          : [`curtain:${art.cur}:76:${art.axis}:${art.open ? 'open' : 'shut'}`];
    canvas.width = canvas.height = 80;
    for (const name of layers) {
      const f = layerFrame(name);
      if (f) context.drawImage(sprite(layerSheet(name)), f[0], f[1], f[2], f[3], 40 - f[4], 76 - f[5], f[2], f[3]);
    }
    return canvas;
  }
  if (art.kind === 'outdoor') {
    const [x, y, w, h] = OUTDOOR_FRAMES[id][0];
    return frameIcon(sprite('room/outdoor-decor'), x, y, w, h);
  }
  if (art.kind === 'paper') {
    // 벽지는 16 × 76 무늬라 두 번 이어 붙여 아래(걸레받이 쪽) 32 × 32만 보인다.
    const [x, y, w, h] = art.frame;
    canvas.width = canvas.height = 32;
    for (const dx of [0, 16]) context.drawImage(sprite(art.sheet), x, y + h - 32, w, 32, dx, 0, 16, 32);
    return canvas;
  }
  const image = sprite(art.sprite);
  const size = Math.max(image.width, image.height);
  canvas.width = canvas.height = size;
  context.drawImage(image, Math.floor((size - image.width) / 2), size - image.height);
  return canvas;
}
