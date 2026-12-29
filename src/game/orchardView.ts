import Phaser from 'phaser';
import { lawnSize, paintAim, paintCare, paintCount, paintLawn, paintPlus, paintRope, paintSign, SIGN_ART, type LotLook } from '../art/orchardLots';
import { nightGlow } from '../art/nightGlow';
import { ORCHARD_BITS, type OrchardBits } from '../art/orchardBits';
import { fruitPoints, TREE_FRAME, TREE_HEIGHT, treeFrame, WILD_FRAME, type OrchardFruit, type OrchardStage } from '../art/orchardTrees';
import { depthOf, gridToWorld, tileCenter, viewTurn } from '../iso';
import type { Grove, Tree } from '../net/orchard';
import { orchardSound } from '../sound/orchard';
import type { NameTags } from '../ui/nametags';
import { kstHour, phaseOf } from './daylight';
import { LOT_TREES, lotRadius, LOTS, ORCHARD_WILD, type OrchardLot } from './orchardPlan';
import type { Tile, World } from './world';
import { SNOW } from './season';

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
  /** 바닥(내 땅의 환한 풀, 빈 땅의 밧줄, 흙 자리)과 그 위에 선 덤불을 앞뒤 띠로 나눈 것. 모두 이 땅의 그림 한 장에 굽는다. */
  ground: ImageObject;
  bands: ImageObject[];
  /** 덤불이 든 띠. 빈 띠는 그리지 않는다. */
  full: Set<ImageObject>;
  /** 지금 보기와 주인대로 구웠는지 */
  baked: boolean;
  /** 빈 땅은 작은 팻말, 주인이 있으면 아치 */
  sign?: ImageObject;
  /** 둘레의 꽃덤불(아치에서 가까운 차례)과 놓인 각도 */
  bushes: { name: OrchardBits; flip: boolean; angle: number }[];
  /** 나무가 있는 땅의 사다리와 바구니 */
  tools: ImageObject[];
  /** 한가운데의 돌과 그 위의 열매(nightYard.ts) */
  night: ImageObject[];
  /** 팻말이나 아치의 발(월드 px)과 이름이 놓이는 높이 */
  signX: number;
  signY: number;
  tagUp: number;
  /** 뜰의 화면 테두리 */
  box: { x: number; y: number; w: number; h: number };
  on: boolean;
  /** 덤불이 피어나는 동안에는 구운 덤불을 감춘다 */
  growing?: boolean;
}

/** 나무 자리 하나. slot은 주인 기준 번호(첫 땅 0~7, 둘째 땅 8~15, …) */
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
  /** 시든 나무 꼭대기에 남은 마지막 열매와 그 빛 */
  crown?: ImageObject[];
  height: number;
  /** 이만큼 옆까지는 뒤에 선 사람을 가린다(px) */
  half: number;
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
/** 덤불 띠의 두께(px)와, 띠 위로 솟는 덤불의 키 */
const BAND = 16;
const RISE = 28;
/** 꽃덤불 하나가 차지하는 화면 거리(px) */
const BUSH_STEP = 17;
/** 덤불이 아치에서부터 빙 돌아 피는 데 걸리는 시간 */
const BLOOM_MS = 900;
const GROWING: readonly OrchardStage[] = ['sapling', 'young', 'leaf', 'bloom', 'ripe'];

