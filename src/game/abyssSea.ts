import Phaser from 'phaser';
import { depthOf, gridToWorld, ORIGIN_X, ORIGIN_Y, projectView, turnPoint, viewTurn } from '../iso';
import type { HillMap } from './hillMaps';
import { hillView, TERRACE, type Hill } from './terrain';

/**
 * 물속(Outland.deep)에서 움직이는 것(2026-12-28): 바닥에 옅게 어른거리는 빛 그물, 느리게 흔들리는 해초, 천천히 오르는 작은 물방울, 사람 머리에서 가끔 오르는 물방울, 골짜기를 떠가는 해파리 둘.
 * 그림은 모두 처음에 한 번 구워 두고 여기서는 자리, 장, 진하기만 바꾼다. 화면 밖의 것은 멈춘다. 움직임을 줄인 기기에서는 빛 그물과 해초가 멈춰 있고 물방울과 해파리가 없다.
 */
export interface SeaHost {
  scene: Phaser.Scene;
  /** 그 칸에 선 나무 그림(해초) */
  tree(x: number, y: number): Phaser.GameObjects.Image | undefined;
  /** 물방울이 오를 사람들(발의 자리와 깊이) */
  people(): Iterable<{ readonly x: number; readonly y: number; readonly depth: number; readonly visible: boolean }>;
}

const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** 진하기와 해초의 장을 바꾸는 사이(ms) */
const TICK_MS = 100;
const NET_FRAMES = 3;
/** 빛 그물은 반 크기로 굽고 두 배로 편다(도트 한 점이 바닥 두 픽셀) */
const NET_SCALE = 2;
const NET_W = 160;
const NET_H = 80;
const NET_ALPHA = 0.2;
const SWAY_FRAMES = 8;
const SWAY_MS = 420;
const BUBBLES = 18;
const BUBBLE = 'sea-bubble';
const JELLY = 'sea-jelly';
const HEAD_UP = 37;
const DEPTH_NET = 0.02;
const DEPTH_FAR = -0.8;

interface Bubble {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  rise: number;
  born: number;
  live: number;
  seed: number;
}

/** 이어 붙는 빛 그물 한 장: 물결 셋이 겹쳐 0을 지나는 줄만 남긴다 */
function netTile(phase: number) {
  const c = document.createElement('canvas');
  c.width = NET_W;
  c.height = NET_H;
  const g = c.getContext('2d')!;
  const image = g.createImageData(NET_W, NET_H);
  const T = Math.PI * 2;
  for (let y = 0; y < NET_H; y++) {
    for (let x = 0; x < NET_W; x++) {
      const u = x / NET_W;
      const v = y / NET_H;
      const f = Math.sin(T * (u * 4 + v) + phase + 1.6 * Math.sin(T * (v * 3 - u) + phase * 0.7)) + Math.sin(T * (v * 4 - u * 2) - phase + 1.4 * Math.sin(T * (u * 3 + v * 2) + phase)) + 0.5 * Math.sin(T * (u * 2 + v * 3) + phase * 1.3);
      const a = Math.abs(f);
      const at = (x + y * NET_W) * 4;
      image.data[at] = 140;
      image.data[at + 1] = 214;
      image.data[at + 2] = 186;
      image.data[at + 3] = a < 0.11 ? 150 : a < 0.25 ? 66 : a < 0.42 ? 24 : 0;
    }
  }
  g.putImageData(image, 0, 0);
  return c;
}

/** 물방울 세 크기(7 × 7 세 칸): 어두운 테, 옥빛 속, 흰 점 */
function bubbleArt() {
  const c = document.createElement('canvas');
  c.width = 21;
  c.height = 7;
  const g = c.getContext('2d')!;
  const rows = [['aa', 'ab'], ['.aa.', 'aw.a', 'a..a', '.aa.'], ['..aa..', '.a..a.', 'aw...a', 'a....a', '.a..a.', '..aa..']];
  const tone: Record<string, string> = { a: 'rgba(160,226,208,0.8)', b: 'rgba(98,160,150,0.8)', w: '#eefaf2' };
  rows.forEach((art, f) => art.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = tone[ch];
    g.fillRect(f * 7 + x, y, 1, 1);
  })));
  return c;
}

