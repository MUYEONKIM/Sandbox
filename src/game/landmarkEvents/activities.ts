import { element } from '../../ui/dom';
import type { Modal } from '../../ui/modal';
import type { Hand } from '../../net/landmarkEvents';
import type { Reveal } from './reveal';
import { Coach, HandShow } from './coach';

import { spriteUrl } from '../../art/sprites';
import { fishIcon } from '../../art/fishArt';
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

const pieces: Record<string,string[]> = {
  castle: ['cl-shield','oc-helmet','oc-lamp'],
  tree: ['wt-nuts','wt-shoot','wt-young','wt-leaves','wt-daisy'],
  cape: ['pr-mirror','pr-mirror','pr-mirror'],
  ice: ['i-shard','i-spike','i-tusk'],
  pagoda: ['b-shoot','b-lantern','mp-drum'],
  buried: ['d-rocks-a','d-jars','d-rose'],
  old: ['o-fern','o-slab','o-relic'],
  white: ['f-bloom','f-lotus','f-drop'],
  geode: ['cg-shard-a','cg-shard-b','cg-shard-c'],
  bone: ['bv-claw','bv-vert','bv-bone'],
  wind: ['w-ear','w-reel','w-vane'],
  maple: ['y-petals','wt-leaves','y-cherry'],
  coral: ['shell-a','shell-b','shell-c'],
  snow: ['i-ski','i-cotton','i-tusk'],
  tea: ['b-tea','b-jar','b-shoot'],
  mist: ['f-cloudlet','f-mist','f-puff'],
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
    ctx.scale(scale,scale);
    ctx.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);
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

