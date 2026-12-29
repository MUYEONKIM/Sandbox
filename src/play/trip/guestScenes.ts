import type { Brush } from './forkScenes';
import type { Box } from './scenes';

/**
 * 랜드마크의 손님 여섯의 이펙트(2026-12-29). 사람마다 손에 쥔 것이 보이는 공격, 새 효과, 필살기 하나씩이다. 어느 기술이 어느 장면인지는 guests.ts.
 * 물건은 props-guests.webp의 붓 그림을 전투 화면이 놓아 주고(GuestHost), 튀고 번지는 것은 효과 층의 조각이다.
 * 우리에게 쓰는 것은 얼굴 칸의 높이에 머문다: 적을 가리지 않는다.
 */
type Hue = readonly [number, number];
/** [때(0~1), 옆으로, 아래로, 크기, 기울기, 짙기, 가로만의 크기(없으면 1)] */
export type PropStep = readonly [number, number, number, number, number, number, number?];
/** cut은 위에서부터 잘라 낼 비율(층마다 켜지는 불), back은 적들의 뒤 */
export interface PropAt { x: number; y: number; w: number; wait?: number; cut?: number; back?: boolean }
export interface GuestHost {
  prop(name: string, color: string, at: PropAt, ms: number, steps: readonly PropStep[]): void;
}
export interface GuestCast {
  who: string;
  /** 우리 셋의 칸 */
  all: Box[];
  /** 때리는 수 */
  hits: number;
}

