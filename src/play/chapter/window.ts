import type { Hunt } from '../../game/landmarkGuests/route';
import type { HeartScene } from '../../net/heartScene';
import { TripError } from '../../net/trip';
import { sound } from '../../sound/engine';
import { readyBackdrop } from '../../ui/heartScene';
import { watchHelp } from '../../ui/help';
import { chapterHelp } from '../../ui/helpText';
import { Modal } from '../../ui/modal';
import { TRIP_HALT } from '../trip/flow';
import { INK_ART } from '../trip/ink';
import { load, src } from '../trip/kit';
import letterSkin from '../trip/letters.css?inline';
import type { PlainWindow } from '../trip/plain';
import riteSkin from '../trip/rite.css?inline';
import roadSkin from '../trip/road.css?inline';
import { tripShell } from '../trip/shell';
import { steady } from '../trek/window';
import trekSkin from '../trek/trek.css?inline';
import { bookPage } from './book';
import skin from './chapter.css?inline';
import flowSkin from './flow.css?inline';
import { Saga, type At } from './client';
import { endPage } from './end';
import { matePage } from './mate';
import { betweenPage } from './between';
import { fightPage } from './fight';
import { finale, tellAll } from './story';
import { talesPage } from './tales';
import { teamPage } from './team';
import { calm, failText, wait, type Page, type Place, type Stage } from './stage';

/** 다음 화면의 그림을 기다리는 가장 긴 시간 */
const READY_MS = 900;
/** 두 화면 사이의 먹빛: 덮는 데, 걷히는 데 */
const SHADE_MS = 110;
const CLEAR_MS = 170;
/** 답이 이보다 늦으면 고른 단추가 숨 쉬듯 살아 있다 */
const LATE_MS = 400;

// 같은 탭에서 창을 다시 열어도 끝까지 보거나 건너뛴 앞 이야기는 되풀이하지 않는다.
let seenBefore: string | undefined;

export interface ChapterHost {
  toast(text: string): void;
  parent: HTMLElement;
  cover(on: boolean): void;
  /** 이야기 한 편을 지금의 이야기 창으로. 끝까지 봤으면 고른 말, 닫았으면 null */
  tell(scene: HeartScene): Promise<Record<string, string> | null>;
  /** 갈림길 원정의 창을 연다. 그 창의 [지도]는 home을 부른다 */
  crossroads(home: () => void): PlainWindow;
  /** 하는 부탁과 이야기의 사냥 */
  hunts?(): readonly Hunt[];
}

/**
 * 챕터 원정의 창(2026-12-31). 돌문을 누르면 바로 챕터 화면이다. 하던 판이 있으면 서버의 run.stage가 정한 화면부터라, 닫았다 열거나 새로 고쳐도 그 자리로 돌아온다.
 * 판이 없을 때의 화면(챕터, 동료, 편성, 이야기)은 place로 옮겨 다닌다. 앞의 화면은 다음 화면의 그림이 읽힌 뒤에 치운다.
 */
