import { FAIRGATE } from '../../game/hills/fairgate';
import { pond } from './pond';
import { onTrack } from './track';
import { railGap, route } from './rail';
import { FAIR_LOTS } from '../../game/fairLots';
import { bulbs } from './lamps';
import { CanvasTexture, type Object3D, Group, CylinderGeometry, Mesh, PlaneGeometry, type ShaderMaterial } from 'three';
import { canvas, atlas, surfaces, horizon } from '../kit/art';
import { SNOW } from '../../game/season';
import type { Kit } from '../viewer';
import { loadGrain, Model, seed, tau } from '../kit/model';
import { cutout } from '../kit/clear';
import { floorPaint, WET } from './park-floor';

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

// 칸 경계의 중점을 잇는다. 모서리마다 반 칸씩 깎아 돌을 놓고 수면 쪽에는 낮은 옆면을 남긴다.
function embankment(ctx:CanvasRenderingContext2D, stone:Model) {
  const water=(x:number,z:number)=>cell(x,z)==='~';
  for(let z=1;z<100;z++)for(let x=1;x<100;x++){
    if(keep(x,z)||step(x,z)||step(x-1,z)||step(x,z-1)||step(x-1,z-1))continue;
    const tiles=[water(x-1,z-1),water(x,z-1),water(x,z),water(x-1,z)];
    if(!tiles.some(Boolean)||tiles.every(Boolean))continue;
    const sides=[[0,-.5],[.5,0],[0,.5],[-.5,0]];
    const edge=sides.filter((_,i)=>tiles[i]!==tiles[(i+1)%4]);
    for(let i=0;i<edge.length;i+=2){
      const [ax,az]=edge[i],[bx,bz]=edge[i+1];
      const u=x+(ax+bx)/2,v=z+(az+bz)/2;
      if(ax+bx&&az+bz){
        ctx.fillStyle=tiles.filter(Boolean).length===1?'#dbc9a6':'#2e9299';
        ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x+ax,z+az);ctx.lineTo(x+bx,z+bz);ctx.fill();
      }
      const a=Math.atan2(az-bz,bx-ax),length=Math.hypot(ax-bx,az-bz);
      stone.box(0x916956,u,.091,v,length+.06,.161,.29,a);
      stone.box((x+z)%3?0xffe2b0:0xe6c395,u,.196,v,length-.019,.093,.34,a);
    }
  }
}

// 단차가 양쪽에 없는 줄은 한 면으로 잇는다. 모든 줄이 꼭짓점을 공유해 이음매에 틈이 없다.
function terrain(){
  const levels=new Uint8Array(101*101);
  const columns=new Set([0,100]), rows=new Set([0,100]);
  for(let z=0;z<=100;z++)for(let x=0;x<=100;x++){
    const at=x+z*101;
    const h=levels[at]=Math.max(step(x,z),step(x-1,z),step(x,z-1),step(x-1,z-1));
    if(x&&h!==levels[at-1])columns.add(x-1).add(x);
    if(z&&h!==levels[at-101])rows.add(z-1).add(z);
  }
  const xs=[...columns].sort((a,b)=>a-b),zs=[...rows].sort((a,b)=>a-b);
  const land=new PlaneGeometry(100,100,xs.length-1,zs.length-1);
  const positions=land.getAttribute('position'),uv=land.getAttribute('uv');
  let at=0;
  for(const z of zs)for(const x of xs){
    positions.setXYZ(at,x,.04+STEP*levels[x+z*101],z);
    uv.setXY(at++,x/102.4,1-z/102.4);
  }
  return land;
}

function ground({night,id}:Kit,stone:Model) {
  const ctx=canvas(1280,1280), rand=seed(382);
  ctx.scale(12.5,12.5);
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
  embankment(ctx,stone);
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
  // 꼬마기차가 도는 길. 기차를 탔을 때는 진짜 선로가 놓이니 자갈길만 깐다.
  const line=route.getSpacedPoints(400).map(p=>[p.x+FAIR_LOTS.train.x,p.z+FAIR_LOTS.train.z]);
  function trace(color:string,width:number,shift=0){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
    for(let i=0;i<line.length-1;i++){
      const [x,z]=line[i],[u,v]=line[i+1],d=Math.hypot(u-x,v-z);
      ctx.lineTo(x+(z-v)/d*shift,z+(u-x)/d*shift);
    }
    ctx.closePath();ctx.stroke();
  }
  trace('#a58f6c',1.9);
  if(id!=='fair-train'){
    ctx.setLineDash([.17,.43]);trace('#5b3d2e',1.36);ctx.setLineDash([]);
    for(const d of [-.45,.45])trace('#d8ceb0',.11,d);
  }
  for(let i=0;i<22000;i++) rect(rand()>.5?'#fffffc44':'#42231b22',rand()*102,rand()*102,.15,.08);
  return ctx;
}

