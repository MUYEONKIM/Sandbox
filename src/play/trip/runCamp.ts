import { buffText, foodIconUrl, loadFoodIcons } from '../../game/cooking';
import { heroBook, type LunchEvent } from '../../net/run';
import { sound } from '../../sound/engine';
import { heroScreen } from './heroes';
import { load, seat, seated, src, tripKit } from './kit';
import { roadHelp } from '../../ui/helpText';
import { failText, windowOf, type RoadHost, type RoadWindow } from './road';
import { bookRun, type RoadBook } from './roadMap';
import { runBack } from './runBack';
import { tripShell, type TripShell } from './shell';
import { tripScreen } from './ui';
import { stage3D } from './view3d';

/**
 * 갈림길의 쉼터에서 여는 창(2026-12-27): 동료와의 이야기, 동료 바꾸기, 불가에 앉아 보기(3D, 2026-12-30). 쉬기와 챙기기는 맵에서 한다(game/runCell.ts).
 * 모양은 걷는 여정의 쉼터(plain.ts openPlainCamp)와 같다.
 */
const MIST = '<i class="mist"></i>';
const campOf = (land: string) => runBack(land, { kind: 'rest' });

export interface RunTale {
  say: string;
  replies: { t: string; mood: 'smile' | 'fond'; a: string }[];
}

const backOf = (land: string) => `<div id="back" aria-hidden="true"><img class="on" src="${src(campOf(land))}" alt=""><i class="blaze"></i></div>`;

/** 이야기 하나를 screen에 펼친다. 답을 다 읽고 누르면 창을 닫는다 */
function tellTale({ modal, say }: TripShell, screen: HTMLElement, book: RoadBook, who: string, tale: RunTale, tell: (reply: 0 | 1) => Promise<number>) {
  const { stand, face, name } = tripKit(bookRun(book));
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
        say(failText(e));
        sound.play('deny');
        for (const one of buttons) one.disabled = false;
        b.classList.remove('on');
      }
    };
}

/** 이야기 하나. tell은 고른 답을 보내고 오른 호감을 준다 */
export function openRunTalk(host: RoadHost, book: RoadBook, land: string, who: string, tale: RunTale, tell: (reply: 0 | 1) => Promise<number>): RoadWindow {
  const shell = tripShell(host.parent, '이야기', { help: roadHelp(land), cover: host.cover, calm: true });
  void load(campOf(land));
  const app = document.createElement('div');
  app.id = 'app';
  app.dataset.at = 'camp';
  app.innerHTML = `${backOf(land)}<main id="screen"></main>`;
  shell.root.append(app);
  tellTale(shell, app.querySelector<HTMLElement>('#screen')!, book, who, tale, tell);
  return windowOf(shell);
}

/** 웃는 얼굴을 보고 이야기가 열리기까지 */
const SMILE_MS = 700;
/** 찬 체력이 떠 있는 때 */
const HEALED_MS = 5200;
export interface FireSeat {
  party: readonly string[];
  /** 막 찬 체력: 사람과 글 */
  healed?: readonly (readonly [who: string, line: string])[];
  /** 앉자마자 펼칠 이야기의 사람 */
  who?: string;
  taleOf(who: string): RunTale | null | undefined;
  tell(who: string, reply: 0 | 1): Promise<number>;
  /** 그릴 수 없어 닫혔다 */
  failed(): void;
}
/** 찬 체력을 나가는 단추와 겹치지 않는 첫 자리에 놓는다: 맨 윗줄에 가로로, 단추 아래에 가로로, 단추 아래에 세로로. 폭이 아니라 실제로 닿는지를 잰다 */
function fitHealed(box: HTMLElement | null, up: HTMLElement) {
  if (!box) return;
  const away = 8;
  const button = up.getBoundingClientRect();
  const low = `${Math.ceil(button.bottom + away)}px`;
  for (const [top, tall] of [['', false], [low, false], [low, true]] as const) {
    box.style.top = top;
    box.classList.toggle('tall', tall);
    const all = [...box.children].map((el) => el.getBoundingClientRect());
    if (all.every((a) => a.left >= away && a.right <= innerWidth - away && (a.right + away <= button.left || a.top >= button.bottom))) return;
  }
}
/** 불가에 앉아 본다(3D). 동료를 누르면 이야기가 그 위에 펼쳐진다. 이야기가 끝나거나 일어나면 작은 맵이다 */
export function openRunFire(host: RoadHost, book: RoadBook, land: string, { party, healed = [], who, taleOf, tell, failed }: FireSeat): RoadWindow {
  const shell = tripShell(host.parent, '쉼터', { cover: host.cover, calm: true });
  const { modal, root } = shell;
  modal.box.classList.add('near');
  const app = document.createElement('div');
  app.id = 'app';
  app.dataset.at = 'camp';
  const { face } = tripKit(bookRun(book));
  app.innerHTML = `<style>#app { pointer-events: none; } #screen > * { pointer-events: auto; } .healed { flex-wrap: nowrap; animation: healed ${HEALED_MS}ms both; } @keyframes healed { 0%, 88% { opacity: 1; } 100% { opacity: 0; } } .healed.tall { flex-direction: column; align-items: center; gap: 0; } #screen .talk > .mend { top: 76px; }</style>${healed.length ? `<div class="mend healed">${healed.map(([one, line]) => `<span>${face(one, 1)}<b class="good">${line}</b></span>`).join('')}</div>` : ''}<main id="screen"></main>`;
  root.append(app);
  const screen = app.querySelector<HTMLElement>('#screen')!;
  let telling = false;
  const start = (id: string, wait: number) => {
    const tale = taleOf(id);
    if (telling || !tale) return;
    telling = true;
    window.setTimeout(() => {
      if (!modal.isOpen) return;
      app.querySelector('.healed')?.remove();
      tellTale(shell, screen, book, id, tale, (reply) => tell(id, reply));
    }, wait);
  };
  const stage = stage3D('trip-camp', root, { land, party, mate: (id) => start(id, SMILE_MS) }, {
    failed: () => {
      // 이야기를 하던 중이면 예전 그림을 뒤에 깔고 그대로 잇는다
      if (telling) return app.insertAdjacentHTML('afterbegin', backOf(land));
      modal.close();
      failed();
    },
  });
  const up = shell.button('일어나기', '일어나기', () => modal.close());
  const fit = new ResizeObserver(() => fitHealed(app.querySelector<HTMLElement>('.healed'), up));
  for (const el of [app, up, ...app.querySelectorAll('.healed > span')]) fit.observe(el);
  shell.whenClosed(() => {
    fit.disconnect();
    stage.close();
  });
  if (who) start(who, 0);
  return windowOf(shell);
}

