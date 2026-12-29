import Phaser from 'phaser';
import { LIGHT_DEPTH, nightGlow } from '../art/nightGlow';
import { GUEST_FRAME, guestFrame, guestGlow, guestPace, guestSize, guestTexture, NIGHT_BITS, nightBit, type GuestId, type GuestMotion } from '../art/nightGuests';
import type { OrchardFruit } from '../art/orchardTrees';
import { depthOf, gridToWorld, keepDepth, tileCenter, viewTurn, worldToGrid } from '../iso';
import type { NightStep, Stone } from '../net/night';
import { orchardSound } from '../sound/orchard';
import { kstHour, phaseOf } from './daylight';
import { BUSH_FOOT, type LotView, type OrchardView } from './orchardView';
import type { Tile } from './world';

type Image = Phaser.GameObjects.Image;
interface Point { x: number; y: number }

const TICK_MS = 40;
/** 한 칸의 화면 거리(px) */
const CELL_PX = 18;
const BITE_MS = 900;
const EAT_MS = 5200;
/** 온 뒤 이만큼은 곁에 있어도 알아채지 않는다: 먹는 모습이 보이게 */
const SETTLE_MS = 2600;
const LOOK_MS = 1100;
const FADE_MS = 1500;
const PRINT_GAP = 10;
const PRINT_MS = 260;
/** 바닥 빛 웅덩이(lights.ts 0.7) 바로 위 */
const GROUND = 0.71;

export function loadSheet(scene: Phaser.Scene, key: string, sheet: { url: string; width: number; height: number }, done: () => void) {
  if (scene.textures.exists(key)) { done(); return; }
  const source = new Image();
  source.onload = () => {
    if (!scene.sys.isActive()) return;
    if (!scene.textures.exists(key)) scene.textures.addSpriteSheet(key, source, { frameWidth: sheet.width, frameHeight: sheet.height });
    done();
  };
  source.src = import.meta.env.BASE_URL + sheet.url;
}

/** 손님 한 마리: 몸, 그림자, 바닥에 닿는 옅은 빛 한 장. 과수원과 축사가 함께 쓴다. */
export class GuestBody {
  private image?: Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly glow: Image;
  private gone = false;
  private asked = '';

  constructor(private readonly scene: Phaser.Scene, readonly guest: GuestId, fruit: OrchardFruit) {
    const { shadowW, shadowH } = guestSize(guest);
    this.shadow = scene.add.ellipse(0, 0, shadowW, shadowH, 0x1c2030, 0.3).setVisible(false);
    const { color, radius } = guestGlow(guest, fruit);
    this.glow = nightGlow(scene, color, radius * 1.35, true).setVisible(false);
    this.wear(fruit);
  }

  get height() { return guestSize(this.guest).height; }

  /** 먹은 열매의 모습으로 바꾼다. 그림이 올 때까지는 지금 모습 그대로고, 그림을 받지 못하면 되풀이해 부르지 않는다. */
  wear(fruit: OrchardFruit) {
    if (this.asked === fruit) return;
    this.asked = fruit;
    this.glow.setTint(guestGlow(this.guest, fruit).color);
    void guestTexture(this.scene, this.guest, fruit).then((key) => {
      if (this.gone || this.asked !== fruit) return;
      if (this.image) this.image.setTexture(key, this.image.frame.name);
      else this.image = this.scene.add.image(0, 0, key, 0).setOrigin(GUEST_FRAME.footX / GUEST_FRAME.width, GUEST_FRAME.footY / GUEST_FRAME.height).setVisible(false);
    }, () => undefined);
  }

