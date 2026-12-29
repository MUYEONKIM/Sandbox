import { Group, type ShaderMaterial } from 'three';
import { red, teal, cream, gold, tau } from '../kit/model';
import { chassis, onboard, platform } from './midway';
import type { Kit } from '../viewer';
export {load} from './scenery';
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat,spin}=chassis(material);
  platform(m,4.36);
  m.post(teal,0,1.35,0,1.12,2.05);
  m.ball(cream,0,2.1,0,1.72);
  m.post(gold,0,2.79,0,1.04,.21);
  m.ball(red,0,3.03,0,.47);
  back.add(m.group());
  const cups:Group[]=[];
  for(let i=0;i<8;i++){
    const a=i*tau/8,c=[0xb23330,teal,0x693b82,0xe78e23][i%4];
    m.post(cream,0,.55,0,2.06,.11);
    m.post(c,0,.9,0,1.52,.66);
    m.post(gold,0,1.21,0,1.62,.14);
    m.post(cream,0,1.28,0,1.42,.04);
    m.post(c,0,1.34,0,.39,.17);
    m.post(gold,0,1.48,0,.58,.1);
    for(let j=0;j<8;j++){
      const b=j*tau/8;
      m.ball(cream,.75*Math.sin(b),.96,.75*Math.cos(b),.18);
      m.ball(gold,.82+.24*Math.sin(b),.96+.24*Math.cos(b),0,.16);
    }
    const cup=m.group();
    cup.position.set(2.88*Math.sin(a),0,2.88*Math.cos(a));
    cups.push(cup);
    moving.add(cup);
  }
  cups[0].add(seat);
  seat.position.set(0,2.12,.57);
  return {back,front,moving,seat,motion:(t:number)=>spin(t)/2,
    frame(a:number){moving.rotation.y=a; cups.forEach((cup,i)=>cup.rotation.y=i*tau/8+(i%2?2:-2)*a);}};
}
export const build=(kit:Kit)=>onboard(kit,'cups',make);
