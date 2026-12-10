import { NPC_TUNING } from './npcTuning';

/**
 * NPC·펫이 먼저 말 걸기(2026-11-29 ④, 사용자 "NPC나 펫들은 우리가 말을 먼저 걸지않더라도 우리가 맵안에 들어오면 주기적으로 말을 하도록 한다",
 * 고른 것 "30초~1분마다", PM 공유 노트 pets-social-1129.md ④).
 *
 * 화면에 보이는 말할 이(NPC, 내 펫, 남의 펫)는 각자 보이기 시작한 때부터 30~60초 사이 무작위로 한 줄을 말하고, 말한 뒤 다시 30~60초를 잡는다.
 * 화면 밖으로 나가면 차례를 버리고 다시 보이면 새로 잡는다. 한꺼번에 몰리지 않게 한 줄을 말하면 QUIET_MS 동안 아무도 말하지 않고,
 * 그동안 차례가 온 이는 기다렸다가 먼저 온 차례부터 하나씩 말한다. 각자 화면에서만 정한다(서버·실시간 알림 없음).
 * GameScene이 CHATTER_CHECK_MS마다 한 번 보이는 이를 넘겨 부른다(매 프레임 돌지 않음).
 * 2026-12-11부터 이 차례는 펫만 쓰고, NPC(직업 NPC·주민·행인)는 아래 CrowdChatter가 정한다.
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

/**
 * NPC 혼잣말(2026-12-11 사용자 "내가 먼저 말걸지 않더라도, 계속 npc들이 혼잣말이든지 하고 있도록한다", "정적인 마을의 정반대"):
 * 화면에 보이는 직업 NPC·주민·행인 가운데 화면 전체에서 chatterGapMs마다 한 명이 한 줄을 말한다(값은 npcTuning.ts).
 * 말풍선 수는 정해 두지 않고, 떠 있는 말풍선과 겹치지 않는 사람(가로 chatterApartPx.x 또는 세로 .y 이상 떨어짐)만 고른다(안전 상한 chatterMaxBubbles).
 * 같은 사람은 chatterRestMs 동안 다시 먼저 말하지 않는다. 할 말이 없는(조건 맞는 줄이 없는) 사람은 건너뛴다.
 * 주고받는 말(주민끼리 만나 인사): say()가 reply를 주면 앞 말풍선이 끝난 뒤 그 사람이 받아 말한다.
 * 펫은 위 Chatter 그대로다. 각자 화면에서만 정한다.
 */
export type CrowdSay = number | false | { ms: number; reply: CrowdSpeaker };

export interface CrowdSpeaker {
  key: string;
  /** 그 사람 자리(월드 px). 말풍선이 겹치는지 볼 때 쓴다 */
  x: number;
  y: number;
  /** 한 줄을 말하고 말풍선 시간(ms)을 돌려준다. 할 말이 없으면 false. 주고받는 말이면 { ms, reply } */
  say(): CrowdSay;
}

interface Bubble {
  key: string;
  x: number;
  y: number;
  end: number;
}

/** 받아 말하기: 앞 말풍선이 끝나고 이만큼 뒤(ms), 이때까지 못 하면 버림(제가 정한 것) */
const REPLY_AFTER_MS = 300;
const REPLY_WAIT_MS = 4000;

export class CrowdChatter {
  private nextAt = 0;
  /** 사람마다 다시 혼잣말할 수 있는 때(말풍선이 끝나고 chatterRestMs 사이 무작위 뒤) */
  private readonly readyAt = new Map<string, number>();
  private bubbles: Bubble[] = [];
  private replies: { at: number; until: number; speaker: CrowdSpeaker }[] = [];

  private gap() {
    const [a, b] = NPC_TUNING.chatterGapMs;
    return a + Math.random() * (b - a);
  }

  private rest() {
    const [a, b] = NPC_TUNING.chatterRestMs;
    return a + Math.random() * (b - a);
  }

  /** 내가 말을 걸었거나 다인 대화 한 턴으로 그 사람이 말했다(말풍선 시간 ms, 자리를 모르면 NaN) */
  bump(key: string, now: number, ms: number, x = Number.NaN, y = Number.NaN) {
    this.hold(key, now + ms);
    this.bubbles.push({ key, x, y, end: now + ms });
  }

  /** 다인 대화 중인 사람: until(장면 끝)까지와 그 뒤 쉬는 동안 혼잣말하지 않는다 */
  hold(key: string, until: number) {
    this.readyAt.set(key, Math.max(this.readyAt.get(key) ?? 0, until + this.rest()));
  }

  /** 맵을 옮길 때 */
  clear() {
    this.nextAt = 0;
    this.readyAt.clear();
    this.bubbles = [];
    this.replies = [];
  }

  /** 떠 있는 말풍선과 겹치지 않는지(zoom: 카메라 배율) */
  private apart(s: CrowdSpeaker, zoom: number) {
    const { x, y } = NPC_TUNING.chatterApartPx;
    return this.bubbles.every((b) => b.key !== s.key && (Number.isNaN(b.x) || Math.abs(b.x - s.x) * zoom >= x || Math.abs(b.y - s.y) * zoom >= y));
  }

  private record(s: CrowdSpeaker, now: number, ms: number) {
    this.readyAt.set(s.key, now + ms + this.rest());
    this.bubbles.push({ key: s.key, x: s.x, y: s.y, end: now + ms });
  }

  tick(now: number, speakers: readonly CrowdSpeaker[], zoom: number) {
    this.bubbles = this.bubbles.filter((b) => b.end > now);
    // 받아 말하기
    for (const r of this.replies.slice()) {
      if (now < r.at) continue;
      this.replies.splice(this.replies.indexOf(r), 1);
      if (now > r.until) continue;
      if (this.bubbles.length >= NPC_TUNING.chatterMaxBubbles || !this.apart(r.speaker, zoom)) {
        this.replies.push({ ...r, at: now + 500 });
        continue;
      }
      const said = r.speaker.say();
      if (said !== false) this.record(r.speaker, now, typeof said === 'number' ? said : said.ms);
    }
    if (!this.nextAt) this.nextAt = now + this.gap();
    if (now < this.nextAt || !speakers.length) return;
    if (this.bubbles.length >= NPC_TUNING.chatterMaxBubbles) return;
    const ready = speakers.filter((s) => now >= (this.readyAt.get(s.key) ?? 0) && this.apart(s, zoom));
    while (ready.length) {
      const speaker = ready.splice(Math.floor(Math.random() * ready.length), 1)[0];
      const said = speaker.say();
      if (said === false) continue;
      const ms = typeof said === 'number' ? said : said.ms;
      this.record(speaker, now, ms);
      if (typeof said === 'object') this.replies.push({ at: now + ms + REPLY_AFTER_MS, until: now + ms + REPLY_WAIT_MS, speaker: said.reply });
      this.nextAt = now + this.gap();
      return;
    }
  }
}
