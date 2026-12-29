import { LOT } from '../game/orchardPlan';
import { fieldAt, fieldPatternSteps, type FieldPattern } from './fieldPattern';
import { TOWN_TONES } from './townPalette';

/**
 * 과수원 땅의 그림(2026-12-29): 주인에 따라 갈리는 바닥 셋과 팻말, 깃발, 흙무더기에 얹는 물기와 거름. 모두 켤 때 한 번 굽는다.
 * 땅이 네모이고 네 자리가 가운데를 두고 대칭이라 화면을 돌려도 같은 그림을 쓴다.
 */
export type LotLook = 'empty' | 'other' | 'mine';
/** 바닥 그림의 크기와, 땅의 화면 위쪽 귀퉁이가 놓이는 점 */
export const LOT_ART = { w: LOT * 32 + 28, h: LOT * 16 + 18, x: LOT * 16 + 14, y: 9 } as const;

type Ramp = readonly number[];
const OWNED: Ramp = [0x4b3026, 0x5f3d2b, 0x754d34, 0x8a5f3f, 0xa0734c];
const OWNED_SNOW: Ramp = [0x4d4244, 0x65534e, 0x7e6a60, 0x968277, 0xafa096];
const FALLOW: Ramp = [0x8a6a44, 0x9d7b4f, 0xb08d5d, 0xc09f6d];
const FALLOW_SNOW: Ramp = [0x9d9490, 0xb1a8a2, 0xc3bcb6, 0xd3cec9];
const BOARD: Ramp = [0x5a3a26, 0x7d5232, 0xa87444, 0xc8945a, 0xe0b478];
const LINE = 0x2e2029;
const GOLD: Ramp = [0xc98a1c, 0xffd84d, 0xfff2a6];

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
type Painter = ReturnType<typeof painter>;

function field(snow: boolean): FieldPattern {
  const steps = fieldPatternSteps(snow);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

const SLOTS = [[1.5, 1.5], [4.5, 1.5], [1.5, 4.5], [4.5, 4.5]] as const;
/** 테의 두께(칸)와 높이(px), 내 땅의 노란 선이 놓이는 자리(칸) */
const FRAME = 0.2;
const RISE = 2;
const YELLOW = [0.16, 0.34] as const;

export function paintLot(look: LotLook, snow: boolean) {
  const { w, h, x: ox, y: oy } = LOT_ART;
  const p = painter(w, h);
  const f = field(snow);
  const { powder } = TOWN_TONES;
  const soil = look === 'empty' ? (snow ? FALLOW_SNOW : FALLOW) : snow ? OWNED_SNOW : OWNED;
  const at = (x: number, y: number) => {
    const u = (x + 0.5 - ox) / 16;
    const v = (y + 0.5 - oy) / 8;
    const gx = (u + v) / 2;
    const gy = (v - u) / 2;
    return { gx, gy, edge: Math.min(gx, gy, LOT - gx, LOT - gy) };
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const { gx, gy, edge } = at(x, y);
      if (look === 'mine' && edge < -YELLOW[0] && edge > -YELLOW[1]) {
        p.dot(x, y, edge > -YELLOW[0] - 0.05 ? GOLD[2] : edge < -YELLOW[1] + 0.05 ? GOLD[0] : GOLD[1]);
        continue;
      }
      if (edge < 0) continue;
      const n = noise(x >> 1, y, 5);
      const drift = f.drift[fieldAt(x * 2, y * 2)];
      if (look === 'empty') {
        // 갈지 않은 땅: 마른 흙에 풀이 듬성듬성 남았다.
        const bare = drift + (n - 0.5) * 0.5 + Math.min(0, edge - 0.5) * 0.8;
        if (bare < 0.02) p.dot(x, y, f.lawn[fieldAt(x, y)]);
        else p.dot(x, y, soil[Math.min(3, Math.floor(noise(x >> 2, y >> 1, 9) * 3 + (bare > 0.5 ? 1 : 0)))]);
        continue;
      }
      // 갈아 둔 흙: 이랑의 위는 밝고 골은 어둡다. 겨울에는 이랑 위에 눈이 얹힌다.
      const row = gy * 2 - Math.floor(gy * 2);
      const wave = row < 0.18 ? 0 : row < 0.4 ? 1 : row < 0.72 ? 3 : 2;
      const step = Math.max(0, Math.min(4, wave + (n < 0.12 ? -1 : n > 0.9 ? 1 : 0)));
      if (snow && wave > 1 && drift + n * 0.7 > 0.18) p.dot(x, y, powder[wave === 3 ? 6 : 4]);
      else p.dot(x, y, soil[step]);
      // 테 바로 안쪽에 지는 그늘(화면 위쪽 두 변)
      if (Math.min(gx, gy) < FRAME + 0.22) p.dot(x, y, soil[Math.max(0, step - 1)]);
    }
  }
  // 네 자리의 흙무더기
  for (const [sx, sy] of SLOTS) {
    const cx = ox + (sx - sy) * 16;
    const cy = oy + (sx + sy) * 8;
    const grassy = look === 'empty';
    for (let dy = -8; dy <= 8; dy++) {
      for (let dx = -15; dx <= 14; dx++) {
        const r = Math.hypot((dx + 0.5) / 14, (dy + 0.5) / 7);
        if (r > 1) continue;
        const lit = (-dx / 14 - (dy * 1.5) / 7) * 0.5 + (noise(dx >> 1, dy, 21) - 0.5) * 0.5;
        const x = cx + dx;
        const y = cy + dy;
        if (r > 0.86) p.dot(x, y, grassy ? soil[0] : dy > 0 ? (snow ? 0x3f3639 : 0x38231d) : soil[1]);
        else if (snow && lit > 0.16 && r > 0.4) p.dot(x, y, powder[lit > 0.4 ? 7 : 5]);
        else p.dot(x, y, soil[Math.max(1, Math.min(soil.length - 1, (grassy ? 1 : 2) + Math.round(lit * 2.4)))]);
      }
    }
  }
  if (look === 'empty') stakes(p, snow);
  else frame(p, at, snow);
  return p.done();
}

