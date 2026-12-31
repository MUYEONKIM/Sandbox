import Phaser from 'phaser';
import { ensureSprites, sprite, type SpriteName } from '../../art/sprites';
import { depthOf, tileCenter } from '../../iso';
import type { Guest } from '../../net/landmarkEvents';
import { guestKind } from '../../net/landmarkGuests';
import { sound } from '../../sound/engine';
import { APPEAR, FACE, type Appear } from './appear';
import { bakeSheet } from './bake';

type Tile = { x: number; y: number };

type Figure = Guest | { state: 'act'; id: string; seq: number; clear: number; meet(): void };

interface Host {
  scene: Phaser.Scene;
  here(): Tile;
  walkable(tile: Tile): boolean;
  obscured(tile: Tile): number;
  /** 그 칸에 놓인 물건의 그림 조각들 */
  art(tile: Tile): readonly Phaser.GameObjects.Image[];
  /** 비워 둘 칸인가: 문 앞, 앉는 자리, 물건을 만지는 자리 */
  kept(tile: Tile): boolean;
  /** 창이 떠 있지 않아 나타나는 모습을 볼 수 있나 */
  watching(): boolean;
  meet(guest: Guest): void;
}

const APPEAR_FPS = 14;
/** 나타나는 모습은 이 칸 안에 왔을 때 시작한다 */
const NEAR = 9;
/** 서 있는 동작: 숨쉬기 둘과 가끔 하는 짧은 동작(그림의 장) */
const IDLE = [0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 2, 3, 4, 3, 2];

/** 앉은 모습에서 접는 다리의 높이(px) */
const SIT = 9;

const near = (a: Tile, b: Tile, far = 1) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= far;

/** 랜드마크의 손님 한 사람이 방 안에 있는 모습. 사건(landmarkEvents/room.ts)이 서버의 답을 넘겨준다 */
export class GuestRoom {
  private guest?: Figure;
  private body?: Phaser.GameObjects.Image;
  private back?: Phaser.GameObjects.Image;
  private face?: Phaser.GameObjects.Image;
  private seat: Tile = { x: 0, y: 0 };
  private approach?: Tile;
  private spot: Tile = { x: 0, y: 0 };
  private stopped = false;
  private playing = false;
  private shown = false;
  private beat = 0;
  private timer?: Phaser.Time.TimerEvent;
  private keys = new Set<string>();
  private revision = 0;
  private outline?: Phaser.GameObjects.Image;
  private sparks = new Set<Phaser.GameObjects.Rectangle>();

  constructor(private readonly host: Host) {}

