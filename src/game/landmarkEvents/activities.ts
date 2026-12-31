import { element } from '../../ui/dom';
import type { Modal } from '../../ui/modal';
import type { Hand } from '../../net/landmarkEvents';
import type { Reveal } from './reveal';
import { Coach, endButton, HandShow } from './coach';

import { spriteUrl } from '../../art/sprites';
import { sound } from '../../sound/engine';
import { supabase } from '../../net/supabase';

type XY = [number,number];
type Painter = (t: number) => void;
export interface Board {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  point(e: PointerEvent): XY;
  icon(index: number, p: XY, size: number): void;
  line(a: XY,b: XY,color?: string): void;
  finish(): void;
}

const texture = (name: string) => import.meta.env.BASE_URL+'view3d/'+name+'.webp';

const pieces: Record<string,string[]> = {
  castle: ['cl-shield','oc-helmet','oc-lamp'],
  tree: ['wt-nuts','wt-shoot','wt-young','wt-leaves','wt-daisy'],
  cape: ['pr-mirror','pr-mirror','pr-mirror'],
  ice: ['i-shard','i-spike','i-tusk'],
  pagoda: ['b-shoot','b-lantern','mp-drum'],
  buried: ['d-rocks-a','d-jars','d-rose'],
  old: [],
  white: ['f-bloom','f-lotus','f-drop'],
  geode: ['cg-shard-a','cg-shard-b','cg-shard-c'],
  bone: ['bv-claw','bv-vert','bv-bone'],
  wind: [],
  maple: ['y-petals','wt-leaves','y-cherry'],
  coral: ['coral-red','coral-fan','coral-fish'].map(name=>texture('hill/'+name)),
  snow: ['i-ski','i-cotton','i-tusk'],
  tea: ['b-tea','b-jar','b-shoot'],
  mist: [],
  cliff: ['wt-basket','c-rocks-b','c-pots'],
  hill: ['w-puff','w-ear','w-daisy'],
  mush: ['wt-knob','wt-shoot','wt-jar'],
  lake: ['n-fish','n-ring','n-bollard'],
  volcano: ['v-pot','v-lava-b','v-char'],
  train: ['n-ring','t-half-a','b-lantern'],
};

const art = (name: string) => {
  const img = new Image();
  img.src = name.includes('/') ? name : spriteUrl('ruin/'+name);
  return img;
};

function mechanics(site: string, b: Board) {
  const {ctx,canvas,point} = b;
  const sprites = (pieces[site] ?? ['wt-daisy','wt-leaves','wt-nuts']).map(art);
  const draw = (i: number,x: number,y: number,size=36,angle=0) => {
    const img = sprites[i % sprites.length];
    if (!img.naturalWidth) return;
    const scale = size / Math.max(img.naturalWidth,img.naturalHeight);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    if (site==='coral') ctx.imageSmoothingEnabled=true;
    if (site==='coral' && i===2) {
      // 물고기 그림은 세 칸씩 네 줄이다. 셋째 줄의 노란 물고기 한 마리만 쓴다.
      const w=img.naturalWidth/3,h=img.naturalHeight/4;
      ctx.drawImage(img,0,h*2,w,h,-size/2,-size*h/w/2,size,size*h/w);
    } else {
      ctx.scale(scale,scale);
      ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);
    }
    ctx.restore();
  };
  const tap = (fn: (x:number,y:number) => void) => {
    canvas.onpointerdown = e => fn(...point(e));
  };
  const drag = (fn: (x:number,y:number) => void) => {
    canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); fn(...point(e)); };
    canvas.onpointermove = e => { if (canvas.hasPointerCapture(e.pointerId)) fn(...point(e)); };
  };
  /** 누를 물건: 어두운 둥근 판과 금빛 테 위에 놓는다 */
  const put = (i: number,x: number,y: number,r: number,size=r*1.65,angle=0) => {
    ctx.fillStyle='#180d08d9';
    ctx.strokeStyle='#c1913f';
    ctx.lineWidth=2.5;
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth=1;
    draw(i,x,y,size,angle);
  };
  return {draw,put,tap,drag};
}

/** 장치에서 다음에 할 손짓. ok가 false면 아직 때가 아니라 기다린다 */
export interface Move {
  kind: 'tap' | 'hold' | 'drag' | 'rub';
  at: XY;
  to?: XY;
  ok?: boolean;
  /** 누를 것을 두르는 금빛 테의 반지름. 없으면 30 */
  r?: number;
}

export interface Device {
  paint: Painter;
  /** 끝낸 칸(0~3) */
  steps(): number;
  /** 다음에 할 것. 끝났으면 없다 */
  next(): Move | undefined;
  /** 스스로 한 걸음. 되풀이해 부르면 끝난다 */
  help(): void;
  /** 헛손질한 수 */
  misses(): number;
}

/** 원화의 중심축과 테두리는 고정하고 양쪽 접시와 사슬만 위아래로 옮긴다.
 * 저울에 손을 댔을 때만 바탕을 바꾼다. */
function balancePainting(view: HTMLElement) {
  const scale=element('',view,'canvas') as HTMLCanvasElement;
  scale.width=scale.height=384;
  scale.style.width=scale.style.height='100%';
  const ctx=scale.getContext('2d')!;
  const image=art(import.meta.env.BASE_URL+'landmark-events/wind-lock.webp');
  let high=1;
  const rise=(x:number)=>{
    const d=x-192;
    // 접시가 있는 폭은 그대로, 저울대가 걸린 곳에서만 기울인다.
    const k=Math.max(0,Math.min(1,(Math.abs(d)-12)/64,(192-Math.abs(d))/32));
    return Math.round(-high*Math.sign(d)*k*14);
  };
  const draw=()=>{
    if(!image.naturalWidth || !scale.isConnected)return;
    for(let x=0;x<384;){
      const dy=rise(x);
      let w=1;
      while(x+w<384 && rise(x+w)===dy)w++;
      // 가운데 기둥 아래쪽과 받침대, 탁자는 원래 자리에 남긴다.
      const end=Math.min(249,128+Math.max(0,Math.abs(x-192)-25)*5);
      ctx.drawImage(image,x,0,w,68,x,0,w,68+dy);
      ctx.drawImage(image,x,68,w,end-68,x,68+dy,w,end-68);
      ctx.drawImage(image,x,end,w,20,x,end+dy,w,20-dy);
      x+=w;
    }
  };
  image.onload=draw;
  return (side:number)=>{
    if(!side)scale.remove();
    else { high=side;draw(); }
  };
}

