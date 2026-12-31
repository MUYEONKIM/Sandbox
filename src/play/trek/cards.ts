import { tripSkill, type TripGift, type TripRules, type TripSkill, type TripState } from '../../game/tripRules';
import type { TrekAfter, TrekCard, TrekMate, TrekView } from '../../net/trek';
import { bagWith } from '../trip/growth';
import { ink } from '../trip/ink';
import { GLYPH, sealOf } from '../trip/kit';
import { signOf } from '../trip/forks';
import { ATK, figure, HP, rising, stars, stat, tight, TO } from './parts';
import type { Trek } from './client';
import { lined } from './team';
import { bagOf, type Stage } from './stage';

/** 카드 한 장에 적는 것(2026-12-31). 숫자는 모두 전투가 쓰는 tripSkill로 잰다 */
export interface Change {
  /** GLYPH의 이름 */
  mark: string;
  was: number;
  now: number;
  unit?: string;
}
const KEYS: readonly (readonly [keyof TripSkill, string, string?])[] = [
  ['dmg', 'hit'], ['hits', 'hit', '번'], ['summon', 'summon'], ['shield', 'guard'], ['heal', 'heal'], ['counter', 'counter'], ['boost', 'boost'], ['burn', 'burn'], ['vs_burn', 'burn'], ['brk', 'brk'], ['weak', 'weak'],
];
/** 그 기술이 하는 일이 되는 숫자 */
const MAIN = new Set(['dmg', 'summon', 'shield', 'heal', 'counter', 'boost', 'burn']);
const HP_KEYS = new Set(['shield', 'heal']);
const FLAT = new Set(['hits', 'brk', 'weak']);

/** 기술의 대상 */
const AIMS: Record<string, string> = { foe: '한 적', foes: '모든 적', ally: '한 명', allies: '모두' };

/** 전투가 막 열린 때의 모습 */
const stateOf = (run: TrekView, gifts: readonly string[], mates: readonly TrekMate[] = run.team) =>
  ({ gifts, party: mates.map(({ id, hp, max }) => ({ id, hp, max, shield: 0, boost: 0, acted: false, bond: 0 })), fight: null, step: 0 }) as unknown as TripState;
const scale = (n: number, [now, after]: readonly [number, number]) => Math.floor((n * after) / now + 0.5);

/** 고른 뒤의 규칙: 지금 규칙에 그 사람의 것을 덮는다 */
const rulesWith = (rules: TripRules, who: string, { hero, skills, gifts, gear }: TrekAfter): TripRules => ({
  ...rules,
  heroes: { ...rules.heroes, [who]: hero },
  skills: { ...rules.skills, ...skills },
  gifts: rules.gifts.map((g) => gifts.find((n) => n.id === g.id) ?? g),
  ...((rules.gear || gear) && { gear: { ...rules.gear, ...gear } }),
});

