import { pond } from './pond';
import { onTrack } from './track';
import { bulbs } from './lamps';
import { type Object3D, CylinderGeometry, Mesh, PlaneGeometry, type ShaderMaterial } from 'three';
import { canvas, atlas, surfaces, horizon } from '../kit/art';
import { SNOW } from '../../game/season';
import type { Kit } from '../viewer';
import { seed, tau } from '../kit/model';

function ground(night:boolean) {
  const ctx=canvas(2048,2048), rand=seed(382);
  ctx.scale(20,20);
  function rect(c:string,x:number,z:number,w:number,d:number) {
    ctx.fillStyle=c;ctx.fillRect(x,z,w,d);
  }
  function disc(c:string,x:number,z:number,r:number){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,z,r,0,tau);ctx.fill();
  }
  function tiles(x:number,z:number,w:number,h:number,size:number,colors:string[],brick=false){
    rect('#997e6b',x,z,w,h);
    const height=brick?size/2:size;
    for(let j=0;j<h/height;j++)for(let i=0;i<w/size;i++){
      const u=x+(i+(brick&&j%2?.5:0))*size,v=z+j*height;
      rect(colors[Math.floor(rand()*colors.length)],u,v,size-.035,height-.035);
      rect('#fffffc50',u,v,size-.05,.05);
    }
  }
  const stone=['#d9c6ac','#dfc9a9','#ebd9be','#e6ceb4','#dabfa2'];
  const brick=['#b65a47','#b95544','#cd735b','#d27d5e'];
  tiles(0,0,102.4,102.4,.8,stone);
  for(const [x,z,r] of [[16,15,13],[27,45,12],[6,78,15],[80,54,12],[78,81,16],[12,39,7]]){
    disc('#b8a688',x,z,r+.38);disc('#f5dec0',x,z,r+.28);disc('#749655',x,z,r);
    for(let i=0;i<r*r*3;i++){
      const a=rand()*tau,d=rand()*r;
      const u=x+d*Math.cos(a),v=z+d*Math.sin(a);
      if(!SNOW || rand()>.36) { disc('#99b763',u,v,.09); continue; }
      for(let j=0;j<7;j++){
        const off=rand()*.69,p=rand()*.35;
        disc('#bfd3dc',u+off,v+p+.05,.14);
        disc('#f3f3de',u+off,v+p,.14);
      }
    }
  }
  for(const [x,z,r] of [[50,39,13],[79,20,17]]) pond(ctx,x,z,r,rand,night);
  tiles(45,49,10,45,.5,stone);
  tiles(46,49,8,45,.5,brick,true);
  tiles(3,28,6,38,.5,brick,true);
  for(const [x,z] of [[29,76],[6,57],[50,91]]){
    disc('#b66447',x,z,8);disc('#ffe3bc',x,z,7.6);
    for(let i=0;i<32;i++){
      ctx.save();ctx.translate(x,z);ctx.rotate(i*tau/32);
      rect(i%2?'#438682':'#c5744f',-.55,6.2,1.1,1.12);
      ctx.restore();
    }
    disc('#458783',x,z,5.7);disc('#ead8ad',x,z,5.25);
  }
  for(let i=0;i<70;i++){
    const x=i%2?9.45:2.4,z=28+(i>>1);
    rect('#577243',x,z,1.3,1);
    for(let j=0;j<30;j++) rect(['#ffad31','#fffff1','#bf3826'][j%3],x+rand(),z+rand(),.16,.16);
  }
  if(night){
    for(const x of [2,9,35,45.5,54.5])for(let z=30;z<88;z+=4){
      const pool=ctx.createRadialGradient(x,z,0,x,z,2.3);
      pool.addColorStop(0,'#ffb24a');pool.addColorStop(1,'#f5952a00');
      ctx.fillStyle=pool;ctx.fillRect(x-2.3,z-2.3,4.6,4.6);
    }
    for(let i=0;i<22;i++)for(let j=0;j<28;j++){
      const u=65+i*.95;
      rect(j%4?'#ffe590aa':'#fcac4d',u+rand()*.6,16+rand()*8,.42,.12);
    }
  }
  for(const side of [3,96]){
    rect('#866349',side-.64,4,1.28,92);
    rect('#866349',4,side-.64,92,1.28);
    for(let i=4;i<96;i+=.6){
      rect('#423332',side-.68,i,1.36,.15);
      rect('#423332',i,side-.68,.15,1.36);
    }
    for(const d of [-.45,.45]){
      rect('#b2ae9c',side+d,4,.09,92);
      rect('#b2ae9c',4,side+d,92,.09);
    }
  }
  for(let i=0;i<45000;i++) rect(rand()>.5?'#fffffc44':'#42231b22',rand()*102,rand()*102,.15,.08);
  return ctx;
}

