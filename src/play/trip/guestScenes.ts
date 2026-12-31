import { CAST7, GAP7, VOICE7, SLIM7, DYES7, scenes7 } from './guestScenes7';
import type { Brush } from './forkScenes';
import type { Box } from './scenes';

/**
 * 랜드마크의 손님 여섯의 이펙트(2026-12-29). 사람마다 손에 쥔 것이 보이는 공격, 새 효과, 필살기 하나씩이다. 어느 기술이 어느 장면인지는 guests.ts.
 * 손에 쥔 것은 props-guests.webp의 붓 그림(prop), 필살기에 크게 나오는 것은 사람마다의 그린 그림(pic, ult-<사람>.webp)이다. 둘 다 전투 화면이 놓아 주고(GuestHost), 튀고 번지는 것은 효과 층의 조각이다.
 * 우리에게 쓰는 것은 얼굴 칸의 높이에 머문다: 적을 가리지 않는다.
 */
type Hue = readonly [number, number];
/** [때(0~1), 옆으로, 아래로, 크기, 기울기, 짙기, 가로만의 크기(없으면 1)] */
export type PropStep = readonly [number, number, number, number, number, number, number?];
/** cut은 위에서부터 잘라 낼 비율(층마다 켜지는 불), back은 적들의 뒤 */
export interface PropAt { x: number; y: number; w: number; wait?: number; cut?: number; back?: boolean }
/** 적의 몸보다 앞이고 이름, 체력, 예고보다는 뒤에 선다. sill은 땅이나 물의 높이(이 아래는 보이지 않는다), back은 적들의 뒤, ours는 우리의 칸 위 */
export interface PicAt { x: number; y: number; w: number; wait?: number; sill?: number; back?: boolean; ours?: boolean }
/** 그림과 같은 꼴로 덮는 한 가지 색: [때(0~1), 짙기, 아래에서부터 걷어 낼 비율]. 꺼진 불과 번쩍임을 이것으로 그린다 */
export interface Veil { color: string; steps: readonly (readonly [number, number, number?])[] }
export interface GuestHost {
  prop(name: string, color: string, at: PropAt, ms: number, steps: readonly PropStep[]): void;
  pic(name: string, at: PicAt, ms: number, steps: readonly PropStep[], veils?: readonly Veil[]): void;
}
export interface GuestCast {
  who: string;
  skill?: string;
  fork?: import('./forkScenes').ForkOf['sign'];
  energy?: Box;
  /** 우리 셋의 칸 */
  all: Box[];
  /** 때리는 수 */
  hits: number;
}

/** 기술을 쓴 때부터 첫 터짐까지, 다음 터짐까지(ms) */
export const GUEST_CAST: Record<string, number> = { ...CAST7,
  gs_blade: 170, gs_echo: 260, gs_shards: 300, gs_faces: 700, gs_broom: 190, gs_bell: 260, gs_tower: 860, gs_lantern: 210, gs_again: 280, gs_train: 260, gs_arrive: 760,
  gs_cannon: 230, gs_aim: 280, gs_ship: 720, gs_spade: 190, gs_well: 280, gs_geyser: 250, gs_crown: 520, gs_claw: 130, gs_breath: 330, gs_wings: 640,
};
export const GUEST_GAP: Record<string, number> = { ...GAP7, gs_blade: 150, gs_shards: 60, gs_faces: 80, gs_broom: 70, gs_tower: 50, gs_train: 130, gs_arrive: 60, gs_cannon: 90, gs_ship: 190, gs_geyser: 80, gs_breath: 50, gs_wings: 60 };
export const GUEST_SLIM: Record<string, number> = { ...SLIM7, gs_faces: 0.74, gs_tower: 0.72, gs_arrive: 0.72, gs_ship: 0.76, gs_wings: 0.7, gs_breath: 0.78, gs_geyser: 0.8 };
/** 있는 소리에서 고른 것 */
export const GUEST_VOICE: Record<string, string> = { ...VOICE7,
  gs_blade: 'cut', gs_echo: 'dose', gs_shards: 'dose', gs_faces: 'dose', gs_broom: 'gale', gs_bell: 'anvil', gs_tower: 'anvil', gs_lantern: 'ray', gs_again: 'chart', gs_train: 'hammer', gs_arrive: 'forge',
  gs_cannon: 'forge', gs_aim: 'point', gs_ship: 'forge', gs_spade: 'hammer', gs_well: 'aid', gs_geyser: 'pour', gs_crown: 'aid', gs_claw: 'cut', gs_breath: 'gale', gs_wings: 'gale',
};

const GLINT = 0, SIX = 1, STREAK = 2, EMBER = 3, ROCK = [4, 5], ICE = [6, 7], SHARD = [8, 9], DROP = 10, BEAD = 11, FLAKE = 16, PETAL = 18, SLIVER = 20;
const LILAC: Hue = [0xf6ecff, 0x9468de];
const PEARL: Hue = [0xffeafa, 0xd48ade];
const BAMBOO: Hue = [0xf0ffd8, 0x5fae4e];
const BRASS: Hue = [0xfff0c0, 0xd09a34];
const WINDOW: Hue = [0xfff4c4, 0xeaa838];
const REDLIGHT: Hue = [0xffd4c4, 0xd6331f];
const STEAM: Hue = [0xf2f4ff, 0x8a94b8];
const SEAFIRE: Hue = [0xe2fff8, 0x22a896];
const TIDE: Hue = [0xd8fff6, 0x2f7f8c];
const SUNGOLD: Hue = [0xfff2b8, 0xe0a02a];
const WATER: Hue = [0xeaf8ff, 0x2a80f0];
const SANDY: Hue = [0xf2d6a0, 0x9a6c34];
const FROST: Hue = [0xf6fcff, 0x7aa6ea];
const AURORA: Hue = [0xdcffea, 0x3cc68e];
const ROSY: Hue = [0xffe6f6, 0xe07ac0];

/** 빌린 장면을 물들일 두 색: 밝은 쪽과 곁들이는 쪽 */
export const GUEST_DYES: Record<string, readonly [Hue, Hue]> = { ...DYES7,
  visitor_01: [LILAC, PEARL], visitor_02: [BAMBOO, BRASS], visitor_03: [WINDOW, STEAM], visitor_04: [SEAFIRE, BRASS], visitor_05: [WATER, SUNGOLD], visitor_06: [FROST, AURORA],
};
/** 되비친 장면의 두 색 */
export const MIRRORED: readonly [Hue, Hue] = [LILAC, PEARL];
/** 우리 셋의 칸 둘레에 서는 작은 탑의 층마다의 윗변(그림 높이의 비율, 아래층부터) */
export const STOREYS = [0.705, 0.56, 0.415, 0.262, 0.03];
/** 그린 탑에서의 같은 자리 */
const FLOORS = [0.7, 0.55, 0.4, 0.26, 0];

