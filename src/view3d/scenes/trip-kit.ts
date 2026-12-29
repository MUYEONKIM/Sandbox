import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MirroredRepeatWrapping, NearestFilter,
  PlaneGeometry, Points, RepeatWrapping, ShaderMaterial, Texture, Vector2, Vector3 as V, type Wrapping,
} from 'three';
import { assetUrl } from '../../assetUrl';
import type { Kit } from '../viewer';
import { ATLAS } from './trip-atlas';

/** 원정의 세 장면(모닥불, 상자, 군주의 문)이 함께 쓰는 것: 그림 받기, 불빛을 받는 재질, 면을 모아 한 번에 그리는 그릇, 불꽃과 불티 */

/** 장면에 넘기는 원정의 것 */
export interface TripVisit {
  land: string;
  /** 함께 간 동료 */
  party: readonly string[];
  /** 모닥불: 동료를 눌렀다 */
  mate?(id: string): void;
  /** 상자: 서버의 답이 와서 열어도 되는지 */
  may?(): boolean;
  /** 상자: 뚜껑이 열리기 시작했다 */
  opened?(): void;
  /** 상자: 떠오를 장비의 그림(gear.webp의 칸. sprites/trip/gear-96.png를 줄인 것이라 자리가 같다). 없으면 빛 셋 */
  gear?(): readonly [x: number, y: number, w: number, h: number] | null;
  /** 문: 맵을 다 불러왔는지 */
  there?(): boolean;
  /** 문: 이번에 걸리는 시간(ms) */
  ms?: number;
  /** 문: 군주의 그림 이름 */
  lord?: string;
  /** 다 보았다 */
  done?(): void;
}
export const visitOf = (given: unknown): TripVisit => {
  if (given) return given as TripVisit;
  const q = new URLSearchParams(location.search);
  return { land: q.get('land') ?? 'forest', party: (q.get('party') ?? 'smith,shepherd').split(',') };
};

// ── 그림 ──
const waiting = new Map<string, Promise<void>>();
const ready = new Map<string, HTMLImageElement>();
/** 틀에 넘긴 것 가운데 원정의 것 */
export const tripOf = (kit: Kit) => visitOf((kit as Kit & { trip?: TripVisit }).trip);
/** 그림들을 받아 풀어 둔다. 하나라도 못 받으면 던진다(부르는 쪽이 지금 화면으로 간다). 'x'는 view3d/trip/x.webp, 'trip/x'는 sprites/trip/x.webp */
export const want = (names: readonly string[]) =>
  Promise.all(names.map((name) => {
    let p = waiting.get(name);
    if (!p) {
      const image = new Image();
      image.src = assetUrl(`${import.meta.env.BASE_URL}${name.startsWith('trip/') ? `sprites/${name}` : `view3d/trip/${name}`}${/\.\w+$/.test(name) ? '' : '.webp'}`);
      p = image.decode().then(() => void ready.set(name, image), (e) => {
        waiting.delete(name);
        throw e;
      });
      waiting.set(name, p);
    }
    return p;
  })).then(() => undefined);
export const pic = (name: string) => {
  const image = ready.get(name);
  if (!image) throw new Error(`${name} 그림이 없습니다`);
  return image;
};
export function texture(source: HTMLImageElement | HTMLCanvasElement, wrap?: Wrapping) {
  const map = new Texture(source);
  map.magFilter = NearestFilter;
  if (wrap) map.wrapS = map.wrapT = wrap;
  map.needsUpdate = true;
  return map;
}
export const tiled = (name: string) => texture(pic(name), RepeatWrapping);

export type Rect = readonly [u0: number, v0: number, u1: number, v1: number];
export const FULL: Rect = [0, 0, 1, 1];
/** 묶음에서 조각 하나의 자리(uv)와 너비/높이 */
export function part<S extends keyof typeof ATLAS>(sheet: S, name: keyof (typeof ATLAS)[S]['at']): { uv: Rect; ratio: number } {
  const { size, at } = ATLAS[sheet];
  const [x, y, w, h] = (at as Record<PropertyKey, readonly number[]>)[name];
  return { uv: [(x + 0.5) / size[0], 1 - (y + h - 0.5) / size[1], (x + w - 0.5) / size[0], 1 - (y + 0.5) / size[1]], ratio: w / h };
}

