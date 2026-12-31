import type { RunNode } from '../../net/run';
import type { Point } from './roadInk';

/**
 * 갈림길 지도에서 칸의 자리(2026-12-27). 맨 위가 첫 층, 맨 아래가 군주다(2026-12-29). 층마다 왼쪽이나 오른쪽으로 조금씩 밀어, 그림끼리 겹치지 않고 이어진 길이 모두 보이는 자리를 찾는다.
 * 층의 차례대로 밀 자리의 값을 셈해 가장 나은 것을 고른다. 다 맞는 자리가 없으면 그림을 줄여 다시 찾는다.
 */
export interface Spot {
  /** 발이 닿는 곳 */
  at: Point;
  /** 그림의 높이 */
  size: number;
}
/** 표식이 차지하는 너비(높이에 견준 비율) */
const WIDE = 1.1;
/** 그림의 가운데(발에서 위로) */
export const MIDDLE = 0.42;
/** 길의 끝이 그림에서 떨어지는 거리 */
export const CLEAR = 0.52;
/** 길이 적어도 이만큼은 보인다(px) */
const SEEN = 24;
const SHIFTS = [0, -0.12, 0.12, -0.2, 0.2, -0.28, 0.28];
/** 판마다 다른 지도(mix)에서 더 멀리 밀어 볼 자리 */
const WIDER = [...SHIFTS, -0.36, 0.36];
const SQUEEZE = [1, 0.8];
const SIZES = [1, 0.9, 0.8, 0.7, 0.6];

/** 칸마다 늘 같은 어긋남(0~1) */
export const odd = (id: number, salt = 0) => {
  let h = Math.imul(id + 11, 2654435761) ^ Math.imul(salt + 3, 1597334677);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};

const mid = ({ at, size }: Spot): Point => [at[0], at[1] - size * MIDDLE];
/** 점에서 선분까지 */
function away([px, py]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
export const apart = (a: Spot, b: Spot) => Math.abs(a.at[0] - b.at[0]) >= ((a.size + b.size) / 2) * WIDE || Math.abs(mid(a)[1] - mid(b)[1]) >= (a.size + b.size) / 2;
/** 이어진 길에서 그림 밖으로 보이는 길이 */
export const seen = (a: Spot, b: Spot) => Math.hypot(mid(a)[0] - mid(b)[0], mid(a)[1] - mid(b)[1]) - (a.size + b.size) * CLEAR;

type Row = { spots: Spot[]; cost: number };
/** 이어지는 두 층(from에서 next로) 사이의 값: 겹치거나 길이 안 보이면 크게, 길이 다른 칸을 스치면 조금 */
function between(from: readonly RunNode[], a: Row, next: readonly RunNode[], b: Row): number {
  let cost = 0;
  for (const p of a.spots) for (const q of b.spots) if (!apart(p, q)) cost += 1000;
  from.forEach((n, i) => {
    for (const to of n.to) {
      const j = next.findIndex((u) => u.id === to);
      if (j < 0) continue;
      const p = a.spots[i];
      const q = b.spots[j];
      const free = seen(p, q);
      if (free < SEEN) cost += 1000;
      cost += Math.max(0, 46 - free) + Math.abs(p.at[0] - q.at[0]) * 0.02;
      a.spots.forEach((o, k) => k !== i && away(mid(o), mid(p), mid(q)) < o.size * 0.5 && (cost += 60));
      b.spots.forEach((o, k) => k !== j && away(mid(o), mid(p), mid(q)) < o.size * 0.5 && (cost += 60));
    }
  });
  return cost;
}

/** 두루마리의 크기: 너비에 따라 칸의 높이, 층 사이, 첫 층의 자리, 군주의 발밑이 정해진다. 높이는 화면과 상관없다 */
export interface Scroll {
  size: number;
  step: number;
  top: number;
  boss: number;
  /** 군주의 발이 닿는 높이. 그림의 둥근 바닥이 여기에 온다 */
  court: number;
}
export function scrollOf(W: number): Scroll {
  const [size, step, top, boss] = W < 600 ? [76, 164, 172, 132] : W < 700 ? [88, 172, 150, 146] : W < 900 ? [100, 198, 172, 176] : [108, 208, 176, 190];
  return { size, step, top, boss, court: top + step * 6 + boss + step * 0.62 };
}

export function roadSpots(road: readonly RunNode[], W: number, { size: most, step, top, boss, court }: Scroll, mix = 0): Map<number, Spot> {
  // mix가 있으면 판마다 좌우가 뒤집히고, 층마다 가려는 쪽이 있고, 칸마다 더 어긋난다. 겹치지 않게 하는 셈은 같다
  const flip = mix > 0 && odd(1, mix) < 0.5 ? -1 : 1;
  const [wide, high] = mix ? [0.24, 0.4] : [0.08, 0.16];
  const spread = W * (W < 600 ? 0.94 : W < 900 ? 0.86 : 0.78);
  const floors = Array.from({ length: 7 }, (_, f) => road.filter((n) => n.floor === f + 1).sort((a, b) => (a.col - b.col) * flip));
  let best: Row[] = [];
  let least = Infinity;
  for (const k of SIZES) {
    const size = most * k;
    const rows = floors.map((row, f) => {
      const y = top + step * f;
      const gap = spread / row.length;
      const out: Row[] = [];
      const want = mix ? (odd(f + 50, mix) - 0.5) * 0.7 : 0;
      for (const q of row.length === 2 ? SQUEEZE : [1])
        for (const s of mix ? WIDER : SHIFTS) {
          const spots = row.map((n, i): Spot => {
            const own = Math.min(size, gap / WIDE) * (n.kind === 'elite' ? 1.1 : 1);
            const x = W / 2 + gap * q * (i + 0.5 - row.length / 2) + gap * (s + (odd(n.id, mix) - 0.5) * wide);
            const edge = own * 0.66;
            return { at: [Math.min(W - edge, Math.max(edge, x)), y + (odd(n.id, 3 + mix) - 0.5) * step * high], size: own };
          });
          let cost = Math.abs(s - want) * (mix ? 60 : 6) + (1 - q) * 10;
          for (let i = 1; i < spots.length; i++) if (!apart(spots[i - 1], spots[i])) cost += 1000;
          out.push({ spots, cost });
        }
      return out;
    });
    // 위층부터 차례로: 이 자리에 오는 가장 싼 길
    let ways = rows[0].map((r) => ({ cost: r.cost, all: [r] }));
    for (let f = 1; f < 7; f++)
      ways = rows[f].map((r) => {
        let pick = ways[0];
        let low = Infinity;
        for (const w of ways) {
          const c = w.cost + between(floors[f - 1], w.all[f - 1], floors[f], r);
          if (c < low) [low, pick] = [c, w];
        }
        return { cost: low + r.cost, all: [...pick.all, r] };
      });
    const won = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
    if (won.cost < least) [least, best] = [won.cost, won.all];
    if (won.cost < 1000) break;
  }
  const out = new Map<number, Spot>();
  floors.forEach((row, f) => row.forEach((n, i) => out.set(n.id, best[f].spots[i])));
  for (const n of road) if (n.floor === 8) out.set(n.id, { at: [W / 2, court], size: boss });
  return out;
}
