import type Phaser from 'phaser';
import { depthOf, gridToWorld } from '../iso';
import type { HillSpots } from './hillMaps';
import type { MobsHost } from './plainMobs';
import type { Tile, World } from './world';

/**
 * 솟는 바람(2026-12-27, HillSpots.lift): 두 칸 넓이의 자리에서 깃털과 먼지가 돌며 솟는다. 가운데로 들어가거나 네 칸 안에 멈춰 서면 짝 자리로 실려 간다.
 * 내려선 뒤에는 네 칸 밖으로 한 번 나갔다가 돌아와야 다시 탄다. 여기서는 언제 타는지와 깃털만 맡고, 옮기는 것은 plainTrip.ts와 runCell.ts가 한다.
 * 가벼움: 화면 안의 자리만 움직이고 한 자리에 그림 아홉 장이다. 움직임을 줄인 기기에서는 한 모습으로 멈춰 있다.
 */
const NEAR = 0.7;
/** 실려 가는 때(ms)와, 내려서는 소리를 내는 진행(닿기 0.06초 앞). 옮기는 쪽(plainTrip.ts, runCell.ts)이 쓴다 */
export const GLIDE_MS = 1000;
export const LAND_AT = 0.94;
/** 네 칸 안에 이만큼(ms) 멈춰 서 있으면 탄다 */
const STAND_MS = 260;
const ART = 'plain-gust';
const VIEW_MARGIN = 60;
/** 깃털 하나가 솟아 사라지기까지(ms)와 솟는 높이(px) */
const LIFE_MS = 2600;
const HIGH = 76;
const WIDE = 27;
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

type Bit = 'feather' | 'dust' | 'streak';
const BITS: readonly Bit[] = ['feather', 'streak', 'dust', 'feather', 'dust', 'streak', 'feather', 'dust', 'streak'];
const FRAMES: Readonly<Record<Bit, readonly [x: number, y: number, w: number, h: number]>> = { feather: [0, 0, 14, 8], dust: [15, 0, 3, 3], streak: [20, 0, 46, 20] };

/** 깃털, 먼지, 휘어 오르는 바람결 한 장씩 */
function draw(scene: Phaser.Scene) {
  if (scene.textures.exists(ART)) return;
  const c = document.createElement('canvas');
  c.width = 66;
  c.height = 20;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  // 깃털: 한 줄이 가로 한 줄. o 테두리, w 흰 깃, g 그늘, s 깃대
  const rows = ['.......ooooo..', '....oowwwwwwo.', '..oowwwwwwwso.', '.owwwwwssswgo.', 'owwwssswwggo..', 'ossswwgggoo...', 'osoooooo......', 'o.............'];
  const ink: Record<string, string> = { o: '#34323f', w: '#f6f2e8', g: '#b4b7c8', s: '#cfa978' };
  rows.forEach((row, y) => [...row].forEach((ch, x) => ink[ch] && ((g.fillStyle = ink[ch]), g.fillRect(x, y, 1, 1))));
  g.fillStyle = '#d2c3a6';
  g.fillRect(15, 0, 3, 3);
  g.fillStyle = '#fff3d6';
  g.fillRect(15, 0, 2, 2);
  // 바람결: 앞을 돌며 오르는 휜 획
  for (let x = 0; x < 46; x++) {
    const t = x / 45;
    const k = Math.sin(t * Math.PI) ** 0.7;
    const y = 4 + Math.sin(t * Math.PI) * 9 + (1 - t) * 5;
    g.fillStyle = `rgba(226,236,250,${(k * 0.9).toFixed(2)})`;
    g.fillRect(20 + x, Math.round(y), 1, k > 0.75 ? 2 : 1);
  }
  const texture = scene.textures.addCanvas(ART, c);
  for (const [name, [x, y, w, h]] of Object.entries(FRAMES)) texture?.add(name, 0, x, y, w, h);
}

export interface GustsHost {
  scene: Phaser.Scene;
  world: World;
  turning: MobsHost['turning'];
  still: MobsHost['still'];
}

interface Gust {
  /** 네 칸의 위쪽 귀퉁이 */
  readonly x: number;
  readonly y: number;
  to: Gust;
  readonly bits: readonly Phaser.GameObjects.Image[];
  readonly late: number;
  shown: boolean;
}

/** 그 칸이 자리의 네 칸 가운데 하나인지 */
const holds = (g: { x: number; y: number }, t: Tile) => t.x >= g.x && t.x <= g.x + 1 && t.y >= g.y && t.y <= g.y + 1;

export class PlainGusts {
  private readonly all: Gust[] = [];
  /** 지금 내가 들어 있는 자리. undefined는 아직 보지 않음 */
  private inside: Gust | null | undefined = undefined;
  /** 이 자리를 탈 수 있는지(내려선 자리는 나갔다 와야 한다) */
  private armed = false;
  private stoodAt = 0;

  constructor(
    private readonly host: GustsHost,
    pairs: NonNullable<HillSpots['lift']>,
  ) {
    draw(host.scene);
    for (const { low, high } of pairs) {
      const [a, b] = [low, high].map((at) => this.make(at));
      a.to = b;
      b.to = a;
      this.all.push(a, b);
    }
    this.redraw();
  }

