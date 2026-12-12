/**
 * 1층 카페 로비 소품을 꾸미기 장식품으로(2026-12-12 안 B2 새 그림 C03 안내대, C04 잡지꽂이, C05 우산꽂이, 처음부터 무제한).
 * 그림은 art-source/cafe/make_cafe_art.py가 ChatGPT 그림(C03-05_lobby.png)을 잘라 줄여 시트 room/room-decor-cafe.png에 넣었다.
 * - frame = [x, y, 너비, 높이, ax, ay, 칸 a, 칸 b], (ax, ay)는 칸 가운데 바닥(방 꾸미기 장식품과 같은 규칙).
 * - 안내대·잡지꽂이는 방향마다 id: _1 앞이 +y, _2 +x, _3 −y(뒷모습), _4 −x(뒷모습). R은 CAFE_DECOR_NEXT 차례. 우산꽂이는 한 방향.
 * - 1층 카페에도 같은 블록 그림으로 놓는다(src/game/cafe.ts CAFE_FURNITURE). 안내대는 장식이고 직원이나 창이 없다.
 */

export const CAFE_DECOR_SHEET = 'room/room-decor-cafe' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: true, art: { kind: 'room', sheet: CAFE_DECOR_SHEET, slot: 'floor', frame } }) as const;

/** 블록 정의(blocks.ts BLOCKS에 합침) */
export const CAFE_DECOR_BLOCKS = {
  cafe_info_desk_1: prop('안내대', [0, 0, 31, 33, 15, 25, 1, 1]),
  cafe_info_desk_2: prop('안내대', [32, 0, 31, 33, 15, 26, 1, 1]),
  cafe_info_desk_3: prop('안내대', [64, 0, 32, 32, 16, 25, 1, 1]),
  cafe_info_desk_4: prop('안내대', [97, 0, 32, 32, 16, 25, 1, 1]),
  cafe_magazine_rack_1: prop('잡지꽂이', [130, 0, 24, 29, 12, 23, 1, 1]),
  cafe_magazine_rack_2: prop('잡지꽂이', [155, 0, 24, 29, 12, 23, 1, 1]),
  cafe_magazine_rack_3: prop('잡지꽂이', [180, 0, 25, 28, 12, 22, 1, 1]),
  cafe_magazine_rack_4: prop('잡지꽂이', [206, 0, 25, 28, 13, 22, 1, 1]),
  cafe_umbrella_stand: prop('우산꽂이', [232, 0, 18, 31, 9, 27, 1, 1]),
};

/** R 돌리기 다음 방향 */
export const CAFE_DECOR_NEXT: Readonly<Record<string, string>> = {
  cafe_info_desk_1: 'cafe_info_desk_2',
  cafe_info_desk_2: 'cafe_info_desk_3',
  cafe_info_desk_3: 'cafe_info_desk_4',
  cafe_info_desk_4: 'cafe_info_desk_1',
  cafe_magazine_rack_1: 'cafe_magazine_rack_2',
  cafe_magazine_rack_2: 'cafe_magazine_rack_3',
  cafe_magazine_rack_3: 'cafe_magazine_rack_4',
  cafe_magazine_rack_4: 'cafe_magazine_rack_1',
};

/** 인벤토리 꾸미기 탭(시작마을 B2 소품 다음)에 내는 차례(방향 있는 것은 첫 방향만) */
export const CAFE_DECOR_TAB = ['cafe_info_desk_1', 'cafe_magazine_rack_1', 'cafe_umbrella_stand'] as const;
