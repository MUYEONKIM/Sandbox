import type Phaser from 'phaser';
import { addLight } from './lightTexture';
import { paint, paintAtlas, type GlowPlan } from './glowPaint';

/**
 * 등과 조명의 빛 그림(2026-11-16 사용자 "가로등 장식품은 많이 있는데 빛이 나지 않는다", 설계는 디자인 세션 lantern-glow.md).
 * 실시간 조명 대신 미리 그린 두 장을 가산 혼합으로 얹는다: 바닥 빛 웅덩이(아이소 타원)와 빛무리(원).
 * 도트 그림처럼 빛의 세기를 나누고 가장자리를 조금씩 흐트러뜨린다. 그림은 처음 쓸 때 아틀라스 한 장으로 만든다.
 * 색, 크기, 높이, 깜빡임 깊이는 디자인 세션이 정했다(lantern-glow.md 7-1).
 */

export interface GlowLook {
  color: number;
  /** 바닥 웅덩이 가로 반지름(px). 세로는 절반 */
  pool: number;
  /** 빛무리 반지름(px) */
  halo: number;
  /** 칸 가운데에서 빛무리 가운데까지 올라간 높이(px). 쌓은 높이 z × BLOCK_HEIGHT는 따로 더한다. */
  head: number;
  /** 진하기를 이만큼까지 낮췄다 올린다. */
  flicker: number;
  /** 불(모닥불, 벽난로, 호박등, 난로, 용암)은 1초에 1.5번, 등과 전기 조명은 0.5번 깜빡인다. */
  fire: boolean;
  /** 맵에 박힌 등(FIXED_LIGHTS)의 바닥 웅덩이 진하기(0~1, 적지 않으면 1). 0이면 웅덩이를 두지 않는다. 밝은 돌바닥이 하얗게 날아가지 않게 낮춘다. */
  soft?: number;
  /** 맵에 박힌 등이 낮에도 이만큼은 빛난다(0~1). 적지 않으면 낮에는 꺼진다. */
  day?: number;
  /** false면 밤 덮개에 구멍을 내지 않는다(높이 달린 불빛이나 먼 불빛처럼 바닥을 밝히지 않는 것). */
  hole?: false;
  /** 밤 덮개 구멍 크기를 따로 정한다(횃불이 6, 적지 않으면 웅덩이 크기로 3~7). 등이 모여 선 자리에서 바닥이 낮처럼 밝아지지 않게 줄일 때 쓴다. */
  holeSize?: number;
}

