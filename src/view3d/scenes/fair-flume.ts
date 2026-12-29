import {CatmullRomCurve3,Vector3 as V,type ShaderMaterial} from 'three';
import {cream,iron,gold,teal,tau} from '../kit/model';
import type { Kit } from '../viewer';
import {chassis,onboard} from './midway';
import { loadParts, paintwork } from './paintwork';
export const load=loadParts('flume');
export const view='ride';
const path=new CatmullRomCurve3([[0,.47,1.24],[-2.28,.61,1.13],[-2.41,2.35,-.15],[-1.54,4.36,-1.24],[.78,4.32,-1.25],[2.25,1.36,-.31],[2.43,.55,.89],[1.2,.47,1.23]].map(p=>new V(...p)),true);
export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  const art=paintwork(material,'flume');
  m.box(0x307b87,0,.08,0,6.88,.12,3.96);
  for(let j=0;j<11;j++){
    const x=j*.56-2.8,z=-2.51;
    const h=1.36+1.96*Math.cos(.52*j)**2;
    m.add('ball',j%2?0x8d7766:0x6c7263,new V(x,h*.48,z),1.52,h,.8);
    art.panel(back,3,x,h*.47,z+.37,1.18,h*.9);
    for(let n=0;n<3;n++)m.post(teal,x,h+n*.43,z,1.23-n*.3,1.47,true);
    if(j%4===0)art.panel(back,4,x,h*.47,z+.395,.64,h*.91);
  }
  for(const s of [-1,1]){
    for(let j=0;j<6;j++){
      const h=j*.57+1,z=1.63-j*.54;
      art.panel(back,3,s*3.21,h/2,z,.84,h,Math.PI/2);
      for(let n=0;n<3;n++)m.post(teal,s*3.69,h+n*.39,z,.85-n*.22,1.41,true);
    }
    art.panel(back,5,s*1.76,1.5,-.62,1.73,2.85);
  }
  for(let i=0;i<84;i++){
    const a=path.getPointAt(i/84),b=path.getPointAt((i+1)/84);
    const side=path.getTangentAt(i/84).cross(new V(0,1,0)).normalize();
    for(let k=0;k<2;k++){
      m.beam(0x91572f,a.clone().addScaledVector(side,.51),b.clone().addScaledVector(side,.51),.21);
      side.negate();
      m.beam(0x3cb5c0,a.clone().addScaledVector(side,.18),b.clone().addScaledVector(side,.18),.4);
    }
    if(i%3===0)for(const sign of [-1,1]){
      const p=a.clone().addScaledVector(side,sign*.51);
      m.post(0x91572f,p.x,p.y+.29,p.z,.09,.53);
      m.ball(gold,p.x,p.y+.59,p.z,.1,true);
    }
    if(!(i%7))m.post(iron,a.x,a.y/2,a.z,.2,a.y);
    if(i%9===0)m.ball(0xffe59a,a.x,a.y+.23,a.z,.15,true);
  }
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
    m.box(gold,sign*.359,.683,-.46,.167,.026,.045);
    m.box(gold,sign*.359,.683,.46,.167,.026,.045);
  }
  m.box(cream,0,.41,-.651,.83,.26,.13,0,false,'wood');
  art.panel(moving,0,0,.41,-.578,.81,.31);
  art.panel(moving,0,0,.549,-.657,.81,.19,0,-Math.PI/2);
  art.panel(moving,2,0,.613,-.566,.44,.35);
  art.finish();
  moving.add(m.group());
  seat.position.set(0,1.16,.36);
  return {back,front,moving,seat,motion:(t:number)=>t*tau,
    frame(a:number){
      const u=a/tau;
      moving.position.copy(path.getPointAt(u));
      const tangent=path.getTangentAt(u);
      moving.rotation.set(Math.asin(tangent.y),Math.atan2(-tangent.x,-tangent.z),0,'YXZ');
    }};
}
export const build=(kit:Kit)=>onboard(kit,'flume',make);
