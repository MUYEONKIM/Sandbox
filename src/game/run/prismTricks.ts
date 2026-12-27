import type Phaser from 'phaser';
import { ensureSprites, spriteViews, type SpriteName } from '../../art/sprites';
import { depthOf, gridToWorld } from '../../iso';
import { sound } from '../../sound/engine';
import { Bridge, spun, type XY } from '../runLogic';
import type { RunSpots } from '../runMaps';
import type { FxHost, RunProp } from '../runProps';
import { mid, type LandTricks, type Trick, type TrickDesk } from './trick';

/**
 * 일곱 빛 작은 맵의 장치 넷(2026-12-28): 거울에 비친 셋, 도는 큰 거울, 빛다리, 비친 상자 셋.
 * 위의 넷은 그림과 움직임과 상태만 알고, 맨 아래 PRISM_TRICKS가 공통 길(trick.ts)에 잇는다.
 * 늘 도는 것은 트윈뿐이고, 매 프레임 부르는 update는 바뀐 것이 있을 때만 그림을 고친다.
 */
type Image = Phaser.GameObjects.Image;
type Pt = { x: number; y: number };

const RAY = 'prism-ray';
const MOTE = 'prism-mote';
const SPAN = 'prism-span';
const COLORS = ['#e8384c', '#f08030', '#e0bc48', '#38c878', '#3a90f0', '#5464f0', '#9858f0'] as const;

