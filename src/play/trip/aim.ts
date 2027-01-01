import { botAfter, botLast } from '../../game/tripBot';
import { tripUp, type TripFoe, type TripState } from '../../game/tripRules';
import type { TripRun } from './run';

/** 누구에게 쓸지 미리 골라 둔다(누르기를 줄이는 화면의 편의이고 규칙이 아니다). */

/** 공격할 적: 끊을 수 있는 큰 공격을 예고한 적, 없으면 체력과 방패를 합쳐 가장 적게 남은 적. 물속의 적은 고르지 않고, 닿는 적이 없으면 -1 */
export function aimFoe(R: TripRun): number {
  const foes = R.fight!.foes;
  const live = R.reach();
  if (!live.length) return -1;
  // 겹빛이 있는 판: 장막을 두른 큰 공격도 빛을 모아 끊는다. 이미 빛이 모이던 적을 이어서 노린다
  const lit = (i: number) => (R.glow(i)?.need.length ? R.glow(i)!.lit.length : 0);
  const most = Math.max(...live.map(lit));
  if (most) return live.find((i) => lit(i) === most)!;
  const big = live.filter((i) => foes[i].brk > 0 || (R.glow(i) && !foes[i].broken && R.moveOf(foes[i]).t === 'big'));
  const left = (f: TripFoe) => f.hp + f.shield;
  return (big.length ? big : live).reduce((a, b) => (left(foes[b]) < left(foes[a]) ? b : a));
}

/** 도울 사람: 회복은 가장 많이 다친 사람, 힘 보태기는 아직 움직이지 않은 사람 가운데 피해가 가장 큰 사람 */
export function aimAlly(R: TripRun, id: string): string {
  const s = R.s;
  const k = R.skill(id);
  const up = tripUp(s);
  // 낙뢰가 모인 사람에게 쓰면 막게 되는 기술이면 그 사람을 먼저 고른다
  const { bolt } = s.fight!;
  if (bolt && R.holds(id, bolt)) return bolt;
  // 한 번 더 움직이게 하는 기술이면 이미 움직인 사람 가운데 피해가 가장 큰 사람
  const spent = k.again ? up.filter((h) => h.acted && h.id !== k.who) : [];
  if (spent.length) {
    const might = (id: string) => Math.max(0, ...R.rules.heroes[id].skills.map((q) => R.skill(q)).map((q) => q.dmg * q.hits));
    return spent.reduce((a, b) => (might(b.id) > might(a.id) ? b : a)).id;
  }
  if (k.heal) return up.reduce((a, b) => (b.max - b.hp > a.max - a.hp ? b : a)).id;
  const energy = s.fight!.energy - k.cost;
  const near = R.reach().length > 0;
  const worth = (h: TripState['party'][number]) => {
    if (h.acted || h.id === k.who) return -1;
    const list = R.rules.heroes[h.id].skills.map((q) => R.skill(q)).filter((q) => q.dmg && q.cost <= energy && (near || q.to === 'foes'));
    return Math.max(0, ...list.map((q) => q.hits * 10 + q.dmg));
  };
  const best = up.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  return worth(best) > 0 ? best.id : k.who;
}

/** 회복 아이템을 쓸 사람: 체력이 가장 낮은 비율로 남은 사람. 다친 사람이 없으면 묶이거나 중독된 사람 */
export function aimHurt(R: TripRun): string {
  const worth = (h: TripState['party'][number]) => h.hp / h.max - (h.bound || h.poison ? 1e-6 : 0);
  return tripUp(R.s).reduce((a, b) => (worth(b) < worth(a) ? b : a)).id;
}

/** 스스로 흘러가는 싸움에서 누른 스킬을 받을 사람. 방패는 이번에 가장 크게 다칠 사람(coming), 나머지는 aimAlly와 같다 */
export function aimHelp(R: TripRun, id: string, coming: (who: string) => number): string {
  const k = R.skill(id);
  const best = aimAlly(R, id);
  if (!k.shield || k.heal || k.again || R.s.fight!.bolt) return best;
  const worst = tripUp(R.s).reduce((a, b) => (coming(b.id) > coming(a.id) ? b : a));
  return coming(worst.id) > 0 ? worst.id : best;
}

/** 사람이 이번 차례에 고른 적에게 힘을 모은다(흐르는 싸움): 빛을 모으거나 떨어뜨릴 적이면, 아직 움직이지 않은 사람이 그 적을 때리는 기술('a:hammer:0'). 모을 까닭이 없거나 다 모일 수 없으면 null이고 plan대로 한다. kept는 그 사람에게 눌러 둔 것 */
export function joinIn(R: TripRun, i: number, plan: string, kept: (who: string) => string | undefined): string | null {
  const foe = R.fight!.foes[i];
  if (!R.reach().includes(i)) return null;
  const glow = R.glow(i);
  const need = glow ? glow.need : foe.air && !foe.broken ? tripUp(R.s).map((h) => h.id) : [];
  const free = tripUp(R.s).filter((h) => !h.acted && need.includes(h.id));
  const hits = (id: string) => R.skill(id).dmg > 0 && R.skill(id).to === 'foe';
  const cost = (id: string) => R.skill(id).cost;
  const own = free.filter((h) => !kept(h.id)).map((h) => ({ who: h.id, list: R.rules.heroes[h.id].skills.filter((id) => hits(id) && R.canUse(id)).sort((a, b) => cost(a) - cost(b)) }));
  // 빛은 서 있는 모두의 것이 모여야 터진다
  if (glow && (free.length < need.length || own.some((x) => !x.list.length) || free.some((h) => kept(h.id) && !R.skill(kept(h.id)!).dmg))) return null;
  const able = own.filter((x) => x.list.length);
  if (!able.length) return null;
  const orders = tripUp(R.s).reduce((n, h) => n + (h.acted || !kept(h.id) ? 0 : cost(kept(h.id)!)), 0);
  const room = R.fight!.energy - orders - able.reduce((n, x) => n + cost(x.list[0]), 0);
  if (glow && room < 0) return null;
  const fits = (x: (typeof able)[number]) => x.list.filter((id, n) => !n || cost(id) - cost(x.list[0]) <= room);
  const mean = plan.split(':')[1];
  const same = able.find((x) => fits(x).includes(mean));
  if (same) return `a:${mean}:${i}`;
  // 떨어뜨릴 때는 횟수가 먼저다
  const worth = (id: string) => R.skill(id).dmg * R.skill(id).hits + (glow ? 0 : R.skill(id).hits * 1e5);
  return `a:${fits(able[0]).reduce((a, b) => (worth(b) > worth(a) ? b : a))}:${i}`;
}

