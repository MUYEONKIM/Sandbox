import type Phaser from 'phaser';
import { depthOf, tileCenter, viewTurn } from '../../iso';
import type { SignKind, Signs } from '../../net/landmarkEvents';
import { isSignKind } from '../../net/landmarkGuests';
import type { SfxKey } from '../../sound/catalog';
import { sound } from '../../sound/engine';
import { bakeSheet, type PlotRef, type Sheet } from './bake';
import { BEAM_H, BEAM_W, JET_H, JET_W, MIST_H, MIST_W, PANE, POOL_H, POOL_W, PUFF_H, PUFF_W, RING_H, RING_W, VEIL_H, VEIL_W } from './signPlots';

/**
 * 랜드마크의 손님: 건물 밖의 신호. 자리와 종류는 서버가 주고 여기는 종류마다 그리는 법만 안다.
 * 미리 구운 장을 1초에 여덟 번 갈아 끼운다(트윈과 매 프레임 그리기가 없다). 화면 밖이면 멈추고 숨긴다. 한 바퀴는 7초다.
 */
const FPS = 8;
const LOOP = 56;
/** 이 칸 안으로 다가가면 조용히 소리가 난다. 다음 소리까지의 간격(ms) */
const HEAR = 12;
const HEAR_GAP_MS = 21_000;
const VOICE: Record<SignKind, SfxKey> = { beam: 'run_glint', bell: 'trip_ring', window: 'run_puff', ghost: 'trip_veil', spring: 'run_drip', breath: 'run_breath',
  v07: 'run_puff', v08: 'run_drip', v09: 'trip_ring', v10: 'run_glint', v11: 'trip_ring', v12: 'run_puff', v13: 'run_breath' };

/**
 * 종류마다 건물 그림에서 빛, 물, 김이 나는 자리. from은 서버가 준 칸에서 재는 칸까지, marks는 화면 방향마다(한 벌뿐이면 네 방향이 같다) 그 칸의 땅에서 잰 px다.
 * beam은 빛이 새는 틈, bell은 고리의 가운데와 층마다의 [x, y, 너비], window는 굴뚝과 창의 네 귀, ghost는 바닥과 틈의 [x, y, 너비, 높이], spring은 물자리, breath는 입 [x, y, 방향]과 지붕
 */
const PLACE: Record<SignKind, { from: readonly [number, number]; marks: readonly (readonly (readonly number[])[])[] }> = {
  v07: { from: [0, 0], marks: [[[30, -34]], [[-18, -24]], [[18, -24]], [[-18, -34]]] },
  v08: { from: [0, 0], marks: [[[1, -18]], [[-13, -17]], [[12, -17]], [[0, -18]]] },
  v09: { from: [0, 0], marks: [[[14, -27]], [[-14, -26]], [[14, -26]], [[-16, -27]]] },
  v10: { from: [0, 0], marks: [[[6, -40]], [[-12, -37]], [[12, -37]], [[-8, -40]]] },
  v11: { from: [0, 0], marks: [[[-7, -30]], [[-20, -26]], [[20, -26]], [[5, -30]]] },
  v12: { from: [0, 0], marks: [[[-8, 2]], [[-8, 1]], [[8, 1]], [[8, 2]]] },
  v13: { from: [0, 0], marks: [[[4, -24]], [[-9, -21]], [[9, -21]], [[-6, -24]]] },
  beam: { from: [-1, -3], marks: [
    [[0, -3]],
    [[-32, -19]],
    [[0, -35]],
    [[32, -19]],
  ] },
  bell: { from: [-2, -4], marks: [
    [[0, -129], [0, -1, 100], [0, -37, 84], [0, -71, 70], [0, -104, 54], [0, -136, 42]],
    [[-48, -153], [-48, -25, 100], [-48, -61, 84], [-48, -95, 70], [-48, -128, 54], [-48, -160, 42]],
    [[0, -177], [0, -49, 100], [0, -85, 84], [0, -119, 70], [0, -152, 54], [0, -184, 42]],
    [[48, -153], [48, -25, 100], [48, -61, 84], [48, -95, 70], [48, -128, 54], [48, -160, 42]],
  ] },
  window: { from: [-3, -2], marks: [
    [[-1, -63], [44, -18], [55, -23], [55, -11], [44, -6]],
    [[-16, -71], [-71, -31], [-60, -26], [-60, -14], [-71, -19]],
    [[-33, -95], [12, -50], [23, -55], [23, -43], [12, -38]],
    [[48, -87], [-7, -47], [4, -42], [4, -30], [-7, -35]],
  ] },
  ghost: { from: [-6, -5], marks: [
    [[16, 87], [12, 59, 22, 28], [48, 81, 30, 24]],
    [[-80, 55], [-76, 27, 22, 28], [-112, 49, 30, 24]],
    [[-100, -51], [-83, -61, 20, 30], [-111, -75, 18, 26]],
    [[164, -19], [147, -29, 20, 30], [175, -43, 18, 26]],
  ] },
  spring: { from: [3, 3], marks: [
    [[0, 0]],
  ] },
  breath: { from: [-1, -3], marks: [
    [[-8, -51, -1], [0, -53]],
    [[-24, -67, 1], [-32, -69]],
    [[-8, -83, -1], [0, -85]],
    [[50, -5, 1], [32, -69]],
  ] },
};

