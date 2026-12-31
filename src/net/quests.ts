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
  /** 지금 단계의 할 일 한 줄. 예전 서버와 끝낸 부탁에는 없다 */
  todo?: string | null;
}
interface Book {
  active: Entry[];
  done: Entry[];
  marks: Record<string,string[]>;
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
  async open(npc: string, cue: 'talk'): Promise<QuestScene | null> {
    const { data } = await supabase.rpc('quest_open', { npc, cue });
    return data;
  }
  /** 마지막 장면 뒤에 목록을 다시 받는 일 */
  fresh: Promise<void> = Promise.resolve();
  failed?: () => void;
  /** 목록에서 그 부탁의 다음 일을 하러 가려고 눌렀다: 그 사람이나 그 곳까지 걸어간다(GameScene) */
  aim?: (quest: Entry) => void;
  apply?: (changes: Array<{ kind: string; item: string; grade?: 'normal' | 'praise' | 'blame'; left: number; left_stack?: number; label?: string; gain?: number }>) => void;
  async next(scene: QuestScene, picks: Record<string,string>) {
    const { data } = await supabase.rpc('quest_next', { quest: scene.quest, picks: { ...picks, _ticket: scene.ticket } });
    if (!data) this.failed?.();
    if (data?.changes) this.apply?.(data.changes);
    // 이어지는 말이 기다리지 않게 목록은 뒤에서 다시 받는다
    this.fresh = this.load();
    return data;
  }
  async quit(quest: string) {
    await supabase.rpc('quest_quit', { quest });
    await this.load();
  }
}
export const quests = new Quests();
