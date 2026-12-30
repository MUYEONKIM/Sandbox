import Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { HUB } from '../art/downLook';
import { depthOf, gridToWorld } from '../iso';

/**
 * 번화가의 전차 둘(2026-12-30). 하나는 동서, 하나는 남북 큰길을 오가고 둥근 교차로에서는 시계탑의 오른쪽으로 반 바퀴 돈다.
 * 어디 있는지는 서버 시각만으로 셈해서 누구 화면에서나 같은 자리다. 선로에 사람이 있어도 막지 않고 전차가 옅어진다.
 * 타는 곳은 맵 자료의 rides(id가 HALTS의 이름)이고, 타면 다음 정류장에서 내린다(cityTransit.ts due).
 */
export interface TramHost {
  scene: Phaser.Scene;
  texture(name: SpriteName): string;
  keep(image: Phaser.GameObjects.Image): void;
  now(): number;
  /** 이 점(월드 px)이 화면에 걸치는지 */
  seen(x: number, y: number): boolean;
  /** 맵 위 사람들이 선 자리(칸) */
  people(): readonly { x: number; y: number }[];
  /** 밤 불빛의 진하기(0~1) */
  glow(): number;
  /** 밤 덮개 위의 깊이 */
  above: number;
  /** 정류장을 떠나는 종소리. at은 전차 자리(칸) */
  ding(at: { x: number; y: number }): void;
}

type Way = 'ew' | 'ns';
/** 정류장: 어느 길의 어디에 서는지(가운데에서 잰 칸), 내리는 칸 */
const HALTS = {
  'tram-west': { way: 'ew', a: -20.5, stand: [19, 43] },
  'tram-mid': { way: 'ew', a: 23.5, stand: [63, 43] },
  'tram-east': { way: 'ew', a: 32.5, stand: [72, 43] },
  'tram-north': { way: 'ns', a: -20.5, stand: [36, 19] },
  'tram-south': { way: 'ns', a: 35.5, stand: [36, 75] },
} as const satisfies Record<string, { way: Way; a: number; stand: readonly [number, number] }>;
type HaltId = keyof typeof HALTS;
const isHalt = (id: string): id is HaltId => Object.hasOwn(HALTS, id);

/** 한 바퀴(ms). 두 길이 같아야 교차로에서 만나지 않는다. */
const ROUND = 48_000;
/** 정류장마다 [서 있는 ms, 다음 정류장까지 가는 ms]. 늦춤(late)은 두 전차가 둥근 교차로에 함께 들어가지 않게 맞춘 값이다. */
const LINES: Record<Way, { late: number; calls: readonly (readonly [HaltId, number, number])[] }> = {
  ew: { late: 13_000, calls: [['tram-west', 5000, 11_600], ['tram-mid', 3800, 3600], ['tram-east', 5000, 3600], ['tram-mid', 3800, 11_600]] },
  ns: { late: 0, calls: [['tram-north', 10_000, 14_000], ['tram-south', 10_000, 14_000]] },
};
/** 떠나기 직전에는 타지 않고 다음 것을 기다린다. */
const DOORS_MS = 500;

/** 교차로를 도는 원의 반지름, 큰길에서 원으로 휘는 곡선의 반지름과 그 가운데까지(art/downLook.ts의 선로와 같다) */
const LOOP = 8;
const BEND = 4;
const REACH = Math.sqrt((LOOP + BEND) ** 2 - BEND ** 2);
const SWEEP = Math.acos(BEND / (LOOP + BEND));
const NEAR = Math.PI / 2 - SWEEP;
const AROUND = 2 * BEND * SWEEP + LOOP * (Math.PI - 2 * NEAR);

/** 전차 그림(tools gen_rooms.py tram): 열여섯 방향이 네 장씩 네 줄, 장 크기, 가운데 땅 점 */
const SHEET: SpriteName = 'city/dt-r-tram';
const SHEET_LIGHT: SpriteName = 'city/dt-r-tram-light';
const W = 128;
const H = 130;
const FOOT = 90;
const STRIP = 16;
const STRIPS = W / STRIP;
/** 전차 몸의 반 길이와 반 폭(칸) */
const HALF = [2.42, 0.92] as const;
const FAINT = 0.42;

interface Spot {
  x: number;
  y: number;
  /** 가는 쪽(칸) */
  dx: number;
  dy: number;
}

/** 0~1의 시간을 0~1의 길로: 천천히 떠나 고르게 가다 천천히 선다. */
const SOFT = 0.22;
function ease(q: number) {
  const v = 1 / (1 - SOFT);
  if (q < SOFT) return (v * q * q) / (2 * SOFT);
  if (q > 1 - SOFT) return 1 - (v * (1 - q) ** 2) / (2 * SOFT);
  return v * (q - SOFT / 2);
}

