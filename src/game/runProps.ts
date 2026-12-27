import type Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld } from '../iso';
import { FLAME2, FLAME_MS } from './campfire';
import type { World } from './world';

/**
 * 작은 맵의 물건이 움직이는 모습(2026-12-27): 흔들림, 구르는 바위, 먼지, 상자의 빛과 쇠사슬, 커지는 모닥불, 떨어지는 꾸러미, 줄어드는 체력 막대.
 * 한 번 하고 끝나는 것만 있고, 스스로 치운다. 늘 도는 것은 쉬는 동안의 불꽃 하나다.
 */

/** 맵에 선 물건 하나(GameScene이 띠로 잘라 그린 것) */
export interface RunProp {
  images(): readonly Phaser.GameObjects.Image[];
  /** 그림을 바꾼다. null이면 치운다 */
  art(name: SpriteName | null): void;
  /** 지금 방향의 자리로 다시 놓는다 */
  relay(): void;
}
/** 칸 좌표(소수)의 땅 점을 그때그때 셈하는 것. 화면을 돌려도 따라간다 */
export interface FxHost {
  scene: Phaser.Scene;
  world(): World;
  turning(obj: Phaser.GameObjects.Image, at: () => { x: number; y: number }): void;
  still(obj: Phaser.GameObjects.Image): void;
}

const CHAIN = 'run-chain';
const GLOW = 'run-glow';
const BUNDLE = 'run-bundle';
const HP = 'run-hp';

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  scene.textures.addCanvas(key, c);
  return key;
}
const rects = (g: CanvasRenderingContext2D, color: string, list: readonly (readonly [number, number, number, number])[]) => {
  g.fillStyle = color;
  for (const r of list) g.fillRect(...r);
};

/** 상자를 엑스 자로 감는 쇠사슬(36 × 30) */
const chainArt = (scene: Phaser.Scene) =>
  canvas(scene, CHAIN, 36, 30, (g) => {
    for (const flip of [false, true])
      for (let i = 0; i < 9; i++) {
        const x = flip ? 32 - i * 4 : i * 4;
        const y = 3 + Math.round(i * 2.6);
        // 고리 하나: 어두운 테, 밝은 윗면. 하나씩 건너 옆으로 눕는다.
        rects(g, '#1d1b1f', [[x - 1, y - 1, 6, i % 2 ? 4 : 5]]);
        rects(g, '#8f939c', [[x, y, 4, i % 2 ? 2 : 3]]);
        rects(g, '#d3d7dd', [[x, y, 3, 1]]);
        if (!(i % 2)) rects(g, '#2b2a30', [[x + 1, y + 1, 2, 1]]);
      }
    rects(g, '#1d1b1f', [[13, 11, 10, 11]]);
    rects(g, '#6b6f79', [[14, 12, 8, 9]]);
    rects(g, '#aeb2ba', [[14, 12, 8, 2]]);
    rects(g, '#1d1b1f', [[17, 15, 2, 4]]);
  });
