/** 대화를 넘기던 손가락이 창이 닫힌 뒤 같은 자리의 물건을 열지 않게, 닫힌 뒤 잠깐은 그 자리의 누름을 받지 않는다. */
const STILL_MS = 500;
const NEAR_PX = 48;
/** 마지막 누름이 이보다 오래전이면 키로 넘긴 것이다 */
const RECENT_MS = 1000;
const STARTS = ['pointerdown', 'mousedown', 'touchstart'];

let last = { x: 0, y: 0, at: -Infinity };
window.addEventListener('pointerdown', ({ clientX: x, clientY: y }) => (last = { x, y, at: performance.now() }), { capture: true, passive: true });

export function stillAfterTalk() {
  const now = performance.now();
  if (now - last.at > RECENT_MS) return;
  const { x, y } = last;
  const events = new AbortController();
  let held = false;
  const stop = (e: Event) => {
    if (STARTS.includes(e.type)) {
      const { clientX, clientY } = 'changedTouches' in e ? (e as TouchEvent).changedTouches[0] : (e as MouseEvent);
      held = performance.now() - now < STILL_MS && Math.hypot(clientX - x, clientY - y) < NEAR_PX;
    }
    if (!held) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  for (const type of [...STARTS, 'click']) window.addEventListener(type, stop, { capture: true, passive: false, signal: events.signal });
  // 막은 누름의 click까지 막고 거둔다
  window.setTimeout(() => events.abort(), STILL_MS * 2);
}