  private make([x, y]: readonly [number, number]): Gust {
    const { scene } = this.host;
    const depth = depthOf(x + 1, y + 1) + 1.2;
    const bits = BITS.map((bit) => scene.add.image(0, 0, ART, bit).setDepth(depth).setVisible(false));
    for (const image of bits) this.host.turning(image, () => gridToWorld(x + 1, y + 1));
    const gust = { x, y, bits, late: (x * 37 + y * 61) % 1000, shown: false } as unknown as Gust;
    return gust;
  }

  /** 매 프레임: 깃털을 움직이고, 지금 탈 자리가 있으면 내릴 칸을 준다. at은 내 그림의 칸 자리(소수) */
  update(tile: Tile, at: Tile, moving: boolean, free: boolean): Tile | null {
    const now = this.host.scene.time.now;
    this.blow(now);
    const inside = this.all.find((g) => holds(g, tile)) ?? null;
    if (inside !== this.inside) {
      this.armed = this.inside !== undefined;
      this.inside = inside;
      this.stoodAt = now;
      if (inside && this.armed) this.puff(at);
    }
    if (moving) this.stoodAt = now;
    if (!inside || !this.armed || !free) return null;
    const far = Math.hypot(at.x + 0.5 - (inside.x + 1), at.y + 0.5 - (inside.y + 1));
    if (far >= NEAR && now - this.stoodAt < STAND_MS) return null;
    return this.landing(inside.to, { x: tile.x - inside.x, y: tile.y - inside.y });
  }

  /** 짝 자리의 네 칸 가운데 같은 쪽 칸. 막혔으면 다른 칸 */
  private landing(to: Gust, side: Tile): Tile | null {
    const { world } = this.host;
    const cells = [side, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: 0 }].map((d) => ({ x: to.x + d.x, y: to.y + d.y }));
    const cell = cells.find((t) => world.isWalkable(t.x, t.y));
    if (!cell) return null;
    this.inside = to;
    this.armed = false;
    return cell;
  }

  /** 가장자리를 스칠 때 이는 먼지 */
  private puff(at: Tile) {
    if (calm?.matches) return;
    const { scene, world } = this.host;
    const c = gridToWorld(at.x + 0.5, at.y + 0.5);
    const y = c.y - world.groundLift(Math.round(at.x), Math.round(at.y));
    for (let i = 0; i < 4; i++) {
      const bit = scene.add.image(c.x + (i - 1.5) * 6, y - 1 - (i % 2) * 2, ART, 'dust').setDepth(depthOf(at.x, at.y) + 1.1).setAlpha(0.9);
      scene.tweens.add({ targets: bit, x: bit.x + (i - 1.5) * 5, y: bit.y - 12 - i * 3, alpha: 0, duration: 520 + i * 60, ease: 'Sine.easeOut', onComplete: () => bit.destroy() });
    }
  }

  private blow(now: number, force = false) {
    const view = this.host.scene.cameras.main.worldView;
    for (const gust of this.all) {
      const c = gridToWorld(gust.x + 1, gust.y + 1);
      const y = c.y - this.host.world.groundLift(gust.x, gust.y);
      const shown = c.x > view.x - VIEW_MARGIN && c.x < view.right + VIEW_MARGIN && y > view.y - VIEW_MARGIN && y < view.bottom + VIEW_MARGIN + HIGH;
      const fresh = shown !== gust.shown;
      if (fresh) for (const bit of gust.bits) bit.setVisible(shown);
      gust.shown = shown;
      if (!shown || (calm?.matches && !fresh && !force)) continue;
      const time = calm?.matches ? 0 : now + gust.late;
      gust.bits.forEach((bit, i) => {
        const k = (time / LIFE_MS + i / BITS.length) % 1;
        const turn = i * 2.4 + (time / LIFE_MS) * Math.PI * 2 * 1.5;
        const wide = WIDE * (1 - k * 0.55);
        const side = Math.cos(turn);
        const alpha = Math.min(1, k * 6, (1 - k) * 2.4);
        // 바람결은 돌지 않고 가운데를 감아 오르며 좁아진다.
        if (BITS[i] === 'streak') {
          bit.setPosition(c.x, Math.round(y + 4 - HIGH * 0.92 * k)).setScale(1.15 - k * 0.6, 1 - k * 0.45).setAlpha(alpha * 0.75);
          return;
        }
        bit.setPosition(Math.round(c.x + side * wide), Math.round(y - 2 + Math.sin(turn) * wide * 0.5 - HIGH * k ** 1.15)).setAlpha(alpha);
        // 돌며 앞을 지날 때와 뒤를 지날 때 다른 쪽을 본다.
        const back = Math.sin(turn) < 0;
        if (bit.flipX !== back) bit.setFlipX(back);
      });
    }
  }

  redraw() {
    for (const { x, y, bits } of this.all) for (const bit of bits) bit.setDepth(depthOf(x + 1, y + 1) + 1.2);
    this.blow(this.host.scene.time.now, true);
  }

  /** 개발 서버에서 재 볼 때 */
  get debug() {
    return { inside: this.inside && [this.inside.x, this.inside.y], armed: this.armed, shown: this.all.filter(({ shown }) => shown).length };
  }

  destroy() {
    for (const { bits } of this.all) {
      for (const bit of bits) {
        this.host.still(bit);
        bit.destroy();
      }
    }
    this.all.length = 0;
  }
}
