import { FAIRGATE } from '../../game/hills/fairgate';
import { pond } from './pond';
import { onTrack } from './track';
import { railGap } from './rail';
import { FAIR_LOTS } from '../../game/fairLots';
import { bulbs } from './lamps';
import { type Object3D, CylinderGeometry, Mesh, PlaneGeometry, type ShaderMaterial } from 'three';
import { canvas, atlas, surfaces, horizon } from '../kit/art';
import { SNOW } from '../../game/season';
import type { Kit } from '../viewer';
import { seed, tau } from '../kit/model';

/** 땅 한 단의 높이. 맵의 한 단은 16px이고 여기의 1은 19.6px이다. */
export const STEP=16/19.6;
export const parkSnow=SNOW&&!FAIRGATE.snowless;
/** 맵(hills/fairgate.ts)의 바닥 종류(art/fairLook.ts FAIR) */
const floors=new Uint8Array(10000);
for(const [x0,y0,x1,y1,v] of FAIRGATE.built??[])for(let y=y0;y<=y1;y++)floors.fill(v>>4,x0+y*100,x1+1+y*100);
const cell=(x:number,z:number)=>FAIRGATE.rows[z]?.[x]??'.';
const keep=(x:number,z:number)=>Math.hypot(x-50,z-39.5)<14;
const step=(x:number,z:number)=>keep(x+.5,z+.5)?0:Number(cell(x,z))||0;
/** 선 자리의 높이. 성이 선 섬은 성이 스스로 돌단을 쌓는다. */
export const height=(x:number,z:number)=>step(Math.floor(x),Math.floor(z))*STEP;

const TILES:Record<number,string[]>={
  0:['#7a9c58','#749655','#81a45d','#7d9f55'],
  1:['#d9c6ac','#dfc9a9','#ebd9be','#e6ceb4','#dabfa2'],
  2:['#b65a47','#b95544','#cd735b','#d27d5e'],
  3:['#438682','#ead8ad'],4:['#8db563','#86ad5d'],5:['#c1a889','#b59c7c'],
  7:['#a8764a','#9c6b41','#b38154','#93633b'],
  8:['#c9b594','#bda886','#d4c1a2','#b39d7b'],
  9:['#f2f7f8','#9fd0e6','#6fb0d4','#d6eaf3'],
  10:['#f4c1c4','#fae3d3','#e9a3ae','#fdf0e2'],
  11:['#55506a','#4b475d','#5f5a75','#464257'],
  12:['#3f4a6e','#37415f','#49557c'],
  13:['#6f9f4a','#7fb559','#639340'],
};
const SEAM:Record<number,string>={0:'',1:'#997e6b',2:'#8d4a3a',7:'#5d3b20',8:'#7d6748',9:'#bfdbe6',10:'#d58c98',11:'#2f2c3a',12:'#2a3049'};

