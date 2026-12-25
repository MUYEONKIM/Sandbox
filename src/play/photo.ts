import { assetUrl } from '../assetUrl';
import { element } from '../ui/dom';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell } from './shell';
import { outlet, tone } from './synth';

/**
 * 사진관(2026-12-25): 배경, 자세, 보는 쪽, 펫, 틀을 고르고 찍으면 사진 한 장이 나온다. PNG로 내려받을 수 있다.
 * 내 캐릭터는 게임이 지금 꾸밈과 든 것 그대로 그려 준다(host.portrait). 사진은 이 기기에서만 만들고 서버에 보내지 않는다.
 * 배경의 장소 그림은 대화 배경(public/sprites/talk-bg)을 다시 쓴다. 고를 때 그 한 장만 읽는다.
 */
const W = 640;
const H = 480;

interface Back {
  id: string;
  /** 단색이면 위아래 두 빛깔, 장소면 그림 이름 */
  tones?: readonly [string, string, string];
  place?: string;
}

const BACKS: readonly Back[] = [
  { id: 'cream', tones: ['#f6ead2', '#ead9b8', '#cdb890'] },
  { id: 'sky', tones: ['#cfe6f5', '#a9cfe8', '#7fa9c9'] },
  { id: 'rose', tones: ['#f6d5d8', '#eab4bd', '#c98a97'] },
  { id: 'town', place: 'town-day' },
  { id: 'cafe', place: 'cafe' },
  { id: 'lake', place: 'lake-night' },
  { id: 'cape', place: 'cape-morning' },
  { id: 'spring', place: 'hotspring' },
];

const POSES = [
  ['stand', '서기'],
  ['walk', '걷기'],
  ['sit', '앉기'],
] as const;
const FRAMES = [
  ['none', '없음'],
  ['white', '흰 틀'],
  ['film', '필름'],
  ['gold', '금테'],
] as const;

const images = new Map<string, Promise<HTMLImageElement | null>>();
function picture(name: string) {
  let load = images.get(name);
  if (!load) {
    load = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = assetUrl(`sprites/talk-bg/${name}.webp`);
    });
    images.set(name, load);
  }
  return load;
}

