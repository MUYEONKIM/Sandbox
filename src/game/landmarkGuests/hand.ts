import '../landmarkEvents/stage.css';
import '../landmarkEvents/painting.css';
import './hand.css';
import { reveal, type Reveal } from '../landmarkEvents/reveal';
import { assetUrl } from '../../assetUrl';
import type { JourneyStep } from '../../net/guestJourney';
import type { Act, Hand, Point } from '../../net/landmarkEvents';
import { sound } from '../../sound/engine';
import { Modal } from '../../ui/modal';
import { element } from '../../ui/dom';
import { closeOnBack } from '../../view3d/look';
import { Coach, HandShow, type Show } from '../landmarkEvents/coach';
import { sceneArt } from '../sceneArt';

const url = (name: string) => assetUrl('sprites/guest-acts/' + name + '.webp');
const exists = (name: string) => sceneArt.has('guest-acts/' + name);
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const center: Point = [.5, .5];
const defaults: Partial<Record<Hand['do'], Point[]>> = {
  order: [[.29,.5],[.43,.5],[.57,.5],[.71,.5]],
  pull: [[.45,.42],[.55,.72]],
  page: [[.63,.62],[.37,.62]],
  pour: [[.39,.43],[.55,.55]],
  place: [[.4,.66],[.59,.42]],
};

/** 만지지 않은 채 이만큼 지나면 손이 다시 시범을 보인다(ms) */
const REST_MS = 3000;
/** 단추를 눌러 스스로 해낼 때 걸리는 시간(ms) */
const AUTO_MS = 1900;
/** 끝난 그림 위에 글이 뜨는 자리(그림 1280×800 안의 가운데와 너비, 글자 크기와 색, 기운 각도). 없으면 그림 한가운데의 밝은 종이 */
const PAGES: Record<string, { x: number; y: number; w: number; size: number; ink: string; turn: number }> = {
  'visitor_08-2': { x: 617, y: 499, w: 440, size: 25, ink: '#492510', turn: 0 },
  'visitor_09-1': { x: 326, y: 378, w: 255, size: 27, ink: '#492510', turn: 0 },
  'visitor_10-2': { x: 412, y: 345, w: 400, size: 33, ink: '#492510', turn: 0 },
  'visitor_10-3': { x: 600, y: 392, w: 420, size: 35, ink: '#492510', turn: .13 },
  'visitor_11-2': { x: 610, y: 146, w: 560, size: 32, ink: '#2a1a16', turn: 0 },
  'visitor_06-2': { x: 768, y: 322, w: 235, size: 27, ink: '#eaf7ff', turn: .07 },
};
/** 할 일 한 줄이 말하는 자리와 어긋나 그림에서 다시 잰 손짓의 자리. 그 밖은 서버가 준 자리를 쓴다 */
const SPOTS: Record<string, Point[]> = {
  'visitor_04-1': [[.46,.69],[.46,.82]],
  'visitor_04-4': [[.5,.7]],
  'visitor_05-2': [[.612,.66],[.42,.54]],
};
/** 등간격으로 자를 수 없는 그림의 중간 단계. 빈 영역은 한 덩어리인 그림을 끝에서만 바꾼다. */
const ORDER_CLIPS: Record<string, Point[][]> = {
  'visitor_04-3': [[], []],
  'visitor_07-5': [
    [[0,0],[1,0],[1,.35],[0,.35]],
    [[0,0],[1,0],[1,.67],[0,.67]],
  ],
  'visitor_09-5': [
    [[0,0],[.265,0],[.265,.645],[.407,.645],[.36,1],[0,1]],
    [[0,0],[.435,0],[.435,.645],[.48,.645],[.44,1],[0,1]],
    [[0,0],[.605,0],[.605,.645],[.638,1],[0,1]],
  ],
  'visitor_10-6': [
    [],
    [[.5,0],[1,0],[1,.35],[.5,.35]],
    [[.5,0],[1,0],[1,.7],[.6,.7],[.6,.4],[.5,.4]],
    [[.5,0],[1,0],[1,.7],[.39,.7],[.39,.5],[.5,.5]],
  ],
  'visitor_11-5': [[[0,0],[.485,0],[.485,.86],[1,.86],[1,.905],[0,.941]]],
  'visitor_12-5': [
    [[0,0],[.37,0],[.37,.48],[.29,.8],[.29,1],[0,1]],
    [[0,0],[.64,0],[.64,.48],[.565,.8],[.565,1],[0,1]],
  ],
  'visitor_13-3': [[], []],
  'visitor_13-7': [
    [],
    [[0,0],[.36,0],[.36,1],[0,1]],
    [[0,0],[.65,0],[.65,1],[0,1]],
  ],
};
/** 끌어다 놓을 자리로 함께 받아 주는 곳(그림 안의 자리와, 그림 높이를 1로 본 반지름) */
const DROPS: Record<string, readonly [Point, number]> = {
  // 받는 쪽이 있는 그림 가운데
  'visitor_08-5': [[.6, .46], .25],
};
/** 위의 한 줄과 아래의 단추가 덮는 높이(px). 낮은 화면은 둘 다 작다(coach.css) */
const covers = (tall: number) => (tall <= 480 ? { top: 56, bottom: 58 } : { top: 74, bottom: 82 });

