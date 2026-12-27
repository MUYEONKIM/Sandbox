import Phaser from 'phaser';
import { GALE_LEVEL, galePuff } from '../art/outlandArt';
import { gridToWorld, ORIGIN_X, ORIGIN_Y, turnPoint, viewTurn } from '../iso';
import type { HillMap } from './hillMaps';
import { TERRACE, type Hill } from './terrain';

/**
 * 먹구름 바다(Outland.gale) 위에서 움직이는 것(2026-12-28): 천천히 흐르는 큰 구름 셋, 구름 속에서 번지는 번개, 성긴 비(HillMap.rain), 비가 없는 맵에서는 바람에 날리는 흰 꽃잎.
 * 구름 바다와 섬은 바깥 그림에 구워져 있고 여기서는 그 위에 얹기만 한다. 번개는 구름 안쪽에서만 밝아지고 맵과 화면은 밝히지 않는다.
 * 움직임을 줄인 기기에서는 구름과 비가 없고 번개 자리는 옅은 밝기 그대로 멈춰 있다. 기다리는 쪽(bolts)에는 같은 때를 알린다.
 */
/** 번개가 친 때부터 다음에 칠 때까지(ms). 6초보다 잦지 않다. */
const BOLT_MIN_MS = 7200;
const BOLT_MORE_MS = 4200;
const BOLT_LEAST_MS = 6000;
/** 치기 바로 전에 구름이 살짝 밝아지는 동안(ms)과, 친 뒤 사그라지는 동안(ms) */
export const BOLT_NEAR_MS = 700;
const BOLT_FADE_MS = 1100;
const NEAR_ALPHA = 0.26;
const BOLT_ALPHA = 0.85;
const CALM_ALPHA = 0.12;
/** 바깥 그림(-1) 위, 섬(0) 아래 */
const DEPTH_BOLT = -0.9;
const DEPTH_DRIFT = -0.8;
/** 밤 덮개(50000) 바로 위: 화면을 돌리는 동안 옮기지 않는다. */
const DEPTH_RAIN = 50_000.05;
const BOLT = 'gale-bolt';
const RAIN = 'gale-rain';
const DRIFTS = 3;
/** 빗줄기: 한 줄기가 맡는 넓이(px²), 가장 많은 수, 떨어지는 높이(px)와 때(ms), 튀는 때(ms) */
/** 날리는 꽃잎: 수, 지나가는 빠르기(px/초) */
const PETALS = 12;
const PETAL = 'gale-petal';
const RAIN_AREA = 5600;
const RAIN_MOST = 64;
const RAIN_HIGH = 104;
const RAIN_FALL_MS = 330;
const RAIN_SPLASH_MS = 130;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

/** 구름 덩이의 결을 따라 얼룩진 푸른 흰빛 */
function boltArt() {
  const W = 192;
  const H = 96;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const image = g.createImageData(W, H);
  const lump = (x: number, y: number) => Math.sin(x * 0.11 + Math.sin(y * 0.16) * 1.7) * Math.cos(y * 0.21 + Math.sin(x * 0.07) * 1.9);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2));
      if (d >= 1) continue;
      const k = (1 - d) ** 1.7 * (0.68 + 0.32 * lump(x, y));
      const at = (x + y * W) * 4;
      image.data[at] = 150 + 70 * k;
      image.data[at + 1] = 190 + 50 * k;
      image.data[at + 2] = 255;
      image.data[at + 3] = 255 * Math.min(1, k);
    }
  }
  g.putImageData(image, 0, 0);
  return c;
}

/** 빗줄기 하나와 땅에 튀는 물 한 점 */
function rainArt() {
  const c = document.createElement('canvas');
  c.width = 12;
  c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (let y = 0; y < 15; y++) {
    g.fillStyle = `rgba(178,204,246,${(0.08 + (y / 14) * 0.5).toFixed(2)})`;
    g.fillRect(2 - Math.floor(y / 6), y, 1, 1);
  }
  g.fillStyle = 'rgba(190,212,246,0.6)';
  for (const [x, y] of [[5, 1], [10, 1], [6, 2], [7, 2], [8, 2], [9, 2]]) g.fillRect(x, y, 1, 1);
  return c;
}

