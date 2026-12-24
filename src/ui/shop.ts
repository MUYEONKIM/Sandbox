import { spriteUrl } from '../art/sprites';
import { RENAME_PRICE, type Economy, type PotionInfo, type ShopTool } from '../game/economy';
import { paintItem, type PotionId } from '../items';
import { element } from './dom';
import { byInput } from './touch';
import { PLACE_ICONS } from './office';
import { PurchaseWindow } from './purchase';
import { goldText, type Gold } from '../game/gold';
import { fishBook } from '../net/fishing';

interface ShopActions {
  onBuyTool(tool: ShopTool): Promise<void>;
  onBuyRenameTicket(): Promise<void>;
  onBuyPotion(id: PotionId, amount: number): Promise<void>;
  onSell(): void;
  /** 낚은 물고기를 모두 판다(2026-12-24 직접 하는 낚시). */
  onSellFish(): Promise<void>;
  /** 펫 간식(2026-11-28 펫): 사기와 한 개 값(서버 pet_rules.treat_price) */
  onBuyPetTreats(amount: number): Promise<void>;
  petTreatPrice(): Gold;
}

/**
 * 상점 창: 캐 온 전리품을 팔고(맨 위), 작업 도구와 포션을 산다. 블록과 꾸미기는 누구나 무제한으로 가져서 팔지 않는다. 실제 거래는 서버가 한다.
 * 무기는 2026-11-16부터 대장간에서만 판다(src/ui/forge.ts).
 */
export class ShopWindow extends PurchaseWindow {
  private readonly toolList: HTMLElement;
  private readonly stashList: HTMLElement;
  private readonly sellButton: HTMLButtonElement;

  constructor(
    parent: HTMLElement,
    economy: Economy,
    private readonly actions: ShopActions,
  ) {
    super(parent, economy, '상점', '없는 것 빼고 다 팝니다. 캐 온 것도 사 드립니다. 환불은 없습니다.', 'shop');

    // 가장 자주 쓰는 전리품 팔기를 맨 위에 둔다(2026-11-11 사용자 요청).
    this.sellButton = element('office-sell', this.root, 'button') as HTMLButtonElement;
    this.sellButton.type = 'button';
    this.sellButton.addEventListener('click', () => actions.onSell());
    element('office-section', this.root).textContent = '가방 속 전리품';
    this.stashList = element('office-stash', this.root);
    this.refreshers.push(() => this.showStash());
    this.addFish();

    element('office-section', this.root).textContent = '작업 도구';
    this.toolList = element('shop-stats', this.root);
    for (const tool of economy.tools) this.addTool(tool);

    // 체력 포션(2026-11-15 사용자 요청). 하나씩 또는 열 개씩 산다.
    if (economy.potions.length) {
      element('office-section', this.root).textContent = '포션';
      const potionList = element('shop-stats', this.root);
      for (const potion of economy.potions) this.addPotion(potionList, potion);
    }

    // 펫 간식(2026-11-28 펫, 기획 pet-care-1127.md 3.3): 한 개 200G, 배부름 +50. 하나씩 또는 열 개씩 산다.
    element('office-section', this.root).textContent = '펫';
    this.addPetTreat(element('shop-stats', this.root));

    element('office-section', this.root).textContent = '기타';
    this.addRenameTicket(element('shop-stats', this.root));

    this.finish();
  }

  protected override get usesDiscounts() {
    return true;
  }

  private addTool(tool: ShopTool) {
    const { id, workplace, name, blurb, price } = tool;
    const row = element('shop-stat', this.toolList);
    const icon = element('shop-tool-icon', row, 'img') as HTMLImageElement;
    icon.src = spriteUrl(PLACE_ICONS[workplace]);
    icon.alt = '';

    const text = element('shop-stat-text', row);
    element('shop-stat-name', text).textContent = name;
    element('shop-stat-blurb', text).textContent = blurb;

    const buy = this.buyButton(row, () => this.actions.onBuyTool(tool));
    this.refreshers.push(() => {
      const owned = this.economy.ownsTool(id);
      // 결제할 값(친밀도 할인을 넣은 값, 2026-12-12)
      const pay = this.economy.discounts.same('tool', price);
      buy.textContent = owned ? '보유 중' : goldText(pay);
      buy.disabled = this.busy || owned || this.economy.gold < pay;
    });
  }

  private addPotion(list: HTMLElement, potion: PotionInfo) {
    const { id, name, blurb, price } = potion;
    const row = element('shop-stat', list);
    row.classList.add('shop-stat-pair');
    const icon = element('shop-tool-icon', row, 'img') as HTMLImageElement;
    icon.src = paintItem(id).toDataURL();
    icon.alt = '';

    const text = element('shop-stat-text', row);
    element('shop-stat-name', text).textContent = name;
    const note = element('shop-stat-blurb', text);

    const one = this.buyButton(row, () => this.actions.onBuyPotion(id, 1));
    const ten = this.buyButton(row, () => this.actions.onBuyPotion(id, 10));
    this.refreshers.push(() => {
      const payOne = this.economy.discounts.same('potion', price, 1);
      const payTen = this.economy.discounts.same('potion', price, 10);
      note.textContent = `${blurb} 가진 것 ${this.economy.potionCount(id).toLocaleString()}개`;
      one.textContent = `1개 ${goldText(payOne)}`;
      ten.textContent = `10개 ${goldText(payTen)}`;
      one.disabled = this.busy || this.economy.gold < payOne;
      ten.disabled = this.busy || this.economy.gold < payTen;
    });
  }

