import type { RunView } from '../../net/run';
import { tripPerk, tripSkill, type TripGift, type TripRules, type TripSkill, type TripState } from '../../game/tripRules';

/**
 * 이번 원정에서 얼마나 세졌는지(2026-12-30). 값은 모두 전투가 쓰는 tripSkill로 재고, 여기서는 그 값이 어디서 왔는지만 나눈다.
 * 화면은 growthPage.ts, 고르는 순간의 숫자는 gift.ts, 맵에서 뜨는 숫자는 game/runCell.ts.
 */
export type GrowthRun = Pick<RunView, 'party' | 'hp' | 'bag' | 'pow'>;

/** 기본, 마을 스텟, 장비, 이번 원정 */
export type Parts = readonly [number, number, number, number];
export interface Growth {
  /** 기술의 id. 체력이면 없다 */
  skill?: string;
  label: string;
  name: string;
  parts: Parts;
  /** 지금 값과 떠날 때의 값 */
  now: number;
  was: number;
  /** 때리는 횟수와 떠날 때의 횟수 */
  hits: number;
  hitsWas: number;
  /** 이 값 말고 이번 원정에서 바뀐 숫자들 */
  more: readonly Change[];
  /** 다른 기술로 바뀐 것이면 하는 일 한 줄. 옛 숫자와 견주지 않고 새 이름과 새 숫자만 보인다 */
  text?: string;
}
export interface Change {
  /** 바뀌는 사람. 없으면 모두의 것이다 */
  who?: string;
  word: string;
  was: string;
  now: string;
}

const ACT: Record<string, string> = { attack: '공격', skill: '스킬', guard: '방어' };
const TIMES = ['', '한 번', '두 번', '세 번', '네 번', '다섯 번', '여섯 번', '일곱 번', '여덟 번'];
const times = (n: number) => TIMES[n] ?? `${n}번`;

/** 기술에서 숫자로 보이는 것. 앞에 있는 것부터 */
const WORDS: readonly (readonly [string, string, string?])[] = [
  ['dmg', '피해'], ['hits', '횟수'], ['shield', '방패'], ['heal', '회복'], ['counter', '반격'], ['summon', '부르기'], ['shell', '포격'], ['plant', '심기'], ['well', '우물'], ['bell', '종'], ['hide', '숨기'], ['echo', '되비침'],
  ['boost', '다음 공격'], ['burn', '불'], ['vs_burn', '불붙은 적 피해'], ['drain', '흡수', '%'], ['convert', '방패로 피해', '%'], ['trace', '밑그림', '%'], ['cost', '기력'], ['energy', '얻는 기력'], ['brk', '끊기'], ['weak', '약화'],
];
/** 모두에게 드는 힘. 조건이 붙는 것(break_)은 숫자로 견줄 수 없어 글로만 보인다 */
const TEAM: readonly (readonly [string, string, (r: TripRules) => number, string?])[] = [
  ['first_energy', '첫 차례 기력', (r) => r.cfg.energy], ['start_shield', '시작 방패', () => 0], ['after_heal', '전투 뒤 회복', () => 0], ['all_shield', '셋이 움직이면 방패', () => 0], ['mark_pct', '틈 피해', (r) => r.cfg.mark, '%'],
];

export const crewIn = ({ party }: GrowthRun) => ['me', ...party.filter((id) => id !== 'me')];
/** 전투가 막 열린 때의 모습. 아직 아무도 움직이지 않았다 */
const stateOf = (view: GrowthRun, gifts: readonly string[]) =>
  ({ gifts, party: crewIn(view).map((id) => ({ id, ...view.hp[id], shield: 0, boost: 0, acted: false, bond: 0 })), fight: null, step: 0 }) as unknown as TripState;
const valueOf = (k: TripSkill, key: string) => Number((k as unknown as Record<string, unknown>)[key] ?? 0);
/** 한 기술의 앞뒤에서 바뀐 숫자들. skip은 빼고 */
export const between = (before: TripSkill, after: TripSkill, skip: readonly string[] = []): Change[] =>
  WORDS.flatMap(([key, word, unit = '']) => {
    const [a, b] = [valueOf(before, key), valueOf(after, key)];
    const say = (n: number) => (key === 'hits' ? times(n) : `${n}${unit}`);
    return a === b || skip.includes(key) ? [] : [{ who: after.who, word, was: say(a), now: say(b) }];
  });

/** 챙긴 뒤의 가방. 기술의 큰 강화는 작은 것을 갈아 끼우고, 물건의 큰 것은 작은 것과 함께 더해진다(서버의 run_give와 같다) */
export const bagWith = (bag: readonly string[], gift: string) => [...bag.filter((id) => !gift.startsWith('r_') || id !== `u_${gift.slice(2)}`), gift];

// 서버가 표의 값에 힘(백분율)을 곱하는 셈과 그 거꾸로
const scale = (n: number, pct: number) => Math.floor((n * pct + 50) / 100);
const unscale = (n: number, pct: number) => {
  const least = Math.ceil((n * 100 - 50) / pct);
  return scale(least, pct) === n ? least : Math.round((n * 100) / pct);
};
/** 체력의 힘을 곱하는 값. 불은 공격의 절반만, 백분율과 횟수는 곱하지 않는다 */
const HP_KEYS = new Set(['shield', 'heal']);
const FLAT = new Set(['hits', 'brk', 'weak', 'cost', 'energy', 'drain', 'convert', 'trace']);

