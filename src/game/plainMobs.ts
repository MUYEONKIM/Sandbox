import type Phaser from 'phaser';
import { assetUrl } from '../assetUrl';
import { depthOf, gridToWorld, keepDepth } from '../iso';
import type { PlainPack, SpotKey } from '../net/plains';
import { sound } from '../sound/engine';
import { INK_FONT, inkFont } from '../play/trip/inkFont';
import type { HillSpots } from './hillMaps';
import type { Tile, World } from './world';

/**
 * 평원 맵 위의 몬스터(2026-12-27): 자리(HillMap.spots)마다 무리의 앞장 하나가 서고, 터의 몬스터는 1초에 한 칸씩 어슬렁거린다. 길목과 돌마당의 것은 제자리에서 숨만 쉰다.
 * 나에게만 보이는 것이라 자리는 이 화면이 정하고, 이겼는지와 다시 나오는 때는 서버가 정한다(net/plains.ts).
 * 물가의 터(lurk)의 무리는 물속에 있어 물결만 보인다. 두 칸 안으로 가면 솟아오르고, 1초 뒤에도 곁에 있으면 닿는다. 물러나면 다시 가라앉는다.
 * 가벼움: 어디로 갈지는 1초에 한 번만 정하고, 화면 밖이면 칸만 바꾸고 그리지 않는다. 서 있는 것은 자리와 깊이를 고치지 않는다.
 */

/** 한 걸음에 걸리는 때(ms)와 다음 걸음을 정하는 사이 */
const STEP_MS = 760;
const TURN_MS = 1000;
/** 이만큼(1초마다)은 걷지 않고 서 있는다 */
const REST_CHANCE = 0.22;
/** 그림이 이만큼 가까워지면 닿은 것(칸) */
const TOUCH = 0.58;
/** 이 높이부터 큰 것(강적, 군주)이고, 몸이 넓은 만큼 멀리서도 닿는다 */
const BIG_H = 90;
const TOUCH_BIG = 1.6;
const LORD_H = 140;
const TOUCH_LORD = 2.1;
/** 새로 나오는 자리는 나에게서 이만큼 떨어진 칸(칸) */
const CLEAR_OF_ME = 4;
const HOP = 5;
const BREATH_MS = 2200;
const FALL_MS = 420;
const VIEW_MARGIN = 70;

/** 물속 무리: 솟아오르고 닿는 거리(칸), 다시 가라앉는 거리, 솟는 데 걸리는 때, 다 솟은 뒤 닿기까지의 때(ms) */
const LURK_NEAR = 2.3;
const LURK_FAR = 3.6;
const RISE_MS = 420;
const LURK_WAIT_MS = 1000;
/** 다 솟아도 물에 잠겨 있는 아래쪽(그림 높이의 비율) */
const SUNK = 0.1;
const RIPPLE = 'plain-ripple';
const RIPPLE_FRAMES = 8;
const RIPPLE_MS = 190;
const RIPPLE_W = 76;
const RIPPLE_H = 38;

type Sheet = 'field' | 'field-marsh';
const keyOfSheet = (sheet: Sheet) => `plain-${sheet}`;
/** public/sprites/trip/<장>.png의 칸(x, y, 너비, 높이). 그림은 모두 화면 왼쪽을 본다 */
const FRAMES: Readonly<Record<Sheet, Readonly<Record<string, readonly [number, number, number, number]>>>> = {
  field: {
    rat: [216, 151, 32, 36],
    dog: [249, 151, 37, 31],
    slime: [0, 200, 35, 29],
    archer: [136, 151, 37, 39],
    spear: [93, 151, 42, 42],
    bandit: [49, 151, 43, 44],
    boar: [174, 151, 41, 39],
    scarecrow: [0, 151, 48, 48],
    knight: [102, 0, 67, 95],
    chief: [170, 0, 91, 95],
    minotaur: [0, 0, 101, 150],
  },
  'field-marsh': {
    leech: [39, 204, 31, 32],
    swarm: [0, 204, 38, 36],
    toad: [252, 151, 41, 37],
    snake: [216, 151, 35, 39],
    mossman: [0, 151, 33, 52],
    lizard: [127, 151, 48, 46],
    drowned: [34, 151, 48, 48],
    fungus: [176, 151, 39, 40],
    hag: [83, 151, 43, 47],
    troll: [98, 0, 90, 95],
    banshee: [189, 0, 90, 95],
    hydra: [0, 0, 97, 150],
  },
};
/** 발이 없어 땅에서 떠 있는 몬스터가 뜬 높이. 그림자는 땅에 남는다 */
const FLOAT: Readonly<Record<string, number>> = { banshee: 14 };

