import type Phaser from 'phaser';
import { projectView } from '../iso';
import { HIDE_REACH, TERRACE, type HillView, type HillViewCell } from './terrain';
import { uvOf, type ReliefQuad } from './turnMotion';

/**
 * 언덕 맵의 화면 회전 애니메이션(2026-12-19, turnMotion.ts 'relief'): 높은 땅의 윗면·비탈·절벽을 사각형으로 나눈다.
 * 바닥 그림은 예전처럼 마름모 한 장으로 비틀고, 그 위에 이 사각형들을 낮은 단부터 얹는다. 윗면은 자기보다 높은 것만 가릴 수 있어
 * (낮은 단의 면 → 낮은 단의 윗면 → 높은 단의 면 → 높은 단의 윗면) 차례가 도는 내내 같고 매 프레임 줄 세울 일이 없다.
 */

/** 칸 안 자리 (u, v)의 높이(px). 돌계단도 비탈처럼 고르게 본다. */
function lift(c: HillViewCell, u: number, v: number) {
  const along = c.dx ? (c.dx > 0 ? u : 1 - u) : c.dy ? (c.dy > 0 ? v : 1 - v) : 0;
  return (c.level + along) * TERRACE;
}

const isFlat = (c: HillViewCell) => !c.dx && !c.dy;
const floorCell = (vx: number, vy: number): HillViewCell => ({ vx, vy, x: vx, y: vy, level: 0, dx: 0, dy: 0, stairs: false, water: false, deck: 0, arch: false, hollow: false });

/** 앞의 더 높은 칸에 조금이라도 가려져 바닥 그림에 제 무늬가 온전히 없는 칸인지 */
function hidden(view: HillView, c: HillViewCell) {
  const mine = lift(c, 0.5, 0.5);
  for (let j = 0; j <= HIDE_REACH; j++) {
    for (let i = Math.max(0, j - 1); i <= Math.min(HIDE_REACH, j + 1); i++) {
      if (!i && !j) continue;
      const h = view.at(c.vx + i, c.vy + j);
      if (!h) continue;
      const drop = view.top(h) - mine;
      if (drop > 0 && 8 * (i + j) - drop < 14) return true;
    }
  }
  return false;
}

/** 흔들다리 칸의 다리 바닥 */
function deckQuad(c: HillViewCell, uv: (vx: number, vy: number, h: number) => number[]): ReliefQuad {
  const corners: [number, number][] = [[0, 0], [0, 1], [1, 0], [1, 1]];
  const h = c.deck * TERRACE;
  return { at: corners.map(([u, v]) => projectView(c.vx + u, c.vy + v)), lift: corners.map(() => h), uv: corners.flatMap(([u, v]) => uv(c.vx + u, c.vy + v, h)) };
}

interface Face {
  a: { vx: number; vy: number };
  b: { vx: number; vy: number };
  /** 윗변 두 끝, 아랫변 두 끝의 높이 */
  top: [number, number];
  low: [number, number];
}

/** 칸의 앞 왼쪽(side 0)·앞 오른쪽(side 1) 면. 드러난 높이가 없으면 null */
function faceOf(view: HillView, c: HillViewCell, side: 0 | 1): Face | null {
  const n = view.at(c.vx + side, c.vy + 1 - side) ?? floorCell(c.vx + side, c.vy + 1 - side);
  const top: [number, number] = side ? [lift(c, 1, 1), lift(c, 1, 0)] : [lift(c, 0, 1), lift(c, 1, 1)];
  const low: [number, number] = side ? [lift(n, 0, 1), lift(n, 0, 0)] : [lift(n, 0, 0), lift(n, 1, 0)];
  if (top[0] - low[0] < 0.5 && top[1] - low[1] < 0.5) return null;
  const { vx, vy } = c;
  return side ? { a: { vx: vx + 1, vy: vy + 1 }, b: { vx: vx + 1, vy }, top, low } : { a: { vx, vy: vy + 1 }, b: { vx: vx + 1, vy: vy + 1 }, top, low };
}

