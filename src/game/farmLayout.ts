import { orchardOpen, ORCHARD_FARM_ROW } from './orchardGate';
import type { WorkProp } from './workLayouts';

/**
 * 농장 꾸밈(2026-11-16 사용자 "농장도 꾸며졌으면 좋겠다. 섹터마다 울타리, 채집장처럼 논밭의 느낌", 설계는 디자인 세션 farm-decor.md).
 * 소품은 작업장 소품처럼 건물로 놓고 차지하는 칸을 막는다. 구획 사이 길과 둘레 길(x·y 40~41), 포탈 둘레 ±2칸,
 * 도착 칸 둘레 ±1칸은 비우고 맵 앞쪽 풀밭 띠(x 42~45, y 42~45)에만 둔다(2026-12-24에 자리와 그림을 다시 정함, 아래 FARM_PROPS).
 * 울타리는 구획 25개의 네 변과 맵 뒤쪽 두 변에 서고, 칸이 아니라 칸 사이 변을 막는다(사용자 "지나갈 수 없게", 막는 방식은 PM이 정함).
 * 변마다 가운데 2칸(3·4번째 칸)이 입구다.
 */

/** 구획(6×6칸 땅 25개)의 왼쪽 위 칸 */
export const SECTOR_STARTS = [2, 10, 18, 26, 34] as const;
/** 각 변에서 울타리를 비우는 입구 칸(변의 3·4번째 칸) */
const GATE = [2, 3];
const FARM_SIZE = 46;

const at = (sprite: string, x: number, y: number, w = 1, d = 1): WorkProp => ({ sprite: sprite as WorkProp['sprite'], x, y, w, d });

/**
 * 소품(2026-12-24 농장 다시 디자인, 사용자 "지금 농장도 디자인이나 배경같은 부분을 좀 업그레이드 하면 좋을텐데"): 앞쪽 두 띠(x 42~45, y 42~45)를 장면으로 묶었다.
 * 남쪽 띠는 포탈 쪽부터 길목, 꽃밭, 벌통 뜰, 우물과 빨랫줄, 채소 좌판, 온실, 모퉁이 건초 마당. 동쪽 띠는 뒤쪽부터 과수 귀퉁이, 닭장, 쉼터와 개집, 호박밭, 건초 마당, 장작 자리.
 * 키 큰 것은 바깥 두 줄(44·45)에만 둔다: 어느 방향에서 보아도 밭 칸을 가리지 않는다(칸 가운데에서 위로 16px × (줄 − 40)까지, 제가 정한 것).
 * 뒤쪽 가장자리(x·y 0~1)는 밭과 맞닿아 낮은 것도 밭을 가리므로 소품을 두지 않고 바닥 그림(꽃 띠)만 칠한다.
 * 구획 사이 길과 둘레 길(x·y 40~41), 포탈 둘레 ±2칸, 도착 칸 둘레 ±1칸, 농협 직원 (6, 45) 둘레는 비운다.
 * 농장에서는 내 땅에만 블록을 놓으므로 이 칸들에 플레이어 블록은 없다.
 */
