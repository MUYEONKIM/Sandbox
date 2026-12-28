import Phaser from 'phaser';
import { hash2 } from '../art/pixels';
import { gridToWorld, worldToGrid } from '../iso';
import type { HillMap } from './hillMaps';

/**
 * 달밤 모래밭(Outland.dune) 위에서 움직이는 것(2026-12-28): 바닥을 낮게 흘러가는 얇은 모래 결이 드문드문 지나가고, 장대에 걸린 천이 느리게 펄럭인다.
 * 그림은 처음 한 번 구워 두고 자리와 장만 바꾼다. 움직임을 줄인 기기에서는 천이 멈춰 있고 모래 결이 없다.
 */
const STREAK = 'dune-streak';
const STREAKS = 7;
const STREAK_W = 132;
const STREAK_H = 74;
const KINDS = 3;
const LIVE_MS = 2600;
/** 한 번 지나가는 동안 가는 거리(칸) */
const REACH = 4.4;
/** 바닥판 위, 사람 아래 */
const DEPTH = 0.02;
const FLAP_FRAMES = 8;
const FLAP_MS = 210;
const TICK_MS = 33;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** 모래 결 세 가지: 칸의 변을 따라 누운 가는 줄 몇 가닥이 끊기며 이어진다. */
function streakArt() {
  const c = document.createElement('canvas');
  c.width = STREAK_W * KINDS;
  c.height = STREAK_H;
  const g = c.getContext('2d')!;
  for (let kind = 0; kind < KINDS; kind++) {
    for (let line = 0; line < 4; line++) {
      const long = 34 + hash2(kind, line) * 62;
      const from = hash2(line, kind + 9) * (STREAK_W - long - 6);
      const off = (line - 1.5) * 6 + (hash2(kind + 5, line) - 0.5) * 4;
      for (let k = 0; k < long; k++) {
        const t = k / long;
        const x = Math.round(from + k);
        const y = Math.round(STREAK_H / 2 + (x - STREAK_W / 2) / 2 + off + Math.sin(k * 0.11 + line * 2) * 1.4);
        const a = Math.sin(Math.PI * t) ** 0.7 * (0.5 + hash2(line, kind + 31) * 0.5);
        if (hash2(x + line * 7, kind + 3) > a + 0.12) continue;
        g.fillStyle = `rgba(214,216,222,${(a * 0.75).toFixed(2)})`;
        g.fillRect(kind * STREAK_W + x, y, 1, 1);
      }
    }
  }
  return c;
}

export class BoneWind {
  private data: HillMap | null = null;
  private streaks: { image: Phaser.GameObjects.Image; x: number; y: number; born: number }[] = [];
  private cloths: { image: Phaser.GameObjects.Image; seed: number; frame: number }[] = [];
  private ticked = 0;

  constructor(private readonly host: { scene: Phaser.Scene; tree: (x: number, y: number) => Phaser.GameObjects.Image | undefined }) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    if (!data.outland?.dune || calm?.matches) return;
    this.data = data;
    const { textures, add, time } = this.host.scene;
    if (!textures.exists(STREAK)) {
      const made = textures.addCanvas(STREAK, streakArt())!;
      for (let f = 0; f < KINDS; f++) made.add(f, 0, f * STREAK_W, 0, STREAK_W, STREAK_H);
    }
    for (let i = 0; i < STREAKS; i++) {
      const image = add.image(0, 0, STREAK, i % KINDS).setDepth(DEPTH).setVisible(false);
      this.streaks.push({ image, x: 0, y: 0, born: time.now + 300 + i * 620 });
      keep(image);
    }
    for (const { sprite, x, y } of data.trees) {
      const image = sprite.includes('bn-banner') ? this.host.tree(x, y) : undefined;
      if (!image) continue;
      this.flap(image);
      this.cloths.push({ image, seed: x * 3 + y, frame: 0 });
    }
  }

  /** 천 그림을 펄럭이는 여덟 장으로 바꾼다. 장대가 있는 왼쪽 위는 제자리이고 아래로 갈수록 많이 흔들린다. */
  private flap(image: Phaser.GameObjects.Image) {
    const { textures } = this.host.scene;
    const { frame } = image;
    const key = `dune-flap-${image.texture.key}`;
    if (!textures.exists(key)) {
      const w = frame.cutWidth + 8;
      const h = frame.cutHeight;
      const c = document.createElement('canvas');
      c.width = w * FLAP_FRAMES;
      c.height = h;
      const g = c.getContext('2d')!;
      for (let f = 0; f < FLAP_FRAMES; f++) {
        for (let y = 0; y < h; y++) {
          // 위쪽 삼분의 일은 매달린 자리, 맨 아래는 모래에 박힌 장대라 움직이지 않는다.
          const low = Math.max(0, Math.min(1, (y / h - 0.2) * 1.8)) * Math.max(0, Math.min(1, (0.9 - y / h) * 8));
          const lean = Math.sin((f / FLAP_FRAMES) * Math.PI * 2 - (y / h) * 5) * low * 2.6;
          g.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY + y, frame.cutWidth, 1, f * w + 4 + Math.round(lean), y, frame.cutWidth, 1);
        }
      }
      const made = textures.addCanvas(key, c)!;
      for (let f = 0; f < FLAP_FRAMES; f++) made.add(f, 0, f * w, 0, w, h);
    }
    image.setTexture(key, 0);
  }

  leave() {
    this.data = null;
    this.streaks = [];
    this.cloths = [];
  }

  update(time: number) {
    if (!this.data || time - this.ticked < TICK_MS) return;
    this.ticked = time;
    for (const cloth of this.cloths) {
      const f = Math.floor(time / FLAP_MS + cloth.seed) % FLAP_FRAMES;
      if (f !== cloth.frame) cloth.image.setFrame((cloth.frame = f), false, false);
    }
    const o = gridToWorld(0, 0);
    const e = gridToWorld(1, 0.12);
    const dx = e.x - o.x;
    const dy = e.y - o.y;
    const { tent } = this.data.outland!.dune!;
    for (const one of this.streaks) {
      const t = (time - one.born) / LIVE_MS;
      if (t < 0) continue;
      const { image } = one;
      if (t >= 1) {
        image.setVisible(false);
        one.born = time + 500 + Math.random() * 1800;
        continue;
      }
      if (!image.visible) {
        const view = this.host.scene.cameras.main.worldView;
        one.x = view.x + Math.random() * view.width;
        one.y = view.y + (0.15 + Math.random() * 0.85) * view.height;
        const at = worldToGrid(one.x + dx * REACH * 0.5, one.y + dy * REACH * 0.5);
        // 천막 안에는 바람이 들지 않는다.
        if (tent && at.gx > tent.box[0] - 5 && at.gy > tent.box[1] - 5 && at.gx < tent.box[2] + 5 && at.gy < tent.box[3] + 5) {
          one.born = time + 400;
          continue;
        }
        image.setFlip(dx < 0, dy < 0).setVisible(true);
      }
      image.setPosition(Math.round(one.x + dx * REACH * t), Math.round(one.y + dy * REACH * t)).setAlpha(Math.sin(Math.PI * t) * 0.5);
    }
  }
}
