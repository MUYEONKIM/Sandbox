import Phaser from 'phaser';
import { FLAG_ART, LOT_ART, paintCare, paintFlag, paintLot, paintPlus, paintSign, SIGN_ART, type LotLook } from '../art/orchardLots';
import { fruitPoints, TREE_FRAME, TREE_HEIGHT, treeFrame, type OrchardFruit, type OrchardStage } from '../art/orchardTrees';
import { depthOf, gridToWorld, projectView, tileCenter, viewRect, viewTurn, worldCell } from '../iso';
import type { Grove, Tree } from '../net/orchard';
import { orchardSound } from '../sound/orchard';
import type { NameTags } from '../ui/nametags';
import { kstHour, phaseOf } from './daylight';
import { LOT, LOTS, type OrchardLot } from './orchardPlan';
import type { Tile, World } from './world';
import { XMAS } from './xmasFlag';

type ImageObject = Phaser.GameObjects.Image;
type Shape = Phaser.GameObjects.Rectangle;
type Drawn = ImageObject | Shape;
export type TreeStage = OrchardStage | 'withered';

/** 다섯 번 거두면 시든다. */
export const PICKS = 5;

/** 나무의 지금 모습. hours는 열매가 다시 익는 데 걸리는 시간 */
export function treeStage(t: Tree, now: number, hours: number): TreeStage {
  if (t.picked >= PICKS) return 'withered';
  const grown = Date.parse(t.grown);
  if (now < grown) return now < (Date.parse(t.planted) + grown) / 2 ? 'sapling' : 'young';
  const ripe = Date.parse(t.ripe);
  if (now >= ripe) return 'ripe';
  const left = (ripe - now) / (hours * 3600000);
  return left > 0.7 ? 'leaf' : left > 0.4 ? 'bloom' : 'small';
}

/** 땅 하나 */
export interface LotView {
  lot: OrchardLot;
  look: LotLook;
  name: string;
  owned?: Grove['lots'][number];
  ground: ImageObject;
  sign: ImageObject;
  flags: ImageObject[];
  /** 팻말의 발(월드 px) */
  signX: number;
  signY: number;
}

/** 나무 자리 하나. slot은 주인 기준 번호(0~19) */
export interface Spot {
  key: number;
  lot: LotView;
  tile: Tile;
  slot: number;
  tree?: Tree;
  stage?: TreeStage;
  image?: ImageObject;
  glow?: ImageObject;
  wet?: ImageObject;
  rich?: ImageObject;
  height: number;
  x: number;
  y: number;
  depth: number;
}

interface Effect {
  start: number;
  /** 다 했으면 true */
  run: (ms: number) => boolean;
  end: () => void;
}

const path = (folder: string, id: string) => `sprites/orchard/${folder}/${id}.webp`;
const WITHERED = path('trees', 'withered');
const DEPTH_LOT = 0.55;
const DEPTH_CARE = 0.56;
/** 내 땅의 노란 선이 이웃 땅의 풀에 덮이지 않게 조금 위에 둔다. */
const LOOK_LIFT: Record<LotLook, number> = { empty: 0, other: 0.001, mine: 0.002 };
const GROWING: readonly OrchardStage[] = ['sapling', 'young', 'leaf', 'bloom', 'ripe'];

