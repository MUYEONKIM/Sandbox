import { stillAfterTalk } from './afterTalk';
import { element } from './dom';
import { sound } from '../sound/engine';
import type { SfxKey } from '../sound/catalog';
import { helpButton, type HelpSource } from './help';
import { windowHead } from './windowHead';

/**
 * 화면 가운데 작은 창(새 소식, 메모 쓰기와 읽기, 골드 버리기). 열 때 만들고 닫을 때 지운다.
 * 열려 있는 동안 GameScene.canAct가 게임 조작을 막고, Esc는 맨 위 창부터 닫는다.
 */
const open: Modal[] = [];

/** 창의 꼴을 따로 정한 것(대화창, 원정, 트리 꾸미기): 나무 머리를 달지 않는다. */
const OWN_LOOK = /\b(vn-talk|vn-gift|trip|tree-window)\b/;

export function anyModalOpen() {
  return open.length > 0;
}

export function closeTopModal() {
  const top = open[open.length - 1];
  if (top && !top.locked) top.close();
}

export class Modal {
  readonly box: HTMLElement;
  private readonly backdrop: HTMLElement;
  private onClose: (() => void) | null = null;
  /** 닫을 수 없는 창(펫 처음 고르는 창, 2026-11-28 사용자 결정 "고를 때까지 닫히지 않음"). Esc와 close()를 받지 않는다. */
  get locked() {
    return this.fixed;
  }

  set locked(value: boolean) {
    this.fixed = value;
    const close = this.box.querySelector<HTMLElement>('.wood-close');
    if (close) close.hidden = value;
  }

  private fixed = false;

  /** openSound·closeSound: 열고 닫을 때 소리(메모 창은 paper, 상자 창은 box_open·box_close) */
  constructor(root: HTMLElement, className: string, title: string, openSound: SfxKey = 'ui_open', private readonly closeSound: SfxKey = 'ui_close') {
    this.backdrop = element('modal-backdrop', root);
    this.box = element(`modal ${className}`, this.backdrop);
    if (!title || OWN_LOOK.test(className)) element('modal-title', this.box).textContent = title;
    else {
      windowHead(this.box, title, null, () => {
        if (!this.locked) this.close();
      }).classList.add('modal-title');
    }
    // 글을 쓰는 칸에서는 게임 키(src/game/keys.ts)가 안 받으므로 Esc를 여기서 받는다. 창 밖 게임으로 넘기지 않는다.
    this.backdrop.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (!this.locked) this.close();
    });
    open.push(this);
    sound.play(openSound);
  }

  /** 아래쪽 버튼. 누르면 onClick이 false를 돌려주지 않는 한 창을 닫는다. */
  button(text: string, onClick: () => boolean | void | Promise<boolean | void>, primary = false) {
    let row = this.box.querySelector<HTMLElement>('.modal-buttons');
    if (!row) row = element('modal-buttons', this.box);
    const button = element(primary ? 'modal-button primary' : 'modal-button', row, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', async () => {
      button.disabled = true;
      const keep = (await onClick()) === false;
      button.disabled = false;
      if (!keep) this.close();
    });
    return button;
  }

  /** 콘텐츠 설명 ?(2026-12-05, help.ts)를 창 머리의 × 왼쪽에 단다. */
  help(source: HelpSource) {
    const head = this.box.querySelector<HTMLElement>('.wood-head');
    if (head) head.insertBefore(helpButton(head, source, { place: 'inline', anchor: this.box }), head.querySelector('.wood-close'));
    else helpButton(this.box, source);
    return this;
  }

  whenClosed(callback: () => void) {
    this.onClose = callback;
    return this;
  }

  get isOpen() {
    return open.includes(this);
  }

  close() {
    const at = open.indexOf(this);
    if (at < 0 || this.locked) return;
    open.splice(at, 1);
    sound.play(this.closeSound);
    if (this.box.classList.contains('vn-talk') || this.box.querySelector('.vn-text')) stillAfterTalk();
    this.backdrop.remove();
    this.onClose?.();
  }
}
