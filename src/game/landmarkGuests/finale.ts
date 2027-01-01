import type { PerspectiveCamera } from 'three';
import { assetUrl } from '../../assetUrl';
import type { Act } from '../../net/landmarkEvents';
import { HandShow } from '../landmarkEvents/coach';
import { element } from '../../ui/dom';
import { Modal } from '../../ui/modal';
import { closeOnBack, lookAround } from '../../view3d/look';
import { VIEW3D_ON } from '../../view3d/on';
import type { Guide } from '../../view3d/scenes';
import './finale.css';

/** 손짓을 기다리는 말이 뜬 뒤 이만큼(ms) 가만히 있으면 장면이 스스로 한다 */
const IDLE_MS = 7000;
/** 스스로 하는 손짓이 이만큼(ms) 걸려도 되지 않으면 말을 넘긴다. 이 장면에서 막히지 않게 */
const SELF_MS = 4500;

export function finale(act: Act, site: string, cover: (on: boolean) => void, done: () => void) {
  const { scene, lines, journey } = act.view!;
  const pic = (pose: string) => assetUrl('view3d/trip/' + pose + '-' + act.id + '.webp');
  const back = new Image(), smile = new Image();
  back.src = pic('back');
  smile.src = pic('smile');
  let modal: Modal, line: HTMLElement, step = 0, turned = false, timer = 0, unhelp: (() => void) | undefined;
  const closed = () => { clearTimeout(timer); unhelp?.(); back.remove(); line?.remove(); };
  const advance = () => {
    if (!modal.isOpen || (!turned && step === lines.length - 1)) return;
    if (step >= lines.length) {
      modal.close();
      done();
      return;
    }
    line.textContent = lines[step++];
    if (journey) {
      line.classList.toggle('waiting', !turned && step === lines.length - 1);
      return;
    }
    line.style.fontSize = Math.min(18, (innerWidth - 24) / Math.max(1, line.textContent.length)) + 'px';
    timer = window.setTimeout(advance, Math.max(2050, line.textContent.length * 105));
  };
  const show = (host: HTMLElement) => {
    back.style.cssText = 'position:absolute;bottom:6%;left:6%;height:min(46vh,52vw);max-width:40%;object-fit:contain;object-position:bottom;pointer-events:none';
    host.append(back);
    if (journey) {
      line = element('guest-line guest-read', host, 'button');
      line.onclick = advance;
      advance();
      return;
    }
    line = element('guest-line', host);
    line.style.cssText = 'position:absolute;bottom:6%;left:0;right:0;text-align:center;padding:10px 6px;background:#101926d9;color:#fff6db;font:var(--t-body);pointer-events:none';
    advance();
  };
  /** 손을 댈 자리의 빛 고리와 큰 단추. 손짓이 되면 치운다 */
  const help = (host: HTMLElement, guide: Guide | undefined, camera: PerspectiveCamera) => {
    const canvas = host.querySelector('canvas')!;
    const ring = element('finale-ring', host);
    const hand = journey ? new HandShow(ring) : undefined;
    const how = element('act-how', host);
    element('act-how-text', how).textContent = guide?.how ?? '';
    const button = element('finale-act', host, 'button') as HTMLButtonElement;
    const fingers = new Set<number>(), events = new AbortController(), { signal } = events;
    let idle = 0, self = -1, last = performance.now(), frame = 0, placed = '';
    ring.hidden = button.hidden = how.hidden = true;
    button.textContent = guide?.verb ?? '';
    const act = () => {
      if (self >= 0) return;
      self = 0;
      canvas.style.pointerEvents = 'none';
      button.hidden = ring.hidden = how.hidden = true;
      guide?.act();
    };
    button.onclick = act;
    if (journey) {
      ring.style.pointerEvents = 'auto';
      ring.onclick = act;
      hand?.play({ kind: 'tap', at: [0, 0] });
    }
    canvas.addEventListener('pointerdown', e => { fingers.add(e.pointerId); idle = 0; }, { signal });
    window.addEventListener('resize', () => { placed = ''; }, { signal });
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => fingers.delete(e.pointerId), { signal, capture: true });
    unhelp = () => {
      unhelp = undefined;
      cancelAnimationFrame(frame);
      events.abort();
      hand?.hide();
      ring.remove();
      button.remove();
      how.remove();
      canvas.style.pointerEvents = '';
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(100, now - last), waiting = step === lines.length - 1;
      last = now;
      if (self >= 0) {
        if ((self += dt) > SELF_MS) acted();
        return;
      }
      // 누르거나 돌리는 동안은 기다린다
      idle = waiting && !fingers.size ? idle + dt : 0;
      if (idle > IDLE_MS) return guide ? act() : acted();
      if (!guide) return;
      if (waiting && button.hidden) {
        button.style.bottom = 'calc(6% + ' + (line.offsetHeight + 10) + 'px)';
        button.hidden = how.hidden = false;
      }
      if (guide.press) {
        ring.hidden = !waiting;
        if (!waiting || placed) return;
        const { left, top, width, height } = button.getBoundingClientRect();
        ring.classList.add('on-button');
        button.classList.add('pointed');
        ring.style.translate = placed = Math.round(left + width - 6) + 'px ' + Math.round(top + height * .45) + 'px';
        return;
      }
      const spot = waiting ? guide.spot() : null, seen = spot && point.copy(spot).project(camera);
      ring.hidden = !seen || seen.z > 1;
      if (!seen) return;
      const next = Math.round((seen.x + 1) * innerWidth / 2) + 'px ' + Math.round((1 - seen.y) * innerHeight / 2) + 'px';
      if (next !== placed) ring.style.translate = placed = next;
    };
    const point = camera.position.clone();
    frame = requestAnimationFrame(tick);
  };
  const acted = () => {
    if (turned || !line) return;
    turned = true;
    unhelp?.();
    back.src = smile.src;
    if (step === lines.length - 1) {
      clearTimeout(timer);
      if (journey) advance();
      else timer = window.setTimeout(advance, 460);
    }
  };
  const flat = () => {
    modal = new Modal(document.getElementById('hud')!, 'lm-stage', '', 'paper');
    const view = element('lm-view', modal.box);
    view.style.backgroundImage = 'url(' + import.meta.env.BASE_URL + 'landmark-events/' + site + '.webp)';
    const x = element('lm-close', modal.box, 'button');
    x.textContent = '×';
    x.setAttribute('aria-label', '닫기');
    x.onclick = () => modal.close();
    const unhook = closeOnBack(() => modal.close());
    modal.whenClosed(() => { unhook(); closed(); });
    turned = true;
    show(modal.box);
  };
  if (VIEW3D_ON) modal = lookAround(scene, { cover, closed, flat, acted, seen: (world, camera) => {
    const host = document.querySelector<HTMLElement>('.view3d')!;
    show(host);
    help(host, world.guide, camera);
  } });
  else flat();
  return { close: () => modal.close() };
}