/** 한 번 그려 두고 같이 쓰는 텍스처 */
function paint(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  scene.textures.addCanvas(key, c);
  return key;
}
const moteArt = (scene: Phaser.Scene) =>
  paint(scene, MOTE, 32, 32, (g) => {
    const light = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    light.addColorStop(0, 'rgba(255,255,255,1)');
    light.addColorStop(0.3, 'rgba(206,236,255,.6)');
    light.addColorStop(1, 'rgba(160,206,255,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 32, 32);
  });
/** 흰 속에 양 가장자리로 일곱 빛이 번진 줄기 */
const rayArt = (scene: Phaser.Scene) =>
  paint(scene, RAY, 64, 28, (g) => {
    const light = g.createLinearGradient(0, 0, 0, 28);
    COLORS.forEach((color, i) => light.addColorStop(0.12 + (i / 6) * 0.76, `${color}66`));
    light.addColorStop(0, 'rgba(232,56,76,0)');
    light.addColorStop(1, 'rgba(152,88,240,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 64, 28);
    const core = g.createLinearGradient(0, 7, 0, 21);
    core.addColorStop(0, 'rgba(255,255,255,0)');
    core.addColorStop(0.5, 'rgba(255,255,255,.95)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core;
    g.fillRect(0, 7, 64, 14);
  });

/** 맵에 띄운 그림들: 화면을 돌리면 제자리에 다시 놓고, 끝나면 모두 치운다 */
class Layer {
  private readonly live = new Map<Image, () => void>();
  dead = false;

  constructor(readonly host: FxHost) {
    host.onTurn(() => this.live.forEach((place) => place()));
  }

  ground(x: number, y: number): Pt {
    const at = gridToWorld(x, y);
    at.y -= this.host.world().groundLift(Math.floor(x), Math.floor(y));
    return at;
  }
  /** at은 돌리는 동안 따라갈 땅 점(칸, 소수), place는 다 돈 뒤 놓는 법 */
  put(key: string, at: () => Pt, place: (image: Image) => void) {
    const image = this.host.scene.add.image(0, 0, key);
    this.live.set(image, () => place(image));
    place(image);
    this.host.turning(image, () => {
      const { x, y } = at();
      return gridToWorld(x, y);
    });
    return image;
  }
  drop(image: Image) {
    if (!this.live.delete(image)) return;
    this.host.still(image);
    this.host.scene.tweens.killTweensOf(image);
    image.destroy();
  }
  tween(config: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((done) => {
      this.host.scene.tweens.add({ ...config, onComplete: () => done(), onStop: () => done() });
    });
  }
  /** 빛 알갱이가 흩어진다 */
  motes(x: number, y: number, up: number, n: number, wide = 30) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const mote = this.put(moteArt(this.host.scene), () => ({ x, y }), (m) => {
        const at = this.ground(x, y);
        m.setPosition(at.x, at.y - up).setDepth(depthOf(Math.floor(x), Math.floor(y)) + 2);
      });
      mote.setBlendMode('ADD').setScale(0.5).setTint(Number(`0x${COLORS[i % 7].slice(1)}`));
      this.host.scene.tweens.add({ targets: mote, x: mote.x + Math.cos(a) * wide, y: mote.y + Math.sin(a) * wide * 0.6, scale: 0.1, alpha: 0, duration: 420 + (i % 3) * 90, ease: 'Quad.easeOut', onComplete: () => this.drop(mote) });
    }
  }
  /** 그림 하나가 유리처럼 깨진다: 조각 열둘이 튀었다 떨어지며 사라진다. 그림은 부르는 쪽이 치운다 */
  shatter(source: Image) {
    const { scene } = this.host;
    const { frame } = source;
    const [cols, rows] = [4, 3];
    const w = Math.ceil(frame.width / cols);
    const h = Math.ceil(frame.height / rows);
    const left = source.x - source.displayOriginX * source.scaleX;
    const top = source.y - source.displayOriginY * source.scaleY;
    for (let i = 0; i < cols * rows; i++) {
      const [c, r] = [i % cols, Math.floor(i / cols)];
      const bit = scene.add.image(left + frame.width / 2, top + frame.height / 2, source.texture.key, frame.name);
      this.live.set(bit, () => this.drop(bit));
      bit.setFlipX(source.flipX).setCrop(c * w, r * h, w, h).setDepth(source.depth + 0.1).setTint(0xc4e4ff).setAlpha(0.9);
      const side = (c - 1.5) * 13 + (Math.random() - 0.5) * 10;
      scene.tweens.add({ targets: bit, x: bit.x + side, duration: 520, ease: 'Quad.easeOut' });
      scene.tweens.chain({ targets: bit, tweens: [{ y: bit.y - 8 - Math.random() * 12, duration: 150, ease: 'Quad.easeOut' }, { y: bit.y + 14 + (rows - r) * 7, alpha: 0, duration: 370, ease: 'Quad.easeIn' }], onComplete: () => this.drop(bit) });
    }
  }
  destroy() {
    this.dead = true;
    for (const image of [...this.live.keys()]) this.drop(image);
  }
}

// ── 비친 셋 ──
/** 기둥에서 진짜가 설 수 있는 자리. 120도씩 돌린 셋 가운데 어느 것도 화면에서 기둥의 바로 앞뒤에 오지 않는 각도만 쓴다 */
const SEATS: readonly XY[] = [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, -1], [1, -2], [-1, 2], [-2, 1], [2, -1], [1, 2], [-1, -2]];
/** 이만큼 가까우면 비친 것에 닿은 것이다(칸) */
const GHOST_REACH = 1.2;
const SHIMMER_MS = 1900;

const nearest = ({ x, y }: Pt): Pt => ({ x: Math.round(x), y: Math.round(y) });

/** 진짜가 설 칸을 고른다. 셋이 모두 열린 칸에 서고 들어서는 칸에서 두 칸 반 넘게 떨어진 자리 가운데 하나. 없으면 null */
export function mirrorSeat({ post }: NonNullable<RunSpots['mirror']>, enter: XY, open: (x: number, y: number) => boolean, random: () => number = Math.random): XY | null {
  const fit = SEATS.map(([dx, dy]): XY => [post[0] + dx, post[1] + dy]).filter(([x, y]) =>
    [0, 1, 2].every((k) => {
      const at = spun(post, x, y, k);
      const cell = nearest(at);
      return open(cell.x, cell.y) && Math.hypot(at.x - enter[0], at.y - enter[1]) > 2.5;
    }),
  );
  return fit.length ? fit[Math.floor(random() * fit.length)] : null;
}

/** 거울 기둥에 비친 둘. 진짜의 그림을 그대로 따라 하되 좌우가 뒤집혀 있고, 그림자가 없고, 가끔 옅게 흔들린다 */
export class MirrorTrick {
  private readonly layer: Layer;
  private readonly ghosts: { image: Image; x: number; y: number }[];
  private readonly timer: Phaser.Time.TimerEvent;
  private last = '';
  /** 비친 것에 먼저 닿았다 */
  private missed = false;

