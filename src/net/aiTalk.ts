import { parseGain } from './npcAffinity';
import { supabase } from './supabase';

/**
 * NPC AI 대화(2026-12-18, 사용자 "4. NPC와 대화하기에서, 현재 Claude api 를 이용해서 대화할 수 있도록 한다.", PM 전달).
 * 서버: Edge Function ai-talk(supabase/functions/ai-talk)와 SQL 20261218100000_ai_talk.sql.
 * 켜짐은 DB content_settings의 ai.talk_on(처음 0 = 꺼짐). 꺼져 있으면 대화창은 예전과 같다. 직접 말하기는 ai.say_on도 1일 때만(쓰는 칸이 생김).
 * 화면에 오는 것은 선택지 글(id는 보이는 차례. 2026-12-30부터 둘, ai.choice2_weight)이다. 효과·화제·대답은 고른 뒤에 대답만 온다.
 * NPC는 한 번에 한 마디만 한다(2026-12-20 사용자 "상대방은 답변을 한다음, 대화를 한번 더 하면서 나에게 질문을 한다", SQL 20261220950000_ai_talk_one_line.sql): 대답이나 인사말 뒤에는 선택지만 오고 line은 빈 글이다(그 전에 만들어 둔 턴에만 글이 있음).
 * 다시 연 창에 미리 만든 턴이 나오면 닫기 전에 나눈 말이나 선택지가 대답하는 인사말(before, 이미 본 글)도 함께 온다(2026-12-20, SQL 20261220100000_ai_talk_flow.sql).
 * 직접 한 말에는 NPC 대답과 바뀐 점수가 온다(2026-12-20 사용자 "반영하기", SQL 20261220950000_ai_talk_one_line.sql). 말의 판단은 서버가 하고 화면에는 오지 않는다.
 */
export interface AiChoice {
  id: number;
  text: string;
}

/** 창을 닫기 전에 마지막으로 나눈 말. 아직 나눈 말이 없으면 선택지가 대답하는 인사말(line)만 */
export type AiBefore = { line?: string; mine: string; reply: string } | { line: string; mine?: undefined };

export type AiAsk =
  | { state: 'turn'; turn: string; line: string; choices: AiChoice[]; before?: AiBefore }
  | { state: 'tired'; line: string }
  | { state: 'off' }
  | { state: 'fail' };

/** points: 지금 점수, gain: 이 말로 실제로 바뀐 점수(상한에 닿으면 0). 둘 다 예전 서버 함수면 없음 */
export type AiSay = { state: 'said'; line: string; more: boolean; points?: number; gain?: number } | { state: 'tired'; line: string } | { state: 'off' } | { state: 'fail' };

/** gain: 이 선택지로 실제로 바뀐 점수(상한에 닿으면 0, 예전 서버 함수면 없음), more: 더 이야기할 수 있음 */
export type AiPick = { reply: string; points: number; gain?: number; more: boolean } | 'gone' | 'failed';

/** ai.talk_on·ai.say_on·ai.say_chars를 다시 받는 간격(ms, 제가 정한 것) */
const ON_TTL_MS = 60_000;
/** 한 번 부탁의 끝(ms): 서버 응답 제한 15초(ai.timeout_ms) + 기다림 여유(제가 정한 것) */
const ASK_LIMIT_MS = 25_000;
/** 서버가 '기다림'을 줄 때 다시 묻는 간격의 아래·위(ms, 제가 정한 것) */
const WAIT_MS = [300, 3000] as const;

/** ai.say_chars 줄이 꺼져 있을 때 쓰는 글자 수(SQL 기본값과 같음) */
const SAY_CHARS = 60;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Wait = { state: 'wait'; ms: number };

/** 선택지 턴과 직접 한 말이 함께 받는 답: 대화 수 상한이나 서버 스위치(ai.gain_cap_refuse)로 거절(tired), 기다림, 꺼짐, 그 밖은 실패 */
function parseRest(d: Record<string, unknown>): { state: 'tired'; line: string } | { state: 'off' } | { state: 'fail' } | Wait {
  if (d.state === 'tired') return typeof d.line === 'string' && d.line ? { state: 'tired', line: d.line } : { state: 'off' };
  if (d.state === 'wait') return { state: 'wait', ms: typeof d.ms === 'number' ? d.ms : 1500 };
  return { state: d.state === 'off' ? 'off' : 'fail' };
}

