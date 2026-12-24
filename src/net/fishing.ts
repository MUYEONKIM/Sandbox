import { supabase } from './supabase';

/**
 * 직접 하는 낚시(2026-12-24, SQL 20261226100000_fishing.sql): 내 도감과 가방, 던질 수 있는 물 칸, 던지기와 올리기, 팔기.
 * 무엇이 무는지, 언제 무는지, 얼마나 버티는지, 값은 모두 서버가 정하고 화면은 그 답을 따른다.
 * 이름·설명·값은 잡은 것만, 본 곳과 때는 본 것만 온다. 종류를 더할 때는 서버 표와 그림(src/art/fishArt.ts)에 줄을 더하면 된다.
 */
export type FishSlot = 'morning' | 'day' | 'dusk' | 'night';

export interface Fish {
  id: string;
  /** 물었던 적이 있는지(놓쳤어도 true) */
  seen: boolean;
  /** 지금까지 잡은 수 */
  caught: number;
  /** 가방에 든 수 */
  count: number;
  /** 마지막으로 본 곳과 때. 본 적이 없으면 빈 글 */
  map: string;
  slot: FishSlot | '';
  snow: boolean;
  /** 잡은 적이 없으면 빈 글과 0 */
  name: string;
  note: string;
  rarity: string;
  price: number;
}

/** 찌를 던질 수 있는 물 칸 사각형(끝 칸 포함) */
export interface FishSpot {
  map: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 서버가 정한 이번 낚시: 무는 때, 당기는 시간, 힘쓰는 때. 무엇인지는 올린 뒤에 온다. */
export interface FishCast {
  /** 던진 뒤 물 때까지(ms) */
  wait: number;
  /** 잘 당겼을 때 걸리는 시간(ms) */
  pull: number;
  /** 드문 정도 0~3 */
  tier: number;
  move: 'burst' | 'hold' | 'run';
  /** 끌어온 정도(0~1)가 at에 닿으면 ms 동안 힘을 쓴다. */
  fights: { at: number; ms: number }[];
  /** 낚싯대: 줄이 팽팽해지는 속도에 곱하는 값 */
  tension: number;
}

export type CastResult = { ok: true; cast: FishCast } | { ok: false; reason: 'not here' | 'failed' };

/** 올리거나 놓친 결과. landed가 false면 놓친 것이다. */
export interface FishLanded {
  fish: Fish;
  landed: boolean;
  tier: number;
  /** 처음 잡았거나(landed) 처음 봤다 */
  first: boolean;
}

const RELOAD_GAP_MS = 30_000;
const SLOTS = new Set(['morning', 'day', 'dusk', 'night']);

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const int = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0);

function parseFish(d: Record<string, unknown>): Fish | null {
  if (typeof d.id !== 'string') return null;
  const slot = text(d.slot);
  return {
    id: d.id,
    seen: d.seen === true,
    caught: int(d.caught),
    count: int(d.count),
    map: text(d.map),
    slot: SLOTS.has(slot) ? (slot as FishSlot) : '',
    snow: d.snow === true,
    name: text(d.name),
    note: text(d.note),
    rarity: text(d.rarity),
    price: int(d.price),
  };
}

function parseCast(d: Record<string, unknown>): FishCast | null {
  const wait = Number(d.wait);
  const pull = Number(d.pull);
  if (!(wait >= 0) || !(pull > 0)) return null;
  const fights: FishCast['fights'] = [];
  if (Array.isArray(d.fights)) {
    for (const f of d.fights as Record<string, unknown>[]) {
      const at = Number(f.at);
      const ms = Number(f.ms);
      if (at > 0 && at < 1 && ms > 0) fights.push({ at, ms });
    }
  }
  fights.sort((a, b) => a.at - b.at);
  const tension = Number(d.tension);
  return {
    wait,
    pull,
    tier: Math.max(0, Math.min(3, int(d.tier))),
    move: d.move === 'hold' || d.move === 'run' ? d.move : 'burst',
    fights,
    tension: tension > 0 ? tension : 1,
  };
}

export class FishBook {
  private readonly items = new Map<string, Fish>();
  private readonly listeners: (() => void)[] = [];
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  loaded = false;
  spots: FishSpot[] = [];
  /** 물었을 때 누를 수 있는 시간과, 끌어오지 못하면 달아나는 시간(ms, 서버 설정) */
  hookMs = 1500;
  escapeMs = 30_000;

