import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';
import { XMAS } from './xmasFlag';

/**
 * 주방 안 배치(2026-12-24 다시 꾸미기, 사용자 "좀 넓고 실사처럼 제대로 꾸며져있으면 좋겠다", 자리는 모두 제가 정한 것).
 * 방은 22 × 18칸(tower.ts KITCHEN_ROOM, x 15~36, y 15~32)이고 구역은 넷이다.
 * - 열린 주방(타일 바닥, x 15~30, y 15~20): 뒤 오른쪽 벽을 따라 손질대 → 화구(구리 후드) → 담는 대, 뒤 왼쪽 벽에 벽돌 화덕과 개수대, 가운데 제빵 작업대.
 * - 카운터 줄(y 21): 음식 내는 대와 계산대, 음료대, 홀 쪽에 바 의자. 양 끝이 비어 주방과 홀을 오간다.
 * - 홀(나무 마루): 식탁 넷과 창가 자리, 문은 앞 오른쪽 변 y 23~25.
 * - 저장고(돌 바닥, x 15~20, y 24~32): 선반, 통과 자루, 햄 걸이. 홀과는 낮은 벽으로 나눈다.
 * 설비 그림(KITCHEN_PROPS)은 ChatGPT가 그린 네 방향이고(공유 노트 kitchen-house-v2), 식탁 의자·화분·깔개 같은 가구(KITCHEN_FURNITURE)는
 * 방 꾸미기 블록 그림을 쓰는 맵 소품이다(1층 카페와 같은 길, 치울 수 없음). 벽에 붙는 것(창·선반·시계·메뉴판)은 벽 그림에 칠해서 벽이 없는 방향에서는 함께 사라진다.
 * 요리 설비 칸(cooking.ts STATIONS)은 KITCHEN_STATIONS를 쓴다. 설비를 옮기면 여기만 고친다.
 */
type Prop = { sprite: SpriteName; x: number; y: number; w: number; d: number };
const prop = (sprite: SpriteName, w: number, d: number, x: number, y: number): Prop => ({ sprite, x, y, w, d });

/** 구역 경계(방 안쪽 칸 좌표, 방 뒤 모서리가 0). 바닥 그림(interior.ts kitchenFloor)이 같이 쓴다. */
export const KITCHEN_ZONES = {
  /** 열린 주방 타일: gx < tileX, gy < tileY */
  tileX: 16,
  tileY: 6,
  /** 저장고 돌 바닥: gx < storeX, gy >= storeY */
  storeX: 6,
  storeY: 9,
} as const;

/** 요리 설비가 놓인 칸(끝 칸 포함): 화구, 오븐(벽돌 화덕), 조리대(가운데 작업대) */
export const KITCHEN_STATIONS: [number, number, number, number][] = [
  [22, 15, 24, 15],
  [15, 16, 16, 17],
  [22, 18, 23, 18],
];

export const KITCHEN_PROPS: Prop[] = [
  // 뒤 오른쪽 벽(y 15): 손질대 → 화구 → 담는 대
  prop('kroom/prep', 2, 1, 19, 15),
  prop('kroom/range', 3, 1, 22, 15),
  prop('kroom/pass', 2, 1, 26, 15),
  // 뒤 왼쪽 벽(x 15): 벽돌 화덕, 개수대
  prop('kroom/brickoven-x', 2, 2, 15, 16),
  prop('kroom/sink-x', 1, 2, 15, 19),
  // 가운데 제빵 작업대
  prop('kroom/island', 2, 1, 22, 18),
  // 카운터 줄(y 21): 음식 내는 대, 계산대, 음료대
  prop('kroom/pass', 2, 1, 20, 21),
  prop('kroom/counter', 3, 1, 22, 21),
  prop('kroom/bar', 2, 1, 25, 21),
  // 저장고: 벽 선반 둘, 통·상자·햄 걸이, 홀과 나누는 낮은 벽
  prop('kroom/shelf-x', 1, 2, 15, 25),
  prop('kroom/shelf-x', 1, 2, 15, 28),
  prop('kroom/barrel', 1, 1, 15, 31),
  prop('kroom/crates', 1, 1, 15, 32),
  prop('kroom/barrel', 1, 1, 17, 32),
  prop('kroom/hams', 1, 1, 18, 24),
  prop('kroom/bread', 1, 1, 15, 24),
  prop('kroom/halfwall-x', 1, 2, 21, 26),
  prop('kroom/halfwall-x', 1, 2, 21, 28),
  prop('kroom/halfwall-x', 1, 2, 21, 30),
  // 주방 구석과 담는 대 옆
  prop('kroom/crates', 1, 1, 16, 15),
  prop('kroom/bread', 1, 1, 28, 15),
  // 홀 식탁 넷(차림이 다 다름)
  prop('kroom/table-a', 2, 2, 24, 26),
  prop('kroom/table-b', 2, 2, 29, 28),
  prop('kroom/table-c', 2, 2, 34, 29),
  prop('kroom/table-d', 2, 2, 33, 17),
];