export function mechanism(site: string, b: Board): Device {
  const {ctx,canvas,icon,line} = b;
  const {draw,put,tap: listen,drag: follow} = mechanics(site,b);
  let step=0, t=0, last=-1, misses=0, fine=true, helping=false;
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
  canvas.addEventListener('pointerdown',()=>{fine=false;down=true;},{capture:true});
  const up=()=>{
    if(down&&!fine)misses++;
    down=false;
  };
  canvas.addEventListener('pointerup',up);
  canvas.addEventListener('pointercancel',()=>{down=false;});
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
      const [u,v]=tracks[step+1];
      if(Math.hypot(x-u,y-v)<34)advance();
    });
    next=()=>({kind:'drag',at:tracks[step],to:tracks[step+1]});
    render=()=>{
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
        for(let j=0;j<=i;j++)icon(i<step?0:2,[(j-i/2)*28,plates[plate]],i===step?27+4*Math.sin(5*t):20);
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
    const clear=(cell:number)=>{
      if(cleared.has(cell))return;
      cleared.add(cell);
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
    help=()=>{for(const cell of sweep.filter(c=>!cleared.has(c)).slice(0,7))if(step<3)clear(cell);};
    render=()=>{
      for(let i=0;i<100;i++) if(!cleared.has(i)) {
        ctx.globalAlpha=.73;
        draw(1,(i%10)*24-108,Math.floor(i/10)*24-108,54,Math.sin(i));
      }
      ctx.globalAlpha=1;
    };
  } else if (['tree','white','tea'].includes(site)) {
    const p:XY[]=site==='tree'?[[18,-121],[56,-59],[-45,6],[65,70]]:[[-102,-86],[6,-38],[-50,42],[88,96]];
    if(site==='white')p.reverse();
    drag((x,y)=>{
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
    let pressure=0;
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
      const a=Math.PI*(1+pressure);
      icon(0,[Math.cos(a)*78,-23+Math.sin(a)*78],30);
      icon(2,[78,-23],36);
      icon(0,[0,110],36+Math.sin(6*t)*9);
    };
  } else if(site==='bone') {
    const holes:XY[]=[[-56,-45],[-4,-128],[73,-24]];
    const breath=()=>Math.sin(t*3.1);
    tap((x,y)=>{
      const [u,v]=holes[step];
      if(Math.hypot(x-u,y-v)<35 && (helping||breath()<.35))advance();
    });
    next=()=>({kind:'tap',at:holes[step],ok:breath()<.35});
    render=()=>{
      if(step===3)return;
      const [x,y]=holes[step];
      if(breath()<.35)icon(2,[x,y],37);
      else icon(0,[x,y-breath()*24],32);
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
    const stack:XY[]=[[-94,102],[53,109],[-110,-117]];
    drag((x,y)=>{
      if (!helping&&Math.hypot(x-leaf[0],y-leaf[1])>65)return;
      leaf=[x,y];
      if(Math.hypot(x,y-14)<29){advance();leaf=stack[step]??[0,14];}
    });
    next=()=>({kind:'drag',at:leaf,to:[0,14],r:37});
    render=()=>{
      for(let i=0;i<step;i++)draw(i,0,14,56,i*.52);
      if(step<3){icon(2,[0,14],44);put(step,...leaf,37);}
    };
  } else if (['wind','cliff','buried'].includes(site)) {
    let balance=-2;
    tap(x=>{
      const far=Math.abs(balance);
      balance+=x>0?1:-1;
      balance=Math.max(-3,Math.min(3,balance));
      if(Math.abs(balance)<far)fine=true;
      if(balance===0){ advance();balance=step===1?1:0; }
      else sound.play('strike_wood');
    });
    // 올라간 쪽을 누른다. 셋째는 저절로 맞는다
    next=()=>({kind:'tap',at:balance<0?[90,balance*21]:[-90,-balance*21],ok:balance!==0,r:39});
    help=()=>{if(balance)touch(next().at[0],0);};
    render=()=>{
      // 가운데 받침과 굵은 나무 막대
      for(const [edge,color] of [[5,'#26140a'],[0,'#7c4c26']] as const){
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
    const pos = (i:number):XY=>[Math.sin(i*4.1+t)*102,Math.cos(i*3.9+t*.8)*88];
    tap((x,y)=>{
      const [u,v]=pos(step);
      if(Math.hypot(x-u,y-v)<44)advance();
    });
    next=()=>({kind:'tap',at:pos(step),r:38});
    render=()=>{
      for(let i=2;i>=step;i--)put(i,...pos(i),38);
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

export function activity(site:string,b:Board): Painter {
  const {ctx,canvas,icon,line,finish}=b;
  const {draw,tap,drag}=mechanics(site,b);
  let t=0, progress=0;
  const mark=()=>{ if(++progress===4) finish(); };
  let update: Painter;
  if (['geode','castle','pagoda','bone'].includes(site)) {
    const keys = site==='castle'?7:site==='geode'?5:3;
    const strikes = Array(keys).fill(-10) as number[];
    const voice = site==='pagoda' ? 'trip_drum' : site==='bone' ? 'sk_ray' : site==='geode' ? 'level_tick' : 'sk_cup';
    const pitches = [0,2,4,5,7,9,11];
    tap(x=>{
      const i=Math.min(keys-1,Math.max(0,Math.floor((x/canvas.width+.5)*keys)));
      strikes[i]=t;
      sound.play(voice,{ rate: 2 ** ((pitches[i] - 5) / 12) });
      mark();
    });
    update=()=>{
      strikes.forEach((time,i)=>{
        const x=((i+.5)/keys-.5)*canvas.width, age=t-time;
        if(site!=='castle')draw(i,x,28+Math.sin(i)*14,Math.min(canvas.width/keys,52),age<1?Math.sin(age*15)*.25:0);
        if(age<1.7){
          ctx.globalAlpha=1-age/1.7;
          icon(0,[x,42-age*74],52);
          ctx.globalAlpha=1;
        }
      });
    };
  } else if (['hill','cape','snow','cliff','mist'].includes(site)) {
    let x=site==='cape' ? -52 : 0,y=85;
    const guide:XY[] = site==='cape' ? [[-46,46],[-20,14],[40,-13],[37,-87]] :
      site==='cliff' ? [[-52,18],[-30,-65],[15,-78],[49,-45]] : [[38,52],[-43,12],[18,-32],[-12,-91]];
    const boat=art(spriteUrl('land/k-boat'));
    let aim:XY=[x,y];
    drag((u,v)=>{aim=[u,v];});
    update=()=>{
      const dx=aim[0]-x,dy=aim[1]-y;
      const speed=site==='cape' ? .62 : site==='snow' ? 2.5 : 1.1;
      const fraction=Math.min(.21,speed / Math.max(1,Math.hypot(dx,dy)));
      x+=dx*fraction;
      y+=dy*fraction;
      if (site==='cape'){
        ctx.fillStyle='#ffe6a858';ctx.beginPath();ctx.moveTo(canvas.width*.31,-124);ctx.lineTo(aim[0]-19,aim[1]);ctx.lineTo(aim[0]+19,aim[1]);ctx.fill();
        if(boat.naturalWidth)ctx.drawImage(boat,x-20,y-12,40,24);
      } else {
        if (site==='cliff') line([0,-160],[x,y]);
        draw(0,x,y,39,(aim[0]-x)*.01);
      }
      const [a,c]=guide[progress%4];
      icon(0,[a,c],32+Math.sin(t*3)*4);
      if(Math.hypot(x-a,y-c)<15){mark();sound.play('pickup');}
    };
  } else if (['tree','mush','volcano','wind'].includes(site)) {
    let heat=0, action=-2, tended=false;
    tap(x=>{
      tended=true;
      heat=Math.max(-50,Math.min(50,heat+(x>0?14:-14)));
      sound.play(x<0?'sk_pour':'plant');
    });
    update=()=>{
      const target=32*Math.sin(t*.45);
      heat*=.989;
      icon(2,[target,90],36);
      icon(0,[heat,90],23);
      draw(Math.min(4,progress),0,-5,38+Math.min(60,progress*12),Math.sin(t)*.15);
      if(tended && Math.abs(heat-target)<8 && t-action>6) {
        action=t;
        mark();
        tended=false;
        sound.play('plant');
      }
    };
  } else if (site==='ice') {
    let cut=0;
    const facets:XY[]=[[-34,28],[-43,-12],[-21,-60],[24,-55],[48,1],[26,45],[-11,64]];
    const polish=(x:number,y:number)=>{
      const p=facets[cut%facets.length];
      if (Math.hypot(x-p[0],y-p[1])>20) return;
      sound.play('strike_stone');
      if (++cut===facets.length) finish();
    };
    drag(polish);
    update=()=>{
      for(let i=0;i<Math.min(cut,facets.length);i++){
        const p=facets[i];
        icon(0,p,18);
        if (i) line(facets[i-1],p,'#9cf4ff');
      }
      if (cut>=facets.length){
        line(facets[0],facets[facets.length-1],'#9cf4ff');
        icon(0,[0,0],64+14*Math.sin(t*3));
      } else icon(2,facets[cut],31+4*Math.sin(t*4));
    };
  } else if (['coral','lake'].includes(site)) {
    const fish=fishIcon(site==='coral'?'sweetfish':'mandarin_fish');
    let hook:XY=[0,122], last=-3;
    drag((x,y)=>{hook=[x,y];});
    update=()=>{
      const x=Math.sin(t*.8)*54,y=Math.sin(t*1.7)*73;
      if(t-last>1){
        ctx.drawImage(fish,x-21,y-12,42,24);
        if(Math.hypot(hook[0]-x,hook[1]-y)<17){last=t;sound.play('fish_bite');mark();}
      }
      if(site==='lake')line([0,-155],hook);
      icon(3,hook,site==='lake'?15:40);
    };
  } else {
    const placed:XY[]=[];
    tap((x,y)=>{
      placed.push([x,y]); if(placed.length>24)placed.shift();
      mark();sound.play('strike_gather');
    });
    update=()=>placed.forEach(([x,y],i)=>{
      const float=site==='white'?Math.sin(t+i)*5:0;
      draw(i,x+float,y,site==='buried'?27:42,i*.61+float*.1);

    });
  }
  return time=>{t=time;update(t);};
}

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
  let next: HTMLElement;
  const point = () => {
    const r = next.getBoundingClientRect(), p = parent.getBoundingClientRect();
    hand.play({ kind:'tap', at:[r.left-p.left+r.width/2,r.top-p.top+r.height/2] });
  };
  const step = (how: string, verb: string, target: HTMLElement, action = () => target.click()) => {
    title.textContent = how;
    coach.button.disabled = false;
    coach.button.textContent = verb;
    help = action;
    next = target;
    point();
  };
  window.addEventListener('resize', point);
  return { coach, step, stop };
}

/** 모든 그림은 놀이를 열 때만 불러온다. 한 화면에 동시에 쓰는 것은 앞뒤 두 장이다. */
export function playActivity(site: string, modal: Modal, signal: AbortSignal, finish: (result: string) => void) {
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
  let result = site === 'old' ? '벽에 손자국이 남는다. 다른 사람에게도 보인다.' : '눈 덮인 마지막 역에 닿는다.';
  const done = () => {
    if (signal.aborted || box.classList.contains('lm-ended')) return;
    box.classList.add('lm-ended');
    finish(result);
    box.querySelector<HTMLElement>('.act-tale')?.addEventListener('click', () => modal.close());
    if (site !== 'old') {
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
    const [front, ...backs] = await Promise.all((site === 'old' ? ['0'] :
      site === 'tea' ? ['0','green','rose'] : ['0','1','2']).map(load));
    if (signal.aborted) return;
    const photo = element('lm-view play-photo', box);
    photo.style.backgroundImage = 'url(' + front.src + ')';
    loading.remove();
    const play = { box, signal:round.signal, done };
    if (site === 'old') return wall(play);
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
    if (site === 'tea') {
      chooseTea(play, photo, i => {
        result = i ? '찻물이 장밋빛으로 물든다.' : '맑은 초록빛 찻물이 우러난다.';
        perform(front, backs[i], ['pour','right',i ? '장미꽃잎에 물을 부으세요' : '찻잎에 물을 부으세요','물 따르기',[.34,.3],[.51,.42]]);
      });
    } else {
      perform(front, backs[0], ['page','left','창밖을 왼쪽으로 미세요','다음 역으로',[.6,.48],[.4,.48]], () => {
        perform(backs[0], backs[1], ['page','right','창밖을 오른쪽으로 미세요','마지막 역으로',[.4,.48],[.6,.48]]);
      });
    }
  };
  void begin().catch(() => {
    if (signal.aborted) return;
    loading.remove();
    element('lm-line',box).textContent = '그림을 불러오지 못했습니다.';
  });
}

function chooseTea({ box, signal }: Play, photo: HTMLElement, choose: (index: number) => void) {
  const backdrop = photo.cloneNode(false) as HTMLElement;
  backdrop.classList.add('play-fill');
  photo.before(backdrop);
  photo.classList.add('play-table');
  const buttons = ['찻잎','장미꽃잎'].map((label, i) => {
    const button = element('play-dish', photo, 'button');
    button.style.left = (i ? 67.5 : 32.7) + '%';
    button.setAttribute('aria-label',label);
    button.onclick = () => { sound.play('pickup'); choose(i); };
    return button;
  });
  const { step } = guide(box, signal);
  step('찻잎이나 꽃잎을 고르세요','찻잎 고르기',buttons[0]);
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
