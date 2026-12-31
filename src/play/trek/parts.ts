import { TRIP_ART as Art } from '../trip/art';
import { ink } from '../trip/ink';
import { pictured, src, type TripKit } from '../trip/kit';
import type { TrekMate } from '../../net/trek';

/** 깊은 원정 화면들이 같이 쓰는 조각(2026-12-31): 별, 가슴까지의 그림, 조각, 숫자 하나. 글자(HTML)로 돌려준다. 모양은 trek.css */

/** 별 셋. next만큼은 막 켜질 별이다 */
export const stars = (have: number, next = 0) =>
  `<span class="tk-stars" role="img" aria-label="별 ${have + next}">${[0, 1, 2].map((i) => `<i class="${i < have ? 'on' : i < have + next ? 'on new' : ''}"></i>`).join('')}</span>`;

/** 필살기 그림에서 얼굴의 자리: 가운데, 머리 위, 턱(그림 너비와 높이의 비율) */
const GREAT: Record<string, [number, number, number]> = {
  me: [0.79, 0.01, 0.27], barista: [0.735, 0, 0.3], smith: [0.745, 0.01, 0.31], doctor: [0.785, 0.02, 0.29], stargazer: [0.735, 0.02, 0.31], explorer: [0.705, 0.02, 0.34], chef: [0.71, 0, 0.35],
  shepherd: [0.75, 0.01, 0.31], trapper: [0.765, 0.01, 0.31], lamplighter: [0.7, 0.03, 0.29], watcher: [0.73, 0.01, 0.35], mirrorkeeper: [0.68, 0.03, 0.31], rosekeeper: [0.715, 0.01, 0.3], ringsmith: [0.74, 0.02, 0.29],
  duneguide: [0.735, 0.01, 0.3], cavepainter: [0.68, 0.03, 0.33], letterdiver: [0.74, 0.02, 0.31], eggkeeper: [0.75, 0.04, 0.34], glassblower: [0.72, 0.02, 0.3], gatekeeper: [0.73, 0.02, 0.29], namekeeper: [0.8, 0.02, 0.32],
  visitor_07: [0.72, 0.04, 0.30],
  visitor_08: [0.72, 0.04, 0.30],
  visitor_09: [0.72, 0.04, 0.30],
  visitor_10: [0.72, 0.04, 0.30],
  visitor_11: [0.72, 0.04, 0.30],
  visitor_12: [0.72, 0.04, 0.30],
  visitor_13: [0.72, 0.04, 0.30],
  visitor_01: [0.7, 0.03, 0.33], visitor_02: [0.74, 0.03, 0.25], visitor_03: [0.72, 0.02, 0.32], visitor_04: [0.7, 0.04, 0.29], visitor_05: [0.7, 0.04, 0.3], visitor_06: [0.72, 0.1, 0.31],
};
/** 서 있는 그림에서 얼굴의 자리. 모두 비슷해 하나로 쓴다 */
const STAND: [number, number, number] = [0.5, 0.035, 0.28];
const RATIO = { stand: 2 / 3, great: 1.494 };

/** 머리의 높이(--hh)에 맞춘 인물. 별 셋이면 필살기 그림이다. 칸의 가운데에 얼굴이 온다 */
export function figure(id: string, tier = 1, cls = '') {
  if (!pictured(id)) return `<span class="tk-fig bare ${cls}" data-tone="${id}"></span>`;
  const great = tier >= 3;
  const [x, top, chin] = great ? (GREAT[id] ?? GREAT.smith) : STAND;
  const h = 1 / (chin - top);
  const w = h * (great ? RATIO.great : RATIO.stand);
  return `<span class="tk-fig ${great ? 'great' : ''} ${cls}" data-id="${id}" style="--w:${w.toFixed(3)};--x:${(-x * w).toFixed(3)};--y:${(-top * h).toFixed(3)}"><img src="${src(great ? `${id}-great` : id)}" alt="" draggable="false"></span>`;
}
export const artOf = ({ id, tier }: Pick<TrekMate, 'id' | 'tier'>) => (tier >= 3 ? `${id}-great` : id);

/** 뒤에서 솟는 획. 세로로 세운 ink-wide다 */
export const rising = (cls = '', n = 0) => `<i class="tk-rise ${cls}" style="--n:${n}" aria-hidden="true"></i>`;

/** 조각 하나(금빛). 면 셋으로 깎인 모양 */
export const shard = '<svg class="tk-shard" viewBox="0 0 40 56" aria-hidden="true"><path fill="#f3c24d" d="M23 1 37 19 31 45 14 55 3 34 9 12z"/><path fill="#ffe9a4" d="M23 1 9 12 3 34 17 25z"/><path fill="#c98524" d="M37 19 31 45 14 55 24 30z"/></svg>';

/** 낱말과 그 뒤의 숫자가 줄 끝에서 갈라지지 않게 */
export const tight = (text: string) => text.replace(/ (?=[+−-]?\d)/g, '\u00a0');

/** 앞의 값에서 뒤의 값으로 */
export const TO = '<i class="tk-to" aria-label="에서"></i>';
/** 표식과 숫자(바뀌면 화살표와 바뀐 뒤) */
export const stat = (mark: string, now: number | string, to?: number | string) =>
  `<span class="tk-n">${mark}<b>${now}</b>${to === undefined || to === now ? '' : `${TO}<b class="up">${to}</b>`}</span>`;
/** 공격과 체력의 표식 */
export const ATK = '<i class="tk-mark atk" aria-label="공격"></i>';
export const HP = '<i class="tk-mark life" aria-label="체력"></i>';

/** 획 위의 이름 */
export const named = (text: string, n = 0, css = '') => `<b class="tk-name">${ink('stroke', n, css)}<span>${text}</span></b>`;
/** 크게 누르는 단추 */
export const act = (cls: string, text: string, n = 1) => `<button type="button" class="tk-go ${cls}">${ink('stroke', n)}<span>${text}</span></button>`;

/** 체력 줄과 남은 수 */
export const life = (kit: TripKit, m: { hp: number; max: number }) => `<span class="tk-hp">${kit.bar(m)}<b>${m.hp}</b></span>`;
/** 규칙에 없는 사람도 이름이 나오게 */
export const grades = Art.grades;

/** 전투의 얼굴 칸(trip/kit.ts의 bust와 같은 꼴)에 들어가는 필살기 그림 */
export function greatBust(id: string) {
  if (!pictured(id)) return undefined;
  const [x, top, chin] = GREAT[id] ?? GREAT.smith;
  const h = 1 / (chin - top);
  return `<span class="bust tk-bust" style="--w:calc(var(--hh) * ${(h * RATIO.great).toFixed(3)});--x:${(x * 100).toFixed(1)}%;--y:${(-top * h).toFixed(3)}"><div class="pt" data-id="${id}"><img src="${src(`${id}-great`)}" alt="" draggable="false"></div></span>`;
}
