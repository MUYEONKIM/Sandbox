import type Phaser from 'phaser';
import type { SpriteName } from '../art/sprites';
import { depthOf, gridToWorld, viewDir, viewTurn } from '../iso';
import { sound } from '../sound/engine';
import { CITY_ROOMS, ROOM_AT } from './cityRooms';
import { openPickList } from './cityTransit';
import type { DayPhase } from './daylight';
import type { PlaySpot } from './plays';
import { loadRoofView, RoofView } from './roofView';

/**
 * 백화점 네 층과 옥상에서 움직이는 것(2026-12-30, rooms/store.ts): 에스컬레이터의 디딤판, 분수 위 샹들리에, 장난감 기차, 손님과 직원, 누르면 일어나는 일.
 * 칸은 모두 방 안쪽 칸이고 맵 칸은 +15다. 화면 밖의 것은 셈하지 않고, 바뀐 장만 다시 건다.
 */
export interface StoreHost {
  scene: Phaser.Scene;
  texture(name: SpriteName): string;
  keep(image: Phaser.GameObjects.Image): void;
  now(): number;
  seen(x: number, y: number): boolean;
  guestAtlas(): string;
  night(): boolean;
  phase(): DayPhase;
  /** 밤 덮개 위의 깊이 */
  above: number;
  here(): { x: number; y: number };
  /** 나를 그 쪽으로 돌려세운다(보기 방향이 아니라 맵 방향) */
  face(dx: number, dy: number): void;
  eat(food: string): void;
  /** 이 자리에서만 입어 보는 옷(기본 캐릭터 번호). null이면 내 옷으로 돌아온다 */
  wear(preset: number | null): void;
  looks(): number;
}

type Image = Phaser.GameObjects.Image;
type Graphics = Phaser.GameObjects.Graphics;
type Cell = readonly [x: number, y: number];

const world = (x: number, y: number) => gridToWorld(ROOM_AT + x, ROOM_AT + y);
const depth = (x: number, y: number) => depthOf(ROOM_AT + x, ROOM_AT + y);

/** 에스컬레이터 그림(tools gen_store.py): 가로 네 장이 디딤판이 도는 장, 다섯째가 사람 앞에 서는 판. 세로는 화면 방향 */
const ESC = { up: { sprite: 'city/st-r-esc-up', w: 180, h: 180, top: 92 }, down: { sprite: 'city/st-r-esc-dn', w: 180, h: 112, top: 24 } } as const;
const ESC_LONG = 9;
const ESC_FRAMES = 4;
const ESC_MS = 110;
/** 한 층의 높이(px)와 타고 가는 시간 */
const RISE = 66;
export const ESC_RIDE_MS = 3400;

/** 밟으면 저절로 실려 가는 칸: 끝 칸과 때마다의 높이(px), 흐려지는 만큼. 에스컬레이터가 아니면 null */
export function escalatorRide(map: string, tile: { x: number; y: number }) {
  for (const { kind, x, y } of CITY_ROOMS[map]?.escalators ?? []) {
    const on = kind === 'up' ? { x: x + 8, y } : { x, y: y + 1 };
    if (tile.x !== ROOM_AT + on.x || tile.y !== ROOM_AT + on.y) continue;
    const sign = kind === 'up' ? 1 : -1;
    return {
      to: { x: ROOM_AT + (kind === 'up' ? x : x + 8), y: tile.y },
      lift: (t: number) => sign * RISE * Math.min(1, Math.max(0, (t * 8 - 0.5) / 7)),
      // 내려갈 때는 바닥 아래로 잠기며 사라진다
      alpha: (t: number) => (kind === 'up' ? 1 : Math.max(0, Math.min(1, (0.5 - t) / 0.2))),
      ms: ESC_RIDE_MS,
      leave: kind === 'up' ? 0.8 : 0.42,
    };
  }
  return null;
}

