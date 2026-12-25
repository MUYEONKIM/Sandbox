import { supabase } from './supabase';

/**
 * 사람이 지키는 가게 둘(2026-12-25, SQL 20261229610000_city_shops.sql): 재료 가게(grocery), 기념품 가게(gift).
 * 값, 하루에 살 수 있는 수, 가진 수는 서버가 셈한다(city_shop_state, city_shop_buy). 화면은 받은 값을 보여 주기만 한다.
 * 산 장식은 접속할 때 한 번 받아 인벤토리 장식품 탭에 낸다(city_shop_decor).
 */
export type CityShopId = 'grocery' | 'gift';

export interface CityShopItem {
  kind: 'crop' | 'stash' | 'decor';
  item: string;
  name: string;
  price: number;
  /** 하루에 살 수 있는 수(없으면 null)와 오늘 산 수 */
  dayLimit: number | null;
  bought: number;
  /** 가질 수 있는 수(없으면 null)와 가진 수 */
  ownLimit: number | null;
  owned: number;
}

export interface CityShopView {
  /** 내 골드(글자) */
  gold: string;
  items: CityShopItem[];
}

export type CityShopError = 'gold' | 'day' | 'own' | 'here' | 'failed';

const KINDS: readonly string[] = ['crop', 'stash', 'decor'];
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function toView(data: unknown): CityShopView | null {
  const d = (data ?? null) as Record<string, unknown> | null;
  if (!d || typeof d.gold !== 'string' || !Array.isArray(d.items)) return null;
  const items: CityShopItem[] = [];
  for (const raw of d.items as Record<string, unknown>[]) {
    const price = num(raw?.price);
    if (!raw || !KINDS.includes(raw.kind as string) || typeof raw.item !== 'string' || typeof raw.name !== 'string' || price === null) continue;
    items.push({
      kind: raw.kind as CityShopItem['kind'],
      item: raw.item,
      name: raw.name,
      price,
      dayLimit: num(raw.day_limit),
      bought: num(raw.bought) ?? 0,
      ownLimit: num(raw.own_limit),
      owned: num(raw.owned) ?? 0,
    });
  }
  return { gold: d.gold, items };
}

function toError(message: string | undefined): CityShopError {
  if (message?.includes('not enough gold')) return 'gold';
  if (message?.includes('day limit')) return 'day';
  if (message?.includes('own limit')) return 'own';
  if (message?.includes('not here')) return 'here';
  return 'failed';
}

export async function cityShopState(shop: CityShopId): Promise<CityShopView | CityShopError> {
  const { data, error } = await supabase.rpc('city_shop_state', { shop });
  if (error) return toError(error.message);
  return toView(data) ?? 'failed';
}

export async function cityShopBuy(shop: CityShopId, item: CityShopItem, amount: number): Promise<CityShopView | CityShopError> {
  const { data, error } = await supabase.rpc('city_shop_buy', { shop, item_kind: item.kind, item: item.item, amount });
  if (error) return toError(error.message);
  return toView(data) ?? 'failed';
}

/** 내가 산 장식(인벤토리 장식품 탭). 서버 함수가 없으면 아무것도 없는 것으로 친다. */
class CityDecor {
  private readonly owned = new Set<string>();
  private readonly listeners: (() => void)[] = [];

  async load() {
    const { data, error } = await supabase.rpc('city_shop_decor');
    if (error || !Array.isArray(data)) return;
    this.owned.clear();
    for (const id of data) if (typeof id === 'string') this.owned.add(id);
    for (const listener of this.listeners) listener();
  }

  has(id: string) {
    return this.owned.has(id);
  }

  add(id: string) {
    if (this.owned.has(id)) return;
    this.owned.add(id);
    for (const listener of this.listeners) listener();
  }

  onChange(listener: () => void) {
    this.listeners.push(listener);
  }
}

export const cityDecor = new CityDecor();