/** 빛 모양. 같은 모양을 쓰는 블록은 하나로 묶는다. */
export const GLOW_LOOKS = {
  lamp: { color: 0xfff0c0, pool: 60, halo: 22, head: 11, flicker: 0.05, fire: false },
  jack_lantern: { color: 0xff9a3c, pool: 52, halo: 18, head: 9, flicker: 0.18, fire: true },
  fireplace: { color: 0xff7a3c, pool: 56, halo: 16, head: 5, flicker: 0.2, fire: true },
  lava: { color: 0xff5a2a, pool: 40, halo: 12, head: 12, flicker: 0.1, fire: true },
  lamp_arc: { color: 0xffd890, pool: 52, halo: 16, head: 11, flicker: 0.05, fire: false },
  lamp_small: { color: 0xffd890, pool: 36, halo: 12, head: 5, flicker: 0.05, fire: false },
  // 천막 안의 등(2026-12-28): 장대에 매단 것, 받침에 올린 것, 바닥에 놓은 것
  tent_hung: { color: 0xffa552, pool: 74, halo: 26, head: 80, flicker: 0.07, fire: false, soft: 0.5 },
  tent_stand: { color: 0xffa552, pool: 52, halo: 18, head: 27, flicker: 0.07, fire: false, soft: 0.5 },
  tent_low: { color: 0xffa552, pool: 42, halo: 15, head: 9, flicker: 0.07, fire: false, soft: 0.5 },
  lamp_simple: { color: 0xffd890, pool: 36, halo: 12, head: 8, flicker: 0.05, fire: false },
  heater_round: { color: 0xff8a3a, pool: 48, halo: 14, head: 18, flicker: 0.15, fire: true },
  heater_rect: { color: 0xff8a3a, pool: 48, halo: 14, head: 14, flicker: 0.1, fire: true },
  // 맵에 고정된 소품(작업장·농장 등 기둥, 벌목장 모닥불)
  lantern: { color: 0xffa34f, pool: 72, halo: 24, head: 37, flicker: 0.08, fire: false },
  campfire: { color: 0xff8a3a, pool: 84, halo: 28, head: 16, flicker: 0.2, fire: true },
  // 시작마을 동굴 횃불(2026-11-17): 색과 크기는 등 기둥과 같고, 빛무리를 불꽃 가운데(땅에서 21px)에 두고 불처럼 깜빡인다(에이전트가 정함).
  torch: { color: 0xffc070, pool: 72, halo: 24, head: 21, flicker: 0.15, fire: true },
  // 시작마을 2×2칸 캠프파이어와 산길 아치 랜턴(2026-11-28, 디자인 세션 14 campfire.json, 불은 2판 v2.light 깜빡임 0.22). 캠프파이어 맵 빛은 그 맵에서만 따로 만든다(campfire.ts CAMP_LIGHTS).
  campfire2: { color: 0xff8a3a, pool: 104, halo: 34, head: 18, flicker: 0.22, fire: true },
  arch_lantern: { color: 0xffd890, pool: 40, halo: 14, head: 35, flicker: 0.08, fire: false },
  // 시작마을 상점 새 입구 양옆 벽등 둘(2026-11-28 안 A, shop-fix.json lamps 높이 15px). 모양은 작은 등(lamp_small)에 높이만 15(제가 정한 것).
  shop_lamp: { color: 0xffa853, pool: 36, halo: 12, head: 15, flicker: 0.05, fire: false },
  // 언덕 맵 다시 디자인(2026-12-23): 붉은 협곡의 나무 기둥 등, 하늘 폭포의 수정 등. 높이는 그림에서 잰 값, 색과 크기는 에이전트가 정함.
  canyon_lantern: { color: 0xffc070, pool: 60, halo: 20, head: 26, flicker: 0.08, fire: false },
  crystal_lamp: { color: 0xa8ecff, pool: 60, halo: 22, head: 44, flicker: 0.04, fire: false },
  // 다시 디자인 첫 묶음(2026-12-23): 옛 신전 터의 돌 화로, 난파선 해변의 유목 등과 신호 불, 온천 계곡의 종이 등, 하늘 섬의 별 등
  // 시작마을 원정대 야영지(2026-12-28, tripCamp.ts): 돌문 앞 화로, 솥 건 모닥불, 천막 안 등, 등줄의 작은 등
  camp_brazier: { color: 0xff9a4a, pool: 70, halo: 24, head: 29, flicker: 0.18, fire: true, soft: 0.5, holeSize: 4 },
  camp_pit: { color: 0xff8a3a, pool: 88, halo: 28, head: 12, flicker: 0.2, fire: true, soft: 0.55, holeSize: 5 },
  camp_tent: { color: 0xffc070, pool: 58, halo: 26, head: 46, flicker: 0.06, fire: false, soft: 0.5, holeSize: 3 },
  camp_string: { color: 0xffd08a, pool: 30, halo: 13, head: -14, flicker: 0.05, fire: false, soft: 0, hole: false },
  camp_silver: { color: 0xc2eafa, pool: 34, halo: 19, head: 0, flicker: 0.03, fire: false, soft: 0, hole: false },
  temple_brazier: { color: 0xff9a4a, pool: 60, halo: 20, head: 34, flicker: 0.18, fire: true },
  drift_lantern: { color: 0xffc070, pool: 60, halo: 18, head: 35, flicker: 0.08, fire: false },
  // 수정 골짜기(2026-12-24): 수정이 은은하게 낸 빛. 깜빡임이 거의 없다.
  gem_great: { color: 0xb070ff, pool: 150, halo: 62, head: 96, flicker: 0.04, fire: false },
  gem_tall: { color: 0xb070ff, pool: 104, halo: 40, head: 70, flicker: 0.04, fire: false },
  gem_low: { color: 0xc48aff, pool: 78, halo: 28, head: 34, flicker: 0.04, fire: false },
  gem_lamp: { color: 0xd0a4ff, pool: 66, halo: 20, head: 54, flicker: 0.05, fire: false },
  // 고성 언덕(2026-12-24): 봉화 화로와 성벽 횃불
  watch_fire: { color: 0xff8a3a, pool: 120, halo: 40, head: 104, flicker: 0.22, fire: true },
  keep_torch: { color: 0xffa04a, pool: 74, halo: 22, head: 60, flicker: 0.17, fire: true },
  beacon_fire: { color: 0xff8a3a, pool: 104, halo: 34, head: 92, flicker: 0.22, fire: true },
  paper_lantern: { color: 0xffd08a, pool: 60, halo: 20, head: 34, flicker: 0.05, fire: false },
  // 주택가 전망 쉼터(2026-12-25): 등이 모여 선 자리라 종이 등보다 빛을 작고 옅게 한다
  homes_lantern: { color: 0xd9a868, pool: 34, halo: 14, head: 34, flicker: 0.05, fire: false, holeSize: 2 },
  homes_lamp: { color: 0xffc070, pool: 48, halo: 20, head: 37, flicker: 0.08, fire: false, holeSize: 3 },
  // 어두운 꽃밭(2026-12-27): 돌 등과 낮은 빛기둥
  night_lantern: { color: 0xffc886, pool: 64, halo: 20, head: 36, flicker: 0.06, fire: false },
  night_stub: { color: 0xa8c8ff, pool: 46, halo: 18, head: 18, flicker: 0.03, fire: false },
  // 먹구름 바다 위의 정원: 등불 기둥, 돌기둥 위의 등, 정자 앞기둥에 매단 등
  garden_lamp: { color: 0xffc07a, pool: 66, halo: 22, head: 43, flicker: 0.06, fire: false, soft: 0.6 },
  garden_post: { color: 0xffc07a, pool: 60, halo: 22, head: 33, flicker: 0.06, fire: false, soft: 0.6 },
  garden_hook: { color: 0xffb46a, pool: 60, halo: 22, head: 50, flicker: 0.07, fire: false, soft: 0.35 },
  // 검은 돌판 위의 기름등(2026-12-28): 기둥에 걸린 등, 돌기둥 위의 등, 바닥에 박힌 별. 높이는 그림에서 잰 값이다.
  slate_lamp: { color: 0xffb870, pool: 58, halo: 18, head: 26, flicker: 0.06, fire: false, soft: 0.7 },
  slate_star: { color: 0xbcd2ff, pool: 78, halo: 26, head: 9, flicker: 0.03, fire: false, soft: 0.6 },
  slate_post: { color: 0xffb870, pool: 54, halo: 18, head: 17, flicker: 0.06, fire: false, soft: 0.7 },
  // 물속의 옥빛 등과 말미잘, 조개등(2026-12-28)
  jade_post: { color: 0x5fe0b0, pool: 58, halo: 20, head: 30, flicker: 0.04, fire: false, soft: 0.6 },
  jade_lamp: { color: 0x5fe0b0, pool: 60, halo: 20, head: 34, flicker: 0.04, fire: false, soft: 0.6 },
  jade_bloom: { color: 0x5fe0b0, pool: 40, halo: 16, head: 9, flicker: 0.05, fire: false, soft: 0.5 },
  shell_lamp: { color: 0xffb870, pool: 48, halo: 18, head: 11, flicker: 0.05, fire: false, soft: 0.6 },
  /** 밝은 돌바닥 위의 모닥불(HillMap.pale): 줄눈이 보이게 웅덩이가 옅고 더 붉다 */
  campfire_pale: { color: 0xff6a1c, pool: 92, halo: 26, head: 16, flicker: 0.2, fire: true, soft: 0.42 },
  // 늪 맵(2026-12-27): 낡은 기둥에 매단 등, 배 밑 쉼터의 불빛
  marsh_lantern: { color: 0xffb860, pool: 78, halo: 24, head: 14, flicker: 0.08, fire: false },
  // 숲의 쉼터(2026-12-27): 속 빈 둥치 안에 매단 등
  forest_den: { color: 0xffb060, pool: 62, halo: 26, head: 20, flicker: 0.06, fire: false },
  // 숲 맵(2026-12-27): 무릎 높이의 푸른 빛버섯
  forest_cap: { color: 0x5fb8ff, pool: 58, halo: 22, head: 12, flicker: 0.03, fire: false },
  // 벼랑 맵(2026-12-27): 쇠기둥에 매단 등과 창살 등, 망루 방과 돌집의 창
  // 옛 성의 흰 촛불: 은촛대, 낮은 받침
  castle_stand: { color: 0xffc168, pool: 54, halo: 15, head: 38, flicker: 0.07, fire: false, soft: 0.5, day: 0.7 },
  castle_dais: { color: 0xffc168, pool: 48, halo: 15, head: 52, flicker: 0.07, fire: false, soft: 0.4, day: 0.7 },
  castle_candles: { color: 0xffc168, pool: 40, halo: 11, head: 24, flicker: 0.07, fire: false, soft: 0.4, day: 0.7 },
  cave_lamp: { color: 0xffa84c, pool: 62, halo: 20, head: 6, flicker: 0.14, fire: false, day: 0.6 },
  cave_flame: { color: 0xffa84c, pool: 74, halo: 22, head: 12, flicker: 0.14, fire: false, day: 0.6 },
  cave_open: { color: 0xffa84c, pool: 84, halo: 24, head: 23, flicker: 0.14, fire: false, day: 0.7 },
  cave_post: { color: 0xffa84c, pool: 66, halo: 21, head: 25, flicker: 0.14, fire: false, day: 0.6 },
  // 잿빛 도시(2026-12-28): 돌화로와 붉은 종이등의 진홍빛. 높이는 그림에서 잰 값이다.
  crimson_bowl: { color: 0xf02a22, pool: 78, halo: 24, head: 24, flicker: 0.2, fire: true, day: 0.45, soft: 0.8 },
  crimson_low: { color: 0xf02a22, pool: 60, halo: 18, head: 11, flicker: 0.2, fire: true, day: 0.45, soft: 0.8 },
  crimson_lantern: { color: 0xf03228, pool: 54, halo: 17, head: 30, flicker: 0.06, fire: false, day: 0.6, soft: 0.7 },
  crimson_box: { color: 0xf03228, pool: 44, halo: 14, head: 9, flicker: 0.06, fire: false, day: 0.6, soft: 0.7 },
  crimson_great: { color: 0xf02a22, pool: 130, halo: 46, head: 46, flicker: 0.2, fire: true, day: 0.45, soft: 0.7 },
  hearth_box: { color: 0xffa050, pool: 52, halo: 15, head: 9, flicker: 0.06, fire: false, day: 0.6, soft: 0.7 },
  hearth_bed: { color: 0xffb060, pool: 62, halo: 26, head: 24, flicker: 0.06, fire: false, day: 0.6, soft: 0.7 },
  glass_flower: { color: 0x8a5a34, pool: 60, halo: 22, head: 52, flicker: 0.04, fire: false, day: 0.6, soft: 0.5 },
  hearth_post: { color: 0xffa050, pool: 64, halo: 18, head: 38, flicker: 0.06, fire: false, day: 0.6, soft: 0.7 },
  // 얼음 굴(2026-12-28): 낡은 놋쇠 등과 돌화로의 묵은 금빛. 높이는 그림에서 잰 값이다.
  brass_bowl: { color: 0xffa850, pool: 70, halo: 22, head: 17, flicker: 0.16, fire: true, day: 0.5, soft: 0.7 },
  brass_low: { color: 0xffb860, pool: 46, halo: 14, head: 6, flicker: 0.08, fire: false, day: 0.6, soft: 0.7 },
  brass_post: { color: 0xffb860, pool: 58, halo: 18, head: 30, flicker: 0.06, fire: false, day: 0.6, soft: 0.7 },
  stone_hearth: { color: 0xff8a3a, pool: 92, halo: 30, head: 13, flicker: 0.2, fire: true, day: 0.6, soft: 0.8 },
  cliff_lamp: { color: 0xffb45c, pool: 70, halo: 22, head: 26, flicker: 0.08, fire: false, day: 0.42 },
  cliff_window: { color: 0xffb45c, pool: 64, halo: 26, head: 24, flicker: 0.05, fire: false, day: 0.42 },
  statue_lantern: { color: 0xffb860, pool: 60, halo: 18, head: 90, flicker: 0.08, fire: false },
  star_lamp: { color: 0xffe9a0, pool: 56, halo: 20, head: 54, flicker: 0.04, fire: false },
  // 다시 디자인 둘째 묶음(2026-12-23): 산호 석호의 대나무 횃불, 모래 사막의 놋쇠 등, 대나무 산골의 대나무 등
  tiki_torch: { color: 0xffa04a, pool: 60, halo: 18, head: 56, flicker: 0.18, fire: true },
  brass_lantern: { color: 0xffc46a, pool: 60, halo: 18, head: 34, flicker: 0.08, fire: false },
  bamboo_lamp: { color: 0xffd890, pool: 60, halo: 18, head: 28, flicker: 0.05, fire: false },
  // 물 위 오두막과 짚 매점 안에서 새는 불빛, 초가 창호 문에 비친 불빛
  hut_window: { color: 0xffc070, pool: 72, halo: 24, head: 44, flicker: 0.04, fire: false },
  paper_door: { color: 0xffd890, pool: 72, halo: 26, head: 26, flicker: 0.03, fire: false },
  // 다시 디자인 셋째 묶음(2026-12-23): 화산 기슭의 숯나무 등과 용암 굴뚝, 바람의 섬의 굽은 나무 등, 등대 곶의 가로등
  ember_lantern: { color: 0xffb45a, pool: 60, halo: 18, head: 34, flicker: 0.08, fire: false },
  hornito_glow: { color: 0xff6a2a, pool: 64, halo: 20, head: 50, flicker: 0.18, fire: true },
  breeze_lantern: { color: 0xffe2a0, pool: 60, halo: 20, head: 33, flicker: 0.05, fire: false },
  // 안개 봉우리의 돌등: 봉우리가 좁아 빛 웅덩이를 작게 잡는다
  mist_lantern: { color: 0xffe2a0, pool: 44, halo: 18, head: 36, flicker: 0.05, fire: false },
  harbor_lamp: { color: 0xffd080, pool: 64, halo: 20, head: 44, flicker: 0.05, fire: false },
  // 등대의 등불(그림 꼭대기 유리 방)과 항구 집들의 창
  lighthouse_lamp: { color: 0xffe9a0, pool: 150, halo: 64, head: 212, flicker: 0.03, fire: false },
  cottage_window: { color: 0xffc46a, pool: 60, halo: 18, head: 18, flicker: 0.03, fire: false },
  // 호수 공원(2026-12-25): 옛 가로등, 물에 뜬 등, 문기둥 위의 등. 높이는 그림에서 잰 값
  lake_lamp: { color: 0xffd890, pool: 56, halo: 18, head: 50, flicker: 0.04, fire: false },
  river_light: { color: 0xffe2a0, pool: 84, halo: 30, head: 52, flicker: 0.03, fire: false },
  // 놀이동산(2026-12-25): 밤이 어두워야 놀이 기구의 전구가 살아서 등은 작고 구멍도 작다
  fair_light: { color: 0xffd08a, pool: 44, halo: 18, head: 68, flicker: 0.03, fire: false, holeSize: 2 },
  fair_ride: { color: 0xffd9a0, pool: 120, halo: 44, head: 46, flicker: 0.02, fire: false, holeSize: 6 },
  fair_wheel: { color: 0xffe2b0, pool: 96, halo: 22, head: 100, flicker: 0.02, fire: false, holeSize: 5 },
  // 번화가(2026-12-30): 등이 많아 웅덩이와 구멍이 작다. 높이는 그림에서 잰 값
  down_lamp: { color: 0xffd890, pool: 60, halo: 36, head: 66, flicker: 0.02, fire: false, soft: 0.6, holeSize: 4 },
  down_vault: { color: 0xffe0a8, pool: 84, halo: 8, head: 90, flicker: 0, fire: false, soft: 0.45, holeSize: 5 },
  down_string: { color: 0xff6a44, pool: 40, halo: 40, head: 34, flicker: 0.04, fire: false, soft: 0.5, holeSize: 4 },
  down_puddle: { color: 0xff8a5a, pool: 44, halo: 20, head: 0, flicker: 0.08, fire: false, soft: 0.8, holeSize: 3 },
  down_red: { color: 0xff5a3c, pool: 50, halo: 28, head: 44, flicker: 0.05, fire: false, soft: 0.7, holeSize: 3 },
  // 문화 거리(2026-12-25): 건물 정면과 조각상을 아래에서 비추는 바닥 등. 바닥 웅덩이는 옅고 빛무리가 벽 높이에 뜬다(색, 크기는 제가 정한 것)
  arts_uplight: { color: 0xffe2a8, pool: 34, halo: 30, head: 30, flicker: 0.02, fire: false, soft: 0.5, holeSize: 3 },
  lake_float: { color: 0xffc870, pool: 46, halo: 14, head: 8, flicker: 0.1, fire: false },
  lake_gate: { color: 0xffe2a0, pool: 60, halo: 18, head: 45, flicker: 0.03, fire: false },
  // 다시 디자인 넷째 묶음(2026-12-23): 빙하 골짜기의 얼음 등과 난로와 이글루, 소금 평원의 소금 등과 소금 탑, 버섯 숲의 종 등과 빛나는 버섯
  ice_lamp: { color: 0xffe0b0, pool: 56, halo: 18, head: 16, flicker: 0.06, fire: false },
  camp_stove: { color: 0xff8a3a, pool: 44, halo: 14, head: 8, flicker: 0.18, fire: true },
  igloo_door: { color: 0xffc070, pool: 56, halo: 20, head: 14, flicker: 0.04, fire: false },
  salt_lamp: { color: 0xffa860, pool: 56, halo: 18, head: 25, flicker: 0.04, fire: false },
  salt_tower: { color: 0xffb070, pool: 110, halo: 44, head: 140, flicker: 0.03, fire: false },
  bell_lamp: { color: 0xffe08a, pool: 60, halo: 20, head: 42, flicker: 0.05, fire: false },
  glow_cap: { color: 0x62ece0, pool: 40, halo: 14, head: 14, flicker: 0.05, fire: false },
  glow_cap_tall: { color: 0x62ece0, pool: 96, halo: 38, head: 80, flicker: 0.04, fire: false },
  mushroom_window: { color: 0xffd070, pool: 60, halo: 20, head: 32, flicker: 0.03, fire: false },
  // 세계수 언덕(2026-12-24): 금빛 열매 등, 열매가 달린 큰 가지, 수액, 뿌리 집의 창
  fruit_lamp: { color: 0xffd070, pool: 48, halo: 16, head: 34, flicker: 0.04, fire: false },
  fruit_bough: { color: 0xffcc66, pool: 60, halo: 26, head: 56, flicker: 0.04, fire: false },
  sap_glow: { color: 0xffb648, pool: 34, halo: 14, head: 10, flicker: 0.03, fire: false },
  root_window: { color: 0xffd890, pool: 34, halo: 14, head: 22, flicker: 0.05, fire: false },
  // 농장 다시 디자인(2026-12-24): 길가의 등, 온실과 바깥 건물의 창, 울타리 기둥의 작은 등. 높이는 그림에서 잰 값, 색과 크기는 에이전트가 정함.
  farm_lamp: { color: 0xffc878, pool: 64, halo: 20, head: 44, flicker: 0.06, fire: false },
  // 목장(2026-12-29): 기둥 등과 나무 문에 건 등
  ranch_post: { color: 0xffc878, pool: 60, halo: 18, head: 68, flicker: 0.06, fire: false },
  ranch_gate: { color: 0xffc878, pool: 56, halo: 18, head: 48, flicker: 0.06, fire: false },
  farm_window: { color: 0xffc46a, pool: 56, halo: 18, head: 18, flicker: 0.03, fire: false },
  farm_post: { color: 0xffd08a, pool: 34, halo: 11, head: 24, flicker: 0.07, fire: false },
  // 전망 탑 산(2026-12-25): 탑 꼭대기 등불(맵에서 가장 밝은 한 점)과 전망층 창, 탑과 승강장의 문, 길가의 등
  // 큰 강변(2026-12-30): 전등 줄 밑, 다리 상판, 등대 꼭대기, 천막 안
  river_string: { color: 0xffcf86, pool: 58, halo: 8, head: 40, flicker: 0.03, fire: false, soft: 0.62, holeSize: 4 },
  river_deck: { color: 0xffcb84, pool: 66, halo: 8, head: 0, flicker: 0.02, fire: false, soft: 0.42, holeSize: 5 },
  river_door: { color: 0xffc46a, pool: 88, halo: 10, head: 40, flicker: 0.03, fire: false, soft: 0.85, holeSize: 6 },
  river_beacon: { color: 0xffedb0, pool: 150, halo: 58, head: 172, flicker: 0.03, fire: false, soft: 0, hole: false },
  river_tent: { color: 0xffc070, pool: 40, halo: 20, head: 20, flicker: 0.06, fire: false, soft: 0.5, holeSize: 3 },
  tower_beacon: { color: 0xffedb0, pool: 190, halo: 84, head: 236, flicker: 0.03, fire: false, soft: 0, hole: false },
  tower_deck: { color: 0xffd27a, pool: 120, halo: 50, head: 196, flicker: 0.03, fire: false, soft: 0, hole: false },
  tower_door: { color: 0xffc46a, pool: 56, halo: 20, head: 22, flicker: 0.03, fire: false, soft: 0.45 },
  // 맵 밖 먼 마을의 불빛 한 점(작고 낮다)
  far_town: { color: 0xffc870, pool: 34, halo: 7, head: 14, flicker: 0.08, fire: false, soft: 0, hole: false },
  park_lamp: { color: 0xffd080, pool: 60, halo: 20, head: 54, flicker: 0.05, fire: false, soft: 0.5 },
} satisfies Record<string, GlowLook>;
export type GlowLookId = keyof typeof GLOW_LOOKS;

