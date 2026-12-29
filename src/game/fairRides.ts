import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import { FairPark } from './fairPark';
import { FAIR_SHEETS } from './fairSheets';
import { cupsRig, swingRig, type Pen, type Rig } from './fairRigs';
import type { HillRide } from './hillMaps';

export interface FairHost {
  guestAtlas(): string;
  art: typeof import('./interiorTurn').propArt;
  scene: Phaser.Scene;
  /** 그림을 쓸 수 있게 올리고 그 텍스처 이름을 준다. */
  texture(name: SpriteName): string;
  lift(x: number, y: number): number;
  /** 맵을 떠날 때 지울 그림으로 맡긴다. */
  keep(image: Phaser.GameObjects.Image): void;
  night(): boolean;
  /** 밤 덮개 위의 깊이(불빛 그림) */
  above: number;
  /** 관람차 꼭대기에 닿았다(한 번 탈 때 한 번). */
  top(): void;
}

export interface FairSpot {
  x: number;
  y: number;
  depth: number;
  flip: boolean;
  /** 앉은 모습이 보이는 자리. 없으면 탄 사람을 숨긴다(롤러코스터). side: 둘이 탈 때 가운데에서 벌리는 px */
  sit?: { back: boolean; side?: readonly [number, number] };
}

const BASE = import.meta.env.BASE_URL + 'fair/';
const TAU = 2 * Math.PI;
/** 자리를 옮기는 간격(ms). 내가 탄 것은 매 프레임 옮긴다. */
const TICK_MS = 40;
/** 화면 밖으로 나간 뒤 그림을 치우기까지(ms) */
const KEEP_MS = 3500;

type Point = [x: number, height: number, z: number, angle: number];

function interpolate(path: Point[], t: number): Point {
  const step = (path.length - 1) * t;
  const i = Math.floor(step);
  const a = path[i];
  const b = path[i + 1] ?? a;
  const f = step - i;
  const turn = b[3] - a[3];
  return [
    a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2]),
    a[3] + f * (turn - Math.round(turn / TAU) * TAU),
  ];
}

/** 폭, 높이, 놓는 점의 높이 */
type Size = readonly [number, number, number];

interface FairRide {
  relayout(): void;
  clear(): void;
  update(time: number): void;
  spot(time: number, seat: number): FairSpot | null;
  seats(time: number): readonly number[];
  hold(seat: number, on: boolean): void;
}

// 지금 보는 방향만 읽는다. 회전하거나 맵을 나간 뒤에 도착한 그림은 GPU에 올리지 않는다.
class Layer {
  private image?: Phaser.GameObjects.Image;
  private loading?: HTMLImageElement;
  private source?: HTMLImageElement;
  private key = '';
  private retry = 0;

  constructor(private host: FairHost, private name: string, private part: 'back' | 'move', private light: boolean) {}

  clear() {
    if (this.loading) this.loading.onload = this.loading.onerror = null;
    this.loading = this.source = undefined;
    if (this.image) {
      this.image.destroy();
      this.host.scene.textures.remove(this.key);
      this.image = undefined;
    }
    this.key = '';
  }

  paint(x: number, y: number, depth: number, n: number, size: Size, visible: boolean) {
    if (!visible || this.light && !this.host.night()) {
      if (this.image?.visible) this.image.setVisible(false);
      return;
    }
    const [w, h, anchor] = size;
    if (!this.image) {
      if (this.loading || this.retry > performance.now()) return;
      if (!this.source) {
        const file = this.name + '/' + this.part + '-' + ((4 - viewTurn()) % 4) + (this.light ? '-light' : '') + '.webp';
        this.key = 'fair/' + file;
        const raw = this.loading = new Image();
        raw.onload = () => { this.source = raw; this.loading = undefined; };
        raw.onerror = () => { this.loading = undefined; this.retry = performance.now() + 5000; };
        raw.src = BASE + file;
        return;
      }
      const scene = this.host.scene;
      const tex = scene.textures.addImage(this.key, this.source);
      if (!tex) return;
      this.source = undefined;
      const count = this.part === 'move' ? 16 : 1;
      for (let i = 0; i < count; i++) tex.add(i, 0, i % 4 * w, (i >> 2) * h, w, h);
      this.image = scene.add.image(0, 0, this.key, n).setOrigin(0.5, anchor / h);
      if (this.light) this.image.setBlendMode(Phaser.BlendModes.ADD);
    }
    const image = this.image;
    if (Number(image.frame.name) !== n) image.setFrame(n);
    image.setVisible(true).setPosition(Math.round(x), Math.round(y)).setDepth(this.light ? this.host.above : depth);
  }
}

