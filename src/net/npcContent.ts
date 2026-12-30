import { addNpcWords, type NpcLine, type NpcWords } from '../game/npcLines';
import { addResidentWords } from '../game/residentLines';
import { RESIDENTS, setResidentNames } from '../game/residents';
import { rememberRomance } from './npcRomance';
import { supabase } from './supabase';

/**
 * DB에 글이 있는 NPC(언덕 맵, game/hillNpcs.ts)의 이름과 고정 대사를 받는다(2026-12-24, SQL 20261225200000_hill_npcs.sql).
 * 그 NPC가 있는 맵에 들어갈 때 한 번 받고 접속한 동안 둔다. 받지 못했으면 그 맵에 있는 동안 NpcCrew가 사이를 두고 다시 부른다.
 */
const loaded = new Map<string, string>();
/** 받는 중인 요청(맵을 나갔다 바로 들어와도 한 번만 보낸다) */
const pending = new Map<string, Promise<boolean>>();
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

/** 받아서 loaded에 넣는다. false면 읽지 못함 */
async function read(ids: readonly string[]) {
  try {
    const [npcs, lines] = await Promise.all([
      supabase.from('content_npcs').select('id, name, romance').in('id', ids).eq('enabled', true),
      supabase.from('content_lines').select('speaker, slot, text, tag').in('speaker', ids).eq('enabled', true).order('sort'),
    ]);
    if (npcs.error || lines.error) return false;
    for (const { id, name, romance } of npcs.data as { id: string; name: string; romance: boolean }[]) {
      const words = wordsOf((lines.data as Row[]).filter((r) => r.speaker === id));
      if (!words) continue;
      rememberRomance(id, romance);
      addNpcWords(id, words);
      addResidentWords(id, words);
      loaded.set(id, name);
    }
    return true;
  } catch {
    return false;
  }
}

/** 말을 걸 수 있는 NPC의 이름(id → 이름). 꺼졌거나 글이 없는 NPC는 빠진다. 읽지 못했으면 null(다시 부르면 된다). */
export async function loadNpcContent(ids: readonly string[]): Promise<ReadonlyMap<string, string> | null> {
  const missing = ids.filter((id) => !loaded.has(id));
  if (missing.length) {
    const key = missing.join();
    const request = pending.get(key) ?? read(missing).finally(() => pending.delete(key));
    pending.set(key, request);
    if (!(await request)) return null;
  }
  return new Map(ids.flatMap((id) => (loaded.has(id) ? [[id, loaded.get(id)!] as const] : [])));
}

let residentsLoaded = false;
/**
 * 이름이 화면 코드에 없는 주민(residents.ts)의 이름과 대사를 받는다. 맵을 올릴 때마다 부르고, 한 번 받으면 다시 묻지 않는다.
 * 받기 전에는 그 주민들이 맵에 나오지 않는다(npcWalker.ts).
 */
export async function loadResidentNames() {
  if (residentsLoaded) return;
  const names = await loadNpcContent(RESIDENTS.filter((r) => r.name === undefined).map((r) => r.id));
  if (!names) return;
  residentsLoaded = true;
  setResidentNames(names);
}
