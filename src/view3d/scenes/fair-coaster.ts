import { lamps } from './lamps';
import { load as loadPark } from './scenery';
import { cutouts, sheet } from './city-art';
export const view = 'ride';
import { Group, Quaternion, Vector3 as V, type ShaderMaterial } from 'three';
import type { Kit } from '../viewer';
import { pose, ride } from './track';
import { Model, paint, red, cream, teal, gold, iron } from '../kit/model';
import { park } from './park';
import { rolling } from './rolling';

// 맨 앞 칸의 용머리와 등. 뒤에서 본 그림이다.
const figure = sheet('coaster', 'dragon lamp');
export async function load() { await Promise.all([loadPark(), figure.load()]); }

export function coaster(material: ShaderMaterial, night: boolean) {
  const m = new Model(material);
  const steps = 580;
  const samples = Array.from({length: steps},(_,i)=>pose(i/steps));
  for(let i=0;i<steps;i++){
    const {p,q,idx} = samples[i], next=samples[(i+1)%steps];
    const at = (x:number,y:number) => new V(x,y,0).applyQuaternion(q).add(p);
    const along = (x:number,y:number,w:number,c:number,lit=false) =>
      m.beam(c,at(x,y),new V(x,y,0).applyQuaternion(next.q).add(next.p),w,lit);
    for(const x of [-.43,.43]){
      along(x,0,.115,red);
      along(x,.06,.042,0xffbc80);
      if (night && !(i%2)) m.add('ball',0xffde79,at(x*1.28,0),.115,.115,.115,undefined,true);
    }
    m.add('box',i%4 ? 0x843334 : 0xa5442c,at(0,-.105),1.19,.13,.145,q);
    along(0,-.23,.18,iron);
    if(idx<5){
      m.add('box',0x72604f,at(0,-.013),.16,.12,.22,q);
      for(const x of [-.9,.9]){
        along(x,.64,.044,gold);
        along(x,.32,.04,red);
        if(!(i%3)) m.add('box',cream,at(x,.24),.065,.9,.065,q);
      }
    }
    if(!(i%9) && !(idx>18 && idx<42)){
      const top=at(0,-.31);
      // 다른 구간을 가로지르는 기둥은 세우지 않는다.
      if(samples.some((s,j)=>Math.abs(i-j)>6 && Math.abs(i-j)<steps-6 && s.p.y<top.y-.35 && Math.hypot(top.x-s.p.x,top.z-s.p.z)<1.18)) continue;
      m.post(cream,top.x,top.y/2,top.z,.31,top.y);
      for(const y of [.23,top.y-.22]) m.post(gold,top.x,y,top.z,.4,.19);
      m.box(0x927363,top.x,.15,top.z,.62,.28,.62);
      m.box(0xb99479,top.x-.45,.035,top.z+.25,1.8,.01,.73,.52);
    }
    if(idx>81.7&&idx<83.15){
      for(let j=0;j<=8;j++){
        const angle=Math.PI*j/8;
        const r=1.56+.14*Math.sin(i*5+j);
        m.add('ball',(i+j)%3?0x635b52:0x52623a,at(r*Math.cos(angle),.45+r*Math.sin(angle)),.91,1.06,.94,q);
      }
      for(const x of [-1.13,1.13]){
        m.add('box',i%4?0x443931:0x905839,at(x,.8),.15,2.6,.54,q);
        if(!(i%4)) m.add('ball',0xffd778,at(x*.89,1.4),.15,.15,.15,undefined,true);
      }
      m.add('box',i%4?0x443931:0x905839,at(0,2),2.4,.2,.55,q);
    }
  }
  for(const x of [4.55,7.45]){
    m.box(0x8d5035,x,.58,56.6,1.48,.95,7.8);
    for(let i=0;i<31;i++) m.box(i%3?0xbe794a:0xd89759,x,1.1,52.85+i*.25,1.49,.1,.23);
    for(let i=0;i<4;i++){
      const z=53.1+i*2.3;
      m.post(red,x,2.45,z,.21,3);
      for(const y of [1.22,3.55]) m.post(gold,x,y,z,.32,.27);
      m.ball(0xffdc85,x,3.28,z,.35,true);
    }
    const q = new V(x===4.55?1:-1,0,0);
    for(let i=0;i<24;i++){
      const roof=new Quaternion().setFromAxisAngle(new V(0,0,1),q.x*.44);
      m.add('box',i%2?red:cream,new V((x+6)/2,4.22,52.5+i*.35),2.3,.13,.35,roof);
    }
    m.box(teal,x,3.8,56.6,.4,.22,8.4);
  }
  return m.group();
}