export const FARM_PROPS: WorkProp[] = [
  // ── 남쪽 띠(y 42~45) ──
  // 길목: 농협 직원 옆 등과 길 팻말, 우편함
  at('ruin/fm-lamp', 7, 45),
  at('ruin/fm-sign', 9, 45),
  at('ruin/fm-mailbox', 10, 45),
  // 꽃밭
  at('ruin/fm-tulips', 10, 42),
  at('ruin/fm-daisies', 12, 42),
  at('ruin/fm-birdhouse', 12, 45),
  at('ruin/fm-berry', 13, 45),
  // 벌통 뜰
  at('ruin/fm-lamp', 14, 45),
  at('ruin/fm-hive', 15, 45),
  at('ruin/fm-hive', 16, 45),
  at('ruin/fm-hive', 17, 45),
  at('ruin/fm-lavender', 15, 43),
  at('ruin/fm-tulips', 16, 43),
  at('ruin/fm-sunflower', 18, 45),
  at('ruin/fm-sunflower', 19, 45),
  at('ruin/fm-lavender', 20, 44),
  // 우물과 빨랫줄
  at('farm-well', 22, 44),
  at('ruin/fm-can', 22, 42),
  at('ruin/fm-barrel', 23, 45),
  at('land/fm-laundry', 24, 45, 2, 1),
  at('ruin/fm-milk', 27, 45),
  at('ruin/fm-lamp', 27, 44),
  // 채소 좌판
  at('ruin/fm-pumpkins', 28, 45),
  at('land/fm-stall', 29, 45, 2, 1),
  at('ruin/fm-crate', 31, 45),
  at('ruin/fm-apples', 32, 43),
  at('land/fm-wagon', 32, 45, 2, 1),
  // 온실
  at('ruin/fm-cabbage', 34, 42),
  at('ruin/fm-cabbage', 35, 42),
  at('ruin/fm-tomato', 35, 44),
  at('land/fm-green', 36, 44, 3, 2),
  at('ruin/fm-tomato', 39, 45),
  at('ruin/fm-lamp', 40, 45),
  // 모퉁이 건초 마당: 창고, 짚 묶음, 건초 더미
  at('farm-shed', 44, 44, 2, 2),
  at('farm-haystack', 42, 44),
  at('ruin/fm-hayroll', 42, 45),
  at('farm-bales-x', 45, 42, 1, 2),
  // ── 동쪽 띠(x 42~45) ──
  // 과수 귀퉁이
  at('work-fruittree', 45, 1),
  at('work-fruittree', 45, 3),
  at('ruin/fm-apples', 44, 1),
  at('work-fruittree', 45, 5),
  at('ruin/fm-block', 43, 5),
  // 닭장
  at('land/fm-coop', 44, 8, 2, 2),
  at('ruin/fm-sacks', 42, 9),
  at('ruin/fm-milk', 43, 11),
  at('ruin/fm-lamp', 45, 11),
  // 쉼터와 개집
  at('ruin/fm-berry', 43, 13),
  at('land/fm-table-x', 44, 14, 1, 2),
  at('ruin/fm-daisies', 42, 16),
  at('land/fm-kennel', 44, 17, 2, 2),
  // 호박밭
  at('ruin/fm-wheat', 45, 20),
  at('ruin/fm-pumpkins', 43, 21),
  at('ruin/fm-pumpkins', 42, 22),
  at('ruin/fm-jack', 44, 22),
  at('ruin/fm-lamp', 45, 23),
  at('ruin/fm-pumpkins', 43, 24),
  at('ruin/fm-cabbage', 42, 25),
  at('ruin/fm-wheat', 45, 25),
  // 건초 마당
  at('farm-bales-x', 45, 27, 1, 2),
  at('farm-haystack', 44, 29),
  at('ruin/fm-hayroll', 43, 30),
  at('farm-haystack', 45, 31),
  at('ruin/fm-hayroll', 43, 33),
  at('land/fm-wagon-x', 44, 33, 1, 2),
  // 장작 자리
  at('ruin/fm-lamp', 45, 36),
  at('ruin/fm-block', 43, 37),
  at('land/fm-woodpile-x', 44, 37, 1, 2),
  at('ruin/fm-barrel', 44, 40),
  at('ruin/fm-vane', 45, 40),
];

/** 농장에 들어갈 때 읽는 그림(sprites.ts에서 처음에 읽지 않는 land/·ruin/): 소품, 울타리 시트, 풍차 날개와 바깥 풍경(farmLand.ts)의 것 */
export const FARM_FENCE_SHEET = 'land/fm-fences';

/**
 * 구획마다 다른 울타리(2026-12-24): 0 나무 가로대, 1 흰 말뚝, 2 돌담, 3 산울타리, 4 엮은 울타리. 줄과 칸마다 다섯 가지가 한 번씩 나온다(제가 정한 것).
 * 높이는 모두 지금 울타리(16px) 안이다. 막는 변과 입구는 그대로다.
 */