/** 기술의 숫자 하나. mark가 없으면 글만 */
interface Worth {
  mark: string;
  text: string;
  up: boolean;
}
/** 별이 오르면 바뀌는 것 */
export interface Growing {
  who: string;
  tier: 2 | 3;
  gift: TripGift;
  /** 바뀌는 기술의 id와 본디 이름, 새 이름 */
  skill: string;
  from: string;
  to: string;
  changes: Change[];
  /** 바뀐 기술의 새 숫자. 별 둘은 다른 기술이 되므로 옛 숫자와 견주지 않고 이것만 적는다 */
  fresh: Change[];
  /** 다른 기술이 되는지(대상이 바뀌거나 한쪽 숫자가 줄어든다) */
  other: boolean;
  /** 옛 기술과 새 기술의 숫자. 나란히 보인다. up은 새로 생겼거나 커진 것 */
  old: Worth[];
  now: Worth[];
  /** 때리거나 돕는 대상이 바뀌었으면 새 대상 */
  aims: string;
  /** 첫 공격과 최대 체력 [지금, 고른 뒤] */
  atk: [number, number];
  life: [number, number];
}
export function growing(rules: TripRules, run: TrekView, card: Extract<TrekCard, { kind: 'tier' }>): Growing {
  const mate = run.team.find((m) => m.id === card.who)!;
  const gift = rules.gifts.find((g) => g.id === card.gift)!;
  const skill = gift.skill!;
  const bag = bagOf(run);
  const real = card.after;
  const then = real ? rulesWith(rules, card.who, real) : rules;
  const mates = real ? run.team.map((m) => (m.id === card.who ? { ...m, hp: real.hp, max: real.max } : m)) : run.team;
  const before = stateOf(run, bag);
  const [a, b] = [tripSkill(rules, before, skill), tripSkill(then, stateOf(run, bagWith(bag, gift.id), mates), skill)];
  const grown = (key: keyof TripSkill, n: number) => (real || FLAT.has(key) ? n : scale(n, HP_KEYS.has(key) ? card.hp : card.atk));
  const pairs = KEYS.map(([key, mark, unit]) => ({ key, mark, was: Number(a[key] ?? 0), now: grown(key, Number(b[key] ?? 0)), unit }));
  // 대상이 바뀌거나 한쪽 숫자가 줄어드는 갈래는 다른 기술이다. 옛 숫자와 견주면 약해진 것으로 읽히므로 새 숫자만 적는다
  const aims = a.to === b.to ? '' : (AIMS[b.to] ?? '');
  const other = a.to !== b.to || pairs.some((c) => c.now < c.was);
  const hits = (b.hits ?? 1) > 1 ? `×${b.hits}` : undefined;
  const fresh = pairs.flatMap(({ key, mark, now }) => (now > 0 && MAIN.has(key) ? [{ mark, was: 0, now, unit: key === 'dmg' ? hits : undefined }] : []));
  const changes: Change[] = other
    ? pairs.flatMap(({ key, mark, now, unit }) => (now > 0 && key !== 'hits' ? [{ mark, was: 0, now, unit: key === 'dmg' ? hits : unit }] : []))
    : pairs.flatMap(({ mark, was, now, unit }) => (was === now ? [] : [{ mark, was, now, unit }]));
  const worths = (side: 'was' | 'now', k: TripSkill): Worth[] => {
    const times = (n: number, x: TripSkill) => n * (x.hits ?? 1);
    return [
      ...(aims ? [{ mark: '', text: AIMS[k.to] ?? '', up: side === 'now' }] : []),
      ...pairs.flatMap((p) => {
        const n = p[side];
        // 그대로인 곁다리 숫자는 양쪽에서 뺀다: 달라진 것이 보이게
        if (!(n > 0) || p.key === 'hits' || (p.was === p.now && !MAIN.has(p.key))) return [];
        const up = side === 'now' && (p.key === 'dmg' ? times(p.now, b) > times(p.was, a) : p.now > p.was);
        const many = p.key === 'dmg' && (k.hits ?? 1) > 1 ? `×${k.hits}` : '';
        return [{ mark: p.mark, text: p.key === 'vs_burn' ? `불붙은 적 +${n}` : `${n}${many}`, up }];
      }),
    ];
  };
  const hit = strikeOf(rules, card.who);
  const dmg = hit ? tripSkill(rules, before, hit).dmg : 0;
  const next = !hit ? 0 : real ? tripSkill(then, stateOf(run, bagWith(bag, gift.id), mates), hit).dmg : scale(dmg, card.atk);
  const known = mate.fork && rules.gifts.find((g) => g.id === `u_${mate.fork}`);
  return {
    who: card.who, tier: card.tier, gift, skill, changes, fresh, aims, other, old: worths('was', a), now: worths('now', b),
    from: known ? known.name : rules.skills[skill].name,
    to: gift.name,
    atk: [dmg, next],
    life: [mate.max, real ? real.max : scale(mate.max, card.hp)],
  };
}
/** 그 사람의 첫 공격 */
const strikeOf = (rules: TripRules, who: string) => rules.heroes[who]?.skills.find((id) => rules.skills[id]?.dmg);
/** 아직 팀에 없는 사람의 공격과 체력 */
const bare = (rules: TripRules, run: TrekView, who: string) => {
  const hit = strikeOf(rules, who);
  const hp = rules.heroes[who]?.hp ?? 0;
  return { atk: hit ? tripSkill(rules, stateOf(run, run.bag, [{ id: who, hp, max: hp } as TrekMate]), hit).dmg : 0, hp };
};