export function guestScenes(k: Brush, dark: { DEEP: Hue; DUST: Hue }) {
  const { put, size, footOf, spray, drift, gather, arc, boom, wave, smoke, flare, line } = k;
  const { DEEP, DUST } = dark;
  let host: GuestHost | null = null;
  let us: GuestCast = { who: '', all: [], hits: 1 };
  /** 이미 알맞게 잰 조각은 기술의 크기로 줄지 않게. 넓은 화면의 크기는 put이 곱한다 */
  const true1 = (w: number) => w / k.slim();
  /** 화면에 바로 놓는 그림(prop, pic)의 너비: 넓은 화면에서 조각과 함께 작아진다. 우리의 칸에 붙는 것에는 쓰지 않는다 */
  const lens = (w: number) => w * k.lens();
  /** 그 그림의 너비로 잰 조각: 넓은 화면의 크기가 이미 들어 있어 기술의 크기만 곱해진다. 그림이나 칸에 꼭 맞출 것은 k.far */
  const sized = (w: number) => w / k.lens();
  const prop: GuestHost['prop'] = (...a) => host?.prop(...a);
  const pic: GuestHost['pic'] = (...a) => host?.pic(...a);
  /** 얼굴 셋의 왼쪽 끝, 오른쪽 끝, 높이 */
  const row = () => {
    const [first, last] = [us.all[0], us.all.at(-1)!];
    return { a: first.x - first.w * 0.55, z: last.x + last.w * 0.55, y: first.y, h: first.h };
  };
  /** 적들의 가운데와 너비 */
  const span = (t: Box[]) => {
    const { W } = k.view();
    const a = Math.max(W * 0.04, Math.min(...t.map((b) => b.x - b.w / 2)));
    const z = Math.min(W * 0.96, Math.max(...t.map((b) => b.x + b.w / 2)));
    return { a, z, x: (a + z) / 2, y: t.reduce((n, b) => n + b.y, 0) / t.length, foot: Math.max(...t.map(footOf)) };
  };
  /** 쓰는 사람의 칸 위: 무기가 여기에서 나온다 */
  const over = (c: Box) => Math.min(c.y - c.h * 0.62, k.view().floor - 4);

  const casts: Brush['casts'] = {
    /** 비치는 칼이 스친다. 뒤따르는 옅은 칼이 같은 길을 지난다 */
    gs_blade(_c, t, ms) {
      const b = t[0];
      const w = lens(Math.min(250, size(b) * 0.66));
      for (const i of [1, 0]) prop('blade', i ? '#a884ea' : '#f4ebff', { x: b.x, y: b.y, w, wait: i * 70 }, ms + 170, [[0, -w * 0.95, -w * 0.5, 0.86, 28, 0], [0.24, -w * 0.72, -w * 0.38, 0.94, 28, i ? 0.6 : 1], [ms / (ms + 170), 0, 0, 1.04, 28, i ? 0.6 : 1], [1, w * 0.62, w * 0.34, 1, 28, 0]]);
    },
    /** 비칠 것이 없을 때: 수정이 양쪽에서 맞물린다 */
    gs_echo(_c, t, ms) {
      const b = t[0];
      const s = size(b);
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) put('bits', i % 2 ? PEARL : LILAC, { n: SHARD[i % 2], x: b.x + d * s * 0.8, y: b.y + (i - 1) * s * 0.3, to: [b.x + d * s * 0.06, b.y + (i - 1) * s * 0.1], pull: true, w: s * 0.24, h: s * 0.24, ms: ms + 40, wait: i * 20, turn: d * 90, spin: d * 60, fade: [0.2, 0.06], cover: 0.8 });
    },
    /** 등 뒤의 조각들이 부채처럼 날아간다 */
    gs_shards(c, t, ms) {
      const y = over(c);
      for (let i = 0; i < 9; i++) {
        const b = t[i % t.length];
        put('bits', i % 3 ? LILAC : PEARL, { n: SLIVER, x: c.x + (i - 4) * 16, y: y - Math.sin((i / 8) * Math.PI) * 30, to: [b.x + ((i * 37) % 60) - 30, b.y + ((i * 53) % 70) - 35], bow: (i - 4) * 26, pull: true, along: true, w: true1(74), h: true1(34), ms: ms * 0.9, wait: i * 14, fade: [0.15, 0.04], cover: 0.8 });
      }
    },
    /** 등을 돌린 조각들이 차례로 이쪽을 본다 */
    gs_faces(_c, t, ms) {
      const { W, floor } = k.view();
      const { a, z, x } = span(t);
      const n = 5;
      const w = lens(Math.min(floor * 0.27, W * 0.2, 170));
      const wide = Math.min(W - w * 1.2, Math.max(z - a, w * 4.1));
      const mid = Math.min(W - w * 0.6 - wide / 2, Math.max(w * 0.6 + wide / 2, x));
      for (let i = 0; i < n; i++) {
        const px = mid + (i / (n - 1) - 0.5) * wide;
        const py = floor * [0.4, 0.27, 0.34, 0.25, 0.42][i];
        const big = w * [0.84, 1.02, 1.3, 0.94, 0.9][i];
        const tilt = [-15, 9, -4, 13, 21][i];
        const side = i % 2 ? -1 : 1;
        const wait = i * 24;
        // 도는 때와 쏟아지는 때. 쏟아진 조각은 첫 터짐부터 차례로 닿는다
        const turn = 150 + i * 88 - wait;
        const land = ms + i * 46 - wait;
        const all = land + 40;
        const b = t[i % t.length];
        const [dx, dy] = [b.x - px + (i - 2) * 16, b.y - py];
        const q = (at: number) => Math.min(1, at / all);
        pic('shard', { x: px, y: py, w: big, wait }, all, [
          [0, 0, 26, 0.7, tilt * 1.8, 0, 0.8 * side], [q(110), 0, 0, 1, tilt, 1, 0.82 * side], [q(turn), 0, 0, 1, tilt, 1, 0.05 * side], [q(turn + 70), 0, -4, 1.12, tilt, 1, side],
          [q(turn + 150), 0, 0, 1, tilt, 1, side], [q(land - 130), -dx * 0.05, -10, 1.04, tilt * 1.5, 1, side], [q(land), dx, dy, 0.62, tilt + (i - 2) * 24, 1, side], [1, dx, dy, 0.8, tilt + (i - 2) * 28, 0, side],
        ], [
          { color: '#1b0f3a', steps: [[0, 0.9], [q(turn - 1), 0.9], [q(turn + 1), 0], [1, 0]] },
          { color: '#fff', steps: [[0, 0], [q(turn), 0], [q(turn + 30), 0.75], [q(turn + 170), 0], [q(land - 60), 0], [1, 0.8]] },
        ]);
        flare(LILAC, px, py, sized(big * 1.5), { wait: wait + turn, ms: 300, a: 0.8 });
        spray(5, SHARD, PEARL, px, py, { fast: [120, 420], g: 420, big: [14, 32], wait: wait + turn + 20 });
      }
    },

    /** 대빗자루가 발밑을 쓸고 지나간다 */
    gs_broom(_c, t, ms) {
      const { a, z, foot } = span(t);
      const one = t.length === 1;
      const w = lens(Math.min(250, size(t[0]) * 0.72));
      const from = one ? t[0].x - w * 0.8 : a;
      const to = one ? t[0].x + w * 0.3 : z;
      const all = ms + (one ? 190 : 330);
      prop('broom', '#e9d59a', { x: from, y: foot - w * 0.36, w }, all, [[0, -w * 0.3, -w * 0.22, 0.94, 22, 0], [0.18, -w * 0.1, -w * 0.08, 1, 18, 1], [0.72, (to - from) * 0.86, 0, 1.03, -14, 1], [1, to - from + w * 0.2, -w * 0.12, 1, -28, 0]]);
      put('crest', DUST, { x: (from + to) / 2, y: foot, w: k.far(Math.max(w * 1.3, to - from)), ms: 520, wait: ms * 0.4, wipe: 0.4, fade: [0, 0.5], cover: 0.8 });
      drift(one ? 9 : 24, PETAL, BAMBOO, { x: (from + to) / 2, y: foot - w * 0.2, w: Math.max(w, to - from), h: w * 0.5 }, { vy: [-220, -50], vx: [160, 420], g: 260, big: [22, 52], ms: [520, 860], late: 160, wait: ms * 0.3, spin: 240 });
    },
    gs_bell(c, _t, ms) {
      gather(8, GLINT, BRASS, c.x, c.y - c.h * 0.2, 110, ms);
    },
    /** 다섯 층에 차례로 불이 켜지고 맨 위의 종이 울린다 */
    gs_tower(_c, t, ms) {
      const { W, floor } = k.view();
      const { x, foot } = span(t);
      const sill = Math.min(foot + 10, floor * 0.99);
      const h = lens(Math.min(sill * 0.97, W * 1.3, 640));
      const w = h * (560 / 841);
      const px = Math.min(W - w * 0.5, Math.max(w * 0.5, x));
      const y = sill - h / 2;
      const all = ms + 360;
      const lit = FLOORS.map((cut, i) => [(250 + i * 96) / all, cut] as const);
      pic('tower', { x: px, y, w, sill }, all, [[0, 0, h * 0.8, 1, 0, 1], [0.1, -3, h * 0.36, 1, 0, 1], [0.17, 3, h * 0.08, 1, 0, 1], [0.21, 0, -h * 0.012, 1, 0, 1], [0.25, 0, 0, 1, 0, 1], [0.86, 0, 0, 1, 0, 1], [1, 0, 0, 1.02, 0, 0]], [
        { color: '#0d1730', steps: [[0, 0.8], ...lit.flatMap(([at, cut], i) => [[at - 0.001, 0.8, i ? 1 - FLOORS[i - 1] : 0], [at, 0.8, 1 - cut]] as [number, number, number][]), [1, 0, 1]] },
        { color: '#ffe9a6', steps: [[0, 0], [(ms - 40) / all, 0], [ms / all, 0.4], [(ms + 110) / all, 0], [1, 0]] },
      ]);
      for (let i = 0; i < 2; i++) put('crest', DUST, { x: px, y: sill, w: k.far(w * (1.3 + i * 0.4)), ms: 420, wait: i * 90, wipe: 0.4, fade: [0, 0.5], cover: 0.85 });
      spray(14, ROCK, DUST, px, sill - 6, { dir: -90, wide: 150, fast: [240, 760], g: 1500, big: [16, 40], wait: 60 });
      lit.forEach(([at, cut], i) => put('halo', i === 4 ? BAMBOO : WINDOW, { x: px, y: y - h / 2 + h * (cut + 0.1), w: k.far(w * 1.15), h: k.far(h * 0.24), ms: 280, wait: at * all, grow: [0.6, 1.12], fade: [0.1, 0.6], a: 0.85 }));
      ringing(px, y - h * 0.3, w * 0.5, ms - 230);
    },

    /** 붉은 등이 반원을 그린다 */
    gs_lantern(_c, t, ms) {
      const b = t[0];
      const s = lens(size(b));
      const w = Math.min(lens(170), s * 0.46);
      const r = s * 0.5;
      const at = (deg: number): [number, number] => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r * 0.62];
      const [p0, p1, p2, p3] = [at(172), at(130), at(62), at(12)];
      prop('lantern', '#ff8a66', { x: b.x, y: b.y - s * 0.18, w }, ms + 220, [[0, ...p0, 0.86, 34, 0], [0.2, ...p1, 0.95, 24, 1], [ms / (ms + 220), ...p2, 1.05, -8, 1], [0.78, ...p3, 1, -26, 1], [1, p3[0] + 10, p3[1] - 22, 0.96, -32, 0]]);
      put('gust', REDLIGHT, { x: 0, y: 0, w: true1(46), h: true1(46), ms: ms + 200, wait: 40, wipe: 0.42, cover: 0.7, path: (u) => { const [dx, dy] = at(172 - u * 160); return [b.x + dx, b.y - s * 0.12 + dy]; } });
    },
    /** 창의 불이 얼굴 칸을 따라 지나가 한 사람 앞에 선다 */
    gs_again(c, t, ms) {
      const { a, y, h } = row();
      const b = t[0];
      const w = Math.min(150, h * 1.25);
      pic('train', { x: b.x, y: y - h * 0.45, w: w * 1.25, ours: true }, ms + 420, [[0, Math.min(a - b.x - 10, -w * 0.8), -w * 0.3, 0.6, 0, 0], [0.12, Math.min(a - b.x, -w * 0.6), -w * 0.2, 0.7, 0, 1], [ms / (ms + 420), 0, 0, 1, 0, 1], [0.76, w * 0.03, w * 0.01, 1.02, 0, 1], [1, w * 0.6, w * 0.16, 1.12, 0, 0]]);
      line(WINDOW, c.x, c.y - h * 0.4, b.x, b.y - h * 0.4, 26, { ms: ms + 60, wipe: 0.5 });
    },
    /** 유리 기차의 칸이 하나씩 들이받고 지난다 */
    gs_train(_c, t, ms) {
      const b = t[0];
      const w = lens(Math.min(400, size(b) * 1.15));
      const all = ms + us.hits * GUEST_GAP.gs_train + 210;
      const y = footOf(b) - w * 0.32;
      pic('train', { x: b.x, y, w }, all, [[0, -w * 1.1, -w * 0.34, 0.62, 0, 0], [0.12, -w * 0.82, -w * 0.26, 0.7, 0, 1], [ms / all, -w * 0.18, -w * 0.05, 0.96, 0, 1], [0.8, w * 0.36, w * 0.08, 1.06, 0, 1], [1, w * 0.95, w * 0.2, 1.14, 0, 0]]);
      put('crest', DUST, { x: b.x, y: footOf(b), w: k.far(w * 1.4), ms: all, wipe: 0.6, fade: [0, 0.4], cover: 0.8 });
      for (let i = 0; i < 4; i++) smoke(STEAM, b.x - w * 0.55 + i * w * 0.32, y - w * 0.26, sized(w * 0.34), { wait: 70 + i * 90, ms: 520, vx: -70, vy: -40, a: 0.6 });
    },
    /** 밤 열차가 화면 끝에서 달려와 적들의 발치를 지나간다. 앞등의 빛이 먼저 훑는다 */
    gs_arrive(_c, t, ms) {
      const { W, floor } = k.view();
      const { x, foot } = span(t);
      const w = lens(Math.min(W * 1.16, floor * 1.3, 860));
      const y = Math.min(foot + 10, floor * 0.98) - w * 0.3;
      const all = ms + 400;
      const [from, to] = [-(x + w * 0.46), W - x + w * 0.62];
      // 멀리서 작게 와서 커지며 지나간다. 선로의 기울기를 따라 조금 내려온다
      const at = (u: number, scale: number, dx: number, seen = 1): PropStep => [u, dx, dx * 0.17, scale, 0, seen];
      const hit = ms / all;
      line(WINDOW, -W * 0.1, y - w * 0.12, W * 1.05, y + w * 0.16, true1(floor * 0.34), { ms: ms * 0.62, wipe: 0.5, a: 0.6 });
      for (const [i, d] of [-0.05, 0.12].entries()) line(BRASS, -W * 0.1, foot - w * 0.1 + d * w * 0.4, W * 1.05, foot + d * w * 0.4, true1(20), { ms: all * 0.9, wait: ms * 0.2 + i * 30, wipe: 0.4, a: 0.7 });
      pic('train', { x, y, w, sill: floor }, all, [at(0, 0.5, from), at(hit * 0.3, 0.52, from), at(hit * 0.86, 0.86, -w * 0.3), at(hit, 0.96, -w * 0.06), at(hit + 0.1, 1.02, w * 0.12), at(0.97, 1.24, to), at(1, 1.24, to, 0)], [
        { color: '#ffe9a6', steps: [[0, 0], [hit * 0.95, 0], [hit, 0.3], [hit + 0.07, 0], [1, 0]] },
      ]);
      spray(20, STREAK, WINDOW, x - w * 0.1, foot, { dir: 200, wide: 50, along: true, fast: [320, 1080], g: 700, big: [18, 44], wait: ms * 0.8 });
      for (let i = 0; i < 4; i++) smoke(STEAM, x + w * (0.2 - i * 0.24), y - w * 0.24, sized(w * 0.26), { wait: ms * 0.72 + i * 60, ms: 640, vx: -40, vy: -50, a: 0.55 });
    },

    /** 어깨의 포가 푸른 불을 뿜는다. 적이 여럿이면 뱃전의 포가 줄지어 쏜다 */
    gs_cannon(c, t, ms) {
      const w = Math.min(116, c.w * 1.05);
      const y = over(c) + 6;
      const guns = t.length > 1 ? Math.min(3, t.length) : 1;
      const { a, z } = row();
      for (let i = 0; i < guns; i++) {
        const x = guns > 1 ? a + ((z - a) * (i + 0.5)) / guns : c.x;
        const wait = i * GUEST_GAP.gs_cannon;
        prop('cannon', '#d8c69a', { x, y, w, wait }, ms + 230, [[0, 0, 20, 0.9, -28, 0], [0.22, 0, 0, 1, -32, 1], [0.34, 0, 0, 1, -32, 1], [0.44, -10, 12, 0.96, -40, 1], [0.72, 0, 0, 1, -32, 1], [1, 0, 10, 1, -28, 0]]);
        flare(SEAFIRE, x + w * 0.4, y - w * 0.36, 120, { wait: wait + 95, ms: 240 });
        smoke(STEAM, x + w * 0.42, y - w * 0.4, 90, { wait: wait + 110, ms: 560, a: 0.6 });
      }
      t.forEach((b, i) => {
        const x = guns > 1 ? a + ((z - a) * ((i % guns) + 0.5)) / guns : c.x;
        put('comet', SEAFIRE, { x: x + w * 0.4, y: y - w * 0.36, to: [b.x, b.y], bow: -30, along: true, w: true1(150), h: true1(56), ms: ms - 90, wait: 95 + i * GUEST_GAP.gs_cannon, fade: [0.05, 0.04], cover: 0.8 });
      });
    },
    /** 푸른 과녁이 발밑으로 좁혀 든다 */
    gs_aim(_c, t, ms) {
      const b = t[0];
      const w = lens(Math.min(230, size(b) * 0.66));
      prop('reticle', '#6ff0dc', { x: b.x, y: b.y, w }, ms + 240, [[0, 0, 0, 1.7, -70, 0], [0.24, 0, 0, 1.4, -44, 1], [ms / (ms + 240), 0, 0, 0.92, 0, 1], [0.76, 0, 0, 1, 0, 1], [1, 0, b.h * 0.3, 0.8, 0, 0]]);
    },
    /** 물결 속에서 큰 배가 떠올라 포를 겨눈다 */
    gs_ship(_c, t, ms) {
      const { W, floor } = k.view();
      const b = t[0];
      const w = lens(Math.min(floor * 0.94, W * 0.92, 580));
      const left = b.x > W * 0.42;
      const face = left ? 1 : -1;
      const px = Math.min(W - w * 0.36, Math.max(w * 0.36, b.x - face * (size(b) * 0.3 + w * 0.2)));
      const sill = Math.min(footOf(b) + 8, floor * 0.98);
      const y = sill - w * 0.345;
      const all = ms + us.hits * GUEST_GAP.gs_ship + 260;
      const fire = ms / all;
      pic('ship', { x: px, y, w, sill }, all, [[0, -face * w * 0.12, w * 0.6, 0.9, -20 * face, 0, face], [0.08, -face * w * 0.1, w * 0.46, 0.92, -20 * face, 1, face], [fire * 0.6, 0, -w * 0.05, 1.02, -13 * face, 1, face], [fire * 0.86, 0, w * 0.015, 1, 3 * face, 1, face], [fire, -face * 7, 0, 1, 1.5 * face, 1, face], [0.88, 0, 5, 1, 0, 1, face], [1, 0, w * 0.2, 1, 5 * face, 0, face]], [
        { color: '#06262c', steps: [[0, 0.85], [fire * 0.3, 0.5], [fire * 0.55, 0], [1, 0]] },
        { color: '#b8fff0', steps: [[0, 0], [fire * 0.94, 0], ...Array.from({ length: us.hits }, (_, i) => [[Math.min(0.96, fire + (i * GUEST_GAP.gs_ship - 90) / all), 0.3], [Math.min(0.97, fire + (i * GUEST_GAP.gs_ship + 40) / all), 0]] as [number, number][]).flat(), [1, 0]] },
      ]);
      spray(22, [DROP, BEAD], SEAFIRE, px, sill - w * 0.06, { dir: -90, wide: 120, along: true, fast: [320, 1000], g: 1300, big: [18, 46], wait: ms * 0.22 });
      for (let i = 0; i < us.hits; i++) {
        const at = ms - 110 + i * GUEST_GAP.gs_ship;
        const gx = px + face * w * (0.1 - (i % 3) * 0.1);
        const gy = y + w * 0.12;
        flare(SEAFIRE, gx, gy, sized(w * 0.34), { wait: at - 20, ms: 220 });
        put('comet', SEAFIRE, { x: gx, y: gy, to: [b.x, b.y], along: true, w: true1(170), h: true1(64), ms: 130, wait: at, fade: [0.04, 0.04], cover: 0.8 });
      }
    },

    /** 삽이 땅을 찍는다 */
    gs_spade(_c, t, ms) {
      const b = t[0];
      const w = lens(Math.min(210, size(b) * 0.58));
      const y = footOf(b) - w * 0.4;
      prop('spade', '#f0c75a', { x: b.x, y, w }, ms + 230, [[0, w * 0.4, -w * 0.72, 0.94, 24, 0], [0.2, w * 0.34, -w * 0.62, 0.98, 20, 1], [ms / (ms + 230), 0, 0, 1.04, 0, 1], [0.7, 0, 2, 1, -5, 1], [1, w * 0.14, -w * 0.22, 1, 10, 0]]);
    },
    gs_well(c, _t, ms) {
      gather(9, DROP, WATER, c.x, c.y - c.h * 0.1, 110, ms);
    },
    /** 땅이 갈라지고 물기둥이 솟는다 */
    gs_geyser(_c, t, ms) {
      for (const [i, b] of t.slice(0, 4).entries()) {
        const s = size(b);
        put('crack', DEEP, { x: b.x, y: footOf(b), w: s * 1.1, h: s * 0.26, ms: ms + 260, wait: i * 50, grow: [0.3, 1], fade: [0.1, 0.4], cover: 1 });
        wave(WATER, b.x, footOf(b), s, { wait: 90 + i * 50, ms: 420 });
      }
    },
    /** 물로 된 왕관이 떠오르고 셋에게 비처럼 내린다 */
    gs_crown(_c, _t, ms) {
      const { a, z, y, h } = row();
      const x = (a + z) / 2;
      // 적의 이름과 체력 바로 아래까지만 솟는다
      const w = Math.min(h * (k.view().W < 700 ? 1.6 : 1.75), (z - a) * 0.86, 330);
      const sill = y + h * 0.44;
      const top = sill - w * 0.36;
      const all = ms + 700;
      put('smoke', DEEP, { n: 3, x, y: top, w: k.far(w * 1.2), h: k.far(w * 0.8), ms: all, a: 0.5, grow: [0.7, 1], fade: [0.2, 0.25], cover: 1 });
      for (const d of [-0.3, 0, 0.3]) put('beam', WATER, { n: 1, x: x + d * w, y: sill, foot: 0.95, w: k.far(w * 0.3), h: k.far(w * (d ? 0.62 : 0.86)), ms: 380, wait: Math.abs(d) * 160, fade: [0.12, 0.5], cover: 0.8 });
      pic('crown', { x, y: top, w, sill: sill + w * 0.05, ours: true }, all, [[0, 0, w * 0.62, 0.7, 0, 0, 0.8], [0.1, 0, w * 0.4, 0.82, -3, 1, 0.9], [0.27, 0, -w * 0.1, 1.08, 2, 1], [0.38, 0, 0, 1, 0, 1], [0.6, 0, -4, 1.01, 0, 1], [0.74, 0, 0, 1, 0, 1], [0.86, 0, w * 0.04, 1.16, 0, 0], [1, 0, w * 0.04, 1.16, 0, 0]], [
        { color: '#eaf8ff', steps: [[0, 0.9], [0.16, 0.7], [0.36, 0], [0.7, 0], [0.84, 0.9], [1, 0.9]] },
      ]);
      flare(SUNGOLD, x, top + w * 0.02, sized(w * 0.9), { wait: all * 0.27, ms: 360, a: 0.7 });
      spray(18, [DROP, BEAD], WATER, x, top, { dir: -90, wide: 260, along: true, fast: [220, 720], g: 1100, big: [18, 40], wait: all * 0.76 });
      for (let i = 0; i < 26; i++) {
        const b = us.all[i % us.all.length];
        const dx = ((i * 41) % 90) / 90 - 0.5;
        put('bits', i % 4 ? WATER : SUNGOLD, { n: i % 4 ? DROP : GLINT, x: x + dx * w * 0.8, y: top + w * 0.14, to: [b.x + dx * b.w * 0.9, b.y + b.h * 0.34], bow: 46 * Math.sign(b.x - x || 1), pull: true, w: true1(30), h: true1(30), ms: 420, wait: ms * 0.6 + i * 20, fade: [0.12, 0.12], cover: 0.8 });
      }
    },

    gs_claw(_c, t, ms) {
      const b = t[0];
      const w = lens(Math.min(230, size(b) * 0.68));
      prop('claws', '#bff7dc', { x: b.x, y: b.y, w, wait: ms - 60 }, 330, [[0, w * 0.4, -w * 0.4, 1.1, 0, 0], [0.3, 0, 0, 1.06, 0, 1], [0.6, -w * 0.05, w * 0.05, 1, 0, 1], [1, -w * 0.12, w * 0.12, 1, 0, 0]]);
    },
    /** 흰 숨이 바닥을 타고 적들의 발을 얼린다 */
    gs_breath(c, t, ms) {
      const { a, z, foot } = span(t);
      const y = over(c);
      const wide = z - a;
      for (let i = 0; i < 4; i++) put('gust', i % 2 ? AURORA : FROST, { x: 0, y: 0, w: true1(66 - i * 6), h: true1(66 - i * 6), ms: ms + 340, wait: i * 34, wipe: 0.4, a: 0.8, cover: 0.7, path: (u, q) => { const e = 1 - (1 - u) ** 2; return [c.x + (a + wide * (0.1 + i * 0.27) - c.x) * e, y + (foot - 14 - i * 12 - y) * u + Math.sin(u * 7 + q * 8 + i) * 10]; } });
      for (let i = 0; i < 5; i++) smoke(FROST, a + (wide * (i + 0.5)) / 5, foot - 16, k.far(Math.max(90, wide / 4.4)), { wait: ms * 0.5 + i * 26, ms: 620, vy: -20, vx: 30, a: 0.5 });
    },
    /** 하늘 가득한 용의 날개가 적들의 뒤에서 한 번 펴졌다 접힌다 */
    gs_wings(_c, t, ms) {
      const { W, floor } = k.view();
      const { x } = span(t);
      const w = lens(Math.min(W * (W < 700 ? 1.5 : 1.12), floor * 1.42, 960));
      // 큰 적 하나면 머리가 그 뒤에 숨지 않게 옆에 선다
      const tall = t.length === 1 && t[0].h > floor * 0.6;
      const px = tall ? Math.min(W * 0.84, x + size(t[0]) * 0.56) : W < 700 ? W / 2 : Math.min(W - w * 0.44, Math.max(w * 0.44, (x + W / 2) / 2));
      const y = Math.max(w * 0.3, floor * (W < 700 ? 0.36 : 0.42));
      const all = ms + 500;
      const beat = (ms - 60) / all;
      flare(AURORA, px, y - w * 0.12, sized(w * 0.9), { wait: 60, ms: 620, a: 0.55 });
      pic('dragon', { x: px, y, w, back: true }, all, [[0, 0, w * 0.2, 0.66, 0, 0, 0.3], [0.14, 0, w * 0.08, 0.8, 0, 1, 0.4], [0.34, 0, -w * 0.015, 1.03, 0, 1], [beat - 0.1, 0, -w * 0.03, 1.02, 0, 1, 0.9], [beat, 0, w * 0.02, 1.09, 0, 1, 1.03], [0.84, 0, 0, 1.03, 0, 1], [1, 0, -w * 0.05, 1.06, 0, 0]], [
        { color: '#0c2e40', steps: [[0, 0.9], [0.14, 0.7], [0.36, 0], [1, 0]] },
        { color: '#eafff6', steps: [[0, 0], [beat - 0.05, 0], [beat, 0.6], [beat + 0.12, 0], [1, 0]] },
      ]);
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) put('gust', [AURORA, ROSY, FROST][i], { x: 0, y: 0, w: true1(36), h: true1(36), ms: 620, wait: 200 + i * 60, wipe: 0.4, a: 0.6, cover: 0.4, path: (u) => [px + d * w * (0.06 + u * 0.42), y - w * 0.04 + Math.sin(u * 3.1) * -w * (0.1 + i * 0.05) + u * w * 0.12] });
      drift(26, [FLAKE, SIX], FROST, { x: W / 2, y: floor * 0.2, w: W * 0.9, h: floor * 0.3 }, { vy: [90, 260], vx: [-60, 60], big: [18, 44], ms: [620, 1000], late: 260, wait: ms * 0.5 });
    },
  };
  /** 종 하나가 흔들리고 고리가 퍼진다 */
  function ringing(x: number, y: number, w: number, wait: number) {
    pic('toller', { x, y, w, wait }, 640, [[0, 0, -w * 0.3, 0.8, -10, 0], [0.12, 0, 0, 1.1, 13, 1], [0.32, 0, 0, 1.05, -11, 1], [0.52, 0, 0, 1.03, 8, 1], [0.76, 0, 0, 1, -4, 1], [1, 0, 0, 1, 0, 0]], [
      { color: '#fff8d8', steps: [[0, 0.8], [0.12, 0.8], [0.3, 0], [1, 0]] },
    ]);
    for (let i = 0; i < 2; i++) put('halo', i ? BRASS : WINDOW, { x, y, w: k.far(w * 2.4), h: k.far(w * 2), ms: 520, wait: wait + 60 + i * 130, grow: [0.3, 1.15], fade: [0.05, 0.6], a: 0.45 });
  }

  const hits: Brush['hits'] = {
    gs_blade(b, n) {
      const s = size(b);
      arc(n % 3, LILAC, b.x, b.y, s * 0.9, n % 2 ? -34 : 28, { ms: 340, flip: n % 2 > 0 });
      put('crack', PEARL, { x: b.x, y: b.y, w: s * 0.8, h: s * 0.24, turn: 28, ms: 460, grow: [0.6, 1.05], fade: [0, 0.5], cover: 0.7 });
      spray(10, SHARD, LILAC, b.x, b.y, { fast: [240, 820], g: 900, big: [18, 42] });
    },
    gs_echo(b) {
      const s = size(b);
      boom(LILAC, b.x, b.y, s * 0.72, { ms: 320 });
      spray(12, [...SHARD, SLIVER], PEARL, b.x, b.y, { fast: [240, 840], g: 760, big: [18, 44] });
    },
    gs_shards(b) {
      const s = size(b);
      boom(LILAC, b.x, b.y, s * 0.62, { ms: 300 });
      spray(9, SHARD, PEARL, b.x, b.y, { fast: [220, 760], g: 900, big: [18, 40] });
    },
    gs_faces(b, n) {
      const s = size(b);
      for (const [i, d] of [-32, 34].entries()) line(i ? PEARL : LILAC, b.x - Math.cos((d * Math.PI) / 180) * s * 0.6, b.y - Math.sin((d * Math.PI) / 180) * s * 0.6, b.x + Math.cos((d * Math.PI) / 180) * s * 0.6, b.y + Math.sin((d * Math.PI) / 180) * s * 0.6, 40, { wait: i * 40, ms: 300 });
      boom(LILAC, b.x, b.y, s * 0.86);
      spray(n ? 9 : 14, [...SHARD, SLIVER], LILAC, b.x, b.y, { fast: [280, 980], g: 1000, big: [20, 48] });
    },
    gs_broom(b) {
      const s = size(b);
      arc(1, BAMBOO, b.x, b.y + s * 0.2, s * 0.9, -6, { ms: 340, tall: 0.3 });
      spray(10, PETAL, BAMBOO, b.x, footOf(b) - 10, { dir: -50, wide: 90, fast: [240, 760], g: 640, big: [22, 48] });
    },
    gs_tower(b, n) {
      const s = size(b);
      if (!n) wave(BRASS, b.x, footOf(b), s * 1.7, { ms: 560 });
      put('halo', WINDOW, { x: b.x, y: b.y, w: s * 0.95, h: s * 0.85, ms: 460, grow: [0.4, 1.15], fade: [0, 0.5] });
      boom(BRASS, b.x, b.y, s * 0.78);
      spray(10, [GLINT, SLIVER], WINDOW, b.x, b.y, { fast: [240, 820], g: 500, big: [20, 46] });
    },
    gs_lantern(b) {
      const s = size(b);
      flare(REDLIGHT, b.x, b.y, s * 0.72, { ms: 320 });
      boom(REDLIGHT, b.x, b.y, s * 0.6, { ms: 320 });
      spray(11, EMBER, REDLIGHT, b.x, b.y, { fast: [220, 720], g: 380, big: [20, 44] });
    },
    gs_train(b, n, last) {
      const s = size(b);
      boom(n % 2 ? STEAM : WINDOW, b.x - s * 0.1, b.y + s * 0.12, s * (last ? 0.74 : 0.5), { ms: 280 });
      spray(last ? 13 : 7, STREAK, WINDOW, b.x, b.y + s * 0.1, { dir: -20, wide: 120, along: true, fast: [320, 980], g: 700, big: [18, 40] });
    },
    gs_arrive(b) {
      const s = size(b);
      put('beam', WINDOW, { n: 0, x: b.x, y: footOf(b), foot: 0.95, w: s * 0.5, h: s * 1.1, ms: 420, fade: [0.05, 0.5], cover: 0.6 });
      boom(WINDOW, b.x, b.y, s * 0.8);
      spray(11, [STREAK, GLINT], WINDOW, b.x, b.y, { dir: -20, wide: 150, along: true, fast: [300, 1000], g: 700, big: [20, 44] });
    },
    gs_cannon(b) {
      const s = size(b);
      boom(SEAFIRE, b.x, b.y, s * 0.78, { ms: 360 });
      smoke(STEAM, b.x, b.y - s * 0.06, s * 0.6, { wait: 80, ms: 600, a: 0.6 });
      spray(12, [EMBER, ...ROCK], SEAFIRE, b.x, b.y, { fast: [280, 900], g: 1100, big: [18, 44] });
    },
    gs_aim(b) {
      const s = size(b);
      boom(SEAFIRE, b.x, b.y, s * 0.46, { ms: 280 });
      wave(SEAFIRE, b.x, footOf(b), s * 1.1, { ms: 480 });
    },
    gs_ship(b, _n, last) {
      const s = size(b);
      boom(SEAFIRE, b.x, b.y, s * (last ? 0.95 : 0.72), { ms: 380 });
      put('splash', TIDE, { x: b.x, y: footOf(b) - s * 0.3, w: s * 0.9, h: s * 0.9, ms: 460, fade: [0, 0.35], cover: 0.8 });
      spray(last ? 16 : 10, [DROP, EMBER], SEAFIRE, b.x, b.y, { dir: -90, wide: 200, along: true, fast: [300, 1000], g: 1300, big: [20, 48] });
    },
    gs_spade(b) {
      const s = size(b);
      const y = footOf(b) - s * 0.1;
      boom(SUNGOLD, b.x, y, s * 0.6, { ms: 300 });
      put('crest', SANDY, { x: b.x, y: footOf(b), w: s * 1.05, ms: 440, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.9 });
      spray(18, [...ROCK, BEAD], SANDY, b.x, y, { dir: -80, wide: 110, fast: [300, 960], g: 1700, big: [16, 44] });
    },
    gs_geyser(b) {
      const s = size(b);
      const y = footOf(b);
      put('splash', WATER, { x: b.x, y: y - s * 0.4, w: s * 0.8, h: s * 1.2, ms: 560, fade: [0, 0.35], cover: 0.85 });
      put('beam', WATER, { n: 1, x: b.x, y: y + 4, foot: 0.95, w: s * 0.42, h: s * 1.1, ms: 420, fade: [0.04, 0.5], cover: 0.8 });
      spray(12, [DROP, BEAD], WATER, b.x, y - s * 0.3, { dir: -90, wide: 100, along: true, fast: [320, 960], g: 1500, big: [18, 44] });
    },
    gs_claw(b) {
      const s = size(b);
      for (let i = 0; i < 3; i++) arc(i, i === 1 ? AURORA : FROST, b.x + (i - 1) * s * 0.14, b.y, s * 0.78, -52, { wait: i * 18, tall: 0.26, ms: 320 });
      spray(10, ICE, FROST, b.x, b.y, { dir: 130, wide: 110, fast: [260, 860], g: 1000, big: [18, 42] });
    },
    gs_breath(b) {
      const s = size(b);
      put('ice', FROST, { x: b.x, y: footOf(b) + 6, foot: 0.95, w: s * 0.8, h: s * 0.8, ms: 620, fade: [0, 0.35], cover: 0.9 });
      spray(7, [FLAKE, SIX], FROST, b.x, b.y, { fast: [140, 520], g: 200, big: [20, 44] });
    },
    gs_wings(b) {
      const s = size(b);
      put('ice', FROST, { x: b.x, y: footOf(b) + 6, foot: 0.95, w: s * 0.85, h: s * 0.85, ms: 680, fade: [0, 0.35], cover: 0.9 });
      boom(AURORA, b.x, b.y, s * 0.8);
      spray(10, [...ICE, FLAKE], FROST, b.x, b.y, { dir: 90, wide: 200, fast: [240, 860], g: 700, big: [18, 46] });
    },
  };

  const helps: Brush['helps'] = {
    gs_bell([b]) {
      const w = Math.min(120, b.h * 0.95);
      prop('pagoda', '#f0d27a', { x: b.x, y: b.y - b.h * 0.3, w }, 620, [[0, 0, -w * 0.5, 1.1, 0, 0], [0.24, 0, 0, 1, 0, 1], [0.32, 0, 3, 1, 0, 1], [0.72, 0, 0, 1, 0, 1], [1, 0, -w * 0.16, 0.7, 0, 0]]);
      put('halo', WINDOW, { x: b.x, y: b.y - b.h * 0.2, w: k.far(b.w * 1.5), h: k.far(b.h * 1.2), ms: 520, wait: 130, grow: [0.4, 1.1], fade: [0.05, 0.6], a: 0.8 });
    },
    gs_again([b]) {
      put('halo', WINDOW, { x: b.x, y: b.y, w: k.far(b.w * 1.5), h: k.far(b.h * 1.3), ms: 520, grow: [0.6, 1.1], fade: [0.1, 0.6] });
      drift(9, GLINT, WINDOW, b, { vy: [-150, -50], big: [18, 40], ms: [460, 780] });
    },
    gs_well([b]) {
      const w = Math.min(120, b.h * 0.95);
      prop('well', '#cfe9ff', { x: b.x, y: b.y - b.h * 0.3, w }, 640, [[0, 0, w * 0.4, 0.7, 0, 0], [0.26, 0, -4, 1.06, 0, 1], [0.4, 0, 0, 1, 0, 1], [0.74, 0, 0, 1, 0, 1], [1, 0, -w * 0.16, 0.7, 0, 0]]);
      spray(10, [DROP, BEAD], WATER, b.x, b.y - b.h * 0.2, { dir: -90, wide: 120, along: true, fast: [160, 460], g: 900, big: [16, 34], wait: 120 });
    },
    gs_crown: (t) => t.forEach((b, i) => {
      put('halo', WATER, { x: b.x, y: b.y, w: k.far(b.w * 1.4), h: k.far(b.h * 1.2), ms: 560, wait: i * 70, grow: [0.5, 1.1], fade: [0.05, 0.6], a: 0.8 });
      spray(7, [DROP, BEAD], WATER, b.x, b.y + b.h * 0.3, { dir: -90, wide: 130, along: true, fast: [130, 380], g: 800, big: [14, 30], wait: i * 70 });
    }),
  };

  const seven = scenes7(k, { prop, pic }, () => us);
  Object.assign(casts, seven.casts);
  Object.assign(hits, seven.hits);
  Object.assign(helps, seven.helps);
  return {
    casts,
    hits,
    helps,
    lend(to: GuestHost) {
      host = to;
    },
    begin(at: GuestCast) {
      us = at;
    },
    /** 되비출 때: 비추는 사람 앞에 수정이 한 겹 선다 */
    paned(b: Box) {
      for (const d of [-1, 0, 1]) put('bits', d ? LILAC : PEARL, { n: SHARD[d ? 0 : 1], x: b.x + d * b.w * 0.34, y: b.y, w: k.far(b.w * 0.62), h: k.far(b.h * 0.95), ms: 520, wait: (d + 1) * 26, turn: d * 12, grow: [0.6, 1.05], fade: [0.14, 0.5], a: 0.85, cover: 0.4 });
      flare(LILAC, b.x, b.y, k.far(b.w * 1.3), { ms: 320, a: 0.8 });
    },
    /** 한 층이 울린다 */
    chimed(b: Box) {
      put('halo', WINDOW, { x: b.x, y: b.y, w: k.far(b.w * 2), h: k.far(b.h * 1.4), ms: 360, grow: [0.4, 1.1], fade: [0.05, 0.6], a: 0.8 });
    },
    /** 큰 종: 가운데 위에서 한 번 울리고 고리가 적 모두를 지나간다 */
    tolled(t: Box[]) {
      const { W, floor } = k.view();
      const { a, z, x } = span(t);
      const w = lens(Math.min(240, floor * 0.42, W * 0.44));
      const y = Math.max(w * 0.56, floor * 0.2);
      ringing(Math.min(W - w * 0.6, Math.max(w * 0.6, x)), y, w, 0);
      for (let i = 0; i < 2; i++) put('ring', i ? BRASS : WINDOW, { n: i, x, y: floor * 0.6, w: k.far((z - a) * 1.25 + 80), h: k.far(floor * 0.5), ms: 560, wait: 190 + i * 110, grow: [0.15, 1], fade: [0.02, 0.5], cover: 0.6 });
    },
    toll(b: Box) {
      const s = size(b);
      put('halo', WINDOW, { x: b.x, y: b.y, w: s * 0.8, h: s * 0.72, ms: 420, grow: [0.4, 1.12], fade: [0, 0.5] });
      boom(BRASS, b.x, b.y, s * 0.55, { ms: 320 });
    },
    /** 포탄 하나가 하늘에서 떨어진다. ms 뒤에 닿는다 */
    shell(b: Box, n: number, ms: number) {
      const dx = ((n * 47) % 80) - 40;
      put('comet', SEAFIRE, { x: b.x + dx * 3, y: -40, to: [b.x + dx * 0.7, b.y + b.h * 0.12], pull: true, along: true, w: 170, h: 62, ms, fade: [0.1, 0.03], cover: 0.8 });
    },
    burst(b: Box, n: number) {
      const s = size(b);
      const x = b.x + (((n * 47) % 80) - 40) * 0.7;
      const y = b.y + b.h * 0.12;
      boom(SEAFIRE, x, y, s * 0.5, { ms: 320 });
      put('crest', DUST, { x, y: footOf(b), w: s * 0.8, ms: 400, grow: [0.4, 1.1], fade: [0, 0.6], cover: 0.8 });
      spray(8, [EMBER, ...ROCK], SEAFIRE, x, y, { dir: -90, wide: 200, fast: [260, 820], g: 1300, big: [16, 38] });
    },
    /** 우물의 물이 셋에게 튄다 */
    splashed(from: Box, t: Box[]) {
      t.forEach((b, i) => {
        for (let n = 0; n < 4; n++) put('bits', WATER, { n: DROP, x: from.x, y: from.y, to: [b.x + (n - 1.5) * 14, b.y], bow: 60 + n * 12, along: true, flip: true, w: 34, h: 20, ms: 300, wait: i * 50 + n * 22, fade: [0.05, 0.1], cover: 0.8 });
      });
      wave(WATER, from.x, from.y + from.h * 0.3, from.w * 2, { ms: 420 });
    },
    /** 우물의 물 한 방울이 기력 칸으로 간다 */
    filled(from: Box, to: Box) {
      put('comet', WATER, { x: from.x, y: from.y, to: [to.x, to.y], bow: -40, along: true, w: 90, h: 34, ms: 260, fade: [0.05, 0.05], cover: 0.8 });
      flare(WATER, to.x, to.y, 90, { wait: 230, ms: 260 });
    },
    /** 날개 그림자가 얼굴 칸 위에서 한 번 펴지거나(on) 접힌다 */
    winged(b: Box, on: boolean) {
      const w = Math.min(190, b.w * 1.7, b.h * 1.8);
      const [open, shut] = [1, 0.16];
      pic('dragon', { x: b.x, y: b.y - b.h * 0.16, w, ours: true }, 480, [[0, 0, 0, 0.9, 0, 0, on ? shut : open], [0.2, 0, -4, 1, 0, 1, on ? 0.5 : open], [0.55, 0, -8, 1.05, 0, 1, on ? open : 0.5], [1, 0, on ? -16 : 6, 1, 0, 0, on ? open : shut]]);
      drift(7, [FLAKE, SIX], on ? AURORA : FROST, b, { vy: [-140, -40], big: [16, 34], ms: [460, 760] });
    },
  };
}
