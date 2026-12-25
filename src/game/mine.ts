import type Phaser from 'phaser';
import { paintRock, type Art } from '../art/props';
import { Pixels, type Color } from '../art/pixels';
import { TILE_H, TILE_W } from '../config';
import { tileCenter } from '../iso';
import { mineCraft, mineDescend, mineEnter, mineFire, mineHit, mineLeave, mineMobHit, mineMobKill, mineState, sellOre, type MineNode, type MineRun, type MineState } from '../net/mine';
import { MineHud } from '../ui/mineHud';
import { openMineShop } from '../ui/mineShop';
import type { MonsterKind } from './dungeon';
import { MonsterField } from './monsters';
import { Terrain } from './map';

/**
 * 광산(2026-12-25 첫 판, 기획 life-plan 2장). 혼자 들어가는 맵 'mine' 하나를 층마다 다시 그린다.
 * 층 모양, 바위와 광맥, 몬스터, 광석 개수는 모두 서버(net/mine.ts)가 정하고 여기서는 받은 대로 그리고 치기를 보낸다.
 * 맵 자료(map.ts generateMap)는 fillMineMap으로 지금 층을 읽는다. 층은 46칸 맵의 (MINE_AT)부터 놓인다.
 * ⚠ 그림은 임시다(채석장 바위 그림에 색을 얹은 것, 칸마다 세운 벽 덩이). 3단계에서 바꾼다.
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

let current: MineRun | null = null;

/** 지금 층(없으면 null) */
export const mineRun = () => current;

/** 새로고침했을 때: 남은 판이 있으면 맵을 올리기 전에 받아 둔다(main.ts). */
export async function resumeMine() {
  current = (await mineState())?.run ?? null;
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

const TONES: Record<string, { wall: [Color, Color, Color]; rock: number }> = {
  brown: { wall: [0x8a6a4a, 0x5e452f, 0x3f2d1f], rock: 0xd9b48a },
  red: { wall: [0x9a5a44, 0x6b3526, 0x47211a], rock: 0xe0a08a },
  blue: { wall: [0x5f7896, 0x3c4f6b, 0x27344a], rock: 0xa8c0e0 },
};
const ORE_COLOR: Record<string, Color> = { coal: 0x2a2a30, tin: 0xd8dde4, copper: 0xe08a4a, iron: 0x9aa4c8 };

/** 벽 한 칸: 윗면이 높이 20만큼 올라온 덩이(임시 그림) */
function paintWall(tone: string): Art {
  const [top, left, right] = (TONES[tone] ?? TONES.brown).wall;
  const lift = 20;
  const p = new Pixels(TILE_W, TILE_H + lift);
  for (let y = 0; y < TILE_H + lift; y++) {
    for (let x = 0; x < TILE_W; x++) {
      const dx = Math.abs(x + 0.5 - TILE_W / 2) / (TILE_W / 2);
      const inTop = dx + Math.abs(y + 0.5 - TILE_H / 2) / (TILE_H / 2) <= 1;
      if (inTop) p.set(x, y, (x * 7 + y * 13) % 11 === 0 ? left : top);
      else if (y >= TILE_H / 2 && y - lift < TILE_H / 2 + (1 - dx) * (TILE_H / 2)) p.set(x, y, x < TILE_W / 2 ? left : right);
    }
  }
  return { canvas: p.toCanvas(), ax: TILE_W / 2, ay: lift + TILE_H / 2 };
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
      for (const door of MINE_DOOR) this.hooks.art('mine-door', () => paintMark(0x0c0a08, 0x5e452f), door.x, door.y).setDepth(0.5);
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
    const wall = `mine-wall-${layout.tone}`;
    const open = (x: number, y: number) => layout.rows[y]?.[x] === '.';
    for (let y = 0; y < layout.h; y++) {
      for (let x = 0; x < layout.w; x++) {
        if (!open(x, y)) this.hooks.art(wall, () => paintWall(layout.tone), x + MINE_AT.x, y + MINE_AT.y);
      }
    }
    for (const node of run.nodes) {
      if (node.hp <= 0) continue;
      const seed = node.n % 3;
      const image = this.hooks.art(`mine-${node.k}-${node.ore ?? ''}-${seed}`, () => paintNode(node.k, node.ore, seed), node.x + MINE_AT.x, node.y + MINE_AT.y);
      if (node.k === 'hard') image.setTint(0x8a8a96);
      else if (node.k === 'soft') image.setTint((TONES[layout.tone] ?? TONES.brown).rock);
      this.images.set(node.n, image);
      this.crack(node);
    }
    if (layout.shaft) this.hooks.art('mine-shaft', () => paintMark(0x050505, 0x3a2c20), layout.shaft[0] + MINE_AT.x, layout.shaft[1] + MINE_AT.y).setDepth(0.5);
    if (layout.fire) this.hooks.art('mine-fire', () => paintMark(0xffb040, 0xd0401a, 10), layout.fire[0] + MINE_AT.x, layout.fire[1] + MINE_AT.y);
    if (layout.lift) this.hooks.art('mine-lift', () => paintMark(0x6a5a48, 0x2c241c, 26), layout.lift[0] + MINE_AT.x, layout.lift[1] + MINE_AT.y);
    this.hud.show(run);
  }

  /** 맵을 떠난다(GameScene.clearMap). 그림은 장면이 지운다. */
  leave() {
    this.images.clear();
    this.target = null;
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
  /** 이번에 누른 뒤로 한 번이라도 쳤는지 */
  private struck = false;
  /** 마지막으로 친 때 */
  private hitAt = 0;

  private async hit(node: MineNode) {
    this.busy = true;
    const image = this.images.get(node.n);
    if (image) this.scene.tweens.add({ targets: image, x: image.x + 2, duration: 40, yoyo: true, repeat: 1 });
    const result = await mineHit(node.n, false);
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
    const result = await mineEnter(floor);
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
        this.hooks.gold(sold.gold);
        return (this.state = sold.state);
      },
      craft: async (id) => {
        const made = await mineCraft(id);
        if ('ok' in made) {
          this.hooks.toast(...(failed[made.reason] ?? ['만들 수 없습니다', '잠시 후 다시 시도해 주세요']));
          return null;
        }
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