function parseBefore(b: unknown): AiBefore | undefined {
  const { line, mine, reply } = (b ?? {}) as Record<string, unknown>;
  const heard = typeof line === 'string' && line ? line : undefined;
  if (typeof mine === 'string' && typeof reply === 'string') return { line: heard, mine, reply };
  return heard === undefined ? undefined : { line: heard };
}

function parseAsk(d: Record<string, unknown>): AiAsk | Wait {
  if (d.state === 'turn' && typeof d.turn === 'string' && typeof d.line === 'string' && Array.isArray(d.choices)) {
    const choices: AiChoice[] = [];
    for (const c of d.choices as Record<string, unknown>[]) {
      if (c && typeof c.id === 'number' && typeof c.text === 'string') choices.push({ id: c.id, text: c.text });
    }
    if (choices.length >= 2) return { state: 'turn', turn: d.turn, line: d.line, choices, before: parseBefore(d.before) };
    return { state: 'fail' };
  }
  return parseRest(d);
}

function parseSay(d: Record<string, unknown>): AiSay | Wait {
  if (d.state === 'said' && typeof d.line === 'string' && d.line) {
    return { state: 'said', line: d.line, more: d.more === true, points: typeof d.points === 'number' ? d.points : undefined, gain: parseGain(d.gain) };
  }
  return parseRest(d);
}

/** Supabase가 text/event-stream일 때 돌려주는 Response. 한글과 사건 구분이 조각 사이에서 갈릴 수 있다. */
async function readEvents(response: Response, end: number, early?: (d: Record<string, unknown>) => void) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('empty stream');
  const decoder = new TextDecoder();
  const timer = window.setTimeout(() => void reader.cancel().catch(() => {}), Math.max(0, end - performance.now()));
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('incomplete stream');
      buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n');
      let at;
      while ((at = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        const event = /^event: *(.*)$/m.exec(block)?.[1];
        const line = /^data: *(.*)$/m.exec(block)?.[1];
        if (!line) continue;
        const data = JSON.parse(line);
        if (event === 'early') early?.(data);
        if (event === 'done' || event === 'fail') return data;
      }
    }
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => {});
  }
}

export class AiTalk {
  /** 먼저 보인 턴은 끝 사건을 받은 뒤에만 고를 수 있다. 창을 닫아도 턴마다 따로 끝난다. */
  private readonly pending = new Map<string, Promise<AiAsk>>();
  private on = false;
  private say1 = 0;
  /** 대화를 거절한 NPC와 그 한국 날짜(다시 대화가 되면 지움). 다시 눌렀을 때 쓰는 줄을 펴지 않고 거절 대사만 보이려고 적어 둔다(npcAiTalk.ts) */
  readonly rested = new Map<string, string>();
  private checkedAt = -Infinity;
  private checking: Promise<void> | null = null;

  /** 켜짐(마지막으로 받은 값). 60초가 지났으면 뒤에서 다시 받는다. */
  get enabled() {
    if (!this.checking && performance.now() - this.checkedAt > ON_TTL_MS) void this.refresh();
    return this.on;
  }

  /** 직접 쓰는 말의 글자 수(ai.say_chars). 직접 말하기가 꺼져 있으면 0 */
  get sayChars() {
    return this.on ? this.say1 : 0;
  }

  /** 스위치를 받는다(접속할 때 한 번, 그 뒤 enabled를 볼 때 60초마다). 받지 못하면 그 전 값을 쓴다. */
  refresh(): Promise<void> {
    if (this.checking) return this.checking;
    this.checkedAt = performance.now();
    this.checking = (async () => {
      const { data, error } = await supabase.from('content_settings').select('key, value, enabled').in('key', ['ai.talk_on', 'ai.say_on', 'ai.say_chars']);
      if (error) return;
      const value = (key: string) => Number(data.find((r) => r.key === key && r.enabled === true)?.value ?? 0);
      this.on = value('ai.talk_on') >= 1;
      this.say1 = value('ai.say_on') >= 1 ? value('ai.say_chars') || SAY_CHARS : 0;
    })().finally(() => {
      this.checking = null;
    });
    return this.checking;
  }

