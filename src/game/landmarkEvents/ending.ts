import { fishIcon } from '../../art/fishArt';
import { spriteUrl } from '../../art/sprites';

type XY = [number, number];
export interface Ending {
  /** 아직 닫힌 모습. 그림이 처음부터 열려 있는 곳에만 있다 */
  shut?(): void;
  /** 끝난 모습. k는 0에서 1까지 열린 만큼, t는 흐르는 때(초) */
  open(k: number, t: number): void;
  /** 손댄 자리의 표시를 끝난 뒤에도 남긴다 */
  keep?: boolean;
}

const picture = (src: string) => {
  const image = new Image();
  image.src = src;
  return image;
};
const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const S = 160;

/**
 * 장치가 풀린 모습(2026-12-31). 새 그림 없이 장치의 그림을 잘라 옮기고, 있는 조각과 빛을 얹는다.
 * 자리는 장치의 그림을 가로세로 -160에서 160까지로 본 것이다.
 */
export function ending(site: string, ctx: CanvasRenderingContext2D, lockUrl: string): Ending {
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
  /** 그림의 다른 자리(dx, dy만큼 떨어진 곳)를 떠다 path를 덮는다 */
  const patch = (path: XY[], dx: number, dy: number) => {
    ctx.save();
    trace(path);
    ctx.clip();
    ctx.translate(-dx,-dy);
    print();
    ctx.restore();
  };
  /** 그림의 네모난 한 자리를 늘여 path를 덮는다: 물건이 없는 바탕을 만든다 */
  const smear = (path: XY[], [x0,y0,x1,y1]: readonly [number,number,number,number], to: readonly [number,number,number,number]) => {
    if (!lock.naturalWidth) return;
    const f = lock.naturalWidth/(S*2);
    ctx.save();
    trace(path);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(lock,(x0+S)*f,(y0+S)*f,(x1-x0)*f,(y1-y0)*f,to[0],to[1],to[2]-to[0],to[3]-to[1]);
    ctx.restore();
  };
  /** 열린 자리의 안쪽: 가운데가 밝다 */
  const inside = (path: XY[], [x,y]: XY, r: number, ...colors: string[]) => {
    const light = ctx.createRadialGradient(x,y,0,x,y,r);
    colors.forEach((color,i) => light.addColorStop(i/(colors.length-1),color));
    trace(path);
    ctx.fillStyle = light;
    ctx.fill();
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
  const beam = (path: XY[], from: XY, to: XY, color: string, alpha: number) => {
    const light = ctx.createLinearGradient(...from,...to);
    light.addColorStop(0,color);
    light.addColorStop(1,color.slice(0,7)+'00');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = light;
    trace(path);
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
  /** 조각 하나. 자리는 발밑 가운데가 아니라 그림 가운데다 */
  const show = (image: HTMLImageElement, [x,y]: XY, size: number, angle = 0) => {
    if (!image.naturalWidth || size <= 0) return;
    const scale = size/Math.max(image.naturalWidth,image.naturalHeight);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(scale,scale);
    ctx.drawImage(image,-image.naturalWidth/2,-image.naturalHeight/2);
    ctx.restore();
  };
  const sprite = (name: string) => picture(spriteUrl(name));
  const pop = (k: number) => k < .35 ? 0 : 1 + Math.sin((k-.35)/.65*Math.PI)*.16;
  const wood = (a: XY, b: XY, width: number, color = '#9c622d') => {
    ctx.lineCap = 'round';
    for (const [w,c] of [[width+5,'#26140a'],[width,color]] as const) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
  };
  /** 그림을 edge를 따라 좌우로 갈라 gap씩 민다 */
  const split = (edge: XY[], gap: number) => {
    cut([[-S,-S],...edge,[-S,S]],() => ctx.translate(-gap,0));
    cut([[S,-S],...edge,[S,S]],() => ctx.translate(gap,0));
  };
  const zigzag = (x: number, wide: number): XY[] => Array.from({ length:11 },(_,i) => [x+(i%2 ? wide : -wide)*(i%3 ? 1 : .4),-S+i*32]);
  const all = box(-S,-S,S,S);

  switch (site) {
    case 'hill': {
      // 울타리 문이 왼쪽 기둥으로 접히고 풀밭이 열린다
      const gate = box(-101,-112,99,118), daisy = sprite('ruin/w-daisy'), puff = sprite('ruin/w-puff');
      return { open(k,t) {
        inside(gate,[20,-60],230,'#fffbd6','#c5e68a','#5b9a3f','#2f6b2c');
        ctx.fillStyle = '#e5cf96';
        trace([[8,-22],[30,-22],[72,118],[-52,118]]);
        ctx.fill();
        rays([19,-52],150*k,t);
        for (const [x,y,s] of [[-24,18,30],[62,10,28],[-62,72,44],[82,76,42]] as const) show(x<0 ? daisy : puff,[x,y],s);
        cut(gate,() => {
          ctx.translate(-101,0);
          ctx.transform(1-.74*k,-.16*k,0,1,0,0);
          ctx.translate(101,0);
        },.3*k);
        twinkle([[20,-70],[52,-20],[-6,40],[70,48]],t);
      } };
    }
    case 'coral': {
      // 아직 다물고 있는 조개: 위 껍데기를 눕힌다
      const top: XY[] = [[-138,-46],[-128,-82],[-90,-112],[-50,-130],[0,-142],[50,-130],[94,-110],[128,-80],[136,-40],[118,2],[84,14],[-84,14],[-118,2]];
      return { shut() {
        smear(top,[-96,-159,30,-143],[-140,-144,140,16]);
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
        smear([[-104,-120],[-66,-154],[-12,-160],[12,-160],[66,-154],[106,-120],[92,-24],[-92,-24]],[-104,-159,-62,-150],[-110,-160,110,-20]);
        cut(box(-100,-32,104,24),() => {},.45);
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
    case 'wreck': {
      // 뚜껑이 위의 경첩으로 들리고 짐칸이 보인다
      const door = box(-126,-119,126,111), chest = sprite('ruin/k-chest'), coins = sprite('ruin/dr-coins');
      return { open(k,t) {
        inside(door,[0,40],190,'#ffe6a0','#a8691f','#3a2110','#140b0a');
        rays([0,28],170*k,t);
        show(coins,[-66,72],66*pop(k));
        show(coins,[68,76],58*pop(k));
        show(chest,[0,40],118*pop(k));
        cut(door,() => {
          ctx.translate(0,-119);
          ctx.transform(1,0,0,1-.8*k,0,0);
          ctx.translate(0,119);
        },.35*k);
        twinkle([[-40,10],[44,2],[-84,46],[90,44],[8,-18]],t);
      } };
    }
    case 'white': {
      const doors = [box(-83,28,-17,84),box(25,28,92,84)];
      return { open(k,t) {
        for (const door of doors) {
          const [x0] = door[0], [x1] = door[1], x = (x0+x1)/2;
          inside(door,[x,62],58,'#fff6cf','#eda94a','#5a2f12','#1d0f0a');
          ctx.save();
          trace(door);ctx.clip();
          cut(door,() => ctx.translate(0,50*k),.2*k);
          ctx.restore();
          ctx.strokeStyle = '#3a2412';
          ctx.lineWidth = 4;
          trace(door);ctx.stroke();
          ctx.lineWidth = 1;
          rays([x,48],120*k,t,'#fff2c0',.6);
        }
        for (const [x,w] of [[-107,22],[2,22],[112,22]] as const) for (let i=0;i<4;i++) {
          const y = 16+((t*110+i*27)%104);
          ctx.globalAlpha = .7*k;
          ctx.fillStyle = '#f4ffff';
          ctx.fillRect(x-w+i*11,y,3,18);
        }
        ctx.globalAlpha = 1;
      } };
    }
    case 'buried': {
      // 두레박이 우물로 내려가고 돌뚜껑이 옆으로 들린다
      const pail = box(-34,-48,36,32), mouth: XY[] = Array.from({ length:24 },(_,i) => [Math.cos(i/12*Math.PI)*66,42+Math.sin(i/12*Math.PI)*11]);
      return { open(k,t) {
        patch(box(-34,-60,36,29),0,0);
        for (const [x0,x1,dx] of [[-34,1,-36],[1,36,34]] as const) patch(box(x0,-44,x1,28),dx,0);
        wood([1,-70],[1,-44+76*k],2,'#e0aa58');
        ctx.save();
        ctx.beginPath();ctx.rect(-S,-S,S*2,S+40);ctx.clip();
        cut(pail,() => ctx.translate(0,78*k));
        ctx.restore();
        trace(mouth);
        ctx.save();ctx.clip();
        glow([0,42],70,'#fff3b8',k);
        ctx.restore();
        beam([[-62,42],[62,42],[104,-150],[-104,-150]],[0,42],[0,-150],'#fff0b0',.85*k);
        const y = 22-62*k;
        ctx.save();
        ctx.translate(0,y);
        ctx.rotate(-.16*k);
        for (const [dy,c] of [[12,'#5d3b20'],[0,'#e2b377']] as const) {
          ctx.fillStyle = c;
          ctx.strokeStyle = '#3a2110';
          ctx.lineWidth = 2.5;
          ctx.beginPath();ctx.ellipse(0,dy,70,17,0,0,Math.PI*2);ctx.fill();ctx.stroke();
        }
        ctx.strokeStyle = '#a87440';
        ctx.beginPath();ctx.ellipse(0,0,48,10,0,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.ellipse(0,0,18,4,0,0,Math.PI*2);ctx.stroke();
        ctx.lineWidth = 1;
        ctx.restore();
        twinkle([[-46,-84],[48,-104],[-20,-6],[30,8],[70,-50]],t);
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
    case 'lake': {
      const mouth: XY[] = [[-137,14],[-138,-30],[-124,-58],[-100,-70],[-70,-60],[-54,-30],[-50,28],[-62,36]];
      const float: XY[] = Array.from({ length:24 },(_,i) => [112+Math.cos(i/12*Math.PI)*38,38+Math.sin(i/12*Math.PI)*46]);
      const fish = ['mandarin_fish','moon_carp','sweetfish'].map(id => fishIcon(id));
      return { open(k,t) {
        ctx.save();
        ctx.globalAlpha = k;
        patch(float,-68,84);
        ctx.restore();
        for (let i=0;i<3;i++) {
          const u = (t*.45+i/3)%1;
          ctx.strokeStyle = '#d8f4ff';
          ctx.lineWidth = 2.5;
          ctx.globalAlpha = (1-u)*k;
          ctx.beginPath();ctx.ellipse(112,44,58*u,22*u,0,0,Math.PI*2);ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.lineWidth = 1;
        inside(mouth,[-94,-10],78,'#fff6c4','#ffcf66','#a4641d');
        rays([-94,-12],140*k,t);
        fish.forEach((image,i) => {
          const u = Math.max(0,Math.min(1,k*1.5-i*.22));
          const x = -92+[-16,40,104][i]*u, y = -8+[84,58,92][i]*u-Math.sin(u*Math.PI)*54+Math.sin(t*3+i*2)*4;
          ctx.save();
          ctx.translate(x,y);
          ctx.rotate(Math.sin(t*4+i)*.12);
          if (u > 0 && image.width) ctx.drawImage(image,-34,-20,68,40);
          ctx.restore();
        });
        twinkle([[-110,-54],[-66,-46],[-30,20],[20,46]],t);
      } };
    }
    case 'mist': {
      // 오른쪽 위 유리창이 바깥으로 열리고 해가 든다
      const pane = box(5,-113,94,-16);
      return { open(k,t) {
        inside(pane,[60,-60],96,'#ffffff','#ffe7a6','#ffb866','#8fb6e8');
        for (const [x,y,s] of [[24,-34,44],[70,-26,52]] as const) glow([x,y],s,'#ffffff',.7,.45);
        const swing = () => {
          ctx.translate(94,0);
          ctx.transform(1-1.52*k,.2*k,0,1,0,0);
          ctx.translate(-94,0);
        };
        cut(pane,swing,.1*k);
        ctx.save();
        swing();
        for (const [w,c] of [[12,'#26140a'],[7,'#6d4322']] as const) {
          ctx.lineWidth = w;
          ctx.strokeStyle = c;
          trace(pane);ctx.stroke();
        }
        ctx.lineWidth = 1;
        ctx.restore();
        beam([[5,-20],[90,-20],[10,160],[-120,160]],[50,-40],[-60,150],'#ffe6a2',.45*k);
        rays([40,-62],110*k,t,'#fff3c4',.7);
        for (let i=0;i<14;i++) {
          const u = (t*.22+i/14)%1;
          glow([50-u*190+Math.sin(i*5)*36,-64+u*180+Math.cos(i*3)*30],5,'#ffffff',Math.sin(u*Math.PI)*k);
        }
      } };
    }
    case 'cliff': {
      // 위의 다락문이 내려오고 사다리가 드리운다
      return { open(k,t) {
        inside(box(-62,-122,48,-92),[-6,-122],70,'#fff9d2','#ffd36d','#7a4716');
        beam([[-60,-108],[46,-108],[92,120],[-104,120]],[0,-108],[0,120],'#fff0b0',.85*k);
        ctx.save();
        ctx.beginPath();ctx.rect(-S,-104,S*2,214*k);ctx.clip();
        for (let y=-88;y<112;y+=24) wood([-36,y],[24,y],6,'#c98a45');
        for (const x of [-36,24]) wood([x,-104],[x,112],7,'#a5692f');
        ctx.restore();
        // 경첩에 매달린 문짝
        ctx.save();
        ctx.translate(50,-108);
        ctx.rotate(-Math.PI*.46*k);
        wood([0,0],[-104,0],14,'#8a5325');
        ctx.restore();
        twinkle([[-44,-70],[34,-40],[-52,10],[44,44],[-6,84]],t);
      } };
    }
    case 'bone': {
      const edge = zigzag(22,7);
      return { open(k,t) {
        inside(all,[22,0],150,'#fff6cf','#ffc65e','#5a2f12','#0d0a12');
        rays([22,0],190*k,t);
        split(edge,34*k);
        twinkle([[22,-90],[14,-30],[30,30],[20,92]],t);
      } };
    }
    case 'ice': {
      const edge = zigzag(0,12);
      return { open(k,t) {
        inside(all,[0,0],190,'#ffffff','#b8f6ff','#2aa7bd','#0b4a5a');
        rays([0,0],200*k,t,'#ffffff',.6);
        split(edge,30*k);
        for (let i=0;i<8;i++) {
          const u = (t*.3+i/8)%1;
          glow([Math.sin(i*4)*40,120-u*260],(12+u*30)*k,'#ffffff',(1-u)*.6);
        }
        twinkle([[0,-110],[8,-46],[-8,28],[4,96],[-60,-70],[66,40]],t,'#ffffff');
      } };
    }
    case 'train': {
      const lamp = sprite('ruin/oc-lamp');
      return { open(k,t) {
        // 다음 칸의 통로
        inside(all,[0,-20],170,'#ffe7a6','#d98a3a','#6d3517','#2a140c');
        for (const side of [-1,1]) {
          const x = (v: number) => side*v;
          ctx.fillStyle = '#8a4b22';
          trace([[x(82),-160],[x(28),-66],[x(28),46],[x(82),160]]);ctx.fill();
          ctx.strokeStyle = '#3a1d0e';
          ctx.lineWidth = 3;
          for (const [a,b,h,l] of [[72,54,-92,8],[48,36,-62,2]] as const) {
            ctx.fillStyle = '#ffd98f';
            trace([[x(a),h],[x(b),h+(a-b)*.9],[x(b),l-4],[x(a),l+6]]);ctx.fill();ctx.stroke();
          }
        }
        ctx.fillStyle = '#f6cf80';
        trace(box(-28,-66,28,46));ctx.fill();ctx.stroke();
        ctx.fillStyle = '#7a4420';
        trace(box(-17,-48,17,46));ctx.fill();ctx.stroke();
        ctx.fillStyle = '#ffe9ac';
        trace(box(-10,-40,10,-6));ctx.fill();ctx.stroke();
        ctx.fillStyle = '#5c2f16';
        trace([[-28,46],[28,46],[82,160],[-82,160]]);ctx.fill();
        ctx.fillStyle = '#b8342c';
        trace([[-13,46],[13,46],[40,160],[-40,160]]);ctx.fill();
        ctx.lineWidth = 1;
        show(lamp,[0,-108],54);
        glow([0,-100],84*k,'#fff2b0',.9);
        split([[0,-S],[0,S]],74*k);
        twinkle([[-20,-40],[24,-8],[-8,20],[14,74]],t);
      } };
    }
    case 'castle': {
      // 문장이 벽장의 두 문짝이 되어 열린다
      const shield: XY[] = [[0,-160],[96,-120],[92,-20],[60,50],[0,122],[-60,50],[-92,-20],[-96,-120]];
      const left = shield.filter(([x]) => x <= 0), right = shield.filter(([x]) => x >= 0);
      const things = ['ruin/cl-shield','ruin/oc-helmet','ruin/oc-lamp'].map(sprite);
      return { open(k,t) {
        inside(shield,[0,-40],160,'#ffe9ac','#b9772c','#4a2812','#1d0f0a');
        wood([-84,-24],[84,-24],7);
        wood([-54,54],[54,54],7);
        glow([0,-60],96*k,'#fff0b8',.8);
        things.forEach((image,i) => show(image,([[-42,-62],[42,-62],[0,20]] as XY[])[i],66*pop(k)));
        cut(left,() => { ctx.translate(-96,0); ctx.transform(1-.8*k,-.12*k,0,1,0,0); ctx.translate(96,0); },.35*k);
        cut(right,() => { ctx.translate(96,0); ctx.transform(1-.8*k,.12*k,0,1,0,0); ctx.translate(-96,0); },.35*k);
        twinkle([[-62,-92],[64,-96],[0,-112],[-22,44],[26,40]],t);
      } };
    }
    case 'tea': {
      return { open(k,t) {
        glow([6,50],96*k,'#c8fff4',.75,.42);
        // 물을 받아 도는 물레방아
        ctx.save();
        ctx.translate(-26,18);
        ctx.scale(k,k);
        ctx.rotate(t*1.5);
        for (let i=0;i<8;i++) {
          const a = i*Math.PI/4;
          wood([0,0],[Math.cos(a)*58,Math.sin(a)*58],6,'#7d5026');
          wood([Math.cos(a-.17)*66,Math.sin(a-.17)*66],[Math.cos(a+.17)*66,Math.sin(a+.17)*66],11,'#a8733a');
        }
        for (const r of [56,30]) for (const [w,c] of [[11,'#26140a'],[6,'#8a5a2b']] as const) {
          ctx.lineWidth = w;ctx.strokeStyle = c;
          ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
        }
        ctx.fillStyle = '#d9a441';
        ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fill();
        ctx.lineWidth = 1;
        ctx.restore();
        for (let i=0;i<16;i++) {
          const u = (t*.9+i/16)%1, a = i*2.4;
          glow([12+Math.cos(a)*62*u,-26+Math.sin(a)*16+u*u*84],6,'#eaffff',(1-u)*k);
        }
        twinkle([[-92,-22],[40,-10],[60,62],[-70,74],[12,84]],t,'#ffffff');
      } };
    }
    case 'mush': {
      const hole: XY[] = Array.from({ length:19 },(_,i) => { const a = Math.PI+i/18*Math.PI; return [42+Math.cos(a)*38,-56+Math.sin(a)*62]; });
      const lights = ['ruin/m-glow','ruin/m-blue'].map(sprite);
      return { open(k,t) {
        const mouth: XY[] = [...hole,[80,-14],[4,-14]].map(([x,y]) => [42+((x as number)-42)*k,-14+((y as number)+14)*k]);
        beam([[4,-14],[80,-14],[34,160],[-150,160]],[42,-14],[-40,160],'#ffe9a0',.95*k);
        inside(mouth,[42,-40],84,'#fffbe0','#ffd36b','#a4551f');
        ctx.strokeStyle = '#2a123c';
        ctx.lineWidth = 5;
        trace(mouth);ctx.stroke();
        ctx.lineWidth = 1;
        rays([42,-44],150*k,t,'#fff0b4',.6);
        for (const [i,x,y,s] of [[0,-32,14,38],[1,92,10,36],[1,-84,62,48],[0,68,70,50],[0,-134,122,56],[1,38,128,54]] as const) show(lights[i],[x,y],s*pop(k));
        twinkle([[42,-80],[20,-20],[-10,40],[-50,96],[26,60]],t);
      } };
    }
    case 'cape': {
      const mirrors: XY[] = [[-98,-14],[0,-14],[100,-14]];
      return { open(k,t) {
        // 창의 덧문이 열리고 빛이 거울 셋을 지난다
        for (const [x,w,y,h] of [[-102,23,-106,44],[0,36,-104,40],[102,23,-106,44]] as const) {
          ctx.save();
          ctx.globalAlpha = k;
          ctx.globalCompositeOperation = 'overlay';
          ctx.fillStyle = '#fff3b0';
          ctx.beginPath();ctx.ellipse(x,y+6,w,22,0,Math.PI,0);ctx.lineTo(x+w,y+h);ctx.lineTo(x-w,y+h);ctx.fill();
          ctx.fill();
          ctx.restore();
          glow([x,y+14],(w+26)*k,'#fff4c0',.75);
        }
        const points: XY[] = [[-160,-120],mirrors[0],mirrors[1],mirrors[2],[160,-120]];
        const reach = k*(points.length-1);
        ctx.lineCap = 'round';
        for (const [w,c,a] of [[26,'#ffd768',.35],[13,'#ffe99c',.7],[5,'#ffffff',.95]] as const) {
          ctx.lineWidth = w;ctx.strokeStyle = c;ctx.globalAlpha = a;
          ctx.beginPath();ctx.moveTo(...points[0]);
          for (let i=1;i<points.length && i-1<reach;i++) {
            const u = Math.min(1,reach-i+1), [x,y] = points[i-1], [v,z] = points[i];
            ctx.lineTo(x+(v-x)*u,y+(z-y)*u);
          }
          ctx.stroke();
        }
        ctx.lineCap = 'butt';ctx.lineWidth = 1;ctx.globalAlpha = 1;
        mirrors.forEach((p,i) => { rays(p,96*k,t+i,'#fff6cd',.7); glow(p,46*k,'#ffffff',.9); });
        glow([0,110],150*k,'#ffe08a',.7,.36);
      } };
    }
    case 'pagoda': {
      const chest = sprite('land/r-chest-stone-open');
      return { open(k,t) {
        for (let i=0;i<4;i++) {
          const u = (t*.35+i/4)%1;
          ctx.strokeStyle = '#ffe3a0';
          ctx.lineWidth = 4;
          ctx.globalAlpha = (1-u)*.8*k;
          ctx.beginPath();ctx.ellipse(-28,-20,40+150*u,50+130*u,0,0,Math.PI*2);ctx.stroke();
        }
        ctx.globalAlpha = 1;ctx.lineWidth = 1;
        glow([0,44],140*k,'#ffd06a',.8);
        rays([0,40],190*k,t);
        show(chest,[0,46],150*pop(k));
        twinkle([[-54,0],[50,-8],[-76,70],[82,62],[4,-32]],t);
      } };
    }
    case 'sky': {
      const ring = (half: number): XY[] => Array.from({ length:19 },(_,i) => { const a = half+i/18*Math.PI; return [Math.cos(a)*49,Math.sin(a)*49]; });
      const left = ring(Math.PI/2), right = ring(-Math.PI/2), map = sprite('ruin/st-charts');
      const stars: XY[] = [[49*Math.cos(1.1),49*Math.sin(1.1)],[78*Math.cos(3.8),78*Math.sin(3.8)],[106*Math.cos(5.5),106*Math.sin(5.5)]];
      return { keep:true, open(k,t) {
        ctx.strokeStyle = '#ffeeb0';
        ctx.lineWidth = 4;
        ctx.globalAlpha = k;
        ctx.beginPath();
        for (const p of [stars[0],stars[1],stars[2],stars[0]]) ctx.lineTo(...p);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.globalAlpha = 1;
        inside([...left,...right],[0,0],54,'#fffbe0','#ffd668','#8a5117');
        rays([0,0],180*k,t);
        show(map,[0,-4],88*pop(k));
        for (const [half,dx] of [[left,-1],[right,1]] as const) {
          const move = () => ctx.translate(dx*44*k,0);
          cut(half,move,.1);
          ctx.save();move();trace(half);
          ctx.strokeStyle = '#d9a441';ctx.lineWidth = 3;ctx.stroke();
          ctx.restore();
        }
        for (const p of stars) glow(p,30*k,'#ffffff',.9);
        twinkle([...stars,[-20,-30],[26,-24]],t);
      } };
    }
    case 'snow': {
      const chest = sprite('ruin/k-chest'), ski = sprite('ruin/i-ski');
      const tracks: XY[] = [[-90,-122],[-98,-84],[-108,-52],[-88,-20],[-120,30],[-98,74]];
      return { keep:true, open(k,t) {
        tracks.forEach((p,i) => { if (k*tracks.length > i) glow(p,24,'#ffd768',.8,.7); });
        glow([48,30],140*k,'#ffe08a',.85);
        rays([48,26],180*k,t,'#ffd45c',.75);
        show(ski,[112,-6],96*pop(k),.16);
        show(chest,[42,38],136*pop(k));
        twinkle([[0,-10],[80,-34],[104,70],[-8,76],[46,-36]],t,'#ffffff');
      } };
    }
    case 'tree': {
      const pod = sprite('ruin/va-pod-open'), nut = sprite('ruin/wt-nuts');
      const stream: XY[] = [[36,-160],[42,-110],[22,-74],[34,-30],[-14,4],[-20,40],[40,66],[64,104],[46,140]];
      return { keep:true, open(k,t) {
        ctx.lineCap = 'round';ctx.lineJoin = 'round';
        for (const [w,c,a] of [[30,'#ffb52e',.3],[13,'#ffdf73',.75],[5,'#fffbe0',.95]] as const) {
          ctx.lineWidth = w;ctx.strokeStyle = c;ctx.globalAlpha = a*k;
          ctx.beginPath();stream.forEach(p => ctx.lineTo(...p));ctx.stroke();
        }
        ctx.lineCap = 'butt';ctx.lineJoin = 'miter';ctx.lineWidth = 1;ctx.globalAlpha = 1;
        glow([44,100],110*k,'#ffe28a',.9);
        rays([44,92],170*k,t);
        show(pod,[44,100],112*pop(k));
        for (let i=0;i<5;i++) {
          const a = -Math.PI*(.12+i*.19), u = Math.max(0,k*1.4-.4);
          show(nut,[44+Math.cos(a)*78*u,66+Math.sin(a)*66*u+Math.sin(t*2+i)*4],34*u,Math.sin(t+i)*.3);
        }
        twinkle([[36,-120],[28,-50],[-18,20],[90,60],[0,96]],t);
      } };
    }
    case 'wind': {
      const sacks = sprite('ruin/fm-sacks'), ear = sprite('ruin/fm-wheat');
      return { keep:true, open(k,t) {
        glow([0,88],130*k,'#ffd768',.85);
        rays([0,84],180*k,t);
        show(ear,[-62,96],78*pop(k),-.2);
        show(ear,[62,96],78*pop(k),.2);
        show(sacks,[0,96],112*pop(k));
        // 쏟아지는 낟알
        ctx.fillStyle = '#ffe07a';
        for (let i=0;i<34;i++) {
          const u = (t*.7+i/34)%1, x = Math.sin(i*7)*(12+u*62);
          ctx.globalAlpha = k*(1-u*.4);
          ctx.fillRect(x,30+u*112,4,6);
        }
        ctx.globalAlpha = 1;
        twinkle([[-90,-30],[90,-30],[-34,54],[38,50]],t);
      } };
    }
    case 'maple': {
      const leaves = ['ruin/y-petals','ruin/wt-leaves','ruin/y-cherry'].map(sprite);
      return { open(k,t) {
        // 틀에서 꺼낸 종이 한 장
        glow([0,0],190*k,'#ffd27a',.85);
        rays([0,0],200*k,t);
        ctx.save();
        ctx.translate(0,34-40*k);
        ctx.rotate(-.05*k);
        ctx.scale(.45+.55*k,.18+.82*k);
        for (const [x,y,w,h,c] of [[-108,-82,216,164,'#3a1f0e'],[-104,-78,208,156,'#f7e9c4'],[-94,-68,188,136,'#fff8e2']] as const) {
          ctx.fillStyle = c;
          ctx.fillRect(x,y,w,h);
        }
        show(leaves[1],[-46,14],92,-.18);
        show(leaves[2],[52,0],104,.1);
        show(leaves[0],[-4,-44],72);
        ctx.restore();
        twinkle([[-96,-70],[100,-62],[-92,70],[98,64],[0,-88]],t);
      } };
    }
    default: {
      // 옛 신전: 손바닥 무늬가 드러난 돌판이 옆으로 밀리고 문이 열린다
      const slab: XY[] = [[-150,-90],[-118,-128],[-40,-138],[0,-156],[50,-138],[118,-134],[150,-80],[154,60],[136,120],[60,146],[-80,146],[-146,110],[-154,20]];
      const hands = picture(lockUrl.replace(/old-lock/,'hands'));
      const stamp = document.createElement('canvas');
      const carve = () => {
        const side = hands.naturalWidth/2;
        stamp.width = stamp.height = 128;
        const pen = stamp.getContext('2d')!;
        pen.drawImage(hands,0,0,side,side,0,0,128,128);
        pen.globalCompositeOperation = 'source-in';
        pen.fillStyle = '#6b3f16';
        pen.fillRect(0,0,128,128);
      };
      return { open(k,t) {
        if (hands.naturalWidth && stamp.width !== 128) carve();
        const slide = Math.max(0,k*1.5-.5)*92;
        inside(all,[96,0],150,'#fffbe0','#ffd676','#8a5a24','#2a180d');
        ctx.fillStyle = '#c79a5a';
        for (let i=0;i<4;i++) ctx.fillRect(56+i*7,64+i*22,120,18-i);
        rays([110,-6],150*k,t);
        cut(slab,() => ctx.translate(-slide,0));
        glow([-slide,4],92*k,'#ffe28f',1);
        if (stamp.width === 128) for (const [dx,tint] of [[2,.35],[0,.9]] as const) {
          ctx.globalAlpha = k*tint;
          ctx.drawImage(stamp,-46-slide+dx,-44+dx,92,92);
        }
        ctx.globalAlpha = 1;
        twinkle([[-90,-60],[96,-70],[116,10],[84,70],[-30,-80]],t);
      } };
    }
  }
}