  /** (x, y)는 발의 월드 px, facing은 화면 방향(facing.ts 차례) */
  put(x: number, y: number, depth: number, motion: GuestMotion, facing: number, clock: number, alpha = 1) {
    const { image, shadow, glow } = this;
    if (!image) return;
    x = Math.round(x);
    y = Math.round(y);
    if (image.x !== x || image.y !== y) for (const o of [image, shadow, glow]) o.setPosition(x, y);
    const frame = guestFrame(this.guest, motion, facing, clock);
    if (Number(image.frame.name) !== frame) image.setFrame(frame);
    image.flipX = facing === 1 || facing === 2;
    keepDepth(image, depth);
    keepDepth(shadow, depth - 0.2);
    if (image.alpha !== alpha) { image.setAlpha(alpha); shadow.setAlpha(alpha); }
    const light = alpha * (phaseOf(kstHour()) === 'morning' ? 0.25 : 0.5);
    if (glow.alpha !== light) glow.setAlpha(light);
    this.show(true);
  }

  show(on: boolean) {
    if (!this.image || this.image.visible === on) return;
    for (const o of [this.image, this.shadow, this.glow]) o.setVisible(on);
  }

  /** 월드 좌표가 몸에 닿는지. 손가락으로도 눌리게 조금 넓게 본다 */
  hit(wx: number, wy: number) {
    const { image } = this;
    return !!image?.visible && Math.abs(wx - image.x) < 24 && wy < image.y + 8 && wy > image.y - this.height - 6;
  }

  destroy() {
    this.gone = true;
    this.image?.destroy();
    this.shadow.destroy();
    this.glow.destroy();
  }
}

/** 화면에서 (dx, dy)로 갈 때의 방향 */
export const facingTo = (dx: number, dy: number) => (dy >= 0 ? (dx > 0 ? 1 : 0) : dx > 0 ? 2 : 3);

type Phase = 'come' | 'eat' | 'part' | 'stay' | 'look' | 'near' | 'go' | 'fade';

/**
 * 돌에 온 손님 하나(2026-12-30). 걸음마다 보이는 것이 다르고, 온 돌에만 만들어진다.
 * 자리는 뜰의 한가운데에서 잰 화면 px로 셈한다: 어느 방향에서 보아도 손님이 돌의 옆에 서서 돌을 가리지 않는다.
 */
export class NightGuest {
  readonly guest: GuestId;
  readonly step: NightStep;
  readonly turn: number;
  /** 돌 위에 열매가 아직 있는지, 한 입 먹혔는지 */
  fruit: boolean;
  bitten = false;
  /** 다 끝나 치워도 된다 */
  done = false;
  /** 큰 그림이 떠 있는 동안에는 자리를 지킨다 */
  held = false;
  private readonly body?: GuestBody;
  private readonly bits: Image[] = [];
  private phase: Phase;
  private since = 0;
  private last = 0;
  private at: Point = { x: 0, y: 0 };
  private from?: Point;
  leaving = false;
  private readonly eaten: OrchardFruit;
  /** 돌의 어느 옆에 서는지(-1 왼쪽, 1 오른쪽) */
  private readonly side: number;
  private arrived = false;

  constructor(private readonly scene: Phaser.Scene, private readonly view: OrchardView, readonly lot: LotView, stone: Stone, live: boolean) {
    this.guest = stone.guest!;
    this.step = stone.step!;
    this.eaten = stone.fruit;
    this.turn = viewTurn();
    const { step } = this;
    this.phase = live ? 'come' : step === 3 || step === 6 ? 'eat' : 'stay';
    this.fruit = live || step === 3 || step === 6;
    this.since = scene.time.now;
    this.side = this.pickSide();
    if (step > 2) {
      this.body = new GuestBody(scene, this.guest, stone.fruit);
      this.at = live ? this.gate(26) : this.rest;
    } else loadSheet(scene, 'night-bits', NIGHT_BITS, () => { if (!this.done) this.ready(); });
  }

  /** 단추나 다가가기를 받을 수 있는지: 와서 자리를 잡은 뒤부터 떠나기 전까지 */
  get settled() {
    return !this.leaving && !this.held && (this.phase === 'stay' || (this.phase === 'eat' && (this.step === 3 || this.step === 6)))
      && this.scene.time.now - this.since > (this.step === 2 || this.step === 3 ? SETTLE_MS : 0);
  }