/** 등급 하나에 오르는 몫(백분율). 서버의 trek_power와 같다 */
const GRADE_PCT = 4;
/** 등급이 level로 오르기 전과 뒤의 공격과 체력. 별을 뺀 값이라 다음 판의 동료 카드와 같다 */
export function raised({ r: run, rules, plain }: Trek, who: string, level: number) {
  const { pow } = run.team.find((m) => m.id === who)!;
  const was = 100 + GRADE_PCT * (level - 1);
  const by = (n: number, pct: number) => Math.floor((n * pct + 50) / 100);
  /** [지금, 오른 뒤]의 힘(백분율). 장비의 몫은 힘이 클수록 조금씩 준다(서버의 gear_pow) */
  const pct = (bare: number, worn: number): [number, number] => {
    const up = by(Math.round((bare * 100) / was), was + GRADE_PCT);
    return [worn, up + Math.round(((worn - bare) * up * (1200 - up)) / (bare * (1200 - bare)))];
  };
  const a = pct(pow.atk[0], plain[who]?.atk ?? pow.atk[0]);
  const h = pct(pow.hp[0], plain[who]?.hp ?? pow.hp[0]);
  const hit = strikeOf(rules, who);
  // 첫 공격이 반올림으로 그대로면 숫자가 오른 다른 공격을 보인다
  const hits = (rules.heroes[who]?.skills ?? []).filter((id) => rules.skills[id]?.dmg).map((id) => {
    const raw = Math.round((rules.skills[id].dmg * 100) / pow.atk[1]);
    const n = rules.skills[id].hits ?? 1;
    return { skill: id, strike: id === hit, now: by(raw, a[0]), next: by(raw, a[1]), hits: n > 1 ? `×${n}` : '' };
  });
  return { atk: hits.find((x) => x.next > x.now) ?? null, life: [by(pow.hp[2], h[0]), by(pow.hp[2], h[1])] as [number, number] };
}

export const changed = (list: readonly Change[], most = 3) => list.slice(0, most).map(({ mark, was, now, unit = '' }) => `<span class="w-${mark}">${was ? stat(GLYPH[mark], `${was}${unit}`, `${now}${unit}`) : `<span class="tk-n">${GLYPH[mark]}<b class="up">${now}${unit}</b></span>`}</span>`).join('');
/** 기술의 표식. 갈래의 표시가 붙는다 */
export const skillMark = ({ kit }: Stage, { gift, skill }: Growing, tier: number) => `<span class="plus">${kit.icon(skill)}${tier > 1 && gift.sign ? signOf(gift.sign, tier > 2) : ''}</span>`;