export class OrchardView {
  readonly lots: LotView[];
  readonly spots: Spot[] = [];
  private grove?: Grove;
  private readonly pending = new Set<string>();
  private effects: Effect[] = [];
  /** 움직이는 동안 그림을 바꾸지 않는 자리 */
  private readonly busy = new Set<Spot>();
  private readonly bees: { body: Shape; wing: Shape; spot: Spot }[] = [];
  private gone = false;
  private dirty = true;
  private turn = -1;
  private seen = '';
  private beeTick = 0;
  private buzz = 0;
  private now = 0;
  /** 자리를 다시 놓은 횟수(성능 확인용) */
  layouts = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly world: World, private readonly tags: NameTags) {
    this.bake();
    this.lots = LOTS.map((lot) => {
      const view: LotView = {
        lot, look: 'empty', name: '빈 땅', flags: [], signX: 0, signY: 0,
        ground: scene.add.image(0, 0, this.key('empty')).setOrigin(LOT_ART.x / LOT_ART.w, LOT_ART.y / LOT_ART.h).setDepth(DEPTH_LOT),
        sign: scene.add.image(0, 0, this.key('empty', 'sign')).setOrigin(SIGN_ART.x / SIGN_ART.w, SIGN_ART.y / SIGN_ART.h),
      };
      lot.slots.forEach((tile, i) => this.spots.push({ key: lot.no * 4 + i, lot: view, tile, slot: -1, height: 0, x: 0, y: 0, depth: 0 }));
      return view;
    });
  }

  private key(name: string, kind = 'lot') {
    return `orchard-${kind}-${name}${XMAS ? '-snow' : ''}`;
  }

  /** 바닥 셋, 팻말 셋, 깃발, 물기와 거름, +2%. 처음 한 번만 굽는다. */
  private bake() {
    const { textures } = this.scene;
    const add = (key: string, make: () => HTMLCanvasElement) => { if (!textures.exists(key)) textures.addCanvas(key, make()); };
    for (const look of ['empty', 'other', 'mine'] as const) {
      add(this.key(look), () => paintLot(look, XMAS));
      add(this.key(look, 'sign'), () => paintSign(look, XMAS));
    }
    add('orchard-flag', paintFlag);
    add('orchard-wet', () => paintCare('wet'));
    add('orchard-rich', () => paintCare('rich'));
  }

  private load(key: string, sheet = false) {
    const { textures } = this.scene;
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

  private hours(kind: string) {
    return this.grove?.shop.kinds.find((k) => k.id === kind)?.hours ?? 12;
  }

  sync(grove: Grove, now: number) {
    this.grove = grove;
    this.now = now;
    for (const view of this.lots) {
      const owned = grove.lots.find((l) => l.no === view.lot.no);
      const look: LotLook = !owned ? 'empty' : owned.mine ? 'mine' : 'other';
      const name = !owned ? '빈 땅' : owned.name;
      view.owned = owned;
      if (look !== view.look) {
        view.look = look;
        view.ground.setTexture(this.key(look)).setDepth(DEPTH_LOT + LOOK_LIFT[look]);
        view.sign.setTexture(this.key(look, 'sign'));
        for (const flag of view.flags) flag.destroy();
        view.flags = look === 'mine' ? Array.from({ length: 4 }, () => this.scene.add.image(0, 0, 'orchard-flag').setOrigin(FLAG_ART.x / 12, FLAG_ART.y / 20)) : [];
      }
      const tag = `lot-${view.lot.no}`;
      this.tags.add(tag, name, 'lot');
      if (view.name !== name) this.tags.setLabel(tag, name);
      view.name = name;
      this.tags.setMine(tag, look === 'mine');
    }
    for (const spot of this.spots) {
      const { owned } = spot.lot;
      const i = spot.key % 4;
      spot.slot = owned ? owned.trees.find((t) => t.slot % 4 === i)?.slot ?? (owned.nth - 1) * 4 + i : -1;
      spot.tree = owned?.trees.find((t) => t.slot % 4 === i);
    }
    this.dirty = true;
  }

  /** 내 나무 자리(주인 기준 번호) */
  mine(slot: number) {
    return this.spots.find((s) => s.lot.look === 'mine' && s.slot === slot);
  }

  private look(s: Spot, night: boolean) {
    const t = s.tree;
    const stage = t && treeStage(t, this.now, this.hours(t.kind));
    s.stage = stage;
    if (!t || !stage) {
      for (const im of [s.image, s.glow, s.wet, s.rich]) im?.destroy();
      s.image = s.glow = s.wet = s.rich = undefined;
      s.height = 0;
      return;
    }
    const withered = stage === 'withered';
    const key = withered ? WITHERED : path('trees', t.kind);
    const frame = withered ? (XMAS ? 3 : 1) : treeFrame(stage, XMAS);
    s.height = withered ? 74 : TREE_HEIGHT[stage];
    if (stage === 'ripe') this.load(path('drops', t.kind));
    // 다섯 번째로 거두는 순간 바로 바뀌게 미리 읽는다.
    if (t.picked === PICKS - 1) this.load(WITHERED, true);
    if (this.load(key, true)) {
      const image = (s.image ??= this.scene.add.image(s.x, s.y, key, frame).setOrigin(0.5, TREE_FRAME.footY / TREE_FRAME.height));
      if (image.texture.key !== key) image.setTexture(key, frame);
      else if (Number(image.frame.name) !== frame) image.setFrame(frame);
      image.setFlipX(withered && s.slot % 2 === 1);
    }
    const growing = stage === 'sapling' || stage === 'young';
    s.wet = this.care(s.wet, 'orchard-wet', growing && Date.parse(t.waterAt) > this.now);
    s.rich = this.care(s.rich, 'orchard-rich', growing && Date.parse(t.soilAt) > this.now);
    const glow = night && stage === 'ripe' && t.kind.includes('_') && path('glow', t.kind);
    if (glow && this.load(glow)) {
      s.glow ??= this.scene.add.image(s.x, s.y, glow).setOrigin(0.5, TREE_FRAME.footY / TREE_FRAME.height).setBlendMode(Phaser.BlendModes.ADD);
    } else if (s.glow) { s.glow.destroy(); s.glow = undefined; }
  }

  private care(old: ImageObject | undefined, key: string, on: boolean) {
    if (on) return old ?? this.scene.add.image(0, 0, key).setDepth(DEPTH_CARE + (key === 'orchard-rich' ? 0.001 : 0));
    old?.destroy();
    return undefined;
  }

  private layout(night: boolean) {
    this.layouts++;
    for (const v of this.lots) {
      const r = viewRect(v.lot.x, v.lot.y, LOT, LOT);
      const top = projectView(r.x0, r.y0);
      v.ground.setPosition(top.x, top.y);
      // 팻말은 어느 방향에서 보아도 화면 왼쪽 아래 변의 가운데에 선다(제 나무에 가리지 않는 자리).
      const foot = projectView(r.x0 + LOT / 2, r.y0 + LOT + 0.1);
      v.signX = foot.x;
      v.signY = foot.y;
      const near = worldCell(r.x0 + 2, r.y0 + LOT - 1);
      v.sign.setPosition(foot.x, foot.y).setDepth(depthOf(near.x, near.y) + 6);
      v.flags.forEach((flag, i) => {
        const [cx, cy] = [[0, 0], [LOT, 0], [LOT, LOT], [0, LOT]][i];
        const p = projectView(r.x0 + cx, r.y0 + cy);
        const cell = worldCell(r.x0 + Math.min(cx, LOT - 1), r.y0 + Math.min(cy, LOT - 1));
        flag.setPosition(p.x, p.y).setDepth(depthOf(cell.x, cell.y) + (cx + cy ? 6 : -6));
      });
    }
    for (const s of this.spots) {
      const { x, y } = s.tile;
      const c = tileCenter(x, y);
      s.x = c.x;
      s.y = c.y - this.world.groundLift(x, y);
      s.depth = depthOf(x, y) + 1;
      if (!this.busy.has(s)) this.look(s, night);
      s.image?.setPosition(s.x, s.y).setDepth(s.depth);
      s.glow?.setPosition(s.x, s.y).setDepth(s.depth + 1);
      s.wet?.setPosition(s.x, s.y);
      s.rich?.setPosition(s.x, s.y);
    }
  }

  update(time: number, me: Tile, zoom: (x: number, y: number) => { x: number; y: number }) {
    const view = this.scene.cameras.main.worldView;
    const turn = viewTurn();
    if (turn !== this.turn) this.finish();
    const night = phaseOf(kstHour(this.now || Date.now())) === 'evening';
    if (this.dirty || turn !== this.turn) {
      this.turn = turn;
      this.dirty = false;
      this.layout(night);
      this.seen = '';
    }
    const seen = `${view.left},${view.top},${view.width},${view.height},${me.x},${me.y}`;
    if (seen !== this.seen) {
      this.seen = seen;
      this.show(me, night, zoom);
    }
    if (this.bees.length && time >= this.beeTick) this.fly(time, me);
    if (this.effects.length) {
      this.effects = this.effects.filter((e) => {
        if (time < e.start || !e.run(time - e.start)) return true;
        e.end();
        return false;
      });
    }
  }

  /** 화면에 드는 것만 보이고, 나를 가리는 나무는 비친다. */
  private show(me: Tile, night: boolean, zoom: (x: number, y: number) => { x: number; y: number }) {
    const view = this.scene.cameras.main.worldView;
    const player = tileCenter(me.x, me.y);
    player.y -= this.world.groundLift(me.x, me.y);
    const depth = depthOf(me.x, me.y);
    for (const v of this.lots) {
      const { x, y } = v.ground;
      const on = x + LOT_ART.x >= view.left && x - LOT_ART.x <= view.right && y + LOT_ART.h >= view.top && y - 24 <= view.bottom;
      if (v.ground.visible !== on) for (const im of [v.ground, v.sign, ...v.flags]) im.setVisible(on);
      const at = zoom(v.signX, v.signY - SIGN_ART.h - 1);
      this.tags.place(`lot-${v.lot.no}`, at.x, at.y);
    }
    let count = 0;
    for (const s of this.spots) {
      if (!s.image) continue;
      const on = s.x >= view.left - 40 && s.x <= view.right + 40 && s.y >= view.top - 8 && s.y <= view.bottom + 92;
      const hides = depth < s.depth && Math.abs(player.x - s.x) < 32 && s.y - player.y < s.height && player.y <= s.y;
      for (const im of [s.image, s.glow]) {
        if (!im) continue;
        if (im.visible !== on) im.setVisible(on);
        const alpha = hides ? 0.45 : 1;
        if (im.alpha !== alpha) im.setAlpha(alpha);
      }
      if (!on || s.stage !== 'bloom' || night || count >= 4) continue;
      const bee = this.bees[count++];
      if (bee) bee.spot = s;
      else this.bees.push({ spot: s, body: this.scene.add.rectangle(s.x, s.y, 4, 2, 0xe4a325), wing: this.scene.add.rectangle(s.x, s.y, 2, 2, 0xfffbdc) });
    }
    while (this.bees.length > count) {
      const bee = this.bees.pop()!;
      bee.body.destroy();
      bee.wing.destroy();
    }
  }

  private fly(time: number, me: Tile) {
    this.beeTick = time + 65;
    this.bees.forEach(({ spot: s, body, wing }, i) => {
      const t = time * 0.002 + i * 7;
      const x = s.x + Math.cos(t) * 32;
      const y = s.y - 44 + Math.sin(t * 2) * 14 + Math.sin(t * 9) * 2;
      body.setPosition(x, y);
      wing.setPosition(x - 1, y - 1.5);
      if (body.depth !== s.depth + 2) { body.setDepth(s.depth + 2); wing.setDepth(s.depth + 3); }
      if (time > this.buzz && Math.hypot(s.tile.x - me.x, s.tile.y - me.y) < 2) {
        this.buzz = time + 15000;
        orchardSound('bee');
      }
    });
  }

  private play(delay: number, run: Effect['run'], end: () => void = () => undefined) {
    this.effects.push({ start: this.scene.time.now + delay, run, end });
  }

  /** 낱낱이 흩어지는 조각: at이 시각마다 자리와 흐림을 정한다 */
  private bits(delay: number, life: number, items: { sprite: Drawn; at: (t: number, sprite: Drawn) => void }[]) {
    for (const { sprite } of items) sprite.setVisible(false);
    this.play(delay, (ms) => {
      for (const { sprite, at } of items) { sprite.setVisible(true); at(ms, sprite); }
      return ms >= life;
    }, () => { for (const { sprite } of items) sprite.destroy(); });
  }

  /** 정성이 오른 만큼 나무 위로 떠오른다. */
  rise(s: Spot, percent: number, delay = 0) {
    if (!s.image?.visible || percent <= 0) return;
    const key = `orchard-plus-${percent}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintPlus(percent));
    // 할 일 표시와 겹치지 않게 나무의 오른쪽에서 떠오른다.
    const x = s.x + 26;
    const y = s.y - s.height - 6;
    this.bits(delay, 1100, [{
      sprite: this.scene.add.image(x, y, key).setDepth(95000),
      at: (ms, im) => im.setPosition(x, Math.round(y - 16 * Math.min(1, ms / 500))).setAlpha(ms < 750 ? 1 : 1 - (ms - 750) / 350),
    }]);
  }

  /** 물방울이 나무 위에서 쏟아진다. */
  pour(s: Spot, delay = 0) {
    if (!s.image?.visible) return;
    this.bits(delay, 620, Array.from({ length: 11 }, (_, i) => {
      const x = s.x + ((i * 7) % 23) - 11;
      const top = s.y - s.height - 14 - (i % 3) * 5;
      const wait = i * 24;
      return {
        sprite: this.scene.add.rectangle(x, top, 2, i % 3 ? 4 : 3, i % 2 ? 0x8fd0f2 : 0x4f9fdc).setDepth(s.depth + 4),
        at: (ms: number, im: Drawn) => {
          const t = Math.max(0, ms - wait) / 280;
          im.setPosition(x, top + (s.y - top) * Math.min(1, t) ** 2).setAlpha(t > 1 ? 0 : 1);
        },
      };
    }));
  }

  /** 거름 부스러기가 밑동에 내려앉는다. */
  feed(s: Spot, delay = 0) {
    if (!s.image?.visible) return;
    this.bits(delay, 560, Array.from({ length: 12 }, (_, i) => {
      const x = s.x + ((i * 9) % 25) - 12;
      const y = s.y + ((i * 5) % 9) - 4;
      return {
        sprite: this.scene.add.rectangle(x, y, i % 3 ? 2 : 3, 2, [0x3a2418, 0x6b4630, 0x8a6a3c][i % 3]).setDepth(s.depth + 4),
        at: (ms: number, im: Drawn) => {
          const t = Math.max(0, Math.min(1, (ms - i * 18) / 260));
          im.setPosition(x, y - 26 * (1 - t * t)).setAlpha(ms > 480 ? 0 : 1);
        },
      };
    }));
  }

  private leaves(s: Spot, delay: number, count: number, up: number) {
    this.bits(delay, 900, Array.from({ length: count }, (_, i) => {
      const side = ((i * 13) % 21) - 10;
      return {
        sprite: this.scene.add.rectangle(s.x, s.y - up, 4, 2, i % 3 ? 0x87a63a : 0xd8cc5e).setDepth(s.depth + 5),
        at: (ms: number, im: Drawn) => {
          const t = ms / 900;
          im.setPosition(s.x + side * 4.6 * Math.min(1, t * 1.6), s.y - up - 26 * Math.sin(Math.min(1, t * 1.5) * Math.PI) + 34 * t).setRotation(t * 7 + i).setAlpha(Math.min(1, (1 - t) * 2.4));
        },
      };
    }));
  }

  /** 묘목이 눈앞에서 자라 열매가 달린다(첫 나무). */
  grow(s: Spot, delay = 300) {
    const { tree, image } = s;
    if (!tree || !image) return;
    this.busy.add(s);
    const step = 330;
    let shown = -1;
    this.play(delay, (ms) => {
      const i = Math.min(GROWING.length - 1, Math.floor(ms / step));
      if (i !== shown) {
        shown = i;
        image.setFrame(treeFrame(GROWING[i], XMAS));
        s.height = TREE_HEIGHT[GROWING[i]];
        if (i) this.leaves(s, 0, i === GROWING.length - 1 ? 18 : 8, s.height * 0.6);
        orchardSound(i === GROWING.length - 1 ? 'grown' : 'leaves');
        if (i === GROWING.length - 1) this.twinkle(s);
      }
      // 한 단 자랄 때마다 눌렸다가 위로 솟는다.
      const t = Math.min(1, (ms - i * step) / step);
      const spring = Math.sin(t * Math.PI * 2) * (1 - t) * 0.22;
      image.setScale(1 - spring * 0.7, 1 + spring);
      return ms >= step * GROWING.length;
    }, () => {
      image.setScale(1);
      this.busy.delete(s);
      this.dirty = true;
    });
  }

  private twinkle(s: Spot) {
    const points = fruitPoints(s.tree!.kind);
    this.bits(60, 1200, points.flatMap(({ x, y }, i) => [[7, 1], [1, 7], [3, 3]].map(([w, h]) => ({
      sprite: this.scene.add.rectangle(s.x + x, s.y + y, w, h, 0xfff6c8).setDepth(s.depth + 6),
      at: (ms: number, im: Drawn) => {
        const t = (ms - i * 90) / 480;
        const size = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
        im.setScale(size).setAlpha(size);
      },
    }))));
  }

  /** 열매가 떨어졌다가 가방으로 날아온다. withered면 그 뒤에 잎을 모두 떨군다. */
  shake(drops: readonly { slot: number; item: OrchardFruit }[], me: Tile, withered: readonly number[] = []) {
    drops.forEach((d, n) => {
      const s = this.mine(d.slot);
      if (!s?.image?.visible) return;
      const dry = withered.includes(d.slot);
      const { image } = s;
      const loud = n % 3 === 0;
      let loose = false;
      let landed = false;
      const items: { sprite: Drawn; x: number; y: number; delay: number }[] = [];
      this.busy.add(s);
      this.play(n * 90, (ms) => {
        image.rotation = ms < 450 ? Math.sin(ms * 0.036) * 0.085 * (1 - ms / 450) : 0;
        if (!loose && ms >= 75) {
          loose = true;
          if (loud) orchardSound('leaves');
          image.setFrame(treeFrame('leaf', XMAS));
          const key = path('drops', d.item);
          if (this.scene.textures.exists(key)) for (const pt of fruitPoints(d.item)) items.push({ sprite: this.scene.add.image(s.x + pt.x, s.y + pt.y, key).setDepth(s.depth + 4), ...pt, delay: items.length * 9 });
          this.leaves(s, 0, dry ? 22 : 4, 52);
        }
        if (ms > 340 && !landed) {
          landed = true;
          if (loud) orchardSound('drop');
          if (dry) {
            this.busy.delete(s);
            this.dirty = true;
          }
        }
        const bag = tileCenter(me.x, me.y);
        bag.y -= 12 + this.world.groundLift(me.x, me.y);
        for (const a of items) {
          const t = Math.max(0, ms - 75 - a.delay);
          const ground = (a.delay % 13) - 4;
          const y = t < 270 ? a.y + (ground - a.y) * (t / 270) ** 2
            : ground - (t < 440 ? 12 * Math.sin((t - 270) * Math.PI / 170) : t < 555 ? 5 * Math.sin((t - 440) * Math.PI / 115) : 0);
          const u = Math.max(0, Math.min(1, (t - 600) / 270));
          const x = s.x + a.x * (1 + Math.min(t / 550, 1) * 0.3);
          a.sprite.setPosition(x + (bag.x - x) * u, (s.y + y) * (1 - u) + bag.y * u - 28 * Math.sin(u * Math.PI)).setScale(1 - u * 0.75).setAlpha(Math.min(1, (1 - u) * 4));
          if (u > 0 && a.sprite.depth < 10000) a.sprite.setDepth(10000);
        }
        return ms > 1100;
      }, () => {
        image.rotation = 0;
        for (const a of items) a.sprite.destroy();
        this.busy.delete(s);
        this.dirty = true;
      });
    });
  }

  /** 벤 나무가 옆으로 쓰러지며 사라진다. 새 상태를 받기 전에 부른다. */
  fell(s: Spot) {
    if (!s.image?.visible) return;
    const old = s.image;
    s.image = undefined;
    const lean = s.slot % 2 ? -1 : 1;
    this.play(0, (ms) => {
      const t = Math.min(1, ms / 480);
      old.setRotation(lean * t * t * 1.5).setAlpha(ms < 480 ? 1 : 1 - (ms - 480) / 260);
      return ms >= 740;
    }, () => old.destroy());
    this.bits(420, 480, Array.from({ length: 10 }, (_, i) => ({
      sprite: this.scene.add.rectangle(s.x, s.y, 4, 3, XMAS ? 0xe0ebf6 : 0xc99c69).setDepth(s.depth + 3),
      at: (ms: number, im: Drawn) => {
        const t = ms / 480;
        im.setPosition(s.x + lean * (8 + i * 7) * (0.7 + t * 0.4), s.y - 14 * Math.sin(t * Math.PI) * (0.4 + (i % 3) * 0.3) + 2).setAlpha(1 - t);
      },
    })));
  }

  /** 심은 자리에서 흙이 튄다. */
  planted(s: Spot) {
    this.bits(0, 420, Array.from({ length: 10 }, (_, i) => ({
      sprite: this.scene.add.rectangle(s.x, s.y, 3, 2, i % 2 ? 0x754d34 : 0xa0734c).setDepth(s.depth + 3),
      at: (ms: number, im: Drawn) => {
        const t = ms / 420;
        im.setPosition(s.x + (i - 4.5) * 4 * t, s.y - 18 * Math.sin(t * Math.PI) * (0.5 + (i % 3) * 0.25)).setAlpha(1 - t * t);
      },
    })));
  }

  /** 화면을 돌리거나 맵을 떠날 때 움직임을 모두 끝낸다. */
  private finish() {
    const { effects } = this;
    this.effects = [];
    for (const e of effects) e.end();
    this.effects = [];
    if (effects.length) this.dirty = true;
  }

  /** 화면의 자리에 있는 나무(앞에 있는 것부터) */
  treeAt(wx: number, wy: number) {
    let hit: Spot | undefined;
    for (const s of this.spots) {
      if (!s.image?.visible || (hit && hit.depth > s.depth)) continue;
      if (Math.abs(s.x - wx) <= (s.height > 60 ? 28 : 14) && wy >= s.y - s.height && wy <= s.y + 6) hit = s;
    }
    return hit;
  }

  signAt(wx: number, wy: number) {
    return this.lots.find((v) => v.ground.visible && Math.abs(v.signX - wx) <= 15 && wy >= v.signY - 38 && wy <= v.signY + 4);
  }

  /** 땅의 화면 네 귀 안인지는 칸으로 본다. 여기는 팻말의 칸 좌표를 준다(표시와 화살표용). */
  signTile(v: LotView) {
    const r = viewRect(v.lot.x, v.lot.y, LOT, LOT);
    const cell = worldCell(r.x0 + LOT / 2 - 0.5, r.y0 + LOT - 0.4);
    return { x: cell.x, y: cell.y };
  }

  destroy() {
    this.gone = true;
    this.finish();
    for (const v of this.lots) {
      for (const im of [v.ground, v.sign, ...v.flags]) im.destroy();
      this.tags.remove(`lot-${v.lot.no}`);
    }
    for (const s of this.spots) for (const im of [s.image, s.glow, s.wet, s.rich]) im?.destroy();
    for (const b of this.bees) { b.body.destroy(); b.wing.destroy(); }
  }
}

/** 칸의 화면 자리(눌러서 고를 때 쓰는 가판대의 네모) */
export function onStall(wx: number, wy: number, stall: { x: number; y: number; w: number; d: number }) {
  const c = gridToWorld(stall.x + stall.w / 2, stall.y + stall.d / 2);
  return Math.abs(wx - c.x) <= 26 && wy <= c.y + 14 && wy >= c.y - 48;
}