export function mechanism(site: string, b: Board, view: HTMLElement): Device {
  const {ctx,canvas,line} = b;
  const {draw,put: place,tap: listen,drag: follow} = mechanics(site,b);
  let step=0, t=0, last=-1, misses=0, fine=true, helping=false;
  // 헛손질한 자리의 물건은 잠깐 흔들린다
  let press:XY=[0,0], slip:XY=[0,0], slipAt=-1;
  const jolt=(x:number,y:number)=>{
    const u=(t-slipAt)/.45;
    return u<1&&Math.hypot(x-slip[0],y-slip[1])<48?Math.sin(u*22)*8*(1-u):0;
  };
  const icon:Board['icon']=(i,[x,y],size)=>b.icon(i,[x+jolt(x,y),y],size);
  const put:typeof place=(i,x,y,...rest)=>place(i,x+jolt(x,y),y,...rest);
  const advance = () => {
    if (step===3) return;
    sound.play('switch_on');
    last=t;
    fine=true;
    if (++step===3) {
      canvas.onpointerdown=canvas.onpointermove=null;
      b.finish();
    }
  };
  // 손을 댔다 뗄 때까지 나아간 것이 없으면 헛손질이다
  let down=false;
  canvas.addEventListener('pointerdown',e=>{fine=false;down=true;press=b.point(e);},{capture:true});
  const up=()=>{
    if(down&&!fine){
      misses++;
      slip=press;
      slipAt=t;
    }
    down=false;
  };
  canvas.addEventListener('pointerup',up);
  canvas.addEventListener('pointercancel',()=>{down=false;});
  // 긋는 줄은 손가락을 따라오고, 놓치면 떠난 자리로 되돌아간다
  let pull:XY|undefined;
  const tether=([u,v]:XY)=>{
    if(!pull)return;
    if(!down){
      pull=[pull[0]+(u-pull[0])*.3,pull[1]+(v-pull[1])*.3];
      if(Math.hypot(pull[0]-u,pull[1]-v)<4)pull=undefined;
    }
    if(!pull)return;
    ctx.lineCap='round';
    for(const [width,color] of [[9,'#7a4a12'],[5,'#fff0a8']] as const){
      ctx.lineWidth=width;
      line([u,v],pull,color);
    }
    ctx.lineCap='butt';
    ctx.lineWidth=1;
  };
  let touch=(_x:number,_y:number)=>{};
  const tap=(fn:(x:number,y:number)=>void)=>{touch=fn;listen(fn);};
  const drag=(fn:(x:number,y:number)=>void)=>{touch=fn;follow(fn);};
  const notes = (i:number)=>sound.play((['sk_cup','level_tick','pickup'] as const)[i]);
  const slots = [-85,0,85];
  const hit = (x:number) => slots.findIndex(v=>Math.abs(v-x)<43);
  const order = site==='pagoda' ? [2,0,1] : [0,2,1];
  let render: Painter, next: () => Move;
  let help=()=>{const {at,to}=next();touch(...(to??at));};
  if (site==='sky') {
    const polar=(angle:number,r:number):XY=>[r*Math.cos(angle),r*Math.sin(angle)];
    const radii=[49,78,106], target=[1.1,3.8,5.5];
    const angles=target.map((a,i)=>a-(i%2?-1:1)*Math.PI/3);
    tap((x,y)=>{
      const [u,v]=polar(angles[step],radii[step]);
      if(Math.abs(Math.hypot(x,y)-radii[step])<=20||Math.hypot(x-u,y-v)<34)advance();
    });
    next=()=>({kind:'tap',at:polar(angles[step],radii[step])});
    render=()=>radii.forEach((r,i)=>{
      const a=target[i];
      if(i>=step)icon(2,polar(a,r),34);
      icon(1,polar(i<step?a:angles[i],r),i===step?34+3*Math.sin(4*t):31);
      if(i<step)icon(0,polar(a,r),24);
    });
  } else if (site==='wreck') {
    const wave=()=>Math.sin(t*2.4);
    tap((x,y)=>{
      if(Math.hypot(x-step*77+77,y)>34)return;
      if(wave()<.22&&!helping){sound.play('fish_cast');return;}
      advance();
    });
    next=()=>({kind:'tap',at:[step*77-77,0],ok:wave()>=.22});
    render=()=>{
      for(let i=0;i<3;i++)icon(i<step?4:3,[i*77-77,i<step?-24:0],i===step?62+Math.sin(4*t)*4:55);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-118,-112,236,219,9);
      ctx.clip();
      ctx.beginPath();
      for(let x=-160;x<=160;x+=2)ctx.lineTo(x,wave()*67+Math.sin(x/14+t*3)*6+Math.cos(x/8+t*2)*3);
      ctx.strokeStyle='#c7ffffae';ctx.stroke();
      ctx.lineTo(160,160);ctx.lineTo(-160,160);ctx.closePath();
      ctx.fillStyle='#074968bc';ctx.fill();ctx.restore();
    };
  } else if (site==='snow') {
    const tracks:XY[]=[[-80,-62],[-60,-9],[-104,56],[-58,119]];
    drag((x,y)=>{
      if(down)pull=[x,y];
      const [u,v]=tracks[step+1];
      if(Math.hypot(x-u,y-v)<34)advance();
    });
    next=()=>({kind:'drag',at:tracks[step],to:tracks[step+1]});
    render=()=>{
      if(step<3)tether(tracks[step]);
      tracks.forEach((pos,i)=>{
        if (i<=step)icon(0,pos,27);
        else if (i===step+1)icon(2,pos,39+Math.cos(5*t)*7);
      });
    };
  } else if (site==='train') {
    const plates=[-102,-17,83], ticket=[1,2,0];
    tap((x,y)=>{
      if (Math.abs(x)>85) return;
      const plate=plates.findIndex(v=>Math.abs(v-y)<41);
      if (plate===ticket[step])advance();
      else if(plate>=0)sound.play('strike_wood');
    });
    next=()=>({kind:'tap',at:[0,plates[ticket[step]]]});
    render=()=>{
      ticket.forEach((plate,i)=>{
        // 금빛 발판 위에서 표시의 수가 보이게 어두운 바탕을 깐다
        ctx.fillStyle='#1c0f08d0';
        ctx.beginPath();ctx.roundRect(-i*14-20+jolt(0,plates[plate]),plates[plate]-19,i*28+40,38,9);ctx.fill();
        for(let j=0;j<=i;j++)icon(i<step?0:2,[(j-i/2)*28,plates[plate]],i===step?28+4*Math.sin(5*t):23);
      });
    };
  } else if (['pagoda','geode'].includes(site)) {
    let beat=-1;
    const cue = (time:number)=>Math.floor(time*1.65)%7;
    tap((x,y)=>{
      const i=hit(x);
      // 위에 뜬 빛을 눌러도 그 물건을 누른 것이다. 다른 것을 눌러도 찬 칸은 그대로다
      if (i<0 || y<-40 || y>92) return;
      notes(i);
      if (i===order[step]) advance();
    });
    next=()=>({kind:'tap',at:[slots[order[step]],44],r:41});
    render=time=>{
      const current=cue(time);
      if (current!==beat && current<3) notes(order[current]);
      beat=current;
      slots.forEach((x,i)=>{
        put(i,x,44,41);
        // 빛은 다음에 누를 것 위에만 뜬다
        if (step<3 && order[step]===i) icon(0,[x,-14],38+5*Math.sin(5*time));
      });
      order.slice(0,step).forEach((i,n)=>put(i,(n-1)*56,-95,24));
    };
  } else if (['old','mist'].includes(site)) {
    const cleared = new Set<number>();
    // 성에와 이끼는 한 장에 미리 칠한다. 닦은 곳만 지워 손이 멎어 있을 때에는 한 번만 그린다.
    const frost=site==='mist';
    const veil=document.createElement('canvas');
    veil.width=veil.height=640;
    const paint=veil.getContext('2d')!;
    paint.setTransform(2,0,0,2,320,320);
    const pattern=art(texture(frost?'hill/castle-frost':'hill/moss'));
    const erase=(cell:number)=>{
      const x=(cell%10)*24-108,y=Math.floor(cell/10)*24-108;
      const edge=paint.createRadialGradient(x,y,13,x,y,31);
      edge.addColorStop(0,'black');
      edge.addColorStop(1,'transparent');
      paint.globalCompositeOperation='destination-out';
      paint.fillStyle=edge;
      paint.fillRect(x-31,y-31,62,62);
    };
    const coat=()=>{
      paint.globalCompositeOperation='source-over';
      paint.clearRect(-160,-160,320,320);
      if(frost){
        // 네 유리창만 흐리게 하고 창틀과 등불은 그대로 둔다.
        for(const x of [-93,7])for(const y of [-110,-8]){
          const fog=paint.createLinearGradient(x,y,x+70,y+92);
          fog.addColorStop(0,'#e6f6fff2');
          fog.addColorStop(.55,'#aecdedcf');
          fog.addColorStop(1,'#f6ffffeb');
          paint.fillStyle=fog;
          paint.fillRect(x,y,88,90);
          if(pattern.naturalWidth)paint.drawImage(pattern,x,y,88,90);
        }
      } else {
        paint.fillStyle='#475232';
        paint.fillRect(-132,-132,264,264);
        if(pattern.naturalWidth)paint.drawImage(pattern,-132,-132,264,264);
        const edge=paint.createRadialGradient(0,0,68,0,0,131);
        edge.addColorStop(0,'#000e');
        edge.addColorStop(1,'transparent');
        paint.globalCompositeOperation='destination-in';
        paint.fillStyle=edge;
        paint.fillRect(-132,-132,264,264);
      }
      cleared.forEach(erase);
    };
    pattern.onload=coat;
    coat();
    const clear=(cell:number)=>{
      if(cleared.has(cell))return;
      cleared.add(cell);
      erase(cell);
      fine=true;
      if (cleared.size>=(step+1)*13) advance();
    };
    // 이미 닦은 칸 위를 지나가면 가장 가까운 안 닦은 칸이 닦인다: 어디를 문질러도 넓어진다
    let under=-1;
    const wipe=(i:number,j:number)=>{
      const k=j*10+i;
      if(k===under)return;
      under=k;
      let found=k;
      if(cleared.has(k)){
        let gap=Infinity;
        for(let c=0;c<100;c++){
          const far=cleared.has(c)?Infinity:Math.hypot(c%10-i,Math.floor(c/10)-j);
          if(far<gap)[found,gap]=[c,far];
        }
      }
      clear(found);
    };
    let from:XY|undefined;
    canvas.addEventListener('pointerdown',()=>{from=undefined;under=-1;},{capture:true});
    drag((x,y)=>{
      // 빠르게 문질러도 지나간 자리가 빠지지 않게 사이를 채운다
      const [u,v]=from??[x,y], n=Math.ceil(Math.hypot(x-u,y-v)/10)||1;
      from=[x,y];
      for(let k=1;k<=n;k++){
        const i=Math.floor((u+(x-u)*k/n+120)/24),j=Math.floor((v+(y-v)*k/n+120)/24);
        if(step<3)wipe(Math.max(0,Math.min(9,i)),Math.max(0,Math.min(9,j)));
      }
    });
    // 가운데 줄부터 훑는다
    const sweep=Array.from({length:60},(_,k)=>{const row=Math.floor(k/10);return (row+2)*10+(row%2?9-k%10:k%10);});
    next=()=>{
      // 가장 많이 남은 줄
      const left=[2,3,4,5,6,7].map(row=>sweep.filter(c=>Math.floor(c/10)===row&&!cleared.has(c)).length);
      return {kind:'rub',at:[0,(left.indexOf(Math.max(...left))+2)*24-108]};
    };
    help=()=>{
      const before=step;
      for(const cell of sweep.filter(c=>!cleared.has(c)).slice(0,7)){
        clear(cell);
        if(step!==before)break;
      }
    };
    render=()=>ctx.drawImage(veil,-160,-160,320,320);
  } else if (['tree','white','tea'].includes(site)) {
    const p:XY[]=site==='tree'?[[18,-121],[56,-59],[-45,6],[65,70]]:[[-102,-86],[6,-38],[-50,42],[88,96]];
    if(site==='white')p.reverse();
    drag((x,y)=>{
      if(down)pull=[x,y];
      const [u,v]=p[Math.min(step+1,3)];
      if(Math.hypot(x-u,y-v)<34) advance();
    });
    next=()=>({kind:'drag',at:p[step],to:p[step+1]});
    render=time=>{
      p.forEach((_,i)=>{
        if(!i)return;
        // 다음에 그을 줄이 빛난다
        const near=i===step+1;
        ctx.lineWidth=near?9:4;
        ctx.globalAlpha=near?.45+.25*Math.sin(5*time):.4;
        line(p[i-1],p[i],near?'#ffcf5c':'#2a1a0d');
        ctx.globalAlpha=1;
        ctx.lineWidth=near?4:3;
        line(p[i-1],p[i],i<=step?'#bcffff':near?'#fff3b8':'#e8dcae');
      });
      ctx.lineWidth=1;
      if(step<3)tether(p[step]);
      p.forEach(([x,y],i)=>{
        put(i,x,y,29);
      });
      const [x,y]=p[step];
      icon(0,[x,y],36+6*Math.cos(5*time));
    };
  } else if (site==='ice') {
    const frost:XY[]=[[0,-120],[0,-18],[0,78]];
    let warm=false;
    canvas.onpointerdown=e=>{
      const [x,y]=b.point(e), [u,v]=frost[step];
      if(Math.hypot(x-u,y-v)>50)return;
      canvas.setPointerCapture(e.pointerId);
      warm=true;
      last=t;
      sound.play('switch_on');
    };
    canvas.onpointercancel=canvas.onpointerup=()=>{warm=false;};
    next=()=>({kind:'hold',at:frost[step]});
    help=advance;
    render=()=>{
      // 누르고 있으면 저절로 녹는다. 손을 떼어야 다음 것을 누른다
      if(warm && t-last>.5){warm=false;advance();}
      frost.forEach((pt,i)=>{
        if(i<step)icon(0,pt,22);
        if(i!==step)return;
        const heat=warm?Math.min(1,(t-last)/.5):0;
        icon(2,pt,52+4*Math.sin(4*t));
        if(warm)icon(0,pt,64*heat);
      });
    };
  } else if (site==='volcano') {
    let pressure=0, needle=0, face:CanvasGradient|undefined;
    tap((_x,y)=>{
      if (y<62||t-last<.15)return;
      pressure=Math.min(1,pressure+.39);
      last=t;
      fine=true;
      sound.play('sk_pour');
      if(pressure>=(step+1)*.3)advance();
    });
    next=()=>({kind:'tap',at:[0,110]});
    render=()=>{
      if(step!==3)pressure=Math.max(0,pressure-.005);
      needle+=((step===3?1:pressure)-needle)*.35;
      // 그림의 바늘은 움직이지 않으므로 눈금판을 덮고 새로 그린다
      if(!face){
        face=ctx.createRadialGradient(-20,-45,10,0,-25,92);
        face.addColorStop(0,'#e6dabb');face.addColorStop(.75,'#c6b591');face.addColorStop(1,'#8d7650');
      }
      ctx.fillStyle=face;
      ctx.beginPath();ctx.arc(0,-25,91,0,Math.PI*2);ctx.fill();
      for(let i=0;i<=20;i++){
        const a=Math.PI*(1+i/20), r=i%5?79:70;
        ctx.lineWidth=i%5?2:4;
        line([Math.cos(a)*r,-25+Math.sin(a)*r],[Math.cos(a)*87,-25+Math.sin(a)*87],'#241710');
      }
      icon(2,[78,-25],36);
      const a=Math.PI*(1+needle), tip:XY=[Math.cos(a)*74,-25+Math.sin(a)*74];
      for(const [width,color] of [[9,'#241710'],[5,'#a3271b']] as const){
        ctx.lineWidth=width;
        line([-Math.cos(a)*18,-25-Math.sin(a)*18],tip,color);
      }
      ctx.lineWidth=1;
      for(const [r,color] of [[13,'#241710'],[9,'#d9a441']] as const){
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,-25,r,0,Math.PI*2);ctx.fill();
      }
      icon(0,tip,step===3?46:26);
      icon(0,[0,110],36+Math.sin(6*t)*9);
    };
  } else if(site==='bone') {
    // 안내문 아래로 드러나는 대롱 세 개의 입구 중심
    const holes:XY[]=[[-78,-8],[23,-85],[73,-25]];
    const breath=()=>Math.sin(t*3.1);
    tap((x,y)=>{
      const [u,v]=holes[step];
      if(Math.hypot(x-u,y-v)<35 && (helping||breath()<.35))advance();
    });
    next=()=>({kind:'tap',at:holes[step],ok:breath()<.35,r:17});
    render=()=>{
      if(step===3)return;
      const [x,y]=holes[step];
      if(breath()<.35)icon(2,[x,y],22);
    };
  } else if(site==='lake') {
    const bob=()=>Math.sin(t*3)*20;
    tap((x,y)=>{
      if(Math.hypot(x-111,y-42)<47 && (helping||bob()>6&&t-last>.45))advance();
    });
    next=()=>({kind:'tap',at:[111,42],ok:bob()>6});
    render=()=>icon(0,[111,39+bob()],bob()>6?36:15);
  } else if(site==='maple') {
    let leaf:XY=[-94,102];
    const stack:XY[]=[[-94,102],[53,109],[-110,-117]], first=[1,0,2];
    drag((x,y)=>{
      if (!helping&&Math.hypot(x-leaf[0],y-leaf[1])>65)return;
      leaf=[x,y];
      if(Math.hypot(x,y-14)<29){advance();leaf=stack[step]??[0,14];}
    });
    next=()=>({kind:'drag',at:leaf,to:[0,14],r:37});
    render=()=>{
      // 가운데에 놓지 못한 잎은 제자리로 돌아간다
      const home=stack[step];
      if(home&&!down)leaf=[leaf[0]+(home[0]-leaf[0])*.3,leaf[1]+(home[1]-leaf[1])*.3];
      for(let i=0;i<step;i++)draw(first[i],0,14,56,i*.52);
      if(step<3){
        icon(2,[0,14],44);
        put(first[step],...leaf,37);
        b.icon(0,[leaf[0]+24,leaf[1]-26],34+5*Math.sin(5*t));
      }
    };
  } else if (site==='wind') {
    const tilt=balancePainting(view);
    const pan=():XY=>[step===1?-87:87,14];
    tap((x,y)=>{
      const [u,v]=pan();
      if(Math.hypot(x-u,y-v)>48)return;
      advance();
      tilt(step===3?0:step===1?-1:1);
    });
    next=()=>({kind:'tap',at:pan(),r:38});
    render=()=>{};
  } else if (['cliff','buried'].includes(site)) {
    let balance=-2;
    const wood=art(texture('trip/plank'));
    let grain: CanvasPattern | null = null;
    wood.onload=()=>{
      grain=ctx.createPattern(wood,'repeat');
      grain?.setTransform(new DOMMatrix().rotate(90).scale(.28).translate(0,50));
    };
    tap(x=>{
      const far=Math.abs(balance);
      balance+=x>0?1:-1;
      balance=Math.max(-3,Math.min(3,balance));
      if(Math.abs(balance)<far)fine=true;
      if(balance===0){ advance();balance=step===1?1:step===2&&helping?-1:0; }
      else sound.play('strike_wood');
    });
    // 올라간 쪽을 누른다. 직접 둘째까지 맞추면 셋째는 저절로 맞는다
    next=()=>({kind:'tap',at:balance<0?[90,balance*21]:[-90,-balance*21],ok:balance!==0,r:39});
    help=()=>{if(balance)touch(next().at[0],0);};
    render=()=>{
      // 가운데 받침과 굵은 나무 막대
      for(const [edge,color] of [[5,'#26140a'],[0,grain ?? '#7c4c26']] as const){
        ctx.fillStyle=color;
        ctx.beginPath();
        ctx.moveTo(-9-edge,-6-edge);ctx.lineTo(9+edge,-6-edge);ctx.lineTo(27+edge*1.4,78+edge);ctx.lineTo(-27-edge*1.4,78+edge);
        ctx.fill();
      }
      ctx.lineCap='round';
      for(const [width,color] of [[23,'#26140a'],[15,'#a5692f'],[4,'#dca35c']] as const){
        ctx.lineWidth=width;
        line([-90,-balance*21],[90,balance*21],color);
      }
      ctx.lineCap='butt';
      ctx.lineWidth=1;
      ctx.fillStyle='#26140a';ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#d9a441';ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();
      put(0,-90,-balance*21,39);
      put(1,90,balance*21,39);
      if (balance===0 && step===2 && t-last>.35) advance();
    };
  } else if (['hill','coral','mush'].includes(site)) {
    const pos = site==='hill'
      ? (i:number):XY=>[slots[i]+3*Math.sin(i*4.1+t),i===1?-42:44]
      : (i:number):XY=>[Math.sin(i*4.1+t)*102,Math.cos(i*3.9+t*.8)*88];
    tap((x,y)=>{
      const [u,v]=pos(step);
      if(Math.hypot(x-u,y-v)<44)advance();
    });
    next=()=>({kind:'tap',at:pos(step),r:38});
    render=()=>{
      for(let i=2;i>=step;i--){
        const [x,y]=pos(i);
        // 지금 누를 것에만 반짝이는 빛이 붙고 나머지는 흐리다
        ctx.globalAlpha=i===step?1:.5;
        put(i,x,y,38);
        ctx.globalAlpha=1;
        if(i===step){
          b.icon(0,[x+24,y-28],42+8*Math.sin(5*t));
          b.icon(0,[x-27,y+20],24-6*Math.sin(5*t));
        }
      }
    };
  } else {
    const rot=[0,0,0];
    tap((x,y)=>{
      const i=hit(x);
      if(i<0 || Math.abs(y)>62 || rot[i])return;
      rot[i]=1;
      advance();
    });
    next=()=>({kind:'tap',at:[slots[rot.indexOf(0)],0],r:41});
    render=()=>{
      slots.forEach((x,i)=>{
        const angle=rot[i]?0:(i%2?1:-1)*Math.PI/3;
        put(i,x,0,41,62,angle);
        if(site==='cape')line([x,0],[x+Math.sin(angle)*80,-118],'#fffac0');
      });
    };
  }
  return {
    paint:time=>{t=time;render(time);},
    steps:()=>step,
    next:()=>step<3?next():undefined,
    help:()=>{
      if(step===3)return;
      helping=true;
      help();
      helping=false;
    },
    misses:()=>misses,
  };
}

