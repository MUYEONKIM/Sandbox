import { Group, PlaneGeometry, Vector3 as V, type ShaderMaterial } from 'three';
import { teal, red, gold, iron, tau } from '../kit/model';
import { chassis, onboard, canopy, platform } from './midway';
import { loadParts, paintwork } from './paintwork';
import type { Kit } from '../viewer';
export const load=loadParts('swing');
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat,spin}=chassis(material);
  const art=paintwork(material,'swing');
  const riders=paintwork(material,'swing','actors');
  const chains=paintwork(material,'swing','fittings');
  platform(m,3.88);
  art.panel(back,5,0,.455,0,7.63,7.63,0,-Math.PI/2);
  m.post(teal,0,3.31,0,1.48,6.59);
  for(const y of [.62,1,3.5,6.21])m.post(gold,0,y,0,1.69,.19);
  for(const y of [2.25,4.9])art.ring(back,2,.79,y,2.43,8);
  back.add(m.group());
  canopy(m,6.51,2.93);
  // 맵의 그네가 도는 쪽(위에서 볼 때 시계 방향)을 보도록 의자를 좌우로 뒤집어 단다.
  const ring=new Group();
  ring.scale.x=-1;
  moving.add(ring);
  art.ring(moving,0,2.96,6.154,.76,12);
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=Math.sin(a),z=Math.cos(a);
    art.panel(moving,1,x*1.61,6.354,z*1.61,1.32,2.8,a,-Math.PI/2);
    for(const s of [-1,1]){
      const u=s*.31*x,v=s*.31*z;
      const upper=new V(x*2.47+u,6.31,z*2.47+v),lower=new V(x*3.29+u,3.66,z*3.29+v);
      if(i)m.beam(iron,upper,lower,.019);
      else {
        upper.x=lower.x=s<0?.095:.284;
        for(let j=0;j<8;j++){
          const p=lower.clone().lerp(upper,(j+.5)/8);
          const strip=new PlaneGeometry(.039,.35).rotateY(s<0?.49:1.94);
          chains.piece(ring,5,strip,p.x,p.y,p.z,0,-.3);
        }
      }
      art.panel(ring,4,x*3.29+u,3.62,z*3.29+v,.71,.59,a);
    }
    if([1,2,4,7,9,11].includes(i)){
      // 의자와 같은 축으로 회전한다. 앞쪽 그네에서는 등과 어깨가 보인다.
      riders.panel(ring,8+(i>>1)%4,x*3.29+.113*z,3.826,z*3.29-.113*x,1.04,1.38,a+1.12);
    }
    m.box(i%2?red:teal,x*3.29,3.43,z*3.29,.66,.11,.61,a);
    art.panel(ring,3,x*3.29-.32*z,3.67,z*3.29+.32*x,.72,.65,a+Math.PI/2);
    if(i)m.box(gold,x*3.29-.36*z,3.83,z*3.29+.36*x,.055,.07,.71,a);
  }
  moving.add(m.group());
  art.panel(ring,8,.438,3.739,2.95,1.19,.427,Math.PI-1.125);
  art.finish();
  chains.finish();
  riders.finish();
  seat.position.set(.135,4.204,3.225);
  seat.rotation.y=1.125;
  return {back,front,moving,seat,motion:spin,frame(a:number){moving.rotation.y=a;}};
}
export const build=(kit:Kit)=>onboard(kit,'swing',make);
