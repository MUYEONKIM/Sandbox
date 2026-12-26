import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld } from '../iso';

/**
 * 놀이동산의 도는 그림들(2026-12-25): 회전목마, 관람차, 걸어서 지나는 아치 문. 자료는 맵 자료(hillMaps.ts HillMap.fair)에 있고 여기는 맵 이름을 모른다.
 * - 칸을 막는 것은 맵 자료의 빈 그림 소품(city/fr-blank)과 탈것 발자리이고, 여기는 그림만 놓는다.
 * - 회전목마: 몸통 그림 한 장 위에 말 그림들을 타원으로 돌린다. 뒤쪽 말은 가운데 기둥 조각 뒤로, 모든 말은 지붕 조각 아래로 간다(같은 그림을 잘라 덧그림).
 * - 관람차: 바퀴(테, 살, 다리)는 캔버스 한 장에 다시 그리고 곤돌라는 작은 그림들을 테 위로 옮긴다. 화면을 돌려도 칸 좌표에서 셈하므로 그대로 맞는다.
 * - 성능: 화면 밖이면 아무것도 하지 않는다. 화면 안에서도 정해진 간격(STEP_MS)마다만 자리를 옮기고 바퀴를 다시 그린다.
 * - 탈것(HillRide.spin): 탄 사람의 말이나 곤돌라 자리는 spot()이 준다. 타는 동안 그 자리의 그림은 숨기고(hold) rideView.ts의 탈것 그림이 대신 간다.
 * - 도는 각도는 서버 시각으로 셈한다(2026-12-26). 그래서 어느 화면에서나 같은 말과 곤돌라가 같은 자리에 있고, 탄 사람은 자리 번호만 알리면 된다.
 */
export interface FairSet {
  /** 아치 문: (x, y)부터 x로 w칸. 양 끝 칸은 기둥이라 맵 자료에서 막고 가운데로 지난다. */
  arches?: readonly { x: number; y: number; w: number }[];
  /** 회전목마: 가운데 점(칸 모서리 좌표), 말이 도는 반지름(칸), 말 수, 한 바퀴 ms, 탈것 id */
  carousel?: { x: number; y: number; r: number; horses: number; ms: number; ride: string };
  /** 관람차: 굴대 바로 아래의 땅 점(칸 좌표), 반지름(칸), 굴대 높이(px), 곤돌라 수, 한 바퀴 ms, 탈것 id. 바퀴는 x로 선다. */
  wheel?: { x: number; y: number; r: number; hub: number; cars: number; ms: number; ride: string };
}

const ARCH: SpriteName = 'city/fr-arch';
const BODY: SpriteName = 'city/fr-carousel';
const HORSES: readonly SpriteName[] = ['city/fr-horse-a', 'city/fr-horse-b'];
const CARS: readonly SpriteName[] = ['city/fr-gondola', 'city/fr-gondola-b', 'city/fr-gondola-c'];

/** 이 맵에 들어갈 때 읽어 둘 그림들(hillMaps.ts hillSprites) */
export function fairSprites(set: FairSet | undefined): SpriteName[] {
  if (!set) return [];
  return [...(set.arches?.length ? [ARCH] : []), ...(set.carousel ? [BODY, ...HORSES] : []), ...(set.wheel ? CARS : [])];
}