/** 해파리 두 모습(13 × 16): 펴진 갓과 오므린 갓, 늘어진 촉수 */
function jellyArt() {
  const c = document.createElement('canvas');
  c.width = 26;
  c.height = 16;
  const g = c.getContext('2d')!;
  const shapes = [
    ['....ooooo....', '..oobbbbboo..', '.obbwwbbbbbo.', '.obwbbbbbbbo.', 'obbbbbbbbbbbo', 'obdbbdbbdbbdo', '.oo.oo.oo.oo.', '..d..d..d....', '..d..d...d...', '...d..d..d...', '...d..d.d....', '..d..d..d....', '..d...d......', '......d......', '.....d.......'],
    ['.....ooo.....', '...oobbboo...', '..obwwbbbbo..', '..obwbbbbbo..', '..obbbbbbbo..', '..obbbbbbbo..', '..odbdbdbdo..', '...oo.o.oo...', '...d..d..d...', '...d.d...d...', '...d.d..d....', '....d..d.....', '....d..d.....', '...d...d.....', '...d..d......', '......d......'],
  ];
  const tone: Record<string, string> = { o: 'rgba(120,226,190,0.85)', b: 'rgba(74,170,148,0.5)', w: 'rgba(214,250,232,0.9)', d: 'rgba(110,206,178,0.6)' };
  shapes.forEach((art, f) => art.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = tone[ch];
    g.fillRect(f * 13 + x, y, 1, 1);
  })));
  return c;
}

/** 공기 방울의 테: 바닥에 닿는 자리의 끊어지는 가는 빛과, 위쪽의 희미한 호 두 토막. on은 그 자리가 걷는 바닥인지 */
function airArt(reach: number, on: (x: number, y: number) => boolean) {
  const a = Math.round(reach * 22.6);
  const b = Math.round(reach * 11.3);
  const high = Math.round(a * 0.92);
  const c = document.createElement('canvas');
  c.width = a * 2 + 4;
  c.height = high + b + 4;
  const g = c.getContext('2d')!;
  const dot = (x: number, y: number, k: number) => {
    g.fillStyle = `rgba(176,236,216,${k.toFixed(2)})`;
    g.fillRect(Math.round(x + a + 2), Math.round(y + high + 2), 1, 1);
  };
  for (let n = 0; n < a * 7; n++) {
    const t = (n / (a * 7)) * Math.PI * 2;
    const x = Math.cos(t) * a;
    const y = Math.sin(t) * b;
    if (!on(x, y)) continue;
    const k = 0.16 + 0.3 * Math.max(0, Math.sin(t * 5 + 1.2)) ** 1.5;
    dot(x, y, k);
    if (n % 3 === 0) dot(x * 0.985, y * 0.985, k * 0.4);
  }
  // 위쪽의 호: 왼쪽 어깨가 길고 오른쪽 어깨는 짧다. 끝으로 갈수록 점이 성기다.
  for (const [from, to, power] of [[3.55, 4.3, 0.3], [5.25, 5.6, 0.2]]) {
    for (let t = from; t < to; t += 0.6 / a) {
      const mid = Math.sin(((t - from) / (to - from)) * Math.PI);
      const x = Math.cos(t) * a;
      const y = Math.sin(t) * high;
      if (mid > 0.5 || Math.round(x + y) % 2 === 0) dot(x, y, power * mid);
      if (mid > 0.7 && Math.round(x) % 2 === 0) dot(x * 0.985, y * 0.985, power * 0.4);
    }
  }
  return { canvas: c, x: a + 2, y: high + 2 };
}

