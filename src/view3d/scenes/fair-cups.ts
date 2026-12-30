import { CircleGeometry, Group, LatheGeometry, TorusGeometry, Vector2, Vector3, type ShaderMaterial } from 'three';
import { red, teal, cream, gold, tau } from '../kit/model';
import { chassis, onboard, platform } from './midway';
import { loadParts, paintwork } from './paintwork';
import type { Kit } from '../viewer';
export const load=loadParts('cups');
export const view='ride';

export function make(material:ShaderMaterial){
  const {model:m,back,front,moving,seat,spin}=chassis(material);
  const glaze=paintwork(material,'cups','base',true);
  const art=paintwork(material,'cups');
  const floor=paintwork(material,'cups','floors');
  platform(m,4.36);
  art.panel(back,5,0,.455,0,8.57,8.57,0,-Math.PI/2);
  m.post(teal,0,.74,0,1.24,.52);
  m.add('tube',0xa9592c,new Vector3(0,.99,0),1.61,.09,1.61,undefined,false,'wood');
  m.add('tube',gold,new Vector3(0,1.029,0),1.626,.021,1.626);
  // 꽃 하나가 담긴 자기 무늬의 두 가장자리를 거울처럼 잇는다.
  function roses(mesh:LatheGeometry){
    const uv=mesh.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,Math.abs((uv.getX(i)*8+1)%2-1));
    return mesh;
  }
  const pot=new LatheGeometry([[.39,0],[.62,.12],[.77,.38],[.81,.71],[.71,1.12],[.53,1.24],[.58,1.32]].map(([r,h])=>new Vector2(r,h)),48);
  glaze.piece(back,0,roses(pot),0,1.02,0);
  m.post(red,0,2.46,0,1.15,.34,true);
  m.add('orb',gold,new Vector3(0,2.66,0),.22,.22,.22);
  art.panel(back,4,0,1.89,.06,2.64,1.92);
  back.add(m.group());
  const cups:Group[]=[];
  for(let i=0;i<8;i++){
    const a=i*tau/8,c=[red,teal,cream][i%3];
    m.post(cream,0,.55,0,2.06,.09);
    m.post(gold,0,.625,0,1.1,.15);
    m.post(c,0,.81,0,1.08,.29);
    m.post(gold,0,1.055,0,.063,.275);
    const cup=m.group();
    art.panel(cup,3,0,.605,0,2.05,2.05,0,-Math.PI/2);
    art.vessel(cup,(i+1)%3,0,.67,0,[[.39,0],[.58,.13],[.73,.32],[.84,.57],[.86,.78],[.89,.82]]);
    const porcelain=new LatheGeometry([[.84,.82],[.79,.57],[.69,.32],[.49,.13],[.39,0]].map(([r,h])=>new Vector2(r,h)),40);
    glaze.piece(cup,0,roses(porcelain),0,.67,0);
    const handle=new TorusGeometry(.246,.046,12,24,Math.PI);
    handle.rotateZ(-Math.PI/2);
    const positions=handle.attributes.position;
    for(let j=0;j<positions.count;j++){
      positions.setX(j,positions.getX(j)+.348*positions.getY(j));
    }
    glaze.piece(cup,0,handle,.767,1.181,0);
    glaze.piece(cup,0,new TorusGeometry(.862,.033,8,32),0,1.49,0,0,Math.PI/2);
    art.panel(cup,7,0,1.42,.03,.48,.4);
    cup.position.set(2.88*Math.sin(a),0,2.88*Math.cos(a));
    cups.push(cup);
    moving.add(cup);
  }
  for(const cup of cups)floor.piece(cup,2,new CircleGeometry(.72,32),0,.964,0,0,-Math.PI/2);
  floor.finish();
  art.finish();
  glaze.finish();
  cups[0].renderOrder=-4;
  cups[0].add(seat);
  seat.position.set(0,2.027,.694);
  seat.rotation.x=-.163;
  return {back,front,moving,seat,motion:(t:number)=>spin(t)/2,
    frame(a:number){moving.rotation.y=a; cups.forEach((cup,i)=>cup.rotation.y=i*tau/8+(i%2?2:-2)*a);}};
}

// 손잡이 위에서 시작한 끌기만 회전에 쓴다.
export function build(kit:Kit) {
  const world=onboard(kit,'cups',make);
  const canvas=kit.layer.querySelector('canvas')!;
  const center=new Vector3();
  let finger=-1,last=0,angle=0,speed=0;
  const down=(e:PointerEvent)=>{
    center.set(0,1.42,.03).applyMatrix4(kit.camera.parent!.parent!.matrixWorld).project(kit.camera);
    const x=(center.x+1)*innerWidth/2,y=(1-center.y)*innerHeight/2;
    if(center.z>1||Math.hypot(e.clientX-x,e.clientY-y)>innerHeight*.19)return;
    finger=e.pointerId;
    last=e.clientX;
    canvas.setPointerCapture(finger);
    e.stopImmediatePropagation();
  };
  const drag=(e:PointerEvent)=>{
    if(finger!==e.pointerId)return;
    speed=Math.max(-3,Math.min(3,speed+(e.clientX-last)*.029));
    last=e.clientX;
    e.stopImmediatePropagation();
  };
  const up=(e:PointerEvent)=>{if(e.pointerId===finger)finger=-1;};
  canvas.addEventListener('pointerdown',down,true);
  canvas.addEventListener('pointermove',drag,true);
  canvas.addEventListener('lostpointercapture',up);
  return {
    update(t:number,dt:number){
      world.update(t);
      angle+=speed*dt*kit.motion;
      speed*=Math.exp(-dt*1.3);
      kit.camera.parent!.parent!.rotation.y+=angle;
    },
    dispose(){
      canvas.removeEventListener('pointerdown',down,true);
      canvas.removeEventListener('pointermove',drag,true);
      canvas.removeEventListener('lostpointercapture',up);
      world.dispose();
    },
  };
}
