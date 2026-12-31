import { closeOnBack } from '../../view3d/look';
import { HAND_TIP, handArt } from '../../art/guideArt';
import { mechanism, playActivity, type Move } from './activities';
import { Coach, endButton } from './coach';
import { ending, prepareOpening } from './ending';
import { element } from '../../ui/dom';
import { Modal } from '../../ui/modal';
import { createVnScreen } from '../../ui/vnScreen';
import { sound } from '../../sound/engine';
import type { Visit } from '../../net/landmarkEvents';
import './stage.css';

type Point = [number, number];
type Link = [Point, Point];
const root = () => document.getElementById('hud')!;
const asset = (id: string) => import.meta.env.BASE_URL + 'landmark-events/' + id + '.webp';

export function readTrace(title: string, text: string) {
  const modal = new Modal(root(), 'lm-paper', '', 'paper');
  const sheet = element('lm-sheet', modal.box);
  sheet.style.borderImageSource = 'url(' + asset('wreck-paper') + ')';
  if (title) element('lm-heading', sheet).textContent = title;
  const body = element('lm-writing', sheet);
  // 괄호로 묶은 줄은 보이는 모습의 설명이고, 나머지는 적힌 글이다
  for (const line of text.split(' / ')) element(/^\(.*\)$/.test(line) ? 'lm-aside' : 'lm-written', body).textContent = line;
  const close = element('lm-close', modal.box, 'button');
  close.textContent = '×';
  close.setAttribute('aria-label', '닫기');
  close.onclick = () => modal.close();
  return modal;
}

export function inRoomTalk(v: Visit, [me, mate]: string[], closePair?: () => void, done?: () => void) {
  const modal = new Modal(root(),'vn-talk','');
  modal.box.parentElement!.classList.add('vn-talk-layer','lm-dialogue');
  const screen = createVnScreen(root(),modal.box,{ close: () => modal.close(), alive: () => modal.isOpen });
  const question = closePair && /[?？]/.test(v.lines[5]);
  const greeting = question ? v.lines.slice(0, 5).find(line => !/[?？]/.test(line)) : v.lines[5];
  screen.put(closePair ? mate : v.name, closePair ? greeting ?? '…' : v.events[9][1], false);
  // 마지막 말을 다 보고 누르면 닫힌다
  const last = () => void screen.next().then(() => modal.close());
  if (!closePair) last();
  if (closePair) {
    const start = modal.button('대화하기', () => {
      start.remove();
      if (question) screen.put(mate, v.lines[5], false, 'instant');
      const list = element('vn-choice-list',screen.choices);
      for (const i of [0,1]) {
        const choice = element('vn-choice',list,'button');
        choice.textContent = v.lines[6+i];
        choice.onclick = () => {
          list.remove();
          screen.put(me,v.lines[6+i],true);
          screen.put(mate,v.lines[8+i],false);
          done?.();
          last();
          screen.focus();
        };
      }
      screen.place();
      return false;
    });
    screen.panel.append(start.parentElement!);
    void screen.next().then(() => { if (start.isConnected) start.click(); });
  }
  screen.place();
  screen.focus();
  modal.whenClosed(() => { screen.destroy(); closePair?.(); });
  return modal;
}

export function incident(site: string, event: number, verb: string, finish: (action: number) => void) {
  const modal = new Modal(root(),'lm-incident','');
  const labels = site !== 'sky' && site !== 'wreck' ? [verb] : site === 'sky' ? (event === 10 ? ['표시하기'] : ['감기']) :
    event === 10 ? ['켜기','두드리기'] : ['건지기'];
  labels.forEach((label,i) => modal.button(label, () => finish(i)));
  modal.button('닫기', () => {});
  return modal;
}

export function constellation(key: string): Link[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]') as Link[];
    if (Array.isArray(saved) && saved.length < 80 && saved.every(pair =>
      pair.length === 2 && pair.every(p => p.length === 2 && p.every(n => Number.isFinite(n) && Math.abs(n) <= 110)))) return saved;
  } catch { /* 저장소를 쓰지 못하는 브라우저 */ }
  return [];
}

/** 장치에서 손을 뗀 채 이만큼 지나면 손이 시범을 보인다(ms) */
const HAND_REST = 3000;
/** 장치가 열리는 시간(ms). 다 열린 모습은 다음 누름까지 둔다. */
const OPENING = 900;

