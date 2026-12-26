/**
 * 동료 원정의 규칙(2026-12-26, SQL 20270109100000_trip.sql의 trip_new·trip_play와 같은 셈).
 * 이름과 값은 서버의 표에서 받고(TripRules) 여기에는 셈만 있다. 모두 정수로 센다.
 * 고치면 SQL도 함께 고치고 `node scripts/trip-parity.mjs`로 둘이 같은지 본다.
 *
 * 평원의 전투(SQL 20270111100000_plain_trip.sql의 plain_rules)도 같은 셈을 쓴다. 내 힘은 서버가 기술과 체력에 미리 곱해 보내고 cfg.plain이 1이다:
 * 이기면 챙기기 없이 바로 끝나고, 무리의 힘(steps[step].early)이 적의 방패와 힘 모으기에도 든다.
 *
 * 고른 것(move)은 짧은 글자로 적는다:
 *   w:<갈 곳>  a:<기술>[:<적 번호나 사람>]  t(차례 마치기)  g:<챙길 것>  e:a|b(낯선 곳)  c:<사람>:<0|1>(쉼터)
 *   i:<아이템>[:<사람>](평원의 전투에서만, 한 차례에 하나, 기력과 움직임을 쓰지 않음)
 */
export interface TripSkill {
  id: string;
  who: string;
  name: string;
  cost: number;
  to: 'foe' | 'foes' | 'random' | 'self' | 'ally' | 'allies';
  dmg: number;
  hits: number;
  brk: number;
  burn: number;
  mark: number;
  weak: number;
  vs_burn: number;
  heal: number;
  shield: number;
  boost: number;
  energy: number;
  cover: number;
  /** 1이면 쓸 때 큰 그림이 나온다(화면만 쓴다) */
  big: number;
}
export interface TripMove {
  t: 'hit' | 'big' | 'all' | 'guard' | 'up';
  dmg?: number;
  hits?: number;
  brk?: number;
  shield?: number;
  n?: number;
}
export interface TripGift {
  id: string;
  who: string | null;
  name: string;
  text: string;
  /** 있으면 그 기술의 값을 patch로 바꾼다. 없으면 patch가 모두에게 드는 힘이다 */
  skill: string | null;
  patch: Record<string, number | string>;
}
/** 전투에서 쓰면 줄어드는 것(평원에만 있다). heal은 최대 체력의 백분율 */
export interface TripItem {
  id: string;
  name: string;
  n: number;
  heal: number;
  energy: number;
}
export interface TripRules {
  heroes: Record<string, { name: string; hp: number; skills: string[] }>;
  /** 데려갈 수 있는 사람(차례대로) */
  crew: string[];
  skills: Record<string, TripSkill>;
  foes: Record<string, { name: string; hp: number; start: number; moves: TripMove[] }>;
  packs: Record<string, string[][]>;
  /** 차례가 곧 뽑는 차례다 */
  gifts: TripGift[];
  steps: { always: string[]; one_of: string[]; early: number }[];
  events: { id: string; hurt: number; heal: number }[];
  items?: TripItem[];
  cfg: { energy: number; mark: number; weak: number; rest: number; revive: number; bond: number; plain?: number };
}
export interface TripHero {
  id: string;
  hp: number;
  max: number;
  shield: number;
  boost: number;
  acted: boolean;
  bond: number;
}
export interface TripFoe {
  kind: string;
  hp: number;
  max: number;
  shield: number;
  burn: number;
  mark: boolean;
  weak: number;
  up: number;
  turn: number;
  /** 이번에 할 일: moves의 번호와 그 피해, 노리는 사람 */
  move: number;
  dmg: number;
  at: string | null;
  brk: number;
  broken: boolean;
}
export interface TripState {
  seed: number;
  step: number;
  phase: 'road' | 'fight' | 'gift' | 'event' | 'rest' | 'end';
  road: string[][];
  kinds: string[];
  party: TripHero[];
  gifts: string[];
  fight: { kind: string; turn: number; energy: number; cover: string | null; foes: TripFoe[]; /** 이번 차례에 아이템을 썼다 */ used?: true } | null;
  offer: string[];
  left: number;
  event: { id: string; who: string } | null;
  /** 남은 아이템의 수(평원) */
  items?: Record<string, number>;
  /** 동료마다 지금까지 들은 이야기 수(판을 시작할 때의 값) */
  tales: Record<string, number>;
  told: string[];
  turns: number;
  breaks: number;
  best: number;
  by: string;
  won: boolean | null;
}
/** 화면이 차례로 보여 줄 일 */
export type TripEvent =
  | { e: 'use'; who: string; id: string }
  | { e: 'foeHit'; i: number; n: number; block: number; hp: number; by: string }
  | { e: 'foeDown' | 'break' | 'mark' | 'weak' | 'stun'; i: number }
  | { e: 'burn' | 'foeShield' | 'foeUp'; i: number; n: number }
  | { e: 'burned'; i: number; n: number; hp: number }
  | { e: 'swing'; i: number; big: boolean; all: boolean }
  | { e: 'hurt'; who: string; n: number; block: number; hp: number }
  | { e: 'down' | 'cover'; who: string }
  | { e: 'shield' | 'heal' | 'boost'; who: string; n: number }
  | { e: 'item'; id: string; n: number }
  | { e: 'say'; who: string }
  | { e: 'event'; who: string | null; n: number; gift: string | null }
  | { e: 'win' | 'lose' | 'turn' };

