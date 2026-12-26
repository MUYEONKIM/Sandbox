import { tripUp, type TripFoe, type TripState } from '../../game/tripRules';
import type { TripRun } from './run';

/** 누구에게 쓸지 미리 골라 둔다(누르기를 줄이는 화면의 편의이고 규칙이 아니다). */

/** 공격할 적: 끊을 수 있는 큰 공격을 예고한 적, 없으면 체력과 방패를 합쳐 가장 적게 남은 적 */
export function aimFoe(R: TripRun): number {
  const foes = R.fight!.foes;
  const live = R.foes();
  const big = live.filter((i) => foes[i].brk > 0);
  const left = (f: TripFoe) => f.hp + f.shield;
  return (big.length ? big : live).reduce((a, b) => (left(foes[b]) < left(foes[a]) ? b : a));
}

/** 도울 사람: 회복은 가장 많이 다친 사람, 힘 보태기는 아직 움직이지 않은 사람 가운데 피해가 가장 큰 사람 */
export function aimAlly(R: TripRun, id: string): string {
  const s = R.s;
  const k = R.skill(id);
  const up = tripUp(s);
  if (k.heal) return up.reduce((a, b) => (b.max - b.hp > a.max - a.hp ? b : a)).id;
  const energy = s.fight!.energy - k.cost;
  const worth = (h: TripState['party'][number]) => {
    if (h.acted || h.id === k.who) return -1;
    const list = R.rules.heroes[h.id].skills.map((q) => R.skill(q)).filter((q) => q.dmg && q.cost <= energy);
    return Math.max(0, ...list.map((q) => q.hits * 10 + q.dmg));
  };
  const best = up.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  return worth(best) > 0 ? best.id : k.who;
}

/**
 * 이번 차례에 쓸 수 있는 기술이 하나만 남았으면 그 기술(기력은 다음 차례로 넘어가지 않는다).
 * 대신 맞기는 위험할 수 있어 저절로 쓰지 않는다.
 */
export function lastSkill(R: TripRun): string | null {
  if (R.over || !R.s.party.some((h) => h.acted)) return null;
  const can = R.s.party.flatMap((h) => R.rules.heroes[h.id].skills).filter((id) => R.canUse(id));
  return can.length === 1 && !R.skill(can[0]).cover ? can[0] : null;
}
