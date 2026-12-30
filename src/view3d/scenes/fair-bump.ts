import { bumperAt } from '../../game/fairRigs';
import { Group, PlaneGeometry, Vector3 as V, type ShaderMaterial } from 'three';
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
  const riders=paintwork(material,'bump','actors');
  const drivers:{pivot:Group;face:Group;back:Group}[]=[];
  for(let j=0;j<7;j++){
    // 같은 타원에 고무 범퍼, 금속 테와 차체를 맞추고 바깥 무늬만 곡면에 감는다.
    const color=[red,teal,gold,0x785889,0x2e5b9a,0xae4a59,0x498498][j];
    for(const [y,w,h,d,c] of [[.345,1.63,.267,1.83,iron],[.47,1.64,.045,1.84,0xb57833],
      [.65,1.46,.348,1.68,color],[.836,1.44,.052,1.65,gold],[.866,1.29,.04,1.48,0x462027]]){
      m.add('tube',c,new V(0,y,0),w,h,d);
    }
    for(const x of [-.36,.36]){
      m.add('orb',0xffdc67,new V(x,.825,-.657),.15,.15,.15,undefined,true);
      m.add('tube',gold,new V(x,.75,-.657),.173,.12,.173);
    }
    m.add('tube',iron,new V(0,2.427,.69),.053,3.34,.053);
    m.add('orb',gold,new V(0,4.056,.69),.14,.14,.14,undefined,true);
    m.add('orb',0x9a4a28,new V(0,.993,.441),.874,.53,.226);
    for(const s of [-1,1]){
      m.add('orb',gold,new V(s*.365,1.08,.437),.072,.072,.072);
      m.add('orb',0xe69a35,new V(s*.423,.876,-.48),.137,.064,.204);
    }
    const car=m.group();
    for(let side=0;side<4;side++){
      const geo=new PlaneGeometry(1,1,10,1);
      const {position,uv}=geo.attributes;
      for(let k=0;k<position.count;k++){
        const a=(side+uv.getX(k)-.5)*Math.PI/2;
        position.setXYZ(k,.744*Math.sin(a),.467+.39*uv.getY(k),.845*Math.cos(a));
        uv.setXY(k,.126+.748*uv.getX(k),.236+uv.getY(k)*(side===2?.379:.282));
      }
      geo.computeVertexNormals();
      art.piece(car,[2,1,0,1][side],geo,0,0,0);
    }
    if(!j){
      art.panel(car,10,0,.972,-.49,1.18,.842);
      m.add('orb',red,new V(0,.729,-.5),1.37,.31,.643);
      car.add(m.group());
    }
    else {
      const pivot=new Group(),face=new Group(),back=new Group();
      pivot.position.set(0,1.273,.074);
      pivot.add(face,back);car.add(pivot);
      riders.panel(face,j%4,0,0,0,.787,.863);
      riders.panel(back,4+j%4,0,0,0,.787,.863);
      drivers.push({pivot,face,back});
    }
    moving.add(car);
    cars.push(car);
  }
  riders.finish();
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
      if(j){
        const driver=drivers[j-1];
        const eye=cars[0].position;
        driver.pivot.rotation.y=Math.atan2(eye.x-p.x,eye.z-p.z)-car.rotation.y;
        driver.face.visible=Math.cos(driver.pivot.rotation.y)<0;
        driver.back.visible=!driver.face.visible;
      }
    });
  }};
}
export const build=(kit:Kit)=>onboard(kit,'bump',make);
