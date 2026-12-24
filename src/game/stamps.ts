import { stampBook, type CityStamp } from '../net/stamps';
import { onExperience } from './experience';

/**
 * 도시 도장(2026-12-25, 사용자 "추천대로": 도시에서 해 보는 것의 보상은 처음 해 본 날 찍히는 도장 하나뿐).
 * 체험을 끝까지 하면 experience(id)가 여기로 오고, 서버 표에서 그 체험으로 찍히는 도장을 찾아 아직 없으면 찍는다.
 * - 이미 찍은 도장은 서버를 부르지 않는다(두 번째부터는 조용하다).
 * - 보내다 끊기면 아무것도 남기지 않는다. 다음에 같은 것을 해 보면 다시 보낸다.
 * - 서버에 도장 표가 없으면(받지 못했으면) 아무 일도 하지 않는다.
 * 매 프레임 하는 일은 없다.
 */
export interface StampHost {
  /** 미뤄 둔 내 맵과 자리를 지금 저장한다(서버가 저장된 맵을 본다). */
  save(): Promise<void>;
  /** 처음 찍혔다: 찍히는 장면을 보인다. */
  show(stamp: CityStamp): void;
}

/** 맵을 옮긴 직후라 저장이 아직 닿지 않았을 때 한 번 더 해 보기까지(ms) */
const LATE_SAVE_MS = 700;

export function startStamps(host: StampHost) {
  /** 지금 보내는 중인 도장 */
  const sending = new Set<string>();

  const send = async (act: string) => {
    if (!stampBook.loaded) await stampBook.load();
    const stamp = stampBook.byAct(act);
    if (!stamp || stamp.got || sending.has(stamp.id)) return;
    sending.add(stamp.id);
    try {
      await host.save();
      let result = await stampBook.stamp(stamp.id);
      if (!result.ok && result.reason === 'not here') {
        await new Promise((done) => window.setTimeout(done, LATE_SAVE_MS));
        result = await stampBook.stamp(stamp.id);
      }
      if (result.ok && result.first) host.show(result.stamp);
    } catch {
      // 끊겼다: 다음에 같은 것을 해 보면 다시 보낸다.
    } finally {
      sending.delete(stamp.id);
    }
  };

  onExperience((act) => void send(act));
}