  /** 지금 선 곳(칸, 소수) */
  get cell(): Tile {
    const { x, y } = this.step === 2 ? this.bush() : this.step === 1 ? { x: 0, y: 0 } : this.at;
    const c = tileCenter(this.lot.lot.x, this.lot.lot.y);
    const g = worldToGrid(c.x + x, c.y + y);
    return { x: g.gx - 0.5, y: g.gy - 0.5 };
  }

  /** 자리를 잡고 있을 곳(뜰의 한가운데에서 잰 화면 px) */
  get rest() { return this.step === 5 ? this.gate(-34) : this.spot(); }

  /** 나무가 가리면 안 되는 곳들(뜰의 한가운데에서 잰 화면 px) */
  get shown(): Point[] {
    if (this.step === 2) return [this.bush()];
    if (this.step > 2) return [this.rest];
    const a = this.gate(0);
    return [{ x: a.x * 0.35, y: a.y * 0.35 }, { x: a.x * 0.7, y: a.y * 0.7 }];
  }

  /** 표시가 뜨는 높이 */
  get lift() { return this.body ? this.body.height + 5 : 22; }

  hit(wx: number, wy: number) {
    if (this.body) return this.body.hit(wx, wy);
    if (this.step === 1) return false;
    const b = this.bush();
    return Math.abs(wx - this.lot.box.x - b.x) < 16 && Math.abs(wy - this.lot.box.y - b.y + 6) < 18;
  }

  /** 아치의 자리에서 바깥(+)이나 안(-)으로 px만큼 */
  private gate(out: number): Point {
    const { lot } = this.lot;
    const p = gridToWorld(lot.gate.x, lot.gate.y);
    const c = tileCenter(lot.x, lot.y);
    const [x, y] = [p.x - c.x, p.y - c.y];
    const far = Math.hypot(x, y);
    return { x: x + (x / far) * out, y: y + (y / far) * out + 2 };
  }

  /** 돌의 옆자리 */
  private spot(): Point {
    return { x: this.side * (guestSize(this.guest).shadowW / 2 + 15), y: 5 };
  }

  /** 아치가 있는 쪽에 서되, 그 자리에 바구니나 사다리가 놓여 있으면 건너편에 선다. */
  private pickSide() {
    const side = Math.sign(this.gate(0).x) || -1;
    const { lot } = this.lot;
    const c = tileCenter(lot.x, lot.y);
    return this.view.toolSpots(this.lot)?.some((t) => {
      const p = gridToWorld(t.x, t.y);
      const x = (p.x - c.x) * side;
      return x > 0 && x < 62 && Math.abs(p.y - c.y) < 26;
    }) ? -side : side;
  }

  /** 눈이 숨은 덤불: 아치에서 먼 것 가운데 화면에서 가장 앞. 나무에 가리지 않는다 */
  private bush() {
    const far = this.lot.bushes.filter((b) => Math.abs(b.angle) > 0.9);
    let best = { x: 0, y: -Infinity, name: far[0].name, flip: false };
    for (const b of far) {
      const p = this.view.bush(this.lot, b.angle);
      if (p.y > best.y) best = { ...p, name: b.name, flip: b.flip };
    }
    return best;
  }

  private bit(kind: Parameters<typeof nightBit>[0], x: number, y: number, depth: number) {
    const image = this.scene.add.image(Math.round(this.lot.box.x + x), Math.round(this.lot.box.y + y), 'night-bits', nightBit(kind, this.guest)).setDepth(depth);
    this.bits.push(image);
    return image;
  }

  private get base() { return depthOf(this.lot.lot.x, this.lot.lot.y); }

