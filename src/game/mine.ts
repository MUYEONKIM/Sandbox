import Phaser from 'phaser';
import { paintRock, type Art } from '../art/props';
import { Pixels, shade, type Color } from '../art/pixels';
import { assetUrl } from '../assetUrl';
import { TILE_H, TILE_W } from '../config';
import { tileCenter, viewTurn } from '../iso';
import { mineCraft, mineDescend, mineEnter, mineFire, mineHit, mineLeave, mineMobHit, mineMobKill, mineState, sellOre, type MineNode, type MineRun, type MineState } from '../net/mine';
import { sound } from '../sound/engine';
import { MineHud } from '../ui/mineHud';
import { openMineShop } from '../ui/mineShop';
import type { MonsterKind } from './dungeon';
import { MonsterField } from './monsters';
import { Terrain } from './map';

/**
 * 광산(2026-12-25 첫 판, 기획 life-plan 2장). 혼자 들어가는 맵 'mine' 하나를 층마다 다시 그린다.
 * 층 모양, 바위와 광맥, 몬스터, 광석 개수는 모두 서버(net/mine.ts)가 정하고 여기서는 받은 대로 그리고 치기를 보낸다.
 * 맵 자료(map.ts generateMap)는 fillMineMap으로 지금 층을 읽는다. 층은 46칸 맵의 (MINE_AT)부터 놓인다.
 * 그림: 바위·광맥·수직갱·모닥불·승강기는 시트(public/sprites/mine/sheet.png, 64칸 4×4)에서 자른다. 시트를 못 읽었으면 임시 그림으로 선다.
 * ⚠ 벽(칸마다 세운 덩이)과 채석장 굴 입구는 아직 임시다.
 */
export const MINE_AT = { x: 11, y: 11 } as const;
/** 채석장의 굴 입구 앞 칸(기획 2.1, 제가 정한 것)과 나와서 서는 칸 */
export const MINE_DOOR: readonly { x: number; y: number }[] = [
  { x: 10, y: 1 },
  { x: 11, y: 1 },
];
export const MINE_OUT = { x: 10, y: 2 } as const;
/** 화면이 치는 간격(ms). 서버는 이보다 조금 짧은 간격까지 받는다. */
const HIT_MS = 450;
/** 광맥 위를 지나는 빛 한 줄: 한 번 지나는 시간(ms), 가운데로 치는 폭(전체의 비율), 지나는 너비(px) */
const BEAM_MS = 900;
const BEAM_OK = 0.15;
const BEAM_W = 26;

function paintBeam() {
  const canvas = document.createElement('canvas');
  canvas.width = 3;
  canvas.height = 18;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createLinearGradient(0, 0, 0, 18);
  fade.addColorStop(0, 'rgba(255, 250, 220, 0)');
  fade.addColorStop(0.5, 'rgba(255, 250, 220, 0.95)');
  fade.addColorStop(1, 'rgba(255, 250, 220, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 3, 18);
  return canvas;
}


let current: MineRun | null = null;

/** 시트의 칸 번호와 땅에 닿는 높이(칸 아래에서 몇 px 위가 칸 가운데인지) */
const CELL = 64;
const FRAMES = {
  doorX: [1, 14],
  shaft: [2, 12],
  lift: [3, 12],
  fire: [4, 14],
  soft: [5, 7],
  hard: [7, 9],
  coal: [8, 8],
  tin: [9, 8],
  copper: [10, 8],
  iron: [11, 8],
} as const satisfies Record<string, readonly [number, number]>;
type Frame = keyof typeof FRAMES;
let sheet: HTMLImageElement | null = null;
let sheetAsked: Promise<void> | null = null;

/** 시트를 한 번 읽는다. 못 읽어도 넘어간다(임시 그림으로 선다). */
function loadSheet() {
  return (sheetAsked ??= new Promise<void>((resolve) => {
    const image = new Image();
    image.onload = () => {
      sheet = image;
      resolve();
    };
    image.onerror = () => resolve();
    image.src = assetUrl('sprites/mine/sheet.png');
  }));
}

function paintFrame(name: Frame): Art {
  const [cell, foot] = FRAMES[name];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL;
  canvas.getContext('2d')!.drawImage(sheet!, (cell % 4) * CELL, Math.floor(cell / 4) * CELL, CELL, CELL, 0, 0, CELL, CELL);
  return { canvas, ax: CELL / 2, ay: CELL - foot };
}

/** 지금 층(없으면 null) */
export const mineRun = () => current;

/** 새로고침했을 때: 남은 판이 있으면 맵을 올리기 전에 받아 둔다(main.ts). */
export async function resumeMine() {
  const [state] = await Promise.all([mineState(), loadSheet()]);
  current = state?.run ?? null;
}

/** generateMap('mine'): 벽은 허공, 바닥은 땅, 남은 바위·광맥과 모닥불·승강기는 막힌 칸 */
export function fillMineMap(terrain: Uint8Array, solid: Uint8Array, size: number) {
  terrain.fill(Terrain.Void);
  const run = current;
  if (!run) return;
  const { rows } = run.layout;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '.') terrain[x + MINE_AT.x + (y + MINE_AT.y) * size] = Terrain.Ground;
  });
  const block = (p: readonly [number, number] | null) => {
    if (p) solid[p[0] + MINE_AT.x + (p[1] + MINE_AT.y) * size] = 1;
  };
  for (const node of run.nodes) if (node.hp > 0) block([node.x, node.y]);
  block(run.layout.fire);
  block(run.layout.lift);
}

