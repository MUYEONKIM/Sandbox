import Phaser from 'phaser';

/** 이미 그리는 사람 그림의 윗부분에 빛을 보탠다. 뒤쪽 사람은 앞 가구에 가려진다. */
export function brightenBody(image: Phaser.GameObjects.Image) {
  image.setTintMode(Phaser.TintModes.OVERLAY).setTint(0xb5aa9a, 0xb5aa9a, 0x9e9798, 0x9e9798);
}
