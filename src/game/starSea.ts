import Phaser from 'phaser';
import { bigStars } from '../art/stillSea';
import { gridToWorld } from '../iso';
import { sound } from '../sound/engine';
import type { HillMap } from './hillMaps';
import { hillView, type Hill } from './terrain';

/**
 * 잔잔한 검은 물(Outland.still) 위에서 움직이는 것(2026-12-28): 비친 큰 별 몇이 아주 느리게 밝아졌다 어두워지고, 가끔 별똥별 하나가 물에 비쳐 지나가고, 옅은 동그란 물결 하나가 퍼진다.
 * 물과 비침은 바깥 그림(art/stillSea.ts)에 구워져 있고 여기서는 그 위에 얹기만 한다. 움직임을 줄인 기기에서는 별이 멈춰 있고 별똥별과 물결이 없다.
 */
/** 별똥별 사이(ms)와 지나가는 동안(ms). 10초보다 잦지 않다. */
const FALL_MIN_MS = 14000;
const FALL_MORE_MS = 12000;
const FALL_MS = 1300;
const FALL_LONG = 210;
/** 물결 사이(ms), 그림 장수와 한 장이 머무는 동안 */
const RING_MIN_MS = 6000;
const RING_MORE_MS = 6000;
export const RING_FRAMES = 14;
const RING_STEP_MS = 180;
export const RING_W = 96;
export const RING_H = 48;
/** 별의 밝기를 바꾸는 사이(ms): 느린 움직임이라 매 프레임 바꾸지 않는다 */
const TICK_MS = 90;
/** 바깥 그림(-1) 위, 바닥판(0) 아래 */
const DEPTH_STAR = -0.9;
const DEPTH_FALL = -0.8;
const GLINT = 'still-glint';
const TRAIL = 'still-trail';
const RIPPLE = 'still-ripple';
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** 물에 비친 별빛: 위아래로 긴 가는 십자 */
function glintArt() {
  const c = document.createElement('canvas');
  c.width = 11;
  c.height = 31;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (let k = -15; k <= 15; k++) {
    g.fillStyle = `rgba(226,236,250,${((1 - Math.abs(k) / 16) ** 2 * 0.8).toFixed(3)})`;
    if (k < 5 || k % 4 !== 1) g.fillRect(5, 15 + k, 1, 1);
  }
  for (let k = -5; k <= 5; k++) {
    g.fillStyle = `rgba(226,236,250,${((1 - Math.abs(k) / 6) ** 2 * 0.6).toFixed(3)})`;
    g.fillRect(5 + k, 15, 1, 1);
  }
  g.fillStyle = '#ffffff';
  g.fillRect(5, 14, 1, 3);
  return c;
}

/** 별똥별: 앞이 밝고 뒤로 가늘어지는 한 줄 */
function trailArt() {
  const c = document.createElement('canvas');
  c.width = 72;
  c.height = 3;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (let x = 0; x < 72; x++) {
    g.fillStyle = `rgba(214,228,248,${((x / 71) ** 2.2).toFixed(3)})`;
    g.fillRect(x, 1, 1, 1);
    if (x === 69) g.fillRect(x, 0, 1, 3);
  }
  return c;
}

/** 퍼지는 물결: 점점 큰 납작한 동그라미를 한 줄로 늘어놓은 그림. 움직일 때는 장만 바꾼다. */
export function rippleArt(rgb = '190,208,236') {
  const c = document.createElement('canvas');
  c.width = RING_W * RING_FRAMES;
  c.height = RING_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (let f = 0; f < RING_FRAMES; f++) {
    const t = (f + 1) / RING_FRAMES;
    for (const [r, k] of [[t * 46, 1], [t * 46 - 9, 0.5]]) {
      if (r < 2) continue;
      g.fillStyle = `rgba(${rgb},${(Math.min(1, t * 5) * (1 - t) ** 1.2 * 0.4 * k).toFixed(3)})`;
      const seen = new Set<number>();
      for (let n = 0; n < 400; n++) {
        const x = Math.round(Math.cos((n / 200) * Math.PI) * r);
        const y = Math.round((Math.sin((n / 200) * Math.PI) * r) / 2);
        const key = x * 1000 + y;
        if (seen.has(key)) continue;
        seen.add(key);
        g.fillRect(f * RING_W + RING_W / 2 + x, RING_H / 2 + y, 1, 1);
      }
    }
  }
  return c;
}