// 정면에서 그린 세 장의 그림에 있는 칸 번호와 실제 폭, 높이. 맵의 발자리는 그대로 쓴다.
const stands=new Map<string,[number,number,number]>();
function prop(cell:number,w:number,h:number,...names:string[]){
  for(const name of names)stands.set(name,[cell,w,h]);
}
prop(0,2.84,6.13,'pinetree','ruin/mp-pine-a');
prop(1,2.64,3.47,'city/hm-tree-a','town/street-tree-snow');
prop(2,1.89,3.71,'ruin/mp-pine-s','ruin/mp-bush');
prop(3,2.93,3.79,'city/hm-tree-b');
prop(4,4.32,5.1,'city/pk-willow','land/y-weep');
prop(5,3.58,4.41,'ruin/y-cherry','ruin/y-sapling');
prop(6,2.91,4.6,'ruin/fo-tree-a');
prop(7,3.24,4.28,'ruin/w-lean','ruin/w-lean-b');
prop(8,3.44,4.11,'ruin/cl-tree-c','ruin/cl-tree-a','ruin/cl-tree-b','ruin/bn-dead-a');
prop(11,2.49,5.36,'ruin/fo-tree-b','ruin/fo-tree-c');
prop(12,2.06,3.34,'city/dn-bulbtree');
prop(13,1.93,1.72,'city/pk-roses','city/pk-hydrangea','city/pk-tulips');
prop(14,1.67,1.43,'city/pk-marigold','city/pk-daisies');
prop(15,1.52,2.09,'ruin/w-pampas','city/pk-reeds');
prop(16,1.53,3.58,'city/bf-lamp','city/fr-lamp','ruin/m-lamp','ruin/w-lamp');
prop(17,1.29,3.64,'city/rv-lamp');
prop(18,1.17,3.41,'ruin/k-lantern');
prop(19,1.26,3.26,'ruin/f-lamp','ruin/fo-glow-d');
prop(20,2.29,5.22,'land/n-light');
prop(21,1.61,3.53,'city/fr-flagpole','ruin/w-flag','ruin/w-flag-b');
prop(22,1.43,2.83,'ruin/w-pin','ruin/w-pin-b');
prop(23,1.06,1.56,'city/rv-bollard','city/rv-buoy','city/fr-barrel');
prop(24,2.38,2.66,'city/bf-parasol-teal');
prop(25,2.38,2.66,'city/bf-parasol-red');
prop(26,1.88,1.42,'ruin/cl-boulder','ruin/c-rocks-a','ruin/mp-rock');
prop(27,4.21,4.37,'land/f-fountain');
prop(28,2.04,3.65,'city/pg-bell');
prop(29,2.27,3.4,'city/pg-bolt');
prop(30,5.63,5.32,'land/cl-gate-x');
prop(31,5.85,6.32,'land/m-oak','land/m-house');
prop(31,1.96,2.79,'ruin/m-red','ruin/m-stool','land/m-tall');
prop(32,1.48,1.27,'city/bf-planter-a');
prop(33,2.1,1.51,'city/fr-bed');
prop(34,2.15,1.81,'land/fm-woodpile');
prop(35,2.51,2.33,'land/u-car','land/u-loco','land/fm-wagon','land/tc-cart');
prop(36,3.1,3.43,'city/fr-stall','city/fr-popcorn');
prop(37,2.18,2.55,'city/bf-cart-a','city/bf-cart-b','city/bf-cart-c','city/bf-cart-d');
prop(38,2.96,3.16,'land/oc-well');
prop(39,4.6,4.37,'land/c-mine');
prop(40,1.4,1.84,'city/pk-topiary');
prop(41,2.27,2.55,'city/fr-balloons','city/fr-bunch');
prop(42,2.97,2.87,'land/n-crane','land/k-haul');
prop(43,5.6,5.07,'city/pg-sky');
prop(44,4.98,5.21,'land/tc-arch-x');
prop(45,5.23,4.99,'city/fr-arch-x');
prop(46,5.2,5.12,'city/pg-candy-x');
prop(47,5.36,5.1,'city/pg-harbor-x');

const blank=atlas([]);
const LIT=/lamp|lantern|bulbtree|n-light/;
let images:HTMLImageElement[];
let pending:Promise<void[]>|undefined;
export async function load(){
  if(pending)return void await pending;
  images=['trees','fair/streets','fair/props','fair/guests','fair/facades'].map(id=>{
    const image=new Image();
    image.src=import.meta.env.BASE_URL+'view3d/'+id+'.webp';
    return image;
  });
  pending=Promise.all([...images.map(image=>image.decode()),loadGrain()]);
  try { await pending; } catch(error){ pending=undefined; throw error; }
}

