import './stalls.css';
import './kitchenGear.css';
import { kitchenGearUrl } from '../art/kitchenGearArt';
import type { Economy } from '../game/economy';
import { goldText, parseGold } from '../game/gold';
import { gearBuy, gearState, type GearError, type GearItem, type GearView } from '../net/kitchenGear';
import { sound } from '../sound/engine';
import { element } from './dom';
import { anyModalOpen, Modal } from './modal';
import { PurchaseWindow } from './purchase';

const ERRORS: Record<GearError, string> = {
  gold: '골드가 모자랍니다',
  here: '주방 안에서만 살 수 있습니다',
  own: '이미 가지고 있습니다',
  closed: '지금은 팔지 않습니다',
  failed: '잠시 후 다시 시도해 주세요',
};
/** 자리 저장이 늦게 닿았을 때 한 번 더 받기까지(ms) */
const LATE_SAVE_MS = 700;

/**
 * 요리사에게서 주방 설비를 사는 창(2026-12-26). 모습은 다른 가게 창과 같다: 그림, 이름, 값, [사기] 또는 '보유 중'.
 * 한 번 사면 계정에 남아 다시 사지 않으므로, 사기 전에 한 번 묻는다.
 */
export class KitchenGearWindow extends PurchaseWindow {
  private readonly list: HTMLElement;
  private readonly talk: HTMLButtonElement;
  private view: GearView | null = null;
  private turn = 0;
  private asking: Modal | null = null;

  constructor(
    private readonly host: HTMLElement,
    economy: Economy,
    private readonly toast: (title: string, detail?: string) => void,
    onTalk: () => void,
  ) {
    super(host, economy, '주방 설비', '', 'kitchenGear');
    this.root.querySelector<HTMLElement>('.office-subtitle')!.hidden = true;
    this.list = element('shop-stats', this.root);
    this.refreshers.push(() => this.show());
    this.finish();
    this.talk = this.addTalk(onTalk);
    window.addEventListener(
      'keydown',
      (e) => {
        // Esc는 창을 닫고, Enter는 창이 열린 동안 채팅을 열지 않게 여기서 막는다(다른 가게 창과 같음). 묻는 창이 떠 있으면 Esc는 그 창부터 닫는다.
        if (!this.isOpen || (e.key !== 'Escape' && e.key !== 'Enter')) return;
        if (e.key === 'Enter' && this.asking) return;
        e.stopImmediatePropagation();
        if (e.key !== 'Escape') return;
        e.preventDefault();
        if (this.asking) this.asking.close();
        else this.close();
      },
      true,
    );
  }

  /** ready: 내 자리 저장이 서버에 닿는 때(서버가 내가 있는 맵을 본다). keeper: 요리사가 연 창인지([이야기]를 보인다) */
  openGear(ready: Promise<unknown>, keeper: boolean) {
    const turn = ++this.turn;
    this.view = null;
    this.talk.hidden = !keeper;
    this.open();
    void (async () => {
      await ready.catch(() => undefined);
      let got = await gearState();
      if (got === 'here') {
        await new Promise((done) => setTimeout(done, LATE_SAVE_MS));
        got = await gearState();
      }
      if (turn !== this.turn || !this.isOpen) return;
      if (typeof got === 'string') {
        this.close();
        sound.play('deny');
        this.toast(ERRORS[got]);
        return;
      }
      this.take(got);
    })();
  }

  close() {
    this.asking?.close();
    super.close();
  }

  private take(view: GearView) {
    this.view = view;
    const gold = parseGold(view.gold);
    if (gold !== null) this.economy.setGold(gold);
    this.render();
  }

  private async buy(item: GearItem) {
    if (this.asking || anyModalOpen()) return;
    const yes = await new Promise<boolean>((done) => {
      const modal = new Modal(this.host, 'gear-confirm', `${item.name} 구매`);
      this.asking = modal;
      element('modal-note', modal.box).textContent = goldText(item.price);
      let picked = false;
      modal.button('확인', () => void (picked = true), true).focus();
      modal.button('취소', () => undefined);
      modal.whenClosed(() => {
        this.asking = null;
        done(picked);
      });
    });
    if (!yes || !this.isOpen) return;
    const got = await gearBuy(item.gear);
    if (typeof got === 'string') {
      sound.play('deny');
      this.toast('살 수 없습니다', ERRORS[got]);
      // 다른 기기에서 이미 샀거나 골드가 바뀌었다: 서버의 지금 목록으로 맞춘다
      const now = got === 'failed' ? got : await gearState();
      if (typeof now !== 'string') this.take(now);
      return;
    }
    sound.play('buy');
    this.toast(`${item.name} 구매`);
    this.take(got);
  }

  private show() {
    this.list.replaceChildren();
    for (const item of this.view?.items ?? []) {
      const row = element('shop-stat city-shop-row stall-row gear-row', this.list);
      const icon = document.createElement('img');
      icon.className = 'gear-icon';
      icon.alt = '';
      icon.src = kitchenGearUrl(item.gear);
      row.append(icon);
      const text = element('shop-stat-text', row);
      element('shop-stat-name', text).textContent = item.name;
      element('gear-price', text).textContent = goldText(item.price);
      const button = this.buyButton(row, () => this.buy(item));
      button.textContent = item.have ? '보유 중' : '사기';
      button.disabled = this.busy || item.have || this.economy.gold < item.price;
    }
  }
}
