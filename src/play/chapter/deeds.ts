import type { ChapterHero } from '../../net/chapter';
import type { HeroBook } from '../../net/run';
import { tripSkill, type TripGift, type TripRules, type TripSkill, type TripState } from '../../game/tripRules';

/** 기술이 하는 일 한 줄(2026-12-31). 서버의 값에서 짓는다. 숫자는 표식 옆에 따로 적으므로 여기에는 말만 있다 */
const WHOM: Record<TripSkill['to'], string> = { foe: '적 하나를', foes: '모든 적을', random: '아무 적이나', self: '', ally: '한 사람에게 ', allies: '모두에게 ' };
/** 값이 있으면 붙는 말: 이어질 때와 끝날 때. 앞의 셋까지만 적는다 */
type Word = readonly [keyof TripSkill, string, string];
const WORDS: readonly Word[] = [
  ['recall', '쓰러진 한 사람을 일으키고', '쓰러진 한 사람을 일으킵니다'],
  ['echo', '앞 사람의 기술을 한 번 더 쓰고', '앞 사람의 기술을 한 번 더 씁니다'],
  ['pull', '적의 방패를 벗기고', '적의 방패를 벗깁니다'],
  ['pass', '넘친 피해를 옆의 적에게 주고', '넘친 피해를 옆의 적에게 줍니다'],
  ['delay', '공격을 한 차례 미루고', '공격을 한 차례 미룹니다'],
  ['brk', '깨기 칸을 더 깨고', '깨기 칸을 더 깹니다'],
  ['mark', '틈을 내고', '틈을 냅니다'],
  ['burn', '불을 붙이고', '불을 붙입니다'],
  ['weak', '힘을 빼고', '힘을 뺍니다'],
  ['convert', '두른 방패를 힘에 더하고', '두른 방패를 힘에 더합니다'],
  ['pin', '그 적이 공격할 때 먼저 쏘고', '그 적이 공격할 때 먼저 쏩니다'],
  ['drain', '준 피해의 일부만큼 체력을 되찾고', '준 피해의 일부만큼 체력을 되찾습니다'],
  ['cover', '앞에 서서 대신 맞고', '앞에 서서 대신 맞습니다'],
  ['taunt', '적의 눈길을 끌고', '적의 눈길을 끕니다'],
  ['heal', '체력을 채우고', '체력을 채웁니다'],
  ['bud', '다치면 체력이 차게 하고', '다치면 체력이 차게 합니다'],
  ['plant', '차례 끝에 체력을 채우고', '차례 끝에 체력을 채웁니다'],
  ['well', '세 차례 동안 체력을 채우고', '세 차례 동안 체력을 채웁니다'],
  ['shield', '방패를 두르고', '방패를 두릅니다'],
  ['counter', '맞으면 되받아치고', '맞으면 되받아칩니다'],
  ['summon', '차례 끝에 때릴 것을 부르고', '차례 끝에 때릴 것을 부릅니다'],
  ['boost', '다음 공격을 세게 하고', '다음 공격을 세게 합니다'],
  ['energy', '기력을 채우고', '기력을 채웁니다'],
  ['again', '한 번 더 움직이게 하고', '한 번 더 움직이게 합니다'],
  ['cool', '불을 끄고', '불을 끕니다'],
];
const MOST = 3;

export function deedOf(k: Partial<TripSkill>): string {
  const to = k.to ?? 'self';
  const foe = to === 'foe' || to === 'foes' || to === 'random';
  const list: [string, string][] = [];
  if (k.dmg) list.push((k.hits ?? 1) > 1 ? [`${WHOM[to]} ${k.hits}번 때리고`, `${WHOM[to]} ${k.hits}번 때립니다`] : [`${WHOM[to]} 때리고`, `${WHOM[to]} 때립니다`]);
  for (const [key, on, end] of WORDS) if (k[key]) list.push([on, end]);
  const some = list.slice(0, MOST);
  if (!some.length) return '';
  const text = `${some.slice(0, -1).map(([on]) => on).join(' ')} ${some.at(-1)![1]}.`.trim();
  return foe ? text : WHOM[to] + text;
}

// 서버의 hero_scale과 chapter_rules가 값에 힘을 곱하는 셈. 화면에는 싸움에서 보이는 수를 그대로 적어야 한다
const BY_HP = new Set(['bud', 'pull', 'well', 'plant', 'shield', 'heal', 'firstShield', 'guardShield', 'lowShield', 'extraHeal', 'extraShield', 'healShield']);
const BY_ATK = new Set(['pin', 'bell', 'shell', 'hide', 'layer', 'dmg', 'counter', 'summon', 'boost', 'vs_burn', 'lowDamage', 'firstBoost', 'extraBoost', 'weakDamage', 'attackDamage', 'extraSummon', 'vsFire', 'tide', 'slowTide', 'single', 'delayDamage', 'breakDmg', 'skillDmg', 'extraCounter']);
const BY_FIRE = new Set(['burn', 'extraBurn']);
type Patch = TripGift['patch'];
export interface Might {
  atk: number;
  hp: number;
}
const pct = (n: number, by: number) => Math.floor((n * by + 50) / 100);
function scaled(e: Patch, m: Might): Patch {
  const fire = (n: number) => Math.floor((pct(n, Math.floor((100 + m.atk) / 2)) * 2 * m.atk + Math.floor((100 + m.atk) / 2)) / (100 + m.atk));
  return Object.fromEntries(
    Object.entries(e).map(([k, v]) => {
      if (k === 'form') return [k, scaled(v as unknown as Patch, m) as unknown as string];
      if (typeof v !== 'number') return [k, v];
      return [k, BY_HP.has(k) ? pct(v, m.hp) : BY_ATK.has(k) ? pct(v, m.atk) : BY_FIRE.has(k) ? fire(v) : v];
    }),
  );
}
const EMPTY = { dmg: 0, hits: 1, brk: 0, burn: 0, mark: 0, weak: 0, vs_burn: 0, heal: 0, shield: 0, boost: 0, energy: 0, cover: 0, big: 0, cost: 0, to: 'self' };

/** 싸움이 막 열렸을 때 이 기술에 보이는 값. 특성과 갈래까지 전투와 같은 셈(tripSkill)을 지난다 */
export function skillOf(hero: ChapterHero, book: HeroBook, id: string, fork?: { patch: Patch } | null): TripSkill {
  const m = book.moves[id];
  const { traits, level } = book.roster[hero.id];
  const might = hero.mul ?? { atk: 6 * hero.stats.atk, hp: 6 * hero.stats.atk };
  const perks: Record<string, number> = {};
  for (const t of traits) for (const [k, n] of Object.entries(scaled(book.moves[t].effect, might))) perks[k] = (perks[k] ?? 0) + Number(n);
  const best = m.act === 'special' && level === 5 ? m.fine : null;
  const r = {
    heroes: { [hero.id]: { hp: hero.stats.hp, perks } },
    skills: { [id]: { ...EMPTY, ...scaled({ ...m.effect, ...best }, might), id, who: hero.id, name: m.name } },
    acts: { [id]: m.act === 'special' ? 'skill' : m.act },
    gifts: fork ? [{ id: 'fork', skill: id, patch: scaled(fork.patch, might) }] : [],
    steps: [],
    cfg: {},
  } as unknown as TripRules;
  const s = { gifts: fork ? ['fork'] : [], party: [{ id: hero.id, hp: hero.stats.hp, max: hero.stats.hp, shield: 0, boost: 0, acted: false }], fight: null, step: 0 } as unknown as TripState;
  return tripSkill(r, s, id);
}
