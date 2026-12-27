import { TripError } from '../../net/trip';
import { sound } from '../../sound/engine';
import { load, src, tripKit } from './kit';
import { FAILED, windowOf, type RoadHost, type RoadWindow } from './road';
import { bookRun, type RoadBook } from './roadMap';
import { tripShell } from './shell';
import { tripScreen } from './ui';

/**
 * 갈림길의 쉼터에서 여는 창 둘(2026-12-27): 동료와의 이야기, 동료 바꾸기. 쉬기와 챙기기는 맵에서 한다(game/runCell.ts).
 * 모양은 걷는 여정의 쉼터(plain.ts openPlainCamp)와 같다.
 */
const MIST = '<i class="mist"></i>';
const BACK = 'bg-camp';

export interface RunTale {
  say: string;
  replies: { t: string; mood: 'smile' | 'fond'; a: string }[];
}

/** 이야기 하나. tell은 고른 답을 보내고 오른 호감을 준다 */
export function openRunTalk(host: RoadHost, book: RoadBook, who: string, tale: RunTale, tell: (reply: 0 | 1) => Promise<number>): RoadWindow {
  const shell = tripShell(host.parent, '이야기', { help: 'crossroad', cover: host.cover, calm: true });
  const { modal, root, say } = shell;
  void load(BACK);
  const { stand, face, name } = tripKit(bookRun(book));
  const app = document.createElement('div');
  app.id = 'app';
  app.dataset.at = 'camp';
  app.innerHTML = `<div id="back" aria-hidden="true"><img class="on" src="${src(BACK)}" alt=""><i class="blaze"></i></div><main id="screen"></main>`;
  root.append(app);
  const screen = app.querySelector<HTMLElement>('#screen')!;
  const show = (text: string, opts: readonly string[], mood = '', extra = '') => {
    screen.innerHTML = `<section class="talk one"><div class="cast">${stand(who, mood)}</div><div class="box">${MIST}<b class="nm">${name(who)}</b><p>${text}</p>${opts.length ? `<div class="opts">${opts.map((t, i) => `<button class="ember" data-v="${i}"><i class="seed"></i><span>${t}</span></button>`).join('')}</div>` : ''}</div>${extra}</section>`;
  };
  show(tale.say, tale.replies.map(({ t }) => t));
  const buttons = [...screen.querySelectorAll<HTMLButtonElement>('.opts button')];
  for (const b of buttons)
    b.onclick = async () => {
      const n = +b.dataset.v! as 0 | 1;
      sound.play('ui_click');
      b.classList.add('on');
      for (const one of buttons) one.disabled = true;
      say('');
      try {
        const gain = await tell(n);
        if (!modal.isOpen) return;
        const { a, mood } = tale.replies[n];
        show(a, [], mood, gain > 0 ? `<div class="mend"><span>${face(who, 1)}<b>호감 +${gain}</b></span></div>` : '');
        // 답을 다 읽으면 화면 아무 데나 눌러 닫는다.
        setTimeout(() => (screen.onclick = () => modal.close()), 250);
      } catch (e) {
        if (!modal.isOpen) return;
        say(e instanceof TripError && e.message !== 'failed' ? '지금은 할 수 없습니다.' : FAILED);
        sound.play('deny');
        for (const one of buttons) one.disabled = false;
        b.classList.remove('on');
      }
    };
  return windowOf(shell);
}

/** 동료 바꾸기. 같은 둘이면 그냥 닫는다 */
export function openRunSwap(host: RoadHost, book: RoadBook, party: readonly string[], swap: (two: readonly string[]) => Promise<void>): RoadWindow {
  const shell = tripShell(host.parent, '동료 바꾸기', { help: 'crossroad', cover: host.cover, calm: true });
  const screen = tripScreen(shell.root, bookRun(book), {
    onPlace: () => undefined,
    onGains: () => undefined,
    two: party,
    back: BACK,
    label: '바꾸기',
    leave: async (two) => {
      if (!party.every((id) => two.includes(id))) await swap(two);
      shell.modal.close();
    },
  });
  shell.whenClosed(() => screen.destroy());
  screen.open();
  return windowOf(shell);
}
