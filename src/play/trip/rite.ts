import { sound } from '../../sound/engine';
import { ink } from './ink';
import { sealOf } from './kit';
import { shake } from './motion';

export interface RiteOptions {
  /** 장면이 덮는 곳. .soul이나 화면 하나 */
  place: HTMLElement;
  /** 봉인이 눌릴 때 흔들리는 인물 */
  body: Element;
  was: string;
  now: string;
  alive(): boolean;
  /** 봉인 아래에 남는 글(HTML). 있으면 누르거나 조금 지나야 걷힌다 */
  note?: string;
}
/** 글을 읽을 시간 */
const NOTE_MS = 3400;

/** 등급을 올리는 1.2초: 옛 봉인에 금이 가고 깨져 흩어지면 새 봉인이 눌린다. 모양은 rite.css */
export async function gradeRite({ place, body, was, now, alive, note }: RiteOptions) {
  const el = document.createElement('div');
  el.className = 'rite';
  const $ = (q: string) => el.querySelector<HTMLElement>(q)!;
  const cuts = ['0 0, 58% 0, 44% 46%, 0 38%', '58% 0, 100% 0, 100% 42%, 44% 46%', '0 38%, 44% 46%, 30% 100%, 0 100%', '44% 46%, 72% 100%, 30% 100%', '44% 46%, 100% 42%, 100% 100%, 72% 100%'];
  el.innerHTML = `<i class="dim"></i><div class="spot">${ink('splat', 1, '--c:var(--clot)', 'burst')}<div class="old">${cuts.map((p) => `<span style="clip-path:polygon(${p})">${sealOf(was, 'big')}</span>`).join('')}</div><div class="new">${sealOf(now, 'big')}</div></div>${note ? `<div class="note" role="status">${note}</div>` : ''}`;
  place.append(el);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const act = (q: Element, frames: Keyframe[], from: number, to: number, easing = 'linear') => q.animate(calm ? frames.map(({ opacity = 1, offset }) => ({ opacity, offset })) : frames, { delay: from, duration: to - from, easing, fill: 'both' });
  act($('.dim'), [{ opacity: 0 }, { opacity: 1 }], 0, 160);
  act($('.old'), [{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 0, 180, 'cubic-bezier(.2,.8,.3,1)');
  const fly = [[-70, -50, -34], [66, -62, 28], [-58, 74, -22], [6, 96, 14], [78, 50, 40]];
  el.querySelectorAll('.old > span').forEach((s, n) => {
    const [x, y, r] = fly[n];
    act(s, [{ transform: 'none', opacity: 1 }, { transform: `translate(${x * 0.05}%, ${y * 0.05}%)`, opacity: 1, offset: 0.35 }, { transform: `translate(${x * 1.5}%, ${y * 1.7}%) rotate(${r * 2}deg)`, opacity: 0 }], 260, 700, 'cubic-bezier(.4,0,.8,.6)');
  });
  act($('.new'), [{ transform: 'scale(2.6) rotate(-9deg)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], 640, 840, 'cubic-bezier(.5,0,.9,.5)');
  act($('.burst'), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 800, 940, 'cubic-bezier(.1,.9,.2,1)');
  if (note) act($('.note'), [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 940, 1140, 'ease-out');
  sound.play('strike_stone');
  window.setTimeout(() => alive() && sound.play('trip_crack'), 300);
  window.setTimeout(() => {
    if (!alive() || !place.isConnected) return;
    sound.play('forge_success');
    if (!calm) shake(body as HTMLElement, 1.4);
  }, 800);
  if (note)
    await new Promise<void>((done) => {
      const end = () => done();
      window.setTimeout(() => el.addEventListener('click', end, { once: true }), 1000);
      window.setTimeout(end, NOTE_MS);
    });
  await act(el, [{ opacity: 1 }, { opacity: 0 }], note ? 0 : 1040, note ? 160 : 1200).finished.catch(() => undefined);
  el.remove();
}
