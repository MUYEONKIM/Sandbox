import type Phaser from 'phaser';
import { addLight, asLight } from '../art/lightTexture';
import { gridToWorld } from '../iso';
import type { MobsHost } from './plainMobs';
import type { Tile, World } from './world';

/**
 * 도깨비불(2026-12-27): 푸른 불 하나가 자리들(HillSpots.wisp)을 차례로 앞서 떠간다. 다가가면 다음 자리로 미끄러지고, 멀어지면 그 자리에서 기다린다.
 * 마지막 자리에 다 온 사람 앞에서 사라지고, 맵에 다시 들어오면 처음 자리에 있다. 나에게만 보인다.
 * 밤 덮개보다 앞에 그려 낮과 밤에 같은 밝기다. 매 프레임 하는 일은 화면 안일 때 두 그림의 자리를 옮기는 것뿐이다.
 */
const NEAR = 3.4;
const END_NEAR = 2.4;
/** 한 칸을 미끄러지는 때(ms) */
const CELL_MS = 210;
const FADE_MS = 1400;
/** 땅에서 떠 있는 높이와 오르내리는 폭(px) */
const LIFT = 22;
const BOB = 4;
const VIEW_MARGIN = 80;
/** 밤 덮개와 등불 빛(GameScene의 DEPTH_DAYLIGHT) 위, 이름표 아래 */
const DEPTH = 50_000.6;
const FLAME = 'plain-wisp';
const HALO = 'plain-wisp-halo';
const FRAMES = 4;
const FRAME_MS = 130;
const W = 14;
const H = 22;
const R = 48;

/** 불꽃 네 장(흰 속, 푸른 겉)과 둘레의 푸른 빛 한 장 */
function draw(scene: Phaser.Scene) {
  if (scene.textures.exists(FLAME)) return;
  const c = document.createElement('canvas');
  c.width = W * FRAMES;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const image = g.createImageData(c.width, H);
  for (let f = 0; f < FRAMES; f++) {
    for (let y = 0; y < H; y++) {
      // 아래는 둥글고 위로 갈수록 가늘게 흔들린다.
      const up = (H - 1 - y) / (H - 1);
      const half = up < 0.3 ? 5.4 * Math.sqrt(Math.max(0, 1 - ((0.3 - up) / 0.3) ** 2)) : 5.4 * (1 - (up - 0.3) / 0.7) ** 0.8;
      const mid = W / 2 + Math.sin(up * 5 + (f / FRAMES) * Math.PI * 2) * up * 2.6;
      for (let x = 0; x < W; x++) {
        const d = Math.abs(x + 0.5 - mid);
        if (d > half) continue;
        const k = (x + f * W + y * c.width) * 4;
        const [r, gr, b] = d < half * 0.42 && up < 0.62 ? [236, 252, 255] : d < half * 0.74 ? [128, 214, 255] : [44, 128, 232];
        image.data.set([r, gr, b, 255], k);
      }
    }
  }
  g.putImageData(image, 0, 0);
  const texture = scene.textures.addCanvas(FLAME, c);
  for (let f = 0; f < FRAMES; f++) texture?.add(`${f}`, 0, f * W, 0, W, H);
  const halo = new ImageData(R * 2, R * 2);
  for (let y = 0; y < R * 2; y++) {
    for (let x = 0; x < R * 2; x++) {
      const far = Math.min(1, Math.hypot(x + 0.5 - R, y + 0.5 - R) / R);
      halo.data.set([58, 146, 255, Math.round((1 - far) ** 2.2 * 190)], (x + y * R * 2) * 4);
    }
  }
  addLight(scene, HALO, halo);
}

export interface WispHost {
  scene: Phaser.Scene;
  world: World;
  turning: MobsHost['turning'];
  still: MobsHost['still'];
}

