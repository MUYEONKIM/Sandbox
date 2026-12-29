import type Phaser from 'phaser';
import { depthOf, gridToWorld } from '../../iso';
import type { RunFx, Shine } from '../runProps';
import type { RunHost } from '../runTrip';
import type { RunCell as Cell } from '../runMaps';

/**
 * 보물상자가 눈에 띄게(2026-12-30): 상자를 키우고, 바닥에 금빛이 고이고, 옅은 빛기둥과 반짝임이 돈다. 앞을 덮는 소품은 비치고, 모두 화면 밖이면 가장자리의 화살촉이 가리킨다.
 * 어느 것이 진짜인지는 알려 주지 않는다: 고를 수 있는 것은 모두 똑같이 빛나고, 숨은 것은 드러난 뒤에만 빛난다(Trick.lit).
 */

/** 맵에 선 상자를 이만큼 키운다 */
export const CHEST_BIG = 1.5;
/** 다른 물건이 덮으면 안 되는 자리: 상자의 가운데(칸의 땅 가운데에서 잰 px) */
const KEEP = { w: 26, up: 26, h: 32 };
/** 화살촉이 도는 화면 안쪽 테두리(화면의 몫). 위는 체력, 아래는 단추를 비운다 */
const EDGE = { x: 0.07, top: 0.24, bottom: 0.23 };
/** 상자가 이만큼(px) 안으로 들어와야 보이는 것이다 */
const SEEN = 12;
const DEPTH_ARROW = 50_004;

export class Treasure {
  private readonly shines: (Shine | null)[];
  private readonly lit: boolean[];
  private arrow: Phaser.GameObjects.Image | null = null;
  private last = '';

  constructor(
    private readonly host: RunHost,
    private readonly fx: RunFx,
    private readonly at: readonly Cell[],
    private readonly pool: boolean,
  ) {
    this.shines = at.map(() => null);
    this.lit = at.map(() => false);
    host.keepClear(() => at.filter((cell, i) => this.lit[i] && host.prop(...cell)?.images().length).map((cell) => {
      const { x, y } = this.foot(cell);
      return { x: Math.round(x) - KEEP.w / 2, y: Math.round(y) - KEEP.up, w: KEEP.w, h: KEEP.h, depth: depthOf(...cell) };
    }));
  }

  private foot([x, y]: Cell) {
    const at = gridToWorld(x + 0.5, y + 0.5);
    at.y -= this.host.world().groundLift(x, y);
    return at;
  }

  /** 빛나는 상자들의 가운데(칸, 소수). 없으면 null */
  get middle(): { x: number; y: number } | null {
    const on = this.at.filter((_, i) => this.lit[i]);
    return on.length ? { x: on.reduce((n, [x]) => n + x + 0.5, 0) / on.length, y: on.reduce((n, [, y]) => n + y + 0.5, 0) / on.length } : null;
  }

  /** 매 프레임. lit은 상자 i가 지금 빛나는지 */
  update(now: number, lit: (i: number) => boolean) {
    let changed = false;
    this.at.forEach(([x, y], i) => {
      const on = lit(i);
      if (on !== this.lit[i]) {
        this.lit[i] = on;
        changed = true;
        if (on) this.shines[i] ??= this.fx.shine(x + 0.5, y + 0.5, 1, this.pool, () => Math.min(...this.at.map((cell) => depthOf(...cell))));
        this.shines[i]?.on(on);
      }
      if (on) this.shines[i]?.turn(now);
    });
    if (changed) this.host.keepClear();
    this.point();
  }

  /** 빛나는 상자가 모두 화면 밖이면 가장 가까운 것을 가리킨다 */
  private point() {
    const cam = this.host.scene.cameras.main;
    const { x: left, y: top, width, height } = cam.worldView;
    const mid = { x: left + width / 2, y: top + height / 2 };
    let to: { x: number; y: number } | null = null;
    let least = Infinity;
    for (const [i, cell] of this.at.entries()) {
      if (!this.lit[i]) continue;
      const { x, y } = this.foot(cell);
      if (x > left + SEEN && x < left + width - SEEN && y > top + SEEN * 2 && y < top + height - SEEN) return void this.aim(null);
      const far = Math.hypot(x - mid.x, y - mid.y);
      if (far < least) [least, to] = [far, { x, y }];
    }
    if (!to) return void this.aim(null);
    const [dx, dy] = [to.x - mid.x, to.y - mid.y];
    const k = Math.min(1, (width * (0.5 - EDGE.x)) / Math.abs(dx || 1), (height * (0.5 - (dy < 0 ? EDGE.top : EDGE.bottom))) / Math.abs(dy || 1));
    this.aim({ x: mid.x + dx * k, y: mid.y + dy * k, a: Math.atan2(dy, dx), zoom: cam.zoom });
  }

  private aim(at: { x: number; y: number; a: number; zoom: number } | null) {
    const now = at ? `${Math.round(at.x * at.zoom)},${Math.round(at.y * at.zoom)},${at.a.toFixed(2)}` : '';
    if (now === this.last) return;
    this.last = now;
    if (at) (this.arrow ??= this.fx.arrow().setDepth(DEPTH_ARROW)).setPosition(at.x, at.y).setRotation(at.a).setScale(1 / at.zoom);
    this.arrow?.setVisible(!!at);
  }

  destroy() {
    this.host.keepClear(null);
  }
}
