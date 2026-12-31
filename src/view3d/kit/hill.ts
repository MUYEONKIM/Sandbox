import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh,
  MirroredRepeatWrapping, RepeatWrapping, NormalBlending, PlaneGeometry, Points, Quaternion, Raycaster, ShaderMaterial,
  SphereGeometry, Vector2, Vector3 as V, type IUniform, type Object3D, type Texture,
} from 'three';
import type { Kit } from '../viewer';
import type { DayPhase } from '../../game/daylight';
import type { pictures } from '../scenes/arts';
import { sound } from '../../sound/engine';
import { CUT, cutout, gritMap, NOISE, tall } from './clear';
import { seed } from './model';

/** 뒷산의 전경이 함께 쓰는 것: 먼 겹(dome), 오려 낸 그림(card), 모형(Solid), 떠다니는 것(motes), 손(grab), 소리 */

type Uniforms = Record<string, IUniform>;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 프레임 길이와 상관없이 같은 빠르기로 다가간다 */
export const ease = (now: number, goal: number, speed: number, dt: number) => goal + (now - goal) * Math.exp(-speed * dt);
/** 방위(왼쪽이 +, 정면 −Z)와 거리로 자리를 정한다 */
export const around = (angle: number, r: number, y = 0) => new V(-Math.sin(angle) * r, y, -Math.cos(angle) * r);
const rgb = (c: number) => { const k = new Color(c).convertLinearToSRGB(); return new V(k.r, k.g, k.b); };

/** 시간대의 빛깔. 배경 그림은 한 장이라 그 그림의 시간대와 견준 값을 곱한다 */
const signs: Record<DayPhase, [number, number, number]> = {
  morning: [1, 1, 1], dawn: [.74, .74, .95], sunset: [1.03, .82, .76], evening: [.30, .37, .66],
};
const hazes: Record<DayPhase, number> = { morning: 0xe9dfe6, dawn: 0xb6a3cb, sunset: 0xe6a58d, evening: 0x2b3a6b };

const common = `
  uniform vec3 tone;uniform float sat,time;
  float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  ${NOISE}
  // 칸마다 하나씩 흩어진 둥근 반짝임. rare가 1에 가까울수록 드물다
  float sparkle(vec2 p,float rare){vec2 i=floor(p),f=fract(p)-.5;float s=hash(i);f-=(vec2(hash(i+3.),hash(i+7.))-.5)*.5;
    return s<rare?0.:smoothstep(.32,.04,length(f))*(.5+.5*sin(time*2.5+s*400.));}
  vec3 grade(vec3 c){return mix(vec3(dot(c,vec3(.3,.59,.11))),c,sat)*tone;}
  float dither(){return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));}${CUT}`;
export const glsl = common;
/** 네 변이 이어지는 그림. 뒤집지 않고 되풀이한다 */
const loops = new Set(['grass', 'moss', 'tree-bark', 'pagoda-floor', 'ice-wall', 'buried-water', 'castle-stone', 'volcano-stone', 'white-stone', 'mist-stone', 'geode-stone', 'buried-stone']);

export interface Skin {
  /** 1이면 이미 빛이 그려진 그림이라 빛을 다시 셈하지 않는다 */
  flat?: boolean;
  /** 바깥 풍경이라 시간대의 빛깔과 공기를 입힌다 */
  outside?: boolean;
  /** 바탕 그림의 밝고 따뜻한 점(등불, 창)을 어두워도 남긴다 */
  ember?: number;
  /** 같은 그림을 여러 자리에 세워 한 번에 그린다(crowd()가 쓴다) */
  crowd?: boolean;
  /** 점으로 솎지 않고 부드럽게 비친다(김, 연기) */
  blend?: boolean;
  glow?: number;
  /** 바람에 흔들리는 폭. 음수면 위가 매달려 아래가 흔들린다(커튼) */
  sway?: number;
}

