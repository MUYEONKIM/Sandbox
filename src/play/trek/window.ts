import { TripError } from '../../net/trip';
import { sound } from '../../sound/engine';
import { Modal } from '../../ui/modal';
import { INK_ART } from '../trip/ink';
import { load, src, tripKit } from '../trip/kit';
import letterSkin from '../trip/letters.css?inline';
import type { PlainWindow } from '../trip/plain';
import roadSkin from '../trip/road.css?inline';
import { tripShell } from '../trip/shell';
import { campPage } from './camp';
import { Trek } from './client';
import { endPage } from './end';
import { fightPage } from './fight';
import { oddPage } from './odd';
import { pickPage } from './pick';
import { bookOf, calm, failText, wait, type Page, type Stage } from './stage';
import skin from './trek.css?inline';
import { wayPage } from './way';

/** 다음 화면의 그림을 기다리는 가장 긴 시간 */
const READY_MS = 900;
/** 두 화면 사이의 먹빛: 덮는 데, 걷히는 데 */
const SHADE_MS = 110;
const CLEAR_MS = 170;
/** 답이 이보다 늦으면 고른 것이 숨 쉬듯 살아 있다 */
const LATE_MS = 400;

const PAGES: Record<string, (stage: Stage) => Page> = { start: pickPage, gift: pickPage, rest: pickPage, road: wayPage, fight: fightPage, odd: oddPage, lord: campPage, end: endPage };

