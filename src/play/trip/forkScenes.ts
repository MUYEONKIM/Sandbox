import type { TripGift } from '../../game/tripRules';
import { folkLooks } from './forkFolk';
import { toolLooks } from './forkTools';
import type { Art, Spark } from './vfx';
import type { Box } from './scenes';

/**
 * 기술의 갈래가 쓸 때 다르게 보이는 것(2026-12-29). 갈래마다 셋을 섞는다.
 * - 바탕: 본디 기술의 장면(scenes.ts의 casts, hits, helps)을 dye로 물들인다
 * - 대상이 바뀐 갈래: cast, hit, help를 새로 적는다. 한 적 → 모두면 첫 대에 한 번 크게 지나가고(over) 적마다 작게 터진다
 * - 표시 여덟의 층(signs): 마지막 한 대나 도움을 받은 사람에게 하나 덧붙는다. 하트와 방패는 쓴 사람에게 돌아온다
 * 큰 강화(fine)는 같은 모양에 표시의 층이 한 겹 많다. 새 갈래는 looks에 한 줄을 더한다(없으면 바탕과 표시만 보인다). 지역 동료의 갈래는 forkFolk.ts에 있다.
 */
export interface ForkOf {
  id: string;
  sign: NonNullable<TripGift['sign']>;
  fine: boolean;
  other?: boolean;
}
export type Hue = readonly [number, number];
type Piece = Omit<Spark, 'art' | 'hot' | 'cool'>;
export type Cast = (c: Box, t: Box[], ms: number) => void;
export type Hit = (b: Box, n: number, last: boolean) => void;
export type Help = (t: Box[]) => void;
interface Bits {
  dir?: number;
  wide?: number;
  fast?: [number, number];
  g?: number;
  big?: [number, number];
  ms?: [number, number];
  along?: boolean;
  wait?: number;
}
/** scenes.ts가 빌려주는 붓과 본디 장면 */
export interface Brush {
  view(): { W: number; H: number; floor: number };
  /** 지금 기술의 크기(배). 이미 알맞게 잰 조각은 이만큼 나누어 기술마다의 줄임을 되돌린다. 넓은 화면의 크기는 put이 따로 곱한다 */
  slim(): number;
  /** 두 점 사이를 잇는 조각의 길이: 줄이지 않고 그대로 닿는다 */
  far(w: number): number;
  /** 넓은 화면의 크기(배). 효과 층이 아니라 화면에 바로 놓는 그림에 곱한다 */
  lens(): number;
  put(art: Art, hue: Hue, s: Piece): void;
  size(b: Box): number;
  footOf(b: Box): number;
  shade(x: number, y: number, w: number, h: number, o?: { ms?: number; a?: number; wait?: number; hue?: Hue }): void;
  spray(n: number, bit: number | readonly number[], hue: Hue, x: number, y: number, o?: Bits): void;
  drift(n: number, bit: number | readonly number[], hue: Hue, b: Box, o?: { vy?: [number, number]; vx?: [number, number]; big?: [number, number]; ms?: [number, number]; late?: number; wait?: number; spin?: number; g?: number }): void;
  gather(n: number, bit: number, hue: Hue, x: number, y: number, r: number, ms: number): void;
  arc(n: number, hue: Hue, x: number, y: number, w: number, turn: number, o?: { wait?: number; tall?: number; flip?: boolean; ms?: number; bare?: boolean }): void;
  boom(hue: Hue, x: number, y: number, w: number, o?: { wait?: number; ms?: number; a?: number }): void;
  wave(hue: Hue, x: number, y: number, w: number, o?: { wait?: number; ms?: number; n?: number; a?: number }): void;
  smoke(hue: Hue, x: number, y: number, w: number, o?: { wait?: number; ms?: number; a?: number; vy?: number; vx?: number; cover?: number }): void;
  flare(hue: Hue, x: number, y: number, w: number, o?: { wait?: number; ms?: number; a?: number; spin?: number }): void;
  fire(hue: Hue, x: number, y: number, w: number, h: number, o?: { wait?: number; ms?: number; a?: number }): void;
  beam(n: number, hue: Hue, x: number, y: number, w: number, o?: { wait?: number; ms?: number; a?: number }): void;
  line(hue: Hue, x: number, y: number, tx: number, ty: number, h: number, o?: { wait?: number; ms?: number; wipe?: number; a?: number; art?: Art }): void;
  casts: Record<string, Cast>;
  hits: Record<string, Hit>;
  helps: Record<string, Help>;
}
export interface Look {
  /** 본디 색 → 갈래의 색 */
  dye?: Map<Hue, Hue>;
  cast?: Cast;
  hit?: Hit;
  help?: Help;
  /** 모든 적에게 넓어진 때림: 표시도 적마다 작게(칼과 바람은 한 번 넓게) 붙는다 */
  wide?: true;
  /** 장면 안에 표시의 그림이 이미 있다 */
  own?: true | 'both';
}

/** 갈래의 색: 밝은 곳과 그늘 */
const AZURE: Hue = [0xdcefff, 0x2c78e4];
const GORE: Hue = [0xffc4b0, 0xc8161e];
const HONEY: Hue = [0xfff0b0, 0xe09a1c];
const PLATE: Hue = [0xe6f6ff, 0x3f7fb4];
const THORN: Hue = [0xffe2d2, 0xb03c2a];
const VERDANT: Hue = [0xecffd6, 0x46a844];
const AQUA: Hue = [0xeaffff, 0x22a6c4];
const PURPLE: Hue = [0xf2e4ff, 0x7e48d0];
const CHERRY: Hue = [0xffe0a4, 0xd8240c];
const PEARL: Hue = [0xf6f4f0, 0xa8b0c4];
const IRONY: Hue = [0xf4f6fa, 0x7c8ca4];
const PLUMAGE: Hue = [0xffe8c4, 0x8e5a2c];
const TILE: Hue = [0xffd2b4, 0xc0412a];
const MURK: Hue = [0xc07a60, 0x4e1c18];
const SNOW: Hue = [0xffffff, 0x86a8d8];

/** bits 그림의 칸(scenes.ts와 같다) */
const GLINT = 0, SIX = 1, STREAK = 2, EMBER = 3, ROCK = [4, 5], ICE = [6, 7], DROP = 10, BEAD = 11, CURL = 13, FLAKE = 16, FEATHER = 17, PETAL = 18, SLIVER = 20, DOT = 22, CROSS = 23;