export function hill(kit: Kit, art: ReturnType<typeof pictures>, native: DayPhase, reach = 160) {
  const phase = kit.phase ?? (kit.night ? 'evening' : 'morning');
  const night = phase === 'evening' ? 1 : 0;
  const canvas = kit.layer.querySelector('canvas')!;
  const own = signs[phase], base = signs[native];
  const grit = gritMap();
  const u = {
    time: { value: 0 }, grit: { value: grit },
    tone: { value: new V(...own.map((c, i) => (c / base[i]) ** (native === 'evening' ? .25 : .9)) as [number, number, number]) },
    sat: { value: phase === native ? 1 : phase === 'evening' ? .8 : .9 },
    haze: { value: rgb(hazes[phase]) }, reach: { value: reach }, thick: { value: .8 },
    amb: { value: new V(.5, .48, .58) }, sun: { value: new V(.7, .6, .44) }, sunDir: { value: new V(.5, .7, .5).normalize() },
    lamp: { value: new V() }, lampAt: { value: new V() }, fall: { value: .2 }, spokes: { value: new Vector2() },
  };
  if (night) { u.amb.value.set(.27, .3, .5); u.sun.value.set(.2, .25, .4); }
  if (phase === 'sunset') { u.amb.value.set(.5, .41, .5); u.sun.value.set(.86, .56, .32); }
  if (phase === 'dawn') { u.amb.value.set(.45, .43, .6); u.sun.value.set(.55, .45, .5); }

  const textures = new Map<string, Texture>();
  function texture(name: string) {
    let map = textures.get(name);
    if (!map) {
      map = cutout(new CanvasTexture(art.image(name) as unknown as HTMLCanvasElement));
      map.anisotropy = 4;
      map.wrapS = map.wrapT = loops.has(name) ? RepeatWrapping : MirroredRepeatWrapping;
      textures.set(name, map);
    }
    return map;
  }

  function skin(name: string, { flat = false, outside = false, ember = 0, glow = 0, sway = 0, crowd = false, blend = false }: Skin = {}) {
    const uniforms: Uniforms = {
      ...u, map: { value: texture(name) }, lit: { value: 1 }, glow: { value: glow }, ember: { value: ember }, sway: { value: sway },
      rim: { value: 0 }, tint: { value: new V(1, 1, 1) }, alpha: { value: 1 }, px: { value: new Vector2(1 / 256, 1 / 256) },
    };
    const image = art.image(name);
    (uniforms.px.value as Vector2).set(1.5 / image.width, 1.5 / image.height);
    return new ShaderMaterial({
      uniforms, side: DoubleSide, transparent: blend, depthWrite: !blend, alphaToCoverage: !blend,
      defines: { ...(blend && { BLEND: 1 }), ...(flat && { FLAT: 1 }), ...(outside && { OUTSIDE: 1 }), ...(crowd && { CROWD: 1 }) },
      vertexShader: `
        attribute vec3 paint;
        #ifdef CROWD
          attribute vec3 spot;
        #endif
        uniform float sway,time;
        varying vec2 v;varying vec3 c,n,w;
        void main(){
          v=uv;
          #ifdef FLAT
            c=vec3(1.);
          #else
            c=paint;
          #endif
          vec3 p=position;
          #ifdef CROWD
            vec3 to=cameraPosition-spot;vec3 side=normalize(vec3(to.z,0.,-to.x));
            p=spot+side*(position.x+sway*uv.y*uv.y*sin(time*1.7+spot.x*3.))+vec3(0.,position.y,0.);
          #else
          if(sway>=0.)p.x+=sway*uv.y*uv.y*sin(time*1.7+modelMatrix[3].x*3.);
          else{float k=(1.-uv.y)*(1.-uv.y);p.x-=sway*k*(sin(time*3.1+uv.y*3.)+.4*sin(time*7.3+uv.x*4.));p.z-=sway*k*2.*sin(time*4.3+uv.x*5.+uv.y*4.);}
          #endif
          vec4 q=modelMatrix*vec4(p,1.);
          w=q.xyz;n=mat3(modelMatrix)*normal;
          gl_Position=projectionMatrix*viewMatrix*q;
        }`,
      fragmentShader: `${common}
        uniform sampler2D map;uniform vec3 haze,amb,sun,sunDir,lamp,lampAt,tint;uniform vec2 spokes,px;
        uniform float reach,thick,fall,lit,glow,ember,rim,alpha;
        varying vec2 v;varying vec3 c,n,w;
        void main(){
          vec4 t=cut(map,v);
          float edge=0.;
          if(rim>0.){
            float a=min(min(texture2D(map,v+vec2(px.x,0.)).a,texture2D(map,v-vec2(px.x,0.)).a),min(texture2D(map,v+vec2(0.,px.y)).a,texture2D(map,v-vec2(0.,px.y)).a));
            edge=(1.-a)*rim;
          }
          float seen=edgeOf(t.a,.5);
          #ifdef BLEND
            if(seen<=0.)discard;
          #else
            // 옅은 것은 점마다 덮는 몫을 흩어 고르게 비친다
            if(alpha<1.)seen*=clamp(alpha+(dither()-.5)*.25,0.,1.);
            if(seen<=0.)discard;
          #endif
          vec3 k=t.rgb*c*tint;
          vec3 eye=w-cameraPosition;float d=length(eye);
          #ifndef FLAT
            vec3 m=normalize(n),face=cross(dFdx(w),dFdy(w));if(dot(m,face)*dot(face,eye)>0.)m=-m;
            vec3 l=lampAt-w;float r=length(l);l/=r;
            float s=max(0.,dot(m,sunDir)),a=max(0.,dot(m,l)*.75+.25)/(1.+r*r*fall);
            if(spokes.x>0.)a*=.62+.38*smoothstep(-.25,.3,cos(spokes.x*(atan(w.x-lampAt.x,w.z-lampAt.z)-spokes.y)));
            k*=amb+sun*s+lamp*a;
          #endif
          k*=lit;
          #ifdef OUTSIDE
            k=grade(k);
            k=mix(k,haze,thick*(1.-exp(-d/reach)));
          #endif
          float fire=smoothstep(.34,.56,t.r-t.b)*smoothstep(.58,.76,t.g);
          k=mix(k,t.rgb,fire*ember);
          k+=t.rgb*c*glow+vec3(1.,.83,.46)*edge;
          #ifdef BLEND
            gl_FragColor=vec4(k,alpha*seen);
          #else
            gl_FragColor=vec4(k,seen);
          #endif
        }`,
    });
  }

  /** 먼 겹. 그림 한 장을 arc(라디안) 너비로 둥글게 두르고 양옆은 거울처럼 잇는다 */
  function dome(name: string, { arc = 2, lift = 0, other }: { arc?: number; lift?: number; other?: string } = {}) {
    const image = art.image(name);
    const uniforms: Uniforms = {
      time: u.time, tone: u.tone, sat: u.sat, haze: u.haze, map: { value: texture(name) }, next: { value: texture(other ?? name) }, mixed: { value: 0 },
      span: { value: new Vector2(1 / arc, image.width / image.height / arc) }, lift: { value: lift }, turn: { value: 0 },
      blur: { value: Math.max(0, Math.log2(image.width / 1152)) }, stars: { value: night }, storm: { value: 0 }, veil: { value: 0 }, plain: { value: 0 },
    };
    const mesh = new Mesh(new SphereGeometry(200, 24, 16), new ShaderMaterial({
      uniforms, side: DoubleSide, depthWrite: false,
      // 가장 먼 깊이에 마지막으로 그려 앞의 것에 가린 자리는 셈하지 않는다
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w*.999999;}`,
      fragmentShader: `${common}
        uniform sampler2D map,next;uniform vec2 span;uniform vec3 haze;uniform float lift,turn,stars,storm,veil,mixed,plain,blur;
        varying vec3 ray;
        vec3 look(sampler2D m,vec2 p){
          vec3 c=texture2D(m,vec2(p.x,clamp(p.y,.004,.996))).rgb;
          // 그림보다 높은 데는 세로줄이 서지 않게 넓게 고른 하늘빛으로 옮아간다
          if(p.y>.9)c=mix(c,mix(textureLod(m,vec2(p.x,.97),5.+blur).rgb,textureLod(m,vec2(p.x,.93),8.+blur).rgb,smoothstep(.95,1.12,p.y)),smoothstep(.9,1.,p.y));
          else if(p.y<.1)c=mix(c,textureLod(m,vec2(p.x,.03),5.+blur).rgb,smoothstep(.1,0.,p.y));
          return c;
        }
        void main(){
          vec3 r=normalize(ray);
          float a=atan(r.x,-r.z)+turn,h=r.y/length(r.xz)+lift;
          vec2 p=vec2(.5+a*span.x,.5+h*span.y);
          vec3 c=look(map,p);
          if(mixed>0.)c=mix(c,look(next,p),mixed);
          c=mix(grade(c),c,plain);
          float bright=dot(c,vec3(.33));
          if(stars>0.&&h>.02){
            vec2 g=vec2(a,atan(h))*58.;vec2 i=floor(g),f=fract(g)-.5;
            float s=hash(i);
            f-=(vec2(hash(i+3.),hash(i+7.))-.5)*.6;
            float dotted=smoothstep(1.,.35,length(f)/(.06+.07*hash(i+11.)));
            c+=stars*step(.86,s)*dotted*(.55+.45*sin(time*(1.+s*2.)+s*90.))*vec3(.85,.9,1.)*smoothstep(.42,.16,bright)*smoothstep(.02,.2,h);
          }
          if(storm>0.&&h>-.02){
            vec2 q=vec2(a*3.4,h*7.);q.x+=time*.02;
            float m=noise(q)*.55+noise(q*2.3+time*.03)*.3+noise(q*5.1)*.15;
            m=m*.72+bright*.9+noise(q*13.)*.05;
            vec3 cloud=mix(vec3(.15,.18,.27),vec3(.56,.6,.68),smoothstep(.3,.95,m));
            c=mix(c,cloud,storm*smoothstep(-.02,.1,h)*.9);
          }
          c=mix(c,haze,veil*exp(-abs(h)*9.));
          gl_FragColor=vec4(c,1.);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 20;
    kit.scene.add(mesh);
    return uniforms;
  }

  /** 내려다본 땅. size는 그림 한 장의 폭(칸), near~far 사이에서 먼 겹에 스며든다. more는 색 k를 바꾸는 셰이더 몇 줄 */
  function ground(name: string, size: number, near: number, far: number, more = '', extra: Uniforms = {}) {
    const image = art.image(name);
    const uniforms: Uniforms = { ...u, map: { value: texture(name) }, size: { value: new Vector2(1 / size, image.width / image.height / size) }, fade: { value: new Vector2(near, far) }, slide: { value: new Vector2() }, ...extra };
    const mesh = new Mesh(new PlaneGeometry(far * 2.2, far * 2.2).rotateX(-Math.PI / 2), new ShaderMaterial({
      uniforms, transparent: true,
      vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `${common}
        uniform sampler2D map;uniform vec2 size,fade,slide;uniform vec3 haze;uniform float reach,thick;varying vec3 w;
        ${Object.entries(extra).map(([k, v]) => `uniform ${typeof v.value === 'number' ? 'float' : v.value instanceof V ? 'vec3' : v.value instanceof Vector2 ? 'vec2' : 'sampler2D'} ${k};`).join('')}
        void main(){
          float d=length(w-cameraPosition),r=length(w.xz-cameraPosition.xz);
          float seen=1.-smoothstep(fade.x,fade.y,r);if(seen<=0.)discard;
          vec2 p=(w.xz+slide)*size;
          vec3 k=texture2D(map,vec2(p.x,-p.y)).rgb;
          ${more}
          k=mix(grade(k),haze,thick*(1.-exp(-d/reach)));
          gl_FragColor=vec4(k,seen);
        }`,
    }));
    mesh.renderOrder = -5;
    kit.scene.add(mesh);
    return { mesh, uniforms, slide: uniforms.slide.value as Vector2 };
  }

  /** 오려 낸 그림. 발끝이 (x, y, z)에 선다 */
  const sheet = new PlaneGeometry(1, 1).translate(0, .5, 0), middle = new PlaneGeometry(1, 1);
  function card(name: string, w: number, h: number, options: Skin & { middle?: boolean } = {}) {
    const mesh = new Mesh(options.middle ? middle : sheet, skin(name, { flat: true, outside: true, ...options }));
    mesh.scale.set(w, h, 1);
    return mesh;
  }
  /** 그림의 비율을 지켜 키만 준다 */
  function stand(name: string, h: number, at: V, options: Skin & { middle?: boolean } = {}) {
    const image = art.image(name), mesh = card(name, h * image.width / image.height, h, options);
    mesh.position.copy(at);
    kit.scene.add(mesh);
    return mesh;
  }

  /** 오려 낸 그림을 줄마다 둥글게 부풀린 앞면(종, 등불, 기둥). 발끝이 원점이고 빛은 둥근 면대로 받는다. soft: 두께를 위아래 몇 줄과 고르게 섞는다 */
  function puff(name: string, h: number, { depth = 1, rows = 34, seg = 10, soft = 0, ...options }: Skin & { depth?: number; rows?: number; seg?: number; soft?: number } = {}) {
    const image = art.image(name), { width: iw, height: ih } = image, k = h / ih, draw = document.createElement('canvas');
    draw.width = iw; draw.height = ih;
    const ctx = draw.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image as CanvasImageSource, 0, 0);
    const data = ctx.getImageData(0, 0, iw, ih).data, pos: number[] = [], uv: number[] = [], index: number[] = [];
    let left = iw / 2, right = iw / 2;
    const lines: [number, number, number][] = [];
    for (let j = 0; j <= rows; j++) {
      const row = Math.min(ih - 1, Math.round(ih * (1 - j / rows)));
      let l = iw, r = -1;
      for (let x = 0; x < iw; x++) if (data[(row * iw + x) * 4 + 3] > 128) { l = Math.min(l, x); r = x; }
      if (r >= l) { left = l; right = r + 1; }
      lines.push([row, (left + right) / 2, (right - left) / 2]);
    }
    for (let j = 0; j <= rows; j++) {
      const [row, mid, half] = lines[j], near = lines.slice(Math.max(0, j - soft), j + soft + 1), thick = near.reduce((n, l) => n + l[2], 0) / near.length;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg - .5) * Math.PI, x = mid + Math.sin(a) * half;
        pos.push((x - iw / 2) * k, (ih - row) * k, Math.cos(a) * thick * k * depth);
        uv.push(x / iw, 1 - row / ih);
        if (j < rows && i < seg) { const o = j * (seg + 1) + i; index.push(o, o + 1, o + seg + 2, o, o + seg + 2, o + seg + 1); }
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setAttribute('paint', new Float32BufferAttribute(pos.map(() => 1), 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return new Mesh(geo, skin(name, options));
  }

  /** 화면의 한 점(-1~1)에서 나간 눈길이 z = depth 면과 만나는 곳 */
  function reachTo(p: Vector2, depth: number, out = new V()) {
    out.set(p.x, p.y, .5).unproject(kit.camera).sub(kit.camera.position);
    return out.multiplyScalar((depth - kit.camera.position.z) / out.z).add(kit.camera.position);
  }

  /** 같은 그림을 여러 자리에(나무, 바위). 늘 이쪽으로 돌아서고 한 번에 그린다. at: 발끝, h: 키, flip: 좌우 뒤집기 */
  function crowd(name: string, items: { at: V; h: number; flip?: boolean }[], options: Skin = {}) {
    const image = art.image(name), ratio = image.width / image.height, pos: number[] = [], uv: number[] = [], spot: number[] = [];
    for (const { at, h, flip } of [...items].sort((a, b) => a.at.lengthSq() - b.at.lengthSq())) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      pos.push((x - .5) * h * ratio, y * h, 0);
      uv.push(flip ? 1 - x : x, y);
      spot.push(at.x, at.y, at.z);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setAttribute('spot', new Float32BufferAttribute(spot, 3));
    const mesh = new Mesh(geo, skin(name, { flat: true, outside: true, ...options, crowd: true }));
    mesh.frustumCulled = false;
    kit.scene.add(mesh);
    return mesh;
  }

  /** 그림 한 장(여러 칸)을 수백 자리에 한 번에 그린다(잎, 물고기, 새). 자리는 매번 spot·pose에 적고 push()로 올린다 */
  function flock(name: string, count: number, cols: number, rows: number, { outside = true, wag = 0 } = {}) {
    const image = art.image(name), wide = image.width / cols / (image.height / rows), geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.instanceCount = count;
    // spot: 자리와 키, pose: 도는 각, 좌우(-1~1), 칸, 누운 정도(0 이쪽을 봄, 1 바닥에 누움)
    const spot = new InstancedBufferAttribute(new Float32Array(count * 4), 4), pose = new InstancedBufferAttribute(new Float32Array(count * 4), 4), lit = new InstancedBufferAttribute(new Float32Array(count).fill(1), 1);
    for (const a of [spot, pose, lit]) a.setUsage(DynamicDrawUsage);
    geo.setAttribute('spot', spot); geo.setAttribute('pose', pose); geo.setAttribute('lit', lit);
    const uniforms: Uniforms = { ...u, map: { value: texture(name) }, grid: { value: new Vector2(cols, rows) }, wide: { value: wide }, wag: { value: wag }, out_: { value: outside ? 1 : 0 }, glow: { value: 0 } };
    const mesh = new Mesh(geo, new ShaderMaterial({
      uniforms, side: DoubleSide, alphaToCoverage: true,
      vertexShader: `attribute vec4 spot,pose;attribute float lit;uniform vec2 grid;uniform float wide,wag,time;varying vec2 v;varying float k,d;
        void main(){
          vec2 p=vec2(position.x*wide,position.y)*spot.w;p.y+=wag*spot.w*sin(time*11.+spot.x*9.+position.x*4.)*(.5-position.x);
          p.x*=pose.y;float c=cos(pose.x),s=sin(pose.x);p=mat2(c,s,-s,c)*p;
          vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          right=normalize(mix(right,vec3(1.,0.,0.),pose.w));up=normalize(mix(up,vec3(0.,.12,-1.),pose.w));
          vec4 q=viewMatrix*vec4(spot.xyz+right*p.x+up*p.y,1.);d=-q.z;k=lit;gl_Position=projectionMatrix*q;
          v=vec2((mod(pose.z,grid.x)+position.x+.5)/grid.x,1.-(floor(pose.z/grid.x)+.5-position.y)/grid.y);
        }`,
      fragmentShader: `${common}uniform sampler2D map;uniform vec3 haze;uniform float reach,thick,out_,glow;varying vec2 v;varying float k,d;
        void main(){vec4 t=cut(map,v);float seen=edgeOf(t.a,.5);if(seen<=0.)discard;vec3 c=t.rgb*k;if(out_>.5)c=mix(grade(c),haze,thick*(1.-exp(-d/reach)));gl_FragColor=vec4(c+t.rgb*glow,seen);}`,
    }));
    mesh.frustumCulled = false;
    kit.scene.add(mesh);
    return { mesh, uniforms, spot: spot.array as Float32Array, pose: pose.array as Float32Array, lit: lit.array as Float32Array, push() { spot.needsUpdate = pose.needsUpdate = lit.needsUpdate = true; } };
  }

  /** 둥근 빛무리. 늘 이쪽을 본다 */
  function glow(color: number, size: number, at = new V(), into: Object3D = kit.scene, squash = 1) {
    const uniforms: Uniforms = { color: { value: rgb(color) }, power: { value: 1 }, size: { value: new Vector2(size, size * squash) } };
    const mesh = new Mesh(middle, new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `uniform vec2 size;varying vec2 v;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*size;p.z+=min(.3,-p.z*.04);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform vec3 color;uniform float power;varying vec2 v;
        void main(){float a=max(0.,1.-length(v));a*=a;gl_FragColor=vec4(color*a*power,a);}`,
    }));
    mesh.frustumCulled = false;
    mesh.position.copy(at);
    into.add(mesh);
    return Object.assign(mesh, { power: uniforms.power as IUniform<number>, span: uniforms.size.value as Vector2 });
  }

  /** 떠다니는 점(먼지, 눈, 물방울). 상자 안에서 끝없이 돈다 */
  function motes(count: number, box: V, o: { at?: V; speed?: V; sway?: number; size?: number; color?: number; alpha?: number; add?: boolean; name?: string; follow?: boolean } = {}) {
    const rand = seed(count * 7 + 31), pos: number[] = [];
    for (let i = 0; i < count; i++) pos.push(rand(), rand(), rand());
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    const uniforms: Uniforms = {
      time: u.time, box: { value: box }, at: { value: o.at ?? new V() }, drift: { value: new V() }, sway: { value: o.sway ?? .3 },
      size: { value: o.size ?? .03 }, tall, color: { value: rgb(o.color ?? 0xffffff) }, alpha: { value: o.alpha ?? .8 },
      map: { value: o.name ? texture(o.name) : null },
    };
    const speed = o.speed ?? new V();
    const points = new Points(geo, new ShaderMaterial({
      uniforms, transparent: true, depthWrite: false, blending: o.add ? AdditiveBlending : NormalBlending,
      defines: { ...(o.name && { PICTURE: 1 }) },
      vertexShader: `uniform float time,size,tall,sway;uniform vec3 box,at,drift;varying float k;varying float spin;
        void main(){
          vec3 p=mod(position*box+drift+sway*vec3(sin(time*.7+position.y*40.),sin(time*.5+position.x*37.),cos(time*.6+position.z*33.)),box)-box*.5+at;
          vec4 q=viewMatrix*vec4(p,1.);
          k=smoothstep(.15,.9,-q.z);spin=sin(time+position.x*50.)*.6;
          gl_Position=projectionMatrix*q;
          gl_PointSize=clamp(size*(.6+.8*position.z)*projectionMatrix[1][1]*tall*.5/max(.1,-q.z),1.5,tall*.22);
        }`,
      fragmentShader: `${CUT}uniform vec3 color;uniform float alpha;uniform sampler2D map;varying float k;varying float spin;
        void main(){
          #ifdef PICTURE
            vec2 p=gl_PointCoord-.5;p=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p*1.3+.5;
            if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)discard;
            vec4 t=cut(map,vec2(p.x,1.-p.y));float seen=edgeOf(t.a,.4);if(seen<=0.)discard;
            gl_FragColor=vec4(t.rgb*color,alpha*k*seen);
          #else
            float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
            gl_FragColor=vec4(color,alpha*k*smoothstep(1.,.6,r));
          #endif
        }`,
    }));
    points.frustumCulled = false;
    kit.scene.add(points);
    moving.push(dt => {
      (uniforms.drift.value as V).addScaledVector(speed, dt);
      if (o.follow) (uniforms.at.value as V).copy(kit.camera.position);
    });
    return { points, uniforms, speed };
  }

  // 손: 잡을 것을 누르면 그것이, 아니면 둘러보기(공통 틀)가 움직인다
  interface Hold { down?(at: V, p: Vector2): void; move?(dx: number, dy: number, p: Vector2): void; up?(tapped: boolean, p: Vector2): void }
  const holds: [Object3D | null, Hold][] = [];
  const ray = new Raycaster(), finger = new Vector2();
  ray.layers.enable(1);
  let held: { id: number; hold: Hold; x: number; y: number; far: number } | undefined;
  let touched = false, facing: { yaw: number; pitch: number } | undefined;
  const spot = (e: PointerEvent) => finger.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2).clone();
  function find(p: Vector2) {
    ray.setFromCamera(p, kit.camera);
    const hits = ray.intersectObjects(holds.flatMap(([o]) => o && o.visible ? [o] : []));
    for (const hit of hits) {
      let o: Object3D | null = hit.object;
      while (o) {
        const found = holds.find(h => h[0] === o);
        if (found) return { hold: found[1], at: hit.point };
        o = o.parent;
      }
    }
    const rest = holds.find(h => !h[0]);
    return rest && { hold: rest[1], at: ray.ray.at(10, new V()) };
  }
  const { onpointerdown, onpointermove, onpointerup } = canvas;
  let hover = 0;
  canvas.onpointerdown = e => {
    touched = true;
    if (held) return;
    const p = spot(e), hit = find(p);
    if (!hit) { onpointerdown?.call(canvas, e); return; }
    canvas.setPointerCapture(e.pointerId);
    held = { id: e.pointerId, hold: hit.hold, x: e.clientX, y: e.clientY, far: 0 };
    hit.hold.down?.(hit.at, p);
  };
  canvas.onpointermove = e => {
    if (held?.id === e.pointerId) {
      const dx = (e.clientX - held.x) / innerHeight, dy = (e.clientY - held.y) / innerHeight;
      held.x = e.clientX; held.y = e.clientY;
      held.far += Math.hypot(dx, dy) * innerHeight;
      held.hold.move?.(dx, dy, spot(e));
      return;
    }
    if (!held) onpointermove?.call(canvas, e);
    if (e.pointerType === 'mouse' && !e.buttons && performance.now() - hover > 60) {
      hover = performance.now();
      canvas.style.cursor = find(spot(e)) ? 'grab' : '';
    }
  };
  canvas.onpointerup = e => {
    if (held?.id !== e.pointerId) { if (!held) onpointerup?.call(canvas, e); return; }
    const { hold, far } = held;
    held = undefined;
    hold.up?.(far < 9, spot(e));
  };
  canvas.onpointercancel = e => {
    if (held?.id !== e.pointerId) return;
    const { hold } = held;
    held = undefined;
    hold.up?.(false, finger);
  };
  /** 보이지 않는 잡는 자리. 1번 층이라 그리지 않는다 */
  function handle(w: number, h: number, d = .1) {
    const mesh = new Mesh(new SphereGeometry(.5, 6, 4));
    mesh.layers.set(1);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  // 소리: 파일 없이 잡음과 음으로 만든다. 처음 누른 뒤에만 나고 게임의 효과음 크기를 따른다
  let hiss: AudioBuffer | undefined;
  const live = new Set<() => void>();
  function noise(type: BiquadFilterType, freq: number, q = .7) {
    let gain: GainNode | undefined, filter: BiquadFilterNode | undefined;
    return (level: number, f = freq) => {
      const out = touched ? sound.synth() : null;
      if (!out) return;
      const { ctx } = out;
      if (!gain) {
        if (level <= 0) return;
        if (!hiss) {
          hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
          const data = hiss.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        const source = ctx.createBufferSource();
        source.buffer = hiss;
        source.loop = true;
        filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.Q.value = q;
        filter.frequency.value = f;
        gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(filter).connect(gain).connect(out.tone);
        source.start(0, Math.random() * 2);
        const node = gain;
        live.add(() => { node.gain.setTargetAtTime(0, ctx.currentTime, .08); source.stop(ctx.currentTime + .5); });
      }
      gain.gain.setTargetAtTime(level, ctx.currentTime, .12);
      filter!.frequency.setTargetAtTime(f, ctx.currentTime, .12);
    };
  }
  function note(freq: number, { to = freq, long = .4, gain = .12, wave = 'sine' as OscillatorType, delay = 0, rise = .01 } = {}) {
    const out = touched ? sound.synth() : null;
    if (!out) return;
    const { ctx, tone } = out, at = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + long);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + rise);
    env.gain.exponentialRampToValueAtTime(.0001, at + long);
    osc.connect(env).connect(tone);
    osc.start(at);
    osc.stop(at + long + .02);
  }
  function bell(freq: number, gain = .1, delay = 0) {
    [1, 2.76, 5.4].forEach((k, i) => note(freq * k, { long: 2.2 / (i + 1), gain: gain / (i * 1.6 + 1), delay }));
  }

  const moving: ((dt: number) => void)[] = [];
  let joined = false;
  return {
    phase, night, u, skin, texture, dome, ground, crowd, flock, card, stand, puff, reachTo, glow, motes, handle, noise, note, bell, canvas,
    grab(object: Object3D | null, hold: Hold) { holds.push([object, hold]); },
    get holding() { return !!held; },
    get touched() { return touched; },
    /** 화면에 손을 대지 않고 장면이 스스로 손짓할 때: 손댄 것으로 쳐서 소리를 낸다 */
    touch() { touched = true; },
    /** 스스로 하는 동안 고개를 그쪽으로 돌린다. 손을 대면 그만둔다 */
    face(yaw = 0, pitch = 0) { facing = { yaw, pitch }; },
    /** 둘러보기의 끝과 화각을 맞춘다. 폭이 좁은 화면에서도 wide(도)만큼은 옆으로 보인다. turn, nod, roll은 탄 것이 움직이는 고개 */
    look(yaw: [number, number], pitch: [number, number], tall: number, wide: number, turn = 0, nod = 0, roll = 0) {
      const { camera } = kit;
      kit.yaw = clamp(kit.yaw, ...yaw);
      kit.pitch = clamp(kit.pitch, ...pitch);
      camera.rotation.set(kit.pitch + nod, kit.yaw + turn, roll, 'YXZ');
      const fov = Math.max(tall, Math.atan(Math.tan(wide * Math.PI / 360) / camera.aspect) * 360 / Math.PI);
      if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    },
    update(dt: number) {
      if (!joined) {
        // noise()를 쓰는데 u를 물려받지 않은 재질
        joined = true;
        kit.scene.traverse(o => {
          const m = (o as Mesh).material as ShaderMaterial | undefined;
          if (m?.uniforms && !m.uniforms.grit && m.fragmentShader.includes('sampler2D grit')) m.uniforms.grit = u.grit;
        });
      }
      if (held) facing = undefined;
      if (facing) {
        const { yaw, pitch } = facing;
        kit.yaw = ease(kit.yaw, yaw, 4, dt);
        kit.pitch = ease(kit.pitch, pitch, 4, dt);
        if (Math.abs(kit.yaw - yaw) + Math.abs(kit.pitch - pitch) < .004) facing = undefined;
      }
      u.time.value += dt * kit.motion;
      for (const move of moving) move(dt * kit.motion);
    },
    dispose() {
      canvas.style.cursor = '';
      live.forEach(stop => stop());
      textures.forEach(map => map.dispose());
      grit.dispose();
      sheet.dispose();
      middle.dispose();
    },
  };
}
export type Hill = ReturnType<typeof hill>;

interface Bits { pos: number[]; nor: number[]; uv: number[]; col: number[] }
interface Look { tint?: number | V; scale?: number; turn?: boolean; q?: Quaternion; bevel?: number; shift?: number }

/** 단순한 모형에 정면 그림을 입힌다. 무늬가 같은 것은 한 번에 그린다. scale은 1칸에 그림이 몇 번 도는지 */
export class Solid {
  private bits = new Map<string, Bits>();
  private count = 0;
  /** 다음에 더하는 것들의 자리 */
  at = new Matrix4();
  private tri(name: string, p: V[], uv: number[][], col: V[], round?: V[]) {
    let b = this.bits.get(name);
    if (!b) this.bits.set(name, b = { pos: [], nor: [], uv: [], col: [] });
    const q = p.map(v => v.clone().applyMatrix4(this.at));
    const flat = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
    for (let i = 0; i < 3; i++) {
      const n = round ? round[i].clone().transformDirection(this.at) : flat;
      b.pos.push(q[i].x, q[i].y, q[i].z);
      b.nor.push(n.x, n.y, n.z);
      b.uv.push(uv[i][0], uv[i][1]);
      b.col.push(col[i].x, col[i].y, col[i].z);
    }
  }
  /** 왼아래, 오른아래, 오른위, 왼위 */
  quad(name: string, p: V[], uv = [0, 0, 1, 1], tint: number | V = 1, low: number | V = tint, round?: V[]) {
    const c = (t: number | V) => typeof t === 'number' ? new V(t, t, t) : t;
    const a = c(low), b = c(tint), at = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
    this.tri(name, [p[0], p[1], p[2]], [at[0], at[1], at[2]], [a, a, b], round && [round[0], round[1], round[2]]);
    this.tri(name, [p[0], p[2], p[3]], [at[0], at[2], at[3]], [a, b, b], round && [round[0], round[2], round[3]]);
  }
  box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, { tint = 1, scale = 1, turn = false, q = new Quaternion(), bevel = Math.min(w, h, d) * .14, shift }: Look = {}) {
    const o = shift ?? (this.count++ * .37) % 1, half = [w / 2, h / 2, d / 2], c = typeof tint === 'number' ? new V(tint, tint, tint) : tint;
    const place = (v: number[]) => new V(v[0], v[1], v[2]).applyQuaternion(q).add(new V(x, y, z));
    const edge = c.clone().multiplyScalar(1.22);
    for (let a = 0; a < 3; a++) {
      const i = (a + 1) % 3, j = (a + 2) % 3;
      for (const s of [-1, 1]) {
        const p = (u: number, v: number) => { const k = [0, 0, 0]; k[a] = half[a] * s; k[i] = u * (half[i] - bevel); k[j] = v * (half[j] - bevel); return place(k); };
        const U = half[i] * 2 * scale, W = half[j] * 2 * scale;
        // 세로가 그림의 세로가 되게: 옆면(x)은 i=y, 위(y)는 i=z, 앞(z)은 i=x
        const flip = (a === 0) !== turn;
        const face = [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], uv = flip ? [[o, 0], [o, U], [o + W, U], [o + W, 0]] : [[o, 0], [o + U, 0], [o + U, W], [o, W]];
        this.tri(name, [face[0], face[1], face[2]], [uv[0], uv[1], uv[2]], [c, c, c]);
        this.tri(name, [face[0], face[2], face[3]], [uv[0], uv[2], uv[3]], [c, c, c]);
      }
      // 깎은 모서리
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const e = (v: number, side: number) => { const k = [0, 0, 0]; k[a] = v * (half[a] - bevel); k[i] = s * (half[i] - (side ? bevel : 0)); k[j] = t * (half[j] - (side ? 0 : bevel)); return place(k); };
        const L = half[a] * 2 * scale;
        this.quad(name, [e(-1, 0), e(1, 0), e(1, 1), e(-1, 1)], [o, .1, o + L, .1 + bevel * scale], edge);
      }
    }
  }
  /** 두 점을 잇는 각재 */
  beam(name: string, a: V, b: V, w: number, d = w, look: Look = {}) {
    const dir = b.clone().sub(a), q = new Quaternion().setFromUnitVectors(new V(0, 1, 0), dir.clone().normalize()), m = a.clone().lerp(b, .5);
    this.box(name, m.x, m.y, m.z, w, dir.length(), d, { ...look, q });
  }
  /** 점을 따라가는 둥근 줄(밧줄, 난간, 테) */
  tube(name: string, path: V[], r: number | ((t: number) => number), { sides = 6, tint = 1, scale = 1, closed = false }: { sides?: number; tint?: number; scale?: number; closed?: boolean } = {}) {
    const rings: V[][] = [], rounds: V[][] = [], n = path.length;
    sides = Math.max(sides, 10);
    let long = 0;
    const v: number[] = [];
    let up = new V(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const dir = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)].clone().sub(path[closed ? (i + n - 1) % n : Math.max(0, i - 1)]).normalize();
      if (Math.abs(dir.dot(up)) > .97) up = new V(1, 0, 0);
      const side = dir.clone().cross(up).normalize();
      up = side.clone().cross(dir).normalize();
      const radius = typeof r === 'number' ? r : r(i / (n - 1));
      rounds.push(Array.from({ length: sides }, (_, k) => {
        const a = k / sides * Math.PI * 2;
        return side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      }));
      rings.push(rounds[i].map(r => path[i].clone().addScaledVector(r, radius)));
      if (i) long += path[i].distanceTo(path[i - 1]);
      v.push(long * scale);
    }
    // 이어 붙인 고리는 무늬가 맞물리게 길이를 정수로 맞춘다
    const whole = closed ? (long + path[0].distanceTo(path[n - 1])) * scale : 1, fit = closed ? Math.max(1, Math.round(whole)) / whole : 1;
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < sides; k++) {
      const j = (i + 1) % n, l = (k + 1) % sides;
      this.quad(name, [rings[i][k], rings[i][l], rings[j][l], rings[j][k]], [k / sides, v[i] * fit, (k + 1) / sides, i + 1 === n ? whole * fit : v[j] * fit], tint, tint, [rounds[i][k], rounds[i][l], rounds[j][l], rounds[j][k]]);
    }
  }
  /** 옆모습 [반지름, 높이]를 돌려 깎는다 */
  lathe(name: string, line: [number, number][], { seg = 20, from = 0, to = Math.PI * 2, around: times = 4, up = 1, tint = 1, smoothTint }: { seg?: number; from?: number; to?: number; around?: number; up?: number; tint?: number; smoothTint?: (i: number) => number } = {}) {
    seg = Math.max(seg, Math.ceil((line.some(([r]) => r > .2) ? 36 : 20) * (to - from) / Math.PI / 2));
    // 옆모습이 크게 꺾이는 데는 모서리를 남기고 나머지는 이어진 면으로 빛을 받는다
    const dirs = line.slice(1).map(([r, y], i) => { const a = r - line[i][0], b = y - line[i][1], n = Math.hypot(a, b) || 1; return [b / n, -a / n]; });
    const lean = (i: number, end: number) => {
      const own = dirs[i], other = dirs[i + (end ? 1 : -1)];
      return other && own[0] * other[0] + own[1] * other[1] > .6 ? [own[0] + other[0], own[1] + other[1]] : own;
    };
    const facing = (i: number, end: number, k: number) => { const a = from + (to - from) * k / seg, [r, y] = lean(i, end); return new V(-Math.sin(a) * r, y, -Math.cos(a) * r).normalize(); };
    const p = (i: number, k: number) => { const a = from + (to - from) * k / seg; return new V(-Math.sin(a) * line[i][0], line[i][1], -Math.cos(a) * line[i][0]); };
    let v = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const next = v + Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]) * up;
      for (let k = 0; k < seg; k++)
        this.quad(name, [p(i, k), p(i, k + 1), p(i + 1, k + 1), p(i + 1, k)], [k / seg * times, v, (k + 1) / seg * times, next], tint * (smoothTint?.(i) ?? 1), tint * (smoothTint?.(i) ?? 1), [facing(i, 0, k), facing(i, 0, k + 1), facing(i, 1, k + 1), facing(i, 1, k)]);
      v = next;
    }
  }
  group(place: Hill, options: Record<string, Skin> = {}) {
    const g = new Group();
    for (const [name, b] of this.bits) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(b.pos, 3));
      geo.setAttribute('normal', new Float32BufferAttribute(b.nor, 3));
      geo.setAttribute('uv', new Float32BufferAttribute(b.uv, 2));
      geo.setAttribute('paint', new Float32BufferAttribute(b.col, 3));
      g.add(new Mesh(geo, place.skin(name, options[name])));
    }
    this.bits.clear();
    return g;
  }
}