export interface FairHost {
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

/** 자리를 옮기는 간격(ms): 회전목마는 1px쯤, 관람차는 0.5도쯤 움직일 때마다 */
const HORSE_MS = 50;
const WHEEL_MS = 160;
/** 밤 전구가 한 칸 흐르는 간격과, 흐름 한 바퀴의 장 수(미리 구워 둔 장을 돌려 쓴다) */
const FLOW_MS = 320;
const FLOW = 3;

// 회전목마 몸통 그림에서 잰 값(px, 그림 왼쪽 위에서). 그림을 바꾸면 다시 잰다.
/** 지붕 조각: 이 줄 위는 모든 말 위에 덧그린다(지붕 앞 끝의 가장 낮은 줄) */
const ROOF_Y = 112;
/** 가운데 기둥 조각의 반폭과, 기둥이 발판에 닿는 줄 */
const POLE_HALF = 28;
const POLE_FOOT = 166;
/** 앞쪽 금빛 기둥 둘(그림 x 범위): 앞을 지나는 말 위에 덧그린다 */
const POSTS = [[52, 67], [134, 149]] as const;
const POST_FOOT = 186;
/** 말이 도는 타원: 발판 가운데(그림 아래에서 위로 잰 높이)와 가로·세로 반지름. 그림의 발판이 2:1보다 납작해서 그림에 맞춘다. */
const DECK_UP = 44;
const TRACK_RX = 60;
const TRACK_RY = 20;
/** 지붕 끝 불빛 타원: 그림 아래에서 위로 잰 높이, 가로·세로 반지름 */
const EAVE_UP = 122;
const EAVE_RX = 90;
const EAVE_RY = 24;
const EAVE_BULBS = 40;

// 관람차 빛깔
const RIM = [0xc9503f, 0x8a3329] as const;
const SPOKE = [0xf3ead6, 0x8d8573] as const;
const LEG = [0xf3ead6, 0x7d735f, 0xcfc6b2] as const;
const HUB = [0x4f9f9a, 0x2f6965, 0xe7c35a] as const;
const BULB_DAY = 0xfff3c4;
/** 한 칸의 화면 길이(px, 2:1 보기에서 칸 변) */
const CELL = 17.9;
const RIM_BULBS = 36;
/** 밤 전구: 테에 촘촘히 두르고(두 빛깔이 번갈아), 살마다 둘씩 */
const NIGHT_BULBS = 72;
const SPOKE_AT = [0.4, 0.66] as const;
type Rgb = readonly [number, number, number];
const GOLD: Rgb = [255, 204, 104];
const MINT: Rgb = [104, 232, 212];
const LIGHTS = '__fairlights';

interface Corner {
  left: number;
  right: number;
  bottom: number;
}

/** 발자리 네 모서리의 화면 자리: 왼쪽 끝, 오른쪽 끝, 가장 아래 */
function footprint(x: number, y: number, w: number, d: number): Corner {
  const pts = [gridToWorld(x, y), gridToWorld(x + w, y), gridToWorld(x, y + d), gridToWorld(x + w, y + d)];
  return { left: Math.min(...pts.map((p) => p.x)), right: Math.max(...pts.map((p) => p.x)), bottom: Math.max(...pts.map((p) => p.y)) };
}

interface Carousel {
  def: NonNullable<FairSet['carousel']>;
  body: Phaser.GameObjects.Image;
  pole: Phaser.GameObjects.Image;
  roof: Phaser.GameObjects.Image;
  posts: Phaser.GameObjects.Image[];
  horses: Phaser.GameObjects.Image[];
  bulbs: Phaser.GameObjects.Image;
  flow: number;
  step: number;
  /** 사람이 탄 말들: 번호 → 탄 수(원래 그림을 숨긴다) */
  held: Map<number, number>;
}

interface Wheel {
  def: NonNullable<FairSet['wheel']>;
  canvas: Phaser.Textures.CanvasTexture;
  /** 다시 그릴 때마다 새로 만들지 않게 들고 있는 그림 칸 */
  data: ImageData;
  px: Uint32Array;
  image: Phaser.GameObjects.Image;
  cars: Phaser.GameObjects.Image[];
  /** 밤: 테의 전구 장(bulbs), 살을 따라 도는 전구들, 곤돌라 창의 불빛들 */
  bulbs: Phaser.GameObjects.Image;
  sparks: Phaser.GameObjects.Image[];
  glows: Phaser.GameObjects.Image[];
  flow: number;
  step: number;
  held: Map<number, number>;
  /** 내가 탄 곤돌라(타지 않았으면 -1)와, 이번에 꼭대기에 닿았는지 */
  mine: number;
  topped: boolean;
  /** 캔버스에서 굴대의 자리 */
  hx: number;
  hy: number;
  /** 칸 x와 y 한 칸이 화면에서 가는 길(보기를 돌리면 바뀐다) */
  ux: number;
  uy: number;
  vx: number;
  vy: number;
  /** 굴대의 월드 자리 */
  wx: number;
  wy: number;
  depth: number;
}

export class FairRides {
  private arches: { def: { x: number; y: number; w: number }; image: Phaser.GameObjects.Image }[] = [];
  private carousel: Carousel | null = null;
  private wheel: Wheel | null = null;
  private now = 0;

