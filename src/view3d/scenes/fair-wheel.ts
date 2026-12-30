import { loadParts, paintwork } from './paintwork';
export const load=loadParts('wheel');
export const view = 'ride';
import { Group, Vector3 as V, type ShaderMaterial } from 'three';
import type { Kit } from '../viewer';
import { Model, cream, gold, iron, paint, red, tau, teal } from '../kit/model';
import { park } from './park';

export function build(kit:Kit) {
  const material=paint(kit);
  const animate=park(kit,material);
  const art=paintwork(material,'wheel');
  const floor=paintwork(material,'wheel','floors');
  const m=new Model(material);
  for(const side of [-1,1]){
    m.post(cream,side*.83,0,-.8,.084,2.2);
    m.box(0x985226,side*.83,-.38,0,.11,.075,1.7,0,false,'wood');
    m.box(gold,side*.776,-.377,0,.012,.019,1.7);
  }
  m.box(0x673622,0,-.86,-.82,1.8,.59,.065,0,false,'wood');
  m.box(gold,0,-.565,-.82,1.8,.025,.06);
  m.box(teal,0,.93,0,1.87,.14,1.88);
  m.box(red,0,-1.02,0,1.87,.14,1.88);
  const gondola=new Group();
  gondola.renderOrder=-4;
  gondola.add(m.group(),kit.camera);
  art.panel(gondola,3,0,-.03,-.746,1.96,1.48);
  m.post(gold,0,.67,-.75,.018,.45);
  art.panel(gondola,11,0,-.651,-.705,1.71,.482);
  art.panel(gondola,9,0,.345,-.719,.118,.195);
  floor.panel(gondola,1,0,-.94,0,1.855,1.855,0,-Math.PI/2);
  floor.finish();
  art.finish();
  gondola.add(m.group());
  kit.scene.add(gondola);
  return {
    update(t:number) {
      const a=(kit.angle??0)+t*tau;
      gondola.position.set(72,14+12*Math.sin(a),13+12*Math.cos(a));
      const {x,y,z}=gondola.position;
      gondola.rotation.y=Math.atan2(x-50,z-39);
      const slope=(y-6)/Math.hypot(x-50,z-39);
      kit.camera.position.y=.764*slope;
      kit.camera.rotation.set(kit.pitch-Math.atan(slope),kit.yaw,0,'YXZ');
      animate.update(a*120/tau);
    },
    dispose: animate.dispose,
  };
}


export function make(material:ShaderMaterial) {
  const art=paintwork(material,'wheel');
  const m=new Model(material),back=new Group(),front=new Group(),moving=new Group();
  for(const side of [-1,1]){
    for(const x of [-1.8,1.8]){
      m.beam(teal,new V(x,0,side*.8),new V(0,5.12,side*.8),.31);
      art.panel(side<0?back:front,4,x*.5,2.56,side*.96,.51,5.49,0,0,Math.sign(x)*.338);
      m.box(cream,x,.21,side*.8,.5,.4,.4);
    }
    art.panel(side<0?back:front,2,0,5.12,side*1.03,1.67,1.67);
    m.ball(gold,0,5.12,side*.8,.91);
    (side<0?back:front).add(m.group());
  }
  const cars:Group[]=[];
  const point=(a:number,r:number)=>new V(r*Math.cos(a),r*Math.sin(a),0);
  for(let j=0;j<36;j++){
    const a=tau*j/36,b=tau*(j+1)/36;
    const p=point((a+b)/2,4.32);
    for(const s of [-1,1])art.panel(moving,5,p.x,p.y,s*.12,.78,.43,0,0,(a+b)/2+Math.PI/2);
    m.beam(red,point(a,4.5),point(b,4.5),.16);
    m.beam(gold,point(a,4.1),point(b,4.1),.08,true);
    m.beam(cream,point(a,0),point(a,4.5),.055);
  }
  moving.add(m.group());
  for(let i=0;i<12;i++){
    m.box(i%2?red:teal,0,-.23,0,1.15,.48,.77);
    m.box(iron,0,.21,0,.8,.4,.52);
    m.box(gold,0,.56,0,1.22,.13,.82,0,true);
    const car=m.group();
    for(const s of [-1,1])art.panel(car,i%2,0,.04,s*.431,1.37,1.47);
    car.position.copy(point(i*tau/12,4.5));
    moving.add(car);cars.push(car);
  }
  art.finish();
  moving.position.y=5.12;
  return {back,front,moving,frame(a:number){
    moving.rotation.z=a;
    for(const car of cars)car.rotation.z=-a;
  }};
}
