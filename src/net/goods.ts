import { supabase } from './supabase';

interface Product {
  id: string;
  kind: 'ranch' | 'orchard';
  label: string;
}

export interface GoodsState {
  catalog: Product[];
  goods: { item: string; total: number; count: number }[];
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
