/**
 * 솟는 바람 자리의 바닥 무늬(2026-12-27, hillMaps.ts spots.lift): 두 칸 넓이에 깔리는 옅은 소용돌이. 한 번만 굽는다.
 * 그림의 가운데가 2 × 2칸의 가운데 꼭짓점이다.
 */
export const GUST = { width: 80, height: 40 };

let art: HTMLCanvasElement | null = null;
export function gustArt(): HTMLCanvasElement {
  if (art) return art;
  const { width, height } = GUST;
  art = document.createElement('canvas');
  art.width = width;
  art.height = height;
  const ctx = art.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x + 0.5 - width / 2) / (width / 2);
      const dy = (y + 0.5 - height / 2) / (height / 2);
      const far = Math.hypot(dx, dy);
      if (far >= 0.98 || far < 0.08) continue;
      // 세 가닥의 나선: 가운데로 갈수록 촘촘하고, 가닥의 꼬리는 옅어진다.
      const turn = (Math.atan2(dy, dx) / (Math.PI * 2) + 1 + Math.log(far + 0.12) * 0.42) * 3;
      const at = turn - Math.floor(turn);
      const line = at < 0.3 ? 1 - at / 0.3 : 0;
      const alpha = (0.12 + line * 0.68) * Math.min(1, (0.98 - far) * 3.2);
      if (alpha < 0.05) continue;
      const k = (x + y * width) * 4;
      image.data[k] = 206;
      image.data[k + 1] = 220;
      image.data[k + 2] = 232;
      image.data[k + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return art;
}
