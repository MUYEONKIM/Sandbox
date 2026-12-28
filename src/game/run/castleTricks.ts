import { above, lordOn, peek } from './peek';
import type { LandTricks, Trick, TrickDesk } from './trick';

/** 군주와 나를 함께 담을 때 올려다보는 높이(px) */
const LORD_UP = 90;
/** 상자를 가운데에 둘 때 올려다보는 높이(px) */
const CHEST_UP = 16;

/** 복도 끝의 상자: 좁은 화면에서는 들어설 때 먼저 보이고, 그 뒤로는 평소의 자리를 담는다 */
function chestOn(desk: TrickDesk): Trick | null {
  const look = desk.opened ? null : peek(desk);
  if (!look) return null;
  const [x, y] = desk.spots.chests![0].at;
  return { ...look, focus: () => (look.gaze() > 0 ? above(x + 0.5, y + 0.5, CHEST_UP) : null) };
}

/** 옛 성의 기믹 */
export const CASTLE_TRICKS: LandTricks = {
  make(desk) {
    const { kind, spots } = desk;
    if (kind === 'boss' && spots.foe) return lordOn(desk, LORD_UP);
    if (kind === 'chest' && spots.halberds && spots.chests) return chestOn(desk);
    return null;
  },
};
