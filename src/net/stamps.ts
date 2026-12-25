import { supabase } from './supabase';

/**
 * 도시 도장(2026-12-25, SQL 20261229500000_city_stamps.sql): 내 도장 책과 찍기.
 * 도장의 이름, 구역, 차례, 어느 체험이 찍는지(acts), 그림 칸(art)은 모두 서버 표에서 온다.
 * 구역이 늘 때는 서버 표에 한 줄, 시트 그림에 한 칸만 더하면 되고 이 파일은 고치지 않는다.
 * 서버에 표가 아직 없으면 받지 못한 채로 조용히 남는다(loaded가 false).
 */
export interface CityStamp {
  id: string;
  name: string;
  /** 도감에서 한 줄로 묶이는 구역(맵 이름) */
  zone: string;
  /** 시트 그림의 칸(왼쪽 위부터 0) */
  art: number;
  /** 화면이 체험을 끝까지 했을 때 넘기는 이름들 */
  acts: readonly string[];
  got: boolean;
  /** 처음 찍은 날(YYYY.MM.DD). 아직이면 빈 글 */
  at: string;
}

export type StampResult = { ok: true; stamp: CityStamp; first: boolean } | { ok: false; reason: 'not here' | 'failed' };

/** 받지 못했을 때 다시 받기까지(ms) */
const RELOAD_GAP_MS = 30_000;

const text = (v: unknown) => (typeof v === 'string' ? v : '');

function parse(d: Record<string, unknown>): CityStamp | null {
  if (typeof d.id !== 'string' || typeof d.zone !== 'string') return null;
  const art = Number(d.art);
  return {
    id: d.id,
    name: text(d.name),
    zone: d.zone,
    art: Number.isSafeInteger(art) && art >= 0 ? art : 0,
    acts: Array.isArray(d.acts) ? d.acts.filter((act): act is string => typeof act === 'string') : [],
    got: d.got === true,
    at: text(d.at),
  };
}

export class StampBook {
  private readonly items = new Map<string, CityStamp>();
  private readonly listeners: (() => void)[] = [];
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  loaded = false;

  /** 내 도장 책을 받는다(접속할 때 한 번). 받지 못했으면 도감을 열거나 체험을 끝냈을 때 다시 받는다. */
  load(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    if (this.loading) return this.loading;
    if (performance.now() - this.triedAt < RELOAD_GAP_MS) return Promise.resolve();
    this.triedAt = performance.now();
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('city_stamp_book');
      if (error || !Array.isArray(data)) return;
      for (const row of data as Record<string, unknown>[]) {
        const item = parse(row);
        if (item) this.items.set(item.id, item);
      }
      this.loaded = true;
      this.changed();
    })()
      .catch(() => undefined)
      .finally(() => {
        this.loading = null;
      });
    return this.loading;
  }

  /** 서버 차례 */
  get all(): readonly CityStamp[] {
    return [...this.items.values()];
  }

  /** 이 체험으로 찍히는 도장 */
  byAct(act: string) {
    for (const item of this.items.values()) if (item.acts.includes(act)) return item;
    return undefined;
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }

  /** 찍는다. 내 맵이 서버에 저장된 뒤에 부른다(서버가 저장된 맵을 본다). */
  async stamp(id: string): Promise<StampResult> {
    try {
      const { data, error } = await supabase.rpc('city_stamp', { which: id });
      if (error) return { ok: false, reason: error.message === 'not here' ? 'not here' : 'failed' };
      const d = (data ?? {}) as Record<string, unknown>;
      const old = this.items.get(id);
      if (!old || d.id !== id) return { ok: false, reason: 'failed' };
      const stamp: CityStamp = { ...old, got: true, at: text(d.at) };
      this.items.set(id, stamp);
      this.changed();
      return { ok: true, stamp, first: d.first === true };
    } catch {
      return { ok: false, reason: 'failed' };
    }
  }
}

export const stampBook = new StampBook();
