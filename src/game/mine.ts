import Phaser from 'phaser';
import { paintRock, type Art } from '../art/props';
import { hash2, Pixels, shade, type Color } from '../art/pixels';
import { assetUrl } from '../assetUrl';
import { TILE_H, TILE_W } from '../config';
import { depthOf, tileCenter, viewTurn, worldDir } from '../iso';
import { mineCraft, mineDescend, mineEnter, mineFire, mineHit, mineLeave, mineMobHit, mineMobKill, mineState, sellOre, type MineNode, type MineRun, type MineState } from '../net/mine';
import { sound } from '../sound/engine';
import { MineHud } from '../ui/mineHud';
import { openMineShop } from '../ui/mineShop';
import { josa } from '../ui/notice';
import type { MonsterKind } from './dungeon';
import { dressing, paintCracks, paintDeep, paintMineGround, toneOf, wallKind, type PropKind } from './mineLook';
import { MonsterField } from './monsters';
import { markPressed, type Press } from './pressMarks';
import { Terrain } from './map';

/**
 * 광산(2026-12-25 첫 판, 기획 life-plan 2장). 혼자 들어가는 맵 'mine' 하나를 층마다 다시 그린다.
 * 층 모양, 바위와 광맥, 몬스터, 광석 개수는 모두 서버(net/mine.ts)가 정하고 여기서는 받은 대로 그리고 치기를 보낸다.
 * 맵 자료(map.ts generateMap)는 fillMineMap으로 지금 층을 읽는다. 층은 46칸 맵의 (MINE_AT)부터 놓인다.
 * 그림: 시트 둘(public/sprites/mine/sheet.png, sheet2.png, 64칸 4×4)에서 자른다. 시트를 못 읽었으면 바위와 드나드는 칸만 임시 그림으로 선다.
 * 바닥, 꾸밈 자리, 벽 칸 나누기는 mineLook.ts다. Q/E로 화면을 돌리면 자리와 그림을 다시 고른다(relayout).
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
/** 새로고침했을 때 함께 받은 내 광석 */
let resumed: MineState | null = null;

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
  softBroken: [6, 7],
  crystal: [12, 8],
  frame: [13, 0],
  cart: [14, 8],
  post: [15, 6],
  wall0: [16, 10],
  wall1: [17, 10],
  wall2: [18, 10],
  wall3: [19, 10],
  stalag: [20, 8],
  stalagS: [21, 7],
  barrel: [22, 9],
  sacks: [23, 8],
  bed: [26, 14],
  table: [27, 9],
  lantern: [28, 0],
  mush: [29, 7],
  sign: [31, 7],
} as const satisfies Record<string, readonly [number, number]>;
type Frame = keyof typeof FRAMES;
let sheets: HTMLImageElement[] | null = null;
let sheetAsked: Promise<void> | null = null;

/** 시트를 한 번 읽는다. 못 읽어도 넘어간다(임시 그림으로 선다). */
function loadSheet() {
  const read = (name: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = assetUrl(`sprites/mine/${name}.png`);
    });
  return (sheetAsked ??= Promise.all([read('sheet'), read('sheet2')]).then(
    (list) => void (sheets = list),
    // 못 읽었으면 다음에 들어갈 때 다시 읽는다.
    () => void (sheetAsked = null),
  ));
}

function paintFrame(name: Frame): Art {
  const [cell, foot] = FRAMES[name];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL;
  const at = cell % 16;
  canvas.getContext('2d')!.drawImage(sheets![cell >> 4], (at % 4) * CELL, Math.floor(at / 4) * CELL, CELL, CELL, 0, 0, CELL, CELL);
  return { canvas, ax: CELL / 2, ay: CELL - foot };
}

/** 지금 층(없으면 null) */
export const mineRun = () => current;

/** 새로고침했을 때: 남은 판이 있으면 맵을 올리기 전에 받아 둔다(main.ts). */
export async function resumeMine() {
  const [state] = await Promise.all([mineState(), loadSheet()]);
  current = state?.run ?? null;
  resumed = state;
}

/** generateMap('mine'): 벽은 막힌 허공, 바닥은 땅, 남은 바위·광맥과 모닥불·승강기는 막힌 칸 */
export function fillMineMap(terrain: Uint8Array, solid: Uint8Array, size: number) {
  terrain.fill(Terrain.Void);
  const run = current;
  if (!run) return;
  const { rows } = run.layout;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const at = x + MINE_AT.x + (y + MINE_AT.y) * size;
      if (row[x] === '.') terrain[at] = Terrain.Ground;
      // 바위 벽은 총알도 막는다(허공이기만 하면 벽 너머로 쏠 수 있었다).
      else solid[at] = 1;
    }
  });
  const block = (p: readonly [number, number] | null) => {
    if (p) solid[p[0] + MINE_AT.x + (p[1] + MINE_AT.y) * size] = 1;
  };
  for (const node of run.nodes) if (node.hp > 0) block([node.x, node.y]);
  block(run.layout.fire);
  block(run.layout.lift);
  if (sheets) for (const prop of dressing(run).props) if (prop.solid) block([prop.x, prop.y]);
}

const ORE_COLOR: Record<string, Color> = { coal: 0x2a2a30, tin: 0xd8dde4, copper: 0xe08a4a, iron: 0x9aa4c8 };

/** 빛 한 덩이(흰색, 놓을 때 물들인다). 바닥에 퍼진 것처럼 납작하다 */
function paintGlow() {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 56;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(48, 28);
  ctx.scale(1, 0.58);
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 48);
  fade.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  fade.addColorStop(0.35, 'rgba(255, 255, 255, 0.42)');
  fade.addColorStop(0.7, 'rgba(255, 255, 255, 0.12)');
  fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(-48, -48, 96, 96);
  return canvas;
}

/** 어두운 층의 덮개: 가운데만 뚫린 어둠. 크게 늘리면 가장자리가 네모지게 끊겨서 2배로만 늘려 쓴다(DARK_SCALE) */
const DARK_SIZE = 1024;
const DARK_SCALE = 2;
function paintDark() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = DARK_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(5, 4, 6)';
  ctx.fillRect(0, 0, DARK_SIZE, DARK_SIZE);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.translate(DARK_SIZE / 2, DARK_SIZE / 2);
  ctx.scale(1, 0.62);
  // 가운데는 훤하고 바깥은 천천히 스며들게 어두워진다(양 끝의 기울기가 0이라 테두리가 보이지 않음).
  const hole = ctx.createRadialGradient(0, 0, 0, 0, 0, 84);
  for (let i = 0; i <= 16; i++) {
    const t = Math.max(0, i / 16 - 0.2) / 0.8;
    hole.addColorStop(i / 16, `rgba(0, 0, 0, ${(1 - t * t * (3 - 2 * t)).toFixed(3)})`);
  }
  ctx.fillStyle = hole;
  ctx.fillRect(-84, -84, 168, 168);
  return canvas;
}

