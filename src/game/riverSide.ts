import type Phaser from 'phaser';
import { sprite, type SpriteName } from '../art/sprites';
import { RIVER_STRINGS } from '../art/riverLook';
import { areaDepth, depthOf, gridToWorld, viewTurn } from '../iso';
import { Fireworks } from './fairPark';
import type { RideView } from './rideView';
import { propArt, propStrips } from './interiorTurn';
import { KST_OFFSET_MS } from './residentSchedule';
import { RIVER_SONG, songAt } from './riverSong';

/**
 * 큰 강변에서 스스로 움직이는 것들(2026-12-30): 전등 줄, 물레방아, 음악 분수, 두루미, 떠내려가는 등불, 저녁 9시의 불꽃,
 * 저녁 6시에 다리에서 번져 가는 불, 야시장의 닫힌 수레, 빈 유람선, 방앗간 안의 톱니, 그리고 사람이 날리는 연과 물수제비 돌.
 * 때는 모두 서버 시각에서 셈해 누구에게나 같다. 화면 밖이면 자리를 옮기지 않는다.
 */
export interface RiverHost {
  scene: Phaser.Scene;
  texture(name: SpriteName): string;
  /** 맵을 떠날 때 지울 그림으로 맡긴다 */
  keep(image: Phaser.GameObjects.Image): void;
  seen(x: number, y: number): boolean;
  /** 땅 높이(px) */
  lift(x: number, y: number): number;
  /** 그 칸이 다리 밑인지와, 다리 상판보다 뒤에 둘 깊이 */
  water(x: number, y: number): { bridged: boolean; under?: number };
  /** 내 칸과 이 맵 사람들의 칸 */
  here(): { x: number; y: number };
  people(): readonly { x: number; y: number }[];
  /** 밤 불빛의 진하기(0~1) */
  glow(): number;
  /** 밤 덮개 위의 깊이 */
  above: number;
  power(of: (x: number, y: number) => number): void;
  /** 음악 분수의 곡. from은 곡이 시작한 뒤 지난 초를 준다. null이면 그친다 */
  song(from: (() => number) | null): void;
  /** 가까운 등불을 띄운 사람의 이름. null이면 지운다 */
  label(text: string | null, x: number, y: number): void;
  /** 부두에 매어 둔 유람선 그림(타는 사람이 없을 때) */
  /** 나를 가리면 옅어지는 그림들 */
  cover(images: Phaser.GameObjects.Image[]): void;
  ferry(): RideView | null;
  /** 누가 유람선을 타고 있는지 */
  sailing(): boolean;
}

export interface Lantern {
  id: string;
  /** 빛깔 0~3 */
  tint: number;
  /** 띄운 때(ms) */
  at: number;
  name: string;
}

type Image = Phaser.GameObjects.Image;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** 한국 시각으로 하루가 시작한 뒤 지난 ms */
const dayMs = (now: number) => (now + KST_OFFSET_MS) % DAY_MS;
const between = (ms: number, from: number, to: number) => (from < to ? ms >= from * HOUR_MS && ms < to * HOUR_MS : ms >= from * HOUR_MS || ms < to * HOUR_MS);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** 야시장: 저녁 6시부터 새벽 2시까지 모두 연다. 그 밖에는 낮에 여는 셋만 열려 있다 */
export const marketOpen = (now: number) => between(dayMs(now), 18, 2);
/** 등불을 띄우고 보는 때: 저녁 6시부터 새벽 5시까지 */
export const lanternTime = (now: number) => between(dayMs(now), 18, 5);
/** 닫아 두는 수레의 칸(왼쪽 위) */
export const NIGHT_CARTS = [[45, 57], [45, 61], [49, 61]] as const;

// ───────── 전등 줄 ─────────
const STRINGS = 'river-strings';
const GLOWS = 'river-string-glow';
/** 기둥 머리의 높이, 가운데가 처지는 만큼, 전구 사이(px), 한 조각의 길이(px) */
const TOP = 51;
const SAG = 10;
const EVERY = 9;
const PIECE = 40;

// ───────── 물레 ─────────
const MILL = { sprite: 'city/rg-mill', x: 55, y: 12, w: 5, d: 5 } as const;
const AXLE = [130, 147] as const;
export const WHEEL_MS = 115;

// ───────── 음악 분수 ─────────
export const FOUNTAIN = [58.5, 39.5] as const;
const SHOW_MS = 180_000;
/** 물 구멍 열둘이 놓인 타원: 고리 그림의 가운데에서(px) */
const RING = [68, 34.7] as const;
const RING_UP = 11;
const JET = 'river-jet';
const JET_W = 16;
const JET_H = 120;
const JET_FRAMES = 4;
const COLORS = [0xffb45e, 0x66ccff, 0xff7fa8, 0xa98cff, 0x7fe8b8] as const;
/** 곡이 들리는 거리(칸) */
const HEAR = 24;

/** 음악 분수가 시작한 뒤 지난 ms. 하지 않는 때면 -1. 정각마다, 저녁 6시부터 11시까지는 30분마다 3분 동안 한다 */
export function fountainMs(now: number) {
  const day = dayMs(now);
  const past = day % (HOUR_MS / 2);
  const half = Math.floor(day / (HOUR_MS / 2));
  return past < SHOW_MS && (half % 2 === 0 || (half >= 36 && half < 46)) ? past : -1;
}

// ───────── 두루미 ─────────
const CRANES = [[81.4, 26.3], [87.2, 25.6], [84.6, 29.4], [79.2, 29.6], [88.4, 26.6]] as const;
const CRANE = 'city/rg-crane';
const FLY_MS = 26_000;
const SHY = 3;
/** 나는 길: 강을 도는 타원의 가운데와 두 반지름(칸) */
const LOOP = [66, 38, 25, 8] as const;

