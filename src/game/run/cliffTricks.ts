import type { LandTricks } from './trick';

/** 벼랑길의 기믹 */
export const CLIFF_TRICKS: LandTricks = {
  make(desk) {
    const { spots, kind } = desk;
    // 솟는 바람을 두 번 갈아타야 닿는 턱의 상자. 타는 것은 runCell.ts가 한다.
    if (kind === 'chest' && spots.lift) return { lucky: () => true };
    return null;
  },
};