type Sign = Signs['signs'][number];

interface Part {
  image: Phaser.GameObjects.Image;
  /** 한 바퀴의 몇째 박자(0~LOOP-1)에 보일 장. 음수면 숨긴다 */
  frame(beat: number): number;
  /** 스스로 빛나는 것: 밤에는 어둠 위에 둔다 */
  glow: boolean;
  depth: number;
}

interface Host {
  scene: Phaser.Scene;
  here(): { x: number; y: number };
  lift(x: number, y: number): number;
  /** 그 칸의 건물이 지금 그려진 깊이. 건물이 없으면 undefined */
  over(x: number, y: number): number | undefined;
  /** 밤을 덮는 막이 떠 있으면 그 위의 깊이 */
  dark(): number | undefined;
}

/** 한 층이 켜져 있는 두 초: 켜지고, 오래 밝고, 스러진다 */
const TIER = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 0];

export class GuestSigns {
  private list: { sign: Sign; parts: Part[]; at: { x: number; y: number }; heard: number }[] = [];
  private timer?: Phaser.Time.TimerEvent;
  private beat = 0;
  private revision = 0;
  private keys = new Set<string>();

  constructor(private readonly host: Host) {}

  enter(signs: readonly Sign[]) {
    this.leave();
    if (!signs.length) return;
    this.list = signs.filter((sign) => isSignKind(sign.kind)).map((sign) => ({ sign, parts: [], at: { x: 0, y: 0 }, heard: -Infinity }));
    this.timer = this.host.scene.time.addEvent({ delay: 1000 / FPS, loop: true, callback: () => this.tick() });
    void this.relayout();
  }

  leave() {
    this.revision++;
    this.timer?.remove();
    this.timer = undefined;
    for (const one of this.list) for (const part of one.parts) part.image.destroy();
    this.list = [];
    for (const key of this.keys) this.host.scene.textures.remove(key);
    this.keys.clear();
  }