/** 부르는 쪽이 옮기는 도깨비불 하나(갈림길의 작은 맵). up은 땅에서 더 떠 있는 높이(px) */
export function looseWisp(host: WispHost, up: number) {
  draw(host.scene);
  const spot = { x: 0, y: 0 };
  const halo = asLight(host.scene.add.image(0, 0, HALO)).setDepth(DEPTH);
  const flame = host.scene.add.image(0, 0, FLAME, '0').setOrigin(0.5, 0.75).setDepth(DEPTH + 0.01);
  for (const obj of [halo, flame]) host.turning(obj, () => gridToWorld(spot.x + 0.5, spot.y + 0.5));
  let alive = true;
  return {
    get alive() {
      return alive;
    },
    /** 칸(소수)과 진하기 k */
    at(x: number, y: number, k: number, now: number) {
      if (!alive) return;
      Object.assign(spot, { x, y });
      const c = gridToWorld(x + 0.5, y + 0.5);
      const top = c.y - host.world.groundLift(Math.round(x), Math.round(y)) - up - Math.sin(now / 620) * BOB;
      flame.setPosition(c.x, top).setAlpha(k);
      halo.setPosition(c.x, top - 2).setAlpha(k);
      const frame = `${Math.floor(now / FRAME_MS) % FRAMES}`;
      if (flame.frame.name !== frame) flame.setFrame(frame);
    },
    drop() {
      if (!alive) return;
      alive = false;
      for (const obj of [flame, halo]) {
        host.still(obj);
        obj.destroy();
      }
    },
  };
}

export class PlainWisp {
  private readonly flame: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private at = 0;
  private x: number;
  private y: number;
  /** 다음 자리로 미끄러지기 시작한 때와 걸리는 때. 0이면 기다리는 중 */
  private from = 0;
  private took = 0;
  private out = false;

  constructor(
    private readonly host: WispHost,
    private readonly way: readonly (readonly [number, number])[],
  ) {
    draw(host.scene);
    [this.x, this.y] = way[0];
    this.halo = asLight(host.scene.add.image(0, 0, HALO)).setDepth(DEPTH);
    this.flame = host.scene.add.image(0, 0, FLAME, '0').setOrigin(0.5, 0.75).setDepth(DEPTH + 0.01);
    for (const obj of [this.halo, this.flame]) host.turning(obj, () => gridToWorld(this.x + 0.5, this.y + 0.5));
    this.place(0);
  }

  update(me: Tile) {
    if (this.out) return;
    const { scene } = this.host;
    const now = scene.time.now;
    if (this.took) {
      const [ax, ay] = this.way[this.at];
      const [bx, by] = this.way[this.at + 1];
      const t = Math.min(1, (now - this.from) / this.took);
      const k = t * t * (3 - 2 * t);
      this.x = ax + (bx - ax) * k;
      this.y = ay + (by - ay) * k;
      if (t >= 1) {
        this.at++;
        this.took = 0;
      }
    } else {
      const far = Math.hypot(this.x - me.x, this.y - me.y);
      const next = this.way[this.at + 1];
      if (next && far <= NEAR) {
        this.from = now;
        this.took = Math.hypot(next[0] - this.x, next[1] - this.y) * CELL_MS;
      } else if (!next && far <= END_NEAR) {
        this.out = true;
        scene.tweens.add({ targets: [this.flame, this.halo], alpha: 0, duration: FADE_MS, onComplete: () => [this.flame, this.halo].forEach((obj) => obj.setVisible(false)) });
        return;
      }
    }
    const view = scene.cameras.main.worldView;
    const c = gridToWorld(this.x + 0.5, this.y + 0.5);
    const inside = c.x > view.x - VIEW_MARGIN && c.x < view.right + VIEW_MARGIN && c.y > view.y - VIEW_MARGIN && c.y < view.bottom + VIEW_MARGIN;
    if (inside !== this.flame.visible) for (const obj of [this.flame, this.halo]) obj.setVisible(inside);
    if (inside) this.place(now);
  }

  private place(now: number) {
    const c = gridToWorld(this.x + 0.5, this.y + 0.5);
    const y = c.y - this.host.world.groundLift(Math.round(this.x), Math.round(this.y)) - LIFT - Math.sin(now / 620) * BOB;
    this.flame.setPosition(c.x, y);
    this.halo.setPosition(c.x, y - 2);
    const frame = `${Math.floor(now / FRAME_MS) % FRAMES}`;
    if (this.flame.frame.name !== frame) this.flame.setFrame(frame);
  }

  redraw() {
    this.place(this.host.scene.time.now);
  }

  /** 개발 서버에서 재 볼 때 */
  get debug() {
    return { at: this.at, x: this.x, y: this.y, out: this.out };
  }

  destroy() {
    for (const obj of [this.flame, this.halo]) {
      this.host.scene.tweens.killTweensOf(obj);
      this.host.still(obj);
      obj.destroy();
    }
  }
}
