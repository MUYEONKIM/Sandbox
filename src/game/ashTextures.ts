import type Phaser from 'phaser';

/** 물드는 단(마지막 단이 다 물든 것) */
export const ASH_STEPS = 6;
/** 두건 그림자(ruin/hl-marchers)의 잿빛: [이 밝기까지, r, g, b]. 맨 앞은 윤곽선 */
const GREYS = [
  [42, 21, 19, 26],
  [92, 55, 53, 58],
  [160, 73, 70, 75],
  [256, 96, 90, 94],
] as const;
/** 밝기마다의 잿빛(0xBBGGRR) */
const GREY_OF = Uint32Array.from({ length: 256 }, (_, light) => {
  const [, r, g, b] = GREYS.find(([to]) => light < to)!;
  return (b << 16) | (g << 8) | r;
});

type Part = readonly [number, number];
const nameOf = (from: string, step: number, part?: Part) => `ash-${from}-${part?.[0] ?? 0}-${step}`;
const baked = new WeakMap<Phaser.Textures.TextureManager, Set<string>>();

/**
 * from 텍스처의 빛깔을 뺀 사본의 이름. 단마다 처음 쓸 때 한 번 굽고, 다 쓰면 dropAsh로 지운다.
 * 칸 이름은 원래 것과 같다. part를 주면 그 가로띠 [y, 높이]에 든 칸만 굽는다.
 */
export function ashOf(scene: Phaser.Scene, from: string, step: number, part?: Part): string {
  const { textures } = scene;
  const name = nameOf(from, step, part);
  if (textures.exists(name)) return name;
  const source = textures.get(from);
  const { image, width, height } = source.source[0];
  const [top, tall] = part ?? [0, height];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = tall;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image as CanvasImageSource, 0, -top);
  const data = ctx.getImageData(0, 0, width, tall);
  const px = new Uint32Array(data.data.buffer);
  const k = Math.round((step / ASH_STEPS) * 256);
  const own = 256 - k;
  for (let i = 0; i < px.length; i++) {
    const c = px[i];
    if (c >>> 24 === 0) continue;
    const grey = GREY_OF[((c & 255) * 77 + ((c >> 8) & 255) * 151 + ((c >> 16) & 255) * 28) >> 8];
    // 두 빛깔(빨강과 파랑, 초록)을 한꺼번에 섞는다.
    const rb = (((c & 0xff00ff) * own + (grey & 0xff00ff) * k) / 256) & 0xff00ff;
    const mid = (((c & 0xff00) * own + (grey & 0xff00) * k) >>> 8) & 0xff00;
    px[i] = ((c & 0xff000000) | rb | mid) >>> 0;
  }
  ctx.putImageData(data, 0, 0);
  const sheet = textures.addCanvas(name, canvas)!;
  for (const id of source.getFrameNames()) {
    const frame = source.get(id);
    if (frame.cutY < top || frame.cutY + frame.cutHeight > top + tall) continue;
    sheet.add(frame.name, 0, frame.cutX, frame.cutY - top, frame.cutWidth, frame.cutHeight);
  }
  let names = baked.get(textures);
  if (!names) baked.set(textures, (names = new Set()));
  names.add(name);
  return name;
}

/** 아직 굽지 않은 단 하나를 미리 굽는다. 구웠으면 true, 다 있으면 false */
export function warmAsh(scene: Phaser.Scene, from: string, part?: Part): boolean {
  for (let step = 1; step <= ASH_STEPS; step++) {
    if (scene.textures.exists(nameOf(from, step, part))) continue;
    ashOf(scene, from, step, part);
    return true;
  }
  return false;
}

/** 구워 둔 잿빛 사본을 모두 지운다. 쓰는 그림이 없을 때 부른다. */
export function dropAsh(scene: Phaser.Scene) {
  const names = baked.get(scene.textures);
  for (const name of names ?? []) scene.textures.remove(name);
  names?.clear();
}