const results: Record<string,string> = {
  old:'벽에 손자국이 남는다. 다른 사람에게도 보인다.',
  sky:'별들이 이어져 별자리가 된다.',
  castle:'오르간 소리가 성 안에 울린다.',
  bone:'피리 소리가 골짜기에 울린다.',
  pagoda:'대나무 사이로 장단이 울린다.',
  geode:'수정이 울리며 빛난다.',
};

type Stroke = [Hand['do'], Reveal, string, string, ...XY[]];
type Play = {
  box: HTMLElement;
  signal: AbortSignal;
  done: () => void;
};

/** 한 걸음마다 그림과 함께 그 걸음의 손, 입력, 시계를 걷는다. */
function guide(parent: HTMLElement, signal: AbortSignal) {
  const hand = new HandShow(parent);
  let help: () => void;
  const coach = new Coach(parent, '', '', 0, () => help());
  const title = parent.querySelector<HTMLElement>('.act-how-text')!;
  const timer = window.setInterval(() => coach.tick(performance.now()), 500);
  const stop = () => {
    clearInterval(timer);
    window.removeEventListener('resize', point);
    hand.hide();
    coach.done();
  };
  signal.addEventListener('abort', stop, { once:true });
  let next: HTMLElement, end: HTMLElement | undefined;
  const center = (el: HTMLElement): XY => {
    const r = el.getBoundingClientRect(), p = parent.getBoundingClientRect();
    return [r.left-p.left+r.width/2,r.top-p.top+r.height/2];
  };
  const point = () => {
    hand.play({ kind:end ? 'drag' : 'tap', at:center(next), to:end && center(end) });
  };
  const step = (how: string, verb: string, target: HTMLElement, action = () => target.click(), to?: HTMLElement) => {
    title.textContent = how;
    coach.button.disabled = false;
    coach.button.textContent = verb;
    help = action;
    next = target;
    end = to;
    point();
  };
  window.addEventListener('resize', point);
  return { coach, step, stop };
}

