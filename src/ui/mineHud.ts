import type { MineRun } from '../net/mine';
import { element } from './dom';
import { Modal } from './modal';
import './mineHud.css';

/**
 * 광산 안의 작은 줄(2026-12-25): 층 번호, 가방에 든 광석 수, [나가기]. 모험 맵의 [귀환] 줄과 같은 틀(.adv-hud)이다.
 * 하는 법이나 조건은 적지 않는다(도움말에 둔다). 바뀔 때만 DOM을 고친다.
 */
export class MineHud {
  private readonly box: HTMLElement;
  private readonly floor: HTMLElement;
  /** 가끔 다른 층의 작은 표식(글 없음) */
  private readonly odd: HTMLElement;
  private readonly bag: HTMLElement;
  /** 이 판에 붙은 음식 이름과 남은 보호막(없으면 숨김) */
  private readonly food: HTMLElement;
  private shown = false;
  private modal: Modal | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly on: { leave(then?: () => void): void; enter(floor: number): void },
  ) {
    this.box = element('adv-hud mine-hud', root);
    this.box.hidden = true;
    const row = element('adv-hud-row', this.box);
    this.floor = element('adv-hud-gold mine-floor', row, 'span');
    this.odd = element('mine-odd', row, 'span');
    this.odd.hidden = true;
    this.bag = element('adv-hud-gold mine-bag', row, 'span');
    this.food = element('adv-hud-gold mine-food', row, 'span');
    this.food.hidden = true;
    const button = element('adv-hud-button adv-return', row, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = '나가기';
    button.addEventListener('click', () => this.confirmLeave());
  }

  show(run: MineRun) {
    this.floor.textContent = `${run.floor}층`;
    const odd = run.layout.variant;
    this.odd.hidden = !odd;
    this.odd.dataset.kind = odd;
    this.setBag(run.bag);
    this.setFood(run);
    if (this.shown) return;
    this.shown = true;
    this.box.hidden = false;
  }

  hide() {
    this.modal?.close();
    this.modal = null;
    if (!this.shown) return;
    this.shown = false;
    this.box.hidden = true;
  }

  setBag(bag: Record<string, number>) {
    const text = `가방 ${Object.values(bag).reduce((sum, n) => sum + n, 0)}`;
    if (this.bag.textContent !== text) this.bag.textContent = text;
  }

  setFood(run: MineRun) {
    const text = [run.meal?.name, run.shield > 0 ? `보호막 ${run.shield}` : ''].filter(Boolean).join(' ');
    this.food.hidden = !text;
    if (this.food.textContent !== text) this.food.textContent = text;
  }

  /** 가방 글의 화면 자리(광석이 날아가는 곳) */
  bagSpot() {
    const r = this.bag.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  confirmLeave(then?: () => void) {
    this.modal?.close();
    const modal = new Modal(this.root, 'adv-confirm', '광산에서 나갈까요?');
    modal.button('취소', () => undefined);
    modal.button('나가기', () => this.on.leave(then), true);
    this.modal = modal;
  }

  /** 입구에서 승강기가 열려 있을 때: 내릴 층을 고른다. best는 골라 두는 층 */
  pickFloor(floors: number[], best: number) {
    this.modal?.close();
    const modal = new Modal(this.root, 'adv-confirm mine-lift', '몇 층으로 갈까요?');
    modal.button('취소', () => undefined);
    for (const floor of floors) modal.button(`${floor}층`, () => this.on.enter(floor), floor === best);
    this.modal = modal;
  }
}
