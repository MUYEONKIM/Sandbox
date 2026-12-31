import { goodsLeft } from './goods';
import { supabase } from './supabase';

/**
 * 요리(2026-12-27, SQL 20261227100000_cooking.sql): 음식 목록과 재료, 내 음식, 걸어 둔 요리, 먹은 음식.
 * 무엇이 드는지, 얼마나 걸리는지, 다 됐는지는 모두 서버가 정하고 화면은 그 답을 따른다. 음식을 더할 때는 서버 표 foods에 줄을 더한다.
 * 부르는 함수 넷(cook_state, cook_start, cook_take, eat_food)이 모두 같은 꼴의 상태를 돌려주어 그대로 갈아 끼운다.
 */
export type CookPlace = 'kitchen' | 'campfire';
export type CookStation = 'campfire' | 'counter' | 'stove' | 'oven';
export type FoodStat = 'hp' | 'atk' | 'def' | 'agi' | 'luc' | 'all';

export interface FoodNeed {
  /** crop 작물, stash 자원, fish 물고기 한 종, fishgroup 물고기 무리, goods 목장과 과수원 것 */
  k: string;
  id: string;
  name: string;
  /** 한 개 만드는 데 드는 수 */
  n: number;
  /** 지금 가진 수 */
  have: number;
}

export interface Food {
  id: string;
  name: string;
  station: CookStation;
  seconds: number;
  stat: FoodStat;
  pct: number;
  needs: FoodNeed[];
  /** 있어야 하는 설비(요리사에게서 사거나 대장간에서 만든다, 써도 줄지 않음). 드는 것이 없으면 null */
  tool: { name: string; have: boolean } | null;
}

/** 가방의 음식, 먹은 음식 */
export interface Meal {
  id: string;
  name: string;
  stat: FoodStat;
  pct: number;
}

export interface Cooking {
  place: CookPlace;
  food: string;
  count: number;
  /** 서버 시각(ms) */
  doneAt: number;
}

export type CookError = 'not here' | 'busy' | 'not ready' | 'not enough' | 'no gear' | 'in run' | 'failed';

const STATIONS: readonly string[] = ['campfire', 'counter', 'stove', 'oven'];
const STATS: readonly string[] = ['hp', 'atk', 'def', 'agi', 'luc', 'all'];
/** 설비 이름은 서버가 준다(gearNames). 받지 못했을 때만 이것을 쓴다 */
const TOOLS: Record<string, string> = { copper_pan: '구리 팬', iron_pot: '무쇠 솥', silver_ware: '은식기' };
const ERRORS: readonly string[] = ['not here', 'busy', 'not ready', 'not enough', 'no gear', 'in run'];
/** 받지 못했을 때 다시 받기까지(ms) */
const RELOAD_GAP_MS = 30_000;

const int = (v: unknown) => (Number.isSafeInteger(Number(v)) ? Number(v) : 0);

export function parseMeal(v: unknown): Meal | null {
  if (!v || typeof v !== 'object') return null;
  const d = v as Record<string, unknown>;
  if (typeof d.id !== 'string' || typeof d.name !== 'string' || !STATS.includes(d.stat as string)) return null;
  return { id: d.id, name: d.name, stat: d.stat as FoodStat, pct: Number(d.pct) || 0 };
}

export class CookBook {
  foods: Food[] = [];
  /** 가방의 음식(서버 차례) */
  stock: (Meal & { count: number })[] = [];
  cooking: Cooking[] = [];
  /** 먹어 둔 음식(다음 모험에 붙는다) */
  meal: Meal | null = null;
  /** 지금 판에 붙은 음식 */
  runMeal: Meal | null = null;
  loaded = false;
  /** 서버 시각 − 이 기기 시각(ms) */
  private skew = 0;
  private readonly listeners: (() => void)[] = [];
  private loading: Promise<void> | null = null;
  private triedAt = -Infinity;
  /** 재료가 줄었을 때(요리를 걸었을 때) 가방을 맞추는 일. main.ts가 건다. */
  spent: (() => void) | null = null;

  /** 접속할 때 한 번 받는다. 받지 못했으면 창을 열 때 다시 받는다. */
  load(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    if (this.loading) return this.loading;
    if (performance.now() - this.triedAt < RELOAD_GAP_MS) return Promise.resolve();
    this.triedAt = performance.now();
    return this.refresh();
  }

