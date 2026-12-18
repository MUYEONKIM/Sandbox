import type { SpriteName } from '../art/sprites';
import type { BlockId } from '../blocks';

/**
 * 시작마을 단독주택 10채(2026-12-18 PM 전달 사용자 "아직 마을이 많이 휑하니깐 조금 더 주택을 배치해도 된다. 몇몇 주택은 디자인이 겹쳐도 된다.
 * 기존에 있던 꾸밈요소가 방해되면 해당 장식품은 삭제해도 상관없다", 집 안은 "현재 우리 꾸미는 장식품이 많으니 대충 적당하게만 꾸며줘").
 * 같은 날 PM 고침(사용자 "마을 아래쪽에는 집을 왠만하면 두지 않는다. 공원 섹션으로 자리잡을것이다"): 아래쪽 넷을 빼고 위쪽 절반·가장자리에 10채.
 * 위쪽에 새로 둔 셋(8·9·10)은 네 보기에서 건물·다른 집·트리를 가리지 않는 칸이다(art-source open/exprobe.js houseScan, 제가 정한 것).
 *
 * - 그림은 디자인 세션 19(houses-1218, ChatGPT)의 여덟 채(예비 a-blue·b-pink 포함)이고 몇 채는 같은 그림을 쓴다(바로 옆에는 같은 그림을 두지 않음).
 *   문은 그림의 앞 왼쪽 면(+y) 가운데 칸이다. 문이 +x 면인 집은 거울 그림(-x)을 기본으로 둔다(동굴 cave-x와 같은 길, sprites.ts·interiorTurn.ts propArt).
 * - 자리·그림·문 방향은 제가 정한 것: 운영 DB 플레이어 블록·지운 장식·지운 바닥 칸과 겹치지 않고, 포탈·문·카운터·우체통·게시판을 네 보기에서 가리지 않으며,
 *   문 앞 통로(문 앞 칸부터 바깥 3칸, 폭 3칸)가 비는 칸. 마을 판(townPlan.ts)에는 건물 'B'와 문 앞 길로 들어가 있다.
 * - 문은 걸어서 지나가는 문(maps.ts VILLAGE_DOORS)이고 여닫힘 그림이 없어 그림에 그려진 문 그대로 둔다(제가 정한 것).
 * - 집 안(homeN)은 집마다 맵 하나다(문마다 나오는 곳이 달라야 해서). 방은 빌라 로비와 같은 10 × 10칸(HOME_ROOM)이고,
 *   나가는 문은 앞 오른쪽 변 가운데(빌라 로비 문 그림 줄을 같이 씀). 가구는 방 꾸미기 블록 그림을 쓰는 맵 소품(1층 카페와 같은 길, 치울 수 없음)이고,
 *   방 모양 셋(거실·부엌·침실)을 집 번호 차례로 돌려 쓴다. 다른 가게 안처럼 플레이어 블록은 놓을 수 있다(제가 정한 것).
 */
export const HOME_IDS = ['home1', 'home2', 'home3', 'home4', 'home5', 'home6', 'home7', 'home8', 'home9', 'home10'] as const;
export type HomeId = (typeof HOME_IDS)[number];

export function isHomeId(id: unknown): id is HomeId {
  return typeof id === 'string' && (HOME_IDS as readonly string[]).includes(id);
}

export interface Home {
  id: HomeId;
  name: string;
  /** 그림 이름(houses/<그림>). 문 면이 x면 거울 그림 */
  art: string;
  face: 'x' | 'y';
  sprite: SpriteName;
  x: number;
  y: number;
  w: number;
  d: number;
  /** 문 앞 칸(VillageDoor.front). 문 칸은 그 한 칸 안쪽 */
  door: { x: number; y: number };
  landing: { x: number; y: number };
  walkIn: { dx: number; dy: number };
  /** 방 모양(HOME_LAYOUTS 차례) */
  layout: number;
}

const home = (n: number, art: string, face: 'x' | 'y', x: number, y: number, w: number, d: number): Home => {
  const door = face === 'y' ? { x: x + 1, y: y + d } : { x: x + w, y: y + 1 };
  return {
    id: `home${n}` as HomeId,
    name: `단독주택 ${n}`,
    art: `houses/${art}`,
    face,
    sprite: `houses/${art}${face === 'x' ? '-x' : ''}` as SpriteName,
    x,
    y,
    w,
    d,
    door,
    landing: door,
    walkIn: face === 'y' ? { dx: 0, dy: -1 } : { dx: -1, dy: 0 },
    layout: (n - 1) % 3,
  };
};

/**
 * 집 10채(2026-12-18): 주택가·공방가 왼쪽 가장자리 넷, 시장 셋, 광장 북쪽 주거·진료가 하나(트리가 문을 덮지 않는 줄), 옛 증권거래소 잔디밭 하나, 시장 북쪽 끝 하나.
 * 마을 아래쪽 절반은 나중에 공원 구역으로 쓸 자리라 비워 둔다(사용자, PM 전달)
 */