/** 롤러코스터(확정한 그림): 방향마다 한 장인 선로 위로 방향 16장짜리 차가 간다. 탄 사람은 숨긴다. */
class Coaster implements FairRide {
  private static readonly PLATE: Size = [1112, 890, 612];
  private static readonly CAR: Size = [52, 41, 30];
  private readonly track: readonly Layer[];
  private readonly car: Layer;
  private path?: Point[];
  private center = { x: 0, y: 0 };
  private depth = 0;
  private lastSeen = 0;
  private active = false;

  constructor(private readonly host: FairHost, private readonly ms: number) {
    this.track = [new Layer(host, 'coaster', 'back', false), new Layer(host, 'coaster', 'back', true)];
    this.car = new Layer(host, 'coaster', 'move', false);
    void loadPath('coaster').then((path) => (this.path = path));
  }

  clear() {
    for (const layer of [...this.track, this.car]) layer.clear();
    this.active = false;
  }

  relayout() {
    this.clear();
    this.center = gridToWorld(19, 47);
    this.depth = depthOf(18.5, 46.5) + 1;
  }

  update(time: number) {
    const p = this.center;
    const visible = seen(this.host, p, Coaster.PLATE);
    if (!visible) {
      if (this.active && time - this.lastSeen > KEEP_MS) this.clear();
      return;
    }
    this.lastSeen = time;
    this.active = true;
    for (const layer of this.track) layer.paint(p.x, p.y, this.depth, 0, Coaster.PLATE, true);
    if (!this.path) return;
    const [x, h, z, a] = interpolate(this.path, (time % this.ms) / this.ms);
    const car = gridToWorld(x, z);
    car.y -= 19.6 * h;
    this.car.paint(car.x, car.y, Math.max(this.depth + 0.1, depthOf(x - 0.5, z - 0.5) + 2), (Math.round((a / TAU) * 16) + 16) % 16, Coaster.CAR, seen(this.host, car, Coaster.CAR));
  }

  seats() {
    return [0, 1, 2, 3, 4, 5, 6, 7];
  }

  hold() {
    /* 자리마다 다른 그림이 없다. */
  }

  spot(time: number): FairSpot {
    if (!this.path) return { ...this.center, depth: this.depth + 0.3, flip: false };
    const [x, h, z] = interpolate(this.path, (time % this.ms) / this.ms);
    const p = gridToWorld(x, z);
    return { x: p.x, y: p.y - 19.6 * h, depth: this.depth + 0.3, flip: false };
  }
}

function seen(host: FairHost, p: { x: number; y: number }, [w, h, anchor]: Size) {
  const v = host.scene.cameras.main.worldView;
  return p.x + w / 2 > v.left && p.x - w / 2 < v.right && p.y + h - anchor > v.top && p.y - anchor < v.bottom;
}

const loadPath = (name: string): Promise<Point[] | undefined> =>
  fetch(BASE + name + '/path.json')
    .then((response) => response.json())
    .catch(() => undefined);

/** 탈것 하나의 부품 묶음 한 장. 화면에 들어올 때 읽고, 나가면 그래픽 메모리에서 내린다. */
class Sheet {
  readonly key: string;
  ready = false;
  private loading?: HTMLImageElement;
  private retry = 0;