/** 길 way를 a0에서 a1로 갈 때 q(0~1)만큼 간 자리 */
function along(way: Way, a0: number, a1: number, q: number): Spot {
  const h = Math.sign(a1 - a0);
  const from = h * a0;
  const to = h * a1;
  const round = from < -REACH && to > REACH;
  let s = q * (to - from + (round ? AROUND - 2 * REACH : 0));
  // u는 가는 쪽, v는 그 오른쪽, turn은 가는 쪽에서 오른쪽으로 튼 각
  let [u, v, turn] = [from + s, 0, 0];
  if (round && s > -REACH - from) {
    s -= -REACH - from;
    if (s < BEND * SWEEP) {
      turn = s / BEND;
      [u, v] = [-REACH + BEND * Math.sin(turn), BEND - BEND * Math.cos(turn)];
    } else if (s < AROUND - BEND * SWEEP) {
      const t = NEAR + (s - BEND * SWEEP) / LOOP;
      [u, v, turn] = [-LOOP * Math.cos(t), LOOP * Math.sin(t), Math.PI / 2 - t];
    } else if (s < AROUND) {
      const t = (AROUND - s) / BEND;
      [u, v, turn] = [REACH - BEND * Math.sin(t), BEND - BEND * Math.cos(t), -t];
    } else u = REACH + s - AROUND;
  }
  const [fx, fy] = way === 'ew' ? [h, 0] : [0, h];
  const [c, k] = [Math.cos(turn), Math.sin(turn)];
  return { x: HUB + fx * u - fy * v, y: HUB + fy * u + fx * v, dx: fx * c - fy * k, dy: fy * c + fx * k };
}

const local = (way: Way, now: number) => (((now - LINES[way].late) % ROUND) + ROUND) % ROUND;

/** 지금 전차가 있는 자리와, 몇 번째 정류장을 떠났거나 서 있는지(짝수는 서 있음) */
export function tramAt(way: Way, now: number): Spot & { step: number; doors: number } {
  const { calls } = LINES[way];
  let t = local(way, now);
  for (let i = 0; ; i++) {
    const [halt, wait, run] = calls[i];
    const a = HALTS[halt].a;
    const next = HALTS[calls[(i + 1) % calls.length][0]].a;
    if (t < wait) {
      const before = HALTS[calls[(i + calls.length - 1) % calls.length][0]].a;
      // 끝 정류장에서는 반쯤 쉬었을 때 앞뒤가 바뀐다.
      const doors = Math.min(1, t / 350, (wait - t) / DOORS_MS);
      return { ...(t < wait / 2 ? along(way, before, a, 1) : along(way, a, next, 0)), step: i * 2, doors };
    }
    t -= wait;
    if (t < run) return { ...along(way, a, next, ease(t / run)), step: i * 2 + 1, doors: 0 };
    t -= run;
  }
}

/** 정류장 halt에서 지금 탈 수 있으면 다음 정류장에 닿기까지의 ms와 내리는 칸, 아니면 다음 전차가 올 때까지의 ms */
export function tramDue(halt: string, now: number): { ms: number; at: readonly [number, number] } | { wait: number } | undefined {
  if (!isHalt(halt)) return undefined;
  const { way } = HALTS[halt];
  const { calls } = LINES[way];
  const t = local(way, now);
  let soonest = Infinity;
  let start = 0;
  for (let i = 0; i < calls.length; i++) {
    const [name, wait, run] = calls[i];
    if (name === halt) {
      if (t >= start && t < start + wait - DOORS_MS) return { ms: start + wait + run - t, at: HALTS[calls[(i + 1) % calls.length][0]].stand };
      soonest = Math.min(soonest, (start - t + ROUND) % ROUND);
    }
    start += wait + run;
  }
  return { wait: soonest };
}

class Tram {
  private strips: Phaser.GameObjects.Image[] = [];
  private light?: Phaser.GameObjects.Image;
  private n = -1;
  private alpha = 1;
  private step = -1;
  shown = false;
  at: Spot = { x: 0, y: 0, dx: 1, dy: 0 };
  world = { x: 0, y: 0 };

  constructor(private readonly host: TramHost, private readonly way: Way) {}

  clear() {
    this.strips = [];
    this.light = undefined;
    this.n = this.step = -1;
    this.shown = false;
  }

  relayout() {
    this.n = -1;
  }

  move(now: number) {
    const at = tramAt(this.way, now);
    this.at = at;
    const p = gridToWorld(at.x, at.y);
    this.world = { x: Math.round(p.x), y: Math.round(p.y) };
    if (at.step !== this.step) {
      if (this.step >= 0 && at.step % 2) this.host.ding(at);
      this.step = at.step;
    }
  }

