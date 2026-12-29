import { CircleGeometry, Group, type ShaderMaterial } from 'three';
import { gold, red, tau } from '../kit/model';
import type { Kit } from '../viewer';
import { canopy,chassis,onboard,platform } from './midway';
import { loadParts,paintwork } from './paintwork';
export const load=loadParts('carousel','floors','ride-detail');
export const view='ride';

export function make(material:ShaderMaterial, seatIndex=6){
  const {model:m,back,front,moving,seat}=chassis(material);
  const art=paintwork(material,'carousel');
  const floor=paintwork(material,'floors');
  platform(m,2.94);
  m.post(red,0,2.47,0,1.22,4.5);
  for(const y of [1.55,3.88])art.ring(back,6,.666,y,1.95,8);
  back.add(m.group());
  canopy(m,4.93,2.93);
  m.post(red,0,2.74,0,5.46,.23);
  m.post(gold,0,2.87,0,5.5,.064);
  art.ring(moving,4,2.94,4.81,.56);
  art.ring(moving,4,2.76,2.74,.32);
  const level=seatIndex<6?0:1;
  const horses=[new Group(),new Group()];
  moving.add(...horses);
  for(let j=0;j<12;j++){
    const a=tau*j/12,x=Math.sin(a),z=Math.cos(a);
    art.panel(moving,5,x*1.54,4.768,z*1.54,1.53,2.8,a,Math.PI/2);
    const floorIndex=(j+level)%2;
    const y=1.53+floorIndex*2.24;
    if(j===0) continue;
    m.post(gold,x*2,y,z*2,.057,2.17);
    art.panel(moving,7,x*2.031,y,z*2.031,.072,2.18,a);
    art.panel(horses[Math.floor(j/2)%2],(Math.floor(j/2)+floorIndex)%4,x*2,y,z*2,1.44,1.37,a);
  }
  moving.add(m.group());
  floor.piece(moving,0,new CircleGeometry(2.7,32),0,2.906,0,0,-Math.PI/2);
  floor.piece(back,0,new CircleGeometry(2.7,32),0,.456,0,0,-Math.PI/2);
  floor.finish();
  art.finish();
  const mane=paintwork(material,'ride-detail');
  mane.panel(seat,0,0,-.422,-.673,.414,.672);
  mane.finish();
  horses[0].add(seat);
  seat.position.set(-.66,1.99+level*2.24,2.49);
  seat.rotation.y=-1.028;
  return {back,front,moving,seat,motion:(t:number)=>4*t*tau,frame(a:number){
    moving.rotation.y=a;
    horses[0].position.y=.115*Math.sin(a*4);
    horses[1].position.y=-horses[0].position.y;
  }};
}
export const build=(kit:Kit)=>onboard(kit,'carousel',make);
