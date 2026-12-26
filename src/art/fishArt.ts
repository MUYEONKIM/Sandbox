import { hash2, Pixels, type Color } from './pixels';

/**
 * 직접 하는 낚시의 그림(2026-12-24): 물고기 도감 그림, 휘는 낚싯대, 찌, 물속 그림자, 본 곳과 때의 작은 그림.
 * 물고기는 생김새 표(LOOKS)의 한 줄로 그린다. 종류를 더할 때는 서버 표(fish_kinds)의 id와 같은 이름으로 한 줄을 더한다.
 * 표에 없는 id는 기본 물고기로 그린다(새 배포 전의 화면이 새 종류를 받아도 빈칸이 되지 않게).
 */
const OUTLINE = 0x1f1a24;
const DARK = 0x243240;

interface FishLook {
  /** 몸 길이(꼬리 빼고)와 몸 높이의 절반(px) */
  len: number;
  tall: number;
  shape: 'oval' | 'deep' | 'ribbon' | 'octopus';
  back: Color;
  side: Color;
  belly: Color;
  fin: Color;
  mark?: 'stripes' | 'spots' | 'bands' | 'line' | 'shine';
  markColor?: Color;
  whisker?: true;
}

const LOOKS: Record<string, FishLook> = {
  minnow: { len: 9, tall: 2, shape: 'oval', back: 0x6f9fb8, side: 0xc9dfe8, belly: 0xf3f7f8, fin: 0xe08a7a, mark: 'line', markColor: 0x4f86c4 },
  carp: { len: 12, tall: 4, shape: 'oval', back: 0x8a6a2e, side: 0xc79a45, belly: 0xedd9a0, fin: 0xb5622f, mark: 'spots', markColor: 0x9c7430, whisker: true },
  catfish: { len: 14, tall: 3, shape: 'oval', back: 0x3c4038, side: 0x5e6353, belly: 0xc9c7a8, fin: 0x34372f, whisker: true },
  mandarin_fish: { len: 12, tall: 4, shape: 'deep', back: 0x6b5a1f, side: 0xd2b84a, belly: 0xf0e6b0, fin: 0x8f7a28, mark: 'spots', markColor: 0x3d3413 },
  moon_carp: { len: 13, tall: 4, shape: 'oval', back: 0xc7b46a, side: 0xf6ecb8, belly: 0xffffff, fin: 0x9fc4e8, mark: 'shine', markColor: 0xffffff, whisker: true },
  sweetfish: { len: 13, tall: 2.6, shape: 'oval', back: 0x5f7a3c, side: 0xc4cf9a, belly: 0xf6f5e4, fin: 0xe0b04a, mark: 'line', markColor: 0xe8c84e },
  horse_mackerel: { len: 11, tall: 3, shape: 'oval', back: 0x4f7f8f, side: 0xbfd0d4, belly: 0xf2f5f5, fin: 0xd9c24a, mark: 'line', markColor: 0xe2cf5a },
  mackerel: { len: 13, tall: 3, shape: 'oval', back: 0x2f6f9a, side: 0xa9c6d6, belly: 0xf2f5f5, fin: 0x3f5f78, mark: 'stripes', markColor: 0x1d3f5c },
  hairtail: { len: 18, tall: 2, shape: 'ribbon', back: 0x9fb2c2, side: 0xdfe8ee, belly: 0xffffff, fin: 0x7f95a8, mark: 'shine', markColor: 0xffffff },
  black_porgy: { len: 12, tall: 5, shape: 'deep', back: 0x3a3f47, side: 0x7b848e, belly: 0xc9ced3, fin: 0x2c3037, mark: 'bands', markColor: 0x4a5059 },
  octopus: { len: 12, tall: 5, shape: 'octopus', back: 0x8a3428, side: 0xc65a44, belly: 0xf0b49a, fin: 0xa84434 },
  snow_trout: { len: 13, tall: 3, shape: 'oval', back: 0x8fb4cf, side: 0xe6f1f7, belly: 0xffffff, fin: 0xd98fa0, mark: 'spots', markColor: 0x6f93b3 },
};
const PLAIN: FishLook = { len: 11, tall: 3, shape: 'oval', back: 0x5a9dbd, side: 0x9fcfe2, belly: 0xdff2f8, fin: 0x5a9dbd };

export const FISH_W = 24;
export const FISH_H = 14;