const reading: Partial<Record<Sheet, Promise<void>>> = {};
/** 그 지역의 몬스터 그림 한 장을 읽는다(처음 한 번) */
export function readyFoeArt(scene: Phaser.Scene, sheet: Sheet): Promise<void> {
  return (reading[sheet] ??= new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const texture = scene.textures.addImage(keyOfSheet(sheet), image);
      for (const [name, [x, y, w, h]] of Object.entries(FRAMES[sheet])) texture?.add(name, 0, x, y, w, h);
      resolve();
    };
    image.onerror = () => {
      delete reading[sheet];
      reject(new Error(`${sheet}.png`));
    };
    image.src = assetUrl(`${import.meta.env.BASE_URL}sprites/trip/${sheet}.png`);
  }));
}

/** 물결 한 벌: 물 밑의 검은 덩이에서 고리 둘이 번져 나가고 거품이 오른다. 칸은 2 대 1이라 어느 방향에서나 같다 */
function rippleTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(RIPPLE)) return;
  const c = document.createElement('canvas');
  c.width = RIPPLE_W * RIPPLE_FRAMES;
  c.height = RIPPLE_H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const image = g.createImageData(c.width, c.height);
  for (let f = 0; f < RIPPLE_FRAMES; f++) {
    for (let y = 0; y < RIPPLE_H; y++) {
      for (let x = 0; x < RIPPLE_W; x++) {
        const dx = x + 0.5 - RIPPLE_W / 2;
        const dy = (y + 0.5 - RIPPLE_H / 2) * 2;
        const r = Math.hypot(dx, dy);
        let light = 0;
        for (const start of [0, 0.5]) {
          const t = (f / RIPPLE_FRAMES + start) % 1;
          // 고리는 군데군데 끊긴다.
          const gap = Math.sin(Math.atan2(dy, dx) * 3 + start * 9) > -0.72 ? 1 : 0.25;
          if (Math.abs(r - (9 + t * 27)) < 1.5) light = Math.max(light, Math.sin(Math.PI * Math.min(1, t + 0.18)) * gap);
        }
        const k = (x + f * RIPPLE_W + y * c.width) * 4;
        const dark = Math.max(0, 1 - r / 17) * 0.75;
        const lit = light > 0.08;
        image.data[k] = lit ? 206 : 8;
        image.data[k + 1] = lit ? 228 : 14;
        image.data[k + 2] = lit ? 220 : 16;
        image.data[k + 3] = Math.round((lit ? light * 0.9 : dark) * 255);
      }
    }
  }
  g.putImageData(image, 0, 0);
  g.fillStyle = 'rgba(226,240,232,.9)';
  for (const [x, y, from] of [[-5, 1, 0], [4, -2, 3], [0, 3, 5]]) for (let k = 0; k < 3; k++) g.fillRect(((from + k) % RIPPLE_FRAMES) * RIPPLE_W + RIPPLE_W / 2 + x, RIPPLE_H / 2 + y - k, k === 2 ? 1 : 2, k === 2 ? 1 : 2);
  const texture = scene.textures.addCanvas(RIPPLE, c);
  for (let f = 0; f < RIPPLE_FRAMES; f++) texture?.add(`${f}`, 0, f * RIPPLE_W, 0, RIPPLE_W, RIPPLE_H);
}

export interface PlainMob {
  readonly spot: SpotKey;
  readonly pack: PlainPack;
  tile: Tile;
}

interface Mob extends PlainMob {
  /** 다닐 수 있는 칸들(자리의 처음 계산). 하나면 움직이지 않는다(강적, 군주, 물속 무리) */
  readonly ground: readonly Tile[];
  readonly on: ReadonlySet<number>;
  from: Tile;
  /** 걷기 시작한 때와, 이 몬스터가 1초 안에서 늦게 떼는 만큼 */
  stepAt: number;
  readonly late: number;
  readonly big: boolean;
  /** 닿는 거리와 길찾기가 비켜 갈 칸 */
  readonly touch: number;
  readonly room: number;
  /** 내가 뒤에 있어 비쳐 보이는 중 */
  faded: boolean;
  /** 이름까지 보이는지(아니면 붓 점만) */
  named: boolean;
  /** 1이면 화면 오른쪽을 본다 */
  flip: boolean;
  /** 지금 칸 자리(소수) */
  x: number;
  y: number;
  shown: boolean;
  still: boolean;
  /** 싸우러 간 동안이나 쓰러지는 동안에는 닿지 않는다 */
  busy: boolean;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Image;
  /** 물속 무리면 그 물결과 솟은 만큼 */
  readonly lurk: Lurk | null;
}

