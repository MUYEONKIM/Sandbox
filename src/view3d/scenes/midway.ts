import { Group, Vector3 as V, type ShaderMaterial } from 'three';
import { Model, gold, red, cream, iron, teal, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { paint } from '../kit/model';
import { park } from './park';
import { lamps } from './lamps';

export const lots = {
  ship:[87,52.5,10,7,45], swing:[72,64,8,8,45], cups:[84.5,72.5,9,9,45],
  drop:[76.5,44.5,5,5,40], flume:[26.5,23,7,4,60], swan:[75.5,28,5,2,60],
  carousel:[29,76,6,6,60], bump:[75,85,12,10,45], train:[35,93,6,4,30], wheel:[75,13,4,2,120],
} as const;
export type Lot = keyof typeof lots;
export interface Machine {
  back: Group;
  front: Group;
  moving: Group;
  seat: Group;
  frame(a:number): void;
  motion(t:number): number;
}

export function chassis(material:ShaderMaterial) {
  const model = new Model(material);
  const back=new Group(), front=new Group(), moving=new Group(), seat=new Group();
  moving.add(seat);
  const spin=(t:number)=>6*tau*(t-Math.sin(t*tau)/tau);
  return {model,back,front,moving,seat,spin};
}

type Surroundings=(kit:Kit,material:ShaderMaterial)=>{update(t:number):void;dispose():void};
/** around을 주면 놀이공원이 아닌 곳에 선 기구다. 기구가 그 장면의 (0, 0)에 선다. */
export function onboard(kit:Kit, id:Lot, make:(material:ShaderMaterial, seat?:number)=>Machine, around?:Surroundings) {
  const [px,pz,,,seconds]=lots[id];
  const x=around?0:px,z=around?0:pz;
  const material=paint(kit);
  const surroundings=(around??park)(kit,material);
  const ride=make(material,kit.seat);
  const {back,front,moving,seat}=ride;
  const origin=new Group();
  origin.position.set(x,0,z);
  origin.add(back,moving,front);
  kit.scene.add(origin);
  seat.add(kit.camera);
  const lights=kit.night?[back,front,moving].map(obj=>lamps(obj,true)):[];
  return {
    update(t:number){
      const time=t*seconds;
      for(const light of lights) light(time);
      const phase = ride.motion(t);
      ride.frame(id === 'flume' || id === 'swan' ? (phase + (kit.angle ?? 0)) % tau : phase);
      if (kit.angle !== undefined && (id === 'carousel' || id === 'swing' || id === 'cups')) {
        moving.rotation.y = Math.PI / 2 - phase - kit.angle;
      }
      const bank=id==='swing'?.19*Math.sin(Math.PI*t)*kit.motion:0;
      const pitch=id==='ship'?-.1:id==='drop'?-.15:id==='swing'?-.09:id==='carousel'?-.17:-.16;
      kit.camera.rotation.set(kit.pitch+pitch,kit.yaw,bank,'YXZ');
      surroundings.update(time);
    },
    dispose:surroundings.dispose,
  };
}

export function platform(m:Model, r:number, height=.36) {
  m.post(iron,0,height*.45,0,r*2,height*.9);
  m.post(gold,0,height*.77,0,2*r,.09);
  m.post(red,0,height,0,r*1.96,.1);
  m.post(cream,0,height+.06,0,r*1.82,.05);
  for(let j=0;j<24;j++){
    const a=j*tau/24;
    m.ball(0xffdb77,r*.95*Math.cos(a),height+.07,r*.95*Math.sin(a),.11,true);
  }
}

export function canopy(m:Model,y:number,r:number) {
  m.post(red,0,y,0,r*2,.29);
  m.post(cream,0,y+.15,0,r*2.02,.09);
  m.post(red,0,y+r*.27,0,2*r,r*.51,true);
  for(let i=0;i<24;i++){
    const a=tau*i/24;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    m.beam(i%2?cream:gold,new V(0,y+r*.55,0),new V(x,y+.11,z),r*(i%2?.083:.026));
    m.ball(i%2?0xffdc62:0xfff4cf,x,y-.09,z,r*.058,true);
  }
  m.ball(gold,0,y+r*.58,0,r*.18);
  m.post(gold,0,y+r*.67,0,.08,.75);
  m.box(teal,.3,y+r*.67+.21,0,.62,.31,.055);
}