const MOD = 2147483647;
/** 다음 난수로 0..n-1을 고른다(곱해도 2^53을 넘지 않는다) */
const roll = (s: { seed: number }, n: number) => {
  s.seed = (s.seed * 48271) % MOD;
  return s.seed % n;
};
/** 백분율 셈: 반올림 */
const pct = (n: number, p: number) => Math.floor((n * p + 50) / 100);

export const tripUp = (s: TripState) => s.party.filter((h) => h.hp > 0);
export const tripFoes = (s: TripState) => (s.fight?.foes ?? []).map((f, i) => ({ f, i })).filter((x) => x.f.hp > 0);
const giftOf = (r: TripRules, id: string) => r.gifts.find((g) => g.id === id);
/** 챙긴 것들이 모두에게 주는 힘의 합 */
export const tripPerk = (r: TripRules, s: TripState, key: string) =>
  s.gifts.reduce((sum, id) => {
    const g = giftOf(r, id);
    return sum + (g && !g.skill ? Number(g.patch[key] ?? 0) : 0);
  }, 0);

/** 챙긴 것까지 더한 기술 값 */
export function tripSkill(r: TripRules, s: TripState | null, id: string): TripSkill {
  const k = { ...r.skills[id] };
  if (!s) return k;
  for (const gift of s.gifts) {
    const g = giftOf(r, gift);
    if (g?.skill === id) Object.assign(k, g.patch);
  }
  if (k.dmg) k.dmg += tripPerk(r, s, 'dmg');
  if (k.burn) k.burn += tripPerk(r, s, 'burn');
  return k;
}
export function tripCanUse(r: TripRules, s: TripState, id: string) {
  const k = r.skills[id];
  const h = k && s.party.find((p) => p.id === k.who);
  return !!h && s.phase === 'fight' && !!s.fight && h.hp > 0 && !h.acted && tripSkill(r, s, id).cost <= s.fight.energy;
}
/** 이 아이템을 지금 쓸 수 있는지. 회복은 쓰러지지 않고 다친 사람에게만 */
export function tripCanItem(r: TripRules, s: TripState, id: string, at?: string) {
  const it = r.items?.find((x) => x.id === id);
  if (!it || s.phase !== 'fight' || !s.fight || s.fight.used || !((s.items?.[id] ?? 0) > 0)) return false;
  return it.heal ? s.party.some((p) => p.id === at && p.hp > 0 && p.hp < p.max) : at === undefined;
}
/** 막기와 힘 모으기의 크기. 원정은 표의 값 그대로이고, 평원은 무리의 힘을 곱한다 */
export const tripGrow = (r: TripRules, s: TripState, n: number) => (r.cfg.plain ? pct(n, r.steps[s.step].early) : n);
/** 적의 다음 공격 한 번의 세기 */
export const tripPower = (r: TripRules, f: TripFoe) => Math.max(1, f.weak > 0 ? pct(f.dmg + f.up, r.cfg.weak) : f.dmg + f.up);

