import { type BlockId, isFloorTile } from '../blocks';
import { PLAINS_SIZE } from '../config';
import type { Tile } from './world';
import { isTownFloorTile, TOWN_BENCHES, TOWN_FURNITURE, TOWN_PROPS, TOWN_RAILS, townDecorCode } from './townPlan';

/**
 * 시작마을 장식 지우기(2026-12-13 PM 전달 사용자 "마을을 꾸민 장식품들도 사람들이 삭제 할 수 있도록한다", 규칙은 PM이 정함).
 * 지울 수 있는 것: townPlan의 소품(가로등·가로수·과일나무·크리스마스 전용 소품 포함), 벤치, 야외 탁자·의자·개집, 난간 한 칸.
 * 지울 수 없는 것: 건물·문·포탈·우체통·게시판·명예의 전당·트리·모닥불(둘레 그루터기도, 크리스마스 동안 트리 자리라 제가 정한 것)·산길 아치·던전 동굴.
 * 지운 장식은 서버 표 town_decor_removed에 한 줄(장식 왼쪽 위 칸)로 남고 모든 사람 화면에서 사라진다(Realtime). 되살리기는 운영 SQL뿐이다.
 * 지운 칸 가운데 townPlan.ts DECOR_ROWS가 소문자인 칸만 블록을 놓을 수 있다(대문자 칸은 쓰임·가림 때문에 계속 막음, 서버 plains_decor_freed와 같음).
 *
 * 상태는 둘이다(제가 정한 것): latest는 서버에서 받은 지운 목록, gone은 지금 그린 시작마을에 적용한 것.
 * 맵을 새로 그릴 때(beginDecorBuild) gone = latest라서, 운영에서 되살린 장식은 다시 들어오거나 새로 고칠 때 돌아온다.
 */

export type TownDecorKind = 'prop' | 'bench' | 'furniture' | 'rail';

/** 지울 수 있는 장식 하나(이번 철에 선 것). key는 왼쪽 위 칸 "x,y"(서버 줄의 x, y) */
export interface TownDecor {
  key: string;
  kind: TownDecorKind;
  x: number;
  y: number;
  w: number;
  d: number;
  /** 소품 그림 이름(가로등 빛을 끌 때) */
  sprite?: string;
}

export const decorKey = (x: number, y: number) => `${x},${y}`;

/** 이번 철에 선 지울 수 있는 장식(크리스마스 동안만 서는 소품은 크리스마스에만 든다) */
export const TOWN_DECOR: ReadonlyMap<string, TownDecor> = (() => {
  const out = new Map<string, TownDecor>();
  const add = (d: TownDecor) => out.set(d.key, d);
  for (const p of TOWN_PROPS) {
    if (p.sprite === 'campfire/vstump') continue;
    add({ key: decorKey(p.x, p.y), kind: 'prop', x: p.x, y: p.y, w: p.w, d: p.d, sprite: p.sprite });
  }
  for (const b of TOWN_BENCHES) add({ key: decorKey(b.x, b.y), kind: 'bench', x: b.x, y: b.y, w: 1, d: 1 });
  for (const f of TOWN_FURNITURE) add({ key: decorKey(f.x, f.y), kind: 'furniture', x: f.x, y: f.y, w: 1, d: 1 });
  for (const [, cells] of TOWN_RAILS) for (const [x, y] of cells) add({ key: decorKey(x, y), kind: 'rail', x, y, w: 1, d: 1 });
  return out;
})();

/** 칸 번호 → 그 칸을 덮은 장식 key */
const CELL_DECOR: ReadonlyMap<number, string> = (() => {
  const out = new Map<number, string>();
  for (const d of TOWN_DECOR.values()) for (const { x, y } of decorCells(d)) out.set(x + y * PLAINS_SIZE, d.key);
  return out;
})();

/** 장식이 차지한 칸 */
export function decorCells(d: TownDecor): Tile[] {
  const out: Tile[] = [];
  for (let j = 0; j < d.d; j++) for (let i = 0; i < d.w; i++) out.push({ x: d.x + i, y: d.y + j });
  return out;
}

/** 지우면 블록을 놓을 수 있게 되는 칸(DECOR_ROWS 소문자) */
export function decorFreedCells(d: TownDecor): Tile[] {
  return decorCells(d).filter(({ x, y }) => {
    const c = townDecorCode(x, y);
    return c >= 'a' && c <= 'f';
  });
}