// ───────── 등불 ─────────
export const LANTERNS = ['a', 'b', 'c', 'd'] as const;
const LANTERN_GLOWS = [0xffb060, 0xff7a68, 0x7fb4ff, 0xfff0d0] as const;
const MOST = 30;
/** 한 칸 흘러가는 데 걸리는 때(ms) */
const DRIFT_MS = 3300;
/** 등불 계단에서 다리 밑을 지나 하류로, 맵 끝에서 사라졌다가 상류에서 다시 온다(칸). 물 칸만 지난다 */
const STREAM = [[18.5, 45.4], [23, 44.4], [28, 44.4], [35, 44.6], [44, 45], [54, 45.2], [62, 45], [66, 41.6], [70, 38.6], [77, 37], [79.6, 34.4], [83, 32.4], [88, 30.6], [96, 30.6]] as const;
const RETURN = [[-4, 37], [6, 37.4], [14, 38.6], [21, 41.4], [28, 44.4], ...STREAM.slice(3)] as const;
const lengths = (path: readonly (readonly [number, number])[]) => {
  let sum = 0;
  return path.map(([x, y], i) => (sum += i ? Math.hypot(x - path[i - 1][0], y - path[i - 1][1]) : 0));
};
const STREAM_LONG = lengths(STREAM);
const DRY: { bridged: boolean; under?: number } = { bridged: false };
const RETURN_LONG = lengths(RETURN);
/** 띄운 뒤 age ms에 떠 있는 자리(칸) */
export function lanternAt(age: number, seed: number): [number, number] {
  let far = Math.max(0, age) / (DRIFT_MS * (0.94 + hash(seed) * 0.12));
  let path: readonly (readonly [number, number])[] = STREAM;
  let long = STREAM_LONG;
  if (far > long[long.length - 1]) {
    path = RETURN;
    far = (far - long[long.length - 1]) % RETURN_LONG[RETURN_LONG.length - 1];
    long = RETURN_LONG;
  }
  const i = Math.max(1, long.findIndex((end) => end >= far));
  const k = (far - long[i - 1]) / (long[i] - long[i - 1] || 1);
  const side = (hash(seed + 7) - 0.5) * 1.1;
  return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * k, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * k + side * Math.min(1, age / 9000)];
}

// ───────── 저녁 6시 ─────────
const DUSK_HOUR = 18;
const SPREAD_MS = 10_000;
const SPREAD_STEPS = 40;
const FARTHEST = 76;
const BRIDGE = [32, 39] as const;

// ───────── 방앗간 안 톱니 ─────────
const GEARS: SpriteName = 'city/rg-r-millgears';
const GEAR_W = 176;
const GEAR_H = 186;
const GEAR_UP = 92;
const GEAR_AT = [15 + 13, 15 + 1.2] as const;

const GAZEBO = [17, 73] as const;

interface Kite {
  image: Image;
  line: Phaser.GameObjects.Graphics;
  up: number;
}
interface Stone {
  born: number;
  from: readonly [number, number];
  hops: { t: number; y: number }[];
  end: number;
  image: Image;
  rings: Image[];
}

export class RiverSide {
  private map: 'river' | 'mill' | null = null;
  private waiting: (() => void)[] = [];
  private strings: Image[] = [];
  private glows: Image[] = [];
  private wheel: Image | null = null;
  private wheelStep = -1;
  private roof: Image | null = null;
  private jets: { water: Image; light: Image; x: number; y: number; n: number }[] = [];
  private foam: Image | null = null;
  private singing = false;
  private cranes: { image: Image; left: number; pose: number }[] = [];
  private shuts: Image[] = [];
  private shut: boolean | null = null;
  private lit = -1;
  private lanterns: { data: Lantern; image: Image; light: Image }[] = [];
  private named = '';
  private works: Fireworks | null = null;
  private spread = SPREAD_STEPS;
  private ferry: RideView | null = null;
  /** 부두의 배를 맞춰 놓은 방향 */
  private moored = -1;
  private gears: Image[] = [];
  private gearStep = -1;
  private back = false;
  private readonly kites = new Map<string, Kite>();
  private stones: Stone[] = [];
  private tick = 0;
  private readonly waters = new Map<number, ReturnType<RiverHost['water']>>();

  constructor(private readonly host: RiverHost) {}

  enter(map: string) {
    this.map = map === 'cityriver' ? 'river' : 'mill';
    if (this.map === 'mill') return this.mesh();
    this.spread = SPREAD_STEPS;
    this.waiting = [
      () => this.moor(),
      () => this.hang(),
      () => this.setWheel(),
      () => this.setRoof(),
      () => this.setCarts(),
      () => this.setCranes(),
      () => this.setJets(),
    ];
  }

  leave() {
    if (this.map === 'river') {
      this.hush();
      this.works?.destroy();
      this.ferry?.destroy();
      for (const { line } of this.kites.values()) line.destroy();
      for (const key of [STRINGS, GLOWS]) if (this.host.scene.textures.exists(key)) this.host.scene.textures.remove(key);
      if (this.named) this.host.label(null, 0, 0);
    }
    this.map = null;
    this.waiting = [];
    this.strings = [];
    this.glows = [];
    this.wheel = this.roof = this.foam = null;
    this.jets = [];
    this.cranes = [];
    this.shuts = [];
    this.shut = null;
    this.lanterns = [];
    this.named = '';
    this.works = null;
    this.ferry = null;
    this.gears = [];
    this.kites.clear();
    this.stones = [];
    this.waters.clear();
  }

