import { ingredientIconUrl } from '../art/ingredientIcon';
import { BLOCKS, paintBlockIcon, type BlockId } from '../blocks';
import type { Economy } from '../game/economy';
import { goldText, parseGold } from '../game/gold';
import { isCropId } from '../game/farm';
import { cityDecor, cityShopBuy, cityShopState, type CityShopError, type CityShopId, type CityShopItem, type CityShopView } from '../net/cityShop';
import { sound } from '../sound/engine';
import { element } from './dom';
import { PurchaseWindow } from './purchase';

const TITLES: Record<CityShopId, string> = { grocery: '동네 가게', gift: '기념품 가게' };
const ERRORS: Record<CityShopError, string> = {
  gold: '골드가 모자랍니다',
  day: '오늘은 더 살 수 없습니다',
  own: '이미 가지고 있습니다',
  here: '가게 안에서만 살 수 있습니다',
  failed: '잠시 후 다시 시도해 주세요',
};

/**
 * 사람이 지키는 가게 창(2026-12-25): 재료 가게와 기념품 가게가 같은 창을 쓴다. 모습은 상점 창과 같다.
 * 이름, 값, 가진 수, 오늘 산 수만 보인다. 값과 수는 서버가 준 것이고(net/cityShop.ts), 산 뒤에는 서버가 돌려준 목록으로 다시 그린다.
 * Esc는 이 창이 받아 닫는다. 열려 있는 동안 GameScene.canAct가 게임 조작을 막는다.
 */
export class CityShopWindow extends PurchaseWindow {
  private readonly title: HTMLElement;
  private readonly list: HTMLElement;
  private shop: CityShopId = 'grocery';
  private view: CityShopView | null = null;
  /** 여는 차례(늦게 온 앞 가게의 답을 버린다) */
  private turn = 0;

  constructor(
    parent: HTMLElement,
    economy: Economy,
    private readonly toast: (title: string, detail?: string) => void,
  ) {
    super(parent, economy, '', '');
    this.title = this.root.querySelector<HTMLElement>('.office-title')!;
    this.root.querySelector<HTMLElement>('.office-subtitle')!.hidden = true;
    this.list = element('shop-stats', this.root);
    this.refreshers.push(() => this.show());
    this.finish();
    window.addEventListener(
      'keydown',
      (e) => {
        // Esc는 창을 닫고, Enter는 창이 열린 동안 채팅을 열지 않게 여기서 막는다(다른 가게 창과 같음)
        if (!this.isOpen || (e.key !== 'Escape' && e.key !== 'Enter')) return;
        e.stopImmediatePropagation();
        if (e.key !== 'Escape') return;
        e.preventDefault();
        this.close();
      },
      true,
    );
  }

  /** ready: 내 자리 저장이 서버에 닿는 때(서버가 내가 있는 맵을 본다) */
  openShop(shop: CityShopId, ready: Promise<unknown>) {
    const turn = ++this.turn;
    this.shop = shop;
    this.view = null;
    this.title.textContent = TITLES[shop];
    this.open();
    void (async () => {
      await ready.catch(() => undefined);
      let got = await cityShopState(shop);
      // 자리 저장이 늦게 닿았으면 한 번 더 받는다
      if (got === 'here') {
        await new Promise((done) => setTimeout(done, 700));
        got = await cityShopState(shop);
      }
      if (turn !== this.turn || !this.isOpen) return;
      if (typeof got === 'string') {
        this.close();
        sound.play('deny');
        this.toast('가게를 열 수 없습니다', ERRORS[got]);
        return;
      }
      this.take(got);
    })();
  }

  /** 서버가 준 목록과 골드를 화면과 가방에 맞춘다 */
  private take(view: CityShopView, bought?: { item: CityShopItem; amount: number }) {
    this.view = view;
    if (bought) {
      const { item, amount } = bought;
      const now = view.items.find((i) => i.kind === item.kind && i.item === item.item);
      if (item.kind === 'crop' && isCropId(item.item)) this.economy.addCrop(item.item, 'normal', amount, 0);
      else if (item.kind === 'stash' && now) this.economy.setStashCount(item.item, now.owned);
      else if (item.kind === 'decor') cityDecor.add(item.item);
    }
    const gold = parseGold(view.gold);
    if (gold !== null) this.economy.setGold(gold);
    this.render();
  }

  private async buy(item: CityShopItem, amount: number) {
    const got = await cityShopBuy(this.shop, item, amount);
    if (typeof got === 'string') {
      sound.play('deny');
      this.toast('살 수 없습니다', ERRORS[got]);
      // 한도나 값이 바뀌었을 수 있으니 목록을 다시 받는다
      const again = await cityShopState(this.shop);
      if (typeof again !== 'string') this.take(again);
      return;
    }
    sound.play('buy');
    this.take(got, { item, amount });
    this.toast(item.kind === 'decor' ? `${item.name} 구매` : `${item.name} ${amount}개 구매`);
  }

  private show() {
    this.list.replaceChildren();
    for (const item of this.view?.items ?? []) {
      const row = element('shop-stat city-shop-row', this.list);
      if (item.kind === 'decor') {
        if (item.item in BLOCKS) {
          const icon = element('shop-tool-icon', row, 'img') as HTMLImageElement;
          icon.src = paintBlockIcon(item.item as BlockId).toDataURL();
          icon.alt = '';
        }
      } else {
        const url = ingredientIconUrl(item.item);
        if (url) {
          const icon = element('shop-tool-icon', row, 'img') as HTMLImageElement;
          icon.classList.add('shop-ingredient-icon');
          icon.src = url;
          icon.alt = '';
        }
        const badge = element('shop-stat-badge', row);
        element('shop-stat-id', badge).textContent = '보유';
        element('shop-stat-value', badge).textContent = `${item.owned.toLocaleString()}개`;
      }
      const text = element('shop-stat-text', row);
      element('shop-stat-name', text).textContent = item.name;
      if (item.dayLimit !== null) element('shop-stat-blurb', text).textContent = `오늘 ${item.bought}/${item.dayLimit}`;

      const full = item.ownLimit !== null && item.owned >= item.ownLimit;
      const dayLeft = item.dayLimit === null ? Infinity : item.dayLimit - item.bought;
      const button = this.buyButton(row, () => this.buy(item, 1));
      button.textContent = full ? '보유 중' : goldText(item.price);
      button.disabled = this.busy || full || dayLeft < 1 || this.economy.gold < item.price;
    }
  }
}