function drawBack(g: CanvasRenderingContext2D, back: Back, img: HTMLImageElement | null) {
  if (back.place && img) {
    // 그림을 가득 채우되 아래쪽(바닥)이 남게 자른다.
    const scale = Math.max(W / img.width, H / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    g.imageSmoothingEnabled = true;
    g.drawImage(img, (W - w) / 2, H - h, w, h);
    return;
  }
  const [top, mid, floor] = back.tones ?? BACKS[0].tones!;
  const wall = g.createLinearGradient(0, 0, 0, H * 0.72);
  wall.addColorStop(0, top);
  wall.addColorStop(1, mid);
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  // 배경지가 바닥으로 둥글게 이어지는 자리
  const ground = g.createLinearGradient(0, H * 0.7, 0, H);
  ground.addColorStop(0, mid);
  ground.addColorStop(0.25, floor);
  ground.addColorStop(1, mid);
  g.fillStyle = ground;
  g.fillRect(0, H * 0.7, W, H * 0.3);
  const light = g.createRadialGradient(W / 2, H * 0.42, 20, W / 2, H * 0.42, W * 0.62);
  light.addColorStop(0, 'rgb(255 255 255 / 38%)');
  light.addColorStop(1, 'rgb(0 0 0 / 14%)');
  g.fillStyle = light;
  g.fillRect(0, 0, W, H);
}

function drawFrame(g: CanvasRenderingContext2D, kind: string) {
  if (kind === 'white') {
    g.fillStyle = '#fbf7ee';
    g.fillRect(0, 0, W, 22);
    g.fillRect(0, 0, 22, H);
    g.fillRect(W - 22, 0, 22, H);
    g.fillRect(0, H - 64, W, 64);
    g.strokeStyle = 'rgb(0 0 0 / 18%)';
    g.lineWidth = 2;
    g.strokeRect(22, 22, W - 44, H - 86);
  } else if (kind === 'film') {
    g.fillStyle = '#17161c';
    g.fillRect(0, 0, W, 44);
    g.fillRect(0, H - 44, W, 44);
    g.fillStyle = '#f1ead8';
    for (let x = 14; x < W; x += 40) {
      g.fillRect(x, 12, 20, 20);
      g.fillRect(x, H - 32, 20, 20);
    }
  } else if (kind === 'gold') {
    const edge = (inset: number, width: number, tint: string) => {
      g.strokeStyle = tint;
      g.lineWidth = width;
      g.strokeRect(inset + width / 2, inset + width / 2, W - inset * 2 - width, H - inset * 2 - width);
    };
    edge(0, 8, '#6b4a1c');
    edge(8, 10, '#e2b85a');
    edge(18, 4, '#fff0b8');
    edge(22, 4, '#9a6d28');
    g.fillStyle = '#fff0b8';
    for (const [x, y] of [[4, 4], [W - 16, 4], [4, H - 16], [W - 16, H - 16]]) g.fillRect(x, y, 12, 12);
  }
}

export function openPhoto(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'photo', ctx.spot.name);
  const view = element('photo-view', shell.body);
  const canvas = element('photo-canvas', view, 'canvas') as HTMLCanvasElement;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const flash = element('photo-flash', view);
  const tools = element('photo-tools', shell.body);
  const after = element('photo-after', shell.body);
  after.hidden = true;

  const pick = { back: 0, pose: 0, face: 0, pet: true, frame: 1 };
  let shot = false;
  let closed = false;
  let turn = 0;

  const paint = async () => {
    const mine = ++turn;
    const back = BACKS[pick.back];
    const [img, hero] = await Promise.all([back.place ? picture(back.place) : null, ctx.host.portrait({ pose: POSES[pick.pose][0], face: pick.face, pet: pick.pet })]);
    if (closed || mine !== turn) return;
    g.clearRect(0, 0, W, H);
    drawBack(g, back, img);
    if (hero) {
      // 점 그림이 흐려지지 않게 정수 배로 키운다. 발은 아래에서 조금 올라온 자리다.
      const scale = 5;
      const footY = FRAMES[pick.frame][0] === 'white' ? H - 104 : H - 78;
      g.imageSmoothingEnabled = false;
      g.drawImage(hero, Math.round(W / 2 - 48 * scale), Math.round(footY - 76 * scale), hero.width * scale, hero.height * scale);
    }
    drawFrame(g, FRAMES[pick.frame][0]);
  };

  // ---- 고르는 줄 ----
  const row = (name: string) => {
    const line = element('photo-row', tools);
    element('photo-row-name', line).textContent = name;
    return element('photo-row-items', line);
  };
  const chips = <T,>(into: HTMLElement, items: readonly T[], label: (item: T, i: number) => string | HTMLElement, chosen: () => number, choose: (i: number) => void) => {
    const buttons = items.map((item, i) => {
      const b = element('photo-chip', into, 'button') as HTMLButtonElement;
      b.type = 'button';
      const face = label(item, i);
      if (typeof face === 'string') b.textContent = face;
      else b.append(face);
      b.addEventListener('click', () => {
        choose(i);
        mark();
        void paint();
      });
      return b;
    });
    const mark = () => buttons.forEach((b, i) => b.classList.toggle('chosen', i === chosen()));
    mark();
  };
  chips(row('배경'), BACKS, (back) => {
    const dot = document.createElement('span');
    dot.className = 'photo-swatch';
    if (back.tones) dot.style.background = `linear-gradient(${back.tones[0]}, ${back.tones[2]})`;
    else dot.style.backgroundImage = `url(${assetUrl(`sprites/talk-bg/${back.place}.webp`)})`;
    return dot;
  }, () => pick.back, (i) => (pick.back = i));
  chips(row('자세'), POSES, (p) => p[1], () => pick.pose, (i) => (pick.pose = i));
  chips(row('보는 쪽'), ['↙', '↘', '↖', '↗'], (arrow) => arrow, () => pick.face, (i) => (pick.face = i));
  chips(row('펫'), ['함께', '혼자'], (text) => text, () => (pick.pet ? 0 : 1), (i) => (pick.pet = i === 0));
  chips(row('틀'), FRAMES, (f) => f[1], () => pick.frame, (i) => (pick.frame = i));

  const snap = element('modal-button primary photo-snap', tools, 'button') as HTMLButtonElement;
  snap.type = 'button';
  snap.textContent = '찍기';
  snap.addEventListener('click', () => {
    if (shot) return;
    shot = true;
    void paint().then(() => {
      if (closed) return;
      const out = outlet();
      if (out) {
        // 찰칵: 짧은 두 번의 딸깍
        tone(out.ctx, out.tone, { type: 'square', note: 96, at: out.ctx.currentTime, dur: 0.012, gain: 0.25, release: 0.02, lowpass: 5000 });
        tone(out.ctx, out.tone, { type: 'square', note: 84, at: out.ctx.currentTime + 0.07, dur: 0.02, gain: 0.3, release: 0.04, lowpass: 3500 });
      }
      flash.classList.remove('on');
      void flash.offsetWidth;
      flash.classList.add('on');
      view.classList.add('taken');
      tools.hidden = true;
      after.hidden = false;
      ctx.done();
    });
  });

  const button = (text: string, fn: () => void, primary = false) => {
    const b = element(primary ? 'modal-button primary' : 'modal-button', after, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', fn);
  };
  button('다시', () => {
    shot = false;
    view.classList.remove('taken');
    tools.hidden = false;
    after.hidden = true;
  });
  button('내려받기', () => {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      const d = new Date();
      const two = (n: number) => String(n).padStart(2, '0');
      link.download = `photo-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`;
      link.href = URL.createObjectURL(blob);
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    }, 'image/png');
  }, true);

  shell.onClose(() => {
    closed = true;
  });
  void paint();
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__photo = { pick, paint, canvas };
  return shell;
}
