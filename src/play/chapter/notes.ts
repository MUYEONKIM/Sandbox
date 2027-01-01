import { chapterTold } from '../../net/chapter';

type Picks = Record<string, string>;
const pending = new Map<string, Map<string, Picks>>();

/** 아직 서버에서 확인하지 못한 장면. 같은 기기를 쓰더라도 다른 사람의 이름이나 선택을 보내지 않는다. */
export class StoryNotes {
  private key: string;
  private notes: Map<string, Picks>;

  constructor(player: string) {
    this.key = player && 'chapter-picks:' + player;
    this.notes = pending.get(this.key) ?? new Map();
    if (!this.key || pending.has(this.key)) return;
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) {
        for (const [id, picks] of Object.entries(JSON.parse(raw))) {
          if (picks && typeof picks === 'object' && Object.values(picks).every((v) => typeof v === 'string')) {
            this.notes.set(id, picks as Picks);
          }
        }
      }
    } catch { /* 저장소가 막힌 기기에서는 이 창에서만 이어 간다. */ }
    pending.set(this.key, this.notes);
  }

  private keep() {
    if (!this.key) return;
    try {
      if (this.notes.size) localStorage.setItem(this.key, JSON.stringify(Object.fromEntries(this.notes)));
      else localStorage.removeItem(this.key);
    } catch { /* 이 창에서만 기억한다. */ }
  }

  /** 이미 고른 말은 다시 읽고 건너뛰어도 빈 값으로 바꾸지 않는다. */
  remember(id: string, picks: Picks) {
    const saved = this.notes.get(id);
    if (saved) return saved;
    this.notes.set(id, picks);
    this.keep();
    return picks;
  }

  confirmed(id: string, picks: Picks) {
    if (this.notes.get(id) !== picks) return;
    this.notes.delete(id);
    this.keep();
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
        await chapterTold(scene, picks, limit);
        this.confirmed(scene, picks);
      } catch { /* 이 장면은 다음에 다시 보낸다. */ }
    }
  }
}
