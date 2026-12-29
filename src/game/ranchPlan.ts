/**
 * 큰 축사(맵 ranch, 2026-12-29)의 자리표. 방(rooms/ranch.ts)과 동물과 할 일(ranch.ts)이 함께 읽는다. 다른 파일을 부르지 않는 자료뿐이다.
 * 방 안쪽 (0, 0)부터 센 칸으로 적고, 맵의 칸은 거기에 15(cityRooms.ts ROOM_AT)를 더한 것이다. SECTORS와 STAND, KEEPER는 이미 더한 맵의 칸이다.
 *
 * x 0~2 건초 자리 · x 3~34 구역 넷 · x 35~43 앞마당 칸(문은 x 끝 변의 가운데)
 * y 0~5 구역 · y 6~9 통로 · y 10~15 구역 · y 16 기둥 줄 · y 17~22 구역 · y 23~26 통로 · y 27~32 구역
 */
export const HALL_SIZE = [44, 33] as const;
export const HALL_DOOR = 16;
const AT = 15;

export interface Cell {
  x: number;
  y: number;
}

export interface Sector {
  /** 1~16. 문에서 가까운 차례다. 서버의 ranch_barns.barn과 같다 */
  no: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** 통로에서 안쪽으로 가는 y의 쪽 */
  deep: 1 | -1;
  /** 통로 쪽 줄의 y */
  front: number;
  /** 늘 열린 문 한 칸(구역 안쪽 칸) */
  gate: Cell;
  /** 여물통(x축으로 두 칸)의 첫 칸과 물통 칸 */
  trough: Cell;
  water: Cell;
}

export const SECTOR_W = 8;
export const SECTOR_D = 6;

/** 문에서 가까운 차례: 안쪽으로 한 열씩, 열마다 가운데 두 줄이 먼저다. */
export const SECTORS: readonly Sector[] = [3, 2, 1, 0].flatMap((column) =>
  ([[10, 1], [17, -1], [0, -1], [27, 1]] as const).map(([row, deep]) => {
    const x0 = AT + 3 + column * SECTOR_W;
    const y0 = AT + row;
    const front = deep === 1 ? y0 : y0 + SECTOR_D - 1;
    return { x0, y0, deep, front };
  }),
).map(({ x0, y0, deep, front }, i) => ({
  no: i + 1, x0, y0, x1: x0 + SECTOR_W - 1, y1: y0 + SECTOR_D - 1, deep, front,
  trough: { x: x0 + 1, y: front }, water: { x: x0 + 4, y: front }, gate: { x: x0 + 6, y: front },
}));

/** 가판대가 막는 칸(y로 두 칸)과 그 앞에 문을 보고 선 보리 */
export const STAND = { x: AT + 37, y: AT + 15, w: 1, d: 2 } as const;
/** 방 안쪽 칸(hillNpcs.ts room) */
export const KEEPER = { x: 39, y: 16 } as const;

/** 동물의 자리 열둘: 가로 넷 × 안쪽으로 셋. 한 자리는 두 칸 폭이라 서로 겹쳐 서지 않는다. 여물통과 물통이 있는 통로 쪽 줄은 비운다. */
export const HOMES: readonly (readonly [along: number, depth: number])[] = [1.5, 3.1, 4.6].flatMap((depth) => [2.5, 4.5, 0.5, 6.5].map((along) => [along, depth] as const));
export const homeAt = (s: Sector, i: number): Cell => {
  const [along, depth] = HOMES[i % HOMES.length];
  return { x: s.x0 + along, y: s.front + s.deep * depth };
};
/** 먹거나 마실 때 모이는 자리: 여물통이나 물통의 안쪽으로 네 마리씩 줄을 선다. */
export const crowdAt = (s: Sector, at: 'trough' | 'water', i: number): Cell => ({
  x: s.x0 + (at === 'trough' ? 0 : 2.6) + (i % 4) * 1.05,
  y: s.front + s.deep * (1 + Math.floor(i / 4) * 0.95),
});

/** 이 칸이 든 구역. 통로에서는 가까운 쪽 구역이고, 그 밖이면 undefined */
export function sectorNear(x: number, y: number, reach = 2): Sector | undefined {
  return SECTORS.find((s) => x >= s.x0 && x <= s.x1 && (s.deep === 1 ? y >= s.front - reach && y <= s.y1 : y <= s.front + reach && y >= s.y0));
}

export interface PenEdge extends Cell {
  /** 칸의 위쪽 변(y가 작은 쪽)이나 왼쪽 변(x가 작은 쪽). 농장 울타리(farmLayout.ts FenceEdge)와 같다 */
  side: 'top' | 'left';
  /** 늘 열린 문이면 지나간다 */
  gate: boolean;
  /** 이 변을 나눠 쓰는 구역들의 번호 */
  of: number[];
}

/** 구역을 두르는 울타리의 변들. 방의 벽에 닿는 쪽에는 없다. */
export const PEN_EDGES: readonly PenEdge[] = (() => {
  const edges = new Map<string, PenEdge>();
  const add = (s: Sector, x: number, y: number, side: PenEdge['side'], gate = false) => {
    const key = `${x},${y},${side}`;
    const old = edges.get(key);
    if (old) old.of.push(s.no);
    else edges.set(key, { x, y, side, gate, of: [s.no] });
  };
  for (const s of SECTORS) {
    const aisle = s.deep === 1 ? s.y0 : s.y1 + 1;
    const back = s.deep === 1 ? s.y1 + 1 : s.y0;
    for (let x = s.x0; x <= s.x1; x++) {
      add(s, x, aisle, 'top', x === s.gate.x);
      if (back > AT && back < AT + HALL_SIZE[1]) add(s, x, back, 'top');
    }
    for (let y = s.y0; y <= s.y1; y++) for (const x of [s.x0, s.x1 + 1]) add(s, x, y, 'left');
  }
  return [...edges.values()];
})();
/** 걸음을 막는 변(map.ts fences) */
export const penFences = () => PEN_EDGES.filter((e) => !e.gate).map(({ x, y, side }) => ({ x, y, side }));
