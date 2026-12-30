import './school.css';
import { element } from '../ui/dom';
import { Modal } from '../ui/modal';
import { sound } from '../sound/engine';
import { kick, tone } from './synth';

/** 학교에서 여는 작은 창 셋(2026-12-30): 칠판에 그리기, 물약 섞기, 오늘의 급식. 그림은 모두 여기서 점으로 찍고, 창이 닫히면 하는 일이 없다. */

/** 벽 칠판의 높이(roomLook.ts chalk의 30px) */
export const BOARD_H = 30;
const GREEN = '#376149';
const CHALKS = ['#f4f1e4', '#f6d86a', '#f2a9a0', '#a5d3ee'] as const;
/** 칠판 안쪽(틀 2px과 벽 여백 2px을 뺀 것) */
const inner = (w: number) => ({ w: w - 8, h: BOARD_H - 4 });

function saved(room: string): string {
  try {
    return localStorage.getItem(`school-board-${room}`) ?? '';
  } catch {
    return '';
  }
}

/** 그려 둔 것이 있는지 */
export const boardLines = (room: string) => /[1-4]/.test(saved(room));

/** 벽의 칠판에 그려 둔 것을 옮긴다. 처음 그려져 있던 줄은 덮는다 */
export function paintBoard(g: CanvasRenderingContext2D, w: number, room: string) {
  const text = saved(room);
  const size = inner(w);
  g.fillStyle = GREEN;
  g.fillRect(4, 2, size.w, size.h);
  for (let i = 0; i < text.length && i < size.w * size.h; i++) {
    const c = +text[i];
    if (!c) continue;
    g.fillStyle = CHALKS[c - 1];
    g.fillRect(4 + (i % size.w), 2 + Math.floor(i / size.w), 1, 1);
  }
  return true;
}

