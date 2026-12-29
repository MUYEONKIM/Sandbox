import { Vector3 as V, type ShaderMaterial } from 'three';
import { gold, cream, red, iron, teal, tau } from '../kit/model';
import { chassis, onboard, platform } from './midway';
import type { Kit } from '../viewer';
export {load} from './scenery';
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  platform(m,3.35);
  back.add(m.group());
  for(const side of [-1,1]){
    const z=side*1.41;
    for(const sign of [-1,1]){
      m.beam(teal,new V(sign*3.5,.14,z),new V(0,5.8,z),.32);
      m.beam(gold,new V(sign*3.5,.14,z+side*.15),new V(0,5.8,z+side*.15),.073,true);
      m.box(red,sign*3.5,.28,z,.75,.56,.75);
    }
    m.ball(gold,0,5.8,z,.81);
    m.ball(red,0,5.8,z+side*.22,.55);
    (side<0?back:front).add(m.group());
  }
  m.box(iron,0,5.8,0,.32,.32,3.14);
  front.add(m.group());
  for(let i=-6;i<=6;i++){
    const x=i*.49,y=.034*i*i-4.92;
    m.box(0x783626,x,y,0,.52,.54,1.77);
    for(const side of [-1,1]){
      m.box(gold,x,y+.27,side*.89,.53,.13,.12);
      m.ball(i%2?red:teal,x,y,side*.89,.49);
      m.ball(gold,x,y,side*1.09,.18);
    }
    if(Math.abs(i)<5 && !(i%2))m.box(red,x,y+.5,0,.2,.52,1.53);
  }
  for(const side of [-1,1]){
    m.post(gold,side*2.97,-3.36,0,.17,1.12);
    m.ball(gold,side*2.95,-2.71,0,.46);
    for(const z of [-.86,.86])m.beam(iron,new V(0,0,z),new V(side*2.42,-3.87,z),.12);
  }
  m.box(cream,2.93,-3.38,0,.08,.12,1.57);
  moving.add(m.group());
  moving.position.y=5.8;
  seat.position.set(2.16,-2.92,0);
  seat.rotation.y=-1.93;
  return {back,front,moving,seat,
    frame(a:number){moving.rotation.z=a;},
    motion:(t:number)=>1.02*Math.sin(t*tau*8)*Math.sin(Math.PI*t)**.58,
  };
}
export const build=(kit:Kit)=>onboard(kit,'ship',make);