/** 모든 그림은 놀이를 열 때만 불러온다. 한 화면에 동시에 쓰는 것은 앞뒤 두 장이다. */
export function playActivity(site: string, modal: Modal, signal: AbortSignal, storage: string, links: [XY,XY][], finish: (result: string) => void) {
  const { box } = modal;
  box.classList.add('lm-painting','lm-play');
  const close = element('lm-close', box, 'button');
  close.textContent = '×';
  close.setAttribute('aria-label','닫기');
  close.onclick = () => modal.close();
  const base = import.meta.env.BASE_URL + 'landmark-events/';
  const loading = element('lm-view lm-loading', box);
  loading.style.backgroundImage = 'url(' + base + site + '-play.webp)';
  const round = new AbortController();
  signal.addEventListener('abort', () => round.abort(), { once:true });
  const toy = site in instruments || site === 'sky' || site === 'old';
  const choice = picks[site], sequence = sequences[site];
  let result = results[site] ?? sequence?.result;
  const done = () => {
    if (signal.aborted || box.classList.contains('lm-ended')) return;
    box.classList.add('lm-ended');
    finish(result);
    endButton(box, false, () => modal.close());
    box.querySelector<HTMLElement>('.act-tale')?.addEventListener('click', () => modal.close());
    if (!toy) {
      box.addEventListener('pointerdown', () => {
        box.onclick = () => modal.close();
      }, { once:true, signal });
    }
  };
  const load = async (name: string) => {
    const image = new Image();
    image.src = base + 'play/' + site + '-' + name + '.webp';
    await image.decode();
    return image;
  };
  const begin = async () => {
    // 안개와 등대는 그림의 먼 곳을 먼저 밝히고 가까운 곳을 마저 드러낸다.
    const horizon = site === 'mist' ? 45 : site === 'cape' ? 24 : 0;
    const names = toy ? ['0'] : site === 'tea' ? ['0','green','rose'] :
      choice || horizon ? ['0','1'] : ['0','1','2'];
    const [front, ...backs] = await Promise.all(names.map(load));
    if (signal.aborted) return;
    const photo = element('lm-view play-photo', box);
    photo.style.backgroundImage = 'url(' + front.src + ')';
    loading.remove();
    const play = { box, signal:round.signal, done };
    if (site === 'old') return wall(play);
    if (site === 'sky') return stars(play,storage,links);
    if (site in instruments) return instrument(play,photo,site as keyof typeof instruments);
    const { handle } = await import('../landmarkGuests/hand');
    if (signal.aborted) return;
    let stroke: AbortController | undefined;
    const perform = (before: HTMLImageElement, after: HTMLImageElement, [kind,direction,how,button,...at]: Stroke, next = done) => {
      round.abort();
      stroke?.abort();
      stroke = new AbortController();
      box.replaceChildren(close);
      box.classList.toggle('play-last',next === done);
      box.classList.add('play-pair');
      handle({ do:kind, spot:'', button, how, at }, { front:before, back:after, parts:[] },
        { modal, signal:stroke.signal, direction, done:() => { if (!signal.aborted) next(); } });
    };
    signal.addEventListener('abort', () => stroke?.abort(), { once:true });
    if (choice) {
      pick(play,photo,choice,i => {
        result = typeof choice.result === 'string' ? choice.result : choice.result[i];
        perform(front,backs[i] ?? backs[0],choice.last(i));
      });
    } else {
      if (horizon) {
        box.style.setProperty('--horizon',horizon+'%');
        box.style.setProperty('--far','url('+backs[0].src+')');
        box.classList.add('play-distance');
      }
      perform(front,backs[0],sequence.first,() => {
        if (horizon) perform(front,backs[0],sequence.last);
        else perform(backs[0],backs[1],sequence.last);
      });
    }
  };
  void begin().catch(() => {
    if (signal.aborted) return;
    loading.remove();
    element('lm-line',box).textContent = '그림을 불러오지 못했습니다.';
  });
}

