import { supabase } from './supabase';

interface Product {
  id: string;
  kind: 'ranch' | 'orchard' | 'night';
  label: string;
}

export interface GoodsState {
  catalog: Product[];
  goods: { item: string; total: number; count: number }[];
}

const counts = new Map<string, number>();
const catalog = new Map<string, Product>();
export const goodsCount = (id: string) => counts.get(id) ?? 0;
export const goodsKind = (id: string) => catalog.get(id)?.kind;
export const goodsLabel = (id: string) => catalog.get(id)?.label ?? id;
export const goodsIcon = (id: string) => import.meta.env.BASE_URL + 'sprites/' + catalog.get(id)?.kind + '/goods/' + id + '.webp';
/** 서버가 준 물건 목록에 밤손님의 것이 없다: 스위치가 꺼져 있다. 목록을 아직 받지 않았으면 모른다(false) */
export const nightClosed = () => catalog.size > 0 && ![...catalog.values()].some((p) => p.kind === 'night');
export function goodsLeft(id: string, count: number) {
  counts.set(id, count);
}

let arrived = () => {};
/** 물건 목록을 처음 받은 때 */
export const goodsKnown = new Promise<void>((done) => (arrived = done));

export function rememberGoods(state: GoodsState) {
  catalog.clear();
  counts.clear();
  for (const product of state.catalog) catalog.set(product.id, product);
  for (const row of state.goods) goodsLeft(row.item, goodsCount(row.item) + row.count);
  arrived();
  return state;
}

export async function refreshGoods(): Promise<GoodsState | null> {
  const { data } = await supabase.rpc('yard_stock');
  return data ? rememberGoods(data) : null;
}