// 각 기구에서 크게 보이는 두 종류는 원본 512px, 다음 여섯은 256px, 원경은 128px.
// 1024px 한 장에 담아 같은 나무를 멀리서 볼 때도 같은 그림을 쓴다.
function canopySheet(kit:Kit, image:HTMLImageElement){
  const lot=FAIR_LOTS[kit.id.slice(5) as keyof typeof FAIR_LOTS];
  const sizes=Array.from({length:16},(_,i)=>({i,weight:0}));
  for(const t of [...(FAIRGATE.trees??[]),...(FAIRGATE.props??[])]){
    const p=stands.get(t.sprite??'pinetree');
    if(!p||p[0]>=16)continue;
    const [i,,h]=p;
    const d=kit.id==='fair-train'?railGap(t.x,t.y)
      :kit.id==='fair-wheel'?Math.hypot(t.x-72,Math.max(0,Math.abs(t.y-13)-12))
      :lot?Math.hypot(t.x-lot.x,t.y-lot.z):Math.hypot(t.x-50,t.y-39);
    sizes[i].weight=Math.max(sizes[i].weight,h/(1+d));
  }
  const page=canvas(1024,1024),regions:[number,number,number][]=[];
  sizes.sort((a,b)=>b.weight-a.weight).forEach(({i},j)=>{
    const [u,v,size]=j<2?[j*2,0,2]:j<8?[(j-2)%4,2+Math.floor((j-2)/4),1]
      :[2+(j%4)*.5,j<12?3:3.5,.5];
    page.drawImage(image,i%4*512,(i>>2)*512,512,512,u*256,v*256,size*256,size*256);
    regions[i]=[u,v,size];
  });
  return {page,regions};
}

