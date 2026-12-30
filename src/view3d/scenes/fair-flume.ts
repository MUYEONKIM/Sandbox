import {
  CanvasTexture, CatmullRomCurve3, CircleGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial,
  PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 as V, type ShaderMaterial,
} from 'three';
import {cream,iron,gold,tau} from '../kit/model';
import type { Kit } from '../viewer';
import {chassis,onboard} from './midway';
import { loadParts, paintwork } from './paintwork';
export const load=loadParts('flume');
export const view='ride';
const path=new CatmullRomCurve3([
  [0,.27,1.12],[-1.91,.3,1.06],[-2.61,1.54,.43],[-2.54,3.21,-.52],
  [-1.99,3.66,-.91],[-1.31,3.46,-.98],[-.15,2.18,-.98],[1.22,.66,-.98],
  [2.04,.28,-.88],[2.68,.27,-.31],[2.56,.27,.62],[1.79,.27,1.08],
].map(p=>new V(...p)),true);
const stages=[[0,.08],[.10,.08],[.16,.16],[.42,1/3],[.5,.42],[.525,.48],[.56,.66],[.6,.72],[.71,.84],[.93,1.08],[1,1.08]];
function channel(t:number) {
  let i=1;
  while(i<stages.length-1 && t>stages[i][0]) i++;
  const [from,u]=stages[i-1], [to,v]=stages[i];
  return (u+(v-u)*(t-from)/(to-from))%1;
}
const up=new V(0,1,0);
const banks=(u:number)=>path.getTangent(u).cross(up).normalize();
function endGrain(tops: V[], night: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const c = canvas.getContext('2d')!;
  c.scale(4,4);
  c.fillStyle = '#e1ac69';
  c.fillRect(0,0,48,48);
  c.lineWidth = 2;
  for (let i=1;i<=4;i++) {
    c.beginPath();
    for (let j=0;j<=48;j++) {
      const a=j*tau/48, r=4.8*i+Math.sin(3*a+i)+.6*Math.sin(7*a);
      c.lineTo(22+r*Math.cos(a),25+r*.94*Math.sin(a));
    }
    c.strokeStyle='#9c5731';
    c.stroke();
  }
  c.beginPath();
  c.moveTo(6,6); c.lineTo(14,13); c.lineTo(12,14); c.lineTo(18,19);
  c.strokeStyle='#68351f';
  c.stroke();
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  const face=new MeshBasicMaterial({map,color:night?0x857898:0xffffff});
  face.addEventListener('dispose',()=>map.dispose());
  const caps=new InstancedMesh(new CircleGeometry(.063,12),face,tops.length);
  const matrix=new Matrix4();
  tops.forEach((p,i)=>caps.setMatrixAt(i,matrix.makeRotationY(i*2.4)
    .multiply(new Matrix4().makeRotationX(-Math.PI/2)).setPosition(p)));
  return caps;
}

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  const art=paintwork(material,'flume');
  const trim=paintwork(material,'flume','detail');
  // 물길의 양 끝을 둥글게 꺾고 수면과 바위 둑을 같은 곡선에 붙인다.
  const pool=new CircleGeometry(1,64),surface=pool.attributes.position;
  const rounded=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.48);
  const edgePoint=(i:number)=>{
    const a=Math.PI*i/32;
    return new V(3.52*rounded(Math.cos(a)),.237,2.05*rounded(Math.sin(a)));
  };
  surface.setXYZ(0,0,.237,0);
  for(let i=0;i<=64;i++){
    const p=edgePoint(i);
    surface.setXYZ(i+1,p.x,p.y,p.z);
    pool.attributes.uv.setXY(i+1,.5+p.x/7.1,.5-p.z/4.16);
    if(i===64)break;
    const next=edgePoint(i+1);
    m.beam(0x8c6856,p,next,.286);
    m.beam(i%3?0xddb783:cream,p.addScaledVector(up,.139),next.addScaledVector(up,.139),.153);
  }
  pool.computeVertexNormals();
  trim.piece(back,4,pool,0,0,0);
  for(let j=0;j<12;j++){
    const x=j*.56-3.09,h=1+1.22*(1+Math.cos(.42*j));
    trim.panel(back,1,x,h*.77,-2.12,h*.88,h*1.54,-Math.PI/4);
    trim.panel(back,1,x,h*.71,-2.16,h*.77,h*1.42,Math.PI/4);
    art.panel(back,3,x,.36,-1.83,.68,.66);
    if(j%4===0)art.panel(back,4,x,.33,-1.79,.31,.6);
  }
  for(const sign of [-1,1]){
    for(let j=0;j<7;j++){
      const h=1.82+.85*Math.cos(j*1.91),z=1.61-j*.55;
      art.panel(back,3,sign*3.46,.47,z,.65,.79,Math.PI/2);
      for(const turn of [-1,1])trim.panel(back,1,sign*4.86,.56+h/2,z,h*.68,h,turn*Math.PI/5);
    }
  }
  for(let j=0;j<10;j++){
    const x=j*.69-3.12,h=.65+(1+Math.sin(j*2.32))*.47;
    art.panel(back,3,x,.42,1.965,.71,.44);
    for(const turn of [-1,1])trim.panel(back,1,x,.53+h/2,2.61,1.01,h,turn*Math.PI/5);
  }
  art.panel(back,5,-1.8,1.51,-.33,2.12,2.51);
  const tops: V[]=[];
  const segments=144;
  const bed=new PlaneGeometry(1,1,1,segments);
  const edge=(u:number,d:number,h:number)=>path.getPoint(u).addScaledVector(banks(u),d).addScaledVector(up,h);
  for(let i=0;i<=segments;i++){
    const u=i/segments,v=(i+1)/segments;
    for(let j=0;j<2;j++){
      const side=j*2-1;
      const p=edge(u,side*.497,0);
      bed.attributes.position.setXYZ(i*2+j,p.x,p.y,p.z);
      bed.attributes.uv.setXY(i*2+j,j,12*u);
      if(i===segments||u>.642&&u<.903)continue;
      const a=edge(u,side*.527,.037),b=edge(v,side*.527,.037);
      m.beam(0x744428,a,b,.16);
      m.beam(0x984827,edge(u,side*.54,.146),edge(v,side*.54,.146),.115);
      m.beam(0xc68a43,edge(u,side*.54,.222),edge(v,side*.54,.222),.067);
      if(i%4===0){
        const post=edge(u,side*.54,.16);
        m.post(0x813821,post.x,post.y,post.z,.104,.44);
        m.post(0x482719,post.x,post.y+.203,post.z,.126,.028);
        m.post(0x884122,post.x,post.y+.253,post.z,.142,.08);
        tops.push(post.addScaledVector(up,.294));
      }
    }
    if(i%8===0&&i<segments){
      const a=path.getPoint(u);
      const height=a.y-.17;
      m.post(iron,a.x,height*.5,a.z,.145,height);
    }
  }
  back.add(endGrain(tops,material.uniforms.shade.value.r<.35));
  const stream=trim.effect(back,3,bed,true);
  const spray=Array.from({length:3},()=>trim.effect(moving,2,new PlaneGeometry(1,1)));
  trim.finish();
  back.add(m.group());
  art.vessel(moving,0,0,.18,0,[[.1,0],[.36,.13],[.42,.36]]);
  for(const sign of [-1,1]){
    const x=.359*sign;
    m.box(0x764528,x,.46,0,.109,.41,1.44,0,false,'wood');
    art.panel(moving,0,x,.676,0,.151,1.55,0,-Math.PI/2);
    for(const normal of [-1,1])art.panel(moving,0,x+normal*.06,.46,0,1.55,.42,Math.PI/2);
    art.panel(moving,1,0,.47,sign*.746,.83,.55);
  }
  m.box(0x953a23,0,.436,.46,.63,.18,.249);
  for(const sign of [-1,1]){
    const x=sign*.359;
    for(const z of [-.46,.46]){
      for(const foot of [x-.05,x+.05]){
        m.post(0x693415,foot,.686,z,.051,.014);
        m.post(0xd4832d,foot,.697,z,.045,.012);
        m.post(0xae6320,foot,.718,z,.024,.045);
        m.add('orb',0xffcb6c,new V(foot,.742,z),.032,.032,.032);
      }
      const axis=new Quaternion().setFromAxisAngle(new V(0,0,1),Math.PI/2);
      m.add('tube',gold,new V(x,.742,z),.027,.102,.027,axis);
      m.add('post',0xffedaa,new V(x,.752,z+.006),.006,.084,.006,axis);
    }
  }
  m.box(cream,0,.41,-.651,.83,.26,.13,0,false,'wood');
  art.panel(moving,0,0,.41,-.578,.81,.31);
  art.panel(moving,0,0,.549,-.657,.81,.19,0,-Math.PI/2);
  art.panel(moving,2,0,.613,-.566,.44,.35);
  art.finish();
  moving.add(m.group());
  moving.scale.setScalar(.68);
  seat.position.set(0,1.34,.32);
  const logs=[moving];
  for(let i=1;i<4;i++){
    const log=new Group();
    for(const part of moving.children) if(part!==seat && !spray.some(s=>s===part)) log.add(part.clone());
    log.scale.copy(moving.scale);
    back.add(log);
    logs.push(log);
  }
  return {back,front,moving,seat,motion:(t:number)=>t*tau,
    frame(a:number){
      const t=a/tau;
      stream.material.uniforms.phase.value=t*43;
      logs.forEach((log,i)=>{
        const u=channel((t+i/4)%1);
        if(i===0)seat.rotation.x=-.15+.17*Math.exp(-(((u-.52)*8)**2));
        log.position.copy(path.getPoint(u));
        const tangent=path.getTangent(u);
        log.rotation.set(Math.asin(tangent.y),Math.atan2(-tangent.x,-tangent.z),0,'YXZ');
      });
      spray.forEach((mesh,i)=>{
        const life=Math.max(0,Math.min(1,(t-.553-i*.004)/.032));
        const strength=Math.sin(Math.PI*life);
        mesh.position.set((i-1)*(.54+.36*life),.48+.75*strength,-.86-.32*life);
        mesh.scale.set(1.13+life,.34+strength*.84,1);
        mesh.material.uniforms.alpha.value=strength*(i===1?.59:.91);
        mesh.visible=strength>.005;
      });
    }};
}
export const build=(kit:Kit)=>onboard(kit,'flume',make);
