import { assetUrl } from '../assetUrl';
import { TRIP_ART as Art } from '../play/trip/art';
import { maskAt } from '../play/trip/kit';
import { sound } from '../sound/engine';
import { element } from './dom';
import './runPanel.css';

export interface PanelChoice {
  id: string;
  text: string;
  /** 앞에 붙는 표식(전투의 아이템 그림) */
  icon?: string;
}

/**
 * 맵 위의 작은 고르기 판(2026-12-27): 단추 몇 개가 화면 아래에 뜬다. 걸어서 떠나면 닫힌다(부르는 쪽).
 * 자판은 1부터 차례대로 고르고 Esc로 닫는다. pick이 거절되면 다시 고를 수 있다.
 */
export class RunPanel {
  private readonly box: HTMLElement;
  private busy = false;
  isOpen = true;

  constructor(root: HTMLElement, label: string, choices: readonly PanelChoice[], private readonly pick: (id: string) => Promise<boolean>) {
    this.box = element('run-panel', root);
    this.box.setAttribute('role', 'group');
    this.box.setAttribute('aria-label', label);
    this.box.style.setProperty('--run-states', `url(${new URL(assetUrl(`${import.meta.env.BASE_URL}sprites/trip/states.webp`), location.href).href})`);
    for (const { id, text, icon } of choices) {
      const b = element('', this.box, 'button') as HTMLButtonElement;
      b.type = 'button';
      if (icon) element('', b, 'i').setAttribute('style', maskAt(Art.states[icon] ?? Art.states.salve, 5, 6));
      element('', b, 'span').textContent = text;
      b.addEventListener('click', () => void this.choose(id));
    }
    window.addEventListener('keydown', this.onKey, true);
  }

  private get buttons() {
    return [...this.box.querySelectorAll('button')];
  }

  private readonly onKey = (e: KeyboardEvent) => {
    // 채팅을 치는 중이거나 다른 창이 위에 있으면 받지 않는다.
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName ?? '') || document.querySelector('.modal-backdrop:not([hidden])')) return;
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    const button = n && this.buttons[+n[1] - 1];
    if (e.key === 'Escape') this.close();
    else if (button) button.click();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  private async choose(id: string) {
    if (this.busy) return;
    this.busy = true;
    sound.play('ui_click');
    for (const b of this.buttons) b.disabled = true;
    if (await this.pick(id)) return this.close();
    this.busy = false;
    for (const b of this.buttons) b.disabled = false;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    window.removeEventListener('keydown', this.onKey, true);
    this.box.remove();
  }
}
