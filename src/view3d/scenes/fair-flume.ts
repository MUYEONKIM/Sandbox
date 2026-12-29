import {CatmullRomCurve3,Vector3 as V,type ShaderMaterial} from 'three';
import {cream,iron,gold,teal,tau} from '../kit/model';
import type { Kit } from '../viewer';
import {chassis,onboard} from './midway';
export {load} from './scenery';
export const view='ride';
const path=new CatmullRomCurve3([[0,.47,1.24],[-2.28,.61,1.13],[-2.41,2.35,-.15],[-1.54,4.36,-1.24],[.78,4.32,-1.25],[2.25,1.36,-.31],[2.43,.55,.89],[1.2,.47,1.23]].map(p=>new V(...p)),true);
export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  m.box(0x307b87,0,.08,0,6.88,.12,3.96);
  for(let j=0;j<8;j++){
    const x=j*.56-2.1;
    m.add('ball',j%2?0x8d7766:0x6c7263,new V(x,1.32,-.43),1.52,3.03,.87);
    m.post(teal,x,3.21,-.43,.84,1.12,true);
  }
  for(let i=0;i<84;i++){
    const a=path.getPointAt(i/84),b=path.getPointAt((i+1)/84);
    const side=path.getTangentAt(i/84).cross(new V(0,1,0)).normalize();
    for(let k=0;k<2;k++){
      m.beam(0x91572f,a.clone().addScaledVector(side,.51),b.clone().addScaledVector(side,.51),.21);
      side.negate();
      m.beam(0x3cb5c0,a.clone().addScaledVector(side,.18),b.clone().addScaledVector(side,.18),.4);
    }
    if(!(i%7))m.post(iron,a.x,a.y/2,a.z,.2,a.y);
    if(i%9===0)m.ball(0xffe59a,a.x,a.y+.23,a.z,.15,true);
  }
  back.add(m.group());
  m.box(0x764528,0,.39,0,.85,.26,1.3);
  m.box(cream,0,.53,-.57,.87,.28,.19);
  for(const x of [-.38,.38])m.box(gold,x,.64,0,.12,.12,1.23);
  moving.add(m.group());
  seat.position.set(0,1.06,.12);
  return {back,front,moving,seat,motion:(t:number)=>t*tau,
    frame(a:number){
      const u=a/tau;
      moving.position.copy(path.getPointAt(u));
      const tangent=path.getTangentAt(u);
      moving.rotation.set(Math.asin(tangent.y),Math.atan2(-tangent.x,-tangent.z),0,'YXZ');
    }};
}
export const build=(kit:Kit)=>onboard(kit,'flume',make);
