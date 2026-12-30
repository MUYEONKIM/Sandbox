import {
  BoxGeometry, CanvasTexture, BufferGeometry, Color, CylinderGeometry, Group, IcosahedronGeometry,
  InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 as V, SRGBColorSpace,
} from 'three';
import type { Kit } from '../viewer';

export const cream = 0xffe4b1, red = 0xb82f26, teal = 0x197274, gold = 0xffb342, iron = 0x403441;
export const tau = Math.PI * 2;
export const yAxis = new V(0,1,0);
export const turn = (a: number) => new Quaternion().setFromAxisAngle(yAxis,a);
export function seed(n: number) {
  return () => ((n = Math.imul(n,1664525) + 1013904223 >>> 0) / 4294967296);
}

// 같은 지점의 땅, 세운 그림, 입체 모형이 같은 만큼 멀어지도록 픽셀마다 거리를 잰다.
export const fogGLSL = `
  uniform float fog;
  float hazeAt(float distanceToEye) {
    return smoothstep(3.,165.,distanceToEye)*.84*fog;
  }`;

export function paint(kit: Kit) {
  const [sky,haze,sun,shade] = {
    morning: [0x348ad6,0xfff1db,0xffe2ac,0x8995b3],
    dawn: [0x383c89,0xf6bbc0,0xe4bccc,0x777fb1],
    sunset: [0x804e92,0xffb159,0xff9c46,0xae7390],
    evening: [0x050b28,0x384f88,0xb8998d,0x606ca3],
  }[kit.phase || (kit.night ? 'evening' : 'morning')];
  const rgb = (c: number) => ({value: new Color().setHex(c,SRGBColorSpace).convertLinearToSRGB()});
  const patterns=document.createElement('canvas');
  patterns.width=512;
  patterns.height=2560;
  const ctx=patterns.getContext('2d')!;
  ctx.scale(4,4);
  const rand=seed(823);
  for(let j=0;j<5;j++) {
    ctx.fillStyle='#666';ctx.fillRect(0,j*128,128,128);
    const w=[32,16,128,4,8][j],h=[16,12,24,4,8][j];
    for(let y=0;y<128;y+=h)for(let x=-w;x<128;x+=w) {
      const u=x+(y/h%2)*w/2,v=y+j*128;
      const value=190+rand()*56;
      ctx.fillStyle='rgb('+value+' '+value+' '+value+')';
      ctx.fillRect(u,v,w-1,h-1);
      ctx.fillStyle='#ffffff70';ctx.fillRect(u,v,w-1,2);
      if(j===2)for(let k=0;k<22;k++){
        ctx.fillStyle='#3c211824';ctx.fillRect(u+rand()*w,v+rand()*h,rand()*24,1);
      }
    }
  }
  ctx.fillStyle='#f6f9ff';ctx.fillRect(0,512,128,128);
  for(let i=0;i<1400;i++){
    ctx.fillStyle=rand()>.5?'#d1e3f5':'#ffffff';
    ctx.fillRect(rand()*128,512+rand()*128,2,2);
  }
  const pattern=new CanvasTexture(patterns);
  pattern.anisotropy=8;
  const uniforms = { fog:{value:1}, pattern:{value:pattern}, sky: rgb(sky), haze: rgb(haze), sun: rgb(sun), shade: rgb(shade) };
  const scale=kit.id.startsWith('fair-')?`
        vec3 span=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));
        vec2 size=abs(normal.y)>.94 ? span.xz :
          vec2(abs(normal.x)>.94 ? span.z : span.x,span.y);
        tile.xy*=max(vec2(.24),size*.25);
      `:'';
  const material=new ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform vec3 sun, shade;
      varying vec3 tint, v;varying vec3 tile;
      void main(){
        mat4 m=modelMatrix*instanceMatrix;
        vec3 p=(m*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(m)*normal);
        v=p-cameraPosition;
        float kind=instanceColor.g>instanceColor.r*1.65 ? 1. :
          instanceColor.r>.89 && instanceColor.g>.75 ? 0. : 2.;
        vec3 albedo=instanceColor;
        if(albedo.g>=2.){
          kind=floor(albedo.g/2.)-1.;
          albedo.g-=2.*(kind+1.);
        }
        tile=vec3(uv,kind);
        ${scale}
        if(instanceColor.r>1.1 || (length(m[1].xyz)<.18 && instanceColor.g<2.)) tile.z=-1.;
        float l=max(0.,dot(n,normalize(vec3(.7,.65,-.43))));
        vec3 light=shade*(.79+.21*n.y)+sun*l*.69;
        tint=albedo.r>1.1 ? albedo-vec3(1.,0.,0.) :
          albedo*light*(.91+.18*position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 tint,v;varying vec3 tile;
      uniform vec3 sky,haze,sun;uniform sampler2D pattern;
      ${fogGLSL}
      void main(){
        float d=length(v);
        vec3 c=tint;
        if(tint.b>2.){
          vec3 ray=v/d;
          c=mix(haze,sky,smoothstep(-.06,.7,ray.y));
          float h=max(0.,dot(ray,normalize(vec3(.7,${kit.phase==='sunset'?'.13':'.45'},-.43))));
          if(sun.g<.65 && sun.r>.98)c=mix(c,vec3(.34,.23,.51),.67*clamp(.5-ray.x*.65+ray.z*.4,0.,1.));
          c+=sun*(.38*pow(h,22.)+.9*smoothstep(.998,.999,h));
        } else {
          // 되풀이하는 이음매에서 흐린 겹이 뽑히지 않게 기울기를 따로 준다
          vec2 a=dFdx(tile.xy)*vec2(1.,.2),b=dFdy(tile.xy)*vec2(1.,.2);
          if(tile.z>=0.)c*=.38+.77*textureGrad(pattern,vec2(fract(tile.x),(4.-tile.z+.004+fract(tile.y)*.992)/5.),a,b).rgb;
          c=mix(c,haze,hazeAt(d));
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
  material.addEventListener('dispose',()=>pattern.dispose());
  return material;
}

export type Pattern = 'stone' | 'brick' | 'wood' | 'cloth' | 'snow';
type Shape = 'box' | 'post' | 'roof' | 'ball' | 'sky' | 'tube' | 'orb';
const shapes: Record<Shape, () => BufferGeometry> = {
  box: () => new BoxGeometry(),
  post: () => new CylinderGeometry(.5,.5,1,16),
  roof: () => new CylinderGeometry(.025,.5,1,16),
  ball: () => new IcosahedronGeometry(.5,2),
  tube: () => new CylinderGeometry(.5,.5,1,24),
  orb: () => new IcosahedronGeometry(.5,2),
  sky: () => new BoxGeometry().scale(-1,1,1),
};

export class Model {
  private batches = new Map<Shape, [Matrix4,Color][]>();
  constructor(private material: ShaderMaterial) {}
  add(shape: Shape, color: number, p: V, w: number, h: number, d: number, q = new Quaternion(), lit = false, pattern?: Pattern) {
    if (!this.batches.has(shape)) this.batches.set(shape,[]);
    const c = new Color(color).convertLinearToSRGB();
    if (pattern) c.g+=2+['stone','brick','wood','cloth','snow'].indexOf(pattern)*2;
    if (lit) c.r += 1;
    if (shape === 'sky') { c.b = 4; c.r = 2; }
    this.batches.get(shape)!.push([new Matrix4().compose(p,q,new V(w,h,d)), c]);
  }
  box(c: number,x: number,y: number,z: number,w: number,h: number,d: number,a=0,lit=false,pattern?:Pattern) {
    this.add('box',c,new V(x,y,z),w,h,d,turn(a),lit,pattern);
  }
  post(c: number,x: number,y: number,z: number,w: number,h: number,roof=false) {
    this.add(roof?'roof':'post',c,new V(x,y,z),w,h,w);
  }
  ball(c: number,x: number,y: number,z: number,w: number,lit=false) {
    this.add('ball',c,new V(x,y,z),w,w,w,undefined,lit);
  }
  beam(c: number,a: V,b: V,w: number,lit=false) {
    const q = new Quaternion().setFromUnitVectors(yAxis,b.clone().sub(a).normalize());
    this.add('box',c,a.clone().lerp(b,.5),w,a.distanceTo(b)+.01,w,q,lit);
  }
  group(distant=false) {
    const g = new Group();
    for (const [shape,items] of this.batches) {
      // 배경용 원기둥과 작은 전구는 가까운 부품처럼 잘게 나눌 필요가 없다.
      const geo = distant && shape==='ball' ? new IcosahedronGeometry(.5)
        : distant && (shape==='roof'||shape==='post') ? new CylinderGeometry(shape==='roof'?.025:.5,.5,1,8)
        : shapes[shape]();
      const mesh = new InstancedMesh(geo,this.material,items.length);
      items.forEach(([m,c],i) => { mesh.setMatrixAt(i,m); mesh.setColorAt(i,c); });
      g.add(mesh);
    }
    this.batches.clear();
    return g;
  }
}
