import { STOP_MOST } from './feel';
import { TRIP_ART } from './art';
import { ABYSS, VOLCANO, BONE, CASTLE, CAVE, CLIFF, CLOUD, DRAGON, HELL, MORE, ODDS, ODDS_Y, PRISM, SHEET, SHEET_SIZE, STAR, TOOLS, TOOL_SIZE } from './vfxSheet';
import { src } from './kit';

/**
 * 전투의 효과 층(2026-12-27): 캔버스 하나에 붓으로 그린 조각(fx-sheet.webp, 회색 한 장)을 색을 입혀 겹친다.
 * 셋째 묶음의 물건이 보일 때만 맨 앞에 한 번 더 그린다. 보일 조각이 없으면 캔버스를 감추고 한 프레임도 돌지 않는다.
 * 조각의 자리는 나이만으로 셈하므로(쌓아 가지 않는다) 멈추거나 빨리 감아도 어긋나지 않는다.
 * WebGL이 안 되거나 그림을 못 읽으면 warmVfx가 null을 주고 fight.ts는 전의 붓 효과로 그린다.
 */
export type Art = keyof typeof CELLS;
const CELLS = { ...SHEET, ...TOOLS, ...ODDS, ...MORE, ...CLIFF, ...PRISM, ...CLOUD, ...STAR, ...CAVE, ...ABYSS, ...HELL, ...CASTLE, ...BONE, ...DRAGON, ...VOLCANO };
/** 몇몇 적만 쓰는 그림. 한 번에 한 장만 앞의 그림 아래에 붙는다 */
export type More = 'fx-wood' | 'fx-cliff' | 'fx-prism' | 'fx-cloud' | 'fx-star' | 'fx-cave' | 'fx-abyss' | 'fx-hell' | 'fx-castle' | 'fx-bone' | 'fx-dragon' | 'fx-volcano';
export const moreOf = (foes: readonly { kind: string }[]): More | undefined => (foes.some((f) => TRIP_ART.wood.includes(f.kind)) ? 'fx-wood' : foes.some((f) => TRIP_ART.cliff.includes(f.kind)) ? 'fx-cliff' : foes.some((f) => TRIP_ART.prism.includes(f.kind)) ? 'fx-prism' : foes.some((f) => TRIP_ART.cloud.includes(f.kind)) ? 'fx-cloud' : foes.some((f) => TRIP_ART.star.includes(f.kind)) ? 'fx-star' : foes.some((f) => TRIP_ART.cave.includes(f.kind)) ? 'fx-cave' : foes.some((f) => TRIP_ART.abyss.includes(f.kind)) ? 'fx-abyss' : foes.some((f) => TRIP_ART.hell.includes(f.kind)) ? 'fx-hell' : foes.some((f) => TRIP_ART.castle.includes(f.kind)) ? 'fx-castle' : foes.some((f) => TRIP_ART.bone.includes(f.kind)) ? 'fx-bone' : foes.some((f) => TRIP_ART.dragon.includes(f.kind)) ? 'fx-dragon' : foes.some((f) => TRIP_ART.volcano.includes(f.kind)) ? 'fx-volcano' : undefined);
export interface Spark {
  art: Art;
  /** 몇째 칸인지. 없으면 처음 칸부터 끝 칸까지 이어서 넘긴다 */
  n?: number;
  x: number;
  y: number;
  /** 칸의 너비와 높이(px). 높이가 없으면 그림의 비율대로 */
  w: number;
  h?: number;
  ms: number;
  wait?: number;
  /** 도 */
  turn?: number;
  flip?: boolean;
  /** 세로로 어디를 자리에 맞출지(0 위, 0.5 가운데, 1 아래) */
  foot?: number;
  /** 밝은 곳과 그늘의 색 */
  hot: number;
  cool: number;
  a?: number;
  /** 뒤를 얼마나 가리는지: 0이면 빛만 더하고 1이면 덮는다 */
  cover?: number;
  /** 처음과 끝의 크기(배) */
  grow?: [number, number];
  /** 나타나는 동안과 사라지는 동안(수명의 비율) */
  fade?: [number, number];
  /** 끝으로 갈수록 어두운 곳부터 마른다(0~1) */
  dry?: number;
  /** 왼쪽에서 오른쪽으로 그어지는 동안(수명의 비율). 다 그은 뒤에는 꼬리부터 지워진다 */
  wipe?: number;
  /** 왼쪽에서 오른쪽이 아니라 위에서 아래로 그어진다 */
  down?: boolean;
  /** 1초에 px와 도 */
  vx?: number;
  vy?: number;
  g?: number;
  drag?: number;
  spin?: number;
  /** 여기까지 날아간다. bow는 휘는 크기, pull이면 천천히 떠나 빨리 닿는다 */
  to?: [number, number];
  bow?: number;
  pull?: boolean;
  /** 가는 쪽을 본다 */
  along?: boolean;
  /** 띠: 0~1의 자리마다 점 하나. 두 번째 값은 조각의 나이(0~1) */
  path?: (u: number, t: number) => [number, number];
}
export interface Vfx {
  canvas: HTMLCanvasElement;
  /** 잃어버린 뒤에는 false */
  ok(): boolean;
  /** 몇몇 적만 쓰는 조각을 그림 아래에 이어 붙인다(다른 것이 있으면 바꾼다). 붙였으면 true */
  grow(more: More): Promise<boolean>;
  /** 지역 동료의 갈래만 쓰는 조각을 그림 아래, 적의 조각보다 더 아래에 얹는다. 못 읽으면 그 조각만 보이지 않는다 */
  odds(): Promise<void>;
  /** 셋째 묶음에서만 쓰는 물건. 본디 그림과 한 번에 올리지 않아도 된다. */
  tools(): Promise<void>;
  add(s: Spark): void;
  /** 맞는 순간의 멈춤. after만큼 지나 그림이 커진 때에 멈춘다 */
  hold(ms: number, after?: number): void;
  /** 멈춰 있으면 바로 푼다(다음 기술이 시작될 때) */
  free(): void;
  size(w: number, h: number): void;
  /** 큰 조각이 모두 옅어질 때까지 남은 시간. 흩어지는 부스러기는 세지 않는다 */
  left(): number;
  clear(): void;
  /** 전투가 끝나면 화면 크기의 기억을 놓는다 */
  rest(): void;
  stats: { frames: number; most: number };
}

