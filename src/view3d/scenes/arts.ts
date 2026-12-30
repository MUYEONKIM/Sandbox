import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { cutout, cutoutPaint, tall } from '../kit/clear';
import { loadGrain, Model, paint, seed } from '../kit/model';
import type { Kit } from '../viewer';

export const params = () => new URLSearchParams(location.search);
export const brass = 0xda8940,
  gold = 0xffcb69,
  wood = 0x6e3525,
  ink = 0x2f1924;
export function indoor(kit: Kit, bright = false) {
  const mat = paint(kit);
  mat.uniforms.haze.value.setRGB(0.44, 0.26, 0.39);
  mat.uniforms.shade.value.setRGB(...(bright ? ([0.86, 0.82, 0.83] as const) : ([0.68, 0.54, 0.59] as const)));
  mat.uniforms.sun.value.setRGB(1, 0.76, 0.5);
  mat.vertexShader = mat.vertexShader.replace('-.43', '.6');
  const m = new Model(mat);
  const lights: number[] = [],
    dust: number[] = [],
    rand = seed(237);
  function lamp(x: number, y: number, z: number, r = 0.16) {
    m.ball(0xffefac, x, y, z, r, true);
    lights.push(x, y, z);
  }
  function points(vertices: number[], glow: boolean) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
    const shader = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { time: { value: 0 }, tall },
      vertexShader: `uniform float time,tall;
        void main(){vec3 p=position;
          ${glow ? '' : 'p.xy+=vec2(sin(p.z+time),cos(p.x+time*.7))*.26;'}
          vec4 v=modelViewMatrix*vec4(p,1.);
          v.z+=.12;
          gl_Position=projectionMatrix*v;
          gl_PointSize=${glow ? 'tall*.94/max(1.,-v.z)' : 'max(1.5,tall*.003)'};}`,
      fragmentShader: `void main(){float t=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(1.,.53,.17,${glow ? 't*t*.74' : 't*.52'});}`,
    });
    kit.scene.add(new Points(geo, shader));
    return shader.uniforms;
  }
  function finish() {
    const solid = m.group(false, kit.camera.position);
    // 무늬 있는 면이 가장 비싸다. 오린 그림이 가린 자리를 빼고 그린다
    for (const mesh of solid.children) mesh.renderOrder = 1;
    kit.scene.add(solid);
    for (let i = 0; i < 350; i++) dust.push(rand() * 16 - 8, rand() * 7, rand() * 18 - 4);
    points(lights, true);
    const air = points(dust, false);
    return (dt: number) => {
      air.time.value += dt * kit.motion;
    };
  }
  return { m, b: m.box.bind(m), lamp, finish, mat };
}

/** 같은 그림을 쓰는 판은 그래픽카드에 올린 그림 하나를 나눠 쓴다 */
const sources = new WeakMap<object, CanvasTexture<HTMLCanvasElement | HTMLImageElement>['source']>();
export function panel(canvas: HTMLCanvasElement | HTMLImageElement, w: number, h: number) {
  const map = cutout(new CanvasTexture(canvas));
  const shared = sources.get(canvas);
  if (shared) map.source = shared;
  else sources.set(canvas, map.source);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = cutoutPaint({ map });
  material.addEventListener('dispose', () => map.dispose());
  return new Mesh(new PlaneGeometry(w, h), material);
}
export function draw(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  fn(canvas.getContext('2d')!);
  return canvas;
}
/** draw와 같되 k배로 촘촘하다. fn은 w×h의 자리로 그린다 */
export const fine = (w: number, h: number, k: number, fn: (c: CanvasRenderingContext2D) => void) =>
  draw(w * k, h * k, (c) => {
    c.scale(k, k);
    fn(c);
  });
/** 이어지는 무늬를 한 장에 size칸으로 깐 벽이나 바닥 */
export function tiled(image: HTMLImageElement, w: number, h: number, size: number) {
  const mesh = panel(image, w, h);
  const map = mesh.material.map!;
  mesh.material.dispose();
  mesh.material = new MeshBasicMaterial({ map });
  mesh.material.addEventListener('dispose', () => map.dispose());
  map.anisotropy = 4;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(w / size, h / size);
  return mesh;
}
/** 가운데가 뚫린 큰 그림은 빈 칸을 버리고 있는 자리만 그린다 */
export function trimmed(image: HTMLImageElement, w: number, h: number, nx: number, ny: number) {
  const mesh = panel(image, w, h);
  const k = 12;
  const seen = draw(nx * k, ny * k, (c) => c.drawImage(image, 0, 0, nx * k, ny * k)).getContext('2d')!.getImageData(0, 0, nx * k, ny * k).data;
  const grid = new PlaneGeometry(w, h, nx, ny);
  const all = grid.index!.array;
  const kept: number[] = [];
  for (let i = 0; i < nx * ny; i++) {
    const [x, y] = [(i % nx) * k, Math.floor(i / nx) * k];
    let some = false;
    for (let j = 0; j < k * k && !some; j++) some = seen[((y + Math.floor(j / k)) * nx * k + x + (j % k)) * 4 + 3] > 40;
    if (some) for (let j = 0; j < 6; j++) kept.push(all[i * 6 + j]);
  }
  grid.setIndex(kept);
  mesh.geometry.dispose();
  mesh.geometry = grid;
  return mesh;
}
export function action(kit: Kit, name: string, click: () => void) {
  const el = document.createElement('button');
  el.textContent = name;
  el.onclick = click;
  kit.layer.append(el);
  return el;
}
export function scroll(m: Model, x: number, y: number, z: number, s: number) {
  for (const side of [-1, 1]) {
    let last = new Vector3(x, y, z);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.54,
        r = s * (1 - i * 0.08);
      const v = new Vector3(x + side * (s - r * Math.cos(a)), y + r * Math.sin(a), z);
      m.beam(i % 3 ? brass : gold, last, v, s * 0.2);
      last = v;
    }
  }
  m.ball(gold, x, y + s * 0.95, z, s * 0.52);
}

export function pictures(id: string, names: string[]) {
  const images = new Map<string, HTMLImageElement>();
  let pending: Promise<void[]> | undefined;
  const load = () =>
    (pending ??= Promise.all(
      names.map(async (name) => {
        const image = new Image();
        image.src = import.meta.env.BASE_URL + 'view3d/' + id + '/' + name + '.webp';
        try {
          await image.decode();
          images.set(name, image);
        } catch (e) {
          pending = undefined;
          throw e;
        }
      }),
    ));
  return {
    load: async () => {
      await Promise.all([load(), loadGrain()]);
    },
    image: (name: string) => images.get(name)!,
  };
}

export interface ArtsVisit {
  lanterns?: { list: readonly import('../../game/riverSide').Lantern[]; mine: string; launch: boolean };
  done?(): void;
  upright?: boolean;
  low?: boolean;
  work?: number;
  x?: number;
  y?: number;
  now?(): number;
  people?(): { x: number; y: number; image: HTMLCanvasElement }[];
  replay?(): void;
  back?(): boolean;
}
export const kitArts = (kit: Kit) => (kit as Kit & { arts?: ArtsVisit }).arts;
