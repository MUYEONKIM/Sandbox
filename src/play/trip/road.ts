import { TripError } from '../../net/trip';
import { sound } from '../../sound/engine';
import roadSkin from './road.css?inline';
import palSkin from './pals.css?inline';
import { roadHelp } from '../../ui/helpText';
import { guided, palGuide, pickGuide } from './guide';
import { giftCards, growthOver, type GrowthView } from './growthPage';
import { INK_ART } from './ink';
import { load, tripKit } from './kit';
import { paint, press, stamp } from './motion';
import { readyBrush } from './roadInk';
import { palBand, palButton } from './pals';
import { bookRun, roadMap, UNROLL_MS, wayBag, wayCrew, wayFoot, type RoadBook } from './roadMap';
import { tripShell, type TripShell } from './shell';

/** 갈림길의 창들(2026-12-27): 지도(여기), 챙기기(gift.ts), 판의 끝(roadEnd.ts). 받은 판을 그리기만 하고 고른 것을 부른 쪽에 넘긴다. */
export interface RoadHost {
  parent: HTMLElement;
  /** 창이 떠 있는 동안 게임 그리기를 쉬게 한다 */
  cover(on: boolean): void;
  /** 닫기 전에 맵과의 사이를 덮는다(먹 장막). 다 덮이면 끝난다 */
  leave?(): Promise<void>;
}
export interface RoadWindow {
  readonly isOpen: boolean;
  close(): void;
}
export const windowOf = ({ modal }: TripShell): RoadWindow => ({
  close: () => modal.close(),
  get isOpen() {
    return modal.isOpen;
  },
});
/** 고르기가 되지 않았을 때 */
export const failText = (e: unknown) => (e instanceof TripError && e.message !== 'failed' ? '지금은 할 수 없습니다.' : '서버에 닿지 못했습니다. 다시 해 주세요.');
/** 누른 뒤 붓이 칸까지 가는 시간 */
const DRAW_MS = 360;
const OVERLAP_MS = 160;
/** 길동무가 낸 길을 붓이 긋는 시간, 한 층을 날아 넘는 시간 */
const LEAD_MS = 460;
const FLY_MS = 620;

/** 창 안에 화면 하나를 만든다. onSize는 크기가 바뀐 뒤, onClose는 닫힌 뒤 */
export function roadApp(shell: TripShell, at: string, { onSize, onClose }: { onSize?: () => void; onClose?: () => void } = {}) {
  const style = document.createElement('style');
  style.textContent = roadSkin + palSkin;
  const app = document.createElement('div');
  app.id = 'app';
  app.dataset.at = at;
  shell.root.append(style, app);
  let timer = 0;
  const later = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => shell.modal.isOpen && onSize?.(), 100);
  };
  window.addEventListener('resize', later);
  shell.whenClosed(() => {
    clearTimeout(timer);
    window.removeEventListener('resize', later);
    onClose?.();
  });
  for (const n of ['faces', 'marks', 'states', 'way-marks', ...INK_ART]) void load(n);
  return app;
}
/** 방향키로 단추 사이를 옮긴다. Enter는 고른 단추를 누르고, 고른 것이 없으면 첫 단추를 고른다 */
export function arrows(root: ShadowRoot, list: () => readonly HTMLButtonElement[]) {
  root.addEventListener('trip-key', (e) => {
    const { key, repeat } = (e as CustomEvent<KeyboardEvent>).detail;
    const all = list();
    const at = all.indexOf(root.activeElement as HTMLButtonElement);
    const dir = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : key === 'ArrowRight' || key === 'ArrowDown' ? 1 : 0;
    if (dir) all[at < 0 ? (dir > 0 ? 0 : all.length - 1) : (at + dir + all.length) % all.length]?.focus();
    else if (key === 'Enter' && !repeat && !root.activeElement) all[0]?.focus();
  });
}

/** 지도를 연다. pick은 누르자마자 부르고(서버에 부탁), 끝나면 장막을 덮고 닫는다. 거절되면 다시 고를 수 있다. pick이 null이면 보기만 한다.
 * pal은 길동무의 한 번이다. 바뀐 판을 주면 지도를 그 자리에서 고쳐 그린다. 날아 넘기는 다음 칸으로 가는 일이라 pick이 있을 때만 된다 */
