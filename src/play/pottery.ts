import { element } from '../ui/dom';
import type { PlayContext, PlayWindow } from '../game/plays';
import { playShell, playView } from './shell';
import { outlet, tone } from './synth';

/**
 * 그릇 빚기(2026-12-25): 도는 물레 위의 흙을 누른 채 위아래로 움직여 모양을 잡고, 유약 빛깔을 골라 구운 그릇 하나를 얻는다.
 * - 흙은 아래에서 위로 쌓인 얇은 켜들의 반지름이다. 누른 자리의 켜가 손가락 자리까지 들어가거나 나오고 이웃 켜가 따라온다.
 *   맨 위보다 위를 가장자리에서 누르면 흙이 올라가 키가 커지고, 맨 위 한가운데를 누르면 내려앉는다.
 * - 마우스와 손가락은 누른 자리가 곧 손이다. 자판은 WASD(화살표)로 손을 옮기고 Space(Enter)로 누른다.
 * - 구운 그릇은 PNG로 내려받을 수 있고 마지막 셋은 이 기기에 남는다(localStorage). 서버로 보내는 것은 없다.
 * 그리는 고리는 창이 열려 있고 흙을 빚는 동안에만 돈다.
 */
const W = 160;
const H = 180;
const CX = 80;
/** 물레 윗면의 높이(그릇 밑) */
const BASE = 150;
/** 켜 하나의 높이(px)와 켜 수의 끝 */
export const SL = 3;
const MIN_N = 8;
const MAX_N = 34;
const MIN_R = 7;
const MAX_R = 50;
const KEEP = 'pottery-last';

export interface Glaze {
  id: string;
  name: string;
  /** 어두운 쪽부터 밝은 쪽까지 다섯 빛깔과 반짝임 */
  tones: readonly [string, string, string, string, string];
  shine: string;
  /** 속(그릇 안쪽) */
  inside: string;
  speck?: string;
}

export const GLAZES: readonly Glaze[] = [
  { id: 'celadon', name: '청자', tones: ['#4f7d6c', '#6a9c88', '#8cbba4', '#a9d2bd', '#c6e4d3'], shine: '#f0fbf4', inside: '#3f6658' },
  { id: 'white', name: '백자', tones: ['#a9aeb5', '#c9cdd2', '#e3e6e8', '#f1f2f1', '#fbfbf8'], shine: '#ffffff', inside: '#8d939b' },
  { id: 'cobalt', name: '쪽빛', tones: ['#1f3a73', '#2c4f96', '#3f69b6', '#5b86cc', '#84a8df'], shine: '#dbe8fb', inside: '#182c58' },
  { id: 'iron', name: '흑유', tones: ['#2a1a12', '#44291a', '#5f3a22', '#7b4e2c', '#96673c'], shine: '#e0b27a', inside: '#1c110c', speck: '#b5803f' },
];

const WET: Glaze = { id: 'wet', name: '', tones: ['#6d6259', '#857a70', '#9c9187', '#b0a69c', '#c2b9af'], shine: '#e6e0d8', inside: '#51483f' };
const FOOT = ['#8a6a50', '#a3815f', '#b89670', '#c8a780', '#d4b58f'] as const;
const LINE = '#2a211b';

export interface Pot {
  /** 켜마다의 반지름(아래부터) */
  r: number[];
  glaze: string;
}

export function startShape(): number[] {
  // 처음 흙덩이: 아래가 통통한 낮은 덩이
  const r: number[] = [];
  for (let i = 0; i < 14; i++) r.push(Math.round((30 - i * 0.9 - (i > 10 ? (i - 10) * 2.2 : 0)) * 10) / 10);
  return r;
}

function hashAt(x: number, y: number) {
  let n = (x * 374761393 + y * 668265263) >>> 0;
  n = ((n ^ (n >>> 13)) * 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) & 0xffff) / 65536;
}

/**
 * 그릇 하나를 그린다. (cx, base)는 밑 가운데, k는 배율(정수). spin은 젖은 흙의 도는 무늬(0~1), 구운 그릇은 -1.
 * 빛은 왼쪽 위에서 온다.
 */
