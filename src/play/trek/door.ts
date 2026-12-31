import { sound } from '../../sound/engine';
import { ink } from '../trip/ink';
import { load, src } from '../trip/kit';
import { paint, press, rise } from '../trip/motion';
import type { PlainWindow } from '../trip/plain';
import { arrows } from '../trip/road';
import { tripShell } from '../trip/shell';
import { Trek } from './client';
import { figure, stars } from './parts';
import { click, pageOf } from './stage';
import skin from './trek.css?inline';
import { openTrek } from './window';

/** 그림을 기다리는 가장 긴 시간 */
const READY_MS = 900;
const ART = { usual: ['bg-ruinwind', 'smith', 'stargazer'], deep: ['bg-ruincourt', 'foe-minotaur', 'me', 'chef-great', 'barista'] };

/**
 * 원정의 문(2026-12-31, trek.on이 켜져 있을 때만): 그림 둘 가운데 하나를 누른다. 동료 원정은 예전 창 그대로 열린다(usual).
 * 하던 깊은 원정이 있으면 그쪽에 [이어서]가 붙는다. 돌려주는 창은 지금 떠 있는 것(문이나 그다음 창)을 가리킨다.
 */
export function openDoor(host: { parent: HTMLElement; cover(on: boolean): void }, usual: () => PlainWindow): PlainWindow {
  const shell = tripShell(host.parent, '원정', { cover: host.cover });
  const { modal, root } = shell;
  let now: PlainWindow = {
    close: () => modal.close(),
    get isOpen() {
      return modal.isOpen;
    },
  };
  const style = document.createElement('style');
  style.textContent = skin;
  const half = (cls: string, art: string, who: string, name: string, n: number, over = '') => `<button type="button" class="tk-half ${cls}"><img class="tk-back" src="${src(art)}" alt="">${who}<span class="tk-word">${ink('claw', 1)}${ink('claw', 1, '', 'turn')}${over}<b class="tk-go red">${ink('stroke', n)}<span>${name}</span></b></span></button>`;
  const el = pageOf(
    'tk-door',
    `${half('usual', ART.usual[0], `<span class="tk-pic a">${figure('smith')}</span><span class="tk-pic b">${figure('stargazer')}</span>`, '동료 원정', 1)}${half('deep', ART.deep[0], `<img class="tk-lord" src="${src(ART.deep[1])}" alt=""><span class="tk-pic b">${figure('chef', 3)}</span><span class="tk-pic a">${figure('barista')}</span><span class="tk-pic c">${figure('me')}</span>`, '깊은 원정<small>시험판</small>', 4, stars(3))}`,
  );
  root.append(style, el);
  const halves = [...el.querySelectorAll<HTMLButtonElement>('.tk-half')];
  // 하던 판이 있는지 묻는 동안에도 누를 수 있다. 받은 판은 그대로 다음 창에 넘긴다
  const book = Trek.open();
  book.then(
    (trek) => {
      if (!trek?.run || trek.run.status !== 'on' || trek.run.stage === 'start' || !el.isConnected) return;
      const name = el.querySelector('.deep .tk-go > span')!;
      name.innerHTML = '깊은 원정<small>이어서</small>';
    },
    () => undefined,
  );
  let busy = false;
  click(el, '.tk-half', (b) => {
    if (busy) return;
    busy = true;
    sound.play('ui_click');
    press(b.querySelector('.tk-go')!);
    b.classList.add('on');
    window.setTimeout(() => {
      if (!modal.isOpen) return;
      modal.close();
      now = b.classList.contains('deep') ? openTrek(host, book) : usual();
    }, 130);
  });
  arrows(root, () => halves);
  void Promise.race([Promise.all([...ART.usual, ...ART.deep, 'marks-forks'].map(load)), new Promise((r) => setTimeout(r, READY_MS))]).then(() => {
    if (!modal.isOpen) return;
    el.classList.add('told');
    halves.forEach((b, i) => {
      b.querySelectorAll('.tk-pic').forEach((x, k) => rise(x.firstElementChild!, 300, i * 90 + k * 50));
      paint(b.querySelector('.tk-go')!, 240, 160 + i * 90);
    });
  });
  return {
    close: () => now.close(),
    get isOpen() {
      return now.isOpen;
    },
  };
}
