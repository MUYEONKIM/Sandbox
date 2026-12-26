import './window.css';
import skin from './style.css?inline';
import extra from './inner.css?inline';
import inkSkin from './ink.css?inline';
import fontKo from './font/yeon-sung-korean.woff2?url';
import fontLatin from './font/yeon-sung-latin.woff2?url';
import { INK_ART } from './ink';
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
let fonts: Promise<unknown> | null = null;
/** 글꼴은 Shadow DOM 안에서 선언할 수 없어 문서에 넣는다. 처음 열 때 한 번 */
function loadFonts() {
  const face = (url: string, unicodeRange?: string) => {
    const f = new FontFace('Yeon Sung', `url(${url}) format('woff2')`, { display: 'swap', ...(unicodeRange && { unicodeRange }) });
    document.fonts.add(f);
    return f.load();
  };
  fonts ??= Promise.all([face(fontKo), face(fontLatin, 'U+20-24F, U+2010-2044, U+2212')]).catch(() => undefined);
}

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
  button(text: string, label: string, onClick: () => void): HTMLButtonElement;
  /** 가운데 위의 알림 한 줄. 빈 글이면 숨긴다 */
  say(text: string): void;
  /** 이 창 위에 다른 확인 창이 떠 있으면 true를 주어 그 창의 자판을 막지 않게 한다 */
  above: () => boolean;
  whenClosed(callback: () => void): void;
}

export function tripShell(parent: HTMLElement, title: string, { help, cover }: { help: HelpId; cover?: (on: boolean) => void }): TripShell {
  loadFonts();
  const modal = new Modal(parent, 'trip', title);
  const stage = element('trip-stage', modal.box);
  const root = stage.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `${skin}\n${extra}\n${inkSkin}`;
  root.append(style);
  for (const n of ['marks', 'states', 'ink-fx', 'faces', ...INK_ART]) stage.style.setProperty(`--img-${n}`, `url(${new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${n}.webp`), location.href).href})`);
  stage.style.setProperty('--me', myFace());

  const link = element('trip-link', modal.box);
  link.hidden = true;
  const corner = element('trip-corner', modal.box);
  helpButton(corner, help, { place: 'inline', anchor: modal.box });
  const close = element('trip-close', corner, 'button') as HTMLButtonElement;
  close.type = 'button';
  close.textContent = '×';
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
      b.addEventListener('click', onClick);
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
  let stacked = true;
  history.pushState({ trip: 1 }, '');
  const onBack = () => {
    stacked = false;
    modal.close();
  };
  window.addEventListener('popstate', onBack);
  cover?.(true);
  modal.whenClosed(() => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('popstate', onBack);
    if (stacked) history.back();
    after();
    cover?.(false);
  });
  return shell;
}
