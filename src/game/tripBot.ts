import { tripCanItem, tripCanUse, tripFoes, tripPlay, tripReach, tripSkill, tripUp, type TripRules, type TripState } from './tripRules';

/** 지금 할 수 있는 것 모두('i:salve:me', 'a:hammer:0', 'a:forge') */
export function botActs(r: TripRules, s: TripState): string[] {
  const items = (r.items ?? []).flatMap((it) =>
    it.heal ? s.party.filter((p) => tripCanItem(r, s, it.id, p.id)).map((p) => `i:${it.id}:${p.id}`) : tripCanItem(r, s, it.id) ? [`i:${it.id}`] : []);
  const ids = s.party.flatMap(({ id }) => [...r.heroes[id].skills, ...(r.heroes[id].special ? [r.heroes[id].special!] : [])]).concat(r.pair ? [r.pair.id] : []);
  return [...items, ...ids.filter((id) => tripCanUse(r, s, id)).flatMap((id) => {
    const { to } = tripSkill(r, s, id);
    return to === 'foe' ? tripReach(s).map((x) => `a:${id}:${x.i}`) : to === 'ally' ? tripUp(s).map((p) => `a:${id}:${p.id}`) : [`a:${id}`];
  })];
}

/** 판의 좋고 나쁨 */
export function botWorth(r: TripRules, s: TripState): number {
  if (s.won === false) return -1e4 * (r.cfg.unit ?? 1);
  // 수가 큰 판(챕터 원정)에서도 쓰러짐, 묶임 같은 것의 무게가 같게
  const u = r.cfg.unit ?? 1;
  let v = s.phase === 'fight' ? 0 : 300 * u;
  for (const p of s.party) v += p.hp * 1.15 - (p.hp <= 0 ? 45 * u : 0) - (p.poison ?? 0) * 2 - (p.bound && p.hp > 0 ? 6 * u : 0) + Math.min(0, p.boost);
  // 아이템은 남길수록 낫다
  for (const it of r.items ?? []) v += (s.items?.[it.id] ?? 0) * (it.heal ? (s.party[0].max * it.heal * 0.8) / 100 : s.party[0].max * it.energy * 0.1);
  if (s.fight) for (const { f } of tripFoes(s)) v -= f.hp + 12 * u + f.up * 4 - f.burn * 2 - (f.mark ? 3 * u : 0) + (f.air ?? 0) * 3 + (f.crust ?? 0) - (f.fell ? 10 * u : 0) + (f.veil ? 8 * u : 0);
  return v;
}

/** 이번 차례에 할 것들(차례 마치기는 빼고). 여러 번 아무렇게나 해 보고 가장 나은 것. tries가 적을수록 서투르다 */
export function botTurn(r: TripRules, s: TripState, tries = 40, rand: () => number = Math.random): string[] {
  let best: string[] = [];
  let top = -Infinity;
  for (let i = 0; i < tries; i++) {
    const t = structuredClone(s);
    t.seed = 1 + Math.floor(rand() * 2147483645);
    const plan: string[] = [];
    while (t.phase === 'fight') {
      const list = botActs(r, t);
      if (!list.length || (plan.length && rand() < 0.08)) break;
      const m = list[Math.floor(rand() * list.length)];
      plan.push(m);
      tripPlay(r, t, m);
    }
    if (t.phase === 'fight') tripPlay(r, t, 't');
    const v = botWorth(r, t);
    if (v > top) [top, best] = [v, plan];
  }
  return best;
}

/** 챕터의 자동 차례. 일부 후보는 필살기가 찬 사람의 행동을 남겨 두되, 쓰는 순서와 대상은 여러 가지로 견준다. */
export function chapterTurn(r: TripRules, s: TripState, rand: () => number = Math.random): string[] {
  const ready = new Set<string>();
  for (const p of s.party) {
    const id = r.heroes[p.id].special;
    if (id && tripCanUse(r, s, id)) ready.add(p.id);
  }
  if (r.pair && tripCanUse(r, s, r.pair.id)) for (const id of r.pair.who) ready.add(id);
  if (!ready.size) return botTurn(r, s, 8, rand);

  let best: string[] = [];
  let top = -Infinity;
  // 네 번은 필살기를 쓸 자리를 남기고, 세 번은 평소처럼 짜 본다.
  for (let i = 0; i < 7; i++) {
    const reserve = i < 4;
    const t = structuredClone(s);
    t.seed = 1 + Math.floor(rand() * 2147483645);
    const plan: string[] = [];
    let used = 0;
    while (t.phase === 'fight') {
      let list = botActs(r, t);
      if (reserve) list = list.filter((m) => {
        const k = r.skills[m.split(':')[1]];
        return !k || k.special || k.pair || !ready.has(k.who);
      });
      if (!list.length || (!reserve && plan.length && rand() < 0.08)) break;
      const m = list[Math.floor(rand() * list.length)];
      const skill = r.skills[m.split(':')[1]];
      if (skill?.special || skill?.pair) used++;
      plan.push(m);
      tripPlay(r, t, m);
    }
    if (t.phase === 'fight') tripPlay(r, t, 't');
    // 이번 차례에 쓰러진 사람이 있으면 필살기를 쓴 데 가점을 주지 않는다.
    const fell = t.party.some((p, j) => p.hp <= 0 && s.party[j].hp > 0);
    const v = botWorth(r, t) + (fell ? 0 : 10 * used * (r.cfg.unit ?? 1));
    if (v > top) [top, best] = [v, plan];
  }
  return best;
}

