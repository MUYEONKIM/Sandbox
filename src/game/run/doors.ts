import type Phaser from 'phaser';
import { ensureSprites, hasSprite, type SpriteName } from '../../art/sprites';
import { depthOf, viewDir } from '../../iso';
import type { RunNode } from '../../net/run';
import type { RunCell as Cell, RunSpots } from '../runMaps';
import { RunFx, type FxHost } from '../runProps';
import { Layer, paint } from './layer';

/**
 * 칸의 할 일을 마치면 맵에 서는 문들(2026-12-28). 다음 칸마다 하나이고, 문 위에 보상과 칸의 종류가 그림으로 뜬다.
 * 자리는 맵의 RunSpots.doors(도구로 뽑은 것, 첫째가 가장 좋은 자리)이고 문의 그림은 지역마다 한 장(land/door-<지역>)이다.
 * 고르고 들어가는 차례는 runTrip.ts가 정하고, 여기서는 세우고 여닫고 누른 자리를 찾기만 한다. 문은 길을 막지 않는다.
 */
type Image = Phaser.GameObjects.Image;

/** 문 그림의 장: 줄은 보통, 강적, 군주. 열은 앞 닫힘, 앞 열림, 뒤 닫힘, 뒤 열림. foot은 아래 끝에서 발밑까지(px) */
const PLAIN_DOOR = { y: 0, w: 76, h: 112, foot: 16 };
const ELITE_DOOR = { ...PLAIN_DOOR, y: 112 };
const LORD_DOOR = { y: 224, w: 104, h: 152, foot: 21 };
const doorOf = (kind: RunNode['kind']) => (kind === 'boss' ? LORD_DOOR : kind === 'elite' ? ELITE_DOOR : PLAIN_DOOR);
/** 깊이를 칸마다 나누는 띠의 너비(px): 축으로 한 칸이 화면에서 16px이다 */
const STRIP = 16;

const GAINS = 'land/door-gains';
const KINDS = 'land/door-kinds';
/** 보상 그림의 자리(셋씩 세 줄)와 새어 나오는 빛깔. 모르는 이름이면 그림 없이 칸의 종류만 보인다 */
const GAIN: Readonly<Record<string, readonly [cell: number, light: number]>> = {
  skill: [0, 0xff8f3a],
  item: [1, 0xf2c14e],
  heal: [2, 0x7fdc6a],
  odd: [3, 0x4fd2c2],
  lord: [4, 0xf0414e],
  gear: [6, 0x5f9bff],
  invite: [7, 0xc58bff],
  shard: [8, 0x9fe3ff],
};
const FINE = 5;
const GAIN_PX = 30;
const PALE = 0xffe2b0;
const KIND_AT: Readonly<Record<string, number>> = { fight: 0, elite: 1, boss: 2, rest: 3, chest: 4, odd: 5 };
const KIND_PX = 60;
const KIND_SCALE = 1 / 3;

/** 이름표와 같은 자리: 밤 색과 나무보다 앞 */
const ICON_DEPTH = 50_001.8;
const POOL_DEPTH = 0.68;
const POOL = 'run-door-pool';
const SLIT = 'run-door-slit';

const RISE_MS = 380;
const GAP_MS = 70;
const ICON_MS = 200;
const OPEN_MS = 180;
const BOB_PX = 2;
const BOB_MS = 1500;
const TAP_X = 34;

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** 그림이 있는 지역과, 발밑에서 문 꼭대기까지의 높이(px, 장의 줄 차례). 새 지역은 여기와 sprites.ts에 더한다. 없는 지역은 평원의 문을 쓴다 */
const TOPS: Readonly<Record<string, readonly [plain: number, elite: number, lord: number]>> = {
  plain: [89, 93, 123],
  bone: [79, 87, 109],
  cave: [70, 76, 95],
  marsh: [82, 83, 114],
  cliff: [79, 80, 106],
  forest: [84, 87, 116],
  prism: [86, 91, 119],
  cloud: [76, 78, 100],
  star: [81, 83, 111],
  abyss: [64, 68, 89],
  dragon: [78, 85, 108],
  volcano: [72, 81, 99],
  hell: [89, 88, 102],
  castle: [82, 82, 114],
};
const drawn = (land: string) => (land in TOPS ? land : 'plain');
const sheetOf = (land: string) => `land/door-${drawn(land)}` as SpriteName;
/** 문을 세우기 전에 받아 둘 그림 */
export const readyDoors = (land: string) => ensureSprites([sheetOf(land), GAINS, KINDS] as SpriteName[]);
export const doorsReady = (land: string) => [sheetOf(land), GAINS, KINDS].every(hasSprite);

