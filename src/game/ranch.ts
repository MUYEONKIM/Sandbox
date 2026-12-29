import type Phaser from 'phaser';
import { animalFrame, animalSheet, animalSize, type RanchAction, type RanchSpecies } from '../art/ranchAnimals';
import { depthOf, tileCenter, viewTurn } from '../iso';
import { goodsLabel } from '../net/goods';
import { pasture, ranchAction, ranchState, type Animal, type RanchState } from '../net/ranch';
import { ranchSound } from '../sound/ranch';
import type { NameTags } from '../ui/nametags';
import { ranchWindow } from '../ui/ranch';
import { kstHour } from './daylight';
import { moments } from './moments';
import type { Economy } from './economy';
import { barnNo, myBarn, setRanch } from './ranchGate';
import {
  BARN_STALLS, BARN_TROUGHS, BARN_WATER, barnTile, RANCH_FIELDS, RANCH_MUD, RANCH_PERCHES,
  RANCH_SWIM, RANCH_TROUGHS,
} from './ranchPlan';
import type { Tile, World } from './world';
import { XMAS } from './xmasFlag';

interface Route {
  from: Tile;
  to: Tile;
  swim?: number;
  up?: number;
  special?: boolean;
}

interface Walker {
  animal: Animal;
  route: Route;
  pos: Tile;
  image?: Phaser.GameObjects.Image;
  shadow?: Phaser.GameObjects.Ellipse;
  tag?: string;
  seen?: boolean;
  joy: number;
  step: number;
}

interface Prop extends Tile {
  kind: string;
  image?: Phaser.GameObjects.Image;
}

const distance = (a: Tile, b: Tile) => Math.hypot(a.x - b.x, a.y - b.y);
const stride = { hen: 70, duck: 85, pig: 100, sheep: 110, goat: 90, cow: 135 };
const propKey = (name: string) => 'sprites/ranch/props/' + name + '.webp';

// 번호 순서로 서로 다른 짧은 길을 하나씩 맡긴다. 길 끝도 다른 길의 칸에서 떨어져 있다.
function routes(world: World, species: RanchSpecies): Route[] {
  const paths: Route[] = [];
  if (species === 'duck') {
    for (let i = 0; i < 4; i++) {
      const from = { x: RANCH_SWIM[0][0], y: RANCH_SWIM[0][1] };
      paths.push({ from, to: from, swim: i * RANCH_SWIM.length / 4 });
    }
  }
  if (species === 'goat') {
    for (const { at: [x, y], up } of RANCH_PERCHES) paths.push({ from: { x, y }, to: { x, y }, up, special: true });
  }
  const [x0, y0, x1, y1] = RANCH_FIELDS[species].graze;
  const large = species === 'cow' || species === 'sheep';
  const clear = (x: number, y: number) => world.isWalkable(x, y) &&
    (species !== 'duck' || RANCH_SWIM.every(([u, v]) => Math.hypot(u - x, v - y) >= 2)) &&
    (species !== 'goat' || RANCH_PERCHES.every(({ at: [u, v] }) => Math.hypot(u - x, v - y) >= 2));
  for (let y = y0; y <= y1; y += large ? 3 : 2) {
    for (let x = x0; x <= x1; x += large ? 4 : 3) {
      const from = { x, y };
      if (!clear(x, y)) continue;
      const to = x < x1 && clear(x + 1, y) && !world.crossesFence(from, { x: x + 1, y }) ? { x: x + 1, y } : from;
      const special = species === 'pig' && Math.hypot(to.x - RANCH_MUD.x, y - RANCH_MUD.y) < RANCH_MUD.r;
      paths.push({ from, to, special });
    }
  }
  if (species === 'pig') paths.sort((a, b) => Number(b.special) - Number(a.special));
  return paths;
}

