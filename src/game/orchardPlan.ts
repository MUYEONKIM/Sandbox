import type { Tile } from './world';

/**
 * 과수원의 자리표(2026-12-29 다시 만듦). 땅 하나는 6 × 6칸이고 나무 네 자리(세 칸 간격)가 든다. 폭 두 칸 흙길이 땅마다 닿는다.
 * 땅 번호는 서쪽 어귀에서 가까운 차례다. 서버 표(orchard_lots)도 같은 번호를 쓰므로 차례를 바꾸지 않는다.
 */
export const LOT = 6;
export const ORCHARD_SIZE = { w: 52, h: 50 } as const;
/** 들어서는 칸(서쪽 변의 길 끝 바로 안쪽) */
export const ORCHARD_ENTRY = { x: 1, y: 25 } as const;
/** 다래가 서는 칸. 네 방향 어디서 보아도 가리는 것이 없게 둘레를 비워 두고, 폭 375 화면에서도 어귀에서 보이게 가까이 세운다. */
export const ORCHARDIST = { x: 5, y: 25 } as const;
/** 다래의 가판대(두 칸)와 그 앞에 서는 칸 */
export const ORCHARD_STALL = { x: 6, y: 22, w: 2, d: 1 } as const;

export const LOT_COLS = [4, 12, 20, 28, 36, 44] as const;
export const LOT_ROWS = [1, 9, 17, 27, 35, 43] as const;

export interface OrchardLot extends Tile {
  no: number;
  /** 나무가 서는 네 칸 */
  slots: readonly Tile[];
}

const far = ({ x, y }: Tile) => Math.max(Math.abs(x + 2.5 - ORCHARD_ENTRY.x), Math.abs(y + 2.5 - ORCHARD_ENTRY.y));
export const LOTS: readonly OrchardLot[] = LOT_ROWS.flatMap((y) => LOT_COLS.map((x) => ({ x, y })))
  // 어귀 앞의 네 칸은 다래의 마당이다.
  .filter(({ x, y }) => !(x < 20 && (y === 17 || y === 27)))
  .sort((a, b) => far(a) - far(b) || a.y - b.y || a.x - b.x)
  .map(({ x, y }, i) => ({
    no: i + 1,
    x,
    y,
    slots: [{ x: x + 1, y: y + 1 }, { x: x + 4, y: y + 1 }, { x: x + 1, y: y + 4 }, { x: x + 4, y: y + 4 }],
  }));

const cells = new Map<number, OrchardLot>();
for (const lot of LOTS) for (let y = lot.y; y < lot.y + LOT; y++) for (let x = lot.x; x < lot.x + LOT; x++) cells.set(x + y * 64, lot);
/** 이 칸이 든 땅 */
export const lotAt = (x: number, y: number) => cells.get(x + y * 64);
