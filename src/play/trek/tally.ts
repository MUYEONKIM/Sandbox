import { tripPlay, type TripRules } from '../../game/tripRules';
import type { TrekFought } from '../../net/trek';

/** 방금 싸움에서 한 사람이 한 것: 때린 것, 막은 것, 고친 것 */
export interface Deed {
  hit: number;
  held: number;
  healed: number;
}

/**
 * 서버는 전투의 끝 모습만 안다. 고른 것을 처음부터 되풀이해서 사람마다 한 것을 센다(한 판에 몇 ms).
 * 막은 것은 방패가 받은 피해이고, 방패를 준 사람의 몫이다(누가 주었는지 모르면 그 방패를 든 사람). 고친 것은 기술을 쓴 사람의 몫이다.
 */
export function tallyOf(rules: TripRules, { first, moves }: TrekFought): Record<string, Deed> {
  const out: Record<string, Deed> = {};
  const of = (id: string) => (out[id] ??= { hit: 0, held: 0, healed: 0 });
  const state = structuredClone(first);
  for (const p of state.party) if (p.hp > 0) of(p.id);
  /** 그 사람의 방패를 마지막에 준 사람 */
  const giver: Record<string, string> = {};
  try {
    for (const move of moves) {
      let by: string | null = null;
      if (move === 't') for (const id in giver) if (!state.party.some((p) => p.id === id && p.shield > 0)) delete giver[id];
      for (const e of tripPlay(rules, state, move)) {
        if (e.e === 'use') by = e.who;
        else if (e.e === 'foeHit' && out[e.by]) of(e.by).hit += e.n;
        else if (e.e === 'heal' && by) of(by).healed += e.n;
        else if (e.e === 'shield' && by) giver[e.who] = by;
        else if (e.e === 'hurt' && e.block > 0 && out[e.who]) of(giver[e.who] ?? e.who).held += e.block;
      }
    }
  } catch {
    // 값이 바뀐 뒤의 옛 싸움은 끝까지 되풀이되지 않는다: 센 데까지만 보인다
  }
  return out;
}