function table(photo: HTMLElement) {
  const backdrop = photo.cloneNode(false) as HTMLElement;
  backdrop.classList.add('play-fill');
  photo.before(backdrop);
  photo.classList.add('play-table');
}

/** 두 장면을 잇는 손짓. 첫 손짓이 끝난 그림에서 다음 손짓을 시작한다. */
type Sequence = { first: Stroke; last: Stroke; result: string };
const sequences: Record<string,Sequence> = {
  mist: {
    first:['rub','out','안개를 문질러 걷으세요','안개 걷기',[.5,.28]],
    last:['pull','right','종이에 산을 그리세요','산 그리기',[.39,.65],[.6,.65]],
    result:'두루마리에 산봉우리가 그려진다.',
  },
  cape: {
    first:['hold','out','등대를 꾹 누르세요','등대 켜기',[.71,.15]],
    last:['pull','fade','배를 항구로 올리세요','항구로 안내하기',[.5,.76],[.54,.29]],
    result:'불빛을 따라 배가 항구에 닿는다.',
  },
  train: {
    first:['page','fade','창밖을 왼쪽으로 미세요','다음 역으로',[.6,.48],[.4,.48]],
    last:['page','fade','창밖을 오른쪽으로 미세요','마지막 역으로',[.4,.48],[.6,.48]],
    result:'눈 덮인 마지막 역에 닿는다.',
  },
  hill: {
    first:['pull','fade','왼쪽 문을 안으로 미세요','왼쪽 문 닫기',[.31,.72],[.47,.68]],
    last:['pull','fade','오른쪽 문을 안으로 미세요','오른쪽 문 닫기',[.66,.71],[.5,.66]],
    result:'양들이 울타리 안에 모인다.',
  },
  wind: {
    first:['rub','down','가루를 문질러 거르세요','가루 거르기',[.5,.49]],
    last:['hold','fade','가루를 꾹 눌러 반죽하세요','반죽하기',[.5,.57]],
    result:'반죽이 봉긋하게 부풀어 오른다.',
  },
  tree: {
    first:['pull','down','씨앗에 물을 떨어뜨리세요','물 주기',[.51,.46],[.51,.63]],
    last:['pull','up','새싹을 빛 쪽으로 당기세요','새싹 키우기',[.51,.58],[.62,.27]],
    result:'햇빛을 받은 새싹이 묘목으로 자란다.',
  },
  mush: {
    first:['pour','fade','버섯을 솥에 쏟으세요','버섯 넣기',[.29,.5],[.49,.51]],
    last:['pull','fade','장작을 왼쪽으로 빼세요','불 줄이기',[.49,.76],[.31,.77]],
    result:'약한 불에 버섯 수프가 익는다.',
  },
  volcano: {
    first:['hold','fade','관을 꾹 누르세요','유리 불기',[.5,.67]],
    last:['turn','fade','유리를 둥글게 돌리세요','병 빚기',[.5,.46]],
    result:'유리병에 나선 무늬가 생긴다.',
  },
};

