import { FLOORS, VILLA_LOBBY } from '../game/tower';
import { DOOR_SILL, EDGE, interiorView, sillCells, WALL_H } from './interior';
import { spritePixels } from './sprites';

/**
 * 빌라 로비를 돌린 보기 그림(2026-12-06 Q/E 회전 2단계 2부, 사용자 "엘리베이터, 빌라 1층도 마찬가지이다").
 * 로비는 디자인 세션 11이 그린 그림 한 장(villa/lobby.png, 320 × 242, 10 × 10칸 방, 벽 높이 76)이라 새로 그리지 않고 그 픽셀을 옮겨 만든다.
 * - 바닥 윗면: 월드 칸을 따라 돌린 자리의 픽셀을 가져온다(가장 가까운 점). 앞쪽 두께는 그대로다.
 * - 뒤 벽: 건물 안 층과 같은 규칙(interior.ts paintInteriorJob)이다. 원래 뒤 벽(왼쪽 벽: 게시판·우편함, 오른쪽 벽: 택배함·엘리베이터·1F)은
 *   그 변이 뒤일 때만 그 벽 그림을 쓰고, 뒤가 된 앞 변에는 같은 재질 민 벽을 세운다. 반대쪽 자리로 옮긴 벽 그림은 열마다 위아래로만 밀어
 *   (2:1 기울기를 바꾸는 픽셀 그대로의 셈) 왼쪽 벽 밝기(오른쪽 벽의 1/0.96)에 맞춘다. 민 벽은 그림의 빈 벽 열을 24px 무늬 주기로 이어 붙인다.
 * - 엘리베이터 문이 있는 벽이 앞 변이 되면(회전 1·2) 앞 턱의 문 자리 세 칸에 건물 안 층과 같은 문틀 조각을 칠한다.
 * 그림 크기·자리는 회전 0과 같다(정사각형 방). 바닥 무늬의 빛 줄은 바닥과 함께 돈다.
 */
const ART = 'villa/lobby';
const SIZE = 10;
const CX = SIZE * 16;
/** 오른쪽 벽은 같은 재질 왼쪽 벽보다 이만큼 어둡다(그림에서 잰 값, 모든 색이 반올림까지 맞음). */
const SHADE = 0.96;
/** 벽 아래 판의 세로 줄 무늬 주기(px) */
const PERIOD = 24;
/** 바닥 윗면 셈을 몇 줄마다 멈추는지(제가 정한 것, 한 번에 1ms 안팎) */
const ROWS = 40;

/** 왼쪽 벽(x < 160) 열 x의 맨 윗줄(테두리), 오른쪽 벽 열 x의 맨 윗줄 */
const topL = (x: number) => (159 - x) >> 1;
const topR = (x: number) => (x - 160) >> 1;
/** 벽 열의 줄 수(바닥 윗면 바로 위까지). 왼쪽 벽은 짝수 열 77·홀수 열 76, 오른쪽 벽은 그 반대다. 옮긴 열이 더 길면 마지막 줄(걸레받이)을 늘인다. */
const rowsL = (x: number) => (x % 2 ? 76 : 77);
const rowsR = (x: number) => (x % 2 ? 77 : 76);
/** 왼쪽 벽의 빈 벽 열(무늬 주기 자리 p): 게시판 앞 [2, 18)과 게시판·우편함 사이 [62, 80)에서 고른다. */
const plainL = (p: number) => (p >= 14 ? 48 + p : p >= 8 ? p : 72 + p);
/** 오른쪽 벽의 빈 벽 열: 택배함과 엘리베이터 사이 [220, 244) */
const plainR = (x: number) => 220 + ((((x - 220) % PERIOD) + PERIOD) % PERIOD);

type Slot = 'artL' | 'artR' | 'plain';

/** 보기 r에서 화면 왼쪽 뒤 벽 자리와 오른쪽 뒤 벽 자리에 오는 벽(월드 변 x0: 왼쪽 벽 그림, y0: 오른쪽 벽 그림, 나머지: 민 벽) */
const SLOTS: readonly (readonly [Slot, Slot])[] = [
  ['artL', 'artR'],
  ['plain', 'artL'],
  ['plain', 'plain'],
  ['artR', 'plain'],
];

/** 엘리베이터 문이 그려진 자리(오른쪽 벽, 월드 칸 x 21): 앞 턱 문틀 조각을 놓을 칸을 셀 때 쓴다. */
const LOBBY_PLAN = { ...FLOORS.villa1, doorways: [{ wall: 'right' as const, at: 21, kind: 'elevator' as const }] };

