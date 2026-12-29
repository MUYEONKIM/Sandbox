import { keepField, type FieldPattern } from './fieldPattern';

/**
 * 함께 쓰는 바닥 무늬(fieldPattern.ts)를 접속하자마자 작업 스레드에서 만들어 둔다. 맵에 처음 들어갈 때 기다리지 않는다.
 * 작업 스레드를 쓸 수 없거나 다 되기 전에 들어가면 그 맵을 구우면서 만든다(fieldPatternSteps).
 */
let asked = false;
export function prepareField(snow: boolean) {
  if (asked || typeof Worker === 'undefined') return;
  asked = true;
  try {
    const worker = new Worker(new URL('./fieldWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<FieldPattern>) => {
      keepField(snow, data);
      worker.terminate();
    };
    worker.onerror = () => worker.terminate();
    worker.postMessage(snow);
  } catch {
    // 맵을 구울 때 만든다.
  }
}