export interface Door {
  readonly node: RunNode;
  /** 문이 선 칸과 그 앞의 서는 칸 */
  readonly at: Cell;
  readonly stand: Cell;
  readonly face: Cell;
}
interface Leaf extends Door {
  readonly strips: readonly Image[];
  readonly icons: readonly Image[];
  /** 발밑에서 문 꼭대기까지(px) */
  readonly top: number;
  /** 솟은 정도, 그림이 뜬 정도, 열렸는지 */
  up: number;
  shown: number;
  open: boolean;
}

export class RunDoors {
  readonly list: readonly Door[];
  private readonly leaves: Leaf[] = [];
  private readonly fx: Layer;
  private readonly dust: RunFx;
  private readonly bob = { v: 0 };
  private lift = 0;
  private readonly sheet: string;
  private readonly tops: (typeof TOPS)[string];
  private readonly tweens: Phaser.Tweens.Tween[] = [];
  dead = false;

  /** quiet면 솟는 모습 없이 서 있다(다시 들어왔을 때, 쉼터) */
  constructor(private readonly host: FxHost, land: string, spots: NonNullable<RunSpots['doors']>, next: readonly RunNode[], quiet: boolean) {
    this.fx = new Layer(host);
    this.dust = new RunFx(host);
    this.sheet = host.texture(sheetOf(land));
    this.tops = TOPS[drawn(land)];
    const { scene } = host;
    paint(scene, POOL, 96, 48, (g) => {
      g.scale(1, 0.5);
      const light = g.createRadialGradient(48, 48, 2, 48, 48, 48);
      light.addColorStop(0, 'rgba(255,255,255,.8)');
      light.addColorStop(0.45, 'rgba(255,255,255,.3)');
      light.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = light;
      g.fillRect(0, 0, 96, 96);
    });
    paint(scene, SLIT, 24, 64, (g) => {
      const light = g.createRadialGradient(12, 12, 1, 12, 12, 12);
      light.addColorStop(0, 'rgba(255,255,255,.9)');
      light.addColorStop(0.35, 'rgba(255,255,255,.3)');
      light.addColorStop(1, 'rgba(255,255,255,0)');
      g.scale(1, 64 / 24);
      g.fillStyle = light;
      g.fillRect(0, 0, 24, 24);
    });
    this.frames(scene);
    // 가장 좋은 자리부터 쓰고, 지도의 왼쪽 길이 지금 화면에서도 왼쪽에 서게 나눈다. 화면을 돌려도 문은 제자리다.
    const across = ({ at }: { at: Cell }) => this.fx.ground(at[0] + 0.5, at[1] + 0.5).x;
    const seats = spots.slice(0, next.length).sort((a, b) => across(a) - across(b));
    [...next].sort((a, b) => a.col - b.col).forEach((node, i) => this.leaves.push(this.build(node, seats[i])));
    this.list = this.leaves;
    const still = quiet || calm.matches;
    this.leaves.forEach((leaf, i) => {
      if (still) {
        leaf.up = leaf.shown = 1;
        this.lay(leaf);
        return;
      }
      this.lay(leaf);
      const [x, y] = leaf.at;
      const delay = i * GAP_MS;
      this.tweens.push(
        scene.tweens.add({ targets: leaf, up: 1, duration: RISE_MS, delay, ease: 'Cubic.out', onStart: () => this.dust.dust(x + 0.5, y + 0.5, 4, 1.1), onUpdate: () => this.lay(leaf) }),
        scene.tweens.add({ targets: leaf, shown: 1, duration: ICON_MS, delay: delay + RISE_MS * 0.55, ease: 'Back.out', onUpdate: () => this.lay(leaf) }),
      );
    });
    if (!calm.matches)
      this.tweens.push(
        scene.tweens.add({
          targets: this.bob,
          v: 1,
          duration: BOB_MS,
          delay: 900,
          ease: 'Sine.inOut',
          yoyo: true,
          repeat: -1,
          onUpdate: () => this.sway(),
        }),
      );
  }

