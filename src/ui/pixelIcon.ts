/** 점 그림('#'이 칠한 칸) 하나를 칸마다 2px인 SVG로. 색은 글자색을 따른다. */
export function pixelIcon(rows: readonly string[]) {
  const w = rows[0].length;
  const cells = rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' ? [`M${x} ${y}h1v1h-1z`] : [])));
  return `<svg viewBox="0 0 ${w} ${rows.length}" width="${w * 2}" height="${rows.length * 2}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${cells.join('')}"/></svg>`;
}