  constructor(private readonly host: FairHost) {}

  /** 맵을 올릴 때: 그 맵의 그림들을 세운다. */
  enter(set: FairSet | undefined) {
    this.leave();
    if (!set) return;
    const { scene } = this.host;
    const add = (key: string) => {
      const image = scene.add.image(0, 0, key);
      this.host.keep(image);
      return image;
    };
    for (const def of set.arches ?? []) this.arches.push({ def, image: add(this.host.texture(ARCH)).setOrigin(0, 1) });
    if (set.carousel) {
      const def = set.carousel;
      const key = this.host.texture(BODY);
      const { width } = scene.textures.get(key).getSourceImage();
      const body = add(key).setOrigin(0.5, 1);
      const pole = add(key).setOrigin(0.5, 1).setCrop(width / 2 - POLE_HALF, ROOF_Y, POLE_HALF * 2, POLE_FOOT - ROOF_Y);
      const roof = add(key).setOrigin(0.5, 1).setCrop(0, 0, width, ROOF_Y);
      const posts = POSTS.map(([x0, x1]) => add(key).setOrigin(0.5, 1).setCrop(x0, ROOF_Y, x1 - x0, POST_FOOT - ROOF_Y));
      const horses = Array.from({ length: def.horses }, (_, i) => add(this.host.texture(HORSES[i % HORSES.length])).setOrigin(0.5, 1));
      for (let f = 0; f < FLOW; f++) if (!scene.textures.exists(`__faireave${f}`)) scene.textures.addCanvas(`__faireave${f}`, eaveBulbs(f));
      const bulbs = add('__faireave0').setOrigin(0.5, 0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above);
      this.carousel = { def, body, pole, roof, posts, horses, bulbs, flow: -1, step: -1, held: new Map() };
    }
    if (set.wheel) {
      const def = set.wheel;
      const rpx = Math.round(def.r * CELL);
      const w = Math.ceil(def.r * 16) * 2 + 28;
      const up = rpx + Math.ceil(def.r * 8) + 12;
      const h = up + def.hub + 10;
      if (scene.textures.exists('__fairwheel')) scene.textures.remove('__fairwheel');
      const canvas = scene.textures.createCanvas('__fairwheel', w, h)!;
      const image = add('__fairwheel').setOrigin(0.5, up / h);
      const cars = Array.from({ length: def.cars }, (_, i) => add(this.host.texture(CARS[i % CARS.length])).setOrigin(0.5, 0));
      for (let f = 0; f < FLOW; f++) {
        if (scene.textures.exists(`__fairrim${f}`)) scene.textures.remove(`__fairrim${f}`);
        scene.textures.createCanvas(`__fairrim${f}`, w, h);
      }
      lightSheet(scene);
      const lit = (frame: string) => {
        const light = scene.add.image(0, 0, LIGHTS, frame).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above);
        this.host.keep(light);
        return light;
      };
      const bulbs = add('__fairrim0').setOrigin(0.5, up / h).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above);
      const sparks = Array.from({ length: def.cars * SPOKE_AT.length }, (_, i) => lit((Math.floor(i / SPOKE_AT.length) + (i % SPOKE_AT.length)) & 1 ? 'mint' : 'gold'));
      const glows = Array.from({ length: def.cars }, () => lit('glow'));
      const data = canvas.context.createImageData(w, h);
      this.wheel = { def, canvas, data, px: new Uint32Array(data.data.buffer), image, cars, bulbs, sparks, glows, flow: -1, step: -1, held: new Map(), mine: -1, topped: false, hx: w / 2, hy: up, ux: 16, uy: 8, vx: -16, vy: 8, wx: 0, wy: 0, depth: 0 };
    }
    this.relayout();
    this.phase();
  }

  leave() {
    this.arches = [];
    this.carousel = null;
    this.wheel = null;
  }

  /** 화면을 돌린 뒤(와 처음 세울 때): 자리를 다시 셈한다. */
  relayout() {
    for (const { def, image } of this.arches) {
      const c = footprint(def.x, def.y, def.w, 1);
      const a = gridToWorld(def.x, def.y);
      const b = gridToWorld(def.x + def.w, def.y);
      // 그림은 x로 긴 판(오른쪽 아래로 뻗음)이다. 화면에서 왼쪽 아래로 뻗게 되면 뒤집는다.
      image.setFlipX(b.x - a.x > 0 !== b.y - a.y > 0);
      image.setPosition(c.left, c.bottom - this.host.lift(def.x, def.y)).setDepth(depthOf(def.x + (def.w - 1) / 2, def.y) + 0.5);
    }
    const ca = this.carousel;
    if (ca) {
      const { x, y } = ca.def;
      // 그림의 발판 가운데가 발자리 가운데에 오게 한다.
      const o = gridToWorld(x, y);
      const lift = this.host.lift(Math.floor(x), Math.floor(y));
      const mid = Math.round(o.x);
      const c = { bottom: Math.round(o.y) + DECK_UP + 2 };
      const depth = depthOf(x - 0.5, y - 0.5);
      for (const [image, plus] of [[ca.body, 0], [ca.pole, 0.02], [ca.roof, 0.04], ...ca.posts.map((post) => [post, 0.035] as const)] as const) image.setPosition(mid, c.bottom - lift).setDepth(depth + plus);
      ca.bulbs.setPosition(mid, c.bottom - lift - EAVE_UP);
      ca.step = -1;
    }
    const wh = this.wheel;
    if (wh) {
      const { x, y, hub } = wh.def;
      const o = gridToWorld(x, y);
      const ax = gridToWorld(x + 1, y);
      const ay = gridToWorld(x, y + 1);
      wh.ux = ax.x - o.x;
      wh.uy = ax.y - o.y;
      wh.vx = ay.x - o.x;
      wh.vy = ay.y - o.y;
      wh.wx = Math.round(o.x);
      wh.wy = Math.round(o.y - this.host.lift(Math.floor(x), Math.floor(y)) - hub);
      wh.depth = depthOf(x - 0.5, y - 0.5) + 0.5;
      wh.image.setPosition(wh.wx, wh.wy).setDepth(wh.depth);
      wh.bulbs.setPosition(wh.wx, wh.wy);
      wh.step = -1;
      this.bakeRim(wh);
    }
    this.update(this.now, true);
  }

  /** 시간대가 바뀌었다: 밤에만 불빛 그림을 보인다. */
  phase() {
    const night = this.host.night();
    this.carousel?.bulbs.setVisible(night);
    const wh = this.wheel;
    if (!wh) return;
    wh.bulbs.setVisible(night);
    for (const light of wh.sparks) light.setVisible(night);
    for (const light of wh.glows) light.setVisible(night);
    wh.step = -1;
  }

  private seen(x: number, y: number, half: number, up: number) {
    const view = this.host.scene.cameras.main.worldView;
    return x + half > view.x && x - half < view.right && y + 40 > view.y && y - up < view.bottom;
  }

  /** 매 프레임: 화면 안에 있고 다음 걸음 때가 됐을 때만 일한다. time은 서버 시각(ms)이다. */
  update(time: number, force = false) {
    this.now = time;
    const ca = this.carousel;
    const wh = this.wheel;
    if (!ca && !wh) return;
    const flow = Math.floor(time / FLOW_MS) % FLOW;
    if (ca) {
      const step = Math.floor(time / HORSE_MS);
      if ((step !== ca.step || force) && (force || ca.held.size > 0 || this.seen(ca.body.x, ca.body.y, 130, 200))) {
        ca.step = step;
        ca.horses.forEach((image, i) => {
          if (ca.held.has(i)) return;
          const s = this.horseAt(ca, i, step * HORSE_MS);
          image.setPosition(s.x, s.y).setDepth(s.depth).setFlipX(s.flip);
        });
        if (flow !== ca.flow && ca.bulbs.visible) ca.bulbs.setTexture(`__faireave${(ca.flow = flow)}`);
      }
    }
    if (wh) {
      const step = Math.floor(time / WHEEL_MS);
      if ((step !== wh.step || force) && (force || wh.held.size > 0 || this.seen(wh.wx, wh.wy + wh.def.hub, 110, wh.def.hub + 130))) {
        wh.step = step;
        const turn = this.wheelTurn(wh, step * WHEEL_MS);
        this.paintWheel(wh, turn);
        wh.cars.forEach((image, i) => {
          if (wh.held.has(i)) return;
          const p = this.carAt(wh, i, turn);
          image.setPosition(p.x, p.y).setDepth(wh.depth + 0.02);
        });
        if (wh.bulbs.visible) this.moveLights(wh, flow, turn);
        if (wh.mine >= 0 && !wh.topped && this.carAt(wh, wh.mine, turn).high > 0.995) {
          wh.topped = true;
          this.host.top();
        }
      }
    }
  }

  private horseAt(ca: Carousel, i: number, time: number): FairSpot {
    const { horses, ms } = ca.def;
    const a = ((time % ms) / ms + i / horses) * Math.PI * 2;
    const bob = Math.round(Math.sin(a * 3 + i * Math.PI) * 2);
    const front = Math.sin(a) >= 0;
    return {
      x: Math.round(ca.body.x + Math.cos(a) * TRACK_RX),
      y: Math.round(ca.body.y - DECK_UP + Math.sin(a) * TRACK_RY + bob),
      depth: ca.body.depth + (front ? 0.03 : 0.01),
      // 말 그림은 왼쪽을 본다. 화면 앞쪽을 지날 때는 왼쪽으로, 뒤쪽을 지날 때는 오른쪽으로 간다.
      flip: !front,
    };
  }

  private wheelTurn(wh: Wheel, time: number) {
    return ((time % wh.def.ms) / wh.def.ms) * Math.PI * 2;
  }

  /** 곤돌라 i가 매달린 점(월드 px). 바퀴는 칸 x로 서 있고 각도는 x쪽에서 위로 잰다. */
  private carAt(wh: Wheel, i: number, turn: number) {
    const a = turn + (i / wh.def.cars) * Math.PI * 2;
    const run = Math.cos(a) * wh.def.r;
    const rise = Math.sin(a) * wh.def.r * CELL;
    return { x: Math.round(wh.wx + wh.ux * run), y: Math.round(wh.wy + wh.uy * run - rise), high: Math.sin(a) };
  }

  /** 바퀴를 다시 그린다: 뒤 다리, 살, 테, 앞 다리, 굴대. 테의 낮 전구는 돌지 않는다. */
  private paintWheel(wh: Wheel, turn: number) {
    const { canvas, hx, hy } = wh;
    const { r, hub, cars } = wh.def;
    const ctx = canvas.context;
    const w = canvas.width;
    const h = canvas.height;
    const { data, px } = wh;
    px.fill(0);
    const put = (x: number, y: number, color: number) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      px[y * w + x] = 0xff000000 | ((color & 0xff) << 16) | (color & 0xff00) | (color >> 16);
    };
    const line = (x0: number, y0: number, x1: number, y1: number, color: number, thick = 1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let k = 0; k <= n; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / n);
        const y = Math.round(y0 + ((y1 - y0) * k) / n);
        for (let j = 0; j < thick; j++) for (let i = 0; i < thick; i++) put(x + i - (thick >> 1), y + j - (thick >> 1), color);
      }
    };
    const rpx = r * CELL;
    const at = (a: number, k = 1) => [hx + wh.ux * Math.cos(a) * r * k, hy + wh.uy * Math.cos(a) * r * k - Math.sin(a) * rpx * k] as const;
    const ring = (k: number, color: number, thick: number) => {
      const n = Math.ceil(rpx * k * 7);
      for (let s = 0; s < n; s++) {
        const [x, y] = at((s / n) * Math.PI * 2, k);
        for (let j = 0; j < thick; j++) for (let i = 0; i < thick; i++) put(Math.round(x) + i - (thick >> 1), Math.round(y) + j - (thick >> 1), color);
      }
    };
    // 다리: 바퀴 앞뒤에 A꼴 하나씩. 발은 굴대에서 x로 ±3칸, y로 ±0.5칸
    const legs = (side: number, light: number, dark: number) => {
      for (const reach of [-3, 3]) {
        const fx = hx + wh.ux * reach + wh.vx * side * 0.5;
        const fy = hy + hub + wh.uy * reach + wh.vy * side * 0.5;
        line(hx + wh.vx * side * 0.25, hy + wh.vy * side * 0.25, fx, fy, dark, 4);
        line(hx + wh.vx * side * 0.25, hy + wh.vy * side * 0.25, fx, fy, light, 2);
      }
      // 가로대
      const k = 0.62;
      const y = hy + hub * k + wh.vy * side * 0.4;
      line(hx + wh.ux * -3 * k + wh.vx * side * 0.4, y + wh.uy * -3 * k, hx + wh.ux * 3 * k + wh.vx * side * 0.4, y + wh.uy * 3 * k, dark, 2);
    };
    const back = wh.vy > 0 ? -1 : 1;
    legs(back, LEG[2], LEG[1]);
    for (let i = 0; i < cars; i++) {
      const a = turn + (i / cars) * Math.PI * 2;
      const [x, y] = at(a);
      line(hx, hy, x, y, SPOKE[1], 2);
      line(hx, hy, x, y, SPOKE[0], 1);
      // 살 사이를 잇는 안쪽 줄
      const [x2, y2] = at(a + (Math.PI * 2) / cars, 0.55);
      const [x1, y1] = at(a, 0.55);
      line(x1, y1, x2, y2, SPOKE[1], 1);
    }
    ring(1, RIM[1], 4);
    ring(1, RIM[0], 2);
    ring(0.86, RIM[1], 2);
    ring(0.86, SPOKE[0], 1);
    for (let i = 0; i < RIM_BULBS; i++) {
      const [x, y] = at((i / RIM_BULBS) * Math.PI * 2, 0.93);
      for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) put(Math.round(x) + k, Math.round(y) + j, BULB_DAY);
    }
    legs(-back, LEG[0], LEG[1]);
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const d = i * i + j * j;
      if (d <= 30) put(Math.round(hx) + i, Math.round(hy) + j, d > 18 ? HUB[1] : d > 5 ? HUB[0] : HUB[2]);
    }
    ctx.putImageData(data, 0, 0);
    canvas.refresh();
  }

  /**
   * 밤의 테 전구를 장 FLOW개에 구워 둔다(화면을 돌렸을 때만 다시 굽는다). 전구는 테에 붙어 돌지 않고, 장을 돌려 쓰면 밝은 전구가 테를 따라 흐른다.
   * 전구 사이가 6px쯤이라 빛이 이어져 고리로 보인다. 그 밑에 옅은 빛 띠를 한 줄 깐다.
   */
  private bakeRim(wh: Wheel) {
    const { r } = wh.def;
    const rpx = r * CELL;
    const at = (a: number, k: number) => [wh.hx + wh.ux * Math.cos(a) * r * k, wh.hy + wh.uy * Math.cos(a) * r * k - Math.sin(a) * rpx * k] as const;
    for (let f = 0; f < FLOW; f++) {
      const tex = this.host.scene.textures.get(`__fairrim${f}`) as Phaser.Textures.CanvasTexture;
      const ctx = tex.context;
      ctx.clearRect(0, 0, tex.width, tex.height);
      ctx.beginPath();
      for (let s = 0; s <= 96; s++) {
        const [x, y] = at((s / 96) * Math.PI * 2, 0.93);
        if (s) ctx.lineTo(x + 1, y + 1);
        else ctx.moveTo(x + 1, y + 1);
      }
      ctx.strokeStyle = 'rgba(255, 176, 96, 0.1)';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 206, 130, 0.2)';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (let i = 0; i < NIGHT_BULBS; i++) {
        const [x, y] = at((i / NIGHT_BULBS) * Math.PI * 2, 0.93);
        bulb(ctx, Math.round(x), Math.round(y), i & 1 ? MINT : GOLD, flowLevel(i, f));
      }
      // 굴대의 큰 불
      ctx.fillStyle = 'rgba(255, 190, 100, 0.16)';
      ctx.fillRect(Math.round(wh.hx) - 7, Math.round(wh.hy) - 7, 16, 16);
      bulb(ctx, Math.round(wh.hx), Math.round(wh.hy), GOLD, 2);
      tex.refresh();
    }
    wh.flow = -1;
  }

  /** 밤의 불빛을 한 걸음 옮긴다: 테는 구워 둔 장을 바꿔 끼우고, 살의 전구와 곤돌라 창의 불빛은 바퀴를 따라 돈다. 새로 그리는 것은 없다. */
  private moveLights(wh: Wheel, flow: number, turn: number) {
    if (flow !== wh.flow) wh.bulbs.setTexture(`__fairrim${(wh.flow = flow)}`);
    const { r, cars } = wh.def;
    const rpx = r * CELL;
    for (let i = 0; i < cars; i++) {
      const a = turn + (i / cars) * Math.PI * 2;
      const run = Math.cos(a) * r;
      const rise = Math.sin(a) * rpx;
      SPOKE_AT.forEach((k, j) => wh.sparks[i * SPOKE_AT.length + j].setPosition(Math.round(wh.wx + wh.ux * run * k) + 1, Math.round(wh.wy + wh.uy * run * k - rise * k) + 1));
      wh.glows[i].setPosition(Math.round(wh.wx + wh.ux * run), Math.round(wh.wy + wh.uy * run - rise) + 19);
    }
  }

  /** 타는 칸에서 가장 가까운 말이나 가장 아래의 곤돌라 가운데 남이 타지 않은 것의 번호. 모두 찼으면 가장 가까운 것 */
  pick(ride: string, stand: readonly [number, number], taken: readonly number[]): number {
    const ca = this.carousel;
    const wh = this.wheel;
    let far: (i: number) => number;
    let count: number;
    if (ca && ca.def.ride === ride) {
      const to = gridToWorld(stand[0] + 0.5, stand[1] + 0.5);
      count = ca.def.horses;
      far = (i) => {
        const s = this.horseAt(ca, i, this.now);
        return Math.hypot(s.x - to.x, s.y - to.y);
      };
    } else if (wh && wh.def.ride === ride) {
      const turn = this.wheelTurn(wh, this.now);
      count = wh.def.cars;
      far = (i) => this.carAt(wh, i, turn).high;
    } else return 0;
    const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => far(a) - far(b));
    return order.find((i) => !taken.includes(i)) ?? order[0];
  }

  /** 자리 n이 지금 있는 곳(rideView.ts). 탈것 그림은 가운데 아래가 이 점에 온다. */
  spot(ride: string, n: number): FairSpot | null {
    const ca = this.carousel;
    if (ca && ca.def.ride === ride) return this.horseAt(ca, n % ca.def.horses, this.now);
    const wh = this.wheel;
    if (wh && wh.def.ride === ride) {
      const i = n % wh.def.cars;
      const p = this.carAt(wh, i, this.wheelTurn(wh, this.now));
      return { x: p.x, y: p.y + wh.cars[i].height, depth: wh.depth + 0.02, flip: false };
    }
    return null;
  }

  /** 자리 n에 사람이 탔거나(on) 내렸다: 원래 그림을 숨기거나 다시 보인다. mine이면 꼭대기에서 풍경을 보인다. */
  hold(ride: string, n: number, on: boolean, mine = false) {
    const ca = this.carousel;
    const wh = this.wheel;
    const set = ca && ca.def.ride === ride ? ca : wh && wh.def.ride === ride ? wh : null;
    if (!set) return;
    const images = set === ca ? ca.horses : wh!.cars;
    const i = n % images.length;
    const count = (set.held.get(i) ?? 0) + (on ? 1 : -1);
    if (count > 0) set.held.set(i, count);
    else set.held.delete(i);
    images[i].setVisible(count <= 0);
    set.step = -1;
    if (!mine || !wh || set !== wh) return;
    wh.mine = on ? i : -1;
    wh.topped = false;
  }
}

