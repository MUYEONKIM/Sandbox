import { botNext } from '../../game/tripBot';
import { tripCanItem, tripPlay, type TripRules, type TripState } from '../../game/tripRules';

/**
 * 화면의 저절로가 물건을 아끼는 법(2026-12-31). 셈하는 것은 tripBot이고 균형 시험도 그것을 쓰므로, 아끼는 것은 여기서만 한다.
 * 짜 볼 때는 물건이 없는 셈으로 하고(sparing), 회복하는 물건 하나만 정말 위험할 때 끼워 넣는다(autoNext). 다른 물건은 쓰지 않는다.
 */
export const sparing = (r: TripRules): TripRules => ({ ...r, items: [] });
/** 이 아래로 떨어진 사람만 돌본다(최대 체력의 몫) */
const LOW = 0.3;

/** 남은 plan대로 이번 차례를 마쳤을 때 who가 서 있는지 */
function stands(r: TripRules, s: TripState, plan: readonly string[], who: string) {
  const t = structuredClone(s);
  const rest = [...plan];
  for (let m = ''; t.phase === 'fight' && m !== 't'; ) tripPlay(r, t, (m = botNext(r, t, rest)));
  return t.party.some((p) => p.id === who && p.hp > 0);
}
/** 다음에 할 것. 체력이 30% 아래인 사람이 이대로면 이번 차례에 쓰러지고 약을 쓰면 버틸 때만 약이 먼저다 */
export function autoNext(r: TripRules, s: TripState, plan: string[]): string {
  for (const p of s.party) {
    if (p.hp <= 0 || p.hp >= p.max * LOW) continue;
    const it = r.items?.find((x) => x.heal && tripCanItem(r, s, x.id, p.id));
    if (!it || stands(r, s, plan, p.id)) continue;
    const m = `i:${it.id}:${p.id}`;
    const t = structuredClone(s);
    tripPlay(r, t, m);
    if (stands(r, t, plan, p.id)) return m;
  }
  return botNext(r, s, plan);
}
