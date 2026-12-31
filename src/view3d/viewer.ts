import { Scene, PerspectiveCamera, WebGLRenderer, Mesh, Line, Points, InstancedMesh } from 'three';
import type { Options } from './index';
import { tall } from './kit/clear';
import { picking } from './kit/press';
import type { SceneModule, World } from './scenes';
import './viewer.css';

export interface Kit extends Options {
  press: ReturnType<typeof picking>['press'];
  grab: ReturnType<typeof picking>['grab'];
  scene: Scene;
  camera: PerspectiveCamera;
  layer: HTMLElement;
  motion: number;
  invalidate(): void;
  yaw: number;
  pitch: number;
  zoom: number;
  /** 망원경의 최대 배율. 그림이 뭉개지지 않는 데까지만 장면이 정한다 */
  zoomMax: number;
}

/** 화면의 점 하나에 이만큼까지 그린다. 휴대폰의 세 배 화면도 두 배면 충분히 선명하다 */
const FINE = 2;
/** 밀리는 기기에서만 1보다 낮아진다. 다음 장면은 한 단 위에서 시작한다(가벼운 장면일 수 있다) */
let quality = 1;

/** 몇 장마다 걸린 시간을 보고 그리는 크기를 정한다. 두 단을 낮춰도 그대로면 크기 탓이 아니니(초당 장수가 묶인 기기) 되돌리고 그만둔다 */
function pacer(resize: () => void) {
  const times: number[] = [];
  let skip = 24, settled = false, from: { ms: number; quality: number } | undefined;
  function set(next: number) {
    quality = next;
    skip = 6;
    resize();
  }
  return (ms: number) => {
    if (settled || ms > 400 || skip-- > 0) return;
    skip = 0;
    if (times.push(ms) < 36) return;
    const mid = times.sort((a, b) => a - b)[18];
    times.length = 0;
    if (mid < 20) { from = undefined; return; }
    if (from && mid < from.ms * .85) from = undefined;
    if (from && quality < from.quality * .7) { settled = true; set(from.quality); return; }
    if (quality <= .5) { settled = true; return; }
    from ??= { ms: mid, quality };
    set(Math.max(.5, quality * .8));
  };
}

