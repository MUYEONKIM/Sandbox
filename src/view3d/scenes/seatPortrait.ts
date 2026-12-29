import { LOOK_COLORS, LOOK_OUTLINE } from '../../art/lookPalette';

export interface SeatFrame {
  source: { image: CanvasImageSource | null };
  cutX: number;
  cutY: number;
  cutWidth: number;
  cutHeight: number;
}

// EPX는 같은 색으로 만나는 모서리만 메운다. 투명한 칸도 한 색이다.
function scale2x(src: Uint32Array, w: number, h: number) {
  const out = new Uint32Array(src.length * 4);
  for (let i = 0; i < src.length; i++) {
    const x = i % w, j = 4 * i - 2 * x;
    const a = src[i - w] ?? 0, b = x ? src[i - 1] : 0;
    const c = x + 1 < w ? src[i + 1] : 0, d = i + w < w * h ? src[i + w] : 0;
    const e = src[i], corner = a !== d && b !== c;
    out[j] = corner && a === b ? a : e;
    out[j + 1] = corner && a === c ? a : e;
    out[j + 2 * w] = corner && b === d ? b : e;
    out[j + 2 * w + 1] = corner && c === d ? c : e;
  }
  return out;
}

// 굵어질 겉선만 안쪽 색으로 미리 채운다. 직접 칠한 팔레트 색과 옷 안의 선은 건드리지 않는다.
function extendPaint(image: ImageData) {
  const { data, width: w } = image;
  const src = new Uint32Array(data.buffer), filled = src.slice();
  const rgb = (i: number) => data[4*i] * 65536 + data[4*i+1] * 256 + data[4*i+2];
  const light = (i: number) => data[4*i] + 2 * data[4*i+1] + data[4*i+2];
  for (let i = 0; i < src.length; i++) {
    if (!src[i] || LOOK_COLORS.includes(rgb(i))) continue;
    const x = i % w;
    const near = [i-w, i+w, x ? i-1 : -1, x < w-1 ? i+1 : -1];
    const outline = LOOK_OUTLINE.includes(rgb(i));
    if (near.every(j => src[j]) && !(outline && i < src.length * 20 / 34)) continue;
    for (const j of near) {
      if (!src[j] || LOOK_OUTLINE.includes(rgb(j))) continue;
      // NPC의 선은 옷감 색을 어둡게 해서 쓴다.
      if (outline || light(i) < light(j) * .6) {
        filled[i] = src[j];
        break;
      }
    }
  }
  return filled;
}

function relief(x: number, y: number) {
  const hair = y < 20;
  const u = (x - 9) / (hair ? 9 : 7), v = hair ? (y - 12) / 9 : 0;
  const z = Math.sqrt(Math.max(0, 1 - u*u - v*v));
  const light = .61*z - .52*u - .59*v;
  let tone = light > .84 ? 1.23 : light > .57 ? 1.08 : light > .25 ? .97 : light > -.1 ? .82 : .68;
  if (hair) {
    // 정수리에서 양옆으로 휘는 머릿결.
    const arc = x + u * v*v * 4.5 + .85 * Math.sin(y*.53 + u*2);
    const lock = arc / 2.2, across = lock - Math.floor(lock);
    const part = y + 2.8*u*u + .8*Math.cos(arc*2);
    if (part > 8 + 2*Math.sin(3*lock) && across < .13) tone *= .67;
    else if (part < 11 && across > .78) tone *= 1.12;
    if (part > 8.4 && part < 9.4 && across > .25) tone *= 1.16;
  } else {
    const sleeve = x - 5.4 + (y-24)*.29 + .06*(y-25)**2;
    const collar = y - 21.2 + 2.3*(u-.18)**2;
    if (collar < 0) tone *= .66;
    else if (collar < .45) tone *= 1.16;
    if (y > 22 && sleeve < 0) {
      const crease = y - 25 - .55*sleeve;
      if (Math.abs(crease) < .26 || Math.abs(crease - 3) < .23) tone *= .79;
      else if (crease < 0) tone *= 1.12;
    } else if (y > 22 && sleeve < .38) tone *= .68;
    else if (u > -.22 && u < .86) {
      const fold = y - 27.6 + 3*u + u*u;
      if (Math.abs(fold) < .26) tone *= .76;
      else if (fold > .26 && fold < .61) tone *= 1.11;
    }
  }
  return tone;
}

export function seatPortrait(frame: SeatFrame) {
  const canvas = document.createElement('canvas');
  let w = frame.cutWidth, h = frame.cutHeight;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(frame.source.image!, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
  let pixels = extendPaint(ctx.getImageData(0, 0, w, h));
  // 앉은 자세 18×34는 세 번. 큰 원본도 같은 굵기의 선으로 맞춘다.
  while (h < 34 * 8) {
    pixels = scale2x(pixels, w, h);
    w *= 2;
    h *= 2;
  }
  canvas.width = w;
  canvas.height = h;
  const image = ctx.createImageData(w, h), bytes = new Uint8ClampedArray(pixels.buffer);
  const edge = Math.round(h / 136);
  for (let i = 0; i < pixels.length; i++) {
    if (!pixels[i]) continue;
    const x = i % w, y = Math.floor(i / w), k = 4*i;
    const line = x < edge || x >= w - edge || !pixels[i-edge] || !pixels[i+edge] ||
      !pixels[i-w*edge] || !pixels[i+w*edge];
    const tone = line ? .37 : relief(x * 18 / w, y * 34 / h);
    image.data[k] = bytes[k]*tone;
    image.data[k+1] = bytes[k+1]*tone;
    image.data[k+2] = bytes[k+2]*tone + (line ? 12 : 0);
    image.data[k+3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
