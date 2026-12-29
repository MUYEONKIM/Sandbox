import { Vector3 as V,type ShaderMaterial } from 'three';
import { gold,cream,teal,red,iron,tau } from '../kit/model';
import type { Kit } from '../viewer';
import { canopy,chassis,onboard,platform } from './midway';
export {load} from './scenery';
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  platform(m,2.94);
  m.post(red,0,2.47,0,1.22,4.5);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    m.post(gold,.65*Math.sin(a),2.46,.65*Math.cos(a),.085,4.21);
  }
  back.add(m.group());
  canopy(m,4.93,2.93);
  m.post(red,0,2.74,0,5.46,.23);
  m.post(gold,0,2.87,0,5.5,.064);
  for(let j=0;j<8;j++){
    const a=tau*j/8,x=Math.sin(a)*2,z=Math.cos(a)*2;
    m.post(gold,x,2.62,z,.07,4.43);
    for(const y of [1.13,3.53]){
      m.add('ball',cream,new V(x,y,z),.66,.48,.92);
      m.box(j%2?red:teal,x,y+.18,z,.36,.21,.32,a);
      const u=x+.36*Math.cos(a),v=z-.36*Math.sin(a);
      m.ball(cream,u,y+.32,v,.38);
      m.ball(iron,u+.08*Math.sin(a),y+.39,v+.13*Math.cos(a),.062);
      for(const s of [-1,1])m.beam(cream,new V(x,y,z),new V(x+s*.33*Math.cos(a),y-.38,z-s*.33*Math.sin(a)),.084);
    }
  }
  moving.add(m.group());
  seat.position.set(0,4.23,2);
  seat.rotation.y=-1.99;
  return {back,front,moving,seat,motion:(t:number)=>4*t*tau,frame(a:number){
    moving.rotation.y=a;
    seat.position.y=4.23+.065*Math.sin(a*4);
  }};
}
export const build=(kit:Kit)=>onboard(kit,'carousel',make);
