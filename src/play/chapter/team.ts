import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, src } from '../trip/kit';
import { press, shake, stamp } from '../trip/motion';
import { edges, level, push, rankTag, short, standing } from './parts';
import { pageOf, type Page, type Stage } from './stage';

/**
 * 편성(2026-12-31): 위에 다섯 자리(앞의 셋이 싸우고 뒤의 둘이 기다린다), 아래에 가진 동료.
 * 규칙은 하나다: 둘을 차례로 누르면 자리가 바뀐다. 자리와 자리, 자리와 아래의 얼굴이 모두 같다. 처음에는 아무것도 골라져 있지 않다. 나는 늘 첫 자리다.
 */
export function teamPage(stage: Stage): Page {
  const { saga } = stage;
  const all = Object.values(saga.book.heroes).filter((h) => h.id !== 'me').sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)).map((h) => h.id);
  const team = [...saga.team];
  const seats = Math.min(5, all.length + 1);
  while (team.length < seats) team.push(all.find((id) => !team.includes(id))!);
  /** 먼저 누른 사람 */
  let held: string | null = null;
  const el = pageOf('ch-team', `<img class="tk-back" src="${src('bg-camp-ruin')}" alt=""><i class="tk-dim"></i><div class="ch-seats"><div class="ch-rank">${ink('claw', 1)}<small><b>앞</b>싸우는 셋</small><span></span></div><div class="ch-rank late">${ink('claw', 1, '', 'turn')}<small><b>뒤</b>기다리는 둘 · 경험치는 같이 받습니다</small><span></span></div>${push('red ok', '확인', 5)}</div><nav class="ch-row" aria-label="동료">${ink('pool', 0, '', 'spill')}<div>${all.map((id, i) => `<button type="button" class="ch-mate" data-id="${id}">${standing(id, i, true)}<span class="ch-who">${short(saga.name(id))}</span><span class="ch-at"></span>${level(saga.hero(id)!.level)}</button>`).join('')}</div></nav>`, 'ch');
  const [near, far] = [...el.querySelectorAll<HTMLElement>('.ch-rank > span')];
  const row = el.querySelector<HTMLElement>('.ch-row > div')!;
  function draw() {
    const seat = (id: string, i: number) => `<button type="button" class="ch-mate front ${id === held ? 'on ch-held' : held && i ? 'to' : ''}" data-id="${id}" data-seat="${i}" aria-pressed="${id === held}" aria-label="${i < 3 ? '앞' : '뒤'} ${saga.name(id)} 레벨 ${saga.hero(id)!.level}">${standing(id, i, true)}<span class="ch-tell"><b>${short(saga.name(id))}</b></span>${level(saga.hero(id)!.level)}</button>`;
    near.innerHTML = team.slice(0, 3).map(seat).join('');
    far.innerHTML = team.slice(3).map((id, i) => seat(id, i + 3)).join('');
    for (const b of row.querySelectorAll<HTMLElement>('.ch-mate')) {
      const id = b.dataset.id!;
      b.classList.toggle('on', id === held);
      b.setAttribute('aria-pressed', `${id === held}`);
      b.querySelector('.ch-at')!.innerHTML = rankTag(team, id);
    }
    saga.team = [...team];
  }
  /** 한 사람을 눌렀다. 먼저 누른 사람이 있으면 둘의 자리를 바꾼다 */
  function choose(id: string, b: HTMLElement) {
    if (id === 'me') {
      sound.play('deny');
      stage.say('나는 늘 맨 앞에 섭니다', 1800);
      return void shake(b, 0.5);
    }
    const [i, j] = [held ? team.indexOf(held) : -1, team.indexOf(id)];
    // 처음 누른 사람이거나, 둘 다 팀 밖의 사람이면 고른 사람만 바뀐다. 같은 사람을 다시 누르면 놓는다
    if (!held || held === id || (i < 0 && j < 0)) {
      held = held === id ? null : id;
      sound.play('ui_click');
      return draw();
    }
    const moved = [i, j].filter((x) => x > 0);
    if (i > 0) team[i] = id;
    if (j > 0) team[j] = held;
    held = null;
    sound.play('trip_pick');
    draw();
    for (const x of moved) stamp(el.querySelector(`[data-seat="${x}"] .tk-pic`)!, 200);
  }
  el.addEventListener('click', (event) => {
    const b = (event.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.matches('.ok')) {
      sound.play('run_take');
      press(b);
      return stage.next('book');
    }
    if (b.dataset.id) choose(b.dataset.id, b);
  });
  return {
    el,
    ready: Promise.all(['bg-camp-ruin', ...all.slice(0, 12)].map(load)),
    size() {
      if (!near.childElementCount) draw();
      edges(row);
    },
  };
}