/** 걸어 다니는 손님: 지나는 칸들을 오가며 끝마다 look 쪽을 보고 잠깐 선다. 서 있는 직원은 칸 하나와 보는 쪽 */
interface Walker {
  who: number;
  path: readonly Cell[];
  look?: Cell;
}
export const PEOPLE: Readonly<Record<string, readonly Walker[]>> = {
  down_depart: [
    { who: 0, path: [[2, 2], [10, 2]], look: [0, -1] }, { who: 1, path: [[29, 16], [38, 16]] }, { who: 2, path: [[12, 11], [12, 20]], look: [1, 0] }, { who: 3, path: [[16, 3], [23, 3]], look: [0, 1] },
    { who: 5, path: [[27, 3], [33, 3]], look: [0, -1] }, { who: 6, path: [[2, 26], [10, 26]], look: [0, -1] }, { who: 8, path: [[14, 23], [24, 23]] }, { who: 10, path: [[28, 28], [36, 28]], look: [0, -1] },
    { who: 12, path: [[19, 0]], look: [0, 1] }, { who: 13, path: [[29, 10]], look: [0, 1] }, { who: 9, path: [[38, 20]], look: [-1, 0] },
  ],
  down_depart_b1: [
    { who: 4, path: [[2, 8], [11, 8]], look: [0, -1] }, { who: 7, path: [[14, 5], [22, 5]], look: [0, -1] }, { who: 0, path: [[12, 10], [12, 20]], look: [1, 0] }, { who: 2, path: [[2, 14], [2, 21]], look: [-1, 0] },
    { who: 11, path: [[28, 2], [33, 2]], look: [0, -1] }, { who: 6, path: [[28, 12], [36, 12]], look: [0, -1] }, { who: 14, path: [[17, 24], [17, 30]] },
    { who: 13, path: [[3, 0]], look: [0, 1] }, { who: 12, path: [[29, 9]], look: [0, 1] }, { who: 15, path: [[3, 23]], look: [0, 1] },
  ],
  down_depart_2f: [
    { who: 1, path: [[2, 2], [9, 2]], look: [0, -1] }, { who: 3, path: [[14, 2], [23, 2]], look: [0, -1] }, { who: 5, path: [[27, 2], [33, 2]], look: [0, -1] }, { who: 9, path: [[13, 10], [13, 20]], look: [1, 0] },
    { who: 7, path: [[14, 30], [24, 30]], look: [0, -1] }, { who: 8, path: [[29, 28], [37, 28]], look: [0, -1] }, { who: 12, path: [[18, 24]], look: [0, 1] }, { who: 13, path: [[4, 12]], look: [0, 1] },
  ],
  down_depart_3f: [
    { who: 4, path: [[2, 2], [9, 2]], look: [0, 1] }, { who: 6, path: [[12, 3], [13, 3]], look: [0, -1] }, { who: 2, path: [[13, 11], [13, 20]], look: [1, 0] }, { who: 10, path: [[2, 12], [7, 12]], look: [0, 1] },
    { who: 11, path: [[15, 27], [15, 30]] }, { who: 14, path: [[28, 28], [36, 28]], look: [0, 1] }, { who: 12, path: [[32, 2]], look: [0, 1] },
  ],
  down_roof: [
    { who: 3, path: [[11, 1], [11, 8]], look: [-1, 0] }, { who: 5, path: [[13, 4], [21, 4]] }, { who: 7, path: [[3, 14], [3, 22]] }, { who: 8, path: [[24, 11], [30, 11]], look: [0, 1] }, { who: 1, path: [[20, 10], [20, 19]], look: [-1, 0] },
  ],
};

/** 장난감 기차: 기찻길 네모(칸), 한 바퀴에 드는 때, 저절로 떠나는 사이 */
const TRACK = [10, 6, 37, 25] as const;
const TRAIN_SPEED = 0.0052;
const TRAIN_EVERY = 90_000;
const CAR_GAP = 1.16;

/** 분수 위 샹들리에: 칸과 바닥에서 아래 끝까지의 px. 그 뒤로 걸어가면 비쳐 보인다 */
const CHANDELIER = [19.5, 15.5, 150] as const;

/** 누르면 일어나는 일의 길이(ms) */
const ACTS = { perfume: 2600, piano: 15_000, jewels: 2600, coin: 1700, clocks: 3400, bread: 3400, fruit: 2600, candy: 2400, soda: 2200, mirror: 2200, stage: 6000, shoes: 1500, music: 11_000, plush: 2600, lamps: 7000, band: 12_000, pond: 2600, taste: 5000 } as const;
type Act = keyof typeof ACTS;

let life: StoreLife | null = null;

/** 저절로 연주되는 곡과 오르골(직접 지은 짧은 가락): [때(반 박), 음] */
const WALTZ = [
  [0, 48], [1, 64], [1, 67], [2, 64], [2, 67], [0, 76], [3, 43], [4, 62], [4, 65], [5, 62], [5, 65], [3, 74], [5, 71], [6, 45], [7, 60], [7, 64], [8, 60], [8, 64], [6, 72], [9, 41], [10, 60], [10, 65], [11, 60], [11, 65], [9, 69], [10.5, 72],
  [12, 48], [13, 64], [13, 67], [14, 64], [14, 67], [12, 79], [15, 43], [16, 62], [16, 67], [17, 62], [17, 67], [15, 77], [16.5, 74], [18, 41], [19, 65], [19, 69], [20, 65], [20, 69], [18, 76], [19.5, 72], [21, 43], [22, 62], [22, 65], [23, 59], [21, 74], [22, 71], [24, 48], [24, 64], [24, 72],
] as const;
const CHIME = [[0, 84], [1, 88], [2, 91], [3, 88], [4, 86], [5, 89], [6, 93], [7, 89], [8, 84], [9, 88], [10, 96], [11, 91], [12, 89], [13, 86], [14, 83], [15, 86], [16, 84], [16, 72]] as const;

const cells = (x: number, y: number, w: number, d: number): Cell[] => Array.from({ length: w * d }, (_, i) => [ROOM_AT + x + (i % w), ROOM_AT + y + Math.floor(i / w)] as const);
const spot = (act: Act | 'fitting' | 'train', name: string, hint: string, at: readonly [number, number, number, number], stand: Cell, up: number): PlaySpot => ({
  id: `store-${act}`, kind: 'nook', name, hint, up, cells: cells(...at), stand: [ROOM_AT + stand[0], ROOM_AT + stand[1]],
  run: () => life?.press(act),
});

