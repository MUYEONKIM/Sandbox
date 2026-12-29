import { LOOK_COLORS, LOOK_OUTLINE, LOOK_SKIN_RAMPS } from '../../art/lookPalette';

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

function pigment(rgb: number) {
  const r = rgb >> 16, g = rgb >> 8 & 255, b = rgb & 255;
  const peak = Math.max(r, g, b);
  const hue = Math.atan2(Math.sqrt(3) * (g - b), 2*r - g - b);
  const saturation = 1 - Math.min(r, g, b) / (peak || 1);
  const index = LOOK_COLORS.indexOf(rgb);
  const ramp = index > 0 ? Math.floor((index - 1) / 3) : -1;
  // NPC의 피부는 꾸밈 팔레트 밖에 있다.
  const skin = ramp >= 0 ? ramp < LOOK_SKIN_RAMPS :
    r > 140 && hue > .1 && hue < .5 && saturation > .2 && saturation < .56;
  return { rgb, hue, saturation, ramp, skin };
}

type Pigment = ReturnType<typeof pigment>;

function sameDye(a: Pigment, b: Pigment) {
  if (a.skin || b.skin) return false;
  if (a.ramp >= 0 && a.ramp === b.ramp) return true;
  if (Math.min(a.saturation, b.saturation) < .19) return Math.max(a.saturation, b.saturation) < .19;
  return Math.cos(a.hue - b.hue) >= Math.cos(Math.PI / 15) && Math.abs(a.saturation - b.saturation) < .34;
}

// 머리와 옷은 따로, 같은 계열에서 가장 많이 칠한 색을 남긴다.
function dyes(colors: Int32Array) {
  const counts = new Map<number, number>();
  for (const color of colors) {
    if (color < 0 || color === 0x222034 || LOOK_OUTLINE.includes(color)) continue;
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  const groups: Pigment[] = [];
  const palette = new Map<number, Pigment>();
  for (const [color] of [...counts].sort((a,b) => b[1] - a[1])) {
    const ink = pigment(color);
    const group = groups.find(other => sameDye(ink, other));
    if (!group) groups.push(ink);
    palette.set(color, group ?? ink);
  }
  return palette;
}

function basePaint({ data, width: w, height: h }: ImageData) {
  const colors = new Int32Array(w*h);
  for (let i = 0; i < colors.length; i++) {
    const k = i*4;
    colors[i] = data[k+3] ? data[k]*65536 + data[k+1]*256 + data[k+2] : -1;
  }
  const neck = Math.round(h*20/34) * w;
  const hair = dyes(colors.subarray(0, neck)), clothes = dyes(colors.subarray(neck));
  const paint = Array.from(colors, (c, i) => (i < neck ? hair : clothes).get(c));
  const offsets = [-w, w, -1, 1, -w-1, -w+1, w-1, w+1];
  const near = (i: number) => offsets.map(d => i+d).filter(j =>
    j >= 0 && j < colors.length && Math.abs(j%w - i%w) <= 1);
  const matching = (i: number) => near(i).filter(j => paint[j] === paint[i]);
  for (let i = 0; i < colors.length; i++) {
    if (colors[i] < 0 || paint[i]?.skin) continue;
    const ink = paint[i];
    const same = ink ? matching(i) : [];
    let rgb = ink?.rgb ?? colors[i], shade = 1;
    // 겉선과 외딴 한두 점만 이웃색으로 채운다. 연결된 무늬는 남긴다.
    if (!same.length || (same.length === 1 && matching(same[0]).length === 1)) {
      const around = near(i);
      const votes = new Map<Pigment, number>();
      for (const j of around) {
        const other = paint[j];
        if (other && other !== ink) votes.set(other, (votes.get(other) ?? 0) + 1);
      }
      rgb = [...votes].sort((a,b) => b[1] - a[1])[0]?.[0].rgb ?? rgb;
      if (!ink && i < neck && around.length === 8 && around.every(j => colors[j] >= 0)) shade = .92;
    }
    data[4*i] = (rgb >> 16) * shade;
    data[4*i+1] = (rgb >> 8 & 255) * shade;
    data[4*i+2] = (rgb & 255) * shade;
  }
  return new Uint32Array(data.buffer);
}

function relief(x: number, y: number) {
  const hair = y < 20;
  const u = (x - 9) / (hair ? 9 : 7), v = hair ? (y - 12) / 9 : 0;
  const z = Math.sqrt(Math.max(0, 1 - u*u - v*v));
  const light = .61*z - .52*u - .59*v;
  let tone = light > .84 ? 1.23 : light > .57 ? 1.08 : light > .25 ? .97 : light > -.1 ? .82 : .68;
  if (hair) {
    // 정수리에서 양옆으로 휘는 머릿결.
    const arc = x + u * (.55 + u*u) * v*v * 5.8 + .45 * Math.sin(y*.49 + u*2);
    const lock = arc / 2.2, across = lock - Math.floor(lock);
    const part = y + 2.8*u*u + .8*Math.cos(arc*2);
    if (part > 8 + 2*Math.sin(3*lock) && across < .13) tone *= .84;
    else if (part < 11 && across > .78) tone *= 1.08;
    if (part > 8.4 && part < 9.4 && across > .25) tone *= 1.1;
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
  let pixels = basePaint(ctx.getImageData(0, 0, w, h));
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