// ── 빛 ──
/** 그늘의 빛과 불 하나. 모든 재질이 함께 보므로 여기 값만 바꾸면 사람과 땅의 밝기가 같이 흔들린다 */
export function light() {
  return {
    amb: { value: new Color(0.42, 0.44, 0.6) },
    fire: { value: new V(0, 0.5, -2.6) },
    glow: { value: new Color(1.5, 0.86, 0.42) },
    reach: { value: 0.34 },
    haze: { value: new Color(0.1, 0.12, 0.2) },
    fog: { value: new Vector2(5, 14) },
  };
}
export type Light = ReturnType<typeof light>;

/** 그림에 빛을 입힌다. edge는 이만큼 떨어진 땅부터 옅어져 뒤 그림과 이어진다 */
export function lit(kit: Kit, all: Light, map: Texture, { clear = false, edge, plain = false }: { clear?: boolean; edge?: readonly [number, number]; plain?: boolean } = {}) {
  const material = new ShaderMaterial({
    uniforms: { ...all, map: { value: map }, lift: { value: 0 }, fade: { value: 1 }, edge: { value: new Vector2(...(edge ?? [1e4, 2e4])) } },
    side: DoubleSide,
    transparent: clear || !!edge,
    depthWrite: !clear,
    vertexShader: `
      attribute vec4 paint;
      varying vec2 u;varying vec4 p;varying vec3 at,n;
      void main(){
        u=uv;p=paint;
        vec4 w=modelMatrix*vec4(position,1.);
        at=w.xyz;n=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform sampler2D map;uniform vec3 amb,fire,glow,haze;uniform vec2 fog,edge;uniform float reach,lift,fade;
      varying vec2 u;varying vec4 p;varying vec3 at,n;
      float grid(vec2 q){q=floor(mod(q,4.));vec2 a=floor(q*.5),b=mod(q,2.);
        return (mod(3.*b.x+2.*b.y-4.*b.x*b.y,4.)*4.+mod(3.*a.x+2.*a.y-4.*a.x*a.y,4.)+.5)/16.;}
      void main(){
        vec4 t=texture2D(map,u);
        ${clear ? 'if(t.a<.02)discard;' : 'if(t.a<.5)discard;'}
        float dot4=grid(gl_FragCoord.xy);
        float rim=1.-smoothstep(edge.x,edge.y,length(at.xz));
        vec3 l=fire-at;float d=length(l);
        float size=length(n);
        float k=size>.1?.22+.78*max(0.,dot(n/size,l/d)):.72;
        vec3 c=t.rgb*p.rgb*mix(amb+glow*k/(1.+d*d*reach),vec3(1.),p.a)*(1.+lift);
        ${plain ? '' : 'c=mix(c,haze,smoothstep(fog.x,fog.y,distance(cameraPosition,at)));'}
        ${kit.dots ? 'c=floor(c*36.+dot4)/36.;' : ''}
        gl_FragColor=vec4(c,t.a*fade*rim);
      }`,
  });
  material.addEventListener('dispose', () => map.dispose());
  return material;
}
export type Lit = ReturnType<typeof lit>;

type Tint = readonly [r: number, g: number, b: number, self?: number];
export const WHITE: Tint = [1, 1, 1, 0];
const UP = new V(0, 1, 0);

/** 같은 그림을 쓰는 면을 모아 한 번에 그린다 */
export class Heap {
  private at: number[] = [];
  private uv: number[] = [];
  private normal: number[] = [];
  private paint: number[] = [];
  private index: number[] = [];