/** 흐름 장 f에서 전구 i의 밝기: 셋에 하나가 가장 밝고, 그 뒤가 중간, 나머지는 작게 켜져 있다 */
function flowLevel(i: number, f: number): 0 | 1 | 2 {
  const k = (i + f) % FLOW;
  return k === 0 ? 2 : k === 1 ? 1 : 0;
}

/** 전구 하나(심은 (x, y)부터 2 × 2): 밝기 2는 흰 심과 넓은 빛, 1은 조금 작게, 0은 빛깔 점과 옅은 둘레 */
function bulb(ctx: CanvasRenderingContext2D, x: number, y: number, [r, g, b]: Rgb, level: 0 | 1 | 2) {
  const c = (a: number) => `rgba(${r}, ${g}, ${b}, ${a})`;
  if (level === 2) {
    ctx.fillStyle = c(0.2);
    ctx.fillRect(x - 4, y - 4, 10, 10);
  }
  if (level >= 1) {
    ctx.fillStyle = c(level === 2 ? 0.42 : 0.26);
    ctx.fillRect(x - 2, y - 2, 6, 6);
  }
  ctx.fillStyle = c(level === 0 ? 0.36 : 0.9);
  ctx.fillRect(x - 1, y - 1, 4, 4);
  ctx.fillStyle = level === 0 ? c(0.95) : level === 1 ? `rgba(${(r + 255) >> 1}, ${(g + 255) >> 1}, ${(b + 255) >> 1}, 1)` : '#fffbe8';
  ctx.fillRect(x, y, 2, 2);
}