  private addPetTreat(list: HTMLElement) {
    const row = element('shop-stat', list);
    row.classList.add('shop-stat-pair');
    const icon = element('shop-tool-icon', row, 'img') as HTMLImageElement;
    icon.src = spriteUrl('pets/pet-treat-32');
    icon.alt = '';
    icon.style.imageRendering = 'pixelated';
    const text = element('shop-stat-text', row);
    element('shop-stat-name', text).textContent = '펫 간식';
    const note = element('shop-stat-blurb', text);
    const one = this.buyButton(row, () => this.actions.onBuyPetTreats(1));
    const ten = this.buyButton(row, () => this.actions.onBuyPetTreats(10));
    this.refreshers.push(() => {
      const price = this.actions.petTreatPrice();
      const payOne = this.economy.discounts.same('pet_treat', price, 1);
      const payTen = this.economy.discounts.same('pet_treat', price, 10);
      note.textContent = `가진 것 ${this.economy.petTreats.toLocaleString()}개`;
      one.textContent = `1개 ${goldText(payOne)}`;
      ten.textContent = `10개 ${goldText(payTen)}`;
      one.disabled = this.busy || this.economy.gold < payOne;
      ten.disabled = this.busy || this.economy.gold < payTen;
    });
  }

  /** 닉네임 변경권(2026-11-13 사용자 요청). 여러 장 사 둘 수 있고 I 창 정보창에서 쓴다. */
  private addRenameTicket(list: HTMLElement) {
    const row = element('shop-stat', list);
    const badge = element('shop-stat-badge', row);
    element('shop-stat-id', badge).textContent = '보유';
    const owned = element('shop-stat-value', badge);

    const text = element('shop-stat-text', row);
    element('shop-stat-name', text).textContent = '닉네임 변경권';
    element('shop-stat-blurb', text).textContent = byInput('닉네임을 한 번 바꿉니다. I 창 정보창에서 씁니다.', '닉네임을 한 번 바꿉니다. 인벤토리의 정보창에서 씁니다.');

    const buy = this.buyButton(row, () => this.actions.onBuyRenameTicket());
    this.refreshers.push(() => {
      const pay = this.economy.discounts.same('rename_ticket', RENAME_PRICE);
      owned.textContent = `${this.economy.renameTickets.toLocaleString()}장`;
      buy.textContent = goldText(pay);
      buy.disabled = this.busy || this.economy.gold < pay;
    });
  }

  /** 낚은 물고기(2026-12-24): 전리품과 따로 담기고 따로 판다. 한 마리도 잡은 적이 없으면 보이지 않는다. 값에는 LUK가 들어간다(서버 sell_fish와 같은 셈). */
  private addFish() {
    const title = element('office-section', this.root);
    title.textContent = '낚은 물고기';
    const list = element('office-stash', this.root);
    const sell = this.buyButton(this.root, () => this.actions.onSellFish());
    sell.className = 'office-sell';
    fishBook.onChange(() => this.isOpen && this.render());
    this.refreshers.push(() => {
      const shown = fishBook.everCaught;
      title.hidden = list.hidden = sell.hidden = !shown;
      if (!shown) return;
      list.replaceChildren();
      const stock = fishBook.stock;
      if (!stock.length) element('office-empty', list).textContent = '지금은 없습니다.';
      for (const { name, price, count } of stock) {
        const row = element('office-stash-row', list);
        element('office-stash-name', row, 'span').textContent = `${name} x${count}`;
        element('office-stash-price', row, 'span').textContent = goldText(this.economy.killGold(price * count));
      }
      const value = this.economy.killGold(fishBook.stockValue);
      sell.disabled = this.busy || !stock.length;
      sell.textContent = stock.length ? `전부 팔기 (+${goldText(value)})` : '팔 것이 없습니다';
    });
  }

  private showStash() {
    this.stashList.replaceChildren();
    const entries = this.economy.entries();
    if (!entries.length) {
      element('office-empty', this.stashList).textContent = '아직 아무것도 없습니다. 일을 하십시오.';
    }
    for (const { name, price, count } of entries) {
      const row = element('office-stash-row', this.stashList);
      element('office-stash-name', row, 'span').textContent = `${name} x${count}`;
      element('office-stash-price', row, 'span').textContent = goldText(price * count);
    }
    const value = this.economy.stashValue;
    this.sellButton.disabled = value === 0;
    this.sellButton.textContent = value ? `전부 팔기 (+${goldText(value)})` : '팔 것이 없습니다';
  }
}
