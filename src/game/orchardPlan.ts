export interface OrchardCell { x: number; y: number }
export interface OrchardPlot {
  plot: number;
  slots: OrchardCell[];
  water: OrchardCell;
  hives: OrchardCell[];
}

export const ORCHARDIST = { x: 25, y: 22 };
export const ORCHARD_ENTRY = { x: 50, y: 27 };
export const ORCHARD_PLOTS: OrchardPlot[] = [];

// 마당에 가까운 줄부터 네 자리씩 연다.
for (const y of [11, 18, 32]) {
  for (const x of [5, 21, 37]) {
    if (x === 21 && y === 18) continue;
    const dy = y === 11 ? -1 : 1;
    const row = y - 2 * dy;
    ORCHARD_PLOTS.push({
      plot: ORCHARD_PLOTS.length + 1,
      slots: Array.from({ length: 12 }, (_, i) => ({
        x: x + (i % 4) * 3, y: y + Math.floor(i / 4) * dy * 3,
      })),
      water: { x: x + 2, y: row },
      hives: [6, 7, 8].map(dx => ({ x: x + dx, y: row })),
    });
  }
}

export const ORCHARD_BLOCKS = ORCHARD_PLOTS.flatMap(({ slots, water, hives }) => [...slots, water, ...hives]);
