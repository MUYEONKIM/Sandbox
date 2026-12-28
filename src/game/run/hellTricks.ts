import { lordOn, peek } from './peek';
import type { LandTricks, Trick, TrickDesk } from './trick';

/** 좁은 화면에서는 들어설 때 상자들의 한가운데를 먼저 보인다 */
function chestsOn(desk: TrickDesk, chests: readonly { at: readonly [number, number] }[]): Trick {
  const xs = chests.map(({ at }) => at[0]);
  const ys = chests.map(({ at }) => at[1]);
  const center = { x: (Math.min(...xs) + Math.max(...xs) + 1) / 2, y: (Math.min(...ys) + Math.max(...ys) + 1) / 2 };
  return { focus: () => center, ...peek(desk), destroy: () => undefined };
}

/** 담으로 둘린 잿빛 도시의 기믹 */
export const HELL_TRICKS: LandTricks = {
  make(desk) {
    const { kind, spots } = desk;
    if ((kind === 'boss' || kind === 'elite') && spots.foe) return lordOn(desk);
    if (kind === 'chest' && spots.chests) return chestsOn(desk, spots.chests);
    return null;
  },
};
