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
  ['brk', '주황 눈금을 더 지우고', '주황 눈금을 더 지웁니다'],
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
export function skillOf(hero: ChapterHero, book: HeroBook, id: string, fork?: { patch: Patch } | null, guise = false): TripSkill {
  const m = book.moves[id];
  const { traits, level } = book.roster[hero.id];
  const might = hero.mul;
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
  const s = { gifts: fork ? ['fork'] : [], party: [{ id: hero.id, hp: hero.stats.hp, max: hero.stats.hp, shield: 0, boost: 0, acted: false }], fight: guise ? { turn: 1, foes: [], fx: { [hero.id]: { guise: 1 } } } : null, step: 0 } as unknown as TripState;
  return tripSkill(r, s, id);
}

// ── 갈래를 고르면 달라지는 것(2027-01-01) ──
// 앞뒤에 다 있는 값은 수로 견주고(turn.nums), 새로 생기거나 없어지는 일은 한 줄의 말로 적는다(turn.text). 말은 싸움의 표시 설명(trip/signs.ts)과 같다
export interface Turn {
  nums: { word: string; was: string; now: string }[];
  text: string;
}
/** 값의 이름과 단위. 앞에 있는 것부터 적는다 */
const NAMES: readonly (readonly [keyof TripSkill, string, string?])[] = [
  ['dmg', '피해'], ['shield', '방패'], ['heal', '회복'], ['burn', '불'], ['boost', '모은 힘'], ['counter', '받아치기'], ['summon', '부른 것'], ['drain', '되찾는 체력', '%'], ['vs_burn', '불붙은 적에게 더'],
  ['echo', '되비추는 힘', '%'], ['trace', '따라 긋는 피해', '%'], ['convert', '방패로 더하는 피해', '%'], ['bell', '종'], ['shell', '포탄'], ['well', '샘물'], ['pin', '먼저 쏘는 화살'], ['pull', '가져오는 방패'], ['bud', '다치면 차는 체력'],
  ['bank', '남기는 기력'], ['energy', '얻는 기력'], ['cost', '드는 기력'], ['mark', '틈'], ['weak', '힘 빠짐'], ['delay', '늦추기'], ['cover', '앞에 서기'], ['taunt', '눈길 끌기'], ['pass', '넘치는 피해'], ['send', '보내는 별'], ['join', '함께 쓰는 방패'],
];
/** 새로 생기는 일: 이어질 때와 끝날 때 */
const NEWS: readonly (readonly [keyof TripSkill, (n: number) => readonly [string, string]])[] = [
  ['burn', (n) => [`차례 끝마다 ${n}만큼 타는 불을 붙이고`, `차례 끝마다 ${n}만큼 타는 불을 붙입니다`]],
  ['mark', () => ['다음 공격에 더 아프게 맞는 틈을 내고', '다음 공격에 더 아프게 맞는 틈을 냅니다']],
  ['weak', () => ['적의 피해를 줄이고', '적의 피해를 줄입니다']],
  ['delay', () => ['적이 하려던 일을 다음 차례로 미루고', '적이 하려던 일을 다음 차례로 미룹니다']],
  ['vs_burn', (n) => [`불붙은 적을 ${n}만큼 더 아프게 때리고`, `불붙은 적을 ${n}만큼 더 아프게 때립니다`]],
  ['trace', (n) => [`앞 동료가 준 피해의 ${n}%를 더 주고`, `앞 동료가 준 피해의 ${n}%를 더 줍니다`]],
  ['convert', () => ['두른 방패를 피해에 더하고', '두른 방패를 피해에 더합니다']],
  ['pass', () => ['넘친 피해를 옆의 적에게 주고', '넘친 피해를 옆의 적에게 줍니다']],
  ['pin', (n) => [`그 적이 공격할 때 먼저 ${n}만큼 쏘고`, `그 적이 공격할 때 먼저 ${n}만큼 쏩니다`]],
  ['pull', (n) => [`적의 방패를 ${n}만큼 가져오고`, `적의 방패를 ${n}만큼 가져옵니다`]],
  ['shell', (n) => [`다음 차례에 ${n}만큼 때리는 포탄을 떨어뜨리고`, `다음 차례에 ${n}만큼 때리는 포탄을 떨어뜨립니다`]],
  ['drain', (n) => [`준 피해의 ${n}%만큼 체력을 되찾고`, `준 피해의 ${n}%만큼 체력을 되찾습니다`]],
  ['shield', (n) => [`피해를 ${n}만큼 먼저 막는 방패를 두르고`, `피해를 ${n}만큼 먼저 막는 방패를 두릅니다`]],
  ['heal', (n) => [`체력을 ${n}만큼 채우고`, `체력을 ${n}만큼 채웁니다`]],
  ['boost', (n) => [`다음 공격이 ${n}만큼 세지고`, `다음 공격이 ${n}만큼 세집니다`]],
  ['counter', (n) => [`맞으면 ${n}만큼 되받아치고`, `맞으면 ${n}만큼 되받아칩니다`]],
  ['summon', (n) => [`두 차례 동안 차례 끝에 적을 ${n}만큼 때리고`, `두 차례 동안 차례 끝에 적을 ${n}만큼 때립니다`]],
  ['cover', () => ['적의 공격을 대신 맞고', '적의 공격을 대신 맞습니다']],
  ['taunt', () => ['적이 이 사람을 노리게 하고', '적이 이 사람을 노리게 합니다']],
  ['energy', (n) => [`기력을 ${n} 채우고`, `기력을 ${n} 채웁니다`]],
  ['bud', (n) => [`다치면 체력이 ${n}만큼 차게 하고`, `다치면 체력이 ${n}만큼 차게 합니다`]],
  ['well', (n) => [`세 차례 동안 체력을 ${n}만큼 채우고`, `세 차례 동안 체력을 ${n}만큼 채웁니다`]],
  ['bell', (n) => [`다섯 번 울리면 모든 적을 ${n}만큼 때리는 종을 달고`, `다섯 번 울리면 모든 적을 ${n}만큼 때리는 종을 답니다`]],
  ['bank', (n) => [`남은 기력을 ${n}까지 다음 차례로 넘기고`, `남은 기력을 ${n}까지 다음 차례로 넘깁니다`]],
  ['send', () => ['모은 별을 그 동료에게 보내고', '모은 별을 그 동료에게 보냅니다']],
  ['join', () => ['그 동료와 방패를 나눠 쓰고', '그 동료와 방패를 나눠 씁니다']],
];
const COUNT = ['', '한', '두', '세', '네', '다섯', '여섯'];
const foeward = (k: TripSkill) => k.to === 'foe' || k.to === 'foes' || k.to === 'random';
/** 받침이 있으면 앞의 것 */
const josa = (word: string, yes: string, no: string) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? yes : no);

