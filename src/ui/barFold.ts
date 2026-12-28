import { foldButton, isFolded, saveFolded, showFoldButton } from './fold';
import { sound } from '../sound/engine';

/** 쓰지 않은 지 이만큼 지나면 다시 접는다(ms, 제가 정한 것) */
const REST_MS = 6000;
/** 스스로 펴 둔 사람의 표시(이 브라우저) */
const PINNED_KEY = 'bar-pinned';

/**
 * 아래 막대 접기. 휴대폰의 +/−(2026-12-27 사용자 "최소화되면 기본정보만 조그만하게")를 PC까지 넓혔다(2026-12-28 "아래 막대는 평소에 접어 둔다").
 * - 평소에는 접혀 레벨, 체력, 손에 든 것만 작게 보인다. 칸을 고르거나(숫자 키, 휠, 접힌 막대 누르기) 놓거나 싸우거나 다치면 펴지고,
 *   REST_MS 동안 쓰지 않으면 다시 접힌다. 마우스가 막대 위에 있거나 인벤토리 창(I 창)이 열려 있는 동안에는 접히지 않는다.
 * - +를 누르면 늘 펴 두고, −를 누르면 다시 평소대로다. 고른 것은 이 기기에 남긴다.
 * 모습은 #hud의 bar-folded 클래스가 정한다(wood.css). use는 쓴 것으로 치고(접혀 있으면 폄), keep은 펴진 것을 더 펴 두기만 한다.
 */
export function foldBar(root: HTMLElement): { use: () => void; keep: () => void } {
  const bar = root.querySelector<HTMLElement>('.bottom');
  const bag = root.querySelector<HTMLElement>('.panel');
  if (!bar || !bag) return { use: () => undefined, keep: () => undefined };
  let pinned = readPinned();
  let awake = false;
  let timer = 0;
  /** 이때까지는 펴 둔다(performance.now) */
  let until = 0;
  const button = foldButton(bar, () => {
    pinned = root.classList.contains('bar-folded') || !pinned;
    savePinned(pinned);
    if (!pinned) awake = false;
    sound.play(pinned ? 'ui_open' : 'ui_close');
    paint();
  });
  button.classList.add('bar-fold');
  const paint = () => {
    const small = !pinned && !awake && !!bag.hidden;
    if (root.classList.contains('bar-folded') !== small) root.classList.toggle('bar-folded', small);
    button.hidden = !bag.hidden;
    showFoldButton(button, !pinned);
  };
  const rest = () => {
    if (bar.matches(':hover') && matchMedia('(hover: hover)').matches) until = performance.now() + REST_MS;
    const left = until - performance.now();
    if (left > 0) {
      timer = window.setTimeout(rest, left);
      return;
    }
    timer = 0;
    awake = false;
    paint();
  };
  const use = () => {
    if (pinned) return;
    until = performance.now() + REST_MS;
    if (!timer) timer = window.setTimeout(rest, REST_MS);
    if (awake) return;
    awake = true;
    paint();
  };
  // 접힌 막대를 누르면 펴기만 하고, 같은 누름이 칸을 고르지 않게 먼저 받는다.
  bar.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target instanceof Node && button.contains(e.target)) return;
      if (root.classList.contains('bar-folded')) e.stopPropagation();
      use();
    },
    { capture: true },
  );
  new MutationObserver(paint).observe(bag, { attributes: true, attributeFilter: ['hidden'] });
  paint();
  const keep = () => {
    if (awake) until = performance.now() + REST_MS;
  };
  return { use, keep };
}

/** 예전에 휴대폰에서 −로 접어 둔 사람은 평소대로(접힘)이고, 펴 둔 것은 +로 고른 때만 남는다. */
function readPinned() {
  try {
    return localStorage.getItem(PINNED_KEY) === '1' && !isFolded('bar');
  } catch {
    return false;
  }
}

function savePinned(value: boolean) {
  if (isFolded('bar')) saveFolded('bar', false);
  try {
    localStorage.setItem(PINNED_KEY, value ? '1' : '0');
  } catch {
    // 저장하지 못해도 지금 화면에서는 바뀐다.
  }
}
