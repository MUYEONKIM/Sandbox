import Phaser from 'phaser';
import { GOLD } from '../art/dragonLook';
import { STEAM_FRAMES, steamArt } from '../art/steam';
import { hash2 } from '../art/pixels';
import { depthOf, gridToWorld } from '../iso';
import { sound } from '../sound/engine';
import type { HillMap } from './hillMaps';
import type { Hill } from './terrain';

/**
 * 얼음 굴(Outland.still.den)의 움직임(2026-12-28): 바닥을 천천히 흐르는 찬 안개, 드문드문 반짝이는 금화, 가끔 굴러 내리는 한 닢, 사람의 입김.
 * 모두 처음 쓸 때 한 번 그려 두고 자리와 장만 바꾼다. 움직임을 줄인 기기에서는 아예 나오지 않는다.
 */
const MIST = 'den-mist';
const MIST_W = 168;
const MIST_H = 40;
const MISTS = 7;
const GLINT = 'den-glint';
const GLINT_STEP = 90;
const GLINTS = [0, 1, 2, 1, 0];
const COIN = 'den-coin';
const COIN_MS = 1000;
const BREATH = 'den-breath';
const FLAKE = 'den-flake';
const BREATH_MS = 1100;
/** 위가 뚫린 굴에 내리는 눈송이의 수와 떨어지는 높이(px) */
const FLAKES = 14;
const FALL_HIGH = 190;
/** 김 한 장이 머무는 동안(ms) */
const STEAM_SLOW_MS = 260;
const TICK_MS = 60;
/** 바닥 위, 사람과 물건 아래 */
const DEPTH_MIST = 0.3;
/** 사람 그림의 가운데에서 입까지(px) */
const MOUTH_UP = 27;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

interface DenHost {
  scene: Phaser.Scene;
  people(): Iterable<{ x: number; y: number; depth: number; visible: boolean }>;
}

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d', { willReadFrequently: true })! };
};

/** 옆으로 길게 누운 안개 세 가지. 네 단의 옅기로 칠해 가장자리가 번지지 않는다. */
function mistArt() {
  const { c, g } = canvas(MIST_W, MIST_H * 3);
  const image = g.createImageData(MIST_W, MIST_H * 3);
  for (let k = 0; k < 3; k++) {
    const lobes = Array.from({ length: 6 }, (_, i) => ({ x: 26 + i * 23 + hash2(i, k + 3) * 10, y: MIST_H / 2 + (hash2(i + 9, k) - 0.5) * 12, a: 22 + hash2(i, k + 20) * 16, b: 6 + hash2(i + 4, k + 8) * 6 }));
    for (let y = 0; y < MIST_H; y++) {
      for (let x = 0; x < MIST_W; x++) {
        let v = 0;
        for (const q of lobes) v = Math.max(v, 1 - Math.hypot((x - q.x) / q.a, (y - q.y) / q.b));
        const step = Math.ceil(Math.max(0, v) * 4 - ((x + y) & 1 ? 0.3 : 0));
        if (step > 0) image.data.set([176, 200, 218, step * 13], (x + (y + k * MIST_H) * MIST_W) * 4);
      }
    }
  }
  g.putImageData(image, 0, 0);
  return c;
}

function glintArt() {
  const { c, g } = canvas(21, 7);
  for (let f = 0; f < 3; f++) {
    g.fillStyle = f === 2 ? '#fff3cc' : '#ecd08a';
    for (let k = -f - (f > 1 ? 1 : 0); k <= f + (f > 1 ? 1 : 0); k++) {
      g.globalAlpha = 1 - Math.abs(k) * 0.26;
      g.fillRect(f * 7 + 3 + k, 3, 1, 1);
      g.fillRect(f * 7 + 3, 3 + k, 1, 1);
    }
  }
  return c;
}

/** 도는 금화 네 장: 앞, 비스듬히, 옆, 비스듬히 */
function coinArt() {
  const { c, g } = canvas(24, 6);
  const hex = (v: number) => `#${v.toString(16).padStart(6, '0')}`;
  [2.4, 1.6, 0.6, 1.6].forEach((a, f) => {
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        const d = Math.hypot((x - 2.5) / (a + 0.5), (y - 2.5) / 2.9);
        if (d > 1) continue;
        g.fillStyle = hex(d > 0.8 ? GOLD[0] : x + y < 4 ? GOLD[4] : GOLD[3]);
        g.fillRect(f * 6 + x, y, 1, 1);
      }
    }
  });
  return c;
}