interface Lurk {
  readonly ripple: Phaser.GameObjects.Image;
  up: boolean;
  /** 0 잠김, 1 다 솟음 */
  rise: number;
  /** 솟기 시작한 때 */
  at: number;
}
/** 물 위에 보이는 만큼(그림 높이의 비율) */
const seenOf = (l: Lurk) => (1 - (1 - l.rise) ** 2) * (1 - SUNK);

const partsOf = (m: Mob) => (m.lurk ? [m.image, m.shadow, m.tag, m.lurk.ripple] : [m.image, m.shadow, m.tag]);

export interface MobsHost {
  scene: Phaser.Scene;
  world: World;
  spots: HillSpots;
  /** 화면을 돌리는 동안 땅 점을 따라가게 하고, 다 돌면 다시 놓는다 */
  turning(obj: Phaser.GameObjects.Image, at: () => { x: number; y: number }): void;
  still(obj: Phaser.GameObjects.Image): void;
}

const keyOf = (x: number, y: number) => x * 1000 + y;
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const;

/** 이만큼(칸) 가까우면 이름이 보이고, 멀면 붓 점만 보인다 */
const NAME_NEAR = 8;
/** 이름은 나무와 밤 색보다 앞에 그린다(GameScene의 DEPTH_DARKNESS 위) */
const TAG_DEPTH = 50_002;
/** 큰 것 뒤에 내가 있을 때의 진하기 */
const FADED = 0.45;
/** 세기마다의 글씨 색(ink.css의 재, 뼈, 불, 멍보다 조금 붉은 것) */
const COLORS = { weak: '#a89c8b', calm: '#eee4d0', hard: '#f59a45', danger: '#ff7257', elite: '#eee4d0', lord: '#eee4d0' } as const;
type Look = keyof typeof COLORS;

const lookOf = (pack: PlainPack): Look => (pack.spot.includes(':court:') ? 'lord' : pack.spot.includes(':pass:') ? 'elite' : pack.weak ? 'weak' : (pack.grade ?? 'calm'));

/** 이름 밑에 까는 붓 자국(획 여섯 줄, 짧은 점)과 붓 글씨체. 맵에 들어올 때 읽고, 다 읽은 뒤에 이름을 그린다. 못 읽으면 글씨만 그린다 */
const tagInk: { stroke?: HTMLImageElement; tick?: HTMLImageElement } = {};
let inking: Promise<unknown> | null = null;
export function readyTagInk(): Promise<unknown> {
  const read = (name: 'stroke' | 'tick') =>
    new Promise<void>((done) => {
      const image = new Image();
      image.onload = () => {
        tagInk[name] = image;
        done();
      };
      image.onerror = () => done();
      image.src = assetUrl(`${import.meta.env.BASE_URL}sprites/trip/ink-${name}.webp`);
    });
  return (inking ??= Promise.all([read('stroke'), read('tick'), inkFont()]));
}

/** 붓 자국의 한 줄을 한 색으로 */
function dab(g: CanvasRenderingContext2D, image: HTMLImageElement | undefined, row: number, rows: number, color: string, x: number, y: number, w: number, h: number, alpha = 1) {
  if (!image) return;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  const k = c.getContext('2d')!;
  const tall = image.height / rows;
  k.drawImage(image, 0, tall * row, image.width, tall, 0, 0, c.width, c.height);
  k.globalCompositeOperation = 'source-in';
  k.fillStyle = color;
  k.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = alpha;
  g.drawImage(c, x, y);
  g.globalAlpha = 1;
}

/**
 * 머리 위 표시: 옅은 먹 자국 위의 붓글씨 이름, 강적과 군주는 붉은 획 위의 이름, 멀면 짧은 붓 점 하나(name이 빈 것).
 * 화면 크기 그대로 그려 두고 화면 배율만큼 줄여 놓으므로 어느 배율에서도 같은 크기로 또렷하다. 같은 이름과 색은 한 텍스처를 같이 쓴다.
 */
