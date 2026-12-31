import { spinRing } from '../trek/ring';
import { pageOf, wait, type Page, type Stage } from './stage';

/** 끊겼다가 돌아온 되풀이(2026-12-31): 받아 둔 판을 풀어 보내고 결과로 간다. 보통은 챕터 화면에서 바로 결과로 가므로 이 화면이 뜨지 않는다 */
export function againPage(stage: Stage): Page {
  const { saga, signal } = stage;
  const el = pageOf('ch-redo', `<div class="ch-redo"><i class="tk-spin" aria-hidden="true"></i><span>되풀이하는 중</span></div>`, 'ch');
  void spinRing().then((url) => el.style.setProperty('--tk-spin', url));
  return {
    el,
    async shown() {
      while (!signal.aborted && !(await stage.ask(() => saga.replay()))) await wait(1500, signal);
      if (!signal.aborted) stage.next();
    },
  };
}
