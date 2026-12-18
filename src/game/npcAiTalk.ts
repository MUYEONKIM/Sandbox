import type { AiTalk } from '../net/aiTalk';
import type { NpcAffinity } from '../net/npcAffinity';
import type { NpcTalkAi } from '../ui/npcTalk';

/**
 * 대화창 AI 대화(2026-12-18, 사용자 "4. NPC와 대화하기에서, 현재 Claude api 를 이용해서 대화할 수 있도록 한다.", PM 전달).
 * 서버에서 꺼져 있으면(ai.talk_on 0) undefined라 대화창은 고정 대사만 보인다.
 * 직접 말하기(2026-12-18, 사용자 "선택지+직접 말하기", PM 전달)는 ai.say_on도 1일 때만(sayChars > 0). 점수는 고를 때만 바뀐다.
 * npc는 서버 id(직업 NPC는 talkId, 주민은 resident_NN). snow: 그 맵에 눈이 내림(XMAS && SNOW_MAPS). picked는 고른 뒤 점수가 바뀌었을 때.
 */
export function npcAiTalk(ai: AiTalk, affinity: NpcAffinity, npc: string, snow: boolean, picked?: () => void): NpcTalkAi | undefined {
  if (!ai.enabled) return undefined;
  /** 보이는 턴의 서버 id */
  let turn: string | null = null;
  return {
    ask: async (shown, first, alive) => {
      // 처음 만난 날은 npc_talk가 줄을 만든 뒤에 부탁한다
      await affinity.settled(npc);
      const result = await ai.ask(npc, shown, first, snow, alive);
      if (result.state === 'turn') {
        turn = result.turn;
        return { kind: 'turn', line: result.line, choices: result.choices };
      }
      turn = null;
      return result.state === 'tired' ? { kind: 'tired', line: result.line } : { kind: result.state };
    },
    sayChars: ai.sayChars,
    say: async (text, alive) => {
      await affinity.settled(npc);
      const result = await ai.say(npc, text, snow, alive);
      // 대답을 받았으면 떠 있던 선택지 턴은 서버에서 넘어갔다
      if (result.state === 'said') {
        turn = null;
        return { kind: 'said', line: result.line, more: result.more };
      }
      return result.state === 'tired' ? { kind: 'tired', line: result.line } : { kind: result.state };
    },
    pick: async (choice) => {
      if (!turn) return 'gone';
      const result = await ai.pick(turn, choice);
      if (typeof result === 'object') {
        affinity.setPoints(npc, result.points);
        picked?.();
      }
      return result;
    },
  };
}
