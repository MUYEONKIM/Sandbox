import type Phaser from 'phaser';
import { farmSailsAt } from '../art/farmOutland';
import { fenceSheet } from '../art/farmSoil';
import { sprite, type SpriteName } from '../art/sprites';
import { FARM_SAILS } from './farmLand';
import { FARM_FENCE_SHEET } from './farmLayout';

/**
 * 농장 다시 디자인(2026-12-24)에서 화면에 얹는 것: 구획마다 다른 울타리 그림의 프레임과, 바깥 언덕 위 풍차의 도는 날개.
 */

/** 울타리 시트(land/fm-fences): 한 칸 32 × 40, 가로로 꾸밈 셋 × 방향 둘, 세로로 종류 다섯. 프레임 이름은 `${look}-${orient}`(orient 0 = 뒤-오른쪽 변, 1 = 뒤-왼쪽 변). */
export function farmFenceSheet(scene: Phaser.Scene) {
  if (!scene.textures.exists(FARM_FENCE_SHEET)) {
    const texture = scene.textures.addCanvas(FARM_FENCE_SHEET, fenceSheet(FARM_FENCE_SHEET as SpriteName))!;
    for (let style = 0; style < 5; style++) {
      for (let variant = 0; variant < 3; variant++) {
        for (let orient = 0; orient < 2; orient++) texture.add(`${style * 3 + variant}-${orient}`, 0, (variant * 2 + orient) * 33, style * 41, 32, 40);
      }
    }
  }
  return FARM_FENCE_SHEET;
}

/**
 * 풍차 날개: 바깥 그림(바닥 밑)에 구운 탑 위에 얹는 그림 한 장. 날개가 탑 앞에 보이는 두 방향에서만 있고, 화면에 보일 때만 프레임을 넘긴다.
 * 바깥 그림이 아직 없거나(안개색 바탕) 화면이 도는 중이면 숨긴다.
 */
export class FarmSails {
  private readonly image: Phaser.GameObjects.Image;
  private placed = -1;
  private front = false;
  private frame = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
  ) {
    const { sheet, frames, width, height } = FARM_SAILS;
    if (!scene.textures.exists(sheet)) {
      const texture = scene.textures.addImage(sheet, sprite(sheet))!;
      for (let i = 0; i < frames; i++) texture.add(String(i), 0, i * width, 0, width, height);
    }
    this.image = scene.add.image(0, 0, sheet, '0').setOrigin(0.5, 0.5).setDepth(depth).setVisible(false);
  }

  /** 매 프레임: shown은 지금 방향의 바깥 그림이 깔려 있는지, r은 보기 회전 */
  update(time: number, shown: boolean, r: number) {
    if (this.placed !== r) {
      this.placed = r;
      const at = farmSailsAt(r);
      this.front = at.front;
      this.image.setPosition(at.x, at.y);
    }
    const on = shown && this.front;
    if (this.image.visible !== on) this.image.setVisible(on);
    if (!on) return;
    // 화면 밖이면 그대로 둔다.
    const view = this.scene.cameras.main.worldView;
    const { x, y } = this.image;
    if (x + FARM_SAILS.width / 2 < view.x || x - FARM_SAILS.width / 2 > view.right || y + FARM_SAILS.height / 2 < view.y || y - FARM_SAILS.height / 2 > view.bottom) return;
    const frame = Math.floor(time / FARM_SAILS.frameMs) % FARM_SAILS.frames;
    if (frame !== this.frame) this.image.setFrame(String((this.frame = frame)));
  }

  destroy() {
    this.image.destroy();
  }
}