  /** 방향이 바뀌었을 때 */
  relayout() {
    if (this.map === 'mill') return this.mesh();
    if (this.map !== 'river') return;
    for (const job of this.waiting.splice(0)) job();
    this.waters.clear();
    this.hang();
    this.setWheel();
    this.setRoof();
    this.setCarts();
    for (const crane of this.cranes) crane.pose = -1;
    this.placeJets();
    this.moored = -1;
    this.ferry?.place(0);
  }

  update(now: number) {
    if (this.map === 'mill') return this.turnGears(now);
    if (this.map !== 'river') return;
    const next = this.waiting.shift();
    if (next) return next();
    this.turnWheel(now);
    this.play(now);
    this.flock(now);
    if (this.stones.length) this.skipStones(now);
    // 천천히 바뀌는 것은 여섯 프레임에 한 번이면 된다.
    if (this.tick++ % 6 === 0) {
      this.drift(now);
      this.dusk(now);
      this.sail();
      this.blink();
      this.setShut(!marketOpen(now));
    }
    this.bang(now);
  }

  // ───────── 전등 줄 ─────────

  /** 줄을 조각으로 끊어 그 칸의 깊이로 놓고, 밤 불빛은 줄마다 한 장으로 밤 덮개 위에 놓는다. */
  private hang() {
    const { scene, keep, lift } = this.host;
    for (const image of [...this.strings, ...this.glows]) image.destroy();
    for (const key of [STRINGS, GLOWS]) if (scene.textures.exists(key)) scene.textures.remove(key);
    const lines = RIVER_STRINGS.map(([x, y, u, v]) => {
      const a = gridToWorld(x + 0.5, y + 0.5);
      const b = gridToWorld(u + 0.5, v + 0.5);
      const [ha, hb] = [lift(x, y), lift(u, v)];
      const at = (t: number) => ({ x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y - ha + (b.y - hb - a.y + ha) * t - TOP + SAG * 4 * t * (1 - t)) });
      return { at, long: Math.hypot(b.x - a.x, b.y - a.y), cell: (t: number) => [x + (u - x) * t, y + (v - y) * t] as const };
    });
    const pieces = lines.flatMap(({ at, long, cell }) => {
      const count = Math.max(2, Math.round(long / PIECE));
      return Array.from({ length: count }, (_, n) => {
        const [from, to] = [at(n / count), at((n + 1) / count)];
        const x0 = Math.min(from.x, to.x) - 2;
        const y0 = Math.min(from.y, to.y, at((n + 0.5) / count).y) - 2;
        return { at, n, count, long, x0, y0, w: Math.abs(to.x - from.x) + 5, h: Math.max(from.y, to.y, at((n + 0.5) / count).y) - y0 + 7, cell: cell((n + 0.5) / count) };
      });
    });
    const sheet = (key: string, boxes: readonly { w: number; h: number }[]) => {
      const canvas = document.createElement('canvas');
      canvas.width = boxes.reduce((sum, { w }) => sum + w + 1, 0);
      canvas.height = Math.max(...boxes.map(({ h }) => h));
      return { ctx: canvas.getContext('2d')!, texture: scene.textures.addCanvas(key, canvas)! };
    };
    const rope = sheet(STRINGS, pieces);
    let left = 0;
    this.strings = pieces.map(({ at, n, count, long, x0, y0, w, h, cell }, i) => {
      const { ctx, texture } = rope;
      ctx.fillStyle = '#4a3a34';
      for (let k = 0; k <= PIECE * 1.6; k++) {
        const p = at((n + k / (PIECE * 1.6)) / count);
        ctx.fillRect(left + p.x - x0, p.y - y0, 1, 1);
      }
      const bulbs = Math.round(long / EVERY);
      for (let k = 0; k < bulbs; k++) {
        const t = (k + 0.5) / bulbs;
        if (t < n / count || t >= (n + 1) / count) continue;
        const p = at(t);
        ctx.fillStyle = '#d08a3c';
        ctx.fillRect(left + p.x - x0 - 1, p.y - y0 + 1, 3, 4);
        ctx.fillStyle = '#fff0b8';
        ctx.fillRect(left + p.x - x0 - 1, p.y - y0 + 2, 2, 2);
      }
      texture.add(i + 1, 0, left, 0, w, h);
      left += w + 1;
      const image = scene.add.image(x0, y0, STRINGS, i + 1).setOrigin(0, 0).setDepth(depthOf(cell[0], cell[1]) + 6);
      keep(image);
      return image;
    });
    rope.texture.refresh();