  /** real은 지금 진짜의 그림(없으면 null), seat는 진짜가 선 칸 */
  constructor(host: FxHost, { post }: NonNullable<RunSpots['mirror']>, private readonly seat: XY, private readonly real: () => Image | null) {
    this.layer = new Layer(host);
    this.ghosts = [1, 2].map((k) => {
      const at = spun(post, seat[0], seat[1], k);
      const image = this.layer.put(moteArt(host.scene), () => ({ x: at.x + 0.5, y: at.y + 0.5 }), () => void (this.last = ''));
      return { image: image.setVisible(false), ...at };
    });
    let turn = 0;
    this.timer = host.scene.time.addEvent({
      delay: SHIMMER_MS,
      loop: true,
      callback: () => {
        const ghost = this.ghosts[turn++ % 2];
        if (ghost?.image.visible) host.scene.tweens.add({ targets: ghost.image, alpha: 0.5, duration: 130, yoyo: true, ease: 'Sine.easeInOut' });
      },
    });
  }

  /** 지금 진짜에 닿으면 해낸 것인지 */
  get clean() {
    return !this.missed;
  }

  /** 매 프레임. 진짜의 그림이 바뀌었을 때만 둘을 고친다 */
  update() {
    const real = this.real();
    if (!real || !this.ghosts.length) return;
    const pose = `${real.x},${real.y},${real.scaleY},${real.flipX},${real.visible},${real.texture.key},${real.frame.name}`;
    if (pose === this.last) return;
    this.last = pose;
    const from = this.layer.ground(this.seat[0] + 0.5, this.seat[1] + 0.5);
    for (const { image, x, y } of this.ghosts) {
      const to = this.layer.ground(x + 0.5, y + 0.5);
      if (image.texture.key !== real.texture.key || image.frame.name !== real.frame.name) image.setTexture(real.texture.key, real.frame.name);
      image.setOrigin(real.originX, real.originY).setScale(real.scaleX, real.scaleY).setFlipX(!real.flipX).setVisible(real.visible);
      image.setPosition(real.x + to.x - from.x, real.y + to.y - from.y);
      const depth = Math.round(depthOf(x, y) / 2.5) * 2.5 + 0.8;
      if (image.depth !== depth) image.setDepth(depth);
    }
  }

  /** 화면의 점이 비친 것 위면 걸어갈 칸 */
  hit(wx: number, wy: number): Pt | null {
    for (const { image, x, y } of this.ghosts) {
      const { width, height } = image;
      const top = image.y - image.displayOriginY;
      if (image.visible && Math.abs(wx - image.x) <= width / 2 + 3 && wy >= top - 4 && wy <= top + height + 4) return nearest({ x, y });
    }
    return null;
  }

  /** 내 자리(칸, 소수). 비친 것에 닿았으면 둘 다 깨지고 true */
  touch(x: number, y: number): boolean {
    if (!this.ghosts.some((g) => Math.hypot(g.x - x, g.y - y) < GHOST_REACH)) return false;
    this.missed = true;
    sound.play('trip_unveil');
    this.clear(true);
    return true;
  }

  /** 진짜에 닿았다: 비친 둘이 스러진다 */
  fade() {
    this.clear(false);
  }

  private clear(broken: boolean) {
    this.timer.remove();
    for (const { image } of this.ghosts.splice(0)) {
      if (broken && image.visible) this.layer.shatter(image);
      this.layer.drop(image);
    }
  }

  destroy() {
    this.timer.remove();
    this.ghosts.length = 0;
    this.layer.destroy();
  }
}

// ── 큰 거울 ──
const TURN_MS = 380;
const RAY_MS = 260;
/** 거울 알의 가운데 높이와, 강적의 몸 가운데 높이(px) */
const LENS_UP = 62;
const BODY_UP = 34;

/** 큰 거울을 돌리면 빛줄기가 강적까지 뻗고, 옅게 남는다 */
export class LampTrick {
  private readonly layer: Layer;
  /** 돌리기 시작했다 */
  used = false;

