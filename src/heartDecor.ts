/**
 * 하트 이벤트의 결말로 받는 집 장식품(2026-12-24, 공유 노트 heart-events-art-1224/cut.py가 시트를 만든다).
 * id는 서버 content_heart_scenes.decor와 같다. 결말을 본 사람의 인벤토리 꾸미기 › 장식품 탭에만 나온다(net/heartScene.ts hasDecor, inventory.ts).
 * frame = [x, y, 너비, 높이, ax, ay, 칸 a, 칸 b], (ax, ay)는 칸 가운데 바닥. 막지 않는 작은 소품이고 탁자 위에도 놓는다.
 * 새 장식품: 시트 빈 곳에 그림을 넣고 맨 뒤에 한 줄, 서버 표의 결말 장면 줄 decor에 같은 id.
 */
export const HEART_SHEET = 'room/room-decor-heart' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: false, onTop: true, art: { kind: 'room', sheet: HEART_SHEET, slot: 'top', frame } }) as const;

const landmark = (name: string, index: number) => ({
  name, solid: false, onTop: true,
  art: {
    kind: 'room', sheet: 'room/room-decor-landmark', slot: 'top',
    frame: [index % 4 * 32, Math.floor(index / 4) * 32, 32, 32, 16, 28, 1, 1],
  },
}) as const;