function car(material:ShaderMaterial) {
  const m=new Model(material);
  const horizontal=new Quaternion().setFromAxisAngle(new V(0,0,1),Math.PI/2);
  for(const [y,c,w] of [[-.68,red,1.29],[-.51,cream,1.3],[-.48,gold,1.32],[-.447,red,1.25]]) {
    m.add('post',c,new V(0,y,-.79),w,y===-.68?.32:.037,.51,undefined,false,'wood');
  }
  m.box(0xe88a59,0,-.423,-.96,.72,.008,.018);
  m.box(gold,0,-.422,-.668,1,.009,.035);
  for(const x of [-.51,.51]){
    m.box(red,x,-.72,-.18,.16,.51,1.2);
    m.box(cream,x,-.49,-.18,.17,.055,1.2);
    m.beam(gold,new V(x,-.53,-.4),new V(x*.72,-.275,-.52),.045);
    for(let i=1;i<=5;i++) m.ball(gold,x*i/6,-.49,-.55,.028);
  }
  m.add('post',iron,new V(0,-.275,-.52),.056,.78,.056,horizontal);
  for(const x of [-.36,.36]) m.add('post',gold,new V(x,-.275,-.52),.07,.073,.07,horizontal);
  const body=m.group();
  body.position.set(0,-.176,.022);
  return body;
}

export function build(kit: Kit) {
  const {scene,camera}=kit, material=paint(kit);
  const animate=park(kit,material);
  const track=coaster(material,kit.night);
  if(kit.night)lamps(track);
  const head=new Group();
  scene.remove(camera);
  scene.add(track,head);
  head.add(camera,car(material));
  const hood=animate.panel(2,3,1.01,.335,head);
  hood.rotation.x=-Math.PI/2;
  hood.position.set(0,-.592,-.764);
  const carved=cutouts(kit,figure.image);
  const crest=(name:string,x:number,foot:number,z:number,w:number)=>{
    const image=figure.image(name),h=w*image.height/image.width;
    return carved.place(head,name,x,foot+h/2,z,w,h);
  };
  crest('dragon',0,-.64,-.96,.25);
  for(const x of [-.51,.51]) {
    const lamp=crest('lamp',x,-.6,-.8,.17);
    if(kit.night)lamp.material.color.setHex(0xffffff);
  }
  for(let i=0;i<10;i++){
    const {p,q}=pose(.939+i*.0031);
    for(const side of [-1,1]){
      const wall=animate.panel(2,2,.83,2.21);
      wall.position.set(side*1.04,.79,0).applyQuaternion(q).add(p);
      wall.quaternion.copy(q);
      wall.rotateY(Math.PI/2);
    }
  }
  const audio=rolling();
  return {
    update(t: number, dt: number) {
      const {p,q,speed,idx}=ride(t,kit.motion);
      head.position.set(0,.95+.004*kit.motion*Math.sin(t*1600),0).applyQuaternion(q).add(p);
      head.quaternion.copy(q);
      camera.rotation.set(kit.pitch-.155,kit.yaw,0,'YXZ');
      const fov=69+speed*1.23;
      if(Math.abs(fov-camera.fov)>.1){
        camera.fov=fov;
        camera.updateProjectionMatrix();
      }
      animate.update(t*70);
      audio.update(speed,idx>1 && idx<5,dt);
    },
    pause: audio.dispose,
    dispose(){audio.dispose();animate.dispose();carved.dispose();},
  };
}
