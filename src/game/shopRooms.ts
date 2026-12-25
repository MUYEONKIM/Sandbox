import type { RoomDecor, RoomZone } from '../art/roomLook';
import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';

/**
 * 시작마을 가게 안 배치(2026-12-25 다시 꾸미기, 사용자 "주방뿐만이 아니라 다른 건물들도 내부가 다 진짜처럼 그럴싸하게 꾸며져있어야한다", 자리는 모두 제가 정한 것).
 * 방마다 크기, 나가는 문, 구역 바닥, 벽 장식, 소품, 가구를 한 덩이로 적는다. 칸은 방 안쪽 (0, 0)부터 센다(방 뒤 모서리는 맵의 (15, 15), SHOP_AT).
 * - 바닥과 벽의 바탕은 예전 그대로 src/art/interior.ts의 방별 스타일이 칠하고, 그 위에 zones(구역 바닥)와 walls(벽 장식, art/roomLook.ts)를 얹는다.
 * - props는 건물처럼 놓는 여러 칸 소품(네 방향 그림은 이름 끝 -x, -back), furniture는 방 꾸미기 블록 그림을 쓰는 맵 소품이다(치울 수 없음, 깔개는 밟고 지나감).
 * - 그림 가운데 city/, kroom/, shoproom/은 처음 접속 때 읽지 않고 그 방에 들어갈 때 읽는다(shopRoomSprites).
 * 가구를 옮기면 여기만 고친다. 직원 자리(npcs.ts), 주민이 서는 자리(residentSchedule.ts ROOM_SPOTS), 크리스마스 꾸밈(xmasDecor.ts)은 그 파일에 있다.
 */
export const SHOP_AT = 15;

type PropRow = readonly [sprite: SpriteName, x: number, y: number, w: number, d: number];
type FurnitureRow = readonly [id: string, x: number, y: number];

export interface ShopRoom {
  /** 바닥 칸 수(x, y) */
  size: readonly [w: number, d: number];
  /** 나가는 문: 앞 오른쪽 변(x 끝)의 가운데 칸 y. 문 앞 세 칸(y − 1 ~ y + 1)은 비운다. */
  out: number;
  zones: readonly RoomZone[];
  walls: readonly RoomDecor[];
  props: readonly PropRow[];
  furniture: readonly FurnitureRow[];
}

const MART: ShopRoom = {
  size: [22, 18],
  out: 9,
  zones: [
    // 찬 것 줄(뒤 오른쪽 벽 앞), 채소와 과일(왼쪽 벽과 앞 왼쪽 마당), 계산대 둘레, 먹고 가는 구석
    [0, 0, 10, 1, 'blue_check'],
    [0, 2, 1, 17, 'honey'],
    [2, 12, 9, 17, 'honey'],
    [13, 4, 21, 13, 'slate'],
    [18, 0, 21, 3, 'walnut'],
    [10, 14, 16, 17, 'green_rug'],
  ],
  walls: [
    ['left', 'door', 15, 1],
    ['right', 'lamp', 13.5],
  ],
  props: [
    // 뒤 오른쪽 벽(y 0): 우유와 찬 음료, 빵, 커피, 먹고 가는 자리
    ['city/ch-chiller', 1, 0, 3, 1],
    ['city/ch-chiller', 4, 0, 3, 1],
    ['city/ch-drinks', 7, 0, 2, 1],
    ['kroom/bread', 9, 0, 1, 1],
    ['city/pk-r-case', 10, 0, 2, 1],
    ['shoproom/bakery', 12, 0, 2, 1],
    ['city/ch-drinks', 14, 0, 2, 1],
    ['city/pk-r-coffee', 16, 0, 3, 1],
    ['city/pk-r-standtable', 19, 1, 2, 1],
    // 뒤 왼쪽 벽(x 0): 채소, 과일, 창고 앞 상자
    ['city/ch-produce-x', 0, 2, 1, 3],
    ['city/ch-fruit-x', 0, 6, 1, 2],
    ['city/ch-produce-x', 0, 9, 1, 3],
    ['city/ch-stock-x', 0, 15, 1, 2],
    ['kroom/crates', 1, 17, 1, 1],
    ['city/ch-sacks', 0, 13, 1, 1],
    // 진열대 세 줄(과자, 통조림, 생활용품)과 냉동고 섬
    ['city/ch-gondola-b', 2, 3, 3, 1],
    ['city/ch-gondola-b', 5, 3, 3, 1],
    ['city/ch-gondola-a', 2, 6, 3, 1],
    ['city/ch-gondola-a', 5, 6, 3, 1],
    ['city/ch-gondola-c', 2, 9, 3, 1],
    ['city/ch-gondola-c', 5, 9, 3, 1],
    ['city/ch-freezer', 10, 3, 2, 1],
    ['city/ch-freezer', 12, 3, 2, 1],
    // 앞 왼쪽 마당: 과일 매대
    ['city/ch-fruit', 3, 13, 2, 1],
    ['city/ch-fruit', 6, 13, 2, 1],
    ['city/ch-jars', 9, 13, 1, 1],
    ['city/ch-produce', 9, 10, 3, 1],
    // 계산대 둘과 줄 서는 곳, 장바구니
    ['city/pk-r-counter', 15, 6, 3, 1],
    ['city/ch-checkout', 15, 12, 3, 1],
    ['city/tw-rope', 12, 7, 2, 1],
    ['city/tw-rope', 12, 11, 2, 1],
    ['city/ch-baskets', 21, 6, 1, 1],
    ['city/ch-baskets', 21, 12, 1, 1],
    ['shoproom/carts', 18, 15, 2, 1],
    ['shoproom/carts', 18, 16, 2, 1],
    // 연장과 포션 코너(이 가게가 실제로 파는 것)
    ['shoproom/toolstand', 11, 15, 2, 1],
    ['shoproom/potions', 14, 15, 1, 1],
    ['shoproom/potions', 15, 15, 1, 1],
    ['city/ch-stock', 11, 17, 2, 1],
  ],
  furniture: [
    ['rd_bar_stool', 18, 2],
    ['rd_bar_stool', 21, 2],
    ['rd_plant_monstera', 21, 0],
    ['rd_plant_tall', 0, 0],
    ['rd_recycle_bins_4', 19, 17],
    ['rd_umbrella_stand_1', 21, 13],
    ['rd_doormat_2', 20, 9],
  ],
};

