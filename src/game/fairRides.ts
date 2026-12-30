import Phaser from 'phaser';
import { BLOCK_HEIGHT } from '../config';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, setView, viewTurn } from '../iso';
import { FairPark } from './fairPark';
import { FAIR_LOTS, type FairLot } from './fairLots';
import { FAIR_SHEETS } from './fairSheets';
import {
  bumpRig, carouselRig, coasterRig, cupsRig, dropRig, flumeRig, shipRig, swanRig, swingRig, trainRig, wheelRig,
  type Cut, type Pen, type Point, type Rig, type Train,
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
  /** 방향 r로 돌기 전에 기다리던 그림을 다 받았다. */
  warmed(r: number): void;
}

export interface FairSpot {
  x: number;
  y: number;
  depth: number;
  flip: boolean;
  /** 앉은 모습이 보이는 자리. side: 둘이 탈 때 가운데에서 벌리는 px. hidden: 지금은 보이지 않는다(굴 안, 뒤집힌 칸) */
  sit?: { back: boolean; side?: readonly [number, number]; hidden?: boolean };
}

const BASE = import.meta.env.BASE_URL + 'fair/';
const TAU = 2 * Math.PI;
/** 자리를 옮기는 간격(ms). 내가 탄 것은 매 프레임 옮긴다. 기구마다 때를 어긋나게 해 한 프레임에 몰리지 않는다. */
const TICK_MS = 40;
/** 화면을 가장 작게 줄였을 때(기구도 작게 보인다)와 화면이 느릴 때의 간격(ms) */
const FAR_MS = 80;
const SLOW_MS = 120;
/** 그림의 앞뒤 차례를 다시 매기는 간격(ms). 깊이를 바꿀 때마다 맵의 그림 전부를 다시 줄 세우므로 모아서 한다(2026-12-30). */
const SORT_MS = 200;
/** 한 장씩 올린다: 큰 그림 여럿을 한 프레임에 그래픽 메모리에 올리면 멈칫한다(ms) */
const UPLOAD_MS = 60;
/** 화면 밖으로 나간 뒤 그림을 치우기까지(ms) */
const KEEP_MS = 3500;
/** 화면 밖 이만큼(px)까지 다가온 것은 그림을 미리 받는다. 화면에 들어온 뒤에 받으면 잠깐 비어 보인다. */
const NEAR = 240;

/** 폭, 높이, 놓는 점의 높이 */
type Size = readonly [number, number, number];

interface FairRide {
  /** 방향 r로 돈 뒤의 화면(view)에 들어온다면 그 방향의 그림을 다 받았는지. 보기 회전을 r로 바꿔 두고 부른다. */
  warm(r: number, view: View): boolean;
  relayout(): void;
  clear(): void;
  update(time: number): void;
  spot(time: number, seat: number): FairSpot | null;
  seats(time: number): readonly number[];
  /** 가까운 자리 대신 번호 차례로 태운다(앞 칸부터). */
  readonly inOrder?: boolean;
  hold(seat: number, on: boolean): void;
}

type View = Pick<Phaser.Geom.Rectangle, 'left' | 'right' | 'top' | 'bottom'>;

function seen(v: View, p: { x: number; y: number }, [w, h, anchor]: Size, out = 0) {
  return p.x + w / 2 > v.left - out && p.x - w / 2 < v.right + out && p.y + h - anchor > v.top - out && p.y - anchor < v.bottom + out;
}

const loadJson = <T>(file: string): Promise<T | undefined> =>
  fetch(BASE + file)
    .then((response) => response.json())
    .catch(() => undefined);

/** 탈것 하나의 부품 묶음 한 장. 화면에 들어올 때 읽고, 나가면 그래픽 메모리에서 내린다. */
class Sheet {
  readonly key: string;
  ready = false;
  private loading?: HTMLImageElement;
  private retry = 0;
  private timer = 0;
  private static free = 0;

  constructor(private readonly host: FairHost, readonly name: string, private readonly done?: () => void) {
    this.key = 'fair/' + name;
  }

  /** 받지 못해 잠시 뒤에 다시 받을 것 */
  get failed() {
    return this.retry > performance.now();
  }

