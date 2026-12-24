/**
 * 언덕 맵 기념품의 그림과 집에 놓는 장식품(2026-12-24, 공유 노트 souvenir-art-1224/cut.py가 만든다. 손으로 고치면 다시 만들 때 사라진다).
 * 시트 한 장을 바닥, 도감, 선물 창, 장식품이 함께 쓴다. id는 서버 content_souvenirs와 같고 장식품 id는 앞에 sv_를 붙인다.
 * 이름·맵·드문지는 서버 표가 정한다. 여기 이름은 장식품으로 놓을 때만 쓴다.
 * frame = [x, y, 너비, 높이, ax, ay, 칸 a, 칸 b], (ax, ay)는 칸 가운데 바닥. 막지 않는 작은 소품이고 탁자 위에도 놓는다.
 * 새 기념품: 맨 뒤에 한 줄(그림은 시트 빈 곳), 서버 표에 종류와 자리 줄.
 */
export const SOUVENIR_SHEET = 'room/room-decor-souvenir' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: false, onTop: true, art: { kind: 'room', sheet: SOUVENIR_SHEET, slot: 'top', frame } }) as const;

/** 블록 정의(blocks.ts BLOCKS에 합침) */
export const SOUVENIR_BLOCKS = {
  sv_pine_cone: prop('솔방울', [0, 0, 22, 24, 11, 21, 1, 1]),
  sv_oak_leaf: prop('참나무 잎', [23, 0, 24, 23, 12, 20, 1, 1]),
  sv_spring_gourd: prop('약수 표주박', [48, 0, 19, 24, 9, 21, 1, 1]),
  sv_reed_head: prop('갈대 이삭', [68, 0, 20, 24, 10, 21, 1, 1]),
  sv_skipping_stone: prop('납작한 조약돌', [89, 0, 24, 16, 12, 13, 1, 1]),
  sv_lake_float: prop('호수 낚시찌', [114, 0, 7, 24, 3, 21, 1, 1]),
  sv_maple_leaf: prop('붉은 단풍잎', [122, 0, 22, 24, 11, 21, 1, 1]),
  sv_acorn: prop('도토리', [0, 25, 19, 24, 9, 21, 1, 1]),
  sv_winged_seed: prop('날개 단풍씨', [20, 25, 24, 16, 12, 13, 1, 1]),
  sv_wool_glove: prop('털장갑', [45, 25, 18, 24, 9, 21, 1, 1]),
  sv_fir_sprig: prop('전나무 가지', [64, 25, 24, 22, 12, 19, 1, 1]),
  sv_snow_compass: prop('눈꽃 나침반', [89, 25, 21, 24, 10, 21, 1, 1]),
  sv_mosaic_chip: prop('모자이크 조각', [111, 25, 23, 24, 11, 21, 1, 1]),
  sv_ritual_cup: prop('청동 잔', [135, 25, 24, 24, 12, 21, 1, 1]),
  sv_fig_seal: prop('무화과 인장', [0, 50, 16, 24, 8, 21, 1, 1]),
  sv_rope_knot: prop('밧줄 매듭', [17, 50, 24, 13, 12, 10, 1, 1]),
  sv_cabin_key: prop('선실 열쇠', [42, 50, 24, 11, 12, 8, 1, 1]),
  sv_wreck_pulley: prop('난파 도르래', [67, 50, 16, 24, 8, 21, 1, 1]),
  sv_sulfur_bead: prop('유황 구슬', [84, 50, 24, 21, 12, 18, 1, 1]),
  sv_camellia_soap: prop('동백 비누', [109, 50, 24, 23, 12, 20, 1, 1]),
  sv_spring_egg: prop('온천 달걀', [134, 50, 16, 24, 8, 21, 1, 1]),
  sv_pump_handle: prop('펌프 손잡이', [0, 75, 24, 22, 12, 19, 1, 1]),
  sv_pigment_cake: prop('청록 안료', [25, 75, 24, 18, 12, 15, 1, 1]),
  sv_mural_shard: prop('벽화 조각', [50, 75, 22, 24, 11, 21, 1, 1]),
  sv_sundial_pin: prop('해시계 바늘', [73, 75, 24, 22, 12, 19, 1, 1]),
  sv_blossom_pin: prop('벚꽃 비녀', [98, 75, 12, 24, 6, 21, 1, 1]),
  sv_sky_armillary: prop('천구의 고리', [111, 75, 21, 24, 10, 21, 1, 1]),
  sv_pandanus_fruit: prop('판다누스 열매', [133, 75, 20, 24, 10, 21, 1, 1]),
  sv_sea_sponge: prop('바다 해면', [0, 100, 24, 18, 12, 15, 1, 1]),
  sv_toy_canoe: prop('카누 모형', [25, 100, 24, 19, 12, 16, 1, 1]),
  sv_date_cluster: prop('대추야자 송이', [50, 100, 20, 24, 10, 21, 1, 1]),
  sv_desert_rose: prop('사막 장미', [71, 100, 24, 24, 12, 21, 1, 1]),
  sv_sand_idol_head: prop('작은 석상 머리', [96, 100, 24, 24, 12, 21, 1, 1]),
  sv_tea_fruit: prop('차나무 열매', [121, 100, 23, 24, 11, 21, 1, 1]),
  sv_bamboo_flask: prop('대나무 물통', [0, 125, 19, 24, 9, 21, 1, 1]),
  sv_pagoda_bell: prop('처마 풍경', [20, 125, 16, 24, 8, 21, 1, 1]),
  sv_lava_drop: prop('용암 방울', [37, 125, 19, 24, 9, 21, 1, 1]),
  sv_obsidian_fan: prop('흑요석 조각', [57, 125, 24, 18, 12, 15, 1, 1]),
  sv_crater_thermo: prop('분화구 온도계', [82, 125, 13, 24, 6, 21, 1, 1]),
  sv_kite_tail: prop('연 꼬리띠', [96, 125, 24, 15, 12, 12, 1, 1]),
  sv_wind_cog: prop('풍차 톱니', [121, 125, 24, 24, 12, 21, 1, 1]),
  sv_toy_windmill: prop('풍차 모형', [0, 150, 20, 24, 10, 21, 1, 1]),
  sv_gull_feather: prop('갈매기 깃', [21, 150, 21, 24, 10, 21, 1, 1]),
  sv_sea_glass: prop('바다 유리', [43, 150, 24, 21, 12, 18, 1, 1]),
  sv_beacon_lens: prop('등대 렌즈', [68, 150, 24, 18, 12, 15, 1, 1]),
  sv_salt_hex: prop('소금 육각판', [93, 150, 23, 22, 11, 19, 1, 1]),
  sv_train_spring: prop('기차 용수철', [117, 150, 19, 24, 9, 21, 1, 1]),
  sv_train_whistle: prop('증기 기적', [137, 150, 18, 24, 9, 21, 1, 1]),
  sv_snow_goggles: prop('눈길 고글', [0, 175, 24, 14, 12, 11, 1, 1]),
  sv_moss_vial: prop('이끼 표본병', [25, 175, 12, 24, 6, 21, 1, 1]),
  sv_glacier_core: prop('빙하 표본', [38, 175, 17, 24, 8, 21, 1, 1]),
  sv_spore_pouch: prop('포자 주머니', [56, 175, 23, 24, 11, 21, 1, 1]),
  sv_snail_shell: prop('달팽이 껍데기', [80, 175, 24, 20, 12, 17, 1, 1]),
  sv_mycelium_core: prop('빛나는 균사', [105, 175, 24, 22, 12, 19, 1, 1]),
  sv_sky_propeller: prop('하늘배 프로펠러', [130, 175, 24, 22, 12, 19, 1, 1]),
  sv_rainbow_drop: prop('무지개 물방울', [0, 200, 17, 24, 8, 21, 1, 1]),
  sv_falls_medal: prop('쌍폭포 장식', [18, 200, 24, 16, 12, 13, 1, 1]),
  sv_vine_curl: prop('덩굴손', [43, 200, 22, 24, 11, 21, 1, 1]),
  sv_ring_button: prop('나이테 단추', [66, 200, 24, 23, 12, 20, 1, 1]),
  sv_sap_gem: prop('수액 보석', [91, 200, 24, 22, 12, 19, 1, 1]),
  sv_wax_seal: prop('붉은 봉랍', [116, 200, 24, 23, 12, 20, 1, 1]),
  sv_chain_links: prop('쇠사슬 토막', [0, 225, 24, 22, 12, 19, 1, 1]),
  sv_rook_piece: prop('성탑 체스 말', [25, 225, 18, 24, 9, 21, 1, 1]),
  sv_jade_teapot: prop('옥빛 찻주전자', [44, 225, 24, 23, 12, 20, 1, 1]),
  sv_knot_tassel: prop('보라 매듭', [69, 225, 17, 24, 8, 21, 1, 1]),
  sv_peak_scroll: prop('산수 두루마리', [87, 225, 24, 24, 12, 21, 1, 1]),
  sv_half_geode: prop('반쪽 자수정 돌', [112, 225, 24, 23, 12, 20, 1, 1]),
  sv_miner_lamp: prop('광부의 등', [137, 225, 15, 24, 7, 21, 1, 1]),
  sv_crystal_fork: prop('수정 소리굽쇠', [0, 250, 12, 23, 6, 20, 1, 1]),
  sv_fern_fossil: prop('고사리 화석', [13, 250, 24, 23, 12, 20, 1, 1]),
  sv_dig_brush: prop('발굴 솔', [38, 250, 24, 22, 12, 19, 1, 1]),
  sv_fang_charm: prop('송곳니 목걸이', [63, 250, 20, 24, 10, 21, 1, 1]),
};

export type SouvenirBlockId = keyof typeof SOUVENIR_BLOCKS;

/** 인벤토리 꾸미기 › 장식품 탭에 내는 차례(찾은 것만, inventory.ts) */
export const SOUVENIR_TAB = Object.keys(SOUVENIR_BLOCKS) as readonly SouvenirBlockId[];

/** 장식품 id → 기념품 id */
export const souvenirOf = (id: SouvenirBlockId) => id.slice(3);

/** 기념품 그림의 시트 자리. 이 화면이 모르는 종류면 undefined */
export function souvenirFrame(id: string): Frame | undefined {
  const key = `sv_${id}`;
  return Object.hasOwn(SOUVENIR_BLOCKS, key) ? SOUVENIR_BLOCKS[key as SouvenirBlockId].art.frame : undefined;
}