  private point(p: V, u: number, v: number, n: V | null, [r, g, b, a = 0]: Tint) {
    this.at.push(p.x, p.y, p.z);
    this.uv.push(u, v);
    this.normal.push(n?.x ?? 0, n?.y ?? 0, n?.z ?? 0);
    this.paint.push(r, g, b, a);
    return this.at.length / 3 - 1;
  }
  /** 왼쪽 아래, 오른쪽 아래, 오른쪽 위, 왼쪽 위. flat이면 어느 쪽에서나 같은 밝기다 */
  quad(p: readonly [V, V, V, V], [u0, v0, u1, v1]: Rect = FULL, tint: Tint | readonly [Tint, Tint, Tint, Tint] = WHITE, flat = false) {
    const n = flat ? null : p[1].clone().sub(p[0]).cross(p[3].clone().sub(p[0])).normalize();
    const t = (i: number) => (Array.isArray(tint[0]) ? (tint as readonly Tint[])[i] : (tint as Tint));
    const a = this.point(p[0], u0, v0, n, t(0));
    this.point(p[1], u1, v0, n, t(1));
    this.point(p[2], u1, v1, n, t(2));
    this.point(p[3], u0, v1, n, t(3));
    this.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    return this;
  }
  /** 세워 둔 그림. x, y, z는 아래 가운데 */
  card(uv: Rect, x: number, y: number, z: number, w: number, h: number, yaw = 0, tint: Tint = WHITE, lean = 0) {
    const across = new V(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(w / 2);
    const up = new V(Math.sin(yaw) * Math.sin(lean), Math.cos(lean), Math.cos(yaw) * Math.sin(lean)).multiplyScalar(h);
    const o = new V(x, y, z);
    const [a, b] = [o.clone().sub(across), o.clone().add(across)];
    return this.quad([a, b, b.clone().add(up), a.clone().add(up)], uv, tint, true);
  }
  /** 모서리가 있는 상자. uv는 면마다 같다 */
  box(x: number, y: number, z: number, w: number, h: number, d: number, uv: (w: number, h: number) => Rect = () => FULL, tint: Tint = WHITE) {
    const c = (i: number, j: number, k: number) => new V(x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2);
    const [front, side, top] = [uv(w, h), uv(d, h), uv(w, d)];
    return this.quad([c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], front, tint)
      .quad([c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)], front, tint)
      .quad([c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], side, tint)
      .quad([c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], side, tint)
      .quad([c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], top, tint)
      .quad([c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)], top, tint);
  }
  /** a에서 b까지의 통. wrap은 둘레와 길이에 그림을 몇 번 감는지 */
  tube(a: V, b: V, r0: number, r1 = r0, { sides = 9, wrap = [1, 1], tint = WHITE, from = 0 }: { sides?: number; wrap?: readonly [number, number]; tint?: Tint; from?: number } = {}) {
    const axis = b.clone().sub(a).normalize();
    const one = new V(0, 0, 1).cross(axis);
    if (one.lengthSq() < 0.01) one.copy(new V(1, 0, 0).cross(axis));
    one.normalize();
    const two = axis.clone().cross(one);
    let start = 0;
    for (let i = 0; i <= sides; i++) {
      const w = (i / sides) * Math.PI * 2;
      const n = one.clone().multiplyScalar(Math.cos(w)).addScaledVector(two, Math.sin(w));
      const low = this.point(a.clone().addScaledVector(n, r0), (i / sides) * wrap[0], from, n, tint);
      this.point(b.clone().addScaledVector(n, r1), (i / sides) * wrap[0], from + wrap[1], n, tint);
      if (!i) start = low;
      else this.index.push(low - 2, low, low + 1, low - 2, low + 1, low - 1);
    }
    return start;
  }
  /** 통의 끝에 붙는 둥근 그림 */
  disc(o: V, normal: V, r: number, [u0, v0, u1, v1]: Rect, tint: Tint = WHITE, sides = 12) {
    const n = normal.clone().normalize();
    const one = (Math.abs(n.y) > 0.9 ? new V(1, 0, 0) : UP.clone()).cross(n).normalize();
    const two = n.clone().cross(one);
    const mid = this.point(o, (u0 + u1) / 2, (v0 + v1) / 2, n, tint);
    for (let i = 0; i <= sides; i++) {
      const w = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(w), Math.sin(w)];
      const at = this.point(o.clone().addScaledVector(one, c * r).addScaledVector(two, s * r), (u0 + u1) / 2 + ((u1 - u0) / 2) * c * 0.97, (v0 + v1) / 2 + ((v1 - v0) / 2) * s * 0.97, n, tint);
      if (i) this.index.push(mid, at - 1, at);
    }
    return this;
  }
  /** 모난 돌. 정면 그림을 앞에서 비추듯 입힌다 */
  stone(x: number, y: number, z: number, w: number, h: number, d: number, [u0, v0, u1, v1]: Rect, rand: () => number, tint: Tint = WHITE) {
    const rows = 4;
    const cols = 8;
    const bump = Array.from({ length: (rows + 1) * cols }, () => 0.86 + rand() * 0.24);
    const at = (r: number, c: number) => {
      const a = (r / rows) * Math.PI;
      const b = ((c % cols) / cols) * Math.PI * 2;
      const k = r === 0 || r === rows ? 0.94 : bump[r * cols + (c % cols)];
      return new V(Math.sin(a) * Math.cos(b) * k, Math.cos(a) * k, Math.sin(a) * Math.sin(b) * k);
    };
    const put = (p: V, n: V) => this.point(new V(x + (p.x * w) / 2, y + (p.y * h) / 2, z + (p.z * d) / 2), u0 + (u1 - u0) * (0.5 + (p.x + p.z * 0.25) * 0.3), v0 + (v1 - v0) * (0.5 + (p.y - p.z * 0.2) * 0.3), n, tint);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const [a, b, e, f] = [at(r, c), at(r, c + 1), at(r + 1, c + 1), at(r + 1, c)];
      const n = a.clone().add(b).add(e).add(f).normalize();
      const i = put(a, n);
      put(b, n);
      put(e, n);
      put(f, n);
      this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    return this;
  }
  /** 담은 점의 수. 0이면 빈 그릇이다 */
  get size() { return this.at.length / 3; }
  mesh(material: Lit) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setAttribute('paint', new Float32BufferAttribute(this.paint, 4));
    g.setIndex(this.index);
    return new Mesh(g, material);
  }
}