type Target = [string,number,number,number,number?];
type Pick = {
  how: string;
  verb: string;
  fit?: number;
  targets: Target[];
  last: (index: number) => Stroke;
  result: string | string[];
};
/** 고르는 물건은 원화 위의 해당 자리 전체가 단추다. 폭과 높이도 원화에 대한 비율이다. */
const picks: Record<string,Pick> = {
  tea: {
    how:'찻잎이나 꽃잎을 고르세요', verb:'찻잎 고르기',
    targets:[['찻잎',.327,.67,.28,.28],['장미꽃잎',.675,.67,.28,.28]],
    last:i => ['pour','fade',i ? '장미꽃잎에 물을 부으세요' : '찻잎에 물을 부으세요','물 따르기',[.34,.3],[.51,.42]],
    result:['맑은 초록빛 찻물이 우러난다.','찻물이 장밋빛으로 물든다.'],
  },
  maple: {
    how:'천에 찍을 잎을 고르세요', verb:'잎 고르기', fit:204,
    targets:[['은행잎',.39,.71,.11],['단풍잎',.505,.71,.11],['참나무 잎',.618,.71,.11]],
    last:i => ['pull','fade','잎을 천 위로 올리세요','잎 찍기',[.39+.114*i,.7],[.5,.4]],
    result:['노란 은행잎 무늬가 찍힌다.','붉은 단풍잎 무늬가 찍힌다.','주황빛 참나무 잎 무늬가 찍힌다.'],
  },
  buried: {
    how:'모래 색을 고르세요', verb:'모래 고르기', fit:102,
    targets:[['청록색 모래',.105,.69,.18,.21],['보라색 모래',.877,.68,.19,.22]],
    last:i => ['pour','fade','모래를 병 안에 부으세요','모래 붓기',[i ? .65:.35,.68],[.5,.23]],
    result:['청록색 모래가 다른 빛깔과 층을 이룬다.','보라색 모래가 다른 빛깔과 층을 이룬다.'],
  },
  snow: {
    how:'썰매가 갈 길을 고르세요', verb:'왼쪽 길 고르기', fit:145,
    targets:[['왼쪽 길',.3,.59,.21,.22],['오른쪽 길',.7,.59,.21,.22]],
    last:i => ['pull','fade',i ? '오른쪽 길로 미세요' : '왼쪽 길로 미세요','썰매 타기',[i ? .63:.37,.8],[i ? .75:.25,.5]],
    result:['왼쪽 길 끝에 얼어붙은 호수가 보인다.','오른쪽 길 끝에 호숫가 오두막이 보인다.'],
  },
  white: {
    how:'연꽃을 고르세요', verb:'꽃 고르기', fit:118,
    targets:[['왼쪽 연꽃',.23,.16,.15],['오른쪽 연꽃',.76,.79,.15]],
    last:i => ['pull','fade','연꽃을 가운데로 미세요','꽃 모으기',[i ? .71:.29,i ? .75:.23],[.5,.5]],
    result:'연꽃과 꽃잎이 둥글게 모인다.',
  },
  coral: {
    how:'뜰채 속 새우를 누르세요', verb:'새우 살피기', fit:165,
    targets:[['줄무늬 새우',.5,.5,.26,.33]],
    last:() => ['pour','fade','뜰채를 오른쪽으로 미세요','새우 놓아주기',[.46,.66],[.65,.51]],
    result:'줄무늬 새우가 산호 사이로 헤엄친다.',
  },
  ice: {
    how:'얼음 위의 끌을 집으세요', verb:'끌 집기', fit:170,
    targets:[['끌',.44,.27,.2,.15]],
    last:() => ['pull','fade','끌로 얼음을 깎아 내리세요','얼음 깎기',[.48,.29],[.53,.74]],
    result:'얼음 돌고래를 통과한 빛이 무지개로 퍼진다.',
  },
  cliff: {
    how:'매달린 바구니를 잡으세요', verb:'바구니 잡기',
    targets:[['짐바구니',.5,.55,.27,.34]],
    last:() => ['pull','fade','짐을 오른쪽으로 미세요','짐 건네기',[.5,.54],[.68,.55]],
    result:'짐이 건너편 발판에 무사히 닿는다.',
  },
  lake: {
    how:'낚시찌를 잡으세요', verb:'찌 잡기', fit:175,
    targets:[['낚시찌',.49,.47,.13]],
    last:() => ['pull','fade','줄을 왼쪽 위로 채세요','낚아채기',[.49,.47],[.36,.22]],
    result:'금빛 비늘을 번뜩이며 물고기가 뛰어오른다.',
  },
  wreck: {
    how:'물고기를 누르세요', verb:'바늘 내리기', fit:155,
    targets:[['물고기',.48,.59,.49,.25]],
    last:() => ['pull','fade','바늘을 위로 당기세요','건져 올리기',[.51,.55],[.51,.22]],
    result:'물고기가 줄에 매달려 물 위로 올라온다.',
  },
};