    const halos = lines.map(({ at, long }) => {
      const spots = Array.from({ length: Math.round(long / EVERY) }, (_, k, all = Math.round(long / EVERY)) => at((k + 0.5) / all));
      const x0 = Math.min(...spots.map((p) => p.x)) - 9;
      const y0 = Math.min(...spots.map((p) => p.y)) - 6;
      return { spots, x0, y0, w: Math.max(...spots.map((p) => p.x)) - x0 + 10, h: Math.max(...spots.map((p) => p.y)) - y0 + 13 };
    });
    const light = sheet(GLOWS, halos);
    left = 0;
    this.glows = halos.map(({ spots, x0, y0, w, h }, i) => {
      const { ctx, texture } = light;
      for (const p of spots) {
        const [cx, cy] = [left + p.x - x0, p.y - y0 + 3];
        for (const [r, a] of [[8, 0.1], [5, 0.2], [2.5, 0.55]] as const) {
          ctx.fillStyle = `rgba(255, 196, 110, ${a})`;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      texture.add(i + 1, 0, left, 0, w, h);
      left += w + 1;
      const image = scene.add.image(x0, y0, GLOWS, i + 1).setOrigin(0, 0).setBlendMode('ADD').setDepth(this.host.above).setVisible(false);
      keep(image);
      return image;
    });
    light.texture.refresh();
    this.lit = -1;
  }

  /** 밤 불빛의 진하기가 바뀌었을 때만 전등 줄의 빛을 고친다. */
  private blink() {
    const lit = this.spread === SPREAD_STEPS ? Math.round(this.host.glow() * 20) / 20 : 0;
    if (lit === this.lit) return;
    this.lit = lit;
    for (const image of this.glows) image.setAlpha(lit).setVisible(lit > 0);
  }

  // ───────── 물레, 정자, 수레, 유람선 ─────────

  private setWheel() {
    const art = propArt(MILL.sprite, MILL.w, MILL.d);
    const front = !art.name.endsWith('-back');
    if (!this.wheel) {
      this.wheel = this.host.scene.add.image(0, 0, this.host.texture('city/rg-wheel-0' as SpriteName)).setOrigin(0.5, 0.5);
      this.host.keep(this.wheel);
    }
    this.wheelStep = -1;
    this.wheel.setVisible(front);
    if (!front) return;
    const [first] = propStrips(MILL, art);
    const { width } = sprite(art.name);
    const mirrored = art.name.endsWith('-x') !== art.flip;
    this.wheel.setData('x', mirrored);
    const left = first.x - first.sx;
    this.wheel.setPosition(left + (mirrored ? width - AXLE[0] : AXLE[0]), first.y + AXLE[1] - this.host.lift(MILL.x, MILL.y + MILL.d - 1)).setDepth(areaDepth(MILL.x, MILL.y, MILL.w, MILL.d) + 5);
  }

  private turnWheel(now: number) {
    const { wheel } = this;
    if (!wheel?.visible) return;
    const step = Math.floor(now / WHEEL_MS) % 8;
    if (step === this.wheelStep || !this.host.seen(wheel.x, wheel.y)) return;
    this.wheelStep = step;
    wheel.setTexture(this.host.texture(`city/rg-wheel-${wheel.getData('x') ? 'x-' : ''}${step}` as SpriteName));
  }

  /** 정자의 지붕과 앞 기둥: 안에 선 사람보다 앞, 정자 앞에 선 사람보다 뒤 */
  private setRoof() {
    if (!this.roof) {
      this.roof = this.host.scene.add.image(0, 0, this.host.texture('city/rg-gazebo-top' as SpriteName)).setOrigin(0.5, 1);
      this.host.keep(this.roof);
    }
    const [x, y] = GAZEBO;
    const at = gridToWorld(x + 2, y + 2);
    this.roof.setPosition(at.x, at.y + 32 - this.host.lift(x, y)).setDepth(areaDepth(x, y, 4, 4) - 5);
  }

  /** 내가 정자 안에 있으면 지붕을 옅게 한다. */
  private fadeRoof() {
    const { x, y } = this.host.here();
    const alpha = x >= GAZEBO[0] && y >= GAZEBO[1] && x < GAZEBO[0] + 4 && y < GAZEBO[1] + 4 ? 0.35 : 1;
    if (this.roof && this.roof.alpha !== alpha) this.roof.setAlpha(alpha);
  }

  private setCarts() {
    const { scene, keep, texture, lift } = this.host;
    if (!this.shuts.length)
      this.shuts = NIGHT_CARTS.map(() => {
        const image = scene.add.image(0, 0, texture('city/rg-shut' as SpriteName)).setOrigin(0.5, 1).setVisible(false);
        keep(image);
        return image;
      });
    NIGHT_CARTS.forEach(([x, y], i) => {
      const art = propArt('city/rg-shut' as SpriteName, 2, 1);
      const corner = Math.max(...[[0, 0], [2, 0], [0, 1], [2, 1]].map(([i, j]) => gridToWorld(x + i, y + j).y));
      this.shuts[i].setTexture(texture(art.name)).setFlipX(art.flip).setPosition(gridToWorld(x + 1, y + 0.5).x, corner - lift(x, y)).setDepth(areaDepth(x, y, 2, 1) + 0.5);
    });
  }

  private setShut(shut: boolean) {
    if (shut === this.shut) return;
    this.shut = shut;
    for (const image of this.shuts) image.setVisible(shut);
  }

  /** 아무도 타지 않은 유람선을 부두에 매어 둔다. */
  private moor() {
    this.ferry = this.host.ferry();
    if (this.ferry) this.host.cover(this.ferry.parts);
    this.ferry?.place(0);
    this.moored = -1;
  }

  private sail() {
    this.fadeRoof();
    const { ferry } = this;
    if (!ferry) return;
    const away = this.host.sailing();
    // 화면 밖에서는 자리만 잡히므로, 처음 보일 때 방향과 바퀴를 맞춘다.
    if (!away && this.moored !== viewTurn() && this.host.seen(ferry.car.x, ferry.car.y)) {
      this.moored = viewTurn();
      ferry.place(0);
    }
    if (ferry.car.visible !== away) return;
    for (const part of ferry.parts) part.setVisible(!away);
  }

  // ───────── 음악 분수 ─────────

  private setJets() {
    const { scene, keep, above } = this.host;
    if (!scene.textures.exists(JET)) drawJets(scene);
    const make = (n: number) => {
      const water = scene.add.image(0, 0, JET, '0').setOrigin(0.5, 0).setVisible(false);
      const light = scene.add.image(0, 0, JET, '0').setOrigin(0.5, 0).setVisible(false).setBlendMode('ADD').setDepth(above);
      keep(water);
      keep(light);
      return { water, light, x: 0, y: 0, n };
    };
    this.jets = Array.from({ length: 13 }, (_, n) => make(n));
    this.foam = scene.add.image(0, 0, JET, 'foam').setVisible(false);
    keep(this.foam);
    this.placeJets();
  }

  private placeJets() {
    const c = gridToWorld(FOUNTAIN[0], FOUNTAIN[1]);
    for (const jet of this.jets) {
      const a = ((jet.n * 30 + 15) * Math.PI) / 180;
      jet.x = Math.round(c.x + (jet.n < 12 ? Math.cos(a) * RING[0] : 0));
      jet.y = Math.round(c.y - RING_UP + (jet.n < 12 ? Math.sin(a) * RING[1] : 6));
      // 고리 그림의 어느 조각보다도 앞에 두되, 물줄기끼리는 화면 위의 것이 뒤다.
      jet.water.setDepth(areaDepth(55, 36, 7, 7) + 2 + (jet.y - c.y + 60) * 0.02);
    }
    this.foam?.setPosition(c.x, c.y - 4).setDepth(depthOf(55, 36) - 4);
  }

  private hush() {
    if (!this.singing) return;
    this.singing = false;
    this.host.song(null);
  }

  private play(now: number) {
    const past = fountainMs(now);
    if (past < 0) {
      if (this.foam?.visible) for (const image of [this.foam, ...this.jets.flatMap(({ water, light }) => [water, light])]) image.setVisible(false);
      this.hush();
      return;
    }
    const me = this.host.here();
    const near = Math.hypot(me.x - FOUNTAIN[0], me.y - FOUNTAIN[1]) < HEAR && past < SHOW_MS - 2500;
    if (near !== this.singing) {
      this.singing = near;
      // 곡을 다 받은 때의 자리에서 튼다. 느린 자리에서도 물줄기와 어긋나지 않게 그때의 시각을 다시 본다.
      const lag = now - performance.now();
      this.host.song(near ? () => fountainMs(performance.now() + lag) / 1000 : null);
    }
    if (!this.foam) return;
    const c = gridToWorld(FOUNTAIN[0], FOUNTAIN[1]);
    if (!this.host.seen(c.x, c.y)) return;
    const seconds = past / 1000;
    // 처음과 끝에는 물이 천천히 오르고 잦아든다.
    const ease = Math.min(1, seconds / 2.5, (SHOW_MS - past) / 3000);
    const glow = this.host.glow();
    const frame = Math.floor(now / 90) % JET_FRAMES;
    const mood = Math.floor(seconds / 6);
    this.foam.setVisible(true).setAlpha(0.55 + 0.35 * ease).setFlipX(frame % 2 === 0);
    for (const jet of this.jets) {
      const { n, water, light } = jet;
      const band = n === 12 ? 0 : n % 2 ? 1 : 2;
      // 고리의 물줄기는 가운데에서 양쪽으로 조금씩 늦게 따라가 물결처럼 보인다.
      const beat = songAt(seconds - (n < 12 ? Math.abs(6 - n) * 0.05 : 0), band);
      const high = Math.max(4, Math.round((n === 12 ? 34 + 84 * beat : 12 + 62 * beat) * ease));
      const name = String((frame + n) % JET_FRAMES);
      for (const image of [water, light]) {
        if (image.frame.name !== name) image.setFrame(name, false, false);
        image.setCrop(0, 0, JET_W, high).setPosition(jet.x, jet.y - high);
      }
      if (!water.visible) water.setVisible(true);
      light.setVisible(glow > 0.05);
      const color = COLORS[(mood + (n < 12 ? n % 3 : 1)) % COLORS.length];
      if (glow > 0.05) {
        light.setAlpha(glow * 0.6).setTint(color);
        water.setTint(color);
      } else if (water.isTinted) water.clearTint();
    }
  }

  // ───────── 두루미 ─────────

  private setCranes() {
    const { scene, keep, texture } = this.host;
    const name = texture(CRANE as SpriteName);
    const sheet = scene.textures.get(name);
    if (!sheet.has('c0')) for (let i = 0; i < 6; i++) sheet.add(`c${i}`, 0, i * 36, 0, 36, 36);
    this.cranes = CRANES.map(() => {
      const image = scene.add.image(0, 0, name, 'c0').setOrigin(0.5, 1);
      keep(image);
      return { image, left: -1, pose: -1 };
    });
  }

  private flock(now: number) {
    const people = this.host.people();
    this.cranes.forEach((crane, i) => {
      const { image } = crane;
      const [hx, hy] = CRANES[i];
      if (crane.left >= 0) {
        const q = (now - crane.left) / FLY_MS;
        if (q < 1) return this.fly(image, i, hx, hy, q, now);
        crane.left = -1;
        crane.pose = -1;
      }
      const at = gridToWorld(hx, hy);
      if (!this.host.seen(at.x, at.y)) return;
      if (people.some((p) => Math.max(Math.abs(p.x + 0.5 - hx), Math.abs(p.y + 0.5 - hy)) <= SHY)) {
        crane.left = now;
        return;
      }
      // 땅에서는 여덟 초에 한 번 몇 걸음 옮기고 물을 쫀다.
      const clock = now + i * 1700;
      const slot = Math.floor(clock / 8000);
      const past = clock % 8000;
      const spot = (n: number) => (hash(n * 5 + i) < 0.4 ? 0 : hash(n * 9 + i) - 0.5) * 1.3;
      const [from, to] = [spot(slot - 1), spot(slot)];
      const walk = past < 1800 && from !== to;
      const pose = walk ? 2 + (Math.floor(past / 220) % 2) : hash(Math.floor(clock / 900) + i * 31) < 0.4 ? 1 : 0;
      if (!walk && pose === crane.pose) return;
      crane.pose = pose;
      const x = hx + from + (to - from) * Math.min(1, past / 1800);
      const p = gridToWorld(x, hy);
      image.setFrame(`c${pose}`, false, false).setFlipX(gridToWorld(x + (to - from), hy).x > p.x).setAngle(0).setPosition(Math.round(p.x), Math.round(p.y) + 2).setDepth(depthOf(Math.floor(x), Math.floor(hy)) + 1);
    });
  }

  private fly(image: Image, i: number, hx: number, hy: number, q: number, now: number) {
    const [cx, cy, rx, ry] = LOOP;
    const a0 = Math.atan2((hy - cy) / ry, (hx - cx) / rx);
    const far = Math.hypot((hx - cx) / rx, (hy - cy) / ry);
    const at = (s: number) => {
      const turn = a0 + 2 * Math.PI * s * s * (3 - 2 * s);
      const k = far + (1 - far + (i % 3) * 0.09) * Math.sin(Math.PI * s);
      const p = gridToWorld(cx + Math.cos(turn) * rx * k, cy + Math.sin(turn) * ry * k);
      return { x: p.x, y: p.y - 104 * Math.sin(Math.PI * s) ** 0.6 };
    };
    const p = at(q);
    if (!this.host.seen(p.x, p.y)) {
      image.setPosition(p.x, p.y);
      return;
    }
    const next = at(Math.min(1, q + 0.004));
    const beat = Math.floor((now + i * 90) / 170) % 6;
    image.setFrame(`c${beat === 5 ? 4 : beat % 2 ? 5 : 4}`, false, false).setFlipX(next.x > p.x).setPosition(Math.round(p.x), Math.round(p.y)).setDepth(q > 0.03 && q < 0.97 ? 40_004 + i * 0.1 : depthOf(Math.floor(hx), Math.floor(hy)) + 1);
  }

  // ───────── 떠내려가는 등불 ─────────

  /** 오늘 밤 띄운 등불들. 나중에 띄운 서른 개까지만 그린다. */
  setLanterns(all: readonly Lantern[]) {
    if (this.map !== 'river') return;
    const list = [...all].sort((a, b) => b.at - a.at).slice(0, MOST);
    const old = new Map(this.lanterns.map((l) => [l.data.id, l]));
    this.lanterns = list.map((data) => {
      const known = old.get(data.id);
      if (known) {
        old.delete(data.id);
        known.data = data;
        known.image.setTexture(this.host.texture(`city/rg-lantern-${LANTERNS[data.tint]}` as SpriteName));
        known.light.setTint(LANTERN_GLOWS[data.tint]);
        return known;
      }
      const { scene, keep, texture, above } = this.host;
      if (!scene.textures.exists(JET)) drawJets(scene);
      const image = scene.add.image(0, 0, texture(`city/rg-lantern-${LANTERNS[data.tint]}` as SpriteName)).setOrigin(0.5, 0.72).setVisible(false);
      const light = scene.add.image(0, 0, JET, 'halo').setBlendMode('ADD').setTint(LANTERN_GLOWS[data.tint]).setDepth(above).setVisible(false);
      keep(image);
      keep(light);
      return { data, image, light };
    });
    for (const { image, light } of old.values()) {
      image.destroy();
      light.destroy();
    }
  }

  private drift(now: number) {
    const on = lanternTime(now);
    const glow = this.host.glow();
    const me = this.host.here();
    let close: { name: string; x: number; y: number; far: number } | null = null;
    for (const { data, image, light } of this.lanterns) {
      const seed = data.at % 9973;
      const [x, y] = lanternAt(now - data.at, seed);
      const p = gridToWorld(x, y);
      const seen = on && now >= data.at && this.host.seen(p.x, p.y);
      if (image.visible !== seen) image.setVisible(seen);
      if (!seen) {
        if (light.visible) light.setVisible(false);
        continue;
      }
      const [cx, cy] = [Math.floor(x), Math.floor(y)];
      const { bridged, under } = x > 25 && x < 39 ? this.waterAt(cx, cy) : DRY;
      const own = depthOf(cx, cy) + (bridged ? -8.5 : 1);
      const bob = Math.sin(now / 900 + seed) > 0 ? 1 : 0;
      const alpha = Math.max(0, Math.min(1, x + 3, 95 - x));
      image.setPosition(Math.round(p.x), Math.round(p.y) + bob).setDepth(under === undefined ? own : Math.min(own, under)).setAlpha(alpha);
      // 다리와 탑 뒤에서는 빛이 그 위로 비치지 않게 끈다.
      const shine = glow > 0.05 && (x < 26.5 || x > 36.5);
      if (light.visible !== shine) light.setVisible(shine);
      if (shine) light.setPosition(image.x, image.y - 4).setAlpha(glow * alpha * 0.85);
      const far = Math.hypot(x - me.x - 0.5, y - me.y - 0.5);
      if (far < 4 && (!close || far < close.far)) close = { name: data.name, x: image.x, y: image.y - 18, far };
    }
    const name = close?.name ?? '';
    if (close) this.host.label(close.name, close.x, close.y);
    else if (this.named) this.host.label(null, 0, 0);
    this.named = name;
  }

  /** 다리 둘레의 깊이는 칸마다 한 번만 묻는다(둘레 81칸을 보는 셈이라). 방향이 바뀌면 비운다 */
  private waterAt(x: number, y: number) {
    const key = x * 100 + y;
    let known = this.waters.get(key);
    if (!known) this.waters.set(key, (known = this.host.water(x, y)));
    return known;
  }

  // ───────── 연과 물수제비 ─────────

  /** 연을 옮긴다. hand는 줄을 쥔 자리(월드 px), up은 오른 만큼(0~1), kind는 연 셋 가운데 하나. null이면 거둔다 */
  kite(id: string, kind: number, hand: { x: number; y: number } | null, up: number, now: number) {
    let kite = this.kites.get(id);
    if (!hand || this.map !== 'river') {
      if (!kite) return;
      kite.image.destroy();
      kite.line.destroy();
      this.kites.delete(id);
      return;
    }
    if (!kite) {
      const { scene, texture, keep } = this.host;
      const image = scene.add.image(0, 0, texture(`city/rg-kite-${'abc'[kind] ?? 'a'}` as SpriteName)).setOrigin(0.5, 0.3).setDepth(40_006);
      keep(image);
      kite = { image, line: scene.add.graphics().setDepth(40_005), up };
      this.kites.set(id, kite);
    }
    const { image, line } = kite;
    // 바람은 강 쪽에서 오른쪽 위로 분다. 높이 오를수록 멀리 간다.
    const sway = Math.sin(now / 1300 + kind * 2) * (4 + up * 9);
    const x = Math.round(hand.x + 16 + up * 64 + sway);
    const y = Math.round(hand.y - 14 - up * 120 + Math.cos(now / 900 + kind) * (2 + up * 5));
    image.setPosition(x, y).setAngle(Math.sin(now / 1300 + kind * 2 + 0.8) * 9);
    line.clear();
    if (!this.host.seen(x, y) && !this.host.seen(hand.x, hand.y)) return;
    line.lineStyle(1, 0xf4efe2, 0.8).beginPath().moveTo(hand.x, hand.y);
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      line.lineTo(hand.x + (x - hand.x) * t, hand.y + (y - hand.y) * t + 22 * t * (1 - t));
    }
    line.strokePath();
  }