/** 문어: 둥근 머리 아래로 다리가 갈라져 끝이 말린다 */
function paintOctopus({ back, side, belly, fin }: FishLook) {
  const p = new Pixels(FISH_W, FISH_H);
  // 다리 여섯: [시작 x, 끝 x, 끝 y, 끝이 말리는 쪽]
  for (const [x0, x1, y1, curl] of [[9, 3, 10, -1], [10, 6, 12, -1], [11, 10, 12, 1], [13, 13, 12, -1], [14, 17, 12, 1], [15, 20, 10, 1]]) {
    for (let i = 0; i <= 6; i++) p.rect(Math.round(x0 + ((x1 - x0) * i) / 6), Math.round(7 + ((y1 - 7) * i) / 6), 2, 1, i % 3 === 2 ? belly : i > 3 ? side : fin);
    p.set(x1 + (curl > 0 ? 2 : -1), y1 - 1, fin);
  }
  p.ellipse(12, 4.6, 5, 3.9, side);
  p.ellipse(10.8, 3.4, 2.6, 1.6, belly);
  p.rect(15, 4, 2, 3, back);
  p.rect(8, 7, 8, 1, fin);
  p.set(9, 6, OUTLINE);
  p.set(13, 6, OUTLINE);
  p.outlineOuter(OUTLINE);
  return p;
}

function paintFishPixels(look: FishLook, id: string) {
  if (look.shape === 'octopus') return paintOctopus(look);
  const p = new Pixels(FISH_W, FISH_H);
  const { len, tall, shape } = look;
  const tail = shape === 'ribbon' ? 0 : 3;
  const x0 = Math.floor((FISH_W - len - tail) / 2);
  const cy = 7;
  const seed = id.length * 7 + id.charCodeAt(0);
  const half = (t: number) => {
    if (shape === 'ribbon') return Math.max(0.6, tall * (1 - 0.8 * t) * Math.min(1, 0.5 + t * 4));
    const s = Math.sin(Math.PI * Math.pow(t, shape === 'deep' ? 0.6 : 0.72));
    return Math.max(0.6, tall * Math.pow(Math.max(0, s), 0.8));
  };
  for (let i = 0; i < len; i++) {
    const h = half((i + 0.5) / len);
    const top = Math.round(cy - h);
    const bottom = Math.round(cy + h) - 1;
    for (let y = top; y <= Math.max(top, bottom); y++) {
      const v = (y - cy + 0.5) / Math.max(1, h);
      let c = v < -0.35 ? look.back : v > 0.4 ? look.belly : look.side;
      const m = look.markColor ?? look.back;
      if (look.mark === 'stripes' && v < 0.1 && i > 2 && (i + (y & 1)) % 2 === 0) c = m;
      else if (look.mark === 'bands' && i > 2 && i % 3 === 0 && v < 0.5) c = m;
      else if (look.mark === 'line' && y === cy - 1 && i > 2) c = m;
      else if (look.mark === 'spots' && i > 2 && v > -0.5 && v < 0.4 && hash2(i + seed, y) > 0.72) c = m;
      else if (look.mark === 'shine' && i > 2 && v < 0.2 && (i + y) % 4 === 0) c = m;
      p.set(x0 + i, y, c);
    }
    // 등지느러미와 배지느러미
    const t = i / len;
    if (shape === 'ribbon' ? t > 0.12 && t < 0.9 && i % 2 === 0 : t > 0.3 && t < 0.62) p.set(x0 + i, top - 1, look.fin);
    if (shape !== 'ribbon' && t > 0.42 && t < 0.55) p.set(x0 + i, Math.max(top, bottom) + 1, look.fin);
  }
  // 꼬리지느러미(갈라진 모양)
  for (let i = 0; i < tail; i++) {
    const h = 1 + i * Math.max(1, Math.round(tall * 0.4));
    for (let y = cy - h; y < cy + h; y++) if (i < tail - 1 || Math.abs(y - cy + 0.5) > 1) p.set(x0 + len + i, y, look.fin);
  }
  p.set(x0 + 2, cy - 1, OUTLINE);
  if (look.whisker) {
    p.set(x0 - 1, cy + 1, look.fin);
    p.set(x0, cy + 2, look.fin);
  }
  p.outlineOuter(OUTLINE);
  return p;
}

const icons = new Map<string, HTMLCanvasElement>();
const shades = new Map<string, HTMLCanvasElement>();

/** 물고기 그림(머리가 왼쪽, FISH_W × FISH_H). 같은 id는 같은 캔버스를 돌려준다. */
export function fishIcon(id: string): HTMLCanvasElement {
  let canvas = icons.get(id);
  if (!canvas) {
    canvas = paintFishPixels(LOOKS[id] ?? PLAIN, id).toCanvas(true);
    icons.set(id, canvas);
  }
  return canvas;
}