const plate = (hot: boolean) => `${ink('claw', 1, hot ? '--c:var(--clot)' : '')}${ink('claw', 1, hot ? '--c:var(--clot)' : '', 'turn')}`;
const worthHtml = (list: readonly Worth[], cls = '') => `<span class="tk-worth ${cls}">${list.slice(0, 4).map(({ mark, text, up }) => `<span class="tk-n ${mark && `w-${mark}`}">${mark ? GLYPH[mark] : ''}<b class="${up ? 'up' : ''}">${text}</b></span>`).join('')}</span>`;
/** 카드 한 장(단추) */
export function cardHtml(stage: Stage, run: TrekView, card: TrekCard, n: number): string {
  const { R, kit, trek } = stage;
  const wrap = (kind: string, pic: string, words: string, hot = false) =>
    `<button type="button" class="tk-pick ${kind}" data-v="${card.id}" style="--i:${n}">${hot ? rising('fire', 1) : ''}${rising('', n)}<span class="tk-pic">${pic}</span><span class="tk-word">${plate(hot)}${words}</span></button>`;
  if (card.kind === 'hero') {
    const own = trek.owned[card.who];
    const { atk, hp } = bare(R.rules, run, card.who);
    const start = run.stage === 'start';
    const goal = start && own?.goal ? `<span class="tk-goal">${own.goal.text}${own.goal.need > 1 ? `<b>${own.goal.n}/${own.goal.need}</b>` : ''}</span>` : '';
    return wrap('hero', figure(card.who), `${start ? '' : `<small class="tk-kind">새 동료</small>`}${stars(1)}<b class="nm">${own ? sealOf(own.grade, 'small') : ''}${kit.name(card.who)}</b><span class="tk-row">${stat(ATK, atk)}${stat(HP, hp)}</span>${start && own ? `<span class="tk-own"><small>조각</small>${shardBar(own.shards, own.cost)}</span>` : ''}${goal}`);
  }
  if (card.kind === 'tier') {
    const g = growing(R.rules, run, card);
    const great = card.tier === 3;
    const row = great || g.atk[0] !== g.atk[1] || g.life[0] !== g.life[1] ? `<span class="tk-row">${stat(ATK, g.atk[0], g.atk[1])}${stat(HP, g.life[0], g.life[1])}</span>` : '';
    return wrap(`tier ${great ? 'three' : 'two'}`, figure(card.who, card.tier - 1), `${stars(card.tier - 1, 1)}<b class="nm">${kit.name(card.who)}</b>${row}<span class="tk-skill">${skillMark(stage, g, card.tier)}<span>${great && !g.other ? `<b>${g.to}</b>` : `<span class="tk-two"><b class="old">${g.from}</b>${worthHtml(g.old, 'old')}<b>${g.to}</b>${worthHtml(g.now)}</span>`}${great && g.other ? '' : great ? `<span class="tk-ch">${g.aims ? `<em>${g.aims}</em>` : ''}${changed(g.changes, 2)}</span>` : `<small>${g.gift.text}</small>`}</span></span>`, true);
  }
  if (card.kind === 'item') {
    const g = R.gift(card.gift);
    return wrap(`thing ${g.fine ? 'fine' : ''}`, `<span class="tk-pot">${ink('splat', 2, '--c:var(--clot)', 'far')}${ink('splat', n)}${kit.giftIcon(card.gift)}</span>`, `<b class="nm">${g.name}</b><span class="tk-does">${tight(g.text)}</span>`);
  }
  return wrap('heal', `<span class="tk-pot">${ink('splat', 2, '--c:#5c6b35', 'far')}${ink('splat', 0)}<i class="tk-fire"></i></span>`, `<b class="nm">모두 회복</b><span class="tk-row">${lined(trek).map((m) => `<span class="tk-mend">${kit.face(m.id)}<b>${m.hp}</b>${TO}<b class="up">${Math.min(m.max, m.hp + Math.floor((m.max * card.n + 50) / 100))}</b></span>`).join('')}</span>`);
}

/** 조각 막대: 바탕, 전에 있던 만큼, 이번에 찬 만큼. 값은 --a와 --b(0~1) */
export function shardBar(n: number, cost: number, was = n) {
  const k = (v: number) => Math.min(1, cost ? v / cost : 1).toFixed(3);
  return `<span class="tk-shards"><span class="tk-bar" style="--a:${k(was)};--b:${k(n)}">${ink('bar', 0, '--c:#46332a')}<span class="cut late">${ink('bar', 1)}</span><span class="cut">${ink('bar', 1)}</span></span><em><b>${n}</b>${cost ? `/${cost}` : ''}</em></span>`;
}