/** 빛을 내는 블록·가구 id → 빛 모양. TV와 꺼진 난로는 뺐다(lantern-glow.md 7-1). */
export const LIGHT_BLOCKS: Readonly<Record<string, GlowLookId>> = {
  lamp: 'lamp',
  hd_lantern: 'canyon_lantern',
  hd_crystal_lamp: 'crystal_lamp',
  hd_stone_brazier: 'temple_brazier',
  hd_drift_lantern: 'drift_lantern',
  hd_paper_lantern: 'paper_lantern',
  hd_star_lamp: 'star_lamp',
  hd_tiki_torch: 'tiki_torch',
  hd_brass_lantern: 'brass_lantern',
  hd_bamboo_lamp: 'bamboo_lamp',
  hd_lava_lantern: 'ember_lantern',
  hd_breeze_lantern: 'breeze_lantern',
  hd_harbor_lamp: 'harbor_lamp',
  hd_ice_lantern: 'ice_lamp',
  hd_camp_stove: 'camp_stove',
  hd_salt_lamp: 'salt_lamp',
  hd_bellflower_lamp: 'bell_lamp',
  hd_glow_mushrooms: 'glow_cap',
  hd_glow_jar: 'glow_cap',
  // 새 언덕 맵 세 곳(2026-12-24, src/hillDecorB.ts)
  hd_fruit_lamp: 'fruit_lamp',
  hd_castle_torch: 'keep_torch',
  hd_violet_lamp: 'gem_lamp',
  jack_lantern: 'jack_lantern',
  fireplace: 'fireplace',
  lava: 'lava',
  f_lamp_arc_1: 'lamp_arc',
  f_lamp_arc_2: 'lamp_arc',
  f_lamp_arc_3: 'lamp_arc',
  f_lamp_arc_4: 'lamp_arc',
  f_lamp_small: 'lamp_small',
  f_lamp_simple_1: 'lamp_simple',
  f_lamp_simple_2: 'lamp_simple',
  f_heater_round_on_1: 'heater_round',
  f_heater_round_on_2: 'heater_round',
  f_heater_round_on_3: 'heater_round',
  f_heater_round_on_4: 'heater_round',
  f_heater_rect_on_1: 'heater_rect',
  f_heater_rect_on_2: 'heater_rect',
  f_heater_rect_on_3: 'heater_rect',
  f_heater_rect_on_4: 'heater_rect',
  // 2026-11-16 사용자 "가로등을 플레이어도 설치": 작업장·농장 등 기둥과 같은 그림과 빛
  street_lamp: 'lantern',
  hd2_mist_lantern: 'mist_lantern',
  hd2_bone_lamp: 'brass_lantern',
};

