import './coach.css';
import { handUrl } from '../../art/guideArt';
import { element } from '../../ui/dom';

/** 나아간 것이 없으면 단추가 한 번 빛나는 때(ms) */
const STUCK_MS = 8000;

/** 손으로 하는 장면과 장치에 함께 얹는 것: 위의 할 일 한 줄, 얼마나 됐는지, 아래의 큰 단추 */
export class Coach {
  readonly button: HTMLButtonElement;
  private readonly head: HTMLElement;
  private readonly bar: HTMLElement;
  private value = 0;
  private movedAt = performance.now();
  private glowed = false;

  /** steps가 있으면 막대 대신 그 수만큼의 칸 */
  constructor(parent: HTMLElement, how: string, verb: string, private readonly steps: number, help: () => void) {
    this.head = element('act-how', parent);
    element('act-how-text', this.head).textContent = how;
    this.bar = element(steps ? 'act-pips' : 'act-bar', this.head);
    for (let i = 0; i < (steps || 1); i++) element('', this.bar, 'i');
    this.button = element('act-do', parent, 'button') as HTMLButtonElement;
    this.button.type = 'button';
    this.button.textContent = verb;
    this.button.onclick = () => {
      if (this.button.disabled) return;
      this.button.disabled = true;
      help();
    };
  }

  /** 0에서 1까지. 바뀔 때만 고친다 */
  progress(value: number) {
    if (value === this.value) return;
    if (value > this.value) {
      this.movedAt = performance.now();
      this.glowed = false;
      this.button.classList.remove('glow');
    }
    this.value = value;
    const { children } = this.bar;
    if (this.steps) [...children].forEach((pip, i) => pip.classList.toggle('on', i < Math.round(value * this.steps)));
    else (children[0] as HTMLElement).style.transform = `scaleX(${value})`;
  }

  tick(now: number) {
    if (this.glowed || this.button.hidden || this.button.disabled || now - this.movedAt < STUCK_MS) return;
    this.glowed = true;
    this.button.classList.add('glow');
  }

  done() {
    this.head.classList.add('done');
    this.button.hidden = true;
  }
}

/** 끝난 그림이 바로 닫히지 않게, 마지막 손짓에 이어진 누름을 흘려보내는 시간(ms) */
const END_MS = 900;
/** 끝난 그림 아래의 큰 단추. 이야기가 이어지면 다음, 아니면 돌아가기 */
export function endButton(parent: HTMLElement, on: boolean, close: () => void) {
  const button = element('act-do act-end', parent, 'button') as HTMLButtonElement;
  button.type = 'button';
  button.textContent = on ? '다음' : '돌아가기';
  button.disabled = true;
  button.onclick = e => {
    e.stopPropagation();
    close();
  };
  window.setTimeout(() => { button.disabled = false; }, END_MS);
}

type Point = readonly [number, number];
export interface Show {
  kind: 'rub' | 'drag' | 'turn' | 'tap' | 'hold';
  /** 손이 닿는 자리와, 끌어다 놓는 자리(화면 px) */
  at: Point;
  to?: Point;
  /** 문지르거나 돌리는 넓이(px) */
  r?: number;
}

/** 시범을 보이는 손. 자리가 바뀔 때만 움직임을 새로 만들고, 되풀이는 브라우저가 맡는다 */
export class HandShow {
  private readonly hand: HTMLElement;
  private motion?: Animation;
  private known = '';

  constructor(parent: HTMLElement) {
    this.hand = element('act-hand', parent);
    this.hand.style.backgroundImage = `url(${handUrl()})`;
    this.hand.hidden = true;
  }

  play({ kind, at, to = at, r = 0 }: Show) {
    const key = [kind, ...at, ...to, r].map((v) => (typeof v === 'number' ? Math.round(v) : v)).join();
    if (key === this.known) return;
    this.known = key;
    this.motion?.cancel();
    this.hand.hidden = false;
    const put = (x: number, y: number, scale = 1) => `translate(${Math.round(at[0] + x)}px, ${Math.round(at[1] + y)}px) scale(${scale})`;
    const [dx, dy] = [to[0] - at[0], to[1] - at[1]];
    const up = 1.18;
    const frames: Keyframe[] =
      kind === 'rub'
        ? [[-1, -0.5], [1, -0.3], [-1, 0], [1, 0.25], [-1, 0.5], [1, 0.3], [-1, -0.5]].map(([x, y]) => ({ transform: put(x * r, y * r) }))
        : kind === 'turn'
          ? Array.from({ length: 17 }, (_, i) => ({ transform: put(Math.cos((i * Math.PI) / 8) * r, Math.sin((i * Math.PI) / 8) * r) }))
          : kind === 'tap'
            ? [{ transform: put(8, 12, up) }, { transform: put(0, 0), offset: 0.3 }, { transform: put(0, 0), offset: 0.42 }, { transform: put(8, 12, up) }]
            : kind === 'hold'
              ? [{ transform: put(8, 12, up) }, { transform: put(0, 0), offset: 0.12 }, { transform: put(0, 0), offset: 0.9 }, { transform: put(8, 12, up) }]
              : [
                  { transform: put(6, 10, up), opacity: 0 },
                  { transform: put(0, 0), opacity: 1, offset: 0.14 },
                  // 어디를 잡는지 보이게 잡은 채 잠깐 머문다
                  { transform: put(0, 0), opacity: 1, offset: 0.36 },
                  { transform: put(dx, dy), opacity: 1, offset: 0.82 },
                  { transform: put(dx, dy, up), opacity: 0 },
                ];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.hand.style.transform = put(0, 0);
      return;
    }
    this.motion = this.hand.animate(frames, { duration: { rub: 2100, turn: 1700, tap: 1000, hold: 2600, drag: 2200 }[kind], iterations: Infinity, easing: kind === 'rub' || kind === 'turn' ? 'linear' : 'ease-in-out' });
  }

  hide() {
    if (!this.known) return;
    this.known = '';
    this.motion?.cancel();
    this.hand.hidden = true;
  }
}