/** 구간 빛깔: 벽(윗면, 왼쪽 면, 오른쪽 면), 무른 바위에 얹는 색, 바닥에 얹는 색 */
const TONES: Record<string, { wall: [Color, Color, Color]; rock: number; floor: number }> = {
  brown: { wall: [0x8a6a4a, 0x5e452f, 0x3f2d1f], rock: 0xd9b48a, floor: 0xf0d8b8 },
  red: { wall: [0x9a5a44, 0x6b3526, 0x47211a], rock: 0xe0a08a, floor: 0xf0c0b0 },
  blue: { wall: [0x5f7896, 0x3c4f6b, 0x27344a], rock: 0xa8c0e0, floor: 0xb8ccf4 },
};
const ORE_COLOR: Record<string, Color> = { coal: 0x2a2a30, tin: 0xd8dde4, copper: 0xe08a4a, iron: 0x9aa4c8 };

const WALL_LIFT = 20;

/**
 * 벽 한 칸: 윗면이 WALL_LIFT만큼 올라온 바위 덩이. 윗면은 빛이 닿지 않아 어둡고, 옆면은 결이 있고 아래로 갈수록 어둡다.
 * deep(둘레에 바닥이 없는 속 칸)은 더 어두운 윗면만 그려 한 덩어리로 보이게 한다.
 */
function paintWall(tone: string, deep: boolean): Art {
  const [top, left, right] = (TONES[tone] ?? TONES.brown).wall;
  const lift = WALL_LIFT;
  const roof = shade(top, deep ? 0.34 : 0.5);
  const p = new Pixels(TILE_W, TILE_H + lift);
  for (let y = 0; y < TILE_H + lift; y++) {
    for (let x = 0; x < TILE_W; x++) {
      const dx = Math.abs(x + 0.5 - TILE_W / 2) / (TILE_W / 2);
      const dy = Math.abs(y + 0.5 - TILE_H / 2) / (TILE_H / 2);
      const speck = (x * 7 + y * 13) % 11 === 0;
      if (dx + dy <= 1) {
        // 앞쪽 두 모서리(옆면과 만나는 곳)는 한 줄 밝게
        const lip = !deep && y >= TILE_H / 2 && dx + dy > 0.86;
        p.set(x, y, lip ? shade(top, 0.92) : speck ? shade(roof, 0.8) : roof);
      } else if (!deep && y >= TILE_H / 2 && y - lift < TILE_H / 2 + (1 - dx) * (TILE_H / 2)) {
        const side = x < TILE_W / 2 ? left : right;
        const depth = (y - TILE_H / 2 - (1 - dx) * (TILE_H / 2) + lift) / lift;
        const seam = (y + (x < TILE_W / 2 ? x : TILE_W - x) / 2) % 7 < 1;
        p.set(x, y, shade(side, (seam ? 0.78 : speck ? 1.12 : 1) * (1.08 - depth * 0.3)));
      }
    }
  }
  return { canvas: p.toCanvas(), ax: TILE_W / 2, ay: lift + TILE_H / 2 };
}

/** 벽에 거는 등불(작은 그림) */
function paintLamp(): Art {
  const p = new Pixels(5, 8);
  const frame: Color = 0x2a2018;
  const rows = ['..#..', '.###.', '#ooo#', '#oOo#', '#oOo#', '#ooo#', '.###.', '..#..'];
  rows.forEach((row, y) => {
    for (let x = 0; x < 5; x++) {
      if (row[x] === '#') p.set(x, y, frame);
      else if (row[x] === 'o') p.set(x, y, 0xffb84a);
      else if (row[x] === 'O') p.set(x, y, 0xfff0b0);
    }
  });
  return { canvas: p.toCanvas(), ax: 2.5, ay: 4 };
}