function move(w: Walker, now: number, inside: boolean, night: boolean, me: Tile, elapsed: number) {
  const { animal: a, route: r, pos } = w;
  const ms = now + a.id * 1777;
  let action: RanchAction = 'idle';
  let facing = a.id % 4;
  let clock = ms;
  if (r.swim !== undefined) {
    const t = (now / 1800 + r.swim) % RANCH_SWIM.length;
    const i = Math.floor(t);
    const [x, y] = RANCH_SWIM[i];
    const [u, v] = RANCH_SWIM[(i + 1) % RANCH_SWIM.length];
    pos.x = x + (u - x) * (t - i);
    pos.y = y + (v - y) * (t - i);
    facing = u !== x ? (u > x ? 1 : 3) : v > y ? 0 : 2;
    action = 'special';
  } else {
    const len = distance(r.from, r.to);
    const pace = stride[a.species] * 8 / ((a.species === 'cow' ? .75 : .5) - (a.young ? .25 : 0));
    const half = len * pace + 4100 + (a.id % 5) * 520;
    const t = ms % (2 * half);
    const outward = t < half;
    const delta = Math.min(len, (t % half) / pace);
    let d = outward ? delta : len - delta;
    let walking = delta < len;
    if (inside) {
      const greet = a.mine && distance(me, r.to) < 5;
      const goal = greet ? len : night ? 0 : d;
      const step = Math.min(elapsed / pace, Math.abs(goal - w.step));
      walking = step > 0;
      facing = (r.to.y > r.from.y) === (goal > w.step) ? 0 : 2;
      w.step += Math.sign(goal - w.step) * step;
      d = w.step;
      if (!walking) facing = r.to.y > r.from.y ? 0 : 2;
      if (!greet && night && !walking) action = 'sleep';
    } else if (len) facing = outward ? 1 : 3;
    const fraction = len ? d / len : 0;
    pos.x = r.from.x + (r.to.x - r.from.x) * fraction;
    pos.y = r.from.y + (r.to.y - r.from.y) * fraction;
    if (walking) {
      action = 'walk';
      clock = d * pace;
    } else if (action !== 'sleep') {
      if (r.special || (!inside && ['hen', 'sheep', 'cow'].includes(a.species) && !outward)) action = 'special';
      else if (t % half > half - 2700) action = 'eat';
    }
  }
  if (w.joy > now) action = 'happy';
  return { facing: (facing + 4 - viewTurn()) % 4, action, clock };
}

const grown = new Set<number>();

function firstGrown(a: Animal) {
  if (grown.has(a.id)) return;
  grown.add(a.id);
  const key = 'ranch.grown.' + a.id;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    // 저장 공간이 없어도 접속한 동안은 한 번만 알린다.
  }
  moments.after('grown', () => ({ item: a.species }));
}

const loading = new Set<string>();
// 화면에 들어온 그림만 읽는다. 맵을 떠나도 이미 읽은 같은 빛깔의 시트를 다시 올리지 않는다.
function ready(scene: Phaser.Scene, key: string, sheet = false) {
  const textures = scene.textures;
  if (textures.exists(key)) return true;
  if (!loading.has(key)) {
    loading.add(key);
    const source = new Image();
    source.onload = () => {
      loading.delete(key);
      if (textures.exists(key)) return;
      if (sheet) textures.addSpriteSheet(key, source, { frameWidth: 48, frameHeight: 40 });
      else textures.addImage(key, source);
    };
    source.onerror = () => loading.delete(key);
    source.src = import.meta.env.BASE_URL + key;
  }
  return false;
}

/** 지금 서 있는 맵의 것. 축사를 받거나 넓히면 맵을 다시 세우므로, 열려 있던 창은 늘 여기에 알린다. */
let live: Ranch | null = null;

export class Ranch {
  static includes(id: string) {
    return id === 'ranch' || barnNo(id) !== 0;
  }

  private readonly walkers: Walker[] = [];
  private readonly props: Prop[] = [];
  private busy = false;
  private gone = false;
  private filled = false;
  private last = 0;
  private lastTurn = -1;
  private nextCheck = 0;
  private day = -1;
  private night = false;
  private retry = 0;
  private version = 0;
  private readonly barn: number;

  constructor(
    private readonly scene: Phaser.Scene,
    map: string,
    private readonly world: World,
    private readonly tags: NameTags,
    private readonly economy: Economy,
    private readonly toast: (line: string) => void,
    private readonly resize: () => void,
  ) {
    live = this;
    this.barn = barnNo(map);
    if (this.barn) {
      for (const at of BARN_TROUGHS) this.props.push({ ...barnTile(at), kind: 'trough' });
      this.props.push({ ...barnTile(BARN_WATER), kind: 'water' });
    } else {
      for (const { kind, at: [x, y] } of RANCH_TROUGHS) this.props.push({ kind, x, y });
    }
    for (const p of this.props) {
      world.block(p.x, p.y);
      if (p.kind === 'trough') world.block(p.x + 1, p.y);
    }
    ready(scene, propKey('heart'));
  }

