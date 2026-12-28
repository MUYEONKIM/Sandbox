import { lordOn, peek } from './peek';
import type { LandTricks } from './trick';

/** 여섯모 돌기둥 땅의 기믹. 지금은 좁은 화면에서 들어설 때 군주와 상자를 먼저 보이는 것만 있다 */
export const VOLCANO_TRICKS: LandTricks = {
  make(desk) {
    const { kind, spots } = desk;
    if ((kind === 'boss' || kind === 'elite') && spots.foe) return lordOn(desk);
    if (kind === 'chest' && spots.chests) {
      const [x, y] = spots.chests[0].at;
      return { focus: () => ({ x: x + 0.5, y: y + 0.5 }), ...peek(desk), destroy: () => undefined };
    }
    return null;
  },
};
