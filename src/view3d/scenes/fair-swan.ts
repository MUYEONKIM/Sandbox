import { Vector3 as V, type Group, type ShaderMaterial } from 'three';
import { red,gold,cream,iron,tau } from '../kit/model';
import type { Kit } from '../viewer';
import { chassis,onboard } from './midway';
import {loadParts,paintwork} from './paintwork';
export const load=loadParts('swan','floors','fittings');
export const view='ride';

export function make(material:ShaderMaterial, wheel?:Group){
  const {model:m,back,front,moving,seat}=chassis(material);
  for(let i=0;i<12;i++)m.box(i%2?0x884a29:0xad7047,i*.4-2.2,.22,.62,.38,.25,.73);
  for(const x of [-2,2]){
    m.post(iron,x,.56,.6,.15,1.1);m.ball(gold,x,1.16,.6,.26,true);
  }
  back.add(m.group());
  const art=paintwork(material,'swan');
  const floor=paintwork(material,'floors');
  m.add('ball',cream,new V(0,.37,0),1.36,.76,1.95);
  m.box(red,0,.69,.21,.81,.16,.85);
  for(const x of [-.48,.48]){
    m.add('ball',0xfffcf0,new V(x,.54,.05),.41,.51,1.3);
    m.box(gold,x,.64,0,.11,.05,1.32);
  }
  for(const side of [-1,1]){
    art.panel(moving,3,.58*side,.74,.01,.62*side,.49,-side*.76);
    art.panel(moving,3,.54*side,.58,0,1.55,.65,Math.PI/2);
    art.panel(back,5,side*1.52,.061,-1,2.8,2.8,0,-Math.PI/2);
  }
  art.panel(moving,0,0,.81,-.14,1.74,1.4,Math.PI/2);
  art.panel(moving,1,0,1.12,-.67,.5,1.07);
  art.panel(moving,2,0,1.12,-.72,.5,1.07);
  art.panel(moving,4,0,.72,-.42,.98,.42);
  const helm=paintwork(material,'fittings');
  if (wheel) {
    wheel.position.set(0,.897,-.309);
    moving.add(wheel);
    helm.panel(wheel,4,0,0,0,.346,.356);
  } else helm.panel(moving,4,0,.897,-.309,.346,.356);
  helm.finish();
  floor.panel(moving,1,0,.775,.204,.814,.858,0,-Math.PI/2);
  floor.finish();
  art.finish();
  moving.add(m.group());
  seat.position.set(0,1.34,.5);
  const boats=[moving,...Array.from({length:4},()=>moving.clone())];
  back.add(...boats.slice(1));
  return {back,front,moving,seat,boats,motion:(t:number)=>t*tau,frame(a:number){
    boats.forEach((boat,i)=>{
      const u=a+i*tau/5;
      boat.position.set(5*Math.sin(u),.12+.025*Math.sin(u*12),3*Math.cos(u)-5.2);
      boat.rotation.y=Math.atan2(-5*Math.cos(u),3*Math.sin(u));
    });
  }};
}
export const build=(kit:Kit)=>onboard(kit,'swan',material=>make(material));