  constructor(private readonly host: FairHost, private readonly name: string) {
    this.key = 'fair/' + name;
  }

  load() {
    if (this.ready || this.loading || this.retry > performance.now()) return;
    const raw = (this.loading = new Image());
    raw.onload = () => {
      this.loading = undefined;
      const texture = this.host.scene.textures.addImage(this.key, raw);
      if (!texture) return;
      for (const [frame, [x, y, w, h]] of Object.entries(FAIR_SHEETS[this.name])) texture.add(frame, 0, x, y, w, h);
      this.ready = true;
    };
    raw.onerror = () => {
      this.loading = undefined;
      this.retry = performance.now() + 5000;
    };
    raw.src = BASE + this.name + '.webp';
  }

  clear() {
    if (this.loading) this.loading.onload = this.loading.onerror = null;
    this.loading = undefined;
    if (this.ready) this.host.scene.textures.remove(this.key);
    this.ready = false;
  }
}

interface Part {
  name: string;
  x: number;
  y: number;
  flip: boolean;
  cut: number;
  /** 깊이에 더하는 값. 불빛에서는 밝기 */
  extra: number;
}

/** 부품 사이의 깊이 차이. 한 탈것의 부품이 많아도 옆 칸 사람의 깊이(1칸 10)를 넘지 않는다. */
const STEP = 0.005;
/** 반 px까지 옮긴다. 두 배로 키운 화면에서 딱 한 점이다. */
const snap = (v: number) => Math.round(v * 2) / 2;

/** 그린 부품을 매번 제자리에 놓아 움직이는 탈것(fairRigs.ts가 자리를 셈한다) */
class Assembly implements FairRide, Pen {
  private readonly sheet: Sheet;
  private readonly frames: (typeof FAIR_SHEETS)[string];
  private readonly parts: Part[] = [];
  private readonly lights: Part[] = [];
  private used = 0;
  private lit = 0;
  private images: Phaser.GameObjects.Image[] = [];
  private glows: Phaser.GameObjects.Image[] = [];
  private readonly places = new Map<number, FairSpot>();
  private readonly held = new Map<number, number>();
  private center = { x: 0, y: 0 };
  private depth = 0;
  private posed = -1;
  private lastSeen = 0;

  constructor(private readonly host: FairHost, name: string, private readonly ms: number, private readonly rig: Rig, private readonly plan: Plan) {
    this.sheet = new Sheet(host, name);
    this.frames = FAIR_SHEETS[name];
  }

  clear() {
    for (const image of [...this.images, ...this.glows]) image.destroy();
    this.images = [];
    this.glows = [];
    this.sheet.clear();
  }

  relayout() {
    this.center = gridToWorld(this.plan.x, this.plan.z);
    this.depth = depthOf(this.plan.x - 0.5, this.plan.z - 0.5) + 1;
    this.posed = -1;
  }

  put(name: string, x: number, y: number, flip = false, cut = 0, shift = 0) {
    this.write(this.parts, this.used++, name, x, y, flip, cut, shift);
  }

  light(name: string, x: number, y: number, alpha = 1, flip = false) {
    this.write(this.lights, this.lit++, name, x, y, flip, 0, alpha);
  }

  private write(list: Part[], i: number, name: string, x: number, y: number, flip: boolean, cut: number, extra: number) {
    const part = (list[i] ??= { name, x, y, flip, cut, extra });
    part.name = name;
    part.x = snap(x);
    part.y = snap(y);
    part.flip = flip;
    part.cut = cut;
    part.extra = extra;
  }

  seat(n: number, x: number, y: number, back: boolean, flip: boolean, side?: readonly [number, number], shift = 0) {
    this.places.set(n, { x: snap(x), y: snap(y), flip, depth: this.depth + shift + (this.used - 0.5) * STEP, sit: { back, side } });
  }