/** 장치 뒤에 까는 바탕: 같은 그림을 아주 작게 그려 화면 가득 늘린다. 한 번만 그린다 */
function backdrop(layer: HTMLElement, name: string) {
  const wash = element('lm-wash', layer, 'canvas') as HTMLCanvasElement;
  layer.prepend(wash);
  wash.width = 48;
  wash.height = 48;
  const image = new Image();
  image.src = asset(name);
  void image.decode().then(() => {
    const pen = wash.getContext('2d')!;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(image,-3,-3,54,54);
    pen.fillStyle = '#0a070ba0';
    pen.fillRect(0,0,48,48);
  }).catch(() => {});
}

/** 다음 손짓을 되풀이해 보이는 손 */
function drawHand(ctx: CanvasRenderingContext2D, { kind, at, to = at, ok, r = 30 }: Move, t: number) {
  const size = 42, art = handArt();
  let [x,y] = at, up = 0, alpha = 1;
  if (kind === 'drag') {
    const u = (t % 1.7) / 1.7, k = Math.max(0, Math.min(1, (u-.2)/.55));
    x += (to[0]-x)*k;
    y += (to[1]-y)*k;
    alpha = u < .12 ? u/.12 : u > .88 ? (1-u)/.12 : 1;
  } else if (kind === 'rub') {
    x += Math.sin(t*4.2)*82;
    y += Math.sin(t*2.1)*14;
  } else if (kind === 'hold') up = t % 1.9 < .3 ? 9 : 0;
  else up = ok === undefined ? 5 + 5*Math.sin(t*6) : ok ? 0 : 13;
  // 누를 것을 가리지 않게 오른쪽 아래로 비켜 선다
  if (kind !== 'rub') {
    x += r*.55;
    y += r*.6;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(art, x - size*HAND_TIP[0] + up*.6, y - size*HAND_TIP[1] + up, size, size);
  ctx.restore();
}

/** 전경과 놀이만 전체 화면. 장치는 방 위에서 물건 크기로 연다. line4는 장치의 할 일 한 줄과 큰 단추의 말이다 */
export function showStage(site: string, event: number, visit: Visit, storage: string, finish: () => void, closed: () => void, line4 = { how: '', verb: '' }, tale?: (layer: HTMLElement, result?: string) => void) {
  const sky = site === 'sky', puzzle = event === 4;
  const modal = new Modal(root(), puzzle ? 'lm-stage lm-lock' : 'lm-stage', '', 'paper');
  const box = modal.box;
  if (event === 11) {
    const life = new AbortController();
    const back = closeOnBack(() => modal.close());
    modal.whenClosed(() => { life.abort(); back(); closed(); });
    playActivity(site, modal, life.signal, storage, sky ? constellation(storage) : [], result => { tale?.(box, result); finish(); });
    return modal;
  }
  const view = element('lm-view', box);
  view.style.backgroundImage = 'url(' + asset(site + (puzzle ? '-lock' : '')) + ')';
  const close = element('lm-close', puzzle ? box.parentElement! : box, 'button');
  close.textContent = '×';
  close.setAttribute('aria-label', '닫기');
  close.onclick = () => modal.close();
  let done = false;
  function complete() {
    if (!done) finish();
    done = true;
  }
  const canvas = element('lm-field', box, 'canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  let frame = 0, last = -100;
  // 장치의 테와 막대는 두 배로 또렷하게 그린다
  const dense = puzzle ? 2 : 1;
  const start = performance.now();
  let paint: (t: number) => void;
  const draw = (now: number) => {
    if (!modal.isOpen) return;
    frame = requestAnimationFrame(draw);
    if (now - last >= 48) {
      last = now;
      const width = Math.max(120, Math.round(320 * box.clientWidth / box.clientHeight));
      if (canvas.width !== width * dense || canvas.height !== 320 * dense) {
        canvas.width = width * dense;
        canvas.height = 320 * dense;
      }
      ctx.setTransform(dense, 0, 0, dense, Math.floor(width / 2) * dense, 160 * dense);
      ctx.clearRect(-width / 2 - 1, -160, width + 2, 320);
      ctx.imageSmoothingEnabled = false;
      paint((now - start) / 1000);
    }
  };
  const point = (e: PointerEvent): Point => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left - r.width / 2) * canvas.width / dense / r.width, (e.clientY - r.top) * 320 / r.height - 160];
  };
  const icons = new Image();
  icons.src = asset('icons');
  const icon = (i: number, [x,y]: Point, size: number) => {
    if (!icons.naturalWidth) return;
    ctx.drawImage(icons, (i%3)*96, Math.floor(i/3)*96, 96,96, x-size/2,y-size/2,size,size);
  };
  const line = (a: Point, b: Point, color = '#ffebbc') => {
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  };
  const board = { ctx, canvas, point, icon, line };
  if (puzzle) {
    const layer = box.parentElement!;
    layer.classList.add('lm-bench');
    backdrop(layer, site + '-lock');
    let auto = 0, helpedStep = 0, touchedAt = -HAND_REST, glow: CanvasGradient | undefined;
    const open = prepareOpening(site, view, asset('open/'+site));
    const solved = open ? undefined : ending(site, ctx, asset(site + '-lock'), asset(site));
    let solvedAt = 0;
    const showResult = () => {
      if (!modal.isOpen) return;
      solvedAt = performance.now();
      tale?.(layer);
      complete();
      coach.done();
      // 글이 없으면 이야기의 장치라, 닫으면 다음 장면이 이어진다
      endButton(layer, !tale, () => modal.close());
      sound.play('box_open');
      box.classList.add('lm-solved');
      if (open) {
        // 도움 단추로 그리던 도중 끝나는 경우에도 다음 프레임은 그리지 않는다.
        cancelAnimationFrame(frame);
        canvas.hidden = true;
        open(OPENING);
      }
      // 마무리 손짓에서 이어진 click은 누르고 있던 시간과 관계없이 흘려보낸다.
      let ready = false;
      layer.addEventListener('pointerdown', () => { ready = performance.now()-solvedAt >= OPENING; }, true);
      // 문지른 직후에는 브라우저가 다음 탭에도 click을 보내지 않을 수 있다.
      layer.addEventListener('touchend', e => {
        if (!ready || !modal.isOpen) return;
        e.preventDefault();
        modal.close();
      }, { passive:false });
      layer.addEventListener('click', e => {
        if (modal.isOpen && (ready || (e.detail===0 && performance.now()-solvedAt >= OPENING))) modal.close();
      });
    };
    const device = mechanism(site, { ...board, finish: () => {
      coach.progress(1);
      canvas.style.pointerEvents = 'none';
      if (site !== 'wind') return showResult();
      // 세 번째 불이 켜지고 저울이 수평이 된 다음 곡물통을 연다.
      complete();
      coach.button.hidden = true;
      window.setTimeout(showResult, 360);
    } }, view);
    if (import.meta.env.DEV) Object.assign(window, { __device: device });
    const coach = new Coach(layer, line4.how, line4.verb, 3, () => {
      auto = performance.now();
      helpedStep = device.steps();
      canvas.style.pointerEvents = 'none';
    });
    for (const type of ['pointerdown','pointermove'] as const) canvas.addEventListener(type, e => { if (type === 'pointerdown' || e.buttons) touchedAt = performance.now(); });
    // 헛손질이면 시범 손이 바로 다시 나온다
    let missed = 0;
    canvas.addEventListener('pointerup', () => {
      const slipped = device.misses() > missed;
      touchedAt = performance.now() - (slipped ? HAND_REST : 0);
      missed = device.misses();
      if (slipped && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        box.animate([0,-7,6,-4,2,0].map(x => ({ transform:`translateX(${x}px)` })), 320);
    });
    paint = t => {
      const now = performance.now(), move = device.next();
      if (solvedAt && solved) {
        if (solved.keep) device.paint(t);
        solved.open(1 - (1 - Math.min(1,(now - solvedAt) / OPENING))**3, t);
        return;
      }
      solved?.shut?.();
      if (move) {
        // 다음에 만질 것이 빛난다
        const [x,y] = move.to ?? move.at;
        if (!glow) {
          glow = ctx.createRadialGradient(0,0,8,0,0,46);
          glow.addColorStop(0,'#fff3b0c0');
          glow.addColorStop(.6,'#ffd45c78');
          glow.addColorStop(1,'#ffcc4400');
        }
        ctx.save();
        ctx.translate(x,y);
        ctx.globalAlpha = move.ok === false ? .25 : .65 + .35*Math.sin(t*5);
        ctx.fillStyle = glow;
        ctx.fillRect(-46,-46,92,92);
        ctx.restore();
      }
      device.paint(t);
      if (move && move.kind !== 'rub') {
        // 다음에 누를 것의 테가 빛난다
        ctx.save();
        ctx.globalAlpha = move.ok === false ? .35 : .8 + .2*Math.sin(t*5);
        for (const [width,color] of [[7,'#3a1c06'],[4,'#ffd75e']] as const) {
          ctx.lineWidth = width;
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.arc(...move.at,(move.r ?? 30)+3,0,Math.PI*2);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (auto && move) {
        // 한 칸만 채우고 손을 돌려준다. 여러 번 문지르거나 저울을 더 누를 때만 이어 간다.
        const elapsed = now - auto;
        if (device.steps() === helpedStep) {
          drawHand(ctx, { ...move, ok:elapsed > 210 }, elapsed / 1000);
          const duration = move.kind === 'drag' ? 1280 : move.kind === 'hold' ? 800 : 430;
          if (elapsed >= duration) {
            device.help();
            auto = now;
          }
        }
        if (device.steps() !== helpedStep && !coach.button.hidden) {
          auto = 0;
          touchedAt = now;
          canvas.style.pointerEvents = '';
          coach.button.disabled = false;
        }
      } else if (move && now - touchedAt > HAND_REST) drawHand(ctx, move, t);
      coach.progress(device.steps() / 3);
      coach.tick(now);
    };
  } else {
    const seed = Number(visit.day.slice(-2));
    view.classList.add(site==='train' ? 'lm-train' : 'lm-drift');
    const glow = (x:number,y:number,r:number,color:string) => {
      const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
      gradient.addColorStop(0,color);
      gradient.addColorStop(1,'transparent');
      ctx.fillStyle=gradient;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    };
    const mist = ['castle','mist','snow','ice','tea','white'].includes(site);
    if (mist) view.classList.add('lm-thaw');
    if (site==='cape') view.classList.add('lm-lens');
    const ring = site==='geode'||site==='tree'||site==='buried';
    paint = t => {
      if (site==='cape') {
        ctx.save();
        ctx.globalCompositeOperation='lighter';
        const angle=.36+.34*Math.cos(t*.81);
        const x=-61,y=-78;
        const rays=ctx.createRadialGradient(x,y,1,x,y,265);
        rays.addColorStop(0,'#ffdf88ab');
        rays.addColorStop(1,'#ffdb7e00');
        ctx.fillStyle=rays;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.arc(x,y,265,angle-.09,angle+.09);
        ctx.fill();
        ctx.restore();
      } else if (site==='ice') {
        for (const side of [-1,1]) glow(side*(35+25*Math.sin(t*.8)),-52,73,'#b7f3ff70');
      } else if (ring) {
        const u=(t*.28)%1;
        ctx.save();
        ctx.strokeStyle=site==='tree'?'#fff7af':'#bcdaff';
        ctx.globalAlpha=Math.sin(u*Math.PI)*.6;
        ctx.beginPath();
        ctx.ellipse(0,site==='tree' ? -4 : 57,175*u,56*u,0,0,Math.PI*2);
        ctx.stroke();
        ctx.restore();
      } else if (site==='old') {
        glow(Math.cos(t*.72)*65,Math.sin(t)*30,67,'#ffe29f75');
      } else if (site==='volcano') glow(0,12,80+42*Math.cos(t*2.1),'#ff7025aa');
      if (!sky && site!=='wreck') return;
      for (let i=0;i<60;i++) {
        const x = Math.sin(i*7+seed)*canvas.width/2;
        const y = ((i*13 + (sky ? 0 : mist ? t*12 : 320-t*7%320))%320)-160;
        if (Math.cos(t*2+i)>.5) icon(0,[x,y],sky?6:4);
      }
      if (sky) {
        const x = 140-t*90%490;
        line([x,-x*.43-52],[x+30,-x*.43-65],'#eedbff');
        icon(0,[x,-x*.43-52],10);
      }
    };
    complete();
  }
  draw(start);
  const back = closeOnBack(() => modal.close());
  modal.whenClosed(() => { back(); cancelAnimationFrame(frame); closed(); });
  return modal;
}