function breathArt() {
  const { c, g } = canvas(36, 9);
  for (let f = 0; f < 3; f++) {
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 12; x++) {
        const v = 1 - Math.hypot((x - 5.5) / (2.6 + f * 1.5), (y - 4.5) / (1.8 + f * 1.1));
        if (v <= 0 || (f === 2 && (x + y) & 1)) continue;
        g.fillStyle = `rgba(214,230,240,${(v > 0.45 ? 0.5 : 0.28) - f * 0.07})`;
        g.fillRect(f * 12 + x, y, 1, 1);
      }
    }
  }
  return c;
}

interface Heap {
  x: number;
  y: number;
  w: number;
  d: number;
  high: number;
}

export class DenAir {
  private size = 0;
  private hill: Hill | null = null;
  private mists: { image: Phaser.GameObjects.Image; x: number; y: number; born: number; live: number; pace: number }[] = [];
  private heaps: Heap[] = [];
  private glint: Phaser.GameObjects.Image | null = null;
  private coin: Phaser.GameObjects.Image | null = null;
  private breath: Phaser.GameObjects.Image | null = null;
  private ticked = 0;
  private glintAt = 0;
  private coinAt = 0;
  private breathAt = 0;
  private steams: { image: Phaser.GameObjects.Image; x: number; y: number; late: number; frame: number }[] = [];
  private flakes: { image: Phaser.GameObjects.Image; x: number; y: number; late: number; fall: number }[] = [];
  private roll = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private puff = { x: 0, y: 0 };

