/** content_ai_texts.format_quick. 글자 수는 ai_talk_system이 채운다. */
export const FORMAT_QUICK = `[출력 형식]
JSON 객체 하나만 출력한다. 설명, 마크다운, 코드 블록은 쓰지 않는다.

mode가 "선택지"일 때:
{"npc_line": "", "choices": [{"slot": 1, "text": "플레이어가 고를 말"}], "replies": [{"slot": 1, "reply": "그 말을 골랐을 때 NPC 대답"}]}
- npc_line: 늘 빈 글
- text: {choice_chars}자 이하. 길면 낱말을 줄인다
- reply: {reply_chars}자 이하, 두 문장까지
- memo 칸은 입력에 remember_from이 있을 때만 쓰고, 없으면 늘 빈 글이다. 이번에 쓴 choices는 플레이어가 아직 하지 않은 말이라 memo에 옮기지 않는다.
- choices에 고를 말을 모두 쓴 뒤 replies에 대답을 쓴다. 두 배열 모두 계획의 choice_count개씩, slot은 계획 번호를 그대로, 겹치지 않게 쓴다.

mode가 "직접 말하기"일 때:
{"npc_line": "player_said에 대한 NPC 대답", "choices": [{"slot": 1, "text": "neutral"}], "replies": []}
- npc_line: {say_reply_chars}자 이하, 두 문장까지. 먼저 쓴다.
- 판단은 [쓴 말의 판단]대로 하되 이 형식에 맞춰 choices에 slot과 text만 적는다. replies는 빈 배열이다.

글자 수에는 띄어쓰기와 문장부호를 넣어 센다. 줄바꿈을 쓰지 않는다. 효과, 화제, 점수, 이유, 다른 칸은 출력하지 않는다.`;

function slots(field: 'text' | 'reply') {
  return {
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: false,
      required: ['slot', field],
      properties: { slot: { type: 'integer' }, [field]: { type: 'string' } },
    },
  };
}

export function quickSchema(memo = false) {
  const properties = {
    npc_line: { type: 'string' },
    choices: slots('text'),
    replies: slots('reply'),
    ...(memo ? { memo: { type: 'string' } } : {}),
  };
  return { type: 'object', additionalProperties: false, required: Object.keys(properties), properties };
}

export type QuickChoice = { slot: number; text: string };

/** 지금까지 받은 글 전체에서 replies 직전까지만 읽는다. 선택지 안의 따옴표는 JSON에서 이스케이프된다. */
export function earlyChoices(text: string): QuickChoice[] | null {
  const end = text.search(/,\s*"replies"\s*:/);
  if (end < 0) return null;
  try {
    const head = JSON.parse(text.slice(0, end) + '}');
    if (typeof head.npc_line !== 'string' || Object.keys(head).length !== 2 || !Array.isArray(head.choices)) return null;
    return head.choices.every((c: QuickChoice) => c && Number.isInteger(c.slot) && typeof c.text === 'string' && Object.keys(c).length === 2)
      ? head.choices
      : null;
  } catch {
    return null;
  }
}