function ground(night:boolean) {
  const ctx=canvas(2048,2048), rand=seed(382);
  ctx.scale(20,20);
  function rect(c:string,x:number,z:number,w:number,d:number) {
    ctx.fillStyle=c;ctx.fillRect(x,z,w,d);
  }
  function disc(c:string,x:number,z:number,r:number){
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,z,r,0,tau);ctx.fill();
  }
  rect(TILES[0][1],0,0,102.4,102.4);
  // 물가는 칸마다 둥근 점을 겹쳐 모서리를 지운다.
  for(const [color,r] of [['#dbc391',1.35],['#f4e3b4',1.12],['#92ceca',.86],['#2e9299',.72]] as const)
    for(let z=0;z<100;z++)for(let x=0;x<100;x++)if(cell(x,z)==='~'&&!keep(x+.5,z+.5))disc(color,x+.5,z+.5,r);
  for(let z=0;z<100;z++)for(let x=0;x<100;x++){
    if(cell(x,z)==='~'){
      for(let i=0;i<5;i++)rect(rand()>.5?'#ffffff42':'#104d7647',x+rand(),z+rand(),rand()*.68,.08);
      if(night&&rand()<.3)rect('#ffcf7280',x+rand(),z+rand(),.33,.09);
      continue;
    }
    const kind=floors[x+z*100],colors=TILES[kind];
    if(!colors||kind===0||kind===4||kind===13){
      for(let i=0;i<9;i++)disc(rand()>.5?'#99b763':'#6d8f4c',x+rand(),z+rand(),.09);
      if(kind===13)for(let i=0;i<12;i++)rect(['#f28ba0','#ffd45e','#ffffff','#c48ae0'][i%4],x+rand(),z+rand(),.16,.16);
      if(parkSnow&&kind===0&&rand()<.3)for(let i=0;i<5;i++)disc('#f3f3de',x+rand()*.7,z+rand()*.5,.14);
      continue;
    }
    rect(SEAM[kind],x,z,1,1);
    // 널은 긴 쪽으로, 벽돌은 반씩 어긋나게, 나머지는 네모로 깐다.
    const [w,h]=kind===7?[1,.5]:kind===8?[1/3,1]:kind===2?[.5,.25]:kind===12?[1,1]:[.5,.5];
    for(let v=0,row=0;v<.99;v+=h,row++)for(let u=0;u<.99;u+=w){
      const color=kind===9||kind===3?colors[(row+Math.round(u/w)+(kind===9&&rand()>.7?2:0))%colors.length]:colors[Math.floor(rand()*colors.length)];
      rect(color,x+u,z+v,w-.035,h-.035);
      rect('#fffffc50',x+u,z+v,w-.05,.04);
    }
    if(kind===12&&(x+z)%2===0)rect('#f5c64e',x-.08,z-.08,.16,.16);
  }
  // 둥근 길의 두 가장자리와 성에 이르는 곧은 길의 가장자리
  ctx.lineWidth=.22;ctx.strokeStyle='#fff1cc';
  for(const r of [14.2,17.4]){
    ctx.beginPath();ctx.arc(50,39.5,r,Math.PI,0);ctx.lineTo(50+r,62.5);ctx.arc(50,62.5,r,0,Math.PI);ctx.closePath();ctx.stroke();
  }
  pond(ctx,50,39.5,13,rand,night);
  disc('#c5ab84',50,39.5,10.9);
  for(let z=29;z<51;z++)for(let x=39;x<61;x++)if(Math.hypot(x+.5-50,z+.5-39.5)<10.3)for(const [u,v] of [[0,0],[.5,0],[0,.5],[.5,.5]])rect(TILES[1][Math.floor(rand()*5)],x+u,z+v,.465,.465);
  for(let z=49;z<53;z+=.5)for(let x=47;x<53;x+=.5)rect(TILES[1][Math.floor(rand()*5)],x,z,.465,.465);
  for(const [x,z,r] of [[50,56,3.1],[50,66,5.4],[50,91,3.4]]){
    disc('#c99a4c',x,z,r);disc('#438682',x,z,r*.96);disc('#ead8ad',x,z,r*.82);
    for(let i=0;i<8;i++){
      ctx.save();ctx.translate(x,z);ctx.rotate(i*tau/8);
      ctx.fillStyle='#d9b978';ctx.beginPath();ctx.moveTo(-r*.13,-r*.2);ctx.lineTo(0,-r*.76);ctx.lineTo(r*.13,-r*.2);ctx.fill();
      ctx.restore();
    }
    disc('#c99a4c',x,z,r*.17);
  }
  for(const side of [3.5,96.5]){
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
  for(let i=0;i<22000;i++) rect(rand()>.5?'#fffffc44':'#42231b22',rand()*102,rand()*102,.15,.08);
  return ctx;
}