  busy(n: number) {
    return (this.held.get(n) ?? 0) > 0;
  }

  hold(n: number, on: boolean) {
    this.held.set(n, Math.max(0, (this.held.get(n) ?? 0) + (on ? 1 : -1)));
    this.posed = -1;
  }

  private pose(time: number) {
    if (this.posed === time) return;
    this.posed = time;
    this.used = this.lit = 0;
    this.rig((time % this.ms) / this.ms, time, this);
  }

  update(time: number) {
    // 맵을 도는 기차는 자리를 셈해 봐야 화면에 드는지 안다.
    let visible = this.plan.roam ?? seen(this.host, this.center, this.plan.size);
    if (visible) {
      this.pose(time);
      if (this.plan.roam) visible = this.parts.some((p, i) => i < this.used && this.inView(p));
    }
    if (!visible) {
      if (this.images.length || this.sheet.ready) {
        if (time - this.lastSeen > KEEP_MS) this.clear();
        else if (this.images[0]?.visible) for (const image of [...this.images, ...this.glows]) image.setVisible(false);
      }
      return;
    }
    this.lastSeen = time;
    if (!this.sheet.ready) return this.sheet.load();
    this.paint(this.images, this.parts, this.used, false);
    this.paint(this.glows, this.lights, this.host.night() ? this.lit : 0, true);
  }

  private inView(p: Part) {
    const v = this.host.scene.cameras.main.worldView;
    return p.x > v.left - 48 && p.x < v.right + 48 && p.y > v.top - 8 && p.y < v.bottom + 72;
  }

  private paint(images: Phaser.GameObjects.Image[], parts: readonly Part[], count: number, light: boolean) {
    for (let i = 0; i < count; i++) {
      const p = parts[i];
      const frame = this.frames[p.name];
      let image = images[i];
      if (!image) {
        image = images[i] = this.host.scene.add.image(0, 0, this.sheet.key, p.name);
        if (light) image.setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above);
      } else if (image.frame.name !== p.name) image.setFrame(p.name, false, false);
      if (image.flipX !== p.flip) image.setFlipX(p.flip);
      image.setDisplayOrigin(p.flip ? frame[2] - frame[4] : frame[4], frame[5]);
      if (p.cut) image.setCrop(0, 0, frame[2], Math.max(1, Math.round(p.cut)));
      else if (image.isCropped) image.setCrop();
      image.setPosition(p.x, p.y);
      if (light) image.setAlpha(p.extra);
      else {
        const depth = this.depth + p.extra + i * STEP;
        if (image.depth !== depth) image.setDepth(depth);
      }
      if (!image.visible) image.setVisible(true);
    }
    for (let i = count; i < images.length; i++) if (images[i].visible) images[i].setVisible(false);
  }

  seats(time: number) {
    this.pose(time);
    return [...this.places.keys()];
  }

  spot(time: number, n: number) {
    this.pose(time);
    return this.places.get(n % Math.max(1, this.places.size)) ?? null;
  }
}

// OLD>> 부품으로 바꾸기 전의 탈것: 다 바꾸면 지운다.
// 네 방향 그림의 머리점은 바닥 모형의 중심이다. 가로, 세로, 중심 높이 순.
type Model = {
  x: number;
  z: number;
  plate: [number, number, number];
  move: [number, number, number];
  route?: boolean;
  lit?: boolean;
  front?: boolean;
};

