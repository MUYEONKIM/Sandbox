import Phaser from 'phaser';
import { fruitPoints, TREE_FRAME, TREE_HEIGHT, treeFrame, type OrchardFruit } from '../art/orchardTrees';
import { depthOf, tileCenter, viewTurn } from '../iso';
import { stage, type OrchardState, type Plot, type Tree } from '../net/orchard';
import { orchardSound } from '../sound/orchard';
import { kstHour, phaseOf } from './daylight';
import { ORCHARD_PLOTS } from './orchardPlan';
import type { Tile, World } from './world';
import { XMAS } from './xmasFlag';

type ImageObject = Phaser.GameObjects.Image;
type Shape = Phaser.GameObjects.Rectangle;
type Sprite = ImageObject | Shape;
export interface Spot {
  plot: Plot;
  tile: Tile;
  kind: 'slot' | 'hive' | 'water';
  index: number;
  tree?: Tree;
  image?: ImageObject;
  band?: ImageObject;
  glow?: ImageObject;
  height: number;
  bloom?: boolean;
  fruit?: OrchardFruit;
  x: number;
  y: number;
  depth: number;
}

const path = (folder: string, id: string) => 'sprites/orchard/' + folder + '/' + id + '.webp';
const prop = (id: string) => path('props', id + (XMAS ? '-snow' : ''));

interface Fall {
  spot: Spot;
  start: number;
  items: { sprite: Sprite; x: number; y: number; delay: number; leaf: boolean }[];
  sounded: boolean;
  loose: boolean;
}

