import { element } from './dom';
import { helpButton, type HelpSource } from './help';

/** 창 머리(2026-12-28 창의 꼴 하나): 나무 판 위에 이름, ?, ×. 창을 스크롤해도 위에 붙어 있다(wood.css .wood-head). 이름 칸을 돌려준다. */
export function windowHead(root: HTMLElement, title: string, help: HelpSource | null, close: () => void) {
  const head = element('wood-head', root);
  const name = element('office-title', head);
  name.textContent = title;
  if (help) helpButton(head, help, { place: 'inline', anchor: root });
  closeButton(head, close);
  return name;
}

/** × 단추. 눌러도 초점을 가져가지 않는다. */
export function closeButton(parent: HTMLElement, close: () => void) {
  const button = element('wood-close', parent, 'button') as HTMLButtonElement;
  button.type = 'button';
  button.tabIndex = -1;
  button.title = '닫기 (Esc)';
  button.setAttribute('aria-label', '닫기');
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  button.addEventListener('click', close);
  return button;
}
