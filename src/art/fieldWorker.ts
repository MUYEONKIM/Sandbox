import { fieldPatternSteps } from './fieldPattern';

/** 바닥 무늬 한 벌을 작업 스레드에서 만들어 그대로 넘긴다(fieldReady.ts). */
self.onmessage = ({ data }: MessageEvent<boolean>) => {
  const steps = fieldPatternSteps(data);
  for (;;) {
    const next = steps.next();
    if (!next.done) continue;
    self.postMessage(next.value, { transfer: Object.values(next.value).map((list) => list.buffer) });
    return;
  }
};