  /** 물수제비: 물가의 칸에서 강 쪽(+y)으로 hops번 튄다. 다 가라앉을 때까지 걸리는 때(ms)를 돌려준다 */
  skip(from: readonly [number, number], hops: number, now: number) {
    if (this.map !== 'river') return 0;
    const { scene, keep } = this.host;
    if (!scene.textures.exists(JET)) drawJets(scene);
    const image = scene.add.image(0, 0, JET, 'stone');
    keep(image);
    const list: Stone['hops'] = [];
    let t = 420;
    let y = 2.2;
    for (let i = 0; i < hops; i++) {
      list.push({ t, y });
      const step = 1.7 - i * 0.12;
      y += step;
      t += 130 + step * 110;
    }
    this.stones.push({ born: now, from, hops: list, end: t + 900, image, rings: [] });
    return t + 900;
  }

  private skipStones(now: number) {
    this.stones = this.stones.filter((stone) => {
      const past = now - stone.born;
      const { hops, from, image, rings } = stone;
      if (past > stone.end) {
        for (const each of [image, ...rings]) each.destroy();
        return false;
      }
      const next = hops.findIndex((hop) => past < hop.t);
      if (next < 0) image.setVisible(false);
      else {
        const a = next ? hops[next - 1] : { t: 0, y: 0 };
        const b = hops[next];
        const k = (past - a.t) / (b.t - a.t);
        const y = from[1] + 0.5 + a.y + (b.y - a.y) * k;
        const p = gridToWorld(from[0] + 0.5, y);
        const high = next ? 4 * k * (1 - k) * Math.max(4, 13 - next) : 15 * (1 - k * k);
        image.setPosition(Math.round(p.x), Math.round(p.y - high)).setDepth(depthOf(Math.floor(from[0]), Math.floor(y)) + 2);
      }
      hops.forEach((hop, i) => {
        const age = past - hop.t;
        if (age < 0) return;
        let ring = rings[i];
        if (!ring) {
          const p = gridToWorld(from[0] + 0.5, from[1] + 0.5 + hop.y);
          ring = rings[i] = this.host.scene.add.image(p.x, p.y, JET, 'ring').setDepth(depthOf(Math.floor(from[0]), Math.floor(from[1] + hop.y)) + 1);
          this.host.keep(ring);
        }
        ring.setScale(0.25 + Math.min(1, age / 800) * 0.75).setAlpha(Math.max(0, 1 - age / 850));
      });
      return true;
    });
  }

