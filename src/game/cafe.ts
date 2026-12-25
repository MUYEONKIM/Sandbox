import { footprintOf, type BlockId } from '../blocks';
import { areaDepth } from '../iso';
import type { PropSeat } from './campfire';

/**
 * 1층 카페 ITS'room과 로비 배치(2026-12-12 사용자 "아이티공간 1층 건물 즉 카페의 디자인이나 배치도 다시 꾸며야 한다. 의자등에 못앉는다.",
 * 안 B2: docs/balance/ITS_NPC_DESIGN/cafe_redesign_1212/B2_props.csv·B2_seats.csv).
 *
 * - 가구는 방 꾸미기 블록 그림을 그대로 쓰는 맵 소품이다(CAFE_FURNITURE). 블록이 아니라 서버 블록 표에 없고 치울 수 없으며, 칸을 막는다(map.ts).
 *   그림은 블록과 같은 길(GameScene.showCafeFurniture → dressBlock)로 그려서 Q/E로 돌리면 블록처럼 그 방향 그림으로 바뀐다.
 * - id의 방향 번호: _1 앞이 +y(기본 보기 남서), _2 +x(남동), _3 −y(북동), _4 −x(북서). 의자 방향은 탁자 쪽이다.
 * - 바 의자처럼 둥근 것은 방향이 없다.
 * - 카운터(tower.ts COUNTER)와 자판기(tower.ts ROOM_PROPS)는 예전처럼 건물식 소품이다.
 *
 * B2에서 바꾼 것(제가 정한 것):
 * - 자판기 둘을 남쪽 (31~32, 30)에서 뒤 벽 (31~32, 13)으로 옮겼다. 기본 보기에서 남쪽 대기 소파 LB2 (29~30, 27)를 가렸다.
 *   뒤 벽 자리는 엘리베이터 (28, 13)에서 3칸, 네 보기 모두 엘리베이터·문·주문 칸과 화면 세로 줄이 겹치지 않는다.
 * - 서는 자리 여섯은 residentSchedule.ts ROOM_SPOTS.tower1에 있다(B2의 x 26 한 줄 다섯 곳을 흩음).
 */
