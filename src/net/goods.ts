import type { Economy } from '../game/economy';
import { parseGold } from '../game/gold';
import { supabase } from './supabase';

interface Product {
  id: string;
  kind: 'ranch' | 'orchard';
  label: string;
}

export interface GoodsState {
  catalog: Product[];
  goods: { item: string; total: number; grade: 'normal' | 'good' | 'best'; price: number; count: number }[];
}

const counts = new Map<string, number>();
const catalog = new Map<string, Product>();
export const goodsCount = (id: string) => counts.get(id) ?? 0;
export const goodsLabel = (id: string) => catalog.get(id)?.label ?? id;
export const goodsIcon = (id: string) => import.meta.env.BASE_URL + 'sprites/' + catalog.get(id)?.kind + '/goods/' + id + '.webp';
export function goodsLeft(id: string, count: number) {
  counts.set(id, count);
}

export function rememberGoods(state: GoodsState) {
  catalog.clear();
  counts.clear();
  for (const product of state.catalog) catalog.set(product.id, product);
  for (const row of state.goods) goodsLeft(row.item, goodsCount(row.item) + row.count);
  return state;
}

export async function refreshGoods(): Promise<GoodsState | null> {
  const { data } = await supabase.rpc('yard_stock');
  return data ? rememberGoods(data) : null;
}

export async function sellGoods(economy: Economy, item: string, grade: string) {
  const { data } = await supabase.rpc('sell_goods', { item, grade });
  if (!data) return null;
  const gold = parseGold(data.gold);
  if (gold !== null) economy.setGold(gold);
  return { ...rememberGoods(data), earned: Number(data.earned), sold: Number(data.sold) };
}
