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
  return {draw,tap,drag};
}

export function mechanism(site: string, b: Board): Painter {
  const {ctx,canvas,icon,line} = b;
  const {draw,tap,drag} = mechanics(site,b);
  let step=0, t=0, last=-1;
  const advance = () => {
    if (step===3) return;
    sound.play('switch_on');
    last=t;
    if (++step===3) {
      canvas.onpointerdown=canvas.onpointermove=null;
      b.finish();
    }
  };
  const notes = (i:number)=>sound.play((['sk_cup','level_tick','pickup'] as const)[i]);
  const slots = [-85,0,85];
  const hit = (x:number) => slots.findIndex(v=>Math.abs(v-x)<37);
  const order = site==='pagoda' ? [2,0,1] : site==='train' ? [1,2,0] : [0,2,1];
  let render: Painter;
  if (['pagoda','geode','train','snow'].includes(site)) {
    let beat=-1;
    const cue = (time:number)=>Math.floor(time*1.65)%7;
    tap((x,y)=>{
      const i=hit(x);
      if (i<0 || Math.abs(y-44)>42) return;
      notes(i);
      if (i===order[step]) advance();
      else step=0;
    });
    render=time=>{
      const current=cue(time);
      if (current!==beat && current<3 && site!=='train' && site!=='snow') notes(order[current]);
      beat=current;
      slots.forEach((x,i)=>{
        draw(i,x,44,66);
        if (order[current]===i) icon(0,[x,0],42);
      });
      order.slice(0,step).forEach((i,n)=>draw(i,(n-1)*48,-85,33));
    };
  } else if (['old','mist'].includes(site)) {
    const cleared = new Set<number>();
    drag((x,y)=>{
      const i=Math.floor((x+120)/24),j=Math.floor((y+120)/24);
      if (i<0||i>9||j<0||j>9) return;
      cleared.add(j*10+i);
      if (cleared.size>=(step+1)*13) advance();
    });
    render=()=>{
      for(let i=0;i<100;i++) if(!cleared.has(i)) {
        ctx.globalAlpha=.73;
        draw(1,(i%10)*24-108,Math.floor(i/10)*24-108,54,Math.sin(i));
      }
      ctx.globalAlpha=1;
    };
  } else if (['tree','white','tea'].includes(site)) {
    const p:XY[]=[[-102,-86],[6,-38],[-50,42],[88,96]];
    if(site==='white')p.reverse();
    drag((x,y)=>{
      const [u,v]=p[Math.min(step+1,3)];
      if(Math.hypot(x-u,y-v)<29) advance();
    });
    render=time=>{
      p.forEach(([x,y],i)=>{
        if(i) line(p[i-1],p[i],i<=step?'#bcffff':'#cabd9170');
        draw(i,x,y,40);
      });
      const [x,y]=p[step];
      icon(0,[x,y],36+6*Math.cos(5*time));
    };
  } else if (['ice','volcano','lake','bone'].includes(site)) {
    const rising = site==='ice' || site==='volcano';
    const pos = ()=>Math.sin(t*(rising?1.8:2.3))*100;
    tap(()=>{if(Math.abs(pos()-(step-1)*45)<30 && t-last>.25) advance();else sound.play('switch_off');});
    render=()=>{
      const p=pos(),q=(step-1)*45;
      icon(2,rising?[0,q]:[q,0],72);
      draw(step,rising?0:p,rising?p:0,52);
    };
  } else if (['wind','cliff','buried'].includes(site)) {
    let balance=-2;
    tap(x=>{
      balance+=x>0?1:-1;
      balance=Math.max(-3,Math.min(3,balance));
      if(balance===0){ advance();balance=step===1?1:0; }
      else sound.play('strike_wood');
    });
    render=()=>{
      line([-90,-balance*21],[90,balance*21]);
      draw(0,-90,-balance*21,50);
      draw(1,90,balance*21,50);
      icon(0,[0,0],30);
      if (balance===0 && step===2 && t-last>.35) advance();
    };
  } else if (['hill','coral','mush'].includes(site)) {
    const pos = (i:number):XY=>[Math.sin(i*4.1+t)*102,Math.cos(i*3.9+t*.8)*88];
    tap((x,y)=>{
      const [u,v]=pos(step);
      if(Math.hypot(x-u,y-v)<38)advance();
    });
    render=()=>{
      for(let i=step;i<3;i++) {
        draw(i,...pos(i),54);
        if(i===step) icon(0,pos(i),26);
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
    render=()=>{
      slots.forEach((x,i)=>{
        const angle=rot[i]?0:(i%2?1:-1)*Math.PI/3;
        ctx.globalAlpha=.45;
        draw(i,x,0,62);
        ctx.globalAlpha=1;
        draw(i,x,0,62,angle);
        if(site==='cape')line([x,0],[x+Math.sin(angle)*80,-118],'#fffac0');
      });
    };
  }
  return time=>{
    t=time;
    render(time);
    for(let i=0;i<step;i++)icon(1,[(i-1)*33,133],25);
  };
}

export function activity(site:string,b:Board): Painter {
  const {ctx,canvas,icon,line,finish}=b;
  const {draw,tap,drag}=mechanics(site,b);
  let t=0, progress=0;
  const mark=()=>{ if(++progress===4) finish(); };
  let update: Painter;
  if (site==='old') {
    const sheet=art(import.meta.env.BASE_URL+'landmark-events/hands.webp');
    const colors=['#ba543c','#e6ab64','#f1d6b6','#765537','#5e7681','#463338'];
    const imprint=document.createElement('canvas');
    imprint.width=imprint.height=96;
    const pen=imprint.getContext('2d')!;
    let wall: number[][]=[], shape=0, pigment=0, busy=false;
    const stamp=async(write=false)=>{
      if(busy)return;
      busy=true;
      const {data,error}=await supabase.rpc('landmark_wall',write?{p_shape:shape,p_pigment:pigment}:{});
      busy=false;
      if(error||!Array.isArray(data))return;
      wall=data;
      if(write){sound.play('strike_gather');finish();}
    };
    void stamp();
    const hand=(i:number,color:number,x:number,y:number,w:number)=>{
      if(!sheet.naturalWidth)return;
      pen.clearRect(0,0,96,96);
      pen.drawImage(sheet,i%2*96,Math.floor(i/2)*96,96,96,0,0,96,96);
      pen.globalCompositeOperation='source-in';
      pen.fillStyle=colors[color];
      pen.fillRect(0,0,96,96);
      pen.globalCompositeOperation='source-over';
      ctx.drawImage(imprint,x-w/2,y-w/2,w,w);
    };
    tap((x,y)=>{
      if(y>100) pigment=Math.max(0,Math.min(5,Math.floor((x+60)/20)));
      else if(y>57)shape=(shape+1)%4;
      else void stamp(true);
    });
    update=()=>{
      wall.forEach(([i,c],j)=>hand(i,c,(j%4-1.5)*30,Math.floor(j/4)*29-115,32));
      hand(shape,pigment,0,80,42);
      colors.forEach((_,i)=>hand(shape,i,(i-2.5)*20,124,i===pigment?30:18));
    };
  } else if (['geode','castle','pagoda','bone'].includes(site)) {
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
  } else if (site==='train') {
    let seat=0;
    tap(x=>{ seat=x<0?-1:1;sound.play('sit'); });
    const scenes=['lake','maple','snow'].map(id=>art(import.meta.env.BASE_URL+'landmark-events/'+id+'.webp'));
    update=()=>{
      const n=Math.floor(t/11)%3;
      const img=scenes[n];
      if(img.naturalWidth){
        ctx.globalAlpha=Math.min(1,(t%11)*2,(11-t%11)*2);
        const edge=(img.width-img.height*.7)*(seat>0?1-t%11/11:t%11/11);
        ctx.drawImage(img,edge,img.height*.26,img.height*.7,img.height*.46,-canvas.width*.37,-74,canvas.width*.74,128);
        ctx.globalAlpha=1;
      }
      if(t>=32 && progress===0){progress++;finish();}
    };
  } else if (['tree','mush','tea','volcano','wind'].includes(site)) {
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