  constructor(host: FxHost, private readonly lamp: NonNullable<RunSpots['lamp']>, private readonly foe: XY) {
    this.layer = new Layer(host);
  }

  /** 돌린다. 빛이 강적에 닿으면 끝나고 true. 그사이 맵을 떠났으면 false. turned 그림은 미리 읽어 둔다 */
  async turn(prop: RunProp): Promise<boolean> {
    if (this.used) return false;
    this.used = true;
    const { layer, lamp } = this;
    sound.play('strike_stone');
    // 옆으로 좁아졌다 넓어지며 다른 쪽을 본다.
    const base = prop.images().map((image) => ({ image, x: image.x }));
    const v = { x: 0 };
    const sway = () => base.forEach(({ image, x }) => image.active && image.setX(x + Math.round(v.x)));
    for (const x of [-2, 2, 0]) await layer.tween({ targets: v, x, duration: TURN_MS / 3, ease: 'Sine.easeInOut', onUpdate: sway });
    if (layer.dead) return false;
    prop.art(lamp.turned as SpriteName);
    const from = { x: lamp.at[0] + 1, y: lamp.at[1] + 1 };
    const to = { x: this.foe[0] + 0.5, y: this.foe[1] + 0.5 };
    layer.motes(from.x, from.y, LENS_UP, 7);
    sound.play('trip_light_1');
    const v2 = { k: 0 };
    const ray = layer.put(rayArt(layer.host.scene), () => from, (image) => {
      const a = layer.ground(from.x, from.y);
      const b = layer.ground(to.x, to.y);
      const [dx, dy] = [b.x - a.x, b.y - BODY_UP - (a.y - LENS_UP)];
      image.setOrigin(0, 0.5).setPosition(a.x, a.y - LENS_UP).setRotation(Math.atan2(dy, dx));
      image.setDisplaySize(Math.max(1, Math.hypot(dx, dy) * v2.k), 28);
      image.setDepth(Math.max(depthOf(lamp.at[0] + 1, lamp.at[1] + 1), depthOf(...this.foe)) + 1.5);
    });
    ray.setBlendMode('ADD');
    const long = () => {
      const a = layer.ground(from.x, from.y);
      const b = layer.ground(to.x, to.y);
      ray.setDisplaySize(Math.max(1, Math.hypot(b.x - a.x, b.y - BODY_UP - a.y + LENS_UP) * v2.k), 28);
    };
    await layer.tween({ targets: v2, k: 1, duration: RAY_MS, ease: 'Quad.easeIn', onUpdate: () => ray.active && long() });
    if (layer.dead) return false;
    sound.play('trip_light_3');
    layer.motes(to.x, to.y, BODY_UP, 14, 44);
    layer.host.scene.tweens.add({ targets: ray, alpha: 0.3, delay: 260, duration: 700, ease: 'Sine.easeOut' });
    return true;
  }

  destroy() {
    this.layer.destroy();
  }
}

// ── 빛다리 ──
/** 다리 그림의 가장자리 여백과 두께(px) */
const PAD = 6;
const THICK = 5;
let spans = 0;

/** 끝에 서면 빛다리가 놓이고, 끝과 다리 위에 아무도 없으면 거둔다 */
export class BeamTrick {
  private readonly layer: Layer;
  private readonly state = new Bridge();
  private readonly key = `${SPAN}-${spans++}`;
  private readonly image: Image;
  /** 다리가 놓일 자리에 늘 비치는 옅은 자취 */
  private readonly trace: Image;
  private readonly zone: ReadonlySet<number>;
  private readonly area: { x: number; y: number; w: number; d: number };
  /** a에서 b로 가는 쪽(칸) */
  private readonly way: XY;
  private wasOpen = false;

