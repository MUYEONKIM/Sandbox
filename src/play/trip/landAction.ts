import { botNext, botWorth } from '../../game/tripBot';
import { tripCanUse, tripFoes, tripHeat, tripPlay, tripReach, tripGuard, tripUp, tripSkill, tripStrike, type TripRules, type TripState } from '../../game/tripRules';

export interface LandAction {
  id: string;
  at?: string;
  cool?: number;
  kind: 'scale' | 'heat' | 'brand' | 'leech' | 'break';
}

/** 칼은 추천 표시다. 누른 때에는 칼 없이도 같은 셈으로 공격을 고른다. */
export function scaleAttack(r: TripRules, state: TripState, scale: number, waiting: readonly LandAction[] = []): LandAction | undefined {
  const s = waiting.length ? structuredClone(state) : state;
  // 앞서 누른 비늘의 공격이 아직 나가지 않았으면 그 뒤에 남을 사람과 기력으로 고른다.
  for (const a of waiting) {
    if (!tripCanUse(r, s, a.id) || !s.fight!.foes[scale]?.hp) return;
    tripPlay(r, s, `a:${a.id}${a.at === undefined ? '' : ':' + a.at}`);
  }
  if (s.phase !== 'fight' || s.fight?.scale !== scale) return;
  const reach = tripReach(s);
  if (!reach.some((x) => x.i === scale)) return;
  const ids = s.party.flatMap((p) => {
    const { skills, special } = r.heroes[p.id];
    return special ? [...skills, special] : skills;
  });
  if (r.pair) ids.push(r.pair.id);
  let best: LandAction | undefined;
  let high = 0;
  for (const id of ids) {
    if (!tripCanUse(r, s, id)) continue;
    const k = tripSkill(r, s, id);
    if (!k.dmg || (k.to !== 'foe' && k.to !== 'foes' && !(k.to === 'random' && reach.length === 1))) continue;
    const hit = tripStrike(r, s, id, scale);
    const n = hit.hits.reduce((a, b) => a + b, hit.flash);
    if (n > high) {
      high = n;
      best = { kind: 'scale', id, at: k.to === 'foe' ? String(scale) : undefined };
    }
  }
  return best;
}

/** 판결과 들이켜기는 앞에 서기, 장비와 특성까지 적용한 뒤의 결과를 견준다. */
function danger(r: TripRules, s: TripState, brand?: string) {
  if (s.phase !== 'fight') return 0;
  const events = tripPlay(r, s, 't');
  if (brand) {
    // 줄였어도 쓰러진다면 지켰다고 알리지 않는다.
    const p = s.party.find((h) => h.id === brand)!;
    return p.max - p.hp;
  }
  return events.reduce((sum, e) => sum + (e.e === 'sip' && e.big ? e.n : 0), 0);
}

/** 기술 하나를 쓴 직후의 변화만 확인한다. 아직 쓰지 않은 나머지 자동 기술에 기대지 않는다. */
export function* landAction(rules: TripRules, s: TripState, cells: readonly string[], plan: readonly string[]): Generator<void, LandAction | undefined> {
  const f = s.fight!;
  const step = rules.steps[s.step];
  if (step.scale) {
    if (f.scale === undefined) return;
    const best = scaleAttack(rules, s, f.scale);
    if (!best) return;
    // 자동으로도 그 적을 세게 때릴 차례이거나, 그 한 번으로 쓰러뜨리면 칼을 보인다.
    const move = 'a:' + best.id + (best.at === undefined ? '' : ':' + best.at);
    if (plan.includes(move)) return best;
    const trial = structuredClone(s);
    tripPlay(rules, trial, move);
    if (!trial.fight?.foes[f.scale]?.hp) return best;
    return;
  }
  if (step.heat) {
    if (!f.heat) return;
    const heat = tripHeat(rules, s)!;
    if (!heat.erupts && (heat.next ?? 0) < heat.max - 1) return;
  } else {
    if (step.brand && !f.brand) return;
    const move = step.sip ? 'drink' : 'verdict';
    if (!tripFoes(s).some(({ i, f: foe }) => !foe.broken && !f.fx?.[i]?.delay && foe.stamp !== 3 && rules.foes[foe.kind].moves[foe.move].t === move)) return;
  }
  const r = { ...rules, items: [] };
  const brand = step.brand ? f.brand ?? undefined : undefined;
  const idle = structuredClone(s);
  const risk = step.heat ? f.heat! : danger(r, idle, brand);
  if (step.heat) tripPlay(r, idle, 't');
  if (!risk) return;
  yield;
  const up = tripUp(s);
  const guard = step.sip ? tripGuard(s) : undefined;
  const drink = step.sip ? tripFoes(s).find(({ f }) => !f.broken && r.foes[f.kind].moves[f.move].t === 'drink') : undefined;
  const who = brand ?? guard?.id ?? drink?.f.at ?? up.reduce((a, b) => a.hp / a.max < b.hp / b.max ? a : b).id;
  const shield = up.reduce((a, b) => {
    const saved = (id: string) => idle.party.find((x) => x.id === id)!.hp;
    return a.hp - saved(a.id) > b.hp - saved(b.id) ? a : b;
  }).id;
  let high = -Infinity;
  let best: LandAction | undefined;
  for (const id of cells) {
    if (!tripCanUse(r, s, id)) continue;
    const k = tripSkill(r, s, id);
    const attack = drink && k.dmg && (k.to === 'foe' || k.to === 'foes');
    if (step.heat ? k.dmg : !attack && !k.shield && !(step.sip && k.cover)) continue;
    if (k.to === 'foe' && (!drink || !tripReach(s).some((x) => x.i === drink.i))) continue;
    const friend = step.heat && k.shield && !k.heal ? shield : who;
    const at = k.to === 'ally' ? friend : k.to === 'foe' && drink ? String(drink.i) : undefined;
    yield;
    const move = 'a:' + id + (at === undefined ? '' : ':' + at);
    const trial = structuredClone(s);
    tripPlay(r, trial, move);
    const stopped = attack && drink && (!trial.fight?.foes[drink.i]?.hp || trial.fight.foes[drink.i].broken || trial.fight.fx?.[drink.i]?.delay);
    const reduced = risk - (step.heat ? trial.fight!.heat! : danger(r, trial, brand));
    if (reduced <= 0) continue;
    const action: LandAction = { kind: step.heat ? 'heat' : brand ? 'brand' : stopped ? 'break' : 'leech', id, at };
    if (step.heat) action.cool = reduced;
    yield;
    // 확실히 위험을 줄이는 기술끼리만, 나머지 동료가 이어서 움직였을 때의 형편을 견준다.
    const follow = [...plan];
    const rest = step.heat ? trial : structuredClone(s);
    if (!step.heat) tripPlay(r, rest, move);
    while (rest.phase === 'fight') {
      const next = botNext(r, rest, follow);
      tripPlay(r, rest, next);
      if (next === 't') break;
    }
    const value = botWorth(r, rest) + (plan.includes(move) ? 5 * (r.cfg.unit ?? 1) : 0);
    if (value > high) {
      best = action;
      high = value;
    }
  }
  return best;
}
