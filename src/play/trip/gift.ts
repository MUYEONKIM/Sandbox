import type { RunGift, RunView } from '../../net/run';
import { sound } from '../../sound/engine';
import { roadHelp } from '../../ui/helpText';
import { changesOf } from './forks';
import { guided, pickGuide } from './guide';
import { ink } from './ink';
import { load, src, tripKit } from './kit';
import { paint, stamp } from './motion';
import { arrows, failText, roadApp, windowOf, type RoadHost, type RoadWindow } from './road';
import { bookRun, wayFoot, type RoadBook, type RoadRun } from './roadMap';
import { tripShell } from './shell';

/** 챙긴 것이 아래 칸으로 날아가는 시간 */
const FLY_MS = 300;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** 챙기기(2026-12-27): 셋 중 하나. back은 뒤에 어둡게 깔리는 그림. take는 누르자마자 부르고, 끝나면 장막 없이 닫는다(바로 지도가 열린다) */
export function openGift(host: RoadHost, book: RoadBook, view: RoadRun & Pick<RunView, 'offer'>, take: (gift: string) => Promise<void>, { back = 'bg-ruin' }: { back?: string } = {}): RoadWindow {
  const shell = tripShell(host.parent, '챙기기', { help: roadHelp(view.land), cover: host.cover });
  const { root, modal } = shell;
  const R = bookRun(book);
  const kit = tripKit(R);
  const ends = new AbortController();
  const app = roadApp(shell, 'loot', { onClose: () => ends.abort() });
  app.innerHTML = `<div class="loot"><img class="loot-back" src="${src(back)}" alt="">${view.offer
    .map((id, i) => {
      const g = R.gift(id) as RunGift;
      return `<button type="button" class="lt ${g.fine ? 'fine' : ''}${g.fork ? ' forked' : ''}" data-v="${id}"><span class="pic">${ink('splat', i)}${g.fine ? ink('splat', i + 1, '', 'more') : ''}${kit.giftIcon(id)}</span><span class="tx"><b class="nm">${ink('stroke', i + 1)}<span>${g.name}</span></b>${g.fork ? `<small class="from">${R.rules.skills[g.skill!].name}</small>` : ''}<span class="does">${g.fork && g.fine ? changesOf(R.rules, view.bag, g) : g.text}</span><span class="for">${(g.who ? [g.who] : ['me', ...view.party]).map((who) => kit.face(who)).join('')}</span></span></button>`;
    })
    .join('')}</div>${wayFoot(R, kit, view)}`;
  const list = [...app.querySelectorAll<HTMLButtonElement>('.lt')];
  const bag = app.querySelector<HTMLElement>('.way-bag')!;

  /** 고른 것의 표식이 챙긴 것의 다음 자리로 간다 */
  function fly(b: HTMLElement, id: string) {
    const pic = b.querySelector<HTMLElement>('.pic > .ic, .pic > .plus')!;
    const spot = document.createElement('span');
    spot.innerHTML = kit.giftIcon(id);
    bag.append(spot);
    if (calm.matches) return Promise.resolve();
    const a = pic.getBoundingClientRect();
    const z = spot.getBoundingClientRect();
    const k = a.width / z.width;
    return spot.animate([{ transform: `translate(${a.left + a.width / 2 - z.left - z.width / 2}px, ${a.top + a.height / 2 - z.top - z.height / 2}px) scale(${k})` }, { transform: 'none' }], { duration: FLY_MS, easing: 'cubic-bezier(.5,0,.8,.6)' }).finished.then(() => undefined, () => undefined);
  }
  let busy = false;
  for (const b of list)
    b.onclick = async () => {
      if (busy) return;
      busy = true;
      const id = b.dataset.v!;
      shell.say('');
      sound.play('run_take');
      app.classList.add('chosen');
      b.classList.add('on');
      const late = window.setTimeout(() => app.classList.add('late'), FLY_MS + 240);
      try {
        await Promise.all([take(id), fly(b, id)]);
        modal.close();
      } catch (e) {
        if (!modal.isOpen) return;
        shell.say(failText(e));
        sound.play('deny');
        bag.lastElementChild?.remove();
        app.classList.remove('chosen');
        b.classList.remove('on');
        busy = false;
      } finally {
        clearTimeout(late);
        app.classList.remove('late');
      }
    };
  arrows(root, () => list);
  const forked = [...view.offer, ...view.bag].some((id) => R.gift(id).fork);
  void Promise.all(['marks', 'states', 'ink-splat', 'ink-stroke', ...(forked ? ['marks-more', 'marks-forks'] : [])].map(load)).then(() => {
    if (!modal.isOpen) return;
    app.classList.add('ready');
    list.forEach((b, i) => {
      stamp(b.querySelector('.pic')!, 210, 40 + i * 70, (i - 1) * 3);
      paint(b.querySelector('.tx')!, 220, 120 + i * 70);
    });
    if (!guided('gift')) window.setTimeout(() => void pickGuide(root, 'gift', () => list, () => busy, ends.signal), 560);
  });
  return windowOf(shell);
}
