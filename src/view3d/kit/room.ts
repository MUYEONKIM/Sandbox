import { Model, cream, gold, iron, paint } from './model';
import type { Kit } from '../viewer';

export function room(kit: Kit, width=12, depth=10, height=5) {
  const material = paint(kit);
  const wall = new Model(material);
  const floor = new Model(material);
  floor.box(0xb37b51,0,-.06,0,width,.12,depth);
  const ground = floor.group();
  kit.press(ground,()=>{});
  wall.box(cream,0,height,0,width,.12,depth);
  for (const side of [-1,1]) {
    wall.box(0xd5aa86,0,height/2,side*depth/2,width,height,.12);
    wall.box(0x986345,side*width/2,height/2,0,.12,height,depth);
    wall.box(iron,0,.22,side*(depth/2-.08),width,.44,.12);
    const x=side*width*.31,z=-depth/2+.1;
    wall.box(iron,x,height*.55,z,width*.19,height*.54,.1);
    wall.box(kit.night?0x323658:0xaccfeb,x,height*.55,z+.06,width*.17,height*.49,.05,0,true);
    wall.box(cream,x,height*.55,z+.1,.09,height*.5,.09);
    wall.box(cream,x,height*.55,z+.1,width*.17,.09,.09);
    wall.post(gold,x,height-.4,0,.07,.8);
    wall.ball(0xffdc91,x,height-.83,0,.53,true);
  }
  const shell=wall.group();
  kit.scene.add(ground,shell);
  kit.camera.position.set(0,1.55,depth*.3);
  return material;
}
