import { supabase } from './supabase';

/**
 * 대화창을 열 때 NPC가 나에게 묻는 말(2026-12-27, SQL 20270113100000_curious_talk.sql).
 * 물을지, 무엇을 물을지는 서버가 정한다(비율, 같은 사람이 잇달아 묻지 않기, 친밀도 단계). 창이 바로 열리도록 NPC 곁에 멈췄을 때 미리 받아 둔다.
 * 서버에 함수가 없거나 끊겼으면 묻지 않고 평소 인사말이 나온다.
 */
export interface NpcAsk {
  id: string;
  text: string;
  /** 고를 답과 그 답을 들은 NPC의 말 */
  answers: readonly { text: string; reply: string }[];
}

/** 미리 받은 것(묻지 않는 것도)을 다시 묻지 않는 시간(ms) */
const KEEP_MS = 5 * 60_000;

function parseAsk(value: unknown): NpcAsk | null {
  const d = value as { id?: unknown; text?: unknown; answers?: unknown } | null;
  if (!d || typeof d.id !== 'string' || typeof d.text !== 'string' || !Array.isArray(d.answers)) return null;
  const answers = d.answers.flatMap((a: { t?: unknown; r?: unknown } | null) => (a && typeof a.t === 'string' && typeof a.r === 'string' ? [{ text: a.t, reply: a.r }] : []));
  return answers.length ? { id: d.id, text: d.text, answers } : null;
}

class NpcAsks {
  private readonly held = new Map<string, { at: number; ask: NpcAsk | null }>();

  /** 곧 말을 걸 것 같은 NPC: 미리 받아 둔다. */
  ready(npc: string) {
    const held = this.held.get(npc);
    if (held && performance.now() - held.at < KEEP_MS) return;
    const slot: { at: number; ask: NpcAsk | null } = { at: performance.now(), ask: null };
    this.held.set(npc, slot);
    void supabase.rpc('npc_ask', { npc }).then(({ data, error }) => {
      if (!error) slot.ask = parseAsk(data);
    });
  }

  /** 받아 둔 물음을 꺼내 쓴다(없으면 null). 서버에 물었다고 적는다. */
  take(npc: string): NpcAsk | null {
    const ask = this.held.get(npc)?.ask ?? null;
    this.held.delete(npc);
    if (ask) this.done(ask.id);
    return ask;
  }

  /** answer: 고른 답(1부터), 없으면 묻기만 함 */
  done(ask: string, answer?: number) {
    void supabase.rpc('npc_ask_done', answer === undefined ? { ask } : { ask, answer }).then(() => undefined);
  }
}

export const npcAsks = new NpcAsks();