export const fenceStyle = (sx: number, sy: number) => (sx + sy * 2) % 5;
/** 그 칸이 든 구획의 울타리 종류. 구획 밖이면 −1 */
export function plotFenceStyle(x: number, y: number) {
  if (x < 2 || x > 39 || y < 2 || y > 39 || (x - 2) % 8 >= 6 || (y - 2) % 8 >= 6) return -1;
  return fenceStyle((x - 2) >> 3, (y - 2) >> 3);
}

/**
 * 울타리 한 조각이 막는 변. 'top'은 칸 (x, y)와 (x, y − 1) 사이(화면에서 칸의 뒤-오른쪽 변, 그림 farm-fence),
 * 'left'는 칸 (x, y)와 (x − 1, y) 사이(뒤-왼쪽 변, 그림 farm-fence-x). 구획 앞쪽 두 변은 앞 칸의 뒤쪽 변으로 적는다.
 * 그림 조각과 변이 1:1이다.
 */
export interface FenceEdge {
  x: number;
  y: number;
  side: 'top' | 'left';
  /** 그림: 종류(0~4) × 3 + 꾸밈(0 그대로, 1 꽃 상자·이끼·꽃, 2 작은 등). 적지 않으면 나무 가로대 */
  look?: number;
}

/** 농장 울타리 488조각: 구획 400과 맵 뒤쪽 경계 88(맵 밖과의 변이라 막아도 달라지는 것은 없다) */
export function farmFences(): FenceEdge[] {
  const out: FenceEdge[] = [];
  for (const x0 of SECTOR_STARTS) {
    for (const y0 of SECTOR_STARTS) {
      const sx = (x0 - 2) >> 3;
      const sy = (y0 - 2) >> 3;
      const style = fenceStyle(sx, sy);
      // 꾸밈: 구획마다 변 하나의 입구 옆 조각에 작은 등(체크무늬로 13구획), 나머지는 조각의 넷에 하나꼴로 꽃 상자·이끼·꽃
      const lit = (sx + sy) % 2 === 0;
      const look = (k: number, side: number) => style * 3 + (lit && side === (sx + sy * 3) % 4 && k === 1 ? 2 : (k * 7 + side * 3 + sx * 5 + sy * 11) % 4 === 0 ? 1 : 0);
      for (let k = 0; k < 6; k++) {
        if (GATE.includes(k)) continue;
        out.push({ x: x0 + k, y: y0, side: 'top', look: look(k, 0) }); // 뒤-오른쪽 변
        out.push({ x: x0, y: y0 + k, side: 'left', look: look(k, 1) }); // 뒤-왼쪽 변
        out.push({ x: x0 + k, y: y0 + 6, side: 'top', look: look(k, 2) }); // 앞-왼쪽 변 = 앞 길 칸의 뒤
        out.push({ x: x0 + 6, y: y0 + k, side: 'left', look: look(k, 3) }); // 앞-오른쪽 변
      }
    }
  }
  // 맵 뒤쪽 두 변 경계 울타리(포탈 쪽 y 42~45는 비움)
  for (let i = 0; i < FARM_SIZE; i++) {
    out.push({ x: i, y: 0, side: 'top' });
    if (i < 42 && (!orchardOpen() || i < ORCHARD_FARM_ROW || i > ORCHARD_FARM_ROW + 1)) out.push({ x: 0, y: i, side: 'left' });
  }
  return out;
}

/**
 * 입구 바로 안쪽 땅 칸(구획마다 네 변의 3·4번째 칸, 모두 200칸). 블록을 놓으면 입구가 닫힐 수 있어 블록을 못 놓는다.
 * 땅은 그대로 사고팔고 심는다. 서버 SQL farm_is_gate(20261116040000_farm_gate.sql)와 같아야 한다.
 */
export function isGate(x: number, y: number) {
  if (x < 2 || x > 39 || y < 2 || y > 39) return false;
  const lx = (x - 2) % 8;
  const ly = (y - 2) % 8;
  if (lx >= 6 || ly >= 6) return false;
  return ((lx === 2 || lx === 3) && (ly === 0 || ly === 5)) || ((ly === 2 || ly === 3) && (lx === 0 || lx === 5));
}
