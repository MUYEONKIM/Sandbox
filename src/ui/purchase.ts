import type { Economy } from '../game/economy';
import { element } from './dom';
import { byInput } from './touch';
import { goldText } from '../game/gold';
import { sound } from '../sound/engine';
import { helpButton, type HelpSource } from './help';
import { addTalkButton } from './npcTalk';

/** 골드를 내는 창의 공통 틀: 보유 골드 표시, 결제 중 버튼 잠금, 나가기 버튼 */
export abstract class PurchaseWindow {
  protected readonly root: HTMLElement;
  /** 골드나 보유 목록이 바뀔 때마다 다시 그리는 항목 */
  protected readonly refreshers: (() => void)[] = [];
  /** 결제가 끝나기 전에 또 눌러 두 번 사는 일이 없도록 버튼을 막아 둔다. */
  protected busy = false;
  private readonly wallet: HTMLElement;

  protected constructor(
    parent: HTMLElement,
    protected readonly economy: Economy,
    title: string,
    subtitle: string,
    help?: HelpSource,
  ) {
    this.root = element('office', parent);
    this.root.hidden = true;
    element('office-title', this.root).textContent = title;
    // 콘텐츠 설명 ?(2026-12-05, help.ts): 제목 줄 오른쪽 구석
    if (help) helpButton(this.root, help);
    element('office-subtitle', this.root).textContent = subtitle;
    this.wallet = element('shop-wallet', this.root);
  }

  /** 내용을 다 붙인 뒤 부른다. 나가기 버튼이 맨 아래에 온다. */
  protected finish() {
    const close = element('office-close', this.root, 'button') as HTMLButtonElement;
    close.type = 'button';
    close.textContent = byInput('나가기 (Esc)', '나가기');
    close.addEventListener('click', () => this.close());

    this.economy.onChange(() => this.render());
    this.render();
  }

  get isOpen() {
    return !this.root.hidden;
  }

  /** [이야기] 단추(2026-12-11 NPC 3단계, npcTalk.ts). 숨기고 보이는 것은 부르는 쪽이 정한다. */
  addTalk(onTalk: () => void) {
    return addTalkButton(this.root, onTalk);
  }

  /** 친밀도 할인 값을 보이는 창(상점, 대장간, 농협, 카운터)은 true. 열 때마다 견적을 한 번 받는다(2026-12-12). */
  protected get usesDiscounts() {
    return false;
  }

  open() {
    if (this.usesDiscounts) void this.economy.refreshDiscounts();
    this.render();
    if (this.root.hidden) sound.play('ui_open');
    this.root.hidden = false;
  }

  close() {
    if (!this.root.hidden) sound.play('ui_close');
    this.root.hidden = true;
  }

  protected buyButton(parent: HTMLElement, buy: () => Promise<void>) {
    const button = element('shop-buy', parent, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.addEventListener('click', async () => {
      this.busy = true;
      this.render();
      try {
        await buy();
      } finally {
        this.busy = false;
        this.render();
      }
    });
    return button;
  }

  protected render() {
    this.wallet.textContent = `보유 골드 ${goldText(this.economy.gold)}`;
    for (const refresh of this.refreshers) refresh();
  }
}