  private ready() {
    if (this.step === 2) {
      const b = this.bush();
      // 눈은 밤 덮개에 어두워지지 않는다.
      const eyes = this.bit('eyes', b.x, b.y - 7, LIGHT_DEPTH + 0.05);
      this.bits.push(nightGlow(this.scene, 0xffe9a8, 15).setAlpha(0.35).setPosition(eyes.x, eyes.y));
      for (const bit of this.bits) bit.setVisible(this.phase !== 'come');
      return;
    }
    // 발자국: 아치에서 돌까지 좌우로 엇갈려 찍힌다. 어두운 풀에서도 보이게 손님의 빛으로 채운다.
    const { color } = guestGlow(this.guest, this.eaten);
    const a = this.gate(4);
    const far = Math.hypot(a.x, a.y) - 16;
    const count = Math.max(2, Math.floor(far / PRINT_GAP));
    for (let i = 0; i < count; i++) {
      const t = 1 - (i * PRINT_GAP) / (far + 16);
      const side = i % 2 ? 3 : -3;
      this.bit('print', a.x * t - (a.y / far) * side, a.y * t + (a.x / far) * side * 0.6, GROUND).setFlipX(a.x > 0).setTint(color).setTintMode(Phaser.TintModes.FILL).setAlpha(this.phase === 'come' ? 0 : 1);
    }
  }

  private turnTo(phase: Phase) {
    this.phase = phase;
    this.since = this.scene.time.now;
    this.from = undefined;
  }

  /** 주인이 보았다(또는 곁에서 보고 있던 사람에게 주인이 본 것이 전해졌다): 저마다의 끝으로 간다. */
  leave() {
    if (this.leaving) return;
    this.leaving = true;
    this.fruit = false;
    if (this.step === 1) this.turnTo('fade');
    else if (this.step === 2) this.rustle();
    else if (this.phase !== 'look') this.turnTo('look');
  }

  /** 다가온 사람을 알아챈다. 주인이면 곧 서버의 답이 와서 떠나고, 남이면 멀어질 때까지 바라본다. */
  notice() {
    if (this.step !== 2) this.turnTo('look');
  }

  private rustle() {
    this.turnTo('fade');
    const { lot, scene } = this;
    const b = this.bush();
    const depth = this.base + (b.y / 8) * 10 + 8;
    for (const eyes of this.bits.splice(0)) eyes.destroy();
    orchardSound('leaves');
    const bush = this.view.bit(b.name).setFlipX(b.flip).setPosition(lot.box.x + b.x, lot.box.y + b.y + BUSH_FOOT).setDepth(depth);
    this.bits.push(bush);
    scene.tweens.add({ targets: bush, angle: { from: -7, to: 7 }, duration: 90, yoyo: true, repeat: 3, onComplete: () => bush.setAngle(0) });
    // 놀라 떨어뜨린 것 하나가 뜰 안쪽에 내려앉는다.
    const drop = this.bit('drop', b.x * 0.6, b.y * 0.5 - 20, depth + 1);
    const ground = drop.y + 20;
    scene.tweens.add({ targets: drop, y: ground, x: drop.x + (b.x > 0 ? -5 : 5), duration: 900, ease: 'Sine.easeInOut' });
  }

  /**
   * me는 이 뜰 가까이에 있는 사람의 칸. 알아챌 만큼 다가왔으면 true
   */
  update(time: number, me: Tile | null): boolean {
    if (time - this.last < TICK_MS) return false;
    const elapsed = Math.min(120, time - this.last);
    this.last = time;
    const ms = time - this.since;
    if (this.step < 3) this.hidden(ms);
    else this.walk(ms, elapsed, me);
    return (this.step === 2 || this.step === 3) && this.settled && this.near(me);
  }

  private near(me: Tile | null) {
    if (!me) return false;
    const within = (at: Tile, reach: number) => Math.max(Math.abs(me.x - at.x), Math.abs(me.y - at.y)) <= reach;
    return this.step === 2 ? within(this.cell, 3.3) : within(this.cell, 2.3) || within(this.lot.lot, 2);
  }

