import type Phaser from 'phaser';
import { LIGHT_DEPTH, nightGlow } from '../art/nightGlow';
import { depthOf, gridToWorld, viewTurn } from '../iso';
import { barnToday } from '../net/barn';
import { markPressed, type Press } from './pressMarks';

/**
 * 시작마을 축사의 문틈(2026-12-30). 벌어진 널 사이로 등불 빛이 새고 가끔 그림자가 지나간다. 오늘 들을 이야기가 남았을 때만 있다.
 * 문이 있는 벽은 네 방향 가운데 둘에서만 보이므로 맞은편 벽에도 하나 있고, 지금 보이는 벽의 것만 그리고 누른다.
 */
interface Tile { x: number; y: number }
interface Gap {
  /** 틈의 자리: 벽 선 위(격자) */
  x: number;
  y: number;
  /** 벽에서 바깥으로 */
  out: 1 | -1;
  /** 들여다보는 칸 */
  stand: Tile;
}
const GAPS: readonly Gap[] = [
  { x: 61.1, y: 21, out: 1, stand: { x: 61, y: 21 } },
  { x: 60.9, y: 16, out: -1, stand: { x: 60, y: 15 } },
];
const ID = 'plains:barn-gap';
const KEY = 'barn-gap';
/** 한 장의 크기와 틈 아래 끝의 자리(px). 빛은 왼쪽 아래로 눕는다. 벽이 오른쪽을 보면 뒤집는다 */
const [W, H] = [48, 68];
const FOOT = { x: 38, y: 46 } as const;
const TALL = 25;
/** 틈은 벽 아래 돌단 위에서 시작한다(px) */
const STEP = 11;
/** 장마다 틈에서 빛이 막힌 구간(위에서부터의 몫): 없음, 지나가는 그림자 셋 */
const FRAMES = [[0, 0], [0.55, 1], [0.12, 1], [0.4, 0.8]] as const;
/** 틈의 줄마다 옆으로 밀린 만큼과 너비(px), 위에서부터 */
const WIDE = [[1, 1], [1, 1], [0, 2], [0, 2], [0, 3], [-1, 3], [-1, 4], [-1, 4], [0, 3], [0, 4], [-1, 4], [-1, 5], [-1, 4], [-1, 4], [0, 3], [0, 3], [-1, 4], [-1, 4], [0, 3], [0, 3], [0, 2], [1, 2], [1, 2], [1, 1], [1, 1]] as const;
const PASS = [1, 2, 2, 3, 0] as const;
const PASS_MS = 130;

function art(scene: Phaser.Scene) {
  if (scene.textures.exists(KEY)) return;
  const canvas = Object.assign(document.createElement('canvas'), { width: W * FRAMES.length, height: H });
  const c = canvas.getContext('2d')!;
  const dot = (x: number, y: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, 1, 1);
  };
  FRAMES.forEach(([from, to], n) => {
    const o = n * W;
    const open = (t: number) => t < from || t > to;
    // 땅에 누운 빛: 벽에서 멀수록 넓고 옅다. 점을 걸러 찍어 도트로 옅어진다
    for (let i = 0; i < 34; i++) {
      const half = 1.4 + i * 0.17;
      const y = FOOT.y + i * 0.5;
      for (let k = -half; k <= half; k += 0.5) {
        const x = Math.round(FOOT.x - i + k * 1.4);
        const yy = Math.round(y + k * 0.7);
        const thin = i / 34 + (Math.abs(k) / half) * 0.35;
        if ((((x & 1) * 2 + (yy & 1) * 3) % 4) / 4 + 0.12 < thin) continue;
        const alpha = (n ? 0.2 : 0.5) * (1 - i / 38);
        if (x >= 0 && yy < H) {
          c.clearRect(o + x, yy, 1, 1);
          dot(o + x, yy, `rgb(255 208 112 / ${alpha})`);
        }
      }
    }
    // 틈: 위아래가 뾰족하고 가운데가 넓다. 양옆은 뜯긴 널의 어두운 결
    WIDE.forEach(([shift, wide], j) => {
      const y = FOOT.y - STEP - TALL + j;
      const x = FOOT.x + shift;
      for (const k of [-2, -1, wide, wide + 1]) if (wide > 1 || k === -1 || k === wide) dot(o + x + k, y, k === -1 || k === wide ? '#24120c' : '#5a3320');
      for (let k = 0; k < wide; k++) dot(o + x + k, y, open(j / TALL) ? (wide > 2 && k > 0 && k < wide - 1 ? '#fff0b4' : '#ffc65c') : '#4a2c18');
    });
  });
  const texture = scene.textures.addCanvas(KEY, canvas)!;
  FRAMES.forEach((_, n) => texture.add(n, 0, n * W, 0, W, H));
}

export interface BarnGapHost {
  scene: Phaser.Scene;
  here(): Tile;
  lift(x: number, y: number): number;
  walkTo(tile: Tile): void;
  root(): HTMLElement;
  cover(on: boolean): void;
  lost(): void;
}

export class BarnGap {
  private on = false;
  /** 떠났다가 돌아오면 앞의 답은 버린다 */
  private visit = 0;
  private slit?: Phaser.GameObjects.Image;
  private glows: Phaser.GameObjects.Image[] = [];
  private timer?: Phaser.Time.TimerEvent;
  private goal = false;
  private warm = false;
  private shown?: { close(): void; readonly isOpen: boolean };

