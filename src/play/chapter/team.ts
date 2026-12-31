import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, src } from '../trip/kit';
import { press, shake, stamp } from '../trip/motion';
import { level, push, short, standing } from './parts';
import { pageOf, type Page, type Stage } from './stage';

/**
 * 편성(2026-12-31): 위에 다섯 자리(앞의 셋이 먼저 싸우고 뒤의 둘이 기다린다), 아래에 가진 동료.
 * 자리 하나가 늘 골라져 있어, 아래의 얼굴을 누르면 그 자리에 선다. 이미 팀에 있는 사람을 누르면 두 자리가 바뀐다. 나는 늘 첫 자리다.
 */
export function teamPage(stage: Stage, first?: string): Page {
  const { saga } = stage;
  const all = Object.values(saga.book.heroes).filter((h) => h.id !== 'me').sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)).map((h) => h.id);
  const team = [...saga.team];
  const seats = Math.min(5, all.length + 1);
  while (team.length < seats) team.push(all.find((id) => !team.includes(id))!);
  let at = Math.max(1, first ? team.indexOf(first) : 1);
  const el = pageOf('ch-team', `<img class="tk-back" src="${src('bg-camp-ruin')}" alt=""><i class="tk-dim"></i><div class="ch-seats"><div class="ch-rank">${ink('claw', 1)}<small>앞</small><span></span></div><div class="ch-rank late">${ink('claw', 1, '', 'turn')}<small>뒤</small><span></span></div>${push('red ok', '이대로', 5)}</div><nav class="ch-row" aria-label="동료">${ink('pool', 0, '', 'spill')}<div>${all.map((id, i) => `<button type="button" class="ch-mate" data-id="${id}">${standing(id, i, true)}<span class="ch-who">${short(saga.name(id))}</span>${level(saga.hero(id)!.level)}</button>`).join('')}</div></nav>`, 'ch');
  const [near, far] = [...el.querySelectorAll<HTMLElement>('.ch-rank > span')];
  const row = el.querySelector<HTMLElement>('.ch-row > div')!;
  function draw() {
    const seat = (id: string, i: number) => `<button type="button" class="ch-mate front ${i === at ? 'on' : ''}" data-seat="${i}" aria-pressed="${i === at}" aria-label="${i < 3 ? '앞' : '뒤'} ${saga.name(id)} 레벨 ${saga.hero(id)!.level}">${standing(id, i, true)}<span class="ch-tell"><b>${short(saga.name(id))}</b></span>${level(saga.hero(id)!.level)}</button>`;
    near.innerHTML = team.slice(0, 3).map(seat).join('');
    far.innerHTML = team.slice(3).map((id, i) => seat(id, i + 3)).join('');
    for (const b of row.querySelectorAll<HTMLElement>('.ch-mate')) b.classList.toggle('ch-in', team.includes(b.dataset.id!));
    saga.team = [...team];
  }
  el.querySelector('.ch-seats')!.addEventListener('click', (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.matches('.ok')) {
      sound.play('run_take');
      press(b);
      return stage.next('book');
    }
    const i = +b.dataset.seat!;
    if (!i) {
      sound.play('deny');
      return void shake(b, 0.5);
    }
    sound.play('ui_click');
    at = i;
    draw();
  });
  row.addEventListener('click', (event) => {
    const id = (event.target as Element).closest<HTMLElement>('.ch-mate')?.dataset.id;
    if (!id) return;
    const was = team.indexOf(id);
    if (was === at) return void shake(el.querySelector(`[data-seat="${at}"]`)!, 0.4);
    if (was > 0) team[was] = team[at];
    team[at] = id;
    sound.play('trip_pick');
    draw();
    stamp(el.querySelector(`[data-seat="${at}"] .tk-pic`)!, 200);
  });
  return { el, ready: Promise.all(['bg-camp-ruin', ...all.slice(0, 12)].map(load)), size: () => near.childElementCount || draw() };
}