  /** 서버의 지금 상태로 맞춘다(창을 열 때, 판이 시작되거나 끝났을 때). */
  refresh(): Promise<void> {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const { data, error } = await supabase.rpc('cook_state');
      if (!error) this.apply(data);
    })().finally(() => {
      this.loading = null;
    });
    return this.loading;
  }

  /** 서버 시각(ms) */
  now() {
    return Date.now() + this.skew;
  }

  count(id: string) {
    return this.stock.find((food) => food.id === id)?.count ?? 0;
  }

  name(id: string) {
    return this.stock.find((food) => food.id === id)?.name ?? this.foods.find((food) => food.id === id)?.name ?? '';
  }

  /** 선물한 뒤 서버가 돌려준 남은 수로 맞춘다. */
  setCount(id: string, count: number) {
    const at = this.stock.findIndex((food) => food.id === id);
    if (at < 0 || this.stock[at].count === count) return;
    if (count > 0) this.stock[at].count = count;
    else this.stock.splice(at, 1);
    this.changed();
  }

  /** 가게에서 사 먹은 뒤 서버가 돌려준 먹어 둔 음식으로 맞춘다(net/stalls.ts). */
  setMeal(meal: Meal | null) {
    this.meal = meal;
    this.changed();
  }

  /** 다른 함수가 함께 돌려준 요리 상태로 맞춘다(설비를 산 뒤, net/kitchenGear.ts). */
  sync(state: unknown) {
    this.apply(state);
  }

  at(place: CookPlace) {
    return this.cooking.find((c) => c.place === place) ?? null;
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }

  /** 요리를 건다. 재료는 서버가 바로 뺀다. */
  async start(food: string, amount: number): Promise<CookError | null> {
    const error = await this.call('cook_start', { food, amount });
    if (!error) this.spent?.();
    return error;
  }

  /** 다 된 요리를 꺼낸다. */
  take(place: CookPlace) {
    return this.call('cook_take', { place });
  }

  /** 먹는다. 먹어 둔 음식이 있으면 바뀐다. */
  eat(food: string) {
    return this.call('eat_food', { food });
  }

  private async call(fn: string, args: Record<string, unknown>): Promise<CookError | null> {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) return ERRORS.includes(error.message) ? (error.message as CookError) : 'failed';
    this.apply(data);
    return null;
  }

  private apply(data: unknown) {
    if (!data || typeof data !== 'object') return;
    const d = data as Record<string, unknown>;
    if (Number(d.now) > 0) this.skew = Number(d.now) - Date.now();
    const gear = Array.isArray(d.gear) ? (d.gear as unknown[]) : [];
    const names = (d.gearNames && typeof d.gearNames === 'object' ? d.gearNames : {}) as Record<string, unknown>;
    const toolName = (id: string) => (typeof names[id] === 'string' ? (names[id] as string) : (TOOLS[id] ?? id));
    this.foods = (Array.isArray(d.foods) ? (d.foods as Record<string, unknown>[]) : []).flatMap((f) => {
      if (typeof f.id !== 'string' || typeof f.name !== 'string' || !STATIONS.includes(f.station as string) || !STATS.includes(f.stat as string)) return [];
      const ingredients = Array.isArray(f.needs) ? (f.needs as Record<string, unknown>[]) : [];
      for (const n of ingredients) if (n.k === 'goods' && typeof n.id === 'string') goodsLeft(n.id, int(n.have));
      const needs = ingredients.map((n) => ({
        k: typeof n.k === 'string' ? n.k : '',
        id: typeof n.id === 'string' ? n.id : '',
        name: typeof n.name === 'string' ? n.name : '',
        n: int(n.n),
        have: int(n.have),
      }));
      return [{ id: f.id, name: f.name, station: f.station as CookStation, seconds: int(f.seconds), stat: f.stat as FoodStat, pct: Number(f.pct) || 0, needs, tool: typeof f.gear === 'string' ? { name: toolName(f.gear), have: gear.includes(f.gear) } : null }];
    });
    this.stock = (Array.isArray(d.stock) ? (d.stock as Record<string, unknown>[]) : []).flatMap((s) => {
      const meal = parseMeal(s);
      return meal && int(s.count) > 0 ? [{ ...meal, count: int(s.count) }] : [];
    });
    this.cooking = (Array.isArray(d.cooking) ? (d.cooking as Record<string, unknown>[]) : []).flatMap((c) =>
      (c.place === 'kitchen' || c.place === 'campfire') && typeof c.food === 'string' ? [{ place: c.place, food: c.food, count: int(c.count), doneAt: Number(c.doneAt) || 0 }] : [],
    );
    this.meal = parseMeal(d.meal);
    this.runMeal = parseMeal(d.runMeal);
    this.loaded = true;
    this.changed();
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }
}

export const cookBook = new CookBook();