/** 살의 전구 둘과 곤돌라 창의 불빛을 한 장에 구워 둔다(조각 이름 gold, mint, glow). 한 번만 만든다. */
function lightSheet(scene: Phaser.Scene) {
  if (scene.textures.exists(LIGHTS)) return;
  const tex = scene.textures.createCanvas(LIGHTS, 56, 32)!;
  const ctx = tex.context;
  bulb(ctx, 5, 5, GOLD, 1);
  bulb(ctx, 19, 5, MINT, 1);
  ctx.fillStyle = 'rgba(255, 196, 110, 0.14)';
  ctx.fillRect(28, 0, 26, 30);
  ctx.fillStyle = 'rgba(255, 214, 140, 0.4)';
  ctx.fillRect(32, 5, 18, 14);
  tex.add('gold', 0, 0, 0, 12, 12);
  tex.add('mint', 0, 14, 0, 12, 12);
  tex.add('glow', 0, 28, 0, 26, 30);
  tex.refresh();
}

/** 회전목마 지붕 끝의 밤 불빛 한 장(관람차 테와 같은 두 빛깔, 같은 흐름) */
function eaveBulbs(frame: number) {
  const canvas = document.createElement('canvas');
  canvas.width = EAVE_RX * 2 + 12;
  canvas.height = EAVE_RY * 2 + 12;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < EAVE_BULBS; i++) {
    const a = (i / EAVE_BULBS) * Math.PI * 2;
    // 뒤쪽 반은 지붕에 가려 보이지 않는다
    if (Math.sin(a) < -0.25) continue;
    bulb(ctx, Math.round(canvas.width / 2 + Math.cos(a) * EAVE_RX), Math.round(canvas.height / 2 + Math.sin(a) * EAVE_RY), i & 1 ? MINT : GOLD, flowLevel(i, frame));
  }
  return canvas;
}
