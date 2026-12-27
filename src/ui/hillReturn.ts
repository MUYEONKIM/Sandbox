import { element } from './dom';
import { Modal } from './modal';

/**
 * 언덕 맵(hillMaps.ts의 맵 모두)의 [귀환하기](2026-12-22 사용자 "맵으로 가게 되면 '귀환하기' 버튼이 있도록 해라.").
 * 모험 맵의 [귀환]과 같은 모양·자리다(.adv-hud 어두운 줄과 .adv-hud-button). 맵 이름을 적지 않고 GameScene이 isHillMap으로 보이고 숨긴다.
 * 비용·기다림·횟수 제한은 없다. 바뀔 때만 DOM을 고친다.
 */
export class HillReturn {
  private readonly box: HTMLElement;
  private shown = false;

  private readonly map: HTMLButtonElement;

  /** onMap은 갈림길의 작은 맵에서만 보이는 [지도] */
  constructor(root: HTMLElement, onPress: () => void, onMap: () => void) {
    this.box = element('adv-hud hill-return', root);
    this.box.hidden = true;
    const row = element('adv-hud-row', this.box);
    const button = element('adv-hud-button adv-return', row, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.textContent = '귀환하기';
    button.addEventListener('click', onPress);
    this.map = element('adv-hud-button', row, 'button') as HTMLButtonElement;
    this.map.type = 'button';
    this.map.textContent = '지도';
    this.map.hidden = true;
    this.map.addEventListener('click', () => {
      this.map.blur();
      onMap();
    });
  }

  show(on: boolean, map = false) {
    if (this.map.hidden === map) this.map.hidden = !map;
    if (on === this.shown) return;
    this.shown = on;
    this.box.hidden = !on;
  }
}

/** 귀환하기 확인 창. 모험 귀환 확인 창과 같은 틀(.adv-confirm)이고 설명 글은 넣지 않는다. */
export function confirmHillReturn(root: HTMLElement, onYes: () => void, title = '시작마을로 돌아갈까요?', yes = '귀환') {
  const modal = new Modal(root, 'adv-confirm', title);
  modal.button('취소', () => undefined);
  modal.button(yes, () => onYes(), true);
  return modal;
}
