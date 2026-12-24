import type { RoomDef } from '../cityRooms';

/**
 * 호수 공원의 건물 안(2026-12-25, hills/citypark.ts의 두 건물): 보트 대여소와 매점. 둘 다 안 10 × 8칸이다.
 * 대여소: 뒤 오른쪽 벽의 매표 창구(직원 자리 (6, 0)), 뒤 왼쪽 벽의 구명조끼 걸이와 노 거치대, 호수 지도와 기다리는 자리, 손보는 배.
 * 매점: 계산대(주인 자리 (2, 0))와 간식·기념품 진열, 뒤 왼쪽 벽의 음료 냉장고와 아이스크림, 가운데 팝콘과 커피, 앞쪽의 스탠드 탁자.
 */
/** 구역 바닥: 사각형 칸마다 바닥 타일 한 장 */
function zone(tile: string, x0: number, y0: number, x1: number, y1: number): [string, number, number][] {
  const out: [string, number, number][] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([tile, x, y]);
  return out;
}

export const PARK_ROOMS = {
  park_boat: {
    name: '보트 대여소',
    size: [10, 8],
    look: 'home',
    out: { at: 4, to: 'citypark', art: 'wood' },
    props: [
      ['city/pk-r-map', 1, 0, 2, 1],
      ['city/pk-r-ticket', 5, 1, 3, 1],
      ['city/pk-r-lockers', 8, 0, 2, 1],
      ['city/pk-r-vests-x', 0, 1, 1, 2],
      ['city/pk-r-oars-x', 0, 3, 1, 2],
      ['city/pk-r-buoys', 0, 5, 1, 1],
      ['city/pk-r-boat', 2, 5, 3, 1],
      ['city/pk-r-crates', 0, 7, 1, 1],
    ],
    furniture: [
      // 구역 바닥: 매표 창구 앞은 돌 타일, 배를 손보는 자리는 콘크리트
      ...zone('rd_tile_stone_grey', 5, 0, 9, 2),
      ...zone('rd_tile_concrete', 1, 4, 5, 6),
      ['rd_plant_tall', 3, 0],
      ['rd_coat_rack', 4, 0],
      ['rd_bench_wood_2', 1, 2],
      ['rd_rug_jute', 5, 3],
      ['rd_heater_round_on', 4, 3],
      ['rd_bench_wood_2', 5, 7],
      ['rd_plant_palm', 9, 7],
      ['rd_stool_round', 8, 2],
      ['rd_basket_rattan', 9, 1],
      ['rd_plant_monstera', 1, 7],
    ],
  },
  park_shop: {
    name: '매점',
    size: [10, 8],
    look: 'shop',
    out: { at: 4, to: 'citypark', art: 'glass' },
    props: [
      ['city/pk-r-counter', 1, 1, 3, 1],
      ['city/pk-r-snacks', 5, 0, 2, 1],
      ['city/pk-r-souvenir', 7, 0, 2, 1],
      ['city/pk-r-crates', 9, 0, 1, 1],
      ['city/pk-r-fridge-x', 0, 2, 1, 2],
      ['city/pk-r-icecream-x', 0, 4, 1, 2],
      ['city/pk-r-coffee', 3, 4, 3, 1],
      ['city/pk-r-standtable', 2, 7, 2, 1],
      ['city/pk-r-standtable', 5, 7, 2, 1],
      ['city/pk-r-standtable-x', 9, 6, 1, 2],
    ],
    furniture: [
      // 구역 바닥: 계산대와 냉장고 쪽은 체크 타일, 스탠드 탁자 쪽은 짙은 나무
      ...zone('rd_tile_lino_check', 0, 0, 4, 3),
      ...zone('rd_tile_wood_dark', 1, 6, 9, 7),
      ['rd_plant_tall', 4, 0],
      ['rd_balloons', 0, 1],
      ['rd_rug_round', 7, 4],
      ['rd_plant_palm', 0, 7],
      ['rd_stool_round', 8, 7],
      ['rd_box_cardboard', 0, 6],
    ],
  },
} satisfies Record<string, RoomDef>;
