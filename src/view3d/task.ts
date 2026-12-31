import type { PerspectiveCamera } from 'three';
import { Coach, HandShow } from '../game/landmarkEvents/coach';
import { element } from '../ui/dom';
import type { Task } from './scenes';
import './task.css';

/** 아무것도 하지 않고 이만큼(ms) 두면 장면이 스스로 한다 */
const IDLE_MS = 10000;
/** 하기 시작했는데 이만큼(ms) 나아가지 않으면 다 한 것으로 친다. 아무도 막히지 않게 */
const STUCK_MS = 9000;
/** 끝난 모습을 볼 틈(ms) */
const LOOK_MS = 2500;
/** 손 그림은 짚을 자리가 이만큼(px) 넘게 움직였을 때만 옮긴다 */
const SWAY = 18;

/** 뒷산의 전경에서 손으로 할 일 하나를 알려 준다: 위의 한 줄, 손을 댈 자리의 고리와 시범 손, 대신 해 주는 큰 단추. 다 하고 볼 틈이 지나면 after를 부른다 */
export function showTask(layer: HTMLElement, task: Task, camera: PerspectiveCamera, after: () => void) {
  const canvas = layer.querySelector('canvas')!, { steps = 0, kind, r = 0.07 } = task;
  const guide = element('task', layer);
  const ring = element('task-ring', guide), hand = new HandShow(guide);
  const coach = new Coach(guide, task.how, task.verb, steps, act);
  guide.classList.toggle('task-once', kind === 'tap' && !steps);
  ring.hidden = true;
  const fingers = new Set<number>(), events = new AbortController(), { signal } = events;
  canvas.addEventListener('pointerdown', e => { fingers.add(e.pointerId); idle = 0; }, { signal });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => fingers.delete(e.pointerId), { signal, capture: true });
  const point = camera.position.clone();
  let idle = 0, quiet = 0, self = false, value = 0, last = performance.now(), frame = 0, timer = 0, placed = '', at: [number, number] | undefined;
  task.begin?.();

  function act() {
    if (self) return;
    self = true;
    quiet = 0;
    fingers.clear();
    canvas.style.pointerEvents = 'none';
    guide.hidden = true;
    task.act();
  }
  function clear() {
    cancelAnimationFrame(frame);
    events.abort();
    guide.remove();
    canvas.style.pointerEvents = '';
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(100, now - last), far = task.far(), spot = self ? null : task.spot();
    last = now;
    quiet = far === value ? quiet + dt : 0;
    if (far > value) idle = 0;
    value = far;
    if (far >= 1 || (quiet > STUCK_MS && (self || (!spot && !fingers.size)))) {
      clear();
      timer = window.setTimeout(after, LOOK_MS);
      return;
    }
    if (self) return;
    idle = spot && !fingers.size ? idle + dt : 0;
    if (idle > IDLE_MS) return act();
    // 손댄 것에 장면이 답하는 동안에는 안내를 모두 치운다
    guide.hidden = !spot && !fingers.size;
    coach.progress(far);
    coach.tick(now);
    const seen = spot && !fingers.size ? point.copy(spot).project(camera) : null;
    ring.hidden = !seen || seen.z > 1 || Math.abs(seen.x) > 1 || Math.abs(seen.y) > 1;
    if (!seen || ring.hidden) {
      at = undefined;
      return hand.hide();
    }
    const x = Math.round((seen.x + 1) * innerWidth / 2), y = Math.round((1 - seen.y) * innerHeight / 2), next = x + 'px ' + y + 'px';
    if (next !== placed) ring.style.translate = placed = next;
    if (at && Math.hypot(x - at[0], y - at[1]) < SWAY) return;
    at = [x, y];
    const { to } = task;
    hand.play({ kind, at, to: to === 'middle' ? [innerWidth / 2, innerHeight / 2] : to && [Math.max(32, Math.min(innerWidth - 32, x + to[0] * innerHeight)), y + to[1] * innerHeight], r: r * innerHeight });
  }
  frame = requestAnimationFrame(tick);
  return () => { clear(); clearTimeout(timer); };
}
