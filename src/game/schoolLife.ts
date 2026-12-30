import type Phaser from 'phaser';
import { TRACK } from '../art/schoolLook';
import { depthOf, gridToWorld, viewDir } from '../iso';
import { ROOM_AT } from './cityRooms';
import { lookBody } from './look';
import type { SchoolHost } from './schoolPlays';

type Action = 'run' | 'walk' | 'sit' | 'pass' | 'paint' | 'water' | 'read' | 'shelve' | 'cook' | 'dine' | 'swim' | 'align' | 'write' | 'shake';
type Person = readonly [look: number, action: Action, x: number, y: number, dx: number, dy: number];
/** 방 좌표는 안쪽 칸. 달리기는 반지름과 출발 시차, 걷기와 수영은 끝점까지의 거리, 나머지는 바라보는 쪽이다. */
const PEOPLE: Partial<Record<string, Person[]>> = {
  schoolyard: [
    [10, 'run', 7, 0, 0, 0], [12, 'run', 9.2, 8300, 0, 0],
    [7, 'pass', 60, 56, 1, 1], [6, 'pass', 62, 60, -1, -1],
    [11, 'sit', 40, 55, 1, 0], [8, 'sit', 47, 67, -1, 0], [13, 'sit', 36, 61, -1, 0],
    [2, 'walk', 42, 51, 0, 30], [1, 'walk', 45, 47, 0, 28], [0, 'walk', 44, 56, 0, 28],
    [5, 'water', 69, 13, -1, 0], [15, 'paint', 50, 19, 0, -1],
  ],
  school_lib: [[1, 'read', 22, 5, 0, 1], [11, 'read', 22, 11, 0, 1], [8, 'shelve', 8, 9, -1, 0]],
  school_canteen: [[3, 'cook', 9, 2, 0, 1], [12, 'dine', 5, 8, 0, 1], [7, 'dine', 14, 12, 0, 1], [10, 'dine', 17, 8, 0, 1]],
  school_pool: [[0, 'swim', 7, 6, 17, 0]],
  school_gym: [[5, 'align', 12, 13, 0, 1]],
  school_office: [[2, 'write', 10, 6, 0, 1]],
  school_lab: [[3, 'shake', 10, 3, 0, 1]],
};
export const hasVisitors = (map: string) => !!PEOPLE[map];
const HELD: Partial<Record<Action, number>> = { pass: 0, water: 1, paint: 2, read: 3, shelve: 4, dine: 5, cook: 6, shake: 7, write: 8 };

type Image = Phaser.GameObjects.Image;
interface Visitor {
  spec: Person;
  body: Image;
  hand?: Image;
  frame?: string;
  lift: number;
}

/** 단위는 칸. 직선 두 곳과 반원 두 곳을 같은 속도로 잇는다. */
function lap(time: number, radius: number) {
  const [a, cy] = TRACK.a;
  const b = TRACK.b[0];
  const line = b - a;
  const half = line + Math.PI * radius;
  const s = (time / 198) % (2 * half);
  const sign = s < half ? 1 : -1;
  const d = s % half;
  const start = sign > 0 ? a : b;
  const angle = Math.max(0, d - line) / radius;
  return {
    x: start + sign * (Math.min(d, line) + radius * Math.sin(angle)) - 0.5,
    y: cy - sign * radius * Math.cos(angle) - 0.5,
    dx: sign * Math.cos(angle), dy: sign * Math.sin(angle),
  };
}

/** 실시간 통신 없이 서버 시각으로 위치만 구한다. 화면 밖에서는 자세와 손동작을 갱신하지 않는다. */
export class SchoolLife {
  private people: Visitor[] = [];
  private tick = -1;

  constructor(private host: SchoolHost) {}

  enter(map: string) {
    const specs = PEOPLE[map];
    if (!specs) return;
    const { scene } = this.host;
    const atlas = this.host.guestAtlas();
    const tools = this.host.texture('city/sg-tools');
    const tex = scene.textures.get(tools);
    if (!tex.has('0')) {
      for (let i = 0; i < 9; i++) tex.add(String(i), 0, i % 3 * 20, Math.floor(i / 3) * 20, 20, 20);
    }
    const offset = map === 'schoolyard' ? 0 : ROOM_AT;
    this.people = specs.map((spec) => {
      const [look, action, x, y] = spec;
      const body = scene.add.image(0, 0, atlas, 'passer_' + look + ':f-idle0').setOrigin(0.5, 39 / 40).setVisible(false);
      this.host.keep(body);
      const tool = HELD[action];
      const hand = tool === undefined || (action === 'pass' && spec[4] < 0) ? undefined :
        scene.add.image(0, 0, tools, String(tool)).setVisible(false).setScale(action === 'pass' ? 0.58 : action === 'cook' ? 1.1 : 0.75);
      if (hand) this.host.keep(hand);
      if (action === 'swim') body.setCrop(0, 0, 22, 24);
      const lift = action === 'run' ? 0 : this.host.lift(x + offset, y + offset);
      return { spec: [look, action, x + offset, y + offset, spec[4], spec[5]], body, hand, lift };
    });
    scene.events.on('update', this.update, this);
  }