export function scenery(kit:Kit,light:ShaderMaterial) {
  const {scene}=kit;
  const {surface,dispose}=surfaces(light);
  const rand=seed(451);
  const stones=new Model(light);
  const floor=ground(kit,stones);
  scene.add(stones.group());
  const trees=canopySheet(kit,images[0]);
  const cards=images.slice(0,4).map((image,i)=>{
    const page=i===0 ? trees.page : canvas(image.width,image.height);
    if(i)page.drawImage(image,0,0);
    const parts=blank.build(kit,light,[1800,720,560,240][i],page);
    parts.cards.renderOrder=i===0?4:3;
    return parts;
  });
  const garden=new Group();
  garden.renderOrder=3;
  for(const batch of cards)garden.add(batch.cards);
  scene.add(garden);
  const [forest,,,people]=cards;
  const looks=new Int8Array(10000).fill(-1);
  const walkers:{index:number;z:number;speed:number}[]=[];
  const promenade:{index:number;x:number;z:number}[]=[];
  const lit={at:[] as number[],radius:[] as number[]};
  const taken=new Set<number>();
  function clear(x:number,z:number,w:number,h:number){
    if(kit.id==='fair-train'&&railGap(x,z)<w/2+1.48)return false;
    if(kit.id==='fair-wheel'&&Math.hypot(x-72,z-13)<w/2+2.6)return false;
    if(kit.id==='fair-drop'&&Math.hypot(x-57.5,z-10.5)<w/2+4.8)return false;
    if(kit.id==='fair-flume'&&Math.abs(x-26.5)<3.65+w/2&&Math.abs(z-23)<2.2+w/2)return false;
    return !onTrack(x,z,w/2+(kit.id==='fair-coaster'?1.85:.9),h);
  }
  function shade(x:number,z:number,w:number,h:number){
    floor.fillStyle='#42323d44';
    floor.beginPath();floor.ellipse(x-h*.12,z+h*.05,w*.4,w*.17,-.38,0,tau);floor.fill();
  }
  function guest(id:number,x:number,z:number,moving=false){
    if(!clear(x,z,.84,2.12))return;
    if(kit.id==='fair-coaster'&&onTrack(x,z,3.55,4.9))return;
    const at=Math.floor(x)+Math.floor(z)*100;
    let nearby=0;
    for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
      const other=looks[at+dz*100+dx];
      if(other>=0)nearby|=1<<other;
    }
    for(let i=0;i<16&&(nearby&(1<<id));i++)id=(id+5)%16;
    looks[at]=id;
    const h=1.65+(id%4)*.049;
    const index=people.place(id,x,.041+height(x,z),z,h*.54,h);
    if(moving)walkers.push({index,z,speed:(id%4===1||id%4===2?-1:1)*(.54+id*.017)});
    else shade(x,z,.73,1.5);
  }
  function stand(sprite:string,x:number,y:number,wide=1,deep=1){
    for(let j=0;j<deep;j++)for(let i=0;i<wide;i++)taken.add(x+i+(y+j)*100);
    const u=x+wide/2,v=y+deep/2;
    const info=stands.get(sprite);
    if(!info)return;
    const [id,W,H]=info;
    if(!clear(u,v,Math.min(W,3),H))return;
    if(id<16)forest.region(...trees.regions[id],u,.05+height(u,v),v,W,H);
    else cards[id>>4].place(id&15,u,.05+height(u,v),v,W,H);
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
  for(let i=0;i<32;i++)guest(i*7%16,47.5+rand()*5,52+Math.floor(i/3)*3+rand()*1.8,true);
  for(let i=0,n=0;i<4000&&n<190;i++){
    const x=5+Math.floor(rand()*90),z=5+Math.floor(rand()*90),at=x+z*100;
    if(!floors[at]||floors[at]===6||taken.has(at)||cell(x,z)==='~'||keep(x,z))continue;
    taken.add(at);n++;
    guest((n*11+x+z*3)%16,x+.5,z+.5);
  }
  if(kit.id==='fair-drop'){
    // 높은 단의 산책로에 있는 사람들. 앉은 쪽마다 다른 행인이 지나간다.
    for(const [i,x,z] of [[3,50.5,12.5],[8,52.5,14.5],[1,55.5,16.5],[12,59.5,16.5],[6,62.5,13.5]]){
      const index=people.place(i,x,.04+height(x,z),z,.91,1.74);
      promenade.push({index,x,z});
    }
  }
  for(let i=0;i<640;i++){
    const a=i*tau/640,d=58+rand()*22,x=50+Math.cos(a)*d,z=50+Math.sin(a)*d;
    if(x>-1&&x<101&&z>-1&&z<101||z>95&&x>46&&x<54)continue;
    const h=4+rand()*6;
    if(clear(x,z,h*.76,h))forest.region(...trees.regions[[1,10,4,11,9,0][i%6]],x,.05,z,h*.76,h);
  }
  if(kit.night) scene.add(bulbs(lit.at,lit.radius));
  if(kit.night) for(const sheet of cards) sheet.cards.material.uniforms.shade={value:light.uniforms.shade.value.clone().setRGB(.12,.19,.38)};
  const kinds=floors.slice();
  for(let i=0;i<10000;i++)if(cell(i%100,Math.floor(i/100))==='~')kinds[i]=WET;
  const colors=cutout(new CanvasTexture(floor.canvas));
  const paving=floorPaint(kinds,colors,light,[50,39.5,10.9,13,14.2],kit.night);
  const base=new Mesh(terrain(),paving.material);
  base.renderOrder=2;
  garden.add(base);
  const sky=canvas(2304,288);
  sky.imageSmoothingEnabled=true;
  sky.drawImage(horizon().canvas,0,0,sky.canvas.width,sky.canvas.height);
  const ridge=new Mesh(new CylinderGeometry(142,142,112,96,1,true),surface(sky,false,true));
  ridge.material.forceSinglePass=true;
  ridge.position.set(46,22,46);
  scene.add(ridge);
  const faces=images[4],sheet=canvas(896,600);
  sheet.drawImage(faces,0,0,sheet.canvas.width,sheet.canvas.height);
  const walls=surface(sheet);
  walls.uniforms.shade={value:light.uniforms.shade.value.clone().multiplyScalar(kit.night?1.36:1.13)};
  function panel(id:number,cell:number,w:number,h:number,parent:Object3D=scene){
    const idx=id===0?cell:id===1?3+cell:cell===3?11:9+cell;
    const plane=new PlaneGeometry(w,h),uv=plane.getAttribute('uv');
    for(let i=0;i<4;i++){
      uv.setXY(i,(idx%4+.012+uv.getX(i)*.976)/4,1-((idx>>2)+.012+(1-uv.getY(i))*.976)/3);
    }
    const f=new Mesh(plane,walls);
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
      paving.time.value=t;
      const matrices=people.cards.instanceMatrix;
      for(const {index,z,speed} of walkers)matrices.array[index*16+14]=52+((z-52+t*speed)%32+32)%32;
      for(const {index,x,z} of promenade){
        const u=x+1.03*Math.sin(t*.51+index);
        matrices.array[index*16+12]=u;
        matrices.array[index*16+13]=.04+height(u,z);
      }
      matrices.needsUpdate=true;
    },
    dispose(){for(const sheet of cards)sheet.dispose();colors.dispose();dispose();},
  };
}
