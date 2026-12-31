import { TripError } from '../../net/trip';
import type { TrekView } from '../../net/trek';
import type { TripRun } from '../trip/run';
import type { TripShell } from '../trip/shell';
import type { TripKit } from '../trip/kit';
import { bookRun, type RoadRun } from '../trip/roadMap';
import type { GrowthRun } from '../trip/growth';
import type { Trek } from './client';

/** 창 안의 한 화면. 창(window.ts)이 만들고 치운다 */
export interface Page {
  el: HTMLElement;
  /** 앞의 화면을 치우고 보이기 바로 전까지 기다릴 것(그림). 늦으면 창이 먼저 보인다 */
  ready?: Promise<unknown>;
  /** 보인 바로 뒤 */
  shown?(): void;
  size?(): void;
  close?(): void;
}
/** 화면이 창에서 쓰는 것 */
export interface Stage {
  readonly trek: Trek;
  readonly shell: TripShell;
  readonly R: TripRun;
  readonly kit: TripKit;
  /** 이 화면이 치워지면 끊긴다 */
  readonly signal: AbortSignal;
  /** 서버에 부탁하는 동안 누르기를 막는다. 거절되면 알리고 false(판이 바뀌었으면 창이 새로 그린다) */
  ask(work: () => Promise<unknown>): Promise<boolean>;
  /** 이만큼 동안 이 화면의 누르기를 받지 않는다. 앞의 화면에서 연달아 누르던 것이 새 단추에 닿지 않게 한다 */
  hold(ms: number): void;
  /** 지금 판의 화면으로 */
  next(): void;
  close(): void;
}

const calmed = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => calmed.matches;
export const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((done) => {
    const t = window.setTimeout(done, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), done()), { once: true });
  });
export const failText = (e: unknown) => (e instanceof TripError && e.message !== 'failed' ? '지금은 할 수 없습니다.' : '서버에 닿지 못했습니다. 다시 해 주세요.');

/** 별로 얻은 갈래까지 더한 가방(rules.gifts의 id). 전투의 셈이 보는 것과 같다 */
export const bagOf = (run: TrekView) => [...run.bag, ...run.team.flatMap((m) => (m.fork ? [`${m.tier >= 3 ? 'r_' : 'u_'}${m.fork}`] : []))];
/** 판과 땅마다 다른 수(0이 아니다). 지도의 칸이 판마다 다르게 어긋난다 */
const mixOf = (key: string) => [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 1 || 1;
/** 지도와 셈이 보는 꼴. 지도의 얼굴 셋은 이번에 싸울 사람들이다 */
export function roadRun(run: TrekView, front: readonly string[]): RoadRun & GrowthRun {
  return {
    mix: mixOf(`${run.id}:${run.land}`),
    land: run.land, road: run.road, at: run.at, path: run.path, next: run.next, party: [...front], bag: bagOf(run), pal: undefined,
    hp: Object.fromEntries(run.team.map((m) => [m.id, { hp: m.hp, max: m.max }])),
    pow: Object.fromEntries(run.team.map((m) => [m.id, m.pow])),
  };
}
export const bookOf = (trek: Trek) => bookRun({ rules: trek.rules, words: trek.words });

/** 화면 하나의 바탕: 이름이 app인 상자(원정의 모양이 여기에 걸린다) */
export function pageOf(at: string, html: string, cls = '') {
  const el = document.createElement('div');
  el.id = 'app';
  el.className = `tk ${cls}`;
  el.dataset.at = at;
  el.innerHTML = html;
  return el;
}
/** 누르는 것 모두: 소리와 한 번만 받기는 부르는 쪽에서 한다 */
export const click = (el: ParentNode, q: string, run: (b: HTMLButtonElement) => void) => {
  for (const b of el.querySelectorAll<HTMLButtonElement>(q)) b.addEventListener('click', () => run(b));
};
