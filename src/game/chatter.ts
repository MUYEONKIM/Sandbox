/**
 * NPC·펫이 먼저 말 걸기(2026-11-29 ④, 사용자 "NPC나 펫들은 우리가 말을 먼저 걸지않더라도 우리가 맵안에 들어오면 주기적으로 말을 하도록 한다",
 * 고른 것 "30초~1분마다", PM 공유 노트 pets-social-1129.md ④).
 *
 * 화면에 보이는 말할 이(NPC, 내 펫, 남의 펫)는 각자 보이기 시작한 때부터 30~60초 사이 무작위로 한 줄을 말하고, 말한 뒤 다시 30~60초를 잡는다.
 * 화면 밖으로 나가면 차례를 버리고 다시 보이면 새로 잡는다. 한꺼번에 몰리지 않게 한 줄을 말하면 QUIET_MS 동안 아무도 말하지 않고,
 * 그동안 차례가 온 이는 기다렸다가 먼저 온 차례부터 하나씩 말한다. 각자 화면에서만 정한다(서버·실시간 알림 없음).
 * GameScene이 CHATTER_CHECK_MS마다 한 번 보이는 이를 넘겨 부른다(매 프레임 돌지 않음).
 */

/** 보이는 이를 훑는 간격 */
export const CHATTER_CHECK_MS = 1000;
/** 한 이가 말하는 간격(이 사이에서 무작위) */
const GAP_MS = [30_000, 60_000] as const;
/** 한 줄을 말한 뒤 아무도 말하지 않는 시간(말풍선 2.2~2.5초 + 사이) */
const QUIET_MS = 4000;
/** 말풍선 시간을 알려 준 줄(NPC, 2026-12-10 2.2~5초)은 그 시간 + 이만큼 조용하다(짧은 줄은 QUIET_MS 그대로, 제가 정한 것) */
const QUIET_AFTER_MS = 1800;

export interface ChatterSpeaker {
  /** 말할 이를 가르는 이름(npc:<id>, pet:me, pet:<사람 id>) */
  key: string;
  /** 한 줄을 말한다. 말하지 못했으면 false(다음 차례에 다시). 말풍선 시간(ms)을 알면 숫자로 돌려준다. */
  say(): boolean | number;
}

export class Chatter {
  /** 말할 이마다 다음 차례(scene.time.now) */
  private readonly due = new Map<string, number>();
  private quietUntil = 0;

  private gap() {
    return GAP_MS[0] + Math.random() * (GAP_MS[1] - GAP_MS[0]);
  }

  /** 사람이 말을 걸었거나 돌보기로 말했으면 그 이의 다음 차례를 다시 잡는다(바로 이어 혼잣말하지 않게). */
  bump(key: string, now: number) {
    if (this.due.has(key)) this.due.set(key, now + this.gap());
  }

  /** 맵을 옮길 때 */
  clear() {
    this.due.clear();
    this.quietUntil = 0;
  }

  tick(now: number, speakers: readonly ChatterSpeaker[]) {
    let next: ChatterSpeaker | null = null;
    let nextAt = Infinity;
    const seen = new Set<string>();
    for (const speaker of speakers) {
      seen.add(speaker.key);
      let at = this.due.get(speaker.key);
      if (at === undefined) {
        at = now + this.gap();
        this.due.set(speaker.key, at);
      }
      if (at <= now && at < nextAt) {
        next = speaker;
        nextAt = at;
      }
    }
    for (const key of [...this.due.keys()]) if (!seen.has(key)) this.due.delete(key);
    if (!next || now < this.quietUntil) return;
    this.due.set(next.key, now + this.gap());
    const said = next.say();
    if (said) this.quietUntil = now + (typeof said === 'number' ? Math.max(QUIET_MS, said + QUIET_AFTER_MS) : QUIET_MS);
  }
}