  // ───────── 때 ─────────

  /** 저녁 9시의 불꽃: 놀이공원이 있는 북쪽 하늘. 북쪽이 화면 위로 오지 않는 방향에서는 보이지 않는다. */
  private bang(now: number) {
    const past = dayMs(now) - 21 * HOUR_MS;
    if (past < 0 || past >= SHOW_MS + 1000) return;
    this.works ??= new Fireworks(this.host, () => {
      const o = gridToWorld(46, 0);
      const north = gridToWorld(46, -8);
      if (north.y > o.y) return null;
      const view = this.host.scene.cameras.main.worldView;
      const x = Math.max(view.centerX - view.width * 0.25, Math.min(view.centerX + view.width * 0.25, north.x));
      return { x, y: Math.max(north.y, view.top + Math.min(330, view.height * 0.55)) };
    });
    this.works.update(now);
  }

  /** 5시부터 꺼 두었다가 6시에 다리에서 바깥으로 켠다(downTown.ts와 같은 얼개). 다른 때는 견주기만 한다. */
  private dusk(now: number) {
    const day = dayMs(now);
    const hour = Math.floor(day / HOUR_MS);
    const past = day % HOUR_MS;
    const lit = hour === DUSK_HOUR && past < SPREAD_MS ? past : hour === DUSK_HOUR - 1 ? 0 : SPREAD_MS;
    const spread = Math.floor((lit / SPREAD_MS) * SPREAD_STEPS);
    if (spread === this.spread) return;
    this.spread = spread;
    const reach = spread === SPREAD_STEPS ? Infinity : (spread / SPREAD_STEPS) * FARTHEST;
    this.host.power((x, y) => (Math.hypot(x - BRIDGE[0], y - BRIDGE[1]) < reach ? 1 : 0));
  }

