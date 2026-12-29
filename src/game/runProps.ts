import type Phaser from 'phaser';
import { BEAM, beamArt } from '../art/shade';
import { assetUrl } from '../assetUrl';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld } from '../iso';
import { FLAME2, FLAME_MS } from './campfire';
import type { World } from './world';

/**
 * 작은 맵의 물건이 움직이는 모습(2026-12-27): 흔들림, 구르는 바위, 먼지, 상자의 빛과 쇠사슬, 커지는 모닥불, 떨어지는 꾸러미, 줄어드는 체력 막대, 번져 가는 울림, 떨어지는 돌, 쇠사슬에 매단 짐.
 * 한 번 하고 끝나는 것만 있고, 스스로 치운다. 늘 도는 것은 쉬는 동안의 불꽃 하나다.
 */

/** 맵에 선 물건 하나(GameScene이 띠로 잘라 그린 것) */
export interface RunProp {
  images(): readonly Phaser.GameObjects.Image[];
  /** 그림을 바꾼다. null이면 치운다 */
  art(name: SpriteName | null): void;
  /** 지금 방향의 자리로 다시 놓는다 */
  relay(): void;
  /** 칸의 땅 가운데를 두고 이만큼 키워 그린다 */
  grow(big: number): void;
}
/** 칸 좌표(소수)의 땅 점을 그때그때 셈하는 것. 화면을 돌려도 따라간다 */
export interface FxHost {
  scene: Phaser.Scene;
  /** 그림을 텍스처로 올리고 그 이름을 준다 */
  texture(name: SpriteName): string;
  world(): World;
  turning(obj: Phaser.GameObjects.Image, at: () => { x: number; y: number }): void;
  still(obj: Phaser.GameObjects.Image): void;
  onTurn(redo: () => void): void;
}

/** 물건을 비추는 금빛 하나 */
export interface Shine {
  on(lit: boolean): void;
  /** 반짝임을 돌린다(장면의 때, ms) */
  turn(now: number): void;
}

/** 쇠사슬에 매단 짐 하나 */
export interface Load {
  /** 매달린 자리에서 이만큼(px) 오르거나(양수) 내린다. ms가 0이면 바로 */
  to(up: number, ms: number): Promise<void>;
  /** 옆으로 이만큼(px) 비켜 있다. 값이 바뀔 때만 옮긴다 */
  sway(dx: number): void;
  /** 땅에 내려 쇠사슬을 푼다. 물건은 이 그림으로 바뀐다. quiet면 바로 */
  land(art: SpriteName, quiet: boolean): void;
}

/** 바닥 그림(GameScene의 DEPTH_GROUND, DEPTH_DECAL) 위, 그늘 아래 */
const DEPTH_LAID = 0.62;
/** 오가는 달빛: 땅에 고인 것과 줄기(그늘 위, 사람 아래), 사람 앞에 옅게 한 번 더(GameScene의 showBeams와 같은 자리) */
const DEPTH_MOON = 0.67;
const DEPTH_MOON_FRONT = 50_000 - 2.9;
const MOON_FRONT = 0.22;
const MOON = 0xbcd6ff;
const POOL = 'run-moon';
const MOONBEAM = 'run-moonbeam';
const LEAF = 'run-leaf';
const MOONLIT = 'run-moonlit';
/** 달빛을 받은 물건의 둘레에 번지는 빛의 너비(px) */
const HALO = 7;
/** 빛이 켜지고 꺼지는 때(ms) */
const MOON_MS = 220;
/** 금빛: 바닥에 고인 것(두 칸 남짓), 위로 옅어지는 기둥, 도는 반짝임의 수와 한 바퀴(ms) */
const GOLD = 'run-gold';
const GOLD_BEAM = 'run-gold-beam';
const ARROW = 'run-arrow';
const SPARKS = 4;
const SPARK_MS = 6400;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const RING = 'run-ring';
const STONES = 'run-stones';
const CHAIN = 'run-chain';
const GLOW = 'run-glow';
const BUNDLE = 'run-bundle';
const TWINKLE = 'run-twinkle';
const GEAR = 'run-gear';
const SEAL = 'run-seal';
/** 주운 것을 들어 보이는 높이(px) */
const HEAD = 58;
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