/** 그림 한 곳의 평균 빛깔(0~1) */
export function mean(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number) {
  const dot = document.createElement('canvas');
  dot.width = dot.height = 8;
  const d = dot.getContext('2d', { willReadFrequently: true })!;
  d.drawImage(source, sx, sy, sw, sh, 0, 0, 8, 8);
  const { data } = d.getImageData(0, 0, 8, 8);
  const sum: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (let j = 0; j < 3; j++) sum[j] += data[i + j] / 255 / 64;
  return sum;
}
/** 뒤 그림을 둥글게 두른다. span은 그림 한 장이 차지하는 각, level은 눈높이에 오는 자리(위에서부터의 몫). 옆과 뒤는 뒤집어 잇고 어둡게 잦아든다 */
export function around(kit: Kit, all: Light, canvas: HTMLCanvasElement, { eye, span, level, far = 9, dim = 1 }: { eye: number; span: number; level: number; far?: number; dim?: number }) {
  const heap = new Heap();
  const px = (span / canvas.width) * far;
  const low = eye - canvas.height * (1 - level) * px;
  const high = eye + canvas.height * level * px;
  const steps = 48;
  const p = (a: number, y: number, r = far) => new V(Math.sin(a) * r, y, -Math.cos(a) * r);
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i, i + 1].map((j) => -Math.PI + (j / steps) * Math.PI * 2);
    const [u, v] = [0.5 + a / span, 0.5 + b / span];
    const [s, t] = [a, b].map((x) => dim * (1 - 0.72 * ease((Math.abs(x) - 1.05) / 0.7)));
    const tint = (n: number) => [n, n, n, 1] as const;
    heap.quad([p(a, low), p(b, low), p(b, high), p(a, high)], [u, 0.002, v, 0.998], [tint(s), tint(t), tint(t), tint(s)], true);
    heap.quad([p(a, high), p(b, high), p(b, high + 7, 1.5), p(a, high + 7, 1.5)], [u, 0.997, v, 0.998], [tint(s), tint(t), tint(t * 0.45), tint(s * 0.45)], true);
  }
  return heap.mesh(lit(kit, all, texture(canvas, MirroredRepeatWrapping), { plain: true }));
}
/** 따로 움직이는 그림 하나. 자리는 아래 가운데 */
export function figure(material: Lit, uv: Rect, w: number, h: number, tint: Tint = WHITE) {
  return new Heap().card(uv, 0, 0, 0, w, h, 0, tint).mesh(material);
}
/** 그림 안에서 보이는 자리를 바꾼다(불꽃의 장) */
export function show(mesh: Mesh, [u0, v0, u1, v1]: Rect) {
  const uv = mesh.geometry.getAttribute('uv') as BufferAttribute;
  uv.setXY(0, u0, v0);
  uv.setXY(1, u1, v0);
  uv.setXY(2, u1, v1);
  uv.setXY(3, u0, v1);
  uv.needsUpdate = true;
}

