import type { ShaderMaterial } from 'three';
import { Vector3 as V } from 'three';
import { cream, gold, red, teal, iron, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { canopy, chassis, onboard, platform } from './midway';
export {load} from './scenery';
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  platform(m,2.41);
  m.post(teal,0,7,0,1.14,14);
  for(let i=0;i<8;i++){
    const a=tau*i/8,x=Math.sin(a),z=Math.cos(a);
    m.post(cream,x*.71,7,z*.71,.14,13.4);
    for(let j=1;j<14;j+=2)m.ball(0xffcf71,x*.8,j,z*.8,.16,true);
  }
  for(const y of [1,12.8,13.4])m.post(gold,0,y,0,1.58,.23);
  canopy(m,14,1.66);
  back.add(m.group());
  m.post(iron,0,.03,0,3.1,.28);
  for(let i=0;i<10;i++){
    const a=i*tau/10,x=Math.sin(a),z=Math.cos(a);
    m.box(red,x*1.32,.57,z*1.32,.81,1.3,.17,a);
    m.box(teal,x*1.66,.13,z*1.66,.76,.26,.64,a);
    m.box(gold,x*1.99,.62,z*1.99,.87,.11,.13,a,true);
    m.beam(cream,new V(x*1.52,.22,z*1.52),new V(x*1.99,.62,z*1.99),.072);
  }
  moving.add(m.group());
  seat.position.set(0,1.05,1.68);
  seat.rotation.y=2.02;
  return {back,front,moving,seat,motion:(t:number)=>t*tau,
    frame(a:number){
      const t=a/tau;
      const rise=Math.min(t/.48,1);
      const fall=Math.max(0,(t-.57)/.148);
      const bounce=fall>1?Math.abs(Math.sin((fall-1)*4))*Math.exp(-(fall-1)*1.35)*.31:0;
      moving.position.y=.68+11.6*(.5-.5*Math.cos(Math.PI*rise)-Math.min(1,fall*fall)+bounce);
    }};
}
export const build=(kit:Kit)=>onboard(kit,'drop',make);