  // ───────── 방앗간 안 ─────────

  /** 벽 앞의 톱니 둘: 16px 띠로 잘라 띠마다 그 칸의 깊이로 놓는다(downTown.ts mesh와 같은 셈). */
  private mesh() {
    const { scene } = this.host;
    const texture = scene.textures.get(this.host.texture(GEARS));
    const strips = Math.ceil(GEAR_W / 16);
    if (!texture.has('0|0')) for (let n = 0; n < 8; n++) for (let i = 0; i < strips; i++) texture.add(`${n}|${i}`, 0, (n % 4) * GEAR_W + i * 16, Math.floor(n / 4) * GEAR_H, 16, GEAR_H);
    for (const image of this.gears) image.destroy();
    const [cx, cy] = GEAR_AT;
    const o = gridToWorld(cx, cy);
    const along = gridToWorld(cx + 1, cy);
    const side = Math.sign(along.x - o.x);
    const flip = side !== Math.sign(along.y - o.y);
    this.back = viewTurn() === 1 || viewTurn() === 2;
    this.gears = Array.from({ length: strips }, (_, i) => {
      const from = i * 16 - GEAR_W / 2;
      const left = flip ? -from - 16 : from;
      const cell = Math.floor(cx + ((left + 8) / 16) * side);
      const image = scene.add.image(o.x + left, o.y - GEAR_UP - GEAR_W / 4, texture.key, `0|${i}`).setOrigin(0, 0).setFlipX(flip).setDepth(depthOf(cell, Math.floor(cy)) + 0.4);
      this.host.keep(image);
      return image;
    });
    this.gearStep = -1;
  }