  /** 서버가 준 모습대로 맞춘다. spot은 그 사람이 곁에 서는 물건의 칸, big은 방의 가장 큰 볼거리의 칸 */
  async set(guest: Figure | undefined, spot: Tile, big = spot, approach?: Tile) {
    const same = guest && (guest.state !== 'act' || (this.guest?.state === 'act' && guest.seq === this.guest.seq)) && this.guest?.id === guest.id && this.guest.state === guest.state && ('step' in guest ? 'step' in this.guest && this.guest.step === guest.step && this.guest.today === guest.today : true);
    if (!same && this.guest?.state === 'act') this.clear();
    this.guest = guest;
    if (same) return;
    const revision = ++this.revision;
    this.face?.destroy();
    this.face = undefined;
    if (!guest) return this.clear();
    this.approach = approach;
    this.spot = guest.state !== 'act' && this.look?.onSpot ? big : spot;
    const { scene } = this.host;
    const alive = () => !this.stopped && revision === this.revision;
    if (guest.state === 'step') {
      const made = await bakeSheet(scene, 'face', FACE.w, FACE.h, FACE.n, ['face'], alive);
      if (!made || !alive()) return;
      this.keys.add(made.key);
      // 오늘 이미 보았으면 본 모습 그대로, 아니면 다음 모습이 비친다
      const at = Math.max(0, Math.min(FACE.n - 1, guest.step - (guest.today ? 1 : 0)));
      this.face = scene.add.image(0, 0, made.key, at).setAlpha(0);
      this.relayout();
      scene.tweens.add({ targets: this.face, alpha: 0.9, duration: 900 });
      return;
    }
    if (this.body) return;
    this.seat = this.pick();
    const name = `npc/${guest.id}` as SpriteName;
    await ensureSprites([name]);
    if (!alive()) return;
    if (!scene.textures.exists(name)) scene.textures.addSpriteSheet(name, sprite(name), { frameWidth: 22, frameHeight: 40 });
    this.body = scene.add.image(0, 0, name, 0).setOrigin(0.5, 0.93).setVisible(false);
    if (guest.state === 'act') {
      this.shown = true;
      this.outline = scene.add.image(0, 0, name, 0).setOrigin(.5,.93).setScale(1.1,1.06).setTint(0xffefaa).setTintMode(Phaser.TintModes.FILL).setAlpha(0);
      scene.tweens.add({ targets: this.outline, alpha: (1 - guest.clear/100) * .42, duration: 550 });
      this.body.setVisible(true).setAlpha(0);
      // 막마다 또렷해지지만, 가장 옅을 때도 어디 있는지는 보인다
      scene.tweens.add({ targets: this.body, alpha: 0.6 + (guest.clear / 100) * 0.4, duration: 550 });
    } else if (guest.state === 'home' || !this.look) {
      this.shown = true;
      this.dress(0);
      this.body.setVisible(true);
    }
    this.relayout();
    this.timer = scene.time.addEvent({ delay: 260, loop: true, callback: () => this.tick() });
    if (guest.state === 'here' && this.look) {
      const { look } = this;
      const made = await bakeSheet(scene, `appear-${guestKind(guest.id)}`, look.w, look.h, Math.round((look.ms / 1000) * APPEAR_FPS), ['appear', guestKind(guest.id)!], alive);
      if (!made || !alive()) return;
      this.keys.add(made.key);
      this.back = scene.add.image(0, 0, made.key, 0).setOrigin(look.foot[0] / look.w, look.foot[1] / look.h).setVisible(false);
      this.relayout();
      this.tick();
    }
  }

  private get look() {
    const kind = this.guest && guestKind(this.guest.id);
    return kind && APPEAR[kind];
  }

  /** 앉은 사람은 다리 아래를 접어 그만큼 내려 앉힌다 */
  private dress(frame: number) {
    this.body!.setFrame(frame);
    this.outline?.setFrame(frame);
    if (this.guest?.state !== 'act' && this.look?.sits) this.body!.setCrop(0, 0, 22, 40 - SIT);
  }

  private get low() {
    return this.guest?.state !== 'act' && this.look?.sits ? SIT : 0;
  }

  private tick() {
    if (!this.guest || !this.body) return;
    if (!this.shown) {
      if (this.back && !this.playing && this.host.watching() && near(this.host.here(), this.seat, NEAR) && this.look) this.play(this.look);
      return;
    }
    this.beat = (this.beat + 1) % IDLE.length;
    this.dress(IDLE[this.beat]);
    if (this.guest.state === 'act' && this.beat % 3 === 0 && this.host.watching()) {
      const { scene } = this.host;
      const p = scene.add.rectangle(this.body.x + Math.round(Math.random() * 24) - 12, this.body.y - 4, 1.5, 1.5, 0xffefbd)
        .setDepth(this.body.depth + .1).setAlpha(0);
      this.sparks.add(p);
      scene.tweens.add({ targets: p, y: p.y - 26, alpha: { from: .85, to: 0 }, duration: 1350,
        onComplete: () => { this.sparks.delete(p); p.destroy(); } });
    }
  }

