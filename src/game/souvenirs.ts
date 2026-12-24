import type Phaser from 'phaser';
import { paintGlow, paintSparkle } from '../art/drops';
import { sprite } from '../art/sprites';
import { depthOf, tileCenter } from '../iso';
import type { SouvenirSpot } from '../net/souvenirs';
import { souvenirBook } from '../net/souvenirs';
import { SOUVENIR_SHEET, souvenirFrame } from '../souvenirDecor';
import type { Tile } from './world';

/**
 * 언덕 맵 바닥에 놓인 기념품(2026-12-24). 맵에 들어갈 때 서버에 오늘 자리를 한 번 묻고, 걸어서 그 칸에 닿으면 줍는다.
 * 실시간 메시지는 쓰지 않는다: 자리는 모두에게 같고 사람마다 따로 주우므로 남이 주워도 내 화면은 그대로다.
 * 매 프레임 하는 일은 없다(빛과 별은 트윈). 그림은 땅의 메모·골드와 같은 빛과 별을 쓴다(drops.ts).
 */
const TEXTURE = 'souvenir-ground';
const GLOW_MS = 900;
const TWINKLE_MS = 420;
const REST_MS = 900;
/** 날짜가 바뀐 뒤 이만큼 지나 다시 묻는다(ms, 모두 같은 순간에 묻지 않게 흩음) */
const DAY_SLACK_MS = 3000;
const DAY_SPREAD_MS = 20_000;
/** 오늘 자리를 받지 못했을 때 다시 묻기까지(ms) */
const RETRY_MS = 30_000;
/** 서버에 저장된 내 자리가 아직 옛것이라 거절됐을 때 다시 줍기까지(ms) */
const LATE_SAVE_MS = 300;

export interface SouvenirHost {
  /** 칸의 땅 높이(px) */
  lift(x: number, y: number): number;
  walkable(x: number, y: number): boolean;
  /** 내가 서 있는 칸 */
  here(): Tile;
  /** 내 자리를 서버에 저장한다. */
  save(): Promise<void>;
  picked(name: string, first: boolean): void;
  failed(): void;
}

interface Shown {
  spot: SouvenirSpot;
  objects: Phaser.GameObjects.Image[];
}