function pick({ box, signal }: Play, photo: HTMLElement, choice: Pick, choose: (index: number) => void) {
  table(photo);
  photo.style.setProperty('--fit',(choice.fit ?? 130)+'vw');
  const buttons = choice.targets.map(([label,x,y,w,h],i) => {
    const button = element('play-dish',photo,'button');
    button.style.left = x*100+'%';
    button.style.top = y*100+'%';
    button.style.width = w*100+'%';
    button.style.height = (h ?? w*1.6)*100+'%';
    button.setAttribute('aria-label',label);
    button.onclick = () => { sound.play('pickup'); choose(i); };
    return button;
  });
  const { step } = guide(box,signal);
  step(choice.how,choice.verb,buttons[0]);
}

const pigments = ['#ab3523','#ffb742','#ffe5b8','#784424','#73b6c8','#37232b'];
function imprint(parent: HTMLElement, shape: number, color: number) {
  const mark = element('play-print',parent);
  mark.style.maskPosition = (shape%2)*100 + '% ' + Math.floor(shape/2)*100 + '%';
  mark.style.backgroundColor = pigments[color];
  return mark;
}

function wall({ box, signal, done }: Play) {
  const field = element('play-wall',box);
  const marks = element('play-others',field);
  const slot = element('play-slot',field,'button') as HTMLButtonElement;
  slot.setAttribute('aria-label','손도장 찍을 자리');
  const palette = element('play-palette',box);
  const shapes = element('play-shapes',palette);
  const colors = element('play-colors',palette);
  const { coach, step, stop } = guide(box,signal);
  let shape = 0, pigment = 2, phase = 0, busy = false;
  const show = (prints: number[][]) => {
    marks.replaceChildren();
    for (const [i,[s,c]] of prints.entries()) {
      const mark = imprint(marks,s,c);
      mark.style.transform = 'rotate(' + (i*37%35-17) + 'deg)';
    }
  };
  void supabase.rpc('landmark_wall').then(({data}) => {
    if (!signal.aborted && !busy && Array.isArray(data)) show(data);
  });
  const select = () => {
    slot.replaceChildren();
    imprint(slot,shape,pigment);
    [...shapes.children].forEach((el,i) => el.setAttribute('aria-pressed',String(shape===i)));
    [...colors.children].forEach((el,i) => el.setAttribute('aria-pressed',String(pigment===i)));
    coach.progress(phase/3);
    if (!phase) step('손 모양을 고르세요','모양 고르기',shapes.children[shape] as HTMLElement);
    else if (phase===1) step('물감 색을 고르세요','색 고르기',colors.children[pigment] as HTMLElement);
    else step('점선 안에 찍으세요','손도장 찍기',slot);
  };
  for (let i=0;i<4;i++) {
    const button = element('play-shape',shapes,'button');
    button.setAttribute('aria-label','손 모양 ' + (i+1));
    imprint(button,i,2);
    button.onclick = () => {
      if (busy) return;
      sound.play('switch_on');
      shape=i;
      phase=Math.max(phase,1);
      select();
    };
  }
  ['빨강','노랑','상아','갈색','하늘','먹색'].forEach((label,i) => {
    const button = element('play-color',colors,'button');
    button.setAttribute('aria-label',label);
    button.style.setProperty('--pigment',pigments[i]);
    button.onclick = () => {
      if (busy) return;
      sound.play('switch_on');
      pigment=i;
      phase=2;
      select();
    };
  });
  slot.onclick = async () => {
    if (busy) return;
    busy = true;
    coach.button.disabled = true;
    const {data,error} = await supabase.rpc('landmark_wall',{ p_shape:shape,p_pigment:pigment });
    if (signal.aborted) return;
    if (error || !Array.isArray(data) || !data.length) {
      busy=false;
      step('점선 안에 다시 찍어 주세요','다시 찍기',slot);
      return;
    }
    // 서버가 보낸 첫 도장이 내 것이다. 서버에는 자리 정보가 없다.
    show(data.slice(1));
    slot.replaceChildren();
    imprint(slot,data[0][0],data[0][1]);
    slot.disabled=true;
    palette.remove();
    sound.play('strike_gather');
    coach.progress(1);
    stop();
    done();
  };
  select();
}