export function tripNew(r: TripRules, party: string[], seed: number, tales: Record<string, number>): TripState {
  const s: TripState = {
    seed,
    step: 0,
    phase: 'road',
    road: [],
    kinds: [],
    party: ['me', ...party].map((id) => ({ id, hp: r.heroes[id].hp, max: r.heroes[id].hp, shield: 0, boost: 0, acted: false, bond: 0 })),
    gifts: [],
    fight: null,
    offer: [],
    left: 0,
    event: null,
    tales,
    told: [],
    turns: 0,
    breaks: 0,
    best: 0,
    by: 'me',
    won: null,
  };
  for (const step of r.steps) {
    const opts = [...step.always];
    if (step.one_of.length) {
      const one = step.one_of[roll(s, step.one_of.length)];
      if (!opts.includes(one)) opts.push(one);
    }
    s.road.push(opts);
  }
  return s;
}

const bad = (): never => {
  throw new Error('bad move');
};

function next(s: TripState) {
  s.step += 1;
  s.phase = 'road';
  s.fight = null;
  s.offer = [];
  s.left = 0;
  s.event = null;
}

function offer(r: TripRules, s: TripState, n: number) {
  const pool = r.gifts.filter((g) => !s.gifts.includes(g.id) && (!g.who || s.party.some((p) => p.id === g.who))).map((g) => g.id);
  const out: string[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(roll(s, pool.length), 1)[0]);
  return out;
}

function take(r: TripRules, s: TripState, id: string) {
  s.gifts.push(id);
  const g = giftOf(r, id);
  const more = g && !g.skill ? Number(g.patch.max_hp ?? 0) : 0;
  for (const p of s.party) {
    p.max += more;
    p.hp += more;
  }
}

function beginTurn(r: TripRules, s: TripState) {
  const f = s.fight!;
  f.turn += 1;
  s.turns += 1;
  f.energy = r.cfg.energy + (f.turn === 1 ? tripPerk(r, s, 'first_energy') : 0);
  f.cover = null;
  delete f.used;
  for (const h of s.party) {
    h.acted = false;
    if (f.turn > 1) h.shield = 0;
  }
  const early = r.steps[s.step].early;
  const up = tripUp(s);
  for (const foe of f.foes) {
    if (foe.hp <= 0) continue;
    const moves = r.foes[foe.kind].moves;
    // 막아 선 다음 차례에만 방패가 남는다
    if (foe.move < 0 || moves[foe.move].t !== 'guard' || foe.broken) foe.shield = 0;
    foe.move = foe.turn % moves.length;
    const m = moves[foe.move];
    foe.dmg = pct(m.dmg ?? 0, early);
    foe.brk = m.t === 'big' ? (m.brk ?? 0) : 0;
    foe.broken = false;
    foe.at = m.t === 'hit' || m.t === 'big' ? up[roll(s, up.length)].id : null;
  }
}