  /** 화면을 돌린 뒤: 그 방향의 자리로 다시 놓는다 */
  async relayout() {
    const revision = ++this.revision;
    const { scene } = this.host;
    for (const one of this.list) {
      for (const part of one.parts) part.image.destroy();
      one.parts = [];
      const { sign } = one;
      const { from, marks: turns } = PLACE[sign.kind];
      const [tx, ty] = [sign.x + from[0], sign.y + from[1]];
      const c = tileCenter(tx, ty);
      const at = (one.at = { x: Math.round(c.x), y: Math.round(c.y - this.host.lift(tx, ty)) });
      const turn = viewTurn();
      const marks = turns[turn] ?? turns[0];
      const depth = (this.host.over(tx, ty) ?? depthOf(tx, ty)) + 0.05;
      const alive = () => revision === this.revision;
      const sheet = async (name: string, w: number, h: number, n: number, plot: PlotRef) => {
        const made = await bakeSheet(scene, name, w, h, n, plot, alive);
        if (made) this.keys.add(made.key);
        return alive() ? made : null;
      };
      const add = (made: Sheet, [x, y]: readonly number[], ox: number, oy: number, over = 0, glow = true, frame: Part['frame'] = (beat) => beat % made.n) => {
        const image = scene.add.image(at.x + x, at.y + y, made.key, 0).setOrigin(ox / made.w, oy / made.h).setDepth(over === -1 ? 0.71 : depth + over).setVisible(false);
        const part: Part = { image, frame, glow: glow && over !== -1, depth: image.depth };
        one.parts.push(part);
        return part;
      };
      if (sign.kind === 'beam') {
        const made = await sheet('beam', BEAM_W, BEAM_H, LOOP, ['beam']);
        if (made) for (const mark of marks) add(made, mark, BEAM_W / 2, BEAM_H - 4);
      } else if (sign.kind === 'bell') {
        const [top, ...tiers] = marks;
        for (const [i, tier] of tiers.entries()) {
          const w = Math.round(tier[2] / 2) * 2;
          const made = await sheet(`storey-${w}`, w, 24 + w / 4, 4, ['storey', w]);
          if (!made) return;
          // 한 번에 한 층씩, 아래에서 위로
          add(made, tier, w / 2, 6, 0, true, (beat) => {
            const p = beat - 8 - i * 6;
            return p >= 0 && p < 16 ? TIER[p] : -1;
          });
        }
        const made = await sheet('ring', RING_W, RING_H, LOOP, ['ring']);
        if (made) add(made, top, RING_W / 2, RING_H / 2, 0.02);
      } else if (sign.kind === 'window') {
        const [stack, ...poly] = marks;
        const x = Math.round(poly.reduce((sum, p) => sum + p[0], 0) / poly.length), y = Math.round(poly.reduce((sum, p) => sum + p[1], 0) / poly.length);
        const lit = await sheet(`pane-${turn}`, PANE, PANE, LOOP / 4, ['pane', poly.map((p) => [p[0] - x, p[1] - y])]);
        if (lit) add(lit, [x, y], PANE / 2, PANE / 2, 0, true, (beat) => beat >> 2);
        const smoke = await sheet('puff', PUFF_W, PUFF_H, LOOP, ['puff']);
        if (smoke) add(smoke, stack, PUFF_W / 2, PUFF_H - 5, 0.02, false);
      } else if (sign.kind === 'ghost') {
        const [ground, ...gaps] = marks;
        const wash = await sheet('pool-blue', POOL_W, POOL_H, LOOP / 4, ['pool', 0x8cf0ff, 0x2f7dff]);
        if (wash) add(wash, ground, POOL_W / 2, POOL_H / 2, -1, false, (beat) => beat >> 2);
        for (const [x, y, w, h] of gaps) {
          const made = await sheet(`flame-${w}-${h}`, w, h + 14, LOOP, ['flame', w, h]);
          if (!made) return;
          add(made, [x, y], w / 2, h / 2 + 13);
        }
      } else if (sign.kind === 'spring') {
        const made = await sheet('jet', JET_W, JET_H, LOOP, ['jet']);
        if (made) for (const mark of marks) add(made, mark, JET_W / 2, JET_H - 20, 0, false);
      } else if (sign.kind === 'breath') {
        const [mouth, roof] = marks;
        const over = await sheet('veil', VEIL_W, VEIL_H, LOOP, ['veil']);
        if (over && roof) add(over, roof, VEIL_W / 2, VEIL_H - 20, 0.02);
        const made = await sheet('mist', MIST_W, MIST_H, LOOP, ['mist']);
        if (made) {
          const flip = (mouth[2] ?? -1) > 0;
          add(made, mouth, flip ? 28 : MIST_W - 28, 28, 0, false).image.setFlipX(flip);
        }
      } else {
        const made = await sheet(sign.kind, 48, 40, LOOP, [sign.kind]);
        if (made) {
          const part = add(made, marks[0], 24, 20);
          const front = this.host.over(tx, ty - 1) ?? this.host.over(tx - 1, ty);
          if (front !== undefined) part.depth = Math.max(part.depth, front + .05);
          part.image.setScale(sign.kind === 'v08' ? .65 : .8);
        }
      }
      if (!alive()) return;
    }
    this.show();
  }

  private tick() {
    this.beat = (this.beat + 1) % LOOP;
    this.show();
  }

  private show() {
    const view = this.host.scene.cameras.main.worldView;
    const me = this.host.here();
    for (const one of this.list) {
      const { x, y } = one.at;
      const seen = x > view.x - 180 && x < view.right + 180 && y > view.y - 120 && y < view.bottom + 280;
      const dark = seen ? this.host.dark() : undefined;
      for (const { image, frame, glow, depth } of one.parts) {
        const at = seen ? frame(this.beat) : -1;
        if (image.visible !== at >= 0) image.setVisible(at >= 0);
        if (at < 0) continue;
        if (image.frame.name !== String(at)) image.setFrame(at);
        const z = glow && dark !== undefined ? dark : depth;
        if (image.depth !== z) image.setDepth(z);
      }
      const now = performance.now();
      if (seen && this.beat === 4 && now - one.heard > HEAR_GAP_MS && Math.max(Math.abs(me.x - one.sign.x), Math.abs(me.y - one.sign.y)) <= HEAR) {
        one.heard = now;
        sound.play(VOICE[one.sign.kind], { at: one.sign, who: 'guest-sign' });
      }
    }
  }
}