// 바깥 숲과 사람
const sprites=[
  'oaktree.png','field/autumn/city/pk-bigtree.webp','city/pk-willow.png',
  parkSnow?'field/snow/oaktree.webp':'pinetree.png',
  'npc/walker.png','npc/fairticket.png','npc/fairsnack.png',
];
/** 맵에 선 것 가운데 세워 그릴 그림. 오른쪽은 이 그림으로 대신하는 비슷한 것이다. */
const STANDS:Record<string,string[]>={
  'city/hm-tree-a':['town/street-tree-snow'],'city/hm-tree-b':[],'pinetree':[],'ruin/mp-pine-a':[],'ruin/mp-pine-s':['ruin/mp-bush'],
  'ruin/fo-tree-b':['ruin/fo-tree-c'],'ruin/fo-tree-a':[],'ruin/cl-tree-c':['ruin/cl-tree-a','ruin/cl-tree-b','ruin/bn-dead-a'],
  'city/pk-willow':[],'ruin/y-cherry':['ruin/y-sapling'],'land/y-weep':[],'land/m-oak':['land/m-house'],'land/m-tall':[],'ruin/m-red':['ruin/m-stool'],
  'ruin/w-lean':['ruin/w-lean-b'],'ruin/w-pampas':['city/pk-reeds'],
  'city/dn-bulbtree':[],'city/pk-topiary':[],'city/pk-roses':['city/pk-hydrangea','city/pk-tulips'],'city/pk-marigold':['city/pk-daisies'],
  'city/bf-lamp':[],'city/rv-lamp':[],'ruin/k-lantern':[],'ruin/f-lamp':['ruin/fo-glow-d'],'city/fr-lamp':['ruin/m-lamp','ruin/w-lamp'],'city/fr-flagpole':['ruin/w-flag','ruin/w-flag-b'],
  'ruin/w-pin':['ruin/w-pin-b'],'city/bf-planter-a':[],'city/fr-bed':[],'city/bf-parasol-teal':[],'city/bf-parasol-red':[],
  'ruin/cl-boulder':['ruin/c-rocks-a','ruin/mp-rock'],'land/fm-woodpile':[],'land/c-mine':[],'land/u-car':['land/u-loco','land/fm-wagon','land/tc-cart'],
  'city/fr-stall':['city/fr-popcorn'],'city/fr-balloons':['city/fr-bunch'],'city/bf-cart-a':['city/bf-cart-b','city/bf-cart-c','city/bf-cart-d'],
  'land/n-light':[],'land/n-crane':['land/k-haul'],'city/rv-bollard':['city/rv-buoy','city/fr-barrel'],
  'city/pg-sky':[],'land/tc-arch-x':[],'city/fr-arch-x':[],'city/pg-candy-x':[],'city/pg-harbor-x':[],'city/pg-bell':[],'city/pg-bolt':[],'land/cl-gate-x':[],'land/oc-well':[],'land/f-fountain':[],
};
const names=Object.keys(STANDS);
const standOf=new Map(names.flatMap((name,i)=>[name,...STANDS[name]].map(n=>[n,i] as const)));
const LIT=/lamp|lantern|bulbtree|n-light/;
const files=names.map(name=>name+'.png');
let stands: ReturnType<typeof atlas>[];
let pictures: ReturnType<typeof atlas>;
let images: HTMLImageElement[];
export async function load(){
  pictures??=atlas(sprites);
  stands??=Array.from({length:Math.ceil(files.length/16)},(_,i)=>atlas(files.slice(i*16,i*16+16)));
  images??=['castle','shops','rides'].map(id=>{
    const image=new Image();
    image.src=import.meta.env.BASE_URL+'view3d/'+id+'.webp';
    return image;
  });
  await Promise.all([pictures.load(),...stands.map(sheet=>sheet.load()),...images.map(i=>i.decode())]);
}

