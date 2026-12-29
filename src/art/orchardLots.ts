import { fieldAt, fieldPatternSteps, type FieldPattern } from './fieldPattern';

/**
 * 과수원 땅의 그림(2026-12-29 "언덕의 과일 숲"): 내 땅의 환한 풀, 빈 땅의 말뚝과 밧줄, 빈 땅 팻말, 흙 자리에 얹는 물기와 거름.
 * 꽃덤불과 아치, 돌 두른 흙 자리는 그림 파일이고 orchardView.ts가 한 장에 모아 쓴다.
 */
export type LotLook = 'empty' | 'other' | 'mine';

const BOARD = [0x5a3a26, 0x7d5232, 0xa87444, 0xc8945a, 0xe0b478];
const LINE = 0x2e2029;

const noise = (x: number, y: number, s: number) => {
  let h = (Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ Math.imul(s, 19719273)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

function painter(w: number, h: number) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  const px = new Uint32Array(image.data.buffer);
  return {
    get: (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : px[x + y * w]),
    dot(x: number, y: number, c: number) {
      if (x >= 0 && y >= 0 && x < w && y < h) px[x + y * w] = (0xff000000 | ((c & 255) << 16) | (c & 0xff00) | (c >>> 16)) >>> 0;
    },
    done() {
      ctx.putImageData(image, 0, 0);
      return canvas;
    },
  };
}
function field(snow: boolean): FieldPattern {
  const steps = fieldPatternSteps(snow);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** 뜰의 화면 반 너비와 반 높이(px). rx, ry는 화면 축의 두 반지름(칸) */
const spread = (rx: number, ry: number) => Math.hypot(rx, ry) * 16;

/** 바닥 그림의 크기. 가운데가 뜰의 한가운데다. */
export function lawnSize(rx: number, ry: number) {
  const r = Math.ceil(spread(rx, ry)) + 14;
  return { w: r * 2, h: r + 24 };
}

/** 내 땅: 둘레보다 조금 환한 풀. 가장자리는 풀 결대로 뜯긴다. */
export function paintLawn(rx: number, ry: number, snow: boolean) {
  const { w, h } = lawnSize(rx, ry);
  const p = painter(w, h);
  const f = field(false);
  const cold = snow ? field(true) : null;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5 - w / 2) / 16;
      const v = (y + 0.5 - h / 2) / 8;
      const at = fieldAt(x + 60, y + 20);
      const r = Math.hypot((u + v) / 2 / rx, (v - u) / 2 / ry) + f.rag[at] * 0.16;
      if (r > 1) continue;
      if (cold && f.drift[at] + f.rag[at] * 0.4 > 1.05) { p.dot(x, y, cold.lawn[at]); continue; }
      const c = f.lawn[at];
      const lift = (k: number, to: number) => Math.round(((c >> k) & 255) * 0.62 + to * 0.38);
      p.dot(x, y, (lift(16, 0xa8) << 16) | (lift(8, 0xd0) << 8) | lift(0, 0x5a));
    }
  }
  return p.done();
}

const POSTS = 12;
/** 들꽃 한 포기. 꽃잎 빛깔은 포기마다 다르다. */
const WILD = ['..p..', '.pop.', '..p..', '.gs..', '..sg.', '.gsg.'];
/** 빈 땅: 말뚝 열둘에 늘어진 밧줄, 안에는 들꽃. gate 쪽 두 말뚝 사이는 비운다(그 자리에 팻말이 선다). */
export function paintRope(rx: number, ry: number, gate: number, snow: boolean) {
  const { w, h } = lawnSize(rx, ry);
  const p = painter(w, h);
  const posts = Array.from({ length: POSTS }, (_, i) => {
    const a = gate + ((i + 0.5) / POSTS) * Math.PI * 2;
    const r = (rx * ry) / Math.hypot(ry * Math.cos(a), rx * Math.sin(a));
    const gx = Math.cos(a) * r;
    const gy = Math.sin(a) * r;
    return { x: Math.round(w / 2 + (gx - gy) * 16), y: Math.round(h / 2 + (gx + gy) * 8) };
  });
  for (let i = 0; i < 26; i++) {
    const a = noise(i, 3, w) * Math.PI * 2;
    const r = Math.sqrt(noise(i, 5, h)) * 0.8;
    const [gx, gy] = [Math.cos(a) * r * rx, Math.sin(a) * r * ry];
    const [x, y] = [Math.round(w / 2 + (gx - gy) * 16), Math.round(h / 2 + (gx + gy) * 8)];
    const petal = [0xf6f1e4, 0xf2c94e, 0xd9a3cf, 0xf6f1e4][i % 4];
    WILD.forEach((row, v) => [...row].forEach((c, u) => { if (c !== '.') p.dot(x + u - 2, y + v - 5, c === 'p' ? petal : c === 'o' ? 0xc98a2e : c === 's' ? 0x4f7a34 : 0x86a648); }));
  }
  posts.forEach((a, i) => {
    if (i === POSTS - 1) return;
    const b = posts[i + 1];
    const n = Math.max(1, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(a.x + ((b.x - a.x) * s) / n);
      const y = Math.round(a.y + ((b.y - a.y) * s) / n) - 9 + Math.round(Math.sin((Math.PI * s) / n) * 4);
      p.dot(x, y + 1, 0x7a5a38);
      p.dot(x, y, s & 2 ? 0xf0dcae : 0xd4b67c);
    }
  });
  for (const { x, y } of posts.sort((a, b) => a.y - b.y)) {
    for (let k = -12; k <= 1; k++) {
      p.dot(x - 2, y + k, LINE);
      p.dot(x - 1, y + k, BOARD[3]);
      p.dot(x, y + k, BOARD[2]);
      p.dot(x + 1, y + k, BOARD[1]);
      p.dot(x + 2, y + k, LINE);
    }
    for (let k = -1; k <= 1; k++) {
      p.dot(x + k, y - 13, LINE);
      p.dot(x + k, y - 12, snow ? 0xf9faf9 : BOARD[4]);
    }
  }
  return p.done();
}