export interface FixedLight {
  look: GlowLookId;
  /** 그림이 덮는 땅 안의 빛 자리(칸 좌표, 그림 왼쪽 위 칸에서) */
  gx: number;
  gy: number;
}

/**
 * 거리 시안의 건물 창 불빛. 그림 이름은 보는 방향마다 다르고(-x, -back, -x-back) 빛은 그때 보이는 벽에 둔다.
 * w, d는 건물이 덮는 칸, at은 문이 있는 벽을 따라 놓는 자리(0~1)들이다.
 * 시작마을과 같은 그림(houses/*, villa/house)은 'hill:'을 붙인 이름으로 적어 언덕 방식 맵에서만 켠다(hillLightName).
 */
function cityLights(): Record<string, FixedLight[]> {
  const out: Record<string, FixedLight[]> = {};
  const add = (name: string, w: number, d: number, at: readonly number[], look: GlowLookId = 'cottage_window') => {
    out[name] = at.map((t) => ({ look, gx: t * w, gy: d - 0.1 }));
    out[`${name}-x`] = at.map((t) => ({ look, gx: d - 0.1, gy: t * w }));
    out[`${name}-back`] = at.map((t) => ({ look, gx: t * w, gy: 0.1 }));
    out[`${name}-x-back`] = at.map((t) => ({ look, gx: 0.1, gy: t * w }));
  };
  for (const tone of ['a-red', 'a-blue', 'b-mint', 'b-pink', 'c-yellow', 'd-teal', 'e-coral', 'f-lilac']) add(`hill:houses/${tone}`, 3, 3, [0.5]);
  for (const name of ['land/ct-home', 'city/hm-a-warm', 'city/hm-b-warm', 'city/hm-d-brick']) add(name, 3, 3, [0.5]);
  add('ranch/place/barn', 7, 5, [0.12, 0.85]);
  add('land/ct-shop', 5, 4, [0.3, 0.7]);
  add('hill:villa/house', 8, 6, [0.25, 0.75]);
  // 전망 탑 산: 승강장 둘의 문과 창, 탑의 문(꼭대기 등불은 아래 towerLights)
  add('city/tw-station', 4, 5, [0.5], 'tower_door');
  add('city/tw-upper', 4, 5, [0.5], 'tower_door');
  add('city/tw-tower', 4, 4, [0.4], 'tower_door');
  for (const view of ['', '-x', '-back', '-x-back']) out[`city/tw-tower${view}`].push({ look: 'tower_beacon', gx: 2, gy: 2 }, { look: 'tower_deck', gx: 2, gy: 2 });
  // 번화가: 쇼윈도와 문 등
  add('city/dn-clock', 5, 5, [0.2, 0.5, 0.8]);
  add('city/dt-depart', 16, 13, [0.1, 0.5, 0.9]);
  add('city/dt-clock', 6, 6, [0.2, 0.8]);
  add('city/dt-record', 5, 4, [0.3, 0.75]);
  for (const row of ['a', 'b', 'c']) add(`city/dt-row-${row}`, 5, 5, [0.25, 0.75]);
  for (const [house, w, d] of [['a', 5, 5], ['b', 5, 4], ['c', 4, 5]] as const) add(`city/dt-alley-${house}`, w, d, [0.5]);
  add('city/dt-exchange', 11, 8, [0.12, 0.5, 0.88]);
  add('city/dt-casino', 8, 9, [0.2, 0.75]);
  add('city/dt-cafe', 6, 6, [0.2, 0.8]);
  add('city/dt-stage', 10, 6, [0.15, 0.5, 0.85], 'paper_lantern');
  for (const cart of ['stall-a', 'stall-b', 'stall-c', 'noodle']) add(`city/dt-${cart}`, 2, 1, [0.5], 'homes_lantern');
  add('city/dn-arcade', 5, 4, [0.25, 0.75]);
  add('city/dn-wear', 5, 4, [0.25, 0.75]);
  add('city/dn-photo', 4, 4, [0.3, 0.7]);
  add('city/dn-casino', 4, 4, [0.35], 'keep_torch');
  add('city/dn-block-a', 4, 4, [0.3, 0.7]);
  add('city/dn-block-b', 3, 3, [0.5]);
  add('city/dn-block-c', 5, 4, [0.5]);
  add('city/dn-block-d', 3, 3, [0.5]);
  // 광장 줄전구: 기둥과 나무마다 작고 따뜻한 빛
  for (const name of ['city/dn-bulbpost', 'city/dn-bulbtree', 'city/dn-flagpost']) add(name, 1, 1, [0.5], 'homes_lantern');
  add('city/pk-boathouse', 5, 4, [0.15, 0.6]);
  add('city/pk-kiosk', 4, 3, [0.25, 0.7]);
  add('city/pk-stage', 5, 3, [0.15, 0.85], 'paper_lantern');
  // 학교: 밤에는 본관 창 몇 칸과 정문 앞 가게의 창만 켠다(체육관, 온실은 꺼 둔다)
  add('city/sc-main', 16, 5, [0.16, 0.47, 0.84]);
  add('city/sg-main', 31, 5, [0.06, 0.22, 0.5, 0.72, 0.94]);
  add('city/sg-library', 11, 5, [0.14, 0.86]);
  add('city/sg-science', 6, 6, [0.5]);
  add('city/sg-canteen', 6, 4, [0.5]);
  add('city/sg-kiosk', 4, 3, [0.25, 0.7]);
  add('city/sg-pool', 8, 7, [0.5]);
  add('city/sc-snack', 5, 4, [0.3, 0.75]);
  add('city/sc-shop', 4, 3, [0.7]);
  // 골목길과 빌라촌: 가게와 담장 집의 창, 빌라의 창 몇 칸
  add('city/ln-books', 4, 3, [0.3, 0.75]);
  add('city/ln-wash', 4, 3, [0.35, 0.75]);
  add('city/ln-house-a', 4, 3, [0.5]);
  add('city/ln-house-b', 3, 3, [0.5]);
  add('city/ln-villa-a', 6, 4, [0.2, 0.5, 0.8]);
  add('city/ln-villa-b', 6, 4, [0.3, 0.7]);
  add('city/ln-villa-c', 5, 4, [0.5]);
  // 강변: 카페와 매표소의 창
  add('city/rv-cafe', 5, 4, [0.2, 0.5, 0.8]);
  add('city/rg-cafe', 8, 5, [0.2, 0.5, 0.8]);
  add('city/rg-boathouse', 8, 6, [0.28, 0.76]);
  out['city/rg-boathouse'].push({ look: 'cottage_window', gx: 7.9, gy: 3.5 });
  out['city/rg-boathouse-x'].push({ look: 'cottage_window', gx: 3.5, gy: 7.9 });
  add('city/rg-mill', 5, 5, [0.5]);
  add('city/rg-tower', 2, 2, [0.5]);
  add('city/rg-light', 4, 4, [0.5]);
  for (const view of ['', '-x', '-back', '-x-back']) out[`city/rg-light${view}`].push({ look: 'river_beacon', gx: 2, gy: 2 });
  for (const shop of ['shop-a', 'shop-b', 'shop-c', 'bikeshop']) add(`city/rg-${shop}`, 5, 4, [0.5]);
  add('city/rg-tent-a', 3, 3, [0.5], 'river_tent');
  add('city/rg-tent-b', 3, 2, [0.5], 'river_tent');
  add('city/rv-ticket', 4, 3, [0.3, 0.7]);
  // 시장 골목: 가게 셋의 창과 포장마차의 알전구
  add('city/mk-noodle', 5, 4, [0.3, 0.7]);
  add('city/mk-pantry', 4, 3, [0.45]);
  add('city/mk-pottery', 5, 4, [0.45]);
  add('city/mk-pojang', 2, 1, [0.5], 'paper_lantern');
  // 광장: 큰 건물과 작은 대합실의 창
  add('city/gt-station', 10, 5, [0.45, 0.8]);
  add('city/gt-depot', 6, 4, [0.5]);
  // 놀이동산(2026-12-25)
  add('city/fr-ticket', 4, 3, [0.25, 0.6]);
  add('city/bf-castle', 16, 14, [0.15, 0.5, 0.85]);
  add('city/bf-gate-tower', 3, 3, [0.5], 'paper_lantern');
  add('city/bf-station', 6, 4, [0.2, 0.8]);
  add('city/bf-bumper', 12, 10, [0.25, 0.75]);
  for (const shop of ['gift', 'sweets', 'toy', 'cafe']) add(`city/bf-shop-${shop}`, 6, 5, [0.2, 0.8]);
  add('city/fr-snack', 5, 4, [0.3, 0.7]);
  // 문화 거리(2026-12-25): 도서관과 미술관의 창, 극장 차양의 알전구
  add('city/ar-library', 11, 5, [0.14, 0.86]);
  add('city/ar-gallery', 7, 5, [0.5]);
  add('city/ar-theater', 6, 5, [0.4, 0.95], 'paper_lantern');
  return out;
}