const MODELS: Record<string, Model> = {
  bump: { x: 75, z: 85, plate: [376, 313, 219], move: [236, 107, 52] },
  carousel: { x: 29, z: 76, plate: [216, 248, 194], move: [138, 165, 150], lit: true },
  coaster: { x: 19, z: 47, plate: [1112, 890, 612], route: true, move: [52, 41, 30] },
  cups: { x: 84.5, z: 72.5, plate: [312, 246, 168], move: [184, 103, 68] },
  drop: { x: 76.5, z: 44.5, plate: [184, 438, 392], move: [96, 280, 270], lit: true },
  flume: { x: 26.5, z: 23, plate: [200, 245, 195], route: true, move: [38, 27, 23] },
  ship: { x: 87, z: 52.5, plate: [296, 296, 222], front: true, move: [194, 183, 178] },
  swan: { x: 75.5, z: 28, plate: [136, 158, 124], route: true, move: [52, 42, 35] },
  swing: { x: 72, z: 64, plate: [280, 326, 256], move: [166, 159, 148], lit: true },
  train: { x: 35, z: 93, plate: [184, 202, 156], route: true, move: [72, 81, 68], lit: true },
  wheel: { x: 75, z: 13, plate: [284, 384, 313], front: true, move: [178, 230, 217], lit: true },
};

function frame(name: string, t: number) {
  if (name === 'ship') return 8 + Math.round(8 * Math.sin(8 * TAU * t) * Math.sin(Math.PI * t) ** 0.58);
  if (name === 'cups' || name === 'swing') t -= Math.sin(TAU * t) / TAU;
  const turns = name === 'swing' ? 6 : name === 'carousel' ? 4 : name === 'cups' || name === 'bump' ? 3 : 1;
  return Math.floor(t * turns * 16) % 16;
}

class OldLayer {
  private image?: Phaser.GameObjects.Image;
  private loading?: HTMLImageElement;
  private source?: HTMLImageElement;
  private key = '';
  private retry = 0;

  constructor(private host: FairHost, private name: string, private part: 'back' | 'move' | 'front', private light: boolean) {}

  clear() {
    if (this.loading) this.loading.onload = this.loading.onerror = null;
    this.loading = this.source = undefined;
    if (this.image) {
      this.image.destroy();
      this.host.scene.textures.remove(this.key);
      this.image = undefined;
    }
    this.key = '';
  }

  paint(x: number, y: number, depth: number, n: number, size: Model['plate'], visible: boolean) {
    if (!visible || this.light && !this.host.night()) {
      if (this.image?.visible) this.image.setVisible(false);
      return;
    }
    const [w, h, anchor] = size;
    if (!this.image) {
      if (this.loading || this.retry > performance.now()) return;
      if (!this.source) {
        const file = this.name + '/' + this.part + '-' + ((4 - viewTurn()) % 4) + (this.light ? '-light' : '') + '.webp';
        this.key = 'fair/' + file;
        const raw = this.loading = new Image();
        raw.onload = () => { this.source = raw; this.loading = undefined; };
        raw.onerror = () => { this.loading = undefined; this.retry = performance.now() + 5000; };
        raw.src = BASE + file;
        return;
      }
      const scene = this.host.scene;
      const tex = scene.textures.addImage(this.key, this.source);
      if (!tex) return;
      this.source = undefined;
      const count = this.part === 'move' ? this.name === 'ship' ? 17 : 16 : 1;
      for (let i = 0; i < count; i++) tex.add(i, 0, i % 4 * w, (i >> 2) * h, w, h);
      this.image = scene.add.image(0, 0, this.key, n).setOrigin(0.5, anchor / h);
      if (this.light) this.image.setBlendMode(Phaser.BlendModes.ADD);
    }
    const image = this.image;
    if (Number(image.frame.name) !== n) image.setFrame(n);
    image.setVisible(true).setPosition(Math.round(x), Math.round(y)).setDepth(this.light ? this.host.above : depth);
  }
}

class Attraction implements FairRide {
  private layers: OldLayer[] = [];
  private path?: Point[];
  private name: string;
  private model: Model;
  private center = { x: 0, y: 0 };
  private depth = 0;
  private lastSeen = 0;
  private active = false;

