import { supabase } from './supabase';

/**
 * NPC의 하루 부탁(2026-12-24, SQL 20261227210000_favors.sql). 한국 날짜로 하루에 한 명이 물건 하나를 부탁한다.
 * 누가 무엇을 부탁하는지는 서버가 정하고 그날 바뀌지 않는다(favor_today). 건네면 서버가 물건을 빼고 골드와 친밀도를 준다(favor_give, 하루 한 번).
 * 접속할 때와 날이 바뀐 뒤에 받는다. 서버 함수가 없거나 꺼져 있으면 부탁이 없는 것으로 친다(표시 없음, 평소 대화 그대로).
 */
export interface Favor {
  day: string;
  npc: string;
  name: string;
  kind: 'crop' | 'stash' | 'fish' | 'food' | 'goods';
  item: string;
  count: number;
  /** "당근 4개" */
  what: string;
  done: boolean;
  /** 부탁하는 말 */
  ask: string;
}

export interface FavorTaken {
  kind: 'crop' | 'stash' | 'fish' | 'food' | 'goods';
  item: string;
  left: number;
  leftStack?: number;
}

export interface FavorGiven {
  /** 건넨 뒤 내 골드(글자) */
  gold: string;
  earned: number;
  /** 건넨 뒤 친밀도(말을 해 본 적이 없으면 null)와 이번에 오른 점수 */
  points: number | null;
  gain: number;
  /** 고마움 말 */
  line: string | null;
  taken: FavorTaken;
}

export type FavorError = 'not enough' | 'not here' | 'done' | 'failed';

/** food: 만든 음식(2026-12-27 요리, SQL 20261227300000_food_links.sql) */
const KINDS: readonly string[] = ['crop', 'stash', 'fish', 'food', 'goods'];
/** 받지 못했을 때 다시 받기까지(ms, 제가 정한 것) */
const RELOAD_GAP_MS = 30_000;

export class FavorBook {
  private readonly listeners: (() => void)[] = [];
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  private loaded = false;
  /** 다음 한국 날짜가 되는 때(기기 시각 ms). 지나면 다시 받는다 */
  private until = 0;
  today: Favor | null = null;

  /** 접속할 때, 그리고 날이 바뀐 뒤 처음 부를 때 받는다 */
  load(): Promise<void> {
    if (this.loading) return this.loading;
    const stale = this.loaded && Date.now() >= this.until;
    if ((this.loaded && !stale) || performance.now() - this.triedAt < RELOAD_GAP_MS) return Promise.resolve();
    this.triedAt = performance.now();
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('favor_today');
      if (error) return;
      this.loaded = true;
      const d = (data ?? null) as Record<string, unknown> | null;
      if (!d || typeof d.npc !== 'string' || !KINDS.includes(d.kind as string) || typeof d.item !== 'string' || typeof d.count !== 'number') {
        this.today = null;
        // 꺼져 있으면 한 시간 뒤에 다시 본다
        this.until = Date.now() + 3_600_000;
      } else {
        this.today = {
          day: typeof d.day === 'string' ? d.day : '',
          npc: d.npc,
          name: typeof d.name === 'string' ? d.name : '',
          kind: d.kind as Favor['kind'],
          item: d.item,
          count: d.count,
          what: typeof d.what === 'string' ? d.what : '',
          done: d.done === true,
          ask: typeof d.ask === 'string' ? d.ask : '',
        };
        this.until = Date.now() + (typeof d.left === 'number' && d.left > 0 ? d.left : 3_600_000) + 1000;
      }
      this.changed();
    })().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }

  /** 오늘 이 NPC가 아직 받지 못한 부탁(없으면 null). 날이 바뀌었으면 없는 것으로 치고 다시 받는다 */
  open(npc: string): Favor | null {
    if (this.loaded && Date.now() >= this.until) {
      void this.load();
      return null;
    }
    const favor = this.today;
    return favor && favor.npc === npc && !favor.done ? favor : null;
  }

  /** 건넨다 */
  async give(): Promise<FavorGiven | FavorError> {
    const { data, error } = await supabase.rpc('favor_give');
    if (error) {
      const m = error.message;
      if (m === 'done' && this.today) {
        this.today = { ...this.today, done: true };
        this.changed();
      }
      return m === 'not enough' || m === 'not here' || m === 'done' ? m : 'failed';
    }
    const d = (data ?? {}) as Record<string, unknown>;
    const t = (d.taken ?? {}) as Record<string, unknown>;
    if (typeof d.gold !== 'string' || !KINDS.includes(t.kind as string) || typeof t.item !== 'string' || typeof t.left !== 'number') return 'failed';
    if (this.today) {
      this.today = { ...this.today, done: true };
      this.changed();
    }
    return {
      gold: d.gold,
      earned: typeof d.earned === 'number' ? d.earned : 0,
      points: typeof d.points === 'number' ? d.points : null,
      gain: typeof d.gain === 'number' ? d.gain : 0,
      line: typeof d.line === 'string' && d.line ? d.line : null,
      taken: { kind: t.kind as Favor['kind'], item: t.item, left: t.left, leftStack: typeof t.left_stack === 'number' ? t.left_stack : undefined },
    };
  }
}

export const favorBook = new FavorBook();
