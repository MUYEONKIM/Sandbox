import { addNpcWords, type NpcLine, type NpcWords } from '../game/npcLines';
import { supabase } from './supabase';

/**
 * DB에 글이 있는 NPC(언덕 맵, game/hillNpcs.ts)의 이름과 고정 대사를 받는다(2026-12-24, SQL 20261225200000_hill_npcs.sql).
 * 그 NPC가 있는 맵에 들어갈 때 한 번 받고 접속한 동안 둔다. 받지 못했으면 다음에 들어갈 때 다시 받는다.
 */
const loaded = new Map<string, string>();
const HOLD: NpcLine = { text: '', hold: true };

interface Row {
  speaker: string;
  slot: string;
  text: string;
  tag: string;
}

function wordsOf(rows: readonly Row[]): NpcWords | null {
  const all = (slot: string) =>
    rows.filter((r) => r.slot === slot).map((r): NpcLine => (r.tag === 'dialog' ? { text: r.text, dialog: true } : r.tag === 'aside' ? { text: r.text, aside: true } : r.text));
  const one = (slot: string) => all(slot)[0] ?? HOLD;
  const text = (slot: string) => rows.find((r) => r.slot === slot)?.text;
  const always = all('always');
  const plain = text('short_greet') ?? text('always');
  if (!always.length || plain === undefined) return null;
  return {
    lines: {
      greet: one('greet'),
      always,
      phase: { morning: one('morning'), noon: one('noon'), sunset: one('sunset'), night: one('night'), dawn: one('dawn') },
      season: { spring: one('spring'), summer: one('summer'), autumn: one('autumn'), winter: one('winter') },
      day: { xmas: one('xmas'), newyear: one('newyear') },
      newcomer: one('newcomer'),
      regular: one('regular'),
    },
    shortGreet: plain,
    nights: rows.filter((r) => r.slot === 'night_aside').map((r) => r.text),
    bond: { acquaint: text('acquaint') ?? plain, familiar: text('familiar') ?? plain, friend: text('friend') ?? plain, close: text('close') ?? plain },
  };
}

/** 말을 걸 수 있는 NPC의 이름(id → 이름). 꺼졌거나 글이 없는 NPC, 받지 못한 NPC는 빠진다. */
export async function loadNpcContent(ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
  const missing = ids.filter((id) => !loaded.has(id));
  if (missing.length) {
    const [npcs, lines] = await Promise.all([
      supabase.from('content_npcs').select('id, name').in('id', missing).eq('enabled', true),
      supabase.from('content_lines').select('speaker, slot, text, tag').in('speaker', missing).eq('enabled', true).order('sort'),
    ]);
    if (!npcs.error && !lines.error) {
      for (const { id, name } of npcs.data as { id: string; name: string }[]) {
        const words = wordsOf((lines.data as Row[]).filter((r) => r.speaker === id));
        if (!words) continue;
        addNpcWords(id, words);
        loaded.set(id, name);
      }
    }
  }
  return new Map(ids.flatMap((id) => (loaded.has(id) ? [[id, loaded.get(id)!] as const] : [])));
}
