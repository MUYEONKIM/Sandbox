/**
 * 기념품 가게에서 골드로 사는 방 장식(2026-12-25, 공유 노트 city-people-art-1225/make-tower-decor.py가 시트를 만든다).
 * id는 서버 content_shop_items.item(종류 decor)과 같다. 산 사람의 인벤토리 꾸미기 › 장식품 탭에만 나온다(net/cityShop.ts cityDecor, inventory.ts).
 * 도감에 담기는 기념품(souvenirDecor.ts)과는 따로다. frame = [x, y, 너비, 높이, ax, ay, 칸 a, 칸 b], (ax, ay)는 칸 가운데 바닥.
 * 막지 않는 작은 소품이고 탁자 위에도 놓는다. 새 장식: 시트 빈 곳에 그림을 넣고 맨 뒤에 한 줄, 서버 표에 같은 id로 한 줄.
 */
export const TOWER_SHEET = 'room/room-decor-tower' as const;

type Frame = readonly [number, number, number, number, number, number, number, number];

const prop = (name: string, frame: Frame) => ({ name, solid: false, onTop: true, art: { kind: 'room', sheet: TOWER_SHEET, slot: 'top', frame } }) as const;

/** 블록 정의(blocks.ts BLOCKS에 합침) */
export const TOWER_BLOCKS = {
  tw_postcard_frame: prop('엽서 액자', [0, 0, 14, 16, 7, 13, 1, 1]),
  tw_pennant: prop('기념 깃발', [15, 0, 13, 17, 6, 14, 1, 1]),
  tw_mug: prop('기념 머그잔', [29, 0, 12, 11, 6, 8, 1, 1]),
  tw_cablecar_model: prop('케이블카 모형', [42, 0, 19, 18, 9, 15, 1, 1]),
  tw_snowglobe: prop('스노볼', [62, 0, 14, 16, 7, 13, 1, 1]),
  tw_tower_model: prop('타워 모형', [77, 0, 13, 29, 6, 26, 1, 1]),
};

export type TowerBlockId = keyof typeof TOWER_BLOCKS;

/** 인벤토리 꾸미기 › 장식품 탭에 내는 차례(산 것만, inventory.ts) */
export const TOWER_TAB = Object.keys(TOWER_BLOCKS) as readonly TowerBlockId[];