  load() {
    if (this.ready || this.loading || this.retry > performance.now()) return;
    const raw = (this.loading = new Image());
    raw.onload = () => {
      const now = performance.now(), at = Math.max(now, Sheet.free);
      Sheet.free = at + UPLOAD_MS;
      this.timer = window.setTimeout(add, at - now);
    };
    const add = () => {
      this.loading = undefined;
      const texture = this.host.scene.textures.addImage(this.key, raw);
      if (!texture) return;
      for (const [frame, [x, y, w, h]] of Object.entries(FAIR_SHEETS[this.name])) texture.add(frame, 0, x, y, w, h);
      this.ready = true;
      this.done?.();
    };
    raw.onerror = () => {
      this.loading = undefined;
      this.retry = performance.now() + 5000;
      this.done?.();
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
    window.clearTimeout(this.timer);
    this.loading = undefined;
    if (this.ready) this.host.scene.textures.remove(this.key);
    this.ready = false;
  }
}

interface Found {
  sheet: Sheet;
  frame: (typeof FAIR_SHEETS)[string][string];
}

interface Part {
  name: string;
  x: number;
  y: number;
  flip: boolean;
  cut: Cut;
  /** 깊이에 더하는 값. 불빛에서는 밝기 */
  extra: number;
}

/** 화면 밖 이만큼(px)까지는 놓아 둔다(다음 때까지 화면이 움직이는 만큼) */
const EDGE = 40;
const sameCut = (a: Cut, b: Cut) => a === b || (typeof a === 'object' && typeof b === 'object' && ('below' in a ? 'below' in b && a.below === b.below : !('below' in b) && a[0] === b[0] && a[1] === b[1]));

/** 부품 사이의 깊이 차이. 한 탈것의 부품이 많아도 옆 칸 사람의 깊이(1칸 10)를 넘지 않는다. */
const STEP = 0.005;
/** 반 px까지 옮긴다. 두 배로 키운 화면에서 딱 한 점이다. */
const snap = (v: number) => Math.round(v * 2) / 2;

/** 그린 부품을 매번 제자리에 놓아 움직이는 탈것(fairRigs.ts가 자리를 셈한다) */
class Assembly implements FairRide, Pen {
  /** 늘 쓰는 묶음, 지금 보는 방향의 묶음, 그 방향의 밤 불빛 묶음 */
  private sheets: Sheet[] = [];
  /** 돌기 전에 미리 받는 다음 방향의 묶음 */
  private ahead: Sheet[] = [];
  private rig?: Rig;
  private readonly found = new Map<string, Found | null>();
  private readonly parts: Part[] = [];
  private readonly lights: Part[] = [];
  private used = 0;
  private lit = 0;
  private images: Phaser.GameObjects.Image[] = [];
  private glows: Phaser.GameObjects.Image[] = [];
  /** 그림마다 마지막으로 놓은 모습. 그대로면 건드리지 않는다. */
  private readonly laid = new WeakMap<Phaser.GameObjects.Image, Part>();
  private sorted = 0;
  private readonly places = new Map<number, FairSpot>();
  private readonly held = new Map<number, number>();
  private center = { x: 0, y: 0 };
  private depth = 0;
  private readonly rise: number;
  private posed = -1;
  private lastSeen = 0;
  readonly inOrder: boolean;

  constructor(private readonly host: FairHost, private readonly name: string, private readonly ms: number, private readonly plan: Plan) {
    this.rise = plan.level * BLOCK_HEIGHT;
    this.inOrder = !!plan.turned;
    this.sheets = [new Sheet(host, name)];
    if (!plan.roam && !plan.turned) this.rig = plan.rig(plan.x, plan.z, []);
    else
      void Promise.all([loadJson<Point[]>(name + '/path.json'), plan.turned && loadJson<Train>(name + '/train.json')]).then(([path, train]) => {
        if (path && (train || !plan.turned)) this.rig = plan.rig(plan.x, plan.z, path, train || undefined);
        this.posed = -1;
      });
  }

  private find(name: string) {
    let at = this.found.get(name);
    if (at === undefined) {
      const sheet = this.sheets.find((s) => FAIR_SHEETS[s.name][name]);
      at = sheet ? { sheet, frame: FAIR_SHEETS[sheet.name][name] } : null;
      this.found.set(name, at);
    }
    return at;
  }

  has(name: string) {
    return !!this.find(name);
  }

