import { element } from './dom';

/**
 * 맵에 얹은 것(net/extras.ts)을 다시 여는 단추 하나. 글은 묶음이 준다.
 * 모양과 자리는 [귀환하기](hillReturn.ts)와 같고, 화면 표시를 끄면 함께 숨는다.
 */
export function extrasButton(root: HTMLElement, label: string, onPress: () => void): HTMLElement {
  const box = element('adv-hud hill-return', root);
  const button = element('adv-hud-button adv-return', element('adv-hud-row', box), 'button') as HTMLButtonElement;
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', () => {
    // 여는 동안 또 눌러도 한 번만 연다
    button.disabled = true;
    onPress();
  });
  return box;
}
