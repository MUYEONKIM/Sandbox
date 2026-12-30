import { fireworks } from './fireworks';
import { seatmate } from './seatmate';
import { pose } from './track';
import { lamps } from './lamps';
import { scenery, STEP, parkSnow } from './scenery';
import { FAIR_LOTS as lots } from '../../game/fairLots';
import { InstancedMesh, Vector3 as V, type ShaderMaterial } from 'three';
import type { Kit } from '../viewer';
import { Model, cream, gold, red, iron, seed, tau } from '../kit/model';

export function park(kit: Kit, material: ShaderMaterial) {
  if(kit.night){
    material.uniforms.shade.value.setRGB(.20,.26,.49);
    material.uniforms.sun.value.setRGB(.58,.42,.36);
  } else if(!kit.phase || kit.phase==='morning') {
    material.uniforms.shade.value.setRGB(.82,.76,.72);
  }
  const m = new Model(material), rand = seed(300);
  const glow = kit.night || kit.phase === 'sunset';
  const bulb = glow ? 0xffec99 : gold;
  // 벽과 탑은 쌓은 돌, 지붕은 기와 무늬를 입힌다.
  const wall = (c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0) => m.box(c,x,y,z,w,h,d,a,false,'stone');
  const round = (c:number,x:number,y:number,z:number,w:number,h:number) => m.add('post',c,new V(x,y,z),w,h,w,undefined,false,'stone');
  const roof = (c:number,x:number,y:number,z:number,w:number,h:number) => m.add('roof',c,new V(x,y,z),w,h,w,undefined,false,'slab');
  const lamp = (x:number,y:number,z:number,r=.22) => m.ball(bulb,x,y,z,r,glow);
  m.add('sky',0xffffff,new V(40,0,40),350,350,350);
  const sky=m.group();
  sky.renderOrder=6;
  kit.scene.add(sky);
  for (let i=0;i<58;i++) {
    const a = i*tau/58, x=45+115*Math.sin(a), z=45+115*Math.cos(a);
    if (kit.night) {
      for (let j=0;j<6;j++) m.ball(0xe4eaff,x,15+rand()*100,z+rand()*15,.1+rand()*.25,true);
    }
  }
  m.add('box',parkSnow?0xb0c7b7:0x6f8b4e,new V(45,-.075,45),300,.1,300,undefined,false,parkSnow?'snow':'grass');
  for(let i=0;i<65;i++){
    const a=i*tau/65,x=50+94*Math.cos(a),z=50+94*Math.sin(a);
    m.add('ball',parkSnow?0xd5ded5:0x8ebb73,new V(x,-2,z),32,6+rand()*8,26);
  }
  // 가까운 객차와 건물이 가린 자리에서 먼 숲과 하늘을 다시 칠하지 않도록 한다.
  const outskirts=m.group(true);
  outskirts.renderOrder=5;
  kit.scene.add(outskirts);
  const art=scenery(kit,material);
  function tower(x:number,z:number,r:number,h:number) {
    round(cream,x,h/2,z,r,h);
    for(const y of [.45,h*.65,h-.5,h]) m.post(y===h?gold:0xb96c44,x,y,z,r*1.1,.24);
    const roofHeight=r*1.17;
    roof(0x185461,x,h+roofHeight*.5,z,r*1.28,roofHeight);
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
      m.box(gold,u,h-1.48,v,.58,1.54,.14,a);
      m.box(iron,u,h-1.48,v,.48,1.42,.16,a);
      m.box(bulb,u,h-1.43,v,.35,1.16,.21,a,glow);
      m.box(cream,u,h+.17,v,.5,.43,.3,a);
    }
  }
  // 성: 돌단 위에 서고 문은 정문 쪽(+z)을 본다.
  round(0xb99479,50,.42,39.5,21.6,.84);
  wall(0xc5ab84,50,.42,51,5.6,.84,3.4);
  wall(0xb99479,50,.2,53,5.6,.4,.7);
  wall(cream,50,4.6,37.5,15,7.6,11);
  m.box(0x234955,50,8.92,37.5,15.3,1.1,11.25,0,false,'slab');
  m.box(gold,50,8.33,37.5,15.5,.18,11.4);
  for(let j=0;j<15;j++) for(const z of [32.1,42.9]) wall(cream,43+j,8.1,z,.62,.62,.42);
  for(let j=0;j<11;j++) for(const x of [42.6,57.4]) wall(cream,x,8.1,32.5+j,.42,.62,.62);
  tower(50,37,4,14);
  for(const x of [43,57]) for (const z of [32.5,42.5]) tower(x,z,3,9.4);
  for(const x of [47,53]) tower(x,43.2,1.62,7);
  m.box(iron,50,3,43.05,2.2,4.3,.4);
  m.box(red,50,.88,46.5,2.4,.05,6.6);
  for(const x of [45.2,54.8]){
    m.box(gold,x,5,43.1,1.13,3.95,.16);
    m.box(red,x,5,43.21,1.01,3.78,.13);
    m.box(gold,x,5.4,43.3,.14,.87,.09);
  }
  art.front(0,0,50,43.32,7,7.4,0,.8);
  for(const a of [-1,1])art.front(0,1,50+a*7.6,37.5,9,7,a*Math.PI/2,.8);
  art.front(0,1,50,31.9,11,7,Math.PI,.8);
  // 정문의 두 탑과 문
  tower(44.5,86.5,3,7);tower(54.5,86.5,3,7);
  for(const a of [0,Math.PI])art.front(0,2,49.5,86.5+(a?-.05:.05),7.6,6,a);
  // 가게: 맵의 발자리 그대로 서고 앞은 +z다.
  function house(x:number,z:number,w:number,d:number,face:number,tall=4.2){
    const u=x+w/2,v=z+d/2,W=w-1,D=d-1;
    wall(cream,u,tall/2,v,W,tall,D);
    for(let j=0;j<5;j++) m.box(j%2?red:0x28525c,u,tall+.15+j*.32,v,W+.5-j*.5,.36,D+.6-j*.72,0,false,'slab');
    m.box(gold,u,tall+1.72,v,W-1.4,.17,.5);
    for(const t of [-1,1]){
      for(const k of [-1,1])m.box(bulb,u+t*W/2,tall*.5,v+k*D*.24,.12,1.5,.9,0,glow);
      m.box(cream,u,tall*.93,v+t*D/2,W+.3,.24,.3);
    }
    if(glow)m.box(0xffde92,u,2.5,v+D/2+.35,W,.12,.12,0,true);
    art.front(1,face,u,v+D/2+.08,W,tall,0);
    art.front(1,face,u,v-D/2-.08,W,tall,Math.PI);
  }
  house(37,80,6,5,0);house(57,80,6,5,3);house(69,47,6,5,1);house(69,64,6,5,2);
  house(38,88,4,3,4,3.2);house(58,88,4,3,5,3.2);
  // 귀신의 집
  const lift=STEP;
  wall(0xcdb79b,12,4+lift,76.5,8.6,8,7.4);
  m.box(0x382e43,12,8.6+lift,76.5,9.3,1.5,7.9,0,false,'slab');
  roof(0x572f3c,12,10.6+lift,76.5,6,3.4);
  for(const x of [8,16]) for(const z of [73,80]){
    round(0xaf624a,x,5+lift,z,2.2,10);
    roof(0x572f3c,x,11.7+lift,z,3,3.6);
    lamp(x,13.6+lift,z,.35);
  }
  for(const y of [2.6,6]){
    for(let j=0;j<4;j++)for(const z of [72.75,80.25])if(!(y<3&&(j===1||j===2)))m.box(bulb,9.6+j*1.6,y+lift,z,.76,1.65,.17,0,glow);
    for(let j=0;j<3;j++)for(const x of [7.65,16.35])m.box(bulb,x,y+lift,74.7+j*1.8,.17,1.65,.76,0,glow);
  }
  m.box(0x53312b,12,1.5+lift,80.25,1.9,3,.2);
  // 기차역 셋(정문 쪽 것은 기차가 스스로 그린다)
  for(const [x,z] of [[35,93],[89,89],[36,8]] as const){
    if(kit.id==='fair-train'&&x===35)continue;
    m.box(0x895438,x,.21,z,5.9,.41,3.6);
    for(const dx of [-2.5,2.5])for(const dz of [-1.4,1.4])m.post(red,x+dx,1.71,z+dz,.24,3.11);
    m.box(cream,x,1.6,z,3.4,2.4,1.5,0,false,'wood');
    for(const t of [-1,1])m.box(bulb,x+t,1.8,z,.7,1,1.6,0,glow);
    m.box(0x185461,x,3.24,z,6,.34,3.8,0,false,'slab');
    m.box(gold,x,3.06,z,5.97,.09,3.8);
    m.post(cream,x,4.1,z,1.1,1.5);m.post(0x185461,x,5.2,z,1.5,.9,true);
  }
  // 광장의 분수
  for(const [w,y] of [[4.8,.4],[2.8,1.3],[1.5,2.15]]){
    round(cream,59.5,y,65.5,w,.42);
    m.post(0x46bec4,59.5,y+.23,65.5,w*.92,.12);
    m.post(gold,59.5,y+.5,65.5,.45,.86);
  }
  lamp(59.5,3.1,65.5,.4);
  for(let i=0;i<65;i++){
    const a=i*tau/65, x=50+10.5*Math.cos(a),z=39.5+10.5*Math.sin(a);
    if(Math.abs(x-50)<3&&z>45)continue;
    round(cream,x,1.35,z,.3,1);
    lamp(x,1.95,z,.26);
    m.box(gold,x-.5*Math.sin(a),1.5,z+.5*Math.cos(a),.1,.14,1.06,-a);
  }
  const wheelScale=kit.id==='fair-swan'?5.5/12:1;
  for (const side of [-1,1]){
    m.beam(red,new V(75+side*3*wheelScale,0,13),new V(75,14*wheelScale,13),.55*wheelScale);
  }
  if(kit.id!=='fair-coaster'){
    for(let i=0;i<196;i++){
      const a=pose(i/196),b=pose((i+1)/196);
      m.beam(red,a.p,b.p,.34);
      if(i%6===0 && a.idx<18)m.post(cream,a.p.x,a.p.y*.5,a.p.z,.26,a.p.y);
    }
  }
  if(kit.id!=='fair-drop'){
    m.post(0x237378,lots.drop.x,7+STEP,lots.drop.z,1.54,14);
    m.post(red,lots.drop.x,15+STEP,lots.drop.z,3.25,2,true);
    for(const y of [.72,2,13.8])m.post(gold,lots.drop.x,y+STEP,lots.drop.z,2.24,.23);
    lamp(lots.drop.x,16+STEP,lots.drop.z,.56);
  }
  if(kit.id!=='fair-ship'){
    for(const side of [-1,1])for(const x of [83,91]){
      m.beam(0x2f7163,new V(x,0,lots.ship.z+side*1.56),new V(87,6,lots.ship.z+side*1.56),.33);
    }
    m.add('ball',red,new V(87,1,lots.ship.z),7,1.81,2.3);
    for(const x of [84,90])m.beam(gold,new V(x,1,lots.ship.z),new V(87,6,lots.ship.z),.16);
  }
  if(kit.id!=='fair-bump'){
    for(let i=0;i<15;i++)m.box(i%2?cream:red,lots.bump.x-5.6+i*.8,4.2,lots.bump.z,.8,.32,10);
    for(const x of [-5.5,5.5])for(const z of [-4.5,4.5])m.post(red,lots.bump.x+x,2,lots.bump.z+z,.39,4.4);
  }
  if(kit.id!=='fair-swing'){
    const {x:cx,z:cz}=lots.swing;
    m.post(red,cx,2.6+STEP,cz,1.34,5.2);
    m.post(cream,cx,5.9+STEP,cz,6.8,1.75,true);
    m.post(0x165657,cx,4.96+STEP,cz,6.92,.19);
    for(const y of [.3,.48,4.48,4.77])m.post(gold,cx,y+STEP,cz,1.53,.09);
    for(let i=0;i<12;i++){
      const a=i*tau/12,s=Math.sin(a),c=Math.cos(a),x=cx+s*2.95,z=cz+c*2.95;
      const seat=i%2?red:0x1e7773;
      m.beam(gold,new V(cx,4.86+STEP,cz),new V(cx+3.4*s,4.86+STEP,cz+3.4*c),.051);
      lamp(cx+3.37*s,4.79+STEP,cz+3.37*c,.18);
      for(const t of [-.32,.32]){
        m.post(gold,x+c*t,2.94+STEP,z-s*t,.036,3.9);
        m.box(gold,x+c*t,1.24+STEP,z-s*t,.04,.048,.64,a);
      }
      m.box(seat,x,1+STEP,z,.71,.13,.71,a);
      m.box(gold,x,.927+STEP,z,.73,.038,.72,a);
      m.box(seat,x-s*.31,1.265+STEP,z-c*.31,.69,.48,.09,a);
      m.box(gold,x-s*.31,1.5+STEP,z-c*.31,.71,.05,.095,a);
    }
  }
  if(kit.id!=='fair-cups'){
    m.post(cream,84.5,.24,lots.cups.z,8.6,.43);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      m.post(i%2?red:0x278c89,84.5+3*Math.sin(a),.88,lots.cups.z+3*Math.cos(a),1.51,.82);
    }
  }
  const streets=m.group(true);
  streets.renderOrder=1;
  kit.scene.add(streets);
  if(kit.night)lamps(streets);
  for(let j=0;j<32;j++){
    const a=tau*j/32,b=tau*(j+1)/32;
    const p=(a:number,r:number) => new V(0,r*Math.cos(a),r*Math.sin(a));
    if(glow) m.beam(0xffd67a,p(a,12.25),p(b,12.25),.12,true);
    m.beam(red,p(a,12),p(b,12),.38);
    m.beam(gold,p(a,10.8),p(b,10.8),.16,glow);
    m.beam(cream,p(a,0),p(a,12),.09,glow);
  }
  m.ball(gold,0,0,0,2.6,true);
  const wheel=m.group();
  const cabinCount=12;
  for(let j=0;j<cabinCount;j++){
    const color=j%2?red:0x11665f;
    m.post(color,0,-.46,0,1.83,.76);
    m.post(gold,0,-.12,0,1.88,.08);
    m.post(color,0,1.01,0,2.03,.55,true);
    m.post(gold,0,.78,0,2.05,.09);
    lamp(0,1.32,0,.22);
    for(let k=0;k<8;k++){
      const u=k*tau/8,x=Math.cos(u)*.804,z=Math.sin(u)*.804;
      m.post(cream,x,.31,z,.073,.89);
      lamp(x,.74,z,.112);
    }
  }
  const cabins=m.group(kit.id!=='fair-wheel');
  cabins.scale.setScalar(wheelScale);
  cabins.position.set(75,14*wheelScale,13);
  kit.scene.add(cabins);
  const rows=cabins.children.flatMap(obj=>obj instanceof InstancedMesh
    ? [{obj,base:obj.instanceMatrix.array.slice()}] : []);
  for(const {obj} of rows)obj.frustumCulled=false;
  wheel.scale.setScalar(wheelScale);
  wheel.position.copy(cabins.position);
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
    if(i%4===2) for(const y of [1.6,4.5]){
      m.box(cream,x,y,z,1.5,.58,.55,a);
      m.ball(cream,x+.65*Math.cos(a),y+.42,z-.65*Math.sin(a),.63);
    }
  }
  const carousel=m.group(true);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    const trim=art.panel(2,0,2.94,.72,carousel);
    trim.position.set(5.37*Math.sin(a),5.98,5.37*Math.cos(a));
    trim.rotation.y=a;
    if(i%2)for(const y of [1.6,4.5]){
      const horse=art.panel(2,1,1.98,1.91,carousel);
      horse.position.set(4.99*Math.sin(a),y,4.99*Math.cos(a));
      horse.rotation.y=a;
    }
  }
  carousel.position.set(lots.carousel.x,0,lots.carousel.z);
  carousel.scale.setScalar(.5);
  carousel.visible=kit.id!=='fair-carousel';
  kit.scene.add(carousel);
  const show = fireworks(kit);
  const neighbor = seatmate(kit);
  const wheelLights=glow?lamps(wheel,true):undefined;
  const horseLights=glow?lamps(carousel,true):undefined;
  return { panel:art.panel,dispose: art.dispose, update(time:number) {
    show?.();
    neighbor?.();
    wheelLights?.(time);horseLights?.(time);
    art.update(time);
    const clock=kit.start===undefined ? undefined : kit.start+performance.now()-kit.since;
    wheel.rotation.x=clock===undefined ? time*tau/120 : Math.PI/2-(clock%120000)*tau/120000;
    for(const {obj,base} of rows){
      const matrices=obj.instanceMatrix;
      for(let i=0;i<cabinCount;i++){
        const a=i*tau/cabinCount+wheel.rotation.x;
        const dy=12*Math.cos(a),dz=12*Math.sin(a);
        for(let j=i*obj.count/cabinCount;j<(i+1)*obj.count/cabinCount;j++){
          matrices.array[j*16+13]=base[j*16+13]+dy;
          matrices.array[j*16+14]=base[j*16+14]+dz;
        }
      }
      matrices.needsUpdate=true;
    }
    carousel.rotation.y=clock===undefined ? time*tau/60 : Math.PI/2-(clock%60000)*4*tau/60000;
  }};
}
