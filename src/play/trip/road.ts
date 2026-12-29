import { TripError } from '../../net/trip';
import { sound } from '../../sound/engine';
import roadSkin from './road.css?inline';
import { roadHelp } from '../../ui/helpText';
import { guided, pickGuide } from './guide';
import { growthOver, type GrowthView } from './growthPage';
import { INK_ART } from './ink';
import { load, tripKit } from './kit';
import { paint, press, stamp } from './motion';
import { readyBrush } from './roadInk';
import { bookRun, roadMap, UNROLL_MS, wayFoot, type RoadBook } from './roadMap';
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

/** 창 안에 화면 하나를 만든다. onSize는 크기가 바뀐 뒤, onClose는 닫힌 뒤 */
export function roadApp(shell: TripShell, at: string, { onSize, onClose }: { onSize?: () => void; onClose?: () => void } = {}) {
  const style = document.createElement('style');
  style.textContent = roadSkin;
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

/** 지도를 연다. pick은 누르자마자 부르고(서버에 부탁), 끝나면 장막을 덮고 닫는다. 거절되면 다시 고를 수 있다. pick이 null이면 보기만 한다 */
export function openRoad(host: RoadHost, book: RoadBook, view: GrowthView, pick: ((id: number) => Promise<void>) | null, { name = '', quit }: { name?: string; quit?: () => void } = {}): RoadWindow {
  const shell = tripShell(host.parent, '갈림길', { help: roadHelp(view.land), cover: host.cover });
  const { root, modal } = shell;
  if (quit) shell.button('그만두기', '이번 판 그만두기', quit);
  const R = bookRun(book);
  const map = roadMap(R, view, name);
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
  app.innerHTML = wayFoot(R, tripKit(R), view);
  const shut = growthOver(app, root, R, view);
  app.prepend(map.el);

  let busy = false;
  async function choose(b: HTMLButtonElement) {
    // 붓이 아직 오지 않아 칸이 제자리에 놓이기 전이면 받지 않는다.
    if (!pick || busy || !app.classList.contains('ready')) return;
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
  for (const b of map.open) {
    b.disabled = !pick;
    b.onclick = () => void choose(b);
  }
  // 위아래는 두루마리를 밀고, 왼쪽과 오른쪽은 갈 수 있는 칸 사이를 옮긴다
  root.addEventListener('trip-key', (event) => {
    const e = (event as CustomEvent<KeyboardEvent>).detail;
    const up = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (up) {
      e.preventDefault();
      return map.push(up);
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
    // 첫 지도: 두루마리가 펴진 뒤에 갈 수 있는 칸을 밝힌다
    if (pick && !guided('road')) window.setTimeout(() => void pickGuide(root, 'road', () => map.open, () => busy, ends.signal), UNROLL_MS + 200);
  });
  return windowOf(shell);
}