/** 장미 꽃잎 세 모습(4 × 4 세 칸): 펴짐, 기욺, 옆모습 */
function petalArt() {
  const c = document.createElement('canvas');
  c.width = 12;
  c.height = 4;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const dots: readonly (readonly [number, number, string])[] = [[1, 0, '#e9e6e6'], [2, 0, '#d6d4da'], [0, 1, '#e9e6e6'], [1, 1, '#f1eeea'], [2, 1, '#c3c3d0'], [1, 2, '#a9acc0'], [5, 1, '#e9e6e6'], [6, 1, '#d6d4da'], [6, 2, '#a9acc0'], [7, 2, '#c3c3d0'], [9, 1, '#d6d4da'], [9, 2, '#a9acc0']];
  for (const [x, y, color] of dots) {
    g.fillStyle = color;
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

interface Petal {
  image: Phaser.GameObjects.Image;
  /** 화면 안의 자리(0~1)와 저마다 다른 때 */
  x: number;
  y: number;
  seed: number;
}

interface Drop {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  born: number;
  land: boolean;
}

export class GaleSky {
  /** 번개를 기다리는 쪽(작은 맵의 장치): 'near'는 구름이 밝아지기 시작할 때, 'strike'는 칠 때 부른다. 맵을 떠나면 비운다. */
  readonly bolts = new Set<(phase: 'near' | 'strike') => void>();
  private data: HillMap | null = null;
  private hill: Hill | null = null;
  private size = 0;
  private spots: Phaser.GameObjects.Image[] = [];
  private drifts: { image: Phaser.GameObjects.Image; at: number; row: number; speed: number }[] = [];
  private drops: Drop[] = [];
  private petals: Petal[] = [];
  private lit = 0;
  private strikeAt = 0;
  /** 마지막으로 친 때 */
  private struckAt = -Infinity;
  /** 움직임을 줄인 기기: 번개를 그리지 않고 때만 알린다 */
  private still = false;
  private told: '' | 'near' | 'strike' = '';

  constructor(private readonly scene: Phaser.Scene) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, hill: Hill, size: number, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    const { gale } = data.outland ?? {};
    if (!gale) return;
    this.data = data;
    this.hill = hill;
    this.size = size;
    const { textures, add } = this.scene;
    if (!textures.exists(BOLT)) textures.addCanvas(BOLT, boltArt())!.setFilter(Phaser.Textures.FilterMode.LINEAR);
    const still = (this.still = calm?.matches === true);
    for (const [, , r] of gale.glow) {
      const image = add.image(0, 0, BOLT).setDepth(DEPTH_BOLT).setBlendMode(Phaser.BlendModes.ADD).setScale((r * 32) / 192).setAlpha(still ? CALM_ALPHA : 0);
      this.spots.push(image);
      keep(image);
    }
    this.relayout();
    this.strikeAt = this.scene.time.now + BOLT_MIN_MS * 0.5;
    this.struckAt = -Infinity;
    if (still) return;
    for (let i = 0; i < DRIFTS; i++) {
      const key = `gale-drift${i}`;
      if (!textures.exists(key)) textures.addCanvas(key, galePuff(i));
      const image = add.image(0, 0, key).setDepth(DEPTH_DRIFT);
      this.drifts.push({ image, at: (i + 0.35) / DRIFTS, row: [0.16, 0.86, 0.52][i], speed: [5, 7, 4][i] });
      keep(image);
    }
    if (data.rain) {
      if (!textures.exists(RAIN)) {
        const texture = textures.addCanvas(RAIN, rainArt())!;
        texture.add('drop', 0, 0, 0, 4, 16);
        texture.add('splash', 0, 5, 0, 7, 4);
      }
      for (let i = 0; i < RAIN_MOST; i++) {
        const image = add.image(0, 0, RAIN, 'drop').setOrigin(0.5, 1).setDepth(DEPTH_RAIN).setVisible(false);
        this.drops.push({ image, x: 0, y: 0, born: this.scene.time.now - Math.random() * RAIN_FALL_MS, land: false });
        keep(image);
      }
    } else {
      if (!textures.exists(PETAL)) {
        const texture = textures.addCanvas(PETAL, petalArt())!;
        for (let i = 0; i < 3; i++) texture.add(i, 0, i * 4, 0, 4, 4);
      }
      for (let i = 0; i < PETALS; i++) {
        const image = add.image(0, 0, PETAL, 0).setDepth(DEPTH_RAIN);
        this.petals.push({ image, x: Math.random(), y: (i + Math.random()) / PETALS, seed: Math.random() * 6 });
        keep(image);
      }
    }
  }

  /** 화면을 돌린 뒤: 번개 자리를 새 방향에 맞춘다. */
  relayout() {
    (this.data?.outland?.gale?.glow ?? []).forEach(([x, y], i) => {
      const at = gridToWorld(x, y);
      this.spots[i]?.setPosition(at.x, at.y - GALE_LEVEL * TERRACE);
    });
  }

  leave() {
    this.data = null;
    this.hill = null;
    this.spots = [];
    this.drifts = [];
    this.drops = [];
    this.petals = [];
    this.bolts.clear();
    this.told = '';
  }

  update(time: number, delta: number) {
    if (!this.data) return;
    if (!this.still || this.bolts.size) this.flash(time);
    if (!this.drifts.length) return;
    const view = this.scene.cameras.main.worldView;
    // 구름은 맵 틀보다 조금 넓은 띠를 지나고 끝에서 옅어졌다가 반대쪽에서 다시 온다.
    const span = this.size * 32 + 700;
    for (const drift of this.drifts) {
      drift.at = (drift.at + (drift.speed * Math.min(delta, 100)) / 1000 / span) % 1;
      drift.image.setPosition(ORIGIN_X + (drift.at - 0.5) * span, ORIGIN_Y + this.size * 16 * drift.row + 40).setAlpha(0.8 * Math.min(1, Math.min(drift.at, 1 - drift.at) * 8));
    }
    if (this.drops.length) this.rain(time, view);
    // 꽃잎은 화면을 비스듬히 가로지르고 나가면 반대쪽에서 다시 온다. 지나온 땅만큼 밀려 땅에 붙어 보인다.
    const w = view.width + 40;
    const h = view.height + 40;
    for (const petal of this.petals) {
      const t = time / 1000 + petal.seed;
      const X = petal.x * w + t * (26 + petal.seed * 3) + Math.sin(t * 1.3) * 9 - view.x;
      const Y = petal.y * h + t * (11 + petal.seed) + Math.sin(t * 2.1) * 4 - view.y;
      petal.image.setPosition(view.x - 20 + (((X % w) + w) % w), view.y - 20 + (((Y % h) + h) % h)).setFrame(Math.floor(t * 3) % 3);
    }
  }

  /** 다음 번개를 ms 뒤로 당긴다. 바로 앞의 것과는 BOLT_LEAST_MS보다 가깝지 않고, 이미 밝아지고 있으면 그대로 둔다 */
  soon(ms: number) {
    const { now } = this.scene.time;
    if (this.told || now >= this.strikeAt - BOLT_NEAR_MS) return;
    this.strikeAt = Math.max(now + ms, this.struckAt + BOLT_LEAST_MS);
  }

  private flash(time: number) {
    const past = time - this.strikeAt;
    if (past < -BOLT_NEAR_MS) return;
    const spot = this.spots[this.lit];
    if (!spot) return;
    const glow = (alpha: number) => this.still || spot.setAlpha(alpha);
    if (past < 0) {
      if (this.told !== 'near') this.tell('near');
      glow(NEAR_ALPHA * (1 + past / BOLT_NEAR_MS));
    } else if (past < BOLT_FADE_MS) {
      if (this.told !== 'strike') {
        this.struckAt = time;
        this.tell('strike');
      }
      // 두 번 떨리고 천천히 사그라진다.
      const shiver = past < 60 ? 1 : past < 130 ? 0.42 : past < 210 ? 0.86 : 0.7 * (1 - (past - 210) / (BOLT_FADE_MS - 210)) ** 1.6;
      glow(BOLT_ALPHA * shiver);
    } else {
      glow(0);
      this.told = '';
      this.lit = (this.lit + 1 + Math.floor(Math.random() * Math.max(1, this.spots.length - 1))) % this.spots.length;
      this.strikeAt += BOLT_MIN_MS + Math.random() * BOLT_MORE_MS;
      // 오래 멈췄다 돌아온 탭: 밀린 번개를 잇달아 치지 않는다.
      if (this.strikeAt < time) this.strikeAt = time + BOLT_MIN_MS * 0.6;
    }
  }

  private tell(phase: 'near' | 'strike') {
    this.told = phase;
    for (const tell of this.bolts) tell(phase);
  }

  private rain(time: number, view: Phaser.Geom.Rectangle) {
    const many = Math.min(RAIN_MOST, Math.ceil((view.width * view.height) / RAIN_AREA));
    this.drops.forEach((drop, i) => {
      if (i >= many) return void (drop.image.visible && drop.image.setVisible(false));
      const past = time - drop.born;
      if (past < RAIN_FALL_MS) {
        const t = past / RAIN_FALL_MS;
        drop.image.setPosition(drop.x + (1 - t) * 12, drop.y - (1 - t) * RAIN_HIGH);
      } else if (drop.land && past < RAIN_FALL_MS + RAIN_SPLASH_MS) {
        if (drop.image.frame.name !== 'splash') drop.image.setFrame('splash').setPosition(drop.x, drop.y + 1);
      } else this.fall(drop, time, view);
    });
  }

  /** 빗줄기 하나가 화면 안의 새 자리에 떨어진다. 지붕 밑(rain.dry)에는 떨어지지 않는다. */
  private fall(drop: Drop, time: number, view: Phaser.Geom.Rectangle) {
    drop.born = time - Math.random() * 90;
    const X = view.x + Math.random() * view.width;
    const Y = view.y + Math.random() * (view.height + RAIN_HIGH * 0.5);
    const u = (X - ORIGIN_X) / 16;
    const v = (Y - ORIGIN_Y) / 8;
    const cell = turnPoint((u + v) / 2, (v - u) / 2, (4 - viewTurn()) % 4, this.size);
    const [x, y] = [Math.floor(cell.x), Math.floor(cell.y)];
    const inside = x >= 0 && y >= 0 && x < this.size && y < this.size;
    drop.land = inside && !this.hill!.isOutside(x, y);
    drop.x = X;
    drop.y = Y - (drop.land ? this.hill!.lift(x, y) : 0);
    const dry = this.data!.rain!.dry?.some(([a, b, r]) => Math.hypot(cell.x - a, cell.y - b) < r) === true;
    drop.image.setFrame('drop').setVisible(!dry).setPosition(drop.x + 12, drop.y - RAIN_HIGH);
  }
}