/** 갈래를 고르기 전(a)과 고른 뒤(b) */
export function turnOf(a: TripSkill, b: TripSkill): Turn {
  const of = (k: TripSkill, key: keyof TripSkill) => Number(k[key] ?? 0);
  const nums = NAMES.flatMap(([key, word, unit = '']) => {
    const [was, now] = [of(a, key), of(b, key)];
    return was !== now && ((was && now) || key === 'cost') ? [{ word, was: `${was}${unit}`, now: `${now}${unit}` }] : [];
  });
  const list: (readonly [string, string])[] = [];
  const [hits, had] = [b.hits || 1, a.hits || 1];
  if (b.dmg && (!a.dmg || a.to !== b.to || hits !== had)) {
    const whom = a.dmg && a.to === b.to ? '' : b.to === 'foes' ? '모든 적을 ' : b.to === 'random' ? '아무 적이나 ' : a.dmg ? '적 하나만 ' : '적 하나를 ';
    const how = `${whom}${a.dmg ? '' : `${b.dmg}만큼 `}${hits !== had ? `${COUNT[hits] ?? hits} 번 ` : ''}`;
    list.push([`${how}때리고`, `${how}때립니다`]);
  }
  // 받는 사람이 바뀐 것. 적을 때리게 되면 방패와 회복은 자신의 것이 된다
  const gives = (['shield', 'heal', 'boost', 'energy', 'bud'] as const).filter((key) => of(b, key) && key !== 'energy');
  if (a.to !== b.to && !foeward(b)) {
    const whom = `${a.dmg && !b.dmg ? '때리는 대신 ' : ''}${b.to === 'allies' ? '모두에게 ' : b.to === 'ally' ? '한 사람에게 ' : '자신에게 '}`;
    list.push([`${whom}쓰고`, `${whom}씁니다`]);
  } else if (foeward(b) && (a.to === 'ally' || a.to === 'allies') && gives.length) {
    const what = josa(gives.map((key) => NAMES.find(([k]) => k === key)![1]).join(', '), '은', '는');
    list.push([`${what} 자신에게 쓰고`, `${what} 자신에게 씁니다`]);
  }
  const brk = b.dmg ? b.brk - (a.dmg ? a.brk : 0) : 0;
  if (brk) {
    const n = `주황 눈금을 ${['', '하나', '둘', '셋'][Math.abs(brk)] ?? Math.abs(brk)} ${brk > 0 ? '더' : '덜'} `;
    list.push([`${n}지우고`, `${n}지웁니다`]);
  }
  for (const [key, say] of NEWS) if (of(b, key) && !of(a, key)) list.push(say(of(b, key)));
  const lost = NAMES.filter(([key]) => key !== 'cost' && key !== 'dmg' && of(a, key) && !of(b, key)).map(([, word]) => word);
  let text = list.length ? `${list.slice(0, -1).map(([on]) => `${on} `).join('')}${list.at(-1)![1]}.` : '';
  if (lost.length) text += ` ${josa(lost.join(', '), '은', '는')} 없어집니다.`;
  if (!text) {
    // 하는 일은 같고 크기만 다르다
    const by = NAMES.filter(([key]) => key !== 'cost' && of(a, key) !== of(b, key));
    const [up, down] = [by.filter(([key]) => of(b, key) > of(a, key)), by.filter(([key]) => of(b, key) < of(a, key))];
    const say = (l: typeof by) => josa(l.map(([, word]) => word).join(', '), '이', '가');
    text = [up.length ? `${say(up)} 늘어납니다.` : '', down.length ? `${say(down)} 줄어듭니다.` : ''].filter(Boolean).join(' ');
  }
  return { nums, text: text.trim() };
}