  constructor(private host: FairHost, readonly ride: HillRide) {
    this.name = ride.id.slice(5);
    this.model = MODELS[this.name];
    const add = (part: 'back' | 'move' | 'front') => {
      this.layers.push(new OldLayer(host, this.name, part, false), new OldLayer(host, this.name, part, true));
    };
    if (this.name !== 'train') add('back');
    add('move');
    if (this.model.front) add('front');
    if (this.model.route) {
      void fetch(BASE + this.name + '/path.json').then(response => response.json()).then(data => {
        this.path = data;
      }).catch(() => { /* 경로를 못 읽으면 승강장만 남긴다. */ });
    }
  }

  clear() {
    for (const layer of this.layers) layer.clear();
    this.active = false;
  }

  relayout() {
    this.clear();
    const { x, z } = this.model;
    this.center = gridToWorld(x, z);
    this.depth = depthOf(x - 0.5, z - 0.5) + 1;
  }

  private sees(p: { x: number; y: number }, [w, h, anchor]: Model['plate']) {
    const v = this.host.scene.cameras.main.worldView;
    return p.x + w / 2 > v.left && p.x - w / 2 < v.right && p.y + h - anchor > v.top && p.y - anchor < v.bottom;
  }

  private vehicle(t: number) {
    const [x, h, z, a] = interpolate(this.path!, t);
    const p = gridToWorld(x, z);
    return { x: p.x, y: p.y - 19.6 * h, n: (Math.round(a / TAU * 16) + 16) % 16, depth: depthOf(x - 0.5, z - 0.5) + 2 };
  }

  update(time: number) {
    const m = this.model;
    const t = time % this.ride.ms / this.ride.ms;
    const p = this.center;
    const visible = this.name !== 'train' && this.sees(p, m.plate);
    // 기차와 오리배는 승강장이 보이지 않을 때에도 화면에 들어올 수 있다.
    const car = this.path && (visible || this.name === 'train' || this.name === 'swan') ? this.vehicle(t) : null;
    const moving = car ? this.sees(car, m.move) : visible && !m.route;
    if (!visible && !moving && !this.active) return;
    if (visible || moving) {
      this.lastSeen = time;
      this.active = true;
    } else if (time - this.lastSeen > 3500) {
      this.clear();
      return;
    }
    const at = this.name === 'train' ? 0 : 2;
    const n = car?.n ?? frame(this.name, t);
    for (let i = 0; i < 2; i++) {
      // 관람차의 전구는 돌아가는 테에만 있다.
      const fixed = i === 0 || this.name !== 'wheel';
      if (at && fixed) this.layers[i].paint(p.x, p.y, this.depth, 0, m.plate, visible);
      if (i === 0 || m.lit) this.layers[at + i].paint(car?.x ?? p.x, car?.y ?? p.y,
        car ? Math.max(this.depth + 0.1, car.depth) : this.depth + 0.1, n, m.move, moving);
      if (m.front && fixed) this.layers[4 + i].paint(p.x, p.y, this.depth + 0.2, 0, m.plate, visible);
    }
  }

  seats() {
    return Array.from({ length: this.name === 'wheel' ? 12 : 8 }, (_, i) => i);
  }

  hold() {
    /* 자리마다 다른 그림이 없다. */
  }

  // 맵에서는 모형에 좌석이 이미 그려져 있다. 투명한 탑승점에 카메라와 이름표를 붙인다.
  spot(time: number, seat: number): FairSpot {
    const t = time % this.ride.ms / this.ride.ms;
    const { x, z } = this.model;
    const point = this.path ? this.vehicle(t) : this.center;
    const spot = { x: point.x, y: point.y, depth: this.depth + 0.3, flip: false };
    if (this.name === 'wheel') {
      const a = (t + seat / 12) * TAU;
      const cabin = gridToWorld(x + Math.cos(a) * 4.5, z);
      spot.x = cabin.x;
      spot.y = cabin.y - 102 - 88 * Math.sin(a);
    } else if (this.name === 'ship') {
      const a = (frame(this.name, t) - 8) * 0.15;
      const boat = gridToWorld(x + Math.sin(a) * 6, z);
      spot.x = boat.x;
      spot.y = boat.y - 20 - 118 * (1 - Math.cos(a));
    } else if (this.name === 'drop') {
      spot.y -= 20 + 213 * Math.sin(Math.PI * t);
    } else if (!this.model.route) {
      const a = (frame(this.name, t) / 16 + seat / 8) * TAU;
      const radius = this.name === 'carousel' ? 2 : 3;
      const seatAt = gridToWorld(x + Math.cos(a) * radius, z + Math.sin(a) * radius);
      spot.x = seatAt.x;
      spot.y = seatAt.y - (this.name === 'swing' ? 52 : 15);
    }
    return spot;
  }
}