/** 이 화면에서 시작한 누름만 받는다: 앞의 화면에서 누르다 만 것, 꾹 누르고 있던 자판은 버린다. 돌려주는 것은 잠시 아무것도 받지 않게 하는 함수다 */
export function steady(el: HTMLElement) {
  let until = 0;
  let mine = false;
  const early = () => performance.now() < until;
  el.addEventListener('pointerdown', () => void (mine = !early()), true);
  el.addEventListener('click', (e) => {
    // 자판으로 누른 것은 detail이 0이다
    const ok = !early() && (mine || !e.detail);
    mine = false;
    if (ok) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  el.addEventListener('keydown', (e) => (e.repeat || early()) && (e.key === 'Enter' || e.key === ' ') && e.preventDefault(), true);
  return (ms: number) => void (until = performance.now() + ms);
}

/**
 * 깊은 원정의 창(2026-12-31). 떠나기 전부터 결과까지 이 창 하나에서 화면만 바뀐다. 무엇을 그릴지는 늘 서버의 run.stage가 정하므로, 닫았다 열거나 새로 고쳐도 그 자리부터다.
 * 앞의 화면은 다음 화면의 그림이 읽힌 뒤에 치운다. opening은 문(door.ts)이 먼저 물어 둔 판이다.
 */
export function openTrek(host: { parent: HTMLElement; cover(on: boolean): void }, opening = Trek.open()): PlainWindow {
  const shell = tripShell(host.parent, '깊은 원정', { cover: host.cover });
  const { modal, root } = shell;
  const style = document.createElement('style');
  style.textContent = `${roadSkin}\n${letterSkin}\n${skin}`;
  const shade = document.createElement('i');
  shade.className = 'tk-shade';
  // 첫 답이 올 때까지 빈 창이 아니다. 늦어지면 모닥불이 살아 있다
  const hold = document.createElement('div');
  hold.className = 'tk-hold';
  hold.innerHTML = `<img class="tk-back" src="${src('bg-camp-ruin')}" alt=""><i class="tk-dim"></i><i class="tk-fire"></i>`;
  root.append(style, hold, shade);
  const url = (name: string) => `url(${new URL(src(name), location.href).href})`;
  for (const [key, name] of [['--img-paper', 'map-paper'], ['--tk-shade', 'team-shade'], ['--tk-ask', 'team-ask']]) (root.host as HTMLElement).style.setProperty(key, url(name));
  for (const n of ['faces', 'marks', 'states', 'way-marks', 'marks-forks', ...INK_ART]) void load(n);

  let trek: Trek | null = null;
  let page: Page | null = null;
  let ends = new AbortController();
  let turn = 0;
  let asking = 0;
  let hush = 0;
  let quitAsk: Modal | null = null;
  shell.above = () => quitAsk?.isOpen === true;
  const leave = shell.button('그만두기', '이번 판 그만두기', askQuit);
  leave.hidden = true;

  const say = (text: string, ms = 0) => {
    clearTimeout(hush);
    shell.say(text);
    if (ms) hush = window.setTimeout(() => shell.say(''), ms);
  };
  /** 서버의 판에 맞는 화면으로 바꾼다. 부른 때부터 앞의 화면은 눌리지 않는다 */
  async function show() {
    const mine = ++turn;
    ends.abort();
    const gone = page;
    if (!trek!.run) return void begin();
    const run = trek!.run;
    const mark = (ends = new AbortController());
    const R = bookOf(trek!);
    const holder = { hold: (_ms: number) => undefined as void };
    const stage: Stage = { trek: trek!, shell, R, kit: tripKit(R), signal: mark.signal, hold: (ms) => holder.hold(ms), ask: (work) => ask(work, mark.signal), next: () => void show(), close: () => modal.close() };
    const next = PAGES[run.stage](stage);
    holder.hold = steady(next.el);
    leave.hidden = ['start', 'lord', 'end'].includes(run.stage);
    if (leave.hidden) quitAsk?.close();
    if (gone) gone.el.inert = true;
    const dark = gone && !calm() ? shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: SHADE_MS, fill: 'forwards' }).finished.catch(() => undefined) : null;
    await Promise.all([dark, Promise.race([next.ready, wait(READY_MS)])]);
    if (mine !== turn || !modal.isOpen) return next.close?.();
    gone?.close?.();
    gone?.el.remove();
    page = next;
    hold.remove();
    root.append(next.el);
    if (run.stage !== 'fight') sound.overlay(run.stage === 'rest' || run.stage === 'lord' ? 'trip_camp' : null);
    next.size?.();
    next.shown?.();
    shade.getAnimations().forEach((a) => a.cancel());
    if (dark) shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS });
  }
  async function ask(work: () => Promise<unknown>, signal: AbortSignal) {
    const el = page!.el;
    asking++;
    say('');
    el.classList.add('asked');
    const late = window.setTimeout(() => el.classList.add('late'), LATE_MS);
    try {
      await work();
      return !signal.aborted && modal.isOpen;
    } catch (e) {
      // 판이 바뀌어 창이 새로 그렸으면 그것으로 답이 된다
      if (signal.aborted || !modal.isOpen) return false;
      say(failText(e), 2600);
      sound.play('deny');
      return false;
    } finally {
      asking--;
      clearTimeout(late);
      el.classList.remove('asked', 'late');
    }
  }
  /** 새 판을 받아 떠나기 전부터 */
  async function begin() {
    try {
      await trek!.start();
      if (modal.isOpen) void show();
    } catch (e) {
      if (modal.isOpen && !trek!.run) say(e instanceof TripError && e.message === 'failed' ? '서버에 닿지 못했습니다. 잠시 뒤 다시 열어 주세요.' : '지금은 떠날 수 없습니다.');
    }
  }
  function askQuit() {
    if (quitAsk?.isOpen || asking) return;
    const box = (quitAsk = new Modal(host.parent, 'trip-quit', '이번 판을 그만둘까요?'));
    box.button('계속하기', () => undefined, true);
    box.button('그만두기', async () => {
      const { signal } = ends;
      if (await ask(() => trek!.quit(), signal)) void show();
    });
  }

  // 화면을 돌리거나 크기를 바꾼 뒤 한 번
  let timer = 0;
  const later = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => modal.isOpen && page?.size?.(), 100);
  };
  window.addEventListener('resize', later);
  shell.whenClosed(() => {
    clearTimeout(timer);
    clearTimeout(hush);
    window.removeEventListener('resize', later);
    quitAsk?.close();
    ends.abort();
    page?.close?.();
    trek?.close();
    sound.overlay(null);
  });

  void (async () => {
    try {
      const got = await opening;
      if (!modal.isOpen) return;
      if (!got) return say('지금은 떠날 수 없습니다.');
      trek = got;
      trek.onReset = () => modal.isOpen && void show();
      trek.onLink = (down) => say(down ? '다시 잇는 중' : '');
      if (import.meta.env.DEV) Object.assign(window, { __trek: trek });
      sound.needTrip(trek.run?.land ?? 'plain');
      void show();
    } catch {
      if (modal.isOpen) say('서버에 닿지 못했습니다. 잠시 뒤 다시 열어 주세요.');
    }
  })();

  return {
    close: () => modal.close(),
    get isOpen() {
      return modal.isOpen;
    },
  };
}
