import type Phaser from 'phaser';
import { guestPace, type GuestMotion } from '../art/nightGuests';
import { depthOf, tileCenter, viewTurn } from '../iso';
import { nightBook, type Friend } from '../net/night';
import type { NameTags } from '../ui/nametags';
import { ROOM_AT } from './cityRooms';
import { facingTo, GuestBody } from './nightGuest';
import type { Cell } from './ranchPlan';

/** 축사 앞마당에서 사는 밤손님(2026-12-30). 갈 곳은 때와 번호로 정하고 서버와 주고받지 않는다(ranchHerd.ts와 같다). */
interface Walker {
  id: string;
  friend: Friend;
  mine: boolean;
  no: number;
  home: Cell;
  pos: Cell;
  facing: number;
  body: GuestBody;
  /** 열매를 받아먹는 때 */
  eatUntil: number;
}

const TICK_MS = 40;
const EAT_MS = 2600;
/** 내 손님은 이만큼 가까이 가면 멈춰 서서 나를 본다 */
const NEAR = 2;
/** 앞마당의 자리 열여섯: 문 앞 길의 양쪽에 셋씩 늘어선다(방 안쪽 칸). 가까운 것부터 */
const HOMES: readonly (readonly [number, number])[] = [
  [37, 11], [37, 21], [40.5, 9.5], [40.5, 22.5], [36.5, 7], [36.5, 25], [40, 5.5], [40, 26.5],
  [37, 3], [37, 29], [41, 2], [38.5, 23.5], [38.7, 7.5], [41.5, 28.5], [39, 3.8], [38.8, 27.2],
];

function dice(id: number, k: number, salt: number) {
  let h = Math.imul(id ^ (k * 0x9e3779b1), 0x85ebca6b) ^ Math.imul(salt + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const gap = (a: Cell, b: Cell) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export class NightHerd {
  private walkers: Walker[] = [];
  private last = 0;
  private turn = -1;
  private readonly off = nightBook.onChange(() => this.sync());

  constructor(private readonly scene: Phaser.Scene, private readonly tags: NameTags) {}

  private sync() {
    const { home } = nightBook;
    const rows = home ? [...home.mine.map((f) => ({ f, mine: true, id: `night-${f.guest}`, name: f.name ?? f.label })),
      ...home.others.map((f) => ({ f, mine: false, id: `night-${f.owner}-${f.guest}`, name: `${f.owner}의 ${f.label}` }))].slice(0, HOMES.length) : [];
    for (const w of this.walkers) if (!rows.some((r) => r.id === w.id)) this.drop(w);
    this.walkers = rows.map(({ f, mine, id, name }, no) => {
      const old = this.walkers.find((w) => w.id === id);
      const [x, y] = HOMES[no];
      const at = { x: ROOM_AT + x, y: ROOM_AT + y };
      const w: Walker = old ?? { id, friend: f, mine, no, home: at, pos: { ...at }, facing: 0, body: new GuestBody(this.scene, f.guest, f.fruit), eatUntil: 0 };
      if (old) old.body.wear(f.fruit);
      else this.tags.add(id, name, 'lot');
      Object.assign(w, { friend: f, no, home: at });
      this.tags.setLabel(id, name);
      this.tags.setMine(id, mine);
      return w;
    });
  }

  /** 곁에 있는 내 손님 */
  near(me: Cell): Friend | undefined {
    let best: Walker | undefined;
    for (const w of this.walkers) if (w.mine && gap(w.pos, me) <= NEAR && (!best || gap(w.pos, me) < gap(best.pos, me))) best = w;
    return best?.friend;
  }

  /** 누른 내 손님이 선 칸 */
  at(wx: number, wy: number) {
    return this.walkers.find((w) => w.mine && w.body.hit(wx, wy))?.pos;
  }

  /** 열매를 받아먹는다. */
  eat(guest: string) {
    const w = this.walkers.find((o) => o.mine && o.friend.guest === guest);
    if (w) w.eatUntil = this.scene.time.now + EAT_MS;
  }

  update(time: number, now: number, me: Cell) {
    const turn = viewTurn();
    if (!this.walkers.length || (time - this.last < TICK_MS && turn === this.turn)) return;
    const elapsed = Math.min(150, time - this.last);
    this.last = time;
    this.turn = turn;
    const view = this.scene.cameras.main.worldView;
    for (const w of this.walkers) this.step(w, time, now, elapsed, me, view);
  }

  private step(w: Walker, time: number, now: number, elapsed: number, me: Cell, view: Phaser.Geom.Rectangle) {
    const { pos, no } = w;
    const beat = 11000 + (no % 5) * 1700;
    const k = Math.floor((now + no * 7919) / beat);
    const what = dice(no, k, 2);
    const eating = time < w.eatUntil;
    const close = w.mine && gap(pos, me) <= NEAR;
    let goal: Cell = { x: w.home.x + (dice(no, k, 0) - 0.5) * 2.4, y: w.home.y + (dice(no, k, 1) - 0.5) * 2.4 };
    // 열매를 주면 내 앞까지 온다.
    if (eating) goal = gap(pos, me) > 1.1 ? me : pos;
    else if (close) goal = pos;
    const c = tileCenter(pos.x, pos.y);
    const on = c.x + 60 > view.x && c.x - 60 < view.right && c.y + 40 > view.y && c.y - 80 < view.bottom;
    const [dx, dy] = [goal.x - pos.x, goal.y - pos.y];
    const far = Math.hypot(dx, dy);
    if (!on) {
      // 화면 밖에서는 가 있을 자리만 맞춘다.
      Object.assign(pos, goal);
      w.body.show(false);
      return;
    }
    let motion: GuestMotion = eating ? 'eat' : what < 0.2 ? 'eat' : what > 0.62 ? 'lie' : 'idle';
    const towards = (x: number, y: number) => { const to = tileCenter(x, y); return facingTo(to.x - c.x, to.y - c.y); };
    if (far > 0.05) {
      const go = Math.min(far, elapsed / guestPace(w.friend.guest));
      w.facing = towards(goal.x, goal.y);
      pos.x += (dx / far) * go;
      pos.y += (dy / far) * go;
      motion = 'walk';
    } else if (close) {
      if (gap(pos, me) > 0.3) w.facing = towards(me.x, me.y);
      if (!eating) motion = 'idle';
    }
    const p = tileCenter(pos.x, pos.y);
    w.body.put(p.x, p.y, Math.round((depthOf(pos.x, pos.y) + 2) * 2) / 2, motion, w.facing, now + no * 777);
  }

  place(place: (tag: string, x: number, y: number) => void) {
    for (const w of this.walkers) {
      const c = tileCenter(w.pos.x, w.pos.y);
      place(w.id, c.x, c.y - w.body.height - 3);
    }
  }

  private drop(w: Walker) {
    w.body.destroy();
    this.tags.remove(w.id);
  }

  destroy() {
    this.off();
    for (const w of this.walkers) this.drop(w);
    this.walkers = [];
  }
}
