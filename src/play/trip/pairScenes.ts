import type { Brush } from './forkScenes';
import type { Box } from './scenes';

/**
 * 둘이 함께 쓰는 필살기의 이펙트 여덟(2026-12-29). 두 사람의 지금 기술에서 쓰는 조각과 색을 섞고, 하나가 던지면 하나가 받는다.
 * scenes.ts의 casts, hits, helps에 같은 이름(기술의 id)으로 들어간다. CAST에 적은 때에 첫 터짐이 온다.
 * 적은 bed(발치의 낮은 띠) 위에서만 넓게 덮고, 우리에게 쓰는 것은 얼굴 칸의 높이에 머문다: 적을 가리지 않는다.
 */
export interface PairCast {
  /** 그림에서 왼쪽에 선 사람과 오른쪽에 선 사람의 칸 */
  two: [Box, Box];
  /** 우리 셋의 칸 */
  all: Box[];
  /** 때리는 수(규칙 표의 hits) */
  hits: number;
}
type Hue = readonly [number, number];
type Names = 'SILVER' | 'CREAM' | 'STEAM' | 'MOLTEN' | 'GLASS' | 'MINT' | 'NIGHT' | 'GOLD' | 'FROST' | 'HEMP' | 'FLAME' | 'IRON' | 'DUST' | 'DEEP' | 'DUSK';

/** 기술을 쓴 때부터 첫 터짐까지, 다음 터짐까지, 마지막 그림이 가장 커지는 때(ms) */
export const PAIR_CAST: Record<string, number> = { plate: 270, crack: 430, ridge: 260, shift: 330, morning: 230, splint: 330, lull: 470, kettle: 300 };
export const PAIR_GAP: Record<string, number> = { plate: 60, ridge: 85, lull: 60, kettle: 60 };
/** 부딪친 뒤, 이펙트가 시작될 때의 소리. 부딪칠 때의 소리는 모두 같다 */
export const PAIR_SOUND = { plate: 'sk_flame', crack: 'sk_forge', ridge: 'sk_meteor', shift: 'sk_aid', morning: 'sk_meal', splint: 'sk_anvil', lull: 'sk_chart', kettle: 'sk_cup' } as const;
/** 조용한 것: 멈춤과 흔들림이 작다 */
export const PAIR_SOFT = 'lull';

const GLINT = 0, SIX = 1, STREAK = 2, EMBER = 3, ICE = [6, 7], DROP = 10, BEAD = 11, CROSS = 23, SLIVER = 20;
const LINEN: Hue = [0xffffff, 0xb9c4d6];
const SCALE: Hue = [0xd6d2d6, 0x3c3438];
const REDHOT: Hue = [0xffd07a, 0xd42a0c];

