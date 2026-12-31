import type { PerspectiveCamera } from 'three';
import { Modal } from '../ui/modal';
import type { scenes, World } from './scenes';
import { showTask } from './task';

/** 뒷산의 전경을 3D로 본다. 창 하나로 세어 Esc와 맵 이동이 다른 창과 같게 닫고, 휴대폰의 뒤로 가기도 닫는다. three는 여기서 처음 받는다 */

type Place = keyof typeof scenes;

const load = (id: Place) => import('./index').then(async m => { await m.preloadView3D(id); return m; });
export const warmPlace = (id: Place) => void load(id).catch(() => {});
/** 이만큼(ms) 기다려도 다 받지 못하면 예전 화면으로 간다. 받던 것은 이어서 받아 다음에는 바로 열린다. 개발 서버는 파일이 많아 더 기다린다 */
const SLOW_MS = import.meta.env.DEV ? 20000 : 4000;
export const loadSoon = (id: Place) => Promise.race([load(id), new Promise<never>((_, late) => setTimeout(late, SLOW_MS))]);

// 뒤로 가기 기록 한 칸. 되돌리는 신호는 늦게 오므로 그사이 다시 열면 신호를 받은 뒤에 쌓는다
let shut: (() => void) | undefined, returning = false;
const stack = () => history.pushState({ view3d: 1 }, '');
function onBack() {
  if (returning) {
    returning = false;
    if (shut) stack();
    else window.removeEventListener('popstate', onBack);
    return;
  }
  const close = shut;
  shut = undefined;
  window.removeEventListener('popstate', onBack);
  close?.();
}

/** 휴대폰의 뒤로 가기가 이 화면을 닫게 한다. 돌려준 것은 화면이 닫힐 때 부른다 */
export function closeOnBack(close: () => void) {
  window.addEventListener('popstate', onBack);
  shut = close;
  if (!returning) stack();
  return () => {
    if (!shut) return;
    shut = undefined;
    if (!returning) {
      returning = true;
      history.back();
    }
  };
}

/** 손으로 할 일이 없는 장면에서 결과 글이 보일 때까지(ms) */
const TALE_MS = 12000;

/** seen은 첫 장이 그려졌을 때, tale은 할 일(world.task)을 하고 볼 틈이 지났을 때(그 장면 위에 글을 편다), closed는 닫힌 뒤, flat은 3D를 열지 못했을 때 부른다 */
export function lookAround(id: Place, { cover, seen, tale, closed, flat, acted }: { acted?(): void; tale?(layer: HTMLElement): void; cover(on: boolean): void; seen(world: World, camera: PerspectiveCamera): void; closed(): void; flat(): void }) {
  const root = document.getElementById('hud')!, modal = new Modal(root, 'lm-telescope', '', 'paper');
  modal.box.parentElement!.hidden = true;
  let shown = false, timer = 0, untask: (() => void) | undefined, view: { close(): void } | undefined;
  const fail = () => {
    if (!modal.isOpen) return;
    modal.close();
    if (!shown || acted) flat();
  };
  modal.whenClosed(() => {
    clearTimeout(timer);
    untask?.();
    view?.close();
    unhook();
    closed();
  });
  const unhook = closeOnBack(() => modal.close());
  void loadSoon(id).then(({ openView3D, daylight }) => {
    if (!modal.isOpen) return;
    view = openView3D({
      root, id, since: performance.now(), ms: Infinity, ...daylight(), cover, acted,
      ready: (world, camera) => {
        shown = true;
        seen(world, camera);
        const layer = root.querySelector<HTMLElement>('.view3d');
        if (!tale || !layer) return;
        const tell = () => {
          const leave = layer.querySelector('button');
          if (leave) leave.textContent = '돌아가기';
          tale(layer);
        };
        if (world.task) untask = showTask(layer, world.task, camera, tell);
        else timer = window.setTimeout(tell, TALE_MS);
      }, onLeave: () => modal.close(), failed: fail,
    });
  }).catch(fail);
  return modal;
}