  clear() {
    this.shelve();
    for (const sheet of this.ahead) sheet.clear();
    this.ahead = [];
  }

  /** 화면 밖에 오래 있던 것의 그림을 내린다. 돌기 전에 받는 묶음(ahead)은 둔다: 받다가 버리면 그것을 기다리는 돌기가 끝나지 않는다. */
  private shelve() {
    for (const image of [...this.images, ...this.glows]) image.destroy();
    this.images = [];
    this.glows = [];
    for (const sheet of this.sheets) sheet.clear();
  }

  /** 그 방향의 낮 묶음과 밤 불빛 묶음 */
  private turned(r: number) {
    const d = (4 - r) % 4;
    if (this.ahead[0]?.name !== this.name + d) {
      for (const sheet of this.ahead) sheet.clear();
      const done = () => this.host.warmed(r);
      this.ahead = [new Sheet(this.host, this.name + d, done), new Sheet(this.host, this.name + 'Night' + d, done)];
    }
    return this.ahead;
  }

  warm(r: number, view: View) {
    if (!this.plan.turned || !seen(view, gridToWorld(this.plan.x, this.plan.z), this.plan.size)) return true;
    let ready = true;
    this.turned(r).forEach((sheet, i) => {
      if (sheet.ready || (i && !this.host.night())) return;
      sheet.load();
      if (!sheet.failed) ready = false;
    });
    return ready;
  }

  relayout() {
    if (this.plan.turned) {
      // 방향마다 다른 그림은 지금 보는 방향의 것만 둔다.
      const d = (4 - viewTurn()) % 4;
      if (this.sheets[1]?.name !== this.name + d) {
        for (const image of [...this.images, ...this.glows]) image.destroy();
        this.images = [];
        this.glows = [];
        for (const sheet of this.sheets.splice(1)) sheet.clear();
        this.sheets.push(...this.turned(viewTurn()));
        this.ahead = [];
        this.found.clear();
      }
    }
    this.center = gridToWorld(this.plan.x, this.plan.z);
    this.center.y -= this.rise;
    this.sorted = -1;
    this.depth = depthOf(this.plan.x - 0.5, this.plan.z - 0.5) + 1;
    this.posed = -1;
  }

  put(name: string, x: number, y: number, flip = false, cut: Cut = 0, shift = 0) {
    this.write(this.parts, this.used++, name, x, y, flip, cut, shift);
  }

  light(name: string, x: number, y: number, alpha = 1, flip = false) {
    this.write(this.lights, this.lit++, name, x, y, flip, 0, alpha);
  }

  private write(list: Part[], i: number, name: string, x: number, y: number, flip: boolean, cut: Cut, extra: number) {
    const part = (list[i] ??= { name, x, y, flip, cut, extra });
    part.name = name;
    part.x = snap(x);
    part.y = snap(y) - this.rise;
    part.flip = flip;
    part.cut = cut;
    part.extra = extra;
  }

  seat(n: number, x: number, y: number, back: boolean, flip: boolean, side?: readonly [number, number], shift = 0, hidden = false) {
    this.places.set(n, { x: snap(x), y: snap(y) - this.rise, flip, depth: this.depth + shift + (this.used - 0.5) * STEP, sit: { back, side, hidden } });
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
    const view = this.host.scene.cameras.main.worldView;
    let visible = this.plan.roam ?? seen(view, this.center, this.plan.size);
    if (visible) {
      this.pose(time);
      if (this.plan.roam) visible = this.parts.some((p, i) => i < this.used && this.inView(p));
    }
    const night = this.host.night();
    if (!visible) {
      this.posed = -1;
      if (!this.plan.roam && seen(view, this.center, this.plan.size, NEAR)) {
        this.lastSeen = time;
        this.load(night);
      }
      if (this.images.length || this.sheets[0].ready) {
        if (time - this.lastSeen > KEEP_MS) this.shelve();
        else if (this.images[0]?.visible) for (const image of [...this.images, ...this.glows]) image.setVisible(false);
      }
      return;
    }
    this.lastSeen = time;
    if (!this.load(night)) return;
    // 앞뒤 차례는 모든 기구가 같은 때에 바꾼다: 때마다 맵의 그림을 한 번만 줄 세운다.
    const turn = Math.floor(time / SORT_MS), sort = turn !== this.sorted;
    this.sorted = turn;
    this.paint(this.images, this.parts, this.used, false, sort, view);
    this.paint(this.glows, this.lights, night ? this.lit : 0, true, sort, view);
  }

