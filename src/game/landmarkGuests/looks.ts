import type Phaser from 'phaser';
import { tileCenter } from '../../iso';
import type { Signs } from '../../net/landmarkEvents';
import { ICONS, iconSheet, iconsUrl, sparkle } from '../landmarkEvents/icons';

type Tile = { x: number; y: number };
type Look = NonNullable<Signs['looks']>[number];

interface Host {
  scene: Phaser.Scene;
  lift(x: number, y: number): number;
  /** 밤 막과 건물보다 위: 어둡거나 화면을 돌려도 찾을 수 있다 */
  depth: number;
  tell(text: string): void;
}

/** 랜드마크의 손님: 건물 앞의 살펴보기. 한 번 살펴본 자리는 떠났다 올 때까지 그 자리의 원래 일(문)로 비켜 준다 */
export class GuestLooks {
  private marks: Phaser.GameObjects.Image[] = [];
  private peeked?: Look;
  private stopped = false;

  /** bare: 신호가 없어 옅은 반짝임을 둘 자리 */
  constructor(private readonly host: Host, private readonly looks: readonly Look[], private readonly bare: readonly Tile[]) {
    if (bare.length) void this.load();
  }

  private async load() {
    const { scene } = this.host;
    if (!scene.textures.exists(ICONS)) {
      const image = new Image();
      image.src = iconsUrl();
      if (!(await image.decode().then(() => true, () => false)) || this.stopped) return;
      iconSheet(scene, image);
    }
    this.relayout();
  }

  relayout() {
    const { scene, lift, depth } = this.host;
    for (const mark of this.marks) mark.destroy();
    this.marks = scene.textures.exists(ICONS) ? this.bare.map(({ x, y }) => {
      const at = tileCenter(x, y);
      return sparkle(scene, at.x, at.y - lift(x, y), depth, true);
    }) : [];
  }

  private near(tile: Tile) {
    return this.looks.find((l) => Math.max(Math.abs(l.x - tile.x), Math.abs(l.y - tile.y)) <= 1);
  }

  hint(tile: Tile) {
    const look = this.near(tile);
    return look && look !== this.peeked ? '살펴보기' : undefined;
  }

  key(tile: Tile) {
    const look = this.near(tile);
    if (!look || look === this.peeked) return false;
    this.peeked = look;
    this.host.tell(look.text);
    return true;
  }

  step(tile: Tile) {
    if (this.peeked && this.near(tile) !== this.peeked) this.peeked = undefined;
  }

  leave() {
    this.stopped = true;
    for (const mark of this.marks) mark.destroy();
    this.marks = [];
  }
}
