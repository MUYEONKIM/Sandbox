import Phaser from 'phaser';

/**
 * 그림 한 장을 그리는 지름길(2026-12-26 사용자 "화면을 확대하면 안느리다. 근데 화면을 축소하면 느려진다").
 * 주택가를 축소하면 한 화면에 그림이 670장쯤이고(마당 울타리만 265장) 휴대폰에서는 장마다 드는 값이 한 프레임의 절반을 넘었다.
 * Phaser는 그림마다 행렬 셋을 만들고 곱하는데, 돌리지 않은 그림은 자리와 크기만 셈하면 된다. 셈의 차례와 반올림(Math.fround)은
 * Phaser의 TransformerImage·SubmitterQuad와 같게 두어 그려지는 점이 같다. 조건에 맞지 않는 그림은 Phaser의 원래 길로 보낸다.
 * Phaser를 올리면 node_modules/phaser/src/renderer/webgl/renderNodes의 두 파일과 다시 견준다.
 */

type Matrix = { matrix: Float32Array };
interface Context {
  camera: Phaser.Cameras.Scene2D.Camera & { getViewMatrix(composite: boolean): Matrix; addToRenderList(child: unknown): void };
  useCanvas: boolean;
}
interface Batcher {
  batch(context: Context, texture: unknown, ...rest: unknown[]): void;
}
type Quick = Phaser.GameObjects.Image & {
  _alphaTL: number;
  _alphaTR: number;
  _alphaBL: number;
  _alphaBR: number;
  tint2TopLeft: number;
  tint2TopRight: number;
  tint2BottomLeft: number;
  tint2BottomRight: number;
  lighting: boolean;
  customRenderNodes: Record<string, unknown>;
  defaultRenderNodes: Record<string, unknown>;
  willRoundVertices(camera: unknown, onlyTranslate: boolean): boolean;
};
type Draw = (renderer: unknown, image: Quick, context: Context, parent?: unknown, ...rest: unknown[]) => void;

const { fround } = Math;
const options = { multiTexturing: true, lighting: null, smoothPixelArt: false as boolean | null };

/** 색에 진하기를 붙인다(Phaser Utils.getTintAppendFloatAlpha와 같음). */
const pack = (rgb: number, alpha: number) => ((((alpha * 255) | 0) & 255) << 24) | rgb;

function quickDraw(slow: Draw): Draw {
  return (renderer, image, context, parent, ...rest) => {
    const { frame, customRenderNodes: own } = image;
    const { source } = frame;
    if (
      parent ||
      image.rotation !== 0 ||
      image.isCropped ||
      image.lighting ||
      image.scrollFactorX !== 1 ||
      image.scrollFactorY !== 1 ||
      image.tintMode !== 0 ||
      image.tint2TopLeft || image.tint2TopRight || image.tint2BottomLeft || image.tint2BottomRight ||
      frame.customPivot ||
      source.resolution !== 1 ||
      own.Submitter || own.Texturer || own.Transformer || own.BatchHandler
    ) {
      slow(renderer, image, context, parent, ...rest);
      return;
    }
    const { camera } = context;
    camera.addToRenderList(image);
    const m = camera.getViewMatrix(!context.useCanvas).matrix;
    const flipX = image.flipX ? -1 : 1;
    const flipY = image.flipY ? -1 : 1;
    const ox = image.displayOriginX;
    const oy = image.displayOriginY;
    const px = -ox + frame.x + (image.flipX ? -frame.realWidth + ox * 2 : 0);
    const py = -oy + frame.y + (image.flipY ? -frame.realHeight + oy * 2 : 0);
    const sx = fround(image.scaleX * flipX);
    const sy = fround(image.scaleY * flipY);
    const ix = fround(image.x);
    const iy = fround(image.y);
    // 보기 행렬 × (자리, 크기)
    const a = fround(sx * m[0]);
    const b = fround(sx * m[1]);
    const c = fround(sy * m[2]);
    const d = fround(sy * m[3]);
    const e = fround(ix * m[0] + iy * m[2] + m[4]);
    const f = fround(ix * m[1] + iy * m[3] + m[5]);
    const qx = px + frame.cutWidth;
    const qy = py + frame.cutHeight;
    let x0 = fround(px * a + py * c + e);
    let y0 = fround(px * b + py * d + f);
    let x1 = fround(px * a + qy * c + e);
    let y1 = fround(px * b + qy * d + f);
    let x2 = fround(qx * a + qy * c + e);
    let y2 = fround(qx * b + qy * d + f);
    let x3 = fround(qx * a + py * c + e);
    let y3 = fround(qx * b + py * d + f);
    if (image.willRoundVertices(camera, a === 1 && b === 0 && c === 0 && d === 1)) {
      x0 = Math.round(x0);
      y0 = Math.round(y0);
      x1 = Math.round(x1);
      y1 = Math.round(y1);
      x2 = Math.round(x2);
      y2 = Math.round(y2);
      x3 = Math.round(x3);
      y3 = Math.round(y3);
    }
    const smooth = image.texture.smoothPixelArt;
    options.smoothPixelArt = smooth !== null ? smooth : image.scene.sys.game.config.smoothPixelArt;
    const { u0, v0 } = frame;
    (image.defaultRenderNodes.BatchHandler as Batcher).batch(
      context,
      source.glTexture,
      x0, y0,
      x1, y1,
      x3, y3,
      x2, y2,
      u0, v0, frame.u1 - u0, frame.v1 - v0,
      0,
      pack(image.tintTopLeft, image._alphaTL),
      pack(image.tintBottomLeft, image._alphaBL),
      pack(image.tintTopRight, image._alphaTR),
      pack(image.tintBottomRight, image._alphaBR),
      options,
    );
  };
}

/** 게임을 만들기 전에 한 번 부른다. 그 뒤에 만드는 모든 Image가 지름길로 그려진다. */
export function installQuickImages() {
  const proto = Phaser.GameObjects.Image.prototype as unknown as { renderWebGL: Draw };
  proto.renderWebGL = quickDraw(proto.renderWebGL);
}