// <<OLD

/** 중심 칸과 화면에서 차지하는 크기. roam: 중심이 화면 밖이어도 부품이 들어올 수 있다. */
interface Plan {
  x: number;
  z: number;
  size: Size;
  roam?: true;
}

const PLANS: Record<string, Plan & { rig: (x: number, z: number) => Rig }> = {
  cups: { x: 84.5, z: 72.5, size: [230, 190, 110], rig: cupsRig },
  swing: { x: 72, z: 64, size: [280, 260, 195], rig: swingRig },
};

export class FairRides {
  private park: FairPark | null = null;
  private rides = new Map<string, FairRide>();
  private now = 0;
  private tick = -1;
  private cabin = -1;
  /** 내가 탄 것 */
  private mine: FairRide | null = null;

  constructor(private readonly host: FairHost) {}

  enter(rides: readonly HillRide[]) {
    this.leave();
    this.park = new FairPark(this.host);
    for (const r of rides) {
      const name = r.id.slice(5);
      const plan = PLANS[name];
      if (plan) this.rides.set(r.id, new Assembly(this.host, name, r.ms, plan.rig(plan.x, plan.z), plan));
      else if (name === 'coaster') this.rides.set(r.id, new Coaster(this.host, r.ms));
      else this.rides.set(r.id, new Attraction(this.host, r)); // OLD
    }
    this.relayout();
  }

  leave() {
    this.park?.destroy();
    this.park = null;
    for (const ride of this.rides.values()) ride.clear();
    this.rides.clear();
    this.mine = null;
    this.cabin = this.tick = -1;
  }

  relayout() {
    this.park?.relayout();
    for (const ride of this.rides.values()) ride.relayout();
    this.tick = -1;
  }

  phase() {
    this.tick = -1;
  }

  update(time: number) {
    if (!this.park) return;
    this.now = time;
    const tick = Math.floor(time / TICK_MS);
    if (this.tick === tick) return void this.mine?.update(time);
    this.park.update(time, this.tick < 0);
    this.tick = tick;
    for (const ride of this.rides.values()) ride.update(time);
    if (this.cabin >= 0 && Math.sin((time / 120000 + this.cabin / 12) * TAU) > 0.995) {
      this.cabin = -1;
      this.host.top();
    }
  }

  pick(id: string, stand: readonly [number, number], taken: readonly number[]) {
    const ride = this.rides.get(id);
    if (!ride) return 0;
    const to = gridToWorld(stand[0] + 0.5, stand[1] + 0.5);
    let best = 0;
    let distance = Infinity;
    for (const i of ride.seats(this.now)) {
      if (taken.includes(i)) continue;
      const p = ride.spot(this.now, i);
      if (!p) continue;
      const d = Math.hypot(p.x - to.x, p.y - to.y);
      if (d < distance) { best = i; distance = d; }
    }
    return best;
  }

  spot(ride: string, n: number) {
    return this.rides.get(ride)?.spot(this.now, n) ?? null;
  }

  hold(ride: string, n: number, on: boolean, mine = false) {
    this.rides.get(ride)?.hold(n, on);
    if (!mine) return;
    this.mine = on ? (this.rides.get(ride) ?? null) : null;
    if (ride === 'fair-wheel') this.cabin = on ? n : -1;
  }
}
