import type Phaser from 'phaser';
import { sprite } from '../art/sprites';
import { areaDepth, depthOf, gridToWorld, turnPoint, viewTurn } from '../iso';
import { FARM_SAILS } from './farmLand';
import { propArt } from './interiorTurn';

/** 목장 풍차(hills/ranch.ts buildings)의 칸과 땅 높이에서 도는 날개. 농장 바깥 풍차와 같은 그림이고, 화면에 보일 때만 프레임을 넘긴다. */
export const RANCH_MILL = { sprite: 'land/fm-mill', x: 41, y: 2, w: 3, d: 3 } as const;

export class RanchSails {
  private readonly image: Phaser.GameObjects.Image;
  private frame = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly size: number,
    /** 풍차가 선 땅의 높이(px) */
    private readonly lift: number,
  ) {
    const { sheet, frames, width, height } = FARM_SAILS;
    if (!scene.textures.exists(sheet)) {
      const texture = scene.textures.addImage(sheet, sprite(sheet))!;
      for (let i = 0; i < frames; i++) texture.add(String(i), 0, i * width, 0, width, height);
    }
    this.image = scene.add.image(0, 0, sheet, '0').setOrigin(0.5, 0.5);
    this.relayout();
  }

  /** 방향이 바뀌면 축 자리와 앞뒤를 다시 정한다. 뒤에서 보는 방향에서는 탑 뒤에서 돈다. */
  relayout() {
    const { x, y, w, d } = RANCH_MILL;
    const { name, flip } = propArt(RANCH_MILL.sprite, w, d);
    const r = viewTurn();
    const back = (4 - r) % 4;
    const a = turnPoint(x, y, r, this.size);
    const b = turnPoint(x + w, y + d, r, this.size);
    const foot = turnPoint(Math.max(a.x, b.x), Math.max(a.y, b.y), back, this.size);
    const at = gridToWorld(foot.x, foot.y);
    const behind = name.endsWith('-back');
    const mirror = name.includes('-x') !== flip ? -1 : 1;
    const dx = FARM_SAILS.hubX - FARM_SAILS.towerW / 2;
    const dy = FARM_SAILS.hubY - (FARM_SAILS.towerH - 1);
    this.image.setPosition(Math.round(at.x + (behind ? -dx : dx) * mirror), Math.round(at.y - this.lift + dy - (behind ? dx : 0)));
    this.image.setDepth(behind ? Math.min(depthOf(x, y), depthOf(x + w - 1, y), depthOf(x, y + d - 1), depthOf(x + w - 1, y + d - 1)) - 0.01 : areaDepth(x, y, w, d) + 0.01);
  }

  update(time: number, shown: boolean) {
    if (this.image.visible !== shown) this.image.setVisible(shown);
    if (!shown) return;
    const view = this.scene.cameras.main.worldView;
    const { x, y } = this.image;
    const { width, height, frameMs, frames } = FARM_SAILS;
    if (x + width / 2 < view.x || x - width / 2 > view.right || y + height / 2 < view.y || y - height / 2 > view.bottom) return;
    // 농장 바깥의 것보다 느리게 돈다.
    const frame = Math.floor(time / (frameMs * 1.6)) % frames;
    if (frame !== this.frame) this.image.setFrame(String((this.frame = frame)));
  }

  destroy() {
    this.image.destroy();
  }
}