function startFight(r: TripRules, s: TripState, kind: string) {
  const packs = r.packs[kind];
  const early = r.steps[s.step].early;
  const pack = packs[roll(s, packs.length)];
  s.phase = 'fight';
  s.fight = {
    kind,
    turn: 0,
    energy: 0,
    cover: null,
    foes: pack.map((k) => {
      const hp = pct(r.foes[k].hp, early);
      return { kind: k, hp, max: hp, shield: 0, burn: 0, mark: false, weak: 0, up: 0, turn: roll(s, r.foes[k].start), move: -1, dmg: 0, at: null, brk: 0, broken: false };
    }),
  };
  const shield = tripPerk(r, s, 'start_shield');
  const bond = s.party.reduce((sum, h) => sum + h.bond, 0) * r.cfg.bond;
  for (const h of s.party) {
    h.boost = 0;
    h.shield = shield + (h.id === 'me' ? bond : h.bond * r.cfg.bond);
  }
  beginTurn(r, s);
}

function win(r: TripRules, s: TripState, ev: TripEvent[]) {
  const lunch = tripPerk(r, s, 'after_heal');
  for (const p of s.party) {
    if (p.hp <= 0) p.hp = pct(p.max, r.cfg.revive);
    p.hp = Math.min(p.max, p.hp + lunch);
    p.shield = 0;
    p.boost = 0;
    p.acted = false;
  }
  ev.push({ e: 'win' });
  const kind = s.fight!.kind;
  if (kind === 'boss' || r.cfg.plain) {
    s.phase = 'end';
    s.won = true;
    return;
  }
  s.left = kind === 'elite' ? 2 : 1;
  s.offer = offer(r, s, 3);
  if (s.offer.length) {
    s.phase = 'gift';
    s.fight = null;
  } else next(s);
}

function hitFoe(r: TripRules, s: TripState, i: number, n: number, brk: number, by: string, ev: TripEvent[]) {
  const foe = s.fight!.foes[i];
  if (foe.broken) n = pct(n, r.cfg.mark);
  const block = Math.min(foe.shield, n);
  foe.shield -= block;
  foe.hp = Math.max(0, foe.hp - (n - block));
  if (n - block > s.best) {
    s.best = n - block;
    s.by = by;
  }
  ev.push({ e: 'foeHit', i, n: n - block, block, hp: foe.hp, by });
  if (foe.hp <= 0) {
    ev.push({ e: 'foeDown', i });
    return;
  }
  if (foe.brk <= 0) return;
  foe.brk = Math.max(0, foe.brk - brk);
  if (foe.brk) return;
  foe.broken = true;
  s.breaks += 1;
  ev.push({ e: 'break', i });
  s.fight!.energy += tripPerk(r, s, 'break_energy');
  const shield = tripPerk(r, s, 'break_shield');
  if (shield) for (const p of tripUp(s)) {
    p.shield += shield;
    ev.push({ e: 'shield', who: p.id, n: shield });
  }
}