  /** 장에서 띠마다의 조각에 이름을 붙인다(처음 한 번) */
  private frames(scene: Phaser.Scene) {
    const door = scene.textures.get(this.sheet);
    if (!door.has('d0-0-0'))
      [PLAIN_DOOR, ELITE_DOOR, LORD_DOOR].forEach(({ y, w, h }, row) => {
        for (let col = 0; col < 4; col++) strips(w).forEach(([x0, x1], k) => door.add(`d${row}-${col}-${k}`, 0, col * w + x0, y, x1 - x0, h));
      });
    const gains = scene.textures.get(this.host.texture(GAINS));
    if (!gains.has('g0')) for (let i = 0; i < 9; i++) gains.add(`g${i}`, 0, (i % 3) * GAIN_PX, Math.floor(i / 3) * GAIN_PX, GAIN_PX, GAIN_PX);
    const kinds = scene.textures.get(this.host.texture(KINDS));
    if (!kinds.has('k0')) {
      for (let i = 0; i < 6; i++) kinds.add(`k${i}`, 0, (i % 3) * KIND_PX, Math.floor(i / 3) * KIND_PX, KIND_PX, KIND_PX);
      // 셋에 하나로 줄여 그리므로 부드럽게 줄인다.
      kinds.setFilter(0);
    }
  }

  private build(node: RunNode, { at, face }: { at: Cell; face: Cell }): Leaf {
    const { fx } = this;
    const [x, y] = at;
    const shape = doorOf(node.kind);
    const row = shape === LORD_DOOR ? 2 : shape === ELITE_DOOR ? 1 : 0;
    const top = this.tops[row];
    const spot = () => ({ x: x + 0.5, y: y + 0.5 });
    const foot = () => fx.ground(x + 0.5, y + 0.5);
    const gain = node.gain ? GAIN[node.gain] : undefined;
    const light = gain?.[1] ?? PALE;
    const cuts = strips(shape.w);
    const mid = (cuts.length - 1) / 2;
    const leaf: Leaf = { node, at, face, stand: [x + face[0], y + face[1]], strips: [], icons: [], top, up: 0, shown: 0, open: false };

    // 문 앞 땅에 고인 빛
    const pool = fx.put(POOL, () => ({ x: x + 0.5 + face[0] * 0.7, y: y + 0.5 + face[1] * 0.7 }), (image) => {
      const p = fx.ground(x + 0.5, y + 0.5);
      const v = viewDir(face[0], face[1]);
      const reach = shape === LORD_DOOR ? 1.2 : 0.8;
      image.setPosition(p.x + (v.dx - v.dy) * 16 * reach, p.y + (v.dx + v.dy) * 8 * reach).setDepth(POOL_DEPTH);
      image.setScale((shape === LORD_DOOR ? 1.25 : 0.9) * (leaf.open ? 1.35 : 1)).setAlpha(leaf.up * (leaf.open ? 1 : 0.85));
    });
    pool.setTint(light).setBlendMode('ADD');

    const door = cuts.map(([x0, x1], k) =>
      fx.put(this.sheet, spot, (image) => {
        const p = foot();
        const v = viewDir(face[0], face[1]);
        const back = v.dx < 0 || v.dy < 0;
        const flip = v.dx !== 0;
        const side = (x0 + x1) / 2 - shape.w / 2;
        const sunk = Math.round((1 - leaf.up) * top);
        image.setFrame(`d${row}-${(back ? 2 : 0) + (leaf.open ? 1 : 0)}-${k}`);
        image.setOrigin(0.5, 1).setFlipX(flip).setPosition(p.x + (flip ? -side : side), p.y + shape.foot + sunk);
        // 땅 밑에 있는 만큼은 그리지 않는다.
        if (sunk) image.setCrop(0, 0, x1 - x0, shape.h - sunk);
        else image.setCrop();
        image.setDepth(depthOf(x, y) + (k - mid) * 10 - 0.4);
      }),
    );
    // 문틈에서 새는 빛
    const slit = fx.put(SLIT, spot, (image) => {
      const p = foot();
      const k = shape === LORD_DOOR ? 1.4 : 1;
      image.setOrigin(0.5, 1).setPosition(p.x, p.y + 3).setDepth(depthOf(x, y) + (mid + 0.5) * 10 - 0.3);
      image.setScale(k * (leaf.open ? 1.8 : 0.5), k * (leaf.open ? 1.15 : 1.05)).setAlpha(leaf.up < 1 ? 0 : leaf.open ? 0.95 : 0.9);
    });
    slit.setTint(light).setBlendMode('ADD');

    const icon = (sheet: SpriteName, frame: string, dx: number, dy: number, scale: number) => {
      const image = fx.put(this.host.texture(sheet), spot, (it) => {
        const p = foot();
        it.setPosition(p.x + dx, p.y - top - dy - this.lift).setDepth(ICON_DEPTH).setScale(scale * leaf.shown).setAlpha(Math.min(1, leaf.shown));
      });
      return image.setFrame(frame);
    };
    const kind = `k${KIND_AT[node.kind] ?? 0}`;
    const icons = gain
      ? [icon(GAINS, `g${gain[0]}`, -3, 19, 1), icon(KINDS, kind, 13, 9, KIND_SCALE), ...(node.fine ? [icon(GAINS, `g${FINE}`, -16, 29, 0.6)] : [])]
      : [icon(KINDS, kind, 0, 16, KIND_SCALE * 1.4)];
    return Object.assign(leaf, { strips: [pool, ...door, slit], icons });
  }