function art(rows: readonly string[], colors: Readonly<Record<string, number>>) {
  const p = painter(rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c in colors) p.dot(x, y, colors[c]); }));
  return p.done();
}

/** 빈 땅의 작은 팻말. 이름은 이름표가 그 위에 뜬다. 발은 (12, 23) */
export const SIGN_ART = { w: 24, h: 24, x: 12, y: 23 } as const;
export function paintSign(snow: boolean) {
  return art([
    '....kkkkkkkkkkkkkkkk....',
    snow ? '...kwwwwwwwwwwwwwwwwk...' : '...kaaaaaaaaaaaaaaaak...',
    snow ? '..kwwwsswwwwwwsswwwwwk..' : '..kabbbbbbbbbbbbbbbbck..',
    '..kabbbbbbbbbbbbbbbbck..',
    '..kabddddddbbddddddbck..',
    '..kabbbbbbbbbbbbbbbbck..',
    '..kabbbbbbbbbbbbbbbbck..',
    '..kabdddbbdddddddddbck..',
    '..kabbbbbbbbbbbbbbbbck..',
    '..kccccccccccccccccck...',
    '...kkkkkkkkkkkkkkkkk....',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '.........kttk...........',
    '........gkttkg..........',
    '.......ggkttkgg.........',
    '........ggggg...........',
  ], { k: LINE, a: 0xf3e6c4, b: 0xdcc79a, c: 0xb39a6c, d: 0x6b4630, t: 0x8d5c35, w: 0xf9faf9, s: 0xd1dfee, g: snow ? 0xe0ebf6 : 0x70712b });
}

/** 흙무더기 위의 물기(짙어진 흙)와 거름(검은 부엽토). 가운데가 자리의 한가운데다. */
export function paintCare(kind: 'wet' | 'rich') {
  const p = painter(30, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 30; x++) {
      const r = Math.hypot((x - 14.5) / 13, (y - 7.5) / 6.4);
      if (r > 1) continue;
      const n = noise(x >> 1, y, kind === 'wet' ? 41 : 42);
      if (kind === 'wet') {
        if (r < 0.92 || n > 0.5) p.dot(x, y, n > 0.88 ? 0x7f8fa0 : n > 0.4 ? 0x3e2a25 : 0x4d342b);
      } else if (n > 0.34 + r * 0.25) p.dot(x, y, n > 0.86 ? 0x8a6a3c : n > 0.6 ? 0x3a2418 : 0x291712);
    }
  }
  return p.done();
}

/** 묘목을 심을 흙 자리를 두르는 고리 */
export function paintAim() {
  const p = painter(40, 22);
  for (let y = 0; y < 22; y++) {
    for (let x = 0; x < 40; x++) {
      const r = Math.hypot((x - 19.5) / 19.5, (y - 10.5) / 10.5);
      if (r <= 1 && r > 0.72) p.dot(x, y, r > 0.93 || r <= 0.78 ? 0x3a2418 : 0xffe14d);
    }
  }
  return p.done();
}

/** 정성이 오를 때 떠오르는 +2% */
export const paintPlus = (percent: number) => paintCount(`+${percent}%`);

/** 금빛 숫자 글자 */
export function paintCount(text: string) {
  const glyphs: Record<string, readonly string[]> = {
    '+': ['...', '.#.', '###', '.#.', '...'], '%': ['#..#', '..#.', '.##.', '.#..', '#..#'],
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'],
    3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
    6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'],
  };
  const cells: [number, number][] = [];
  let x = 1;
  for (const c of text) {
    glyphs[c].forEach((row, y) => [...row].forEach((on, i) => { if (on === '#') cells.push([x + i, y + 1]); }));
    x += glyphs[c][0].length + 1;
  }
  const p = painter(x * 2, 14);
  const fill = (cx: number, cy: number, color: number) => { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.dot(cx * 2 + i, cy * 2 + j, color); };
  for (const [cx, cy] of cells) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) fill(cx + i, cy + j, LINE);
  for (const [cx, cy] of cells) fill(cx, cy, cy < 3 ? 0xfff2a6 : 0xffd84d);
  return p.done();
}
