import Phaser from 'phaser';

/**
 * 그림을 올릴 때 Phaser가 하는 필요 없는 일 둘을 뺀다(2026-12-30 접속 빠르게, 맵에 처음 들어갈 때의 긴 멈춤).
 * - 캔버스를 텍스처로 만들 때마다 온 픽셀을 되읽어 `imageData`, `data`, `pixels`에 둔다. 이 게임은 그 값을 쓰지 않는다
 *   (픽셀은 textures.getPixel이나 alphaMask.ts로 읽는다). 쓰려면 먼저 그 텍스처의 update()를 부른다.
 * - 확대 방식(setFilter)을 정할 때마다 같은 그림을 다시 올린다. 도트 게임이라 모든 그림이 두 번씩 올라갔다. 값 둘만 바꾼다.
 * Phaser를 올리면 node_modules/phaser/src의 textures/CanvasTexture.js, renderer/webgl/WebGLRenderer.js(setTextureFilter)와 다시 견준다.
 */
type Added = Phaser.Textures.CanvasTexture | null;
interface GlTexture {
  minFilter: number;
  magFilter: number;
}
interface Renderer {
  gl: WebGLRenderingContext;
  glTextureUnits: { units: unknown[]; bind(texture: unknown, unit: number): void };
}

/** 게임을 만들기 전에 한 번 부른다. */
export function installQuickTextures() {
  const manager = Phaser.Textures.TextureManager.prototype as unknown as { addCanvas(key: string, source: HTMLCanvasElement, skipCache?: boolean): Added };
  const addCanvas = manager.addCanvas;
  manager.addCanvas = function (key, source, skipCache) {
    // Phaser가 부르는 것과 같은 방식으로 연다. 되읽기는 텍스처를 만드는 동안만 막는다.
    const context = source.getContext('2d', { willReadFrequently: true });
    if (!context) return addCanvas.call(this, key, source, skipCache);
    context.getImageData = () => null as unknown as ImageData;
    try {
      return addCanvas.call(this, key, source, skipCache);
    } finally {
      delete (context as Partial<CanvasRenderingContext2D>).getImageData;
    }
  };

  const renderer = Phaser.Renderer.WebGL.WebGLRenderer.prototype as unknown as { setTextureFilter(texture: GlTexture, filter: number): unknown };
  renderer.setTextureFilter = function (this: Renderer, texture, filter) {
    const { gl, glTextureUnits } = this;
    const mode = filter === 0 ? gl.LINEAR : gl.NEAREST;
    const before = glTextureUnits.units[0];
    glTextureUnits.bind(texture, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mode);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mode);
    texture.minFilter = mode;
    texture.magFilter = mode;
    if (before) glTextureUnits.bind(before, 0);
    return this;
  };
}