/** 기술 하나의 가장 큰 값과 그 출처. renew면 갈래로 바뀐 기술은 새 기술로 센다 */
function skillGrowth(r: TripRules, view: GrowthRun, id: string, renew: boolean): Growth | null {
  const bare = { ...r, lunch: undefined, gear: undefined };
  const now = tripSkill(r, stateOf(view, view.bag), id);
  const left = tripSkill({ ...r, lunch: undefined }, stateOf(view, []), id);
  const keys = ['dmg', 'summon', 'heal', 'counter', 'shield', 'boost', 'burn'] as const;
  // 편성에 자리가 없는 예전 판에서는 첫 기술이 공격이고, 피해가 없으면 방어다
  const act = r.skills[id].special ? '필살기' : (ACT[r.acts?.[id] ?? ''] ?? (r.heroes[now.who].skills[0] === id ? '공격' : now.dmg ? '스킬' : '방어'));
  const fork = renew ? r.gifts.find((g) => g.fork && g.skill === id && view.bag.includes(g.id)) : undefined;
  if (fork) {
    const main = keys.find((k) => now[k]);
    const n = main ? valueOf(now, main) : 0;
    const hits = main === 'dmg' ? now.hits : 1;
    return { skill: id, label: act, name: fork.name, parts: [0, 0, 0, n], now: n, was: n, hits, hitsWas: hits, more: [], text: fork.text };
  }
  const key = keys.find((k) => now[k] && left[k]) ?? keys.find((k) => now[k]);
  if (!key) return null;
  const own = valueOf(tripSkill(bare, stateOf(view, []), id), key);
  const table = valueOf(r.skills[id], key);
  const pow = view.pow?.[r.skills[id].who];
  const [before, after] = (pow ? (HP_KEYS.has(key) ? pow.hp : pow.atk) : [100, 100]).map((n) => (FLAT.has(key) ? 100 : key === 'burn' ? Math.floor((100 + n) / 2) : n));
  const base = pow ? unscale(table, after) : table;
  const town = scale(base, before);
  // 특성이 더하는 몫은 그 사람의 기본에 넣는다
  const parts: Parts = [base + own - table, town - base, table - town + valueOf(left, key) - own, valueOf(now, key) - valueOf(left, key)];
  return { skill: id, label: act, name: now.name, parts, now: valueOf(now, key), was: valueOf(left, key), hits: key === 'dmg' ? now.hits : 1, hitsWas: key === 'dmg' ? left.hits : 1, more: between(left, now, [key, 'hits']) };
}

/** 최대 체력과 그 출처 */
function lifeGrowth(view: GrowthRun, who: string): Growth {
  const { max } = view.hp[who];
  const [before, after, base] = view.pow?.[who]?.hp ?? [100, 100, max];
  const [town, worn] = [scale(base, before), scale(base, after)];
  return { label: '체력', name: '', parts: [base, town - base, worn - town, max - worn], now: max, was: worn, hits: 1, hitsWas: 1, more: [] };
}

/** 한 사람의 지금: 기술들(강화한 필살기까지)과 체력. renew는 skillGrowth에 */
export function growthOf(r: TripRules, view: GrowthRun, who: string, renew = false): Growth[] {
  const own = view.bag.flatMap((id) => {
    const g = r.gifts.find((x) => x.id === id);
    return g?.skill && r.skills[g.skill]?.who === who ? [g.skill] : [];
  });
  return [...[...new Set([...r.heroes[who].skills, ...own])].flatMap((id) => skillGrowth(r, view, id, renew) ?? []), lifeGrowth(view, who)];
}

/** 모두에게 드는 힘: 떠날 때와 지금 */
export function teamGrowth(r: TripRules, view: GrowthRun): { word: string; was: number; now: number; unit: string }[] {
  const s = stateOf(view, view.bag);
  return TEAM.map(([key, word, base, unit = '']) => ({ word, was: base(r), now: base(r) + tripPerk(r, s, key), unit })).filter(({ was, now }, i) => !i || was !== now);
}

/** 이것을 챙기면 바뀌는 숫자들. 견줄 숫자가 없으면 빈다. 모두의 것은 사람마다 첫 공격의 피해로 보인다 */
export function changesOf(r: TripRules, view: GrowthRun, g: TripGift): Change[] {
  const [s, t] = [stateOf(view, view.bag), stateOf(view, bagWith(view.bag, g.id))];
  if (g.skill) {
    return between(tripSkill(r, s, g.skill), tripSkill(r, t, g.skill));
  }
  const crew = crewIn(view);
  /** 사람마다 이 값이 있는 첫 기술(공격이 먼저) */
  const each = (key: 'dmg' | 'burn', word: string) =>
    crew.flatMap((who) => {
      const id = r.heroes[who].skills.find((k) => r.skills[k][key]);
      if (!id) return [];
      const [a, b] = [tripSkill(r, s, id)[key], tripSkill(r, t, id)[key]];
      return a === b ? [] : [{ who, word, was: `${a}`, now: `${b}` }];
    });
  const add = (key: string) => tripPerk(r, t, key) - tripPerk(r, s, key);
  const life = add('max_hp');
  return [
    ...each('dmg', '공격'),
    ...each('burn', '불'),
    ...(life ? crew.map((who) => ({ who, word: '최대 체력', was: `${view.hp[who].max}`, now: `${view.hp[who].max + life}` })) : []),
    ...TEAM.flatMap(([key, word, base, unit = '']) => {
      const a = base(r) + tripPerk(r, s, key);
      return add(key) ? [{ word, was: `${a}${unit}`, now: `${a + add(key)}${unit}` }] : [];
    }),
  ];
}

/** 숫자로 견줄 수 없어 글도 함께 보여야 하는지: 갈래, 조건이 붙은 것, 숫자가 아닌 것 */
export function worded(g: TripGift, changes: readonly Change[]) {
  if (!changes.length || !g.skill) return true;
  if (g.fork) return !g.fine;
  const seen = new Set(WORDS.map(([key]) => key));
  return Object.keys(g.patch).some((key) => key !== 'form' && !seen.has(key));
}
