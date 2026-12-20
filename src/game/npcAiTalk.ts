import type { AiTalk } from '../net/aiTalk';
import { kstDay, type NpcAffinity } from '../net/npcAffinity';
import type { NpcTalkAi } from '../ui/npcTalk';

/**
 * 대화창 AI 대화(2026-12-18, 사용자 "4. NPC와 대화하기에서, 현재 Claude api 를 이용해서 대화할 수 있도록 한다.", PM 전달).
 * 서버에서 꺼져 있으면(ai.talk_on 0) undefined라 대화창은 고정 대사만 보인다.
 * 직접 말하기(2026-12-18, 사용자 "선택지+직접 말하기", PM 전달)는 ai.say_on도 1일 때만(sayChars > 0). 쓴 말도 선택지와 같은 점수와 하루 한도로 친밀도를 바꾼다(2026-12-20 사용자 "반영하기").
 * 거절(2026-12-20 사용자 "친밀도 올리기 상한에 도달하면 오늘은 더 이상 피곤해서 대화하고 싶지 않아요 등의 거절멘트를 한다"): 그 NPC에게서 오늘 선택지나 쓴 말로 오를 만큼 오르면
 * 서버가 tired와 거절 대사를 준다(content_lines talk_full). 막는 것은 서버이고, 화면은 오늘 거절한 것만 기억한다(rested).
 * npc는 서버 id(직업 NPC는 talkId, 주민은 resident_NN). snow: 그 맵에 눈이 내림(XMAS && SNOW_MAPS). scored는 고르거나 쓴 말로 점수가 바뀌었을 때.
 */
export function npcAiTalk(ai: AiTalk, affinity: NpcAffinity, npc: string, snow: boolean, scored?: () => void): NpcTalkAi | undefined {
  if (!ai.enabled) return undefined;
  const today = () => kstDay(affinity.now());
  const tired = (line: string) => {
    ai.rested.set(npc, today());
    return { kind: 'tired', line } as const;
  };
  const score = (points: number, gain?: number) => {
    affinity.setPoints(npc, points);
    if (gain !== 0) scored?.();
  };
  return {
    rested: () => ai.rested.get(npc) === today(),
    ask: async (shown, first, alive) => {
      // 처음 만난 날은 npc_talk가 줄을 만든 뒤에 부탁한다
      await affinity.settled(npc);
      const result = await ai.ask(npc, shown, first, snow, alive);
      if (result.state === 'turn') return { kind: 'turn', id: result.turn, line: result.line, choices: result.choices, before: result.before };
      return result.state === 'tired' ? tired(result.line) : { kind: result.state };
    },
    sayChars: ai.sayChars,
    say: async (text, alive) => {
      await affinity.settled(npc);
      const result = await ai.say(npc, text, snow, alive);
      if (result.state === 'said') {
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
