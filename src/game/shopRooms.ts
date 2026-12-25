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
    ['left', 'sash', 1, 2],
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

/**
 * 대장간(20 × 18칸): 불이 주인공이다. 뒤 오른쪽 벽 가운데 큰 화로, 그 앞에 모루 둘과 담금질 통, 왼쪽 벽을 따라 숫돌과 연장대,
 * 앞 왼쪽은 쇳덩이와 목재를 쌓은 창고 칸(콘크리트 바닥), 앞 오른쪽은 견습의 판매대(나무 바닥), 문 옆 뒤쪽은 손님이 기다리는 자리(깔개).
 */
const SMITHY: ShopRoom = {
  size: [20, 18],
  out: 9,
  zones: [
    [1, 2, 9, 5, 'ember'],
    [0, 11, 6, 17, 'soot'],
    [10, 11, 19, 17, 'walnut'],
    [14, 1, 18, 5, 'red_rug'],
  ],
  walls: [
    ['right', 'sash', 15, 2],
    ['left', 'sash', 13, 2],
  ],
  props: [
    // 뒤 오른쪽 벽: 숯, 화로, 담금질 통, 연장대, 무기 걸이
    ['shoproom/coal', 2, 0, 1, 1],
    ['shoproom/coal', 3, 0, 1, 1],
    ['shoproom/forge', 4, 0, 3, 2],
    ['shoproom/quench', 7, 1, 1, 1],
    ['shoproom/wrack', 9, 0, 2, 1],
    ['shoproom/wrack', 11, 0, 2, 1],
    ['shoproom/armor', 19, 0, 1, 1],
    // 화로 앞 일터: 모루 둘, 가운데 연장대
    ['shoproom/anvil', 3, 3, 1, 1],
    ['shoproom/anvil', 7, 4, 1, 1],
    ['city/ch-bench', 8, 7, 3, 1],
    ['shoproom/quench', 11, 7, 1, 1],
    // 뒤 왼쪽 벽: 숫돌, 작업대, 무기 걸이
    ['shoproom/grind', 0, 2, 1, 1],
    ['city/pk-r-work-x', 0, 4, 1, 3],
    ['shoproom/wrack-x', 0, 8, 1, 2],
    // 창고 칸: 쇳덩이, 목재, 통과 상자
    ['shoproom/ingots', 0, 11, 2, 1],
    ['shoproom/ingots', 3, 12, 2, 1],
    ['shoproom/lumber', 0, 15, 2, 1],
    ['shoproom/lumber', 3, 16, 2, 1],
    ['kroom/barrel', 0, 17, 1, 1],
    ['shoproom/coal', 6, 17, 1, 1],
    ['kroom/barrel', 6, 12, 1, 1],
    // 견습의 판매대와 갑옷 세움대, 도면 책상
    ['shoproom/scount', 12, 13, 3, 1],
    ['shoproom/armor', 16, 12, 1, 1],
    ['shoproom/armor', 10, 12, 1, 1],
    ['shoproom/draft', 16, 16, 2, 1],
    ['shoproom/wrack', 11, 17, 2, 1],
    ['shoproom/wrack', 17, 13, 2, 1],
    ['shoproom/ingots', 3, 8, 2, 1],
    ['shoproom/wrack', 13, 0, 2, 1],
  ],
  furniture: [
    // 기다리는 자리
    ['rd_bench_wood_1', 15, 1],
    ['rd_bench_wood_2', 14, 3],
    ['rd_table_low', 16, 3],
    ['rd_firewood_1', 1, 0],
    ['rd_stool_round', 9, 8],
    ['rd_plant_tall', 19, 6],
    ['rd_coat_rack', 19, 12],
  ],
};

export const SHOP_ROOMS = { mart: MART, smithy: SMITHY } as const satisfies Record<string, ShopRoom>;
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

/**
 * 아이티공간 1층 카페에 더한 소품(2026-12-25, 맵 안 좌표): 자리와 크기는 그대로 두고 밀도만 올렸다. 가구는 cafe.ts CAFE_FURNITURE에 있다.
 * 카운터 끝의 케이크 진열장, 카운터 뒤 벽의 잔과 원두 선반, 로비의 엽서 걸이.
 */
const EXTRA_PROPS: Readonly<Record<string, readonly PropRow[]>> = {
  tower1: [
    ['city/pk-r-case', 23, 15, 2, 1],
    ['city/tw-shelf', 21, 13, 2, 1],
    ['city/tw-shelf', 23, 13, 2, 1],
    ['city/tw-rack', 32, 21, 1, 1],
  ],
};

/** 방 자료 밖에서 더한 소품(맵 안 좌표 그대로) */
export function shopExtraProps(id: string): { sprite: SpriteName; x: number; y: number; w: number; d: number }[] {
  return (EXTRA_PROPS[id] ?? []).map(([sprite, x, y, w, d]) => ({ sprite, x, y, w, d }));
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
  return [...new Set([...shopProps(id), ...shopExtraProps(String(id))].map((p) => p.sprite))].filter((name) => /^(city|kroom|shoproom)\//.test(name));
}

/** 창이 있어 밤낮이 바뀌면 방 그림을 다시 굽는 방 */
export const SHOP_VIEW_ROOMS: readonly ShopRoomId[] = (Object.keys(SHOP_ROOMS) as ShopRoomId[]).filter((id) =>
  (SHOP_ROOMS[id].walls as readonly RoomDecor[]).some(([, kind]) => kind === 'window' || kind === 'sash' || kind === 'view'),
);
