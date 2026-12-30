import Phaser from 'phaser';

const KEY = 'night-glow';
/** 밤 덮개(GameScene DEPTH_DAYLIGHT) 바로 위: 어두운 풀과 돌, 손님의 몸이 이 빛에 드러난다 */
export const LIGHT_DEPTH = 50_000.1;

/** 바닥에 닿는 옅은 빛 한 장. 손님, 마지막 열매가 색과 크기만 달리해 함께 쓴다. flat이면 바닥에 누운 타원이다. */
export function nightGlow(scene: Phaser.Scene, color: number, radius: number, flat = false) {
  if (!scene.textures.exists(KEY)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
    const g = canvas.getContext('2d')!;
    const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, 'rgb(255 255 255 / 80%)');
    light.addColorStop(0.45, 'rgb(255 255 255 / 34%)');
    light.addColorStop(1, 'rgb(255 255 255 / 0%)');
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
    scene.textures.addCanvas(KEY, canvas);
  }
  return scene.add.image(0, 0, KEY).setDepth(LIGHT_DEPTH).setBlendMode(Phaser.BlendModes.ADD).setTint(color).setDisplaySize(radius * 2, flat ? radius : radius * 2);
}
