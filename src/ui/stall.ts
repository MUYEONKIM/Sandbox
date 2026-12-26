import './stalls.css';
import { buffText } from '../game/cooking';
import type { Economy } from '../game/economy';
import { goldText, parseGold } from '../game/gold';
import { snackIcon } from '../game/stalls';
import { cookBook } from '../net/cooking';
import { stallEat, stallState, type Eaten, type StallError, type StallId, type StallItem, type StallView } from '../net/stalls';
import { sound } from '../sound/engine';
import { element } from './dom';
import { PurchaseWindow } from './purchase';

const ERRORS: Record<StallError, string> = {
  gold: '골드가 모자랍니다',
  here: '가게 앞에서만 살 수 있습니다',
  run: '모험 중에는 먹을 수 없습니다',
  soon: '아직 먹고 있습니다',
  closed: '지금은 열지 않았습니다',
  failed: '잠시 후 다시 시도해 주세요',
};
/** 자리 저장이 늦게 닿았을 때 한 번 더 받기까지(ms) */
const LATE_SAVE_MS = 700;

/**
 * 음식을 사 먹는 가게 창(2026-12-26). 다섯 곳이 같은 창을 쓰고 모습은 cityShop.ts와 같다.
 * 음식 그림, 이름, 효과, 값, [먹기]만 보인다. 먹으면 창이 닫히고 onEaten이 먹는 모습을 보인다.
 */
export class StallWindow extends PurchaseWindow {
  private readonly title: HTMLElement;
  private readonly meal: HTMLElement;
  private readonly list: HTMLElement;
  private readonly talk: HTMLButtonElement;
  private stall: StallId = 'pojang';
  private view: StallView | null = null;
  private turn = 0;

  constructor(
    parent: HTMLElement,
    economy: Economy,
    private readonly toast: (title: string, detail?: string) => void,
    private readonly onEaten: (eaten: Eaten) => void,
    onTalk: () => void,
  ) {
    super(parent, economy, '', '', 'stall');
    this.title = this.root.querySelector<HTMLElement>('.office-title')!;
    this.root.querySelector<HTMLElement>('.office-subtitle')!.hidden = true;
    this.meal = element('food-bag-meal', this.root);
    this.list = element('shop-stats', this.root);
    this.refreshers.push(() => this.show());
    this.finish();
    this.talk = this.addTalk(onTalk);
    cookBook.onChange(() => {
      if (this.isOpen) this.render();
    });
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

  /** ready: 내 자리 저장이 서버에 닿는 때. keeper: 지키는 사람이 서 있는지([이야기]를 보인다) */
  openStall(stall: StallId, ready: Promise<unknown>, keeper: boolean) {
    const turn = ++this.turn;
    this.stall = stall;
    this.view = null;
    this.title.textContent = '차림표';
    this.talk.hidden = !keeper;
    this.open();
    void cookBook.load();
    void (async () => {
      await ready.catch(() => undefined);
      let got = await stallState(stall);
      if (got === 'here') {
        await new Promise((done) => setTimeout(done, LATE_SAVE_MS));
        got = await stallState(stall);
      }
      if (turn !== this.turn || !this.isOpen) return;
      if (typeof got === 'string') {
        this.close();
        sound.play('deny');
        this.toast(ERRORS[got]);
        return;
      }
      this.view = got;
      this.title.textContent = got.name;
      const gold = parseGold(got.gold);
      if (gold !== null) this.economy.setGold(gold);
      this.render();
    })();
  }

  private async eat(item: StallItem) {
    const turn = this.turn;
    const got = await stallEat(this.stall, item.id);
    if (typeof got === 'string') {
      sound.play('deny');
      this.toast('먹을 수 없습니다', ERRORS[got]);
      return;
    }
    const gold = parseGold(got.gold);
    if (gold !== null) this.economy.setGold(gold);
    // 기다리는 사이에 닫고 다른 가게를 열었으면 그 창은 그대로 둔다
    if (turn === this.turn) this.close();
    this.onEaten(got);
  }

  private show() {
    const { meal } = cookBook;
    this.meal.hidden = !meal;
    if (meal) this.meal.textContent = `먹어 둔 음식 · ${meal.name} ${buffText(meal.stat, meal.pct)}`;
    this.list.replaceChildren();
    for (const item of this.view?.items ?? []) {
      const row = element('shop-stat city-shop-row stall-row', this.list);
      snackIcon(row, item.id);
      const text = element('shop-stat-text', row);
      element('shop-stat-name', text).textContent = item.name;
      element('shop-stat-blurb', text).textContent = buffText(item.stat, item.pct);
      element('stall-price', row).textContent = goldText(item.price);
      const button = this.buyButton(row, () => this.eat(item));
      button.textContent = '먹기';
      button.disabled = this.busy || this.economy.gold < item.price;
    }
  }
}