/** hue: scenes.ts에 있는 본디 색들 */
export function forkLooks(k: Brush, hue: Record<'SILVER' | 'CREAM' | 'COFFEE' | 'STEAM' | 'MOLTEN' | 'GLASS' | 'MINT' | 'NIGHT' | 'GOLD' | 'FROST' | 'HEMP' | 'FLAME' | 'IRON' | 'DUST' | 'LEAF' | 'DEEP' | 'DUSK' | 'SOIL', Hue>) {
  const { put, size, footOf, shade, spray, drift, gather, arc, boom, wave, smoke, flare, fire, beam, line, casts, hits, helps } = k;
  const { SILVER, CREAM, COFFEE, STEAM, MOLTEN, GLASS, MINT, NIGHT, GOLD, FROST, HEMP, FLAME, IRON, DUST, LEAF, DEEP, DUSK, SOIL } = hue;
  const dye = (...pairs: [Hue, Hue][]) => new Map(pairs);
  /** 지금 기술을 쓴 사람과 맞을 적들 */
  let me: Box = { x: 0, y: 0, w: 1, h: 1 };
  let aims: Box[] = [];

  /** 적들이 선 자리 전체 */
  const front = (): Box => {
    const a = Math.min(...aims.map((b) => b.x - b.w / 2));
    const z = Math.max(...aims.map((b) => b.x + b.w / 2));
    return { x: (a + z) / 2, y: aims.reduce((n, b) => n + b.y, 0) / aims.length, w: z - a, h: Math.max(...aims.map((b) => b.h)) };
  };
  /** 화면의 거리로 재는 너비 */
  const true1 = (w: number) => w / k.slim();
  /** 우리 앞, 들판의 아래 가운데 */
  const stage = () => {
    const { W, floor } = k.view();
    return { x: W / 2, y: floor * 0.74, z: Math.min(W * 0.5, floor * 0.62) };
  };
  /** 판 하나가 선다 */
  const plate = (tint: Hue, x: number, y: number, w: number, o: Partial<Piece> = {}) => put('shield', tint, { x, y, w, h: w * 1.15, ms: 560, grow: [1.3, 1], fade: [0.1, 0.45], dry: 0.35, cover: 0.85, ...o });
  /** 조각들이 b에서 to로 돌아온다 */
  const home = (n: number, bit: number, tint: Hue, b: Box, to: Box, o: { wait?: number; big?: number; ms?: number } = {}) => {
    // 휘어 돌아오는 줄기: 작은 조각만으로는 눈에 띄지 않는다
    for (let i = 0; i < (n > 9 ? 2 : 1); i++) line(tint, b.x + i * 40, b.y - i * 30, to.x, to.y, (o.big ?? 46) * 1.7, { wait: (o.wait ?? 90) + i * 70, ms: (o.ms ?? 460) + 140, wipe: 0.55, art: 'gust' });
    for (let i = 0; i < Math.ceil(n * 0.6); i++) {
      const w = (o.big ?? 46) * (0.75 + (i % 3) * 0.25);
      put('bits', tint, { n: bit, x: b.x + ((i * 0.37) % 1 - 0.5) * b.w * 0.6, y: b.y + ((i * 0.61) % 1 - 0.5) * b.h * 0.4, to: [to.x, to.y], pull: true, bow: (i % 2 ? 1 : -1) * (50 + i * 14), w: w * 1.5, h: w * 0.9, along: true, flip: bit === STREAK || bit === DROP, ms: (o.ms ?? 460) + i * 18, wait: (o.wait ?? 90) + i * 22, fade: [0.12, 0.06], cover: 0.9 });
    }
  };

  /** 표시 여덟의 층. b는 맞은 자리나 받은 사람, z는 크기 */
  const signs: Record<ForkOf['sign'], (b: Box, z: number, deep: boolean) => void> = {
    칼(b, z, deep) {
      for (let i = 0; i < (deep ? 2 : 1); i++) line(i ? CHERRY : [0xffffff, 0xd8dcea], b.x - z * (0.62 - i * 0.12), b.y + z * (0.5 + i * 0.12), b.x + z * (0.62 + i * 0.12), b.y - z * (0.5 - i * 0.12), z * 0.15, { wait: 90 + i * 60, ms: 420, wipe: 0.3 });
    },
    방패(b, z, deep) {
      plate(PLATE, b.x, b.y, z, { wait: 60 });
      if (deep) plate(PLATE, b.x, b.y, z * 1.22, { wait: 130, a: 0.6, cover: 0.3 });
    },
    불(b, z, deep) {
      for (const s of deep ? [-1, 0, 1] : [-1, 1]) fire(FLAME, b.x + s * z * 0.34, footOf(b) + 8, z * 0.5, z * (s ? 0.62 : 0.9), { wait: 130 + (s + 1) * 40, ms: 760 });
      spray(5, EMBER, FLAME, b.x, footOf(b) - 10, { wait: 160, dir: -90, wide: 80, fast: [140, 420], g: -160, ms: [500, 800] });
    },
    물방울(b, z, deep) {
      put('splash', AQUA, { x: b.x, y: b.y + z * 0.1, w: z * 0.95, h: z * 1.05, ms: 520, wait: 70, fade: [0, 0.25], cover: 0.8 });
      spray(deep ? 9 : 5, [DROP, BEAD], AQUA, b.x, b.y, { wait: 80, dir: -90, wide: 150, along: true, fast: [240, 620], g: 1300, big: [26, 46] });
    },
    별(b, z, deep) {
      flare(HONEY, b.x, b.y - z * 0.16, z * 0.95, { wait: 100, ms: 560, spin: 20 });
      for (let i = 0; i < (deep ? 4 : 3); i++) put('bits', HONEY, { n: i % 2 ? SIX : GLINT, x: b.x + Math.cos(i * 2.1 + 0.5) * z * 0.5, y: b.y - z * 0.16 + Math.sin(i * 2.1 + 0.5) * z * 0.42, w: z * 0.3, ms: 560, wait: 150 + i * 45, spin: 50, grow: [0.2, 1], fade: [0.15, 0.45] });
    },
    바람(b, z, deep) {
      for (let i = 0; i < (deep ? 3 : 2); i++) put('gust', i % 2 ? PEARL : [0xf0fff4, 0x58b48c], { x: b.x - z * 0.25, y: b.y + (i - 0.6) * z * 0.3, w: z * 1.5, h: z * 0.36, vx: z * 1.1, drag: 1.5, ms: 520, wait: 60 + i * 60, wipe: 0.4, turn: -8 + i * 7, cover: 0.8 });
    },
    하트(b, z, deep) {
      home(deep ? 11 : 7, BEAD, [0xffd8d0, 0xe03444], b, me);
      put('halo', [0xffe4dc, 0xe03444], { x: me.x, y: me.y, w: Math.max(150, z * 0.6), ms: 520, wait: 470, grow: [0.5, 1.15], fade: [0.1, 0.55] });
    },
    시계(b, z, deep) {
      for (let i = 0; i < (deep ? 3 : 2); i++) put('halo', PURPLE, { x: b.x, y: b.y, w: z * (1.05 + i * 0.3), ms: 780, wait: 50 + i * 90, spin: i % 2 ? 46 : -46, grow: [1.4, 0.62], fade: [0.15, 0.35], a: 0.95 - i * 0.15, cover: 0.85 });
    },
  };
  /** 쇳소리 나는 삼각형: 세 줄기가 한 점을 파고든다 */
  const wedge = (tint: Hue, b: Box, s: number) => {
    for (const a of [-150, 90, -30]) line(tint, b.x + Math.cos((a * Math.PI) / 180) * s * 0.95, b.y + Math.sin((a * Math.PI) / 180) * s * 0.95, b.x, b.y, s * 0.2, { ms: 320, wipe: 0.3 });
  };

  /** 별 관측가가 저에게서 별을 모은다: 별자리 대신 어스름만 내리고 별이 가운데로 온다 */
  const dusk: Cast = (c, _t, ms) => {
    const { x, y, z } = stage();
    shade(x, y - z * 0.2, z * 1.9, z * 1.2, { ms: 760, a: 0.55, hue: DUSK });
    put('halo', NIGHT, { x: c.x, y: c.y, w: 230, ms: 900, spin: 90, grow: [0.6, 1], fade: [0.15, 0.4] });
    gather(12, GLINT, GOLD, x, y - z * 0.2, z * 0.7, ms + 120);
  };

  const looks: Record<string, Look> = {
    // ── 나 ──
    cut_a: {
      wide: true,
      own: true,
      cast(c, t, ms) {
        const f = front();
        line(AZURE, c.x, c.y - c.h * 0.4, f.x - f.w * 0.55, f.y, 46, { ms: ms + 110, wipe: 0.5 });
        void t;
      },
      hit(b, n) {
        const s = size(b);
        if (!n) {
          const f = front();
          const w = true1(Math.min(f.w * 1.22, k.view().W * 1.05));
          shade(f.x, f.y, w * 0.8, s * 0.7, { ms: 360, a: 0.4, hue: DEEP });
          arc(0, AZURE, f.x, f.y - s * 0.02, w, -5, { tall: 0.24, ms: 440 });
          line([0xffffff, 0x8cc4ff], f.x - f.w * 0.62, f.y + s * 0.16, f.x + f.w * 0.62, f.y + s * 0.02, s * 0.15, { wait: 80, ms: 420, wipe: 0.4 });
          spray(9, [STREAK, SLIVER], AZURE, f.x + f.w * 0.3, f.y, { dir: -6, wide: 40, along: true });
        }
        boom(AZURE, b.x, b.y, s * 0.46, { ms: 300 });
        spray(4, STREAK, AZURE, b.x, b.y, { dir: -8, wide: 60, along: true });
      },
    },
    cut_b: { dye: dye([SILVER, GORE]) },
    flurry_a: {
      dye: dye([SILVER, HONEY]),
      own: true,
      hit(b, n, last) {
        hits.flurry(b, n, false);
        if (!last) return;
        const f = true1(Math.min(k.view().W, k.view().floor * 1.05) * 0.8);
        shade(b.x, b.y, f * 0.9, f * 0.75, { ms: 520, a: 0.6, hue: DEEP });
        // 가는 칼자국 둘이 엇갈리고, 만난 자리에 별이 맺힌다
        for (const m of [1, -1]) line([0xffffff, 0xf0a824], b.x - m * f * 0.46, b.y - f * 0.36, b.x + m * f * 0.46, b.y + f * 0.36, f * 0.14, { wait: m > 0 ? 30 : 90, ms: 560, wipe: 0.22 });
        flare(HONEY, b.x, b.y, f * 0.62, { wait: 130, ms: 640, spin: 24 });
        put('star', HONEY, { x: b.x, y: b.y, w: f * 0.34, h: f * 0.34, ms: 620, wait: 150, grow: [0.3, 1], fade: [0.05, 0.4] });
        for (let i = 0; i < 6; i++) put('bits', HONEY, { n: i % 2 ? SIX : GLINT, x: b.x + Math.cos(i * 1.05) * f * 0.34, y: b.y + Math.sin(i * 1.05) * f * 0.3, w: 84, ms: 560, wait: 170 + i * 30, spin: 50, grow: [0.2, 1], fade: [0.15, 0.45] });
        spray(16, [STREAK, SLIVER], HONEY, b.x, b.y, { wait: 100, fast: [420, 1300], along: true });
      },
    },
    flurry_b: {
      dye: dye([SILVER, PLATE]),
      own: true,
      hit(b, n, last) {
        hits.flurry(b, n, false);
        if (!last) return;
        const { x, y, z } = stage();
        shade(x, y, z * 1.5, z * 0.8, { ms: 560, a: 0.55, hue: DEEP });
        for (let i = 0; i < 3; i++) arc(2, SILVER, x, y - (i - 1) * z * 0.2, true1(z * 1.5), (i - 1) * 9, { wait: 50 + i * 55, tall: 0.2, ms: 560, flip: i === 1, bare: true });
        plate(PLATE, x, y, true1(z * 0.6), { wait: 170, ms: 640 });
      },
    },
    stand_a: {
      dye: dye([SILVER, THORN]),
      own: true,
      help(t) {
        helps.stand(t);
        const { W, floor } = k.view();
        const n = Math.max(5, Math.round(W / 130));
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n - 0.5;
          line([0xffffff, 0xd84a34], W * (0.5 + u), floor + 16, W * (0.5 + u * 1.16), floor * (0.42 + Math.abs(u) * 0.26 + (i % 2) * 0.08), 54, { wait: 110 + i * 22, ms: 560, wipe: 0.24 });
        }
      },
    },
    stand_b: {
      own: true,
      help(t) {
        const { W, floor } = k.view();
        const { y, z } = stage();
        wave(AZURE, W / 2, floor + 8, true1(W * 1.05), { ms: 640 });
        shade(W / 2, y, true1(W * 0.6), true1(z * 0.7), { ms: 620, a: 0.45, hue: DEEP });
        // 가운데에서 양옆으로 판이 펼쳐진다
        [0, -1, 1].forEach((s, i) => put('shield', i ? PLATE : AZURE, { x: W / 2, y, to: [W / 2 + s * Math.min(W * 0.29, z * 1.1), y + (s ? z * 0.05 : 0)], w: true1(z * (s ? 0.6 : 0.72)), h: true1(z * (s ? 0.69 : 0.83)), ms: 800, wait: i ? 60 : 0, turn: s * 7, grow: [0.6, 1], fade: [0.06, 0.4], dry: 0.35, cover: 0.85 }));
        t.forEach((b, i) => plate(PLATE, b.x, b.y, 140, { wait: 160 + i * 50 }));
        drift(8, [GLINT, SLIVER], AZURE, { x: W / 2, y, w: W * 0.9, h: floor * 0.3 }, { vy: [-300, -120] });
      },
    },
    parry_a: {
      own: true,
      help() {
        const { W, floor } = k.view();
        const { x, y, z } = stage();
        shade(x, y, z * 1.4, z, { ms: 620, a: 0.55 });
        // 붉은 선들이 검으로 모여 튕긴다
        for (let i = 0; i < 6; i++) line(GORE, W * (0.06 + i * 0.176), floor * (0.1 + (i % 2) * 0.12), x, y, 40, { wait: i * 16, ms: 330, wipe: 0.5 });
        arc(0, GORE, x, y, true1(z * 1.05), -40, { wait: 170, tall: 0.24, ms: 460, bare: true });
        arc(0, SILVER, x, y, true1(z * 1.05), 40, { wait: 210, tall: 0.24, ms: 460, flip: true, bare: true });
        boom(GORE, x, y, true1(z * 0.55), { wait: 170 });
        spray(18, [STREAK, SLIVER], GORE, x, y, { wait: 180, dir: -90, wide: 210, along: true, fast: [380, 1050], g: 500 });
        wave(GORE, x, floor + 6, true1(W * 0.9), { wait: 170, ms: 560 });
      },
    },
    parry_b: {
      dye: dye([SILVER, VERDANT]),
      own: true,
      help() {
        const { W, floor } = k.view();
        const { x, y, z } = stage();
        wave(VERDANT, x, floor + 6, true1(W * 0.95), { ms: 700 });
        for (let i = 0; i < 3; i++) put('halo', i % 2 ? LEAF : VERDANT, { x, y, w: true1(z * (0.5 + i * 0.22)), ms: 820, wait: i * 80, spin: i % 2 ? -70 : 70, grow: [0.35, 1], fade: [0.08, 0.45], a: 0.95 - i * 0.15, cover: 0.85 });
        put('coil', VERDANT, { x, y: floor + 12, foot: 0.95, w: true1(z * 0.5), h: true1(z * 0.95), ms: 820, wait: 60, grow: [0.75, 1.05], fade: [0.12, 0.45] });
        line(SILVER, x, floor + 10, x, y - z * 0.5, 46, { ms: 700, wipe: 0.25 });
        home(7, BEAD, VERDANT, { x, y, w: z, h: z * 0.6 }, me, { wait: 240 });
        drift(8, [PETAL, CROSS], VERDANT, { x, y, w: z * 1.3, h: z * 0.7 }, { vy: [-220, -80], wait: 80 });
      },
    },
    // ── 매니저님 ──
    pour_a: {
      wide: true,
      cast(c, t, ms) {
        gather(5, DROP, AQUA, c.x, c.y - 20, 90, ms);
        // 부채꼴로 뿌려진다
        for (const b of t) line(AQUA, c.x, c.y - 40, b.x, b.y, 54, { ms: ms + 160, wipe: 0.55, art: 'gust' });
      },
      hit(b, n) {
        const s = size(b);
        if (!n) shade(front().x, front().y, true1(front().w * 0.8), s, { ms: 560, a: 0.45, hue: DEEP });
        put('splash', PEARL, { x: b.x, y: b.y + s * 0.05, w: s * 0.92, h: s, ms: 480, fade: [0, 0.2], cover: 0.75 });
        spray(6, [DROP, BEAD], AQUA, b.x, b.y, { dir: -90, wide: 210, along: true, g: 1500 });
      },
    },
    pour_b: {
      dye: dye([CREAM, AQUA], [STEAM, PEARL]),
      cast(c, t, ms) {
        const b = t[0] ?? stage();
        gather(6, DROP, AQUA, c.x, c.y - 20, 90, ms * 0.7);
        for (const s of [-1, 1]) line(s > 0 ? AQUA : PEARL, c.x + s * 8, c.y - 40, b.x + s * 8, b.y, 60, { ms: ms + 260, wipe: 0.42, art: 'lance' });
      },
      hit(b) {
        const s = size(b);
        shade(b.x, b.y, s * 1.2, s, { ms: 520, a: 0.55, hue: DEEP });
        boom(AQUA, b.x, b.y, s * 0.9);
        put('splash', PEARL, { x: b.x, y: b.y - s * 0.1, w: s * 0.95, h: s * 0.8, ms: 460, fade: [0, 0.2], cover: 0.7 });
        spray(14, [DROP, STREAK], AQUA, b.x, b.y, { dir: -90, wide: 130, along: true, fast: [380, 980], g: 1300 });
      },
    },
    shot_a: {
      help(t) {
        const { W, floor } = k.view();
        wave(COFFEE, W / 2, floor + 4, true1(W), { ms: 640 });
        // 갈색 고리가 머리 위를 차례로 돈다
        t.forEach((b, i) => {
          const y = b.y - b.h * 0.5;
          for (let j = 0; j < 2; j++) put('ring', j ? GOLD : COFFEE, { n: j, x: b.x, y: y - 26 - j * 30, w: 330 - j * 60, h: 100, ms: 700, wait: i * 110 + j * 50, grow: [0.45, 1], fade: [0.05, 0.45], cover: 0.9 });
          smoke(STEAM, b.x, y - 30, 190, { wait: i * 110, ms: 760, vy: -150, a: 0.45 });
          spray(6, [DROP, BEAD], COFFEE, b.x, y, { wait: i * 110, dir: -90, wide: 120, along: true, fast: [260, 700], g: 1300 });
        });
        if (t.length > 1) line(COFFEE, t[0].x - 60, t[0].y - t[0].h * 0.62, t[t.length - 1].x + 60, t[0].y - t[0].h * 0.62, 70, { ms: 720, wipe: 0.6, art: 'gust' });
      },
    },
    shot_b: {
      dye: dye([COFFEE, CREAM], [GOLD, PEARL]),
      help(t) {
        helps.shot(t);
        const { x, y, z } = stage();
        for (let i = 0; i < 3; i++) put('halo', i ? CREAM : PEARL, { x, y, w: true1(z * (0.4 + i * 0.16)), ms: 620, wait: 140 + i * 60, grow: [1.4, 1], fade: [0.12, 0.4], cover: 0.9 });
      },
    },
    cup_a: {
      help(t) {
        const { W, floor } = k.view();
        // 주황 물결이 셋의 발밑으로 번진다
        for (let i = 0; i < 4; i++) wave(i % 2 ? GOLD : FLAME, W / 2, floor + 6 - i * 10, true1(W * (0.6 + i * 0.22)), { wait: i * 100, ms: 820, n: i % 2, a: 1 - i * 0.12 });
        put('crest', FLAME, { x: W / 2, y: floor - 6, w: true1(W * 0.95), ms: 760, wait: 80, grow: [0.4, 1.05], fade: [0.05, 0.5], cover: 0.8 });
        t.forEach((b, i) => {
          put('coil', GOLD, { x: b.x, y: footOf(b) + 10, foot: 0.95, w: b.w * 1.3, h: b.h * 2.1, ms: 900, wait: 90 + i * 90, grow: [0.75, 1.05], fade: [0.15, 0.5], cover: 0.8 });
          flare(FLAME, b.x, b.y - b.h * 0.3, 230, { wait: 120 + i * 90, ms: 520, a: 0.9 });
          smoke(STEAM, b.x, b.y - b.h * 0.7, 180, { wait: 140 + i * 90, ms: 900, vy: -170, a: 0.4 });
        });
        drift(20, [PETAL, FEATHER, GLINT], FLAME, { x: W / 2, y: floor * 0.75, w: W, h: floor * 0.5 }, { late: 380 });
      },
    },
    cup_b: {
      dye: dye([CREAM, HONEY], [STEAM, HONEY], [GOLD, HONEY]),
      cast(c, t, ms) {
        const b = t[0] ?? c;
        gather(10, DROP, HONEY, b.x, b.y, 200, ms);
        // 꿀방울이 천천히 내려앉는다
        const { x, y, z } = stage();
        for (let i = 0; i < 5; i++) put('bits', HONEY, { n: BEAD, x: x + (i - 2) * z * 0.2, y: y - z * 0.9 - (i % 2) * 40, to: [x + (i - 2) * z * 0.16, y + z * 0.18], pull: true, w: 88 - Math.abs(i - 2) * 14, ms: ms + 160, wait: i * 40, fade: [0.2, 0.05], cover: 0.95 });
      },
      help(t) {
        const { x, y, z } = stage();
        const b = t[0];
        shade(x, y, z * 1.2, z * 0.9, { ms: 760, a: 0.5 });
        put('splash', HONEY, { x, y, w: true1(z * 1.05), h: true1(z), ms: 720, fade: [0, 0.3], cover: 0.95 });
        flare(HONEY, x, y - z * 0.1, true1(z * 0.8), { wait: 160, ms: 640 });
        beam(0, HONEY, b.x, footOf(b) + 20, Math.max(220, b.w * 2), { ms: 980, a: 0.75 });
        spray(18, [BEAD, DROP], HONEY, x, y, { dir: -90, wide: 160, along: true, fast: [240, 760], g: 900, big: [30, 64], ms: [600, 1000] });
      },
    },
    steam_a: {
      wide: true,
      cast(c, t, ms) {
        gather(7, CURL, TILE, c.x, c.y - 20, 110, ms);
        const f = front();
        for (let i = 0; i < 3; i++) line(i % 2 ? CHERRY : TILE, c.x, c.y - 50, f.x + (i - 1) * f.w * 0.42, f.y + 30, 90, { wait: i * 24, ms: ms + 220, wipe: 0.5, art: 'gust' });
        void t;
      },
      hit(b, n) {
        const s = size(b);
        const f = front();
        if (!n) {
          shade(f.x, f.y + s * 0.15, true1(f.w * 0.85), s * 1.05, { ms: 700, a: 0.55 });
          put('gust', CHERRY, { x: f.x, y: f.y + s * 0.2, w: true1(f.w * 1.15), h: s * 0.55, ms: 720, wipe: 0.36, cover: 0.85 });
        }
        smoke(TILE, b.x, b.y + s * 0.12, s * 0.95, { ms: 820, vy: -130, a: 0.85, cover: 0.9 });
        boom(CHERRY, b.x, b.y, s * 0.7);
        spray(6, [EMBER, CURL], CHERRY, b.x, b.y, { dir: -90, wide: 150, fast: [220, 700], g: -200 });
      },
    },
    steam_b: {
      dye: dye([CREAM, PEARL], [STEAM, SNOW]),
      hit(b) {
        const s = size(b);
        shade(b.x, b.y, s * 1.4, s * 1.2, { ms: 640, a: 0.6, hue: DUSK });
        for (let i = 0; i < 3; i++) smoke(PEARL, b.x + (i - 1) * s * 0.34, b.y + (i % 2) * s * 0.16, s * 0.72, { wait: i * 40, ms: 900, vy: -30, vx: (1 - i) * 50, a: 0.7, cover: 0.85 });
        // 김이 손에 휘감긴다
        put('gust', SNOW, { x: 0, y: 0, w: s * 0.26, ms: 840, wait: 60, wipe: 0.45, cover: 0.9, path: (u) => [b.x + Math.cos(u * 7) * b.w * (0.5 - u * 0.14), b.y + s * (0.26 - u * 0.3) + Math.sin(u * 7) * s * 0.12] });
        spray(8, [BEAD, CURL], PEARL, b.x, b.y, { fast: [160, 480], g: -60 });
      },
    },
    // ── 대장장이 ──
    hammer_a: {
      hit(b) {
        const s = size(b);
        const y = footOf(b);
        shade(b.x, y - s * 0.3, s * 1.4, s * 1.1, { a: 0.7 });
        boom(FLAME, b.x, y - s * 0.2, s * 0.8);
        put('crest', DUST, { x: b.x, y: y - 6, w: s * 1.7, ms: 520, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.8 });
        // 망치 아래에서 불티가 부채꼴로 튀고, 떨어진 자리마다 작은 불이 붙는다
        for (let i = 0; i < 5; i++) line(FLAME, b.x, y - 10, b.x + (i - 2) * s * 0.42, y - s * (0.95 - Math.abs(i - 2) * 0.24), s * 0.13, { ms: 420, wipe: 0.45, art: 'comet' });
        for (const m of [-1, 1]) fire(CHERRY, b.x + m * s * 0.72, y + 12, s * 0.5, s * 0.55, { wait: 170, ms: 720 });
        spray(18, [EMBER, DOT], FLAME, b.x, y - 10, { dir: -90, wide: 150, fast: [420, 1150], g: 1500, big: [16, 36], ms: [520, 900] });
      },
    },
    hammer_b: {
      dye: dye([MOLTEN, HONEY]),
      hit(b, n, last) {
        hits.hammer(b, n, last);
        const s = size(b);
        // 금이 몸을 따라 세로로 갈라진다
        put('crack', HONEY, { x: b.x, y: b.y - s * 0.05, w: s * 1.25, h: s * 0.34, turn: 82, ms: 720, wait: 50, grow: [0.5, 1.05], fade: [0, 0.5], cover: 0.9 });
      },
    },
    forge_a: {
      dye: dye([MOLTEN, TILE]),
      own: true,
      hit(b, n, last) {
        const s = size(b);
        const side = n % 2 ? -1 : 1;
        shade(b.x, b.y, s * 1.7, s * 1.5, { ms: 460, a: 0.6 });
        // 두 줄의 쇳빛이 번갈아 떨어진다
        put('comet', MOLTEN, { x: b.x + side * s * 1.1, y: b.y - s * 1.2, to: [b.x, b.y + s * 0.1], along: true, pull: false, w: s * 1.7, h: s * 0.62, ms: 230, fade: [0, 0.1], cover: 0.8 });
        line([0xffffff, 0xff7a30], b.x + side * s * 0.85, b.y - s * 0.85, b.x - side * s * 0.6, b.y + s * 0.62, s * 0.24, { wait: 40, ms: 480, wipe: 0.25 });
        boom(MOLTEN, b.x, b.y + s * 0.08, s * 1.25, { wait: 40, ms: 420 });
        spray(18, [STREAK, EMBER], MOLTEN, b.x, b.y, { wait: 40, dir: -90 - side * 40, wide: 120, along: true, fast: [420, 1250], g: 900 });
        if (!last) return;
        put('crack', MOLTEN, { x: b.x, y: footOf(b) + 8, w: s * 2.6, h: s * 0.6, ms: 900, wait: 40, grow: [0.5, 1], fade: [0, 0.5], dry: 0.6, cover: 0.85 });
        wave(MOLTEN, b.x, footOf(b), s * 2.6, { wait: 40, ms: 600 });
      },
    },
    forge_b: {
      hit(b) {
        const s = size(b);
        const y = footOf(b);
        shade(b.x, b.y, s * 1.8, s * 1.7, { ms: 620, a: 0.65 });
        // 달군 쇠가 꽂히고, 그 끝의 불이 적의 몸에 남는다
        line(MOLTEN, b.x + s * 1.15, b.y - s * 1.05, b.x, b.y + s * 0.1, s * 0.34, { ms: 520, wipe: 0.2 });
        boom(MOLTEN, b.x, b.y + s * 0.1, s * 1.1, { wait: 30, ms: 400 });
        put('coil', CHERRY, { x: b.x, y: y + 14, foot: 0.95, w: s * 1.15, h: Math.min(y, b.h * 1.25), ms: 960, wait: 60, grow: [0.8, 1.05], fade: [0.08, 0.35], cover: 0.8 });
        for (const m of [-1, 0, 1]) fire(CHERRY, b.x + m * s * 0.42, y + 16, s * (m ? 0.72 : 1), Math.min(y, b.h * (m ? 0.75 : 1.2)), { wait: 80 + Math.abs(m) * 50, ms: 960 });
        wave(MOLTEN, b.x, y, s * 2.2, { ms: 620 });
        spray(24, [STREAK, EMBER], MOLTEN, b.x, b.y, { along: true, fast: [400, 1300], g: 500, ms: [500, 950] });
      },
    },
    anvil_a: {
      dye: dye([MOLTEN, HONEY]),
      help(t) {
        const { floor } = k.view();
        const { x, y, z } = stage();
        shade(x, y + z * 0.1, z * 1.2, z * 0.8, { ms: 620, a: 0.55 });
        boom(HONEY, x, y + z * 0.12, true1(z * 0.6));
        // 울림이 금빛 고리로 겹쳐 퍼진다
        for (let i = 0; i < 4; i++) put('ring', i % 2 ? GOLD : HONEY, { n: i % 2, x, y: Math.min(floor - 20, y + z * 0.14), w: true1(z * (0.7 + i * 0.42)), h: true1(z * (0.24 + i * 0.13)), ms: 720, wait: i * 90, grow: [0.45, 1.05], fade: [0.05, 0.45], cover: 0.85 });
        spray(10, [STREAK, GLINT], HONEY, x, y + z * 0.1, { dir: -90, wide: 160, along: true, fast: [300, 850], g: 900 });
        for (const b of t) plate(HONEY, b.x, b.y, 140, { wait: 160 });
      },
    },
    anvil_b: {
      own: true,
      help(t) {
        const { floor } = k.view();
        const { x, y, z } = stage();
        const b = t[0];
        shade(x, y, z * 1.1, z, { ms: 700, a: 0.55 });
        // 철판 세 장이 한곳에 포개진다
        for (let i = 0; i < 3; i++) {
          put('shield', i === 1 ? MOLTEN : IRONY, { x: x + (i - 1) * z * 1.1, y: y - z * 0.3, to: [x + (i - 1) * z * 0.09, y], w: true1(z * (0.6 + i * 0.06)), h: true1(z * (0.7 + i * 0.07)), ms: 860 - i * 60, wait: i * 90, grow: [1.25, 1], fade: [0.05, 0.35], dry: 0.3, cover: 0.95 });
          boom(MOLTEN, x + (i - 1) * z * 0.12, y, true1(z * 0.42), { wait: 90 + i * 90, ms: 280 });
        }
        spray(14, [STREAK, EMBER], MOLTEN, x, y, { wait: 260, dir: -90, wide: 200, along: true, fast: [300, 850], g: 1100 });
        wave(IRON, x, floor + 4, true1(z * 1.7), { wait: 270, ms: 560 });
        for (let i = 0; i < 2; i++) plate(i ? MOLTEN : IRONY, b.x, b.y, 150 + i * 30, { wait: 200 + i * 80 });
      },
    },
    ram_a: {
      wide: true,
      cast(c, _t, ms) {
        const f = front();
        line(IRONY, c.x, c.y - c.h * 0.4, f.x - f.w * 0.5, footOf(f), 80, { ms: ms + 90, wipe: 0.5 });
      },
      hit(b, n) {
        const s = size(b);
        const f = front();
        if (!n) {
          const w = true1(Math.min(f.w * 1.2, k.view().W));
          arc(2, IRONY, f.x, f.y + s * 0.18, w, 3, { tall: 0.3, ms: 460 });
          put('crest', DUST, { x: f.x, y: footOf(f), w: w * 0.95, ms: 600, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.85 });
          spray(8, ROCK, DUST, f.x, footOf(f), { dir: -60, wide: 90, fast: [300, 800], g: 1700 });
        }
        boom(IRONY, b.x, b.y, s * 0.6);
        spray(4, STREAK, IRONY, b.x, b.y, { dir: -20, wide: 80, along: true });
      },
    },
    ram_b: {
      dye: dye([MOLTEN, IRONY]),
      hit(b, _n, last) {
        const s = size(b);
        shade(b.x, b.y, s * 1.3, s * 1.2, { a: 0.6 });
        wedge(IRONY, b, s);
        boom(IRONY, b.x, b.y, s * 0.95, { wait: 50 });
        put('crack', AZURE, { x: b.x, y: b.y, w: s * 1.2, h: s * 0.4, turn: -30, wait: 60, ms: 620, grow: [0.5, 1.05], fade: [0, 0.5], cover: 0.85 });
        spray(16, [STREAK, SLIVER], IRONY, b.x, b.y, { wait: 50, along: true, fast: [340, 1000] });
        if (last) put('crest', DUST, { x: b.x, y: footOf(b), w: s * 1.5, ms: 520, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.8 });
      },
    },
    // ── 의사 ──
    point_a: {
      wide: true,
      cast(c, t, ms) {
        t.forEach((b, i) => {
          put('halo', GLASS, { x: b.x, y: b.y - b.h * 0.1, w: size(b) * 0.6, ms: ms + 200, spin: -140, grow: [1.6, 0.6], fade: [0.25, 0.3] });
          line(GLASS, c.x, c.y - 30, b.x, b.y - b.h * 0.1, 34, { wait: i * 24, ms: ms + 40, wipe: 0.4 });
        });
      },
      hit(b, n) {
        const s = size(b);
        const y = b.y - b.h * 0.1;
        if (!n) shade(front().x, y, true1(front().w * 0.7), s * 0.9, { ms: 460, a: 0.45, hue: DEEP });
        // 십자가가 적마다 켜진다
        for (const turn of [0, 90]) put('lance', MINT, { x: b.x, y, w: s * 0.95, h: s * 0.17, turn, ms: 560, grow: [0.3, 1], fade: [0, 0.45] });
        boom(GLASS, b.x, y, s * 0.42, { ms: 280 });
        spray(4, [GLINT, SLIVER], GLASS, b.x, y, { fast: [200, 560], g: 200 });
      },
    },
    point_b: {
      dye: dye([GLASS, PURPLE]),
      hit(b, n, last) {
        hits.point(b, n, last);
        const s = size(b);
        // 맥박선이 점점 낮아진다
const pulse = [[-0.85, 0], [-0.5, 0], [-0.34, -0.42], [-0.16, 0.34], [0.02, -0.22], [0.2, 0.12], [0.85, 0.02]].map(([x, y]) => [b.x + x * s, b.y - b.h * 0.1 + y * s]);
        for (let i = 1; i < pulse.length; i++) line([0xffffff, 0xb088f0], pulse[i - 1][0], pulse[i - 1][1], pulse[i][0], pulse[i][1], s * 0.11, { wait: 30 + i * 45, ms: 700 - i * 30, wipe: 0.2 });
      },
    },
    dose_a: {
      wide: true,
      dye: dye([GLASS, PURPLE], [MINT, PURPLE]),
      hit(b, n) {
        const s = size(b);
        const f = front();
        if (!n) {
          shade(f.x, f.y, true1(f.w * 0.8), s * 1.3, { ms: 800, a: 0.6, hue: DUSK });
          for (const m of [-1, 1]) smoke(PURPLE, f.x + m * f.w * 0.24, f.y + s * 0.1, true1(f.w * 0.42), { wait: 40, ms: 980, vx: m * 90, vy: -30, a: 0.55, cover: 0.85 });
          drift(12, [BEAD, DROP], PURPLE, { x: f.x, y: f.y, w: f.w, h: f.h * 0.8 }, { wait: 100, late: 260 });
        }
        put('splash', PURPLE, { x: b.x, y: b.y, w: s * 1.15, h: s * 1.2, ms: 560, fade: [0, 0.25], cover: 0.85 });
        spray(8, [DROP, BEAD], PURPLE, b.x, b.y, { along: true, fast: [280, 900], g: 900, big: [24, 54] });
      },
    },
    dose_b: {
      dye: dye([GLASS, PURPLE], [MINT, PURPLE]),
      hit(b) {
        const s = size(b);
        shade(b.x, b.y, s * 1.7, s * 1.6, { ms: 900, a: 0.65, hue: DUSK });
        boom(PURPLE, b.x, b.y, s * 0.95, { ms: 340 });
        put('splash', PURPLE, { x: b.x, y: b.y, w: s * 1.2, h: s * 1.25, ms: 560, fade: [0, 0.25], cover: 0.85 });
        for (let i = 0; i < 3; i++) put('foe', PURPLE, { n: 3, x: b.x, y: b.y, w: s * (1.5 + i * 0.3), h: s * (1.5 + i * 0.3), ms: 760, wait: 60 + i * 80, turn: i * 40, grow: [1.35, 0.45], fade: [0.1, 0.25], a: 0.9 - i * 0.2, cover: 0.85 });
        for (const m of [-1, 1]) smoke(PURPLE, b.x + m * s * 0.3, b.y + s * 0.2, s * 0.8, { wait: 80, ms: 860, vx: -m * 40, a: 0.5 });
        spray(18, [BEAD, SLIVER], PURPLE, b.x, b.y, { fast: [260, 820], g: 700 });
      },
    },
    aid_a: {
      dye: dye([LEAF, PEARL]),
      help(t) {
        helps.aid(t);
        const b = t[0];
        const { x, y, z } = stage();
        // 흰 띠가 두 바퀴 감긴다
        for (const [q, w] of [[{ x, y }, z * 0.95], [b, b.w * 1.35]] as const) for (let i = 0; i < 2; i++) put('ring', i ? SNOW : PEARL, { n: i, x: q.x, y: q.y + (i - 0.5) * w * 0.26, w: true1(w), h: true1(w * 0.3), turn: i ? 9 : -9, ms: 760, wait: 60 + i * 130, grow: [1.35, 0.95], fade: [0.08, 0.3], cover: 1 });
      },
    },
    aid_b: {
      dye: dye([LEAF, VERDANT]),
      help(t) {
        helps.aid(t);
        const { x, y, z } = stage();
        for (const turn of [0, 90]) put('lance', VERDANT, { x, y, w: true1(z * 0.75), h: true1(z * 0.15), turn, ms: 620, grow: [0.4, 1], fade: [0.05, 0.4] });
        for (let i = 0; i < 3; i++) put('star', HONEY, { x, y, to: [x + (i - 1) * z * 0.4, y - z * (0.62 + (i % 2) * 0.16)], w: true1(z * 0.3), h: true1(z * 0.3), ms: 720, wait: 120 + i * 60, grow: [0.3, 1], fade: [0.1, 0.4] });
      },
    },
    needle_a: {
      dye: dye([GLASS, PEARL]),
      hit(b, n, last) {
        const s = size(b);
        line([0xffffff, 0xc8d4e8], b.x + s * 1.05, b.y - b.h * 0.12 - s * 0.8, b.x, b.y - b.h * 0.12, s * 0.16, { ms: 420, wipe: 0.22 });
        hits.point(b, n, last);
      },
    },
    needle_b: {
      dye: dye([GLASS, AQUA]),
      hit(b, n, last) {
        hits.point(b, n, last);
        const s = size(b);
        // 푸른 고리가 발까지 내려간다
        for (let i = 0; i < 2; i++) put('ring', AQUA, { n: i % 2, x: b.x, y: b.y - b.h * 0.34, to: [b.x, footOf(b)], w: s * 1.25, h: s * 0.36, ms: 760, wait: 40 + i * 90, grow: [0.8, 1.05], fade: [0.08, 0.3], cover: 0.85 });
      },
    },
    // ── 별 관측가 ──
    ray_a: {
      wide: true,
      cast(c, t, ms) {
        gather(6, GLINT, NIGHT, c.x, c.y - 20, 100, ms);
        const f = front();
        // 적 위에 별이 줄지어 켜진다
        for (let i = 0; i < 6; i++) put('bits', i % 2 ? GOLD : NIGHT, { n: i % 2 ? SIX : GLINT, x: f.x + (i / 5 - 0.5) * f.w * 0.96, y: Math.max(40, f.y - f.h * 0.5) + (i % 2) * 26, w: 92, ms: 720, wait: i * 26, spin: 40, grow: [0.2, 1], fade: [0.1, 0.4] });
        void t;
      },
      hit(b, n) {
        const s = size(b);
        const y = footOf(b);
        if (!n) shade(front().x, y - s * 0.4, true1(front().w * 0.7), s, { a: 0.5, hue: DUSK });
        beam(1, n % 2 ? GOLD : NIGHT, b.x, y, s * 0.55, { ms: 460 });
        wave(NIGHT, b.x, y, s * 0.95);
        spray(5, [GLINT, SIX], GOLD, b.x, y - 20, { dir: -90, wide: 170, fast: [220, 620], g: 700, big: [18, 42] });
      },
    },
    ray_b: {
      dye: dye([GOLD, PEARL]),
      own: true,
      hit(b, n, last) {
        hits.ray(b, n, last);
        const s = size(b);
        // 빛줄기 넷이 별 모양으로 남는다
        for (let i = 0; i < 4; i++) {
          const a = ((i * 45 + 12) * Math.PI) / 180;
          line(i % 2 ? NIGHT : [0xffffff, 0x9c8cff], b.x - Math.cos(a) * s * 0.72, b.y - Math.sin(a) * s * 0.72, b.x + Math.cos(a) * s * 0.72, b.y + Math.sin(a) * s * 0.72, s * 0.17, { wait: 60 + i * 36, ms: 620, wipe: 0.22 });
        }
      },
    },
    meteor_a: {
      dye: dye([NIGHT, AZURE]),
      hit(b, n, last) {
        const s = size(b);
        const a = ((-150 + n * 40) * Math.PI) / 180;
        const far = k.view().floor * 0.85;
        // 꼬리들이 저마다 다른 쪽에서 한 점으로 모인다
        put('comet', n % 2 ? AZURE : GOLD, { x: b.x + Math.cos(a) * far, y: b.y + Math.sin(a) * far, to: [b.x, b.y], along: true, w: s * 1.9, h: s * 0.6, ms: 240, fade: [0, 0.05], cover: 0.75 });
        line(n % 2 ? AZURE : GOLD, b.x + Math.cos(a) * far * 0.7, b.y + Math.sin(a) * far * 0.7, b.x, b.y, s * 0.2, { wait: 40, ms: 460, wipe: 0.3 });
        boom(n % 2 ? AZURE : GOLD, b.x, b.y, s * (0.7 + n * 0.1), { wait: 60, ms: 380 });
        spray(9, [GLINT, STREAK], GOLD, b.x, b.y, { wait: 60, fast: [300, 900], big: [18, 46], g: 600 });
        if (!last) return;
        shade(b.x, b.y, s * 2, s * 1.8, { wait: 70, ms: 520, a: 0.6, hue: DUSK });
        flare(GOLD, b.x, b.y, s * 1.7, { wait: 90, ms: 560 });
        put('halo', AZURE, { x: b.x, y: b.y, w: s * 1.5, ms: 620, wait: 90, spin: 70, grow: [1.3, 0.5], fade: [0.05, 0.4] });
        spray(16, [GLINT, SIX], GOLD, b.x, b.y, { wait: 90, fast: [260, 900], g: 300, big: [20, 56], ms: [600, 1000] });
      },
    },
    meteor_b: {
      dye: dye([GOLD, PEARL]),
      hit(b, n, last) {
        hits.meteor(b, n, last);
        if (last) home(12, GLINT, [0xffffff, 0x8a90ff], { ...b, w: b.w * 1.6 }, me, { wait: 160, big: 52, ms: 520 });
      },
    },
    chart_a: {
      own: true,
      help(t) {
        const b = t[0];
        const { W, floor } = k.view();
        const w = Math.min(W, 900);
        helps.chart(t);
        // 별을 잇는 선이 동료에게 닿는다
        const p = [[0.38, 0.22], [0.12, 0.5], [-0.12, 0.66]].map(([x, y]) => [W / 2 + x * w, y * floor]).concat([[b.x, b.y]]);
        p.forEach(([x, y], i) => {
          if (!i) return;
          line([0xffffff, 0x8a90ff], p[i - 1][0], p[i - 1][1], x, y, 60, { wait: (i - 1) * 60, ms: 620, wipe: 0.25 });
          put('star', HONEY, { x, y, w: i === p.length - 1 ? 240 : 130, h: i === p.length - 1 ? 240 : 130, grow: [0.3, 1], fade: [0.08, 0.4], wait: i * 60, ms: 560 });
        });
      },
    },
    chart_b: {
      own: true,
      cast: dusk,
      help(t) {
        const { W, floor } = k.view();
        const r = Math.min(W * 0.46, floor * 0.62);
        // 세 사람 위에 별이 돔처럼 펼쳐진다
        for (let i = 0; i < 9; i++) {
          const a = Math.PI * (1 - i / 8);
          put('bits', i % 2 ? GOLD : NIGHT, { n: i % 2 ? SIX : GLINT, x: W / 2 + Math.cos(a) * r, y: floor + 10 - Math.sin(a) * r * 0.8, w: 108, ms: 820, wait: Math.abs(i - 4) * 40, spin: 40, grow: [0.2, 1], fade: [0.1, 0.4] });
        }
        put('gust', [0xffffff, 0x8a90ff], { x: 0, y: 0, w: 90, ms: 820, wait: 40, wipe: 0.4, cover: 0.8, path: (u) => [W / 2 - Math.cos(Math.PI * u) * r, floor + 10 - Math.sin(Math.PI * u) * r * 0.8] });
        t.forEach((b, i) => plate(NIGHT, b.x, b.y, 140, { wait: 140 + i * 60 }));
        wave(NIGHT, W / 2, floor + 6, true1(r * 2.1), { ms: 700 });
      },
    },
    gather_a: {
      cast: dusk,
      help(t) {
        const { x, y, z } = stage();
        put('halo', NIGHT, { x, y: y - z * 0.25, w: true1(z * 0.6), ms: 520, spin: 90, grow: [0.6, 1.05], fade: [0.08, 0.5] });
        // 모인 별이 하나씩 흩어진다
        t.forEach((b, i) => {
          put('star', i % 2 ? GOLD : HONEY, { x, y: y - z * 0.25, to: [b.x, b.y], pull: true, bow: (i - 1) * 60, w: true1(z * 0.42), h: true1(z * 0.42), ms: 420, wait: i * 90, grow: [1, 0.7], fade: [0.05, 0.05], cover: 0.9 });
          line(GOLD, x, y - z * 0.25, b.x, b.y, 44, { wait: 60 + i * 90, ms: 560, wipe: 0.4 });
        });
        drift(9, [GLINT, SIX], GOLD, { x, y, w: z * 1.4, h: z * 0.7 }, { vy: [-190, -60] });
      },
    },
    gather_b: {
      own: true,
      cast: dusk,
      help() {
        const { x, y, z } = stage();
        shade(x, y - z * 0.1, z * 1.7, z, { ms: 720, a: 0.5, hue: DUSK });
        flare(GOLD, x, y - z * 0.1, true1(z * 0.5), { ms: 620 });
        // 모인 별이 날개처럼 벌어진다
        for (const m of [-1, 1]) for (let i = 0; i < 3; i++) arc(0, i % 2 ? GOLD : NIGHT, x + m * z * (0.42 - i * 0.05), y - z * (0.26 - i * 0.17), true1(z * (0.95 - i * 0.16)), m * (-34 + i * 24), { wait: i * 60, tall: 0.36, ms: 700, flip: m < 0, bare: true });
        spray(12, [FEATHER, GLINT], GOLD, x, y - z * 0.1, { wait: 80, dir: -90, wide: 200, fast: [260, 760], g: 260, big: [30, 60], ms: [600, 950] });
      },
    },
    // ── 탐험가 ──
    pick_a: {
      dye: dye([FROST, AZURE]),
      hit(b, n, last) {
        hits.pick(b, n, last);
        const s = size(b);
        put('crack', AZURE, { x: b.x, y: b.y + s * 0.1, w: s * 1.15, h: s * 0.36, turn: n ? -36 : 30, ms: 600, wait: 30, grow: [0.5, 1.05], fade: [0, 0.5], cover: 0.9 });
      },
    },
    pick_b: {
      dye: dye([FROST, SNOW]),
      hit(b, n, last) {
        const s = size(b);
        arc(n ? 3 : 1, FROST, b.x, b.y, s * 1.3, n ? 38 : -42, { flip: n % 2 === 1 });
        boom(SNOW, b.x, b.y, s * 0.6);
        home(4, ICE[n % 2], SNOW, b, stage() as unknown as Box, { wait: 30, ms: 300 });
        if (!last) return;
        // 파편이 우리 앞에 층층이 쌓인다
        const { x, z } = stage();
        const { floor } = k.view();
        for (let i = 0; i < 5; i++) put('ice', SNOW, { x: x + (i - 2) * z * 0.36, y: floor + 24, foot: 0.86, w: true1(z * 0.46), h: true1(z * (0.66 - Math.abs(i - 2) * 0.09)), ms: 820, wait: 60 + Math.abs(i - 2) * 50, flip: i > 2, fade: [0, 0.25], cover: 0.9 });
      },
    },
    rope_a: {
      wide: true,
      cast(c, t, ms) {
        for (const b of t) put('rope', HEMP, { x: 0, y: 0, w: 74, ms: ms + 160, wipe: 0.45, cover: 0.95, path: (u, e) => [c.x + (b.x - c.x) * u + Math.sin(u * 7 + e * 10) * 26 * (1 - u), c.y - 30 + (b.y - c.y + 30) * u - Math.sin(u * Math.PI) * 90] });
      },
      hit(b, n) {
        const s = size(b);
        const f = front();
        if (!n) {
          shade(f.x, f.y, true1(f.w * 0.75), s, { ms: 520, a: 0.5 });
          // 그물코: 엇갈린 줄들이 적진을 덮는다
          const h = Math.min(f.h * 0.42, s * 0.5);
          for (let i = 0; i < 5; i++) for (const m of [-1, 1]) line(i % 2 ? HEMP : PLUMAGE, f.x + (i / 4 - 0.5) * f.w - m * h * 0.8, f.y - h, f.x + (i / 4 - 0.5) * f.w + m * h * 0.8, f.y + h, 34, { wait: i * 16, ms: 680, wipe: 0.22, art: 'rope' });
          put('crest', DUST, { x: f.x, y: footOf(f), w: true1(f.w), ms: 560, grow: [0.5, 1.1], fade: [0, 0.6], cover: 0.8 });
        }
        boom(HEMP, b.x, b.y, s * 0.55);
      },
    },
    rope_b: {
      dye: dye([HEMP, HONEY]),
      hit(b, n, last) {
        hits.rope(b, n, last);
        const s = size(b);
        put('rope', HEMP, { x: 0, y: 0, w: s * 0.17, ms: 760, wait: 40, wipe: 0.3, cover: 0.95, path: (u) => [b.x + Math.sin(u * Math.PI * 2) * s * 0.42, b.y - s * 0.12 + Math.sin(u * Math.PI * 4) * s * 0.2] });
      },
    },
    gale_a: {
      dye: dye([FROST, SNOW]),
      own: true,
      hit(b, n) {
        const s = size(b);
        // 흰 바람이 적마다 사선을 긋는다
        for (let i = 0; i < 2; i++) arc(i ? 3 : 1, i ? AZURE : SNOW, b.x, b.y + (i - 0.5) * s * 0.24, s * 1.6, -34 + n * 6, { wait: i * 60, tall: 0.26, ms: 460, bare: !!i });
        boom(SNOW, b.x, b.y, s * 0.6);
        spray(14, [FLAKE, SLIVER], SNOW, b.x, b.y, { dir: -34, wide: 60, along: true, fast: [420, 1250], g: 200 });
      },
    },
    gale_b: {
      hit(b, n, last) {
        hits.gale(b, n, false);
        if (!last) return;
        // 눈발이 되감겨 우리 앞에서 멎는다
        const { x, z } = stage();
        const { floor } = k.view();
        home(9, FLAKE, SNOW, { ...b, w: b.w * 1.8 }, { x, y: floor * 0.86, w: 1, h: 1 }, { wait: 60, big: 44 });
        for (let i = 0; i < 4; i++) put('smoke', SNOW, { n: 3, x: x + (i - 1.5) * z * 0.42, y: floor * 0.93, w: true1(z * 0.5), h: true1(z * 0.42), ms: 860, wait: 180 + i * 30, grow: [0.6, 1.05], fade: [0.1, 0.4], a: 0.85, cover: 0.95 });
      },
    },
    hawk_a: {
      cast(c, t, ms) {
        const b = t[0] ?? c;
        line(HEMP, c.x, c.y - 40, b.x, b.y, 60, { ms: ms + 160, wipe: 0.5, art: 'rope' });
      },
      hit(b) {
        const s = size(b);
        shade(b.x, b.y, s * 1.3, s * 1.1, { ms: 480, a: 0.55 });
        // 날개 그림자 둘이 스치고 지나간다
        for (const m of [-1, 1]) arc(0, PLUMAGE, b.x + m * s * 0.24, b.y - s * 0.12, s * 1.25, m * -36, { wait: m > 0 ? 60 : 0, tall: 0.42, ms: 440, flip: m > 0 });
        boom(PLUMAGE, b.x, b.y, s * 0.7);
        spray(12, FEATHER, PLUMAGE, b.x, b.y, { fast: [220, 700], g: 260, big: [34, 64], ms: [600, 950] });
      },
    },
    hawk_b: {
      help(t) {
        const { floor } = k.view();
        const b = t[0];
        const { x, y, z } = stage();
        // 갈색 깃털이 둘레를 돈다
        for (const [q, r, w] of [[{ x, y }, z * 0.5, 74], [b, b.w * 0.75, 44]] as const) for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          put('bits', i % 2 ? PLUMAGE : HEMP, { n: FEATHER, x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r * 0.5, to: [q.x + Math.cos(a + 2.2) * r, q.y + Math.sin(a + 2.2) * r * 0.5], bow: -r * 0.6, w: w, ms: 820, wait: i * 20, turn: i * 45 + 90, spin: 130, fade: [0.1, 0.3], cover: 0.95 });
        }
        put('coil', PLUMAGE, { x, y: floor + 12, foot: 0.95, w: true1(z * 0.6), h: true1(z), ms: 820, grow: [0.8, 1.05], fade: [0.1, 0.45], cover: 0.85 });
        wave(PLUMAGE, x, floor + 4, true1(z * 1.7), { ms: 620 });
      },
    },
    // ── 요리사 ──
    pan_a: {
      dye: dye([FLAME, CHERRY], [IRON, CHERRY]),
    },
    pan_b: {
      dye: dye([FLAME, IRONY]),
      hit(b, n, last) {
        hits.pan(b, n, last);
        // 은빛 원반이 우리 앞으로 튕겨 온다
        const { x, y, z } = stage();
        put('foe', IRONY, { n: 3, x: b.x, y: b.y, to: [x, y], pull: false, bow: -80, w: true1(z * 0.5), h: true1(z * 0.5), ms: 620, wait: 90, spin: 420, grow: [0.5, 1], fade: [0.05, 0.3], cover: 0.9 });
      },
    },
    flame_a: {
      cast(c, t, ms) {
        const b = t[0] ?? c;
        gather(12, EMBER, FLAME, b.x, footOf(b), 220, ms);
        line(FLAME, c.x, c.y - 40, b.x, footOf(b), 70, { ms: ms + 60, wipe: 0.6 });
      },
      hit(b) {
        const s = size(b);
        const y = footOf(b);
        shade(b.x, b.y, s * 1.3, y * 1.1, { ms: 760, a: 0.6 });
        // 가는 불길이 한곳에서 치솟는다
        fire(CHERRY, b.x, y + 20, s * 0.95, true1(y * 1.02), { ms: 900 });
        fire(FLAME, b.x, y + 20, s * 0.62, true1(y * 0.86), { wait: 50, ms: 820 });
        put('coil', FLAME, { x: b.x, y: y + 14, foot: 0.95, w: s * 0.95, h: true1(y * 0.9), ms: 820, grow: [0.8, 1.05], fade: [0.05, 0.4], cover: 0.8 });
        boom(FLAME, b.x, y - s * 0.1, s * 0.9);
        wave(CHERRY, b.x, y, s * 1.6, { ms: 560 });
        spray(20, [EMBER, STREAK], FLAME, b.x, y - 30, { dir: -90, wide: 36, along: true, fast: [520, 1500], g: -200, ms: [600, 1050] });
      },
    },
    flame_b: {
      dye: dye([FLAME, MURK]),
      cast(c, _t, ms) {
        const { W, floor } = k.view();
        gather(9, CURL, MURK, c.x, c.y - 30, 170, ms);
        // 검붉은 연기가 땅을 따라 낮게 깔린다
        for (let i = 0; i < 5; i++) smoke(MURK, W * (0.1 + i * 0.2), floor * 0.94, true1(Math.min(W * 0.3, floor * 0.4)), { wait: i * 40, ms: 1050, vx: 90, vy: -16, a: 0.85, cover: 0.95 });
      },
      hit(b) {
        const s = size(b);
        const y = footOf(b);
        smoke(MURK, b.x, y - s * 0.2, s * 0.95, { ms: 940, vx: 70, vy: -40, a: 0.85, cover: 0.95 });
        fire(CHERRY, b.x, y + 16, s * 0.75, s * 0.6, { ms: 720 });
        boom(CHERRY, b.x, b.y + s * 0.1, s * 0.55);
        spray(8, [EMBER, CURL], CHERRY, b.x, y - 20, { dir: -60, wide: 90, fast: [200, 620], g: -100 });
      },
    },
    meal_a: {
      dye: dye([GOLD, STEAM], [FLAME, CREAM]),
      help(t) {
        helps.meal(t);
        const { x, y, z } = stage();
        for (let i = 0; i < 3; i++) put('halo', i % 2 ? CREAM : PEARL, { x: x + (i - 1) * z * 0.62, y: y + z * 0.1, w: true1(z * 0.52), ms: 860, wait: i * 70, spin: 50, grow: [0.5, 1], fade: [0.1, 0.4], cover: 0.9 });
      },
    },
    meal_b: {
      dye: dye([STEAM, HONEY]),
      help(t) {
        helps.meal(t);
        const { W, floor } = k.view();
        // 주황 알갱이가 솟아 금빛 별로 바뀐다
        for (let i = 0; i < 4; i++) {
          const x = W * (0.16 + i * 0.226);
          const y = floor * (0.62 - (i % 2) * 0.12);
          put('bits', FLAME, { n: DOT, x, y: floor, to: [x, y], w: 56, ms: 300, wait: i * 36, fade: [0.05, 0.05], cover: 1 });
          put('star', HONEY, { x, y, w: 150, h: 150, wait: 260 + i * 36, ms: 520, grow: [0.3, 1], fade: [0.08, 0.4] });
        }
      },
    },
    sear_a: {
      cast(c, t, ms) {
        const b = t[0] ?? c;
        gather(9, EMBER, CHERRY, c.x, c.y - 30, 140, ms * 0.8);
        // 불길이 일직선으로 뻗는다
        for (let i = 0; i < 2; i++) line(i ? FLAME : CHERRY, c.x, c.y - 40, b.x, b.y, i ? 60 : 120, { wait: i * 30, ms: ms + 240, wipe: 0.5, art: i ? 'lance' : 'comet' });
      },
      hit(b) {
        const s = size(b);
        shade(b.x, b.y, s * 1.3, s * 1.2, { ms: 560, a: 0.55, hue: SOIL });
        boom(CHERRY, b.x, b.y, s * 1.05);
        put('comet', FLAME, { x: b.x - s * 0.5, y: b.y + s * 0.5, to: [b.x + s * 0.35, b.y - s * 0.35], along: true, w: s * 1.5, h: s * 0.5, ms: 380, fade: [0, 0.4], cover: 0.8 });
        spray(20, [EMBER, STREAK], FLAME, b.x, b.y, { along: true, fast: [280, 900], g: 200 });
      },
    },
    sear_b: {
      wide: true,
      dye: dye([FLAME, CHERRY]),
      hit(b, n) {
        const s = size(b);
        const y = footOf(b);
        fire(FLAME, b.x, y + 18, s * 1.15, Math.min(y, b.h * 1.05), { ms: 820 });
        boom(FLAME, b.x, b.y, s * 0.65);
        if (!n) wave(CHERRY, front().x, footOf(front()), true1(front().w * 1.1), { ms: 620 });
        spray(9, [EMBER, STREAK], FLAME, b.x, y - 30, { dir: -90, wide: 90, fast: [300, 950], g: -240 });
      },
    },
  };

  Object.assign(looks, folkLooks(k, Object.values(hue), { front, stage, home, me: () => me, aims: () => aims, wide: true1 }));
  const tools = toolLooks(k, stage, Object.values(hue));
  const find = (f: ForkOf): Look | undefined => looks[f.id] ?? tools(f);

  /** 갈래의 장면. base는 본디 장면의 이름 */
  return {
    look: (f: ForkOf): Look => find(f) ?? {},
    aim(c: Box, t: Box[]) {
      me = c;
      aims = t.length ? t : [c];
    },
    cast(f: ForkOf, base: string, c: Box, t: Box[], ms: number) {
      (find(f)?.cast ?? casts[base])?.(c, t, ms);
    },
    hit(f: ForkOf, base: string, b: Box, n: number, last: boolean) {
      (find(f)?.hit ?? hits[base] ?? hits.cut)(b, n, last);
    },
    /** 때림에 덧붙는 표시의 층 */
    signed(f: ForkOf, b: Box, n: number, last: boolean) {
      const { wide, own } = find(f) ?? {};
      const draw = signs[f.sign];
      const s = size(b);
      if (own === 'both' || (own && !f.fine)) return;
      if (f.sign === '하트') return void (last && draw(b, s, f.fine));
      if (f.sign === '방패') {
        const { x, y, z } = stage();
        return void (last && draw({ x, y, w: z, h: z }, true1(z * 0.5), f.fine));
      }
      if (!wide) return void (last && draw(b, s, f.fine));
      if (f.sign === '칼' || f.sign === '바람') return void (!n && draw(front(), Math.min(true1(front().w * 0.7), s * 1.6), f.fine));
      draw(b, s * 0.72, f.fine);
    },
    help(f: ForkOf, base: string, t: Box[]) {
      const l = find(f);
      (l?.help ?? helps[base])?.(t);
      if (l?.own === 'both' || (l?.own && !f.fine)) return;
      const { x, y, z } = stage();
      // 들판의 가운데에 한 번 크게, 받은 사람마다 작게
      if (f.sign !== '하트') signs[f.sign]({ x, y: y - z * 0.06, w: z, h: z * 0.8 }, true1(z * 0.6), f.fine);
      for (const b of t) {
        if (f.sign === '하트') put('halo', [0xffe4dc, 0xe03444], { x: b.x, y: b.y, w: 190, ms: 640, wait: 160, grow: [0.5, 1.15], fade: [0.1, 0.5] });
        else signs[f.sign](b, 150, false);
      }
      if (f.sign === '하트') home(f.fine ? 12 : 8, BEAD, [0xffd8d0, 0xe03444], { x, y: y - z * 0.2, w: z * 1.5, h: z * 0.5 }, t[Math.floor(t.length / 2)], { wait: 60 });
    },
  };
}
