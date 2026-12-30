import { PlaneGeometry,Quaternion,Vector3 as V,type ShaderMaterial } from 'three';
import { red,teal,cream,iron,gold,tau } from '../kit/model';
import { route } from './rail';
import { chassis,onboard } from './midway';
import type { Kit } from '../viewer';
import {loadParts,paintwork} from './paintwork';
export const load=loadParts('train');
export const view='ride';

/** 선로 한 바퀴에서 역이 있는 곳(맵의 HillRide.leg와 같다) */
const STOPS=[0,.42,.85,1];
export function make(material:ShaderMaterial,_seat?:number,angle=0){
  const from=angle/tau,to=STOPS.find(at=>at>from+.01)??1;
  const {model:m,back,front,moving,seat}=chassis(material);
  const art=paintwork(material,'train');
  const floor=paintwork(material,'train','floors');
  for(const sign of [-1,1])art.panel(back,5,0,1.85,sign*2.08,6.06,3.7);
  m.box(0x895438,0,.21,0,5.9,.41,3.8);
  for(const x of [-2.5,2.5])for(const z of [-1.56,1.56])m.post(red,x,1.71,z,.24,3.11);
  m.box(teal,0,3.24,0,6,.34,4);
  m.box(gold,0,3.06,0,5.97,.09,4);
  back.add(m.group());
  m.box(iron,0,.42,0,1.3,.32,2.74);
  m.box(teal,0,.82,.53,1.15,.75,1.27);
  for(const side of [-1,1]){
    m.box(red,side*.575,.983,.486,.112,.54,1.19,0,false,'wood');
    m.box(gold,side*.575,1.266,.486,.12,.044,1.22);
    for(const z of [-.22,-1.18]){
      m.add('tube',gold,new V(.531*side,.931,z),.044,.34,.044);
      m.add('orb',0xe7af51,new V(.531*side,1.12,z),.079,.086,.079);
    }
    m.add('tube',0xae6427,new V(.531*side,1.104,-.7),.035,.96,.035,new Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2));
  }
  art.panel(moving,2,0,1.554,1.211,1.32,.57);
  const across=new Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2);
  m.add('tube',teal,new V(0,.972,-.63),.92,1.29,.92,across);
  for(const z of [-1.17,-.53,-.09]){
    m.add('tube',gold,new V(0,.972,z),.968,.062,.968,across);
    for(let j=0;j<12;j++){
      const a=tau*j/12;
      m.add('orb',0xffd878,new V(Math.sin(a)*.485,.972+Math.cos(a)*.485,z),.032,.032,.032);
    }
  }
  const fittings=paintwork(material,'train','fittings');
  fittings.panel(moving,2,0,1.618,-1.02,.364,.62);
  fittings.panel(moving,0,-.343,1.478,-.52,.237,.289);
  fittings.panel(moving,1,.354,1.479,-.59,.224,.278);
  fittings.finish();
  for(const x of [-.62,.62]){
    for(const z of [-.12,1.14]){
      m.add('tube',0xb4682f,new V(x,1.63,z),.08,1.82,.08,undefined,false,'wood');
      for(const h of [1.38,1.41,2.32,2.36])m.add('tube',gold,new V(x,h,z),.099,.027,.099);
    }
    for(const z of [-.92,0,.91])m.ball(red,x,.33,z,.54);
    m.box(cream,x,1.26,.52,.086,.09,1.33);
  }
  m.box(0x975831,0,2.48,.49,1.62,.09,1.73,0,false,'wood');
  for(let i=-5;i<=5;i++){
    m.box(i%4===0?0xb24228:red,i*.14,2.63-.006*i*i,.49,.15,.14,1.72,0,false,'wood');
  }
  for(const z of [-.33,1.31])m.box(gold,0,2.63,z,1.49,.06,.042);
  floor.panel(moving,3,0,1.225,.53,1.15,1.27,0,-Math.PI/2);
  floor.panel(moving,3,0,1.02,-.111,1.15,.43);
  floor.finish();
  art.finish();
  moving.add(m.group());
  // 지도 위의 칠한 선로와 곡선이 다른 역과 모퉁이에도 실제 레일을 놓는다.
  const track=route.getSpacedPoints(432);
  for(let i=0;i<track.length-1;i++){
    const p=track[i],q=track[i+1];
    const right=new V(q.z-p.z,0,p.x-q.x).normalize();
    m.box(0x693c2a,p.x,.065,p.z,1.36,.059,.166,Math.atan2(-right.z,right.x),false,'wood');
    for(const s of [-.452,.452]){
      const base=right.clone().multiplyScalar(s);base.y=.123;
      m.beam(iron,p.clone().add(base),q.clone().add(base),.084);
      base.y=.167;
      m.beam(0xf0d89d,p.clone().add(base),q.clone().add(base),.038);
    }
  }
  back.add(m.group());
  seat.position.set(0,2.203,.91);
  seat.rotation.x=-.143;
  const smoke=Array.from({length:3},()=>fittings.effect(moving,3,new PlaneGeometry(1,1)));
  return {back,front,moving,seat,motion:(t:number)=>(from+(to-from)*(t-Math.sin(t*tau)/tau*.45))*tau,frame(a:number){
    const u=a/tau;
    moving.position.copy(route.getPointAt(u));
    for(let j=0;j<smoke.length;j++){
      const life=(u*23+j/3)%1,puff=smoke[j];
      puff.position.set(life*.39,1.922+life*.778,-1.02+life*.37);
      puff.rotation.z=.35*Math.sin(j*4+life*2);
      puff.scale.setScalar(.136+life*.69);
      puff.material.uniforms.alpha.value=.83*(1-life)*Math.min(1,life*12);
    }
    const dir=route.getTangentAt(u);
    moving.rotation.y=Math.atan2(-dir.x,-dir.z);
  }};
}
export const build=(kit:Kit)=>onboard(kit,'train',make);