  private async refresh() {
    const ticket = ++this.version;
    const state = this.barn ? await ranchState(this.barn) : null;
    const animals = this.barn ? state?.animals ?? [] : this.night ? [] : await pasture();
    if (this.gone || ticket !== this.version) return;
    if (state && 'fodder' in state) this.filled = Number(state.fodder) > 0;
    this.clearAnimals();
    const paths = new Map<RanchSpecies, Route[]>();
    for (const a of animals) {
      let route: Route | undefined;
      if (this.barn) {
        const stall = BARN_STALLS[this.walkers.length];
        if (stall) route = { from: barnTile(stall.bed), to: barnTile(stall.out) };
      } else {
        if (!paths.has(a.species)) paths.set(a.species, routes(this.world, a.species));
        route = paths.get(a.species)!.shift();
      }
      if (route) this.walkers.push({ animal: a, route, pos: { ...route.from }, joy: 0, step: 0 });
    }
    // 자리를 다 정한 다음에만 화면에 보일 순서를 바꾼다.
    if (!this.barn) this.walkers.sort((a, b) => Number(b.animal.mine) - Number(a.animal.mine));
  }

  private sync(state: RanchState) {
    if (this.gone) return;
    const changed = setRanch({ on: true, barn: state.barn, level: state.level }, true);
    if (changed) {
      this.resize();
      return;
    }
    this.filled = state.fodder > 0;
    for (const w of this.walkers) {
      const a = state.animals.find((a) => a.id === w.animal.id);
      if (!a) continue;
      if (w.tag && a.name !== w.animal.name) this.tags.setLabel(w.tag, a.name);
      w.animal = a;
    }
    if (!this.barn && state.animals.some((a) => !this.walkers.some((w) => w.animal.id === a.id))) void this.refresh();
  }

  get first() { return !myBarn(); }

  open() {
    ranchWindow(document.getElementById('hud')!, this.economy, 'adopt', (s) => live?.sync(s));
  }

  private trough(me: Tile, goal?: Tile) {
    return this.barn && myBarn() === 'barn' + this.barn && this.props.some((p) =>
      p.kind === 'trough' && Math.abs(me.y - p.y) <= 2 && me.x >= p.x - 2 && me.x <= p.x + 3 &&
      (!goal || (goal.x === p.x || goal.x === p.x + 1) && Math.abs(goal.y - p.y) <= 1));
  }

  private near(me: Tile, wx?: number, wy?: number) {
    let best: Walker | undefined;
    let range = Infinity;
    for (const w of this.walkers) {
      if (!w.animal.mine || w.animal.petted || !w.image?.visible || distance(me, w.pos) > 2.4) continue;
      const d = wx === undefined || wy === undefined ? distance(me, w.pos) : Math.hypot(w.image.x - wx, w.image.y - 9 - wy);
      if (wx !== undefined && d > 15) continue;
      if (d < range) { best = w; range = d; }
    }
    return best;
  }

  hint(me: Tile) {
    if (this.trough(me)) return '여물통';
    const w = this.near(me);
    return w ? '쓰다듬기 · ' + w.animal.name : null;
  }

  use(me: Tile, goal?: Tile, wx?: number, wy?: number) {
    const w = this.near(me, wx, wy);
    if ((!goal || !w) && this.trough(me, goal)) {
      ranchWindow(document.getElementById('hud')!, this.economy, 'fill', (s) => live?.sync(s));
      return true;
    }
    if (!w) return false;
    if (!this.busy) void this.act(w, 'pet');
    return true;
  }

  private async act(w: Walker, verb: 'gather' | 'pet') {
    this.busy = true;
    try {
      const state = await ranchAction(this.economy, verb, { animal: w.animal.id });
      if (this.gone) return;
      if (typeof state === 'string') {
        this.retry = Date.now() + 8000;
        this.toast(state);
        if (verb === 'gather') void this.refresh();
        return;
      }
      this.sync(state);
      const { species } = w.animal;
      if (verb === 'pet') {
        w.joy = Date.now() + 1050;
        ranchSound(species);
        const key = propKey('heart');
        if (w.image && ready(this.scene, key)) {
          const heart = this.scene.add.image(w.image.x, w.image.y - animalSize(species, w.animal.young).height, key).setDepth(w.image.depth + 1);
          this.scene.tweens.add({ targets: heart, y: heart.y - 17, duration: 840, alpha: 0, onComplete: () => heart.destroy() });
        }
      } else if (state.result?.item) {
        if (species === 'cow' || species === 'goat') ranchSound('milk');
        this.toast(goodsLabel(state.result.item) + ' +' + state.result.count);
      }
    } finally { this.busy = false; }
  }