/** 층마다 누르는 것(plays.ts PLAY_SPOTS) */
export const STORE_SPOTS: Readonly<Record<string, readonly PlaySpot[]>> = {
  down_depart: [
    spot('perfume', '향수', '뿌리기', [5, 4, 2, 1], [5, 5], 40), spot('piano', '피아노', '연주 듣기', [3, 13, 3, 2], [4, 15], 60), spot('jewels', '보석', '불 켜기', [18, 4, 2, 1], [18, 5], 40),
    spot('coin', '분수', '동전 던지기', [17, 13, 5, 5], [19, 18], 120), spot('clocks', '시계', '종 울리기', [29, 0, 2, 1], [29, 1], 50),
  ],
  down_depart_b1: [
    spot('bread', '화덕', '빵 꺼내기', [1, 1, 5, 1], [3, 2], 70), spot('fruit', '과일 산', '하나 고르기', [17, 13, 5, 5], [19, 18], 120), spot('candy', '과자 병', '하나 꺼내기', [0, 11, 1, 5], [1, 13], 100),
    spot('taste', '시식대', '맛보기', [28, 10, 3, 1], [29, 11], 46), spot('soda', '소다', '따르기', [3, 20, 2, 1], [3, 21], 46),
  ],
  down_depart_2f: [
    spot('mirror', '거울', '돌아 보기', [5, 14, 1, 1], [5, 15], 50), spot('fitting', '입어 보는 방', '입어 보기', [4, 10, 2, 1], [4, 11], 60), spot('stage', '무대', '불 켜기', [4, 24, 4, 2], [5, 26], 60), spot('shoes', '구두', '신어 보기', [4, 4, 2, 1], [4, 5], 34),
  ],
  down_depart_3f: [
    spot('train', '장난감 기차', '출발', [9, 14, 1, 2], [9, 14], 40), spot('music', '오르골', '태엽 감기', [30, 14, 3, 3], [31, 17], 130), spot('plush', '인형 산', '하나 꺼내기', [2, 3, 5, 5], [4, 8], 120), spot('lamps', '등', '불 켜기', [31, 29, 1, 1], [31, 28], 44),
  ],
  down_roof: [spot('band', '음악대', '연주 듣기', [11, 24, 5, 3], [13, 23], 90), spot('pond', '연못', '먹이 주기', [2, 2, 7, 6], [5, 8], 30)],
};

interface Escalator {
  sheet: (typeof ESC)[keyof typeof ESC];
  body: Image[];
  front: Image[];
  center: { x: number; y: number };
}

export class StoreLife {
  private map = '';
  private escalators: Escalator[] = [];
  private escStep = -1;
  private people: Image[] = [];
  private hung: Image | null = null;
  private readonly roof: RoofView;
  private train: Image[] = [];
  /** 줄전구 그림(방향과 밤낮이 바뀔 때만 다시 굽는다) */
  private lamps: Image | null = null;
  private fx: Graphics | null = null;
  private act: { kind: Act; from: number; played: number } | null = null;
  private trainFrom = -1;
  private trainHeld = 0;
  private trainLast = 0;
  private tick = -1;
  private worn = false;
  private strike: ((note: number) => unknown) | null = null;

  constructor(private readonly host: StoreHost) {
    this.roof = new RoofView({ scene: host.scene, phase: host.phase, depth: -1 });
  }

  static owns(map: string) {
    return map in PEOPLE;
  }