  private make() {
    const { scene } = this.host;
    const sheet = scene.textures.get(this.host.texture(SHEET));
    if (!sheet.has('0|0')) for (let n = 0; n < 16; n++) for (let i = 0; i < STRIPS; i++) sheet.add(`${n}|${i}`, 0, (n % 4) * W + i * STRIP, (n >> 2) * H, STRIP, H);
    this.strips = Array.from({ length: STRIPS }, (_, i) => scene.add.image(0, 0, sheet.key, `0|${i}`).setOrigin(0, 0));
    const lights = scene.textures.get(this.host.texture(SHEET_LIGHT));
    if (!lights.has('n0')) for (let n = 0; n < 16; n++) lights.add(`n${n}`, 0, (n % 4) * W, (n >> 2) * H, W, H);
    this.light = scene.add.image(0, 0, lights.key, 'n0').setOrigin(0, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.host.above);
    for (const image of [...this.strips, this.light]) this.host.keep(image);
  }

  draw() {
    const { x, y } = this.world;
    if (!this.host.seen(x, y)) {
      if (this.shown) for (const image of [...this.strips, this.light!]) image.setVisible(false);
      this.shown = false;
      return;
    }
    if (!this.strips.length) this.make();
    const { at, strips } = this;
    // 화면에서 가는 쪽(보는 방향으로 돌린 칸)
    const o = gridToWorld(at.x, at.y);
    const e = gridToWorld(at.x + at.dx, at.y + at.dy);
    const [across, down] = [(e.x - o.x) / 16, (e.y - o.y) / 8];
    const n = Math.round(Math.atan2(down - across, down + across) / (Math.PI / 8)) & 15;
    const turned = n !== this.n;
    this.n = n;
    const [long, wide] = HALF;
    const close = this.host.people().some((p) => {
      const [px, py] = [p.x + 0.5 - at.x, p.y + 0.5 - at.y];
      return Math.abs(px * at.dx + py * at.dy) < long + 0.4 && Math.abs(py * at.dx - px * at.dy) < wide + 0.4;
    });
    const goal = close ? FAINT : 1;
    if (this.alpha !== goal) this.alpha = Math.abs(goal - this.alpha) < 0.06 ? goal : this.alpha + Math.sign(goal - this.alpha) * 0.05;
    for (let i = 0; i < STRIPS; i++) {
      const image = strips[i];
      if (turned) image.setFrame(`${n}|${i}`, false, false);
      // 이 띠가 덮는 몸의 자리: 그 칸에 선 것처럼 앞뒤를 매긴다.
      const l = Math.abs(across) < 0.3 ? 0 : Math.max(-long, Math.min(long, (i * STRIP + STRIP / 2 - W / 2) / 16 / across));
      image.setPosition(x - W / 2 + i * STRIP, y - FOOT).setDepth(depthOf(at.x + at.dx * l - 0.5, at.y + at.dy * l - 0.5) + 0.5).setAlpha(this.alpha);
      if (!this.shown) image.setVisible(true);
    }
    const glow = this.host.glow() * this.alpha;
    const light = this.light!;
    light.setVisible(glow > 0);
    if (glow > 0) light.setFrame(`n${n}`, false, false).setPosition(x - W / 2, y - FOOT).setAlpha(glow * 0.75);
    this.shown = true;
  }
}

export class Trams {
  private readonly all: Record<Way, Tram>;
  private frame = -1;
  private on = false;

  constructor(private readonly host: TramHost) {
    this.all = { ew: new Tram(host, 'ew'), ns: new Tram(host, 'ns') };
  }

  enter() {
    this.on = true;
  }

  leave() {
    this.on = false;
    this.all.ew.clear();
    this.all.ns.clear();
  }

  relayout() {
    this.all.ew.relayout();
    this.all.ns.relayout();
  }

  /** 한 프레임에 한 번만 옮긴다: 탄 사람의 화면과 전차 그림이 같은 자리를 쓴다. */
  private move() {
    const { frame } = this.host.scene.game.loop;
    if (frame === this.frame) return;
    this.frame = frame;
    const now = this.host.now();
    this.all.ew.move(now);
    this.all.ns.move(now);
  }

  update() {
    if (!this.on) return;
    this.move();
    this.all.ew.draw();
    this.all.ns.draw();
  }

  /** 탄 사람의 화면이 따라갈 점. 전차 정류장이 아니면 null */
  spot(halt: string) {
    if (!this.on || !isHalt(halt)) return null;
    this.move();
    const { world, at } = this.all[HALTS[halt].way];
    return { x: world.x, y: world.y - 24, depth: depthOf(at.x, at.y), flip: false };
  }
}