export const CAFE_FURNITURE: readonly { id: BlockId; x: number; y: number }[] = [
  // 원탁 셋과 의자 열둘(T1~T3, CH01~CH12)
  { id: 'rd_table_cafe', x: 16, y: 20 },
  { id: 'rd_chair_wood_2', x: 15, y: 20 },
  { id: 'rd_chair_wood_4', x: 17, y: 20 },
  { id: 'rd_chair_wood_1', x: 16, y: 19 },
  { id: 'rd_chair_wood_3', x: 16, y: 21 },
  { id: 'rd_table_cafe', x: 21, y: 21 },
  { id: 'rd_chair_wood_2', x: 20, y: 21 },
  { id: 'rd_chair_wood_4', x: 22, y: 21 },
  { id: 'rd_chair_wood_1', x: 21, y: 20 },
  { id: 'rd_chair_wood_3', x: 21, y: 22 },
  { id: 'rd_table_cafe', x: 16, y: 26 },
  { id: 'rd_chair_wood_2', x: 15, y: 26 },
  { id: 'rd_chair_wood_4', x: 17, y: 26 },
  { id: 'rd_chair_wood_1', x: 16, y: 25 },
  { id: 'rd_chair_wood_3', x: 16, y: 27 },
  // 창가 바 탁자 셋과 바 의자(T4~T6, CH13~CH15)
  { id: 'rd_table_bar', x: 13, y: 17 },
  { id: 'rd_bar_stool', x: 14, y: 17 },
  { id: 'rd_table_bar', x: 13, y: 23 },
  { id: 'rd_bar_stool', x: 14, y: 23 },
  { id: 'rd_table_bar', x: 13, y: 29 },
  { id: 'rd_bar_stool', x: 14, y: 29 },
  // 라운지: 2인 소파 둘, 낮은 탁자 둘, 안락의자 둘(SF1·SF2, T7·T8, CH20·CH21)
  { id: 'rd_sofa_two_1', x: 21, y: 25 },
  { id: 'rd_sofa_two_3', x: 21, y: 29 },
  { id: 'rd4_table_oak_low', x: 21, y: 27 },
  { id: 'rd4_table_oak_low', x: 22, y: 27 },
  { id: 'rd_armchair_2', x: 20, y: 27 },
  { id: 'rd_armchair_4', x: 23, y: 27 },
  // 화분과 등(P1~P4, L1·L2)
  { id: 'rd_plant_monstera', x: 13, y: 31 },
  { id: 'rd_plant_monstera', x: 25, y: 13 },
  { id: 'rd_plant_monstera', x: 25, y: 30 },
  { id: 'rd_plant_monstera', x: 18, y: 30 },
  { id: 'rd_lamp_floor', x: 24, y: 30 },
  { id: 'rd_lantern_paper', x: 20, y: 30 },
  // 로비 북쪽 대기: 소파, 화분, 안내대(LB1, LP1, LD1). 안내대는 B2 (32, 19)에서 (30, 21)로 옮겼다(제가 정한 것: (32, 19)는 기본 보기에서 대기 소파 (31, 18) 자리 바로 앞이라 앉은 사람을 가림)
  { id: 'rd_sofa_two_1', x: 30, y: 18 },
  { id: 'rd_plant_monstera', x: 32, y: 17 },
  { id: 'cafe_info_desk_1', x: 30, y: 21 },
  // 로비 남쪽: 소파, 화분, 잡지꽂이, 우산꽂이, 종이 등, 정수기(LB2, LP2, LM1, LU1, LL1, W)
  { id: 'rd_sofa_two_1', x: 29, y: 27 },
  { id: 'rd_plant_monstera', x: 26, y: 27 },
  { id: 'cafe_magazine_rack_1', x: 31, y: 27 },
  { id: 'cafe_umbrella_stand', x: 32, y: 31 },
  { id: 'rd_lantern_paper', x: 29, y: 30 },
  { id: 'rd_water_cooler_4', x: 32, y: 28 },
  // 2026-12-25 밀도 올리기(제가 정한 것): 카운터 옆 2인 자리, 창가 책장 구석, 로비 깔개와 화분
  { id: 'rd_table_cafe', x: 24, y: 19 },
  { id: 'rd_chair_wood_navy_2', x: 23, y: 19 },
  { id: 'rd_chair_wood_navy_4', x: 25, y: 19 },
  { id: 'rd_bookshelf_tall_2', x: 13, y: 20 },
  { id: 'rd_bookcase_small_2', x: 13, y: 21 },
  { id: 'rd_bookshelf_tall_2', x: 13, y: 26 },
  { id: 'rd_plant_olive', x: 16, y: 13 },
  { id: 'rd_plant_rubber', x: 24, y: 23 },
  { id: 'rd4_rug_persian_sage', x: 28, y: 22 },
  { id: 'rd_plant_palm', x: 27, y: 13 },
  { id: 'rd_plant_tall', x: 32, y: 25 },
];

/** 앉는 자리 하나: 칸, 보는 쪽(기본 보기), 앉는 면 높이, 앉으러 가는 칸(B2_seats.csv) */
const seat = (x: number, y: number, face: PropSeat['face'], z: number, fx: number, fy: number): PropSeat => ({
  x,
  y,
  cx: x + 0.5,
  cy: y + 0.5,
  dx: 0,
  dy: 0,
  z,
  face,
  turns: true,
  from: { x: fx, y: fy },
});

/** 나무 의자·소파·안락의자 앉는 높이(USE_SEATS와 같음) */
const SIT_Z = 11;
/** 바 의자 앉는 높이(USE_SEATS rd_bar_stool) */
const STOOL_Z = 18;

/**
 * 25자리(B2 S01~S25 차례, 주민 일정과 행인이 이 차례 번호를 쓴다). 플레이어는 모두에 앉는다.
 * 소파는 칸마다 한 사람이고 앉는 점은 그 칸 가운데다(블록 소파의 자리 자료와 1~2px 차이, 제가 정한 것).
 */