function tagTexture(scene: Phaser.Scene, look: Look, name: string) {
  const key = `plain-tag-${look}-${name}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true })!;
  if (!name) {
    c.width = 24;
    c.height = 12;
    dab(g, tagInk.tick, 0, 1, '#14100e', 0, 0, 24, 12);
    dab(g, tagInk.tick, 0, 1, COLORS[look], 3, 3, 18, 6);
  } else {
    const size = look === 'lord' ? 27 : look === 'elite' ? 23 : 18;
    const big = size > 18;
    const font = `400 ${size}px ${INK_FONT}`;
    g.font = font;
    const wide = Math.ceil(g.measureText(name).width);
    // 획의 왼쪽은 둥글고 오른쪽은 털이 길게 남는다.
    const left = big ? 18 : 10;
    c.width = wide + left + (big ? 36 : 20);
    c.height = Math.round(size * (big ? 1.75 : 1.45));
    const row = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 6;
    dab(g, tagInk.stroke, row, 6, look === 'lord' ? '#a3261b' : look === 'elite' ? '#7c2118' : '#14100e', 0, 0, c.width, c.height, big ? 1 : 0.72);
    g.font = font;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = big ? 'rgba(20,16,14,.55)' : 'rgba(20,16,14,.85)';
    g.strokeText(name, left, c.height / 2 + 1);
    g.fillStyle = COLORS[look];
    g.fillText(name, left, c.height / 2 + 1);
  }
  scene.textures.addCanvas(key, c);
  return key;
}

export class PlainMobs {
  private readonly all = new Map<SpotKey, Mob>();
  private readonly packs: readonly PlainPack[];
  /** 몬스터가 들어가지 않는 칸: 길 끝과 쉼터 둘레 */
  private readonly keepOut = new Set<number>();
  private readonly frames: (typeof FRAMES)[Sheet];
  private turnAt = 0;
  private lastAt = 0;
  private tagsShown = true;
  /** 이름과 비침을 마지막으로 맞춘 내 칸과 화면 배율 */
  private lookedAt = -1;
  private zoom = 0;
  /** 잰 값(성능 확인용) */
  readonly stats = { steps: 0, frames: 0, ms: 0, seen: 0 };

  constructor(
    private readonly host: MobsHost,
    map: string,
    private readonly sheet: Sheet,
    packs: readonly PlainPack[],
    private readonly nameOf: (lead: string) => string,
  ) {
    this.frames = FRAMES[sheet];
    this.packs = packs.filter((p) => p.spot.startsWith(`${map}:`) && this.frames[p.lead]);
    const { world, spots } = host;
    if (spots.field?.some(([, , , more]) => more?.lurk)) rippleTexture(host.scene);
    const clear = ({ x, y }: Tile, r: number) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) this.keepOut.add(keyOf(x + dx, y + dy));
    };
    for (const portal of world.portals) {
      clear(portal, 3);
      clear(portal.landing, 3);
    }
    for (const [x, y] of spots.rest ?? []) clear({ x, y }, 5);
  }

  /** 그 자리의 다닐 칸들: 가운데에서 걸어서 닿는 같은 터 안의 칸 */
  private groundOf(spot: SpotKey): Tile[] {
    const [, kind, n] = spot.split(':');
    const { spots, world } = this.host;
    if (kind !== 'field') {
      const at = spots[kind as 'pass' | 'court']?.[+n];
      return at ? [{ x: at[0], y: at[1] }] : [];
    }
    const field = spots.field?.[+n];
    if (!field) return [];
    const [cx, cy, r, more] = field;
    // 물속의 것은 가운데 물 칸에서 움직이지 않는다.
    if (more?.lurk) return [{ x: cx, y: cy }];
    const open = (x: number, y: number) => Math.hypot(x - cx, y - cy) <= r + 0.5 && world.isWalkable(x, y) && !this.keepOut.has(keyOf(x, y));
    const list: Tile[] = [];
    // 가운데가 막혀 있으면 가장 가까운 빈 칸에서 시작한다.
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (open(x, y)) list.push({ x, y });
    list.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
    if (!list.length) return [];
    const seen = new Set([keyOf(list[0].x, list[0].y)]);
    const out = [list[0]];
    for (let i = 0; i < out.length; i++) {
      for (const [dx, dy] of DIRS) {
        const to = { x: out[i].x + dx, y: out[i].y + dy };
        if (seen.has(keyOf(to.x, to.y)) || !open(to.x, to.y) || !world.canStep(out[i], dx, dy)) continue;
        seen.add(keyOf(to.x, to.y));
        out.push(to);
      }
    }
    return out;
  }

  /** 비어 있지 않은 자리에 세운다. 이미 서 있는 것은 그대로 둔다. quiet가 아니면 서서히 나타난다 */
  fill(gone: Partial<Record<string, number>>, now: number, me: Tile, quiet = false) {
    for (const pack of this.packs) {
      if (this.all.has(pack.spot) || (gone[pack.spot] ?? 0) > now) continue;
      const ground = this.groundOf(pack.spot);
      const free = quiet && ground.length === 1 ? ground : ground.filter((t) => cheb(t, me) >= CLEAR_OF_ME && !this.at(t));
      // 내가 그 터에 서 있으면 떠날 때까지 나오지 않는다. 처음 들어올 때 움직이지 않는 것은 바로 선다.
      if (!free.length) continue;
      this.add(pack, ground, free[Math.floor(Math.random() * free.length)], quiet);
    }
  }

  private at(t: Tile) {
    for (const m of this.all.values()) if (m.tile.x === t.x && m.tile.y === t.y) return m;
    return undefined;
  }

  private add(pack: PlainPack, ground: Tile[], tile: Tile, quiet: boolean) {
    const { scene } = this.host;
    const [, , w, h] = this.frames[pack.lead];
    const [, kind, n] = pack.spot.split(':');
    const wet = kind === 'field' && this.host.spots.field?.[+n]?.[3]?.lurk === true;
    const lurk: Lurk | null = wet ? { ripple: scene.add.image(0, 0, RIPPLE, '0'), up: false, rise: 0, at: 0 } : null;
    const image = scene.add.image(0, 0, keyOfSheet(this.sheet), pack.lead).setOrigin(0.5, 1);
    const shadow = scene.add.image(0, 0, 'jump-shadow').setScale(Math.max(1, (w * (FLOAT[pack.lead] ? 0.42 : h >= BIG_H ? 0.7 : 0.8)) / 18));
    const big = h >= BIG_H;
    const tag = scene.add.image(0, 0, tagTexture(scene, lookOf(pack), big ? this.nameOf(pack.lead) : '')).setOrigin(0.5, 1).setScale(1 / scene.cameras.main.zoom).setDepth(TAG_DEPTH);
    const m: Mob = {
      spot: pack.spot, pack, ground, on: new Set(ground.map((t) => keyOf(t.x, t.y))), tile: { ...tile }, from: { ...tile }, stepAt: -Infinity,
      late: (this.all.size * 97) % (TURN_MS - STEP_MS), big, touch: wet ? LURK_NEAR : h >= LORD_H ? TOUCH_LORD : big ? TOUCH_BIG : TOUCH, room: h >= LORD_H ? 3 : big || wet ? 2 : 1, faded: false, named: big, flip: Math.random() < 0.5, x: tile.x, y: tile.y, shown: true, still: false, busy: false, image, shadow, tag, lurk,
    };
    this.all.set(pack.spot, m);
    for (const obj of partsOf(m)) this.host.turning(obj, () => gridToWorld(m.x + 0.5, m.y + 0.5));
    this.reveal(m);
    this.lookedAt = -1;
    this.place(m, scene.time.now);
    if (!quiet) {
      for (const obj of partsOf(m)) obj.setAlpha(0);
      scene.tweens.add({ targets: partsOf(m), alpha: 1, duration: 500 });
    }
  }

  /** 화면 안인지, 물 위로 나왔는지에 맞춰 보이고 숨긴다 */
  private reveal(m: Mob) {
    const { shown, lurk } = m;
    const out = !lurk || lurk.rise > 0;
    m.image.setVisible(shown && out);
    m.shadow.setVisible(shown && !lurk);
    m.tag.setVisible(shown && this.tagsShown && (!lurk || lurk.up));
    lurk?.ripple.setVisible(shown);
  }

  /** 물속 무리: 내가 곁에 오면 솟고 물러나면 가라앉는다. 물결은 화면 안일 때만 넘긴다 */
  private wade(m: Mob, lurk: Lurk, me: Tile, now: number, passed: number) {
    const far = Math.hypot(m.x - me.x, m.y - me.y);
    if (lurk.up ? far > LURK_FAR : far <= LURK_NEAR) {
      lurk.up = !lurk.up;
      lurk.at = now;
      if (lurk.up) {
        m.flip = gridToWorld(me.x, me.y).x > gridToWorld(m.x, m.y).x;
        sound.play('plain_rise');
      }
      this.lookedAt = -1;
      this.reveal(m);
    }
    const goal = lurk.up ? 1 : 0;
    if (lurk.rise !== goal) {
      lurk.rise = lurk.up ? Math.min(1, lurk.rise + passed / RISE_MS) : Math.max(0, lurk.rise - passed / RISE_MS);
      m.still = false;
      this.reveal(m);
    }
    if (!m.shown) return;
    const frame = `${Math.floor((now + m.late * 7) / RIPPLE_MS) % RIPPLE_FRAMES}`;
    if (lurk.ripple.frame.name !== frame) lurk.ripple.setFrame(frame);
  }

  /** 서 있는 몬스터들 */
  get list(): readonly PlainMob[] {
    return [...this.all.values()];
  }

  /** 길찾기가 피할 칸: 몬스터의 칸과 그 둘레(큰 것은 더 넓게) */
  crowded(x: number, y: number) {
    for (const m of this.all.values()) if (!m.busy && Math.abs(m.tile.x - x) <= m.room && Math.abs(m.tile.y - y) <= m.room) return true;
    return false;
  }

  /** 눌러서 다가갈 칸. 물속의 것은 닿는 물가의 칸이고, 가라앉았으면 undefined */
  goalOf(spot: SpotKey, me: Tile): Tile | undefined {
    const m = this.all.get(spot);
    if (!m?.lurk) return m?.tile;
    if (!m.lurk.up) return undefined;
    let best: Tile | undefined;
    let near = Infinity;
    const { x: cx, y: cy } = m.tile;
    for (let y = cy - 2; y <= cy + 2; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        const far = Math.hypot(x - me.x, y - me.y);
        if (far >= near || Math.hypot(x - cx, y - cy) >= LURK_NEAR || !this.host.world.isWalkable(x, y)) continue;
        near = far;
        best = { x, y };
      }
    }
    return best;
  }

  /** 화면 자리(전투로 넘어가는 소용돌이의 가운데) */
  bodyOf(spot: SpotKey) {
    const m = this.all.get(spot);
    return m && { x: m.image.x, y: m.image.y - m.image.height / 2 };
  }

  /** 화면 점이 몬스터 그림 위면 그 자리(앞에 그린 쪽) */
  hit(wx: number, wy: number): SpotKey | undefined {
    let best: Mob | undefined;
    for (const m of this.all.values()) {
      if (m.busy || !m.shown || (m.lurk && !m.lurk.up) || (best && best.image.depth >= m.image.depth)) continue;
      const { x, y, width, height } = m.image;
      if (Math.abs(wx - x) <= (m.big ? width * 0.4 : width / 2 + 3) && wy <= y + 4 && wy >= y - height - 4) best = m;
    }
    return best?.spot;
  }

  /** 1초에 한 번: 터의 몬스터가 갈 칸을 정한다. calm이면 내 곁으로는 오지 않는다 */
  private decide(now: number, me: Tile, calm: boolean) {
    const { world } = this.host;
    for (const m of this.all.values()) {
      if (m.ground.length < 2 || m.busy) continue;
      m.from = m.tile;
      if (Math.random() < REST_CHANCE) continue;
      const first = Math.floor(Math.random() * DIRS.length);
      for (let i = 0; i < DIRS.length; i++) {
        const [dx, dy] = DIRS[(first + i * 3) % DIRS.length];
        const to = { x: m.tile.x + dx, y: m.tile.y + dy };
        if (!m.on.has(keyOf(to.x, to.y)) || !world.canStep(m.tile, dx, dy) || this.at(to) || (calm && cheb(to, me) <= 1)) continue;
        m.tile = to;
        m.stepAt = now + m.late;
        m.still = false;
        const right = gridToWorld(to.x, to.y).x - gridToWorld(m.from.x, m.from.y).x;
        if (right) m.flip = right > 0;
        break;
      }
    }
    this.stats.steps++;
  }

  /** 내가 칸을 옮겼거나 몬스터가 걸음을 정했을 때만: 가까운 것의 이름(서로 겹치면 가까운 쪽만)과, 나를 가린 큰 것의 비침을 맞춘다 */
  private look(me: Tile, zoom: number) {
    const cell = keyOf(me.x, me.y);
    if (cell === this.lookedAt && zoom === this.zoom) return;
    this.lookedAt = cell;
    this.zoom = zoom;
    const { scene, world } = this.host;
    const mine = gridToWorld(me.x + 0.5, me.y + 0.5);
    mine.y -= world.walkLift(me.x, me.y, me.x, me.y, 1);
    const depth = depthOf(me.x, me.y);
    const used: { x: number; y: number; w: number; h: number }[] = [];
    const list = [...this.all.values()].sort((a, b) => +b.big - +a.big || cheb(a.tile, me) - cheb(b.tile, me));
    for (const m of list) {
      if (m.lurk && !m.lurk.up) continue;
      const { width, height } = m.image;
      if (m.big) {
        const faded = depth < m.image.depth && Math.abs(mine.x - m.image.x) < width * 0.45 && mine.y < m.image.y - 6 && mine.y > m.image.y - height - 6;
        if (faded !== m.faded) {
          m.faded = faded;
          scene.tweens.add({ targets: m.image, alpha: faded ? FADED : 1, duration: 160 });
        }
      }
      const near = m.big || cheb(m.tile, me) <= NAME_NEAR;
      const look = lookOf(m.pack);
      let key = near ? tagTexture(scene, look, this.nameOf(m.pack.lead)) : '';
      if (near) {
        // 걸어갈 칸에서의 자리로 견준다.
        const at = gridToWorld(m.tile.x + 0.5, m.tile.y + 0.5);
        const { width: w, height: h } = scene.textures.get(key).getSourceImage();
        const box = { x: at.x, y: at.y - world.walkLift(m.tile.x, m.tile.y, m.tile.x, m.tile.y, 1) - height, w: w / zoom, h: h / zoom };
        if (!m.big && used.some((u) => Math.abs(u.x - box.x) < (u.w + box.w) / 2 && Math.abs(u.y - box.y) < Math.max(u.h, box.h))) key = '';
        else used.push(box);
      }
      m.named = !!key;
      key ||= tagTexture(scene, look, '');
      if (m.tag.texture.key !== key) m.tag.setTexture(key);
      if (m.tag.scaleX !== 1 / zoom) m.tag.setScale(1 / zoom);
    }
  }

  update(me: Tile, calm: boolean) {
    const t0 = performance.now();
    const { scene } = this.host;
    const now = scene.time.now;
    const passed = Math.min(100, now - this.lastAt);
    this.lastAt = now;
    if (now >= this.turnAt) {
      this.turnAt = now + TURN_MS;
      this.decide(now, me, calm);
      this.lookedAt = -1;
    }
    this.look(me, scene.cameras.main.zoom);
    const view = scene.cameras.main.worldView;
    let seen = 0;
    for (const m of this.all.values()) {
      const t = Math.min(1, Math.max(0, (now - m.stepAt) / STEP_MS));
      m.x = m.from.x + (m.tile.x - m.from.x) * t;
      m.y = m.from.y + (m.tile.y - m.from.y) * t;
      if (m.busy) continue;
      const at = gridToWorld(m.x + 0.5, m.y + 0.5);
      const inside = at.x > view.x - VIEW_MARGIN && at.x < view.right + VIEW_MARGIN && at.y > view.y - VIEW_MARGIN && at.y < view.bottom + VIEW_MARGIN + m.image.height;
      if (inside !== m.shown) {
        m.shown = inside;
        m.still = false;
        this.reveal(m);
      }
      if (m.lurk) this.wade(m, m.lurk, me, now, passed);
      if (!inside) continue;
      seen++;
      if (t < 1 || !m.still) this.place(m, now, t);
      m.still = t >= 1;
      if (m.ground.length < 2 && m.image.visible) {
        const breath = 1 + 0.018 * Math.sin((now / BREATH_MS) * Math.PI * 2 + m.late);
        if (Math.abs(breath - m.image.scaleY) > 0.004) m.image.scaleY = breath;
      }
    }
    this.stats.frames++;
    this.stats.seen = seen;
    this.stats.ms += performance.now() - t0;
  }

  private place(m: Mob, _now: number, t = 1) {
    const at = gridToWorld(m.x + 0.5, m.y + 0.5);
    const ground = this.host.world.walkLift(m.from.x, m.from.y, m.tile.x, m.tile.y, t);
    // 그림이 한 장이라 걸음마다 두 번 가볍게 뛴다.
    const hop = t < 1 ? HOP * Math.abs(Math.sin(t * Math.PI * 2)) : 0;
    const y = at.y - ground;
    const float = FLOAT[m.pack.lead] ?? 0;
    m.image.setPosition(at.x, y + (m.big ? 8 : 5) - hop - float);
    if (m.image.flipX !== m.flip) m.image.setFlipX(m.flip);
    m.shadow.setPosition(at.x, y);
    let tall = m.image.height;
    if (m.lurk) {
      // 물낯 아래는 잘라 내고, 솟은 만큼만 물 위에 놓는다.
      const { width, height } = m.image;
      tall = Math.round(height * seenOf(m.lurk));
      m.image.setCrop(0, 0, width, tall).setY(y + 4 + height - tall);
      m.lurk.ripple.setPosition(at.x, y);
    }
    m.tag.setPosition(at.x, y - tall - float - 1);
    // 깊이는 네 칸으로만 나눠 고친다(고칠 때마다 장면 전체를 다시 줄 세우므로).
    const depth = Math.round((t < 1 ? depthOf(m.x, m.y) : depthOf(m.tile.x, m.tile.y)) / 2.5) * 2.5;
    keepDepth(m.shadow, depth);
    if (m.lurk) keepDepth(m.lurk.ripple, depth);
    keepDepth(m.image, depth + 0.8);
  }

  /** 화면을 돌린 뒤 모두 다시 놓는다 */
  redraw() {
    for (const m of this.all.values()) {
      const t = m.x === m.tile.x && m.y === m.tile.y ? 1 : 0.5;
      this.place(m, 0, t);
    }
  }

  /** 내 그림(칸, 소수)에 닿은 몬스터 */
  touching(x: number, y: number): PlainMob | undefined {
    let best: Mob | undefined;
    let near = Infinity;
    const now = this.host.scene.time.now;
    for (const m of this.all.values()) {
      if (m.busy || (m.lurk && (!m.lurk.up || now - m.lurk.at < RISE_MS + LURK_WAIT_MS))) continue;
      const far = Math.hypot(m.x - x, m.y - y);
      if (far < m.touch && far < near) {
        near = far;
        best = m;
      }
    }
    return best;
  }

  /** 싸우러 간 동안 닿지 않게 하거나 되돌린다 */
  hold(spot: SpotKey, on: boolean) {
    const m = this.all.get(spot);
    if (m) m.busy = on;
  }

  /** 길목을 가로막는다: 내 앞 칸으로 한 걸음에 나선다 */
  bar(spot: SpotKey, to: Tile) {
    const m = this.all.get(spot);
    if (!m) return;
    const { scene } = this.host;
    const from = gridToWorld(m.x, m.y).x;
    m.from = m.tile;
    m.tile = { ...to };
    m.stepAt = scene.time.now - STEP_MS / 2;
    m.flip = gridToWorld(to.x, to.y).x > from;
    m.still = false;
  }

  /** 이겼다: 쓰러지며 사라진다 */
  fall(spot: SpotKey) {
    const m = this.all.get(spot);
    if (!m) return;
    this.all.delete(spot);
    m.busy = true;
    const { scene } = this.host;
    m.tag.setVisible(false);
    const { lurk } = m;
    if (lurk) {
      // 물속의 것은 쓰러지지 않고 가라앉는다.
      m.image.setVisible(m.shown);
      scene.tweens.add({ targets: lurk, rise: 0, duration: FALL_MS, onUpdate: () => this.place(m, 0) });
      scene.tweens.add({ targets: [m.image, lurk.ripple], alpha: 0, delay: FALL_MS * 0.4, duration: FALL_MS, onComplete: () => this.drop(m) });
      return;
    }
    scene.tweens.add({ targets: m.shadow, alpha: 0, duration: FALL_MS });
    scene.tweens.add({ targets: m.image, angle: m.flip ? -80 : 80, y: m.image.y - 3, duration: FALL_MS * 0.6, ease: 'Quad.easeIn' });
    scene.tweens.add({ targets: m.image, alpha: 0, delay: FALL_MS * 0.55, duration: FALL_MS, onComplete: () => this.drop(m) });
  }

  private drop(m: Mob) {
    for (const obj of partsOf(m)) {
      this.host.still(obj);
      obj.destroy();
    }
  }

  /** 인터페이스를 숨기면 머리 위 표시도 숨긴다 */
  showTags(on: boolean) {
    this.tagsShown = on;
    for (const m of this.all.values()) this.reveal(m);
  }

  destroy() {
    for (const m of this.all.values()) {
      this.host.scene.tweens.killTweensOf([...partsOf(m), ...(m.lurk ? [m.lurk] : [])]);
      this.drop(m);
    }
    this.all.clear();
  }
}
