// 디자인 세션 14 최종 그림 값(art-source/xmas/final/xmas-final.json에서 옮김, 2026-12-04). 손으로 고치지 말고 json이 바뀌면 다시 옮긴다.
/** 건물 그림 → 잘린 겹침(지붕 눈·처마 전구·문 화환)과 밤 빛: 그림 왼쪽 위 = 건물 그림 왼쪽 위 + (ox, oy) */
export const XMAS_BUILDING_ART: Readonly<Record<string, { overlay: { file: string; ox: number; oy: number; w: number; h: number }; glow: { file: string; ox: number; oy: number; w: number; h: number } | null }>> = {
  'inn': { overlay: { file: 'xmas/b-inn', ox: 10, oy: 4, w: 109, h: 96 }, glow: { file: 'xmas/b-inn-glow', ox: 10, oy: 34, w: 109, h: 33 } },
  'tavern': { overlay: { file: 'xmas/b-tavern', ox: 10, oy: 14, w: 109, h: 90 }, glow: { file: 'xmas/b-tavern-glow', ox: 10, oy: 44, w: 109, h: 33 } },
  'villa': { overlay: { file: 'xmas/b-villa', ox: 12, oy: 4, w: 205, h: 106 }, glow: { file: 'xmas/b-villa-glow', ox: 12, oy: 48, w: 207, h: 65 } },
  'exchange': { overlay: { file: 'xmas/b-exchange', ox: 14, oy: 28, w: 171, h: 141 }, glow: { file: 'xmas/b-exchange-glow', ox: 14, oy: 64, w: 173, h: 51 } },
  'smithy': { overlay: { file: 'xmas/b-smithy', ox: 16, oy: 18, w: 103, h: 58 }, glow: { file: 'xmas/b-smithy-glow', ox: 16, oy: 44, w: 104, h: 31 } },
  'villa/house': { overlay: { file: 'xmas/b-villa-house', ox: 8, oy: 34, w: 209, h: 102 }, glow: { file: 'xmas/b-villa-house-glow', ox: 8, oy: 63, w: 211, h: 66 } },
  'thatched': { overlay: { file: 'xmas/b-thatched', ox: 11, oy: 3, w: 112, h: 58 }, glow: { file: 'xmas/b-thatched-glow', ox: 12, oy: 26, w: 111, h: 39 } },
  'castle': { overlay: { file: 'xmas/b-castle', ox: 16, oy: 33, w: 321, h: 288 }, glow: { file: 'xmas/b-castle-glow', ox: 16, oy: 238, w: 323, h: 87 } },
  'cave-x': { overlay: { file: 'xmas/b-cave-x', ox: 4, oy: 3, w: 119, h: 59 }, glow: null },
};
/** 트리 장식 시트 xmas/ornaments.png 칸: [id, x, y, w, h, 매단 점 x, y] (꼭대기 별 top_star 포함) */
export const XMAS_ORNAMENT_ART: readonly (readonly [string, number, number, number, number, number, number])[] = [
  ['rdx_wreath_bow', 0, 0, 9, 10, 4, 0],
  ['rdx_wreath_snow', 10, 0, 9, 9, 4, 0],
  ['rdx_wreath_light', 20, 0, 9, 9, 4, 0],
  ['rdx_bells', 30, 0, 9, 9, 4, 0],
  ['rdx_candy_canes', 40, 0, 8, 9, 4, 0],
  ['rdx_snowflakes', 49, 0, 9, 10, 4, 0],
  ['rdx_star_wall', 59, 0, 9, 9, 4, 0],
  ['rdx_mistletoe', 69, 0, 7, 8, 3, 0],
  ['rdx_stockings', 77, 0, 9, 8, 4, 0],
  ['rdx_hang_kissing_ball', 87, 0, 7, 12, 3, 0],
  ['rdx_hang_ornaments', 95, 0, 8, 12, 4, 0],
  ['rdx_hang_star_lamp', 104, 0, 7, 13, 3, 0],
  ['rdx_hang_snowflakes', 112, 0, 8, 11, 4, 0],
  ['rdx_lantern_red', 121, 0, 7, 9, 3, 8],
  ['rdx_poinsettia', 0, 14, 7, 7, 3, 6],
  ['rdx_gift_tower', 8, 14, 10, 12, 5, 11],
  ['rdx_rudolph_1', 19, 14, 7, 9, 3, 8],
  ['rdx_nutcracker', 27, 14, 5, 11, 2, 10],
  ['rdx_snowglobe_tree', 33, 14, 6, 8, 3, 7],
  ['rd4_neon_star', 40, 14, 8, 7, 4, 0],
  ['rd4_neon_heart_pink', 49, 14, 8, 9, 4, 0],
  ['rdx_string_color', 58, 14, 32, 13, 16, 1],
  ['rdx_garland_tinsel', 91, 14, 32, 14, 16, 1],
  ['rd4_string_stars', 0, 29, 32, 9, 16, 1],
  ['top_star', 33, 29, 17, 17, 8, 16],
];
/** 눈 덮인 그림(xmas/snow/<이름>.png, 원래 그림과 같은 크기·땅 점)이 있는 맵 그림 */
export const XMAS_SNOWY = ['watchtower', 'work-cliff', 'work-cliff-x', 'work-crane', 'work-cart', 'work-rubble', 'work-blocks', 'work-lantern', 'cabin', 'work-logpile', 'work-logpile-x', 'work-sawhorse', 'work-firewood', 'work-stump', 'work-campfire', 'oaktree', 'pinetree', 'firtree', 'fruit', 'work-fruittree', 'work-bush', 'work-scarecrow', 'work-basket', 'work-wheelbarrow-x', 'crops', 'fish', 'work-dock', 'work-boat', 'work-bench-x', 'work-bench', 'work-rodrack', 'work-tackle', 'work-dryrack', 'villa/bench-out', 'board', 'camp/log-a', 'campfire/vlog-nw', 'camp/stump'] as const;