type Piece = { id: BlockId; x: number; y: number };
const at = (id: string, ...cells: [number, number][]): Piece[] => cells.map(([x, y]) => ({ id: id as BlockId, x, y }));

/** 의자 방향: _1 앞이 +y, _2 +x, _3 −y, _4 −x. 탁자 쪽을 본다. */
export const KITCHEN_FURNITURE: readonly Piece[] = [
  // 주방: 그릇장, 서랍 조리대 둘, 찬장
  ...at('rd_cabinet_dish_1', [18, 15]),
  ...at('rd_kitchen_counter_1', [21, 15], [25, 15]),
  ...at('rd_cupboard_kitchen_1', [29, 15]),
  ...at('rd_cabinet_dish_2', [15, 21]),
  ...at('rd4_mat_kitchen_2', [22, 16]),
  // 카운터 앞 바 의자
  ...at('rd_bar_stool', [20, 22], [23, 22], [24, 22], [26, 22]),
  // 식탁 의자(식탁마다 방석 색이 다름)
  ...at('rd_chair_wood_1', [24, 25]),
  ...at('rd_chair_wood_3', [25, 28]),
  ...at('rd_chair_wood_2', [23, 26]),
  ...at('rd_chair_wood_4', [26, 27]),
  ...at('rd_chair_wood_navy_1', [29, 27]),
  ...at('rd_chair_wood_navy_3', [30, 30]),
  ...at('rd_chair_wood_navy_2', [28, 28]),
  ...at('rd_chair_wood_navy_4', [31, 29]),
  ...at('rd_chair_wood_rose_1', [34, 28]),
  ...at('rd_chair_wood_rose_2', [33, 30]),
  ...at('rd_chair_wood_rose_3', [35, 31]),
  // 창가 자리
  ...at('rd_chair_wood_2', [32, 17]),
  ...at('rd_chair_wood_4', [35, 18]),
  ...at('rd_chair_wood_3', [33, 19]),
  // 앞쪽 작은 두 사람 자리
  ...at('rd_table_cafe', [24, 31]),
  ...at('rd_chair_wood_rose_2', [23, 31]),
  ...at('rd_chair_wood_rose_4', [25, 31]),
  // 문 앞 깔개, 옷걸이, 화분, 등
  ...at('rd_rug_runner_2', [33, 24]),
  ...at('rd_coat_rack', [36, 27]),
  ...at('rd_plant_palm', [36, 15]),
  ...at('rd_plant_monstera', [31, 15], [22, 32]),
  ...at('rd_plant_tall', [36, 32], [15, 22]),
  ...at('rd_lamp_floor', [28, 32]),
  ...at('rd4_rug_persian_red_1', [28, 23]),
  // 크리스마스(XMAS를 끄면 함께 사라진다): 창가 자리 옆 트리와 선물
  ...(XMAS ? at('rdx_tree_classic', [36, 21]).concat(at('rdx_gift_pile', [35, 21])) : []),
];