/** 땅을 두른 낮은 나무 테. 윗면은 볕을 받고 화면 아래쪽 두 변은 앞면이 보인다. */
function frame(p: Painter, at: (x: number, y: number) => { gx: number; gy: number; edge: number }, snow: boolean) {
  const { w, h } = LOT_ART;
  const { powder } = TOWN_TONES;
  const band = (x: number, y: number) => {
    const c = at(x, y);
    return c.edge >= 0 && c.edge < FRAME ? c : null;
  };
  const on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const top = band(x, y + RISE);
      let color = -1;
      if (top) {
        const alongX = Math.min(top.gy, LOT - top.gy) < Math.min(top.gx, LOT - top.gx);
        const t = alongX ? top.gx : top.gy;
        const corner = Math.min(top.gx, LOT - top.gx) < FRAME + 0.05 && Math.min(top.gy, LOT - top.gy) < FRAME + 0.05;
        const joint = Math.abs((t % 1.5) - 0.02) < 0.05;
        color = corner ? BOARD[4] : joint ? BOARD[1] : BOARD[noise(Math.floor(t * 5), alongX ? 1 : 2, 3) < 0.3 ? 2 : 3];
        if (snow && !joint && noise(x >> 2, y >> 1, 31) > 0.42) color = powder[noise(x >> 1, y, 8) > 0.4 ? 7 : 5];
      } else if (band(x, y + 1) || band(x, y)) color = BOARD[band(x, y + 1) ? 1 : 0];
      if (color < 0) continue;
      p.dot(x, y, color);
      on[x + y * w] = 1;
    }
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = x + y * w;
      if (!on[i] && (on[i + 1] || on[i - 1] || on[i + w] || on[i - w])) p.dot(x, y, LINE);
    }
  }
}