export const HOMES: readonly Home[] = [
  home(1, 'a-red', 'y', 18, 45, 3, 3),
  home(2, 'e-coral', 'x', 19, 36, 3, 3),
  home(3, 'b-mint', 'y', 11, 46, 3, 3),
  home(4, 'f-lilac', 'x', 42, 17, 3, 3),
  home(5, 'd-teal', 'y', 53, 23, 3, 3),
  home(6, 'c-yellow', 'y', 57, 3, 3, 2),
  home(7, 'c-yellow', 'y', 5, 44, 3, 2),
  home(8, 'a-blue', 'x', 27, 12, 3, 3),
  home(9, 'c-yellow', 'y', 52, 9, 3, 2),
  home(10, 'b-pink', 'y', 17, 15, 3, 3),
];

/** 집 안 바닥(빌라 로비와 같은 10 × 10칸). 나가는 문은 x 끝 변 y 19~21(가운데 20) */
export const HOME_ROOM: [number, number, number, number] = [15, 15, 24, 24];
export const HOME_EXIT_AT = 20;

type Piece = { id: BlockId; x: number; y: number };
const at = (id: string, ...cells: [number, number][]): Piece[] => cells.map(([x, y]) => ({ id: id as BlockId, x, y }));

/**
 * 방 모양 셋(제가 정한 것). 뒤 두 벽(y 15 줄, x 15 줄)에 붙는 가구는 방 안을 보게 돌리고(_1 = +y, _2 = +x), 나가는 문 앞(x 21~24, y 18~22)은 비운다.
 * 깔개(납작한 것)는 밟고 지나간다.
 */
export const HOME_LAYOUTS: readonly (readonly Piece[])[] = [
  // 거실: 벽난로와 소파, 책장 둘, 안락의자, 피아노, 화분
  [
    ...at('rd_fireplace_1', [18, 15]),
    ...at('rd_bookshelf_tall_1', [16, 15], [21, 15]),
    ...at('rd_lamp_floor', [22, 15]),
    ...at('rd_plant_monstera', [15, 15], [24, 15]),
    ...at('rd4_table_oak_low', [18, 17], [19, 17]),
    ...at('rd_sofa_two_3', [18, 19]),
    ...at('rd_armchair_2', [16, 17]),
    ...at('rd_piano_upright_2', [15, 20]),
    ...at('rd_rug_jute', [16, 23]),
    ...at('rd_plant_tall', [15, 24]),
    ...at('rd_cat_sleep_1', [20, 23]),
  ],
  // 부엌과 식탁: 냉장고·싱크대·가스레인지·찬장, 긴 식탁과 의자 넷, 그릇장
  [
    ...at('rd_fridge_1', [15, 15]),
    ...at('rd_kitchen_counter_1', [16, 15], [18, 15]),
    ...at('rd_kitchen_sink_1', [17, 15]),
    ...at('rd_kitchen_stove_1', [19, 15]),
    ...at('rd_cupboard_kitchen_1', [21, 15]),
    ...at('rd_plant_monstera', [24, 15]),
    ...at('rd_table_long_1', [18, 18]),
    ...at('rd_chair_wood_2', [17, 18], [17, 19]),
    ...at('rd_chair_wood_4', [19, 18], [19, 19]),
    ...at('rd_cabinet_dish_2', [15, 18], [15, 19]),
    ...at('rd_rug_round', [16, 22]),
    ...at('rd_plant_tall', [15, 24]),
    ...at('rd_dog_sleep_1', [20, 23]),
  ],
  // 침실: 두 사람 침대와 협탁 둘, 옷장 둘, 서랍장, 책상과 의자, 깔개
  [
    ...at('rd_bed_double_oak_1', [17, 15]),
    ...at('rd_nightstand_1', [16, 15], [19, 15]),
    ...at('rd_wardrobe_oak_1', [21, 15], [22, 15]),
    ...at('rd_lamp_floor', [15, 15]),
    ...at('rd_plant_monstera', [24, 15]),
    ...at('rd_dresser_white_2', [15, 18]),
    ...at('rd_desk_drawer_2', [15, 21]),
    ...at('rd_chair_office_4', [16, 21]),
    ...at('rd_rug_round', [17, 18]),
    ...at('rd_plant_tall', [15, 24]),
  ],
];

/** 집 맵 id의 가구(없으면 빈 배열) */
export function homeFurniture(id: unknown): readonly Piece[] {
  if (!isHomeId(id)) return [];
  const found = HOMES.find((h) => h.id === id);
  return found ? HOME_LAYOUTS[found.layout] : [];
}
