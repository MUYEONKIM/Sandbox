/**
 * 새 언덕 맵 세 곳(세계수 언덕, 고성 언덕, 수정 골짜기, 2026-12-24)의 한 칸짜리 소품을 꾸미기 장식품으로. 규칙은 hillDecor.ts와 같다.
 * 공유 노트 new-maps-art-1224/decor-b.py가 만드는 파일이다. 손으로 고치면 다시 만들 때 사라진다. 그림은 public/sprites/ruin/wt-*·oc-*·cg-*에서 온다.
 * 여러 칸을 차지하는 큰 그림(세계수, 성채, 큰 수정 등)은 그 맵에서만 볼 수 있게 넣지 않았다.
 */

export const HILL_DECOR_B_SHEET = 'room/room-decor-hills-b' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: true, art: { kind: 'room', sheet: HILL_DECOR_B_SHEET, slot: 'floor', frame } }) as const;

/** 블록 정의(blocks.ts BLOCKS에 합침) */
export const HILL_DECOR_B_BLOCKS = {
  hd_fruit_lamp: prop('열매 등', [0, 0, 33, 57, 12, 54, 1, 1]),
  hd_young_world_tree: prop('어린 세계수', [34, 0, 33, 54, 15, 51, 1, 1]),
  hd_sprout_patch: prop('새싹 무리', [68, 0, 33, 31, 16, 28, 1, 1]),
  hd_giant_clover: prop('큰 토끼풀', [102, 0, 33, 40, 16, 37, 1, 1]),
  hd_giant_daisy: prop('큰 데이지', [136, 0, 33, 42, 15, 39, 1, 1]),
  hd_honey_bell: prop('꿀빛 종꽃', [170, 0, 33, 46, 14, 43, 1, 1]),
  hd_acorn_stool: prop('도토리 의자', [204, 0, 33, 34, 16, 31, 1, 1]),
  hd_acorn_pile: prop('도토리 더미', [0, 58, 33, 31, 21, 28, 1, 1]),
  hd_leaf_pile: prop('낙엽 더미', [34, 58, 33, 26, 16, 23, 1, 1]),
  hd_root_knob: prop('나무뿌리 혹', [68, 58, 33, 30, 12, 27, 1, 1]),
  hd_fruit_basket: prop('열매 바구니', [102, 58, 33, 38, 16, 35, 1, 1]),
  hd_amber_jar: prop('호박빛 수액 병', [136, 58, 33, 41, 16, 38, 1, 1]),
  hd_castle_torch: prop('성벽 횃불', [170, 58, 20, 60, 10, 57, 1, 1]),
  hd_castle_banner: prop('해진 붉은 깃발', [191, 58, 28, 69, 5, 66, 1, 1]),
  hd_merlon: prop('성가퀴', [220, 58, 32, 36, 15, 33, 1, 1]),
  hd_broken_merlon: prop('깨진 성가퀴', [0, 128, 31, 27, 15, 24, 1, 1]),
  hd_weapon_rack: prop('창과 방패 거치대', [32, 128, 32, 57, 18, 54, 1, 1]),
  hd_arrow_barrel: prop('화살 통', [65, 128, 28, 47, 12, 44, 1, 1]),
  hd_old_helmet: prop('낡은 투구', [94, 128, 33, 32, 19, 29, 1, 1]),
  hd_castle_stones: prop('성돌 조각', [128, 128, 28, 25, 22, 22, 1, 1]),
  hd_broom_bush: prop('노란 금작화', [157, 128, 33, 32, 16, 29, 1, 1]),
  hd_red_poppy: prop('붉은 양귀비', [191, 128, 33, 39, 14, 36, 1, 1]),
  hd_straw_grass: prop('마른 이삭 풀', [0, 186, 33, 38, 9, 35, 1, 1]),
  hd_blue_thistle: prop('푸른 엉겅퀴', [34, 186, 33, 38, 15, 35, 1, 1]),
  hd_violet_lamp: prop('보랏빛 수정 등', [68, 186, 22, 60, 10, 57, 1, 1]),
  hd_violet_pillar: prop('보랏빛 수정 기둥', [91, 186, 27, 55, 13, 52, 1, 1]),
  hd_violet_cluster: prop('보랏빛 수정 무리', [119, 186, 31, 38, 15, 35, 1, 1]),
  hd_pink_shards: prop('분홍 수정 조각', [151, 186, 26, 23, 10, 20, 1, 1]),
  hd_crystal_chime: prop('수정 풍경', [178, 186, 38, 53, 4, 50, 1, 1]),
  hd_blue_fern: prop('푸른 고사리', [217, 186, 33, 28, 15, 25, 1, 1]),
  hd_pale_bloom: prop('푸른 별꽃', [0, 247, 33, 40, 14, 37, 1, 1]),
  hd_vein_rock: prop('광맥 바위', [34, 247, 33, 34, 14, 31, 1, 1]),
  hd_small_geode: prop('작은 정동', [68, 247, 33, 31, 15, 28, 1, 1]),
  hd_crystal_cart: prop('수정 손수레', [102, 247, 35, 32, 6, 29, 1, 1]),
  hd_dark_cairn: prop('검은 돌탑', [138, 247, 33, 38, 18, 35, 1, 1]),
  hd_blue_moss: prop('푸른 이끼', [172, 247, 33, 20, 14, 17, 1, 1]),
};

/** 인벤토리 꾸미기 › 장식품 탭에 내는 차례 */
export const HILL_DECOR_B_TAB = Object.keys(HILL_DECOR_B_BLOCKS) as readonly (keyof typeof HILL_DECOR_B_BLOCKS)[];
