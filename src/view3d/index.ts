import type { DayPhase } from '../game/daylight';

export interface Options {
  root: HTMLElement;
  id: 'fair-coaster';
  since: number;
  ms: number;
  night: boolean;
  phase?: DayPhase;
  onLeave(): void;
  cover?(on: boolean): void;
  dots?: boolean;
}

export const preloadView3D = () => import('./viewer');

export function openView3D(options: Options) {
  let open = true;
  let dispose: (() => void) | undefined;
  function close() {
    open = false;
    dispose?.();
    dispose = undefined;
  }
  void preloadView3D().then(({ mount }) => {
    if (open) dispose = mount(options, close);
  }).catch(close);
  return { close, get isOpen() { return open; } };
}

export function preview(id: Options['id']) {
  const query = new URLSearchParams(location.search);
  openView3D({
    root: document.querySelector('#hud')!, id, since: performance.now(), ms: 70000,
    night: query.get('phase') === 'evening', phase: query.get('phase') as DayPhase,
    dots: query.has('dots'), onLeave: () => location.replace(location.pathname),
  });
}
