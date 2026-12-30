import { element } from '../ui/dom';
import { TOUCH } from '../ui/touch';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';
import { pianoBar } from './pianoBar';
import { LESSONS, LETTERS, LOW, NOTES, PianoDesk, WHITES, isBlack, keyPx, touchVelocity, whiteOf } from './pianoDesk';

/**
 * 3D를 열 수 없는 기기의 피아노(2026-12-25, 음악실). 소리와 녹음, 곡은 pianoDesk.ts, 단추는 pianoBar.ts가 맡고 여기는 건반만 그린다.
 */
export function openPiano(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'piano', ctx.spot.name || '피아노');
  const desk = new PianoDesk(ctx.done);
  const tools = element('piano-tools', shell.body);
  const name = element('piano-name', shell.body);
  const bar = pianoBar(desk, tools, shell.body);
  const board = element('piano-board', shell.body);
  const strip = element('piano-keys', board);
  strip.style.width = `calc(var(--key) * ${WHITES})`;
  const keys = NOTES.map((note) => {
    const black = isBlack(note);
    const key = element(`piano-key ${black ? 'black' : 'white'}`, strip);
    key.style.left = `calc(var(--key) * ${whiteOf(note) + (black ? 1 : 0)})`;
    key.style.width = `calc(var(--key) * ${black ? 0.62 : 1})`;
    key.dataset.note = `${note}`;
    return key;
  });
  const labels = TOUCH ? [] : LETTERS.map(([up, sign]) => {
    const el = document.createElement('span');
    el.className = 'piano-label';
    el.textContent = sign;
    return { up, el };
  });

  let size = 0;
  let base = -1;
  const place = () => {
    if (!board.clientWidth) return;
    size = keyPx(board.clientWidth);
    strip.style.setProperty('--key', `${size}px`);
    desk.setSpan(board.clientWidth / size);
    layout();
  };
  const layout = () => {
    strip.style.transform = `translateX(${Math.round((desk.shown / 2 - desk.center) * size)}px)`;
    if (base !== desk.base) {
      base = desk.base;
      for (const { up, el } of labels) keys[base + up - LOW]?.append(el);
    }
    const { playing, lesson } = desk;
    name.textContent = playing?.title ?? (lesson ? LESSONS[lesson.song][0] : '');
  };
  desk.onChange(layout);
  const watch = new ResizeObserver(place);
  watch.observe(board);

  const was: string[] = [];
  let revision = -1;
  let cue: number | null = null;
  let raf = 0;
  const frame = () => {
    raf = requestAnimationFrame(frame);
    bar.refresh();
    const next = desk.nextNote;
    if (revision === desk.revision && cue === next) return;
    revision = desk.revision;
    cue = next;
    keys.forEach((key, i) => {
      const look = desk.mine[i] ? 'mine' : desk.auto[i] ? 'auto' : next === i + LOW ? 'next' : '';
      if (look === (was[i] ?? '')) return;
      if (was[i]) key.classList.remove(was[i]);
      if (look) key.classList.add(look);
      was[i] = look;
    });
  };
  raf = requestAnimationFrame(frame);

  shell.keys((code, down, event) => void desk.key(code, down, event));

  // 손가락과 마우스: 누른 채 옆 건반으로 미끄러지면 그 건반이 울린다.
  const fingers = new Set<number>();
  const hit = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const key = el instanceof Element ? el.closest<HTMLElement>('.piano-key') : null;
    if (!key || !board.contains(key)) return;
    const r = key.getBoundingClientRect();
    desk.press(`p${e.pointerId}`, Number(key.dataset.note), touchVelocity((e.clientY - r.top) / r.height));
  };
  board.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fingers.add(e.pointerId);
    if (e.isTrusted) board.setPointerCapture(e.pointerId);
    hit(e);
  });
  board.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) hit(e);
  });
  const lift = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    desk.release(`p${e.pointerId}`);
  };
  board.addEventListener('pointerup', lift);
  board.addEventListener('pointercancel', lift);
  shell.onClose(() => {
    cancelAnimationFrame(raf);
    watch.disconnect();
    desk.close();
  });
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__piano = desk;
  return shell;
}
