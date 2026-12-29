import { element } from './dom';
import { Modal } from './modal';
import './yard.css';
import './orchard.css';

export interface SaplingChoice {
  id: string;
  label: string;
  count: number;
  icon: string;
}

/** 심을 묘목 고르기: 가방의 묘목이 그림으로 늘어서고, 누르면 바로 심는다. */
export function pickSapling(kinds: readonly SaplingChoice[], plant: (kind: string) => void) {
  const modal = new Modal(document.getElementById('hud')!, 'yard-window orchard-plant', '심기');
  const grid = element('orchard-saplings', modal.box);
  for (const { id, label, count, icon } of kinds) {
    const b = element('modal-button', grid, 'button') as HTMLButtonElement;
    b.type = 'button';
    const img = element('', b, 'img') as HTMLImageElement;
    img.src = icon;
    img.alt = '';
    element('', b).textContent = label;
    element('orchard-count', b).textContent = String(count);
    b.addEventListener('click', () => { modal.close(); plant(id); });
  }
  return modal;
}
