/**
 * 돌이 깨진 조각의 가면(clip-path). 이웃한 조각은 같은 금을 나눠 갖고, 금은 들쭉날쭉하다. 몇몇은 옆이나 아래와 한 덩어리다.
 * 크기마다 한 번만 만들어 두고 쓴다.
 */
export interface Piece {
  clip: string;
  /** 가운데와 금 위의 한 점(그림의 %) */
  x: number;
  y: number;
  edge: [number, number];
}
type P = [number, number];
const made = new Map<string, Piece[]>();
export function shardsOf(cols: number, rows: number): Piece[] {
  const key = `${cols}x${rows}`;
  const old = made.get(key);
  if (old) return old;
  let seed = cols * 97 + rows * 31;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  const wide = 100 / cols;
  const high = 100 / rows;
  const knot = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols + 1 }, (_, c): P => [c === 0 ? -3 : c === cols ? 103 : (c + rnd() * 0.36) * wide, r === 0 ? -3 : r === rows ? 103 : (r + rnd() * 0.36) * high]));
  /** 두 매듭 사이의 금: 가운데를 거듭 밀어 꺾는다. 끝 점은 넣지 않는다 */
  const crack = (a: P, b: P): P[] => {
    let line = [a, b];
    for (let k = 0, by = 0.36; k < 3; k++, by *= 0.75) line = line.flatMap((p, i) => {
      const q = line[i + 1];
      if (!q) return [p];
      const t = 0.5 + rnd() * 0.18;
      const s0 = rnd();
      const s = Math.sign(s0) * (0.45 + 0.55 * Math.abs(s0)) * by;
      return [p, [p[0] + (q[0] - p[0]) * t - ((q[1] - p[1]) * s * wide) / high, p[1] + (q[1] - p[1]) * t + ((q[0] - p[0]) * s * high) / wide] as P];
    });
    return line.slice(0, -1);
  };
  const across = knot.map((row) => row.slice(0, -1).map((p, c) => [...crack(p, row[c + 1]), row[c + 1]]));
  const along = knot.slice(0, -1).map((row, r) => row.map((p, c) => [...crack(p, knot[r + 1][c]), knot[r + 1][c]]));
  const go = (line: P[]) => line.slice(0, -1);
  const back = (line: P[]) => [...line].reverse().slice(0, -1);
  const list: Piece[] = [];
  const used = new Set<number>();
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (used.has(r * cols + c)) continue;
      const roll = rnd();
      const right = roll > 0.35 && c + 1 < cols && !used.has(r * cols + c + 1);
      const below = !right && roll < -0.4 && r + 1 < rows;
      if (right) used.add(r * cols + c + 1);
      if (below) used.add((r + 1) * cols + c);
      const c1 = right ? c + 2 : c + 1;
      const r1 = below ? r + 2 : r + 1;
      const ring = [...go(across[r][c]), ...(right ? go(across[r][c + 1]) : []), ...go(along[r][c1]), ...(below ? go(along[r + 1][c1]) : []), ...(right ? back(across[r1][c + 1]) : []), ...back(across[r1][c]), ...(below ? back(along[r + 1][c]) : []), ...back(along[r][c])];
      const side = r1 < rows ? across[r1][c] : across[r][c];
      list.push({ clip: `polygon(${ring.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join()})`, x: ((c + c1) / 2) * wide, y: ((r + r1) / 2) * high, edge: side[4] });
    }
  made.set(key, list);
  return list;
}
