import { scenery } from './scenery';
import { Vector3 as V, type ShaderMaterial } from 'three';
import { SNOW } from '../../game/season';
import type { Kit } from '../viewer';
import { Model, cream, gold, red, iron, teal, seed, tau } from '../kit/model';

export function park(kit: Kit, material: ShaderMaterial) {
  const m = new Model(material), rand = seed(300);
  const glow = kit.night || kit.phase === 'sunset';
  const bulb = glow ? 0xffec99 : gold;
  const lamp = (x:number,y:number,z:number,r=.22) => m.ball(bulb,x,y,z,r,glow);
  m.add('sky',0xffffff,new V(40,0,40),350,350,350);
  for (let i=0;i<58;i++) {
    const a = i*tau/58, x=45+115*Math.sin(a), z=45+115*Math.cos(a);
    if (kit.night) {
      for (let j=0;j<6;j++) m.ball(0xe4eaff,x,15+rand()*100,z+rand()*15,.1+rand()*.25,true);
    }
  }
  m.box(SNOW?0xcbd4bb:0x83b265,45,-.3,45,300,.55,300);
  const art=scenery(kit,material);
  function tower(x:number,z:number,r:number,h:number) {
    m.post(cream,x,h/2,z,r,h);
    for(const y of [.45,h*.65,h-.5,h]) m.post(y===h?gold:0xb96c44,x,y,z,r*1.1,.24);
    m.post(teal,x,h+r*.79,z,r*1.28,r*1.58,true);
    m.post(gold,x,h+r*1.6,z,.11,1.5);
    lamp(x,h+r*1.6+.8,z,.4);
    m.box(red,x+.52,h+r*1.6+.35,z,1,.5,.08);
    for(let y=1;y<h-1;y+=1.15) m.post(0xd9ad84,x,y,z,r*1.012,.054);
    for(let j=0;j<8;j++){
      const a=(j+.5)*tau/8, u=x+Math.sin(a)*r*.47, v=z+Math.cos(a)*r*.47;
      m.box(iron,u,h-1.48,v,.52,1.42,.14,a);
      m.box(bulb,u,h-1.43,v,.32,1.16,.17,a,glow);
      m.box(cream,u,h+.17,v,.5,.43,.3,a);
    }
  }
  m.post(0xb99479,50,.5,39,18,1);
  m.box(cream,50,4,39,11,7,9);
  tower(50,39,5,15);
  tower(44,86,3,7);tower(56,86,3,7);
  for(const x of [45,55]) for (const z of [35,43]) tower(x,z,3.2,10);
  for(const z of [37,41]) tower(43,z,2.1,7);
  m.box(iron,42.85,2.8,39,.4,4,2.2);
  m.box(red,39,1,39,8,.35,3);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=50+side*9,z=56+i*8;
      m.box(cream,x,2,z,5,4,6.6);
      m.post(i%2 ? red:teal,x,5,z,8,2.6,true);
      if(glow)m.box(0xffde92,x-side*3.5,2.47,z,.12,.12,7,0,true);
      m.box(red,x-side*2.6,2.5,z,1.7,.25,7);
      for(let j=-3;j<=3;j++){
        m.box(cream,x-side*2.6,2.53,z+j,1.75,.29,.45);
        m.box(bulb,x-side*2.52,1.4,z+j,.14,1.45,.6,0,glow);
      }
    }
    for(let i=0;i<14;i++){
      const x=50+side*4.5,z=50+i*3;
      m.post(iron,x,1.6,z,.14,2.9);
      m.post(gold,x,.55,z,.43,.9);
      lamp(x,3,z,.55);
    }
  }
  for(let i=0;i<65;i++){
    const a=i*tau/65, x=50+12.6*Math.cos(a),z=39+12.6*Math.sin(a);
    if(Math.abs(x-37)<1&&Math.abs(z-39)<2)continue;
    m.post(cream,x,.57,z,.38,1.06);
    lamp(x,1.26,z,.36);
    m.box(red,x-.6*Math.sin(a),.64,z+.6*Math.cos(a),.15,.22,1.27,-a);
  }
  for (const x of [68,90]) m.beam(red,new V(x,0,18),new V(79,14,20),.55);
  kit.scene.add(m.group());
  for(let j=0;j<32;j++){
    const a=tau*j/32,b=tau*(j+1)/32;
    const p=(a:number,r:number) => new V(0,r*Math.cos(a),r*Math.sin(a));
    if(glow) m.beam(0xffd67a,p(a,12.25),p(b,12.25),.12,true);
    m.beam(red,p(a,12),p(b,12),.38);
    m.beam(gold,p(a,10.8),p(b,10.8),.16,glow);
    m.beam(cream,p(a,0),p(a,12),.09,glow);
    if(!(j%2)) {
      const v=p(a,12);
      m.ball(red,v.x,v.y,v.z,2.15);
      lamp(.81,v.y,v.z,1.1);
      lamp(-.81,v.y,v.z,1.1);
    }
  }
  m.ball(gold,0,0,0,2.6,true);
  const wheel=m.group();
  wheel.position.set(79,14,20);
  kit.scene.add(wheel);
  m.post(red,0,3,0,3,6);
  for(const y of [.4,3.3,6.2]) m.post(gold,0,y,0,11,.3);
  m.post(red,0,7.6,0,12,2.7,true);
  for(let i=0;i<24;i++){
    const a=tau*i/24,x=4.7*Math.sin(a),z=4.7*Math.cos(a);
    m.post(gold,x,3.25,z,.1,6);
    m.beam(cream,new V(0,9,0),new V(x*1.24,6.4,z*1.24),.37);
    lamp(x,6.3,z,.34);
    if(i%2) for(const y of [1.6,4.5]){
      m.box(cream,x,y,z,1.5,.58,.55,a);
      m.ball(cream,x+.65*Math.cos(a),y+.42,z-.65*Math.sin(a),.63);
    }
  }
  const carousel=m.group();
  carousel.position.set(31,0,72);
  kit.scene.add(carousel);
  return { dispose: art.dispose, update(time:number) {
    art.update(time);
    wheel.rotation.x=time*tau/120;
    carousel.rotation.y=time*tau/60;
  }};
}
