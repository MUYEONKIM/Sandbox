import type Phaser from 'phaser';
import type { BakeAsk, PlotRef } from './bakeWorker';

export type { PlotRef };

/**
 * 손님의 신호와 나타남에 쓰는 움직이는 도트를 미리 구워 한 장에 담는다. 보일 때는 장만 갈아 끼운다.
 * 점마다 셈하는 일이 길어 작업 스레드에서 한다(느린 휴대폰에서 굽는 동안 화면이 끊겼다).
 */
export interface Sheet {
  key: string;
  w: number;
  h: number;
  n: number;
}

const waiting = new Map<string, { work: Promise<Uint8ClampedArray<ArrayBuffer> | null>; done: (px: Uint8ClampedArray<ArrayBuffer> | null) => void }>();
let worker: Worker | null = null;

function settle(key: string, px: Uint8ClampedArray<ArrayBuffer> | null) {
  waiting.get(key)?.done(px);
  waiting.delete(key);
  if (waiting.size) return;
  worker?.terminate();
  worker = null;
}

function ask(message: BakeAsk) {
  const going = waiting.get(message.key);
  if (going) return going.work;
  if (!worker) {
    worker = new Worker(new URL('./bakeWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<{ key: string; px: Uint8ClampedArray<ArrayBuffer> }>) => settle(data.key, data.px);
    // 굽지 못하면 그리지 않는다. 다음에 들어올 때 다시 굽는다
    worker.onerror = () => [...waiting.keys()].forEach((key) => settle(key, null));
  }
  let done!: (px: Uint8ClampedArray<ArrayBuffer> | null) => void;
  const work = new Promise<Uint8ClampedArray<ArrayBuffer> | null>((resolve) => (done = resolve));
  waiting.set(message.key, { work, done });
  worker.postMessage(message);
  return work;
}

export async function bakeSheet(scene: Phaser.Scene, name: string, w: number, h: number, n: number, ref: PlotRef, alive: () => boolean): Promise<Sheet | null> {
  const key = `guest-${name}`;
  const sheet = { key, w, h, n };
  if (scene.textures.exists(key)) return sheet;
  const cols = Math.ceil(Math.sqrt((n * h) / w));
  const px = await ask({ key, w, h, n, cols, ref });
  if (scene.textures.exists(key)) return sheet;
  if (!px || !alive()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = cols * w;
  canvas.height = Math.ceil(n / cols) * h;
  canvas.getContext('2d')!.putImageData(new ImageData(px, canvas.width), 0, 0);
  const texture = scene.textures.addCanvas(key, canvas);
  if (!texture) return null;
  for (let i = 0; i < n; i++) texture.add(i, 0, (i % cols) * w, Math.floor(i / cols) * h, w, h);
  return sheet;
}
