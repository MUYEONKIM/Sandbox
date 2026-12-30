import type Phaser from 'phaser';
import { scenes, type SceneModule } from './scenes';
import { kstHour, phaseOf, type DayPhase } from '../game/daylight';

export interface Options {
  root: HTMLElement;
  id: keyof typeof scenes;
  start?: number;
  seat?: number;
  neighbor?(): Phaser.Textures.Frame | undefined;
  angle?: number;
  ready?(): void;
  failed?(): void;
  since: number;
  ms: number;
  night: boolean;
  phase?: DayPhase;
  onLeave(): void;
  cover?(on: boolean): void;
  dots?: boolean;
}

export function daylight() {
  const phase = phaseOf(kstHour());
  return { phase, night: phase === 'evening' };
}

export async function preloadView3D(id: Options['id'], extra?: unknown) {
  const [viewer, module]: [typeof import('./viewer'), SceneModule] = await Promise.all([import('./viewer'), scenes[id]()]);
  await module.load?.(extra);
  return { viewer, module };
}

export function openView3D(options: Options) {
  options = { ...options, dots: !(import.meta.env.DEV && new URLSearchParams(location.search).has('clear')) };
  let open = true;
  let dispose: (() => void) | undefined;
  function close() {
    open = false;
    dispose?.();
    dispose = undefined;
  }
  void preloadView3D(options.id).then(({viewer,module}) => {
    if (open) dispose = viewer.mount(options, close, module);
  }).catch(() => { if (open) { close(); options.failed?.(); } });
  return { close, get isOpen() { return open; } };
}

export function preview(id: string) {
  if (!Object.hasOwn(scenes,id)) return false;
  const query = new URLSearchParams(location.search);
  const seconds: Partial<Record<Options['id'],number>> = {
    'fair-wheel':120, 'fair-ship':45, 'fair-swing':45, 'fair-cups':45, 'fair-drop':40,
    'fair-swan':60, 'fair-flume':60, 'fair-carousel':60, 'roof-carousel':60, 'fair-bump':45, 'fair-train':30,
  };
  openView3D({
    root: document.querySelector('#hud')!, id: id as Options['id'], since: performance.now(), ms: (seconds[id as Options['id']] ?? 70)*1000,
    night: query.get('phase') === 'evening', phase: query.get('phase') as DayPhase,
    onLeave: () => location.replace(location.pathname),
  });
  return true;
}
