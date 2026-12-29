import { scenery } from './scenery';
import { Vector3 as V, type ShaderMaterial } from 'three';
import { SNOW } from '../../game/season';
import type { Kit } from '../viewer';
import { Model, cream, gold, red, iron, seed, tau } from '../kit/model';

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
  m.box(SNOW?0xb0c7b7:0x83b265,45,-.3,45,300,.55,300);
  for(let i=0;i<65;i++){
    const a=i*tau/65,x=50+94*Math.cos(a),z=50+94*Math.sin(a);
    m.add('ball',SNOW?0xd5ded5:0x8ebb73,new V(x,-2,z),32,6+rand()*8,26);
  }
  for(const side of [-1,1]) {
    m.box(0xc1a889,50+side*55,0,50,2,.05,124);
    m.box(0xc1a889,50,0,50+side*55,124,.05,2);
  }
  const art=scenery(kit,material);
  function tower(x:number,z:number,r:number,h:number) {
    m.post(cream,x,h/2,z,r,h);
    for(const y of [.45,h*.65,h-.5,h]) m.post(y===h?gold:0xb96c44,x,y,z,r*1.1,.24);
    const roofHeight=r*1.17;
    m.post(0x185461,x,h+roofHeight*.5,z,r*1.28,roofHeight,true);
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      m.beam(gold,new V(x+r*.644*Math.sin(a),h,z+r*.644*Math.cos(a)),new V(x,h+roofHeight,z),.046);
    }
    m.post(gold,x,h+roofHeight,z,.31,.33);
    m.post(gold,x,h+roofHeight,z,.11,1.5);
    lamp(x,h+roofHeight+.8,z,.4);
    m.box(red,x+.52,h+roofHeight+.35,z,1,.5,.08);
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
  m.box(0x234955,50,7.92,39,11.3,1.1,9.25);
  m.box(gold,50,7.43,39,11.5,.18,9.4);
  for(let j=0;j<10;j++) {
    m.box(cream,44.44,7.15,35+j*.86,.42,.62,.52);
    m.box(cream,46+j*.86,7.15,43.5,.52,.62,.42);
  }
  tower(50,39,4,12);
  tower(44,86,3,7);tower(56,86,3,7);
  for(const x of [45,55]) for (const z of [35,43]) tower(x,z,3,8);
  for(const z of [37,41]) tower(43,z,1.62,6);
  m.box(iron,42.85,2.8,39,.4,4,2.2);
  m.box(red,39,1,39,8,.35,3);
  for(const z of [35.35,42.65]){
    m.box(gold,43.33,4.6,z,.16,3.95,1.13);
    m.box(red,43.21,4.6,z,.13,3.78,1.01);
    m.box(gold,43.1,5,z,.09,.87,.14);
    m.box(cream,43.08,5,z,.09,.14,.64);
  }
  m.box(cream,13,4,81,12,8,9);
  m.box(0x382e43,13,8.75,81,12.7,1.65,9.4);
  for(const x of [8,18]) for(const z of [77,85]){
    m.post(0xaf624a,x,5,z,2.2,10);
    m.post(0x572f3c,x,11.7,z,3,3.6,true);
    lamp(x,13.6,z,.35);
  }
  for(let j=0;j<7;j++) for(const y of [2,5.6])m.box(bulb,8+j*1.6,y,76.4,.76,1.65,.17,0,glow);
  for(const [w,y] of [[6,.5],[3.4,1.4],[1.85,2.35]]){
    m.post(cream,50,y,91,w,.45);
    m.post(0x46bec4,50,y+.25,91,w*.92,.12);
    m.post(gold,50,y+.53,91,.5,.95);
  }
  lamp(50,3.34,91,.5);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=50+side*9,z=56+i*8;
      m.box(cream,x,2,z,5,4,6.6);
      for(let j=0;j<5;j++) m.box(i%2?red:0x28525c,x,4+j*.35,z,6-j*.82,.39,7.3-j*.26);
      m.box(gold,x,5.83,z,1.65,.19,6.5);
      m.box(cream,x,3.92,z,6.15,.25,7.39);
      for(const t of [-2.83,2.83]) m.post(gold,x,5.92,z+t,.15,.61);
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
  lamp(0,9.17,0,.58);
  for (const y of [1,3.93,6.34]) for(let j=0;j<32;j++){
    const a=tau*j/32,b=tau*(j+1)/32;
    m.beam(gold,new V(5.25*Math.sin(a),y,5.25*Math.cos(a)),new V(5.25*Math.sin(b),y,5.25*Math.cos(b)),.115,glow);
  }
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