/** 바닥 그림(왼쪽 끝 = 월드 left) 위에 얹을 높은 땅의 사각형들. 지금 보기 = view.r */
export function reliefQuads(view: HillView, left: number, frame: Phaser.Textures.Frame): ReliefQuad[] {
  const n = view.hill.size;
  const uv = (vx: number, vy: number, h: number) => {
    const p = projectView(vx, vy);
    return uvOf(frame, p.x - left, p.y - h);
  };
  const quads: ReliefQuad[][] = [];
  const group = (g: number) => (quads[g] ??= []);
  /** 보기 칸 사각형 [x0, x1) × 한 줄의 윗면. from이 있으면 무늬를 그 칸에서 가져온다. */
  const top = (c: HillViewCell, x1: number, from: HillViewCell | null) => {
    const { vx: x0, vy } = c;
    const corners: [number, number][] = [[x0, vy], [x0, vy + 1], [x1, vy], [x1, vy + 1]];
    const h = corners.map(([x, y]) => lift(c, x - x0 > 0 ? 1 : 0, y - vy));
    const t = from ?? c;
    const skin = from ? lift(from, 0.5, 0.5) : 0;
    group(isFlat(c) ? c.level * 2 : c.level * 2 + 1).push({
      at: corners.map(([x, y]) => projectView(x, y)),
      lift: h,
      uv: corners.flatMap(([x, y], i) => uv(x - x0 + t.vx, y - vy + t.vy, from ? skin : h[i])),
    });
  };
  /** 가까운 곳의 다 보이는 같은 단 칸 */
  const skinFor = (c: HillViewCell) => {
    for (let d = 1; d < 9; d++) {
      for (const [dx, dy] of [[-d, -d], [-d, 0], [0, -d], [d, 0], [0, d], [d, d]]) {
        const s = view.at(c.vx + dx, c.vy + dy);
        if (s && isFlat(s) && s.level === c.level && !hidden(view, s)) return s;
      }
    }
    return c;
  };
  for (let vy = 0; vy < n; vy++) {
    for (let vx = 0; vx < n; vx++) {
      const c = view.at(vx, vy);
      if (!c) continue;
      // 흔들다리는 얇은 판 하나로 옮긴다(밑은 물 그대로).
      if (c.deck) group(c.deck * 2).push(deckQuad(c, uv));
      const covered = hidden(view, c);
      if (!isFlat(c)) {
        // 보는 사람 쪽으로 오르는 비탈은 거의 옆을 보여 무늬가 납작하다: 둘레 칸 무늬를 쓴다.
        top(c, vx + 1, covered || c.dx > 0 || c.dy > 0 ? skinFor(c) : null);
        continue;
      }
      if (covered) {
        top(c, vx + 1, skinFor(c));
        continue;
      }
      if (!c.level) continue;
      let end = vx + 1;
      for (; end < n; end++) {
        const m = view.at(end, vy);
        if (!m || !isFlat(m) || m.level !== c.level || hidden(view, m)) break;
      }
      top(c, end, null);
      vx = end - 1;
    }
  }
  // 절벽 면: 한 줄로 이어진 같은 높이의 면은 사각형 하나로 잇는다. 뒤의 것부터 넣는다.
  const faces: { face: Face; y: number }[] = [];
  for (const side of [0, 1] as const) {
    for (let line = 0; line < n; line++) {
      let run: Face | null = null;
      for (let k = 0; k < n; k++) {
        const c = view.at(side ? line : k, side ? k : line);
        const f = c && view.top(c) ? faceOf(view, c, side) : null;
        const level = c && f && isFlat(c) && f.low[0] === f.low[1];
        if (run && level && run.top[0] === f.top[0] && run.low[0] === f.low[0]) {
          // 앞 왼쪽 면은 b가, 앞 오른쪽 면은 a가 앞으로 나온다.
          if (side) run.a = f.a;
          else run.b = f.b;
          continue;
        }
        run = f;
        if (f) faces.push({ face: f, y: f.a.vx + f.a.vy + f.b.vx + f.b.vy });
        if (!level) run = null;
      }
    }
  }
  faces.sort((p, q) => p.y - q.y);
  for (const { face } of faces) {
    const { a, b, top: t, low } = face;
    const pa = projectView(a.vx, a.vy);
    const pb = projectView(b.vx, b.vy);
    group(Math.ceil(Math.max(t[0], t[1]) / TERRACE) * 2 - 1).push({
      at: [pa, pa, pb, pb],
      lift: [t[0], low[0], t[1], low[1]],
      uv: [...uv(a.vx, a.vy, t[0]), ...uv(a.vx, a.vy, low[0]), ...uv(b.vx, b.vy, t[1]), ...uv(b.vx, b.vy, low[1])],
    });
  }
  return quads.flat().filter(Boolean);
}

/** 뒤를 가리는 칸 하나의 윗면과 앞 두 면. frame은 그 칸이 담긴 그림이고 (left, top)은 그 그림의 왼쪽 위 월드 자리다(hillLayer.ts). */
export function coverQuads(view: HillView, c: HillViewCell, frame: Phaser.Textures.Frame, left: number, top: number): ReliefQuad[] {
  const uv = (vx: number, vy: number, h: number) => {
    const q = projectView(vx, vy);
    return uvOf(frame, q.x - left, q.y - h - top);
  };
  if (c.deck) return [deckQuad(c, uv)];
  const corners: [number, number][] = [[0, 0], [0, 1], [1, 0], [1, 1]];
  const quads: ReliefQuad[] = [
    {
      at: corners.map(([u, v]) => projectView(c.vx + u, c.vy + v)),
      lift: corners.map(([u, v]) => lift(c, u, v)),
      uv: corners.flatMap(([u, v]) => uv(c.vx + u, c.vy + v, lift(c, u, v))),
    },
  ];
  for (const side of [0, 1] as const) {
    const f = faceOf(view, c, side);
    if (!f) continue;
    const a = projectView(f.a.vx, f.a.vy);
    const b = projectView(f.b.vx, f.b.vy);
    quads.push({
      at: [a, a, b, b],
      lift: [f.top[0], f.low[0], f.top[1], f.low[1]],
      uv: [...uv(f.a.vx, f.a.vy, f.top[0]), ...uv(f.a.vx, f.a.vy, f.low[0]), ...uv(f.b.vx, f.b.vy, f.top[1]), ...uv(f.b.vx, f.b.vy, f.low[1])],
    });
  }
  return quads;
}
