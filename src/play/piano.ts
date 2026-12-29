import { element } from '../ui/dom';
import { TOUCH } from '../ui/touch';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';
import { midiHz, outlet } from './synth';

/**
 * 피아노(2026-12-25, 음악실): 도(C4)부터 한 옥타브 반 위 솔(G5)까지 스무 건반. 자판, 마우스, 여러 손가락으로 친다.
 * 누르는 동안 소리가 이어지고(차츰 작아짐) 떼면 사라진다. 소리는 브라우저에서 만들어 낸다. 열 음 넘게 치면 도장이다.
 */
const LOW = 60;
const HIGH = 79;
const BLACK = new Set([1, 3, 6, 8, 10]);
/** 자판: 가운데 줄이 흰 건반, 윗줄이 검은 건반 */
export const KEY_OF: Record<string, number> = {
  KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66, KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70, KeyJ: 71,
  KeyK: 72, KeyO: 73, KeyL: 74, KeyP: 75, Semicolon: 76, Quote: 77, BracketRight: 78,
};
const LABEL: Record<string, string> = { Semicolon: ';', Quote: "'", BracketRight: ']' };
/** 도장이 찍히는 음 수 */
export const ENOUGH = 11;

interface Voice {
  stop(): void;
}

export function strike(note: number): Voice | null {
  const out = outlet();
  if (!out) return null;
  const { ctx } = out;
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  const level = 0.3 - (note - LOW) * 0.004;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(level, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(level * 0.45, now + 0.35);
  gain.gain.exponentialRampToValueAtTime(level * 0.12, now + 2.6);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(5200, now);
  filter.frequency.exponentialRampToValueAtTime(1500, now + 0.6);
  filter.connect(gain).connect(out.tone);
  const parts: OscillatorNode[] = [];
  for (const [type, ratio, cents, mix] of [['triangle', 1, -4, 1], ['triangle', 1, 5, 0.8], ['sine', 2, 0, 0.3], ['sine', 3, 0, 0.1]] as const) {
    const osc = ctx.createOscillator();
    const part = ctx.createGain();
    osc.type = type;
    osc.frequency.value = midiHz(note) * ratio;
    osc.detune.value = cents;
    part.gain.value = mix;
    osc.connect(part).connect(filter);
    osc.start(now);
    parts.push(osc);
  }
  return {
    stop() {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, 0.07);
      for (const osc of parts) osc.stop(t + 0.5);
    },
  };
}

export function openPiano(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'piano', ctx.spot.name);
  const lid = element('piano-lid', shell.body);
  const count = element('piano-count', lid);
  const board = element('piano-board', shell.body);
  const keys = new Map<number, HTMLElement>();
  const names = new Map<number, string>();
  for (const [code, note] of Object.entries(KEY_OF)) names.set(note, LABEL[code] ?? code.replace('Key', ''));
  const whites = [];
  for (let note = LOW; note <= HIGH; note++) if (!BLACK.has(note % 12)) whites.push(note);
  whites.forEach((note, i) => {
    const key = element('piano-key white', board);
    key.style.left = `${(i / whites.length) * 100}%`;
    key.style.width = `${100 / whites.length}%`;
    key.dataset.note = `${note}`;
    if (!TOUCH && names.has(note)) element('piano-label', key).textContent = names.get(note)!;
    keys.set(note, key);
    if (note + 1 <= HIGH && BLACK.has((note + 1) % 12)) {
      const black = element('piano-key black', board);
      black.style.left = `${((i + 1) / whites.length) * 100}%`;
      black.style.width = `${(100 / whites.length) * 0.62}%`;
      black.dataset.note = `${note + 1}`;
      if (!TOUCH && names.has(note + 1)) element('piano-label', black).textContent = names.get(note + 1)!;
      keys.set(note + 1, black);
    }
  });

  /** 건반마다 누르고 있는 것들(자판 키, 손가락). 하나라도 있으면 울린다. */
  const holders = new Map<number, Set<string>>();
  const voices = new Map<number, Voice | null>();
  let played = 0;
  let stamped = false;
  const down = (note: number, who: string) => {
    if (note < LOW || note > HIGH) return;
    let set = holders.get(note);
    if (!set) holders.set(note, (set = new Set()));
    if (set.has(who)) return;
    set.add(who);
    if (set.size > 1) return;
    voices.get(note)?.stop();
    voices.set(note, strike(note));
    keys.get(note)?.classList.add('down');
    played++;
    count.textContent = `♪ ${played}`;
    if (played >= ENOUGH && !stamped) {
      stamped = true;
      ctx.done();
    }
  };
  const up = (note: number, who: string) => {
    const set = holders.get(note);
    if (!set?.delete(who) || set.size) return;
    voices.get(note)?.stop();
    voices.delete(note);
    keys.get(note)?.classList.remove('down');
  };

  shell.keys((code, isDown) => {
    const note = KEY_OF[code];
    if (note === undefined) return;
    if (isDown) down(note, `k${code}`);
    else up(note, `k${code}`);
  });

  // 손가락과 마우스: 누른 채 옆 건반으로 미끄러지면 그 건반이 울린다.
  const fingers = new Map<number, number>();
  const noteAt = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const key = el instanceof Element ? el.closest<HTMLElement>('.piano-key') : null;
    return key && board.contains(key) ? Number(key.dataset.note) : null;
  };
  const move = (e: PointerEvent) => {
    if (!fingers.has(e.pointerId)) return;
    const note = noteAt(e);
    const old = fingers.get(e.pointerId)!;
    if (note === old || note === null) return;
    up(old, `p${e.pointerId}`);
    fingers.set(e.pointerId, note);
    down(note, `p${e.pointerId}`);
  };
  const lift = (e: PointerEvent) => {
    const old = fingers.get(e.pointerId);
    if (old === undefined) return;
    fingers.delete(e.pointerId);
    up(old, `p${e.pointerId}`);
  };
  board.addEventListener('pointerdown', (e) => {
    const note = noteAt(e);
    if (note === null) return;
    e.preventDefault();
    fingers.set(e.pointerId, note);
    down(note, `p${e.pointerId}`);
  });
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', lift);
  window.addEventListener('pointercancel', lift);
  const hush = () => {
    for (const [note, set] of holders) {
      set.clear();
      voices.get(note)?.stop();
      keys.get(note)?.classList.remove('down');
    }
    voices.clear();
    fingers.clear();
  };
  window.addEventListener('blur', hush);
  shell.onClose(() => {
    hush();
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', lift);
    window.removeEventListener('pointercancel', lift);
    window.removeEventListener('blur', hush);
  });
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__piano = { down, up, state: () => ({ played, stamped, sounding: voices.size }) };
  return shell;
}