export function images(site: string, hand: Hand) {
  const { art } = hand;
  const load = (name: string, fallback: string) => {
    const image = new Image();
    image.src = art && exists(name) ? url(name) : import.meta.env.BASE_URL + 'landmark-events/' + site + fallback + '.webp';
    return image;
  };
  const parts: HTMLImageElement[] = [];
  for (let i = 1; art && exists(art + 'p' + i); i++) parts.push(load(art + 'p' + i, ''));
  return { front: load(art ?? '', '-lock'), back: load(art + 'b', ''), parts };
}

type Gesture = NonNullable<JourneyStep['hand']>;
const textPage = (hand: Gesture) => hand.textAt ? { ...hand.textAt, turn: 0 } : PAGES[hand.art ?? ''] ?? { x: 640, y: 400, w: 345, size: 33, ink: '#492510', turn: 0 };

function letterFrame(page: ReturnType<typeof textPage>, w: number, h: number) {
  const scale = Math.min(Math.max(w/1280, h/800), (w-20)/page.w);
  const width = 1280*scale, height = 800*scale;
  const x = Math.max(w-width, Math.min(0, w/2 - page.x*scale));
  const y = h > height ? (h-height)/2 : Math.max(h-height, Math.min(0, h/2 - page.y*scale));
  return { width, height, x, y };
}

/** 좁은 화면에서도 종이의 글이 잘리지 않게 닫기 전까지 같은 자리를 비춘다. */
export function focusLetter(modal: Modal, hand: Gesture) {
  if (!hand.text?.length || !modal.isOpen) return;
  const box = modal.box;
  const page = textPage(hand);
  const size = () => {
    const { width, height, x, y } = letterFrame(page, box.clientWidth, box.clientHeight);
    box.style.setProperty('--letter-width', width+'px');
    box.style.setProperty('--letter-height', height+'px');
    box.style.setProperty('--letter-x', x+'px');
    box.style.setProperty('--letter-y', y+'px');
  };
  size();
  box.classList.add('guest-letter');
  const observer = new ResizeObserver(size);
  observer.observe(box);
  return () => observer.disconnect();
}

export async function letterArt(hand: Gesture, back: HTMLImageElement, box: HTMLElement) {
  const lines = hand.text;
  if (!lines?.length) return;
  await back.decode();
  if (!box.isConnected) return;
  const letter = document.createElement('canvas');
  letter.width = back.naturalWidth;
  letter.height = back.naturalHeight;
  const pen = letter.getContext('2d')!;
  pen.drawImage(back,0,0);
  pen.scale(letter.width/1280,letter.height/800);
  const { x: cx, y: cy, w, size, ink, turn } = textPage(hand);
  pen.fillStyle = ink;
  pen.font = size + 'px ' + getComputedStyle(box).fontFamily;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  // 가로로 쓰고, 자리보다 길면 낱말에서 줄을 바꾼다. 좁은 휴대폰에서도 한눈에 든다
  const rows = lines.flatMap(line => line.split(' ').reduce<string[]>((made, word) => {
    const joined = made.length ? made[made.length-1] + ' ' + word : word;
    if (made.length && pen.measureText(joined).width <= w * (hand.textAt ? 1.14 : 1)) made[made.length-1] = joined;
    else made.push(word);
    return made;
  }, []));
  pen.translate(cx, cy);
  pen.rotate(turn);
  rows.forEach((row,i) => pen.fillText(row, 0, (i - (rows.length-1)/2) * size * 1.45, w));
  const blob = await new Promise<Blob | null>(resolve => letter.toBlob(resolve));
  return blob ? { letter, url: URL.createObjectURL(blob) } : undefined;
}