export function openRoad(host: RoadHost, book: RoadBook, seen: GrowthView, pick: ((id: number) => Promise<void>) | null, { name = '', quit, pal }: { name?: string; quit?: () => void; pal?: (pick: string | null) => Promise<GrowthView> } = {}): RoadWindow {
  // 길동무가 판을 바꾸면 이 객체를 고쳐, 내 성장도 같은 것을 본다
  const view = { ...seen };
  const shell = tripShell(host.parent, '갈림길', { help: roadHelp(view.land), cover: host.cover });
  const { root, modal } = shell;
  if (quit) shell.button('그만두기', '이번 판 그만두기', quit);
  const R = bookRun(book);
  const kit = tripKit(R);
  let map = roadMap(R, view, name);
  const ends = new AbortController();
  const app = roadApp(shell, 'way', {
    onSize: () => {
      map.draw();
      map.seek(view.at);
    },
    onClose: () => {
      ends.abort();
      shut();
    },
  });
  app.innerHTML = wayFoot(R, kit, view);
  const shut = growthOver(app, root, R, view);
  app.prepend(map.el);

  let busy = false;
  async function choose(b: HTMLButtonElement) {
    // 붓이 아직 오지 않아 칸이 제자리에 놓이기 전이면 받지 않는다.
    if (!pick || busy || unaim || !app.classList.contains('ready')) return;
    busy = true;
    const id = +b.dataset.id!;
    sound.play('run_brush');
    shell.say('');
    app.classList.add('chosen');
    b.classList.add('on');
    press(b.querySelector('.fig')!);
    // 답이 늦으면 고른 칸이 숨 쉬듯 살아 있다.
    let stroke: Promise<void> | undefined;
    const late = window.setTimeout(() => app.classList.add('late'), DRAW_MS + 240);
    try {
      // 붓이 닿을 즈음 장막이 겹쳐 내려온다. 고른 칸은 아래쪽이라 마지막에 덮인다.
      stroke = map.reach(view.at, id, DRAW_MS);
      void map.walk(view.at, id, DRAW_MS);
      await Promise.all([pick(id), new Promise((r) => setTimeout(r, DRAW_MS - OVERLAP_MS))]);
      if (!modal.isOpen) return;
      await host.leave?.();
      modal.close();
    } catch (e) {
      // 긋던 붓이 끝나야 지울 수 있다.
      await stroke;
      if (!modal.isOpen) return;
      shell.say(failText(e));
      sound.play('deny');
      app.classList.remove('chosen');
      b.classList.remove('on');
      map.draw();
      busy = false;
    } finally {
      clearTimeout(late);
      app.classList.remove('late');
    }
  }
  const wire = () => {
    for (const b of map.open) {
      b.disabled = !pick;
      b.onclick = () => void choose(b);
    }
  };
  wire();

  // ── 길동무 ──
  let unaim: (() => void) | null = null;
  const friend = pal && view.pal && !view.pal.used ? view.pal : null;
  if (friend) app.querySelector('.gw-open')!.insertAdjacentHTML('beforebegin', palButton({ ...friend, can: friend.can && (friend.id !== 'bird' || !!pick) }));
  const palGo = app.querySelector<HTMLButtonElement>('.pal-go');
  /** 고르는 중이면 되돌린다 */
  function settle() {
    unaim?.();
    unaim = null;
    app.classList.remove('aiming');
    palGo?.setAttribute('aria-pressed', 'false');
  }
  /** 칸, 사람, 챙길 것 가운데 하나를 고르게 한다 */
  function aim(id: string, picks: readonly string[]) {
    app.classList.add('aiming');
    palGo!.setAttribute('aria-pressed', 'true');
    if (id === 'deer' || id === 'bird') {
      unaim = map.aim(picks.map(Number), (to) => void help(String(to)));
      return map.show(+picks[0]);
    }
    const off = new AbortController();
    if (id === 'bear') {
      const ones = [...app.querySelectorAll<HTMLElement>('.way-one')].filter((el) => picks.includes(el.dataset.id!));
      for (const el of ones) {
        el.classList.add('aim');
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        const go = () => void help(el.dataset.id!);
        el.addEventListener('click', go, { signal: off.signal });
        el.addEventListener('keydown', (e) => e.key === 'Enter' && !e.repeat && go(), { signal: off.signal });
      }
      unaim = () => {
        off.abort();
        for (const el of ones) {
          el.classList.remove('aim');
          el.removeAttribute('tabindex');
          el.removeAttribute('role');
        }
      };
      return;
    }
    const box = document.createElement('div');
    box.className = 'loot pal-loot';
    box.innerHTML = giftCards(R, kit, view, picks);
    // 지도 안에 두어 아래 칸이 몇 줄이든 덮지 않는다
    map.el.append(box);
    if (picks.some((g) => R.gift(g).fork)) for (const n of ['marks-more', 'marks-forks']) void load(n);
    [...box.querySelectorAll<HTMLButtonElement>('.lt')].forEach((b, i) => {
      stamp(b.querySelector('.pic')!, 210, 40 + i * 70, (i - 1) * 3);
      b.onclick = () => void help(b.dataset.v!);
    });
    unaim = () => box.remove();
  }
  /** 길동무가 한 번 한다: 띠가 지나가는 동안 서버가 정하고, 띠 뒤에서 지도가 바뀐다 */
  async function help(what: string | null) {
    if (!pal || !friend || busy) return;
    busy = true;
    settle();
    shell.say('');
    palGo!.disabled = true;
    try {
      const [next] = await Promise.all([pal(what), palBand(app, friend)]);
      if (!modal.isOpen) return;
      if (friend.id === 'bird') {
        palGo!.remove();
        await Promise.all([map.walk(view.at, +what!, FLY_MS, true), map.reach(view.at, +what!, FLY_MS)]);
        await host.leave?.();
        modal.close();
        return;
      }
      if (friend.id === 'deer') await Promise.all([map.walk(view.at, +what!, LEAD_MS), map.reach(view.at, +what!, LEAD_MS)]);
      if (!modal.isOpen) return;
      const hurt = view.hp;
      Object.assign(view, next);
      redraw(hurt);
      busy = false;
    } catch (e) {
      if (!modal.isOpen) return;
      shell.say(failText(e));
      sound.play('deny');
      palGo!.disabled = false;
      busy = false;
    }
  }
  /** 바뀐 판대로 지도와 아래 칸을 그 자리에서 고쳐 그린다 */
  function redraw(hurt: GrowthView['hp']) {
    const { top } = map;
    const old = map;
    map = roadMap(R, view, name);
    old.el.replaceWith(map.el);
    wire();
    map.draw();
    map.top = top;
    palGo?.remove();
    app.querySelector('.way-crew')!.innerHTML = wayCrew(kit, view);
    app.querySelector('.way-bag')!.innerHTML = wayBag(R, kit, view);
    for (const el of app.querySelectorAll<HTMLElement>('.way-one')) if (view.hp[el.dataset.id!].hp > hurt[el.dataset.id!].hp) stamp(el, 240);
    if (friend!.id === 'otter') stamp(app.querySelector('.way-bag')!.lastElementChild!, 260);
    [...map.el.querySelectorAll('.shone, .watch')].forEach((el, i) => stamp(el, 240, i * 70));
  }
  if (palGo)
    palGo.onclick = () => {
      if (busy || !app.classList.contains('ready')) return;
      sound.play('ui_click');
      if (unaim) return settle();
      const { id, picks } = friend!;
      if (!picks.length || (id === 'bear' && picks.length === 1)) return void help(picks[0] ?? null);
      aim(id, picks);
    };
  // 고르는 중의 Esc는 창을 닫지 않고 고르기만 그만둔다
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !unaim) return;
      e.stopImmediatePropagation();
      settle();
    },
    { capture: true, signal: ends.signal },
  );
  // 위아래는 두루마리를 밀고, 왼쪽과 오른쪽은 갈 수 있는 칸 사이를 옮긴다
  root.addEventListener('trip-key', (event) => {
    const e = (event as CustomEvent<KeyboardEvent>).detail;
    const up = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (up) {
      e.preventDefault();
      return map.push(up);
    }
    if (unaim) {
      // 고르는 중에는 고를 것 사이를 옮긴다
      const list = [...app.querySelectorAll<HTMLElement>('.wn.aim, .way-one.aim, .pal-loot .lt')];
      const now = list.indexOf(root.activeElement as HTMLElement);
      if (side) list[now < 0 ? 0 : (now + side + list.length) % list.length]?.focus({ preventScroll: true });
      return;
    }
    const at = map.open.indexOf(root.activeElement as HTMLButtonElement);
    if (!pick || !map.open.length || (!side && (e.key !== 'Enter' || e.repeat || at >= 0))) return;
    e.preventDefault();
    const to = map.open[at < 0 ? (side < 0 ? map.open.length - 1 : 0) : (at + side + map.open.length) % map.open.length];
    to.focus({ preventScroll: true });
    map.show(+to.dataset.id!);
  });
  void Promise.all([readyBrush(), load(`ink-map-${view.land}`), load('map-paper')]).then(() => {
    if (!modal.isOpen) return;
    map.draw();
    app.classList.add('ready');
    map.seek(view.at);
    map.unroll();
    map.open.forEach((b, i) => {
      stamp(b.querySelector('.fig')!, 200, UNROLL_MS * 0.6 + i * 50);
      paint(b.querySelector('.nm')!, 220, UNROLL_MS * 0.6 + 100 + i * 50, i % 2 === 1);
    });
    // 두루마리가 펴진 뒤에 한 번씩: 길동무의 단추(쓸 수 있는 첫 지도에서), 갈 수 있는 칸
    window.setTimeout(async () => {
      if (palGo && !palGo.disabled) await palGuide(root, palGo, ends.signal);
      if (pick && !guided('road')) void pickGuide(root, 'road', () => map.open, () => busy, ends.signal);
    }, UNROLL_MS + 200);
  });
  return windowOf(shell);
}