  async brighten() {
    const body = this.body;
    if (!body || this.guest?.state !== 'act') return;
    const scene = this.host.scene;
    this.shown = false;
    if (this.outline) scene.tweens.add({ targets: this.outline, alpha: .63, yoyo: true, duration: 320 });
    scene.tweens.add({ targets: body, alpha: Math.min(1, body.alpha + .15), duration: 360 });
    await new Promise(resolve => setTimeout(resolve, 930));
    if (this.body !== body) return;
    scene.tweens.add({ targets: [body, this.outline], alpha: 0, duration: 390 });
    await new Promise(resolve => setTimeout(resolve, 410));
  }

  private play(look: Appear) {
    const { body, back } = this;
    const { scene } = this.host;
    if (!body || !back) return;
    this.playing = true;
    this.dress(0);
    const frames = back.texture.frameTotal - 1;
    let last = -1;
    const said = new Set<number>();
    const { key } = back.texture;
    const show = (p: number) => {
      const frame = Math.min(frames - 1, Math.floor(p * frames));
      if (frame === last) return;
      last = frame;
      back.setFrame(frame).setVisible(true);
      const who = look.who(p);
      const here = tileCenter(this.seat.x, this.seat.y);
      body.setPosition(here.x + (who.dx ?? 0), here.y + this.low + (who.dy ?? 0)).setVisible(who.alpha > 0).setAlpha(who.alpha).setFlipX(who.flip ?? false);
      if (who.tint === undefined) body.clearTint();
      else body.setTint(who.tint);
      look.sounds.forEach(([when, key], i) => {
        if (p < when || said.has(i)) return;
        said.add(i);
        sound.play(key, { at: this.seat, who: `guest-${i}` });
      });
    };
    scene.tweens.addCounter({
      from: 0, to: 1, duration: look.ms,
      onUpdate: (tween) => !this.stopped && this.back === back && show(tween.getValue() ?? 0),
      onComplete: () => {
        if (this.stopped) return;
        this.playing = false;
        this.shown = true;
        back.destroy();
        this.back = undefined;
        this.drop(key);
        body.setAlpha(1).setVisible(true).setFlipX(false).clearTint();
        this.relayout();
      },
    });
  }

