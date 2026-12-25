import type { RoomDef } from '../cityRooms';

/**
 * 문화 거리의 건물 안(2026-12-25): 계단 광장의 도서관과 미술관, 극장 앞 길의 작은 극장(로비와 객석).
 * 로비의 뒤 오른쪽 벽에 난 문이 객석으로 이어지고, 객석에서는 같은 벽의 문으로 로비에 돌아온다.
 * 구역마다 바닥이 다르고(zones) 벽에는 창, 액자, 벽등, 막을 칠했다(walls). 자리는 모두 제가 정한 것.
 * 사람 자리와 해 보는 자리(자리만 정함, 사람은 넣지 않음): ARTS_SPOTS. 방 안쪽 (0, 0)부터 센 칸이다.
 */
export const ARTS_ROOMS = {
  // ───────── 도서관 열람실 24 × 18 ─────────
  // 문으로 들어서면 오른쪽 안쪽이 대출대, 가운데가 긴 열람 탁자 여섯(초록 등, 앞쪽 의자는 탁자 그림에 들어 있고 뒤쪽 의자에 앉는다), 뒤 벽과 왼쪽 벽이 높은 서가와 아치 창, 앞 오른쪽이 낮은 서가 줄, 앞 왼쪽이 신문 걸이와 안락의자다.
  arts_library: {
    name: '도서관',
    size: [24, 18],
    look: 'athenaeum',
    out: { at: 9, to: 'cityarts', art: 'wood' },
    zones: [
      [4, 3, 14, 13, 'green_rug'],
      [17, 1, 22, 6, 'walnut'],
      [0, 14, 9, 17, 'cream_rug'],
      [16, 12, 22, 16, 'honey'],
      [5, 1, 6, 2, 'sun'],
      [11, 1, 12, 2, 'sun'],
      [1, 8, 2, 9, 'sun'],
    ],
    walls: [
      ['right', 'pillar', 0],
      ['right', 'window', 4.5, 3],
      ['right', 'pillar', 8.5],
      ['right', 'window', 10.5, 3],
      ['right', 'pillar', 15.5],
      ['right', 'lamp', 16.5],
      ['right', 'frame', 18.5, 3],
      ['right', 'clock', 21.5],
      ['right', 'lamp', 23.3],
      ['left', 'lamp', 0.5],
      ['left', 'window', 7.5, 3],
      ['left', 'lamp', 12.5],
      ['left', 'frame', 14.5, 3],
      ['left', 'lamp', 17.4],
      ['frontLeft', 'window', 2, 3],
      ['frontLeft', 'window', 9, 3],
      ['frontLeft', 'window', 16, 3],
      ['frontRight', 'window', 1.5, 3],
      ['frontRight', 'window', 13, 3],
    ],
    props: [
      ['city/ln-r-bookwall', 1, 0, 3, 1],
      ['city/ln-r-bookwall', 7, 0, 3, 1],
      ['city/ln-r-bookwall', 13, 0, 3, 1],
      ['city/ln-r-bookwall-x', 0, 2, 1, 3],
      ['city/ln-r-bookwall-x', 0, 11, 1, 3],
      ['city/ar-r-loan-x', 19, 3, 1, 3],
      ['city/ar-r-readtable', 5, 4, 3, 2],
      ['city/ar-r-readtable', 11, 4, 3, 2],
      ['city/ar-r-readtable', 5, 8, 3, 2],
      ['city/ar-r-readtable', 11, 8, 3, 2],
      ['city/ar-r-readtable', 5, 12, 3, 2],
      ['city/ar-r-readtable', 11, 12, 3, 2],
      ['city/ar-r-lowshelf', 17, 12, 2, 1],
      ['city/ar-r-lowshelf', 20, 12, 2, 1],
      ['city/ar-r-lowshelf', 17, 14, 2, 1],
      ['city/ar-r-lowshelf', 20, 14, 2, 1],
      ['city/ar-r-lowshelf', 17, 16, 2, 1],
      ['city/ar-r-lowshelf', 20, 16, 2, 1],
      ['city/ar-r-news', 1, 14, 1, 1],
      ['city/ar-r-news', 5, 17, 1, 1],
      ['city/sc-r-newbooks', 16, 8, 2, 1],
      ['city/sc-r-bust', 23, 0, 1, 1],
      ['city/sc-r-globe', 17, 0, 1, 1],
    ],
    furniture: [
      ['rd_chair_wood_1', 5, 3], ['rd_chair_wood_1', 7, 3],
      ['rd_chair_wood_1', 11, 3], ['rd_chair_wood_1', 13, 3],
      ['rd_chair_wood_1', 5, 7], ['rd_chair_wood_1', 7, 7],
      ['rd_chair_wood_1', 11, 7], ['rd_chair_wood_1', 13, 7],
      ['rd_chair_wood_1', 5, 11], ['rd_chair_wood_1', 7, 11],
      ['rd_chair_wood_1', 11, 11], ['rd_chair_wood_1', 13, 11],
      ['rd_plant_tall', 0, 0], ['rd_plant_palm', 4, 0], ['rd_plant_monstera', 10, 0], ['rd_plant_rubber', 16, 0],
      ['rd_bookcase_small_1', 21, 0], ['rd_typewriter_1', 21, 0], ['rd_chair_office_2', 18, 4], ['rd_books_stack_1', 18, 2], ['rd_trolley_1', 20, 1],
      ['rd_armchair_2', 1, 16], ['rd_armchair_4', 4, 16], ['rd_table_coffee_1', 2, 16], ['rd_books_stack_2', 2, 16], ['rd_armchair_3', 2, 17] ,
      ['rd_lamp_floor', 1, 17], ['rd_plant_olive', 0, 17], ['rd_armchair_2', 7, 15], ['rd_table_coffee_1', 8, 15], ['rd_mug_1', 8, 15], ['rd_lamp_floor', 9, 17],
      ['rd_globe', 0, 6], ['rd_plant_snake', 0, 9], ['rd_shelf_ladder_1', 0, 7], ['rd_bench_wood_2', 11, 16], ['rd_plant_round', 14, 17], ['rd_plant_rubber', 23, 17],
      ['rd_book_stand_1', 16, 10], ['rd_plant_palm', 23, 2], ['rd_umbrella_stand_1', 23, 7], ['rd_doormat_2', 22, 9],
    ],
  },
  // ───────── 미술관 전시실 22 × 16 ─────────
  // 흰 벽에 그림 여덟 장(뒤 벽 다섯, 왼쪽 벽 셋), 가운데 조각 받침 셋과 긴 의자, 문 옆이 안내대다. 그림 앞 칸에 서서 본다.
  arts_gallery: {
    name: '미술관',
    size: [22, 16],
    look: 'gallery',
    out: { at: 8, to: 'cityarts', art: 'shop' },
    zones: [
      [0, 0, 21, 1, 'marble'],
      [0, 2, 1, 15, 'marble'],
      [6, 5, 15, 11, 'cream_rug'],
      [17, 2, 21, 5, 'slate'],
    ],
    walls: [
      // 벽 그림 여덟: 누르면 열리는 그림(sights/arts.ts)과 같은 차례의 작은 판. 큰 것과 가운데 것을 섞는다(roomLook.ts canvas).
      ['right', 'canvas', 1.5, 1], ['right', 'canvas', 5.5, 2], ['right', 'canvas', 9.5, 3], ['right', 'canvas', 13.5, 4], ['right', 'canvas', 17.5, 5],
      ['left', 'canvas', 3.5, 6], ['left', 'canvas', 7.5, 7], ['left', 'canvas', 11.5, 8],
      ['frontLeft', 'tallwin', 3, 3], ['frontLeft', 'tallwin', 10, 3], ['frontLeft', 'tallwin', 17, 3],
      ['frontRight', 'tallwin', 1, 3], ['frontRight', 'tallwin', 12, 3],
    ],
    props: [
      ['city/ar-r-info-x', 19, 3, 1, 2],
      // 가운데: 큰 조각 하나와 양면에 그림을 건 낮은 가벽 둘이 동선을 나눈다. 받침대 셋은 그 둘레에 둔다.
      ['city/ar-r-sculpt', 10, 7, 2, 2],
      ['city/ar-r-artwall', 6, 10, 3, 1],
      ['city/ar-r-artwall-x', 14, 5, 1, 3],
      ['city/ar-r-plinth-a', 7, 7, 1, 1],
      ['city/ar-r-plinth-b', 13, 10, 1, 1],
      ['city/ar-r-plinth-c', 16, 10, 1, 1],
      ['city/dr-rope', 6, 3, 2, 1],
      ['city/dr-rope', 14, 3, 2, 1],
      ['city/sc-r-bust', 4, 12, 1, 1],
      ['city/ar-r-cardrack', 21, 12, 1, 1],
      ['city/dr-rope', 9, 13, 2, 1],
    ],
    furniture: [
      ['rd_bench_wood_2', 16, 7], ['rd_easel_1', 10, 14], ['rd_plant_round', 6, 15], ['rd_plant_monstera', 16, 15],
      ['rd_bench_wood_2', 9, 3], ['rd_bench_wood_2', 11, 11], ['rd_bench_wood_1', 4, 7], ['rd_bench_wood_2', 5, 13],
      ['rd_plant_tall', 0, 0], ['rd_plant_olive', 21, 0], ['rd_plant_palm', 0, 15], ['rd_plant_rubber', 21, 15],
      ['rd_easel_1', 16, 13], ['rd_stool_round', 17, 13], ['rd_photo_stand_1', 20, 2], ['rd_chair_office_4', 20, 4], ['rd_plant_round', 17, 2],
      ['rd_umbrella_stand_1', 21, 6], ['rd_plant_snake', 12, 15], ['rd_lamp_floor', 2, 14], ['rd_doormat_2', 20, 8],
    ],
  },
  // ───────── 작은 극장 로비 14 × 10 ─────────
  // 뒤 오른쪽 벽에 객석으로 가는 문, 왼쪽 벽이 매표 창구, 가운데 붉은 깔개와 팝콘 수레, 앞쪽이 기다리는 긴 의자다. 벽에는 포스터 액자(글자 없음).
  arts_lobby: {
    name: '작은 극장 로비',
    size: [14, 10],
    look: 'playhouse',
    out: { at: 5, to: 'artsway', art: 'wood' },
    doors: [{ at: 8, to: 'arts_stage' }],
    zones: [
      [0, 1, 3, 6, 'walnut'],
      [5, 2, 11, 6, 'runner'],
      [0, 8, 9, 9, 'plum_rug'],
    ],
    walls: [
      ['right', 'lamp', 0.5], ['right', 'frame', 2.5, 3], ['right', 'frame', 5.5, 4], ['right', 'lamp', 7.3], ['right', 'lamp', 10.7], ['right', 'frame', 12.3, 5],
      ['left', 'lamp', 0.5], ['left', 'frame', 7.5, 4], ['left', 'lamp', 9.4],
      ['frontLeft', 'frame', 2, 3], ['frontLeft', 'frame', 6, 5], ['frontLeft', 'frame', 10, 4],
      ['frontRight', 'sash', 0.5, 3], ['frontRight', 'frame', 8, 3],
    ],
    props: [
      ['city/ar-r-ticket-x', 1, 2, 1, 3],
      ['city/ar-r-popcorn', 6, 3, 1, 1],
      ['city/dr-rope', 4, 0, 2, 1],
      ['city/dr-rope-x', 3, 2, 1, 2],
    ],
    furniture: [
      ['rd_plant_tall', 0, 0], ['rd_plant_palm', 13, 0], ['rd_bench_wood_2', 2, 8], ['rd_bench_wood_2', 6, 8], ['rd_table_coffee_1', 5, 8], ['rd_plant_rubber', 0, 9],
      ['rd_table_cafe', 10, 3], ['rd_stool_round', 11, 3], ['rd_stool_round', 10, 2], ['rd_lamp_floor', 0, 7], ['rd_plant_monstera', 13, 9], ['rd_umbrella_stand_1', 13, 2], ['rd_doormat_2', 12, 5],
      ['rd_coat_rack', 6, 0], ['rd_plant_round', 11, 9],
    ],
  },
  // ───────── 객석 20 × 16 ─────────
  // 뒤 오른쪽 벽이 무대와 막, 그 앞에 의자 여섯 줄(가운데 통로), 왼쪽 벽 끝이 영사 창이다. 의자는 무대를 본다.
  arts_stage: {
    name: '작은 극장 객석',
    size: [20, 16],
    look: 'auditorium',
    doors: [{ at: 16, to: 'arts_lobby' }],
    zones: [
      [1, 0, 13, 2, 'stage'],
      [6, 3, 8, 15, 'runner'],
      [15, 1, 19, 15, 'runner'],
      [2, 0, 12, 7, 'screen_glow'],
    ],
    walls: [
      ['right', 'screen', 2, 11], ['right', 'curtain', 1, 13], ['right', 'pillar', 14.6], ['right', 'lamp', 19.3],
      ['left', 'pillar', 3], ['left', 'lamp', 5], ['left', 'pillar', 7], ['left', 'lamp', 9], ['left', 'pillar', 11], ['left', 'lamp', 13], ['left', 'pillar', 15],
      ['frontLeft', 'pillar', 1], ['frontLeft', 'lamp', 3], ['frontLeft', 'pillar', 5], ['frontLeft', 'frame', 7, 3], ['frontLeft', 'pillar', 9], ['frontLeft', 'lamp', 11], ['frontLeft', 'pillar', 13], ['frontLeft', 'lamp', 17.5],
      ['frontRight', 'pillar', 3], ['frontRight', 'lamp', 5], ['frontRight', 'pillar', 7], ['frontRight', 'lamp', 9], ['frontRight', 'pillar', 11], ['frontRight', 'lamp', 13], ['frontRight', 'pillar', 15],
    ],
    props: [
      ['city/ar-r-projector', 7, 15, 1, 1],
      // 붉은 벨벳 의자: 다섯 자리 한 줄이 그림 하나다. 무대(−y)를 보므로 기본 그림이 뒷모습이다(그림 이름의 -back이 앞모습).
      ...[4, 6, 8, 10, 12, 14].flatMap((y) => [1, 9].map((x) => ['city/ar-r-seats', x, y, 5, 1] as const)),
      // 무대 앞 턱의 발밑 등과 가운데 통로 가장자리의 작은 등
      ...[3, 6, 9, 12].map((x) => ['city/ar-r-footlight', x, 2, 1, 1] as const),
      ...[5, 11].flatMap((y) => [6, 8].map((x) => ['city/ar-r-aislelight', x, y, 1, 1] as const)),
      ['city/dr-rope-x', 14, 3, 1, 2],
      ['city/dr-rope-x', 14, 9, 1, 2],
    ],
    furniture: [
      ['rd_plant_tall', 0, 0], ['rd_plant_palm', 19, 15], ['rd_speaker_tall_1', 14, 2], ['rd_speaker_tall_1', 14, 0], ['rd_lamp_floor', 19, 3], ['rd_plant_rubber', 15, 15],
      ['rd_piano_upright_1', 0, 1], ['rd_stool_round', 0, 2],
    ],
  },
} as const satisfies Record<string, RoomDef>;

/**
 * 자리만 적은 것(방 안쪽 칸, 맵 칸은 +15): 일하는 사람이 설 칸(staff)과 손님이 서는 칸(guest),
 * 미술관의 그림 앞에 서는 칸(views: 그림 번호 차례), 객석의 의자 칸(seats).
 */
export const ARTS_SPOTS = {
  arts_library: { staff: [18, 3], guest: [20, 4] },
  arts_gallery: {
    staff: [20, 3],
    guest: [18, 4],
    views: [[1, 2], [5, 2], [9, 2], [13, 2], [17, 2], [2, 3], [2, 7], [2, 11]],
  },
  arts_lobby: { staff: [0, 3], guest: [2, 3] },
  arts_stage: { seats: [4, 6, 8, 10, 12, 14].flatMap((y) => [1, 2, 3, 4, 5, 9, 10, 11, 12, 13].map((x) => [x, y] as const)) },
} as const;