  leave() {
    this.host.scene.events.off('update', this.update, this);
    this.people = [];
  }

  private update() {
    const now = this.host.now();
    const tick = Math.floor(now / 64);
    if (tick === this.tick) return;
    this.tick = tick;
    this.relayout();
  }

  relayout() {
    const now = this.host.now();
    const view = this.host.scene.cameras.main.worldView;
    for (const person of this.people) {
      const { spec, body, hand, lift } = person;
      const [look, action] = spec;
      let [, , x, y, dx, dy] = spec;
      const time = now + look * 1493;
      const moving = action === 'walk' || action === 'swim' || action === 'run';
      if (action === 'run') {
        ({ x, y, dx, dy } = lap(now + y, x));
      } else if (moving) {
        const u = (time / (action === 'swim' ? 380 : 455) / (dx || dy)) % 2;
        const t = u < 1 ? u : 2 - u;
        x += dx * t;
        y += dy * t;
        if (u >= 1) { dx = -dx; dy = -dy; }
      }
      // 긴 식탁의 뒤쪽 판은 칸 중심보다 벽 쪽에 붙어 있다.
      const p = gridToWorld(x + 0.5, y + (action === 'dine' ? 0.12 : 0.5));
      p.y -= lift;
      if (p.x < view.left - 24 || p.x > view.right + 24 || p.y < view.top - 16 || p.y > view.bottom + 50) {
        if (body.visible) { body.setVisible(false); hand?.setVisible(false); }
        continue;
      }
      const seated = action === 'sit' || action === 'read' || action === 'dine';
      const dir = viewDir(dx, dy);
      const back = dir.dx + dir.dy < 0;
      const flip = dir.dx > dir.dy;
      const pose = back ? 'sitBack' : 'sit';
      const step = Math.floor(time / (action === 'run' ? 90 : 170)) % 4;
      const frame = 'passer_' + look + ':' + (seated ? pose : (back ? 'b-' : 'f-') + (moving ? 'walk' + step : 'idle0'));
      if (person.frame !== frame || body.flipX !== flip) {
        person.frame = frame;
        body.setFrame(frame).setFlipX(flip);
        if (seated) {
          const { w, h, ax, ay } = lookBody().frames[pose];
          body.setOrigin((flip ? w - ax : ax) / w, ay / h);
          if (action !== 'sit') body.setCrop(0, 0, w, back ? h : ay - 2);
        }
      }
      const side = flip ? 1 : -1;
      const beat = Math.sin(time / (action === 'shake' ? 96 : 390));
      const lean = action === 'align' || action === 'write' || action === 'shelve' ? Math.max(0, beat) : 0;
      const up = seated ? 11 : action === 'swim' ? -16 + beat * 2 : -lean * 3;
      const atTable = action === 'read' || action === 'dine';
      const depth = depthOf(x, y) + (atTable ? 24 : 3);
      body.setVisible(true).setPosition(Math.round(p.x + side * lean * 3), Math.round(p.y - up));
      if (body.depth !== depth) body.setDepth(depth);
      if (!hand) continue;
      let hx = body.x + side * (back ? 12 : 8);
      let hy = body.y - (seated ? 6 : 13);
      let angle = 0;
      if (action === 'pass') {
        const t = Math.abs((now % 2600) / 1300 - 1);
        const q = gridToWorld(60.5 + 2 * t, 56.5 + 4 * t);
        hx = q.x;
        hy = q.y - 14 - 80 * t * (1 - t);
      } else if (action === 'cook') {
        hx = body.x;
        hy = body.y - 35;
      } else if (action === 'shake' || action === 'water') {
        angle = side * (action === 'water' ? 18 + beat * 16 : beat * 40);
        hy -= beat * 3;
      } else if (action === 'dine' || action === 'shelve') {
        hy -= Math.max(0, beat) * 8;
      } else {
        angle = beat * 9;
        hx += beat * 2;
      }
      const z = depth + (action === 'pass' ? 70 : back && action !== 'cook' ? -1 : 1);
      hand.setVisible(true).setFlipX(flip).setPosition(Math.round(hx), Math.round(hy)).setAngle(angle);
      if (hand.depth !== z) hand.setDepth(z);
    }
  }
}