export function pairScenes(k: Brush, hue: Record<Names, Hue>) {
  const { put, size, footOf, shade, spray, drift, gather, boom, wave, smoke, flare, fire, line } = k;
  const { SILVER, CREAM, STEAM, MOLTEN, GLASS, MINT, NIGHT, GOLD, FROST, HEMP, FLAME, IRON, DUST, DEEP, DUSK } = hue;
  let us: PairCast = { two: [{ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }], all: [], hits: 1 };
  /** 화면의 거리로 재는 너비 */
  const true1 = (w: number) => w / k.slim();
  /** 적들의 발치에 눕는 띠: 왼쪽 끝, 오른쪽 끝, 높이 */
  const bed = (t: Box[]) => {
    const { W, floor } = k.view();
    const a = Math.max(W * 0.04, Math.min(...t.map((b) => b.x - b.w / 2)) - 20);
    const z = Math.min(W * 0.96, Math.max(...t.map((b) => b.x + b.w / 2)) + 20);
    return { a, z, y: Math.min(floor - 6, Math.max(...t.map(footOf)) + 4) };
  };
  /** 얼굴 칸의 줄: 왼쪽 끝, 오른쪽 끝, 가운데 높이 */
  const row = () => {
    const [first, last] = [us.all[0], us.all.at(-1)!];
    return { a: first.x - first.w * 0.6, z: last.x + last.w * 0.6, y: first.y, h: first.h };
  };

  const casts: Brush['casts'] = {
    /** 붉게 단 쇠판이 깔리고, 그 위로 불이 옆으로 번진다 */
    plate(_c, t) {
      const { a, z, y } = bed(t);
      const h = Math.min(116, k.view().floor * 0.2);
      const flat = (u: number): [number, number] => [a + (z - a) * u, y + Math.sin(u * 3.1) * 5];
      line(MOLTEN, a + (z - a) * 0.12, y - h * 3, a + (z - a) * 0.16, y, 74, { ms: 230, wipe: 0.5 });
      put('gust', DEEP, { x: 0, y: 0, w: 60, h: true1(h * 1.5), ms: 1000, wait: 50, wipe: 0.16, a: 0.9, cover: 1, path: flat });
      put('lance', REDHOT, { x: 0, y: 0, w: 60, h: true1(h * 1.25), ms: 960, wait: 60, wipe: 0.17, cover: 1, path: flat });
      put('lance', MOLTEN, { x: 0, y: 0, w: 60, h: true1(h * 0.5), ms: 760, wait: 80, wipe: 0.2, cover: 0.5, path: flat });
      spray(12, [STREAK, EMBER], MOLTEN, a + (z - a) * 0.14, y - 8, { dir: -70, wide: 100, along: true, fast: [320, 900], g: 1300, wait: 60 });
      // 불은 팬이 있는 오른쪽에서 왼쪽으로 쓸고 간다
      const n = Math.max(4, Math.min(7, Math.round((z - a) / 120)));
      for (let i = 0; i < n; i++) fire(i % 2 ? FLAME : MOLTEN, z - ((i + 0.5) / n) * (z - a), y + 8, k.far(((z - a) / n) * 1.9), true1(Math.min(270, k.view().floor * 0.46) * (0.8 + (i % 3) * 0.14)), { wait: 170 + i * 42, ms: 620 });
      put('gust', FLAME, { x: 0, y: 0, w: 60, h: true1(h * 1.1), ms: 700, wait: 170, wipe: 0.45, a: 0.9, cover: 0.5, path: (u, q) => [z - (z - a) * u, y - h * 0.7 - Math.sin(u * 6 + q * 5) * h * 0.24] });
    },
    /** 적이 얼음에 갇혔다가 망치 한 방을 맞는다 */
    crack(_c, [b]) {
      const s = size(b);
      const y = footOf(b);
      const from = us.two[0];
      line(FROST, from.x, from.y - 40, b.x, b.y, 46, { ms: 190 });
      shade(b.x, b.y, s * 1.2, s * 1.2, { ms: 760, a: 0.6, hue: DEEP });
      put('ice', FROST, { x: b.x, y: y + 14, foot: 0.86, w: s * 1.6, h: Math.min(s * 2, b.h * 1.6), ms: 640, wait: 70, fade: [0, 0.08], cover: 0.85 });
      for (const i of [-1, 1]) put('ice', FROST, { x: b.x + i * s * 0.36, y: y + 18, foot: 0.86, w: s * 1, h: s * 1.15, ms: 580, wait: 120, turn: i * 15, fade: [0, 0.08], cover: 0.85 });
      gather(8, EMBER, MOLTEN, b.x + s * 0.42, b.y - s * 0.75, 120, 330);
      line(MOLTEN, b.x + s * 0.62, b.y - s * 1.05, b.x + s * 0.02, b.y - s * 0.02, 104, { wait: 330, ms: 230, wipe: 0.44 });
    },
    /** 밧줄이 비스듬히 걸리고, 별이 그 줄을 따라 미끄러진다 */
    ridge() {
      const at = rope();
      put('rope', DEEP, { x: 0, y: 0, w: 60, h: true1(54), ms: 1050, wipe: 0.16, a: 0.6, cover: 1, path: (u, q) => at(1 - u, q) });
      put('rope', HEMP, { x: 0, y: 0, w: 60, h: true1(46), ms: 1050, wipe: 0.16, cover: 0.95, path: (u, q) => at(1 - u, q) });
      flare(NIGHT, ...at(0.03, 1), 190, { wait: 90, ms: 380 });
      // 별은 때리는 수만큼: 하나가 줄 끝에 닿을 때마다 떨어진다(때림의 사이는 PAIR_GAP.ridge)
      for (let i = 0; i < us.hits; i++) {
        const [x, y] = at(0.02, 1);
        put('bits', i % 2 ? NIGHT : GOLD, { n: SIX, x, y, to: at(DROPS[i % 5], 1), bow: 26, w: 104, ms: 230, wait: 30 + i * PAIR_GAP.ridge, spin: 300, grow: [0.5, 1], fade: [0.1, 0.05], cover: 0.6 });
      }
    },
    /** 금빛 김과 푸른 약빛이 두 갈래로 돌아 우리 셋의 칸으로 스민다 */
    shift() {
      const { a, z, y, h } = row();
      const lift = y - h * 0.62;
      ([[us.two[0], GOLD, 0], [us.two[1], GLASS, Math.PI]] as const).forEach(([from, tint, turn], i) => {
        gather(6, i ? BEAD : GLINT, tint, from.x, from.y - 20, 90, 200);
        for (const wide of [1, 0.45]) put('gust', wide < 1 ? CREAM : tint, { x: 0, y: 0, w: 60, h: true1(74 * wide), ms: 900, wait: 60, wipe: 0.4, a: 0.95, cover: wide < 1 ? 0.3 : 0.85, path: (u, q) => {
          const v = i ? 1 - u : u;
          return [a + (z - a) * v, lift + Math.sin(v * Math.PI * 3 + turn + q * 2.4) * h * 0.3];
        } });
      });
    },
    /** 아래에서 불빛이 번지고 금빛 김이 쓸고 간다 */
    morning() {
      const { a, z, y, h } = row();
      const n = 5;
      for (let i = 0; i < n; i++) fire(i % 2 ? GOLD : FLAME, a + ((i + 0.5) / n) * (z - a), y + h * 0.56, k.far(((z - a) / n) * 1.8), true1(h * (i % 2 ? 0.95 : 1.15)), { wait: 40 + i * 34, ms: 680, a: 0.85 });
      put('gust', GOLD, { x: 0, y: 0, w: 60, h: true1(78), ms: 860, wait: 120, wipe: 0.42, cover: 0.7, path: (u, q) => [z - (z - a) * u, y - h * 0.5 + Math.sin(u * 4.4 + q * 3) * h * 0.2] });
      put('gust', STEAM, { x: 0, y: 0, w: 60, h: true1(46), ms: 860, wait: 170, wipe: 0.45, a: 0.8, cover: 0.5, path: (u, q) => [z - (z - a) * u, y - h * 0.66 + Math.sin(u * 4.4 + q * 3 + 0.8) * h * 0.2] });
    },
    /** 흰 붕대가 셋의 칸을 가로질러 감기며 쇠비늘로 바뀐다 */
    splint() {
      const { a, z, y, h } = row();
      const at = (u: number): [number, number] => [a + (z - a) * u, y + h * 0.1 + Math.sin(u * Math.PI * 2.2 + 0.5) * h * 0.16];
      for (const [tint, wide, wait] of [[DEEP, 74, 0], [LINEN, 58, 10], [LINEN, 40, 90]] as const) put('gust', tint, { x: 0, y: 0, w: 60, h: true1(wide), ms: 820, wait, wipe: 0.34, a: tint === DEEP ? 0.7 : 1, cover: 1, path: (u) => (wait > 50 ? [at(u)[0], at(1 - u)[1]] : at(u)) });
      const n = 9;
      for (let i = 0; i < n; i++) {
        const [x, y1] = at((i + 0.5) / n);
        put('shield', SCALE, { x, y: y1 + 4, w: k.far(((z - a) / n) * 1.75), h: k.far(((z - a) / n) * 2), ms: 760 - i * 16, wait: 170 + i * 34, turn: 90 + (i % 2 ? 7 : -7), grow: [1.5, 1], fade: [0.06, 0.3], cover: 1 });
        if (i % 2) put('bits', MOLTEN, { n: GLINT, x, y: y1 - 6, w: 46, ms: 260, wait: 190 + i * 34, spin: 120, grow: [0.4, 1.2], fade: [0, 0.6] });
      }
    },
    /** 별자리가 위에서 천천히 내려앉는다 */
    lull(_c, t) {
      const { W, floor } = k.view();
      const { a, z } = bed(t);
      const wide = Math.min(z - a, 620, W * 0.86);
      const mid = Math.max(wide / 2 + 14, Math.min(W - wide / 2 - 14, (a + z) / 2));
      const fall = floor * 0.3;
      const p = [[-0.5, 0.1], [-0.3, 0.25], [-0.09, 0.13], [0.12, 0.27], [0.31, 0.12], [0.5, 0.22], [0.02, 0.4]].map(([x, y]): [number, number] => [mid + x * wide, y * floor]);
      const sink = { vy: fall * 1.7, drag: 1.4, ms: 1080 };
      for (const i of [-1, 0, 1]) put('smoke', DUSK, { n: 3, x: mid + i * wide * 0.33, y: floor * 0.2, w: true1(wide * 0.52), h: true1(floor * 0.5), turn: i * 20, a: 0.5, grow: [0.9, 1.1], fade: [0.25, 0.5], cover: 1, ...sink });
      for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [3, 6]]) {
        const [[x, y], [x1, y1]] = [p[i], p[j]];
        put('lance', SILVER, { x: (x + x1) / 2, y: (y + y1) / 2, w: k.far(Math.hypot(x1 - x, y1 - y)), h: 34, turn: (Math.atan2(y1 - y, x1 - x) * 180) / Math.PI, a: 0.75, fade: [0.3, 0.45], ...sink });
      }
      p.forEach(([x, y], i) => put('bits', i % 2 ? GOLD : NIGHT, { n: i % 2 ? GLINT : SIX, x, y, w: i % 3 ? 96 : 132, spin: 22, grow: [0.4, 1], fade: [0.2, 0.45], ...sink }));
      // 의사의 약빛이 안개로 따라 내린다
      for (const i of [-1, 1]) smoke(MINT, mid + i * wide * 0.24, floor * 0.3, true1(wide * 0.36), { wait: 120, ms: 960, vy: fall * 0.8, a: 0.3, cover: 0.3 });
    },
    /** 별빛이 한 줄기로 쏟아져 발치에서 옆으로 번진다 */
    kettle(_c, t) {
      const { a, z, y } = bed(t);
      const x = z - (z - a) * 0.12;
      const top = Math.max(20, y - k.view().floor * 0.72);
      const pour = (u: number): [number, number] => [x + 90 * (1 - u) ** 2, top + (y - 14 - top) * u ** 1.5];
      put('gust', DEEP, { x: 0, y: 0, w: 60, h: true1(140), ms: 760, wipe: 0.3, a: 0.75, cover: 1, path: pour });
      put('gust', NIGHT, { x: 0, y: 0, w: 60, h: true1(122), ms: 760, wait: 10, wipe: 0.3, cover: 0.8, path: pour });
      put('gust', GOLD, { x: 0, y: 0, w: 60, h: true1(50), ms: 700, wait: 40, wipe: 0.3, cover: 0.3, path: pour });
      for (const [tint, h, up, wait] of [[DEEP, 160, 8, 190], [NIGHT, 142, 14, 200], [GOLD, 54, 26, 230]] as const) put('gust', tint, { x: 0, y: 0, w: 60, h: true1(h), ms: 760, wait, wipe: 0.36, a: tint === DEEP ? 0.75 : 1, cover: tint === GOLD ? 0.3 : 0.9, path: (u, q) => [z - (z - a) * u, y - up - Math.sin(u * 7 + q * 5) * 11] });
      drift(9, [GLINT, SIX], GOLD, { x: (a + z) / 2, y: y - 30, w: z - a, h: 60 }, { wait: 240, late: 260, vy: [-150, -40], big: [22, 50], ms: [420, 600] });
      flare(GOLD, x + 90, top, 210, { ms: 340 });
    },
  };

  /** 밧줄의 자리: 오른쪽 아래(탐험가)에서 왼쪽 위(별 관측가)로. u=0이 별이 떠나는 위쪽 끝 */
  const DROPS = [0.42, 0.62, 0.52, 0.74, 0.66];
  function rope() {
    const { W, floor } = k.view();
    return (u: number, q: number): [number, number] => [W * (0.05 + u * 0.9), floor * (0.07 + u * 0.3) + Math.sin(u * Math.PI) * floor * 0.07 + Math.sin(u * 9 + q * 16) * 5 * (1 - q)];
  }

  const hits: Brush['hits'] = {
    plate(b) {
      const s = size(b);
      const y = footOf(b);
      boom(FLAME, b.x, b.y + s * 0.1, s * 0.72);
      put('spray', MOLTEN, { x: b.x, y, w: s * 0.85, h: s * 0.8, foot: 0.95, ms: 420, grow: [0.6, 1.15], fade: [0, 0.5] });
      spray(9, [EMBER, STREAK], FLAME, b.x, y - 20, { dir: -90, wide: 110, along: true, fast: [300, 850], g: 700 });
    },
    crack(b) {
      const s = size(b);
      const y = footOf(b);
      put('crack', MOLTEN, { x: b.x, y: b.y + s * 0.04, w: s * 1.35, h: s * 0.6, turn: 58, ms: 420, grow: [0.8, 1.05], fade: [0, 0.4], cover: 0.8 });
      put('crack', MOLTEN, { x: b.x, y: b.y - s * 0.05, w: s * 1.15, h: s * 0.46, turn: -32, ms: 380, wait: 30, grow: [0.7, 1.05], fade: [0, 0.4], cover: 0.8 });
      boom(FROST, b.x, b.y, s * 1.3, { ms: 420 });
      boom(MOLTEN, b.x, b.y, s * 0.6, { ms: 300 });
      wave(FROST, b.x, y, s * 1.7, { wait: 50, ms: 520 });
      put('crest', DUST, { x: b.x, y, w: s * 1.5, ms: 480, wait: 40, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.8 });
      spray(26, [...ICE, SLIVER], FROST, b.x, b.y, { wait: 30, fast: [360, 1350], g: 1500, big: [34, 88], ms: [380, 620] });
      spray(12, [EMBER, STREAK], MOLTEN, b.x, b.y, { along: true, fast: [340, 1000], g: 900 });
    },
    ridge(b, n, last) {
      const s = size(b);
      const [x, y] = rope()(DROPS[n % 5], 1);
      const to: [number, number] = [b.x + ((n % 3) - 1) * b.w * 0.14, b.y + ((n % 2) - 0.4) * b.h * 0.16];
      const tint = n % 2 ? NIGHT : GOLD;
      put('comet', tint, { x, y, to, along: true, w: s * 0.95, h: s * 0.34, ms: 130, fade: [0, 0.05], cover: 0.7 });
      boom(tint, ...to, s * (last ? 1.25 : 0.8), { wait: 60, ms: 340 });
      spray(last ? 14 : 7, [GLINT, SIX, STREAK], tint, ...to, { wait: 60, fast: [240, 820], big: [18, 46], g: 700, ms: [280, 430] });
      if (!last) return;
      flare(GOLD, ...to, s * 1.35, { wait: 60, ms: 400 });
      wave(NIGHT, b.x, footOf(b), s * 1.8, { wait: 60, ms: 420 });
    },
    lull(b, n) {
      const s = size(b);
      put('halo', n % 2 ? MINT : NIGHT, { x: b.x, y: b.y - b.h * 0.2, w: s * 1.05, h: s * 0.54, ms: 520, spin: 30, vy: 90, grow: [1.25, 0.85], fade: [0.2, 0.6], a: 0.75, cover: 0.3 });
      drift(5, [GLINT, BEAD], n % 2 ? GLASS : GOLD, { ...b, y: b.y - b.h * 0.2, h: b.h * 0.5 }, { vy: [50, 120], late: 160, big: [24, 48], ms: [360, 480], spin: 20 });
    },
    kettle(b, _n, last) {
      const s = size(b);
      const y = footOf(b);
      put('splash', NIGHT, { x: b.x, y: y - s * 0.34, w: s * 1.05, h: s * 1.2, ms: 440, fade: [0, 0.3], cover: 0.8 });
      spray(6, [DROP, GLINT], GOLD, b.x, y - 20, { dir: -90, wide: 120, along: true, fast: [280, 780], g: 1200 });
      if (!last) return;
      us.all.forEach((h, i) => {
        for (let q = 0; q < 2; q++) put('bits', q ? NIGHT : GOLD, { n: q ? GLINT : BEAD, x: b.x + (q - 0.5) * 60, y: b.y, to: [h.x, h.y], bow: (i - 1) * 60 + (q ? 40 : -30), pull: true, w: q ? 44 : 34, ms: 330, wait: 40 + i * 30 + q * 40, fade: [0.1, 0.05] });
        flare(GOLD, h.x, h.y, 170, { wait: 370 + i * 30, ms: 280, a: 0.85 });
      });
    },
  };

  const each = (t: Box[], draw: (b: Box, i: number) => void) => t.forEach(draw);
  const helps: Brush['helps'] = {
    shift: (t) => each(t, (b, i) => {
      for (const [tint, flip] of [[GOLD, false], [GLASS, true]] as const) put('coil', tint, { x: b.x, y: footOf(b) + 4, foot: 0.95, w: b.w * 0.95, h: b.h * 1.25, ms: 640, wait: i * 60, flip, grow: [0.8, 1.04], fade: [0.12, 0.5], a: 0.9, cover: 0.5 });
      drift(5, [CROSS, GLINT], i % 2 ? GLASS : GOLD, b, { vy: [-150, -50], late: 120 + i * 40, ms: [380, 540] });
    }),
    morning: (t) => each(t, (b, i) => {
      flare(GOLD, b.x, b.y, 210, { wait: i * 50, ms: 420, a: 0.9 });
      smoke(STEAM, b.x, b.y - b.h * 0.2, 130, { wait: i * 50, ms: 700, vy: -90, a: 0.5, cover: 0.6 });
      drift(6, [EMBER, GLINT], i % 2 ? GOLD : FLAME, b, { vy: [-190, -70], late: 180, ms: [440, 700] });
    }),
    splint: (t) => each(t, (b, i) => {
      put('shield', IRON, { x: b.x, y: b.y, w: b.w * 1.25, h: b.h * 1.3, ms: 520, wait: 40 + i * 50, grow: [1.3, 1], fade: [0.12, 0.45], dry: 0.35, cover: 0.7 });
      spray(5, [STREAK, SLIVER], MOLTEN, b.x, b.y, { along: true, wait: 60 + i * 50, fast: [180, 520], g: 700, big: [16, 34], ms: [320, 520] });
    }),
  };

  return {
    casts,
    hits,
    helps,
    /** 쓴 두 사람과 우리 셋의 칸 */
    of(at: PairCast) {
      us = at;
    },
  };
}