  /** 그림의 흔들림: 반 픽셀이 바뀔 때만 다시 놓는다(한 번 오가는 데 여덟 번) */
  private sway() {
    const step = Math.round(this.bob.v * BOB_PX * 2) / 2;
    if (step === this.lift) return;
    this.lift = step;
    for (const leaf of this.leaves) for (const icon of leaf.icons) this.fx.redo(icon);
  }

  private lay(leaf: Leaf) {
    for (const image of leaf.strips) this.fx.redo(image);
    for (const image of leaf.icons) this.fx.redo(image);
  }

  /** 누른 점의 문이나 그 위의 그림 */
  hit(wx: number, wy: number): Door | undefined {
    let best: Leaf | undefined;
    let near = Infinity;
    for (const leaf of this.leaves) {
      const p = this.fx.ground(leaf.at[0] + 0.5, leaf.at[1] + 0.5);
      const dx = Math.abs(wx - p.x);
      if (dx > TAP_X || wy > p.y + 10 || wy < p.y - leaf.top - 38 || dx >= near) continue;
      best = leaf;
      near = dx;
    }
    return best;
  }

  /** 문들과 그 위의 그림이 차지하는 자리(월드 px) */
  get bounds() {
    const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (const leaf of this.leaves) {
      const p = this.fx.ground(leaf.at[0] + 0.5, leaf.at[1] + 0.5);
      const { w } = doorOf(leaf.node.kind);
      box.left = Math.min(box.left, p.x - w / 2);
      box.right = Math.max(box.right, p.x + w / 2);
      box.top = Math.min(box.top, p.y - leaf.top - 38);
      box.bottom = Math.max(box.bottom, p.y + 14);
    }
    return box;
  }

  /** 문을 열거나 닫는다. 열리면 빛이 넓어진다 */
  swing(door: Door, open: boolean) {
    const leaf = this.leaves.find((one) => one === door);
    if (!leaf || leaf.open === open || this.dead) return Promise.resolve();
    leaf.open = open;
    leaf.up = leaf.shown = 1;
    this.lay(leaf);
    return new Promise<void>((done) => setTimeout(done, OPEN_MS));
  }

  destroy() {
    this.dead = true;
    for (const tween of this.tweens) tween.remove();
    this.fx.destroy();
    this.dust.destroy();
  }
}

/** 그림을 가운데에서 양쪽으로 한 칸 너비씩 나눈다. 끝의 둘은 남은 너비를 다 가진다 */
function strips(w: number): (readonly [number, number])[] {
  const m = w / 2;
  const cuts = [0, m - STRIP * 1.5, m - STRIP / 2, m + STRIP / 2, m + STRIP * 1.5, w];
  return cuts.slice(1).map((x, i) => [cuts[i], x] as const);
}