export const SHOP_ROOMS = { mart: MART } as const satisfies Record<string, ShopRoom>;
export type ShopRoomId = keyof typeof SHOP_ROOMS;

export const isShopRoom = (id: unknown): id is ShopRoomId => typeof id === 'string' && Object.hasOwn(SHOP_ROOMS, id);

/** 방 바닥(맵 안 좌표, 끝 칸 포함) */
export function shopArea(id: ShopRoomId): [number, number, number, number] {
  const [w, d] = SHOP_ROOMS[id].size;
  return [SHOP_AT, SHOP_AT, SHOP_AT + w - 1, SHOP_AT + d - 1];
}

/** 나가는 문 가운데 칸의 y(맵 안 좌표) */
export const shopExitAt = (id: ShopRoomId) => SHOP_AT + SHOP_ROOMS[id].out;

/** 나가는 문 그림 자리(tower.ts EXIT_DOORS): 그림 왼쪽 위 = 바닥 뒤 모서리 + (u, v) */
export function shopExitArt(id: ShopRoomId, row: number): { u: number; v: number; row: number } {
  const w = SHOP_ROOMS[id].size[0];
  const far = SHOP_ROOMS[id].out + 2;
  return { u: (w - far) * 16, v: (w + far) * 8 - 81, row };
}

export function shopProps(id: unknown): { sprite: SpriteName; x: number; y: number; w: number; d: number }[] {
  if (!isShopRoom(id)) return [];
  return (SHOP_ROOMS[id].props as readonly PropRow[]).map(([sprite, x, y, w, d]) => ({ sprite, x: SHOP_AT + x, y: SHOP_AT + y, w, d }));
}

export function shopFurniture(id: unknown): { id: BlockId; x: number; y: number }[] {
  if (!isShopRoom(id)) return [];
  return (SHOP_ROOMS[id].furniture as readonly FurnitureRow[]).map(([block, x, y]) => ({ id: block as BlockId, x: SHOP_AT + x, y: SHOP_AT + y }));
}

/** 처음에 읽지 않아 이 방에 들어가기 전에 읽어야 하는 소품 그림(방향 그림은 부르는 쪽이 spriteViews로 펼친다) */
export function shopRoomSprites(id: unknown): SpriteName[] {
  return [...new Set(shopProps(id).map((p) => p.sprite))].filter((name) => /^(city|kroom|shoproom)\//.test(name));
}

/** 창이 있어 밤낮이 바뀌면 방 그림을 다시 굽는 방 */
export const SHOP_VIEW_ROOMS: readonly ShopRoomId[] = (Object.keys(SHOP_ROOMS) as ShopRoomId[]).filter((id) =>
  (SHOP_ROOMS[id].walls as readonly RoomDecor[]).some(([, kind]) => kind === 'window' || kind === 'sash' || kind === 'view'),
);
