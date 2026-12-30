import './play.css';
import { element } from '../ui/dom';
import type { PlayContext, PlayWindow } from '../game/plays';
import { TRACK } from '../art/schoolLook';
import { outlet, tone } from './synth';

/**
 * 운동장 한 바퀴(2026-12-25): 출발선에서 F를 하면 셋을 센 뒤 시간이 가고, 트랙을 한 바퀴 돌아 출발선을 다시 지나면 멈춘다.
 * 창이 아니라 화면 위쪽의 작은 시계다(걸어야 하므로 게임 조작을 막지 않는다). 트랙을 가로지르지 못하게 지나야 할 자리 넷을 차례로 본다.
 * 어느 쪽으로 돌아도 된다. 내 가장 빠른 기록은 이 기기에만 남는다(localStorage). 끝까지 돌면 도장이다.
 * 트랙의 자리는 바닥 그림과 같은 값이다(art/schoolLook.ts TRACK). 출발선은 남쪽 곧은 줄의 가운데다.
 */
/** 트랙이 커져(2026-12-30) 새 이름으로 적는다. 작은 트랙의 기록(track-best)은 지우지 않고 둔다. */
const BEST_KEY = 'track-best-2';
type Box = readonly [x0: number, y0: number, x1: number, y1: number];
/** 지나야 할 자리 넷(칸 사각형): 동쪽 굽이 끝, 북쪽 곧은 줄의 동쪽과 서쪽, 서쪽 굽이 끝 */
const [AX, AY] = TRACK.a;
const [BX] = TRACK.b;
const { inner, outer } = TRACK;
const GATES: readonly Box[] = [
  [BX + inner - 1, AY - 3, BX + outer + 1, AY + 3],
  [BX - 3, AY - outer - 1, BX, AY - inner + 1],
  [AX, AY - outer - 1, AX + 3, AY - inner + 1],
  [AX - outer - 1, AY - 3, AX - inner + 1, AY + 3],
];
/** 출발선이자 결승선: 남쪽 곧은 줄의 가운데 */
const LINE: Box = [(AX + BX) / 2 - 1.5, AY + inner - 0.6, (AX + BX) / 2 + 1.5, AY + outer];
const COUNT_MS = 1000;
/** 이만큼 지나도 못 돌면 그만둔다(ms) */
const GIVE_UP_MS = 5 * 60_000;
const SHOW_MS = 4500;

const inBox = (t: { x: number; y: number }, [x0, y0, x1, y1]: Box) => t.x >= x0 && t.x <= x1 && t.y >= y0 && t.y <= y1;

export function clockText(ms: number, fine = false) {
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60_000);
  const s = Math.floor(total / 1000) % 60;
  const rest = fine ? `.${String(Math.floor(total / 10) % 100).padStart(2, '0')}` : `.${Math.floor(total / 100) % 10}`;
  return `${m}:${String(s).padStart(2, '0')}${rest}`;
}

function readBest(): number | null {
  try {
    const v = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function beep(note: number, long = false) {
  const out = outlet();
  if (out) tone(out.ctx, out.tone, { type: 'square', note, at: out.ctx.currentTime, dur: long ? 0.35 : 0.1, gain: 0.14, release: 0.08, lowpass: 2600 });
}

export function openTrack(ctx: PlayContext): PlayWindow {
  // 탈것을 타고는 시작하지 않는다.
  if (ctx.host.riding()) return { close: () => undefined, isOpen: false };
  const hud = element('track-hud', ctx.root);
  const big = element('track-time', hud);
  const small = element('track-best', hud);
  const dots = element('track-dots', hud);
  const dotEls = GATES.map(() => element('track-dot', dots));
  let open = true;
  const openedAt = performance.now();
  let startAt: number | null = null;
  let shown = '';
  let counted = -1;
  /** 도는 쪽(1이면 GATES 차례, -1이면 거꾸로)과 지난 자리 수 */
  let way = 0;
  let passed = 0;
  let leftLine = false;
  let endTimer = 0;
  let finished = false;
  const best = readBest();
  small.textContent = best ? clockText(best, true) : '';

  const close = () => {
    if (!open) return;
    open = false;
    window.clearTimeout(endTimer);
    hud.remove();
  };
  const write = (text: string) => {
    if (text === shown) return;
    shown = text;
    big.textContent = text;
  };
  const finish = (ms: number) => {
    finished = true;
    write(clockText(ms, true));
    hud.classList.add('done');
    beep(88, true);
    const old = readBest();
    if (!old || ms < old) {
      try {
        localStorage.setItem(BEST_KEY, String(Math.round(ms)));
      } catch {
        // 저장소를 못 쓰면 이번만 보인다.
      }
      small.textContent = clockText(ms, true);
      hud.classList.add('record');
    }
    ctx.done();
    endTimer = window.setTimeout(close, SHOW_MS);
  };

  return {
    close,
    get isOpen() {
      return open;
    },
    tick(tile) {
      if (!open || finished) return;
      const now = performance.now();
      if (startAt === null) {
        // 세는 동안 출발선을 떠나면 그만둔다.
        if (!inBox(tile, LINE)) return close();
        const left = 3 - Math.floor((now - openedAt) / COUNT_MS);
        if (left > 0) {
          if (left !== counted) {
            counted = left;
            write(`${left}`);
            hud.classList.remove('pop');
            void hud.offsetWidth;
            hud.classList.add('pop');
            beep(76);
          }
          return;
        }
        startAt = openedAt + 3 * COUNT_MS;
        hud.classList.add('go');
        beep(88, true);
      }
      const ms = now - startAt;
      if (ms > GIVE_UP_MS) return close();
      write(clockText(ms));
      if (!inBox(tile, LINE)) leftLine = true;
      if (passed < GATES.length) {
        if (!way) {
          if (inBox(tile, GATES[0])) way = 1;
          else if (inBox(tile, GATES[GATES.length - 1])) way = -1;
          if (!way) return;
        }
        const gate = GATES[way > 0 ? passed : GATES.length - 1 - passed];
        if (inBox(tile, gate)) {
          dotEls[passed].classList.add('on');
          passed++;
          beep(81);
        }
        return;
      }
      if (leftLine && inBox(tile, LINE)) finish(ms);
    },
  };
}
