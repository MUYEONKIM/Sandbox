import { artName, wantBarn } from '../art/barnCast';
import { barnListen, type BarnTalk } from '../net/barn';
import { barnVoice, rustle } from '../sound/barn';
import { closeOnBack } from '../view3d/look';
import { VIEW3D_ON } from '../view3d/on';
import { creak, puff, thud } from '../view3d/scenes/trip-sound';
import { flatBarn } from './barnFlat';
import './barnPeek.css';
import { BarnStage } from './barnStage';
import { element } from './dom';
import { Modal } from './modal';

/**
 * 축사의 문틈으로 엿듣기(2026-12-30). 누르면 어두워지고 널문이 보인 채 서버의 답을 기다린다. 답이 오면 틈이 벌어지고 말이 하나씩 나온다.
 * 여기는 차례와 글, 누르기, 닫기를 맡고, 그리는 일은 3D나 2D가 같은 stage를 보고 한다. 3D를 열지 못하거나 도중에 끊기면 2D로 이어 간다.
 */
const BASE = ['back', 'door', 'parts', 'floor'] as const;
const VEIL_MS = 300;

/** 문틈 가까이에 섰을 때 미리 받는다 */
export function warmBarn() {
  void wantBarn(BASE);
  if (VIEW3D_ON) void import('../view3d').then((m) => m.preloadView3D('barn-peek')).catch(() => {});
}

export interface BarnPeekHost {
  cover(on: boolean): void;
  /** 서버가 이야기를 주었다: 그 순간 오늘 것은 들은 것이 된다 */
  heard(): void;
  /** 답을 받지 못했다 */
  lost(): void;
  closed(): void;
  /** 시험할 때만 바꾼다 */
  listen?(): Promise<BarnTalk | null>;
}

export function peekBarn({ cover, heard, lost, closed, listen = barnListen }: BarnPeekHost) {
  const root = document.getElementById('hud')!;
  // 창 하나로 세어 게임 조작과 Esc, 맵 이동이 다른 창과 같게 돌아간다
  const modal = new Modal(root, 'barn-lock', '', 'paper');
  modal.box.parentElement!.hidden = true;
  const box = element('barn-peek', root);
  const words = element('barn-words', box);
  const name = element('barn-who', words);
  const text = element('barn-line', words);
  const veil = element('barn-veil', box);
  const leave = element('', box, 'button') as HTMLButtonElement;
  leave.type = 'button';
  leave.textContent = '그만 듣기';
  leave.addEventListener('click', () => modal.close());

  let view: { close(): void } | undefined;
  let flat: ReturnType<typeof flatBarn> | undefined;
  let covered = false;
  let failed = false;
  const dim = (on: boolean) => {
    if (covered !== on) cover((covered = on));
  };

  const stage = new BarnStage(
    () => {
      const { phase, who, line, typing } = stage;
      const actor = stage.cast[who];
      words.classList.toggle('on', phase === 'talk');
      if (phase === 'talk' && typing) {
        name.textContent = actor?.name ?? '';
        if (actor) barnVoice(actor);
        if (line && line % 2 === 0) rustle(0.5);
      }
      if (phase === 'open') creak(0.7, 1.6);
      if (phase === 'dark') {
        puff();
        window.setTimeout(() => modal.isOpen && rustle(1.3), 260);
      }
      if (phase === 'close') thud(0.45);
      if (phase === 'gone') puff();
      flat?.paint();
    },
    () => { text.textContent = stage.shown; },
    () => {
      if (failed) lost();
      modal.close();
    },
  );

  const keys = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') modal.close();
    else if (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') stage.next();
  };
  window.addEventListener('keydown', keys, true);
  const unhook = closeOnBack(() => modal.close());

  modal.whenClosed(() => {
    window.removeEventListener('keydown', keys, true);
    unhook();
    stage.stop();
    leave.remove();
    words.remove();
    // 어둠이 덮은 뒤에 장면을 거두고, 마을이 다시 보이게 걷는다
    veil.classList.remove('off');
    veil.classList.add('on');
    window.setTimeout(() => {
      view?.close();
      flat?.close();
      dim(false);
      veil.classList.remove('on');
      closed();
      window.setTimeout(() => box.remove(), VEIL_MS);
    }, VEIL_MS);
  });

  const lift = () => {
    veil.classList.add('off');
    veil.classList.remove('on');
  };
  const goFlat = () => {
    if (!modal.isOpen || flat) return;
    view?.close();
    view = undefined;
    dim(true);
    flat = flatBarn(box, stage, () => stage.next());
    lift();
  };

  void box.offsetWidth;
  veil.classList.add('on');
  const dark = new Promise((done) => window.setTimeout(done, VEIL_MS));
  void Promise.all([VIEW3D_ON ? import('../view3d') : null, dark, wantBarn(BASE)]).then(([m, , got]) => {
    if (!modal.isOpen) return;
    if (!m || !got) { goFlat(); return; }
    const { openView3D, daylight } = m;
    view = openView3D(Object.assign({
      root, id: 'barn-peek' as const, since: performance.now(), ms: Infinity, ...daylight(),
      cover: dim, ready: lift, onLeave: () => modal.close(), failed: goFlat,
    }, { barn: { stage, tap: () => stage.next() } }));
  }).catch(goFlat);

  void listen().catch(() => null).then(async (talk) => {
    if (talk) heard();
    if (!modal.isOpen) return;
    if (talk) await wantBarn(talk.cast.map(artName));
    await dark;
    // 널문과 빛줄기가 한 번은 보이고 나서 벌어진다
    await new Promise((done) => window.setTimeout(done, 450));
    if (!modal.isOpen) return;
    if (talk) stage.begin(talk);
    else {
      failed = true;
      stage.lose();
    }
  });
  return modal;
}
