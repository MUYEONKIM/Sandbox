import { depthOf } from '../../iso';
import type { LandTricks, TrickDesk } from './trick';

/** 숲의 기믹. 통나무를 매단 아치는 그 밑에 선 큰 강적보다 뒤에 그린다: 칸의 깊이대로면 두 방향에서 강적이 반 넘게 가린다. 아치의 그림을 바꾸면 다시 부른다 */
function behindFoe({ host, spots }: TrickDesk) {
  const { log, foe } = spots;
  if (!log || !foe) return;
  const most = depthOf(...foe.at) - 1;
  for (const image of host.prop(...log.at)?.images() ?? []) if (image.depth > most) image.setDepth(most);
}

export const FOREST_TRICKS: LandTricks = {
  make(desk) {
    if (desk.spots.log) {
      behindFoe(desk);
      desk.host.onTurn(() => desk.alive() && behindFoe(desk));
    }
    return null;
  },
};