/** 칸을 덮은 지울 수 있는 장식(없으면 undefined) */
export function decorAt(x: number, y: number): TownDecor | undefined {
  if (x < 0 || y < 0 || x >= PLAINS_SIZE || y >= PLAINS_SIZE) return undefined;
  const key = CELL_DECOR.get(x + y * PLAINS_SIZE);
  return key === undefined ? undefined : TOWN_DECOR.get(key);
}

/** 서버에서 받은 지운 목록(시작마을) */
let latest = new Set<string>();
/** 지금 그린 시작마을에서 지운 것 */
const gone = new Set<string>();
/** gone이 바뀔 때마다 1씩(가리킨 장식을 다시 찾을 때) */
export let decorEpoch = 0;

/** 서버 목록을 통째로 받는다(처음 접속, 시작마을 채널에 든 뒤) */
export function setDecorRemoved(keys: Iterable<string>) {
  latest = new Set(keys);
}

/** 서버 목록에 하나를 더한다(Realtime, 내가 지움) */
export function addDecorRemoved(key: string) {
  latest.add(key);
}

/** 시작마을을 새로 그리기 전에 부른다: 서버 목록을 그대로 적용한다 */
export function beginDecorBuild() {
  gone.clear();
  for (const key of latest) if (TOWN_DECOR.has(key)) gone.add(key);
  decorEpoch++;
}

/** 지금 그린 마을에서 지운 것으로 표시한다. 새로 지웠으면 true */
export function markDecorGone(key: string) {
  if (!TOWN_DECOR.has(key) || gone.has(key)) return false;
  gone.add(key);
  decorEpoch++;
  return true;
}

export function isDecorGone(key: string) {
  return gone.has(key);
}

/** 그 칸을 덮은 장식을 지웠는지(벤치·의자 앉는 자리, 난간 이음) */
export function decorGoneAt(x: number, y: number) {
  if (!gone.size) return false;
  const d = decorAt(x, y);
  return !!d && gone.has(d.key);
}

/**
 * 이번 철에 서지 않는 장식(크리스마스 전용)을 지운 자리 가운데 블록을 놓을 수 있게 된 칸(DECOR_ROWS 소문자, 서버 plains_decor_freed와 같음).
 * 크리스마스에 지운 눈사람·선물 자리가 평소에도 서버처럼 풀려 있게 한다. 맵을 그릴 때(map.ts) 본다.
 */
export function offSeasonFreedCells(): Tile[] {
  const out: Tile[] = [];
  for (const key of latest) {
    if (TOWN_DECOR.has(key)) continue;
    const [ax, ay] = key.split(',').map(Number);
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 3; dx++) if (townDecorCode(ax + dx, ay + dy) === String.fromCharCode(97 + dx + 3 * dy)) out.push({ x: ax + dx, y: ay + dy });
    }
  }
  return out;
}

/** 서버 목록 가운데 아직 그린 마을에 적용하지 않은 것 */
export function pendingDecor(): string[] {
  return [...latest].filter((key) => TOWN_DECOR.has(key) && !gone.has(key));
}

/**
 * 장식·바닥 타일 블록이 막지 않는 칸인지(2026-12-13 PM 덧붙임 사용자 "깔려있는 타일도 자유롭게 했으면 좋겠다", 서버 plains_cell_open과 같음).
 * '#' 칸(건물·지울 수 없는 장식·포탈 등)이 아니고, 지울 수 있는 장식 칸이면 그 장식을 지웠을 때 true다.
 * 이번 철에 서지 않는 장식(크리스마스 전용)의 칸은 서버 목록에 지운 줄이 있어야 열린다(서버와 같음).
 */
export function townCellOpen(x: number, y: number): boolean {
  const c = townDecorCode(x, y);
  if (c === '0') return true;
  if (c === '#') return false;
  const k = c.toLowerCase().charCodeAt(0) - 97;
  const key = decorKey(x - (k % 3), y - Math.floor(k / 3));
  return TOWN_DECOR.has(key) ? gone.has(key) : latest.has(key);
}

