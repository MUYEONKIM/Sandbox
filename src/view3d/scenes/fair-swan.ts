import { Vector3 as V, type ShaderMaterial } from 'three';
import { red,gold,cream,iron,tau } from '../kit/model';
import type { Kit } from '../viewer';
import { chassis,onboard } from './midway';
export {load} from './scenery';
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  for(let i=0;i<12;i++)m.box(i%2?0x884a29:0xad7047,i*.4-2.2,.22,.62,.38,.25,.73);
  for(const x of [-2,2]){
    m.post(iron,x,.56,.6,.15,1.1);m.ball(gold,x,1.16,.6,.26,true);
  }
  back.add(m.group());
  m.add('ball',cream,new V(0,.37,0),1.36,.76,1.95);
  m.box(red,0,.69,.21,.81,.16,.85);
  for(const x of [-.48,.48]){
    m.add('ball',0xfffcf0,new V(x,.54,.05),.41,.51,1.3);
    m.box(gold,x,.64,0,.11,.05,1.32);
  }
  m.beam(cream,new V(0,.46,-.68),new V(0,1.02,-.63),.23);
  m.ball(cream,0,1.1,-.7,.48);
  m.box(gold,0,1.05,-.93,.25,.11,.34);
  for(const x of [-.186,.186])m.ball(iron,x,1.15,-.785,.066);
  moving.add(m.group());
  seat.position.set(.26,1.39,.41);
  return {back,front,moving,seat,motion:(t:number)=>t*tau,frame(a:number){
    moving.position.set(5*Math.sin(a),.12+.025*Math.sin(a*12),4*Math.cos(a)-4.8);
    moving.rotation.y=a-Math.PI/2;
  }};
}
export const build=(kit:Kit)=>onboard(kit,'swan',make);
