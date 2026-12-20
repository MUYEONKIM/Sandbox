import type Phaser from 'phaser';
import { worldRect } from '../art/ground';
import { outlandFog, type OutlandFrame, paintOutlandSteps } from '../art/outlandArt';
import { generateMap } from './map';
import { hillMap, hillSize, isHillMap, type HillMapId } from './hillMaps';
import { type FloorBaker, removeFloorTexture } from './interiorTurn';
import { hillView } from './terrain';

/** 맵을 보여 준 뒤에 다 구워진 바깥 땅이 나타나는 시간(ms) */
const FOG_LIFT_MS = 700;

/** 맵 바깥의 땅(outland.ts) 그림 한 장을 바닥 밑에 깐다. 방향마다 한 장이고, 떠난 맵의 것은 지금 방향 한 장만 남긴다. */
export class OutlandLayer {
  readonly image: Phaser.GameObjects.Image;
  private shown: HillMapId | null = null;
  /** 지금 깔려 있는 텍스처 이름(없으면 빈 글자) */
  get showing() {
    return this.shown ? this.image.texture.key : '';
  }
  /** 그림을 남겨 둔 맵(가장 최근 것부터) */
  private kept: HillMapId[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
    /** 맵 틀에서 카메라가 더 나가는 만큼(px) */
    private readonly pad: { x: number; y: number },
  ) {
    this.image = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(depth).setVisible(false);
  }

  /** 바깥 땅이 있는 맵이면 그 자료 */
  of(id: string) {
    return isHillMap(id) ? (hillMap(id).outland ?? null) : null;
  }

  /** 카메라 바탕색(그림의 가장자리와 같은 안개색). 바깥 땅이 없는 맵이면 null */
  fog(id: string, snow: boolean) {
    const out = this.of(id);
    return out && outlandFog(out, snow);
  }

  key(id: string, r: number) {
    return `outland-${id}-r${r}`;
  }

  /** 그 방향 그림이 있는지. 바깥 땅이 없는 맵이면 늘 true */
  ready(id: string, r: number) {
    return !this.of(id) || this.scene.textures.exists(this.key(id, r));
  }

  /** 그 방향 그림이 있으면 true. 없으면 굽기 줄에 넣고(urgent면 맨 앞) false */
  want(baker: FloorBaker, id: string, r: number, snow: boolean, urgent: boolean) {
    if (!isHillMap(id) || this.ready(id, r)) return true;
    return baker.wantKey(id, r, this.key(id, r), () => this.job(id, r, snow), urgent);
  }

  /** 카메라가 갈 수 있는 범위. 큰 화면(2560 × 1440)에서는 배율 1에 보이는 만큼 넓힌다. 그보다 큰 화면의 바깥은 안개색 바탕이다. */
  private frame(id: HillMapId): OutlandFrame {
    const rect = worldRect(hillSize(hillMap(id)));
    const { width: screenW, height: screenH } = this.scene.scale;
    const width = Math.ceil(Math.max(rect.width + this.pad.x * 2, Math.min(screenW, 2560)) / 2) * 2;
    const height = Math.ceil(Math.max(rect.height + this.pad.y * 2, Math.min(screenH, 1440)) / 2) * 2;
    return { left: Math.round(rect.left + rect.width / 2 - width / 2), top: Math.round(rect.height / 2 - height / 2), width, height };
  }

  /** 그 방향 그림을 나눠 굽는 일(FloorBaker). 맵에 들어가는 프레임에 네 방향을 줄에 넣으므로 셈은 굽기 시작할 때 한다. */
  *job(id: HillMapId, r: number, snow: boolean): Generator<void, HTMLCanvasElement, void> {
    const data = hillMap(id);
    return yield* paintOutlandSteps(data, data.outland!, hillView(generateMap(id).hill!, r), this.frame(id), snow);
  }

  /** 맵에 들어왔거나 방향이 바뀌었거나 그림이 다 구워졌을 때: 있으면 깔고, 없으면 숨긴다(안개색 바탕이 보임). late면 안개가 걷히듯 나타난다. */
  show(id: string, r: number, late = false) {
    this.scene.tweens.killTweensOf(this.image);
    this.image.setAlpha(1);
    const key = this.key(id, r);
    const on = this.of(id) !== null && isHillMap(id) && this.scene.textures.exists(key);
    this.shown = on ? (id as HillMapId) : null;
    this.image.setVisible(on);
    if (!on || !isHillMap(id)) return;
    const { left, top } = this.frame(id);
    const { width, height } = this.scene.textures.get(key).getSourceImage();
    // 화면 크기가 바뀌기 전에 구운 그림도 가운데가 같다.
    const now = this.frame(id);
    this.image.setTexture(key).setPosition(left + (now.width - width) / 2, top + (now.height - height) / 2);
    if (late) this.scene.tweens.add({ targets: this.image.setAlpha(0), alpha: 1, duration: FOG_LIFT_MS });
  }

  /** 맵을 떠날 때: 이 맵의 그림은 지금 방향 한 장만 두고, 그 앞 맵의 것은 지운다. */
  leave(id: string, r: number) {
    this.scene.tweens.killTweensOf(this.image);
    this.image.setVisible(false).setTexture('__DEFAULT');
    this.shown = null;
    if (!this.of(id) || !isHillMap(id)) return;
    for (let k = 0; k < 4; k++) if (k !== r) removeFloorTexture(this.scene.textures, this.key(id, k));
    this.kept = [id, ...this.kept.filter((other) => other !== id)];
    for (const old of this.kept.splice(1)) for (let k = 0; k < 4; k++) removeFloorTexture(this.scene.textures, this.key(old, k));
  }

  /** 도는 애니메이션이 비틀 그림(없으면 null) */
  get turning() {
    return this.shown ? this.image : null;
  }
}
