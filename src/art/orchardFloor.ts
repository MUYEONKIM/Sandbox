import { projectView } from '../iso';
import { ORCHARD_PLOTS, type OrchardCell } from '../game/orchardPlan';
import type { HillView } from '../game/terrain';
import { sprite } from './sprites';

/** 밑동의 흙, 말뚝, 낙엽과 벌통 받침은 바닥을 구울 때만 찍는다. */
export function paintOrchardFloor(ctx: CanvasRenderingContext2D, left: number, view: HillView, snow: boolean) {
  const beds = sprite('orchard/place/beds');
  const stamp = ({ x, y }: OrchardCell, frame: number) => {
    const cell = view.cellOf(x, y)!;
    const p = projectView(cell.vx, cell.vy);
    ctx.drawImage(beds, frame * 64, snow ? 32 : 0, 64, 32, p.x - left - 32, p.y - 8, 64, 32);
  };
  for (const { plot, slots, water, hives } of ORCHARD_PLOTS) {
    slots.forEach((slot, i) => stamp(slot, (plot * 5 + i) % 6));
    stamp(water, 6);
    for (const hive of hives) stamp(hive, 7);
  }
}
