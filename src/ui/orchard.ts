import { element } from './dom';
import { windowHead } from './windowHead';
import './yard.css';
import './orchard.css';

export interface SaplingChoice {
  id: string;
  label: string;
  count: number;
  icon: string;
}

/**
 * 묘목 고르기(2026-12-30 하나씩 심기): 가방의 묘목마다 하나 심기와 모두 심기. 땅을 보며 고르게 게임을 막지 않고 화면 아래쪽에 작게 뜬다.
 * 심으면 닫히지 않고 다음 빈자리로 넘어간다(어디에 심는지와 닫는 때는 game/orchard.ts).
 */
export class SaplingPanel {
  private readonly root = element('farm-panel orchard-plant', document.getElementById('hud')!);
  private readonly list: HTMLElement;
  private shown = '';
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || (e.target instanceof HTMLElement && e.target.matches('input, textarea'))) return;
    e.stopPropagation();
    this.close();
  };

  constructor(private readonly plant: (kind: string, all: boolean) => void, readonly close: () => void) {
    windowHead(this.root, '심기', null, close);
    this.list = element('orchard-saplings', this.root);
    window.addEventListener('keydown', this.onKey, true);
  }

  /** room은 이 땅의 빈자리 수. 둘 이상 심을 수 있는 묘목에만 모두 심기가 보인다. */
  set(kinds: readonly SaplingChoice[], room: number) {
    const key = JSON.stringify([kinds, room]);
    if (key === this.shown) return;
    this.shown = key;
    const { scrollTop } = this.list;
    this.list.replaceChildren();
    for (const { id, label, count, icon } of kinds) {
      const row = element('orchard-sapling', this.list);
      const img = element('', row, 'img') as HTMLImageElement;
      img.src = icon;
      img.alt = '';
      element('orchard-kind', row).textContent = label;
      element('orchard-count', row).textContent = String(count);
      for (const all of [false, true]) {
        const b = element('farm-panel-button', row, 'button') as HTMLButtonElement;
        b.type = 'button';
        b.tabIndex = -1;
        b.textContent = all ? '모두 심기' : '하나 심기';
        if (all && Math.min(count, room) < 2) b.style.visibility = 'hidden';
        b.addEventListener('pointerdown', (e) => e.preventDefault());
        b.addEventListener('click', () => this.plant(id, all));
      }
    }
    this.list.scrollTop = scrollTop;
  }

  destroy() {
    window.removeEventListener('keydown', this.onKey, true);
    this.root.remove();
  }
}
