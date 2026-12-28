import type Phaser from 'phaser';
import { gridToWorld } from '../../iso';
import type { FxHost } from '../runProps';

type Image = Phaser.GameObjects.Image;
type Pt = { x: number; y: number };

/** 한 번 그려 두고 같이 쓰는 텍스처 */
export function paint(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  scene.textures.addCanvas(key, c);
  return key;
}
/** 맵에 띄운 그림들: 화면을 돌리면 제자리에 다시 놓고, 끝나면 모두 치운다 */
export class Layer {
  protected readonly live = new Map<Image, () => void>();
  dead = false;

  constructor(readonly host: FxHost) {
    host.onTurn(() => this.live.forEach((place) => place()));
  }

  ground(x: number, y: number): Pt {
    const at = gridToWorld(x, y);
    at.y -= this.host.world().groundLift(Math.floor(x), Math.floor(y));
    return at;
  }
  /** at은 돌리는 동안 따라갈 땅 점(칸, 소수), place는 다 돈 뒤 놓는 법 */
  put(key: string, at: () => Pt, place: (image: Image) => void) {
    const image = this.host.scene.add.image(0, 0, key);
    this.live.set(image, () => place(image));
    place(image);
    this.host.turning(image, () => {
      const { x, y } = at();
      return gridToWorld(x, y);
    });
    return image;
  }
  /** 자리가 바뀐 그림을 다시 놓는다 */
  redo(image: Image) {
    this.live.get(image)?.();
  }
  /** 따로 만들어 스스로 움직이는 그림. 맵을 떠날 때 함께 치운다 */
  keep(image: Image) {
    this.live.set(image, () => undefined);
  }
  drop(image: Image) {
    if (!this.live.delete(image)) return;
    this.host.still(image);
    this.host.scene.tweens.killTweensOf(image);
    image.destroy();
  }
  tween(config: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((done) => {
      this.host.scene.tweens.add({ ...config, onComplete: () => done(), onStop: () => done() });
    });
  }
  destroy() {
    this.dead = true;
    for (const image of [...this.live.keys()]) this.drop(image);
  }
}
