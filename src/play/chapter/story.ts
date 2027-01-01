import type { Stage } from './stage';

/** 이야기 몇 편을 이어서 보인다. 하나를 닫으면(×) 나머지도 그만 본다. 받지 못한 것은 건너뛴다: 이야기 때문에 싸움이 막히지 않는다 */
export async function tellAll({ saga, tell, signal }: Stage, scenes: readonly string[]) {
  let complete = true;
  for (const id of scenes) {
    const scene = await saga.story(id).catch(() => null);
    if (signal.aborted) return false;
    if (!scene) {
      complete = false;
      continue;
    }
    const picks = await tell(scene);
    if (signal.aborted || !picks) return false;
    void saga.told(id, picks).catch(() => undefined);
  }
  return complete;
}
