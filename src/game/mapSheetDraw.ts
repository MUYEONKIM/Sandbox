import Phaser from 'phaser';

type Image = Phaser.GameObjects.Image;
type Batch = Phaser.Renderer.WebGL.RenderNodes.BatchHandlerQuad;
const { fround } = Math;

/** 같은 장이 깊이 순서로 이어지는 동안만 묶는다. 움직이는 그림이나 반투명해진 그림이 끼면 바로 끊는다. */
export function sheetDraw(scene: Phaser.Scene, texture: Phaser.Textures.Texture) {
  const cameras = scene.cameras;
  const normal = cameras.getVisibleChildren;
  const runs: SheetRun[] = [];
  // Phaser가 매 프레임 만드는 카메라용 목록에만 묶음을 넣는다. 입력과 깊이 정렬에 쓰는 장면 목록은 그대로 둔다.
  cameras.getVisibleChildren = function (children, camera) {
    if (camera !== this.main || scene.game.renderer.type !== Phaser.WEBGL) return normal.call(this, children, camera);
    const result: Phaser.GameObjects.GameObject[] = [];
    let count = 0;
    let run: SheetRun | undefined;
    for (const child of children) {
      if (!child.willRender(camera)) continue;
      const image = child as Image;
      if (image.texture !== texture || image.rotation || image.scaleX !== 1 || image.scaleY !== 1 || image.isCropped ||
          image.flipY || image.alpha !== 1 || image.alphaTopLeft !== 1 || image.alphaBottomLeft !== 1 ||
          image.alphaTopRight !== 1 || image.alphaBottomRight !== 1 || image.isTinted || image.blendMode !== Phaser.BlendModes.NORMAL ||
          image.scrollFactorX !== 1 || image.scrollFactorY !== 1 || image.vertexRoundMode !== 'safeAuto') {
        run = undefined;
        result.push(child);
        continue;
      }
      if (!run) {
        run = runs[count] ??= new SheetRun(scene, 'SheetRun');
        count++;
        run.images.length = 0;
        result.push(run);
      }
      run.images.push(image);
    }
    return result;
  };
  return () => {
    cameras.getVisibleChildren = normal;
    for (const run of runs) run.destroy();
  };
}

/**
 * 첫 조각은 Phaser로 그려서 텍스처 번호와 그리기 상태를 정한다.
 * 이후는 BatchHandlerQuad.batch와 같은 순서(왼쪽 아래, 왼쪽 위, 오른쪽 아래, 오른쪽 위)로 바로 잇는다.
 * 버퍼가 차거나 형식이 다르면 Phaser에 돌려보낸다.
 */
class SheetRun extends Phaser.GameObjects.GameObject {
  readonly images: Image[] = [];
  readonly blendMode = Phaser.BlendModes.NORMAL;

  override renderWebGLStep(renderer: Phaser.Renderer.WebGL.WebGLRenderer, _child: Phaser.GameObjects.GameObject,
    context: Phaser.Renderer.WebGL.DrawingContext, parent?: Phaser.GameObjects.Components.TransformMatrix, step?: number) {
    const camera = context.camera;
    const matrix = camera?.getViewMatrix(!context.useCanvas).matrix;
    const batch = (this.images[0].defaultRenderNodes as { BatchHandler: Batch }).BatchHandler;
    for (let k = 0; k < this.images.length; k++) {
      const image = this.images[k];
      if (!k || !camera || !matrix || matrix[1] || matrix[2] || step || parent || batch.floatsPerInstance !== 28 ||
          !batch.instanceCount || batch.instanceCount + 1 >= batch.instancesPerBatch) {
        image.renderWebGLStep(renderer, image, context, parent, step);
        continue;
      }
      const frame = image.frame;
      camera.addToRenderList(image);
      // quickImage와 같은 반올림. 뒤집힌 그림은 왼쪽과 오른쪽 꼭짓점이 맞바뀐다.
      const sx = image.flipX ? -matrix[0] : matrix[0], sy = matrix[3];
      const x = fround(fround(image.x) * matrix[0] + matrix[4]), y = fround(fround(image.y) * sy + matrix[5]);
      const px = image.flipX ? image.displayOriginX - frame.cutWidth : -image.displayOriginX;
      const py = -image.displayOriginY;
      let l = fround(x + px * sx), r = fround(x + (px + frame.cutWidth) * sx);
      let t = fround(y + py * sy), b = fround(y + (py + frame.cutHeight) * sy);
      if (sx === 1 && sy === 1 && camera.roundPixels) {
        l = Math.round(l); r = Math.round(r); t = Math.round(t); b = Math.round(b);
      }
      const buffer = batch.vertexBufferLayout.buffer, f = buffer.viewF32!, u = buffer.viewU32!;
      const i = batch.instanceCount * 28;
      const id = f[i - 28 + 4];
      f[i] = l; f[i + 1] = b; f[i + 2] = frame.u0; f[i + 3] = frame.v1;
      f[i + 7] = l; f[i + 8] = t; f[i + 9] = frame.u0; f[i + 10] = frame.v0;
      f[i + 14] = r; f[i + 15] = b; f[i + 16] = frame.u1; f[i + 17] = frame.v1;
      f[i + 21] = r; f[i + 22] = t; f[i + 23] = frame.u1; f[i + 24] = frame.v0;
      for (let j = i + 4; j < i + 28; j += 7) {
        f[j] = id;
        u[j + 1] = 0;
        u[j + 2] = 0xffffffff;
      }
      batch.instanceCount++;
      batch.currentBatchEntry.count++;
    }
  }
}