function act(r: TripRules, s: TripState, id: string, at: string | undefined, ev: TripEvent[]) {
  if (!r.skills[id] || !tripCanUse(r, s, id)) return bad();
  const f = s.fight!;
  const k = tripSkill(r, s, id);
  const h = s.party.find((p) => p.id === k.who)!;
  let targets: number[] = [];
  if (k.to === 'foe') {
    if (!at || !/^\d$/.test(at) || !(f.foes[+at]?.hp > 0)) return bad();
    targets = [+at];
  } else if (k.to === 'ally') {
    if (!s.party.some((p) => p.id === at && p.hp > 0)) return bad();
  } else if (at !== undefined) return bad();
  if (k.to === 'foes') targets = tripFoes(s).map((x) => x.i);
  f.energy += k.energy - k.cost;
  h.acted = true;
  ev.push({ e: 'use', who: h.id, id });
  if (k.dmg) {
    const base = k.dmg + h.boost;
    h.boost = 0;
    const markPct = r.cfg.mark + tripPerk(r, s, 'mark_pct');
    const marked = new Set<TripFoe>();
    const hits = k.to === 'random' ? k.hits : targets.length * k.hits;
    for (let n = 0; n < hits; n++) {
      let i = targets[Math.floor(n / k.hits)];
      if (k.to === 'random') {
        const live = tripFoes(s);
        if (!live.length) break;
        i = live[roll(s, live.length)].i;
      }
      const foe = f.foes[i];
      if (foe.hp <= 0) continue;
      let hurt = base + (foe.burn ? k.vs_burn : 0);
      if (foe.mark) {
        marked.add(foe);
        hurt = pct(hurt, markPct);
      }
      hitFoe(r, s, i, hurt, 1 + k.brk, h.id, ev);
    }
    for (const foe of marked) foe.mark = false;
    for (const i of targets) {
      const foe = f.foes[i];
      if (foe.hp <= 0) continue;
      if (k.burn) {
        foe.burn += k.burn;
        ev.push({ e: 'burn', i, n: foe.burn });
      }
      if (k.mark) {
        foe.mark = true;
        ev.push({ e: 'mark', i });
      }
      if (k.weak) {
        foe.weak = Math.max(foe.weak, k.weak);
        ev.push({ e: 'weak', i });
      }
    }
  }
  const friends = k.to === 'ally' ? s.party.filter((p) => p.id === at) : k.to === 'allies' ? tripUp(s) : [h];
  for (const p of friends) {
    if (k.shield) {
      p.shield += k.shield;
      ev.push({ e: 'shield', who: p.id, n: k.shield });
    }
    if (k.heal) {
      const n = Math.min(k.heal, p.max - p.hp);
      p.hp += n;
      ev.push({ e: 'heal', who: p.id, n });
    }
    if (k.boost) {
      p.boost += k.boost;
      ev.push({ e: 'boost', who: p.id, n: p.boost });
    }
  }
  if (k.cover) {
    f.cover = h.id;
    ev.push({ e: 'cover', who: h.id });
  }
  const together = tripPerk(r, s, 'all_shield');
  if (together && s.party.every((p) => p.acted || p.hp <= 0)) {
    for (const p of tripUp(s)) {
      p.shield += together;
      ev.push({ e: 'shield', who: p.id, n: together });
    }
  }
  if (!tripFoes(s).length) win(r, s, ev);
}

function useItem(r: TripRules, s: TripState, id: string, at: string | undefined, ev: TripEvent[]) {
  if (!tripCanItem(r, s, id, at)) return bad();
  const it = r.items!.find((x) => x.id === id)!;
  s.items = { ...s.items, [id]: s.items![id] - 1 };
  s.fight!.used = true;
  s.fight!.energy += it.energy;
  ev.push({ e: 'item', id, n: it.energy });
  const p = it.heal ? s.party.find((q) => q.id === at)! : null;
  if (!p) return;
  const n = Math.min(p.max - p.hp, pct(p.max, it.heal));
  p.hp += n;
  ev.push({ e: 'heal', who: p.id, n });
}

