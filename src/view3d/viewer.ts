import { Scene, PerspectiveCamera, WebGLRenderer, Mesh, InstancedMesh } from 'three';
import type { Options } from './index';
import { build } from './scenes/fair-coaster';
import './viewer.css';

export interface Kit extends Options {
  scene: Scene;
  camera: PerspectiveCamera;
  layer: HTMLElement;
  motion: number;
  yaw: number;
  pitch: number;
  zoom: number;
}

export function mount(options: Options, close: () => void) {
  const layer = document.createElement('div');
  layer.className = 'view3d';
  const canvas = document.createElement('canvas');
  canvas.style.imageRendering = options.dots ? 'pixelated' : 'auto';
  layer.append(canvas);
  const scene = new Scene();
  const camera = new PerspectiveCamera(70, 1, .025, 320);
  scene.add(camera);
  const kit: Kit = { ...options, scene, camera, layer, yaw: 0, pitch: 0, zoom: 1,
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches ? .5 : 1 };
  let renderer: WebGLRenderer | undefined;
  let world: ReturnType<typeof build> | undefined;
  let raf = 0, last = performance.now(), sample = last, count = 0, scale = .72;
  let outside = localStorage.getItem('view3d.outside') === '1';
  let released = 0;
  let drag: PointerEvent | undefined;
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  };
  canvas.onpointermove = e => {
    if (drag?.pointerId !== e.pointerId) return;
    kit.yaw += (e.clientX - drag.clientX) * .004;
    kit.pitch = Math.max(-1.45, Math.min(1.45, kit.pitch + (e.clientY - drag.clientY) * .004));
    drag = e;
  };
  canvas.onlostpointercapture = () => { drag = undefined; released = performance.now(); };
  function button(text: string, click: () => void) {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = click;
    layer.append(b);
    return b;
  }
  button('내리기', options.onLeave);
  const toggle = button('', () => {
    outside = !outside;
    localStorage.setItem('view3d.outside', outside ? '1' : '0');
    show();
  });
  function resize() {
    const ratio = options.dots ? .42 : Math.min(1.5, devicePixelRatio) * scale;
    renderer!.setSize(innerWidth * ratio, innerHeight * ratio, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  function frame() {
    try {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000);
      last = now;
      if (!drag && now - released > 2000) {
        kit.yaw *= Math.exp(-dt * 4);
        kit.pitch *= Math.exp(-dt * 4);
      }
      world!.update(Math.min(1, (now - options.since) / options.ms), dt);
      renderer!.render(scene, camera);
      if (++count >= 45 && !options.dots) {
        const avg = (now - sample) / count;
        const next = Math.max(.5, Math.min(1, scale + (avg > 18 ? -.12 : avg < 17 ? .04 : 0)));
        if (next !== scale) { scale = next; resize(); }
        sample = now;
        count = 0;
      }
      raf = requestAnimationFrame(frame);
    } catch { close(); }
  }
  function show() {
    cancelAnimationFrame(raf);
    canvas.hidden = outside;
    toggle.textContent = outside ? '안에서 보기' : '밖에서 보기';
    if (!outside) {
      try {
        if (!renderer) {
          if (!canvas.getContext('webgl2', { alpha: false })) return close();
          renderer = new WebGLRenderer({ canvas });
          world = build(kit);
          if (import.meta.env.DEV) Object.assign(layer, { renderer, kit });
        }
        resize();
        sample = last = performance.now();
        count = 0;
        raf = requestAnimationFrame(frame);
      } catch { close(); return; }
    }
    options.cover?.(!outside);
  }
  options.root.append(layer);
  canvas.addEventListener('webglcontextlost', close);
  window.addEventListener('resize', resized);
  function resized() { if (!outside && renderer) resize(); }
  raf = requestAnimationFrame(show);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resized);
    canvas.removeEventListener('webglcontextlost', close);
    options.cover?.(false);
    layer.remove();
    world?.dispose();
    scene.traverse(obj => {
      if (obj instanceof Mesh) {
        if (obj instanceof InstancedMesh) obj.dispose();
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    renderer?.dispose();
    renderer?.forceContextLoss();
  };
}
