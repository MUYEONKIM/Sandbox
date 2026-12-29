export { load } from './scenery';
export const view = 'ride';
import { Group, Vector3 as V, type ShaderMaterial } from 'three';
import type { Kit } from '../viewer';
import { Model, cream, gold, paint, red, tau, teal } from '../kit/model';
import { park } from './park';

export function build(kit:Kit) {
  const material=paint(kit);
  const animate=park(kit,material);
  const m=new Model(material);
  for(const side of [-1,1]){
    m.post(cream,side*.83,0,-.8,.084,2.2);
    m.box(gold,side*.83,-.38,0,.11,.075,1.7);
  }
  m.box(red,0,-.73,-.8,1.8,.65,.1);
  m.box(gold,0,-.38,-.8,1.8,.07,.13);
  m.box(teal,0,.93,0,1.87,.14,1.88);
  m.box(red,0,-1.02,0,1.87,.14,1.88);
  const gondola=new Group();
  gondola.add(m.group(),kit.camera);
  gondola.rotation.y=2.38;
  kit.scene.add(gondola);
  return {
    update(t:number) {
      const a=(kit.angle??0)+t*tau;
      gondola.position.set(72,14+12*Math.sin(a),13+12*Math.cos(a));
      kit.camera.rotation.set(kit.pitch-.19,kit.yaw,0,'YXZ');
      animate.update(a*120/tau);
    },
    dispose: animate.dispose,
  };
}

// ??? ?? ???? ???? ?? ?? ??? ???.
export function make(material:ShaderMaterial) {
  const m=new Model(material),back=new Group(),front=new Group(),moving=new Group();
  for(const side of [-1,1]){
    for(const x of [-1.8,1.8]){
      m.beam(teal,new V(x,0,side*.8),new V(0,5.12,side*.8),.31);
      m.box(cream,x,.21,side*.8,.5,.4,.4);
    }
    m.ball(gold,0,5.12,side*.8,.91);
    (side<0?back:front).add(m.group());
  }
  const cars:Group[]=[];
  const point=(a:number,r:number)=>new V(r*Math.cos(a),r*Math.sin(a),0);
  for(let j=0;j<36;j++){
    const a=tau*j/36,b=tau*(j+1)/36;
    m.beam(red,point(a,4.5),point(b,4.5),.16);
    m.beam(gold,point(a,4.1),point(b,4.1),.08,true);
    m.beam(cream,point(a,0),point(a,4.5),.055);
  }
  moving.add(m.group());
  for(let i=0;i<12;i++){
    m.box(i%2?red:teal,0,-.23,0,1.15,.48,.77);
    m.box(cream,0,.28,0,1.05,.52,.66);
    m.box(gold,0,.56,0,1.22,.13,.82,0,true);
    const car=m.group();
    car.position.copy(point(i*tau/12,4.5));
    moving.add(car);cars.push(car);
  }
  moving.position.y=5.12;
  return {back,front,moving,frame(a:number){
    moving.rotation.z=a;
    for(const car of cars)car.rotation.z=-a;
  }};
}