/** 언덕 방식 맵의 건물 그림 이름 → 빛 자리표의 이름 */
export const hillLightName = (sprite: string, pale = false) => (pale && sprite === 'work-campfire' ? 'work-campfire:pale' : /^(houses\/|villa\/house)/.test(sprite) ? `hill:${sprite}` : sprite);

/** 맵 소품·건물 그림 → 빛 자리들. 높이는 모양의 head다. 그림 하나에 빛이 여럿일 수 있다(동굴 횃불 둘). */
export const FIXED_LIGHTS: Readonly<Record<string, readonly FixedLight[]>> = {
  'work-lantern': [{ look: 'lantern', gx: 0.78, gy: 0.51 }],
  // 길 끝 표지(2026-12-26, waySigns.ts)
  'town/way-town': [{ look: 'homes_lamp', gx: 0.78, gy: 0.4 }],
  'town/way-homes': [{ look: 'lantern', gx: 0.5, gy: 0.5 }],
  'town/way-adv': [{ look: 'crystal_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/ms-lamp-a': [{ look: 'marsh_lantern', gx: 0.875, gy: 0.125 }],
  'ruin/ms-lamp-b': [{ look: 'marsh_lantern', gx: 0.875, gy: 0.125 }],
  // 등불을 든 석상: 네 방향 모두 같은 그림이라 등불도 늘 왼쪽이다
  'land/ms-statue': [{ look: 'statue_lantern', gx: 0.15, gy: 1.85 }],
  'ruin/kc-stand': [{ look: 'castle_stand', gx: 0.5, gy: 0.5 }],
  'ruin/kc-table': [{ look: 'castle_candles', gx: 0.42, gy: 0.5 }],
  // 큰 가구 위의 촛불: 자리는 hallGlows(game/castleAir.ts)가 준다
  'glow/castle-table': [{ look: 'castle_candles', gx: 0.5, gy: 0.5 }],
  'glow/castle-dais': [{ look: 'castle_dais', gx: 0.5, gy: 0.5 }],
  'ruin/kc-pedestal': [{ look: 'castle_candles', gx: 0.5, gy: 0.5 }],
  'ruin/cv-lamp': [{ look: 'cave_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/cv-post-lamp': [{ look: 'cave_post', gx: 0.5, gy: 0.5 }],
  'ruin/cv-burning': [{ look: 'cave_flame', gx: 0.5, gy: 0.5 }],
  // 덮인 채 놓이고(hillMaps.ts lampShut), 뚜껑을 열면 켜진다
  'ruin/cv-covered': [{ look: 'cave_open', gx: 0.5, gy: 0.5 }],
  'ruin/hl-bowl': [{ look: 'crimson_bowl', gx: 0.5, gy: 0.5 }],
  'ruin/hl-basket': [{ look: 'crimson_low', gx: 0.5, gy: 0.5 }],
  'ruin/hl-lantern': [{ look: 'crimson_lantern', gx: 0.8, gy: 0.2 }],
  'ruin/hl-lantern2': [{ look: 'crimson_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/hl-boxlamp': [{ look: 'crimson_box', gx: 0.5, gy: 0.5 }],
  'ruin/hl-warmlamp': [{ look: 'hearth_box', gx: 0.5, gy: 0.5 }],
  'land/hl-greatbowl': [{ look: 'crimson_great', gx: 1, gy: 1 }],
  'land/hl-bed': [{ look: 'hearth_bed', gx: 2.5, gy: 1.2 }],
  'ruin/va-lantern': [{ look: 'hearth_box', gx: 0.5, gy: 0.5 }],
  'ruin/va-post-lamp': [{ look: 'hearth_post', gx: 0.8, gy: 0.2 }],
  'glow/mouth': [{ look: 'hearth_bed', gx: 0.5, gy: 0.5 }],
  'glow/pane': [{ look: 'cliff_window', gx: 0.5, gy: 0.5 }],
  'land/va-glassflower': [{ look: 'glass_flower', gx: 1, gy: 1 }],
  'ruin/dr-bowl': [{ look: 'brass_bowl', gx: 0.5, gy: 0.5 }],
  'ruin/dr-candles': [{ look: 'brass_low', gx: 0.5, gy: 0.5 }],
  'ruin/dr-oillamp': [{ look: 'brass_low', gx: 0.5, gy: 0.5 }],
  'ruin/dr-post-lamp': [{ look: 'brass_post', gx: 0.76, gy: 0.24 }],
  'land/dr-hearth': [{ look: 'stone_hearth', gx: 1, gy: 1 }],
  'ruin/cl-lamp-a': [{ look: 'cliff_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/cl-lamp-b': [{ look: 'cliff_lamp', gx: 0.5, gy: 0.5 }],
  'land/cl-watch': [{ look: 'cliff_window', gx: 3, gy: 3 }, { look: 'cliff_window', gx: 4, gy: 1.2 }],
  'land/cl-watch-x': [{ look: 'cliff_window', gx: 3, gy: 3 }, { look: 'cliff_window', gx: 1.2, gy: 4 }],
  'land/cl-house': [{ look: 'cliff_window', gx: 1.3, gy: 4 }],
  'land/cl-house-x': [{ look: 'cliff_window', gx: 4, gy: 1.3 }],
  ...Object.fromEntries([...'abcdef'].map((k) => [`ruin/fo-glow-${k}`, [{ look: 'forest_cap', gx: 0.5, gy: 0.5 }]])),
  'ruin/pr-lamp': [{ look: 'night_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/pr-lamp-b': [{ look: 'night_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/pr-stub': [{ look: 'night_stub', gx: 0.5, gy: 0.5 }],
  'land/fo-camp': [{ look: 'forest_den', gx: 0.3, gy: 1.8 }],
  'ruin/gd-lamp': [{ look: 'garden_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/gd-post-lamp': [{ look: 'garden_post', gx: 0.5, gy: 0.5 }],
  'land/gd-pavilion': [{ look: 'garden_hook', gx: 0.1, gy: 1.9 }, { look: 'garden_hook', gx: 5, gy: 2 }],
  'land/gd-pavilion-x': [{ look: 'garden_hook', gx: 1.9, gy: 0.1 }, { look: 'garden_hook', gx: 2, gy: 5 }],
  'ruin/ab-post-lamp': [{ look: 'jade_post', gx: 0.5, gy: 0.5 }],
  'ruin/ab-lamp': [{ look: 'jade_lamp', gx: 0.6, gy: 0.4 }],
  'ruin/ab-anemone': [{ look: 'jade_bloom', gx: 0.5, gy: 0.5 }],
  'ruin/ab-shell-lamp': [{ look: 'shell_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/st-lamp': [{ look: 'slate_lamp', gx: 0.72, gy: 0.28 }],
  'land/st-fallenstar': [{ look: 'slate_star', gx: 1, gy: 1 }],
  'ruin/st-post-lamp': [{ look: 'slate_post', gx: 0.5, gy: 0.5 }],
  'ruin/tc-brazier': [{ look: 'camp_brazier', gx: 0.5, gy: 0.5 }],
  'land/tc-pit': [{ look: 'camp_pit', gx: 1, gy: 1 }],
  'land/tc-tent': [{ look: 'camp_tent', gx: 2.5, gy: 1.5 }],
  'ruin/tc-lantern': [{ look: 'camp_string', gx: 0.5, gy: 0.5 }],
  'camp-silver': [{ look: 'camp_silver', gx: 0.5, gy: 0.5 }],
  'work-campfire': [{ look: 'campfire', gx: 0.5, gy: 0.5 }],
  'work-campfire:pale': [{ look: 'campfire_pale', gx: 0.5, gy: 0.5 }],
  'ruin/c-lantern': [{ look: 'canyon_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/f-lamp': [{ look: 'crystal_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/o-brazier': [{ look: 'temple_brazier', gx: 0.5, gy: 0.5 }],
  'ruin/k-lantern': [{ look: 'drift_lantern', gx: 0.5, gy: 0.5 }],
  'land/k-beacon': [{ look: 'beacon_fire', gx: 1, gy: 1 }],
  'ruin/h-lantern': [{ look: 'paper_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/y-lamp': [{ look: 'star_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/l-torch': [{ look: 'tiki_torch', gx: 0.5, gy: 0.5 }],
  'ruin/bn-pole-lamp': [{ look: 'tent_hung', gx: 0.5, gy: 0.5 }],
  'ruin/bn-stand-lamp': [{ look: 'tent_stand', gx: 0.5, gy: 0.5 }],
  'ruin/bn-lamp': [{ look: 'tent_low', gx: 0.5, gy: 0.5 }],
  'ruin/d-lamp': [{ look: 'brass_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/b-lamp': [{ look: 'bamboo_lamp', gx: 0.5, gy: 0.5 }],
  'city/tw-lamp': [{ look: 'park_lamp', gx: 0.5, gy: 0.5 }],
  'city/sc-gate': [{ look: 'park_lamp', gx: 0.5, gy: 0.5 }],
  'city/ln-lamp': [{ look: 'park_lamp', gx: 0.5, gy: 0.5 }],
  // 그림 없이 자리만 있는 먼 불빛(hillMaps.ts HillMap.farLights)
  'glow/far': [{ look: 'far_town', gx: 0.5, gy: 0.5 }],
  // 산호 석호의 오두막은 데크 쪽으로 난 문, 매점은 앞 창. 대나무 산골의 초가는 툇마루 쪽 창호 문
  'land/hut-x': [{ look: 'hut_window', gx: 2.4, gy: 1.5 }],
  'land/hut-x-back': [{ look: 'hut_window', gx: 0.6, gy: 1.5 }],
  'land/l-bar': [{ look: 'hut_window', gx: 1.5, gy: 1.6 }],
  'land/b-house': [{ look: 'paper_door', gx: 2.5, gy: 2.9 }],
  'land/b-house-x': [{ look: 'paper_door', gx: 2.9, gy: 2.5 }],
  'ruin/v-lamp': [{ look: 'ember_lantern', gx: 0.5, gy: 0.5 }],
  'land/v-hornito': [{ look: 'hornito_glow', gx: 1, gy: 1 }],
  'ruin/w-lamp': [{ look: 'breeze_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/n-lamp': [{ look: 'harbor_lamp', gx: 0.5, gy: 0.5 }],
  'land/n-light': [{ look: 'lighthouse_lamp', gx: 1.5, gy: 1.5 }],
  'ruin/bv-lamp': [{ look: 'brass_lantern', gx: 0.5, gy: 0.5 }],
  'ruin/mp-lantern': [{ look: 'mist_lantern', gx: 0.5, gy: 0.5 }],
  'land/mp-hut': [{ look: 'hut_window', gx: 2.6, gy: 1.5 }],
  'land/mp-hut-x': [{ look: 'hut_window', gx: 1.5, gy: 2.6 }],
  'land/n-house': [{ look: 'cottage_window', gx: 1.8, gy: 2.9 }],
  'land/n-house-x': [{ look: 'cottage_window', gx: 2.9, gy: 1.8 }],
  'ruin/i-lamp': [{ look: 'ice_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/i-stove': [{ look: 'camp_stove', gx: 0.5, gy: 0.5 }],
  'land/i-igloo': [{ look: 'igloo_door', gx: 1.3, gy: 2.8 }],
  'land/i-igloo-x': [{ look: 'igloo_door', gx: 2.8, gy: 1.3 }],
  'ruin/u-lamp': [{ look: 'salt_lamp', gx: 0.5, gy: 0.5 }],
  // 농장: 길가 등, 호박 등, 온실. 'fm-window'와 'fm-post'는 그림이 아니라 빛만 놓는 자리다(farmLand.ts farmGlows: 바깥 건물의 창, 울타리의 작은 등).
  // 기둥 등은 어느 방향에서나 그림 오른쪽에 달렸다. 나무 문의 등은 뒤쪽 기둥에 달렸다.
  'ranch/place/post': [{ look: 'ranch_post', gx: 1.2, gy: -0.2 }],
  'ranch/place/gate': [{ look: 'ranch_gate', gx: 0.1, gy: 0.9 }],
  'ranch/place/gate-x': [{ look: 'ranch_gate', gx: 0.9, gy: 0.1 }],
  'town/farm-arch': [{ look: 'ranch_gate', gx: 0.1, gy: 0.9 }],
  'town/farm-arch-x': [{ look: 'ranch_gate', gx: 0.9, gy: 0.1 }],
  'town/orchard-arch': [{ look: 'ranch_gate', gx: 0.1, gy: 0.9 }],
  'town/orchard-arch-x': [{ look: 'ranch_gate', gx: 0.9, gy: 0.1 }],
  'ruin/fm-lamp': [{ look: 'farm_lamp', gx: 0.5, gy: 0.5 }],
  'city/pk-lamp': [{ look: 'lake_lamp', gx: 0.5, gy: 0.5 }],
  'city/pk-float': [{ look: 'lake_float', gx: 0.5, gy: 0.5 }],
  // 강변: 등대 모양 등, 물 위의 부표, 강 건너 대관람차, 부두의 타는 문
  'city/rv-lamp': [{ look: 'river_light', gx: 0.5, gy: 0.5 }],
  'city/rv-buoy': [{ look: 'lake_float', gx: 0.5, gy: 0.5 }],
  'city/rv-wheel': [{ look: 'paper_lantern', gx: 1, gy: 0.5 }],
  'city/rv-gate': [{ look: 'homes_lantern', gx: 1, gy: 0.5 }],
  'city/rv-fishboat': [{ look: 'lake_float', gx: 1, gy: 0.5 }],
  'city/rv-ferry': [{ look: 'cottage_window', gx: 2.5, gy: 1 }],
  // 시장 골목: 좌판 사이의 등, 김 나는 솥의 불, 안뜰의 바깥 가마
  'city/mk-lantern': [{ look: 'homes_lantern', gx: 0.5, gy: 0.5 }],
  'city/mk-pot': [{ look: 'camp_stove', gx: 0.5, gy: 0.5 }],
  'city/mk-kilnout': [{ look: 'fireplace', gx: 1, gy: 1.9 }],
  // 광장: 시계탑 발치의 등, 승차장 지붕 밑의 등
  'city/gt-clock': [{ look: 'homes_lantern', gx: 1.5, gy: 2.8 }],
  'city/gt-shelter': [{ look: 'homes_lantern', gx: 1.5, gy: 0.8 }],
  // 놀이동산(2026-12-25): 등 기둥, 놀이 천막, 수레, 승강장
  'city/bf-lamp': [{ look: 'fair_light', gx: 0.5, gy: 0.5 }],
  // 번화가(2026-12-30): 금빛 가로등과 깃발 가로등, 뒷골목의 붉은 등 기둥
  'city/dt-lamp': [{ look: 'down_lamp', gx: 0.5, gy: 0.5 }],
  'city/dt-lamp-flag': [{ look: 'down_lamp', gx: 0.5, gy: 0.5 }],
  'city/dt-redpost': [{ look: 'down_red', gx: 0.5, gy: 0.5 }],
  // 등 기둥 사이의 등 줄과 그 등이 비치는 물웅덩이(game/downTown.ts)
  'dt-string': [{ look: 'down_string', gx: 0.5, gy: 0.5 }],
  'rg-string': [{ look: 'river_string', gx: 0.5, gy: 0.5 }],
  'rg-deck': [{ look: 'river_deck', gx: 1, gy: 0.5 }],
  'rg-door': [{ look: 'river_door', gx: 0.5, gy: 0.5 }],
  'rg-gazebo': [{ look: 'homes_lantern', gx: 1, gy: 1 }],
  'dt-puddle': [{ look: 'down_puddle', gx: 0.5, gy: 0.5 }],
  // 유리 지붕 한 칸마다 그 밑의 바닥을 밝히는 빛
  'city/dt-vault': [{ look: 'down_vault', gx: 2, gy: 3 }],
  'city/dt-vault-x': [{ look: 'down_vault', gx: 3, gy: 2 }],
  'city/fr-lamp': [{ look: 'fair_light', gx: 0.5, gy: 0.5 }],
  'city/fr-stall': [{ look: 'homes_lantern', gx: 1, gy: 1.6 }],
  'city/bf-cart-a': [{ look: 'paper_lantern', gx: 1, gy: 0.5 }],
  'city/bf-cart-b': [{ look: 'paper_lantern', gx: 1, gy: 0.5 }],
  'city/bf-cart-c': [{ look: 'paper_lantern', gx: 1, gy: 0.5 }],
  'city/bf-cart-d': [{ look: 'paper_lantern', gx: 1, gy: 0.5 }],
  'city/fr-cotton': [{ look: 'paper_lantern', gx: 1, gy: 0.5 }],
  'city/fr-popcorn': [{ look: 'paper_lantern', gx: 0.5, gy: 0.5 }],
  'city/fr-wheelbase': [{ look: 'homes_lantern', gx: 3.2, gy: 0.6 }, { look: 'fair_wheel', gx: 2, gy: -0.5 }],
  // 회전목마 자리(빈 그림 6 × 6칸)의 가운데
  'city/fr-spot': [{ look: 'fair_ride', gx: 3, gy: 3 }],
  // 아치 문의 기둥 자리(빈 그림 한 칸)
  'city/fr-post': [{ look: 'fair_light', gx: 0.5, gy: 0.5 }],
  'city/ar-uplight': [{ look: 'arts_uplight', gx: 0.5, gy: 0.5 }],
  'city/ar-poster': [{ look: 'homes_lantern', gx: 1, gy: 0.5 }],
  'city/pk-gate': [{ look: 'lake_gate', gx: 0.5, gy: 0.5 }],
  'city/pk-pavilion': [
    { look: 'paper_lantern', gx: 0.4, gy: 2.7 },
    { look: 'paper_lantern', gx: 2.7, gy: 2.7 },
    { look: 'paper_lantern', gx: 2.7, gy: 0.4 },
  ],
  'ruin/fm-jack': [{ look: 'jack_lantern', gx: 0.5, gy: 0.5 }],
  'land/fm-green': [{ look: 'farm_window', gx: 1.5, gy: 1 }],
  'land/fm-green-x': [{ look: 'farm_window', gx: 1, gy: 1.5 }],
  'fm-window': [{ look: 'farm_window', gx: 0.5, gy: 0.5 }],
  'fm-post': [{ look: 'farm_post', gx: 0.5, gy: 0.5 }],
  'land/u-tower': [{ look: 'salt_tower', gx: 1, gy: 1 }],
  'ruin/wt-lamp': [{ look: 'fruit_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/wt-jar': [{ look: 'sap_glow', gx: 0.5, gy: 0.5 }],
  'land/wt-fruit': [{ look: 'fruit_bough', gx: 1, gy: 1 }],
  'land/cg-heart': [{ look: 'gem_great', gx: 3, gy: 3 }],
  'land/cg-spire': [{ look: 'gem_tall', gx: 2, gy: 2 }],
  'land/cg-twin': [{ look: 'gem_low', gx: 1.5, gy: 1.5 }],
  'land/cg-wide': [{ look: 'gem_low', gx: 2.5, gy: 1.5 }],
  'land/cg-arch': [{ look: 'gem_low', gx: 2.5, gy: 1 }],
  'land/cg-geode': [{ look: 'gem_low', gx: 1.5, gy: 1.5 }],
  'ruin/cg-lamp': [{ look: 'gem_lamp', gx: 0.5, gy: 0.5 }],
  'land/oc-beacon': [{ look: 'watch_fire', gx: 1, gy: 1 }],
  'ruin/oc-lamp': [{ look: 'keep_torch', gx: 0.5, gy: 0.5 }],
  'land/wt-cap': [{ look: 'sap_glow', gx: 1.5, gy: 1.5 }],
  'land/wt-house': [{ look: 'root_window', gx: 2.9, gy: 1.8 }],
  'land/wt-house-x': [{ look: 'root_window', gx: 1.8, gy: 2.9 }],
  'ruin/m-lamp': [{ look: 'bell_lamp', gx: 0.5, gy: 0.5 }],
  'ruin/m-blue': [{ look: 'glow_cap', gx: 0.5, gy: 0.5 }],
  'ruin/m-jar': [{ look: 'glow_cap', gx: 0.5, gy: 0.5 }],
  'land/m-tall': [{ look: 'glow_cap_tall', gx: 1, gy: 1 }],
  'land/m-house': [{ look: 'mushroom_window', gx: 2.6, gy: 2.2 }],
  'land/m-house-x': [{ look: 'mushroom_window', gx: 2.2, gy: 2.6 }],
  'land/m-gate': [{ look: 'mushroom_window', gx: 1.5, gy: 0.5 }],
  'land/m-gate-x': [{ look: 'mushroom_window', gx: 0.5, gy: 1.5 }],
  // 시작마을 동굴 입구의 횃불 둘(2026-11-17 사용자 "빛나게 하기", 자리는 디자인 세션 adventure-cave.md 5장)
  'cave-x': [
    { look: 'torch', gx: 3.28, gy: 0.64 },
    { look: 'torch', gx: 3.28, gy: 2.36 },
  ],
  // 시작마을 캠프파이어 화덕(2×2칸 가운데)과 산길 아치에 매단 랜턴(2026-11-28). 캠프파이어 맵 것은 늘 켜는 빛이라 campfire.ts CAMP_LIGHTS에 따로 둔다.
  'campfire/pit2': [{ look: 'campfire2', gx: 1, gy: 1 }],
  'camp/arch-y': [{ look: 'arch_lantern', gx: 0.5, gy: 1.68 }],
  // 시작마을 상점(그림 villa.png) 오른쪽 앞 면 입구 양옆 벽등(2026-11-28 안 A, shop-fix.json lamps)
  villa: [
    { look: 'shop_lamp', gx: 5.4, gy: 3.6 },
    { look: 'shop_lamp', gx: 5.4, gy: 1.2 },
  ],
  // 시작마을 주방 문 옆 등불(2026-12-24 다시 그린 건물, 자리는 제가 정한 것)
  'kitchen/house-x': [{ look: 'shop_lamp', gx: 4.1, gy: 0.8 }],
  // 거리 시안(2026-12-24): 집과 가게, 공동 주택의 창. 아래 cityLights가 네 방향 이름으로 편다.
  ...cityLights(),
};

export const GLOW_TEXTURE = 'glow-atlas';

/**
 * 빛 한 모양만 담은 작은 텍스처(프레임 'pool', 'halo')를 만든다. 모험 맵 등불(2026-11-24)은 지역에 들어갈 때 그 지역 것만 만든다
 * (열다섯을 아틀라스에 다 넣으면 폭이 약 3,000px, 디자인 adv-lights.md 7절). 이미 있으면 그대로 둔다.
 */
export function ensureLookTexture(scene: Phaser.Scene, key: string, look: { color: number; pool: number; halo: number }) {
  if (scene.textures.exists(key)) return;
  const rx = look.pool;
  const ry = Math.round(rx / 2);
  const r = look.halo;
  const data = new ImageData(rx * 2 + 2 + r * 2, Math.max(ry * 2, r * 2));
  paint(data, 0, 0, rx * 2, ry * 2, look.color, 1.4, (x, y) => Math.hypot((x - rx) / rx, (y - ry) / ry));
  paint(data, rx * 2 + 2, 0, r * 2, r * 2, look.color, 1.8, (x, y) => Math.hypot(x - r, y - r) / r);
  const texture = addLight(scene, key, data);
  texture.add('pool', 0, 0, 0, rx * 2, ry * 2);
  texture.add('halo', 0, rx * 2 + 2, 0, r * 2, r * 2);
}

/**
 * 빛 아틀라스의 너비. 휴대폰은 그림 한 변이 4096이나 8192를 넘으면 올리지 못한다(2026-12-26: 빛이 늘어 한 줄이 9,550점이 되면서
 * 휴대폰에서 이 그림이 올라가지 않았다). 빛을 늘려도 줄이 늘어날 뿐 너비는 그대로다.
 */
const ATLAS_W = 2048;

let plan: (GlowPlan & { names: string[] }) | null = null;
/** 아틀라스에 놓을 빛들의 자리. 프레임 이름은 `pool:<모양>`, `halo:<모양>`이다. */
function glowPlan() {
  if (plan) return plan;
  const GAP = 2;
  const parts: { name: string; w: number; h: number; color: number; pool: boolean }[] = [];
  for (const [id, look] of Object.entries(GLOW_LOOKS) as [GlowLookId, GlowLook][]) {
    parts.push({ name: `pool:${id}`, w: look.pool * 2, h: Math.round(look.pool / 2) * 2, color: look.color, pool: true });
    parts.push({ name: `halo:${id}`, w: look.halo * 2, h: look.halo * 2, color: look.color, pool: false });
  }
  // 키가 비슷한 것끼리 한 줄에 놓아 빈 곳을 줄인다.
  parts.sort((a, b) => b.h - a.h);
  plan = { width: ATLAS_W, height: 0, spots: [], names: [] };
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const { name, w, h, color, pool } of parts) {
    if (x + w > ATLAS_W) {
      x = 0;
      y += rowH + GAP;
      rowH = 0;
    }
    plan.spots.push({ x, y, w, h, color, pool });
    plan.names.push(name);
    x += w + GAP;
    rowH = Math.max(rowH, h);
  }
  plan.height = y + rowH;
  return plan;
}

/** 작업 스레드가 칠해 둔 아틀라스. 텍스처로 올리면 놓아준다. */
let painted: ImageData | null = null;
let painting: Promise<void> | null = null;
/** 빛 아틀라스를 로그인 창에서 미리 칠해 둔다(2026-12-30). 작업 스레드를 쓸 수 없거나 다 되기 전에 들어가면 그 자리에서 칠한다. */
export function prepareGlow() {
  painting ??= new Promise((done) => {
    try {
      const worker = new Worker(new URL('./glowWorker.ts', import.meta.url), { type: 'module' });
      const finish = () => {
        worker.terminate();
        done();
      };
      worker.onmessage = ({ data }: MessageEvent<ImageData>) => {
        painted = data;
        finish();
      };
      worker.onerror = finish;
      const { width, height, spots } = glowPlan();
      worker.postMessage({ width, height, spots } satisfies GlowPlan);
    } catch {
      done();
    }
  });
  return painting;
}

/** 빛 아틀라스를 한 번 만들어 등록한다. */
export function ensureGlowTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(GLOW_TEXTURE)) return;
  const { spots, names } = glowPlan();
  const texture = addLight(scene, GLOW_TEXTURE, painted ?? paintAtlas(glowPlan()));
  painted = null;
  spots.forEach(({ x, y, w, h }, i) => texture.add(names[i], 0, x, y, w, h));
}
