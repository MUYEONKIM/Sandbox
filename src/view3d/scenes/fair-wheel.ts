export { load } from './scenery';
export const view = 'ride';
import { Group } from 'three';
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
  gondola.rotation.y=.96;
  kit.scene.add(gondola);
  return {
    update(t:number) {
      const a=(kit.angle??0)+t*tau;
      gondola.position.set(76,14+12*Math.sin(a),20+12*Math.cos(a));
      kit.camera.rotation.set(kit.pitch-.19,kit.yaw,0,'YXZ');
      animate.update(a*120/tau);
    },
    dispose: animate.dispose,
  };
}