/** first를 먼저 하고 나머지를 아무렇게나 여러 번 이어 본 것 가운데 가장 나은 차례의 값. first를 다 할 수 없으면 -Infinity */
export function botAfter(r: TripRules, s: TripState, first: readonly string[], tries = 6, rand: () => number = Math.random): number {
  const from = structuredClone(s);
  for (const m of first) {
    const next = botNext(r, from, [m]);
    if (from.phase !== 'fight' || next === 't') return -Infinity;
    tripPlay(r, from, next);
  }
  let top = -Infinity;
  for (let i = 0; i < tries; i++) {
    const t = structuredClone(from);
    t.seed = 1 + Math.floor(rand() * 2147483645);
    for (let list = botActs(r, t); t.phase === 'fight' && list.length && rand() >= 0.08; list = t.phase === 'fight' ? botActs(r, t) : []) tripPlay(r, t, list[Math.floor(rand() * list.length)]);
    if (t.phase === 'fight') tripPlay(r, t, 't');
    top = Math.max(top, botWorth(r, t));
  }
  return top;
}

/** last('a:ram:0')를 차례의 맨 뒤에 두고 그 앞을 아무렇게나 여러 번 채워 본 것 가운데 가장 나은 것: 그 차례의 값과 앞에 할 것들. 맨 뒤에 쓸 수 없으면 값이 -Infinity */
export function botLast(r: TripRules, s: TripState, last: string, tries = 6, rand: () => number = Math.random): { value: number; plan: string[] } {
  const id = last.split(':')[1];
  const { who, cost } = tripSkill(r, s, id);
  const out = { value: -Infinity, plan: [] as string[] };
  if (!tripCanUse(r, s, id)) return out;
  // 그 사람과 그 기력은 남겨 둔다
  const spare = (t: TripState) => botActs(r, t).filter((m) => {
    const [k, x] = m.split(':');
    return k === 'a' && x !== r.pair?.id && tripSkill(r, t, x).who !== who && tripSkill(r, t, x).cost + cost <= t.fight!.energy;
  });
  for (let i = 0; i < tries; i++) {
    const t = structuredClone(s);
    t.seed = 1 + Math.floor(rand() * 2147483645);
    const plan: string[] = [];
    for (let list = spare(t); t.phase === 'fight' && list.length && !(plan.length && rand() < 0.08); list = t.phase === 'fight' ? spare(t) : []) {
      plan.push(list[Math.floor(rand() * list.length)]);
      tripPlay(r, t, plan.at(-1)!);
    }
    if (t.phase === 'fight') tripPlay(r, t, botNext(r, t, [last]));
    if (t.phase === 'fight' && t.fight!.turn === s.fight!.turn) tripPlay(r, t, 't');
    const v = botWorth(r, t);
    if (v > out.value) Object.assign(out, { value: v, plan });
  }
  return out;
}

/** plan에서 다음 하나를 꺼낸다. 할 수 없게 된 것은 건너뛰고 쓰러진 적 대신 남은 적을 노린다. 남은 것이 없으면 't' */
export function botNext(r: TripRules, s: TripState, plan: string[]): string {
  for (let m = plan.shift(); m; m = plan.shift()) {
    const [k, id, at] = m.split(':');
    if (k === 'i') {
      if (tripCanItem(r, s, id, at)) return m;
      continue;
    }
    if (!tripCanUse(r, s, id)) continue;
    const { to } = tripSkill(r, s, id);
    if (to === 'foe' && !tripReach(s).some((x) => x.i === +at)) {
      const [x] = tripReach(s);
      if (x) return `a:${id}:${x.i}`;
      continue;
    }
    if (to === 'ally' && !tripUp(s).some((p) => p.id === at)) continue;
    return m;
  }
  return 't';
}

/** 다 이긴 싸움: 서투르게 해도 두 차례 안에, 아무도 쓰러지지 않고 거의 다치지 않고 이긴다 */
export function tripDecided(r: TripRules, s: TripState, runs = 4, tries = 6, rand: () => number = Math.random): boolean {
  const sum = (t: TripState, k: 'hp' | 'max') => t.party.reduce((n, p) => n + p[k], 0);
  const up = tripUp(s).length;
  for (let i = 0; i < runs; i++) {
    const t = structuredClone(s);
    t.seed = 1 + Math.floor(rand() * 2147483645);
    for (let n = 0; n < 2 && t.phase === 'fight'; n++) {
      const plan = botTurn(r, t, tries, rand);
      for (let m = ''; t.phase === 'fight' && m !== 't'; ) {
        m = botNext(r, t, plan);
        if (m === 't' && tripUp(t).length < up) return false;
        tripPlay(r, t, m);
      }
    }
    if (!t.won || sum(s, 'hp') - sum(t, 'hp') > sum(s, 'max') * 0.1) return false;
  }
  return true;
}
