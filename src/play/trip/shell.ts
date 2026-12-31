import './window.css';
import skin from './style.css?inline';
import extra from './inner.css?inline';
import camp from './camp.css?inline';
import fourSkin from './four.css?inline';
import inkSkin from './ink.css?inline';
import guestSkin from './guest.css?inline';
import pairSkin from './pair.css?inline';
import { brushy } from './brush';
import { GUIDE_AGAIN } from './guide';
import { ink, inkVars } from './ink';
import { inkFont } from './inkFont';
import { assetUrl } from '../../assetUrl';
import { myBattleSheet } from '../../game/look';
import { element } from '../../ui/dom';
import { helpButton } from '../../ui/help';
import type { HelpId } from '../../ui/helpText';
import { Modal } from '../../ui/modal';
import { byInput } from '../../ui/touch';

/**
 * 원정 화면들의 창 틀(2026-12-27 open.ts에서 나눔): Shadow DOM, 글꼴, 오른쪽 위 단추 줄, 자판 막기, 뒤로 가기.
 * 화면을 가득 덮으므로 열려 있는 동안 게임 그리기를 쉬게 한다(cover).
 */
/** 내 얼굴 칸: 내 도트 모습의 위쪽 */
export function myFace(): string {
  const sheet = myBattleSheet();
  if (!sheet) return 'none';
  const c = document.createElement('canvas');
  c.width = c.height = 33;
  c.getContext('2d')!.drawImage(sheet, 9, 8, 33, 33, 0, 0, 33, 33);
  return `url(${c.toDataURL()})`;
}


export interface TripShell {
  modal: Modal;
  root: ShadowRoot;
  /** 오른쪽 위 단추 */
  button(text: string, label: string, onClick?: () => void): HTMLButtonElement;
  /** 가운데 위의 알림 한 줄. 빈 글이면 숨긴다 */
  say(text: string): void;
  /** 이 창 위에 다른 확인 창이 떠 있으면 true를 주어 그 창의 자판을 막지 않게 한다 */
  above: () => boolean;
  whenClosed(callback: () => void): void;
}

/**
 * 뒤로 가기 기록 한 칸. 창이 닫히고 곧 다음 창이 열리면(전투, 챙기기, 지도) 되돌리지 않고 그 칸을 이어 쓴다:
 * history.back()은 늦게 도착해서, 그사이 열린 다음 창을 닫아 버린다.
 */
const KEEP_MS = 400;
let keeping = 0;
let returning = false;
function stackBack() {
  if (keeping) {
    clearTimeout(keeping);
    keeping = 0;
  } else history.pushState({ trip: 1 }, '');
}
function unstackBack() {
  keeping = window.setTimeout(() => {
    keeping = 0;
    returning = true;
    history.back();
  }, KEEP_MS);
}
window.addEventListener('popstate', () => {
  // 창보다 먼저 듣는다. 창이 없는 사이에 사람이 뒤로 갔으면 되돌릴 칸이 이미 없다.
  clearTimeout(keeping);
  keeping = 0;
  // 다른 창들이 이 신호를 듣고 난 뒤에 푼다.
  if (returning) setTimeout(() => (returning = false));
});

export function tripShell(parent: HTMLElement, title: string, { help, cover, calm, guide, back }: { back?: (close: () => void) => () => void; help?: HelpId; cover?: (on: boolean) => void; calm?: boolean; /** ? 안에 처음 안내 다시 보기를 둔다 */ guide?: boolean }): TripShell {
  void inkFont();
  const modal = new Modal(parent, 'trip', title);
  const stage = element('trip-stage', modal.box);
  const root = stage.attachShadow({ mode: 'open' });
  // 쉼터의 창은 붓 대신 불빛으로 그린다(camp.css, window.css).
  if (calm) for (const el of [modal.box, stage]) el.classList.add('calm');
  const style = document.createElement('style');
  style.textContent = `${skin}\n${extra}\n${inkSkin}\n${camp}\n${fourSkin}\n${pairSkin}\n${guestSkin}`;
  root.append(style);
  for (const n of ['marks', 'states', 'ink-fx', 'faces', 'faces-folk', 'way-marks', 'marks-more', 'seals', 'seals-small', 'seals-big', 'letter-mail', 'letter-open', 'marks-folk', 'marks-forks', 'marks-guests', 'faces-guests', 'props-guests', 'marks-next7', 'faces-next7', 'props-next7']) stage.style.setProperty(`--img-${n}`, `url(${new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${n}.webp`), location.href).href})`);
  for (const n of [32, 96]) stage.style.setProperty(`--img-gear-${n}`, `url(${new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/gear-${n}.png`), location.href).href})`);
  stage.style.setProperty('--me', myFace());
  inkVars(modal.box);
  brushy(root);

  const link = element('trip-link', modal.box);
  link.hidden = true;
  const corner = element('trip-corner', modal.box);
  if (help) helpButton(corner, help, { place: 'inline', anchor: modal.box, ...(guide && { more: { text: '처음 안내 다시 보기', run: () => root.dispatchEvent(new Event(GUIDE_AGAIN)) } }) });
  const close = element('trip-close', corner, 'button') as HTMLButtonElement;
  close.type = 'button';
  close.innerHTML = `${ink('tick')}${ink('tick')}`;
  close.setAttribute('aria-label', byInput('닫기 (Esc)', '닫기'));
  close.addEventListener('click', () => modal.close());

  const shell: TripShell = {
    modal,
    root,
    button: (text, label, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'trip-wide';
      b.textContent = text;
      b.setAttribute('aria-label', label);
      if (onClick) b.addEventListener('click', onClick);
      corner.prepend(b);
      return b;
    },
    say: (text) => {
      link.textContent = text;
      link.hidden = !text;
    },
    above: () => false,
    whenClosed: (callback) => void (after = callback),
  };
  let after: () => void = () => undefined;

  // 창이 열려 있는 동안 자판은 이 창만 받는다(가방이나 지도가 뒤에서 열리지 않는다). Esc와 브라우저 단축키는 그대로 둔다.
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    // 전투의 자판(fight.ts). 어디에 초점이 있든 받는다
    if (!shell.above()) root.dispatchEvent(new CustomEvent('trip-key', { detail: e }));
    if (!modal.box.parentElement!.contains(e.target as Node) && !shell.above()) e.stopImmediatePropagation();
  };
  const inside = (e: Event) => (e as KeyboardEvent).key !== 'Escape' && e.stopPropagation();
  window.addEventListener('keydown', onKey, true);
  modal.box.addEventListener('keydown', inside);

  // 뒤로 가기는 창만 닫는다: 열 때 기록 한 칸을 쌓고, 다른 길로 닫으면 그 칸을 되돌린다.
  // 이어서 대화를 열면 그 대화와 같은 뒤로 가기 기록을 쓴다.
  const release = back?.(() => modal.close());
  let stacked = !release;
  if (stacked) stackBack();
  const onBack = () => {
    // 앞 창의 되돌리기가 이 창의 칸을 지웠다: 다시 쌓는다
    if (returning) return history.pushState({ trip: 1 }, '');
    stacked = false;
    modal.close();
  };
  if (stacked) window.addEventListener('popstate', onBack);
  cover?.(true);
  modal.whenClosed(() => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('popstate', onBack);
    release?.();
    if (stacked) unstackBack();
    after();
    cover?.(false);
  });
  return shell;
}
