import type Phaser from 'phaser';

/** 반짝임 그림이 든 장(scene.textures의 이름) */
export const ICONS = 'lm-icons';
export const iconsUrl = () => import.meta.env.BASE_URL + 'landmark-events/icons.webp';

export function iconSheet(scene: Phaser.Scene, image: HTMLImageElement) {
  if (scene.textures.exists(ICONS)) return;
  const sheet = scene.textures.addImage(ICONS, image)!;
  for (let i = 0; i < 6; i++) sheet.add(i, 0, (i % 3) * 96, Math.floor(i / 3) * 96, 96, 96);
}

/** 사건이 있는 자리의 반짝임. 지금은 살펴보기만 되는 자리면 옅다 */
export const sparkle = (scene: Phaser.Scene, x: number, y: number, depth: number, faint: boolean, frame = 0) =>
  scene.add.image(x, y - 16, ICONS, frame).setDisplaySize(16, 16).setDepth(depth).setAlpha(faint ? 0.75 : 1);
