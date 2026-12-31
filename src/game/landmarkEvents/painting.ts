import './painting.css';
import { endButton } from './coach';
import { reveal, type Reveal } from './reveal';
import type { Hand, Point } from '../../net/landmarkEvents';
import { element } from '../../ui/dom';
import { Modal } from '../../ui/modal';
import { closeOnBack } from '../../view3d/look';

type Motion = 'light' | 'glint' | 'drop' | 'shimmer' | 'flicker' | 'blink' | 'sweep' | 'aurora' | 'haze'
  | 'current' | 'dust' | 'rain' | 'snow' | 'breeze' | 'blades' | 'swim' | 'leap' | 'tumble';
export type Painting =
  | { do: Hand['do']; how: string; at: Point[]; direction?: Reveal; textTop?: boolean }
  | { watch: [Motion, number, number][]; focus?: Point; grow?: Point[] };

function picture(name: string) {
  const image = new Image();
  image.src = import.meta.env.BASE_URL + 'landmark-events/scenes/' + name + '.webp';
  return image;
}

/** 끌어서 둘러볼 때만 화면마다 한 번씩 그림을 옮긴다. */
function watch(box: HTMLElement, art: HTMLImageElement, clear: HTMLImageElement | undefined, moving: HTMLImageElement | undefined,
  scene: Extract<Painting, { watch: unknown }>, signal: AbortSignal, done: () => void) {
  const field = element('lm-pan', box);
  field.append(clear ?? art);
  for (const [kind, x, y] of scene.watch) {
    const part = element('lm-' + kind, field);
    if (moving && isCutout(kind)) {
      part.append(moving);
    } else if (kind === 'drop') {
      // 원화 속 물방울과 그 옆의 빈 배경을 같은 그림에서 잘라 쓴다.
      part.style.setProperty('--art', 'url(' + art.src + ')');
      part.style.backgroundPosition = (x-.058)/.96*100 + '% ' + (y-.04)/.92*100 + '%';
      part.style.setProperty('--at', (x-.02)/.96*100 + '% ' + (y-.04)/.92*100 + '%');
    }
    part.style.left = x * 100 + '%';
    part.style.top = y * 100 + '%';
  }
  const [u,v] = scene.focus ?? [.5,.5];
  let x = 0, y = 0, dx = 0, dy = 0, minX = 0, minY = 0, frame = 0;
  const move = () => {
    frame = 0;
    x = Math.max(minX, Math.min(0, x));
    y = Math.max(minY, Math.min(0, y));
    field.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  };
  const layout = () => {
    const w = box.clientWidth, h = box.clientHeight;
    const height = Math.max(w/1.6,h)*1.06;
    field.style.width = height*1.6 + 'px';
    field.style.height = height + 'px';
    minX = w - height*1.6;
    minY = h - height;
    x = w/2 - height*1.6*u;
    y = h/2 - height*v;
    move();
  };
  layout();
  if (clear && scene.grow) {
    const layers = scene.grow.map((origin, i) => {
      const layer = reveal(field, art.src, 'out');
      clear.after(layer.mask);
      layer.grow(origin, 320 + i*520, 3500);
      return layer.mask;
    });
    const grown = window.setTimeout(() => {
      clear.replaceWith(art);
      layers.forEach(layer => layer.remove());
    }, 4440);
    signal.addEventListener('abort', () => clearTimeout(grown), { once:true });
  }
  window.addEventListener('resize',layout,{ signal });
  field.onpointerdown = e => {
    if (!e.isPrimary) return;
    field.setPointerCapture(e.pointerId);
    dx = e.clientX-x;
    dy = e.clientY-y;
  };
  field.onpointermove = e => {
    if (!field.hasPointerCapture(e.pointerId)) return;
    x = e.clientX-dx;
    y = e.clientY-dy;
    if (!frame) frame = requestAnimationFrame(move);
  };
  const timer = window.setTimeout(done, 4600);
  signal.addEventListener('abort', () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
  }, { once:true });
}

const isCutout = (kind: Motion) => kind === 'swim' || kind === 'leap' || kind === 'tumble';

export function openPainting(site: string, event: number, scene: Painting, verb: string, sky: string,
  finish: (box: HTMLElement, signal: AbortSignal, auto: boolean) => void, failed: () => void, title: string) {
  const modal = new Modal(document.getElementById('hud')!, 'lm-stage lm-painting', '', 'paper');
  const { box } = modal;
  const cover = element('lm-view lm-loading', box);
  cover.style.backgroundImage = 'url(' + sky + ')';
  const close = element('lm-close', box, 'button');
  close.textContent = '×';
  close.setAttribute('aria-label', '닫기');
  close.onclick = () => modal.close();
  const unhook = closeOnBack(() => modal.close());
  const life = new AbortController();
  modal.whenClosed(() => {
    life.abort();
    unhook();
  });
  const done = (auto = false) => {
    box.classList.add('lm-ended');
    if ('do' in scene && scene.textTop) box.classList.add('lm-text-top');
    finish(box, life.signal, auto);
    endButton(box, false, () => modal.close());
    // 끝낸 손짓에서 이어지는 click은 흘려보낸다. 글이 뜬 뒤에도 끌어서 볼 수 있다.
    let start: PointerEvent | undefined;
    // 차례로 누르기의 마지막 pointerdown은 손짓을 마친 뒤에 상자로 올라온다.
    // 캡처 단계에서 받아야 이 누름이 아닌 다음 누름부터 닫을 수 있다.
    box.addEventListener('pointerdown', e => { start = e; }, { capture:true, signal:life.signal });
    box.onclick = e => {
      if (e.detail === 0 || (start && Math.hypot(e.clientX-start.clientX, e.clientY-start.clientY) < 8)) modal.close();
      start = undefined;
    };
  };
  const name = site + '-' + event;
  const front = picture(name);
  const load = async () => {
    if ('watch' in scene) {
      element('act-how-text', element('act-how', box)).textContent = title;
      const clear = scene.grow && !matchMedia('(prefers-reduced-motion: reduce)').matches ? picture(name + 'a') : undefined;
      const moving = scene.watch.some(([kind]) => isCutout(kind)) ? picture(name + 'p') : undefined;
      await Promise.all([front.decode(), clear?.decode(), moving?.decode()]);
      if (!modal.isOpen) return;
      watch(box, front, clear, moving, scene, life.signal, done);
    } else {
      const back = picture(name + 'b');
      const [{ handle }] = await Promise.all([import('../landmarkGuests/hand'), front.decode(), back.decode()]);
      if (!modal.isOpen) return;
      handle({ ...scene, button: verb, spot: '' }, { front, back, parts: [] }, { modal, signal: life.signal, direction: scene.direction, done });
    }
    cover.remove();
  };
  void load().catch(() => {
    if (!modal.isOpen) return;
    modal.close();
    failed();
  });
  return modal;
}
