import { daylight, openView3D, type Options } from './index';
import type { ArtsVisit } from './scenes/arts';
import type { PlayWindow } from '../game/plays';

type Id = 'theater' | 'gallery' | 'piano' | 'city-scope' | 'homes-scope' | 'river-scope' | 'lanterns';
export function visit(
  root: HTMLElement,
  id: Id,
  arts: ArtsVisit,
  cover: (on: boolean) => void,
  fallback: () => PlayWindow,
  leave?: () => void,
): PlayWindow {
  let live = true,
    flat: PlayWindow | undefined;
  const state = { arts: id };
  function back() {
    if (!live) return;
    if (arts.back?.()) {
      history.pushState(state, '');
      return;
    }
    close();
    leave?.();
  }
  function keys(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    if (e.code === 'Escape' && e.type === 'keydown' && !e.repeat) {
      if (!arts.back?.()) {
        close();
        leave?.();
      }
    }
    e.stopImmediatePropagation();
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
  }
  function close() {
    if (!live) {
      flat?.close();
      return;
    }
    live = false;
    window.removeEventListener('popstate', back);
    window.removeEventListener('keydown', keys, true);
    window.removeEventListener('keyup', keys, true);
    if (history.state?.arts === id) history.back();
    view.close();
  }
  function fail() {
    if (!live) return;
    close();
    flat = fallback();
  }
  const opts: Options & { arts: ArtsVisit } = {
    root,
    id,
    arts,
    ...daylight(),
    dots: true,
    since: performance.now(),
    ms: 1,
    cover,
    onLeave: () => {
      close();
      leave?.();
    },
    failed: fail,
    ready: () => {
      if (id === 'theater') arts.done?.();
      window.addEventListener('keydown', keys, true);
      window.addEventListener('keyup', keys, true);
    },
  };
  const view = openView3D(opts);
  history.pushState(state, '');
  window.addEventListener('popstate', back);
  arts.replay = fail;
  return {
    close,
    get isOpen() {
      return live || !!flat?.isOpen;
    },
  };
}
