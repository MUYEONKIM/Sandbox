import { CatmullRomCurve3,Vector3 as V,type ShaderMaterial } from 'three';
import { red,teal,cream,iron,gold,tau } from '../kit/model';
import { chassis,onboard } from './midway';
import type { Kit } from '../viewer';
export {load} from './scenery';
export const view='ride';

const route=new CatmullRomCurve3([[35,96],[12,96],[4,92],[3,80],[3,18],[4,8],[12,3],[86,3],[95,7],[96,17],[96,83],[94,93],[85,96]].map(([x,z])=>new V(x-35,0,z-93)),true,'catmullrom',.15);
export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  m.box(0x895438,0,.21,0,5.9,.41,3.8);
  for(const x of [-2.5,2.5])for(const z of [-1.56,1.56])m.post(red,x,1.71,z,.24,3.11);
  m.box(teal,0,3.24,0,6,.34,4);
  m.box(gold,0,3.06,0,5.97,.09,4);
  back.add(m.group());
  m.box(iron,0,.42,0,1.3,.32,2.74);
  m.box(teal,0,.82,.53,1.36,.8,1.41);
  m.box(red,0,1,-.69,1.11,.78,1.03);
  m.post(iron,0,1.59,-1.01,.34,.62);
  m.post(gold,0,1.91,-1.01,.46,.14);
  m.ball(0xffeb9a,0,1.14,-1.26,.27,true);
  for(const x of [-.62,.62]){
    for(const z of [-.12,1.14])m.post(gold,x,1.63,z,.08,1.82);
    for(const z of [-.92,0,.91])m.ball(red,x,.33,z,.54);
    m.box(cream,x,1.26,.52,.086,.09,1.33);
  }
  m.box(red,0,2.56,.49,1.62,.17,1.73);
  moving.add(m.group());
  seat.position.set(.39,1.94,.38);
  return {back,front,moving,seat,motion:(t:number)=>t*tau,frame(a:number){
    const u=a/tau;
    moving.position.copy(route.getPointAt(u));
    const dir=route.getTangentAt(u);
    moving.rotation.y=Math.atan2(-dir.x,-dir.z);
  }};
}
export const build=(kit:Kit)=>onboard(kit,'train',make);
