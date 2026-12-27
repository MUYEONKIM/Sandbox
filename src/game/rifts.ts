import { hash2 } from '../art/pixels';

/**
 * 땅의 틈(HillMap.outland.rifts): 꺾인 선과 반폭(칸). 맵 안에서는 글자 지도의 빈 칸이 틈이고, 맵 밖에서는 이 선을 따라 이어진다.
 * 그림에만 쓴다. 걷는 규칙은 글자 지도의 빈 칸이 정한다.
 */
export interface Rift {
  points: readonly (readonly [x: number, y: number])[];
  half: number;
}

/** 점에서 꺾인 선까지의 거리(칸) */
export function lineGap(points: readonly (readonly [number, number])[], px: number, py: number) {
  let best = Infinity;
  if (points.length === 1) return Math.hypot(px - points[0][0], py - points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1];
    const dx = points[i][0] - ax;
    const dy = points[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return best;
}

/** 칸 (x, y)가 틈인지. inside면 글자 지도 안의 빈 칸이라 조금 넉넉히 본다(칸은 지도가 이미 정했다). */
export function riftAt(rifts: readonly Rift[], x: number, y: number, inside: boolean) {
  const more = inside ? 1 : (hash2(x * 3 + 7, y * 5 + 11) - 0.5) * 0.7;
  return rifts.some(({ points, half }) => lineGap(points, x + 0.5, y + 0.5) < half + more);
}