  /** span은 다리 칸을 건널 수 있게 열거나 닫는다 */
  constructor(host: FxHost, { a, b, over }: NonNullable<RunSpots['beam']>, private readonly span: (open: boolean) => void) {
    this.layer = new Layer(host);
    this.zone = new Set([...a, ...b, ...over].map(([x, y]) => x * 1000 + y));
    const xs = over.map(([x]) => x);
    const ys = over.map(([, y]) => y);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    this.area = { x, y, w: Math.max(...xs) - x + 1, d: Math.max(...ys) - y + 1 };
    this.way = [Math.sign(b[0][0] - a[0][0]), Math.sign(b[0][1] - a[0][1])];
    const high = host.world().groundLift(...a[0]);
    const middle = () => ({ x: x + this.area.w / 2, y: y + this.area.d / 2 });
    this.trace = this.layer.put(moteArt(host.scene), middle, () => undefined).setAlpha(0.16).setBlendMode('ADD');
    this.image = this.layer.put(moteArt(host.scene), middle, (image) => this.draw(image, high));
  }

  /** 건널 수 있는지 */
  get open() {
    return this.state.open;
  }

  /** 네 귀퉁이의 화면 점과 그림의 왼쪽 위 */
  private corners() {
    const { x, y, w, d } = this.area;
    const list = [gridToWorld(x, y), gridToWorld(x + w, y), gridToWorld(x + w, y + d), gridToWorld(x, y + d)];
    return { list, left: Math.floor(Math.min(...list.map((p) => p.x))) - PAD, top: Math.floor(Math.min(...list.map((p) => p.y))) - PAD };
  }

  /** 지금 방향으로 다시 그린다(처음과 화면을 돌린 뒤에만) */
  private draw(image: Image, high: number) {
    const { scene } = this.layer.host;
    const { x, y, w, d } = this.area;
    const { list, left, top } = this.corners();
    const c = document.createElement('canvas');
    c.width = Math.ceil(Math.max(...list.map((p) => p.x))) - left + PAD;
    c.height = Math.ceil(Math.max(...list.map((p) => p.y))) - top + PAD + THICK;
    const g = c.getContext('2d')!;
    const poly = (points: readonly Pt[], color: string, down = 0) => {
      g.fillStyle = color;
      g.beginPath();
      for (const p of points) g.lineTo(p.x - left, p.y - top + down);
      g.fill();
    };
    // 일곱 줄이 건너는 쪽으로 나란하다.
    const along = this.way[0] !== 0;
    poly(list, 'rgba(120,150,255,.45)', THICK);
    COLORS.forEach((color, i) => {
      const [s, t] = [i / 7, (i + 1) / 7];
      const band = along
        ? [gridToWorld(x, y + d * s), gridToWorld(x + w, y + d * s), gridToWorld(x + w, y + d * t), gridToWorld(x, y + d * t)]
        : [gridToWorld(x + w * s, y), gridToWorld(x + w * t, y), gridToWorld(x + w * t, y + d), gridToWorld(x + w * s, y + d)];
      poly(band, `${color}a8`);
    });
    // 두 난간 쪽은 희게 빛난다.
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = 2;
    for (const [p, q] of along ? [[0, 1], [3, 2]] : [[0, 3], [1, 2]]) {
      g.beginPath();
      g.moveTo(list[p].x - left, list[p].y - top);
      g.lineTo(list[q].x - left, list[q].y - top);
      g.stroke();
    }
    for (const one of [image, this.trace]) one.setTexture(moteArt(scene));
    if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
    scene.textures.addCanvas(this.key, c);
    // 사람보다 아래, 바닥보다 위
    const deep = Math.min(depthOf(x, y), depthOf(x + w - 1, y), depthOf(x, y + d - 1), depthOf(x + w - 1, y + d - 1));
    for (const one of [this.trace, image]) one.setTexture(this.key).setOrigin(0, 0).setPosition(left, top - high).setDepth(deep - 0.4);
    this.crop(image);
  }

  /** 펴진 만큼만 보인다 */
  private crop(image: Image) {
    const { k } = this.state;
    const { width, height } = image.frame;
    const o = gridToWorld(0, 0);
    const right = gridToWorld(...this.way).x > o.x;
    const w = Math.round(width * k);
    image.setCrop(right ? 0 : width - w, 0, w, height).setVisible(k > 0).setAlpha(0.55 + 0.45 * k);
  }

