import type Phaser from 'phaser';
import { assetUrl } from '../assetUrl';
import { depthOf, gridToWorld, keepDepth } from '../iso';
import type { PlainPack, SpotKey } from '../net/plains';
import type { HillSpots } from './hillMaps';
import type { Tile, World } from './world';

/**
 * 평원 맵 위의 몬스터(2026-12-27): 자리(HillMap.spots)마다 무리의 앞장 하나가 서고, 터의 몬스터는 1초에 한 칸씩 어슬렁거린다. 길목과 돌마당의 것은 제자리에서 숨만 쉰다.
 * 나에게만 보이는 것이라 자리는 이 화면이 정하고, 이겼는지와 다시 나오는 때는 서버가 정한다(net/plains.ts).
 * 가벼움: 어디로 갈지는 1초에 한 번만 정하고, 화면 밖이면 칸만 바꾸고 그리지 않는다. 서 있는 것은 자리와 깊이를 고치지 않는다.
 */

/** 한 걸음에 걸리는 때(ms)와 다음 걸음을 정하는 사이 */
const STEP_MS = 760;
const TURN_MS = 1000;
/** 이만큼(1초마다)은 걷지 않고 서 있는다 */
const REST_CHANCE = 0.22;
/** 그림이 이만큼 가까워지면 닿은 것(칸) */
const TOUCH = 0.58;
/** 움직이지 않는 큰 것은 조금 멀리서도 닿는다 */
const TOUCH_BIG = 1.45;
/** 새로 나오는 자리는 나에게서 이만큼 떨어진 칸(칸) */
const CLEAR_OF_ME = 4;
const HOP = 5;
const BREATH_MS = 2200;
const FALL_MS = 420;
const VIEW_MARGIN = 70;

const TEXTURE = 'plain-foes';
/** public/sprites/trip/field.png의 칸(x, y, 너비, 높이). 그림은 모두 화면 왼쪽을 본다 */
const FRAMES: Readonly<Record<string, readonly [number, number, number, number]>> = {
  rat: [167, 95, 32, 36],
  dog: [200, 95, 37, 31],
  slime: [0, 140, 35, 29],
  archer: [87, 95, 37, 39],
  spear: [44, 95, 42, 42],
  bandit: [0, 95, 43, 44],
  boar: [125, 95, 41, 39],
  scarecrow: [171, 0, 48, 48],
  knight: [126, 0, 44, 62],
  chief: [64, 0, 61, 64],
  minotaur: [0, 0, 63, 94],
};

let reading: Promise<void> | null = null;
/** 몬스터 그림 한 장을 읽는다(처음 한 번) */
export function readyFoeArt(scene: Phaser.Scene): Promise<void> {
  reading ??= new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const texture = scene.textures.addImage(TEXTURE, image);
      for (const [name, [x, y, w, h]] of Object.entries(FRAMES)) texture?.add(name, 0, x, y, w, h);
      resolve();
    };
    image.onerror = () => {
      reading = null;
      reject(new Error('field.png'));
    };
    image.src = assetUrl(`${import.meta.env.BASE_URL}sprites/trip/field.png`);
  });
  return reading;
}

export interface PlainMob {
  readonly spot: SpotKey;
  readonly pack: PlainPack;
  tile: Tile;
}

interface Mob extends PlainMob {
  /** 다닐 수 있는 칸들(자리의 처음 계산). 하나면 움직이지 않는다 */
  readonly ground: readonly Tile[];
  readonly on: ReadonlySet<number>;
  from: Tile;
  /** 걷기 시작한 때와, 이 몬스터가 1초 안에서 늦게 떼는 만큼 */
  stepAt: number;
  readonly late: number;
  readonly big: boolean;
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
}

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

const TAG_RES = 3;
/** 머리 위 숫자. 같은 숫자는 한 텍스처를 같이 쓴다 */
function tagTexture(scene: Phaser.Scene, pack: PlainPack) {
  const key = `plain-power-${pack.power}${pack.weak ? '-weak' : ''}`;
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const font = `700 ${8 * TAG_RES}px sans-serif`;
  g.font = font;
  const text = String(pack.power);
  c.width = Math.ceil(g.measureText(text).width) + 5 * TAG_RES;
  c.height = 11 * TAG_RES;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(14,36,51,.72)';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = pack.weak ? '#a9bcc0' : '#ffffff';
  g.fillText(text, c.width / 2, c.height / 2 + TAG_RES / 2);
  scene.textures.addCanvas(key, c);
  return key;
}

export class PlainMobs {
  private readonly all = new Map<SpotKey, Mob>();
  private readonly packs: readonly PlainPack[];
  /** 몬스터가 들어가지 않는 칸: 길 끝과 쉼터 둘레 */
  private readonly keepOut = new Set<number>();
  private turnAt = 0;
  private tagsShown = true;
  /** 잰 값(성능 확인용) */
  readonly stats = { steps: 0, frames: 0, ms: 0, seen: 0 };