/** 우리 차례를 마친다: 적이 예고한 대로 움직이고, 불이 타고, 새 차례가 온다 */
function endTurn(r: TripRules, s: TripState, ev: TripEvent[]) {
  const f = s.fight!;
  for (const { f: foe, i } of tripFoes(s)) {
    const m = r.foes[foe.kind].moves[foe.move];
    if (foe.broken) ev.push({ e: 'stun', i });
    else if (m.t === 'guard') {
      const n = tripGrow(r, s, m.shield ?? 0);
      foe.shield += n;
      ev.push({ e: 'foeShield', i, n });
    } else if (m.t === 'up') {
      foe.up += tripGrow(r, s, m.n ?? 0);
      ev.push({ e: 'foeUp', i, n: foe.up });
    } else {
      ev.push({ e: 'swing', i, big: m.t === 'big', all: m.t === 'all' });
      const cover = s.party.find((p) => p.id === f.cover);
      const one = cover && cover.hp > 0 ? cover.id : foe.at!;
      const list = m.t === 'all' ? tripUp(s).map((p) => p.id) : Array<string>(m.hits ?? 1).fill(one);
      for (const who of list) {
        let p = s.party.find((q) => q.id === who)!;
        if (p.hp <= 0) p = tripUp(s)[0];
        if (!p) break;
        const n = tripPower(r, foe);
        const block = Math.min(p.shield, n);
        p.shield -= block;
        p.hp = Math.max(0, p.hp - (n - block));
        ev.push({ e: 'hurt', who: p.id, n: n - block, block, hp: p.hp });
        if (!p.hp) ev.push({ e: 'down', who: p.id });
      }
    }
    if (!tripUp(s).length) {
      s.phase = 'end';
      s.won = false;
      ev.push({ e: 'lose' });
      return;
    }
  }
  for (const { f: foe, i } of tripFoes(s)) {
    if (foe.weak) foe.weak -= 1;
    foe.turn += 1;
    if (!foe.burn) continue;
    const n = foe.burn;
    foe.hp = Math.max(0, foe.hp - n);
    foe.burn -= 1;
    ev.push({ e: 'burned', i, n, hp: foe.hp });
    if (!foe.hp) ev.push({ e: 'foeDown', i });
  }
  if (!tripFoes(s).length) return win(r, s, ev);
  beginTurn(r, s);
  ev.push({ e: 'turn' });
}

/** 고른 것 하나를 s에 바로 적용한다. 할 수 없는 것이면 'bad move'를 던지고, 그때 s는 바뀌지 않는다 */
export function tripPlay(r: TripRules, s: TripState, move: string): TripEvent[] {
  const ev: TripEvent[] = [];
  const [head, a, b, ...rest] = move.split(':');
  if (rest.length) bad();
  if (head === 'w' && s.phase === 'road' && b === undefined && s.road[s.step].includes(a)) {
    s.kinds.push(a);
    if (a === 'event') {
      s.phase = 'event';
      const id = r.events[roll(s, r.events.length)].id;
      s.event = { id, who: s.party[1 + roll(s, 2)].id };
    } else if (a === 'rest') {
      s.phase = 'rest';
      for (const p of s.party) {
        const n = Math.min(p.max - p.hp, pct(p.max, r.cfg.rest));
        p.hp += n;
        ev.push({ e: 'heal', who: p.id, n });
      }
    } else {
      if (a === 'boss') ev.push({ e: 'say', who: s.party[1 + roll(s, 2)].id });
      startFight(r, s, a);
    }
  } else if (head === 'a' && s.phase === 'fight') act(r, s, a, b, ev);
  else if (head === 'i') useItem(r, s, a, b, ev);
  else if (move === 't' && s.phase === 'fight') endTurn(r, s, ev);
  else if (head === 'g' && s.phase === 'gift' && b === undefined && s.offer.includes(a)) {
    take(r, s, a);
    s.left -= 1;
    s.offer = s.left > 0 ? offer(r, s, 3) : [];
    if (!s.offer.length) next(s);
  } else if (head === 'e' && s.phase === 'event' && b === undefined && (a === 'a' || a === 'b')) {
    const e = r.events.find((x) => x.id === s.event!.id)!;
    if (a === 'a') {
      const p = s.party[roll(s, 3)];
      const n = Math.min(e.hurt, p.hp - 1);
      p.hp -= n;
      const [gift] = offer(r, s, 1);
      if (gift) take(r, s, gift);
      ev.push({ e: 'event', who: p.id, n: -n, gift: gift ?? null });
    } else {
      for (const p of s.party) p.hp = Math.min(p.max, p.hp + e.heal);
      ev.push({ e: 'event', who: null, n: e.heal, gift: null });
    }
    next(s);
  } else if (head === 'c' && s.phase === 'rest' && (b === '0' || b === '1') && a !== 'me' && s.party.some((p) => p.id === a)) {
    s.party.find((p) => p.id === a)!.bond += 1;
    if (!s.told.includes(a)) s.told.push(a);
    next(s);
  } else bad();
  return ev;
}
