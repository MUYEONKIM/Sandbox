import { bumperAt } from '../../game/fairRigs';
import { Group, type ShaderMaterial } from 'three';
import { red,teal,cream,iron,gold,tau } from '../kit/model';
import { chassis,onboard } from './midway';
import type { Kit } from '../viewer';
import {loadParts,paintwork} from './paintwork';
export const load=loadParts('bump');
export const view='ride';

export function make(material:ShaderMaterial, seatIndex=0){
  const {model:m,back,front,moving,seat}=chassis(material);
  const art=paintwork(material,'bump');
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    art.panel(back,4,i*2.4,4.204,j*2,2.4,2,0,Math.PI/2);
    art.panel(back,5,i*2.4,.153,j*2,2.4,2,0,-Math.PI/2);
  }
  m.box(0x785f50,0,.07,0,11.9,.14,9.9);
  for(let i=0;i<17;i++)m.box(i%2?red:cream,i*.69-5.52,4.34,0,.69,.23,9.9);
  for(const s of [-1,1]){
    for(let i=-2;i<=2;i++){
      art.panel(back,3,i*2.31,.54,4.55*s,2.32,.77);
      art.panel(back,3,5.55*s,.54,i*1.83,1.84,.77,Math.PI/2);
      for(let j=0;j<7;j++)m.ball(0xffde78,i*2.3+j*.31-.95,3.96,4.45*s,.105,true);
    }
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
  for(let j=0;j<7;j++){
    m.post(iron,0,.41,0,1.84,.38);
    m.post([red,teal,gold,0x785889,0x2e5b9a,0xae4a59,0x498498][j],0,.68,0,1.64,.32);
    for(const x of [-.41,.41]){
      m.ball(0xffdc67,x,.86,-.62,.162,true);
      m.post(gold,x,.76,-.62,.18,.12);
    }
    if(j)m.box(iron,0,1.05,-.44,.61,.085,.07);
    m.post(iron,0,2.32,.69,.053,3.66);
    m.ball(gold,0,3.99,.69,.18,true);
    const car=m.group();
    if(j)art.panel(car,0,0,.77,-.827,1.65,1.08);
    for(const side of [-1,1])art.panel(car,1,side*.742,.746,0,1.71,1.08,Math.PI/2);
    art.panel(car,2,0,2.16,.839,1.73,3.92);
    if(!j)art.panel(car,10,0,1.064,-.49,1.33,.57);
    moving.add(car);
    cars.push(car);
  }
  const sparks=cars.map(car=>{
    for(let j=0;j<9;j++)m.box(0xffdc5a,Math.sin(7*j)*.146,.032*Math.cos(3*j),Math.cos(7*j)*.146,.118,.019,.023,j*7,true);
    const spark=m.group();
    car.add(spark);
    return spark;
  });
  art.finish();
  cars[0].add(seat);
  seat.position.set(0,1.54,.26);
  return {back,front,moving,seat,motion:(t:number)=>t*tau,frame(a:number){
    cars.forEach((car,j)=>{
      const n=(seatIndex+j)%7;
      const p=bumperAt(n,a/tau), q=bumperAt(n,a/tau+.002);
      sparks[j].position.set(0,4.09,.69);
      sparks[j].scale.setScalar(Math.max(0,Math.sin(43*a+7*j)));
      sparks[j].rotation.y=a*21;
      car.position.set(p.x,0,p.z);
      car.rotation.y=Math.atan2(p.x-q.x,p.z-q.z);
    });
  }};
}
export const build=(kit:Kit)=>onboard(kit,'bump',make);