export class AbyssSea {
  private data: HillMap | null = null;
  private hill: Hill | null = null;
  private nets: Phaser.GameObjects.Image[] = [];
  private air: Phaser.GameObjects.Image | null = null;
  private kelps: { image: Phaser.GameObjects.Image; seed: number; frame: number }[] = [];
  private bubbles: Bubble[] = [];
  private jellies: { image: Phaser.GameObjects.Image; seed: number }[] = [];
  private keys: string[] = [];
  private ticked = 0;
  /** 들어온 차례: 같은 이름의 앞 맵 그림을 다시 쓰지 않게 한다 */
  private visit = 0;
  private nextAt = 0;
  private breathAt = 0;

  constructor(private readonly host: SeaHost) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, hill: Hill, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    if (!data.outland?.deep) return;
    this.visit++;
    this.data = data;
    this.hill = hill;
    const { textures, add, time } = this.host.scene;
    for (let f = 0; f < NET_FRAMES; f++) {
      const image = add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setScale(NET_SCALE).setDepth(DEPTH_NET).setBlendMode(Phaser.BlendModes.ADD).setAlpha(f ? 0 : NET_ALPHA);
      this.nets.push(image);
      keep(image);
    }
    if (data.outland.deep.air) keep((this.air = add.image(0, 0, '__DEFAULT').setDepth(DEPTH_NET + 0.01)));
    this.relayout();
    if (calm?.matches) return;
    if (!textures.exists(BUBBLE)) {
      const made = textures.addCanvas(BUBBLE, bubbleArt())!;
      [2, 4, 6].forEach((side, f) => made.add(f, 0, f * 7, 0, side, side));
    }
    if (!textures.exists(JELLY)) {
      const made = textures.addCanvas(JELLY, jellyArt())!;
      for (let f = 0; f < 2; f++) made.add(f, 0, f * 13, 0, 13, 16);
    }
    for (let i = 0; i < BUBBLES; i++) {
      const image = add.image(0, 0, BUBBLE, 0).setVisible(false);
      this.bubbles.push({ image, x: 0, y: 0, rise: 0, born: 0, live: 0, seed: i * 1.9 });
      keep(image);
    }
    for (let i = 0; i < 2; i++) {
      const image = add.image(0, 0, JELLY, 0).setDepth(DEPTH_FAR).setAlpha(0.62 - i * 0.2);
      this.jellies.push({ image, seed: i * 2.7 + 0.6 });
      keep(image);
    }
    for (const { sprite, x, y } of data.trees) {
      const image = sprite.includes('ab-kelp') ? this.host.tree(x, y) : undefined;
      if (image) this.kelps.push({ image, seed: x * 1.3 + y * 0.8, frame: -1 });
    }
    for (const { image } of this.kelps) this.sway(image);
    this.nextAt = time.now + 400;
    this.breathAt = time.now + 1500;
  }

  /** 해초 그림을 흔들리는 여덟 장으로 바꾼다. 위로 갈수록 많이 휘고, 밑동은 제자리다. */
  private sway(image: Phaser.GameObjects.Image) {
    const { textures } = this.host.scene;
    const { frame } = image;
    const key = `sea-sway-${image.texture.key}`;
    if (!textures.exists(key)) {
      const w = frame.cutWidth + 8;
      const h = frame.cutHeight;
      const c = document.createElement('canvas');
      c.width = w * SWAY_FRAMES;
      c.height = h;
      const g = c.getContext('2d')!;
      for (let f = 0; f < SWAY_FRAMES; f++) {
        for (let y = 0; y < h; y++) {
          const up = (h - 1 - y) / h;
          const lean = Math.sin((f / SWAY_FRAMES) * Math.PI * 2 - up * 3.2) * up * Math.min(3.4, h / 18);
          g.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY + y, frame.cutWidth, 1, f * w + 4 + Math.round(lean), y, frame.cutWidth, 1);
        }
      }
      const made = textures.addCanvas(key, c)!;
      for (let f = 0; f < SWAY_FRAMES; f++) made.add(f, 0, f * w, 0, w, h);
    }
    image.setTexture(key, 0);
  }

  /** 화면을 돌린 뒤: 빛 그물을 새 방향의 바닥 모양으로 다시 오린다. */
  relayout() {
    const { hill, nets } = this;
    if (!hill || !nets.length) return;
    const { textures } = this.host.scene;
    const { size } = hill;
    const r = viewTurn();
    const view = hillView(hill, r);
    const left = ORIGIN_X - size * 16;
    const top = ORIGIN_Y - 4 * TERRACE;
    const W = size * 16;
    const H = size * 8 + 2 * TERRACE;
    const shape = new Path2D();
    for (let vy = 0; vy < size; vy++) {
      for (let vx = 0; vx < size; vx++) {
        const c = view.at(vx, vy);
        if (!c || c.hollow || c.water) continue;
        const p = projectView(vx, vy);
        const x = (p.x - left) / 2;
        const y = (p.y - top - view.floorTop(c)) / 2;
        shape.moveTo(x, y);
        shape.lineTo(x + 8, y + 4);
        shape.lineTo(x, y + 8);
        shape.lineTo(x - 8, y + 4);
        shape.closePath();
      }
    }
    nets.forEach((image, f) => {
      const key = `sea-net-${this.visit}-${f}-r${r}`;
      if (!textures.exists(key)) {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const g = c.getContext('2d')!;
        g.fillStyle = g.createPattern(netTile(f * 2.1), 'repeat')!;
        g.fill(shape);
        textures.addCanvas(key, c);
        this.keys.push(key);
      }
      image.setTexture(key).setPosition(left, top);
    });
    for (const { image } of this.bubbles) image.setVisible(false);
    this.layAir(hill, r);
  }

  /** 공기 방울의 테를 그 방향의 바닥 모양에 맞춘다. 바닥 바로 위에 깔려 사람과 물건을 가리지 않는다. */
  private layAir(hill: Hill, r: number) {
    const { air, data } = this;
    if (!air || !data) return;
    const { textures } = this.host.scene;
    const [x, y, reach] = data.outland!.deep!.air!;
    const v = turnPoint(x, y, r, hill.size);
    const p = projectView(v.x, v.y);
    const view = hillView(hill, r);
    const key = `sea-air-${this.visit}-r${r}`;
    const art = airArt(reach, (dx, dy) => {
      const c = view.at(Math.floor(v.x + dx / 32 + dy / 16), Math.floor(v.y + dy / 16 - dx / 32));
      return !!c && !c.hollow;
    });
    if (!textures.exists(key)) {
      textures.addCanvas(key, art.canvas);
      this.keys.push(key);
    }
    air.setTexture(key).setOrigin(0, 0).setPosition(Math.round(p.x) - art.x, Math.round(p.y) - art.y);
  }

  leave() {
    this.data = null;
    this.hill = null;
    this.nets = [];
    this.air = null;
    this.kelps = [];
    this.bubbles = [];
    this.jellies = [];
    const { textures } = this.host.scene;
    const keys = this.keys.splice(0);
    // 이 그림을 쓰는 물체는 부르는 쪽이 바로 뒤에 지운다.
    if (keys.length) this.host.scene.time.delayedCall(0, () => keys.forEach((key) => !this.keys.includes(key) && textures.exists(key) && textures.remove(key)));
  }

  update(time: number) {
    if (!this.bubbles.length) return;
    const view = this.host.scene.cameras.main.worldView;
    if (time - this.ticked > TICK_MS) {
      this.ticked = time;
      this.nets.forEach((image, f) => image.setAlpha(NET_ALPHA * Math.max(0, 0.5 + 0.62 * Math.sin(time / 1500 - (f * Math.PI * 2) / NET_FRAMES))));
      for (const kelp of this.kelps) {
        const { image, seed } = kelp;
        if (image.x < view.x - 40 || image.x > view.right + 40 || image.y < view.y - 10 || image.y > view.bottom + 100) continue;
        const f = Math.floor(time / SWAY_MS + seed) % SWAY_FRAMES;
        if (f === kelp.frame) continue;
        kelp.frame = f;
        image.setFrame(f, false, false);
      }
      this.drift(time);
      if (time > this.nextAt) {
        this.nextAt = time + 260 + Math.random() * 520;
        this.release(time, view);
      }
      if (time > this.breathAt) {
        this.breathAt = time + 900 + Math.random() * 1300;
        this.breathe(time, view);
      }
    }
    for (const b of this.bubbles) {
      if (!b.image.visible) continue;
      const t = (time - b.born) / b.live;
      if (t >= 1) {
        b.image.setVisible(false);
        continue;
      }
      if (t > 0) b.image.setPosition(b.x + Math.sin(time / 420 + b.seed) * 2.2, b.y - b.rise * t).setAlpha(Math.min(1, t * 8, (1 - t) * 4) * 0.8);
    }
  }

  private float(time: number, x: number, y: number, depth: number, size: number, rise: number) {
    const b = this.bubbles.find(({ image }) => !image.visible);
    if (!b) return;
    Object.assign(b, { x, y, rise, born: time, live: rise * (size > 1 ? 34 : 42) });
    b.image.setFrame(size).setDepth(depth).setPosition(x, y).setAlpha(0).setVisible(true);
  }

  /** 화면 안의 한 자리에서 물방울 한두 개가 오른다. 솟는 틈이 있는 맵에서는 셋 중 하나가 틈에서 나온다. */
  private release(time: number, view: Phaser.Geom.Rectangle) {
    const { data, hill } = this;
    if (!data || !hill) return;
    let x = view.x + Math.random() * view.width;
    let y = view.y + view.height * (0.15 + Math.random() * 0.85);
    const u = (x - ORIGIN_X) / 16;
    const v = (y - ORIGIN_Y) / 8;
    let cell = turnPoint((u + v) / 2, (v - u) / 2, (4 - viewTurn()) % 4, hill.size);
    const vents = data.run?.bubble?.vents;
    if (vents && Math.random() < 0.34) {
      const [a, b] = vents[Math.floor(Math.random() * vents.length)];
      cell = { x: a + 0.5, y: b + 0.5 };
      ({ x, y } = gridToWorld(cell.x, cell.y));
      y -= hill.lift(a, b);
    }
    const [a, b] = [Math.floor(cell.x), Math.floor(cell.y)];
    const land = a >= 0 && b >= 0 && a < hill.size && b < hill.size && !hill.isOutside(a, b);
    const depth = land ? depthOf(a, b) + 4 : DEPTH_FAR;
    const size = Math.random() < 0.5 ? 0 : Math.random() < 0.7 ? 1 : 2;
    this.float(time, x, y, depth, size, 50 + Math.random() * 60);
    if (size) this.float(time + 180, x + 3, y + 2, depth, 0, 44 + Math.random() * 40);
  }

  /** 화면 안의 한 사람 머리에서 작은 물방울 둘 */
  private breathe(time: number, view: Phaser.Geom.Rectangle) {
    const near = [...this.host.people()].filter((p) => p.visible && view.contains(p.x, p.y));
    if (!near.length || Math.random() > near.length * 0.45) return;
    const p = near[Math.floor(Math.random() * near.length)];
    this.float(time, p.x + 3, p.y - HEAD_UP, p.depth + 1, 1, 34);
    this.float(time + 240, p.x + 1, p.y - HEAD_UP + 2, p.depth + 1, 0, 28);
  }

  /** 해파리는 맵 둘레의 어둠을 아주 느리게 돈다. */
  private drift(time: number) {
    const { size } = this.hill!;
    this.jellies.forEach(({ image, seed }, i) => {
      const turn = time / 90000 + seed;
      image.setPosition(ORIGIN_X + Math.cos(turn) * size * 14, ORIGIN_Y + size * 8 + Math.sin(turn) * size * 8.5 + Math.sin(time / 1800 + seed) * 5);
      image.setFrame(Math.floor(time / 900 + i * 0.5) % 2, false, false);
    });
  }
}
