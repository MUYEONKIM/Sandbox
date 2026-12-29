export const view = 'scope';
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute,
  Group, Line, LineBasicMaterial, Mesh, Points, RingGeometry, ShaderMaterial,
  SphereGeometry, SRGBColorSpace, Vector3 as V,
} from 'three';
import type { Kit } from '../viewer';
import { seed, tau } from '../kit/model';

const direction = (a:number,b:number,r=1) =>
  new V(-Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)).multiplyScalar(r);

function surface(kind: string) {
  const canvas = document.createElement('canvas');
  canvas.width=1024;
  canvas.height=512;
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  const rand=seed(573);
  const moon=kind==='달';
  const colors=kind==='토성' ? ['#af8867','#ffebc5','#bea37c','#e6ca99','#fff0c4'] :
    ['#cf9875','#f9dbae','#b57252','#f5cfa6','#fae6c8','#b67e69','#fde8c2'];
  ctx.fillStyle=moon?'#cec8b7':colors[1];
  ctx.fillRect(0,0,1024,512);
  if(moon){
    for(let i=0;i<2400;i++){
      const r=i<24?rand()*54+12:rand()**5*17+1,x=rand()*1024,y=rand()*512;
      ctx.globalAlpha=i<24?.36:.7;
      for(const [off,c] of [[.14,'#fff5e4'],[0,'#605e61'],[-.2,'#b3b0a8']] as const){
        ctx.fillStyle=c;
        ctx.beginPath();
        ctx.ellipse(x+off*r,y+off*r,r,r*.92,0,0,tau);
        ctx.fill();
      }
    }
  }else{
    for(let i=0;i<760;i++){
      const y=rand()*512;
      ctx.globalAlpha=.2+rand()*.5;
      ctx.fillStyle=colors[Math.floor(y/18+rand()*.7)%colors.length];
      ctx.beginPath();
      for(let x=0;x<=1024;x+=4) ctx.lineTo(x,y+2*Math.sin(x*.032+y*.09)+rand());
      ctx.lineTo(1024,y+6);ctx.lineTo(0,y+6);ctx.fill();
    }
    if(kind==='목성') for(let j=0;j<12;j++){
      ctx.fillStyle=j%2?'#b24f31':'#efb580';
      ctx.beginPath();ctx.ellipse(780,305,41-j*3,22-j*1.5,-.1,0,tau);ctx.fill();
    }
  }
  const image=ctx.getImageData(0,0,1024,512);
  for(let i=0;i<image.data.length;i+=4){
    const d=rand()*22-11;
    for(let k=0;k<3;k++) image.data[i+k]+=d;
  }
  ctx.putImageData(image,0,0);
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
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
          float a=.65+.11*sin(292.*d)+.1*cos(510.*d)+.12*sin(70.*d);
          if(d>.823 && d<.852)a=.06;
          if(d<.643)a*=.29;
          if(d>.97)a*=.44;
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
  lens.append(label);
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
  for(let i=0;i<(kit.night?20000:11500);i++){
    const a=rand()*tau-Math.PI;
    const b=i%2?Math.asin(rand()*2-1):Math.sin(a+.24)*.55+normal()*.21;
    star(a,b,.53+rand()**5*2.78,[0xffdcad,0x82b5ff,0xd9eaff,0xfffcff][i%4],.46+rand()*.54);
    if(i%16===0) star(a,b,15,0x559dff,.22);
  }
  for(let i=0;i<2000;i++){
    const a=rand()*tau-Math.PI;
    star(a,Math.sin(a+.24)*.55+normal()*.12,12+rand()*45,i%3?0x5678ca:0x986ea3,.044);
  }
  for(const [name,x,y,c,d] of [
    ['오리온 성운',-.21,.14,0xee709c,0x4896ff],['장미 성운',.33,.28,0xff6647,0xd53674],
  ] as const){
    names.push({name,pos:direction(x,y)});
    for(let i=0;i<1400;i++){
      const a=rand()*tau,r=.058+normal()*.023+.012*Math.sin(a*5)+.006*Math.sin(a*13);
      const dx=r*Math.sin(a),dy=r*Math.cos(a);
      star(x+dx+dy*.45,y+dy*.72,4+rand()*16,dx>0?c:d,.07);
      if(i%8===0) star(x+normal()*.04,y+normal()*.04,1+rand(),0xaedaff,.76);
    }
  }
  const lines:Line[]=[];
  function constellation(name:string,x:number,y:number,pts:number[][]) {
    const path=pts.map(([u,v])=>{
      const a=x+u*.025,b=y+v*.025;
      star(a,b,4.5,0xfffaff,1);star(a,b,24,0x749aff,.36);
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
        if(size<1.)shade.a*=smoothstep(.3,1.6,size*zoom);
        gl_PointSize=max(1.35,size*scale*(size>6.?zoom:sqrt(zoom)));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec4 shade;
      void main(){
        float f=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(shade.rgb,shade.a*f*(shade.a>.35?1.:f));
      }`,
  });
  scene.add(new Points(geometry,stars));
  const meteor=new Line(new BufferGeometry().setFromPoints([new V(),new V(.65,.28,0)]),new LineBasicMaterial({color:0xc6efff,transparent:true}));
  camera.add(meteor);
  const center=new V();
  let elapsed=0;
  return {
    update(_t:number,dt:number){
      elapsed+=dt;
      const phase=(elapsed+6)%17;
      meteor.visible=phase<.58;
      if(meteor.visible){
        meteor.position.set(2-phase*7,1.2-phase*3,-5);
        meteor.material.opacity=Math.sin(phase*Math.PI/.58);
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
    },
    dispose(){ textures.forEach(t=>t.dispose()); },
  };
}