export const CAFE_SEATS: readonly PropSeat[] = [
  seat(15, 20, 'SE', SIT_Z, 14, 20),
  seat(17, 20, 'NW', SIT_Z, 18, 20),
  seat(16, 19, 'SW', SIT_Z, 17, 19),
  seat(16, 21, 'NE', SIT_Z, 17, 21),
  seat(20, 21, 'SE', SIT_Z, 19, 21),
  seat(22, 21, 'NW', SIT_Z, 23, 21),
  seat(21, 20, 'SW', SIT_Z, 22, 20),
  seat(21, 22, 'NE', SIT_Z, 22, 22),
  seat(15, 26, 'SE', SIT_Z, 14, 26),
  seat(17, 26, 'NW', SIT_Z, 18, 26),
  seat(16, 25, 'SW', SIT_Z, 17, 25),
  seat(16, 27, 'NE', SIT_Z, 17, 27),
  seat(14, 17, 'NW', STOOL_Z, 14, 18),
  seat(14, 23, 'NW', STOOL_Z, 15, 23),
  seat(14, 29, 'NW', STOOL_Z, 15, 29),
  seat(21, 25, 'SW', SIT_Z, 20, 25),
  seat(22, 25, 'SW', SIT_Z, 23, 25),
  seat(21, 29, 'NE', SIT_Z, 20, 29),
  seat(22, 29, 'NE', SIT_Z, 23, 29),
  seat(20, 27, 'SE', SIT_Z, 19, 27),
  seat(23, 27, 'NW', SIT_Z, 24, 27),
  seat(30, 18, 'SW', SIT_Z, 30, 19),
  seat(31, 18, 'SW', SIT_Z, 31, 19),
  seat(29, 27, 'SW', SIT_Z, 29, 28),
  seat(30, 27, 'SW', SIT_Z, 30, 28),
  // 2026-12-25 카운터 옆 2인 자리(뒤에 더해 앞 번호는 그대로다)
  seat(23, 19, 'SE', SIT_Z, 23, 20),
  seat(25, 19, 'NW', SIT_Z, 25, 20),
];

/** 주민이 앉는 자리: 창가 바 의자와 라운지(S13~S21). 주민은 한 번에 셋까지라 행인 자리와 겹치지 않는다(B2 '주민은 라운지/창가'). */
export const CAFE_RESIDENT_SEATS: readonly number[] = [12, 13, 14, 15, 16, 17, 18, 19, 20];

/**
 * 행인이 앉는 자리 묶음: 원탁 셋(넷씩)과 대기 소파 둘(둘씩). 무리(2~3명)는 한 묶음에 함께 앉는다(B2 '방문자는 원탁/대기 소파').
 * 묶음 안 차례는 앞사람 자리에서 뒷사람이 r번째 다음 자리다(passers.ts followerOf).
 */
export const CAFE_VISITOR_SEAT_GROUPS: readonly (readonly number[])[] = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
  [21, 22],
  [23, 24],
];

/** 자리 번호가 든 행인 묶음 */
export function cafeSeatGroup(seat: number): readonly number[] | undefined {
  return CAFE_VISITOR_SEAT_GROUPS.find((group) => group.includes(seat));
}

/**
 * 자리에 앉은 사람의 깊이: 그 자리 가구 그림 깊이(발자국 맨 앞 칸, GameScene depthFor와 같음) ± 0.5.
 * 두 칸 소파 안쪽 자리도 소파 그림 앞(등 돌린 자리는 뒤)에 그려 소파가 앉은 사람을 덮거나 흐려지지 않게 한다.
 */
export function cafeSeatDepth(x: number, y: number, back: boolean) {
  for (const piece of CAFE_FURNITURE) {
    const f = footprintOf(piece.id, piece.x, piece.y);
    if (x >= f.x0 && x < f.x0 + f.a && y >= f.y0 && y < f.y0 + f.b) return areaDepth(f.x0, f.y0, f.a, f.b) + (back ? -0.5 : 0.5);
  }
  return areaDepth(x, y, 1, 1) + (back ? -0.5 : 0.5);
}