/** 바위와 광맥: 채석장 바위 그림에 광석 빛깔 점을 얹는다(임시 그림) */
function paintNode(kind: MineNode['k'], ore: string | null, seed: number): Art {
  const art = paintRock(seed);
  if (kind !== 'vein') return art;
  const ctx = art.canvas.getContext('2d')!;
  const color = ORE_COLOR[ore ?? ''] ?? 0xffffff;
  ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  const data = ctx.getImageData(0, 0, art.canvas.width, art.canvas.height).data;
  for (let i = 0; i < 40; i++) {
    const x = (i * 37 + seed * 11) % art.canvas.width;
    const y = (i * 53 + seed * 7) % art.canvas.height;
    if (data[(x + y * art.canvas.width) * 4 + 3] > 0) ctx.fillRect(x, y, 2, 2);
  }
  return art;
}

/** 바닥에 놓는 납작한 그림(수직갱, 모닥불, 승강기, 굴 입구). 임시 그림 */
function paintMark(fill: Color, rim: Color, tall = 0): Art {
  const p = new Pixels(TILE_W, TILE_H + tall);
  for (let y = 0; y < TILE_H + tall; y++) {
    for (let x = 0; x < TILE_W; x++) {
      const dx = Math.abs(x + 0.5 - TILE_W / 2) / (TILE_W / 2 - 3);
      const dy = Math.abs(y + 0.5 - tall - TILE_H / 2) / (TILE_H / 2 - 2);
      const d = dx * dx + dy * dy;
      if (d <= 1) p.set(x, y, d > 0.6 ? rim : fill);
      else if (tall && dx < 0.5 && y < tall + TILE_H / 2 && y > 2) p.set(x, y, dx < 0.3 ? fill : rim);
    }
  }
  return { canvas: p.toCanvas(), ax: TILE_W / 2, ay: tall + TILE_H / 2 };
}

const FAILS: Record<string, [string, string]> = {
  'too fast': ['아직 내려갈 수 없습니다', ''],
  blocked: ['길이 막혀 있습니다', ''],
  bottom: ['더 내려갈 수 없습니다', ''],
  'bad floor': ['갈 수 없는 층입니다', ''],
  'player is down': ['쓰러져 있습니다', ''],
};

export interface MineHooks {
  me(): { tile: { x: number; y: number }; face(dx: number, dy: number): void };
  mapId(): string;
  /** 화면을 어둡게 하고 맵을 옮긴다(광산 층을 넘을 때도 같은 길) */
  travel(to: 'mine' | 'quarry', arrival: { x: number; y: number }): void;
  /** 구워 둔 광산 바닥 그림을 버린다(층마다 다시 굽는다) */
  dropGround(): void;
  /** 바닥 그림에 구간 빛깔을 얹는다(0xffffff면 그대로) */
  groundTint(color: number): void;
  /** 화면을 돌릴 때 그림이 칸을 따라가게 한다. also는 자리를 다시 잡은 뒤에 부른다 */
  anchor(image: Phaser.GameObjects.Image, x: number, y: number, also?: () => void): void;
  art(key: string, paint: () => Art, x: number, y: number): Phaser.GameObjects.Image;
  setSolid(x: number, y: number, on: boolean): void;
  walkable(x: number, y: number): boolean;
  toast(title: string, detail?: string): void;
  /** F나 화면을 누르고 있는지 */
  held(): boolean;
  /** 서버가 알려 준 내 체력 */
  hp(hp: number): void;
  exp(level: bigint, exp: number): void;
  float(text: string, x: number, y: number): void;
  shake(): void;
  root(): HTMLElement;
  /** 서버가 알려 준 내 골드(글) */
  gold(value: string): void;
  myGold(): bigint;
  /** LUK를 넣은 값의 글 */
  price(base: number): string;
  /** 어둠 덮개 바로 위 깊이(빛을 놓는 곳) */
  lightDepth: number;
}

