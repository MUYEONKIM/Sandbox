import './play.css';
import { element } from '../ui/dom';
import { Modal } from '../ui/modal';
import { byInput } from '../ui/touch';
import type { PlayContext, PlayWindow } from '../game/plays';

/**
 * 해 보는 것의 창 틀(2026-12-25): 게임의 가운데 창(ui/modal.ts)에 닫기 단추와 자판 받기를 더한 것.
 * 열려 있는 동안 자판은 이 창만 받는다(걷기, 공격, 블록 놓기로 새지 않는다). Esc는 게임의 창 닫기가 받는다.
 */
export interface Shell extends PlayWindow {
  readonly modal: Modal;
  /** 안쪽을 그리는 자리 */
  readonly body: HTMLElement;
  /** 자판: 눌렀을 때와 뗐을 때(같은 키를 누르고 있어 되풀이되는 것은 오지 않는다) */
  keys(handler: (code: string, down: boolean, e: KeyboardEvent) => void): void;
  /** 닫힐 때 한 번 */
  onClose(fn: () => void): void;
}

export function playShell(ctx: PlayContext, kind: string, title: string): Shell {
  const modal = new Modal(ctx.root, `play play-${kind}`, title);
  const shut = element('play-shut', modal.box, 'button') as HTMLButtonElement;
  shut.type = 'button';
  shut.textContent = '×';
  shut.title = byInput('닫기 (Esc)', '닫기');
  shut.setAttribute('aria-label', '닫기');
  shut.addEventListener('click', () => modal.close());
  const body = element('play-body', modal.box);
  let handler: ((code: string, down: boolean, e: KeyboardEvent) => void) | null = null;
  const closers: (() => void)[] = [];

  const onDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return;
    // 브라우저 단축키(새로 고침, 개발 도구)는 그대로 둔다.
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
    e.stopImmediatePropagation();
    if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) handler?.(e.code, true, e);
  };
  const onUp = (e: KeyboardEvent) => handler?.(e.code, false, e);
  window.addEventListener('keydown', onDown, true);
  window.addEventListener('keyup', onUp, true);
  modal.whenClosed(() => {
    window.removeEventListener('keydown', onDown, true);
    window.removeEventListener('keyup', onUp, true);
    for (const fn of closers.splice(0)) fn();
  });

  return {
    modal,
    body,
    keys: (fn) => (handler = fn),
    onClose: (fn) => closers.push(fn),
    close: () => modal.close(),
    get isOpen() {
      return modal.isOpen;
    },
  };
}