/** 날아가는 광석 한 알 */
function paintLump(color: Color) {
  const p = new Pixels(7, 6);
  ['..###..', '.#oo##.', '#ooxxx#', '#oxxxx#', '.#xxx#.', '..###..'].forEach((row, y) => {
    for (let x = 0; x < 7; x++) {
      if (row[x] === '#') p.set(x, y, shade(color, 0.45));
      else if (row[x] === 'o') p.set(x, y, shade(color, 1.35));
      else if (row[x] === 'x') p.set(x, y, color);
    }
  });
  return p.toCanvas();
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

/** 광석이 나오는 층(서버의 mine_ores와 mine_bands, SQL 20270102100000_mine.sql). 모르는 광석은 있는 층에서만 캔다 */
const ORE_FLOORS: Record<string, readonly [number, number]> = { coal: [1, 14], tin: [1, 4], copper: [6, 14], iron: [11, 14] };
/** 수직갱을 막은 바위의 번호. 하나는 부숴야 내려간다(서버 mine_descend의 'blocked') */
const SEALS = 4;
/** 스스로 걸어갈 길이 거듭 막히면 그만둔다 */
const TASK_TRIES = 4;
/** 몬스터에게 맞은 뒤 이만큼(ms)은 캐기보다 공격하기가 먼저다 */
const HURT_MS = 4000;
/** 가까운 몬스터를 다시 보는 간격과, 물러난 뒤에도 공격하기를 남겨 두는 시간(ms) */
const LOOK_MS = 150;
const STAY_MS = 700;

/** 구하러 온 광석과 필요한 수 */
export interface OreWant {
  id: string;
  label: string;
  count: number;
}

/** 지금 할 일 하나: 위쪽 줄의 글, 큰 단추의 글, 화살표가 설 칸 */
export interface MineJob {
  text: string;
  button: string;
  spot?: { x: number; y: number };
  lift: number;
  busy: boolean;
  go(): void;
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
  /** 구워 둔 바닥 그림 하나를 버린다 */
  dropGround(key: string): void;
  /** 화면 방향을 잠깐 광산의 것으로 두고 부른다(들어가기 전에 바닥을 굽는다). 같은 프레임 안에 되돌린다 */
  inMineView(work: (size: number) => void): void;
  /** 화면을 돌릴 때마다 부를 일(그림의 자리와 깊이를 다시 놓는다). 맵을 떠나면 잊는다 */
  onTurn(place: () => void): void;
  art(key: string, paint: () => Art, x: number, y: number): Phaser.GameObjects.Image;
  /** art가 쓸 그림을 미리 만들어 올려 둔다 */
  warm(key: string, paint: () => Art): void;
  /** 돌린 화면에서 이 그림을 덮는 소품을 반투명하게 둔다(포탈·안내판과 같은 규칙, keepClear.ts) */
  guard(image: Phaser.GameObjects.Image): void;
  setSolid(x: number, y: number, on: boolean): void;
  walkable(x: number, y: number): boolean;
  /** 휴대폰: 누른 것까지 걸어간다 */
  walkTo(tile: { x: number; y: number }): void;
  /** 걷는 중인지(남은 길이 있으면 true) */
  walking(): boolean;
  /** 무기가 닿는 곳에 몬스터가 있는지 */
  foe(): boolean;
  /** 무기가 닿지 않아도 가까이 있는 산 몬스터. hurt면 방금 맞은 것이라 더 넓게 본다. 무기가 없으면 없다 */
  foeNear(hurt: boolean): { x: number; y: number } | undefined;
  /** 가장 가까운 몬스터를 든 무기로 친다(쉬는 시간이면 기다린다). 무기를 들지 않았으면 든다 */
  fight(): void;
  /** 다 싸웠다: 들고 있던 것을 다시 든다 */
  calm(): void;
  /** 할 일이 바뀌었다: 위쪽 줄과 화살표를 다시 묻는다 */
  changed(): void;
  toast(title: string, detail?: string): void;
  /** 서버가 알려 준 내 체력 */
  hp(hp: number): void;
  /** 지금 체력과 가장 많을 때의 체력 */
  health(): { hp: number; max: number };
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
  /** 내 그림 자리(불빛이 따라감) */
  mySpot(): { x: number; y: number } | null;
  /** 화면(CSS 픽셀)의 자리를 월드 자리로 */
  toWorld(x: number, y: number): { x: number; y: number };
}

export class Mine {
  private hudBox: MineHud | null = null;
  private readonly images = new Map<number, Phaser.GameObjects.Image>();
  /** 지금 치고 있는 것 */
  private target: MineNode | null = null;
  private busy = false;
  private moving = false;
  /** 휴대폰: 눌러서 걸어가는 중인 것. 서면 F와 같은 일을 할 수 있는 칸들 */
  private goal: { x: number; y: number }[] | null = null;
  state: MineState | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly hooks: MineHooks,
  ) {}

  /** 줄과 창은 처음 쓸 때 만든다(장면을 만들 때는 아직 #hud가 없다). */
  private get hud() {
    return (this.hudBox ??= new MineHud(this.hooks.root(), {
      leave: (then) => void this.out(then),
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

  // ───────── 구하러 온 광석 ─────────
  /** 스스로 하는 일: 그 광맥을 부서질 때까지 캐거나(vein), 내려가는 곳까지 걷거나(walk), 아래층으로 내려가거나, 다가온 몬스터를 잡는다(fight) */
  private task: { vein?: MineNode; fight?: boolean; walk?: boolean; tries: number; from: string } | null = null;
  /** 입구에서 층을 고를 때 알맞은 층을 골라 두려고 적어 둔다 */
  wanted: string | null = null;
  /** 내려갈 수 있는 때와, 그것을 잰 판 */
  private readyAt = 0;
  private timed: MineRun | null = null;
  /** 이 층에서 부순 수(길을 다시 찾을 때) */
  private broken = 0;
  private reached: { key: string; cost: Float32Array; from: Int16Array } | null = null;

  /** 가진 것과 가방에 든 것을 더한 수. 아직 받지 않았으면 undefined */
  oreCount(id: string) {
    if (!this.state) return undefined;
    return (this.state.ores.find((ore) => ore.id === id)?.count ?? 0) + (current?.bag[id] ?? 0);
  }

  /** 이 층에서 그 광석을 구하려면 지금 할 일. 층을 넘는 중이면 없다 */
  job({ id, label, count }: OreWant): MineJob | undefined {
    const run = current;
    if (!this.inside || !run || this.moving) return undefined;
    const { floor, layout } = run;
    const have = this.oreCount(id) ?? run.bag[id] ?? 0;
    const busy = !!this.task;
    const at = (x: number, y: number) => ({ x: x + MINE_AT.x, y: y + MINE_AT.y });
    const out = (text: string): MineJob => ({ text, button: '나가기', lift: 0, busy: false, go: () => void this.out() });
    if (this.task?.fight || (busy ? this.hooks.foe() : this.danger)) return { text: '몬스터가 다가옵니다 · 공격하기', button: '공격하기', lift: 0, busy, go: () => this.begin(undefined, true) };
    if (have >= count) return out(`${label} ${have}/${count} · 다 캤습니다`);
    const vein = this.task?.vein ?? this.nearestVein(id);
    if (vein) {
      const go = () => this.begin(vein);
      return { text: `${label} ${have}/${count} · 광맥 캐기`, button: '캐기', spot: at(vein.x, vein.y), lift: 38, busy, go };
    }
    const { hp, max } = this.hooks.health();
    if (layout.fire && !run.fireUsed && hp < max * 0.8) {
      const [x, y] = layout.fire;
      return { text: `체력 ${hp}/${max} · 모닥불 쓰기`, button: '모닥불 쓰기', spot: at(x, y), lift: 30, busy: !!this.goal, go: () => void this.tap(at(x, y), NaN, NaN) };
    }
    const [first, last] = ORE_FLOORS[id] ?? [1, run.top];
    if (!layout.shaft || floor >= last) return out(`${josa(label, '은', '는')} ${first}~${last}층 · 나갔다가 다시 들어가기`);
    const on = this.onTile(layout.shaft);
    const wait = busy && on ? Math.ceil((this.readyAt - performance.now()) / 1000) : 0;
    const what = floor < first ? `${josa(label, '은', '는')} ${first}층부터 · 지금 ${floor}층` : `${label} ${have}/${count} · 아래층으로 내려가기`;
    const text = wait > 0 ? `${wait}초 뒤 아래층으로 내려갑니다` : what;
    // 걸어가는 동안에도 화살표와 단추를 남긴다. 다시 눌러도 같은 일이다
    return { text, button: on ? '내려가기' : '내려가는 곳으로 가기', spot: at(...layout.shaft), lift: 14, busy: false, go: () => this.begin(undefined, false, !on) };
  }

  private hurtAt = -HURT_MS;
  private lookedAt = 0;
  private dangerAt = -STAY_MS;
  /** 몬스터가 가까이 있거나 방금 맞았다 */
  private get danger() {
    const now = performance.now();
    if (now - this.lookedAt >= LOOK_MS) {
      this.lookedAt = now;
      if (this.hooks.foeNear(now - this.hurtAt < HURT_MS)) this.dangerAt = now;
    }
    return now - this.dangerAt < STAY_MS;
  }

  private begin(vein?: MineNode, fight = false, walk = false) {
    this.goal = null;
    this.task = { vein, fight, walk, tries: 0, from: '' };
    this.hooks.changed();
  }

  /** 플레이어가 스스로 움직였다 */
  rest() {
    if (!this.task) return;
    this.task = null;
    this.target = null;
    this.hooks.calm();
    this.hooks.changed();
  }

  /** 여기서 층의 모든 칸까지 드는 품: 한 칸에 1, 바위는 치는 횟수만큼 더 든다. 서 있는 칸이나 바위가 바뀔 때만 다시 찾는다 */
  private reach(run: MineRun) {
    const { w, h } = run.layout;
    const { x, y } = this.hooks.me().tile;
    const start = x - MINE_AT.x + (y - MINE_AT.y) * w;
    const key = `${this.runSeq}:${start}:${this.broken}`;
    if (this.reached?.key === key) return this.reached;
    const cost = new Float32Array(w * h).fill(Infinity);
    const from = new Int16Array(w * h).fill(-1);
    const rock = new Map(run.nodes.filter((n) => n.hp > 0).map((n) => [n.x + n.y * w, 3 + 2 * Math.ceil(n.hp / run.pick.power)]));
    const open = [start];
    cost[start] = 0;
    while (open.length) {
      let best = 0;
      for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[best]]) best = i;
      const [cell] = open.splice(best, 1);
      const cx = cell % w;
      const cy = (cell - cx) / w;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const next = nx + ny * w;
        const hard = rock.get(next);
        if (hard === undefined && !this.hooks.walkable(nx + MINE_AT.x, ny + MINE_AT.y)) continue;
        const sum = cost[cell] + 1 + (hard ?? 0);
        if (sum >= cost[next]) continue;
        if (cost[next] === Infinity) open.push(next);
        cost[next] = sum;
        from[next] = cell;
      }
    }
    return (this.reached = { key, cost, from });
  }

  private nearest(nodes: MineNode[]) {
    const run = current!;
    if (!nodes.length) return undefined;
    const { cost } = this.reach(run);
    const far = (n: MineNode) => cost[n.x + n.y * run.layout.w];
    const best = nodes.reduce((a, b) => (far(b) < far(a) ? b : a));
    return far(best) < Infinity ? best : undefined;
  }

  private nearestVein(ore: string) {
    return this.nearest(current!.nodes.filter((n) => n.hp > 0 && n.k === 'vein' && n.ore === ore));
  }

  /** 스스로 하는 일의 다음 한 토막: 길을 막은 바위부터 캐고, 닿으면 광맥을 캐거나 내려간다 */
  private advance() {
    const { task } = this;
    const run = current;
    if (!task || !run || this.moving) return;
    // 다가온 몬스터부터 잡고 하던 일을 잇는다
    if (this.hooks.foe()) {
      this.target = null;
      return this.hooks.fight();
    }
    if (task.fight) {
      const near = this.hooks.foeNear(performance.now() - this.hurtAt < HURT_MS);
      if (!near) return this.rest();
      if (!this.hooks.walking()) this.approach(task, { x: Math.floor(near.x), y: Math.floor(near.y) });
      return;
    }
    if (this.target || this.busy || this.hooks.walking()) return;
    const { shaft, rest, w } = run.layout;
    if (task.vein && task.vein.hp <= 0) return this.rest();
    const seals = run.nodes.filter((n) => n.n <= SEALS);
    const sealed = !task.vein && !rest && seals.length > 0 && seals.every((n) => n.hp > 0);
    const goal = task.vein ?? (sealed ? this.nearest(seals) : undefined) ?? (shaft ? { x: shaft[0], y: shaft[1] } : undefined);
    if (!goal) return this.rest();
    if (!task.vein && !sealed && this.onTile(shaft)) {
      if (task.walk) return this.rest();
      if (performance.now() >= this.readyAt) void this.descend(true);
      return;
    }
    const { cost, from } = this.reach(run);
    let cell = goal.x + goal.y * w;
    if (cost[cell] === Infinity) return this.rest();
    // 거꾸로 짚어 오면서 내게서 첫째로 만나는 바위와 그 앞 칸을 고른다
    let rock: MineNode | undefined;
    let stand = cell;
    for (; from[cell] >= 0; cell = from[cell]) {
      const node = run.nodes.find((n) => n.hp > 0 && n.x + n.y * w === cell);
      if (node) [rock, stand] = [node, from[cell]];
    }
    const me = this.hooks.me().tile;
    if (rock && Math.max(Math.abs(rock.x + MINE_AT.x - me.x), Math.abs(rock.y + MINE_AT.y - me.y)) <= 1) return this.start(rock);
    this.approach(task, { x: (stand % w) + MINE_AT.x, y: Math.floor(stand / w) + MINE_AT.y });
  }

  /** 그리로 걷는다. 같은 자리에서 거듭 막히면 그만둔다 */
  private approach(task: NonNullable<Mine['task']>, to: { x: number; y: number }) {
    const { x, y } = this.hooks.me().tile;
    const here = `${x},${y}`;
    task.tries = task.from === here ? task.tries + 1 : 0;
    task.from = here;
    if (task.tries >= TASK_TRIES) return this.rest();
    this.hooks.walkTo(to);
  }

  /** 맵을 올렸다(GameScene.showMap). 광산이면 지금 층의 그림을 세우고, 채석장이면 굴 입구를 세운다. */
  enter(id: string) {
    this.images.clear();
    this.target = null;
    this.goal = null;
    this.task = null;
    this.hooks.calm();
    this.moving = false;
    this.state ??= resumed;
    if (id === 'quarry') {
      for (const door of MINE_DOOR) {
        const mark = this.hooks.art('mine-door', () => paintMark(0x0c0a08, 0x5e452f), door.x, door.y);
        this.pin(mark, door.x, door.y, () => mark.setDepth(0.5));
      }
      // 굴 입구 그림: 뒤 벽(y0 변)이 보이는 방향(회전 0과 3)에서만 선다. 그 밖의 방향에서는 바닥 자국이 문을 알린다.
      void loadSheet().then(() => {
        if (!sheets || this.hooks.mapId() !== 'quarry') return;
        const arch = this.hooks.art('mine-s-doorX', () => paintFrame('doorX'), MINE_DOOR[1].x, MINE_DOOR[1].y);
        this.pin(arch, MINE_DOOR[1].x, MINE_DOOR[1].y, () => {
          const turn = viewTurn();
          // 뒤 바위 벽 조각과 깊이가 같아지는 방향이 있어 조금 앞에 둔다(같으면 벽이 입구를 덮는 것으로 보고 벽까지 반투명해짐).
          arch.setVisible(turn === 0 || turn === 3).setFlipX(turn === 3).setDepth(arch.depth + 0.01);
        });
        // 회전 3에서 기중기가 굴 입구를 반쯤 덮는다. 채석장 칸은 그대로 두고 덮는 소품만 반투명하게 한다.
        this.hooks.guard(arch);
        // 처음 들어갈 때 한 프레임에 몰리지 않게 채석장에 서 있는 동안 그림을 하나씩 올려 둔다.
        const names = Object.keys(FRAMES) as Frame[];
        this.scene.time.addEvent({
          delay: 50,
          repeat: names.length - 1,
          callback: () => {
            const name = names.pop();
            if (name) this.hooks.warm(`mine-s-${name}`, () => paintFrame(name));
          },
        });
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
    if (this.timed !== run) {
      this.timed = run;
      this.readyAt = performance.now() + run.wait;
      this.reached = null;
    }
    this.walls(run);
    const rock = toneOf(layout.tone).rock;
    for (const node of run.nodes) {
      if (node.hp <= 0) continue;
      let image: Phaser.GameObjects.Image;
      if (sheets) {
        const name: Frame = node.k === 'vein' ? (node.ore && node.ore in FRAMES ? (node.ore as Frame) : 'tin') : node.k;
        image = this.stand(name, node.x, node.y);
        if (node.k !== 'hard' && node.n & 1) image.setFlipX(true);
      } else {
        const seed = node.n % 3;
        image = this.hooks.art(`mine-${node.k}-${node.ore ?? ''}-${seed}`, () => paintNode(node.k, node.ore, seed), node.x + MINE_AT.x, node.y + MINE_AT.y);
        this.pin(image, node.x + MINE_AT.x, node.y + MINE_AT.y);
        if (node.k === 'hard') image.setTint(0x8a8a96);
      }
      if (node.k === 'soft') image.setTint(rock);
      this.images.set(node.n, image);
      this.crack(node);
    }
    const mark = (p: readonly [number, number] | null, name: Frame, fill: Color, rim: Color, tall = 0) => {
      if (!p) return null;
      if (sheets) return this.stand(name, p[0], p[1]);
      const image = this.hooks.art(`mine-${name}`, () => paintMark(fill, rim, tall), p[0] + MINE_AT.x, p[1] + MINE_AT.y);
      this.pin(image, p[0] + MINE_AT.x, p[1] + MINE_AT.y);
      return image;
    };
    const shaft = mark(layout.shaft, 'shaft', 0x050505, 0x3a2c20);
    if (shaft && layout.shaft) {
      this.pin(shaft, layout.shaft[0] + MINE_AT.x, layout.shaft[1] + MINE_AT.y, () => shaft.setDepth(0.5));
      this.light(layout.shaft[0], layout.shaft[1], 2, 0.7);
    }
    if (mark(layout.fire, 'fire', 0xffb040, 0xd0401a, 10)) this.light(layout.fire![0], layout.fire![1], 4, 2.6);
    if (mark(layout.lift, 'lift', 0x6a5a48, 0x2c241c, 26)) this.light(layout.lift![0], layout.lift![1], 16, 0.9);
    if (sheets) this.dress(run);
    this.lamps(run);
    this.hooks.onTurn(() => this.lamps(run));
    this.carry(layout.variant === 'dark');
    this.hud.show(run);
  }

  /** 그림을 맵 칸에 붙인다: 지금 놓고, 화면을 돌릴 때마다 다시 놓는다. also는 자리를 잡은 뒤에 부른다 */
  private pin(image: Phaser.GameObjects.Image, x: number, y: number, also?: () => void) {
    const place = () => {
      if (!image.active) return;
      const c = tileCenter(x, y);
      image.setPosition(c.x, c.y).setDepth(depthOf(x, y));
      also?.();
    };
    place();
    this.hooks.onTurn(place);
  }

  /** 시트 그림을 층 안의 칸 (x, y)에 세운다 */
  private stand(name: Frame, x: number, y: number, also?: (image: Phaser.GameObjects.Image) => void) {
    const image = this.hooks.art(`mine-s-${name}`, () => paintFrame(name), x + MINE_AT.x, y + MINE_AT.y);
    this.pin(image, x + MINE_AT.x, y + MINE_AT.y, also && (() => also(image)));
    return image;
  }

  /** 벽: 바닥과 맞닿은 칸은 바위 덩이, 속이 찬 칸은 어두운 바위. 화면 앞쪽을 막는 벽은 낮게 눌러 그 뒤가 보이게 한다 */
  private walls(run: MineRun) {
    const { layout } = run;
    const tone = toneOf(layout.tone);
    const open = (x: number, y: number) => layout.rows[y]?.[x] === '.';
    const keep = [layout.shaft, layout.lift, layout.fire];
    for (let y = 0; y < layout.h; y++) {
      for (let x = 0; x < layout.w; x++) {
        const kind = wallKind(run, x, y);
        if (!kind) continue;
        if (!sheets) {
          this.pin(this.hooks.art(`mine-deep-${layout.tone}`, () => paintDeep(layout.tone), x + MINE_AT.x, y + MINE_AT.y), x + MINE_AT.x, y + MINE_AT.y);
          continue;
        }
        const roll = hash2(x * 5 + run.floor * 3, y * 7 + run.floor);
        // 바깥 테두리는 속이 찬 칸이라도 벽과 비슷한 밝기로 이어지게 한다.
        const edge = x === 0 || y === 0 || x === layout.w - 1 || y === layout.h - 1;
        const light = (kind === 2 ? 0.9 : edge ? 0.66 : 0.3) + hash2(x + run.floor, y * 3) * (kind === 2 ? 0.16 : 0.08);
        this.stand(`wall${Math.floor(roll * 4)}` as Frame, x, y, (image) => {
          const ahead = [worldDir(1, 0), worldDir(0, 1), worldDir(1, 1)].some((d) => open(x + d.dx, y + d.dy));
          const behind = [worldDir(-1, 0), worldDir(0, -1), worldDir(-1, -1)].some((d) => open(x + d.dx, y + d.dy));
          // 수직갱·승강기·모닥불 바로 앞을 막는 벽은 더 낮춘다(네 방향 어디서도 보이게).
          const guard = [worldDir(-1, 0), worldDir(0, -1), worldDir(-1, -1)].some((d) => keep.some((p) => p && p[0] === x + d.dx && p[1] === y + d.dy));
          image.setScale(1, kind === 1 ? (edge ? 0.7 : 0.95) : guard ? 0.42 : ahead ? (behind ? 0.74 : 1.12) : 0.62);
        })
          .setFlipX((roll * 40) % 1 < 0.5)
          .setTint(shade(tone.wall, light));
      }
    }
  }

  /** 꾸밈(mineLook.ts dressing): 종유석, 통, 자루, 광차, 버섯, 받침틀 */
  private dress(run: MineRun) {
    const tone = toneOf(run.layout.tone);
    const { props, frames } = dressing(run);
    const glow: Partial<Record<PropKind, readonly [number, number]>> = { mush: [4, 0.6], post: [22, 1.2], sign: [18, 0.9], crystal: [8, 0.7] };
    for (const prop of props) {
      const image = this.stand(prop.kind, prop.x, prop.y, (it) => {
        // 광차는 레일 방향을 따르므로 화면을 옆으로 돌리면 뒤집는다.
        it.setFlipX(prop.kind === 'cart' ? prop.flip === (viewTurn() % 2 === 1) : prop.flip);
        if (prop.kind === 'mush' || prop.kind === 'bed') it.setDepth(prop.kind === 'mush' ? it.depth - 4 : it.depth);
      });
      if (prop.kind === 'stalag' || prop.kind === 'stalagS') image.setTint(tone.wall);
      const lit = glow[prop.kind];
      // 어두운 층에는 등을 켜지 않는다(버섯과 수정의 옅은 빛만).
      if (lit && !(run.layout.variant === 'dark' && prop.kind === 'post')) this.light(prop.x, prop.y, lit[0], lit[1], prop.kind === 'crystal' ? 0x9cc8ff : prop.kind === 'mush' ? 0xffe6a0 : tone.lamp);
    }
    for (const frame of frames) {
      // 두 기둥이 앞뒤로 떨어져 있어 반씩 나눠 세운다(사람이 그 사이로 지나감).
      for (const half of [0, 1]) {
        const cx = frame.x + MINE_AT.x - 0.5;
        const cy = frame.y + MINE_AT.y - 0.5;
        const image = this.hooks.art('mine-s-frame', () => paintFrame('frame'), cx, cy);
        this.pin(image, cx, cy, () => {
          const flip = frame.alongY === (viewTurn() % 2 === 1);
          // 왼쪽 기둥은 화면 앞(아래), 오른쪽 기둥은 뒤다. 뒤집으면 반대다.
          image.setFlipX(flip).setCrop(half ? CELL / 2 : 0, 0, CELL / 2, CELL);
          image.setPosition(image.x, image.y + 4).setDepth(image.depth + (half ? -10 : 10) - 0.5);
        });
      }
    }
  }

  /** 벽 등불: 화면에서 뒤쪽 벽을 등진 바닥 칸 몇 곳의 벽에 건다. 화면을 돌리면 보이는 벽이 달라져 다시 건다 */
  private lamps(run: MineRun) {
    for (const lamp of this.hung) lamp.destroy();
    this.hung = [];
    this.lights = this.lights.filter((light) => {
      if (light.fixed) light.place();
      else light.image.destroy();
      return light.fixed;
    });
    const { layout } = run;
    if (sheets && layout.variant !== 'dark') {
      const wall = (x: number, y: number) => layout.rows[y]?.[x] !== '.';
      const back = [worldDir(0, -1), worldDir(-1, 0)];
      const hung: { x: number; y: number }[] = [];
      for (let y = 0; y < layout.h; y++) {
        for (let x = 0; x < layout.w; x++) {
          if (wall(x, y) || hash2(x * 11 + run.floor, y * 7) > 0.4 || hung.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 5)) continue;
          const side = back.findIndex((d) => wall(x + d.dx, y + d.dy));
          if (side < 0) continue;
          hung.push({ x, y });
          const c = tileCenter(x + MINE_AT.x, y + MINE_AT.y);
          const lamp = this.hooks.art('mine-s-lantern', () => paintFrame('lantern'), x + MINE_AT.x, y + MINE_AT.y);
          // 오른쪽 뒤 벽(side 0)이면 그대로, 왼쪽 뒤 벽이면 뒤집는다.
          lamp.setPosition(c.x + (side ? -9 : 9), c.y - 12).setFlipX(side === 1).setDepth(depthOf(x + MINE_AT.x, y + MINE_AT.y) - 4);
          this.hung.push(lamp);
          this.glow(lamp.x + (side ? 3 : -3), lamp.y - 4, 0.95, toneOf(layout.tone).lamp);
        }
      }
    }
    const images = this.lights.map((l) => l.image);
    this.scene.tweens.killTweensOf(images);
    if (images.length) this.scene.tweens.add({ targets: images, alpha: 0.46, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  private hung: Phaser.GameObjects.Image[] = [];

  /** 칸 (x, y)의 빛(lift만큼 위). 화면을 돌려도 칸을 따라간다 */
  private light(x: number, y: number, lift: number, scale: number, color = 0xffd9a0) {
    const at = () => {
      const c = tileCenter(x + MINE_AT.x, y + MINE_AT.y);
      return { x: c.x, y: c.y - lift };
    };
    const image = this.glow(at().x, at().y, scale, color);
    const light = this.lights[this.lights.length - 1];
    light.fixed = true;
    light.place = () => image.setPosition(at().x, at().y);
  }

  /** 등불 빛 하나(더하기 섞기 그림, 모두 한 트윈으로 일렁인다). 어둠 덮개 위에 그린다. */
  private glow(x: number, y: number, scale: number, color: number) {
    if (!this.scene.textures.exists('mine-glow')) this.scene.textures.addCanvas('mine-glow', paintGlow());
    const image = this.scene.add.image(x, y, 'mine-glow').setBlendMode(Phaser.BlendModes.ADD).setTint(color).setScale(scale).setAlpha(0.32).setDepth(this.hooks.lightDepth);
    this.lights.push({ image, fixed: false, place: () => undefined });
    return image;
  }
  private lights: { image: Phaser.GameObjects.Image; fixed: boolean; place: () => void }[] = [];

  /** 화면을 돌리는 동안 함께 옮길 빛(GameScene.collectTurn) */
  turnLights() {
    return this.inside ? this.lights.map((l) => l.image) : [];
  }

  /** 내가 든 불빛: 보통 층은 내 둘레를 옅게 밝히고, 어두운 층은 내 둘레만 남기고 어둡게 덮는다. 그림 한 장이 나를 따라갈 뿐 다시 그리지 않는다 */
  private carry(dark: boolean) {
    const key = dark ? 'mine-dark' : 'mine-glow';
    if (dark && !this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintDark())?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    if (!this.scene.textures.exists('mine-glow')) this.scene.textures.addCanvas('mine-glow', paintGlow());
    this.carried = this.scene.add.image(0, 0, key).setDepth(this.hooks.lightDepth + (dark ? 0.2 : 0));
    if (dark) this.carried.setScale(DARK_SCALE).setAlpha(0.94);
    else this.carried.setBlendMode(Phaser.BlendModes.ADD).setTint(0xffdcb0).setScale(2.6).setAlpha(0.2);
    this.follow();
  }
  private carried: Phaser.GameObjects.Image | null = null;
  private follow() {
    const at = this.hooks.mySpot();
    if (at && this.carried && (this.carried.x !== at.x || this.carried.y !== at.y - 6)) this.carried.setPosition(at.x, at.y - 6);
  }

  /** 구워 둔 바닥 그림(이름 → 그 층) */
  private readonly grounds = new Map<string, MineRun>();
  /** 판마다 다른 번호(바닥 그림 이름에 쓴다) */
  private runSeq = 0;

  /** 지금 층 바닥 그림의 이름(없으면 굽는다). 화면 방향마다 따로 굽고 층을 떠날 때 버린다. canvas는 미리 칠해 둔 것 */
  ground(size: number, canvas?: HTMLCanvasElement) {
    const run = current;
    const key = run ? `ground-mine-${this.runSeq}-${viewTurn()}` : 'ground-mine-none';
    if (!this.scene.textures.exists(key)) {
      if (run) {
        this.scene.textures.addCanvas(key, canvas ?? paintMineGround(run, MINE_AT, size));
        this.grounds.set(key, run);
      } else {
        const blank = document.createElement('canvas');
        blank.width = blank.height = 2;
        this.scene.textures.addCanvas(key, blank);
      }
    }
    return key;
  }

  /** 맵을 떠난다(GameScene.clearMap). 그림은 장면이 지운다(빛은 여기서 지운다). */
  leave() {
    this.beam?.destroy();
    this.beam = null;
    this.scene.tweens.killTweensOf(this.lights.map((l) => l.image));
    for (const light of this.lights) light.image.destroy();
    this.lights = [];
    this.hung = [];
    this.carried?.destroy();
    this.carried = null;
    this.images.clear();
    this.target = null;
    // 이미 다음 층 바닥을 구워 두었을 수 있으니 지금 판의 것이 아닌 것만 버린다.
    for (const [key, run] of this.grounds) {
      if (run === current) continue;
      this.hooks.dropGround(key);
      this.grounds.delete(key);
    }
  }

  /** 금이 간 정도: 남은 체력이 줄수록 금이 많은 그림으로 바꾼다. 무른 바위는 부서진 더미로 */
  private crack(node: MineNode) {
    const image = this.images.get(node.n);
    if (!image || node.hp >= node.max) return;
    if (!sheets) {
      image.setAlpha(0.55 + 0.45 * (node.hp / node.max));
      return;
    }
    if (node.k === 'soft') {
      const key = 'mine-s-softBroken';
      // 채석장에서 미리 올리는 길(warm)과 같은 길로 올린다(따로 올리면 같은 이름을 두 번 올리려다 콘솔 오류가 난다).
      this.hooks.warm(key, () => paintFrame('softBroken'));
      image.setTexture(key);
      return;
    }
    const level = node.hp / node.max > 0.5 ? 1 : 2;
    const name = (node.k === 'vein' ? (node.ore && node.ore in FRAMES ? node.ore : 'tin') : 'hard') as Frame;
    const key = `mine-s-${name}-c${level}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintCracks(paintFrame(name).canvas, level));
    image.setTexture(key);
  }

  /** 내 둘레 여덟 칸에서 칠 것을 고른다. want가 있으면 그 칸의 것만 */
  private near(want?: { x: number; y: number }) {
    const run = current;
    // 층을 넘는 동안에는 새 층의 자료와 옛 화면이 겹치므로 치지 않는다.
    if (!run || this.moving) return null;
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

  /** 바위 옆에 서 있어 캘 수 있다 */
  get beside() {
    return this.inside && !this.task && !this.target && !!this.near();
  }

  /** 지금 F를 누르면 하는 일의 이름(GameScene.nextUse). key()와 같은 차례로 본다. 광산 안에서 할 일이 없으면 '', 광산 일이 아니면 undefined */
  hint(): string | undefined {
    if (this.hooks.mapId() === 'quarry') {
      const me = this.hooks.me().tile;
      return MINE_DOOR.some((d) => d.x === me.x && d.y === me.y) ? '광산 들어가기' : undefined;
    }
    if (!this.inside || !current) return undefined;
    if (this.task) return '';
    if (this.onTile(current.layout.shaft)) return '아래층으로 내려가기';
    if (this.onTile(current.layout.fire, 1)) return '모닥불 쓰기';
    if (this.onTile(current.layout.lift, 1)) return '승강기로 나가기';
    if (this.danger) return '공격하기';
    return this.beside ? '캐기' : '';
  }

  /** 느낌표를 붙일 곳(pressMarks.ts): 채석장의 굴 입구 */
  presses(): Press[] {
    if (this.hooks.mapId() !== 'quarry') return [];
    const [a, b] = MINE_DOOR;
    return [{ id: 'quarry:mine', x: (a.x + b.x) / 2, y: a.y, lift: 54, press: () => void this.tap(a, NaN, NaN) }];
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
      // 내려가는 중이거나 스스로 기다리는 중이면 다시 묻지 않는다
      if (this.moving || this.task) return true;
      if (performance.now() < this.readyAt) this.hooks.toast(...FAILS['too fast']);
      else void this.descend();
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
    if (this.danger) this.begin(undefined, true);
    else this.dig();
    // 광산 안에서는 F가 다른 맵의 일(서서 캐기)로 넘어가지 않는다.
    return true;
  }

  /** 옆의 바위나 광맥을 부서질 때까지 캔다 */
  dig() {
    const node = this.near();
    if (node) this.start(node);
  }

  /**
   * 휴대폰: 누른 칸이나 그림(wx, wy). 맞닿은 바위나 광맥이면 캐고, 굴 입구·수직갱·모닥불·승강기면 F와 같은 일을 한다.
   * 멀면 그 앞까지 걸어가서 한다. 받았으면 true
   */
  tap(goal: { x: number; y: number }, wx: number, wy: number) {
    this.goal = null;
    if (this.inside && current) {
      const node = this.near(goal);
      if (node) {
        this.start(node);
        return true;
      }
    }
    const stands = this.standsFor(goal, wx, wy);
    if (!stands?.length) return false;
    const me = this.hooks.me().tile;
    if (stands.some((t) => t.x === me.x && t.y === me.y)) return this.key();
    const far = (t: { x: number; y: number }) => Math.max(Math.abs(t.x - me.x), Math.abs(t.y - me.y));
    this.goal = stands;
    this.hooks.walkTo(stands.reduce((a, b) => (far(b) < far(a) ? b : a)));
    return true;
  }

  /** 걷다가 멈춘 칸: 눌러서 걸어온 것 앞이면 쓴다. */
  arrived(tile: { x: number; y: number }) {
    const goal = this.goal;
    this.goal = null;
    if (goal?.some((t) => t.x === tile.x && t.y === tile.y)) this.key();
  }

  private isShaft(cell: { x: number; y: number }) {
    const shaft = current?.layout.shaft;
    return !!shaft && cell.x === shaft[0] + MINE_AT.x && cell.y === shaft[1] + MINE_AT.y;
  }

  /** 누른 것이 굴 입구·수직갱·모닥불·승강기면 그것을 쓸 때 서는 칸들(key와 같은 범위) */
  private standsFor(cell: { x: number; y: number }, wx: number, wy: number) {
    // 그림은 칸 위로 솟아 있으므로 누른 점이 그림 위인지도 본다.
    const on = (x: number, y: number, half: number, tall: number) => {
      if (cell.x === x && cell.y === y) return true;
      const at = tileCenter(x, y);
      return Math.abs(wx - at.x) <= half && wy <= at.y + 8 && wy >= at.y - tall;
    };
    if (this.hooks.mapId() === 'quarry') {
      const [a, b] = MINE_DOOR;
      const arch = viewTurn() === 0 || viewTurn() === 3;
      return on(a.x, a.y, 0, 0) || on(b.x, b.y, arch ? 26 : 0, arch ? 48 : 0) ? [...MINE_DOOR] : null;
    }
    if (!this.inside || !current) return null;
    const { shaft, fire, lift } = current.layout;
    if (shaft && on(shaft[0] + MINE_AT.x, shaft[1] + MINE_AT.y, 0, 0)) return [{ x: shaft[0] + MINE_AT.x, y: shaft[1] + MINE_AT.y }];
    for (const [thing, tall] of [[fire, 24], [lift, 48]] as const) {
      if (!thing) continue;
      const x = thing[0] + MINE_AT.x;
      const y = thing[1] + MINE_AT.y;
      if (!on(x, y, 18, tall)) continue;
      const stands: { x: number; y: number }[] = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.hooks.walkable(x + dx, y + dy)) stands.push({ x: x + dx, y: y + dy });
      return stands;
    }
    return null;
  }

  /**
   * 휴대폰: 손가락이 닿는 순간. 맞닿은 바위나 광맥(그림이 칸 위로 솟아 있어 누른 점과 그 조금 아래를 함께 봄)이면 캐기 시작하고 true.
   * 맞닿지 않은 것은 false라 전처럼 그쪽으로 걷는다.
   */
  press(wx: number, wy: number, ground: (wx: number, wy: number) => { gx: number; gy: number }) {
    if (!this.inside || !current) return false;
    for (const lift of [0, 8, 16]) {
      const g = ground(wx, wy + lift);
      const cell = { x: Math.floor(g.gx), y: Math.floor(g.gy) };
      // 수직갱 칸을 눌렀으면 그 아래쪽 바위로 넘기지 않는다(tap이 내려가기로 받음).
      if (!lift && this.isShaft(cell)) return false;
      const node = this.near(cell);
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
  }

  /** 한 번 누르면 부서질 때까지 HIT_MS마다 한 번 친다(2026-12-31, 꾹 눌러야 하는 줄 모르던 것). 걸으면 멈춘다. */
  update() {
    this.follow();
    this.advance();
    const node = this.target;
    this.sweep(node);
    if (!node) return;
    if (this.busy || performance.now() - this.hitAt < HIT_MS) return;
    const me = this.hooks.me().tile;
    if (node.hp <= 0 || this.hooks.walking() || Math.max(Math.abs(node.x + MINE_AT.x - me.x), Math.abs(node.y + MINE_AT.y - me.y)) > 1) {
      this.target = null;
      return;
    }
    this.hitAt = performance.now();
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
    this.broken++;
    this.hooks.changed();
    this.hooks.shake();
    if (Object.keys(result.hit.got).length) sound.play('resource_get');
    this.hooks.setSolid(node.x + MINE_AT.x, node.y + MINE_AT.y, false);
    this.images.get(node.n)?.destroy();
    this.images.delete(node.n);
    this.target = null;
    const c = tileCenter(node.x + MINE_AT.x, node.y + MINE_AT.y);
    const names = new Map((this.state?.ores ?? []).map((o) => [o.id, o.name]));
    const got = Object.entries(result.hit.got);
    got.forEach(([ore, count], i) => this.hooks.float(`${names.get(ore) ?? ore} +${count}`, c.x, c.y - i * 10));
    if (got.length) this.fly(got, c, () => current === run && this.hud.setBag(run.bag));
  }

  /** 캔 광석이 가방 쪽으로 날아간다. 닿으면 가방 수를 바꾼다 */
  private fly(got: [string, number][], from: { x: number; y: number }, done: () => void) {
    const bag = this.hud.bagSpot();
    const to = this.hooks.toWorld(bag.x, bag.y);
    const lumps = got.flatMap(([ore, count]) => Array.from({ length: Math.min(count, 4) }, () => ORE_COLOR[ore] ?? 0xe8f0ff));
    lumps.forEach((color, i) => {
      const key = `mine-lump-${color.toString(16)}`;
      if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintLump(color));
      const lump = this.scene.add.image(from.x + (i - (lumps.length - 1) / 2) * 7, from.y - 8, key).setDepth(this.hooks.lightDepth + 1);
      this.scene.tweens.add({ targets: lump, y: lump.y - 12, duration: 140, ease: 'Quad.easeOut' });
      this.scene.tweens.add({ targets: lump, x: to.x, y: to.y, scale: 0.6, delay: 170 + i * 50, duration: 320, ease: 'Quad.easeIn', onComplete: () => lump.destroy() });
    });
    this.scene.time.delayedCall(490 + (lumps.length - 1) * 50, done);
  }

  /** 입구 앞에서 F: 남은 판이 있거나 승강기가 없으면 바로 들어가고, 승강기가 열려 있으면 층을 고른다 */
  private async atDoor() {
    if (this.moving) return;
    markPressed('quarry:mine');
    this.state = (await mineState()) ?? this.state;
    const state = this.state;
    if (!state) {
      this.hooks.toast('들어갈 수 없습니다', '잠시 후 다시 시도해 주세요');
      return;
    }
    const floors = [1, ...state.rests.filter((f) => f <= state.lifts)];
    if (state.run || floors.length === 1) void this.go(1);
    else {
      const [first] = ORE_FLOORS[this.wanted ?? ''] ?? [state.top];
      this.hud.pickFloor(floors, Math.max(...floors.filter((f) => f <= first)));
    }
  }

  private async go(floor: number) {
    if (this.moving) return;
    this.moving = true;
    const [result] = await Promise.all([mineEnter(floor), loadSheet()]);
    if (!result.ok) {
      this.moving = false;
      this.hooks.toast(...(result.reason !== 'too fast' && FAILS[result.reason] || ['지금은 들어갈 수 없습니다', '잠시 후 다시 시도해 주세요']));
      return;
    }
    this.state ??= await mineState();
    await this.show(result.run);
  }

  private async show(run: MineRun) {
    // 바닥 칠하기, 올리기, 맵 바꾸기를 서로 다른 프레임에 한다(한 번에 하면 처음 들어갈 때 100ms쯤 멈췄다).
    const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 16));
    let canvas: HTMLCanvasElement | undefined;
    this.hooks.inMineView((size) => (canvas = paintMineGround(run, MINE_AT, size)));
    await pause();
    this.runSeq++;
    current = run;
    this.hooks.inMineView((size) => this.ground(size, canvas));
    await pause();
    this.hooks.travel('mine', { x: run.layout.start[0] + MINE_AT.x, y: run.layout.start[1] + MINE_AT.y });
  }

  private async recover() {
    if (this.moving) return;
    await resumeMine();
    if (current) await this.show(current);
    else void this.out();
  }

  private async descend(alone = false) {
    if (this.moving) return;
    this.moving = true;
    const result = await mineDescend();
    if (!result.ok) {
      this.moving = false;
      if (alone && result.reason === 'too fast') {
        this.readyAt = performance.now() + 2000;
        return;
      }
      this.rest();
      this.hooks.toast(...(FAILS[result.reason] ?? ['내려갈 수 없습니다', '잠시 후 다시 시도해 주세요']));
      return;
    }
    // 쉬는 곳에 닿으면 가방에 든 것이 내 것이 된다
    if (result.run.layout.rest) this.state = (await mineState()) ?? this.state;
    await this.show(result.run);
  }

  private async fire() {
    const run = current;
    if (!run || run.fireUsed) return;
    const healed = await mineFire();
    if (!healed) return;
    run.fireUsed = true;
    sound.play('adv_heal');
    this.hooks.hp(healed.hp);
    this.hooks.changed();
  }

  /** 나갈지 묻는다. then은 나가기로 한 바로 뒤에 부른다 */
  askLeave(then?: () => void) {
    this.hud.confirmLeave(then);
  }

  /** 나간다: 가방이 내 것이 되고 채석장 입구에 선다. 쓰러진 뒤에도 이 길로 나온다(그때는 서버가 이미 판을 지웠다). */
  async out(then?: () => void) {
    if (this.moving) return;
    this.moving = true;
    this.task = null;
    this.state = (await mineLeave()) ?? this.state;
    this.hudBox?.hide();
    then?.();
    this.hooks.travel('quarry', MINE_OUT);
    current = null;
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
   * 몬스터는 서버가 준 칸에 처음부터 서 있고 다시 생기지 않는다. 잡으면 경험치만 받는다(골드 없음).
   */
  monsters(myId: string, players: () => { id: string; x: number; y: number }[], barDepth: number) {
    const run = current;
    const alive = run?.mobs.filter((m) => !m.dead) ?? [];
    if (!run || !alive.length) return null;
    const kinds = new Map<string, MonsterKind>();
    for (const mob of alive) {
      const kind = kinds.get(mob.art);
      if (kind) {
        kind.count += 1;
      } else {
        kinds.set(mob.art, { id: mob.art, dungeon: 'meadow', name: mob.name, hp: mob.hp, damage: mob.damage, speed: mob.speed, attackMs: mob.attackMs, reach: mob.reach, sight: mob.sight, gold: 0, exp: 0, count: 1, tint: mob.tint });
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
          this.hurtAt = performance.now();
          this.lookedAt = 0;
          // 캐는 동안 맞으면 캐기를 멈춘다: 다음에 누를 것은 공격하기다
          if (this.target && this.hooks.foeNear(true)) {
            this.task = this.target = null;
            this.hooks.changed();
          }
          void mineMobHit(mob.n).then((hit) => {
            if (!hit || current !== run) return;
            run.shield = hit.shield;
            this.hud.setFood(run);
            // 쓰러지면 서버가 판을 지웠다. 장면이 일어날 때 out()으로 입구에 선다.
            const { hp, max } = this.hooks.health();
            if (this.task && hp * 2 >= max && hit.hp * 2 < max) {
              this.rest();
              this.hooks.toast('체력이 절반 아래입니다');
            }
            this.hooks.hp(hit.hp);
          });
        },
        // 층에 들어올 때 서버가 준 칸에 한 번만 세운다(아래 place). 다시 생기지 않는다.
        mayRespawn: () => false,
      },
      barDepth,
    );
    // 혼자 들어가는 곳이라 늘 내가 몬스터를 움직인다.
    field.setRoster(new Set([myId]));
    for (const mob of alive) field.place(mob.art, mob.x + MINE_AT.x, mob.y + MINE_AT.y);
    return field;
  }
}
