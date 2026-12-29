import { tripSkill, type TripGift, type TripRules, type TripSkill } from '../../game/tripRules';
import { ink } from './ink';

/** 기술의 갈래가 보이는 모양(2026-12-29): 표시 여덟과 큰 강화의 바뀌는 숫자. 이펙트는 forkScenes.ts */

type Sign = NonNullable<TripGift['sign']>;
/** 표시마다의 이름(색은 four.css의 .sg). 방패와 불은 상태 표식(states.webp)과 같은 것이고 나머지는 marks-forks.webp(3×2)의 칸이다 */
const SIGNS: Record<Sign, [string, string]> = {
  칼: ['blade', '0% 0%'], 물방울: ['drop', '50% 0%'], 별: ['star', '100% 0%'], 바람: ['wind', '0% 100%'], 하트: ['heart', '50% 100%'], 시계: ['clock', '100% 100%'],
  방패: ['guard st', '75% 0%'], 불: ['fire st', '0% 20%'],
};
/** 기술 표식의 오른쪽 아래에 붙는 표시. deep이면 큰 강화: 바탕의 먹이 붉고 조금 크다 */
export const signOf = (sign: Sign, deep = false) => `<span class="sg ${SIGNS[sign][0]}${deep ? ' deep' : ''}" aria-hidden="true">${ink('splat', 2)}<i style="--p:${SIGNS[sign][1]}"></i></span>`;

/** 숫자마다의 낱말. 숫자 강화(hero_rules)가 쓰는 것과 같다. 앞에 있는 것부터 보인다 */
const WORDS: [keyof TripSkill, string, string?][] = [
  ['dmg', '피해'], ['shield', '방패'], ['heal', '회복'], ['counter', '반격'], ['summon', '부르기'], ['boost', '다음 공격'], ['burn', '불'], ['drain', '흡수', '%'], ['cost', '기력'], ['brk', '끊기'], ['weak', '약화'], ['vs_burn', '불붙은 적 피해'],
];
/** 큰 강화를 고르면 바뀌는 숫자. 많아야 둘 */
export function changesOf(r: TripRules, bag: readonly string[], g: TripGift) {
  const at = (gifts: readonly string[]) => tripSkill(r, { gifts, party: [], fight: null, step: 0 } as never, g.skill!);
  const now = at(bag);
  const then = at([...bag.filter((id) => r.gifts.find((x) => x.id === id)?.skill !== g.skill), g.id]);
  const say = (k: TripSkill, key: keyof TripSkill, unit = '') => `${k[key] ?? 0}${unit}${key === 'dmg' && Math.max(now.hits, then.hits) > 1 ? `×${k.hits}` : ''}`;
  return WORDS.map(([key, word, unit]) => [word, say(now, key, unit), say(then, key, unit)])
    .filter(([, a, b]) => a !== b)
    .slice(0, 2)
    .map(([word, a, b]) => `<span>${word} ${a} → <b>${b}</b></span>`)
    .join(' ');
}
