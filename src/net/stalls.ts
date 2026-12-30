import { cookBook, parseMeal, type Meal } from './cooking';
import { supabase } from './supabase';

/**
 * 가게에서 음식 사 먹기(2026-12-26, SQL 20270104110000_food_stalls.sql): 차림표, 사서 바로 먹기, 맛본 음식.
 * 이름, 값, 효과, 주인의 한마디는 모두 서버 표에서 온다. 골드와 효과는 서버가 셈하고 화면은 그 답을 따른다.
 */
export type StallId = 'pojang' | 'noodle' | 'snack' | 'cotton' | 'rv-pojang' | 'rv-bread' | 'rv-cotton' | 'rv-noodle' | 'rv-snack' | 'rv-mandu';

export interface StallItem extends Meal {
  price: number;
}

export interface StallView {
  name: string;
  /** 내 골드(글자) */
  gold: string;
  items: StallItem[];
}

export interface Eaten {
  gold: string;
  food: Meal;
  /** 효과가 먹어 둔 음식으로 붙었는지(이미 먹어 둔 것이 있으면 false) */
  fed: boolean;
  /** 다 먹은 뒤 주인의 한마디와 그 사람 */
  npc: string;
  line: string;
}

export type StallError = 'gold' | 'here' | 'run' | 'soon' | 'closed' | 'failed';

export interface Taste {
  id: string;
  stall: string;
  place: string;
  /** 아직 안 먹었으면 빈 글 */
  name: string;
  count: number;
}

const ERRORS: Record<string, StallError> = { 'not enough gold': 'gold', 'not here': 'here', 'in run': 'run', 'too soon': 'soon', 'unknown stall': 'closed' };
const toError = (message: string): StallError => ERRORS[message] ?? 'failed';
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const record = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

export async function stallState(stall: StallId): Promise<StallView | StallError> {
  const { data, error } = await supabase.rpc('stall_state', { stall });
  if (error) return toError(error.message);
  const d = record(data);
  if (typeof d.gold !== 'string' || !Array.isArray(d.items)) return 'failed';
  const items = d.items.flatMap((raw) => {
    const food = parseMeal(raw);
    const price = Number(record(raw).price);
    return food && price > 0 ? [{ ...food, price }] : [];
  });
  return { name: text(d.name), gold: d.gold, items };
}

export async function stallEat(stall: StallId, food: string): Promise<Eaten | StallError> {
  const { data, error } = await supabase.rpc('stall_eat', { stall, food });
  if (error) return toError(error.message);
  const d = record(data);
  const eaten = parseMeal(d.food);
  if (!eaten || typeof d.gold !== 'string') return 'failed';
  cookBook.setMeal(parseMeal(d.meal));
  tasteBook.eaten(eaten, Number(d.count) || 1);
  return { gold: d.gold, food: eaten, fed: d.fed === true, npc: text(d.npc), line: text(d.line) };
}

/** 도감의 맛본 음식. 도감을 처음 열 때 받고, 먹을 때마다 그 줄만 고친다. 서버에 표가 없으면 빈 채로 남는다. */
class TasteBook {
  all: Taste[] = [];
  private loaded = false;
  private loading: Promise<void> | null = null;
  private readonly listeners: (() => void)[] = [];

  load(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    this.loading ??= (async () => {
      const { data, error } = await supabase.rpc('taste_book');
      if (error || !Array.isArray(data)) return;
      this.all = data.flatMap((raw) => {
        const d = record(raw);
        return typeof d.id === 'string' ? [{ id: d.id, stall: text(d.stall), place: text(d.place), name: text(d.name), count: Number(d.count) || 0 }] : [];
      });
      this.loaded = true;
      this.changed();
    })()
      .catch(() => undefined)
      .finally(() => {
        this.loading = null;
      });
    return this.loading;
  }

  eaten(food: Meal, count: number) {
    if (!this.loaded) return;
    for (const item of this.all) if (item.id === food.id) Object.assign(item, { name: food.name, count });
    this.changed();
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }

  private changed() {
    for (const listener of this.listeners) listener();
  }
}

export const tasteBook = new TasteBook();
