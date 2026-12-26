import Phaser from 'phaser';

/**
 * 더하는 빛 그림(2026-12-26, 휴대폰에서 주택가가 느린 것 고치기): 색에 진하기를 미리 곱하고 투명도를 1/255로 담는다.
 * 그러면 보통 그림과 같은 방식(색 + 바탕 × (1 − 투명도))으로 그려도 빛이 바탕에 그대로 더해진다. 겉모습은 더하기 방식(BlendModes.ADD)과 같다.
 * 투명도를 0으로 하면 안 된다: Phaser 셰이더(ApplyTint)가 색을 투명도로 나눴다가 다시 곱해서 빛이 모두 사라진다.
 * 더하기 방식은 그릴 때마다 그리기 묶음을 끊는다: 가로등이 여기저기 서 있는 주택가는 등마다 두 번씩 끊겨 묶음이 번화가의 두 배였다.
 */
const LIGHTS = new Set<string>();

/** 빛 그림을 텍스처로 올린다. */
export function addLight(scene: Phaser.Scene, key: string, data: ImageData): Phaser.Textures.Texture {
  const { width, height } = data;
  const { renderer } = scene.game;
  if (renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    const out = new Uint8Array(width * height * 4);
    for (let i = 0; i < out.length; i += 4) {
      const a = data.data[i + 3] / 255;
      if (!a) continue;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round(data.data[i + c] * a);
      out[i + 3] = 1;
    }
    // 이미 곱해 둔 색이라 올릴 때 투명도를 다시 곱하지 않게 한다.
    const texture = scene.textures.addGLTexture(key, renderer.createUint8ArrayTexture(out, width, height, false, true));
    if (texture) {
      LIGHTS.add(key);
      return texture;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(data, 0, 0);
  return scene.textures.addCanvas(key, canvas)!;
}

/** 빛 그림을 쓰는 이미지를 빛으로 그리게 한다(addLight로 올린 그림은 그대로 더해지고, 아니면 더하기 방식). */
export function asLight(image: Phaser.GameObjects.Image) {
  return LIGHTS.has(image.texture.key) ? image : image.setBlendMode(Phaser.BlendModes.ADD);
}
