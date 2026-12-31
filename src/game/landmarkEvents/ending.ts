import { reveal } from './reveal';

type XY = [number, number];

/** 열린 그림에서 문이나 뚜껑의 자리. 여기서부터 가장자리까지 드러낸다. */
const openings: Partial<Record<string,XY>> = {
  hill:[.56,.48], wind:[.5,.85], tree:[.81,.7], maple:[.49,.6],
  mush:[.62,.33], lake:[.6,.39], cape:[.5,.34], cliff:[.5,.46],
  mist:[.66,.46], white:[.5,.53], pagoda:[.51,.72], sky:[.5,.68],
  buried:[.5,.57], bone:[.51,.54], old:[.65,.57], wreck:[.5,.53],
  train:[.5,.51], ice:[.5,.47], snow:[.53,.59], tea:[.79,.66], castle:[.5,.49],
};

const picture = (src: string) => {
  const image = new Image();
  image.src = src;
  return image;
};

/** 장치를 열자마자 한 장만 받는다. 완성 뒤에는 브라우저가 두 그림 사이의 전환만 맡는다. */
export function prepareOpening(site: string, view: HTMLElement, url: string) {
  const origin = openings[site];
  if (!origin) return;
  const image = picture(url);
  const ready = image.decode().then(() => true, () => false);
  return (duration: number) => {
    void ready.then(loaded => {
      if (!loaded || !view.isConnected) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        view.style.backgroundImage = 'url(' + image.src + ')';
        return;
      }
      view.style.overflow = 'hidden';
      reveal(view, image.src, 'out').grow(origin,0,duration);
    });
  };
}

interface Ending {
  /** 아직 닫힌 모습. 그림이 처음부터 열려 있는 곳에만 있다 */
  shut?(): void;
  /** 끝난 모습. k는 0에서 1까지 열린 만큼, t는 흐르는 때(초) */
  open(k: number, t: number): void;
  /** 손댄 자리의 표시를 끝난 뒤에도 남긴다 */
  keep?: boolean;
}

const S = 160;