export class StarSea {
  private stars: { image: Phaser.GameObjects.Image; x: number; y: number; power: number; seed: number }[] = [];
  private trail: Phaser.GameObjects.Image | null = null;
  private ring: Phaser.GameObjects.Image | null = null;
  private ringAt = 0;
  private ringFrame = -1;
  private fallAt = 0;
  private from = { x: 0, y: 0 };
  private ticked = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, hill: Hill, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    if (!data.outland?.still || data.outland.still.cave || data.outland.still.city || data.outland.still.ash || data.outland.still.hall || data.outland.still.den) return;
    const { textures, add } = this.scene;
    if (!textures.exists(GLINT)) textures.addCanvas(GLINT, glintArt());
    if (!textures.exists(TRAIL)) textures.addCanvas(TRAIL, trailArt());
    if (!textures.exists(RIPPLE)) {
      const made = textures.addCanvas(RIPPLE, rippleArt())!;
      for (let f = 0; f < RING_FRAMES; f++) made.add(f, 0, f * RING_W, 0, RING_W, RING_H);
    }
    bigStars(hillView(hill, 0), data.outland.seed ?? 0).forEach(({ x, y, power }, i) => {
      if (power < 0.7) return;
      const image = add.image(0, 0, GLINT).setDepth(DEPTH_STAR).setBlendMode(Phaser.BlendModes.ADD).setAlpha(power * 0.4);
      this.stars.push({ image, x, y, power, seed: i * 1.7 });
      keep(image);
    });
    this.relayout();
    if (calm?.matches) return;
    this.trail = add.image(0, 0, TRAIL).setOrigin(1, 0.5).setDepth(DEPTH_FALL).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.trail.setRotation(Math.atan2(0.42, -1));
    keep(this.trail);
    this.fallAt = this.scene.time.now + FALL_MIN_MS * 0.5;
    this.ring = add.image(0, 0, RIPPLE, 0).setDepth(DEPTH_STAR).setVisible(false);
    keep(this.ring);
    this.ringAt = this.scene.time.now + 2500;
    this.ringFrame = -1;
  }

  /** 화면을 돌린 뒤: 별을 새 방향에 맞춘다. */
  relayout() {
    for (const { image, x, y } of this.stars) {
      const at = gridToWorld(x, y);
      image.setPosition(Math.round(at.x), Math.round(at.y));
    }
  }

  leave() {
    this.stars = [];
    this.ring = null;
    this.trail = null;
  }

  update(time: number) {
    const { trail } = this;
    if (!trail) return;
    if (time - this.ticked > TICK_MS) {
      this.ticked = time;
      for (const { image, power, seed } of this.stars) image.setAlpha(power * (0.3 + 0.5 * (0.5 + 0.5 * Math.sin(time / 1900 + seed)) ** 2));
    }
    this.spread(time);
    const past = time - this.fallAt;
    if (past < 0) return;
    if (!trail.visible) {
      const view = this.scene.cameras.main.worldView;
      this.from = { x: view.x + view.width * (0.35 + Math.random() * 0.6), y: view.y + view.height * (0.06 + Math.random() * 0.5) };
      trail.setVisible(true);
      sound.play('run_glint');
    }
    const t = past / FALL_MS;
    if (t >= 1) {
      trail.setVisible(false);
      this.fallAt = time + FALL_MIN_MS + Math.random() * FALL_MORE_MS;
      return;
    }
    trail.setPosition(this.from.x - FALL_LONG * t, this.from.y + FALL_LONG * 0.42 * t).setAlpha(Math.sin(Math.PI * t) * 0.75);
  }

  /** 물결 하나: 화면 안의 물 위 별자리 가운데 하나에서 퍼진다. 장이 바뀔 때만 손댄다. */
  private spread(time: number) {
    const { ring } = this;
    if (!ring || time < this.ringAt) return;
    const f = Math.floor((time - this.ringAt) / RING_STEP_MS);
    if (f === this.ringFrame) return;
    if (f >= RING_FRAMES) {
      this.ringFrame = -1;
      this.ringAt = time + RING_MIN_MS + Math.random() * RING_MORE_MS;
      ring.setVisible(false);
      return;
    }
    if (this.ringFrame < 0) {
      const view = this.scene.cameras.main.worldView;
      const near = this.stars.filter(({ image }) => view.contains(image.x, image.y));
      const at = near[Math.floor(Math.random() * near.length)]?.image;
      if (!at) {
        this.ringAt = time + 1500;
        return;
      }
      ring.setPosition(at.x, at.y).setVisible(true);
    }
    this.ringFrame = f;
    ring.setFrame(f, false, false);
  }
}