  constructor(
    private readonly host: MobsHost,
    map: string,
    packs: readonly PlainPack[],
  ) {
    this.packs = packs.filter((p) => p.spot.startsWith(`${map}:`) && FRAMES[p.lead]);
    const { world, spots } = host;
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
    const [cx, cy, r] = field;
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
      const free = ground.filter((t) => cheb(t, me) >= CLEAR_OF_ME && !this.at(t));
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
    const [, , w, h] = FRAMES[pack.lead];
    const image = scene.add.image(0, 0, TEXTURE, pack.lead).setOrigin(0.5, 1);
    const shadow = scene.add.image(0, 0, 'jump-shadow').setScale(Math.max(1, (w * 0.8) / 18));
    const tag = scene.add.image(0, 0, tagTexture(scene, pack)).setOrigin(0.5, 1).setScale(1 / TAG_RES);
    const big = h > 55;
    const m: Mob = {
      spot: pack.spot, pack, ground, on: new Set(ground.map((t) => keyOf(t.x, t.y))), tile: { ...tile }, from: { ...tile }, stepAt: -Infinity,
      late: (this.all.size * 97) % (TURN_MS - STEP_MS), big, flip: Math.random() < 0.5, x: tile.x, y: tile.y, shown: true, still: false, busy: false, image, shadow, tag,
    };
    this.all.set(pack.spot, m);
    for (const obj of [image, shadow, tag]) this.host.turning(obj, () => gridToWorld(m.x + 0.5, m.y + 0.5));
    tag.setVisible(this.tagsShown);
    this.place(m, scene.time.now);
    if (!quiet) {
      for (const obj of [image, shadow, tag]) obj.setAlpha(0);
      scene.tweens.add({ targets: [image, shadow, tag], alpha: 1, duration: 500 });
    }
  }

  /** 서 있는 몬스터들 */
  get list(): readonly PlainMob[] {
    return [...this.all.values()];
  }

  /** 길찾기가 피할 칸: 몬스터의 칸과 바로 옆 */
  crowded(x: number, y: number) {
    for (const m of this.all.values()) if (!m.busy && Math.abs(m.tile.x - x) <= (m.big ? 2 : 1) && Math.abs(m.tile.y - y) <= (m.big ? 2 : 1)) return true;
    return false;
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
      if (m.busy || !m.shown || (best && best.image.depth >= m.image.depth)) continue;
      const { x, y, width, height } = m.image;
      if (Math.abs(wx - x) <= width / 2 + 3 && wy <= y + 4 && wy >= y - height - 4) best = m;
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

  update(me: Tile, calm: boolean) {
    const t0 = performance.now();
    const { scene } = this.host;
    const now = scene.time.now;
    if (now >= this.turnAt) {
      this.turnAt = now + TURN_MS;
      this.decide(now, me, calm);
    }
    const view = scene.cameras.main.worldView;
    let seen = 0;
    for (const m of this.all.values()) {
      const t = Math.min(1, Math.max(0, (now - m.stepAt) / STEP_MS));
      m.x = m.from.x + (m.tile.x - m.from.x) * t;
      m.y = m.from.y + (m.tile.y - m.from.y) * t;
      if (m.busy) continue;
      const at = gridToWorld(m.x + 0.5, m.y + 0.5);
      const inside = at.x > view.x - VIEW_MARGIN && at.x < view.right + VIEW_MARGIN && at.y > view.y - VIEW_MARGIN && at.y < view.bottom + VIEW_MARGIN * 2;
      if (inside !== m.shown) {
        m.shown = inside;
        m.still = false;
        m.image.setVisible(inside);
        m.shadow.setVisible(inside);
        m.tag.setVisible(inside && this.tagsShown);
      }
      if (!inside) continue;
      seen++;
      if (t < 1 || !m.still) this.place(m, now, t);
      m.still = t >= 1;
      if (m.ground.length < 2) {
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
    m.image.setPosition(at.x, y + 5 - hop);
    if (m.image.flipX !== m.flip) m.image.setFlipX(m.flip);
    m.shadow.setPosition(at.x, y);
    m.tag.setPosition(at.x, y - m.image.height - 1);
    // 깊이는 네 칸으로만 나눠 고친다(고칠 때마다 장면 전체를 다시 줄 세우므로).
    const depth = Math.round((t < 1 ? depthOf(m.x, m.y) : depthOf(m.tile.x, m.tile.y)) / 2.5) * 2.5;
    keepDepth(m.shadow, depth);
    keepDepth(m.image, depth + 0.8);
    keepDepth(m.tag, depth + 0.9);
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
    for (const m of this.all.values()) {
      if (m.busy) continue;
      const far = Math.hypot(m.x - x, m.y - y);
      if (far < (m.big ? TOUCH_BIG : TOUCH) && far < near) {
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
    scene.tweens.add({ targets: m.shadow, alpha: 0, duration: FALL_MS });
    scene.tweens.add({ targets: m.image, angle: m.flip ? -80 : 80, y: m.image.y - 3, duration: FALL_MS * 0.6, ease: 'Quad.easeIn' });
    scene.tweens.add({ targets: m.image, alpha: 0, delay: FALL_MS * 0.55, duration: FALL_MS, onComplete: () => this.drop(m) });
  }

  private drop(m: Mob) {
    for (const obj of [m.image, m.shadow, m.tag]) {
      this.host.still(obj);
      obj.destroy();
    }
  }

  /** 인터페이스를 숨기면 머리 위 숫자도 숨긴다 */
  showTags(on: boolean) {
    this.tagsShown = on;
    for (const m of this.all.values()) m.tag.setVisible(on && m.shown);
  }

  destroy() {
    for (const m of this.all.values()) {
      this.host.scene.tweens.killTweensOf([m.image, m.shadow, m.tag]);
      this.drop(m);
    }
    this.all.clear();
  }
}