/** 블록 정의(blocks.ts BLOCKS에 합침) */
export const HEART_BLOCKS = {
  he_dahee_lantern: prop('다희의 손등', [0, 0, 13, 24, 6, 21, 1, 1]),
  he_table_for_one: prop('한 사람 자리', [14, 0, 32, 25, 16, 22, 1, 1]),
  // 2026-12-25 여섯 명(공유 노트 heart-six-art-1225/cut.py)
  he_yuna_tomato: prop('유나의 토마토 화분', [47, 0, 25, 30, 12, 27, 1, 1]),
  he_jungwoo_float: prop('정우가 깎은 찌', [73, 0, 17, 26, 8, 23, 1, 1]),
  he_soyeon_photo: prop('소연의 사진 액자', [91, 0, 24, 26, 12, 23, 1, 1]),
  he_jaehyuk_watch: prop('재혁의 초시계', [116, 0, 23, 26, 11, 23, 1, 1]),
  he_sohee_notes: prop('소희의 쪽지함', [140, 0, 25, 26, 12, 23, 1, 1]),
  he_labor_drawer: prop('이름 없는 서랍', [166, 0, 26, 22, 13, 19, 1, 1]),
  // 2026-12-29 다섯 명(공유 노트 heroes-1228/story/decor5/cut.py)
  he_doctor_shell: prop('하얀 조개 상자', [193, 0, 24, 28, 12, 25, 1, 1]),
  he_stargazer_scroll: prop('아침이 든 별 그림', [218, 0, 31, 21, 15, 18, 1, 1]),
  he_explorer_compass: prop('주황 끈 나침반', [250, 0, 23, 28, 11, 25, 1, 1]),
  he_smith_nail: prop('첫 못을 박은 나무판', [274, 0, 23, 27, 11, 24, 1, 1]),
  he_chef_spoons: prop('나무 숟가락 한 쌍', [298, 0, 18, 29, 9, 26, 1, 1]),
  // 2026-12-29 열네 명(공유 노트 heroes-1228/story/decor6/cut.py)
  he_shepherd_bell: prop('놋쇠 양 방울', [317, 0, 24, 26, 12, 23, 1, 1]),
  he_trapper_mushroom: prop('푸른 빛버섯 유리병', [342, 0, 19, 28, 9, 25, 1, 1]),
  he_lamplighter_lamp: prop('늪길의 작은 등', [362, 0, 17, 28, 8, 25, 1, 1]),
  he_watcher_cup: prop('망루의 두 번째 찻잔', [380, 0, 23, 23, 11, 20, 1, 1]),
  he_mirrorkeeper_mirror: prop('일곱 빛 손거울', [404, 0, 21, 28, 10, 25, 1, 1]),
  he_rosekeeper_petals: prop('흰 장미 꽃잎 유리병', [426, 0, 23, 28, 11, 25, 1, 1]),
  he_ringsmith_orrery: prop('손바닥만 한 놋쇠 별고리', [450, 0, 23, 28, 11, 25, 1, 1]),
  he_duneguide_kettle: prop('작은 놋주전자', [474, 0, 25, 26, 12, 23, 1, 1]),
  he_cavepainter_hands: prop('손자국 두 개가 찍힌 돌판', [500, 0, 27, 26, 13, 23, 1, 1]),
  he_letterdiver_bottle: prop('편지가 든 작은 유리병', [528, 0, 26, 21, 13, 18, 1, 1]),
  he_eggkeeper_spear: prop('부러진 용창의 창끝', [555, 0, 15, 30, 7, 27, 1, 1]),
  he_glassblower_flower: prop('식지 않는 빛의 유리 꽃', [571, 0, 19, 30, 9, 27, 1, 1]),
  he_gatekeeper_lantern: prop('붉은 종이등', [591, 0, 22, 30, 11, 27, 1, 1]),
  he_namekeeper_page: prop('그을린 마지막 책장', [614, 0, 21, 27, 10, 24, 1, 1]),
  he_visitor_01: prop('새 그림자 등잔', [636, 0, 22, 28, 11, 25, 1, 1]),
  he_visitor_02: prop('잎새 달린 작은 종', [659, 0, 21, 27, 10, 24, 1, 1]),
  he_visitor_03: prop('두 자리 놋쇠 꽂이', [681, 0, 29, 20, 14, 17, 1, 1]),
  he_visitor_04: prop('흰 깃발과 솔방울 배', [711, 0, 31, 27, 15, 24, 1, 1]),
  he_visitor_05: prop('박잔 한 쌍', [743, 0, 26, 23, 13, 20, 1, 1]),
  he_visitor_06: prop('초록 자수 베개', [770, 0, 30, 18, 15, 15, 1, 1]),
  he_lm_hill: landmark('양 방울', 0),
  he_lm_wind: landmark('밀 이삭', 1),
  he_lm_tree: landmark('씨앗 화분', 2),
  he_lm_maple: landmark('단풍 압화', 3),
  he_lm_mush: landmark('버섯 등', 4),
  he_lm_lake: landmark('나무 찌', 5),
  he_lm_cape: landmark('등대 모형', 6),
  he_lm_cliff: landmark('절벽 등잔', 7),
  he_lm_mist: landmark('구름 찻잔', 8),
  he_lm_geode: landmark('수정 풍경', 9),
  he_lm_white: landmark('장미 꽃병', 10),
  he_lm_pagoda: landmark('대나무 풍경', 11),
  he_lm_sky: landmark('탁상 천구', 12),
  he_lm_buried: landmark('우물 모형', 13),
  he_lm_bone: landmark('뼈 피리', 14),
  he_lm_old: landmark('손바닥 탁본', 15),
  he_lm_wreck: landmark('유리병 배', 16),
  he_lm_coral: landmark('조개 모빌', 17),
  he_lm_train: landmark('황동 차표', 18),
  he_lm_ice: landmark('얼음 비늘', 19),
  he_lm_snow: landmark('눈꽃 유리구', 20),
  he_lm_volcano: landmark('붉은 유리병', 21),
  he_lm_tea: landmark('백자 다관', 22),
  he_lm_castle: landmark('두 잔의 식기', 23),
};

export type HeartBlockId = keyof typeof HEART_BLOCKS;

/** 인벤토리 꾸미기 › 장식품 탭에 내는 차례(결말을 본 것만, inventory.ts) */
export const HEART_TAB = Object.keys(HEART_BLOCKS) as readonly HeartBlockId[];