  /** 첫째와 둘째 걸음: 손님은 보이지 않고 열매만 없어진다. */
  private hidden(ms: number) {
    const { bits, step } = this;
    if (this.phase === 'come') {
      if (!bits.length) { this.since = this.scene.time.now; return; }
      const prints = step === 1 ? bits.length : 0;
      if (prints) bits.forEach((print, i) => { const a = Math.max(0, Math.min(1, (ms - i * PRINT_MS) / 200)); if (print.alpha !== a) print.setAlpha(a); });
      const eaten = ms - prints * PRINT_MS - 500;
      this.bitten = eaten > 0;
      if (eaten > BITE_MS) {
        this.fruit = false;
        if (step === 2) for (const bit of bits) bit.setVisible(true);
        this.turnTo('stay');
      }
    } else if (this.phase === 'fade') {
      const keep = step === 1 ? 0 : 2600;
      const alpha = Math.max(0, 1 - Math.max(0, ms - keep) / FADE_MS);
      bits.forEach((bit, i) => { if (step === 1 || i) bit.setAlpha(alpha); });
      if (!alpha) this.done = true;
    } else if (step === 2 && bits[0]) {
      // 몇 초에 한 번 깜빡인다.
      const beat = ms % 3700;
      const frame = nightBit(beat > 3540 || (beat > 3200 && beat < 3300) ? 'eyesShut' : 'eyes', this.guest);
      if (Number(bits[0].frame.name) !== frame) bits[0].setFrame(frame);
    }
  }

  /** 몸이 보이는 걸음들 */
  private walk(ms: number, elapsed: number, me: Tile | null) {
    const { lot, step, at } = this;
    let motion: GuestMotion = 'idle';
    let face = facingTo(-this.spot().x, 1);
    let alpha = 1;
    const go = (to: Point) => {
      const [dx, dy] = [to.x - at.x, to.y - at.y];
      const far = Math.hypot(dx, dy);
      const run = Math.min(far, (elapsed * CELL_PX) / guestPace(this.guest));
      if (far > 0.5) {
        at.x += (dx / far) * run;
        at.y += (dy / far) * run;
        motion = 'walk';
        face = facingTo(dx, dy);
      }
      return far <= 0.5;
    };
    const mine = me && tileCenter(me.x, me.y);
    const c = tileCenter(lot.lot.x, lot.lot.y);
    const seen = mine && { x: mine.x - c.x, y: mine.y - c.y };
    if (seen && this.phase !== 'go') this.from = seen;
    const watch = () => { if (this.from) face = facingTo(this.from.x - at.x, this.from.y - at.y); };
    switch (this.phase) {
      case 'come':
        alpha = Math.min(1, ms / 700);
        if (go(this.spot())) this.turnTo('eat');
        break;
      case 'eat':
        motion = 'eat';
        if (step !== 3 && step !== 6 && ms > EAT_MS) { this.fruit = false; this.turnTo(step === 5 ? 'part' : 'stay'); }
        this.bitten = ms > EAT_MS / 2 && step !== 3 && step !== 6;
        break;
      case 'part':
        if (go(this.rest)) this.turnTo('stay');
        break;
      case 'stay':
        if (step === 4) motion = 'lie';
        else face = facingTo(-at.x, 1);
        break;
      case 'look':
        watch();
        if (this.leaving) {
          if (ms > LOOK_MS) this.turnTo(step === 6 && seen ? 'near' : 'go');
        } else if (ms > (this.near(me) ? 6000 : LOOK_MS)) this.turnTo('eat');
        break;
      case 'near': {
        // 인사하면 내 앞까지 다가와 잠깐 서 있는다.
        const to = this.from ?? at;
        const far = Math.hypot(to.x - at.x, to.y - at.y);
        if (far > 26 && !this.arrived) go(to);
        else if (!this.arrived) { this.arrived = true; this.since = this.scene.time.now; }
        else {
          watch();
          if (ms > 1700) this.turnTo('go');
        }
        break;
      }
      case 'go':
        if (go(this.gate(30))) this.done = true;
        alpha = Math.min(1, Math.hypot(this.gate(30).x - at.x, this.gate(30).y - at.y) / 24);
        break;
      default:
    }
    if (lot.on) this.body!.put(lot.box.x + at.x, lot.box.y + at.y, this.base + (at.y / 8) * 10 + 3, motion, face, this.last, alpha);
    else this.body!.show(false);
  }

  destroy() {
    this.done = true;
    this.body?.destroy();
    for (const bit of this.bits) { this.scene.tweens.killTweensOf(bit); bit.destroy(); }
  }
}
