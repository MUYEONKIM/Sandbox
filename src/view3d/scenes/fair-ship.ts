import { Vector3 as V, type ShaderMaterial } from 'three';
import { gold, red, iron, teal, tau } from '../kit/model';
import { chassis, onboard } from './midway';
import { loadParts, paintwork } from './paintwork';
import type { Kit } from '../viewer';
export const load=loadParts('ship');
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat}=chassis(material);
  const art=paintwork(material,'ship');
  m.box(0x613526,0,.14,0,8.3,.26,4.25);
  for(let side=-1;side<=1;side+=2){
    art.panel(back,4,side*2.04,.28,0,4.08,4.17,0,-Math.PI/2);
    for(let j=0;j<11;j++)m.box(0xd8944e,j*.8-4,.21,side*2.12,.75,.12,.08);
  }
  back.add(m.group());
  for(const side of [-1,1]){
    const z=side*1.42,g=side<0?back:front;
    for(const sign of [-1,1]){
      m.beam(teal,new V(sign*3.5,.18,z),new V(0,5.8,z),.31);
      art.panel(g,5,sign*1.75,2.99,z+side*.161,.43,6.68,0,0,sign*.557);
      m.box(red,sign*3.5,.38,z,.75,.56,.75);
      m.box(gold,sign*3.5,.69,z,.78,.09,.77);
    }
    m.ball(gold,0,5.8,z,.81);
    m.ball(red,0,5.8,z+side*.22,.55);
    g.add(m.group());
  }
  m.box(iron,0,5.8,0,.32,.32,3.14);
  front.add(m.group());
  for(let i=-6;i<=6;i++){
    const x=i*.49,y=.034*i*i-4.92;
    m.box(0x632a19,x,y,0,.52,.47,1.64,0,false,'wood');
    for(const side of [-1,1]){
      m.box(red,x,y+.38,side*.8,.53,.36,.1,0,false,'wood');
      m.box(gold,x,y+.57,side*.8,.53,.063,.1);
      m.post(0x834328,x,y+.52,side*.78,.086,.47);
      m.ball(gold,x,y+.78,side*.78,.13,true);
    }
  }
  for(const side of [-1,1]){
    art.panel(moving,0,0,-4.23,side*.91,6.79,2.15);
    art.panel(moving,0,0,-4.18,side*.736,6.79,2.12);
    art.panel(moving,1,side*3.04,-2.99,0,1.04,1.59,side<0?Math.PI:0);
    art.panel(moving,2,side*2.97,-3.01,0,.61,1.54,-side*Math.PI/2);
    for(const z of [-.86,.86])m.beam(0x744225,new V(0,0,z),new V(side*2.42,-3.87,z),.069);
  }
  for(let j=-3;j<=3;j++){
    const x=j*.62,y=-4.44+.14*x*x;
    m.box(0x692e1b,x,y,0,.09,.42,1.42,0,false,'wood');
    m.box(gold,x,y+.21,0,.11,.04,1.42);
    art.panel(moving,3,x+.057,y,0,1.39,.5,Math.PI/2);
    if(j<3 && j!==0)for(const side of [-1,1]){
      art.panel(moving,6+(j+3+(side>0?2:0))%6,x-.23,y+.36,side*.34,.63,.87,Math.PI/2);
    }
  }
  moving.add(m.group());
  art.finish();
  moving.position.y=5.8;
  seat.position.set(2.52,-3.17,0);
  seat.rotation.y=Math.PI/2;
  return {back,front,moving,seat,
    frame(a:number){moving.rotation.z=a;},
    motion:(t:number)=>1.02*Math.sin(t*tau*8)*Math.sin(Math.PI*t)**.58,
  };
}
export const build=(kit:Kit)=>onboard(kit,'ship',make);