  constructor(private readonly host: DenHost) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, hill: Hill, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    if (!data.outland?.still?.den || calm?.matches) return;
    const { textures, add, time } = this.host.scene;
    const sheet = (key: string, art: () => HTMLCanvasElement, n: number, w: number, h: number, down = false) => {
      if (textures.exists(key)) return;
      const made = textures.addCanvas(key, art())!;
      for (let f = 0; f < n; f++) made.add(f, 0, down ? 0 : f * w, down ? f * h : 0, w, h);
    };
    sheet(MIST, mistArt, 3, MIST_W, MIST_H, true);
    sheet(GLINT, glintArt, 3, 7, 7);
    sheet(COIN, coinArt, 4, 6, 6);
    sheet(BREATH, breathArt, 3, 12, 9);
    this.hill = hill;
    this.size = hill.size;
    for (let i = 0; i < MISTS; i++) {
      const image = add.image(0, 0, MIST, i % 3).setDepth(DEPTH_MIST).setAlpha(0);
      keep(image);
      this.mists.push({ image, x: 0, y: 0, born: time.now - i * 1700, live: 0, pace: 1 });
    }
    const one = (key: string) => {
      const image = add.image(0, 0, key, 0).setVisible(false);
      keep(image);
      return image;
    };
    this.glint = one(GLINT);
    this.coin = one(COIN);
    this.breath = one(BREATH);
    const pile = /dr-(gold|coin|spill|chest-tip|crown|sack|stacks)/;
    for (const { sprite, x, y, w, d } of data.props ?? []) if (pile.test(sprite)) this.heaps.push({ x, y, w, d, high: textures.exists(sprite) ? textures.get(sprite).getSourceImage().height - (w + d) * 8 : (w + d) * 8 });
    for (const { sprite, x, y } of data.trees) if (pile.test(sprite)) this.heaps.push({ x, y, w: 1, d: 1, high: 8 });
    const { open, steam } = data.outland.still.den;
    if (steam) {
      for (let f = 0; f < STEAM_FRAMES; f++) if (!textures.exists(`__steam${f}`)) textures.addCanvas(`__steam${f}`, steamArt(f));
      steam.forEach(([x, y], i) => {
        const image = add.image(0, 0, '__steam0').setOrigin(0.5, 1).setAlpha(0.85);
        keep(image);
        this.steams.push({ image, x, y, late: i * 3, frame: -1 });
      });
    }
    if (open) {
      if (!textures.exists(FLAKE)) {
        const { c, g } = canvas(2, 2);
        g.fillStyle = '#dfeaf2';
        g.fillRect(0, 0, 2, 2);
        textures.addCanvas(FLAKE, c);
      }
      const [ox, oy, reach] = open;
      for (let i = 0; i < FLAKES; i++) {
        const image = add.image(0, 0, FLAKE).setScale(i % 3 ? 0.5 : 1).setVisible(false);
        keep(image);
        const turn = hash2(i, 5) * Math.PI * 2;
        const far = Math.sqrt(hash2(i, 9)) * reach;
        this.flakes.push({ image, x: ox + Math.cos(turn) * far, y: oy + Math.sin(turn) * far, late: hash2(i, 13), fall: 5200 + hash2(i, 17) * 3000 });
      }
    }
    this.glintAt = time.now + 900;
    this.coinAt = time.now + 5000 + Math.random() * 5000;
    this.breathAt = time.now + 1600;
  }

  /** 화면을 돌린 뒤: 자리가 달라졌으니 감춘다. */
  relayout() {
    for (const image of [this.glint, this.coin, this.breath]) image?.setVisible(false);
    for (const mist of this.mists) mist.live = 0;
  }

  leave() {
    this.hill = null;
    this.mists = [];
    this.heaps = [];
    this.flakes = [];
    this.steams = [];
    this.glint = this.coin = this.breath = null;
  }

  update(time: number) {
    if (!this.mists.length || time - this.ticked < TICK_MS) return;
    this.ticked = time;
    const view = this.host.scene.cameras.main.worldView;
    for (const mist of this.mists) this.flow(mist, time, view);
    this.snow(time);
    for (const steam of this.steams) {
      const f = (Math.floor(time / STEAM_SLOW_MS) + steam.late) % STEAM_FRAMES;
      if (f === steam.frame) continue;
      steam.frame = f;
      const p = gridToWorld(steam.x + 0.5, steam.y + 0.5);
      steam.image.setTexture(`__steam${f}`).setPosition(Math.round(p.x), Math.round(p.y) + 4).setDepth(depthOf(steam.x, steam.y) + 4);
    }
    this.shine(time, view);
    this.tumble(time, view);
    this.breathe(time, view);
  }

  private flow(mist: DenAir['mists'][number], time: number, view: Phaser.Geom.Rectangle) {
    const t = (time - mist.born) / mist.live;
    if (!mist.live || t >= 1) {
      // 화면 가까이의 걷는 바닥에서 새로 피어난다.
      const hill = this.hill!;
      for (let k = 0; k < 12; k++) {
        const x = Math.floor(Math.random() * this.size);
        const y = Math.floor(Math.random() * this.size);
        if (hill.isOutside(x, y)) continue;
        const p = gridToWorld(x + 0.5, y + 0.5);
        if (p.x < view.x - 60 || p.x > view.right + 60 || p.y < view.y - 20 || p.y > view.bottom + 20) continue;
        const pace = (3 + Math.random() * 4) * (hash2(this.size, 3) > 0.5 ? 1 : -1);
        Object.assign(mist, { x: p.x - pace * 5, y: p.y - hill.lift(x, y), born: time, live: 9000 + Math.random() * 5000, pace });
        break;
      }
      mist.image.setAlpha(0);
      return;
    }
    mist.image.setPosition(Math.round(mist.x + (mist.pace * (time - mist.born)) / 1000), Math.round(mist.y)).setAlpha(Math.round(Math.sin(t * Math.PI) * 10) / 10);
  }

  /** 뚫린 천장에서 곧게 내려와 바닥에 닿으며 사라진다. */
  private snow(time: number) {
    for (const { image, x, y, late, fall } of this.flakes) {
      const t = (time / fall + late) % 1;
      const p = gridToWorld(x, y);
      image.setPosition(Math.round(p.x + Math.sin(t * 7 + late * 6) * 5), Math.round(p.y - FALL_HIGH * (1 - t))).setDepth(depthOf(Math.floor(x), Math.floor(y)) + 3).setAlpha(Math.min(0.8, t * 5, (1 - t) * 12)).setVisible(true);
    }
  }

  private near(view: Phaser.Geom.Rectangle) {
    const seen = this.heaps.filter(({ x, y, w, d }) => {
      const p = gridToWorld(x + w / 2, y + d / 2);
      return p.x > view.x && p.x < view.right && p.y > view.y && p.y < view.bottom + 20;
    });
    return seen[Math.floor(Math.random() * seen.length)];
  }

  /** 금화 더미 앞에 놓을 깊이 */
  private front({ x, y, w, d }: Heap) {
    return Math.max(depthOf(x, y), depthOf(x + w - 1, y), depthOf(x, y + d - 1), depthOf(x + w - 1, y + d - 1)) + 2;
  }

  private shine(time: number, view: Phaser.Geom.Rectangle) {
    const glint = this.glint!;
    if (time < this.glintAt) return;
    const f = Math.floor((time - this.glintAt) / GLINT_STEP);
    if (!glint.visible) {
      const heap = this.near(view);
      this.glintAt = heap ? time : time + 1200;
      if (!heap) return;
      const p = gridToWorld(heap.x + heap.w / 2, heap.y + heap.d / 2);
      const up = Math.random();
      const wide = (heap.w + heap.d) * 8 * 0.6 * (1 - up * 0.6);
      glint.setPosition(Math.round(p.x + (Math.random() * 2 - 1) * wide), Math.round(p.y - up * heap.high * 0.7 + (heap.w > 1 ? 2 : 0))).setDepth(this.front(heap)).setFrame(0, false, false).setVisible(true);
      return;
    }
    if (f >= GLINTS.length) {
      glint.setVisible(false);
      this.glintAt = time + 500 + Math.random() * 1100;
    } else glint.setFrame(GLINTS[f], false, false);
  }

  private tumble(time: number, view: Phaser.Geom.Rectangle) {
    const coin = this.coin!;
    if (time < this.coinAt) return;
    if (!coin.visible) {
      const heap = this.near(view);
      this.coinAt = heap && heap.w > 1 ? time : time + 1500;
      if (!heap || heap.w < 2) return;
      const { x, y, w, d, high } = heap;
      const mid = gridToWorld(x + w / 2, y + d / 2);
      const low = [gridToWorld(x, y), gridToWorld(x + w, y), gridToWorld(x, y + d), gridToWorld(x + w, y + d)].sort((a, b) => b.y - a.y);
      const side = low[1 + Math.floor(Math.random() * 2)];
      const k = 0.25 + Math.random() * 0.4;
      const x1 = low[0].x + (side.x - low[0].x) * k;
      this.roll = { x0: mid.x + (x1 - mid.x) * 0.3, y0: mid.y - high * 0.42, x1, y1: low[0].y + (side.y - low[0].y) * k + 3 };
      coin.setDepth(this.front(heap)).setAlpha(1).setVisible(true);
      sound.play('run_coin');
    }
    const t = (time - this.coinAt) / COIN_MS;
    if (t >= 1.7) {
      coin.setVisible(false);
      this.coinAt = time + 9000 + Math.random() * 9000;
      return;
    }
    const at = Math.min(1, t);
    const hop = Math.abs(Math.sin(at * Math.PI * 3.5)) * 5 * (1 - at);
    const { x0, y0, x1, y1 } = this.roll;
    coin.setPosition(Math.round(x0 + (x1 - x0) * at), Math.round(y0 + (y1 - y0) * at * at - hop)).setFrame(t < 1 ? Math.floor((time - this.coinAt) / 70) % 4 : 0, false, false);
    if (t > 1.3) coin.setAlpha(1 - (t - 1.3) / 0.4);
  }

  private breathe(time: number, view: Phaser.Geom.Rectangle) {
    const breath = this.breath!;
    if (time < this.breathAt) return;
    if (!breath.visible) {
      const near = [...this.host.people()].filter((p) => p.visible && view.contains(p.x, p.y));
      this.breathAt = near.length ? time : time + 1500;
      if (!near.length) return;
      const p = near[Math.floor(Math.random() * near.length)];
      this.puff = { x: p.x + 5, y: p.y - MOUTH_UP };
      breath.setDepth(p.depth + 1).setVisible(true);
    }
    const t = (time - this.breathAt) / BREATH_MS;
    if (t >= 1) {
      breath.setVisible(false);
      this.breathAt = time + 1400 + Math.random() * 2200;
      return;
    }
    breath.setPosition(Math.round(this.puff.x + t * 7), Math.round(this.puff.y - t * 5)).setFrame(Math.min(2, Math.floor(t * 3)), false, false).setAlpha(Math.min(1, (1 - t) * 2));
  }
}