/** 둥글게 번지는 빛이나(더하기) 그늘(덮기) */
let soft: HTMLCanvasElement | undefined;
export function blur(w: number, h: number, color: number, alpha: number, shade = false) {
  if (!soft) {
    soft = document.createElement('canvas');
    soft.width = soft.height = 64;
    const c = soft.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, a] of [[0, 1], [0.25, 0.72], [0.5, 0.34], [0.75, 0.1], [1, 0]] as const) g.addColorStop(at, `rgba(255,255,255,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }
  const map = new Texture(soft);
  map.needsUpdate = true;
  const material = new MeshBasicMaterial({ map, color: new Color().setHex(color, ''), opacity: alpha, transparent: true, depthWrite: false, ...(!shade && { blending: AdditiveBlending }) });
  material.addEventListener('dispose', () => map.dispose());
  return new Mesh(new PlaneGeometry(w, h), material);
}
/** 바닥에 까는 그늘 */
export function shadow(x: number, z: number, w: number, d: number, alpha = 0.5) {
  const mesh = blur(w, d, 0x05040a, alpha, true);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.012, z);
  mesh.renderOrder = 1;
  return mesh;
}

/** 불티, 김, 금빛 가루: 점들. born이 새 점 하나를 채운다 */
interface Mote { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; age: number; size: number }
export class Motes {
  private list: Mote[] = [];
  private readonly at: BufferAttribute;
  private readonly look: BufferAttribute;
  private readonly size = { value: 400 };
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  constructor(private readonly kit: Kit, private readonly max: number, color: number, { add = true, drag = 0.6, sway = 0.5, grow = 0 }: { add?: boolean; drag?: number; sway?: number; grow?: number } = {}) {
    this.at = new BufferAttribute(new Float32Array(max * 3), 3);
    this.look = new BufferAttribute(new Float32Array(max * 2), 2);
    const g = new BufferGeometry();
    g.setAttribute('position', this.at);
    g.setAttribute('look', this.look);
    this.points = new Points(g, new ShaderMaterial({
      transparent: true, depthWrite: false, ...(add && { blending: AdditiveBlending }),
      uniforms: { size: this.size, color: { value: new Color().setHex(color, '') } },
      vertexShader: 'attribute vec2 look;uniform float size;varying float a;void main(){a=look.x;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(1.,look.y*size/max(.3,-v.z));}',
      fragmentShader: `uniform vec3 color;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;${add ? 'if(r>1.)discard;' : ''}gl_FragColor=vec4(color,a*${add ? '1.' : 'max(0.,1.-r)'});}`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.drag = drag;
    this.sway = sway;
    this.grow = grow;
  }
  private readonly drag: number;
  private readonly sway: number;
  private readonly grow: number;
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number) {
    if (this.list.length < this.max) this.list.push({ x, y, z, vx, vy, vz, life, age: 0, size });
  }
  update(dt: number) {
    this.size.value = this.kit.layer.querySelector('canvas')!.height;
    this.list = this.list.filter((m) => (m.age += dt) < m.life);
    this.list.forEach((m, i) => {
      const k = Math.exp(-this.drag * dt);
      m.vx = m.vx * k + Math.sin(m.age * 5 + m.life * 40) * this.sway * dt;
      m.vz *= k;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      const t = m.age / m.life;
      this.at.setXYZ(i, m.x, m.y, m.z);
      this.look.setXY(i, Math.min(1, t * 8) * (1 - t), m.size * (1 + this.grow * t));
    });
    this.points.geometry.setDrawRange(0, this.list.length);
    this.points.visible = this.list.length > 0;
    this.at.needsUpdate = this.look.needsUpdate = true;
  }
}

/** 불빛의 흔들림: 두 밝기를 오가는 값(대략 .82~1.12) */
export const flicker = (t: number, calm = 1) => 1 + calm * (0.07 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.7 + 1.3) + 0.04 * Math.sin(t * 23.1 + 0.4));
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
export const pull = (now: number, to: number, dt: number, ms: number) => now + (to - now) * (1 - Math.exp((-dt * 1000) / ms));

/** 화면이 좁을 때 물건 사이를 좁힌다: 가로로 half(탄젠트)만큼은 보이게 세로 시야를 넓히고, 모자란 만큼을 돌려준다 */
export function frame(kit: Kit, half: number, least: number, most: number) {
  const { camera } = kit;
  const want = (2 * Math.atan(half / camera.aspect) * 180) / Math.PI;
  camera.fov = Math.max(least, Math.min(most, want));
  camera.updateProjectionMatrix();
  return Math.min(1, (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) / half);
}
/** 화면 너비에 따라 가로 자리가 좁아지는 묶음 */
export class Spread {
  private readonly list: { o: { position: V }; x: number }[] = [];
  put<T extends { position: V }>(o: T, x: number, y: number, z: number): T {
    o.position.set(x, y, z);
    this.list.push({ o, x });
    return o;
  }
  fit(k: number) {
    for (const { o, x } of this.list) o.position.x = x * k;
  }
}
export { Group, V };