export function drawPot(g: CanvasRenderingContext2D, r: readonly number[], glaze: Glaze, cx: number, base: number, k = 1, spin = -1, foot = false) {
  const n = r.length;
  const px = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k));
  };
  const X = cx / k;
  const B = base / k;
  for (let i = 0; i < n; i++) {
    const half = Math.max(2, Math.round(r[i]));
    const y = B - (i + 1) * SL;
    const tones = foot && i < 2 ? FOOT : glaze.tones;
    for (let x = -half; x < half; x++) {
      // 둥근 몸의 밝기: 왼쪽 1/3이 가장 밝고 오른쪽 끝이 가장 어둡다
      const t = (x + 0.5) / half;
      let tone = t < -0.86 ? 1 : t < -0.62 ? 3 : t < -0.22 ? 4 : t < 0.2 ? 3 : t < 0.58 ? 2 : t < 0.84 ? 1 : 0;
      // 위로 갈수록 좁아지는 자리는 한 단 어둡게(아래를 보는 면)
      if (i + 1 < n && r[i + 1] - r[i] > 1.4 && tone > 0) tone -= 1;
      let c = tones[tone];
      if (spin >= 0) {
        // 젖은 흙: 손자국 줄이 돌며 지나간다
        const wave = (i * 0.37 + spin * 6 + Math.sin((t + spin * 2) * Math.PI) * 0.5) % 1;
        if (wave < 0.12 && tone > 0) c = tones[tone - 1];
      } else if (glaze.speck && !(foot && i < 2) && hashAt(x + 97, i * 3) > 0.93) c = glaze.speck;
      px(X + x, y, 1, SL, c);
    }
    // 반짝임
    if (!(foot && i < 2) && i > 1 && i < n - 1) px(X - Math.round(half * 0.46), y, 1, SL, glaze.shine);
    // 옆 테두리
    px(X - half - 1, y, 1, SL, LINE);
    px(X + half, y, 1, SL, LINE);
    // 켜 사이의 턱(반지름이 달라지는 자리)을 테두리로 잇는다
    if (i > 0) {
      const below = Math.max(2, Math.round(r[i - 1]));
      const a = Math.min(half, below);
      const b = Math.max(half, below);
      if (b > a) {
        px(X - b - 1, y + SL - 1, b - a + 1, 1, LINE);
        px(X + a, y + SL - 1, b - a + 1, 1, LINE);
      }
    }
  }
  // 밑 테두리
  const r0 = Math.max(2, Math.round(r[0]));
  px(X - r0, B, r0 * 2, 1, LINE);
  // 아가리: 납작한 타원과 어두운 속
  const top = Math.max(2, Math.round(r[n - 1]));
  const ty = B - n * SL;
  const lip = Math.max(1, Math.min(4, Math.round(top / 5)));
  for (let j = -lip; j <= lip; j++) {
    const w = Math.round(top * Math.sqrt(1 - (j * j) / ((lip + 0.6) * (lip + 0.6))));
    if (w < 1) continue;
    px(X - w - 1, ty + j, 1, 1, LINE);
    px(X + w, ty + j, 1, 1, LINE);
    px(X - w, ty + j, w * 2, 1, j === -lip || j === lip ? LINE : j < 0 ? glaze.inside : glaze.tones[3]);
    if (j < 0 && j > -lip && w > 3) px(X - w + 2, ty + j, Math.max(1, w - 3), 1, glaze.inside);
  }
  if (lip > 1) px(X - Math.round(top * 0.5), ty + lip - 1, Math.max(1, Math.round(top * 0.3)), 1, glaze.shine);
}

function load(): Pot[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEEP) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((p): p is Pot => !!p && Array.isArray((p as Pot).r) && typeof (p as Pot).glaze === 'string')
      .map((p) => ({ glaze: p.glaze, r: p.r.slice(0, MAX_N).map((v) => Math.max(MIN_R, Math.min(MAX_R, Number(v) || MIN_R))) }))
      .filter((p) => p.r.length >= MIN_N)
      .slice(0, 3);
  } catch {
    return [];
  }
}

function keep(pots: Pot[]) {
  try {
    localStorage.setItem(KEEP, JSON.stringify(pots.slice(0, 3)));
  } catch {
    // 저장할 수 없는 기기(사생활 보호 모드)에서는 남기지 않는다
  }
}