/** 남은 별을 차례로 켤 기술들. 아직 움직이지 않은 사람과 남은 기력으로 이을 수 있는 것 가운데 차례가 끝난 뒤가 가장 나은 것이고, 다 이을 수 없으면 null. act는 그 기술을 지금 받을 이까지 적은 것('a:ram:0') */
export function signTeam(R: TripRun, act: (id: string) => string): string[] | null {
  const sky = R.sky();
  if (!sky || sky.lit >= sky.stars.length) return null;
  const left = sky.stars.slice(sky.lit);
  const free = tripUp(R.s).filter((h) => !h.acted);
  const all: string[][] = [];
  const go = (energy: number, ids: string[]) => {
    if (ids.length === left.length) return void all.push(ids);
    for (const h of free) {
      if (ids.some((id) => R.skill(id).who === h.id)) continue;
      for (const id of R.rules.heroes[h.id].skills) if (R.act(id) === left[ids.length] && R.skill(id).cost <= energy && R.canUse(id)) go(energy - R.skill(id).cost, [...ids, id]);
    }
  };
  go(R.fight!.energy, []);
  return bestOf(R, all, act);
}
/** 먹구름이 모인 사람을 지킬 스킬 가운데 차례가 끝난 뒤가 가장 나은 하나. 지키지 않는 것이 나으면 없다: 군주의 큰 공격이 겹친 차례에는 셋이 눈금을 깨는 것이 낫다 */
export function shelter(R: TripRun, ids: readonly string[], act: (id: string) => string): string | undefined {
  const best = bestOf(R, ids.map((id) => [id]), act)?.[0];
  if (!best) return;
  const rules = { ...R.rules, items: [] };
  // 방패를 먼저 정하면 남은 갈래가 줄어 같은 수로는 방패가 실제보다 좋아 보인다. 지키지 않는 쪽을 세 배 더 이어 본다
  return botAfter(rules, R.s, [act(best)], 14) >= botAfter(rules, R.s, [], 42) ? best : undefined;
}
/** 이번 차례에 쉴 사람(who)이 먼저 쓰면 좋은 기술 하나(모래늪). 쉬는 것이 나으면 없다. 하나 셈할 때마다 yield해 여러 장에 나눈다 */
export function* stirring(R: TripRun, who: readonly string[], act: (id: string) => string): Generator<void, string | undefined> {
  const s = structuredClone(R.s);
  const rules = { ...R.rules, items: [] };
  const acts = who.flatMap((h) => R.rules.heroes[h].skills.filter((id) => R.canUse(id))).map((id) => [id, act(id)] as const);
  const best = yield* most(acts, (a) => botAfter(rules, s, [a], 14));
  // 견줄 때 쉬는 쪽을 세 배 더 이어 보는 까닭은 shelter와 같다
  return best && best[1] >= (yield* rest(() => botAfter(rules, s, [], 14))) ? best[0] : undefined;
}
/** 차례의 맨 뒤에 두어 메아리로 한 번 더 울리면 가장 나은 스킬 하나. 그냥 두는 것이 나으면 없다 */
export function* lastWord(R: TripRun, ids: readonly string[], act: (id: string) => string): Generator<void, string | undefined> {
  const s = structuredClone(R.s);
  const rules = { ...R.rules, items: [] };
  const best = yield* most(ids.map((id) => [id, act(id)] as const), (a) => botLast(rules, s, a, 5).value);
  return best && best[1] >= (yield* rest(() => botAfter(rules, s, [], 5))) ? best[0] : undefined;
}
function* most(acts: readonly (readonly [string, string])[], worth: (act: string) => number): Generator<void, [string, number] | undefined> {
  let best: [string, number] | undefined;
  for (const [id, act] of acts) {
    const v = worth(act);
    if (v > (best?.[1] ?? -Infinity)) best = [id, v];
    yield;
  }
  return best;
}
function* rest(worth: () => number): Generator<void, number> {
  let top = -Infinity;
  for (let i = 0; i < 3; i++) {
    top = Math.max(top, worth());
    yield;
  }
  return top;
}
function bestOf(R: TripRun, all: readonly string[][], act: (id: string) => string): string[] | null {
  if (all.length < 2) return all[0] ?? null;
  // 물건은 셈에 넣지 않는다: 스스로 쓰지 않는다
  const rules = { ...R.rules, items: [] };
  const by = all.map((ids) => botAfter(rules, R.s, ids.map(act)));
  return all[by.indexOf(Math.max(...by))];
}
