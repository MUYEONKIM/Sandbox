import { Group, type ShaderMaterial } from 'three';
import { red,teal,cream,iron,gold,tau } from '../kit/model';
import { chassis,onboard } from './midway';
import type { Kit } from '../viewer';
export {load} from './scenery';
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  m.box(0x785f50,0,.07,0,11.9,.14,9.9);
  for(let i=0;i<17;i++)m.box(i%2?red:cream,i*.69-5.52,4.34,0,.69,.23,9.9);
  for(const s of [-1,1]){
    m.box(teal,0,.4,4.74*s,11.9,.5,.34);
    m.box(teal,5.73*s,.4,0,.34,.5,9.9);
    for(const x of [-5.72,0,5.72]){
      m.post(red,x,2.35,4.71*s,.27,4.14);
      m.ball(gold,x,3.97,4.71*s,.52,true);
    }
    m.box(gold,0,4,4.71*s,11.91,.14,.25,0,true);
  }
  back.add(m.group());
  const cars:Group[]=[];
  for(let j=0;j<5;j++){
    m.post(iron,0,.41,0,1.84,.38);
    m.post([red,teal,gold,0x785889,0x2e5b9a][j],0,.68,0,1.64,.32);
    m.box(cream,0,.87,-.58,1,.17,.32);
    m.box(iron,0,1.05,-.44,.61,.085,.07);
    m.post(iron,0,2.32,.69,.053,3.66);
    m.ball(gold,0,3.99,.69,.18,true);
    const car=m.group();
    moving.add(car);
    cars.push(car);
  }
  cars[0].add(seat);
  seat.position.set(0,1.43,.31);
  return {back,front,moving,seat,motion:(t:number)=>3*t*tau,frame(a:number){
    cars.forEach((car,j)=>{
      const angle=a+j*tau/5;
      car.position.set(Math.sin(angle)*3.98,0,Math.sin(angle*2)*2.93);
      car.rotation.y=Math.atan2(-3.98*Math.cos(angle),-5.86*Math.cos(angle*2));
    });
  }};
}
export const build=(kit:Kit)=>onboard(kit,'bump',make);