  update(time: number, me: Tile, canAct: boolean) {
    const turn = viewTurn();
    if (time - this.last < 40 && turn === this.lastTurn) return;
    const elapsed = Math.min(150, time - this.last);
    this.last = time;
    const now = Date.now();
    if (now >= this.nextCheck) {
      const day = Math.floor((now + 9 * 3600000) / 86400000);
      const hour = kstHour(now);
      const night = hour >= 22 || hour < 5;
      const refresh = day !== this.day || (!this.barn && night !== this.night);
      this.day = day;
      this.night = night;
      this.nextCheck = now + 1000;
      if (refresh) void this.refresh();
    }
    for (const p of this.props) {
      const full = this.barn && this.filled && p.kind === 'trough';
      const key = propKey((full ? 'trough_full' : p.kind) + (!this.barn && XMAS ? '-snow' : ''));
      if (p.image && p.image.texture.key === key && turn === this.lastTurn) continue;
      if (!ready(this.scene, key)) continue;
      const c = tileCenter(p.x + (p.kind === 'trough' ? .5 : 0), p.y);
      p.image ??= this.scene.add.image(c.x, c.y, key).setOrigin(.5, 1);
      p.image.setTexture(key).setPosition(c.x, c.y + 7 - this.world.groundLift(p.x, p.y))
        .setFlipX(turn % 2 === 1).setDepth(depthOf(p.x, p.y) + 1);
    }
    this.lastTurn = turn;
    const view = this.scene.cameras.main.worldView;
    let shown = 0;
    for (const w of this.walkers) {
      const { facing, action, clock } = move(w, now, !!this.barn, this.night, me, elapsed);
      const { x, y } = w.pos;
      const c = tileCenter(x, y);
      const foot = c.y - this.world.groundLift(x, y) - (w.route.up ?? 0);
      const a = w.animal;
      if (shown >= 30 || c.x < view.left - 24 || c.x > view.right + 24 || foot < view.top - 8 || foot > view.bottom + 34) {
        w.image?.setVisible(false);
        w.shadow?.setVisible(false);
        if (w.tag) this.tags.setHidden(w.tag, true);
        continue;
      }
      shown++;
      const key = animalSheet(a.species, a.color, a.young);
      if (!ready(this.scene, key, true)) continue;
      const size = animalSize(a.species, a.young);
      if (!w.image) {
        w.image = this.scene.add.image(c.x, foot, key).setOrigin(.5, .85);
        if (w.route.swim === undefined) w.shadow = this.scene.add.ellipse(c.x, foot, size.shadowW, size.shadowH, 0x392719, .28);
      }
      const depth = depthOf(x, y) + 2;
      const frame = animalFrame(a.species, action, facing, clock);
      w.image.setVisible(true).setPosition(c.x, foot).setFlipX(facing === 1 || facing === 2);
      if (w.image.depth !== depth) w.image.setDepth(depth);
      if (Number(w.image.frame.name) !== frame) w.image.setFrame(frame);
      w.shadow?.setVisible(true).setPosition(c.x, foot);
      if (w.shadow && w.shadow.depth !== depth - 1) w.shadow.setDepth(depth - 1);
      if (!w.seen && a.mine && !a.young && canAct) {
        w.seen = true;
        firstGrown(a);
      }
      const d = distance(me, w.pos);
      if (d <= 3) {
        if (!w.tag) {
          w.tag = 'ranch-' + a.id;
          this.tags.add(w.tag, a.name, 'npc');
        }
        this.tags.setHidden(w.tag, false);
      } else if (w.tag) this.tags.setHidden(w.tag, true);
      if (canAct && !this.busy && now >= this.retry && a.mine && a.ready && d <= 2) void this.act(w, 'gather');
    }
  }

  place(place: (tag: string, x: number, y: number) => void) {
    for (const w of this.walkers) {
      if (w.tag && w.image?.visible) place(w.tag, w.image.x, w.image.y - animalSize(w.animal.species, w.animal.young).height - 3);
    }
  }

  private clearAnimals() {
    for (const w of this.walkers) {
      w.image?.destroy();
      w.shadow?.destroy();
      if (w.tag) this.tags.remove(w.tag);
    }
    this.walkers.length = 0;
  }

  destroy() {
    this.gone = true;
    if (live === this) live = null;
    this.clearAnimals();
    for (const p of this.props) p.image?.destroy();
  }
}
