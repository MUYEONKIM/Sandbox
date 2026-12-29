import { Vector3 as V, type ShaderMaterial } from 'three';
import { teal, red, gold, cream, iron, tau } from '../kit/model';
import { chassis, onboard, canopy, platform } from './midway';
import type { Kit } from '../viewer';
export {load} from './scenery';
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat,spin}=chassis(material);
  platform(m,3.88);
  m.post(teal,0,2.66,0,1.15,5);
  for(const y of [.62,1,3.96,4.5])m.post(gold,0,y,0,1.32,.19);
  back.add(m.group());
  canopy(m,5,2.64);
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=Math.sin(a),z=Math.cos(a);
    for(const s of [-1,1]){
      const u=s*.29*z,v=-s*.29*x;
      m.beam(iron,new V(x*2.37+u,4.94,z*2.37+v),new V(x*3.29+u,1.75,z*3.29+v),.043);
    }
    m.box(i%2?red:teal,x*3.29,1.7,z*3.29,.7,.23,.66,a);
    m.box(cream,x*3.5,1.97,z*3.5,.7,.58,.11,a);
    m.box(gold,x*3.02,2.05,z*3.02,.73,.08,.07,a);
  }
  moving.add(m.group());
  seat.position.set(0,2.45,3.25);
  seat.rotation.y=1.68;
  return {back,front,moving,seat,motion:spin,frame(a:number){moving.rotation.y=a;}};
}
export const build=(kit:Kit)=>onboard(kit,'swing',make);
