import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import { FairPark } from './fairPark';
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
}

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

const BASE = import.meta.env.BASE_URL + 'fair/';
const TAU = 2 * Math.PI;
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

function frame(name: string, t: number) {
  if (name === 'ship') return 8 + Math.round(8 * Math.sin(8 * TAU * t) * Math.sin(Math.PI * t) ** 0.58);
  if (name === 'cups' || name === 'swing') t -= Math.sin(TAU * t) / TAU;
  const turns = name === 'swing' ? 6 : name === 'carousel' ? 4 : name === 'cups' || name === 'bump' ? 3 : 1;
  return Math.floor(t * turns * 16) % 16;
}

// 지금 보는 방향만 읽는다. 회전하거나 맵을 나간 뒤에 도착한 그림은 GPU에 올리지 않는다.
class Layer {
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

class Attraction {
  private layers: Layer[] = [];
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
      this.layers.push(new Layer(host, this.name, part, false), new Layer(host, this.name, part, true));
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

export class FairRides {
  private park: FairPark | null = null;
  private rides = new Map<string, Attraction>();
  private now = 0;
  private tick = -1;
  private cabin = -1;

  constructor(private readonly host: FairHost) {}

  enter(rides: readonly HillRide[]) {
    this.leave();
    this.park = new FairPark(this.host);
    for (const r of rides) this.rides.set(r.id, new Attraction(this.host, r));
    this.relayout();
  }

  leave() {
    this.park?.destroy();
    this.park = null;
    for (const ride of this.rides.values()) ride.clear();
    this.rides.clear();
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
    const tick = Math.floor(time / 40);
    if (this.tick === tick) return;
    this.park.update(time, this.tick < 0);
    this.tick = tick;
    for (const ride of this.rides.values()) ride.update(time);
    if (this.cabin >= 0 && Math.sin((time / 120000 + this.cabin / 12) * TAU) > 0.995) {
      this.cabin = -1;
      this.host.top();
    }
  }

  pick(ride: string, stand: readonly [number, number], taken: readonly number[]) {
    const model = this.rides.get(ride);
    if (!model) return 0;
    const to = gridToWorld(stand[0] + 0.5, stand[1] + 0.5);
    let best = 0;
    let distance = Infinity;
    for (let i = 0; i < (ride === 'fair-wheel' ? 12 : 8); i++) {
      if (taken.includes(i)) continue;
      const p = model.spot(this.now, i);
      const d = Math.hypot(p.x - to.x, p.y - to.y);
      if (d < distance) { best = i; distance = d; }
    }
    return best;
  }

  spot(ride: string, n: number) {
    return this.rides.get(ride)?.spot(this.now, n) ?? null;
  }

  hold(ride: string, n: number, on: boolean, mine = false) {
    if (mine && ride === 'fair-wheel') this.cabin = on ? n : -1;
  }
}
