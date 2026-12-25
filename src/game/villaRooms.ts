import type { BlockId } from '../blocks';

/**
 * 빌라 로비(villa1)와 2층 복도(villa2)의 가구(2026-12-25, 사용자 "건물 안은 덩그러니 필요한 것만 있는게 아니라, 좀 넓고 실사처럼").
 * 방 꾸미기 블록 그림으로 놓는 맵 소품이다(1층 카페와 같은 길, 치울 수 없고 깔개는 밟고 지나감). 칸은 맵 좌표다. 자리는 모두 제가 정한 것.
 * - 로비(10 × 10칸, 그림 그대로): 왼쪽 벽 앞 소파 자리, 오른쪽 구석 관리실 책상, 앞쪽 벽의 분리수거 통과 자전거 거치대(tower.ts ROOM_PROPS), 가운데 큰 화분.
 *   엘리베이터 앞 (20~22, 15~18), 나가는 문 앞 (24, 19~21), 우편함 앞 (15, 17~19), 크리스마스 트리 자리 (15, 15~16)는 비운다.
 * - 복도(33 × 4칸, 크기와 문 자리 그대로): 문 앞마다 발판, 문 사이에 낮은 화분과 우산꽂이(호수 판을 가리지 않는 높이), 앞쪽 벽을 따라 긴 의자와 화분과 등.
 *   가운데 두 줄 (y 21~22)은 끝까지 비운다. 문 앞 칸 (x 5~6, 8~9, …, 32~33의 y 20)에는 밟고 지나가는 발판만 둔다.
 * 앉는 자리는 가구 이름에서 뽑는다(roomSeats.ts, campfire.ts PROP_SEATS).
 */
type Piece = { id: BlockId; x: number; y: number };
const at = (id: string, ...cells: [number, number][]): Piece[] => cells.map(([x, y]) => ({ id: id as BlockId, x, y }));

const LOBBY: Piece[] = [
  // 소파 자리
  ...at('rd4_rug_persian_sage', [16, 21]),
  ...at('rd_sofa_two_2', [15, 21]),
  ...at('rd4_table_oak_low', [17, 21]),
  ...at('rd_books_stack_1', [17, 21]),
  ...at('rd_armchair_3', [17, 23]),
  ...at('cafe_magazine_rack_2', [15, 20]),
  ...at('rd_lamp_floor', [15, 23]),
  // 관리실 책상
  ...at('cafe_info_desk_1', [23, 17], [24, 17]),
  ...at('rd_phone_dial_1', [23, 17]),
  ...at('rd_lamp_desk', [24, 17]),
  ...at('rd_chair_office_1', [24, 16]),
  ...at('rd_locker_1', [23, 15]),
  // 가운데 화분, 분리수거, 우산꽂이
  ...at('rd_plant_palm', [19, 21]),
  ...at('rd_plant_monstera', [20, 21]),
  ...at('rd_bench_wood_2', [19, 22]),
  ...at('rd_recycle_bins_3', [17, 24]),
  ...at('rd_box_cardboard', [19, 24]),
  ...at('cafe_umbrella_stand', [24, 23]),
  ...at('rd_plant_palm', [24, 24]),
  ...at('rd_doormat_2', [23, 20]),
];

/** 복도의 문 첫 칸(x 5, 8, …, 32)과 문 사이 칸(x 7, 10, …, 31) */
const DOOR_X = [5, 8, 11, 14, 17, 20, 23, 26, 29, 32];
const BETWEEN: readonly string[] = ['rd_plant_round', 'rd_umbrella_stand_1', 'rd_plant_succulent', 'rd_slippers_1', 'rd_plant_round', 'cafe_umbrella_stand', 'rd_plant_succulent', 'rd_box_cardboard', 'rd_plant_round'];

const HALL: Piece[] = [
  ...DOOR_X.flatMap((x, k) => at(k % 2 ? 'rd_doormat_1' : 'rd4_mat_coir_1', [x, 20])),
  ...BETWEEN.flatMap((id, k) => at(id, [7 + 3 * k, 20])),
  // 앞쪽 벽을 따라: 화분, 긴 의자, 등
  ...at('rd_plant_palm', [4, 23], [35, 23]),
  ...at('rd_bench_wood_2', [8, 23], [18, 23], [27, 23]),
  ...at('rd_plant_tall', [12, 23], [31, 23]),
  ...at('rd_lamp_floor', [15, 23], [24, 23]),
  ...at('rd_plant_monstera', [21, 23]),
  // 복도 끝: 장식장과 꽃병, 화분
  ...at('rd_console_4', [35, 21]),
  ...at('rd_vase_flowers', [35, 21]),
  ...at('rd_plant_rubber', [35, 20]),
  ...at('rd_plant_olive', [34, 20]),
];

const VILLA_FURNITURE: Readonly<Record<string, readonly Piece[]>> = { villa1: LOBBY, villa2: HALL };

/** 그 맵의 가구(없으면 빈 배열) */
export function villaFurniture(id: unknown): readonly Piece[] {
  return (typeof id === 'string' && VILLA_FURNITURE[id]) || [];
}
