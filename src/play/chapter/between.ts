import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, src } from '../trip/kit';
import { paint, press, rise, stamp } from '../trip/motion';
import { guided, swapGuide } from '../trip/guide';
import { runBack } from '../trip/runBack';
import { foePic, push, short, standing } from './parts';
import { calm, pageOf, wait, type Page, type Stage } from './stage';

/** 가만히 두면 이어지는 시간. 누르면 그때부터 다시 센다(자리를 고르는 동안에는 가지 않는다) */
const GO_MS = 2000;
const PICK_MS = 6000;

/** 싸움과 싸움 사이(2026-12-31): 위에 다음 적, 아래에 다섯. 얼굴 하나를 누르고 바꿀 사람을 누르면 자리가 바뀐다. 가만히 두면 스스로 이어진다 */
export function betweenPage(stage: Stage): Page {
  const { saga, signal } = stage;
  const run = saga.r;
  const { foes } = saga.book;
  const back = runBack(run.region, { kind: run.at === run.fights.length - 1 ? run.kind : 'fight' });
  const line = () => ['me', ...saga.front, ...run.team.map((m) => m.id).filter((id) => id !== 'me' && !saga.front.includes(id))];
  const el = pageOf(
    'ch-break',
    `<img class="tk-back" src="${src(back)}" alt=""><i class="tk-dim"></i><div class="ch-next">${ink('claw', 1)}${ink('claw', 1, '', 'turn')}<b class="ch-num">${run.at + 1} / ${run.fights.length}</b><span class="ch-foes" style="--m:${Math.max(2, run.fights[run.at].length)}">${run.fights[run.at].map((id) => foePic(id, foes[id] ?? '')).join('')}</span><small>${[...new Set(run.fights[run.at])].map((id) => foes[id] ?? '').join(', ')}</small></div>
    <section class="ch-foot">${ink('pool', 0, '', 'spill')}<div class="ch-five"></div><div class="ch-acts">${push('red on-go', '이어서', 5)}<i class="ch-wait" aria-hidden="true">${ink('bar', 0, '--c:#46332a')}<span>${ink('bar', 1, '--c:var(--fire)')}</span></i></div></section>`,
    'ch',
  );
  const five = el.querySelector<HTMLElement>('.ch-five')!;
  const go = el.querySelector<HTMLButtonElement>('.on-go')!;
  const fuse = el.querySelector<HTMLElement>('.ch-wait > span')!;
  let held: string | null = null;
  let busy = false;
  let timer = 0;
  let burn: Animation | null = null;

  const front = (id: string) => id === 'me' || saga.front.includes(id);
  /** 이 사람과 자리를 바꿀 수 있는 사람. 뒤의 둘끼리는 바꿀 것이 없다 */
  const others = (id: string) => (id === 'me' ? [] : run.team.map((m) => m.id).filter((x) => x !== 'me' && x !== id && (front(x) || front(id))));
  function draw() {
    five.innerHTML = line()
      .map((id, i) => {
        const m = run.team.find((x) => x.id === id)!;
        const to = held && others(held).includes(id);
        return `<button type="button" class="ch-mate ${front(id) ? 'front' : 'back'} ${held === id ? 'ch-held' : ''} ${to ? 'to' : ''}" data-id="${id}" aria-label="${saga.name(id)} 체력 ${m.hp}, ${front(id) ? '앞' : '뒤'}">${standing(id, i, front(id))}<span class="ch-hp"><b>${short(saga.name(id))}</b><i style="--v:${(m.hp / m.max).toFixed(3)}">${ink('bar', 0, '--c:#0d0a09')}<span>${ink('bar', 1, `--c:var(${m.hp / m.max < 0.35 ? '--fire' : '--moss'})`)}</span></i><em>${m.hp}</em></span></button>`;
      })
      .join('');
  }
  function count(ms: number) {
    clearTimeout(timer);
    burn?.cancel();
    if (!calm()) burn = fuse.animate([{ clipPath: 'inset(-20% 0 -20% 0)' }, { clipPath: 'inset(-20% 100% -20% 0)' }], { duration: ms, fill: 'forwards' });
    timer = window.setTimeout(() => void on(), ms);
  }
  async function on() {
    if (busy || signal.aborted) return;
    busy = true;
    clearTimeout(timer);
    go.classList.add('on');
    if (await stage.ask(() => saga.next())) return stage.next();
    go.classList.remove('on');
    busy = false;
  }
  go.onclick = () => {
    sound.play('run_take');
    press(go);
    void on();
  };
  // 손을 떼서 클릭이 오기 전에 다음 싸움이 시작되지 않게 한다. 자리를 고르면 아래에서 더 기다린다.
  five.addEventListener('pointerdown', (event) => {
    if (!busy && event.isPrimary && event.button === 0 && (event.target as Element).closest('.ch-mate')) count(held ? PICK_MS : GO_MS);
  });
  five.addEventListener('click', (event) => {
    const id = (event.target as Element).closest<HTMLElement>('.ch-mate')?.dataset.id;
    if (!id || busy) return;
    if (held && others(held).includes(id)) {
      const [a, b] = [held, id];
      const into = front(a) ? b : a;
      saga.front = saga.front.map((x) => (x === a ? b : x === b ? a : x));
      held = null;
      sound.play('trip_pick');
      draw();
      stamp(five.querySelector(`[data-id=${into}] .tk-pic`)!, 200);
      return count(GO_MS);
    }
    sound.play('ui_click');
    held = held === id || !others(id).length ? null : id;
    draw();
    count(held ? PICK_MS : GO_MS);
  });

  /** 처음 한 번: 자리를 바꿀 수 있는 두 사람을 밝힌다. 떠 있는 동안에는 이어지지 않는다 */
  async function teach() {
    const pair = () => [[...five.querySelectorAll('.front:not([data-id=me])')].at(-1), five.querySelector('.back')].filter((x) => !!x);
    if (guided('flowSwap') || pair().length < 2) return;
    await wait(500);
    // 기다리는 사이에 스스로 알아낸 사람에게는 밝히지 않는다
    if (!signal.aborted && !busy && !held) await swapGuide(stage.shell.root, pair, signal);
  }

  return {
    el,
    ready: Promise.all([back, ...run.fights[run.at].map((id) => `foe-${id}`), ...run.team.map((m) => m.id)].map(load)),
    size: () => five.childElementCount || draw(),
    shown() {
      el.querySelectorAll('.ch-foe').forEach((x, i) => rise(x, 260, i * 60));
      stamp(el.querySelector('.ch-num')!, 220, 60);
      paint(go, 240, 80);
      void teach().then(() => !busy && !signal.aborted && count(held ? PICK_MS : GO_MS));
    },
    close: () => clearTimeout(timer),
  };
}
