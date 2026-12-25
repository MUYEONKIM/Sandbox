/**
 * 하트 이벤트의 결말로 받는 집 장식품(2026-12-24, 공유 노트 heart-events-art-1224/cut.py가 시트를 만든다).
 * id는 서버 content_heart_scenes.decor와 같다. 결말을 본 사람의 인벤토리 꾸미기 › 장식품 탭에만 나온다(net/heartScene.ts hasDecor, inventory.ts).
 * frame = [x, y, 너비, 높이, ax, ay, 칸 a, 칸 b], (ax, ay)는 칸 가운데 바닥. 막지 않는 작은 소품이고 탁자 위에도 놓는다.
 * 새 장식품: 시트 빈 곳에 그림을 넣고 맨 뒤에 한 줄, 서버 표의 결말 장면 줄 decor에 같은 id.
 */
export const HEART_SHEET = 'room/room-decor-heart' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: false, onTop: true, art: { kind: 'room', sheet: HEART_SHEET, slot: 'top', frame } }) as const;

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
};

export type HeartBlockId = keyof typeof HEART_BLOCKS;

/** 인벤토리 꾸미기 › 장식품 탭에 내는 차례(결말을 본 것만, inventory.ts) */
export const HEART_TAB = Object.keys(HEART_BLOCKS) as readonly HeartBlockId[];