/** 진주와 수정의 빛, 배기구의 김은 열린 뒤에도 움직인다. */
export function ending(site: string, ctx: CanvasRenderingContext2D, lockUrl: string, sceneryUrl: string): Ending | undefined {
  const lock = picture(lockUrl);
  const trace = (path: XY[]) => {
    ctx.beginPath();
    for (const p of path) ctx.lineTo(...p);
    ctx.closePath();
  };
  const print = () => {
    if (!lock.naturalWidth) return;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lock,-S,-S,S*2,S*2);
    ctx.imageSmoothingEnabled = false;
  };
  /** 그림의 한 조각을 옮겨 그린다. move는 자리를 바꾸는 일 */
  const cut = (path: XY[], move: () => void, shade = 0) => {
    ctx.save();
    move();
    trace(path);
    ctx.clip();
    print();
    if (shade) {
      ctx.fillStyle = `rgba(10,6,12,${shade})`;
      ctx.fill();
    }
    ctx.restore();
  };
  // 열린 뚜껑 뒤는 같은 곳 전경의 윗부분으로 잇는다. 부드러운 경계는 한 번만 만든다.
  const scenery = site === 'volcano' ? undefined : picture(sceneryUrl);
  let sky: HTMLCanvasElement | undefined;
  const cover = () => {
    if (!scenery?.naturalWidth) return;
    if (!sky) {
      sky = document.createElement('canvas');
      sky.width = sky.height = lock.naturalWidth || 384;
      const c = sky.getContext('2d')!;
      const size = sky.width, bottom = site === 'coral' ? .56 : .46;
      c.drawImage(scenery, 0, 0, scenery.naturalWidth, scenery.naturalHeight*(site === 'coral' ? .22 : .4), 0, 0, size, size*bottom);
      const fade = c.createLinearGradient(0,size*(bottom-.07),0,size*bottom);
      fade.addColorStop(0,'black');
      fade.addColorStop(1,'transparent');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = fade;
      c.fillRect(0,0,size,size);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sky,-S,-S,S*2,S*2);
    ctx.imageSmoothingEnabled = false;
  };
  const glow = ([x,y]: XY, r: number, color: string, alpha = 1, squash = 1) => {
    if (r <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x,y);
    ctx.scale(1,squash);
    const light = ctx.createRadialGradient(0,0,0,0,0,r);
    light.addColorStop(0,color);
    light.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle = light;
    ctx.fillRect(-r,-r,r*2,r*2);
    ctx.restore();
  };
  /** 뒤에서 뻗는 빛살 */
  const rays = ([x,y]: XY, r: number, t: number, color = '#ffe9a3', alpha = .5) => {
    if (r <= 0) return;
    const light = ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);
    light.addColorStop(1,color+'00');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = light;
    ctx.beginPath();
    for (let i=0;i<9;i++) {
      const a = i*Math.PI*2/9 + t*.18;
      ctx.moveTo(x,y);
      ctx.lineTo(x+Math.cos(a-.13)*r,y+Math.sin(a-.13)*r);
      ctx.lineTo(x+Math.cos(a+.13)*r,y+Math.sin(a+.13)*r);
    }
    ctx.fill();
    ctx.restore();
  };
  const twinkle = (points: XY[], t: number, color = '#fff8d2') => {
    ctx.fillStyle = color;
    points.forEach(([x,y],i) => {
      const r = Math.max(0,Math.sin(t*3.2+i*1.9))*7;
      ctx.beginPath();
      ctx.moveTo(x,y-r);ctx.lineTo(x+r*.2,y-r*.2);ctx.lineTo(x+r,y);ctx.lineTo(x+r*.2,y+r*.2);
      ctx.lineTo(x,y+r);ctx.lineTo(x-r*.2,y+r*.2);ctx.lineTo(x-r,y);ctx.lineTo(x-r*.2,y-r*.2);
      ctx.fill();
    });
  };
  switch (site) {
    case 'coral': {
      // 아직 다물고 있는 조개: 위 껍데기를 눕힌다
      const top: XY[] = [[-138,-46],[-128,-82],[-90,-112],[-50,-130],[0,-142],[50,-130],[94,-110],[128,-80],[136,-40],[118,2],[84,14],[-84,14],[-118,2]];
      return { shut() {
        cover();
        cut(top,() => { ctx.translate(0,26); ctx.scale(1.02,.34); ctx.translate(0,-14); },.34);
      }, open(k,t) {
        if (k < 1) {
          ctx.save();
          ctx.globalAlpha = 1-k;
          this.shut!();
          ctx.restore();
        }
        rays([0,10],170*k,t,'#ffe8f6',.65);
        glow([0,14],78*k,'#fffdf2',.9);
        const r = 27*k;
        if (r > 1) {
          const pearl = ctx.createRadialGradient(-r*.35,14-r*.4,1,0,14,r);
          pearl.addColorStop(0,'#ffffff');pearl.addColorStop(.45,'#ffeef6');pearl.addColorStop(.8,'#d9c5e6');pearl.addColorStop(1,'#a794c4');
          ctx.fillStyle = pearl;
          ctx.beginPath();ctx.arc(0,14,r,0,Math.PI*2);ctx.fill();
        }
        twinkle([[-70,-60],[64,-72],[-34,-104],[92,-14],[-96,-4],[24,-8]],t);
      } };
    }
    case 'geode': {
      const lid: XY[] = [[-96,-118],[-60,-146],[60,-146],[100,-118],[86,-36],[-84,-36]];
      return { shut() {
        cover();
        cut(lid,() => { ctx.translate(0,22); ctx.scale(1.1,.5); ctx.translate(0,36); },.3);
      }, open(k,t) {
        if (k < 1) {
          ctx.save();
          ctx.globalAlpha = 1-k;
          this.shut!();
          ctx.restore();
        }
        rays([0,-58],170*k,t,'#f0c8ff',.7);
        glow([0,-58],80*k,'#fff2ff',.9);
        for (let i=0;i<3;i++) {
          const u = (t*.4+i/3)%1;
          ctx.strokeStyle = '#f7deff';
          ctx.lineWidth = 2.5;
          ctx.globalAlpha = (1-u)*k;
          ctx.beginPath();ctx.ellipse(0,-58,150*u,92*u,0,0,Math.PI*2);ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1;
        twinkle([[-62,-92],[58,-98],[-112,-30],[112,-44],[-30,-122],[36,-20]],t,'#ffffff');
      } };
    }
    case 'volcano': {
      return { keep:true, open(k,t) {
        // 배기구로 김이 빠진다
        for (const side of [-1,1]) for (let i=0;i<11;i++) {
          const u = (t*.36+i/11)%1, at: XY = [side*(100+u*22+Math.sin(t*2+i*2)*9),84-u*236];
          for (const alpha of [.95,.6]) glow(at,(24+u*58)*k,'#ffffff',(1-u*u)*alpha);
        }
        for (const x of [-98,98]) {
          ctx.fillStyle = '#1a0d08';
          ctx.beginPath();ctx.ellipse(x,82,22*k,7*k,0,0,Math.PI*2);ctx.fill();
          glow([x,82],26*k,'#ffb14e',.8,.4);
        }
      } };
    }
    default: return { keep:true, open() {} };
  }
}