  enter(map: string) {
    life = this;
    this.map = map;
    this.act = null;
    this.trainFrom = -1;
    this.tick = this.escStep = -1;
    const { scene } = this.host;
    this.escalators = (CITY_ROOMS[map].escalators ?? []).map(({ kind }) => {
      const sheet = ESC[kind];
      const key = this.host.texture(sheet.sprite);
      const strips = Math.ceil(sheet.w / 16);
      const texture = scene.textures.get(key);
      if (!texture.has('e0|0|0'))
        for (let r = 0; r < 4; r++) for (let n = 0; n <= ESC_FRAMES; n++) for (let i = 0; i < strips; i++) texture.add(`e${n}|${r}|${i}`, 0, n * sheet.w + i * 16, r * sheet.h, Math.min(16, sheet.w - i * 16), sheet.h);
      const row = () => Array.from({ length: strips }, () => this.add(key).setOrigin(0, 0));
      return { sheet, body: row(), front: row(), center: { x: 0, y: 0 } };
    });
    this.people = PEOPLE[map].map(({ who }) => this.add(this.host.guestAtlas(), `passer_${who}:f-idle0`).setOrigin(0.5, 39 / 40).setVisible(false));
    this.hung = map === 'down_depart' ? this.add(this.host.texture('city/st-r-chandelier')).setOrigin(0.5, 1) : null;
    if (map === 'down_roof') this.roof.enter(ROOM_AT, ROOM_AT, ...CITY_ROOMS[map].size);
    this.train = map === 'down_depart_3f' ? Array.from({ length: 4 }, () => this.add(this.host.texture('city/st-r-train'))) : [];
    if (map === 'down_depart_3f') void loadRoofView().catch(() => undefined);
    if (this.train.length) {
      const texture = this.train[0].texture;
      if (!texture.has('t0|0')) for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) texture.add(`t${c}|${r}`, 0, c * 48, r * 46, 48, 46);
      // 기준점은 한 칸 그림의 크기로 잡는다
      this.train.forEach((image, c) => image.setFrame(`t${c}|0`).setOrigin(0.5, 30 / 46));
    }
    this.fx = scene.add.graphics().setVisible(false);
    this.relayout();
  }

  leave() {
    if (!this.map) return;
    const { scene } = this.host;
    this.map = '';
    this.fx?.destroy();
    this.fx = null;
    if (this.lamps) {
      const { key } = this.lamps.texture;
      this.lamps.destroy();
      scene.textures.remove(key);
      this.lamps = null;
    }
    this.escalators = [];
    this.people = [];
    this.hung = null;
    this.roof.leave();
    this.train = [];
    this.act = null;
    if (this.worn) this.host.wear(null);
    this.worn = false;
    if (life === this) life = null;
  }

  private add(texture: string, frame?: string) {
    const image = this.host.scene.add.image(0, 0, texture, frame);
    this.host.keep(image);
    return image;
  }

  /** 방향이 바뀌었을 때 */
  relayout() {
    if (!this.map) return;
    this.tick = this.escStep = -1;
    const r = viewTurn();
    (CITY_ROOMS[this.map].escalators ?? []).forEach(({ x, y }, k) => {
      const { sheet, body, front, center } = this.escalators[k];
      const corners = [world(x, y), world(x + ESC_LONG, y), world(x, y + 2), world(x + ESC_LONG, y + 2)];
      const left = Math.min(...corners.map((c) => c.x)) - 2;
      const top = Math.min(...corners.map((c) => c.y)) - sheet.top;
      center.x = left + sheet.w / 2;
      center.y = top + sheet.h / 2;
      // 띠마다 그 세로줄에 걸리는 발판 칸 가운데 가장 뒤와 앞의 깊이를 쓴다. 탄 사람은 그 사이에 선다.
      const spots: { x: number; d: number }[] = [];
      for (let j = 0; j < 2; j++) for (let i = 0; i < ESC_LONG; i++) spots.push({ x: world(x + i + 0.5, y + j + 0.5).x, d: depth(x + i, y + j) });
      body.forEach((image, i) => {
        const at = left + i * 16;
        const mid = Math.max(left + 18, Math.min(left + sheet.w - 18, at + 8));
        const under = spots.filter((c) => Math.abs(c.x - mid) <= 16).map((c) => c.d);
        image.setPosition(at, top).setDepth(Math.min(...under) - 5);
        front[i].setPosition(at, top).setFrame(`e${ESC_FRAMES}|${r}|${i}`, false, false).setDepth(Math.max(...under) + 10);
      });
    });
    if (this.hung) {
      const [x, y, up] = CHANDELIER;
      const p = world(x, y);
      this.hung.setPosition(p.x, p.y - up).setDepth(depth(x + 3, y + 3) + 5);
    }
    if (this.map === 'down_roof') this.roof.refresh();
    this.string();
  }

  /** 옥상의 줄전구: 기둥과 나무 사이로 늘어진 줄. 밤에는 전구가 밝다 */
  private string() {
    if (this.map !== 'down_roof') return;
    const { scene } = this.host;
    const lit = this.host.night();
    const posts: readonly (readonly [number, number, number, number])[] = [
      [9.5, 11.5, 13.5, 9.5], [13.5, 9.5, 18.5, 9.5], [18.5, 9.5, 22.5, 11.5], [22.5, 11.5, 22.5, 18.5], [22.5, 18.5, 18.5, 21.5], [18.5, 21.5, 13.5, 21.5], [13.5, 21.5, 9.5, 18.5], [9.5, 18.5, 9.5, 11.5],
      [13.5, 1, 25.5, 1], [13.5, 7.5, 25.5, 7.5], [13.5, 1, 13.5, 7.5], [25.5, 1, 25.5, 7.5], [1.5, 13, 6.5, 16], [6.5, 16, 1.5, 19], [1.5, 19, 6.5, 22], [6.5, 22, 1.5, 25],
    ];
    const ends = posts.flatMap(([x, y, u, v]) => [world(x, y), world(u, v)]);
    const left = Math.min(...ends.map((p) => p.x)) - 12;
    const top = Math.min(...ends.map((p) => p.y)) - 72;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(Math.max(...ends.map((p) => p.x)) + 12 - left);
    canvas.height = Math.ceil(Math.max(...ends.map((p) => p.y)) - 20 - top);
    const ctx = canvas.getContext('2d')!;
    const disc = (color: string, x: number, y: number, r: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const [x, y, u, v] of posts) {
      const a = world(x, y);
      const b = world(u, v);
      const n = Math.max(6, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 13));
      for (let i = 0; i <= n * 4; i++) {
        const t = i / (n * 4);
        const px = Math.round(a.x + (b.x - a.x) * t - left);
        const py = Math.round(a.y + (b.y - a.y) * t - 58 + 36 * t * (1 - t) - top);
        ctx.fillStyle = lit ? '#4a3a34b3' : '#4a3a34';
        ctx.fillRect(px, py, 2, 1);
        if (i % 4 !== 2) continue;
        if (lit) {
          disc('#ffc05a29', px, py + 3, 9);
          disc('#ffd98a59', px, py + 3, 4);
        }
        ctx.fillStyle = lit ? '#fff2c0' : '#f3dfa8';
        ctx.fillRect(px - 1, py + 1, 3, 4);
      }
    }
    const key = `store-string-${viewTurn()}-${lit}`;
    const before = this.lamps?.texture.key;
    if (before !== key) {
      if (scene.textures.exists(key)) scene.textures.remove(key);
      scene.textures.addCanvas(key, canvas);
      this.lamps ??= scene.add.image(0, 0, key).setOrigin(0, 0);
      this.lamps.setTexture(key);
      if (before) scene.textures.remove(before);
    }
    this.lamps?.setPosition(left, top).setDepth(lit ? this.host.above : depth(31, 27) + 5);
  }

  /** 밤낮이 바뀌었을 때 */
  dusk() {
    this.string();
    if (this.map === 'down_roof') this.roof.refresh();
  }

  update(time: number) {
    if (!this.map) return;
    this.turnSteps(time);
    const tick = Math.floor(time / 50);
    if (tick === this.tick) return;
    this.tick = tick;
    this.walk(time);
    if (this.hung) this.veil(this.hung);
    this.runTrain(time);
    this.perform(time);
  }

  /** 샹들리에가 나를 가리면 비쳐 보이게 한다. */
  private veil(image: Image) {
    const me = this.host.here();
    const p = gridToWorld(me.x + 0.5, me.y + 0.5);
    const hides = Math.abs(p.x - image.x) < 84 && p.y > image.y - image.height && p.y - 34 < image.y;
    const alpha = hides ? 0.35 : 1;
    if (image.alpha !== alpha) image.setAlpha(alpha);
  }

  private turnSteps(time: number) {
    const step = Math.floor(time / ESC_MS) % ESC_FRAMES;
    if (step === this.escStep) return;
    const first = this.escStep < 0;
    this.escStep = step;
    const r = viewTurn();
    for (const { body, center } of this.escalators) {
      if (!first && !this.host.seen(center.x, center.y)) continue;
      body.forEach((image, i) => image.setFrame(`e${step}|${r}|${i}`, false, false));
    }
  }

  /** 손님은 접속 시각과 상관없이 서버 시각으로 자리를 셈한다(누가 봐도 같은 자리) */
  private walk(time: number) {
    PEOPLE[this.map].forEach(({ who, path, look }, i) => {
      const image = this.people[i];
      const legs = path.slice(1).map((p, k) => Math.abs(p[0] - path[k][0]) + Math.abs(p[1] - path[k][1]));
      const length = legs.reduce((a, b) => a + b, 0);
      let [x, y] = path[0];
      let [dx, dy] = look ?? [0, 1];
      let moving = false;
      if (length) {
        const walk = length * (560 + (i % 4) * 40);
        const stay = 4200 + (i % 3) * 1700;
        const phase = (time + i * 5231) % ((walk + stay) * 2);
        const back = phase >= walk + stay;
        const t = Math.min(1, (phase % (walk + stay)) / walk);
        moving = t < 1;
        let left = (back ? 1 - t : t) * length;
        for (let k = 0; k < legs.length; k++) {
          if (left > legs[k] && k < legs.length - 1) {
            left -= legs[k];
            continue;
          }
          const part = legs[k] ? left / legs[k] : 0;
          x = path[k][0] + (path[k + 1][0] - path[k][0]) * part;
          y = path[k][1] + (path[k + 1][1] - path[k][1]) * part;
          if (moving || !look) [dx, dy] = [(path[k + 1][0] - path[k][0]) * (back ? -1 : 1), (path[k + 1][1] - path[k][1]) * (back ? -1 : 1)];
          break;
        }
      }
      const p = world(x + 0.5, y + 0.5);
      if (!this.host.seen(p.x, p.y)) {
        if (image.visible) image.setVisible(false);
        return;
      }
      const dir = viewDir(Math.sign(dx), Math.sign(dy));
      const pose = `${dir.dx + dir.dy < 0 ? 'b' : 'f'}-${moving ? 'walk' + (Math.floor(time / 150) % 4) : 'idle' + (Math.floor((time + i * 300) / 700) % 2)}`;
      image.setVisible(true).setFrame(`passer_${who}:${pose}`, false, false).setFlipX(dir.dx > dir.dy).setPosition(p.x, p.y).setDepth(depth(x, y) + 1);
    });
  }

  /** 기찻길을 along칸 간 자리와 가는 쪽 */
  private rail(along: number) {
    const [x0, y0, x1, y1] = TRACK;
    const [w, d] = [x1 - x0, y1 - y0];
    let s = ((along % (2 * (w + d))) + 2 * (w + d)) % (2 * (w + d));
    if (s < d) return { x: x0, y: y1 - s, dx: 0, dy: -1 };
    if ((s -= d) < w) return { x: x0 + s, y: y0, dx: 1, dy: 0 };
    if ((s -= w) < d) return { x: x1, y: y0 + s, dx: 0, dy: 1 };
    return { x: x1 - (s - d), y: y1, dx: -1, dy: 0 };
  }

  private runTrain(time: number) {
    if (!this.train.length) return;
    const lap = 2 * (TRACK[2] - TRACK[0] + TRACK[3] - TRACK[1]);
    // 세워 두는 곳은 왼쪽 줄 가운데(x 10, y 14)다.
    const rest = TRACK[3] - 14;
    if (this.trainFrom < 0 && Math.floor(time / TRAIN_EVERY) !== Math.floor((time - 60) / TRAIN_EVERY)) this.depart(time);
    let gone = 0;
    if (this.trainFrom >= 0) {
      gone = (time - this.trainFrom - this.trainHeld) * TRAIN_SPEED;
      const nose = this.rail(rest + gone + 1.4);
      const me = this.host.here();
      // 기찻길에 선 사람 앞에서는 멈춰 기다린다.
      if (Math.hypot(me.x - ROOM_AT - nose.x, me.y - ROOM_AT - nose.y) < 1.1) this.trainHeld += time - this.trainLast;
      if (gone >= lap) {
        this.trainFrom = -1;
        gone = 0;
      }
    }
    this.trainLast = time;
    this.train.forEach((image, c) => {
      const at = this.rail(rest + gone - c * CAR_GAP);
      const p = world(at.x + 0.5, at.y + 0.5);
      const seen = this.host.seen(p.x, p.y);
      if (image.visible !== seen) image.setVisible(seen);
      if (!seen) return;
      const dir = viewDir(at.dx, at.dy);
      const r = dir.dx > 0 ? 0 : dir.dy > 0 ? 1 : dir.dx < 0 ? 2 : 3;
      image.setFrame(`t${c}|${r}`, false, false).setPosition(Math.round(p.x), Math.round(p.y - (this.trainFrom >= 0 && Math.floor(time / 90 + c) % 3 === 0 ? 1 : 0))).setDepth(depth(at.x, at.y) + 0.5);
    });
  }

  private depart(time: number) {
    this.trainFrom = time;
    this.trainHeld = 0;
    this.trainLast = time;
    if (this.host.seen(this.train[0].x, this.train[0].y)) sound.play('town_tram');
  }

  press(act: Act | 'fitting' | 'train') {
    const now = this.host.now();
    if (act === 'train') {
      if (this.trainFrom < 0) this.depart(now);
      return;
    }
    if (act === 'fitting') {
      this.openFitting();
      return;
    }
    if (this.act?.kind === act && now - this.act.from < Math.min(900, ACTS[act])) return;
    this.act = { kind: act, from: now, played: 0 };
    const opening = { perfume: 'run_puff', jewels: 'run_glint', coin: 'run_coin', bread: 'box_open', fruit: 'strike_gather', candy: 'box_open', soda: 'run_squirt', mirror: 'curtain', stage: 'switch_on', shoes: 'step_floor_1', plush: 'run_pop', lamps: 'switch_on', pond: 'run_bubble' } as const;
    if (act in opening) sound.play(opening[act as keyof typeof opening]);
    if ((act === 'piano' || act === 'music' || act === 'band') && !this.strike) void import('../play/piano').then((api) => (this.strike = api.strike));
  }

  /** 입어 보는 방: 기본 캐릭터의 옷을 이 자리에서만 입는다. 층을 떠나면 내 옷으로 돌아온다. */
  private openFitting() {
    const names = Array.from({ length: this.host.looks() }, (_, i) => ({ label: `${i + 1}번 옷` }));
    openPickList(document.getElementById('hud')!, '입어 보는 방', [{ label: '내 옷' }, ...names], (i) => {
      sound.play('curtain');
      this.worn = i > 0;
      this.host.wear(i ? i - 1 : null);
      this.act = { kind: 'mirror', from: this.host.now(), played: 0 };
    });
  }

  /** 가락을 때맞춰 친다 */
  private tune(notes: readonly (readonly [number, number])[], beat: number, age: number) {
    const act = this.act!;
    const order = notes === CHIME ? CHIME : [...notes].sort((a, b) => a[0] - b[0]);
    while (act.played < order.length && order[act.played][0] * beat <= age) this.strike?.(order[act.played++][1]);
  }

  private perform(time: number) {
    const g = this.fx!;
    if (!this.act) {
      if (g.visible) g.clear().setVisible(false);
      return;
    }
    const { kind, from } = this.act;
    const age = time - from;
    const t = age / ACTS[kind];
    if (t >= 1 || t < 0) {
      this.act = null;
      g.clear().setVisible(false);
      return;
    }
    g.clear().setVisible(true).setDepth(this.host.above);
    const dot = (x: number, y: number, size: number, color: number, alpha = 1) => g.fillStyle(color, alpha).fillRect(Math.round(x), Math.round(y), size, size);
    const notes = (x: number, y: number, up: number) => {
      const p = world(x, y);
      for (let i = 0; i < 6; i++) {
        const k = (age / 1900 + i / 6) % 1;
        const nx = p.x + Math.sin(i * 2.4 + k * 4) * 16 + (i % 3) * 9 - 9;
        const ny = p.y - up - k * 44;
        const c = [0x3a3048, 0xb0503e, 0x3f716f][i % 3];
        g.fillStyle(c, 1 - k).fillRect(Math.round(nx), Math.round(ny), 3, 3).fillRect(Math.round(nx) + 2, Math.round(ny) - 7, 1, 8).fillRect(Math.round(nx) + 2, Math.round(ny) - 7, 4, 2);
      }
    };
    const glints = (x: number, y: number, up: number, wide: number, high: number, n: number, colors: readonly number[]) => {
      const p = world(x, y);
      for (let i = 0; i < n; i++) {
        const k = (age / 700 + ((i * 7919) % 97) / 97) % 1;
        const a = Math.sin(k * Math.PI);
        const px = p.x + (((i * 37) % 100) / 50 - 1) * wide;
        const py = p.y - up - ((i * 53) % 100) / 100 * high;
        g.fillStyle(colors[i % colors.length], a).fillRect(Math.round(px) - 2, Math.round(py), 5, 1).fillRect(Math.round(px), Math.round(py) - 2, 1, 5);
      }
    };
    const turnMe = (ms: number) => {
      const k = Math.floor(age / ms);
      if (k !== this.act!.played && k <= 8) {
        this.act!.played = k;
        const [dx, dy] = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const)[k % 4];
        this.host.face(dx, dy);
      }
    };
    const me = this.host.here();
    const [mx, my] = [me.x - ROOM_AT + 0.5, me.y - ROOM_AT + 0.5];
    switch (kind) {
      case 'perfume': {
        const p = world(6, 4.6);
        const q = world(mx, my);
        const tint = [0xf4a8c8, 0xa8d0f4, 0xf6dc8c, 0xc0e8b8][Math.floor(from / 1000) % 4];
        for (let i = 0; i < 46; i++) {
          const k = Math.min(1, Math.max(0, t * 1.7 - i * 0.012));
          if (!k) continue;
          const wide = 6 + k * 34;
          const x = p.x + (q.x - p.x) * k + Math.sin(i * 12.9) * wide * 0.7;
          const y = p.y - 34 - 14 * k + Math.cos(i * 7.7) * wide * 0.35 - k * 10;
          dot(x, y, i % 3 ? 2 : 3, i % 5 ? tint : 0xffffff, (1 - t) * 0.85);
        }
        if (t > 0.3) turnMe(260);
        break;
      }
      case 'piano':
        this.tune(WALTZ, 560, age);
        notes(4.5, 14, 56);
        break;
      case 'jewels':
        for (const [x, y] of [[15, 4], [18, 4], [21, 4], [15, 6], [21, 6], [18, 1]] as const) {
          const p = world(x + 1, y + 0.5);
          g.fillStyle(0xfff0b8, 0.22 * Math.sin(Math.PI * t)).fillEllipse(p.x, p.y - 18, 58, 34);
          glints(x + 1, y + 0.5, 14, 15, 14, 7, [0xffffff, 0xa8e8ff, 0xffd0e0, 0xfff0a0]);
        }
        break;
      case 'coin': {
        const a = world(mx, my);
        const b = world(19.5, 16.8);
        const k = Math.min(1, t * 2);
        if (k < 1) dot(a.x + (b.x - a.x) * k, a.y - 26 + (b.y - a.y + 14) * k - Math.sin(k * Math.PI) * 46, Math.floor(age / 60) % 2 ? 3 : 2, 0xffd860);
        else {
          if (this.act.played === 0) {
            this.act.played = 1;
            sound.play('run_drip');
          }
          const r = (t - 0.5) * 2;
          g.lineStyle(1, 0xe8fbff, 1 - r).strokeEllipse(b.x, b.y - 12, 8 + r * 34, 4 + r * 17).strokeEllipse(b.x, b.y - 12, 3 + r * 20, 2 + r * 10);
          for (let i = 0; i < 9; i++) dot(b.x + Math.cos(i * 0.7) * 20 * r, b.y - 14 - Math.sin(r * Math.PI) * (12 + (i % 3) * 6), 2, 0xc8f0ff, 1 - r);
        }
        break;
      }
      case 'clocks':
        if (Math.floor(age / 850) >= this.act.played && this.act.played < 3) {
          this.act.played++;
          sound.play('town_bell');
        }
        for (const x of [28, 30, 32]) {
          const p = world(x, 0.5);
          const r = (age % 850) / 850;
          g.lineStyle(1, 0xffe08a, 1 - r).strokeCircle(p.x, p.y - 26, 8 + r * 20);
        }
        break;
      case 'bread': {
        for (const x of [2.1, 4.4, 8.1, 10.4]) {
          const p = world(x, 2);
          g.fillStyle(0xff9a3c, 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.3))).fillEllipse(p.x, p.y - 16, 46, 30);
          for (let i = 0; i < 7; i++) dot(p.x - 8 + ((i * 5) % 16), p.y - 16 - ((age / 24 + i * 11) % 22), 2, i % 2 ? 0xffd060 : 0xff8030, 0.9);
        }
        const from2 = world(4.4, 2);
        for (let i = 0; i < 6; i++) {
          const k = Math.min(1, Math.max(0, t * 2.4 - i * 0.16));
          if (!k) continue;
          const to = world(4.4 + (i % 3) * 0.75, 6.2 + Math.floor(i / 3) * 0.3);
          const x = from2.x + (to.x - from2.x) * k;
          const y = from2.y - 16 + (to.y - from2.y - 6) * k - Math.sin(k * Math.PI) * 30;
          g.fillStyle(0x8a4c22).fillEllipse(x, y, 12, 8).fillStyle(0xd98f42).fillEllipse(x, y - 1, 10, 6).fillStyle(0xf4c878).fillRect(x - 3, y - 3, 2, 2).fillRect(x + 1, y - 3, 2, 2);
          if (k === 1) for (let s = 0; s < 3; s++) dot(x - 3 + s * 3 + Math.sin(age / 200 + s) * 2, y - 8 - ((age / 40 + s * 9 + i * 5) % 20), 2, 0xffffff, 0.45);
        }
        break;
      }
      case 'fruit': {
        const p = world(19.5, 16.9);
        const q = world(mx, my);
        for (let i = 0; i < 5; i++) {
          const k = Math.min(1, Math.max(0, t * 1.5 - i * 0.1));
          if (!k || (i === 0 && t > 0.7)) continue;
          const side = (i - 2) * 26;
          const x = p.x + (i ? side : q.x - p.x) * k;
          const y = p.y - 52 + (i ? 58 : q.y - p.y + 34) * k * k - Math.abs(Math.sin(k * Math.PI * (i ? 3 : 1))) * 13 * (1 - k * 0.6);
          const c = [0xd63e32, 0xf0962c, 0x96be46, 0xf6ce4a, 0x78468c][i];
          g.fillStyle(0x3a241c).fillCircle(x, y, 5).fillStyle(c).fillCircle(x, y, 4).fillStyle(0xffffff, 0.8).fillRect(x - 2, y - 3, 2, 2);
        }
        if (t > 0.62 && !this.act.played) {
          this.act.played = 1;
          sound.play('pickup');
        }
        break;
      }
      case 'taste':
        if (!this.act.played) {
          this.act.played = 1;
          this.host.eat('st_hotteok');
        }
        break;
      case 'candy': {
        const p = world(0.8, 13.4);
        const q = world(mx, my);
        for (let i = 0; i < 16; i++) {
          const k = Math.min(1, Math.max(0, t * 1.9 - i * 0.05));
          if (!k || k === 1) continue;
          dot(p.x + (q.x - p.x) * k + Math.sin(i * 9) * 9 * k, p.y - 30 + (q.y - p.y + 10) * k - Math.sin(k * Math.PI) * 30, 3, [0xff7a9c, 0xffd24a, 0x7adcb0, 0x7ab4ff, 0xd48aff][i % 5]);
        }
        glints(mx, my, 6, 14, 26, t > 0.5 ? 8 : 0, [0xffd24a, 0xff9ab4, 0xffffff]);
        break;
      }
      case 'soda': {
        const p = world(4, 20.4);
        for (let i = 0; i < 30; i++) {
          const k = (age / 900 + i / 30) % 1;
          dot(p.x + Math.sin(i * 5.1 + k * 6) * (5 + k * 9), p.y - 22 - k * 40, i % 4 ? 2 : 3, [0xff9ab4, 0xffe08a, 0xa0e8ff][i % 3], (1 - k) * (1 - t));
        }
        break;
      }
      case 'mirror':
        turnMe(240);
        glints(mx, my, 2, 18, 44, 12, [0xffffff, 0xffe9a0, 0xffc0d8]);
        break;
      case 'stage': {
        const p = world(6, 25);
        const on = Math.min(1, age / 500, (ACTS.stage - age) / 700);
        for (const [dx, c] of [[-70, 0xffe0a0], [0, 0xffd0e0], [70, 0xc8e0ff]] as const) {
          g.fillStyle(c, 0.2 * on).fillTriangle(p.x + dx, p.y - 150, p.x - 40 + dx * 0.15, p.y - 10, p.x + 40 + dx * 0.15, p.y - 10).fillEllipse(p.x + dx * 0.15, p.y - 10, 82, 40);
        }
        for (let i = 0; i < 40; i++) {
          const k = (age / 2600 + ((i * 61) % 100) / 100) % 1;
          dot(p.x + (((i * 47) % 100) / 50 - 1) * 74 + Math.sin(age / 300 + i) * 4, p.y - 130 + k * 124, i % 2 ? 2 : 3, [0xffd24a, 0xff7a9c, 0x7ab4ff, 0x9ae08a, 0xffffff][i % 5], on * (1 - k * 0.5));
        }
        break;
      }
      case 'shoes': {
        const k = Math.floor(age / 190);
        if (k !== this.act.played && k < 7) {
          this.act.played = k;
          sound.play(k % 2 ? 'step_floor_2' : 'step_floor_3');
        }
        glints(mx, my, 0, 13, 8, 7, [0xffffff, 0xffe08a]);
        break;
      }
      case 'music': {
        this.tune(CHIME, 520, age);
        notes(31.5, 15.5, 120);
        glints(31.5, 15.5, 20, 46, 90, 16, [0xfff0b0, 0xffd860, 0xffffff]);
        break;
      }
      case 'plush': {
        const image = this.pop ?? (this.pop = this.add(this.host.texture('room/room-decor'), this.bear()));
        const p = world(4.5, 7.8);
        const q = world(mx + 1, my + 0.2);
        const k = Math.min(1, t * 1.5);
        const hop = Math.abs(Math.sin(k * Math.PI * 3)) * 22 * (1 - k * 0.7);
        image.setVisible(true).setAlpha(Math.min(1, (1 - t) * 5)).setOrigin(0.5, 1).setPosition(p.x + (q.x - p.x) * k, p.y - 56 * (1 - k) + (q.y - p.y) * k - hop).setDepth(this.host.above);
        if (t > 0.97) {
          image.destroy();
          this.pop = null;
        }
        break;
      }
      case 'lamps': {
        const on = Math.min(1, age / 300, (ACTS.lamps - age) / 900);
        const colors = [0xffd890, 0xffb0a0, 0xb8e0ff, 0xd8b8ff, 0xc0f0b0];
        [[27, 29], [29, 29], [31, 29], [33, 29], [28, 31], [32, 31]].forEach(([x, y], i) => {
          const step = age / 260 - i;
          if (step < 0) return;
          const p = world(x + 0.5, y + 0.5);
          const c = colors[i % colors.length];
          g.fillStyle(c, 0.2 * on).fillEllipse(p.x, p.y, 110, 55).fillStyle(c, 0.28 * on).fillCircle(p.x, p.y - 26, 20).fillStyle(0xffffff, 0.35 * on).fillCircle(p.x, p.y - 26, 8);
        });
        break;
      }
      case 'band':
        this.tune(WALTZ, 440, age);
        notes(12.5, 25, 74);
        notes(15, 25, 70);
        break;
      case 'pond': {
        const a = world(mx, my);
        for (let i = 0; i < 5; i++) {
          const b = world(7.4 - (i % 3) * 0.7, 4.3 + (i % 4) * 0.6);
          const k = Math.min(1, Math.max(0, t * 3 - i * 0.12));
          if (k < 1) dot(a.x + (b.x - a.x) * k, a.y - 22 + (b.y - a.y + 22) * k - Math.sin(k * Math.PI) * 24, 2, 0xe8b870);
          else {
            const r = Math.min(1, (t - 0.34) * 1.5);
            g.lineStyle(1, 0xe8fbff, 1 - r).strokeEllipse(b.x, b.y, 6 + r * 24, 3 + r * 12);
            const fx = b.x + Math.cos(age / 160 + i * 2) * 8;
            g.fillStyle(i % 2 ? 0xf28a4a : 0xffffff, 1 - t * 0.6).fillEllipse(fx, b.y + Math.sin(age / 160 + i * 2) * 4, 8, 4).fillStyle(0xe05a38, 1 - t * 0.6).fillRect(fx - 1, b.y - 1, 3, 2);
          }
        }
        break;
      }
    }
  }

  private pop: Image | null = null;
  private bear() {
    const texture = this.host.scene.textures.get(this.host.texture('room/room-decor'));
    if (!texture.has('store-bear')) texture.add('store-bear', 0, 440, 443, 15, 15);
    return 'store-bear';
  }
}
