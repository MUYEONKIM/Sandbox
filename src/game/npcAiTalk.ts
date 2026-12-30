import type { AiTalk } from '../net/aiTalk';
import { kstDay, type NpcAffinity } from '../net/npcAffinity';
import type { NpcTalkAi } from '../ui/npcTalk';

/** 이 날수 안에 이야기한 NPC면 창을 열 때 첫 턴을 미리 부탁한다(제가 정한 것). 만들어 두고 안 쓴 턴은 서버가 그날 안에 다시 준다 */
const EAGER_DAYS = 14;
/** 이 기기에서 NPC마다 [대화하기]를 마지막으로 누른 때 */
const LAST_KEY = 'ai-talk-last';

function lastTalks(): Record<string, number> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}');
    return saved && typeof saved === 'object' ? (saved as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/**
 * 대화창 AI 대화(2026-12-18, 사용자 "4. NPC와 대화하기에서, 현재 Claude api 를 이용해서 대화할 수 있도록 한다.", PM 전달).
 * 서버에서 꺼져 있으면(ai.talk_on 0) undefined라 대화창은 고정 대사만 보인다.
 * 직접 말하기(2026-12-18, 사용자 "선택지+직접 말하기", PM 전달)는 ai.say_on도 1일 때만(sayChars > 0). 쓴 말도 선택지와 같은 점수와 하루 한도로 친밀도를 바꾼다(2026-12-20 사용자 "반영하기").
 * 오늘 오를 만큼 오른 뒤에도 대화는 이어지고 점수만 멈춘다(2026-12-21 사용자 "점수는 5점에서 멈추고 대화는 계속되게 바꿔줘", SQL 20261221100000_ai_talk_past_cap.sql).
 * 거절: 대화 수가 상한에 닿았거나 서버 스위치 ai.gain_cap_refuse가 1일 때 서버가 tired와 대사를 준다. 막는 것은 서버이고, 화면은 오늘 거절한 것만 기억한다(rested, 다시 대화가 되면 잊음).
 * npc는 서버 id(직업 NPC는 talkId, 주민은 resident_NN). snow: 그 맵에 눈이 내림(SNOW_MAPS). scored는 고르거나 쓴 말로 점수가 바뀌었을 때.
 */
export function npcAiTalk(ai: AiTalk, affinity: NpcAffinity, npc: string, snow: boolean, scored?: () => void): NpcTalkAi | undefined {
  if (!ai.enabled) return undefined;
  const today = () => kstDay(affinity.now());
  const tired = (line: string) => {
    ai.rested.set(npc, today());
    return { kind: 'tired', line } as const;
  };
  // 오늘 거절했던 NPC와 다시 대화가 되면(스위치를 바꿈) 다음에는 창을 바로 편다
  const awake = () => ai.rested.delete(npc);
  const score = (points: number, gain?: number) => {
    affinity.setPoints(npc, points);
    if (gain !== 0) scored?.();
  };
  return {
    rested: () => ai.rested.get(npc) === today(),
    eager: () => Date.now() - (lastTalks()[npc] ?? 0) < EAGER_DAYS * 86_400_000,
    began: () => {
      try {
        localStorage.setItem(LAST_KEY, JSON.stringify({ ...lastTalks(), [npc]: Date.now() }));
      } catch {
        // 저장하지 못하면 다음에도 누른 뒤에 부탁한다
      }
    },
    ask: async (shown, first, alive) => {
      // 처음 만난 날은 npc_talk가 줄을 만든 뒤에 부탁한다
      await affinity.settled(npc);
      const result = await ai.ask(npc, shown, first, snow, alive);
      if (result.state === 'turn') {
        awake();
        return { kind: 'turn', id: result.turn, line: result.line, choices: result.choices, before: result.before };
      }
      return result.state === 'tired' ? tired(result.line) : { kind: result.state };
    },
    sayChars: ai.sayChars,
    say: async (text, alive) => {
      await affinity.settled(npc);
      const result = await ai.say(npc, text, snow, alive);
      if (result.state === 'said') {
        awake();
        if (result.points !== undefined) score(result.points, result.gain);
        return { kind: 'said', line: result.line, more: result.more, points: result.points, gain: result.gain };
      }
      return result.state === 'tired' ? tired(result.line) : { kind: result.state };
    },
    pick: async (turn, choice) => {
      const result = await ai.pick(turn, choice);
      if (typeof result === 'object') score(result.points, result.gain);
      return result;
    },
  };
}