export class SouvenirField {
  private map: string | null = null;
  private readonly shown = new Map<string, Shown>();
  private timer = 0;
  private busy = false;
  /** 방금 줍지 못한 칸(그 칸을 떠나야 다시 묻는다) */
  private missed: string | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: SouvenirHost,
  ) {}

  /** 맵에 들어갔다. 언덕 맵이 아니면 null */
  enter(map: string | null) {
    this.leave();
    this.map = map;
    if (map) void this.refresh(map);
  }

  leave() {
    this.map = null;
    this.missed = null;
    window.clearTimeout(this.timer);
    this.clear();
  }

  private async refresh(map: string) {
    window.clearTimeout(this.timer);
    const day = await souvenirBook.today(map);
    if (this.map !== map) return;
    if (!day) {
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => void this.refresh(map), RETRY_MS);
      return;
    }
    window.clearTimeout(this.timer);
    this.clear();
    for (const spot of day.spots) this.add(spot);
    // 이 맵에 머무는 동안 한국 날짜가 바뀌면 새 자리를 받는다.
    this.timer = window.setTimeout(() => void this.refresh(map), day.left + DAY_SLACK_MS + Math.random() * DAY_SPREAD_MS);
    this.step(this.host.here());
  }

  private add(spot: SouvenirSpot) {
    const frame = souvenirFrame(spot.id);
    // 이 화면이 모르는 종류(새 배포 전의 화면)는 그리지도 줍지도 않는다.
    if (!frame) return;
    const { textures } = this.scene;
    if (!textures.exists(TEXTURE)) textures.addImage(TEXTURE, sprite(SOUVENIR_SHEET));
    if (!textures.exists('drop-sparkle')) textures.addCanvas('drop-sparkle', paintSparkle());
    if (!textures.exists('drop-glow')) textures.addCanvas('drop-glow', paintGlow());
    const [fx, fy, w, h, ax, ay] = frame;
    const texture = textures.get(TEXTURE);
    if (!texture.has(spot.id)) texture.add(spot.id, 0, fx, fy, w, h);
    const c = tileCenter(spot.x, spot.y);
    const y = c.y - this.host.lift(spot.x, spot.y);
    const depth = depthOf(spot.x, spot.y) + 0.2;
    const glow = this.scene.add.image(c.x, y, 'drop-glow').setDepth(depth - 0.05).setAlpha(0.35);
    this.scene.tweens.add({ targets: glow, alpha: 0.9, duration: GLOW_MS, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const image = this.scene.add.image(c.x, y, TEXTURE, spot.id).setOrigin(ax / w, ay / h).setDepth(depth);
    const star = this.scene.add.image(c.x, y, 'drop-sparkle').setDepth(depth + 0.1).setAlpha(0);
    const hop = () => star.setPosition(c.x + Math.round((Math.random() - 0.5) * w), y - Math.round(Math.random() * h));
    hop();
    this.scene.tweens.add({
      targets: star,
      alpha: { from: 0, to: 1 },
      scale: { from: 0.5, to: 1.15 },
      duration: TWINKLE_MS,
      yoyo: true,
      repeat: -1,
      repeatDelay: REST_MS,
      onRepeat: hop,
    });
    this.shown.set(`${spot.x},${spot.y}`, { spot, objects: [glow, image, star] });
  }

  private remove(key: string) {
    const shown = this.shown.get(key);
    if (!shown) return;
    this.scene.tweens.killTweensOf(shown.objects);
    for (const object of shown.objects) object.destroy();
    this.shown.delete(key);
  }

  private clear() {
    for (const key of [...this.shown.keys()]) this.remove(key);
  }

  /** 화면 회전(Q/E) 뒤: 새 자리에 다시 그린다. */
  relayout() {
    const spots = [...this.shown.values()].map(({ spot }) => spot);
    this.clear();
    for (const spot of spots) this.add(spot);
  }

  /** 걸어서 칸에 닿았다. 그 칸의 것을 줍는다. 누가 블록을 놓아 설 수 없게 된 칸은 옆 칸에서 줍는다. */
  step(tile: Tile) {
    if (!this.shown.size || this.busy) return;
    const key = `${tile.x},${tile.y}`;
    if (this.missed !== key) this.missed = null;
    else return;
    for (const [at, { spot }] of this.shown) {
      const near = Math.max(Math.abs(spot.x - tile.x), Math.abs(spot.y - tile.y));
      if (near === 0 || (near === 1 && !this.host.walkable(spot.x, spot.y))) {
        void this.pick(at, spot, key);
        return;
      }
    }
  }

  private async pick(at: string, spot: SouvenirSpot, from: string) {
    const map = this.map;
    if (!map) return;
    this.busy = true;
    try {
      await this.host.save();
      let result = await souvenirBook.pick(spot.x, spot.y);
      if (!result.ok && result.reason === 'not here' && this.map === map) {
        // 먼저 떠난 자리 저장이 아직 닿지 않았을 수 있다(save는 가는 중인 저장을 기다리지 않는다). 한 번만 더 한다.
        await new Promise((done) => window.setTimeout(done, LATE_SAVE_MS));
        if (this.map !== map) return;
        result = await souvenirBook.pick(spot.x, spot.y);
      }
      if (this.map !== map) return;
      if (result.ok) {
        this.remove(at);
        this.host.picked(result.item.name, result.first);
      } else if (result.reason === 'gone') {
        // 다른 기기에서 먼저 주웠거나 날짜가 바뀌었다: 서버의 지금 자리로 맞춘다.
        this.missed = from;
        await this.refresh(map);
      } else {
        this.missed = from;
        this.host.failed();
      }
    } finally {
      this.busy = false;
    }
  }
}