/** 물건 그림(art) 위에만 걸리는 엑스 자 쇠사슬과 자물쇠. 크기는 그 그림과 같다 */
const chainArt = (scene: Phaser.Scene, art: string) => {
  const source = scene.textures.get(art).getSourceImage() as HTMLImageElement;
  const { width: w, height: h } = source;
  return canvas(scene, `${CHAIN}-${art}`, w, h, (g) => {
    for (const flip of [false, true])
      for (let i = 0; i * 4 < w; i++) {
        const x = flip ? w - 4 - i * 4 : i * 4;
        const y = Math.round(h * 0.28 + (i * 4 * (h * 0.5)) / w);
        // 고리 하나: 어두운 테, 밝은 윗면. 하나씩 건너 옆으로 눕는다.
        rects(g, '#17151a', [[x - 1, y - 1, 6, i % 2 ? 4 : 6]]);
        rects(g, '#9499a3', [[x, y, 4, i % 2 ? 2 : 4]]);
        rects(g, '#dfe3e8', [[x, y, 3, 1]]);
        if (!(i % 2)) rects(g, '#2b2a30', [[x + 1, y + 1, 2, 2]]);
      }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(source, 0, 0);
    g.globalCompositeOperation = 'source-over';
    const x = Math.round(w / 2) - 5;
    const y = Math.round(h * 0.48);
    rects(g, '#17151a', [[x, y, 10, 10], [x + 2, y - 3, 6, 4]]);
    rects(g, '#b9a05a', [[x + 1, y + 1, 8, 8]]);
    rects(g, '#e6d08a', [[x + 1, y + 1, 8, 2]]);
    rects(g, '#17151a', [[x + 4, y + 4, 2, 3]]);
  });
};
const glowArt = (scene: Phaser.Scene) =>
  canvas(scene, GLOW, 96, 96, (g) => {
    const light = g.createRadialGradient(48, 48, 2, 48, 48, 48);
    light.addColorStop(0, 'rgba(255,236,170,.95)');
    light.addColorStop(0.4, 'rgba(255,206,104,.42)');
    light.addColorStop(1, 'rgba(255,186,80,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 96, 96);
  });
/** 바닥에 고인 금빛(120 × 60) */
const goldArt = (scene: Phaser.Scene) =>
  canvas(scene, GOLD, 120, 60, (g) => {
    g.scale(1, 0.5);
    const light = g.createRadialGradient(60, 60, 6, 60, 60, 60);
    light.addColorStop(0, 'rgba(255,214,110,.8)');
    light.addColorStop(0.5, 'rgba(255,190,72,.5)');
    light.addColorStop(1, 'rgba(255,170,50,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 120, 120);
  });
/** 위로 갈수록 옅고 넓은 금빛 기둥(64 × 150). 맨 아래는 둥글게 스러진다 */
const goldBeamArt = (scene: Phaser.Scene) =>
  canvas(scene, GOLD_BEAM, 64, 150, (g) => {
    for (let y = 0; y < 150; y++) {
      const up = 1 - y / 149;
      const alpha = 0.72 * (1 - up) * Math.min(1, up * 9);
      const half = 20 + up * 10;
      const row = g.createLinearGradient(32 - half, 0, 32 + half, 0);
      for (const [at, k] of [[0, 0], [0.28, 0.6], [0.5, 1], [0.72, 0.6], [1, 0]]) row.addColorStop(at, `rgba(255,214,120,${(alpha * k).toFixed(3)})`);
      g.fillStyle = row;
      g.fillRect(0, y, 64, 1);
    }
  });
/** 오른쪽을 가리키는 화살촉(40 × 40, 화면의 점 그대로) */
const arrowArt = (scene: Phaser.Scene) =>
  canvas(scene, ARROW, 40, 40, (g) => {
    const head = (grow: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(34 + grow * 1.6, 20);
      g.lineTo(8 - grow, 6 - grow * 1.3);
      g.lineTo(15 - grow, 20);
      g.lineTo(8 - grow, 34 + grow * 1.3);
      g.fill();
    };
    head(2.6, '#241608');
    head(0, '#f2bd45');
    g.fillStyle = '#ffe9a6';
    g.beginPath();
    g.moveTo(34, 20);
    g.lineTo(8, 6);
    g.lineTo(15, 20);
    g.fill();
  });
/** 물건 그림(art)이 달빛을 받은 모습: 둘레에 번지는 푸른 흰빛, 밝은 윤곽, 위에서부터 밝아지는 면. 그림보다 사방으로 HALO만큼 크다 */
const moonlitArt = (scene: Phaser.Scene, art: string) => {
  const source = scene.textures.get(art).getSourceImage() as HTMLImageElement;
  const { width: w, height: h } = source;
  return canvas(scene, `${MOONLIT}-${art}`, w + HALO * 2, h + HALO * 2, (g) => {
    const sheet = () => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c.getContext('2d')!;
    };
    // 그림의 꼴을 한 색으로
    const shape = sheet();
    shape.drawImage(source, 0, 0);
    shape.globalCompositeOperation = 'source-in';
    rects(shape, '#cfe2ff', [[0, 0, w, h]]);
    for (let r = HALO; r > 0; r--) {
      g.globalAlpha = r === 1 ? 0.5 : 0.05;
      for (let i = 0; i < 12; i++) g.drawImage(shape.canvas, HALO + Math.round(Math.cos((i * Math.PI) / 6) * r), HALO + Math.round(Math.sin((i * Math.PI) / 6) * r));
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(shape.canvas, HALO, HALO);
    g.globalCompositeOperation = 'source-over';
    // 위를 보는 면이 가장 밝다.
    const face = sheet();
    face.drawImage(shape.canvas, 0, 0);
    face.globalCompositeOperation = 'source-in';
    const light = face.createLinearGradient(0, 0, 0, h);
    for (const [at, alpha] of [[0, 0.62], [0.42, 0.42], [0.6, 0.18], [1, 0.08]]) light.addColorStop(at, `rgba(200,222,255,${alpha})`);
    face.fillStyle = light;
    face.fillRect(0, 0, w, h);
    g.drawImage(face.canvas, HALO, HALO);
    // 하늘 쪽 가장자리 두 점
    const edge = sheet();
    edge.drawImage(shape.canvas, 0, 0);
    edge.globalCompositeOperation = 'destination-out';
    edge.drawImage(shape.canvas, 0, 2);
    g.globalAlpha = 0.8;
    g.drawImage(edge.canvas, HALO, HALO);
    g.globalAlpha = 1;
  });
};
/** 끈으로 묶은 꾸러미(18 × 17) */
const bundleArt = (scene: Phaser.Scene) =>
  canvas(scene, BUNDLE, 18, 17, (g) => {
    rects(g, '#3a2418', [[2, 5, 14, 11], [1, 7, 16, 8], [6, 1, 6, 5]]);
    rects(g, '#b98a55', [[3, 6, 12, 9], [2, 8, 14, 6]]);
    rects(g, '#dcb27a', [[3, 6, 7, 3], [7, 2, 4, 2]]);
    rects(g, '#a3412f', [[5, 5, 8, 2], [8, 6, 2, 9]]);
  });

/** 네 갈래로 반짝이는 점(9 × 9) */
const twinkleArt = (scene: Phaser.Scene) =>
  canvas(scene, TWINKLE, 9, 9, (g) => {
    rects(g, 'rgba(255,226,150,.8)', [[4, 0, 1, 9], [0, 4, 9, 1]]);
    rects(g, '#fff8dc', [[4, 2, 1, 5], [2, 4, 5, 1], [3, 3, 3, 3]]);
  });
/** 장비(32px 칸)와 작은 봉인(96px 칸)의 묶음. 처음 떨어질 때 한 번 읽고, 읽지 못하면 다음에 다시 읽는다 */
let sheets: Promise<boolean> | null = null;
const gearSheets = (scene: Phaser.Scene) =>
  (sheets ??= Promise.all(
    ([[GEAR, 'gear-32.png', 32], [SEAL, 'seals-small.webp', 96]] as const).map(async ([key, file, size]) => {
      if (scene.textures.exists(key)) return;
      const image = new Image();
      image.src = assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${file}`);
      await image.decode();
      if (!scene.textures.exists(key)) scene.textures.addSpriteSheet(key, image, { frameWidth: size, frameHeight: size });
      // 봉인은 도트가 아니라 줄여 보이므로 부드럽게
      if (key === SEAL) scene.textures.get(key).setFilter(0);
    }),
  ).then(
    () => true,
    () => ((sheets = null), false),
  ));

/** 땅에 누운 고리 하나(96 × 48): 울림의 앞머리 */
const ringArt = (scene: Phaser.Scene) =>
  canvas(scene, RING, 96, 48, (g) => {
    for (const [r, w, color] of [[43, 7, 'rgba(150,170,214,.35)'], [43, 3, 'rgba(236,242,255,.95)'], [34, 2, 'rgba(200,214,246,.5)']] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.ellipse(48, 24, r, r / 2, 0, 0, Math.PI * 2);
      g.stroke();
    }
  });
/** 모난 돌 셋(칸마다 18 × 16) */
const stonesArt = (scene: Phaser.Scene) =>
  canvas(scene, STONES, 54, 16, (g) => {
    [[2, 3, 14, 11], [21, 5, 11, 9], [39, 6, 9, 8]].forEach(([x, y, w, h]) => {
      rects(g, '#16161f', [[x + 1, y, w - 2, h], [x, y + 2, w, h - 3]]);
      rects(g, '#565d6e', [[x + 2, y + 1, w - 4, h - 2], [x + 1, y + 3, w - 2, h - 5]]);
      rects(g, '#8b94a6', [[x + 2, y + 1, w - 5, 3], [x + 1, y + 3, 3, 2]]);
      rects(g, '#373b49', [[x + 3, y + h - 4, w - 5, 3]]);
    });
  });
export class RunFx {
  /** 떠 있는 그림과, 화면을 돌린 뒤 제자리에 다시 놓는 법 */
  private readonly live = new Map<Phaser.GameObjects.Image, (() => void) | null>();
  private flame: Phaser.Time.TimerEvent | null = null;

  constructor(private readonly host: FxHost) {
    host.onTurn(() => this.live.forEach((place) => place?.()));
  }

  private ground(x: number, y: number) {
    const at = gridToWorld(x, y);
    at.y -= this.host.world().groundLift(Math.floor(x), Math.floor(y));
    return at;
  }
  /** up은 땅에서 올린 높이, layer는 그 칸의 깊이에 더하는 값. 늘 남는 그림은 화면을 돌려도 제자리다 */
  private add(key: string, x: number, y: number, { frame, up = 0, layer = 0 }: { frame?: string; up?: number; layer?: number } = {}) {
    const image = this.host.scene.add.image(0, 0, key, frame);
    const place = () => {
      const at = this.ground(x, y);
      image.setPosition(at.x, at.y - up).setDepth(depthOf(Math.floor(x), Math.floor(y)) + layer);
    };
    place();
    this.live.set(image, place);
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

  /** 한 칸짜리 바닥 그림을 그 칸에 서서히 깐다(late ms 뒤). 사람과 물건 아래, 물 위다 */
  lay(art: SpriteName, x: number, y: number, late: number) {
    const image = this.add(this.host.texture(art), x + 0.5, y + 0.5).setDepth(DEPTH_LAID).setAlpha(0);
    const place = this.live.get(image);
    this.live.set(image, () => (place?.(), image.setDepth(DEPTH_LAID)));
    this.host.scene.tweens.add({ targets: image, alpha: 1, delay: late, duration: 320, ease: 'Sine.easeOut' });
  }

  /** 물건이 제자리에서 좌우로 흔들린다 */
  async shake(prop: RunProp, times: number, ms: number, wide = 2) {
    const base = prop.images().map((image) => ({ image, x: image.x }));
    const v = { x: 0 };
    const move = () => base.forEach(({ image, x }) => image.active && image.setX(x + Math.round(v.x)));
    for (let i = 0; i < times * 2; i++) await this.tween({ targets: v, x: (i % 2 ? -1 : 1) * wide, duration: ms / (times * 2), ease: 'Sine.easeInOut', onUpdate: move });
    prop.relay();
  }

  private tuft: Phaser.GameObjects.Image | null = null;
  /** 풀숲에 선 내 앞을 덮는 풀. 칸이 바뀔 때마다 부르고, null이면 치운다 */
  hide(art: SpriteName, at: { x: number; y: number } | null) {
    if (this.tuft) this.drop(this.tuft);
    this.tuft = null;
    if (!at) return;
    const tuft = this.add(this.host.texture(art), at.x + 0.5, at.y + 0.5, { up: -17, layer: 2 }).setOrigin(0.5, 1);
    this.tuft = tuft;
    this.host.scene.tweens.add({ targets: tuft, angle: { from: at.x % 2 ? 5 : -5, to: 0 }, duration: 260, ease: 'Sine.easeOut' });
  }

  /** 땅에서 이는 먼지 */
  dust(x: number, y: number, n: number, wide = 1) {
    const { scene } = this.host;
    for (let i = 0; i < n; i++) {
      const puff = this.add('smoke', x, y, { layer: 1 }).setAlpha(0.75).setScale(0.8);
      const side = (n > 1 ? (i / (n - 1)) * 2 - 1 : 0) * 26 * wide;
      scene.tweens.add({ targets: puff, x: puff.x + side, y: puff.y - 5 - Math.random() * 10, scale: 1.7, alpha: 0, duration: 420 + Math.random() * 160, ease: 'Sine.easeOut', onComplete: () => this.drop(puff) });
    }
  }

  /** 바위가 path의 칸(두 칸 너비의 위쪽 귀퉁이)을 차례로 구른다. 다 가면 끝난다 */
  async roll(art: SpriteName, from: readonly [number, number], path: readonly (readonly [number, number])[], ms: number) {
    const ball = this.add(this.host.texture(art), from[0] + 1, from[1] + 1).setOrigin(0.5, 1);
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
    const texture = scene.textures.get(this.host.texture(art));
    const size = 19;
    for (let i = 0; i < 9; i++) {
      const key = `bit-${i}`;
      if (!texture.has(key)) texture.add(key, 0, (i % 3) * size, Math.floor(i / 3) * size, size, size);
      const bit = this.add(art, x, y, { frame: key, up: 24, layer: 2 }).setScale(0.8);
      const side = ((i % 3) - 1) * 34 + (Math.random() - 0.5) * 22;
      const top = bit.y - 16 - Math.random() * 20;
      const floor = bit.y + 26 + Math.floor(i / 3) * 5;
      scene.tweens.add({ targets: bit, x: bit.x + side, angle: side * 4, duration: 560 });
      scene.tweens.chain({ targets: bit, tweens: [{ y: top, duration: 170, ease: 'Quad.easeOut' }, { y: floor, duration: 260, ease: 'Quad.easeIn' }, { alpha: 0, duration: 320 }], onComplete: () => this.drop(bit) });
    }
    this.dust(x, y, 9, 1.8);
  }

  /** 물건 그림의 (px, py)에 매달린 것이 tied(도)만큼 당겨져 있다가 놓여 흔들린다. 맨 아래를 지날 때 hit을 부르고 뒤로 물러난다. depths는 닿기 앞과 뒤의 깊이 */
  async swing(prop: RunProp, art: SpriteName, [px, py]: readonly [number, number], tied: number, depths: readonly [number, number], hit: () => void) {
    const hung = this.add(this.host.texture(art), 0, 0).setOrigin(0.5, 0);
    const v = { a: tied, depth: depths[0] };
    const place = () => {
      const [first] = prop.images();
      if (!first) return;
      // 옆에서 보는 그림(-x)은 좌우가 바뀌어 있다.
      const { width } = first.texture.getSourceImage();
      const flip = first.texture.key.endsWith('-x') !== first.flipX;
      const left = first.x - (first.flipX ? width - first.frame.cutX - first.frame.cutWidth : first.frame.cutX);
      hung.setPosition(left + (flip ? width - px : px), first.y + py).setFlipX(flip).setAngle(flip ? -v.a : v.a).setDepth(v.depth);
    };
    place();
    this.live.set(hung, place);
    const go = (a: number, duration: number, ease: string) => this.tween({ targets: v, a, duration, ease, onUpdate: () => hung.active && place() });
    await go(0, 330, 'Quad.easeIn');
    if (!hung.active) return;
    hit();
    v.depth = depths[1];
    await go(tied * 0.62, 280, 'Quad.easeOut');
    await go(tied * -0.3, 420, 'Sine.easeInOut');
    await go(tied * 0.12, 320, 'Sine.easeInOut');
    await go(0, 200, 'Sine.easeInOut');
    this.drop(hung);
  }

  /** 상자에서 풀린 덩굴이 흩어져 떨어진다 */
  shed(x: number, y: number) {
    const { scene } = this.host;
    const key = canvas(scene, LEAF, 9, 4, (g) => {
      rects(g, '#22361a', [[0, 1, 9, 3]]);
      rects(g, '#6f9440', [[1, 1, 6, 2]]);
      rects(g, '#a9c866', [[2, 1, 3, 1]]);
    });
    for (let i = 0; i < 10; i++) {
      const side = (i / 9) * 2 - 1;
      const leaf = this.add(key, x, y, { up: 12 + (i % 3) * 7, layer: 1.2 }).setAngle(i * 47);
      leaf.setX(leaf.x + side * 13);
      const floor = leaf.y + 14 + (i % 3) * 7;
      scene.tweens.add({ targets: leaf, x: leaf.x + side * 15, angle: leaf.angle + side * 150, duration: 520, ease: 'Sine.easeOut' });
      scene.tweens.chain({ targets: leaf, tweens: [{ y: leaf.y - 7, duration: 140, ease: 'Quad.easeOut' }, { y: floor, duration: 380, ease: 'Quad.easeIn' }, { alpha: 0, delay: 500, duration: 400 }], onComplete: () => this.drop(leaf) });
    }
  }

  /** 땅을 비추는 달빛 한 줄기(wide는 고인 넓이, 칸). 돌려주는 것에 칸 자리(소수)를 주면 그리로 옮긴다. 옮긴 만큼이 한 점보다 작으면 그대로 둔다. dwell이면 물건에 머무는 동안이라 조금 더 또렷하다 */
  moonbeam(wide: number): { to(x: number, y: number): void; dwell(on: boolean): void } {
    const { scene } = this.host;
    if (!scene.textures.exists(MOONBEAM)) scene.textures.addCanvas(MOONBEAM, beamArt(MOON))!.setFilter(1);
    canvas(scene, POOL, 128, 64, (g) => {
      g.scale(1, 0.5);
      const light = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      light.addColorStop(0, 'rgba(188,214,255,.46)');
      light.addColorStop(0.5, 'rgba(188,214,255,.38)');
      light.addColorStop(1, 'rgba(188,214,255,0)');
      g.fillStyle = light;
      g.fillRect(0, 0, 128, 128);
    });
    const at = { x: 0, y: 0 };
    let last = '';
    const reach = wide * 21;
    const pool = this.add(POOL, 0, 0).setBlendMode('ADD').setScale(reach / 64);
    const rays = [this.add(MOONBEAM, 0, 0), this.add(MOONBEAM, 0, 0).setAlpha(MOON_FRONT)];
    for (const ray of rays) ray.setOrigin(BEAM.x / BEAM.width, BEAM.y / BEAM.height).setScale(reach / BEAM.reach);
    pool.setDepth(DEPTH_MOON);
    rays[0].setDepth(DEPTH_MOON);
    rays[1].setDepth(DEPTH_MOON_FRONT);
    // 머무는 동안에만 겹쳐 보이는 한 벌
    const more = [this.add(POOL, 0, 0).setBlendMode('ADD').setScale(reach / 64), this.add(MOONBEAM, 0, 0).setOrigin(rays[0].originX, rays[0].originY).setScale(reach / BEAM.reach)];
    for (const image of more) image.setDepth(DEPTH_MOON).setAlpha(0);
    const all = [pool, ...rays, ...more];
    const place = () => {
      const to = this.ground(at.x, at.y);
      const now = `${Math.round(to.x)},${Math.round(to.y)}`;
      if (now === last) return;
      last = now;
      for (const image of all) image.setPosition(Math.round(to.x), Math.round(to.y));
    };
    for (const image of all) {
      this.live.set(image, place);
      this.host.turning(image, () => gridToWorld(at.x, at.y));
    }
    const fade = (targets: Phaser.GameObjects.Image[], alpha: number) => {
      scene.tweens.killTweensOf(targets);
      scene.tweens.add({ targets, alpha, duration: MOON_MS });
    };
    return {
      to: (x, y) => {
        at.x = x;
        at.y = y;
        if (pool.active) place();
      },
      dwell: (on) => {
        if (!pool.active) return;
        fade(more, on ? 0.7 : 0);
        fade([rays[1]], on ? MOON_FRONT * 1.8 : MOON_FRONT);
      },
    };
  }

  /** 물건에 달빛이 닿은 모습. 돌려주는 것을 부르면 서서히 걷힌다 */
  moonlit(prop: RunProp, x: number, y: number): () => void {
    const { scene } = this.host;
    const lit = this.add('smoke', x + 0.5, y + 0.5).setAlpha(0);
    const place = () => {
      const [first] = prop.images();
      if (!first) return;
      lit.setTexture(moonlitArt(scene, first.texture.key)).setOrigin(0, 0).setFlipX(first.flipX).setScale(first.scaleX);
      lit.setPosition(Math.min(...prop.images().map((image) => image.x)) - HALO * first.scaleX, first.y - HALO * first.scaleX);
      lit.setDepth(Math.max(...prop.images().map((image) => image.depth)) + 0.1);
    };
    place();
    this.live.set(lit, place);
    scene.tweens.add({ targets: lit, alpha: 1, duration: MOON_MS });
    return () => {
      if (!this.live.has(lit)) return;
      scene.tweens.killTweensOf(lit);
      scene.tweens.add({ targets: lit, alpha: 0, duration: MOON_MS, onComplete: () => this.drop(lit) });
    };
  }

  /** 눈에 띄어야 하는 물건을 비추는 금빛(size는 상자를 1로 본 크기). 그림은 한 번 굽고, 켜진 동안에는 반짝임의 자리만 옮긴다. pool이 false면 바닥에는 깔지 않는다. back은 기둥의 깊이다(여럿이 나란하면 그 가운데 가장 뒤라야 기둥이 뒤의 것을 덮지 않는다) */
  shine(x: number, y: number, size: number, pool = true, back = () => depthOf(Math.floor(x), Math.floor(y))): Shine {
    const { scene } = this.host;
    const lay = (image: Phaser.GameObjects.Image, alpha: number, depth?: () => number) => {
      const place = this.live.get(image);
      if (depth) {
        this.live.set(image, () => (place?.(), image.setDepth(depth())));
        image.setDepth(depth());
      }
      return { image: image.setBlendMode('ADD').setScale(size).setAlpha(0), alpha };
    };
    const beam = this.add(goldBeamArt(scene), x, y, { up: -8 * size }).setOrigin(0.5, 1);
    const light = [...(pool ? [lay(this.add(goldArt(scene), x, y), 0.9, () => DEPTH_MOON)] : []), lay(beam, 0.85, () => back() - 0.1), lay(this.add(glowArt(scene), x, y, { up: 16 * size }), 0.3, () => DEPTH_MOON_FRONT)];
    const dots = Array.from({ length: SPARKS }, () => {
      const dot = this.add(twinkleArt(scene), x, y).setAlpha(0);
      this.live.set(dot, null);
      return dot;
    });
    let lit = false;
    return {
      on: (to) => {
        lit = to;
        for (const { image, alpha } of light) {
          scene.tweens.killTweensOf(image);
          scene.tweens.add({ targets: image, alpha: to ? alpha : 0, duration: MOON_MS });
        }
        if (!to) for (const dot of dots) dot.setAlpha(0);
      },
      turn: (now) => {
        if (!lit) return;
        const at = this.ground(x, y);
        const deep = depthOf(Math.floor(x), Math.floor(y));
        dots.forEach((dot, i) => {
          const a = ((calm.matches ? 0.1 : now / SPARK_MS) + i / SPARKS) * Math.PI * 2;
          dot.setPosition(Math.round(at.x + Math.cos(a) * 27 * size), Math.round(at.y - (12 + ((i * 7) % 4) * 6) * size + Math.sin(a) * 9 * size));
          dot.setDepth(Math.sin(a) > -0.2 ? DEPTH_MOON_FRONT : deep - 0.05).setAlpha(calm.matches ? 0.8 : 0.5 + 0.5 * Math.sin(now / 260 + i * 1.9));
        });
      },
    };
  }

  /** 화면 가장자리에서 오른쪽을 가리키는 금빛 화살촉. 놓는 것은 부른 쪽이 한다 */
  arrow() {
    const image = this.host.scene.add.image(0, 0, arrowArt(this.host.scene));
    this.live.set(image, null);
    return image;
  }

  /** 여는 상자에서 새는 빛 */
  light(x: number, y: number) {
    const { scene } = this.host;
    const light = this.add(glowArt(scene), x + 0.5, y + 0.5, { up: 18, layer: 0.7 }).setBlendMode('ADD').setScale(0.2).setAlpha(0);
    scene.tweens.chain({ targets: light, tweens: [{ scale: 1.3, alpha: 0.8, duration: 200, ease: 'Quad.easeOut' }, { scale: 0.9, alpha: 0.4, duration: 400 }] });
  }

  /** 상자를 감는 쇠사슬(상자 그림과 같은 자리). quiet면 이미 감겨 있던 것 */
  chain(prop: RunProp, x: number, y: number, quiet = false) {
    const { scene } = this.host;
    const chain = this.add('smoke', x + 0.5, y + 0.5);
    const place = () => {
      const [first] = prop.images();
      if (!first) return;
      chain.setTexture(chainArt(scene, first.texture.key)).setOrigin(0.5, 0).setFlipX(first.flipX).setScale(first.scaleX);
      const left = Math.min(...prop.images().map((image) => image.x));
      chain.setPosition(left + chain.displayWidth / 2, first.y).setDepth(Math.max(...prop.images().map((image) => image.depth)) + 0.01);
    };
    place();
    this.live.set(chain, place);
    if (quiet) return;
    const { y: to } = chain;
    chain.setAlpha(0).setY(to - 16);
    scene.tweens.add({ targets: chain, y: to, alpha: 1, duration: 170, ease: 'Quad.easeIn' });
  }

  /** 울림이 from에서 to로 고리 셋을 이루어 번져 간다(칸, 소수). big은 닿을 때의 크기. 앞 고리가 닿으면 끝난다 */
  async echo(from: readonly [number, number], to: readonly [number, number], ms: number, [small, big]: readonly [number, number]) {
    const { scene } = this.host;
    const run = (late: number) => {
      const ring = this.add(ringArt(scene), from[0], from[1], { layer: 1.5 }).setAlpha(0).setScale(small);
      const v = { t: 0 };
      return this.tween({
        targets: v,
        t: 1,
        delay: late,
        duration: ms,
        ease: 'Sine.easeOut',
        onUpdate: () => {
          if (!ring.active) return;
          const x = from[0] + (to[0] - from[0]) * v.t;
          const y = from[1] + (to[1] - from[1]) * v.t;
          const at = this.ground(x, y);
          ring.setPosition(at.x, at.y - 20).setScale(small + (big - small) * v.t).setAlpha(Math.min(1, v.t * 6, (1 - v.t) * 3 + 0.15)).setDepth(depthOf(Math.floor(x), Math.floor(y)) + 1.5);
        },
      }).then(() => this.drop(ring));
    };
    const first = run(0);
    void run(110);
    void run(220);
    await first;
  }

  /** 돌 n개가 (x, y) 둘레로 높이 tall(px)에서 떨어져 튄다. 첫 돌이 닿으면 끝난다 */
  async fall(x: number, y: number, n: number, tall: number) {
    const { scene } = this.host;
    const key = stonesArt(scene);
    const texture = scene.textures.get(key);
    if (!texture.has('0')) for (let i = 0; i < 3; i++) texture.add(`${i}`, 0, i * 18, 0, 18, 16);
    const drop = async (i: number) => {
      const wide = i ? 0.85 : 0;
      const a = i * 2.4;
      const stone = this.add(key, x + Math.cos(a) * wide, y + Math.sin(a) * wide, { frame: `${i % 3}`, up: 4, layer: 1.6 }).setScale(i ? 1 : 1.5);
      const floor = stone.y;
      stone.setY(floor - tall).setAlpha(0).setAngle(i * 70);
      const late = i * 55;
      scene.tweens.add({ targets: stone, alpha: 1, delay: late, duration: 70 });
      await this.tween({ targets: stone, y: floor - (i ? 0 : 26), angle: stone.angle + 160, delay: late, duration: 330, ease: 'Quad.easeIn' });
      if (!stone.active) return;
      const side = (i % 2 ? 1 : -1) * (8 + (i % 3) * 6);
      scene.tweens.add({ targets: stone, x: stone.x + side, duration: 420, ease: 'Sine.easeOut' });
      scene.tweens.chain({ targets: stone, tweens: [{ y: floor - 14 - (i ? 0 : 26), duration: 130, ease: 'Quad.easeOut' }, { y: floor + 2, duration: 190, ease: 'Quad.easeIn' }, { alpha: 0, delay: 260, duration: 300 }], onComplete: () => this.drop(stone) });
    };
    const first = drop(0);
    for (let i = 1; i < n; i++) void drop(i);
    await first;
  }

  /** 쇠사슬에 매단 짐(그림의 맨 위 chain px이 쇠사슬이고 맨 아래는 떠 있는 만큼 비어 있다). 내리면 위에 link를 잇고, 올리면 오른 만큼 위를 잘라 쇠사슬의 위 끝이 그대로 있다 */
  hang(prop: RunProp, x: number, y: number, chain: number, link: SpriteName): Load {
    const { scene } = this.host;
    const line = this.add(this.host.texture(link), x + 0.5, y + 0.5).setOrigin(0.5, 0).setVisible(false);
    this.add('jump-shadow', x + 0.5, y + 0.5, { layer: -0.5 }).setScale(1.5).setAlpha(0.8);
    const v = { up: 0, dx: 0, line: 0 };
    let base: { image: Phaser.GameObjects.Image; x: number; y: number }[] = [];
    let top = { x: 0, y: 0 };
    let freed = false;
    let last = '';
    const draw = () => {
      const lift = Math.round(v.up);
      const long = Math.round(freed ? v.line : Math.max(0, -lift));
      const now = `${lift},${v.dx},${long}`;
      if (now === last) return;
      last = now;
      if (!freed)
        for (const { image, x: bx, y: by } of base) {
          if (!image.active) continue;
          image.setPosition(bx + v.dx, by - lift);
          if (lift > 0) image.setCrop(0, lift, image.width, image.height - lift);
          else if (image.isCropped) image.setCrop();
        }
      line.setVisible(long > 0).setCrop(0, 0, line.width, long).setPosition(top.x, top.y);
    };
    const place = () => {
      prop.relay();
      base = prop.images().map((image) => ({ image, x: image.x, y: image.y }));
      last = '';
      if (!freed && base.length) {
        const { image } = base[0];
        top = { x: Math.round(Math.min(...base.map((b) => b.x)) + image.texture.getSourceImage().width / 2), y: base[0].y };
        line.setDepth(Math.max(...base.map((b) => b.image.depth)) + 0.01);
      }
      draw();
    };
    place();
    this.live.set(line, place);
    const to = async (up: number, ms: number) => {
      scene.tweens.killTweensOf(v);
      if (ms) await this.tween({ targets: v, up, duration: ms, ease: 'Sine.easeInOut', onUpdate: () => line.active && draw() });
      v.up = up;
      if (line.active) draw();
    };
    return {
      to,
      sway: (dx) => {
        v.dx = dx;
        draw();
      },
      land: (art, quiet) => {
        for (const { image } of base) if (image.active && image.isCropped) image.setCrop();
        freed = true;
        v.line = quiet ? 0 : chain - v.up;
        prop.art(art);
        draw();
        if (!quiet) void this.tween({ targets: v, line: 0, duration: 260, ease: 'Quad.easeIn', onUpdate: () => line.active && draw() });
      },
    };
  }

  /** 모닥불이 커졌다가 조금 큰 채로 탄다 */
  blaze(x: number, y: number) {
    const { scene } = this.host;
    const { sprite, w, h, ax, ay, frames } = FLAME2;
    const texture = scene.textures.get(this.host.texture(sprite));
    if (!texture.has('0')) for (let i = 0; i < frames; i++) texture.add(`${i}`, 0, i * w, 0, w, h);
    const fire = this.add(sprite, x + 0.5, y + 0.5, { frame: '0', up: 5, layer: 0.7 }).setOrigin(ax / w, ay / h).setScale(0.4);
    const glow = this.add(glowArt(scene), x + 0.5, y + 0.5, { up: 12, layer: 0.65 }).setBlendMode('ADD').setAlpha(0);
    scene.tweens.chain({ targets: fire, tweens: [{ scale: 1.45, duration: 320, ease: 'Back.easeOut' }, { scale: 1, duration: 900, ease: 'Sine.easeInOut' }] });
    scene.tweens.chain({ targets: glow, tweens: [{ scale: 2.6, alpha: 0.75, duration: 320 }, { scale: 1.9, alpha: 0.4, duration: 900 }] });
    let frame = 0;
    this.flame?.remove();
    this.flame = scene.time.addEvent({ delay: FLAME_MS, loop: true, callback: () => void fire.setFrame(`${(frame = (frame + 1) % frames)}`) });
  }

  /** 꾸러미가 위에서 떨어져 튄다 */
  async bundle(x: number, y: number) {
    const { scene } = this.host;
    const box = this.add(bundleArt(scene), x + 0.5, y + 0.5, { up: -4, layer: 0.8 }).setOrigin(0.5, 1);
    const floor = box.y;
    box.setY(floor - 58).setAlpha(0);
    scene.tweens.add({ targets: box, alpha: 1, duration: 80 });
    await this.tween({ targets: box, y: floor, duration: 420, ease: 'Bounce.easeOut' });
  }

  /**
   * 장비 한 점이 from에서 튀어나와 to에 떨어진다(칸, 소수). frame이 없으면(-1) 꾸러미로 보인다.
   * 준 것을 부르면 그 물건이 who의 머리 위로 솟아 봉인과 함께 잠깐 보이고 사라진다
   */
  async gear(frame: number, seal: number, from: { x: number; y: number }, to: { x: number; y: number }): Promise<(who: () => { x: number; y: number }) => Promise<void>> {
    const { scene } = this.host;
    const ready = await gearSheets(scene);
    const own = ready && frame >= 0;
    const item = this.add(own ? GEAR : bundleArt(scene), to.x, to.y, { ...(own && { frame: String(frame) }), up: -5, layer: 0.8 }).setOrigin(0.5, 1);
    const [end, start] = [{ x: item.x, y: item.y }, this.ground(from.x, from.y)];
    const v = { t: 0 };
    const fly = () => item.active && item.setPosition(Math.round(start.x + (end.x - start.x) * v.t), Math.round(start.y - 14 + (end.y - start.y + 14) * v.t - Math.sin(v.t * Math.PI) * 34));
    fly();
    await this.tween({ targets: v, t: 1, duration: 420, ease: 'Sine.easeIn', onUpdate: fly });
    if (!item.active) return async () => undefined;
    const base = item.y;
    await this.tween({ targets: item, y: { from: base - 7, to: base }, duration: 200, ease: 'Bounce.easeOut' });
    // 화면을 돌리면 제자리에 다시 놓인다
    this.live.get(item)?.();
    return async (who) => {
      if (!item.active) return;
      scene.tweens.killTweensOf(item);
      const [a, w] = [{ x: item.x, y: item.y }, { t: 0 }];
      item.setDepth(50_002);
      this.live.set(item, null);
      const rise = () => {
        const at = who();
        const b = this.ground(at.x, at.y);
        if (item.active) item.setPosition(Math.round(a.x + (b.x - a.x) * w.t), Math.round(a.y + (b.y - HEAD - a.y) * w.t));
      };
      await this.tween({ targets: w, t: 1, duration: 260, ease: 'Quad.easeOut', onUpdate: rise });
      if (!item.active) return;
      const mark = ready ? this.add(SEAL, to.x, to.y, { frame: String(seal) }).setDepth(50_003).setScale(0.62) : null;
      if (mark) this.live.set(mark, null);
      const follow = () => {
        rise();
        mark?.active && mark.setPosition(item.x + 14, item.y - 6);
      };
      follow();
      const hold = { t: 0 };
      if (mark) scene.tweens.add({ targets: mark, scale: 0.25, duration: 160, ease: 'Quad.easeIn' });
      await this.tween({ targets: hold, t: 1, duration: 1100, onUpdate: follow });
      await this.tween({ targets: [item, ...(mark ? [mark] : [])], alpha: 0, duration: 260, onUpdate: follow });
      this.drop(item);
      if (mark) this.drop(mark);
    };
  }

  /** 머리 위 체력 막대가 from에서 to로 줄고 사라진다 */
  hurt(at: { x: number; y: number }, from: number, to: number) {
    const { scene } = this.host;
    canvas(scene, HP, 2, 2, (g) => rects(g, '#fff', [[0, 0, 2, 2]]));
    const W = 64;
    const make = (color: number, w: number, h: number) => {
      const bar = scene.add.image(at.x - w / 2, at.y, HP).setOrigin(0, 0.5).setTint(color).setDepth(50_003).setDisplaySize(w, h);
      this.live.set(bar, null);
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
    for (const image of [...this.live.keys()]) this.drop(image);
  }
}
