import { element } from './dom';
import './yard.css';

export type YardAction = readonly [label: string, run: () => void];

/**
 * 내 구역이나 땅에 서면 발밑에 뜨는 곁 안내 창(2026-12-29). 농장의 창(farmPanel.ts)과 같은 자리, 같은 모양이다.
 * 이름 한 줄, 그 아래 한 줄, 지금 할 수 있는 단추만. 글이 지난번과 같으면 DOM을 고치지 않고 하는 일만 바꾼다.
 */
export class YardPanel {
  private readonly root = element('farm-panel yard-panel', document.getElementById('hud')!);
  private shown = '';
  private actions: readonly YardAction[] = [];
  /** 창을 고친 횟수(성능 확인용) */
  writes = 0;

  constructor() {
    this.root.hidden = true;
  }

  show(title: string, line = '', actions: readonly YardAction[] = []) {
    this.actions = actions;
    const key = JSON.stringify([title, line, actions.map(([label]) => label)]);
    if (this.root.hidden) this.root.hidden = false;
    if (key === this.shown) return;
    this.shown = key;
    this.writes++;
    this.root.replaceChildren();
    element('farm-panel-title', this.root).textContent = title;
    if (line) element('farm-panel-line', this.root).textContent = line;
    if (actions.length) {
      const row = element('farm-panel-buttons', this.root);
      actions.forEach(([label], i) => {
        const b = element('farm-panel-button', row, 'button') as HTMLButtonElement;
        b.type = 'button';
        b.tabIndex = -1;
        b.textContent = label;
        b.addEventListener('pointerdown', (e) => e.preventDefault());
        b.addEventListener('click', () => this.actions[i]?.[1]());
      });
    }
    this.fit();
  }

  /** 휴대폰의 가방 단추를 덮으면 그 위로 올린다(farmPanel.ts와 같다). */
  private fit() {
    this.root.style.marginTop = '';
    const bag = document.querySelector<HTMLElement>('.bag-button');
    if (!bag || bag.offsetParent === null) return;
    const panel = this.root.getBoundingClientRect();
    const button = bag.getBoundingClientRect();
    const lift = panel.bottom + 6 - button.top;
    if (lift > 0 && panel.left < button.right && panel.right > button.left) this.root.style.marginTop = `${-Math.ceil(lift)}px`;
  }

  hide() {
    if (!this.root.hidden) this.root.hidden = true;
  }

  destroy() {
    this.root.remove();
  }
}
