import { footprintOf, isFlat, type BlockId } from '../blocks';
import type { PropSeat } from './campfire';
import { ROOM_AT, type RoomDef } from './cityRooms';

/**
 * 자료로 더한 방(cityRooms.ts)의 가구에서 앉는 자리를 뽑는다(2026-12-25, rooms/town.ts의 주점과 단독주택). campfire.ts PROP_SEATS가 쓴다.
 * - 앉는 가구: 나무 의자, 안락의자, 사무 의자, 바 의자, 둥근 의자, 오토만, 나무 벤치, 2인 소파, 긴 소파, 체스터필드 소파. 칸마다 한 사람이다.
 * - 보는 쪽은 가구 이름 끝 번호를 따른다(_1 남서 +y, _2 남동 +x, _3 북동 −y, _4 북서 −x). 등받이가 없는 것(바 의자, 둥근 의자, 오토만, 벤치)은 옆에 탁자나 카운터가 있으면 그쪽을 본다.
 * - 앉는 면 높이는 roomUse.ts USE_SEATS와 같다(의자·소파·벤치 11, 바 의자 18, 둥근 의자와 오토만 9).
 * - 앉으러 가는 칸(from)은 앞 칸이고, 앞이 막혔으면(탁자) 뒤, 그다음 옆 칸이다.
 */
type Face = PropSeat['face'];
const STEP: Record<Face, readonly [number, number]> = { SW: [0, 1], SE: [1, 0], NE: [0, -1], NW: [-1, 0] };
const BY_TURN: readonly Face[] = ['SW', 'SE', 'NE', 'NW'];
const BACK: Record<Face, Face> = { SW: 'NE', NE: 'SW', SE: 'NW', NW: 'SE' };

const SEATED = /^rd_(chair_wood(_navy|_rose)?|armchair|chair_office|bar_stool|stool_round|ottoman|bench_wood|sofa_two|sofa_long|sofa_chester)(_[1-4])?$/;

function seatOf(id: string): { z: number; face: Face; loose: boolean } | null {
  const hit = SEATED.exec(id);
  if (!hit) return null;
  const kind = hit[1];
  const turn = hit[3] ? Number(hit[3].slice(1)) - 1 : 0;
  // 벤치는 그림이 둘뿐이다: _1은 세로(1×2)로 놓여 +x를, _2는 가로(2×1)로 놓여 +y를 본다(USE_SEATS).
  const face = kind === 'bench_wood' ? (turn === 0 ? 'SE' : 'SW') : BY_TURN[turn];
  const z = kind === 'bar_stool' ? 18 : kind === 'stool_round' || kind === 'ottoman' ? 9 : 11;
  return { z, face, loose: kind === 'bar_stool' || kind === 'stool_round' || kind === 'ottoman' || kind === 'bench_wood' };
}

/** 방 자료 하나의 앉는 자리(맵 좌표) */
export function roomSeats(room: RoomDef): PropSeat[] {
  const [w, d] = room.size;
  const solid: { x: number; y: number }[] = [];
  for (const [, x, y, pw, pd] of room.props ?? []) for (let j = y; j < y + pd; j++) for (let i = x; i < x + pw; i++) solid.push({ x: i + ROOM_AT, y: j + ROOM_AT });
  return furnitureSeats(
    (room.furniture ?? []).map(([id, x, y]) => ({ id, x: x + ROOM_AT, y: y + ROOM_AT })),
    [ROOM_AT, ROOM_AT, ROOM_AT + w - 1, ROOM_AT + d - 1],
    solid,
  );
}

/** 가구 목록(맵 좌표)의 앉는 자리. area는 바닥 사각형(x0, y0, x1, y1), solid는 가구 말고 막힌 칸(소품)이다. */
export function furnitureSeats(list: readonly { id: string; x: number; y: number }[], [ax0, ay0, ax1, ay1]: readonly [number, number, number, number], props: readonly { x: number; y: number }[] = []): PropSeat[] {
  // 막힌 칸: 소품과 납작하지 않은 가구. 앉는 가구의 칸은 따로 적어 탁자와 가른다.
  const solid = new Set<string>(props.map(({ x, y }) => `${x},${y}`));
  const seats = new Set<string>();
  const pieces = list.filter(({ id }) => !isFlat(id as BlockId));
  for (const { id, x, y } of pieces) {
    const { x0, y0, a, b } = footprintOf(id as BlockId, x, y);
    for (let j = y0; j < y0 + b; j++) for (let i = x0; i < x0 + a; i++) (seatOf(id) ? seats : solid).add(`${i},${j}`);
  }
  const inside = (x: number, y: number) => x >= ax0 && y >= ay0 && x <= ax1 && y <= ay1;
  const free = (x: number, y: number) => inside(x, y) && !solid.has(`${x},${y}`) && !seats.has(`${x},${y}`);
  const out: PropSeat[] = [];
  for (const { id, x, y } of pieces) {
    const seat = seatOf(id);
    if (!seat) continue;
    const { x0, y0, a, b } = footprintOf(id as BlockId, x, y);
    for (let j = y0; j < y0 + b; j++) {
      for (let i = x0; i < x0 + a; i++) {
        let face = seat.face;
        if (seat.loose) {
          // 벤치는 앞뒤로만, 한 칸 의자는 네 쪽 가운데 탁자가 있는 쪽을 본다.
          const sides: Face[] = id.startsWith('rd_bench_wood') ? [face, BACK[face]] : ['NE', 'NW', 'SW', 'SE'];
          face = sides.find((side) => solid.has(`${i + STEP[side][0]},${j + STEP[side][1]}`)) ?? face;
        }
        const from = [face, BACK[face], ...BY_TURN].map((side) => [i + STEP[side][0], j + STEP[side][1]] as const).find(([fx, fy]) => free(fx, fy));
        out.push({ x: i, y: j, cx: i + 0.5, cy: j + 0.5, dx: 0, dy: 0, z: seat.z, face, turns: true, ...(from ? { from: { x: from[0], y: from[1] } } : {}) });
      }
    }
  }
  return out;
}
