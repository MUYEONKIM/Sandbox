import type { SignKind } from '../../net/landmarkEvents';
import { APPEAR, facePlot } from './appear';
import type { Plot, Put } from './dots';
import * as signs from './signPlots';

/** 그림 셈의 이름과 값: 스레드 사이에는 함수를 넘길 수 없다 */
export type PlotRef =
  | readonly ['beam' | 'ring' | 'puff' | 'jet' | 'veil' | 'mist' | 'face' | 'v07' | 'v08' | 'v09' | 'v10' | 'v11' | 'v12' | 'v13']
  | readonly ['storey', number]
  | readonly ['pane', readonly (readonly number[])[]]
  | readonly ['pool' | 'flame', number, number]
  | readonly ['appear', SignKind];

export interface BakeAsk {
  key: string;
  w: number;
  h: number;
  n: number;
  cols: number;
  ref: PlotRef;
}

function plotOf(ref: PlotRef): Plot {
  switch (ref[0]) {
    case 'storey': return signs.storey(ref[1]);
    case 'pane': return signs.pane(ref[1]);
    case 'pool': return signs.pool(ref[1], ref[2]);
    case 'flame': return signs.flame(ref[1], ref[2]);
    case 'appear': return APPEAR[ref[1]].plot;
    case 'face': return facePlot;
    default: return signs[ref[0]];
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const LEVELS = 7;

self.onmessage = ({ data }: MessageEvent<BakeAsk>) => {
  const { key, w, h, n, cols, ref } = data;
  const plot = plotOf(ref);
  const wide = cols * w;
  const px = new Uint8ClampedArray(wide * Math.ceil(n / cols) * h * 4);
  let at = 0, x = 0, y = 0;
  const put: Put = (color, alpha) => {
    // 진하기를 계단으로 끊고 그 사이는 점무늬로 잇는다: 그라데이션이 아니라 도트로 보인다
    const a = Math.floor(Math.min(1, alpha) * LEVELS + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / LEVELS;
    if (a <= 0) return;
    const under = px[at + 3] / 255;
    const sum = a + under * (1 - a);
    for (let k = 0; k < 3; k++) px[at + k] = (((color >> (16 - k * 8)) & 255) * a + px[at + k] * under * (1 - a)) / sum;
    px[at + 3] = sum * 255;
  };
  for (let i = 0; i < n; i++) {
    const left = (i % cols) * w, top = Math.floor(i / cols) * h;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      at = ((top + y) * wide + left + x) * 4;
      plot(x, y, i / n, put);
    }
  }
  self.postMessage({ key, px }, { transfer: [px.buffer] });
};
