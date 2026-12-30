import { DoubleSide, Float32BufferAttribute, Mesh, MirroredRepeatWrapping, PlaneGeometry, ShaderMaterial, Texture, Vector3 as V } from 'three';
import { fogGLSL, iron, Model, seed, tau } from '../kit/model';
import { pose } from './track';

// 같은 곡선을 따라 바닥까지 닫힌 암벽과 바깥의 바위산을 쌓는다.
export function mineTunnel(light:ShaderMaterial, image:HTMLImageElement){
  const rand=seed(391),m=new Model(light);
  const sides=20,length=36;
  const tube=new PlaneGeometry(1,1,sides,length);
  const {position,uv}=tube.attributes;
  const warmth:number[]=[];
  const rock=[0x914b32,0x824734,0x743b29,0xae5d3e,0x694537];
  for(let i=0;i<=length;i++){
    const {p,q}=pose(.94+.037*i/length);
    const at=(x:number,y:number,z=0)=>new V(x,y,z).applyQuaternion(q).add(p);
    const ring=i*(sides+1);
    for(let j=0;j<=sides;j++){
      const a=tau*j/sides,r=j===0||j===sides?1.45:1.44+rand()*.217;
      const point=at(Math.sin(a)*r,.72+Math.cos(a)*r);
      position.setXYZ(ring+j,point.x,point.y,point.z);
      uv.setXY(ring+j,4*j/sides,4*i/length);
      const spill=Math.cos(i*Math.PI/6)*Math.sin(a);
      warmth.push(.5+.22*rand()+.46*Math.max(0,spill)+.2*Math.abs(1-2*i/length));
    }
    if(i%3===0){
      const ridge=Math.sin(i*Math.PI/length);
      for(const s of [-1,1]){
        const center=at(s*(2.49+rand()*.19),.3);
        m.add('ball',rock[i%5],new V(center.x,center.y*.55,center.z),2.12,center.y*1.65+2.8,2.23,q);
        const base=at(s*(2.9+rand()*.47),.12);
        m.add('ball',rock[(i+2)%5],new V(base.x,.16,base.z),2.42,2.2+rand()*2.1,2.37,q);
      }
      for(let j=-3;j<=3;j++){
        const a=j*.48;
        const size=1.36+rand()*.49;
        m.add('ball',rock[Math.floor(rand()*5)],at(2.232*Math.sin(a),.61+2.31*Math.cos(a)),size,size,1.54,q);
      }
      m.add('ball',rock[(i+3)%5],at(.31-rand()*.62,3.18+ridge*.69),3+rand(),2.14+ridge*1.76,2.19,q);
    }
    if(i%6)continue;
    // 침목 위 공간은 열어 두고 양옆에서 버팀목과 빗댄 장선을 잇는다.
    for(const s of [-1,1]){
      const x=1.145*s;
      m.add('box',0x68361f,at(x,.58),.196,2.41,.24,q,false,'wood');
      for(const y of [-.27,1.32,1.71])m.add('box',iron,at(x,y),.213,.108,.266,q);
      m.beam(0xab6434,at(x,1.18),at(s*.63,1.805),.157);
      m.add('orb',0xca8952,at(x,1.32,.131),.059,.059,.048,q);
      if((i%12===0)!==(s>0))continue;
      const lx=.954*s;
      m.beam(iron,at(x,1.207),at(lx,1.207),.044);
      m.add('tube',0xffdf80,at(lx,1.056),.144,.247,.144,q,true);
      for(const y of [.928,1.184])m.add('tube',0x4a2922,at(lx,y),.194,.056,.194,q);
      for(const dx of [-.065,.065])m.add('box',0x512f1e,at(lx+dx,1.054,.046),.017,.227,.017,q);
    }
    m.add('box',0x955127,at(0,1.814),2.49,.207,.245,q,false,'wood');
  }
  tube.setAttribute('warmth',new Float32BufferAttribute(warmth,1));
  const map=new Texture(image);
  map.wrapS=map.wrapT=MirroredRepeatWrapping;
  map.needsUpdate=true;
  const shell=new ShaderMaterial({
    side:DoubleSide,uniforms:{...light.uniforms,map:{value:map}},
    vertexShader:`
      attribute float warmth; varying float glow; varying vec2 st; varying vec3 offset;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        glow=warmth;st=uv;offset=p.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D map;uniform vec3 haze,shade;
      varying float glow;varying vec2 st;varying vec3 offset;
      ${fogGLSL}
      void main(){
        vec3 c=texture2D(map,st).rgb;
        c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.56);
        c*=vec3(.82,.84,.91)*(shade*.28+glow*glow);
        gl_FragColor=vec4(mix(c,haze,hazeAt(length(offset))),1.);
      }`,
  });
  shell.addEventListener('dispose',()=>map.dispose());
  const group=m.group(true);
  group.add(new Mesh(tube,shell));
  return group;
}
