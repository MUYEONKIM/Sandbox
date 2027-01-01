import type { ChapterRun } from '../../net/chapter';
import { TripError } from '../../net/trip';
import type { Stage } from './stage';

/** 마지막에 집으로 돌아가는 첫 승리만 결과를 먼저 본다. 되풀이와 패배에는 이 장면이 없다. */
export function finale(run?: ChapterRun | null) {
  return run?.stage === 'end' && run.end?.won && run.end.after.includes('home.2');
}

/** 서버나 기기에 저장한 장면까지만 건너뛴다. 마을에서 이미 본 장면도 이 판에서는 한 번 보인다. */
const END_KEY = 'chapter-ending';
let saved = '';
function bookmark() {
  if (saved) return saved;
  try { return sessionStorage.getItem(END_KEY); } catch { return null; }
}
function mark(key: string) {
  saved = key;
  try { sessionStorage.setItem(END_KEY, key); } catch { /* 이 창에서만 이어 본다. */ }
}

/** 하나를 닫으면(×) 나머지도 그만 본다. 결말은 마지막 편까지 마쳐야 결과를 닫는다. */
export async function tellAll({ saga, tell, signal }: Stage, scenes: readonly string[], welcome?: () => Promise<void>) {
  // 지도에서 지난 이야기를 열 때는 진행 중인 판이 없다.
  const ending = finale(saga.run) ? saga.r.id : null;
  const last = ending ? bookmark() : '';
  const start = last ? scenes.findIndex((id) => `${ending}:${id}` === last) + 1 : 0;
  let complete = true;
  for (const id of scenes.slice(start)) {
    const scene = await saga.story(id).catch((error) => {
      // 운영 중 이야기가 꺼져도 지도로는 돌아갈 수 있다.
      if (ending && !(error instanceof TripError && error.message === 'no story')) throw error;
      return null;
    });
    if (signal.aborted) return false;
    if (!scene) {
      if (!ending) complete = false;
      continue;
    }
    const picks = await tell(scene);
    if (signal.aborted || !picks) return false;
    if (ending) {
      await saga.told(id, picks);
      mark(`${ending}:${id}`);
      if (!signal.aborted && id === 'namekeeper.1') await welcome?.();
      if (signal.aborted || saga.run?.id !== ending) return false;
    } else {
      // 다음 장면에서 방금 고른 말을 쓸 때만 기다린다. 마지막 장면은 저장을 기다리지 않고 싸운다.
      const writing = saga.told(id, picks).catch(() => undefined);
      if (Object.keys(picks).length && id !== scenes.at(-1)) await writing;
    }
  }
  return complete;
}
