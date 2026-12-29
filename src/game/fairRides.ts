import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import { FairPark } from './fairPark';
import { FAIR_SHEETS } from './fairSheets';
import {
  along, bumpRig, carouselRig, cupsRig, dropRig, flumeRig, shipRig, swanRig, swingRig, trainRig, wheelRig,
  type Pen, type Point, type Rig,
} from './fairRigs';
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
    const [x, h, z, a] = along(this.path, (time % this.ms) / this.ms);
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
    const [x, h, z] = along(this.path, (time % this.ms) / this.ms);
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

  /** 그림 하나의 세로 조각. 처음 쓸 때 자리만 더한다(그림을 새로 올리지 않는다). */
  strip(name: string, from: number, wide: number) {
    const key = name + '|' + from;
    const texture = this.host.scene.textures.get(this.key);
    if (!texture.has(key)) {
      const [x, y, , h] = FAIR_SHEETS[this.name][name];
      texture.add(key, 0, x + from, y, wide, h);
    }
    return key;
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
  cut: number | readonly [number, number];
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
  private rig?: Rig;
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

  constructor(private readonly host: FairHost, name: string, private readonly ms: number, private readonly plan: Plan) {
    this.sheet = new Sheet(host, name);
    this.frames = FAIR_SHEETS[name];
    if (!plan.roam) this.rig = plan.rig(plan.x, plan.z, []);
    else
      void loadPath(name).then((path) => {
        if (path) this.rig = plan.rig(plan.x, plan.z, path);
        this.posed = -1;
      });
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

  put(name: string, x: number, y: number, flip = false, cut: Part['cut'] = 0, shift = 0) {
    this.write(this.parts, this.used++, name, x, y, flip, cut, shift);
  }

  light(name: string, x: number, y: number, alpha = 1, flip = false) {
    this.write(this.lights, this.lit++, name, x, y, flip, 0, alpha);
  }

  private write(list: Part[], i: number, name: string, x: number, y: number, flip: boolean, cut: Part['cut'], extra: number) {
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
    this.rig?.((time % this.ms) / this.ms, time, this);
  }

  update(time: number) {
    // 맵을 도는 기차는 자리를 셈해 봐야 화면에 드는지 안다.
    let visible = this.plan.roam ?? seen(this.host, this.center, this.plan.size);
    if (visible) {
      this.pose(time);
      if (this.plan.roam) visible = this.parts.some((p, i) => i < this.used && this.inView(p));
    }
    if (!visible) {
      this.posed = -1;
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
      let name = p.name;
      let from = 0;
      let wide: number = frame[2];
      if (typeof p.cut === 'object') {
        from = Math.max(0, Math.round(frame[4] + p.cut[0]));
        wide = Math.min(frame[2], Math.round(frame[4] + p.cut[1])) - from;
        if (wide > 0) name = this.sheet.strip(p.name, from, wide);
      }
      if (!image) {
        image = images[i] = this.host.scene.add.image(0, 0, this.sheet.key, name);
        if (light) image.setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above);
      } else if (image.frame.name !== name) image.setFrame(name, false, false);
      if (image.flipX !== p.flip) image.setFlipX(p.flip);
      const pivot = frame[4] - from;
      image.setDisplayOrigin(p.flip ? wide - pivot : pivot, frame[5]);
      if (typeof p.cut === 'number' && p.cut) image.setCrop(0, 0, frame[2], Math.max(1, Math.round(p.cut)));
      else if (image.isCropped) image.setCrop();
      image.setPosition(p.x, p.y);
      if (light) image.setAlpha(p.extra);
      else {
        const depth = this.depth + p.extra + i * STEP;
        if (image.depth !== depth) image.setDepth(depth);
      }
      if (image.visible !== wide > 0) image.setVisible(wide > 0);
    }
    for (let i = count; i < images.length; i++) if (images[i].visible) images[i].setVisible(false);
  }

  // 자리는 마지막으로 그린 모습의 것을 준다. 그림과 사람이 어긋나면 사람이 뒤로 숨는다.
  seats(time: number) {
    if (this.posed < 0) this.pose(time);
    return [...this.places.keys()];
  }

  spot(time: number, n: number) {
    if (this.posed < 0) this.pose(time);
    return this.places.get(n % Math.max(1, this.places.size)) ?? null;
  }
}

/** 중심 칸과 화면에서 차지하는 크기. roam: 중심이 화면 밖이어도 부품이 들어올 수 있다. */
interface Plan {
  x: number;
  z: number;
  size: Size;
  /** 길(path.json)을 따라 맵을 돈다. 길이 온 뒤에 움직인다. */
  roam?: true;
  rig: (x: number, z: number, path: readonly Point[]) => Rig;
}

const PLANS: Record<string, Plan> = {
  bump: { x: 75, z: 85, size: [400, 300, 200], rig: bumpRig },
  carousel: { x: 29, z: 76, size: [180, 210, 175], rig: carouselRig },
  cups: { x: 84.5, z: 72.5, size: [230, 190, 110], rig: cupsRig },
  drop: { x: 76.5, z: 44.5, size: [130, 410, 375], rig: dropRig },
  flume: { x: 26.5, z: 23, size: [210, 210, 155], rig: flumeRig },
  ship: { x: 87, z: 52.5, size: [370, 370, 310], rig: shipRig },
  swan: { x: 75.5, z: 28, size: [430, 340, 210], rig: swanRig },
  swing: { x: 72, z: 64, size: [280, 260, 195], rig: swingRig },
  train: { x: 35, z: 93, size: [0, 0, 0], roam: true, rig: trainRig },
  wheel: { x: 75, z: 13, size: [250, 350, 300], rig: wheelRig },
};

export class FairRides {
  private on = false;
  private park: FairPark | null = null;
  private rides = new Map<string, FairRide>();
  private now = 0;
  private tick = -1;
  private cabin = -1;
  /** 내가 탄 것 */
  private mine: FairRide | null = null;

  constructor(private readonly host: FairHost) {}

  /** crowd: 놀이공원 둘레의 것(풍선, 행렬)도 세운다. 다른 곳(백화점 옥상)에서는 탈것만 세우고 가운데를 그 자리에 맞춘다. */
  enter(rides: readonly HillRide[], crowd = true) {
    this.leave();
    this.on = true;
    if (crowd) this.park = new FairPark(this.host);
    for (const r of rides) {
      const name = r.id.slice(5);
      const plan = PLANS[name] && (crowd ? PLANS[name] : { ...PLANS[name], x: r.x + r.w / 2, z: r.y + r.d / 2 });
      if (plan) this.rides.set(r.id, new Assembly(this.host, name, r.ms, plan));
      else if (name === 'coaster') this.rides.set(r.id, new Coaster(this.host, r.ms));
    }
    this.relayout();
  }

  leave() {
    this.on = false;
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
    if (!this.on) return;
    this.now = time;
    const tick = Math.floor(time / TICK_MS);
    if (this.tick === tick) return void this.mine?.update(time);
    this.park?.update(time, this.tick < 0);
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
