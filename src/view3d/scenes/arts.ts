import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { Model, paint, seed } from '../kit/model';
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
      uniforms: { time: { value: 0 }, size: { value: 1 } },
      vertexShader: `uniform float time,size;
        void main(){vec3 p=position;
          ${glow ? '' : 'p.xy+=vec2(sin(p.z+time),cos(p.x+time*.7))*.26;'}
          vec4 v=modelViewMatrix*vec4(p,1.);
          v.z+=.12;
          gl_Position=projectionMatrix*v;
          gl_PointSize=${glow ? 'size/max(1.,-v.z)' : '1.5'};}`,
      fragmentShader: `void main(){float t=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(1.,.53,.17,${glow ? 't*t*.74' : 't*.52'});}`,
    });
    kit.scene.add(new Points(geo, shader));
    return shader.uniforms;
  }
  function finish() {
    kit.scene.add(m.group());
    for (let i = 0; i < 350; i++) dust.push(rand() * 16 - 8, rand() * 7, rand() * 18 - 4);
    const halo = points(lights, true),
      air = points(dust, false);
    const canvas = kit.layer.querySelector('canvas')!;
    return (dt: number) => {
      halo.size.value = canvas.height * 0.94;
      air.time.value += dt * kit.motion;
    };
  }
  return { m, b: m.box.bind(m), lamp, finish, mat };
}

export function panel(canvas: HTMLCanvasElement | HTMLImageElement, w: number, h: number) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.magFilter = NearestFilter;
  const material = new MeshBasicMaterial({ map, alphaTest: 0.45 });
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
      await load();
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