  /** 서는 칸: 네 방향에서 다 보이게 골라 둔 자리. 방이 바뀌어 막혔으면 가장 가까운 빈 칸 */
  private pick(): Tile {
    const { spot } = this;
    const [sx, sy] = this.approach ? [0, 1] : this.look?.seat ?? [0, 1];
    const free = (tile: Tile) => (this.guest?.state !== 'act' || !near(this.host.here(), tile, 0)) && this.host.walkable(tile) && !this.host.kept(tile);
    const want = { x: spot.x + sx, y: spot.y + sy };
    if (this.approach) {
      // 물건 뒤의 고립된 칸을 고르지 않게, 방에서 정한 손 닿는 칸 곁에 선다.
      const front = this.approach;
      const choices: Tile[] = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const tile = { x: front.x + dx, y: front.y + dy };
        if (free(tile)) choices.push(tile);
      }
      const cost = (tile: Tile) => Math.hypot(tile.x-want.x, tile.y-want.y);
      choices.sort((a,b) => cost(a)-cost(b));
      // 처음 자리를 잡을 때만 잰다. 보기를 돌려도 걸어가던 사람이 자리를 바꾸지 않는다.
      let best = choices[0] ?? spot;
      let hidden = this.host.obscured(best);
      if (hidden >= .5) {
        for (const tile of choices.slice(1)) {
          const n = this.host.obscured(tile);
          if (n < hidden) { best = tile; hidden = n; }
          if (hidden <= .2) break;
        }
      }
      return best;
    }
    if (free(want)) return want;
    const around: Tile[] = [];
    for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) around.push({ x: spot.x + dx, y: spot.y + dy });
    const far = (tile: Tile) => Math.hypot(tile.x - want.x, tile.y - want.y);
    return around.filter(free).sort((a, b) => far(a) - far(b))[0] ?? want;
  }

  relayout() {
    if (this.body && !this.playing) {
      const at = tileCenter(this.seat.x, this.seat.y);
      this.body.setPosition(at.x, at.y + this.low);
    }
    const depth = depthOf(this.seat.x, this.seat.y);
    this.body?.setDepth(depth + 0.1);
    if (this.outline && this.body) this.outline.setPosition(this.body.x, this.body.y + 1).setDepth(depth + .09);
    if (this.back) {
      const parts = this.look?.onSpot ? this.host.art(this.spot) : [];
      if (parts.length) {
        const boxes = parts.map((part) => part.getBounds());
        const x = (Math.min(...boxes.map((b) => b.x)) + Math.max(...boxes.map((b) => b.right))) / 2;
        this.back.setPosition(Math.round(x), Math.max(...boxes.map((b) => b.bottom))).setDepth(Math.max(...parts.map((part) => part.depth)) + 0.05);
      } else {
        const at = tileCenter(this.seat.x, this.seat.y);
        this.back.setPosition(at.x, at.y).setDepth(depth + 0.05);
      }
    }
    if (this.face) {
      const at = tileCenter(this.spot.x, this.spot.y);
      this.face.setPosition(at.x, at.y - 34).setDepth(depthOf(this.spot.x, this.spot.y) + 21);
    }
  }

  /** 말을 걸 수 있는가: 다 나타났고 곁에 있다 */
  private get open() {
    return !!this.guest && this.guest.state !== 'step' && this.shown;
  }

  /** 지금 F를 누르면 하는 일 */
  hint() {
    if (!this.open || !near(this.host.here(), this.seat)) return undefined;
    return this.guest?.state === 'home' ? `말걸기 · ${this.guest.name}` : '말 걸기';
  }

  key() {
    if (!this.open || !near(this.host.here(), this.seat)) return false;
    const guest = this.guest!;
    if ('meet' in guest) guest.meet();
    else this.host.meet(guest);
    return true;
  }

  /** 누른 자리가 그 사람인가 */
  hit(tile: Tile, x: number, y: number) {
    if (!this.open) return false;
    const at = tileCenter(this.seat.x, this.seat.y);
    return (tile.x === this.seat.x && tile.y === this.seat.y) || (Math.abs(x - at.x) < 12 && y > at.y - 42 && y < at.y + 5);
  }

  /** 누른 자리가 그 사람이면 설 칸을 준다. 이미 곁이면 바로 말을 건다 */
  tap(tile: Tile, x: number, y: number): Tile | 'met' | undefined {
    if (!this.hit(tile, x, y)) return undefined;
    if (this.key()) return 'met';
    if (this.approach) return this.approach;
    const me = this.host.here();
    return [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
      .map(([dx, dy]) => ({ x: this.seat.x + dx, y: this.seat.y + dy }))
      .filter((t) => this.host.walkable(t))
      .sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
  }

  /** 느낌표를 붙일 곳(pressMarks.ts): 다 나타난 그 사람. 이미 만났으면 작고 옅다 */
  press() {
    return this.open ? { ...this.seat, lift: 42, seen: this.guest!.state === 'home' } : undefined;
  }

  private drop(key?: string) {
    if (!key || !this.keys.delete(key)) return;
    this.host.scene.textures.remove(key);
  }

  private clear() {
    this.timer?.remove();
    this.timer = undefined;
    for (const spark of this.sparks) {
      this.host.scene.tweens.killTweensOf(spark);
      spark.destroy();
    }
    this.sparks.clear();
    if (this.outline) {
      this.host.scene.tweens.killTweensOf(this.outline);
      this.outline.destroy();
      this.outline = undefined;
    }
    if (this.body) this.host.scene.tweens.killTweensOf(this.body);
    this.body?.destroy();
    this.back?.destroy();
    this.face?.destroy();
    this.body = this.back = this.face = undefined;
    this.shown = this.playing = false;
  }

  leave() {
    this.stopped = true;
    this.revision++;
    this.clear();
    for (const key of [...this.keys]) this.drop(key);
  }
}
