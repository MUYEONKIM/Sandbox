import { folkScene } from './folk';
import { guestScene } from './guests';
import type { TripRun } from './run';

/** 네 기술 원정의 전투에만 쓰는 것(2026-12-29): 새 기술이 빌려 쓰는 장면, 얼굴에 차는 필살기, 도발과 반격과 부르기의 표식 */

/** 새 기술의 장면과 소리. 하는 일이 닮은 기존 기술의 것을 쓴다(scenes.ts, sound/catalog.ts) */
const LIKE: Record<string, string> = {
  parry: 'stand', push: 'cut', breathe: 'stand', bash: 'cut', clearway: 'stand', united: 'flurry',
  steam: 'pour', orderup: 'pour', icecup: 'dose', tray: 'anvil', groupcup: 'shot', closing: 'pour',
  ram: 'hammer', spark: 'forge', clang: 'anvil', temper: 'anvil', bellows: 'forge', smash: 'hammer',
  needle: 'point', sample: 'point', rounds: 'aid', wrap: 'aid', care: 'aid', surgery: 'aid',
  gather: 'chart', beam: 'ray', guide: 'ray', halo: 'chart', bird: 'chart', shower: 'meteor',
  hawk: 'stand', hook: 'pick', snare: 'rope', windcoat: 'stand', leap: 'pick', avalanche: 'gale',
  sear: 'flame', chop: 'pan', simmer: 'meal', lid: 'stand', taste: 'meal', feast: 'meal',
};
/** other면 다른 모습일 때의 장면 */
export const likeOf = (id: string, other = false) => LIKE[id] ?? folkScene(id) ?? guestScene(id, other) ?? id;

/** 사람마다 고르는 기술이 넷인 판 */
export const isFour = (R: TripRun) => R.s.party.some((h) => R.rules.heroes[h.id].skills.length === 4);
export const specialOf = (R: TripRun, who: string) => R.rules.heroes[who].special;
/** 얼굴에 찬 만큼(0~1). 필살기가 없는 사람은 null */
export const gaugeOf = (R: TripRun, who: string) => {
  const need = R.rules.heroes[who].gauge;
  return specialOf(R, who) && need ? Math.min(1, (R.fight?.fx?.[who]?.gauge ?? 0) / need) : null;
};
/** 얼굴 칸에 붙는 표식: 도발, 반격, 부른 것 */
export const vowsOf = (R: TripRun, who: string): [string, number | string][] => {
  const fx = R.fight?.fx?.[who];
  return fx ? [['taunt', fx.taunt ? '' : 0], ['counter', fx.counter ?? 0], ['summon', fx.summon ?? 0]] : [];
};
/** 이번 차례를 미룬 적 */
export const delayed = (R: TripRun, i: number) => !!R.fight?.fx?.[i]?.delay;

/** 필살기의 장면은 처음 한 번은 끝까지 보인다. 이 기기에서 본 것은 누르면 건너뛴다 */
const SEEN = 'trip-specials';
const read = () => {
  try {
    return new Set((localStorage.getItem(SEEN) ?? '').split(' '));
  } catch {
    return new Set<string>();
  }
};
export const seenSpecial = (id: string) => read().has(id);
export const sawSpecial = (id: string) => {
  try {
    localStorage.setItem(SEEN, [...read().add(id)].filter(Boolean).join(' '));
  } catch {
    // 저장소가 막힌 기기에서는 매번 끝까지 보인다
  }
};