/** 빈 땅의 줄 친 말뚝 */
function stakes(p: Painter, snow: boolean) {
  const { x: ox, y: oy } = LOT_ART;
  const rope = (t: number) => Math.round(Math.sin(Math.PI * t) * 2);
  const inset = 0.12;
  const far = LOT - inset;
  const corners = [[inset, inset], [far, inset], [far, far], [inset, far]] as const;
  const spot = (gx: number, gy: number) => ({ x: Math.round(ox + (gx - gy) * 16), y: Math.round(oy + (gx + gy) * 8) });
  const posts: { x: number; y: number }[] = [];
  corners.forEach(([x0, y0], i) => {
    const [x1, y1] = corners[(i + 1) % 4];
    for (let k = 0; k < 3; k++) {
      const a = spot(x0 + ((x1 - x0) * k) / 3, y0 + ((y1 - y0) * k) / 3);
      const b = spot(x0 + ((x1 - x0) * (k + 1)) / 3, y0 + ((y1 - y0) * (k + 1)) / 3);
      posts.push(a);
      const n = Math.abs(b.x - a.x);
      for (let s = 0; s <= n; s++) {
        const x = a.x + Math.sign(b.x - a.x) * s;
        const y = Math.round(a.y + ((b.y - a.y) * s) / n) - 6 + rope(s / n);
        p.dot(x, y + 1, 0x7a5a38);
        p.dot(x, y, s & 2 ? 0xf0dcae : 0xd4b67c);
      }
    }
  });
  for (const { x, y } of posts.sort((a, b) => a.y - b.y)) {
    for (let k = -8; k <= 1; k++) {
      p.dot(x - 2, y + k, LINE);
      p.dot(x - 1, y + k, BOARD[3]);
      p.dot(x, y + k, BOARD[2]);
      p.dot(x + 1, y + k, LINE);
    }
    p.dot(x - 1, y - 9, LINE);
    p.dot(x, y - 9, LINE);
    if (snow) { p.dot(x - 1, y - 8, 0xf9faf9); p.dot(x, y - 8, 0xe0ebf6); }
  }
}

function art(rows: readonly string[], colors: Readonly<Record<string, number>>) {
  const p = painter(rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (c in colors) p.dot(x, y, colors[c]); }));
  return p.done();
}

/** 팻말: 이름은 이름표가 그 위에 뜬다. 발은 (12, 23) */
export const SIGN_ART = { w: 24, h: 24, x: 12, y: 23 } as const;
export function paintSign(look: LotLook, snow: boolean) {
  const board = look === 'mine' ? { a: 0xffe88a, b: 0xf2bd3c, c: 0xc98a1c } : look === 'other' ? { a: 0xd9a86c, b: 0xb9834b, c: 0x8d5c35 } : { a: 0xf3e6c4, b: 0xdcc79a, c: 0xb39a6c };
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
  ], { k: LINE, a: board.a, b: board.b, c: board.c, d: look === 'mine' ? 0x9a6412 : 0x6b4630, t: 0x8d5c35, w: 0xf9faf9, s: 0xd1dfee, g: snow ? 0xe0ebf6 : 0x70712b });
}

/** 내 땅 네 귀의 작은 깃발. 발은 (2, 19) */
export const FLAG_ART = { x: 2, y: 19 } as const;
export const paintFlag = () => art([
  '.kk.........', 'kyyk........', '.kkkkkk.....', '.kyyyyykkk..', '.kyyhhyyyykk', '.kyyyyyyyyyk', '.kyyyyyyykk.', '.koyyyykk...', '.kooookk....', '.kkkkk......',
  '.kt.........', '.kt.........', '.kt.........', '.kt.........', '.kt.........', '.kt.........', '.kt.........', '.kt.........', '.kt.........', '.kk.........',
], { k: LINE, y: 0xffd84d, h: 0xfff2a6, o: 0xc98a1c, t: 0xc8945a });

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

/** 정성이 오를 때 떠오르는 +2% */
export function paintPlus(percent: number) {
  const glyphs: Record<string, readonly string[]> = {
    '+': ['...', '.#.', '###', '.#.', '...'], '%': ['#..#', '..#.', '.##.', '.#..', '#..#'],
    0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'],
    3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'],
  };
  const cells: [number, number][] = [];
  let x = 1;
  for (const c of `+${percent}%`) {
    glyphs[c].forEach((row, y) => [...row].forEach((on, i) => { if (on === '#') cells.push([x + i, y + 1]); }));
    x += glyphs[c][0].length + 1;
  }
  const p = painter(x * 2, 14);
  const fill = (cx: number, cy: number, color: number) => { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.dot(cx * 2 + i, cy * 2 + j, color); };
  for (const [cx, cy] of cells) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) fill(cx + i, cy + j, LINE);
  for (const [cx, cy] of cells) fill(cx, cy, cy < 3 ? 0xfff2a6 : 0xffd84d);
  return p.done();
}
