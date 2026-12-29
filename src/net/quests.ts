import { supabase } from './supabase';
import type { HeartScene } from './heartScene';

export interface Goal {
  kind: string;
  label: string;
  have: number;
  count: number;
  id?: string;
  what?: string;
  to?: string;
  map?: string;
  floor?: number;
}
export interface Entry {
  id: string;
  title: string;
  cast: Record<string,string>;
  story: string[];
  goals: Goal[];
  next: string;
  ready: boolean;
}
interface Book {
  active: Entry[];
  done: Entry[];
  marks: Record<string,string[]>;
  returns: boolean;
  hello: string[];
}
export interface QuestScene extends HeartScene {
  quest: string;
  ticket: string;
}

class Quests {
  book: Book | null = null;
  private listeners = new Set<() => void>();
  private started?: Promise<void>;
  start() {
    return this.started ??= this.load();
  }
  private version = 0;
  private timer = 0;
  private dayTimer = 0;
  onChange(fn: () => void) {
    this.listeners.add(fn);
  }
  async load() {
    clearTimeout(this.timer);
    const version = ++this.version;
    const { data, error } = await supabase.rpc('quest_book');
    if (version !== this.version || error) return;
    clearTimeout(this.dayTimer);
    if (data) this.dayTimer = window.setTimeout(() => void this.load(), 86401000 - ((Date.now() + 32400000) % 86400000));
    if (JSON.stringify(this.book) === JSON.stringify(data)) return;
    this.book = data;
    for (const fn of this.listeners) fn();
  }
  changed(kind?: string) {
    if (!this.book || (kind && !this.book.active.some(q => q.goals.some(g => g.kind === kind)))) return;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.load(), 350);
  }
  async open(npc: string, cue: 'talk' | 'hello' | 'return'): Promise<QuestScene | null> {
    const { data } = await supabase.rpc('quest_open', { npc, cue });
    return data;
  }
  failed?: () => void;
  apply?: (changes: Array<{ kind: string; item: string; left: number; left_stack?: number; label?: string; gain?: number }>) => void;
  async next(scene: QuestScene, picks: Record<string,string>) {
    const { data } = await supabase.rpc('quest_next', { quest: scene.quest, picks: { ...picks, _ticket: scene.ticket } });
    if (!data) this.failed?.();
    if (data?.changes) this.apply?.(data.changes);
    await this.load();
    return data;
  }
  async quit(quest: string) {
    await supabase.rpc('quest_quit', { quest });
    await this.load();
  }
}
export const quests = new Quests();