/** 도시락 창이 뜨기 전에 앉은 그림을 읽어 둔다 */
export const warmLunch = (party: readonly string[]) => void party.slice(0, 2).forEach((id) => load(`sit-${id}`));

/** 챙겨 온 도시락을 나눠 먹는 한마디. 함께 간 둘이 모닥불 양쪽에 앉고 말하는 사람만 밝다. 누르면 닫힌다 */
export function openRunLunch(host: RoadHost, book: RoadBook, land: string, party: readonly string[], meal: LunchEvent): RoadWindow {
  const shell = tripShell(host.parent, '도시락', { help: roadHelp(land), cover: host.cover, calm: true });
  const { modal, root } = shell;
  const back = campOf(land);
  void load(back);
  loadFoodIcons();
  const { face, name } = tripKit(bookRun(book));
  const app = document.createElement('div');
  app.id = 'app';
  app.dataset.at = 'camp';
  app.innerHTML = `<div id="back" aria-hidden="true"><img class="on" src="${src(back)}" alt=""><i class="blaze"></i></div><main id="screen"><section class="talk meal"><div class="ring">${party.slice(0, 2).map((id, i) => seat(id, `${i ? 'right' : 'left'}${id === meal.who ? '' : ' hush'}`)).join('')}</div><div class="box">${MIST}<b class="nm">${name(meal.who)}</b><p></p><div class="mend"><span><img class="dish" alt=""><b></b></span>${meal.gain > 0 ? `<span>${face(meal.who, 1)}<b>호감 +${meal.gain}</b></span>` : ''}</div></div></section></main>`;
  root.append(app);
  seated(app);
  app.querySelector('.box p')!.textContent = meal.line;
  app.querySelector('.mend b')!.textContent = `${meal.name} ${buffText(meal.stat, meal.pct)}`;
  const dish = app.querySelector<HTMLImageElement>('.dish')!;
  dish.style.cssText = 'width:48px;height:48px;image-rendering:pixelated';
  const draw = (left: number) => {
    const url = foodIconUrl(meal.id);
    if (url) dish.src = url;
    else if (left && modal.isOpen) setTimeout(() => draw(left - 1), 80);
  };
  draw(40);
  sound.play('camp_rest');
  setTimeout(() => (app.onclick = () => modal.close()), 400);
  return windowOf(shell);
}

/** 동료 바꾸기. 같은 둘이면 그냥 닫는다 */
export function openRunSwap(host: RoadHost, book: RoadBook, land: string, party: readonly string[], swap: (two: readonly string[]) => Promise<void>): RoadWindow {
  const shell = tripShell(host.parent, '동료 바꾸기', { help: roadHelp(land), cover: host.cover, calm: true });
  const leave = async (two: readonly string[]) => {
    if (!party.every((id) => two.includes(id))) await swap(two);
    shell.modal.close();
  };
  const R = bookRun(book);
  const old = () => {
    const screen = tripScreen(shell.root, R, { onPlace: () => undefined, onGains: () => undefined, two: party, back: campOf(land), label: '바꾸기', leave });
    shell.whenClosed(() => screen.destroy());
    screen.open();
  };
  // 여섯이 한눈에 서는 화면은 여섯까지다. 더 많으면 떠날 때와 같은 얼굴 줄에서 고른다
  if (R.rules.crew.length > 6)
    void heroBook().then((mine) => {
      if (!shell.modal.isOpen) return;
      if (!mine) return old();
      const screen = heroScreen(shell.root, { R, book: mine, back: campOf(land), two: party, swap: R.rules.crew, leave: (two) => leave(two) });
      shell.whenClosed(() => screen.destroy());
    });
  else old();
  return windowOf(shell);
}