  /** 쓸 묶음을 받는다. 그릴 수 있으면 true(밤 불빛은 늦게 와도 된다) */
  private load(night: boolean) {
    let ready = true;
    this.sheets.forEach((sheet, i) => {
      if (i === 2 && !night) return;
      if (!sheet.ready) sheet.load();
      if (i < 2 && !sheet.ready) ready = false;
    });
    return ready;
  }

  private inView(p: Part) {
    const v = this.host.scene.cameras.main.worldView;
    return p.x > v.left - 48 && p.x < v.right + 48 && p.y > v.top - 8 && p.y < v.bottom + 72;
  }

  private blank(light: boolean) {
    const image = this.host.scene.add.image(0, 0, this.sheets[0].key);
    return light ? image.setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above) : image;
  }

  private paint(images: Phaser.GameObjects.Image[], parts: readonly Part[], count: number, light: boolean, sort: boolean, v: View) {
    for (let i = 0; i < count; i++) {
      const p = parts[i];
      const found = this.find(p.name);
      let image = images[i];
      if (!found?.sheet.ready) {
        // 밤 불빛이 아직 오지 않았다. 자리만 비워 둔다.
        image ??= images[i] = this.blank(light);
        if (image.visible) image.setVisible(false);
        continue;
      }
      const { sheet, frame } = found;
      // 화면 밖에 있는 부품은 놓지도 그리지도 않는다.
      const reach = Math.max(frame[4], frame[2] - frame[4]) + EDGE;
      if (p.x + reach < v.left || p.x - reach > v.right || p.y + frame[3] - frame[5] + EDGE < v.top || p.y - frame[5] - EDGE > v.bottom) {
        // 빈자리를 남기지 않게 그림은 만들어 두고 숨긴다.
        image ??= images[i] = this.blank(light);
        if (image.visible) image.setVisible(false);
        continue;
      }
      const old = image && this.laid.get(image);
      const depth = this.depth + p.extra + i * STEP;
      if (old && image.visible && old.name === p.name && old.x === p.x && old.y === p.y && old.flip === p.flip && sameCut(old.cut, p.cut)
        && (light ? old.extra === p.extra : !sort || image.depth === depth)) continue;
      let name = p.name;
      let from = 0;
      let wide: number = frame[2];
      if (Array.isArray(p.cut)) {
        from = Math.max(0, Math.round(frame[4] + p.cut[0]));
        wide = Math.min(frame[2], Math.round(frame[4] + p.cut[1])) - from;
        if (wide > 0) name = sheet.strip(p.name, from, wide);
      }
      image ??= images[i] = this.blank(light);
      if (image.texture.key !== sheet.key) image.setTexture(sheet.key, name);
      else if (image.frame.name !== name) image.setFrame(name, false, false);
      if (image.flipX !== p.flip) image.setFlipX(p.flip);
      const pivot = frame[4] - from;
      image.setDisplayOrigin(p.flip ? wide - pivot : pivot, frame[5]);
      if (typeof p.cut === 'number' && p.cut) image.setCrop(0, 0, frame[2], Math.max(1, Math.round(p.cut)));
      else if (typeof p.cut === 'object' && 'below' in p.cut) {
        const top = Phaser.Math.Clamp(Math.round(frame[5] + p.cut.below), 0, frame[3] - 1);
        image.setCrop(0, top, frame[2], frame[3] - top);
      }
      else if (image.isCropped) image.setCrop();
      image.setPosition(p.x, p.y);
      if (light) image.setAlpha(p.extra);
      else if ((sort || !image.visible) && image.depth !== depth) image.setDepth(depth);
      if (image.visible !== wide > 0) image.setVisible(wide > 0);
      if (old) Object.assign(old, p);
      else this.laid.set(image, { ...p });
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
  /** 선 땅의 단 */
  level: number;
  size: Size;
  /** 길(path.json)을 따라 맵을 돈다. 길이 온 뒤에 움직인다. */
  roam?: true;
  /** 방향마다 그림이 다르다(롤러코스터의 선로). 길과 열차의 자세가 온 뒤에 움직인다. */
  turned?: true;
  rig: (x: number, z: number, path: readonly Point[], train?: Train) => Rig;
}

const lot = (id: FairLot) => ({ x: FAIR_LOTS[id].x, z: FAIR_LOTS[id].z, level: FAIR_LOTS[id].level });
/** 자리는 맵과 함께 만들어지는 fairLots.ts에서 읽는다. */
const PLANS: Record<string, Plan> = {
  bump: { ...lot('bump'), size: [400, 300, 200], rig: bumpRig },
  carousel: { ...lot('carousel'), size: [180, 210, 175], rig: carouselRig },
  coaster: { ...lot('coaster'), size: [1112, 890, 612], turned: true, rig: (x, z, path, train) => coasterRig(x, z, path, train!) },
  cups: { ...lot('cups'), size: [230, 190, 110], rig: cupsRig },
  drop: { ...lot('drop'), size: [130, 410, 375], rig: dropRig },
  flume: { ...lot('flume'), size: [210, 210, 155], rig: flumeRig },
  ship: { ...lot('ship'), size: [370, 370, 310], rig: shipRig },
  swan: { ...lot('swan'), size: [430, 340, 210], rig: swanRig },
  swing: { ...lot('swing'), size: [280, 260, 195], rig: swingRig },
  train: { ...lot('train'), size: [0, 0, 0], roam: true, rig: trainRig },
  wheel: { ...lot('wheel'), size: [250, 350, 300], rig: wheelRig },
};

export class FairRides {
  private on = false;
  private park: FairPark | null = null;
  private rides = new Map<string, FairRide>();
  private now = 0;
  private tick = -1;
  /** 기구마다 마지막으로 옮긴 때 */
  private turns: number[] = [];
  private slow = false;
  private pace = 0;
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
      if (r.as) continue;
      const name = r.id.slice(5);
      const plan = PLANS[name] && (crowd ? PLANS[name] : { ...PLANS[name], x: r.x + r.w / 2, z: r.y + r.d / 2, level: 0 });
      if (plan) this.rides.set(r.id, new Assembly(this.host, name, FAIR_LOTS[name as FairLot].seconds * 1000, plan));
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

  /**
   * 방향 r로 돌기 전에(GameScene.turnFloorsReady): 돌고 나면 보일 탈것이 그 방향의 그림을 다 받았으면 true.
   * mid는 화면 가운데의 땅 점(칸)이다. 돈 뒤에 받으면 롤러코스터가 통째로 잠깐 비어 보인다.
   */
  warm(r: number, size: number, mid: { gx: number; gy: number }) {
    if (!this.park) return true;
    const { width, height } = this.host.scene.cameras.main.worldView;
    const now = viewTurn();
    setView(r, size);
    const { x, y } = gridToWorld(mid.gx, mid.gy);
    const view = { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
    const ready = [...this.rides.values()].map((ride) => ride.warm(r, view)).every(Boolean);
    setView(now, size);
    return ready;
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
    const { game, cameras } = this.host.scene;
    // 화면이 느리면 스스로 덜 움직이고, 넉넉해지면 되돌린다. 1초에 한 번만 본다.
    if (time - this.pace > 1000 || time < this.pace) {
      this.pace = time;
      this.slow = game.loop.actualFps < (this.slow ? 52 : 42);
    }
    const step = this.slow ? SLOW_MS : cameras.main.zoom <= 1 ? FAR_MS : TICK_MS;
    let i = 0;
    for (const ride of this.rides.values()) {
      const turn = Math.floor((time + i * 17) / step);
      if (ride === this.mine || this.tick < 0 || turn !== this.turns[i]) ride.update(time);
      this.turns[i++] = turn;
    }
    if (this.tick === tick) return;
    this.park?.update(time, this.tick < 0, step);
    this.tick = tick;
    if (this.cabin >= 0 && Math.sin((time / 120000 + this.cabin / 12) * TAU) > 0.995) {
      this.cabin = -1;
      this.host.top();
    }
  }

  pick(id: string, stand: readonly [number, number], taken: readonly number[]) {
    const ride = this.rides.get(id);
    if (!ride) return 0;
    if (ride.inOrder) return [...ride.seats(this.now)].sort((a, b) => a - b).find((n) => !taken.includes(n)) ?? 0;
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
