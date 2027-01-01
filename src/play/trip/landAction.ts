import { botAfter, botNext } from '../../game/tripBot';
import { tripCanUse, tripFoes, tripHeat, tripPlay, tripSips, tripSkill, tripStrike, type TripRules, type TripState } from '../../game/tripRules';

export interface LandAction {
  id: string;
  at?: string;
  kind: 'scale' | 'heat' | 'brand' | 'leech' | 'break';
}

/** 표시를 그릴 때 고른 상대까지 기억한다. 누른 뒤에 평소의 자동 조준으로 바뀌면 안 된다. */
function candidates(r: TripRules, s: TripState, cells: readonly string[]): LandAction[] {
  const f = s.fight!;
  const scale = f.scale;
  if (scale !== undefined && f.foes[scale].hp > 0) {
    let best: LandAction | undefined;
    let high = 0;
    for (const p of s.party) {
      const { skills, special } = r.heroes[p.id];
      for (const id of special ? [...skills, special] : skills) {
        if (!tripCanUse(r, s, id)) continue;
        const k = tripSkill(r, s, id);
        if (!k.dmg || (k.to !== 'foe' && k.to !== 'foes')) continue;
        const hit = tripStrike(r, s, id, scale);
        const n = hit.hits.reduce((a, b) => a + b, hit.flash);
        if (n > high) {
          high = n;
          best = { kind: 'scale', id, at: k.to === 'foe' ? String(scale) : undefined };
        }
      }
    }
    return best ? [best] : [];
  }
  const step = r.steps[s.step];
  const heat = step.heat && f.heat ? tripHeat(r, s) : null;
  const burn = heat?.erupts && heat.party.find((p) => p.n && !p.hp);
  const verdict = f.brand && tripFoes(s).find(({ f }) => !f.broken && r.foes[f.kind].moves[f.move].t === 'verdict');
  const cup = step.sip && tripSips(r, s)?.find((x) => x.big && x.lost > 0);
  const who = burn ? burn.who : verdict ? f.brand : cup ? f.foes[cup.i].at : null;
  if (!who) return [];
  const out: LandAction[] = [];
  for (const id of cells) {
    if (!tripCanUse(r, s, id)) continue;
    const k = tripSkill(r, s, id);
    const at = k.to === 'ally' ? who : undefined;
    if (burn) {
      if (!k.dmg) out.push({ kind: 'heat', id, at });
      continue;
    }
    const guards = k.shield && (k.to === 'allies' || k.to === 'ally' || k.who === who);
    if (guards && k.to !== 'foe') out.push({ kind: verdict ? 'brand' : 'leech', id, at });
    else if (cup && k.dmg && (k.to === 'foe' || k.to === 'foes')) {
      const copy = structuredClone(s);
      const target = k.to === 'foe' ? String(cup.i) : undefined;
      tripPlay(r, copy, `a:${id}${target === undefined ? '' : ':' + target}`);
      if (copy.fight?.foes[cup.i].broken) out.push({ kind: 'break', id, at: target });
    }
  }
  return out;
}

/** 한 번에 한 후보만 잰다. 아무것도 누르지 않은 쪽은 shelter처럼 세 배 더 이어 본다. */
export function* landAction(rules: TripRules, state: TripState, cells: readonly string[], plan: readonly string[]): Generator<void, LandAction | undefined> {
  const f = state.fight!;
  const step = rules.steps[state.step];
  if (step.scale && f.scale === undefined) return;
  if (step.heat && !f.heat) return;
  if (step.brand && !f.brand) return;
  if (step.sip || step.brand) {
    const move = step.sip ? 'drink' : 'verdict';
    if (!tripFoes(state).some(({ i, f: foe }) => !foe.broken && !f.fx?.[i]?.delay && foe.stamp !== 3 && rules.foes[foe.kind].moves[foe.move].t === move)) return;
  }
  const r = { ...rules, items: [] };
  const s = structuredClone(state);
  const list = candidates(r, s, cells);
  if (!list.length) return;
  // 그대로 두어도 공격을 끊거나 쓰러뜨린다면 방패를 권하지 않는다.
  if (list[0].kind !== 'scale') {
    const copy = structuredClone(s);
    const rest = [...plan];
    for (let m = ''; copy.phase === 'fight' && (m = botNext(r, copy, rest)) !== 't'; ) tripPlay(r, copy, m);
    if (copy.phase !== 'fight') return;
    const events = tripPlay(r, copy, 't');
    if (list[0].kind === 'heat') {
      if (!events.some((e) => e.e === 'erupt') || !events.some((e) => e.e === 'down')) return;
    } else if (list[0].kind === 'brand') {
      if (!events.some((e) => e.e === 'verdict') || !events.some((e) => e.e === 'down' && e.who === s.fight!.brand)) return;
    } else if (!events.some((e) => e.e === 'sip' && e.big)) return;
  }
  let high = -Infinity;
  let best: LandAction | undefined;
  for (const action of list) {
    const { id, at } = action;
    const value = botAfter(r, s, [`a:${id}${at === undefined ? '' : ':' + at}`], 12);
    if (value > high) {
      best = action;
      high = value;
    }
    yield;
  }
  for (let i = 0; i < 3; i++) {
    if (botAfter(r, s, [], 12) > high) return;
    yield;
  }
  return best;
}
