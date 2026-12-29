import type { TripGift } from '../../game/tripRules';
import { ink } from './ink';

/** 기술의 갈래가 보이는 모양(2026-12-29): 표시 여덟. 바뀌는 숫자는 growth.ts, 이펙트는 forkScenes.ts */

type Sign = NonNullable<TripGift['sign']>;
/** 표시마다의 이름(색은 four.css의 .sg). 방패와 불은 상태 표식(states.webp)과 같은 것이고 나머지는 marks-forks.webp(3×2)의 칸이다 */
const SIGNS: Record<Sign, [string, string]> = {
  칼: ['blade', '0% 0%'], 물방울: ['drop', '50% 0%'], 별: ['star', '100% 0%'], 바람: ['wind', '0% 100%'], 하트: ['heart', '50% 100%'], 시계: ['clock', '100% 100%'],
  방패: ['guard st', '75% 0%'], 불: ['fire st', '0% 20%'],
};
/** 기술 표식의 오른쪽 아래에 붙는 표시. deep이면 큰 강화: 바탕의 먹이 붉고 조금 크다 */
export const signOf = (sign: Sign, deep = false) => `<span class="sg ${SIGNS[sign][0]}${deep ? ' deep' : ''}" aria-hidden="true">${ink('splat', 2)}<i style="--p:${SIGNS[sign][1]}"></i></span>`;