export class OrchardView {
  readonly lots: LotView[];
  readonly spots: Spot[] = [];
  /** 늘 서 있는 과일나무 */
  private readonly wild = ORCHARD_WILD.map(([x, y, kind]) => ({ tile: { x, y }, key: path('wild', kind), image: undefined as ImageObject | undefined, x: 0, y: 0, depth: 0, height: WILD_FRAME.tall, half: 44 }));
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
    const { textures } = scene;
    const add = (key: string, make: () => HTMLCanvasElement) => { if (!textures.exists(key)) textures.addCanvas(key, make()); };
    add('orchard-sign', () => paintSign(SNOW));
    add('orchard-wet', () => paintCare('wet'));
    add('orchard-rich', () => paintCare('rich'));
    add('orchard-aim', paintAim);
    this.lots = LOTS.map((lot) => {
      const { w, h } = lawnSize(lot.rx, lot.ry);
      const key = `orchard-lot-${lot.no}`;
      if (textures.exists(key)) textures.remove(key);
      const texture = textures.createCanvas(key, w, h + Math.ceil(h / BAND) * (BAND + RISE))!;
      texture.add('floor', 0, 0, 0, w, h);
      // 띠마다 위로 덤불 키만큼 넉넉히 담는다.
      const count = Math.ceil(h / BAND);
      for (let i = 0; i < count; i++) texture.add(`band${i}`, 0, 0, h + i * (BAND + RISE), w, BAND + RISE);
      const view: LotView = {
        lot, look: 'empty', name: '빈 땅', bushes: [], tools: [], night: [], baked: false, full: new Set(),
        ground: scene.add.image(0, 0, key, 'floor').setDepth(DEPTH_LOT),
        bands: Array.from({ length: count }, (_, i) => scene.add.image(0, 0, key, `band${i}`).setOrigin(0.5, 0)), signX: 0, signY: 0, tagUp: 0, box: { x: 0, y: 0, w, h }, on: true,
      };
      lot.slots.forEach((tile, i) => this.spots.push({ key: lot.no * LOT_TREES + i, lot: view, tile, slot: -1, height: 0, half: 0, x: 0, y: 0, depth: 0 }));
      return view;
    });
    void this.gather();
  }

  /** 꽃덤불, 아치, 흙 자리, 바구니와 사다리를 한 장에 모은다(그림이 많아도 한 번에 그려지게). */
  private async gather() {
    if (!this.scene.textures.exists(BITS)) {
      const names = Object.keys(ORCHARD_BITS) as OrchardBits[];
      const images = await Promise.all(names.map((name) => picture(`${import.meta.env.BASE_URL}sprites/orchard/${ORCHARD_BITS[name][SNOW ? 1 : 0]}`)));
      if (this.gone) return;
      if (!this.scene.textures.exists(BITS)) {
        const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
        const ctx = canvas.getContext('2d')!;
        const frames: [string, number, number, number, number][] = [];
        let x = 0;
        let y = 0;
        let row = 0;
        const order = names.map((name, i) => ({ name, image: images[i] })).sort((a, b) => b.image.height - a.image.height);
        for (const { name, image } of order) {
          if (x + image.width > 256) { x = 0; y += row + 1; row = 0; }
          ctx.drawImage(image, x, y);
          frames.push([name, x, y, image.width, image.height]);
          x += image.width + 1;
          row = Math.max(row, image.height);
        }
        const texture = this.scene.textures.addCanvas(BITS, canvas)!;
        for (const [name, fx, fy, w, h] of frames) texture.add(name, 0, fx, fy, w, h);
      }
    }
    this.ready = true;
    for (const view of this.lots) this.dress(view);
    this.dirty = true;
  }
  private ready = false;
  private unbaked = true;
  private nextBake = 0;

  bit(name: OrchardBits) {
    return this.scene.add.image(0, 0, BITS, name).setOrigin(0.5, 1);
  }

  /** 주인에 맞춰 둘레와 아치를 다시 세운다. */
  private dress(v: LotView) {
    if (!this.ready) return;
    v.sign?.destroy();
    v.bushes = [];
    v.baked = false;
    this.unbaked = true;
    if (v.look === 'empty') {
      v.sign = this.scene.add.image(0, 0, 'orchard-sign').setOrigin(SIGN_ART.x / SIGN_ART.w, SIGN_ART.y / SIGN_ART.h);
      return;
    }
    v.sign = this.bit(v.look === 'mine' ? 'arch-mine' : 'arch').setOrigin(0.5, 1);
    const { lot } = v;
    const color = v.look === 'mine' ? 'yellow' : lot.no % 3 === 2 ? 'violet' : 'pink';
    const gate = lot.gate.angle;
    // 아치의 양쪽에서 시작해 맞은편에서 만난다. 화면에서 고르게 놓이도록 화면 거리로 잰다.
    for (const side of [1, -1]) {
      let gone = 0;
      let last: { x: number; y: number } | null = null;
      for (let a = 0; a <= Math.PI; a += 0.02) {
        const r = lotRadius(lot, gate + a * side);
        const x = (Math.cos(gate + a * side) - Math.sin(gate + a * side)) * r * 16;
        const y = (Math.cos(gate + a * side) + Math.sin(gate + a * side)) * r * 8;
        if (last) gone += Math.hypot(x - last.x, (y - last.y) * 1.35);
        last = { x, y };
        if (gone < (v.bushes.some((b) => Math.sign(b.angle) === side) ? BUSH_STEP : 27)) continue;
        gone = 0;
        const i = v.bushes.length;
        v.bushes.push({ name: `${color}-${((i * 7 + lot.no) % 3) + 1}` as OrchardBits, flip: ((i * 5 + lot.no) & 2) > 0, angle: a * side });
      }
    }
    v.bushes.sort((a, b) => Math.abs(a.angle) - Math.abs(b.angle));
  }

  load(key: string, sheet?: { width: number; height: number }) {
    const { textures } = this.scene;
    if (textures.exists(key)) return true;
    if (!this.pending.has(key)) {
      this.pending.add(key);
      const source = new Image();
      source.onload = () => {
        this.pending.delete(key);
        if (this.gone) return;
        if (!textures.exists(key)) {
          if (sheet) textures.addSpriteSheet(key, source, { frameWidth: sheet.width, frameHeight: sheet.height });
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

  private synced = false;

  sync(grove: Grove, now: number) {
    this.grove = grove;
    this.now = now;
    for (const view of this.lots) {
      const owned = grove.lots.find((l) => l.no === view.lot.no);
      const look: LotLook = !owned ? 'empty' : owned.mine ? 'mine' : 'other';
      const first = !this.synced;
      const name = !owned ? '빈 땅' : owned.name;
      view.owned = owned;
      if (look !== view.look) {
        // 나무 자리는 주인이 있는 땅에서만 막힌다.
        if (look === 'empty') this.world.openDecor(view.lot.slots, []);
        else if (view.look === 'empty') for (const { x, y } of view.lot.slots) this.world.block(x, y);
        view.look = look;
        this.dress(view);
        // 눈앞에서 주인이 생긴 땅은 덤불이 아치에서부터 빙 돌아 핀다.
        if (!first && look !== 'empty' && view.on) this.flower(view);
      }
      const tag = `lot-${view.lot.no}`;
      this.tags.add(tag, name, 'lot');
      if (view.name !== name) this.tags.setLabel(tag, name);
      view.name = name;
      this.tags.setMine(tag, look === 'mine');
    }
    this.synced = true;
    for (const spot of this.spots) {
      const { owned } = spot.lot;
      const i = spot.key % LOT_TREES;
      spot.slot = owned ? (owned.nth - 1) * LOT_TREES + i : -1;
      spot.tree = owned?.trees.find((t) => t.slot === spot.slot);
      // 할 일 표시의 높이가 이 값을 쓴다. 그림은 다음 장면에서 놓이므로 키는 여기서 먼저 맞춘다.
      if (!this.busy.has(spot)) this.size(spot, spot.tree && treeStage(spot.tree, now, this.hours(spot.tree.kind)));
    }
    this.dirty = true;
  }

  private size(s: Spot, stage?: TreeStage) {
    s.height = !stage ? 0 : stage === 'withered' ? 82 : TREE_HEIGHT[stage];
    s.half = s.height > 60 ? 31 : 14;
  }

  /** 내 나무 자리(주인 기준 번호) */
  mine(slot: number) {
    return this.spots.find((s) => s.lot.look === 'mine' && s.slot === slot);
  }

  private ring?: { image: ImageObject; spot: Spot };

  /** 묘목을 심을 흙 자리에 고리를 두른다. 없으면 지운다. */
  aim(spot?: Spot) {
    if (spot === this.ring?.spot) return;
    if (!spot) {
      this.ring!.image.destroy();
      this.ring = undefined;
      return;
    }
    const image = this.ring?.image ?? this.scene.add.image(0, 0, 'orchard-aim').setDepth(DEPTH_CARE);
    this.ring = { image: image.setPosition(spot.x, spot.y), spot };
  }

  private look(s: Spot, night: boolean) {
    const t = s.tree;
    const stage = t && treeStage(t, this.now, this.hours(t.kind));
    s.stage = stage;
    if (!t || !stage) {
      for (const im of [s.image, s.glow, s.wet, s.rich]) im?.destroy();
      s.image = s.glow = s.wet = s.rich = undefined;
      this.uncrown(s);
      this.size(s);
      return;
    }
    const withered = stage === 'withered';
    const key = withered ? WITHERED : path('trees', t.kind);
    const frame = withered ? (SNOW ? 3 : 1) : treeFrame(stage, SNOW);
    this.size(s, stage);
    if (stage === 'ripe') this.load(path('drops', t.kind));
    // 다섯 번째로 거두는 순간 바로 바뀌게 미리 읽는다.
    if (t.picked === PICKS - 1) this.load(WITHERED, TREE_FRAME);
    if (this.load(key, TREE_FRAME)) {
      const image = (s.image ??= this.scene.add.image(s.x, s.y, key, frame).setOrigin(0.5, TREE_FRAME.footY / TREE_FRAME.height));
      if (image.texture.key !== key) image.setTexture(key, frame);
      else if (Number(image.frame.name) !== frame) image.setFrame(frame);
      image.setFlipX(withered && s.slot % 2 === 1);
    }
    const drop = path('drops', t.kind);
    if (withered && this.grove?.night && s.image) {
      if (!s.crown && this.load(drop)) s.crown = [nightGlow(this.scene, LAST_LIGHT, 17), this.scene.add.image(0, 0, drop)];
    } else this.uncrown(s);
    const growing = stage === 'sapling' || stage === 'young';
    s.wet = this.care(s.wet, 'orchard-wet', growing && Date.parse(t.waterAt) > this.now);
    s.rich = this.care(s.rich, 'orchard-rich', growing && Date.parse(t.soilAt) > this.now);
    const glow = night && stage === 'ripe' && t.kind.includes('_') && path('glow', t.kind);
    if (glow && this.load(glow)) {
      s.glow ??= this.scene.add.image(s.x, s.y, glow).setOrigin(0.5, TREE_FRAME.footY / TREE_FRAME.height).setBlendMode(Phaser.BlendModes.ADD);
    } else if (s.glow) { s.glow.destroy(); s.glow = undefined; }
  }

  private uncrown(s: Spot) {
    for (const im of s.crown ?? []) im.destroy();
    s.crown = undefined;
  }

  private care(old: ImageObject | undefined, key: string, on: boolean) {
    if (on) return old ?? this.scene.add.image(0, 0, key).setDepth(DEPTH_CARE + (key === 'orchard-rich' ? 0.001 : 0));
    old?.destroy();
    return undefined;
  }

  /** 땅의 한가운데(box)를 지금 보기의 자리로 옮긴다. 화면을 돌린 프레임에는 밤손님이 땅보다 먼저 다시 서므로 그쪽도 부른다. */
  center({ lot, box }: LotView) {
    const mid = tileCenter(lot.x, lot.y);
    box.x = Math.round(mid.x);
    box.y = Math.round(mid.y - this.world.groundLift(lot.x, lot.y));
  }

  /** 뜰 하나의 덤불, 아치, 흙 자리를 지금 보기에 맞춰 놓는다. */
  private place(v: LotView) {
    const { lot } = v;
    const lift = this.world.groundLift(lot.x, lot.y);
    const mid = tileCenter(lot.x, lot.y);
    const base = depthOf(lot.x, lot.y);
    const at = (gx: number, gy: number) => {
      const p = gridToWorld(gx, gy);
      return { x: Math.round(p.x), y: Math.round(p.y - lift), depth: base + ((p.y - mid.y) / 8) * 10 };
    };
    const gate = at(lot.gate.x, lot.gate.y);
    const out = gridToWorld(lot.gate.x + lot.gate.dx, lot.gate.y + lot.gate.dy);
    const [sx, sy] = [out.x - gate.x, out.y - lift - gate.y];
    this.center(v);
    v.baked = false;
    this.unbaked = true;
    v.ground.setPosition(v.box.x, v.box.y);
    v.bands.forEach((band, i) => {
      const y = i * BAND - v.box.h / 2;
      band.setPosition(v.box.x, v.box.y + y - RISE + BUSH_FOOT).setDepth(base + ((y + BAND / 2) / 8) * 10 + 2);
    });
    v.signX = gate.x;
    v.signY = gate.y;
    v.tagUp = v.look === 'empty' ? SIGN_ART.h + 1 : 38;
    if (v.look !== 'empty') {
      const across = sx * sy > 0;
      v.sign?.setFrame(`${v.look === 'mine' ? 'arch-mine' : 'arch'}${across ? '-x' : ''}`);
      v.sign?.setOrigin(0.5, 1).setPosition(gate.x, gate.y + 8);
    } else v.sign?.setPosition(gate.x, gate.y);
    v.sign?.setDepth(gate.depth + 4);
    const spots = this.toolSpots(v);
    if (!!spots !== !!v.tools.length || (v.tools.length && !this.ready)) {
      for (const tool of v.tools) tool.destroy();
      v.tools = spots && this.ready ? [this.bit('ladder'), this.bit('basket')] : [];
    }
    if (spots && v.tools.length) {
      const [ladder, basket] = spots.map(({ x, y }) => at(x, y));
      v.tools[0].setPosition(ladder.x, ladder.y + 4).setDepth(ladder.depth + 3);
      v.tools[1].setPosition(basket.x, basket.y + 4).setDepth(basket.depth + 3);
    }
    v.on = true;
    for (const im of this.parts(v)) im.setVisible(true);
    this.bandsOn(v);
  }

  /** 사다리와 바구니가 놓인 자리(칸 좌표). 다 자란 나무가 없으면 없다 */
  toolSpots(v: LotView) {
    const { lot } = v;
    const grown = this.spots.filter((s) => s.lot === v && s.tree && Date.parse(s.tree.grown) <= this.now);
    if (!grown.length) return undefined;
    const slot = grown[lot.no % grown.length].tile;
    const [ix, iy] = [lot.x - slot.x, lot.y - slot.y];
    const inward = Math.abs(ix) > Math.abs(iy) ? { x: Math.sign(ix), y: 0 } : { x: 0, y: Math.sign(iy) };
    return [
      { x: slot.x + 0.5 + inward.y * 0.9, y: slot.y + 0.5 + inward.x * 0.9 },
      { x: slot.x + 0.5 + inward.x * 1.1 - inward.y * 0.6, y: slot.y + 0.5 + inward.y * 1.1 - inward.x * 0.6 },
    ];
  }

  /** 덤불이 선 자리: 뜰의 한가운데에서 잰 화면 px */
  bush(v: LotView, angle: number) {
    const { lot } = v;
    const a = lot.gate.angle + angle;
    const r = lotRadius(lot, a);
    const p = gridToWorld(lot.x + 0.5 + Math.cos(a) * r, lot.y + 0.5 + Math.sin(a) * r);
    const mid = tileCenter(lot.x, lot.y);
    return { x: Math.round(p.x - mid.x), y: Math.round(p.y - mid.y) };
  }

  /** 땅의 바닥과 덤불을 그 땅의 그림에 굽는다. 화면에 처음 들어올 때, 주인이 바뀌거나 화면을 돌린 뒤에만 한다. */
  private bake(v: LotView) {
    if (v.baked || !this.ready) return;
    v.baked = true;
    const { lot, box: { w, h } } = v;
    const texture = this.scene.textures.get(`orchard-lot-${lot.no}`) as Phaser.Textures.CanvasTexture;
    const ctx = texture.context;
    const bits = this.scene.textures.get(BITS);
    const stamp = (name: string, x: number, y: number, flip = false) => {
      const f = bits.get(name);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(f.source.image as HTMLCanvasElement, f.cutX, f.cutY, f.cutWidth, f.cutHeight, -Math.floor(f.cutWidth / 2), 0, f.cutWidth, f.cutHeight);
      ctx.restore();
      return f.cutHeight;
    };
    ctx.clearRect(0, 0, texture.width, texture.height);
    const mid = tileCenter(lot.x, lot.y);
    // 화면 축으로 본 뜰의 두 반지름과 아치 쪽
    const [rx, ry] = viewTurn() % 2 ? [lot.ry, lot.rx] : [lot.rx, lot.ry];
    if (v.look === 'mine') ctx.drawImage(paintLawn(rx, ry, SNOW), 0, 0);
    if (v.look === 'empty') {
      const gate = gridToWorld(lot.gate.x, lot.gate.y);
      const [gx, gy] = [(gate.x - mid.x) / 16, (gate.y - mid.y) / 8];
      ctx.drawImage(paintRope(rx, ry, Math.atan2(gy - gx, gx + gy), SNOW), 0, 0);
    }
    const bed = bits.get('bed');
    // 빈 땅은 풀과 들꽃뿐이다. 덤불이 피는 동안의 흙 자리는 flower가 낱장으로 그린다.
    if (v.look !== 'empty' && !v.growing) for (const slot of lot.slots) {
      const p = tileCenter(slot.x, slot.y);
      stamp('bed', w / 2 + p.x - mid.x, h / 2 + p.y - mid.y - bed.cutHeight / 2);
    }
    v.full.clear();
    const spots = v.bushes.map((b) => ({ ...b, ...this.bush(v, b.angle) })).sort((a, b) => a.y - b.y);
    for (const { name, flip, x, y } of spots) {
      const i = Math.max(0, Math.min(v.bands.length - 1, Math.floor((y + h / 2) / BAND)));
      v.full.add(v.bands[i]);
      const foot = h + i * (BAND + RISE) + RISE + (y + h / 2 - i * BAND);
      stamp(name, w / 2 + x, foot - bits.get(name).cutHeight, flip);
    }
    texture.refresh();
    this.bandsOn(v);
  }

  private bandsOn(v: LotView) {
    for (const band of v.bands) band.setVisible(v.on && !v.growing && v.full.has(band));
  }

  private parts(v: LotView) {
    return [v.ground, v.sign, ...v.bands, ...v.tools, ...v.night].filter((im): im is ImageObject => !!im);
  }

  /** 땅의 주인이 생기는 순간: 덤불이 아치에서부터 차례로 피어나고 아치가 솟으며, 흙 자리들이 함께 나타난다. */
  private flower(v: LotView) {
    const { sign } = v;
    const base = depthOf(v.lot.x, v.lot.y);
    const bushes = v.bushes.map(({ name, flip, angle }) => {
      const { x, y } = this.bush(v, angle);
      const image = this.bit(name).setFlipX(flip).setScale(0).setPosition(v.box.x + x, v.box.y + y + BUSH_FOOT).setDepth(base + (y / 8) * 10 + 2);
      return { image, angle };
    });
    const beds = v.lot.slots.map((slot) => {
      const p = tileCenter(slot.x, slot.y);
      return this.bit('bed').setOrigin(0.5).setScale(0).setPosition(p.x, p.y - this.world.groundLift(slot.x, slot.y)).setDepth(DEPTH_LOT + 0.005);
    });
    sign?.setScale(1, 0);
    v.growing = true;
    this.bandsOn(v);
    const spring = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 0.35 * Math.sin(t * Math.PI) - (1 - t) ** 3);
    this.play(0, (ms) => {
      if (sign?.active) sign.setScale(1, spring(ms / 260));
      beds.forEach((bed, i) => bed.setScale(spring((ms - 180 - i * 60) / 240)));
      for (const { image, angle } of bushes) image.setScale(spring((ms - 120 - (Math.abs(angle) / Math.PI) * (BLOOM_MS - 340)) / 220));
      return ms >= BLOOM_MS;
    }, () => {
      if (sign?.active) sign.setScale(1);
      for (const { image } of bushes) image.destroy();
      for (const bed of beds) bed.destroy();
      v.growing = false;
      if (this.gone) return;
      v.baked = false;
      this.bake(v);
    });
  }

  private layout(night: boolean) {
    this.layouts++;
    for (const t of this.wild) {
      const c = tileCenter(t.tile.x, t.tile.y);
      Object.assign(t, { x: c.x, y: c.y - this.world.groundLift(t.tile.x, t.tile.y), depth: depthOf(t.tile.x, t.tile.y) + 1 });
      if (!t.image && this.load(t.key, WILD_FRAME)) t.image = this.scene.add.image(0, 0, t.key, SNOW ? 1 : 0).setOrigin(0.5, WILD_FRAME.footY / WILD_FRAME.height).setFlipX(t.tile.x % 2 === 1);
      t.image?.setPosition(t.x, t.y).setDepth(t.depth);
    }
    for (const v of this.lots) this.place(v);
    for (const s of this.spots) {
      const { x, y } = s.tile;
      const c = tileCenter(x, y);
      s.x = c.x;
      s.y = c.y - this.world.groundLift(x, y);
      s.depth = depthOf(x, y) + 1;
      if (!this.busy.has(s)) this.look(s, night);
      s.image?.setPosition(s.x, s.y).setDepth(s.depth);
      s.glow?.setPosition(s.x, s.y).setDepth(s.depth + 1);
      s.crown?.forEach((im) => im.setPosition(s.x + (s.slot % 2 ? -CROWN.x : CROWN.x), s.y + CROWN.y));
      s.crown?.[1].setDepth(s.depth + 1);
      s.wet?.setPosition(s.x, s.y);
      s.rich?.setPosition(s.x, s.y);
    }
    if (this.ring) this.ring.image.setPosition(this.ring.spot.x, this.ring.spot.y);
  }

  /** focus: 나무가 가리면 안 되는 자리들, version은 그 자리가 달라졌는지 */
  update(time: number, me: Tile, zoom: (x: number, y: number) => { x: number; y: number }, night: { version: number; focus(me: Tile): Focus[] }) {
    const view = this.scene.cameras.main.worldView;
    const turn = viewTurn();
    if (turn !== this.turn) this.finish();
    const evening = phaseOf(kstHour(this.now || Date.now())) === 'evening';
    if (this.dirty || turn !== this.turn) {
      this.turn = turn;
      this.dirty = false;
      this.layout(evening);
      this.seen = '';
    }
    const seen = `${view.left},${view.top},${view.width},${view.height},${me.x},${me.y},${night.version}`;
    if (seen !== this.seen) {
      this.seen = seen;
      this.show(me, evening, zoom, night.focus(me));
    }
    if (this.bees.length && time >= this.beeTick) this.fly(time, me);
    // 화면 밖의 땅은 걸어서 닿기 전에 하나씩 미리 구워 둔다.
    if (this.unbaked && time >= this.nextBake) {
      this.nextBake = time + 50;
      const next = this.lots.find((v) => !v.baked);
      if (next) this.bake(next);
      else this.unbaked = !this.ready;
    }
    if (time >= this.nextDrift) this.drift(time);
    if (this.effects.length) {
      this.effects = this.effects.filter((e) => {
        if (time < e.start || !e.run(time - e.start)) return true;
        e.end();
        return false;
      });
    }
  }

  /** 화면에 드는 것만 보이고, 나를 가리는 나무는 비친다. */
  private show(me: Tile, night: boolean, zoom: (x: number, y: number) => { x: number; y: number }, focus: Focus[]) {
    const view = this.scene.cameras.main.worldView;
    const player = tileCenter(me.x, me.y);
    player.y -= this.world.groundLift(me.x, me.y);
    const depth = depthOf(me.x, me.y);
    for (const v of this.lots) {
      const { x, y, w, h } = v.box;
      const on = x + w / 2 >= view.left && x - w / 2 <= view.right && y + h / 2 + 8 >= view.top && y - h / 2 - 84 <= view.bottom;
      if (v.on !== on) {
        v.on = on;
        for (const im of this.parts(v)) im.setVisible(on);
        this.bandsOn(v);
      }
      if (on) this.bake(v);
      const at = zoom(v.signX, v.signY - v.tagUp);
      this.tags.place(`lot-${v.lot.no}`, at.x, at.y);
    }
    const veil = (s: { x: number; y: number; depth: number; height: number; half: number }, ...images: (ImageObject | undefined)[]) => {
      const on = s.x >= view.left - 52 && s.x <= view.right + 52 && s.y >= view.top - 8 && s.y <= view.bottom + 132;
      const hides = (p: { x: number; y: number }, wide: number) => Math.abs(p.x - s.x) < s.half + wide && s.y - p.y < s.height && p.y <= s.y;
      let alpha = depth < s.depth && hides(player, 0) ? 0.45 : 1;
      for (const p of focus) if (p.alpha < alpha && p.depth < s.depth && hides(p, 14)) alpha = p.alpha;
      for (const im of images) {
        if (!im) continue;
        if (im.visible !== on) im.setVisible(on);
        if (im.alpha !== alpha) im.setAlpha(alpha);
      }
      return on;
    };
    for (const t of this.wild) veil(t, t.image);
    let count = 0;
    for (const s of this.spots) {
      if (!s.image) continue;
      const on = veil(s, s.image, s.glow, ...(s.crown ?? []));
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
      const x = s.x + Math.cos(t) * 33;
      const y = s.y - 54 + Math.sin(t * 2) * 10 + Math.sin(t * 9) * 2;
      body.setPosition(x, y);
      wing.setPosition(x - 1, y - 1.5);
      if (body.depth !== s.depth + 2) { body.setDepth(s.depth + 2); wing.setDepth(s.depth + 3); }
      if (time > this.buzz && Math.hypot(s.tile.x - me.x, s.tile.y - me.y) < 2) {
        this.buzz = time + 15000;
        orchardSound('bee');
      }
    });
  }

  private nextDrift = 0;

  /** 보기만 하는 것: 익은 나무에서 열매 하나가 톡 떨어지고, 꽃 핀 나무에서 꽃잎이 날린다. 몇 초에 한 그루만. */
  private drift(time: number) {
    this.nextDrift = time + 1700 + Math.random() * 1500;
    if (this.effects.length > 3) return;
    const near = this.spots.filter((s) => s.image?.visible && !this.busy.has(s) && (s.stage === 'ripe' || s.stage === 'bloom'));
    const s = near[Math.floor(Math.random() * near.length)];
    if (!s) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    if (s.stage === 'bloom') {
      this.bits(0, 2600, Array.from({ length: 4 }, (_, i) => {
        const x = s.x + (Math.random() - 0.5) * 50;
        const y = s.y - 40 - Math.random() * 30;
        return {
          sprite: this.scene.add.rectangle(x, y, 2, 2, i % 2 ? 0xffe3ea : 0xfff6f2).setDepth(s.depth + 5),
          at: (ms: number, im: Drawn) => {
            const t = Math.max(0, ms - i * 260) / 2000;
            im.setPosition(Math.round(x + Math.sin(t * 7 + i) * 7 + side * t * 16), Math.round(y + (s.y - y) * Math.min(1, t))).setAlpha(t > 1 ? 0 : t > 0 ? 1 : 0);
          },
        };
      }));
      return;
    }
    const key = path('drops', s.tree!.kind);
    if (!this.scene.textures.exists(key)) return;
    const points = fruitPoints(s.tree!.kind);
    const from = points[Math.floor(Math.random() * points.length)];
    const ground = 2 + Math.random() * 8;
    this.bits(0, 2400, [{
      sprite: this.scene.add.image(s.x + from.x, s.y + from.y, key).setDepth(s.depth + 4),
      at: (ms, im) => im.setPosition(Math.round(s.x + from.x + side * Math.min(1, ms / 700) * 5), Math.round(s.y + fall(ms, from.y, ground))).setAlpha(ms < 1900 ? 1 : 1 - (ms - 1900) / 500),
    }]);
  }

  /** 나무가 한 번 쑥 자라듯 튀어 오른다(심을 때, 물 줄 때). */
  private hop(s: Spot, delay = 0) {
    const { image } = s;
    if (!image?.visible) return;
    this.play(delay, (ms) => {
      if (!image.active) return true;
      const t = Math.min(1, ms / 420);
      const up = Math.sin(t * Math.PI * 2.5) * (1 - t) * 0.2;
      image.setScale(1 - up * 0.6, 1 + up);
      return t >= 1;
    }, () => { if (image.active) image.setScale(1); });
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
    const x = s.x + 22;
    const y = s.y - s.height - 6;
    this.bits(delay, 1100, [{
      sprite: this.scene.add.image(x, y, key).setDepth(95000),
      at: (ms, im) => im.setPosition(x, Math.round(y - 16 * Math.min(1, ms / 500))).setAlpha(ms < 750 ? 1 : 1 - (ms - 750) / 350),
    }]);
  }

  /** 물방울이 나무 위에서 쏟아진다. */
  pour(s: Spot, delay = 0) {
    if (!s.image?.visible) return;
    this.hop(s, delay + 240);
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
          im.setPosition(s.x + side * 3.3 * Math.min(1, t * 1.6), s.y - up - 20 * Math.sin(Math.min(1, t * 1.5) * Math.PI) + 28 * t).setRotation(t * 7 + i).setAlpha(Math.min(1, (1 - t) * 2.4));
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
        image.setFrame(treeFrame(GROWING[i], SNOW));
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

  /**
   * 거두기: 나무가 세 번 크게 흔들리고, 열매가 하나씩 떨어져 풀에 튀고, 둥치 곁 바구니로 모인 뒤 개수가 뜬다. 여러 그루는 조금씩 어긋나 차례로 한다.
   * withered면 흔들릴 때 잎을 모두 떨군다.
   */
  shake(drops: readonly { slot: number; item: OrchardFruit; count: number }[], withered: readonly number[] = []) {
    let n = -1;
    // 여러 그루가 한꺼번에 흔들리면 흩어지는 것을 줄인다.
    const many = drops.length > LOT_TREES;
    drops.forEach((d) => {
      const s = this.mine(d.slot);
      if (!s?.image?.visible) return;
      n++;
      const dry = withered.includes(d.slot);
      const { image } = s;
      const loud = n % 3 === 0;
      const fruits: { sprite: ImageObject; x: number; y: number; ground: number; land: number }[] = [];
      const home = { x: s.x + (s.x >= tileCenter(s.lot.lot.x, s.lot.lot.y).x ? -20 : 20), y: s.y + 7 };
      let basket: ImageObject | undefined;
      let swings = 0;
      let landed = false;
      let done = false;
      this.busy.add(s);
      this.play(n * 120, (ms) => {
        image.rotation = ms < SWAY_MS ? Math.sin((ms / SWAY_MS) * Math.PI * 6) * 0.1 * (1 - (ms / SWAY_MS) * 0.6) : 0;
        const swing = Math.floor(ms / (SWAY_MS / 3)) + 1;
        if (swing > swings && swing <= 3) {
          swings = swing;
          this.leaves(s, 0, dry ? 12 : many ? 3 : 6, 58);
          if (loud) orchardSound('leaves');
        }
        if (!basket && ms >= 180) {
          image.setFrame(treeFrame('leaf', SNOW));
          const key = path('drops', d.item);
          const points = this.scene.textures.exists(key) ? fruitPoints(d.item) : [];
          points.filter((_, i) => !many || i % 2 === 0).forEach((pt, i) => fruits.push({ sprite: this.scene.add.image(s.x + pt.x, s.y + pt.y, key).setDepth(s.depth + 4), ...pt, ground: 2 + ((i * 5) % 11), land: 60 + i * 75 }));
          basket = this.bit('basket').setPosition(home.x, home.y).setDepth(s.depth + 5);
        }
        if (!basket) return false;
        const t = ms - 180;
        basket.setScale(Math.min(1, t / 160));
        const last = fruits.length * 75 + 620;
        if (!landed && t > 420) {
          landed = true;
          if (loud) orchardSound('drop');
        }
        fruits.forEach((f, i) => {
          const own = Math.max(0, t - f.land);
          const u = Math.max(0, Math.min(1, (t - last - i * 35) / 240));
          const x = s.x + f.x * (1 + Math.min(1, own / 600) * 0.18);
          const y = s.y + fall(own, f.y, f.ground);
          f.sprite.setPosition(x + (home.x - x) * u, y + (home.y - 10 - y) * u - 20 * Math.sin(u * Math.PI)).setVisible(u < 1);
        });
        const full = last + fruits.length * 35 + 240;
        if (!done && t > full) {
          done = true;
          this.count(home.x, home.y - 26, d.count);
          if (dry) { this.busy.delete(s); this.dirty = true; }
        }
        if (t > full + 700) basket.setAlpha(Math.max(0, 1 - (t - full - 700) / 250));
        return t > full + 950;
      }, () => {
        if (image.active) image.rotation = 0;
        for (const f of fruits) f.sprite.destroy();
        basket?.destroy();
        this.busy.delete(s);
        this.dirty = true;
      });
    });
  }

  /** 바구니 위로 거둔 개수가 뜬다. */
  private count(x: number, y: number, n: number) {
    const key = `orchard-count-${n}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintCount(`+${n}`));
    this.bits(0, 1000, [{
      sprite: this.scene.add.image(x, y, key).setDepth(95000),
      at: (ms, im) => im.setPosition(x, Math.round(y - 12 * Math.min(1, ms / 400))).setAlpha(ms < 700 ? 1 : 1 - (ms - 700) / 300),
    }]);
  }

  /** 벤 나무가 옆으로 쓰러지며 사라진다. 새 상태를 받기 전에 부른다. */
  fell(s: Spot, delay = 0) {
    if (!s.image?.visible) return;
    const old = s.image;
    s.image = undefined;
    const lean = s.slot % 2 ? -1 : 1;
    // 꼭대기의 마지막 열매가 먼저 떨어진다.
    const [light, last] = s.crown ?? [];
    s.crown = undefined;
    if (last) {
      this.play(delay, (ms) => {
        const x = last.x;
        const y = Math.round(s.y + fall(ms - 160, CROWN.y, 8));
        for (const im of [light, last]) im.setPosition(x, y).setAlpha(ms < 1500 ? 1 : 1 - (ms - 1500) / 400);
        return ms >= 1900;
      }, () => { light.destroy(); last.destroy(); });
    }
    this.play(delay, (ms) => {
      const t = Math.min(1, ms / 480);
      old.setRotation(lean * t * t * 1.5).setAlpha(ms < 480 ? 1 : 1 - (ms - 480) / 260);
      return ms >= 740;
    }, () => old.destroy());
    this.bits(delay + 420, 480, Array.from({ length: 10 }, (_, i) => ({
      sprite: this.scene.add.rectangle(s.x, s.y, 4, 3, SNOW ? 0xe0ebf6 : 0xc99c69).setDepth(s.depth + 3),
      at: (ms: number, im: Drawn) => {
        const t = ms / 480;
        im.setPosition(s.x + lean * (6 + i * 5) * (0.7 + t * 0.4), s.y - 14 * Math.sin(t * Math.PI) * (0.4 + (i % 3) * 0.3) + 2).setAlpha(1 - t);
      },
    })));
  }

  /** 심은 자리에서 흙이 튄다. */
  planted(s: Spot, delay = 0) {
    this.hop(s, delay + 60);
    this.bits(delay, 420, Array.from({ length: 10 }, (_, i) => ({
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
      const tall = s.height > 60;
      // 다 자란 나무는 둥근 잎과 둥치만 눌린다(사이로 뒤의 나무를 누를 수 있게).
      const crown = tall && Math.hypot((wx - s.x) / 32, (wy - s.y + 57) / 31) <= 1;
      const stem = Math.abs(s.x - wx) <= 12 && wy >= s.y - (tall ? 40 : s.height) && wy <= s.y + 6;
      if (crown || stem) hit = s;
    }
    return hit;
  }

  signAt(wx: number, wy: number) {
    return this.lots.find((v) => v.on && Math.abs(v.signX - wx) <= (v.look === 'empty' ? 15 : 24) && wy >= v.signY - (v.look === 'empty' ? 38 : 70) && wy <= v.signY + 6);
  }

  /** 나무 자리의 땅 높이(px) */
  ground(s: Spot) { return this.world.groundLift(s.tile.x, s.tile.y); }

  /** 땅의 표시와 화살표가 뜨는 자리: 아치나 팻말 위 */
  signSpot({ lot, look }: LotView) {
    return { x: lot.gate.x - 0.5, y: lot.gate.y - 0.5, lift: this.world.groundLift(lot.x, lot.y) + (look === 'empty' ? 40 : 74) };
  }

  destroy() {
    this.gone = true;
    this.finish();
    this.aim();
    for (const v of this.lots) {
      for (const im of this.parts(v)) im.destroy();
      this.scene.textures.remove(`orchard-lot-${v.lot.no}`);
      this.tags.remove(`lot-${v.lot.no}`);
    }
    for (const s of this.spots) for (const im of [s.image, s.glow, s.wet, s.rich, ...(s.crown ?? [])]) im?.destroy();
    for (const t of this.wild) t.image?.destroy();
    for (const b of this.bees) { b.body.destroy(); b.wing.destroy(); }
  }
}

const BITS = 'orchard-bits';
/** 나무가 가리면 안 되는 자리(월드 px)와 그 앞에 선 나무의 진하기 */
export interface Focus { x: number; y: number; depth: number; alpha: number }

/** 덤불의 발은 뜰의 가장자리보다 조금 아래에 온다(px) */
export const BUSH_FOOT = 6;
/** 마지막 열매의 빛 */
export const LAST_LIGHT = 0xffe08a;
/** 시든 나무의 발에서 꼭대기 열매까지 */
const CROWN = { x: -5, y: -76 };
const SWAY_MS = 900;

/** 열매가 매달린 자리에서 땅까지 떨어져 두 번 튄다. ms는 떨어지기 시작한 뒤의 시각 */
function fall(ms: number, from: number, ground: number) {
  const drop = 340;
  if (ms <= 0) return from;
  if (ms < drop) return from + (ground - from) * (ms / drop) ** 2;
  const t = ms - drop;
  return ground - (t < 200 ? 15 * Math.sin((t / 200) * Math.PI) : t < 330 ? 6 * Math.sin(((t - 200) / 130) * Math.PI) : 0);
}

async function picture(src: string): Promise<HTMLImageElement> {
  for (;;) {
    const image = new Image();
    image.src = src;
    try {
      await image.decode();
      return image;
    } catch {
      await new Promise((done) => setTimeout(done, 1000));
    }
  }
}

/** 칸의 화면 자리(눌러서 고를 때 쓰는 가판대의 네모) */
export function onStall(wx: number, wy: number, stall: { x: number; y: number; w: number; d: number }) {
  const c = gridToWorld(stall.x + stall.w / 2, stall.y + stall.d / 2);
  return Math.abs(wx - c.x) <= 26 && wy <= c.y + 14 && wy >= c.y - 48;
}