  constructor(private readonly host: BarnGapHost) {}

  enter(map: string) {
    if (map !== 'plains') return;
    const visit = ++this.visit;
    void barnToday().then((left) => {
      if (!left || visit !== this.visit) return;
      this.on = true;
      this.draw();
      this.pass();
    }, () => {});
  }

  leave() {
    this.visit++;
    this.close();
    this.hide();
  }

  /** 맵 이동이 시작됐다 */
  close() {
    this.shown?.close();
    this.shown = undefined;
    this.goal = false;
  }

  private hide() {
    this.on = false;
    this.timer?.remove();
    this.slit?.destroy();
    for (const glow of this.glows) glow.destroy();
    this.slit = undefined;
    this.glows = [];
  }

  /** 지금 보이는 벽의 틈 */
  private get gap() {
    return GAPS[viewTurn() === 0 || viewTurn() === 3 ? 0 : 1];
  }

  private draw() {
    const { scene } = this.host;
    art(scene);
    this.slit = scene.add.image(0, 0, KEY, 0);
    this.glows = [nightGlow(scene, 0xffb347, 20), nightGlow(scene, 0xffa53a, 26, true)];
    this.glows[0].setAlpha(0.5);
    this.glows[1].setAlpha(0.42);
    this.relayout();
  }

  relayout() {
    if (!this.slit) return;
    const { x, y, out, stand } = this.gap;
    const at = gridToWorld(x, y);
    const next = gridToWorld(x, y + out);
    const right = next.x > at.x;
    const foot = at.y - this.host.lift(stand.x, stand.y);
    this.slit
      .setFlipX(right)
      .setOrigin((right ? W - FOOT.x - 0.5 : FOOT.x + 0.5) / W, FOOT.y / H)
      .setPosition(Math.round(at.x), Math.round(foot - 3))
      .setDepth(depthOf(stand.x, stand.y) - 1);
    this.glows[0].setPosition(at.x, foot - STEP - 14);
    this.glows[1].setPosition(at.x + (right ? 15 : -15), foot + 6).setDepth(LIGHT_DEPTH);
  }

  /** 가끔 안에서 그림자가 지나간다 */
  private pass() {
    const { time } = this.host.scene;
    let step = 0;
    const tick = () => {
      if (!this.slit) return;
      const frame = PASS[step++];
      this.slit.setFrame(frame, false, false);
      this.glows.forEach((glow, i) => glow.setAlpha((i ? 0.42 : 0.5) * (frame ? 0.45 : 1)));
      if (step === PASS.length) step = 0;
      this.timer = time.delayedCall(step ? PASS_MS : 3200 + Math.random() * 5200, tick);
    };
    this.timer = time.delayedCall(2400, tick);
  }

  private beside(tile: Tile) {
    const { stand, out } = this.gap;
    return this.on && Math.abs(tile.x - stand.x) <= 1 && (tile.y === stand.y || tile.y === stand.y + out);
  }

  near(tile: Tile): Tile | undefined {
    return this.beside(tile) ? this.gap.stand : undefined;
  }

  presses(): Press[] {
    if (!this.on || this.shown) return [];
    const { x, y, stand } = this.gap;
    return [{ id: ID, x: x - 0.5, y: y - 0.5, lift: this.host.lift(stand.x, stand.y) + STEP + TALL + 10, press: () => this.go() }];
  }

  hint() {
    return this.beside(this.host.here()) ? '엿듣기' : undefined;
  }

  key() {
    if (!this.beside(this.host.here())) return false;
    this.open();
    return true;
  }

  private go() {
    const { stand } = this.gap;
    const here = this.host.here();
    if (here.x === stand.x && here.y === stand.y) this.open();
    else {
      this.goal = true;
      this.host.walkTo(stand);
    }
  }

  /** 빛이 새는 틈을 직접 눌렀다 */
  tap(wx: number, wy: number) {
    this.goal = false;
    if (!this.on || !this.slit) return false;
    const { x, y } = this.slit;
    if (Math.abs(wx - x) > 9 || wy > y + 4 || wy < y - STEP - TALL - 6) return false;
    this.go();
    return true;
  }

  arrived(tile: Tile) {
    const goal = this.goal;
    this.goal = false;
    if (goal && this.beside(tile)) this.open();
  }

  /** 걸을 때마다: 가까이 오면 장면을 미리 받는다 */
  step({ x, y }: Tile) {
    if (!this.on || this.warm) return;
    const { stand } = this.gap;
    if (Math.max(Math.abs(x - stand.x), Math.abs(y - stand.y)) > 3) return;
    this.warm = true;
    void import('../ui/barnPeek').then(({ warmBarn }) => warmBarn()).catch(() => { this.warm = false; });
  }

  private open() {
    if (this.shown) return;
    markPressed(ID);
    const { visit } = this;
    this.shown = { close() {}, isOpen: true };
    void import('../ui/barnPeek').then(({ peekBarn }) => {
      if (visit !== this.visit) return;
      this.shown = peekBarn({
        cover: this.host.cover,
        heard: () => this.hide(),
        lost: this.host.lost,
        closed: () => { this.shown = undefined; },
      });
    }).catch(() => {
      this.shown = undefined;
      this.host.lost();
    });
  }
}