export function openChapters(host: ChapterHost, opening = Saga.open()): PlainWindow {
  const shell = tripShell(host.parent, '동료 원정', { help: () => chapterHelp(saga?.chapter(saga.run?.chapter ?? saga.at.chapter)?.region, saga?.run?.stage === 'fight' || saga?.run?.stage === 'break'), cover: host.cover });
  const { modal, root } = shell;
  modal.box.classList.add('ch-window');
  const style = document.createElement('style');
  style.textContent = `${roadSkin}\n${riteSkin}\n${letterSkin}\n${trekSkin}\n${skin}\n${flowSkin}`;
  const shade = document.createElement('i');
  shade.className = 'tk-shade';
  const hold = document.createElement('div');
  hold.className = 'tk-hold';
  hold.innerHTML = `<img class="tk-back" src="${src('bg-camp-ruin')}" alt=""><i class="tk-dim"></i><i class="tk-fire"></i>`;
  root.append(style, hold, shade);
  const url = (name: string) => `url(${new URL(src(name), location.href).href})`;
  for (const [key, name] of [['--img-paper', 'map-paper'], ['--img-edge', 'map-edge']]) (root.host as HTMLElement).style.setProperty(key, url(name));
  for (const n of ['marks', 'states', 'way-marks', 'marks-forks', ...INK_ART]) void load(n);

  let saga: Saga | null = null;
  let page: Page | null = null;
  let place: Place = 'book';
  let who: string | undefined;
  let ends = new AbortController();
  let turn = 0;
  let asking = 0;
  let hush = 0;
  let quitAsk: Modal | null = null;
  let telling = false;
  let told = '';
  let now: PlainWindow = { close: () => modal.close(), get isOpen() { return modal.isOpen; } };
  shell.above = () => telling || quitAsk?.isOpen === true;
  const leave = shell.button('그만두기', '이번 에피소드 그만두기', askQuit);
  const back = shell.button('지도', '챕터 지도로', () => {
    if (finale(saga?.run)) return;
    sound.play('ui_click');
    // 결과에서는 그 결과를 닫고 지도로 간다
    if (saga?.run?.stage === 'end') {
      const next = saga.ahead();
      void ask(() => saga!.done(), ends.signal).then((ok) => {
        if (!ok) return;
        if (next) saga!.at = next;
        void show('book');
      });
    }
    else void show('book');
  });
  leave.hidden = back.hidden = true;
  // 몇 번째 싸움인지. 단추와 함께 창에 하나만 두어, 싸움이 바뀌어도 자리가 그대로다
  const count = document.createElement('b');
  count.className = 'ch-nth';
  count.hidden = true;
  leave.before(count);
  const halts = new Set<string>();
  const halt = (why: string, on: boolean) => {
    if (halts.has(why) === on) return;
    if (on) halts.add(why);
    else halts.delete(why);
    root.dispatchEvent(new Event(TRIP_HALT));
  };
  const unwatch = watchHelp((on) => halt('help', on));
  const onHide = () => halt('hidden', document.hidden);
  document.addEventListener('visibilitychange', onHide);
  // 결과에서는 ?를 치운다(별이 그 자리까지 온다)
  const help = modal.box.querySelector<HTMLElement>('.help-btn')!;

  const say = (text: string, ms = 0) => {
    clearTimeout(hush);
    shell.say(text);
    if (ms) hush = window.setTimeout(() => shell.say(''), ms);
  };
  /** 이 싸움들에 나오는 부탁의 적(id는 그 적의 것). 같은 적은 가장 많이 남은 것 하나 */
  function hunts(fights: readonly (readonly string[])[]): Hunt[] {
    const all = host.hunts?.() ?? [];
    if (!all.length || !saga) return [];
    const foes = new Set(fights.flat());
    const { foes: names } = saga.book;
    const left = (h: Hunt) => h.count - h.have;
    return [...foes].flatMap((id) => all.filter((h) => h.id === id || h.label === names[id]).sort((a, b) => left(b) - left(a)).slice(0, 1).map((h) => ({ ...h, id })));
  }
  /** 아직 남은 부탁의 적이 나오는 에피소드. 앞에서부터 */
  function asked(): At[] {
    if (!saga) return [];
    return saga.book.episodes.filter((e) => hunts(e.fights).some((h) => h.have < h.count)).map(({ chapter, no }) => ({ chapter, no })).sort((a, b) => a.chapter - b.chapter || a.no - b.no);
  }
  const pageFor = (stage: Stage): Page => {
    const run = saga!.run;
    if (run) return { fight: fightPage, break: betweenPage, again: endPage, end: endPage }[run.stage](stage);
    return { mate: matePage, team: teamPage, tales: talesPage, book: bookPage }[place](stage, who);
  };
  /** 지금 판에 맞는 화면으로 바꾼다. 부른 때부터 앞의 화면은 눌리지 않는다 */
  async function show(to: Place = place, id?: string) {
    const mine = ++turn;
    ends.abort();
    const mark = (ends = new AbortController());
    const gone = page;
    const fromFinale = gone?.el.classList.contains('ch-home');
    place = to;
    who = id;
    const run = saga!.run;
    const holder = { hold: (_ms: number) => undefined as void };
    const stage: Stage = { saga: saga!, shell, halts, halt, signal: mark.signal, hold: (ms) => holder.hold(ms), ask: (work) => ask(work, mark.signal), next: (p, h) => void show(p, h), say, asked, hunts, tell, crossroads, close: () => modal.close() };
    // 집에 돌아가는 이야기는 결과를 본 뒤 이어서 단추를 누를 때 시작한다.
    const ending = finale(run);
    const scenes = run?.stage === 'fight' ? run.before : run?.stage === 'end' && !ending ? (run.end?.after ?? []) : [];
    const key = `${run?.id}:${run?.stage}`;
    if (scenes.length && told !== key && !(run?.stage === 'fight' && seenBefore === run.id)) {
      if (gone) gone.el.inert = true;
      told = key;
      const complete = await tellAll(stage, scenes);
      if (complete && run?.stage === 'fight') seenBefore = run.id;
      if (mine !== turn || !modal.isOpen) return;
    }
    // 새로 온 사람의 이름은 만남 장면을 본 뒤에 정해진다
    if (!ending && run?.stage === 'end' && run.end?.joined.some((id) => !saga!.hero(id))) {
      await saga!.reload().catch(() => undefined);
      if (mine !== turn || !modal.isOpen) return;
    }
    const next = pageFor(stage);
    holder.hold = steady(next.el);
    leave.hidden = !run || run.stage === 'end';
    back.hidden = run ? run.stage !== 'end' || !!ending || !saga!.episode(run) : to === 'book';
    help.hidden = !!run && run.stage !== 'fight' && run.stage !== 'break';
    count.hidden = run?.stage !== 'fight';
    if (run && !count.hidden) {
      count.textContent = `${run.at + 1} / ${run.fights.length}`;
      count.setAttribute('aria-label', `싸움 ${run.fights.length}번 가운데 ${run.at + 1}번째`);
    }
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
    // 결말을 넘기던 손이 지도의 동료나 출발을 이어 누르지 않게 한다.
    if (gone?.el.dataset.at === 'ch-end' && next.el.dataset.at === 'ch-book') stage.hold(fromFinale ? 1500 : 1000);
    if (run?.stage !== 'fight') sound.overlay(null);
    next.size?.();
    next.shown?.();
    shade.getAnimations().forEach((a) => a.cancel());
    if (dark) shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS });
  }
  async function ask(work: () => Promise<unknown>, signal: AbortSignal) {
    if (asking) return false;
    const el = page!.el;
    asking++;
    say('');
    el.classList.add('asked');
    const late = window.setTimeout(() => el.classList.add('late'), LATE_MS);
    try {
      await work();
      return !signal.aborted && modal.isOpen;
    } catch (e) {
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
  async function tell(scene: HeartScene) {
    telling = true;
    try {
      // 배경을 받은 뒤에 연다: 어두운 바탕에서 글이 먼저 나오다 그림으로 바뀌지 않는다
      await readyBackdrop(scene, scene.slot === 'any' ? 'day' : scene.slot);
      return modal.isOpen ? await host.tell(scene) : null;
    } finally {
      telling = false;
    }
  }
  function crossroads() {
    modal.close();
    now = host.crossroads(() => {
      now.close();
      now = openChapters(host);
    });
  }
  function askQuit() {
    if (quitAsk?.isOpen || asking) return;
    const box = (quitAsk = new Modal(host.parent, 'trip-quit', '이번 에피소드를 그만둘까요?').whenClosed(() => halt('quit', false)));
    halt('quit', true);
    box.button('계속하기', () => undefined, true);
    box.button('그만두기', async () => {
      const { signal } = ends;
      const el = root.host as HTMLElement;
      const fighting = saga!.run?.stage === 'fight';
      let quit = false;
      let pending = false;
      saga!.leaving = el.inert = true;
      halt('leaving', true);
      const ok = await ask(async () => {
        const result = await saga!.quit();
        pending = result === 'pending';
        quit = result === 'quit';
        if (quit) await saga!.done();
      }, signal);
      // 그만두지 못했으면 멈춘 싸움을 서버의 판으로 다시 연다
      if (!ok && fighting && !signal.aborted && modal.isOpen) await saga!.reload().catch(() => undefined);
      saga!.leaving = el.inert = false;
      halt('leaving', false);
      if (ok && pending) say('연결이 끊겼습니다. 다시 잇는 중입니다.');
      else if (ok) void show(quit ? 'book' : undefined);
      else if (fighting && !signal.aborted && modal.isOpen) void show();
    });
  }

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
    document.removeEventListener('visibilitychange', onHide);
    unwatch();
    quitAsk?.close();
    ends.abort();
    if (!saga?.leaving && (saga?.run?.stage === 'fight' || saga?.run?.stage === 'break')) {
      host.toast('싸움을 그대로 두었습니다. 다시 들어가면 이어집니다.');
    }
    if (page?.el.dataset.at === 'ch-end' && !finale(saga?.run)) saga?.seen(page.el.dataset.run!);
    page?.close?.();
    saga?.close();
    sound.overlay(null);
  });

  void (async () => {
    try {
      const got = await opening;
      if (!modal.isOpen) return;
      if (!got) return say('지금은 떠날 수 없습니다.');
      saga = got;
      saga.onReset = () => modal.isOpen && void show();
      saga.onLink = (down) => say(down ? '다시 잇는 중' : '');
      if (import.meta.env.DEV) Object.assign(window, { __saga: saga });
      // 부탁에서 온 사람은 그 적이 있는 열린 에피소드 가운데 가장 뒤의 것부터 본다
      const want = saga.run ? undefined : asked().filter((a) => saga!.episode(a)?.open).at(-1);
      if (want) saga.at = want;
      void show();
    } catch (e) {
      if (modal.isOpen) say(e instanceof TripError && e.message !== 'failed' ? '지금은 떠날 수 없습니다.' : '서버에 닿지 못했습니다. 잠시 뒤 다시 열어 주세요.');
    }
  })();

  return { close: () => now.close(), get isOpen() { return now.isOpen; } };
}