  /** 내 낚시 상태를 받는다(접속할 때 한 번). 받지 못했으면 도감을 열거나 던지기 전에 다시 받는다. */
  load(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    if (this.loading) return this.loading;
    if (performance.now() - this.triedAt < RELOAD_GAP_MS) return Promise.resolve();
    this.triedAt = performance.now();
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('fish_state');
      if (error || !data || typeof data !== 'object') return;
      const d = data as Record<string, unknown>;
      if (Array.isArray(d.fish)) {
        for (const row of d.fish as Record<string, unknown>[]) {
          const item = parseFish(row);
          if (item) this.items.set(item.id, item);
        }
      }
      if (Array.isArray(d.spots)) {
        this.spots = (d.spots as Record<string, unknown>[]).flatMap((s) =>
          typeof s.map === 'string' && [s.x0, s.y0, s.x1, s.y1].every((v) => typeof v === 'number')
            ? [{ map: s.map, x0: s.x0 as number, y0: s.y0 as number, x1: s.x1 as number, y1: s.y1 as number }]
            : [],
        );
      }
      if (Number(d.hook) > 0) this.hookMs = Number(d.hook);
      if (Number(d.escape) > 0) this.escapeMs = Number(d.escape);
      this.loaded = true;
      this.changed();
    })().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  /** 가방의 수를 서버 값으로 다시 맞춘다(요리에 물고기를 쓴 뒤, 2026-12-27). */
  reload(): Promise<void> {
    this.loaded = false;
    this.triedAt = -Infinity;
    return this.load();
  }

  /** 서버 차례(도감 차례) */
  get all(): readonly Fish[] {
    return [...this.items.values()];
  }

  get(id: string) {
    return this.items.get(id);
  }

  /** 가방에 든 물고기 */
  get stock(): Fish[] {
    return this.all.filter((fish) => fish.count > 0);
  }

  /** 가방의 값 합(LUK를 곱하기 전) */
  get stockValue() {
    return this.stock.reduce((sum, fish) => sum + fish.price * fish.count, 0);
  }

  /** 한 번이라도 잡은 적이 있는지 */
  get everCaught() {
    return this.all.some((fish) => fish.caught > 0);
  }

  /** 서버가 돌려준 남은 수로 가방을 맞춘다(NPC의 부탁으로 건넨 뒤, net/favor.ts) */
  setCount(id: string, count: number) {
    const fish = this.items.get(id);
    if (!fish || fish.count === count) return;
    fish.count = count;
    this.changed();
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }

  /** 물 칸 (x, y)에 던진다. 내 자리가 서버에 저장된 뒤에 부른다(서버가 맵과 거리를 본다). */
  async cast(x: number, y: number): Promise<CastResult> {
    const { data, error } = await supabase.rpc('fish_cast', { x, y });
    if (error) return { ok: false, reason: error.message === 'not here' ? 'not here' : 'failed' };
    const cast = parseCast((data ?? {}) as Record<string, unknown>);
    return cast ? { ok: true, cast } : { ok: false, reason: 'failed' };
  }

  /** 올렸다(true)거나 놓쳤다(false). 받지 못하면 null */
  async land(caught: boolean): Promise<FishLanded | null> {
    const { data, error } = await supabase.rpc('fish_land', { caught });
    if (error || !data) return null;
    const d = data as Record<string, unknown>;
    const fish = parseFish(d);
    if (!fish) return null;
    this.items.set(fish.id, fish);
    this.changed();
    return { fish, landed: d.landed === true, tier: int(d.tier), first: d.first === true };
  }

  /** 물기 전에 거뒀다. 답을 기다리지 않는다. */
  stop() {
    void supabase.rpc('fish_stop').then(() => undefined);
  }

  /** 가방의 물고기를 모두 판다. 판 뒤의 골드와 번 골드(글자), 실패하면 null */
  async sell(): Promise<{ gold: string; earned: string } | null> {
    const { data, error } = await supabase.rpc('sell_fish');
    const d = data as { gold?: unknown; earned?: unknown } | null;
    if (error || !d || typeof d.gold !== 'string' || typeof d.earned !== 'string') return null;
    for (const fish of this.items.values()) fish.count = 0;
    this.changed();
    return { gold: d.gold, earned: d.earned };
  }
}

export const fishBook = new FishBook();
