import './veil.css';
import { inkVars } from './ink';

/**
 * 먹 장막(2026-12-27): 맵과 전투 사이를 붓 네 획이 덮고 걷는다. 화면을 읽거나 새로 그리지 않고 네 조각을 옮기기만 한다.
 * down은 다 덮였을 때 끝난다. lift를 부를 때까지 덮인 채 기다리고, 걷히면 스스로 치운다.
 */
const STROKE_MS = 210;
const GAP_MS = 40;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export interface Veil {
  readonly down: Promise<void>;
  /** 걷는다. most: 뒤의 화면이 고르게 나오기를 기다리는 가장 긴 시간 */
  lift(most?: number): Promise<void>;
}

/** 덮인 채 뒤의 화면을 먼저 그려 둔다: 장면이 세 번 이어서 고르게 나올 때까지, 길어도 SETTLE_MS */
const STEADY_MS = 40;
const SETTLE_MS = 350;
function steady(most: number) {
  return new Promise<void>((done) => {
    const start = performance.now();
    let last = start;
    let even = 0;
    const frame = () => {
      const now = performance.now();
      even = now - last <= STEADY_MS ? even + 1 : 0;
      last = now;
      if (even >= 3 || now - start > most) done();
      else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

export function dropVeil(parent: HTMLElement): Veil {
  const box = document.createElement('div');
  box.className = 'ink-veil';
  box.setAttribute('aria-hidden', 'true');
  inkVars(box);
  box.innerHTML = '<b></b><i></i><i></i><i></i><i></i>';
  parent.append(box);
  const strokes = [...box.querySelectorAll('i')];
  const solid = box.querySelector('b')!;
  /** 위에서부터 번갈아 왼쪽과 오른쪽에서 들어오고, 들어온 쪽의 맞은편으로 나간다 */
  const slide = (out: boolean) =>
    Promise.all(
      strokes.map((s, n) => {
        const side = n % 2 ? 1 : -1;
        const away = { transform: `translateX(${(out ? -side : side) * 104}%) rotate(${side * 1.2}deg)`, opacity: calm.matches ? 0 : 1 };
        const over = { transform: `rotate(${side * -0.6}deg)`, opacity: 1 };
        const still = ({ opacity }: { opacity: number }) => ({ opacity });
        const frames = out ? [over, away] : [away, over];
        return s.animate(calm.matches ? frames.map(still) : frames, { duration: STROKE_MS, delay: n * GAP_MS, easing: out ? 'cubic-bezier(.5,0,.8,.4)' : 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }).finished.catch(() => undefined);
      }),
    );
  const down = slide(false).then(() => {
    // 획 사이의 성긴 틈까지 막는다.
    solid.style.opacity = '1';
  });
  let lifting: Promise<void> | null = null;
  return {
    down,
    lift: (most = SETTLE_MS) =>
      (lifting ??= down.then(async () => {
        await steady(most);
        box.classList.add('up');
        solid.style.opacity = '0';
        await slide(true);
        box.remove();
      })),
  };
}
