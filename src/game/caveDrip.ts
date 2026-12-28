import Phaser from 'phaser';
import { behindWall, dripSpots } from '../art/stillCave';
import { gridToWorld, viewTurn } from '../iso';
import { sound } from '../sound/engine';
import type { HillMap } from './hillMaps';
import type { CaveWall } from './outland';
import { RING_FRAMES, RING_H, RING_W, rippleArt } from './starSea';
import { hillView, type Hill } from './terrain';

/**
 * 지하 강(Outland.still.cave)에 가끔 떨어지는 물방울(2026-12-28): 물방울 하나가 화면 안의 물에 떨어지고 동그란 물결이 퍼진다.
 * 물결은 미리 그려 둔 장을 바꿔 끼운다. 쉬는 동안은 시각만 견주고, 움직임을 줄인 기기에서는 아예 나오지 않는다.
 */
const REST_MS = 3200;
const REST_MORE_MS = 4200;
const FALL_MS = 420;
const FALL_HIGH = 150;
const STEP_MS = 120;
/** 강물보다 이만큼(px) 바닥이 높다(stillCave.ts RIVER) */
const LOW = 12;
/** 바깥 그림(-1) 위, 바닥(0) 아래 */
const DEPTH = -0.9;
const RIPPLE = 'cave-ripple';
const DROP = 'cave-drop';
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

function dropArt() {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 7;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (let y = 0; y < 7; y++) {
    g.fillStyle = `rgba(236,206,160,${(0.12 + y * 0.12).toFixed(2)})`;
    g.fillRect(0, y, 1, 1);
  }
  return c;
}

export class CaveDrip {
  private spots: { x: number; y: number }[] = [];
  private walls: readonly CaveWall[] = [];
  private drop: Phaser.GameObjects.Image | null = null;
  private ring: Phaser.GameObjects.Image | null = null;
  private at = 0;
  private shown = -2;
  private to = { x: 0, y: 0 };

  constructor(private readonly scene: Phaser.Scene) {}

  /** keep에 넘긴 그림은 맵을 떠날 때 부르는 쪽이 지운다. */
  enter(data: HillMap, hill: Hill, keep: (image: Phaser.GameObjects.Image) => void) {
    this.leave();
    if (!data.outland?.still?.cave || calm?.matches) return;
    const { textures, add } = this.scene;
    if (!textures.exists(DROP)) textures.addCanvas(DROP, dropArt());
    if (!textures.exists(RIPPLE)) {
      const made = textures.addCanvas(RIPPLE, rippleArt('214,176,124'))!;
      for (let f = 0; f < RING_FRAMES; f++) made.add(f, 0, f * RING_W, 0, RING_W, RING_H);
    }
    this.spots = dripSpots(hillView(hill, 0));
    this.walls = data.outland.still.cave.walls;
    this.drop = add.image(0, 0, DROP).setOrigin(0.5, 1).setDepth(DEPTH).setVisible(false);
    this.ring = add.image(0, 0, RIPPLE, 0).setDepth(DEPTH).setVisible(false);
    keep(this.drop);
    keep(this.ring);
    this.at = this.scene.time.now + 1800;
    this.shown = -2;
  }

  leave() {
    this.spots = [];
    this.drop = null;
    this.ring = null;
  }

  update(time: number) {
    const { drop, ring } = this;
    if (!drop || !ring || time < this.at) return;
    const past = time - this.at;
    if (this.shown === -2) {
      const view = this.scene.cameras.main.worldView;
      const seen = this.spots.filter(({ x, y }) => !behindWall(this.walls, viewTurn(), x, y)).map(({ x, y }) => gridToWorld(x, y)).filter(({ x, y }) => view.contains(x, y + LOW));
      const spot = seen[Math.floor(Math.random() * seen.length)];
      if (!spot) {
        this.at = time + 1500;
        return;
      }
      this.to = { x: Math.round(spot.x), y: Math.round(spot.y) + LOW };
      this.shown = -1;
      drop.setVisible(true);
    }
    if (past < FALL_MS) {
      drop.setPosition(this.to.x, Math.round(this.to.y - FALL_HIGH * (1 - (past / FALL_MS) ** 2)));
      return;
    }
    const f = Math.floor((past - FALL_MS) / STEP_MS);
    if (f === this.shown) return;
    if (this.shown === -1) {
      drop.setVisible(false);
      ring.setPosition(this.to.x, this.to.y).setVisible(true);
      sound.play('run_drip');
    }
    if (f >= RING_FRAMES) {
      ring.setVisible(false);
      this.shown = -2;
      this.at = time + REST_MS + Math.random() * REST_MORE_MS;
      return;
    }
    this.shown = f;
    ring.setFrame(f, false, false);
  }
}
