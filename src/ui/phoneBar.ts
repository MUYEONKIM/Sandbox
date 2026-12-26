import { foldButton, isFolded, saveFolded, showFoldButton } from './fold';
import { sound } from '../sound/engine';

/**
 * 휴대폰 아래 막대 접기(2026-12-27 사용자 "모바일 화면 아래 인터페이스도 + / - 버튼으로 최소화 되게 최소화되면 기본정보만 조그만하게").
 * 접으면 단축키 칸과 든 것을 숨기고 레벨, 경험치 막대, HP만 작은 칸으로 남긴다. 접힌 칸은 아무 데나 눌러도 펴진다.
 * 인벤토리 창(I 창)이 열린 동안에는 물건을 칸에 넣어야 하므로 접어 두었어도 편 모습이다(에이전트가 정함). 접은 것은 이 기기에 남긴다.
 * 모습은 #hud의 bar-folded 클래스와 phoneMenu.css가 정한다.
 */
export function foldPhoneBar(root: HTMLElement) {
  const bar = root.querySelector<HTMLElement>('.bottom');
  const bag = root.querySelector<HTMLElement>('.panel');
  if (!bar || !bag) return;
  let folded = isFolded('bar');
  const set = (value: boolean) => {
    if (value === folded) return;
    folded = value;
    saveFolded('bar', value);
    sound.play(value ? 'ui_close' : 'ui_open');
    paint();
  };
  const button = foldButton(bar, () => set(!folded));
  button.classList.add('bar-fold');
  const paint = () => {
    const small = folded && !!bag.hidden;
    root.classList.toggle('bar-folded', small);
    button.hidden = !bag.hidden;
    showFoldButton(button, small);
  };
  bar.addEventListener('click', () => {
    if (root.classList.contains('bar-folded')) set(false);
  });
  new MutationObserver(paint).observe(bag, { attributes: true, attributeFilter: ['hidden'] });
  paint();
}
