export const view = 'scope';
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute,
  Group, Line, LineBasicMaterial, Mesh, Points, RingGeometry, ShaderMaterial,
  SphereGeometry, SRGBColorSpace, Vector3 as V,
} from 'three';
import type { Kit } from '../viewer';
import { seed, tau } from '../kit/model';
import type { Task } from '../scenes';

const direction = (a:number,b:number,r=1) =>
  new V(-Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)).multiplyScalar(r);

function surface(kind: string) {
  const canvas = document.createElement('canvas');
  canvas.width=2048;
  canvas.height=1024;
  const ctx=canvas.getContext('2d')!;
  const rand=seed(573);
  ctx.scale(2,2);
  const moon=kind==='달';
  const colors=kind==='토성' ? ['#af8867','#ffebc5','#bea37c','#e6ca99','#fff0c4'] :
    ['#cf9875','#f9dbae','#b57252','#f5cfa6','#fae6c8','#b67e69','#fde8c2'];
  ctx.fillStyle=moon?'#cec8b7':colors[1];
  ctx.fillRect(0,0,1024,512);
  if(moon){
    ctx.translate(-512,0);
    for(const [x,y,w,h] of [[628,177,63,43],[726,219,52,59],[827,180,42,40],[683,320,45,27]]){
      for(let j=0;j<125;j++){
        ctx.fillStyle='#5c607521';
        ctx.beginPath();
        ctx.ellipse(x+(rand()-.5)*w*1.6,y+(rand()-.5)*h*1.7,w*(.18+rand()*.4),h*.4,-.35,0,tau);
        ctx.fill();
      }
    }
    for(let i=0;i<4500;i++){
      const x=512+rand()*1024,y=rand()*512,r=.5+rand()**9*7;
      ctx.fillStyle='#f9efd9a0';
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
      ctx.fillStyle='#767783bc';
      ctx.beginPath();ctx.arc(x-r*.19,y-r*.19,r*.83,0,tau);ctx.fill();
    }
    for(const [x,y] of [[787,372],[671,252]]){
      for(let j=0;j<84;j++){
        const a=rand()*tau,l=rand()**2*133+17;
        ctx.strokeStyle='#fffbe349';ctx.lineWidth=.4+rand();
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l*Math.cos(a),y+l*Math.sin(a));ctx.stroke();
      }
      ctx.fillStyle='#fffbe3';ctx.beginPath();ctx.arc(x,y,10,0,tau);ctx.fill();
      ctx.fillStyle='#7f7b73';ctx.beginPath();ctx.arc(x-1,y-2,7,0,tau);ctx.fill();
    }
  }else{
    for(let i=0;i<760;i++){
      const y=rand()*512;
      ctx.globalAlpha=.2+rand()*.5;
      ctx.fillStyle=colors[Math.floor(y/18+rand()*.7)%colors.length];
      ctx.beginPath();
      for(let x=0;x<=1024;x+=4) ctx.lineTo(x,y+2*Math.sin(x*.0307+y*.09)+.9*Math.sin(x*.0982+y));
      ctx.lineTo(1024,y+6);ctx.lineTo(0,y+6);ctx.fill();
    }
    if(kind==='목성') for(let j=0;j<12;j++){
      ctx.fillStyle=j%2?'#b24f31':'#efb580';
      ctx.beginPath();ctx.ellipse(780,305,41-j*3,22-j*1.5,-.1,0,tau);ctx.fill();
    }
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=8;
  return map;
}