export function* paintLobbyJob(r: number, n: number): Generator<void, HTMLCanvasElement, void> {
  const source = spritePixels(ART);
  const w = source.width;
  const h = source.height;
  const src = new Uint32Array(source.data.buffer);
  const out = new ImageData(w, h);
  const dst = new Uint32Array(out.data.buffer);
  dst.set(src);
  const at = (x: number, y: number) => src[y * w + x];
  const scale = (v: number, k: number) => {
    const ch = (s: number) => Math.min(255, Math.round(((v >>> s) & 255) * k)) << s;
    return ((v & 0xff000000) | ch(16) | ch(8) | ch(0)) >>> 0;
  };
  /** 바닥 윗면(보기 칸 좌표 gx, gy가 0~10 안)인 픽셀이면 그 칸 좌표, 아니면 null */
  const floorAt = (sx: number, sy: number) => {
    const dx = (sx + 0.5 - CX) / 16;
    const dy = (sy + 0.5 - WALL_H) / 8;
    const gx = (dy + dx) / 2;
    const gy = (dy - dx) / 2;
    return gx < 0 || gy < 0 || gx > SIZE || gy > SIZE ? null : { gx, gy };
  };
  if (r) {
    yield* paintFloor(src, dst, w, r, floorAt);
    // 뒤 벽 두 자리. 모서리 두 열씩(158~161)은 그림 그대로 둔다.
    const [left, right] = SLOTS[r];
    for (let x = 0; x < CX - 2; x++) {
      const from = left === 'artL' ? x : left === 'artR' ? x + CX : plainL(x % PERIOD);
      for (let o = 0; o < rowsL(x); o++) {
        const y = topL(x) + o;
        const v = left === 'artR' ? scale(at(from, topR(from) + Math.min(o, rowsR(from) - 1)), 1 / SHADE) : at(from, topL(from) + Math.min(o, rowsL(from) - 1));
        dst[y * w + x] = v;
      }
    }
    for (let x = CX + 2; x < w; x++) {
      const from = right === 'artR' ? x : right === 'artL' ? x - CX : plainR(x);
      for (let o = 0; o < rowsR(x); o++) {
        const y = topR(x) + o;
        const v = right === 'artL' ? scale(at(from, topL(from) + Math.min(o, rowsL(from) - 1)), SHADE) : at(from, topR(from) + Math.min(o, rowsR(from) - 1));
        dst[y * w + x] = v;
      }
    }
    // 민 벽이 된 자리의 먼 끝 두 열(0·1, 318·319)은 벽 끝 그대로, 옮긴 벽 그림의 모서리 줄이 끝에 오지 않게 빈 벽 열로 덮는다.
    for (const x of [0, 1]) {
      if (left !== 'artR') continue;
      const from = plainL(x % PERIOD);
      for (let o = 0; o < rowsL(x); o++) {
        const y = topL(x) + o;
        dst[y * w + x] = at(from, topL(from) + o);
      }
    }
    for (const x of [w - 2, w - 1]) {
      if (right !== 'artL') continue;
      const from = plainR(x);
      for (let o = 0; o < rowsR(x); o++) {
        const y = topR(x) + o;
        dst[y * w + x] = at(from, topR(from) + o);
      }
    }
    // 엘리베이터 문 벽이 앞 변이 되면 앞 턱 문 자리에 문틀 조각(interior.ts paintSlab과 같은 셈)
    const sills = sillCells(LOBBY_PLAN, interiorView(VILLA_LOBBY, r, n).view, r, n);
    const color = (c: number) => (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0;
    for (let sx = 0; sx < w; sx++) {
      const t = (sx + 0.5 - CX) / 16;
      const front = sx < CX;
      if (!(front ? sills.left.has(Math.floor(t + SIZE)) : sills.right.has(Math.floor(SIZE - t)))) continue;
      const base = front ? WALL_H + (t + 2 * SIZE) * 8 : WALL_H + (2 * SIZE - t) * 8;
      for (let e = 0; e < EDGE; e++) {
        const y = Math.floor(base + e);
        if (y >= 0 && y < h) dst[y * w + sx] = color(DOOR_SILL[e === 0 ? 1 : 0]);
      }
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.putImageData(out, 0, 0);
  return canvas;
}

type FloorAt = (sx: number, sy: number) => { gx: number; gy: number } | null;

/**
 * 돌린 바닥 윗면. 바닥은 칸마다 타일 하나(밝기 세 가지)이고 칸 변에 점선 줄눈, 군데군데 밝은 빛 줄, 나가는 문 앞에 어두운 매트가 있다.
 * - 타일 밝기: 그 보기 칸에 오는 월드 칸의 타일 밝기(그림에서 그 칸에 가장 많은 색). 돌기 전·후 같은 타일이 같은 밝기다.
 * - 줄눈과 벽 밑 걸레받이 조각: 좌우로 뒤집은 그림에서 가져온다(칸 격자가 좌우 대칭이라 픽셀 그대로 맞고, 뒤 변은 뒤 변으로 간다).
 *   뒤집은 자리가 매트·빛 줄이면 위아래로 뒤집은 자리의 줄눈을 쓴다.
 * - 빛 줄과 매트: 월드 칸을 따라 실제로 돌린 자리의 픽셀(180도는 픽셀 그대로, 90·270도는 가장 가까운 점).
 */
function* paintFloor(src: Uint32Array, dst: Uint32Array, w: number, r: number, floorAt: FloorAt): Generator<void, void, void> {
  const lum = (v: number) => ((v & 255) * 3 + ((v >>> 8) & 255) * 6 + ((v >>> 16) & 255)) / 10;
  // 바닥 색 세기: 가장 많은 세 색이 타일 밝기다.
  const counts = new Map<number, number>();
  const cellOf = new Int16Array(src.length).fill(-1);
  for (let sy = WALL_H; sy <= WALL_H + SIZE * 16; sy++) {
    for (let sx = 0; sx < w; sx++) {
      const cell = floorAt(sx, sy);
      if (!cell) continue;
      const v = src[sy * w + sx];
      counts.set(v, (counts.get(v) ?? 0) + 1);
      cellOf[sy * w + sx] = Math.min(SIZE - 1, Math.floor(cell.gx)) + Math.min(SIZE - 1, Math.floor(cell.gy)) * SIZE;
    }
  }
  const tones = new Set([...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([v]) => v));
  const toneMin = Math.min(...[...tones].map(lum));
  const toneMax = Math.max(...[...tones].map(lum));
  const blue = (v: number) => ((v >>> 16) & 255) > (v & 255) + 4;
  const isStreak = (v: number) => lum(v) > toneMax;
  const isMat = (v: number) => lum(v) < 130 && blue(v);
  const isEdgeBit = (v: number) => lum(v) < 130 && !blue(v);
  const isGrout = (v: number) => !blue(v) && lum(v) >= 130 && lum(v) < toneMin;
  // 월드 칸마다 타일 밝기(그 칸에서 가장 많은 타일 색)
  const tally = Array.from({ length: SIZE * SIZE }, () => new Map<number, number>());
  for (let i = 0; i < src.length; i++) {
    const c = cellOf[i];
    if (c < 0 || !tones.has(src[i])) continue;
    tally[c].set(src[i], (tally[c].get(src[i]) ?? 0) + 1);
  }
  const fallback = [...tones][0];
  const tone = tally.map((t) => [...t].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback);
  yield;
  const edge = 1 / 32;
  const clamp = (v: number) => Math.min(SIZE - edge, Math.max(edge, v));
  const bottom = 2 * WALL_H + SIZE * 16 - 1;
  for (let sy = WALL_H; sy <= WALL_H + SIZE * 16; sy++) {
    for (let sx = 0; sx < w; sx++) {
      const cell = floorAt(sx, sy);
      if (!cell) continue;
      const { gx, gy } = cell;
      // 보기 칸 → 월드 칸(방 안 좌표)
      const wx = clamp(r === 1 ? gy : r === 2 ? SIZE - gx : SIZE - gy);
      const wy = clamp(r === 1 ? SIZE - gx : r === 2 ? SIZE - gy : gx);
      const turned = r === 2 ? src[(bottom - sy) * w + (w - 1 - sx)] : src[Math.floor(WALL_H + (wx + wy) * 8) * w + Math.floor(CX + (wx - wy) * 16)];
      let v: number;
      if (isMat(turned) || isStreak(turned)) v = turned;
      else {
        let m = src[sy * w + (w - 1 - sx)];
        if (isMat(m) || isStreak(m)) m = src[(bottom - sy) * w + sx];
        v = isGrout(m) || isEdgeBit(m) ? m : tone[Math.min(SIZE - 1, Math.floor(wx)) + Math.min(SIZE - 1, Math.floor(wy)) * SIZE];
      }
      dst[sy * w + sx] = v;
    }
    if ((sy - WALL_H) % ROWS === ROWS - 1) yield;
  }
}

/** 다 구운 그림(한 번에). 처음 쓰는 방향이라 기다릴 수 없을 때 */
export function paintLobby(r: number, n: number) {
  const job = paintLobbyJob(r, n);
  for (;;) {
    const next = job.next();
    if (next.done) return next.value;
  }
}
