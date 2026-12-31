import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import type { TripKit } from '../trip/kit';
import type { TripRun } from '../trip/run';
import { tight } from './parts';

export const tipHtml = `<p class="tk-tip" hidden>${ink('claw', 1)}${ink('claw', 1, '', 'turn')}<b></b><span></span></p>`;
/** 지도와 내 성장의 아래 칸에 놓인 얻은 것들(2026-12-31). 누르거나 마우스를 대면 이름과 하는 일이 위에 뜬다 */
export const thingsHtml = (R: TripRun, kit: TripKit, bag: readonly string[]) =>
  bag.length ? `<span class="tk-bag">${bag.map((id) => `<button type="button" class="tk-thing" data-id="${id}" aria-label="${R.gift(id).name}. ${R.gift(id).text}">${kit.giftIcon(id)}</button>`).join('')}</span>${tipHtml}` : '';

export function tellThings(el: HTMLElement, root: ShadowRoot, tell: (b: HTMLElement) => { name: string; text: string }, signal: AbortSignal) {
  const tip = el.querySelector<HTMLElement>('.tk-tip');
  if (!tip) return;
  const things = [...el.querySelectorAll<HTMLButtonElement>('.tk-thing')];
  /** 눌러서 띄워 둔 것 */
  let kept: HTMLButtonElement | null = null;
  function show(b: HTMLButtonElement | null) {
    for (const x of things) x.classList.toggle('on', x === b);
    tip!.hidden = !b;
    if (!b) return;
    const g = tell(b);
    tip!.querySelector('b')!.textContent = g.name;
    tip!.querySelector('span')!.textContent = tight(g.text);
  }
  for (const b of things) {
    b.addEventListener('click', () => {
      sound.play('ui_click');
      kept = kept === b ? null : b;
      show(kept);
    });
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(b));
    b.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && show(kept));
  }
  // 다른 곳을 누르면 접는다
  root.addEventListener('pointerdown', (e) => {
    if (!kept || (e.target as Element).closest?.('.tk-thing')) return;
    kept = null;
    show(null);
  }, { signal });
}
