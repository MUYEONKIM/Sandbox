import { goodsLabel } from '../net/goods';
import { element } from './dom';
import { Modal } from './modal';
import './yard.css';
import './night.css';

/** 가방의 열매 고르기: 돌에 올리거나 손님에게 줄 때. 누르면 바로 준다. 마지막 열매는 옅게 빛난다. */
export function pickFruit(title: string, goods: readonly { item: string; count: number }[], give: (item: string) => void) {
  const modal = new Modal(document.getElementById('hud')!, 'yard-window fruit-window', title);
  const grid = element('fruit-grid', modal.box);
  for (const { item, count } of goods) {
    const last = item.startsWith('last_');
    const b = element('modal-button', grid, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.classList.toggle('last-fruit', last);
    const img = element('', b, 'img') as HTMLImageElement;
    img.src = `${import.meta.env.BASE_URL}sprites/orchard/goods/${last ? item.slice(5) : item}.webp`;
    img.alt = '';
    element('', b).textContent = goodsLabel(item);
    element('fruit-count', b).textContent = String(count);
    b.addEventListener('click', () => { modal.close(); give(item); });
  }
  return modal;
}
