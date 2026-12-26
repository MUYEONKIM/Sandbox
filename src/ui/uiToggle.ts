import { element } from './dom';
import { pixelIcon } from './pixelIcon';
import './uiToggle.css';

/** 뜬 눈(화면 표시가 켜짐)과 감은 눈(꺼짐), 칸 하나가 2px */
const EYE_OPEN = [
  '...#####...',
  '.##.....##.',
  '#...###...#',
  '#...###...#',
  '#...###...#',
  '.##.....##.',
  '...#####...',
];
const EYE_SHUT = [
  '...........',
  '...........',
  '#.........#',
  '.##.....##.',
  '..#######..',
  '.#..#.#..#.',
  '....#.#....',
];

/**
 * 화면 표시를 끄고 켜는 왼쪽 위 단추(2026-12-27 사용자 "Ui on/off 버튼은 기본적으로 화면 좌상단에 버튼 위치시키게 한다. 컴퓨터도 마찬가지").
 * 끈 동안에도 이 단추만 옅게 남아 다시 켤 수 있다(style.css .ui-hidden, 에이전트가 정함). PC에서는 U와 같다.
 */
export function uiToggle(root: HTMLElement, onClick: () => void) {
  const button = element('ui-toggle', root, 'button') as HTMLButtonElement;
  button.type = 'button';
  button.addEventListener('click', () => {
    // 눌린 채로 두면 Space(점프)가 이 단추를 다시 누른다.
    button.blur();
    onClick();
  });
  const show = (hidden: boolean) => {
    button.innerHTML = pixelIcon(hidden ? EYE_SHUT : EYE_OPEN);
    button.setAttribute('aria-label', hidden ? '화면 표시 켜기' : '화면 표시 끄기');
  };
  show(false);
  return show;
}
