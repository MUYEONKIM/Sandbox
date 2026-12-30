import { dropLift } from '../../game/fairRigs';
import type { ShaderMaterial } from 'three';
import { Group, Vector3 as V } from 'three';
import { cream, gold, red, teal, iron, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { canopy, chassis, onboard, platform } from './midway';
import { paintwork, loadParts } from './paintwork';
export const load=loadParts('drop');
export const view='ride';

export function make(material:ShaderMaterial, seatIndex=0){
  const {model:m,back,front,moving,seat}=chassis(material);
  const art=paintwork(material,'drop');
  platform(m,2.41);
  art.panel(back,5,0,.45,0,4.75,4.75,0,-Math.PI/2);
  for(let j=0;j<7;j++)art.ring(back,0,.62,1+j*2,2,6);
  for(let j=0;j<4;j++)art.panel(back,4,0,14.4,0,3.22,1.91,j*Math.PI/4);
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
  for(let i=0;i<5;i++){
    const a=-Math.PI/2+i*tau/10,x=Math.sin(a),z=Math.cos(a);
    art.panel(moving,1,x*1.46,.73,z*1.46,.92,1.45,a);
    art.panel(moving,2,x*1.21,.73,z*1.21,.92,1.45,a);
    m.box(red,x*1.32,.57,z*1.32,.81,1.3,.17,a);
    m.box(teal,x*1.66,.13,z*1.66,.76,.26,.64,a);
    m.box(gold,x*1.99,.62,z*1.99,.87,.11,.13,a,true);
    m.beam(cream,new V(x*1.52,.22,z*1.52),new V(x*1.99,.62,z*1.99),.072);
  }
  art.ring(moving,3,1.58,-.04,.32);
  const bars=new Group();
  seat.add(bars);
  for(const s of [-1,1]){
    art.panel(bars,6,s*.398,-.16,-.463,-s*.23,.73);
    art.panel(seat,1,s*.89,-.32,-.58,.58,.99,-s*.72);
  }
  art.panel(bars,3,0,-.49,-.713,1.27,.226);
  art.finish();
  moving.add(m.group());
  const side=-Math.PI/2+seatIndex*tau/10;
  seat.position.set(Math.sin(side)*1.98,1.17,Math.cos(side)*1.98);
  seat.rotation.y=side+Math.PI;
  return {back,front,moving,seat,motion:(t:number)=>t*tau,
    frame(a:number){
      const t=a/tau;
      bars.scale.x=Math.min(1,innerWidth/innerHeight*.53+.1);
      seat.rotation.order='YXZ';
      const settling=Math.max(0,t-.715)*40;
      const release=Math.max(0,Math.min(1,(t-.812)/.107));
      bars.rotation.x=1.64*release*release*(3-2*release);
      seat.rotation.x=-.284*Math.sin(t*Math.PI)+.051*Math.sin(7.4*settling)*Math.exp(-.91*settling);
      moving.position.y=.68+12.85*dropLift(t);
    }};
}
export const build=(kit:Kit)=>onboard(kit,'drop',make);