const glowArt = (scene: Phaser.Scene) =>
  canvas(scene, GLOW, 96, 96, (g) => {
    const light = g.createRadialGradient(48, 48, 2, 48, 48, 48);
    light.addColorStop(0, 'rgba(255,236,170,.95)');
    light.addColorStop(0.4, 'rgba(255,206,104,.42)');
    light.addColorStop(1, 'rgba(255,186,80,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 96, 96);
  });
/** 끈으로 묶은 꾸러미(18 × 17) */
const bundleArt = (scene: Phaser.Scene) =>
  canvas(scene, BUNDLE, 18, 17, (g) => {
    rects(g, '#3a2418', [[2, 5, 14, 11], [1, 7, 16, 8], [6, 1, 6, 5]]);
    rects(g, '#b98a55', [[3, 6, 12, 9], [2, 8, 14, 6]]);
    rects(g, '#dcb27a', [[3, 6, 7, 3], [7, 2, 4, 2]]);
    rects(g, '#a3412f', [[5, 5, 8, 2], [8, 6, 2, 9]]);
  });

export class RunFx {
  private readonly live = new Set<Phaser.GameObjects.Image>();
  private flame: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly host: FxHost) {}

  private ground(x: number, y: number) {
    const at = gridToWorld(x, y);
    at.y -= this.host.world().groundLift(Math.floor(x), Math.floor(y));
    return at;
  }
  private add(key: string, x: number, y: number, frame?: string) {
    const at = this.ground(x, y);
    const image = this.host.scene.add.image(at.x, at.y, key, frame);
    this.live.add(image);
    this.host.turning(image, () => gridToWorld(x, y));
    return image;
  }
  private drop(image: Phaser.GameObjects.Image) {
    if (!this.live.delete(image)) return;
    this.host.still(image);
    this.host.scene.tweens.killTweensOf(image);
    image.destroy();
  }
  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((done) => {
      this.host.scene.tweens.add({ ...config, onComplete: () => done(), onStop: () => done() });
    });
  }

  /** 물건이 제자리에서 좌우로 흔들린다 */
  async shake(prop: RunProp, times: number, ms: number, wide = 2) {
    const base = prop.images().map((image) => ({ image, x: image.x }));
    const v = { x: 0 };
    const move = () => base.forEach(({ image, x }) => image.active && image.setX(x + Math.round(v.x)));
    for (let i = 0; i < times * 2; i++) await this.tween({ targets: v, x: (i % 2 ? -1 : 1) * wide, duration: ms / (times * 2), ease: 'Sine.easeInOut', onUpdate: move });
    prop.relay();
  }

  /** 땅에서 이는 먼지 */
  dust(x: number, y: number, n: number, wide = 1) {
    const { scene } = this.host;
    for (let i = 0; i < n; i++) {
      const puff = this.add('smoke', x, y).setDepth(depthOf(x, y) + 1).setAlpha(0.75).setScale(0.8);
      const side = (n > 1 ? (i / (n - 1)) * 2 - 1 : 0) * 26 * wide;
      scene.tweens.add({ targets: puff, x: puff.x + side, y: puff.y - 5 - Math.random() * 10, scale: 1.7, alpha: 0, duration: 420 + Math.random() * 160, ease: 'Sine.easeOut', onComplete: () => this.drop(puff) });
    }
  }

  /** 바위가 path의 칸(두 칸 너비의 위쪽 귀퉁이)을 차례로 구른다. 다 가면 끝난다 */
  async roll(art: SpriteName, from: readonly [number, number], path: readonly (readonly [number, number])[], ms: number) {
    const ball = this.add(art, from[0] + 1, from[1] + 1).setOrigin(0.5, 1);
    const tall = ball.height;
    const wide = Math.max(ball.width, 1) / 2;
    const line = [from, ...path];
    const v = { t: 0 };
    let dusted = 0;
    await this.tween({
      targets: v,
      t: line.length - 1,
      duration: ms,
      ease: 'Quad.easeIn',
      onUpdate: () => {
        const i = Math.min(line.length - 2, Math.floor(v.t));
        const k = v.t - i;
        const x = line[i][0] + (line[i + 1][0] - line[i][0]) * k + 1;
        const y = line[i][1] + (line[i + 1][1] - line[i][1]) * k + 1;
        const at = this.ground(x, y);
        const start = gridToWorld(from[0] + 1, from[1] + 1);
        ball.setOrigin(0.5, 0.5).setPosition(at.x, at.y - tall / 2 + 12);
        ball.setRotation((at.x - start.x || at.y - start.y) / wide * 1.4);
        ball.setDepth(depthOf(Math.floor(x), Math.floor(y)) + 0.6);
        if (i >= dusted) {
          dusted = i + 1;
          this.dust(x, y, 3, 0.7);
        }
      },
    });
    this.drop(ball);
  }

  /** 바위가 깨져 조각이 튄다 */
  async shatter(art: SpriteName, x: number, y: number) {
    const { scene } = this.host;
    const texture = scene.textures.get(art);
    const size = 19;
    for (let i = 0; i < 9; i++) {
      const key = `bit-${i}`;
      if (!texture.has(key)) texture.add(key, 0, (i % 3) * size, Math.floor(i / 3) * size, size, size);
      const bit = this.add(art, x, y, key).setDepth(depthOf(x, y) + 2).setScale(0.8);
      bit.y -= 24;
      const side = ((i % 3) - 1) * 34 + (Math.random() - 0.5) * 22;
      const top = bit.y - 16 - Math.random() * 20;
      const floor = bit.y + 26 + Math.floor(i / 3) * 5;
      scene.tweens.add({ targets: bit, x: bit.x + side, angle: side * 4, duration: 560 });
      scene.tweens.chain({ targets: bit, tweens: [{ y: top, duration: 170, ease: 'Quad.easeOut' }, { y: floor, duration: 260, ease: 'Quad.easeIn' }, { alpha: 0, duration: 320 }], onComplete: () => this.drop(bit) });
    }
    this.dust(x, y, 9, 1.8);
  }

  /** 여는 상자에서 새는 빛 */
  light(x: number, y: number) {
    const { scene } = this.host;
    const light = this.add(glowArt(scene), x + 0.5, y + 0.5).setDepth(depthOf(x, y) + 0.7).setBlendMode('ADD').setScale(0.2).setAlpha(0);
    light.y -= 18;
    scene.tweens.chain({ targets: light, tweens: [{ scale: 1.5, alpha: 1, duration: 200, ease: 'Quad.easeOut' }, { scale: 1.1, alpha: 0.7, duration: 500 }] });
  }

  /** 상자를 감는 쇠사슬. quiet면 이미 감겨 있던 것 */
  chain(x: number, y: number, quiet = false) {
    const { scene } = this.host;
    const chain = this.add(chainArt(scene), x + 0.5, y + 0.5).setDepth(depthOf(x, y) + 0.7);
    chain.y -= 7;
    if (quiet) return;
    const { y: to } = chain;
    chain.setAlpha(0).setScale(1.7).setY(to - 14);
    scene.tweens.add({ targets: chain, y: to, scale: 1, alpha: 1, duration: 190, ease: 'Back.easeOut' });
  }

  /** 모닥불이 커졌다가 조금 큰 채로 탄다 */
  blaze(x: number, y: number) {
    const { scene } = this.host;
    const { sprite, w, h, ax, ay, frames } = FLAME2;
    const texture = scene.textures.get(sprite);
    if (!texture.has('0')) for (let i = 0; i < frames; i++) texture.add(`${i}`, 0, i * w, 0, w, h);
    const fire = this.add(sprite, x + 0.5, y + 0.5, '0').setOrigin(ax / w, ay / h).setDepth(depthOf(x, y) + 0.7).setScale(0.4);
    fire.y -= 5;
    const glow = this.add(glowArt(scene), x + 0.5, y + 0.5).setDepth(depthOf(x, y) + 0.65).setBlendMode('ADD').setAlpha(0);
    glow.y -= 12;
    scene.tweens.chain({ targets: fire, tweens: [{ scale: 1.45, duration: 320, ease: 'Back.easeOut' }, { scale: 1, duration: 900, ease: 'Sine.easeInOut' }] });
    scene.tweens.chain({ targets: glow, tweens: [{ scale: 2.6, alpha: 0.75, duration: 320 }, { scale: 1.9, alpha: 0.4, duration: 900 }] });
    let frame = 0;
    this.flame?.remove();
    this.flame = scene.time.addEvent({ delay: FLAME_MS, loop: true, callback: () => void fire.setFrame(`${(frame = (frame + 1) % frames)}`) });
  }

  /** 꾸러미가 위에서 떨어져 튄다 */
  async bundle(x: number, y: number) {
    const { scene } = this.host;
    const box = this.add(bundleArt(scene), x + 0.5, y + 0.5).setOrigin(0.5, 1).setDepth(depthOf(x, y) + 0.8);
    const floor = box.y + 4;
    box.setY(floor - 58).setAlpha(0);
    scene.tweens.add({ targets: box, alpha: 1, duration: 80 });
    await this.tween({ targets: box, y: floor, duration: 420, ease: 'Bounce.easeOut' });
  }

  /** 머리 위 체력 막대가 from에서 to로 줄고 사라진다 */
  hurt(at: { x: number; y: number }, from: number, to: number) {
    const { scene } = this.host;
    canvas(scene, HP, 2, 2, (g) => rects(g, '#fff', [[0, 0, 2, 2]]));
    const W = 64;
    const make = (color: number, w: number, h: number) => {
      const bar = scene.add.image(at.x - w / 2, at.y, HP).setOrigin(0, 0.5).setTint(color).setDepth(50_003).setDisplaySize(w, h);
      this.live.add(bar);
      return bar;
    };
    const back = make(0x14100e, W + 4, 9);
    const late = make(0xf2e2c4, W * from, 5).setX(at.x - W / 2);
    const bar = make(0xc23a26, W * to, 5).setX(at.x - W / 2);
    scene.tweens.add({ targets: late, displayWidth: W * to, delay: 260, duration: 420, ease: 'Quad.easeInOut' });
    scene.tweens.add({ targets: [back, late, bar], alpha: 0, delay: 1500, duration: 300, onComplete: () => [back, late, bar].forEach((one) => this.drop(one)) });
  }

  destroy() {
    this.flame?.remove();
    this.flame = null;
    for (const image of [...this.live]) this.drop(image);
  }
}
