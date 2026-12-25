import type { MineState } from '../net/mine';
import { element } from './dom';
import { Modal } from './modal';
import './mineShop.css';

/**
 * 대장간의 광석 창(2026-12-25): 캔 광석을 팔고, 광석과 골드로 곡괭이·낚싯대·주방 설비를 만든다.
 * 값과 결과는 서버(sell_ore, mine_craft)가 정한다. 여기 보이는 값은 같은 식(값 × (1 + LUK ÷ 300))으로 미리 셈한 것이다.
 * 이름, 수, 값, 버튼만 둔다. 하는 법은 도움말에 있다.
 */
export interface MineShopActions {
  /** LUK를 넣은 값의 글(예: '1,234G') */
  price(base: number): string;
  gold(): bigint;
  sell(ore: string, amount: number): Promise<MineState | null>;
  craft(id: string): Promise<MineState | null>;
}

export function openMineShop(root: HTMLElement, first: MineState, actions: MineShopActions) {
  const modal = new Modal(root, 'mine-shop', '광석');
  const body = element('mine-shop-body', modal.box);
  let state = first;
  let busy = false;

  const run = async (work: () => Promise<MineState | null>) => {
    if (busy) return;
    busy = true;
    render();
    const next = await work();
    busy = false;
    if (next) state = next;
    if (modal.isOpen) render();
  };

  const smallButton = (parent: HTMLElement, text: string, disabled: boolean, onClick: () => void) => {
    const button = element('shop-amount', parent, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = text;
    button.disabled = disabled;
    button.addEventListener('click', onClick);
    return button;
  };

  function render() {
    body.replaceChildren();
    element('office-section', body).textContent = '팔기';
    const stock = element('office-stash', body);
    const owned = state.ores.filter((ore) => ore.count > 0);
    if (!owned.length) element('office-empty', stock).textContent = '지금은 없습니다.';
    for (const ore of owned) {
      const row = element('office-stash-row', stock);
      element('office-stash-name', row, 'span').textContent = `${ore.name} x${ore.count}`;
      element('office-stash-price', row, 'span').textContent = actions.price(ore.price);
      smallButton(row, '1개', busy, () => void run(() => actions.sell(ore.id, 1)));
      smallButton(row, '전부', busy, () => void run(() => actions.sell(ore.id, ore.count)));
    }

    element('office-section', body).textContent = '만들기';
    const list = element('office-stash', body);
    const names = new Map(state.ores.map((ore) => [ore.id, ore]));
    for (const craft of state.crafts) {
      // 곡괭이는 다음 단계 하나만 보인다. 가진 것은 '있음'으로 남긴다.
      if (craft.kind === 'pick' && !craft.have && craft.level !== state.pick + 1) continue;
      const row = element('office-stash-row mine-craft-row', list);
      element('office-stash-name', row, 'span').textContent = craft.name;
      const ore = names.get(craft.ore);
      element('office-stash-price', row, 'span').textContent = `${ore?.name ?? craft.ore} ${craft.count} · ${craft.gold.toLocaleString()}G`;
      if (craft.have) element('office-stash-price', row, 'span').textContent = '있음';
      else smallButton(row, '만들기', busy || (ore?.count ?? 0) < craft.count || actions.gold() < BigInt(craft.gold), () => void run(() => actions.craft(craft.id)));
    }
  }

  render();
  modal.button('닫기', () => undefined);
  return modal;
}
