import type { preloadView3D } from '../../view3d';
import { VIEW3D_ON } from '../../view3d/on';
import type { TripVisit } from '../../view3d/scenes/trip-kit';
import './view3d.css';

/**
 * 원정의 세 순간을 3D로 본다(2026-12-30): 모닥불, 고른 상자, 군주의 문. 여기는 언제 받고, 열려 있는지, 재웠다가 다시 쓰는 일만 한다.
 * 창은 near.ts(상자, 문)와 runCamp.ts(모닥불)에 있다. 받지 못했거나 열리지 않으면 ready가 false이고, 부르는 쪽은 예전 화면으로 이어 간다.
 */
export type NearId = 'trip-camp' | 'trip-chest' | 'trip-gate';
type Got = Awaited<ReturnType<typeof preloadView3D>> & typeof import('./near') & typeof import('./runCamp');
type Live = ReturnType<Got['viewer']['mount']>;

/** 다 받은 것. 받는 중이면 null */
const got = new Map<string, Got | null>();
/** 한 판 동안 재워 두고 다시 쓰는 장면. 문은 한 번뿐이라 바로 버린다 */
const kept = new Map<NearId, { land: string; live: Live }>();
/** 이 판에서는 3D를 더 열지 않는다 */
let tired = false;

const keyOf = (id: NearId, land: string, party: readonly string[]) => (id === 'trip-chest' ? `${id}:${land}` : `${id}:${land}:${party.join()}`);

/** 그 칸의 바로 앞 칸에서 미리 받는다 */
export function readyNear(id: NearId, land: string, party: readonly string[]) {
  const key = keyOf(id, land, party);
  if (!VIEW3D_ON || tired || got.has(key)) return;
  got.set(key, null);
  void Promise.all([import('../../view3d').then(({ preloadView3D }) => preloadView3D(id, { land, party })), import('./near'), import('./runCamp')]).then(
    ([view, near, camp]) => void got.set(key, { ...view, ...near, ...camp }),
    () => void got.delete(key),
  );
}
/** 지금 바로 열 수 있으면 여는 것들, 아니면 null */
export const nearOf = (id: NearId, land: string, party: readonly string[]) => (VIEW3D_ON && !tired && got.get(keyOf(id, land, party))) || null;

export interface Stage {
  close(): void;
}
/** 창 안의 맨 아래에 3D를 깐다. failed는 열려 있는 동안 그릴 수 없게 됐을 때 한 번 */
export function stage3D(id: NearId, root: ShadowRoot, visit: TripVisit, { shown, failed }: { shown?(): void; failed(): void }): Stage {
  const { viewer, module } = nearOf(id, visit.land, visit.party)!;
  const style = document.createElement('style');
  style.textContent = `.stage3 { position: absolute; inset: 0; opacity: 0; transition: opacity .22s; } .stage3.on { opacity: 1; }
    .stage3 .view3d { position: absolute; inset: 0; } .stage3 canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; }`;
  const box = document.createElement('div');
  box.className = 'stage3';
  root.prepend(style, box);
  let open = true;
  const close = () => {
    open = false;
    box.remove();
  };
  const next = {
    id, root: box, since: performance.now(), ms: 1, night: true, dots: true, trip: visit,
    ready: () => {
      box.classList.add('on');
      shown?.();
    },
    failed: () => {
      if (!open) return;
      tired = true;
      close();
      failed();
    },
    onLeave: () => undefined,
  };
  const old = kept.get(id);
  if (old && old.land !== visit.land) drop(id);
  const one = kept.get(id);
  if (one) one.live.wake(next);
  else kept.set(id, { land: visit.land, live: viewer.mount(next, () => drop(id), module) });
  return {
    close: () => {
      if (!open) return;
      if (id === 'trip-gate') drop(id);
      else kept.get(id)?.live.rest();
      close();
    },
  };
}
function drop(id: NearId) {
  const one = kept.get(id);
  kept.delete(id);
  one?.live();
}
/** 판이 끝났거나 작은 맵을 떠났다 */
export function dropNear() {
  for (const id of [...kept.keys()]) drop(id);
  tired = false;
}