export class Mine {
  private hudBox: MineHud | null = null;
  private readonly images = new Map<number, Phaser.GameObjects.Image>();
  /** 지금 치고 있는 것 */
  private target: MineNode | null = null;
  private busy = false;
  private moving = false;
  state: MineState | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: MineHooks,
  ) {}

  /** 줄과 창은 처음 쓸 때 만든다(장면을 만들 때는 아직 #hud가 없다). */
  private get hud() {
    return (this.hudBox ??= new MineHud(this.hooks.root(), {
      leave: () => void this.out(),
      enter: (floor) => void this.go(floor),
    }));
  }

  /** 지금 층(없으면 null) */
  get run() {
    return current;
  }

  /** 몬스터에게 주는 피해: 이 판에 붙은 음식이 ATK면 그만큼 늘린다(기획 4.3). 광산 밖에서는 그대로 */
  atk(damage: number) {
    const meal = this.inside ? current?.meal : null;
    return meal && (meal.stat === 'atk' || meal.stat === 'all') ? Math.round(damage * (1 + meal.pct / 100)) : damage;
  }

  get inside() {
    return this.hooks.mapId() === 'mine';
  }

  /** 맵을 올렸다(GameScene.showMap). 광산이면 지금 층의 그림을 세우고, 채석장이면 굴 입구를 세운다. */
  enter(id: string) {
    this.images.clear();
    this.target = null;
    this.moving = false;
    if (id === 'quarry') {
      // 임시: 문 앞 칸 바닥에 어두운 자국만 둔다. 굴 입구 그림(절벽 조각을 바꿈, 네 방향)은 그림 단계에서 세운다.
      void loadSheet();
      for (const door of MINE_DOOR) {
        const mark = this.hooks.art('mine-door', () => paintMark(0x0c0a08, 0x5e452f), door.x, door.y);
        // 바닥 자국은 늘 바닥 바로 위에 둔다(장면이 자리를 다시 잡으면 칸 깊이로 돌아가므로 그 뒤에 다시 낮춘다).
        this.hooks.anchor(mark, door.x, door.y, () => queueMicrotask(() => mark.active && mark.setDepth(0.5)));
        mark.setDepth(0.5);
      }
      // 굴 입구 그림: 뒤 벽(y0 변)이 보이는 방향(회전 0과 3)에서만 선다. 그 밖의 방향에서는 바닥 자국이 문을 알린다.
      void loadSheet().then(() => {
        if (!sheet || this.hooks.mapId() !== 'quarry') return;
        const arch = this.hooks.art('mine-s-doorX', () => paintFrame('doorX'), MINE_DOOR[1].x, MINE_DOOR[1].y);
        const place = () => {
          const turn = viewTurn();
          arch.setVisible(turn === 0 || turn === 3).setFlipX(turn === 3);
        };
        this.hooks.anchor(arch, MINE_DOOR[1].x, MINE_DOOR[1].y, place);
        place();
      });
    }
    if (id !== 'mine') {
      this.hudBox?.hide();
      return;
    }
    const run = current;
    if (!run) {
      // 판을 모르는 채 광산에 서 있다: 서버에 한 번 물어 남은 판이 있으면 그 층을 그리고, 없으면(오래 끊겼다가 돌아옴) 입구로 나간다.
      void this.recover();
      return;
    }
    const { layout } = run;
    this.hooks.groundTint((TONES[layout.tone] ?? TONES.brown).floor);
    const wall = `mine-wall-${layout.tone}`;
    const open = (x: number, y: number) => layout.rows[y]?.[x] === '.';
    for (let y = 0; y < layout.h; y++) {
      for (let x = 0; x < layout.w; x++) {
        if (open(x, y)) continue;
        let deep = true;
        for (let j = -1; j <= 1 && deep; j++) for (let i = -1; i <= 1; i++) if (open(x + i, y + j)) deep = false;
        this.hooks.art(deep ? `${wall}-deep` : wall, () => paintWall(layout.tone, deep), x + MINE_AT.x, y + MINE_AT.y);
        // 등불: 바닥을 마주 본 벽 앞면(화면 왼쪽 아래를 보는 면) 가운데 몇 칸마다 하나
        if (layout.variant === 'dark' || !open(x, y + 1) || (x * 7 + y * 13 + run.floor * 5) % 5 !== 0) continue;
        const lamp = this.hooks.art('mine-lamp', paintLamp, x + MINE_AT.x, y + MINE_AT.y);
        lamp.setPosition(lamp.x - TILE_W / 4, lamp.y - 9);
        this.light(lamp.x, lamp.y + 6, 0.8);
      }
    }
    const tone = (TONES[layout.tone] ?? TONES.brown).rock;
    const stand = (name: Frame, x: number, y: number) => this.hooks.art(`mine-s-${name}`, () => paintFrame(name), x + MINE_AT.x, y + MINE_AT.y);
    for (const node of run.nodes) {
      if (node.hp <= 0) continue;
      let image: Phaser.GameObjects.Image;
      if (sheet) {
        const name: Frame = node.k === 'vein' ? (node.ore && node.ore in FRAMES ? (node.ore as Frame) : 'tin') : node.k;
        image = stand(name, node.x, node.y);
        if (node.k === 'soft') image.setTint(tone);
        else if (node.k === 'vein' && (node.n & 1)) image.setFlipX(true);
      } else {
        const seed = node.n % 3;
        image = this.hooks.art(`mine-${node.k}-${node.ore ?? ''}-${seed}`, () => paintNode(node.k, node.ore, seed), node.x + MINE_AT.x, node.y + MINE_AT.y);
        if (node.k === 'hard') image.setTint(0x8a8a96);
        else if (node.k === 'soft') image.setTint(tone);
      }
      this.images.set(node.n, image);
      this.crack(node);
    }
    const mark = (p: readonly [number, number] | null, name: Frame, fill: Color, rim: Color, tall = 0) => {
      if (!p) return null;
      return sheet ? stand(name, p[0], p[1]) : this.hooks.art(`mine-${name}`, () => paintMark(fill, rim, tall), p[0] + MINE_AT.x, p[1] + MINE_AT.y);
    };
    mark(layout.shaft, 'shaft', 0x050505, 0x3a2c20)?.setDepth(0.5);
    const fire = mark(layout.fire, 'fire', 0xffb040, 0xd0401a, 10);
    if (fire) this.light(fire.x, fire.y - 4, 1.5);
    mark(layout.lift, 'lift', 0x6a5a48, 0x2c241c, 26);
    if (this.lights.length) this.scene.tweens.add({ targets: this.lights, alpha: 0.5, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.hud.show(run);
  }

  /** 등불과 모닥불의 빛(더하기 섞기 그림 하나씩, 모두 한 트윈으로 일렁인다). 어둠 덮개 위에 그린다. */
  private light(x: number, y: number, scale: number) {
    if (!this.scene.textures.exists('gloom-glow')) return;
    this.lights.push(this.scene.add.image(x, y, 'gloom-glow').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd9a0).setScale(scale).setAlpha(0.32).setDepth(this.hooks.lightDepth));
  }
  private lights: Phaser.GameObjects.Image[] = [];

  /** 맵을 떠난다(GameScene.clearMap). 그림은 장면이 지운다(빛은 여기서 지운다). */
  leave() {
    this.beam?.destroy();
    this.beam = null;
    this.scene.tweens.killTweensOf(this.lights);
    for (const light of this.lights) light.destroy();
    this.lights = [];
    this.images.clear();
    this.target = null;
    this.hooks.groundTint(0xffffff);
    this.hooks.dropGround();
  }

  /** 금이 간 정도를 어둡기로 보인다(임시) */
  private crack(node: MineNode) {
    const image = this.images.get(node.n);
    if (image && node.hp < node.max) image.setAlpha(0.55 + 0.45 * (node.hp / node.max));
  }

  /** 내 둘레 여덟 칸에서 칠 것을 고른다. want가 있으면 그 칸의 것만 */
  private near(want?: { x: number; y: number }) {
    const run = current;
    if (!run) return null;
    const me = this.hooks.me().tile;
    let best: MineNode | null = null;
    for (const node of run.nodes) {
      if (node.hp <= 0) continue;
      const x = node.x + MINE_AT.x;
      const y = node.y + MINE_AT.y;
      if (want && (want.x !== x || want.y !== y)) continue;
      if (Math.max(Math.abs(x - me.x), Math.abs(y - me.y)) > 1) continue;
      // 변으로 맞닿은 것을 먼저, 그다음 광맥
      const score = (x === me.x || y === me.y ? 2 : 0) + (node.k === 'vein' ? 1 : 0);
      const had = best ? (best.x + MINE_AT.x === me.x || best.y + MINE_AT.y === me.y ? 2 : 0) + (best.k === 'vein' ? 1 : 0) : -1;
      if (score > had) best = node;
    }
    return best;
  }

  private onTile(p: readonly [number, number] | null, reach = 0) {
    if (!p) return false;
    const me = this.hooks.me().tile;
    return Math.max(Math.abs(p[0] + MINE_AT.x - me.x), Math.abs(p[1] + MINE_AT.y - me.y)) <= reach;
  }

  /** F: 채석장 입구 앞이면 들어가고, 광산 안이면 수직갱·모닥불·바위 차례로 받는다. 받았으면 true */
  key() {
    if (this.hooks.mapId() === 'quarry') {
      const me = this.hooks.me().tile;
      if (!MINE_DOOR.some((d) => d.x === me.x && d.y === me.y)) return false;
      void this.atDoor();
      return true;
    }
    if (!this.inside || !current) return false;
    if (this.onTile(current.layout.shaft)) {
      void this.descend();
      return true;
    }
    if (this.onTile(current.layout.fire, 1)) {
      void this.fire();
      return true;
    }
    if (this.onTile(current.layout.lift, 1)) {
      this.hud.confirmLeave();
      return true;
    }
    const node = this.near();
    if (node) this.start(node);
    // 광산 안에서는 F가 다른 맵의 일(서서 캐기)로 넘어가지 않는다.
    return true;
  }

  /** 휴대폰: 맞닿은 바위나 광맥을 눌렀으면 친다(누르고 있는 동안 이어 침). 받았으면 true라 그쪽으로 걷지 않는다 */
  tap(goal: { x: number; y: number }) {
    if (!this.inside || !current) return false;
    const node = this.near(goal);
    if (!node) return false;
    this.start(node);
    return true;
  }

  /**
   * 휴대폰: 손가락이 닿는 순간. 맞닿은 바위나 광맥(그림이 칸 위로 솟아 있어 누른 점과 그 조금 아래를 함께 봄)이면 치기 시작하고 true.
   * 손을 떼면 update가 멈춘다. 맞닿지 않은 것은 false라 전처럼 그쪽으로 걷는다.
   */
  press(wx: number, wy: number, ground: (wx: number, wy: number) => { gx: number; gy: number }) {
    if (!this.inside || !current) return false;
    for (const lift of [0, 8, 16]) {
      const g = ground(wx, wy + lift);
      const node = this.near({ x: Math.floor(g.gx), y: Math.floor(g.gy) });
      if (!node) continue;
      this.start(node);
      return true;
    }
    return false;
  }

  private start(node: MineNode) {
    const me = this.hooks.me();
    me.face(Math.sign(node.x + MINE_AT.x - me.tile.x), Math.sign(node.y + MINE_AT.y - me.tile.y));
    if (this.target === node) return;
    this.target = node;
    this.struck = false;
  }

  /** 누르고 있는 동안 HIT_MS마다 한 번 친다. 첫 번은 눌렀을 때 바로 치고, 손을 떼거나 멀어지면 멈춘다. */
  update(delta: number) {
    const node = this.target;
    this.sweep(node);
    if (!node) return;
    if (this.busy || performance.now() - this.hitAt < HIT_MS) return;
    const me = this.hooks.me().tile;
    const gone = node.hp <= 0 || Math.max(Math.abs(node.x + MINE_AT.x - me.x), Math.abs(node.y + MINE_AT.y - me.y)) > 1;
    if (gone || (this.struck && !this.hooks.held())) {
      this.target = null;
      return;
    }
    void delta;
    this.hitAt = performance.now();
    this.struck = true;
    void this.hit(node);
  }
  /** 치고 있는 광맥 위로 빛 한 줄을 지나가게 한다. 치는 것이 없으면(또는 바위면) 감춘다. */
  private sweep(node: MineNode | null) {
    const image = node && node.k === 'vein' ? this.images.get(node.n) : null;
    if (!image) {
      if (this.beam?.visible) this.beam.setVisible(false);
      return;
    }
    if (!this.beam) {
      if (!this.scene.textures.exists('mine-beam')) this.scene.textures.addCanvas('mine-beam', paintBeam());
      this.beam = this.scene.add.image(0, 0, 'mine-beam').setBlendMode(Phaser.BlendModes.ADD);
    }
    const phase = this.phase();
    this.beam
      .setVisible(true)
      .setPosition(Math.round(image.x + (phase - 0.5) * BEAM_W), image.y - 10)
      .setAlpha(Math.abs(phase - 0.5) < BEAM_OK ? 1 : 0.45)
      .setDepth(image.depth + 0.01);
  }
  private beam: Phaser.GameObjects.Image | null = null;
  /** 빛이 지나는 자리(0~1, 0.5가 가운데) */
  private phase() {
    return (performance.now() % BEAM_MS) / BEAM_MS;
  }

  /** 돌 조각 셋이 튄다 */
  private chips(x: number, y: number, color: number, depth: number) {
    for (let i = 0; i < 3; i++) {
      const chip = this.scene.add.rectangle(x, y - 8, 2, 2, color).setDepth(depth + 0.02);
      this.scene.tweens.add({
        targets: chip,
        x: x + (i - 1) * 9 + (Math.random() - 0.5) * 6,
        y: y - 14 - Math.random() * 8,
        alpha: 0,
        duration: 260,
        ease: 'Quad.easeOut',
        onComplete: () => chip.destroy(),
      });
    }
  }

  /** 이번에 누른 뒤로 한 번이라도 쳤는지 */
  private struck = false;
  /** 마지막으로 친 때 */
  private hitAt = 0;

  private async hit(node: MineNode) {
    this.busy = true;
    const image = this.images.get(node.n);
    const timed = node.k === 'vein' && Math.abs(this.phase() - 0.5) < BEAM_OK;
    if (image) {
      this.scene.tweens.add({ targets: image, x: image.x + (timed ? 3 : 2), duration: 40, yoyo: true, repeat: 1 });
      this.chips(image.x, image.y, timed ? 0xfff0b0 : 0xb8a890, image.depth);
    }
    // 금이 갈수록 소리가 조금씩 높아진다.
    sound.play('strike_stone', { rate: 1 + 0.45 * (1 - node.hp / node.max) + (timed ? 0.15 : 0) });
    const result = await mineHit(node.n, timed);
    this.busy = false;
    if (!result.ok) {
      // 너무 빨랐으면 다음 차례에 다시 친다. 없는 것이면 그만둔다.
      if (result.reason !== 'too fast') this.target = null;
      return;
    }
    const run = current;
    if (!run || !run.nodes.includes(node)) return;
    node.hp = result.hit.hp;
    run.bag = result.hit.bag;
    this.crack(node);
    if (node.hp > 0) return;
    this.hooks.shake();
    if (Object.keys(result.hit.got).length) sound.play('resource_get');
    this.hooks.setSolid(node.x + MINE_AT.x, node.y + MINE_AT.y, false);
    this.images.get(node.n)?.destroy();
    this.images.delete(node.n);
    this.target = null;
    const c = tileCenter(node.x + MINE_AT.x, node.y + MINE_AT.y);
    const names = new Map((this.state?.ores ?? []).map((o) => [o.id, o.name]));
    Object.entries(result.hit.got).forEach(([ore, count], i) => this.hooks.float(`${names.get(ore) ?? ore} +${count}`, c.x, c.y - i * 10));
    this.hud.setBag(run.bag);
  }

  /** 입구 앞에서 F: 남은 판이 있거나 승강기가 없으면 바로 들어가고, 승강기가 열려 있으면 층을 고른다 */
  private async atDoor() {
    if (this.moving) return;
    this.state = (await mineState()) ?? this.state;
    const state = this.state;
    if (!state) {
      this.hooks.toast('들어갈 수 없습니다', '잠시 후 다시 시도해 주세요');
      return;
    }
    const floors = [1, ...state.rests.filter((f) => f <= state.lifts)];
    if (state.run || floors.length === 1) void this.go(1);
    else this.hud.pickFloor(floors);
  }

  private async go(floor: number) {
    if (this.moving) return;
    this.moving = true;
    const [result] = await Promise.all([mineEnter(floor), loadSheet()]);
    if (!result.ok) {
      this.moving = false;
      this.hooks.toast(...(FAILS[result.reason] ?? ['들어갈 수 없습니다', '잠시 후 다시 시도해 주세요']));
      return;
    }
    this.state ??= await mineState();
    this.show(result.run);
  }

  private show(run: MineRun) {
    current = run;
    this.hooks.travel('mine', { x: run.layout.start[0] + MINE_AT.x, y: run.layout.start[1] + MINE_AT.y });
  }

  private async recover() {
    if (this.moving) return;
    await resumeMine();
    if (current) this.show(current);
    else void this.out();
  }

  private async descend() {
    if (this.moving) return;
    this.moving = true;
    const result = await mineDescend();
    if (!result.ok) {
      this.moving = false;
      this.hooks.toast(...(FAILS[result.reason] ?? ['내려갈 수 없습니다', '잠시 후 다시 시도해 주세요']));
      return;
    }
    this.show(result.run);
  }

  private async fire() {
    const run = current;
    if (!run || run.fireUsed) return;
    const healed = await mineFire();
    if (!healed) return;
    run.fireUsed = true;
    sound.play('adv_heal');
    this.hooks.hp(healed.hp);
  }

  /** 나간다: 가방이 내 것이 되고 채석장 입구에 선다. 쓰러진 뒤에도 이 길로 나온다(그때는 서버가 이미 판을 지웠다). */
  async out() {
    if (this.moving) return;
    this.moving = true;
    this.state = (await mineLeave()) ?? this.state;
    current = null;
    this.hudBox?.hide();
    this.hooks.travel('quarry', MINE_OUT);
  }

  /** 대장간 [광석]: 팔기와 만들기 */
  async openShop() {
    this.state = (await mineState()) ?? this.state;
    if (!this.state) {
      this.hooks.toast('열 수 없습니다', '잠시 후 다시 시도해 주세요');
      return;
    }
    const failed: Record<string, [string, string]> = {
      'not enough': ['광석이 모자랍니다', ''],
      'not enough gold': ['골드가 모자랍니다', ''],
    };
    openMineShop(this.hooks.root(), this.state, {
      price: (base) => this.hooks.price(base),
      gold: () => this.hooks.myGold(),
      sell: async (ore, amount) => {
        const sold = await sellOre(ore, amount);
        if ('ok' in sold) {
          this.hooks.toast(...(failed[sold.reason] ?? ['팔 수 없습니다', '잠시 후 다시 시도해 주세요']));
          return null;
        }
        sound.play('gold_get');
        this.hooks.gold(sold.gold);
        return (this.state = sold.state);
      },
      craft: async (id) => {
        const made = await mineCraft(id);
        if ('ok' in made) {
          this.hooks.toast(...(failed[made.reason] ?? ['만들 수 없습니다', '잠시 후 다시 시도해 주세요']));
          return null;
        }
        sound.play('forge_success');
        this.hooks.gold(made.gold);
        return (this.state = made.state);
      },
    });
  }

  /**
   * 이 층의 몬스터 마당(던전과 같은 MonsterField를 혼자 쓴다). 그림은 지금 넷이고 색만 덧칠한다.
   * 몬스터는 서버가 준 수만큼만 생기고 다시 생기지 않는다. 잡으면 경험치만 받는다(골드 없음).
   */
  monsters(myId: string, players: () => { id: string; x: number; y: number }[], barDepth: number) {
    const run = current;
    const alive = run?.mobs.filter((m) => !m.dead) ?? [];
    if (!run || !alive.length) return null;
    const kinds = new Map<string, MonsterKind & { left: number }>();
    for (const mob of alive) {
      const kind = kinds.get(mob.art);
      if (kind) {
        kind.count += 1;
        kind.left += 1;
      } else {
        kinds.set(mob.art, { id: mob.art, dungeon: 'meadow', name: mob.name, hp: mob.hp, damage: mob.damage, speed: mob.speed, attackMs: mob.attackMs, reach: mob.reach, sight: mob.sight, gold: 0, exp: 0, count: 1, tint: mob.tint, left: 1 });
      }
    }
    const next = (art: string) => run.mobs.find((m) => !m.dead && m.art === art);
    const field = new MonsterField(
      this.scene,
      [...kinds.values()],
      {
        myId,
        players,
        walkable: (x, y) => this.hooks.walkable(x, y),
        safe: () => false,
        spawnTiles: alive.map((m) => ({ x: m.x + MINE_AT.x, y: m.y + MINE_AT.y })),
        send: () => {},
        onKillSeen: () => {},
        onMyKill: (kind) => {
          const mob = next(kind.id);
          if (!mob) return;
          mob.dead = true;
          void mineMobKill(mob.n).then((got) => {
            if (got) this.hooks.exp(BigInt(got.level), Number(got.exp) || 0);
          });
        },
        onHitMe: (kind) => {
          const mob = next(kind.id);
          if (!mob || current !== run) return;
          void mineMobHit(mob.n).then((hit) => {
            if (!hit || current !== run) return;
            run.shield = hit.shield;
            // 쓰러지면 서버가 판을 지웠다. 장면이 일어날 때 out()으로 입구에 선다.
            this.hooks.hp(hit.hp);
          });
        },
        mayRespawn: (kind) => {
          const mine = kinds.get(kind.id);
          if (!mine || mine.left <= 0) return false;
          mine.left -= 1;
          return true;
        },
      },
      barDepth,
    );
    // 혼자 들어가는 곳이라 늘 내가 몬스터를 움직인다.
    field.setRoster(new Set([myId]));
    return field;
  }
}
