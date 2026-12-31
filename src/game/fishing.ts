import type Phaser from 'phaser';
import {
  FISH_BAR,
  fishIcon,
  paintBang,
  paintFishShadow,
  paintFishingRod,
  paintFloat,
  paintRipple,
  paintTensionFrame,
  ROD_BENDS,
  type RodArt,
} from '../art/fishArt';
import { depthOf, gridToWorld, tileCenter, viewDir } from '../iso';
import { moments } from './moments';
import { fishBook, type FishCast, type FishLanded } from '../net/fishing';
import { experience } from './experience';
import { sound } from '../sound/engine';
import { TOUCH } from '../ui/touch';
import type { Avatar } from './avatar';
import { startReel, stepReel, type ReelState } from './fishReel';
import type { Tile } from './world';

/**
 * 직접 하는 낚시(2026-12-24): 물가에 서서 찌를 던지고(F, 휴대폰은 물 누르기), 물면 누르고, 누르고 떼며 끌어온다.
 * 무엇이 무는지, 언제 무는지, 얼마나 버티는지는 서버가 정한다(net/fishing.ts). 여기는 그 답을 따라 그리고 손을 읽는다.
 * 기다리는 동안은 트윈만 돌고 프레임마다 하는 일이 없다(active가 false). 던질 때, 물었을 때, 당길 때, 올릴 때만 update가 돈다.
 * 다른 사람에게는 이동 알림에 실리는 일하는 칸(찌가 뜬 물 칸)만 가고, 그 사람 화면은 낚싯대·줄·찌를 한 번 그려 둔다.
 */
export interface FishingHost {
  me(): Avatar;
  mapId(): string;
  /** 찌를 띄울 수 있는 물 칸인지 */
  water(x: number, y: number): boolean;
  walkable(x: number, y: number): boolean;
  /** 칸의 단(평평한 맵은 0, 비탈·계단은 -1) */
  level(x: number, y: number): number;
  /** 칸의 땅(물) 높이(px) */
  lift(x: number, y: number): number;
  /** 서서 하는 낚시의 찌가 손 닿는 곳에 있는 칸인지(그 칸의 F는 예전 일이다) */
  idleNear(tile: Tile): boolean;
  /** 서서 하던 일을 멈춘다. */
  stopIdle(): void;
  /** 내 자리를 서버에 저장한다. */
  save(): Promise<void>;
  /** 누르고 있는지(F, 마우스 왼쪽, 손가락) */
  held(): boolean;
  walkTo(tile: Tile): void;
  toast(title: string, detail?: string, rare?: boolean): void;
  /** 일하는 칸이 바뀐 것을 같은 맵에 알린다(이동 알림). */
  announce(): void;
  shake(): void;
}

/** 서는 칸과 찌가 뜨는 칸. 찌는 서는 칸에서 (dx, dy) 쪽으로 REACH칸이다. */
interface Throw {
  stand: Tile;
  target: Tile;
  dx: number;
  dy: number;
}

type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'reel' | 'land';

const REACH = 3;
/** 끌어온 물고기가 닿는 자리(서는 칸 가운데에서 물 쪽으로 몇 칸) */
const NEAR = 0.85;
const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];
const CAST_MS = 340;
const FLY_MS = 320;
const REST_ANGLE = 0.68;
/** 물었는데 누르지 않았을 때 다시 물기까지(ms) */
const REBITE_MS = [1200, 2500];
/** 올린 물고기를 머리 위에 보여 주는 시간(ms)과, 그동안 F를 다시 받기까지 */
const SHOW_MS = 1500;
const MISS_MS = 700;
const AGAIN_MS = 350;
const LAND_HUSH_MS = 700;
const LAND_RETRY_MS = 500;
const LATE_SAVE_MS = 300;
const FX_DEPTH = 5000;
const MAX_MARKS = 14;
const MARK_GAP = 4;
const MAX_DROPS = 70;
const WATER = [0xffffff, 0xd6f4fb, 0x8fd8ee];
const GOLD = [0xffe14d, 0xffd24a, 0xffffff];
const PX = 'fish-px';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const cheb = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const buzz = (pattern: number | number[]) => {
  if (TOUCH) navigator.vibrate?.(pattern);
};

interface Drop {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  floor: number | null;
}

interface OtherRod {
  avatar: Avatar;
  tile: Tile;
  objects: (Phaser.GameObjects.Image | Phaser.GameObjects.Graphics)[];
}