function planet(name:string,r:number) {
  const group=new Group(), map=surface(name);
  const material=new ShaderMaterial({
    uniforms:{surface:{value:map}},
    vertexShader:`
      varying vec3 n; varying vec2 v;
      void main(){ n=normalMatrix*normal; v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`
      varying vec3 n; varying vec2 v; uniform sampler2D surface;
      void main(){
        vec3 N=normalize(n);
        float light=max(0.,dot(N,normalize(vec3(-.8,.42,.42))));
        vec3 c=texture2D(surface,v).rgb*(.025+light*1.18)+vec3(.022,.031,.064)*pow(1.-N.z,3.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const body=new Mesh(new SphereGeometry(r,72,48),material);
  group.add(body);
  if(name==='토성'){
    const ring=new Mesh(new RingGeometry(r*1.19,r*2.23,160), new ShaderMaterial({
      side: DoubleSide,transparent:true,
      vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;
        void main(){
          float d=length(v-.5)*2.;
          float w=fwidth(d);
          float a=.65+.11*sin(292.*d)*smoothstep(1.6,.5,w*292.)+.1*cos(510.*d)*smoothstep(1.6,.5,w*510.)+.12*sin(70.*d);
          a=mix(a,.06,smoothstep(.823-w,.823,d)*smoothstep(.852+w,.852,d));
          a*=mix(.29,1.,smoothstep(.643-w,.643+w,d))*mix(1.,.44,smoothstep(.97-w,.97+w,d));
          a*=smoothstep(1.,1.-2.*w,d)*smoothstep(.5336,.5336+2.*w,d);
          gl_FragColor=vec4(mix(vec3(.68,.49,.39),vec3(1.,.94,.79),a),a);
        }`,
    }));
    ring.rotation.x=-1.18;
    group.add(ring);
  }
  group.rotation.z=.32;
  return {group,map};
}

export function build(kit:Kit) {
  const {scene,camera,layer}=kit;
  scene.background=new Color(0x04091c);
  layer.classList.add('scope');
  const lens=document.createElement('div');
  lens.className='view3d-lens';
  const label=document.createElement('span');
  if (!kit.acted) lens.append(label);
  layer.insertBefore(lens,layer.querySelector('button'));
  const day=Math.floor((Date.now()+9*3600000)/86400000);
  const rand=seed(day);
  const names:{name:string;pos:V}[]=[];
  const textures:CanvasTexture[]=[];
  for(const [name,a,b,r] of [
    ['토성',.13,.055,.49],['목성',-.38,-.17,.65],['달',.51,-.16,.78],
  ] as const){
    const {group,map}=planet(name,r);
    textures.push(map);
    const pos=direction(a,b);
    group.position.copy(pos).multiplyScalar(12);
    group.quaternion.premultiply(camera.quaternion.clone().setFromUnitVectors(new V(0,0,-1),pos));
    scene.add(group);
    names.push({name,pos});
  }

  const positions:number[]=[], colors:number[]=[], sizes:number[]=[];
  function star(a:number,b:number,size:number,c:number,alpha:number) {
    positions.push(...direction(a,b,84).toArray());
    colors.push(((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255,alpha);
    sizes.push(size);
  }
  const normal=()=>rand()+rand()+rand()-1.5;
  const band=(a:number)=>Math.sin(a+.19)*.54+.012*Math.sin(a*23);
  for(let i=0;i<(kit.night?45500:26200);i++){
    const a=rand()*tau-Math.PI;
    const b=i%2?Math.asin(rand()*2-1):band(a)+normal()*.19;
    if(i%2===0 && Math.abs(b-band(a))<.014) continue;
    const color=[0xffb770,0x82b5ff,0xd9eaff,0xfffcff,0xff896f][i%5];
    star(a,b,.73+rand()**6*2.92,color,.58+rand()*.42);
    if(i%113===0) star(a,b,-12,color,.94);
  }
  for(let i=0;i<5600;i++){
    const a=rand()*tau-Math.PI;
    const b=normal()*.079;
    if(Math.abs(b)<.018) continue;
    star(a,band(a)+b,8+rand()*26,i%3?0x7189d7:0xedba9b,.063);
  }
  for(const [name,x,y,c,d] of [
    ['오리온 성운',-.21,.14,0xee709c,0x4896ff],['장미 성운',.33,.28,0xff6647,0xd53674],
  ] as const){
    names.push({name,pos:direction(x,y)});
    for(let j=0;j<48;j++){
      const cx=normal()*.07,cy=cx*.46+normal()*.039;
      for(let i=0;i<37;i++){
        const dx=cx+normal()*.036,dy=cy+normal()*.022;
        if(Math.abs(dy-.015*Math.sin(74*dx)-.023)<.006 && dx>.005) continue;
        star(x+dx,y+dy,4+rand()*13,j%3?c:d,.055);
      }
    }
    for(let i=0;i<130;i++){
      const dx=normal()*.031,dy=normal()*.021;
      star(x+dx,y+dy,1+rand()*2,0xfff1d9,.98);
      if(i%9===0)star(x+dx,y+dy,-13,0xfff1d9,1);
    }
  }
  const lines:Line[]=[];
  function constellation(name:string,x:number,y:number,pts:number[][]) {
    const path=pts.map(([u,v])=>{
      const a=x+u*.025,b=y+v*.025;
      star(a,b,4.5,0xfffaff,1);star(a,b,-19,0xaad3ff,1);
      return direction(a,b,86);
    });
    const line=new Line(new BufferGeometry().setFromPoints(path), new LineBasicMaterial({color:0x8db8ff,transparent:true}));
    lines.push(line);scene.add(line);
    names.push({name,pos:direction(x,y)});
  }
  constellation('카시오페이아자리',-.12,-.22,[[-4,1],[-2,-1.4],[0,.5],[2,-1.2],[4,1.6]]);
  constellation('북두칠성',.76,.14,[[-5,1],[-3,1.3],[-2,.5],[0,0],[1,-2],[4,-2],[5,.5],[0,0]]);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('tint',new Float32BufferAttribute(colors,4));
  geometry.setAttribute('size',new Float32BufferAttribute(sizes,1));
  const stars=new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,
    uniforms:{zoom:{value:1},scale:{value:1}},
    vertexShader:`attribute vec4 tint;attribute float size;uniform float zoom,scale;varying vec4 shade;
      void main(){
        shade=tint;
        if(size>0. && size<1.)shade.a*=smoothstep(.35,1.3,size*zoom);
        if(size<0.)shade.a=-shade.a;
        gl_PointSize=max(1.8,abs(size)*scale*(size>6.?zoom:sqrt(zoom)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec4 shade;
      void main(){
        float f=max(0.,1.-length(gl_PointCoord-.5)*2.);
        vec2 uv=abs(gl_PointCoord-.5);
        float spark=(1.-smoothstep(.0,.08,min(uv.x,uv.y)))*f+pow(f,6.);
        gl_FragColor=vec4(shade.rgb,shade.a<0.?-shade.a*spark:shade.a*f*(shade.a>.35?1.:f));
      }`,
  });
  scene.add(new Points(geometry,stars));
  // 뒷산에서는 목성을 가운데에 맞추면 렌즈가 크게 당긴다
  const goal=names.find(n=>n.name==='목성')!.pos, disc=goal.clone().multiplyScalar(12);
  let seeking=false, found=false;
  const meteor=new Line(new BufferGeometry().setFromPoints([new V(),new V(.65,.28,0)]),new LineBasicMaterial({color:0xc6efff,transparent:true}));
  camera.add(meteor);
  const center=new V();
  let elapsed=0, trace=-1;
  const focus=direction(-.12,-.22,86);
  function act() { if(trace<0) trace=0; }
  if(kit.acted) {
    const target=new Mesh(new SphereGeometry(9,8,6));
    target.visible=false;
    target.position.copy(focus);
    scene.add(target);
    kit.press(target,act);
  }
  return {
    guide:{how:'별을 눌러 이으세요',verb:'별 잇기',spot:()=>trace<0?focus:null,act},
    update(_t:number,dt:number){
      if(kit.acted && kit.zoom>1.1) act();
      if(trace>=0){
        if(trace<1.65 && trace+dt>=1.65) kit.acted?.();
        trace+=dt;
        const k=1-Math.exp(-dt*5);
        kit.yaw+=Math.atan2(Math.sin(-.12-kit.yaw),Math.cos(-.12-kit.yaw))*k;
        kit.pitch+=(-.22-kit.pitch)*k;
        kit.zoom+=(3.35-kit.zoom)*k;
        lines[0].geometry.setDrawRange(0,Math.min(5,1+Math.floor(trace*3)));
      }
      elapsed+=dt;
      const phase=(elapsed+6)%17;
      meteor.visible=phase<.58;
      if(meteor.visible){
        meteor.position.set(2-phase*7,1.2-phase*3,-5);
        meteor.material.opacity=Math.sin(phase*Math.PI/.58);
      }
      if(seeking && !found && center.dot(goal)>.996) found=true;
      if(found && kit.zoom<2.6){
        const k=1-Math.exp(-dt*3);
        kit.yaw+=Math.atan2(Math.sin(-.38-kit.yaw),Math.cos(-.38-kit.yaw))*k;
        kit.pitch+=(-.17-kit.pitch)*k;
        kit.zoom=Math.min(2.6,kit.zoom+dt*1.1);
      }
      camera.rotation.set(kit.pitch,kit.yaw,0,'YXZ');
      camera.fov=2*Math.atan(.68*Math.max(1,1/camera.aspect)/kit.zoom)*180/Math.PI;
      camera.updateProjectionMatrix();
      stars.uniforms.zoom.value=kit.zoom;
      stars.uniforms.scale.value=layer.querySelector('canvas')!.height/720*Math.min(1,camera.aspect);
      for(const line of lines) (line.material as LineBasicMaterial).opacity=Math.min(.29,(kit.zoom-1)*.125);
      camera.getWorldDirection(center);
      const name=names.find(n=>center.dot(n.pos)>1-.002/kit.zoom)?.name??'';
      if(label.textContent!==name) label.textContent=name;
      if(trace>=0) (lines[0].material as LineBasicMaterial).opacity=.84;
    },
    task:{
      how:'끌어서 목성을 렌즈 가운데에 맞추세요', verb:'목성 보기', kind:'drag', to:'middle',
      begin(){ seeking=true; },
      spot:()=>found?null:disc,
      act(){ found=true; },
      far:()=>found?Math.min(1,.2+(kit.zoom-1)/2):0,
    } satisfies Task,
    dispose(){ textures.forEach(t=>t.dispose()); },
  };
}