export function openBoard(root: HTMLElement, room: string, wide: number, changed: () => void) {
  const modal = new Modal(root, 'school-board-window', '칠판', 'paper');
  const { w, h } = inner(wide);
  const dots = Uint8Array.from({ length: w * h }, (_, i) => +(saved(room)[i] ?? 0));
  const canvas = element('school-board-canvas', modal.box, 'canvas') as HTMLCanvasElement;
  canvas.width = w;
  canvas.height = h;
  canvas.style.aspectRatio = `${w}/${h}`;
  const g = canvas.getContext('2d')!;
  let chalk = 1;
  const put = (x: number, y: number, c: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    dots[y * w + x] = c;
    g.fillStyle = c ? CHALKS[c - 1] : GREEN;
    g.fillRect(x, y, 1, 1);
  };
  for (let i = 0; i < dots.length; i++) put(i % w, Math.floor(i / w), dots[i]);
  let last: [number, number] | null = null;
  const spot = (e: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [Math.floor(((e.clientX - box.left) / box.width) * w), Math.floor(((e.clientY - box.top) / box.height) * h)];
  };
  const draw = (e: PointerEvent) => {
    const to = spot(e);
    const from = last ?? to;
    const n = Math.max(1, Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(from[0] + ((to[0] - from[0]) * i) / n);
      const y = Math.round(from[1] + ((to[1] - from[1]) * i) / n);
      if (chalk) put(x, y, chalk);
      else for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) put(x + a, y + b, 0);
    }
    last = to;
  };
  const save = () => {
    try {
      localStorage.setItem(`school-board-${room}`, dots.join(''));
    } catch {
      /* 저장 공간이 없으면 창을 닫을 때 사라진다 */
    }
    changed();
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = null;
    draw(e);
    scratch();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (last) draw(e);
  });
  for (const end of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(end, () => {
    if (last) save();
    last = null;
  });
  const row = element('school-tools', modal.box);
  const tools: HTMLElement[] = [];
  const pick = (n: number) => {
    chalk = n;
    tools.forEach((t, i) => t.classList.toggle('on', i === (n ? n - 1 : CHALKS.length)));
  };
  CHALKS.forEach((color, i) => {
    const b = element('school-chalk', row, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.style.setProperty('background', color, 'important');
    b.ariaLabel = `분필 ${i + 1}`;
    b.addEventListener('click', () => pick(i + 1));
    tools.push(b);
  });
  const rub = element('modal-button school-rub', row, 'button') as HTMLButtonElement;
  rub.type = 'button';
  rub.textContent = '지우개';
  rub.addEventListener('click', () => pick(0));
  tools.push(rub);
  const all = element('modal-button school-rub', row, 'button') as HTMLButtonElement;
  all.type = 'button';
  all.textContent = '모두 지우기';
  all.addEventListener('click', () => {
    for (let i = 0; i < dots.length; i++) put(i % w, Math.floor(i / w), 0);
    save();
    scratch();
  });
  pick(1);
  return modal;
}

function scratch() {
  const out = sound.synth();
  if (out) for (let i = 0; i < 3; i++) tone(out.ctx, out.tone, { type: 'sawtooth', note: 98 + i * 3, at: out.ctx.currentTime + i * 0.03, dur: 0.02, gain: 0.018, release: 0.03 });
}

// ───────── 물약 ─────────
type Rgb = readonly [number, number, number];
const VIALS: readonly (readonly [string, Rgb])[] = [
  ['빨강', [214, 74, 66]], ['노랑', [240, 198, 72]], ['파랑', [70, 130, 214]], ['초록', [92, 176, 98]], ['보라', [150, 96, 200]], ['하양', [236, 238, 240]],
];
const EFFECTS = ['foam', 'smoke', 'spark', 'rings', 'ice', 'glow', 'burst'] as const;
type Effect = (typeof EFFECTS)[number];

/** 짝마다의 빛깔: 빨강부터 차례로, 같은 병 둘도 한 짝이다 */
const MIXED = ['d63a3a', 'f08a32', '9a4ad0', 'a8643a', 'd8409a', 'f59ab0', 'f7d23c', '46b85a', 'b4d83c', 'e0a060', 'fbeea0', '3a6ee0', '2fb4a8', '5a52d8', '8fd0f5', '3f9a4a', '4a86a0', 'a8e6b0', '7a3ac0', 'cba6ee', 'eef4fc'] as const;

/** 두 병의 차례와 상관없이 짝마다 정해진 빛깔과 일어나는 일 */
export function mixOf(a: number, b: number): { color: Rgb; effect: Effect } {
  const [i, j] = a < b ? [a, b] : [b, a];
  const n = (i * (13 - i)) / 2 + (j - i);
  return { color: MIXED[n].match(/../g)!.map((c) => parseInt(c, 16)) as unknown as Rgb, effect: EFFECTS[(n * 3 + i) % EFFECTS.length] };
}

const css = ([r, g, b]: Rgb, k = 1) => `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(g * k))},${Math.min(255, Math.round(b * k))})`;
const FRAME_MS = 50;

export function openPotions(root: HTMLElement, done: () => void) {
  const modal = new Modal(root, 'school-potion-window', '물약 섞기');
  const canvas = element('school-potion-canvas', modal.box, 'canvas') as HTMLCanvasElement;
  const [W, H] = [150, 104];
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const row = element('school-tools', modal.box);
  let picked: number[] = [];
  /** 물의 높이(0~34)와 붓는 병, 섞인 뒤 지난 장 수 */
  let level = 0;
  let pour: { vial: number; t: number } | null = null;
  let mixed: { color: Rgb; effect: Effect; t: number } | null = null;
  let timer = 0;
  const [cx, floor] = [75, 88];
  const color = (): Rgb => mixed?.color ?? (picked.length ? VIALS[picked[0]][1] : [220, 230, 235]);

  const paint = () => {
    g.fillStyle = '#2f3a4a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#394658';
    for (let x = 0; x < W; x += 15) g.fillRect(x, 0, 1, 84);
    for (let y = 9; y < 84; y += 15) g.fillRect(0, y, W, 1);
    g.fillStyle = '#6f4a34';
    g.fillRect(0, 88, W, 16);
    g.fillStyle = '#8a5f42';
    g.fillRect(0, 88, W, 3);
    const t = mixed?.t ?? 0;
    const c = color();
    if (mixed?.effect === 'glow') {
      for (let r = 46; r > 14; r -= 6) {
        g.globalAlpha = 0.09 + 0.05 * Math.sin(t / 4);
        g.fillStyle = css(c, 1.25);
        g.beginPath();
        g.arc(cx, 66, r, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    // 물
    for (let y = 0; y < level; y++) {
      const half = y < 2 ? 20 + y : 22;
      g.fillStyle = css(c, y > level - 3 ? 1.2 : 0.85 + y / 130);
      g.fillRect(cx - half + 1, floor - 3 - y, half * 2 - 2, 1);
    }
    if (level > 2) {
      g.fillStyle = css(c, 1.4);
      g.fillRect(cx - 21, floor - 2 - level, 42, 1);
    }
    if (mixed) {
      g.fillStyle = css(c, 1.45);
      for (let i = 0; i < 9; i++) g.fillRect(cx - 17 + ((i * 11) % 35), floor - 5 - ((t * (1 + (i % 3)) + i * 7) % Math.max(4, level - 4)), i % 3 ? 1 : 2, i % 3 ? 1 : 2);
      react(mixed.effect, t, c);
    }
    // 비커
    g.fillStyle = 'rgba(226,240,246,.85)';
    g.fillRect(cx - 23, 44, 1, 42);
    g.fillRect(cx + 22, 44, 1, 42);
    g.fillRect(cx - 22, 86, 44, 2);
    g.fillRect(cx - 26, 42, 5, 2);
    g.fillRect(cx + 21, 42, 5, 2);
    g.fillStyle = 'rgba(170,205,222,.45)';
    g.fillRect(cx - 24, 44, 1, 43);
    g.fillRect(cx + 23, 44, 1, 43);
    g.fillRect(cx - 20, 42, 40, 1);
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.fillRect(cx - 19, 50, 2, 26);
    for (let y = 56; y < 84; y += 7) g.fillRect(cx + 14, y, 6, 1);
    if (pour) {
      const v = VIALS[pour.vial][1];
      const x = cx + (picked.length > 1 ? 14 : -14);
      const dir = picked.length > 1 ? 1 : -1;
      g.fillStyle = css(v);
      if (pour.t > 4) g.fillRect(x - dir * 8, 30, 3, Math.min(56, (pour.t - 4) * 8) - Math.max(0, level - 4));
      g.fillStyle = 'rgba(226,240,246,.9)';
      g.fillRect(x - dir * 6 - 3, 22, 6, 6);
      g.fillRect(x + dir * 4 - 9, 12, 18, 14);
      g.fillStyle = css(v);
      g.fillRect(x + dir * 4 - 7, 16, 14, 8);
    }
  };

  const react = (effect: Effect, t: number, c: Rgb) => {
    const top = floor - 3 - level;
    if (effect === 'foam') {
      const n = Math.min(70, t * 2);
      for (let i = 0; i < n; i++) {
        const out = i > 34 ? (i - 34) * 1.1 : 0;
        const x = cx + Math.sin(i * 2.4) * (12 + Math.min(14, out));
        const y = i < 34 ? top + 2 - (i % 16) * 1.2 : 46 + ((i * 7 + t) % 40);
        g.fillStyle = i % 4 ? css(c, 1.35) : '#ffffff';
        g.beginPath();
        g.arc(x + (i > 34 ? Math.sign(Math.sin(i * 2.4)) * 10 : 0), y, 2.4 + (i % 3), 0, 7);
        g.fill();
      }
    } else if (effect === 'smoke') {
      for (let i = 0; i < 16; i++) {
        const up = (t * 1.3 + i * 6) % 78;
        g.globalAlpha = Math.max(0, 0.75 - up / 100);
        g.fillStyle = css(c, 1.1 + (i % 3) * 0.14);
        g.beginPath();
        g.arc(cx + Math.sin(up / 11 + i) * (4 + up / 5), top - up, 3 + up / 9, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    } else if (effect === 'spark') {
      for (let i = 0; i < 26; i++) {
        const k = (t + i * 5) % 34;
        const a = i * 2.4;
        g.fillStyle = i % 3 ? '#fff3b8' : css(c, 1.5);
        const [x, y] = [cx + Math.cos(a) * k * 1.7, top - 6 - Math.abs(Math.sin(a)) * k * 1.9 + (k * k) / 40];
        g.fillRect(x - 1, y, 3, 1);
        g.fillRect(x, y - 1, 1, 3);
      }
    } else if (effect === 'rings') {
      for (let i = 0; i < 5; i++) {
        const up = (t * 1.2 + i * 15) % 74;
        g.globalAlpha = Math.max(0, 0.95 - up / 80);
        g.strokeStyle = css(c, 1.35);
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(cx, top - up, 6 + up / 3, 2 + up / 9, 0, 0, 7);
        g.stroke();
      }
      g.globalAlpha = 1;
    } else if (effect === 'ice') {
      const n = Math.min(24, Math.floor(t / 2));
      g.fillStyle = '#e8f7ff';
      for (let i = 0; i < n; i++) {
        const x = cx - 24 + i * 2.1;
        const tall = 5 + ((i * 7) % 13);
        for (let k = 0; k < tall; k++) g.fillRect(Math.round(x + (i % 2 ? k * 0.3 : -k * 0.3)), 46 - k, k < tall / 2 ? 2 : 1, 1);
        g.fillRect(cx - 24 - (i % 5), 50 + ((i * 9) % 36), 2, 2);
        g.fillRect(cx + 23 + (i % 5), 50 + ((i * 5) % 36), 2, 2);
      }
    } else if (effect === 'burst') {
      const k = Math.min(1, t / 9);
      if (t < 12) {
        g.fillStyle = css(c, 1.5);
        g.beginPath();
        g.arc(cx, top - 6, 44 * k, 0, 7);
        g.fill();
      } else for (let i = 0; i < 40; i++) {
        const f = Math.min(1, (t - 12) / 50);
        g.fillStyle = [css(c, 1.4), '#fff3b8', css(c, 0.8)][i % 3];
        g.fillRect(cx + Math.cos(i * 1.7) * (30 + (i % 7) * 7), 16 + ((i * 13) % 40) + f * 40, 2, 2);
      }
    }
  };

  const buttons = VIALS.map(([name, rgb], i) => {
    const b = element('school-vial', row, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.ariaLabel = name;
    b.style.setProperty('--vial', css(rgb));
    element('', b, 'i');
    element('', b, 'span').textContent = name;
    b.addEventListener('click', () => {
      if (pour) return;
      if (picked.length > 1) {
        picked = [];
        level = 0;
        mixed = null;
      }
      picked.push(i);
      pour = { vial: i, t: 0 };
      glug();
      buttons.forEach((q, k) => q.classList.toggle('on', picked.includes(k)));
    });
    return b;
  });

  const step = () => {
    if (pour) {
      pour.t++;
      if (pour.t > 5 && level < picked.length * 17) level++;
      if (pour.t > 24) {
        pour = null;
        if (picked.length > 1) {
          mixed = { ...mixOf(picked[0], picked[1]), t: 0 };
          pop(mixed.effect);
          done();
        }
      }
    } else if (mixed) mixed.t++;
    paint();
  };
  paint();
  timer = window.setInterval(step, FRAME_MS);
  modal.whenClosed(() => window.clearInterval(timer));
  return modal;
}

function glug() {
  const out = sound.synth();
  if (out) for (let i = 0; i < 7; i++) tone(out.ctx, out.tone, { type: 'sine', note: 60 + ((i * 5) % 9), at: out.ctx.currentTime + 0.25 + i * 0.11, dur: 0.05, gain: 0.12, release: 0.05 });
}

function pop(effect: Effect) {
  const out = sound.synth();
  if (!out) return;
  const { ctx } = out;
  const now = ctx.currentTime;
  if (effect === 'burst') kick(ctx, out.tone, now, 0.9);
  const run: Readonly<Record<Effect, readonly number[]>> = { foam: [50, 53, 57, 60, 64, 67], smoke: [55, 52, 48, 45], spark: [84, 91, 88, 96, 93, 100], rings: [64, 71, 76, 83], ice: [96, 95, 91, 88, 84], glow: [60, 67, 72, 79], burst: [40, 72, 79, 84] };
  run[effect].forEach((note, i) => tone(ctx, out.tone, { type: effect === 'foam' || effect === 'smoke' ? 'sine' : 'triangle', note, at: now + i * 0.09, dur: 0.12, gain: 0.11, release: 0.16 }));
}

// ───────── 급식 ─────────
type Dish = readonly [name: string, look: 'rice' | 'soup' | 'heap' | 'slabs' | 'balls' | 'cup', base: string, bit: string];
/** 요일마다의 급식(월요일부터). 밥, 국, 반찬 둘, 후식. 모두 제가 정한 것 */
const LUNCHES: readonly (readonly [food: string, ...Dish[]])[] = [
  ['st_bibim', ['보리밥', 'rice', '#e9dcc0', '#c9a878'], ['미역국', 'soup', '#6f8a56', '#3f5f3a'], ['불고기', 'heap', '#8a5236', '#d9b27a'], ['깍두기', 'balls', '#e06a4a', '#f3e2d2'], ['사과', 'slabs', '#f2e6b8', '#d9483c']],
  ['st_mandu', ['쌀밥', 'rice', '#f8f5ec', '#e2dccb'], ['된장국', 'soup', '#b98a4e', '#f0e6d0'], ['군만두', 'slabs', '#e5b56a', '#b97a38'], ['콩나물무침', 'heap', '#f0e0a4', '#d9553f'], ['요구르트', 'cup', '#f6d9a8', '#e0786a']],
  ['st_bibim', ['비빔밥', 'rice', '#f0c86a', '#d9553f'], ['달걀국', 'soup', '#f2dc8c', '#fff6d6'], ['두부부침', 'slabs', '#f6e8c4', '#d9a24e'], ['시금치나물', 'heap', '#4f8a4a', '#83b86a'], ['귤', 'balls', '#f29a3a', '#f8c46a']],
  ['st_kalguksu', ['주먹밥', 'balls', '#f8f5ec', '#3a4038'], ['칼국수', 'soup', '#f2e4c0', '#8fb06a'], ['호박전', 'slabs', '#f0c04e', '#8fb04e'], ['배추김치', 'heap', '#d9553f', '#f2d9a8'], ['포도', 'balls', '#7a4a9a', '#a87ac8']],
  ['st_tteokbokki', ['카레밥', 'rice', '#d9983a', '#8a5a2a'], ['맑은국', 'soup', '#e8e2c4', '#8fb06a'], ['떡볶이', 'heap', '#d9482e', '#f2a27a'], ['어묵볶음', 'slabs', '#d9a86a', '#6f9a5a'], ['아이스크림', 'cup', '#f8e6ee', '#f2a9b8']],
  ['st_hotdog', ['볶음밥', 'rice', '#e8b86a', '#6fa05a'], ['토마토국', 'soup', '#d9603a', '#f2c86a'], ['소시지', 'balls', '#c85a42', '#e08a68'], ['옥수수', 'heap', '#f6cf4e', '#e0a83a'], ['딸기', 'balls', '#e04a4a', '#f8d9a8']],
  ['st_janchi', ['유부초밥', 'balls', '#d99a4a', '#f8f0dc'], ['잔치국수', 'soup', '#f4ead0', '#e0a04a'], ['달걀말이', 'slabs', '#f8d45a', '#8fb06a'], ['오이무침', 'heap', '#7aa85a', '#d9553f'], ['식혜', 'cup', '#e8d6b0', '#fff6e0']],
];
/** 식판의 다섯 자리: 왼쪽 위와 크기 */
const TRAY = [[6, 40, 46, 30], [58, 40, 44, 30], [6, 6, 34, 28], [44, 6, 34, 28], [82, 6, 36, 28]] as const;

export function openLunch(root: HTMLElement, now: number, eat: (food: string) => void) {
  const day = (new Date(now + 9 * 3_600_000).getUTCDay() + 6) % 7;
  const [food, ...dishes] = LUNCHES[day];
  const modal = new Modal(root, 'school-lunch-window', `${'월화수목금토일'[day]}요일 급식`);
  const canvas = element('school-lunch-canvas', modal.box, 'canvas') as HTMLCanvasElement;
  canvas.width = 124;
  canvas.height = 76;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#8d99a6';
  g.fillRect(0, 0, 124, 76);
  g.fillStyle = '#c3ccd4';
  g.fillRect(1, 1, 122, 73);
  dishes.forEach(([, look, base, bit], n) => {
    const [x, y, w, h] = TRAY[n];
    g.fillStyle = '#98a4b0';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#dbe2e8';
    g.fillRect(x + 1, y + 2, w - 2, h - 3);
    const [cx, cy] = [x + w / 2, y + h / 2 + 1];
    const oval = (ox: number, oy: number, rx: number, ry: number, c: string) => {
      g.fillStyle = c;
      for (let j = -ry; j <= ry; j++) {
        const half = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2));
        g.fillRect(Math.round(ox - half), Math.round(oy + j), half * 2 + 1, 1);
      }
    };
    const bits = (count: number, rx: number, ry: number, c: string, s = 2) => {
      g.fillStyle = c;
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996;
        const r = Math.sqrt((i + 0.5) / count);
        g.fillRect(Math.round(cx + Math.cos(a) * r * rx), Math.round(cy + Math.sin(a) * r * ry), s, i % 2 ? 1 : 2);
      }
    };
    if (look === 'soup') {
      oval(cx, cy + 1, w / 2 - 4, h / 2 - 3, '#7f8b97');
      oval(cx, cy, w / 2 - 4, h / 2 - 4, '#eef2f4');
      oval(cx, cy, w / 2 - 7, h / 2 - 6, base);
      bits(16, w / 2 - 10, h / 2 - 8, bit);
    } else if (look === 'rice' || look === 'heap') {
      oval(cx, cy + 2, w / 2 - 6, h / 2 - 5, 'rgba(70,50,40,.35)');
      oval(cx, cy, w / 2 - 6, h / 2 - 5, base);
      oval(cx - 2, cy - 3, w / 2 - 11, h / 2 - 9, base);
      bits(look === 'rice' ? 30 : 38, w / 2 - 8, h / 2 - 7, bit, look === 'rice' ? 1 : 3);
      g.globalAlpha = 0.35;
      oval(cx - 4, cy - 4, w / 5, 2, '#ffffff');
      g.globalAlpha = 1;
    } else if (look === 'slabs') {
      for (let i = 0; i < 4; i++) {
        const sx = x + 5 + i * ((w - 14) / 4) + (i % 2);
        g.fillStyle = 'rgba(70,50,40,.35)';
        g.fillRect(sx, y + 9 + (i % 2) * 3, 9, h - 16);
        g.fillStyle = bit;
        g.fillRect(sx, y + 7 + (i % 2) * 3, 9, h - 16);
        g.fillStyle = base;
        g.fillRect(sx + 1, y + 8 + (i % 2) * 3, 7, h - 19);
      }
    } else if (look === 'balls') {
      for (let i = 0; i < 6; i++) {
        const [bx, by] = [cx - 9 + (i % 3) * 9, cy - 4 + Math.floor(i / 3) * 8];
        oval(bx, by + 1, 4, 4, 'rgba(70,50,40,.4)');
        oval(bx, by, 4, 4, base);
        g.fillStyle = bit;
        g.fillRect(bx - 2, by - 2, 2, 2);
      }
    } else {
      oval(cx, cy + 6, 9, 4, '#7f8b97');
      g.fillStyle = '#f4f6f8';
      g.fillRect(cx - 8, cy - 5, 17, 11);
      oval(cx, cy + 6, 8, 3, '#f4f6f8');
      oval(cx, cy - 5, 8, 4, base);
      oval(cx - 1, cy - 7, 4, 2, bit);
    }
  });
  const list = element('school-lunch-list', modal.box);
  for (const [name] of dishes) element('', list, 'span').textContent = name;
  modal.button('먹기', () => eat(food), true).classList.add('school-eat');
  return modal;
}
