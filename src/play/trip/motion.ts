/**
 * 붓 화면의 움직임(2026-12-27). 모두 한 번 하고 스스로 끝나며, 움직임을 줄인 기기에서는 투명도만 바뀐다.
 * 붓질(paint)은 한 획이 지나가는 짧은 동안만 자른 자리를 다시 그린다. 나머지는 transform과 opacity만 쓴다.
 */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HIT = 'cubic-bezier(.1,.9,.2,1)';
const run = (el: Element, frames: Keyframe[], ms: number, delay = 0, easing = 'cubic-bezier(.2,.8,.3,1)') =>
  el.animate(calm.matches ? frames.map(({ opacity = 1, offset }) => ({ opacity, offset })) : frames, { duration: ms, delay, easing, fill: 'backwards' });

/** 왼쪽에서 오른쪽으로(back이면 오른쪽에서) 한 획을 긋는다. 가장자리의 거친 털이 잘리지 않게 조금 넓게 열고, 닫힌 동안에는 그 털도 가린다 */
export const paint = (el: Element, ms = 320, delay = 0, back = false) => run(el, [{ clipPath: back ? 'inset(-30% -10% -30% 110%)' : 'inset(-30% 110% -30% -10%)' }, { clipPath: 'inset(-30% -10% -30% -10%)' }], ms, delay);
/** 도장처럼 크게 내려찍는다(이름, 숫자, 적의 할 일) */
export const stamp = (el: Element, ms = 200, delay = 0, turn = 0) => run(el, [{ transform: `scale(1.9) rotate(${turn - 8}deg)`, opacity: 0 }, { transform: `rotate(${turn}deg)`, opacity: 1 }], ms, delay, HIT);
/** 눌린 획: 먹이 눌려 퍼졌다 돌아온다 */
export const press = (el: Element) => run(el, [{ transform: 'none' }, { transform: 'scale(.94)', offset: 0.3 }, { transform: 'none' }], 220);
/** 화면이 흔들린다. power 1은 보통 한 대, 2는 큰 것 */
export const shake = (el: Element, power = 1) => {
  const p = (x: number, y: number) => ({ transform: `translate(${x * power}px, ${y * power}px)` });
  return run(el, [p(0, 0), p(-7, 5), p(6, -6), p(-5, -3), p(4, 3), p(-2, 1), p(0, 0)], 150 + 90 * power, 0, 'linear');
};
/** 아래에서 올라온다(바닥의 먹, 얼굴) */
export const rise = (el: Element, ms = 400, delay = 0) => run(el, [{ transform: 'translateY(110%)' }, { transform: 'none' }], ms, delay);
