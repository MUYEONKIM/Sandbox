import { supabase } from './supabase';

/**
 * 언덕 맵 기념품(2026-12-24, SQL 20261225100000_souvenirs.sql): 내 도감과 가방, 오늘 자리, 줍기.
 * 무엇이 어디에 있는지, 하루에 몇 곳인지, 몇 개 가졌는지는 모두 서버가 정하고 화면은 그 답을 따른다.
 * 이름과 설명은 찾은 것만 온다. 종류를 더할 때는 서버 표와 그림 자료(src/souvenirDecor.ts)에 줄을 더하면 된다.
 */
export interface Souvenir {
  id: string;
  map: string;
  rare: boolean;
  /** 한 번이라도 찾았는지. 선물로 다 주어도 남는다. */
  found: boolean;
  /** 지금 가진 수 */
  count: number;
  /** 찾지 않았으면 빈 글 */
  name: string;
  note: string;
}

/** 오늘 그 맵에 놓인 것 가운데 내가 아직 줍지 않은 것 */
export interface SouvenirSpot {
  x: number;
  y: number;
  id: string;
}

export interface SouvenirDay {
  spots: SouvenirSpot[];
  /** 한국 날짜가 바뀔 때까지(ms) */
  left: number;
}

export type SouvenirPick = { ok: true; item: Souvenir; first: boolean } | { ok: false; reason: 'gone' | 'not here' | 'failed' };

/** 받지 못했을 때 다시 받기까지(ms) */
const RELOAD_GAP_MS = 30_000;

const text = (v: unknown) => (typeof v === 'string' ? v : '');

function parseItem(d: Record<string, unknown>): Souvenir | null {
  if (typeof d.id !== 'string' || typeof d.map !== 'string') return null;
  const count = Number(d.count);
  return { id: d.id, map: d.map, rare: d.rare === true, found: d.found === true, count: Number.isSafeInteger(count) ? count : 0, name: text(d.name), note: text(d.note) };
}

export class SouvenirBook {
  private readonly items = new Map<string, Souvenir>();
  private readonly listeners: (() => void)[] = [];
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  loaded = false;

  /** 내 도감을 받는다(접속할 때 한 번). 받지 못했으면 도감을 열거나 줍기 전에 다시 받는다. */
  load(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    if (this.loading) return this.loading;
    if (performance.now() - this.triedAt < RELOAD_GAP_MS) return Promise.resolve();
    this.triedAt = performance.now();
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('souvenir_book');
      if (error || !Array.isArray(data)) return;
      for (const row of data as Record<string, unknown>[]) {
        const item = parseItem(row);
        if (item) this.items.set(item.id, item);
      }
      this.loaded = true;
      this.changed();
    })().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  /** 서버 차례(맵마다 흔한 것 다음 드문 것) */
  get all(): readonly Souvenir[] {
    return [...this.items.values()];
  }

  get(id: string) {
    return this.items.get(id);
  }

  found(id: string) {
    return this.items.get(id)?.found === true;
  }

  count(id: string) {
    return this.items.get(id)?.count ?? 0;
  }

  /** 선물한 뒤 서버가 돌려준 남은 수로 맞춘다. */
  setCount(id: string, count: number) {
    const item = this.items.get(id);
    if (!item || item.count === count) return;
    item.count = count;
    this.changed();
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }

  /** 그 맵의 오늘 자리. 받지 못하면 null */
  async today(map: string): Promise<SouvenirDay | null> {
    const { data, error } = await supabase.rpc('souvenir_today', { place: map });
    if (error || !data || typeof data !== 'object') return null;
    const d = data as { spots?: unknown; left?: unknown };
    const spots: SouvenirSpot[] = [];
    if (Array.isArray(d.spots)) {
      for (const s of d.spots as Record<string, unknown>[]) {
        if (typeof s.x === 'number' && typeof s.y === 'number' && typeof s.id === 'string') spots.push({ x: s.x, y: s.y, id: s.id });
      }
    }
    return { spots, left: typeof d.left === 'number' && d.left > 0 ? d.left : 0 };
  }

  /** 줍는다. 내 자리가 서버에 저장된 뒤에 부른다(서버가 맵과 거리를 본다). */
  async pick(x: number, y: number): Promise<SouvenirPick> {
    const { data, error } = await supabase.rpc('souvenir_pick', { x, y });
    if (error) {
      const { message } = error;
      return { ok: false, reason: message === 'gone' || message === 'already' ? 'gone' : message === 'not here' ? 'not here' : 'failed' };
    }
    const d = (data ?? {}) as Record<string, unknown>;
    const item = parseItem(d);
    if (!item) return { ok: false, reason: 'failed' };
    this.items.set(item.id, item);
    this.changed();
    return { ok: true, item, first: d.first === true };
  }
}

export const souvenirBook = new SouvenirBook();