  /** 매 프레임. crew는 나와 동료가 선 칸 */
  update(passed: number, crew: readonly Pt[]) {
    const { state } = this;
    const was = state.k;
    if (!state.step(passed, crew.some(({ x, y }) => this.zone.has(x * 1000 + y)))) return;
    if (!was) sound.play('trip_light_2');
    if (state.open !== this.wasOpen) {
      this.wasOpen = state.open;
      this.span(state.open);
      if (state.open) {
        const { x, y, w, d } = this.area;
        this.layer.motes(x + w / 2, y + d / 2, 4, 9, 56);
      }
    }
    this.crop(this.image);
  }

  destroy() {
    const { scene } = this.layer.host;
    if (this.wasOpen) this.span(false);
    this.wasOpen = false;
    this.layer.destroy();
    if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
  }
}

// ── 비친 상자 셋 ──
/** 상자 셋 가운데 하나만 진짜다. 진짜는 둘레 바닥에 옅은 빛이 숨 쉬고, 비친 것을 열려고 하면 비친 둘이 깨진다 */
export class GlassTrick {
  private readonly layer: Layer;
  readonly real: number;
  private broken = false;

  /** freed는 깨진 상자의 칸을 비운다 */
  constructor(
    host: FxHost,
    private readonly chests: NonNullable<RunSpots['chests']>,
    private readonly prop: (i: number) => RunProp | undefined,
    private readonly freed: (cells: readonly XY[]) => void,
    random: () => number = Math.random,
  ) {
    this.layer = new Layer(host);
    this.real = Math.floor(random() * chests.length);
    const [x, y] = chests[this.real].at;
    const glow = this.layer.put(moteArt(host.scene), () => ({ x: x + 0.5, y: y + 0.5 }), (image) => {
      const at = this.layer.ground(x + 0.5, y + 0.5);
      image.setPosition(at.x, at.y + 3).setDepth(depthOf(x, y) - 0.3);
    });
    glow.setBlendMode('ADD').setTint(0xffe2a0).setScale(2.6, 1.3).setAlpha(0.12);
    host.scene.tweens.add({ targets: glow, alpha: 0.42, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** 비친 것을 건드리지 않고 진짜를 찾았는지 */
  get clean() {
    return !this.broken;
  }

  /** 비친 둘이 사라진다. loud면 깨지고, 아니면 빛이 되어 흩어진다 */
  crack(loud: boolean) {
    if (this.broken) return;
    this.broken = true;
    if (loud) sound.play('trip_unveil');
    this.chests.forEach(({ at }, i) => {
      if (i === this.real) return;
      const box = this.prop(i);
      if (loud) box?.images().forEach((image) => this.layer.shatter(image));
      else this.layer.motes(at[0] + 0.5, at[1] + 0.5, 14, 7, 22);
      box?.art(null);
    });
    this.freed(this.chests.filter((_, i) => i !== this.real).map(({ at }) => at));
  }

  destroy() {
    this.layer.destroy();
  }
}

// ── 공통 길에 잇기 ──
const cellsOf = ([x, y]: XY): XY[] => [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];

function mirrorOn(desk: TrickDesk, mirror: NonNullable<RunSpots['mirror']>): Trick | null {
  const { host } = desk;
  const [mobs, spot] = [desk.mobs(), desk.spot()];
  const real = mobs?.list[0]?.tile;
  if (!mobs || !spot || !real) return null;
  const trick = new MirrorTrick(host, mirror, [real.x, real.y], () => mobs.imageOf(spot));
  const middle = { x: mirror.post[0] + 0.5, y: mirror.post[1] + 0.5 };
  return {
    nameless: true,
    update: () => {
      trick.update();
      const { x, y } = host.at();
      if (!desk.held()) trick.touch(x, y);
    },
    meet: () => {
      const { clean } = trick;
      trick.fade();
      return clean ? 'mirror' : null;
    },
    hit: (wx, wy) => trick.hit(wx, wy),
    focus: () => middle,
    destroy: () => trick.destroy(),
  };
}

function lampOn(desk: TrickDesk, lamp: NonNullable<RunSpots['lamp']>): Trick {
  const { host, fx, spots } = desk;
  const trick = new LampTrick(host, lamp, spots.foe!.at);
  let lit = false;
  void ensureSprites(spriteViews(lamp.turned as SpriteName));
  desk.use('run-lamp', '돌리기 · 큰 거울', cellsOf(lamp.at), lamp.stand, () => !trick.used, async () => {
    const prop = host.prop(...lamp.at);
    if (!prop) return;
    desk.hold(true);
    host.halt();
    await ensureSprites(spriteViews(lamp.turned as SpriteName));
    const hit = desk.alive() && (await trick.turn(prop));
    if (!desk.alive()) return;
    const [mobs, spot] = [desk.mobs(), desk.spot()];
    if (hit && mobs && spot) {
      lit = true;
      const body = mobs.bodyOf(spot);
      mobs.stagger(spot);
      if (body) fx.hurt({ x: body.x, y: body.top - 34 }, 1, 0.9);
    }
    desk.hold(false);
  });
  return {
    meet: () => (lit ? 'lamp' : null),
    // 돌리기 전에는 거울과 강적을 함께 담는다.
    focus: () => {
      if (trick.used) return null;
      const at = mid(lamp.at);
      return { x: (at.x + spots.foe!.at[0] + 0.5) / 2, y: (at.y + spots.foe!.at[1] + 0.5) / 2 };
    },
    destroy: () => trick.destroy(),
  };
}

function beamOn(desk: TrickDesk, beam: NonNullable<RunSpots['beam']>): Trick {
  const { host } = desk;
  const world = host.world();
  const trick = new BeamTrick(host, beam, (open) => world.lay(beam.over, open));
  const [a, b] = [beam.a[0], beam.b[0]];
  const way: XY = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
  /** 건너편에 닿았는지 */
  const across = () => {
    const { x, y } = host.tile();
    return (x - b[0]) * way[0] + (y - b[1]) * way[1] >= 0;
  };
  const middle = { x: beam.over.reduce((n, [x]) => n + x + 0.5, 0) / beam.over.length, y: beam.over.reduce((n, [, y]) => n + y + 0.5, 0) / beam.over.length };
  return {
    update: (_, passed) => trick.update(passed, host.crew()),
    lucky: () => true,
    shut: () => !across(),
    focus: () => (across() ? null : middle),
    destroy: () => trick.destroy(),
  };
}

function glassOn(desk: TrickDesk, chests: NonNullable<RunSpots['chests']>): Trick {
  const { host } = desk;
  const world = host.world();
  const freed = (cells: readonly XY[]) => world.openDecor(cells.map(([x, y]) => ({ x, y })), []);
  const prop = (i: number) => host.prop(...chests[i].at);
  if (desk.opened)
    return {
      choose: (i, lid) => {
        lid();
        chests.forEach((_, k) => k !== i && prop(k)?.art(null));
        freed(chests.filter((_, k) => k !== i).map(({ at }) => at));
      },
    };
  const trick = new GlassTrick(host, chests, prop, freed);
  chests.forEach(({ at, stand }, i) => {
    if (i !== trick.real) desk.use(`run-glass-${i}`, '열기 · 상자', [at], stand, () => trick.clean, () => trick.crack(true));
  });
  return {
    lucky: () => trick.clean,
    shut: (i) => i !== trick.real,
    choose: (_, lid) => {
      lid();
      trick.crack(false);
    },
    destroy: () => trick.destroy(),
  };
}

/** 일곱 빛의 기믹 */
export const PRISM_TRICKS: LandTricks = {
  make(desk) {
    const { kind, name, spots } = desk;
    if (kind === 'fight' && name === 'mirror' && spots.mirror) return mirrorOn(desk, spots.mirror);
    if (kind === 'elite' && name === 'lamp' && spots.lamp && spots.foe) return lampOn(desk, spots.lamp);
    if (kind === 'chest' && spots.beam) return beamOn(desk, spots.beam);
    // 상자 셋이 한 그림인 맵(유리판 마당)
    if (kind === 'chest' && spots.chests?.length === 3) return glassOn(desk, spots.chests);
    return null;
  },
  seat: ({ mirror, enter }, name, world) => (mirror && name === 'mirror' ? (mirrorSeat(mirror, enter.at, (x, y) => world.isWalkable(x, y)) ?? undefined) : undefined),
};