export class OrchardView {
  readonly spots = new Map<number, Spot>();
  private state?: OrchardState;
  private readonly pending = new Set<string>();
  private readonly falls: Fall[] = [];
  private readonly bees: { body: Shape; wing: Shape; spot: Spot }[] = [];
  private gone = false;
  private dirty = false;
  private turn = -1;
  private left = NaN;
  private top = NaN;
  private width = 0;
  private height = 0;
  private tileX = -1;
  private tileY = -1;
  private beeTick = 0;
  private buzz = 0;
  private now = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World) {}

  private load(key: string, sheet = false) {
    const textures = this.scene.textures;
    if (textures.exists(key)) return true;
    if (!this.pending.has(key)) {
      this.pending.add(key);
      const source = new Image();
      source.onload = () => {
        this.pending.delete(key);
        if (this.gone) return;
        if (!textures.exists(key)) {
          if (sheet) textures.addSpriteSheet(key, source, { frameWidth: TREE_FRAME.width, frameHeight: TREE_FRAME.height });
          else textures.addImage(key, source);
        }
        this.dirty = true;
      };
      // 일시적인 전송 실패는 다음 장면 확인 때 다시 읽는다.
      source.onerror = () => this.pending.delete(key);
      source.src = import.meta.env.BASE_URL + key;
    }
    return false;
  }

  private remove(s: Spot) {
    s.image?.destroy();
    s.band?.destroy();
    s.glow?.destroy();
    this.spots.delete(s.plot.plot * 16 + s.index);
  }

  sync(state: OrchardState, now: number) {
    this.state = state;
    this.now = now;
    for (const s of this.spots.values()) {
      const p = state.plots[s.plot.plot - 1];
      if (s.plot.owner !== p.owner || !p.level) this.remove(s);
    }
    for (const p of state.plots) {
      if (!p.level) continue;
      const plan = ORCHARD_PLOTS[p.plot - 1];
      const add = (tile: Tile, kind: Spot['kind'], index: number, tree?: Tree) => {
        const key = p.plot * 16 + index;
        const old = this.spots.get(key);
        if (old) {
          old.plot = p;
          old.tree = tree;
        } else this.spots.set(key, { plot: p, tile, kind, index, tree, x: 0, y: 0, height: 0, depth: 0 });
      };
      for (let i = 0; i < p.level * 4; i++) add(plan.slots[i], 'slot', i, p.trees.find(t => t.slot === i));
      for (let i = 0; i < p.level; i++) add(plan.hives[i], 'hive', 12 + i);
      add(plan.water, 'water', 15);
    }
    this.dirty = true;
  }

  private draw(s: Spot, night: boolean) {
    const t = s.tree;
    const phase = t && stage(t, this.now);
    const special = t?.joined && Date.parse(t.joined) <= this.now;
    const fruit = special ? this.state!.fruits.find(f => f.id === t.fruit)!.special : t?.fruit;
    const key = fruit ? path('trees', fruit) : prop(s.kind === 'hive' ? 'hive' + (s.index - 11) : s.kind === 'water' ? 'water' : 'stake');
    const frame = phase ? treeFrame(phase, XMAS) : 0;
    s.bloom = phase === 'bloom';
    s.fruit = fruit;
    s.height = phase ? TREE_HEIGHT[phase] : s.kind === 'slot' ? 13 : 30;
    if (phase === 'ripe') this.load(path('drops', fruit!));
    if (!this.load(key, !!t)) return;
    const image = s.image ??= this.scene.add.image(s.x, s.y, key, frame);
    if (image.texture.key !== key) image.setTexture(key, frame);
    else if (t && Number(image.frame.name) !== frame) image.setFrame(frame);
    const origin = t ? TREE_FRAME.footY / TREE_FRAME.height : 35 / 40;
    if (image.originY !== origin) image.setOrigin(.5, origin);
    if (t?.joined && this.load(prop('band'))) {
      s.band ??= this.scene.add.image(s.x, s.y, prop('band')).setOrigin(.5, 35 / 40);
    } else if (s.band) { s.band.destroy(); s.band = undefined; }
    const glow = night && special && phase === 'ripe' && path('glow', fruit!);
    if (glow && this.load(glow)) {
      s.glow ??= this.scene.add.image(s.x, s.y, glow)
        .setOrigin(.5, TREE_FRAME.footY / TREE_FRAME.height).setBlendMode(Phaser.BlendModes.ADD);
    } else if (s.glow) { s.glow.destroy(); s.glow = undefined; }
  }

  update(time: number, me: Tile) {
    if (!this.state) return;
    const view = this.scene.cameras.main.worldView;
    const turn = viewTurn();
    const relayout = this.dirty || turn !== this.turn;
    if (relayout || this.left !== view.left || this.top !== view.top || this.width !== view.width ||
        this.height !== view.height || this.tileX !== me.x || this.tileY !== me.y) {
      if (turn !== this.turn) this.clearFalls();
      this.turn = turn;
      this.left = view.left;
      this.top = view.top;
      this.width = view.width;
      this.height = view.height;
      this.tileX = me.x;
      this.tileY = me.y;
      const night = phaseOf(kstHour(this.now)) === 'evening';
      const player = tileCenter(me.x, me.y);
      player.y -= this.world.groundLift(me.x, me.y);
      const depth = depthOf(me.x, me.y);
      let count = 0;
      for (const s of this.spots.values()) {
        if (relayout) {
          const { x, y } = s.tile;
          const c = tileCenter(x, y);
          s.x = c.x;
          s.y = c.y - this.world.groundLift(x, y);
          s.depth = depthOf(x, y) + 1;
          if (this.dirty && !this.falls.some(f => f.spot === s && !f.loose)) this.draw(s, night);
          for (const im of [s.image, s.band, s.glow]) {
            if (!im) continue;
            if (im.x !== s.x || im.y !== s.y) im.setPosition(s.x, s.y);
            const layer = s.depth + (im === s.image ? 0 : 1);
            if (im.depth !== layer) im.setDepth(layer);
          }
        }
        if (!s.image) continue;
        const visible = s.x >= view.left - 40 && s.x <= view.right + 40 && s.y >= view.top - 8 && s.y <= view.bottom + 92;
        if (s.image.visible !== visible || (s.band && s.band.visible !== visible) || (s.glow && s.glow.visible !== visible)) {
          s.image.setVisible(visible);
          s.band?.setVisible(visible);
          s.glow?.setVisible(visible);
        }
        if (!visible) continue;
        const hidden = s.tree && depth < s.depth && Math.abs(player.x - s.x) < 32 && s.y - player.y < s.height && player.y <= s.y;
        const alpha = hidden ? .45 : 1;
        if (s.image.alpha !== alpha || (s.band && s.band.alpha !== alpha) || (s.glow && s.glow.alpha !== alpha)) {
          s.image.setAlpha(alpha);
          s.band?.setAlpha(alpha);
          s.glow?.setAlpha(alpha);
        }
        if (s.bloom && !night && count < 4) {
          const bee = this.bees[count];
          if (bee) bee.spot = s;
          else this.bees.push({ spot: s, body: this.scene.add.rectangle(s.x, s.y, 4, 2, 0xe4a325),
            wing: this.scene.add.rectangle(s.x, s.y, 2, 2, 0xfffbdc) });
          count++;
        }
      }
      while (this.bees.length > count) {
        const bee = this.bees.pop()!;
        bee.body.destroy();
        bee.wing.destroy();
      }
      this.dirty = false;
    }
    if (this.bees.length && time >= this.beeTick) {
      this.beeTick = time + 65;
      for (let i = 0; i < this.bees.length; i++) {
        const { spot: s, body, wing } = this.bees[i];
        const t = time * .002 + i * 7;
        const x = s.x + Math.cos(t) * 32;
        const y = s.y - 44 + Math.sin(t * 2) * 14 + Math.sin(t * 9) * 2;
        body.setPosition(x, y);
        wing.setPosition(x - 1, y - 1.5);
        if (body.depth !== s.depth + 2) { body.setDepth(s.depth + 2); wing.setDepth(s.depth + 3); }
        if (time > this.buzz && Math.hypot(s.tile.x - me.x, s.tile.y - me.y) < 2) {
          this.buzz = time + 15000;
          orchardSound('bee');
        }
      }
    }
    if (this.falls.length) this.animate(time, me);
  }

  shake(state: OrchardState) {
    let delay = 0;
    for (const d of state.result?.drops ?? []) {
      const spot = this.spots.get(state.plot * 16 + d.slot);
      if (!spot?.image?.visible) continue;
      this.falls.push({ spot, start: this.scene.time.now + delay, items: [], sounded: false, loose: false });
      delay += 90;
    }
  }

  private animate(time: number, me: Tile) {
    const bag = tileCenter(me.x, me.y);
    bag.y -= 12 + this.world.groundLift(me.x, me.y);
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i];
      const s = f.spot;
      const ms = time - f.start;
      if (ms < 0) continue;
      if (s.image?.active) s.image.rotation = ms < 450 ? Math.sin(ms * .036) * .085 * (1 - ms / 450) : 0;
      if (!f.loose && ms >= 75) {
        f.loose = true;
        this.dirty = true;
        if (i % 3 === 0) orchardSound('leaves');
        const key = path('drops', s.fruit!);
        if (this.scene.textures.exists(key)) {
          for (const pt of fruitPoints(s.fruit!)) {
            const sprite = this.scene.add.image(s.x + pt.x, s.y + pt.y, key).setDepth(s.depth + 4);
            f.items.push({ sprite, ...pt, delay: f.items.length * 9, leaf: false });
          }
        }
        for (let j = 0; j < 3; j++) {
          const x = (j - 1) * 19;
          const sprite = this.scene.add.rectangle(s.x + x, s.y - 48, 4, 2, 0x87a63a).setDepth(s.depth + 3);
          f.items.push({ sprite, x, y: -48, delay: 30 * j, leaf: true });
        }
      }
      if (ms > 340 && !f.sounded) {
        f.sounded = true;
        if (i % 3 === 0) orchardSound('drop');
      }
      for (const a of f.items) {
        const t = Math.max(0, ms - 75 - a.delay);
        if (a.leaf) {
          a.sprite.setPosition(s.x + a.x + Math.sin(t * .014) * 9, s.y - 48 + t * .06)
            .setRotation(t * .013).setAlpha(Math.max(0, 1 - t / 800));
          continue;
        }
        const ground = (a.delay % 13) - 4;
        const y = t < 270 ? a.y + (ground - a.y) * (t / 270) ** 2
          : ground - (t < 440 ? 12 * Math.sin((t - 270) * Math.PI / 170)
            : t < 555 ? 5 * Math.sin((t - 440) * Math.PI / 115) : 0);
        const u = Math.max(0, Math.min(1, (t - 600) / 270));
        const x = s.x + a.x * (1 + Math.min(t / 550, 1) * .3);
        a.sprite.setPosition(x + (bag.x - x) * u, (s.y + y) * (1 - u) + bag.y * u - 28 * Math.sin(u * Math.PI))
          .setScale(1 - u * .75).setAlpha(Math.min(1, (1 - u) * 4));
        if (u > 0 && a.sprite.depth < 10000) a.sprite.setDepth(10000);
      }
      if (ms > 1100) {
        for (const a of f.items) a.sprite.destroy();
        this.falls.splice(i, 1);
      }
    }
  }

  private clearFalls() {
    for (const f of this.falls) {
      if (f.spot.image?.active) f.spot.image.rotation = 0;
      for (const a of f.items) a.sprite.destroy();
    }
    if (this.falls.length) this.dirty = true;
    this.falls.length = 0;
  }

  destroy() {
    this.gone = true;
    this.clearFalls();
    for (const s of this.spots.values()) this.remove(s);
    for (const b of this.bees) { b.body.destroy(); b.wing.destroy(); }
  }
}
