import { currentUser } from '../../net/auth';
import { chapterTold } from '../../net/chapter';

type Picks = Record<string, string>;
const pending = new Map<string, Picks>();

/** 아직 서버에서 확인하지 못한 장면. 다른 탭의 답을 덮어쓰지 않게 사람과 장면마다 따로 둔다. */
export class StoryNotes {
  private key: string;
  private notes = new Map<string, Picks>();

  constructor(private readonly player: string) {
    this.key = player && 'chapter-picks:' + player + ':';
    if (!this.key) return;
    const keys = new Set(pending.keys());
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(this.key)) keys.add(key);
      }
    } catch { /* 저장소가 막힌 기기에서는 이 창에서만 이어 간다. */ }
    for (const key of keys) {
      if (!key.startsWith(this.key)) continue;
      const picks = this.read(key);
      if (picks) this.notes.set(key.slice(this.key.length), picks);
    }
  }

  private read(key: string): Picks | undefined {
    if (pending.has(key)) return pending.get(key);
    try {
      const raw = localStorage.getItem(key);
      const picks = raw && JSON.parse(raw);
      if (picks && typeof picks === 'object' && !Array.isArray(picks) && Object.values(picks).every((v) => typeof v === 'string')) return picks;
    } catch { /* 읽지 못한 장면은 건드리지 않는다. */ }
  }

  /** 건너뛴 장면만 앞의 답을 쓴다. 이름을 비워 직접 제출한 것도 새 답이다. */
  remember(id: string, picks: Picks) {
    if (!this.key) return picks;
    const key = this.key + id;
    const saved = Object.keys(picks).length ? picks : this.read(key) ?? picks;
    this.notes.set(id, saved);
    try {
      localStorage.setItem(key, JSON.stringify(saved));
      pending.delete(key);
    } catch { pending.set(key, saved); }
    return saved;
  }

  async owned() {
    return !!this.player && (await currentUser())?.id === this.player;
  }

  /** 재시도 사이에 계정이나 답이 바뀌면 앞의 답을 보내거나 새 답을 지우지 않는다. */
  async send(id: string, picks: Picks, limit: AbortSignal) {
    const key = this.key + id;
    const same = () => this.notes.get(id) === picks && JSON.stringify(this.read(key)) === JSON.stringify(picks);
    if (!(await this.owned()) || !same()) return;
    await chapterTold(id, picks, limit);
    if (!(await this.owned()) || !same()) return;
    this.notes.delete(id);
    pending.delete(key);
    try { localStorage.removeItem(key); } catch { /* 다음에 다시 확인한다. */ }
  }

  /** 바로 다음 장면에서도 방금 고른 말을 쓴다. */
  fill(memory: Picks) {
    for (const picks of this.notes.values()) Object.assign(memory, picks);
  }

  /** 창을 다시 열 때 따로 적어 둔 장면만 보낸다. 전투와 결과를 다시 보내지 않는다. */
  async resend() {
    if (!this.notes.size) return;
    const limit = AbortSignal.timeout(5000);
    for (const [scene, picks] of this.notes) {
      if (limit.aborted) return;
      try {
        await this.send(scene, picks, limit);
      } catch { /* 이 장면은 다음에 다시 보낸다. */ }
    }
  }
}