/** 같은 모양의 어두운 그림자(놓친 물고기의 도감 칸) */
export function fishShade(id: string): HTMLCanvasElement {
  let canvas = shades.get(id);
  if (!canvas) {
    const source = fishIcon(id);
    canvas = document.createElement('canvas');
    canvas.width = FISH_W;
    canvas.height = FISH_H;
    const context = canvas.getContext('2d')!;
    context.drawImage(source, 0, 0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = '#3a2a24';
    context.fillRect(0, 0, FISH_W, FISH_H);
    shades.set(id, canvas);
  }
  return canvas;
}

/** 낚싯대 한 장: 손잡이(grip)를 축으로 돌리고, 끝(tip)에서 줄이 나간다. 위를 향해 그리고 앞(+x)으로 휜다. */
export interface RodArt {
  canvas: HTMLCanvasElement;
  grip: { x: number; y: number };
  tip: { x: number; y: number };
}

export const ROD_BENDS = 4;
const ROD_W = 30;
const ROD_H = 40;
const ROD_BEND_PX = [0, 4, 9, 14];

/** 휜 정도 bend(0 곧음 ~ 3 크게 휨)의 낚싯대 */
export function paintFishingRod(bend: number): RodArt {
  const p = new Pixels(ROD_W, ROD_H);
  const grip = { x: 6, y: 36 };
  const reach = ROD_BEND_PX[bend];
  const tip = { x: grip.x + reach, y: 2 + Math.round(reach * 0.45) };
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // 손잡이에서 곧게 올라가다 끝에서 앞으로 휜다(2차 곡선).
    const x = grip.x + reach * t * t;
    const y = grip.y + 2 - (grip.y + 2 - tip.y) * (t + (reach / 60) * t * (1 - t));
    const lower = t < 0.36;
    p.set(Math.round(x), Math.round(y), lower ? 0x7b4d2c : 0xc79a5a);
    if (lower) p.set(Math.round(x) + 1, Math.round(y), 0x5f3a20);
  }
  p.rect(grip.x - 1, grip.y - 8, 4, 3, 0x6f7480);
  p.set(tip.x, tip.y, 0xe2e7ec);
  p.outlineOuter(OUTLINE);
  return { canvas: p.toCanvas(true), grip, tip };
}

/** 찌: 물에 뜬 빨간 찌(기준점은 물에 닿는 자리) */
export function paintFloat() {
  const p = new Pixels(7, 10);
  p.rect(3, 0, 1, 3, 0xf2f2f2);
  p.rect(2, 3, 3, 2, 0xffffff);
  p.rect(2, 5, 3, 2, 0xe0524c);
  p.rect(3, 7, 1, 1, 0xa33530);
  p.outlineOuter(OUTLINE);
  return { canvas: p.toCanvas(true), ax: 3.5, ay: 7 };
}

/** 물속의 물고기 그림자(머리가 왼쪽). big은 드문 물고기 */
export function paintFishShadow(big: boolean) {
  const w = big ? 18 : 13;
  const p = new Pixels(w, 8);
  const len = w - 4;
  for (let i = 0; i < len; i++) {
    const h = Math.max(0.6, (big ? 3 : 2) * Math.sin(Math.PI * Math.pow((i + 0.5) / len, 0.7)));
    for (let y = Math.round(4 - h); y < Math.round(4 + h); y++) p.set(i, y, DARK);
  }
  for (let i = 0; i < 3; i++) for (let y = 4 - 1 - i; y < 4 + 1 + i; y++) p.set(len + i, y, DARK);
  return p.toCanvas(true);
}

/** 물결 고리(납작한 타원 테두리) */
export function paintRipple() {
  const p = new Pixels(24, 12);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    p.set(12 + Math.cos(a) * 11, 6 + Math.sin(a) * 5, 0xffffff);
  }
  return p.toCanvas(true);
}

/** 줄의 팽팽함 막대의 틀(안쪽은 FISH_BAR.w × FISH_BAR.h, 왼쪽 위 (1,1)) */
export const FISH_BAR = { w: 40, h: 4 };
export function paintTensionFrame() {
  const p = new Pixels(FISH_BAR.w + 2, FISH_BAR.h + 2);
  p.rect(0, 0, FISH_BAR.w + 2, FISH_BAR.h + 2, OUTLINE);
  p.rect(1, 1, FISH_BAR.w, FISH_BAR.h, 0x3a3f4a);
  // 끝까지 팽팽해지는 자리(오른쪽 끝)의 붉은 눈금
  p.rect(FISH_BAR.w - 3, 1, 4, FISH_BAR.h, 0x8f2f2c);
  return p.toCanvas(true);
}

