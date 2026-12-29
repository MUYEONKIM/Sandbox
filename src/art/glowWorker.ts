import { paintAtlas, type GlowPlan } from './glowPaint';

/** 빛 아틀라스를 작업 스레드에서 칠해 그대로 넘긴다(glow.ts prepareGlow). */
self.onmessage = ({ data }: MessageEvent<GlowPlan>) => {
  const atlas = paintAtlas(data);
  self.postMessage(atlas, { transfer: [atlas.data.buffer] });
};
