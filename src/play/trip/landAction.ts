import { botNext, botWorth } from '../../game/tripBot';
import { tripCanUse, tripFoes, tripHeat, tripPlay, tripReach, tripGuard, tripUp, tripSkill, tripStrike, type TripRules, type TripState } from '../../game/tripRules';

export interface LandAction {
  id: string;
  at?: string;
  cool?: number;
  /** 불 표시를 누른 뒤에는 살아남는지 확인한 나머지 수를 잇는다. */
  after?: string[];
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

/** 지금 차례를 마쳤을 때 적의 공격을 버틴 뒤 분출로 쓰러질 사람만 센다. */
function burned(r: TripRules, s: TripState) {
  const h = tripHeat(r, s);
  return h?.erupts ? h.party.filter((p) => p.n && !p.hp).map((p) => p.who) : [];
}

/** 싸움에서처럼 직접 겨눈 적에게 닿는 동안에만 그쪽으로 친다. */
function aimed(r: TripRules, s: TripState, move: string, mine: number | null) {
  if (mine === null) return move;
  const [kind, id] = move.split(':');
  return kind === 'a' && tripSkill(r, s, id).to === 'foe' && tripReach(s).some((x) => x.i === mine) ? 'a:' + id + ':' + mine : move;
}

/** 적의 차례는 부른 곳에서 따로 본다. 겨눈 곳이 달라졌으면 실제로 써 본 수를 돌려준다. */
function follow(r: TripRules, s: TripState, plan: readonly string[], mine: number | null) {
  const rest = [...plan];
  const after: string[] | undefined = mine === null ? undefined : [];
  for (let m = ''; s.phase === 'fight' && (m = botNext(r, s, rest)) !== 't'; ) {
    const move = aimed(r, s, m, mine);
    after?.push(move);
    tripPlay(r, s, move);
  }
  return after;
}

/** 그대로 해도 분출로 쓰러질 사람이 있고, 그 사람을 살리는 기술이 있을 때만 불을 붙인다. */
function* saveFromHeat(r: TripRules, s: TripState, cells: readonly string[], plan: readonly string[], mine: number | null): Generator<void, LandAction | undefined> {
  const heat = s.fight!.heat;
  if (!heat) return;
  const exposed = burned(r, s);
  if (!exposed.length) return;
  // 표시를 찾는 동안 다음 수가 줄에서 빠져나가도 같은 차례를 견준다.
  const moves = [...plan];
  yield;
  const idle = structuredClone(s);
  follow(r, idle, moves, mine);
  if (idle.phase !== 'fight') return;
  const lost = burned(r, idle).filter((id) => exposed.includes(id));
  if (!lost.length) return;
  tripPlay(r, idle, 't');
  let best: LandAction | undefined;
  let high = -Infinity;
  for (const id of cells) {
    if (!tripCanUse(r, s, id)) continue;
    const k = tripSkill(r, s, id);
    if (k.dmg || k.to === 'foe') continue;
    for (const at of k.to === 'ally' ? lost : [undefined]) {
      yield;
      const move = 'a:' + id + (at === undefined ? '' : ':' + at);
      const trial = structuredClone(s);
      tripPlay(r, trial, move);
      const cool = heat - (trial.fight?.heat ?? heat);
      if (cool <= 0) continue;
      // 한 기술만 쓴 때와 남은 자동 수까지 쓴 때에 같은 사람이 살아야 한다.
      const alone = structuredClone(trial);
      if (alone.phase === 'fight') tripPlay(r, alone, 't');
      const saved = tripUp(alone).filter((p) => lost.includes(p.id));
      if (!saved.length) continue;
      yield;
      const after = follow(r, trial, moves, mine) ?? moves;
      if (trial.phase === 'fight') tripPlay(r, trial, 't');
      // 이번 분출로 이길 싸움을 한 차례 더 끌지 않는다.
      if (idle.won && !trial.won) continue;
      if (!tripUp(trial).some((p) => saved.some((q) => q.id === p.id))) continue;
      const value = botWorth(r, trial);
      if (value > high) {
        best = { kind: 'heat', id, at, cool, after };
        high = value;
      }
    }
  }
  return best;
}

/** 판결과 들이켜기는 기술 하나를 쓴 직후의 변화를 확인한다. */
export function* landAction(rules: TripRules, s: TripState, cells: readonly string[], plan: readonly string[], mine: number | null = null): Generator<void, LandAction | undefined> {
  const planned = (move: string) => plan.some((m) => aimed(rules, s, m, mine) === move);
  const f = s.fight!;
  const step = rules.steps[s.step];
  if (step.scale) {
    if (f.scale === undefined) return;
    const best = scaleAttack(rules, s, f.scale);
    if (!best) return;
    // 자동으로도 그 적을 세게 때릴 차례이거나, 그 한 번으로 쓰러뜨리면 칼을 보인다.
    const move = 'a:' + best.id + (best.at === undefined ? '' : ':' + best.at);
    if (planned(move)) return best;
    const trial = structuredClone(s);
    tripPlay(rules, trial, move);
    if (!trial.fight?.foes[f.scale]?.hp) return best;
    return;
  }
  const r = { ...rules, items: [] };
  if (step.heat) return yield* saveFromHeat(r, s, cells, plan, mine);
  if (step.brand && !f.brand) return;
  const move = step.sip ? 'drink' : 'verdict';
  if (!tripFoes(s).some(({ i, f: foe }) => !foe.broken && !f.fx?.[i]?.delay && foe.stamp !== 3 && rules.foes[foe.kind].moves[foe.move].t === move)) return;
  const brand = step.brand ? f.brand ?? undefined : undefined;
  const risk = danger(r, structuredClone(s), brand);
  if (!risk) return;
  yield;
  const up = tripUp(s);
  const guard = step.sip ? tripGuard(s) : undefined;
  const drink = step.sip ? tripFoes(s).find(({ f }) => !f.broken && r.foes[f.kind].moves[f.move].t === 'drink') : undefined;
  const who = brand ?? guard?.id ?? drink?.f.at ?? up.reduce((a, b) => a.hp / a.max < b.hp / b.max ? a : b).id;
  let high = -Infinity;
  let best: LandAction | undefined;
  for (const id of cells) {
    if (!tripCanUse(r, s, id)) continue;
    const k = tripSkill(r, s, id);
    const attack = drink && k.dmg && (k.to === 'foe' || k.to === 'foes');
    if (!attack && !k.shield && !(step.sip && k.cover)) continue;
    if (k.to === 'foe' && (!drink || !tripReach(s).some((x) => x.i === drink.i))) continue;
    const at = k.to === 'ally' ? who : k.to === 'foe' && drink ? String(drink.i) : undefined;
    yield;
    const move = 'a:' + id + (at === undefined ? '' : ':' + at);
    const trial = structuredClone(s);
    tripPlay(r, trial, move);
    const stopped = attack && drink && (!trial.fight?.foes[drink.i]?.hp || trial.fight.foes[drink.i].broken || trial.fight.fx?.[drink.i]?.delay);
    if (danger(r, trial, brand) >= risk) continue;
    const action: LandAction = { kind: brand ? 'brand' : stopped ? 'break' : 'leech', id, at };
    yield;
    // 확실히 위험을 줄이는 기술끼리만, 나머지 동료가 이어서 움직였을 때의 형편을 견준다.
    const rest = structuredClone(s);
    tripPlay(r, rest, move);
    follow(r, rest, plan, mine);
    if (rest.phase === 'fight') tripPlay(r, rest, 't');
    const value = botWorth(r, rest) + (planned(move) ? 5 * (r.cfg.unit ?? 1) : 0);
    if (value > high) {
      best = action;
      high = value;
    }
  }
  return best;
}