/** 물었을 때와 힘쓸 때 뜨는 느낌표 */
export function paintBang() {
  const p = new Pixels(5, 11);
  p.rect(1, 1, 3, 5, 0xffe14d);
  p.rect(2, 6, 1, 1, 0xffe14d);
  p.rect(1, 8, 3, 2, 0xffe14d);
  p.outlineOuter(OUTLINE);
  return p.toCanvas(true);
}

/** y줄부터 아래를 지운다(수평선 아래로 진 해). */
function clear(p: Pixels, from: number) {
  for (let y = from; y < p.h; y++) for (let x = 0; x < p.w; x++) p.set(x, y, 0, 0);
}

export type SeenIcon = 'morning' | 'day' | 'dusk' | 'night' | 'snow' | 'fishing' | 'lakeside' | 'cape' | 'place';

const SEEN: Record<SeenIcon, (p: Pixels) => void> = {
  morning: (p) => {
    p.ellipse(5.5, 7, 3, 3, 0xffd76a);
    clear(p, 7);
    p.rect(1, 7, 9, 1, 0x8fb7c9);
    p.set(5, 2, 0xffd76a);
    p.set(1, 4, 0xffd76a);
    p.set(9, 4, 0xffd76a);
  },
  day: (p) => {
    p.ellipse(5.5, 5.5, 2.6, 2.6, 0xffd24a);
    for (const [x, y] of [[5, 0], [5, 10], [0, 5], [10, 5], [1, 1], [9, 1], [1, 9], [9, 9]]) p.set(x, y, 0xffb52e);
  },
  dusk: (p) => {
    p.ellipse(5.5, 7, 3, 3, 0xff8a4a);
    clear(p, 7);
    p.rect(0, 7, 11, 1, 0xb5622f);
    p.rect(2, 9, 7, 1, 0xd98a5a);
  },
  night: (p) => {
    p.ellipse(5.5, 5.5, 4, 4, 0xf3e9a8);
    p.ellipse(7.5, 4.5, 3.4, 3.4, 0, 0);
    p.set(9, 8, 0xffffff);
    p.set(8, 1, 0xffffff);
  },
  snow: (p) => {
    p.line(5, 1, 5, 9, 0xffffff);
    p.line(1, 5, 9, 5, 0xffffff);
    p.line(2, 2, 8, 8, 0xcfe8f5);
    p.line(8, 2, 2, 8, 0xcfe8f5);
  },
  // 못: 물과 찌
  fishing: (p) => {
    p.ellipse(5.5, 7, 5, 3, 0x6fb7d6);
    p.rect(5, 3, 1, 2, 0xffffff);
    p.rect(4, 5, 3, 2, 0xe0524c);
  },
  // 호수: 나무와 물
  lakeside: (p) => {
    p.rect(0, 8, 11, 2, 0x6fb7d6);
    p.line(3, 1, 1, 6, 0x3f8f4a);
    p.line(3, 1, 5, 6, 0x3f8f4a);
    p.rect(2, 4, 3, 3, 0x3f8f4a);
    p.rect(3, 7, 1, 1, 0x7b4d2c);
    p.rect(7, 6, 3, 1, 0xdff2f8);
  },
  // 곶: 등대와 물
  cape: (p) => {
    p.rect(0, 9, 11, 1, 0x4f8fb5);
    p.rect(4, 3, 3, 6, 0xf2f2f2);
    p.rect(4, 5, 3, 1, 0xe0524c);
    p.rect(4, 1, 3, 2, 0xffd76a);
    p.rect(3, 8, 5, 1, 0x8a8f98);
  },
  place: (p) => {
    p.ellipse(5.5, 6, 5, 3.5, 0x6fb7d6);
    p.rect(3, 5, 4, 1, 0xdff2f8);
  },
};

const seenIcons = new Map<string, HTMLCanvasElement>();

/** 본 곳(맵 id)과 때의 작은 그림(11×11). 모르는 맵은 물 그림 */
export function seenIcon(name: string): HTMLCanvasElement {
  let canvas = seenIcons.get(name);
  if (!canvas) {
    const p = new Pixels(11, 11);
    (SEEN[name as SeenIcon] ?? SEEN.place)(p);
    p.outlineOuter(OUTLINE);
    canvas = p.toCanvas();
    seenIcons.set(name, canvas);
  }
  return canvas;
}