export function scenery(kit:Kit,light:ShaderMaterial) {
  const {scene}=kit;
  const {surface,dispose}=surfaces(kit,light);
  const rand=seed(451);
  const floor=ground(kit.night);
  const people=pictures.build(kit,light,900);
  const walkers:{index:number;z:number}[]=[];
  const lit={at:[] as number[],radius:[] as number[]};
  const taken=new Set<number>();
  function clear(x:number,z:number,w:number,h:number){
    return !(kit.id==='fair-train'&&railGap(x,z)<w/2+1.3)&&!onTrack(x,z,w/2+.9,h);
  }
  function shade(x:number,z:number,w:number,h:number){
    floor.fillStyle='#42323d44';
    floor.beginPath();floor.ellipse(x-h*.12,z+h*.05,w*.4,w*.17,-.38,0,tau);floor.fill();
  }
  function place(id:number,x:number,z:number,h:number,w=h*.76,moving=false){
    if(!clear(x,z,w,h))return;
    const index=people.place(id,x,.08+height(x,z),z,w,h);
    if(moving) walkers.push({index,z});
  }
  const cards=stands.map(sheet=>sheet.build(kit,light,1400));
  function stand(sprite:string,x:number,y:number,wide=1,deep=1){
    for(let j=0;j<deep;j++)for(let i=0;i<wide;i++)taken.add(x+i+(y+j)*100);
    const id=standOf.get(sprite);
    if(id===undefined)return;
    const {w,h}=stands[id>>4].size(id&15);
    const u=x+wide/2,v=y+deep/2,W=w/22.6,H=h/19.6;
    if(!w||!clear(u,v,Math.min(W,3),H))return;
    cards[id>>4].place(id&15,u,.05+height(u,v),v,W,H);
    shade(u,v,W,H);
    if(kit.night&&LIT.test(sprite)){lit.at.push(u,height(u,v)+H*.8,v);lit.radius.push(.7);}
  }
  for(const tree of FAIRGATE.trees??[])stand(tree.sprite??'pinetree',tree.x,tree.y);
  for(const prop of FAIRGATE.props??[])stand(prop.sprite,prop.x,prop.y,prop.w,prop.d);
  if(kit.night)for(let i=0;i<lit.at.length;i+=3){
    const x=lit.at[i],z=lit.at[i+2];
    const pool=floor.createRadialGradient(x,z,0,x,z,2.3);
    pool.addColorStop(0,'#ffb24a');pool.addColorStop(1,'#f5952a00');
    floor.fillStyle=pool;floor.fillRect(x-2.3,z-2.3,4.6,4.6);
  }
  // 탈것이 선 자리와 그 둘레 한 칸 반에는 손님이 서지 않는다.
  for(const {x,z,w,d} of Object.values(FAIR_LOTS))for(let v=Math.floor(z-d/2-1.5);v<z+d/2+1.5;v++)for(let u=Math.floor(x-w/2-1.5);u<x+w/2+1.5;u++)taken.add(u+v*100);
  // 손님: 성으로 가는 길을 걷는 사람과, 바닥이 깔린 빈 칸에 선 사람
  for(let i=0;i<32;i++)place(4+i%3,47.5+rand()*5,Math.floor(i/3)*3+rand()*1.8,1.66,.91,true);
  for(let i=0,n=0;i<4000&&n<190;i++){
    const x=5+Math.floor(rand()*90),z=5+Math.floor(rand()*90),at=x+z*100;
    if(!floors[at]||floors[at]===6||taken.has(at)||cell(x,z)==='~'||keep(x,z))continue;
    taken.add(at);n++;
    place(4+n%3,x+.5,z+.5,1.66,.91);
  }
  for(let i=0;i<640;i++){
    const a=i*tau/640,d=58+rand()*22,x=50+Math.cos(a)*d,z=50+Math.sin(a)*d;
    if(x>-1&&x<101&&z>-1&&z<101||z>95&&x>46&&x<54)continue;
    place(i%4,x,z,4+rand()*6);
  }
  if(kit.night) scene.add(bulbs(lit.at,lit.radius));
  if(kit.night) for(const sheet of [people,...cards]) sheet.cards.material.uniforms.shade={value:light.uniforms.shade.value.clone().setRGB(.12,.19,.38)};
  // 땅의 단: 칸의 모서리마다 둘레 네 칸 가운데 가장 높은 단에 맞춰 올린다.
  const land=new PlaneGeometry(100,100,100,100),spots=land.getAttribute('position'),uv=land.getAttribute('uv');
  for(let j=0;j<=100;j++)for(let i=0;i<=100;i++){
    const at=i+j*101;
    spots.setXYZ(at,i,.04+STEP*Math.max(step(i,j),step(i-1,j),step(i,j-1),step(i-1,j-1)),j);
    uv.setXY(at,i/102.4,1-j/102.4);
  }
  const base=new Mesh(land,surface(floor));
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
  function front(id:number,cell:number,x:number,z:number,w:number,h:number,a:number,up=0){
    const f=panel(id,cell,w,h);
    f.position.set(x,h/2+.11+up,z);
    f.rotation.y=a;
  }
  return { panel,front,
    update(t:number){
      const matrices=people.cards.instanceMatrix;
      for(const {index,z} of walkers) matrices.array[index*16+14]=52+(z+t*.7)%32;
      matrices.needsUpdate=true;
    },
    dispose(){people.dispose();for(const sheet of cards)sheet.dispose();dispose();},
  };
}