const MAX = 1400;
const STRIDE = 40;
const STEPS = 18;
const VERT = `attribute vec2 p;attribute vec2 q;attribute vec4 h;attribute vec4 c;attribute vec4 f;uniform vec2 s;varying vec2 u;varying vec4 H;varying vec4 C;varying vec4 F;
void main(){u=q;H=h;C=c;F=f;gl_Position=vec4(p.x*s.x-1.,1.-p.y*s.y,0.,1.);}`;
const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D t;varying vec2 u;varying vec4 H;varying vec4 C;varying vec4 F;
void main(){float l=texture2D(t,u).r;l=clamp((l-F.y)/(1.001-F.y),0.,1.);
float m=smoothstep(0.,.07,F.z-F.x)*smoothstep(0.,.3,F.x-F.w)*H.a;
vec3 k=mix(C.rgb*min(l*2.,1.),H.rgb,max(l*2.-1.,0.));
gl_FragColor=vec4(k,min(l*1.7,1.)*C.a)*m;}`;

const pack = (rgb: number, a: number) => ((rgb >> 16) & 255) | (rgb & 0xff00) | ((rgb & 255) << 16) | (Math.max(0, Math.min(255, Math.round(a * 255))) << 24);
const out = (t: number) => 1 - (1 - t) ** 3;

function build(canvas: HTMLCanvasElement, sheet: ImageBitmap | HTMLImageElement): Vfx | null {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const main = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, main);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const bytes = new ArrayBuffer(MAX * 4 * STRIDE);
  const F = new Float32Array(bytes);
  const I = new Uint32Array(bytes);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, bytes.byteLength, gl.DYNAMIC_DRAW);
  const idx = new Uint16Array(MAX * 6);
  for (let i = 0; i < MAX; i++) idx.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  for (const [name, n, type, at] of [['p', 2, gl.FLOAT, 0], ['q', 2, gl.FLOAT, 8], ['h', 4, gl.UNSIGNED_BYTE, 16], ['c', 4, gl.UNSIGNED_BYTE, 20], ['f', 4, gl.FLOAT, 24]] as const) {
    const a = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, n, type, type === gl.UNSIGNED_BYTE, STRIDE, at);
  }
  const scale = gl.getUniformLocation(prog, 's');

  let live: (Spark & { t0: number })[] = [];
  let quads = 0;
  let clock = 0;
  let held = 0;
  /** 이어서 멈춰 있던 동안과 다음에 멈출 때 */
  let stuck = 0;
  let next: { at: number; ms: number } | null = null;
  let before = 0;
  let frame = 0;
  let lost = false;
  let W = 1;
  let H = 1;
  /** 느린 기기에서는 한 번 낮춘 뒤 그대로 둔다 */
  let ratio = Math.min(1.5, window.devicePixelRatio || 1);
  let slow = 0;
  const stats = { frames: 0, most: 0 };
  /** 지금 그림의 높이. grow가 두 배로 늘린다 */
  let tall = SHEET_SIZE;
  let grown: { more: More; done: Promise<boolean> } | null = null;
  let odd: Promise<ImageBitmap> | null = null;
  // 지역의 적과 동료 그림이 함께 오면 기존 그림에는 빈자리가 없다.
  let tools: WebGLTexture | null = null;
  let loading: Promise<void> | undefined;
  async function loadTools() {
    const b = await bitmap('fx-tools');
    try {
      if (lost) return;
      const sheet = gl!.createTexture();
      if (!sheet) return;
      gl!.bindTexture(gl!.TEXTURE_2D, sheet);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.LUMINANCE, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, b);
      gl!.generateMipmap(gl!.TEXTURE_2D);
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_NEAREST);
      tools = sheet;
    } finally {
      gl!.bindTexture(gl!.TEXTURE_2D, main);
      b.close();
    }
  }
  async function odds() {
    const [sheet, b] = await Promise.all([bitmap('fx-sheet'), (odd ??= bitmap('fx-odds'))]);
    if (lost || gl!.getParameter(gl!.MAX_TEXTURE_SIZE) < SHEET_SIZE * 2) return;
    if (tall === SHEET_SIZE) {
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.LUMINANCE, SHEET_SIZE, SHEET_SIZE * 2, 0, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, null);
      gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, sheet);
      tall = SHEET_SIZE * 2;
    }
    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, ODDS_Y, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, b);
    gl!.generateMipmap(gl!.TEXTURE_2D);
  }
  async function grow(more: More) {
    const both = await Promise.all([bitmap('fx-sheet'), bitmap(more)]);
    // 읽는 사이에 다른 그림을 부탁했으면 그것이 붙는다
    if (grown?.more !== more) return false;
    if (lost || gl!.getParameter(gl!.MAX_TEXTURE_SIZE) < SHEET_SIZE * 2) return false;
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.LUMINANCE, SHEET_SIZE, SHEET_SIZE * 2, 0, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, null);
    both.forEach((b, i) => gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, i * SHEET_SIZE, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, b));
    gl!.generateMipmap(gl!.TEXTURE_2D);
    tall = SHEET_SIZE * 2;
    // 앞의 그림을 다시 올렸으니 얹은 조각도 다시 얹는다
    if (odd) await odds().catch(() => undefined);
    return true;
  }

  const fit = () => {
    canvas.width = Math.max(1, Math.round(W * ratio));
    canvas.height = Math.max(1, Math.round(H * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(scale, 2 / W, 2 / H);
  };
  /** 꼭짓점 하나 */
  const put = (v: number, x: number, y: number, u: number, w: number, hot: number, cool: number, lx: number, dry: number, head: number, tail: number) => {
    const o = (quads * 4 + v) * 10;
    F[o] = x;
    F[o + 1] = y;
    F[o + 2] = u;
    F[o + 3] = w;
    I[o + 4] = hot;
    I[o + 5] = cool;
    F[o + 6] = lx;
    F[o + 7] = dry;
    F[o + 8] = head;
    F[o + 9] = tail;
  };
  function draw(s: Spark, age: number, width = SHEET_SIZE, height = tall) {
    const t = age / s.ms;
    const { cell, frames } = CELLS[s.art];
    const [sx, sy, sw, sh, ox, oy, ow, oh] = frames[s.n === undefined ? Math.min(frames.length - 1, Math.floor(t * frames.length)) : s.n % frames.length];
    const [g0, g1] = s.grow ?? [1, 1];
    const k = g0 + (g1 - g0) * out(t);
    const [fi, fo] = s.fade ?? [0.08, 0.4];
    const a = (s.a ?? 1) * Math.min(1, fi ? t / fi : 1, fo ? (1 - t) / fo : 1);
    if (a <= 0.004) return;
    const hot = pack(s.hot, a);
    const cool = pack(s.cool, s.cover ?? 0.8);
    const dry = Math.min(0.98, (s.dry ?? 0) * t * t); // 1을 넘으면 칠의 셈이 뒤집혀 네모가 비친다
    let head = 2;
    let tail = -1;
    if (s.wipe) {
      head = out(Math.min(1, t / s.wipe)) * 1.1;
      tail = t > s.wipe ? ((t - s.wipe) / (1 - s.wipe)) ** 1.6 * 1.3 - 0.3 : -1;
    }
    const u0 = sx / width;
    const v0 = sy / height;
    const u1 = (sx + sw) / width;
    const v1 = (sy + sh) / height;
    if (s.path) {
      const half = ((s.h ?? s.w) * k) / 2;
      let [px, py] = s.path(0, t);
      let nx = 0;
      let ny = 0;
      for (let i = 0; i < STEPS && quads < MAX; i++) {
        const b = (i + 1) / STEPS;
        const [qx, qy] = s.path(b, t);
        const [rx, ry] = s.path(Math.min(1, b + 1 / STEPS), t);
        const d = Math.hypot(rx - px, ry - py) || 1;
        const mx = (-(ry - py) / d) * half;
        const my = ((rx - px) / d) * half;
        if (!i) {
          const e = Math.hypot(qx - px, qy - py) || 1;
          nx = (-(qy - py) / e) * half;
          ny = ((qx - px) / e) * half;
        }
        const a0 = i / STEPS;
        const ua = u0 + (u1 - u0) * a0;
        const ub = u0 + (u1 - u0) * b;
        put(0, px - nx, py - ny, ua, v0, hot, cool, a0, dry, head, tail);
        put(1, qx - mx, qy - my, ub, v0, hot, cool, b, dry, head, tail);
        put(2, px + nx, py + ny, ua, v1, hot, cool, a0, dry, head, tail);
        put(3, qx + mx, qy + my, ub, v1, hot, cool, b, dry, head, tail);
        quads++;
        px = qx;
        py = qy;
        nx = mx;
        ny = my;
      }
      return;
    }
    if (quads >= MAX) return;
    const place = (t1: number): [number, number] => {
      if (s.to) {
        const e = s.pull ? t1 * t1 * t1 : out(t1);
        const dx = s.to[0] - s.x;
        const dy = s.to[1] - s.y;
        const bow = (s.bow ?? 0) * Math.sin(Math.PI * e);
        const d = Math.hypot(dx, dy) || 1;
        return [s.x + dx * e - (dy / d) * bow, s.y + dy * e + (dx / d) * bow];
      }
      const sec = (t1 * s.ms) / 1000;
      const go = s.drag ? (1 - Math.exp(-s.drag * sec)) / s.drag : sec;
      return [s.x + (s.vx ?? 0) * go, s.y + (s.vy ?? 0) * go + 0.5 * (s.g ?? 0) * sec * sec];
    };
    const [x, y] = place(t);
    let turn = ((s.turn ?? 0) + (s.spin ?? 0) * (age / 1000)) * (Math.PI / 180);
    if (s.along) {
      const [bx, by] = place(Math.max(0, t - 0.03));
      const [ax, ay] = place(Math.min(1, t + 0.03));
      turn += Math.atan2(ay - by, ax - bx);
    }
    const w = s.w * k;
    const h = (s.h === undefined ? (s.w * cell[1]) / cell[0] : s.h) * k;
    const l = (ox - 0.5) * w;
    const r = l + ow * w;
    const up = (oy - (s.foot ?? 0.5)) * h;
    const dn = up + oh * h;
    const c = Math.cos(turn);
    const n = Math.sin(turn);
    const [ul, ur] = s.flip ? [u1, u0] : [u0, u1];
    const [xl, xr] = s.flip ? [-r, -l] : [l, r];
    put(0, x + xl * c - up * n, y + xl * n + up * c, ul, v0, hot, cool, 0, dry, head, tail);
    put(1, x + xr * c - up * n, y + xr * n + up * c, ur, v0, hot, cool, s.down ? 0 : 1, dry, head, tail);
    put(2, x + xl * c - dn * n, y + xl * n + dn * c, ul, v1, hot, cool, s.down ? 1 : 0, dry, head, tail);
    put(3, x + xr * c - dn * n, y + xr * n + dn * c, ur, v1, hot, cool, 1, dry, head, tail);
    quads++;
  }
  const front: typeof live = [];
  function tick(now: number) {
    frame = 0;
    if (lost) return;
    let dt = before ? now - before : 16;
    before = now;
    // 이어서 느리면 그리는 점을 줄인다
    slow = dt > 30 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 9 && ratio > 1) {
      ratio = 1;
      fit();
    }
    dt = Math.min(50, dt);
    const stay = Math.min(held, dt);
    held -= stay;
    stuck = stay ? stuck + stay : 0;
    let go = dt - stay;
    if (next && clock + go >= next.at) {
      go = Math.max(0, next.at - clock);
      held = Math.max(held, Math.min(next.ms, STOP_MOST - stuck));
      next = null;
    }
    clock += go;
    quads = 0;
    let n = 0;
    for (const s of live) {
      const age = clock - s.t0;
      if (age >= s.ms) continue;
      live[n++] = s;
      if (age < 0) continue;
      if (s.art === 'tools') front.push(s);
      else draw(s, age);
    }
    live.length = n;
    const base = quads;
    if (front.length) {
      if (tools) for (const s of front) draw(s, clock - s.t0, TOOL_SIZE, TOOL_SIZE);
      front.length = 0;
    }
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    if (quads) {
      gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, new Uint8Array(bytes, 0, quads * 4 * STRIDE));
      if (base) gl!.drawElements(gl!.TRIANGLES, base * 6, gl!.UNSIGNED_SHORT, 0);
      if (quads > base) {
        gl!.bindTexture(gl!.TEXTURE_2D, tools);
        gl!.drawElements(gl!.TRIANGLES, (quads - base) * 6, gl!.UNSIGNED_SHORT, base * 6 * Uint16Array.BYTES_PER_ELEMENT);
        gl!.bindTexture(gl!.TEXTURE_2D, main);
      }
    }
    stats.frames++;
    stats.most = Math.max(stats.most, quads);
    if (n) frame = requestAnimationFrame(tick);
    else sleep();
  }
  function sleep() {
    cancelAnimationFrame(frame);
    frame = before = slow = held = stuck = 0;
    next = null;
    canvas.style.visibility = 'hidden';
  }
  const wake = () => {
    if (frame || lost) return;
    canvas.style.visibility = 'visible';
    frame = requestAnimationFrame(tick);
  };
  // 셰이더와 그림은 처음 그릴 때 준비된다. 전투가 열리는 동안 보이지 않게 한 번 그려 첫 기술에서 멈추지 않게 한다
  fit();
  draw({ art: 'flat', x: 0, y: 0, w: 1, ms: 10, hot: 0, cool: 0, fade: [0, 0] }, 5);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint8Array(bytes, 0, STRIDE * 4));
  gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.clear(gl.COLOR_BUFFER_BIT);
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    live = [];
    sleep();
  });
  canvas.style.visibility = 'hidden';
  return {
    canvas,
    ok: () => !lost,
    grow(more) {
      if (grown?.more !== more) {
        grown = { more, done: Promise.resolve(false) };
        const mine = grown;
        mine.done = grow(more).catch(() => {
          if (grown === mine) grown = null;
          return false;
        });
      }
      return grown.done;
    },
    tools: () => (loading ??= loadTools().catch(() => {
      loading = undefined;
    })),
    odds: () =>
      odds().catch(() => {
        odd = null;
      }),
    add(s) {
      if (lost) return;
      live.push({ ...s, t0: clock + (s.wait ?? 0) });
      wake();
    },
    hold(ms, after = 0) {
      if (live.length) next = { at: clock + after, ms };
    },
    free() {
      held = 0;
      next = null;
    },
    size(w, h) {
      if (w === W && h === H) return;
      W = w;
      H = h;
      fit();
    },
    left: () => live.reduce((m, s) => (s.w < 100 ? m : Math.max(m, s.t0 + s.ms * (1 - (s.fade?.[1] ?? 0.3) * 0.5) - clock)), 0),
    clear() {
      live = [];
      gl.clear(gl.COLOR_BUFFER_BIT);
      sleep();
    },
    rest() {
      this.clear();
      this.size(1, 1);
      canvas.remove();
    },
    stats,
  };
}

async function bitmap(name: string) {
  const res = await fetch(src(name));
  if (!res.ok) throw new Error(String(res.status));
  return createImageBitmap(await res.blob());
}
let ready: Promise<Vfx | null> | null = null;
/** 그림을 읽어 GPU에 올려 둔다. 한 번 올린 것은 다음 전투에도 쓴다. 그리기가 끊긴 적이 있으면 새로 만든다. more면 몇몇 적만 쓰는 조각까지 올린다 */
export function warmVfx(more?: More): Promise<Vfx | null> {
  ready ??= (async () => {
    try {
      const sheet = await bitmap('fx-sheet');
      const canvas = document.createElement('canvas');
      canvas.className = 'vfx';
      canvas.setAttribute('aria-hidden', 'true');
      return build(canvas, sheet);
    } catch {
      return null;
    }
  })();
  const mine = ready;
  return mine.then((v) => {
    if (v?.ok()) return more ? v.grow(more).then((ok) => (ok ? v : null)) : v;
    if (ready === mine) ready = null;
    return null;
  });
}