/** 그림의 건반, 구멍, 종 위에 투명한 타건 영역을 놓는다. 네 번을 채워도 계속 칠 수 있다. */
const instruments = {
  castle: { name:'건반', voice:'sk_cup', count:7, gap:8.25, y:68, height:34 },
  bone:   { name:'구멍', voice:'sk_ray', count:5, gap:7.9, y:46, height:16 },
  geode:  { name:'수정', voice:'level_tick', count:5, gap:10, y:46, height:35 },
  pagoda: { name:'대나무통과 종', voice:'trip_drum', count:3, gap:17, y:51, height:43 },
} as const;

function instrument({ box, signal, done }: Play, photo: HTMLElement, site: keyof typeof instruments) {
  const { name, voice, count, gap, y, height } = instruments[site];
  table(photo);
  photo.style.setProperty('--fit', Math.min(175, 96/(count*gap)*100) + 'vw');
  const { coach, step, stop } = guide(box, signal);
  const pitches = [0,2,4,5,7,9,11];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let hits = 0;
  const keys = Array.from({ length:count }, (_,i) => {
    const key = element('play-key', photo, 'button');
    key.setAttribute('aria-label', name+' '+(i+1));
    key.style.left = 50+(i-(count-1)/2)*gap+'%';
    key.style.top = y+'%';
    key.style.width = gap+'%';
    key.style.height = height+'%';
    const note = element('play-note', key);
    note.setAttribute('aria-hidden','true');
    note.textContent = i%2 ? '♫' : '♪';
    note.style.animationDelay = (-.53*i)+'s';
    // 종과 통은 매듭을 축으로 흔든다. 원래 그림과 맞닿는 테두리만 흐리게 한다.
    const bell = site === 'pagoda' && !still ? element('play-bell', photo) : undefined;
    if (bell) {
      bell.style.left = key.style.left;
      const width = i===1 ? 28 : 14;
      bell.style.width = width+'%';
      bell.style.backgroundImage = photo.style.backgroundImage;
      bell.style.backgroundSize = (10000/width)+'% 100%';
      bell.style.backgroundPositionX = (50+(i-1)*gap/(1-width/100))+'%';
    }
    let swing: Animation | undefined, pulse: Animation | undefined;
    const hit = () => {
      sound.play(voice, { rate:2 ** ((pitches[i]-5)/12) });
      key.classList.add('played');
      swing?.cancel();
      pulse?.cancel();
      swing = bell?.animate([0,4,-3,2,-1,0].map(deg => ({transform:'rotate('+deg+'deg)'})), {duration:1190, easing:'ease-out'});
      pulse = key.animate([{ boxShadow:'0 0 32px 10px #fff5ab, inset 0 0 34px #ffe780' },{}], {duration:580});
      if (hits >= 4) return;
      coach.progress(++hits/4);
      if (hits < 4) hint();
      else { stop(); done(); }
    };
    key.onpointerdown = hit;
    key.onclick = e => { if (!e.detail) hit(); };
    return key;
  });
  const hint = () => {
    const target = keys[hits % count];
    step(name + (site === 'bone' ? '을 누르세요' : '을 치세요') + ' · ' + (4-hits) + '번',
      site === 'bone' ? '피리 불기' : '소리 내기', target);
  };
  hint();
}

/** 방의 천장에 다시 그릴 수 있게 예전 별 좌표를 그대로 저장한다. */
function stars({ box, signal, done }: Play, storage: string, links: [XY,XY][]) {
  const sky = element('play-sky', box);
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','-56 -105 112 210');
  svg.setAttribute('preserveAspectRatio','none');
  sky.append(svg);
  const points = Array.from({length:22}, (_,i): XY => [Math.sin(i*17)*56, (i*67%211)-105])
    .filter((_,i) => ![1,13,18].includes(i));
  const buttons = points.map(([x,y],i) => {
    const button = element('play-star', sky, 'button');
    button.style.left = 50+x/1.12+'%';
    button.style.top = 50+y/2.1+'%';
    button.setAttribute('aria-label','별 '+(i+1));
    return button;
  });
  const { coach, step, stop } = guide(box,signal);
  const same = (a: XY,b: XY) => Math.hypot(a[0]-b[0],a[1]-b[1]) < .01;
  const find = (a: XY,b: XY) => links.findIndex(([p,q]) => same(p,a)&&same(q,b) || same(p,b)&&same(q,a));
  const line = (a: XY,b: XY) => {
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','M'+a+'L'+b);
    path.setAttribute('vector-effect','non-scaling-stroke');
    svg.append(path);
    return path;
  };
  let finished = false;
  const draw = () => {
    svg.replaceChildren();
    links.forEach(([a,b]) => line(a,b));
    if (finished) return;
    coach.progress(Math.min(links.length,3)/3);
    const route = [3,9,17,1,4,6];
    const i = route.findIndex((n,i) => i>0 && find(points[route[i-1]],points[n])<0);
    const a = route[i>0 ? i-1 : 0], b = route[i>0 ? i : 1];
    step('별을 이으세요 · '+Math.max(1,3-links.length)+'번','별 잇기',buttons[a],() => connect(a,b),buttons[b]);
  };
  const connect = (start: number, end: number) => {
    const a = points[start], b = points[end];
    const i = find(a,b);
    if (i >= 0) links.splice(i,1);
    else if (links.length < 79) links.push([a,b]);
    sound.play('pickup');
    try { localStorage.setItem(storage,JSON.stringify(links)); } catch { /* 이 창에서만 */ }
    if (!finished && links.length >= 3) {
      finished = true;
      stop();
      done();
    }
    draw();
  };
  let drag: { id:number; start:number; trail:Element } | undefined;
  const point = (e: PointerEvent): XY => {
    const r = sky.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width*112-56,(e.clientY-r.top)/r.height*210-105];
  };
  const closest = (e: PointerEvent) => {
    let near = -1, best = 34;
    buttons.forEach((button,i) => {
      const r = button.getBoundingClientRect();
      const d = Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
      if (d < best) { best = d; near = i; }
    });
    return near;
  };
  sky.onpointerdown = e => {
    const start = closest(e);
    if (drag || start < 0) return;
    sky.setPointerCapture(e.pointerId);
    drag = { id:e.pointerId, start, trail:line(points[start],point(e)) };
  };
  sky.onpointermove = e => {
    if (drag?.id === e.pointerId) drag.trail.setAttribute('d','M'+points[drag.start]+'L'+point(e));
  };
  sky.onlostpointercapture = sky.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    const { start, trail } = drag;
    drag = undefined;
    trail.remove();
    const end = closest(e);
    if (e.type === 'pointerup' && end >= 0 && start !== end) connect(start,end);
  };
  draw();
}
