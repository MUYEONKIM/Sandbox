import type { LandTricks } from './trick';

/** 늪의 기믹. 못의 무리는 물 칸에 있어 물가의 터처럼 잠겨 기다린다 */
export const MARSH_TRICKS: LandTricks = {
  make: () => null,
  roam: (spots) => (spots.ripple ? { lurk: true } : undefined),
};