export function mount(options: Options, close: () => void, module: SceneModule) {
  const layer = document.createElement('div');
  layer.className = 'view3d';
  const canvas = document.createElement('canvas');
  layer.append(canvas);
  const scene = new Scene();
  const camera = new PerspectiveCamera(70, 1, .025, 320);
  scene.add(camera);
  const pick = picking(camera,module.view);
  const kit: Kit = { invalidate, press: pick.press, grab: pick.grab, ...options, scene, camera, layer, yaw: 0, pitch: 0, zoom: 1, zoomMax: 10,
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? .5 : 1 };
  let renderer: WebGLRenderer | undefined;
  let world: World | undefined;
  let raf = 0, last = performance.now();
  const scope = module.view === 'scope', ride = module.view === 'ride', seat = module.view === 'seat';
  let outside = ride && localStorage.getItem('view3d.outside') === '1';
  let released = 0, fresh = true;
  const fingers = new Map<number, PointerEvent>();
  function zoom(factor: number) { kit.zoom = Math.max(1,Math.min(kit.zoomMax,kit.zoom * factor)); }
  if (scope) canvas.onwheel = e => { e.preventDefault(); zoom(Math.exp(-e.deltaY*.002)); };
  canvas.onpointerdown = e => {
    pick.down(e,fingers.size>0);
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,e);
  };
  canvas.onpointermove = e => {
    const drag = fingers.get(e.pointerId);
    if (!drag || !pick.move(e)) return;
    fingers.set(e.pointerId,e);
    if (scope && fingers.size === 2) {
      const other = Array.from(fingers.values()).find(f=>f!==e)!;
      const gap = (p:PointerEvent) => Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
      zoom(gap(e)/gap(drag));
      return;
    }
    const factor = scope ? 1.36 / (Math.min(innerWidth,innerHeight)*kit.zoom) : .004;
    kit.yaw += (e.clientX - drag.clientX) * factor;
    if (seat) kit.yaw = Math.max(-110*Math.PI/180,Math.min(110*Math.PI/180,kit.yaw));
    const limit = seat ? 50*Math.PI/180 : 1.45;
    kit.pitch = Math.max(-limit, Math.min(limit, kit.pitch + (e.clientY - drag.clientY) * factor));
  };
  canvas.onpointerup = pick.up;
  canvas.onlostpointercapture = e => { pick.cancel(); fingers.delete(e.pointerId); released = performance.now(); };
  function button(text: string, click: () => void) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = click;
    layer.append(b);
    return b;
  }
  if (module.leave !== '') button(module.leave ?? (scope ? '그만 보기' : '내리기'), () => options.onLeave());
  const toggle = button('', () => {
    outside = !outside;
    localStorage.setItem('view3d.outside', outside ? '1' : '0');
    show();
  });
  if (!ride) toggle.remove();
  if (scope) {
    button('−',()=>zoom(1/1.4));
    button('+',()=>zoom(1.4));
  }
  function resize() {
    const ratio = Math.min(FINE, devicePixelRatio) * quality;
    renderer!.setSize(innerWidth * ratio, innerHeight * ratio, false);
    tall.value = canvas.height;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  quality = Math.min(1, quality / .8);
  const pace = pacer(resize);
  function fail() {
    close();
    options.failed?.();
  }
  function invalidate() {
    if (!raf && renderer && !outside && layer.isConnected) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  function frame() {
    try {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000);
      pace(now - last);
      last = now;
      if (ride && !fingers.size && now - released > 2000) {
        kit.yaw *= Math.exp(-dt * 4);
        kit.pitch *= Math.exp(-dt * 4);
      }
      if (seat || module.view === 'room') {
        camera.rotation.set(kit.pitch,kit.yaw,0,'YXZ');
        pick.step(dt);
      }
      const elapsed = now - kit.since;
      const phase = kit.start === undefined ? Math.min(1, elapsed / kit.ms) : ((kit.start + elapsed) % kit.ms) / kit.ms;
      world!.update(phase, dt);
      renderer!.render(scene, camera);
      if (fresh) {
        // 첫 장을 그린 뒤에 게임 화면을 덮는다. 먼저 덮으면 장면을 짓는 동안 까맣게 빈다.
        fresh = false;
        canvas.style.visibility = '';
        options.cover?.(true);
        options.ready?.(world!, camera);
      }
      raf = world!.idle?.() ? 0 : requestAnimationFrame(frame);
    } catch { fail(); }
  }
  function show() {
    cancelAnimationFrame(raf);
    canvas.hidden = outside;
    toggle.textContent = outside ? '안에서 보기' : '밖에서 보기';
    if (outside) {
      world?.pause?.();
      options.cover?.(false);
    } else {
      try {
        if (!renderer) {
          if (!canvas.getContext('webgl2', { alpha: false, antialias: true })) return fail();
          renderer = new WebGLRenderer({ canvas });
          // 가까운 것부터 그려 가린 자리를 다시 셈하지 않는다
          renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
          world = module.build(kit);
          if (import.meta.env.DEV) Object.assign(layer, { renderer, kit });
        }
        resize();
        last = performance.now();
        fresh = true;
        canvas.style.visibility = 'hidden';
        raf = requestAnimationFrame(frame);
      } catch { fail(); }
    }
  }
  const log = options.root.querySelector('.chat-log');
  const chat = document.createElement('div');
  chat.className = 'view3d-chat';
  layer.append(chat);
  const observer = new MutationObserver(entries => {
    for (const entry of entries) for (const node of entry.addedNodes) {
      if (node instanceof HTMLElement && node.matches('.chat-line') && !outside) {
        const line = document.createElement('div');
        line.textContent = node.textContent;
        chat.append(line);
        if (chat.childElementCount > 3) chat.firstChild?.remove();
        line.onanimationend = () => line.remove();
      }
    }
  });
  if (log) observer.observe(log,{childList:true});
  options.root.append(layer);
  canvas.addEventListener('webglcontextlost', fail);
  window.addEventListener('resize', resized);
  function resized() { if (!outside && renderer) { resize(); invalidate(); } }
  raf = requestAnimationFrame(show);
  function rest() {
    cancelAnimationFrame(raf);
    pick.cancel();
    world?.pause?.();
    layer.remove();
    options.cover?.(false);
  }
  /** 재워 둔 장면을 다시 연다. next는 바뀐 것만 */
  function wake(next: Partial<Options> = {}) {
    Object.assign(options, next);
    Object.assign(kit, next, { yaw: 0, pitch: 0 });
    options.root.append(layer);
    world?.enter?.();
    show();
  }
  return Object.assign(() => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resized);
    canvas.removeEventListener('webglcontextlost', fail);
    options.cover?.(false);
    observer.disconnect();
    layer.remove();
    world?.dispose();
    scene.traverse(obj => {
      if (obj instanceof Mesh || obj instanceof Line || obj instanceof Points) {
        if (obj instanceof InstancedMesh) obj.dispose();
        obj.geometry.dispose();
        for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) mat.dispose();
      }
    });
    renderer?.dispose();
    renderer?.forceContextLoss();
  }, { rest, wake });
}