const glazeOf = (id: string) => GLAZES.find((g) => g.id === id) ?? GLAZES[0];

export interface WheelDesk {
  tools: HTMLElement;
  canvas: HTMLCanvasElement;
  point?: (e: PointerEvent) => { d: number; h: number };
  step(dt: number): void;
  choose(i: number): void;
  hand: { d: number; h: number; down: boolean; shown: boolean };
  readonly phase: 'shape' | 'glaze' | 'done';
  readonly r: number[];
  readonly glaze: number;
  readonly pots: Pot[];
}

export function open(ctx: PlayContext): PlayWindow {
  const shell = playShell(ctx, 'pottery', ctx.spot.name);
  const view = element('pottery-view', shell.body);
  const canvas = element('pottery-canvas', view, 'canvas') as HTMLCanvasElement;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const flash = element('pottery-flash', view);
  const tools = element('pottery-tools', shell.body);
  const shelf = element('pottery-shelf', shell.body);

  let phase: 'shape' | 'glaze' | 'done' = 'shape';
  let r = startShape();
  let glaze = 0;
  let touched = 0;
  let closed = false;
  let flat = false;
  let spin = 0;
  let raf = 0;
  let last = 0;
  /** 손: 가운데에서의 거리(px)와 높이(px, 밑에서 위로), 누르고 있는지 */
  const hand = { d: 34, h: 20, down: false, shown: false };
  const held = new Set<string>();
  let pots = load();

  // ---- 소리: 누르는 동안의 낮은 울림 ----
  let hum: { osc: OscillatorNode; gain: GainNode } | null = null;
  const humOn = (on: boolean) => {
    const out = outlet();
    if (!out) return;
    if (on && !hum) {
      const osc = out.ctx.createOscillator();
      const gain = out.ctx.createGain();
      const low = out.ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 420;
      osc.type = 'triangle';
      osc.frequency.value = 82;
      gain.gain.value = 0;
      osc.connect(low).connect(gain).connect(out.tone);
      osc.start();
      hum = { osc, gain };
    }
    if (hum) hum.gain.gain.setTargetAtTime(on ? 0.11 : 0, out.ctx.currentTime, 0.06);
  };
  const humStop = () => {
    if (!hum) return;
    const h = hum;
    hum = null;
    try {
      h.gain.gain.setTargetAtTime(0, h.osc.context.currentTime, 0.03);
      h.osc.stop(h.osc.context.currentTime + 0.2);
    } catch {
      // 이미 멈춘 소리
    }
  };

  // ---- 빚기 ----
  const shape = (dt: number) => {
    const n = r.length;
    const i = Math.floor(hand.h / SL);
    const top = r[n - 1];
    const d = Math.max(MIN_R, Math.min(MAX_R, hand.d));
    if (i >= n - 1 && hand.d < top * 0.5) {
      // 맨 위 한가운데: 내려앉는다(위 켜가 사라지고 그 아래가 조금 벌어진다)
      grow -= dt * 7;
      if (grow <= -1 && n > MIN_N) {
        grow += 1;
        r.pop();
        const m = r.length;
        for (let j = Math.max(0, m - 4); j < m; j++) r[j] = Math.min(MAX_R, r[j] + 0.5);
      }
      if (n <= MIN_N) grow = 0;
    } else if (i >= n && hand.d < MAX_R + 14) {
      // 맨 위보다 위, 가장자리: 흙이 따라 올라온다
      grow += dt * 7;
      if (grow >= 1 && n < MAX_N) {
        grow -= 1;
        r.push(Math.max(MIN_R, top + (d - top) * 0.25));
        // 올라간 만큼 몸이 조금 가늘어진다
        for (let j = 2; j < r.length - 1; j++) r[j] = Math.max(MIN_R, r[j] - 0.12);
      }
      if (n >= MAX_N) grow = 0;
    } else if (i >= 0 && i < n) {
      for (let j = 0; j < n; j++) {
        const w = Math.exp(-((j - i) * (j - i)) / 7);
        if (w < 0.02) continue;
        r[j] += (d - r[j]) * Math.min(1, w * dt * 7);
      }
    } else return;
    // 굽(밑 두 켜)은 서 있을 만큼 남긴다. 이웃 켜와 너무 벌어지지 않게 한 번 고른다.
    r[0] = Math.max(10, r[0]);
    r[1] = Math.max(9, r[1]);
    for (let j = 1; j < r.length; j++) {
      const gap = r[j] - r[j - 1];
      if (gap > 5) r[j] = r[j - 1] + 5;
      else if (gap < -5) r[j] = r[j - 1] - 5;
      r[j] = Math.max(MIN_R, Math.min(MAX_R, r[j]));
    }
    touched += dt;
  };
  let grow = 0;

  // ---- 그리기 ----
  const paint = () => {
    // 뒤: 공방 벽과 선반 그림자
    g.fillStyle = phase === 'done' ? '#efe6d4' : '#e4dccb';
    g.fillRect(0, 0, W, H);
    g.fillStyle = phase === 'done' ? '#e4d8c0' : '#d6ccb8';
    for (let y = 12; y < BASE; y += 24) g.fillRect(0, y, W, 1);
    if (phase === 'done') {
      // 나무 진열대
      g.fillStyle = '#8a6238';
      g.fillRect(0, BASE, W, H - BASE);
      g.fillStyle = '#a57a48';
      g.fillRect(0, BASE, W, 3);
      g.fillStyle = '#6e4a2c';
      for (let x = 20; x < W; x += 46) g.fillRect(x, BASE + 3, 1, H - BASE - 3);
      g.fillStyle = 'rgb(0 0 0 / 22%)';
      g.fillRect(CX - Math.round(r[0]) - 3, BASE, Math.round(r[0]) * 2 + 8, 2);
    } else {
      // 작업대와 물레
      g.fillStyle = '#7a5a3c';
      g.fillRect(0, BASE + 12, W, H - BASE - 12);
      g.fillStyle = '#94704c';
      g.fillRect(0, BASE + 12, W, 2);
      const wheel = 56;
      for (let j = -5; j <= 5; j++) {
        const w = Math.round(wheel * Math.sqrt(1 - (j * j) / 30.25));
        g.fillStyle = j === -5 || j === 5 ? LINE : '#8d8f93';
        g.fillRect(CX - w, BASE + 3 + j, w * 2, 1);
        g.fillStyle = LINE;
        g.fillRect(CX - w - 1, BASE + 3 + j, 1, 1);
        g.fillRect(CX + w, BASE + 3 + j, 1, 1);
      }
      g.fillStyle = '#6f7175';
      g.fillRect(CX - wheel, BASE + 4, wheel * 2, 5);
      g.fillStyle = LINE;
      g.fillRect(CX - wheel, BASE + 9, wheel * 2, 1);
      // 도는 물레의 무늬: 윗면을 따라 도는 점 넷
      if (phase === 'shape') {
        g.fillStyle = '#b9bbbf';
        for (let m = 0; m < 4; m++) {
          const a = (spin + m / 4) * Math.PI * 2;
          const y = Math.sin(a) * 3.4;
          if (y < 0.4) continue;
          g.fillRect(Math.round(CX + Math.cos(a) * 50), Math.round(BASE + 3 + y), 2, 1);
        }
      }
      g.fillStyle = '#5a4630';
      g.fillRect(CX - 8, BASE + 10, 16, H - BASE - 10);
    }
    drawPot(g, r, phase === 'shape' ? WET : GLAZES[glaze], CX, BASE, 1, phase === 'shape' ? spin : -1, phase !== 'shape');
    if (phase === 'shape' && hand.shown) {
      // 손: 흙 옆의 작은 손가락. 누르면 흙에 닿는다.
      const y = Math.round(BASE - hand.h);
      const edge = hand.h / SL < r.length && hand.h >= 0 ? r[Math.max(0, Math.min(r.length - 1, Math.floor(hand.h / SL)))] : hand.d;
      const x = Math.round(CX + (hand.down ? Math.max(hand.d, Math.min(edge, hand.d + 2)) : Math.max(hand.d, edge + 4)));
      g.fillStyle = LINE;
      g.fillRect(x, y - 3, 13, 7);
      g.fillStyle = hand.down ? '#e9b48f' : '#f3c9a8';
      g.fillRect(x + 1, y - 2, 11, 5);
      g.fillStyle = '#fbe3cf';
      g.fillRect(x + 1, y - 2, 3, 2);
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (closed || phase !== 'shape') return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    stepHand(dt);
    paint();
    raf = requestAnimationFrame(frame);
  };
  const stepHand = (dt: number) => {
    spin = (spin + dt * 1.4) % 1;
    // 자판으로 손 옮기기
    const step = dt * 70;
    if (held.has('KeyW') || held.has('ArrowUp')) hand.h = Math.min(MAX_N * SL + 6, hand.h + step);
    if (held.has('KeyS') || held.has('ArrowDown')) hand.h = Math.max(0, hand.h - step);
    if (held.has('KeyA') || held.has('ArrowLeft')) hand.d = Math.max(0, hand.d - step);
    if (held.has('KeyD') || held.has('ArrowRight')) hand.d = Math.min(MAX_R + 12, hand.d + step);
    if (hand.down) shape(dt);
    if (watch?.disabled && touched >= 0.4) watch.disabled = false;
  };
  const run = () => {
    if (flat && !raf && !closed && phase === 'shape') {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };

  // ---- 손가락과 마우스 ----
  const at = (e: PointerEvent) => {
    if (desk.point) {
      Object.assign(hand, desk.point(e), { shown: true });
      return;
    }
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    hand.d = Math.abs(x - CX);
    hand.h = BASE - y;
    hand.shown = true;
  };
  let finger: number | null = null;
  const press = (on: boolean) => {
    if (phase !== 'shape') on = false;
    if (hand.down === on) return;
    hand.down = on;
    humOn(on);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'shape' || finger !== null) return;
    e.preventDefault();
    finger = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // 이미 떨어진 손가락이면 잡지 못한다. 그대로 이어 간다.
    }
    at(e);
    press(true);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (phase !== 'shape' || (finger !== null && e.pointerId !== finger)) return;
    if (finger === null && e.pointerType !== 'mouse') return;
    at(e);
  });
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    finger = null;
    press(false);
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('lostpointercapture', lift);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  shell.keys((code, down) => {
    if (phase !== 'shape') return;
    if (code === 'Space' || code === 'Enter') {
      hand.shown = true;
      press(down);
      return;
    }
    if (!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(code)) return;
    hand.shown = true;
    if (down) held.add(code);
    else held.delete(code);
  });

  // ---- 단추 ----
  const button = (into: HTMLElement, text: string, fn: () => void, primary = false) => {
    const b = element(primary ? 'modal-button primary' : 'modal-button', into, 'button') as HTMLButtonElement;
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', fn);
    return b;
  };
  const chime = (notes: readonly number[]) => {
    const out = outlet();
    if (!out) return;
    notes.forEach((note, i) => tone(out.ctx, out.tone, { type: 'triangle', note, at: out.ctx.currentTime + i * 0.11, dur: 0.16, gain: 0.2, release: 0.3 }));
  };

  const showShelf = () => {
    shelf.replaceChildren();
    if (!pots.length) {
      shelf.hidden = true;
      return;
    }
    shelf.hidden = false;
    element('pottery-shelf-name', shelf).textContent = '내 그릇';
    const row = element('pottery-shelf-row', shelf);
    for (const pot of pots) {
      const c = element('pottery-mini', row, 'canvas') as HTMLCanvasElement;
      c.width = 56;
      c.height = 60;
      const m = c.getContext('2d')!;
      m.scale(0.5, 0.5);
      drawPot(m, pot.r, glazeOf(pot.glaze), 56, 114, 1, -1, true);
    }
  };

  const desk: WheelDesk = {
    tools, canvas, hand, step: stepHand,
    get phase() { return phase; }, get r() { return r; },
    get glaze() { return glaze; }, get pots() { return pots; },
    choose(i) {
      if (phase !== 'glaze') return;
      glaze = i;
      tools.querySelectorAll('.pottery-chip').forEach((b,j) => b.classList.toggle('chosen', j === i));
      paint();
    },
  };

  const tool = () => {
    finger = null;
    hand.shown = false;
    tools.replaceChildren();
    if (phase === 'shape') {
      const row = element('pottery-row', tools);
      button(row, '처음부터', () => {
        r = startShape();
        touched = 0;
        grow = 0;
        fire.disabled = true;
      });
      const fire = button(row, '다 빚었다', () => {
        if (touched < 0.4) return;
        press(false);
        held.clear();
        humStop();
        phase = 'glaze';
        glaze = 0;
        chime([67, 72]);
        tool();
        paint();
      }, true);
      fire.disabled = touched < 0.4;
      watch = fire;
    } else if (phase === 'glaze') {
      const row = element('pottery-row', tools);
      element('pottery-row-name', row).textContent = '유약';
      const chips = GLAZES.map((gl, i) => {
        const b = element('pottery-chip', row, 'button') as HTMLButtonElement;
        b.type = 'button';
        const dot = element('pottery-swatch', b, 'span');
        dot.style.background = `linear-gradient(135deg, ${gl.tones[4]}, ${gl.tones[2]} 55%, ${gl.tones[0]})`;
        b.append(gl.name);
        b.addEventListener('click', () => desk.choose(i));
        return b;
      });
      const mark = () => chips.forEach((b, i) => b.classList.toggle('chosen', i === glaze));
      mark();
      const row2 = element('pottery-row', tools);
      button(row2, '다시 빚기', () => {
        phase = 'shape';
        tool();
        run();
      });
      button(row2, '굽기', () => {
        phase = 'done';
        pots = [{ r: r.map((v) => Math.round(v * 10) / 10), glaze: GLAZES[glaze].id }, ...pots].slice(0, 3);
        keep(pots);
        chime([72, 76, 79, 84]);
        flash.classList.remove('on');
        void flash.offsetWidth;
        flash.classList.add('on');
        tool();
        paint();
        showShelf();
        ctx.done();
      }, true);
    } else {
      const row = element('pottery-row', tools);
      button(row, '하나 더', () => {
        phase = 'shape';
        r = startShape();
        touched = 0;
        grow = 0;
        tool();
        run();
      });
      button(row, '내려받기', () => {
        // 네 배로 키운 그림(픽셀 그대로)
        const big = document.createElement('canvas');
        big.width = W * 4;
        big.height = H * 4;
        const b = big.getContext('2d')!;
        b.imageSmoothingEnabled = false;
        b.drawImage(canvas, 0, 0, big.width, big.height);
        big.toBlob((blob) => {
          if (!blob) return;
          const link = document.createElement('a');
          const d = new Date();
          const two = (n: number) => String(n).padStart(2, '0');
          link.download = `pottery-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`;
          link.href = URL.createObjectURL(blob);
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(link.href), 4000);
        }, 'image/png');
      }, true);
    }
  };
  let watch: HTMLButtonElement | null = null;

  shell.onClose(() => {
    closed = true;
    if (raf) cancelAnimationFrame(raf);
    if (import.meta.env.DEV) delete (window as unknown as Record<string, unknown>).__pottery;
    humStop();
  });
  // 탭을 떠나면 누르던 것을 놓는다
  const blur = () => {
    held.clear();
    finger = null;
    press(false);
  };
  window.addEventListener('blur', blur);
  shell.onClose(() => window.removeEventListener('blur', blur));

  tool();
  showShelf();
  playView(ctx, shell, 'wheel', desk, () => {
    flat = true;
    desk.point = undefined;
    canvas.hidden = false;
    view.prepend(canvas);
    shell.body.insertBefore(tools, shelf);
    paint();
    run();
  });
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__pottery = {
      hand,
      canvas,
      state: () => ({ phase, n: r.length, r: r.map((v) => Math.round(v)), touched: Math.round(touched * 100) / 100, glaze, pots: pots.length, running: !!raf, hum: !!hum }),
      // 개발 도구: 프레임이 돌지 않는 탭에서 한 걸음씩
      step: (ms: number) => {
        const n = Math.max(1, Math.round(ms / 16));
        for (let i = 0; i < n; i++) {
          spin = (spin + 0.016 * 1.4) % 1;
          if (hand.down) shape(0.016);
        }
        paint();
      },
      press,
    };
  }
  return shell;
}