  private turnGears(now: number) {
    const step = Math.floor(now / WHEEL_MS) % 8;
    if (step === this.gearStep) return;
    this.gearStep = step;
    this.gears.forEach((image, i) => image.setFrame(`${this.back ? 7 - step : step}|${i}`, false, false));
  }

  /** 지금 강변의 곡이 흐르는지(시험용) */
  get song() {
    return this.singing ? RIVER_SONG : null;
  }
}

/** 물줄기 네 장, 물거품, 물결 고리, 돌, 등불의 빛을 한 장에 그린다. */
function drawJets(scene: Phaser.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 190;
  const ctx = canvas.getContext('2d')!;
  const dot = (x: number, y: number, c: string, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  for (let f = 0; f < JET_FRAMES; f++) {
    const left = f * JET_W;
    const mid = left + 8;
    for (let y = 0; y < JET_H; y++) {
      const wide = y < 3 ? 1 + y : y < 16 ? 4 - (y - 3) * 0.09 : Math.max(1.4, 2.9 - y * 0.013);
      for (let x = -6; x <= 6; x++) {
        const n = hash(x * 13 + (y + f * 29) * 7.7);
        if (Math.abs(x) <= wide) {
          if (n < 0.06 && y > 6) continue;
          dot(mid + x, y, Math.abs(x) < wide * 0.45 ? '#ffffff' : n > 0.5 ? '#d8f1f8' : '#a9d9e8');
        } else if (y < 46 && Math.abs(x) <= wide + 2 + y * 0.09 && n > 0.86 + y * 0.002) dot(mid + x, y, '#e6f7fb');
      }
    }
  }
  // 물거품: 고리 안쪽의 흰 물살
  for (let y = -22; y < 22; y++)
    for (let x = -46; x < 46; x++) {
      const r = Math.hypot(x / 46, y / 22);
      const n = hash((x >> 1) * 3.1 + y * 17.3);
      if (r < 1 && n > 0.45 + r * 0.45) dot(120 + x, 30 + y, n > 0.85 ? 'rgba(255,255,255,.9)' : 'rgba(214,240,246,.6)');
    }
  ctx.strokeStyle = 'rgba(240,250,252,.95)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(120, 76, 21, 10, 0, 0, Math.PI * 2);
  ctx.stroke();
  dot(156, 70, '#5a5650', 5, 3);
  dot(157, 69, '#8b867c', 3, 2);
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 24);
  halo.addColorStop(0, 'rgba(255,255,255,.95)');
  halo.addColorStop(0.3, 'rgba(255,255,255,.4)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.translate(210, 70);
  ctx.scale(1, 0.7);
  ctx.fillStyle = halo;
  ctx.fillRect(-24, -24, 48, 48);
  ctx.restore();
  const texture = scene.textures.addCanvas(JET, canvas)!;
  for (let f = 0; f < JET_FRAMES; f++) texture.add(String(f), 0, f * JET_W, 0, JET_W, JET_H);
  texture.add('foam', 0, 74, 8, 92, 44);
  texture.add('ring', 0, 96, 64, 48, 24);
  texture.add('stone', 0, 156, 69, 5, 4);
  texture.add('halo', 0, 186, 53, 48, 34);
}