  /**
   * 턴 하나를 부탁한다. shown: 지금 보이는 고정 대사(이 창의 첫 부탁에만), first: 이 창의 첫 부탁, snow: 그 맵에 눈이 내림.
   */
  ask(npc: string, shown: readonly string[], first: boolean, snow: boolean, alive: () => boolean): Promise<AiAsk> {
    return new Promise((show) => {
      const done = this.invoke({ npc, shown: shown.slice(0, 3), first, snow }, parseAsk, alive, (data) => {
        const turn = parseAsk(data);
        if (turn.state !== 'turn') return;
        this.pending.set(turn.turn, done);
        void done.then(() => this.pending.delete(turn.turn));
        show(turn);
      });
      void done.then(show);
    });
  }

  /** 직접 쓴 말을 보내고 NPC 대답을 받는다. 떠 있던 선택지 턴은 대답이 오면 서버에서 넘어간 턴이 된다(실패하면 그대로). */
  say(npc: string, say: string, snow: boolean, alive: () => boolean): Promise<AiSay> {
    return this.invoke({ npc, say, snow }, parseSay, alive);
  }

  /**
   * Edge Function에 부탁한다. 서버가 '기다림'을 주면(앞 턴을 만드는 중, 실패 뒤 3초) 같은 부탁 id로 다시 묻는다.
   * alive()가 거짓이 되면(창을 닫음) 그만 묻는다.
   */
  private async invoke<T extends { state: string }>(
    ask: Record<string, unknown>,
    parse: (d: Record<string, unknown>) => T | Wait,
    alive: () => boolean,
    early?: (data: Record<string, unknown>) => void,
  ): Promise<Exclude<T, Wait> | { state: 'fail' }> {
    const request = crypto.randomUUID();
    const end = performance.now() + ASK_LIMIT_MS;
    let started = false;
    while (alive()) {
      const left = end - performance.now();
      if (left <= 0) break;
      let result: T | Wait | { state: 'fail' };
      try {
        const response = await supabase.functions.invoke('ai-talk', { body: { ...ask, request, stream: true }, timeout: Math.ceil(left) });
        const { error } = response;
        const data = response.data instanceof Response
          ? await readEvents(response.data, end, (d) => {
              started = true;
              early?.(d);
            })
          : response.data;
        result = error || !data || typeof data !== 'object' ? { state: 'fail' } : parse(data as Record<string, unknown>);
      } catch {
        // 선택지가 나온 뒤 연결만 끊기면 같은 부탁 id로 저장 상태를 다시 본다.
        result = started ? { state: 'wait', ms: WAIT_MS[0] } : { state: 'fail' };
      }
      if (result.state !== 'wait') return result as Exclude<T, Wait> | { state: 'fail' };
      const ms = Math.min(WAIT_MS[1], Math.max(WAIT_MS[0], (result as Wait).ms));
      if (end - performance.now() < ms) break;
      await sleep(ms);
    }
    return { state: 'fail' };
  }

  /** 선택지를 고른다(choice는 보이는 차례 1~3). 두 번 눌러도 서버는 한 번만 적용하고 같은 대답을 준다. */
  async pick(turn: string, choice: number): Promise<AiPick> {
    const pending = this.pending.get(turn);
    if (pending) await pending;
    const { data, error } = await supabase.rpc('ai_talk_pick', { turn, choice });
    if (error) return error.message === 'expired' || error.message === 'no turn' || error.message === 'bad choice' ? 'gone' : 'failed';
    const d = (data ?? {}) as Record<string, unknown>;
    if (typeof d.reply !== 'string' || typeof d.points !== 'number') return 'failed';
    return { reply: d.reply, points: d.points, gain: parseGain(d.gain), more: d.more !== false };
  }
}
