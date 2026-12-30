import { Group, PlaneGeometry, Vector3 as V, type ShaderMaterial } from 'three';
import { red,gold,iron,tau } from '../kit/model';
import type { Kit } from '../viewer';
import { chassis,onboard } from './midway';
import {loadParts,paintwork} from './paintwork';
export const load=loadParts('swan');
export const view='ride';

export function make(material:ShaderMaterial, wheel?:Group){
  const {model:m,back,front,moving,seat}=chassis(material);
  for(let i=0;i<12;i++)m.box(i%2?0x884a29:0xad7047,i*.4-2.2,.22,.62,.38,.25,.73);
  for(const x of [-2,2]){
    m.post(iron,x,.56,.6,.15,1.1);m.ball(gold,x,1.16,.6,.26,true);
  }
  back.add(m.group());
  const art=paintwork(material,'swan');
  const floor=paintwork(material,'swan','floors');
  m.add('orb',0xe3cda1,new V(0,.351,0),1.106,.55,1.697,undefined,true);
  m.box(red,0,.69,.21,.81,.16,.85);
  for(const x of [-.48,.48]){
    m.add('orb',0xf9e7c6,new V(x,.54,.05),.23,.39,1.16,undefined,true);
    m.box(gold,x,.64,0,.087,.05,1.06);
  }
  for(const side of [-1,1]){
    art.panel(moving,3,.58*side,.74,.01,.62*side,.49,-side*.76);
    // 양옆에서 꼬리까지 휘어지는 한 장의 날개. 두 끝이 뱃머리와 꼬리에서 만난다.
    const wing=new PlaneGeometry(1,1,18,3);
    const {position,uv}=wing.attributes;
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i),a=u*Math.PI;
      position.setXYZ(i,side*(.711-.131*(1-v)**2)*Math.sin(a),
        .086+.754*v+.118*Math.cos(a),.988*Math.cos(a));
    }
    wing.computeVertexNormals();
    art.piece(moving,3,wing,0,0,0);
  }
  // 앞뒤 그림을 포개면 옆에서 두 개의 머리가 된다. 보는 쪽의 한 장만 세운다.
  const neck=new Group();
  const bow=new Group(),stern=new Group();
  neck.position.set(0,1.12,-.684);
  neck.add(bow,stern);
  moving.add(neck);
  art.panel(stern,1,0,0,0,.534,1.07);
  art.panel(bow,2,0,0,0,.534,1.07);
  art.panel(moving,4,0,.72,-.42,.98,.42);
  const helm=paintwork(material,'swan','fittings');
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
  const necks=boats.map(boat=>boat.children[moving.children.indexOf(neck)]);
  back.add(...boats.slice(1));
  return {back,front,moving,seat,boats,motion:(t:number)=>t*tau,frame(a:number){
    boats.forEach((boat,i)=>{
      const u=a+i*tau/5;
      boat.position.set(5*Math.sin(u),.12+.025*Math.sin(u*12),3*Math.cos(u)-5.2);
      boat.rotation.y=Math.atan2(-5*Math.cos(u),3*Math.sin(u));
      const head=necks[i],eye=boats[0].position;
      head.rotation.y=i?Math.atan2(eye.x-boat.position.x,eye.z-boat.position.z)-boat.rotation.y:0;
      head.children[0].visible=Math.cos(head.rotation.y)<0;
      head.children[1].visible=!head.children[0].visible;
    });
  }};
}
export const build=(kit:Kit)=>onboard(kit,'swan',material=>make(material));
