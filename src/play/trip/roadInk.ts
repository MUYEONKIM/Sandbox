import { load, src } from './kit';

/**
 * 갈림길 지도의 길(2026-12-27): 붓 자국 그림(ink-stroke.webp)을 잘게 잘라 굽은 길을 따라 놓는다.
 * 한 번 그리면 그대로 있고, 새로 긋는 획만 움직이는 동안 덧그린다(지우고 다시 그리지 않는다).
 */
export type Point = readonly [number, number];
const ROWS = 6;
const STEP = 3;
let art: HTMLImageElement | null = null;
export async function readyBrush() {
  await load('ink-stroke');
  if (art) return;
  const img = new Image();
  img.src = src('ink-stroke');
  await img.decode().then(() => (art = img)).catch(() => undefined);
}

/** 색마다 한 번만 물들인다 */
const dyed = new Map<string, HTMLCanvasElement>();
function dye(color: string) {
  let c = dyed.get(color);
  if (!c && art) {
    c = document.createElement('canvas');
    c.width = art.naturalWidth;
    c.height = art.naturalHeight;
    const g = c.getContext('2d')!;
    g.drawImage(art, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    dyed.set(color, c);
  }
  return c;
}

/** 두 자리를 잇는 굽은 길. bow는 옆으로 휘는 정도(px) */
export function bend([x0, y0]: Point, [x1, y1]: Point, bow: number): Point[] {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const mx = (x0 + x1) / 2 - ((y1 - y0) / len) * bow;
  const my = (y0 + y1) / 2 + ((x1 - x0) / len) * bow;
  const n = Math.max(2, Math.ceil(len / STEP));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * x0 + 2 * u * t * mx + t * t * x1, u * u * y0 + 2 * u * t * my + t * t * y1] as const;
  });
}

/** 길의 from부터 to까지(0~1)를 한 획으로 긋는다. w0에서 w1로 굵기가 바뀐다 */
export function brush(g: CanvasRenderingContext2D, line: readonly Point[], color: string, w0: number, w1: number, row: number, from = 0, to = 1) {
  const ink = dye(color);
  if (!ink) return;
  const n = line.length - 1;
  const h = ink.height / ROWS;
  const cut = (ink.width * 0.96) / n;
  for (let i = Math.floor(from * n); i < Math.min(n, Math.ceil(to * n)); i++) {
    const [x, y] = line[i];
    const [nx, ny] = line[i + 1];
    const w = w0 + ((w1 - w0) * i) / n;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(ny - y, nx - x));
    g.drawImage(ink, i * cut, (row % ROWS) * h, cut, h, -0.4, -w / 2, Math.hypot(nx - x, ny - y) + 0.9, w);
    g.restore();
  }
}