export class Fishing {
  private phase: Phase = 'idle';
  private throws: Throw[] = [];
  private map = '';
  private marks: Phaser.GameObjects.Image[] = [];
  /** 휴대폰에서 물을 눌러 걸어가는 중인 자리 */
  private goal: Throw | null = null;
  private now: Throw | null = null;
  /** 던질 때마다 1씩 는다(늦게 온 서버 답을 버리려고) */
  private serial = 0;
  private plan: FishCast | null = null;
  private reel: ReelState | null = null;
  private elapsed = 0;
  private timer: Phaser.Time.TimerEvent | null = null;
  private landed: FishLanded | null = null;
  private shownAt = 0;
  private lift = 0;
  private bend = -1;
  private barTint = 0;
  private nextSplash = 0;
  /** 감기는 소리를 낸 눈금 */
  private notch = 0;
  private rods: RodArt[] = [];
  private rod: Phaser.GameObjects.Image | null = null;
  private line: Phaser.GameObjects.Graphics | null = null;
  private float: Phaser.GameObjects.Image | null = null;
  private shadow: Phaser.GameObjects.Image | null = null;
  private ripple: Phaser.GameObjects.Image | null = null;
  private bang: Phaser.GameObjects.Image | null = null;
  private barFrame: Phaser.GameObjects.Image | null = null;
  private barFill: Phaser.GameObjects.Image | null = null;
  private prize: Phaser.GameObjects.Image | null = null;
  private drops: Drop[] = [];
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private readonly others = new Map<string, OtherRod>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: FishingHost,
  ) {
    fishBook.onChange(() => {
      if (this.map && !this.throws.length) this.enter(this.map);
    });
  }

  /** 프레임마다 update를 불러야 하는지 */
  get active() {
    return this.phase === 'cast' || this.phase === 'bite' || this.phase === 'reel' || this.phase === 'land' || this.drops.length > 0;
  }

  /** 물었거나 당기는 중: 걷기, 뛰기, 다른 누르기를 받지 않는다. */
  get locked() {
    return this.phase === 'bite' || this.phase === 'reel';
  }

  /** 찌가 떠 있는 물 칸(다른 사람에게 알리는 칸). 낚시하지 않으면 null */
  get castTile(): Tile | null {
    return this.now && this.phase !== 'idle' && this.phase !== 'land' ? this.now.target : null;
  }

  /** 맵에 들어갔다: 던질 수 있는 자리를 찾고 물속 그림자를 띄운다. */
  enter(map: string) {
    this.leave();
    this.map = map;
    if (!fishBook.loaded) {
      void fishBook.load();
      return;
    }
    const spots = fishBook.spots.filter((spot) => spot.map === map);
    if (!spots.length) return;
    const { host } = this;
    const seen = new Set<string>();
    for (const spot of spots) {
      for (let y = spot.y0; y <= spot.y1; y++) {
        for (let x = spot.x0; x <= spot.x1; x++) {
          if (!host.water(x, y)) continue;
          const level = host.level(x, y);
          for (const { dx, dy } of DIRS) {
            const stand = { x: x - dx * REACH, y: y - dy * REACH };
            const key = `${stand.x},${stand.y},${dx},${dy}`;
            if (seen.has(key) || !host.walkable(stand.x, stand.y) || host.level(stand.x, stand.y) !== level) continue;
            let open = true;
            for (let i = 1; i < REACH && open; i++) open = host.water(x - dx * i, y - dy * i) && host.level(x - dx * i, y - dy * i) === level;
            if (!open || host.idleNear(stand)) continue;
            seen.add(key);
            this.throws.push({ stand, target: { x, y }, dx, dy });
          }
        }
      }
    }
    this.addMarks();
  }

  leave() {
    if (this.phase !== 'idle') this.cancel();
    this.goal = null;
    this.map = '';
    this.throws = [];
    this.clearMarks();
    for (const id of [...this.others.keys()]) this.hideOther(id);
    for (const drop of this.drops) this.release(drop.image);
    this.drops = [];
  }

  /** 화면을 돌린 뒤(Q/E): 새 자리에 다시 그린다. */
  relayout() {
    this.clearMarks();
    this.addMarks();
    for (const [id, other] of [...this.others]) this.showOther(id, other.avatar, other.tile, true);
    if (this.now && (this.phase === 'wait' || this.phase === 'bite')) this.rest();
  }

  // ───── 누르기 ─────

  /** F를 눌렀다(다른 F 일이 없을 때). 낚시가 받았으면 true */
  key(): boolean {
    if (this.phase === 'bite') {
      this.hook();
      return true;
    }
    if (this.phase === 'land') {
      if (!this.landed || this.elapsed - this.shownAt < AGAIN_MS) return true;
      this.reset();
    } else if (this.phase !== 'idle') return true;
    const me = this.host.me();
    if (me.moving || me.jumping) return false;
    const here = this.throws.filter((t) => t.stand.x === me.tile.x && t.stand.y === me.tile.y);
    if (!here.length) return false;
    const facing = me.gridFacing;
    this.cast(here.find((t) => t.dx === facing.dx && t.dy === facing.dy) ?? here[0]);
    return true;
  }

  /** 지금 F를 누르면 하는 일의 이름(GameScene.nextUse). 낚시하는 동안에는 찌와 막대가 보이므로 '', 던질 자리가 아니면 undefined */
  hint(): string | undefined {
    if (this.phase !== 'idle') return '';
    const me = this.host.me();
    if (me.moving || me.jumping) return undefined;
    return this.near(me.tile, me.gridFacing) ? '낚시하기' : undefined;
  }

  /** 이 칸에서 F로 던질 때 바로 앞의 물 칸(바라보는 쪽 먼저, 던질 수 없는 칸이면 undefined). GameScene이 곁에 있는 사람과의 거리와 견준다. */
  near(tile: Tile, facing: { dx: number; dy: number }): Tile | undefined {
    const here = this.throws.filter((t) => t.stand.x === tile.x && t.stand.y === tile.y);
    const to = here.find((t) => t.dx === facing.dx && t.dy === facing.dy) ?? here[0];
    return to && { x: tile.x + to.dx, y: tile.y + to.dy };
  }

  /** 마우스나 손가락을 댔다. 낚시가 받았으면 true(물었을 때와 당길 때) */
  press(): boolean {
    if (this.phase === 'bite') this.hook();
    // 막 올린 참에 이어 누른 것이 블록 놓기나 걷기가 되지 않게 잠깐은 그대로 받는다.
    return this.locked || (this.phase === 'land' && this.elapsed < LAND_HUSH_MS);
  }

  /** 휴대폰에서 칸을 눌렀다 뗐다. 낚시가 받았으면 true */
  tap(tile: Tile): boolean {
    const me = this.host.me();
    if (this.phase === 'cast' || this.phase === 'wait') {
      // 기다리는 동안 물이나 내 둘레를 누르면 그대로 둔다(물기 직전에 눌러 걸어 나가지 않게). 먼 땅을 누르면 걸어가며 거둔다.
      return this.host.water(tile.x, tile.y) || cheb(tile, me.tile) <= 1;
    }
    this.goal = null;
    if (!this.throws.length || !this.host.water(tile.x, tile.y)) return false;
    let best: Throw | null = null;
    let score = Infinity;
    for (const t of this.throws) {
      const off = cheb(t.target, tile);
      if (off > 1) continue;
      const s = off * 100 + Math.hypot(t.stand.x - me.tile.x, t.stand.y - me.tile.y);
      if (s < score) {
        score = s;
        best = t;
      }
    }
    if (!best) return false;
    this.go(best);
    return true;
  }

  /** 던질 수 있는 자리 가운데 나에게서 가장 가까운 것 */
  nearest(): Throw | undefined {
    const { tile } = this.host.me();
    const far = ({ stand }: Throw) => Math.hypot(stand.x - tile.x, stand.y - tile.y);
    return this.goal ?? (this.throws.length ? this.throws.reduce((a, b) => (far(b) < far(a) ? b : a)) : undefined);
  }

  /** 던지러 걸어가는 중이거나 낚시하는 중 */
  get busy() {
    return this.goal !== null || this.phase !== 'idle';
  }

  /** 그 자리에 서 있으면 던지고, 아니면 걸어가서 던진다 */
  go(to: Throw) {
    const me = this.host.me();
    if (this.phase === 'land') this.reset();
    if (!me.moving && me.tile.x === to.stand.x && me.tile.y === to.stand.y) return this.cast(to);
    this.host.walkTo(to.stand);
    this.goal = to;
  }

  /** 걸어서 칸에 닿았다. left는 남은 길 */
  arrived(tile: Tile, left: number) {
    const goal = this.goal;
    if (!goal || left > 0) return;
    this.goal = null;
    if (this.phase === 'idle' && tile.x === goal.stand.x && tile.y === goal.stand.y) this.cast(goal);
  }

  /** 걷거나, 쓰러지거나, 맵을 떠나거나, 다른 일을 시작했다: 거둔다. */
  cancel() {
    if (this.phase === 'idle') return;
    const pending = this.phase !== 'land';
    this.serial++;
    if (pending) fishBook.stop();
    this.reset();
    // 걸어서 거뒀으면 그 이동 알림에 실려 간다. 제자리에서 거뒀을 때만 따로 알린다.
    if (pending) this.scene.time.delayedCall(0, () => !this.host.me().moving && this.phase === 'idle' && this.host.announce());
  }

  // ───── 던지기 ─────

  private cast(t: Throw) {
    this.host.stopIdle();
    this.reset();
    const me = this.host.me();
    me.face(t.dx, t.dy);
    this.now = t;
    this.phase = 'cast';
    this.elapsed = 0;
    this.plan = null;
    this.lift = this.host.lift(t.target.x, t.target.y);
    const serial = ++this.serial;
    this.build();
    this.host.announce();
    sound.play('fish_cast');
    void this.ask(t, serial);
  }

  private async ask(t: Throw, serial: number) {
    await this.host.save();
    let result = await fishBook.cast(t.target.x, t.target.y);
    if (!result.ok && result.reason === 'not here' && serial === this.serial) {
      // 먼저 떠난 자리 저장이 아직 닿지 않았을 수 있다. 한 번만 더 한다.
      await new Promise((done) => window.setTimeout(done, LATE_SAVE_MS));
      if (serial === this.serial) result = await fishBook.cast(t.target.x, t.target.y);
    }
    if (serial !== this.serial) {
      // 답을 기다리는 사이에 거뒀다: 서버의 던진 것도 거둔다.
      if (result.ok && this.phase === 'idle') fishBook.stop();
      return;
    }
    if (!result.ok) {
      this.reset();
      this.host.announce();
      this.host.toast('던지지 못했습니다');
      return;
    }
    this.plan = result.cast;
    if (this.phase === 'wait') this.arm(result.cast.wait);
  }

  /** ms 뒤에 문다. */
  private arm(ms: number) {
    this.timer?.remove();
    this.timer = this.scene.time.delayedCall(Math.max(0, ms), () => this.bite());
  }

  private bite() {
    if (this.phase !== 'wait' || !this.plan) return;
    this.phase = 'bite';
    this.elapsed = 0;
    this.ripple?.setVisible(false);
    this.showBang(true);
    sound.play('fish_bite');
    buzz(60);
    const at = this.spot(1);
    this.splash(at.x, at.y, 8, 50);
    this.ring(at.x, at.y, 26);
  }

  private hook() {
    if (this.phase !== 'bite' || !this.plan) return;
    this.phase = 'reel';
    this.elapsed = 0;
    this.reel = startReel();
    this.notch = 0;
    this.nextSplash = 0;
    this.showBang(false);
    this.shadow?.setTexture(this.plan.tier >= 2 ? 'fish-shadow-big' : 'fish-shadow').setVisible(true);
    this.barFrame?.setVisible(true);
    this.barFill?.setVisible(true);
    buzz(25);
  }

  // ───── 프레임 ─────

  update(delta: number) {
    if (this.drops.length) this.stepDrops(delta);
    const t = this.now;
    if (!t) return;
    this.elapsed += delta;
    if (this.phase === 'cast') this.stepCast();
    else if (this.phase === 'bite') this.stepBite();
    else if (this.phase === 'reel') this.stepReelPhase(Math.min(delta, 100));
    else if (this.phase === 'land') this.stepLand();
  }

  private stepCast() {
    const { elapsed } = this;
    const swing = Math.min(1, elapsed / CAST_MS);
    const tip = this.placeRod(lerp(-1.1, REST_ANGLE, swing * swing), 0);
    if (elapsed < CAST_MS) return;
    const f = Math.min(1, (elapsed - CAST_MS) / FLY_MS);
    const to = this.spot(1);
    const x = lerp(tip.x, to.x, f);
    const y = lerp(tip.y, to.y, f) - Math.sin(Math.PI * f) * 14;
    this.float!.setVisible(true).setPosition(Math.round(x), Math.round(y));
    this.drawLine(tip, { x, y: y - 6 }, 4);
    if (f < 1) return;
    this.splash(to.x, to.y, 10, 55);
    this.ring(to.x, to.y, 30);
    this.phase = 'wait';
    this.rest();
    if (this.plan) this.arm(this.plan.wait - (CAST_MS + FLY_MS));
  }

  /** 기다리는 모습: 낚싯대와 줄과 찌를 한 번 그려 두고 물결만 트윈으로 돌린다. */
  private rest() {
    const at = this.spot(1);
    const tip = this.placeRod(REST_ANGLE, 0);
    this.host.me().pose(0, 0, 0);
    this.place(this.float!, at, 0.5).setVisible(true);
    this.drawLine(tip, { x: at.x, y: at.y - 6 }, 5);
    const ripple = this.ripple!;
    this.scene.tweens.killTweensOf(ripple);
    this.place(ripple, at, 0.4).setVisible(true).setScale(0.3).setAlpha(0.7);
    this.scene.tweens.add({ targets: ripple, scale: 1, alpha: 0, duration: 1100, repeat: -1, repeatDelay: 900 });
    if (this.phase === 'bite') ripple.setVisible(false);
  }

  private stepBite() {
    const { elapsed } = this;
    const me = this.host.me();
    const at = this.spot(1);
    const dip = 2 + Math.abs(Math.sin(elapsed / 55)) * 2;
    this.float!.setPosition(at.x, Math.round(at.y + dip));
    me.pose(-me.facing, 0, -me.facing * 0.04);
    const tip = this.placeRod(REST_ANGLE + Math.sin(elapsed / 60) * 0.12, 1);
    this.drawLine(tip, { x: at.x, y: at.y + dip - 6 }, 1);
    this.placeBang(at.x, at.y - 16);
    if (elapsed >= this.nextSplash) {
      this.nextSplash = elapsed + 220;
      this.ring(at.x, at.y, 22);
    }
    if (elapsed < fishBook.hookMs) return;
    // 누르지 않았다: 미끼만 건드리고 갔다. 조금 뒤에 다시 문다(서버에는 묻지 않는다).
    this.phase = 'wait';
    this.nextSplash = 0;
    this.showBang(false);
    this.rest();
    this.arm(REBITE_MS[0] + Math.random() * (REBITE_MS[1] - REBITE_MS[0]));
  }

  private stepReelPhase(delta: number) {
    const plan = this.plan!;
    const reel = stepReel(plan, this.reel!, delta, this.host.held());
    const me = this.host.me();
    const { elapsed } = this;
    const fighting = reel.fight > 0;
    const warned = reel.warn > 0;
    const at = this.spot(reel.dist);
    // 물고기가 힘쓰면 줄에 수직으로 요동친다.
    const t = this.now!;
    const side = gridToWorld(t.stand.x + 0.5 + t.dy, t.stand.y + 0.5 + t.dx);
    const base = tileCenter(t.stand.x, t.stand.y);
    const swing = fighting ? Math.sin(elapsed / 85) * (0.14 + plan.tier * 0.05) : warned ? Math.sin(elapsed / 40) * 0.04 : Math.sin(elapsed / 300) * 0.03;
    const fx = at.x + (side.x - base.x) * swing;
    const fy = at.y + (side.y - base.y) * swing;

    if (reel.event === 'warn') {
      sound.play('fish_bite');
      buzz(30);
      this.ring(fx, fy, 34);
      this.showBang(true);
    } else if (reel.event === 'fight') {
      sound.play('fish_cast');
      this.splash(fx, fy, 12, 70);
      buzz([20, 30, 20]);
    } else if (reel.event === 'calm') {
      this.showBang(false);
    } else if (reel.event === 'slip') {
      this.host.shake();
      buzz(40);
      this.splash(fx, fy, 8, 60);
    }
    if ((fighting || reel.slip > 0) && elapsed >= this.nextSplash) {
      this.nextSplash = elapsed + 160;
      this.splash(fx, fy, 3, 45);
    }

    // 감기는 소리: 끌어온 만큼 틱, 팽팽할수록 높게
    const notch = Math.floor((1 - reel.best) * 14);
    if (notch > this.notch) {
      this.notch = notch;
      sound.play('level_tick', { rate: 0.8 + reel.tension * 0.6 });
    }
    const pull = reel.tension;
    const lean = -me.facing * (pull * 1.6 + (fighting ? Math.sin(elapsed / 50) * 0.5 : 0));
    me.pose(lean, 0, -me.facing * 0.07 * pull);
    const bend = pull < 0.22 ? 0 : pull < 0.5 ? 1 : pull < 0.8 ? 2 : 3;
    const tip = this.placeRod(0.9 - 0.6 * pull + (fighting ? Math.sin(elapsed / 45) * 0.07 : 0), bend);
    const dip = this.host.held() ? 2 : 0;
    this.place(this.float!, { x: fx, y: fy + dip, gx: at.gx, gy: at.gy }, 0.5);
    this.place(this.shadow!, { x: fx + (fx - tip.x > 0 ? 5 : -5), y: fy + 3, gx: at.gx, gy: at.gy }, 0.2).setFlipX(fx - tip.x > 0 !== fighting);
    this.drawLine(tip, { x: fx, y: fy + dip - 6 }, (1 - pull) * 9);
    if (warned || fighting) this.placeBang(fx, fy - 16);
    this.drawBar(pull, warned || fighting ? (Math.floor(elapsed / 110) % 2 ? 0xffb4a8 : 0xfff2a8) : 0xffffff);

    if (reel.dist <= 0) this.finish(true);
    else if (reel.stalled > fishBook.escapeMs) this.finish(false);
  }

  // ───── 올리기 ─────

  private finish(caught: boolean) {
    const at = this.spot(caught ? 0 : this.reel!.dist);
    this.phase = 'land';
    this.elapsed = 0;
    this.landed = null;
    this.shownAt = 0;
    this.timer?.remove();
    this.showBang(false);
    this.barFrame?.setVisible(false);
    this.barFill?.setVisible(false);
    this.host.announce();
    if (caught) {
      this.splash(at.x, at.y, 18, 90);
      this.ring(at.x, at.y, 44);
      this.float!.setVisible(false);
      this.shadow!.setVisible(false);
      this.line!.clear();
    } else {
      // 달아난다: 그림자가 물 안쪽으로 빠지며 흐려진다.
      const away = this.spot(1.3);
      this.scene.tweens.add({ targets: this.shadow, x: away.x, y: away.y, alpha: 0, duration: 500 });
      this.float!.setVisible(false);
      this.line!.clear();
    }
    void this.settle(caught, this.serial);
  }

  private async settle(caught: boolean, serial: number) {
    let result: FishLanded | null = null;
    for (let i = 0; i < 4 && !result && serial === this.serial; i++) {
      if (i) await new Promise((done) => window.setTimeout(done, LAND_RETRY_MS));
      result = await fishBook.land(caught);
    }
    if (serial !== this.serial) return;
    if (!result) {
      this.reset();
      this.host.toast('물고기를 올리지 못했습니다');
      return;
    }
    this.landed = result;
    this.shownAt = this.elapsed;
    const { fish, landed, tier, first } = result;
    if (landed) experience(`fish:${fish.map}`);
    if (!landed) {
      this.host.toast('놓쳤습니다', first ? '도감에 그림자가 남았습니다' : '');
      return;
    }
    moments.fish(fish.id, fish.caught === 1, () => this.phase !== 'idle');
    const key = `fish-icon-${fish.id}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, fishIcon(fish.id));
    const from = this.spot(0);
    this.prize = this.scene.add.image(from.x, from.y, key).setDepth(FX_DEPTH + 2);
    sound.play(tier >= 2 ? 'resource_rare' : 'resource_get');
    buzz(tier >= 2 ? [40, 40, 90] : 40);
    if (tier >= 2) {
      this.host.shake();
      const head = this.host.me().sprite;
      this.splash(head.x, head.y - 44, 20, 80, GOLD);
    }
    this.host.toast(fish.name, first ? '도감에 새로 남았습니다' : '', first || tier >= 2);
  }

  private stepLand() {
    const me = this.host.me();
    const result = this.landed;
    // 낚싯대를 채 올린다.
    const up = Math.min(1, this.elapsed / 160);
    this.placeRod(lerp(0.4, -0.5, up), result && !result.landed ? 0 : up < 1 ? 2 : 0);
    me.pose(0, 0, 0);
    if (!result) return;
    const since = this.elapsed - this.shownAt;
    if (result.landed && this.prize) {
      const from = this.spot(0);
      const f = Math.min(1, since / 380);
      const head = me.sprite;
      const x = lerp(from.x, head.x, f);
      const y = lerp(from.y, head.y - 46, f) - Math.sin(Math.PI * f) * 16 + (f >= 1 ? Math.sin(since / 160) * 1.5 : 0);
      this.prize.setPosition(Math.round(x), Math.round(y)).setScale(f >= 1 ? 2 : 1);
    }
    if (since > (result.landed ? SHOW_MS : MISS_MS)) this.reset();
  }

  // ───── 그림 ─────

  private texture(key: string, paint: () => HTMLCanvasElement) {
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paint());
    return key;
  }

  private rodArt(bend: number) {
    if (!this.rods.length) {
      for (let i = 0; i < ROD_BENDS; i++) {
        const art = paintFishingRod(i);
        this.rods.push(art);
        this.texture(`fish-rod-${i}`, () => art.canvas);
      }
    }
    return this.rods[bend];
  }

  private commonTextures() {
    this.texture(PX, () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 1, 1);
      return canvas;
    });
    this.texture('fish-float', () => paintFloat().canvas);
    this.texture('fish-shadow', () => paintFishShadow(false));
    this.texture('fish-shadow-big', () => paintFishShadow(true));
    this.texture('fish-ripple', paintRipple);
    this.texture('fish-bang', paintBang);
    this.texture('fish-bar', paintTensionFrame);
  }

  /** 이번 낚시에 쓸 그림을 만든다(던질 때 한 번). */
  private build() {
    this.commonTextures();
    const art = this.rodArt(0);
    const { add } = this.scene;
    const float = paintFloat();
    this.rod = add.image(0, 0, 'fish-rod-0').setOrigin(art.grip.x / art.canvas.width, art.grip.y / art.canvas.height);
    this.bend = 0;
    this.line = add.graphics().setDepth(FX_DEPTH);
    this.float = add.image(0, 0, 'fish-float').setOrigin(float.ax / float.canvas.width, float.ay / float.canvas.height).setVisible(false);
    this.shadow = add.image(0, 0, 'fish-shadow').setAlpha(0.5).setVisible(false);
    this.ripple = add.image(0, 0, 'fish-ripple').setVisible(false);
    this.bang = add.image(0, 0, 'fish-bang').setDepth(FX_DEPTH + 3).setVisible(false);
    this.barFrame = add.image(0, 0, 'fish-bar').setOrigin(0, 0).setDepth(FX_DEPTH + 3).setVisible(false);
    this.barFill = add.image(0, 0, PX).setOrigin(0, 0).setDepth(FX_DEPTH + 4).setVisible(false);
    this.barTint = 0;
  }

  /** 끌어온 정도 d(0 발밑 ~ 1 던진 곳)의 물 위 자리 */
  private spot(d: number) {
    const { stand, dx, dy } = this.now!;
    const k = NEAR + (REACH - NEAR) * d;
    const gx = stand.x + dx * k;
    const gy = stand.y + dy * k;
    const p = gridToWorld(gx + 0.5, gy + 0.5);
    return { x: Math.round(p.x), y: Math.round(p.y - this.lift), gx, gy };
  }

  private place<T extends Phaser.GameObjects.Image>(image: T, at: { x: number; y: number; gx: number; gy: number }, above: number): T {
    const depth = depthOf(at.gx, at.gy) + above;
    if (image.depth !== depth) image.setDepth(depth);
    return image.setPosition(Math.round(at.x), Math.round(at.y));
  }

  /** 낚싯대를 손에 쥐어 그리고 끝의 자리를 돌려준다. angle은 위가 0이고 앞쪽이 양수다. */
  private placeRod(angle: number, bend: number) {
    return this.poseRod(this.rod!, this.host.me(), this.now!, angle, bend, bend !== this.bend);
  }

  private poseRod(rod: Phaser.GameObjects.Image, avatar: Avatar, t: { dx: number; dy: number }, angle: number, bend: number, swap: boolean) {
    const art = this.rodArt(bend);
    if (swap) {
      rod.setTexture(`fish-rod-${bend}`);
      if (rod === this.rod) this.bend = bend;
    }
    const { sprite: body, facing } = avatar;
    const x = body.x + facing * 5;
    const y = body.y - 13;
    const rotation = facing * angle;
    // 화면 위쪽(뒤)으로 던졌으면 낚싯대가 몸 뒤에 온다.
    const v = viewDir(t.dx, t.dy);
    const depth = body.depth + (v.dx + v.dy < 0 ? -0.5 : 0.5);
    if (rod.depth !== depth) rod.setDepth(depth);
    rod.setPosition(x, y).setRotation(rotation).setScale(facing, 1);
    const lx = (art.tip.x - art.grip.x) * facing;
    const ly = art.tip.y - art.grip.y;
    return { x: x + lx * Math.cos(rotation) - ly * Math.sin(rotation), y: y + lx * Math.sin(rotation) + ly * Math.cos(rotation) };
  }

  /** 줄: 느슨할수록(sag px) 아래로 처진다. */
  private drawLine(from: { x: number; y: number }, to: { x: number; y: number }, sag: number, line = this.line!) {
    line.clear().lineStyle(1, 0xf2f2f2, 0.85).beginPath();
    line.moveTo(from.x, from.y);
    const steps = sag > 0.5 ? 6 : 1;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      line.lineTo(lerp(from.x, to.x, f), lerp(from.y, to.y, f) + Math.sin(Math.PI * f) * sag);
    }
    line.strokePath();
  }

  private drawBar(tension: number, frameTint: number) {
    const body = this.host.me().sprite;
    const x = Math.round(body.x - (FISH_BAR.w + 2) / 2);
    // 이름표(머리 위)와 겹치지 않게 발밑에 둔다.
    const y = Math.round(body.y + 6);
    const frame = this.barFrame!;
    const fill = this.barFill!;
    frame.setPosition(x, y);
    if (frame.tintTopLeft !== frameTint) frame.setTint(frameTint);
    const tint = tension < 0.55 ? 0x7ed957 : tension < 0.82 ? 0xffd24a : 0xff5a4a;
    if (tint !== this.barTint) {
      this.barTint = tint;
      fill.setTint(tint);
    }
    fill.setPosition(x + 1, y + 1).setScale(Math.max(0.5, FISH_BAR.w * tension), FISH_BAR.h);
  }

  private showBang(on: boolean) {
    this.bang?.setVisible(on);
  }

  private placeBang(x: number, y: number) {
    this.bang!.setPosition(Math.round(x), Math.round(y - Math.abs(Math.sin(this.elapsed / 90)) * 3));
  }

  /** 그림과 시계를 모두 치우고 쉬는 상태로 돌아간다. */
  private reset() {
    this.timer?.remove();
    this.timer = null;
    const objects = [this.rod, this.line, this.float, this.shadow, this.ripple, this.bang, this.barFrame, this.barFill, this.prize];
    for (const object of objects) {
      if (!object) continue;
      this.scene.tweens.killTweensOf(object);
      object.destroy();
    }
    this.rod = this.line = this.float = this.shadow = this.ripple = this.bang = this.barFrame = this.barFill = this.prize = null;
    if (this.phase !== 'idle') {
      const me = this.host.me();
      if (me.sprite.active) me.pose(0, 0, 0);
    }
    this.phase = 'idle';
    this.now = null;
    this.plan = null;
    this.reel = null;
    this.landed = null;
  }

  // ───── 물속 그림자(던질 수 있는 곳) ─────

  private addMarks() {
    if (!this.throws.length) return;
    this.commonTextures();
    const kept: Tile[] = [];
    for (const { target } of this.throws) {
      if (kept.length >= MAX_MARKS) break;
      if (kept.some((k) => cheb(k, target) < MARK_GAP)) continue;
      kept.push(target);
    }
    for (const tile of kept) {
      // 밤에도 보이게 밝은 물결 고리와 옅은 그림자를 같이 둔다.
      const c = tileCenter(tile.x, tile.y);
      const y = c.y - this.host.lift(tile.x, tile.y);
      const depth = depthOf(tile.x, tile.y) + 0.1;
      const offset = ((tile.x * 7 + tile.y * 13) % 9) * 220;
      const shadow = this.scene.add.image(c.x - 5, y, 'fish-shadow').setAlpha(0.3).setDepth(depth);
      this.scene.tweens.add({
        targets: shadow,
        x: c.x + 5,
        duration: 2400 + offset,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        onYoyo: () => shadow.setFlipX(false),
        onRepeat: () => shadow.setFlipX(true),
        onStart: () => shadow.setFlipX(true),
      });
      const ripple = this.scene.add.image(c.x, y, 'fish-ripple').setAlpha(0).setScale(0.3).setDepth(depth);
      this.scene.tweens.add({ targets: ripple, scale: 0.9, alpha: { from: 0.55, to: 0 }, duration: 1300, repeat: -1, repeatDelay: 1500 + offset, delay: offset });
      this.marks.push(shadow, ripple);
    }
  }

  private clearMarks() {
    if (!this.marks.length) return;
    this.scene.tweens.killTweensOf(this.marks);
    for (const image of this.marks) image.destroy();
    this.marks = [];
  }

  // ───── 다른 사람 ─────

  /** 다른 사람이 낚시하는 모습(낚싯대, 줄, 찌). tile이 null이면 치운다. 같은 칸이면 그대로 둔다. */
  showOther(id: string, avatar: Avatar, tile: Tile | null, force = false) {
    const current = this.others.get(id);
    if (!force && current && tile && current.tile.x === tile.x && current.tile.y === tile.y) return;
    this.hideOther(id);
    if (!tile) return;
    const dx = Math.sign(tile.x - avatar.tile.x);
    const dy = Math.sign(tile.y - avatar.tile.y);
    if (!force) avatar.face(dx, dy);
    this.commonTextures();
    const art = this.rodArt(0);
    const { add } = this.scene;
    const float = paintFloat();
    const rod = add.image(0, 0, 'fish-rod-0').setOrigin(art.grip.x / art.canvas.width, art.grip.y / art.canvas.height);
    const tip = this.poseRod(rod, avatar, { dx, dy }, REST_ANGLE, 0, false);
    const c = tileCenter(tile.x, tile.y);
    const y = c.y - this.host.lift(tile.x, tile.y);
    const bob = add
      .image(c.x, y, 'fish-float')
      .setOrigin(float.ax / float.canvas.width, float.ay / float.canvas.height)
      .setDepth(depthOf(tile.x, tile.y) + 0.5);
    const line = add.graphics().setDepth(FX_DEPTH);
    this.drawLine(tip, { x: c.x, y: y - 6 }, 5, line);
    this.others.set(id, { avatar, tile, objects: [rod, bob, line] });
  }

  hideOther(id: string) {
    const other = this.others.get(id);
    if (!other) return;
    for (const object of other.objects) object.destroy();
    this.others.delete(id);
  }

  // ───── 물방울 ─────

  private splash(x: number, y: number, count: number, speed: number, colors = WATER) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const power = speed * (0.4 + Math.random() * 0.6);
      this.drop(x + (Math.random() - 0.5) * 6, y, colors[i % colors.length], 2, Math.cos(angle) * power, Math.sin(angle) * power * 0.4 - speed * (0.7 + Math.random() * 0.6), 260, 380 + Math.random() * 160, y);
    }
  }

  private ring(x: number, y: number, speed: number) {
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      this.drop(x + Math.cos(angle) * 3, y + Math.sin(angle) * 1.5, WATER[i % WATER.length], 2, Math.cos(angle) * speed, Math.sin(angle) * speed * 0.5, 0, 420, null);
    }
  }

  private drop(x: number, y: number, color: number, size: number, vx: number, vy: number, gravity: number, life: number, floor: number | null) {
    if (this.drops.length >= MAX_DROPS) return;
    this.commonTextures();
    const image = this.pool.pop() ?? this.scene.add.image(0, 0, PX);
    image.setScale(size).setTint(color).setAlpha(1).setDepth(FX_DEPTH + 1).setVisible(true);
    this.drops.push({ image, x, y, vx, vy, gravity, life, floor });
  }

  private release(image: Phaser.GameObjects.Image) {
    image.setVisible(false);
    this.pool.push(image);
  }

  private stepDrops(delta: number) {
    const seconds = delta / 1000;
    this.drops = this.drops.filter((d) => {
      d.life -= delta;
      if (d.life <= 0) {
        this.release(d.image);
        return false;
      }
      d.vy += d.gravity * seconds;
      d.x += d.vx * seconds;
      d.y += d.vy * seconds;
      if (d.floor !== null && d.y > d.floor) {
        d.y = d.floor;
        d.vy *= -0.3;
        d.vx *= 0.6;
      }
      d.image.setPosition(Math.round(d.x), Math.round(d.y));
      if (d.life < 140) d.image.setAlpha(0.5);
      return true;
    });
  }
}
