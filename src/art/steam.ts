import { hash2 } from './pixels';

/** 온천과 땅 틈에서 오르는 김(2026-12-20 온천 계곡, hillMaps.ts steams). 처음 쓸 때 한 번 그려 두고 정해진 장을 돌려 쓴다. 그림 파일은 없다. */
export const STEAM_FRAMES = 8;
/** 한 장을 보이는 시간(ms) */
export const STEAM_MS = 150;
const W = 34;
const H = 58;
const PUFFS = 5;

/** 김 한 장: 덩이들이 흔들리며 올라가고 위로 갈수록 커지며 옅어진다. 아래 가운데가 피어오르는 자리다. */
export function steamArt(frame: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  // CPU 캔버스: GPU 캔버스는 텍스처로 올릴 때 다시 읽어 와 한 장에 10ms쯤 든다(온천 계곡에 들어가는 한 프레임에 여섯 장을 올린다).
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = ctx.createImageData(W, H);
  for (let i = 0; i < PUFFS; i++) {
    const t = (frame / STEAM_FRAMES + i / PUFFS) % 1;
    const cx = W / 2 + Math.sin(t * 5 + i * 2.1) * (2 + t * 5);
    const cy = H - 5 - t * (H - 14);
    const r = 3 + t * 6.5;
    const strength = Math.min(1, t * 6) * (1 - t) * 0.72;
    for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(H, cy + r); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(W, cx + r); x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
        if (d > 1 || (d > 0.72 && hash2(x + i * 40, y) > 0.55)) continue;
        const at = (x + y * W) * 4;
        // 도트답게 세기를 네 단계로 끊는다.
        const a = Math.round(strength * (d < 0.55 ? 1 : 0.62) * 8) / 8;
        image.data[at] = 244;
        image.data[at + 1] = 250;
        image.data[at + 2] = 250;
        image.data[at + 3] = Math.max(image.data[at + 3], a * 255);
      }
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