export function prepare(site: string, act: Act) {
  if (act.seq === 5) return;
  const pictures = images(site, act.hand);
  for (const image of [pictures.front, pictures.back, ...pictures.parts]) void image.decode().catch(() => {});
  // 다음 그림만 낮은 우선순위로 받는다. 다음 막의 글이나 자리는 요청하지 않는다.
  if (act.id && act.seq < 4) {
    for (const suffix of ['', 'b']) {
      const name = act.id + '-' + (act.seq + 1) + suffix;
      if (!exists(name)) continue;
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = url(name);
    }
  }
  return pictures;
}

/** 방에서 연 그림은 이미 열린 창을 쓰고, 끝나면 그 그림 위에 글을 남긴다. */
interface Painting {
  modal: Modal;
  signal: AbortSignal;
  direction?: Reveal;
  done(auto: boolean): void;
}

/** 그림 기준 좌표. 좁은 화면은 지금 잡을 부분을 따라 잘라 내고, 손을 댄 동안은 고정한다. */
export function handle(hand: Gesture, pictures: ReturnType<typeof images>, after: ((url: string) => Promise<void>) | Painting, closed?: () => void) {
  const painting = typeof after === 'function' ? undefined : after;
  const modal = painting?.modal ?? new Modal(document.getElementById('hud')!, 'lm-stage', '', 'paper');
  const { box } = modal;
  box.classList.add('act-closeup');
  const { front, back, parts } = pictures;
  const view = element('lm-view', box);
  const kind = hand.do;
  const at = hand.pairs?.length ? hand.pairs.flat() : SPOTS[hand.art ?? ''] ?? (hand.at?.length ? hand.at : defaults[kind] ?? [center]);
  // 화면에 보이는 변화와 막대가 함께 끝나도록, 따로 움직일 조각이 없으면 방 그림과 같은 방식으로 연다.
  let direction = painting?.direction;
  if (!painting && !parts.length && (kind === 'page' || kind === 'pull' || kind === 'turn')) {
    direction = 'fade';
  }
  const field = element('lm-field', box, painting || direction ? 'div' : 'canvas');
  const ctx = field instanceof HTMLCanvasElement ? field.getContext('2d')! : undefined;
  const gleam = element('act-gleam', box);
  // 끌어다 놓을 자리는 처음부터 고리로 보인다
  const goal = element(hand.do === 'place' ? 'act-goal' : 'act-gleam', box);
  goal.hidden = true;
  const close = box.querySelector<HTMLElement>('.lm-close') ?? element('lm-close', box, 'button');
  close.textContent = '×';
  close.setAttribute('aria-label', '닫기');
  close.onclick = () => modal.close();
  let unhook: (() => void) | undefined = painting ? undefined : closeOnBack(() => modal.close());
  const layers = ctx ? undefined : reveal(field, back.src, direction);
  // 한 줄로 놓인 물건은 두 자리 사이까지 열어 가장자리가 남지 않게 한다.
  const ordered = (axis: 0 | 1) => kind === 'order' && at.every((p, i) =>
    !i || (p[axis] > at[i-1][axis] && Math.abs(p[1-axis] - at[0][1-axis]) <= .06));
  const across = ordered(0), down = ordered(1);
  const clips = ORDER_CLIPS[hand.art ?? ''];
  const aboveButton = kind === 'order' && (hand.art === 'visitor_09-5' || hand.art === 'visitor_11-5');
  const count = kind === 'order' ? at.length : kind === 'place' ? at.length / 2 : 0;
  const coach = new Coach(box, hand.how ?? hand.button, hand.button, count > 1 ? count : 0, () => help());
  const demo = new HandShow(box);
  /** 마지막으로 손을 댄 때와, 단추로 스스로 하기 시작한 때 */
  let touchedAt = -REST_MS, autoAt = 0;
  const rub = kind === 'rub', order = kind === 'order', place = kind === 'place';
  let step = 0, progress = 0, lastSound = 0, pointer = -1, angle = 0, clock = 0, solved = false;
  let last: Point = center, moving: Point | undefined;
  let changed = true;
  let letter: HTMLCanvasElement | undefined;
  let written: string | undefined;
  const page = textPage(hand);
  if (hand.text?.length) {
    void letterArt(hand, back, box).then(art => {
      if (!art) return;
      if (!modal.isOpen) return URL.revokeObjectURL(art.url);
      letter = art.letter;
      written = art.url;
      changed = true;
    }).catch(() => {});
  }
  let width = 0, height = 0, x = 0, y = 0;
  /** 닦은 칸(그림을 가로 32, 세로 20으로 나눈 것)과, 먼지가 보이는 칸, 다 닦은 것으로 볼 수 */
  const trails = new Set<number>();
  const dirty: number[] = [];
  let need = 30, under = -1;
  /** 두 그림이 눈에 띄게 다른 칸 */
  let diff: number[] = [];
  const away = (k: number, [u,v]: Point) => Math.hypot((k%32+.5)/32*1.6 - u*1.6, (Math.floor(k/32)+.5)/20 - v);
  const target = () => at[Math.min(step, at.length - 1)];
  // 꾹 누르는 그림에서는 같은 손잡이의 여러 자리를 짚을 수 있다.
  const end = () => kind === 'hold' ? target() : at[Math.min(step + 1, at.length - 1)];
  const handlePoint = (): Point => {
    if (moving) return moving;
    const [u,v] = target(), [a,b] = end();
    const t = order || rub || place ? 0 : progress;
    return [u + (a-u)*t, v + (b-v)*t];
  };
  let wide = 0, tall = 0;
  const layout = () => {
    const w = wide = box.clientWidth, h = tall = box.clientHeight;
    if (solved && hand.text?.length) {
      const frame = letterFrame(page, w, h);
      view.style.backgroundSize = frame.width+'px '+frame.height+'px';
      view.style.backgroundPosition = frame.x+'px '+frame.y+'px';
      return;
    }
    const cover = covers(h);
    // 잡을 자리가 한 줄이나 단추에 덮이면 그림을 조금 키워 옮길 틈을 만든다.
    const cut = Math.max(w / 1280, h / 800);
    const frame = (points: Point[]) => {
      const heights = points.map(([, v]) => v);
      const low = Math.max(...heights), high = Math.min(...heights);
      const least = Math.max((cover.bottom + 14) / (1 - low), (cover.top + 14) / high) / 800;
      return { low, high, scale: Math.max(cut, Math.min(least, cut * 1.45)) };
    };
    let { low, high, scale } = frame(order ? at : [target(), end()]);
    let [u,v] = handlePoint();
    if (order) {
      const xs = at.map(([a]) => a);
      const left = Math.min(...xs), right = Math.max(...xs);
      if ((right-left)*1280*scale <= w-80 && (low-high)*800*scale <= h-cover.top-cover.bottom-28) {
        u = (left+right)/2;
        v = (low+high)/2;
      } else {
        ({ low, high, scale } = frame([target()]));
      }
    }
    // 아래쪽에서도 그림이 바뀌면 공통 단추 위로 그 부분까지 들어오게 한다.
    const inset = hand.art === 'visitor_10-7' ? Math.round(cover.top * .65) : 0;
    if (inset || aboveButton) scale = Math.min(scale, (h-inset-(aboveButton ? cover.bottom : 0))/800);
    // 옮길 물건과 놓을 자리는 좁은 화면에서도 함께 보인다. 들어오지 않으면 그림을 줄여 가운데에 둔다.
    // 놓을 자리의 고리(dropRadius의 .62)도 그림의 크기를 따라 커지니 함께 잰다.
    if (place) {
      const gap = Math.abs(end()[0]-target()[0])*1280;
      const ring = (s: number) => Math.max(41, 800*s*.17*.62) + 8;
      while (scale > .2 && gap*scale + 2*ring(scale) > w) scale *= .97;
    }
    width = 1280 * scale;
    height = 800 * scale;
    if (place || (painting && (kind === 'pull' || kind === 'page' || kind === 'pour'))) {
      u = (u+end()[0])/2;
      v = (v+end()[1])/2;
    } else if (!order && at.length === 2 && Math.abs(at[1][0]-at[0][0])*width < w-80) {
      // 끌기 시작하는 자리와 끝나는 자리를 함께 보인다
      u = (at[0][0]+at[1][0])/2;
    }
    changed = true;
    x = Math.round(width < w ? (w-width)/2 : Math.max(w-width, Math.min(0, w/2 - width*u)));
    const middle = (cover.top + h - cover.bottom) / 2;
    const from = h - cover.bottom - 14 - height * low, to = cover.top + 14 - height * high;
    y = Math.max(Math.min(from, to), Math.min(Math.max(from, to), middle - height*v));
    y = inset || aboveButton ? inset : height < h ? Math.round((h-height)/2) : Math.round(Math.max(h-height, Math.min(0, y)));
    view.style.backgroundSize = width+'px '+height+'px';
    view.style.backgroundPosition = x+'px '+y+'px';
    if (layers) {
      const spot = ([a,b]: Point): Point => [x+a*width, y+b*height];
      const seen = diff.map((k): Point => spot([(k%32+.5)/32, (Math.floor(k/32)+.5)/20])).filter(([a,b]) => a > 0 && a < w && b > 0 && b < h);
      layers.layout(w, h, spot(at[0]), spot(at[at.length-1]), seen);
      layers.image.style.backgroundSize = view.style.backgroundSize;
      layers.image.style.backgroundPosition = view.style.backgroundPosition;
    }
    if (!ctx) return;
    const canvas = ctx.canvas;
    // 뒤 그림도 앞 그림만큼 또렷하게: 화면의 점 하나하나에 그린다(두 배까지).
    const dense = Math.min(2, Math.max(1, devicePixelRatio || 1));
    const cw = Math.round(w * dense), ch = Math.round(h * dense);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    ctx.setTransform(dense,0,0,dense,0,0);
  };
  const draw = () => {
    if (solved || !changed) return;
    changed = false;
    const [u,v] = painting && rub && pointer >= 0 ? last : handlePoint();
    const px = x+u*width, py = y+v*height;
    gleam.style.transform = 'translate(' + px + 'px,' + py + 'px)';
    goal.hidden = !place && (pointer < 0 || end() === target() || order || rub);
    if (!goal.hidden) {
      if (place) goal.style.setProperty('--r', Math.max(34, dropRadius() * .62) + 'px');
      const [a,b] = end();
      goal.style.transform = 'translate(' + (x+width*a) + 'px,' + (y+height*b) + 'px)';
    }
    if (!ctx) {
      // 옮기는 동안에도 목적지에 다가간 만큼 그림이 열린다.
      const part = place && moving ? clamp(1-distance(moving,end()) / (distance(target(),end()) || 1)) : 0;
      const amount = progress + 2*part/at.length;
      if (place) coach.progress(amount);
      layers?.draw(amount);
      return;
    }
    ctx.clearRect(0,0,wide,tall);
    ctx.save();
    if (back.naturalWidth) {
      if (rub) {
        ctx.beginPath();
        for (const k of trails) {
          const a = x+(k%32+.5)*width/32, b = y+(Math.floor(k/32)+.5)*height/20;
          ctx.moveTo(a+width*.05,b);
          ctx.arc(a,b,width*.05,0,Math.PI*2);
        }
        ctx.clip();
      } else if (kind === 'page' || kind === 'pull') {
        ctx.beginPath();
        const [a,b] = end();
        if (Math.abs(a-at[0][0]) > Math.abs(b-at[0][1])) ctx.rect(a < at[0][0] ? x+width*(1-progress) : x,y,width*progress,height);
        else ctx.rect(x,b < at[0][1] ? y+height*(1-progress) : y,width,height*progress);
        ctx.clip();
      } else if (place && hand.pairs) {
        ctx.beginPath();
        for (let i = 0; i < step; i += 2) {
          const [a,b] = at[i], [c,d] = at[i+1];
          ctx.rect(x + (Math.min(a,c)-.09)*width, y + (Math.min(b,d)-.08)*height,
            (Math.abs(a-c)+.18)*width, (Math.abs(b-d)+.16)*height);
        }
        ctx.clip();
      } else if (order) {
        // 먼저 누른 자리만 뒤 그림으로 열어 둔다.
        ctx.beginPath();
        const clip = clips?.[step-1];
        if (clip) {
          for (const [a,b] of clip) ctx.lineTo(x+a*width, y+b*height);
        } else if (step && (across || down)) {
          const axis = across ? 0 : 1;
          const cut = step === at.length ? 1 : (at[step-1][axis] + at[step][axis])/2;
          ctx.rect(x, y, across ? width*cut : width, down ? height*cut : height);
        } else for (let i = 0; i < step; i++) {
          const [a,b] = at[i];
          const cx = x+a*width, cy = y+b*height;
          ctx.moveTo(cx+width*.061,cy);
          ctx.ellipse(cx,cy,width*.061,height*.205,0,0,Math.PI*2);
        }
        ctx.clip();
      } else ctx.globalAlpha = progress;
      ctx.drawImage(letter ?? back,x,y,width,height);
    }
    ctx.restore();
    const part = parts[place ? step/2 : 0];
    if (part?.naturalWidth) {
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(kind === 'turn' ? progress*Math.PI*2 : kind === 'pour' ? progress*1.1 : 0);
      const w = part.naturalWidth*width/(front.naturalWidth || 1280), h = part.naturalHeight*height/(front.naturalHeight || 800);
      ctx.drawImage(part,-w/2,-h/2,w,h);
      ctx.restore();
    }
    if (place && moving && !part && front.naturalWidth) {
      // 따로 그린 조각이 없으면 앞 그림에서 손에 잡힌 부분을 쓴다.
      const [a,b] = target();
      const r = width*.063;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px,py,r,0,Math.PI*2);
      ctx.clip();
      ctx.drawImage(front,px-a*width,py-b*height,width,height);
      ctx.restore();
    }
    if (kind === 'pour' && pointer >= 0 && progress > 0) {
      // 떨어지는 점은 포물선을 따라가며 도착점으로 모인다.
      const [a,b] = end();
      ctx.fillStyle = '#ffefbd';
      const unit = Math.max(2,Math.round(width/480));
      for (let i=0; i<16; i++) {
        const t = (i/16 + progress*2)%1;
        ctx.fillRect(Math.round(px+(a-u)*width*t+Math.sin(i*4)*unit),Math.round(py+(b-v)*height*t*t),unit,unit);
      }
    }
  };
  const update = (value: number) => {
    if (solved) return;
    changed = true;
    coach.progress(count ? Math.min(1, step / at.length) : clamp(value));
    if (value > progress && (order || performance.now()-lastSound > 185)) {
      sound.play(order ? (['sk_cup','level_tick','pickup','switch_on'] as const)[(step-1)%4] : 'paper');
      lastSound = performance.now();
    }
    progress = clamp(value);
    if (progress < 1) return;
    solved = true;
    sound.play('secret');
    const picture = written ?? back.src;
    gleam.hidden = goal.hidden = true;
    demo.hide();
    coach.done();
    clearInterval(timer);
    if (typeof after === 'function') close.hidden = true;
    if (layers) {
      layers.draw(1);
      void layers.finish(420).then(() => finish(picture));
    } else finish(picture);
  };
  const finish = (picture: string) => {
    if (!modal.isOpen) return;
    view.style.backgroundImage = 'url(' + picture + ')';
    // 달라진 그림을 한 번 크게 보인다
    view.classList.add('act-changed');
    field.hidden = true;
    if (typeof after !== 'function') return after.done(!!autoAt);
    if (hand.text?.length) layout();
    window.setTimeout(() => {
      if (!modal.isOpen) return;
      unhook?.();
      unhook = undefined;
      void after(picture).finally(() => modal.close());
    }, hand.text?.length ? 3200 : 1250);
  };
  const point = (e: PointerEvent): Point => {
    const r = field.getBoundingClientRect();
    return [((e.clientX-r.left)*wide/r.width-x)/width,((e.clientY-r.top)*tall/r.height-y)/height];
  };
  const distance = (a: Point,b: Point) => Math.hypot((a[0]-b[0])*width,(a[1]-b[1])*height);
  const radius = () => Math.max(41,height*.085);
  /** 손을 뗄 때 놓은 것으로 받는 넓이. 짧게 끄는 것은 제자리에서 놓이지 않게 거리의 절반까지만 */
  const dropRadius = () => Math.max(radius(), Math.min(height*.17, distance(target(),end())*.5));
  const dropped = (p: Point) => {
    if (distance(p,end()) < dropRadius()) return true;
    const more = DROPS[hand.art ?? ''];
    return !!more && distance(p,more[0]) < height*more[1];
  };
  const put = () => {
    step += 2;
    update(step/at.length);
  };
  const nearGrip = (p: Point, range: number) => at.some(a => distance(p,a) <= radius()*range);
  const reach = () => height * (rub ? .17 : .13);
  /** 지나간 칸을 닦는다. 이미 닦았거나 먼지가 없는 칸이면 가장 가까운 먼지를 닦아, 어디를 문질러도 넓어진다 */
  const wipe = (p: Point) => {
    const k = Math.min(31,Math.floor(clamp(p[0])*32)) + 32*Math.min(19,Math.floor(clamp(p[1])*20));
    if (k === under) return;
    under = k;
    let found = -1, gap = Infinity;
    for (const cell of dirty) {
      if (trails.has(cell)) continue;
      const far = cell === k ? -1 : away(cell,p);
      if (far < gap) [found,gap] = [cell,far];
    }
    if (found < 0) return;
    trails.add(found);
    update(trails.size/need);
  };
  /** 지금 할 손짓 하나를 시범으로 보인다 */
  const show = () => {
    const spot = ([u,v]: Point) => [x+u*width, y+v*height] as const;
    const kinds: Record<Hand['do'], Show['kind']> = { rub: 'rub', turn: 'turn', order: 'tap', hold: 'hold', pull: 'drag', page: 'drag', pour: 'drag', place: 'drag', device: 'tap' };
    demo.play({ kind: kinds[kind], at: spot(handlePoint()), to: kinds[kind] === 'drag' ? spot(end()) : undefined, r: reach() });
  };
  /** 큰 단추: 손을 대지 않아도 스스로 해낸다. 다시 눌러도 한 번이다 */
  const help = () => {
    if (solved || autoAt) return;
    release();
    demo.hide();
    autoAt = performance.now();
  };
  if (rub) for (let k = 0; k < 640; k++) if (away(k,at[0]) <= .31) dirty.push(k);
  if (rub || layers) {
    void Promise.all([front.decode(),back.decode()]).then(() => {
      if (!modal.isOpen || trails.size || autoAt || pointer >= 0) return;
      const small = document.createElement('canvas');
      small.width = 32;
      small.height = 20;
      const pen = small.getContext('2d',{ willReadFrequently: true })!;
      pen.imageSmoothingQuality = 'high';
      const [a,b] = [front,back].map(image => {
        pen.drawImage(image,0,0,32,20);
        return pen.getImageData(0,0,32,20).data;
      });
      const change = Array.from({ length: 640 }, (_,k) => [0,1,2].reduce((sum,i) => sum + Math.abs(a[k*4+i]-b[k*4+i]), 0));
      const most = Math.max(...change);
      const over = (part: number) => change.flatMap((value,k) => value > most*part ? [k] : []);
      if (layers) {
        diff = over(.5);
        layout();
      }
      if (!rub) return;
      // 문지르는 것은 다른 칸이 먼지가 보이는 칸이다
      const seen = over(.2);
      if (seen.length < 12) return;
      dirty.splice(0,dirty.length,...seen);
      need = Math.min(seen.length,30,Math.max(16,Math.ceil(seen.length/3)));
    }).catch(() => {});
  }
  /** 스스로 닦는 차례: 위에서 아래로 훑는다 */
  let sweep: number[] | undefined;
  const autoStep = (now: number, gap: number) => {
    const t = now - autoAt;
    if (rub) {
      if (!sweep) {
        const left = dirty.filter(k => !trails.has(k)), n = need-trails.size;
        sweep = Array.from({ length: n }, (_,i) => left[Math.floor(i*left.length/n)]);
      }
      while (!solved && trails.size < need * Math.min(1, t/AUTO_MS) && sweep.length) {
        trails.add(sweep.shift()!);
        update(trails.size/need);
      }
    } else if (order) {
      if (t < (AUTO_MS/at.length)*(step+1)*.92) return;
      step++;
      update(step/at.length);
      if (!solved) layout();
    } else if (place) {
      const each = AUTO_MS/(at.length/2);
      const part = clamp((t - each*(step/2)) / (each*.86));
      const [u,v] = target(), [a,b] = end();
      changed = true;
      moving = [u+(a-u)*part, v+(b-v)*part];
      if (part < 1) return;
      moving = undefined;
      step += 2;
      update(step/at.length);
      if (!solved) layout();
    } else update(progress + gap/AUTO_MS);
  };
  /** 손을 댔을 때 나아가 있던 만큼과, 옮길 조각에서 손까지 벌어진 만큼 */
  let began = 0, grab: Point = center;
  const release = () => {
    // 댔는데 나아간 것이 없으면 시범 손이 바로 다시 나온다
    touchedAt = performance.now() - (kind === 'hold' || progress === began ? REST_MS : 0);
    pointer = -1;
    moving = undefined;
    if (!solved) layout();
  };
  field.onpointerdown = e => {
    if (solved || autoAt || pointer >= 0) return;
    touchedAt = performance.now();
    demo.hide();
    last = point(e);
    const [u,v] = target(), [hu,hv] = handlePoint();
    // 끌고 돌리고 문지르는 것은 움직인 만큼 나아가니 그림 어디에서 시작해도 된다. 하나를 짚는 것만 자리를 본다
    if ((order && distance(last,[hu,hv]) > radius()*1.4) || (kind === 'hold' && !nearGrip(last,2.8))) {
      touchedAt -= REST_MS;
      return;
    }
    if (order) {
      step++;
      update(step/at.length);
      if (!solved) layout();
      return;
    }
    changed = true;
    began = progress;
    grab = [hu-last[0],hv-last[1]];
    pointer = e.pointerId;
    field.setPointerCapture(pointer);
    clock = performance.now();
    angle = Math.atan2(last[1]-v,(last[0]-u)*1.6);
    sound.play('switch_on');
    if (!rub) return;
    // 짧게 여러 번 문질러도 넉넉히 닦이게, 댈 때마다 두 칸을 닦는다
    for (let i = 0; i < 2 && !solved; i++) {
      under = -1;
      wipe(last);
    }
  };
  field.onpointermove = e => {
    if (solved || e.pointerId !== pointer) return;
    const p = point(e), [u,v] = target(), [a,b] = end();
    if (kind === 'hold' && !nearGrip(p,3.6)) return release();
    if (rub) {
      // 빠르게 문질러도 지나간 자리가 빠지지 않게 사이를 채운다
      const n = Math.ceil(Math.max(Math.abs(p[0]-last[0])*32,Math.abs(p[1]-last[1])*20)*2) || 1;
      for (let i = 1; i <= n && !solved; i++) wipe([last[0]+(p[0]-last[0])*i/n, last[1]+(p[1]-last[1])*i/n]);
    } else if (kind === 'turn') {
      const next = Math.atan2(p[1]-v,(p[0]-u)*1.6);
      const delta = Math.abs(Math.atan2(Math.sin(next-angle),Math.cos(next-angle)));
      if (delta < 1.5) update(progress+delta/(Math.PI*3));
      angle = next;
    } else if (place) {
      changed = true;
      moving = [p[0]+grab[0],p[1]+grab[1]];
      if (distance(moving,end()) < radius()) {
        put();
        release();
      }
    } else if (kind !== 'hold') {
      const dx = (a-u)*1.6, dy = b-v;
      const value = progress + ((p[0]-last[0])*1.6*dx+(p[1]-last[1])*dy)/(dx*dx+dy*dy || 1);
      update(value > .94 ? 1 : value);
    }
    last = p;
  };
  field.onpointerup = e => {
    if (place && moving && e.pointerId === pointer && !solved) {
      if (dropped(moving) || dropped(point(e))) {
        put();
        release();
      } else if (distance(moving,target()) > 12) {
        // 빗나갔다: 놓을 자리가 한 번 크게 반짝인다
        goal.classList.remove('miss');
        void goal.offsetWidth;
        goal.classList.add('miss');
      }
    }
    if (painting && e.pointerId === pointer && kind === 'hold' && progress+(performance.now()-clock)/4800 >= .8) update(1);
  };
  field.onlostpointercapture = e => {
    if (e.pointerId === pointer) release();
  };
  void back.decode().then(() => { changed = true; }).catch(() => {});
  view.style.backgroundImage = 'url(' + front.src + ')';
  layout();
  draw();
  show();
  const timer = window.setInterval(() => {
    if (solved) return;
    const now = performance.now();
    if (autoAt) autoStep(now, now - clock);
    else if (pointer >= 0 && kind === 'hold') update(progress+(now-clock)/4800);
    clock = now;
    draw();
    coach.tick(now);
    if (solved || autoAt || pointer >= 0) return;
    if (now - touchedAt >= REST_MS) show();
  }, 50);
  window.addEventListener('resize',layout);
  const dispose = () => {
    unhook?.();
    if (written) URL.revokeObjectURL(written);
    clearInterval(timer);
    window.removeEventListener('resize',layout);
  };
  if (painting) painting.signal.addEventListener('abort', dispose, { once: true });
  else modal.whenClosed(() => { dispose(); closed?.(); });
  return modal;
}