/** 기술을 쓴 때부터 첫 터짐까지, 다음 터짐까지(ms) */
export const GUEST_CAST: Record<string, number> = {
  gs_blade: 170, gs_echo: 260, gs_shards: 300, gs_faces: 700, gs_broom: 190, gs_bell: 260, gs_tower: 860, gs_lantern: 210, gs_again: 280, gs_train: 260, gs_arrive: 760,
  gs_cannon: 230, gs_aim: 280, gs_ship: 720, gs_spade: 190, gs_well: 280, gs_geyser: 250, gs_crown: 520, gs_claw: 130, gs_breath: 330, gs_wings: 640,
};
export const GUEST_GAP: Record<string, number> = { gs_blade: 150, gs_shards: 60, gs_faces: 80, gs_broom: 70, gs_tower: 50, gs_train: 130, gs_arrive: 60, gs_cannon: 90, gs_ship: 190, gs_geyser: 80, gs_breath: 50, gs_wings: 60 };
export const GUEST_SLIM: Record<string, number> = { gs_faces: 0.74, gs_tower: 0.72, gs_arrive: 0.72, gs_ship: 0.76, gs_wings: 0.7, gs_breath: 0.78, gs_geyser: 0.8 };
/** 있는 소리에서 고른 것 */
export const GUEST_VOICE: Record<string, string> = {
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
export const GUEST_DYES: Record<string, readonly [Hue, Hue]> = {
  visitor_01: [LILAC, PEARL], visitor_02: [BAMBOO, BRASS], visitor_03: [WINDOW, STEAM], visitor_04: [SEAFIRE, BRASS], visitor_05: [WATER, SUNGOLD], visitor_06: [FROST, AURORA],
};
/** 되비친 장면의 두 색 */
export const MIRRORED: readonly [Hue, Hue] = [LILAC, PEARL];
/** 우리 셋의 칸 둘레에 서는 작은 탑의 층마다의 윗변(그림 높이의 비율, 아래층부터) */
export const STOREYS = [0.705, 0.56, 0.415, 0.262, 0.03];

export function guestScenes(k: Brush, dark: { DEEP: Hue; DUSK: Hue; DUST: Hue }) {
  const { put, size, footOf, spray, drift, gather, arc, boom, wave, smoke, flare, line } = k;
  const { DEEP, DUSK, DUST } = dark;
  let host: GuestHost | null = null;
  let us: GuestCast = { who: '', all: [], hits: 1 };
  /** 화면의 거리로 재는 조각은 기술의 크기로 줄지 않게 */
  const true1 = (w: number) => w / k.slim();
  const prop: GuestHost['prop'] = (...a) => host?.prop(...a);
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
      const w = Math.min(250, size(b) * 0.66);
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
      const w = Math.min(floor * 0.34, W * 0.2, 150);
      const wide = Math.min(W - w * 1.1, Math.max(z - a, w * 3.4));
      const mid = Math.min(W - w * 0.55 - wide / 2, Math.max(w * 0.55 + wide / 2, x));
      const all = ms + 460;
      for (let i = 0; i < n; i++) {
        const px = mid + (i / (n - 1) - 0.5) * wide;
        const py = floor * 0.33 - Math.sin((i / (n - 1)) * Math.PI) * floor * 0.1;
        const turn = 170 + i * 92;
        const tilt = (i - 2) * 5;
        put('smoke', DUSK, { n: 3, x: px, y: py, w: true1(w * 1.25), h: true1(w * 1.5), ms: all, wait: i * 24, a: 0.7, grow: [0.8, 1], fade: [0.14, 0.24], cover: 1 });
        prop('visage', '#59408c', { x: px, y: py, w, wait: i * 24 }, turn, [[0, 0, 14, 0.9, tilt, 0, 0.75], [0.5, 0, 0, 1, tilt, 0.95, 0.7], [1, 0, 0, 1, tilt, 0.95, 0.04]]);
        prop('visage', '#f1e6ff', { x: px, y: py, w, wait: i * 24 + turn }, all - turn, [[0, 0, 0, 1, tilt, 1, 0.04], [0.18, 0, 0, 1.08, tilt, 1], [0.34, 0, 0, 1, tilt, 1], [0.74, 0, 0, 1, tilt, 1], [1, 0, 8, 1.05, tilt, 0]]);
        flare(LILAC, px, py, w * 0.9, { wait: i * 24 + turn, ms: 240, a: 0.7 });
      }
    },

    /** 대빗자루가 발밑을 쓸고 지나간다 */
    gs_broom(_c, t, ms) {
      const { a, z, foot } = span(t);
      const one = t.length === 1;
      const w = Math.min(250, size(t[0]) * 0.72);
      const from = one ? t[0].x - w * 0.8 : a;
      const to = one ? t[0].x + w * 0.3 : z;
      const all = ms + (one ? 190 : 330);
      prop('broom', '#e9d59a', { x: from, y: foot - w * 0.36, w }, all, [[0, -w * 0.3, -w * 0.22, 0.94, 22, 0], [0.18, -w * 0.1, -w * 0.08, 1, 18, 1], [0.72, (to - from) * 0.86, 0, 1.03, -14, 1], [1, to - from + w * 0.2, -w * 0.12, 1, -28, 0]]);
      put('crest', DUST, { x: (from + to) / 2, y: foot, w: true1(Math.max(w * 1.3, to - from)), ms: 520, wait: ms * 0.4, wipe: 0.4, fade: [0, 0.5], cover: 0.8 });
      drift(one ? 9 : 24, PETAL, BAMBOO, { x: (from + to) / 2, y: foot - w * 0.2, w: Math.max(w, to - from), h: w * 0.5 }, { vy: [-220, -50], vx: [160, 420], g: 260, big: [22, 52], ms: [520, 860], late: 160, wait: ms * 0.3, spin: 240 });
    },
    gs_bell(c, _t, ms) {
      gather(8, GLINT, BRASS, c.x, c.y - c.h * 0.2, 110, ms);
    },
    /** 다섯 층에 차례로 불이 켜지고 맨 위의 종이 울린다 */
    gs_tower(_c, t, ms) {
      const { W, floor } = k.view();
      const { x, foot } = span(t);
      const w = Math.min(floor * 0.82, W * 0.62, 400);
      const y = Math.min(foot + 6, floor * 0.98) - w * 0.48;
      const px = Math.min(W - w * 0.4, Math.max(w * 0.4, x));
      const all = ms + 380;
      put('smoke', DUSK, { n: 3, x: px, y, w: true1(w * 0.86), h: true1(w * 1.12), ms: all, a: 0.6, grow: [0.9, 1.02], fade: [0.16, 0.2], cover: 1 });
      prop('pagoda', '#35532f', { x: px, y, w }, all, [[0, 0, w * 0.08, 1, 0, 0], [0.13, 0, 0, 1, 0, 1], [0.86, 0, 0, 1, 0, 1], [1, 0, 0, 1, 0, 0]]);
      STOREYS.forEach((cut, i) => {
        const at = 150 + i * 105;
        prop('pagoda', i === 4 ? '#fff3bd' : '#e8c866', { x: px, y, w, wait: at, cut }, all - at, [[0, 0, 0, 1, 0, 0], [0.12, 0, 0, 1, 0, 1], [0.8, 0, 0, 1, 0, 1], [1, 0, 0, 1, 0, 0]]);
        put('halo', WINDOW, { x: px, y: y - w * 0.5 + w * (cut + 0.09), w: true1(w * 0.55), h: true1(w * 0.2), ms: 260, wait: at, grow: [0.6, 1.1], fade: [0.1, 0.6], a: 0.8 });
      });
      ringing(px, Math.max(w * 0.2, y - w * 0.48), w * 0.36, ms - 210);
    },

    /** 붉은 등이 반원을 그린다 */
    gs_lantern(_c, t, ms) {
      const b = t[0];
      const s = size(b);
      const w = Math.min(170, s * 0.46);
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
      prop('train', '#ffe6a4', { x: b.x, y: y - h * 0.5, w }, ms + 420, [[0, Math.min(a - b.x - 10, -w * 0.8), 0, 0.9, 0, 0], [0.12, Math.min(a - b.x, -w * 0.6), 0, 1, 0, 1], [ms / (ms + 420), 0, 0, 1, 0, 1], [0.76, 0, 0, 1, 0, 1], [1, w * 0.5, 0, 0.98, 0, 0]]);
      line(WINDOW, c.x, c.y - h * 0.4, b.x, b.y - h * 0.4, 26, { ms: ms + 60, wipe: 0.5 });
    },
    /** 유리 기차의 칸이 하나씩 들이받고 지난다 */
    gs_train(_c, t, ms) {
      const b = t[0];
      const s = size(b);
      const w = Math.min(330, s * 0.95);
      const all = ms + us.hits * GUEST_GAP.gs_train + 210;
      const y = footOf(b) - w * 0.3;
      prop('train', '#eaf0ff', { x: b.x, y, w }, all, [[0, -w * 1.05, 0, 0.94, 0, 0], [0.12, -w * 0.82, 0, 0.98, 0, 1], [0.8, w * 0.42, 0, 1, 0, 1], [1, w * 0.95, 0, 1, 0, 0]]);
      put('crest', DUST, { x: b.x, y: footOf(b), w: true1(w * 1.4), ms: all, wipe: 0.6, fade: [0, 0.4], cover: 0.8 });
      for (let i = 0; i < 4; i++) smoke(STEAM, b.x - w * 0.55 + i * w * 0.32, y - w * 0.26, w * 0.34, { wait: 70 + i * 90, ms: 520, vx: -70, vy: -40, a: 0.6 });
    },
    /** 밤 열차가 화면 끝에서 달려와 적들 앞에 선다 */
    gs_arrive(_c, t, ms) {
      const { W, floor } = k.view();
      const { x, foot } = span(t);
      const w = Math.min(W * 0.72, floor * 1.02, 560);
      const px = Math.min(W - w * 0.42, Math.max(w * 0.42, x));
      const y = Math.min(foot + 14, floor * 0.99) - w * 0.27;
      const all = ms + 460;
      const stop = (ms - 130) / all;
      put('smoke', DUSK, { n: 3, x: px, y: y + w * 0.04, w: true1(w * 1.1), h: true1(w * 0.5), ms: all, wait: ms * 0.3, a: 0.6, grow: [0.8, 1], fade: [0.2, 0.2], cover: 1 });
      prop('train', '#fff0be', { x: px, y, w }, all, [[0, -(px + w * 0.6), 0, 1, 0, 1], [stop * 0.8, -w * 0.16, 0, 1, 0, 1], [stop, w * 0.02, 0, 1, 1.5, 1], [stop + 0.07, 0, 0, 1, 0, 1], [0.84, 0, 0, 1, 0, 1], [1, w * 0.05, 0, 1, 0, 0]]);
      // 앞등이 먼저 닿고, 멈출 때 바퀴에서 불꽃이 인다
      line(WINDOW, -W * 0.1, y - w * 0.02, W * 1.02, y + w * 0.02, true1(floor * 0.2), { ms: ms * 0.72, wipe: 0.5, a: 0.55 });
      spray(16, STREAK, WINDOW, px - w * 0.1, foot, { dir: 200, wide: 50, along: true, fast: [320, 980], g: 700, big: [18, 40], wait: ms * 0.62 });
      for (let i = 0; i < 3; i++) smoke(STEAM, px + w * (0.18 - i * 0.2), y - w * 0.24, w * 0.24, { wait: ms * 0.7 + i * 60, ms: 640, vx: -40, vy: -50, a: 0.55 });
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
      const w = Math.min(230, size(b) * 0.66);
      prop('reticle', '#6ff0dc', { x: b.x, y: b.y, w }, ms + 240, [[0, 0, 0, 1.7, -70, 0], [0.24, 0, 0, 1.4, -44, 1], [ms / (ms + 240), 0, 0, 0.92, 0, 1], [0.76, 0, 0, 1, 0, 1], [1, 0, b.h * 0.3, 0.8, 0, 0]]);
    },
    /** 물결 속에서 큰 배가 떠올라 포를 겨눈다 */
    gs_ship(_c, t, ms) {
      const { W, floor } = k.view();
      const b = t[0];
      const w = Math.min(floor * 0.68, W * 0.48, 340);
      const left = b.x > W * 0.42;
      const px = left ? Math.max(w * 0.42, b.x - size(b) * 0.42 - w * 0.36) : Math.min(W - w * 0.42, b.x + size(b) * 0.42 + w * 0.36);
      const y = Math.min(footOf(b), floor * 0.97) - w * 0.36;
      const all = ms + us.hits * GUEST_GAP.gs_ship + 260;
      const face = left ? 1 : -1;
      put('smoke', DEEP, { n: 3, x: px, y: y + w * 0.12, w: true1(w * 1.12), h: true1(w * 1.05), ms: all, a: 0.7, grow: [0.75, 1], fade: [0.24, 0.2], cover: 1 });
      prop('ship', '#bff5ea', { x: px, y, w }, all, [[0, 0, w * 0.66, 0.92, -9 * face, 0, face], [0.16, 0, w * 0.42, 0.96, -7 * face, 0.9, face], [0.42, 0, -w * 0.05, 1.02, 3 * face, 1, face], [0.54, 0, 0, 1, 0, 1, face], [0.86, 0, 4, 1, 1, 1, face], [1, 0, w * 0.14, 1, 2, 0, face]]);
      for (let i = 0; i < 3; i++) put('gust', i % 2 ? SEAFIRE : TIDE, { x: 0, y: 0, w: true1(44), h: true1(44), ms: all, wait: i * 50, wipe: 0.2, cover: 0.9, a: 0.9, path: (u, q) => [px + (u - 0.5) * w * 1.35, y + w * (0.36 + i * 0.05) + Math.sin(u * 9 + q * 9 + i * 2) * 9] });
      spray(16, [DROP, BEAD], SEAFIRE, px, y + w * 0.34, { dir: -90, wide: 110, along: true, fast: [260, 820], g: 1300, big: [18, 42], wait: ms * 0.3 });
      for (let i = 0; i < us.hits; i++) {
        const at = ms - 110 + i * GUEST_GAP.gs_ship;
        const gx = px + face * w * 0.22;
        const gy = y + w * 0.14;
        flare(SEAFIRE, gx, gy, w * 0.4, { wait: at - 20, ms: 220 });
        put('comet', SEAFIRE, { x: gx, y: gy, to: [b.x, b.y], along: true, w: true1(170), h: true1(64), ms: 130, wait: at, fade: [0.04, 0.04], cover: 0.8 });
      }
    },

    /** 삽이 땅을 찍는다 */
    gs_spade(_c, t, ms) {
      const b = t[0];
      const w = Math.min(210, size(b) * 0.58);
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
      const w = Math.min(h * 1.6, (z - a) * 0.5, 210);
      const top = y - h * 0.5;
      const all = ms + 760;
      put('smoke', DEEP, { n: 3, x, y: top, w: true1(w * 1.2), h: true1(w * 0.9), ms: all, a: 0.5, grow: [0.7, 1], fade: [0.2, 0.25], cover: 1 });
      prop('crown', '#8fd0ff', { x, y: top, w }, all, [[0, 0, w * 0.42, 0.55, 0, 0], [0.14, 0, w * 0.2, 0.8, 0, 1], [0.32, 0, -4, 1.06, 0, 1], [0.42, 0, 0, 1, 0, 1], [0.86, 0, -4, 1, 0, 1], [1, 0, w * 0.12, 1.06, 0, 0]]);
      for (let i = 0; i < 26; i++) {
        const b = us.all[i % us.all.length];
        const dx = ((i * 41) % 90) / 90 - 0.5;
        put('bits', i % 4 ? WATER : SUNGOLD, { n: i % 4 ? DROP : GLINT, x: x + dx * w * 0.8, y: top + w * 0.14, to: [b.x + dx * b.w * 0.9, b.y + b.h * 0.34], bow: 46 * Math.sign(b.x - x || 1), pull: true, w: true1(30), h: true1(30), ms: 420, wait: ms * 0.6 + i * 20, fade: [0.12, 0.12], cover: 0.8 });
      }
    },

    gs_claw(_c, t, ms) {
      const b = t[0];
      const w = Math.min(230, size(b) * 0.68);
      prop('claws', '#bff7dc', { x: b.x, y: b.y, w, wait: ms - 60 }, 330, [[0, w * 0.4, -w * 0.4, 1.1, 0, 0], [0.3, 0, 0, 1.06, 0, 1], [0.6, -w * 0.05, w * 0.05, 1, 0, 1], [1, -w * 0.12, w * 0.12, 1, 0, 0]]);
    },
    /** 흰 숨이 바닥을 타고 적들의 발을 얼린다 */
    gs_breath(c, t, ms) {
      const { a, z, foot } = span(t);
      const y = over(c);
      const wide = z - a;
      for (let i = 0; i < 4; i++) put('gust', i % 2 ? AURORA : FROST, { x: 0, y: 0, w: true1(66 - i * 6), h: true1(66 - i * 6), ms: ms + 340, wait: i * 34, wipe: 0.4, a: 0.8, cover: 0.7, path: (u, q) => { const e = 1 - (1 - u) ** 2; return [c.x + (a + wide * (0.1 + i * 0.27) - c.x) * e, y + (foot - 14 - i * 12 - y) * u + Math.sin(u * 7 + q * 8 + i) * 10]; } });
      for (let i = 0; i < 5; i++) smoke(FROST, a + (wide * (i + 0.5)) / 5, foot - 16, true1(Math.max(90, wide / 4.4)), { wait: ms * 0.5 + i * 26, ms: 620, vy: -20, vx: 30, a: 0.5 });
    },
    /** 하늘 가득한 용의 날개가 적들의 뒤에서 한 번 펴졌다 접힌다 */
    gs_wings(_c, t, ms) {
      const { W, floor } = k.view();
      const { x } = span(t);
      const w = Math.min(W * 0.94, floor * 1.12, 640);
      const px = Math.min(W - w * 0.46, Math.max(w * 0.46, W < 700 ? W / 2 : (x + W / 2) / 2));
      const y = Math.max(w * 0.36, floor * 0.42);
      const all = ms + 500;
      for (const [i, color] of ['#123a4a', '#57d6a2', '#d7fff0'].entries()) prop('wings', color, { x: px, y, w: w * (1 - i * 0.045), wait: i * 26, back: true }, all, [[0, 0, w * 0.1, 0.72, 0, 0, 0.16], [0.16, 0, w * 0.05, 0.82, 0, i === 2 ? 0.55 : 0.9, 0.3], [0.4, 0, -w * 0.02, 1.03, 0, i === 2 ? 0.55 : 0.9], [(ms - 60) / all, 0, 0, 1, 0, i === 2 ? 0.55 : 0.9], [0.78, 0, w * 0.02, 0.98, 0, i === 2 ? 0.45 : 0.8, 0.86], [1, 0, w * 0.1, 0.84, 0, 0, 0.2]]);
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) put('gust', [AURORA, ROSY, FROST][i], { x: 0, y: 0, w: true1(36), h: true1(36), ms: 620, wait: 200 + i * 60, wipe: 0.4, a: 0.6, cover: 0.4, path: (u) => [px + d * w * (0.06 + u * 0.42), y - w * 0.04 + Math.sin(u * 3.1) * -w * (0.1 + i * 0.05) + u * w * 0.12] });
      drift(20, [FLAKE, SIX], FROST, { x: W / 2, y: floor * 0.2, w: W * 0.9, h: floor * 0.3 }, { vy: [90, 260], vx: [-60, 60], big: [18, 44], ms: [620, 1000], late: 260, wait: ms * 0.5 });
    },
  };
  /** 종 하나가 흔들리고 고리가 퍼진다 */
  function ringing(x: number, y: number, w: number, wait: number) {
    prop('bell', '#ffe08a', { x, y, w, wait }, 640, [[0, 0, -8, 0.7, -16, 0], [0.12, 0, 0, 1.12, 16, 1], [0.32, 0, 0, 1.06, -14, 1], [0.52, 0, 0, 1.04, 11, 1], [0.76, 0, 0, 1, -5, 1], [1, 0, 0, 1, 0, 0]]);
    for (let i = 0; i < 2; i++) put('halo', i ? BRASS : WINDOW, { x, y, w: true1(w * 2.4), h: true1(w * 2), ms: 520, wait: wait + 60 + i * 130, grow: [0.3, 1.15], fade: [0.05, 0.6], a: 0.8 });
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
      put('halo', WINDOW, { x: b.x, y: b.y - b.h * 0.2, w: true1(b.w * 1.5), h: true1(b.h * 1.2), ms: 520, wait: 130, grow: [0.4, 1.1], fade: [0.05, 0.6], a: 0.8 });
    },
    gs_again([b]) {
      put('halo', WINDOW, { x: b.x, y: b.y, w: true1(b.w * 1.5), h: true1(b.h * 1.3), ms: 520, grow: [0.6, 1.1], fade: [0.1, 0.6] });
      drift(9, GLINT, WINDOW, b, { vy: [-150, -50], big: [18, 40], ms: [460, 780] });
    },
    gs_well([b]) {
      const w = Math.min(120, b.h * 0.95);
      prop('well', '#cfe9ff', { x: b.x, y: b.y - b.h * 0.3, w }, 640, [[0, 0, w * 0.4, 0.7, 0, 0], [0.26, 0, -4, 1.06, 0, 1], [0.4, 0, 0, 1, 0, 1], [0.74, 0, 0, 1, 0, 1], [1, 0, -w * 0.16, 0.7, 0, 0]]);
      spray(10, [DROP, BEAD], WATER, b.x, b.y - b.h * 0.2, { dir: -90, wide: 120, along: true, fast: [160, 460], g: 900, big: [16, 34], wait: 120 });
    },
    gs_crown: (t) => t.forEach((b, i) => {
      put('halo', WATER, { x: b.x, y: b.y, w: true1(b.w * 1.4), h: true1(b.h * 1.2), ms: 560, wait: i * 70, grow: [0.5, 1.1], fade: [0.05, 0.6], a: 0.8 });
      spray(7, [DROP, BEAD], WATER, b.x, b.y + b.h * 0.3, { dir: -90, wide: 130, along: true, fast: [130, 380], g: 800, big: [14, 30], wait: i * 70 });
    }),
  };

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
      for (const d of [-1, 0, 1]) put('bits', d ? LILAC : PEARL, { n: SHARD[d ? 0 : 1], x: b.x + d * b.w * 0.34, y: b.y, w: true1(b.w * 0.62), h: true1(b.h * 0.95), ms: 520, wait: (d + 1) * 26, turn: d * 12, grow: [0.6, 1.05], fade: [0.14, 0.5], a: 0.85, cover: 0.4 });
      flare(LILAC, b.x, b.y, true1(b.w * 1.3), { ms: 320, a: 0.8 });
    },
    /** 한 층이 울린다 */
    chimed(b: Box) {
      put('halo', WINDOW, { x: b.x, y: b.y, w: true1(b.w * 2), h: true1(b.h * 1.4), ms: 360, grow: [0.4, 1.1], fade: [0.05, 0.6], a: 0.8 });
    },
    /** 큰 종: 가운데 위에서 한 번 울리고 고리가 적 모두를 지나간다 */
    tolled(t: Box[]) {
      const { W, floor } = k.view();
      const { a, z, x } = span(t);
      const w = Math.min(160, floor * 0.36);
      const y = Math.max(w * 0.56, floor * 0.2);
      put('smoke', DUSK, { n: 3, x, y, w: true1(w * 1.5), h: true1(w * 1.3), ms: 620, a: 0.6, grow: [0.8, 1], fade: [0.15, 0.3], cover: 1 });
      ringing(Math.min(W - w * 0.6, Math.max(w * 0.6, x)), y, w, 0);
      for (let i = 0; i < 2; i++) put('ring', i ? BRASS : WINDOW, { n: i, x, y: floor * 0.6, w: true1((z - a) * 1.25 + 80), h: true1(floor * 0.5), ms: 560, wait: 190 + i * 110, grow: [0.15, 1], fade: [0.02, 0.5], cover: 0.6 });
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
      const w = Math.min(150, b.w * 1.4, b.h * 1.5);
      const [open, shut] = [1, 0.12];
      const steps: PropStep[] = [[0, 0, 0, 0.9, 0, 0, on ? shut : open], [0.2, 0, -4, 1, 0, 0.9, on ? 0.5 : open], [0.55, 0, -8, 1.05, 0, 0.9, on ? open : 0.5], [1, 0, on ? -16 : 6, 1, 0, 0, on ? open : shut]];
      prop('wings', '#0f3040', { x: b.x, y: b.y - b.h * 0.2, w: w * 1.06 }, 480, steps);
      prop('wings', '#7be8bb', { x: b.x, y: b.y - b.h * 0.2, w }, 480, steps);
      drift(7, [FLAKE, SIX], on ? AURORA : FROST, b, { vy: [-140, -40], big: [16, 34], ms: [460, 760] });
    },
  };
}