const sprites=[
  'oaktree.png','field/autumn/city/pk-bigtree.webp','city/pk-willow.png',
  SNOW?'field/snow/oaktree.webp':'pinetree.png',
  'city/fr-bed.png','city/fr-lamp.png','npc/walker.png','npc/fairticket.png','npc/fairsnack.png',
  'city/fr-balloons.png','city/fr-flagpole.png',
];
let pictures: ReturnType<typeof atlas>;
let images: HTMLImageElement[];
export async function load(){
  pictures??=atlas(sprites);
  images??=['castle','shops','rides'].map(id=>{
    const image=new Image();
    image.src=import.meta.env.BASE_URL+'view3d/'+id+'.webp';
    return image;
  });
  await Promise.all([pictures.load(),...images.map(i=>i.decode())]);
}

export function scenery(kit:Kit,light:ShaderMaterial) {
  const {scene}=kit;
  const {surface,dispose}=surfaces(kit,light);
  const rand=seed(451);
  const floor=ground(kit.night);
  const people=pictures.build(kit,light,2240);
  const walkers:{index:number;z:number}[]=[];
  const lit={at:[] as number[],radius:[] as number[],side:[] as number[]};
  function place(id:number,x:number,z:number,h:number,w=h*.76,moving=false){
    if (kit.id==='fair-train' && (Math.min(x,z,100-x,100-z)<7 && Math.min(x,z,100-x,100-z)>-3))return;
    if(onTrack(x,z,w/2+.9,h))return;
    const index=people.place(id,x,.08,z,w,h);
    if(moving) walkers.push({index,z});
    // 가로등 그림(fr-lamp)의 전구 셋 자리
    if(kit.night && id===5)for(const [dx,dy,r] of [[0,.81,.62],[-.34,.7,.42],[.38,.7,.42]]){
      lit.at.push(x,.08+h*dy,z);lit.side.push(w*dx);lit.radius.push(r);
    }
    if(!moving){
      floor.fillStyle='#42323d44';
      floor.beginPath();floor.ellipse(x-h*.19,z+h*.06,w*.53,w*.21,-.38,0,tau);floor.fill();
    }
  }
  for(let i=0;i<970;i++){
    const x=rand()*102,z=rand()*102;
    if(x>19&&x<32&&z>16&&z<28)continue;
    if ((x>63 && x<94 && z>36 && z<94) || x<5 || x>95 || z<5 || z>95 ||
      (x>5 && x<20 && z>71 && z<87) || (x>3&&x<35&&z>27&&z<66) || (x>40&&x<60&&z>50) ||
      Math.hypot(x-50,z-39)<14 || Math.hypot(x-79,z-20)<17 || Math.hypot(x-29,z-76)<8) continue;
    place(i%4,x,z,2.3+rand()*3.8);
  }
  for(const x of [2.2,10.3,35.5]) for(let i=0;i<19;i++){
    const z=28+i*2.03;
    if(x===35.5 && z>34 && z<45)continue;
    place(i%4,x,z,3+rand()*1.8);
    place(4,x-.6,z+.6,.94,1.57);
    if(i%3===0)place(5,x-1,z,2.7,.93);
  }
  for(let i=0;i<32;i++){
    place(6+i%3,46.5+rand()*7,Math.floor(i/3)*3+rand()*1.8,1.66,.91,true);
    place(4,i%2?45:55,52+i,1.14,1.65);
    place(5,i%2?45:55,52+i,3,1);
    const a=Math.floor(i/3)*tau/11+rand()*.1;
    const radius=14.4+rand()*1.6;
    place(6+i%3,50+Math.cos(a)*radius,39+Math.sin(a)*radius,1.66,.91);
    if(i%4===0)place(9,34,29+i,2.25,1.6);
  }
  for(let i=0;i<14;i++){
    const a=rand()*tau;
    place(6+i%3,29+4.3*Math.sin(a),76+4.3*Math.cos(a),1.66,.91);
  }
  for(const [x,z,r] of [[72,64,6],[84.5,72.5,6.4],[75,85,8.7],[87,52.5,6.6],[76,44,4.3],[29,76,6.4]]){
    for(let i=0;i<26;i++){
      const a=tau*i/26,dx=Math.sin(a),dz=Math.cos(a);
      const u=x+dx*r,v=z+dz*r;
      if(u>93||v>93)continue;
      if(i%7===0)place(5,u,v,2.9,1.03);
      else if(i%7===1)place(6+i%3,u,v,1.62,.86);
      else if(i%7===3 || i%7===5)place(i%4,x+dx*(r+1.8),z+dz*(r+1.8),3.9+rand()*2.4);
      else place(4,u,v,1.06,1.73);
    }
  }
  for(let j=0;j<84;j++){
    const u=7+j;
    for(const [x,z] of [[u,5.23],[5.23,u],[u,93.35],[93.35,u]]){
      if(j%9===0)place(5,x,z,2.95,1);
      else if(j%3!==0)place(4,x,z,.9,1.48);
    }
  }
  for(let i=0;i<525;i++){
    const a=i*tau/525,d=61+rand()*18;
    place(i%4,49+Math.cos(a)*d,48+Math.sin(a)*d,4+rand()*6);
  }
  if(kit.night) scene.add(bulbs(lit.at,lit.radius,lit.side));
  if(kit.night) people.cards.material.uniforms.shade={value:light.uniforms.shade.value.clone().setRGB(.12,.19,.38)};
  const base=new Mesh(new PlaneGeometry(102.4,102.4),surface(floor));
  base.rotation.x=-Math.PI/2;
  base.position.set(51.2,.04,51.2);
  scene.add(base);
  const ridge=new Mesh(new CylinderGeometry(142,142,112,96,1,true),surface(horizon(),false,true));
  ridge.position.set(46,22,46);
  scene.add(ridge);
  const walls=images.map(image=>{
    const sheet=canvas(image.width,image.height);
    sheet.drawImage(image,0,0);
    const mat=surface(sheet);
    mat.uniforms.shade={value:light.uniforms.shade.value.clone().multiplyScalar(kit.night?1.36:1.13)};
    return mat;
  });
  function panel(id:number,cell:number,w:number,h:number,parent:Object3D=scene){
    const plane=new PlaneGeometry(w,h),uv=plane.getAttribute('uv'),rows=id===1?3:2;
    for(let i=0;i<4;i++){
      uv.setXY(i,(cell%2+.012+uv.getX(i)*.976)/2,1-((cell>>1)+.012+(1-uv.getY(i))*.976)/rows);
    }
    const f=new Mesh(plane,walls[id]);
    parent.add(f);
    return f;
  }
  function front(id:number,cell:number,x:number,z:number,w:number,h:number,a:number){
    const f=panel(id,cell,w,h);
    f.position.set(x,h/2+.11,z);
    f.rotation.y=a;
  }
  front(0,0,42.58,39,6.6,7,-Math.PI/2);
  front(0,1,50,44.35,9,7,0);
  front(0,1,55.6,39,9,7,Math.PI/2);
  front(0,1,50,34.4,9,7,Math.PI);
  front(0,2,50,84,10,6,Math.PI);
  for(let i=0;i<3;i++)for(const side of [-1,1])front(1,i*2+(side+1)/2,50+side*5.42,60.5+i*9,6.6,4,-side*Math.PI/2);
  return { panel,
    update(t:number){
      const matrices=people.cards.instanceMatrix;
      for(const {index,z} of walkers) matrices.array[index*16+14]=52+(z+t*.7)%32;
      matrices.needsUpdate=true;
    },
    dispose(){people.dispose();dispose();},
  };
}