/*
 * 깔린 바닥 지우기(2026-12-13 PM 덧붙임, 규칙은 PM이 정함). 보도블록·판석·광장 돌·흙길·꽃밭(townPlan.ts FLOOR_ROWS)을 한 칸씩 지운다.
 * 지운 칸은 서버 표 town_floor_removed에 한 줄(칸 x, y)로 남고 맨땅(평소 잔디, 크리스마스 동안 눈 바닥)으로 그린다(art/bareGround.ts).
 * 장식과 같이 상태가 둘이다(제가 정한 것): floorLatest는 서버에서 받은 목록, floorGone은 지금 그린 시작마을에 적용한 것.
 */

/** 서버에서 받은 지운 바닥(시작마을) */
let floorLatest = new Set<string>();
/** 지금 그린 시작마을에서 지운 바닥 */
const floorGone = new Set<string>();

/** 서버 목록을 통째로 받는다(처음 접속, 시작마을 채널에 든 뒤) */
export function setFloorRemoved(keys: Iterable<string>) {
  floorLatest = new Set(keys);
}

/** 서버 목록에 하나를 더한다(Realtime, 내가 지움) */
export function addFloorRemoved(key: string) {
  floorLatest.add(key);
}

/** 시작마을을 새로 그리기 전에 부른다: 서버 목록을 그대로 적용한다(지울 수 있는 바닥 칸만) */
export function beginFloorBuild() {
  floorGone.clear();
  for (const key of floorLatest) {
    const [x, y] = key.split(',').map(Number);
    if (isTownFloorTile(x, y)) floorGone.add(key);
  }
}

/** 지금 그린 마을에서 지운 바닥으로 표시한다. 새로 지웠으면 true */
export function markFloorGone(key: string) {
  const [x, y] = key.split(',').map(Number);
  if (!isTownFloorTile(x, y) || floorGone.has(key)) return false;
  floorGone.add(key);
  return true;
}

/** 그 칸의 깔린 바닥을 지웠는지 */
export function floorGoneAt(x: number, y: number) {
  return floorGone.size > 0 && floorGone.has(decorKey(x, y));
}

/** 지금 그린 마을에서 지운 바닥 칸 모두("x,y") */
export function floorGoneKeys(): ReadonlySet<string> {
  return floorGone;
}

/** 서버 목록 가운데 아직 그린 마을에 적용하지 않은 것 */
export function pendingFloor(): string[] {
  return [...floorLatest].filter((key) => {
    const [x, y] = key.split(',').map(Number);
    return isTownFloorTile(x, y) && !floorGone.has(key);
  });
}

/** 칸의 깔린 바닥을 지금 지울 수 있는지(손 닿는 범위·블록은 따로 봄): 지울 수 있는 바닥이고, 아직 남았고, '#' 칸·남은 장식 칸이 아님 */
export function floorRemovableAt(x: number, y: number) {
  return isTownFloorTile(x, y) && !floorGoneAt(x, y) && townCellOpen(x, y);
}

/**
 * 잔디·흙처럼 보이는 바닥 타일(2026-12-14 PM이 정한 규칙, 어느 것인지는 제가 정한 것): 들판 모래빛 흙·자갈 섞인 흙·숲길 흙·잔디,
 * 공원 땅·풀밭·흙길, 인조 잔디, 디딤돌(잔디 위 돌 하나), 꽃밭 바닥. 굽기에서 포장 칸이 흙·꽃밭과 맞닿으면 경계석을 두는 것과 같게 본다.
 */
const SOFT_FLOOR_TILES: ReadonlySet<string> = new Set([
  'rd_tile_field_sand',
  'rd_tile_field_gravel',
  'rd_tile_field_trail',
  'rd_tile_field_grass',
  'rd_tile_park_ground',
  'rd_tile_park_grass',
  'rd_tile_park_dirt',
  'rd_tile_turf',
  'rd_tile_stepstone',
  'rd_tile_town_flowerbed',
]);

/**
 * 바닥을 지운 칸에 깔린 이 블록이 이웃 포장 칸의 경계석을 지우는지: 포장처럼 보이는 바닥 타일(돌·보도블록·판석·타일·마루·카펫 등)이면 true,
 * 잔디·흙처럼 보이는 바닥 타일이나 바닥 타일이 아닌 블록·빈칸이면 false(경계석 그대로).
 */
export function tileHidesCurb(id: BlockId | undefined): boolean {
  return !!id && isFloorTile(id) && !SOFT_FLOOR_TILES.has(id);
}
